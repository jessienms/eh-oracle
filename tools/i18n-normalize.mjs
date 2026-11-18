// 번역 조각(data/i18n/ko/*.json)의 용어를 하나로 맞추고, 기술 토큰 뒤 조사를 고친다.
// 번역자(에이전트)마다 다르게 옮긴 표기를 정리한 결과. 새 표기를 정하면 RULES에 추가하고 다시 실행한다.
//   node tools/i18n-normalize.mjs   (변경 건수 출력)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIR = path.join(root, 'data/i18n/ko');

// [찾을 패턴, 바꿀 표기, 근거]
const RULES = [
  [/공허 탐색/g, '공허 파헤치기', 'Plumb the Void — <버림받은 지식> 룰시트 ✔'],
  [/치유의 말/g, '치유의 언령', 'Healing Words — <버림받은 지식> 룰시트 ✔'],
  [/노란 (옷의 )?왕(?!관)/g, '황색의 왕', 'King in Yellow — 기본판 룰북 ✔'],
  [/성유물/g, '성물', 'Relic'],
  [/저하시/g, '약화시', 'impair'],
  [/'역병'/g, "'마름병'", 'Blight (상태 카드)'],
  [/귀신들림/g, '귀신 들림', 'Haunted'],
  [/딥 원/g, '심해인', 'Deep One'],
  [/묘약/g, '영약', 'Elixir'],
  [/은열쇠/g, '은 열쇠', 'Silver Key'],
  [/엘트다운 파편/g, '엘트다운 도편', 'Eltdown Shards'],
  [/돌 성가/g, '돌 찬가', 'Dhol Chants'],
  [/은빛 황혼 (회관|결사(?!단))/g, '은빛 황혼 결사단', 'Silver Twilight Lodge'],
  [/얼어붙은 황야/g, '얼어붙은 황무지', 'Frozen Waste'],
  [/옛것들의 도시/g, '옛것의 도시', 'City of the Elder Things'],
  [/원형 쇼고스/g, '원시 쇼고스', 'Proto-Shoggoth'],
  [/세바크/g, '세베크', 'Sebak'],
  [/'고문'/g, "'고통'", 'Wrack'],
  [/이름 붙일 수 없는 자/g, '형언할 수 없는 자', 'Unspeakable One'],
  [/트카 할로트/g, '트카 할롯', "T'tka Halot"],
  [/빛나는 편방삼팔면체/g, '빛나는 트라페조헤드론', 'Shining Trapezohedron'],
  [/암흑의 파라오/g, '어둠의 파라오', 'Dark Pharaoh'],
  [/(오래된 일지|낡은 일기장)/g, '낡은 일지', 'Old Journal'],
  [/'식량'/g, "'보급품'", 'Provisions'],
  [/비라즈/g, '비라지', 'Vach-Viraj'],
  [/해골 기사단/g, '죽음의 머리 기사단', "Order of the Death's Head"],
  [/문턱에 숨어 사는 자/g, '문턱에 숨어 있는 자', 'Lurker at the Threshold'],
  [/'자금'/g, "'자금 지원'", 'Funding (상태 카드)'],
];

// 기술 토큰은 화면에서 지식/영향력/관찰력/힘/의지로 바뀐다. 받침 유무에 맞게 조사를 고친다.
const BATCHIM = { Lore: true, Influence: true, Observation: true, Strength: true, Will: false };
const PARTICLES = [['을', '를'], ['이', '가'], ['은', '는'], ['과', '와'], ['으로', '로']];
function fixParticles(s) {
  return s.replace(/\{(Lore|Influence|Observation|Strength|Will)\}(으로|을|를|이|가|은|는|과|와|로)(?![가-힣])|\{(Lore|Influence|Observation|Strength|Will)\}(으로|을|를|은|는|과|와|로)/g,
    (m, s1, p1, s2, p2) => {
      const skill = s1 ?? s2;
      const p = p1 ?? p2;
      const pair = PARTICLES.find(([a, b]) => a === p || b === p);
      if (!pair) return m;
      return `{${skill}}${BATCHIM[skill] ? pair[0] : pair[1]}`;
    });
}

let changed = 0;
const counts = new Map();
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
  const file = path.join(DIR, f);
  const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
  let dirty = false;
  for (const [id, value] of Object.entries(obj)) {
    let v = value;
    for (const [re, to, why] of RULES) {
      const n = (v.match(re) ?? []).length;
      if (n) { v = v.replace(re, to); counts.set(why, (counts.get(why) ?? 0) + n); }
    }
    const p = fixParticles(v);
    if (p !== v) { counts.set('조사 교정', (counts.get('조사 교정') ?? 0) + 1); v = p; }
    if (v !== value) { obj[id] = v; dirty = true; changed++; }
  }
  if (dirty) fs.writeFileSync(file, JSON.stringify(obj, null, 1) + '\n');
}
for (const [why, n] of counts) console.log(`${String(n).padStart(4)}  ${why}`);
console.log(`${changed} entries changed`);
