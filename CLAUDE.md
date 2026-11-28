# eh-oracle

엘드리치 호러(Eldritch Horror) 보드게임용 **조우 오라클 웹 앱**. 조우 카드를 고르고 → 뽑아서 제시하고 →
결과(성공/실패·선택지)를 미리 보여주지 않고 단계별로 진행한다.
참조: https://github.com/bobmazanec/eldritch-horror-encounter-helper (GPL-2.0 — 코드 복사 금지, 구조만 참고).

## 진행 방식
사용자가 목표를 하나씩 제시하고 점진적으로 개발한다. 각 목표 범위를 넘는 기능은 먼저 묻는다.

## 참고자료
`docs/reference/README.md`에서 시작. 규칙은 `encounter-rules.md`, 용어는 `glossary.md`,
참조 앱 구조는 `reference-app-analysis.md`, 카드 데이터 출처는 `wiki-sources.md`.
한국어판 룰북 원문은 `docs/reference/rulebooks/` (텍스트 검색은 `rulebooks/text/*.txt`).
새 참고자료를 받으면 `docs/reference/`에 넣고 README 표를 갱신한다.

## 원칙
- UI·카드 텍스트는 한국어/영어 전환(초기 화면). 엔진·저장 데이터는 항상 영문, 표시할 때만 번역. 용어는 한국어판 룰북 표기(`glossary.md`, `translation-guide.md`).
- 카드 데이터를 다시 가져오면: import → `node tools/i18n.mjs extract` → 새 문장만 번역 → normalize → build.
- 카드 데이터는 전 확장(9종) 포함. 게임 시작 시 고른 확장으로 필터링.
- 미지원(별도 규칙 필요): 황폐화(Devastation), 미스틱 폐허, 드림퀘스트, 프렐류드, 모험, 탐험 더미 2개.
- 위키 접근: 개인 클라우드 환경 "eh-oracle"에서 eldritchhorror.fandom.com·eldritch-horror.fandom.com·static.wikia.nocookie.net 허용됨 (Default 환경에서는 차단).

## 구조 (빌드 없음 — `index.html`을 브라우저로 바로 연다)
- `index.html` — 화면 뼈대
- `js/engine.js` — 카드 더미(`Deck`)·단계별 조우(`Encounter`)·게임 상태(`Game`, `toJSON`/`fromJSON`). DOM 비의존, Node 테스트 대상
- `js/storage.js` — localStorage 저장(`eh-oracle:save`). 상태 변경마다 자동 저장
- `js/app.js` — UI: 시작(이어하기/새 게임) → 설정(확장·고대의 존재·사이드 보드) → 게임(더미 버튼 → 장소 선택 → 뽑기 → 성공/실패·선택지 → 기록)
- `data/encounters.js` — 생성된 카드 데이터(영문). 직접 수정 금지
- `tools/import-reference-data.mjs` — 참조 앱의 `js/deckdata_*.js` → `data/encounters.js` 변환. 확장·고대의 존재·사이드 보드 메타데이터도 여기서 정의
- `js/skill-icons.js` — 기술 아이콘(공식, 룰북 PDF의 아이콘 글꼴에서 추출). 생성물: `python3 -I tools/extract-icons.py` (pip: fonttools, pymupdf)
- `js/card-backs.js` + `assets/card-backs/*.webp`, `assets/space-icons/*.webp` — 조우 카드 뒷면(위키, 300×465)과 도시·황무지·바다 칸 표식(100×100, 칸 선택 버튼에 사용). 생성물: `python3 -I tools/fetch-card-backs.py` (pip: pillow, 네트워크: 위키 허용 필요). 탐험·조사·특수는 대표 뒷면 하나를 공통으로 씀
- `js/voice.js` + `js/voice-manifest.js` + `assets/voice/ko-M1/*.mp3` — 카드 낭독(기본판 + 버림받은 지식만, Supertonic 3 M1, 오픈소스·로컬 생성). 더미별 묶음 파일 = 문단마다 독립 MP3를 이어 붙인 것. 매니페스트 clips: [파일, 바이트 위치, 바이트 길이, 길이초, 번역 해시]. 재생: 그 바이트만 잘라(저장본 Blob.slice 또는 Range 요청, 서버가 무시하면 통째로 받아 세션 동안 기억) decodeAudioData → Web Audio. `<audio>` 요소는 쓰지 않음(iOS 자동재생 제한·탐색 지연으로 소리가 안 나던 문제). 대체 경로: 범위 요청이 실패하면 일반 요청으로 전체 받기, 디코드가 실패하면 그 문단 MP3를 `<audio>`로 재생. 시작 화면 '점검' 버튼 = `EHVoice.diagnose()` 단계별 결과(오디오 상태·삐 소리·저장본·범위 요청·디코드·재생·최근 오류)를 화면에 표시 — 기기 문제 원인 찾기용. 생성: `.venv-tts/bin/python -I tools/tts/generate_voice.py` (pip: supertonic, 네트워크: huggingface.co·us.aws.cdn.hf.co, 약 55분, 바뀐 문장만 다시 합성). 번역을 고치면 다시 생성 (테스트가 오래된 음성을 잡아냄)
- `js/audio-session.js` — iOS 무음(벨소리) 스위치가 켜져 있어도 소리가 나게: 탭할 때 `navigator.audioSession.type="playback"`(Safari 17+)과 무음 MP3 `<audio loop>` 재생을 항상 함께(iframe 안이라 audioSession이 무시될 수 있음). 무음 재생이 시작되면 AudioContext를 suspend→resume. 점검 화면에 세션 상태 표시. 낭독·효과음 unlock/play에서 호출. 대가: 다른 앱 음악이 멈출 수 있음
- `js/sfx.js` — 효과음. Web Audio로 그 자리에서 합성(파일 없음): 카드 등장(지역·일반·탐험·다른 세계·조사·특수), 선택(성공·실패·그 외), 조우 종료(얇은 종이를 가볍게 훑는 0.2초 소리 — 종료 버튼·끝난 조우 바깥 누르기; 취소에는 없음). 설정 `eh-oracle:sfx`(기본 켬). 미리듣기 렌더는 `EHSfx.render(OfflineAudioContext, name)`
- `js/bgm.js` + `data/bgm-playlist.js` — 배경음악. melodice 재생목록(https://melodice.org/playlist/eldritch-horror-2013/, 유튜브 영상 163개)을 유튜브 퍼가기 플레이어(youtube-nocookie iframe)로 스트리밍. 음원 파일은 받지 않음. 외부 스크립트(iframe_api) 없이 postMessage(`enablejsapi=1`, listening → command)로 재생·멈춤·곡 바꾸기·음량 조작, 상태·오류 이벤트 수신. 약관상 플레이어는 숨기지 않음: 처음 재생하면 나타나는 240×200 창: 넓은 화면은 구석에 떠 있음(⇆로 좌우 이동, 폭 1100px 이상은 카드 팝업 위), 폰(폭 700px 이하)은 더미 격자 아래 자리(`#bgm-dock`; 520px 이하는 화면 전체 스크롤로 목록 끝 아래, 521~700px는 격자가 남은 높이로 줄어듦). 창은 처음부터 게임 화면 안에 만듦(iframe을 옮기면 다시 로드돼 음악이 끊김). 재생 불가(오류 101/150 등)·20초 넘게 시작 안 됨은 다음 곡, 8번 연속이면 멈춤. 플레이어가 12초 안에 한 번도 응답하지 않으면 막힌 환경으로 보고 멈춤·창 닫기·안내(`blocked`). 상단 막대 ⏮ ▶/⏸ ⏭. 저장 `eh-oracle:bgm` = {idx, side}, 자동 재생 안 함. 효과음·낭독(Web Audio)과 동시 재생. 재생목록 갱신: melodice 페이지를 curl로 받아 `node tools/import-bgm.mjs page.html` (네트워크: melodice.org). claude.ai Artifact 안에서는 유튜브 iframe이 막힘(확인됨) → 안내만 뜸
- `js/encounter-art.js` + `assets/encounter-art/*.webp` — 조우 장면 삽화(640×448, SDXL-Turbo 로컬 생성, 기본판+버림받은 지식 첫 장면 638장 + 결과 문단 1069장(전 더미; 서술이 있는 결과 1072개 중 끝까지 어색한 3개는 빼서 조상 그림으로 대체. 효과만 있는 문단 186개는 그림 없음)). 키 = 장면 키(카드 uid#칸(spaces 더미) 또는 카드 uid) + 결과 문단이면 `@선택 경로`(선택 인덱스를 '.'로 이은 것 = 저장 형식의 `path`, 예: `otherWorld|…|5@1.0`). 그림이 있는 카드만 카드 앞면 제목 아래(본문 맨 위, 함께 스크롤)에 표시, 없으면 글만. app.js `artKey()`: 지금 경로의 그림이 없으면 경로를 한 단계씩 줄여 가장 가까운 조상 그림 → 끝으로 첫 장면 그림(뒤로·저장 복원도 같은 규칙). 같은 조우에서 그림이 바뀌면 0.35초 crossfade. 결과 대상: `node tools/images/list-results.mjs [--decks …] [--sets …] [--min N] [--all]` = 글이 있는 결과 노드 중 ;·마침표로 나눈 뒤 기계적 조각(Gain/Lose/Become/Advance/Spawn/…로 시작)을 뺀 서술이 N자 이상인 것(기본 40; 짧은 한마디까지 그린 지금 기준은 `--min 1`). 짧은 결과 프롬프트는 바로 앞 그림(부모 장면 또는 이전 결과)과 같은 장소·인물로 이어지되 다음 순간을 다른 구도로 그리고, 보상은 물건(단서=쪽지·지도 조각, 유물, 주문=빛나는 문양)으로, 정신력·상태는 몸짓으로 표현. 장면 묘사: `tools/images/prompts.json` (값 = 문장 또는 `{prompt, seed}`; 결과 프롬프트는 부모 장면의 인물·배경을 이어받음; 괴물은 실루엣·흔적으로 묘사해야 덜 어색함). 생성: `<venv>/bin/python -I tools/images/generate_images.py` (pip: torch diffusers transformers accelerate pillow, 네트워크: huggingface.co, CPU 장당 약 16초, 있는 파일은 건너뜀 → 매니페스트 자동 갱신). 어색한 장면은 `--candidates 4 --key KEY`로 후보를 뽑아 고른 시드를 prompts.json에 적고 `--force --key KEY`로 다시 생성. 테스트가 모든 키가 글이 있는 노드를 가리키는지 검사
- `js/i18n.js` — 언어 설정(ko/en, `eh-oracle:lang`에 따로 저장), UI 문구, 한국어 이름(고대의 존재·장소·더미)
- `data/encounters.ko.js` — 카드 텍스트 번역 (영문 원문 → 한국어, 비공식). 생성물, 직접 수정 금지
- `data/i18n/source.en.json` + `data/i18n/ko/*.json` — 번역 원본/결과. `tools/i18n.mjs`(extract/check/build), `tools/i18n-normalize.mjs`(용어 통일·조사 교정)
- 번역 문체·용어: `docs/reference/translation-guide.md`
- 테스트: `npm test` (모든 카드의 모든 분기 순회, 번역 누락·토큰 검사 포함)

데이터 노드 형식: `{ text: string[], choices?: [{ label, next: Node|null }] }`, 기술 아이콘은 `{Lore}` `{Influence}` `{Observation}` `{Strength}` `{Will}` 토큰.
더미 종류: `spaces`(카드에 칸별 문단: general, america, europe, asia, research:<AO>) / `complex`(otherWorld, expedition, special:<AO>:<deck>).
더미 조건: `ancientOne`(그 고대의 존재일 때만), `board`(사이드 보드 선택 시만). 카드마다 `set`(확장), `uid`(저장용 고유 ID).
저장 형식: `{version, config, decks:{key:{draw:[uid],discard:[uid]}}, current, history}` — 조우는 카드 uid + 선택 경로(`path`)로 저장해 복원 시 재생.
저장 형식을 바꾸면 `SAVE_VERSION`을 올린다.

## 디자인
- 한 화면 고정(페이지 스크롤 없음, 단 폰의 게임 화면은 전체 스크롤): 초기 화면 / 설정 / 카드 더미 격자(남은 높이를 채움) + 팝업(카드 앞면·기록·확인). 긴 내용은 팝업 안에서만 스크롤.
- 단일 다크 테마(심해색 바탕, 놋쇠 강조, 뼈색 카드 앞면). 색·글꼴은 `index.html`의 `:root` 토큰.
- 더미 타일 = 실제 카드 뒷면 이미지 + 위·아래 어둡게 깔고 글씨(위: 종류, 아래: 이름·장수). 탐험 타일 이름 = 맨 위 카드 장소. 뒷면이 없는 더미는 분류 색 타일.
- 카드 비율 = 실제 조우 카드 56×87mm(1:1.55, 위키·룰북 이미지로 확인). 더미 타일: `layoutDecks()`가 비율 ±10%(1:1.40~1:1.71) 안에서 남은 화면을 가장 넓게 채우는 열 수·모양을 골라 `--cols`/`--tile-w`/`--tile-h` 설정(최대 폭 360px, 크기가 2% 안으로 비슷하면 줄 수가 적은 배치, ResizeObserver로 재계산). 카드 더미 화면은 `.screen` 최대 폭(1080px) 제한 없이 가로를 다 씀. 글자 크기는 타일 폭에 비례, 폭 125px 미만이면 `compact`(보조 이름 숨김). 폰(화면 폭 520px 이하)은 예외로 3열 고정(`PHONE_COLS`), 카드 비율 그대로(화면에 맞추지 않음) → 게임 화면 전체가 세로 스크롤(상단 막대 → 더미 목록 → 배경음악 플레이어).
- 상단 막대: 넓은 화면은 한 줄(이름 · 저장 표시 · 🎚 · ⏮▶⏭ · 기록 · 다시 섞기 · 처음 화면). 폰(520px 이하)은 두 줄 — 1줄 = 🎚 · ⏮▶⏭ · 기록 · 섞기 · 처음(짧은 이름), 2줄 = 고대의 존재 이름·확장 요약(전체 폭, `.who` order 2).
- 더미 타일 순서: 지역 조우(아메리카·유럽·아시아/호주) → 일반 → 나머지 데이터 순서 (`DECK_ORDER`, UI에서만 정렬).
- 카드 팝업 비율: 56:87 (`--card-w`, 팝업 영역 기준 cq 단위, 최대 폭 760px). 카드 안 글자·여백은 `--u`(= 카드 폭/460, 최소 1px) 배수라 큰 화면에서 카드와 함께 커짐(폭 460px 이하는 그대로). 글이 길면 화면 높이까지 늘어난 뒤 본문만 스크롤. 세로로 긴 화면(팝업 영역이 56:95보다 길쭉, 폰 세로)에서는 항상 화면 높이(최대 1:2)로 고정 → 장면 삽화를 자르지 않고 원본 비율로 표시. 새 카드는 카드 비율(`.folded`)로 뒤집힌 뒤 0.45초간 아래로 펼쳐지며 잘려 있던 그림 위아래가 드러남(`startReveal`, 탭하면 바로 펼침).
- 등장 연출: 새 카드는 더미 뒷면 → 뒤집기(0.9초) → 앞면, 현재 문단은 읽는 속도(한 14자/초, 영 25자/초)로 한 글자씩 드러남. 드러나는 동안 카드 탭/아무 키 → 즉시 전부 표시, 선택 버튼은 다 드러난 뒤 표시. 뒤로·원문 전환·저장 복원은 연출 없이 바로. prefers-reduced-motion이면 연출 없음.
- 낭독: 시작 화면 '낭독: 끔/한국어'(`eh-oracle:voice`, 기본 켬, 언어 설정과 별개). 켜면 새 문단의 음성을 재생하고 글자 드러내기를 음성 길이에 맞춤. 탭하면 글자만 바로 표시(낭독은 계속). 선택·뒤로·취소·닫기·처음 화면이면 멈춤. 탭할 때마다(더미·칸·선택) AudioContext를 깨움(`EHVoice.unlock`). 카드 머리의 🔊 '다시 듣기'로 현재 문단을 다시 재생. 음성 문장 변환: 숫자는 한국어로, 테스트는 '관찰력 마이너스 일 테스트'(숫자로 끝나면 M1이 끝 음절을 삼킴).
- 음성 미리 받기: 시작 화면 '음성: 미리 받기 (70MB)' → 15개 파일을 IndexedDB(`eh-oracle-voice`)에 저장, 재생 시 저장본(blob)을 먼저 씀. 매니페스트 `sizes`로 최신 여부 확인(크기가 다르면 다시 받음). '삭제'로 비움. 페이지를 여는 데는 여전히 인터넷 필요.
- 음량 창(🎚 상단 막대 / 시작 화면 '음량 설정'): 배경음악·효과음·낭독 슬라이더 0~100, 바로 반영. 배경음악 = 유튜브 음량(기본 18, `eh-oracle:bgm`의 volume), 효과음 = 소리마다 주 음량 노드 배율(`eh-oracle:sfx-volume`, 기본 100, 놓으면 미리듣기), 낭독 = 공용 gain 노드·대체 `<audio>`.volume(`eh-oracle:voice-volume`, 기본 100). 슬라이더에서 ←/→ = 값, ↑/↓ = 항목 이동. iPhone·iPad는 웹페이지가 소리 크기를 못 바꿔 유튜브 setVolume이 무시됨(효과음·낭독은 Web Audio라 됨) → 배경음악 슬라이더 잠금 + 기기 볼륨 버튼 안내(`EHBgm.volumeControllable`, iPadOS는 MacIntel+터치로 판별). 대신 iOS에서는 효과음·낭독을 최대 200·기본 150으로(`maxVolume`), 100을 넘으면 리미터(DynamicsCompressor, -3dB)를 거쳐 출력 — 기기 볼륨을 낮추면 배경음악이 상대적으로 작아짐. iOS 판별은 `EHAudioSession.isIOS` 한 곳.
- 키보드 조작(app.js 끝 '키보드 조작'): 커서키 = 포커스 이동(더미 격자는 위·아래가 한 줄 = `--cols`칸, 그 밖은 앞뒤 항목, 고대의 존재 목록에서는 목록 선택), 엔터 = 누르기(포커스가 없으면 먼저 기본 항목으로, 체크박스도 토글), Esc = 확인·기록 닫기 / 조우 취소(끝난 조우는 종료) / 설정 취소, PageUp·PageDown = 카드 본문·기록 스크롤. 새 문단·칸 선택은 첫 선택지에 포커스(`focusPrimary`), 팝업을 닫으면 열기 전 포커스로, 조우가 끝나면 그 더미 타일로 돌아감.
- 그림 미리 받기: 시작 화면 '그림: 미리 받기 (1,707장, 약 43MB)' → 장면 삽화 낱장 전부를 서비스 워커의 그림 저장소(Cache API `eh-assets-v1` = sw.js `ASSETS`, 테스트가 이름 일치 확인)에 6개씩 동시에 받아 넣음. 서비스 워커가 그림을 저장본 우선으로 읽으므로 사이트가 내려가거나 오프라인이어도 그림이 나옴. 이어 받기·'삭제'(그림 항목만 지움). HTTPS 웹앱 주소에서만 보임(Artifact 게시본은 그림이 묶음이라 숨김). `sw.js`의 VERSION을 올리면 app.js `ART_CACHE`도 같이.
- 설정 화면 확장 기본값: 기본판만 체크(확장은 모두 꺼짐).
- 효과음: 카드를 뽑을 때 분류별 등장음(뒤집기와 함께). 선택 시 성공/실패/그 외 소리 → 누른 버튼 강조·나머지 잠금 → 0.7초(성공·실패)/0.35초(그 외) 뒤 다음 문단. 그 사이 취소·뒤로·처음 화면이면 취소(`cancelChoosing`).
- 글꼴: IM Fell English SC(영문 이름), Nanum Myeongjo(한글 제목), IBM Plex Sans KR(UI), Crimson Pro(카드 본문) — Google Fonts.

## 웹앱 설치 (PWA)
- `manifest.webmanifest` + `assets/icons/`(원본 `icon.svg`, PNG는 `pwsh tools/make-icons.ps1`로 생성 — Edge/Chrome headless) + `index.html` head의 apple/theme 메타. iOS Safari '홈 화면에 추가', macOS Safari 'Dock에 추가', Chrome/Edge '앱으로 설치'.
- `sw.js`: 오프라인 저장. 설치 시 index.html과 그 `<script src>` 전부를 미리 저장, 앱 코드·데이터는 네트워크 우선(끊김·오류 응답(404 등, 사이트가 내려가도)이면 저장본), 그림·글꼴은 저장본 우선(본 것부터 쌓임), Range 요청(낭독)은 통과. 캐시 구조를 바꾸면 `VERSION`을 올린다.
- HTTPS 또는 localhost에서만 동작. Artifact 게시본은 claude.ai 안에서 열리므로 해당 없음(빌드가 head의 manifest·등록 스크립트를 넣지 않음). 웹앱 실행 시 상태 표시줄 아래로 그려져 `.screen`이 safe-area 위아래를 비움.

## 배포 (GitHub Pages)
- 주소: https://jessienms.github.io/eh-oracle/ (공개 저장소, Source = GitHub Actions). 이 세션의 GitHub 연결로는 워크플로 수동 실행·재실행이 안 됨(403) → main 푸시로 시작하거나 Actions 화면에서 직접 실행
- `.github/workflows/pages.yml`: main에 푸시하면(또는 수동 실행) 앱 파일만(`index.html`, `manifest.webmanifest`, `sw.js`, `js/`, `assets/`, `data/*.js`) 모아 Pages에 배포. 빌드 없음(낱장 그림·음성 그대로, 약 114MB). 문서·룰북 PDF·도구·테스트·번역 원본은 올리지 않음.
- 처음 한 번 저장소 Settings → Pages → Source = "GitHub Actions". 비공개 저장소는 유료 플랜이 있어야 Pages를 쓸 수 있고, Pages 사이트 자체는 주소를 아는 누구나 열 수 있음.
- 유튜브 배경음악은 Pages(일반 HTTPS 주소)에서 동작. 웹앱 설치(PWA)도 이 주소에서.

## 배포 (claude.ai Artifact)
- 주소: https://claude.ai/artifact/7HV7ngoik5dH6jNgUta7iK (비공개)
- `npm run build` → `dist/eh-oracle.html` (index.html + 스크립트 + 데이터를 한 파일로, dist/는 git 제외) → Artifact 도구로 같은 파일 경로를 다시 게시하면 같은 주소가 갱신된다.
- 장면 삽화도 페이지에 넣지 않고 Artifact `files`로 게시. 한 버전은 파일 512개까지라 빌드가 더미별 24장씩 묶음(`dist/art-packs/*.webp`, WebP를 이어 붙인 것 → 게시 경로 `assets/art-packs/`)으로 합치고, 게시본 매니페스트는 `[묶음, 바이트 위치, 길이]`(app.js가 묶음을 받아 잘라 표시; 로컬 index.html은 낱장). 목록: `dist/artifact-files-art.json` (그림만 바꿨을 때는 이 목록만 올리면 됨).
- 낭독 음성은 페이지에 넣지 않고 Artifact `files`로 따로 게시 (`dist/artifact-files.json` 목록, 15개·약 66MB, .mp3). 한 번 게시는 64MB까지라 두 번에 나눠 올린다. 음성을 바꿨을 때만 함께 다시 게시하면 된다 (빠뜨린 파일은 이전 버전 것이 유지됨).
- Artifact 안에서는 `confirm()`/`alert()`가 동작하지 않는다 → 화면 안 확인 상자(`askConfirm`/`showMessage`)만 쓴다.
