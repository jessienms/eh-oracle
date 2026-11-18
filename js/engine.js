// 조우 엔진: 카드 더미와 단계별 조우 진행. DOM에 의존하지 않는다 (Node 테스트 가능).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EHEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function shuffle(array, random = Math.random) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // 실물 카드 더미처럼 동작: 섞어서 위에서 뽑고, 뽑은 카드는 버린 더미로. 비면 버린 더미를 섞어 다시 사용.
  class Deck {
    constructor(key, def, random = Math.random) {
      this.key = key;
      this.def = def;
      this.random = random;
      this.drawPile = shuffle(def.cards.slice(), random);
      this.discardPile = [];
    }

    get size() { return this.def.cards.length; }

    refillIfEmpty() {
      if (this.drawPile.length === 0) {
        this.drawPile = shuffle(this.discardPile, this.random);
        this.discardPile = [];
      }
    }

    peek() {
      this.refillIfEmpty();
      return this.drawPile[0] ?? null;
    }

    draw() {
      this.refillIfEmpty();
      const card = this.drawPile.shift();
      if (card) this.discardPile.push(card);
      return card ?? null;
    }

    reset() {
      this.drawPile = shuffle(this.def.cards.slice(), this.random);
      this.discardPile = [];
    }
  }

  // 한 번의 조우 진행. transcript에 사용자가 본 텍스트와 고른 선택지를 순서대로 쌓는다.
  class Encounter {
    constructor({ deck, card, space = null }) {
      this.deckKey = deck.key;
      this.deckName = deck.def.name;
      this.card = card;
      this.space = space;
      const location = space ?? card.location ?? null;
      this.title = `${deck.def.name} #${card.id}` + (location ? ` — ${location}` : '');
      this.transcript = [];
      this.node = null;
      this.enter(deck.def.type === 'spaces' ? card.spaces[space] : card);
    }

    enter(node) {
      this.node = node;
      if (node) for (const text of node.text) this.transcript.push({ type: 'text', text });
    }

    get choices() {
      return this.node?.choices ?? [];
    }

    get finished() {
      return this.choices.length === 0;
    }

    choose(index) {
      const choice = this.choices[index];
      if (!choice) throw new Error(`invalid choice ${index}`);
      this.transcript.push({ type: 'choice', label: choice.label });
      this.enter(choice.next);
      return this;
    }
  }

  // 게임 상태: 고대의 존재 선택, 더미 묶음, 현재 조우, 기록.
  class Game {
    constructor(data, { random = Math.random } = {}) {
      this.data = data;
      this.random = random;
      this.ancientOne = null;
      this.decks = {};
      this.current = null;
      this.history = [];
      for (const [key, def] of Object.entries(data.decks)) {
        if (!def.ancientOne) this.decks[key] = new Deck(key, def, random);
      }
    }

    setAncientOne(name) {
      if (name && !this.data.ancientOnes.includes(name)) throw new Error(`unknown Ancient One ${name}`);
      this.ancientOne = name || null;
      for (const key of Object.keys(this.decks)) if (this.decks[key].def.ancientOne) delete this.decks[key];
      for (const [key, def] of Object.entries(this.data.decks)) {
        if (def.ancientOne && def.ancientOne === this.ancientOne) this.decks[key] = new Deck(key, def, this.random);
      }
    }

    // 현재 사용 가능한 더미 목록 (UI 버튼용)
    availableDecks() {
      return Object.values(this.decks);
    }

    start(deckKey, space = null) {
      if (this.current && !this.current.finished) throw new Error('an encounter is already in progress');
      const deck = this.decks[deckKey];
      if (!deck) throw new Error(`deck not available: ${deckKey}`);
      if (deck.def.type === 'spaces' && !deck.def.spaces.includes(space)) throw new Error(`choose a space for ${deckKey}`);
      this.current = new Encounter({ deck, card: deck.draw(), space });
      if (this.current.finished) this.finish();
      return this.current;
    }

    choose(index) {
      if (!this.current) throw new Error('no encounter in progress');
      this.current.choose(index);
      if (this.current.finished) this.finish();
      return this.current;
    }

    finish() {
      if (this.history[0] !== this.current) this.history.unshift(this.current);
    }

    // 진행 중인 조우를 버리고 닫기 (카드는 이미 버린 더미에 있음)
    close() {
      if (this.current && !this.current.finished) {
        this.current.aborted = true;
        this.history.unshift(this.current);
      }
      this.current = null;
    }

    resetDecks() {
      for (const deck of Object.values(this.decks)) deck.reset();
    }
  }

  return { Deck, Encounter, Game, shuffle };
});
