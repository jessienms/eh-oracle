# 참고자료 (Reference)

엘드리치 호러 조우 오라클 앱 개발용 참고자료 모음. 새 자료는 여기에 추가하고 아래 표를 갱신한다.

| 파일 | 내용 | 언제 보나 |
|---|---|---|
| [encounter-rules.md](encounter-rules.md) | 조우 규칙 요약 (조우 종류→더미, 복잡한 조우, 텍스트 표기, 카드 구성) | 기능·흐름 설계 시 |
| [glossary.md](glossary.md) | 한국어판 ↔ 영문 ↔ 데이터 키 용어집 | UI 문구, 데이터 매핑 |
| [reference-app-analysis.md](reference-app-analysis.md) | 참조 앱(bobmazanec/eldritch-horror-encounter-helper) 구조·데이터 형식·범위 | 구현 설계 |
| [translation-guide.md](translation-guide.md) | 카드 텍스트 한국어 번역 문체·용어 (룰북 근거 + 통일 표기) | 번역 추가·수정 |
| [wiki-sources.md](wiki-sources.md) | 위키 카드 데이터 페이지 목록·구조 | 카드 데이터 수집 |
| `rulebooks/*.pdf` | 한국어판 원본 PDF | 원문 확인 |
| `rulebooks/text/*.txt` | PDF 추출 텍스트 (`grep`용, 레이아웃 깨짐 있음) | 규칙 빠른 검색 |

## 원본 PDF
| 파일 | 원본 | 쪽수 |
|---|---|---|
| `rulebooks/EH01_Rulebook_KR.pdf` | 엘드리치 호러 기본판 룰북(한국어판) | 16 |
| `rulebooks/EH01_Reference-Guide_KR.pdf` | 기본판 참조 안내서(한국어판, 210112) — 용어별 상세 규칙·FAQ | 16 |
| `rulebooks/EH02_Forsaken-Lore_Rulesheet_KR.pdf` | <버림받은 지식> 확장 룰시트(한국어판) | 2 |
| `rulebooks/EH_Round-Reference-Sheet_KR_A4.pdf` | 라운드 진행 참조표(A4, 사용자 제공 요약표 — 행동/조우/신화 단계, 전투 조우, 하우스 룰 포함) | 1 |

텍스트 검색 예: `grep -n "탐험 조우" docs/reference/rulebooks/text/*.txt`
공식 아이콘: 룰북 PDF에 `EldritchHorrorIcons` 글꼴이 들어 있다 → `tools/extract-icons.py`로 `js/skill-icons.js` 생성.
PDF 텍스트에서 기술 아이콘은 `[`지식 `]`영향력 `|`관찰력 `}`힘 `{`의지 `@`결산 으로 나온다.

## 저작권
룰북·카드 텍스트·이미지는 Fantasy Flight Games / 코리아보드게임즈 저작물이다. 이 저장소는 비공개(private)로 유지하고,
공개 배포 시에는 PDF와 카드 원문 포함 여부를 다시 검토한다.
