# Eldritch Horror 위키 (카드 데이터 출처)

- 진입 페이지: https://eldritchhorror.fandom.com/wiki/Encounters
- 위키 홈: https://eldritch-horror.fandom.com/wiki/Eldritch_Horror_Wiki
- 참조 앱은 이 위키의 페이지들을 HTML로 저장해 파싱한다 (2026-10-31 기준 데이터).

> ⚠️ 2026-11-18 현재 이 클라우드 세션의 네트워크 정책이 `eldritchhorror.fandom.com`을 차단한다.
> 위키를 직접 가져오려면 환경의 허용 호스트에 추가하거나, 브라우저에서 HTML을 저장해 업로드해야 한다.
> 대안: 참조 앱 저장소의 `js/deckdata_*.js`(위키에서 생성됨)를 데이터 소스로 변환해 사용.
> 위키 텍스트 라이선스(fandom 기본은 CC BY-SA)는 접근 가능해지면 확인할 것. 카드 원문은 FFG 저작물.

## 페이지 목록 (참조 앱 파서가 읽는 이름 = URL 경로)

URL: `https://eldritchhorror.fandom.com/wiki/<페이지>`

### 1차 범위 (기본판 + 버림받은 지식)
| 종류 | 페이지 |
|---|---|
| 일반 조우 | `General_Encounter` |
| 지역 조우 (America / Europe / Asia·Australia 및 확장 지역 섹션) | `Location_Encounter` |
| 조사 조우 | `Azathoth_Research_Encounters`, `Cthulhu_Research_Encounters`, `Shub-Niggurath_Research_Encounters`, `Yog-Sothoth_Research_Encounters`, `Yig_Research_Encounters` |
| 다른 세계 (요약만 있음) | `Other_World_Encounters` |
| 다른 세계 (세계별) | `City_of_the_Great_Race`, `Great_Hall_of_Celaeno`, `Lost_Carcosa`, `Plateau_of_Leng`, `The_Abyss`, `The_Dreamlands_(Other_World)`, `The_Future`, `The_Past`, `The_Underworld_(Other_World)`, `Unknown_Kadath_(Other_World)`, `Yuggoth` |
| 탐험 조우 | `Expedition_Encounters` |
| 특수 조우 | `Special_Encounters` |

### 확장 전용 (나중 단계)
`Abhoth_…`, `Antarctica_…`, `Antediluvium_…`, `Atlach-Nacha_…`, `Elder_Things_…`, `Hastur_…`, `Hypnos_…`,
`Ithaqua_…`, `Nephren-Ka_…`, `Nyarlathotep_…`, `Shudde_M'ell_…`(URL은 `%27`), `Syzygy_…` `_Research_Encounters`,
`Devastation`, `Dream-Quest_Encounter`, `Mystic_Ruins_Encounter`.

## 페이지 구조 (참조 앱 파서 기준)
- 본문 `#mw-content-text`, `h2`/`h3` 제목 = 더미 또는 장소.
- 위키 표: 첫 행 헤더, 1열 카드 ID, 2열 확장(세트), 이후 **본문 1열** 또는 **도입/성공/실패 3열**.
- 지역 조우는 장소별 열/섹션으로 나뉨.

## 이미지
참조 앱 `images/`에 위키에서 가져온 `.webp`가 있다: 기술 아이콘(`Lore`, `Influence`, `Observation`, `Strength`, `Will`),
장소(`Arkham.webp` 등), 탐험 장소(`images/expedition/*.webp`), 고대의 존재, 토큰(`Gate_Token`, `Expedition_Token`) 등.
카드 이미지/아이콘을 쓸 때는 출처·라이선스를 확인하고 자체 아이콘(SVG)으로 대체하는 것도 고려.
