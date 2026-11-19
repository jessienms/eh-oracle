"""카드 텍스트 낭독 음성 생성 (Supertonic 3, 오픈소스·로컬). 기본판 + <버림받은 지식> 카드만.

    python3 -m venv .venv-tts && .venv-tts/bin/pip install supertonic
    .venv-tts/bin/python -I tools/tts/generate_voice.py            # 전체 (약 30분, CPU)
    .venv-tts/bin/python -I tools/tts/generate_voice.py --limit 20  # 시험

결과
- assets/voice/ko-M1/<더미>.mp3 : 문단마다 독립 MP3를 그대로 이어 붙인 파일 (claude.ai 페이지 파일 수 제한 때문에 묶음)
- js/voice-manifest.js : window.EH_VOICE = { id, files: [...], sizes: [바이트...], clips: { "<영문 원문>": [파일 번호, 바이트 위치, 바이트 길이, 길이초, "<한국어 해시>"] } }
  한국어 해시로 번역이 바뀐 문장을 찾아낸다 (테스트에서 검사).
- .cache/tts/ : 문장별 wav 캐시 (git 제외). 다시 실행하면 바뀐 문장만 새로 합성한다.

필요한 네트워크(처음 한 번 모델 받기): huggingface.co, us.aws.cdn.hf.co
"""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from speech_text import speech_text  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SETS = {'Eldritch Horror', 'Forsaken Lore'}
VOICE = 'M1'
VOICE_ID = 'ko-M1'
SR = 44100
OUT_DIR = ROOT / 'assets/voice' / VOICE_ID
CACHE = ROOT / '.cache/tts' / VOICE_ID


def load_js(path, var):
    text = path.read_text(encoding='utf-8')
    m = re.search(rf'window\.{var}\s*=\s*', text)
    return json.loads(text[m.end():text.rstrip().rfind(';')])


def collect():
    """더미 순서대로 (더미 키, 영문 원문) — 같은 문장은 처음 나온 더미에 한 번만."""
    data = load_js(ROOT / 'data/encounters.js', 'EH_DATA')
    seen, order = set(), []

    def walk(node, key):
        if not node:
            return
        for t in node['text']:
            if t not in seen:
                seen.add(t)
                order.append((key, t))
        for c in node.get('choices', []):
            walk(c['next'], key)

    for key, deck in data['decks'].items():
        for card in deck['cards']:
            if card['set'] not in SETS:
                continue
            roots = [card['spaces'][s] for s in deck['spaces']] if deck['type'] == 'spaces' else [card]
            for r in roots:
                walk(r, key)
    return order


def encode_mp3(wav):
    """문단 하나 → 독립 MP3 (24kHz 모노 32kbps CBR). 끝에 0.15초 무음을 붙여 끝 음절이 잘리지 않게."""
    pcm = np.concatenate([wav, np.zeros(int(0.15 * SR), dtype=np.float32)])
    return subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                           '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0',
                           '-f', 'mp3', '-'], input=pcm.tobytes(), capture_output=True, check=True).stdout


def file_slug(key):
    return re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=0, help='처음 N개 문장만 (시험용)')
    args = ap.parse_args()

    ko = load_js(ROOT / 'data/encounters.ko.js', 'EH_KO')
    items = collect()
    if args.limit:
        items = items[:args.limit]
    missing = [en for _, en in items if en not in ko]
    if missing:
        raise SystemExit(f'{len(missing)} texts have no Korean translation, e.g. {missing[0]!r}')

    from supertonic import TTS
    tts = TTS(model='supertonic-3', intra_op_num_threads=4)
    style = tts.get_voice_style(VOICE)
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    by_deck = {}
    for key, en in items:
        by_deck.setdefault(key, []).append(en)

    files, clips = [], {}
    started, done, synthesized = time.time(), 0, 0
    pool = ThreadPoolExecutor(max_workers=4)
    for key, texts in by_deck.items():
        wavs = []
        for en in texts:
            speech = speech_text(ko[en])
            h = hashlib.sha1(f'{VOICE}|{speech}'.encode()).hexdigest()[:16]
            cache = CACHE / f'{h}.npy'
            if cache.exists():
                wav = np.load(cache)
            else:
                wav, _ = tts.synthesize(speech, voice_style=style, lang='ko', speed=1.0)
                wav = np.asarray(wav, dtype=np.float32).reshape(-1)
                np.save(cache, wav)
                synthesized += 1
            wavs.append(wav)
            done += 1
            if done % 50 == 0:
                el = time.time() - started
                print(f'{done}/{len(items)} ({synthesized} new) {el / 60:.1f} min', flush=True)
        # 문단마다 독립된 MP3로 만들고 그대로 이어 붙인다 → 앱은 [바이트 위치, 길이]만 잘라 디코드해 Web Audio로 재생
        mp3s = list(pool.map(encode_mp3, wavs))
        out = OUT_DIR / f'{file_slug(key)}.mp3'
        offset = 0
        with open(out, 'wb') as f:
            for en, wav, data in zip(texts, wavs, mp3s):
                f.write(data)
                clips[en] = [len(files), offset, len(data), round(len(wav) / SR, 3), hashlib.sha1(ko[en].encode()).hexdigest()[:8]]
                offset += len(data)
        files.append(out.relative_to(ROOT).as_posix())
        print(f'  {key}: {len(texts)} clips, {sum(len(w) for w in wavs) / SR / 60:.1f} min, {out.stat().st_size // 1024} KB', flush=True)

    sizes = [(ROOT / f).stat().st_size for f in files]  # 미리 받은 파일이 최신인지 확인용
    manifest = {'id': VOICE_ID, 'voice': f'Supertonic 3 {VOICE}', 'files': files, 'sizes': sizes, 'clips': clips}
    (ROOT / 'js/voice-manifest.js').write_text(
        '// GENERATED by tools/tts/generate_voice.py — 카드 낭독 음성 위치 (Supertonic 3 M1, 기본판 + 버림받은 지식).\n'
        f'window.EH_VOICE = {json.dumps(manifest, ensure_ascii=False)};\n', encoding='utf-8')
    total = sum((ROOT / f).stat().st_size for f in files)
    print(f'done: {len(clips)} clips in {len(files)} files, {total / 1024 / 1024:.1f} MB, {(time.time() - started) / 60:.1f} min')


if __name__ == '__main__':
    main()
