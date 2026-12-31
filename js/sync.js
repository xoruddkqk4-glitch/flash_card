/**
 * sync.js — GitHub Gist 양방향 동기화, ?gist= 공유 링크, 연결 코드 모듈
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 */
(function (root) {
  'use strict';

  const SYNC_CONFIG_KEY = 'flashcard_sync_config_v1';
  const GIST_FILENAME = 'flashcard_decks_v1.json';
  const GITHUB_API_BASE = 'https://api.github.com/gists';
  const CONNECT_CODE_PREFIX = 'FC1:';
  const VALID_AUTO_SYNC_MODES = { off: true, interval: true, immediate: true };
  const VALID_PULL_STRATEGIES = { merge: true, replace: true };
  const DEFAULT_INTERVAL_MIN = 5;
  const MIN_INTERVAL_MIN = 1;
  const MAX_INTERVAL_MIN = 120;
  const KEEPALIVE_MAX_BYTES = 60000;

  function sanitizeIntervalMin(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_INTERVAL_MIN;
    return Math.max(MIN_INTERVAL_MIN, Math.min(MAX_INTERVAL_MIN, n));
  }

  function getUtf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
      return Buffer.byteLength(str, 'utf8');
    }
    return str.length * 2;
  }

  function getStorage() {
    if (root.FlashcardApp && root.FlashcardApp.Storage) {
      return root.FlashcardApp.Storage;
    }
    if (typeof require === 'function') {
      return require('./storage.js');
    }
    return null;
  }

  function createDefaultConfig() {
    return {
      token: '',
      gistId: '',
      autoSync: true,
      autoSyncMode: 'interval',
      autoSyncIntervalMin: DEFAULT_INTERVAL_MIN,
      autoPullOnLoad: true,
      autoPullStrategy: 'merge',
      autoSyncOnUnload: true,
      lastSyncedAt: 0
    };
  }

  function loadConfig() {
    const fallback = createDefaultConfig();
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(SYNC_CONFIG_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const lastSyncedAt = Number(parsed.lastSyncedAt);
      const autoSyncMode = VALID_AUTO_SYNC_MODES[parsed.autoSyncMode]
        ? parsed.autoSyncMode
        : 'interval';
      const autoPullStrategy = VALID_PULL_STRATEGIES[parsed.autoPullStrategy]
        ? parsed.autoPullStrategy
        : 'merge';

      return {
        token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
        gistId: extractGistId(parsed.gistId),
        autoSync: autoSyncMode !== 'off',
        autoSyncMode: autoSyncMode,
        autoSyncIntervalMin: sanitizeIntervalMin(parsed.autoSyncIntervalMin),
        autoPullOnLoad: typeof parsed.autoPullOnLoad === 'boolean' ? parsed.autoPullOnLoad : true,
        autoPullStrategy: autoPullStrategy,
        autoSyncOnUnload: typeof parsed.autoSyncOnUnload === 'boolean' ? parsed.autoSyncOnUnload : true,
        lastSyncedAt: Number.isFinite(lastSyncedAt) && lastSyncedAt > 0 ? lastSyncedAt : 0
      };
    } catch (err) {
      return fallback;
    }
  }

  function saveConfig(cfg) {
    const src = cfg && typeof cfg === 'object' ? cfg : {};
    let autoSyncMode = VALID_AUTO_SYNC_MODES[src.autoSyncMode] ? src.autoSyncMode : null;
    if (!autoSyncMode) {
      autoSyncMode = src.autoSync === false ? 'off' : 'interval';
    }
    const autoPullStrategy = VALID_PULL_STRATEGIES[src.autoPullStrategy]
      ? src.autoPullStrategy
      : 'merge';
    const data = {
      token: typeof src.token === 'string' ? src.token.trim() : '',
      gistId: extractGistId(src.gistId),
      autoSync: autoSyncMode !== 'off',
      autoSyncMode: autoSyncMode,
      autoSyncIntervalMin: sanitizeIntervalMin(src.autoSyncIntervalMin),
      autoPullOnLoad: typeof src.autoPullOnLoad === 'boolean' ? src.autoPullOnLoad : true,
      autoPullStrategy: autoPullStrategy,
      autoSyncOnUnload: typeof src.autoSyncOnUnload === 'boolean' ? src.autoSyncOnUnload : true,
      lastSyncedAt: Number.isFinite(Number(src.lastSyncedAt)) ? Number(src.lastSyncedAt) : 0
    };
    try {
      if (typeof localStorage === 'undefined') return { ok: false, error: 'localStorage unavailable' };
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(data));
      return { ok: true, config: data };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Config save failed' };
    }
  }

  function clearConfig() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SYNC_CONFIG_KEY);
      }
      return { ok: true, config: createDefaultConfig() };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Config clear failed' };
    }
  }

  function extractGistId(input) {
    if (typeof input !== 'string') return '';
    const trimmed = input.trim();
    if (!trimmed) return '';

    if (trimmed.indexOf('?') !== -1 || /^https?:\/\//i.test(trimmed)) {
      try {
        const url = /^https?:\/\//i.test(trimmed)
          ? new URL(trimmed)
          : new URL('https://example.invalid/' + trimmed.replace(/^\/+/, ''));
        const qGist = url.searchParams.get('gist');
        if (qGist && /^[a-zA-Z0-9_-]{6,}$/.test(qGist.trim())) {
          return qGist.trim();
        }
        if (/gist\.github\.com$/i.test(url.hostname) || /api\.github\.com$/i.test(url.hostname)) {
          const segments = url.pathname.split('/').filter(Boolean);
          const candidate = segments[segments.length - 1];
          if (candidate && /^[a-zA-Z0-9_-]{6,}$/.test(candidate)) {
            return candidate;
          }
        }
      } catch (err) {
        // URL 파싱 실패 시 순수 ID 정규식으로 폴백
      }
    }

    if (/^[a-zA-Z0-9_-]{6,}$/.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function buildShareUrl(gistId, currentHref) {
    const cleanId = extractGistId(gistId);
    if (!cleanId) return '';
    try {
      const base = currentHref || (typeof window !== 'undefined' && window.location ? window.location.href : '');
      if (!base) return '';
      const url = new URL(base);
      url.hash = '';
      url.searchParams.set('gist', cleanId);
      return url.toString();
    } catch (err) {
      return '';
    }
  }

  function parseGistIdFromUrl(searchStr) {
    try {
      const query = searchStr != null
        ? String(searchStr)
        : (typeof window !== 'undefined' && window.location ? window.location.search : '');
      if (!query) return '';
      const params = new URLSearchParams(query);
      return extractGistId(params.get('gist') || '');
    } catch (err) {
      return '';
    }
  }

  function utf8ToBase64(str) {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return Buffer.from(str, 'utf8').toString('base64');
    }
    return btoa(unescape(encodeURIComponent(str)));
  }

  function base64ToUtf8(b64) {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return Buffer.from(b64, 'base64').toString('utf8');
    }
    return decodeURIComponent(escape(atob(b64)));
  }

  function encodeConnectCode(token, gistId) {
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    const cleanGistId = extractGistId(gistId);
    if (!cleanToken || !cleanGistId) return '';
    const json = JSON.stringify({ t: cleanToken, g: cleanGistId });
    return CONNECT_CODE_PREFIX + utf8ToBase64(json);
  }

  function decodeConnectCode(raw) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) {
      return { ok: false, error: '연결 코드를 입력해 주세요.' };
    }
    if (trimmed.indexOf(CONNECT_CODE_PREFIX) !== 0) {
      return { ok: false, error: '유효하지 않은 연결 코드 형식입니다. (FC1:으로 시작해야 합니다)' };
    }
    try {
      const encoded = trimmed.slice(CONNECT_CODE_PREFIX.length).trim();
      const jsonStr = base64ToUtf8(encoded);
      const parsed = JSON.parse(jsonStr);
      const token = parsed && typeof parsed.t === 'string' ? parsed.t.trim() : '';
      const gistId = extractGistId(parsed && parsed.g);
      if (!token || !gistId) {
        return { ok: false, error: '연결 코드에 토큰 또는 Gist ID가 누락되었습니다.' };
      }
      return { ok: true, token: token, gistId: gistId };
    } catch (err) {
      return { ok: false, error: '연결 코드를 해석할 수 없습니다.' };
    }
  }

  function getSanitizeDeletedFn() {
    const Storage = getStorage();
    if (Storage && typeof Storage.sanitizeDeletedItems === 'function') {
      return Storage.sanitizeDeletedItems;
    }
    return function () {
      return { decks: {}, folders: {}, matchHistory: {}, testHistory: {} };
    };
  }

  function mergeTombstoneMaps(localDel, remoteDel) {
    const sanitizeDeleted = getSanitizeDeletedFn();
    const l = sanitizeDeleted(localDel);
    const r = sanitizeDeleted(remoteDel);
    const merged = { decks: {}, folders: {}, matchHistory: {}, testHistory: {} };
    ['decks', 'folders', 'matchHistory', 'testHistory'].forEach(function (bucket) {
      const lb = l[bucket] || {};
      const rb = r[bucket] || {};
      Object.keys(lb).forEach(function (k) {
        merged[bucket][k] = lb[k];
      });
      Object.keys(rb).forEach(function (k) {
        merged[bucket][k] = Math.max(merged[bucket][k] || 0, rb[k]);
      });
    });
    return sanitizeDeleted(merged);
  }

  function mergeHistoryWithTombstones(localArr, remoteArr, deletedMap, sanitizeFn, preferUpdatedAt) {
    const del = deletedMap && typeof deletedMap === 'object' ? deletedMap : {};
    const byId = new Map();
    const insertItem = function (item) {
      if (!item || !item.id) return;
      if (del[item.id]) return;
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
        return;
      }
      if (preferUpdatedAt) {
        const existing = byId.get(item.id);
        const existingTs = Number(existing.updatedAt) || Number(existing.playedAt) || 0;
        const nextTs = Number(item.updatedAt) || Number(item.playedAt) || 0;
        if (nextTs >= existingTs) {
          byId.set(item.id, item);
        }
      }
    };
    (Array.isArray(localArr) ? localArr : []).forEach(insertItem);
    (Array.isArray(remoteArr) ? remoteArr : []).forEach(insertItem);
    return sanitizeFn(Array.from(byId.values()));
  }

  function buildPayload(state) {
    const sanitizeDeleted = getSanitizeDeletedFn();
    return {
      version: 1,
      syncedAt: Date.now(),
      activeDeckId: state && typeof state.activeDeckId === 'string' ? state.activeDeckId : null,
      folders: Array.isArray(state && state.folders) ? state.folders : [],
      decks: Array.isArray(state && state.decks) ? state.decks : [],
      matchHistory: Array.isArray(state && state.matchHistory) ? state.matchHistory : [],
      testHistory: Array.isArray(state && state.testHistory) ? state.testHistory : [],
      deletedItems: sanitizeDeleted(state && state.deletedItems),
      passCriteria: state && state.settings && state.settings.passCriteria ? state.settings.passCriteria : null
    };
  }

  function parseRemotePayload(rawContent) {
    const Storage = getStorage();
    if (!Storage || typeof Storage.sanitizeDeck !== 'function') {
      throw new Error('Storage 모듈을 찾을 수 없습니다.');
    }
    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.decks)) {
      throw new Error('유효한 플래시카드 동기화 데이터 형식이 아닙니다.');
    }

    const folders = Array.isArray(parsed.folders) && typeof Storage.sanitizeFolder === 'function'
      ? parsed.folders.map(Storage.sanitizeFolder).filter(Boolean)
      : [];
    const folderIdSet = new Set(folders.map(function (f) { return f.id; }));

    const decks = parsed.decks.map(Storage.sanitizeDeck).filter(Boolean).map(function (d) {
      if (d.folderId && !folderIdSet.has(d.folderId)) {
        d.folderId = null;
      }
      return d;
    });

    const activeDeckId = typeof parsed.activeDeckId === 'string' && decks.some(function (d) { return d.id === parsed.activeDeckId; })
      ? parsed.activeDeckId
      : (decks.length > 0 ? decks[0].id : null);
    const syncedAt = Number(parsed.syncedAt);
    const matchHistory = typeof Storage.sanitizeMatchHistory === 'function'
      ? Storage.sanitizeMatchHistory(parsed.matchHistory)
      : [];
    const testHistory = typeof Storage.sanitizeTestHistory === 'function'
      ? Storage.sanitizeTestHistory(parsed.testHistory)
      : [];
    const sanitizeDeleted = getSanitizeDeletedFn();
    const deletedItems = sanitizeDeleted(parsed.deletedItems);
    const passCriteria = parsed.passCriteria && typeof parsed.passCriteria === 'object' && typeof Storage.sanitizePassCriteria === 'function'
      ? Storage.sanitizePassCriteria(parsed.passCriteria)
      : null;

    return {
      version: 1,
      syncedAt: Number.isFinite(syncedAt) && syncedAt > 0 ? syncedAt : Date.now(),
      activeDeckId: activeDeckId,
      folders: folders,
      decks: decks,
      matchHistory: matchHistory,
      testHistory: testHistory,
      deletedItems: deletedItems,
      passCriteria: passCriteria
    };
  }

  function cloneFolderSanitized(rawFolder) {
    const Storage = getStorage();
    if (typeof Storage.sanitizeFolder !== 'function') return null;
    const copy = JSON.parse(JSON.stringify(rawFolder));
    return Storage.sanitizeFolder(copy);
  }

  function cloneDeckSanitized(rawDeck) {
    const Storage = getStorage();
    const copy = JSON.parse(JSON.stringify(rawDeck));
    return Storage.sanitizeDeck(copy);
  }

  function mergeRemoteDecks(localState, remotePayload, strategy) {
    const Storage = getStorage();
    const mode = strategy === 'append' || strategy === 'replace' ? strategy : 'merge';
    const sanitizeDeleted = getSanitizeDeletedFn();
    const remoteFolders = (Array.isArray(remotePayload && remotePayload.folders) ? remotePayload.folders : [])
      .map(cloneFolderSanitized)
      .filter(Boolean);
    const remoteDecks = (Array.isArray(remotePayload && remotePayload.decks) ? remotePayload.decks : [])
      .map(cloneDeckSanitized)
      .filter(Boolean);
    const remoteDeleted = sanitizeDeleted(remotePayload && remotePayload.deletedItems);

    if (!Array.isArray(localState.folders)) {
      localState.folders = [];
    }
    if (!Array.isArray(localState.decks)) {
      localState.decks = [];
    }
    const localDeleted = sanitizeDeleted(localState.deletedItems);
    const sanitizeHistory = typeof Storage.sanitizeMatchHistory === 'function'
      ? Storage.sanitizeMatchHistory
      : function (arr) { return Array.isArray(arr) ? arr.slice() : []; };
    const remoteHistory = sanitizeHistory(remotePayload && remotePayload.matchHistory || []);
    localState.matchHistory = sanitizeHistory(localState.matchHistory || []);
    const sanitizeTestHist = typeof Storage.sanitizeTestHistory === 'function'
      ? Storage.sanitizeTestHistory
      : function (arr) { return Array.isArray(arr) ? arr.slice() : []; };
    const remoteTestHistory = sanitizeTestHist(remotePayload && remotePayload.testHistory || []);
    localState.testHistory = sanitizeTestHist(localState.testHistory || []);

    if (mode === 'replace') {
      localState.deletedItems = remoteDeleted;
      localState.matchHistory = remoteHistory;
      localState.testHistory = remoteTestHistory;
      if (remotePayload && remotePayload.passCriteria && typeof Storage.sanitizePassCriteria === 'function') {
        localState.settings = localState.settings || {};
        localState.settings.passCriteria = Storage.sanitizePassCriteria(remotePayload.passCriteria);
      }
      localState.folders = remoteFolders;
      const folderSet = new Set(remoteFolders.map(function (f) { return f.id; }));
      localState.decks = remoteDecks.map(function (d) {
        if (d.folderId && !folderSet.has(d.folderId)) d.folderId = null;
        return d;
      });
      const remoteActive = remotePayload && remotePayload.activeDeckId;
      if (remoteActive && localState.decks.some(function (d) { return d.id === remoteActive; })) {
        localState.activeDeckId = remoteActive;
      } else {
        const firstActive = localState.decks.find(function (d) { return !d.archived; });
        localState.activeDeckId = firstActive ? firstActive.id : (localState.decks.length > 0 ? localState.decks[0].id : null);
      }
      return {
        added: localState.decks.length,
        updated: 0,
        keptLocal: 0,
        deletedDecks: 0,
        deletedFolders: 0,
        historyChanged: true,
        changed: true,
        total: localState.decks.length
      };
    }

    const mergedDeleted = mergeTombstoneMaps(localDeleted, remoteDeleted);

    if (mode === 'append') {
      localState.deletedItems = localDeleted;
      localState.matchHistory = mergeHistoryWithTombstones(localState.matchHistory, remoteHistory, mergedDeleted.matchHistory, sanitizeHistory, false);
      localState.testHistory = mergeHistoryWithTombstones(localState.testHistory, remoteTestHistory, mergedDeleted.testHistory, sanitizeTestHist, true);
      const existingNames = new Set(localState.decks.map(function (d) { return d.name; }));
      const localFolderSet = new Set(localState.folders.map(function (f) { return f.id; }));
      let firstAddedId = null;

      remoteDecks.forEach(function (rDeck) {
        rDeck.id = Storage.generateId('deck');
        if (rDeck.folderId && !localFolderSet.has(rDeck.folderId)) {
          rDeck.folderId = null;
        }
        if (existingNames.has(rDeck.name)) {
          rDeck.name = rDeck.name + ' (온라인)';
        }
        existingNames.add(rDeck.name);
        localState.decks.push(rDeck);
        if (!firstAddedId) firstAddedId = rDeck.id;
      });

      if (firstAddedId) {
        localState.activeDeckId = firstAddedId;
      }
      return {
        added: remoteDecks.length,
        updated: 0,
        keptLocal: localState.decks.length - remoteDecks.length,
        deletedDecks: 0,
        deletedFolders: 0,
        historyChanged: false,
        changed: remoteDecks.length > 0,
        total: localState.decks.length
      };
    }

    // mode === 'merge'
    const prevMatchJson = JSON.stringify(localState.matchHistory);
    const prevTestJson = JSON.stringify(localState.testHistory);
    localState.matchHistory = mergeHistoryWithTombstones(localState.matchHistory, remoteHistory, mergedDeleted.matchHistory, sanitizeHistory, false);
    localState.testHistory = mergeHistoryWithTombstones(localState.testHistory, remoteTestHistory, mergedDeleted.testHistory, sanitizeTestHist, true);
    const historyChanged = JSON.stringify(localState.matchHistory) !== prevMatchJson
      || JSON.stringify(localState.testHistory) !== prevTestJson;

    // 1) 폴더 병합 + Tombstone 반영 (로컬 collapsed UI 상태 유지)
    const folderCandidates = new Map();
    const localFolderIds = new Set();
    let deletedFolders = 0;

    localState.folders.forEach(function (f) {
      if (!f || !f.id) return;
      localFolderIds.add(f.id);
      folderCandidates.set(f.id, f);
    });

    remoteFolders.forEach(function (rFolder) {
      if (!rFolder || !rFolder.id) return;
      if (!folderCandidates.has(rFolder.id)) {
        folderCandidates.set(rFolder.id, rFolder);
        return;
      }
      const lFolder = folderCandidates.get(rFolder.id);
      const lTs = Number(lFolder.updatedAt) || 0;
      const rTs = Number(rFolder.updatedAt) || 0;
      if (rTs >= lTs) {
        folderCandidates.set(rFolder.id, {
          id: lFolder.id,
          name: rFolder.name,
          collapsed: Boolean(lFolder.collapsed),
          updatedAt: rTs
        });
      }
    });

    const nextFolders = [];
    folderCandidates.forEach(function (folder, id) {
      const fTs = Number(folder.updatedAt) || 0;
      const delTs = mergedDeleted.folders[id] || 0;
      if (delTs && delTs >= fTs) {
        if (localFolderIds.has(id)) {
          deletedFolders++;
        }
        return;
      }
      if (delTs) {
        delete mergedDeleted.folders[id];
      }
      nextFolders.push(folder);
    });
    localState.folders = nextFolders;
    const mergedFolderSet = new Set(localState.folders.map(function (f) { return f.id; }));

    // 2) 덱 병합 + Tombstone 반영
    const localDeckMap = new Map();
    let maxLocalUpdatedAt = 0;
    localState.decks.forEach(function (d) {
      if (!d || !d.id) return;
      localDeckMap.set(d.id, d);
      if (typeof d.updatedAt === 'number' && d.updatedAt > maxLocalUpdatedAt) {
        maxLocalUpdatedAt = d.updatedAt;
      }
    });
    const remoteDeckMap = new Map();
    remoteDecks.forEach(function (rd) {
      if (!rd || !rd.id) return;
      remoteDeckMap.set(rd.id, rd);
    });

    let added = 0;
    let updated = 0;
    let keptLocal = 0;
    let deletedDecks = 0;
    const nextDecks = [];
    const seenDeckIds = new Set();

    const decideDeck = function (id, lDeck, rDeck) {
      let chosen = null;
      let origin = 'local';
      if (lDeck && rDeck) {
        if ((rDeck.updatedAt || 0) >= (lDeck.updatedAt || 0)) {
          chosen = rDeck;
          origin = 'remote-update';
        } else {
          chosen = lDeck;
          origin = 'local';
        }
      } else if (rDeck) {
        chosen = rDeck;
        origin = 'remote-add';
      } else if (lDeck) {
        chosen = lDeck;
        origin = 'local';
      }
      if (!chosen) return;

      const cTs = Number(chosen.updatedAt) || 0;
      const delTs = mergedDeleted.decks[id] || 0;
      if (delTs && delTs >= cTs) {
        if (lDeck) deletedDecks++;
        return;
      }
      if (delTs) {
        delete mergedDeleted.decks[id];
      }

      if (chosen.folderId && !mergedFolderSet.has(chosen.folderId)) {
        chosen.folderId = null;
      }
      nextDecks.push(chosen);
      if (origin === 'remote-add') added++;
      else if (origin === 'remote-update') updated++;
      else keptLocal++;
    };

    localState.decks.forEach(function (lDeck) {
      if (!lDeck || !lDeck.id || seenDeckIds.has(lDeck.id)) return;
      seenDeckIds.add(lDeck.id);
      decideDeck(lDeck.id, lDeck, remoteDeckMap.get(lDeck.id) || null);
    });

    remoteDecks.forEach(function (rDeck) {
      if (!rDeck || !rDeck.id || seenDeckIds.has(rDeck.id)) return;
      seenDeckIds.add(rDeck.id);
      decideDeck(rDeck.id, localDeckMap.get(rDeck.id) || null, rDeck);
    });

    localState.decks = nextDecks;
    localState.deletedItems = sanitizeDeleted(mergedDeleted);

    const remoteActive = remotePayload && remotePayload.activeDeckId;
    const remoteSyncedAt = remotePayload && typeof remotePayload.syncedAt === 'number' ? remotePayload.syncedAt : 0;
    const hasRemoteActive = remoteActive && localState.decks.some(function (d) { return d.id === remoteActive; });

    if (remotePayload && remotePayload.passCriteria && remoteSyncedAt >= maxLocalUpdatedAt && typeof Storage.sanitizePassCriteria === 'function') {
      localState.settings = localState.settings || {};
      localState.settings.passCriteria = Storage.sanitizePassCriteria(remotePayload.passCriteria);
    }

    if (hasRemoteActive && (!localState.activeDeckId || remoteSyncedAt >= maxLocalUpdatedAt)) {
      localState.activeDeckId = remoteActive;
    } else if (!localState.activeDeckId || !localState.decks.some(function (d) { return d.id === localState.activeDeckId; })) {
      const firstActive = localState.decks.find(function (d) { return !d.archived; });
      localState.activeDeckId = firstActive ? firstActive.id : (localState.decks.length > 0 ? localState.decks[0].id : null);
    }

    return {
      added: added,
      updated: updated,
      keptLocal: keptLocal,
      deletedDecks: deletedDecks,
      deletedFolders: deletedFolders,
      historyChanged: historyChanged,
      changed: added > 0 || updated > 0 || deletedDecks > 0 || deletedFolders > 0 || historyChanged,
      total: localState.decks.length
    };
  }

  function mapHttpError(status, apiMsg) {
    const msg = typeof apiMsg === 'string' ? apiMsg : '';
    if (status === 401) {
      return 'GitHub 토큰이 올바르지 않거나 만료되었습니다. 토큰을 다시 확인해 주세요.';
    }
    if (status === 403) {
      if (/rate limit/i.test(msg)) {
        return 'GitHub API 요청 한도를 초과했습니다. 잠시 후 다시 시도하거나 토큰을 등록해 주세요.';
      }
      return 'GitHub 토큰에 gist 권한이 없습니다. 토큰 권한을 확인해 주세요.';
    }
    if (status === 404) {
      return '해당 Gist ID를 찾을 수 없습니다. ID를 다시 확인해 주세요.';
    }
    if (status === 429) {
      return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
    }
    return 'GitHub 동기화 요청에 실패했습니다. (HTTP ' + status + ')';
  }

  function buildGitHubHeaders(token, includeJsonBody) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (includeJsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    return headers;
  }

  async function pushDecks(state, config, options) {
    const token = config && typeof config.token === 'string' ? config.token.trim() : '';
    if (!token) {
      return { ok: false, error: 'GitHub 개인 액세스 토큰(gist 권한)을 먼저 입력해 주세요.' };
    }
    if (typeof fetch !== 'function') {
      return { ok: false, error: '현재 환경에서는 네트워크 요청(fetch)을 사용할 수 없습니다.' };
    }

    const gistId = extractGistId(config && config.gistId);
    const payload = buildPayload(state);
    const method = gistId ? 'PATCH' : 'POST';
    const url = gistId ? GITHUB_API_BASE + '/' + encodeURIComponent(gistId) : GITHUB_API_BASE;

    const bodyObj = {
      description: '플래시카드 웹앱 온라인 동기화 데이터',
      files: {}
    };
    if (!gistId) {
      bodyObj.public = false;
    }
    bodyObj.files[GIST_FILENAME] = {
      content: JSON.stringify(payload, null, 2)
    };

    const bodyJson = JSON.stringify(bodyObj);
    const fetchOpts = {
      method: method,
      headers: buildGitHubHeaders(token, true),
      body: bodyJson
    };
    if (options && options.keepalive && getUtf8ByteLength(bodyJson) <= KEEPALIVE_MAX_BYTES) {
      fetchOpts.keepalive = true;
    }

    try {
      const res = await fetch(url, fetchOpts);

      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        return { ok: false, error: mapHttpError(res.status, data && data.message) };
      }

      return {
        ok: true,
        gistId: data.id || gistId,
        syncedAt: payload.syncedAt,
        htmlUrl: data.html_url || ''
      };
    } catch (err) {
      return { ok: false, error: '네트워크 연결을 확인해 주세요. 온라인 저장에 실패했습니다.' };
    }
  }

  async function pullDecks(gistIdOrConfig) {
    const opts = typeof gistIdOrConfig === 'string'
      ? { gistId: gistIdOrConfig, token: '' }
      : (gistIdOrConfig || {});
    const gistId = extractGistId(opts.gistId);
    const token = typeof opts.token === 'string' ? opts.token.trim() : '';

    if (!gistId) {
      return { ok: false, error: '올바른 Gist ID 또는 공유 URL을 입력해 주세요.' };
    }
    if (typeof fetch !== 'function') {
      return { ok: false, error: '현재 환경에서는 네트워크 요청(fetch)을 사용할 수 없습니다.' };
    }

    try {
      const res = await fetch(GITHUB_API_BASE + '/' + encodeURIComponent(gistId), {
        method: 'GET',
        headers: buildGitHubHeaders(token, false)
      });

      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        return { ok: false, error: mapHttpError(res.status, data && data.message) };
      }

      const files = data && data.files ? data.files : {};
      let fileObj = files[GIST_FILENAME];
      if (!fileObj) {
        const keys = Object.keys(files);
        for (let i = 0; i < keys.length; i++) {
          if (/\.json$/i.test(keys[i])) {
            fileObj = files[keys[i]];
            break;
          }
        }
      }

      if (!fileObj) {
        return { ok: false, error: '이 Gist에서 플래시카드 동기화 파일(' + GIST_FILENAME + ')을 찾을 수 없습니다.' };
      }

      let rawContent = typeof fileObj.content === 'string' ? fileObj.content : '';
      if (fileObj.truncated && fileObj.raw_url) {
        const rawRes = await fetch(fileObj.raw_url);
        if (!rawRes.ok) {
          return { ok: false, error: '대용량 Gist 데이터를 불러오는 중 오류가 발생했습니다.' };
        }
        rawContent = await rawRes.text();
      }

      const payload = parseRemotePayload(rawContent);
      return {
        ok: true,
        gistId: data.id || gistId,
        payload: payload,
        updatedAt: data.updated_at || ''
      };
    } catch (err) {
      if (err && err.message && err.message.indexOf('유효한 플래시카드') !== -1) {
        return { ok: false, error: err.message };
      }
      if (err instanceof SyntaxError) {
        return { ok: false, error: 'Gist 파일의 JSON 형식을 해석할 수 없습니다.' };
      }
      return { ok: false, error: '네트워크 연결을 확인해 주세요. 온라인 불러오기에 실패했습니다.' };
    }
  }

  const api = {
    SYNC_CONFIG_KEY: SYNC_CONFIG_KEY,
    GIST_FILENAME: GIST_FILENAME,
    CONNECT_CODE_PREFIX: CONNECT_CODE_PREFIX,
    KEEPALIVE_MAX_BYTES: KEEPALIVE_MAX_BYTES,
    sanitizeIntervalMin: sanitizeIntervalMin,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    clearConfig: clearConfig,
    extractGistId: extractGistId,
    buildShareUrl: buildShareUrl,
    parseGistIdFromUrl: parseGistIdFromUrl,
    encodeConnectCode: encodeConnectCode,
    decodeConnectCode: decodeConnectCode,
    buildPayload: buildPayload,
    parseRemotePayload: parseRemotePayload,
    mergeRemoteDecks: mergeRemoteDecks,
    mapHttpError: mapHttpError,
    pushDecks: pushDecks,
    pullDecks: pullDecks
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Sync = api;
})(typeof window !== 'undefined' ? window : globalThis);
