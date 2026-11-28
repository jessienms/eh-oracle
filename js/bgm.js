// 배경음악: melodice 재생목록(data/bgm-playlist.js, 유튜브 영상)을 유튜브 퍼가기 플레이어로 스트리밍한다.
// - 음원 파일을 받지 않는다. 플레이어는 약관대로 화면에 보이게 둔다(200px 이상, 처음 재생하면 나타남): 넓은 화면은 구석에 떠 있고, 폰(폭 700px 이하)은 더미 격자 아래 자리
// - 외부 스크립트(iframe_api) 없이 iframe postMessage로 조작 (enablejsapi=1): 재생·멈춤·곡 바꾸기·음량, 상태·오류 이벤트 수신
// - 효과음·낭독은 Web Audio로 따로 나므로 함께 들린다. 배경음악 음량은 기본 낮게(DEFAULT_VOLUME), 음량 창에서 조절
// - 재생할 수 없는 곡(퍼가기 금지·삭제, 20초 넘게 시작 안 됨)은 건너뛰고, 연달아 MAX_SKIPS번 실패하면 멈춘다
// - 플레이어가 12초 안에 한 번도 응답하지 않으면(iframe이 막힌 환경, 예: claude.ai Artifact) 멈추고 창을 닫는다 (status 'blocked')
// - 저장: eh-oracle:bgm = { idx, side, volume } (자동 재생은 하지 않음 — 브라우저가 사용자 동작 없이는 소리를 막는다)
(function (root) {
  const ORIGIN = 'https://www.youtube-nocookie.com';
  const KEY = 'eh-oracle:bgm';
  const DEFAULT_VOLUME = 18; // 0~100 (유튜브 음량). 효과음·낭독이 묻히지 않게 낮게
  const MAX_SKIPS = 8;
  const BLOCK_MS = 12000; // 플레이어가 이 안에 한 번도 응답하지 않으면 막힌 환경으로 본다
  const STALL_MS = 20000; // 이만큼 재생이 시작되지 않으면 다음 곡으로
  const tracks = root.EH_BGM?.tracks ?? [];
  // iPhone·iPad: 웹페이지가 소리 크기를 바꿀 수 없어 유튜브 setVolume이 무시된다 (기기 볼륨 버튼으로만). iPadOS는 Mac처럼 보이므로 터치로 구분
  const IOS = root.EHAudioSession?.isIOS ?? (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const saved = load();
  const state = {
    idx: Number.isInteger(saved.idx) && saved.idx >= 0 && saved.idx < tracks.length ? saved.idx : Math.floor(Math.random() * Math.max(1, tracks.length)),
    side: saved.side === 'left' ? 'left' : 'right',
    volume: Number.isFinite(saved.volume) && saved.volume >= 0 && saved.volume <= 100 ? saved.volume : DEFAULT_VOLUME,
    playing: false, // 사용자가 재생을 원함
    status: 'idle', // idle | loading | playing | paused | failed
    skips: 0,
  };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ idx: state.idx, side: state.side, volume: state.volume })); } catch {} };

  let frame = null; // iframe
  let panel = null;
  let ready = false;
  let watchdog = 0;
  let everReady = false; // 이번 실행에서 플레이어가 한 번이라도 응답했는지 (아니면 iframe이 막힌 환경)
  let listenTimer = 0;
  const listeners = new Set();
  const emit = () => { for (const fn of listeners) fn(api.info()); };

  function post(func, args = []) {
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args, id: 'eh-bgm', channel: 'widget' }), ORIGIN);
  }

  function src(id) {
    const q = new URLSearchParams({ enablejsapi: '1', autoplay: '1', playsinline: '1', rel: '0', controls: '1' });
    if (/^https?:/.test(location.origin)) q.set('origin', location.origin);
    return `${ORIGIN}/embed/${id}?${q}`;
  }

  // 플레이어 창: 화면 구석 고정 (머리줄 = 곡 제목 + 위치 바꾸기, 아래 = 유튜브 플레이어)
  function ensurePanel() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'bgm-player';
    panel.className = `bgm-player side-${state.side}`;
    const head = document.createElement('div');
    head.className = 'bgm-head';
    const title = document.createElement('span');
    title.className = 'bgm-title';
    const move = document.createElement('button');
    move.type = 'button';
    move.className = 'bgm-move';
    move.textContent = '⇆';
    move.title = root.EHI18n?.t('bgm.move') ?? '';
    move.setAttribute('aria-label', move.title);
    move.onclick = () => {
      state.side = state.side === 'left' ? 'right' : 'left';
      panel.className = `bgm-player side-${state.side}`;
      store();
    };
    head.append(title, move);
    frame = document.createElement('iframe');
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.addEventListener('load', startListening);
    panel.append(head, frame);
    (document.getElementById('bgm-dock') ?? document.body).append(panel); // 게임 화면 안 (폰에서는 더미 격자 아래 자리). 옮기면 iframe이 다시 로드되므로 처음부터 그 자리에
  }

  // 플레이어가 상태를 보내도록 등록 (응답이 올 때까지 몇 번 되풀이)
  function startListening() {
    ready = false;
    clearInterval(listenTimer);
    let tries = 0;
    const ping = () => {
      if (ready || ++tries > 40) { clearInterval(listenTimer); return; }
      frame?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'eh-bgm', channel: 'widget' }), ORIGIN);
    };
    ping();
    listenTimer = setInterval(ping, 250);
  }

  root.addEventListener('message', (e) => {
    if (e.origin !== ORIGIN || !frame || e.source !== frame.contentWindow) return;
    let msg;
    try { msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (!ready) {
      ready = true;
      everReady = true;
      clearInterval(listenTimer);
      post('setVolume', [state.volume]);
      if (state.playing) post('playVideo'); else post('pauseVideo');
    }
    if (msg.event === 'onError') { skip(); return; }
    const ps = msg.event === 'onStateChange' ? msg.info : msg.info?.playerState;
    if (typeof ps !== 'number') return;
    if (ps === 0) { next(); return; } // 끝남
    if (ps === 1) {
      state.skips = 0;
      if (!state.playing) { post('pauseVideo'); return; } // 멈춘 사이 시작되면 다시 멈춤
      setStatus('playing');
    } else if (ps === 2) {
      if (state.playing && state.status === 'playing') { state.playing = false; } // 플레이어 안에서 직접 멈춤
      setStatus('paused');
    } else if (ps === 3 || ps === -1 || ps === 5) {
      if (state.playing && state.status !== 'playing') setStatus('loading');
    }
  });

  let stallTimer = 0;
  function setStatus(s) {
    state.status = s;
    clearTimeout(stallTimer);
    if (s === 'loading') stallTimer = setTimeout(() => { if (state.playing && state.status === 'loading') skip(); }, STALL_MS);
    emit();
  }

  function cue() {
    const t = tracks[state.idx];
    if (!t) return;
    ensurePanel();
    panel.querySelector('.bgm-title').textContent = t[1];
    panel.querySelector('.bgm-title').title = t[1];
    if (ready) { post('loadVideoById', [t[0]]); return; }
    frame.src = src(t[0]); // 처음(또는 아직 응답 전): iframe 주소 지정 (load → listening)
    // 처음부터 응답이 없으면 플레이어가 막힌 것 (예: claude.ai Artifact — 막힌 iframe은 load도 안 올 수 있다). 곡을 넘겨도 소용없다
    if (!everReady && !watchdog) watchdog = setTimeout(() => { watchdog = 0; if (!everReady && frame) blocked(); }, BLOCK_MS);
  }

  function go(step) {
    if (!tracks.length) return;
    state.idx = (state.idx + step + tracks.length) % tracks.length;
    store();
    if (state.playing) { setStatus('loading'); cue(); } else { if (frame?.src) cue(); emit(); }
  }
  function next() { go(1); }
  function prev() { go(-1); }
  function skip() {
    if (++state.skips > MAX_SKIPS) { state.playing = false; state.skips = 0; post('pauseVideo'); setStatus('failed'); return; }
    go(1);
  }

  // 유튜브 플레이어를 띄울 수 없는 환경: 멈추고 창을 닫는다 (다시 누르면 한 번 더 시도)
  function blocked() {
    state.playing = false;
    state.skips = 0;
    panel?.remove();
    panel = null;
    frame = null;
    ready = false;
    setStatus('blocked');
  }

  function play() {
    if (!tracks.length) return;
    root.EHAudioSession?.ensurePlayback?.();
    state.playing = true;
    state.skips = 0;
    setStatus('loading');
    if (frame?.src && ready) post('playVideo');
    else cue();
  }
  function pause() {
    state.playing = false;
    post('pauseVideo');
    setStatus(frame?.src ? 'paused' : 'idle');
  }

  const api = {
    available: tracks.length > 0,
    play, pause, next, prev,
    toggle() { (state.playing ? pause : play)(); },
    get volume() { return state.volume; },
    volumeControllable: !IOS,
    setVolume(v) {
      state.volume = Math.max(0, Math.min(100, Math.round(v)));
      store();
      post('setVolume', [state.volume]);
    },
    info() {
      const t = tracks[state.idx];
      return { playing: state.playing, status: state.status, index: state.idx, count: tracks.length, title: t?.[1] ?? '' };
    },
    onChange(fn) { listeners.add(fn); fn(api.info()); },
  };
  root.EHBgm = api;
})(typeof window !== 'undefined' ? window : globalThis);
