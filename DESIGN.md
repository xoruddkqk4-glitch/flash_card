---
name: 플래시카드 웹앱
description: Calm Editorial Study 디자인 시스템 (라이트/다크 테마, 적응형 큰 글씨, WCAG AA 준수)
colors:
  bg-canvas: "#f6f5f1"
  bg-surface: "#ffffff"
  bg-answer: "#f0fdfa"
  text-primary: "#1c1b18"
  text-muted: "#5f5b53"
  accent-front: "#2f4bc4"
  accent-back: "#115e59"
  color-known: "#166534"
  color-unknown: "#b91c1c"
  color-bookmark: "#92400e"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "clamp(2.5rem, 6vw, 4.4rem)"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-front}"
    textColor: "{colors.bg-surface}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  flashcard:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "18px 22px"
---

# Design System

## Overview
- **Calm Editorial Study**: 따뜻한 종이 톤(`#f6f5f1`)과 차분한 다크 표면(`#131417`) 위에서 단일 대형 플래시카드 학습에 집중하도록 설계했습니다.

## Colors
- **라이트 테마**: `--bg-canvas: #f6f5f1`, `--bg-surface: #ffffff`, `--text-primary: #1c1b18`, `--text-muted: #5f5b53`, `--accent-front: #2f4bc4`, `--accent-back: #115e59`
- **다크 테마**: `--bg-canvas: #131417`, `--bg-surface: #1c1e23`, `--text-primary: #f2f1ec`, `--text-muted: #a1a7b5`, `--accent-front: #6885ff`, `--accent-back: #2dd4bf`
- **학습 상태 배경·테두리 토큰 (`data-status`)**:
  - 라이트: 미체크(`--card-bg-unseen: #ffffff` / `--card-border-unseen: #e2dfd5`), 알아요(`--card-bg-known: #ecfdf3` / `--card-border-known: #86efac`), 몰라요(`--card-bg-unknown: #fef2f2` / `--card-border-unknown: #fca5a5`)
  - 다크: 미체크(`--card-bg-unseen: #1c1e23` / `--card-border-unseen: #2e323c`), 알아요(`--card-bg-known: #13291e` / `--card-border-known: #24593c`), 몰라요(`--card-bg-unknown: #2d171a` / `--card-border-unknown: #6b2830`)
- **상태 색**: `--color-known` (`#166534` / `#86efac`), `--color-unknown` (`#b91c1c` / `#fca5a5`), `--color-bookmark` (`#92400e` / `#fde68a`) — 모든 상태 배경색 위에서 본문·상태 텍스트 WCAG AA 4.5:1 이상 대비 충족

## Typography
- **한글/영문 폰트 스택**: `"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Segoe UI", Roboto, "Noto Sans KR", sans-serif`
- **5단계 적응형 큰 글씨**: `.tier-xs` ~ `.tier-xl` × `--user-font-scale` (`0.85` / `1` / `1.24`), `word-break: keep-all`, `tabular-nums`

## Layout
- **데스크톱**: 좌측 고정 덱 사이드바(`272px`) + 중앙 최대 `900px` 학습 스테이지
- **모바일 (`<= 900px`)**: 슬라이드 드로어 사이드바 + 터치 타깃 최소 `44px × 44px` 보장

## Elevation & Depth
- **2축 직교 시각 구분 체계 (`[면 = 디자인]` × `[상태 = 배경색]`)**:
  - **앞/뒷면 디자인 구분**: 앞면은 깨끗한 무지 표면 + 솔리드 `Q` 배지 + 우하단 `Q` 워터마크; 뒷면(`.is-back`)은 은은한 도트 그리드 노트 패턴(`radial-gradient`) + 상단 점선 구분선 + 내부 프레임(`inset` box-shadow) + 아웃라인 `A` 배지 + 우하단 `A` 워터마크로 구분
  - **학습 상태 배경색 구분**: 앞면·뒷면 모두 `data-status="unseen|known|unknown"`에 따라 카드 전체 배경색과 외곽 테두리 색이 전환되며, 경량 보조 텍스트(`✓ 알아요` / `✕ 몰라요`)로 접근성 보완
- **단일 경계 원칙**: 둥근 카드에 두꺼운 상단/좌측 색상 테두리를 사용하지 않고, `1.5px solid` 테두리와 `--shadow-card`를 유지
- **모션**: 이동 시 `130ms` 페이드·스케일(`anim-reveal`), 뒤집기 시 `150ms` 플립 전환(`anim-flip`), `@media (prefers-reduced-motion: reduce)` 준수

## Shapes
- **3단계 곡률 체계**: `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px` (`999px`는 작은 필/진행 바/토스트 전용)

## Components
- **플래시카드 (`.flashcard`)**: `[data-status]`로 `알아요`/`몰라요` 배경색·테두리색 전환, `.is-back`으로 도트 패턴·점선 헤더·내부 프레임 전환, 긴 멀티라인 텍스트 내부 세로 스크롤
- **버튼 & 모달**: `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-known`, `.btn-unknown`(`.is-active` 상태 포함), 온라인 동기화 모달(`#sync-modal`), 인앱 확인 다이얼로그(`#confirm-modal`) 및 포커스 트랩 적용

## Do's and Don'ts
- **Do**: 모든 텍스트·상태 배지의 명도 대비를 4.5:1 이상으로 유지하고 인앱 모달로 확인 다이얼로그를 제공합니다.
- **Don't**: 둥근 카드에 두꺼운 부분 테두리(`border-top: 4px`)나 브라우저 기본 `window.confirm()`을 사용하지 않습니다.
