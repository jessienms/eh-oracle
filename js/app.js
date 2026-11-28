// UI: 초기 화면(이어하기/새 게임/언어) → 설정(확장·고대의 존재·사이드 보드) → 카드 더미 화면 → 카드 팝업(칸 선택 → 단계별 진행).
// 한 화면 고정 레이아웃. 상태가 바뀔 때마다 자동 저장한다. 문구·이름·카드 텍스트는 EHI18n으로 표시 언어에 맞춘다.
(function () {
  'use strict';

  const DATA = window.EH_DATA;
  const I = window.EHI18n;
  const t = (key, vars) => I.t(key, vars);
  const SCREENS = ['start-screen', 'setup-screen', 'game-screen'];

  let game = null;
  let pendingDeck = null; // 칸 선택 중인 더미
  let showPast = false; // 팝업에서 지난 단계 펼침 여부
  let revealNext = null; // 다음 렌더에서 연출: 'flip'(새 카드) | 'text'(선택 후 다음 문단)
  let currentReveal = null; // 진행 중인 글자 드러내기 (건너뛰기용)
  let showOriginal = false; // 팝업에서 카드 원문(영문) 보기 — 번역 확인용, 새 카드마다 꺼짐
  const $ = (id) => document.getElementById(id);

  function el(tag, props = {}, children = []) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...[children].flat().filter((c) => c !== null && c !== undefined && c !== ''));
    return node;
  }

  const ko = () => I.lang === 'ko';
  const expansionName = (id) => (ko() ? DATA.expansions.find((x) => x.id === id)?.ko ?? id : id);
  const boardName = (id) => {
    const b = DATA.boards.find((x) => x.id === id);
    if (!b) return id;
    return ko() ? b.ko : `${b.name} side board`;
  };
  const boardShort = (id) => {
    const b = DATA.boards.find((x) => x.id === id);
    return ko() ? b.ko.replace(/ (사이드 )?보드$/, '') : b.name;
  };

  // 정적 문구 (data-i18n) 적용
  function applyStaticText() {
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria, { n: '' }).trim());
    for (const b of document.querySelectorAll('.lang-switch button[data-lang]')) b.setAttribute('aria-checked', String(b.dataset.lang === I.lang));
    for (const b of document.querySelectorAll('.lang-switch button[data-voice]')) b.setAttribute('aria-checked', String(b.dataset.voice === EHVoice.setting));
    $('voice-switch').hidden = !EHVoice.available;
    renderVoiceDownload();
    renderArtDownload();
    for (const b of document.querySelectorAll('.lang-switch button[data-sfx]')) b.setAttribute('aria-checked', String(b.dataset.sfx === EHSfx.setting));
    $('sfx-switch').hidden = !EHSfx.available;
  }

  function showScreen(id) {
    closeOverlay('message-overlay');
    for (const s of SCREENS) $(s).hidden = s !== id;
    focusPrimary($(id)); // 키보드 조작: 새 화면의 기본 항목에 포커스
  }

  // 팝업: 열 때 그 전 포커스를 기억했다가 닫으면 돌려준다 (키보드 조작)
  function openOverlay(id) {
    const o = $(id);
    if (o.hidden) {
      o.returnFocus = document.activeElement;
      o.hidden = false;
      o.querySelector('button:not(.original-toggle)')?.focus({ preventScroll: true });
    }
  }
  function closeOverlay(id) {
    const o = $(id);
    if (o.hidden) return;
    o.hidden = true;
    const active = document.activeElement;
    if ((!active || active === document.body || o.contains(active)) && o.returnFocus?.isConnected) o.returnFocus.focus({ preventScroll: true });
  }

  // 화면 안 확인/알림 상자 (artifact 등 일부 환경은 confirm()/alert()를 막는다)
  function showMessage(text, buttons = [{ label: t('msg.ok'), primary: true }]) {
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

  function askConfirm(text, onYes, yesLabel = t('msg.yes')) {
    showMessage(text, [{ label: t('msg.no') }, { label: yesLabel, primary: true, onclick: onYes }]);
  }

  function configSummary(config) {
    const parts = [config.expansions.map(expansionName).join(' · ')];
    if (config.boards.length) parts.push(config.boards.map(boardName).join(' · '));
    return parts.join(' / ');
  }

  // ---------------- 초기 화면 ----------------
  function showStart() {
    applyStaticText();
    const saved = EHStorage.load();
    const ok = !!saved && saved.version === EHEngine.SAVE_VERSION;
    $('saved-game').hidden = !ok;
    $('continue-game').hidden = !ok;
    $('new-game').className = ok ? 'btn' : 'btn btn-primary';
    if (ok) {
      const when = new Date(saved.savedAt).toLocaleString(ko() ? 'ko-KR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
      $('saved-when').textContent = t('start.saved', {
        ao: I.name(saved.config.ancientOne), n: saved.history.length, current: saved.current ? t('start.savedCurrent') : '',
      });
      $('saved-summary').textContent = t('start.savedAt', { when, summary: configSummary(saved.config) });
    }
    showScreen('start-screen');
  }

  for (const b of document.querySelectorAll('.lang-switch button[data-lang]')) {
    b.onclick = () => { I.setLang(b.dataset.lang); showStart(); b.focus(); };
  }
  // ---- 음성 미리 받기 ----
  let downloading = null; // { done, total } 받는 중이면
  const mb = (n) => (n / 1024 / 1024).toFixed(0);

  async function renderVoiceDownload(errorText = '') {
    const box = $('voice-download');
    if (!EHVoice.available) { box.hidden = true; return; }
    const st = downloading ? null : await EHVoice.downloadStatus();
    if (st?.unsupported) { box.hidden = true; return; }
    box.hidden = false;
    const parts = [];
    if (downloading) {
      const pct = Math.floor((downloading.done / downloading.total) * 100);
      parts.push(el('span', { textContent: t('dl.progress', { pct, done: mb(downloading.done), total: mb(downloading.total) }) }),
        el('progress', { max: 100, value: pct }));
    } else if (st.complete) {
      parts.push(el('span', { className: 'ok', textContent: t('dl.done', { size: mb(st.total) }) }),
        el('button', { type: 'button', textContent: t('dl.delete'), onclick: deleteVoice }));
    } else {
      parts.push(el('button', {
        type: 'button', className: 'primary',
        textContent: st.stored ? t('dl.resume', { done: mb(st.stored), total: mb(st.total) }) : t('dl.start', { size: mb(st.total) }),
        onclick: downloadVoice,
      }));
      if (errorText) parts.push(el('span', { className: 'err', textContent: errorText }));
    }
    parts.push(el('button', { type: 'button', textContent: t('dl.check'), onclick: checkVoice }));
    box.replaceChildren(el('span', { className: 'label', textContent: t('dl.label') }), ...parts);
  }

  // 낭독 점검: 기기에서 어느 단계가 막히는지 화면에 보여준다
  async function checkVoice() {
    EHVoice.unlock(); // 탭 안에서 오디오를 깨운다
    EHSfx.unlock();
    showMessage(t('dl.checking'), []);
    const steps = await EHVoice.diagnose();
    const lines = steps.map((s) => `${s.ok ? '✓' : '✗'} ${s.name} — ${s.detail}`);
    showMessage(`${t('dl.checkTitle')}\n\n${lines.join('\n')}`);
  }

  async function downloadVoice() {
    if (downloading) return;
    downloading = { done: 0, total: 1 };
    renderVoiceDownload();
    let last = 0;
    try {
      await EHVoice.downloadAll((done, total) => {
        downloading = { done, total };
        const now = performance.now();
        if (now - last > 150 || done === total) { last = now; renderVoiceDownload(); }
      });
      downloading = null;
      renderVoiceDownload();
    } catch (e) {
      downloading = null;
      renderVoiceDownload(t('dl.failed'));
    }
  }

  function deleteVoice() {
    askConfirm(t('dl.deleteAsk'), async () => { await EHVoice.clearDownloads(); renderVoiceDownload(); }, t('dl.delete'));
  }

  // ---------------- 그림 미리 받기 ----------------
  // 장면 삽화 전체(낱장 파일)를 서비스 워커의 그림 저장소(Cache API)에 미리 넣는다 → 사이트가 내려가거나 오프라인이어도 그림이 나옴.
  // 서비스 워커가 그림을 '저장본 우선'으로 읽으므로 따로 읽는 코드가 없다. 웹앱 주소(HTTPS)에서만 (Artifact 게시본은 그림이 묶음이라 해당 없음)
  const ART_CACHE = 'eh-assets-v1'; // sw.js의 ASSETS와 같아야 한다 (테스트가 확인)
  const ART_PARALLEL = 6;
  let artBusy = null; // { done, total, bytes } 받는 중이면

  function artFiles() {
    return [...new Set(Object.values(window.EH_ART ?? {}).filter((v) => typeof v === 'string'))];
  }
  const artSupported = () => 'caches' in window && window.isSecureContext && /^https?:$/.test(location.protocol)
    && !!navigator.serviceWorker && artFiles().length > 0;
  const artFileUrl = (f) => new URL(f, location.href).href;
  async function artStatus() {
    const files = artFiles();
    const cache = await caches.open(ART_CACHE);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const stored = files.filter((f) => have.has(artFileUrl(f))).length;
    return { total: files.length, stored, complete: stored === files.length };
  }
  const artCount = (n) => n.toLocaleString(ko() ? 'ko-KR' : 'en-US');

  async function renderArtDownload(errorText = '') {
    const box = $('art-download');
    if (!artSupported()) { box.hidden = true; return; }
    const parts = [];
    if (artBusy) {
      const pct = Math.floor((artBusy.done / artBusy.total) * 100);
      parts.push(el('span', { textContent: t('art.progress', { pct, done: artCount(artBusy.done), total: artCount(artBusy.total), mb: mb(artBusy.bytes) }) }),
        el('progress', { max: 100, value: pct }));
    } else {
      let st;
      try { st = await artStatus(); } catch { box.hidden = true; return; }
      if (artBusy) return; // 그사이 받기가 시작됨
      if (st.complete) {
        parts.push(el('span', { className: 'ok', textContent: t('art.done', { n: artCount(st.total) }) }),
          el('button', { type: 'button', textContent: t('dl.delete'), onclick: deleteArt }));
      } else {
        parts.push(el('button', {
          type: 'button', className: 'primary',
          textContent: st.stored ? t('art.resume', { done: artCount(st.stored), total: artCount(st.total) }) : t('art.start', { n: artCount(st.total) }),
          onclick: downloadArt,
        }));
        if (errorText) parts.push(el('span', { className: 'err', textContent: errorText }));
      }
    }
    box.hidden = false;
    box.replaceChildren(el('span', { className: 'label', textContent: t('art.label') }), ...parts);
  }

  async function downloadArt() {
    if (artBusy) return;
    const files = artFiles();
    artBusy = { done: 0, total: files.length, bytes: 0 };
    renderArtDownload();
    let failed = 0;
    let last = 0;
    try {
      const cache = await caches.open(ART_CACHE);
      const have = new Set((await cache.keys()).map((r) => r.url));
      const queue = files.map(artFileUrl);
      const worker = async () => {
        while (queue.length) {
          const url = queue.shift();
          try {
            if (!have.has(url)) {
              const res = await fetch(url, { cache: 'no-cache' });
              if (!res.ok) throw new Error(String(res.status));
              const blob = await res.clone().blob();
              await cache.put(url, res);
              artBusy.bytes += blob.size;
            }
          } catch { failed++; }
          artBusy.done++;
          const now = performance.now();
          if (now - last > 200) { last = now; renderArtDownload(); }
        }
      };
      await Promise.all(Array.from({ length: ART_PARALLEL }, worker));
    } catch { failed = failed || 1; }
    artBusy = null;
    renderArtDownload(failed ? t('dl.failed') : '');
  }

  function deleteArt() {
    askConfirm(t('art.deleteAsk'), async () => {
      const cache = await caches.open(ART_CACHE);
      await Promise.all(artFiles().map((f) => cache.delete(artFileUrl(f))));
      renderArtDownload();
    }, t('dl.delete'));
  }

  for (const b of document.querySelectorAll('.lang-switch button[data-sfx]')) {
    b.onclick = () => { EHSfx.set(b.dataset.sfx); EHSfx.unlock(); EHSfx.play('choice'); applyStaticText(); b.focus(); };
  }
  for (const b of document.querySelectorAll('.lang-switch button[data-voice]')) {
    b.onclick = () => { EHVoice.set(b.dataset.voice); EHVoice.unlock(); applyStaticText(); b.focus(); };
  }

  $('continue-game').onclick = () => {
    try {
      game = EHEngine.Game.fromJSON(DATA, EHStorage.load());
    } catch (e) {
      showMessage(t('start.loadFail', { error: e.message }));
      return;
    }
    enterGame();
  };

  $('new-game').onclick = () => {
    if (EHStorage.load()) askConfirm(t('start.overwrite'), showSetup, t('start.new'));
    else showSetup();
  };

  // ---------------- 설정 화면 ----------------
  const checkedValues = (name) => [...document.querySelectorAll(`input[name=${name}]:checked`)].map((i) => i.value);

  function chip(name, value, title, subtitle, { checked = false, disabled = false, onchange = null } = {}) {
    const label = el('label', { className: 'chip' }, [
      el('input', { type: 'checkbox', name, value, checked, disabled, onchange }),
      el('span', {}, [title, subtitle ? el('small', { textContent: subtitle }) : null]),
    ]);
    label.querySelector('span').setAttribute('data-required', t('setup.required'));
    return label;
  }

  function showSetup() {
    $('expansion-choices').replaceChildren(
      ...DATA.expansions.map((e) => chip('expansion', e.id, expansionName(e.id), ko() ? e.id : e.ko, {
        checked: !!e.core, disabled: !!e.core, onchange: refreshSetup, // 기본: 기본판만 (확장은 모두 꺼짐)
      })),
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
      el('option', { value: '', textContent: t('setup.aoPlaceholder') }),
      ...DATA.ancientOnes
        .filter((a) => exps.includes(a.set))
        .map((a) => el('option', { value: a.id, textContent: `${I.name(a.id)} (${expansionName(a.set)})` })),
    );
    select.value = [...select.options].some((o) => o.value === previous) ? previous : '';

    const checked = new Set(checkedValues('board'));
    const required = new Set(EHEngine.requiredBoards(DATA, select.value));
    const boards = DATA.boards.filter((b) => exps.includes(b.set));
    $('board-choices').replaceChildren(
      ...boards.map((b) => chip('board', b.id, boardShort(b.id), ko() ? b.name : b.ko.replace(/ (사이드 )?보드$/, ''), {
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
    applyStaticText();
    $('game-ao').textContent = I.name(game.ancientOne);
    $('game-summary').textContent = configSummary(game.config);
    pendingDeck = null;
    showPast = false;
    renderBgm(); // 언어가 바뀌었을 수 있다
    showScreen('game-screen');
    update();
  }

  $('go-home').onclick = () => {
    cancelChoosing();
    EHVoice.stop();
    save();
    game = null;
    closeOverlay('encounter-overlay');
    showStart();
  };
  $('reset-decks').onclick = () => {
    askConfirm(t('game.reshuffleAsk'), () => { game.resetDecks(); update(); }, t('game.reshuffle'));
  };
  $('open-history').onclick = () => { renderHistory(); openOverlay('history-overlay'); };

  // 배경음악 (js/bgm.js): 상단 막대의 이전·재생/멈춤·다음. 효과음·낭독과 함께 들린다
  if (window.EHBgm?.available) {
    $('bgm-controls').hidden = false;
    $('bgm-prev').onclick = () => EHBgm.prev();
    $('bgm-next').onclick = () => EHBgm.next();
    $('bgm-toggle').onclick = () => { EHVoice.unlock(); EHSfx.unlock(); EHBgm.toggle(); };
    EHBgm.onChange(renderBgm);
  }
  // ---------------- 음량 창 ----------------
  // 배경음악(유튜브 0~100) · 효과음 · 낭독(각 0~100 배율). 움직이는 즉시 반영되고 각 모듈이 기기에 저장한다
  const VOLUME_TARGETS = {
    bgm: { mod: () => window.EHBgm, ok: () => !!window.EHBgm?.available },
    sfx: { mod: () => EHSfx, ok: () => EHSfx.available },
    voice: { mod: () => EHVoice, ok: () => EHVoice.available },
  };
  function openVolume() {
    for (const [k, v] of Object.entries(VOLUME_TARGETS)) {
      $(`volume-row-${k}`).hidden = !v.ok();
      if (!v.ok()) continue;
      $(`volume-${k}`).max = v.mod().maxVolume ?? 100; // iPhone·iPad: 효과음·낭독은 200까지
      $(`volume-${k}`).value = v.mod().volume;
      $(`volume-${k}-value`).textContent = v.mod().volume;
    }
    // iPhone·iPad: 배경음악(유튜브) 음량은 기기 볼륨 버튼으로만 → 슬라이더 잠그고 안내
    const bgmFixed = !!window.EHBgm?.available && window.EHBgm.volumeControllable === false;
    $('volume-bgm').disabled = bgmFixed;
    $('volume-bgm-value').textContent = bgmFixed ? '—' : $('volume-bgm').value;
    $('volume-bgm-hint').hidden = !bgmFixed;
    openOverlay('volume-overlay');
    focusables($('volume-overlay')).find((x) => x.type === 'range')?.focus({ preventScroll: true });
  }
  for (const [k, v] of Object.entries(VOLUME_TARGETS)) {
    const input = $(`volume-${k}`);
    input.addEventListener('input', () => {
      v.mod().setVolume(Number(input.value));
      $(`volume-${k}-value`).textContent = input.value;
    });
  }
  $('volume-sfx').addEventListener('change', () => { EHSfx.unlock(); EHSfx.play('choice'); }); // 놓으면 효과음으로 미리듣기
  $('open-volume').onclick = openVolume;
  $('start-volume').onclick = openVolume;
  $('close-volume').onclick = () => closeOverlay('volume-overlay');

  function renderBgm(s = window.EHBgm?.info()) {
    if (!s) return;
    {
      const b = $('bgm-toggle');
      b.textContent = s.playing ? '⏸' : '▶';
      b.classList.toggle('on', s.playing);
      const label = t(s.playing ? 'bgm.pause' : 'bgm.play');
      const status = s.status === 'loading' ? ` — ${t('bgm.loading')}` : s.status === 'failed' ? ` — ${t('bgm.failed')}` : '';
      b.setAttribute('aria-label', label);
      b.title = `${label}${status}\n${s.index + 1}/${s.count} ${s.title}`;
      for (const id of ['bgm-prev', 'bgm-next']) $(id).title = t(id === 'bgm-prev' ? 'bgm.prev' : 'bgm.next');
      if (s.status === 'failed') showMessage(t('bgm.failed'));
      if (s.status === 'blocked') showMessage(t('bgm.blocked'));
    }
  }

  function save() {
    if (!game) return;
    const ok = EHStorage.save(game);
    const time = new Date().toLocaleTimeString(ko() ? 'ko-KR' : 'en-US', { timeStyle: 'short' });
    $('save-status').textContent = ok ? t('game.saved', { time }) : t('game.saveFailed');
  }

  function update() {
    renderDecks();
    renderEncounter();
    save();
    const a = document.activeElement; // 키보드 조작: 포커스가 비었거나 숨겨진 요소에 있으면 채운다
    if (!a || a === document.body || a.closest('[hidden]')) focusPrimary();
  }

  // 더미 → 표시 정보 { cat, kind, en(영문 이름), sub(보조 줄) }
  function deckInfo(deck) {
    const { key, def } = deck;
    const rest = def.name.replace(/^(Research|Special) - /, '');
    if (key === 'general') return { cat: 'location', kind: t('kind.general'), en: 'General', sub: t('tile.general') };
    if (['america', 'europe', 'asia'].includes(key)) return { cat: 'location', kind: t('kind.location'), en: def.name };
    if (key === 'otherWorld') return { cat: 'otherworld', kind: t('kind.otherWorld'), en: 'Other World', sub: t('tile.gate') };
    if (key === 'expedition') {
      const top = deck.peek();
      return { cat: 'expedition', kind: t('kind.expedition'), en: top?.location ?? 'Expedition', sub: t('tile.next') };
    }
    if (key.startsWith('research:')) {
      return def.board
        ? { cat: 'board', kind: `${t('kind.research')} · ${boardShort(def.board)}`, en: rest, sub: t('tile.clue') }
        : { cat: 'research', kind: t('kind.research'), en: rest, sub: t('tile.clue') };
    }
    if (key.startsWith('special:')) return { cat: 'special', kind: t('kind.special'), en: rest };
    if (def.board) return { cat: 'board', kind: boardName(def.board), en: def.name, sub: t('kind.location') };
    return { cat: 'location', kind: def.name, en: def.name };
  }

  // 타일 순서: 지역 조우(아메리카·유럽·아시아/호주) → 일반 → 나머지는 데이터 순서 그대로
  const DECK_ORDER = { america: 0, europe: 1, asia: 2, general: 3 };
  const deckRank = (deck, i) => DECK_ORDER[deck.key] ?? 10 + i;

  function renderDecks() {
    const decks = game.availableDecks().map((deck, i) => [deckRank(deck, i), deck]).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
    const focusedKey = document.activeElement?.closest?.('#decks .deck-tile')?.dataset.key; // 다시 그려도 키보드 포커스 유지
    $('decks').replaceChildren(
      ...decks.map((deck) => {
        const info = deckInfo(deck);
        const name = I.name(info.en);
        const alt = name !== info.en ? info.en : I.altName(info.en);
        const back = window.EH_CARD_BACKS?.[cardBackKey(deck.key)];
        const tile = el('button', {
          type: 'button', className: `deck-tile cat-${info.cat}${back ? ' has-back' : ''}`,
          title: `${info.kind} — ${name}`,
          onclick: () => onDeckClick(deck),
        }, [
          el('span', { className: 'kind', textContent: info.kind }),
          el('span', { className: 'name', textContent: name }),
          el('span', { className: 'meta' }, [
            el('span', { className: 'ko', textContent: [info.sub, alt].filter(Boolean).join(' · ') }),
            el('span', { textContent: `${deck.drawPile.length}/${deck.size}` }),
          ]),
        ]);
        tile.dataset.key = deck.key;
        if (back) tile.style.setProperty('--back', `url("${back}")`);
        return tile;
      }),
    );
    if (focusedKey) deckTile(focusedKey)?.focus({ preventScroll: true });
    layoutDecks();
  }

  // 타일 배치: 실제 카드 비율(56:87) 근처에서, 남은 화면에 다 들어가면서 가장 넓게 채우는 열 수·모양을 고른다 (스크롤 없음)
  // 비율은 ±10%까지만 늘이거나 줄여 빈 공간을 줄인다 (1:1.40 ~ 1:1.71)
  const TILE_RATIO = 87 / 56; // 실제 조우 카드 56×87mm
  const RATIO_FLEX = 0.1;
  const TILE_MAX_W = 360;
  const PHONE_COLS = 3;
  function layoutDecks() {
    const grid = $('decks');
    const n = grid.children.length;
    if (!n || grid.offsetParent === null) return;
    const phone = window.innerWidth <= 520;
    const gap = phone ? 6 : 10;
    const { width: W, height: H } = grid.getBoundingClientRect();
    // 폰: 3열 고정, 카드 비율 그대로. 화면에 맞추지 않고 게임 화면 전체가 스크롤된다 (더미 목록 → 그 아래 배경음악 플레이어)
    if (phone) {
      const cols = Math.min(PHONE_COLS, n);
      const w = Math.floor(Math.min((W - gap * (cols - 1)) / cols, TILE_MAX_W));
      grid.style.setProperty('--cols', cols);
      grid.style.setProperty('--tile-w', `${w}px`);
      grid.style.setProperty('--tile-h', `${Math.floor(w * TILE_RATIO)}px`);
      grid.style.setProperty('--tile-gap', `${gap}px`);
      grid.classList.toggle('compact', w < 125);
      return;
    }
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const maxW = Math.min((W - gap * (cols - 1)) / cols, TILE_MAX_W);
      const maxH = (H - gap * (rows - 1)) / rows;
      if (maxW <= 0 || maxH <= 0) continue;
      const ratio = Math.min(TILE_RATIO * (1 + RATIO_FLEX), Math.max(TILE_RATIO * (1 - RATIO_FLEX), maxH / maxW));
      const w = Math.min(maxW, maxH / ratio);
      const area = w * w * ratio;
      // 크기가 거의 같으면(상한에 걸린 경우 등) 줄 수가 적은(가로로 넓게 펼친) 배치를 고른다
      if (!best || area > best.area * 1.02 || (area >= best.area * 0.98 && rows < best.rows)) best = { cols, rows, w, h: w * ratio, area };
    }
    if (!best) return;
    const w = Math.max(40, Math.floor(best.w));
    grid.style.setProperty('--cols', best.cols);
    grid.style.setProperty('--tile-w', `${w}px`);
    grid.style.setProperty('--tile-h', `${Math.floor(best.h)}px`);
    grid.style.setProperty('--tile-gap', `${gap}px`);
    grid.classList.toggle('compact', w < 125);
  }
  new ResizeObserver(() => layoutDecks()).observe($('decks'));

  // 더미 → 카드 뒷면 이미지 (js/card-backs.js). 탐험·조사·특수는 대표 뒷면 하나를 공통으로 쓴다
  function cardBackKey(key) {
    if (key === 'research:Antarctica') return 'researchAntarctica';
    if (key.startsWith('research:')) return 'research';
    if (key.startsWith('special:')) return 'special';
    return key;
  }

  function deckTile(key) {
    return [...$('decks').children].find((b) => b.dataset.key === key) ?? null;
  }

  let lastDeckKey = null; // 조우 팝업이 닫히면 이 더미 타일로 포커스를 돌려준다 (키보드 조작)
  function onDeckClick(deck) {
    lastDeckKey = deck.key;
    EHVoice.unlock();
    EHSfx.unlock();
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
    showOriginal = false;
    revealNext = 'flip';
    shownArt = null; // 새 카드는 뒤집기 연출로 등장 (그림 crossfade 없음)
    EHVoice.unlock(); // 칸 선택 버튼도 탭이므로 여기서 오디오를 깨운다
    game.start(deckKey, space);
    EHSfx.play(entranceSound(deckKey));
    update();
  }

  // 카드 등장 효과음 (분류별)
  function entranceSound(deckKey) {
    if (deckKey === 'general') return 'general';
    if (deckKey === 'otherWorld') return 'otherWorld';
    if (deckKey === 'expedition') return 'expedition';
    if (deckKey.startsWith('research:')) return 'research';
    if (deckKey.startsWith('special:')) return 'special';
    return 'location'; // 아메리카·유럽·아시아/호주, 사이드 보드 지역 조우
  }

  // ---------------- 카드 팝업 ----------------
  // 카드 텍스트(영문 원문)를 표시 언어로 바꾸고 {Skill} 토큰을 배지로
  // 기술 아이콘: 한국어판 룰북의 공식 아이콘 글꼴에서 추출 (js/skill-icons.js)
  function skillBadge(id) {
    const badge = el('span', { className: 'skill', title: id });
    const icon = window.EH_ICONS?.[id];
    if (icon) badge.innerHTML = `<svg viewBox="${icon.viewBox}" aria-hidden="true"><path transform="scale(1,-1)" d="${icon.d}"/></svg>`;
    badge.append(I.skill(id));
    return badge;
  }

  function renderText(en, className = 'card-text') {
    const p = el('p', { className });
    (showOriginal ? en : I.card(en)).split(/(\{(?:Lore|Influence|Observation|Strength|Will)\})/).forEach((part) => {
      const m = part.match(/^\{(\w+)\}$/);
      if (m) p.append(skillBadge(m[1]));
      else if (part) p.append(part);
    });
    return p;
  }

  const choiceText = (label) => (label === 'Pass' ? t('card.pass') : label === 'Fail' ? t('card.fail') : label);
  const choiceClass = (label) => (label === 'Pass' ? 'pass' : label === 'Fail' ? 'fail' : '');
  const placeLine = (en) => (en ? [I.name(en), I.altName(en)].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ') : null);

  // transcript를 선택지 기준으로 나눈 단계들: [{ choice, texts }]
  function segments(enc) {
    const segs = [{ choice: null, texts: [] }];
    for (const entry of enc.transcript) {
      if (entry.type === 'choice') segs.push({ choice: entry.label, texts: [] });
      else segs[segs.length - 1].texts.push(entry.text);
    }
    return segs;
  }

  function cardHead(kind, title, loc, { originalToggle = false, replay = null } = {}) {
    // 원문 토글: 한국어로 볼 때만. 누르면 카드 텍스트·선택지를 영문 원문으로 바꿔 번역을 확인한다
    const toggle = originalToggle && I.lang !== 'en'
      ? el('button', {
        type: 'button', className: 'original-toggle', textContent: t('card.original'), title: t('card.originalHint'),
        onclick: () => { showOriginal = !showOriginal; renderEncounter(); },
      })
      : null;
    toggle?.setAttribute('aria-pressed', String(showOriginal));
    // 다시 듣기: 지금 문단 낭독을 처음부터 (자동 재생이 막혔을 때도 탭으로 들을 수 있게)
    const replayBtn = replay
      ? el('button', { type: 'button', className: 'original-toggle replay', textContent: '🔊', title: t('card.replay'), onclick: (e) => { e.stopPropagation(); EHVoice.unlock(); startVoice(replay); } })
      : null;
    replayBtn?.setAttribute('aria-label', t('card.replay'));
    return el('header', { className: 'card-head' }, [
      el('div', { className: 'card-title' }, [
        el('div', { className: 'kind', textContent: kind }),
        el('h2', { id: 'encounter-title', textContent: title }),
        loc ? el('div', { className: 'loc', textContent: loc }) : null,
      ]),
      el('div', { className: 'head-tools' }, [replayBtn, toggle]),
    ]);
  }

  function renderEncounter() {
    finishReveal();
    const box = $('encounter');
    const enc = game?.current;
    if (!enc && !pendingDeck) {
      showOriginal = false; EHVoice.stop();
      const wasOpen = !$('encounter-overlay').hidden;
      closeOverlay('encounter-overlay');
      if (wasOpen && !$('game-screen').hidden) (deckTile(lastDeckKey) ?? $('decks').firstElementChild)?.focus({ preventScroll: true });
      return;
    }

    if (!enc) {
      // 칸 선택 단계
      const info = deckInfo(pendingDeck);
      box.replaceChildren(
        cardHead(info.kind, I.name(info.en), t('card.pickSpace')),
        el('div', { className: 'card-body' }, [
          el('div', { className: `space-grid${pendingDeck.def.spaces.some((x) => window.EH_SPACE_ICONS?.[x]) ? ' with-icons' : ''}` }, pendingDeck.def.spaces.map((space) => {
            const name = I.name(space);
            const icon = window.EH_SPACE_ICONS?.[space]; // 도시·황무지·바다 게임판 표식
            return el('button', { type: 'button', onclick: () => startEncounter(pendingDeck.key, space) }, [
              icon ? el('img', { src: icon, alt: '', className: 'space-icon' }) : null,
              name, el('small', { textContent: name !== space ? space : I.altName(space) }),
            ]);
          })),
        ]),
        el('footer', { className: 'card-foot' }, [
          el('div', { className: 'foot-row' }, [
            el('span'),
            el('button', { type: 'button', className: 'btn btn-quiet', textContent: t('card.cancel'), onclick: cancelEncounter }),
          ]),
        ]),
      );
      openOverlay('encounter-overlay');
      return;
    }

    const info = deckInfo(game.decks[enc.deckKey]);
    const segs = segments(enc);
    const current = segs[segs.length - 1];
    const past = segs.slice(0, -1);

    const body = [];
    const art = cardArt(enc);
    if (art) body.push(art);
    if (past.length) {
      body.push(el('div', { className: 'trail' }, [
        t('card.progress'),
        ...segs.slice(1).map((s) => el('span', { className: `step ${choiceClass(s.choice)}` }, [...renderText(choiceText(s.choice), '').childNodes])),
        el('button', { type: 'button', textContent: showPast ? t('card.hidePast') : t('card.showPast'), onclick: () => { showPast = !showPast; renderEncounter(); } }),
      ]));
      if (showPast) {
        past.forEach((s, i) => body.push(el('div', { className: 'past' }, [
          ...s.texts.map((x) => renderText(x)),
          el('p', { className: 'made' }, ['▶ ', ...renderText(choiceText(segs[i + 1].choice), '').childNodes]),
        ])));
      }
    }
    current.texts.forEach((x) => body.push(renderText(x, 'card-text fresh')));
    if (!current.texts.length) body.push(el('p', { className: 'card-text', textContent: t('card.noEffect') }));

    const foot = [];
    if (enc.finished) {
      foot.push(el('button', { type: 'button', className: 'btn-card done', textContent: t('card.done'), onclick: () => { EHSfx.play('close'); game.close(); update(); } }));
      foot.push(el('div', { className: 'foot-row' }, [backButton(enc), el('span')]));
    } else {
      const labels = enc.choices.map((c) => c.label);
      const isTest = labels.length === 2 && labels.includes('Pass') && labels.includes('Fail');
      if (isTest) {
        foot.push(el('p', { className: 'prompt', textContent: t('card.rollPrompt') }));
        foot.push(el('div', { className: 'verdict' }, ['Pass', 'Fail'].map((label) =>
          el('button', { type: 'button', className: choiceClass(label), onclick: (e) => choose(labels.indexOf(label), e.currentTarget) }, [
            choiceText(label), el('small', { textContent: label === 'Pass' ? t('card.passHint') : t('card.failHint') }),
          ]))));
      } else {
        foot.push(el('p', { className: 'prompt', textContent: t('card.choosePrompt') }));
        foot.push(el('div', { className: 'options' }, enc.choices.map((c, i) =>
          el('button', { type: 'button', onclick: (e) => choose(i, e.currentTarget) }, renderText(choiceText(c.label), '')))));
      }
      foot.push(el('div', { className: 'foot-row' }, [
        backButton(enc),
        el('button', { type: 'button', className: 'btn btn-quiet', textContent: t('card.cancel'), title: t('card.cancelHint'), onclick: cancelEncounter }),
      ]));
    }

    const loc = enc.space ?? enc.card.location ?? null;
    box.replaceChildren(
      cardHead(`${info.kind} · #${enc.card.id}`, I.name(enc.deckName.replace(/^(Research|Special) - /, '')), placeLine(loc), { originalToggle: true, replay: replayClips(current.texts) }),
      el('div', { className: 'card-body' }, body),
      el('footer', { className: 'card-foot' }, foot),
    );
    openOverlay('encounter-overlay');
    focusPrimary();
    box.querySelector('.card-body').scrollTop = 0;
    if (revealNext) startReveal(box, revealNext, window.EH_CARD_BACKS?.[cardBackKey(enc.deckKey)], current.texts);
    revealNext = null;
  }

  // 장면 삽화: 그림이 있는 카드만 (js/encounter-art.js). 없으면 지금처럼 글만
  // 키 = 장면 키(카드 uid#칸 또는 카드 uid) + 결과 문단이면 "@선택 경로"(enc.path를 '.'로 이은 것, 예: …|5@1.0).
  // 지금 경로의 그림이 없으면 경로를 한 단계씩 줄여 가장 가까운 조상 그림, 끝으로 첫 장면 그림을 쓴다.
  // 항목 = 파일 경로(로컬) 또는 [묶음 파일, 바이트 위치, 길이] (게시본: Artifact 파일 수 제한 때문에 빌드가 묶음으로 합침)
  function artKey(enc) {
    const base = enc.space ? `${enc.card.uid}#${enc.space}` : enc.card.uid;
    const art = window.EH_ART ?? {};
    for (let n = enc.path.length; n > 0; n--) {
      const key = `${base}@${enc.path.slice(0, n).join('.')}`;
      if (art[key]) return { scene: base, key };
    }
    return art[base] ? { scene: base, key: base } : null;
  }

  let shownArt = null; // 지금 카드에 보이는 그림 { scene, key, url } — 같은 조우에서 그림이 바뀔 때만 crossfade
  function cardArt(enc) {
    const found = artKey(enc);
    if (!found) { shownArt = null; return null; }
    const src = window.EH_ART[found.key];
    const prev = shownArt?.scene === found.scene && shownArt.key !== found.key && shownArt.url ? shownArt.url : null;
    const fade = prev && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const mine = { ...found, url: null };
    shownArt = mine;
    const img = el('img', { alt: '', decoding: 'async', className: fade ? 'art-in' : '', onerror: () => fig.remove() });
    const fig = el('figure', { className: 'card-art' }, [fade ? el('img', { alt: '', className: 'art-prev', src: prev }) : null, img]);
    if (fade) {
      img.addEventListener('load', () => {
        requestAnimationFrame(() => img.classList.add('shown'));
        setTimeout(() => fig.querySelector('.art-prev')?.remove(), 400);
      }, { once: true });
    }
    const show = (url) => { mine.url = url; img.src = url; };
    if (typeof src === 'string') show(src);
    else artUrl(src).then(show, () => fig.remove());
    return fig;
  }

  const artPacks = new Map(); // 묶음 파일 → Promise<Blob> (세션 동안 기억)
  const artUrls = new Map(); // "파일:위치" → object URL
  function artUrl([pack, offset, length]) {
    const id = `${pack}:${offset}`;
    if (artUrls.has(id)) return Promise.resolve(artUrls.get(id));
    if (!artPacks.has(pack)) {
      const p = fetch(pack).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); });
      p.catch(() => artPacks.delete(pack));
      artPacks.set(pack, p);
    }
    return artPacks.get(pack).then((blob) => {
      const url = URL.createObjectURL(blob.slice(offset, offset + length, 'image/webp'));
      artUrls.set(id, url);
      return url;
    });
  }

  // ---------------- 등장 연출 ----------------
  // 새 카드: 더미 뒷면이 보였다가 뒤집히며 앞면이 나온다. 그 뒤 현재 문단이 읽는 속도로 한 글자씩 드러난다.
  // 드러나는 동안 카드를 누르거나 아무 키나 누르면 바로 전부 보인다. 선택 버튼은 다 드러난 뒤에 나타난다.
  const READ_RATE = { ko: 14, en: 25 }; // 초당 글자 수
  const FLIP_MS = 900;

  function splitIntoUnits(p) {
    const units = [];
    for (const node of [...p.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const ch of Array.from(node.textContent)) {
          const span = el('span', { className: 'ch', textContent: ch });
          frag.append(span);
          units.push(span);
        }
        node.replaceWith(frag);
      } else {
        node.classList.add('ch'); // 기술 배지는 한 덩어리로
        units.push(node);
      }
    }
    return units;
  }

  function startReveal(box, mode, back, texts = []) {
    const paragraphs = [...box.querySelectorAll('.card-text.fresh')];
    const clips = EHVoice.enabled ? texts.map((en) => EHVoice.clip(en)) : [];
    const flip = mode === 'flip' && back;
    const delay = flip ? FLIP_MS : 120;
    if (clips.some(Boolean)) setTimeout(() => startVoice(clips), window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : delay);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    // 문단별 일정: { units, start, dur }. 음성이 있으면 그 길이에 맞추고, 없으면 읽는 속도로
    const rate = READ_RATE[I.lang] ?? READ_RATE.ko;
    let t = performance.now() + delay;
    const plan = paragraphs.map((p, i) => {
      const units = splitIntoUnits(p);
      const dur = clips[i] ? clips[i].dur * 1000 : (units.length / rate) * 1000;
      const item = { units, start: t, dur, shown: 0 };
      t += dur + (clips[i] ? 350 : 0); // voice.js의 문단 사이 숨과 같게
      return item;
    });
    voiceSync = (i) => { // 음성이 실제로 시작된 시각에 맞춰 뒤 문단 일정을 다시 잡는다
      if (!plan[i]) return;
      const shift = performance.now() - plan[i].start;
      for (let k = i; k < plan.length; k++) plan[k].start += shift;
    };

    box.classList.add('revealing');
    if (flip) {
      box.style.setProperty('--flip-back', `url("${back}")`);
      box.classList.remove('flipping');
      box.classList.add('folded'); // 세로로 긴 화면: 카드 비율로 뒤집힌 뒤 펼쳐진다 (CSS가 그 화면에서만 적용)
      void box.offsetWidth; // 애니메이션 다시 시작
      box.classList.add('flipping');
    }
    let raf = 0;
    const unfold = setTimeout(() => box.classList.remove('folded'), flip ? FLIP_MS : 0);

    const finish = () => {
      cancelAnimationFrame(raf);
      clearTimeout(unfold);
      box.classList.remove('folded');
      for (const p of plan) for (const u of p.units) u.classList.add('on');
      box.classList.remove('revealing', 'flipping');
      box.removeEventListener('click', skip, true);
      document.removeEventListener('keydown', onKey, true);
      if (currentReveal === controller) currentReveal = null;
      voiceSync = null;
      box.querySelector('.card-foot button:not(.btn-quiet)')?.focus();
    };
    const skip = (e) => { e.stopPropagation(); e.preventDefault(); finish(); }; // 글자만 바로 보이고 낭독은 계속
    const onKey = (e) => { if (e.key !== 'Escape') { e.preventDefault(); finish(); } };
    const tick = (now) => {
      let done = true;
      for (const p of plan) {
        const n = Math.min(p.units.length, Math.max(0, Math.ceil(((now - p.start) / p.dur) * p.units.length)));
        while (p.shown < n) p.units[p.shown++].classList.add('on');
        if (p.shown < p.units.length) done = false;
      }
      if (done) finish();
      else raf = requestAnimationFrame(tick);
    };
    const controller = { finish };
    currentReveal = controller;
    box.addEventListener('click', skip, true);
    document.addEventListener('keydown', onKey, true);
    raf = requestAnimationFrame(tick);
  }

  // 현재 문단 중 음성이 있는 것 (없으면 다시 듣기 버튼을 숨김)
  function replayClips(texts) {
    if (!EHVoice.enabled) return null;
    const clips = texts.map((en) => EHVoice.clip(en));
    return clips.some(Boolean) ? clips : null;
  }

  // 낭독: 새 문단이 나올 때만. 취소·뒤로·닫기·다음 문단이면 멈춘다
  let voiceSync = null;
  function startVoice(clips) {
    EHVoice.play(clips, (i) => voiceSync?.(i));
  }

  function finishReveal() {
    currentReveal?.finish();
  }

  function backButton(enc) {
    return enc.canGoBack
      ? el('button', { type: 'button', className: 'btn btn-quiet back', textContent: `← ${t('card.back')}`, onclick: () => { cancelChoosing(); EHVoice.stop(); game.back(); update(); } })
      : el('span');
  }

  // 취소: 뽑은 카드를 더미 맨 위로 되돌리고 팝업을 닫는다. 끝난 조우는 그대로 종료로 처리
  function cancelEncounter() {
    cancelChoosing();
    if (pendingDeck) { pendingDeck = null; renderEncounter(); return; }
    if (!game?.current) return;
    if (game.current.finished) { EHSfx.play('close'); game.close(); } // 끝난 조우는 종료로
    else game.cancel();
    update();
  }

  // 선택: 효과음(성공·실패·그 외) → 잠깐 뒤 다음 문단. 그동안 다른 버튼은 잠근다
  const CHOICE_DELAY = { pass: 700, fail: 700, choice: 350 };
  let choosing = 0;
  function choose(index, button) {
    if (choosing || !game?.current) return;
    const label = game.current.choices[index]?.label;
    const sound = label === 'Pass' ? 'pass' : label === 'Fail' ? 'fail' : 'choice';
    EHVoice.stop();
    EHVoice.unlock();
    EHSfx.play(sound);
    button?.classList.add('chosen');
    $('encounter').classList.add('choosing');
    choosing = setTimeout(() => {
      choosing = 0;
      $('encounter').classList.remove('choosing');
      if (!game?.current) return;
      revealNext = 'text';
      game.choose(index);
      update();
    }, CHOICE_DELAY[sound]);
  }

  function cancelChoosing() {
    clearTimeout(choosing);
    choosing = 0;
    $('encounter').classList.remove('choosing');
  }

  // ---------------- 기록 팝업 ----------------
  function encounterTitle(enc) {
    const loc = enc.space ?? enc.card.location ?? null;
    return `${I.name(enc.deckName.replace(/^(Research|Special) - /, ''))} #${enc.card.id}${loc ? ` — ${I.name(loc)}` : ''}`;
  }

  function renderHistory() {
    const items = game.history.map((enc) =>
      el('details', {}, [
        el('summary', {}, [encounterTitle(enc), enc.aborted ? el('span', { className: 'aborted', textContent: t('history.aborted') }) : null]),
        ...enc.transcript.map((entry) => (entry.type === 'text'
          ? renderText(entry.text, '')
          : el('p', { className: 'made' }, ['▶ ', ...renderText(choiceText(entry.label), '').childNodes]))),
      ]));
    $('history').replaceChildren(
      el('header', {}, [
        el('h2', { textContent: t('history.title', { n: game.history.length }) }),
        el('button', { type: 'button', className: 'btn btn-quiet', textContent: t('history.close'), onclick: () => closeOverlay('history-overlay') }),
      ]),
      el('div', { className: 'list' }, items.length ? items : [el('p', { className: 'empty', textContent: t('history.empty') })]),
    );
  }

  // ---------------- 키보드 조작 ----------------
  // 커서키 = 포커스 이동 (더미 격자는 위·아래가 한 줄씩), 엔터 = 누르기(버튼 기본 동작), Esc = 닫기/취소,
  // PageUp/PageDown = 카드 본문 스크롤. 글자 드러내기 중에는 아무 키나 누르면 바로 다 보인다 (startReveal)

  // 지금 키 입력을 받을 영역: 맨 위 팝업, 없으면 보이는 화면
  function activeLayer() {
    for (const id of ['message-overlay', 'volume-overlay', 'history-overlay', 'encounter-overlay']) if (!$(id).hidden) return $(id);
    return SCREENS.map($).find((s) => !s.hidden) ?? null;
  }

  function focusables(root) {
    return [...root.querySelectorAll('button, input, select, summary')].filter((x) =>
      !x.disabled && x.getClientRects().length && !x.closest('[hidden]') && getComputedStyle(x).visibility !== 'hidden');
  }

  // 영역의 기본 포커스: 조우 = 칸 버튼 또는 첫 선택지, 더미 화면 = 방금 쓴 더미, 그 밖 = 강조 버튼 또는 첫 항목
  function focusPrimary(layer = activeLayer()) {
    if (!layer) return;
    let target = null;
    if (layer.id === 'encounter-overlay') {
      target = layer.querySelector('.space-grid button') ?? layer.querySelector('.card-foot button:not(.btn-quiet)') ?? layer.querySelector('.card-foot button');
    } else if (layer.id === 'game-screen') {
      target = deckTile(lastDeckKey) ?? $('decks').firstElementChild;
    } else {
      target = focusables(layer).find((x) => x.classList.contains('btn-primary')) ?? focusables(layer)[0];
    }
    target?.focus({ preventScroll: true });
  }

  const ARROWS = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  function moveFocus(layer, key, current) {
    // 더미 격자: 좌우 = 한 칸, 위아래 = 한 줄 (열 수는 layoutDecks가 정한 --cols)
    if (layer.id === 'game-screen' && current?.classList.contains('deck-tile')) {
      const tiles = [...$('decks').children];
      const cols = parseInt($('decks').style.getPropertyValue('--cols'), 10) || 1;
      const i = tiles.indexOf(current);
      const step = key === 'ArrowUp' ? -cols : key === 'ArrowDown' ? cols : ARROWS[key];
      tiles[i + step]?.focus();
      return;
    }
    const items = focusables(layer);
    const i = items.indexOf(current);
    if (i < 0) { focusPrimary(layer); return; }
    items[Math.min(items.length - 1, Math.max(0, i + ARROWS[key]))]?.focus();
  }

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const layer = activeLayer();
    if (!layer) return;
    const current = layer.contains(document.activeElement) ? document.activeElement : null;

    if (e.key === 'Escape') {
      if (layer.id === 'message-overlay') closeOverlay('message-overlay');
      else if (layer.id === 'history-overlay') { closeOverlay('history-overlay'); $('open-history').focus(); }
      else if (layer.id === 'volume-overlay') closeOverlay('volume-overlay');
      else if (layer.id === 'encounter-overlay') cancelEncounter();
      else if (layer.id === 'setup-screen') showStart();
      else return;
      e.preventDefault();
      return;
    }
    if (e.key in ARROWS) {
      if (current?.tagName === 'SELECT') return; // 고대의 존재 목록은 커서키로 고른다
      if (current?.type === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return; // 음량 슬라이더: 좌우 = 값 바꾸기, 위아래 = 항목 이동
      e.preventDefault();
      moveFocus(layer, e.key, current);
      return;
    }
    if (e.key === 'PageDown' || e.key === 'PageUp') {
      const body = layer.querySelector('.card-body, .list');
      if (!body) return;
      e.preventDefault();
      body.scrollBy({ top: (e.key === 'PageDown' ? 1 : -1) * body.clientHeight * 0.8, behavior: 'smooth' });
      return;
    }
    if (e.key === 'Enter') {
      if (!current) { e.preventDefault(); focusPrimary(layer); return; } // 포커스가 없으면 먼저 기본 항목으로
      if (current.type === 'checkbox') { e.preventDefault(); current.click(); } // 체크박스는 엔터로도 켜고 끈다
    }
  });
  // 조우 팝업 바깥을 누르면 취소
  $('encounter-overlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) cancelEncounter(); });
  for (const id of ['history-overlay', 'message-overlay', 'volume-overlay']) {
    $(id).addEventListener('click', (e) => { if (e.target === e.currentTarget) closeOverlay(id); });
  }

  showStart();
})();
