// UI: 더미 버튼 → (장소 선택) → 카드 뽑기 → 단계별 진행. 디자인은 최소한, 흐름 위주.
(function () {
  'use strict';

  const SKILLS = { Lore: '지식', Influence: '영향력', Observation: '관찰력', Strength: '힘', Will: '의지' };
  const LABELS = { Pass: '성공 (Pass)', Fail: '실패 (Fail)' };

  const game = new EHEngine.Game(window.EH_DATA);
  const $ = (id) => document.getElementById(id);

  function el(tag, props = {}, children = []) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...[children].flat());
    return node;
  }

  // 텍스트 안의 {Skill} 토큰을 "[관찰력]" 처럼 표시
  function renderText(text) {
    const frag = document.createDocumentFragment();
    text.split(/(\{(?:Lore|Influence|Observation|Strength|Will)\})/).forEach((part) => {
      const m = part.match(/^\{(\w+)\}$/);
      frag.append(m ? el('strong', { textContent: `[${SKILLS[m[1]]}]`, title: m[1] }) : part);
    });
    return frag;
  }

  function choiceLabel(label) {
    return LABELS[label] ?? label;
  }

  // ---- 더미 버튼 ----
  function deckButtonText(deck) {
    let text = `${deck.def.name}`;
    if (deck.def.peekTop) {
      const top = deck.peek();
      text += top ? ` (탐험 토큰 위치: ${top.location})` : '';
    }
    return `${text} [${deck.drawPile.length}/${deck.size}]`;
  }

  function renderDecks() {
    const busy = game.current && !game.current.finished;
    $('decks').replaceChildren(
      ...game.availableDecks().map((deck) =>
        el('div', { className: 'deck' }, [
          el('button', {
            type: 'button',
            textContent: deckButtonText(deck),
            disabled: busy,
            onclick: () => onDeckClick(deck),
          }),
        ]),
      ),
    );
  }

  function onDeckClick(deck) {
    if (deck.def.type === 'spaces') {
      showSpacePicker(deck);
    } else {
      startEncounter(deck.key);
    }
  }

  function showSpacePicker(deck) {
    const picker = $('space-picker');
    picker.hidden = false;
    picker.replaceChildren(
      el('p', { textContent: `${deck.def.name}: 조사자가 있는 칸을 고르세요.` }),
      ...deck.def.spaces.map((space) =>
        el('button', { type: 'button', textContent: space, onclick: () => startEncounter(deck.key, space) }),
      ),
      el('button', { type: 'button', textContent: '취소', onclick: hideSpacePicker }),
    );
  }

  function hideSpacePicker() {
    $('space-picker').hidden = true;
    $('space-picker').replaceChildren();
  }

  // ---- 조우 진행 ----
  function startEncounter(deckKey, space = null) {
    hideSpacePicker();
    game.start(deckKey, space);
    render();
  }

  function transcriptNodes(encounter) {
    return encounter.transcript.map((entry) =>
      entry.type === 'text'
        ? el('p', {}, renderText(entry.text))
        : el('p', { className: 'choice-made' }, renderText(choiceLabel(entry.label))),
    );
  }

  function renderEncounter() {
    const box = $('encounter');
    const enc = game.current;
    if (!enc) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    box.hidden = false;
    const controls = enc.finished
      ? [el('button', { type: 'button', textContent: '조우 종료', onclick: () => { game.close(); render(); } })]
      : [
          el('p', { className: 'muted', textContent: hasTest(enc) ? '주사위로 판정한 결과를 고르세요.' : '선택하세요.' }),
          ...enc.choices.map((choice, i) =>
            el('button', { type: 'button', onclick: () => { game.choose(i); render(); } }, renderText(choiceLabel(choice.label))),
          ),
          el('button', { type: 'button', textContent: '중단', onclick: () => { game.close(); render(); } }),
        ];
    box.replaceChildren(el('h2', { textContent: enc.title }), ...transcriptNodes(enc), el('div', {}, controls));
  }

  function hasTest(enc) {
    return enc.choices.some((c) => c.label === 'Pass' || c.label === 'Fail');
  }

  function renderHistory() {
    $('history').replaceChildren(
      ...game.history.map((enc) =>
        el('li', {}, [
          el('details', {}, [
            el('summary', { textContent: enc.title + (enc.aborted ? ' (중단됨)' : '') }),
            ...transcriptNodes(enc),
          ]),
        ]),
      ),
    );
  }

  function render() {
    renderDecks();
    renderEncounter();
    renderHistory();
  }

  // ---- 설정 ----
  const select = $('ancient-one');
  for (const name of game.data.ancientOnes) select.append(el('option', { value: name, textContent: name }));
  select.onchange = () => {
    if (game.current && !game.current.finished) game.close();
    hideSpacePicker();
    game.setAncientOne(select.value);
    render();
  };
  $('reset-decks').onclick = () => {
    if (!confirm('모든 카드 더미를 다시 섞을까요?')) return;
    game.resetDecks();
    render();
  };

  render();
})();
