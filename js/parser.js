/**
 * parser.js — RFC-4180 호환 엑셀 TSV 파서 및 무손실 TXT 직렬화 모듈
 * - 엑셀 셀 내부 줄바꿈(Alt+Enter → 큰따옴표 감쌈) 및 이스케이프 따옴표("") 완벽 지원
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 */
(function (root) {
  'use strict';

  /**
   * RFC-4180 호환 TSV 텍스트를 2차원 셀 배열로 파싱합니다.
   * @param {string} rawText
   * @returns {string[][]}
   */
  function parseRawTSVRows(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      return [];
    }

    // UTF-8 BOM 제거 및 개행 통일
    const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;
    let atCellStart = true;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < text.length && text[i + 1] === '"') {
            currentCell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          currentCell += ch;
        }
        continue;
      }

      if (atCellStart && ch === '"') {
        inQuotes = true;
        atCellStart = false;
        continue;
      }

      if (ch === '\t') {
        currentRow.push(currentCell);
        currentCell = '';
        atCellStart = true;
      } else if (ch === '\n') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        atCellStart = true;
      } else {
        currentCell += ch;
        atCellStart = false;
      }
    }

    // 마지막 셀/행 처리
    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell);
      rows.push(currentRow);
    }

    return rows;
  }

  function countEffectiveColumns(rows) {
    let maxCols = 0;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      let lastNonEmpty = -1;
      for (let c = 0; c < row.length; c++) {
        if (row[c].trim() !== '') {
          lastNonEmpty = c;
        }
      }
      if (lastNonEmpty + 1 > maxCols) {
        maxCols = lastNonEmpty + 1;
      }
    }
    return maxCols;
  }

  /**
   * 비공백 행 중 가장 많은 열 수를 감지해 반환합니다.
   * @param {string} rawText
   * @returns {number}
   */
  function detectMaxColumns(rawText) {
    return countEffectiveColumns(parseRawTSVRows(rawText));
  }

  function getChunker() {
    if (root.FlashcardApp && root.FlashcardApp.Chunker) return root.FlashcardApp.Chunker;
    if (typeof require === 'function') {
      try { return require('./chunker.js'); } catch (err) { return null; }
    }
    return null;
  }

  /**
   * 엑셀/구글 시트 또는 TSV 형식의 텍스트를 파싱해 [{ sides, front, back, exampleChunks? }] 카드 배열을 반환합니다.
   * @param {string} rawText
   * @param {{ sideCount?: number, exampleSide?: number, glossSide?: number }} [options]
   * @returns {{ cards: Array<{sides: string[], front: string, back: string, exampleChunks?: Array}>, skippedRows: number, extraColumnRows: number, partialSideRows: number, detectedMaxColumns: number, chunkParsedCount: number }}
   */
  function parseExcelTSV(rawText, options) {
    const rows = parseRawTSVRows(rawText);
    if (rows.length === 0) {
      return { cards: [], skippedRows: 0, extraColumnRows: 0, partialSideRows: 0, detectedMaxColumns: 0, chunkParsedCount: 0 };
    }

    const opts = options && typeof options === 'object' ? options : {};
    const sideCount = Math.max(2, Math.min(10, Math.floor(Number(opts.sideCount) || 2)));
    const detectedMaxColumns = countEffectiveColumns(rows);
    const Chunker = getChunker();

    const cards = [];
    let skippedRows = 0;
    let extraColumnRows = 0;
    let partialSideRows = 0;
    let chunkParsedCount = 0;

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const isCompletelyBlank = row.every(function (cell) {
        return cell.trim() === '';
      });
      if (isCompletelyBlank) {
        continue;
      }

      const sides = new Array(sideCount);
      for (let i = 0; i < sideCount; i++) {
        sides[i] = i < row.length ? row[i].trim() : '';
      }

      const hasExtraNonEmpty = row.slice(sideCount).some(function (cell) {
        return cell.trim() !== '';
      });
      if (hasExtraNonEmpty) {
        extraColumnRows++;
      }

      if (sideCount === 2) {
        if (row.length < 2 || !sides[0] || !sides[1]) {
          skippedRows++;
          continue;
        }
      } else {
        const hasAnyOther = sides.slice(1).some(function (val) {
          return val !== '';
        });
        if (!sides[0] || !hasAnyOther) {
          skippedRows++;
          continue;
        }
        const hasEmptySide = sides.some(function (val) {
          return val === '';
        });
        if (hasEmptySide) {
          partialSideRows++;
        }
      }

      let exampleChunks = null;
      if (sideCount >= 3 && Chunker && typeof Chunker.parseSlashChunkPair === 'function') {
        const rawEnIdx = opts.exampleSide != null && Number.isFinite(Number(opts.exampleSide))
          ? Math.max(0, Math.min(sideCount - 1, Math.floor(Number(opts.exampleSide))))
          : 2;
        let koIdx = opts.glossSide != null && Number.isFinite(Number(opts.glossSide))
          ? Math.max(0, Math.min(sideCount - 1, Math.floor(Number(opts.glossSide))))
          : Math.min(sideCount - 1, rawEnIdx + 1);
        if (sideCount >= 5 && sides[4].indexOf('/') !== -1 && sides[koIdx].indexOf('/') === -1) {
          koIdx = 4;
        }
        if (rawEnIdx !== koIdx && sides[rawEnIdx] && sides[koIdx] && sides[koIdx].indexOf('/') !== -1) {
          const parsedPair = Chunker.parseSlashChunkPair(sides[rawEnIdx], sides[koIdx], sides[0]);
          if (parsedPair && parsedPair.chunks) {
            sides[rawEnIdx] = parsedPair.cleanEn;
            sides[koIdx] = parsedPair.cleanKo;
            exampleChunks = parsedPair.chunks;
            chunkParsedCount++;
          }
        }
      }

      const cardObj = {
        sides: sides,
        front: sides[0],
        back: sides[1] || ''
      };
      if (exampleChunks) {
        cardObj.exampleChunks = exampleChunks;
      }
      cards.push(cardObj);
    }

    return {
      cards: cards,
      skippedRows: skippedRows,
      extraColumnRows: extraColumnRows,
      partialSideRows: partialSideRows,
      detectedMaxColumns: detectedMaxColumns,
      chunkParsedCount: chunkParsedCount
    };
  }

  /**
   * 단일 셀 값을 TSV 규칙에 맞게 이스케이프합니다.
   * @param {string} value
   * @returns {string}
   */
  function escapeTSVField(value) {
    const str = value == null ? '' : String(value);
    if (/[\t\n\r"]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  /**
   * 카드 배열을 줄바꿈이 보존되는 무손실 TSV(.txt) 문자열로 직렬화합니다.
   * @param {Array<{front?: string, back?: string, sides?: string[]}>} cards
   * @param {number} [sideCount]
   * @returns {string}
   */
  function serializeToTSV(cards, sideCount) {
    if (!Array.isArray(cards) || cards.length === 0) {
      return '';
    }
    let cols = Math.floor(Number(sideCount));
    if (!Number.isFinite(cols) || cols < 2) {
      cols = 2;
      for (let i = 0; i < cards.length; i++) {
        if (cards[i] && Array.isArray(cards[i].sides) && cards[i].sides.length > cols) {
          cols = cards[i].sides.length;
        }
      }
    }
    cols = Math.max(2, Math.min(10, cols));

    return cards
      .map(function (card) {
        const sides = card && Array.isArray(card.sides)
          ? card.sides
          : [card ? (card.front || '') : '', card ? (card.back || '') : ''];
        const cells = new Array(cols);
        for (let i = 0; i < cols; i++) {
          cells[i] = escapeTSVField(i < sides.length ? sides[i] : '');
        }
        return cells.join('\t');
      })
      .join('\n');
  }

  const api = {
    detectMaxColumns: detectMaxColumns,
    parseExcelTSV: parseExcelTSV,
    escapeTSVField: escapeTSVField,
    serializeToTSV: serializeToTSV
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Parser = api;
})(typeof window !== 'undefined' ? window : globalThis);
