// 조우 엔진: 카드 더미와 단계별 조우 진행, 저장/복원. DOM에 의존하지 않는다 (Node 테스트 가능).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EHEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SAVE_VERSION = 1;
  const CORE = 'Eldritch Horror';

  function shuffle(array, random = Math.random) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // 실물 카드 더미처럼 동작: 섞어서 위에서 뽑고, 뽑은 카드는 버린 더미로. 비면 버린 더미를 섞어 다시 사용.
  class Deck {
    constructor(key, def, cards, random = Math.random) {
      this.key = key;
      this.def = def;
      this.cards = cards; // 이번 게임에서 쓰는 카드 (확장 필터 적용)
      this.random = random;
      this.drawPile = shuffle(cards.slice(), random);
      this.discardPile = [];
    }

    get size() { return this.cards.length; }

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
      this.drawPile = shuffle(this.cards.slice(), this.random);
      this.discardPile = [];
    }

    toJSON() {
      return { draw: this.drawPile.map((c) => c.uid), discard: this.discardPile.map((c) => c.uid) };
    }

    // 저장된 순서 복원. 저장 후 데이터에서 사라진 카드는 버리고, 새로 생긴 카드는 뽑을 더미에 섞어 넣는다.
    restore(saved) {
      const byUid = new Map(this.cards.map((c) => [c.uid, c]));
      const take = (uids) => (uids ?? []).map((u) => byUid.get(u)).filter((c) => c && byUid.delete(c.uid));
      this.drawPile = take(saved.draw);
      this.discardPile = take(saved.discard);
      for (const card of shuffle([...byUid.values()], this.random)) {
        this.drawPile.splice(Math.floor(this.random() * (this.drawPile.length + 1)), 0, card);
      }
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
      this.path = [];
      this.aborted = false;
      this.node = null;
      this.root = deck.def.type === 'spaces' ? card.spaces[space] : card;
      this.enter(this.root);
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
      this.path.push(index);
      this.transcript.push({ type: 'choice', label: choice.label });
      this.enter(choice.next);
      return this;
    }

    get canGoBack() {
      return this.path.length > 0;
    }

    // 마지막 선택 되돌리기: 처음부터 마지막 선택 직전까지 다시 재생
    back() {
      if (!this.canGoBack) throw new Error('nothing to go back to');
      const path = this.path.slice(0, -1);
      this.path = [];
      this.transcript = [];
      this.enter(this.root);
      for (const i of path) this.choose(i);
      return this;
    }

    toJSON() {
      return { deckKey: this.deckKey, uid: this.card.uid, space: this.space, path: this.path, aborted: this.aborted };
    }
  }

  // 설정 검증: { expansions: [...], ancientOne, boards: [...] }
  function normalizeConfig(data, config) {
    const known = new Set(data.expansions.map((e) => e.id));
    const expansions = [CORE, ...(config.expansions ?? []).filter((e) => e !== CORE)];
    for (const e of expansions) if (!known.has(e)) throw new Error(`unknown expansion ${e}`);
    const ao = data.ancientOnes.find((a) => a.id === config.ancientOne);
    if (!ao) throw new Error(`unknown Ancient One ${config.ancientOne}`);
    if (!expansions.includes(ao.set)) throw new Error(`${ao.id} requires ${ao.set}`);
    const boards = [...new Set(config.boards ?? [])];
    for (const b of boards) {
      const board = data.boards.find((x) => x.id === b);
      if (!board) throw new Error(`unknown board ${b}`);
      if (!expansions.includes(board.set)) throw new Error(`${b} board requires ${board.set}`);
    }
    return { expansions: data.expansions.map((e) => e.id).filter((e) => expansions.includes(e)), ancientOne: ao.id, boards };
  }

  // 이 고대의 존재가 반드시 쓰는 사이드 보드
  function requiredBoards(data, ancientOne) {
    const ao = data.ancientOnes.find((a) => a.id === ancientOne);
    return ao?.board ? [ao.board] : [];
  }

  // 게임 상태: 설정, 더미 묶음, 현재 조우, 기록.
  class Game {
    constructor(data, config, { random = Math.random } = {}) {
      this.data = data;
      this.random = random;
      this.config = normalizeConfig(data, config);
      this.current = null;
      this.history = [];
      this.decks = {};
      const { expansions, ancientOne, boards } = this.config;
      for (const [key, def] of Object.entries(data.decks)) {
        if (def.ancientOne && def.ancientOne !== ancientOne) continue;
        if (def.board && !boards.includes(def.board)) continue;
        const cards = def.cards.filter((c) => expansions.includes(c.set));
        if (cards.length) this.decks[key] = new Deck(key, def, cards, random);
      }
    }

    get ancientOne() { return this.config.ancientOne; }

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

    // 조우 닫기. 끝나지 않은 조우는 '중단됨'으로 기록 (카드는 이미 버린 더미에 있음)
    // 선택 되돌리기. 끝난 조우도 되돌릴 수 있다 (기록에서 빼고 다시 진행 중으로)
    back() {
      const enc = this.current;
      if (!enc) throw new Error('no encounter in progress');
      if (enc.finished && this.history[0] === enc) this.history.shift();
      enc.back();
      return enc;
    }

    // 조우 취소: 뽑은 카드를 더미 맨 위로 되돌려 뽑기 전 상태로. 기록에 남기지 않는다
    cancel() {
      const enc = this.current;
      if (!enc) return;
      const deck = this.decks[enc.deckKey];
      const i = deck.discardPile.lastIndexOf(enc.card);
      if (i !== -1) {
        deck.discardPile.splice(i, 1);
        deck.drawPile.unshift(enc.card);
      }
      if (this.history[0] === enc) this.history.shift();
      this.current = null;
    }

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

    toJSON() {
      return {
        version: SAVE_VERSION,
        savedAt: new Date().toISOString(),
        config: this.config,
        decks: Object.fromEntries(Object.entries(this.decks).map(([k, d]) => [k, d.toJSON()])),
        current: this.current && !this.current.finished ? this.current.toJSON() : null,
        history: this.history.map((e) => e.toJSON()),
      };
    }

    // 저장된 조우를 카드 + 선택 경로로 다시 재생. 데이터가 바뀌어 재생할 수 없으면 null.
    replay(saved) {
      const deck = this.decks[saved.deckKey];
      const card = deck?.cards.find((c) => c.uid === saved.uid);
      if (!card) return null;
      try {
        const enc = new Encounter({ deck, card, space: saved.space });
        for (const i of saved.path ?? []) enc.choose(i);
        enc.aborted = !!saved.aborted;
        return enc;
      } catch {
        return null;
      }
    }

    static fromJSON(data, saved, options = {}) {
      if (!saved || saved.version !== SAVE_VERSION) throw new Error('unsupported save');
      const game = new Game(data, saved.config, options);
      for (const [key, deck] of Object.entries(game.decks)) if (saved.decks?.[key]) deck.restore(saved.decks[key]);
      game.history = (saved.history ?? []).map((h) => game.replay(h)).filter(Boolean);
      game.current = saved.current ? game.replay(saved.current) : null;
      if (game.current?.finished) game.close();
      return game;
    }
  }

  return { Deck, Encounter, Game, shuffle, requiredBoards, SAVE_VERSION };
});
