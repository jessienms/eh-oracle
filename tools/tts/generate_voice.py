"""카드 텍스트 낭독 음성 생성 (Supertonic 3, 오픈소스·로컬). 기본판 + <버림받은 지식> 카드만.

    python3 -m venv .venv-tts && .venv-tts/bin/pip install supertonic
    .venv-tts/bin/python -I tools/tts/generate_voice.py            # 전체 (약 30분, CPU)
    .venv-tts/bin/python -I tools/tts/generate_voice.py --limit 20  # 시험

결과
- assets/voice/ko-M1/<더미>.mp4 : 더미별로 문단 음성을 이어 붙인 파일 (claude.ai 페이지 파일 수 제한 때문에 묶음)
- js/voice-manifest.js : window.EH_VOICE = { id, files: [...], sizes: [바이트...], clips: { "<영문 원문>": [파일 번호, 시작초, 길이초, "<한국어 해시>"] } }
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

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from speech_text import speech_text  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SETS = {'Eldritch Horror', 'Forsaken Lore'}
VOICE = 'M1'
VOICE_ID = 'ko-M1'
SR = 44100
GAP = 0.5        # 문단 사이 무음 (초) — 앞뒤 문단 소리가 섞이지 않게
LEAD = 0.25      # 파일 맨 앞 무음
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
    for key, texts in by_deck.items():
        pcm = [np.zeros(int(LEAD * SR), dtype=np.float32)]
        pos = LEAD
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
            dur = len(wav) / SR
            clips[en] = [len(files), round(pos, 3), round(dur, 3), hashlib.sha1(ko[en].encode()).hexdigest()[:8]]
            pcm += [wav, np.zeros(int(GAP * SR), dtype=np.float32)]
            pos += dur + GAP
            done += 1
            if done % 50 == 0:
                el = time.time() - started
                print(f'{done}/{len(items)} ({synthesized} new) {el / 60:.1f} min', flush=True)
        out = OUT_DIR / f'{file_slug(key)}.mp4'  # m4a와 같은 형식(AAC in MP4). claude.ai 페이지는 .m4a 확장자를 제공하지 않음
        # AAC 32kbps 모노 24kHz (iOS 포함 모든 브라우저 재생). +faststart: 앞부분부터 바로 재생
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-ar', '24000', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', str(out)],
                       input=np.concatenate(pcm).tobytes(), check=True)
        files.append(out.relative_to(ROOT).as_posix())
        print(f'  {key}: {len(texts)} clips, {pos / 60:.1f} min, {out.stat().st_size // 1024} KB', flush=True)

    sizes = [(ROOT / f).stat().st_size for f in files]  # 미리 받은 파일이 최신인지 확인용
    manifest = {'id': VOICE_ID, 'voice': f'Supertonic 3 {VOICE}', 'files': files, 'sizes': sizes, 'clips': clips}
    (ROOT / 'js/voice-manifest.js').write_text(
        '// GENERATED by tools/tts/generate_voice.py — 카드 낭독 음성 위치 (Supertonic 3 M1, 기본판 + 버림받은 지식).\n'
        f'window.EH_VOICE = {json.dumps(manifest, ensure_ascii=False)};\n', encoding='utf-8')
    total = sum((ROOT / f).stat().st_size for f in files)
    print(f'done: {len(clips)} clips in {len(files)} files, {total / 1024 / 1024:.1f} MB, {(time.time() - started) / 60:.1f} min')


if __name__ == '__main__':
    main()
