// 카드 텍스트 번역 도구.
//   node tools/i18n.mjs extract [chunkDir] [chunks]  → data/i18n/source.en.json (id→영문) 생성, chunkDir에 번역용 조각 파일
//   node tools/i18n.mjs check <chunk-NN.json> <outDir> → outDir/chunk-NN-*.json 번역이 조각을 빠짐없이·올바르게 덮는지 검사
//   node tools/i18n.mjs build                         → data/i18n/ko/*.json 병합 → data/encounters.ko.js (영문→한국어 맵)
//
// id: t00001(본문), l0001(선택지). Pass/Fail 선택지는 UI에서 번역하므로 제외.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCE = path.join(root, 'data/i18n/source.en.json');
const KO_DIR = path.join(root, 'data/i18n/ko');
const TOKEN_RE = /\{(Lore|Influence|Observation|Strength|Will)\}/g;
const UI_LABELS = new Set(['Pass', 'Fail']);

function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'data/encounters.js'), 'utf8'), ctx);
  return ctx.window.EH_DATA;
}

function extract(chunkDir, chunkCount = 9) {
  const data = loadData();
  const texts = new Map(); // en → {id, deck}
  const labels = new Map();
  const walk = (node, deck) => {
    if (!node) return;
    for (const t of node.text) if (!texts.has(t)) texts.set(t, deck);
    for (const c of node.choices ?? []) {
      if (!UI_LABELS.has(c.label) && !labels.has(c.label)) labels.set(c.label, deck);
      walk(c.next, deck);
    }
  };
  for (const [key, def] of Object.entries(data.decks)) {
    for (const card of def.cards) {
      if (def.type === 'spaces') def.spaces.forEach((s) => walk(card.spaces[s], key));
      else walk(card, key);
    }
  }
  const entries = [];
  let ti = 0, li = 0;
  for (const [en, deck] of texts) entries.push({ id: `t${String(++ti).padStart(5, '0')}`, en, deck });
  for (const [en, deck] of labels) entries.push({ id: `l${String(++li).padStart(4, '0')}`, en, deck });
  fs.mkdirSync(path.dirname(SOURCE), { recursive: true });
  fs.writeFileSync(SOURCE, JSON.stringify(Object.fromEntries(entries.map((e) => [e.id, e.en])), null, 1) + '\n');
  console.log(`${texts.size} texts + ${labels.size} labels → ${path.relative(root, SOURCE)}`);

  if (!chunkDir) return;
  // 글자 수 기준으로 균등 분할 (덱 순서 유지 → 문맥이 이어짐). 선택지는 마지막 조각에 몰리지 않게 본문과 함께 순서대로 배치
  const ordered = [...entries.filter((e) => e.id[0] === 't'), ...entries.filter((e) => e.id[0] === 'l')];
  const total = ordered.reduce((n, e) => n + e.en.length, 0);
  const target = total / chunkCount;
  fs.mkdirSync(chunkDir, { recursive: true });
  let chunk = {}, size = 0, n = 1;
  const flush = () => {
    const file = path.join(chunkDir, `chunk-${String(n).padStart(2, '0')}.json`);
    fs.writeFileSync(file, JSON.stringify(chunk, null, 1) + '\n');
    console.log(`${path.basename(file)}: ${Object.keys(chunk).length} entries, ${size} chars`);
    chunk = {}; size = 0; n++;
  };
  for (const e of ordered) {
    chunk[e.id] = e.en;
    size += e.en.length;
    if (size >= target && n < chunkCount) flush();
  }
  if (Object.keys(chunk).length) flush();
}

function readTranslations(dir, prefix = '') {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f.startsWith(prefix)).sort()) {
    const obj = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    Object.assign(out, obj);
  }
  return out;
}

const tokens = (s) => (s.match(TOKEN_RE) ?? []).sort().join(',');

function problems(source, ko) {
  const errs = [];
  for (const [id, en] of Object.entries(source)) {
    const t = ko[id];
    if (typeof t !== 'string' || !t.trim()) { errs.push(`${id}: missing`); continue; }
    if (tokens(en) !== tokens(t)) errs.push(`${id}: skill tokens differ (en: ${tokens(en) || '-'} / ko: ${tokens(t) || '-'})`);
    if (!/[가-힣]/.test(t)) errs.push(`${id}: no Hangul`);
  }
  return errs;
}

function check(chunkFile, outDir) {
  const source = JSON.parse(fs.readFileSync(chunkFile, 'utf8'));
  // 조각 이름(chunk-03)으로 시작하는 파일만 읽는다: chunk-03-001.json, chunk-03-002.json …
  const ko = readTranslations(outDir, path.basename(chunkFile, '.json'));
  const extra = Object.keys(ko).filter((id) => !(id in source));
  const errs = problems(source, ko);
  const done = Object.keys(source).length - errs.filter((e) => e.endsWith('missing')).length;
  console.log(`${done}/${Object.keys(source).length} translated, ${errs.length} problems, ${extra.length} unknown ids`);
  for (const e of errs.slice(0, 40)) console.log('  ' + e);
  if (errs.length > 40) console.log(`  … ${errs.length - 40} more`);
  if (extra.length) console.log('  unknown ids: ' + extra.slice(0, 10).join(', '));
  process.exitCode = errs.length || extra.length ? 1 : 0;
}

function build() {
  const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const ko = readTranslations(KO_DIR);
  const errs = problems(source, ko);
  const map = {};
  for (const [id, en] of Object.entries(source)) if (!errs.some((e) => e.startsWith(id + ':'))) map[en] = ko[id];
  const outFile = path.join(root, 'data/encounters.ko.js');
  fs.writeFileSync(outFile,
    '// GENERATED by tools/i18n.mjs build — 카드 텍스트 한국어 번역 (영문 원문 → 한국어). 비공식 번역.\n' +
    `window.EH_KO = ${JSON.stringify(map)};\n`);
  const unique = new Set(Object.values(source)).size; // 본문과 선택지에 같은 영문이 있으면 하나로 합쳐진다
  console.log(`${Object.keys(map).length}/${unique} unique strings translated → ${path.relative(root, outFile)}`);
  if (errs.length) { console.log(`${errs.length} problems (falls back to English):`); errs.slice(0, 20).forEach((e) => console.log('  ' + e)); }
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'extract') extract(a, b ? Number(b) : undefined);
else if (cmd === 'check') check(a, b);
else if (cmd === 'build') build();
else console.error('usage: node tools/i18n.mjs extract [chunkDir] [chunks] | check <chunk> <outDir> | build');
