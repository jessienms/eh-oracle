# 참조 프로젝트 분석: eldritch-horror-encounter-helper

- 저장소: https://github.com/bobmazanec/eldritch-horror-encounter-helper
- 배포: https://bobmazanec.github.io/eldritch-horror-encounter-helper/
- 분석 기준 커밋: `9cd2b7cee1cef30f4d585fd738008d05332e6676` (2026-11-15)
- **라이선스: GPL-2.0-or-later.** 코드를 그대로 가져오면 이 프로젝트도 GPL 의무가 생긴다.
  우리는 구조·아이디어만 참고하고 코드는 새로 작성한다. (카드 텍스트 자체는 FFG 저작물)

## 목적 (원본 README)
"Present Eldritch Horror encounters step-by-step so players cannot see possible outcomes before choosing how to proceed."
→ 결과를 미리 보여주지 않고 단계별로 선택해 가며 조우를 진행.

## 기술 스택
빌드 없는 정적 사이트. `index.html` + 전역 스크립트들(`js/*.js`) + `css/index.css`. 프레임워크 없음.

| 파일 | 역할 |
|---|---|
| `js/global_variables.js` | 상수(고대의 존재·더미·확장 이름), 확장→고대의 존재 매핑, `deckData`/`decks` 전역 |
| `js/deckdata_*.js` | 위키에서 생성한 카드 데이터 (40개 파일) |
| `js/game_setup.js` | 확장 선택 → 고대의 존재/프렐류드 선택 폼 |
| `js/deck.js` | `deck` 클래스 (섞기·뽑기·버리기·검색) |
| `js/index.js` | 조우 시작/대화상자/선택지 렌더링, 확장별 특수 규칙 |
| `js/session.js` | `localStorage`에 게임 상태 저장·복원 ("Load Last Session") |
| `html2json/parse_html_to_deck_data.rb` | 위키 HTML → `deckdata_*.js` 변환기 (Ruby + nokogiri) |

## 사용자 흐름
1. 시작 화면: New Game / Load Last Session
2. 확장 선택(기본판 고정 + 체크박스)
3. 고대의 존재 선택(무작위 가능) + 프렐류드 선택
4. 메인 화면: 지역별 섹션에 **장소 버튼** (예: "Arkham" → 아메리카 더미, "City/Wilderness/Sea" → 일반 더미,
   "Research City/Wilderness/Sea", "Other World", 탐험 맨 위 카드 장소 버튼, 특수 조우 버튼 …)
5. 버튼 클릭 → 카드 1장 뽑기 → `<dialog>` 모달에 헤더(`America 3: Arkham`)와 `intro` 표시
6. `choices`의 키마다 버튼(Pass/Fail, "Spend 1 Clue" 등) → 누른 쪽 내용만 이어서 표시 (재귀)
7. 선택지가 없으면 "Continue" → 대화상자 내용을 **히스토리**에 추가

## 카드 데이터 형식 (핵심)

재귀 노드: `EncounterStep = string | string[] | { intro: string | string[], choices?: { [label]: EncounterStep } }`

```js
// 지역 3분할 카드 (일반/조사): 카드에 City/Wilderness/Sea 키
deckData["General Encounter"] = [
  { cardId: 2, expansionId: "Eldritch Horror",
    City:       { intro: "... (<img src=\"images/Influence.webp\">).",
                  choices: { Pass: "...; spawn 1 Clue.", Fail: "Gain a Debt Condition ..." } },
    Wilderness: { intro: "...", choices: { Pass: { intro: "...", choices: { "Gain 1 Clue": "", "Improve Lore": "" } },
                                           Fail: "..." } },
    Sea:        { intro: "... Move 1 space and lose 1 Sanity." } } ];

// 지역 조우 카드: 도시 이름 키
deckData["America"] = [ { cardId: 1, expansionId: "...", "Arkham": {...}, "Buenos Aires": {...}, "San Francisco": {...} } ];

// 복잡한 조우(다른 세계/특수): 카드 자체가 노드
deckData.OtherWorld["Great Hall of Celaeno"] = [ { cardId: 1, expansionId: "...", intro: "...", choices: { Pass: {...}, Fail: {...} } } ];

// 탐험/미스틱 폐허/드림퀘스트: { "<장소>": [cards] }
deckData['Expedition'] = { "The Amazon": [...], "Antarctica": [...], ... };
```

- 선택지 값이 `""`이면 버튼을 누르는 것으로 끝(행동 기록만).
- 기술 아이콘은 텍스트 안에 `<img src="images/<Skill>.webp">` 로 인라인. 수정치는 뒤에 `-1` 등.
- `expansionId`로 선택한 확장만 필터링 (`filterByExpansion`).

### 데이터 규모 (분석 시점, 전 확장 포함)
| 파일 | 카드 수 |
|---|---|
| general_encounter | 48 |
| location_encounter (America/Europe/Asia·Australia + 확장 지역 더미) | 224 |
| *_research_encounters (17개 고대의 존재 + Antarctica) | 고대의 존재당 24 |
| Other World (11개 세계) | 2–14 / 세계 |
| expedition_encounters | 54 |
| special_encounters | 196 |

## 더미 동작 (`deck.js`)
- 생성 시 섞음. `drawCard()` = 맨 위 카드를 꺼내 **즉시 버린 더미에 넣음**. 비면 버린 더미를 섞어 재사용.
- `topCard()`로 맨 위 카드 미리보기(탐험 토큰 위치 표시용).
- `searchForCard()`: 규칙상 "검색"은 더미 **아래부터** → 없으면 버린 더미.
- `putCardOnTop`, `removeCardsFromDrawStack`, `reset` 등.
- 탐험 더미: 맨 위 카드의 장소로 "Start <장소> Expedition Encounter" 버튼을 갱신.

## 우리 프로젝트로 가져올 범위 (1차 목표)
**포함**: 조우 종류/장소 선택 → 카드 뽑기 → 단계별(Pass/Fail·선택지) 진행 → 결과 기록,
더미 섞기/버리기/재사용, 탐험 맨 위 카드 장소 표시, 고대의 존재별 조사 조우 더미.

**제외(1차)**: 확장 전용 시스템(황폐화·재앙, 미스틱 폐허, 드림퀘스트, 모험, 프렐류드, 소문 카드 연동,
Abhoth 특수 처리), 음성 읽기(TTS), 개별 확장 보드(남극/이집트/드림랜드/아프리카).

**설계 고려사항**
- 한국어 UI. 카드 텍스트는 우선 영문 위키 데이터 → 추후 한국어 번역 필드(`ko`) 추가 가능하도록 스키마 설계.
- 데이터에 HTML(`<img>`)이 섞여 있음 → 아이콘은 토큰(예: `{lore}`)으로 정규화하는 편이 렌더링/번역에 유리.
- 1차 대상 확장: 기본판 + <버림받은 지식> (보유 룰북 기준).
