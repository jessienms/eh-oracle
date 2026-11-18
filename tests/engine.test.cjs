const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { Deck, Game } = require('../js/engine.js');

function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/encounters.js'), 'utf8'), ctx);
  return ctx.window.EH_DATA;
}
const data = loadData();

test('deck draws every card once before reshuffling', () => {
  const def = { name: 'T', type: 'complex', cards: [1, 2, 3, 4].map((id) => ({ id, text: [`c${id}`] })) };
  const deck = new Deck('t', def);
  const first = [1, 2, 3, 4].map(() => deck.draw().id).sort();
  assert.deepStrictEqual(first, [1, 2, 3, 4]);
  assert.strictEqual(deck.drawPile.length, 0);
  assert.ok(deck.draw());
  assert.strictEqual(deck.drawPile.length, 3);
});

test('peek shows the card that will be drawn next', () => {
  const game = new Game(data);
  const exp = game.decks.expedition;
  const top = exp.peek();
  const enc = game.start('expedition');
  assert.strictEqual(enc.card, top);
  assert.match(enc.title, new RegExp(top.location));
});

test('research/special decks follow the Ancient One', () => {
  const game = new Game(data);
  assert.ok(!Object.keys(game.decks).some((k) => k.startsWith('research:')));
  game.setAncientOne('Yog-Sothoth');
  const keys = Object.keys(game.decks);
  assert.ok(keys.includes('research:Yog-Sothoth'));
  assert.strictEqual(keys.filter((k) => k.startsWith('special:Yog-Sothoth')).length, 2);
  game.setAncientOne('Azathoth');
  assert.ok(!Object.keys(game.decks).some((k) => k.includes('Yog-Sothoth')));
});

test('spaces decks require a space and show only that space', () => {
  const game = new Game(data);
  assert.throws(() => game.start('america'));
  assert.throws(() => game.start('america', 'London'));
  const enc = game.start('america', 'Arkham');
  const shown = enc.transcript.map((t) => t.text);
  assert.deepStrictEqual(shown.slice(0, enc.card.spaces.Arkham.text.length), [...enc.card.spaces.Arkham.text]);
  for (const other of ['Buenos Aires', 'San Francisco']) {
    for (const t of enc.card.spaces[other].text) assert.ok(!shown.includes(t));
  }
});

test('step-by-step: choosing Pass reveals only the pass branch', () => {
  const game = new Game(data);
  game.setAncientOne('Cthulhu');
  // find a card whose City node has Pass/Fail
  const deck = game.decks['research:Cthulhu'];
  while (!deck.peek().spaces.City.choices?.some((c) => c.label === 'Pass')) deck.draw();
  const card = deck.peek();
  const enc = game.start('research:Cthulhu', 'City');
  const passIdx = enc.choices.findIndex((c) => c.label === 'Pass');
  const failNode = enc.choices.find((c) => c.label === 'Fail')?.next;
  assert.ok(passIdx >= 0 && !enc.finished);
  game.choose(passIdx);
  assert.ok(enc.transcript.some((t) => t.type === 'choice' && t.label === 'Pass'));
  const passTexts = card.spaces.City.choices[passIdx].next?.text ?? [];
  for (const t of failNode?.text ?? []) {
    if (!passTexts.includes(t)) assert.ok(!enc.transcript.some((e) => e.text === t), 'fail text leaked');
  }
});

test('starting a second encounter while one is in progress is rejected; close aborts it', () => {
  const game = new Game(data);
  let enc;
  do { game.close(); enc = game.start('otherWorld'); } while (enc.finished);
  assert.throws(() => game.start('otherWorld'));
  game.close();
  assert.strictEqual(game.history[0].aborted, true);
});

test('every card in every deck can be played to the end along every path', () => {
  let paths = 0;
  function walk(node, depth = 0) {
    assert.ok(depth < 20, 'too deep');
    if (!node || !node.choices) { paths++; return; }
    for (const c of node.choices) {
      assert.ok(c.label.length > 0);
      walk(c.next, depth + 1);
    }
  }
  for (const [key, def] of Object.entries(data.decks)) {
    assert.ok(def.cards.length > 0, key);
    for (const card of def.cards) {
      const roots = def.type === 'spaces' ? def.spaces.map((s) => card.spaces[s]) : [card];
      for (const r of roots) { assert.ok(r && r.text.length > 0, `${key} #${card.id} has no intro`); walk(r); }
    }
  }
  assert.ok(paths > 1000);
});

test('random playthrough of all decks via Game API', () => {
  const game = new Game(data);
  for (const ao of data.ancientOnes) {
    game.setAncientOne(ao);
    for (const deck of game.availableDecks()) {
      for (let n = 0; n < deck.size + 2; n++) {
        const enc = game.start(deck.key, deck.def.spaces?.[n % 3] ?? null);
        while (!enc.finished) game.choose(Math.floor(Math.random() * enc.choices.length));
        game.close();
      }
    }
  }
  assert.ok(game.history.length > 300);
});
