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
- **라이트 테마**: `--bg-canvas: #f6f5f1`, `--bg-surface: #ffffff`, `--bg-answer: #f0fdfa`, `--text-primary: #1c1b18`, `--text-muted: #5f5b53`, `--accent-front: #2f4bc4`, `--accent-back: #115e59`
- **다크 테마**: `--bg-canvas: #131417`, `--bg-surface: #1c1e23`, `--bg-answer: #122626`, `--text-primary: #f2f1ec`, `--text-muted: #a1a7b5`, `--accent-front: #6885ff`, `--accent-back: #2dd4bf`
- **상태 색**: `--color-known` (`#166534` / `#86efac`), `--color-unknown` (`#b91c1c` / `#fca5a5`), `--color-bookmark` (`#92400e` / `#fde68a`) — 모두 WCAG AA 4.5:1 이상 대비 충족

## Typography
- **한글/영문 폰트 스택**: `"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Segoe UI", Roboto, "Noto Sans KR", sans-serif`
- **5단계 적응형 큰 글씨**: `.tier-xs` ~ `.tier-xl` × `--user-font-scale` (`0.85` / `1` / `1.24`), `word-break: keep-all`, `tabular-nums`

## Layout
- **데스크톱**: 좌측 고정 덱 사이드바(`272px`) + 중앙 최대 `900px` 학습 스테이지
- **모바일 (`<= 900px`)**: 슬라이드 드로어 사이드바 + 터치 타깃 최소 `44px × 44px` 보장

## Elevation & Depth
- **단일 경계 원칙**: 둥근 카드에 두꺼운 상단/좌측 색상 테두리를 사용하지 않고, `1px solid` 테두리와 `--shadow-card` 및 뒷면 배경 틴트(`--bg-answer`)로 구분
- **모션**: `130ms` 페이드·스케일 전환 (`@media (prefers-reduced-motion: reduce)` 준수)

## Shapes
- **3단계 곡률 체계**: `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px` (`999px`는 작은 필/진행 바/토스트 전용)

## Components
- **플래시카드 (`.flashcard`)**: 앞/뒷면 상태에 따라 표면 배경과 테두리 틴트 전환, 긴 멀티라인 텍스트 내부 세로 스크롤
- **버튼 & 모달**: `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-known`, `.btn-unknown`, 인앱 확인 다이얼로그(`#confirm-modal`) 및 포커스 트랩 적용

## Do's and Don'ts
- **Do**: 모든 텍스트·상태 배지의 명도 대비를 4.5:1 이상으로 유지하고 인앱 모달로 확인 다이얼로그를 제공합니다.
- **Don't**: 둥근 카드에 두꺼운 부분 테두리(`border-top: 4px`)나 브라우저 기본 `window.confirm()`을 사용하지 않습니다.
