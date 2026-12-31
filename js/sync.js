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
      autoSync: false,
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
      return {
        token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
        gistId: extractGistId(parsed.gistId),
        autoSync: Boolean(parsed.autoSync),
        lastSyncedAt: Number.isFinite(lastSyncedAt) && lastSyncedAt > 0 ? lastSyncedAt : 0
      };
    } catch (err) {
      return fallback;
    }
  }

  function saveConfig(cfg) {
    const data = {
      token: cfg && typeof cfg.token === 'string' ? cfg.token.trim() : '',
      gistId: extractGistId(cfg && cfg.gistId),
      autoSync: Boolean(cfg && cfg.autoSync),
      lastSyncedAt: cfg && Number.isFinite(Number(cfg.lastSyncedAt)) ? Number(cfg.lastSyncedAt) : 0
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

  function buildPayload(state) {
    return {
      version: 1,
      syncedAt: Date.now(),
      activeDeckId: state && typeof state.activeDeckId === 'string' ? state.activeDeckId : null,
      folders: Array.isArray(state && state.folders) ? state.folders : [],
      decks: Array.isArray(state && state.decks) ? state.decks : [],
      matchHistory: Array.isArray(state && state.matchHistory) ? state.matchHistory : [],
      testHistory: Array.isArray(state && state.testHistory) ? state.testHistory : [],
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
    const remoteFolders = (Array.isArray(remotePayload && remotePayload.folders) ? remotePayload.folders : [])
      .map(cloneFolderSanitized)
      .filter(Boolean);
    const remoteDecks = (Array.isArray(remotePayload && remotePayload.decks) ? remotePayload.decks : [])
      .map(cloneDeckSanitized)
      .filter(Boolean);

    if (!Array.isArray(localState.folders)) {
      localState.folders = [];
    }
    if (!Array.isArray(localState.decks)) {
      localState.decks = [];
    }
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
        localState.activeDeckId = localState.decks.length > 0 ? localState.decks[0].id : null;
      }
      return {
        added: localState.decks.length,
        updated: 0,
        keptLocal: 0,
        total: localState.decks.length
      };
    }

    if (mode === 'append') {
      localState.matchHistory = sanitizeHistory(localState.matchHistory.concat(remoteHistory));
      localState.testHistory = sanitizeTestHist(localState.testHistory.concat(remoteTestHistory));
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
        total: localState.decks.length
      };
    }

    // mode === 'merge'
    localState.matchHistory = sanitizeHistory(localState.matchHistory.concat(remoteHistory));
    localState.testHistory = sanitizeTestHist(localState.testHistory.concat(remoteTestHistory));
    const folderMap = new Map();
    localState.folders.forEach(function (f, idx) {
      folderMap.set(f.id, idx);
    });
    remoteFolders.forEach(function (rFolder) {
      if (folderMap.has(rFolder.id)) {
        const idx = folderMap.get(rFolder.id);
        localState.folders[idx].name = rFolder.name;
      } else {
        localState.folders.push(rFolder);
        folderMap.set(rFolder.id, localState.folders.length - 1);
      }
    });
    const mergedFolderSet = new Set(localState.folders.map(function (f) { return f.id; }));

    const localMap = new Map();
    let maxLocalUpdatedAt = 0;
    localState.decks.forEach(function (d, idx) {
      localMap.set(d.id, idx);
      if (typeof d.updatedAt === 'number' && d.updatedAt > maxLocalUpdatedAt) {
        maxLocalUpdatedAt = d.updatedAt;
      }
    });

    let added = 0;
    let updated = 0;
    let keptLocal = 0;
    const remoteMatchedIds = new Set();

    remoteDecks.forEach(function (rDeck) {
      if (rDeck.folderId && !mergedFolderSet.has(rDeck.folderId)) {
        rDeck.folderId = null;
      }
      if (localMap.has(rDeck.id)) {
        remoteMatchedIds.add(rDeck.id);
        const idx = localMap.get(rDeck.id);
        const lDeck = localState.decks[idx];
        if ((rDeck.updatedAt || 0) >= (lDeck.updatedAt || 0)) {
          localState.decks[idx] = rDeck;
          updated++;
        } else {
          keptLocal++;
        }
      } else {
        localState.decks.push(rDeck);
        localMap.set(rDeck.id, localState.decks.length - 1);
        added++;
      }
    });

    localState.decks.forEach(function (d) {
      if (d.folderId && !mergedFolderSet.has(d.folderId)) {
        d.folderId = null;
      }
      if (!remoteMatchedIds.has(d.id) && !remoteDecks.some(function (rd) { return rd.id === d.id; })) {
        keptLocal++;
      }
    });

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
      localState.activeDeckId = localState.decks.length > 0 ? localState.decks[0].id : null;
    }

    return {
      added: added,
      updated: updated,
      keptLocal: keptLocal,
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

  async function pushDecks(state, config) {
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

    try {
      const res = await fetch(url, {
        method: method,
        headers: buildGitHubHeaders(token, true),
        body: JSON.stringify(bodyObj)
      });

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
