# 플래시카드 웹앱

빌드 도구 없이 GitHub Pages로 바로 배포할 수 있는 순수 HTML / CSS / Vanilla JS 플래시카드 웹앱입니다.

## 주요 기능

- **N면(2~10면) 엑셀 복사-붙여넣기 & TXT 입출력**:
  - 엑셀·구글 시트의 `2열`~`10열` 데이터를 그대로 복사해 붙여넣기 가능 (`새 덱 만들기` 프리셋·인라인 N열 선택기·열 수 자동 감지 배너 및 `엑셀 N열 복사-붙여넣기` 안내 문구 실시간 연동)
  - 면별 이름 자유 설정 및 셀 내부 줄바꿈(`Alt+Enter`)·긴 문장 지원 (RFC-4180 N열 TSV 파싱 & 무손실 `.txt` 다운로드/업로드)
- **영단어 4면 프리셋 & 굴절형 인식 빈칸(Cloze) 학습**:
  - 1면 `단어`, 2면 `의미`, 3면 `예문`, 4면 `예문 해석` 프리셋 기본 제공 (3면 예문 속 1면 단어 빈칸 자동 활성화)
  - 영어 규칙 굴절(`-s/-es/-ies/-ves`, `-ed/-d/-ied`/자음 중복, `-ing`/`-ie→-ying`, `-er/-est`), 불규칙 동사·명사·형용사, 구동사/숙어(`take off` → `took off` 등) 및 한국어 보조 매칭 지원
  - 3면 진입 시 `( )` 빈칸으로 숨기고 **1회 클릭/`Space`** 시 같은 면에서 원문 대소문자를 보존해 단어 공개, **다시 1회 클릭/`Space`** 시 다음 면으로 이동 (빈칸 미공개 시 TTS 스포일러 방지)
  - **예문 면 청크 단위 직독직해(인터리니어·루비 정렬형)**: 주절 주어(S)·동사(V)는 무조건 각각 분리하고 나머지는 문장성분 단위로 끊어 상단 영어 청크 바로 아래에 한국어 직독직해 청크를 수직 정렬(영어 빈칸이 속한 한국어 청크도 함께 `( )` 빈칸 처리·동시 공개), 카드 학습·프리젠테이션 **`직독직해` 토글 스위치**(`state.settings.showChunkGloss`), 엑셀 `/` 자동 파싱·카드 편집 청크 편집기·`✂ 직독직해 일괄 생성` 모달 지원 (암기 4종 활동 중 직독직해 완전 비노출)
- **4종 능동 학습 모드 (`뜻 고르기` · `빈칸 쓰기` · `짝 맞추기` · `테스트`)**:
  - 학습 툴바 중앙에서 문항 수(`5`/`10`/`15`/`20`/`30`/`전체`)를 선택해 `뜻 고르기`(출제면·보기면 자유 선택), `빈칸 쓰기`(3면 예문 **첫 철자 힌트 없음 · 단어 길이 무관 단일 고정 밑줄 `( ______ )`** + 동일 품사·동일 굴절형 4지 선다 객관식 + 소규모 덱 기본 어휘 보충), `짝 맞추기`(5×4 배열 20장=10쌍 고정 보드·목표 쌍 `5`/`10`/`15`/`20`/`30`/`전체` 선택·10쌍 초과 시 타이머 유지 연속 판 진행·0.1초 스톱워치·`+1.0초` 오답 페널티·전체 세트 통합 Record History(사용자 이름 입력·세트명/일시 자동 기록·쌍당 속도 비교·필터/정렬/검색 모달 및 GitHub Gist 동기화)), `테스트`(객관식 `뜻 고르기` + **주관식 직접 입력 `빈칸 쓰기`** 혼합 랜덤 출제 — 첫 철자 1개와 단일 고정 밑줄 1개 `( r______ )`로 철자 수·구동사 여부 비노출, 대소문자/공백/아포스트로피 정규화 채점 및 **오답 단어 자동 북마크 저장**) 실행 가능하며, `테스트` 우측에 `← 카드 학습으로`·`↺ 다시 시작`(짝 맞추기 전용) 버튼 배치
  - 숫자 키(`1`~`4`)·숫자 키패드(`Numpad1`~`Numpad4`), 주관식 제출 `Enter`, 발음 다시 듣기 `V`, 다음 문제·재시작 `Enter`/`Space`만으로 마우스 없이 풀이 완결
  - **전 모드 자동 발음(TTS) 토글 & 다시 듣기**: 공통 `자동 발음` 토글(`state.settings.quiz.autoTts`, 기본 `true`) 및 다시 듣기 버튼(`V`) 제공 — `뜻 고르기`(및 `테스트` 내 뜻 고르기)는 출제 시 문제 자동 발음, `빈칸 쓰기`(및 `테스트` 내 주관식 빈칸 쓰기)는 **정답 시** 완성 예문 자동 발음 후 `350ms` 뒤 자동 이동(오답 시 무음·수동 이동 유지, 응답 전 재생 차단), `짝 맞추기`는 정답 매칭 시 A면 비차단 자동 발음 및 선택 타일/최근 매칭 단어 다시 듣기 지원
  - **활동별 통과 기준 & 사이드바 1×4 신호등**: **`🎯 통과 기준`** 설정 모달(`#pass-criteria-modal`)에서 전체 기본 기준(`state.settings.passCriteria`: 뜻·빈칸·테스트 정답률 `80%`, 짝 맞추기 총 시간 `30초` 또는 쌍당 시간 `초/쌍`)과 세트별 우선 기준(`deck.passCriteria`, 적용 덱에 `개별` 배지 표시)을 설정하며, 좌측 사이드바 각 덱 및 분할 세트 행에 1×4 신호등(`뜻`·`빈`·`짝`·`테` — 초록 통과 / 노랑 미참여 / 빨강 탈락, 마우스 오버 상세 툴팁) 표시 및 기준 변경 시 즉시 재판정·분할 세트 상위 집계·GitHub Gist 양방향 동기화 지원
- **단어 세트 나누기 (`전체` / `10`~`50개씩` / `직접 입력 n개씩`)**:
  - 많은 단어를 한 번에 외우기 부담스러울 때 학습 툴바에서 세트당 단어 수(프리셋 `10`/`15`/`20`/`30`/`50개씩` 또는 임의 정수 `1`~`1000` 직접 입력)와 세트 번호를 선택해 분할 학습 가능
  - 선택된 세트 안의 단어들로 일반 카드 학습과 4종 능동 학습 모드가 모두 연동 진행되며(객관식 오답 보기는 전체 덱에서 확보), `deck.session.setSize`·`deck.session.setIndex`로 `localStorage` 및 GitHub Gist에 자동 영속화
  - 쪼개진 세트가 **2개 이상**(`totalSets >= 2`)이면 좌측 사이드바 덱 하위에 접이식 `├─`/`└─` **세트 트리**(`deck.setsCollapsed` 영속화)가 표시되어 세트별 범위 표시 및 클릭 즉시 전환이 가능하며 상단 세트 드롭다운과 양방향 동기화됨
- **큰 글씨 자동 최적화 & 꽉 찬 대형 카드 뷰**:
  - 학습 화면 최대 너비를 1.5배(`1350px`)로 확대하고 카드 높이 상한을 해제해 뷰포트 가용 영역을 꽉 채우며, 텍스트 길이와 줄 수에 따라 5단계 글씨 크기를 자동 조정(`보통 / 크게 / 아주 크게` 배율 연동)
  - PC(`901px` 이상)에서 좌측 덱 패널을 가로 아코디언 방식으로 접고 펼칠 수 있어(토글 버튼 및 단축키 `[`), 접힘 시 오른쪽 학습·관리 패널을 전체 너비(`max-width: none`)로 확장 (`localStorage` 자동 저장, 모바일 드로어 유지)
- **전체화면 프리젠테이션 모드 (`▶ 프리젠테이션` / `P`)**:
  - 현재 필터(`전체`/`오답만`/`북마크`)·순서(정순/셔플)·방향(`앞→뒤`/`뒤→앞`)을 이어받아 카드 순서대로 앞면→뒷면을 전체화면으로 자동 또는 수동 재생
  - 앞면·뒷면 표시 시간 분리 설정(`0.5초` 단위 + 빠른 프리셋), 자동 전환 끄기(수동 넘김), 처음부터/현재 카드부터 시작, 자동 음성 읽기(TTS, 설정 시간 우선 전환), 무한 반복 옵션 및 `localStorage` 설정 자동 저장
  - 상단 진행률·카운트다운 바 및 하단 조작 컨트롤(이전·일시정지/재생·다음·자동/수동 전환·종료) 상시 표시, 깔끔한 중립 슬라이드 카드 + 북마크/수동 TTS 지원
- **카드 앞·뒷면 인쇄 & PDF 저장 (`🖨`)**:
  - 상단 헤더 인쇄 아이콘(`🖨`)에서 브라우저 네이티브 인쇄/PDF 저장(`@page` A4 세로 및 `연습용(빈칸8개)` A4 가로 자동 전환, 다크 모드에서도 흰 배경·검정 글씨 강제)을 지원
  - **4가지 출력 방식**: 양면 플래시카드(홀수쪽 앞면 · 짝수쪽 뒷면, 긴 변/짧은 변 넘김 자동 미러링 및 마지막 페이지 빈 슬롯 패딩; 3면 이상 덱은 앞면 1면 / 뒷면 2~N면 라벨 스택), 접이식 카드(2열 세로 접기 / 4열 가로 접기), 단어장/학습지(2면 1단·2단 표 / 3면 이상 N열 표), 연습용(빈칸8개)(A4 가로 용지, `{덱 이름} (쪽)` 좌측 상단 제목, 첫 칸 N면 자유 선택·텍스트 1행 고정 및 동적 글자 크기 자동 축소 + 필기용 빈칸 8개 9열 균등 표, 페이지당 단어 수 1~30 직접 입력·프리셋, 마지막 페이지 빈 행 패딩)
  - 대상 필터(`전체`/`오답만`/`북마크만`/`미체크만`/`알아요만`), 열 수(`2열`/`4열`)·페이지당 카드 수 직사각형 자동 매핑, 재단선·접는선 및 카드 번호·Q/A 배지 토글, 실시간 A4 미니 미리보기 및 `localStorage` 설정 자동 저장
- **핵심 학습 기능**:
  - 단일 대형 카드 뷰, 빠르고 간결한 전환 효과
  - **직교 시각 구분**: 모든 면(1면~N면)이 동일한 깔끔한 무지 배경으로 통일되어 화면 혼란을 줄이고, 카드 상단 좌측 면 단계 버튼과 상단 중앙 대형 `O / O` 단어 카운터로 단어·면 전환을 뚜렷하게 구분하며, `알아요`(초록)·`몰라요`(빨강) 학습 상태는 **카드 배경색**과 경량 보조 텍스트로 직관적으로 구분
  - `앞→뒤` / `뒤→앞(역방향)` 원클릭 전환
  - Fisher-Yates 기반 `랜덤 섞기` / `원래 순서` 전환
  - `알아요(↑)` / `몰라요(↓)` 자가 채점(현재 카드 유지 및 같은 키 재입력 시 토글 해제, 마지막 카드에서 `→`로 완료 요약 화면 진입), **틀린 카드만 다시 풀기**
  - 별표 북마크 & 모아보기, 진행률 표시, 브라우저 내장 TTS 음성 읽기(언어 자동 감지 · 스피커 버튼 좌측 **`자동` 토글 스위치**, `state.settings.cardAutoTts` 영속화)
  - **강화된 카드 관리 & 학습 중 즉시 편집**:
    - 학습 화면 툴바 `+ 카드 추가` 및 카드 우상단 즉시 삭제(`🗑`, 5초 실행 취소 토스트)
    - 카드 관리 뷰 전체 면 통합 검색 + 상태 필터(`전체`/`알아요`/`몰라요`/`미체크`/`북마크`) 조합
    - 기본 보기에서 드래그(`⋮⋮`) + `▲`/`▼`로 카드 순서 변경
    - **빠른 편집 모드**: N면 동적 `빠른 추가` 행 및 목록 인라인 수정(포커스 이동 시 자동 저장)
    - **일괄 선택 모드**: 다중 선택으로 상태 변경, 북마크 토글, 다른 덱으로 이동/복사(대상 덱 면 수 자동 정규화), 선택 삭제(5초 실행 취소 토스트)
- **멀티 덱 · 폴더 정리 · 자동 저장 · 온라인 동기화**:
  - **1단계 폴더 · 보관함(Archives) · 순서 변경**: 폴더 생성·이름 변경·접기/펼치기, 드래그(`⋮⋮`) 및 `▲`/`▼`로 덱 순서/폴더 이동, 사이드바 최하단 접이식 **`📦 Archives`** 보관함(`deck.archived`, 원래 폴더 기억·`📦`/`↩` 버튼·드래그 보관/복원·`#deck-rename-modal` 체크박스·활성 덱 보관 시 인접 활성 덱 자동 전환 및 5초 `실행 취소(Undo)`), 덱·카드 삭제 시 5초 `실행 취소(Undo)` 지원
  - 카드 데이터, 학습 상태, 진행 위치, 테마(라이트/다크)를 브라우저 `localStorage`에 자동 저장
  - **GitHub Gist 온라인 동기화 (`☁`)**: 다른 PC·스마트폰에서도 폴더·덱 순서·카드 덱·학습 진도·현재 카드 위치/셔플 세션·테스트/짝 맞추기 기록·통과 기준/신호등까지 동일하게 불러오고 저장 (`?gist=<ID>` 읽기 전용 공유 링크 및 양방향 `FC1:...` 연결 코드 지원, **웹앱 시작 시 자동 불러오기(`merge`/`replace`)·기본 5분(1~120분) 주기 `pull → merge → push` 자동 저장(변경 시 업로드)·탭 닫기/전환 시 `keepalive` 최종 저장·삭제 이력(Tombstone) 추적 및 미저장 표시점** 포함)

## 키보드 단축키 (PC) & 제스처 (모바일)

| 동작 | PC 단축키 | 모바일 제스처 |
|---|---|---|
| 다음 면 / 빈칸 정답 보기 | `Space` / `Enter` | 카드 탭 |
| 원하는 면으로 바로 이동 (다중 면 카드) | `1` ~ `9` | 카드 상단 면 단계 버튼 탭 |
| 이전 / 다음 카드 (마지막에서 완료) | `←` / `→` | 우 / 좌 스와이프 |
| 알아요 / 몰라요 체크·해제 (이동 안 함) | `↑` (`O`) / `↓` (`X`) | 하단 버튼 터치 |
| 북마크 토글 | `B` | 상단 `☆` 버튼 |
| 음성 읽기 (TTS) | `V` | 상단 `🔊` 버튼 |
| 앞↔뒤 전환 | `R` | 상단 `앞→뒤` 버튼 |
| 랜덤 섞기 | `S` | 상단 `랜덤 섞기` 버튼 |
| 프리젠테이션 모드 시작 | `P` | 상단 `▶ 프리젠테이션` 버튼 |
| 왼쪽 패널 접기 / 펼치기 (PC) | `[` | 좌상단 `☰` 드로어 버튼 |
| 프리젠테이션 조작 | `Space`(일시정지/다음), `←`/`→`(이전/다음), `B`, `V`, `Esc`(종료) | 카드 탭 / 좌우 스와이프 / 하단 컨트롤 |
| 퀴즈 / 테스트 / 짝 맞추기 조작 | `1`~`4` / 숫자 키패드(선택), 주관식 입력 후 `Enter`(제출), `V`(발음 듣기), `Enter`/`Space`(다음/재시작), `Esc`(종료) | 선지/타일 버튼 터치 |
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

## [2026-12-02 13:48] 업데이트 이력 (Commit ID: afb10ad)
- **수정 내용**: 덱 · 카드 관리 강화(`js/storage.js`, `js/sync.js`, `index.html`, `css/style.css`, `js/app.js`, `README.md`) — 1단계 폴더 생성·이름 변경·접기/펼치기·안전 삭제(미분류 이동) 및 GitHub Gist 하위 호환 동기화, 사이드바 덱·관리 뷰 카드 드래그(`⋮⋮`) 및 `▲`/`▼` 순서 변경, 학습 화면 `+ 카드 추가`·`🗑 즉시 삭제`, 카드 관리 상태/북마크 필터·빠른 편집 모드(상단 빠른 추가 + 인라인 blur 자동 저장)·일괄 선택 모드(상태·북마크·다른 덱 이동/복사 `#transfer-modal`·선택 삭제), 단일/일괄/덱 삭제 및 이동 시 5초 `[실행 취소]` Undo 토스트 구현
- **검증 결과**: `node --check` 5개 JS 모듈 구문 오류 0건, Node CLI 통합 테스트(161개 DOM ID 100% 매칭, `Storage` 폴더·순서·일괄·Undo 스냅샷 복원, `Sync` `folders` 포함 및 구버전 하위 호환 파싱) 전체 통과, `impeccable.cmd detect --no-advisory .` 안티패턴 0건, `impeccable.cmd doctor` `No drift found`

## [2026-12-03 12:14] 업데이트 이력 (Commit ID: 653eeae)
- **수정 내용**: 전체화면 프리젠테이션 모드 추가 및 일반 학습 카드 화면 1.5배 확대(`js/storage.js`, `index.html`, `css/style.css`, `js/app.js`, `README.md`) — 학습 영역 최대 너비 `900px` → `1350px`(1.5배) 확대 및 카드 `max-height` 상한 해제·5단계 적응형 글씨 크기 상향, 학습 툴바 `▶ 프리젠테이션`(`P`) 진입 및 시작 설정 모달(현재 필터·순서·방향 유지, `처음부터`/`현재 카드부터`, 앞·뒷면 분리 시간 `0.5초` 단위 + 프리셋, 수동 넘김, 자동 TTS 타이머 우선 전환, 무한 반복, `localStorage` 자동 저장), Fullscreen API + 오버레이 폴백, 상단 카운트다운 진행선·하단 상시 컨트롤·중립 슬라이드 카드(북마크·수동 TTS·전용 단축키/스와이프) 구현
- **검증 결과**: `node --check` 5개 JS 모듈 구문 오류 0건, Node CLI 단위 테스트(200개 DOM ID 100% 매칭, 10개 모달 ID 일치, `Storage.sanitizePresentationSettings` 경계값·구버전 호환·저장/재로드 및 CSS 확대 규칙) 전체 통과, `impeccable.cmd detect --no-advisory .` 안티패턴 0건, `impeccable.cmd doctor` `No drift found`

## [2026-12-04 23:47] 업데이트 이력 (Commit ID: 2c0732f)
- **수정 내용**: 카드 앞·뒷면 출력 및 PDF 저장 기능 추가(`js/print.js` 신규, `js/storage.js`, `index.html`, `css/style.css`, `js/app.js`, `README.md`) — 상단 헤더 `🖨` 진입, 브라우저 네이티브 `window.print()` + A4 세로 `@media print`(다크 모드 강제 화이트·마지막 빈 페이지 방지·양면 대칭 여백), 3가지 출력 모드(양면 플래시카드 긴 변/짧은 변 자동 미러링·접이식 카드·1단/2단 단어장), 대상 필터(전체/오답만/북마크만/미체크만/알아요만), 2열(6·8·10장)/4열(8·12·16장) 직사각형 자동 매핑, 재단선·접는선 및 카드 번호·Q/A 배지 토글, 실시간 A4 미니 미리보기 모달(`#print-modal`) 및 `state.settings.print` `localStorage` 영속화 구현
- **검증 결과**: `node --check` 6개 JS 모듈 구문 오류 0건, Node CLI 단위 테스트(219개 DOM ID 100% 매칭, `Storage.sanitizePrintSettings`·구버전 `loadState` 하위 호환, `Print.getGridSpec` 18개 조합, 5종 필터, `buildDuplexPages` 긴 변/짧은 변 미러링 및 빈 슬롯 패딩, `buildFoldingPages`·`buildSheetPages` 1단/2단, DOM 빌더 스모크 테스트) 전체 통과

## [2026-12-28 23:44] 업데이트 이력 (Commit ID: 1140616)
- **수정 내용**: N면 플래시카드(2~10면) 확장, 영단어 4면 프리셋(`단어`·`의미`·`예문`·`예문 해석`) 및 굴절형 인식 `( )` 빈칸(Cloze) 학습 구현 (`js/cloze.js` 신규, `js/parser.js`, `js/storage.js`, `js/print.js`, `js/app.js`, `index.html`, `css/style.css`, `README.md`) — `새 덱 만들기` 프리셋·인라인 N열 선택기·열 수 자동 감지 배너·실시간 `엑셀 N열 복사-붙여넣기` 문구 연동, 1~N면 동적 입력/빠른 편집/검색/무손실 TSV 입출력, 영어 규칙·불규칙 굴절형 및 구동사/숙어 `( )` 마스킹과 2단계 클릭/`Space` 공개(1회: 단어 공개 → 2회: 다음 면 이동), 숫자키 `1`~`9`·면 단계 필 바, 프리젠테이션 다중 스텝 및 다중 면 인쇄/PDF(N열 단어장·2~N면 스택), 기존 2면 덱·GitHub Gist 동기화 100% 하위 호환 적용
- **검증 결과**: `node --check` 7개 JS 모듈 구문 오류 0건, Node CLI 단위 테스트(`CLOZE_TESTS_OK`, `PARSER_TESTS_OK`, `STORAGE_AND_SYNC_TESTS_OK`, `PRINT_TESTS_OK`, 241개 DOM ID 100% 매칭 및 `INLINE_COL_SYNC_OK`) 전체 통과

## [2026-12-29 00:05] 업데이트 이력 (Commit ID: 9e7ad0a)
- **수정 내용**: 4종 능동 학습 모드(뜻 고르기 · 빈칸 쓰기 · 짝 맞추기 · 테스트) 및 테스트 오답 자동 북마크 구현 (`js/quiz.js` 신규, `js/storage.js`, `js/app.js`, `index.html`, `css/style.css`, `README.md`) — 학습 툴바 중앙 `.quiz-launch-bar` 배치(뜻 고르기·빈칸 쓰기·테스트 좌측 문항 수 드롭다운 + 짝 맞추기 단독 버튼), 상단 숫자키·숫자 키패드(`1`~`4`) 및 `Enter`/`Esc` 마우스 없는 키보드 전용 조작, 뜻 고르기(A/B면 자유 선택), 빈칸 쓰기(4단계 품사 추정·정밀 단일 굴절 변환·문두 대소문자 동기화·첫 글자 힌트·소규모 덱 품사별 기본 어휘 보충), 짝 맞추기(0.1초 스톱워치·오답 `+1.0초` 페널티·덱별 최고 기록/최근 기록 영속화), 테스트(뜻 고르기+빈칸 쓰기 균형 혼합 랜덤 출제 + 오답 카드 자동 북마크 저장 및 `★ 북마크만 학습하기` 연동) 구현
- **검증 결과**: `node --check` 8개 JS 모듈 구문 오류 0건, 300개 DOM ID 100% 일치 확인, Node CLI 단위 테스트(`QUIZ_POS_OK`, `QUIZ_INFLECT_OK`, `QUIZ_HINT_OK`, `QUIZ_CLOZE_GEN_OK`, `QUIZ_TEST_MATCH_BOOKMARK_OK`, `QUIZ_SETTINGS_OK`) 전체 통과

## [2026-12-29 00:32] 업데이트 이력 (Commit ID: 182ead3)
- **수정 내용**: 능동 학습 UX 및 단어 세트 학습 개선 (`css/style.css`, `index.html`, `js/app.js`, `js/quiz.js`, `js/storage.js`, `README.md`) — 4종 능동 학습 모드(`뜻 고르기`·`빈칸 쓰기`·`짝 맞추기`·`테스트`) `Space` 키 다음 이동·재시작 지원, 단어 세트 나누기(`전체`/`10`/`15`/`20`/`30`/`50개씩` + `직접 입력 n개씩` `1`~`1000`) 및 세트 범위 내 일반·능동 학습 연동(`deck.session.setSize`/`setIndex` 영속화), 2면 이후 배경 도트 패턴·점선·내부 프레임 제거 및 모든 면 무지 배경 통일, 카드 상단 중앙 대형 `O / O` 단어 카운터(`#card-word-counter`) 추가, 좌상단 `#card-face-badge` 삭제 및 `#card-face-steps` 상단 이동, 객관식 `빈칸 쓰기` 첫 철자 힌트 제거·단일 고정 밑줄 `( ______ )` 적용, `테스트` 내 `빈칸 쓰기` 주관식 직접 입력 전환(첫 철자 1개 + 단일 고정 밑줄 1개 `( r______ )`, 철자 수·구동사 여부 비노출, 정규화 채점 및 오답 자동 북마크 유지)
- **검증 결과**: `node --check` 8개 JS 모듈 구문 오류 0건, 309개 DOM ID 100% 일치 확인(`DOM_IDS_OK: 309`), Node CLI 단위 테스트(`SPACE_KEY_HANDLER_OK`, `SET_PARTITION_TESTS_OK`, `CUSTOM_SET_SIZE_OK`, `BLANK_FORMAT_OK`, `SUBJECTIVE_CHECK_OK`, `OBJECTIVE_CLOZE_NO_HINT_OK`, `TEST_SUBJECTIVE_CLOZE_OK`) 전체 통과

## [2026-12-29 00:36] 업데이트 이력 (Commit ID: 7c915ea)
- **수정 내용**: 왼쪽 덱 패널 아코디언 접기/펼치기 및 오른쪽 패널 전체 너비 확장 구현 (`index.html`, `css/style.css`, `js/storage.js`, `js/app.js`, `README.md`) — `#app-shell`·`.sidebar-inner` 래퍼 및 PC 전용 접기(`#btn-collapse-sidebar`)/펼치기(`#btn-expand-sidebar`) 버튼·`[` 단축키 추가, `901px` 이상에서 `.sidebar-collapsed` 시 가로 아코디언 전환(`width: 0`, `translateX(-272px)`)과 `.study-view`/`.manage-view` `max-width: none` 전체 화면 확장, `state.settings.sidebarCollapsed` `localStorage` 영속화 및 `900px` 이하 모바일 드로어 유지
- **검증 결과**: `node --check` 8개 JS 모듈 구문 오류 0건(`NODE_CHECK_8_OK`), 312개 DOM ID 100% 일치 확인(`DOM_IDS_OK: 312`), Node CLI 단위 테스트(`STORAGE_SIDEBAR_COLLAPSED_OK`, `CSS_ACCORDION_OK`, `APP_SIDEBAR_BINDINGS_OK`) 전체 통과

## [2026-12-29 00:47] 업데이트 이력 (Commit ID: 2bb4d17)
- **수정 내용**: 학습 화면 상단바·툴바 레이아웃 재배치 (`index.html`, `css/style.css`, `js/app.js`, `README.md`) — 카드 필터(`전체`/`오답만`/`북마크`) 및 단어 세트 선택(`#study-set-size`·직접 입력 `n개씩`·`#study-set-index`)을 `<header class="topbar">` 중앙(`#topbar-study-filters`, 학습 탭 전용 노출)으로 이동하고, 4종 능동 학습 버튼(`.quiz-launch-bar`: `뜻 고르기`·`빈칸 쓰기`·`짝 맞추기`·`테스트`)을 `.study-toolbar` 좌측으로 배치하여 툴바 여유 공간 확보 및 데스크톱/모바일(`<= 900px`) 반응형 정렬 적용
- **검증 결과**: `node --check js/app.js` 통과, 구조·CSS·313개 DOM ID 100% 일치 확인(`ALL_CHECKS_OK: 313`)

## [2026-12-29 01:08] 업데이트 이력 (Commit ID: d685473)
- **수정 내용**: 짝 맞추기 5×4(20장) 고정 보드·목표 쌍 선택 및 능동 학습 종료/재시작 버튼 재배치 (`index.html`, `css/style.css`, `js/storage.js`, `js/quiz.js`, `js/app.js`, `README.md`) — `← 카드 학습으로`(`#btn-activity-exit`, 좌측)와 짝 맞추기 전용 `↺ 다시 시작`(`#btn-match-restart`, 우측) 버튼을 `테스트` 버튼 우측(`.activity-toolbar-actions`)으로 이동하고 기존 서브바 중복 버튼 제거, 짝 맞추기 상단 좌측 목표 쌍 선택 드롭다운(`0 / [10쌍 ▾]`: `5`/`10`/`15`/`20`/`30`/`전체`, `state.settings.quiz.matchGoalPairs` 영속화) 추가 및 우측 `#match-pair-select` 제거, `.match-board` 데스크톱 `5×4`(20장 = 10쌍) 고정 배치·소규모 세트(<10장) 순환 보충·목표 10쌍 초과 시 타이머 유지 연속 판(`dealNextMatchBoard`) 구현
- **검증 결과**: `node --check` 8개 JS 모듈 구문 오류 0건, 313개 DOM ID·버튼 순서·5×4 CSS 검증(`DOM_AND_CSS_OK: 313`), Node CLI 단위 테스트(`STORAGE_MATCH_GOAL_OK`, `MATCH_5X4_AND_WAVES_OK`) 전체 통과

## [2026-12-29 01:21] 업데이트 이력 (Commit ID: bd6037a)
- **수정 내용**: 왼쪽 패널 펼침 시 펼치기 아이콘 숨김 수정 및 전체 세트 통합 짝 맞추기 Record History 구현 (`index.html`, `css/style.css`, `js/storage.js`, `js/sync.js`, `js/app.js`, `README.md`) — `#btn-expand-sidebar` 초기 `hidden` 및 `.menu-toggle-btn.sidebar-expand-btn` CSS 명시도·`applySidebarCollapsedState()` `.hidden` 토글로 펼침 상태 아이콘 완전 제거, 전역 `state.matchHistory`(최대 200건)·`lastPlayerName` 영속화·구버전 덱 기록 자동 마이그레이션 및 GitHub Gist `id` 중복 제거 병합 구현, 짝 맞추기 완료 시 세트명·일시 자동 기록 및 사용자 이름 저장 폼·동일 쌍수 전체 세트 Top 5 순위·통합 비교 모달(`#match-history-modal`: 목표 쌍 필터·`빠른 시간순`/`쌍당 속도순`/`최신 일시순` 정렬·검색·요약 통계·개별/전체 삭제) 추가
- **검증 결과**: `node --check` 8개 JS 모듈 구문 오류 0건, 330개 DOM ID·사이드바 숨김·CSS 명시도 구조 검증(`DOM_AND_SIDEBAR_OK: 330`), Node CLI 단위 테스트(`STORAGE_MATCH_HISTORY_OK`, `SYNC_MATCH_HISTORY_OK`) 전체 통과

## [2026-12-29 01:27] 업데이트 이력 (Commit ID: b1d958a)
- **수정 내용**: `오답만`·`북마크` 필터 우측 리셋(`↺`) 버튼 추가 및 확인 모달 호출 수정 (`index.html`, `css/style.css`, `js/app.js`, `README.md`) — 상단 학습 필터(`.filter-group`) 내 `오답만`·`북마크`를 `.filter-pill-combo`로 감싸 각 버튼 오른쪽에 `#btn-reset-unknown`·`#btn-reset-bookmarked` 리셋 버튼 배치, 확인 모달·5초 실행 취소(Undo) 토스트·0건 시 `disabled` 자동 동기화·현재 필터 활성 중 리셋 시 `전체` 복귀 구현 및 `#btn-match-history-clear`의 `openConfirmModal` 옵션 객체 전달 수정
- **검증 결과**: `node --check js/app.js` 구문 오류 0건, 332개 DOM ID·버튼 배치·CSS·`openConfirmModal` 10곳 호출 검증(`FILTER_RESET_AND_CONFIRM_OK: 332 confirm_calls: 10`) 전체 통과

## [2026-12-29 09:09] 업데이트 이력 (Commit ID: fa18ce2)
- **수정 내용**: 인쇄 옵션 `연습용(빈칸8개)` A4 가로 출력 모드 추가 (`js/storage.js`, `js/print.js`, `index.html`, `js/app.js`, `css/style.css`, `README.md`) — 출력 방식 2×2 그리드 확장 및 `연습용(빈칸8개)` 모드 추가, 첫 칸 표시 면 선택(활성 덱 2~10면 동적 드롭다운, 기본 2면·범위 자동 보정), 한 페이지당 단어 수 직접 입력(`1`~`30`, 기본 `10`) 및 빠른 프리셋(`5`/`8`/`10`/`12`/`15`/`20`), A4 가로(`297×210mm`) 실시간 미리보기 및 인쇄 시 동적 `@page` 가로 전환(`277mm×187mm`), 상단 좌측 `{덱 이름} (N)` 제목·9열 균등 실선 그리드(1열 중앙 정렬 + 빈칸 8개)·마지막 페이지 빈 행 패딩·행 수/텍스트 길이별 폰트 자동 스케일링 구현
- **검증 결과**: `node -c js/storage.js`, `node -c js/print.js`, `node -c js/app.js` 구문 오류 0건, Node.js 단위 검증(`UNIT TESTS PASSED` — `Storage` 기본값·범위 클램핑, 2면 23장·4면 7장 페이지 분할·빈 행 패딩·`orientation: 'landscape'`·빈칸 8열) 전체 통과

## [2026-12-29 09:16] 업데이트 이력 (Commit ID: 3f9e51f)
- **수정 내용**: 연습용(빈칸8개) 유인물 첫 열 1행 고정 및 동적 글자 크기 자동 조정 구현 (`js/print.js`, `css/style.css`, `js/app.js`, `README.md`) — 줄바꿈·연속 공백 단일 공백 정규화(`normalizePracticeSingleLineText`), A4 가로 9열 셀 폭 기준 Canvas 2D 실측(및 폭 추정 폴백) 동적 폰트 크기 계산(`computePracticeFontPt`, 최소 `2.5pt`), 미리보기 DOM 실측 보정(`fitPreviewPracticeTexts`) 및 모달 오픈 후 렌더링 순서 조정, `.print-practice-text` `white-space: nowrap` 1행 강제 적용
- **검증 결과**: `node -c js/print.js`, `node -c js/app.js` 구문 오류 0건, Node.js 단위 검증(`SINGLE-LINE DYNAMIC FIT TESTS PASSED` — 줄바꿈 정규화 및 단문 `10pt`·중문 `6.76pt`·장문 `2.5pt`·고밀도 30행 `6.4pt` 동적 축소 확인) 전체 통과

## [2026-12-29 10:04] 업데이트 이력 (Commit ID: aedec00)
- **수정 내용**: 학습 모드 면 전환 시 텍스트 확대 후 축소 현상 수정 (`css/style.css`) — 면 전환 애니메이션 `cardFlipReveal`의 비균등 `scaleX(0.94→1)` 변형을 제거하고 투명도 페이드만 유지(학습·발표 모드 공통), 빈칸 정답 공개 애니메이션 `clozeRevealPop`의 `scale(0.97→1)` 제거로 3면(예문)처럼 긴 문장에서 카드가 가로로 늘어나며 글자가 커졌다 줄어드는 듯 보이던 왜곡 해소
- **검증 결과**: 브라우저 검증(4면 테스트 덱, `prefers-reduced-motion: no-preference` 에뮬레이션) — 1→2→3(빈칸)→3(공개)→4→1면 순환, 탭·버튼 문구 갱신, 발표 모드 넘김 정상, 레이아웃 깨짐 및 콘솔 앱 오류 0건


## [2026-12-30 10:07] 업데이트 이력 (Commit ID: 606a7fa)
- **수정 내용**: 짝 맞추기 맞춰진 카드 위치 비짝 연속 보충 구현 (`js/quiz.js`, `js/app.js`, `css/style.css`) — `pendingA`/`pendingB` 대기 버퍼 기반 `createMatchRefillState`·`drawMatchRefillTiles` 도입으로 맞춰진 2칸에 서로 짝이 아닌 새 카드 2장(A면 1장 + B면 1장)을 즉시 보충, 보드 항상 20칸(10 A + 10 B)·최소 8쌍 매칭 가능 무교착 불변식 및 3단계 신선도 우선 추출·큐 크기 상한 유지, `updateMatchTileElement` 제자리 DOM 갱신 및 비차단 180ms 교체(`refilling`)·진입 애니메이션(`.is-entering` / `matchTileEnter`)·세대 번호(`generation`) 및 타이머 일괄 정리 적용
- **검증 결과**: `node --check js/quiz.js`, `node --check js/app.js` 구문 오류 0건, Node.js 시뮬레이션(덱 크기 `2`~`50` × 10회 × 60쌍 = 총 100게임 / 6,000스텝) 통과 — 비짝 보충 100%(짝 보충 0건), 매칭 가능 짝 ≥ 8쌍, A/B 균형, 다중 집합 불변식, 큐 크기 상한 및 신선도 추출 확인

## [2026-12-30 10:47] 업데이트 이력 (Commit ID: 1a0e36a)
- **수정 내용**: 짝 맞추기 짝 없는 카드 0장 방식(완전한 10쌍 유지 + 1칸 맞교환 비짝 보충)으로 전환 (`js/quiz.js`, `js/app.js`, `css/style.css`) — 기존 `pendingA`/`pendingB` 대기 버퍼(미아 4장)를 제거하고 `drawMatchRefillTiles`를 새 카드 1쌍 + 보드 활성 타일 1장 맞교환 방식으로 변경하여 보드 20장이 항상 완전한 10쌍(A 10 + B 10, 짝 없는 카드 0장)과 맞춰진 2칸 비짝 배치를 동시에 유지, 180ms 보충 시점 원자적 계산으로 선택 중(`selectedIndex`)·오답 흔들림(`mismatchIndices`)·동시 보충(`refilling`) 타일 충돌 차단 및 맞교환 전용 잔잔한 페이드(`.is-swapped` / `matchTileSwap`) 적용
- **검증 결과**: `node --check js/quiz.js`, `node --check js/app.js` 구문 오류 0건, Node.js 시뮬레이션(덱 크기 `2`~`50` × 10회 × 60쌍 = 총 100게임 / 6,000스텝 + 동시 제외/20장 30연속 신선도 테스트) 통과 — 항상 10쌍(짝 없는 카드 0장), 비짝 보충 100%, A/B=10/10, 큐 크기 상한 및 `freshCount=30/30` 확인

## [2026-12-31 10:38] 업데이트 이력 (Commit ID: a7d4280)
- **수정 내용**: 4종 능동 학습 모드(`뜻 고르기`·`빈칸 쓰기`·`짝 맞추기`·`테스트`) 자동 발음(TTS) 재생 및 다시 듣기 UI 구현 (`js/tts.js`, `js/storage.js`, `js/app.js`, `index.html`, `css/style.css`) — `tts.js` 토큰 기반 완료/취소 판별 및 GC 방지 보강, `state.settings.quiz.autoTts`(기본 `true`) `localStorage` 영속화, 전 모드 공통 `자동 발음` 토글(`#btn-quiz-auto-tts`/`#btn-match-auto-tts`) 및 다시 듣기 버튼(`#btn-quiz-tts`/`#btn-match-tts`·단축키 `V`) 추가, 뜻 고르기(및 테스트 내 뜻 고르기) 출제 시 문제 자동 발음, 빈칸 쓰기(및 테스트 내 주관식 빈칸 쓰기) 정답 시 완성 예문 자동 발음 후 `350ms` 뒤 자동 이동(오답 시 무음·수동 이동 유지, 응답 전 재생 차단), 짝 맞추기 정답 매칭 시 A면 비차단 자동 발음 및 선택 타일/최근 매칭 단어 다시 듣기 구현
- **검증 결과**: `node --check` (`js/tts.js`, `js/storage.js`, `js/app.js`, `js/quiz.js`) 구문 오류 0건, Node.js 단위 스모크 테스트(`SMOKE_TESTS_OK`: `Storage.sanitizeQuizSettings` 기본값/토글 보존, 모의 `speechSynthesis` 자연 종료·중단 취소·지연 이벤트 무시·연속 발화 처리) 및 신규 TTS DOM ID 6종(`btn-quiz-auto-tts`, `btn-quiz-tts`, `btn-match-auto-tts`, `icon-match-auto-tts`, `label-match-auto-tts`, `btn-match-tts`) `index.html`↔`js/app.js` 100% 일치 확인

## [2026-12-31 10:52] 업데이트 이력 (Commit ID: 7c13312)
- **수정 내용**: 좌측 사이드바 `Archives(보관함)` 및 쪼개진 단어 세트 트리 표시 구현 (`js/storage.js`, `js/app.js`, `index.html`, `css/style.css`) — `deck.archived`(원래 `folderId` 보존)·`deck.setsCollapsed`·`state.settings.archivesCollapsed`(기본 접힘) 데이터 모델 및 `setDeckArchived`/`toggleDeckSetsCollapsed`/`getDeckSetSummaries` 추가(`js/sync.js` 자동 양방향 동기화·구버전 호환), 사이드바 최하단 접이식 `📦 Archives (N)` 섹션(덱 1개 이상 시 항상 노출·드래그 보관/복원) 및 각 덱 `📦`/`↩` 버튼·`#deck-rename-modal` 보관 체크박스·활성 덱 보관 시 인접 활성 덱 자동 전환 + 5초 실행 취소(Undo) 구현, 쪼개진 세트가 2개 이상(`totalSets >= 2`)일 때 덱 하위 `├─`/`└─` 트리(`.deck-set-tree`)와 세트별 범위·`알아요` 진행도(`known/total ✓`) 표시 및 클릭 즉시 전환·상단 드롭다운 양방향 동기화 구현
- **검증 결과**: `node --check` (`js/storage.js`, `js/sync.js`, `js/app.js`, `js/quiz.js`, `js/tts.js`) 구문 오류 0건, Node.js CLI 단위 테스트(`UNIT_TESTS_OK`: `archivesCollapsed` 기본값, `setDeckArchived` 원폴더 유지·활성 덱 전환, `moveDeckByStep`/`moveDeckToTarget` 활성↔보관 그룹 분리·드래그 이동, `getDeckSetSummaries` 1세트 이하 미표시 및 60장/20개씩 3세트 집계, `toggleDeckSetsCollapsed`, `Sync` 직렬화 및 구버전 호환) 및 `#deck-archived-toggle` DOM ID 일치(`DOM_IDS_OK`) 확인

## [2026-12-31 11:25] 업데이트 이력 (Commit ID: 98df29c)
- **수정 내용**: 사이드바 덱/세트 트리 UI 정리 및 카드 학습 화면 자동 음성 재생 토글 추가 (`js/storage.js`, `js/app.js`, `index.html`, `css/style.css`) — 데스크톱 사이드바 `.deck-item-actions` 호버/포커스 플로팅 오버레이 전환(모바일·터치 인라인 유지) 및 `.deck-item-meta` 1줄 말줄임 적용으로 덱 제목·메타 잘림 해소, 하위 세트 트리 진행 숫자(`0/20`) 제거 및 폴더·보관함 덱 개수 괄호 표기(`CSR (1)`, `📦 Archives (0)`) 통일, 카드 학습 화면 스피커 버튼(`#btn-card-tts`) 좌측에 `자동` 토글 스위치(`#btn-card-auto-tts`, `state.settings.cardAutoTts` `localStorage` 영속화) 추가 및 카드·면 이동/빈칸 공개/셔플·역방향·필터·덱·세트 전환 시 자동 TTS 재생 연동
- **검증 결과**: `node --check` (`js/storage.js`, `js/app.js`) 구문 오류 0건(`SYNTAX_OK`), Node.js `localStorage` 왕복 테스트(`STORAGE_OK`: `cardAutoTts` 기본값 `false`·저장/복원 `true`·구버전 누락 키 호환), `.deck-set-progress` 완전 제거·`.deck-item-meta` `white-space: nowrap`·`#btn-card-auto-tts` 배치 순서(`posAuto < posTts`) 및 DOM ID 일치(`DOM_OK`) 확인

## [2026-12-31 11:36] 업데이트 이력 (Commit ID: 4a11a44)
- **수정 내용**: 활동별 통과 기준 설정 모달 및 사이드바 1×4 신호등 표시 구현 (`js/storage.js`, `js/sync.js`, `js/app.js`, `index.html`, `css/style.css`) — 전체 기본 기준(`state.settings.passCriteria`: 뜻·빈칸·테스트 정답률 `80%`, 짝 맞추기 총 시간 `30초` 또는 쌍당 시간 `초/쌍`)과 세트별 개별 우선 기준(`deck.passCriteria`), 스코프별(`all`/`set:N:i`) 결과 저장소(`deck.passResults`) 및 기준 변경 시 즉시 재판정·분할 세트 상위 집계 구현, 좌측 사이드바 각 덱 및 분할 세트 행에 활동별(`뜻`·`빈`·`짝`·`테`) 1×4 신호등 테이블(초록 통과/노랑 미참여/빨강 탈락 + 상세 툴팁) 및 `개별` 배지 추가, `🎯 통과 기준` 설정 모달(`#pass-criteria-modal`: 전체 기본/세트별 개별 탭·기본값 복원·세트 통과 기록 초기화)과 퀴즈/짝 맞추기 결과 통과 배지·GitHub Gist 양방향 동기화(구버전 호환) 구현
- **검증 결과**: `node --check` (`js/storage.js`, `js/sync.js`, `js/app.js`, `js/quiz.js`, `js/tts.js`) 구문 오류 0건(`SYNTAX_OK`), Node.js CLI 단위 테스트(`PASS_CRITERIA_UNIT_TESTS_OK`: 클램핑, 전체↔개별 기준 우선순위·즉시 재판정, 짝 맞추기 `totalSec`/`perPairSec` 판정, 분할 세트 3개 집계, 기록 초기화, `Sync` 직렬화·병합·구버전 호환) 및 신규 DOM ID 28종 `index.html`↔`js/app.js` 100% 일치(`DOM_IDS_OK (28)`) 확인

## [2026-12-31 14:58] 업데이트 이력 (Commit ID: 51d1f72)
- **수정 내용**: 좌측 사이드바 덱 항목 공간 축소 및 1×4 신호등 클릭/호버 공용 팝오버 구현 (`index.html`, `js/app.js`, `css/style.css`) — 사이드바 덱 항목에서 `.deck-item-meta`(`60장 · 알아요 0 · 20개씩`) 줄과 `.drag-handle`(`⋮⋮`) 표시를 제거하여 상하·좌우 공간을 축소(스크린 리더용 메타 정보는 `aria-label` 유지, `.deck-item` 자체로 드래그 앤 드롭 이관 및 버튼·신호등 영역 드래그 충돌 방지), `.deck-item-actions`를 제목 줄 우측 상단(`top: 4px; right: 6px;`)으로 정렬해 하단 1×4 신호등 가림 방지, 덱/세트 선택 `<button>`과 1×4 신호등 테이블 마크업 분리 및 셀 내부 `.pass-light-btn` 버튼화(네이티브 `title` 제거), `#pass-light-popover`(`position: fixed; z-index: 90;`, 라이트·다크 테마 연동) 공용 팝오버로 마우스 호버 임시 표시 및 클릭/터치 고정 토글·자동 위치 보정·외부 클릭/`Escape`/스크롤/리사이즈/사이드바 재렌더·닫힘 시 자동 닫힘 구현
- **검증 결과**: `node --check js/app.js` 구문 오류 0건(`JS_SYNTAX_OK`), `index.html` `#pass-light-popover`↔`js/app.js` `dom` 캐시 일치(`HTML_POPOVER=True JS_DOM_CACHE=True`), `css/style.css` 중괄호 균형(`open=873 close=873`) 및 신규 클래스 4종(`.pass-light-popover`, `.pass-light-btn`, `.deck-item-body`, `.deck-set-select`) 존재 확인

## [2026-12-31 15:11] 업데이트 이력 (Commit ID: 5e1fa72)
- **수정 내용**: 사이드바 렌더링 및 '클라우드에서 불러오기' 중단 오류 수정 (`js/app.js`) — 커밋 `51d1f72` 리팩토링 과정에서 `createSidebarDeckItem()` 내부에서 누락된 `titleRow`(`.deck-item-title-row`)·`nameEl`(`.deck-item-name`)·`ovBadge`(`.deck-override-badge`) 생성 코드를 복구하여 `ReferenceError: titleRow is not defined` 오류 해소
- **검증 결과**: `node --check js/app.js` 구문 오류 0건, Node.js CLI 모의 실행 검증 통과(`SYNC_ROUNDTRIP_OK`: `Sync.buildPayload`→`parseRemotePayload`→`mergeRemoteDecks`, `SIDEBAR_AND_POPOVER_RUNTIME_OK`: `createSidebarDeckItem`·`createPassLightTable`·`#pass-light-popover` 클릭 열기/고정·토글 닫기) 및 `index.html` DOM ID 378종 누락 없음(`Missing DOM IDs: []`) 확인

## [2026-12-31 15:17] 업데이트 이력 (Commit ID: 133435a)
- **수정 내용**: 그린 계열 테마 팔레트 전면 적용 (`css/style.css`) — `:root`에 `--color-bg: #F7FAF7`, `--color-surface: #E7F3E8`, `--color-text: #133020`, `--color-primary: #2F855A`, `--color-accent: #86C79B` 5종 토큰 선언 및 전체 시맨틱 변수(`--bg-*`, `--border-*`, `--text-*`, `--accent-*`, `--cloze-*`, `--shadow-*`) 매핑, `[data-theme="dark"]` 포레스트 그린 다크 팔레트(`#0E1A14`·`#15251D`·`#EAF4EC`·`#52B788`·`#86C79B`, 활성 버튼·배지 `#2F855A` WCAG AA 대비 확보) 통일 및 잔여 하드코딩 블루 색상(`rgba(47, 75, 196, 0.25)`, `#3652cc`, `#6885ff`, `#1d4ed8`/`#eff6ff`) 전부 교체
- **검증 결과**: `css/style.css` 중괄호 균형(`open=875 close=875`), 요청 `:root` 변수 5종 반영(`True`), 기존 블루 포인트 잔여 0건(`LEFTOVER_BLUE_COUNT=0`) 및 WCAG AA(4.5:1+) 명도 대비 확인

## [2026-12-31 15:31] 업데이트 이력 (Commit ID: a089e86)
- **수정 내용**: 사이드바 덱 호버 액션 박스 제거 및 상단 제목 옆 현재 덱 관리 버튼 배치 (`index.html`, `js/app.js`, `css/style.css`) — 좌측 사이드바 각 덱 항목의 `.deck-item-actions`(`▲`·`▼`·`📦`·`✎`·`🗑` 호버 팝업)를 제거해 제목 가림 및 중복 노출을 해소(순서·폴더·보관함 이동은 드래그 앤 드롭 유지), 상단 `#active-deck-title` 우측에 `#active-deck-actions`(`#btn-active-deck-archive` `📦`/`↩` 동적 토글 · `#btn-active-deck-edit` `✎` · `#btn-active-deck-delete` `🗑`) 추가 및 `renderAll()`·`bindEvents()` 연동, 빈 Archives 안내 문구 및 모바일 반응형 버튼 크기(`34×34px`) 정리
- **검증 결과**: `node --check js/app.js` 구문 오류 0건(`JS_SYNTAX_OK`), `index.html`↔`js/app.js` DOM ID 382종 100% 일치(`DOM_IDS_OK count=382`), `.deck-item-actions` 잔여 0건(`NO_DECK_ITEM_ACTIONS_OK`), `css/style.css` 중괄호 균형(`869/869`) 및 `createSidebarDeckItem` 모의 DOM 실행 통과(`SIDEBAR_DECK_ITEM_OK children=2`) 확인

## [2026-12-31 15:44] 업데이트 이력 (Commit ID: 2ce7d6c)
- **수정 내용**: 폴더 헤더 아카이브(`📦`) 버튼 이동, 테스트 `🏆 Hall of Fame` 상위 5위 모달 및 웹앱 아이콘 적용 (`index.html`, `js/storage.js`, `js/sync.js`, `js/app.js`, `css/style.css`, `icons/*`, `manifest.webmanifest`, `.image/*`) — 상단 `#active-deck-title` 옆 중복 `#active-deck-actions`를 제거하고 좌측 사이드바 각 폴더 헤더(`.folder-actions`)의 `✎` 왼쪽에 `📦`(폴더 내 활성 덱 전체 Archives 보관·5초 Undo, 빈 폴더 비활성) 배치, `테스트` 버튼 우측에 `🏆 Hall of Fame` 버튼(`#btn-test-hall-of-fame`) 및 상위 5위 모달(`#test-hof-modal`: 전체 통합/현재 덱 전환·개별/전체 삭제)·테스트 결과 화면 이름 저장 박스(`#test-hof-save-box`)·`state.testHistory`(정답률→문항 수→풀이 속도순)·GitHub Gist 양방향 동기화(구버전 호환) 구현, `.image/TK Flashcards Flip to Learn.png` 원본 기반 최적 PNG 4종(`icons/favicon-32.png`·`apple-touch-icon.png`·`icon-192.png`·`icon-512.png`) 및 `manifest.webmanifest` 생성·파비콘/PWA/사이드바 `.brand-icon` 적용
- **검증 결과**: `node --check` (`js/storage.js`, `js/sync.js`, `js/app.js`) 구문 오류 0건(`JS_SYNTAX_OK`), `index.html`↔`js/app.js` DOM ID 389종 100% 일치(`active-deck-actions` 잔여 0건), Node.js 단위 테스트 통과(`TEST_HOF_UNIT_TESTS_OK`: 순위 정렬·TOP 5 슬라이스·덱 필터·이름 수정·`Sync` 병합 및 구버전 호환·삭제/초기화), 아이콘 4종 픽셀 크기(`32`/`180`/`192`/`512`)·`manifest.webmanifest` UTF-8 JSON(`MANIFEST_UTF8_OK`) 및 `css/style.css` 중괄호 균형(`897/897`) 확인

## [2026-12-31 16:14] 업데이트 이력 (Commit ID: ad593f6)
- **수정 내용**: GitHub Gist 시작 시 자동 불러오기, 기본 5분 주기 `pull → merge → push` 자동 저장, 탭 닫기·전환 시 최종 저장 및 삭제 이력(Tombstone) 추적 구현 (`js/storage.js`, `js/sync.js`, `index.html`, `css/style.css`, `js/app.js`) — `deletedItems`(덱·폴더·짝 맞추기/테스트 기록 4종, 90일·500건 자동 정리, Undo 롤백 및 `updatedAt` 갱신) 삭제 이력 추적과 `merge` 병합/`replace` 전체 덮어쓰기 선택 지원, 앱 시작 시 `runStartupAutoPull()`(완료 전 자동 저장 차단)·기본 5분(1~120분) 주기 `pull → merge → push` 자동 저장(`syncDirty` 변경 감지 및 미저장 표시점 `.is-dirty`)·`visibilitychange`/`pagehide` 기반 `keepalive`(60KB 이하) 최종 저장·`#sync-modal` 자동 동기화 설정 UI 적용
- **검증 결과**: `node --check` (`js/storage.js`, `js/sync.js`, `js/app.js`) 구문 오류 0건(`JS_SYNTAX_OK`), `index.html`↔`js/app.js` DOM ID 394종 100% 일치(`DOM_IDS_OK count=394`, 구 `sync-auto-toggle` 잔여 0건), `css/style.css` 중괄호 균형(`905/905`), Node.js 단위 테스트 통과(`STORAGE_TOMBSTONE_TESTS_OK`, `SYNC_CONFIG_TESTS_OK`, `SYNC_MERGE_AND_TOMBSTONE_TESTS_OK`, `SYNC_KEEPALIVE_TESTS_OK`)

## [2027-01-01 20:44] 업데이트 이력 (Commit ID: fe16760)
- **수정 내용**: `🏆 Hall of Fame` 버튼 위치 이동 및 짝 맞추기 TOP 5 Hall of Fame 전환 (`index.html`, `js/storage.js`, `js/app.js`, `css/style.css`) — 학습 툴바의 `🏆 Hall of Fame` 버튼(`#btn-match-hall-of-fame`)을 `짝 맞추기` 버튼 바로 우측으로 이동하고, 기존 테스트 Hall of Fame 모달·결과 저장 박스(`#test-hof-*`)를 제거해 `state.matchHistory` 기반 짝 맞추기 TOP 5 모달(`#match-hof-modal`: 목표 쌍 필터·전체/현재 덱 범위 필터·개별 삭제·`📊 전체 기록 보기` 전환)로 전환, `FlashcardApp.Storage.getTopMatchRecords()` 추가 및 `compareByAvgSpeed` 동점 기준(`mistakes`) 보강(기존 짝 맞추기 `📊 기록` UI·저장 데이터 및 `testHistory` 동기화 하위 호환 유지)
- **검증 결과**: `node --check` (`js/storage.js`, `js/app.js`) 구문 오류 0건, Node.js 정적/단위 검사 통과(`ALL CHECKS PASSED`: `getTopMatchRecords` 전체 쌍/특정 쌍/덱 필터/동점(`mistakes`)/TOP 5 제한 확인, `test-hof` 계열 잔여 참조 0건, 신규 DOM ID 7종 `index.html`↔`js/app.js` 일치 및 `btn-mode-match` 바로 우측 배치 순서 확인)

## [2027-01-01 20:57] 업데이트 이력 (Commit ID: cca23c8)
- **수정 내용**: 인쇄 / PDF 저장 시 기본 파일명을 현재 덱 이름으로 자동 지정 (`js/app.js`) — `buildPrintPdfTitle(deck)`(파일명 금지 문자 `\ / : * ? " < > |` → `_` 치환 및 공백 정리, 빈 이름 시 `플래시카드` 폴백)·`applyPrintDocumentTitle(deck)`·`restorePrintDocumentTitle()` 추가, `executePrint()`에서 `window.print()` 직전 및 `beforeprint` 이벤트(`Ctrl+P` 직접 인쇄 포함) 시 `document.title`을 덱 이름으로 설정하고 `afterprint`(`clearPrintRoot()`)에서 원래 제목으로 복원
- **검증 결과**: `node --check js/app.js` 구문 오류 0건, Node.js 단위/정적 검증 통과(`ALL PRINT TITLE CHECKS PASSED`: 금지 문자 치환·공백 정리·기본값 폴백, 백업/적용/복원 흐름, `executePrint()` 호출 순서 및 `beforeprint`/`afterprint` 등록 확인)

## [2027-01-01 21:02] 업데이트 이력 (Commit ID: f4bfc72)
- **수정 내용**: 연습용(빈칸8개) 인쇄 첫 열 텍스트 최대 2행 줄바꿈 및 동적 글자 크기 축소 적용 (`css/style.css`, `js/print.js`) — `.print-practice-text`를 `white-space: normal`·`word-break: keep-all`·`overflow-wrap: anywhere`·`max-height: 100%`로 전환하고 실제 인쇄 첫 칸 상하 여백을 `0.6mm`로 조정, `tokenizePracticeText`·`countPracticeWrappedLines` 기반 2행 줄바꿈 시뮬레이션과 행 높이 상한을 반영한 이진 탐색 `computePracticeFontPt` 및 가로/세로(2행·셀 높이) 통합 `fitPreviewPracticeTexts` 미리보기 보정 구현
- **검증 결과**: `node --check js/print.js` 구문 오류 0건, Node.js 단위/CSS 검증 통과(`ALL PRACTICE 2-LINE CHECKS PASSED`, `css/style.css` 중괄호 `901/901`: 짧은 단어 기본 크기 유지, 긴 한·영 구문 약 `1.91x` 확대, 쉼표 구분/장문 단일 토큰 2행 적합 및 30행 세로 높이 상한 `5.48pt` 준수 확인)

## [2027-01-02 01:28] 업데이트 이력 (Commit ID: 378dba9)
- **수정 내용**: 예문 면 청크 단위 직독직해 인터리니어(루비) 정렬 배치, 청크 빈칸 동기화 및 토글 스위치 구현 (`js/chunker.js` 신규, `js/storage.js`, `js/parser.js`, `index.html`, `js/app.js`, `css/style.css`) — 주절의 주어(S)·동사(V) 무조건 분리 및 나머지 문장성분 단위 분할 엔진(`FlashcardApp.Chunker.splitEnglishSentence`)과 `Cloze.buildClozeSegments` 오프셋 교차 기반 영어 빈칸↔한국어 청크 전체 빈칸 동기화(`alignClozeToChunks`) 구현, 예문 면 인터리니어(루비) 정렬형(`.example-bilingual-block.is-interlinear` → `.chunk-pair` 내 상단 `.chunk-en` / 하단 `.chunk-ko` 수직 정렬·`/` 구분·호버 강조·쌍 단위 줄바꿈) 적용, 카드 학습(`#btn-card-chunk-gloss`)·프리젠테이션(`#btn-pres-chunk-gloss`) `직독직해` ON/OFF 토글 스위치(`state.settings.showChunkGloss` 영속화) 추가, 엑셀 `/` 자동 파싱·카드 편집 모달 청크 편집기(`#card-chunk-editor`)·카드 관리 `✂ 직독직해 일괄 생성` 모달(`#chunk-batch-modal`, AI 프롬프트 복사 + JSON/TSV 검증 반영)·GitHub Gist `exampleChunks` 동기화 지원, 암기 4종 활동(`뜻 고르기`·`빈칸 쓰기`·`짝 맞추기`·`테스트`) 중 직독직해 완전 비노출 유지(`js/quiz.js` 무변경)
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `index.html`↔`js/app.js` DOM ID 406종 100% 일치(`DOM_IDS_OK: 406`), `css/style.css` 중괄호 균형(`940/940`) 및 인터리니어 클래스·렌더러 검증 통과(`CSS_INTERLINEAR_OK`, `RENDERER_INTERLINEAR_OK`), Node CLI 단위 테스트 전체 통과(`CHUNKER_SV_SPLIT_OK: 9`, `CHUNK_CLOZE_ALIGNMENT_OK`, `PARSER_CHUNK_OK`, `AI_BATCH_OK`, `STORAGE_AND_SYNC_OK`, `CLEAR_CHUNKS_OK`, `ACTIVE_MODES_EXCLUDED_OK`)

## [2027-01-02 01:43] 업데이트 이력 (Commit ID: b7693e1)
- **수정 내용**: 예문 직독직해 자동 생성·캐싱, 예문 1행 동적 글자 크기 조정 및 카드 면 전환 번쩍임 해소 (`js/chunker.js`, `js/app.js`, `css/style.css`) — 기존 카드에 `exampleChunks`가 없어도 `직독직해` 토글 ON 시 즉시 영어 청크 분리(생략 관계절 `the way / we understand time.` 분리 보강) 및 대명사·표제어 빠른 경로 + 무료 공개 번역(Google Translate `gtx` / MyMemory 폴백)으로 청크별 병렬 직독직해 자동 생성·`card.exampleChunks` 캐싱(`chunksMatchSentence` 원문 변경 감지 및 다음 카드 1장 프리페치 포함), `.is-example-single-line` 및 동기 `fitExampleSingleLine()`으로 예문(토글 OFF 1행 / ON 인터리니어 2행)을 카드 너비에 맞춰 동적 폰트 축소(`resize`·사이드바 토글·글씨 배율 연동), `renderStudyView`·`renderPresentationCardFace`에서 `className` 선적용 후 DOM 삽입·동기 리사이즈 원자화 및 `@keyframes cardFadeScale` `scale()`·`.flashcard`/`.pres-card` `transform` 전환 제거로 면 전환 시 큰 글씨 순간 번쩍임 해소
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `index.html`↔`js/app.js` DOM ID 406종 일치(`DOM_IDS_OK: 406`), `css/style.css` 중괄호 균형(`943/943`) 및 `.is-example-single-line`/`flex-wrap: nowrap`/`cardFadeScale` 무변형 검증 통과(`CSS_FIX_OK`), Node CLI 단위 테스트 전체 통과(`EINSTEIN_SPLIT_OK`, `CHUNKER_REGRESSION_OK: 8`, `CHUNKS_MATCH_SENTENCE_OK`, `ATOMIC_RENDER_ORDER_OK`, `ACTIVE_MODES_EXCLUDED_OK`, `AUTO_TRANSLATE_TESTS_OK`)

## [2027-01-02 01:58] 업데이트 이력 (Commit ID: 4b83883)
- **수정 내용**: 예문 면 빈칸 유무 동일 최대폭 1행 정렬 및 동사 청크 서술어 어미 필수 정규화 (`js/chunker.js`, `js/app.js`, `css/style.css`) — `.card-text.is-example-single-line` 규칙을 기본 `.example-bilingual-block.is-interlinear` 뒤로 이동하고 `inline-flex`/`flex-wrap: nowrap`/`width: auto`·`.chunk-pair { flex: 0 0 auto; }`로 단일 행 강제 및 캐스케이드 덮어쓰기 해소, `.cloze-slot`+투명 `.cloze-sizer` 고정 폭 오버레이(`createClozeSlotElement`, 비분리 공백 `(\u00A0\u00A0\u00A0)` 적용)로 빈칸 숨김·공개 시 청크 폭·글자 크기·정렬 위치 100% 일치 보장, `fitExampleSingleLine()` 12회 이진 탐색(가용 너비 96% 최대 활용 + `document.fonts.ready` 재계산) 적용, `classifyVerbChunkTenseVoice()`·`ensureKoreanVerbPredicate()`·동사 청크 더미 주어 문맥 번역 및 `alignClozeToChunks()` 캐시 자동 정규화로 동사(`V`) 해석(`변경됨`→`변경했다`, `복원됨`→`복원되었다` 등)에 한국어 서술어 어미 강제(AI 일괄 프롬프트 규칙 반영 포함)
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `index.html`↔`js/app.js` DOM ID 406종 일치(`DOM_IDS_OK: 406`), `css/style.css` 중괄호 균형(`948/948`) 및 `.cloze-slot`·단일 행 캐스케이드 순서 검증 통과(`CSS_CASCADE_AND_SLOT_OK`), Node CLI 단위 테스트 전체 통과(`PREDICATE_ENDING_OK: 16`, `ALIGN_PREDICATE_NORMALIZE_OK`, `TRANSLATE_VERB_FRAMING_OK`, `PROMPT_PREDICATE_RULE_OK`, `APP_SLOT_AND_BINARY_FIT_OK`, `ACTIVE_MODES_EXCLUDED_OK`)

## [2027-01-02 02:18] 업데이트 이력 (Commit ID: 7d79f3b)
- **수정 내용**: 예문 면 빈칸 숨김·공개 디자인 통일(고정폭 오버레이·결정적 1행 스케일링) 및 동사 청크 `필요` 등 서술어 어미 정규화 보강 (`css/style.css`, `js/app.js`, `js/chunker.js`, `index.html`) — 기존 `inline-grid` `.cloze-slot` 및 상태별 여백·애니메이션 차이를 제거하고 항상 정답 기준 크기를 유지하는 `inline-block`/`position: relative` `.cloze-slot-base`+`position: absolute; inset: 0;` `.cloze-slot-overlay` 구조로 전환, `.is-example-single-body { overflow: hidden; }` 및 `.example-bilingual-block.is-interlinear`/`.example-single-wrap` `flex: 0 0 auto; width: max-content;` 적용, `fitExampleSingleLine()`을 기준 폰트(`32px`) 측정(`measureElementSize`)→비율 직접 계산→최대 3회 미세 보정/클램프 방식 및 `ResizeObserver` 자동 재정렬로 교체, `ensureKoreanVerbPredicate()`에서 `필요/중요/소요/강요` 등 한자어 `-요` 명사가 해요체로 오판되던 정규식 교정(`필요`→`필요하다`/`필요했다`/`필요할 것이다`) 및 `translateSingleChunkText()` 더미 주어 문법 교정(`am`→`I`, 3인칭 단수→`He`, 원형·복수·과거→`They`), `index.html` 정적 자산 캐시 버전 쿼리(`?v=20270102c`) 추가
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `index.html`↔`js/app.js` DOM ID 및 버전 쿼리 일치(`DOM_IDS_AND_VERSION_OK: 417`), `css/style.css` 중괄호 균형(`951/951`) 및 고정폭 오버레이·단일 행 규칙 통과(`CSS_UNIFIED_SLOT_OK`), Node CLI 단위 테스트 전체 통과(`PREDICATE_ENDING_OK: 10`, `ALIGN_NEED_NORMALIZE_OK`, `TRANSLATE_VERB_FRAMING_OK: 4`, `APP_SLOT_AND_DETERMINISTIC_FIT_OK`, `ACTIVE_MODES_EXCLUDED_OK`)

## [2027-01-02 02:43] 업데이트 이력 (Commit ID: 4f5b95e)
- **수정 내용**: `prefers-reduced-motion: reduce` 환경의 `0.01ms` 트랜지션으로 인한 예문 면 `11px`↔`64px` 폰트 진동 근본 해소 (`css/style.css`, `js/app.js`, `index.html`) — `@media (prefers-reduced-motion: reduce)`의 `transition-duration: 0.01ms !important`가 `transition-property: all`로 작용해 `font-size` 동기 측정(`fitExampleSingleLine`) 시 직전 프레임 폰트 크기를 읽던 원인을 규명하고 `animation-duration: 0s !important; animation-iteration-count: 1 !important; transition: none !important;`로 교체, `.card-text.is-example-single-line`에 `transition: none !important;` 및 `fitExampleSingleLine()` 기준 폰트 측정 직전 `textEl.style.transition = 'none';` 방어 로직 추가, `index.html` 정적 자산 캐시 버전 쿼리 `?v=20270102d` 갱신
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `css/style.css` 중괄호 균형(`951/951`) 및 `prefers-reduced-motion` `transition: none !important;`·`0.01ms` 제거 검증(`CSS_REDUCED_MOTION_FIX_OK`, `APP_JS_TRANSITION_NONE_OK`, `INDEX_VERSION_D_OK`, `QUIZ_UNTOUCHED_OK`), `/scratchpad` 라이브 Chrome 재검증(`1440×900`, `prefers-reduced-motion: reduce` 활성 상태) 전체 PASS — Card 1(`soul`) 직독직해 ON `3 예문 ( )`/`3 예문 ✓`/순환 전환 모두 `34.9px`(`1124.4×107.8`)·직독직해 OFF `43.7px`(`1124.2×59.4`), Card 2(`renew`) 직독직해 ON `40.5px`(`1124.8×123.4`, `need → 필요하다`)로 빈칸 유무 픽셀 단위 완전 일치 및 오버플로·진동 0건 확인

## [2027-01-02 02:49] 업데이트 이력 (Commit ID: 09145bc)
- **수정 내용**: 빈칸 없는 직독직해 면 청크별 해석 기본 가림 및 클릭 일괄 공개 구현 (`js/storage.js`, `css/style.css`, `js/app.js`, `index.html`) — 빈칸이 포함되지 않은 예문 면(`isNonClozeGlossMaskFace`: 덱 빈칸 OFF 또는 예문 내 표제어 미매칭)에서 `직독직해` 토글 ON 시 청크별 한국어 해석을 고정폭 오버레이 슬롯(`.cloze-slot.is-gloss-mask`·`.gloss-mask-base`·`.gloss-mask-hidden`(`···`)·`.gloss-mask-revealed`)으로 기본 가림 처리해 가림↔공개 전환 시 레이아웃·폰트 크기 변동 `0px` 유지, 카드 클릭·`Space`·`직독직해 보기` 버튼 1회 입력으로 전체 청크 해석 일괄 공개(TTS 중복 재생 방지) 후 재클릭 시 다음 면 이동 및 `session.glossRevealed` 자동 리셋, 프리젠테이션 모드 2단계(`해석 가림`→`해석 공개`) 및 `직독직해` 토글 동기화 연동, 빈칸 포함 직독직해 면·편집 모달 미리보기·암기 4종 활동(`js/quiz.js` 무변경) 기존 동작 100% 보존, `index.html` 캐시 버전 쿼리 `?v=20270102e` 갱신
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `js/storage.js` `glossRevealed` 초기화·정규화 8개 경로 통과(`STORAGE_GLOSS_REVEALED_OK: 8`), `css/style.css` 중괄호 균형(`956/956`) 및 `.gloss-mask-*` 규칙 검증(`CSS_GLOSS_MASK_OK`), `js/app.js` 빈칸 우선 가드·비빈칸 공개·TTS 미중복·리셋 8곳 검증(`APP_GLOSS_MASK_LOGIC_OK: 8`), 암기 4종 활동 비노출(`ACTIVE_MODES_EXCLUDED_OK`), DOM ID 417종 및 `?v=20270102e` 일치(`DOM_IDS_AND_VERSION_OK: 417`)

## [2027-01-02 02:56] 업데이트 이력 (Commit ID: 5a6ed02)
- **수정 내용**: 빈칸 미포함 청크별 직독직해 기본 가림 및 개별 좌클릭 보임↔가림 반복 토글 구현 (`js/app.js`, `css/style.css`, `index.html`) — 예문 면(`직독직해` ON)에서 빈칸을 포함한 청크(`chunk.hasCloze === true`)는 기존 `(   )` 마스킹·카드 클릭 공개 동작을 그대로 유지하고, 빈칸을 포함하지 않은 모든 청크의 직독직해 영역(`!chunk.hasCloze`)은 기본값 `···` 고정폭 가림막(`.cloze-slot.is-gloss-mask` `min-width: 100%`·`.chunk-ko.is-gloss-toggleable`)으로 표시하며 해당 영역 마우스 좌클릭(`e.button === 0`) 시 카드 뒤집기/면 넘김 없이 인플레이스로 **보임 ↔ 다시 가림**을 무한 반복 토글(우클릭 무시, 타 청크 독립, 빈칸 공개 1단계 중 열린 상태 유지, 다음 면·카드 이동·토글 시 `revealedChunkGlossIndices` 자동 초기화), `dom['flashcard']`·`dom['pres-card']` `click`/`touchstart` 4곳 가드 및 카드 학습·프리젠테이션 동시 지원(편집 모달 미리보기 전체 표시 및 암기 4종 활동 `js/quiz.js` 비노출 유지), `index.html` 캐시 버전 쿼리 `?v=20270102f` 갱신
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `css/style.css` 중괄호 균형(`958/958`) 및 `.is-gloss-mask`/`min-width: 100%`/`.is-gloss-toggleable` 호버 규칙 통과(`CSS_CHUNK_TOGGLE_OK`), 모의 DOM 반복 토글 단위 테스트 통과(`APP_CHUNK_GLOSS_TOGGLE_OK: repeat reveal/hide verified` — 기본 `···`→우클릭 무시→좌클릭 공개→재클릭 가림→재클릭 공개·빈칸 청크 비토글·카드 가드 4곳·상태 유지/리셋), 암기 4종 활동 비노출(`ACTIVE_MODES_EXCLUDED_OK`), DOM ID 417종 및 `?v=20270102f` 일치(`DOM_IDS_AND_VERSION_OK: 417`)

## [2027-01-02 03:03] 업데이트 이력 (Commit ID: 10bfbd7)
- **수정 내용**: 빈칸 미공개(`3 예문 ( )`) 면에서 비빈칸 청크 직독직해 가리기 기능 비활성화 (`js/app.js`, `index.html`) — `renderExampleBilingualContent()`의 `toggleableNonClozeGloss` 조건을 `Boolean(opts.toggleableNonClozeGloss) && (!alignment.hasMatch || Boolean(clozeRevealed))`로 보완해 괄호 빈칸이 숨겨진 `3 예문 ( )` 면에서는 비빈칸 청크 직독직해가 문맥 힌트로 즉시 표시되도록 하고, 빈칸이 공개된 `3 예문 ✓` 면 및 빈칸 없는 예문 면에서만 비빈칸 청크 기본 가림(`···`)·좌클릭 보임↔가림 반복 토글이 작동하도록 조정, `index.html` `js/app.js` 캐시 버전 `?v=20270102g` 갱신
- **검증 결과**: `node --check js/app.js` 구문 오류 0건(`NODE_CHECK_APP_OK`), 모의 DOM 3상태 단위 테스트 전체 통과(`STATE_1_CLOZE_HIDDEN_NO_MASK_OK`: `3 예문 ( )` 비빈칸 즉시 표시, `STATE_2_CLOZE_REVEALED_TOGGLE_OK`: `3 예문 ✓` 비빈칸 기본 가림·좌클릭 반복 토글, `STATE_3_NO_CLOZE_TOGGLE_OK`: 빈칸 없는 예문 전체 기본 가림·좌클릭 반복 토글)

## [2027-01-02 03:11] 업데이트 이력 (Commit ID: 83cf086)
- **수정 내용**: 카드 학습 보고 싶은 면 선택 및 표시 순서 커스터마이징 구현 (`js/storage.js`, `index.html`, `css/style.css`, `js/app.js`) — 기존 순방향/역방향(`1→N면`/`N→1면`) 토글 버튼(`#btn-reverse`)을 확장해 면 표시·순서 설정 모달(`#face-order-modal`)을 추가, `Storage.sanitizeFaceOrder`·`session.faceOrder` 영속화(기존 `reverseMode: true` 하위 호환 및 덱 면 수 변경 시 자동 정리 포함) 및 `getConfiguredFaceOrder`/`applyDeckFaceOrder`/`getActiveSideIndices` 커스텀 순서·부분 선택·빈 면 안전 폴백 구현, 모달 내 체크박스(최소 1개 선택 가드)·HTML5 드래그 앤 드롭·`↑`/`↓` 버튼·실시간 화살표 미리보기(`#face-order-preview`)·현재 카드 내용 1줄 미리보기·빠른 프리셋(`순방향`/`역방향`/`전체 선택`/`기본값`) 제공, 단독 1면 선택 모드(`다음 카드 →` 자동 진행 / 빈칸 1면 순환)·단축키 `R`(현재 선택 순서 반전)·프리젠테이션 모드 요약/배지 연동, 암기 4종 활동(`js/quiz.js` 무변경) 보존 및 `index.html` 캐시 버전 `?v=20270102h` 갱신
- **검증 결과**: `node --check` 9개 JS 모듈 구문 오류 0건(`NODE_CHECK_9_OK`), `Storage.sanitizeFaceOrder`·하위 호환·면 수 축소 정리 검증(`STORAGE_FACE_ORDER_OK`), `getConfiguredFaceOrder`/`getActiveSideIndices`/`applyDeckFaceOrder`/요약·배지(순방향·역방향·부분 선택·임의 순열·1면 단독·빈 카드 폴백) 단위 테스트 통과(`APP_FACE_ORDER_LOGIC_OK`), `css/style.css` 중괄호 균형(`979/979`) 및 `.face-order-*` 규칙 통과(`CSS_FACE_ORDER_OK`), DOM ID 426종 및 `?v=20270102h` 일치(`DOM_IDS_AND_VERSION_OK: 426`), 암기 4종 활동 비노출(`ACTIVE_MODES_EXCLUDED_OK`)


## [2027-01-02 15:21] 업데이트 이력 (Commit ID: 90ea7b3)
- **수정 내용**: 데스크톱 상단바(`.topbar`) 사이드바 확장 시 1행 유지 및 사이드바 덱 수정(`✎`)·삭제 버튼 추가 (`index.html`, `css/style.css`, `js/app.js`) — `#study-set-size` `직접 입력` 옵션 텍스트 축약, `@media (min-width: 901px)` 상단바 `flex-wrap: nowrap`·패딩/간격/컨트롤 폭 압축 및 `901px–1440px` 사이드바 확장 구간(`.app-shell:not(.sidebar-collapsed)`) 추가 압축으로 상단 버튼 1행 유지(모바일 `<= 900px` 레이아웃 보존, `#active-deck-title` `title` 툴팁 추가), `createSidebarDeckItem()` 내 `.deck-item-head`·`.deck-item-actions` 구조로 폴더와 동일한 `✎` 덱 수정 버튼(항상 노출, `openRenameModal(deck.id)` 연결, `dragstart` 가드 포함) 추가 및 긴 덱 이름 말줄임(`...`) 보정, `#deck-rename-modal` 하단에 `덱 삭제` 버튼(`#btn-deck-rename-delete` → `handleDeleteDeck`) 추가, 캐시 버스팅 쿼리 `?v=20270102i` 갱신
- **검증 결과**: `node --check js/app.js` 구문 오류 0건(`JS_OK`), `css/style.css` 중괄호 균형(`1024/1024`) 및 `.deck-item-head`/`.deck-item-actions`/`.modal-footer-split`/`flex-wrap: nowrap` 규칙 확인, `index.html`·`js/app.js` DOM ID(`btn-deck-rename-delete`) 및 `?v=20270102i` 매칭 검증 통과


## [2027-01-02 15:32] 업데이트 이력 (Commit ID: c424e73)
- **수정 내용**: 사이드바 폴더·덱·세트 3단계 트리 위계 시각화 개선 (`js/app.js`, `css/style.css`, `index.html`) — `createFolderIconSvg(isOpen)` 열림/닫힘 폴더 아이콘·`.folder-chevron`·배지형 카운트(`.folder-count`)·채워진 헤더 바(`.folder-header`, 좌측 강조선 `3px solid var(--accent-front)`)로 폴더를 상위 컨테이너로 명확히 구분하고, 역전돼 있던 글씨 위계를 폴더(`0.92rem/800`) > 덱(`0.84rem/600`, 활성 `700`) > 세트(`0.78rem`) 순으로 교정, `미분류`·`Archives`는 점선 보조 헤더(`.ungrouped-header`, `.archives-header`)로 분리, `.folder-decks` 들여쓰기·수직 트리 레일(`border-left: 2px`)·덱별 가로 가지(`.folder-decks > .deck-node::before`) 및 중첩 카드 스타일(`.deck-item`)·세트가 없는 덱 정렬용 `.deck-leaf-icon` 추가, 세트 트리 들여쓰기·연결선 보정 및 모바일 `.folder-actions .deck-mini-btn`(`34px`) 정리, 캐시 버스팅 쿼리 `?v=20270102j` 갱신
- **검증 결과**: `node --check js/app.js` 구문 오류 0건(`JS_OK`), `css/style.css` 중괄호 균형(`1038/1038`) 및 `.folder-icon`/`.folder-chevron`/`.deck-leaf-icon`/`.ungrouped-header`/`.folder-decks > .deck-node::before`/3단계 폰트 크기(`0.92rem`/`0.84rem`/`0.78rem`) 매칭 확인, `index.html` `?v=20270102j` 및 `js/app.js` 헬퍼·클래스 정적 검증 통과
