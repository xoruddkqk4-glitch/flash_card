# 플래시카드 웹앱

빌드 도구 없이 GitHub Pages로 바로 배포할 수 있는 순수 HTML / CSS / Vanilla JS 플래시카드 웹앱입니다.

## 주요 기능

- **엑셀 복사-붙여넣기 & TXT 입출력**:
  - 엑셀·구글 시트의 2열(`앞면`, `뒷면`) 데이터를 그대로 복사해 붙여넣기 가능
  - 셀 내부 줄바꿈(`Alt+Enter`) 및 긴 문장 지원 (RFC-4180 TSV 파싱 & 무손실 `.txt` 다운로드/업로드)
- **큰 글씨 자동 최적화 & 사용자 크기 조절**:
  - 텍스트 길이와 줄 수에 따라 5단계 글씨 크기를 자동 조정하며, 상단에서 `보통 / 크게 / 아주 크게` 전환 가능
- **핵심 학습 기능**:
  - 단일 대형 카드 뷰, 빠르고 간결한 전환 효과
  - **직교 시각 구분**: 앞면(무지 + `Q` 배지/워터마크)과 뒷면(도트 노트 패턴 + 점선 구분선 + `A` 배지/워터마크)은 **디자인**으로, `알아요`(초록)·`몰라요`(빨강) 학습 상태는 **카드 배경색**과 경량 보조 텍스트로 직관적으로 구분
  - `앞→뒤` / `뒤→앞(역방향)` 원클릭 전환
  - Fisher-Yates 기반 `랜덤 섞기` / `원래 순서` 전환
  - `알아요(↑)` / `몰라요(↓)` 자가 채점(현재 카드 유지 및 같은 키 재입력 시 토글 해제, 마지막 카드에서 `→`로 완료 요약 화면 진입), **틀린 카드만 다시 풀기**
  - 별표 북마크 & 모아보기, 진행률 표시, 브라우저 내장 TTS 음성 읽기(언어 자동 감지)
  - 개별 카드 추가·수정·삭제 및 검색
- **멀티 덱 · 자동 저장 · 온라인 동기화**:
  - 주제별 여러 덱 생성·전환·이름 변경·삭제
  - 카드 데이터, 학습 상태, 진행 위치, 테마(라이트/다크)를 브라우저 `localStorage`에 자동 저장
  - **GitHub Gist 온라인 동기화 (`☁`)**: 다른 PC·스마트폰에서도 카드 덱·학습 진도·현재 카드 위치/셔플 세션까지 동일하게 불러오고 저장 (`?gist=<ID>` 읽기 전용 공유 링크 및 양방향 `FC1:...` 연결 코드 지원, 선택형 2.5초 자동 저장 토글 포함)

## 키보드 단축키 (PC) & 제스처 (모바일)

| 동작 | PC 단축키 | 모바일 제스처 |
|---|---|---|
| 카드 뒤집기 | `Space` / `Enter` | 카드 탭 |
| 이전 / 다음 카드 (마지막에서 완료) | `←` / `→` | 우 / 좌 스와이프 |
| 알아요 / 몰라요 체크·해제 (이동 안 함) | `↑` (`O`) / `↓` (`X`) | 하단 버튼 터치 |
| 북마크 토글 | `B` | 상단 `☆` 버튼 |
| 음성 읽기 (TTS) | `V` | 상단 `🔊` 버튼 |
| 앞↔뒤 전환 | `R` | 상단 `앞→뒤` 버튼 |
| 랜덤 섞기 | `S` | 상단 `랜덤 섞기` 버튼 |
| 단축키 도움말 | `?` | 상단 `?` 버튼 |

## GitHub Pages 배포 방법

1. 이 프로젝트 파일들을 GitHub 저장소에 푸시합니다.
2. GitHub 저장소의 **Settings → Pages** 메뉴로 이동합니다.
3. **Build and deployment**의 Source를 `Deploy from a branch`로 선택하고, Branch를 `main` (폴더 `/ (root)`)으로 저장합니다.
4. 잠시 후 발급되는 `https://<사용자명>.github.io/<저장소명>/` 주소로 바로 접속할 수 있습니다.

---

## [2026-12-01 23:42] 업데이트 이력 (Commit ID: 6cc9324)
- **수정 내용**: GitHub Pages 배포용 순수 정적 플래시카드 웹앱 초기 구현 (`index.html`, `css/style.css`, `js/parser.js`, `js/storage.js`, `js/tts.js`, `js/app.js`, `README.md`, `.gitignore`) — 엑셀 2열 복사-붙여넣기(셀 내 줄바꿈 지원), 무손실 `.txt` 다운로드/업로드, 멀티 덱 및 `localStorage` 자동 저장, 랜덤 셔플, 앞↔뒤 전환, 알아요/몰라요 채점 및 오답 집중 복습, 북마크, TTS 음성 읽기, 큰 글씨 5단계 자동 최적화 + 사용자 크기 조절, 반응형 PC 단축키 및 모바일 스와이프 구현
- **검증 결과**: `node --check` 4개 JS 모듈 구문 검사 통과, Node CLI 단위 테스트(엑셀 줄바꿈·따옴표 파싱, `.txt` 왕복 직렬화, `Storage` 셔플/라운드 통계, 97개 DOM ID 매칭) 전체 통과

## [2026-12-02 00:00] 업데이트 이력 (Commit ID: 1439571)
- **수정 내용**: 알아요/몰라요 단축키를 `1`/`2`에서 `↑`/`↓` 화살표로 변경(`js/app.js`, `index.html`, `README.md`) 및 Impeccable 25대 전수 검증 리파인 반영(`css/style.css`, `index.html`, `js/app.js`, `PRODUCT.md`, `DESIGN.md`) — WCAG AA 4.5:1+ 명도 대비 상향, `.flashcard` 상단 굵은 테두리 제거, 3단계 곡률(`8/12/16px`) 통일, 모바일 `44px` 최소 터치 타깃 보장, 인앱 확인 모달(`#confirm-modal`) 및 모달 포커스 트랩/복귀 적용
- **검증 결과**: `impeccable.cmd detect --no-advisory .` **11건 → 0건** 해소, `impeccable.cmd doctor` `No drift found`, `node --check` 4개 JS 파일 및 101개 DOM ID 매칭 전체 통과

## [2026-12-02 09:07] 업데이트 이력 (Commit ID: 93d2598)
- **수정 내용**: 채점 시 현재 카드 유지·토글 해제 및 마지막 카드 완료 진입 분리(`js/app.js`, `index.html`), 2축 시각 구분 체계 도입(앞/뒷면 무지 vs 도트 노트 패턴·점선 헤더·내부 프레임·`Q`/`A` 배지/워터마크·플립 모션 × 앞/뒷면 전체 `알아요`/`몰라요` 상태 배경색 및 경량 보조 텍스트, `css/style.css`, `DESIGN.md`), GitHub Gist 양방향 온라인 동기화 및 `?gist=` 읽기 전용 공유 링크·`FC1:` 연결 코드·세션 포함 병합 구현(`js/sync.js`, `js/storage.js`, `index.html`, `css/style.css`, `js/app.js`, `README.md`)
- **검증 결과**: `node --check` 5개 JS 모듈 구문 오류 0건, Node CLI 단위 테스트(130개 DOM ID 매칭, `Storage.sanitizeDeck` 세션 보존, `Sync` URL/연결코드/페이로드/`merge`·`append`·`replace` 병합) 전체 통과, `impeccable.cmd detect --no-advisory .` 안티패턴 0건, `impeccable.cmd doctor` `No drift found`

## [2026-12-02 10:05] 업데이트 이력 (Commit ID: 47cd318)
- **수정 내용**: 모바일 화면 최적화(`index.html`, `css/style.css`, `js/app.js`) — 하단 채점·이동 버튼 세로 꺾임 수정(`.control-judge` `flex: 0 0 100%` + 3열 그리드 및 `white-space: nowrap`, 터치 기기 키캡 숨김), 상단바 2단 정렬(`.topbar-controls`/`.topbar-icons` 그룹화 + safe-area 여백), 학습 툴바 3열/2열 균등 그리드·카드 높이/워터마크 및 모달/관리 뷰/토스트 여백 조정, 터치 기기 전용 카드 하단 힌트 문구 분기(`isTouchDevice()`)
- **검증 결과**: `node --check js/app.js` 통과, 130개 DOM ID 100% 매칭 확인, `impeccable.cmd detect --no-advisory .` 안티패턴 0건, `impeccable.cmd doctor` `No drift found`
