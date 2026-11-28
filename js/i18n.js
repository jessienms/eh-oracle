// 언어 설정: UI 문구, 이름(고대의 존재·장소·더미), 카드 텍스트(window.EH_KO: 영문 원문 → 한국어).
// 엔진·저장 데이터는 항상 영문이고, 표시할 때만 번역한다.
(function (root) {
  'use strict';

  const LANG_KEY = 'eh-oracle:lang';
  const LANGS = ['ko', 'en'];

  const UI = {
    ko: {
      'start.sub': '카드를 뽑고, 주사위를 굴리고, 결과만 확인하세요.',
      'start.continue': '이어하기',
      'start.new': '새 게임',
      'start.lang': '언어 · Language',
      'start.voice': '낭독',
      'voice.off': '끔',
      'voice.ko': '한국어',
      'start.sfx': '효과음',
      'dl.label': '음성',
      'dl.start': '미리 받기 ({size}MB)',
      'dl.resume': '이어 받기 ({done}/{total}MB)',
      'dl.progress': '받는 중 {pct}% ({done}/{total}MB)',
      'dl.done': '받음 ✓ {size}MB',
      'dl.delete': '삭제',
      'dl.check': '점검',
      'dl.checking': '낭독 점검 중… (삐 소리와 낭독이 잠깐 나옵니다)',
      'dl.checkTitle': '낭독 점검 결과 — 이 화면을 캡처해 보내 주세요',
      'dl.deleteAsk': '이 기기에 받아 둔 낭독 음성을 지울까요? 낭독은 필요할 때 다시 인터넷으로 받습니다.',
      'dl.failed': '받기 실패 — 인터넷 연결을 확인하고 다시 눌러 주세요.',
      'art.label': '그림',
      'art.start': '미리 받기 ({n}장, 약 43MB)',
      'art.resume': '이어 받기 ({done}/{total}장)',
      'art.progress': '받는 중 {pct}% ({done}/{total}장, {mb}MB)',
      'art.done': '받음 ✓ {n}장',
      'art.deleteAsk': '이 기기에 받아 둔 장면 그림을 지울까요? 그림은 필요할 때 다시 인터넷으로 받습니다.',
      'sfx.on': '켬',
      'sfx.off': '끔',
      'start.saved': '{ao} — 조우 {n}회{current}',
      'start.savedCurrent': ' · 진행 중',
      'start.savedAt': '{when} 저장 · {summary}',
      'start.overwrite': '새 게임을 시작하면 저장된 게임이 지워집니다. 계속할까요?',
      'start.loadFail': '저장된 게임을 불러올 수 없습니다 ({error}). 새 게임을 시작해 주세요.',
      'setup.title': '새 게임',
      'setup.expansions': '확장',
      'setup.ao': '고대의 존재',
      'setup.aoPlaceholder': '고대의 존재를 고르세요',
      'setup.random': '무작위',
      'setup.boards': '사이드 보드',
      'setup.noBoards': '선택한 확장에는 사이드 보드가 없습니다.',
      'setup.required': '필수',
      'setup.cancel': '취소',
      'setup.start': '게임 시작',
      'game.aoLabel': '고대의 존재',
      'game.history': '기록',
      'game.reshuffle': '다시 섞기',
      'game.reshuffleShort': '섞기',
      'game.home': '처음 화면',
      'bgm.label': '배경음악',
      'volume.title': '음량',
      'volume.open': '음량 설정',
      'volume.bgm': '배경음악',
      'volume.sfx': '효과음',
      'volume.voice': '낭독',
      'volume.iosHint': 'iPhone·iPad에서는 배경음악(유튜브) 음량을 앱에서 바꿀 수 없습니다. 기기 볼륨 버튼으로 조절하세요. 대신 효과음·낭독을 200%까지 키울 수 있으니(기본 150%), 기기 볼륨을 조금 낮추고 아래 슬라이더로 맞춰 주세요.',
      'bgm.play': '배경음악 재생',
      'bgm.pause': '배경음악 멈춤',
      'bgm.prev': '이전 곡',
      'bgm.next': '다음 곡',
      'bgm.move': '플레이어 위치 바꾸기',
      'bgm.loading': '불러오는 중…',
      'bgm.failed': '재생할 수 없는 곡이 이어져 멈췄습니다',
      'bgm.blocked': '이 환경에서는 유튜브 플레이어가 막혀 있어 배경음악을 재생할 수 없습니다. (claude.ai 게시본에서는 동작하지 않습니다)',
      'game.homeShort': '처음',
      'game.saved': '저장됨 {time}',
      'game.saveFailed': '⚠ 저장 안 됨',
      'game.reshuffleAsk': '모든 카드 더미를 다시 섞을까요? 기록은 그대로 남습니다.',
      'kind.general': '일반 조우', 'kind.location': '지역 조우', 'kind.otherWorld': '다른 세계 조우',
      'kind.expedition': '탐험 조우', 'kind.research': '조사 조우', 'kind.special': '특수 조우',
      'tile.general': '도시 · 황무지 · 바다', 'tile.gate': '차원문', 'tile.clue': '단서 토큰', 'tile.next': '다음 장소',
      'card.pickSpace': '조사자가 있는 칸을 고르세요',
      'card.cancel': '취소',
      'card.progress': '진행:',
      'card.showPast': '지난 내용 보기',
      'card.hidePast': '접기',
      'card.noEffect': '(추가 효과 없음)',
      'card.done': '조우 종료',
      'card.rollPrompt': '주사위를 굴려 판정한 결과를 고르세요.',
      'card.choosePrompt': '어떻게 할지 고르세요.',
      'card.pass': '성공', 'card.fail': '실패',
      'card.passHint': '5·6이 하나 이상', 'card.failHint': '5·6이 없음',
      'card.back': '뒤로',
      'card.original': '원문',
      'card.replay': '다시 듣기',
      'card.originalHint': '카드 영문 원문 보기 (번역 확인용)',
      'card.cancelHint': '뽑은 카드를 더미 맨 위로 되돌리고 닫습니다',
      'history.title': '조우 기록 ({n})',
      'history.close': '닫기',
      'history.empty': '아직 기록이 없습니다.',
      'history.aborted': '중단됨',
      'msg.ok': '확인', 'msg.yes': '예', 'msg.no': '아니요',
    },
    en: {
      'start.sub': 'Draw a card, roll the dice, see only what happens next.',
      'start.continue': 'Continue',
      'start.new': 'New game',
      'start.lang': 'Language · 언어',
      'start.voice': 'Narration',
      'voice.off': 'Off',
      'voice.ko': 'Korean',
      'start.sfx': 'Sound effects',
      'dl.label': 'Voice',
      'dl.start': 'Download ({size} MB)',
      'dl.resume': 'Resume ({done}/{total} MB)',
      'dl.progress': 'Downloading {pct}% ({done}/{total} MB)',
      'dl.done': 'Downloaded ✓ {size} MB',
      'dl.delete': 'Delete',
      'dl.check': 'Check',
      'dl.checking': 'Checking narration… (you will hear a beep and a short clip)',
      'dl.checkTitle': 'Narration check — please send a screenshot of this',
      'dl.deleteAsk': 'Delete the narration audio saved on this device? It will stream from the internet when needed.',
      'dl.failed': 'Download failed — check the connection and try again.',
      'art.label': 'Art',
      'art.start': 'Download ({n} images, ~43 MB)',
      'art.resume': 'Resume ({done}/{total} images)',
      'art.progress': 'Downloading {pct}% ({done}/{total} images, {mb} MB)',
      'art.done': 'Downloaded ✓ {n} images',
      'art.deleteAsk': 'Delete the scene art saved on this device? It will load from the internet when needed.',
      'sfx.on': 'On',
      'sfx.off': 'Off',
      'start.saved': '{ao} — {n} encounters{current}',
      'start.savedCurrent': ' · in progress',
      'start.savedAt': 'Saved {when} · {summary}',
      'start.overwrite': 'Starting a new game erases the saved game. Continue?',
      'start.loadFail': 'The saved game could not be loaded ({error}). Please start a new game.',
      'setup.title': 'New game',
      'setup.expansions': 'Expansions',
      'setup.ao': 'Ancient One',
      'setup.aoPlaceholder': 'Choose an Ancient One',
      'setup.random': 'Random',
      'setup.boards': 'Side boards',
      'setup.noBoards': 'The selected expansions have no side boards.',
      'setup.required': 'Required',
      'setup.cancel': 'Cancel',
      'setup.start': 'Start game',
      'game.aoLabel': 'Ancient One',
      'game.history': 'History',
      'game.reshuffle': 'Reshuffle',
      'game.reshuffleShort': 'Shuffle',
      'game.home': 'Home',
      'bgm.label': 'Music',
      'volume.title': 'Volume',
      'volume.open': 'Volume settings',
      'volume.bgm': 'Music',
      'volume.sfx': 'Effects',
      'volume.voice': 'Narration',
      'volume.iosHint': 'On iPhone and iPad the app cannot change the music (YouTube) volume. Use the device volume buttons. Effects and narration can go up to 200% here (150% by default), so lower the device volume a little and balance them with the sliders below.',
      'bgm.play': 'Play music',
      'bgm.pause': 'Pause music',
      'bgm.prev': 'Previous track',
      'bgm.next': 'Next track',
      'bgm.move': 'Move player',
      'bgm.loading': 'Loading…',
      'bgm.failed': 'Stopped: several tracks in a row could not be played',
      'bgm.blocked': 'The YouTube player is blocked here, so music cannot play. (It does not work in the claude.ai published page.)',
      'game.homeShort': 'Home',
      'game.saved': 'Saved {time}',
      'game.saveFailed': '⚠ Not saved',
      'game.reshuffleAsk': 'Reshuffle every encounter deck? History is kept.',
      'kind.general': 'General', 'kind.location': 'Location', 'kind.otherWorld': 'Other World',
      'kind.expedition': 'Expedition', 'kind.research': 'Research', 'kind.special': 'Special',
      'tile.general': 'City · Wilderness · Sea', 'tile.gate': 'Gate', 'tile.clue': 'Clue', 'tile.next': 'Next',
      'card.pickSpace': 'Choose the space your investigator is on',
      'card.cancel': 'Cancel',
      'card.progress': 'Path:',
      'card.showPast': 'Show earlier text',
      'card.hidePast': 'Hide',
      'card.noEffect': '(No further effect)',
      'card.done': 'End encounter',
      'card.rollPrompt': 'Roll the dice and choose the result.',
      'card.choosePrompt': 'Choose what to do.',
      'card.pass': 'Pass', 'card.fail': 'Fail',
      'card.passHint': 'at least one 5 or 6', 'card.failHint': 'no 5 or 6',
      'card.back': 'Back',
      'card.original': 'Original',
      'card.replay': 'Replay narration',
      'card.originalHint': 'Show the original English card text',
      'card.cancelHint': 'Put the card back on top of the deck and close',
      'history.title': 'Encounter history ({n})',
      'history.close': 'Close',
      'history.empty': 'No encounters yet.',
      'history.aborted': 'abandoned',
      'msg.ok': 'OK', 'msg.yes': 'Yes', 'msg.no': 'No',
    },
  };

  const SKILLS = {
    ko: { Lore: '지식', Influence: '영향력', Observation: '관찰력', Strength: '힘', Will: '의지' },
    en: { Lore: 'Lore', Influence: 'Influence', Observation: 'Observation', Strength: 'Strength', Will: 'Will' },
  };

  // 한국어 이름. ✔ 표기는 docs/reference/glossary.md·translation-guide.md 참고, 나머지는 제안 표기.
  const NAMES_KO = {
    // 고대의 존재
    Azathoth: '아자토스', Cthulhu: '크툴루', 'Shub-Niggurath': '슈브-니구라스', 'Yog-Sothoth': '요그-소토스',
    Yig: '이그', 'Elder Things': '옛것', Ithaqua: '이타콰', Syzygy: '시지지', Abhoth: '아보스', 'Nephren-Ka': '네프렌-카',
    Hastur: '하스투르', 'Atlach-Nacha': '아틀락-나차', Hypnos: '히프노스', "Shudde M'ell": '슈드-뮤엘',
    Antediluvium: '앤티딜루비움', Nyarlathotep: '니알라토텝',
    // 더미
    General: '일반', America: '아메리카', Europe: '유럽', 'Asia/Australia': '아시아/호주', 'Asia / Australia': '아시아/호주',
    Outpost: '전초기지', Mountain: '산맥', Egypt: '이집트', Africa: '아프리카', Dreamlands: '드림랜드',
    'Other World': '다른 세계', Expedition: '탐험',
    // 칸
    City: '도시', Wilderness: '황무지', Sea: '바다',
    Arkham: '아컴', 'Buenos Aires': '부에노스아이레스', 'San Francisco': '샌프란시스코',
    Istanbul: '이스탄불', London: '런던', Rome: '로마', Shanghai: '상하이', Sydney: '시드니', Tokyo: '도쿄',
    'The Amazon': '아마존', 'The Pyramids': '피라미드', 'The Heart of Africa': '아프리카 심장부',
    'The Himalayas': '히말라야 산맥', Tunguska: '퉁구스카', Antarctica: '남극',
    'Frozen Waste': '얼어붙은 황무지', 'Lake Camp': '호수 야영지', 'Miskatonic Outpost': '미스카토닉 전초기지',
    'City of the Elder Things': '옛것의 도시', 'Plateau of Leng': '렝 고원', 'Snowy Mountains': '눈 덮인 산맥',
    Alexandria: '알렉산드리아', 'The Bent Pyramid': '굴절 피라미드', Cairo: '카이로',
    'The Nile River': '나일강', 'The Sahara Desert': '사하라 사막', 'Tel el-Amarna': '텔 엘아마르나',
    'Celephaïs': '셀레파이스', 'Dylath-Leen': '딜라스-린', Ulthar: '울타르',
    // 다른 세계
    'City of the Great Race': '위대한 종족의 도시', 'Great Hall of Celaeno': '셀리노의 위대한 전당',
    'Lost Carcosa': '잃어버린 카르코사', 'The Abyss': '심연', 'The Dreamlands': '드림랜드', 'The Future': '미래',
    'The Past': '과거', 'The Underworld': '지하 세계', 'Unknown Kadath': '미지의 카다스', Yuggoth: '유고스',
    // 특수 조우 더미
    "R'lyeh Risen": '떠오른 르뤼에', 'The Key and the Gate': '열쇠와 문', 'Void Between Worlds': '세계 사이의 공허',
    "K'n-yan Unearthed": '드러난 큰-얀', 'A Dark God': '어둠의 신', 'Mysterious Disappearances': '의문의 실종',
    'Exploring Hyperborea': '하이퍼보리아 탐사', 'Fortifying the Barrier': '장벽 강화', 'Sealing the Portal': '관문 봉인',
    'Deep Caverns': '깊은 동굴', 'Spawn of Abhoth': '아보스의 자손', 'Black Wind': '검은 바람', 'Dark Pharaoh': '어둠의 파라오',
    'Cities on the Lake': '호수 위의 도시', 'King in Yellow': '황색의 왕', 'Unspeakable One': '형언할 수 없는 자',
    'Corona Borealis': '북쪽왕관자리', 'Dream Within a Dream': '꿈속의 꿈', Dreamwalker: '꿈을 걷는 자',
    "Exploring G'harne": '그하른 탐사', 'City Beneath the Sands': '모래 아래의 도시', "Sphinx's Labyrinth": '스핑크스의 미궁',
  };

  function readLang() {
    try {
      const v = root.localStorage.getItem(LANG_KEY);
      if (LANGS.includes(v)) return v;
    } catch { /* ignore */ }
    return 'ko';
  }

  let lang = readLang();

  const EHI18n = {
    LANGS,
    get lang() { return lang; },
    setLang(next) {
      if (!LANGS.includes(next)) return;
      lang = next;
      try { root.localStorage.setItem(LANG_KEY, next); } catch { /* ignore */ }
      root.document?.documentElement.setAttribute('lang', next);
    },
    // UI 문구. {name} 치환
    t(key, vars = {}) {
      const s = UI[lang][key] ?? UI.ko[key] ?? key;
      return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
    },
    skill(id) { return SKILLS[lang][id] ?? id; },
    // 이름(고대의 존재·장소·더미). "A or B" 형태(남극 조사 조우 칸)도 처리
    name(en) {
      if (lang !== 'ko' || !en) return en;
      if (NAMES_KO[en]) return NAMES_KO[en];
      if (en.includes(' or ')) return en.split(' or ').map((p) => NAMES_KO[p] ?? p).join(' 또는 ');
      return en;
    },
    // 다른 언어 이름 (보조 표기용)
    altName(en) {
      if (lang === 'ko') return en;
      return NAMES_KO[en] ?? null;
    },
    // 카드 텍스트·선택지 (번역이 없으면 영문)
    card(en) {
      if (lang !== 'ko') return en;
      return root.EH_KO?.[en] ?? en;
    },
    hasCardTranslations() { return !!root.EH_KO && Object.keys(root.EH_KO).length > 0; },
  };

  root.document?.documentElement.setAttribute('lang', lang);
  root.EHI18n = EHI18n;
})(typeof self !== 'undefined' ? self : this);
