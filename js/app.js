// UI: 초기 화면(이어하기/새 게임) → 설정(확장·고대의 존재·사이드 보드) → 카드 더미 화면 → 카드 팝업(칸 선택 → 단계별 진행).
// 한 화면 고정 레이아웃. 상태가 바뀔 때마다 자동 저장한다.
(function () {
  'use strict';

  const DATA = window.EH_DATA;
  const SKILLS = { Lore: '지식', Influence: '영향력', Observation: '관찰력', Strength: '힘', Will: '의지' };
  const LABELS = { Pass: '성공', Fail: '실패' };
  // 한국어판 표기 (docs/reference/glossary.md)
  const PLACE_KO = {
    City: '도시', Wilderness: '황무지', Sea: '바다',
    Arkham: '아컴', 'Buenos Aires': '부에노스아이레스', 'San Francisco': '샌프란시스코',
    Istanbul: '이스탄불', London: '런던', Rome: '로마',
    Shanghai: '상하이', Sydney: '시드니', Tokyo: '도쿄',
    'The Amazon': '아마존', 'The Pyramids': '피라미드', 'The Heart of Africa': '아프리카 심장부',
    'The Himalayas': '히말라야 산맥', Tunguska: '퉁구스카', Antarctica: '남극',
    'Great Hall of Celaeno': '셀리노의 위대한 전당',
  };
  const SCREENS = ['start-screen', 'setup-screen', 'game-screen'];

  let game = null;
  let pendingDeck = null; // 칸 선택 중인 더미
  let showPast = false; // 팝업에서 지난 단계 펼침 여부
  const $ = (id) => document.getElementById(id);

  function el(tag, props = {}, children = []) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...[children].flat().filter((c) => c !== null && c !== undefined));
    return node;
  }

  const placeKo = (name) => PLACE_KO[name] ?? null;
  const expansionName = (id) => DATA.expansions.find((x) => x.id === id)?.ko ?? id;
  const boardName = (id) => DATA.boards.find((b) => b.id === id)?.ko ?? id;

  function showScreen(id) {
    closeOverlay('message-overlay');
    for (const s of SCREENS) $(s).hidden = s !== id;
  }

  function openOverlay(id) { $(id).hidden = false; $(id).querySelector('button')?.focus(); }
  function closeOverlay(id) { $(id).hidden = true; }

  // 화면 안 확인/알림 상자 (artifact 등 일부 환경은 confirm()/alert()를 막는다)
  function showMessage(text, buttons = [{ label: '확인', primary: true }]) {
    $('message-box').replaceChildren(
      el('p', { textContent: text }),
      el('div', { className: 'row' }, buttons.map((b) =>
        el('button', {
          type: 'button', textContent: b.label, className: b.primary ? 'btn btn-primary' : 'btn btn-quiet',
          onclick: () => { closeOverlay('message-overlay'); b.onclick?.(); },
        }))),
    );
    openOverlay('message-overlay');
  }

  function askConfirm(text, onYes, yesLabel = '예') {
    showMessage(text, [{ label: '아니요' }, { label: yesLabel, primary: true, onclick: onYes }]);
  }

  function configSummary(config) {
    const parts = [config.expansions.map(expansionName).join(' · ')];
    if (config.boards.length) parts.push(config.boards.map(boardName).join(' · '));
    return parts.join(' / ');
  }

  // ---------------- 초기 화면 ----------------
  function showStart() {
    const saved = EHStorage.load();
    const ok = !!saved && saved.version === EHEngine.SAVE_VERSION;
    $('saved-game').hidden = !ok;
    $('continue-game').hidden = !ok;
    $('new-game').className = ok ? 'btn' : 'btn btn-primary';
    if (ok) {
      const when = new Date(saved.savedAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
      $('saved-when').textContent = `${saved.config.ancientOne} — 조우 ${saved.history.length}회${saved.current ? ' · 진행 중' : ''}`;
      $('saved-summary').textContent = `${when} 저장 · ${configSummary(saved.config)}`;
    }
    showScreen('start-screen');
    (ok ? $('continue-game') : $('new-game')).focus();
  }

  $('continue-game').onclick = () => {
    try {
      game = EHEngine.Game.fromJSON(DATA, EHStorage.load());
    } catch (e) {
      showMessage(`저장된 게임을 불러올 수 없습니다 (${e.message}). 새 게임을 시작해 주세요.`);
      return;
    }
    enterGame();
  };

  $('new-game').onclick = () => {
    if (EHStorage.load()) askConfirm('새 게임을 시작하면 저장된 게임이 지워집니다. 계속할까요?', showSetup, '새 게임');
    else showSetup();
  };

  // ---------------- 설정 화면 ----------------
  const checkedValues = (name) => [...document.querySelectorAll(`input[name=${name}]:checked`)].map((i) => i.value);

  function chip(name, value, title, subtitle, { checked = false, disabled = false, onchange = null } = {}) {
    return el('label', { className: 'chip' }, [
      el('input', { type: 'checkbox', name, value, checked, disabled, onchange }),
      el('span', {}, [title, subtitle ? el('small', { textContent: subtitle }) : null]),
    ]);
  }

  function showSetup() {
    $('expansion-choices').replaceChildren(
      ...DATA.expansions.map((e) => chip('expansion', e.id, e.ko, e.id, { checked: true, disabled: !!e.core, onchange: refreshSetup })),
    );
    $('ancient-one-choices').value = '';
    refreshSetup();
    showScreen('setup-screen');
  }

  // 확장 선택에 따라 고대의 존재 / 사이드 보드 목록을 다시 그린다
  function refreshSetup() {
    const exps = checkedValues('expansion');
    const select = $('ancient-one-choices');
    const previous = select.value;
    select.replaceChildren(
      el('option', { value: '', textContent: '고대의 존재를 고르세요' }),
      ...DATA.ancientOnes
        .filter((a) => exps.includes(a.set))
        .map((a) => el('option', { value: a.id, textContent: `${a.id} (${expansionName(a.set)})` })),
    );
    select.value = [...select.options].some((o) => o.value === previous) ? previous : '';

    const checked = new Set(checkedValues('board'));
    const required = new Set(EHEngine.requiredBoards(DATA, select.value));
    const boards = DATA.boards.filter((b) => exps.includes(b.set));
    $('board-choices').replaceChildren(
      ...boards.map((b) => chip('board', b.id, b.ko.replace(/ (사이드 )?보드$/, ''), b.name, {
        checked: required.has(b.id) || checked.has(b.id), disabled: required.has(b.id),
      })),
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
      expansions: checkedValues('expansion'),
      ancientOne: $('ancient-one-choices').value,
      boards: checkedValues('board'),
    });
    enterGame();
  };

  // ---------------- 카드 더미 화면 ----------------
  function enterGame() {
    $('game-ao').textContent = game.ancientOne;
    $('game-summary').textContent = configSummary(game.config);
    pendingDeck = null;
    showPast = false;
    showScreen('game-screen');
    update();
  }

  $('go-home').onclick = () => {
    save();
    game = null;
    closeOverlay('encounter-overlay');
    showStart();
  };
  $('reset-decks').onclick = () => {
    askConfirm('모든 카드 더미를 다시 섞을까요? 기록은 그대로 남습니다.', () => { game.resetDecks(); update(); }, '다시 섞기');
  };
  $('open-history').onclick = () => { renderHistory(); openOverlay('history-overlay'); };

  function save() {
    if (!game) return;
    const ok = EHStorage.save(game);
    $('save-status').textContent = ok ? `저장됨 ${new Date().toLocaleTimeString('ko-KR', { timeStyle: 'short' })}` : '⚠ 저장 안 됨';
  }

  function update() {
    renderDecks();
    renderEncounter();
    save();
  }

  // 더미 → 타일 표시 정보 { cat, kind, name, ko }
  function deckInfo(deck) {
    const { key, def } = deck;
    const rest = def.name.replace(/^(Research|Special) - /, '');
    if (key === 'general') return { cat: 'location', kind: '일반 조우', name: 'General', ko: '도시 · 황무지 · 바다' };
    if (key === 'america') return { cat: 'location', kind: '지역 조우', name: 'America', ko: '아메리카' };
    if (key === 'europe') return { cat: 'location', kind: '지역 조우', name: 'Europe', ko: '유럽' };
    if (key === 'asia') return { cat: 'location', kind: '지역 조우', name: 'Asia / Australia', ko: '아시아/호주' };
    if (key === 'otherWorld') return { cat: 'otherworld', kind: '다른 세계 조우', name: 'Other World', ko: '차원문' };
    if (key === 'expedition') {
      const top = deck.peek();
      return { cat: 'expedition', kind: '탐험 조우', name: top?.location ?? 'Expedition', ko: `다음 장소${top && placeKo(top.location) ? ` · ${placeKo(top.location)}` : ''}` };
    }
    if (key.startsWith('research:')) {
      return def.board
        ? { cat: 'board', kind: `조사 조우 · ${boardName(def.board)}`, name: rest, ko: '단서 토큰' }
        : { cat: 'research', kind: '조사 조우', name: rest, ko: '단서 토큰' };
    }
    if (key.startsWith('special:')) return { cat: 'special', kind: '특수 조우', name: rest, ko: '' };
    if (def.board) return { cat: 'board', kind: boardName(def.board), name: def.name, ko: '지역 조우' };
    return { cat: 'location', kind: '조우', name: def.name, ko: '' };
  }

  function renderDecks() {
    $('decks').replaceChildren(
      ...game.availableDecks().map((deck) => {
        const info = deckInfo(deck);
        return el('button', {
          type: 'button', className: `deck-tile cat-${info.cat}`,
          title: `${info.kind} — ${info.name}`,
          onclick: () => onDeckClick(deck),
        }, [
          el('span', { className: 'kind', textContent: info.kind }),
          el('span', { className: 'name', textContent: info.name }),
          el('span', { className: 'meta' }, [
            el('span', { className: 'ko', textContent: info.ko }),
            el('span', { textContent: `${deck.drawPile.length}/${deck.size}` }),
          ]),
        ]);
      }),
    );
  }

  function onDeckClick(deck) {
    if (game.current && !game.current.finished) { renderEncounter(); return; }
    showPast = false;
    if (deck.def.type === 'spaces') {
      pendingDeck = deck;
      renderEncounter();
    } else {
      startEncounter(deck.key);
    }
  }

  function startEncounter(deckKey, space = null) {
    pendingDeck = null;
    showPast = false;
    game.start(deckKey, space);
    update();
  }

  // ---------------- 카드 팝업 ----------------
  function renderText(text, className = 'card-text') {
    const p = el('p', { className });
    text.split(/(\{(?:Lore|Influence|Observation|Strength|Will)\})/).forEach((part) => {
      const m = part.match(/^\{(\w+)\}$/);
      p.append(m ? el('span', { className: 'skill', textContent: SKILLS[m[1]], title: m[1] }) : part);
    });
    return p;
  }

  const choiceText = (label) => LABELS[label] ?? label;
  const choiceClass = (label) => (label === 'Pass' ? 'pass' : label === 'Fail' ? 'fail' : '');

  // transcript를 선택지 기준으로 나눈 단계들: [{ choice, texts }]
  function segments(enc) {
    const segs = [{ choice: null, texts: [] }];
    for (const t of enc.transcript) {
      if (t.type === 'choice') segs.push({ choice: t.label, texts: [] });
      else segs[segs.length - 1].texts.push(t.text);
    }
    return segs;
  }

  function cardHead(kind, title, loc) {
    return el('header', { className: 'card-head' }, [
      el('div', { className: 'kind', textContent: kind }),
      el('h2', { id: 'encounter-title', textContent: title }),
      loc ? el('div', { className: 'loc', textContent: loc }) : null,
    ]);
  }

  function renderEncounter() {
    const box = $('encounter');
    const enc = game?.current;
    if (!enc && !pendingDeck) { closeOverlay('encounter-overlay'); return; }

    if (!enc) {
      // 칸 선택 단계
      const info = deckInfo(pendingDeck);
      box.replaceChildren(
        cardHead(info.kind, info.name, '조사자가 있는 칸을 고르세요'),
        el('div', { className: 'card-body' }, [
          el('div', { className: 'space-grid' }, pendingDeck.def.spaces.map((space) =>
            el('button', { type: 'button', onclick: () => startEncounter(pendingDeck.key, space) }, [
              space, placeKo(space) ? el('small', { textContent: placeKo(space) }) : null,
            ]))),
        ]),
        el('footer', { className: 'card-foot' }, [
          el('div', { className: 'foot-row' }, [
            el('span'),
            el('button', { type: 'button', className: 'btn btn-quiet', textContent: '취소', onclick: () => { pendingDeck = null; renderEncounter(); } }),
          ]),
        ]),
      );
      openOverlay('encounter-overlay');
      return;
    }

    const info = deckInfo(game.decks[enc.deckKey]);
    const loc = enc.space ?? enc.card.location ?? null;
    const segs = segments(enc);
    const current = segs[segs.length - 1];
    const past = segs.slice(0, -1);

    const body = [];
    if (past.length) {
      body.push(el('div', { className: 'trail' }, [
        '진행:',
        ...segs.slice(1).map((s) => el('span', { className: `step ${choiceClass(s.choice)}`, textContent: choiceText(s.choice) })),
        el('button', { type: 'button', textContent: showPast ? '접기' : '지난 내용 보기', onclick: () => { showPast = !showPast; renderEncounter(); } }),
      ]));
      if (showPast) {
        past.forEach((s, i) => body.push(el('div', { className: 'past' }, [
          ...s.texts.map((t) => renderText(t)),
          el('p', { className: 'made', textContent: `▶ ${choiceText(segs[i + 1].choice)}` }),
        ])));
      }
    }
    current.texts.forEach((t) => body.push(renderText(t)));
    if (!current.texts.length) body.push(el('p', { className: 'card-text', textContent: '(추가 효과 없음)' }));

    const foot = [];
    if (enc.finished) {
      foot.push(el('button', { type: 'button', className: 'btn-card done', textContent: '조우 종료', onclick: () => { game.close(); update(); } }));
    } else {
      const labels = enc.choices.map((c) => c.label);
      const isTest = labels.length === 2 && labels.includes('Pass') && labels.includes('Fail');
      if (isTest) {
        foot.push(el('p', { className: 'prompt', textContent: '주사위를 굴려 판정한 결과를 고르세요.' }));
        foot.push(el('div', { className: 'verdict' }, ['Pass', 'Fail'].map((label) =>
          el('button', { type: 'button', className: choiceClass(label), onclick: () => choose(labels.indexOf(label)) }, [
            choiceText(label), el('small', { textContent: label === 'Pass' ? '5·6이 하나 이상' : '5·6이 없음' }),
          ]))));
      } else {
        foot.push(el('p', { className: 'prompt', textContent: '어떻게 할지 고르세요.' }));
        foot.push(el('div', { className: 'options' }, enc.choices.map((c, i) =>
          el('button', { type: 'button', onclick: () => choose(i) }, renderText(choiceText(c.label), '')))));
      }
      foot.push(el('div', { className: 'foot-row' }, [
        el('span'),
        el('button', {
          type: 'button', className: 'btn btn-quiet', textContent: '조우 중단',
          onclick: () => askConfirm('이 조우를 중단할까요? 카드는 버린 더미로 갑니다.', () => { game.close(); update(); }, '중단'),
        }),
      ]));
    }

    box.replaceChildren(
      cardHead(`${info.kind} · #${enc.card.id}`, enc.deckName.replace(/^(Research|Special) - /, ''), loc ? [loc, placeKo(loc)].filter(Boolean).join(' · ') : null),
      el('div', { className: 'card-body' }, body),
      el('footer', { className: 'card-foot' }, foot),
    );
    openOverlay('encounter-overlay');
    box.querySelector('.card-body').scrollTop = 0;
  }

  function choose(index) {
    game.choose(index);
    update();
  }

  // ---------------- 기록 팝업 ----------------
  function renderHistory() {
    const items = game.history.map((enc) =>
      el('details', {}, [
        el('summary', {}, [enc.title, enc.aborted ? el('span', { className: 'aborted', textContent: '중단됨' }) : null]),
        ...enc.transcript.map((t) => (t.type === 'text' ? renderText(t.text, '') : el('p', { className: 'made', textContent: `▶ ${choiceText(t.label)}` }))),
      ]));
    $('history').replaceChildren(
      el('header', {}, [
        el('h2', { textContent: `조우 기록 (${game.history.length})` }),
        el('button', { type: 'button', className: 'btn btn-quiet', textContent: '닫기', onclick: () => closeOverlay('history-overlay') }),
      ]),
      el('div', { className: 'list' }, items.length ? items : [el('p', { className: 'empty', textContent: '아직 기록이 없습니다.' })]),
    );
  }

  // Esc: 기록·확인 팝업만 닫는다 (진행 중인 조우는 실수로 닫히지 않게)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('message-overlay').hidden) closeOverlay('message-overlay');
    else if (!$('history-overlay').hidden) closeOverlay('history-overlay');
    else if (pendingDeck) { pendingDeck = null; renderEncounter(); }
  });
  for (const id of ['history-overlay', 'message-overlay']) {
    $(id).addEventListener('click', (e) => { if (e.target === e.currentTarget) closeOverlay(id); });
  }

  showStart();
})();
