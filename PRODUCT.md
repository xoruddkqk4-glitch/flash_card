# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- PC와 모바일을 오가며 엑셀·구글 시트에 정리한 내용을 빠르게 암기·복습하려는 학습자

## Product Purpose
- 빌드 도구 없이 GitHub Pages로 바로 배포해 사용할 수 있는 정적 플래시카드 웹앱
- 앞면을 보고 뒷면을 맞춘 뒤 `알아요 / 몰라요`로 체크하고 오답만 집중 복습할 수 있는 집중형 학습 환경 제공

## Positioning
- 엑셀 셀 내부 줄바꿈(`Alt+Enter`)과 큰따옴표 이스케이프를 무손실로 처리하는 RFC-4180 TSV 파서 내장
- 별도 서버·계정 없이 `localStorage` 자동 저장과 `.txt` 파일 백업/공유만으로 완결되는 순수 정적 앱

## Operating Context
- PC 키보드(`Space`/`Enter` 뒤집기, `←`/`→` 이동, `↑`/`↓` 채점) 및 모바일 터치·좌우 스와이프 기반 학습
- 비어있는 초기 상태에서 엑셀 2열 복사-붙여넣기 또는 `.txt` 파일 업로드로 즉시 시작

## Capabilities and Constraints
- **기술 스택**: 순수 HTML / CSS / Vanilla JS (빌드 도구 없음, `file://` 로컬 및 GitHub Pages 지원)
- **기능**: 멀티 덱 CRUD, `앞→뒤` / `뒤→앞(역방향)` 전환, Fisher-Yates 셔플, 오답 복습, 북마크, Web Speech API TTS(자동 언어 감지), 5단계 큰 글씨 자동 최적화 + 사용자 배율(`보통`/`크게`/`아주 크게`), 라이트/다크 테마
- **제약**: 백엔드 미사용, 샘플 카드 미포함

## Evidence on Hand
- `node --check` 4개 JS 모듈 구문 검증 및 Node CLI 파서/스토리지/DOM 단위 테스트 통과
- `impeccable.cmd detect .` 정적 스캔 0건 확인 대상

## Product Principles
- 단일 대형 카드의 가독성과 빠른 암기 리듬을 해치는 장식·복잡도 배제
- WCAG AA 4.5:1 이상 명도 대비와 모바일 44px 터치 타깃 준수
