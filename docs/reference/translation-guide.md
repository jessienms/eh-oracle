# 카드 텍스트 번역 가이드 (영문 → 한국어판 스타일)

조우 카드 영문 텍스트를 **코리아보드게임즈 한국어판 카드처럼** 옮기기 위한 규칙. 비공식 번역이다.
용어 근거: 한국어판 룰북·참조 안내서(`rulebooks/text/*.txt`). ✔ = 룰북에서 확인, 나머지는 제안 표기(일관되게 사용).

## 1. 문체 — 한국어판 실물 카드 예시

룰북 12쪽에 실린 '셀리노의 위대한 전당' 카드(우리 데이터 Other World #1)의 실제 한국어판 문구:

| 영문 | 한국어판 |
|---|---|
| You are stunned to see a familiar face reading through tomes of dark sorcery. You try to catch a glimpse of what he's reading without alerting him to your presence ({Observation}-1). | 당신은 흑마법서를 읽고 있는 낯익은 얼굴을 발견하고는 소스라치게 놀랐습니다. 그의 주의를 끌지 않으려 신경쓰면서 그가 무엇을 찾고 있는지 몰래 곁눈질로 살펴봅니다({Observation}-1). |
| You learn what he's been reading and realize that he has opened a portal between worlds; close this Gate. Afterward, you examine the book that he was reading ({Lore}). | 그가 무슨 내용을 읽고 있는지를 알아냈습니다. 이윽고 그가 다른 세계와 이어지는 문을 여는데 성공했음을 깨닫습니다. 이 차원문을 닫습니다. 그런 다음 그가 읽던 책을 조사합니다({Lore}). |
| Gain 1 Clue or 1 Spell. | 단서 토큰 1개 또는 마법 카드 1장을 얻습니다. |
| You've never encountered such horrors before; lose 2 Sanity. | 지금껏 마주친 적 없는 무시무시한 공포에 직면합니다. 정신력 2를 잃습니다. |
| He spots you and unleashes a torrent of arcane energy that tears at your mind. Lose 3 Sanity unless you spend 1 Clue. | 그가 당신을 알아채고는 정신을 찢어발기는 기이한 에너지를 빗발치듯 쏘아댑니다. 단서 토큰 1개를 소비하지 않으면 정신력 3을 잃습니다. |

규칙:
- **합니다체**(…습니다/…합니다). 주어 "you"는 필요할 때만 "당신"으로, 대개 생략.
- 서술 문장은 자연스러운 한국어 소설체로 의역해도 된다. **게임 효과 문장은 정확히**(수치·대상·조건 누락 금지).
- 영문의 세미콜론(`;`) 뒤 효과는 한국어판처럼 **새 문장**으로 끊는다: "…직면합니다. 정신력 2를 잃습니다."
- 기술 토큰 `{Lore}` `{Influence}` `{Observation}` `{Strength}` `{Will}` 과 수정치(`-1`, `+1`)는 **그대로** 두고, 괄호도 유지: `…살펴봅니다({Observation}-1).`
- 수량: "1 Clue" → "단서 토큰 1개", "1 Spell" → "마법 카드 1장", "lose 2 Sanity" → "정신력 2를 잃습니다", "gain 1 Health" → "체력 1을 회복합니다"(Health/Sanity를 gain = 회복).
- 카드 이름(고유 자산·유물·마법·상태 이름 등)은 작은따옴표로: "Gain the Professor Armitage Unique Asset" → "'아미티지 교수' 고유 자산 카드를 얻습니다."
- "If you pass/fail" → "성공하면 / 실패하면". "If you do" → "그렇게 하면". "Then" → "그런 다음".
- "unless you…" → "…하지 않으면"(한국어판 표현).

## 2. 선택지(버튼) 라벨

선택지 id는 `l0001`처럼 `l`로 시작한다. 버튼에 들어가므로 **짧은 명사형/동사 원형**으로:
- "Spend 1 Clue" → "단서 토큰 1개 소비"
- "Do not spend 1 Clue" → "단서 토큰을 소비하지 않음"
- "Defeated it" / "Did not defeat it" → "괴물을 쓰러뜨림" / "괴물을 쓰러뜨리지 못함"
- "Resolved the combat" → "전투를 마침"
- "Passed the {Will} test" → "{Will} 테스트 성공"
- "Gain 1 Clue" → "단서 토큰 1개 얻기", "Improve {Lore}" → "{Lore} 향상"

## 3. 용어집

### 자원·수치
| English | 한국어 | |
|---|---|---|
| Clue | 단서 (토큰) | ✔ |
| Health / Sanity | 체력 / 정신력 | ✔ |
| Doom (advance / retreat) | 파멸 토큰 (전진시킵니다 / 후퇴시킵니다) | ✔ |
| Omen | 징조 (토큰) | ✔ |
| Gate (close this Gate) | 차원문 (이 차원문을 닫습니다) | ✔ |
| Monster / Epic Monster / Cultist | 괴물 / 신화적 괴물 / 추종자 | ✔ |
| Eldritch token | 엘드리치 토큰 | ✔ |
| Mystery token | 미스터리 토큰 | ✔ |
| Ship Ticket / Train Ticket | 배 티켓 / 기차 티켓 | ✔ |
| Focus | 집중 (토큰) | |
| Improvement token / improve (skill) | 향상 토큰 / (기술을) 향상시킵니다 | ✔ |
| skill | 기술 | ✔ |
| test | 테스트 | ✔ |
| reroll | 다시 굴리다 | ✔ |
| spend | 소비하다 | ✔ |
| spawn (a Clue / Gate / Monster) | (단서 토큰 / 차원문 / 괴물이) 출현합니다 | ✔ |
| Reckoning (@) | 응보 | ✔ |
| Lead Investigator | 대표 조사자 | ✔ |
| Active Expedition | 활성화된 탐험 토큰 | ✔ |
| Mythos (card) | 신화 (카드) | ✔ |
| Rumor | 소문 | ✔ |
| Mystery / Active Mystery | 미스터리 / 활성화된 미스터리 | ✔ |
| Ancient One | 고대의 존재 | ✔ |
| Prelude / Adventure | 프렐류드 / 모험 | |
| defeated / devoured | 쓰러집니다 / 집어삼켜집니다 | ✔ |
| become Delayed | 지체됩니다 | ✔ |
| ambush(es) | 습격합니다 | ✔ |
| random space | 무작위 칸 | ✔ |
| City / Wilderness / Sea space | 도시 / 황무지 / 바다 칸 | ✔ |
| Other World | 다른 세계 | ✔ |
| encounter | 조우 | ✔ |
| Research Encounter / Special Encounter / Expedition Encounter | 조사 조우 / 특수 조우 / 탐험 조우 | ✔ |
| reserve (Asset reserve) | (자산 카드) 보관소 | ✔ |
| deck / discard pile | 카드 더미 / 버린 카드 더미 | ✔ |
| Local Action / Action | 지역 행동 / 행동 | ✔ |
| Rest / Trade / Travel / Prepare for Travel / Acquire Assets / Component Action | 휴식 / 교환 / 이동 / 이동 준비 / 자산 획득 / 내용물 행동 | ✔ |

### 카드 종류·특성
| English | 한국어 | |
|---|---|---|
| Asset / Artifact / Spell / Condition | 자산 / 유물 / 마법 / 상태 (카드) | ✔ |
| Unique Asset | 고유 자산 | |
| Item / Weapon / Magical | 물품 / 무기 / 마력 | ✔ |
| Ally / Service / Tome / Trinket / Task | 동료 / 서비스 / 서적 / 장신구 / 과제 | |
| Incantation / Ritual / Glamour | 주문 / 의식 / 환영 | ✔(주문·의식) |
| Madness / Injury / Illness / Talent / Deal / Pact / Bane / Boon / Common / Special | 정신이상 / 부상 / 질병 / 재능 / 거래 / 계약 / 해악 / 은혜 / 일반 / 특수 | ✔(정신이상·부상·거래·일반) |

### 상태(Condition) 이름
| English | 한국어 | |
|---|---|---|
| Detained / Debt / Blessed / Cursed / Dark Pact / Poisoned | 구금 / 부채 / 축복 / 저주 / 어둠의 계약 / 중독 | ✔ |
| Lost in Time and Space | 시간과 공간에서 실종 | ✔ |
| Amnesia / Paranoia / Hallucinations / Back Injury / Leg Injury / Internal Injury | 기억상실 / 편집증 / 환각 / 허리 부상 / 다리 부상 / 내상 | |
| Agreement / Corruption / Dark Young / Hunted / Deadly Obsession | 합의 / 타락 / 어둠의 어린 것 / 추적당함 / 치명적 집착 | |

### 고대의 존재 / 장소 (본문에 등장 시)
아자토스 Azathoth ✔, 크툴루 Cthulhu ✔, 슈브-니구라스 Shub-Niggurath ✔, 요그-소토스 Yog-Sothoth, 이그 Yig ✔, 옛것 Elder Things ✔, 이타콰 Ithaqua, 시지지 Syzygy, 아보스 Abhoth, 네프렌-카 Nephren-Ka, 하스투르 Hastur, 아틀락-나차 Atlach-Nacha, 히프노스 Hypnos, 슈드-뮤엘 Shudde M'ell, 앤티딜루비움 Antediluvium, 니알라토텝 Nyarlathotep.
아컴, 부에노스아이레스, 샌프란시스코, 이스탄불, 런던, 로마, 상하이, 시드니, 도쿄, 아마존, 피라미드, 아프리카 심장부, 히말라야 산맥, 퉁구스카, 남극 ✔ / 셀리노의 위대한 전당 ✔, 이스의 위대한 종족 ✔(Great Race of Yith), 르뤼에 R'lyeh, 카르코사 Carcosa, 렝 고원 Plateau of Leng, 유고스 Yuggoth, 카다스 Kadath, 드림랜드 Dreamlands, 미스카토닉 대학교 Miskatonic University.
인물 이름은 음역(예: Professor Armitage → 아미티지 교수, Silas Marsh → 사일러스 마쉬 ✔).

## 4. 번역 후 통일한 표기 (tools/i18n-normalize.mjs)

9개 조각을 나눠 번역한 뒤 서로 다른 표기를 하나로 맞췄다. 새 번역도 이 표기를 따른다.

| English | 한국어 | |
|---|---|---|
| Plumb the Void / Healing Words | 공허 파헤치기 / 치유의 언령 | ✔ 룰시트 |
| King in Yellow | 황색의 왕 | ✔ 룰북 |
| impair (skill) | (기술을) 약화시킵니다 | |
| Relic | 성물 | |
| Blight / Haunted / Despair / Pursuit / Hypothermia / Hunger / Funding / Wanted / Promise of Power | 마름병 / 귀신 들림 / 절망 / 추격 / 저체온증 / 굶주림 / 자금 지원 / 수배 / 힘의 약속 | |
| Character Unique Asset / Old Journal / Provisions / Resource | 인물 고유 자산 / 낡은 일지 / 보급품 / 자원 토큰 | |
| Deep One / Proto-Shoggoth / Yithian / Nightgaunt / Mi-go | 심해인 / 원시 쇼고스 / 이스인 / 나이트건트 / 미-고 | |
| Elixir / Silver Key / Eltdown Shards / Dhol Chants / Shining Trapezohedron | 영약 / 은 열쇠 / 엘트다운 도편 / 돌 찬가 / 빛나는 트라페조헤드론 | |
| Silver Twilight Lodge / Order of the Death's Head / Dark Pharaoh / Lurker at the Threshold / Unspeakable One | 은빛 황혼 결사단 / 죽음의 머리 기사단 / 어둠의 파라오 / 문턱에 숨어 있는 자 / 형언할 수 없는 자 | |

기술 토큰 뒤 조사는 화면 표기(지식·영향력·관찰력·힘 = 받침 있음, 의지 = 받침 없음)에 맞춘다: `{Lore}을`, `{Will}를`. normalize 스크립트가 자동 교정한다.
