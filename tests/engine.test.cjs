const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { Deck, Game, requiredBoards } = require('../js/engine.js');

function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/encounters.js'), 'utf8'), ctx);
  return JSON.parse(JSON.stringify(ctx.window.EH_DATA)); // 같은 realm 객체로
}
const data = loadData();
const ALL = data.expansions.map((e) => e.id);
const BASE = { expansions: ['Eldritch Horror', 'Forsaken Lore'], ancientOne: 'Cthulhu' };
const roundTrip = (game) => Game.fromJSON(data, JSON.parse(JSON.stringify(game)));

test('deck draws every card once before reshuffling', () => {
  const cards = [1, 2, 3, 4].map((id) => ({ uid: `t|${id}`, id, text: [`c${id}`] }));
  const deck = new Deck('t', { name: 'T', type: 'complex', cards }, cards);
  assert.deepStrictEqual([1, 2, 3, 4].map(() => deck.draw().id).sort(), [1, 2, 3, 4]);
  assert.strictEqual(deck.drawPile.length, 0);
  assert.ok(deck.draw());
  assert.strictEqual(deck.drawPile.length, 3);
});

test('base + Forsaken Lore card counts match the rulebooks', () => {
  const game = new Game(data, BASE);
  const n = (k) => game.decks[k]?.size;
  assert.strictEqual(n('general'), 16);
  for (const k of ['america', 'europe', 'asia']) assert.strictEqual(n(k), 16);
  assert.strictEqual(n('otherWorld'), 30);
  assert.strictEqual(n('expedition'), 24);
  assert.strictEqual(n('research:Cthulhu'), 24);
});

test('core only: expansion cards are excluded', () => {
  const game = new Game(data, { expansions: [], ancientOne: 'Azathoth' });
  assert.strictEqual(game.decks.general.size, 12);
  assert.strictEqual(game.decks.otherWorld.size, 24);
  assert.strictEqual(game.decks.expedition.size, 18);
  assert.strictEqual(game.decks['research:Azathoth'].size, 8);
  for (const d of game.availableDecks()) for (const c of d.cards) assert.strictEqual(c.set, 'Eldritch Horror');
});

test('config validation: Ancient One and boards need their expansion', () => {
  assert.throws(() => new Game(data, { expansions: [], ancientOne: 'Yig' }), /requires/);
  assert.throws(() => new Game(data, { expansions: [], ancientOne: 'Cthulhu', boards: ['antarctica'] }), /requires/);
  assert.throws(() => new Game(data, { expansions: [], ancientOne: 'Nobody' }), /unknown/);
  assert.deepStrictEqual(requiredBoards(data, 'Elder Things'), ['antarctica']);
  assert.deepStrictEqual(requiredBoards(data, 'Cthulhu'), []);
});

test('research/special decks follow the Ancient One; side-board decks follow boards', () => {
  const g1 = new Game(data, { expansions: ALL, ancientOne: 'Yog-Sothoth' });
  const keys = Object.keys(g1.decks);
  assert.ok(keys.includes('research:Yog-Sothoth'));
  assert.ok(!keys.some((k) => k.includes('Cthulhu')));
  assert.ok(!keys.includes('outpost'));
  const g2 = new Game(data, { expansions: ALL, ancientOne: 'Elder Things', boards: ['antarctica'] });
  for (const k of ['outpost', 'mountain', 'research:Antarctica']) assert.ok(g2.decks[k], k);
  assert.ok(!g2.decks.egypt);
});

test('peek shows the card that will be drawn next', () => {
  const game = new Game(data, BASE);
  const top = game.decks.expedition.peek();
  const enc = game.start('expedition');
  assert.strictEqual(enc.card, top);
  assert.match(enc.title, new RegExp(top.location));
});

test('spaces decks require a valid space and show only that space', () => {
  const game = new Game(data, BASE);
  assert.throws(() => game.start('america'));
  assert.throws(() => game.start('america', 'London'));
  const enc = game.start('america', 'Arkham');
  const shown = enc.transcript.map((t) => t.text);
  assert.deepStrictEqual(shown.slice(0, enc.card.spaces.Arkham.text.length), enc.card.spaces.Arkham.text);
  for (const other of ['Buenos Aires', 'San Francisco']) for (const t of enc.card.spaces[other].text) assert.ok(!shown.includes(t));
});

test('step-by-step: choosing Pass reveals only the pass branch', () => {
  const game = new Game(data, BASE);
  const deck = game.decks['research:Cthulhu'];
  while (!deck.peek().spaces.City.choices?.some((c) => c.label === 'Pass')) deck.draw();
  const card = deck.peek();
  const enc = game.start('research:Cthulhu', 'City');
  const passIdx = enc.choices.findIndex((c) => c.label === 'Pass');
  const failNode = enc.choices.find((c) => c.label === 'Fail').next;
  game.choose(passIdx);
  assert.ok(enc.transcript.some((t) => t.type === 'choice' && t.label === 'Pass'));
  const passTexts = card.spaces.City.choices[passIdx].next?.text ?? [];
  for (const t of failNode?.text ?? []) if (!passTexts.includes(t)) assert.ok(!enc.transcript.some((e) => e.text === t), 'fail text leaked');
});

test('a second encounter while one is in progress is rejected; close aborts it', () => {
  const game = new Game(data, BASE);
  let enc;
  do { game.close(); enc = game.start('otherWorld'); } while (enc.finished);
  assert.throws(() => game.start('otherWorld'));
  game.close();
  assert.strictEqual(game.history[0].aborted, true);
});

test('save/restore keeps config, deck order, history and the encounter in progress', () => {
  const game = new Game(data, { expansions: ALL, ancientOne: 'Hypnos', boards: ['dreamlands'] });
  // 몇 번 진행
  for (let i = 0; i < 5; i++) {
    const enc = game.start('general', 'Sea');
    while (!enc.finished) game.choose(0);
    game.close();
  }
  let enc;
  do { game.close(); enc = game.start('otherWorld'); } while (enc.finished);
  const restored = roundTrip(game);

  assert.deepStrictEqual(restored.config, game.config);
  for (const [k, d] of Object.entries(game.decks)) {
    assert.deepStrictEqual(restored.decks[k].drawPile.map((c) => c.uid), d.drawPile.map((c) => c.uid), k);
    assert.deepStrictEqual(restored.decks[k].discardPile.map((c) => c.uid), d.discardPile.map((c) => c.uid), k);
  }
  assert.deepStrictEqual(restored.history.map((h) => h.transcript), game.history.map((h) => h.transcript));
  assert.ok(restored.current && !restored.current.finished);
  assert.deepStrictEqual(restored.current.transcript, game.current.transcript);
  assert.deepStrictEqual(restored.current.choices.map((c) => c.label), game.current.choices.map((c) => c.label));

  // 복원 후 계속 진행 가능, 같은 카드 순서로 뽑힘
  while (!restored.current.finished) restored.choose(0);
  restored.close();
  game.close();
  assert.strictEqual(restored.start('general', 'City').card.uid, game.start('general', 'City').card.uid);
});

test('restore tolerates data changes: unknown cards dropped, new cards added', () => {
  const game = new Game(data, BASE);
  game.start('general', 'City');
  game.close();
  const saved = JSON.parse(JSON.stringify(game));
  saved.decks.general.draw = ['bogus|uid', ...saved.decks.general.draw.slice(1)]; // 한 장 사라지고 가짜 하나
  saved.history.push({ deckKey: 'nope', uid: 'x', space: null, path: [] });
  const restored = Game.fromJSON(data, saved);
  const uids = [...restored.decks.general.drawPile, ...restored.decks.general.discardPile].map((c) => c.uid);
  assert.strictEqual(uids.length, 16);
  assert.strictEqual(new Set(uids).size, 16);
  assert.strictEqual(restored.history.length, 1);
  assert.throws(() => Game.fromJSON(data, { ...saved, version: 999 }));
});

test('every card has a unique uid and every path can be played to the end', () => {
  const uids = new Set();
  let paths = 0;
  function walk(node, depth = 0) {
    assert.ok(depth < 20, 'too deep');
    if (!node || !node.choices) { paths++; return; }
    for (const c of node.choices) { assert.ok(c.label.length > 0); walk(c.next, depth + 1); }
  }
  for (const [key, def] of Object.entries(data.decks)) {
    assert.ok(def.cards.length > 0, key);
    for (const card of def.cards) {
      assert.ok(!uids.has(card.uid), card.uid);
      uids.add(card.uid);
      const roots = def.type === 'spaces' ? def.spaces.map((s) => card.spaces[s]) : [card];
      for (const r of roots) { assert.ok(r && r.text.length > 0, `${key} #${card.id} has no intro`); walk(r); }
    }
  }
  assert.ok(paths > 3000);
});

test('random playthrough of every Ancient One with all expansions and boards', () => {
  for (const ao of data.ancientOnes) {
    const game = new Game(data, { expansions: ALL, ancientOne: ao.id, boards: data.boards.map((b) => b.id) });
    for (const deck of game.availableDecks()) {
      for (let n = 0; n < deck.size + 2; n++) {
        const enc = game.start(deck.key, deck.def.spaces?.[n % deck.def.spaces.length] ?? null);
        while (!enc.finished) game.choose(Math.floor(Math.random() * enc.choices.length));
        game.close();
      }
    }
    roundTrip(game);
  }
});

test('Korean translations keep skill tokens and cover every card text', () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/encounters.ko.js'), 'utf8'), ctx);
  const ko = ctx.window.EH_KO;
  const source = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/i18n/source.en.json'), 'utf8'));
  const tok = (s) => (s.match(/\{(Lore|Influence|Observation|Strength|Will)\}/g) ?? []).sort().join();
  for (const [en, k] of Object.entries(ko)) {
    assert.strictEqual(tok(k), tok(en), en);
    assert.match(k, /[가-힣]/);
  }
  const missing = Object.values(source).filter((en) => !(en in ko));
  assert.strictEqual(missing.length, 0, `untranslated: ${missing.length}, e.g. ${missing[0]}`);
});

test('back undoes the last choice, including after the encounter finished', () => {
  const game = new Game(data, BASE);
  let enc;
  do { game.close(); enc = game.start('otherWorld'); } while (enc.finished);
  const firstText = enc.transcript.map((x) => x.text);
  const firstChoices = enc.choices.map((c) => c.label);
  assert.ok(!enc.canGoBack);
  while (!enc.finished) game.choose(0);
  assert.strictEqual(game.history[0], enc);
  const depth = enc.path.length;
  game.back();
  assert.strictEqual(enc.path.length, depth - 1);
  assert.ok(!enc.finished);
  assert.notStrictEqual(game.history[0], enc); // 다시 진행 중
  while (enc.canGoBack) game.back();
  assert.deepStrictEqual(enc.transcript.map((x) => x.text), firstText);
  assert.deepStrictEqual(enc.choices.map((c) => c.label), firstChoices);
  // 되돌린 뒤 다른 선택 가능, 저장/복원도 유지
  game.choose(enc.choices.length - 1);
  assert.deepStrictEqual(roundTrip(game).current?.path ?? enc.path, enc.path);
});

test('cancel puts the card back on top of the deck and leaves no history', () => {
  const game = new Game(data, BASE);
  const deck = game.decks.general;
  const before = { draw: deck.drawPile.map((c) => c.uid), discard: deck.discardPile.map((c) => c.uid) };
  const enc = game.start('general', 'Sea');
  if (!enc.finished) game.choose(0);
  game.cancel();
  assert.strictEqual(game.current, null);
  assert.strictEqual(game.history.length, 0);
  assert.deepStrictEqual(deck.drawPile.map((c) => c.uid), before.draw);
  assert.deepStrictEqual(deck.discardPile.map((c) => c.uid), before.discard);
  assert.strictEqual(game.start('general', 'Sea').card, enc.card); // 같은 카드가 다시 나옴
});

test('voice manifest covers every base + Forsaken Lore card text with the current translation', () => {
  const crypto = require('node:crypto');
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/voice-manifest.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/encounters.ko.js'), 'utf8'), ctx);
  const voice = ctx.window.EH_VOICE;
  const ko = ctx.window.EH_KO;
  for (const f of voice.files) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  const sets = new Set(['Eldritch Horror', 'Forsaken Lore']);
  const texts = new Set();
  const walk = (n) => { if (!n) return; n.text.forEach((t) => texts.add(t)); (n.choices ?? []).forEach((c) => walk(c.next)); };
  for (const def of Object.values(data.decks)) for (const card of def.cards) {
    if (!sets.has(card.set)) continue;
    if (def.type === 'spaces') def.spaces.forEach((s) => walk(card.spaces[s])); else walk(card);
  }
  const missing = [...texts].filter((t) => !voice.clips[t]);
  assert.strictEqual(missing.length, 0, `no voice for ${missing.length} texts, e.g. ${missing[0]}`);
  const stale = [...texts].filter((t) => voice.clips[t][4] !== crypto.createHash('sha1').update(ko[t]).digest('hex').slice(0, 8));
  assert.strictEqual(stale.length, 0, `voice is older than the translation for ${stale.length} texts — run tools/tts/generate_voice.py`);
  for (const t of texts) {
    const [file, offset, length, dur] = voice.clips[t];
    assert.ok(voice.files[file] && offset >= 0 && length > 100 && dur > 0.2, t);
    assert.ok(offset + length <= voice.sizes[file], t);
  }
});

// 삽화 키 → 그 노드: 장면 키(카드 uid#칸 / 카드 uid) + 결과 문단이면 "@선택 경로"(enc.path를 '.'로 이은 것)
const sceneRoots = new Map();
for (const deck of Object.values(data.decks)) {
  for (const c of deck.cards) {
    if (c.spaces) for (const [s, node] of Object.entries(c.spaces)) sceneRoots.set(`${c.uid}#${s}`, node);
    else sceneRoots.set(c.uid, c);
  }
}
function artNode(key) {
  const [scene, p] = key.split('@');
  let node = sceneRoots.get(scene);
  if (!node || p === undefined) return { scene, node };
  for (const i of p.split('.')) {
    if (!/^\d+$/.test(i)) return { scene, node: null };
    node = node?.choices?.[Number(i)]?.next ?? null;
  }
  return { scene, node };
}

test('encounter art manifest points at real cards and existing files', () => {
  const file = path.join(__dirname, '../js/encounter-art.js');
  if (!fs.existsSync(file)) return;
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
  for (const [k, f] of Object.entries(ctx.window.EH_ART)) {
    const { scene, node } = artNode(k);
    assert.ok(sceneRoots.has(scene), `unknown art key ${k}`);
    assert.ok(node?.text?.length, `art key ${k} does not point at a node with text`);
    if (k.includes('@')) assert.ok(ctx.window.EH_ART[scene], `result art ${k} has no scene art ${scene}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', f)), `missing art file ${f}`);
  }
});

test('art pre-download uses the same cache name as the service worker', () => {
  const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  const version = sw.match(/const VERSION = '([^']+)'/)[1];
  assert.match(sw, /const ASSETS = `eh-assets-\$\{VERSION\}`/);
  assert.strictEqual(app.match(/const ART_CACHE = '([^']+)'/)[1], `eh-assets-${version}`);
});

test('scene prompts: result keys point at result paragraphs with text', () => {
  const prompts = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/images/prompts.json'), 'utf8'));
  for (const [k, v] of Object.entries(prompts)) {
    const { scene, node } = artNode(k);
    assert.ok(sceneRoots.has(scene), `unknown prompt key ${k}`);
    assert.ok(node?.text?.length, `prompt key ${k} does not point at a node with text`);
    if (k.includes('@')) assert.ok(prompts[scene], `result prompt ${k} has no scene prompt ${scene}`);
    const text = typeof v === 'string' ? v : v.prompt;
    assert.ok(typeof text === 'string' && text.length > 20, `bad prompt ${k}`);
  }
});
