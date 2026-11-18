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
- UI는 한국어. 용어는 한국어판 룰북 표기를 따른다(`glossary.md`).
- 1차 대상: 기본판 + <버림받은 지식>.
- 위키(eldritchhorror.fandom.com)는 현재 세션 네트워크에서 차단됨.

## 구조 (빌드 없음 — `index.html`을 브라우저로 바로 연다)
- `index.html` — 화면 뼈대
- `js/engine.js` — 카드 더미(`Deck`)·단계별 조우(`Encounter`)·게임 상태(`Game`). DOM 비의존, Node 테스트 대상
- `js/app.js` — UI: 더미 버튼 → (장소 선택) → 뽑기 → 성공/실패·선택지 버튼 → 기록
- `data/encounters.js` — 생성된 카드 데이터(영문). 직접 수정 금지
- `tools/import-reference-data.mjs` — 참조 앱의 `js/deckdata_*.js` → `data/encounters.js` 변환 (기본판 + 버림받은 지식만)
- 테스트: `npm test` (모든 카드의 모든 분기 순회 포함)

데이터 노드 형식: `{ text: string[], choices?: [{ label, next: Node|null }] }`, 기술 아이콘은 `{Lore}` `{Influence}` `{Observation}` `{Strength}` `{Will}` 토큰.
더미 종류: `spaces`(카드에 칸별 문단: general, america, europe, asia, research:<AO>) / `complex`(otherWorld, expedition, special:<AO>:<deck>).
