/* ==========================================================================
   九华龙吟阁 · maupassant2 前端脚本
   纯原生 JS，无任何外部依赖
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.__THEME__ || {};
  var ROOT = CFG.root || '/';
  var doc = document;
  var html = doc.documentElement;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  /* ------------------------------------------------------------------
     1. 深色模式
     ------------------------------------------------------------------ */
  function initTheme() {
    var btn = $('#theme-toggle');
    if (!btn) return;

    btn.addEventListener('click', function () {
      var isDark = html.getAttribute('data-theme') === 'dark' ||
        (html.getAttribute('data-theme') === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      var next = isDark ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      try { localStorage.setItem('theme-mode', next); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------------
     2. 移动端菜单
     ------------------------------------------------------------------ */
  function initMenu() {
    var btn = $('#menu-toggle');
    var nav = $('#nav');
    if (!btn || !nav) return;
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------------
     3. 回到顶部 + 阅读进度
     ------------------------------------------------------------------ */
  function initScroll() {
    var topBtn = $('#to-top');
    var bar = $('#reading-progress span');
    var content = $('#post-content');
    var ticking = false;

    function update() {
      var y = window.pageYOffset || doc.documentElement.scrollTop;
      if (topBtn) {
        if (y > 400) topBtn.classList.add('is-visible');
        else topBtn.classList.remove('is-visible');
      }
      if (bar && content) {
        var start = content.offsetTop - 100;
        var total = content.offsetHeight - window.innerHeight + 200;
        var p = total > 0 ? (y - start) / total : 0;
        p = Math.max(0, Math.min(1, p));
        bar.style.width = (p * 100).toFixed(2) + '%';
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();

    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  /* ------------------------------------------------------------------
     4. 目录（TOC）生成 + 滚动高亮
     ------------------------------------------------------------------ */
  function initToc() {
    var panel = $('#toc-panel');
    var tocEl = $('#toc');
    var content = $('#post-content');
    if (!panel || !tocEl || !content) return;

    var depth = CFG.tocDepth || 3;
    var heads = $$('h1, h2, h3, h4', content).filter(function (h) {
      var lv = parseInt(h.tagName.charAt(1), 10);
      return lv <= depth && h.id;
    });

    if (heads.length < 2) {
      panel.style.display = 'none';
      return;
    }

    var frag = doc.createDocumentFragment();
    heads.forEach(function (h) {
      var a = doc.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent.replace(/^#+\s*/, '');
      a.className = 'lv-' + h.tagName.charAt(1);
      a.dataset.target = h.id;
      frag.appendChild(a);
    });
    tocEl.appendChild(frag);

    var links = $$('a', tocEl);

    // 点击平滑滚动（避免被固定头部遮挡）
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        var target = doc.getElementById(a.dataset.target);
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.pageYOffset - 78;
        window.scrollTo({ top: top, behavior: 'smooth' });
        history.replaceState(null, '', '#' + a.dataset.target);
      });
    });

    // 滚动高亮
    var active = null;
    function highlight() {
      var y = window.pageYOffset + 110;
      var current = heads[0];
      for (var i = 0; i < heads.length; i++) {
        if (heads[i].offsetTop <= y) current = heads[i];
        else break;
      }
      if (active === current.id) return;
      active = current.id;
      links.forEach(function (a) {
        a.classList.toggle('is-active', a.dataset.target === active);
      });
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(function () { highlight(); ticking = false; });
      }
    }, { passive: true });
    highlight();
  }

  /* ------------------------------------------------------------------
     5. 代码块复制
     ------------------------------------------------------------------ */
  function initCopyCode() {
    if (!CFG.copyCode) return;
    var content = $('#post-content');
    if (!content) return;

    // 只处理顶层代码块：figure.highlight 本身，或不位于 figure.highlight 内的独立 pre。
    // 不能直接用 'figure.highlight, pre'，否则 figure 内部的行号 pre 和代码 pre
    // 会被各处理一次，导致一个代码块出现 3 个复制按钮。
    var blocks = $$('figure.highlight, pre', content).filter(function (el) {
      // figure.highlight 保留；pre 只有在 figure.highlight 内部时才排除
      if (el.tagName === 'FIGURE') return true;
      return !(el.parentNode && el.parentNode.closest && el.parentNode.closest('figure.highlight'));
    });

    blocks.forEach(function (block) {
      // figure.highlight 里取 .code pre；普通 pre 直接用
      var target = block.tagName === 'PRE' ? block : $('td.code pre', block) || $('pre', block);
      if (!target) return;

      // 避免重复包裹（theme.js 可能被重复执行，例如 pjax / 手动重载）
      if (block.parentNode && block.parentNode.classList && block.parentNode.classList.contains('code-wrap')) return;
      if ($('.copy-btn', block.parentNode)) return;

      var wrap = doc.createElement('div');
      wrap.className = 'code-wrap';
      block.parentNode.insertBefore(wrap, block);
      wrap.appendChild(block);

      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = '复制';

      btn.addEventListener('click', function () {
        var text = target.innerText.replace(/\n$/, '');
        var done = function () {
          btn.textContent = '已复制';
          btn.classList.add('is-done');
          setTimeout(function () {
            btn.textContent = '复制';
            btn.classList.remove('is-done');
          }, 1600);
        };

        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(done).catch(fallback);
        } else {
          fallback();
        }

        function fallback() {
          var ta = doc.createElement('textarea');
          ta.value = text;
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          doc.body.appendChild(ta);
          ta.select();
          try { doc.execCommand('copy'); done(); } catch (e) {}
          doc.body.removeChild(ta);
        }
      });

      wrap.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------
     6. 图片灯箱
     ------------------------------------------------------------------ */
  function initLightbox() {
    if (!CFG.lightbox) return;
    var box = $('#lightbox');
    var content = $('#post-content');
    if (!box || !content) return;

    var img = $('img', box);
    var closeBtn = $('#lightbox-close');

    function open(src, alt) {
      img.src = src;
      img.alt = alt || '';
      box.hidden = false;
      doc.body.style.overflow = 'hidden';
    }
    function close() {
      box.hidden = true;
      img.src = '';
      doc.body.style.overflow = '';
    }

    $$('img', content).forEach(function (el) {
      // 跳过表情、图标这类小图
      if (el.classList.contains('emoji') || el.naturalWidth < 80) return;
      el.addEventListener('click', function () {
        open(el.currentSrc || el.src, el.alt);
      });
    });

    box.addEventListener('click', function (e) {
      if (e.target === box || e.target === closeBtn || (closeBtn && closeBtn.contains(e.target))) close();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !box.hidden) close();
    });
  }

  /* ------------------------------------------------------------------
     7. 本地搜索
     ------------------------------------------------------------------ */
  function initSearch() {
    if (!CFG.search) return;
    var overlay = $('#search-overlay');
    var input = $('#search-input');
    var results = $('#search-results');
    var trigger = $('#search-trigger');
    if (!overlay || !input || !results) return;

    var index = null;
    var loading = false;
    var activeIdx = -1;
    var currentList = [];

    function loadIndex(cb) {
      if (index) return cb(index);
      if (loading) return;
      loading = true;
      fetch(ROOT + 'search.json')
        .then(function (r) { return r.json(); })
        .then(function (data) {
          index = data.map(function (item) {
            return {
              title: item.title,
              date: item.date,
              path: item.path,
              categories: item.categories || [],
              tags: item.tags || [],
              text: item.text || '',
              lower: (item.title + ' ' + (item.tags || []).join(' ') + ' ' + (item.categories || []).join(' ') + ' ' + (item.text || '')).toLowerCase()
            };
          });
          loading = false;
          cb(index);
        })
        .catch(function () {
          loading = false;
          results.innerHTML = '<p class="search-hint">搜索索引加载失败，请刷新页面重试。</p>';
        });
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function highlightText(text, terms) {
      var out = escapeHtml(text);
      terms.forEach(function (t) {
        if (!t) return;
        var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
        out = out.replace(re, '<mark>$1</mark>');
      });
      return out;
    }

    function snippet(text, terms) {
      var lower = text.toLowerCase();
      var pos = -1;
      for (var i = 0; i < terms.length; i++) {
        pos = lower.indexOf(terms[i]);
        if (pos >= 0) break;
      }
      if (pos < 0) return text.slice(0, 110);
      var start = Math.max(0, pos - 35);
      var s = text.slice(start, start + 130);
      return (start > 0 ? '…' : '') + s + (start + 130 < text.length ? '…' : '');
    }

    function render(query) {
      var q = query.trim().toLowerCase();
      activeIdx = -1;
      if (!q) {
        currentList = [];
        results.innerHTML = '<p class="search-hint">输入关键词开始搜索，支持标题 / 分类 / 标签 / 正文。</p>';
        return;
      }

      var terms = q.split(/\s+/).filter(Boolean);
      var hits = index.filter(function (item) {
        return terms.every(function (t) { return item.lower.indexOf(t) >= 0; });
      });

      // 标题命中优先
      hits.sort(function (a, b) {
        var at = terms.every(function (t) { return a.title.toLowerCase().indexOf(t) >= 0; }) ? 0 : 1;
        var bt = terms.every(function (t) { return b.title.toLowerCase().indexOf(t) >= 0; }) ? 0 : 1;
        return at - bt;
      });

      hits = hits.slice(0, CFG.searchLimit || 20);
      currentList = hits;

      if (!hits.length) {
        results.innerHTML = '<p class="search-hint">没有找到与「' + escapeHtml(query) + '」相关的文章。</p>';
        return;
      }

      results.innerHTML = hits.map(function (item, i) {
        var meta = [item.date].concat(item.categories, item.tags).filter(Boolean).join(' · ');
        return '<a class="search-result" data-i="' + i + '" href="' + ROOT + item.path + '">' +
          '<div class="search-result-title">' + highlightText(item.title, terms) + '</div>' +
          '<div class="search-result-meta">' + escapeHtml(meta) + '</div>' +
          '<div class="search-result-snippet">' + highlightText(snippet(item.text, terms), terms) + '</div>' +
          '</a>';
      }).join('');
    }

    function open() {
      overlay.hidden = false;
      doc.body.style.overflow = 'hidden';
      input.focus();
      input.select();
      loadIndex(function () {
        if (input.value.trim()) render(input.value);
      });
    }

    function close() {
      overlay.hidden = true;
      doc.body.style.overflow = '';
    }

    var timer = null;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () {
        loadIndex(function () { render(v); });
      }, 120);
    });

    // 键盘上下选择
    input.addEventListener('keydown', function (e) {
      var items = $$('.search-result', results);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        activeIdx += e.key === 'ArrowDown' ? 1 : -1;
        if (activeIdx < 0) activeIdx = items.length - 1;
        if (activeIdx >= items.length) activeIdx = 0;
        items.forEach(function (el, i) { el.classList.toggle('is-active', i === activeIdx); });
        items[activeIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        var cur = items[activeIdx] || items[0];
        if (cur) window.location.href = cur.href;
      } else if (e.key === 'Escape') {
        close();
      }
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });

    if (trigger) trigger.addEventListener('click', open);

    doc.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
      if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key === 'k')) {
        e.preventDefault();
        if (overlay.hidden) open();
      }
      if (e.key === 'Escape' && !overlay.hidden) close();
    });
  }

  /* ------------------------------------------------------------------
     8. 外链新窗口打开
     ------------------------------------------------------------------ */
  function initExternalLinks() {
    var host = window.location.host;
    $$('a[href^="http"]').forEach(function (a) {
      if (a.host && a.host !== host && !a.target) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
    });
  }

  /* ------------------------------------------------------------------
     启动
     ------------------------------------------------------------------ */
  function boot() {
    initTheme();
    initMenu();
    initScroll();
    initToc();
    initCopyCode();
    initLightbox();
    initSearch();
    initExternalLinks();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
