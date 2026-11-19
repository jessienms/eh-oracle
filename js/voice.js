// 카드 낭독: 미리 만들어 둔 음성(js/voice-manifest.js + assets/voice/…)을 재생한다. 네트워크 TTS 없음.
// 음성 파일은 더미별 묶음이지만, 안에 든 문단마다 독립된 MP3라서 [바이트 위치, 길이]만 잘라 디코드한 뒤
// Web Audio로 재생한다. (<audio>의 탐색·자동재생 제한·정지 타이머에 기대지 않음 — 효과음과 같은 방식)
// 설정('eh-oracle:voice')은 언어 설정과 별개: 'off' | 'ko-M1' (지금은 한국어만).
(function (root) {
  'use strict';

  const KEY = 'eh-oracle:voice';
  const OPTIONS = ['off', 'ko-M1'];
  const AC = root.AudioContext || root.webkitAudioContext;
  const manifest = root.EH_VOICE ?? null;

  let ctx = null;
  let gain = null;
  let token = 0; // stop()마다 증가 → 이전 재생 순서를 취소
  let current = null; // 지금 소리 내는 AudioBufferSourceNode

  function readSetting() {
    try {
      const v = root.localStorage.getItem(KEY);
      if (OPTIONS.includes(v)) return v;
    } catch { /* ignore */ }
    return 'ko-M1'; // 기본: 켬 (음성이 있는 카드만 읽음)
  }
  let setting = readSetting();

  function audioContext() {
    if (!ctx) {
      ctx = new AC();
      gain = ctx.createGain();
      gain.gain.value = 1;
      gain.connect(ctx.destination);
    }
    return ctx;
  }

  // ---- 저장소: 미리 받은 파일 (IndexedDB, 이 기기·이 브라우저에만) ----
  const DB_NAME = 'eh-oracle-voice';
  const STORE = 'files';
  let dbPromise = null;
  function db() {
    if (!root.indexedDB) return Promise.reject(new Error('no IndexedDB'));
    dbPromise ??= new Promise((resolve, reject) => {
      const req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbPromise = null; reject(req.error); };
    });
    return dbPromise;
  }
  function idb(mode, fn) {
    return db().then((d) => new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    }));
  }
  const sizeOf = (file) => manifest.sizes?.[manifest.files.indexOf(file)];

  // 파일 내용(Blob)을 얻는다: 미리 받은 것 → 이번 세션에 받은 것 → 네트워크
  const memory = new Map(); // file → Blob (이번 세션에 통째로 받은 것)
  async function storedBlob(file) {
    if (memory.has(file)) return memory.get(file);
    try {
      const rec = await idb('readonly', (st) => st.get(file));
      if (rec?.blob && rec.size === sizeOf(file)) { memory.set(file, rec.blob); return rec.blob; }
    } catch { /* 저장소를 못 쓰면 네트워크 */ }
    return null;
  }

  async function clipBytes(clip) {
    const blob = await storedBlob(clip.file);
    if (blob) return blob.slice(clip.offset, clip.offset + clip.length).arrayBuffer();
    // 미리 받지 않았으면 그 문단만 범위 요청. 서버가 범위를 무시하면 통째로 받아 이번 세션 동안 기억
    const url = new URL(clip.file, root.location.href).href;
    const res = await fetch(url, { headers: { Range: `bytes=${clip.offset}-${clip.offset + clip.length - 1}` } });
    if (res.status === 206) return res.arrayBuffer();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const whole = await res.blob();
    memory.set(clip.file, whole);
    return whole.slice(clip.offset, clip.offset + clip.length).arrayBuffer();
  }

  function decode(bytes) {
    const c = audioContext();
    return new Promise((resolve, reject) => {
      const p = c.decodeAudioData(bytes, resolve, reject); // 옛 Safari는 콜백 방식만
      if (p?.catch) p.catch(reject);
    });
  }

  const decoded = new Map(); // 같은 문단을 다시 들을 때 (최근 몇 개만)
  async function clipBuffer(clip) {
    const key = `${clip.file}@${clip.offset}`;
    if (decoded.has(key)) return decoded.get(key);
    const buf = await decode(await clipBytes(clip));
    decoded.set(key, buf);
    if (decoded.size > 12) decoded.delete(decoded.keys().next().value);
    return buf;
  }

  function playBuffer(buf, my, onStart) {
    return new Promise((resolve) => {
      if (my !== token) return resolve();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gain);
      src.onended = () => { if (current === src) current = null; resolve(); };
      current = src;
      src.start();
      onStart();
    });
  }

  const EHVoice = {
    OPTIONS,
    get setting() { return setting; },
    get available() { return !!(AC && manifest && manifest.id === 'ko-M1'); },
    get enabled() { return setting !== 'off' && this.available; },
    set(next) {
      if (!OPTIONS.includes(next)) return;
      setting = next;
      try { root.localStorage.setItem(KEY, next); } catch { /* ignore */ }
      if (next === 'off') this.stop();
    },

    // 영문 원문 → 재생 정보 (없으면 null: 확장 카드 등)
    clip(en) {
      const c = manifest?.clips?.[en];
      return c ? { file: manifest.files[c[0]], offset: c[1], length: c[2], dur: c[3] } : null;
    },

    // 사용자 탭 처리 안에서 부른다: 브라우저가 탭 전에는 소리를 막으므로 여기서 오디오를 깨워 둔다
    unlock() {
      if (!this.enabled) return;
      try {
        const c = audioContext();
        if (c.state !== 'running') c.resume().catch(() => {});
        // iOS: 탭 안에서 아주 짧은 무음을 한 번 재생하면 이후 코드 재생이 허용된다
        const s = c.createBufferSource();
        s.buffer = c.createBuffer(1, 1, 22050);
        s.connect(c.destination);
        s.start(0);
      } catch { /* ignore */ }
    },

    // 문단 음성들을 차례로 재생. onClipStart(i)는 i번째 문단 소리가 실제로 시작될 때 호출
    async play(clips, onClipStart = () => {}) {
      this.stop();
      if (!this.enabled || !clips.some(Boolean)) return;
      const my = token;
      const c = audioContext();
      if (c.state !== 'running') { try { await c.resume(); } catch { /* ignore */ } }
      // 첫 문단부터 디코드를 미리 시작해 둔다
      const buffers = clips.map((clip) => (clip ? clipBuffer(clip).catch((e) => { console.warn('voice', e); return null; }) : Promise.resolve(null)));
      for (let i = 0; i < clips.length; i++) {
        const buf = await buffers[i];
        if (my !== token) return;
        if (!buf) continue;
        await playBuffer(buf, my, () => onClipStart(i));
        if (my !== token) return;
        await new Promise((r) => setTimeout(r, 350)); // 문단 사이 숨
      }
    },

    stop() {
      token++;
      if (current) {
        try { current.onended = null; current.stop(); } catch { /* 이미 끝남 */ }
        current = null;
      }
    },

    // ---- 미리 받기 ----
    // 상태: { stored, total, complete, files } (바이트)
    async downloadStatus() {
      const total = (manifest?.sizes ?? []).reduce((a, b) => a + b, 0);
      let stored = 0;
      let files = 0;
      try {
        for (const f of manifest?.files ?? []) {
          const rec = await idb('readonly', (st) => st.get(f));
          if (rec?.blob && rec.size === sizeOf(f)) { stored += rec.size; files++; }
        }
      } catch {
        return { stored: 0, total, complete: false, files: 0, unsupported: true };
      }
      return { stored, total, files, complete: files === (manifest?.files.length ?? 0) };
    },

    // 전부 받기. onProgress(받은 바이트, 전체 바이트). 이미 받은 최신 파일은 건너뛰고, 예전 파일은 지운다
    async downloadAll(onProgress = () => {}) {
      if (!manifest) throw new Error('no voice');
      try { await navigator.storage?.persist?.(); } catch { /* 지원 안 하면 그냥 진행 */ }
      const keys = await idb('readonly', (st) => st.getAllKeys()).catch(() => []);
      for (const k of keys) if (!manifest.files.includes(k)) await idb('readwrite', (st) => st.delete(k)).catch(() => {});
      const total = manifest.sizes.reduce((a, b) => a + b, 0);
      let done = 0;
      for (const [i, file] of manifest.files.entries()) {
        const size = manifest.sizes[i];
        const have = await idb('readonly', (st) => st.get(file)).catch(() => null);
        if (have?.blob && have.size === size) { done += size; onProgress(done, total); continue; }
        const res = await fetch(new URL(file, root.location.href).href);
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        const reader = res.body.getReader();
        const chunks = [];
        let got = 0;
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          chunks.push(value);
          got += value.length;
          onProgress(done + Math.min(got, size), total);
        }
        const blob = new Blob(chunks, { type: 'audio/mpeg' });
        await idb('readwrite', (st) => st.put({ blob, size: blob.size }, file));
        memory.set(file, blob);
        done += size;
        onProgress(done, total);
      }
    },

    async clearDownloads() {
      this.stop();
      memory.clear();
      decoded.clear();
      await idb('readwrite', (st) => st.clear()).catch(() => {});
    },
  };

  root.EHVoice = EHVoice;
})(typeof self !== 'undefined' ? self : this);
