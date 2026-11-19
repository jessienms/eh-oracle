// 카드 낭독: 미리 만들어 둔 음성(js/voice-manifest.js + assets/voice/…)을 재생한다. 네트워크 TTS 없음.
// 음성 파일은 더미별로 문단을 이어 붙인 묶음이라, 문단마다 [파일, 시작초, 길이초]로 잘라서 재생한다.
// 설정('eh-oracle:voice')은 언어 설정과 별개: 'off' | 'ko-M1' (지금은 한국어만).
(function (root) {
  'use strict';

  const KEY = 'eh-oracle:voice';
  const OPTIONS = ['off', 'ko-M1'];
  // iOS: 사용자 탭 안에서 한 번 재생해 둬야 나중에 코드로 재생할 수 있다 → 아주 짧은 무음 wav
  const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

  const manifest = root.EH_VOICE ?? null;
  const audio = typeof Audio !== 'undefined' ? new Audio() : null;
  if (audio) audio.preload = 'auto';
  let token = 0; // stop()마다 증가 → 이전 재생 순서를 취소
  let timer = 0;
  let unlocked = false;

  function readSetting() {
    try {
      const v = root.localStorage.getItem(KEY);
      if (OPTIONS.includes(v)) return v;
    } catch { /* ignore */ }
    return 'ko-M1'; // 기본: 켬 (음성이 있는 카드만 읽음)
  }
  let setting = readSetting();

  const once = (target, event) => new Promise((resolve, reject) => {
    const ok = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new Error(`audio ${event} failed`)); };
    const cleanup = () => { target.removeEventListener(event, ok); target.removeEventListener('error', fail); };
    target.addEventListener(event, ok, { once: true });
    target.addEventListener('error', fail, { once: true });
  });

  // ---- 미리 받기: 음성 파일을 IndexedDB에 저장 (이 기기·이 브라우저에만) ----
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
  const objectUrls = new Map(); // file → blob: URL (재생할 때 만든다)

  // 저장된 파일이 있으면 blob URL, 없거나 오래됐으면 서버 주소
  async function sourceFor(file) {
    if (objectUrls.has(file)) return objectUrls.get(file);
    try {
      const rec = await idb('readonly', (st) => st.get(file));
      if (rec?.blob && rec.size === sizeOf(file)) {
        const url = URL.createObjectURL(rec.blob);
        objectUrls.set(file, url);
        return url;
      }
    } catch { /* 저장소를 못 쓰면 서버에서 */ }
    return new URL(file, root.location.href).href;
  }

  async function playClip(clip, my) {
    const url = await sourceFor(clip.file);
    if (my !== token) return;
    if (audio.src !== url) {
      audio.src = url;
      await once(audio, 'loadedmetadata');
    }
    if (my !== token) return;
    audio.currentTime = clip.start;
    await audio.play();
    if (my !== token) { audio.pause(); return; }
    await new Promise((resolve) => { timer = setTimeout(resolve, clip.dur * 1000 + 80); });
    if (my === token) audio.pause();
  }

  const EHVoice = {
    OPTIONS,
    get setting() { return setting; },
    get available() { return !!(audio && manifest && manifest.id === 'ko-M1'); },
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
      return c ? { file: manifest.files[c[0]], start: c[1], dur: c[2] } : null;
    },

    // 사용자 탭 처리 안에서 부른다 (iOS 자동 재생 제한 해제)
    unlock() {
      if (!this.enabled || unlocked) return;
      unlocked = true;
      const prev = audio.src;
      audio.src = SILENCE;
      audio.play().then(() => audio.pause()).catch(() => { unlocked = false; }).finally(() => { if (prev) audio.src = prev; });
    },

    // 문단 음성들을 차례로 재생. onClipStart(i)는 i번째 문단 소리가 실제로 시작될 때 호출
    async play(clips, onClipStart = () => {}) {
      this.stop();
      if (!this.enabled || !clips.length) return;
      const my = token;
      for (let i = 0; i < clips.length; i++) {
        if (my !== token) return;
        const clip = clips[i];
        if (!clip) continue;
        try {
          const started = playClip(clip, my);
          audio.addEventListener('playing', () => { if (my === token) onClipStart(i); }, { once: true });
          await started;
        } catch {
          return; // 파일을 못 읽으면 조용히 멈춘다 (글자는 계속 드러남)
        }
      }
    },

    // 미리 받기 상태: { stored, total, complete, files } (바이트)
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

    // 전부 받기. onProgress(받은 바이트, 전체 바이트). 이미 받은 최신 파일은 건너뜀
    async downloadAll(onProgress = () => {}) {
      if (!manifest) throw new Error('no voice');
      try { await navigator.storage?.persist?.(); } catch { /* 지원 안 하면 그냥 진행 */ }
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
        const blob = new Blob(chunks, { type: 'video/mp4' });
        await idb('readwrite', (st) => st.put({ blob, size: blob.size }, file));
        done += size;
        onProgress(done, total);
      }
    },

    async clearDownloads() {
      for (const url of objectUrls.values()) URL.revokeObjectURL(url);
      objectUrls.clear();
      this.stop();
      if (audio) audio.removeAttribute('src');
      await idb('readwrite', (st) => st.clear()).catch(() => {});
    },

    stop() {
      token++;
      clearTimeout(timer);
      if (audio && !audio.paused) audio.pause();
    },
  };

  root.EHVoice = EHVoice;
})(typeof self !== 'undefined' ? self : this);
