/**
 * storage.js — localStorage 영속화, 멀티 덱/카드 CRUD, Fisher-Yates 셔플, 세션 관리
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'flashcard_webapp_v1';
  const VALID_STATUSES = { unseen: true, known: true, unknown: true };
  const VALID_FILTERS = { all: true, unknown: true, bookmarked: true };
  const MAX_SET_SIZE = 1000;

  function sanitizeSetSize(val) {
    const n = Math.floor(Number(val));
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(MAX_SET_SIZE, n);
  }
  const VALID_FONT_SCALES = { normal: true, large: true, xlarge: true };
  const VALID_THEMES = { light: true, dark: true };
  const MIN_SIDES = 2;
  const MAX_SIDES = 10;
  const VALID_PRESETS = { standard: true, 'vocab-4': true, custom: true };

  const DECK_PRESETS = {
    standard: {
      id: 'standard',
      sideCount: 2,
      sideLabels: ['앞면', '뒷면'],
      clozeConfig: { enabled: false, sourceSide: 0, targetSide: 2, matchInflections: true }
    },
    'vocab-4': {
      id: 'vocab-4',
      sideCount: 4,
      sideLabels: ['단어', '의미', '예문', '예문 해석'],
      clozeConfig: { enabled: true, sourceSide: 0, targetSide: 2, matchInflections: true }
    },
    custom: {
      id: 'custom',
      sideCount: 3,
      sideLabels: ['1면', '2면', '3면'],
      clozeConfig: { enabled: false, sourceSide: 0, targetSide: 2, matchInflections: true }
    }
  };

  function clampSideCount(val, fallback) {
    const n = Math.floor(Number(val));
    if (!Number.isFinite(n)) return fallback || MIN_SIDES;
    return Math.max(MIN_SIDES, Math.min(MAX_SIDES, n));
  }

  function createDefaultSideLabels(sideCount, preset) {
    const count = clampSideCount(sideCount, MIN_SIDES);
    if (preset === 'vocab-4' && count === 4) {
      return ['단어', '의미', '예문', '예문 해석'];
    }
    if (count === 2 && preset !== 'custom') {
      return ['앞면', '뒷면'];
    }
    const labels = new Array(count);
    for (let i = 0; i < count; i++) {
      labels[i] = (i + 1) + '면';
    }
    return labels;
  }

  function sanitizeClozeConfig(raw, sideCount) {
    const count = clampSideCount(sideCount, MIN_SIDES);
    const src = raw && typeof raw === 'object' ? raw : {};

    let sourceSide = Math.floor(Number(src.sourceSide));
    if (!Number.isFinite(sourceSide) || sourceSide < 0 || sourceSide >= count) {
      sourceSide = 0;
    }

    let targetSide = Math.floor(Number(src.targetSide));
    if (!Number.isFinite(targetSide) || targetSide < 0 || targetSide >= count) {
      targetSide = Math.min(2, count - 1);
    }

    if (targetSide === sourceSide) {
      targetSide = count > 2 && sourceSide !== 2 ? 2 : (sourceSide === 0 ? 1 : 0);
    }

    const enabled = Boolean(src.enabled) && count >= 3 && targetSide !== sourceSide;
    return {
      enabled: enabled,
      sourceSide: sourceSide,
      targetSide: targetSide,
      matchInflections: typeof src.matchInflections === 'boolean' ? src.matchInflections : true
    };
  }

  function sanitizeDeckSchema(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const preset = VALID_PRESETS[src.preset] ? src.preset : 'standard';
    const defaultCount = preset === 'vocab-4' ? 4 : (preset === 'custom' ? 3 : 2);
    const sideCount = src.sideCount != null ? clampSideCount(src.sideCount, defaultCount) : defaultCount;
    const defaults = createDefaultSideLabels(sideCount, preset);

    const sideLabels = new Array(sideCount);
    for (let i = 0; i < sideCount; i++) {
      const candidate = Array.isArray(src.sideLabels) && typeof src.sideLabels[i] === 'string'
        ? src.sideLabels[i].trim()
        : '';
      sideLabels[i] = candidate || defaults[i];
    }

    const clozeRaw = src.clozeConfig && typeof src.clozeConfig === 'object'
      ? src.clozeConfig
      : (preset === 'vocab-4' ? DECK_PRESETS['vocab-4'].clozeConfig : {});

    return {
      preset: preset,
      sideCount: sideCount,
      sideLabels: sideLabels,
      clozeConfig: sanitizeClozeConfig(clozeRaw, sideCount)
    };
  }

  function normalizeSidesArray(sidesOrFront, back, sideCount, shouldTrim) {
    const count = clampSideCount(sideCount, MIN_SIDES);
    const out = new Array(count);
    const source = Array.isArray(sidesOrFront)
      ? sidesOrFront
      : [sidesOrFront, back];

    for (let i = 0; i < count; i++) {
      const val = i < source.length && source[i] != null ? String(source[i]) : '';
      out[i] = shouldTrim ? val.trim() : val;
    }
    return out;
  }

  function getCardSides(card, sideCount) {
    if (!card || typeof card !== 'object') {
      return normalizeSidesArray([], '', sideCount || MIN_SIDES, false);
    }
    const count = sideCount
      ? clampSideCount(sideCount, MIN_SIDES)
      : (Array.isArray(card.sides) && card.sides.length >= MIN_SIDES ? clampSideCount(card.sides.length, MIN_SIDES) : MIN_SIDES);
    const src = Array.isArray(card.sides) ? card.sides : [card.front || '', card.back || ''];
    return normalizeSidesArray(src, '', count, false);
  }

  function getDeckSideLabels(deck) {
    const count = deck && deck.sideCount ? clampSideCount(deck.sideCount, MIN_SIDES) : MIN_SIDES;
    const preset = deck && VALID_PRESETS[deck.preset] ? deck.preset : 'standard';
    const defaults = createDefaultSideLabels(count, preset);
    if (!deck || !Array.isArray(deck.sideLabels)) return defaults;
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const lbl = typeof deck.sideLabels[i] === 'string' ? deck.sideLabels[i].trim() : '';
      out[i] = lbl || defaults[i];
    }
    return out;
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + rand;
  }

  /**
   * 원본 배열을 변경하지 않고 Fisher-Yates 알고리즘으로 무작위 섞기
   * @template T
   * @param {T[]} arr
   * @returns {T[]}
   */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function createDefaultPresentationSettings() {
    return {
      frontSec: 3,
      backSec: 2,
      autoAdvance: true,
      autoTts: false,
      loop: false,
      startFrom: 'first'
    };
  }

  function sanitizePresentationSettings(raw) {
    const defaults = createDefaultPresentationSettings();
    const src = raw && typeof raw === 'object' ? raw : {};

    function clampSec(val, fallback) {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      const clamped = Math.max(0.5, Math.min(60, n));
      return Math.round(clamped * 2) / 2;
    }

    return {
      frontSec: clampSec(src.frontSec, defaults.frontSec),
      backSec: clampSec(src.backSec, defaults.backSec),
      autoAdvance: typeof src.autoAdvance === 'boolean' ? src.autoAdvance : defaults.autoAdvance,
      autoTts: Boolean(src.autoTts),
      loop: Boolean(src.loop),
      startFrom: src.startFrom === 'current' ? 'current' : 'first'
    };
  }

  const VALID_PRINT_MODES = { duplex: true, folding: true, sheet: true, practice: true };
  const VALID_PRINT_DENSITIES = { large: true, medium: true, compact: true };
  const VALID_PRINT_FILTERS = { all: true, unknown: true, bookmarked: true, unseen: true, known: true };

  function createDefaultPrintSettings() {
    return {
      mode: 'duplex',
      flipEdge: 'long',
      columns: 2,
      density: 'medium',
      filter: 'all',
      showGuides: true,
      showMeta: true,
      practiceSide: 1,
      practiceRows: 10
    };
  }

  function sanitizePrintSettings(raw) {
    const defaults = createDefaultPrintSettings();
    const src = raw && typeof raw === 'object' ? raw : {};

    let practiceSide = defaults.practiceSide;
    if (src.practiceSide !== undefined && src.practiceSide !== null && src.practiceSide !== '') {
      const parsedSide = Number(src.practiceSide);
      if (Number.isFinite(parsedSide) && parsedSide >= 0) {
        practiceSide = Math.min(MAX_SIDES - 1, Math.floor(parsedSide));
      }
    }

    let practiceRows = defaults.practiceRows;
    if (src.practiceRows !== undefined && src.practiceRows !== null && src.practiceRows !== '') {
      const parsedRows = Number(src.practiceRows);
      if (Number.isFinite(parsedRows) && parsedRows >= 1) {
        practiceRows = Math.min(30, Math.floor(parsedRows));
      }
    }

    return {
      mode: VALID_PRINT_MODES[src.mode] ? src.mode : defaults.mode,
      flipEdge: src.flipEdge === 'short' ? 'short' : defaults.flipEdge,
      columns: Number(src.columns) === 4 ? 4 : 2,
      density: VALID_PRINT_DENSITIES[src.density] ? src.density : defaults.density,
      filter: VALID_PRINT_FILTERS[src.filter] ? src.filter : defaults.filter,
      showGuides: typeof src.showGuides === 'boolean' ? src.showGuides : defaults.showGuides,
      showMeta: typeof src.showMeta === 'boolean' ? src.showMeta : defaults.showMeta,
      practiceSide: practiceSide,
      practiceRows: practiceRows
    };
  }

  const VALID_QUIZ_COUNTS = { 0: true, 5: true, 10: true, 15: true, 20: true, 30: true };
  const VALID_MATCH_PAIRS = { 6: true, 8: true, 10: true };
  const VALID_MATCH_GOALS = { 0: true, 5: true, 10: true, 15: true, 20: true, 30: true };
  const MAX_MATCH_HISTORY = 200;
  const MAX_TEST_HISTORY = 200;
  const TOMBSTONE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
  const TOMBSTONE_MAX_ENTRIES = 500;
  const TOMBSTONE_BUCKETS = ['decks', 'folders', 'matchHistory', 'testHistory'];
  const PASS_ACTIVITIES = ['meaning', 'cloze', 'match', 'test'];
  const PASS_SCOPE_RE = /^(?:all|set:\d+:\d+)$/;

  function createDefaultDeletedItems() {
    return {
      decks: {},
      folders: {},
      matchHistory: {},
      testHistory: {}
    };
  }

  function sanitizeDeletedItems(raw) {
    const out = createDefaultDeletedItems();
    if (!raw || typeof raw !== 'object') return out;
    const cutoff = Date.now() - TOMBSTONE_MAX_AGE_MS;

    TOMBSTONE_BUCKETS.forEach(function (bucket) {
      const src = raw[bucket];
      if (!src || typeof src !== 'object' || Array.isArray(src)) return;
      const pairs = [];
      Object.keys(src).forEach(function (key) {
        if (!key || typeof key !== 'string') return;
        const ts = Number(src[key]);
        if (!Number.isFinite(ts) || ts <= 0) return;
        const rounded = Math.round(ts);
        if (rounded < cutoff) return;
        pairs.push([key, rounded]);
      });
      pairs.sort(function (a, b) { return b[1] - a[1]; });
      const limit = Math.min(pairs.length, TOMBSTONE_MAX_ENTRIES);
      for (let i = 0; i < limit; i++) {
        out[bucket][pairs[i][0]] = pairs[i][1];
      }
    });

    return out;
  }

  function recordDeletion(state, bucket, id, deletedAt) {
    if (!state || typeof state !== 'object') return false;
    if (TOMBSTONE_BUCKETS.indexOf(bucket) === -1) return false;
    const key = typeof id === 'string' ? id.trim() : '';
    if (!key) return false;
    if (!state.deletedItems || typeof state.deletedItems !== 'object') {
      state.deletedItems = createDefaultDeletedItems();
    }
    if (!state.deletedItems[bucket] || typeof state.deletedItems[bucket] !== 'object') {
      state.deletedItems[bucket] = {};
    }
    const rawTs = Number(deletedAt);
    const ts = Number.isFinite(rawTs) && rawTs > 0 ? Math.round(rawTs) : Date.now();
    const prev = Number(state.deletedItems[bucket][key]) || 0;
    state.deletedItems[bucket][key] = Math.max(prev, ts);
    return true;
  }

  function createDefaultPassCriteria() {
    return {
      meaning: { minAccuracy: 80 },
      cloze: { minAccuracy: 80 },
      match: { metric: 'totalSec', maxValue: 30 },
      test: { minAccuracy: 80 }
    };
  }

  function sanitizePassCriteria(raw) {
    const d = createDefaultPassCriteria();
    const src = raw && typeof raw === 'object' ? raw : {};

    function clampAccuracy(entry, fallback) {
      const n = Number(entry && entry.minAccuracy);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(0, Math.min(100, Math.round(n)));
    }

    const matchSrc = src.match && typeof src.match === 'object' ? src.match : {};
    const metric = matchSrc.metric === 'perPairSec' ? 'perPairSec' : 'totalSec';
    const rawMax = Number(matchSrc.maxValue);
    let maxValue;
    if (metric === 'perPairSec') {
      maxValue = Number.isFinite(rawMax) ? Math.max(0.5, Math.min(60, Math.round(rawMax * 10) / 10)) : 3.0;
    } else {
      maxValue = Number.isFinite(rawMax) ? Math.max(1, Math.min(600, Math.round(rawMax * 10) / 10)) : d.match.maxValue;
    }

    return {
      meaning: { minAccuracy: clampAccuracy(src.meaning, d.meaning.minAccuracy) },
      cloze: { minAccuracy: clampAccuracy(src.cloze, d.cloze.minAccuracy) },
      match: { metric: metric, maxValue: maxValue },
      test: { minAccuracy: clampAccuracy(src.test, d.test.minAccuracy) }
    };
  }

  function sanitizePassResultEntry(mode, raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawPlayedAt = Number(raw.playedAt);
    const playedAt = Number.isFinite(rawPlayedAt) && rawPlayedAt > 0 ? Math.round(rawPlayedAt) : Date.now();

    if (mode === 'meaning' || mode === 'cloze' || mode === 'test') {
      const acc = Number(raw.accuracy);
      const correct = Number(raw.correct);
      const total = Number(raw.total);
      if (!Number.isFinite(acc) || !Number.isFinite(total) || total < 1) return null;
      return {
        accuracy: Math.max(0, Math.min(100, Math.round(acc))),
        correct: Math.max(0, Math.round(Number.isFinite(correct) ? correct : 0)),
        total: Math.max(1, Math.round(total)),
        playedAt: playedAt
      };
    }

    if (mode === 'match') {
      const timeMs = Number(raw.timeMs);
      const pairs = Number(raw.pairs);
      if (!Number.isFinite(timeMs) || timeMs <= 0 || !Number.isFinite(pairs) || pairs < 1) return null;
      const safeTime = Math.max(100, Math.round(timeMs));
      const safePairs = Math.max(1, Math.floor(pairs));
      const rawAvg = Number(raw.avgMsPerPair);
      const avgMsPerPair = Number.isFinite(rawAvg) && rawAvg > 0 ? Math.round(rawAvg) : Math.round(safeTime / safePairs);
      const mistakes = Math.max(0, Math.floor(Number(raw.mistakes) || 0));
      return {
        timeMs: safeTime,
        pairs: safePairs,
        avgMsPerPair: avgMsPerPair,
        mistakes: mistakes,
        playedAt: playedAt
      };
    }

    return null;
  }

  function sanitizePassResults(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach(function (scopeKey) {
      if (!PASS_SCOPE_RE.test(scopeKey)) return;
      const scopeSrc = raw[scopeKey];
      if (!scopeSrc || typeof scopeSrc !== 'object') return;
      const cleanedScope = {};
      let hasAny = false;
      PASS_ACTIVITIES.forEach(function (mode) {
        const entry = sanitizePassResultEntry(mode, scopeSrc[mode]);
        if (entry) {
          cleanedScope[mode] = entry;
          hasAny = true;
        }
      });
      if (hasAny) {
        out[scopeKey] = cleanedScope;
      }
    });
    return out;
  }

  function getCurrentScopeKey(deck, filterMode) {
    if (!deck) return 'all';
    const info = getSetInfo(deck, filterMode || 'all');
    if (info.setSize > 0 && info.totalSets >= 2) {
      return 'set:' + info.setSize + ':' + info.setIndex;
    }
    return 'all';
  }

  function getEffectivePassCriteria(state, deck) {
    if (deck && deck.passCriteria && typeof deck.passCriteria === 'object') {
      return {
        source: 'deck',
        criteria: sanitizePassCriteria(deck.passCriteria)
      };
    }
    return {
      source: 'global',
      criteria: sanitizePassCriteria(state && state.settings && state.settings.passCriteria)
    };
  }

  function evaluateActivityPass(mode, record, criteria) {
    if (!record || PASS_ACTIVITIES.indexOf(mode) === -1) return 'pending';
    const c = sanitizePassCriteria(criteria);
    if (mode === 'meaning' || mode === 'cloze' || mode === 'test') {
      return record.accuracy >= c[mode].minAccuracy ? 'pass' : 'fail';
    }
    if (mode === 'match') {
      const valSec = c.match.metric === 'perPairSec'
        ? (record.avgMsPerPair / 1000)
        : (record.timeMs / 1000);
      return valSec <= c.match.maxValue ? 'pass' : 'fail';
    }
    return 'pending';
  }

  function recordActivityPassResult(deck, scopeKey, mode, rawRecord) {
    if (!deck || !PASS_SCOPE_RE.test(scopeKey) || PASS_ACTIVITIES.indexOf(mode) === -1) return null;
    const entry = sanitizePassResultEntry(mode, rawRecord);
    if (!entry) return null;
    deck.passResults = sanitizePassResults(deck.passResults);
    if (!deck.passResults[scopeKey]) {
      deck.passResults[scopeKey] = {};
    }
    deck.passResults[scopeKey][mode] = entry;
    deck.updatedAt = Date.now();
    return entry;
  }

  function setDeckPassCriteria(deck, rawCriteriaOrNull) {
    if (!deck) return false;
    deck.passCriteria = rawCriteriaOrNull && typeof rawCriteriaOrNull === 'object'
      ? sanitizePassCriteria(rawCriteriaOrNull)
      : null;
    deck.updatedAt = Date.now();
    return true;
  }

  function clearDeckPassResults(deck) {
    if (!deck) return false;
    deck.passResults = {};
    deck.updatedAt = Date.now();
    return true;
  }

  function getScopePassStatuses(state, deck, scopeKey) {
    const eff = getEffectivePassCriteria(state, deck);
    const key = PASS_SCOPE_RE.test(scopeKey) ? scopeKey : 'all';
    const scopeData = deck && deck.passResults && deck.passResults[key] ? deck.passResults[key] : {};
    const statuses = {};
    PASS_ACTIVITIES.forEach(function (mode) {
      const record = scopeData[mode] || null;
      statuses[mode] = {
        status: evaluateActivityPass(mode, record, eff.criteria),
        record: record,
        aggregated: false
      };
    });
    return {
      source: eff.source,
      criteria: eff.criteria,
      scopeKey: key,
      aggregated: false,
      statuses: statuses
    };
  }

  function getDeckPassOverview(state, deck) {
    const eff = getEffectivePassCriteria(state, deck);
    const info = getSetInfo(deck, 'all');
    if (deck && info.setSize > 0 && info.totalSets >= 2) {
      const results = deck.passResults && typeof deck.passResults === 'object' ? deck.passResults : {};
      const statuses = {};
      PASS_ACTIVITIES.forEach(function (mode) {
        let passCount = 0;
        let failCount = 0;
        let pendingCount = 0;
        for (let i = 0; i < info.totalSets; i++) {
          const sk = 'set:' + info.setSize + ':' + i;
          const rec = results[sk] && results[sk][mode] ? results[sk][mode] : null;
          const st = evaluateActivityPass(mode, rec, eff.criteria);
          if (st === 'pass') passCount++;
          else if (st === 'fail') failCount++;
          else pendingCount++;
        }
        const status = passCount === info.totalSets
          ? 'pass'
          : (failCount > 0 ? 'fail' : 'pending');
        statuses[mode] = {
          status: status,
          passCount: passCount,
          failCount: failCount,
          pendingCount: pendingCount,
          totalSets: info.totalSets,
          aggregated: true,
          record: null
        };
      });
      return {
        source: eff.source,
        criteria: eff.criteria,
        scopeKey: 'aggregated',
        aggregated: true,
        totalSets: info.totalSets,
        statuses: statuses
      };
    }
    return getScopePassStatuses(state, deck, 'all');
  }

  function createDefaultQuizSettings() {
    return {
      meaningCount: 10,
      clozeCount: 10,
      testCount: 10,
      meaningFromSide: 0,
      meaningToSide: 1,
      matchPairs: 10,
      matchGoalPairs: 10,
      lastPlayerName: '',
      autoTts: true
    };
  }

  function sanitizeQuizSettings(raw) {
    const d = createDefaultQuizSettings();
    const src = raw && typeof raw === 'object' ? raw : {};

    function pickCount(val, fallback) {
      const n = Number(val);
      return VALID_QUIZ_COUNTS[n] ? n : fallback;
    }

    const fromSide = Number.isFinite(Number(src.meaningFromSide)) && Number(src.meaningFromSide) >= 0
      ? Math.min(MAX_SIDES - 1, Math.floor(Number(src.meaningFromSide)))
      : d.meaningFromSide;
    let toSide = Number.isFinite(Number(src.meaningToSide)) && Number(src.meaningToSide) >= 0
      ? Math.min(MAX_SIDES - 1, Math.floor(Number(src.meaningToSide)))
      : d.meaningToSide;
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const matchPairs = VALID_MATCH_PAIRS[Number(src.matchPairs)] ? Number(src.matchPairs) : d.matchPairs;
    const rawGoal = Number(src.matchGoalPairs);
    const matchGoalPairs = Number.isFinite(rawGoal) && VALID_MATCH_GOALS[rawGoal] ? rawGoal : d.matchGoalPairs;
    const lastPlayerName = typeof src.lastPlayerName === 'string' ? src.lastPlayerName.trim().slice(0, 40) : '';
    const autoTts = typeof src.autoTts === 'boolean' ? src.autoTts : d.autoTts;

    return {
      meaningCount: pickCount(src.meaningCount, d.meaningCount),
      clozeCount: pickCount(src.clozeCount, d.clozeCount),
      testCount: pickCount(src.testCount, d.testCount),
      meaningFromSide: fromSide,
      meaningToSide: toSide,
      matchPairs: matchPairs,
      matchGoalPairs: matchGoalPairs,
      lastPlayerName: lastPlayerName,
      autoTts: autoTts
    };
  }

  function createDefaultMatchRecords() {
    return {
      bestTimeMs: null,
      history: []
    };
  }

  function sanitizeMatchRecords(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const best = Number(src.bestTimeMs);
    const bestTimeMs = Number.isFinite(best) && best > 0 ? Math.round(best) : null;
    const history = Array.isArray(src.history)
      ? src.history
          .map(function (entry) {
            if (!entry || typeof entry !== 'object') return null;
            const timeMs = Number(entry.timeMs);
            if (!Number.isFinite(timeMs) || timeMs <= 0) return null;
            return {
              timeMs: Math.round(timeMs),
              pairs: Math.max(1, Math.floor(Number(entry.pairs) || 6)),
              mistakes: Math.max(0, Math.floor(Number(entry.mistakes) || 0)),
              playedAt: typeof entry.playedAt === 'number' ? entry.playedAt : Date.now()
            };
          })
          .filter(Boolean)
          .slice(0, 10)
      : [];
    return { bestTimeMs: bestTimeMs, history: history };
  }

  function recordMatchResult(deck, timeMs, pairs, mistakes) {
    if (!deck) return null;
    const safeTime = Math.max(100, Math.round(Number(timeMs) || 0));
    const safePairs = Math.max(1, Math.floor(Number(pairs) || 6));
    const safeMistakes = Math.max(0, Math.floor(Number(mistakes) || 0));

    deck.matchRecords = sanitizeMatchRecords(deck.matchRecords);
    const prevBestMs = deck.matchRecords.bestTimeMs;
    const isNewBest = prevBestMs === null || safeTime < prevBestMs;
    const diffMs = prevBestMs === null ? 0 : (safeTime - prevBestMs);

    if (isNewBest) {
      deck.matchRecords.bestTimeMs = safeTime;
    }

    deck.matchRecords.history.unshift({
      timeMs: safeTime,
      pairs: safePairs,
      mistakes: safeMistakes,
      playedAt: Date.now()
    });
    if (deck.matchRecords.history.length > 10) {
      deck.matchRecords.history = deck.matchRecords.history.slice(0, 10);
    }

    deck.updatedAt = Date.now();
    return {
      isNewBest: isNewBest,
      prevBestMs: prevBestMs,
      diffMs: diffMs,
      bestTimeMs: deck.matchRecords.bestTimeMs,
      history: deck.matchRecords.history
    };
  }

  function sanitizeMatchHistoryEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawTime = Number(raw.timeMs);
    if (!Number.isFinite(rawTime) || rawTime <= 0) return null;
    const timeMs = Math.max(100, Math.round(rawTime));
    const pairs = Math.max(1, Math.floor(Number(raw.pairs) || 10));
    const mistakes = Math.max(0, Math.floor(Number(raw.mistakes) || 0));
    const rawPenalty = Number(raw.penaltyMs);
    const penaltyMs = Number.isFinite(rawPenalty) && rawPenalty >= 0
      ? Math.round(rawPenalty)
      : mistakes * 1000;
    const rawPlayedAt = Number(raw.playedAt);
    const playedAt = Number.isFinite(rawPlayedAt) && rawPlayedAt > 0 ? Math.round(rawPlayedAt) : Date.now();

    const playerName = (typeof raw.playerName === 'string' ? raw.playerName.trim().slice(0, 40) : '') || '익명';
    const deckId = typeof raw.deckId === 'string' ? raw.deckId.trim() : '';
    const deckName = typeof raw.deckName === 'string' ? raw.deckName.trim().slice(0, 80) : '';
    const rawSetLabel = typeof raw.setLabel === 'string' ? raw.setLabel.trim().slice(0, 120) : '';
    const setLabel = rawSetLabel || (deckName ? deckName + ' · 전체' : '세트 미지정');
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId('mrec');
    const avgMsPerPair = Math.max(1, Math.round(timeMs / pairs));

    return {
      id: id,
      playerName: playerName,
      deckId: deckId,
      deckName: deckName,
      setLabel: setLabel,
      pairs: pairs,
      timeMs: timeMs,
      avgMsPerPair: avgMsPerPair,
      mistakes: mistakes,
      penaltyMs: penaltyMs,
      playedAt: playedAt
    };
  }

  function sanitizeMatchHistory(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const entry = sanitizeMatchHistoryEntry(rawList[i]);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      out.push(entry);
    }
    out.sort(function (a, b) {
      return b.playedAt - a.playedAt;
    });
    return out.slice(0, MAX_MATCH_HISTORY);
  }

  function compareByTime(a, b) {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.mistakes !== b.mistakes) return a.mistakes - b.mistakes;
    return a.playedAt - b.playedAt;
  }

  function compareByAvgSpeed(a, b) {
    if (a.avgMsPerPair !== b.avgMsPerPair) return a.avgMsPerPair - b.avgMsPerPair;
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.mistakes !== b.mistakes) return a.mistakes - b.mistakes;
    return a.playedAt - b.playedAt;
  }

  function getGlobalBestMatchRecord(state, pairs) {
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    if (list.length === 0) return null;
    const p = Number(pairs);
    if (Number.isFinite(p) && p > 0) {
      const targetPairs = Math.floor(p);
      const filtered = list.filter(function (r) { return r && r.pairs === targetPairs; });
      if (filtered.length === 0) return null;
      return filtered.slice().sort(compareByTime)[0];
    }
    return list.slice().sort(compareByAvgSpeed)[0];
  }

  function getTopMatchRecords(state, limit, options) {
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const opts = options && typeof options === 'object' ? options : {};
    const filterDeckId = typeof opts.deckId === 'string' ? opts.deckId.trim() : '';
    const p = Number(opts.pairs);
    const filterPairs = Number.isFinite(p) && p > 0 ? Math.floor(p) : 0;

    const filtered = list.filter(function (r) {
      if (!r) return false;
      if (filterDeckId && r.deckId !== filterDeckId) return false;
      if (filterPairs > 0 && r.pairs !== filterPairs) return false;
      return true;
    });

    filtered.sort(filterPairs > 0 ? compareByTime : compareByAvgSpeed);
    const max = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.floor(Number(limit)) : 5;
    return filtered.slice(0, max);
  }

  function evaluateMatchRank(state, pairs, timeMs, mistakes, playedAt) {
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const targetPairs = Math.max(1, Math.floor(Number(pairs) || 10));
    const safeTime = Math.max(100, Math.round(Number(timeMs) || 0));
    const safeMistakes = Math.max(0, Math.floor(Number(mistakes) || 0));
    const safePlayedAt = Number.isFinite(Number(playedAt)) && Number(playedAt) > 0 ? Math.round(Number(playedAt)) : Date.now();

    const samePairs = list
      .filter(function (r) { return r && r.pairs === targetPairs; })
      .sort(compareByTime);

    const candidate = {
      id: '__candidate__',
      timeMs: safeTime,
      mistakes: safeMistakes,
      playedAt: safePlayedAt
    };
    const merged = samePairs.concat([candidate]).sort(compareByTime);
    const rank = merged.findIndex(function (r) { return r.id === '__candidate__'; }) + 1;

    return {
      rank: rank,
      isTop5: rank <= 5,
      existingCount: samePairs.length,
      prevBest: samePairs.length > 0 ? samePairs[0] : null,
      fifthBest: samePairs.length >= 5 ? samePairs[4] : null
    };
  }

  function addMatchHistoryRecord(state, rawEntry) {
    if (!state || typeof state !== 'object') return null;
    if (!Array.isArray(state.matchHistory)) state.matchHistory = [];

    const src = rawEntry && typeof rawEntry === 'object' ? rawEntry : {};
    const prevBest = getGlobalBestMatchRecord(state, src.pairs);
    const entry = sanitizeMatchHistoryEntry(Object.assign({}, src, {
      id: generateId('mrec'),
      playedAt: src.playedAt || Date.now()
    }));
    if (!entry) return null;

    state.matchHistory.unshift(entry);
    if (state.matchHistory.length > MAX_MATCH_HISTORY) {
      state.matchHistory = state.matchHistory.slice(0, MAX_MATCH_HISTORY);
    }

    if (state.settings && state.settings.quiz) {
      state.settings.quiz.lastPlayerName = entry.playerName;
    }

    const samePairsSorted = state.matchHistory
      .filter(function (r) { return r && r.pairs === entry.pairs; })
      .sort(compareByTime);
    const rankIdx = samePairsSorted.findIndex(function (r) { return r.id === entry.id; });
    const rankForPairs = rankIdx >= 0 ? rankIdx + 1 : samePairsSorted.length;

    return {
      entry: entry,
      isNewBestForPairs: !prevBest || entry.timeMs < prevBest.timeMs,
      prevBestForPairsMs: prevBest ? prevBest.timeMs : null,
      prevBestForPairsPlayer: prevBest ? prevBest.playerName : '',
      rankForPairs: rankForPairs,
      totalForPairs: samePairsSorted.length
    };
  }

  function deleteMatchHistoryRecord(state, recordId) {
    if (!state || !Array.isArray(state.matchHistory) || !recordId) return false;
    const before = state.matchHistory.length;
    state.matchHistory = state.matchHistory.filter(function (r) {
      return r && r.id !== recordId;
    });
    if (state.matchHistory.length !== before) {
      recordDeletion(state, 'matchHistory', recordId);
      return true;
    }
    return false;
  }

  function clearMatchHistory(state) {
    if (!state || typeof state !== 'object') return;
    if (Array.isArray(state.matchHistory) && state.matchHistory.length > 0) {
      const now = Date.now();
      state.matchHistory.forEach(function (r) {
        if (r && r.id) recordDeletion(state, 'matchHistory', r.id, now);
      });
    }
    state.matchHistory = [];
  }

  function compareTestRecords(a, b) {
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    if (b.total !== a.total) return b.total - a.total;
    if (a.avgMsPerQuestion !== b.avgMsPerQuestion) return a.avgMsPerQuestion - b.avgMsPerQuestion;
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    return a.playedAt - b.playedAt;
  }

  function sanitizeTestHistoryEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawTotal = Math.floor(Number(raw.total));
    if (!Number.isFinite(rawTotal) || rawTotal < 1) return null;
    const total = rawTotal;
    const rawCorrect = Math.floor(Number(raw.correct));
    const correct = Number.isFinite(rawCorrect) ? Math.max(0, Math.min(total, rawCorrect)) : 0;
    const rawAccuracy = Number(raw.accuracy);
    const accuracy = Number.isFinite(rawAccuracy)
      ? Math.max(0, Math.min(100, Math.round(rawAccuracy)))
      : Math.round((correct / total) * 100);
    const rawTime = Number(raw.timeMs);
    const timeMs = Number.isFinite(rawTime) && rawTime > 0 ? Math.max(100, Math.round(rawTime)) : 100;
    const avgMsPerQuestion = Math.max(1, Math.round(timeMs / total));
    const rawPlayedAt = Number(raw.playedAt);
    const playedAt = Number.isFinite(rawPlayedAt) && rawPlayedAt > 0 ? Math.round(rawPlayedAt) : Date.now();
    const rawUpdatedAt = Number(raw.updatedAt);
    const updatedAt = Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0 ? Math.round(rawUpdatedAt) : playedAt;

    const playerName = (typeof raw.playerName === 'string' ? raw.playerName.trim().slice(0, 40) : '') || '익명';
    const deckId = typeof raw.deckId === 'string' ? raw.deckId.trim() : '';
    const deckName = typeof raw.deckName === 'string' ? raw.deckName.trim().slice(0, 80) : '';
    const rawSetLabel = typeof raw.setLabel === 'string' ? raw.setLabel.trim().slice(0, 120) : '';
    const setLabel = rawSetLabel || (deckName ? deckName + ' · 전체' : '세트 미지정');
    const scopeKey = typeof raw.scopeKey === 'string' && PASS_SCOPE_RE.test(raw.scopeKey) ? raw.scopeKey : 'all';
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId('trec');

    return {
      id: id,
      playerName: playerName,
      deckId: deckId,
      deckName: deckName,
      setLabel: setLabel,
      scopeKey: scopeKey,
      correct: correct,
      total: total,
      accuracy: accuracy,
      timeMs: timeMs,
      avgMsPerQuestion: avgMsPerQuestion,
      playedAt: playedAt,
      updatedAt: updatedAt
    };
  }

  function sanitizeTestHistory(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const entry = sanitizeTestHistoryEntry(rawList[i]);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      out.push(entry);
    }
    out.sort(compareTestRecords);
    return out.slice(0, MAX_TEST_HISTORY);
  }

  function addTestHistoryRecord(state, rawEntry) {
    if (!state || typeof state !== 'object') return null;
    if (!Array.isArray(state.testHistory)) state.testHistory = [];

    const src = rawEntry && typeof rawEntry === 'object' ? rawEntry : {};
    const entry = sanitizeTestHistoryEntry(Object.assign({}, src, {
      id: generateId('trec'),
      playedAt: src.playedAt || Date.now()
    }));
    if (!entry) return null;

    state.testHistory.push(entry);
    state.testHistory.sort(compareTestRecords);
    if (state.testHistory.length > MAX_TEST_HISTORY) {
      state.testHistory = state.testHistory.slice(0, MAX_TEST_HISTORY);
    }

    if (entry.playerName !== '익명' && state.settings && state.settings.quiz) {
      state.settings.quiz.lastPlayerName = entry.playerName;
    }

    const rankIdx = state.testHistory.findIndex(function (r) { return r && r.id === entry.id; });
    const rank = rankIdx >= 0 ? rankIdx + 1 : state.testHistory.length;

    return {
      entry: entry,
      rank: rank,
      totalCount: state.testHistory.length,
      isTop5: rank > 0 && rank <= 5
    };
  }

  function updateTestHistoryPlayerName(state, recordId, playerName) {
    if (!state || !Array.isArray(state.testHistory) || !recordId) return null;
    const trimmed = typeof playerName === 'string' ? playerName.trim().slice(0, 40) : '';
    if (!trimmed) return null;
    const target = state.testHistory.find(function (r) { return r && r.id === recordId; });
    if (!target) return null;
    target.playerName = trimmed;
    target.updatedAt = Date.now();
    if (state.settings && state.settings.quiz) {
      state.settings.quiz.lastPlayerName = trimmed;
    }
    return target;
  }

  function getTopTestRecords(state, limit, deckId) {
    const list = Array.isArray(state && state.testHistory) ? state.testHistory : [];
    const filterDeckId = typeof deckId === 'string' ? deckId.trim() : '';
    const filtered = filterDeckId
      ? list.filter(function (r) { return r && r.deckId === filterDeckId; })
      : list.slice();
    filtered.sort(compareTestRecords);
    const max = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.floor(Number(limit)) : 5;
    return filtered.slice(0, max);
  }

  function deleteTestHistoryRecord(state, recordId) {
    if (!state || !Array.isArray(state.testHistory) || !recordId) return false;
    const before = state.testHistory.length;
    state.testHistory = state.testHistory.filter(function (r) {
      return r && r.id !== recordId;
    });
    if (state.testHistory.length !== before) {
      recordDeletion(state, 'testHistory', recordId);
      return true;
    }
    return false;
  }

  function clearTestHistory(state) {
    if (!state || typeof state !== 'object') return;
    if (Array.isArray(state.testHistory) && state.testHistory.length > 0) {
      const now = Date.now();
      state.testHistory.forEach(function (r) {
        if (r && r.id) recordDeletion(state, 'testHistory', r.id, now);
      });
    }
    state.testHistory = [];
  }

  function createDefaultState() {
    return {
      version: 1,
      activeDeckId: null,
      folders: [],
      decks: [],
      matchHistory: [],
      testHistory: [],
      deletedItems: createDefaultDeletedItems(),
      settings: {
        fontScale: 'large',
        theme: 'light',
        sidebarCollapsed: false,
        archivesCollapsed: true,
        cardAutoTts: false,
        showChunkGloss: true,
        ttsLangFront: 'auto',
        ttsLangBack: 'auto',
        ttsRate: 1.0,
        presentation: createDefaultPresentationSettings(),
        print: createDefaultPrintSettings(),
        quiz: createDefaultQuizSettings(),
        passCriteria: createDefaultPassCriteria()
      }
    };
  }

  function sanitizeFolder(rawFolder) {
    if (!rawFolder || typeof rawFolder !== 'object') return null;
    const name = typeof rawFolder.name === 'string' ? rawFolder.name.trim() : '';
    if (!name) return null;
    return {
      id: typeof rawFolder.id === 'string' && rawFolder.id.trim() ? rawFolder.id.trim() : generateId('folder'),
      name: name,
      collapsed: Boolean(rawFolder.collapsed),
      updatedAt: typeof rawFolder.updatedAt === 'number' && Number.isFinite(rawFolder.updatedAt) && rawFolder.updatedAt > 0
        ? Math.round(rawFolder.updatedAt)
        : 0
    };
  }

  function sanitizeFaceOrder(rawOrder, sideCount) {
    if (!Array.isArray(rawOrder) || rawOrder.length === 0) return null;
    const count = clampSideCount(sideCount, MIN_SIDES);
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawOrder.length; i++) {
      const n = Number(rawOrder[i]);
      if (!Number.isFinite(n)) continue;
      const idx = Math.floor(n);
      if (idx < 0 || idx >= count || seen.has(idx)) continue;
      seen.add(idx);
      out.push(idx);
    }
    return out.length > 0 ? out : null;
  }

  function createDefaultSession(cardIds) {
    return {
      order: Array.isArray(cardIds) ? cardIds.slice() : [],
      index: 0,
      faceIndex: 0,
      clozeRevealed: false,
      glossRevealed: false,
      isFlipped: false,
      reverseMode: false,
      faceOrder: null,
      filterMode: 'all',
      setSize: 0,
      setIndex: 0,
      isShuffled: false,
      isCompleted: false
    };
  }

  function sanitizeExampleChunks(raw) {
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const out = [];
    for (let i = 0; i < raw.length && out.length < 30; i++) {
      const item = raw[i];
      if (!item || typeof item !== 'object') continue;
      const en = typeof item.en === 'string' ? item.en.replace(/\s+/g, ' ').trim() : '';
      const ko = typeof item.ko === 'string' ? item.ko.replace(/\s+/g, ' ').trim() : '';
      if (!en && !ko) continue;
      const role = typeof item.role === 'string' && item.role.trim()
        ? item.role.trim().slice(0, 10)
        : 'M';
      out.push({ en: en, ko: ko, role: role });
    }
    return out.length > 0 ? out : null;
  }

  function sanitizeCard(rawCard, sideCount) {
    if (!rawCard || typeof rawCard !== 'object') return null;
    const count = sideCount
      ? clampSideCount(sideCount, MIN_SIDES)
      : (Array.isArray(rawCard.sides) && rawCard.sides.length >= MIN_SIDES ? clampSideCount(rawCard.sides.length, MIN_SIDES) : MIN_SIDES);
    const source = Array.isArray(rawCard.sides)
      ? rawCard.sides
      : [typeof rawCard.front === 'string' ? rawCard.front : '', typeof rawCard.back === 'string' ? rawCard.back : ''];
    const sides = normalizeSidesArray(source, '', count, false);
    const hasAnyContent = sides.some(function (val) { return val.trim() !== ''; });
    if (!hasAnyContent) return null;

    const card = {
      id: typeof rawCard.id === 'string' && rawCard.id ? rawCard.id : generateId('card'),
      sides: sides,
      front: sides[0],
      back: sides[1] || '',
      status: VALID_STATUSES[rawCard.status] ? rawCard.status : 'unseen',
      bookmarked: Boolean(rawCard.bookmarked)
    };
    const chunks = sanitizeExampleChunks(rawCard.exampleChunks);
    if (chunks) {
      card.exampleChunks = chunks;
    }
    return card;
  }

  function sanitizeDeck(rawDeck) {
    if (!rawDeck || typeof rawDeck !== 'object') return null;

    // 기존 저장본/카드에서 sideCount 추론
    let inferredSideCount = MIN_SIDES;
    if (rawDeck.sideCount != null && Number.isFinite(Number(rawDeck.sideCount))) {
      inferredSideCount = clampSideCount(rawDeck.sideCount, MIN_SIDES);
    } else if (Array.isArray(rawDeck.cards)) {
      for (let i = 0; i < rawDeck.cards.length; i++) {
        const c = rawDeck.cards[i];
        if (c && Array.isArray(c.sides) && c.sides.length > inferredSideCount) {
          inferredSideCount = clampSideCount(c.sides.length, MIN_SIDES);
        }
      }
    }

    const schema = sanitizeDeckSchema({
      preset: rawDeck.preset,
      sideCount: rawDeck.sideCount != null ? rawDeck.sideCount : (rawDeck.preset === 'vocab-4' ? 4 : inferredSideCount),
      sideLabels: rawDeck.sideLabels,
      clozeConfig: rawDeck.clozeConfig
    });

    const cards = Array.isArray(rawDeck.cards)
      ? rawDeck.cards.map(function (c) { return sanitizeCard(c, schema.sideCount); }).filter(Boolean)
      : [];
    const cardIdSet = new Set(cards.map(function (c) { return c.id; }));

    const rawSession = rawDeck.session && typeof rawDeck.session === 'object' ? rawDeck.session : {};
    const filterMode = VALID_FILTERS[rawSession.filterMode] ? rawSession.filterMode : 'all';
    const setSize = sanitizeSetSize(rawSession.setSize);
    const setIndex = Number.isFinite(Number(rawSession.setIndex)) && Number(rawSession.setIndex) >= 0
      ? Math.floor(Number(rawSession.setIndex))
      : 0;

    let order = Array.isArray(rawSession.order)
      ? rawSession.order.filter(function (id) { return cardIdSet.has(id); })
      : [];

    // 중복 제거
    const seen = new Set();
    order = order.filter(function (id) {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    if (order.length === 0 && cards.length > 0 && filterMode === 'all') {
      order = cards.map(function (c) { return c.id; });
    }

    let index = typeof rawSession.index === 'number' && Number.isFinite(rawSession.index)
      ? Math.floor(rawSession.index)
      : 0;
    if (order.length === 0) {
      index = 0;
    } else if (index < 0) {
      index = 0;
    } else if (index >= order.length) {
      index = order.length - 1;
    }

    let faceIndex = typeof rawSession.faceIndex === 'number' && Number.isFinite(rawSession.faceIndex)
      ? Math.floor(rawSession.faceIndex)
      : (rawSession.isFlipped ? 1 : 0);
    if (faceIndex < 0) faceIndex = 0;
    if (faceIndex >= schema.sideCount) faceIndex = schema.sideCount - 1;
    const faceOrder = sanitizeFaceOrder(rawSession.faceOrder, schema.sideCount);

    return {
      id: typeof rawDeck.id === 'string' && rawDeck.id ? rawDeck.id : generateId('deck'),
      name: typeof rawDeck.name === 'string' && rawDeck.name.trim() ? rawDeck.name.trim() : '새 덱',
      folderId: typeof rawDeck.folderId === 'string' && rawDeck.folderId.trim() ? rawDeck.folderId.trim() : null,
      archived: Boolean(rawDeck.archived),
      setsCollapsed: Boolean(rawDeck.setsCollapsed),
      preset: schema.preset,
      sideCount: schema.sideCount,
      sideLabels: schema.sideLabels,
      clozeConfig: schema.clozeConfig,
      createdAt: typeof rawDeck.createdAt === 'number' ? rawDeck.createdAt : Date.now(),
      updatedAt: typeof rawDeck.updatedAt === 'number' ? rawDeck.updatedAt : Date.now(),
      matchRecords: sanitizeMatchRecords(rawDeck.matchRecords),
      passCriteria: rawDeck.passCriteria && typeof rawDeck.passCriteria === 'object'
        ? sanitizePassCriteria(rawDeck.passCriteria)
        : null,
      passResults: sanitizePassResults(rawDeck.passResults),
      cards: cards,
      session: {
        order: order,
        index: index,
        faceIndex: faceIndex,
        clozeRevealed: Boolean(rawSession.clozeRevealed),
        glossRevealed: Boolean(rawSession.glossRevealed),
        isFlipped: faceIndex > 0,
        reverseMode: faceOrder ? false : Boolean(rawSession.reverseMode),
        faceOrder: faceOrder,
        filterMode: filterMode,
        setSize: setSize,
        setIndex: setIndex,
        isShuffled: Boolean(rawSession.isShuffled),
        isCompleted: order.length > 0 ? Boolean(rawSession.isCompleted) : false
      }
    };
  }

  function loadState() {
    const fallback = createDefaultState();
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const folders = Array.isArray(parsed.folders)
        ? parsed.folders.map(sanitizeFolder).filter(Boolean)
        : [];
      const folderIdSet = new Set(folders.map(function (f) { return f.id; }));

      const decks = Array.isArray(parsed.decks)
        ? parsed.decks.map(sanitizeDeck).filter(Boolean).map(function (deck) {
            if (deck.folderId && !folderIdSet.has(deck.folderId)) {
              deck.folderId = null;
            }
            return deck;
          })
        : [];

      let activeDeckId = typeof parsed.activeDeckId === 'string' ? parsed.activeDeckId : null;
      if (activeDeckId && !decks.some(function (d) { return d.id === activeDeckId; })) {
        const firstActive = decks.find(function (d) { return !d.archived; });
        activeDeckId = firstActive ? firstActive.id : (decks.length > 0 ? decks[0].id : null);
      } else if (!activeDeckId && decks.length > 0) {
        const firstActive = decks.find(function (d) { return !d.archived; });
        activeDeckId = firstActive ? firstActive.id : decks[0].id;
      }

      const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
      const rate = Number(rawSettings.ttsRate);

      let matchHistory;
      if (Array.isArray(parsed.matchHistory)) {
        matchHistory = sanitizeMatchHistory(parsed.matchHistory);
      } else {
        const migrated = [];
        decks.forEach(function (deck) {
          const hist = deck && deck.matchRecords && Array.isArray(deck.matchRecords.history)
            ? deck.matchRecords.history
            : [];
          hist.forEach(function (entry) {
            if (!entry || typeof entry !== 'object') return;
            const mistakes = Math.max(0, Math.floor(Number(entry.mistakes) || 0));
            migrated.push({
              playerName: '기존 기록',
              deckId: deck.id,
              deckName: deck.name,
              setLabel: deck.name + ' · 전체',
              pairs: entry.pairs,
              timeMs: entry.timeMs,
              mistakes: mistakes,
              penaltyMs: mistakes * 1000,
              playedAt: entry.playedAt
            });
          });
        });
        matchHistory = sanitizeMatchHistory(migrated);
      }

      return {
        version: 1,
        activeDeckId: activeDeckId,
        folders: folders,
        decks: decks,
        matchHistory: matchHistory,
        testHistory: sanitizeTestHistory(parsed.testHistory),
        deletedItems: sanitizeDeletedItems(parsed.deletedItems),
        settings: {
          fontScale: VALID_FONT_SCALES[rawSettings.fontScale] ? rawSettings.fontScale : 'large',
          theme: VALID_THEMES[rawSettings.theme] ? rawSettings.theme : 'light',
          sidebarCollapsed: Boolean(rawSettings.sidebarCollapsed),
          archivesCollapsed: typeof rawSettings.archivesCollapsed === 'boolean' ? rawSettings.archivesCollapsed : true,
          cardAutoTts: Boolean(rawSettings.cardAutoTts),
          showChunkGloss: typeof rawSettings.showChunkGloss === 'boolean' ? rawSettings.showChunkGloss : true,
          ttsLangFront: typeof rawSettings.ttsLangFront === 'string' ? rawSettings.ttsLangFront : 'auto',
          ttsLangBack: typeof rawSettings.ttsLangBack === 'string' ? rawSettings.ttsLangBack : 'auto',
          ttsRate: Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0 ? rate : 1.0,
          presentation: sanitizePresentationSettings(rawSettings.presentation),
          print: sanitizePrintSettings(rawSettings.print),
          quiz: sanitizeQuizSettings(rawSettings.quiz),
          passCriteria: sanitizePassCriteria(rawSettings.passCriteria)
        }
      };
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      if (typeof localStorage === 'undefined') return { ok: false, error: 'localStorage unavailable' };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Storage save failed' };
    }
  }

  function getActiveDeck(state) {
    if (!state || !Array.isArray(state.decks) || !state.activeDeckId) return null;
    for (let i = 0; i < state.decks.length; i++) {
      if (state.decks[i].id === state.activeDeckId) return state.decks[i];
    }
    return null;
  }

  function getCardById(deck, cardId) {
    if (!deck || !Array.isArray(deck.cards)) return null;
    for (let i = 0; i < deck.cards.length; i++) {
      if (deck.cards[i].id === cardId) return deck.cards[i];
    }
    return null;
  }

  function getSetInfo(deck, filterMode) {
    if (!deck || !Array.isArray(deck.cards)) {
      return { totalFiltered: 0, setSize: 0, totalSets: 1, setIndex: 0, start: 0, end: 0, allIds: [], activeIds: [] };
    }
    const mode = VALID_FILTERS[filterMode] ? filterMode : (deck.session ? deck.session.filterMode : 'all');
    const allIds = deck.cards
      .filter(function (card) {
        if (mode === 'unknown') return card.status === 'unknown';
        if (mode === 'bookmarked') return card.bookmarked === true;
        return true;
      })
      .map(function (card) { return card.id; });

    const setSize = deck.session ? sanitizeSetSize(deck.session.setSize) : 0;

    if (setSize > 0 && allIds.length > 0) {
      const totalSets = Math.max(1, Math.ceil(allIds.length / setSize));
      const rawIdx = deck.session && Number.isFinite(Number(deck.session.setIndex)) ? Math.floor(Number(deck.session.setIndex)) : 0;
      const setIndex = Math.max(0, Math.min(totalSets - 1, rawIdx));
      if (deck.session) deck.session.setIndex = setIndex;
      const start = setIndex * setSize;
      const end = Math.min(allIds.length, start + setSize);
      return {
        totalFiltered: allIds.length,
        setSize: setSize,
        totalSets: totalSets,
        setIndex: setIndex,
        start: start,
        end: end,
        allIds: allIds,
        activeIds: allIds.slice(start, end)
      };
    }

    return {
      totalFiltered: allIds.length,
      setSize: setSize,
      totalSets: 1,
      setIndex: 0,
      start: 0,
      end: allIds.length,
      allIds: allIds,
      activeIds: allIds
    };
  }

  function getFilteredCardIds(deck, filterMode) {
    return getSetInfo(deck, filterMode).activeIds;
  }

  function getDeckSetSummaries(deck, filterMode) {
    const info = getSetInfo(deck, filterMode);
    if (!deck || info.setSize <= 0 || info.totalFiltered <= 0 || info.totalSets < 2) {
      return [];
    }
    const cardMap = new Map();
    for (let i = 0; i < deck.cards.length; i++) {
      cardMap.set(deck.cards[i].id, deck.cards[i]);
    }
    const summaries = [];
    for (let i = 0; i < info.totalSets; i++) {
      const startIdx = i * info.setSize;
      const endIdx = Math.min(info.totalFiltered, startIdx + info.setSize);
      let known = 0;
      let unknown = 0;
      let bookmarked = 0;
      for (let j = startIdx; j < endIdx; j++) {
        const card = cardMap.get(info.allIds[j]);
        if (!card) continue;
        if (card.status === 'known') known++;
        else if (card.status === 'unknown') unknown++;
        if (card.bookmarked) bookmarked++;
      }
      summaries.push({
        index: i,
        start: startIdx + 1,
        end: endIdx,
        total: endIdx - startIdx,
        known: known,
        unknown: unknown,
        bookmarked: bookmarked,
        isActive: i === info.setIndex
      });
    }
    return summaries;
  }

  /**
   * 현재 필터 모드에 맞춰 학습 큐를 재구성합니다.
   * @param {object} deck
   * @param {{ preserveOrder?: boolean, shuffle?: boolean }} [options]
   */
  function rebuildSessionOrder(deck, options) {
    const opts = options || {};
    const ids = getFilteredCardIds(deck, deck.session.filterMode);

    if (opts.shuffle) {
      deck.session.order = shuffleArray(ids);
      deck.session.isShuffled = true;
      deck.session.index = 0;
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
      deck.session.isCompleted = false;
      return;
    }

    if (opts.preserveOrder && deck.session.isShuffled) {
      const idSet = new Set(ids);
      const existing = deck.session.order.filter(function (id) { return idSet.has(id); });
      const existingSet = new Set(existing);
      const newlyAdded = ids.filter(function (id) { return !existingSet.has(id); });
      deck.session.order = existing.concat(newlyAdded);
    } else {
      deck.session.order = ids;
      deck.session.isShuffled = false;
      deck.session.index = 0;
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
      deck.session.isCompleted = false;
    }

    if (deck.session.order.length === 0) {
      deck.session.index = 0;
      deck.session.isCompleted = false;
    } else if (deck.session.index >= deck.session.order.length) {
      deck.session.index = deck.session.order.length - 1;
    }
  }

  function isValidCardSides(sides) {
    if (!Array.isArray(sides) || sides.length < MIN_SIDES) return false;
    if (!sides[0] || !sides[0].trim()) return false;
    for (let i = 1; i < sides.length; i++) {
      if (sides[i] && sides[i].trim()) return true;
    }
    return false;
  }

  function createDeck(state, name, parsedCards, folderId, schemaOptions) {
    const now = Date.now();
    const schema = sanitizeDeckSchema(schemaOptions);
    const cards = Array.isArray(parsedCards)
      ? parsedCards.map(function (item) {
          const src = item && Array.isArray(item.sides)
            ? item.sides
            : [item ? item.front : '', item ? item.back : ''];
          const sides = normalizeSidesArray(src, '', schema.sideCount, true);
          if (!isValidCardSides(sides)) return null;
          const card = {
            id: generateId('card'),
            sides: sides,
            front: sides[0],
            back: sides[1] || '',
            status: 'unseen',
            bookmarked: false
          };
          const chunks = item && sanitizeExampleChunks(item.exampleChunks);
          if (chunks) card.exampleChunks = chunks;
          return card;
        }).filter(Boolean)
      : [];

    const folders = Array.isArray(state.folders) ? state.folders : [];
    const validFolderId = typeof folderId === 'string' && folders.some(function (f) { return f.id === folderId; })
      ? folderId
      : null;

    const deck = {
      id: generateId('deck'),
      name: (name || '').trim() || '새 덱 ' + (state.decks.length + 1),
      folderId: validFolderId,
      archived: false,
      setsCollapsed: false,
      preset: schema.preset,
      sideCount: schema.sideCount,
      sideLabels: schema.sideLabels,
      clozeConfig: schema.clozeConfig,
      createdAt: now,
      updatedAt: now,
      matchRecords: createDefaultMatchRecords(),
      passCriteria: null,
      passResults: {},
      cards: cards,
      session: createDefaultSession(cards.map(function (c) { return c.id; }))
    };

    state.decks.push(deck);
    state.activeDeckId = deck.id;
    return deck;
  }

  function updateDeckSchema(deck, schemaOptions) {
    if (!deck) return false;
    const schema = sanitizeDeckSchema(schemaOptions);
    deck.preset = schema.preset;
    deck.sideCount = schema.sideCount;
    deck.sideLabels = schema.sideLabels;
    deck.clozeConfig = schema.clozeConfig;

    if (Array.isArray(deck.cards)) {
      deck.cards.forEach(function (card) {
        const sides = getCardSides(card, schema.sideCount);
        card.sides = sides;
        card.front = sides[0];
        card.back = sides[1] || '';
      });
    }

    if (deck.session) {
      deck.session.faceOrder = sanitizeFaceOrder(deck.session.faceOrder, schema.sideCount);
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
    }
    deck.updatedAt = Date.now();
    return true;
  }

  function createFolder(state, name) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (!trimmed) return null;
    if (!Array.isArray(state.folders)) state.folders = [];
    const folder = {
      id: generateId('folder'),
      name: trimmed,
      collapsed: false,
      updatedAt: Date.now()
    };
    state.folders.push(folder);
    return folder;
  }

  function renameFolder(state, folderId, newName) {
    const trimmed = typeof newName === 'string' ? newName.trim() : '';
    if (!trimmed || !Array.isArray(state.folders)) return false;
    for (let i = 0; i < state.folders.length; i++) {
      if (state.folders[i].id === folderId) {
        state.folders[i].name = trimmed;
        state.folders[i].updatedAt = Date.now();
        return true;
      }
    }
    return false;
  }

  function deleteFolder(state, folderId) {
    if (!Array.isArray(state.folders)) return false;
    const idx = state.folders.findIndex(function (f) { return f.id === folderId; });
    if (idx === -1) return false;
    state.folders.splice(idx, 1);
    recordDeletion(state, 'folders', folderId);

    const now = Date.now();
    if (Array.isArray(state.decks)) {
      state.decks.forEach(function (deck) {
        if (deck.folderId === folderId) {
          deck.folderId = null;
          deck.updatedAt = now;
        }
      });
    }
    return true;
  }

  function toggleFolderCollapsed(state, folderId) {
    if (!Array.isArray(state.folders)) return false;
    for (let i = 0; i < state.folders.length; i++) {
      if (state.folders[i].id === folderId) {
        state.folders[i].collapsed = !state.folders[i].collapsed;
        return true;
      }
    }
    return false;
  }

  function setDeckFolder(state, deckId, folderId) {
    if (!state || !Array.isArray(state.decks)) return false;
    const folders = Array.isArray(state.folders) ? state.folders : [];
    const validFolderId = typeof folderId === 'string' && folders.some(function (f) { return f.id === folderId; })
      ? folderId
      : null;

    for (let i = 0; i < state.decks.length; i++) {
      if (state.decks[i].id === deckId) {
        if ((state.decks[i].folderId || null) !== validFolderId) {
          state.decks[i].folderId = validFolderId;
          state.decks[i].updatedAt = Date.now();
        }
        return true;
      }
    }
    return false;
  }

  function pickFallbackActiveDeckId(state, excludeDeckId) {
    if (!state || !Array.isArray(state.decks)) return null;
    const idx = state.decks.findIndex(function (d) { return d.id === excludeDeckId; });
    const startIdx = idx >= 0 ? idx : 0;
    for (let i = startIdx + 1; i < state.decks.length; i++) {
      if (state.decks[i].id !== excludeDeckId && !state.decks[i].archived) {
        return state.decks[i].id;
      }
    }
    for (let i = startIdx - 1; i >= 0; i--) {
      if (state.decks[i].id !== excludeDeckId && !state.decks[i].archived) {
        return state.decks[i].id;
      }
    }
    return null;
  }

  function setDeckArchived(state, deckId, archived) {
    if (!state || !Array.isArray(state.decks)) {
      return { ok: false, changed: false, activeChanged: false };
    }
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) {
      return { ok: false, changed: false, activeChanged: false };
    }
    const nextVal = Boolean(archived);
    if (Boolean(deck.archived) === nextVal) {
      return { ok: true, changed: false, activeChanged: false, deck: deck };
    }
    // 보관 시에도 원래 folderId를 유지하여 복원 시 원래 폴더로 복귀
    deck.archived = nextVal;
    deck.updatedAt = Date.now();
    let activeChanged = false;
    if (nextVal && state.activeDeckId === deckId) {
      const fallbackId = pickFallbackActiveDeckId(state, deckId);
      if (fallbackId) {
        state.activeDeckId = fallbackId;
        activeChanged = true;
      }
    }
    return { ok: true, changed: true, activeChanged: activeChanged, deck: deck };
  }

  function toggleDeckSetsCollapsed(state, deckId) {
    if (!state || !Array.isArray(state.decks)) return false;
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) return false;
    deck.setsCollapsed = !Boolean(deck.setsCollapsed);
    return true;
  }

  function moveDeckByStep(state, deckId, delta) {
    if (!state || !Array.isArray(state.decks) || (delta !== -1 && delta !== 1)) return false;
    const currentIdx = state.decks.findIndex(function (d) { return d.id === deckId; });
    if (currentIdx === -1) return false;
    const isArchived = Boolean(state.decks[currentIdx].archived);
    const targetFolderId = state.decks[currentIdx].folderId || null;

    const groupIndices = [];
    for (let i = 0; i < state.decks.length; i++) {
      const d = state.decks[i];
      if (isArchived) {
        if (Boolean(d.archived)) groupIndices.push(i);
      } else {
        if (!d.archived && (d.folderId || null) === targetFolderId) {
          groupIndices.push(i);
        }
      }
    }

    const posInGroup = groupIndices.indexOf(currentIdx);
    const swapPos = posInGroup + delta;
    if (swapPos < 0 || swapPos >= groupIndices.length) return false;

    const otherIdx = groupIndices[swapPos];
    const tmp = state.decks[currentIdx];
    state.decks[currentIdx] = state.decks[otherIdx];
    state.decks[otherIdx] = tmp;
    return true;
  }

  function moveDeckToTarget(state, draggedDeckId, targetDeckId, targetFolderId, options) {
    if (!state || !Array.isArray(state.decks) || !draggedDeckId) return false;
    const opts = options && typeof options === 'object' ? options : {};
    const draggedIdx = state.decks.findIndex(function (d) { return d.id === draggedDeckId; });
    if (draggedIdx === -1) return false;

    if (targetDeckId && draggedDeckId === targetDeckId) return false;

    const folders = Array.isArray(state.folders) ? state.folders : [];
    const resolveFolderId = function (fid) {
      return typeof fid === 'string' && folders.some(function (f) { return f.id === fid; }) ? fid : null;
    };

    const draggedDeck = state.decks[draggedIdx];
    const prevArchived = Boolean(draggedDeck.archived);

    if (targetDeckId) {
      const targetIdxBefore = state.decks.findIndex(function (d) { return d.id === targetDeckId; });
      if (targetIdxBefore === -1) return false;
      const targetDeck = state.decks[targetIdxBefore];
      const targetArchived = Boolean(targetDeck.archived);
      const movingDown = draggedIdx < targetIdxBefore;

      state.decks.splice(draggedIdx, 1);
      const targetIdxAfter = state.decks.findIndex(function (d) { return d.id === targetDeckId; });
      const insertIdx = movingDown ? targetIdxAfter + 1 : targetIdxAfter;

      if (prevArchived !== targetArchived) {
        draggedDeck.archived = targetArchived;
        draggedDeck.updatedAt = Date.now();
      }
      if (!targetArchived) {
        const nextFolderId = targetDeck.folderId || null;
        if ((draggedDeck.folderId || null) !== nextFolderId) {
          draggedDeck.folderId = nextFolderId;
          draggedDeck.updatedAt = Date.now();
        }
      }
      state.decks.splice(insertIdx, 0, draggedDeck);
      if (targetArchived && state.activeDeckId === draggedDeck.id) {
        const fallbackId = pickFallbackActiveDeckId(state, draggedDeck.id);
        if (fallbackId) state.activeDeckId = fallbackId;
      }
      return true;
    }

    const nextArchived = typeof opts.archived === 'boolean' ? opts.archived : false;
    state.decks.splice(draggedIdx, 1);

    if (nextArchived) {
      if (!prevArchived) {
        draggedDeck.archived = true;
        draggedDeck.updatedAt = Date.now();
      }
      let lastArchivedIdx = -1;
      for (let i = 0; i < state.decks.length; i++) {
        if (Boolean(state.decks[i].archived)) lastArchivedIdx = i;
      }
      const insertAt = lastArchivedIdx !== -1 ? lastArchivedIdx + 1 : state.decks.length;
      state.decks.splice(insertAt, 0, draggedDeck);
      if (state.activeDeckId === draggedDeck.id) {
        const fallbackId = pickFallbackActiveDeckId(state, draggedDeck.id);
        if (fallbackId) state.activeDeckId = fallbackId;
      }
      return true;
    }

    const resolvedFolder = resolveFolderId(targetFolderId);
    if (prevArchived || (draggedDeck.folderId || null) !== resolvedFolder) {
      draggedDeck.archived = false;
      draggedDeck.folderId = resolvedFolder;
      draggedDeck.updatedAt = Date.now();
    }

    let lastGroupIdx = -1;
    let firstArchivedIdx = -1;
    for (let i = 0; i < state.decks.length; i++) {
      if (Boolean(state.decks[i].archived)) {
        if (firstArchivedIdx === -1) firstArchivedIdx = i;
      } else if ((state.decks[i].folderId || null) === resolvedFolder) {
        lastGroupIdx = i;
      }
    }
    const insertAt = lastGroupIdx !== -1
      ? lastGroupIdx + 1
      : (firstArchivedIdx !== -1 ? firstArchivedIdx : state.decks.length);
    state.decks.splice(insertAt, 0, draggedDeck);
    return true;
  }

  function renameDeck(state, deckId, newName) {
    const trimmed = (newName || '').trim();
    if (!trimmed) return false;
    for (let i = 0; i < state.decks.length; i++) {
      if (state.decks[i].id === deckId) {
        state.decks[i].name = trimmed;
        state.decks[i].updatedAt = Date.now();
        return true;
      }
    }
    return false;
  }

  function deleteDeck(state, deckId) {
    const idx = state.decks.findIndex(function (d) { return d.id === deckId; });
    if (idx === -1) return false;
    state.decks.splice(idx, 1);
    recordDeletion(state, 'decks', deckId);
    if (state.activeDeckId === deckId) {
      if (state.decks.length === 0) {
        state.activeDeckId = null;
      } else {
        const activeFallback = pickFallbackActiveDeckId(state, '');
        const nextIdx = Math.min(idx, state.decks.length - 1);
        state.activeDeckId = activeFallback || state.decks[nextIdx].id;
      }
    }
    return true;
  }

  function addCardsToDeck(deck, parsedCards, mode) {
    if (!deck || !Array.isArray(parsedCards)) return 0;
    const sideCount = clampSideCount(deck.sideCount, MIN_SIDES);
    const newCards = parsedCards
      .map(function (item) {
        const src = item && Array.isArray(item.sides)
          ? item.sides
          : [item ? item.front : '', item ? item.back : ''];
        const sides = normalizeSidesArray(src, '', sideCount, true);
        if (!isValidCardSides(sides)) return null;
        const card = {
          id: generateId('card'),
          sides: sides,
          front: sides[0],
          back: sides[1] || '',
          status: 'unseen',
          bookmarked: false
        };
        const chunks = item && sanitizeExampleChunks(item.exampleChunks);
        if (chunks) card.exampleChunks = chunks;
        return card;
      })
      .filter(Boolean);

    if (mode === 'replace') {
      deck.cards = newCards;
      deck.session.filterMode = 'all';
      deck.session.isShuffled = false;
      deck.session.order = newCards.map(function (c) { return c.id; });
      deck.session.index = 0;
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
      deck.session.isCompleted = false;
    } else {
      deck.cards = deck.cards.concat(newCards);
      if (deck.session.filterMode === 'all') {
        if (deck.session.setSize > 0) {
          rebuildSessionOrder(deck, { preserveOrder: true });
        } else {
          newCards.forEach(function (c) {
            deck.session.order.push(c.id);
          });
        }
        deck.session.isCompleted = false;
      }
    }

    deck.updatedAt = Date.now();
    return newCards.length;
  }

  function addSingleCard(deck, sidesOrFront, back, extra) {
    if (!deck) return null;
    const sideCount = clampSideCount(deck.sideCount, MIN_SIDES);
    const sides = normalizeSidesArray(sidesOrFront, back, sideCount, true);
    if (!isValidCardSides(sides)) return null;

    const card = {
      id: generateId('card'),
      sides: sides,
      front: sides[0],
      back: sides[1] || '',
      status: 'unseen',
      bookmarked: false
    };
    const chunks = extra && sanitizeExampleChunks(extra.exampleChunks);
    if (chunks) card.exampleChunks = chunks;
    deck.cards.push(card);
    if (deck.session.filterMode === 'all') {
      if (deck.session.setSize > 0) {
        rebuildSessionOrder(deck, { preserveOrder: true });
      } else {
        deck.session.order.push(card.id);
      }
      deck.session.isCompleted = false;
    }
    deck.updatedAt = Date.now();
    return card;
  }

  function updateCard(deck, cardId, sidesOrFront, back, extra) {
    const card = getCardById(deck, cardId);
    if (!card) return false;
    const sideCount = clampSideCount(deck.sideCount, MIN_SIDES);
    const sides = normalizeSidesArray(sidesOrFront, back, sideCount, true);
    if (!isValidCardSides(sides)) return false;

    card.sides = sides;
    card.front = sides[0];
    card.back = sides[1] || '';
    if (extra && typeof extra === 'object' && Object.prototype.hasOwnProperty.call(extra, 'exampleChunks')) {
      const chunks = sanitizeExampleChunks(extra.exampleChunks);
      if (chunks) {
        card.exampleChunks = chunks;
      } else {
        delete card.exampleChunks;
      }
    }
    deck.updatedAt = Date.now();
    return true;
  }

  function deleteCard(deck, cardId) {
    if (!deck) return false;
    const idx = deck.cards.findIndex(function (c) { return c.id === cardId; });
    if (idx === -1) return false;
    deck.cards.splice(idx, 1);

    const orderIdx = deck.session.order.indexOf(cardId);
    if (orderIdx !== -1) {
      deck.session.order.splice(orderIdx, 1);
      if (deck.session.order.length === 0) {
        deck.session.index = 0;
        deck.session.isCompleted = false;
        deck.session.faceIndex = 0;
        deck.session.clozeRevealed = false;
        deck.session.glossRevealed = false;
        deck.session.isFlipped = false;
      } else if (deck.session.index >= deck.session.order.length) {
        deck.session.index = deck.session.order.length - 1;
        deck.session.faceIndex = 0;
        deck.session.clozeRevealed = false;
        deck.session.glossRevealed = false;
        deck.session.isFlipped = false;
      } else if (orderIdx < deck.session.index) {
        deck.session.index = Math.max(0, deck.session.index - 1);
      }
    }

    deck.updatedAt = Date.now();
    return true;
  }

  function syncSessionOrderAfterCardReorder(deck) {
    if (!deck || !deck.session || deck.session.isShuffled) return;
    const prevOrder = Array.isArray(deck.session.order) ? deck.session.order : [];
    const currentCardId = prevOrder.length > 0 && deck.session.index >= 0 && deck.session.index < prevOrder.length
      ? prevOrder[deck.session.index]
      : null;

    const newOrder = getFilteredCardIds(deck, deck.session.filterMode);
    deck.session.order = newOrder;

    if (newOrder.length === 0) {
      deck.session.index = 0;
      deck.session.isCompleted = false;
    } else if (currentCardId) {
      const nextIdx = newOrder.indexOf(currentCardId);
      deck.session.index = nextIdx !== -1 ? nextIdx : Math.min(deck.session.index, newOrder.length - 1);
    } else {
      deck.session.index = Math.max(0, Math.min(deck.session.index, newOrder.length - 1));
    }
  }

  function moveCardByStep(deck, cardId, delta) {
    if (!deck || !Array.isArray(deck.cards) || (delta !== -1 && delta !== 1)) return false;
    const idx = deck.cards.findIndex(function (c) { return c.id === cardId; });
    if (idx === -1) return false;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= deck.cards.length) return false;

    const tmp = deck.cards[idx];
    deck.cards[idx] = deck.cards[targetIdx];
    deck.cards[targetIdx] = tmp;

    syncSessionOrderAfterCardReorder(deck);
    deck.updatedAt = Date.now();
    return true;
  }

  function moveCardToTarget(deck, draggedCardId, targetCardId) {
    if (!deck || !Array.isArray(deck.cards) || !draggedCardId || !targetCardId) return false;
    if (draggedCardId === targetCardId) return false;
    const draggedIdx = deck.cards.findIndex(function (c) { return c.id === draggedCardId; });
    const targetIdxBefore = deck.cards.findIndex(function (c) { return c.id === targetCardId; });
    if (draggedIdx === -1 || targetIdxBefore === -1) return false;

    const movingDown = draggedIdx < targetIdxBefore;
    const card = deck.cards.splice(draggedIdx, 1)[0];
    const targetIdxAfter = deck.cards.findIndex(function (c) { return c.id === targetCardId; });
    const insertIdx = movingDown ? targetIdxAfter + 1 : targetIdxAfter;
    deck.cards.splice(insertIdx, 0, card);

    syncSessionOrderAfterCardReorder(deck);
    deck.updatedAt = Date.now();
    return true;
  }

  function bulkUpdateCardStatus(deck, cardIds, newStatus) {
    if (!deck || !Array.isArray(deck.cards) || !VALID_STATUSES[newStatus]) return 0;
    const idSet = new Set(Array.isArray(cardIds) ? cardIds : []);
    if (idSet.size === 0) return 0;
    let count = 0;
    deck.cards.forEach(function (card) {
      if (idSet.has(card.id)) {
        card.status = newStatus;
        count++;
      }
    });
    if (count > 0) deck.updatedAt = Date.now();
    return count;
  }

  function bulkSetCardBookmark(deck, cardIds, bookmarked) {
    if (!deck || !Array.isArray(deck.cards)) return 0;
    const idSet = new Set(Array.isArray(cardIds) ? cardIds : []);
    if (idSet.size === 0) return 0;
    const nextVal = Boolean(bookmarked);
    let count = 0;
    deck.cards.forEach(function (card) {
      if (idSet.has(card.id)) {
        card.bookmarked = nextVal;
        count++;
      }
    });
    if (count > 0) deck.updatedAt = Date.now();
    return count;
  }

  function bulkDeleteCards(deck, cardIds) {
    if (!deck || !Array.isArray(deck.cards)) return 0;
    const idSet = new Set(Array.isArray(cardIds) ? cardIds : []);
    if (idSet.size === 0) return 0;

    const beforeLen = deck.cards.length;
    deck.cards = deck.cards.filter(function (c) { return !idSet.has(c.id); });
    const removed = beforeLen - deck.cards.length;
    if (removed === 0) return 0;

    if (deck.session && Array.isArray(deck.session.order)) {
      const prevOrder = deck.session.order;
      const oldIndex = deck.session.index;
      let removedBeforeIndex = 0;
      const nextOrder = [];
      for (let i = 0; i < prevOrder.length; i++) {
        const id = prevOrder[i];
        if (idSet.has(id)) {
          if (i < oldIndex) removedBeforeIndex++;
        } else {
          nextOrder.push(id);
        }
      }
      deck.session.order = nextOrder;
      if (nextOrder.length === 0) {
        deck.session.index = 0;
        deck.session.isCompleted = false;
        deck.session.faceIndex = 0;
        deck.session.clozeRevealed = false;
        deck.session.glossRevealed = false;
        deck.session.isFlipped = false;
      } else {
        const shifted = Math.max(0, oldIndex - removedBeforeIndex);
        if (shifted >= nextOrder.length) {
          deck.session.index = nextOrder.length - 1;
          deck.session.faceIndex = 0;
          deck.session.clozeRevealed = false;
          deck.session.glossRevealed = false;
          deck.session.isFlipped = false;
        } else {
          deck.session.index = shifted;
        }
      }
    }

    deck.updatedAt = Date.now();
    return removed;
  }

  function bulkTransferCards(state, sourceDeckId, targetDeckId, cardIds, mode) {
    if (!state || !Array.isArray(state.decks)) return 0;
    if (!sourceDeckId || !targetDeckId || sourceDeckId === targetDeckId) return 0;

    const sourceDeck = state.decks.find(function (d) { return d.id === sourceDeckId; });
    const targetDeck = state.decks.find(function (d) { return d.id === targetDeckId; });
    if (!sourceDeck || !targetDeck) return 0;

    const idSet = new Set(Array.isArray(cardIds) ? cardIds : []);
    if (idSet.size === 0) return 0;

    const selectedCards = sourceDeck.cards.filter(function (c) { return idSet.has(c.id); });
    if (selectedCards.length === 0) return 0;

    const targetSideCount = clampSideCount(targetDeck.sideCount, MIN_SIDES);
    const copiedCards = selectedCards.map(function (c) {
      const sides = getCardSides(c, targetSideCount);
      const copy = {
        id: generateId('card'),
        sides: sides,
        front: sides[0],
        back: sides[1] || '',
        status: VALID_STATUSES[c.status] ? c.status : 'unseen',
        bookmarked: Boolean(c.bookmarked)
      };
      const chunks = sanitizeExampleChunks(c.exampleChunks);
      if (chunks) copy.exampleChunks = chunks;
      return copy;
    });

    targetDeck.cards = targetDeck.cards.concat(copiedCards);
    if (targetDeck.session && targetDeck.session.filterMode === 'all') {
      copiedCards.forEach(function (c) {
        targetDeck.session.order.push(c.id);
      });
      targetDeck.session.isCompleted = false;
    }
    targetDeck.updatedAt = Date.now();

    if (mode === 'move') {
      bulkDeleteCards(sourceDeck, cardIds);
    }

    return copiedCards.length;
  }

  function createUndoSnapshot(state) {
    return {
      activeDeckId: state && state.activeDeckId ? state.activeDeckId : null,
      folders: JSON.parse(JSON.stringify(Array.isArray(state && state.folders) ? state.folders : [])),
      decks: JSON.parse(JSON.stringify(Array.isArray(state && state.decks) ? state.decks : [])),
      deletedItems: JSON.parse(JSON.stringify(sanitizeDeletedItems(state && state.deletedItems)))
    };
  }

  function restoreUndoSnapshot(state, snapshot) {
    if (!state || !snapshot || typeof snapshot !== 'object') return false;
    const prevDeleted = sanitizeDeletedItems(state.deletedItems);
    const now = Date.now();
    state.folders = JSON.parse(JSON.stringify(Array.isArray(snapshot.folders) ? snapshot.folders : []));
    state.decks = JSON.parse(JSON.stringify(Array.isArray(snapshot.decks) ? snapshot.decks : []));
    state.deletedItems = sanitizeDeletedItems(snapshot.deletedItems);
    state.folders.forEach(function (f) {
      if (f && f.id && prevDeleted.folders[f.id]) {
        f.updatedAt = now;
      }
    });
    state.decks.forEach(function (d) {
      if (d && d.id && prevDeleted.decks[d.id]) {
        d.updatedAt = now;
      }
    });
    state.activeDeckId = snapshot.activeDeckId || (state.decks.length > 0 ? state.decks[0].id : null);
    return true;
  }

  function getDeckCounts(deck) {
    const counts = { total: 0, known: 0, unknown: 0, unseen: 0, bookmarked: 0 };
    if (!deck || !Array.isArray(deck.cards)) return counts;

    counts.total = deck.cards.length;
    for (let i = 0; i < deck.cards.length; i++) {
      const c = deck.cards[i];
      if (c.status === 'known') counts.known++;
      else if (c.status === 'unknown') counts.unknown++;
      else counts.unseen++;
      if (c.bookmarked) counts.bookmarked++;
    }
    return counts;
  }

  function getRoundStats(deck) {
    const stats = { total: 0, known: 0, unknown: 0, unseen: 0 };
    if (!deck || !deck.session || !Array.isArray(deck.session.order)) return stats;

    const map = new Map();
    for (let i = 0; i < deck.cards.length; i++) {
      map.set(deck.cards[i].id, deck.cards[i]);
    }

    for (let i = 0; i < deck.session.order.length; i++) {
      const card = map.get(deck.session.order[i]);
      if (!card) continue;
      stats.total++;
      if (card.status === 'known') stats.known++;
      else if (card.status === 'unknown') stats.unknown++;
      else stats.unseen++;
    }
    return stats;
  }

  const api = {
    STORAGE_KEY: STORAGE_KEY,
    MIN_SIDES: MIN_SIDES,
    MAX_SIDES: MAX_SIDES,
    DECK_PRESETS: DECK_PRESETS,
    generateId: generateId,
    shuffleArray: shuffleArray,
    createDefaultSideLabels: createDefaultSideLabels,
    sanitizeClozeConfig: sanitizeClozeConfig,
    sanitizeDeckSchema: sanitizeDeckSchema,
    getCardSides: getCardSides,
    getDeckSideLabels: getDeckSideLabels,
    sanitizeExampleChunks: sanitizeExampleChunks,
    createDefaultState: createDefaultState,
    createDefaultPresentationSettings: createDefaultPresentationSettings,
    sanitizePresentationSettings: sanitizePresentationSettings,
    createDefaultPrintSettings: createDefaultPrintSettings,
    sanitizePrintSettings: sanitizePrintSettings,
    createDefaultQuizSettings: createDefaultQuizSettings,
    sanitizeQuizSettings: sanitizeQuizSettings,
    createDefaultMatchRecords: createDefaultMatchRecords,
    sanitizeMatchRecords: sanitizeMatchRecords,
    recordMatchResult: recordMatchResult,
    MAX_MATCH_HISTORY: MAX_MATCH_HISTORY,
    sanitizeMatchHistoryEntry: sanitizeMatchHistoryEntry,
    sanitizeMatchHistory: sanitizeMatchHistory,
    getGlobalBestMatchRecord: getGlobalBestMatchRecord,
    getTopMatchRecords: getTopMatchRecords,
    evaluateMatchRank: evaluateMatchRank,
    addMatchHistoryRecord: addMatchHistoryRecord,
    deleteMatchHistoryRecord: deleteMatchHistoryRecord,
    clearMatchHistory: clearMatchHistory,
    MAX_TEST_HISTORY: MAX_TEST_HISTORY,
    compareTestRecords: compareTestRecords,
    sanitizeTestHistoryEntry: sanitizeTestHistoryEntry,
    sanitizeTestHistory: sanitizeTestHistory,
    addTestHistoryRecord: addTestHistoryRecord,
    updateTestHistoryPlayerName: updateTestHistoryPlayerName,
    getTopTestRecords: getTopTestRecords,
    deleteTestHistoryRecord: deleteTestHistoryRecord,
    clearTestHistory: clearTestHistory,
    createDefaultDeletedItems: createDefaultDeletedItems,
    sanitizeDeletedItems: sanitizeDeletedItems,
    recordDeletion: recordDeletion,
    PASS_ACTIVITIES: PASS_ACTIVITIES,
    createDefaultPassCriteria: createDefaultPassCriteria,
    sanitizePassCriteria: sanitizePassCriteria,
    sanitizePassResults: sanitizePassResults,
    getCurrentScopeKey: getCurrentScopeKey,
    getEffectivePassCriteria: getEffectivePassCriteria,
    evaluateActivityPass: evaluateActivityPass,
    recordActivityPassResult: recordActivityPassResult,
    setDeckPassCriteria: setDeckPassCriteria,
    clearDeckPassResults: clearDeckPassResults,
    getScopePassStatuses: getScopePassStatuses,
    getDeckPassOverview: getDeckPassOverview,
    loadState: loadState,
    saveState: saveState,
    getActiveDeck: getActiveDeck,
    getCardById: getCardById,
    sanitizeSetSize: sanitizeSetSize,
    sanitizeFaceOrder: sanitizeFaceOrder,
    getSetInfo: getSetInfo,
    getDeckSetSummaries: getDeckSetSummaries,
    getFilteredCardIds: getFilteredCardIds,
    rebuildSessionOrder: rebuildSessionOrder,
    createDeck: createDeck,
    updateDeckSchema: updateDeckSchema,
    renameDeck: renameDeck,
    deleteDeck: deleteDeck,
    setDeckArchived: setDeckArchived,
    toggleDeckSetsCollapsed: toggleDeckSetsCollapsed,
    sanitizeFolder: sanitizeFolder,
    createFolder: createFolder,
    renameFolder: renameFolder,
    deleteFolder: deleteFolder,
    toggleFolderCollapsed: toggleFolderCollapsed,
    setDeckFolder: setDeckFolder,
    moveDeckByStep: moveDeckByStep,
    moveDeckToTarget: moveDeckToTarget,
    addCardsToDeck: addCardsToDeck,
    addSingleCard: addSingleCard,
    updateCard: updateCard,
    deleteCard: deleteCard,
    moveCardByStep: moveCardByStep,
    moveCardToTarget: moveCardToTarget,
    bulkUpdateCardStatus: bulkUpdateCardStatus,
    bulkSetCardBookmark: bulkSetCardBookmark,
    bulkDeleteCards: bulkDeleteCards,
    bulkTransferCards: bulkTransferCards,
    createUndoSnapshot: createUndoSnapshot,
    restoreUndoSnapshot: restoreUndoSnapshot,
    getDeckCounts: getDeckCounts,
    getRoundStats: getRoundStats,
    sanitizeDeck: sanitizeDeck
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Storage = api;
})(typeof window !== 'undefined' ? window : globalThis);
