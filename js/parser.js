/**
 * parser.js — RFC-4180 호환 엑셀 TSV 파서 및 무손실 TXT 직렬화 모듈
 * - 엑셀 셀 내부 줄바꿈(Alt+Enter → 큰따옴표 감쌈) 및 이스케이프 따옴표("") 완벽 지원
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 */
(function (root) {
  'use strict';

  /**
   * 엑셀/구글 시트 또는 TSV 형식의 텍스트를 파싱해 [{ front, back }] 카드 배열을 반환합니다.
   * @param {string} rawText
   * @returns {{ cards: Array<{front: string, back: string}>, skippedRows: number, extraColumnRows: number }}
   */
  function parseExcelTSV(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      return { cards: [], skippedRows: 0, extraColumnRows: 0 };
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

    const cards = [];
    let skippedRows = 0;
    let extraColumnRows = 0;

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const isCompletelyBlank = row.every(function (cell) {
        return cell.trim() === '';
      });
      if (isCompletelyBlank) {
        continue;
      }

      if (row.length < 2) {
        skippedRows++;
        continue;
      }

      const front = row[0].trim();
      const back = row[1].trim();

      if (!front || !back) {
        skippedRows++;
        continue;
      }

      const hasExtraNonEmpty = row.slice(2).some(function (cell) {
        return cell.trim() !== '';
      });
      if (hasExtraNonEmpty) {
        extraColumnRows++;
      }

      cards.push({ front: front, back: back });
    }

    return {
      cards: cards,
      skippedRows: skippedRows,
      extraColumnRows: extraColumnRows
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
   * @param {Array<{front: string, back: string}>} cards
   * @returns {string}
   */
  function serializeToTSV(cards) {
    if (!Array.isArray(cards) || cards.length === 0) {
      return '';
    }
    return cards
      .map(function (card) {
        return escapeTSVField(card.front) + '\t' + escapeTSVField(card.back);
      })
      .join('\n');
  }

  const api = {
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
