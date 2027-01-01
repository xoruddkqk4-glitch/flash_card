/**
 * print.js — A4 인쇄 / PDF 저장 레이아웃 계산, 양면 미러링 및 DOM 빌더
 */
(function (root) {
  'use strict';

  const GRID_SPECS = {
    card2: {
      large: { cols: 2, rows: 3, perPage: 6, label: '6장 (2×3)', shortLabel: '6장 (2×3)', foldAxis: 'vertical', sheetGroups: 1 },
      medium: { cols: 2, rows: 4, perPage: 8, label: '8장 (2×4)', shortLabel: '8장 (2×4)', foldAxis: 'vertical', sheetGroups: 1 },
      compact: { cols: 2, rows: 5, perPage: 10, label: '10장 (2×5)', shortLabel: '10장 (2×5)', foldAxis: 'vertical', sheetGroups: 1 }
    },
    card4: {
      large: { cols: 4, rows: 2, perPage: 8, label: '8장 (4×2)', shortLabel: '8장 (4×2)', foldAxis: 'horizontal', sheetGroups: 1 },
      medium: { cols: 4, rows: 3, perPage: 12, label: '12장 (4×3)', shortLabel: '12장 (4×3)', foldAxis: 'horizontal', sheetGroups: 1 },
      compact: { cols: 4, rows: 4, perPage: 16, label: '16장 (4×4)', shortLabel: '16장 (4×4)', foldAxis: 'horizontal', sheetGroups: 1 }
    },
    sheet2: {
      large: { cols: 1, rows: 10, perPage: 10, label: '10장 (1단 10행)', shortLabel: '10행', foldAxis: null, sheetGroups: 1 },
      medium: { cols: 1, rows: 14, perPage: 14, label: '14장 (1단 14행)', shortLabel: '14행', foldAxis: null, sheetGroups: 1 },
      compact: { cols: 1, rows: 18, perPage: 18, label: '18장 (1단 18행)', shortLabel: '18행', foldAxis: null, sheetGroups: 1 }
    },
    sheet4: {
      large: { cols: 2, rows: 10, perPage: 20, label: '20장 (2단 × 10행)', shortLabel: '20장', foldAxis: null, sheetGroups: 2 },
      medium: { cols: 2, rows: 14, perPage: 28, label: '28장 (2단 × 14행)', shortLabel: '28장', foldAxis: null, sheetGroups: 2 },
      compact: { cols: 2, rows: 18, perPage: 36, label: '36장 (2단 × 18행)', shortLabel: '36장', foldAxis: null, sheetGroups: 2 }
    }
  };

  const PRACTICE_BLANK_COLS = 8;
  const MIN_PRACTICE_ROWS = 1;
  const MAX_PRACTICE_ROWS = 30;
  const DEFAULT_PRACTICE_ROWS = 10;
  const PRACTICE_MAX_LINES = 2;
  const PRACTICE_LINE_HEIGHT = 1.15;
  const PRACTICE_GRID_PRINT_HEIGHT_MM = 175;
  const PRACTICE_CELL_PADDING_Y_MM = 0.6;
  const PRACTICE_PAGE_PRINT_WIDTH_MM = 277; // A4 landscape 297mm - 20mm margins
  const PRACTICE_CELL_PADDING_X_MM = 1.2;
  const PRACTICE_FIT_SAFETY_MM = 1.1; // extra breathing room for print font hinting
  const PRACTICE_PT_PER_MM = 72 / 25.4;
  const PRACTICE_PX_PER_MM = 96 / 25.4;
  const PRACTICE_PREVIEW_CQW_PER_PT = 100 / (PRACTICE_PAGE_PRINT_WIDTH_MM * PRACTICE_PT_PER_MM);
  const PRACTICE_MIN_FONT_PT = 2.5;
  let practiceMeasureCtx = null;

  function normalizeMode(mode) {
    return (mode === 'folding' || mode === 'sheet' || mode === 'practice') ? mode : 'duplex';
  }

  function normalizePracticeRows(rows) {
    if (rows === undefined || rows === null || rows === '') return DEFAULT_PRACTICE_ROWS;
    const n = Math.floor(Number(rows));
    if (!Number.isFinite(n) || n < MIN_PRACTICE_ROWS) return DEFAULT_PRACTICE_ROWS;
    return Math.min(MAX_PRACTICE_ROWS, n);
  }

  function normalizePracticeSide(side, sideCount) {
    const count = Math.max(2, Math.min(10, Math.floor(Number(sideCount) || 2)));
    const fallback = Math.min(1, count - 1);
    if (side === undefined || side === null || side === '') return fallback;
    const n = Math.floor(Number(side));
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.min(count - 1, n);
  }

  function normalizeColumns(columns) {
    return Number(columns) === 4 ? 4 : 2;
  }

  function normalizeDensity(density) {
    return (density === 'large' || density === 'compact') ? density : 'medium';
  }

  /**
   * 출력 모드·열 수·밀도에 맞는 그리드 사양 반환
   */
  function getGridSpec(mode, columns, density, practiceRows) {
    const m = normalizeMode(mode);
    if (m === 'practice') {
      const rows = normalizePracticeRows(practiceRows);
      return {
        cols: 1 + PRACTICE_BLANK_COLS,
        rows: rows,
        perPage: rows,
        blankCols: PRACTICE_BLANK_COLS,
        orientation: 'landscape',
        label: rows + '단어 (빈칸 ' + PRACTICE_BLANK_COLS + '개)',
        shortLabel: rows + '단어',
        foldAxis: null,
        sheetGroups: 1
      };
    }
    const c = normalizeColumns(columns);
    const d = normalizeDensity(density);
    const key = m === 'sheet' ? ('sheet' + c) : ('card' + c);
    return Object.assign({}, GRID_SPECS[key][d]);
  }

  /**
   * 덱 카드를 필터 조건에 맞춰 원본 순서대로 추출 (1부터 순번 부여)
   */
  function filterCardsForPrint(deck, filter) {
    if (!deck || !Array.isArray(deck.cards)) return [];
    const f = (filter === 'unknown' || filter === 'bookmarked' || filter === 'unseen' || filter === 'known')
      ? filter
      : 'all';

    const matched = [];
    for (let i = 0; i < deck.cards.length; i++) {
      const card = deck.cards[i];
      if (!card) continue;
      if (f === 'unknown' && card.status !== 'unknown') continue;
      if (f === 'bookmarked' && !card.bookmarked) continue;
      if (f === 'unseen' && card.status === 'known') continue;
      if (f === 'unseen' && card.status === 'unknown') continue;
      if (f === 'known' && card.status !== 'known') continue;
      matched.push({
        card: card,
        cardNumber: matched.length + 1
      });
    }
    return matched;
  }

  /**
   * 양면 플래시카드 페이지 배열 생성 (홀수쪽 앞면, 짝수쪽 뒷면 미러링)
   */
  function buildDuplexPages(items, cols, rows, flipEdge) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const perPage = cols * rows;
    const isShortFlip = flipEdge === 'short';
    const pages = [];

    for (let offset = 0, chunkIdx = 0; offset < items.length; offset += perPage, chunkIdx++) {
      const frontSlots = new Array(perPage);
      for (let idx = 0; idx < perPage; idx++) {
        frontSlots[idx] = offset + idx < items.length ? items[offset + idx] : null;
      }

      const backSlots = new Array(perPage);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const srcIdx = isShortFlip
            ? ((rows - 1 - r) * cols + c)
            : (r * cols + (cols - 1 - c));
          backSlots[r * cols + c] = frontSlots[srcIdx];
        }
      }

      pages.push({
        pageNumber: chunkIdx * 2 + 1,
        side: 'front',
        slots: frontSlots,
        cols: cols,
        rows: rows
      });
      pages.push({
        pageNumber: chunkIdx * 2 + 2,
        side: 'back',
        slots: backSlots,
        cols: cols,
        rows: rows
      });
    }

    return pages;
  }

  /**
   * 동일 면 접이식 카드 페이지 배열 생성
   */
  function buildFoldingPages(items, cols, rows, foldAxis) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const perPage = cols * rows;
    const axis = foldAxis || (cols === 4 ? 'horizontal' : 'vertical');
    const pages = [];

    for (let offset = 0, pageIdx = 0; offset < items.length; offset += perPage, pageIdx++) {
      const slots = new Array(perPage);
      for (let idx = 0; idx < perPage; idx++) {
        slots[idx] = offset + idx < items.length ? items[offset + idx] : null;
      }
      pages.push({
        pageNumber: pageIdx + 1,
        side: 'folding',
        slots: slots,
        cols: cols,
        rows: rows,
        foldAxis: axis
      });
    }

    return pages;
  }

  /**
   * 2열 단어장/학습지 표 페이지 배열 생성
   */
  function buildSheetPages(items, columns, rowsPerCol) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const groups = normalizeColumns(columns) === 4 ? 2 : 1;
    const perPage = groups * rowsPerCol;
    const pages = [];

    for (let offset = 0, pageIdx = 0; offset < items.length; offset += perPage, pageIdx++) {
      const slice = items.slice(offset, offset + perPage);
      const rows = new Array(rowsPerCol);
      for (let r = 0; r < rowsPerCol; r++) {
        rows[r] = {
          left: r < slice.length ? slice[r] : null,
          right: (groups === 2 && (rowsPerCol + r) < slice.length) ? slice[rowsPerCol + r] : null
        };
      }
      pages.push({
        pageNumber: pageIdx + 1,
        side: 'sheet',
        groups: groups,
        rowsPerCol: rowsPerCol,
        rows: rows
      });
    }

    return pages;
  }

  /**
   * 연습용(빈칸8개) 페이지 배열 생성 — 마지막 페이지도 빈 행 패딩으로 행 높이 고정
   */
  function buildPracticePages(items, rowsPerPage, sideIndex) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const safeRows = normalizePracticeRows(rowsPerPage);
    const safeSide = Number.isFinite(Number(sideIndex)) && Number(sideIndex) >= 0 ? Math.floor(Number(sideIndex)) : 1;
    const pages = [];

    for (let offset = 0, pageIdx = 0; offset < items.length; offset += safeRows, pageIdx++) {
      const rows = new Array(safeRows);
      for (let r = 0; r < safeRows; r++) {
        rows[r] = offset + r < items.length ? items[offset + r] : null;
      }
      pages.push({
        pageNumber: pageIdx + 1,
        side: 'practice',
        rows: rows,
        rowsPerPage: safeRows,
        sideIndex: safeSide,
        blankCols: PRACTICE_BLANK_COLS
      });
    }

    return pages;
  }

  function normalizePracticeSingleLineText(text) {
    return String(text || '').replace(/\s*\r?\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  function getPracticeBaseFontPt(rowsPerPage) {
    const n = normalizePracticeRows(rowsPerPage);
    if (n <= 6) return 11;
    if (n <= 10) return 10;
    if (n <= 14) return 9;
    if (n <= 20) return 8;
    if (n <= 25) return 7;
    return 6.4;
  }

  function estimateVisualWidthEm(text) {
    let total = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/[\u1100-\u11FF\u3000-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF01-\uFF60]/.test(ch)) {
        total += 1.02;
      } else if (/[WM@%]/.test(ch)) {
        total += 0.85;
      } else if (/[ilI1.,:;'"!|\s\[\]()]/.test(ch)) {
        total += 0.36;
      } else if (/[A-Z0-9]/.test(ch)) {
        total += 0.64;
      } else {
        total += 0.56;
      }
    }
    return total;
  }

  function getPracticeMeasureContext() {
    if (practiceMeasureCtx) return practiceMeasureCtx;
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      const canvas = document.createElement('canvas');
      practiceMeasureCtx = canvas.getContext ? canvas.getContext('2d') : null;
      return practiceMeasureCtx;
    } catch (err) {
      return null;
    }
  }

  function getPracticeFontFamily() {
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.body && window.getComputedStyle) {
      const ff = window.getComputedStyle(document.body).fontFamily;
      if (ff) return ff;
    }
    return 'sans-serif';
  }

  function tokenizePracticeText(text) {
    const words = String(text || '').split(' ').filter(Boolean);
    const tokens = [];
    for (let i = 0; i < words.length; i++) {
      const parts = words[i].match(/[^,/\-·;]+[,/\-·;]*|[,/\-·;]+/g) || [words[i]];
      for (let j = 0; j < parts.length; j++) {
        tokens.push({
          text: parts[j],
          hasLeadingSpace: i > 0 && j === 0
        });
      }
    }
    return tokens;
  }

  function countPracticeWrappedLines(tokens, tokenWidths, charWidthsList, spaceWidth, maxLineWidth) {
    if (tokens.length === 0) return 0;
    let lines = 1;
    let currentWidth = 0;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const tokW = tokenWidths[i];
      const sp = (currentWidth > 0 && tok.hasLeadingSpace) ? spaceWidth : 0;

      if (currentWidth + sp + tokW <= maxLineWidth) {
        currentWidth += sp + tokW;
        continue;
      }

      // Current token doesn't fit on the current line
      if (tokW <= maxLineWidth) {
        if (currentWidth > 0) {
          lines++;
          if (lines > PRACTICE_MAX_LINES) return lines;
        }
        currentWidth = tokW;
        continue;
      }

      // Single token wider than maxLineWidth: break at character boundaries (overflow-wrap: anywhere)
      const chars = tok.text;
      const cWidths = charWidthsList[i];
      if (currentWidth > 0) {
        lines++;
        currentWidth = 0;
        if (lines > PRACTICE_MAX_LINES) return lines;
      }
      for (let c = 0; c < chars.length; c++) {
        const cw = cWidths[c];
        if (currentWidth > 0 && currentWidth + cw > maxLineWidth) {
          lines++;
          currentWidth = 0;
          if (lines > PRACTICE_MAX_LINES) return lines;
        }
        currentWidth += cw;
      }
    }

    return lines;
  }

  function computePracticeFontPt(text, rowsPerPage, blankCols) {
    const singleText = normalizePracticeSingleLineText(text);
    const safeRows = normalizePracticeRows(rowsPerPage);
    const basePt = getPracticeBaseFontPt(safeRows);
    if (!singleText) return basePt;

    const totalCols = 1 + (blankCols || PRACTICE_BLANK_COLS);
    const colWidthMm = PRACTICE_PAGE_PRINT_WIDTH_MM / totalCols;
    const availMm = Math.max(8, colWidthMm - (PRACTICE_CELL_PADDING_X_MM * 2) - PRACTICE_FIT_SAFETY_MM);
    const availHeightPt = Math.max(
      2,
      (PRACTICE_GRID_PRINT_HEIGHT_MM / safeRows) - (PRACTICE_CELL_PADDING_Y_MM * 2)
    ) * PRACTICE_PT_PER_MM;
    const ctx = getPracticeMeasureContext();

    let availUnit;
    let measureAtBase;
    if (ctx) {
      const basePx = basePt * (96 / 72);
      availUnit = availMm * PRACTICE_PX_PER_MM;
      ctx.font = '500 ' + basePx + 'px ' + getPracticeFontFamily();
      measureAtBase = function (str) {
        return ctx.measureText(str).width;
      };
    } else {
      availUnit = availMm * PRACTICE_PT_PER_MM;
      measureAtBase = function (str) {
        return estimateVisualWidthEm(str) * basePt;
      };
    }

    // Fast path: fits cleanly on 1 line at basePt
    if (measureAtBase(singleText) <= availUnit * 0.96 && basePt * PRACTICE_LINE_HEIGHT <= availHeightPt) {
      return basePt;
    }

    const maxTwoLinePt = Math.min(basePt, (availHeightPt / (PRACTICE_MAX_LINES * PRACTICE_LINE_HEIGHT)) * 0.96);
    if (maxTwoLinePt <= PRACTICE_MIN_FONT_PT) {
      return PRACTICE_MIN_FONT_PT;
    }

    const tokens = tokenizePracticeText(singleText);
    const spaceWidth = measureAtBase(' ');
    const tokenWidths = new Array(tokens.length);
    const charWidthsList = new Array(tokens.length);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i].text;
      tokenWidths[i] = measureAtBase(t);
      const cws = new Array(t.length);
      for (let c = 0; c < t.length; c++) {
        cws[c] = measureAtBase(t[c]);
      }
      charWidthsList[i] = cws;
    }

    function fitsAtPt(pt) {
      const scaledMaxW = availUnit * 0.95 * (basePt / pt);
      return countPracticeWrappedLines(tokens, tokenWidths, charWidthsList, spaceWidth, scaledMaxW) <= PRACTICE_MAX_LINES;
    }

    if (fitsAtPt(maxTwoLinePt)) {
      return Math.max(PRACTICE_MIN_FONT_PT, Math.floor(maxTwoLinePt * 100) / 100);
    }

    let lo = PRACTICE_MIN_FONT_PT;
    let hi = maxTwoLinePt;
    for (let iter = 0; iter < 14; iter++) {
      const mid = (lo + hi) / 2;
      if (fitsAtPt(mid)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    return Math.max(PRACTICE_MIN_FONT_PT, Math.min(basePt, Math.floor(lo * 100) / 100));
  }

  function fitPreviewPracticeTexts(containerEl) {
    if (!containerEl || typeof window === 'undefined' || !window.getComputedStyle) return;
    const cells = containerEl.querySelectorAll('.print-page-practice.is-preview .print-practice-cell.is-prompt');
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const textEl = cell.querySelector('.print-practice-text');
      if (!textEl || !textEl.textContent) continue;

      const cellCs = window.getComputedStyle(cell);
      const availW = cell.clientWidth - (parseFloat(cellCs.paddingLeft) || 0) - (parseFloat(cellCs.paddingRight) || 0) - 1;
      const availH = cell.clientHeight - (parseFloat(cellCs.paddingTop) || 0) - (parseFloat(cellCs.paddingBottom) || 0) - 0.5;
      if (availW <= 0) continue;

      const sheet = cell.closest ? cell.closest('.print-preview-sheet') : null;
      let sheetInnerW = 0;
      if (sheet) {
        const sheetCs = window.getComputedStyle(sheet);
        sheetInnerW = sheet.clientWidth - (parseFloat(sheetCs.paddingLeft) || 0) - (parseFloat(sheetCs.paddingRight) || 0);
      }

      for (let pass = 0; pass < 6; pass++) {
        const cs = window.getComputedStyle(textEl);
        const curPx = parseFloat(cs.fontSize) || 10;
        const parsedLineH = parseFloat(cs.lineHeight);
        const lineH = Number.isFinite(parsedLineH) && parsedLineH > 0 ? parsedLineH : (curPx * PRACTICE_LINE_HEIGHT);
        const limitH = availH > 0
          ? Math.min(availH, lineH * PRACTICE_MAX_LINES + 1.5)
          : (lineH * PRACTICE_MAX_LINES + 1.5);

        const rect = textEl.getBoundingClientRect();
        const textW = Math.max(textEl.scrollWidth, rect.width);
        const textH = Math.max(textEl.scrollHeight, rect.height);
        const overW = textW > availW + 0.5;
        const overH = textH > limitH;

        if (!overW && !overH) break;

        let ratio = 1;
        if (overW) {
          ratio = Math.min(ratio, (availW / textW) * 0.96);
        }
        if (overH) {
          ratio = Math.min(ratio, Math.max(0.82, Math.min(0.94, Math.sqrt(limitH / textH))));
        }

        const nextPx = Math.max(2.5, curPx * ratio);
        if (curPx - nextPx < 0.05) break;

        if (sheetInnerW > 0) {
          textEl.style.fontSize = ((nextPx / sheetInnerW) * 100).toFixed(3) + 'cqw';
        } else {
          textEl.style.fontSize = nextPx.toFixed(2) + 'px';
        }
      }
    }
  }

  function getPracticeRowTier(rowsPerPage) {
    const n = normalizePracticeRows(rowsPerPage);
    if (n <= 8) return 'p-prac-rows-lg';
    if (n <= 12) return 'p-prac-rows-md';
    if (n <= 18) return 'p-prac-rows-sm';
    return 'p-prac-rows-xs';
  }
  function getPrintTextTier(text, mode, columns, density) {
    const str = String(text || '');
    const len = str.length;
    const lines = str.split('\n').length;
    const m = normalizeMode(mode);
    const c = normalizeColumns(columns);
    const d = normalizeDensity(density);

    let factor = 1;
    if (c === 4 || m === 'folding') factor *= 0.65;
    if (d === 'compact') factor *= 0.85;

    const lgMax = Math.round(14 * factor);
    const mdMax = Math.round(42 * factor);
    const smMax = Math.round(110 * factor);

    if (len <= lgMax && lines === 1) return 'p-tier-lg';
    if (len <= mdMax && lines <= 3) return 'p-tier-md';
    if (len <= smMax && lines <= 6) return 'p-tier-sm';
    return 'p-tier-xs';
  }

  function getDeckSideInfo(deck) {
    const sideCount = deck && Number.isFinite(Number(deck.sideCount)) && Number(deck.sideCount) >= 2
      ? Math.max(2, Math.min(10, Math.floor(Number(deck.sideCount))))
      : 2;
    const defaults = sideCount === 2 ? ['앞면', '뒷면'] : [];
    if (defaults.length === 0) {
      for (let i = 0; i < sideCount; i++) defaults.push((i + 1) + '면');
    }
    const labels = new Array(sideCount);
    for (let i = 0; i < sideCount; i++) {
      const lbl = deck && Array.isArray(deck.sideLabels) && typeof deck.sideLabels[i] === 'string'
        ? deck.sideLabels[i].trim()
        : '';
      labels[i] = lbl || defaults[i];
    }
    return { sideCount: sideCount, sideLabels: labels };
  }

  function getCardSides(card, sideCount) {
    const count = Math.max(2, Math.min(10, Math.floor(Number(sideCount) || 2)));
    const src = card && Array.isArray(card.sides)
      ? card.sides
      : [card ? (card.front || '') : '', card ? (card.back || '') : ''];
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      out[i] = i < src.length && src[i] != null ? String(src[i]) : '';
    }
    return out;
  }

  function buildPagesData(deck, settings) {
    const cfg = settings || {};
    const mode = normalizeMode(cfg.mode);
    const sideInfo = getDeckSideInfo(deck);
    const columns = (mode === 'sheet' && sideInfo.sideCount >= 3) ? 2 : normalizeColumns(cfg.columns);
    const density = normalizeDensity(cfg.density);
    const items = filterCardsForPrint(deck, cfg.filter);
    const orientation = mode === 'practice' ? 'landscape' : 'portrait';

    let spec = null;
    let pages = [];
    if (mode === 'practice') {
      const practiceSide = normalizePracticeSide(cfg.practiceSide, sideInfo.sideCount);
      const practiceRows = normalizePracticeRows(cfg.practiceRows);
      spec = getGridSpec(mode, columns, density, practiceRows);
      pages = buildPracticePages(items, practiceRows, practiceSide);
    } else {
      spec = getGridSpec(mode, columns, density);
      if (mode === 'duplex') {
        pages = buildDuplexPages(items, spec.cols, spec.rows, cfg.flipEdge);
      } else if (mode === 'folding') {
        pages = buildFoldingPages(items, spec.cols, spec.rows, spec.foldAxis);
      } else {
        pages = buildSheetPages(items, columns, spec.rows);
      }
    }

    for (let i = 0; i < pages.length; i++) {
      pages[i].sideCount = sideInfo.sideCount;
      pages[i].sideLabels = sideInfo.sideLabels;
      pages[i].orientation = orientation;
    }

    return { items: items, spec: spec, pages: pages, sideInfo: sideInfo, orientation: orientation };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function createMetaBar(cardNumber, isBack, labelOverride) {
    const meta = el('div', 'print-card-meta');
    const num = el('span', 'print-card-num', '#' + cardNumber);
    const tag = el(
      'span',
      'print-face-tag ' + (isBack ? 'back' : 'front'),
      labelOverride || (isBack ? 'A · 뒷면' : 'Q · 앞면')
    );
    meta.appendChild(num);
    meta.appendChild(tag);
    return meta;
  }

  function populateCardContent(body, card, isBack, sideInfo, settings) {
    const sideCount = sideInfo && sideInfo.sideCount ? sideInfo.sideCount : 2;
    const sideLabels = sideInfo && Array.isArray(sideInfo.sideLabels) ? sideInfo.sideLabels : ['앞면', '뒷면'];
    const sides = getCardSides(card, sideCount);

    if (sideCount >= 3 && isBack) {
      const list = el('div', 'print-multi-back-list');
      for (let i = 1; i < sideCount; i++) {
        if (!sides[i].trim()) continue;
        const item = el('div', 'print-multi-item');
        item.appendChild(el('span', 'print-multi-label', sideLabels[i]));
        item.appendChild(el('span', 'print-multi-val', sides[i]));
        list.appendChild(item);
      }
      body.classList.add('is-multi-back');
      body.appendChild(list);
      return;
    }

    const text = isBack ? sides[1] : sides[0];
    const tier = getPrintTextTier(text, settings.mode, settings.columns, settings.density);
    const textEl = el('div', 'print-card-text ' + tier, text);
    body.appendChild(textEl);
  }

  function createDuplexCardElement(slot, side, settings, sideInfo) {
    if (!slot) {
      return el('div', 'print-card print-card-duplex is-empty');
    }
    const isBack = side === 'back';
    const isMulti = sideInfo && sideInfo.sideCount >= 3;
    const labelOverride = isMulti
      ? (isBack ? '2–' + sideInfo.sideCount + '면' : '1 · ' + sideInfo.sideLabels[0])
      : '';
    const cardEl = el('div', 'print-card print-card-duplex ' + (isBack ? 'is-back' : 'is-front'));
    if (settings.showMeta) {
      cardEl.appendChild(createMetaBar(slot.cardNumber, isBack, labelOverride));
    }

    const body = el('div', 'print-card-body');
    populateCardContent(body, slot.card, isBack, sideInfo, settings);
    cardEl.appendChild(body);
    return cardEl;
  }

  function createFoldingHalf(slot, isBack, settings, sideInfo) {
    const half = el('div', 'print-fold-half ' + (isBack ? 'is-back' : 'is-front'));
    const isMulti = sideInfo && sideInfo.sideCount >= 3;
    const labelOverride = isMulti
      ? (isBack ? '2–' + sideInfo.sideCount + '면' : '1 · ' + sideInfo.sideLabels[0])
      : '';
    if (settings.showMeta) {
      half.appendChild(createMetaBar(slot.cardNumber, isBack, labelOverride));
    }
    const body = el('div', 'print-card-body');
    populateCardContent(body, slot.card, isBack, sideInfo, settings);
    half.appendChild(body);
    return half;
  }

  function createFoldingCardElement(slot, foldAxis, settings, sideInfo) {
    if (!slot) {
      return el('div', 'print-card print-card-folding is-empty');
    }
    const axisClass = foldAxis === 'horizontal' ? 'fold-horizontal' : 'fold-vertical';
    const cardEl = el('div', 'print-card print-card-folding ' + axisClass);
    cardEl.appendChild(createFoldingHalf(slot, false, settings, sideInfo));
    cardEl.appendChild(createFoldingHalf(slot, true, settings, sideInfo));
    return cardEl;
  }

  function createSheetHeaderCells(tr, showMeta) {
    if (showMeta) {
      tr.appendChild(el('th', 'print-sheet-num-col', '#'));
    }
    tr.appendChild(el('th', 'print-sheet-front-col', 'Q · 앞면'));
    tr.appendChild(el('th', 'print-sheet-back-col', 'A · 뒷면'));
  }

  function appendSheetSlotCells(tr, slot, showMeta, groupClass) {
    const extra = groupClass ? (' ' + groupClass) : '';
    if (showMeta) {
      tr.appendChild(el('td', 'print-sheet-num-col' + extra, slot ? String(slot.cardNumber) : ''));
    }
    const frontTd = el('td', 'print-sheet-front-col' + extra);
    const backTd = el('td', 'print-sheet-back-col' + extra);
    if (slot) {
      frontTd.appendChild(el('div', 'print-sheet-text', slot.card.front));
      backTd.appendChild(el('div', 'print-sheet-text', slot.card.back));
    }
    tr.appendChild(frontTd);
    tr.appendChild(backTd);
  }

  function createSheetTableElement(page, settings) {
    const sideCount = page.sideCount || 2;
    const sideLabels = Array.isArray(page.sideLabels) ? page.sideLabels : ['앞면', '뒷면'];

    if (sideCount >= 3) {
      const table = el('table', 'print-sheet-table is-multi-side');
      const thead = document.createElement('thead');
      const headTr = document.createElement('tr');
      if (settings.showMeta) {
        headTr.appendChild(el('th', 'print-sheet-num-col', '#'));
      }
      for (let i = 0; i < sideCount; i++) {
        headTr.appendChild(el('th', 'print-sheet-multi-col', sideLabels[i]));
      }
      thead.appendChild(headTr);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (let r = 0; r < page.rows.length; r++) {
        const slot = page.rows[r].left;
        const tr = document.createElement('tr');
        if (!slot) tr.className = 'is-empty-row';
        if (settings.showMeta) {
          tr.appendChild(el('td', 'print-sheet-num-col', slot ? String(slot.cardNumber) : ''));
        }
        const sides = slot ? getCardSides(slot.card, sideCount) : null;
        for (let i = 0; i < sideCount; i++) {
          const td = el('td', 'print-sheet-multi-col');
          if (sides) {
            td.appendChild(el('div', 'print-sheet-text', sides[i]));
          }
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      return table;
    }

    const table = el('table', 'print-sheet-table' + (page.groups === 2 ? ' is-two-up' : ''));
    const thead = document.createElement('thead');
    const headTr = document.createElement('tr');
    createSheetHeaderCells(headTr, settings.showMeta);
    if (page.groups === 2) {
      const dividerMarker = headTr.children.length;
      createSheetHeaderCells(headTr, settings.showMeta);
      if (headTr.children[dividerMarker]) {
        headTr.children[dividerMarker].classList.add('is-group-divider');
      }
    }
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let r = 0; r < page.rows.length; r++) {
      const rowData = page.rows[r];
      const tr = document.createElement('tr');
      if (!rowData.left && !rowData.right) {
        tr.className = 'is-empty-row';
      }
      appendSheetSlotCells(tr, rowData.left, settings.showMeta, '');
      if (page.groups === 2) {
        const startIdx = tr.children.length;
        appendSheetSlotCells(tr, rowData.right, settings.showMeta, '');
        if (tr.children[startIdx]) {
          tr.children[startIdx].classList.add('is-group-divider');
        }
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return table;
  }

  function createPracticeGridElement(page, sideInfo, isPreview) {
    const blankCols = page.blankCols || PRACTICE_BLANK_COLS;
    const totalCols = 1 + blankCols;
    const grid = el('div', 'print-practice-grid ' + getPracticeRowTier(page.rowsPerPage));
    grid.style.setProperty('--practice-cols', String(totalCols));
    grid.style.setProperty('--practice-rows', String(page.rowsPerPage));

    for (let r = 0; r < page.rows.length; r++) {
      const slot = page.rows[r];
      const promptCell = el('div', 'print-practice-cell is-prompt' + (slot ? '' : ' is-empty'));
      if (slot) {
        const sides = getCardSides(slot.card, sideInfo.sideCount);
        const rawText = sides[page.sideIndex] || '';
        const singleText = normalizePracticeSingleLineText(rawText);
        const fittedPt = computePracticeFontPt(singleText, page.rowsPerPage, blankCols);
        const textEl = el('div', 'print-practice-text', singleText);
        textEl.style.fontSize = isPreview
          ? (fittedPt * PRACTICE_PREVIEW_CQW_PER_PT).toFixed(3) + 'cqw'
          : fittedPt.toFixed(2) + 'pt';
        promptCell.appendChild(textEl);
      }
      grid.appendChild(promptCell);

      for (let b = 0; b < blankCols; b++) {
        grid.appendChild(el('div', 'print-practice-cell is-blank'));
      }
    }

    return grid;
  }

  function getSideLabel(side) {
    if (side === 'front') return '앞면 (Q)';
    if (side === 'back') return '뒷면 (A)';
    if (side === 'folding') return '접이식 카드';
    if (side === 'practice') return '연습용(빈칸8개)';
    return '단어장';
  }

  /**
   * 단일 .print-page 요소 생성
   */
  function createPageElement(page, totalPages, deckName, settings, isPreview) {
    if (page.side === 'practice') {
      const practiceClasses = [
        'print-page',
        'print-page-practice',
        'is-landscape',
        isPreview ? 'is-preview' : 'is-print-output'
      ].join(' ');
      const pageEl = el('section', practiceClasses);

      const header = el('header', 'print-practice-header');
      header.appendChild(el('span', 'print-practice-title', (deckName || '플래시카드') + ' (' + page.pageNumber + ')'));
      pageEl.appendChild(header);

      const practiceWrap = el('div', 'print-practice-wrap');
      const sideInfo = {
        sideCount: page.sideCount || 2,
        sideLabels: Array.isArray(page.sideLabels) ? page.sideLabels : ['앞면', '뒷면']
      };
      practiceWrap.appendChild(createPracticeGridElement(page, sideInfo, isPreview));
      pageEl.appendChild(practiceWrap);
      return pageEl;
    }

    const classes = [
      'print-page',
      'print-page-' + page.side,
      settings.mode === 'duplex' ? 'print-page-duplex' : '',
      settings.showGuides ? 'is-guides-on' : 'is-guides-off',
      settings.showMeta ? 'is-meta-on' : 'is-meta-off',
      isPreview ? 'is-preview' : 'is-print-output'
    ].filter(Boolean).join(' ');

    const pageEl = el('section', classes);

    const header = el('header', 'print-page-header');
    header.appendChild(el('span', 'print-page-title', deckName || '플래시카드'));
    const metaRight = el(
      'span',
      'print-page-meta',
      getSideLabel(page.side) + ' · ' + page.pageNumber + ' / ' + totalPages
    );
    header.appendChild(metaRight);
    pageEl.appendChild(header);

    if (page.side === 'sheet') {
      const sheetWrap = el('div', 'print-sheet-wrap');
      sheetWrap.appendChild(createSheetTableElement(page, settings));
      pageEl.appendChild(sheetWrap);
    } else {
      const grid = el('div', 'print-grid');
      grid.style.setProperty('--print-cols', String(page.cols));
      grid.style.setProperty('--print-rows', String(page.rows));
      const sideInfo = {
        sideCount: page.sideCount || 2,
        sideLabels: Array.isArray(page.sideLabels) ? page.sideLabels : ['앞면', '뒷면']
      };
      for (let i = 0; i < page.slots.length; i++) {
        if (page.side === 'folding') {
          grid.appendChild(createFoldingCardElement(page.slots[i], page.foldAxis, settings, sideInfo));
        } else {
          grid.appendChild(createDuplexCardElement(page.slots[i], page.side, settings, sideInfo));
        }
      }
      pageEl.appendChild(grid);
    }

    // 양면 모드에서는 짧은 변(상하) 뒤집기 대칭 정렬을 위해 헤더와 동일 높이의 푸터 유지
    if (settings.mode === 'duplex') {
      const footer = el('footer', 'print-page-footer');
      const flipNote = settings.flipEdge === 'short' ? '짧은 변 넘김' : '긴 변 넘김';
      footer.appendChild(el('span', 'print-page-footer-note', '양면 인쇄 (' + flipNote + ') · ' + page.pageNumber + '쪽'));
      pageEl.appendChild(footer);
    }

    return pageEl;
  }

  /**
   * 실제 인쇄용 DocumentFragment 생성 (#print-root 주입용)
   */
  function buildPrintDocumentFragment(deck, settings) {
    const frag = document.createDocumentFragment();
    if (!deck) return frag;
    const data = buildPagesData(deck, settings);
    const totalPages = data.pages.length;
    for (let i = 0; i < totalPages; i++) {
      frag.appendChild(createPageElement(data.pages[i], totalPages, deck.name, settings, false));
    }
    return frag;
  }

  /**
   * 인쇄 모달 실시간 미니 미리보기 생성
   */
  function buildPreviewPages(deck, settings, spreadIndex) {
    const data = buildPagesData(deck, settings);
    const totalPages = data.pages.length;
    const cardCount = data.items.length;

    if (cardCount === 0 || totalPages === 0) {
      const emptyBox = el('div', 'print-preview-empty', '선택한 조건에 해당하는 카드가 없습니다.');
      return {
        element: emptyBox,
        totalPages: 0,
        spreadIndex: 0,
        totalSpreads: 0,
        rangeLabel: '0 / 0쪽',
        cardCount: 0,
        spec: data.spec,
        orientation: data.orientation
      };
    }

    const isDuplex = normalizeMode(settings.mode) === 'duplex';
    const isLandscape = data.orientation === 'landscape';
    const totalSpreads = isDuplex ? Math.ceil(totalPages / 2) : totalPages;
    const safeIdx = Math.max(0, Math.min(totalSpreads - 1, Number(spreadIndex) || 0));

    const container = el(
      'div',
      isDuplex
        ? 'print-preview-spread'
        : ('print-preview-single' + (isLandscape ? ' is-landscape' : ''))
    );
    let rangeLabel = '';

    if (isDuplex) {
      const frontPage = data.pages[safeIdx * 2];
      const backPage = data.pages[safeIdx * 2 + 1];
      const pair = [
        { page: frontPage, caption: '앞면 · ' + frontPage.pageNumber + '쪽' },
        { page: backPage, caption: '뒷면 (미러링) · ' + backPage.pageNumber + '쪽' }
      ];
      for (let i = 0; i < pair.length; i++) {
        if (!pair[i].page) continue;
        const wrap = el('div', 'print-preview-sheet-wrap');
        wrap.appendChild(el('div', 'print-preview-caption', pair[i].caption));
        const sheet = el('div', 'print-preview-sheet');
        sheet.appendChild(createPageElement(pair[i].page, totalPages, deck.name, settings, true));
        wrap.appendChild(sheet);
        container.appendChild(wrap);
      }
      rangeLabel = frontPage.pageNumber + '–' + (backPage ? backPage.pageNumber : frontPage.pageNumber) + '쪽 / 총 ' + totalPages + '쪽';
    } else {
      const singlePage = data.pages[safeIdx];
      const wrap = el('div', 'print-preview-sheet-wrap');
      const caption = singlePage.side === 'practice'
        ? ('연습용(빈칸8개) · ' + (singlePage.sideLabels[singlePage.sideIndex] || ((singlePage.sideIndex + 1) + '면')) + ' · ' + singlePage.pageNumber + '쪽')
        : (getSideLabel(singlePage.side) + ' · ' + singlePage.pageNumber + '쪽');
      wrap.appendChild(el('div', 'print-preview-caption', caption));
      const sheet = el('div', 'print-preview-sheet' + (isLandscape ? ' is-landscape' : ''));
      sheet.appendChild(createPageElement(singlePage, totalPages, deck.name, settings, true));
      wrap.appendChild(sheet);
      container.appendChild(wrap);
      rangeLabel = singlePage.pageNumber + ' / ' + totalPages + '쪽';
    }

    return {
      element: container,
      totalPages: totalPages,
      spreadIndex: safeIdx,
      totalSpreads: totalSpreads,
      rangeLabel: rangeLabel,
      cardCount: cardCount,
      spec: data.spec,
      orientation: data.orientation
    };
  }

  const api = {
    getGridSpec: getGridSpec,
    filterCardsForPrint: filterCardsForPrint,
    buildDuplexPages: buildDuplexPages,
    buildFoldingPages: buildFoldingPages,
    buildSheetPages: buildSheetPages,
    buildPracticePages: buildPracticePages,
    normalizePracticeRows: normalizePracticeRows,
    normalizePracticeSide: normalizePracticeSide,
    normalizePracticeSingleLineText: normalizePracticeSingleLineText,
    computePracticeFontPt: computePracticeFontPt,
    fitPreviewPracticeTexts: fitPreviewPracticeTexts,
    getPrintTextTier: getPrintTextTier,
    buildPagesData: buildPagesData,
    buildPrintDocumentFragment: buildPrintDocumentFragment,
    buildPreviewPages: buildPreviewPages
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Print = api;
})(typeof window !== 'undefined' ? window : globalThis);
