/**
 * storage.js — localStorage 영속화, 멀티 덱/카드 CRUD, Fisher-Yates 셔플, 세션 관리
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'flashcard_webapp_v1';
  const VALID_STATUSES = { unseen: true, known: true, unknown: true };
  const VALID_FILTERS = { all: true, unknown: true, bookmarked: true };
  const VALID_FONT_SCALES = { normal: true, large: true, xlarge: true };
  const VALID_THEMES = { light: true, dark: true };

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

  function createDefaultState() {
    return {
      version: 1,
      activeDeckId: null,
      decks: [],
      settings: {
        fontScale: 'large',
        theme: 'light',
        ttsLangFront: 'auto',
        ttsLangBack: 'auto',
        ttsRate: 1.0
      }
    };
  }

  function createDefaultSession(cardIds) {
    return {
      order: Array.isArray(cardIds) ? cardIds.slice() : [],
      index: 0,
      isFlipped: false,
      reverseMode: false,
      filterMode: 'all',
      isShuffled: false,
      isCompleted: false
    };
  }

  function sanitizeCard(rawCard) {
    if (!rawCard || typeof rawCard !== 'object') return null;
    const front = typeof rawCard.front === 'string' ? rawCard.front : '';
    const back = typeof rawCard.back === 'string' ? rawCard.back : '';
    if (!front.trim() && !back.trim()) return null;

    return {
      id: typeof rawCard.id === 'string' && rawCard.id ? rawCard.id : generateId('card'),
      front: front,
      back: back,
      status: VALID_STATUSES[rawCard.status] ? rawCard.status : 'unseen',
      bookmarked: Boolean(rawCard.bookmarked)
    };
  }

  function sanitizeDeck(rawDeck) {
    if (!rawDeck || typeof rawDeck !== 'object') return null;
    const cards = Array.isArray(rawDeck.cards)
      ? rawDeck.cards.map(sanitizeCard).filter(Boolean)
      : [];
    const cardIdSet = new Set(cards.map(function (c) { return c.id; }));

    const rawSession = rawDeck.session && typeof rawDeck.session === 'object' ? rawDeck.session : {};
    const filterMode = VALID_FILTERS[rawSession.filterMode] ? rawSession.filterMode : 'all';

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

    return {
      id: typeof rawDeck.id === 'string' && rawDeck.id ? rawDeck.id : generateId('deck'),
      name: typeof rawDeck.name === 'string' && rawDeck.name.trim() ? rawDeck.name.trim() : '새 덱',
      createdAt: typeof rawDeck.createdAt === 'number' ? rawDeck.createdAt : Date.now(),
      updatedAt: typeof rawDeck.updatedAt === 'number' ? rawDeck.updatedAt : Date.now(),
      cards: cards,
      session: {
        order: order,
        index: index,
        isFlipped: Boolean(rawSession.isFlipped),
        reverseMode: Boolean(rawSession.reverseMode),
        filterMode: filterMode,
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

      const decks = Array.isArray(parsed.decks)
        ? parsed.decks.map(sanitizeDeck).filter(Boolean)
        : [];

      let activeDeckId = typeof parsed.activeDeckId === 'string' ? parsed.activeDeckId : null;
      if (activeDeckId && !decks.some(function (d) { return d.id === activeDeckId; })) {
        activeDeckId = decks.length > 0 ? decks[0].id : null;
      } else if (!activeDeckId && decks.length > 0) {
        activeDeckId = decks[0].id;
      }

      const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
      const rate = Number(rawSettings.ttsRate);

      return {
        version: 1,
        activeDeckId: activeDeckId,
        decks: decks,
        settings: {
          fontScale: VALID_FONT_SCALES[rawSettings.fontScale] ? rawSettings.fontScale : 'large',
          theme: VALID_THEMES[rawSettings.theme] ? rawSettings.theme : 'light',
          ttsLangFront: typeof rawSettings.ttsLangFront === 'string' ? rawSettings.ttsLangFront : 'auto',
          ttsLangBack: typeof rawSettings.ttsLangBack === 'string' ? rawSettings.ttsLangBack : 'auto',
          ttsRate: Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0 ? rate : 1.0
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

  function getFilteredCardIds(deck, filterMode) {
    if (!deck || !Array.isArray(deck.cards)) return [];
    const mode = VALID_FILTERS[filterMode] ? filterMode : deck.session.filterMode;
    return deck.cards
      .filter(function (card) {
        if (mode === 'unknown') return card.status === 'unknown';
        if (mode === 'bookmarked') return card.bookmarked === true;
        return true;
      })
      .map(function (card) { return card.id; });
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

  function createDeck(state, name, parsedCards) {
    const now = Date.now();
    const cards = Array.isArray(parsedCards)
      ? parsedCards.map(function (item) {
          return {
            id: generateId('card'),
            front: String(item.front || '').trim(),
            back: String(item.back || '').trim(),
            status: 'unseen',
            bookmarked: false
          };
        }).filter(function (c) { return c.front && c.back; })
      : [];

    const deck = {
      id: generateId('deck'),
      name: (name || '').trim() || '새 덱 ' + (state.decks.length + 1),
      createdAt: now,
      updatedAt: now,
      cards: cards,
      session: createDefaultSession(cards.map(function (c) { return c.id; }))
    };

    state.decks.push(deck);
    state.activeDeckId = deck.id;
    return deck;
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
    if (state.activeDeckId === deckId) {
      if (state.decks.length === 0) {
        state.activeDeckId = null;
      } else {
        const nextIdx = Math.min(idx, state.decks.length - 1);
        state.activeDeckId = state.decks[nextIdx].id;
      }
    }
    return true;
  }

  function addCardsToDeck(deck, parsedCards, mode) {
    if (!deck || !Array.isArray(parsedCards)) return 0;
    const newCards = parsedCards
      .map(function (item) {
        return {
          id: generateId('card'),
          front: String(item.front || '').trim(),
          back: String(item.back || '').trim(),
          status: 'unseen',
          bookmarked: false
        };
      })
      .filter(function (c) { return c.front && c.back; });

    if (mode === 'replace') {
      deck.cards = newCards;
      deck.session.filterMode = 'all';
      deck.session.isShuffled = false;
      deck.session.order = newCards.map(function (c) { return c.id; });
      deck.session.index = 0;
      deck.session.isFlipped = false;
      deck.session.isCompleted = false;
    } else {
      deck.cards = deck.cards.concat(newCards);
      if (deck.session.filterMode === 'all') {
        newCards.forEach(function (c) {
          deck.session.order.push(c.id);
        });
        deck.session.isCompleted = false;
      }
    }

    deck.updatedAt = Date.now();
    return newCards.length;
  }

  function addSingleCard(deck, front, back) {
    if (!deck) return null;
    const f = String(front || '').trim();
    const b = String(back || '').trim();
    if (!f || !b) return null;

    const card = {
      id: generateId('card'),
      front: f,
      back: b,
      status: 'unseen',
      bookmarked: false
    };
    deck.cards.push(card);
    if (deck.session.filterMode === 'all') {
      deck.session.order.push(card.id);
      deck.session.isCompleted = false;
    }
    deck.updatedAt = Date.now();
    return card;
  }

  function updateCard(deck, cardId, front, back) {
    const card = getCardById(deck, cardId);
    if (!card) return false;
    const f = String(front || '').trim();
    const b = String(back || '').trim();
    if (!f || !b) return false;

    card.front = f;
    card.back = b;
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
        deck.session.isFlipped = false;
      } else if (deck.session.index >= deck.session.order.length) {
        deck.session.index = deck.session.order.length - 1;
        deck.session.isFlipped = false;
      } else if (orderIdx < deck.session.index) {
        deck.session.index = Math.max(0, deck.session.index - 1);
      }
    }

    deck.updatedAt = Date.now();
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
    generateId: generateId,
    shuffleArray: shuffleArray,
    createDefaultState: createDefaultState,
    loadState: loadState,
    saveState: saveState,
    getActiveDeck: getActiveDeck,
    getCardById: getCardById,
    getFilteredCardIds: getFilteredCardIds,
    rebuildSessionOrder: rebuildSessionOrder,
    createDeck: createDeck,
    renameDeck: renameDeck,
    deleteDeck: deleteDeck,
    addCardsToDeck: addCardsToDeck,
    addSingleCard: addSingleCard,
    updateCard: updateCard,
    deleteCard: deleteCard,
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
