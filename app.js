(() => {
  'use strict';

  const DEFAULT_CONFIG = {
    username: 'roygourabonline-design',
    siteTitle: 'Releases Hub',
    heroTitle: 'All Project Releases',
    heroSubtitle:
      'Official downloads for Windows and Android apps. Every new public GitHub release appears here automatically.',
    hideRepos: [],
    featuredRepos: [],
    overrides: {},
  };

  const state = {
    config: { ...DEFAULT_CONFIG },
    apps: [],
    generatedAt: null,
    sourceLabel: 'initializing…',
    activeFilter: 'all',
    searchQuery: '',
  };

  const el = {
    brandName: document.getElementById('brand-name'),
    heroTitle: document.getElementById('hero-title'),
    heroSubtitle: document.getElementById('hero-subtitle'),
    profileLink: document.getElementById('github-profile-link'),
    footerLink: document.getElementById('footer-gh-link'),
    emptyUsername: document.getElementById('empty-username'),
    statApps: document.getElementById('stat-apps'),
    statReleases: document.getElementById('stat-releases'),
    statDownloads: document.getElementById('stat-downloads'),
    statUpdated: document.getElementById('stat-updated'),
    searchInput: document.getElementById('search-input'),
    pills: Array.from(document.querySelectorAll('.pill')),
    refreshBtn: document.getElementById('refresh-btn'),
    statusBanner: document.getElementById('status-banner'),
    grid: document.getElementById('releases-grid'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDesc: document.getElementById('empty-desc'),
    emptyNewRepo: document.getElementById('empty-new-repo'),
    emptyResetBtn: document.getElementById('empty-reset-filter'),
    dataSourceNote: document.getElementById('data-source-note'),
    themeToggle: document.getElementById('theme-toggle'),
    modal: document.getElementById('notes-modal'),
    modalTag: document.getElementById('modal-tag'),
    modalTitle: document.getElementById('modal-title'),
    modalMeta: document.getElementById('modal-meta'),
    modalBody: document.getElementById('modal-body'),
    modalGhLink: document.getElementById('modal-gh-link'),
    modalClose: document.getElementById('modal-close'),
    modalDone: document.getElementById('modal-done'),
  };

  /* ---------- Theme ---------- */
  function initTheme() {
    const saved = localStorage.getItem('releases-theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
    el.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('releases-theme', next);
    });
  }

  /* ---------- Helpers ---------- */
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '#';
    } catch {
      return '#';
    }
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    const units = ['B', 'KB', 'MB', 'GB'];
    let val = bytes;
    let idx = 0;
    while (val >= 1024 && idx < units.length - 1) {
      val /= 1024;
      idx += 1;
    }
    return `${val.toFixed(val >= 100 || idx === 0 ? 0 : 1)} ${units[idx]}`;
  }

  function formatNumber(n) {
    return new Intl.NumberFormat('en-US', { notation: n >= 10000 ? 'compact' : 'standard' }).format(n || 0);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function timeAgo(iso) {
    if (!iso) return 'Live';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Live';
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return formatDate(iso);
  }

  function detectAssetPlatform(filename) {
    const name = String(filename || '').toLowerCase();
    if (/\.(exe|msi|msix|msixbundle|appx|appxbundle)$/.test(name) || /windows|win64|win32|win-x64|win-arm64/.test(name)) {
      return { key: 'windows', label: 'WIN', badgeClass: 'plat-windows' };
    }
    if (/\.(apk|aab|xapk)$/.test(name) || /android|arm64-v8a|armeabi/.test(name)) {
      return { key: 'android', label: 'APK', badgeClass: 'plat-android' };
    }
    if (/\.(dmg|pkg)$/.test(name)) {
      return { key: 'other', label: 'MAC', badgeClass: 'plat-other' };
    }
    if (/\.(appimage|deb|rpm|snap|flatpak)$/.test(name)) {
      return { key: 'other', label: 'LNX', badgeClass: 'plat-other' };
    }
    if (/\.(zip|7z|tar\.gz|tgz)$/.test(name)) {
      return { key: 'other', label: 'ZIP', badgeClass: 'plat-other' };
    }
    return { key: 'other', label: 'FILE', badgeClass: 'plat-other' };
  }

  function renderMarkdownLite(md) {
    const raw = String(md || '').trim();
    if (!raw) return '<p class="muted">No release notes provided for this version.</p>';

    const lines = raw.split(/\r?\n/);
    const out = [];
    let inList = false;
    let inCode = false;
    let codeBuf = [];

    const closeList = () => {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
    };

    const inlineFormat = (text) => {
      let s = escapeHtml(text);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      return s;
    };

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        if (inCode) {
          out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          closeList();
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(line);
        continue;
      }
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        closeList();
        const level = heading[1].length;
        out.push(`<h${level}>${inlineFormat(heading[2])}</h${level}>`);
        continue;
      }
      const bullet = trimmed.match(/^[-*]\s+(.*)$/);
      if (bullet) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        out.push(`<li>${inlineFormat(bullet[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${inlineFormat(trimmed)}</p>`);
    }

    if (inCode) out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
    closeList();
    return out.join('\n');
  }

  function showBanner(msg) {
    if (!msg) {
      el.statusBanner.classList.add('hidden');
      return;
    }
    el.statusBanner.textContent = msg;
    el.statusBanner.classList.remove('hidden');
  }

  /* ---------- Data Loading ---------- */
  async function loadConfig() {
    try {
      const res = await fetch('apps.config.json', { cache: 'no-store' });
      if (!res.ok) return;
      const cfg = await res.json();
      state.config = { ...DEFAULT_CONFIG, ...cfg };
    } catch {
      // Keep default config
    }
    applyBranding();
  }

  function applyBranding() {
    const { username, siteTitle, heroTitle, heroSubtitle } = state.config;
    document.title = `${heroTitle} — ${username}`;
    el.brandName.textContent = siteTitle;
    el.heroTitle.textContent = heroTitle;
    el.heroSubtitle.textContent = heroSubtitle;
    const profileUrl = `https://github.com/${encodeURIComponent(username)}`;
    el.profileLink.href = profileUrl;
    el.footerLink.href = profileUrl;
    el.footerLink.textContent = `@${username}`;
    el.emptyUsername.textContent = username;
  }

  async function fetchSnapshot() {
    const res = await fetch('data/releases.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Snapshot unavailable');
    return res.json();
  }

  async function fetchLiveFromGitHub() {
    const { username, hideRepos } = state.config;
    const hideSet = new Set((hideRepos || []).map((r) => String(r).toLowerCase()));
    const reposRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (!reposRes.ok) {
      throw new Error(`GitHub API returned ${reposRes.status}`);
    }
    const repos = await reposRes.json();
    const visibleRepos = repos.filter(
      (r) => !r.fork && !r.archived && !hideSet.has(r.name.toLowerCase()) && r.name.toLowerCase() !== `${username.toLowerCase()}.github.io`
    );

    const appResults = await Promise.all(
      visibleRepos.map(async (repo) => {
        const relRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/releases?per_page=20`,
          { headers: { Accept: 'application/vnd.github+json' } }
        );
        if (!relRes.ok) return null;
        const releases = (await relRes.json()).filter((rel) => !rel.draft);
        if (!releases.length) return null;

        return {
          repo: repo.name,
          fullName: repo.full_name,
          description: repo.description || '',
          htmlUrl: repo.html_url,
          homepage: repo.homepage || '',
          language: repo.language || '',
          stars: repo.stargazers_count || 0,
          topics: Array.isArray(repo.topics) ? repo.topics : [],
          releases: releases.map((rel) => ({
            id: rel.id,
            tagName: rel.tag_name,
            name: rel.name || rel.tag_name,
            body: rel.body || '',
            prerelease: Boolean(rel.prerelease),
            publishedAt: rel.published_at || rel.created_at,
            htmlUrl: rel.html_url,
            assets: (rel.assets || []).map((a) => ({
              name: a.name,
              size: a.size,
              downloadCount: a.download_count || 0,
              downloadUrl: a.browser_download_url,
              contentType: a.content_type || '',
            })),
          })),
        };
      })
    );

    return {
      generatedAt: new Date().toISOString(),
      apps: appResults.filter(Boolean),
    };
  }

  function normalizeApps(rawApps) {
    const { hideRepos, featuredRepos, overrides } = state.config;
    const hideSet = new Set((hideRepos || []).map((r) => String(r).toLowerCase()));
    const featuredOrder = new Map((featuredRepos || []).map((name, i) => [name.toLowerCase(), i]));

    return (rawApps || [])
      .filter((app) => !hideSet.has(String(app.repo || '').toLowerCase()))
      .map((app) => {
        const override = (overrides && overrides[app.repo]) || {};
        const releases = Array.isArray(app.releases) ? app.releases : [];
        const latest = releases[0];
        const platformSet = new Set();
        let totalDownloads = 0;

        for (const rel of releases) {
          for (const asset of rel.assets || []) {
            platformSet.add(detectAssetPlatform(asset.name).key);
            totalDownloads += asset.downloadCount || 0;
          }
        }
        if (platformSet.size === 0 && latest) platformSet.add('other');

        return {
          ...app,
          displayName: override.name || app.repo,
          description: override.description || app.description || 'No description provided.',
          platforms: Array.from(platformSet),
          totalDownloads,
          latest,
        };
      })
      .sort((a, b) => {
        const fa = featuredOrder.has(a.repo.toLowerCase()) ? featuredOrder.get(a.repo.toLowerCase()) : Infinity;
        const fb = featuredOrder.has(b.repo.toLowerCase()) ? featuredOrder.get(b.repo.toLowerCase()) : Infinity;
        if (fa !== fb) return fa - fb;
        const ta = new Date(a.latest?.publishedAt || 0).getTime();
        const tb = new Date(b.latest?.publishedAt || 0).getTime();
        return tb - ta;
      });
  }

  async function loadReleases({ forceLive = false } = {}) {
    showBanner('');
    el.refreshBtn.disabled = true;

    try {
      let data = null;
      if (!forceLive) {
        try {
          const snap = await fetchSnapshot();
          if (snap && Array.isArray(snap.apps) && snap.apps.length > 0) {
            data = snap;
            state.sourceLabel = `Cached snapshot (${timeAgo(snap.generatedAt)})`;
          }
        } catch {
          // Fall through to live API
        }
      }

      if (!data) {
        try {
          data = await fetchLiveFromGitHub();
          state.sourceLabel = 'Live GitHub API';
        } catch (err) {
          const snap = await fetchSnapshot().catch(() => null);
          if (snap) {
            data = snap;
            state.sourceLabel = `Cached snapshot (${timeAgo(snap.generatedAt)})`;
            showBanner('Live GitHub API is rate-limited right now — showing the latest cached snapshot.');
          } else {
            throw err;
          }
        }
      }

      state.apps = normalizeApps(data.apps);
      state.generatedAt = data.generatedAt;
      renderAll();
    } catch (err) {
      state.apps = [];
      state.sourceLabel = 'Unavailable';
      showBanner(`Could not load releases from GitHub (${err.message}).`);
      renderAll();
    } finally {
      el.refreshBtn.disabled = false;
    }
  }

  /* ---------- Rendering ---------- */
  function renderStats() {
    const totalApps = state.apps.length;
    const totalReleases = state.apps.reduce((sum, app) => sum + app.releases.length, 0);
    const totalDownloads = state.apps.reduce((sum, app) => sum + app.totalDownloads, 0);

    el.statApps.textContent = formatNumber(totalApps);
    el.statReleases.textContent = formatNumber(totalReleases);
    el.statDownloads.textContent = formatNumber(totalDownloads);
    el.statUpdated.textContent = state.generatedAt ? timeAgo(state.generatedAt) : '—';
    el.dataSourceNote.textContent = `Source: ${state.sourceLabel}`;
  }

  function getFilteredApps() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.apps.filter((app) => {
      if (state.activeFilter !== 'all' && !app.platforms.includes(state.activeFilter)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        app.displayName,
        app.repo,
        app.description,
        app.latest?.tagName,
        app.latest?.name,
        ...(app.latest?.assets || []).map((a) => a.name),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderAll() {
    renderStats();
    const filtered = getFilteredApps();

    if (filtered.length === 0) {
      el.grid.innerHTML = '';
      el.emptyState.classList.remove('hidden');

      if (state.apps.length > 0) {
        el.emptyTitle.textContent = 'No matching releases found';
        el.emptyDesc.textContent = 'Try clearing your search or switching the platform filter.';
        el.emptyResetBtn.classList.remove('hidden');
        el.emptyNewRepo.classList.add('hidden');
      } else {
        el.emptyTitle.textContent = 'No releases published yet';
        el.emptyDesc.innerHTML = `This page automatically lists every public repository release from <code>${escapeHtml(state.config.username)}</code>. Publish your first Windows (<code>.exe</code> / <code>.msi</code>) or Android (<code>.apk</code> / <code>.aab</code>) release and it will show up right here.`;
        el.emptyResetBtn.classList.add('hidden');
        el.emptyNewRepo.classList.remove('hidden');
      }
      return;
    }

    el.emptyState.classList.add('hidden');
    el.grid.innerHTML = filtered.map(renderCard).join('');

    el.grid.querySelectorAll('[data-notes-repo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const repoName = btn.getAttribute('data-notes-repo');
        const app = state.apps.find((a) => a.repo === repoName);
        if (app && app.latest) openNotesModal(app, app.latest);
      });
    });
  }

  function renderCard(app) {
    const latest = app.latest;
    const assets = latest.assets || [];
    const older = app.releases.slice(1, 6);

    const platformBadges = app.platforms
      .map((p) => {
        const label = p === 'windows' ? 'Windows' : p === 'android' ? 'Android' : 'Other';
        return `<span class="plat-badge plat-${p}">${label}</span>`;
      })
      .join('');

    const assetsHtml = assets.length
      ? assets
          .map((asset) => {
            const plat = detectAssetPlatform(asset.name);
            return `
              <a class="asset-btn" href="${safeUrl(asset.downloadUrl)}" target="_blank" rel="noopener noreferrer">
                <span class="asset-left">
                  <span class="asset-icon ${plat.badgeClass}">${plat.label}</span>
                  <span class="asset-name" title="${escapeHtml(asset.name)}">${escapeHtml(asset.name)}</span>
                </span>
                <span class="asset-meta">${formatBytes(asset.size)}<br/>${formatNumber(asset.downloadCount)} dl</span>
              </a>`;
          })
          .join('')
      : `<a class="asset-btn" href="${safeUrl(latest.htmlUrl)}" target="_blank" rel="noopener noreferrer">
           <span class="asset-left">
             <span class="asset-icon plat-other">SRC</span>
             <span class="asset-name">Open release on GitHub</span>
           </span>
           <span class="asset-meta">→</span>
         </a>`;

    const historyHtml = older.length
      ? `<details class="history-details">
           <summary>Previous releases (${older.length})</summary>
           <ul class="history-list">
             ${older
               .map(
                 (r) => `
                   <li class="history-item">
                     <a href="${safeUrl(r.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.tagName)}</a>
                     <span class="muted">${formatDate(r.publishedAt)}</span>
                   </li>`
               )
               .join('')}
           </ul>
         </details>`
      : '';

    return `
      <article class="release-card">
        <div class="card-header">
          <div class="app-title-wrap">
            <h2 class="app-title">
              <a href="${safeUrl(app.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(app.displayName)}</a>
              <span class="tag-badge ${latest.prerelease ? 'prerelease-badge' : ''}">${escapeHtml(latest.tagName)}${latest.prerelease ? ' · pre' : ''}</span>
            </h2>
            <p class="app-desc">${escapeHtml(app.description)}</p>
          </div>
        </div>

        <div class="platform-badges">${platformBadges}</div>

        <div class="assets-list">${assetsHtml}</div>

        ${historyHtml}

        <div class="card-meta">
          <span>Updated ${formatDate(latest.publishedAt)} · ${formatNumber(app.totalDownloads)} downloads</span>
          <div class="card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-notes-repo="${escapeHtml(app.repo)}">Notes</button>
            <a class="btn btn-ghost btn-sm" href="${safeUrl(app.htmlUrl)}" target="_blank" rel="noopener noreferrer">Repo</a>
          </div>
        </div>
      </article>
    `;
  }

  /* ---------- Modal ---------- */
  function openNotesModal(app, release) {
    el.modalTag.textContent = release.tagName;
    el.modalTitle.textContent = `${app.displayName} — ${release.name || release.tagName}`;
    el.modalMeta.textContent = `Published ${formatDate(release.publishedAt)}`;
    el.modalBody.innerHTML = renderMarkdownLite(release.body);
    el.modalGhLink.href = safeUrl(release.htmlUrl);
    el.modal.classList.remove('hidden');
  }

  function closeNotesModal() {
    el.modal.classList.add('hidden');
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    el.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderAll();
    });

    el.pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        state.activeFilter = pill.getAttribute('data-filter');
        el.pills.forEach((p) => {
          const active = p === pill;
          p.classList.toggle('active', active);
          p.setAttribute('aria-selected', String(active));
        });
        renderAll();
      });
    });

    el.refreshBtn.addEventListener('click', () => loadReleases({ forceLive: true }));

    el.emptyResetBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.activeFilter = 'all';
      el.searchInput.value = '';
      el.pills.forEach((p) => {
        const active = p.getAttribute('data-filter') === 'all';
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', String(active));
      });
      renderAll();
    });

    el.modalClose.addEventListener('click', closeNotesModal);
    el.modalDone.addEventListener('click', closeNotesModal);
    el.modal.addEventListener('click', (e) => {
      if (e.target === el.modal) closeNotesModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.modal.classList.contains('hidden')) closeNotesModal();
    });
  }

  /* ---------- Boot ---------- */
  initTheme();
  bindEvents();
  loadConfig().then(() => loadReleases());
})();
