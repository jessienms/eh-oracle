// 효과음: Web Audio로 그 자리에서 합성한다 (파일·네트워크 없음, 용량 0).
// 카드 등장(분류별: 지역·일반·탐험·다른 세계·조사·특수)과 선택(성공·실패·그 외).
// 설정 'eh-oracle:sfx' = 'on' | 'off' (기본 켬). 낭독 설정과 별개.
(function (root) {
  'use strict';

  const KEY = 'eh-oracle:sfx';

  // 음량 0~MAX (설정 화면 슬라이더, 100 = 원래 크기), 기기에 따로 저장.
  // iPhone·iPad는 배경음악(유튜브)을 줄일 수 없으므로 대신 이쪽을 200%까지 키울 수 있게 하고 기본 150%
  const IOS = !!root.EHAudioSession?.isIOS;
  const MAX_VOLUME = IOS ? 200 : 100;
  const DEFAULT_VOLUME = IOS ? 150 : 100;
  const VOL_KEY = 'eh-oracle:sfx-volume';
  function readVolume(def) {
    try { const v = Number(root.localStorage.getItem(VOL_KEY)); if (root.localStorage.getItem(VOL_KEY) !== null && v >= 0 && v <= MAX_VOLUME) return v; } catch { /* ignore */ }
    return def;
  }
  let volume = readVolume(DEFAULT_VOLUME);

  // 100%를 넘게 키울 때 소리가 찢어지지 않게 거치는 리미터 (컨텍스트마다 하나)
  const limiters = new WeakMap();
  function limiter(c) {
    let l = limiters.get(c);
    if (!l) {
      l = c.createDynamicsCompressor();
      l.threshold.value = -3; l.knee.value = 0; l.ratio.value = 20; l.attack.value = 0.002; l.release.value = 0.15;
      l.connect(c.destination);
      limiters.set(c, l);
    }
    return l;
  }
  const AC = root.AudioContext || root.webkitAudioContext;

  // ---- 합성 재료 ----
  function noiseBuffer(ctx, seconds = 1) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function reverb(ctx, seconds = 2.2, decay = 3) { // 지하실 같은 울림 (노이즈 감쇠 임펄스)
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function env(ctx, t, { a = 0.005, peak = 1, d = 0.3, hold = 0 } = {}) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
    return g;
  }

  function tone(ctx, out, t, freq, { type = 'sine', a, peak = 0.3, d = 0.4, hold, to, detune = 0 } = {}) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + (a ?? 0.005) + (hold ?? 0) + d);
    o.detune.value = detune;
    const g = env(ctx, t, { a, peak, d, hold });
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + (a ?? 0.005) + (hold ?? 0) + d + 0.05);
  }

  function noise(ctx, out, t, { dur = 0.2, peak = 0.3, a = 0.01, filter = 'bandpass', f0 = 1200, f1, q = 1 } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur + 0.1);
    const bq = ctx.createBiquadFilter();
    bq.type = filter;
    bq.Q.value = q;
    bq.frequency.setValueAtTime(f0, t);
    if (f1) bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = env(ctx, t, { a, peak, d: dur });
    src.connect(bq).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.1);
  }

  // 카드 뒤집기 공통: 종이가 스치는 소리
  const flick = (ctx, out, t) => {
    noise(ctx, out, t, { dur: 0.16, peak: 0.25, filter: 'bandpass', f0: 2500, f1: 900, q: 0.8 });
    noise(ctx, out, t + 0.12, { dur: 0.06, peak: 0.15, filter: 'highpass', f0: 3000 });
  };

  // ---- 효과음 정의: (ctx, dry, wet, t) ----
  const SOUNDS = {
    // 지역: 여행 — 증기선 기적 같은 낮은 두 음
    location(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      tone(ctx, wet, t + 0.12, 196, { type: 'triangle', a: 0.06, hold: 0.18, d: 0.55, peak: 0.22 });
      tone(ctx, wet, t + 0.12, 247, { type: 'triangle', a: 0.06, hold: 0.18, d: 0.55, peak: 0.12 });
      tone(ctx, wet, t + 0.5, 165, { type: 'triangle', a: 0.05, d: 0.7, peak: 0.18 });
    },
    // 일반: 오래된 시계 종 한 번
    general(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      tone(ctx, wet, t + 0.14, 523, { type: 'sine', d: 1.1, peak: 0.16 });
      tone(ctx, wet, t + 0.14, 1046, { type: 'sine', d: 0.6, peak: 0.05 });
      tone(ctx, dry, t + 0.14, 130, { type: 'sine', d: 0.25, peak: 0.18 });
    },
    // 탐험: 바람 + 나침반 째깍
    expedition(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      noise(ctx, wet, t + 0.05, { dur: 1.1, peak: 0.12, a: 0.35, filter: 'bandpass', f0: 400, f1: 1400, q: 3 });
      for (let i = 0; i < 4; i++) tone(ctx, dry, t + 0.2 + i * 0.13, 2200, { type: 'square', d: 0.02, peak: 0.05 });
    },
    // 다른 세계: 흔들리는 기이한 화음이 아래로 미끄러짐
    otherWorld(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      for (const [f, dt] of [[440, 0], [466, 7], [622, -9]]) {
        tone(ctx, wet, t + 0.1, f, { type: 'sine', a: 0.25, hold: 0.2, d: 0.9, to: f * 0.7, peak: 0.08, detune: dt });
      }
      noise(ctx, wet, t + 0.1, { dur: 1.0, peak: 0.05, a: 0.3, filter: 'bandpass', f0: 3000, f1: 600, q: 6 });
    },
    // 조사: 책장 넘김 두 번 + 펜 긁기
    research(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      noise(ctx, dry, t + 0.2, { dur: 0.12, peak: 0.18, filter: 'bandpass', f0: 1800, f1: 3500, q: 1.2 });
      noise(ctx, dry, t + 0.36, { dur: 0.12, peak: 0.14, filter: 'bandpass', f0: 1600, f1: 3200, q: 1.2 });
      noise(ctx, wet, t + 0.55, { dur: 0.35, peak: 0.05, filter: 'highpass', f0: 5000 });
    },
    // 특수: 깊은 울림 + 불협화음
    special(ctx, dry, wet, t) {
      flick(ctx, dry, t);
      tone(ctx, dry, t + 0.1, 70, { type: 'sine', a: 0.02, d: 1.2, to: 40, peak: 0.45 });
      tone(ctx, wet, t + 0.15, 110, { type: 'sawtooth', a: 0.2, hold: 0.2, d: 0.9, peak: 0.05 });
      tone(ctx, wet, t + 0.15, 155.6, { type: 'sawtooth', a: 0.2, hold: 0.2, d: 0.9, peak: 0.04 });
    },
    // 성공: 올라가는 종소리
    pass(ctx, dry, wet, t) {
      [523, 659, 784, 1046].forEach((f, i) => tone(ctx, wet, t + i * 0.07, f, { type: 'triangle', d: 0.55, peak: 0.13 }));
    },
    // 실패: 둔탁한 쿵 + 내려가는 반음
    fail(ctx, dry, wet, t) {
      tone(ctx, dry, t, 90, { type: 'sine', d: 0.35, to: 50, peak: 0.45 });
      noise(ctx, dry, t, { dur: 0.12, peak: 0.2, filter: 'lowpass', f0: 500 });
      tone(ctx, wet, t + 0.08, 233, { type: 'sawtooth', d: 0.55, peak: 0.05, to: 220 });
      tone(ctx, wet, t + 0.08, 247, { type: 'sawtooth', d: 0.55, peak: 0.05, to: 233 });
    },
    // 조우 종료: 얇은 종이를 가볍게 훑는 소리 (차르르, 약 0.25초)
    close(ctx, dry, wet, t) {
      let at = t;
      const n = 9;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const peak = 0.16 * (0.5 + 0.5 * Math.sin(k * Math.PI)) * (0.85 + Math.random() * 0.3);
        noise(ctx, dry, at, { dur: 0.022, peak, a: 0.001, filter: 'bandpass', f0: 4200 + Math.random() * 1800, f1: 2800 + Math.random() * 600, q: 1.3 });
        at += (0.03 - 0.012 * Math.sin(k * Math.PI)) * (0.85 + Math.random() * 0.3);
      }
      noise(ctx, dry, at, { dur: 0.018, peak: 0.08, a: 0.001, filter: 'highpass', f0: 3000 }); // 끝 똑
    },

    // 그 외 선택: 짧은 나무 똑
    choice(ctx, dry, wet, t) {
      tone(ctx, dry, t, 660, { type: 'sine', d: 0.09, peak: 0.18, to: 440 });
      tone(ctx, wet, t, 990, { type: 'sine', d: 0.15, peak: 0.04 });
    },
  };

  // 효과음별 음량 보정 (미리듣기 렌더의 최대 진폭을 비슷하게 맞춘 값)
  const LEVEL = { close: 2.8, location: 1.15, general: 1.1, expedition: 2.1, otherWorld: 1.5, research: 1.0, special: 0.75, pass: 2.2, fail: 0.85, choice: 1.4 };

  // 같은 소리를 어느 컨텍스트에든 그린다 (실시간 재생 / 미리듣기용 오프라인 렌더)
  function render(ctx, name, t = ctx.currentTime + 0.01, vol = 1) {
    const master = ctx.createGain();
    master.gain.value = 0.9 * (LEVEL[name] ?? 1) * vol;
    master.connect(vol > 1 ? limiter(ctx) : ctx.destination);
    const dry = ctx.createGain();
    dry.connect(master);
    const wet = ctx.createGain();
    const rv = reverb(ctx);
    wet.connect(rv).connect(master);
    wet.connect(master); // 원음도 조금
    rv.connect(master);
    SOUNDS[name]?.(ctx, dry, wet, t);
  }

  let ctx = null;
  function makeContext() {
    const c = new AC();
    root.EHAudioSession?.onPlaybackSession(() => { c.suspend().then(() => c.resume()).catch(() => {}); });
    return c;
  }
  function readSetting() {
    try {
      const v = root.localStorage.getItem(KEY);
      if (v === 'on' || v === 'off') return v;
    } catch { /* ignore */ }
    return 'on';
  }
  let setting = readSetting();

  const EHSfx = {
    NAMES: Object.keys(SOUNDS),
    render,
    get available() { return !!AC; },
    get enabled() { return setting === 'on' && !!AC; },
    get setting() { return setting; },
    get volume() { return volume; },
    maxVolume: MAX_VOLUME,
    setVolume(v) {
      volume = Math.max(0, Math.min(MAX_VOLUME, Math.round(v)));
      try { root.localStorage.setItem(VOL_KEY, String(volume)); } catch { /* ignore */ }
    },
    set(next) {
      if (next !== 'on' && next !== 'off') return;
      setting = next;
      try { root.localStorage.setItem(KEY, next); } catch { /* ignore */ }
    },
    // 사용자 탭 안에서 부른다 (iOS 등은 탭 전에는 소리를 막는다)
    unlock() {
      if (!this.enabled) return;
      root.EHAudioSession?.ensurePlayback(); // iOS 무음 스위치를 켜 둬도 들리게
      ctx ??= makeContext();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    play(name) {
      if (!this.enabled || !SOUNDS[name]) return;
      root.EHAudioSession?.ensurePlayback();
      try {
        ctx ??= makeContext();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (volume > 0) render(ctx, name, undefined, volume / 100);
      } catch { /* 소리는 없어도 진행 */ }
    },
  };

  root.EHSfx = EHSfx;
})(typeof self !== 'undefined' ? self : this);
