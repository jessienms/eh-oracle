# 용어집 (한국어판 ↔ 영문판 / 참조 앱 데이터 키)

카드 데이터는 위키(영문)에서 오므로, 앱 UI(한국어)와 데이터 키(영문)를 연결할 때 이 표를 쓴다.
"✔" = 첨부한 한국어판 룰북에서 표기 확인. "?" = 룰북에 없어 한국어판 카드 표기 확인 필요.

## 조우 / 카드 더미

| 한국어 | English | 참조 앱 `deckData` 키 | |
|---|---|---|---|
| 일반 조우 | General Encounter | `"General Encounter"` (`City`/`Wilderness`/`Sea`) | ✔ |
| 아메리카 조우 | America Encounter | `"America"` | ✔ |
| 유럽 조우 | Europe Encounter | `"Europe"` | ✔ |
| 아시아/호주 조우 | Asia/Australia Encounter | `"Asia/Australia"` | ✔ |
| 조사 조우 | Research Encounter | `Research["<Ancient One>"]` | ✔ |
| 다른 세계 조우 | Other World Encounter | `OtherWorld["<world>"]` | ✔ |
| 탐험 조우 | Expedition Encounter | `"Expedition"` (장소별) | ✔ |
| 특수 조우 | Special Encounter | `Special["<Ancient One>"]["<deck>"]` | ✔ |
| 복잡한 조우 | Complex Encounter | – | ✔ |
| 전투 조우 | Combat Encounter | – | ✔ |
| 지역 조우 | Location Encounter | – | ✔ |
| 쓰러진 조사자 조우 (부상/정신이상) | Defeated Investigator (Injury/Madness) | – (참조 앱 미지원) | ✔ |
| 초기 효과 / 성공 효과 / 실패 효과 | Initial / Pass / Fail effect | `intro` / `choices.Pass` / `choices.Fail` | ✔ |
| 도시 / 황무지 / 바다 | City / Wilderness / Sea | `City` / `Wilderness` / `Sea` | ✔ |

## 기술

| 한국어 | English | PDF 글리프 |
|---|---|---|
| 지식 | Lore | `[` |
| 영향력 | Influence | `]` |
| 관찰력 | Observation | `\|` |
| 힘 | Strength | `}` |
| 의지 | Will | `{` |

## 게임판 이름 붙은 칸

| 한국어 | English | 구분 | 지역 조우 더미 |
|---|---|---|---|
| 아컴 | Arkham | 도시 | 아메리카 |
| 부에노스아이레스 | Buenos Aires | 도시 | 아메리카 |
| 샌프란시스코 | San Francisco | 도시 | 아메리카 |
| 이스탄불 | Istanbul | 도시 | 유럽 |
| 런던 | London | 도시 | 유럽 |
| 로마 | Rome | 도시 | 유럽 |
| 상하이 | Shanghai | 도시 | 아시아/호주 |
| 시드니 (호주, 시드니) | Sydney | 도시 | 아시아/호주 |
| 도쿄 (일본, 도쿄) | Tokyo | 도시 | 아시아/호주 |
| 아마존 | The Amazon | 황무지(탐험 장소) | – |
| 피라미드 | The Pyramids | 황무지(탐험 장소) | – |
| 아프리카 심장부 | The Heart of Africa | 황무지(탐험 장소) | – |
| 히말라야 산맥 | The Himalayas | 황무지(탐험 장소) | – |
| 퉁구스카 | Tunguska | 황무지(탐험 장소) | – |
| 남극 | Antarctica | 황무지(탐험 장소) | – |

기본판 탐험 조우 장소 6곳 = 아마존, 피라미드, 아프리카 심장부, 히말라야 산맥, 퉁구스카, 남극 (뒷면 6종).

## 고대의 존재 (기본판 + 버림받은 지식)

| 한국어 | English | |
|---|---|---|
| 아자토스 | Azathoth | ✔ |
| 크툴루 | Cthulhu | ✔ |
| 슈브 니구라스 | Shub-Niggurath | ✔(앞부분) |
| 요그 소토스 | Yog-Sothoth | ? |
| 이그 | Yig | ✔ (버림받은 지식) |

## 다른 세계 (기본판 + 버림받은 지식)

| 한국어 | English (참조 앱 키) | |
|---|---|---|
| 셀리노의 위대한 전당 | Great Hall of Celaeno | ✔ |
| 위대한 종족의 도시 | City of the Great Race | ? |
| 카르코사 | Lost Carcosa | ? |
| 렝 고원 | Plateau of Leng | ? |
| 심연 | The Abyss | ? |
| 꿈의 땅 | The Dreamlands | ? |
| 미래 | The Future | ? |
| 과거 | The Past | ? |
| 지하 세계 | The Underworld | ? |
| 유고스 | Yuggoth | ? |

## 상태 카드 (조우 결과에 자주 등장)

| 한국어 | English | |
|---|---|---|
| 구금 | Detained | ✔ |
| 부채 | Debt | ✔ |
| 축복 | Blessed | ✔ |
| 저주 | Cursed | ? |
| 기억상실 | Amnesia | ? |
| 중독 | Poisoned | ✔ |
| 어둠의 계약 | Dark Pact | ✔ |
| 시간과 공간에서 실종 | Lost in Time and Space | ✔ (버림받은 지식) |
| 지체 | Delayed (상태 카드 아님, 말 눕히기) | ✔ |

## 기타 효과 용어

| 한국어 | English |
|---|---|
| 단서 토큰 | Clue |
| 단서 출현 | Spawn a Clue |
| 차원문을 닫습니다 | Close this Gate |
| 향상 | Improve (skill) |
| 체력 / 정신력 | Health / Sanity |
| 자산 / 유물 / 마법 | Asset / Artifact / Spell |
| 파멸 토큰 전진/후퇴 | Advance / Retreat Doom |
| 징조 | Omen |
| 습격 | Ambush |
| 대표 조사자 | Lead Investigator |
| 신화적 괴물 | Epic Monster |
| 소문 | Rumor |
| 응보 | Reckoning |

## 확장 (앱 설정 화면 표기)

| 한국어 | English | |
|---|---|---|
| 기본판 | Eldritch Horror | ✔ |
| 버림받은 지식 | Forsaken Lore | ✔ |
| 광기의 산맥 | Mountains of Madness | ? |
| 낯선 잔해 | Strange Remnants | ? |
| 피라미드 아래에서 | Under the Pyramids | ? |
| 카르코사의 징조 | Signs of Carcosa | ? |
| 드림랜드 | The Dreamlands | ? |
| 폐허가 된 도시 | Cities in Ruin | ? |
| 니알라토텝의 가면 | Masks of Nyarlathotep | ? |

"?" 표기는 `tools/import-reference-data.mjs`의 `EXPANSIONS[].ko`에 임시로 넣은 이름. 한국어판 정식 제목 확인 후 수정.
