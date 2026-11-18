// UI: 시작 화면 → 설정(확장·고대의 존재·사이드 보드) → 게임(더미 버튼 → 장소 선택 → 뽑기 → 단계별 진행).
// 디자인은 최소한, 흐름 위주. 상태가 바뀔 때마다 자동 저장한다.
(function () {
  'use strict';

  const DATA = window.EH_DATA;
  const SKILLS = { Lore: '지식', Influence: '영향력', Observation: '관찰력', Strength: '힘', Will: '의지' };
  const LABELS = { Pass: '성공 (Pass)', Fail: '실패 (Fail)' };
  const SCREENS = ['start-screen', 'setup-screen', 'game-screen'];

  let game = null;
  const $ = (id) => document.getElementById(id);

  function el(tag, props = {}, children = []) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...[children].flat());
    return node;
  }

  function showScreen(id) {
    hideMessage();
    for (const s of SCREENS) $(s).hidden = s !== id;
  }

  // 화면 안 확인/알림 상자 (artifact 등 일부 환경은 confirm()/alert()를 막는다)
  function showMessage(text, buttons = [{ label: '확인' }]) {
    const box = $('message-box');
    box.hidden = false;
    box.replaceChildren(
      el('p', { textContent: text }),
      ...buttons.map((b) => el('button', { type: 'button', textContent: b.label, onclick: () => { hideMessage(); b.onclick?.(); } })),
    );
    box.querySelector('button').focus();
  }

  function hideMessage() {
    $('message-box').hidden = true;
    $('message-box').replaceChildren();
  }

  function askConfirm(text, onYes) {
    showMessage(text, [{ label: '예', onclick: onYes }, { label: '아니요' }]);
  }

  const expansionName = (id) => {
    const e = DATA.expansions.find((x) => x.id === id);
    return e ? `${e.ko} (${e.id})` : id;
  };
  const boardName = (id) => DATA.boards.find((b) => b.id === id)?.ko ?? id;

  function configSummary(config) {
    const parts = [`고대의 존재: ${config.ancientOne}`, `확장: ${config.expansions.map(expansionName).join(', ')}`];
    if (config.boards.length) parts.push(`사이드 보드: ${config.boards.map(boardName).join(', ')}`);
    return parts.join(' / ');
  }

  // ---------------- 시작 화면 ----------------
  function showStart() {
    const saved = EHStorage.load();
    const ok = saved && saved.version === EHEngine.SAVE_VERSION;
    $('saved-game').hidden = !ok;
    if (ok) {
      const when = new Date(saved.savedAt).toLocaleString('ko-KR');
      $('saved-summary').textContent =
        `저장된 게임 (${when}, 조우 ${saved.history.length}회${saved.current ? ', 진행 중인 조우 있음' : ''}) — ${configSummary(saved.config)}`;
    }
    showScreen('start-screen');
  }

  $('continue-game').onclick = () => {
    try {
      game = EHEngine.Game.fromJSON(DATA, EHStorage.load());
    } catch (e) {
      showMessage(`저장된 게임을 불러올 수 없습니다: ${e.message}`);
      return;
    }
    enterGame();
  };

  $('new-game').onclick = () => {
    if (EHStorage.load()) askConfirm('새 게임을 시작하면 저장된 게임이 지워집니다. 계속할까요?', showSetup);
    else showSetup();
  };

  // ---------------- 설정 화면 ----------------
  function selectedExpansions() {
    return [...document.querySelectorAll('input[name=expansion]:checked')].map((i) => i.value);
  }

  function showSetup() {
    $('expansion-choices').replaceChildren(
      ...DATA.expansions.map((e) =>
        el('label', {}, [
          el('input', { type: 'checkbox', name: 'expansion', value: e.id, checked: true, disabled: !!e.core, onchange: refreshSetup }),
          ` ${expansionName(e.id)}`,
          el('br'),
        ]),
      ),
    );
    $('ancient-one-choices').value = '';
    refreshSetup();
    showScreen('setup-screen');
  }

  // 확장 선택에 따라 고대의 존재 / 사이드 보드 목록을 다시 그린다
  function refreshSetup() {
    const exps = selectedExpansions();
    const select = $('ancient-one-choices');
    const previous = select.value;
    select.replaceChildren(
      el('option', { value: '', textContent: '(선택)' }),
      ...DATA.ancientOnes
        .filter((a) => exps.includes(a.set))
        .map((a) => el('option', { value: a.id, textContent: `${a.id} — ${expansionName(a.set)}` })),
    );
    select.value = [...select.options].some((o) => o.value === previous) ? previous : '';

    const checked = new Set([...document.querySelectorAll('input[name=board]:checked')].map((i) => i.value));
    const required = new Set(EHEngine.requiredBoards(DATA, select.value));
    const boards = DATA.boards.filter((b) => exps.includes(b.set));
    $('board-choices').replaceChildren(
      ...boards.map((b) =>
        el('label', {}, [
          el('input', {
            type: 'checkbox', name: 'board', value: b.id,
            checked: required.has(b.id) || checked.has(b.id),
            disabled: required.has(b.id),
          }),
          ` ${b.ko}${required.has(b.id) ? ' (이 고대의 존재는 필수)' : ''}`,
          el('br'),
        ]),
      ),
    );
    $('no-boards').hidden = boards.length > 0;
    $('start-game').disabled = !select.value;
  }

  $('ancient-one-choices').onchange = refreshSetup;
  $('random-ancient-one').onclick = () => {
    const options = [...$('ancient-one-choices').options].filter((o) => o.value);
    $('ancient-one-choices').value = options[Math.floor(Math.random() * options.length)].value;
    refreshSetup();
  };
  $('cancel-setup').onclick = showStart;
  $('start-game').onclick = () => {
    game = new EHEngine.Game(DATA, {
      expansions: selectedExpansions(),
      ancientOne: $('ancient-one-choices').value,
      boards: [...document.querySelectorAll('input[name=board]:checked')].map((i) => i.value),
    });
    enterGame();
  };

  // ---------------- 게임 화면 ----------------
  function enterGame() {
    $('game-summary').textContent = configSummary(game.config);
    hideSpacePicker();
    showScreen('game-screen');
    update();
  }

  $('go-home').onclick = () => {
    save();
    game = null;
    showStart();
  };

  $('reset-decks').onclick = () => {
    askConfirm('모든 카드 더미를 다시 섞을까요? (기록은 유지됩니다)', () => {
      game.resetDecks();
      update();
    });
  };

  function save() {
    if (!game) return;
    const ok = EHStorage.save(game);
    $('save-status').textContent = ok ? `자동 저장됨 ${new Date().toLocaleTimeString('ko-KR')}` : '⚠ 저장 실패 (브라우저 저장소 사용 불가)';
  }

  // 상태 변경 후 항상 호출: 다시 그리고 저장
  function update() {
    renderDecks();
    renderEncounter();
    renderHistory();
    save();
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

  const choiceLabel = (label) => LABELS[label] ?? label;

  function deckButtonText(deck) {
    let text = deck.def.name;
    if (deck.def.board) text += ` [${boardName(deck.def.board)}]`;
    if (deck.def.peekTop) {
      const top = deck.peek();
      if (top) text += ` (탐험 토큰 위치: ${top.location})`;
    }
    return `${text} — ${deck.drawPile.length}/${deck.size}장`;
  }

  function renderDecks() {
    const busy = game.current && !game.current.finished;
    $('decks').replaceChildren(
      ...game.availableDecks().map((deck) =>
        el('div', { className: 'deck' }, [
          el('button', { type: 'button', textContent: deckButtonText(deck), disabled: busy, onclick: () => onDeckClick(deck) }),
        ]),
      ),
    );
  }

  function onDeckClick(deck) {
    if (deck.def.type === 'spaces') showSpacePicker(deck);
    else startEncounter(deck.key);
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

  function startEncounter(deckKey, space = null) {
    hideSpacePicker();
    game.start(deckKey, space);
    update();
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
    const close = () => { game.close(); update(); };
    const hasTest = enc.choices.some((c) => c.label === 'Pass' || c.label === 'Fail');
    const controls = enc.finished
      ? [el('button', { type: 'button', textContent: '조우 종료', onclick: close })]
      : [
          el('p', { className: 'muted', textContent: hasTest ? '주사위로 판정한 결과를 고르세요.' : '선택하세요.' }),
          ...enc.choices.map((choice, i) =>
            el('button', { type: 'button', onclick: () => { game.choose(i); update(); } }, renderText(choiceLabel(choice.label))),
          ),
          el('button', { type: 'button', textContent: '중단', onclick: close }),
        ];
    box.replaceChildren(el('h2', { textContent: enc.title }), ...transcriptNodes(enc), el('div', {}, controls));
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

  showStart();
})();
