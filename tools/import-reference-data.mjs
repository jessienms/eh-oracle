// 참조 앱(bobmazanec/eldritch-horror-encounter-helper)의 위키 기반 카드 데이터(js/deckdata_*.js)를
// 이 프로젝트의 형식(data/encounters.js)으로 변환한다. 참조 앱의 코드는 사용하지 않고 데이터만 읽는다.
//
// 사용법:
//   git clone --depth 1 https://github.com/bobmazanec/eldritch-horror-encounter-helper.git /tmp/ehh
//   node tools/import-reference-data.mjs /tmp/ehh/js
//
// 출력 노드 형식:  Node = { text: string[], choices?: { label: string, next: Node | null }[] }
// 기술 아이콘은 {Lore} {Influence} {Observation} {Strength} {Will} 토큰으로 바꾼다.
// 모든 카드에 set(확장)과 uid(저장/복원용 고유 ID)가 붙는다.
//
// 아직 다루지 않는 더미(별도 규칙 필요): Devastation, Mystic Ruins, Dream-Quest.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const srcDir = process.argv[2];
if (!srcDir) {
  console.error('usage: node tools/import-reference-data.mjs <reference-repo>/js');
  process.exit(1);
}

// 출시 순. ko는 한국어판 제목 (glossary.md 참고, 미확인 표기 있음)
const EXPANSIONS = [
  { id: 'Eldritch Horror', ko: '기본판', core: true },
  { id: 'Forsaken Lore', ko: '버림받은 지식' },
  { id: 'Mountains of Madness', ko: '광기의 산맥' },
  { id: 'Strange Remnants', ko: '낯선 잔해' },
  { id: 'Under the Pyramids', ko: '피라미드 아래에서' },
  { id: 'Signs of Carcosa', ko: '카르코사의 징조' },
  { id: 'The Dreamlands', ko: '드림랜드' },
  { id: 'Cities in Ruin', ko: '폐허가 된 도시' },
  { id: 'Masks of Nyarlathotep', ko: '니알라토텝의 가면' },
];
const ANCIENT_ONES = [
  { id: 'Azathoth', set: 'Eldritch Horror' },
  { id: 'Cthulhu', set: 'Eldritch Horror' },
  { id: 'Shub-Niggurath', set: 'Eldritch Horror' },
  { id: 'Yog-Sothoth', set: 'Eldritch Horror' },
  { id: 'Yig', set: 'Forsaken Lore' },
  { id: 'Elder Things', set: 'Mountains of Madness', board: 'antarctica' },
  { id: 'Ithaqua', set: 'Mountains of Madness' },
  { id: 'Syzygy', set: 'Strange Remnants' },
  { id: 'Abhoth', set: 'Under the Pyramids' },
  { id: 'Nephren-Ka', set: 'Under the Pyramids', board: 'egypt' },
  { id: 'Hastur', set: 'Signs of Carcosa' },
  { id: 'Atlach-Nacha', set: 'The Dreamlands' },
  { id: 'Hypnos', set: 'The Dreamlands', board: 'dreamlands' },
  { id: "Shudde M'ell", set: 'Cities in Ruin' },
  { id: 'Antediluvium', set: 'Masks of Nyarlathotep' },
  { id: 'Nyarlathotep', set: 'Masks of Nyarlathotep' },
];
const BOARDS = [
  { id: 'antarctica', name: 'Antarctica', ko: '남극 사이드 보드', set: 'Mountains of Madness' },
  { id: 'egypt', name: 'Egypt', ko: '이집트 사이드 보드', set: 'Under the Pyramids' },
  { id: 'dreamlands', name: 'Dreamlands', ko: '드림랜드 보드', set: 'The Dreamlands' },
];
const SPACE_TYPES = ['City', 'Wilderness', 'Sea'];
// key → [원본 deckData 키, 표시 이름, 칸 목록, 사이드 보드]
const LOCATION_DECKS = {
  america: ['America', 'America', ['Arkham', 'Buenos Aires', 'San Francisco']],
  europe: ['Europe', 'Europe', ['Istanbul', 'London', 'Rome']],
  asia: ['Asia/Australia', 'Asia/Australia', ['Shanghai', 'Sydney', 'Tokyo']],
  outpost: ['Outpost', 'Outpost', ['Frozen Waste', 'Lake Camp', 'Miskatonic Outpost'], 'antarctica'],
  mountain: ['Mountain', 'Mountain', ['City of the Elder Things', 'Plateau of Leng', 'Snowy Mountains'], 'antarctica'],
  egypt: ['Egypt', 'Egypt', ['Alexandria', 'The Bent Pyramid', 'Cairo'], 'egypt'],
  africa: ['Africa', 'Africa', ['The Nile River', 'The Sahara Desert', 'Tel el-Amarna'], 'egypt'],
  dreamlands: ['Dreamlands', 'Dreamlands', ['Celephaïs', 'Dylath-Leen', 'Ulthar'], 'dreamlands'],
};
const WORLD_RENAMES = { 'Changes: City of the Great Race': 'City of the Great Race' };

// ---- load reference data in a sandbox (data files only assign to deckData) ----
const ctx = { deckData: { OtherWorld: {}, Research: {}, Special: {} } };
vm.createContext(ctx);
for (const f of fs.readdirSync(srcDir).filter((f) => /^deckdata_.*\.js$/.test(f)).sort()) {
  vm.runInContext(fs.readFileSync(path.join(srcDir, f), 'utf8'), ctx, { filename: f });
}
const src = ctx.deckData;
const knownSets = new Set(EXPANSIONS.map((e) => e.id));

// ---- normalization ----
function cleanText(s) {
  const out = s
    .replace(/<img src="images\/(Lore|Influence|Observation|Strength|Will)\.webp">/g, '{$1}')
    .replace(/<\/?i>/g, '')
    .trim();
  if (/<[^>]+>/.test(out)) throw new Error(`unhandled HTML: ${out}`);
  return out;
}

function toNode(step) {
  if (step === undefined || step === null) return null;
  if (typeof step === 'string' || Array.isArray(step)) {
    const text = [step].flat().map(cleanText).filter(Boolean);
    return text.length ? { text } : null;
  }
  const node = { text: [step.intro ?? []].flat().map(cleanText).filter(Boolean) };
  if (step.choices && Object.keys(step.choices).length) {
    node.choices = Object.entries(step.choices).map(([label, next]) => ({ label: cleanText(label), next: toNode(next) }));
  }
  return node;
}

function cardMeta(deckKey, card, location = null) {
  if (!knownSets.has(card.expansionId)) throw new Error(`unknown set ${card.expansionId}`);
  const uid = [deckKey, card.expansionId, location, card.cardId].filter((x) => x !== null).join('|');
  return { uid, id: card.cardId, set: card.expansionId, ...(location ? { location } : {}) };
}

const decks = {};

function spacesDeck(key, name, cards, spaces, extra = {}) {
  decks[key] = {
    name,
    type: 'spaces',
    spaces,
    ...extra,
    cards: cards.map((c) => ({
      ...cardMeta(key, c),
      spaces: Object.fromEntries(spaces.map((s) => {
        if (!(s in c)) throw new Error(`${name} card ${c.cardId} has no "${s}"`);
        return [s, toNode(c[s])];
      })),
    })),
  };
}

function complexDeck(key, name, cards, extra = {}) {
  decks[key] = { name, type: 'complex', ...extra, cards };
}

spacesDeck('general', 'General', src['General Encounter'], SPACE_TYPES);
for (const [key, [source, name, spaces, board]] of Object.entries(LOCATION_DECKS)) {
  spacesDeck(key, name, src[source], spaces, board ? { board } : {});
}
complexDeck(
  'otherWorld', 'Other World',
  Object.entries(src.OtherWorld).flatMap(([world, cards]) => {
    const location = WORLD_RENAMES[world] ?? world;
    return cards.map((c) => ({ ...cardMeta('otherWorld', c, location), ...toNode(c) }));
  }),
);
complexDeck(
  'expedition', 'Expedition',
  Object.entries(src.Expedition).flatMap(([location, cards]) =>
    cards.map((c) => ({ ...cardMeta('expedition', c, location), ...toNode(c) }))),
  { peekTop: true },
);
// 남극 사이드 보드의 조사 조우 (칸 이름 쌍으로 나뉨)
const antarctica = src.Research.Antarctica;
spacesDeck('research:Antarctica', 'Research - Antarctica', antarctica,
  Object.keys(antarctica[0]).filter((k) => k !== 'cardId' && k !== 'expansionId'), { board: 'antarctica' });

for (const { id: ao } of ANCIENT_ONES) {
  if (!src.Research[ao]) throw new Error(`no research deck for ${ao}`);
  spacesDeck(`research:${ao}`, `Research - ${ao}`, src.Research[ao], SPACE_TYPES, { ancientOne: ao });
  for (const [deckName, cards] of Object.entries(src.Special[ao] ?? {})) {
    const key = `special:${ao}:${deckName}`;
    complexDeck(key, `Special - ${deckName}`, cards.map((c) => ({ ...cardMeta(key, c), ...toNode(c) })), { ancientOne: ao });
  }
}

// uid 중복 검사
const uids = new Set();
for (const d of Object.values(decks)) for (const c of d.cards) {
  if (uids.has(c.uid)) throw new Error(`duplicate uid ${c.uid}`);
  uids.add(c.uid);
}

// ---- write ----
const out = {
  source: 'Eldritch Horror Wiki via bobmazanec/eldritch-horror-encounter-helper deck data',
  expansions: EXPANSIONS,
  ancientOnes: ANCIENT_ONES,
  boards: BOARDS,
  decks,
};
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outFile = path.join(root, 'data', 'encounters.js');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  '// GENERATED by tools/import-reference-data.mjs — do not edit by hand.\n' +
    '// Card text © Fantasy Flight Games.\n' +
    `window.EH_DATA = ${JSON.stringify(out, null, 1)};\n`,
);
for (const [k, d] of Object.entries(decks)) console.log(`${k.padEnd(48)} ${d.cards.length}`);
console.log(`${uids.size} cards → ${path.relative(root, outFile)}`);
