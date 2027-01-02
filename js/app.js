/**
 * app.js — 플래시카드 웹앱 UI 렌더링, 학습 흐름, 적응형 큰 글씨, 단축키 & 스와이프 제어
 */
(function (root) {
  'use strict';

  const App = root.FlashcardApp;
  const Parser = App.Parser;
  const Storage = App.Storage;
  const Cloze = App.Cloze;
  const Chunker = App.Chunker;
  const Quiz = App.Quiz;
  const TTS = App.TTS;
  const Sync = App.Sync;
  const Print = App.Print;

  let state = null;
  let syncConfig = null;
  let autoSyncTimer = null;
  let autoSyncIntervalTimer = null;
  let syncDirty = false;
  let initialPullPending = false;
  let lastExitFlushAt = 0;
  let syncBusy = false;
  let currentSyncTab = 'cloud';
  let currentPassTab = 'global';
  let currentTab = 'study'; // 'study' | 'manage'
  let searchQuery = '';
  let manageFilter = 'all'; // 'all' | 'known' | 'unknown' | 'unseen' | 'bookmarked'
  let manageMode = 'browse'; // 'browse' | 'quick-edit' | 'select'
  let selectedCardIds = new Set();
  let parsedImportResult = { cards: [], skippedRows: 0, extraColumnRows: 0, partialSideRows: 0, detectedMaxColumns: 0 };
  let importSchemaDraft = null;
  let renameSchemaDraft = null;
  let editingCardId = null;
  let cardModalChunksDraft = [];
  let chunkBatchTargetCards = [];
  let chunkBatchParsed = null;
  const chunkAutoTranslateInFlight = new Map();
  const chunkAutoTranslateFailed = new Set();
  let chunkOfflineToastShown = false;
  let exampleResizeRaf = 0;
  let renamingDeckId = null;
  let editingFolderId = null;
  let filePickerMode = 'import-modal'; // 'import-modal' | 'quick-new-deck'
  let toastTimer = null;
  let pendingUndoSnapshot = null;
  let draggedDeckId = null;
  let draggedCardId = null;
  const passLightPopover = {
    anchorEl: null,
    pinned: false,
    hideTimer: null
  };
  let justSwiped = false;
  let lastFocusedElement = null;
  let activeModalId = null;
  let pendingConfirmCallback = null;
  let presSetupStartFrom = 'first';
  let presJustSwiped = false;
  let draftPrintSettings = null;
  let printPreviewSpreadIndex = 0;
  let printDocumentTitleBackup = null;
  const PRESET_SET_SIZES = new Set([0, 10, 15, 20, 30, 50]);
  let studySetCustomActive = false;
  let activeActivity = 'cards'; // 'cards' | 'meaning' | 'cloze' | 'test' | 'match'
  let quizSession = null;
  let quizAutoAdvanceTimer = null;
  let quizAutoAdvanceToken = 0;
  const matchGame = {
    active: false,
    tiles: [],
    pairs: 0,
    boardPairs: 10,
    goalPairs: 10,
    matchedCount: 0,
    cardQueue: [],
    poolCards: [],
    refillState: null,
    refillTimers: [],
    mismatchTimer: null,
    mismatchIndices: [],
    generation: 0,
    selectedIndex: -1,
    locked: false,
    mistakes: 0,
    penaltyMs: 0,
    startTime: 0,
    elapsedMs: 0,
    rafId: null,
    finished: false,
    fromSide: 0,
    toSide: 1,
    setLabel: '',
    pendingRecord: null,
    penaltyTimer: null,
    lastSpokenText: '',
    lastSpokenLang: 'auto'
  };
  const presentation = {
    active: false,
    deckId: null,
    order: [],
    reverseMode: false,
    faceOrderBadge: '',
    index: 0,
    stepIndex: 0,
    steps: [],
    paused: false,
    isFinished: false,
    autoAdvance: true,
    frontSec: 3,
    backSec: 2,
    autoTts: false,
    loop: false,
    stepDurationMs: 3000,
    remainingMs: 3000,
    rafId: null,
    lastTick: 0,
    usedFullscreen: false
  };
  const MODAL_IDS = [
    'import-modal', 'card-modal', 'deck-rename-modal', 'folder-modal', 'transfer-modal',
    'tts-modal', 'pass-criteria-modal', 'help-modal', 'sync-modal', 'confirm-modal', 'presentation-setup-modal',
    'print-modal', 'match-history-modal', 'match-hof-modal', 'face-order-modal'
  ];

  const dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  function cacheDom() {
    const ids = [
      'app-shell', 'sidebar-backdrop', 'deck-sidebar', 'btn-collapse-sidebar', 'btn-expand-sidebar',
      'btn-close-sidebar', 'btn-open-sidebar',
      'btn-new-deck', 'btn-new-folder', 'deck-list', 'btn-sidebar-upload-txt', 'active-deck-title',
      'view-tabs', 'tab-study', 'tab-manage', 'topbar-study-filters', 'font-scale-control',
      'btn-sync', 'btn-print', 'btn-pass-criteria', 'btn-sidebar-pass-criteria', 'btn-tts-settings', 'btn-help', 'btn-theme-toggle',
      'empty-state', 'btn-empty-paste', 'btn-empty-upload', 'btn-empty-sync',
      'study-view', 'count-all', 'count-unknown', 'count-bookmarked',
      'btn-reset-unknown', 'btn-reset-bookmarked',
      'btn-shuffle', 'label-shuffle', 'btn-reverse', 'label-reverse', 'btn-study-add-card', 'btn-presentation',
      'progress-fill', 'progress-text', 'stat-known', 'stat-unknown',
      'filter-empty-state', 'filter-empty-message', 'btn-reset-filter', 'btn-empty-deck-add',
      'completion-view', 'completion-title', 'comp-accuracy', 'comp-known', 'comp-unknown',
      'btn-retry-unknown', 'comp-retry-count', 'btn-restart-shuffle', 'btn-restart-all', 'btn-retry-bookmarked', 'btn-back-to-last',
      'card-stage', 'flashcard', 'card-watermark', 'card-word-counter', 'card-reverse-badge', 'card-status-chip',
      'study-set-size', 'study-set-custom-wrap', 'study-set-custom-input', 'study-set-index',
      'btn-card-chunk-gloss', 'btn-card-auto-tts', 'btn-card-tts', 'btn-card-bookmark', 'btn-card-edit', 'btn-card-delete',
      'card-face-steps', 'card-body', 'card-text', 'card-hint',
      'btn-prev', 'btn-unknown', 'btn-flip', 'label-flip', 'btn-known', 'btn-next', 'label-next',
      'manage-view', 'manage-search', 'btn-manage-add-one', 'btn-manage-paste',
      'btn-manage-upload', 'btn-manage-download', 'btn-manage-chunk-batch', 'btn-manage-quick-edit', 'btn-manage-select-mode',
      'quick-add-row', 'quick-add-fields', 'btn-quick-add-submit',
      'bulk-action-bar', 'bulk-select-all', 'bulk-selected-count',
      'btn-bulk-bookmark-on', 'btn-bulk-bookmark-off', 'btn-bulk-transfer', 'btn-bulk-delete',
      'manage-count-info', 'btn-reset-progress', 'card-list',
      'hidden-file-input',
      'import-modal', 'import-mode-select', 'import-deck-name-row', 'import-deck-name',
      'import-deck-folder-row', 'import-deck-folder',
      'import-schema-section', 'import-preset-group', 'import-side-count-select', 'import-side-labels-grid',
      'import-cloze-row', 'import-cloze-enabled', 'import-cloze-selectors', 'import-cloze-source', 'import-cloze-target',
      'import-existing-schema-info',
      'txt-dropzone', 'btn-modal-pick-file', 'import-textarea', 'import-textarea-label', 'import-textarea-hint', 'import-inline-col-select',
      'import-preview-box', 'import-detect-banner', 'import-preview-count', 'import-preview-warn', 'import-preview-list', 'btn-import-confirm',
      'card-modal', 'card-modal-title', 'card-sides-container', 'card-chunk-editor', 'btn-card-chunk-auto', 'btn-card-chunk-add', 'btn-card-chunk-clear', 'card-chunk-rows', 'card-cloze-preview', 'btn-card-save',
      'chunk-batch-modal', 'chunk-batch-scope', 'chunk-batch-summary', 'btn-chunk-batch-copy', 'chunk-batch-prompt-preview', 'chunk-batch-input', 'chunk-batch-status', 'btn-chunk-batch-apply',
      'face-order-modal', 'btn-face-order-forward', 'btn-face-order-reverse', 'btn-face-order-all', 'face-order-preview', 'face-order-list', 'btn-face-order-reset', 'btn-face-order-apply',
      'deck-rename-modal', 'deck-rename-input', 'deck-folder-select', 'deck-archived-toggle',
      'rename-preset-group', 'rename-side-count-select', 'rename-side-labels-grid',
      'rename-cloze-row', 'rename-cloze-enabled', 'rename-cloze-selectors', 'rename-cloze-source', 'rename-cloze-target',
      'btn-deck-rename-save', 'btn-deck-rename-delete',
      'folder-modal', 'folder-modal-title', 'folder-name-input', 'btn-folder-save',
      'transfer-modal', 'transfer-modal-title', 'transfer-summary', 'transfer-target-deck', 'transfer-mode-select', 'btn-transfer-confirm',
      'tts-modal', 'tts-lang-front', 'tts-lang-back', 'tts-rate-select',
      'pass-criteria-modal', 'pass-tab-global', 'pass-tab-deck', 'pass-panel-global', 'pass-panel-deck',
      'pass-global-meaning', 'pass-global-cloze', 'pass-global-match-metric', 'pass-global-match-max', 'pass-global-match-unit', 'pass-global-test', 'btn-pass-reset-default',
      'pass-deck-select', 'pass-deck-override-toggle', 'pass-deck-status-note', 'pass-deck-fields',
      'pass-deck-meaning', 'pass-deck-cloze', 'pass-deck-match-metric', 'pass-deck-match-max', 'pass-deck-match-unit', 'pass-deck-test', 'btn-pass-clear-deck-results', 'btn-pass-save',
      'quiz-pass-badge', 'match-pass-badge',
      'help-modal',
      'sync-modal', 'sync-modal-title', 'sync-tab-cloud', 'sync-tab-pull',
      'sync-panel-cloud', 'sync-panel-pull',
      'sync-status-box', 'sync-status-text', 'sync-last-time',
      'sync-token-input', 'sync-gist-id-input',
      'sync-auto-pull-toggle', 'sync-auto-pull-strategy',
      'sync-auto-mode', 'sync-auto-interval-row', 'sync-auto-interval-input',
      'sync-unload-toggle', 'sync-merge-strategy',
      'btn-sync-push', 'btn-sync-pull', 'btn-sync-disconnect',
      'btn-copy-share-url', 'btn-copy-connect-code', 'sync-connect-code-input', 'btn-apply-connect-code',
      'sync-quick-gist-input', 'sync-quick-strategy', 'sync-quick-status', 'btn-sync-quick-pull',
      'confirm-modal', 'confirm-modal-title', 'confirm-message', 'btn-confirm-ok',
      'presentation-setup-modal', 'pres-setup-summary', 'pres-start-first', 'pres-start-current',
      'pres-auto-advance-toggle', 'pres-timing-group', 'pres-front-label', 'pres-front-sec',
      'pres-back-label', 'pres-back-sec', 'pres-auto-tts-row', 'pres-auto-tts-toggle',
      'pres-loop-toggle', 'btn-pres-start',
      'presentation-overlay', 'pres-deck-title', 'pres-progress-text', 'pres-face-badge', 'pres-reverse-badge',
      'btn-pres-chunk-gloss', 'btn-pres-tts', 'btn-pres-bookmark', 'btn-pres-exit-top',
      'pres-timer-fill', 'pres-timer-label',
      'pres-card', 'pres-watermark', 'pres-card-body', 'pres-card-text',
      'pres-complete', 'pres-complete-title', 'pres-complete-desc', 'btn-pres-restart', 'btn-pres-complete-exit',
      'btn-pres-prev', 'btn-pres-play-pause', 'btn-pres-next', 'btn-pres-mode-toggle', 'btn-pres-exit',
      'print-modal', 'print-mode-desc', 'print-flip-row', 'print-filter-select',
      'print-practice-options', 'print-practice-side', 'print-practice-rows',
      'print-col-row', 'print-density-row', 'print-checks-row', 'print-preview-title',
      'btn-print-col-2', 'btn-print-col-4',
      'btn-print-density-large', 'btn-print-density-medium', 'btn-print-density-compact',
      'print-show-guides', 'print-show-meta', 'print-summary-badge', 'print-preview-stage',
      'btn-print-preview-prev', 'print-preview-label', 'btn-print-preview-next',
      'btn-print-execute', 'print-root',
      'quiz-count-meaning', 'btn-mode-meaning', 'quiz-count-cloze', 'btn-mode-cloze',
      'btn-mode-match', 'quiz-count-test', 'btn-mode-test',
      'activity-toolbar-actions', 'btn-activity-exit',
      'quiz-stage', 'quiz-mode-badge', 'quiz-progress-text', 'quiz-stat-correct', 'quiz-stat-wrong',
      'btn-quiz-auto-tts', 'icon-quiz-auto-tts', 'label-quiz-auto-tts', 'btn-quiz-tts',
      'quiz-side-picker', 'quiz-from-side', 'quiz-to-side',
      'quiz-question-card', 'quiz-type-badge', 'quiz-hint-badge', 'quiz-prompt-body', 'quiz-prompt-text',
      'quiz-options', 'quiz-typed-wrap', 'quiz-typed-input', 'btn-quiz-submit', 'btn-quiz-giveup', 'quiz-footer-hint',
      'quiz-feedback', 'quiz-feedback-status', 'quiz-bookmark-chip', 'quiz-feedback-detail',
      'btn-quiz-next',
      'quiz-result-view', 'quiz-result-title', 'quiz-res-accuracy', 'quiz-res-correct', 'quiz-res-wrong', 'quiz-res-time',
      'quiz-res-breakdown', 'quiz-wrong-list',
      'btn-quiz-retry-wrong', 'btn-quiz-study-bookmarked', 'btn-quiz-mark-unknown', 'btn-quiz-restart', 'btn-quiz-done-exit',
      'match-stage', 'match-timer', 'match-penalty-pop', 'match-best-badge', 'match-matched-count',
      'match-goal-select', 'btn-match-history', 'match-history-count',
      'btn-match-auto-tts', 'icon-match-auto-tts', 'label-match-auto-tts', 'btn-match-tts',
      'match-from-side', 'match-to-side', 'btn-match-restart',
      'match-board', 'match-result-view', 'match-result-title', 'match-result-time', 'match-result-record-badge',
      'match-result-meta', 'match-record-save-box', 'match-record-auto-meta', 'match-record-form',
      'match-record-player-name', 'btn-match-save-record', 'match-record-saved-banner',
      'match-result-history-title', 'btn-match-open-history', 'match-history-list',
      'btn-match-play-again', 'btn-match-done-exit',
      'match-history-modal', 'match-history-summary', 'match-history-filter-pairs',
      'match-history-sort', 'match-history-search', 'match-history-table-wrap', 'btn-match-history-clear',
      'btn-match-hall-of-fame', 'match-hof-modal', 'match-hof-summary', 'match-hof-pairs-filter',
      'match-hof-scope-filter', 'match-hof-list', 'btn-match-hof-open-history',
      'toast', 'toast-message', 'btn-toast-undo', 'pass-light-popover'
    ];
    ids.forEach(function (id) {
      dom[id] = $(id);
    });
  }

  function clearUndoState() {
    pendingUndoSnapshot = null;
    if (dom['btn-toast-undo']) {
      dom['btn-toast-undo'].classList.add('hidden');
    }
  }

  function showToast(message, options) {
    if (!dom['toast']) return;
    const opts = options || {};
    const hasUndo = Boolean(opts.undoSnapshot);

    if (dom['toast-message']) {
      dom['toast-message'].textContent = message;
    } else {
      dom['toast'].textContent = message;
    }

    if (hasUndo) {
      pendingUndoSnapshot = opts.undoSnapshot;
      if (dom['btn-toast-undo']) dom['btn-toast-undo'].classList.remove('hidden');
    } else {
      clearUndoState();
    }

    dom['toast'].classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    const duration = typeof opts.duration === 'number' ? opts.duration : (hasUndo ? 5000 : 2400);
    toastTimer = setTimeout(function () {
      dom['toast'].classList.add('hidden');
      clearUndoState();
    }, duration);
  }

  function handleUndoToast() {
    if (!pendingUndoSnapshot) return;
    const snap = pendingUndoSnapshot;
    clearUndoState();
    if (toastTimer) clearTimeout(toastTimer);
    dom['toast'].classList.add('hidden');

    Storage.restoreUndoSnapshot(state, snap);
    selectedCardIds.clear();
    persistState();
    renderAll();
    showToast('삭제를 되돌렸습니다.');
  }

  function persistState(options) {
    const res = Storage.saveState(state);
    if (!res.ok) {
      showToast('브라우저 저장 공간에 저장하지 못했습니다.');
    }
    if (!(options && options.skipAutoSync)) {
      syncDirty = true;
      updateSyncUI();
      if (
        Sync &&
        syncConfig &&
        syncConfig.token &&
        syncConfig.gistId &&
        !initialPullPending &&
        syncConfig.autoSyncMode === 'immediate'
      ) {
        scheduleAutoSync();
      }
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
    if (typeof refitActiveExampleText === 'function') {
      refitActiveExampleText();
    }

    if (!TTS.isSupported()) {
      dom['btn-tts-settings'].classList.add('hidden');
      dom['btn-card-tts'].classList.add('hidden');
      dom['btn-pres-tts'].classList.add('hidden');
      dom['pres-auto-tts-row'].classList.add('hidden');
      if (dom['btn-quiz-auto-tts']) dom['btn-quiz-auto-tts'].classList.add('hidden');
      if (dom['btn-quiz-tts']) dom['btn-quiz-tts'].classList.add('hidden');
      if (dom['btn-match-auto-tts']) dom['btn-match-auto-tts'].classList.add('hidden');
      if (dom['btn-match-tts']) dom['btn-match-tts'].classList.add('hidden');
    } else {
      dom['btn-tts-settings'].classList.remove('hidden');
      dom['btn-card-tts'].classList.remove('hidden');
      dom['btn-pres-tts'].classList.remove('hidden');
      dom['pres-auto-tts-row'].classList.remove('hidden');
    }
    syncCardAutoTtsUI();

    dom['tts-lang-front'].value = state.settings.ttsLangFront;
    dom['tts-lang-back'].value = state.settings.ttsLangBack;
    dom['tts-rate-select'].value = String(state.settings.ttsRate);

    const quizCfg = Storage.sanitizeQuizSettings(state.settings.quiz);
    state.settings.quiz = quizCfg;
    if (dom['quiz-count-meaning']) dom['quiz-count-meaning'].value = String(quizCfg.meaningCount);
    if (dom['quiz-count-cloze']) dom['quiz-count-cloze'].value = String(quizCfg.clozeCount);
    if (dom['quiz-count-test']) dom['quiz-count-test'].value = String(quizCfg.testCount);
    if (dom['match-goal-select']) dom['match-goal-select'].value = String(quizCfg.matchGoalPairs);

    applySidebarCollapsedState();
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

  function isTouchDevice() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  function triggerCardAnimation(kind) {
    const el = dom['flashcard'];
    if (!el) return;
    const cls = kind === 'flip' ? 'anim-flip' : 'anim-reveal';
    el.classList.remove('anim-reveal', 'anim-flip');
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        el.classList.add(cls);
      });
    } else {
      el.classList.add(cls);
    }
    if (kind !== 'flip' && dom['card-word-counter']) {
      const counter = dom['card-word-counter'];
      counter.classList.remove('anim-word-change');
      void counter.offsetWidth;
      counter.classList.add('anim-word-change');
    }
  }

  function openSidebar() {
    dom['deck-sidebar'].classList.add('open');
    dom['sidebar-backdrop'].classList.remove('hidden');
  }

  function closeSidebar() {
    hidePassLightPopover();
    dom['deck-sidebar'].classList.remove('open');
    dom['sidebar-backdrop'].classList.add('hidden');
  }

  function applySidebarCollapsedState() {
    const collapsed = Boolean(state && state.settings && state.settings.sidebarCollapsed);
    if (dom['app-shell']) {
      dom['app-shell'].classList.toggle('sidebar-collapsed', collapsed);
    }
    if (dom['btn-collapse-sidebar']) {
      dom['btn-collapse-sidebar'].setAttribute('aria-expanded', String(!collapsed));
    }
    if (dom['btn-expand-sidebar']) {
      dom['btn-expand-sidebar'].setAttribute('aria-expanded', String(!collapsed));
      dom['btn-expand-sidebar'].classList.toggle('hidden', !collapsed);
    }
  }

  function setSidebarCollapsed(collapsed, moveFocus) {
    state.settings.sidebarCollapsed = Boolean(collapsed);
    applySidebarCollapsedState();
    persistState({ skipAutoSync: true });
    refitActiveExampleText();
    setTimeout(refitActiveExampleText, 260);
    if (moveFocus && typeof window !== 'undefined' && window.innerWidth > 900) {
      if (state.settings.sidebarCollapsed && dom['btn-expand-sidebar']) {
        dom['btn-expand-sidebar'].focus();
      } else if (!state.settings.sidebarCollapsed && dom['btn-collapse-sidebar']) {
        dom['btn-collapse-sidebar'].focus();
      }
    }
  }

  function toggleDesktopSidebar(moveFocus) {
    setSidebarCollapsed(!state.settings.sidebarCollapsed, moveFocus);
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
     다중 면(N면) & 빈칸(Cloze) 공용 헬퍼
     ========================================================= */
  function getDeckSideCount(deck) {
    return deck && Number.isFinite(Number(deck.sideCount)) && Number(deck.sideCount) >= 2
      ? Math.max(Storage.MIN_SIDES, Math.min(Storage.MAX_SIDES, Math.floor(Number(deck.sideCount))))
      : 2;
  }

  function getDeckSideLabels(deck) {
    return Storage.getDeckSideLabels(deck);
  }

  function getCardSides(deck, card) {
    return Storage.getCardSides(card, getDeckSideCount(deck));
  }

  function isStandardForwardOrder(order, sideCount) {
    if (!Array.isArray(order) || order.length !== sideCount) return false;
    for (let i = 0; i < sideCount; i++) {
      if (order[i] !== i) return false;
    }
    return true;
  }

  function isStandardReverseOrder(order, sideCount) {
    if (!Array.isArray(order) || order.length !== sideCount) return false;
    for (let i = 0; i < sideCount; i++) {
      if (order[i] !== sideCount - 1 - i) return false;
    }
    return true;
  }

  function getConfiguredFaceOrder(deck) {
    const sideCount = getDeckSideCount(deck);
    const custom = deck && deck.session && typeof Storage.sanitizeFaceOrder === 'function'
      ? Storage.sanitizeFaceOrder(deck.session.faceOrder, sideCount)
      : null;
    if (custom) return custom;
    const base = [];
    for (let i = 0; i < sideCount; i++) base.push(i);
    if (deck && deck.session && deck.session.reverseMode) {
      base.reverse();
    }
    return base;
  }

  function isCustomFaceOrderActive(deck) {
    return !isStandardForwardOrder(getConfiguredFaceOrder(deck), getDeckSideCount(deck));
  }

  function formatFaceOrderSummary(deck) {
    const sideCount = getDeckSideCount(deck);
    const sideLabels = getDeckSideLabels(deck);
    const order = getConfiguredFaceOrder(deck);
    if (isStandardForwardOrder(order, sideCount)) {
      return sideCount >= 3 ? ('1→' + sideCount + '면') : '앞→뒤';
    }
    if (isStandardReverseOrder(order, sideCount)) {
      return sideCount >= 3 ? (sideCount + '→1면 (역방향)') : '뒤→앞 (역방향)';
    }
    if (order.length === 1) {
      const idx = order[0];
      return (idx + 1) + '면만 (' + (sideLabels[idx] || ((idx + 1) + '면')) + ')';
    }
    return order.map(function (i) { return i + 1; }).join('→') + '면 (맞춤)';
  }

  function formatFaceOrderBadge(deck) {
    const sideCount = getDeckSideCount(deck);
    const order = getConfiguredFaceOrder(deck);
    if (isStandardForwardOrder(order, sideCount)) return '';
    if (isStandardReverseOrder(order, sideCount)) return '역방향';
    if (order.length === 1) return (order[0] + 1) + '면만';
    return '맞춤 ' + order.map(function (i) { return i + 1; }).join('→');
  }

  function applyDeckFaceOrder(deck, rawOrder) {
    if (!deck || !deck.session) return [];
    const sideCount = getDeckSideCount(deck);
    const cleaned = (typeof Storage.sanitizeFaceOrder === 'function'
      ? Storage.sanitizeFaceOrder(rawOrder, sideCount)
      : null) || [0];
    if (isStandardForwardOrder(cleaned, sideCount)) {
      deck.session.faceOrder = null;
      deck.session.reverseMode = false;
    } else if (isStandardReverseOrder(cleaned, sideCount)) {
      deck.session.faceOrder = null;
      deck.session.reverseMode = true;
    } else {
      deck.session.faceOrder = cleaned;
      deck.session.reverseMode = false;
    }
    deck.session.faceIndex = 0;
    deck.session.clozeRevealed = false;
    deck.session.glossRevealed = false;
    deck.session.isFlipped = false;
    resetRevealedChunkGlosses();
    return cleaned;
  }

  function getActiveSideIndices(deck, card) {
    const sideCount = getDeckSideCount(deck);
    const sides = getCardSides(deck, card);
    const custom = deck && deck.session && typeof Storage.sanitizeFaceOrder === 'function'
      ? Storage.sanitizeFaceOrder(deck.session.faceOrder, sideCount)
      : null;

    if (custom) {
      const present = custom.filter(function (idx) {
        return sides[idx] && sides[idx].trim() !== '';
      });
      if (present.length > 0) return present;
      for (let i = 0; i < sideCount; i++) {
        if (sides[i] && sides[i].trim() !== '') return [i];
      }
      return [custom[0]];
    }

    const indices = [0];
    for (let i = 1; i < sideCount; i++) {
      if (sides[i].trim() !== '') {
        indices.push(i);
      }
    }
    if (indices.length === 1 && sideCount >= 2) {
      indices.push(1);
    }
    if (deck && deck.session && deck.session.reverseMode) {
      indices.reverse();
    }
    return indices;
  }

  function getClozeForSide(deck, card, actualSideIdx) {
    if (!Cloze || !deck || !card || !deck.clozeConfig || !deck.clozeConfig.enabled) {
      return null;
    }
    const cfg = deck.clozeConfig;
    if (actualSideIdx !== cfg.targetSide) return null;
    const sides = getCardSides(deck, card);
    const sourceText = sides[cfg.sourceSide] || '';
    const targetText = sides[actualSideIdx] || '';
    if (!sourceText.trim() || !targetText.trim()) return null;
    const res = Cloze.buildClozeSegments(targetText, sourceText, {
      matchInflections: cfg.matchInflections !== false
    });
    return res && res.hasMatch ? res : null;
  }

  const CLOZE_BLANK_LABEL = '(\u00A0\u00A0\u00A0)';

  function createClozeSlotElement(answerText, isRevealed) {
    const canonicalAnswer = String(answerText || '').trim() || CLOZE_BLANK_LABEL;
    const slot = document.createElement('span');
    slot.className = 'cloze-slot';

    const base = document.createElement('span');
    base.className = 'cloze-slot-base';
    base.setAttribute('aria-hidden', 'true');
    base.textContent = canonicalAnswer;

    const overlay = document.createElement('span');
    overlay.className = 'cloze-slot-overlay ' + (isRevealed ? 'cloze-revealed' : 'cloze-blank');
    overlay.textContent = isRevealed ? canonicalAnswer : CLOZE_BLANK_LABEL;

    slot.appendChild(base);
    slot.appendChild(overlay);
    return slot;
  }

  function createGlossMaskSlotElement(koText, isRevealed) {
    const canonicalKo = String(koText || '').trim();
    if (!canonicalKo) return document.createTextNode('');
    const slot = document.createElement('span');
    slot.className = 'cloze-slot is-gloss-mask';
    slot.setAttribute('data-gloss-revealed', isRevealed ? 'true' : 'false');
    slot.setAttribute('data-gloss-text', canonicalKo);

    const base = document.createElement('span');
    base.className = 'cloze-slot-base gloss-mask-base';
    base.setAttribute('aria-hidden', 'true');
    base.textContent = canonicalKo;

    const overlay = document.createElement('span');
    overlay.className = 'cloze-slot-overlay ' + (isRevealed ? 'gloss-mask-revealed' : 'gloss-mask-hidden');
    overlay.textContent = isRevealed ? canonicalKo : '···';

    slot.appendChild(base);
    slot.appendChild(overlay);
    return slot;
  }

  function renderCardContent(containerEl, text, clozeResult, clozeRevealed, options) {
    containerEl.innerHTML = '';
    const opts = options && typeof options === 'object' ? options : {};
    const fixedClozeSlot = Boolean(opts.fixedClozeSlot);
    const targetParent = fixedClozeSlot ? document.createElement('span') : containerEl;
    if (fixedClozeSlot) {
      targetParent.className = 'example-single-wrap';
    }

    if (clozeResult && clozeResult.hasMatch && Array.isArray(clozeResult.segments)) {
      clozeResult.segments.forEach(function (seg) {
        if (seg.type === 'cloze') {
          if (fixedClozeSlot) {
            targetParent.appendChild(createClozeSlotElement(seg.original, clozeRevealed));
          } else {
            const span = document.createElement('span');
            if (clozeRevealed) {
              span.className = 'cloze-revealed';
              span.textContent = seg.original;
            } else {
              span.className = 'cloze-blank';
              span.textContent = '(   )';
            }
            targetParent.appendChild(span);
          }
        } else {
          targetParent.appendChild(document.createTextNode(seg.text));
        }
      });
      if (fixedClozeSlot) containerEl.appendChild(targetParent);
      return;
    }
    targetParent.textContent = text;
    if (fixedClozeSlot) containerEl.appendChild(targetParent);
  }

  function getExampleSideIndex(deck) {
    const sideCount = getDeckSideCount(deck);
    if (sideCount < 3) return -1;
    if (deck && deck.clozeConfig && Number.isFinite(Number(deck.clozeConfig.targetSide))) {
      const idx = Math.floor(Number(deck.clozeConfig.targetSide));
      if (idx >= 0 && idx < sideCount) return idx;
    }
    return 2;
  }

  function getGlossSideIndex(deck) {
    const sideCount = getDeckSideCount(deck);
    const exIdx = getExampleSideIndex(deck);
    if (exIdx < 0) return -1;
    if (exIdx + 1 < sideCount) return exIdx + 1;
    return exIdx === 0 ? 1 : exIdx - 1;
  }

  function isExampleFace(deck, actualSideIdx) {
    return getDeckSideCount(deck) >= 3 && actualSideIdx === getExampleSideIndex(deck);
  }

  function isChunkGlossEnabled() {
    return Boolean(state && state.settings && state.settings.showChunkGloss !== false);
  }

  let revealedChunkGlossKey = '';
  const revealedChunkGlossIndices = new Set();

  function syncRevealedChunkGlossScope(scopeKey) {
    if (revealedChunkGlossKey !== scopeKey) {
      revealedChunkGlossKey = scopeKey;
      revealedChunkGlossIndices.clear();
    }
  }

  function resetRevealedChunkGlosses() {
    revealedChunkGlossKey = '';
    revealedChunkGlossIndices.clear();
  }

  function measureElementSize(el) {
    if (!el) return { w: 0, h: 0 };
    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    let w = Math.max(el.scrollWidth || 0, rect ? rect.width : 0);
    let h = Math.max(el.scrollHeight || 0, rect ? rect.height : 0);
    const children = el.children;
    if (children && children.length > 0 && el.getBoundingClientRect) {
      let minL = Infinity;
      let maxR = -Infinity;
      let minT = Infinity;
      let maxB = -Infinity;
      for (let i = 0; i < children.length; i++) {
        const cr = children[i].getBoundingClientRect();
        if (cr.width === 0 && cr.height === 0) continue;
        if (cr.left < minL) minL = cr.left;
        if (cr.right > maxR) maxR = cr.right;
        if (cr.top < minT) minT = cr.top;
        if (cr.bottom > maxB) maxB = cr.bottom;
      }
      if (minL < maxR) w = Math.max(w, maxR - minL);
      if (minT < maxB) h = Math.max(h, maxB - minT);
    }
    return { w: w, h: h };
  }

  function fitExampleSingleLine(bodyEl, textEl, isRetry) {
    if (!bodyEl || !textEl) return;
    if (!textEl.classList.contains('is-example-single-line')) {
      textEl.style.fontSize = '';
      return;
    }
    const csBody = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(bodyEl) : null;
    const padL = csBody ? (parseFloat(csBody.paddingLeft) || 0) : 0;
    const padR = csBody ? (parseFloat(csBody.paddingRight) || 0) : 0;
    const padT = csBody ? (parseFloat(csBody.paddingTop) || 0) : 0;
    const padB = csBody ? (parseFloat(csBody.paddingBottom) || 0) : 0;
    const bodyRect = bodyEl.getBoundingClientRect ? bodyEl.getBoundingClientRect() : null;
    const bodyW = bodyRect ? bodyRect.width : bodyEl.clientWidth;
    const bodyH = bodyRect ? bodyRect.height : bodyEl.clientHeight;
    const availW = bodyW - padL - padR - 20;
    const availH = bodyH - padT - padB - 16;
    if (availW <= 40) {
      if (!isRetry && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { fitExampleSingleLine(bodyEl, textEl, true); });
      }
      return;
    }

    const target = textEl.querySelector('.example-bilingual-block') ||
      textEl.querySelector('.example-single-wrap') ||
      textEl;

    const scaleKey = state && state.settings ? state.settings.fontScale : 'large';
    const userScale = scaleKey === 'normal' ? 0.85 : (scaleKey === 'xlarge' ? 1.24 : 1);
    const boost = textEl.classList.contains('pres-card-text') ? 1.18 : 1;

    const targetW = availW * 0.95;
    const targetH = availH > 40 ? availH * 0.88 : Infinity;
    const minPx = 11;
    const maxPx = Math.round(64 * userScale * boost);
    const refPx = 32;

    textEl.style.transition = 'none';
    textEl.style.fontSize = refPx + 'px';
    const base = measureElementSize(target);
    if (base.w <= 0) {
      if (!isRetry && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { fitExampleSingleLine(bodyEl, textEl, true); });
      }
      return;
    }

    let px = refPx * Math.min(targetW / base.w, targetH / Math.max(1, base.h));
    if (!Number.isFinite(px) || px < minPx) px = minPx;
    if (px > maxPx) px = maxPx;

    let lastFitPx = px;
    let triedExpand = false;
    for (let iter = 0; iter < 3; iter++) {
      textEl.style.fontSize = px.toFixed(2) + 'px';
      const m = measureElementSize(target);
      const overflows = m.w > targetW || (availH > 40 && m.h > targetH);
      if (overflows) {
        if (triedExpand) {
          px = lastFitPx;
          break;
        }
        const ratio = Math.min(
          targetW / Math.max(1, m.w),
          availH > 40 ? (targetH / Math.max(1, m.h)) : Infinity
        ) * 0.99;
        px = Math.max(minPx, px * ratio);
        lastFitPx = px;
        continue;
      }
      lastFitPx = px;
      if (!triedExpand && px < maxPx) {
        const wMargin = (targetW - m.w) / targetW;
        const hMargin = availH > 40 ? ((targetH - m.h) / targetH) : 1;
        const minMargin = Math.min(wMargin, hMargin);
        if (minMargin > 0.015) {
          const grow = Math.min(
            maxPx / px,
            Math.min(
              targetW / Math.max(1, m.w),
              availH > 40 ? (targetH / Math.max(1, m.h)) : Infinity
            ) * 0.99
          );
          if (grow > 1.005) {
            triedExpand = true;
            px = Math.min(maxPx, px * grow);
            continue;
          }
        }
      }
      break;
    }

    textEl.style.fontSize = (Math.floor(lastFitPx * 10) / 10) + 'px';
  }

  function refitActiveExampleText() {
    if (presentation && presentation.active && !presentation.isFinished) {
      if (dom['pres-card-body'] && dom['pres-card-text'] && dom['pres-card-text'].classList.contains('is-example-single-line')) {
        fitExampleSingleLine(dom['pres-card-body'], dom['pres-card-text']);
      }
      return;
    }
    if (currentTab === 'study' && activeActivity === 'cards' && dom['card-body'] && dom['card-text'] && dom['card-text'].classList.contains('is-example-single-line')) {
      fitExampleSingleLine(dom['card-body'], dom['card-text']);
    }
  }

  function getCardChunkAlignment(deck, card, actualSideIdx) {
    if (!Chunker || !deck || !card || !isExampleFace(deck, actualSideIdx)) return null;
    if (!Array.isArray(card.exampleChunks) || card.exampleChunks.length === 0) return null;
    const sides = getCardSides(deck, card);
    const visibleText = sides[actualSideIdx] || '';
    if (typeof Chunker.chunksMatchSentence === 'function' && !Chunker.chunksMatchSentence(card.exampleChunks, visibleText)) {
      return null;
    }
    const cfg = deck.clozeConfig && typeof deck.clozeConfig === 'object' ? deck.clozeConfig : {};
    const sourceText = cfg.enabled ? (sides[cfg.sourceSide] || '') : '';
    const aligned = Chunker.alignClozeToChunks(card.exampleChunks, sourceText, {
      matchInflections: cfg.matchInflections !== false
    });
    return aligned && Array.isArray(aligned.chunks) && aligned.chunks.length > 0 ? aligned : null;
  }

  function makeChunkCacheKey(deck, card, exampleText) {
    return (deck ? deck.id : '') + '::' + (card ? card.id : '') + '::' + String(exampleText || '').replace(/\s+/g, ' ').trim();
  }

  function rerenderIfStillOnCardExample(deckId, cardId, actualSideIdx) {
    if (presentation && presentation.active && !presentation.isFinished) {
      const ref = getPresentationDeckAndCard();
      const step = presentation.steps[presentation.stepIndex];
      if (ref.deck && ref.card && step && ref.deck.id === deckId && ref.card.id === cardId && step.sideIdx === actualSideIdx) {
        renderPresentationCardFace(ref.deck, ref.card, step);
      }
      return;
    }
    if (currentTab === 'study' && activeActivity === 'cards') {
      const activeDeck = Storage.getActiveDeck(state);
      const activeCard = getCurrentCard(activeDeck);
      if (activeDeck && activeCard && activeDeck.id === deckId && activeCard.id === cardId) {
        const activeSides = getActiveSideIndices(activeDeck, activeCard);
        const safePos = Math.max(0, Math.min(activeSides.length - 1, Number(activeDeck.session.faceIndex) || 0));
        if (activeSides[safePos] === actualSideIdx) {
          renderStudyView(activeDeck);
        }
      }
    }
  }

  function requestAutoChunkTranslation(deck, card, actualSideIdx, splitChunks, options) {
    if (!Chunker || typeof Chunker.translateChunksAuto !== 'function' || !deck || !card) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const sides = getCardSides(deck, card);
    const visibleText = sides[actualSideIdx] || '';
    const key = makeChunkCacheKey(deck, card, visibleText);
    if (chunkAutoTranslateInFlight.has(key)) {
      return chunkAutoTranslateInFlight.get(key);
    }
    if (chunkAutoTranslateFailed.has(key) && !opts.force) {
      return null;
    }

    const promise = Chunker.translateChunksAuto(splitChunks, {
      sourceWord: sides[0] || '',
      sourceMeaning: sides[1] || ''
    }).then(function (res) {
      chunkAutoTranslateInFlight.delete(key);
      const targetDeck = state.decks.find(function (d) { return d.id === deck.id; });
      const targetCard = targetDeck ? Storage.getCardById(targetDeck, card.id) : null;
      if (!targetDeck || !targetCard) return;
      const latestSides = getCardSides(targetDeck, targetCard);
      if (String(latestSides[actualSideIdx] || '').replace(/\s+/g, ' ').trim() !== String(visibleText).replace(/\s+/g, ' ').trim()) {
        return;
      }
      if (res && res.ok && res.translatedCount > 0) {
        const cleaned = Storage.sanitizeExampleChunks(res.chunks);
        if (cleaned) {
          targetCard.exampleChunks = cleaned;
          targetDeck.updatedAt = Date.now();
          chunkAutoTranslateFailed.delete(key);
          persistState();
          rerenderIfStillOnCardExample(targetDeck.id, targetCard.id, actualSideIdx);
          return;
        }
      }
      chunkAutoTranslateFailed.add(key);
      if (!opts.silent && !chunkOfflineToastShown) {
        chunkOfflineToastShown = true;
        showToast('오프라인 상태이거나 번역 서버에 연결할 수 없어 직독직해를 자동 생성하지 못했습니다.');
      }
      rerenderIfStillOnCardExample(targetDeck.id, targetCard.id, actualSideIdx);
    }).catch(function () {
      chunkAutoTranslateInFlight.delete(key);
      chunkAutoTranslateFailed.add(key);
      if (!opts.silent && !chunkOfflineToastShown) {
        chunkOfflineToastShown = true;
        showToast('오프라인 상태이거나 번역 서버에 연결할 수 없어 직독직해를 자동 생성하지 못했습니다.');
      }
      rerenderIfStillOnCardExample(deck.id, card.id, actualSideIdx);
    });

    chunkAutoTranslateInFlight.set(key, promise);
    return promise;
  }

  function getOrPrepareChunkAlignment(deck, card, actualSideIdx, options) {
    if (!Chunker || !deck || !card || !isExampleFace(deck, actualSideIdx)) return null;
    const cached = getCardChunkAlignment(deck, card, actualSideIdx);
    if (cached) {
      return { alignment: cached, isPending: false, isCached: true };
    }
    const opts = options && typeof options === 'object' ? options : {};
    if (!opts.allowAuto) return null;

    const sides = getCardSides(deck, card);
    const visibleText = (sides[actualSideIdx] || '').trim();
    if (!visibleText) return null;
    const cfg = deck.clozeConfig && typeof deck.clozeConfig === 'object' ? deck.clozeConfig : {};
    const sourceText = cfg.enabled ? (sides[cfg.sourceSide] || '') : '';
    const split = Chunker.splitEnglishSentence(visibleText, sourceText);
    if (!split || split.length === 0) return null;

    const key = makeChunkCacheKey(deck, card, visibleText);
    const isFailed = chunkAutoTranslateFailed.has(key);
    const placeholderChunks = split.map(function (c) {
      return { en: c.en, ko: isFailed ? '—' : '…', role: c.role || 'M' };
    });
    if (!isFailed) {
      requestAutoChunkTranslation(deck, card, actualSideIdx, split, { silent: Boolean(opts.silent) });
    }
    const aligned = Chunker.alignClozeToChunks(placeholderChunks, sourceText, {
      matchInflections: cfg.matchInflections !== false
    });
    if (!aligned || !Array.isArray(aligned.chunks) || aligned.chunks.length === 0) return null;
    return { alignment: aligned, isPending: !isFailed, isCached: false };
  }

  function prefetchNextCardChunks(deck) {
    if (!Chunker || !isChunkGlossEnabled() || !deck || !deck.session || !Array.isArray(deck.session.order)) return;
    if (getDeckSideCount(deck) < 3) return;
    const nextIdx = deck.session.index + 1;
    if (nextIdx >= deck.session.order.length) return;
    const nextCard = Storage.getCardById(deck, deck.session.order[nextIdx]);
    if (!nextCard) return;
    const exIdx = getExampleSideIndex(deck);
    if (exIdx < 0) return;
    if (getCardChunkAlignment(deck, nextCard, exIdx)) return;
    const sides = getCardSides(deck, nextCard);
    const visibleText = (sides[exIdx] || '').trim();
    if (!visibleText) return;
    const key = makeChunkCacheKey(deck, nextCard, visibleText);
    if (chunkAutoTranslateInFlight.has(key) || chunkAutoTranslateFailed.has(key)) return;
    const cfg = deck.clozeConfig && typeof deck.clozeConfig === 'object' ? deck.clozeConfig : {};
    const sourceText = cfg.enabled ? (sides[cfg.sourceSide] || '') : '';
    const split = Chunker.splitEnglishSentence(visibleText, sourceText);
    if (split && split.length > 0) {
      requestAutoChunkTranslation(deck, nextCard, exIdx, split, { silent: true });
    }
  }

  function renderExampleBilingualContent(containerEl, alignment, clozeRevealed, options) {
    containerEl.innerHTML = '';
    if (!alignment || !Array.isArray(alignment.chunks) || alignment.chunks.length === 0) return;

    const opts = options && typeof options === 'object' ? options : {};
    const toggleableNonClozeGloss = Boolean(opts.toggleableNonClozeGloss) && (!alignment.hasMatch || Boolean(clozeRevealed));
    const revealedSet = opts.revealedChunkIndices instanceof Set ? opts.revealedChunkIndices : null;

    const block = document.createElement('div');
    block.className = 'example-bilingual-block is-interlinear';
    block.setAttribute('data-cloze-revealed', clozeRevealed ? 'true' : 'false');
    block.setAttribute('data-gloss-toggleable', toggleableNonClozeGloss ? 'true' : 'false');

    alignment.chunks.forEach(function (chunk, idx) {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'chunk-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '/';
        block.appendChild(sep);
      }

      const pair = document.createElement('span');
      pair.className = 'chunk-pair' + (chunk.hasCloze ? ' has-cloze' : '');
      pair.setAttribute('data-chunk-idx', String(idx));

      const enSpan = document.createElement('span');
      enSpan.className = 'chunk-en';
      enSpan.setAttribute('lang', 'en');
      if (Array.isArray(chunk.enSegments) && chunk.enSegments.length > 0) {
        chunk.enSegments.forEach(function (seg) {
          if (seg.type === 'cloze') {
            enSpan.appendChild(createClozeSlotElement(seg.original, clozeRevealed));
          } else {
            enSpan.appendChild(document.createTextNode(seg.text));
          }
        });
      } else {
        enSpan.textContent = chunk.en || '';
      }

      const koSpan = document.createElement('span');
      const koVal = chunk.ko || '';
      const isPlaceholderKo = koVal === '…' || koVal === '—';
      koSpan.className = 'chunk-ko' + (isPlaceholderKo ? ' is-loading' : '');
      koSpan.setAttribute('lang', 'ko');
      if (chunk.hasCloze) {
        koSpan.appendChild(createClozeSlotElement(koVal, clozeRevealed));
      } else if (toggleableNonClozeGloss && koVal && !isPlaceholderKo) {
        const isRevealed = Boolean(revealedSet && revealedSet.has(idx));
        koSpan.classList.add('is-gloss-toggleable');
        koSpan.setAttribute('role', 'button');
        koSpan.setAttribute('aria-pressed', String(isRevealed));
        koSpan.title = isRevealed ? '클릭하여 해석 다시 가리기' : '클릭하여 해석 보기';
        const slotEl = createGlossMaskSlotElement(koVal, isRevealed);
        koSpan.appendChild(slotEl);
        koSpan.addEventListener('click', function (e) {
          if (typeof e.button === 'number' && e.button !== 0) return;
          e.stopPropagation();
          const currentlyRevealed = slotEl.getAttribute('data-gloss-revealed') === 'true';
          const nextRevealed = !currentlyRevealed;
          if (revealedSet) {
            if (nextRevealed) revealedSet.add(idx);
            else revealedSet.delete(idx);
          }
          slotEl.setAttribute('data-gloss-revealed', nextRevealed ? 'true' : 'false');
          const ov = slotEl.querySelector('.cloze-slot-overlay');
          if (ov) {
            ov.className = 'cloze-slot-overlay ' + (nextRevealed ? 'gloss-mask-revealed' : 'gloss-mask-hidden');
            ov.textContent = nextRevealed ? koVal : '···';
          }
          koSpan.setAttribute('aria-pressed', String(nextRevealed));
          koSpan.title = nextRevealed ? '클릭하여 해석 다시 가리기' : '클릭하여 해석 보기';
        });
      } else {
        koSpan.textContent = koVal;
      }

      pair.appendChild(enSpan);
      pair.appendChild(koSpan);
      block.appendChild(pair);
    });

    containerEl.appendChild(block);
  }

  function syncChunkGlossButton(btn, visible, enabled, hasChunks) {
    if (!btn) return;
    btn.classList.toggle('hidden', !visible);
    if (!visible) return;
    btn.classList.toggle('active', enabled);
    btn.classList.toggle('is-empty-data', false);
    btn.setAttribute('aria-checked', String(enabled));
    if (enabled) {
      btn.title = hasChunks
        ? '예문 직독직해 표시 켜짐 (클릭하여 숨기기)'
        : '예문 직독직해 표시 켜짐 (자동 생성 중이거나 대기 중 · 클릭하여 숨기기)';
    } else {
      btn.title = '예문 직독직해 표시 꺼짐 (클릭하여 표시)';
    }
  }

  function renderPresentationCardFace(deck, card, step) {
    const sides = getCardSides(deck, card);
    const visibleText = sides[step.sideIdx] || '';
    const clozeResult = getClozeForSide(deck, card, step.sideIdx);
    const exampleFace = isExampleFace(deck, step.sideIdx);
    const glossEnabled = isChunkGlossEnabled();
    const prep = exampleFace ? getOrPrepareChunkAlignment(deck, card, step.sideIdx, { allowAuto: glossEnabled }) : null;
    const chunkAlignment = prep ? prep.alignment : null;
    const showBilingual = Boolean(exampleFace && glossEnabled && chunkAlignment);

    syncChunkGlossButton(dom['btn-pres-chunk-gloss'], exampleFace, glossEnabled, Boolean(prep && prep.isCached));

    const typo = getTextTypography(visibleText);
    const bodyEl = dom['pres-card-body'];
    const textEl = dom['pres-card-text'];
    textEl.style.fontSize = '';
    if (showBilingual) {
      syncRevealedChunkGlossScope('pres::' + deck.id + '::' + card.id + '::' + step.sideIdx);
      textEl.className = 'card-text pres-card-text is-bilingual-example is-example-single-line ' + typo.tierClass;
      renderExampleBilingualContent(textEl, chunkAlignment, step.clozeRevealed, {
        toggleableNonClozeGloss: true,
        revealedChunkIndices: revealedChunkGlossIndices
      });
    } else if (exampleFace) {
      resetRevealedChunkGlosses();
      textEl.className = 'card-text pres-card-text is-example-single-line ' + typo.tierClass;
      renderCardContent(textEl, visibleText, clozeResult, step.clozeRevealed, { fixedClozeSlot: true });
    } else {
      resetRevealedChunkGlosses();
      textEl.className = 'card-text pres-card-text ' + typo.tierClass + (typo.multilineLeft ? ' multiline-left' : '');
      renderCardContent(textEl, visibleText, clozeResult, step.clozeRevealed);
    }
    bodyEl.classList.toggle('is-example-single-body', exampleFace);
    if (exampleFace) {
      fitExampleSingleLine(bodyEl, textEl);
    }
    bodyEl.scrollTop = 0;
    bodyEl.classList.toggle('align-top', !exampleFace && (typo.tierClass === 'tier-xl' || typo.multilineLeft));
  }

  function toggleChunkGloss(source) {
    const nextEnabled = !isChunkGlossEnabled();
    state.settings.showChunkGloss = nextEnabled;
    persistState({ skipAutoSync: true });

    resetRevealedChunkGlosses();
    if (source === 'presentation' && presentation.active && !presentation.isFinished) {
      const ref = getPresentationDeckAndCard();
      const step = presentation.steps[presentation.stepIndex];
      if (ref.deck && ref.card && step) {
        renderPresentationCardFace(ref.deck, ref.card, step);
      }
    } else {
      const deck = Storage.getActiveDeck(state);
      if (deck && currentTab === 'study' && activeActivity === 'cards') {
        deck.session.glossRevealed = false;
        renderStudyView(deck);
      }
    }
    showToast(nextEnabled ? '예문 직독직해 표시를 켰습니다.' : '예문 직독직해 표시를 껐습니다.');
  }

  function resolveTtsLangForSide(actualSideIdx) {
    if (actualSideIdx === 0) return state.settings.ttsLangFront;
    if (actualSideIdx === 1) return state.settings.ttsLangBack;
    return 'auto';
  }

  function createSchemaDraftFromDeck(deck) {
    return Storage.sanitizeDeckSchema({
      preset: deck ? deck.preset : 'standard',
      sideCount: deck ? deck.sideCount : 2,
      sideLabels: deck ? deck.sideLabels : undefined,
      clozeConfig: deck ? deck.clozeConfig : undefined
    });
  }

  function createSchemaDraftFromPreset(presetId, currentDraft, sideCountOverride) {
    if (presetId === 'vocab-4') {
      return Storage.sanitizeDeckSchema({
        preset: 'vocab-4',
        sideCount: 4,
        sideLabels: ['단어', '의미', '예문', '예문 해석'],
        clozeConfig: { enabled: true, sourceSide: 0, targetSide: 2, matchInflections: true }
      });
    }
    if (presetId === 'standard') {
      return Storage.sanitizeDeckSchema({
        preset: 'standard',
        sideCount: 2,
        sideLabels: ['앞면', '뒷면'],
        clozeConfig: { enabled: false, sourceSide: 0, targetSide: 2, matchInflections: true }
      });
    }
    const nextCount = sideCountOverride != null
      ? Math.max(2, Math.min(10, Math.floor(Number(sideCountOverride))))
      : (currentDraft && currentDraft.sideCount >= 3 ? currentDraft.sideCount : 3);
    const defaults = Storage.createDefaultSideLabels(nextCount, 'custom');
    const prevLabels = currentDraft && Array.isArray(currentDraft.sideLabels) ? currentDraft.sideLabels : [];
    const nextLabels = new Array(nextCount);
    for (let i = 0; i < nextCount; i++) {
      nextLabels[i] = prevLabels[i] && prevLabels[i].trim() ? prevLabels[i].trim() : defaults[i];
    }
    const prevCloze = currentDraft && currentDraft.clozeConfig ? currentDraft.clozeConfig : {};
    return Storage.sanitizeDeckSchema({
      preset: 'custom',
      sideCount: nextCount,
      sideLabels: nextLabels,
      clozeConfig: {
        enabled: nextCount >= 3 && Boolean(prevCloze.enabled),
        sourceSide: prevCloze.sourceSide,
        targetSide: prevCloze.targetSide,
        matchInflections: true
      }
    });
  }

  function renderSchemaEditorUI(prefix, draft, onChange) {
    const presetGroup = dom[prefix + '-preset-group'];
    const countSelect = dom[prefix + '-side-count-select'];
    const labelsGrid = dom[prefix + '-side-labels-grid'];
    const clozeRow = dom[prefix + '-cloze-row'];
    const clozeCheckbox = dom[prefix + '-cloze-enabled'];
    const clozeSelectors = dom[prefix + '-cloze-selectors'];
    const clozeSource = dom[prefix + '-cloze-source'];
    const clozeTarget = dom[prefix + '-cloze-target'];

    if (!draft) return;

    if (presetGroup) {
      presetGroup.querySelectorAll('[data-' + prefix + '-preset]').forEach(function (btn) {
        const active = btn.getAttribute('data-' + prefix + '-preset') === draft.preset;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    if (countSelect) {
      countSelect.value = String(draft.sideCount);
    }

    if (labelsGrid) {
      labelsGrid.innerHTML = '';
      for (let i = 0; i < draft.sideCount; i++) {
        (function (idx) {
          const item = document.createElement('div');
          item.className = 'side-label-item';

          const cap = document.createElement('label');
          cap.className = 'side-label-caption';
          cap.setAttribute('for', prefix + '-side-label-' + idx);
          cap.textContent = (idx + 1) + '면';

          const inp = document.createElement('input');
          inp.id = prefix + '-side-label-' + idx;
          inp.type = 'text';
          inp.className = 'input';
          inp.maxLength = 24;
          inp.value = draft.sideLabels[idx] || ((idx + 1) + '면');
          inp.addEventListener('input', function () {
            draft.sideLabels[idx] = inp.value.trim() || ((idx + 1) + '면');
            if (draft.preset !== 'custom') {
              draft.preset = 'custom';
              if (presetGroup) {
                presetGroup.querySelectorAll('[data-' + prefix + '-preset]').forEach(function (b) {
                  const isCustom = b.getAttribute('data-' + prefix + '-preset') === 'custom';
                  b.classList.toggle('active', isCustom);
                  b.setAttribute('aria-pressed', String(isCustom));
                });
              }
            }
            populateClozeSelectOptions();
            if (typeof onChange === 'function') onChange();
          });

          item.appendChild(cap);
          item.appendChild(inp);
          labelsGrid.appendChild(item);
        })(i);
      }
    }

    function populateClozeSelectOptions() {
      if (!clozeSource || !clozeTarget) return;
      clozeSource.innerHTML = '';
      clozeTarget.innerHTML = '';
      for (let i = 0; i < draft.sideCount; i++) {
        const text = (i + 1) + '면 · ' + (draft.sideLabels[i] || ((i + 1) + '면'));
        const opt1 = document.createElement('option');
        opt1.value = String(i);
        opt1.textContent = text;
        clozeSource.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = String(i);
        opt2.textContent = text;
        clozeTarget.appendChild(opt2);
      }
      clozeSource.value = String(draft.clozeConfig.sourceSide);
      clozeTarget.value = String(draft.clozeConfig.targetSide);
    }

    if (clozeRow) {
      const canCloze = draft.sideCount >= 3;
      clozeRow.classList.toggle('hidden', !canCloze);
      if (canCloze) {
        if (clozeCheckbox) clozeCheckbox.checked = Boolean(draft.clozeConfig.enabled);
        if (clozeSelectors) clozeSelectors.classList.toggle('hidden', !draft.clozeConfig.enabled);
        populateClozeSelectOptions();
      }
    }
  }

  /* =========================================================
     렌더링
     ========================================================= */
  function populateFolderSelect(selectEl, selectedFolderId) {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = '미분류';
    selectEl.appendChild(noneOpt);

    const folders = Array.isArray(state.folders) ? state.folders : [];
    folders.forEach(function (folder) {
      const opt = document.createElement('option');
      opt.value = folder.id;
      opt.textContent = folder.name;
      selectEl.appendChild(opt);
    });

    selectEl.value = selectedFolderId && folders.some(function (f) { return f.id === selectedFolderId; })
      ? selectedFolderId
      : '';
  }

  function stopActiveStudyActivities() {
    cancelQuizAutoAdvance();
    TTS.stop();
    stopMatchTimer();
    matchGame.active = false;
    matchGame.lastSpokenText = '';
    matchGame.lastSpokenLang = 'auto';
    quizSession = null;
    activeActivity = 'cards';
  }

  function handleToggleDeckArchive(deckId) {
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    const nextArchived = !Boolean(deck.archived);
    const snap = Storage.createUndoSnapshot(state);
    const res = Storage.setDeckArchived(state, deckId, nextArchived);
    if (!res.changed) return;

    if (res.activeChanged) {
      stopActiveStudyActivities();
      studySetCustomActive = false;
      selectedCardIds.clear();
      manageMode = 'browse';
    }

    persistState();
    renderAll();
    showToast(
      nextArchived
        ? '"' + deck.name + '" 덱을 Archives에 보관했습니다.'
        : '"' + deck.name + '" 덱을 보관 해제했습니다.',
      { undoSnapshot: snap, duration: 5000 }
    );
  }

  function selectDeckSet(deckId, setIndex) {
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    const isSameDeck = state.activeDeckId === deckId;
    if (!isSameDeck) {
      stopActiveStudyActivities();
      studySetCustomActive = false;
      state.activeDeckId = deckId;
      selectedCardIds.clear();
      manageMode = 'browse';
    }

    deck.session.setIndex = Math.max(0, Math.floor(Number(setIndex) || 0));
    Storage.rebuildSessionOrder(deck, { shuffle: Boolean(deck.session.isShuffled) });
    deck.updatedAt = Date.now();
    persistState();
    closeSidebar();

    if (isSameDeck && activeActivity === 'match') {
      startMatchMode();
      renderSidebar();
    } else if (isSameDeck && (activeActivity === 'meaning' || activeActivity === 'cloze' || activeActivity === 'test')) {
      startQuizMode(activeActivity);
      renderSidebar();
    } else {
      renderAll();
      maybeAutoSpeakCardSide();
    }
  }

  const PASS_ACTIVITY_META = [
    { key: 'meaning', short: '뜻', label: '뜻 고르기' },
    { key: 'cloze', short: '빈', label: '빈칸 쓰기' },
    { key: 'match', short: '짝', label: '짝 맞추기' },
    { key: 'test', short: '테', label: '테스트' }
  ];

  function formatCriteriaRuleText(mode, criteria) {
    if (!criteria) return '';
    if (mode === 'match') {
      return criteria.match.metric === 'perPairSec'
        ? ('쌍당 ' + criteria.match.maxValue + '초 이하')
        : (criteria.match.maxValue + '초 이하');
    }
    return criteria[mode].minAccuracy + '% 이상';
  }

  function buildPassCellInfo(meta, entry, criteria, source) {
    const status = entry && entry.status ? entry.status : 'pending';
    const statusLabel = status === 'pass' ? '통과' : (status === 'fail' ? '탈락' : '미참여');
    const sourceLabel = source === 'deck' ? '세트 개별 기준' : '전체 기본 기준';
    let detail = '기록 없음';
    if (entry && entry.aggregated) {
      detail = entry.passCount + '/' + entry.totalSets + ' 세트 통과'
        + (entry.failCount > 0 ? ' · ' + entry.failCount + ' 탈락' : '');
    } else if (entry && entry.record) {
      if (meta.key === 'match') {
        detail = formatDurationSec(entry.record.timeMs) + ' (' + formatPerPairSec(entry.record.avgMsPerPair) + ')';
      } else {
        detail = entry.record.accuracy + '% (' + entry.record.correct + '/' + entry.record.total + ')';
      }
    }
    const ruleText = sourceLabel + ': ' + formatCriteriaRuleText(meta.key, criteria);
    return {
      label: meta.label,
      status: status,
      statusLabel: statusLabel,
      detail: detail,
      ruleText: ruleText,
      tooltip: meta.label + ': ' + statusLabel + ' · ' + detail + ' (' + ruleText + ')'
    };
  }

  function formatPassCellTooltip(meta, entry, criteria, source) {
    return buildPassCellInfo(meta, entry, criteria, source).tooltip;
  }

  function isPassLightPopoverOpen() {
    return Boolean(dom['pass-light-popover'] && !dom['pass-light-popover'].classList.contains('hidden'));
  }

  function clearPassLightPopoverTimer() {
    if (passLightPopover.hideTimer) {
      clearTimeout(passLightPopover.hideTimer);
      passLightPopover.hideTimer = null;
    }
  }

  function hidePassLightPopover() {
    clearPassLightPopoverTimer();
    if (passLightPopover.anchorEl) {
      passLightPopover.anchorEl.classList.remove('is-popover-open');
      passLightPopover.anchorEl.setAttribute('aria-expanded', 'false');
    }
    passLightPopover.anchorEl = null;
    passLightPopover.pinned = false;
    const pop = dom['pass-light-popover'];
    if (pop) {
      pop.classList.add('hidden');
      pop.setAttribute('aria-hidden', 'true');
    }
  }

  function scheduleHidePassLightPopover() {
    if (passLightPopover.pinned) return;
    clearPassLightPopoverTimer();
    passLightPopover.hideTimer = setTimeout(function () {
      passLightPopover.hideTimer = null;
      if (!passLightPopover.pinned) {
        hidePassLightPopover();
      }
    }, 80);
  }

  function positionPassLightPopover(anchorEl) {
    const pop = dom['pass-light-popover'];
    if (!pop || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const margin = 8;
    let left = rect.left + (rect.width - popRect.width) / 2;
    const maxLeft = Math.max(margin, window.innerWidth - popRect.width - margin);
    left = Math.min(Math.max(margin, left), maxLeft);

    let top = rect.top - popRect.height - margin;
    if (top < margin) {
      top = rect.bottom + margin;
    }
    const maxTop = Math.max(margin, window.innerHeight - popRect.height - margin);
    top = Math.min(Math.max(margin, top), maxTop);

    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function showPassLightPopover(anchorEl, info, pinned) {
    const pop = dom['pass-light-popover'];
    if (!pop || !anchorEl || !info) return;
    clearPassLightPopoverTimer();

    if (passLightPopover.anchorEl && passLightPopover.anchorEl !== anchorEl) {
      passLightPopover.anchorEl.classList.remove('is-popover-open');
      passLightPopover.anchorEl.setAttribute('aria-expanded', 'false');
    }

    pop.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'pass-popover-header';
    const dot = document.createElement('span');
    dot.className = 'pass-dot is-' + info.status;
    const title = document.createElement('span');
    title.className = 'pass-popover-title';
    title.textContent = info.label;
    const statusBadge = document.createElement('span');
    statusBadge.className = 'pass-popover-status is-' + info.status;
    statusBadge.textContent = info.statusLabel;
    header.appendChild(dot);
    header.appendChild(title);
    header.appendChild(statusBadge);

    const detailEl = document.createElement('div');
    detailEl.className = 'pass-popover-detail tabular-nums';
    detailEl.textContent = info.detail;

    const ruleEl = document.createElement('div');
    ruleEl.className = 'pass-popover-rule tabular-nums';
    ruleEl.textContent = info.ruleText;

    pop.appendChild(header);
    pop.appendChild(detailEl);
    pop.appendChild(ruleEl);

    const isPinned = Boolean(pinned);
    passLightPopover.anchorEl = anchorEl;
    passLightPopover.pinned = isPinned;
    anchorEl.classList.toggle('is-popover-open', isPinned);
    anchorEl.setAttribute('aria-expanded', isPinned ? 'true' : 'false');

    pop.classList.remove('hidden');
    pop.setAttribute('aria-hidden', 'false');
    positionPassLightPopover(anchorEl);
  }

  function createPassLightTable(overview, compact) {
    const table = document.createElement('table');
    table.className = 'pass-light-table' + (compact ? ' is-compact' : '');
    table.setAttribute('aria-label', '활동별 통과 신호등');
    const tbody = document.createElement('tbody');
    const tr = document.createElement('tr');

    PASS_ACTIVITY_META.forEach(function (meta) {
      const entry = (overview && overview.statuses && overview.statuses[meta.key]) || { status: 'pending', record: null, aggregated: false };
      const td = document.createElement('td');
      const info = buildPassCellInfo(meta, entry, overview.criteria, overview.source);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pass-light-btn';
      btn.setAttribute('aria-label', info.tooltip);
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'pass-light-popover');

      const cell = document.createElement('span');
      cell.className = 'pass-light-cell';
      const dot = document.createElement('span');
      dot.className = 'pass-dot is-' + info.status;
      cell.appendChild(dot);

      if (!compact) {
        const lbl = document.createElement('span');
        lbl.textContent = meta.short;
        cell.appendChild(lbl);
      }

      btn.appendChild(cell);

      btn.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse' && !passLightPopover.pinned) {
          showPassLightPopover(btn, info, false);
        }
      });

      btn.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse' && !passLightPopover.pinned) {
          scheduleHidePassLightPopover();
        }
      });

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (passLightPopover.pinned && passLightPopover.anchorEl === btn) {
          hidePassLightPopover();
        } else {
          showPassLightPopover(btn, info, true);
        }
      });

      td.appendChild(btn);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
    table.appendChild(tbody);
    return table;
  }

  function updateMatchUnitLabel(metricSelectEl, unitEl, inputEl, resetValueOnSwitch) {
    if (!metricSelectEl || !unitEl || !inputEl) return;
    const isPerPair = metricSelectEl.value === 'perPairSec';
    unitEl.textContent = isPerPair ? '초/쌍 이하' : '초 이하';
    inputEl.min = isPerPair ? '0.5' : '1';
    inputEl.max = isPerPair ? '60' : '600';
    inputEl.step = isPerPair ? '0.5' : '1';
    if (resetValueOnSwitch) {
      inputEl.value = isPerPair ? '3' : '30';
    }
  }

  function fillPassCriteriaInputs(prefix, criteria) {
    const c = Storage.sanitizePassCriteria(criteria);
    if (dom[prefix + '-meaning']) dom[prefix + '-meaning'].value = String(c.meaning.minAccuracy);
    if (dom[prefix + '-cloze']) dom[prefix + '-cloze'].value = String(c.cloze.minAccuracy);
    if (dom[prefix + '-test']) dom[prefix + '-test'].value = String(c.test.minAccuracy);
    if (dom[prefix + '-match-metric']) dom[prefix + '-match-metric'].value = c.match.metric;
    updateMatchUnitLabel(dom[prefix + '-match-metric'], dom[prefix + '-match-unit'], dom[prefix + '-match-max'], false);
    if (dom[prefix + '-match-max']) dom[prefix + '-match-max'].value = String(c.match.maxValue);
  }

  function readPassCriteriaInputs(prefix) {
    return Storage.sanitizePassCriteria({
      meaning: { minAccuracy: Number(dom[prefix + '-meaning'] ? dom[prefix + '-meaning'].value : 80) },
      cloze: { minAccuracy: Number(dom[prefix + '-cloze'] ? dom[prefix + '-cloze'].value : 80) },
      match: {
        metric: dom[prefix + '-match-metric'] ? dom[prefix + '-match-metric'].value : 'totalSec',
        maxValue: Number(dom[prefix + '-match-max'] ? dom[prefix + '-match-max'].value : 30)
      },
      test: { minAccuracy: Number(dom[prefix + '-test'] ? dom[prefix + '-test'].value : 80) }
    });
  }

  function syncPassDeckFieldsDisabled(isOverride) {
    if (dom['pass-deck-fields']) {
      dom['pass-deck-fields'].classList.toggle('is-inherited', !isOverride);
      dom['pass-deck-fields'].querySelectorAll('input, select').forEach(function (el) {
        el.disabled = !isOverride;
      });
    }
    if (dom['pass-deck-status-note']) {
      dom['pass-deck-status-note'].classList.toggle('is-override', isOverride);
      dom['pass-deck-status-note'].textContent = isOverride
        ? '이 세트에는 개별 통과 기준이 우선 적용됩니다.'
        : '현재 전체 세트 기본 기준을 따르고 있습니다.';
    }
  }

  function populatePassDeckForm(deckId) {
    const deck = state.decks.find(function (d) { return d.id === deckId; }) || null;
    if (!deck) {
      if (dom['pass-deck-override-toggle']) {
        dom['pass-deck-override-toggle'].checked = false;
        dom['pass-deck-override-toggle'].disabled = true;
      }
      if (dom['btn-pass-clear-deck-results']) dom['btn-pass-clear-deck-results'].disabled = true;
      fillPassCriteriaInputs('pass-deck', readPassCriteriaInputs('pass-global'));
      syncPassDeckFieldsDisabled(false);
      if (dom['pass-deck-status-note']) {
        dom['pass-deck-status-note'].textContent = '설정할 단어 세트가 없습니다.';
      }
      return;
    }

    const hasOverride = Boolean(deck.passCriteria && typeof deck.passCriteria === 'object');
    if (dom['pass-deck-override-toggle']) {
      dom['pass-deck-override-toggle'].disabled = false;
      dom['pass-deck-override-toggle'].checked = hasOverride;
    }
    if (dom['btn-pass-clear-deck-results']) {
      const hasResults = Boolean(deck.passResults && Object.keys(deck.passResults).length > 0);
      dom['btn-pass-clear-deck-results'].disabled = !hasResults;
    }
    const baseCriteria = hasOverride ? deck.passCriteria : readPassCriteriaInputs('pass-global');
    fillPassCriteriaInputs('pass-deck', baseCriteria);
    syncPassDeckFieldsDisabled(hasOverride);
  }

  function switchPassCriteriaTab(tab) {
    currentPassTab = tab === 'deck' ? 'deck' : 'global';
    const isGlobal = currentPassTab === 'global';
    if (dom['pass-tab-global']) {
      dom['pass-tab-global'].classList.toggle('active', isGlobal);
      dom['pass-tab-global'].setAttribute('aria-selected', String(isGlobal));
    }
    if (dom['pass-tab-deck']) {
      dom['pass-tab-deck'].classList.toggle('active', !isGlobal);
      dom['pass-tab-deck'].setAttribute('aria-selected', String(!isGlobal));
    }
    if (dom['pass-panel-global']) dom['pass-panel-global'].classList.toggle('hidden', !isGlobal);
    if (dom['pass-panel-deck']) dom['pass-panel-deck'].classList.toggle('hidden', isGlobal);
  }

  function openPassCriteriaModal(initialTab, initialDeckId) {
    fillPassCriteriaInputs('pass-global', state.settings.passCriteria);

    const sel = dom['pass-deck-select'];
    if (sel) {
      sel.innerHTML = '';
      const ordered = state.decks.slice().sort(function (a, b) {
        if (Boolean(a.archived) !== Boolean(b.archived)) return a.archived ? 1 : -1;
        return 0;
      });
      ordered.forEach(function (d) {
        const opt = document.createElement('option');
        opt.value = d.id;
        let label = d.name;
        if (d.passCriteria) label += ' · 개별 기준';
        if (d.archived) label += ' (보관됨)';
        opt.textContent = label;
        sel.appendChild(opt);
      });
      const targetId = initialDeckId && ordered.some(function (d) { return d.id === initialDeckId; })
        ? initialDeckId
        : (state.activeDeckId && ordered.some(function (d) { return d.id === state.activeDeckId; })
          ? state.activeDeckId
          : (ordered[0] ? ordered[0].id : ''));
      sel.value = targetId;
      populatePassDeckForm(targetId);
    }

    switchPassCriteriaTab(initialTab || 'global');
    openModal('pass-criteria-modal');
  }

  function savePassCriteriaModal() {
    state.settings.passCriteria = readPassCriteriaInputs('pass-global');

    const sel = dom['pass-deck-select'];
    const targetDeck = sel && sel.value
      ? state.decks.find(function (d) { return d.id === sel.value; })
      : null;
    if (targetDeck && dom['pass-deck-override-toggle']) {
      if (dom['pass-deck-override-toggle'].checked) {
        Storage.setDeckPassCriteria(targetDeck, readPassCriteriaInputs('pass-deck'));
      } else {
        Storage.setDeckPassCriteria(targetDeck, null);
      }
    }

    persistState();
    renderSidebar();
    closeModal('pass-criteria-modal');
    showToast('통과 기준을 저장했습니다.');
  }

  function createSidebarDeckItem(deck, groupPos, groupLen) {
    const counts = Storage.getDeckCounts(deck);
    const summaries = Storage.getDeckSetSummaries(deck);
    const hasSetTree = summaries.length >= 2;

    const node = document.createElement('div');
    node.className = 'deck-node';

    const item = document.createElement('div');
    item.className = 'deck-item'
      + (deck.id === state.activeDeckId ? ' active' : '')
      + (deck.archived ? ' is-archived' : '');
    item.setAttribute('data-deck-id', deck.id);
    item.draggable = true;

    item.addEventListener('dragstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('.deck-item-actions, .deck-tree-toggle, .pass-light-table')) {
        e.preventDefault();
        return;
      }
      hidePassLightPopover();
      draggedDeckId = deck.id;
      item.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', deck.id);
      }
    });

    item.addEventListener('dragend', function () {
      draggedDeckId = null;
      item.classList.remove('dragging');
      dom['deck-list'].querySelectorAll('.drag-over').forEach(function (el) {
        el.classList.remove('drag-over');
      });
    });

    item.addEventListener('dragover', function (e) {
      if (!draggedDeckId || draggedDeckId === deck.id) return;
      e.preventDefault();
      item.classList.add('drag-over');
    });

    item.addEventListener('dragleave', function () {
      item.classList.remove('drag-over');
    });

    item.addEventListener('drop', function (e) {
      e.preventDefault();
      item.classList.remove('drag-over');
      if (!draggedDeckId || draggedDeckId === deck.id) return;
      const prevActiveId = state.activeDeckId;
      const draggedDeck = state.decks.find(function (d) { return d.id === draggedDeckId; });
      const wasArchived = draggedDeck ? Boolean(draggedDeck.archived) : false;
      const willArchive = Boolean(deck.archived);
      const snap = draggedDeck && !wasArchived && willArchive ? Storage.createUndoSnapshot(state) : null;
      if (Storage.moveDeckToTarget(state, draggedDeckId, deck.id, deck.folderId || null, { archived: willArchive })) {
        if (state.activeDeckId !== prevActiveId) {
          stopActiveStudyActivities();
        }
        persistState();
        renderAll();
        if (snap && draggedDeck) {
          showToast('"' + draggedDeck.name + '" 덱을 Archives에 보관했습니다.', { undoSnapshot: snap, duration: 5000 });
        }
      }
    });

    const titleRow = document.createElement('div');
    titleRow.className = 'deck-item-title-row';
    const nameEl = document.createElement('span');
    nameEl.className = 'deck-item-name';
    nameEl.textContent = deck.name;
    nameEl.title = deck.name;
    titleRow.appendChild(nameEl);
    if (deck.passCriteria && typeof deck.passCriteria === 'object') {
      const ovBadge = document.createElement('span');
      ovBadge.className = 'deck-override-badge';
      ovBadge.textContent = '개별';
      ovBadge.title = '세트별 개별 통과 기준 적용 중';
      titleRow.appendChild(ovBadge);
    }

    const metaParts = [];
    if (deck.archived && deck.folderId) {
      const originFolder = (state.folders || []).find(function (f) { return f.id === deck.folderId; });
      if (originFolder) metaParts.push(originFolder.name);
    }
    metaParts.push(counts.total + '장');
    metaParts.push('알아요 ' + counts.known);
    if (hasSetTree) {
      metaParts.push(deck.session.setSize + '개씩');
    }

    const body = document.createElement('div');
    body.className = 'deck-item-body';

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'deck-item-select';
    selectBtn.setAttribute('aria-label', deck.name + ' (' + metaParts.join(', ') + ')');
    selectBtn.addEventListener('click', function () {
      selectDeck(deck.id);
    });

    selectBtn.appendChild(titleRow);

    const headRow = document.createElement('div');
    headRow.className = 'deck-item-head';
    headRow.appendChild(selectBtn);

    const actions = document.createElement('div');
    actions.className = 'deck-item-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'deck-mini-btn';
    editBtn.title = '덱 수정 (이름 · 폴더 · 보관 · 면 구성)';
    editBtn.setAttribute('aria-label', deck.name + ' 수정');
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      hidePassLightPopover();
      openRenameModal(deck.id);
    });

    actions.appendChild(editBtn);
    headRow.appendChild(actions);
    body.appendChild(headRow);
    body.appendChild(createPassLightTable(Storage.getDeckPassOverview(state, deck), false));

    if (hasSetTree) {
      const treeToggleBtn = document.createElement('button');
      treeToggleBtn.type = 'button';
      treeToggleBtn.className = 'deck-tree-toggle';
      treeToggleBtn.textContent = deck.setsCollapsed ? '▸' : '▾';
      treeToggleBtn.title = deck.setsCollapsed ? '쪼개진 세트 펼치기' : '쪼개진 세트 접기';
      treeToggleBtn.setAttribute('aria-label', deck.name + ' 세트 목록 ' + (deck.setsCollapsed ? '펼치기' : '접기'));
      treeToggleBtn.setAttribute('aria-expanded', String(!deck.setsCollapsed));
      treeToggleBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        Storage.toggleDeckSetsCollapsed(state, deck.id);
        persistState({ skipAutoSync: true });
        renderSidebar();
      });
      item.appendChild(treeToggleBtn);
    } else {
      const leafIcon = document.createElement('span');
      leafIcon.className = 'deck-leaf-icon';
      leafIcon.setAttribute('aria-hidden', 'true');
      item.appendChild(leafIcon);
    }

    item.appendChild(body);
    node.appendChild(item);

    if (hasSetTree && !deck.setsCollapsed) {
      const treeWrap = document.createElement('div');
      treeWrap.className = 'deck-set-tree';
      treeWrap.setAttribute('role', 'group');
      treeWrap.setAttribute('aria-label', deck.name + ' 쪼개진 단어 세트');

      summaries.forEach(function (s) {
        const setRow = document.createElement('div');
        setRow.className = 'deck-set-item'
          + (deck.id === state.activeDeckId && s.isActive ? ' active' : '');

        const setSelectBtn = document.createElement('button');
        setSelectBtn.type = 'button';
        setSelectBtn.className = 'deck-set-select';
        setSelectBtn.addEventListener('click', function () {
          selectDeckSet(deck.id, s.index);
        });

        const labelSpan = document.createElement('span');
        labelSpan.className = 'deck-set-label';
        labelSpan.textContent = '세트 ' + (s.index + 1) + ' (' + s.start + '–' + s.end + ')';
        setSelectBtn.appendChild(labelSpan);

        const setScopeKey = 'set:' + deck.session.setSize + ':' + s.index;
        setRow.appendChild(setSelectBtn);
        setRow.appendChild(createPassLightTable(Storage.getScopePassStatuses(state, deck, setScopeKey), true));
        treeWrap.appendChild(setRow);
      });

      node.appendChild(treeWrap);
    }

    return node;
  }

  function createFolderIconSvg(isOpen) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'folder-icon');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (isOpen) {
      path.setAttribute('d', 'm6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2');
    } else {
      path.setAttribute('d', 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z');
    }
    svg.appendChild(path);
    return svg;
  }

  function renderSidebar() {
    hidePassLightPopover();
    const list = dom['deck-list'];
    list.innerHTML = '';

    const folders = Array.isArray(state.folders) ? state.folders : [];
    const activeDecks = state.decks.filter(function (d) { return !d.archived; });
    const archivedDecks = state.decks.filter(function (d) { return Boolean(d.archived); });

    if (state.decks.length === 0 && folders.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'deck-empty-note';
      empty.textContent = '아직 저장된 덱이 없습니다.';
      list.appendChild(empty);
      return;
    }

    if (folders.length === 0) {
      if (activeDecks.length > 0) {
        activeDecks.forEach(function (deck, idx) {
          list.appendChild(createSidebarDeckItem(deck, idx, activeDecks.length));
        });
      } else {
        const dropEmpty = document.createElement('div');
        dropEmpty.className = 'archives-drop-empty';
        dropEmpty.textContent = '활성 덱이 없습니다. 보관된 덱을 여기로 끌어다 복원할 수 있습니다.';
        dropEmpty.addEventListener('dragover', function (e) {
          if (!draggedDeckId) return;
          e.preventDefault();
          dropEmpty.classList.add('drag-over');
        });
        dropEmpty.addEventListener('dragleave', function () {
          dropEmpty.classList.remove('drag-over');
        });
        dropEmpty.addEventListener('drop', function (e) {
          e.preventDefault();
          dropEmpty.classList.remove('drag-over');
          if (!draggedDeckId) return;
          if (Storage.moveDeckToTarget(state, draggedDeckId, null, null, { archived: false })) {
            persistState();
            renderAll();
          }
        });
        list.appendChild(dropEmpty);
      }
    } else {
      // 폴더가 1개 이상 있을 때: 활성 덱 기준 폴더 섹션 + 미분류 섹션
      folders.forEach(function (folder) {
        const groupDecks = activeDecks.filter(function (d) { return d.folderId === folder.id; });
        const groupEl = document.createElement('div');
        groupEl.className = 'folder-group';

        const header = document.createElement('div');
        header.className = 'folder-header';

        header.addEventListener('dragover', function (e) {
          if (!draggedDeckId) return;
          e.preventDefault();
          header.classList.add('drag-over');
        });
        header.addEventListener('dragleave', function () {
          header.classList.remove('drag-over');
        });
        header.addEventListener('drop', function (e) {
          e.preventDefault();
          header.classList.remove('drag-over');
          if (!draggedDeckId) return;
          if (Storage.moveDeckToTarget(state, draggedDeckId, null, folder.id, { archived: false })) {
            if (folder.collapsed) Storage.toggleFolderCollapsed(state, folder.id);
            persistState();
            renderSidebar();
          }
        });

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'folder-toggle-btn';
        toggleBtn.setAttribute('aria-expanded', String(!folder.collapsed));
        toggleBtn.addEventListener('click', function () {
          Storage.toggleFolderCollapsed(state, folder.id);
          persistState({ skipAutoSync: true });
          renderSidebar();
        });

        const arrow = document.createElement('span');
        arrow.className = 'folder-chevron';
        arrow.textContent = folder.collapsed ? '▸' : '▾';
        const fIcon = createFolderIconSvg(!folder.collapsed);
        const fName = document.createElement('span');
        fName.className = 'folder-name';
        fName.textContent = folder.name;
        fName.title = folder.name;
        const fCount = document.createElement('span');
        fCount.className = 'folder-count tabular-nums';
        fCount.textContent = String(groupDecks.length);

        toggleBtn.appendChild(arrow);
        toggleBtn.appendChild(fIcon);
        toggleBtn.appendChild(fName);
        toggleBtn.appendChild(fCount);

        const fActions = document.createElement('div');
        fActions.className = 'folder-actions';

        const fArchiveBtn = document.createElement('button');
        fArchiveBtn.type = 'button';
        fArchiveBtn.className = 'deck-mini-btn';
        fArchiveBtn.title = groupDecks.length > 0 ? '폴더 내 덱 Archives에 보관' : '보관할 덱이 없습니다';
        fArchiveBtn.setAttribute('aria-label', folder.name + ' 폴더 내 덱 Archives에 보관');
        fArchiveBtn.textContent = '📦';
        fArchiveBtn.disabled = groupDecks.length === 0;
        fArchiveBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          handleArchiveFolderDecks(folder.id);
        });

        const fEditBtn = document.createElement('button');
        fEditBtn.type = 'button';
        fEditBtn.className = 'deck-mini-btn';
        fEditBtn.title = '폴더 이름 변경';
        fEditBtn.setAttribute('aria-label', folder.name + ' 이름 변경');
        fEditBtn.textContent = '✎';
        fEditBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          openFolderModal(folder.id);
        });

        const fDelBtn = document.createElement('button');
        fDelBtn.type = 'button';
        fDelBtn.className = 'deck-mini-btn danger';
        fDelBtn.title = '폴더 삭제';
        fDelBtn.setAttribute('aria-label', folder.name + ' 삭제');
        fDelBtn.textContent = '🗑';
        fDelBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          handleDeleteFolder(folder.id);
        });

        fActions.appendChild(fArchiveBtn);
        fActions.appendChild(fEditBtn);
        fActions.appendChild(fDelBtn);

        header.appendChild(toggleBtn);
        header.appendChild(fActions);
        groupEl.appendChild(header);

        if (!folder.collapsed) {
          const decksWrap = document.createElement('div');
          decksWrap.className = 'folder-decks';
          if (groupDecks.length === 0) {
            const emptyNote = document.createElement('div');
            emptyNote.className = 'folder-empty-note';
            emptyNote.textContent = '비어 있는 폴더';
            decksWrap.appendChild(emptyNote);
          } else {
            groupDecks.forEach(function (deck, idx) {
              decksWrap.appendChild(createSidebarDeckItem(deck, idx, groupDecks.length));
            });
          }
          groupEl.appendChild(decksWrap);
        }

        list.appendChild(groupEl);
      });

      const ungroupedDecks = activeDecks.filter(function (d) { return !d.folderId; });
      const ungroupedEl = document.createElement('div');
      ungroupedEl.className = 'folder-group ungrouped-group';

      const ungroupedHeader = document.createElement('div');
      ungroupedHeader.className = 'folder-header ungrouped-header';
      ungroupedHeader.addEventListener('dragover', function (e) {
        if (!draggedDeckId) return;
        e.preventDefault();
        ungroupedHeader.classList.add('drag-over');
      });
      ungroupedHeader.addEventListener('dragleave', function () {
        ungroupedHeader.classList.remove('drag-over');
      });
      ungroupedHeader.addEventListener('drop', function (e) {
        e.preventDefault();
        ungroupedHeader.classList.remove('drag-over');
        if (!draggedDeckId) return;
        if (Storage.moveDeckToTarget(state, draggedDeckId, null, null, { archived: false })) {
          persistState();
          renderSidebar();
        }
      });

      const ungroupedTitle = document.createElement('div');
      ungroupedTitle.className = 'folder-toggle-btn';
      const uName = document.createElement('span');
      uName.className = 'folder-name';
      uName.textContent = '미분류';
      const uCount = document.createElement('span');
      uCount.className = 'folder-count tabular-nums';
      uCount.textContent = String(ungroupedDecks.length);
      ungroupedTitle.appendChild(uName);
      ungroupedTitle.appendChild(uCount);
      ungroupedHeader.appendChild(ungroupedTitle);
      ungroupedEl.appendChild(ungroupedHeader);

      if (ungroupedDecks.length > 0) {
        const uWrap = document.createElement('div');
        uWrap.className = 'folder-decks';
        ungroupedDecks.forEach(function (deck, idx) {
          uWrap.appendChild(createSidebarDeckItem(deck, idx, ungroupedDecks.length));
        });
        ungroupedEl.appendChild(uWrap);
      }

      list.appendChild(ungroupedEl);
    }

    // Archives (보관함) 섹션: 덱이 1개 이상일 때 항상 최하단 노출 (드래그 보관 타깃)
    if (state.decks.length > 0) {
      const archivesCollapsed = state.settings.archivesCollapsed !== false;
      const archEl = document.createElement('div');
      archEl.className = 'folder-group archives-group';

      const archHeader = document.createElement('div');
      archHeader.className = 'folder-header archives-header';
      archHeader.addEventListener('dragover', function (e) {
        if (!draggedDeckId) return;
        e.preventDefault();
        archHeader.classList.add('drag-over');
      });
      archHeader.addEventListener('dragleave', function () {
        archHeader.classList.remove('drag-over');
      });
      archHeader.addEventListener('drop', function (e) {
        e.preventDefault();
        archHeader.classList.remove('drag-over');
        if (!draggedDeckId) return;
        const prevActiveId = state.activeDeckId;
        const draggedDeck = state.decks.find(function (d) { return d.id === draggedDeckId; });
        const snap = draggedDeck && !draggedDeck.archived ? Storage.createUndoSnapshot(state) : null;
        if (Storage.moveDeckToTarget(state, draggedDeckId, null, null, { archived: true })) {
          if (state.activeDeckId !== prevActiveId) {
            stopActiveStudyActivities();
          }
          persistState();
          renderAll();
          if (snap && draggedDeck) {
            showToast('"' + draggedDeck.name + '" 덱을 Archives에 보관했습니다.', { undoSnapshot: snap, duration: 5000 });
          }
        }
      });

      const archToggleBtn = document.createElement('button');
      archToggleBtn.type = 'button';
      archToggleBtn.className = 'folder-toggle-btn';
      archToggleBtn.setAttribute('aria-expanded', String(!archivesCollapsed));
      archToggleBtn.addEventListener('click', function () {
        state.settings.archivesCollapsed = !archivesCollapsed;
        persistState({ skipAutoSync: true });
        renderSidebar();
      });

      const archArrow = document.createElement('span');
      archArrow.className = 'folder-chevron';
      archArrow.textContent = archivesCollapsed ? '▸' : '▾';
      const archName = document.createElement('span');
      archName.className = 'folder-name';
      archName.textContent = '📦 Archives';
      const archCount = document.createElement('span');
      archCount.className = 'folder-count tabular-nums';
      archCount.textContent = String(archivedDecks.length);

      archToggleBtn.appendChild(archArrow);
      archToggleBtn.appendChild(archName);
      archToggleBtn.appendChild(archCount);
      archHeader.appendChild(archToggleBtn);
      archEl.appendChild(archHeader);

      if (!archivesCollapsed) {
        const archWrap = document.createElement('div');
        archWrap.className = 'folder-decks';
        if (archivedDecks.length === 0) {
          const emptyNote = document.createElement('div');
          emptyNote.className = 'folder-empty-note';
          emptyNote.textContent = '보관된 덱이 없습니다. 폴더의 📦 버튼이나 드래그로 보관할 수 있습니다.';
          archWrap.appendChild(emptyNote);
        } else {
          archivedDecks.forEach(function (deck, idx) {
            archWrap.appendChild(createSidebarDeckItem(deck, idx, archivedDecks.length));
          });
        }
        archEl.appendChild(archWrap);
      }

      list.appendChild(archEl);
    }
  }

  function renderStudyView(deck) {
    const counts = Storage.getDeckCounts(deck);
    const session = deck.session;

    dom['count-all'].textContent = String(counts.total);
    dom['count-unknown'].textContent = String(counts.unknown);
    dom['count-bookmarked'].textContent = String(counts.bookmarked);
    if (dom['btn-reset-unknown']) dom['btn-reset-unknown'].disabled = counts.unknown === 0;
    if (dom['btn-reset-bookmarked']) dom['btn-reset-bookmarked'].disabled = counts.bookmarked === 0;

    const filterBtns = dom['topbar-study-filters'].querySelectorAll('[data-filter]');
    filterBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === session.filterMode);
    });

    dom['btn-shuffle'].classList.toggle('active', session.isShuffled);
    dom['label-shuffle'].textContent = session.isShuffled ? '원래 순서' : '랜덤 섞기';

    const sideCount = getDeckSideCount(deck);
    dom['btn-reverse'].classList.toggle('active', isCustomFaceOrderActive(deck));
    dom['label-reverse'].textContent = formatFaceOrderSummary(deck);

    dom['stat-known'].textContent = String(counts.known);
    dom['stat-unknown'].textContent = String(counts.unknown);

    renderStudySetControls(deck);

    const orderLen = session.order.length;
    if (dom['btn-presentation']) {
      dom['btn-presentation'].disabled = orderLen === 0;
    }

    // 퀴즈/짝 맞추기 모드 버튼 활성화 및 테스트 우측 액션(카드 학습으로 / 다시 시작) 표시
    if (dom['btn-mode-meaning']) dom['btn-mode-meaning'].classList.toggle('active', activeActivity === 'meaning');
    if (dom['btn-mode-cloze']) dom['btn-mode-cloze'].classList.toggle('active', activeActivity === 'cloze');
    if (dom['btn-mode-match']) dom['btn-mode-match'].classList.toggle('active', activeActivity === 'match');
    if (dom['btn-mode-test']) dom['btn-mode-test'].classList.toggle('active', activeActivity === 'test');
    if (dom['activity-toolbar-actions']) dom['activity-toolbar-actions'].classList.toggle('hidden', activeActivity === 'cards');
    if (dom['btn-match-restart']) dom['btn-match-restart'].classList.toggle('hidden', activeActivity !== 'match');

    const progressRow = dom['study-view'].querySelector('.progress-row');
    if (activeActivity !== 'cards') {
      if (progressRow) progressRow.classList.add('hidden');
      dom['card-stage'].classList.add('hidden');
      dom['completion-view'].classList.add('hidden');
      dom['filter-empty-state'].classList.add('hidden');
      if (activeActivity === 'match') {
        dom['quiz-stage'].classList.add('hidden');
        dom['match-stage'].classList.remove('hidden');
      } else {
        dom['match-stage'].classList.add('hidden');
        dom['quiz-stage'].classList.remove('hidden');
      }
      return;
    }

    if (progressRow) progressRow.classList.remove('hidden');
    if (dom['quiz-stage']) dom['quiz-stage'].classList.add('hidden');
    if (dom['match-stage']) dom['match-stage'].classList.add('hidden');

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

    if (dom['card-word-counter']) {
      dom['card-word-counter'].innerHTML = '';
      const curSpan = document.createElement('span');
      curSpan.className = 'counter-current';
      curSpan.textContent = String(safeIndex + 1);
      const sepSpan = document.createElement('span');
      sepSpan.className = 'counter-sep';
      sepSpan.textContent = ' / ';
      const totSpan = document.createElement('span');
      totSpan.className = 'counter-total';
      totSpan.textContent = String(orderLen);
      dom['card-word-counter'].appendChild(curSpan);
      dom['card-word-counter'].appendChild(sepSpan);
      dom['card-word-counter'].appendChild(totSpan);
    }

    // 현재 보여줄 면 결정 (N면 + reverseMode + cloze 반영)
    const sideLabels = getDeckSideLabels(deck);
    const sides = getCardSides(deck, card);
    const activeSides = getActiveSideIndices(deck, card);

    let faceIndex = Number.isFinite(Number(session.faceIndex)) ? Math.floor(Number(session.faceIndex)) : 0;
    if (faceIndex < 0) faceIndex = 0;
    if (faceIndex >= activeSides.length) faceIndex = activeSides.length - 1;
    session.faceIndex = faceIndex;
    session.isFlipped = faceIndex > 0;

    const actualSideIdx = activeSides[faceIndex];
    const visibleText = sides[actualSideIdx] || '';
    const clozeResult = getClozeForSide(deck, card, actualSideIdx);
    const hasCloze = Boolean(clozeResult && clozeResult.hasMatch);
    const clozeRevealed = hasCloze && Boolean(session.clozeRevealed);
    if (!hasCloze) {
      session.clozeRevealed = false;
    }

    const isAnswerSide = faceIndex > 0;
    const isMulti = sideCount >= 3;
    const isLast = safeIndex >= orderLen - 1;
    const status = card.status || 'unseen';
    const nextFacePos = (faceIndex + 1) % activeSides.length;
    const nextActualSideIdx = activeSides[nextFacePos];
    const nextLabel = sideLabels[nextActualSideIdx] || ((nextActualSideIdx + 1) + '면');

    dom['flashcard'].setAttribute('data-status', status);
    dom['flashcard'].classList.toggle('is-back', isAnswerSide);
    dom['card-watermark'].setAttribute('data-letter', isMulti ? String(actualSideIdx + 1) : (isAnswerSide ? 'A' : 'Q'));

    const stepsEl = dom['card-face-steps'];
    stepsEl.innerHTML = '';
    stepsEl.classList.remove('hidden');
    activeSides.forEach(function (sIdx, pos) {
      const btn = document.createElement('button');
      const stepHasCloze = Boolean(deck.clozeConfig && deck.clozeConfig.enabled && sIdx === deck.clozeConfig.targetSide);
      btn.type = 'button';
      btn.className = 'face-step-btn'
        + (pos === faceIndex ? ' active' : '')
        + (stepHasCloze ? ' has-cloze' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(pos === faceIndex));

      const numSpan = document.createElement('span');
      numSpan.className = 'face-step-num';
      numSpan.textContent = String(sIdx + 1);
      const lblSpan = document.createElement('span');
      const clozeMark = stepHasCloze ? (pos === faceIndex && clozeRevealed ? ' ✓' : ' ( )') : '';
      lblSpan.textContent = sideLabels[sIdx] + clozeMark;
      btn.appendChild(numSpan);
      btn.appendChild(lblSpan);

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        jumpToFace(pos);
      });
      stepsEl.appendChild(btn);
    });

    const faceOrderBadge = formatFaceOrderBadge(deck);
    dom['card-reverse-badge'].textContent = faceOrderBadge;
    dom['card-reverse-badge'].classList.toggle('hidden', !faceOrderBadge);

    if (status === 'known') {
      dom['card-status-chip'].textContent = '✓ 알아요';
      dom['card-status-chip'].className = 'card-status-chip known';
    } else if (status === 'unknown') {
      dom['card-status-chip'].textContent = '✕ 몰라요';
      dom['card-status-chip'].className = 'card-status-chip unknown';
    } else {
      dom['card-status-chip'].textContent = '';
      dom['card-status-chip'].className = 'card-status-chip hidden';
    }

    dom['btn-known'].classList.toggle('is-active', status === 'known');
    dom['btn-known'].setAttribute('aria-pressed', String(status === 'known'));
    dom['btn-unknown'].classList.toggle('is-active', status === 'unknown');
    dom['btn-unknown'].setAttribute('aria-pressed', String(status === 'unknown'));

    dom['btn-card-bookmark'].textContent = card.bookmarked ? '★' : '☆';
    dom['btn-card-bookmark'].classList.toggle('bookmarked', card.bookmarked);

    const typo = getTextTypography(visibleText);
    const bodyEl = dom['card-body'];
    const textEl = dom['card-text'];
    const exampleFace = isExampleFace(deck, actualSideIdx);
    const glossEnabled = isChunkGlossEnabled();
    const prep = exampleFace ? getOrPrepareChunkAlignment(deck, card, actualSideIdx, { allowAuto: glossEnabled }) : null;
    const chunkAlignment = prep ? prep.alignment : null;
    const showBilingual = Boolean(exampleFace && glossEnabled && chunkAlignment);
    session.glossRevealed = false;

    syncChunkGlossButton(dom['btn-card-chunk-gloss'], exampleFace, glossEnabled, Boolean(prep && prep.isCached));

    textEl.style.fontSize = '';
    if (showBilingual) {
      syncRevealedChunkGlossScope('study::' + deck.id + '::' + card.id + '::' + actualSideIdx);
      textEl.className = 'card-text is-bilingual-example is-example-single-line ' + typo.tierClass;
      renderExampleBilingualContent(textEl, chunkAlignment, clozeRevealed, {
        toggleableNonClozeGloss: true,
        revealedChunkIndices: revealedChunkGlossIndices
      });
    } else if (exampleFace) {
      resetRevealedChunkGlosses();
      textEl.className = 'card-text is-example-single-line ' + typo.tierClass;
      renderCardContent(textEl, visibleText, clozeResult, clozeRevealed, { fixedClozeSlot: true });
    } else {
      resetRevealedChunkGlosses();
      textEl.className = 'card-text ' + typo.tierClass + (typo.multilineLeft ? ' multiline-left' : '');
      renderCardContent(textEl, visibleText, clozeResult, clozeRevealed);
    }

    bodyEl.classList.toggle('is-example-single-body', exampleFace);
    if (exampleFace) {
      fitExampleSingleLine(bodyEl, textEl);
      prefetchNextCardChunks(deck);
    }

    // 긴 멀티라인 글은 스크롤 가능하도록 상단 정렬
    bodyEl.scrollTop = 0;
    bodyEl.classList.toggle('align-top', !exampleFace && (typo.tierClass === 'tier-xl' || typo.multilineLeft));

    const isLastFace = faceIndex >= activeSides.length - 1;
    if (activeSides.length === 1 && !hasCloze) {
      dom['label-flip'].textContent = isLast ? '완료 보기 →' : '다음 카드 →';
      dom['card-hint'].textContent = isTouchDevice()
        ? '알아요 · 몰라요 체크 후 탭 또는 스와이프로 다음 카드 이동'
        : '알아요(↑) · 몰라요(↓) 체크 후 클릭/Space/→로 다음 카드 이동';
    } else if (!isMulti) {
      dom['label-flip'].textContent = isAnswerSide ? '질문 보기' : '정답 보기';
      if (isTouchDevice()) {
        if (isAnswerSide) {
          dom['card-hint'].textContent = isLast
            ? '알아요 · 몰라요 체크 후 완료 보기'
            : '알아요 · 몰라요 체크 후 스와이프로 이동';
        } else {
          dom['card-hint'].textContent = '카드를 탭해 정답 확인 · 좌우 스와이프로 이동';
        }
      } else if (isAnswerSide) {
        dom['card-hint'].textContent = isLast
          ? '알아요(↑) · 몰라요(↓)로 체크 후 → 키로 완료 요약 보기'
          : '알아요(↑) · 몰라요(↓)로 체크 후 → 키로 다음 카드 이동';
      } else {
        dom['card-hint'].textContent = '카드 클릭 또는 Space 키로 정답 확인';
      }
    } else if (hasCloze && !clozeRevealed) {
      dom['label-flip'].textContent = '빈칸 정답 보기';
      dom['card-hint'].textContent = isTouchDevice()
        ? '카드를 탭하면 ( ) 빈칸의 단어가 공개됩니다'
        : '카드 클릭 또는 Space 키로 ( ) 빈칸 단어 확인';
    } else if (isLastFace) {
      dom['label-flip'].textContent = (nextActualSideIdx + 1) + '면으로 돌아가기';
      dom['card-hint'].textContent = isTouchDevice()
        ? '알아요 · 몰라요 체크 후 스와이프 이동 · 탭하면 첫 면으로'
        : '알아요(↑) · 몰라요(↓) 체크 후 → 이동 · 클릭/Space로 첫 면으로';
    } else {
      dom['label-flip'].textContent = '다음 면 (' + nextLabel + ')';
      dom['card-hint'].textContent = isTouchDevice()
        ? '카드를 탭해 다음 면(' + nextLabel + ') 확인'
        : '카드 클릭 또는 Space 키로 다음 면(' + nextLabel + ') 확인';
    }

    dom['btn-prev'].disabled = safeIndex === 0;
    dom['btn-next'].disabled = false;
    dom['label-next'].textContent = isLast ? '완료 보기 →' : '다음 →';
    dom['btn-next'].title = isLast ? '한 바퀴 완료 요약 보기 (→)' : '다음 카드 (→)';
  }

  function getFilteredManageCards(deck) {
    const q = searchQuery.trim().toLowerCase();
    return deck.cards.filter(function (c) {
      if (manageFilter === 'known' && c.status !== 'known') return false;
      if (manageFilter === 'unknown' && c.status !== 'unknown') return false;
      if (manageFilter === 'unseen' && c.status !== 'unseen') return false;
      if (manageFilter === 'bookmarked' && !c.bookmarked) return false;
      if (!q) return true;
      const sides = getCardSides(deck, c);
      return sides.some(function (s) {
        return s.toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  function updateBulkToolbarUI(filteredCards) {
    const selectedCount = selectedCardIds.size;
    dom['bulk-selected-count'].textContent = String(selectedCount);

    const visibleSelectedCount = filteredCards.filter(function (c) {
      return selectedCardIds.has(c.id);
    }).length;
    const allCheckbox = dom['bulk-select-all'];
    if (filteredCards.length === 0) {
      allCheckbox.checked = false;
      allCheckbox.indeterminate = false;
    } else if (visibleSelectedCount === filteredCards.length) {
      allCheckbox.checked = true;
      allCheckbox.indeterminate = false;
    } else if (visibleSelectedCount > 0) {
      allCheckbox.checked = false;
      allCheckbox.indeterminate = true;
    } else {
      allCheckbox.checked = false;
      allCheckbox.indeterminate = false;
    }

    const noSelection = selectedCount === 0;
    dom['manage-view'].querySelectorAll('[data-bulk-status]').forEach(function (btn) {
      btn.disabled = noSelection;
    });
    dom['btn-bulk-bookmark-on'].disabled = noSelection;
    dom['btn-bulk-bookmark-off'].disabled = noSelection;
    dom['btn-bulk-transfer'].disabled = noSelection;
    dom['btn-bulk-delete'].disabled = noSelection;
  }

  function deleteSingleCardWithUndo(deck, cardId) {
    if (!deck) return;
    const snap = Storage.createUndoSnapshot(state);
    if (Storage.deleteCard(deck, cardId)) {
      selectedCardIds.delete(cardId);
      persistState();
      renderAll();
      showToast('카드를 삭제했습니다.', { undoSnapshot: snap, duration: 5000 });
    }
  }

  function renderManageView(deck) {
    const listEl = dom['card-list'];
    listEl.innerHTML = '';

    // 덱에 더 이상 없는 선택 ID 정리
    const existingIds = new Set(deck.cards.map(function (c) { return c.id; }));
    Array.from(selectedCardIds).forEach(function (id) {
      if (!existingIds.has(id)) selectedCardIds.delete(id);
    });

    dom['manage-view'].querySelectorAll('[data-manage-filter]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-manage-filter') === manageFilter);
    });

    const isQuickEdit = manageMode === 'quick-edit';
    const isSelect = manageMode === 'select';
    dom['btn-manage-quick-edit'].classList.toggle('active', isQuickEdit);
    dom['btn-manage-quick-edit'].setAttribute('aria-pressed', String(isQuickEdit));
    dom['btn-manage-select-mode'].classList.toggle('active', isSelect);
    dom['btn-manage-select-mode'].setAttribute('aria-pressed', String(isSelect));

    dom['quick-add-row'].classList.toggle('hidden', !isQuickEdit);
    dom['bulk-action-bar'].classList.toggle('hidden', !isSelect);

    const sideCount = getDeckSideCount(deck);
    const sideLabels = getDeckSideLabels(deck);
    const isMulti = sideCount >= 3;

    if (isQuickEdit && dom['quick-add-fields']) {
      dom['quick-add-fields'].innerHTML = '';
      for (let i = 0; i < sideCount; i++) {
        const ta = document.createElement('textarea');
        ta.className = 'input quick-edit-textarea';
        ta.rows = 2;
        ta.setAttribute('data-quick-side-idx', String(i));
        ta.placeholder = '새 카드 ' + sideLabels[i] + (i === sideCount - 1 ? '... (Ctrl+Enter 추가)' : '...');
        ta.addEventListener('keydown', function (e) {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleQuickAddCard();
          }
        });
        dom['quick-add-fields'].appendChild(ta);
      }
    }

    const filtered = getFilteredManageCards(deck);
    const q = searchQuery.trim();
    const isFiltered = Boolean(q) || manageFilter !== 'all';
    const canReorder = !isFiltered && deck.cards.length > 1;

    dom['manage-count-info'].textContent = isFiltered
      ? '표시 ' + filtered.length + '장 / 전체 ' + deck.cards.length + '장'
      : '총 ' + deck.cards.length + '장';

    dom['btn-manage-download'].disabled = deck.cards.length === 0;
    if (dom['btn-manage-chunk-batch']) {
      dom['btn-manage-chunk-batch'].classList.toggle('hidden', !isMulti);
      dom['btn-manage-chunk-batch'].disabled = deck.cards.length === 0;
    }
    if (isSelect) {
      updateBulkToolbarUI(filtered);
    }

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'filter-empty';
      empty.textContent = deck.cards.length === 0
        ? '카드가 없습니다. 엑셀 붙여넣기나 TXT 업로드로 카드를 추가해 보세요.'
        : '조건과 일치하는 카드가 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (card, idx) {
      const cardSides = getCardSides(deck, card);
      const row = document.createElement('div');
      row.className = 'manage-card-item'
        + (isQuickEdit ? ' quick-edit-item' : '')
        + (isMulti ? ' is-multi-side' : '')
        + (isSelect && selectedCardIds.has(card.id) ? ' is-selected' : '');

      if (isQuickEdit) {
        const inputs = [];
        const targetContainer = isMulti ? document.createElement('div') : row;
        if (isMulti) targetContainer.className = 'manage-sides-grid';

        for (let sIdx = 0; sIdx < sideCount; sIdx++) {
          const col = document.createElement('div');
          col.className = 'manage-col';
          const lbl = document.createElement('div');
          lbl.className = 'manage-col-label';
          lbl.textContent = isMulti ? ((sIdx + 1) + ' · ' + sideLabels[sIdx]) : sideLabels[sIdx];
          const inp = document.createElement('textarea');
          inp.className = 'input quick-edit-textarea';
          inp.rows = 2;
          inp.value = cardSides[sIdx];
          inp.setAttribute('aria-label', sideLabels[sIdx] + ' 수정');
          col.appendChild(lbl);
          col.appendChild(inp);
          targetContainer.appendChild(col);
          inputs.push(inp);
        }

        const handleInlineSave = function () {
          const nextSides = inputs.map(function (el) { return el.value.trim(); });
          const hasFirst = Boolean(nextSides[0]);
          const hasOther = nextSides.slice(1).some(Boolean);
          if (!hasFirst || !hasOther) {
            inputs.forEach(function (el, i) { el.value = cardSides[i]; });
            showToast('1면과 나머지 면 중 최소 1곳은 비워둘 수 없어 원래 내용으로 되돌렸습니다.');
            return;
          }
          const changed = nextSides.some(function (val, i) { return val !== cardSides[i]; });
          if (changed) {
            Storage.updateCard(deck, card.id, nextSides);
            for (let i = 0; i < sideCount; i++) cardSides[i] = nextSides[i];
            clearUndoState();
            persistState();
            renderSidebar();
          }
        };

        inputs.forEach(function (inp) {
          inp.addEventListener('blur', handleInlineSave);
        });

        if (isMulti) row.appendChild(targetContainer);

        const actions = document.createElement('div');
        actions.className = 'manage-item-actions';

        if (card.status !== 'unseen') {
          const chip = document.createElement('span');
          chip.className = 'card-status-chip ' + card.status;
          chip.textContent = card.status === 'known' ? '알아요' : '몰라요';
          actions.appendChild(chip);
        }

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'card-icon-btn';
        delBtn.title = '카드 삭제';
        delBtn.setAttribute('aria-label', '카드 삭제');
        delBtn.textContent = '🗑';
        delBtn.addEventListener('click', function () {
          deleteSingleCardWithUndo(deck, card.id);
        });
        actions.appendChild(delBtn);

        row.appendChild(actions);
        listEl.appendChild(row);
        return;
      }

      if (isSelect) {
        const checkWrap = document.createElement('div');
        checkWrap.className = 'bulk-card-select-wrap';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'bulk-card-checkbox';
        cb.checked = selectedCardIds.has(card.id);
        cb.setAttribute('aria-label', '카드 선택: ' + card.front);
        cb.addEventListener('change', function () {
          if (cb.checked) selectedCardIds.add(card.id);
          else selectedCardIds.delete(card.id);
          row.classList.toggle('is-selected', cb.checked);
          updateBulkToolbarUI(filtered);
        });
        checkWrap.appendChild(cb);
        row.appendChild(checkWrap);

        row.addEventListener('click', function (e) {
          if (e.target.closest('button') || e.target === cb) return;
          cb.checked = !cb.checked;
          if (cb.checked) selectedCardIds.add(card.id);
          else selectedCardIds.delete(card.id);
          row.classList.toggle('is-selected', cb.checked);
          updateBulkToolbarUI(filtered);
        });
      } else {
        const orderControls = document.createElement('div');
        orderControls.className = 'card-order-controls';

        const handle = document.createElement('span');
        handle.className = 'drag-handle' + (canReorder ? '' : ' is-disabled');
        handle.textContent = '⋮⋮';
        handle.title = canReorder ? '드래그하여 카드 순서 변경' : '전체 보기에서 순서를 변경할 수 있습니다';
        handle.setAttribute('aria-hidden', 'true');
        handle.draggable = canReorder;

        if (canReorder) {
          handle.addEventListener('dragstart', function (e) {
            draggedCardId = card.id;
            row.classList.add('dragging');
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', card.id);
            }
          });
          handle.addEventListener('dragend', function () {
            draggedCardId = null;
            row.classList.remove('dragging');
            listEl.querySelectorAll('.drag-over').forEach(function (el) {
              el.classList.remove('drag-over');
            });
          });
          row.addEventListener('dragover', function (e) {
            if (!draggedCardId || draggedCardId === card.id) return;
            e.preventDefault();
            row.classList.add('drag-over');
          });
          row.addEventListener('dragleave', function () {
            row.classList.remove('drag-over');
          });
          row.addEventListener('drop', function (e) {
            e.preventDefault();
            row.classList.remove('drag-over');
            if (!draggedCardId || draggedCardId === card.id) return;
            if (Storage.moveCardToTarget(deck, draggedCardId, card.id)) {
              clearUndoState();
              persistState();
              renderManageView(deck);
            }
          });
        }

        const stepRow = document.createElement('div');
        stepRow.className = 'order-step-row';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'order-mini-btn';
        upBtn.textContent = '▲';
        upBtn.title = canReorder ? '위로 이동' : '전체 보기에서 순서를 변경할 수 있습니다';
        upBtn.setAttribute('aria-label', '카드 위로 이동');
        upBtn.disabled = !canReorder || idx === 0;
        upBtn.addEventListener('click', function () {
          if (Storage.moveCardByStep(deck, card.id, -1)) {
            clearUndoState();
            persistState();
            renderManageView(deck);
          }
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'order-mini-btn';
        downBtn.textContent = '▼';
        downBtn.title = canReorder ? '아래로 이동' : '전체 보기에서 순서를 변경할 수 있습니다';
        downBtn.setAttribute('aria-label', '카드 아래로 이동');
        downBtn.disabled = !canReorder || idx >= filtered.length - 1;
        downBtn.addEventListener('click', function () {
          if (Storage.moveCardByStep(deck, card.id, 1)) {
            clearUndoState();
            persistState();
            renderManageView(deck);
          }
        });

        stepRow.appendChild(upBtn);
        stepRow.appendChild(downBtn);
        orderControls.appendChild(handle);
        orderControls.appendChild(stepRow);
        row.appendChild(orderControls);
      }

      const targetContainer = isMulti ? document.createElement('div') : row;
      if (isMulti) targetContainer.className = 'manage-sides-grid';

      for (let sIdx = 0; sIdx < sideCount; sIdx++) {
        const col = document.createElement('div');
        col.className = 'manage-col';
        const lbl = document.createElement('div');
        lbl.className = 'manage-col-label';
        lbl.textContent = isMulti ? ((sIdx + 1) + ' · ' + sideLabels[sIdx]) : sideLabels[sIdx];
        const txt = document.createElement('div');
        txt.className = 'manage-col-text';
        txt.textContent = cardSides[sIdx];
        col.appendChild(lbl);
        col.appendChild(txt);
        targetContainer.appendChild(col);
      }

      if (isMulti) row.appendChild(targetContainer);

      const actions = document.createElement('div');
      actions.className = 'manage-item-actions';

      if (Array.isArray(card.exampleChunks) && card.exampleChunks.length > 0) {
        const glossBadge = document.createElement('span');
        glossBadge.className = 'chunk-gloss-badge';
        glossBadge.textContent = '직독직해';
        glossBadge.title = '청크 직독직해 ' + card.exampleChunks.length + '개 등록됨';
        actions.appendChild(glossBadge);
      }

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
        deck.updatedAt = Date.now();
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
        deleteSingleCardWithUndo(deck, card.id);
      });

      actions.appendChild(bmBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function renderAll() {
    renderSidebar();
    const deck = Storage.getActiveDeck(state);

    if (!deck) {
      dom['btn-print'].disabled = true;
      dom['active-deck-title'].textContent = '플래시카드';
      dom['active-deck-title'].title = '플래시카드';
      dom['view-tabs'].classList.add('hidden');
      dom['topbar-study-filters'].classList.add('hidden');
      dom['empty-state'].classList.remove('hidden');
      dom['study-view'].classList.add('hidden');
      dom['manage-view'].classList.add('hidden');
      return;
    }

    dom['btn-print'].disabled = deck.cards.length === 0;
    dom['active-deck-title'].textContent = deck.name;
    dom['active-deck-title'].title = deck.name;
    dom['view-tabs'].classList.remove('hidden');
    dom['topbar-study-filters'].classList.toggle('hidden', currentTab !== 'study');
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
    cancelQuizAutoAdvance();
    TTS.stop();
    stopMatchTimer();
    matchGame.active = false;
    quizSession = null;
    activeActivity = 'cards';
    studySetCustomActive = false;
    state.activeDeckId = deckId;
    selectedCardIds.clear();
    manageMode = 'browse';
    persistState();
    closeSidebar();
    renderAll();
    maybeAutoSpeakCardSide();
  }

  function handleArchiveFolderDecks(folderId) {
    const folder = (state.folders || []).find(function (f) { return f.id === folderId; });
    if (!folder) return;
    const targets = state.decks.filter(function (d) {
      return !d.archived && d.folderId === folderId;
    });
    if (targets.length === 0) return;

    const snap = Storage.createUndoSnapshot(state);
    const prevActiveId = state.activeDeckId;
    targets.forEach(function (d) {
      Storage.setDeckArchived(state, d.id, true);
    });
    if (state.activeDeckId !== prevActiveId) {
      stopActiveStudyActivities();
    }
    persistState();
    renderAll();
    showToast('"' + folder.name + '" 폴더의 ' + targets.length + '개 덱을 Archives에 보관했습니다.', { undoSnapshot: snap, duration: 5000 });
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
        const snap = Storage.createUndoSnapshot(state);
        Storage.deleteDeck(state, deckId);
        selectedCardIds.clear();
        persistState();
        renderAll();
        showToast('"' + target.name + '" 덱을 삭제했습니다.', { undoSnapshot: snap, duration: 5000 });
      }
    });
  }

  function handleDeleteFolder(folderId) {
    const folder = (state.folders || []).find(function (f) { return f.id === folderId; });
    if (!folder) return;

    openConfirmModal({
      title: '폴더 삭제',
      message: '"' + folder.name + '" 폴더를 삭제할까요? (폴더 안의 덱은 삭제되지 않고 "미분류"로 이동합니다)',
      confirmText: '폴더 삭제',
      onConfirm: function () {
        Storage.deleteFolder(state, folderId);
        persistState();
        renderAll();
        showToast('폴더를 삭제했습니다. 내부 덱은 미분류로 이동되었습니다.');
      }
    });
  }

  function deleteCurrentCardInStudy() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;
    TTS.stop();
    const snap = Storage.createUndoSnapshot(state);
    Storage.deleteCard(deck, card.id);
    selectedCardIds.delete(card.id);
    persistState();
    renderAll();
    showToast('카드를 삭제했습니다.', { undoSnapshot: snap, duration: 5000 });
  }

  function getCurrentCard(deck) {
    if (!deck || !deck.session || deck.session.order.length === 0 || deck.session.isCompleted) {
      return null;
    }
    const cardId = deck.session.order[deck.session.index];
    return Storage.getCardById(deck, cardId);
  }

  function jumpToFace(pos) {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!deck || !card || currentTab !== 'study') return;
    const activeSides = getActiveSideIndices(deck, card);
    const safePos = Math.max(0, Math.min(activeSides.length - 1, pos));
    if (deck.session.faceIndex === safePos && !deck.session.clozeRevealed && !deck.session.glossRevealed && revealedChunkGlossIndices.size === 0) return;
    TTS.stop();
    resetRevealedChunkGlosses();
    deck.session.faceIndex = safePos;
    deck.session.isFlipped = safePos > 0;
    deck.session.clozeRevealed = false;
    deck.session.glossRevealed = false;
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('flip');
    maybeAutoSpeakCardSide();
  }

  function advanceCardFace() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!deck || !card || currentTab !== 'study' || deck.session.order.length === 0 || deck.session.isCompleted) return;
    TTS.stop();

    const activeSides = getActiveSideIndices(deck, card);
    const safeFaceIdx = Math.max(0, Math.min(activeSides.length - 1, Number(deck.session.faceIndex) || 0));
    const actualSideIdx = activeSides[safeFaceIdx];
    const clozeResult = getClozeForSide(deck, card, actualSideIdx);

    // 1단계: 빈칸이 있고 아직 공개되지 않았다면 같은 면에서 단어만 공개 (개별 청크 해석 토글 상태 유지)
    if (clozeResult && clozeResult.hasMatch && !deck.session.clozeRevealed) {
      deck.session.clozeRevealed = true;
      deck.updatedAt = Date.now();
      persistState();
      renderStudyView(deck);
      maybeAutoSpeakCardSide();
      return;
    }

    // 단독 1면 모드: 빈칸이 없으면 다음 카드로 이동, 빈칸이 있으면 다시 가리기 순환
    if (activeSides.length === 1) {
      if (clozeResult && clozeResult.hasMatch) {
        deck.session.clozeRevealed = false;
        deck.updatedAt = Date.now();
        persistState();
        renderStudyView(deck);
        maybeAutoSpeakCardSide();
      } else {
        goNext();
      }
      return;
    }

    // 2단계: 다음 면으로 이동 (마지막 면이면 첫 면으로 순환)
    resetRevealedChunkGlosses();
    const nextFaceIdx = (safeFaceIdx + 1) % activeSides.length;
    deck.session.faceIndex = nextFaceIdx;
    deck.session.isFlipped = nextFaceIdx > 0;
    deck.session.clozeRevealed = false;
    deck.session.glossRevealed = false;
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('flip');
    maybeAutoSpeakCardSide();
  }

  function flipCard() {
    advanceCardFace();
  }

  function goPrev() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || currentTab !== 'study' || deck.session.order.length === 0) return;
    if (deck.session.isCompleted) {
      TTS.stop();
      resetRevealedChunkGlosses();
      deck.session.isCompleted = false;
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
      deck.session.index = deck.session.order.length - 1;
      deck.updatedAt = Date.now();
      persistState();
      renderAll();
      triggerCardAnimation('reveal');
      maybeAutoSpeakCardSide();
      return;
    }
    if (deck.session.index <= 0) return;
    TTS.stop();
    resetRevealedChunkGlosses();
    deck.session.index--;
    deck.session.faceIndex = 0;
    deck.session.clozeRevealed = false;
    deck.session.glossRevealed = false;
    deck.session.isFlipped = false;
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('reveal');
    maybeAutoSpeakCardSide();
  }

  function goNext() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || currentTab !== 'study' || deck.session.isCompleted || deck.session.order.length === 0) return;
    TTS.stop();
    resetRevealedChunkGlosses();
    if (deck.session.index >= deck.session.order.length - 1) {
      deck.session.isCompleted = true;
      deck.session.faceIndex = 0;
      deck.session.clozeRevealed = false;
      deck.session.glossRevealed = false;
      deck.session.isFlipped = false;
      deck.updatedAt = Date.now();
      persistState();
      renderAll();
      return;
    }
    deck.session.index++;
    deck.session.faceIndex = 0;
    deck.session.clozeRevealed = false;
    deck.session.glossRevealed = false;
    deck.session.isFlipped = false;
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('reveal');
    maybeAutoSpeakCardSide();
  }

  function rateCurrentCard(newStatus) {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;

    card.status = card.status === newStatus ? 'unseen' : newStatus;
    deck.updatedAt = Date.now();

    persistState();
    renderAll();
  }

  function toggleBookmarkCurrent() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;
    card.bookmarked = !card.bookmarked;
    deck.updatedAt = Date.now();
    persistState();
    renderAll();
  }

  function isCardAutoTtsEnabled() {
    return Boolean(TTS && TTS.isSupported() && state && state.settings && state.settings.cardAutoTts);
  }

  function syncCardAutoTtsUI() {
    const btn = dom['btn-card-auto-tts'];
    if (!btn) return;
    const supported = Boolean(TTS && TTS.isSupported());
    btn.classList.toggle('hidden', !supported);
    if (!supported) return;
    const enabled = isCardAutoTtsEnabled();
    btn.classList.toggle('active', enabled);
    btn.setAttribute('aria-checked', String(enabled));
    btn.title = enabled ? '카드 자동 음성 재생 켜짐 (클릭하여 끄기)' : '카드 자동 음성 재생 꺼짐 (클릭하여 켜기)';
  }

  function maybeAutoSpeakCardSide() {
    if (!isCardAutoTtsEnabled()) return;
    if (currentTab !== 'study' || activeActivity !== 'cards' || presentation.active || isAnyModalOpen()) return;
    const deck = Storage.getActiveDeck(state);
    if (!getCurrentCard(deck)) return;
    speakCurrentSide();
  }

  function speakCurrentSide() {
    const deck = Storage.getActiveDeck(state);
    const card = getCurrentCard(deck);
    if (!card) return;

    const activeSides = getActiveSideIndices(deck, card);
    const safeFaceIdx = Math.max(0, Math.min(activeSides.length - 1, Number(deck.session.faceIndex) || 0));
    const actualSideIdx = activeSides[safeFaceIdx];
    const sides = getCardSides(deck, card);
    const clozeResult = getClozeForSide(deck, card, actualSideIdx);
    const lang = resolveTtsLangForSide(actualSideIdx);

    const text = (clozeResult && clozeResult.hasMatch && !deck.session.clozeRevealed && Cloze)
      ? Cloze.buildClozeTtsText(clozeResult, false, lang === 'auto' ? TTS.detectLang(sides[actualSideIdx]) : lang)
      : (sides[actualSideIdx] || '');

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
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('reveal');
    maybeAutoSpeakCardSide();
  }

  function toggleReverse() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    const current = getConfiguredFaceOrder(deck);
    if (current.length <= 1) {
      showToast('선택된 면이 1개뿐이어서 순서를 뒤집을 수 없습니다.');
      return;
    }
    TTS.stop();
    applyDeckFaceOrder(deck, current.slice().reverse());
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    triggerCardAnimation('flip');
    showToast('면 표시 순서를 "' + formatFaceOrderSummary(deck) + '"(으)로 전환했습니다.');
    maybeAutoSpeakCardSide();
  }

  let faceOrderDraft = [];
  let draggedFaceOrderIdx = null;

  function renderFaceOrderModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !dom['face-order-list'] || !dom['face-order-preview']) return;
    const sideLabels = getDeckSideLabels(deck);
    const currentCard = getCurrentCard(deck);
    const sampleSides = currentCard ? getCardSides(deck, currentCard) : [];
    const clozeCfg = deck.clozeConfig && deck.clozeConfig.enabled ? deck.clozeConfig : null;

    const previewEl = dom['face-order-preview'];
    previewEl.innerHTML = '';
    const selected = faceOrderDraft.filter(function (item) { return item.enabled; });
    selected.forEach(function (item, pos) {
      if (pos > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'face-order-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';
        previewEl.appendChild(arrow);
      }
      const chip = document.createElement('span');
      chip.className = 'face-order-chip';
      chip.textContent = (item.sideIdx + 1) + ' ' + (sideLabels[item.sideIdx] || ((item.sideIdx + 1) + '면'));
      previewEl.appendChild(chip);
    });

    const listEl = dom['face-order-list'];
    listEl.innerHTML = '';
    let visibleRank = 0;

    faceOrderDraft.forEach(function (item, draftPos) {
      const row = document.createElement('div');
      row.className = 'face-order-item' + (item.enabled ? '' : ' is-hidden-face');
      row.setAttribute('role', 'listitem');
      row.setAttribute('data-draft-pos', String(draftPos));
      row.draggable = true;

      row.addEventListener('dragstart', function (e) {
        if (e.target && e.target.closest && e.target.closest('button, input')) {
          e.preventDefault();
          return;
        }
        draggedFaceOrderIdx = draftPos;
        row.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(draftPos));
        }
      });

      row.addEventListener('dragend', function () {
        draggedFaceOrderIdx = null;
        row.classList.remove('dragging');
        listEl.querySelectorAll('.drag-over').forEach(function (el) {
          el.classList.remove('drag-over');
        });
      });

      row.addEventListener('dragover', function (e) {
        if (draggedFaceOrderIdx === null || draggedFaceOrderIdx === draftPos) return;
        e.preventDefault();
        row.classList.add('drag-over');
      });

      row.addEventListener('dragleave', function () {
        row.classList.remove('drag-over');
      });

      row.addEventListener('drop', function (e) {
        e.preventDefault();
        row.classList.remove('drag-over');
        if (draggedFaceOrderIdx === null || draggedFaceOrderIdx === draftPos) return;
        const moved = faceOrderDraft.splice(draggedFaceOrderIdx, 1)[0];
        faceOrderDraft.splice(draftPos, 0, moved);
        draggedFaceOrderIdx = null;
        renderFaceOrderModal();
      });

      const handle = document.createElement('span');
      handle.className = 'face-order-handle';
      handle.setAttribute('aria-hidden', 'true');
      handle.title = '드래그하여 순서 변경';
      handle.textContent = '⠿';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'face-order-check';
      cb.checked = item.enabled;
      cb.setAttribute('aria-label', (item.sideIdx + 1) + '면 ' + (sideLabels[item.sideIdx] || '') + ' 표시 여부');
      cb.addEventListener('change', function () {
        if (!cb.checked) {
          const enabledCount = faceOrderDraft.filter(function (x) { return x.enabled; }).length;
          if (enabledCount <= 1) {
            cb.checked = true;
            showToast('최소 1개 이상의 면을 선택해야 합니다.');
            return;
          }
        }
        item.enabled = cb.checked;
        renderFaceOrderModal();
      });

      const rank = document.createElement('span');
      rank.className = 'face-order-rank';
      if (item.enabled) {
        visibleRank += 1;
        rank.textContent = visibleRank + '번째';
      } else {
        rank.textContent = '숨김';
      }

      const info = document.createElement('div');
      info.className = 'face-order-info';
      const titleRow = document.createElement('div');
      titleRow.className = 'face-order-title-row';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = (item.sideIdx + 1) + ' · ' + (sideLabels[item.sideIdx] || ((item.sideIdx + 1) + '면'));
      titleRow.appendChild(titleSpan);
      if (clozeCfg && clozeCfg.targetSide === item.sideIdx) {
        const clozeTag = document.createElement('span');
        clozeTag.className = 'face-order-cloze-tag';
        clozeTag.textContent = '빈칸 ( )';
        titleRow.appendChild(clozeTag);
      }
      info.appendChild(titleRow);

      const sampleRaw = String(sampleSides[item.sideIdx] || '').replace(/\s+/g, ' ').trim();
      const sampleEl = document.createElement('div');
      sampleEl.className = 'face-order-sample';
      sampleEl.textContent = sampleRaw ? sampleRaw : '(현재 카드에 내용 없음)';
      info.appendChild(sampleEl);

      const moveWrap = document.createElement('div');
      moveWrap.className = 'face-order-move-btns';
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'btn btn-ghost btn-sm';
      upBtn.textContent = '↑';
      upBtn.title = '위로 이동';
      upBtn.setAttribute('aria-label', (item.sideIdx + 1) + '면 위로 이동');
      upBtn.disabled = draftPos === 0;
      upBtn.addEventListener('click', function () {
        if (draftPos <= 0) return;
        const tmp = faceOrderDraft[draftPos - 1];
        faceOrderDraft[draftPos - 1] = faceOrderDraft[draftPos];
        faceOrderDraft[draftPos] = tmp;
        renderFaceOrderModal();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'btn btn-ghost btn-sm';
      downBtn.textContent = '↓';
      downBtn.title = '아래로 이동';
      downBtn.setAttribute('aria-label', (item.sideIdx + 1) + '면 아래로 이동');
      downBtn.disabled = draftPos === faceOrderDraft.length - 1;
      downBtn.addEventListener('click', function () {
        if (draftPos >= faceOrderDraft.length - 1) return;
        const tmp = faceOrderDraft[draftPos + 1];
        faceOrderDraft[draftPos + 1] = faceOrderDraft[draftPos];
        faceOrderDraft[draftPos] = tmp;
        renderFaceOrderModal();
      });

      moveWrap.appendChild(upBtn);
      moveWrap.appendChild(downBtn);

      row.appendChild(handle);
      row.appendChild(cb);
      row.appendChild(rank);
      row.appendChild(info);
      row.appendChild(moveWrap);
      listEl.appendChild(row);
    });
  }

  function openFaceOrderModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    const sideCount = getDeckSideCount(deck);
    const configured = getConfiguredFaceOrder(deck);
    const seen = new Set();
    faceOrderDraft = [];
    configured.forEach(function (idx) {
      if (idx >= 0 && idx < sideCount && !seen.has(idx)) {
        seen.add(idx);
        faceOrderDraft.push({ sideIdx: idx, enabled: true });
      }
    });
    for (let i = 0; i < sideCount; i++) {
      if (!seen.has(i)) {
        faceOrderDraft.push({ sideIdx: i, enabled: false });
      }
    }
    renderFaceOrderModal();
    openModal('face-order-modal');
  }

  function applyFaceOrderDraft() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    const selected = faceOrderDraft
      .filter(function (item) { return item.enabled; })
      .map(function (item) { return item.sideIdx; });
    if (selected.length === 0) {
      showToast('최소 1개 이상의 면을 선택해야 합니다.');
      return;
    }
    TTS.stop();
    applyDeckFaceOrder(deck, selected);
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    closeModal('face-order-modal');
    triggerCardAnimation('flip');
    showToast('면 표시 순서를 "' + formatFaceOrderSummary(deck) + '"(으)로 적용했습니다.');
    maybeAutoSpeakCardSide();
  }

  function setFilterMode(mode, shouldShuffle) {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    cancelQuizAutoAdvance();
    TTS.stop();
    stopMatchTimer();
    matchGame.active = false;
    quizSession = null;
    activeActivity = 'cards';
    deck.session.filterMode = mode;
    deck.session.setIndex = 0;
    Storage.rebuildSessionOrder(deck, { shuffle: Boolean(shouldShuffle) });
    deck.updatedAt = Date.now();
    persistState();
    renderStudyView(deck);
    renderSidebar();
    maybeAutoSpeakCardSide();
  }

  function resetUnknownCards() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    const unknownCount = deck.cards.filter(function (c) { return c.status === 'unknown'; }).length;
    if (unknownCount === 0) return;
    openConfirmModal({
      title: '오답만 리셋',
      message: '현재 덱의 오답(몰라요) 카드 ' + unknownCount + '장의 체크를 초기화할까요?',
      confirmText: '리셋',
      onConfirm: function () {
        const snap = Storage.createUndoSnapshot(state);
        deck.cards.forEach(function (c) {
          if (c.status === 'unknown') c.status = 'unseen';
        });
        if (deck.session.filterMode === 'unknown') {
          deck.session.filterMode = 'all';
          deck.session.setIndex = 0;
          Storage.rebuildSessionOrder(deck, { shuffle: Boolean(deck.session.isShuffled) });
        } else {
          Storage.rebuildSessionOrder(deck, { preserveOrder: true });
        }
        deck.updatedAt = Date.now();
        persistState();
        renderAll();
        showToast('오답 ' + unknownCount + '건을 리셋했습니다.', { undoSnapshot: snap });
      }
    });
  }

  function resetBookmarkedCards() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;
    const bookmarkedCount = deck.cards.filter(function (c) { return c.bookmarked === true; }).length;
    if (bookmarkedCount === 0) return;
    openConfirmModal({
      title: '북마크 리셋',
      message: '현재 덱의 북마크 ' + bookmarkedCount + '건을 모두 해제할까요?',
      confirmText: '리셋',
      onConfirm: function () {
        const snap = Storage.createUndoSnapshot(state);
        deck.cards.forEach(function (c) {
          if (c.bookmarked) c.bookmarked = false;
        });
        if (deck.session.filterMode === 'bookmarked') {
          deck.session.filterMode = 'all';
          deck.session.setIndex = 0;
          Storage.rebuildSessionOrder(deck, { shuffle: Boolean(deck.session.isShuffled) });
        } else {
          Storage.rebuildSessionOrder(deck, { preserveOrder: true });
        }
        deck.updatedAt = Date.now();
        persistState();
        renderAll();
        showToast('북마크 ' + bookmarkedCount + '건을 리셋했습니다.', { undoSnapshot: snap });
      }
    });
  }

  function applyStudySetSize(deck, nextSize) {
    if (!deck) return;
    deck.session.setSize = Storage.sanitizeSetSize(nextSize);
    deck.session.setIndex = 0;
    Storage.rebuildSessionOrder(deck, { shuffle: Boolean(deck.session.isShuffled) });
    if (Storage.getSetInfo(deck).totalSets >= 2) {
      deck.setsCollapsed = false;
    }
    deck.updatedAt = Date.now();
    persistState();
    if (activeActivity === 'match') {
      startMatchMode();
    } else if (activeActivity === 'meaning' || activeActivity === 'cloze' || activeActivity === 'test') {
      startQuizMode(activeActivity);
    } else {
      renderStudyView(deck);
      maybeAutoSpeakCardSide();
    }
    renderSidebar();
  }

  function renderStudySetControls(deck) {
    if (!dom['study-set-size'] || !dom['study-set-index']) return;
    const info = Storage.getSetInfo(deck);
    const isCustom = studySetCustomActive || (info.setSize > 0 && !PRESET_SET_SIZES.has(info.setSize));
    dom['study-set-size'].value = isCustom ? 'custom' : String(info.setSize);

    if (dom['study-set-custom-wrap']) {
      dom['study-set-custom-wrap'].classList.toggle('hidden', !isCustom);
    }
    if (isCustom && dom['study-set-custom-input'] && document.activeElement !== dom['study-set-custom-input']) {
      dom['study-set-custom-input'].value = info.setSize > 0 ? String(info.setSize) : '';
    }

    if (info.setSize > 0 && info.totalFiltered > 0) {
      dom['study-set-index'].innerHTML = '';
      for (let i = 0; i < info.totalSets; i++) {
        const sStart = i * info.setSize + 1;
        const sEnd = Math.min(info.totalFiltered, (i + 1) * info.setSize);
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = '세트 ' + (i + 1) + ' (' + sStart + '–' + sEnd + ')';
        dom['study-set-index'].appendChild(opt);
      }
      dom['study-set-index'].value = String(info.setIndex);
      dom['study-set-index'].classList.remove('hidden');
    } else {
      dom['study-set-index'].classList.add('hidden');
      dom['study-set-index'].innerHTML = '';
    }
  }

  /* =========================================================
     4종 능동 학습 모드 (뜻 고르기 · 빈칸 쓰기 · 짝 맞추기 · 테스트)
     ========================================================= */
  function getStudyFilterPoolCards(deck) {
    if (!deck || !Array.isArray(deck.cards)) return [];
    const activeIds = Storage.getFilteredCardIds(deck);
    return activeIds
      .map(function (id) { return Storage.getCardById(deck, id); })
      .filter(Boolean);
  }

  function populateSideDropdown(selectEl, deck, selectedIdx) {
    if (!selectEl || !deck) return;
    const labels = getDeckSideLabels(deck);
    selectEl.innerHTML = '';
    for (let i = 0; i < labels.length; i++) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = (i + 1) + '면 · ' + labels[i];
      selectEl.appendChild(opt);
    }
    const safeIdx = Math.max(0, Math.min(labels.length - 1, Number(selectedIdx) || 0));
    selectEl.value = String(safeIdx);
  }

  function formatDurationSec(ms) {
    return (Math.max(0, Number(ms) || 0) / 1000).toFixed(1) + '초';
  }

  function removeMatchRefillTimer(id) {
    const idx = matchGame.refillTimers.indexOf(id);
    if (idx !== -1) matchGame.refillTimers.splice(idx, 1);
  }

  function stopMatchTimer() {
    if (matchGame.rafId !== null) {
      cancelAnimationFrame(matchGame.rafId);
      matchGame.rafId = null;
    }
    if (matchGame.penaltyTimer) {
      clearTimeout(matchGame.penaltyTimer);
      matchGame.penaltyTimer = null;
    }
    if (matchGame.mismatchTimer) {
      clearTimeout(matchGame.mismatchTimer);
      matchGame.mismatchTimer = null;
    }
    matchGame.mismatchIndices = [];
    if (matchGame.refillTimers.length > 0) {
      matchGame.refillTimers.forEach(function (tid) {
        clearTimeout(tid);
      });
      matchGame.refillTimers = [];
    }
  }

  function cancelQuizAutoAdvance() {
    quizAutoAdvanceToken++;
    if (quizAutoAdvanceTimer) {
      clearTimeout(quizAutoAdvanceTimer);
      quizAutoAdvanceTimer = null;
    }
    if (dom['btn-quiz-tts']) {
      dom['btn-quiz-tts'].classList.remove('speaking');
    }
  }

  function isQuizAutoTtsEnabled() {
    return Boolean(TTS && TTS.isSupported() && state && state.settings && state.settings.quiz && state.settings.quiz.autoTts !== false);
  }

  function resolveClozeTtsLang(deck) {
    const cfg = deck && deck.clozeConfig && typeof deck.clozeConfig === 'object' ? deck.clozeConfig : {};
    const targetSide = Number.isFinite(Number(cfg.targetSide)) ? Number(cfg.targetSide) : 2;
    return resolveTtsLangForSide(targetSide);
  }

  function getQuizNextButtonDefaultText(session) {
    const isLast = session && session.index >= session.questions.length - 1;
    return isLast ? '결과 보기 (Enter / Space) →' : '다음 문제 (Enter / Space) →';
  }

  function syncQuizAutoTtsUI() {
    const btn = dom['btn-quiz-auto-tts'];
    if (!btn) return;
    const showToggle = Boolean(TTS && TTS.isSupported() && quizSession && (quizSession.mode === 'meaning' || quizSession.mode === 'cloze' || quizSession.mode === 'test'));
    btn.classList.toggle('hidden', !showToggle);
    if (!showToggle) return;
    const enabled = isQuizAutoTtsEnabled();
    btn.classList.toggle('active', enabled);
    btn.setAttribute('aria-pressed', String(enabled));
    if (dom['icon-quiz-auto-tts']) dom['icon-quiz-auto-tts'].textContent = enabled ? '🔊' : '🔇';
    if (dom['label-quiz-auto-tts']) dom['label-quiz-auto-tts'].textContent = enabled ? '자동 발음' : '자동 발음 꺼짐';
  }

  function speakQuizQuestionAudio(q, options) {
    if (!TTS || !TTS.isSupported() || !quizSession || !q) return false;
    const deck = Storage.getActiveDeck(state);
    const autoAdvance = Boolean(options && options.autoAdvance);

    let text = '';
    let lang = 'auto';
    if (q.type === 'meaning') {
      text = String(q.promptText || '').trim();
      lang = resolveTtsLangForSide(q.fromSide);
    } else if (q.type === 'cloze') {
      // 빈칸 쓰기에서는 정답을 맞히기(응답 완료) 전에는 절대 예문 발음을 재생하지 않음
      if (!quizSession.answered) return false;
      text = String(q.sentence || '').trim();
      lang = resolveClozeTtsLang(deck);
    } else {
      return false;
    }

    if (!text) return false;

    cancelQuizAutoAdvance();
    const sessionRef = quizSession;
    const questionIdx = quizSession.index;
    const myToken = quizAutoAdvanceToken;

    if (autoAdvance && dom['btn-quiz-next']) {
      const isLast = sessionRef.index >= sessionRef.questions.length - 1;
      dom['btn-quiz-next'].textContent = isLast
        ? '🔊 발음 후 결과 보기 (Enter / Space 즉시) →'
        : '🔊 발음 후 자동 이동 (Enter / Space 즉시) →';
    }

    const started = TTS.speak(text, {
      lang: lang,
      rate: state.settings.ttsRate,
      onStart: function () {
        if (dom['btn-quiz-tts']) dom['btn-quiz-tts'].classList.add('speaking');
      },
      onEnd: function (info) {
        if (dom['btn-quiz-tts']) dom['btn-quiz-tts'].classList.remove('speaking');
        if (!autoAdvance) return;
        if (
          info && info.completed &&
          myToken === quizAutoAdvanceToken &&
          quizSession === sessionRef &&
          !quizSession.finished &&
          quizSession.answered &&
          quizSession.index === questionIdx &&
          (activeActivity === 'cloze' || activeActivity === 'test')
        ) {
          quizAutoAdvanceTimer = setTimeout(function () {
            quizAutoAdvanceTimer = null;
            if (myToken !== quizAutoAdvanceToken) return;
            if (
              quizSession !== sessionRef ||
              quizSession.finished ||
              !quizSession.answered ||
              quizSession.index !== questionIdx ||
              (activeActivity !== 'cloze' && activeActivity !== 'test')
            ) {
              return;
            }
            advanceQuiz();
          }, 350);
        } else if (
          quizSession === sessionRef &&
          !quizSession.finished &&
          quizSession.index === questionIdx &&
          dom['btn-quiz-next']
        ) {
          dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(sessionRef);
        }
      }
    });

    if (!started) {
      if (autoAdvance && dom['btn-quiz-next'] && quizSession === sessionRef) {
        dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(sessionRef);
      }
      return false;
    }
    return true;
  }

  function exitActivity() {
    cancelQuizAutoAdvance();
    stopMatchTimer();
    TTS.stop();
    matchGame.active = false;
    matchGame.lastSpokenText = '';
    matchGame.lastSpokenLang = 'auto';
    quizSession = null;
    activeActivity = 'cards';
    const deck = Storage.getActiveDeck(state);
    if (deck) renderStudyView(deck);
  }

  function renderClozeHintPrompt(containerEl, question, revealed) {
    containerEl.innerHTML = '';
    if (!question || !Array.isArray(question.segments)) {
      containerEl.textContent = question ? (question.sentence || '') : '';
      return;
    }
    let firstReplaced = false;
    question.segments.forEach(function (seg) {
      if (seg.type === 'cloze') {
        const span = document.createElement('span');
        if (revealed) {
          span.className = 'cloze-revealed';
          span.textContent = seg.original;
        } else {
          span.className = 'cloze-hint-blank';
          if (!firstReplaced && (question.blankText || question.hintText)) {
            span.textContent = question.blankText || question.hintText;
            firstReplaced = true;
          } else {
            span.textContent = '( ______ )';
          }
        }
        containerEl.appendChild(span);
      } else {
        containerEl.appendChild(document.createTextNode(seg.text));
      }
    });
  }

  function getQuizModeLabel(mode) {
    if (mode === 'meaning') return '뜻 고르기';
    if (mode === 'cloze') return '빈칸 쓰기';
    return '테스트';
  }

  function startQuizMode(mode, overrideCards) {
    if (!Quiz) return;
    const deck = Storage.getActiveDeck(state);
    if (!deck || deck.cards.length === 0) {
      showToast('학습할 카드가 없습니다.');
      return;
    }

    stopMatchTimer();
    matchGame.active = false;
    cancelQuizAutoAdvance();
    TTS.stop();

    const quizCfg = Storage.sanitizeQuizSettings(state.settings.quiz);
    const sideCount = getDeckSideCount(deck);
    const fromSide = Math.max(0, Math.min(sideCount - 1, quizCfg.meaningFromSide));
    let toSide = Math.max(0, Math.min(sideCount - 1, quizCfg.meaningToSide));
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const poolCards = Array.isArray(overrideCards) ? overrideCards : getStudyFilterPoolCards(deck);
    if (poolCards.length === 0) {
      showToast('현재 필터에 해당하는 카드가 없습니다.');
      return;
    }

    let questions = [];
    if (mode === 'meaning') {
      const count = Array.isArray(overrideCards) ? 0 : quizCfg.meaningCount;
      questions = Quiz.generateMeaningQuestions(deck, poolCards, { count: count, fromSide: fromSide, toSide: toSide });
      if (questions.length === 0) {
        showToast('선택한 출제면/보기면에 내용이 있는 카드가 부족합니다.');
        return;
      }
    } else if (mode === 'cloze') {
      const count = Array.isArray(overrideCards) ? 0 : quizCfg.clozeCount;
      questions = Quiz.generateClozeQuestions(deck, poolCards, { count: count });
      if (questions.length === 0) {
        showToast('3면 예문에서 1면 단어를 찾을 수 있는 카드가 없습니다.');
        return;
      }
    } else {
      const count = Array.isArray(overrideCards) ? 0 : quizCfg.testCount;
      questions = Quiz.generateTestQuestions(deck, poolCards, { count: count, fromSide: fromSide, toSide: toSide });
      if (questions.length === 0) {
        showToast('테스트를 생성할 수 있는 카드가 없습니다.');
        return;
      }
    }

    quizSession = {
      mode: mode,
      questions: questions,
      index: 0,
      answered: false,
      selectedChoice: -1,
      typedAnswer: '',
      lastCorrect: false,
      correctCount: 0,
      wrongItems: [],
      autoBookmarkedCount: 0,
      isOverrideCards: Array.isArray(overrideCards),
      scopeKey: Storage.getCurrentScopeKey(deck, deck.session.filterMode),
      filterMode: deck.session.filterMode,
      startedAt: Date.now(),
      finishedAt: 0,
      finished: false,
      fromSide: fromSide,
      toSide: toSide,
      typeStats: { meaning: { total: 0, correct: 0 }, cloze: { total: 0, correct: 0 } }
    };

    activeActivity = mode;
    dom['quiz-mode-badge'].textContent = getQuizModeLabel(mode);
    dom['quiz-side-picker'].classList.toggle('hidden', mode !== 'meaning');
    if (mode === 'meaning') {
      populateSideDropdown(dom['quiz-from-side'], deck, fromSide);
      populateSideDropdown(dom['quiz-to-side'], deck, toSide);
    }

    renderStudyView(deck);
    renderQuizQuestion({ autoSpeak: true });
  }

  function renderQuizQuestion(options) {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !quizSession) return;
    const autoSpeak = Boolean(options && options.autoSpeak);

    dom['quiz-result-view'].classList.add('hidden');
    dom['quiz-question-card'].classList.remove('hidden');

    const q = quizSession.questions[quizSession.index];
    if (!q) {
      renderQuizResult();
      return;
    }

    syncQuizAutoTtsUI();

    const canReplayTts = Boolean(
      TTS && TTS.isSupported() && q &&
      (q.type === 'meaning' || (q.type === 'cloze' && quizSession.answered))
    );
    if (dom['btn-quiz-tts']) {
      dom['btn-quiz-tts'].classList.toggle('hidden', !canReplayTts);
      dom['btn-quiz-tts'].title = q.type === 'cloze' ? '예문 발음 다시 듣기 (V)' : '문제 발음 다시 듣기 (V)';
      dom['btn-quiz-tts'].setAttribute('aria-label', dom['btn-quiz-tts'].title);
    }

    const total = quizSession.questions.length;
    dom['quiz-progress-text'].textContent = (quizSession.index + 1) + ' / ' + total;
    dom['quiz-stat-correct'].textContent = String(quizSession.correctCount);
    dom['quiz-stat-wrong'].textContent = String(quizSession.wrongItems.length);

    const isSubjective = q.type === 'cloze' && q.inputMode === 'subjective';

    if (q.type === 'cloze') {
      dom['quiz-type-badge'].textContent = isSubjective ? '빈칸 쓰기 (주관식)' : '빈칸 쓰기';
      const hintParts = [];
      if (q.formLabel) hintParts.push(q.formLabel);
      if (isSubjective && q.firstChar) hintParts.push('첫 글자: ' + q.firstChar);
      dom['quiz-hint-badge'].textContent = hintParts.join(' · ');
      dom['quiz-hint-badge'].classList.toggle('hidden', hintParts.length === 0);
      renderClozeHintPrompt(dom['quiz-prompt-text'], q, quizSession.answered);
    } else {
      const labels = getDeckSideLabels(deck);
      dom['quiz-type-badge'].textContent = '뜻 고르기 · ' + labels[q.fromSide] + ' → ' + labels[q.toSide];
      dom['quiz-hint-badge'].classList.add('hidden');
      dom['quiz-prompt-text'].textContent = q.promptText;
    }

    const optionsEl = dom['quiz-options'];
    if (isSubjective) {
      optionsEl.classList.add('hidden');
      optionsEl.innerHTML = '';
      if (dom['quiz-typed-wrap']) dom['quiz-typed-wrap'].classList.remove('hidden');
      if (dom['quiz-typed-input']) {
        const inp = dom['quiz-typed-input'];
        inp.value = quizSession.answered ? (quizSession.typedAnswer || '') : '';
        inp.disabled = quizSession.answered;
        inp.classList.remove('is-correct', 'is-wrong');
        if (quizSession.answered) {
          inp.classList.add(quizSession.lastCorrect ? 'is-correct' : 'is-wrong');
        } else {
          setTimeout(function () {
            if (dom['quiz-typed-input'] && !dom['quiz-typed-input'].disabled) {
              dom['quiz-typed-input'].focus();
            }
          }, 20);
        }
      }
      if (dom['btn-quiz-submit']) dom['btn-quiz-submit'].disabled = quizSession.answered;
      if (dom['btn-quiz-giveup']) dom['btn-quiz-giveup'].disabled = quizSession.answered;
      if (dom['quiz-footer-hint']) {
        dom['quiz-footer-hint'].textContent = canReplayTts
          ? '채점 완료 · V 발음 듣기 · Enter / Space 다음 문제 · Esc 학습 복귀'
          : '정답 입력 후 Enter 제출 · 채점 후 Enter / Space 다음 문제 · Esc 학습 복귀';
      }
    } else {
      if (dom['quiz-typed-wrap']) dom['quiz-typed-wrap'].classList.add('hidden');
      optionsEl.classList.remove('hidden');
      optionsEl.innerHTML = '';
      q.choices.forEach(function (choice, idx) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-option-btn';
        btn.disabled = quizSession.answered;

        if (quizSession.answered) {
          if (idx === q.correctIndex) {
            btn.classList.add('is-correct');
          } else if (idx === quizSession.selectedChoice) {
            btn.classList.add('is-wrong');
          } else {
            btn.classList.add('is-dimmed');
          }
        }

        const keySpan = document.createElement('span');
        keySpan.className = 'quiz-option-key';
        keySpan.textContent = String(idx + 1);

        const textSpan = document.createElement('span');
        textSpan.className = 'quiz-option-text';
        textSpan.textContent = choice.text;

        btn.appendChild(keySpan);
        btn.appendChild(textSpan);
        btn.addEventListener('click', function () {
          selectQuizOption(idx);
        });
        optionsEl.appendChild(btn);
      });
      if (dom['quiz-footer-hint']) {
        dom['quiz-footer-hint'].textContent = '숫자 키 / 키패드 1~4 선택 · ' + (canReplayTts ? 'V 발음 듣기 · ' : '') + 'Enter / Space 다음 문제 · Esc 학습 복귀';
      }
    }

    dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(quizSession);
    dom['btn-quiz-next'].classList.toggle('hidden', !quizSession.answered);
    if (!quizSession.answered) {
      dom['quiz-feedback'].classList.add('hidden');
    }

    if (autoSpeak && q.type === 'meaning' && !quizSession.answered && isQuizAutoTtsEnabled()) {
      speakQuizQuestionAudio(q, { autoAdvance: false });
    }
  }

  function finalizeQuizQuestionGrading(deck, q, isCorrect, pickedText, correctText) {
    quizSession.lastCorrect = isCorrect;

    if (quizSession.typeStats[q.type]) {
      quizSession.typeStats[q.type].total++;
      if (isCorrect) quizSession.typeStats[q.type].correct++;
    }

    let bookmarkNotice = '';
    if (isCorrect) {
      quizSession.correctCount++;
    } else {
      quizSession.wrongItems.push({
        question: q,
        pickedText: pickedText,
        correctText: correctText
      });

      // 테스트 모드에서 틀린 단어는 자동으로 북마크에 저장
      if (quizSession.mode === 'test' && Quiz) {
        const bmRes = Quiz.applyTestWrongBookmark(deck, q.cardId);
        if (bmRes.updated) {
          quizSession.autoBookmarkedCount++;
          bookmarkNotice = '★ 북마크에 자동 저장됨';
          persistState();
          const counts = Storage.getDeckCounts(deck);
          dom['count-bookmarked'].textContent = String(counts.bookmarked);
          if (dom['btn-reset-bookmarked']) dom['btn-reset-bookmarked'].disabled = counts.bookmarked === 0;
        } else if (bmRes.alreadyBookmarked) {
          bookmarkNotice = '★ 이미 북마크됨';
        }
      }
    }

    renderQuizQuestion({ autoSpeak: false });

    const feedbackEl = dom['quiz-feedback'];
    feedbackEl.className = 'quiz-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
    dom['quiz-feedback-status'].textContent = isCorrect
      ? '✓ 정답입니다!'
      : '✕ 오답입니다. (정답: ' + correctText + ')';

    if (bookmarkNotice) {
      dom['quiz-bookmark-chip'].textContent = bookmarkNotice;
      dom['quiz-bookmark-chip'].classList.remove('hidden');
    } else {
      dom['quiz-bookmark-chip'].classList.add('hidden');
    }

    const detailLines = [];
    if (q.explanation.word && q.explanation.meaning) {
      detailLines.push(q.explanation.word + ' — ' + q.explanation.meaning);
    }
    if (q.type === 'cloze' && q.explanation.translation) {
      detailLines.push('해석: ' + q.explanation.translation);
    }
    dom['quiz-feedback-detail'].textContent = detailLines.join('\n');

    if (q.type === 'cloze') {
      if (isCorrect) {
        if (isQuizAutoTtsEnabled()) {
          speakQuizQuestionAudio(q, { autoAdvance: true });
        }
      } else {
        cancelQuizAutoAdvance();
        TTS.stop();
      }
    }
  }

  function selectQuizOption(optionIdx) {
    if (!quizSession || quizSession.finished || quizSession.answered) return;
    const deck = Storage.getActiveDeck(state);
    const q = quizSession.questions[quizSession.index];
    if (!deck || !q || q.inputMode === 'subjective' || optionIdx < 0 || optionIdx >= q.choices.length) return;

    quizSession.answered = true;
    quizSession.selectedChoice = optionIdx;
    const isCorrect = optionIdx === q.correctIndex;
    finalizeQuizQuestionGrading(deck, q, isCorrect, q.choices[optionIdx].text, q.choices[q.correctIndex].text);
  }

  function submitQuizTypedAnswer(isGiveUp) {
    if (!quizSession || quizSession.finished || quizSession.answered) return;
    const deck = Storage.getActiveDeck(state);
    const q = quizSession.questions[quizSession.index];
    if (!deck || !q || q.type !== 'cloze' || q.inputMode !== 'subjective') return;

    const raw = dom['quiz-typed-input'] ? dom['quiz-typed-input'].value.trim() : '';
    if (!isGiveUp && !raw) {
      showToast('정답을 입력해 주세요.');
      if (dom['quiz-typed-input']) dom['quiz-typed-input'].focus();
      return;
    }

    const isCorrect = !isGiveUp && Boolean(Quiz && Quiz.checkSubjectiveAnswer(raw, q.answerText));
    quizSession.answered = true;
    quizSession.typedAnswer = isGiveUp ? '(모르겠음)' : raw;
    if (dom['quiz-typed-input']) dom['quiz-typed-input'].blur();
    finalizeQuizQuestionGrading(deck, q, isCorrect, quizSession.typedAnswer, q.answerText);
  }

  function advanceQuiz() {
    if (!quizSession || quizSession.finished || !quizSession.answered) return;
    cancelQuizAutoAdvance();
    TTS.stop();
    if (quizSession.index >= quizSession.questions.length - 1) {
      renderQuizResult();
      return;
    }
    quizSession.index++;
    quizSession.answered = false;
    quizSession.selectedChoice = -1;
    quizSession.typedAnswer = '';
    quizSession.lastCorrect = false;
    renderQuizQuestion({ autoSpeak: true });
  }

  function renderQuizResult() {
    if (!quizSession) return;
    cancelQuizAutoAdvance();
    TTS.stop();
    const deck = Storage.getActiveDeck(state);
    quizSession.finished = true;
    quizSession.finishedAt = Date.now();

    dom['quiz-question-card'].classList.add('hidden');
    dom['quiz-result-view'].classList.remove('hidden');

    const total = quizSession.questions.length;
    const correct = quizSession.correctCount;
    const wrong = quizSession.wrongItems.length;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const elapsedMs = Math.max(0, quizSession.finishedAt - quizSession.startedAt);

    dom['quiz-result-title'].textContent = getQuizModeLabel(quizSession.mode) + ' 결과';
    dom['quiz-res-accuracy'].textContent = accuracy + '%';
    dom['quiz-res-correct'].textContent = String(correct);
    dom['quiz-res-wrong'].textContent = String(wrong);
    dom['quiz-res-time'].textContent = formatDurationSec(elapsedMs);

    if (dom['quiz-pass-badge']) {
      if (deck && !quizSession.isOverrideCards && quizSession.filterMode === 'all' && total > 0) {
        const savedPass = Storage.recordActivityPassResult(deck, quizSession.scopeKey, quizSession.mode, {
          accuracy: accuracy,
          correct: correct,
          total: total,
          playedAt: quizSession.finishedAt
        });
        persistState();
        renderSidebar();
        const eff = Storage.getEffectivePassCriteria(state, deck);
        const passState = Storage.evaluateActivityPass(quizSession.mode, savedPass, eff.criteria);
        const ruleText = formatCriteriaRuleText(quizSession.mode, eff.criteria);
        const srcText = eff.source === 'deck' ? '개별 기준' : '기본 기준';
        dom['quiz-pass-badge'].className = 'pass-result-badge is-' + passState;
        dom['quiz-pass-badge'].textContent = (passState === 'pass' ? '🟢 통과! ' : '🔴 탈락 · ')
          + accuracy + '% (' + srcText + ': ' + ruleText + ')';
      } else {
        dom['quiz-pass-badge'].className = 'pass-result-badge hidden';
        dom['quiz-pass-badge'].textContent = '';
      }
    }

    const breakdownParts = [];
    if (quizSession.mode === 'test') {
      const ms = quizSession.typeStats.meaning;
      const cs = quizSession.typeStats.cloze;
      if (ms.total > 0) breakdownParts.push('뜻 고르기 ' + ms.correct + '/' + ms.total);
      if (cs.total > 0) breakdownParts.push('빈칸 쓰기 ' + cs.correct + '/' + cs.total);
      if (wrong > 0) {
        breakdownParts.push('틀린 ' + wrong + '개 단어가 북마크에 자동 저장되었습니다.');
      }
    }
    if (dom['quiz-res-breakdown']) {
      if (breakdownParts.length > 0) {
        dom['quiz-res-breakdown'].textContent = breakdownParts.join(' · ');
        dom['quiz-res-breakdown'].classList.remove('hidden');
      } else {
        dom['quiz-res-breakdown'].classList.add('hidden');
      }
    }

    const wrongListEl = dom['quiz-wrong-list'];
    wrongListEl.innerHTML = '';
    if (wrong > 0) {
      quizSession.wrongItems.forEach(function (item) {
        const box = document.createElement('div');
        box.className = 'quiz-wrong-item';
        const qLine = document.createElement('div');
        qLine.className = 'quiz-wrong-q';
        qLine.textContent = item.question.type === 'cloze'
          ? item.question.sentence
          : item.question.promptText;
        const aLine = document.createElement('div');
        aLine.className = 'quiz-wrong-a';
        const wSpan = document.createElement('span');
        wSpan.className = 'ans-wrong';
        wSpan.textContent = '내 답: ' + item.pickedText;
        const sep = document.createTextNode('  ·  ');
        const rSpan = document.createElement('span');
        rSpan.className = 'ans-right';
        rSpan.textContent = '정답: ' + item.correctText;
        aLine.appendChild(wSpan);
        aLine.appendChild(sep);
        aLine.appendChild(rSpan);
        box.appendChild(qLine);
        box.appendChild(aLine);
        wrongListEl.appendChild(box);
      });
      wrongListEl.classList.remove('hidden');
    } else {
      wrongListEl.classList.add('hidden');
    }

    dom['btn-quiz-retry-wrong'].classList.toggle('hidden', wrong === 0);
    dom['btn-quiz-mark-unknown'].classList.toggle('hidden', wrong === 0);
    dom['btn-quiz-study-bookmarked'].classList.toggle(
      'hidden',
      !(quizSession.mode === 'test' && wrong > 0 && deck && Storage.getDeckCounts(deck).bookmarked > 0)
    );
  }

  /* 짝 맞추기 게임 */
  function formatDateTimeShort(ts) {
    const d = new Date(Number(ts) || Date.now());
    function pad2(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
      + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function formatPerPairSec(avgMs) {
    return (Math.max(0, Number(avgMs) || 0) / 1000).toFixed(2) + '초/쌍';
  }

  function formatRankLabel(rank) {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return String(rank);
  }

  function buildCurrentMatchSetLabel(deck, usedFallbackAll) {
    if (!deck) return '';
    if (usedFallbackAll) return deck.name + ' · 전체';
    const parts = [deck.name];
    const filterMode = deck.session && deck.session.filterMode ? deck.session.filterMode : 'all';
    if (filterMode === 'unknown') parts.push('오답만');
    else if (filterMode === 'bookmarked') parts.push('북마크');
    const info = Storage.getSetInfo(deck);
    if (info && info.setSize > 0 && info.totalFiltered > 0) {
      parts.push('세트 ' + (info.setIndex + 1) + ' (' + (info.start + 1) + '–' + info.end + ')');
    } else if (filterMode === 'all') {
      parts.push('전체');
    }
    return parts.join(' · ');
  }

  function updateMatchBestAndHistoryBadge(goalPairs) {
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    if (dom['match-history-count']) {
      dom['match-history-count'].textContent = String(list.length);
    }
    if (dom['match-best-badge']) {
      const best = Storage.getGlobalBestMatchRecord(state, goalPairs);
      dom['match-best-badge'].textContent = best
        ? '🏆 최고 ' + formatDurationSec(best.timeMs) + (best.playerName ? ' · ' + best.playerName : '')
        : '🏆 최고 --';
    }
  }

  function compareMatchByTime(a, b) {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.mistakes !== b.mistakes) return a.mistakes - b.mistakes;
    return a.playedAt - b.playedAt;
  }

  function compareMatchByAvg(a, b) {
    if (a.avgMsPerPair !== b.avgMsPerPair) return a.avgMsPerPair - b.avgMsPerPair;
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    return a.playedAt - b.playedAt;
  }

  function updateMatchTimerUI() {
    if (!dom['match-timer']) return;
    dom['match-timer'].textContent = formatDurationSec(matchGame.elapsedMs + matchGame.penaltyMs);
  }

  function startMatchTimer() {
    stopMatchTimer();
    matchGame.startTime = performance.now();
    function tick(now) {
      if (!matchGame.active || matchGame.finished) {
        matchGame.rafId = null;
        return;
      }
      matchGame.elapsedMs = Math.max(0, now - matchGame.startTime);
      updateMatchTimerUI();
      matchGame.rafId = requestAnimationFrame(tick);
    }
    matchGame.rafId = requestAnimationFrame(tick);
  }

  function updateMatchTileElement(idx) {
    if (dom['match-matched-count']) {
      dom['match-matched-count'].textContent = String(matchGame.matchedCount);
    }
    const board = dom['match-board'];
    if (!board) return;
    const btn = board.children[idx];
    const tile = matchGame.tiles[idx];
    if (!btn || !tile) return;
    const inactive = Boolean(tile.matched || tile.refilling);
    btn.textContent = tile.text;
    btn.disabled = inactive;
    btn.classList.toggle('is-matched', inactive);
    btn.classList.toggle('is-selected', idx === matchGame.selectedIndex && !inactive);
    btn.classList.toggle('is-entering', Boolean(tile.entering));
    btn.classList.toggle('is-swapped', Boolean(tile.swapped));
  }

  function renderMatchBoard() {
    const board = dom['match-board'];
    board.innerHTML = '';
    if (dom['match-matched-count']) {
      dom['match-matched-count'].textContent = String(matchGame.matchedCount);
    }

    matchGame.tiles.forEach(function (tile, idx) {
      const inactive = Boolean(tile.matched || tile.refilling);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'match-tile'
        + (inactive ? ' is-matched' : '')
        + (idx === matchGame.selectedIndex && !inactive ? ' is-selected' : '')
        + (tile.entering ? ' is-entering' : '')
        + (tile.swapped ? ' is-swapped' : '');
      btn.disabled = inactive;
      btn.textContent = tile.text;
      btn.setAttribute('data-tile-index', String(idx));
      btn.addEventListener('click', function () {
        handleMatchTileClick(idx);
      });
      board.appendChild(btn);
    });
  }

  function dealNextMatchBoard(deck) {
    const result = Quiz.buildMatchTiles(deck, matchGame.poolCards, {
      boardPairs: 10,
      fromSide: matchGame.fromSide,
      toSide: matchGame.toSide,
      queue: matchGame.cardQueue
    });
    matchGame.tiles = result.tiles.map(function (t) {
      return Object.assign({}, t, { matched: false, refilling: false, entering: false, swapped: false });
    });
    matchGame.refillState = Quiz.createMatchRefillState(matchGame.cardQueue);
    matchGame.boardPairs = result.boardPairs;
    matchGame.pairs = result.boardPairs;
    matchGame.selectedIndex = -1;
  }

  function getMatchReplayTarget() {
    if (!matchGame.finished && matchGame.selectedIndex >= 0) {
      const selTile = matchGame.tiles[matchGame.selectedIndex];
      if (selTile && !selTile.matched && !selTile.refilling && String(selTile.text || '').trim()) {
        const sideIdx = selTile.sideRole === 'a' ? matchGame.fromSide : matchGame.toSide;
        return {
          text: String(selTile.text).trim(),
          lang: resolveTtsLangForSide(sideIdx)
        };
      }
    }
    if (matchGame.lastSpokenText) {
      return {
        text: matchGame.lastSpokenText,
        lang: matchGame.lastSpokenLang || 'auto'
      };
    }
    return null;
  }

  function syncMatchTtsUI() {
    const supported = Boolean(TTS && TTS.isSupported());
    if (dom['btn-match-auto-tts']) dom['btn-match-auto-tts'].classList.toggle('hidden', !supported);
    if (dom['btn-match-tts']) dom['btn-match-tts'].classList.toggle('hidden', !supported);
    if (!supported) return;

    const enabled = isQuizAutoTtsEnabled();
    if (dom['btn-match-auto-tts']) {
      dom['btn-match-auto-tts'].classList.toggle('active', enabled);
      dom['btn-match-auto-tts'].setAttribute('aria-pressed', String(enabled));
    }
    if (dom['icon-match-auto-tts']) dom['icon-match-auto-tts'].textContent = enabled ? '🔊' : '🔇';
    if (dom['label-match-auto-tts']) dom['label-match-auto-tts'].textContent = enabled ? '자동 발음' : '자동 발음 꺼짐';

    if (dom['btn-match-tts']) {
      const target = getMatchReplayTarget();
      dom['btn-match-tts'].disabled = !target;
      let label;
      if (target) {
        const preview = target.text.length > 30 ? target.text.slice(0, 30) + '…' : target.text;
        label = '발음 다시 듣기: ' + preview + ' (V)';
      } else {
        label = '짝을 맞추거나 카드를 선택하면 발음을 다시 들을 수 있습니다 (V)';
      }
      dom['btn-match-tts'].title = label;
      dom['btn-match-tts'].setAttribute('aria-label', label);
    }
  }

  function speakMatchAudio(text, lang) {
    if (!TTS || !TTS.isSupported()) return false;
    const content = String(text || '').trim();
    if (!content) return false;
    return TTS.speak(content, {
      lang: lang || 'auto',
      rate: state.settings.ttsRate,
      onStart: function () {
        if (dom['btn-match-tts']) dom['btn-match-tts'].classList.add('speaking');
      },
      onEnd: function () {
        if (dom['btn-match-tts']) dom['btn-match-tts'].classList.remove('speaking');
      }
    });
  }

  function startMatchMode() {
    if (!Quiz) return;
    const deck = Storage.getActiveDeck(state);
    if (!deck || deck.cards.length < 2) {
      showToast('짝 맞추기를 하려면 최소 2장의 카드가 필요합니다.');
      return;
    }

    cancelQuizAutoAdvance();
    TTS.stop();
    stopMatchTimer();
    matchGame.generation++;
    quizSession = null;

    const quizCfg = Storage.sanitizeQuizSettings(state.settings.quiz);
    const sideCount = getDeckSideCount(deck);
    const fromSide = Math.max(0, Math.min(sideCount - 1, Number(dom['match-from-side'].options.length ? dom['match-from-side'].value : quizCfg.meaningFromSide)));
    let toSide = Math.max(0, Math.min(sideCount - 1, Number(dom['match-to-side'].options.length ? dom['match-to-side'].value : quizCfg.meaningToSide)));
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    populateSideDropdown(dom['match-from-side'], deck, fromSide);
    populateSideDropdown(dom['match-to-side'], deck, toSide);

    const rawPool = getStudyFilterPoolCards(deck);
    const candidatePool = rawPool.length >= 2 ? rawPool : deck.cards;
    const eligible = candidatePool.filter(function (c) {
      const sides = getCardSides(deck, c);
      return sides[fromSide].trim() !== '' && sides[toSide].trim() !== '';
    });
    if (eligible.length < 2) {
      showToast('선택한 면에 내용이 있는 카드가 2장 이상 필요합니다.');
      return;
    }

    if (dom['match-goal-select']) {
      const allOpt = dom['match-goal-select'].querySelector('option[value="0"]');
      if (allOpt) allOpt.textContent = '전체 (' + eligible.length + '쌍)';
      dom['match-goal-select'].value = String(quizCfg.matchGoalPairs);
    }

    const usedFallbackAll = rawPool.length < 2;
    const goalPairs = quizCfg.matchGoalPairs === 0 ? eligible.length : quizCfg.matchGoalPairs;

    matchGame.active = true;
    matchGame.poolCards = eligible;
    matchGame.cardQueue = Storage.shuffleArray(eligible);
    matchGame.goalPairs = goalPairs;
    matchGame.matchedCount = 0;
    matchGame.locked = false;
    matchGame.mistakes = 0;
    matchGame.penaltyMs = 0;
    matchGame.elapsedMs = 0;
    matchGame.finished = false;
    matchGame.fromSide = fromSide;
    matchGame.toSide = toSide;
    matchGame.setLabel = buildCurrentMatchSetLabel(deck, usedFallbackAll);
    matchGame.pendingRecord = null;
    matchGame.lastSpokenText = '';
    matchGame.lastSpokenLang = 'auto';
    matchGame.scopeKey = usedFallbackAll ? 'all' : Storage.getCurrentScopeKey(deck, deck.session.filterMode);
    matchGame.filterMode = usedFallbackAll ? 'all' : deck.session.filterMode;

    dealNextMatchBoard(deck);

    updateMatchBestAndHistoryBadge(goalPairs);
    syncMatchTtsUI();
    dom['match-penalty-pop'].classList.add('hidden');
    dom['match-result-view'].classList.add('hidden');
    dom['match-board'].classList.remove('hidden');

    activeActivity = 'match';
    renderStudyView(deck);
    renderMatchBoard();
    startMatchTimer();
  }

  function handleMatchTileClick(idx) {
    if (!matchGame.active || matchGame.finished || matchGame.locked) return;
    const tile = matchGame.tiles[idx];
    if (!tile || tile.matched || tile.refilling) return;

    if (matchGame.selectedIndex === idx) {
      matchGame.selectedIndex = -1;
      updateMatchTileElement(idx);
      syncMatchTtsUI();
      return;
    }

    if (matchGame.selectedIndex === -1) {
      matchGame.selectedIndex = idx;
      updateMatchTileElement(idx);
      syncMatchTtsUI();
      return;
    }

    const firstIdx = matchGame.selectedIndex;
    const firstTile = matchGame.tiles[firstIdx];
    if (!firstTile || firstTile.matched || firstTile.refilling) {
      matchGame.selectedIndex = idx;
      updateMatchTileElement(idx);
      syncMatchTtsUI();
      return;
    }

    if (firstTile.cardId === tile.cardId && firstTile.sideRole !== tile.sideRole) {
      const matchedCardId = firstTile.cardId;
      const aTile = firstTile.sideRole === 'a' ? firstTile : tile;
      matchGame.lastSpokenText = String(aTile.text || '').trim();
      matchGame.lastSpokenLang = resolveTtsLangForSide(matchGame.fromSide);
      matchGame.selectedIndex = -1;
      matchGame.matchedCount++;
      syncMatchTtsUI();
      if (isQuizAutoTtsEnabled() && matchGame.lastSpokenText) {
        speakMatchAudio(matchGame.lastSpokenText, matchGame.lastSpokenLang);
      }

      if (matchGame.matchedCount >= matchGame.goalPairs) {
        firstTile.matched = true;
        tile.matched = true;
        updateMatchTileElement(firstIdx);
        updateMatchTileElement(idx);
        finishMatchGame();
        return;
      }

      // 맞춰진 2칸만 잠깐 비활성화하고 180ms 시점의 보드 기준으로 짝 없는 카드 0장(1칸 맞교환) 비짝 보충 수행
      firstTile.refilling = true;
      firstTile.entering = false;
      firstTile.swapped = false;
      tile.refilling = true;
      tile.entering = false;
      tile.swapped = false;
      updateMatchTileElement(firstIdx);
      updateMatchTileElement(idx);

      const gen = matchGame.generation;
      const refillTid = setTimeout(function () {
        removeMatchRefillTimer(refillTid);
        if (!matchGame.active || matchGame.finished || gen !== matchGame.generation) return;

        const excludedIndices = new Set(matchGame.mismatchIndices);
        if (matchGame.selectedIndex >= 0) excludedIndices.add(matchGame.selectedIndex);

        const deck = Storage.getActiveDeck(state);
        const refill = deck && matchGame.refillState
          ? Quiz.drawMatchRefillTiles(deck, matchGame.poolCards, matchGame.refillState, {
            fromSide: matchGame.fromSide,
            toSide: matchGame.toSide,
            tiles: matchGame.tiles,
            slot1: firstIdx,
            slot2: idx,
            justMatchedCardId: matchedCardId,
            excludedIndices: excludedIndices
          })
          : null;
        if (!refill) return;

        matchGame.tiles[firstIdx] = Object.assign({}, refill.slot1Tile, {
          matched: false,
          refilling: false,
          entering: true,
          swapped: false
        });
        matchGame.tiles[idx] = Object.assign({}, refill.slot2Tile, {
          matched: false,
          refilling: false,
          entering: true,
          swapped: false
        });
        updateMatchTileElement(firstIdx);
        updateMatchTileElement(idx);

        const swapIdx = refill.swapIndex;
        if (swapIdx >= 0 && refill.swapTile) {
          matchGame.tiles[swapIdx] = Object.assign({}, refill.swapTile, {
            matched: false,
            refilling: false,
            entering: false,
            swapped: true
          });
          updateMatchTileElement(swapIdx);
        }

        const enterTid = setTimeout(function () {
          removeMatchRefillTimer(enterTid);
          if (!matchGame.active || matchGame.finished || gen !== matchGame.generation) return;
          if (matchGame.tiles[firstIdx] && matchGame.tiles[firstIdx].tileId === refill.slot1Tile.tileId) {
            matchGame.tiles[firstIdx].entering = false;
            updateMatchTileElement(firstIdx);
          }
          if (matchGame.tiles[idx] && matchGame.tiles[idx].tileId === refill.slot2Tile.tileId) {
            matchGame.tiles[idx].entering = false;
            updateMatchTileElement(idx);
          }
          if (swapIdx >= 0 && refill.swapTile && matchGame.tiles[swapIdx] && matchGame.tiles[swapIdx].tileId === refill.swapTile.tileId) {
            matchGame.tiles[swapIdx].swapped = false;
            updateMatchTileElement(swapIdx);
          }
        }, 240);
        matchGame.refillTimers.push(enterTid);
      }, 180);
      matchGame.refillTimers.push(refillTid);
      return;
    }

    // 오답 매칭: +1.0초 페널티 + 흔들림 애니메이션
    matchGame.mistakes++;
    matchGame.penaltyMs += 1000;
    matchGame.locked = true;
    updateMatchTimerUI();

    const pop = dom['match-penalty-pop'];
    pop.classList.remove('hidden');
    if (matchGame.penaltyTimer) clearTimeout(matchGame.penaltyTimer);
    matchGame.penaltyTimer = setTimeout(function () {
      pop.classList.add('hidden');
    }, 850);

    const tileEls = dom['match-board'].querySelectorAll('.match-tile');
    if (tileEls[firstIdx]) tileEls[firstIdx].classList.add('is-mismatch');
    if (tileEls[idx]) tileEls[idx].classList.add('is-mismatch');

    const gen = matchGame.generation;
    matchGame.mismatchIndices = [firstIdx, idx];
    if (matchGame.mismatchTimer) clearTimeout(matchGame.mismatchTimer);
    matchGame.mismatchTimer = setTimeout(function () {
      matchGame.mismatchTimer = null;
      if (!matchGame.active || matchGame.finished || gen !== matchGame.generation) return;
      if (tileEls[firstIdx]) tileEls[firstIdx].classList.remove('is-mismatch');
      if (tileEls[idx]) tileEls[idx].classList.remove('is-mismatch');
      matchGame.mismatchIndices = [];
      matchGame.selectedIndex = -1;
      matchGame.locked = false;
      updateMatchTileElement(firstIdx);
      updateMatchTileElement(idx);
      syncMatchTtsUI();
    }, 380);
  }

  function renderMatchResultLeaderboard(pairs, highlightId) {
    const histEl = dom['match-history-list'];
    const titleEl = dom['match-result-history-title'];
    if (!histEl) return;

    const all = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const samePairs = all
      .filter(function (r) { return r && r.pairs === pairs; })
      .sort(compareMatchByTime);

    let sorted;
    let useAvgLabel = false;
    if (samePairs.length > 0) {
      sorted = samePairs;
      if (titleEl) titleEl.textContent = '전체 세트 ' + pairs + '쌍 비교 순위 (총 ' + samePairs.length + '건)';
    } else {
      sorted = all.slice().sort(compareMatchByAvg);
      useAvgLabel = true;
      if (titleEl) titleEl.textContent = sorted.length > 0
        ? '전체 세트 비교 순위 (쌍당 속도 기준)'
        : '전체 세트 비교 순위 (아직 저장된 기록 없음)';
    }

    histEl.innerHTML = '';
    if (sorted.length === 0) {
      histEl.classList.add('hidden');
      return;
    }

    const displayItems = [];
    for (let i = 0; i < Math.min(5, sorted.length); i++) {
      displayItems.push({ entry: sorted[i], rank: i + 1 });
    }
    if (highlightId) {
      const idx = sorted.findIndex(function (r) { return r.id === highlightId; });
      if (idx >= 5) {
        displayItems.push({ entry: sorted[idx], rank: idx + 1 });
      }
    }

    displayItems.forEach(function (item) {
      const h = item.entry;
      const row = document.createElement('div');
      row.className = 'match-history-row' + (highlightId && h.id === highlightId ? ' is-current-record' : '');

      const rankEl = document.createElement('span');
      rankEl.className = 'match-history-row-rank';
      rankEl.textContent = formatRankLabel(item.rank);

      const playerEl = document.createElement('span');
      playerEl.className = 'match-history-row-player';
      playerEl.textContent = h.playerName;
      playerEl.title = h.playerName;

      const setEl = document.createElement('span');
      setEl.className = 'match-history-row-set';
      setEl.textContent = useAvgLabel ? (h.setLabel + ' (' + h.pairs + '쌍)') : h.setLabel;
      setEl.title = setEl.textContent;

      const dateEl = document.createElement('span');
      dateEl.className = 'match-history-row-date';
      dateEl.textContent = formatDateTimeShort(h.playedAt);

      const timeEl = document.createElement('span');
      timeEl.className = 'match-history-row-time';
      timeEl.textContent = formatDurationSec(h.timeMs);

      const avgEl = document.createElement('span');
      avgEl.className = 'match-history-row-avg';
      avgEl.textContent = formatPerPairSec(h.avgMsPerPair);

      row.appendChild(rankEl);
      row.appendChild(playerEl);
      row.appendChild(setEl);
      row.appendChild(dateEl);
      row.appendChild(timeEl);
      row.appendChild(avgEl);
      histEl.appendChild(row);
    });
    histEl.classList.remove('hidden');
  }

  function savePendingMatchRecord() {
    if (!matchGame.pendingRecord || !matchGame.pendingRecord.qualifiesTop5 || matchGame.pendingRecord.saved) return;
    const input = dom['match-record-player-name'];
    const name = input ? input.value.trim() : '';
    if (!name) {
      showToast('사용자 이름을 입력해 주세요.');
      if (input) input.focus();
      return;
    }

    const res = Storage.addMatchHistoryRecord(state, Object.assign({}, matchGame.pendingRecord, {
      playerName: name
    }));
    if (!res) return;

    persistState();
    matchGame.pendingRecord.saved = true;
    matchGame.pendingRecord.savedEntryId = res.entry.id;

    if (dom['match-record-form']) dom['match-record-form'].classList.add('hidden');
    if (dom['match-record-saved-banner']) {
      dom['match-record-saved-banner'].textContent =
        '✓ ' + res.entry.playerName + ' 님의 기록 저장 완료 ('
        + res.entry.pairs + '쌍 전체 ' + res.rankForPairs + '위 / ' + res.totalForPairs + '건 · '
        + res.entry.setLabel + ' · ' + formatDateTimeShort(res.entry.playedAt) + ')';
      dom['match-record-saved-banner'].classList.remove('hidden');
    }

    updateMatchBestAndHistoryBadge(res.entry.pairs);
    renderMatchResultLeaderboard(res.entry.pairs, res.entry.id);
    if (dom['btn-match-play-again']) dom['btn-match-play-again'].focus();
  }

  function populateMatchHistoryPairsFilter(selectedValue) {
    const sel = dom['match-history-filter-pairs'];
    if (!sel) return;
    const base = [5, 10, 15, 20, 30];
    const set = new Set(base);
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    list.forEach(function (r) {
      if (r && r.pairs > 0) set.add(r.pairs);
    });
    const sorted = Array.from(set).sort(function (a, b) { return a - b; });
    sel.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = '전체 쌍 (세트·쌍수 무관)';
    sel.appendChild(allOpt);

    sorted.forEach(function (p) {
      const opt = document.createElement('option');
      opt.value = String(p);
      opt.textContent = p + '쌍';
      sel.appendChild(opt);
    });

    sel.value = selectedValue != null && sel.querySelector('option[value="' + selectedValue + '"]')
      ? String(selectedValue)
      : 'all';
  }

  function renderMatchHistoryModal() {
    const summaryEl = dom['match-history-summary'];
    const wrapEl = dom['match-history-table-wrap'];
    const clearBtn = dom['btn-match-history-clear'];
    if (!wrapEl) return;

    const all = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const pairsVal = dom['match-history-filter-pairs'] ? dom['match-history-filter-pairs'].value : 'all';
    const sortVal = dom['match-history-sort'] ? dom['match-history-sort'].value : 'avg-asc';
    const query = dom['match-history-search'] ? dom['match-history-search'].value.trim().toLowerCase() : '';

    let filtered = all.filter(function (r) {
      if (!r) return false;
      if (pairsVal !== 'all' && r.pairs !== Number(pairsVal)) return false;
      if (query) {
        const hay = (r.playerName + ' ' + r.setLabel + ' ' + r.deckName).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    if (sortVal === 'time-asc') filtered = filtered.slice().sort(compareMatchByTime);
    else if (sortVal === 'recent') filtered = filtered.slice().sort(function (a, b) { return b.playedAt - a.playedAt; });
    else filtered = filtered.slice().sort(compareMatchByAvg);

    if (clearBtn) clearBtn.disabled = all.length === 0;

    if (summaryEl) {
      summaryEl.innerHTML = '';
      const bestTime = filtered.length > 0 ? filtered.slice().sort(compareMatchByTime)[0] : null;
      const bestAvg = filtered.length > 0 ? filtered.slice().sort(compareMatchByAvg)[0] : null;
      const cards = [
        {
          label: '표시 기록 수',
          value: filtered.length + '건',
          sub: '전체 누적 ' + all.length + '건'
        },
        {
          label: '최고 시간 기록',
          value: bestTime ? formatDurationSec(bestTime.timeMs) : '--',
          sub: bestTime ? (bestTime.playerName + ' · ' + bestTime.pairs + '쌍 · ' + bestTime.setLabel) : '기록 없음'
        },
        {
          label: '최고 쌍당 속도',
          value: bestAvg ? formatPerPairSec(bestAvg.avgMsPerPair) : '--',
          sub: bestAvg ? (bestAvg.playerName + ' · ' + bestAvg.setLabel) : '기록 없음'
        }
      ];
      cards.forEach(function (c) {
        const box = document.createElement('div');
        box.className = 'match-summary-card';
        const l = document.createElement('span');
        l.className = 'match-summary-label';
        l.textContent = c.label;
        const v = document.createElement('span');
        v.className = 'match-summary-value tabular-nums';
        v.textContent = c.value;
        const s = document.createElement('span');
        s.className = 'match-summary-sub';
        s.textContent = c.sub;
        s.title = c.sub;
        box.appendChild(l);
        box.appendChild(v);
        box.appendChild(s);
        summaryEl.appendChild(box);
      });
    }

    wrapEl.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'match-history-empty';
      empty.textContent = all.length === 0
        ? '아직 저장된 Record History가 없습니다. 짝 맞추기에서 상위 5위 안에 들면 이름을 입력해 기록을 남길 수 있습니다.'
        : '검색·필터 조건에 맞는 기록이 없습니다.';
      wrapEl.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'match-history-table';
    const thead = document.createElement('thead');
    const hRow = document.createElement('tr');
    ['순위', '이름', '기록', '쌍당 속도', '쌍', '세트명', '일시', ''].forEach(function (txt) {
      const th = document.createElement('th');
      th.textContent = txt;
      hRow.appendChild(th);
    });
    thead.appendChild(hRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    filtered.forEach(function (r, idx) {
      const tr = document.createElement('tr');

      const tdRank = document.createElement('td');
      const rankSpan = document.createElement('span');
      rankSpan.className = 'match-rank-medal';
      rankSpan.textContent = sortVal === 'recent' ? String(idx + 1) : formatRankLabel(idx + 1);
      tdRank.appendChild(rankSpan);

      const tdName = document.createElement('td');
      tdName.textContent = r.playerName;
      tdName.style.fontWeight = '700';

      const tdTime = document.createElement('td');
      tdTime.className = 'cell-time';
      tdTime.textContent = formatDurationSec(r.timeMs);

      const tdAvg = document.createElement('td');
      tdAvg.textContent = formatPerPairSec(r.avgMsPerPair);

      const tdPairs = document.createElement('td');
      tdPairs.textContent = r.pairs + '쌍';

      const tdSet = document.createElement('td');
      tdSet.className = 'cell-set';
      tdSet.textContent = r.setLabel;
      tdSet.title = r.setLabel;

      const tdDate = document.createElement('td');
      tdDate.className = 'cell-date';
      tdDate.textContent = formatDateTimeShort(r.playedAt);

      const tdDel = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'match-history-del-btn';
      delBtn.textContent = '✕';
      delBtn.title = '이 기록 삭제';
      delBtn.setAttribute('aria-label', r.playerName + ' 기록 삭제');
      delBtn.addEventListener('click', function () {
        Storage.deleteMatchHistoryRecord(state, r.id);
        persistState();
        populateMatchHistoryPairsFilter(dom['match-history-filter-pairs'] ? dom['match-history-filter-pairs'].value : 'all');
        renderMatchHistoryModal();
        updateMatchBestAndHistoryBadge(matchGame.goalPairs);
        if (matchGame.finished) {
          const curId = matchGame.pendingRecord && matchGame.pendingRecord.saved ? matchGame.pendingRecord.savedEntryId : null;
          renderMatchResultLeaderboard(matchGame.goalPairs, curId);
        }
        showToast('기록을 삭제했습니다.');
      });
      tdDel.appendChild(delBtn);

      tr.appendChild(tdRank);
      tr.appendChild(tdName);
      tr.appendChild(tdTime);
      tr.appendChild(tdAvg);
      tr.appendChild(tdPairs);
      tr.appendChild(tdSet);
      tr.appendChild(tdDate);
      tr.appendChild(tdDel);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrapEl.appendChild(table);
  }

  function populateMatchHofPairsFilter(selectedValue) {
    const sel = dom['match-hof-pairs-filter'];
    if (!sel) return;
    const base = [5, 10, 15, 20, 30];
    const set = new Set(base);
    const list = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    list.forEach(function (r) {
      if (r && r.pairs > 0) set.add(r.pairs);
    });
    const sorted = Array.from(set).sort(function (a, b) { return a - b; });
    sel.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = '전체 쌍 (쌍당 속도)';
    sel.appendChild(allOpt);

    sorted.forEach(function (p) {
      const opt = document.createElement('option');
      opt.value = String(p);
      opt.textContent = p + '쌍';
      sel.appendChild(opt);
    });

    sel.value = selectedValue != null && sel.querySelector('option[value="' + selectedValue + '"]')
      ? String(selectedValue)
      : 'all';
  }

  function renderMatchHofModal() {
    const listEl = dom['match-hof-list'];
    const summaryEl = dom['match-hof-summary'];
    const pairsEl = dom['match-hof-pairs-filter'];
    const scopeEl = dom['match-hof-scope-filter'];
    if (!listEl) return;

    const all = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const activeDeck = Storage.getActiveDeck(state);
    if (scopeEl) {
      const deckOpt = scopeEl.querySelector('option[value="deck"]');
      if (deckOpt) deckOpt.disabled = !activeDeck;
      if (scopeEl.value === 'deck' && !activeDeck) {
        scopeEl.value = 'all';
      }
    }
    const scope = scopeEl ? scopeEl.value : 'all';
    const filterDeckId = scope === 'deck' && activeDeck ? activeDeck.id : '';
    const pairsVal = pairsEl ? pairsEl.value : 'all';
    const filterPairs = pairsVal !== 'all' ? Number(pairsVal) : 0;

    const totalFilteredCount = all.filter(function (r) {
      if (!r) return false;
      if (filterDeckId && r.deckId !== filterDeckId) return false;
      if (filterPairs > 0 && r.pairs !== filterPairs) return false;
      return true;
    }).length;
    const top5 = Storage.getTopMatchRecords(state, 5, {
      pairs: filterPairs,
      deckId: filterDeckId
    });

    if (summaryEl) {
      const scopeLabel = filterDeckId && activeDeck ? ('"' + activeDeck.name + '" ') : '전체 통합 ';
      summaryEl.textContent = filterPairs > 0
        ? scopeLabel + filterPairs + '쌍 · 총 ' + totalFilteredCount + '건 중 상위 5위 (빠른 시간순)'
        : scopeLabel + '총 ' + totalFilteredCount + '건 중 상위 5위 (쌍당 속도순)';
    }

    listEl.innerHTML = '';
    if (top5.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'match-hof-empty';
      empty.textContent = all.length === 0
        ? '아직 저장된 짝 맞추기 기록이 없습니다. 짝 맞추기에서 상위 5위 안에 들면 이름을 입력해 기록을 남길 수 있습니다.'
        : '선택한 조건에 맞는 짝 맞추기 기록이 없습니다.';
      listEl.appendChild(empty);
      return;
    }

    const currentSavedId = matchGame.pendingRecord && matchGame.pendingRecord.saved
      ? matchGame.pendingRecord.savedEntryId
      : null;

    top5.forEach(function (r, idx) {
      const rank = idx + 1;
      const row = document.createElement('div');
      row.className = 'match-hof-row'
        + (rank <= 3 ? ' is-rank-' + rank : '')
        + (currentSavedId && r.id === currentSavedId ? ' is-current-record' : '');

      const rankEl = document.createElement('div');
      rankEl.className = 'match-hof-rank tabular-nums';
      rankEl.textContent = rank <= 3 ? formatRankLabel(rank) : (rank + '위');

      const mainEl = document.createElement('div');
      mainEl.className = 'match-hof-main';
      const playerEl = document.createElement('div');
      playerEl.className = 'match-hof-player';
      playerEl.textContent = r.playerName;
      playerEl.title = r.playerName;
      const metaEl = document.createElement('div');
      metaEl.className = 'match-hof-meta tabular-nums';
      metaEl.textContent = r.setLabel + ' · ' + formatDateTimeShort(r.playedAt);
      metaEl.title = metaEl.textContent;
      mainEl.appendChild(playerEl);
      mainEl.appendChild(metaEl);

      const metricsEl = document.createElement('div');
      metricsEl.className = 'match-hof-metrics tabular-nums';
      const primaryEl = document.createElement('div');
      primaryEl.className = 'match-hof-primary';
      primaryEl.textContent = filterPairs > 0
        ? formatDurationSec(r.timeMs)
        : formatPerPairSec(r.avgMsPerPair);
      const subEl = document.createElement('div');
      subEl.className = 'match-hof-submetric';
      const mistakesPart = r.mistakes > 0 ? (' · 실수 ' + r.mistakes + '회') : '';
      subEl.textContent = filterPairs > 0
        ? r.pairs + '쌍 · ' + formatPerPairSec(r.avgMsPerPair) + mistakesPart
        : formatDurationSec(r.timeMs) + ' · ' + r.pairs + '쌍' + mistakesPart;
      metricsEl.appendChild(primaryEl);
      metricsEl.appendChild(subEl);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'match-hof-del-btn';
      delBtn.title = '기록 삭제';
      delBtn.setAttribute('aria-label', r.playerName + ' 짝 맞추기 기록 삭제');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', function () {
        if (Storage.deleteMatchHistoryRecord(state, r.id)) {
          persistState();
          populateMatchHofPairsFilter(pairsVal);
          renderMatchHofModal();
          updateMatchBestAndHistoryBadge(matchGame.goalPairs);
          if (matchGame.finished) {
            const curId = matchGame.pendingRecord && matchGame.pendingRecord.saved ? matchGame.pendingRecord.savedEntryId : null;
            renderMatchResultLeaderboard(matchGame.goalPairs, curId);
          }
          showToast('기록을 삭제했습니다.');
        }
      });

      row.appendChild(rankEl);
      row.appendChild(mainEl);
      row.appendChild(metricsEl);
      row.appendChild(delBtn);
      listEl.appendChild(row);
    });
  }

  function openMatchHofModal() {
    if (dom['match-hof-scope-filter']) {
      dom['match-hof-scope-filter'].value = 'all';
    }
    const all = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const targetNum = matchGame.active ? Number(matchGame.goalPairs) : 0;
    const hasMatch = Number.isFinite(targetNum) && targetNum > 0 && all.some(function (r) { return r && r.pairs === targetNum; });
    const initialPairs = hasMatch ? String(targetNum) : 'all';
    populateMatchHofPairsFilter(initialPairs);
    renderMatchHofModal();
    openModal('match-hof-modal');
  }

  function openMatchHistoryModal(initialPairsFilter) {
    const all = Array.isArray(state && state.matchHistory) ? state.matchHistory : [];
    const targetNum = Number(initialPairsFilter);
    const hasMatch = Number.isFinite(targetNum) && targetNum > 0 && all.some(function (r) { return r && r.pairs === targetNum; });
    const selectedPairs = hasMatch ? String(targetNum) : 'all';
    populateMatchHistoryPairsFilter(selectedPairs);
    if (dom['match-history-sort']) {
      dom['match-history-sort'].value = hasMatch ? 'time-asc' : 'avg-asc';
    }
    if (dom['match-history-search']) {
      dom['match-history-search'].value = '';
    }
    renderMatchHistoryModal();
    openModal('match-history-modal');
  }

  function finishMatchGame() {
    matchGame.finished = true;
    stopMatchTimer();
    const deck = Storage.getActiveDeck(state);
    const totalMs = Math.round(matchGame.elapsedMs + matchGame.penaltyMs);
    const playedAt = Date.now();
    const pairs = Math.max(1, matchGame.goalPairs);
    const avgMsPerPair = Math.round(totalMs / pairs);
    updateMatchTimerUI();

    if (deck) {
      Storage.recordMatchResult(deck, totalMs, pairs, matchGame.mistakes);
      if (matchGame.filterMode === 'all') {
        const savedMatchPass = Storage.recordActivityPassResult(deck, matchGame.scopeKey || 'all', 'match', {
          timeMs: totalMs,
          pairs: pairs,
          avgMsPerPair: avgMsPerPair,
          mistakes: matchGame.mistakes,
          playedAt: playedAt
        });
        if (dom['match-pass-badge']) {
          const eff = Storage.getEffectivePassCriteria(state, deck);
          const passState = Storage.evaluateActivityPass('match', savedMatchPass, eff.criteria);
          const ruleText = formatCriteriaRuleText('match', eff.criteria);
          const srcText = eff.source === 'deck' ? '개별 기준' : '기본 기준';
          dom['match-pass-badge'].className = 'pass-result-badge is-' + passState;
          dom['match-pass-badge'].textContent = (passState === 'pass' ? '🟢 통과! ' : '🔴 탈락 · ')
            + formatDurationSec(totalMs) + ' (' + formatPerPairSec(avgMsPerPair) + ' · ' + srcText + ': ' + ruleText + ')';
        }
      } else if (dom['match-pass-badge']) {
        dom['match-pass-badge'].className = 'pass-result-badge hidden';
        dom['match-pass-badge'].textContent = '';
      }
      persistState();
      renderSidebar();
    } else if (dom['match-pass-badge']) {
      dom['match-pass-badge'].className = 'pass-result-badge hidden';
      dom['match-pass-badge'].textContent = '';
    }

    const rankEval = Storage.evaluateMatchRank(state, pairs, totalMs, matchGame.mistakes, playedAt);
    const setLabel = matchGame.setLabel || (deck ? deck.name + ' · 전체' : '세트 미지정');
    matchGame.pendingRecord = {
      deckId: deck ? deck.id : '',
      deckName: deck ? deck.name : '',
      setLabel: setLabel,
      pairs: pairs,
      timeMs: totalMs,
      avgMsPerPair: avgMsPerPair,
      mistakes: matchGame.mistakes,
      penaltyMs: matchGame.penaltyMs,
      playedAt: playedAt,
      qualifiesTop5: rankEval.isTop5,
      saved: false,
      savedEntryId: null
    };

    dom['match-board'].classList.add('hidden');
    dom['match-result-view'].classList.remove('hidden');
    dom['match-result-time'].textContent = formatDurationSec(totalMs);

    const badge = dom['match-result-record-badge'];
    if (!rankEval.prevBest) {
      badge.textContent = '🏆 ' + pairs + '쌍 전체 첫 기록 (1위)! 이름을 입력해 Record History에 등록하세요';
      badge.classList.remove('hidden');
    } else if (totalMs < rankEval.prevBest.timeMs) {
      badge.textContent = '🏆 전체 1위 신기록! ' + formatDurationSec(rankEval.prevBest.timeMs - totalMs)
        + ' 단축 (이전 최고: ' + rankEval.prevBest.playerName + ' · ' + formatDurationSec(rankEval.prevBest.timeMs) + ')';
      badge.classList.remove('hidden');
    } else if (rankEval.isTop5) {
      badge.textContent = '🎉 ' + pairs + '쌍 전체 ' + rankEval.rank + '위 (상위 5위 진입)! 이름을 입력해 Record History에 등록하세요';
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '현재 ' + pairs + '쌍 전체 ' + rankEval.rank + '위 · 상위 5위 진입까지 '
        + formatDurationSec(Math.max(0, totalMs - rankEval.fifthBest.timeMs))
        + ' 단축 필요 (5위: ' + formatDurationSec(rankEval.fifthBest.timeMs) + ')';
      badge.classList.remove('hidden');
    }

    dom['match-result-meta'].textContent =
      pairs + '쌍 완료 · 쌍당 ' + formatPerPairSec(avgMsPerPair) + ' · 실수 ' + matchGame.mistakes + '회'
      + (matchGame.penaltyMs > 0 ? ' (페널티 +' + formatDurationSec(matchGame.penaltyMs) + ')' : '');

    if (dom['match-record-save-box']) {
      dom['match-record-save-box'].classList.toggle('hidden', !rankEval.isTop5);
    }

    if (rankEval.isTop5) {
      if (dom['match-record-auto-meta']) {
        dom['match-record-auto-meta'].textContent =
          '상위 ' + rankEval.rank + '위 달성 · 세트명: ' + setLabel + ' · 일시: ' + formatDateTimeShort(playedAt) + ' (자동 기록)';
      }
      if (dom['match-record-form']) dom['match-record-form'].classList.remove('hidden');
      if (dom['match-record-saved-banner']) dom['match-record-saved-banner'].classList.add('hidden');
      if (dom['match-record-player-name']) {
        const lastPlayer = state && state.settings && state.settings.quiz ? (state.settings.quiz.lastPlayerName || '') : '';
        dom['match-record-player-name'].value = lastPlayer;
        setTimeout(function () {
          if (dom['match-record-player-name'] && matchGame.finished && matchGame.pendingRecord && matchGame.pendingRecord.qualifiesTop5 && !matchGame.pendingRecord.saved) {
            dom['match-record-player-name'].focus();
            dom['match-record-player-name'].select();
          }
        }, 0);
      }
    }

    updateMatchBestAndHistoryBadge(pairs);
    syncMatchTtsUI();
    renderMatchResultLeaderboard(pairs, null);
  }

  /* =========================================================
     가져오기 (엑셀 붙여넣기 & TXT 업로드/다운로드)
     ========================================================= */
  function getActiveImportSchema() {
    const isNew = dom['import-mode-select'].value === 'new-deck';
    if (isNew) {
      importSchemaDraft = importSchemaDraft || createSchemaDraftFromPreset('standard');
      return importSchemaDraft;
    }
    const deck = Storage.getActiveDeck(state);
    return createSchemaDraftFromDeck(deck);
  }

  function updateImportTextareaHeader() {
    const schema = getActiveImportSchema();
    const isNew = dom['import-mode-select'].value === 'new-deck';
    const joinedTabs = schema.sideLabels.join(' [TAB] ');
    const joinedCommas = schema.sideLabels.join(', ');

    if (dom['import-textarea-label']) {
      dom['import-textarea-label'].textContent = '엑셀 ' + schema.sideCount + '열 복사-붙여넣기';
    }
    if (dom['import-textarea-hint']) {
      dom['import-textarea-hint'].textContent = '(' + joinedTabs + ' · 셀 내 줄바꿈 포함 가능)';
    }
    if (dom['import-textarea']) {
      dom['import-textarea'].placeholder =
        '엑셀에서 ' + schema.sideCount + '개 열(' + joinedCommas + ')을 드래그해 복사(Ctrl+C)한 뒤 여기에 붙여넣기(Ctrl+V) 하세요.';
    }
    if (dom['import-inline-col-select']) {
      dom['import-inline-col-select'].classList.toggle('hidden', !isNew);
      dom['import-inline-col-select'].value = String(schema.sideCount);
    }
  }

  function handleImportSideCountChange(nextCount) {
    const count = Math.max(Storage.MIN_SIDES, Math.min(Storage.MAX_SIDES, Math.floor(Number(nextCount) || 2)));
    const prevLabels = importSchemaDraft && Array.isArray(importSchemaDraft.sideLabels) ? importSchemaDraft.sideLabels : [];
    const isDefaultTwo = count === 2 && (
      prevLabels.length === 0 ||
      (prevLabels[0] === '앞면' && prevLabels[1] === '뒷면') ||
      (prevLabels[0] === '1면' && prevLabels[1] === '2면') ||
      importSchemaDraft.preset === 'standard' ||
      importSchemaDraft.preset === 'vocab-4'
    );
    importSchemaDraft = isDefaultTwo
      ? createSchemaDraftFromPreset('standard')
      : createSchemaDraftFromPreset('custom', importSchemaDraft, count);
    refreshImportSchemaUI();
    updateImportPreview();
  }

  function refreshImportSchemaUI() {
    renderSchemaEditorUI('import', importSchemaDraft, function () {
      updateImportTextareaHeader();
      updateImportPreview();
    });
    updateImportTextareaHeader();
  }

  function openImportModal(defaultMode, initialSchemaDraft) {
    const deck = Storage.getActiveDeck(state);
    const modeSelect = dom['import-mode-select'];
    const hasDeck = Boolean(deck);

    modeSelect.querySelector('[value="append"]').disabled = !hasDeck;
    modeSelect.querySelector('[value="replace"]').disabled = !hasDeck;

    const chosenMode = (!hasDeck || defaultMode === 'new-deck') ? 'new-deck' : (defaultMode || 'append');
    modeSelect.value = chosenMode;
    importSchemaDraft = initialSchemaDraft
      ? Storage.sanitizeDeckSchema(initialSchemaDraft)
      : createSchemaDraftFromPreset('standard');
    populateFolderSelect(dom['import-deck-folder'], deck ? deck.folderId : '');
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
    dom['import-deck-folder-row'].classList.toggle('hidden', !isNew);
    dom['import-schema-section'].classList.toggle('hidden', !isNew);

    if (isNew) {
      dom['import-existing-schema-info'].classList.add('hidden');
      refreshImportSchemaUI();
    } else {
      const deck = Storage.getActiveDeck(state);
      const schema = createSchemaDraftFromDeck(deck);
      const clozeText = schema.clozeConfig.enabled
        ? ' · 빈칸: ' + (schema.clozeConfig.sourceSide + 1) + '면 → ' + (schema.clozeConfig.targetSide + 1) + '면 ( )'
        : '';
      dom['import-existing-schema-info'].textContent =
        '현재 덱 면 구성: ' + schema.sideCount + '면 (' + schema.sideLabels.join(' · ') + ')' + clozeText;
      dom['import-existing-schema-info'].classList.remove('hidden');
      updateImportTextareaHeader();
    }
    updateImportPreview();
  }

  function updateImportPreview() {
    const raw = dom['import-textarea'].value;
    const isNew = dom['import-mode-select'].value === 'new-deck';
    const schema = getActiveImportSchema();
    parsedImportResult = Parser.parseExcelTSV(raw, {
      sideCount: schema.sideCount,
      exampleSide: schema.sideCount >= 3 ? schema.clozeConfig.targetSide : 2
    });

    const previewBox = dom['import-preview-box'];
    const detectBanner = dom['import-detect-banner'];
    const listEl = dom['import-preview-list'];
    const confirmBtn = dom['btn-import-confirm'];

    if (!raw.trim()) {
      previewBox.classList.add('hidden');
      detectBanner.classList.add('hidden');
      confirmBtn.disabled = true;
      return;
    }

    previewBox.classList.remove('hidden');
    const count = parsedImportResult.cards.length;
    const chunkInfo = parsedImportResult.chunkParsedCount > 0
      ? ' · 직독직해 청크 ' + parsedImportResult.chunkParsedCount + '장 자동 인식'
      : '';
    dom['import-preview-count'].textContent = count + '장의 카드가 감지되었습니다.' + chunkInfo;
    confirmBtn.disabled = count === 0;

    // 새 덱 만들기에서 열 수 불일치 시 원클릭 자동 맞춤 배너 표시
    const detectedCols = parsedImportResult.detectedMaxColumns || 0;
    if (isNew && detectedCols >= 2 && detectedCols <= Storage.MAX_SIDES && detectedCols !== schema.sideCount) {
      detectBanner.innerHTML = '';
      const msg = document.createElement('span');
      msg.textContent = detectedCols + '열 데이터가 감지되었습니다. (현재 설정: ' + schema.sideCount + '면)';
      detectBanner.appendChild(msg);

      const actWrap = document.createElement('div');
      actWrap.className = 'import-detect-actions';

      if (detectedCols === 4) {
        const vocabBtn = document.createElement('button');
        vocabBtn.type = 'button';
        vocabBtn.className = 'btn btn-primary btn-sm';
        vocabBtn.textContent = '영단어 4면 프리셋 적용';
        vocabBtn.addEventListener('click', function () {
          importSchemaDraft = createSchemaDraftFromPreset('vocab-4');
          refreshImportSchemaUI();
          updateImportPreview();
        });
        actWrap.appendChild(vocabBtn);
      }

      const fitBtn = document.createElement('button');
      fitBtn.type = 'button';
      fitBtn.className = 'btn btn-secondary btn-sm';
      fitBtn.textContent = detectedCols + '면으로 맞추기';
      fitBtn.addEventListener('click', function () {
        importSchemaDraft = createSchemaDraftFromPreset('custom', importSchemaDraft, detectedCols);
        refreshImportSchemaUI();
        updateImportPreview();
      });
      actWrap.appendChild(fitBtn);

      detectBanner.appendChild(actWrap);
      detectBanner.classList.remove('hidden');
    } else {
      detectBanner.classList.add('hidden');
      detectBanner.innerHTML = '';
    }

    const warns = [];
    if (parsedImportResult.skippedRows > 0) {
      warns.push('형식 불완전 ' + parsedImportResult.skippedRows + '행 제외');
    }
    if (parsedImportResult.partialSideRows > 0) {
      warns.push('일부 면 비어있음 ' + parsedImportResult.partialSideRows + '행');
    }
    if (parsedImportResult.extraColumnRows > 0) {
      warns.push((schema.sideCount + 1) + '열 이후 데이터 ' + parsedImportResult.extraColumnRows + '행 무시');
    }
    if (warns.length > 0) {
      dom['import-preview-warn'].textContent = warns.join(' · ');
      dom['import-preview-warn'].classList.remove('hidden');
    } else {
      dom['import-preview-warn'].classList.add('hidden');
    }

    listEl.innerHTML = '';
    const headRow = document.createElement('div');
    headRow.className = 'preview-row is-head';
    headRow.style.setProperty('--preview-cols', String(schema.sideCount));
    for (let i = 0; i < schema.sideCount; i++) {
      const hCell = document.createElement('div');
      hCell.className = 'preview-cell';
      hCell.textContent = (i + 1) + '면 · ' + schema.sideLabels[i];
      headRow.appendChild(hCell);
    }
    listEl.appendChild(headRow);

    parsedImportResult.cards.slice(0, 3).forEach(function (card) {
      const row = document.createElement('div');
      row.className = 'preview-row';
      row.style.setProperty('--preview-cols', String(schema.sideCount));
      const sides = Array.isArray(card.sides) ? card.sides : [card.front, card.back];

      for (let i = 0; i < schema.sideCount; i++) {
        const cell = document.createElement('div');
        cell.className = 'preview-cell';
        const cellText = sides[i] || '';
        if (Cloze && schema.clozeConfig.enabled && i === schema.clozeConfig.targetSide && cellText) {
          const clozeRes = Cloze.buildClozeSegments(cellText, sides[schema.clozeConfig.sourceSide] || '', {
            matchInflections: true
          });
          renderCardContent(cell, cellText, clozeRes.hasMatch ? clozeRes : null, false);
        } else {
          cell.textContent = cellText;
        }
        row.appendChild(cell);
      }

      listEl.appendChild(row);
    });
  }

  function confirmImport() {
    const cards = parsedImportResult.cards;
    if (cards.length === 0) return;

    const mode = dom['import-mode-select'].value;
    clearUndoState();
    if (mode === 'new-deck') {
      const name = dom['import-deck-name'].value.trim() || '새 덱 ' + (state.decks.length + 1);
      const folderId = dom['import-deck-folder'].value || null;
      const schema = Storage.sanitizeDeckSchema(importSchemaDraft);
      Storage.createDeck(state, name, cards, folderId, schema);
      currentTab = 'study';
      showToast('"' + name + '" 덱(' + schema.sideCount + '면)에 ' + cards.length + '장을 가져왔습니다.');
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
        const detectedCols = Parser.detectMaxColumns(text);
        if (detectedCols >= 3) {
          const suggested = detectedCols === 4
            ? createSchemaDraftFromPreset('vocab-4')
            : createSchemaDraftFromPreset('custom', null, Math.min(Storage.MAX_SIDES, detectedCols));
          openImportModal('new-deck', suggested);
          dom['import-deck-name'].value = baseName;
          dom['import-textarea'].value = text;
          updateImportPreview();
          showToast(detectedCols + '열 파일이 감지되었습니다. 면 구성과 빈칸 옵션을 확인 후 가져오세요.');
          return;
        }
        const res = Parser.parseExcelTSV(text, { sideCount: 2 });
        if (res.cards.length === 0) {
          openImportModal('new-deck');
          dom['import-deck-name'].value = baseName;
          dom['import-textarea'].value = text;
          updateImportPreview();
          showToast('유효한 2열(탭 구분) 카드를 찾지 못해 내용을 미리보기로 열었습니다.');
          return;
        }
        Storage.createDeck(state, baseName, res.cards, null, Storage.DECK_PRESETS.standard);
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

    const sideCount = getDeckSideCount(deck);
    const tsv = Parser.serializeToTSV(deck.cards, sideCount);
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
     개별 카드 편집 / 덱 이름 · 면 구성 변경 모달
     ========================================================= */
  function getCleanCardModalChunks() {
    if (!Array.isArray(cardModalChunksDraft)) return [];
    return cardModalChunksDraft
      .map(function (c) {
        return {
          en: String((c && c.en) || '').replace(/\s+/g, ' ').trim(),
          ko: String((c && c.ko) || '').replace(/\s+/g, ' ').trim(),
          role: String((c && c.role) || 'M').trim().slice(0, 10) || 'M'
        };
      })
      .filter(function (c) { return c.en || c.ko; });
  }

  function renderCardModalChunkRows(deck) {
    const rowsEl = dom['card-chunk-rows'];
    if (!rowsEl) return;
    rowsEl.innerHTML = '';

    if (!Array.isArray(cardModalChunksDraft) || cardModalChunksDraft.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chunk-editor-empty';
      empty.textContent = '등록된 청크 직독직해가 없습니다. "⚡ 영어 청크 자동 분리" 또는 "+ 청크 추가"를 눌러 입력하세요.';
      rowsEl.appendChild(empty);
      return;
    }

    cardModalChunksDraft.forEach(function (chunk, idx) {
      const row = document.createElement('div');
      row.className = 'chunk-editor-row';

      const roleInp = document.createElement('input');
      roleInp.type = 'text';
      roleInp.className = 'input chunk-role-input';
      roleInp.maxLength = 10;
      roleInp.placeholder = '역할';
      roleInp.value = chunk.role || '';
      roleInp.setAttribute('aria-label', (idx + 1) + '번 청크 문장성분');
      roleInp.addEventListener('input', function () {
        chunk.role = roleInp.value;
      });

      const enInp = document.createElement('input');
      enInp.type = 'text';
      enInp.className = 'input chunk-text-input';
      enInp.placeholder = '영어 청크';
      enInp.value = chunk.en || '';
      enInp.setAttribute('aria-label', (idx + 1) + '번 영어 청크');
      enInp.addEventListener('input', function () {
        chunk.en = enInp.value;
        updateCardModalClozePreview(deck);
      });

      const koInp = document.createElement('input');
      koInp.type = 'text';
      koInp.className = 'input chunk-text-input';
      koInp.placeholder = '한국어 직독직해';
      koInp.value = chunk.ko || '';
      koInp.setAttribute('aria-label', (idx + 1) + '번 한국어 직독직해');
      koInp.addEventListener('input', function () {
        chunk.ko = koInp.value;
        updateCardModalClozePreview(deck);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'card-icon-btn chunk-row-del-btn';
      delBtn.textContent = '✕';
      delBtn.title = '청크 삭제';
      delBtn.setAttribute('aria-label', (idx + 1) + '번 청크 삭제');
      delBtn.addEventListener('click', function () {
        cardModalChunksDraft.splice(idx, 1);
        renderCardModalChunkRows(deck);
        updateCardModalClozePreview(deck);
      });

      row.appendChild(roleInp);
      row.appendChild(enInp);
      row.appendChild(koInp);
      row.appendChild(delBtn);
      rowsEl.appendChild(row);
    });
  }

  function updateCardModalClozePreview(deck) {
    const previewEl = dom['card-cloze-preview'];
    if (!previewEl) return;
    const sideCount = getDeckSideCount(deck);
    const cfg = deck && deck.clozeConfig ? deck.clozeConfig : {};
    const inputs = dom['card-sides-container'].querySelectorAll('textarea[data-card-side-idx]');
    const srcText = cfg.sourceSide != null && inputs[cfg.sourceSide] ? inputs[cfg.sourceSide].value : '';
    const tgtText = cfg.targetSide != null && inputs[cfg.targetSide] ? inputs[cfg.targetSide].value : '';
    const draftChunks = sideCount >= 3 ? getCleanCardModalChunks() : [];

    if (draftChunks.length > 0 && Chunker) {
      const alignSrc = cfg.enabled ? srcText : '';
      const aligned = Chunker.alignClozeToChunks(draftChunks, alignSrc, { matchInflections: cfg.matchInflections !== false });
      previewEl.innerHTML = '';
      const lbl = document.createElement('div');
      lbl.className = 'cloze-live-preview-label';
      lbl.textContent = aligned.hasMatch
        ? '직독직해 2행 빈칸 미리보기 (' + aligned.matchCount + '곳 영어·해석 동시 빈칸)'
        : '직독직해 2행 미리보기';
      const stack = document.createElement('div');
      stack.className = 'chunk-preview-stack';

      const hiddenBox = document.createElement('div');
      renderExampleBilingualContent(hiddenBox, aligned, false);
      stack.appendChild(hiddenBox);

      if (aligned.hasMatch) {
        const revLabel = document.createElement('div');
        revLabel.className = 'chunk-preview-sub-label';
        revLabel.textContent = '정답 공개 시';
        stack.appendChild(revLabel);

        const revBox = document.createElement('div');
        renderExampleBilingualContent(revBox, aligned, true);
        stack.appendChild(revBox);
      }

      previewEl.appendChild(lbl);
      previewEl.appendChild(stack);
      previewEl.classList.remove('hidden');
      return;
    }

    if (!Cloze || !deck || !cfg.enabled) {
      previewEl.classList.add('hidden');
      previewEl.innerHTML = '';
      return;
    }
    if (!srcText.trim() || !tgtText.trim()) {
      previewEl.classList.add('hidden');
      previewEl.innerHTML = '';
      return;
    }
    const res = Cloze.buildClozeSegments(tgtText, srcText, { matchInflections: cfg.matchInflections !== false });
    previewEl.innerHTML = '';
    const lbl = document.createElement('div');
    lbl.className = 'cloze-live-preview-label';
    lbl.textContent = res.hasMatch
      ? (cfg.targetSide + 1) + '면 빈칸 미리보기 (' + res.matchCount + '곳 마스킹)'
      : (cfg.targetSide + 1) + '면 빈칸 미리보기 (일치하는 단어/굴절형 없음)';
    const body = document.createElement('div');
    renderCardContent(body, tgtText, res.hasMatch ? res : null, false);
    previewEl.appendChild(lbl);
    previewEl.appendChild(body);
    previewEl.classList.remove('hidden');
  }

  function openCardModal(cardId) {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;

    editingCardId = cardId || null;
    const sideCount = getDeckSideCount(deck);
    const sideLabels = getDeckSideLabels(deck);
    let initialSides = new Array(sideCount).fill('');
    cardModalChunksDraft = [];

    if (editingCardId) {
      const card = Storage.getCardById(deck, editingCardId);
      if (!card) return;
      dom['card-modal-title'].textContent = '카드 수정';
      initialSides = getCardSides(deck, card);
      if (Array.isArray(card.exampleChunks)) {
        cardModalChunksDraft = card.exampleChunks.map(function (c) {
          return { en: c.en || '', ko: c.ko || '', role: c.role || 'M' };
        });
      }
    } else {
      dom['card-modal-title'].textContent = '새 카드 1장 추가';
    }

    const container = dom['card-sides-container'];
    container.innerHTML = '';
    for (let i = 0; i < sideCount; i++) {
      const row = document.createElement('div');
      row.className = 'form-row';

      const lbl = document.createElement('label');
      lbl.className = 'field-label';
      lbl.setAttribute('for', 'card-side-input-' + i);
      lbl.textContent = (i + 1) + '면 · ' + sideLabels[i];

      const ta = document.createElement('textarea');
      ta.id = 'card-side-input-' + i;
      ta.className = 'input';
      ta.rows = sideCount >= 4 ? 2 : (i === 0 ? 3 : 4);
      ta.setAttribute('data-card-side-idx', String(i));
      ta.placeholder = sideLabels[i] + ' 내용을 입력하세요 (줄바꿈 가능)';
      ta.value = initialSides[i] || '';
      ta.addEventListener('input', function () {
        updateCardModalClozePreview(deck);
      });

      row.appendChild(lbl);
      row.appendChild(ta);
      container.appendChild(row);
    }

    if (dom['card-chunk-editor']) {
      dom['card-chunk-editor'].classList.toggle('hidden', sideCount < 3);
      if (sideCount >= 3) {
        renderCardModalChunkRows(deck);
      }
    }

    updateCardModalClozePreview(deck);
    openModal('card-modal');
    setTimeout(function () {
      const firstInput = container.querySelector('textarea');
      if (firstInput) firstInput.focus();
    }, 30);
  }

  function saveCardModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck) return;

    const inputs = dom['card-sides-container'].querySelectorAll('textarea[data-card-side-idx]');
    const sides = Array.prototype.map.call(inputs, function (el) {
      return el.value.trim();
    });

    if (!sides[0] || !sides.slice(1).some(Boolean)) {
      showToast('1면과 나머지 면 중 최소 1곳은 입력해 주세요.');
      return;
    }

    const extra = getDeckSideCount(deck) >= 3
      ? { exampleChunks: getCleanCardModalChunks().length > 0 ? getCleanCardModalChunks() : null }
      : undefined;

    clearUndoState();
    if (editingCardId) {
      Storage.updateCard(deck, editingCardId, sides, undefined, extra);
      showToast('카드를 수정했습니다.');
    } else {
      Storage.addSingleCard(deck, sides, undefined, extra);
      showToast('새 카드를 추가했습니다.');
    }

    persistState();
    closeModal('card-modal');
    renderAll();
  }

  /* =========================================================
     예문 직독직해 일괄 생성 모달 (AI 프롬프트 복사 + 응답 검증 반영)
     ========================================================= */
  function getChunkBatchTargets(deck, scope) {
    if (!deck || !Array.isArray(deck.cards)) return [];
    const exIdx = getExampleSideIndex(deck);
    if (exIdx < 0) return [];
    return deck.cards.filter(function (c) {
      const sides = getCardSides(deck, c);
      if (!sides[exIdx] || !sides[exIdx].trim()) return false;
      if (scope === 'missing') {
        return !Array.isArray(c.exampleChunks) || c.exampleChunks.length === 0;
      }
      return true;
    });
  }

  function refreshChunkBatchPrompt() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !Chunker) return;
    const scope = dom['chunk-batch-scope'] ? dom['chunk-batch-scope'].value : 'missing';
    chunkBatchTargetCards = getChunkBatchTargets(deck, scope);

    if (dom['chunk-batch-summary']) {
      dom['chunk-batch-summary'].textContent = chunkBatchTargetCards.length > 0
        ? '대상 카드 ' + chunkBatchTargetCards.length + '장 (예문 면: ' + (getExampleSideIndex(deck) + 1) + '면)'
        : '변환할 대상 카드가 없습니다.';
    }
    if (dom['chunk-batch-prompt-preview']) {
      dom['chunk-batch-prompt-preview'].value = chunkBatchTargetCards.length > 0
        ? Chunker.buildAiBatchPrompt(chunkBatchTargetCards, {
            exampleSide: getExampleSideIndex(deck),
            glossSide: getGlossSideIndex(deck)
          })
        : '';
    }
    if (dom['btn-chunk-batch-copy']) {
      dom['btn-chunk-batch-copy'].disabled = chunkBatchTargetCards.length === 0;
    }
    updateChunkBatchPreview();
  }

  function handleCopyChunkBatchPrompt() {
    const text = dom['chunk-batch-prompt-preview'] ? dom['chunk-batch-prompt-preview'].value : '';
    if (!text) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        showToast('AI 프롬프트를 복사했습니다.');
      }).catch(function () {
        dom['chunk-batch-prompt-preview'].select();
        document.execCommand('copy');
        showToast('AI 프롬프트를 복사했습니다.');
      });
    } else {
      dom['chunk-batch-prompt-preview'].select();
      try {
        document.execCommand('copy');
        showToast('AI 프롬프트를 복사했습니다.');
      } catch (err) {
        showToast('직접 복사(Ctrl+C)해 주세요.');
      }
    }
  }

  function updateChunkBatchPreview() {
    const statusEl = dom['chunk-batch-status'];
    const applyBtn = dom['btn-chunk-batch-apply'];
    const raw = dom['chunk-batch-input'] ? dom['chunk-batch-input'].value : '';
    chunkBatchParsed = null;

    if (!raw.trim() || !Chunker || chunkBatchTargetCards.length === 0) {
      if (statusEl) {
        statusEl.classList.add('hidden');
        statusEl.textContent = '';
      }
      if (applyBtn) applyBtn.disabled = true;
      return;
    }

    const res = Chunker.parseAiBatchResponse(raw, chunkBatchTargetCards);
    chunkBatchParsed = res;
    if (applyBtn) applyBtn.disabled = res.matched.length === 0;

    if (statusEl) {
      const parts = ['✓ ' + res.matched.length + '장 검증 통과'];
      if (res.warnings.length > 0) {
        parts.push('⚠ 경고 ' + res.warnings.length + '건: ' + res.warnings.slice(0, 3).join(' / '));
      }
      statusEl.textContent = parts.join(' · ');
      statusEl.className = 'chunk-batch-status ' + (res.warnings.length > 0 ? 'is-warn' : 'is-ok');
    }
  }

  function openChunkBatchModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || getDeckSideCount(deck) < 3) return;
    if (dom['chunk-batch-scope']) dom['chunk-batch-scope'].value = 'missing';
    if (dom['chunk-batch-input']) dom['chunk-batch-input'].value = '';
    refreshChunkBatchPrompt();
    openModal('chunk-batch-modal');
  }

  function applyChunkBatchImport() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !chunkBatchParsed || chunkBatchParsed.matched.length === 0) return;

    const snapshot = Storage.createUndoSnapshot(state);
    let updated = 0;
    chunkBatchParsed.matched.forEach(function (item) {
      const card = Storage.getCardById(deck, item.cardId);
      if (!card) return;
      const clean = Storage.sanitizeExampleChunks(item.chunks);
      if (clean) {
        card.exampleChunks = clean;
        updated++;
      }
    });

    if (updated === 0) {
      showToast('반영할 직독직해 항목이 없습니다.');
      return;
    }

    deck.updatedAt = Date.now();
    persistState();
    closeModal('chunk-batch-modal');
    renderAll();
    showToast(updated + '장의 예문 직독직해를 반영했습니다.', { undoSnapshot: snapshot });
  }

  function refreshRenameSchemaUI() {
    renderSchemaEditorUI('rename', renameSchemaDraft);
  }

  function openRenameModal(deckId) {
    const deck = state.decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    renamingDeckId = deckId;
    renameSchemaDraft = createSchemaDraftFromDeck(deck);
    dom['deck-rename-input'].value = deck.name;
    populateFolderSelect(dom['deck-folder-select'], deck.folderId || '');
    if (dom['deck-archived-toggle']) {
      dom['deck-archived-toggle'].checked = Boolean(deck.archived);
    }
    refreshRenameSchemaUI();
    openModal('deck-rename-modal');
    setTimeout(function () {
      dom['deck-rename-input'].focus();
      dom['deck-rename-input'].select();
    }, 30);
  }

  function applyRenameSave(deck, newName, folderId, nextSchema, archived) {
    Storage.renameDeck(state, deck.id, newName);
    Storage.setDeckFolder(state, deck.id, folderId);
    Storage.updateDeckSchema(deck, nextSchema);
    if (typeof archived === 'boolean' && Boolean(deck.archived) !== archived) {
      const res = Storage.setDeckArchived(state, deck.id, archived);
      if (res.activeChanged) {
        stopActiveStudyActivities();
        studySetCustomActive = false;
        selectedCardIds.clear();
        manageMode = 'browse';
      }
    }
    persistState();
    closeModal('deck-rename-modal');
    renderAll();
    showToast('덱 설정을 저장했습니다.');
  }

  function saveRenameModal() {
    const deck = state.decks.find(function (d) { return d.id === renamingDeckId; });
    if (!deck) return;
    const newName = dom['deck-rename-input'].value.trim();
    if (!newName) {
      showToast('덱 이름을 입력해 주세요.');
      return;
    }
    const folderId = dom['deck-folder-select'].value || null;
    const archived = dom['deck-archived-toggle'] ? Boolean(dom['deck-archived-toggle'].checked) : Boolean(deck.archived);
    const nextSchema = Storage.sanitizeDeckSchema(renameSchemaDraft);
    const prevCount = getDeckSideCount(deck);

    if (nextSchema.sideCount < prevCount) {
      const willDropData = deck.cards.some(function (c) {
        const sides = getCardSides(deck, c);
        return sides.slice(nextSchema.sideCount).some(function (val) { return val.trim() !== ''; });
      });
      if (willDropData) {
        openConfirmModal({
          title: '면 수 축소 확인',
          message: '면 수를 ' + prevCount + '면에서 ' + nextSchema.sideCount + '면으로 줄이면 잘린 면의 내용이 삭제됩니다. 계속할까요?',
          confirmText: '줄이고 저장',
          onConfirm: function () {
            applyRenameSave(deck, newName, folderId, nextSchema, archived);
          }
        });
        return;
      }
    }

    applyRenameSave(deck, newName, folderId, nextSchema, archived);
  }

  function openFolderModal(folderId) {
    editingFolderId = folderId || null;
    if (editingFolderId) {
      const folder = (state.folders || []).find(function (f) { return f.id === editingFolderId; });
      if (!folder) return;
      dom['folder-modal-title'].textContent = '폴더 이름 변경';
      dom['folder-name-input'].value = folder.name;
    } else {
      dom['folder-modal-title'].textContent = '새 폴더 만들기';
      dom['folder-name-input'].value = '';
    }
    openModal('folder-modal');
    setTimeout(function () {
      dom['folder-name-input'].focus();
      if (editingFolderId) dom['folder-name-input'].select();
    }, 30);
  }

  function saveFolderModal() {
    const name = dom['folder-name-input'].value.trim();
    if (!name) {
      showToast('폴더 이름을 입력해 주세요.');
      return;
    }
    if (editingFolderId) {
      Storage.renameFolder(state, editingFolderId, name);
      showToast('폴더 이름을 변경했습니다.');
    } else {
      Storage.createFolder(state, name);
      showToast('"' + name + '" 폴더를 만들었습니다.');
    }
    persistState();
    closeModal('folder-modal');
    renderAll();
  }

  function openTransferModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || selectedCardIds.size === 0) return;

    const otherDecks = state.decks
      .filter(function (d) { return d.id !== deck.id; })
      .sort(function (a, b) {
        if (Boolean(a.archived) !== Boolean(b.archived)) return a.archived ? 1 : -1;
        return 0;
      });
    if (otherDecks.length === 0) {
      showToast('이동하거나 복사할 다른 덱을 먼저 만들어 주세요.');
      return;
    }

    dom['transfer-summary'].textContent = '선택한 ' + selectedCardIds.size + '장의 카드를 다른 덱으로 복사하거나 이동합니다.';
    const selectEl = dom['transfer-target-deck'];
    selectEl.innerHTML = '';
    otherDecks.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.name + ' (' + d.cards.length + '장)' + (d.archived ? ' (보관됨)' : '');
      selectEl.appendChild(opt);
    });
    dom['transfer-mode-select'].value = 'copy';
    openModal('transfer-modal');
  }

  function confirmTransferModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || selectedCardIds.size === 0) return;
    const targetDeckId = dom['transfer-target-deck'].value;
    const mode = dom['transfer-mode-select'].value === 'move' ? 'move' : 'copy';
    const targetDeck = state.decks.find(function (d) { return d.id === targetDeckId; });
    if (!targetDeck) return;

    const snap = mode === 'move' ? Storage.createUndoSnapshot(state) : null;
    const count = Storage.bulkTransferCards(state, deck.id, targetDeckId, Array.from(selectedCardIds), mode);
    if (count > 0) {
      selectedCardIds.clear();
      persistState();
      closeModal('transfer-modal');
      renderAll();
      if (mode === 'move') {
        showToast('"' + targetDeck.name + '" 덱으로 ' + count + '장을 이동했습니다.', { undoSnapshot: snap, duration: 5000 });
      } else {
        showToast('"' + targetDeck.name + '" 덱에 ' + count + '장을 복사했습니다.');
      }
    }
  }

  function handleQuickAddCard() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !dom['quick-add-fields']) return;
    const inputs = dom['quick-add-fields'].querySelectorAll('textarea[data-quick-side-idx]');
    const sides = Array.prototype.map.call(inputs, function (el) {
      return el.value.trim();
    });
    if (!sides[0] || !sides.slice(1).some(Boolean)) {
      showToast('1면과 나머지 면 중 최소 1곳은 입력해 주세요.');
      return;
    }
    clearUndoState();
    Storage.addSingleCard(deck, sides);
    persistState();
    renderAll();
    const firstInput = dom['quick-add-fields'].querySelector('textarea');
    if (firstInput) firstInput.focus();
    showToast('새 카드를 추가했습니다.');
  }

  /* =========================================================
     온라인 동기화 (GitHub Gist)
     ========================================================= */
  function formatSyncTime(ts) {
    if (!ts || !Number.isFinite(Number(ts))) return '';
    try {
      return new Date(Number(ts)).toLocaleString('ko-KR');
    } catch (err) {
      return '';
    }
  }

  function setSyncQuickStatus(msg, isError) {
    const el = dom['sync-quick-status'];
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.className = 'sync-quick-status hidden';
      return;
    }
    el.textContent = msg;
    el.className = 'sync-quick-status' + (isError ? ' is-error' : '');
  }

  function canSafelyFullRerender() {
    return activeActivity === 'cards' && !presentation.active && !isAnyModalOpen();
  }

  function updateSyncUI(options) {
    if (!Sync) return;
    syncConfig = syncConfig || Sync.loadConfig();
    const syncForm = Boolean(options && options.syncFormInputs);
    const isConnected = Boolean(syncConfig.token && syncConfig.gistId);

    if (dom['btn-sync']) {
      dom['btn-sync'].classList.toggle('is-syncing', syncBusy);
      dom['btn-sync'].classList.toggle('is-dirty', isConnected && !syncBusy && syncDirty);
      dom['btn-sync'].classList.toggle('is-connected', isConnected && !syncBusy && !syncDirty);
      if (syncBusy) {
        dom['btn-sync'].title = '온라인 동기화 처리 중...';
      } else if (isConnected && syncDirty) {
        dom['btn-sync'].title = '온라인 동기화 (미저장 변경 있음)';
      } else if (isConnected && syncConfig.autoSyncMode === 'interval') {
        dom['btn-sync'].title = '온라인 동기화 (연결됨 · ' + Sync.sanitizeIntervalMin(syncConfig.autoSyncIntervalMin) + '분 주기 자동 저장)';
      } else if (isConnected && syncConfig.autoSyncMode === 'immediate') {
        dom['btn-sync'].title = '온라인 동기화 (연결됨 · 변경 즉시 자동 저장)';
      } else if (isConnected) {
        dom['btn-sync'].title = '온라인 동기화 (연결됨 · 수동 저장)';
      } else {
        dom['btn-sync'].title = '온라인 동기화 (GitHub Gist)';
      }
    }

    if (dom['sync-status-box']) {
      dom['sync-status-box'].classList.toggle('is-connected', isConnected);
    }

    if (dom['sync-status-text']) {
      if (syncBusy) {
        dom['sync-status-text'].textContent = initialPullPending ? '시작 시 클라우드 불러오기 중...' : '동기화 처리 중...';
      } else if (isConnected) {
        dom['sync-status-text'].textContent = '연결됨 · Gist ID: ' + syncConfig.gistId;
      } else if (syncConfig.token) {
        dom['sync-status-text'].textContent = '토큰 입력됨 — "클라우드에 올리기"를 누르면 Gist가 자동 생성됩니다.';
      } else {
        dom['sync-status-text'].textContent = '연결되지 않음 — 토큰을 입력해 내 GitHub Gist에 덱을 저장하세요.';
      }
    }

    if (dom['sync-last-time']) {
      const formatted = formatSyncTime(syncConfig.lastSyncedAt);
      const parts = [];
      if (formatted) parts.push('최근 동기화: ' + formatted);
      if (isConnected && syncDirty) parts.push('미저장 변경 있음');
      dom['sync-last-time'].textContent = parts.join(' · ');
    }

    if (syncForm) {
      if (dom['sync-token-input']) dom['sync-token-input'].value = syncConfig.token || '';
      if (dom['sync-gist-id-input']) dom['sync-gist-id-input'].value = syncConfig.gistId || '';
      if (dom['sync-auto-pull-toggle']) dom['sync-auto-pull-toggle'].checked = Boolean(syncConfig.autoPullOnLoad);
      if (dom['sync-auto-pull-strategy']) dom['sync-auto-pull-strategy'].value = syncConfig.autoPullStrategy === 'replace' ? 'replace' : 'merge';
      if (dom['sync-auto-mode']) dom['sync-auto-mode'].value = syncConfig.autoSyncMode || 'interval';
      if (dom['sync-auto-interval-input']) dom['sync-auto-interval-input'].value = String(Sync.sanitizeIntervalMin(syncConfig.autoSyncIntervalMin));
      if (dom['sync-unload-toggle']) dom['sync-unload-toggle'].checked = Boolean(syncConfig.autoSyncOnUnload);
    }

    if (dom['sync-auto-pull-strategy']) {
      dom['sync-auto-pull-strategy'].disabled = !syncConfig.autoPullOnLoad;
    }
    if (dom['sync-auto-interval-row']) {
      dom['sync-auto-interval-row'].classList.toggle('hidden', syncConfig.autoSyncMode !== 'interval');
    }

    if (dom['btn-sync-push']) dom['btn-sync-push'].disabled = syncBusy;
    if (dom['btn-sync-pull']) dom['btn-sync-pull'].disabled = syncBusy;
    if (dom['btn-sync-quick-pull']) dom['btn-sync-quick-pull'].disabled = syncBusy;
    if (dom['btn-sync-disconnect']) dom['btn-sync-disconnect'].disabled = syncBusy || (!syncConfig.token && !syncConfig.gistId);
    if (dom['btn-copy-share-url']) dom['btn-copy-share-url'].disabled = !syncConfig.gistId;
    if (dom['btn-copy-connect-code']) dom['btn-copy-connect-code'].disabled = !(syncConfig.token && syncConfig.gistId);
  }

  function switchSyncTab(tab) {
    currentSyncTab = tab === 'pull' ? 'pull' : 'cloud';
    const isCloud = currentSyncTab === 'cloud';

    dom['sync-tab-cloud'].classList.toggle('active', isCloud);
    dom['sync-tab-cloud'].setAttribute('aria-selected', String(isCloud));
    dom['sync-tab-pull'].classList.toggle('active', !isCloud);
    dom['sync-tab-pull'].setAttribute('aria-selected', String(!isCloud));

    dom['sync-panel-cloud'].classList.toggle('hidden', !isCloud);
    dom['sync-panel-pull'].classList.toggle('hidden', isCloud);
  }

  function openSyncModal(tab, prefillGistId) {
    if (!Sync) return;
    syncConfig = Sync.loadConfig();
    updateSyncUI({ syncFormInputs: true });
    switchSyncTab(tab || 'cloud');
    setSyncQuickStatus('', false);

    if (prefillGistId) {
      dom['sync-quick-gist-input'].value = prefillGistId;
      setSyncQuickStatus('공유 링크에서 Gist ID(' + prefillGistId + ')를 감지했습니다. 아래 버튼을 눌러 불러오세요.', false);
    }

    openModal('sync-modal');
    setTimeout(function () {
      if (currentSyncTab === 'pull') {
        dom['btn-sync-quick-pull'].focus();
      } else if (!syncConfig.token) {
        dom['sync-token-input'].focus();
      }
    }, 30);
  }

  function restartAutoSyncInterval() {
    if (autoSyncIntervalTimer) {
      clearInterval(autoSyncIntervalTimer);
      autoSyncIntervalTimer = null;
    }
    if (!Sync || !syncConfig || syncConfig.autoSyncMode !== 'immediate') {
      if (autoSyncTimer) {
        clearTimeout(autoSyncTimer);
        autoSyncTimer = null;
      }
    }
    if (
      Sync &&
      syncConfig &&
      syncConfig.token &&
      syncConfig.gistId &&
      syncConfig.autoSyncMode === 'interval'
    ) {
      const intervalMs = Sync.sanitizeIntervalMin(syncConfig.autoSyncIntervalMin) * 60 * 1000;
      autoSyncIntervalTimer = setInterval(function () {
        if (syncDirty && !initialPullPending && !syncBusy) {
          handleSyncPush(true);
        }
      }, intervalMs);
    }
  }

  function readCloudFormIntoConfig() {
    const token = dom['sync-token-input'].value.trim();
    const rawGist = dom['sync-gist-id-input'].value.trim();
    const gistId = rawGist ? Sync.extractGistId(rawGist) : '';
    const autoPullOnLoad = dom['sync-auto-pull-toggle'] ? Boolean(dom['sync-auto-pull-toggle'].checked) : true;
    const autoPullStrategy = dom['sync-auto-pull-strategy'] && dom['sync-auto-pull-strategy'].value === 'replace'
      ? 'replace'
      : 'merge';
    const rawMode = dom['sync-auto-mode'] ? dom['sync-auto-mode'].value : 'interval';
    const autoSyncMode = rawMode === 'off' || rawMode === 'immediate' ? rawMode : 'interval';
    const autoSyncIntervalMin = Sync.sanitizeIntervalMin(
      dom['sync-auto-interval-input'] ? dom['sync-auto-interval-input'].value : 5
    );
    const autoSyncOnUnload = dom['sync-unload-toggle'] ? Boolean(dom['sync-unload-toggle'].checked) : true;

    syncConfig = {
      token: token,
      gistId: gistId,
      autoSync: autoSyncMode !== 'off',
      autoSyncMode: autoSyncMode,
      autoSyncIntervalMin: autoSyncIntervalMin,
      autoPullOnLoad: autoPullOnLoad,
      autoPullStrategy: autoPullStrategy,
      autoSyncOnUnload: autoSyncOnUnload,
      lastSyncedAt: syncConfig ? syncConfig.lastSyncedAt : 0
    };
    const saved = Sync.saveConfig(syncConfig);
    if (saved && saved.config) {
      syncConfig = saved.config;
    }
    restartAutoSyncInterval();
    return { validGistFormat: !rawGist || Boolean(gistId) };
  }

  function scheduleAutoSync() {
    if (autoSyncTimer) clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(function () {
      autoSyncTimer = null;
      if (!initialPullPending && !syncBusy && syncDirty) {
        handleSyncPush(true);
      }
    }, 2500);
  }

  function formatMergeDeltaSummary(summary) {
    if (!summary) return '';
    const bits = [];
    if (summary.added > 0) bits.push('추가 ' + summary.added);
    if (summary.updated > 0) bits.push('업데이트 ' + summary.updated);
    if (summary.deletedDecks > 0) bits.push('삭제 ' + summary.deletedDecks);
    if (summary.historyChanged) bits.push('기록 병합');
    return bits.join(' · ');
  }

  async function handleSyncPush(isAuto) {
    if (!Sync || syncBusy) return;
    if (isAuto && initialPullPending) return;
    if (!isAuto) {
      const check = readCloudFormIntoConfig();
      if (!check.validGistFormat) {
        showToast('올바른 Gist ID 또는 URL 형식이 아닙니다.');
        return;
      }
    }
    if (!syncConfig || !syncConfig.token) {
      if (!isAuto) showToast('GitHub 토큰(gist 권한)을 먼저 입력해 주세요.');
      return;
    }

    syncBusy = true;
    updateSyncUI();

    let mergeSummary = null;
    if (syncConfig.gistId) {
      const pullRes = await Sync.pullDecks({ gistId: syncConfig.gistId, token: syncConfig.token });
      if (!pullRes.ok) {
        syncBusy = false;
        updateSyncUI();
        showToast((isAuto ? '자동 저장 전 불러오기 실패: ' : '저장 전 불러오기 실패: ') + pullRes.error);
        return;
      }
      mergeSummary = Sync.mergeRemoteDecks(state, pullRes.payload, 'merge');
      Storage.saveState(state);
    }

    const res = await Sync.pushDecks(state, syncConfig);
    syncBusy = false;

    if (!res.ok) {
      updateSyncUI();
      if (mergeSummary && mergeSummary.changed) {
        if (canSafelyFullRerender()) renderAll();
        else renderSidebar();
      }
      showToast(isAuto ? '자동 동기화 실패: ' + res.error : res.error);
      return;
    }

    syncDirty = false;
    syncConfig.gistId = res.gistId;
    syncConfig.lastSyncedAt = res.syncedAt || Date.now();
    Sync.saveConfig(syncConfig);
    restartAutoSyncInterval();
    updateSyncUI({ syncFormInputs: !isAuto });

    if (mergeSummary && mergeSummary.changed) {
      if (!isAuto || canSafelyFullRerender()) renderAll();
      else renderSidebar();
    }

    if (!isAuto) {
      const delta = formatMergeDeltaSummary(mergeSummary);
      showToast(
        delta
          ? '클라우드에 병합 후 ' + state.decks.length + '개 덱을 저장했습니다. (' + delta + ')'
          : '클라우드에 ' + state.decks.length + '개 덱을 저장했습니다.'
      );
    }
  }

  async function runStartupAutoPull() {
    if (
      !Sync ||
      syncBusy ||
      !syncConfig ||
      !syncConfig.autoPullOnLoad ||
      !syncConfig.token ||
      !syncConfig.gistId
    ) {
      return;
    }

    initialPullPending = true;
    syncBusy = true;
    updateSyncUI();

    const res = await Sync.pullDecks({ gistId: syncConfig.gistId, token: syncConfig.token });
    syncBusy = false;
    initialPullPending = false;

    if (!res.ok) {
      updateSyncUI();
      showToast('시작 시 클라우드 불러오기 실패: ' + res.error);
      return;
    }

    const strategy = syncConfig.autoPullStrategy === 'replace' ? 'replace' : 'merge';
    const summary = Sync.mergeRemoteDecks(state, res.payload, strategy);
    Storage.saveState(state);
    if (strategy === 'replace') {
      syncDirty = false;
    }
    syncConfig.lastSyncedAt = Date.now();
    Sync.saveConfig(syncConfig);
    updateSyncUI();

    if (canSafelyFullRerender()) {
      renderAll();
    } else {
      renderSidebar();
    }

    if (strategy === 'replace' || summary.changed) {
      const delta = strategy === 'replace' ? '전체 덮어쓰기' : formatMergeDeltaSummary(summary);
      showToast(delta ? '☁ 클라우드 최신 데이터를 불러왔습니다. (' + delta + ')' : '☁ 클라우드 최신 데이터를 불러왔습니다.');
    }

    if (syncDirty && syncConfig.autoSyncMode === 'immediate') {
      scheduleAutoSync();
    }
  }

  function flushSyncOnExit() {
    if (
      !Sync ||
      !syncConfig ||
      !syncConfig.autoSyncOnUnload ||
      !syncConfig.token ||
      !syncConfig.gistId ||
      !syncDirty ||
      initialPullPending ||
      syncBusy
    ) {
      return;
    }
    const now = Date.now();
    if (now - lastExitFlushAt < 2000) return;
    lastExitFlushAt = now;

    if (autoSyncTimer) {
      clearTimeout(autoSyncTimer);
      autoSyncTimer = null;
    }

    Sync.pushDecks(state, syncConfig, { keepalive: true }).then(function (res) {
      if (res && res.ok) {
        syncDirty = false;
        syncConfig.lastSyncedAt = res.syncedAt || Date.now();
        Sync.saveConfig(syncConfig);
        updateSyncUI();
      }
    }).catch(function () {
      // 탭 종료 시 네트워크 오류는 무시 (다음 시작 시 재시도)
    });
  }

  async function executePull(pullTarget, strategy, isQuickTab) {
    if (!Sync || syncBusy) return;
    syncBusy = true;
    updateSyncUI();

    const res = await Sync.pullDecks(pullTarget);
    syncBusy = false;

    if (!res.ok) {
      updateSyncUI();
      if (isQuickTab) {
        setSyncQuickStatus(res.error, true);
      }
      showToast(res.error);
      return;
    }

    const remoteDecks = res.payload && Array.isArray(res.payload.decks) ? res.payload.decks : [];
    const applyPull = function () {
      const summary = Sync.mergeRemoteDecks(state, res.payload, strategy);
      persistState({ skipAutoSync: true });
      if (strategy === 'replace') {
        syncDirty = false;
      }

      if (!isQuickTab) {
        syncConfig.gistId = res.gistId;
        syncConfig.lastSyncedAt = Date.now();
        Sync.saveConfig(syncConfig);
        restartAutoSyncInterval();
      } else {
        setSyncQuickStatus(
          '불러오기 완료 — 추가 ' + summary.added + '개, 업데이트 ' + summary.updated + '개 (총 ' + summary.total + '개 덱)',
          false
        );
      }

      updateSyncUI({ syncFormInputs: !isQuickTab });
      renderAll();
      closeModal('sync-modal');
      const delta = strategy === 'replace' ? '전체 덮어쓰기' : formatMergeDeltaSummary(summary);
      showToast(delta ? '온라인 덱을 불러왔습니다. (' + delta + ')' : '온라인 덱을 불러왔습니다.');
    };

    if (strategy === 'replace' && state.decks.length > 0) {
      updateSyncUI();
      openConfirmModal({
        title: '온라인 덱으로 전체 덮어쓰기',
        message: '현재 기기의 모든 덱(' + state.decks.length + '개)을 온라인 덱(' + remoteDecks.length + '개)으로 덮어쓸까요?',
        confirmText: '덮어쓰기',
        onConfirm: applyPull
      });
      return;
    }

    applyPull();
  }

  function handleSyncPull(source) {
    if (!Sync || syncBusy) return;
    if (source === 'quick') {
      const rawInput = dom['sync-quick-gist-input'].value.trim();
      const gistId = Sync.extractGistId(rawInput);
      if (!gistId) {
        setSyncQuickStatus('올바른 Gist ID 또는 공유 URL을 입력해 주세요.', true);
        showToast('올바른 Gist ID 또는 공유 URL을 입력해 주세요.');
        return;
      }
      const strategy = dom['sync-quick-strategy'].value;
      executePull({ gistId: gistId, token: syncConfig ? syncConfig.token : '' }, strategy, true);
      return;
    }

    const check = readCloudFormIntoConfig();
    if (!check.validGistFormat || !syncConfig.gistId) {
      showToast('불러올 Gist ID를 입력해 주세요.');
      return;
    }
    const strategy = dom['sync-merge-strategy'].value;
    executePull({ gistId: syncConfig.gistId, token: syncConfig.token }, strategy, false);
  }

  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      // 폴백 진행
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function handleCopyShareUrl() {
    readCloudFormIntoConfig();
    if (!syncConfig.gistId) {
      showToast('먼저 클라우드에 올리거나 Gist ID를 입력해 주세요.');
      return;
    }
    const shareUrl = Sync.buildShareUrl(syncConfig.gistId);
    if (!shareUrl) {
      showToast('공유 URL을 생성할 수 없습니다.');
      return;
    }
    const ok = await copyTextToClipboard(shareUrl);
    showToast(ok ? '읽기 전용 공유 링크를 복사했습니다.' : '클립보드 복사에 실패했습니다.');
  }

  async function handleCopyConnectCode() {
    readCloudFormIntoConfig();
    if (!syncConfig.token || !syncConfig.gistId) {
      showToast('토큰과 Gist ID가 모두 있어야 연결 코드를 만들 수 있습니다.');
      return;
    }
    const code = Sync.encodeConnectCode(syncConfig.token, syncConfig.gistId);
    const ok = await copyTextToClipboard(code);
    showToast(ok ? '양방향 연결 코드를 복사했습니다. (본인 기기 전용)' : '클립보드 복사에 실패했습니다.');
  }

  function handleApplyConnectCode() {
    const raw = dom['sync-connect-code-input'].value;
    const decoded = Sync.decodeConnectCode(raw);
    if (!decoded.ok) {
      showToast(decoded.error);
      return;
    }
    syncConfig.token = decoded.token;
    syncConfig.gistId = decoded.gistId;
    Sync.saveConfig(syncConfig);
    restartAutoSyncInterval();
    dom['sync-connect-code-input'].value = '';
    updateSyncUI({ syncFormInputs: true });
    showToast('연결 코드를 적용했습니다. 이제 불러오기/올리기를 사용할 수 있습니다.');
  }

  function handleSyncDisconnect() {
    openConfirmModal({
      title: '클라우드 연결 해제',
      message: '이 기기에 저장된 GitHub 토큰과 동기화 설정을 삭제할까요? (로컬 덱과 Gist 데이터는 유지됩니다)',
      confirmText: '연결 해제',
      onConfirm: function () {
        if (autoSyncTimer) {
          clearTimeout(autoSyncTimer);
          autoSyncTimer = null;
        }
        if (autoSyncIntervalTimer) {
          clearInterval(autoSyncIntervalTimer);
          autoSyncIntervalTimer = null;
        }
        syncDirty = false;
        initialPullPending = false;
        syncConfig = Sync.clearConfig().config;
        updateSyncUI({ syncFormInputs: true });
        showToast('클라우드 연결을 해제했습니다.');
      }
    });
  }

  /* =========================================================
     전체화면 프리젠테이션 모드
     ========================================================= */
  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function formatSecValue(sec) {
    const rounded = Math.round(Number(sec) * 10) / 10;
    return (rounded % 1 === 0 ? String(Math.round(rounded)) : rounded.toFixed(1)) + '초';
  }

  function getPresentationSettings() {
    const clean = Storage.sanitizePresentationSettings(state.settings && state.settings.presentation);
    state.settings.presentation = clean;
    return clean;
  }

  function setPresSetupStartFrom(mode) {
    presSetupStartFrom = mode === 'current' ? 'current' : 'first';
    dom['pres-start-first'].classList.toggle('active', presSetupStartFrom === 'first');
    dom['pres-start-current'].classList.toggle('active', presSetupStartFrom === 'current');
  }

  function syncPresPresetActiveStates() {
    const frontVal = Number(dom['pres-front-sec'].value);
    const backVal = Number(dom['pres-back-sec'].value);
    dom['presentation-setup-modal'].querySelectorAll('[data-pres-target]').forEach(function (btn) {
      const target = btn.getAttribute('data-pres-target');
      const sec = Number(btn.getAttribute('data-pres-sec'));
      const matched = target === 'front' ? frontVal === sec : backVal === sec;
      btn.classList.toggle('active', matched);
    });
  }

  function syncPresSetupFormUI() {
    const autoOn = Boolean(dom['pres-auto-advance-toggle'].checked);
    dom['pres-timing-group'].classList.toggle('is-disabled', !autoOn);
    dom['pres-front-sec'].disabled = !autoOn;
    dom['pres-back-sec'].disabled = !autoOn;
    dom['presentation-setup-modal'].querySelectorAll('[data-pres-target]').forEach(function (btn) {
      btn.disabled = !autoOn;
    });
  }

  function openPresentationSetupModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !deck.session || deck.session.order.length === 0) {
      showToast('프리젠테이션할 카드가 없습니다.');
      return;
    }

    const session = deck.session;
    const filterName = session.filterMode === 'unknown'
      ? '오답만'
      : (session.filterMode === 'bookmarked' ? '북마크' : '전체');
    const orderName = session.isShuffled ? '랜덤 섞기' : '원래 순서';
    const dirName = formatFaceOrderSummary(deck);
    dom['pres-setup-summary'].textContent =
      '대상: ' + filterName + ' · ' + orderName + ' · ' + dirName + ' · 총 ' + session.order.length + '장';

    const canStartCurrent = !session.isCompleted && session.index >= 0 && session.index < session.order.length;
    dom['pres-start-current'].disabled = !canStartCurrent;
    dom['pres-start-current'].textContent = canStartCurrent
      ? '현재 카드부터 (' + (session.index + 1) + '번)'
      : '현재 카드부터';

    const sideCount = getDeckSideCount(deck);
    dom['pres-front-label'].textContent = sideCount >= 3
      ? '출제면 / 빈칸 표시 시간 (초)'
      : (session.reverseMode ? '첫 번째 면(뒷면·출제) 표시 시간 (초)' : '앞면 표시 시간 (초)');
    dom['pres-back-label'].textContent = sideCount >= 3
      ? '정답 공개 / 나머지 면 표시 시간 (초)'
      : (session.reverseMode ? '두 번째 면(앞면·정답) 표시 시간 (초)' : '뒷면 표시 시간 (초)');

    const saved = getPresentationSettings();
    dom['pres-front-sec'].value = String(saved.frontSec);
    dom['pres-back-sec'].value = String(saved.backSec);
    dom['pres-auto-advance-toggle'].checked = saved.autoAdvance;
    dom['pres-auto-tts-toggle'].checked = saved.autoTts && TTS.isSupported();
    dom['pres-loop-toggle'].checked = saved.loop;

    setPresSetupStartFrom(canStartCurrent && saved.startFrom === 'current' ? 'current' : 'first');
    syncPresSetupFormUI();
    syncPresPresetActiveStates();
    openModal('presentation-setup-modal');
  }

  function enterPresentationFullscreen() {
    const el = dom['presentation-overlay'];
    if (!el) return;
    try {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (typeof req === 'function') {
        const result = req.call(el);
        if (result && typeof result.catch === 'function') {
          result.catch(function () {
            // 미지원 또는 차단 시 전체화면 오버레이 폴백 유지
          });
        }
      }
    } catch (err) {
      // 오버레이 폴백 유지
    }
  }

  function stopPresentationTimer() {
    if (presentation.rafId !== null) {
      cancelAnimationFrame(presentation.rafId);
      presentation.rafId = null;
    }
    presentation.lastTick = 0;
  }

  function updatePresentationTimerUI() {
    const fill = dom['pres-timer-fill'];
    const label = dom['pres-timer-label'];
    if (!fill || !label) return;

    if (presentation.isFinished) {
      fill.style.width = '0%';
      label.textContent = '완료';
      return;
    }

    if (!presentation.autoAdvance) {
      fill.style.width = '100%';
      label.textContent = '수동 모드';
      return;
    }

    const total = Math.max(1, presentation.stepDurationMs);
    const ratio = Math.max(0, Math.min(1, presentation.remainingMs / total));
    fill.style.width = (ratio * 100).toFixed(2) + '%';
    const secText = (Math.max(0, presentation.remainingMs) / 1000).toFixed(1) + '초';
    label.textContent = presentation.paused ? '일시정지 · ' + secText : secText;
  }

  function startPresentationTimer() {
    stopPresentationTimer();
    if (!presentation.active || presentation.isFinished || !presentation.autoAdvance || presentation.paused) {
      updatePresentationTimerUI();
      return;
    }

    presentation.lastTick = performance.now();
    updatePresentationTimerUI();

    function tick(now) {
      if (!presentation.active || presentation.isFinished || !presentation.autoAdvance || presentation.paused) {
        presentation.rafId = null;
        return;
      }
      const rawDelta = now - presentation.lastTick;
      presentation.lastTick = now;
      // 탭 비활성 후 복귀 시 급격한 스킵 방지
      const delta = Math.max(0, Math.min(rawDelta, 250));
      presentation.remainingMs -= delta;

      if (presentation.remainingMs <= 0) {
        presentation.remainingMs = 0;
        presentation.rafId = null;
        updatePresentationTimerUI();
        TTS.stop();
        dom['btn-pres-tts'].classList.remove('speaking');
        nextPresentationStep();
        return;
      }

      updatePresentationTimerUI();
      presentation.rafId = requestAnimationFrame(tick);
    }

    presentation.rafId = requestAnimationFrame(tick);
  }

  function triggerPresCardAnimation(kind) {
    const el = dom['pres-card'];
    if (!el) return;
    const cls = kind === 'flip' ? 'anim-flip' : 'anim-reveal';
    el.classList.remove('anim-reveal', 'anim-flip');
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        el.classList.add(cls);
      });
    } else {
      el.classList.add(cls);
    }
  }

  function getPresentationDeckAndCard() {
    const deck = state.decks.find(function (d) { return d.id === presentation.deckId; }) || Storage.getActiveDeck(state);
    if (!deck) return { deck: null, card: null };
    const cardId = presentation.order[presentation.index];
    const card = cardId ? Storage.getCardById(deck, cardId) : null;
    return { deck: deck, card: card };
  }

  function buildPresentationSteps(deck, card) {
    if (!deck || !card) return [];
    const activeSides = getActiveSideIndices(deck, card);
    const steps = [];
    for (let i = 0; i < activeSides.length; i++) {
      const sideIdx = activeSides[i];
      const clozeResult = getClozeForSide(deck, card, sideIdx);
      if (clozeResult && clozeResult.hasMatch) {
        steps.push({ sideIdx: sideIdx, clozeRevealed: false, isPrompt: true });
        steps.push({ sideIdx: sideIdx, clozeRevealed: true, isPrompt: false });
      } else {
        steps.push({ sideIdx: sideIdx, clozeRevealed: false, isPrompt: i === 0 });
      }
    }
    return steps;
  }

  function updatePresentationControlsUI() {
    dom['presentation-overlay'].classList.toggle('is-manual', !presentation.autoAdvance);

    if (presentation.autoAdvance) {
      dom['btn-pres-mode-toggle'].textContent =
        '자동 · 앞 ' + formatSecValue(presentation.frontSec) + ' / 뒤 ' + formatSecValue(presentation.backSec);
      dom['btn-pres-mode-toggle'].classList.add('active');
    } else {
      dom['btn-pres-mode-toggle'].textContent = '수동 넘김 (클릭하여 자동 전환)';
      dom['btn-pres-mode-toggle'].classList.remove('active');
    }

    if (presentation.isFinished) {
      dom['btn-pres-play-pause'].textContent = '↺ 다시 시작';
      dom['btn-pres-play-pause'].title = '처음부터 다시 시작 (Space)';
      dom['btn-pres-prev'].disabled = presentation.order.length === 0;
      dom['btn-pres-next'].disabled = true;
      return;
    }

    dom['btn-pres-prev'].disabled = presentation.index === 0 && presentation.stepIndex === 0;
    dom['btn-pres-next'].disabled = false;

    if (!presentation.autoAdvance) {
      dom['btn-pres-play-pause'].textContent = '▶ 다음 단계';
      dom['btn-pres-play-pause'].title = '다음 단계 (Space)';
    } else if (presentation.paused) {
      dom['btn-pres-play-pause'].textContent = '▶ 재생';
      dom['btn-pres-play-pause'].title = '재개 (Space)';
    } else {
      dom['btn-pres-play-pause'].textContent = '⏸ 일시정지';
      dom['btn-pres-play-pause'].title = '일시정지 (Space)';
    }
  }

  function speakPresentationCurrentSide() {
    if (!presentation.active || presentation.isFinished || !TTS.isSupported()) return;
    const ref = getPresentationDeckAndCard();
    if (!ref.card || !ref.deck) return;

    const step = presentation.steps[presentation.stepIndex];
    if (!step) return;
    const sides = getCardSides(ref.deck, ref.card);
    const clozeResult = getClozeForSide(ref.deck, ref.card, step.sideIdx);
    const lang = resolveTtsLangForSide(step.sideIdx);
    const text = (clozeResult && clozeResult.hasMatch && !step.clozeRevealed && Cloze)
      ? Cloze.buildClozeTtsText(clozeResult, false, lang === 'auto' ? TTS.detectLang(sides[step.sideIdx]) : lang)
      : (sides[step.sideIdx] || '');

    dom['btn-pres-tts'].classList.add('speaking');
    TTS.speak(text, {
      lang: lang,
      rate: state.settings.ttsRate,
      onEnd: function () {
        if (dom['btn-pres-tts']) dom['btn-pres-tts'].classList.remove('speaking');
      }
    });
  }

  function togglePresentationBookmark() {
    if (!presentation.active || presentation.isFinished) return;
    const ref = getPresentationDeckAndCard();
    if (!ref.deck || !ref.card) return;

    ref.card.bookmarked = !ref.card.bookmarked;
    ref.deck.updatedAt = Date.now();
    persistState();

    dom['btn-pres-bookmark'].textContent = ref.card.bookmarked ? '★' : '☆';
    dom['btn-pres-bookmark'].classList.toggle('bookmarked', ref.card.bookmarked);
  }

  function renderPresentationStep(animKind, shouldSpeak) {
    if (!presentation.active) return;

    stopPresentationTimer();
    TTS.stop();
    dom['btn-pres-tts'].classList.remove('speaking');

    const ref = getPresentationDeckAndCard();
    if (!ref.deck) {
      exitPresentation();
      return;
    }

    dom['pres-deck-title'].textContent = ref.deck.name;

    if (presentation.isFinished) {
      dom['pres-card'].classList.add('hidden');
      dom['pres-complete'].classList.remove('hidden');
      dom['presentation-overlay'].classList.remove('is-back');
      dom['pres-progress-text'].textContent = presentation.order.length + ' / ' + presentation.order.length;
      dom['pres-face-badge'].textContent = '완료';
      dom['pres-face-badge'].className = 'face-badge front';
      dom['pres-reverse-badge'].textContent = presentation.faceOrderBadge;
      dom['pres-reverse-badge'].classList.toggle('hidden', !presentation.faceOrderBadge);
      dom['btn-pres-bookmark'].disabled = true;
      dom['btn-pres-tts'].disabled = true;
      if (dom['btn-pres-chunk-gloss']) dom['btn-pres-chunk-gloss'].classList.add('hidden');
      dom['pres-complete-desc'].textContent = '총 ' + presentation.order.length + '장의 카드를 모두 확인했습니다.';
      updatePresentationControlsUI();
      updatePresentationTimerUI();
      return;
    }

    if (!ref.card) {
      exitPresentation();
      return;
    }

    if (!Array.isArray(presentation.steps) || presentation.steps.length === 0) {
      presentation.steps = buildPresentationSteps(ref.deck, ref.card);
    }
    const safeStepIdx = Math.max(0, Math.min(presentation.steps.length - 1, presentation.stepIndex));
    presentation.stepIndex = safeStepIdx;
    const step = presentation.steps[safeStepIdx];

    dom['pres-complete'].classList.add('hidden');
    dom['pres-card'].classList.remove('hidden');
    dom['btn-pres-bookmark'].disabled = false;
    dom['btn-pres-tts'].disabled = false;

    const sideCount = getDeckSideCount(ref.deck);
    const sideLabels = getDeckSideLabels(ref.deck);
    const sides = getCardSides(ref.deck, ref.card);
    const visibleText = sides[step.sideIdx] || '';
    const clozeResult = getClozeForSide(ref.deck, ref.card, step.sideIdx);
    const hasCloze = Boolean(clozeResult && clozeResult.hasMatch);
    const isBackVisual = !step.isPrompt;

    dom['pres-progress-text'].textContent = (presentation.index + 1) + ' / ' + presentation.order.length;
    if (sideCount >= 3) {
      const clozeTag = hasCloze ? (step.clozeRevealed ? ' · 정답 공개' : ' · 빈칸') : '';
      dom['pres-face-badge'].textContent = (step.sideIdx + 1) + '/' + sideCount + ' · ' + sideLabels[step.sideIdx] + clozeTag;
      dom['pres-watermark'].setAttribute('data-letter', String(step.sideIdx + 1));
    } else {
      dom['pres-face-badge'].textContent = (isBackVisual ? 'A · ' : 'Q · ') + sideLabels[step.sideIdx];
      dom['pres-watermark'].setAttribute('data-letter', isBackVisual ? 'A' : 'Q');
    }
    dom['pres-face-badge'].className = 'face-badge ' + (isBackVisual ? 'back' : 'front');
    dom['pres-reverse-badge'].textContent = presentation.faceOrderBadge;
    dom['pres-reverse-badge'].classList.toggle('hidden', !presentation.faceOrderBadge);

    dom['pres-card'].classList.toggle('is-back', isBackVisual);
    dom['presentation-overlay'].classList.toggle('is-back', isBackVisual);

    dom['btn-pres-bookmark'].textContent = ref.card.bookmarked ? '★' : '☆';
    dom['btn-pres-bookmark'].classList.toggle('bookmarked', ref.card.bookmarked);

    renderPresentationCardFace(ref.deck, ref.card, step);

    if (animKind) {
      triggerPresCardAnimation(animKind);
    }

    const sec = step.isPrompt ? presentation.frontSec : presentation.backSec;
    presentation.stepDurationMs = sec * 1000;
    presentation.remainingMs = presentation.stepDurationMs;

    updatePresentationControlsUI();
    updatePresentationTimerUI();

    if (shouldSpeak && presentation.autoTts && !presentation.paused) {
      speakPresentationCurrentSide();
    }

    if (presentation.autoAdvance && !presentation.paused) {
      startPresentationTimer();
    }
  }

  function startPresentationFromSetup() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !deck.session || deck.session.order.length === 0) {
      closeModal('presentation-setup-modal');
      showToast('프리젠테이션할 카드가 없습니다.');
      return;
    }

    const nextSettings = Storage.sanitizePresentationSettings({
      frontSec: dom['pres-front-sec'].value,
      backSec: dom['pres-back-sec'].value,
      autoAdvance: dom['pres-auto-advance-toggle'].checked,
      autoTts: dom['pres-auto-tts-toggle'].checked && TTS.isSupported(),
      loop: dom['pres-loop-toggle'].checked,
      startFrom: presSetupStartFrom
    });

    state.settings.presentation = nextSettings;
    persistState({ skipAutoSync: true });
    closeModal('presentation-setup-modal');

    const startIndex = nextSettings.startFrom === 'current' && !deck.session.isCompleted
      ? Math.max(0, Math.min(deck.session.index, deck.session.order.length - 1))
      : 0;

    presentation.active = true;
    presentation.deckId = deck.id;
    presentation.order = deck.session.order.slice();
    presentation.reverseMode = Boolean(deck.session.reverseMode);
    presentation.faceOrderBadge = formatFaceOrderBadge(deck);
    presentation.index = startIndex;
    const firstCard = Storage.getCardById(deck, presentation.order[startIndex]);
    presentation.steps = buildPresentationSteps(deck, firstCard);
    presentation.stepIndex = 0;
    presentation.paused = false;
    presentation.isFinished = false;
    presentation.autoAdvance = nextSettings.autoAdvance;
    presentation.frontSec = nextSettings.frontSec;
    presentation.backSec = nextSettings.backSec;
    presentation.autoTts = nextSettings.autoTts;
    presentation.loop = nextSettings.loop;
    presentation.usedFullscreen = false;

    TTS.stop();
    dom['presentation-overlay'].classList.remove('hidden');
    enterPresentationFullscreen();
    renderPresentationStep('reveal', true);
  }

  function nextPresentationStep() {
    if (!presentation.active || presentation.isFinished) return;
    const ref = getPresentationDeckAndCard();
    if (ref.deck && ref.card && presentation.stepIndex < presentation.steps.length - 1) {
      const prevStep = presentation.steps[presentation.stepIndex];
      presentation.stepIndex += 1;
      const nextStep = presentation.steps[presentation.stepIndex];
      const anim = prevStep && nextStep && prevStep.sideIdx === nextStep.sideIdx ? null : 'flip';
      renderPresentationStep(anim, true);
      return;
    }

    if (presentation.index < presentation.order.length - 1) {
      presentation.index += 1;
      const nextRef = getPresentationDeckAndCard();
      presentation.steps = buildPresentationSteps(nextRef.deck, nextRef.card);
      presentation.stepIndex = 0;
      renderPresentationStep('reveal', true);
      return;
    }

    if (presentation.loop) {
      presentation.index = 0;
      const firstRef = getPresentationDeckAndCard();
      presentation.steps = buildPresentationSteps(firstRef.deck, firstRef.card);
      presentation.stepIndex = 0;
      renderPresentationStep('reveal', true);
      return;
    }

    presentation.isFinished = true;
    renderPresentationStep(null, false);
  }

  function prevPresentationStep() {
    if (!presentation.active || presentation.order.length === 0) return;

    if (presentation.isFinished) {
      presentation.isFinished = false;
      presentation.index = presentation.order.length - 1;
      const lastRef = getPresentationDeckAndCard();
      presentation.steps = buildPresentationSteps(lastRef.deck, lastRef.card);
      presentation.stepIndex = Math.max(0, presentation.steps.length - 1);
      renderPresentationStep('reveal', true);
      return;
    }

    if (presentation.stepIndex > 0) {
      const curStep = presentation.steps[presentation.stepIndex];
      presentation.stepIndex -= 1;
      const prevStep = presentation.steps[presentation.stepIndex];
      const anim = curStep && prevStep && curStep.sideIdx === prevStep.sideIdx ? null : 'flip';
      renderPresentationStep(anim, true);
      return;
    }

    if (presentation.index > 0) {
      presentation.index -= 1;
      const prevRef = getPresentationDeckAndCard();
      presentation.steps = buildPresentationSteps(prevRef.deck, prevRef.card);
      presentation.stepIndex = Math.max(0, presentation.steps.length - 1);
      renderPresentationStep('reveal', true);
    }
  }

  function restartPresentation() {
    if (!presentation.active || presentation.order.length === 0) return;
    presentation.index = 0;
    const firstRef = getPresentationDeckAndCard();
    presentation.steps = buildPresentationSteps(firstRef.deck, firstRef.card);
    presentation.stepIndex = 0;
    presentation.paused = false;
    presentation.isFinished = false;
    renderPresentationStep('reveal', true);
  }

  function togglePresentationPlayPause() {
    if (!presentation.active) return;

    if (presentation.isFinished) {
      restartPresentation();
      return;
    }

    if (!presentation.autoAdvance) {
      nextPresentationStep();
      return;
    }

    presentation.paused = !presentation.paused;
    if (presentation.paused) {
      stopPresentationTimer();
      TTS.stop();
      dom['btn-pres-tts'].classList.remove('speaking');
    } else {
      startPresentationTimer();
    }
    updatePresentationControlsUI();
    updatePresentationTimerUI();
  }

  function togglePresentationModeInline() {
    if (!presentation.active) return;

    presentation.autoAdvance = !presentation.autoAdvance;
    presentation.paused = false;
    state.settings.presentation = Storage.sanitizePresentationSettings({
      frontSec: presentation.frontSec,
      backSec: presentation.backSec,
      autoAdvance: presentation.autoAdvance,
      autoTts: presentation.autoTts,
      loop: presentation.loop,
      startFrom: getPresentationSettings().startFrom
    });
    persistState({ skipAutoSync: true });

    if (presentation.autoAdvance && !presentation.isFinished) {
      const step = presentation.steps[presentation.stepIndex];
      const sec = step && !step.isPrompt ? presentation.backSec : presentation.frontSec;
      presentation.stepDurationMs = sec * 1000;
      presentation.remainingMs = presentation.stepDurationMs;
      startPresentationTimer();
    } else {
      stopPresentationTimer();
    }
    updatePresentationControlsUI();
    updatePresentationTimerUI();
  }

  function exitPresentation(options) {
    if (!presentation.active) return;
    const opts = options || {};

    stopPresentationTimer();
    TTS.stop();
    dom['btn-pres-tts'].classList.remove('speaking');

    presentation.active = false;
    presentation.paused = false;
    presentation.isFinished = false;
    presentation.usedFullscreen = false;
    dom['presentation-overlay'].classList.add('hidden');
    dom['presentation-overlay'].classList.remove('is-back', 'is-manual');

    if (!opts.fromFullscreenExit && getFullscreenElement() === dom['presentation-overlay']) {
      try {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof exitFn === 'function') {
          const res = exitFn.call(document);
          if (res && typeof res.catch === 'function') {
            res.catch(function () {});
          }
        }
      } catch (err) {
        // 무시
      }
    }

    renderAll();
    if (dom['btn-presentation'] && !dom['btn-presentation'].disabled) {
      dom['btn-presentation'].focus();
    }
  }

  /* =========================================================
     카드 인쇄 / PDF 저장 모달 & 실시간 미리보기
     ========================================================= */
  const PRINT_MODE_DESCRIPTIONS = {
    duplex: '홀수쪽에 앞면, 짝수쪽에 뒷면을 자동 미러링 배치해 양면 인쇄 후 재단할 수 있습니다.',
    folding: '한 카드 안에 앞·뒷면을 나란히 배치해 잘라서 반으로 접어 쓰는 플래시카드입니다.',
    sheet: '앞면과 뒷면을 한눈에 나란히 보는 단어장·학습지 표 형식으로 출력합니다.',
    practice: 'A4 가로 용지에 선택한 면의 데이터를 첫 칸에 넣고, 오른쪽에 필기용 빈칸 8개(총 9열)를 배치합니다.'
  };

  function populatePrintPracticeSideOptions(deck, selectedSide) {
    const labels = Storage.getDeckSideLabels(deck);
    const select = dom['print-practice-side'];
    select.innerHTML = '';
    labels.forEach(function (label, idx) {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = (idx + 1) + '면 · ' + label;
      select.appendChild(opt);
    });
    const fallback = Math.min(1, labels.length - 1);
    const parsed = (selectedSide === undefined || selectedSide === null || selectedSide === '')
      ? fallback
      : Number(selectedSide);
    const safeSide = Number.isFinite(parsed) && parsed >= 0
      ? Math.min(labels.length - 1, Math.floor(parsed))
      : fallback;
    select.value = String(safeSide);
    return safeSide;
  }

  function syncPrintPracticePresetButtons() {
    if (!draftPrintSettings) return;
    dom['print-modal'].querySelectorAll('[data-print-practice-rows]').forEach(function (btn) {
      const active = Number(btn.getAttribute('data-print-practice-rows')) === Number(draftPrintSettings.practiceRows);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function populatePrintFilterOptions(deck, selectedFilter) {
    const counts = Storage.getDeckCounts(deck);
    const options = [
      { value: 'all', label: '전체 카드 (' + counts.total + '장)' },
      { value: 'unknown', label: '오답만 · 몰라요 (' + counts.unknown + '장)' },
      { value: 'bookmarked', label: '북마크만 (' + counts.bookmarked + '장)' },
      { value: 'unseen', label: '미체크만 (' + counts.unseen + '장)' },
      { value: 'known', label: '알아요만 (' + counts.known + '장)' }
    ];
    const select = dom['print-filter-select'];
    select.innerHTML = '';
    options.forEach(function (opt) {
      const el = document.createElement('option');
      el.value = opt.value;
      el.textContent = opt.label;
      select.appendChild(el);
    });
    select.value = selectedFilter || 'all';
  }

  function syncPrintModalUI() {
    if (!draftPrintSettings) return;
    const mode = draftPrintSettings.mode;
    const cols = draftPrintSettings.columns;
    const isPractice = mode === 'practice';

    dom['print-modal'].querySelectorAll('[data-print-mode]').forEach(function (btn) {
      const active = btn.getAttribute('data-print-mode') === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    dom['print-mode-desc'].textContent = PRINT_MODE_DESCRIPTIONS[mode] || '';
    dom['print-flip-row'].classList.toggle('hidden', mode !== 'duplex');
    dom['print-col-row'].classList.toggle('hidden', isPractice);
    dom['print-density-row'].classList.toggle('hidden', isPractice);
    dom['print-checks-row'].classList.toggle('hidden', isPractice);
    dom['print-practice-options'].classList.toggle('hidden', !isPractice);
    dom['print-preview-title'].textContent = isPractice ? 'A4 가로 실시간 미리보기' : 'A4 세로 실시간 미리보기';

    dom['print-modal'].querySelectorAll('[data-print-flip]').forEach(function (btn) {
      const active = btn.getAttribute('data-print-flip') === draftPrintSettings.flipEdge;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (!isPractice) {
      dom['btn-print-col-2'].textContent = mode === 'sheet' ? '1단 (2열)' : '2열';
      dom['btn-print-col-4'].textContent = mode === 'sheet' ? '2단 (4열)' : '4열';
      dom['print-modal'].querySelectorAll('[data-print-columns]').forEach(function (btn) {
        const active = Number(btn.getAttribute('data-print-columns')) === cols;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      const largeSpec = Print.getGridSpec(mode, cols, 'large');
      const medSpec = Print.getGridSpec(mode, cols, 'medium');
      const compactSpec = Print.getGridSpec(mode, cols, 'compact');
      dom['btn-print-density-large'].textContent = largeSpec.shortLabel;
      dom['btn-print-density-medium'].textContent = medSpec.shortLabel;
      dom['btn-print-density-compact'].textContent = compactSpec.shortLabel;

      dom['print-modal'].querySelectorAll('[data-print-density]').forEach(function (btn) {
        const active = btn.getAttribute('data-print-density') === draftPrintSettings.density;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    dom['print-practice-side'].value = String(draftPrintSettings.practiceSide);
    if (document.activeElement !== dom['print-practice-rows']) {
      dom['print-practice-rows'].value = String(draftPrintSettings.practiceRows);
    }
    syncPrintPracticePresetButtons();

    dom['print-show-guides'].checked = Boolean(draftPrintSettings.showGuides);
    dom['print-show-meta'].checked = Boolean(draftPrintSettings.showMeta);
  }

  function renderPrintPreview() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !draftPrintSettings) return;

    const preview = Print.buildPreviewPages(deck, draftPrintSettings, printPreviewSpreadIndex);
    printPreviewSpreadIndex = preview.spreadIndex;

    const stage = dom['print-preview-stage'];
    stage.innerHTML = '';
    stage.appendChild(preview.element);
    if (draftPrintSettings.mode === 'practice') {
      Print.fitPreviewPracticeTexts(stage);
    }

    dom['print-summary-badge'].textContent = preview.cardCount + '장 · 총 ' + preview.totalPages + '쪽';
    dom['print-preview-label'].textContent = preview.rangeLabel;
    dom['btn-print-preview-prev'].disabled = preview.totalSpreads <= 1 || preview.spreadIndex <= 0;
    dom['btn-print-preview-next'].disabled = preview.totalSpreads <= 1 || preview.spreadIndex >= preview.totalSpreads - 1;
    dom['btn-print-execute'].disabled = preview.cardCount === 0;
  }

  function openPrintModal() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || deck.cards.length === 0) {
      showToast('출력할 카드가 있는 덱을 먼저 선택해 주세요.');
      return;
    }

    draftPrintSettings = Storage.sanitizePrintSettings(state.settings.print);
    printPreviewSpreadIndex = 0;
    populatePrintFilterOptions(deck, draftPrintSettings.filter);
    draftPrintSettings.practiceSide = populatePrintPracticeSideOptions(deck, draftPrintSettings.practiceSide);
    syncPrintModalUI();
    openModal('print-modal');
    renderPrintPreview();
  }

  function applyPrintPageOrientation(isLandscape) {
    let styleEl = document.getElementById('print-dynamic-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'print-dynamic-page-style';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = isLandscape
      ? '@page { size: A4 landscape; margin: 10mm; }'
      : '@page { size: A4 portrait; margin: 10mm; }';
    if (dom['print-root']) {
      dom['print-root'].setAttribute('data-orientation', isLandscape ? 'landscape' : 'portrait');
    }
  }

  function buildPrintPdfTitle(deck) {
    const rawName = deck && typeof deck.name === 'string' ? deck.name.trim() : '';
    const safeName = rawName.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim();
    return safeName || '플래시카드';
  }

  function applyPrintDocumentTitle(deck) {
    if (printDocumentTitleBackup === null) {
      printDocumentTitleBackup = document.title;
    }
    document.title = buildPrintPdfTitle(deck);
  }

  function restorePrintDocumentTitle() {
    if (printDocumentTitleBackup !== null) {
      document.title = printDocumentTitleBackup;
      printDocumentTitleBackup = null;
    }
  }

  function clearPrintRoot() {
    if (dom['print-root']) {
      dom['print-root'].innerHTML = '';
      dom['print-root'].removeAttribute('data-orientation');
    }
    const styleEl = document.getElementById('print-dynamic-page-style');
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
    restorePrintDocumentTitle();
  }

  function executePrint() {
    const deck = Storage.getActiveDeck(state);
    if (!deck || !draftPrintSettings) return;

    const nextSettings = Storage.sanitizePrintSettings(draftPrintSettings);
    const items = Print.filterCardsForPrint(deck, nextSettings.filter);
    if (items.length === 0) {
      showToast('선택한 조건에 출력할 카드가 없습니다.');
      return;
    }

    state.settings.print = nextSettings;
    persistState({ skipAutoSync: true });

    clearPrintRoot();
    applyPrintPageOrientation(nextSettings.mode === 'practice');
    dom['print-root'].appendChild(Print.buildPrintDocumentFragment(deck, nextSettings));
    applyPrintDocumentTitle(deck);
    window.print();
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
    dom['btn-collapse-sidebar'].addEventListener('click', function () {
      setSidebarCollapsed(true, true);
    });
    dom['btn-expand-sidebar'].addEventListener('click', function () {
      setSidebarCollapsed(false, true);
    });

    dom['btn-new-deck'].addEventListener('click', function () {
      closeSidebar();
      openImportModal('new-deck');
    });

    dom['btn-new-folder'].addEventListener('click', function () {
      closeSidebar();
      openFolderModal(null);
    });

    dom['btn-toast-undo'].addEventListener('click', handleUndoToast);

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
    dom['btn-empty-sync'].addEventListener('click', function () {
      openSyncModal('pull');
    });

    // 상단 탭 & 설정
    dom['tab-study'].addEventListener('click', function () {
      currentTab = 'study';
      renderAll();
    });
    dom['tab-manage'].addEventListener('click', function () {
      cancelQuizAutoAdvance();
      TTS.stop();
      stopMatchTimer();
      matchGame.active = false;
      quizSession = null;
      activeActivity = 'cards';
      currentTab = 'manage';
      renderAll();
    });

    // 단어 세트 나누기 드롭다운 & 직접 입력(n개씩)
    if (dom['study-set-size']) {
      dom['study-set-size'].addEventListener('change', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const val = dom['study-set-size'].value;
        if (val === 'custom') {
          studySetCustomActive = true;
          if (dom['study-set-custom-wrap']) {
            dom['study-set-custom-wrap'].classList.remove('hidden');
          }
          if (dom['study-set-custom-input']) {
            dom['study-set-custom-input'].value = deck.session.setSize > 0 ? String(deck.session.setSize) : '';
            dom['study-set-custom-input'].focus();
            dom['study-set-custom-input'].select();
          }
          return;
        }
        studySetCustomActive = false;
        applyStudySetSize(deck, Number(val) || 0);
      });
    }
    if (dom['study-set-custom-input']) {
      dom['study-set-custom-input'].addEventListener('input', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const raw = dom['study-set-custom-input'].value.trim();
        if (!raw) return;
        const n = Math.floor(Number(raw));
        if (Number.isFinite(n) && n >= 1) {
          applyStudySetSize(deck, n);
        }
      });
      dom['study-set-custom-input'].addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          dom['study-set-custom-input'].blur();
        }
      });
      dom['study-set-custom-input'].addEventListener('blur', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const raw = dom['study-set-custom-input'].value.trim();
        const n = Math.floor(Number(raw));
        if (!raw || !Number.isFinite(n) || n < 1) {
          if (deck.session.setSize > 0) {
            dom['study-set-custom-input'].value = String(deck.session.setSize);
          } else {
            studySetCustomActive = false;
            renderStudySetControls(deck);
          }
        }
      });
    }
    if (dom['study-set-index']) {
      dom['study-set-index'].addEventListener('change', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        deck.session.setIndex = Number(dom['study-set-index'].value) || 0;
        Storage.rebuildSessionOrder(deck, { shuffle: Boolean(deck.session.isShuffled) });
        deck.updatedAt = Date.now();
        persistState();
        if (activeActivity === 'match') {
          startMatchMode();
        } else if (activeActivity === 'meaning' || activeActivity === 'cloze' || activeActivity === 'test') {
          startQuizMode(activeActivity);
        } else {
          renderStudyView(deck);
          maybeAutoSpeakCardSide();
        }
        renderSidebar();
      });
    }

    // 4종 학습 모드 런처 & 문항 수 드롭다운
    ['meaning', 'cloze', 'test'].forEach(function (mKey) {
      const sel = dom['quiz-count-' + mKey];
      const settingKey = mKey + 'Count';
      if (sel) {
        sel.addEventListener('change', function () {
          state.settings.quiz[settingKey] = Number(sel.value);
          persistState({ skipAutoSync: true });
        });
      }
    });
    if (dom['btn-mode-meaning']) {
      dom['btn-mode-meaning'].addEventListener('click', function () { startQuizMode('meaning'); });
    }
    if (dom['btn-mode-cloze']) {
      dom['btn-mode-cloze'].addEventListener('click', function () { startQuizMode('cloze'); });
    }
    if (dom['btn-mode-match']) {
      dom['btn-mode-match'].addEventListener('click', startMatchMode);
    }
    if (dom['btn-mode-test']) {
      dom['btn-mode-test'].addEventListener('click', function () { startQuizMode('test'); });
    }

    // 퀴즈 스테이지 컨트롤
    dom['btn-activity-exit'].addEventListener('click', exitActivity);
    dom['btn-quiz-done-exit'].addEventListener('click', exitActivity);
    dom['btn-quiz-next'].addEventListener('click', advanceQuiz);
    if (dom['btn-quiz-auto-tts']) {
      dom['btn-quiz-auto-tts'].addEventListener('click', function () {
        const nextEnabled = !isQuizAutoTtsEnabled();
        state.settings.quiz.autoTts = nextEnabled;
        persistState({ skipAutoSync: true });
        syncQuizAutoTtsUI();
        syncMatchTtsUI();
        if (!nextEnabled) {
          cancelQuizAutoAdvance();
          TTS.stop();
          if (quizSession && !quizSession.finished && dom['btn-quiz-next']) {
            dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(quizSession);
          }
          showToast('퀴즈 자동 발음을 껐습니다.');
        } else {
          showToast('퀴즈 자동 발음을 켰습니다.');
          const curQ = quizSession && !quizSession.finished && !quizSession.answered
            ? quizSession.questions[quizSession.index]
            : null;
          if (curQ && curQ.type === 'meaning') {
            speakQuizQuestionAudio(curQ, { autoAdvance: false });
          }
        }
      });
    }
    if (dom['btn-quiz-tts']) {
      dom['btn-quiz-tts'].addEventListener('click', function () {
        if (!quizSession || quizSession.finished) return;
        const q = quizSession.questions[quizSession.index];
        if (q && (q.type === 'meaning' || (q.type === 'cloze' && quizSession.answered))) {
          speakQuizQuestionAudio(q, { autoAdvance: false });
          if (quizSession.answered && dom['btn-quiz-next']) {
            dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(quizSession);
          }
        }
      });
    }
    if (dom['btn-quiz-submit']) {
      dom['btn-quiz-submit'].addEventListener('click', function () {
        submitQuizTypedAnswer(false);
      });
    }
    if (dom['btn-quiz-giveup']) {
      dom['btn-quiz-giveup'].addEventListener('click', function () {
        submitQuizTypedAnswer(true);
      });
    }
    if (dom['quiz-typed-input']) {
      dom['quiz-typed-input'].addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          submitQuizTypedAnswer(false);
        }
      });
    }
    dom['btn-quiz-restart'].addEventListener('click', function () {
      if (quizSession) startQuizMode(quizSession.mode);
    });
    dom['btn-quiz-retry-wrong'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || !quizSession || quizSession.wrongItems.length === 0) return;
      const wrongIds = new Set(quizSession.wrongItems.map(function (w) { return w.question.cardId; }));
      const retryCards = deck.cards.filter(function (c) { return wrongIds.has(c.id); });
      startQuizMode(quizSession.mode, retryCards);
    });
    dom['btn-quiz-study-bookmarked'].addEventListener('click', function () {
      setFilterMode('bookmarked', false);
    });
    dom['btn-quiz-mark-unknown'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || !quizSession || quizSession.wrongItems.length === 0) return;
      const wrongIds = quizSession.wrongItems.map(function (w) { return w.question.cardId; });
      const count = Storage.bulkUpdateCardStatus(deck, wrongIds, 'unknown');
      if (count > 0) {
        persistState();
        showToast(count + "장의 오답 카드를 '몰라요'로 체크했습니다.");
      }
    });
    dom['quiz-from-side'].addEventListener('change', function () {
      if (!quizSession || quizSession.mode !== 'meaning') return;
      const nextFrom = Number(dom['quiz-from-side'].value) || 0;
      if (nextFrom === state.settings.quiz.meaningToSide) {
        state.settings.quiz.meaningToSide = state.settings.quiz.meaningFromSide;
      }
      state.settings.quiz.meaningFromSide = nextFrom;
      persistState({ skipAutoSync: true });
      startQuizMode('meaning');
    });
    dom['quiz-to-side'].addEventListener('change', function () {
      if (!quizSession || quizSession.mode !== 'meaning') return;
      const nextTo = Number(dom['quiz-to-side'].value) || 0;
      if (nextTo === state.settings.quiz.meaningFromSide) {
        state.settings.quiz.meaningFromSide = state.settings.quiz.meaningToSide;
      }
      state.settings.quiz.meaningToSide = nextTo;
      persistState({ skipAutoSync: true });
      startQuizMode('meaning');
    });

    // 짝 맞추기 스테이지 컨트롤
    dom['btn-match-done-exit'].addEventListener('click', exitActivity);
    dom['btn-match-restart'].addEventListener('click', startMatchMode);
    dom['btn-match-play-again'].addEventListener('click', startMatchMode);
    if (dom['btn-match-auto-tts']) {
      dom['btn-match-auto-tts'].addEventListener('click', function () {
        const nextEnabled = !isQuizAutoTtsEnabled();
        state.settings.quiz.autoTts = nextEnabled;
        persistState({ skipAutoSync: true });
        syncMatchTtsUI();
        syncQuizAutoTtsUI();
        if (!nextEnabled) {
          TTS.stop();
          showToast('자동 발음을 껐습니다.');
        } else {
          showToast('자동 발음을 켰습니다.');
        }
      });
    }
    if (dom['btn-match-tts']) {
      dom['btn-match-tts'].addEventListener('click', function () {
        const target = getMatchReplayTarget();
        if (target) speakMatchAudio(target.text, target.lang);
      });
    }
    if (dom['btn-match-history']) {
      dom['btn-match-history'].addEventListener('click', function () {
        openMatchHistoryModal(matchGame.active ? matchGame.goalPairs : 'all');
      });
    }
    if (dom['match-best-badge']) {
      dom['match-best-badge'].addEventListener('click', function () {
        openMatchHistoryModal(matchGame.active ? matchGame.goalPairs : 'all');
      });
    }
    if (dom['btn-match-open-history']) {
      dom['btn-match-open-history'].addEventListener('click', function () {
        openMatchHistoryModal(matchGame.goalPairs);
      });
    }
    if (dom['btn-match-save-record']) {
      dom['btn-match-save-record'].addEventListener('click', savePendingMatchRecord);
    }
    if (dom['match-record-player-name']) {
      dom['match-record-player-name'].addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          savePendingMatchRecord();
        }
      });
    }
    if (dom['match-history-filter-pairs']) {
      dom['match-history-filter-pairs'].addEventListener('change', renderMatchHistoryModal);
    }
    if (dom['match-history-sort']) {
      dom['match-history-sort'].addEventListener('change', renderMatchHistoryModal);
    }
    if (dom['match-history-search']) {
      dom['match-history-search'].addEventListener('input', renderMatchHistoryModal);
    }
    if (dom['btn-match-history-clear']) {
      dom['btn-match-history-clear'].addEventListener('click', function () {
        openConfirmModal({
          title: '짝 맞추기 Record History 전체 삭제',
          message: '모든 세트의 짝 맞추기 기록이 삭제되며 복구할 수 없습니다.',
          confirmText: '전체 삭제',
          onConfirm: function () {
            Storage.clearMatchHistory(state);
            persistState();
            populateMatchHistoryPairsFilter('all');
            renderMatchHistoryModal();
            updateMatchBestAndHistoryBadge(matchGame.goalPairs);
            if (matchGame.finished) renderMatchResultLeaderboard(matchGame.goalPairs, null);
            showToast('Record History를 초기화했습니다.');
          }
        });
      });
    }
    if (dom['match-goal-select']) {
      dom['match-goal-select'].addEventListener('change', function () {
        state.settings.quiz.matchGoalPairs = Number(dom['match-goal-select'].value);
        persistState({ skipAutoSync: true });
        startMatchMode();
      });
    }
    dom['match-from-side'].addEventListener('change', function () {
      if (Number(dom['match-from-side'].value) === Number(dom['match-to-side'].value)) {
        dom['match-to-side'].value = String(matchGame.fromSide);
      }
      startMatchMode();
    });
    dom['match-to-side'].addEventListener('change', function () {
      if (Number(dom['match-to-side'].value) === Number(dom['match-from-side'].value)) {
        dom['match-from-side'].value = String(matchGame.toSide);
      }
      startMatchMode();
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

    dom['btn-sync'].addEventListener('click', function () {
      openSyncModal('cloud');
    });
    if (dom['btn-match-hall-of-fame']) {
      dom['btn-match-hall-of-fame'].addEventListener('click', openMatchHofModal);
    }
    if (dom['match-hof-pairs-filter']) {
      dom['match-hof-pairs-filter'].addEventListener('change', renderMatchHofModal);
    }
    if (dom['match-hof-scope-filter']) {
      dom['match-hof-scope-filter'].addEventListener('change', renderMatchHofModal);
    }
    if (dom['btn-match-hof-open-history']) {
      dom['btn-match-hof-open-history'].addEventListener('click', function () {
        const p = dom['match-hof-pairs-filter'] ? dom['match-hof-pairs-filter'].value : 'all';
        closeModal('match-hof-modal');
        openMatchHistoryModal(p);
      });
    }
    dom['btn-print'].addEventListener('click', openPrintModal);
    if (dom['btn-pass-criteria']) {
      dom['btn-pass-criteria'].addEventListener('click', function () {
        openPassCriteriaModal('global');
      });
    }
    if (dom['btn-sidebar-pass-criteria']) {
      dom['btn-sidebar-pass-criteria'].addEventListener('click', function () {
        openPassCriteriaModal('global');
      });
    }
    if (dom['pass-tab-global']) {
      dom['pass-tab-global'].addEventListener('click', function () { switchPassCriteriaTab('global'); });
    }
    if (dom['pass-tab-deck']) {
      dom['pass-tab-deck'].addEventListener('click', function () { switchPassCriteriaTab('deck'); });
    }
    if (dom['pass-global-match-metric']) {
      dom['pass-global-match-metric'].addEventListener('change', function () {
        updateMatchUnitLabel(dom['pass-global-match-metric'], dom['pass-global-match-unit'], dom['pass-global-match-max'], true);
      });
    }
    if (dom['pass-deck-match-metric']) {
      dom['pass-deck-match-metric'].addEventListener('change', function () {
        updateMatchUnitLabel(dom['pass-deck-match-metric'], dom['pass-deck-match-unit'], dom['pass-deck-match-max'], true);
      });
    }
    if (dom['pass-deck-select']) {
      dom['pass-deck-select'].addEventListener('change', function () {
        populatePassDeckForm(dom['pass-deck-select'].value);
      });
    }
    if (dom['pass-deck-override-toggle']) {
      dom['pass-deck-override-toggle'].addEventListener('change', function () {
        const isOv = Boolean(dom['pass-deck-override-toggle'].checked);
        syncPassDeckFieldsDisabled(isOv);
        if (!isOv) {
          fillPassCriteriaInputs('pass-deck', readPassCriteriaInputs('pass-global'));
        }
      });
    }
    if (dom['btn-pass-reset-default']) {
      dom['btn-pass-reset-default'].addEventListener('click', function () {
        fillPassCriteriaInputs('pass-global', Storage.createDefaultPassCriteria());
        showToast('전체 기본 기준을 초기값으로 채웠습니다. 저장을 눌러 적용하세요.');
      });
    }
    if (dom['btn-pass-clear-deck-results']) {
      dom['btn-pass-clear-deck-results'].addEventListener('click', function () {
        const sel = dom['pass-deck-select'];
        const targetDeck = sel && sel.value ? state.decks.find(function (d) { return d.id === sel.value; }) : null;
        if (!targetDeck) return;
        openConfirmModal({
          title: '통과 기록 초기화',
          message: '"' + targetDeck.name + '" 세트의 활동별 통과 기록을 모두 초기화(노랑/미참여)할까요?',
          confirmText: '초기화',
          onConfirm: function () {
            Storage.clearDeckPassResults(targetDeck);
            persistState();
            renderSidebar();
            populatePassDeckForm(targetDeck.id);
            showToast('통과 기록을 초기화했습니다.');
          }
        });
      });
    }
    if (dom['btn-pass-save']) {
      dom['btn-pass-save'].addEventListener('click', savePassCriteriaModal);
    }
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
    dom['topbar-study-filters'].querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setFilterMode(btn.getAttribute('data-filter'), false);
      });
    });
    if (dom['btn-reset-unknown']) {
      dom['btn-reset-unknown'].addEventListener('click', resetUnknownCards);
    }
    if (dom['btn-reset-bookmarked']) {
      dom['btn-reset-bookmarked'].addEventListener('click', resetBookmarkedCards);
    }

    dom['btn-shuffle'].addEventListener('click', toggleShuffle);
    dom['btn-reverse'].addEventListener('click', openFaceOrderModal);
    if (dom['btn-face-order-forward']) {
      dom['btn-face-order-forward'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const count = getDeckSideCount(deck);
        faceOrderDraft = [];
        for (let i = 0; i < count; i++) faceOrderDraft.push({ sideIdx: i, enabled: true });
        renderFaceOrderModal();
      });
    }
    if (dom['btn-face-order-reverse']) {
      dom['btn-face-order-reverse'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const count = getDeckSideCount(deck);
        faceOrderDraft = [];
        for (let i = count - 1; i >= 0; i--) faceOrderDraft.push({ sideIdx: i, enabled: true });
        renderFaceOrderModal();
      });
    }
    if (dom['btn-face-order-all']) {
      dom['btn-face-order-all'].addEventListener('click', function () {
        faceOrderDraft.forEach(function (item) { item.enabled = true; });
        renderFaceOrderModal();
      });
    }
    if (dom['btn-face-order-reset']) {
      dom['btn-face-order-reset'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        const count = getDeckSideCount(deck);
        faceOrderDraft = [];
        for (let i = 0; i < count; i++) faceOrderDraft.push({ sideIdx: i, enabled: true });
        renderFaceOrderModal();
      });
    }
    if (dom['btn-face-order-apply']) {
      dom['btn-face-order-apply'].addEventListener('click', applyFaceOrderDraft);
    }
    dom['btn-study-add-card'].addEventListener('click', function () {
      openCardModal(null);
    });
    dom['btn-presentation'].addEventListener('click', openPresentationSetupModal);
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
      deck.updatedAt = Date.now();
      persistState();
      renderStudyView(deck);
    });
    dom['btn-restart-all'].addEventListener('click', function () {
      setFilterMode('all', false);
    });
    dom['btn-retry-bookmarked'].addEventListener('click', function () {
      setFilterMode('bookmarked', false);
    });
    dom['btn-back-to-last'].addEventListener('click', goPrev);

    // 카드 조작 & 채점
    dom['flashcard'].addEventListener('click', function (e) {
      if (justSwiped) return;
      if (e.target.closest('button')) return;
      if (e.target.closest('.is-gloss-toggleable, .is-gloss-mask')) return;
      // 사용자가 텍스트를 드래그 선택 중이면 뒤집지 않음
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.length > 0) return;
      flipCard();
    });

    if (dom['btn-card-chunk-gloss']) {
      dom['btn-card-chunk-gloss'].addEventListener('click', function (e) {
        e.stopPropagation();
        toggleChunkGloss('study');
      });
    }

    if (dom['btn-card-auto-tts']) {
      dom['btn-card-auto-tts'].addEventListener('click', function (e) {
        e.stopPropagation();
        const nextEnabled = !Boolean(state.settings.cardAutoTts);
        state.settings.cardAutoTts = nextEnabled;
        persistState({ skipAutoSync: true });
        syncCardAutoTtsUI();
        if (nextEnabled) {
          showToast('카드 자동 음성 재생을 켰습니다.');
          maybeAutoSpeakCardSide();
        } else {
          TTS.stop();
          showToast('카드 자동 음성 재생을 껐습니다.');
        }
      });
    }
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
    dom['btn-card-delete'].addEventListener('click', function (e) {
      e.stopPropagation();
      deleteCurrentCardInStudy();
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
    dom['manage-view'].querySelectorAll('[data-manage-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        manageFilter = btn.getAttribute('data-manage-filter') || 'all';
        const deck = Storage.getActiveDeck(state);
        if (deck) renderManageView(deck);
      });
    });
    dom['btn-manage-quick-edit'].addEventListener('click', function () {
      manageMode = manageMode === 'quick-edit' ? 'browse' : 'quick-edit';
      const deck = Storage.getActiveDeck(state);
      if (deck) renderManageView(deck);
      if (manageMode === 'quick-edit' && dom['quick-add-fields']) {
        const firstInput = dom['quick-add-fields'].querySelector('textarea');
        if (firstInput) firstInput.focus();
      }
    });
    dom['btn-manage-select-mode'].addEventListener('click', function () {
      manageMode = manageMode === 'select' ? 'browse' : 'select';
      if (manageMode !== 'select') selectedCardIds.clear();
      const deck = Storage.getActiveDeck(state);
      if (deck) renderManageView(deck);
    });
    dom['btn-quick-add-submit'].addEventListener('click', handleQuickAddCard);

    // 일괄 작업 바
    dom['bulk-select-all'].addEventListener('change', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck) return;
      const filtered = getFilteredManageCards(deck);
      if (dom['bulk-select-all'].checked) {
        filtered.forEach(function (c) { selectedCardIds.add(c.id); });
      } else {
        filtered.forEach(function (c) { selectedCardIds.delete(c.id); });
      }
      renderManageView(deck);
    });
    dom['manage-view'].querySelectorAll('[data-bulk-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck || selectedCardIds.size === 0) return;
        const nextStatus = btn.getAttribute('data-bulk-status');
        const count = Storage.bulkUpdateCardStatus(deck, Array.from(selectedCardIds), nextStatus);
        if (count > 0) {
          persistState();
          renderAll();
          showToast(count + '장의 카드 상태를 변경했습니다.');
        }
      });
    });
    dom['btn-bulk-bookmark-on'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || selectedCardIds.size === 0) return;
      const count = Storage.bulkSetCardBookmark(deck, Array.from(selectedCardIds), true);
      if (count > 0) {
        persistState();
        renderAll();
        showToast(count + '장을 북마크에 추가했습니다.');
      }
    });
    dom['btn-bulk-bookmark-off'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || selectedCardIds.size === 0) return;
      const count = Storage.bulkSetCardBookmark(deck, Array.from(selectedCardIds), false);
      if (count > 0) {
        persistState();
        renderAll();
        showToast(count + '장의 북마크를 해제했습니다.');
      }
    });
    dom['btn-bulk-transfer'].addEventListener('click', openTransferModal);
    dom['btn-bulk-delete'].addEventListener('click', function () {
      const deck = Storage.getActiveDeck(state);
      if (!deck || selectedCardIds.size === 0) return;
      const count = selectedCardIds.size;
      openConfirmModal({
        title: '선택한 카드 삭제',
        message: '선택한 ' + count + '장의 카드를 삭제할까요?',
        confirmText: '삭제',
        onConfirm: function () {
          const snap = Storage.createUndoSnapshot(state);
          const removed = Storage.bulkDeleteCards(deck, Array.from(selectedCardIds));
          if (removed > 0) {
            selectedCardIds.clear();
            persistState();
            renderAll();
            showToast(removed + '장의 카드를 삭제했습니다.', { undoSnapshot: snap, duration: 5000 });
          }
        }
      });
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
    if (dom['btn-manage-chunk-batch']) {
      dom['btn-manage-chunk-batch'].addEventListener('click', openChunkBatchModal);
    }
    if (dom['chunk-batch-scope']) {
      dom['chunk-batch-scope'].addEventListener('change', refreshChunkBatchPrompt);
    }
    if (dom['btn-chunk-batch-copy']) {
      dom['btn-chunk-batch-copy'].addEventListener('click', handleCopyChunkBatchPrompt);
    }
    if (dom['chunk-batch-input']) {
      dom['chunk-batch-input'].addEventListener('input', updateChunkBatchPreview);
    }
    if (dom['btn-chunk-batch-apply']) {
      dom['btn-chunk-batch-apply'].addEventListener('click', applyChunkBatchImport);
    }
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
          deck.updatedAt = Date.now();
          persistState();
          renderAll();
          showToast('학습 기록을 초기화했습니다.');
        }
      });
    });

    // 가져오기 모달 스키마 & 파일 드롭존
    dom['import-mode-select'].addEventListener('change', syncImportModeUI);
    dom['import-textarea'].addEventListener('input', updateImportPreview);
    dom['btn-import-confirm'].addEventListener('click', confirmImport);
    dom['import-preset-group'].querySelectorAll('[data-import-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const presetId = btn.getAttribute('data-import-preset');
        importSchemaDraft = createSchemaDraftFromPreset(presetId, importSchemaDraft);
        refreshImportSchemaUI();
        updateImportPreview();
      });
    });
    dom['import-side-count-select'].addEventListener('change', function () {
      handleImportSideCountChange(dom['import-side-count-select'].value);
    });
    if (dom['import-inline-col-select']) {
      dom['import-inline-col-select'].addEventListener('change', function () {
        handleImportSideCountChange(dom['import-inline-col-select'].value);
      });
    }
    dom['import-cloze-enabled'].addEventListener('change', function () {
      if (!importSchemaDraft) return;
      importSchemaDraft.clozeConfig.enabled = dom['import-cloze-enabled'].checked;
      dom['import-cloze-selectors'].classList.toggle('hidden', !importSchemaDraft.clozeConfig.enabled);
      updateImportPreview();
    });
    dom['import-cloze-source'].addEventListener('change', function () {
      if (!importSchemaDraft) return;
      importSchemaDraft.clozeConfig.sourceSide = Number(dom['import-cloze-source'].value) || 0;
      if (importSchemaDraft.clozeConfig.sourceSide === importSchemaDraft.clozeConfig.targetSide) {
        importSchemaDraft.clozeConfig.targetSide = importSchemaDraft.clozeConfig.sourceSide === 0 ? Math.min(2, importSchemaDraft.sideCount - 1) : 0;
        dom['import-cloze-target'].value = String(importSchemaDraft.clozeConfig.targetSide);
      }
      updateImportPreview();
    });
    dom['import-cloze-target'].addEventListener('change', function () {
      if (!importSchemaDraft) return;
      importSchemaDraft.clozeConfig.targetSide = Number(dom['import-cloze-target'].value) || 0;
      if (importSchemaDraft.clozeConfig.sourceSide === importSchemaDraft.clozeConfig.targetSide) {
        importSchemaDraft.clozeConfig.sourceSide = importSchemaDraft.clozeConfig.targetSide === 0 ? 1 : 0;
        dom['import-cloze-source'].value = String(importSchemaDraft.clozeConfig.sourceSide);
      }
      updateImportPreview();
    });

    // 덱 설정 모달 스키마 이벤트
    dom['rename-preset-group'].querySelectorAll('[data-rename-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const presetId = btn.getAttribute('data-rename-preset');
        renameSchemaDraft = createSchemaDraftFromPreset(presetId, renameSchemaDraft);
        refreshRenameSchemaUI();
      });
    });
    dom['rename-side-count-select'].addEventListener('change', function () {
      const nextCount = Number(dom['rename-side-count-select'].value) || 2;
      renameSchemaDraft = createSchemaDraftFromPreset('custom', renameSchemaDraft, nextCount);
      refreshRenameSchemaUI();
    });
    dom['rename-cloze-enabled'].addEventListener('change', function () {
      if (!renameSchemaDraft) return;
      renameSchemaDraft.clozeConfig.enabled = dom['rename-cloze-enabled'].checked;
      dom['rename-cloze-selectors'].classList.toggle('hidden', !renameSchemaDraft.clozeConfig.enabled);
    });
    dom['rename-cloze-source'].addEventListener('change', function () {
      if (!renameSchemaDraft) return;
      renameSchemaDraft.clozeConfig.sourceSide = Number(dom['rename-cloze-source'].value) || 0;
      if (renameSchemaDraft.clozeConfig.sourceSide === renameSchemaDraft.clozeConfig.targetSide) {
        renameSchemaDraft.clozeConfig.targetSide = renameSchemaDraft.clozeConfig.sourceSide === 0 ? Math.min(2, renameSchemaDraft.sideCount - 1) : 0;
        dom['rename-cloze-target'].value = String(renameSchemaDraft.clozeConfig.targetSide);
      }
    });
    dom['rename-cloze-target'].addEventListener('change', function () {
      if (!renameSchemaDraft) return;
      renameSchemaDraft.clozeConfig.targetSide = Number(dom['rename-cloze-target'].value) || 0;
      if (renameSchemaDraft.clozeConfig.sourceSide === renameSchemaDraft.clozeConfig.targetSide) {
        renameSchemaDraft.clozeConfig.sourceSide = renameSchemaDraft.clozeConfig.targetSide === 0 ? 1 : 0;
        dom['rename-cloze-source'].value = String(renameSchemaDraft.clozeConfig.sourceSide);
      }
    });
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
    if (dom['btn-card-chunk-auto']) {
      dom['btn-card-chunk-auto'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck || !Chunker) return;
        const inputs = dom['card-sides-container'].querySelectorAll('textarea[data-card-side-idx]');
        const exIdx = getExampleSideIndex(deck);
        const exText = exIdx >= 0 && inputs[exIdx] ? inputs[exIdx].value.trim() : '';
        const wordText = inputs[0] ? inputs[0].value.trim() : '';
        if (!exText) {
          showToast('예문 면 내용을 먼저 입력해 주세요.');
          return;
        }
        const split = Chunker.splitEnglishSentence(exText, wordText);
        if (split.length === 0) return;
        const prevKo = cardModalChunksDraft.map(function (c) { return c.ko || ''; });
        cardModalChunksDraft = split.map(function (c, i) {
          return {
            en: c.en,
            ko: prevKo.length === split.length ? prevKo[i] : '',
            role: c.role || 'M'
          };
        });
        renderCardModalChunkRows(deck);
        updateCardModalClozePreview(deck);
        const hasMissingKo = cardModalChunksDraft.some(function (c) { return !c.ko; });
        if (hasMissingKo && typeof Chunker.translateChunksAuto === 'function') {
          const meaningText = inputs[1] ? inputs[1].value.trim() : '';
          Chunker.translateChunksAuto(cardModalChunksDraft, {
            sourceWord: wordText,
            sourceMeaning: meaningText
          }).then(function (res) {
            if (!res || !res.ok) return;
            if (activeModalId !== 'card-modal') return;
            if (cardModalChunksDraft.length !== res.chunks.length) return;
            cardModalChunksDraft = res.chunks.map(function (c, i) {
              return {
                en: cardModalChunksDraft[i].en,
                ko: cardModalChunksDraft[i].ko || c.ko || '',
                role: cardModalChunksDraft[i].role || c.role || 'M'
              };
            });
            renderCardModalChunkRows(deck);
            updateCardModalClozePreview(deck);
          });
        }
        showToast('영어 예문을 ' + split.length + '개 청크로 분리했습니다.');
      });
    }
    if (dom['btn-card-chunk-add']) {
      dom['btn-card-chunk-add'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        cardModalChunksDraft.push({ en: '', ko: '', role: 'M' });
        renderCardModalChunkRows(deck);
      });
    }
    if (dom['btn-card-chunk-clear']) {
      dom['btn-card-chunk-clear'].addEventListener('click', function () {
        const deck = Storage.getActiveDeck(state);
        if (!deck) return;
        cardModalChunksDraft = [];
        renderCardModalChunkRows(deck);
        updateCardModalClozePreview(deck);
      });
    }
    dom['card-modal'].addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        saveCardModal();
      }
    });

    dom['btn-deck-rename-save'].addEventListener('click', saveRenameModal);
    if (dom['btn-deck-rename-delete']) {
      dom['btn-deck-rename-delete'].addEventListener('click', function () {
        const targetId = renamingDeckId;
        if (!targetId) return;
        closeModal('deck-rename-modal');
        handleDeleteDeck(targetId);
      });
    }
    dom['deck-rename-input'].addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveRenameModal();
      }
    });

    // 폴더 모달 & 이동/복사 모달
    dom['btn-folder-save'].addEventListener('click', saveFolderModal);
    dom['folder-name-input'].addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveFolderModal();
      }
    });
    dom['btn-transfer-confirm'].addEventListener('click', confirmTransferModal);

    // 인앱 확인 모달 확정 버튼
    dom['btn-confirm-ok'].addEventListener('click', function () {
      const cb = pendingConfirmCallback;
      closeModal('confirm-modal');
      if (cb) cb();
    });

    // 온라인 동기화 모달
    dom['sync-tab-cloud'].addEventListener('click', function () {
      switchSyncTab('cloud');
    });
    dom['sync-tab-pull'].addEventListener('click', function () {
      switchSyncTab('pull');
    });
    const onSyncOptionChange = function () {
      readCloudFormIntoConfig();
      if (dom['sync-auto-interval-input']) {
        dom['sync-auto-interval-input'].value = String(Sync.sanitizeIntervalMin(syncConfig.autoSyncIntervalMin));
      }
      updateSyncUI();
      if (
        (syncConfig.autoSyncMode !== 'off' || syncConfig.autoPullOnLoad) &&
        (!syncConfig.token || !syncConfig.gistId)
      ) {
        showToast('자동 동기화를 사용하려면 먼저 토큰을 입력하고 1회 클라우드에 올려 주세요.');
      }
    };
    if (dom['sync-auto-pull-toggle']) dom['sync-auto-pull-toggle'].addEventListener('change', onSyncOptionChange);
    if (dom['sync-auto-pull-strategy']) dom['sync-auto-pull-strategy'].addEventListener('change', onSyncOptionChange);
    if (dom['sync-auto-mode']) dom['sync-auto-mode'].addEventListener('change', onSyncOptionChange);
    if (dom['sync-auto-interval-input']) dom['sync-auto-interval-input'].addEventListener('change', onSyncOptionChange);
    if (dom['sync-unload-toggle']) dom['sync-unload-toggle'].addEventListener('change', onSyncOptionChange);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        flushSyncOnExit();
      } else if (document.visibilityState === 'visible') {
        if (
          Sync &&
          syncConfig &&
          syncConfig.autoSyncMode === 'interval' &&
          syncConfig.token &&
          syncConfig.gistId &&
          syncDirty &&
          !initialPullPending &&
          !syncBusy
        ) {
          const intervalMs = Sync.sanitizeIntervalMin(syncConfig.autoSyncIntervalMin) * 60 * 1000;
          if (!syncConfig.lastSyncedAt || (Date.now() - syncConfig.lastSyncedAt) >= intervalMs) {
            handleSyncPush(true);
          }
        }
      }
    });
    window.addEventListener('pagehide', function () {
      flushSyncOnExit();
    });
    dom['btn-sync-push'].addEventListener('click', function () {
      handleSyncPush(false);
    });
    dom['btn-sync-pull'].addEventListener('click', function () {
      handleSyncPull('cloud');
    });
    dom['btn-sync-quick-pull'].addEventListener('click', function () {
      handleSyncPull('quick');
    });
    dom['btn-copy-share-url'].addEventListener('click', handleCopyShareUrl);
    dom['btn-copy-connect-code'].addEventListener('click', handleCopyConnectCode);
    dom['btn-apply-connect-code'].addEventListener('click', handleApplyConnectCode);
    dom['btn-sync-disconnect'].addEventListener('click', handleSyncDisconnect);

    // 모달 닫기 공통
    document.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeModal(el.getAttribute('data-close-modal'));
      });
    });

    // 프리젠테이션 설정 모달 & 전체화면 컨트롤
    dom['pres-start-first'].addEventListener('click', function () {
      setPresSetupStartFrom('first');
    });
    dom['pres-start-current'].addEventListener('click', function () {
      if (dom['pres-start-current'].disabled) return;
      setPresSetupStartFrom('current');
    });
    dom['pres-auto-advance-toggle'].addEventListener('change', syncPresSetupFormUI);
    dom['pres-front-sec'].addEventListener('input', syncPresPresetActiveStates);
    dom['pres-back-sec'].addEventListener('input', syncPresPresetActiveStates);
    dom['presentation-setup-modal'].querySelectorAll('[data-pres-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = btn.getAttribute('data-pres-target');
        const sec = btn.getAttribute('data-pres-sec');
        if (target === 'front') dom['pres-front-sec'].value = sec;
        else if (target === 'back') dom['pres-back-sec'].value = sec;
        syncPresPresetActiveStates();
      });
    });
    dom['btn-pres-start'].addEventListener('click', startPresentationFromSetup);

    // 카드 인쇄 / PDF 저장 모달
    dom['print-modal'].querySelectorAll('[data-print-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!draftPrintSettings) return;
        draftPrintSettings.mode = btn.getAttribute('data-print-mode');
        printPreviewSpreadIndex = 0;
        syncPrintModalUI();
        renderPrintPreview();
      });
    });
    dom['print-modal'].querySelectorAll('[data-print-flip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!draftPrintSettings) return;
        draftPrintSettings.flipEdge = btn.getAttribute('data-print-flip');
        syncPrintModalUI();
        renderPrintPreview();
      });
    });
    dom['print-modal'].querySelectorAll('[data-print-columns]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!draftPrintSettings) return;
        draftPrintSettings.columns = Number(btn.getAttribute('data-print-columns')) === 4 ? 4 : 2;
        printPreviewSpreadIndex = 0;
        syncPrintModalUI();
        renderPrintPreview();
      });
    });
    dom['print-modal'].querySelectorAll('[data-print-density]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!draftPrintSettings) return;
        draftPrintSettings.density = btn.getAttribute('data-print-density');
        printPreviewSpreadIndex = 0;
        syncPrintModalUI();
        renderPrintPreview();
      });
    });
    dom['print-filter-select'].addEventListener('change', function () {
      if (!draftPrintSettings) return;
      draftPrintSettings.filter = dom['print-filter-select'].value;
      printPreviewSpreadIndex = 0;
      renderPrintPreview();
    });
    dom['print-practice-side'].addEventListener('change', function () {
      if (!draftPrintSettings) return;
      draftPrintSettings.practiceSide = Number(dom['print-practice-side'].value) || 0;
      renderPrintPreview();
    });
    dom['print-practice-rows'].addEventListener('input', function () {
      if (!draftPrintSettings) return;
      const raw = dom['print-practice-rows'].value.trim();
      const parsed = Math.floor(Number(raw));
      if (raw !== '' && Number.isFinite(parsed) && parsed >= 1 && parsed <= 30) {
        draftPrintSettings.practiceRows = parsed;
        printPreviewSpreadIndex = 0;
        syncPrintPracticePresetButtons();
        renderPrintPreview();
      }
    });
    function commitPrintPracticeRows() {
      if (!draftPrintSettings) return;
      const clamped = Print.normalizePracticeRows(dom['print-practice-rows'].value);
      draftPrintSettings.practiceRows = clamped;
      dom['print-practice-rows'].value = String(clamped);
      printPreviewSpreadIndex = 0;
      syncPrintPracticePresetButtons();
      renderPrintPreview();
    }
    dom['print-practice-rows'].addEventListener('change', commitPrintPracticeRows);
    dom['print-practice-rows'].addEventListener('blur', commitPrintPracticeRows);
    dom['print-modal'].querySelectorAll('[data-print-practice-rows]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!draftPrintSettings) return;
        const rows = Print.normalizePracticeRows(btn.getAttribute('data-print-practice-rows'));
        draftPrintSettings.practiceRows = rows;
        dom['print-practice-rows'].value = String(rows);
        printPreviewSpreadIndex = 0;
        syncPrintModalUI();
        renderPrintPreview();
      });
    });
    dom['print-show-guides'].addEventListener('change', function () {
      if (!draftPrintSettings) return;
      draftPrintSettings.showGuides = dom['print-show-guides'].checked;
      renderPrintPreview();
    });
    dom['print-show-meta'].addEventListener('change', function () {
      if (!draftPrintSettings) return;
      draftPrintSettings.showMeta = dom['print-show-meta'].checked;
      renderPrintPreview();
    });
    dom['btn-print-preview-prev'].addEventListener('click', function () {
      if (printPreviewSpreadIndex <= 0) return;
      printPreviewSpreadIndex -= 1;
      renderPrintPreview();
    });
    dom['btn-print-preview-next'].addEventListener('click', function () {
      printPreviewSpreadIndex += 1;
      renderPrintPreview();
    });
    dom['btn-print-execute'].addEventListener('click', executePrint);
    window.addEventListener('beforeprint', function () {
      const deck = Storage.getActiveDeck(state);
      if (deck && printDocumentTitleBackup === null) {
        applyPrintDocumentTitle(deck);
      }
    });
    window.addEventListener('afterprint', clearPrintRoot);
    dom['presentation-setup-modal'].addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && document.activeElement && document.activeElement.tagName === 'INPUT') {
        e.preventDefault();
        startPresentationFromSetup();
      }
    });

    dom['btn-pres-exit-top'].addEventListener('click', function () {
      exitPresentation();
    });
    dom['btn-pres-exit'].addEventListener('click', function () {
      exitPresentation();
    });
    dom['btn-pres-complete-exit'].addEventListener('click', function () {
      exitPresentation();
    });
    dom['btn-pres-restart'].addEventListener('click', restartPresentation);
    dom['btn-pres-prev'].addEventListener('click', prevPresentationStep);
    dom['btn-pres-next'].addEventListener('click', nextPresentationStep);
    dom['btn-pres-play-pause'].addEventListener('click', togglePresentationPlayPause);
    dom['btn-pres-mode-toggle'].addEventListener('click', togglePresentationModeInline);
    if (dom['btn-pres-chunk-gloss']) {
      dom['btn-pres-chunk-gloss'].addEventListener('click', function (e) {
        e.stopPropagation();
        toggleChunkGloss('presentation');
      });
    }
    dom['btn-pres-tts'].addEventListener('click', function (e) {
      e.stopPropagation();
      speakPresentationCurrentSide();
    });
    dom['btn-pres-bookmark'].addEventListener('click', function (e) {
      e.stopPropagation();
      togglePresentationBookmark();
    });

    dom['pres-card'].addEventListener('click', function (e) {
      if (presJustSwiped) return;
      if (e.target.closest('button')) return;
      if (e.target.closest('.is-gloss-toggleable, .is-gloss-mask')) return;
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.length > 0) return;
      if (presentation.autoAdvance) {
        togglePresentationPlayPause();
      } else {
        nextPresentationStep();
      }
    });

    let presTouchStartX = 0;
    let presTouchStartY = 0;
    let presTrackingSwipe = false;

    dom['pres-card'].addEventListener('touchstart', function (e) {
      if (!presentation.active || e.touches.length !== 1) return;
      if (e.target.closest('.is-gloss-toggleable, .is-gloss-mask')) return;
      presTouchStartX = e.touches[0].clientX;
      presTouchStartY = e.touches[0].clientY;
      presTrackingSwipe = true;
    }, { passive: true });

    dom['pres-card'].addEventListener('touchmove', function (e) {
      if (!presTrackingSwipe || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - presTouchStartX;
      const dy = e.touches[0].clientY - presTouchStartY;
      if (Math.abs(dx) > 15 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const clamped = Math.max(-70, Math.min(70, dx * 0.45));
        dom['pres-card'].style.transform = 'translateX(' + clamped + 'px)';
      }
    }, { passive: true });

    dom['pres-card'].addEventListener('touchend', function (e) {
      if (!presTrackingSwipe) return;
      presTrackingSwipe = false;
      dom['pres-card'].style.transform = '';
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - presTouchStartX;
      const dy = e.changedTouches[0].clientY - presTouchStartY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        presJustSwiped = true;
        setTimeout(function () { presJustSwiped = false; }, 250);
        if (dx < 0) nextPresentationStep();
        else prevPresentationStep();
      }
    }, { passive: true });

    function handleFullscreenChange() {
      const fsEl = getFullscreenElement();
      if (fsEl === dom['presentation-overlay']) {
        presentation.usedFullscreen = true;
      } else if (presentation.active && presentation.usedFullscreen && !fsEl) {
        exitPresentation({ fromFullscreenExit: true });
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    // 신호등 팝오버 외부 클릭 / 스크롤 / 리사이즈 닫기 및 호버 유지
    document.addEventListener('click', function (e) {
      if (!isPassLightPopoverOpen()) return;
      if (e.target && e.target.closest && (e.target.closest('#pass-light-popover') || e.target.closest('.pass-light-btn'))) return;
      hidePassLightPopover();
    });
    if (dom['deck-list']) {
      dom['deck-list'].addEventListener('scroll', hidePassLightPopover, { passive: true });
    }
    window.addEventListener('resize', function () {
      hidePassLightPopover();
      if (exampleResizeRaf) return;
      if (typeof requestAnimationFrame === 'function') {
        exampleResizeRaf = requestAnimationFrame(function () {
          exampleResizeRaf = 0;
          refitActiveExampleText();
        });
      } else {
        refitActiveExampleText();
      }
    });
    if (dom['pass-light-popover']) {
      dom['pass-light-popover'].addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse' && !passLightPopover.pinned) {
          clearPassLightPopoverTimer();
        }
      });
      dom['pass-light-popover'].addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse' && !passLightPopover.pinned) {
          scheduleHidePassLightPopover();
        }
      });
    }

    // PC 키보드 단축키
    document.addEventListener('keydown', function (e) {
      if (presentation.active) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          exitPresentation();
        } else if (e.code === 'Space') {
          e.preventDefault();
          togglePresentationPlayPause();
        } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          nextPresentationStep();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prevPresentationStep();
        } else if (e.key === 'b' || e.key === 'B') {
          e.preventDefault();
          togglePresentationBookmark();
        } else if (e.key === 'v' || e.key === 'V') {
          e.preventDefault();
          speakPresentationCurrentSide();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (isAnyModalOpen()) {
          closeAllModals();
        } else if (isPassLightPopoverOpen()) {
          hidePassLightPopover();
        } else if (dom['deck-sidebar'] && dom['deck-sidebar'].classList.contains('open')) {
          closeSidebar();
        } else if (activeActivity !== 'cards') {
          e.preventDefault();
          exitActivity();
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

      if (e.key === '[' && typeof window !== 'undefined' && window.innerWidth > 900) {
        e.preventDefault();
        toggleDesktopSidebar(true);
        return;
      }

      const deck = Storage.getActiveDeck(state);
      if (!deck || currentTab !== 'study') return;

      // 객관식 퀴즈 / 테스트 전용 키보드 조작 (상단 숫자키 + 숫자 키패드 + Enter + Esc)
      if (activeActivity === 'meaning' || activeActivity === 'cloze' || activeActivity === 'test') {
        if (e.key === 'Escape') {
          e.preventDefault();
          exitActivity();
          return;
        }
        if (e.key === 'v' || e.key === 'V') {
          if (quizSession && !quizSession.finished && TTS && TTS.isSupported()) {
            const curQ = quizSession.questions[quizSession.index];
            if (curQ && (curQ.type === 'meaning' || (curQ.type === 'cloze' && quizSession.answered))) {
              e.preventDefault();
              speakQuizQuestionAudio(curQ, { autoAdvance: false });
              if (quizSession.answered && dom['btn-quiz-next']) {
                dom['btn-quiz-next'].textContent = getQuizNextButtonDefaultText(quizSession);
              }
              return;
            }
          }
          return;
        }
        const digitMatch = (e.code || '').match(/^(?:Digit|Numpad)([1-4])$/);
        const numKey = digitMatch ? Number(digitMatch[1]) : (/^[1-4]$/.test(e.key) ? Number(e.key) : 0);
        const curQ = quizSession ? quizSession.questions[quizSession.index] : null;
        if (numKey >= 1 && numKey <= 4 && quizSession && !quizSession.finished && !quizSession.answered && curQ && curQ.inputMode !== 'subjective') {
          e.preventDefault();
          selectQuizOption(numKey - 1);
          return;
        }
        if (e.key === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
          e.preventDefault();
          if (quizSession && quizSession.finished) {
            startQuizMode(quizSession.mode);
          } else if (quizSession && quizSession.answered) {
            advanceQuiz();
          }
        }
        return;
      }

      // 짝 맞추기 게임 전용 키보드 조작
      if (activeActivity === 'match') {
        if (e.key === 'Escape') {
          e.preventDefault();
          exitActivity();
        } else if (e.key === 'v' || e.key === 'V') {
          const target = getMatchReplayTarget();
          if (target) {
            e.preventDefault();
            speakMatchAudio(target.text, target.lang);
          }
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          startMatchMode();
        } else if ((e.key === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && matchGame.finished) {
          e.preventDefault();
          startMatchMode();
        }
        return;
      }

      if (deck.session.isCompleted) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goPrev();
        } else if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          openPresentationSetupModal();
        }
        return;
      }

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        flipCard();
      } else if (/^[1-9]$/.test(e.key)) {
        const targetPos = Number(e.key) - 1;
        const activeCard = getCurrentCard(deck);
        if (activeCard) {
          const activeSides = getActiveSideIndices(deck, activeCard);
          if (targetPos < activeSides.length) {
            e.preventDefault();
            jumpToFace(targetPos);
          }
        }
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
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        openPresentationSetupModal();
      }
    });

    // 모바일 터치 스와이프 (좌/우 이동)
    let touchStartX = 0;
    let touchStartY = 0;
    let trackingSwipe = false;

    dom['flashcard'].addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (e.target.closest('button')) return;
      if (e.target.closest('.is-gloss-toggleable, .is-gloss-mask')) return;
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
    syncConfig = Sync ? Sync.loadConfig() : null;
    applySettings();
    bindEvents();
    renderAll();
    updateSyncUI({ syncFormInputs: true });

    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        refitActiveExampleText();
      });
    }

    if (typeof ResizeObserver === 'function') {
      const exampleResizeObserver = new ResizeObserver(function () {
        if (exampleResizeRaf) return;
        if (typeof requestAnimationFrame === 'function') {
          exampleResizeRaf = requestAnimationFrame(function () {
            exampleResizeRaf = 0;
            refitActiveExampleText();
          });
        } else {
          refitActiveExampleText();
        }
      });
      if (dom['card-body']) exampleResizeObserver.observe(dom['card-body']);
      if (dom['pres-card-body']) exampleResizeObserver.observe(dom['pres-card-body']);
    }

    if (Sync) {
      restartAutoSyncInterval();
      const sharedGistId = Sync.parseGistIdFromUrl();
      if (sharedGistId) {
        openSyncModal('pull', sharedGistId);
      } else if (syncConfig && syncConfig.autoPullOnLoad && syncConfig.token && syncConfig.gistId) {
        runStartupAutoPull();
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
