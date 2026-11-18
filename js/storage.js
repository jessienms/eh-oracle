// 진행 상황 저장 (브라우저 localStorage). 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 조용히 무시한다.
(function (root) {
  'use strict';

  const KEY = 'eh-oracle:save';

  const EHStorage = {
    load() {
      try {
        const raw = root.localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    save(game) {
      try {
        root.localStorage.setItem(KEY, JSON.stringify(game));
        return true;
      } catch {
        return false;
      }
    },

    clear() {
      try {
        root.localStorage.removeItem(KEY);
      } catch {
        /* ignore */
      }
    },
  };

  root.EHStorage = EHStorage;
})(typeof self !== 'undefined' ? self : this);
