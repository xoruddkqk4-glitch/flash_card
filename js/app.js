/**
 * app.js — 플래시카드 웹앱 UI 렌더링, 학습 흐름, 적응형 큰 글씨, 단축키 & 스와이프 제어
 */
(function (root) {
  'use strict';

  const App = root.FlashcardApp;
  const Parser = App.Parser;
  const Storage = App.Storage;
  const TTS = App.TTS;

  let state = null;
  let currentTab = 'study'; // 'study' | 'manage'
  let searchQuery = '';
  let parsedImportResult = { cards: [], skippedRows: 0, extraColumnRows: 0 };
  let editingCardId = null;
  let renamingDeckId = null;
  let filePickerMode = 'import-modal'; // 'import-modal' | 'quick-new-deck'
  let toastTimer = null;
  let justSwiped = false;
  let lastFocusedElement = null;
  let activeModalId = null;
  let pendingConfirmCallback = null;
  const MODAL_IDS = ['import-modal', 'card-modal', 'deck-rename-modal', 'tts-modal', 'help-modal', 'confirm-modal'];

  const dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  function cacheDom() {
    const ids = [
      'sidebar-backdrop', 'deck-sidebar', 'btn-close-sidebar', 'btn-open-sidebar',
      'btn-new-deck', 'deck-list', 'btn-sidebar-upload-txt', 'active-deck-title',
      'view-tabs', 'tab-study', 'tab-manage', 'font-scale-control',
      'btn-tts-settings', 'btn-help', 'btn-theme-toggle',
      'empty-state', 'btn-empty-paste', 'btn-empty-upload',
      'study-view', 'count-all', 'count-unknown', 'count-bookmarked',
      'btn-shuffle', 'label-shuffle', 'btn-reverse', 'label-reverse',
      'progress-fill', 'progress-text', 'stat-known', 'stat-unknown',
      'filter-empty-state', 'filter-empty-message', 'btn-reset-filter', 'btn-empty-deck-add',
      'completion-view', 'completion-title', 'comp-accuracy', 'comp-known', 'comp-unknown',
      'btn-retry-unknown', 'comp-retry-count', 'btn-restart-shuffle', 'btn-restart-all', 'btn-retry-bookmarked',
      'card-stage', 'flashcard', 'card-face-badge', 'card-reverse-badge', 'card-status-chip',
      'btn-card-tts', 'btn-card-bookmark', 'btn-card-edit',
      'card-body', 'card-text', 'card-hint',
      'btn-prev', 'btn-unknown', 'btn-flip', 'label-flip', 'btn-known', 'btn-next',
      'manage-view', 'manage-search', 'btn-manage-add-one', 'btn-manage-paste',
      'btn-manage-upload', 'btn-manage-download', 'manage-count-info', 'btn-reset-progress', 'card-list',
      'hidden-file-input',
      'import-modal', 'import-mode-select', 'import-deck-name-row', 'import-deck-name',
      'txt-dropzone', 'btn-modal-pick-file', 'import-textarea',
      'import-preview-box', 'import-preview-count', 'import-preview-warn', 'import-preview-list', 'btn-import-confirm',
      'card-modal', 'card-modal-title', 'card-front-input', 'card-back-input', 'btn-card-save',
      'deck-rename-modal', 'deck-rename-input', 'btn-deck-rename-save',
      'tts-modal', 'tts-lang-front', 'tts-lang-back', 'tts-rate-select',
      'help-modal', 'confirm-modal', 'confirm-modal-title', 'confirm-message', 'btn-confirm-ok', 'toast'
    ];
    ids.forEach(function (id) {
      dom[id] = $(id);
    });
  }

  function showToast(message) {
    if (!dom['toast']) return;
    dom['toast'].textContent = message;
    dom['toast'].classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom['toast'].classList.add('hidden');
    }, 2400);
  }

  function persistState() {
    const res = Storage.saveState(state);
    if (!res.ok) {
      showToast('브라우저 저장 공간에 저장하지 못했습니다.');
    }
  }

  function applySettings() {
    const html = document.documentElement;
    html.setAttribute('data-theme', state.settings.theme);
    html.setAttribute('data-font-scale', state.settings.fontScale);

    dom['btn-theme-toggle'].textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';

    const scaleButtons = dom['font-scale-control'].querySelectorAll('[data-font-scale]');
    scaleButtons.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-font-scale') === state.settings.fontScale);
    });

    if (!TTS.isSupported()) {
      dom['btn-tts-settings'].classList.add('hidden');
      dom['btn-card-tts'].classList.add('hidden');
    } else {
      dom['btn-tts-settings'].classList.remove('hidden');
      dom['btn-card-tts'].classList.remove('hidden');
    }

    dom['tts-lang-front'].value = state.settings.ttsLangFront;
    dom['tts-lang-back'].value = state.settings.ttsLangBack;
    dom['tts-rate-select'].value = String(state.settings.ttsRate);
  }

  /**
   * 글자 수와 줄바꿈 수를 기준으로 5단계 큰 글씨 티어를 계산합니다.
   * @param {string} text
   * @returns {{ tierClass: string, multilineLeft: boolean }}
   */
  function getTextTypography(text) {
    const str = String(text || '');
    const len = str.length;
    const lines = str.split('\n').length;

    let tierClass = 'tier-xl';
    if (len <= 10 && lines === 1) {
      tierClass = 'tier-xs';
    } else if (len <= 28 && lines <= 2) {
      tierClass = 'tier-sm';
    } else if (len <= 70 && lines <= 4) {
      tierClass = 'tier-md';
    } else if (len <= 180 && lines <= 8) {
      tierClass = 'tier-lg';
    } else {
      tierClass = 'tier-xl';
    }

    const multilineLeft = lines >= 3 || len > 70;
    return { tierClass: tierClass, multilineLeft: multilineLeft };
  }

  function triggerCardAnimation() {
    const el = dom['flashcard'];
    el.classList.remove('anim-reveal');
    void el.offsetWidth;
    el.classList.add('anim-reveal');
  }

  function openSidebar() {
    dom['deck-sidebar'].classList.add('open');
    dom['sidebar-backdrop'].classList.remove('hidden');
  }

  function closeSidebar() {
    dom['deck-sidebar'].classList.remove('open');
    dom['sidebar-backdrop'].classList.add('hidden');
  }

  function getModalFocusableElements(modalEl) {
    if (!modalEl) return [];
    const selector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice.call(modalEl.querySelectorAll(selector)).filter(function (item) {
      return item.offsetParent !== null && !item.closest('.hidden');
    });
  }

  function openModal(modalId) {
    const el = dom[modalId];
    if (!el) return;
    if (!isAnyModalOpen()) {
      lastFocusedElement = document.activeElement;
    }
    activeModalId = modalId;
    el.classList.remove('hidden');
    setTimeout(function () {
      if (el.classList.contains('hidden')) return;
      if (!el.contains(document.activeElement)) {
        const focusables = getModalFocusableElements(el);
        if (focusables.length > 0) focusables[0].focus();
      }
    }, 0);
  }

  function closeModal(modalId) {
    const el = dom[modalId];
    if (!el) return;
    el.classList.add('hidden');
    if (modalId === 'confirm-modal') {
      pendingConfirmCallback = null;
    }
    if (activeModalId === modalId) {
      activeModalId = null;
    }
    if (!isAnyModalOpen() && lastFocusedElement && lastFocusedElement.isConnected && typeof lastFocusedElement.focus === 'function') {
      const target = lastFocusedElement;
      lastFocusedElement = null;
      target.focus();
    }
  }

  function closeAllModals() {
    MODAL_IDS.forEach(closeModal);
  }

  function isAnyModalOpen() {
    return MODAL_IDS.some(function (id) {
      return dom[id] && !dom[id].classList.contains('hidden');
    });
  }

  function openConfirmModal(options) {
    const opts = options || {};
    dom['confirm-modal-title'].textContent = opts.title || '확인';
    dom['confirm-message'].textContent = opts.message || '';
    dom['btn-confirm-ok'].textContent = opts.confirmText || '확인';
    pendingConfirmCallback = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    openModal('confirm-modal');
  }

  /* =========================================================
     렌더링
     ========================================================= */
  function renderSidebar() {
    const list = dom['deck-list'];
    list.innerHTML = '';

    if (state.decks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'deck-empty-note';
      empty.textContent = '아직 저장된 덱이 없습니다.';
      list.appendChild(empty);
      return;
    }

    state.decks.forEach(function (deck) {
      const counts = Storage.getDeckCounts(deck);
      const item = document.createElement('div');
      item.className = 'deck-item' + (deck.id === state.activeDeckId ? ' active' : '');

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'deck-item-select';
      selectBtn.addEventListener('click', function () {
        selectDeck(deck.id);
      });

      const nameEl = document.createElement('span');
      nameEl.className = 'deck-item-name';
      nameEl.textContent = deck.name;

      const metaEl = document.createElement('span');
      metaEl.className = 'deck-item-meta tabular-nums';
      metaEl.textContent = counts.total + '장 · 알아요 ' + counts.known;

      selectBtn.appendChild(nameEl);
      selectBtn.appendChild(metaEl);

      const actions = document.createElement('div');
      actions.className = 'deck-item-actions';

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'deck-mini-btn';
      renameBtn.title = '덱 이름 변경';
      renameBtn.setAttribute('aria-label', deck.name + ' 이름 변경');
      renameBtn.textContent = '✎';
      renameBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        openRenameModal(deck.id);
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'deck-mini-btn danger';
      deleteBtn.title = '덱 삭제';
      deleteBtn.setAttribute('aria-label', deck.name + ' 삭제');
      deleteBtn.textContent = '🗑';
      deleteBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        handleDeleteDeck(deck.id);
      });

      actions.appendChild(renameBtn);
      actions.appendChild(deleteBtn);

      item.appendChild(selectBtn);
      item.appendChild(actions);
      list.appendChild(item);
    });
  }

  function renderStudyView(deck) {
    const counts = Storage.getDeckCounts(deck);
    const session = deck.session;

    dom['count-all'].textContent = String(counts.total);
    dom['count-unknown'].textContent = String(counts.unknown);
    dom['count-bookmarked'].textContent = String(counts.bookmarked);

    const filterBtns = dom['study-view'].querySelectorAll('[data-filter]');
    filterBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === session.filterMode);
    });

    dom['btn-shuffle'].classList.toggle('active', session.isShuffled);
    dom['label-shuffle'].textContent = session.isShuffled ? '원래 순서' : '랜덤 섞기';

    dom['btn-reverse'].classList.toggle('active', session.reverseMode);
    dom['label-reverse'].textContent = session.reverseMode ? '뒤→앞 (역방향)' : '앞→뒤';

    dom['stat-known'].textContent = String(counts.known);
    dom['stat-unknown'].textContent = String(counts.unknown);

    const orderLen = session.order.length;

    // 1) 표시할 카드가 없는 경우
    if (orderLen === 0) {
      dom['card-stage'].classList.add('hidden');
      dom['completion-view'].classList.add('hidden');
      dom['filter-empty-state'].classList.remove('hidden');
      dom['progress-fill'].style.width = '0%';
      dom['progress-text'].textContent = '0 / 0';

      if (deck.cards.length === 0) {
        dom['filter-empty-message'].textContent = '이 덱에는 아직 카드가 없습니다.';
        dom['btn-reset-filter'].classList.add('hidden');
        dom['btn-empty-deck-add'].classList.remove('hidden');
      } else if (session.filterMode === 'unknown') {
        dom['filter-empty-message'].textContent = '틀린 카드가 없습니다! 모든 카드를 알고 있거나 아직 채점 전입니다.';
        dom['btn-reset-filter'].classList.remove('hidden');
        dom['btn-empty-deck-add'].classList.add('hidden');
      } else {
        dom['filter-empty-message'].textContent = '북마크한 카드가 없습니다.';
        dom['btn-reset-filter'].classList.remove('hidden');
        dom['btn-empty-deck-add'].classList.add('hidden');
      }
      return;
    }

    dom['filter-empty-state'].classList.add('hidden');

    // 2) 한 바퀴 완료 상태
    if (session.isCompleted) {
      dom['card-stage'].classList.add('hidden');
      dom['completion-view'].classList.remove('hidden');
      dom['progress-fill'].style.width = '100%';
      dom['progress-text'].textContent = orderLen + ' / ' + orderLen;

      const roundStats = Storage.getRoundStats(deck);
      const judged = roundStats.known + roundStats.unknown;
      const accuracy = judged > 0 ? Math.round((roundStats.known / judged) * 100) : 0;

      dom['comp-accuracy'].textContent = accuracy + '%';
      dom['comp-known'].textContent = String(roundStats.known);
      dom['comp-unknown'].textContent = String(roundStats.unknown);

      if (counts.unknown > 0) {
        dom['btn-retry-unknown'].classList.remove('hidden');
        dom['comp-retry-count'].textContent = String(counts.unknown);
      } else {
        dom['btn-retry-unknown'].classList.add('hidden');
      }

      dom['btn-retry-bookmarked'].classList.toggle('hidden', counts.bookmarked === 0);
      return;
    }

    // 3) 카드 학습 진행 중
    dom['completion-view'].classList.add('hidden');
    dom['card-stage'].classList.remove('hidden');

    const safeIndex = Math.max(0, Math.min(session.index, orderLen - 1));
    session.index = safeIndex;
    const card = Storage.getCardById(deck, session.order[safeIndex]);
    if (!card) return;

    const pct = Math.round(((safeIndex + 1) / orderLen) * 100);
    dom['progress-fill'].style.width = pct + '%';
    dom['progress-text'].textContent = (safeIndex + 1) + ' / ' + orderLen;

    // 현재 보여줄 면 결정 (reverseMode 반영)
    const showingBackData = session.reverseMode ? !session.isFlipped : session.isFlipped;
    const visibleText = showingBackData ? card.back : card.front;
    const isAnswerSide = session.isFlipped;

    dom['flashcard'].classList.toggle('is-back', isAnswerSide);
    dom['card-face-badge'].textContent = showingBackData ? '뒷면' : '앞면';
    dom['card-face-badge'].className = 'face-badge ' + (isAnswerSide ? 'back' : 'front');
    dom['card-reverse-badge'].classList.toggle('hidden', !session.reverseMode);

    if (card.status === 'known') {
      dom['card-status-chip'].textContent = '알아요';
      dom['card-status-chip'].className = 'card-status-chip known';
    } else if (card.status === 'unknown') {
      dom['card-status-chip'].textContent = '몰라요';
      dom['card-status-chip'].className = 'card-status-chip unknown';
    } else {
      dom['card-status-chip'].className = 'card-status-chip hidden';
    }

    dom['btn-card-bookmark'].textContent = card.bookmarked ? '★' : '☆';
    dom['btn-card-bookmark'].classList.toggle('bookmarked', card.bookmarked);

    const typo = getTextTypography(visibleText);
    const textEl = dom['card-text'];
    textEl.textContent = visibleText;
    textEl.className = 'card-text ' + typo.tierClass + (typo.multilineLeft ? ' multiline-left' : '');

    // 긴 멀티라인 글은 스크롤 가능하도록 상단 정렬
    dom['card-body'].scrollTop = 0;
    dom['card-body'].classList.toggle('align-top', typo.tierClass === 'tier-xl' || typo.multilineLeft);

    dom['label-flip'].textContent = isAnswerSide ? '질문 보기' : '정답 보기';
    dom['card-hint'].textContent = isAnswerSide
      ? '알아요(↑) 또는 몰라요(↓)로 체크하거나 스와이프하세요'
      : '카드 클릭 또는 Space 키로 정답 확인';

    dom['btn-prev'].disabled = safeIndex === 0;
    dom['btn-next'].disabled = safeIndex >= orderLen - 1;
  }

  function renderManageView(deck) {
    const listEl = dom['card-list'];
    listEl.innerHTML = '';

    const q = searchQuery.trim().toLowerCase();
    const filtered = deck.cards.filter(function (c) {
      if (!q) return true;
      return c.front.toLowerCase().indexOf(q) !== -1 || c.back.toLowerCase().indexOf(q) !== -1;
    });

    dom['manage-count-info'].textContent = q
      ? '검색 결과 ' + filtered.length + '장 / 전체 ' + deck.cards.length + '장'
      : '총 ' + deck.cards.length + '장';

    dom['btn-manage-download'].disabled = deck.cards.length === 0;

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'filter-empty';
      empty.textContent = deck.cards.length === 0
        ? '카드가 없습니다. 엑셀 붙여넣기나 TXT 업로드로 카드를 추가해 보세요.'
        : '검색어와 일치하는 카드가 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (card) {
      const row = document.createElement('div');
      row.className = 'manage-card-item';

      const colFront = document.createElement('div');
      colFront.className = 'manage-col';
      const lblFront = document.createElement('div');
      lblFront.className = 'manage-col-label';
      lblFront.textContent = '앞면';
      const txtFront = document.createElement('div');
      txtFront.className = 'manage-col-text';
      txtFront.textContent = card.front;
      colFront.appendChild(lblFront);
      colFront.appendChild(txtFront);

      const colBack = document.createElement('div');
      colBack.className = 'manage-col';
      const lblBack = document.createElement('div');
      lblBack.className = 'manage-col-label';
      lblBack.textContent = '뒷면';
      const txtBack = document.createElement('div');
      txtBack.className = 'manage-col-text';
      txtBack.textContent = card.back;
      colBack.appendChild(lblBack);
      colBack.appendChild(txtBack);

      const actions = document.createElement('div');
      actions.className = 'manage-item-actions';

      if (card.status !== 'unseen') {
        const chip = document.createElement('span');
        chip.className = 'card-status-chip ' + card.status;
        chip.textContent = card.status === 'known' ? '알아요' : '몰라요';
        actions.appendChild(chip);
      }

      const bmBtn = document.createElement('button');
      bmBtn.type = 'button';
      bmBtn.className = 'card-icon-btn' + (card.bookmarked ? ' bookmarked' : '');
      bmBtn.title = '북마크 토글';
      bmBtn.textContent = card.bookmarked ? '★' : '☆';
      bmBtn.addEventListener('click', function () {
        card.bookmarked = !card.bookmarked;
        persistState();
        renderAll();
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'card-icon-btn';
      editBtn.title = '카드 수정';
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', function () {
        openCardModal(card.id);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'card-icon-btn';
      delBtn.title = '카드 삭제';
      delBtn.textContent = '🗑';
      delBtn.addEventListener('click', function () {
        openConfirmModal({
          title: '카드 삭제',
          message: '이 카드를 삭제할까요?',
          confirmText: '삭제',
          onConfirm: function () {
            Storage.deleteCard(deck, card.id);
            persistState();
            renderAll();
            showToast('카드를 삭제했습니다.');
          }
        });
      });

      actions.appendChild(bmBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      row.appendChild(colFront);
      row.appendChild(colBack);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function renderAll() {
    renderSidebar();
    const deck = Storage.getActiveDeck(state);

    if (!deck) {
      dom['active-deck-title'].textContent = '플래시카드';
      dom['view-tabs'].classList.add('hidden');
      dom['empty-state'].classList.remove('hidden');
      dom['study-view'].classList.add('hidden');
      dom['manage-view'].classList.add('hidden');
      return;
    }

    dom['active-deck-title'].textContent = deck.name;
    dom['view-tabs'].classList.remove('hidden');
    dom['empty-state'].classList.add('hidden');

    dom['tab-study'].classList.toggle('active', currentTab === 'study');
    dom['tab-study'].setAttribute('aria-selected', String(currentTab === 'study'));
    dom['tab-manage'].classList.toggle('active', currentTab === 'manage');
    dom['tab-manage'].setAttribute('aria-selected', String(currentTab === 'manage'));

    if (currentTab === 'study') {
      dom['study-view'].classList.remove('hidden');
      dom['manage-view'].classList.add('hidden');
      renderStudyView(deck);
    } else {
      dom['study-view'].classList.add('hidden');
      dom['manage-view'].classList.remove('hidden');
      renderManageView(deck);
    }
  }

  /* =========================================================
     덱 & 학습 액션
     ========================================================= */
  function selectDeck(deckId) {
    TTS.stop();
    state.activeDeckId = deckId;
    persistState();
    closeSidebar();
    renderAll();
  }

  function handleDeleteDeck(deckId) {
    const target = state.decks.find(function (d) { return d.id === deckId; });
    if (!target) return;

    openConfirmModal({
      title: '덱 삭제',
      message: '"' + target.name + '" 덱과 모든 카드를 삭제할까요?',
      confirmText: '삭제',
      onConfirm: function () {
        TTS.stop();
        Storage.deleteDeck(state, deckId);
        persistState();
        renderAll();
        showToast('덱을 삭제했습니다.');
      }
    });
  }

  function getCurrentCard(deck) {
    if (!deck || !deck.session || deck.session.order.length === 0 || deck.session.isCompleted) {
      return null;
    }
    const cardId = deck.session.order[deck.session.index];
    return Storage.getCardById(deck, cardId);
  }

  function flipCard() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || currentTab !== 'study' || deck.session.order.length === 0 || deck.session.isCompleted) return;
    TTS.stop();
    deck.session.isFlipped = !deck.session.isFlipped;
    persistState();
    renderStudyView(deck);
    triggerCardAnimation();
  }

  function goPrev() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || currentTab !== 'study' || deck.session.index <= 0 || deck.session.isCompleted) return;
    TTS.stop();
    deck.session.index--;
    deck.session.isFlipped = false;
    persistState();
    renderStudyView(deck);
    triggerCardAnimation();
  }

  function goNext() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || currentTab !== 'study' || deck.session.isCompleted) return;
    if (deck.session.index >= deck.session.order.length - 1) return;
    TTS.stop();
    deck.session.index++;
    deck.session.isFlipped = false;
    persistState();
    renderStudyView(deck);
    triggerCardAnimation();
  }

  function rateCurrentCard(newStatus) {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;

    TTS.stop();
    card.status = newStatus;
    deck.updatedAt = Date.now();

    if (deck.session.index >= deck.session.order.length - 1) {
      deck.session.isCompleted = true;
      deck.session.isFlipped = false;
    } else {
      deck.session.index++;
      deck.session.isFlipped = false;
      triggerCardAnimation();
    }

    persistState();
    renderAll();
  }

  function toggleBookmarkCurrent() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;
    card.bookmarked = !card.bookmarked;
    persistState();
    renderAll();
  }

  function speakCurrentSide() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;

    const showingBackData = deck.session.reverseMode ? !deck.session.isFlipped : deck.session.isFlipped;
    const text = showingBackData ? card.back : card.front;
    const lang = showingBackData ? state.settings.ttsLangBack : state.settings.ttsLangFront;

    TTS.speak(text, {
      lang: lang,
      rate: state.settings.ttsRate,
      onStart: function () {
        dom['btn-card-tts'].classList.add('speaking');
      },
      onEnd: function () {
        dom['btn-card-tts'].classList.remove('speaking');
      }
    });
  }

  function toggleShuffle() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    TTS.stop();
    if (deck.session.isShuffled) {
      Storage.rebuildSessionOrder(deck, { shuffle: false });
      showToast('원래 순서로 되돌렸습니다.');
    } else {
      Storage.rebuildSessionOrder(deck, { shuffle: true });
      showToast('카드를 무작위로 섞었습니다.');
    }
    persistState();
    renderStudyView(deck);
    triggerCardAnimation();
  }

  function toggleReverse() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    TTS.stop();
    deck.session.reverseMode = !deck.session.reverseMode;
    deck.session.isFlipped = false;
    persistState();
    renderStudyView(deck);
    triggerCardAnimation();
    showToast(deck.session.reverseMode ? '뒤→앞(역방향) 모드로 전환했습니다.' : '앞→뒤 모드로 전환했습니다.');
  }

  function setFilterMode(mode, shouldShuffle) {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    TTS.stop();
    deck.session.filterMode = mode;
    Storage.rebuildSessionOrder(deck, { shuffle: Boolean(shouldShuffle) });
    persistState();
    renderStudyView(deck);
  }

  /* =========================================================
     가져오기 (엑셀 붙여넣기 & TXT 업로드/다운로드)
     ========================================================= */
  function openImportModal(defaultMode) {
    const deck = Storage.getActiveDeck(state);
    const modeSelect = dom['import-mode-select'];
    const hasDeck = Boolean(deck);

    modeSelect.querySelector('[value="append"]').disabled = !hasDeck;
    modeSelect.querySelector('[value="replace"]').disabled = !hasDeck;

    const chosenMode = (!hasDeck || defaultMode === 'new-deck') ? 'new-deck' : (defaultMode || 'append');
    modeSelect.value = chosenMode;
    syncImportModeUI();

    dom['import-deck-name'].value = '';
    dom['import-textarea'].value = '';
    updateImportPreview();
    openModal('import-modal');
    setTimeout(function () {
      if (modeSelect.value === 'new-deck') dom['import-deck-name'].focus();
      else dom['import-textarea'].focus();
    }, 30);
  }

  function syncImportModeUI() {
    const isNew = dom['import-mode-select'].value === 'new-deck';
    dom['import-deck-name-row'].classList.toggle('hidden', !isNew);
  }

  function updateImportPreview() {
    const raw = dom['import-textarea'].value;
    parsedImportResult = Parser.parseExcelTSV(raw);

    const previewBox = dom['import-preview-box'];
    const listEl = dom['import-preview-list'];
    const confirmBtn = dom['btn-import-confirm'];

    if (!raw.trim()) {
      previewBox.classList.add('hidden');
      confirmBtn.disabled = true;
      return;
    }

    previewBox.classList.remove('hidden');
    const count = parsedImportResult.cards.length;
    dom['import-preview-count'].textContent = count + '장의 카드가 감지되었습니다.';
    confirmBtn.disabled = count === 0;

    const warns = [];
    if (parsedImportResult.skippedRows > 0) {
      warns.push('형식 불완전 ' + parsedImportResult.skippedRows + '행 제외');
    }
    if (parsedImportResult.extraColumnRows > 0) {
      warns.push('3열 이후 데이터 ' + parsedImportResult.extraColumnRows + '행 무시');
    }
    if (warns.length > 0) {
      dom['import-preview-warn'].textContent = warns.join(' · ');
      dom['import-preview-warn'].classList.remove('hidden');
    } else {
      dom['import-preview-warn'].classList.add('hidden');
    }

    listEl.innerHTML = '';
    parsedImportResult.cards.slice(0, 3).forEach(function (card) {
      const row = document.createElement('div');
      row.className = 'preview-row';

      const c1 = document.createElement('div');
      c1.className = 'preview-cell';
      c1.textContent = card.front;

      const c2 = document.createElement('div');
      c2.className = 'preview-cell';
      c2.textContent = card.back;

      row.appendChild(c1);
      row.appendChild(c2);
      listEl.appendChild(row);
    });
  }

  function confirmImport() {
    const cards = parsedImportResult.cards;
    if (cards.length === 0) return;

    const mode = dom['import-mode-select'].value;
    if (mode === 'new-deck') {
      const name = dom['import-deck-name'].value.trim() || '새 덱 ' + (state.decks.length + 1);
      Storage.createDeck(state, name, cards);
      currentTab = 'study';
      showToast('"' + name + '" 덱에 ' + cards.length + '장을 가져왔습니다.');
    } else {
      const deck = Storage.getActiveDeck(state);
      if (!deck) return;
      Storage.addCardsToDeck(deck, cards, mode);
      showToast(cards.length + '장의 카드를 ' + (mode === 'replace' ? '덮어썼습니다.' : '추가했습니다.'));
    }

    persistState();
    closeModal('import-modal');
    renderAll();
  }

  function handleTxtFileRead(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      const text = typeof e.target.result === 'string' ? e.target.result : '';
      const baseName = file.name.replace(/\.[^.]+$/, '');

      if (filePickerMode === 'quick-new-deck') {
        const res = Parser.parseExcelTSV(text);
        if (res.cards.length === 0) {
          openImportModal('new-deck');
          dom['import-deck-name'].value = baseName;
          dom['import-textarea'].value = text;
          updateImportPreview();
          showToast('유효한 2열(탭 구분) 카드를 찾지 못해 내용을 미리보기로 열었습니다.');
          return;
        }
        Storage.createDeck(state, baseName, res.cards);
        currentTab = 'study';
        persistState();
        closeSidebar();
        renderAll();
        showToast('"' + baseName + '" 덱(' + res.cards.length + '장)을 불러왔습니다.');
      } else {
        if (dom['import-mode-select'].value === 'new-deck' && !dom['import-deck-name'].value.trim()) {
          dom['import-deck-name'].value = baseName;
        }
        dom['import-textarea'].value = text;
        updateImportPreview();
      }
    };
    reader.readAsText(file, 'UTF-8');
  }

  function downloadActiveDeckTxt() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || deck.cards.length === 0) return;

    const tsv = Parser.serializeToTSV(deck.cards);
    const blob = new Blob(['\uFEFF' + tsv], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    const safeName = deck.name.replace(/[\\/:*?"<>|]/g, '_');
    a.href = url;
    a.download = safeName + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('"' + safeName + '.txt" 파일을 다운로드했습니다.');
  }

  /* =========================================================
     개별 카드 편집 / 덱 이름 변경 모달
     ========================================================= */
  function openCardModal(cardId) {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;

    editingCardId = cardId || null;
    if (editingCardId) {
      const card = Storage.getCardById(deck, editingCardId);
      if (!card) return;
      dom['card-modal-title'].textContent = '카드 수정';
      dom['card-front-input'].value = card.front;
      dom['card-back-input'].value = card.back;
    } else {
      dom['card-modal-title'].textContent = '새 카드 1장 추가';
      dom['card-front-input'].value = '';
      dom['card-back-input'].value = '';
    }

    openModal('card-modal');
    setTimeout(function () {
      dom['card-front-input'].focus();
    }, 30);
  }

  function saveCardModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;

    const front = dom['card-front-input'].value.trim();
    const back = dom['card-back-input'].value.trim();
    if (!front || !back) {
      showToast('앞면과 뒷면을 모두 입력해 주세요.');
      return;
    }

    if (editingCardId) {
      Storage.updateCard(deck, editingCardId, front, back);
      showToast('카드를 수정했습니다.');
    } else {
      Storage.addSingleCard(deck, front, back);
      showToast('새 카드를 추가했습니다.');
    }

    persistState();
    closeModal('card-modal');
    renderAll();
  }

  function openRenameModal(deckId) {
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    renamingDeckId = deckId;
    dom['deck-rename-input'].value = deck.name;
    openModal('deck-rename-modal');
    setTimeout(function () {
      dom['deck-rename-input'].focus();
      dom['deck-rename-input'].select();
    }, 30);
  }

  function saveRenameModal() {
    const newName = dom['deck-rename-input'].value.trim();
    if (!newName) {
      showToast('덱 이름을 입력해 주세요.');
      return;
    }
    if (Storage.renameDeck(state, renamingDeckId, newName)) {
      persistState();
      closeModal('deck-rename-modal');
      renderAll();
      showToast('덱 이름을 변경했습니다.');
    }
  }

  /* =========================================================
     이벤트 바인딩 (클릭, 단축키, 모바일 스와이프)
     ========================================================= */
  function bindEvents() {
    // 툴바 버튼 클릭 시 포커스가 남아 Space 키를 가로채지 않도록 blur 처리
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('button');
      if (btn && !btn.closest('.modal')) {
        btn.blur();
      }
    });

    // 사이드바
    dom['btn-open-sidebar'].addEventListener('click', openSidebar);
    dom['btn-close-sidebar'].addEventListener('click', closeSidebar);
    dom['sidebar-backdrop'].addEventListener('click', closeSidebar);

    dom['btn-new-deck'].addEventListener('click', function () {
      closeSidebar();
      openImportModal('new-deck');
    });

    dom['btn-sidebar-upload-txt'].addEventListener('click', function () {
      filePickerMode = 'quick-new-deck';
      dom['hidden-file-input'].value = '';
      dom['hidden-file-input'].click();
    });

    // 빈 초기 화면
    dom['btn-empty-paste'].addEventListener('click', function () {
      openImportModal('new-deck');
    });
    dom['btn-empty-upload'].addEventListener('click', function () {
      filePickerMode = 'quick-new-deck';
      dom['hidden-file-input'].value = '';
      dom['hidden-file-input'].click();
    });

    // 상단 탭 & 설정
    dom['tab-study'].addEventListener('click', function () {
      currentTab = 'study';
      renderAll();
    });
    dom['tab-manage'].addEventListener('click', function () {
      TTS.stop();
      currentTab = 'manage';
      renderAll();
    });

    dom['font-scale-control'].addEventListener('click', function (e) {
      const btn = e.target.closest('[data-font-scale]');
      if (!btn) return;
      state.settings.fontScale = btn.getAttribute('data-font-scale');
      persistState();
      applySettings();
    });

    dom['btn-theme-toggle'].addEventListener('click', function () {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      persistState();
      applySettings();
    });

    dom['btn-tts-settings'].addEventListener('click', function () {
      openModal('tts-modal');
    });
    dom['btn-help'].addEventListener('click', function () {
      openModal('help-modal');
    });

    // TTS 설정 변경
    dom['tts-lang-front'].addEventListener('change', function () {
      state.settings.ttsLangFront = dom['tts-lang-front'].value;
      persistState();
    });
    dom['tts-lang-back'].addEventListener('change', function () {
      state.settings.ttsLangBack = dom['tts-lang-back'].value;
      persistState();
    });
    dom['tts-rate-select'].addEventListener('change', function () {
      state.settings.ttsRate = Number(dom['tts-rate-select'].value) || 1.0;
      persistState();
    });

    // 학습 툴바 & 필터
    dom['study-view'].querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setFilterMode(btn.getAttribute('data-filter'), false);
      });
    });

    dom['btn-shuffle'].addEventListener('click', toggleShuffle);
    dom['btn-reverse'].addEventListener('click', toggleReverse);
    dom['btn-reset-filter'].addEventListener('click', function () {
      setFilterMode('all', false);
    });
    dom['btn-empty-deck-add'].addEventListener('click', function () {
      openImportModal('append');
    });

    // 완료 화면 액션
    dom['btn-retry-unknown'].addEventListener('click', function () {
      setFilterMode('unknown', false);
    });
    dom['btn-restart-shuffle'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck) return;
      Storage.rebuildSessionOrder(deck, { shuffle: true });
      persistState();
      renderStudyView(deck);
    });
    dom['btn-restart-all'].addEventListener('click', function () {
      setFilterMode('all', false);
    });
    dom['btn-retry-bookmarked'].addEventListener('click', function () {
      setFilterMode('bookmarked', false);
    });

    // 카드 조작 & 채점
    dom['flashcard'].addEventListener('click', function (e) {
      if (justSwiped) return;
      if (e.target.closest('button')) return;
      // 사용자가 텍스트를 드래그 선택 중이면 뒤집지 않음
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.length > 0) return;
      flipCard();
    });

    dom['btn-card-tts'].addEventListener('click', function (e) {
      e.stopPropagation();
      speakCurrentSide();
    });
    dom['btn-card-bookmark'].addEventListener('click', function (e) {
      e.stopPropagation();
      toggleBookmarkCurrent();
    });
    dom['btn-card-edit'].addEventListener('click', function (e) {
      e.stopPropagation();
      const deck = Storage.getActiveDeck(state);
      const card = getCurrentCard(deck);
      if (card) openCardModal(card.id);
    });

    dom['btn-prev'].addEventListener('click', goPrev);
    dom['btn-next'].addEventListener('click', goNext);
    dom['btn-flip'].addEventListener('click', flipCard);
    dom['btn-known'].addEventListener('click', function () {
      rateCurrentCard('known');
    });
    dom['btn-unknown'].addEventListener('click', function () {
      rateCurrentCard('unknown');
    });

    // 카드 관리 뷰
    dom['manage-search'].addEventListener('input', function () {
      searchQuery = dom['manage-search'].value;
      const deck = Storage.getActiveDeck(state);
      if (deck) renderManageView(deck);
    });
    dom['btn-manage-add-one'].addEventListener('click', function () {
      openCardModal(null);
    });
    dom['btn-manage-paste'].addEventListener('click', function () {
      openImportModal('append');
    });
    dom['btn-manage-upload'].addEventListener('click', function () {
      openImportModal('append');
    });
    dom['btn-manage-download'].addEventListener('click', downloadActiveDeckTxt);
    dom['btn-reset-progress'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || deck.cards.length === 0) return;
      openConfirmModal({
        title: '학습 기록 초기화',
        message: '이 덱의 알아요/몰라요 학습 기록을 모두 초기화할까요?',
        confirmText: '초기화',
        onConfirm: function () {
          deck.cards.forEach(function (c) { c.status = 'unseen'; });
          deck.session.filterMode = 'all';
          Storage.rebuildSessionOrder(deck, { shuffle: false });
          persistState();
          renderAll();
          showToast('학습 기록을 초기화했습니다.');
        }
      });
    });

    // 가져오기 모달 & 파일 드롭존
    dom['import-mode-select'].addEventListener('change', syncImportModeUI);
    dom['import-textarea'].addEventListener('input', updateImportPreview);
    dom['btn-import-confirm'].addEventListener('click', confirmImport);
    dom['btn-modal-pick-file'].addEventListener('click', function () {
      filePickerMode = 'import-modal';
      dom['hidden-file-input'].value = '';
      dom['hidden-file-input'].click();
    });

    dom['hidden-file-input'].addEventListener('change', function () {
      const file = dom['hidden-file-input'].files && dom['hidden-file-input'].files[0];
      if (file) handleTxtFileRead(file);
    });

    dom['txt-dropzone'].addEventListener('dragover', function (e) {
      e.preventDefault();
      dom['txt-dropzone'].classList.add('drag-over');
    });
    dom['txt-dropzone'].addEventListener('dragleave', function () {
      dom['txt-dropzone'].classList.remove('drag-over');
    });
    dom['txt-dropzone'].addEventListener('drop', function (e) {
      e.preventDefault();
      dom['txt-dropzone'].classList.remove('drag-over');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) {
        filePickerMode = 'import-modal';
        handleTxtFileRead(file);
      }
    });

    // 개별 카드 모달 & 덱 이름 모달
    dom['btn-card-save'].addEventListener('click', saveCardModal);
    dom['card-modal'].addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        saveCardModal();
      }
    });

    dom['btn-deck-rename-save'].addEventListener('click', saveRenameModal);
    dom['deck-rename-input'].addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveRenameModal();
      }
    });

    // 인앱 확인 모달 확정 버튼
    dom['btn-confirm-ok'].addEventListener('click', function () {
      const cb = pendingConfirmCallback;
      closeModal('confirm-modal');
      if (cb) cb();
    });

    // 모달 닫기 공통
    document.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeModal(el.getAttribute('data-close-modal'));
      });
    });

    // PC 키보드 단축키
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (isAnyModalOpen()) {
          closeAllModals();
        } else {
          closeSidebar();
        }
        return;
      }

      if (e.key === 'Tab' && isAnyModalOpen()) {
        const modalId = activeModalId || MODAL_IDS.find(function (id) {
          return dom[id] && !dom[id].classList.contains('hidden');
        });
        const focusables = getModalFocusableElements(dom[modalId]);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (isAnyModalOpen()) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '?') {
        e.preventDefault();
        openModal('help-modal');
        return;
      }

      const deck = Storage.getActiveDeck(state);
      if (!deck || currentTab !== 'study') return;

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        flipCard();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowUp' || e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        rateCurrentCard('known');
      } else if (e.key === 'ArrowDown' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        rateCurrentCard('unknown');
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBookmarkCurrent();
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        speakCurrentSide();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        toggleReverse();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        toggleShuffle();
      }
    });

    // 모바일 터치 스와이프 (좌/우 이동)
    let touchStartX = 0;
    let touchStartY = 0;
    let trackingSwipe = false;

    dom['flashcard'].addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (e.target.closest('button')) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      trackingSwipe = true;
    }, { passive: true });

    dom['flashcard'].addEventListener('touchmove', function (e) {
      if (!trackingSwipe || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) > 15 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const clamped = Math.max(-70, Math.min(70, dx * 0.45));
        dom['flashcard'].style.transform = 'translateX(' + clamped + 'px)';
      }
    }, { passive: true });

    dom['flashcard'].addEventListener('touchend', function (e) {
      if (!trackingSwipe) return;
      trackingSwipe = false;
      dom['flashcard'].style.transform = '';

      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;

      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        justSwiped = true;
        setTimeout(function () { justSwiped = false; }, 250);
        if (dx < 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    }, { passive: true });
  }

  function init() {
    cacheDom();
    state = Storage.loadState();
    applySettings();
    bindEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
