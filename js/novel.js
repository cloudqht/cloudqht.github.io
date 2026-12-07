/* ==========================================================================
   九华龙吟阁 · 小说阅读器
   依赖 chapters.json（与本页面同目录），纯原生 JS，无外部库
   ========================================================================== */
(function () {
  'use strict';

  var reader = document.getElementById('novel-reader');
  if (!reader) return;

  var slug = reader.getAttribute('data-slug') || '';
  var state = {
    data: null,
    index: 0,
    font: 18,
    lineHeight: 1.9,
    catalogOpen: false,
  };

  var LS = {
    progress: 'novel-progress-' + slug,
    font: 'novel-font',
    lh: 'novel-lineheight',
  };

  function loadNum(key, fallback) {
    try {
      var v = parseInt(localStorage.getItem(key), 10);
      return isFinite(v) && v > 0 ? v : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // 顶部/底部各有上一章、下一章，需要一次取多个节点
  function $$(sel, root) {
    var nodes = (root || document).querySelectorAll(sel);
    return Array.prototype.slice.call(nodes);
  }

  /* ------------------------- 渲染骨架 ------------------------- */
  function buildShell() {
    reader.innerHTML =
      '<div class="nv-toolbar">' +
        '<button class="nv-btn nv-catalog-btn" data-act="catalog" title="目录"><span class="nv-menu-icon">☰</span>目录</button>' +
        '<div class="nv-chapter-label">第一章</div>' +
        '<div class="nv-toolbar-right">' +
          '<span class="nv-font-label">字号</span>' +
          '<div class="nv-font-group">' +
            '<button class="nv-btn nv-font-minus" data-act="font-minus" title="缩小字号">A−</button>' +
            '<button class="nv-btn nv-font-plus" data-act="font-plus" title="放大字号">A＋</button>' +
          '</div>' +
          '<button class="nv-btn nv-line-btn" data-act="line" title="切换行距">行距</button>' +
        '</div>' +
      '</div>' +
      '<div class="nv-progress"><div class="nv-progress-fill"></div></div>' +
      '<div class="nv-nav nv-nav-top">' +
        '<button class="nv-nav-btn nv-prev" data-act="prev"><span class="nv-nav-hint">← 上一章</span><span class="nv-nav-title"></span></button>' +
        '<button class="nv-nav-btn nv-next" data-act="next"><span class="nv-nav-hint">下一章 →</span><span class="nv-nav-title"></span></button>' +
      '</div>' +
      '<div class="nv-body-wrap">' +
        '<aside class="nv-catalog" id="nv-catalog"><div class="nv-catalog-head">目录 <button class="nv-catalog-close" data-act="catalog-close">✕</button></div><div class="nv-catalog-list"></div></aside>' +
        '<div class="nv-catalog-mask" data-act="catalog-close"></div>' +
        '<div class="nv-content" id="nv-content"></div>' +
      '</div>' +
      '<div class="nv-nav">' +
        '<button class="nv-nav-btn nv-prev" data-act="prev"><span class="nv-nav-hint">← 上一章</span><span class="nv-nav-title"></span></button>' +
        '<button class="nv-nav-btn nv-next" data-act="next"><span class="nv-nav-hint">下一章 →</span><span class="nv-nav-title"></span></button>' +
      '</div>';
  }

  function applyFont() {
    var content = document.getElementById('nv-content');
    if (content) {
      content.style.fontSize = state.font + 'px';
      content.style.lineHeight = String(state.lineHeight);
    }
    save(LS.font, state.font);
    save(LS.lh, Math.round(state.lineHeight * 100));
  }

  function renderCatalog() {
    var list = document.querySelector('.nv-catalog-list');
    if (!list || !state.data) return;
    var chapters = state.data.chapters || [];
    list.innerHTML = chapters.map(function (ch, i) {
      return '<a class="nv-catalog-item' + (i === state.index ? ' active' : '') + '" data-index="' + i + '">' +
        '<span class="nv-cat-num">' + (i + 1) + '</span>' + esc(ch.title) + '</a>';
    }).join('');
  }

  function renderChapter() {
    if (!state.data) return;
    var chapters = state.data.chapters || [];
    if (!chapters.length) return;
    if (state.index < 0) state.index = 0;
    if (state.index >= chapters.length) state.index = chapters.length - 1;

    var ch = chapters[state.index];
    var content = document.getElementById('nv-content');
    if (content) {
      content.innerHTML =
        '<h2 class="nv-chapter-title">' + esc(ch.title) + '</h2>' +
        '<div class="nv-chapter-text">' + (ch.html || '') + '</div>';
      applyFont();
    }

    var label = document.querySelector('.nv-chapter-label');
    if (label) label.textContent = ch.title;

    // 进度条
    var fill = document.querySelector('.nv-progress-fill');
    if (fill) fill.style.width = (((state.index + 1) / chapters.length) * 100).toFixed(2) + '%';

    // 按钮状态 + 相邻章节标题（顶部与底部两处同步）
    $$('[data-act="prev"]').forEach(function (prev) {
      prev.disabled = state.index <= 0;
      var pt = prev.querySelector('.nv-nav-title');
      if (pt) pt.textContent = state.index > 0 ? chapters[state.index - 1].title : '已是第一章';
    });
    $$('[data-act="next"]').forEach(function (next) {
      next.disabled = state.index >= chapters.length - 1;
      var nt = next.querySelector('.nv-nav-title');
      if (nt) nt.textContent = state.index < chapters.length - 1 ? chapters[state.index + 1].title : '已是最后一章';
    });

    renderCatalog();
    save(LS.progress, state.index);

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function toggleCatalog(force) {
    var cat = document.getElementById('nv-catalog');
    var mask = document.querySelector('.nv-catalog-mask');
    state.catalogOpen = typeof force === 'boolean' ? force : !state.catalogOpen;
    if (cat) cat.classList.toggle('open', state.catalogOpen);
    if (mask) mask.classList.toggle('open', state.catalogOpen);
  }

  function bind() {
    reader.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act], .nv-catalog-item');
      if (!el) return;
      var act = el.getAttribute('data-act');
      var idx = el.getAttribute('data-index');

      if (idx !== null) {
        state.index = parseInt(idx, 10);
        renderChapter();
        toggleCatalog(false);
        return;
      }
      switch (act) {
        case 'prev': state.index -= 1; renderChapter(); break;
        case 'next': state.index += 1; renderChapter(); break;
        case 'catalog': toggleCatalog(); break;
        case 'catalog-close': toggleCatalog(false); break;
        case 'font-plus': state.font = Math.min(30, state.font + 1); applyFont(); break;
        case 'font-minus': state.font = Math.max(13, state.font - 1); applyFont(); break;
        case 'line':
          state.lineHeight = state.lineHeight < 2 ? 2.2 : 1.9;
          applyFont();
          break;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (!state.data) return;
      if (e.key === 'ArrowLeft') { state.index -= 1; renderChapter(); }
      if (e.key === 'ArrowRight') { state.index += 1; renderChapter(); }
      if (e.key === 'Escape') toggleCatalog(false);
    });
  }

  /* ------------------------- 启动 ------------------------- */
  state.font = loadNum(LS.font, 18);
  state.lineHeight = loadNum(LS.lh, 190) / 100;

  buildShell();
  bind();

  // chapters.json 与本页面同目录，用相对路径以兼容子目录部署
  fetch('chapters.json', { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      state.data = data;
      var saved = loadNum(LS.progress, 0);
      var total = (data.chapters || []).length;
      state.index = total > 0 ? Math.min(saved, total - 1) : 0;
      renderChapter();
    })
    .catch(function (err) {
      var content = document.getElementById('nv-content');
      if (content) {
        content.innerHTML = '<div class="nv-error">章节数据加载失败：' + esc(err.message) +
          '。请确认已执行「发布」生成静态页面。</div>';
      }
    });
})();
