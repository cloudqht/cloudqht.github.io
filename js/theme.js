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
    var switchTimer = null;

    btn.addEventListener('click', function () {
      var isDark = html.getAttribute('data-theme') === 'dark' ||
        (html.getAttribute('data-theme') === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      var next = isDark ? 'light' : 'dark';

      // 全站统一变色：切换期间临时给 <html> 加类，让所有颜色按同一时长过渡。
      // 无动画偏好（prefers-reduced-motion）下 CSS 里该类不生效，立即切换。
      if (switchTimer) clearTimeout(switchTimer);
      html.classList.add('theme-switching');
      html.setAttribute('data-theme', next);
      switchTimer = setTimeout(function () {
        html.classList.remove('theme-switching');
      }, 340);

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
     3.5 侧栏滚动接力
     滚轮停在侧栏上时由浏览器原生滚动侧栏；正文滚到页面底部后继续下滚，
     把这段滚轮量交给侧栏，让个人简介还能接着往下看。移动端侧栏是静态
     布局，不启用。
     ------------------------------------------------------------------ */
  function initSidebarFollow() {
    var sidebar = $('.sidebar');
    if (!sidebar) return;

    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      // 侧栏自己滚、以及全屏弹层内部的滚动，都不接管
      if (e.target && e.target.closest && e.target.closest('.sidebar, .search-overlay, .lightbox')) return;

      var style = window.getComputedStyle(sidebar);
      if (style.position !== 'sticky' || style.overflowY !== 'auto') return;

      var max = sidebar.scrollHeight - sidebar.clientHeight;
      if (max <= 1) return;

      var root = document.documentElement;
      var pageY = window.pageYOffset || root.scrollTop || 0;
      var atBottom = window.innerHeight + pageY >= root.scrollHeight - 2;

      var delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;       // 按行滚动
      else if (e.deltaMode === 2) delta *= window.innerHeight; // 按页滚动

      if (atBottom && delta > 0 && sidebar.scrollTop < max - 1) {
        sidebar.scrollTop = Math.min(max, sidebar.scrollTop + delta);
        e.preventDefault();
      }
    }, { passive: false });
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
  var CODE_LANG_MAP = {
    js: 'JavaScript', javascript: 'JavaScript', jsx: 'JSX',
    ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX',
    cpp: 'C++', c: 'C', cs: 'C#', 'c++': 'C++',
    java: 'Java', py: 'Python', python: 'Python',
    bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh', powershell: 'PowerShell',
    html: 'HTML', xml: 'XML', css: 'CSS', scss: 'SCSS', less: 'LESS',
    json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML',
    sql: 'SQL', go: 'Go', rust: 'Rust', php: 'PHP', ruby: 'Ruby',
    swift: 'Swift', kotlin: 'Kotlin', scala: 'Scala', md: 'Markdown', markdown: 'Markdown',
    dockerfile: 'Dockerfile', diff: 'Diff', ini: 'INI', plain: 'Text', text: 'Text'
  };

  function codeLangLabel(block) {
    var code = $('code', block);
    // prism: <pre class="line-numbers language-cpp">，语言在 data-language 或 language-* class
    var pre = block.tagName === 'PRE' ? block : $('pre', block);
    var token = '';
    if (pre && pre.getAttribute('data-language')) token = pre.getAttribute('data-language').toLowerCase();
    if (!token && pre) {
      var m = /(?:^|\s)language-([^\s]+)/.exec(String(pre.className || ''));
      if (m) token = m[1].toLowerCase();
    }
    if (!token && code) {
      var m2 = /(?:^|\s)language-([^\s]+)/.exec(String(code.className || ''));
      if (m2) token = m2[1].toLowerCase();
    }
    if (!token) {
      // highlight.js: <figure class="highlight cpp">，取 highlight 之外的类名
      var cls = String(block.className || '').replace(/\bhighlight\b/g, '').trim();
      token = (cls.split(/\s+/)[0] || '').toLowerCase();
    }
    return CODE_LANG_MAP[token] || (token ? token.toUpperCase() : 'Code');
  }

  // prismjs 输出自带 .line-numbers-rows（每个空 span 对应一行），
  // 只需给它编号文本，样式由 CSS 负责。highlight.js 结构不经过这里。
  function initPrismLineNumbers() {
    var rows = $$('.line-numbers-rows > span', $('#post-content') || doc);
    rows.forEach(function (row, i) { row.setAttribute('data-n', String(i + 1)); });
  }

  function initCopyCode() {
    if (!CFG.copyCode) return;
    var content = $('#post-content');
    if (!content) return;

    // 只处理顶层代码块：figure.highlight 本身，或不位于 figure.highlight 内的独立 pre。
    // 不能直接用 'figure.highlight, pre'，否则 figure 内部的行号 pre 和代码 pre
    // 会被各处理一次，导致一个代码块出现 3 个复制按钮。
    var blocks = $$('figure.highlight, pre', content).filter(function (el) {
      if (el.tagName === 'FIGURE') return true;
      return !(el.parentNode && el.parentNode.closest && el.parentNode.closest('figure.highlight'));
    });

    blocks.forEach(function (block) {
      var target = block.tagName === 'PRE' ? block : $('td.code pre', block) || $('pre', block);
      if (!target) return;
      // 避免重复包裹（theme.js 可能被重复执行，例如 pjax / 手动重载）
      if (block.parentNode && block.parentNode.classList && block.parentNode.classList.contains('code-body')) return;

      var wrap = doc.createElement('div');
      wrap.className = 'code-wrap';
      block.parentNode.insertBefore(wrap, block);

      var head = doc.createElement('div');
      head.className = 'code-head';
      var lang = doc.createElement('span');
      lang.className = 'code-lang';
      lang.textContent = codeLangLabel(block);
      head.appendChild(lang);

      var actions = doc.createElement('div');
      actions.className = 'code-actions';
      head.appendChild(actions);

      var body = doc.createElement('div');
      body.className = 'code-body';
      wrap.appendChild(head);
      wrap.appendChild(body);
      body.appendChild(block);

      // 默认横向滚动：行号 sticky 固定、与代码逐行对齐；想整行看完可点「自动换行」
      // （换行模式下会隐藏行号，因为折行后逻辑行与视觉行不再一一对应）
      var wrapBtn = doc.createElement('button');
      wrapBtn.type = 'button';
      wrapBtn.className = 'code-toggle code-wrap-btn';
      wrapBtn.textContent = '自动换行';
      wrapBtn.addEventListener('click', function () {
        var wrapped = wrap.classList.toggle('is-wrapped');
        wrapBtn.textContent = wrapped ? '横向滚动' : '自动换行';
      });
      actions.appendChild(wrapBtn);

      // 长代码块默认折叠，避免一篇文章被大段代码拉得过长
      if (target.scrollHeight > 440) {
        wrap.classList.add('is-collapsible');
        var toggle = doc.createElement('button');
        toggle.type = 'button';
        toggle.className = 'code-toggle';
        toggle.textContent = '展开';
        toggle.addEventListener('click', function () {
          var expanded = wrap.classList.toggle('expanded');
          toggle.textContent = expanded ? '收起' : '展开';
        });
        actions.appendChild(toggle);
      }

      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = '复制';

      btn.addEventListener('click', function () {
        // 克隆一份把 <br> 换成换行；textContent 本身不会把 <br> 变成 \n
        var clone = target.cloneNode(true);
        var brs = clone.querySelectorAll('br');
        for (var i = 0; i < brs.length; i++) {
          brs[i].parentNode.replaceChild(clone.ownerDocument.createTextNode('\n'), brs[i]);
        }
        var text = clone.textContent.replace(/\n$/, '');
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

      actions.appendChild(btn);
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
     8. 音乐播放器增强（卡片式）
     同时兼容两种来源：
       a) 桌面软件插入的 <figure class="hw-audio"><audio …><figcaption>名</figcaption>
       b) 手写文章里裸的 <figure class="hw-audio"><audio …>
     已发布的老文章无需改动正文，加载本脚本即自动变好看。
     ------------------------------------------------------------------ */
  var SVG_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" fill="currentColor" stroke="none"/></svg>';
  var SVG_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/></svg>';
  var SVG_MUSIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/></svg>';
  var SVG_VOL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
  var SVG_MUTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4Z"/><path d="m16 9 5 6m0-6-5 6"/></svg>';

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function enhanceAudio(audio) {
    // audio 可能被 Markdown 包在 <p> 里，用 closest 向上找 figure
    var figure = audio.closest ? audio.closest('figure.hw-audio') : null;
    if (!figure) return;
    if (figure.classList.contains('is-enhanced')) return;

    // 歌名：优先 figcaption；描述：figure 内其他段落文字（老文章可能两者都有）
    var cap = $('figcaption', figure);
    var title = cap ? (cap.textContent || '').trim() : '';

    var sub = '';
    var hideNodes = [];
    // 收集 figure 内的文字段落（排除含 audio / figcaption 的），作为副标题并从原位置隐藏
    $$('p, div', figure).forEach(function (p) {
      if (p.querySelector('audio, figcaption')) return;
      var t = (p.textContent || '').trim();
      if (t) { sub = sub ? (sub + ' ' + t) : t; hideNodes.push(p); }
    });
    // 直接文本节点
    Array.prototype.forEach.call(figure.childNodes, function (n) {
      if (n.nodeType === 3 && n.textContent.trim()) { sub = sub ? (sub + ' ' + n.textContent.trim()) : n.textContent.trim(); hideNodes.push(n); }
    });

    if (!title) {
      title = sub || '';
      sub = '';
    }
    if (!title) {
      var src = audio.getAttribute('src') || '';
      title = decodeURIComponent(src.split('/').pop() || '音乐').replace(/\.[a-z0-9]+$/i, '');
    }
    if (cap) cap.style.display = 'none';
    // 原文字已并入卡片，隐藏避免重复显示
    hideNodes.forEach(function (n) { n.style.display = 'none'; });

    var card = doc.createElement('div');
    card.className = 'audio-card';
    card.innerHTML =
      '<div class="audio-art">' + SVG_MUSIC + '</div>' +
      '<div class="audio-body">' +
        '<div class="audio-title"></div>' +
        '<div class="audio-sub"></div>' +
        '<div class="audio-controls">' +
          '<button class="audio-play" type="button" aria-label="播放">' + SVG_PLAY + '</button>' +
          '<div class="audio-progress" role="slider" aria-label="播放进度" tabindex="0">' +
            '<div class="audio-progress-track"><div class="audio-progress-fill"></div></div>' +
          '</div>' +
          '<span class="audio-time">0:00 / 0:00</span>' +
          '<button class="audio-vol" type="button" aria-label="静音切换">' + SVG_VOL + '</button>' +
        '</div>' +
      '</div>';

    $('.audio-title', card).textContent = title;
    var defaultSub = sub ? (sub + ' · 点击播放') : '音乐 · 点击播放';
    $('.audio-sub', card).textContent = defaultSub;
    figure.insertBefore(card, figure.firstChild);
    figure.classList.add('is-enhanced');

    var playBtn = $('.audio-play', card);
    var volBtn = $('.audio-vol', card);
    var bar = $('.audio-progress', card);
    var fill = $('.audio-progress-fill', card);
    var timeEl = $('.audio-time', card);

    function syncPlay() {
      var playing = !audio.paused && !audio.ended;
      card.classList.toggle('is-playing', playing);
      playBtn.innerHTML = playing ? SVG_PAUSE : SVG_PLAY;
      playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
      $('.audio-sub', card).textContent = playing ? ('正在播放 · ' + title) : defaultSub;
    }
    function syncTime() {
      var d = audio.duration;
      fill.style.width = (isFinite(d) && d > 0 ? (audio.currentTime / d) * 100 : 0) + '%';
      timeEl.textContent = fmtTime(audio.currentTime) + ' / ' + (isFinite(d) ? fmtTime(d) : '0:00');
    }
    function syncVol() {
      var muted = audio.muted || audio.volume === 0;
      volBtn.innerHTML = muted ? SVG_MUTE : SVG_VOL;
      volBtn.setAttribute('aria-label', muted ? '取消静音' : '静音');
    }

    playBtn.addEventListener('click', function () {
      if (audio.paused || audio.ended) {
        var p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } else {
        audio.pause();
      }
    });
    volBtn.addEventListener('click', function () {
      audio.muted = !audio.muted;
      syncVol();
    });

    function seekFromEvent(e) {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      var rect = bar.getBoundingClientRect();
      var x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      var ratio = Math.max(0, Math.min(1, x / rect.width));
      audio.currentTime = ratio * audio.duration;
      syncTime();
    }
    bar.addEventListener('click', seekFromEvent);
    bar.addEventListener('keydown', function (e) {
      if (!isFinite(audio.duration)) return;
      if (e.key === 'ArrowRight') { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); syncTime(); }
      if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 5); syncTime(); }
    });

    audio.addEventListener('play', syncPlay);
    audio.addEventListener('pause', syncPlay);
    audio.addEventListener('ended', syncPlay);
    audio.addEventListener('timeupdate', syncTime);
    audio.addEventListener('loadedmetadata', syncTime);
    audio.addEventListener('volumechange', syncVol);

    syncPlay();
    syncTime();
    syncVol();
  }

  function initAudioPlayer() {
    $$('figure.hw-audio audio, .hw-audio audio, .post-content audio').forEach(enhanceAudio);
  }

  /* ------------------------------------------------------------------
     9. 外链新窗口打开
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
    initSidebarFollow();
    initToc();
    initPrismLineNumbers();
    initCopyCode();
    initLightbox();
    initSearch();
    initAudioPlayer();
    initExternalLinks();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
