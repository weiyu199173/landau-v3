/* 样章公共脚本：KaTeX 渲染、滑块绑定、SVG 小工具、阅读进度 */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (k === 'text') n.textContent = attrs[k];
        else n.setAttribute(k, attrs[k]);
      }
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function fmt(v, d) {
    if (d === undefined) d = 2;
    var s = Number(v).toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s;
  }

  /* 显示用负号：U+2212 */
  function num(v, d) { return fmt(v, d).replace('-', '−'); }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* 当前主题令牌：自绘 SVG 一律从这里取色，夜读切换后重绘即可跟随 */
  function tokens() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fb) { var x = cs.getPropertyValue(name).trim(); return x || fb; }
    return {
      accent: v('--accent', '#1E5B5E'), accent2: v('--accent-2', '#2C7A7D'),
      accentSoft: v('--accent-soft', '#DCE9E7'),
      warm: v('--warm', '#A67C3D'), warmSoft: v('--warm-soft', '#F2E8D2'),
      ink: v('--ink', '#1B1A17'), ink2: v('--ink-2', '#3E3A33'), muted: v('--muted', '#736C5E'),
      rule: v('--rule', '#DCD3C1'), ruleSoft: v('--rule-soft', '#EBE4D6'),
      page: v('--page', '#FFFDF7'), paper: v('--paper', '#F7F2E7'),
      red: v('--red', '#A8432B'), term: v('--term', '#F0EADC')
    };
  }

  function onTheme(cb) { window.addEventListener('ld-themechange', cb); return cb; }

  /* 顶栏高度写回 --topbar-h，390 换行后 scroll-padding 仍准确 */
  function topbarHeight() {
    var bar = document.querySelector('.topbar');
    var h = bar ? Math.round(bar.getBoundingClientRect().height) : 58;
    document.documentElement.style.setProperty('--topbar-h', h + 'px');
    return h;
  }
  topbarHeight();
  window.addEventListener('load', topbarHeight);

  /* 窄屏手绘图：字号低于 11.5 的标签抬到 11.5（图在 720 设计宽下不缩放，实际就是 11.5px） */
  function ensureSvgFont() {
    if (window.innerWidth > 560) return;
    $$('.lab-stage svg text').forEach(function (t) {
      var fs = parseFloat(getComputedStyle(t).fontSize) || 0;
      if (fs < 11.5) t.setAttribute('font-size', '11.5');
    });
  }
  window.addEventListener('load', ensureSvgFont);
  var tbT;
  window.addEventListener('resize', function () {
    clearTimeout(tbT);
    tbT = setTimeout(topbarHeight, 120);
  });

  function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

  var tweens = new WeakMap();
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tween(dur, step, done) {
    if (reduceMotion) { step(1, 1); if (done) done(); return {}; }
    var box = {};
    var t0 = performance.now();
    function tick(t) {
      var p = Math.min(1, (t - t0) / dur);
      step(ease(p), p);
      if (p < 1) box.id = requestAnimationFrame(tick);
      else if (done) done();
    }
    box.id = requestAnimationFrame(tick);
    return box;
  }

  /* 滑块：input#s-x 自动写 output#o-x（若存在），数据属性 dp 控制小数位 */
  function bind(id, cb) {
    var inp = document.getElementById(id);
    if (!inp) return null;
    var out = document.getElementById('o-' + id.replace(/^s-/, ''));
    var dp = inp.dataset.dp ? parseFloat(inp.dataset.dp) : 1;
    function run() {
      var v = parseFloat(inp.value);
      if (out) out.textContent = inp.dataset.raw === '1' ? fmt(v, dp) : num(v, dp);
      cb(v, inp);
    }
    if (inp.__labHandler) inp.removeEventListener('input', inp.__labHandler);
    inp.__labHandler = run;
    inp.addEventListener('input', run);
    run();
    return inp;
  }

  function setVal(id, v) {
    var inp = document.getElementById(id);
    if (!inp) return;
    inp.value = v;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* 通用：把定义域内函数画成折线，自动裁掉 |y| 过大的段 */
  function plot(fn, x0, x1, y0, y1, n) {
    n = n || 400;
    var pts = [], i, x, y;
    for (i = 0; i <= n; i++) {
      x = x0 + (x1 - x0) * i / n;
      y = fn(x);
      if (!isFinite(y) || y < y0 - (y1 - y0) * 2 || y > y1 + (y1 - y0) * 2) { pts.push(null); continue; }
      pts.push([x, y]);
    }
    var d = '', pen = false;
    for (i = 0; i < pts.length; i++) {
      if (!pts[i]) { pen = false; continue; }
      d += (pen ? 'L' : 'M') + pts[i][0].toFixed(2) + ' ' + pts[i][1].toFixed(2);
      pen = true;
    }
    return d;
  }

  function fmtInterval(a, b, leftClosed, rightClosed) {
    return (leftClosed ? '[' : '(') + num(a, 2) + ', ' + num(b, 2) + (rightClosed ? ']' : ')');
  }

  /* 阅读进度 */
  function progress() {
    var bar = $('.readbar i');
    if (!bar) return;
    function upd() {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
    }
    document.addEventListener('scroll', upd, { passive: true });
    upd();
  }

  /* 顶栏当前课高亮 */
  function markNav() {
    var file = location.pathname.split('/').pop() || 'index.html';
    $$('.topnav a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (href.split('/').pop() === file) a.setAttribute('aria-current', 'page');
    });
  }

  function renderMath() {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
      ],
      throwOnError: false,
      strict: false,
      macros: { '\\d': '\\mathrm{d}', '\\e': '\\mathrm{e}' }
    });
  }

  window.Lab = {
    $: $, $$: $$, el: el, clear: clear, fmt: fmt, num: num, clamp: clamp,
    tween: tween, ease: ease, bind: bind, setVal: setVal, plot: plot,
    interval: fmtInterval, tokens: tokens, onTheme: onTheme,
    topbarHeight: topbarHeight, reduceMotion: reduceMotion
  };

  /* 窄屏手绘图可横滚的提示（只在 ≤560px 由 CSS 显示） */
  $$('.lab-stage').forEach(function (st) {
    var next = st.nextElementSibling;
    if (next && next.classList && next.classList.contains('fig-swipe')) return;
    var p = document.createElement('p');
    p.className = 'fig-swipe';
    p.textContent = '← 左右拖动看图 →';
    st.parentNode.insertBefore(p, st.nextSibling);
  });

  markNav();
  progress();
  renderMath();
})();

/* 功能包：主题入口 / 符号 / 笔记统一挂载；缺失能力自动降级，正文 HTML 不改 */
(function () {
  if (window.LandauPack) return;
  var s = document.currentScript;
  if (!s || !s.src) return;
  /* landau-pack.js 固定在站点根的 assets/ 下。core.js 可能位于根 assets/，也可能位于卷目录
     （volN/、sample/）下的 assets/；按路径段判断并退一层，GitHub Pages 子路径与本地根路径都正确。 */
  var u = new URL('landau-pack.js', s.src);
  var segs = u.pathname.split('/');
  if (/^(?:vol\d+|sample)$/i.test(segs[segs.length - 3] || '')) segs.splice(segs.length - 3, 1);
  u.pathname = segs.join('/');
  var t = document.createElement('script');
  t.src = u.href;
  t.async = false;
  document.head.appendChild(t);
})();
