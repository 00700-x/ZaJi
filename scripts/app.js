/**
 * ZaJi GitHub Open-Source Project Collector
 * Pure ES Module — Per-account collections, automatic Star sync, optional private Gist sync
 */

const STORAGE_KEY = 'zaji-oss-collection-v1';
const THEME_KEY = 'zaji-theme';
const VIEW_KEY = 'zaji-view-mode';
const ACTIVE_USER_KEY = 'zaji-active-user';
const SKIP_ONBOARD_KEY = 'zaji-onboarding-skipped';
const USER_DATA_PREFIX = 'zaji-user-data:';
const USER_TOKEN_PREFIX = 'zaji-user-token:';
const GIST_FILENAME = 'zaji-collection.json';
const GIST_DESCRIPTION = 'ZaJi Personal Open-Source Collection';
const STAR_SYNC_COOLDOWN_MS = 60 * 1000;
const GIST_PUSH_DEBOUNCE_MS = 1500;
const DEFAULT_CATEGORIES = ['开发工具', 'AI 与自动化', '效率与自托管', '前端与设计', '网络与系统'];
const UNCATEGORIZED = '未分类';

const STATUS_LABELS = {
  active: '在用',
  todo: '待试',
  backup: '备用',
  deprecated: '弃用',
};

const VALID_STATUSES = new Set(Object.keys(STATUS_LABELS));

const LANGUAGE_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572a5',
  Go: '#00add8',
  Rust: '#dea584',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  'C#': '#178600',
  Swift: '#f05138',
  Kotlin: '#a97bff',
  Ruby: '#701516',
  PHP: '#4f5d95',
  Shell: '#89e051',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Dart: '#00b4ab',
  Zig: '#ec915c',
};

/* ==========================================================================
   Safe Storage Helpers
   ========================================================================== */

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function getUserDataKey(username) {
  return `${USER_DATA_PREFIX}${username.toLowerCase()}`;
}

function getUserTokenKey(username) {
  return `${USER_TOKEN_PREFIX}${username.toLowerCase()}`;
}

const state = {
  categories: [],
  projects: [],
  dismissedRepos: [],
  activeCategory: 'ALL',
  activeStatus: 'ALL',
  activeLanguage: 'ALL',
  activeTag: null,
  tagBarOpen: false,
  searchQuery: '',
  isComposing: false,
  sortBy: 'pinned-newest',
  viewMode: storageGet(VIEW_KEY) || 'grid',
  hasLocalChanges: false,
  baseUpdatedAt: '',
  pendingRemoteSeed: null,
  renamingCategory: null,
  duplicateProjectId: null,
  lastFocusedElement: null,
  // Account & auto-sync state
  account: {
    username: '',
    token: '',
    autoSync: true,
    gistId: '',
    gistUrl: '',
    lastStarSyncAt: '',
    lastGistSyncAt: '',
    updatedAt: '',
    isSyncingStars: false,
    isSyncingGist: false,
  },
  lastStarCheckTs: 0,
  gistPushTimer: null,
};

// DOM References
const el = {
  syncBanner: document.getElementById('sync-banner'),
  syncBannerDesc: document.getElementById('sync-banner-desc'),
  btnSyncMerge: document.getElementById('btn-sync-merge'),
  btnSyncReplace: document.getElementById('btn-sync-replace'),
  btnSyncDismiss: document.getElementById('btn-sync-dismiss'),

  btnAccount: document.getElementById('btn-account'),
  accountBtnLabel: document.getElementById('account-btn-label'),

  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select'),
  statusSelect: document.getElementById('status-select'),
  languageSelect: document.getElementById('language-select'),
  btnToggleTags: document.getElementById('btn-toggle-tags'),
  tagBar: document.getElementById('tag-bar'),
  btnViewGrid: document.getElementById('btn-view-grid'),
  btnViewList: document.getElementById('btn-view-list'),
  categoryTabs: document.getElementById('category-tabs'),
  activeFilters: document.getElementById('active-filters'),
  resultsCount: document.getElementById('results-count'),
  storageHint: document.getElementById('storage-hint'),
  projectsContainer: document.getElementById('projects-container'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDesc: document.getElementById('empty-desc'),
  btnEmptyReset: document.getElementById('btn-empty-reset'),
  btnEmptyAdd: document.getElementById('btn-empty-add'),
  btnAddProject: document.getElementById('btn-add-project'),
  btnManageCategories: document.getElementById('btn-manage-categories'),
  btnDataMenu: document.getElementById('btn-data-menu'),
  btnThemeToggle: document.getElementById('btn-theme-toggle'),

  // Project Modal
  projectModal: document.getElementById('project-modal'),
  projectModalTitle: document.getElementById('project-modal-title'),
  projectForm: document.getElementById('project-form'),
  fieldId: document.getElementById('field-id'),
  fieldUrl: document.getElementById('field-url'),
  fieldName: document.getElementById('field-name'),
  fieldCategory: document.getElementById('field-category'),
  fieldSummary: document.getElementById('field-summary'),
  fieldTags: document.getElementById('field-tags'),
  fieldStatus: document.getElementById('field-status'),
  fieldLanguage: document.getElementById('field-language'),
  fieldStars: document.getElementById('field-stars'),
  fieldLicense: document.getElementById('field-license'),
  fieldHomepage: document.getElementById('field-homepage'),
  fieldPushedAt: document.getElementById('field-pushed-at'),
  fieldPinned: document.getElementById('field-pinned'),
  fieldArchived: document.getElementById('field-archived'),
  btnFetchGithub: document.getElementById('btn-fetch-github'),
  fetchStatus: document.getElementById('fetch-status'),
  duplicateNotice: document.getElementById('duplicate-notice'),
  duplicateNoticeText: document.getElementById('duplicate-notice-text'),
  btnEditExisting: document.getElementById('btn-edit-existing'),

  // Category Modal
  categoryModal: document.getElementById('category-modal'),
  addCategoryForm: document.getElementById('add-category-form'),
  newCategoryInput: document.getElementById('new-category-input'),
  categoryManageList: document.getElementById('category-manage-list'),

  // Data Modal
  dataModal: document.getElementById('data-modal'),
  starImportForm: document.getElementById('star-import-form'),
  inputStarUsername: document.getElementById('input-star-username'),
  btnImportStars: document.getElementById('btn-import-stars'),
  starImportStatus: document.getElementById('star-import-status'),
  btnRefreshMeta: document.getElementById('btn-refresh-meta'),
  refreshMetaStatus: document.getElementById('refresh-meta-status'),
  btnExportJson: document.getElementById('btn-export-json'),
  btnCopyJson: document.getElementById('btn-copy-json'),
  inputImportMerge: document.getElementById('input-import-merge'),
  inputImportReplace: document.getElementById('input-import-replace'),
  btnResetDefault: document.getElementById('btn-reset-default'),

  // Account Modal
  accountModal: document.getElementById('account-modal'),
  accountStatusCard: document.getElementById('account-status-card'),
  accountCurrentName: document.getElementById('account-current-name'),
  accountSyncMeta: document.getElementById('account-sync-meta'),
  btnAccountLogout: document.getElementById('btn-account-logout'),
  btnSyncStarsNow: document.getElementById('btn-sync-stars-now'),
  btnGistPush: document.getElementById('btn-gist-push'),
  btnGistPull: document.getElementById('btn-gist-pull'),
  linkAccountGist: document.getElementById('link-account-gist'),
  accountGistStatus: document.getElementById('account-gist-status'),
  accountDismissedRow: document.getElementById('account-dismissed-row'),
  accountDismissedCount: document.getElementById('account-dismissed-count'),
  btnClearDismissed: document.getElementById('btn-clear-dismissed'),
  accountForm: document.getElementById('account-form'),
  inputAccountUsername: document.getElementById('input-account-username'),
  inputAccountToken: document.getElementById('input-account-token'),
  inputAccountAutosync: document.getElementById('input-account-autosync'),
  accountFormStatus: document.getElementById('account-form-status'),
  btnAccountSkip: document.getElementById('btn-account-skip'),
  btnAccountSubmit: document.getElementById('btn-account-submit'),

  toastContainer: document.getElementById('toast-container'),
};

/* ==========================================================================
   Utilities & Security Validation
   ========================================================================== */

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

function formatStars(num) {
  const n = Number(num) || 0;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatRelativeDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays <= 0) return '今天';
  if (diffDays < 30) return `${diffDays} 天前`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} 个月前`;
  return date.toISOString().slice(0, 7);
}

function toDateInputValue(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function parseGithubInput(raw) {
  const input = String(raw || '').trim();
  if (!input) return null;

  const urlMatch = input.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/.*)?$/i
  );
  if (urlMatch) {
    const owner = urlMatch[1];
    const repo = urlMatch[2].replace(/\.git$/i, '');
    return { owner, repo, fullName: `${owner}/${repo}`, url: `https://github.com/${owner}/${repo}` };
  }

  const shortMatch = input.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    const owner = shortMatch[1];
    const repo = shortMatch[2].replace(/\.git$/i, '');
    return { owner, repo, fullName: `${owner}/${repo}`, url: `https://github.com/${owner}/${repo}` };
  }

  return null;
}

function parseTags(raw) {
  if (!raw) return [];
  return [
    ...new Set(
      String(raw)
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ].slice(0, 8);
}

function getLangColor(lang) {
  if (!lang) return '#8b949e';
  return LANGUAGE_COLORS[lang] || '#8b949e';
}

function generateId() {
  return `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getDedupKey(project) {
  const repo = String(project.repo || '').trim().toLowerCase();
  if (repo) return `repo:${repo}`;
  const url = sanitizeUrl(project.url).toLowerCase().replace(/\/+$/, '');
  if (url) return `url:${url}`;
  return `name:${String(project.name || '').trim().toLowerCase()}`;
}

function normalizeLicense(raw) {
  const value = String(raw || '').trim();
  if (!value || value === 'NOASSERTION') return '';
  return value;
}

function getAuthHeaders(token = state.account.token) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function showToast(message, options = {}) {
  const toast = document.createElement('div');
  toast.className = 'toast';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toast.appendChild(textSpan);

  if (options.undoAction) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'toast-undo';
    undoBtn.textContent = '撤销';
    undoBtn.addEventListener('click', () => {
      options.undoAction();
      toast.remove();
    });
    toast.appendChild(undoBtn);
  }

  el.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 180ms ease';
    setTimeout(() => toast.remove(), 200);
  }, options.duration || 3200);
}

/* ==========================================================================
   Persistence (Per-Account Isolated Storage + Demo Mode Repo Seed)
   ========================================================================== */

function normalizeDataset(raw) {
  const projects = Array.isArray(raw?.projects)
    ? raw.projects.map((p) => {
        const parsed = parseGithubInput(p.repo || p.url || '');
        const safeUrl = sanitizeUrl(p.url) || (parsed ? parsed.url : '');
        const safeHomepage = sanitizeUrl(p.homepage);
        const status = VALID_STATUSES.has(p.status) ? p.status : '';
        return {
          id: String(p.id || '').trim() || generateId(),
          name: String(p.name || '').trim() || (parsed ? parsed.repo : '未命名项目'),
          repo: String(p.repo || (parsed ? parsed.fullName : '')).trim(),
          url: safeUrl,
          homepage: safeHomepage,
          category: String(p.category || '').trim() || UNCATEGORIZED,
          summary: String(p.summary || '').trim(),
          tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).trim()).filter(Boolean) : [],
          language: String(p.language || '').trim(),
          stars: Math.max(0, Number(p.stars) || 0),
          status,
          license: normalizeLicense(p.license),
          pushedAt: String(p.pushedAt || '').trim(),
          archived: Boolean(p.archived),
          pinned: Boolean(p.pinned),
          source: String(p.source || '').trim(),
          addedAt: p.addedAt || new Date().toISOString(),
        };
      })
    : [];

  const categorySet = new Set(Array.isArray(raw?.categories) ? raw.categories.filter(Boolean) : []);
  for (const p of projects) {
    if (p.category && p.category !== UNCATEGORIZED) {
      categorySet.add(p.category);
    }
  }

  const dismissedRepos = Array.isArray(raw?.dismissedRepos)
    ? [...new Set(raw.dismissedRepos.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean))]
    : [];

  return {
    version: 2,
    updatedAt: String(raw?.updatedAt || ''),
    categories: [...categorySet],
    projects,
    dismissedRepos,
  };
}

function buildExportPayload() {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    categories: state.categories,
    projects: state.projects,
    ...(state.account.username ? { dismissedRepos: state.dismissedRepos } : {}),
  };
}

function updateAccountButtonUI() {
  if (state.account.username) {
    el.accountBtnLabel.textContent = `@${state.account.username}`;
    el.btnAccount.classList.add('is-bound');
    el.btnAccount.title = `已绑定 @${state.account.username}，点击管理同步`;
    el.inputStarUsername.value = state.account.username;
  } else {
    el.accountBtnLabel.textContent = '绑定账号';
    el.btnAccount.classList.remove('is-bound');
    el.btnAccount.title = '绑定或切换我的 GitHub 账号';
  }
}

function updateStorageHint() {
  if (state.account.username) {
    if (state.account.isSyncingStars) {
      el.storageHint.textContent = `正在同步 @${state.account.username} 的 GitHub Star…`;
      el.storageHint.classList.remove('dirty');
      return;
    }
    const syncPart = state.account.lastStarSyncAt
      ? `Star 同步于 ${formatRelativeDate(state.account.lastStarSyncAt)}`
      : '等待首次同步 Star';
    const cloudPart = state.account.token
      ? state.account.gistId
        ? '已连接私有 Gist 云同步'
        : '已配置 Token（可同步私有 Gist）'
      : '仅保存在当前浏览器';
    el.storageHint.textContent = `@${state.account.username} 专属收藏 / ${syncPart} / ${cloudPart}`;
    el.storageHint.classList.remove('dirty');
    return;
  }

  if (state.hasLocalChanges) {
    el.storageHint.textContent = '示例模式（含本地修改），绑定账号可拥有独立收藏';
    el.storageHint.classList.add('dirty');
  } else {
    el.storageHint.textContent = '示例模式（来自仓库 data/projects.json），绑定账号后自动收藏你的 Star';
    el.storageHint.classList.remove('dirty');
  }
}

function saveLocalChanges(options = {}) {
  const now = new Date().toISOString();
  state.account.updatedAt = now;

  if (state.account.username) {
    const userPayload = {
      version: 2,
      updatedAt: now,
      categories: state.categories,
      projects: state.projects,
      dismissedRepos: state.dismissedRepos,
      autoSync: state.account.autoSync,
      gistId: state.account.gistId,
      gistUrl: state.account.gistUrl,
      lastStarSyncAt: state.account.lastStarSyncAt,
      lastGistSyncAt: state.account.lastGistSyncAt,
    };
    const ok = storageSet(getUserDataKey(state.account.username), JSON.stringify(userPayload));
    if (!ok) {
      showToast('浏览器本地存储不可用或已满，请及时导出 JSON 备份');
    }
    updateStorageHint();
    if (!options.skipGistPush && state.account.token) {
      scheduleGistPush();
    }
    return;
  }

  state.hasLocalChanges = true;
  const payload = {
    ...buildExportPayload(),
    updatedAt: now,
    dirty: true,
    baseUpdatedAt: state.baseUpdatedAt,
  };
  const ok = storageSet(STORAGE_KEY, JSON.stringify(payload));
  if (!ok) {
    showToast('浏览器本地存储不可用或已满，请及时导出 JSON 备份');
  }
  updateStorageHint();
}

function clearDemoLocalChanges(repoUpdatedAt = '') {
  state.hasLocalChanges = false;
  state.baseUpdatedAt = repoUpdatedAt;
  state.pendingRemoteSeed = null;
  el.syncBanner.hidden = true;
  storageRemove(STORAGE_KEY);
  updateStorageHint();
}

async function fetchRepoSeed() {
  const res = await fetch('./data/projects.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function mergeDatasets(targetProjects, sourceProjects, targetCats, sourceCats) {
  const existingKeys = new Set(targetProjects.map(getDedupKey));
  let added = 0;
  for (const p of sourceProjects) {
    const key = getDedupKey(p);
    if (!existingKeys.has(key)) {
      targetProjects.push(p);
      existingKeys.add(key);
      added++;
    }
  }
  const mergedCats = [...new Set([...targetCats, ...sourceCats])].filter(
    (c) => c && c !== UNCATEGORIZED
  );
  return { added, categories: mergedCats };
}

function isRemoteNewer(remoteUpdatedAt, baseUpdatedAt) {
  if (!remoteUpdatedAt) return false;
  if (!baseUpdatedAt) return true;
  const remoteTime = new Date(remoteUpdatedAt).getTime();
  const baseTime = new Date(baseUpdatedAt).getTime();
  if (Number.isNaN(remoteTime) || Number.isNaN(baseTime)) {
    return remoteUpdatedAt !== baseUpdatedAt;
  }
  return remoteTime > baseTime;
}

function loadUserAccountFromStorage(username) {
  const cleanUser = username.trim();
  state.account.username = cleanUser;
  state.account.token = storageGet(getUserTokenKey(cleanUser)) || '';
  state.pendingRemoteSeed = null;
  state.hasLocalChanges = false;
  el.syncBanner.hidden = true;

  const raw = storageGet(getUserDataKey(cleanUser));
  if (raw) {
    try {
      const parsedRaw = JSON.parse(raw);
      const normalized = normalizeDataset(parsedRaw);
      state.categories = normalized.categories.length > 0 ? normalized.categories : [...DEFAULT_CATEGORIES];
      state.projects = normalized.projects;
      state.dismissedRepos = normalized.dismissedRepos;
      state.account.autoSync = parsedRaw.autoSync !== undefined ? Boolean(parsedRaw.autoSync) : true;
      state.account.gistId = String(parsedRaw.gistId || '');
      state.account.gistUrl = sanitizeUrl(parsedRaw.gistUrl);
      state.account.lastStarSyncAt = String(parsedRaw.lastStarSyncAt || '');
      state.account.lastGistSyncAt = String(parsedRaw.lastGistSyncAt || '');
      state.account.updatedAt = String(parsedRaw.updatedAt || '');
      return true;
    } catch {
      // Corrupt data: start fresh
    }
  }

  state.categories = [...DEFAULT_CATEGORIES];
  state.projects = [];
  state.dismissedRepos = [];
  state.account.autoSync = true;
  state.account.gistId = '';
  state.account.gistUrl = '';
  state.account.lastStarSyncAt = '';
  state.account.lastGistSyncAt = '';
  state.account.updatedAt = '';
  return false;
}

async function loadDemoModeData() {
  state.account.username = '';
  state.account.token = '';
  state.account.gistId = '';
  state.account.gistUrl = '';
  state.account.lastStarSyncAt = '';
  state.account.lastGistSyncAt = '';
  state.dismissedRepos = [];

  let localPayload = null;
  const saved = storageGet(STORAGE_KEY);
  if (saved) {
    try {
      const parsedRaw = JSON.parse(saved);
      if (parsedRaw && Array.isArray(parsedRaw.projects)) {
        const normalized = normalizeDataset(parsedRaw);
        localPayload = {
          ...normalized,
          dirty: parsedRaw.dirty !== undefined ? Boolean(parsedRaw.dirty) : true,
          baseUpdatedAt: String(parsedRaw.baseUpdatedAt || parsedRaw.updatedAt || ''),
        };
      }
    } catch {
      storageRemove(STORAGE_KEY);
    }
  }

  let remoteSeed = null;
  try {
    remoteSeed = normalizeDataset(await fetchRepoSeed());
  } catch (err) {
    console.warn('Could not load data/projects.json:', err);
  }

  if (localPayload && localPayload.dirty) {
    state.categories = localPayload.categories;
    state.projects = localPayload.projects;
    state.hasLocalChanges = true;
    state.baseUpdatedAt = localPayload.baseUpdatedAt;

    if (remoteSeed && isRemoteNewer(remoteSeed.updatedAt, localPayload.baseUpdatedAt)) {
      state.pendingRemoteSeed = remoteSeed;
      const dateStr = remoteSeed.updatedAt ? remoteSeed.updatedAt.slice(0, 10) : '最新';
      el.syncBannerDesc.textContent = `远端 data/projects.json（${dateStr}，共 ${remoteSeed.projects.length} 项）有更新，而当前浏览器有未导出的本地修改。`;
      el.syncBanner.hidden = false;
    }
  } else if (remoteSeed) {
    state.categories = remoteSeed.categories;
    state.projects = remoteSeed.projects;
    state.hasLocalChanges = false;
    state.baseUpdatedAt = remoteSeed.updatedAt;
    if (localPayload && !localPayload.dirty) {
      storageRemove(STORAGE_KEY);
    }
  } else {
    state.categories = [...DEFAULT_CATEGORIES];
    state.projects = [];
    state.hasLocalChanges = false;
  }
}

async function loadInitialData() {
  const activeUser = storageGet(ACTIVE_USER_KEY);
  if (activeUser) {
    loadUserAccountFromStorage(activeUser);
    updateAccountButtonUI();
    updateStorageHint();
    renderAll();

    // If token is configured, try pulling newer collection from private Gist first
    if (state.account.token) {
      await pullFromGist({ silent: true, mergeIfNewer: true });
    }
    if (state.account.autoSync) {
      syncUserStars({ silent: true, force: true });
    }
    return;
  }

  await loadDemoModeData();
  updateAccountButtonUI();
  updateStorageHint();
  renderAll();

  // First-time onboarding prompt (user can bind their own GitHub or skip to demo)
  if (!storageGet(SKIP_ONBOARD_KEY)) {
    openAccountModal({ onboarding: true });
  }
}

/* ==========================================================================
   GitHub Star Auto-Sync Engine
   ========================================================================== */

async function fetchUserStarredRepos(username, token) {
  const headers = getAuthHeaders(token);
  let useAuthenticatedEndpoint = false;

  if (token) {
    try {
      const meRes = await fetch('https://api.github.com/user', { headers });
      if (meRes.ok) {
        const me = await meRes.json();
        if (me?.login && me.login.toLowerCase() === username.toLowerCase()) {
          useAuthenticatedEndpoint = true;
        }
      }
    } catch {
      // Fallback to public endpoint
    }
  }

  const baseUrl = useAuthenticatedEndpoint
    ? 'https://api.github.com/user/starred?sort=created&direction=desc&per_page=100'
    : `https://api.github.com/users/${encodeURIComponent(username)}/starred?sort=created&direction=desc&per_page=100`;

  const starHeaders = {
    ...headers,
    Accept: 'application/vnd.github.star+json',
  };

  const results = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(`${baseUrl}&page=${page}`, { headers: starHeaders });
    if (res.status === 404) {
      throw new Error(`未找到 GitHub 用户「${username}」。`);
    }
    if (res.status === 401) {
      throw new Error('GitHub Token 无效或已过期，请检查或留空仅同步公开 Star。');
    }
    if (res.status === 403) {
      const err = new Error('GitHub API 请求频率已达上限，请稍后再试（填入 Token 可提升至 5000 次/小时）。');
      err.rateLimited = true;
      throw err;
    }
    if (!res.ok) {
      throw new Error(`读取 Star 失败 (HTTP ${res.status})`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const item of batch) {
      const repo = item.repo || item;
      const starredAt = item.starred_at || '';
      if (repo && repo.full_name) {
        results.push({ repo, starredAt });
      }
    }
    if (batch.length < 100) break;
  }

  return results;
}

async function syncUserStars(options = {}) {
  const { silent = false, force = false } = options;
  const username = state.account.username;
  if (!username) return;
  if (state.account.isSyncingStars) return;

  const nowTs = Date.now();
  if (!force && nowTs - state.lastStarCheckTs < STAR_SYNC_COOLDOWN_MS) {
    return;
  }
  state.lastStarCheckTs = nowTs;
  state.account.isSyncingStars = true;
  updateStorageHint();
  updateAccountModalUI();

  try {
    const starred = await fetchUserStarredRepos(username, state.account.token);
    const dismissedSet = new Set(state.dismissedRepos);
    const byKey = new Map(state.projects.map((p) => [getDedupKey(p), p]));

    let added = 0;
    let updated = 0;

    for (const { repo: r, starredAt } of starred) {
      const repoKey = `repo:${r.full_name.toLowerCase()}`;
      const existing = byKey.get(repoKey);

      if (existing) {
        // Keep user's category, summary, tags, status & pin; refresh live repo metadata only
        let changed = false;
        if (typeof r.stargazers_count === 'number' && existing.stars !== r.stargazers_count) {
          existing.stars = r.stargazers_count;
          changed = true;
        }
        if (r.language && existing.language !== r.language) {
          existing.language = r.language;
          changed = true;
        }
        if (r.pushed_at && existing.pushedAt !== r.pushed_at) {
          existing.pushedAt = r.pushed_at;
          changed = true;
        }
        const lic = normalizeLicense(r.license?.spdx_id);
        if (lic && existing.license !== lic) {
          existing.license = lic;
          changed = true;
        }
        if (Boolean(r.archived) !== existing.archived) {
          existing.archived = Boolean(r.archived);
          changed = true;
        }
        if (!existing.homepage && r.homepage) {
          existing.homepage = sanitizeUrl(r.homepage);
          changed = true;
        }
        if (changed) updated++;
        continue;
      }

      if (dismissedSet.has(r.full_name.toLowerCase())) {
        continue;
      }

      const newProject = {
        id: generateId(),
        name: r.name || r.full_name,
        repo: r.full_name,
        url: sanitizeUrl(r.html_url),
        homepage: sanitizeUrl(r.homepage),
        category: UNCATEGORIZED,
        summary: String(r.description || '').trim() || '来自 GitHub Star 自动收藏，待补充简介。',
        tags: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
        language: r.language || '',
        stars: Number(r.stargazers_count) || 0,
        status: 'todo',
        license: normalizeLicense(r.license?.spdx_id),
        pushedAt: r.pushed_at || '',
        archived: Boolean(r.archived),
        pinned: false,
        source: 'star',
        addedAt: starredAt || new Date().toISOString(),
      };
      state.projects.unshift(newProject);
      byKey.set(repoKey, newProject);
      added++;
    }

    state.account.lastStarSyncAt = new Date().toISOString();
    saveLocalChanges({ skipGistPush: added === 0 && updated === 0 });
    if (added > 0 || updated > 0) {
      renderAll();
    }

    if (added > 0) {
      showToast(`已自动收藏 ${added} 个新 Star 项目`);
    } else if (!silent) {
      showToast(`Star 已是最新（扫描 ${starred.length} 项）`);
    }
    return { ok: true, added, updated, scanned: starred.length };
  } catch (err) {
    const message = err.message || '同步 Star 失败';
    if (!silent) {
      showToast(message);
    } else {
      console.warn('Auto Star sync skipped:', message);
    }
    return { ok: false, error: message };
  } finally {
    state.account.isSyncingStars = false;
    updateStorageHint();
    updateAccountModalUI();
  }
}

/* ==========================================================================
   Optional Private GitHub Gist Cross-Device Sync
   ========================================================================== */

function scheduleGistPush() {
  if (!state.account.token || !state.account.username) return;
  if (state.gistPushTimer) clearTimeout(state.gistPushTimer);
  state.gistPushTimer = setTimeout(() => {
    pushToGist({ silent: true });
  }, GIST_PUSH_DEBOUNCE_MS);
}

async function findExistingGistId(token) {
  const res = await fetch('https://api.github.com/gists?per_page=100', {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) {
    throw new Error(`查询 Gist 失败 (HTTP ${res.status})`);
  }
  const gists = await res.json();
  if (!Array.isArray(gists)) return '';
  const match = gists.find(
    (g) => g.files && Object.prototype.hasOwnProperty.call(g.files, GIST_FILENAME)
  );
  if (match) {
    state.account.gistUrl = sanitizeUrl(match.html_url);
    return match.id;
  }
  return '';
}

async function pushToGist(options = {}) {
  const { silent = false } = options;
  const token = state.account.token;
  if (!token || !state.account.username) return;
  if (state.account.isSyncingGist) return;

  state.account.isSyncingGist = true;
  setGistStatus('正在上传到私有 Gist…', '');

  try {
    let gistId = state.account.gistId;
    if (!gistId) {
      gistId = await findExistingGistId(token);
      state.account.gistId = gistId;
    }

    const bodyContent = JSON.stringify(
      {
        version: 2,
        username: state.account.username,
        updatedAt: state.account.updatedAt || new Date().toISOString(),
        categories: state.categories,
        projects: state.projects,
        dismissedRepos: state.dismissedRepos,
      },
      null,
      2
    );

    const endpoint = gistId
      ? `https://api.github.com/gists/${gistId}`
      : 'https://api.github.com/gists';
    const method = gistId ? 'PATCH' : 'POST';

    const res = await fetch(endpoint, {
      method,
      headers: {
        ...getAuthHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files: {
          [GIST_FILENAME]: { content: bodyContent },
        },
      }),
    });

    if (res.status === 401 || res.status === 403 || res.status === 404) {
      throw new Error('Gist 写入失败，请确认 Token 有效且已勾选 gist 权限。');
    }
    if (!res.ok) {
      throw new Error(`Gist 上传失败 (HTTP ${res.status})`);
    }

    const data = await res.json();
    state.account.gistId = data.id;
    state.account.gistUrl = sanitizeUrl(data.html_url);
    state.account.lastGistSyncAt = new Date().toISOString();
    saveLocalChanges({ skipGistPush: true });
    updateAccountModalUI();
    setGistStatus(`已同步到私有 Gist（${formatRelativeDate(state.account.lastGistSyncAt)}）`, 'status-ok');
    if (!silent) showToast('已上传到私有 Gist');
  } catch (err) {
    setGistStatus(err.message || 'Gist 同步失败', 'status-err');
    if (!silent) showToast(err.message || 'Gist 同步失败');
  } finally {
    state.account.isSyncingGist = false;
  }
}

async function pullFromGist(options = {}) {
  const { silent = false, mergeIfNewer = false } = options;
  const token = state.account.token;
  if (!token || !state.account.username) return;
  if (state.account.isSyncingGist) return;

  state.account.isSyncingGist = true;
  setGistStatus('正在检查私有 Gist…', '');

  try {
    let gistId = state.account.gistId;
    if (!gistId) {
      gistId = await findExistingGistId(token);
      state.account.gistId = gistId;
    }

    if (!gistId) {
      setGistStatus('尚未创建私有 Gist，点击「上传私有 Gist」即可开启跨设备同步。', '');
      if (!silent) showToast('未找到已有私有 Gist，请先上传');
      return;
    }

    const res = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers: getAuthHeaders(token),
    });
    if (!res.ok) {
      throw new Error(`读取 Gist 失败 (HTTP ${res.status})`);
    }
    const data = await res.json();
    state.account.gistUrl = sanitizeUrl(data.html_url);
    const file = data.files?.[GIST_FILENAME];
    if (!file || !file.content) {
      throw new Error('Gist 中未找到 zaji-collection.json 文件。');
    }

    const remote = normalizeDataset(JSON.parse(file.content));
    const remoteIsNewer = isRemoteNewer(remote.updatedAt, state.account.updatedAt);

    if (mergeIfNewer && !remoteIsNewer && state.projects.length > 0) {
      setGistStatus('当前已是与私有 Gist 一致的最新版本', 'status-ok');
      return;
    }

    if (mergeIfNewer && state.projects.length > 0) {
      const { added, categories } = mergeDatasets(
        state.projects,
        remote.projects,
        state.categories,
        remote.categories
      );
      state.categories = categories;
      state.dismissedRepos = [...new Set([...state.dismissedRepos, ...remote.dismissedRepos])];
      state.account.lastGistSyncAt = new Date().toISOString();
      saveLocalChanges({ skipGistPush: true });
      renderAll();
      setGistStatus(`已从私有 Gist 合并更新（新增 ${added} 项）`, 'status-ok');
      if (added > 0) showToast(`已从私有 Gist 同步 ${added} 个项目`);
      return;
    }

    state.categories = remote.categories.length > 0 ? remote.categories : [...DEFAULT_CATEGORIES];
    state.projects = remote.projects;
    state.dismissedRepos = remote.dismissedRepos;
    state.account.lastGistSyncAt = new Date().toISOString();
    saveLocalChanges({ skipGistPush: true });
    renderAll();
    updateAccountModalUI();
    setGistStatus(`已从私有 Gist 拉取 ${remote.projects.length} 个项目`, 'status-ok');
    if (!silent) showToast(`已从私有 Gist 拉取 ${remote.projects.length} 个项目`);
  } catch (err) {
    setGistStatus(err.message || 'Gist 拉取失败', 'status-err');
    if (!silent) showToast(err.message || 'Gist 拉取失败');
  } finally {
    state.account.isSyncingGist = false;
  }
}

function setGistStatus(text, cls) {
  if (!el.accountGistStatus) return;
  el.accountGistStatus.hidden = !text;
  el.accountGistStatus.textContent = text;
  el.accountGistStatus.className = cls ? `field-hint ${cls}` : 'field-hint';
}

/* ==========================================================================
   Account Modal UI & Actions
   ========================================================================== */

function updateAccountModalUI() {
  const isBound = Boolean(state.account.username);
  el.accountStatusCard.hidden = !isBound;
  el.btnAccountSkip.hidden = isBound;

  if (isBound) {
    el.accountCurrentName.textContent = `@${state.account.username}`;
    el.accountSyncMeta.textContent = state.account.isSyncingStars
      ? '正在从 GitHub 同步 Star…'
      : state.account.lastStarSyncAt
        ? `上次同步 Star：${formatRelativeDate(state.account.lastStarSyncAt)}（自动同步已${state.account.autoSync ? '开启' : '关闭'}）`
        : `自动同步已${state.account.autoSync ? '开启' : '关闭'}，尚未完成首次同步`;
    el.btnSyncStarsNow.disabled = state.account.isSyncingStars;
    el.btnSyncStarsNow.textContent = state.account.isSyncingStars ? '同步中…' : '立即同步 Star';

    const hasToken = Boolean(state.account.token);
    el.btnGistPush.hidden = !hasToken;
    el.btnGistPull.hidden = !hasToken;
    if (hasToken && state.account.gistUrl) {
      el.linkAccountGist.href = state.account.gistUrl;
      el.linkAccountGist.hidden = false;
    } else {
      el.linkAccountGist.hidden = true;
    }

    if (state.dismissedRepos.length > 0) {
      el.accountDismissedRow.hidden = false;
      el.accountDismissedCount.textContent = `已忽略 ${state.dismissedRepos.length} 个删除过的 Star 仓库（不再自动加回）`;
    } else {
      el.accountDismissedRow.hidden = true;
    }

    el.inputAccountUsername.value = state.account.username;
    el.inputAccountToken.value = state.account.token;
    el.inputAccountAutosync.checked = state.account.autoSync;
    el.btnAccountSubmit.textContent = '保存设置并同步';
  } else {
    el.inputAccountUsername.value = '';
    el.inputAccountToken.value = '';
    el.inputAccountAutosync.checked = true;
    el.btnAccountSubmit.textContent = '绑定并同步 Star';
  }
}

function openAccountModal(options = {}) {
  el.accountFormStatus.hidden = true;
  if (!options.onboarding) {
    setGistStatus('', '');
  }
  updateAccountModalUI();
  openModal(el.accountModal);
  if (!state.account.username) {
    el.inputAccountUsername.focus();
  }
}

async function handleBindAccount(event) {
  event.preventDefault();
  const username = el.inputAccountUsername.value.trim().replace(/^@/, '');
  if (!username || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(username)) {
    el.accountFormStatus.hidden = false;
    el.accountFormStatus.className = 'field-hint status-err';
    el.accountFormStatus.textContent = '请输入有效的 GitHub 用户名（仅限字母、数字和连字符）。';
    el.inputAccountUsername.focus();
    return;
  }

  const token = el.inputAccountToken.value.trim();
  const autoSync = el.inputAccountAutosync.checked;

  const switchingUser = state.account.username.toLowerCase() !== username.toLowerCase();
  if (switchingUser) {
    loadUserAccountFromStorage(username);
  }

  state.account.token = token;
  state.account.autoSync = autoSync;
  storageSet(ACTIVE_USER_KEY, username);
  storageRemove(SKIP_ONBOARD_KEY);

  if (token) {
    storageSet(getUserTokenKey(username), token);
  } else {
    storageRemove(getUserTokenKey(username));
  }

  saveLocalChanges({ skipGistPush: true });
  updateAccountButtonUI();
  updateStorageHint();
  renderAll();

  el.btnAccountSubmit.disabled = true;
  el.accountFormStatus.hidden = false;
  el.accountFormStatus.className = 'field-hint';
  el.accountFormStatus.textContent = '正在连接 GitHub 并同步你的 Star…';

  if (token) {
    await pullFromGist({ silent: true, mergeIfNewer: true });
  }
  const syncResult = await syncUserStars({ silent: false, force: true });

  el.btnAccountSubmit.disabled = false;
  if (syncResult && syncResult.ok === false) {
    el.accountFormStatus.className = 'field-hint status-err';
    el.accountFormStatus.textContent = `已绑定 @${username}，但同步 Star 失败：${syncResult.error}`;
  } else {
    el.accountFormStatus.className = 'field-hint status-ok';
    el.accountFormStatus.textContent = `已绑定 @${username}，当前共 ${state.projects.length} 个收藏项目。`;
  }
  updateAccountModalUI();
}

async function handleLogoutAccount() {
  if (state.account.username) {
    storageRemove(getUserTokenKey(state.account.username));
  }
  storageRemove(ACTIVE_USER_KEY);
  storageSet(SKIP_ONBOARD_KEY, '1');
  if (state.gistPushTimer) clearTimeout(state.gistPushTimer);

  await loadDemoModeData();
  updateAccountButtonUI();
  updateStorageHint();
  updateAccountModalUI();
  renderAll();
  showToast('已退出账号，切换回示例列表');
}

/* ==========================================================================
   Filtering, Sorting & Rendering
   ========================================================================== */

function getFilteredProjects() {
  const q = state.searchQuery.trim().toLowerCase();

  const filtered = state.projects.filter((p) => {
    if (state.activeCategory !== 'ALL' && p.category !== state.activeCategory) {
      return false;
    }
    if (state.activeStatus !== 'ALL' && p.status !== state.activeStatus) {
      return false;
    }
    if (state.activeLanguage !== 'ALL' && p.language !== state.activeLanguage) {
      return false;
    }
    if (state.activeTag && !p.tags.includes(state.activeTag)) {
      return false;
    }
    if (q) {
      const statusLabel = STATUS_LABELS[p.status] || '';
      const haystack = [
        p.name,
        p.repo,
        p.summary,
        p.category,
        p.language,
        p.license,
        statusLabel,
        ...p.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (state.sortBy === 'pinned-newest') {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
    }
    if (state.sortBy === 'stars') {
      return (b.stars || 0) - (a.stars || 0);
    }
    if (state.sortBy === 'pushed') {
      const ta = a.pushedAt ? new Date(a.pushedAt).getTime() : 0;
      const tb = b.pushedAt ? new Date(b.pushedAt).getTime() : 0;
      return tb - ta;
    }
    if (state.sortBy === 'name') {
      return a.name.localeCompare(b.name, 'zh-CN');
    }
    return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
  });

  return filtered;
}

function renderCategories() {
  const counts = new Map();
  for (const p of state.projects) {
    counts.set(p.category, (counts.get(p.category) || 0) + 1);
  }

  const allCategories = [...state.categories];
  if (counts.has(UNCATEGORIZED) && !allCategories.includes(UNCATEGORIZED)) {
    allCategories.push(UNCATEGORIZED);
  }

  if (state.activeCategory !== 'ALL' && !allCategories.includes(state.activeCategory)) {
    state.activeCategory = 'ALL';
  }

  const tabsHtml = [
    `<button type="button" class="cat-tab ${state.activeCategory === 'ALL' ? 'active' : ''}" role="tab" aria-selected="${state.activeCategory === 'ALL'}" data-category="ALL">
      <span>全部</span>
      <span class="cat-count">${state.projects.length}</span>
    </button>`,
    ...allCategories.map((cat) => {
      const active = state.activeCategory === cat;
      const count = counts.get(cat) || 0;
      return `<button type="button" class="cat-tab ${active ? 'active' : ''}" role="tab" aria-selected="${active}" data-category="${escapeHtml(cat)}">
        <span>${escapeHtml(cat)}</span>
        <span class="cat-count">${count}</span>
      </button>`;
    }),
  ].join('');

  el.categoryTabs.innerHTML = tabsHtml;
}

function renderLanguageFilter() {
  const counts = new Map();
  for (const p of state.projects) {
    if (p.language) {
      counts.set(p.language, (counts.get(p.language) || 0) + 1);
    }
  }

  if (state.activeLanguage !== 'ALL' && !counts.has(state.activeLanguage)) {
    state.activeLanguage = 'ALL';
  }

  const langs = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  el.languageSelect.innerHTML = [
    `<option value="ALL">全部语言</option>`,
    ...langs.map(
      ([lang, count]) =>
        `<option value="${escapeHtml(lang)}" ${state.activeLanguage === lang ? 'selected' : ''}>${escapeHtml(lang)} (${count})</option>`
    ),
  ].join('');
}

function renderTagBar() {
  const tagCounts = new Map();
  for (const p of state.projects) {
    for (const tag of p.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }

  if (state.activeTag && !tagCounts.has(state.activeTag)) {
    state.activeTag = null;
  }

  el.btnToggleTags.setAttribute('aria-expanded', String(state.tagBarOpen));
  el.tagBar.hidden = !state.tagBarOpen;
  if (!state.tagBarOpen) return;

  const sorted = [...tagCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')
  );

  if (sorted.length === 0) {
    el.tagBar.innerHTML = `<span class="field-hint">暂无标签</span>`;
    return;
  }

  el.tagBar.innerHTML = sorted
    .map(
      ([tag, count]) =>
        `<button type="button" class="tag-bar-chip ${state.activeTag === tag ? 'active' : ''}" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)} <span class="tag-bar-count">${count}</span></button>`
    )
    .join('');
}

function renderActiveFilters() {
  const chips = [];
  if (state.activeStatus !== 'ALL') {
    chips.push(
      `<span class="active-chip">状态: ${escapeHtml(STATUS_LABELS[state.activeStatus] || state.activeStatus)} <button type="button" data-clear="status" aria-label="清除状态筛选">×</button></span>`
    );
  }
  if (state.activeLanguage !== 'ALL') {
    chips.push(
      `<span class="active-chip">语言: ${escapeHtml(state.activeLanguage)} <button type="button" data-clear="language" aria-label="清除语言筛选">×</button></span>`
    );
  }
  if (state.activeTag) {
    chips.push(
      `<span class="active-chip">标签: #${escapeHtml(state.activeTag)} <button type="button" data-clear="tag" aria-label="清除标签筛选">×</button></span>`
    );
  }
  if (state.searchQuery.trim()) {
    chips.push(
      `<span class="active-chip">搜索: "${escapeHtml(state.searchQuery.trim())}" <button type="button" data-clear="search" aria-label="清除搜索">×</button></span>`
    );
  }

  if (chips.length === 0) {
    el.activeFilters.hidden = true;
    el.activeFilters.innerHTML = '';
  } else {
    el.activeFilters.hidden = false;
    el.activeFilters.innerHTML = chips.join('');
  }
}

function renderProjects() {
  const list = getFilteredProjects();
  const total = state.projects.length;

  el.resultsCount.textContent =
    list.length === total
      ? `共收录 ${total} 个开源项目`
      : `筛选出 ${list.length} / ${total} 个项目`;

  el.projectsContainer.classList.toggle('list-view', state.viewMode === 'list');
  el.btnViewGrid.classList.toggle('active', state.viewMode === 'grid');
  el.btnViewGrid.setAttribute('aria-pressed', String(state.viewMode === 'grid'));
  el.btnViewList.classList.toggle('active', state.viewMode === 'list');
  el.btnViewList.setAttribute('aria-pressed', String(state.viewMode === 'list'));

  if (list.length === 0) {
    el.projectsContainer.innerHTML = '';
    el.emptyState.hidden = false;
    if (total === 0) {
      el.emptyTitle.textContent = state.account.username
        ? `@${state.account.username} 还没有收藏项目`
        : '还没有收藏任何项目';
      el.emptyDesc.textContent = state.account.username
        ? '在 GitHub 点一个 Star 后切回此页会自动收藏，或点击「添加项目」手动录入。'
        : '点击「添加项目」，粘贴 GitHub 链接即可自动抓取信息并归档。';
      el.btnEmptyReset.hidden = true;
    } else {
      el.emptyTitle.textContent = '没有找到匹配的项目';
      el.emptyDesc.textContent = '尝试更换搜索关键词、清除筛选条件，或者添加一个新项目。';
      el.btnEmptyReset.hidden = false;
    }
    return;
  }

  el.emptyState.hidden = true;

  el.projectsContainer.innerHTML = list
    .map((p) => {
      const safeUrl = escapeHtml(sanitizeUrl(p.url) || '#');
      const safeHomepage = sanitizeUrl(p.homepage);
      const safeHomepageEscaped = safeHomepage ? escapeHtml(safeHomepage) : '';

      const langHtml = p.language
        ? `<span class="lang-meta"><span class="lang-dot" style="background:${getLangColor(p.language)}"></span>${escapeHtml(p.language)}</span>`
        : '';
      const starsHtml =
        p.stars > 0
          ? `<span class="stars-meta" title="GitHub Stars">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              ${formatStars(p.stars)}
            </span>`
          : '';

      const statusHtml =
        p.status && STATUS_LABELS[p.status]
          ? `<span class="status-badge status-${escapeHtml(p.status)}">${escapeHtml(STATUS_LABELS[p.status])}</span>`
          : '';

      const sourceBadge =
        p.source === 'star' ? `<span class="star-source-badge" title="来自 GitHub Star 自动收藏">Star</span>` : '';

      const healthParts = [];
      if (p.pushedAt) {
        const rel = formatRelativeDate(p.pushedAt);
        if (rel) {
          healthParts.push(`<span title="最近推送时间: ${escapeHtml(p.pushedAt.slice(0, 10))}">更新于 ${escapeHtml(rel)}</span>`);
        }
      }
      if (p.license) {
        healthParts.push(`<span title="开源协议">${escapeHtml(p.license)}</span>`);
      }
      const healthHtml =
        healthParts.length > 0 ? `<div class="card-health">${healthParts.join('<span>/</span>')}</div>` : '';

      const tagsHtml =
        p.tags.length > 0
          ? `<div class="card-tags">
              ${p.tags
                .map(
                  (tag) =>
                    `<button type="button" class="tag-pill ${state.activeTag === tag ? 'active' : ''}" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`
                )
                .join('')}
            </div>`
          : '';

      return `<article class="project-card ${p.archived ? 'is-archived' : ''}" data-id="${escapeHtml(p.id)}">
        <div class="card-header">
          <div class="card-title-group">
            <div class="card-title-row">
              ${p.pinned ? `<span class="pin-plate" title="已置顶">置顶</span>` : ''}
              ${p.archived ? `<span class="archived-badge" title="GitHub 仓库已归档">已归档</span>` : ''}
              ${statusHtml}
              ${sourceBadge}
              <h2 class="card-title">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.name)}</a>
              </h2>
            </div>
            ${
              p.repo
                ? `<a class="card-repo" href="${safeUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.repo)}</a>`
                : ''
            }
          </div>

          <div class="card-actions">
            <button type="button" class="card-icon-btn ${p.pinned ? 'pinned' : ''}" data-action="pin" data-id="${escapeHtml(p.id)}" title="${p.pinned ? '取消置顶' : '置顶项目'}" aria-label="${p.pinned ? '取消置顶' : '置顶项目'}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="${p.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
                <line x1="12" y1="17" x2="12" y2="22" />
                <path d="M5 17h14v-2l-2-2V6h1V4H6v2h1v7l-2 2Z" />
              </svg>
            </button>
            <button type="button" class="card-icon-btn" data-action="edit" data-id="${escapeHtml(p.id)}" title="编辑项目" aria-label="编辑项目">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
                <path d="M17 3l4 4L8 20H4v-4Z" />
              </svg>
            </button>
            <button type="button" class="card-icon-btn danger" data-action="delete" data-id="${escapeHtml(p.id)}" title="删除项目" aria-label="删除项目">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
                <path d="M3 6h18" />
                <path d="M19 6v14H5V6" />
                <path d="M9 6V3h6v3" />
              </svg>
            </button>
          </div>
        </div>

        <p class="card-summary">${escapeHtml(p.summary || '暂无简介')}</p>

        ${healthHtml}
        ${tagsHtml}

        <div class="card-footer">
          <div class="card-meta-left">
            <span class="category-badge">${escapeHtml(p.category)}</span>
            ${langHtml}
            ${starsHtml}
          </div>
          <div class="card-links">
            ${
              safeHomepageEscaped
                ? `<a class="card-ext-link" href="${safeHomepageEscaped}" target="_blank" rel="noopener noreferrer">官网</a>`
                : ''
            }
            <a class="card-ext-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function renderFilteredView() {
  renderActiveFilters();
  renderProjects();
}

function renderAll() {
  renderCategories();
  renderLanguageFilter();
  renderTagBar();
  renderActiveFilters();
  renderProjects();
}

/* ==========================================================================
   Modal Focus Management & Project CRUD
   ========================================================================== */

function getOpenModal() {
  return (
    [el.accountModal, el.projectModal, el.categoryModal, el.dataModal].find((m) => !m.hidden) || null
  );
}

function openModal(modalEl) {
  state.lastFocusedElement = document.activeElement;
  modalEl.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal(modalEl) {
  modalEl.hidden = true;
  if (!getOpenModal()) {
    document.body.style.overflow = '';
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
      state.lastFocusedElement = null;
    }
  }
}

function trapModalFocus(event) {
  const modal = getOpenModal();
  if (!modal || event.key !== 'Tab') return;

  const focusables = [
    ...modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ),
  ].filter((node) => node.offsetParent !== null);

  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function populateCategorySelect(selectedValue = '') {
  const options = [...state.categories];
  if (!options.includes(UNCATEGORIZED)) options.push(UNCATEGORIZED);
  if (selectedValue && !options.includes(selectedValue)) options.unshift(selectedValue);

  el.fieldCategory.innerHTML = options
    .map(
      (cat) =>
        `<option value="${escapeHtml(cat)}" ${cat === selectedValue ? 'selected' : ''}>${escapeHtml(cat)}</option>`
    )
    .join('');
}

function findDuplicateProject(rawUrl, excludeId = '') {
  const parsed = parseGithubInput(rawUrl);
  const candidateUrl = sanitizeUrl(parsed ? parsed.url : rawUrl);
  const candidateKey = parsed
    ? `repo:${parsed.fullName.toLowerCase()}`
    : candidateUrl
      ? `url:${candidateUrl.toLowerCase().replace(/\/+$/, '')}`
      : '';
  if (!candidateKey) return null;

  return (
    state.projects.find((p) => p.id !== excludeId && getDedupKey(p) === candidateKey) || null
  );
}

function updateDuplicateNotice() {
  const dup = findDuplicateProject(el.fieldUrl.value, el.fieldId.value);
  if (dup) {
    state.duplicateProjectId = dup.id;
    el.duplicateNoticeText.textContent = `仓库「${dup.name}」已在收藏夹（${dup.category}）中。`;
    el.duplicateNotice.hidden = false;
  } else {
    state.duplicateProjectId = null;
    el.duplicateNotice.hidden = true;
  }
}

function openAddProjectModal() {
  el.projectModalTitle.textContent = '添加开源项目';
  el.projectForm.reset();
  el.fieldId.value = '';
  el.fieldStatus.value = 'todo';
  el.fetchStatus.textContent = '粘贴链接后点击「自动获取」，可填充名称、语言、Star、协议、更新时间与标签。';
  el.fetchStatus.className = 'field-hint';
  el.duplicateNotice.hidden = true;
  state.duplicateProjectId = null;

  const defaultCat =
    state.activeCategory !== 'ALL' ? state.activeCategory : state.categories[0] || UNCATEGORIZED;
  populateCategorySelect(defaultCat);
  openModal(el.projectModal);
  el.fieldUrl.focus();
}

function openEditProjectModal(id) {
  const project = state.projects.find((p) => p.id === id);
  if (!project) return;

  el.projectModalTitle.textContent = '编辑开源项目';
  el.fieldId.value = project.id;
  el.fieldUrl.value = project.url || project.repo || '';
  el.fieldName.value = project.name || '';
  el.fieldSummary.value = project.summary || '';
  el.fieldTags.value = (project.tags || []).join(', ');
  el.fieldStatus.value = project.status || '';
  el.fieldLanguage.value = project.language || '';
  el.fieldStars.value = project.stars || '';
  el.fieldLicense.value = project.license || '';
  el.fieldHomepage.value = project.homepage || '';
  el.fieldPushedAt.value = toDateInputValue(project.pushedAt);
  el.fieldPinned.checked = Boolean(project.pinned);
  el.fieldArchived.checked = Boolean(project.archived);
  el.fetchStatus.textContent = '修改仓库地址后可再次点击「自动获取」更新元数据。';
  el.fetchStatus.className = 'field-hint';
  el.duplicateNotice.hidden = true;
  state.duplicateProjectId = null;

  populateCategorySelect(project.category || UNCATEGORIZED);
  openModal(el.projectModal);
  el.fieldName.focus();
}

async function fetchGithubRepoJson(owner, repo) {
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: getAuthHeaders(),
  });
  if (res.status === 404) {
    throw new Error('未找到该公开仓库，请检查仓库名或是否为私有仓库。');
  }
  if (res.status === 403) {
    const err = new Error('GitHub API 请求频率已达上限，请稍后再试（可在账号设置中填写 Token 提额）。');
    err.rateLimited = true;
    throw err;
  }
  if (!res.ok) {
    throw new Error(`请求失败 (HTTP ${res.status})`);
  }
  return res.json();
}

async function handleFetchGithubInfo() {
  const parsed = parseGithubInput(el.fieldUrl.value);
  if (!parsed) {
    el.fetchStatus.textContent = '请输入有效的 GitHub 地址，例如 https://github.com/owner/repo 或 owner/repo';
    el.fetchStatus.className = 'field-hint status-err';
    el.fieldUrl.focus();
    return;
  }

  el.btnFetchGithub.disabled = true;
  el.btnFetchGithub.textContent = '获取中…';
  el.fetchStatus.textContent = `正在从 GitHub 获取 ${parsed.fullName} 的信息…`;
  el.fetchStatus.className = 'field-hint';

  try {
    const data = await fetchGithubRepoJson(parsed.owner, parsed.repo);
    el.fieldUrl.value = data.html_url || parsed.url;
    if (!el.fieldName.value.trim()) {
      el.fieldName.value = data.name || parsed.repo;
    }
    if (!el.fieldSummary.value.trim() && data.description) {
      el.fieldSummary.value = data.description;
    }
    if (data.language) {
      el.fieldLanguage.value = data.language;
    }
    if (typeof data.stargazers_count === 'number') {
      el.fieldStars.value = data.stargazers_count;
    }
    if (data.license?.spdx_id && data.license.spdx_id !== 'NOASSERTION') {
      el.fieldLicense.value = data.license.spdx_id;
    }
    if (data.pushed_at) {
      el.fieldPushedAt.value = toDateInputValue(data.pushed_at);
    }
    el.fieldArchived.checked = Boolean(data.archived);
    if (data.homepage && !el.fieldHomepage.value.trim()) {
      el.fieldHomepage.value = sanitizeUrl(data.homepage);
    }
    if (Array.isArray(data.topics) && data.topics.length > 0 && !el.fieldTags.value.trim()) {
      el.fieldTags.value = data.topics.slice(0, 5).join(', ');
    }

    updateDuplicateNotice();
    const extra = data.archived ? '，仓库已归档' : '';
    el.fetchStatus.textContent = `已获取 ${data.full_name}（Star ${formatStars(data.stargazers_count)}${extra}）`;
    el.fetchStatus.className = 'field-hint status-ok';
  } catch (err) {
    el.fetchStatus.textContent = err.message || '获取失败，请手动填写项目信息。';
    el.fetchStatus.className = 'field-hint status-err';
  } finally {
    el.btnFetchGithub.disabled = false;
    el.btnFetchGithub.textContent = '自动获取';
  }
}

function handleSaveProject(event) {
  event.preventDefault();

  const rawUrl = el.fieldUrl.value.trim();
  const name = el.fieldName.value.trim();
  const summary = el.fieldSummary.value.trim();
  const category = el.fieldCategory.value || UNCATEGORIZED;

  if (!rawUrl || !name || !summary) {
    showToast('请完整填写仓库地址、项目名称和简介');
    return;
  }

  const parsed = parseGithubInput(rawUrl);
  const normalizedUrl = parsed
    ? parsed.url
    : sanitizeUrl(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);

  if (!normalizedUrl) {
    showToast('请输入有效的 http/https 链接或 GitHub owner/repo');
    el.fieldUrl.focus();
    return;
  }

  const editingId = el.fieldId.value;
  const dup = findDuplicateProject(normalizedUrl, editingId);
  if (dup) {
    updateDuplicateNotice();
    showToast(`仓库「${dup.name}」已存在，请直接编辑已有项`);
    return;
  }

  const rawHomepage = el.fieldHomepage.value.trim();
  const safeHomepage = rawHomepage ? sanitizeUrl(rawHomepage) : '';
  if (rawHomepage && !safeHomepage) {
    showToast('官网链接仅支持 http:// 或 https:// 协议');
    el.fieldHomepage.focus();
    return;
  }

  const pushedDate = el.fieldPushedAt.value ? `${el.fieldPushedAt.value}T00:00:00.000Z` : '';
  const existing = editingId ? state.projects.find((p) => p.id === editingId) : null;

  const payload = {
    id: editingId || generateId(),
    name,
    repo: parsed ? parsed.fullName : '',
    url: normalizedUrl,
    homepage: safeHomepage,
    category,
    summary,
    tags: parseTags(el.fieldTags.value),
    language: el.fieldLanguage.value.trim(),
    stars: Math.max(0, Number(el.fieldStars.value) || 0),
    status: VALID_STATUSES.has(el.fieldStatus.value) ? el.fieldStatus.value : '',
    license: normalizeLicense(el.fieldLicense.value),
    pushedAt: pushedDate,
    archived: el.fieldArchived.checked,
    pinned: el.fieldPinned.checked,
    source: existing ? existing.source : '',
    addedAt: existing ? existing.addedAt : new Date().toISOString(),
  };

  if (existing) {
    const idx = state.projects.findIndex((p) => p.id === editingId);
    if (idx !== -1) state.projects[idx] = payload;
    showToast(`已更新「${name}」`);
  } else {
    state.projects.unshift(payload);
    if (payload.repo) {
      state.dismissedRepos = state.dismissedRepos.filter(
        (r) => r !== payload.repo.toLowerCase()
      );
    }
    showToast(`已添加「${name}」`);
  }

  if (category !== UNCATEGORIZED && !state.categories.includes(category)) {
    state.categories.push(category);
  }

  saveLocalChanges();
  renderAll();
  closeModal(el.projectModal);
}

function handleTogglePin(id) {
  const project = state.projects.find((p) => p.id === id);
  if (!project) return;
  project.pinned = !project.pinned;
  saveLocalChanges();
  renderAll();
  showToast(project.pinned ? `已置顶「${project.name}」` : `已取消置顶「${project.name}」`);
}

function handleDeleteProject(id) {
  const idx = state.projects.findIndex((p) => p.id === id);
  if (idx === -1) return;

  const [removed] = state.projects.splice(idx, 1);
  const removedRepoLower = removed.repo ? removed.repo.toLowerCase() : '';
  const addedToDismissed =
    Boolean(state.account.username && removedRepoLower) &&
    !state.dismissedRepos.includes(removedRepoLower);

  if (addedToDismissed) {
    state.dismissedRepos.push(removedRepoLower);
  }

  saveLocalChanges();
  renderAll();

  showToast(`已删除「${removed.name}」`, {
    duration: 4800,
    undoAction: () => {
      state.projects.splice(idx, 0, removed);
      if (addedToDismissed) {
        state.dismissedRepos = state.dismissedRepos.filter((r) => r !== removedRepoLower);
      }
      saveLocalChanges();
      renderAll();
      showToast(`已恢复「${removed.name}」`);
    },
  });
}

/* ==========================================================================
   Category Management (Add, Rename, Delete)
   ========================================================================== */

function renderCategoryManageList() {
  const counts = new Map();
  for (const p of state.projects) {
    counts.set(p.category, (counts.get(p.category) || 0) + 1);
  }

  if (state.categories.length === 0) {
    el.categoryManageList.innerHTML = `<li class="category-manage-item"><span class="field-hint">暂无自定义分类</span></li>`;
    return;
  }

  el.categoryManageList.innerHTML = state.categories
    .map((cat) => {
      const count = counts.get(cat) || 0;
      if (state.renamingCategory === cat) {
        return `<li class="category-manage-item">
          <form class="cat-rename-form" data-rename-form="${escapeHtml(cat)}">
            <input type="text" class="cat-rename-input" value="${escapeHtml(cat)}" maxlength="24" required aria-label="新分类名称" />
            <button type="submit" class="btn btn-primary cat-del-btn">保存</button>
            <button type="button" class="btn btn-ghost cat-del-btn" data-cancel-rename="1">取消</button>
          </form>
        </li>`;
      }
      return `<li class="category-manage-item">
        <span class="category-manage-name">
          ${escapeHtml(cat)}
          <span class="category-manage-count">${count}</span>
        </span>
        <span class="cat-item-actions">
          <button type="button" class="btn btn-ghost cat-del-btn" data-rename-category="${escapeHtml(cat)}">重命名</button>
          <button type="button" class="btn btn-danger-ghost cat-del-btn" data-delete-category="${escapeHtml(cat)}">删除</button>
        </span>
      </li>`;
    })
    .join('');

  if (state.renamingCategory) {
    const input = el.categoryManageList.querySelector('.cat-rename-input');
    if (input) {
      input.focus();
      input.select();
    }
  }
}

function openCategoryModal() {
  state.renamingCategory = null;
  renderCategoryManageList();
  openModal(el.categoryModal);
  el.newCategoryInput.focus();
}

function handleAddCategory(event) {
  event.preventDefault();
  const name = el.newCategoryInput.value.trim();
  if (!name) return;
  if (name === UNCATEGORIZED || state.categories.includes(name)) {
    showToast('该分类已存在');
    return;
  }
  state.categories.push(name);
  el.newCategoryInput.value = '';
  saveLocalChanges();
  renderCategoryManageList();
  renderAll();
  showToast(`已新增分类「${name}」`);
}

function handleRenameCategory(oldName, newName) {
  const target = newName.trim();
  if (!target || target === oldName) {
    state.renamingCategory = null;
    renderCategoryManageList();
    return;
  }
  if (target === UNCATEGORIZED || state.categories.includes(target)) {
    showToast('目标分类名已存在');
    return;
  }

  state.categories = state.categories.map((c) => (c === oldName ? target : c));
  for (const p of state.projects) {
    if (p.category === oldName) {
      p.category = target;
    }
  }
  if (state.activeCategory === oldName) {
    state.activeCategory = target;
  }
  state.renamingCategory = null;
  saveLocalChanges();
  renderCategoryManageList();
  renderAll();
  showToast(`已将「${oldName}」重命名为「${target}」`);
}

function handleDeleteCategory(catName) {
  state.categories = state.categories.filter((c) => c !== catName);
  for (const p of state.projects) {
    if (p.category === catName) {
      p.category = UNCATEGORIZED;
    }
  }
  if (state.activeCategory === catName) {
    state.activeCategory = 'ALL';
  }
  state.renamingCategory = null;
  saveLocalChanges();
  renderCategoryManageList();
  renderAll();
  showToast(`已删除分类「${catName}」`);
}

/* ==========================================================================
   Batch GitHub Operations (Manual Star Import & Metadata Refresh)
   ========================================================================== */

async function handleImportPublicStars(event) {
  event.preventDefault();
  const username = el.inputStarUsername.value.trim().replace(/^@/, '');
  if (!username) return;

  el.btnImportStars.disabled = true;
  el.btnImportStars.textContent = '导入中…';
  el.starImportStatus.hidden = false;
  el.starImportStatus.className = 'field-hint';
  el.starImportStatus.textContent = `正在读取 ${username} 的 Star 列表…`;

  try {
    const starred = await fetchUserStarredRepos(
      username,
      username.toLowerCase() === state.account.username.toLowerCase() ? state.account.token : ''
    );
    const imported = starred.map(({ repo: r, starredAt }) => ({
      id: generateId(),
      name: r.name || r.full_name,
      repo: r.full_name,
      url: sanitizeUrl(r.html_url),
      homepage: sanitizeUrl(r.homepage),
      category: UNCATEGORIZED,
      summary: String(r.description || '').trim() || '从 GitHub Star 导入，待补充简介。',
      tags: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
      language: r.language || '',
      stars: Number(r.stargazers_count) || 0,
      status: 'todo',
      license: normalizeLicense(r.license?.spdx_id),
      pushedAt: r.pushed_at || '',
      archived: Boolean(r.archived),
      pinned: false,
      source: 'star',
      addedAt: starredAt || new Date().toISOString(),
    }));

    const { added } = mergeDatasets(state.projects, imported, state.categories, []);
    if (added > 0) {
      saveLocalChanges();
      renderAll();
    }
    el.starImportStatus.className = 'field-hint status-ok';
    el.starImportStatus.textContent = `扫描 ${imported.length} 个 Star 仓库，新增 ${added} 项（已自动去重）。`;
    showToast(`Star 导入完成：新增 ${added} 个项目`);
  } catch (err) {
    el.starImportStatus.className = 'field-hint status-err';
    el.starImportStatus.textContent = err.message || '导入失败，请稍后重试。';
  } finally {
    el.btnImportStars.disabled = false;
    el.btnImportStars.textContent = '导入 Star';
  }
}

async function handleRefreshAllMetadata() {
  const targets = state.projects.filter((p) => Boolean(parseGithubInput(p.repo || p.url)));
  if (targets.length === 0) {
    showToast('当前没有可刷新的 GitHub 仓库');
    return;
  }

  el.btnRefreshMeta.disabled = true;
  el.refreshMetaStatus.hidden = false;
  el.refreshMetaStatus.className = 'field-hint';

  let updated = 0;
  let failed = 0;
  let stoppedByLimit = false;

  for (let i = 0; i < targets.length; i++) {
    const project = targets[i];
    const parsed = parseGithubInput(project.repo || project.url);
    el.refreshMetaStatus.textContent = `正在刷新 (${i + 1}/${targets.length}): ${parsed.fullName}…`;
    try {
      const data = await fetchGithubRepoJson(parsed.owner, parsed.repo);
      if (typeof data.stargazers_count === 'number') project.stars = data.stargazers_count;
      if (data.language) project.language = data.language;
      if (data.pushed_at) project.pushedAt = data.pushed_at;
      if (data.license?.spdx_id) project.license = normalizeLicense(data.license.spdx_id);
      project.archived = Boolean(data.archived);
      if (!project.homepage && data.homepage) {
        project.homepage = sanitizeUrl(data.homepage);
      }
      updated++;
    } catch (err) {
      if (err.rateLimited) {
        stoppedByLimit = true;
        break;
      }
      failed++;
    }
  }

  if (updated > 0) {
    saveLocalChanges();
    renderAll();
  }

  el.btnRefreshMeta.disabled = false;
  if (stoppedByLimit) {
    el.refreshMetaStatus.className = 'field-hint status-err';
    el.refreshMetaStatus.textContent = `已刷新 ${updated} 项后触发 GitHub 限流，其余请稍后再试。`;
  } else {
    el.refreshMetaStatus.className = 'field-hint status-ok';
    el.refreshMetaStatus.textContent = `刷新完成：成功 ${updated} 项${failed > 0 ? `，失败 ${failed} 项` : ''}。`;
  }
}

/* ==========================================================================
   Data Export / Import / Reset
   ========================================================================== */

function handleExportJson() {
  const json = JSON.stringify(buildExportPayload(), null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = state.account.username
    ? `zaji-${state.account.username}.json`
    : 'projects.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('已下载 JSON 备份');
}

async function handleCopyJson() {
  const json = JSON.stringify(buildExportPayload(), null, 2);
  try {
    await navigator.clipboard.writeText(json);
    showToast('已复制 JSON 到剪贴板');
  } catch {
    showToast('复制失败，请使用「下载 JSON」');
  }
}

function handleImportFile(file, mode) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = normalizeDataset(JSON.parse(String(reader.result)));
      if (mode === 'replace') {
        state.categories = parsed.categories;
        state.projects = parsed.projects;
        if (state.account.username && parsed.dismissedRepos.length > 0) {
          state.dismissedRepos = parsed.dismissedRepos;
        }
        showToast(`已覆盖导入 ${parsed.projects.length} 个项目`);
      } else {
        const { added, categories } = mergeDatasets(
          state.projects,
          parsed.projects,
          state.categories,
          parsed.categories
        );
        state.categories = categories;
        showToast(`合并完成：新增 ${added} 个项目`);
      }
      saveLocalChanges();
      renderAll();
      closeModal(el.dataModal);
    } catch {
      showToast('JSON 文件格式无效，请检查后重试');
    }
  };
  reader.readAsText(file);
}

async function handleResetDefault() {
  if (state.account.username) {
    state.categories = [...DEFAULT_CATEGORIES];
    state.projects = [];
    state.dismissedRepos = [];
    state.activeCategory = 'ALL';
    state.activeStatus = 'ALL';
    state.activeLanguage = 'ALL';
    state.activeTag = null;
    state.searchQuery = '';
    el.searchInput.value = '';
    el.statusSelect.value = 'ALL';
    saveLocalChanges();
    renderAll();
    closeModal(el.dataModal);
    showToast(`已清空 @${state.account.username} 的本地收藏`);
    return;
  }

  try {
    const seed = normalizeDataset(await fetchRepoSeed());
    state.categories = seed.categories;
    state.projects = seed.projects;
    state.activeCategory = 'ALL';
    state.activeStatus = 'ALL';
    state.activeLanguage = 'ALL';
    state.activeTag = null;
    state.searchQuery = '';
    el.searchInput.value = '';
    el.statusSelect.value = 'ALL';
    clearDemoLocalChanges(seed.updatedAt);
    renderAll();
    closeModal(el.dataModal);
    showToast('已恢复为仓库默认数据');
  } catch {
    showToast('读取仓库默认数据失败');
  }
}

/* ==========================================================================
   Theme & Event Listeners
   ========================================================================== */

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  storageSet(THEME_KEY, next);
}

function resetFilters() {
  state.activeCategory = 'ALL';
  state.activeStatus = 'ALL';
  state.activeLanguage = 'ALL';
  state.activeTag = null;
  state.searchQuery = '';
  el.searchInput.value = '';
  el.statusSelect.value = 'ALL';
  el.languageSelect.value = 'ALL';
  renderAll();
}

function bindEvents() {
  el.btnThemeToggle.addEventListener('click', toggleTheme);
  el.btnAccount.addEventListener('click', () => openAccountModal());
  el.btnAddProject.addEventListener('click', openAddProjectModal);
  el.btnEmptyAdd.addEventListener('click', openAddProjectModal);
  el.btnManageCategories.addEventListener('click', openCategoryModal);
  el.btnDataMenu.addEventListener('click', () => openModal(el.dataModal));

  // Account modal events
  el.accountForm.addEventListener('submit', handleBindAccount);
  el.btnAccountSkip.addEventListener('click', () => {
    storageSet(SKIP_ONBOARD_KEY, '1');
    closeModal(el.accountModal);
  });
  el.btnAccountLogout.addEventListener('click', handleLogoutAccount);
  el.btnSyncStarsNow.addEventListener('click', () => syncUserStars({ silent: false, force: true }));
  el.btnGistPush.addEventListener('click', () => pushToGist({ silent: false }));
  el.btnGistPull.addEventListener('click', () => pullFromGist({ silent: false, mergeIfNewer: false }));
  el.btnClearDismissed.addEventListener('click', () => {
    state.dismissedRepos = [];
    saveLocalChanges();
    updateAccountModalUI();
    showToast('已清空忽略列表，下次同步将重新收录');
  });

  // Auto-sync Star when user returns to this tab/window (throttled by STAR_SYNC_COOLDOWN_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.account.username && state.account.autoSync) {
      syncUserStars({ silent: true, force: false });
    }
  });
  window.addEventListener('focus', () => {
    if (state.account.username && state.account.autoSync) {
      syncUserStars({ silent: true, force: false });
    }
  });

  // Remote sync banner actions (demo mode only)
  el.btnSyncMerge.addEventListener('click', () => {
    if (!state.pendingRemoteSeed) return;
    const { added, categories } = mergeDatasets(
      state.projects,
      state.pendingRemoteSeed.projects,
      state.categories,
      state.pendingRemoteSeed.categories
    );
    state.categories = categories;
    state.baseUpdatedAt = state.pendingRemoteSeed.updatedAt;
    state.pendingRemoteSeed = null;
    el.syncBanner.hidden = true;
    saveLocalChanges();
    renderAll();
    showToast(`已合并远端更新：新增 ${added} 项`);
  });

  el.btnSyncReplace.addEventListener('click', () => {
    if (!state.pendingRemoteSeed) return;
    state.categories = state.pendingRemoteSeed.categories;
    state.projects = state.pendingRemoteSeed.projects;
    clearDemoLocalChanges(state.pendingRemoteSeed.updatedAt);
    renderAll();
    showToast('已同步为仓库最新数据');
  });

  el.btnSyncDismiss.addEventListener('click', () => {
    if (state.pendingRemoteSeed) {
      state.baseUpdatedAt = state.pendingRemoteSeed.updatedAt;
      state.pendingRemoteSeed = null;
      saveLocalChanges();
    }
    el.syncBanner.hidden = true;
  });

  // Search input with Chinese IME composition guard & partial rendering
  el.searchInput.addEventListener('compositionstart', () => {
    state.isComposing = true;
  });
  el.searchInput.addEventListener('compositionend', (e) => {
    state.isComposing = false;
    state.searchQuery = e.target.value;
    renderFilteredView();
  });
  el.searchInput.addEventListener('input', (e) => {
    if (state.isComposing) return;
    state.searchQuery = e.target.value;
    renderFilteredView();
  });

  el.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProjects();
  });

  el.statusSelect.addEventListener('change', (e) => {
    state.activeStatus = e.target.value;
    renderFilteredView();
  });

  el.languageSelect.addEventListener('change', (e) => {
    state.activeLanguage = e.target.value;
    renderFilteredView();
  });

  el.btnToggleTags.addEventListener('click', () => {
    state.tagBarOpen = !state.tagBarOpen;
    renderTagBar();
  });

  el.tagBar.addEventListener('click', (e) => {
    const chip = e.target.closest('.tag-bar-chip');
    if (!chip) return;
    const tag = chip.dataset.tag;
    state.activeTag = state.activeTag === tag ? null : tag;
    renderTagBar();
    renderFilteredView();
  });

  el.activeFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-clear]');
    if (!btn) return;
    const type = btn.dataset.clear;
    if (type === 'status') {
      state.activeStatus = 'ALL';
      el.statusSelect.value = 'ALL';
    } else if (type === 'language') {
      state.activeLanguage = 'ALL';
      el.languageSelect.value = 'ALL';
    } else if (type === 'tag') {
      state.activeTag = null;
      renderTagBar();
    } else if (type === 'search') {
      state.searchQuery = '';
      el.searchInput.value = '';
    }
    renderFilteredView();
  });

  el.btnViewGrid.addEventListener('click', () => {
    state.viewMode = 'grid';
    storageSet(VIEW_KEY, 'grid');
    renderProjects();
  });

  el.btnViewList.addEventListener('click', () => {
    state.viewMode = 'list';
    storageSet(VIEW_KEY, 'list');
    renderProjects();
  });

  el.btnEmptyReset.addEventListener('click', resetFilters);

  // Category tab clicks
  el.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    renderCategories();
    renderFilteredView();
  });

  // Project card actions & tag clicks (event delegation)
  el.projectsContainer.addEventListener('click', (e) => {
    const tagBtn = e.target.closest('.tag-pill');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      state.activeTag = state.activeTag === tag ? null : tag;
      renderTagBar();
      renderFilteredView();
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;
    const { action, id } = actionBtn.dataset;
    if (action === 'pin') handleTogglePin(id);
    if (action === 'edit') openEditProjectModal(id);
    if (action === 'delete') handleDeleteProject(id);
  });

  // Project form & duplicate detection
  el.btnFetchGithub.addEventListener('click', handleFetchGithubInfo);
  el.fieldUrl.addEventListener('input', updateDuplicateNotice);
  el.fieldUrl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleFetchGithubInfo();
    }
  });
  el.btnEditExisting.addEventListener('click', () => {
    if (state.duplicateProjectId) {
      openEditProjectModal(state.duplicateProjectId);
    }
  });
  el.projectForm.addEventListener('submit', handleSaveProject);

  // Category form & list (add, rename, delete)
  el.addCategoryForm.addEventListener('submit', handleAddCategory);
  el.categoryManageList.addEventListener('click', (e) => {
    const renameBtn = e.target.closest('[data-rename-category]');
    if (renameBtn) {
      state.renamingCategory = renameBtn.dataset.renameCategory;
      renderCategoryManageList();
      return;
    }
    const cancelBtn = e.target.closest('[data-cancel-rename]');
    if (cancelBtn) {
      state.renamingCategory = null;
      renderCategoryManageList();
      return;
    }
    const delBtn = e.target.closest('[data-delete-category]');
    if (delBtn) {
      handleDeleteCategory(delBtn.dataset.deleteCategory);
    }
  });
  el.categoryManageList.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-rename-form]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('.cat-rename-input');
    handleRenameCategory(form.dataset.renameForm, input ? input.value : '');
  });

  // Data backup & GitHub batch tools
  el.starImportForm.addEventListener('submit', handleImportPublicStars);
  el.btnRefreshMeta.addEventListener('click', handleRefreshAllMetadata);
  el.btnExportJson.addEventListener('click', handleExportJson);
  el.btnCopyJson.addEventListener('click', handleCopyJson);
  el.inputImportMerge.addEventListener('change', (e) => {
    handleImportFile(e.target.files[0], 'merge');
    e.target.value = '';
  });
  el.inputImportReplace.addEventListener('change', (e) => {
    handleImportFile(e.target.files[0], 'replace');
    e.target.value = '';
  });
  el.btnResetDefault.addEventListener('click', handleResetDefault);

  // Close modals via button or backdrop click
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) closeModal(target);
    });
  });

  [el.accountModal, el.projectModal, el.categoryModal, el.dataModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  // Keyboard shortcuts & modal focus trap
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const open = getOpenModal();
      if (open) closeModal(open);
      return;
    }

    if (e.key === 'Tab' && getOpenModal()) {
      trapModalFocus(e);
      return;
    }

    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
    if (e.key === '/' && !isTyping && !getOpenModal()) {
      e.preventDefault();
      el.searchInput.focus();
    }
  });
}

// Initialize
bindEvents();
loadInitialData();
