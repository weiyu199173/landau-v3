/* 边学边注 · 共享笔记层
   锚点以“选中的原文片段”为准（前后各约 20 字作文本引用），不再用段落序号。
   数据在 notes/volN.json，正文 HTML 不动。
   本脚本由各卷 assets/core.js 在页面加载后自动挂载；进度页直接引用。 */
(function () {
  'use strict';

  var script = document.currentScript;
  var src = script && script.src ? script.src : '';
  var base = src ? src.replace(/[^/]*$/, '') : '../notes/';

  /* 供进度页复用 */
  window.Notes = { base: base };

  /* 样式 */
  if (!document.querySelector('link[data-notes-css]')) {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = base + 'notes.css';
    link.setAttribute('data-notes-css', '');
    document.head.appendChild(link);
  }

  /* 识别规则可配置：window.LANDAU_NOTES 或 window.LANDAU_PACK.notesConfig
     { lessonPattern, lessonId(m), volume(), lessonSelector }；缺省保持本书约定 */
  var NC = (window.LANDAU_NOTES || (window.LANDAU_PACK && window.LANDAU_PACK.notesConfig) || {});
  var m = location.pathname.match(NC.lessonPattern || /\/(L\d+-\d+)\.html$/);
  var volMatch = location.pathname.match(/\/vol(\d+)\//);
  var vol = NC.volume ? NC.volume(m) : (/\/sample\//.test(location.pathname) ? 1 : (volMatch ? parseInt(volMatch[1], 10) : 0));
  if (!m || !vol) return; /* 进度页等非课页只取 base */

  var lesson = NC.lessonId ? NC.lessonId(m) : m[1];
  var article = document.querySelector(NC.lessonSelector || '.lesson');

  function clean(s) {
    return (s || '').replace(/\s+/g, '');
  }

  /* 公式内容指纹：与 tools/make-note-seeds.mjs 同口径（KaTeX annotation 的 TeX，去空白，FNV-1a） */
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function eqFingerprint(eq) {
    if (!eq) return '';
    var anns = eq.querySelectorAll('annotation[encoding="application/x-tex"]');
    var tex = '';
    for (var i = 0; i < anns.length; i++) tex += anns[i].textContent || '';
    if (!tex) tex = eq.textContent || '';
    return fnv1a(clean(tex));
  }

  function renderMath(node) {
    if (!window.renderMathInElement) return;
    try {
      window.renderMathInElement(node, {
        delimiters: [
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true }
        ],
        throwOnError: false,
        strict: false,
        macros: { '\\d': '\\mathrm{d}', '\\e': '\\mathrm{e}' }
      });
    } catch (e) { /* 数学渲染失败不影响笔记阅读 */ }
  }

  /* 可见正文的字符模型：跳过隐藏 MathML、脚本、笔记自身 */
  function visibleModel(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue) return NodeFilter.FILTER_REJECT;
        var p = n.parentNode;
        while (p && p !== root) {
          var tg = p.nodeName.toLowerCase();
          if (tg === 'script' || tg === 'style' || tg === 'svg' || tg === 'button' || tg === 'textarea') {
            return NodeFilter.FILTER_REJECT;
          }
          if (p.classList && (p.classList.contains('katex-mathml') ||
              p.classList.contains('note-card') || p.classList.contains('notes-fallback') ||
              p.classList.contains('note-no') || p.classList.contains('note-selbar'))) {
            return NodeFilter.FILTER_REJECT;
          }
          p = p.parentNode;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var chars = [], text = '', n;
    while ((n = walker.nextNode())) {
      var v = n.nodeValue;
      for (var i = 0; i < v.length; i++) {
        if (/\s/.test(v.charAt(i))) continue;
        chars.push({ node: n, off: i });
        text += v.charAt(i);
      }
    }
    return { text: text, chars: chars };
  }

  /* 文本引用定位：逐步降级，六级匹配。
     0 目标 id  1 前文+原句+后文  2 前文+原句  3 原句+后文
     4 唯一原句  5 归一化后全文  6 归一化后唯一原句 */
  function normMap(text) {
    var n = '', map = [];
    var skip = '，。；：、！？（）“”‘’·—…,.!?;:()[]{}';
    for (var i = 0; i < text.length; i++) {
      if (skip.indexOf(text[i]) >= 0) continue;
      if (/\s/.test(text[i])) continue;
      n += text[i];
      map.push(i);
    }
    return { n: n, map: map };
  }

  function locate(model, a) {
    if (!a || a.kind === 'formula') return null;
    var t = clean(a.text || a.quote);
    if (!t) return null;
    var b = clean(a.before), c = clean(a.after);
    var start = -1;

    /* 0 目标 id：元素还在，就把锚点落在该元素内的第一处原句 */
    if (a.target) {
      var el = document.getElementById(a.target);
      if (el) {
        var idx = -1;
        for (var k = 0; k < model.chars.length; k++) {
          if (el.contains(model.chars[k].node)) { idx = k; break; }
        }
        if (idx >= 0) return { start: idx, end: idx + t.length, via: 'id' };
      }
    }

    var at = model.text.indexOf(b + t + c);
    if (at >= 0) start = at + b.length;
    if (start < 0) {
      at = model.text.indexOf(b + t);
      if (at >= 0) start = at + b.length;
    }
    if (start < 0) {
      at = model.text.indexOf(t + c);
      if (at >= 0) start = at;
    }
    if (start < 0) {
      var first = model.text.indexOf(t);
      if (first >= 0 && model.text.indexOf(t, first + 1) < 0) start = first;
    }
    if (start >= 0) return { start: start, end: start + t.length, via: 'text' };

    /* 归一化：忽略标点与空白，只接受唯一命中 */
    var nm = normMap(model.text);
    var nt = clean(t);
    var hit = nm.n.indexOf(nt);
    if (hit >= 0 && nm.n.indexOf(nt, hit + 1) < 0) {
      var s0 = nm.map[hit], s1 = nm.map[hit + nt.length - 1];
      return { start: s0, end: s1 + 1, via: 'norm' };
    }
    return null;
  }

  function pathOf(node) {
    var root = article;
    var p = node && node.nodeType === 3 ? node.parentNode : node;
    while (p && p !== root && p.nodeName.toLowerCase() !== 'p') p = p.parentNode;
    if (!p || p.nodeName.toLowerCase() !== 'p') return '';
    var parts = [], n = p;
    while (n && n !== root) {
      var tag = n.nodeName.toLowerCase();
      var idx = 1, sib = n;
      while ((sib = sib.previousElementSibling)) {
        if (sib.nodeName.toLowerCase() === tag) idx++;
      }
      parts.unshift(tag + ':nth-of-type(' + idx + ')');
      n = n.parentElement;
    }
    return 'article.lesson > ' + parts.join(' > ');
  }

  function paragraphOf(node) {
    var p = node && node.nodeType === 3 ? node.parentNode : node;
    while (p && p !== article && p.nodeName.toLowerCase() !== 'p') p = p.parentNode;
    return p && p.nodeName.toLowerCase() === 'p' ? p : null;
  }

  /* 序号放在选区末尾；若末尾落在公式里，放在整个公式之后，避免切断 KaTeX */
  function placeNo(endNode, endOff, num) {
    var holder = endNode.parentNode, katex = null;
    while (holder && holder !== article) {
      if (holder.classList && holder.classList.contains('katex')) { katex = holder; break; }
      if (holder.nodeName.toLowerCase() === 'p') break;
      holder = holder.parentNode;
    }
    var sup = document.createElement('sup');
    sup.className = 'note-no';
    sup.textContent = String(num);
    if (katex) {
      katex.parentNode.insertBefore(sup, katex.nextSibling);
      return;
    }
    if (endOff < (endNode.nodeValue || '').length) {
      var tail = endNode.splitText(endOff);
      tail.parentNode.insertBefore(sup, tail);
    } else {
      endNode.parentNode.insertBefore(sup, endNode.nextSibling);
    }
  }

  function placeNoAfter(el, num) {
    var holder = el.parentNode, katex = null;
    while (holder && holder !== article) {
      if (holder.classList && holder.classList.contains('katex')) { katex = holder; break; }
      if (holder.nodeName.toLowerCase() === 'p') break;
      holder = holder.parentNode;
    }
    var sup = document.createElement('sup');
    sup.className = 'note-no';
    sup.textContent = String(num);
    if (katex) katex.parentNode.insertBefore(sup, katex.nextSibling);
    else el.parentNode.insertBefore(sup, el.nextSibling);
  }

  /* 不支持 CSS Highlight API 时的降级：按文本节点切片包 mark，只标选中的字 */
  function wrapMarks(model, hit) {
    var i = hit.start, lastMark = null;
    while (i < hit.end) {
      var node = model.chars[i].node;
      var off = model.chars[i].off;
      var j = i;
      while (j + 1 < hit.end && model.chars[j + 1].node === node) j++;
      var endOff = model.chars[j].off + 1;
      var target = node;
      if (off > 0) target = node.splitText(off);
      if (endOff - off < target.nodeValue.length) target.splitText(endOff - off);
      var mk = document.createElement('mark');
      mk.className = 'note-mark';
      target.parentNode.replaceChild(mk, target);
      mk.appendChild(target);
      lastMark = mk;
      i = j + 1;
    }
    return lastMark;
  }

  /* 选中即锚定：浮条 + 复制锚点 + 剪贴板降级 */
  function setupSelection() {
    var bar = document.createElement('div');
    bar.className = 'note-selbar';
    bar.hidden = true;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'note-selcopy';
    btn.textContent = '复制锚点';
    bar.appendChild(btn);

    var manual = document.createElement('div');
    manual.className = 'note-selmanual';
    manual.hidden = true;
    var tip = document.createElement('span');
    tip.textContent = '复制失败，请手动复制：';
    var input = document.createElement('textarea');
    input.rows = 2;
    input.readOnly = true;
    manual.appendChild(tip);
    manual.appendChild(input);
    bar.appendChild(manual);

    document.body.appendChild(bar);

    /* 点击按钮时保持选区，避免 selectionchange 把浮条收掉 */
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });

    var pending = null;
    var timer = null;

    function hide() {
      bar.hidden = true;
      manual.hidden = true;
    }

    function anchorText(p) {
      var path = 'vol' + vol + '/' + lesson;
      return path + '#' + p.hash + '\n“' + p.text + '”';
    }

    function current() {
      var sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
      var range = sel.getRangeAt(0);
      if (!article || !article.contains(range.commonAncestorContainer)) return null;
      var model = visibleModel(article);
      var start = -1, end = -1;
      for (var i = 0; i < model.chars.length; i++) {
        var c = model.chars[i], rel;
        try { rel = range.comparePoint(c.node, c.off); } catch (e) { continue; }
        if (rel === 0) {
          if (start < 0) start = i;
          end = i + 1;
        } else if (rel > 0) {
          break;
        }
      }
      if (start < 0 || end <= start) return null;
      var text = model.text.slice(start, end);
      var before = model.text.slice(Math.max(0, start - 20), start);
      var after = model.text.slice(end, end + 20);
      var h = 2166136261;
      var seed = before + text + after;
      for (var k = 0; k < seed.length; k++) {
        h ^= seed.charCodeAt(k);
        h = Math.imul(h, 16777619);
      }
      return {
        text: text,
        before: before,
        after: after,
        hash: ('0000000' + (h >>> 0).toString(16)).slice(-8),
        range: range
      };
    }

    function show() {
      var sel = window.getSelection();
      if (sel && sel.anchorNode && bar.contains(sel.anchorNode)) return;
      var p = current();
      if (!p) { hide(); return; }
      pending = p;
      var rects = p.range.getClientRects();
      var rect = rects.length ? rects[rects.length - 1] : p.range.getBoundingClientRect();
      bar.style.right = 'auto';
      bar.style.bottom = 'auto';
      var barW = 96;
      if (window.innerWidth < 640) {
        /* 窄屏：贴到视口右下，别压住选区 */
        bar.style.left = 'auto';
        bar.style.top = 'auto';
        bar.style.right = '12px';
        bar.style.bottom = '16px';
      } else {
        /* 宽屏：贴屏幕右缘、与选区末行同高，完全避开正文 */
        var vw = document.documentElement.clientWidth;
        bar.style.left = Math.max(8, vw - barW - 18) + 'px';
        bar.style.top = Math.min(Math.max(8, rect.top), window.innerHeight - 62) + 'px';
      }
      btn.textContent = '复制锚点';
      manual.hidden = true;
      bar.hidden = false;
    }

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(show, 60);
    }

    document.addEventListener('mouseup', schedule);
    document.addEventListener('touchend', schedule);
    document.addEventListener('selectionchange', schedule);
    document.addEventListener('mousedown', function (e) {
      if (!bar.contains(e.target)) hide();
    });

    btn.addEventListener('click', function () {
      if (!pending) return;
      var text = anchorText(pending);
      function done(ok) {
        if (ok) {
          btn.textContent = '已复制';
          setTimeout(function () { btn.textContent = '复制锚点'; }, 1400);
        } else {
          manual.hidden = false;
          input.value = text;
          input.select();
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  }

  var OK = 'landau.quiz.';
  function readResult(id) {
    try {
      var raw = localStorage.getItem(OK + id);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveResult(id, r) {
    try { localStorage.setItem(OK + id, JSON.stringify(r)); } catch (e) { /* 隐私模式忽略 */ }
  }

  function buildQuiz(entry, num) {
    var q = entry.question;
    if (!q) return null;
    var box = document.createElement('details');
    box.className = 'note-quiz';

    var sum = document.createElement('summary');
    var label = document.createElement('span');
    label.textContent = '自测 · 第 ' + num + ' 题';
    var mark = document.createElement('span');
    mark.className = 'q-mark';
    mark.setAttribute('aria-hidden', 'true');
    sum.appendChild(label);
    sum.appendChild(mark);
    box.appendChild(sum);

    var prompt = document.createElement('p');
    prompt.className = 'q-prompt';
    prompt.textContent = q.prompt || '';
    box.appendChild(prompt);

    var opts = document.createElement('div');
    opts.className = 'q-opts';
    var buttons = [];
    (q.options || []).forEach(function (text, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'q-opt';
      b.setAttribute('data-i', String(i));
      b.textContent = String.fromCharCode(65 + i) + '. ' + text;
      opts.appendChild(b);
      buttons.push(b);
    });
    box.appendChild(opts);

    var hint = document.createElement('p');
    hint.className = 'q-hint';
    hint.hidden = true;
    hint.textContent = '提醒：' + (q.hint || '再回到这一段，看看条件用在哪一步。');
    box.appendChild(hint);

    function paint(res) {
      mark.className = 'q-mark' + (res ? (res.ok ? ' ok' : ' bad') : '');
      mark.textContent = res ? (res.ok ? '对' : '错') : '';
      buttons.forEach(function (b, i) {
        b.classList.remove('right', 'wrong');
        if (res && i === res.picked) b.classList.add(res.ok ? 'right' : 'wrong');
      });
      hint.hidden = !(res && !res.ok);
    }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var picked = parseInt(b.getAttribute('data-i'), 10);
        var res = { picked: picked, ok: picked === q.answer };
        saveResult(entry.id, res);
        paint(res);
        box.open = true;
      });
    });

    paint(readResult(entry.id) || entry.result || null);
    return box;
  }

  function buildCard(entry, num, why) {
    var card = document.createElement('aside');
    card.className = 'note-card';
    card.setAttribute('data-note-id', entry.id);

    var tag = document.createElement('span');
    tag.className = 'note-tag';
    tag.textContent = '我的注 ' + num;
    card.appendChild(tag);

    if (why) {
      var w = document.createElement('p');
      w.className = 'note-why';
      w.textContent = why;
      card.appendChild(w);
    }

    var understanding = (entry.body && entry.body.understanding) || entry.note || '';
    var check = (entry.body && entry.body.check) || '';

    var tagU = document.createElement('span');
    tagU.className = 'note-field';
    tagU.textContent = '理解';
    card.appendChild(tagU);

    var body = document.createElement('p');
    body.className = 'note-body';
    body.textContent = understanding;
    card.appendChild(body);

    if (check) {
      var tagC = document.createElement('span');
      tagC.className = 'note-field';
      tagC.textContent = '待查';
      card.appendChild(tagC);
      var p2 = document.createElement('p');
      p2.className = 'note-body note-check';
      p2.textContent = check;
      card.appendChild(p2);
    }

    var quiz = buildQuiz(entry, num);
    if (quiz) card.appendChild(quiz);

    renderMath(card);
    return card;
  }

  function ensureFallback() {
    var sec = document.querySelector('.notes-fallback');
    if (sec) return sec;
    sec = document.createElement('section');
    sec.className = 'notes-fallback';
    var h = document.createElement('h2');
    h.textContent = '本节补充注';
    var p = document.createElement('p');
    p.className = 'notes-fallback-note';
    p.textContent = '下面这些注在正文里找不到原句（文字或前后文对不上，原句可能已改动），先放在这里，下次修订再挂回原文。';
    sec.appendChild(h);
    sec.appendChild(p);
    var nav = document.querySelector('.lesson-nav');
    if (nav && nav.parentNode) nav.parentNode.insertBefore(sec, nav);
    else (article || document.body).appendChild(sec);
    return sec;
  }

  function showError(msg) {
    var bar = document.querySelector('.notes-error');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'notes-error';
      bar.setAttribute('role', 'alert');
      document.body.appendChild(bar);
    }
    bar.textContent = msg;
  }

  /* 找不到原句时，按每节正文给出候选位置 */
  function candidateHint(quote) {
    var needle = clean(quote).slice(0, 6);
    if (!needle || !article) return '';
    var out = [];
    var heads = [].slice.call(article.querySelectorAll('h2'));
    heads.forEach(function (h) {
      var t = '';
      var n = h.nextElementSibling;
      while (n && n.nodeName.toLowerCase() !== 'h2') {
        t += n.textContent || '';
        n = n.nextElementSibling;
      }
      if (clean(t).indexOf(needle) >= 0) out.push(h.textContent.trim());
    });
    return out.slice(0, 2).join(' / ');
  }

  function renderEntries(entries) {
    var model = visibleModel(article);
    var ranges = [];
    var lastByP = {};
    var nums = 0;

    var plan = entries.map(function (entry) {
      var a = entry.anchor || {};
      if (a.kind === 'formula') {
        var eq = a.target ? document.getElementById(a.target) : null;
        var stale = false;
        if (eq && a.fp) {
          var nowFp = eqFingerprint(eq);
          if (nowFp !== a.fp) stale = true;
        }
        return { entry: entry, eq: stale ? null : eq, stale: stale, hit: null, pos: eq ? eqPos(model, eq) : Infinity };
      }
      var hit = locate(model, a);
      return { entry: entry, eq: null, hit: hit, pos: hit ? hit.start : Infinity };
    });

    plan.sort(function (x, y) { return x.pos - y.pos; });

    plan.forEach(function (item) {
      var entry = item.entry, hit = item.hit, a = entry.anchor || {};
      nums += 1;

      if (item.stale) {
        var staleWhy = '该式内容已变更，请确认：目标 ' + a.target +
          ' 的内容指纹与写入笔记时不一致，这条笔记没有挂到公式上。请核对公式是否改过；若确认无误，重新导出或更新锚点。';
        ensureFallback().appendChild(buildCard(entry, nums, staleWhy));
        return;
      }

      if (item.eq) {
        var card = buildCard(entry, nums);
        item.eq.classList.add('note-target');
        var sup = document.createElement('sup');
        sup.className = 'note-no';
        sup.textContent = String(nums);
        item.eq.appendChild(sup);
        item.eq.parentNode.insertBefore(card, item.eq.nextSibling);
        return;
      }

      if (!hit) {
        var reason = a.target ? '锚点 id “' + a.target + '” 已不存在' : '原句或前后文已改动';
        var where = candidateHint(a.quote || a.text || '');
        var why = reason + '：找不到“' + (a.quote || a.text || '') + '”。' +
          (where ? '可能是这一节：' + where + '。' : '') + '先放在本节末尾，下次修订再挂回原文。';
        ensureFallback().appendChild(buildCard(entry, nums, why));
        return;
      }

      var first = model.chars[hit.start];
      var last = model.chars[hit.end - 1];
      var p = paragraphOf(first.node);
      var canHL = !!(window.CSS && CSS.highlights && window.Highlight);
      if (canHL) {
        var range = document.createRange();
        range.setStart(first.node, first.off);
        range.setEnd(last.node, last.off + 1);
        ranges.push(range);
        placeNo(last.node, last.off + 1, nums);
      } else {
        var mk = wrapMarks(model, hit);
        if (mk) placeNoAfter(mk, nums);
      }

      var card2 = buildCard(entry, nums);
      var anchorEl = p ? (lastByP[a.path] || p) : null;
      if (anchorEl && anchorEl.parentNode) {
        anchorEl.parentNode.insertBefore(card2, anchorEl.nextSibling);
        lastByP[a.path] = card2;
      } else {
        ensureFallback().appendChild(card2);
      }
    });

    if (ranges.length && window.CSS && CSS.highlights && window.Highlight) {
      try {
        var hl = new window.Highlight();
        ranges.forEach(function (r) { hl.add(r); });
        CSS.highlights.set('note-hl', hl);
      } catch (e) {}
    }
  }

  function eqPos(model, eq) {
    for (var i = 0; i < model.chars.length; i++) {
      if (eq.contains(model.chars[i].node)) return i;
    }
    return Infinity;
  }

  function load() {
    if (!window.NoteStore) { showError('笔记数据层未加载：notes/store.js 缺失'); return; }
    window.NoteStore.base = base;
    window.NoteStore.lesson(vol, lesson)
      .then(function (entries) {
        if (!entries.length) return;
        renderEntries(entries);
      })
      .catch(function (err) {
        showError('笔记加载失败：' + (err && err.message ? err.message : err));
      });
  }

  function boot() {
    setupSelection();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
    else load();
  }

  if (window.NoteStore) boot();
  else {
    var st = document.createElement('script');
    st.src = base + 'store.js';
    st.onload = boot;
    st.onerror = function () { showError('笔记数据层加载失败：notes/store.js'); };
    document.head.appendChild(st);
  }
})();
