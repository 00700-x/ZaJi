/**
 * ZaJi · GitHub Open-Source Project Collector
 * Pure ES Module — LocalStorage persistence + Repo JSON seed + GitHub API auto-fetch
 */

const STORAGE_KEY = 'zaji-oss-collection-v1';
const THEME_KEY = 'zaji-theme';
const VIEW_KEY = 'zaji-view-mode';
const UNCATEGORIZED = '未分类';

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

const state = {
  categories: [],
  projects: [],
  activeCategory: 'ALL',
  activeTag: null,
  searchQuery: '',
  sortBy: 'pinned-newest',
  viewMode: localStorage.getItem(VIEW_KEY) || 'grid',
};

// DOM References
const el = {
  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select'),
  btnViewGrid: document.getElementById('btn-view-grid'),
  btnViewList: document.getElementById('btn-view-list'),
  categoryTabs: document.getElementById('category-tabs'),
  activeFilters: document.getElementById('active-filters'),
  resultsCount: document.getElementById('results-count'),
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
  fieldLanguage: document.getElementById('field-language'),
  fieldStars: document.getElementById('field-stars'),
  fieldHomepage: document.getElementById('field-homepage'),
  fieldPinned: document.getElementById('field-pinned'),
  btnFetchGithub: document.getElementById('btn-fetch-github'),
  fetchStatus: document.getElementById('fetch-status'),

  // Category Modal
  categoryModal: document.getElementById('category-modal'),
  addCategoryForm: document.getElementById('add-category-form'),
  newCategoryInput: document.getElementById('new-category-input'),
  categoryManageList: document.getElementById('category-manage-list'),

  // Data Modal
  dataModal: document.getElementById('data-modal'),
  btnExportJson: document.getElementById('btn-export-json'),
  btnCopyJson: document.getElementById('btn-copy-json'),
  inputImportMerge: document.getElementById('input-import-merge'),
  inputImportReplace: document.getElementById('input-import-replace'),
  btnResetDefault: document.getElementById('btn-reset-default'),

  toastContainer: document.getElementById('toast-container'),
};

/* ==========================================================================
   Utilities
   ========================================================================== */

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatStars(num) {
  const n = Number(num) || 0;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function parseGithubInput(raw) {
  const input = raw.trim();
  if (!input) return null;

  // Match full URL like https://github.com/owner/repo(/...)
  const urlMatch = input.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/.*)?$/i
  );
  if (urlMatch) {
    const owner = urlMatch[1];
    const repo = urlMatch[2].replace(/\.git$/i, '');
    return { owner, repo, fullName: `${owner}/${repo}`, url: `https://github.com/${owner}/${repo}` };
  }

  // Match owner/repo shorthand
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
      raw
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
    toast.style.transition = 'opacity 200ms ease';
    setTimeout(() => toast.remove(), 220);
  }, options.duration || 3200);
}

/* ==========================================================================
   Persistence & Seed Data
   ========================================================================== */

function normalizeDataset(raw) {
  const projects = Array.isArray(raw?.projects)
    ? raw.projects.map((p) => ({
        id: p.id || generateId(),
        name: String(p.name || '').trim() || '未命名项目',
        repo: String(p.repo || '').trim(),
        url: String(p.url || '').trim(),
        homepage: String(p.homepage || '').trim(),
        category: String(p.category || '').trim() || UNCATEGORIZED,
        summary: String(p.summary || '').trim(),
        tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).trim()).filter(Boolean) : [],
        language: String(p.language || '').trim(),
        stars: Number(p.stars) || 0,
        pinned: Boolean(p.pinned),
        addedAt: p.addedAt || new Date().toISOString(),
      }))
    : [];

  const categorySet = new Set(Array.isArray(raw?.categories) ? raw.categories.filter(Boolean) : []);
  for (const p of projects) {
    if (p.category && p.category !== UNCATEGORIZED) {
      categorySet.add(p.category);
    }
  }

  return {
    categories: [...categorySet],
    projects,
  };
}

function buildExportPayload() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    categories: state.categories,
    projects: state.projects,
  };
}

function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(buildExportPayload()));
}

async function fetchRepoSeed() {
  const res = await fetch('./data/projects.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadInitialData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = normalizeDataset(JSON.parse(saved));
      state.categories = parsed.categories;
      state.projects = parsed.projects;
      renderAll();
      return;
    } catch {
      // Fallback to repo seed if localStorage is corrupted
    }
  }

  try {
    const seed = await fetchRepoSeed();
    const parsed = normalizeDataset(seed);
    state.categories = parsed.categories;
    state.projects = parsed.projects;
    saveToLocalStorage();
  } catch (err) {
    console.warn('Could not load data/projects.json:', err);
    state.categories = ['开发工具', 'AI 与自动化', '效率与自托管', '前端与设计'];
    state.projects = [];
  }

  renderAll();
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
    if (state.activeTag && !p.tags.includes(state.activeTag)) {
      return false;
    }
    if (q) {
      const haystack = [p.name, p.repo, p.summary, p.category, p.language, ...p.tags]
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

function renderActiveFilters() {
  const chips = [];
  if (state.activeTag) {
    chips.push(
      `<span class="active-chip">标签: #${escapeHtml(state.activeTag)} <button type="button" id="btn-clear-tag" aria-label="清除标签筛选">×</button></span>`
    );
  }
  if (state.searchQuery.trim()) {
    chips.push(
      `<span class="active-chip">搜索: "${escapeHtml(state.searchQuery.trim())}" <button type="button" id="btn-clear-search" aria-label="清除搜索">×</button></span>`
    );
  }

  if (chips.length === 0) {
    el.activeFilters.hidden = true;
    el.activeFilters.innerHTML = '';
  } else {
    el.activeFilters.hidden = false;
    el.activeFilters.innerHTML = chips.join('');
    document.getElementById('btn-clear-tag')?.addEventListener('click', () => {
      state.activeTag = null;
      renderAll();
    });
    document.getElementById('btn-clear-search')?.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      renderAll();
    });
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
      el.emptyTitle.textContent = '还没有收藏任何项目';
      el.emptyDesc.textContent = '点击「添加项目」，粘贴 GitHub 链接即可自动抓取信息并归档。';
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
      const safeUrl = escapeHtml(p.url || '#');
      const safeHomepage = p.homepage ? escapeHtml(p.homepage) : '';
      const langHtml = p.language
        ? `<span class="lang-meta"><span class="lang-dot" style="background:${getLangColor(p.language)}"></span>${escapeHtml(p.language)}</span>`
        : '';
      const starsHtml =
        p.stars > 0
          ? `<span class="stars-meta" title="GitHub Stars">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              ${formatStars(p.stars)}
            </span>`
          : '';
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

      return `<article class="project-card" data-id="${escapeHtml(p.id)}">
        <div class="card-header">
          <div class="card-title-group">
            <div class="card-title-row">
              ${
                p.pinned
                  ? `<span class="pin-indicator" title="已置顶" aria-label="已置顶">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M16 3H8v2l2 2v5l-3 3v2h4v4l1 1 1-1v-4h4v-2l-3-3V7l2-2V3z"/>
                      </svg>
                    </span>`
                  : ''
              }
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
              <svg width="14" height="14" viewBox="0 0 24 24" fill="${p.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="17" x2="12" y2="22" />
                <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
              </svg>
            </button>
            <button type="button" class="card-icon-btn" data-action="edit" data-id="${escapeHtml(p.id)}" title="编辑项目" aria-label="编辑项目">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              </svg>
            </button>
            <button type="button" class="card-icon-btn danger" data-action="delete" data-id="${escapeHtml(p.id)}" title="删除项目" aria-label="删除项目">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              </svg>
            </button>
          </div>
        </div>

        <p class="card-summary">${escapeHtml(p.summary || '暂无简介')}</p>

        ${tagsHtml}

        <div class="card-footer">
          <div class="card-meta-left">
            <span class="category-badge">${escapeHtml(p.category)}</span>
            ${langHtml}
            ${starsHtml}
          </div>
          <div class="card-links">
            ${
              safeHomepage
                ? `<a class="card-ext-link" href="${safeHomepage}" target="_blank" rel="noopener noreferrer">官网</a>`
                : ''
            }
            <a class="card-ext-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer">
              GitHub
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 7h10v10" /><path d="M7 17 17 7" />
              </svg>
            </a>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function renderAll() {
  renderCategories();
  renderActiveFilters();
  renderProjects();
}

/* ==========================================================================
   Modal Helpers & Project CRUD
   ========================================================================== */

function openModal(modalEl) {
  modalEl.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal(modalEl) {
  modalEl.hidden = true;
  if (el.projectModal.hidden && el.categoryModal.hidden && el.dataModal.hidden) {
    document.body.style.overflow = '';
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

function openAddProjectModal() {
  el.projectModalTitle.textContent = '添加开源项目';
  el.projectForm.reset();
  el.fieldId.value = '';
  el.fetchStatus.textContent = '粘贴链接后点击「自动获取」，可自动填充名称、语言、Star 数与标签。';
  el.fetchStatus.className = 'field-hint';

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
  el.fieldLanguage.value = project.language || '';
  el.fieldStars.value = project.stars || '';
  el.fieldHomepage.value = project.homepage || '';
  el.fieldPinned.checked = Boolean(project.pinned);
  el.fetchStatus.textContent = '修改仓库地址后可再次点击「自动获取」更新 Star 数与信息。';
  el.fetchStatus.className = 'field-hint';

  populateCategorySelect(project.category || UNCATEGORIZED);
  openModal(el.projectModal);
  el.fieldName.focus();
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
  el.btnFetchGithub.textContent = '获取中...';
  el.fetchStatus.textContent = `正在从 GitHub 获取 ${parsed.fullName} 的信息...`;
  el.fetchStatus.className = 'field-hint';

  try {
    const res = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (res.status === 404) {
      throw new Error('未找到该公开仓库，请检查仓库名或是否为私有仓库。');
    }
    if (res.status === 403) {
      throw new Error('GitHub API 匿名请求频率已达上限，请稍后再试或手动填写。');
    }
    if (!res.ok) {
      throw new Error(`请求失败 (HTTP ${res.status})`);
    }

    const data = await res.json();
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
    if (data.homepage && !el.fieldHomepage.value.trim()) {
      el.fieldHomepage.value = data.homepage;
    }
    if (Array.isArray(data.topics) && data.topics.length > 0 && !el.fieldTags.value.trim()) {
      el.fieldTags.value = data.topics.slice(0, 5).join(', ');
    }

    el.fetchStatus.textContent = `已获取 ${data.full_name}（★ ${formatStars(data.stargazers_count)}）`;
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
  const url = parsed ? parsed.url : rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
  const repo = parsed ? parsed.fullName : '';

  const editingId = el.fieldId.value;
  const payload = {
    id: editingId || generateId(),
    name,
    repo,
    url,
    homepage: el.fieldHomepage.value.trim(),
    category,
    summary,
    tags: parseTags(el.fieldTags.value),
    language: el.fieldLanguage.value.trim(),
    stars: Math.max(0, Number(el.fieldStars.value) || 0),
    pinned: el.fieldPinned.checked,
    addedAt: new Date().toISOString(),
  };

  if (editingId) {
    const idx = state.projects.findIndex((p) => p.id === editingId);
    if (idx !== -1) {
      payload.addedAt = state.projects[idx].addedAt;
      state.projects[idx] = payload;
    }
    showToast(`已更新「${name}」`);
  } else {
    state.projects.unshift(payload);
    showToast(`已添加「${name}」`);
  }

  if (category !== UNCATEGORIZED && !state.categories.includes(category)) {
    state.categories.push(category);
  }

  saveToLocalStorage();
  renderAll();
  closeModal(el.projectModal);
}

function handleTogglePin(id) {
  const project = state.projects.find((p) => p.id === id);
  if (!project) return;
  project.pinned = !project.pinned;
  saveToLocalStorage();
  renderAll();
  showToast(project.pinned ? `已置顶「${project.name}」` : `已取消置顶「${project.name}」`);
}

function handleDeleteProject(id) {
  const idx = state.projects.findIndex((p) => p.id === id);
  if (idx === -1) return;

  const [removed] = state.projects.splice(idx, 1);
  saveToLocalStorage();
  renderAll();

  showToast(`已删除「${removed.name}」`, {
    duration: 4800,
    undoAction: () => {
      state.projects.splice(idx, 0, removed);
      saveToLocalStorage();
      renderAll();
      showToast(`已恢复「${removed.name}」`);
    },
  });
}

/* ==========================================================================
   Category Management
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
      return `<li class="category-manage-item">
        <span class="category-manage-name">
          ${escapeHtml(cat)}
          <span class="category-manage-count">${count}</span>
        </span>
        <button type="button" class="btn btn-danger-ghost" data-delete-category="${escapeHtml(cat)}" style="height:28px;padding:0 8px;font-size:12px;">
          删除
        </button>
      </li>`;
    })
    .join('');
}

function openCategoryModal() {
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
  saveToLocalStorage();
  renderCategoryManageList();
  renderAll();
  showToast(`已新增分类「${name}」`);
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
  saveToLocalStorage();
  renderCategoryManageList();
  renderAll();
  showToast(`已删除分类「${catName}」`);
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
  a.download = 'projects.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('已下载 projects.json');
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
        showToast(`已覆盖导入 ${parsed.projects.length} 个项目`);
      } else {
        const existingRepos = new Set(
          state.projects.map((p) => (p.repo || p.url || p.name).toLowerCase())
        );
        let added = 0;
        for (const p of parsed.projects) {
          const key = (p.repo || p.url || p.name).toLowerCase();
          if (!existingRepos.has(key)) {
            state.projects.push(p);
            existingRepos.add(key);
            added++;
          }
        }
        state.categories = [...new Set([...state.categories, ...parsed.categories])];
        showToast(`合并完成：新增 ${added} 个项目`);
      }
      saveToLocalStorage();
      renderAll();
      closeModal(el.dataModal);
    } catch {
      showToast('JSON 文件格式无效，请检查后重试');
    }
  };
  reader.readAsText(file);
}

async function handleResetDefault() {
  try {
    const seed = await fetchRepoSeed();
    const parsed = normalizeDataset(seed);
    state.categories = parsed.categories;
    state.projects = parsed.projects;
    state.activeCategory = 'ALL';
    state.activeTag = null;
    state.searchQuery = '';
    el.searchInput.value = '';
    saveToLocalStorage();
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
  localStorage.setItem(THEME_KEY, next);
}

function bindEvents() {
  el.btnThemeToggle.addEventListener('click', toggleTheme);
  el.btnAddProject.addEventListener('click', openAddProjectModal);
  el.btnEmptyAdd.addEventListener('click', openAddProjectModal);
  el.btnManageCategories.addEventListener('click', openCategoryModal);
  el.btnDataMenu.addEventListener('click', () => openModal(el.dataModal));

  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderAll();
  });

  el.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProjects();
  });

  el.btnViewGrid.addEventListener('click', () => {
    state.viewMode = 'grid';
    localStorage.setItem(VIEW_KEY, 'grid');
    renderProjects();
  });

  el.btnViewList.addEventListener('click', () => {
    state.viewMode = 'list';
    localStorage.setItem(VIEW_KEY, 'list');
    renderProjects();
  });

  el.btnEmptyReset.addEventListener('click', () => {
    state.activeCategory = 'ALL';
    state.activeTag = null;
    state.searchQuery = '';
    el.searchInput.value = '';
    renderAll();
  });

  // Category tab clicks
  el.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    renderAll();
  });

  // Project card actions & tag clicks (event delegation)
  el.projectsContainer.addEventListener('click', (e) => {
    const tagBtn = e.target.closest('.tag-pill');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      state.activeTag = state.activeTag === tag ? null : tag;
      renderAll();
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;
    const { action, id } = actionBtn.dataset;
    if (action === 'pin') handleTogglePin(id);
    if (action === 'edit') openEditProjectModal(id);
    if (action === 'delete') handleDeleteProject(id);
  });

  // Project form
  el.btnFetchGithub.addEventListener('click', handleFetchGithubInfo);
  el.fieldUrl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleFetchGithubInfo();
    }
  });
  el.projectForm.addEventListener('submit', handleSaveProject);

  // Category form & list
  el.addCategoryForm.addEventListener('submit', handleAddCategory);
  el.categoryManageList.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-category]');
    if (!delBtn) return;
    handleDeleteCategory(delBtn.dataset.deleteCategory);
  });

  // Data backup modal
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

  [el.projectModal, el.categoryModal, el.dataModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  // Keyboard shortcuts: '/' focuses search, 'Escape' closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      [el.projectModal, el.categoryModal, el.dataModal].forEach((m) => {
        if (!m.hidden) closeModal(m);
      });
      return;
    }

    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      el.searchInput.focus();
    }
  });
}

// Initialize
bindEvents();
loadInitialData();
