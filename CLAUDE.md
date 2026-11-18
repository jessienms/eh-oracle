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
