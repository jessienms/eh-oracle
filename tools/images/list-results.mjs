// 결과 문단 삽화 대상 목록: 기존 장면 키 아래, 선택(choices[].next)을 끝까지 따라가며 글이 있는 결과 노드 중
// "그릴 만한" 것(기계적 지시를 뺀 서술이 MIN자 이상)을 뽑는다.
// 키 = "<장면 키>@<선택 인덱스를 '.'로 이은 것>" (저장 형식의 enc.path와 같음). 예: otherWorld|...|5@1.0
//
// 실행: node tools/images/list-results.mjs [--decks otherWorld,expedition] [--sets "Eldritch Horror,Forsaken Lore"]
//                                          [--min 40] [--json] [--all]   (--all: 기준 미달도 포함, drawable 표시)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// 기계적인 조각의 첫 낱말 (앞의 "Then"/"Otherwise"는 떼고 본다)
const MECHANICAL = /^(gain|gains|lose|loses|become|becomes|advance|spawn|discard|retreat|improve|reduce|move|encounter|close|defeat|recover|draw|roll|place|flip|spend|return|take|shuffle|heal|delayed|you may|you lose|you gain|you become|each investigator|if |as an encounter|resolve|otherwise|then)\b/i;

export function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/encounters.js'), 'utf8'), ctx);
  return ctx.window.EH_DATA;
}

// 서술 부분: ;와 마침표로 나눈 뒤 기계적 조각을 뺀다. 기술 토큰({Lore}-1 등)은 글자 수에서 뺀다
export function narrative(texts) {
  const frags = texts.join(' ')
    .replace(/\(\{\w+\}(?:[+-]\d+)?\)/g, '')
    .split(/[;.]/)
    .map((s) => s.trim().replace(/^(then|and)[, ]+/i, ''))
    .filter(Boolean);
  return frags.filter((f) => !MECHANICAL.test(f)).join('. ');
}

// 카드 하나의 장면들: [{ key, root }]
function scenes(deckKey, def, card) {
  if (def.type === 'spaces') return Object.entries(card.spaces).map(([space, root]) => ({ key: `${card.uid}#${space}`, root }));
  return [{ key: card.uid, root: card }];
}

export function listResults(data, { decks = ['otherWorld', 'expedition'], sets = ['Eldritch Horror', 'Forsaken Lore'], min = 40, all = false } = {}) {
  const out = [];
  for (const deckKey of decks) {
    const def = data.decks[deckKey];
    if (!def) throw new Error(`unknown deck ${deckKey}`);
    for (const card of def.cards) {
      if (sets.length && !sets.includes(card.set)) continue;
      for (const { key: parent, root } of scenes(deckKey, def, card)) {
        const walk = (node, p) => {
          (node.choices ?? []).forEach((c, i) => {
            const next = c.next;
            if (!next) return;
            const pathNow = [...p, i];
            if (next.text?.length) {
              const nar = narrative(next.text);
              const drawable = nar.length >= min;
              if (drawable || all) out.push({ key: `${parent}@${pathNow.join('.')}`, parent, path: pathNow, choice: c.label, text: next.text, narrative: nar, drawable });
            }
            walk(next, pathNow);
          });
        };
        walk(root, []);
      }
    }
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const res = listResults(loadData(), {
    decks: list(opt('decks', 'otherWorld,expedition')),
    sets: list(opt('sets', 'Eldritch Horror,Forsaken Lore')),
    min: Number(opt('min', 40)),
    all: args.includes('--all'),
  });
  if (args.includes('--json')) console.log(JSON.stringify(res, null, 1));
  else {
    for (const r of res) console.log(`${r.drawable ? '*' : ' '} ${r.key}\n    [${r.choice}] ${r.text.join(' ')}\n    => ${r.narrative}`);
    const byDeck = {};
    for (const r of res) if (r.drawable) byDeck[r.key.split('|')[0]] = (byDeck[r.key.split('|')[0]] ?? 0) + 1;
    console.log(`\n${res.filter((r) => r.drawable).length} drawable`, byDeck, args.includes('--all') ? `/ ${res.length} result nodes with text` : '');
  }
}
