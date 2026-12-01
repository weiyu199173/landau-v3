/* widgets.js · 可复用演示组件（双摆 / 闵可夫斯基光锥）
   依赖 core.js 暴露的 window.Lab；不引入第三方库，不触碰 KaTeX。 */
(function () {
  'use strict';
  if (!window.Lab) return;

  var el = Lab.el, clear = Lab.clear, clamp = Lab.clamp, num = Lab.num;
  var G = 9.81;

  function box(parent, cls) {
    var d = document.createElement('div');
    d.className = cls;
    parent.appendChild(d);
    return d;
  }
  function text(parent, x, y, str, cls, anchor) {
    var t = el('text', { x: x, y: y, class: cls || 'mathlabel', 'text-anchor': anchor || 'start' }, parent);
    t.textContent = str;
    return t;
  }
  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ==========================================================================
     双摆
     ========================================================================== */
  function doublePendulum(mount, opt) {
    var o = Object.assign({
      l1: 0.5, l2: 0.5, m1: 1, m2: 1,
      theta1: 18, theta2: -12,
      height: 320, trail: true, autoplay: false
    }, opt || {});
    var H = o.height;
    var PIVY = 40;

    mount.classList.add('widget');
    mount.innerHTML = '';

    var stage = box(mount, 'widget-stage');
    var svg = el('svg', {
      viewBox: '0 0 720 ' + H, role: 'img',
      'aria-label': '双摆实时演示：上杆与下杆的角度、末端轨迹和两个角随时间的曲线'
    }, stage);

    var ctrls = box(mount, 'widget-controls');
    var read = box(mount, 'widget-read');

    /* 模态按钮 */
    var seg = document.createElement('div');
    seg.className = 'wseg';
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', '选择初始模态');
    var modes = [['slow', '慢模'], ['fast', '快模'], ['free', '自由']];
    var modeBtns = {};
    modes.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = m[1];
      b.setAttribute('aria-pressed', m[0] === 'free' ? 'true' : 'false');
      b.addEventListener('click', function () { setMode(m[0]); });
      seg.appendChild(b);
      modeBtns[m[0]] = b;
    });
    ctrls.appendChild(seg);

    /* 运行 / 归零 */
    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'wbtn';
    playBtn.textContent = '开始';
    ctrls.appendChild(playBtn);
    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'wbtn';
    resetBtn.textContent = '归零';
    ctrls.appendChild(resetBtn);

    /* 两个角度滑块 */
    function slider(id, label, val, cb) {
      var w = document.createElement('div');
      w.className = 'ctrl';
      var l = document.createElement('label');
      l.setAttribute('for', id);
      l.innerHTML = label + ' <output id="o-' + id + '">' + num(val, 0) + '</output> °';
      var inp = document.createElement('input');
      inp.type = 'range';
      inp.id = id;
      inp.min = '-80'; inp.max = '80'; inp.step = '0.01';
      inp.value = val;
      inp.dataset.dp = '0';
      inp.addEventListener('input', function () {
        document.getElementById('o-' + id).textContent = num(parseFloat(inp.value), 2);
        cb(parseFloat(inp.value));
      });
      w.appendChild(l); w.appendChild(inp);
      ctrls.appendChild(w);
      return inp;
    }

    var s1 = slider('s-dp-t1', '上杆角 θ1', o.theta1, function (v) { st[0] = v * Math.PI / 180; st[1] = 0; st[3] = 0; rezero(); draw(); });
    var s2 = slider('s-dp-t2', '下杆角 θ2', o.theta2, function (v) { st[2] = v * Math.PI / 180; st[3] = 0; rezero(); draw(); });

    /* 状态 */
    var st = [o.theta1 * Math.PI / 180, 0, o.theta2 * Math.PI / 180, 0];
    var t = 0, running = false, raf = 0, last = 0, acc = 0, E0 = 0, mode = 'free';
    var hist = [], posHist = [];

    /* 绘图分组 */
    var gCone = el('g', {}, svg);
    var gTrail = el('g', {}, svg);
    var gRod = el('g', {}, svg);
    var gPlot = el('g', {}, svg);
    var gText = el('g', {}, svg);

    function energy(s) {
      var th1 = s[0], w1 = s[1], th2 = s[2], w2 = s[3];
      var T = 0.5 * o.m1 * o.l1 * o.l1 * w1 * w1 +
        0.5 * o.m2 * (o.l1 * o.l1 * w1 * w1 + o.l2 * o.l2 * w2 * w2 +
          2 * o.l1 * o.l2 * w1 * w2 * Math.cos(th1 - th2));
      var V = -(o.m1 + o.m2) * G * o.l1 * Math.cos(th1) - o.m2 * G * o.l2 * Math.cos(th2);
      return T + V;
    }

    function deriv(s) {
      var th1 = s[0], w1 = s[1], th2 = s[2], w2 = s[3];
      var d = th1 - th2, sd = Math.sin(d), cd = Math.cos(d);
      var den1 = o.l1 * (2 * o.m1 + o.m2 - o.m2 * Math.cos(2 * d));
      var a1 = (-G * (2 * o.m1 + o.m2) * Math.sin(th1)
        - o.m2 * G * Math.sin(th1 - 2 * th2)
        - 2 * sd * o.m2 * (w2 * w2 * o.l2 + w1 * w1 * o.l1 * cd)) / den1;
      var den2 = o.l2 * (2 * o.m1 + o.m2 - o.m2 * Math.cos(2 * d));
      var a2 = (2 * sd * (w1 * w1 * o.l1 * (o.m1 + o.m2)
        + G * (o.m1 + o.m2) * Math.cos(th1)
        + w2 * w2 * o.l2 * o.m2 * cd)) / den2;
      return [w1, a1, w2, a2];
    }

    function rk4(s, h) {
      var k1 = deriv(s);
      var s2 = [s[0] + k1[0] * h / 2, s[1] + k1[1] * h / 2, s[2] + k1[2] * h / 2, s[3] + k1[3] * h / 2];
      var k2 = deriv(s2);
      var s3 = [s[0] + k2[0] * h / 2, s[1] + k2[1] * h / 2, s[2] + k2[2] * h / 2, s[3] + k2[3] * h / 2];
      var k3 = deriv(s3);
      var s4 = [s[0] + k3[0] * h, s[1] + k3[1] * h, s[2] + k3[2] * h, s[3] + k3[3] * h];
      var k4 = deriv(s4);
      var out = [];
      for (var i = 0; i < 4; i++) {
        out[i] = s[i] + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6;
      }
      return out;
    }

    function advance(h) {
      st = rk4(st, h);
      t += h;
      var x1 = o.l1 * Math.sin(st[0]), y1 = o.l1 * Math.cos(st[0]);
      var x2 = x1 + o.l2 * Math.sin(st[2]), y2 = y1 + o.l2 * Math.cos(st[2]);
      posHist.push([x2, -y2]);
      if (posHist.length > 220) posHist.shift();
      hist.push([t, st[0], st[2]]);
      while (hist.length && t - hist[0][0] > 8) hist.shift();
    }

    function draw() {
      var narrow = (mount.clientWidth || 720) < 520;
      var VW = narrow ? 340 : 720;
      var PIVX = narrow ? 170 : 236;
      var SCALE = narrow ? 170 : 190;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + H);

      var accent = cssVar('--accent', '#1d5f63');
      var warm = cssVar('--warm', '#a07a37');
      var ink = cssVar('--ink', '#1a1916');
      var rule = cssVar('--rule', '#d9d0bd');
      var page = cssVar('--page', '#fffdf8');
      var muted = cssVar('--muted', '#756e60');

      clear(gCone); clear(gTrail); clear(gRod); clear(gPlot); clear(gText);

      /* 左侧：双摆 */
      var x1 = PIVX + SCALE * o.l1 * Math.sin(st[0]);
      var y1 = PIVY + SCALE * o.l1 * Math.cos(st[0]);
      var x2 = x1 + SCALE * o.l2 * Math.sin(st[2]);
      var y2 = y1 + SCALE * o.l2 * Math.cos(st[2]);

      el('line', { x1: PIVX - 116, y1: PIVY, x2: PIVX + 116, y2: PIVY, stroke: rule, 'stroke-width': 1, 'stroke-dasharray': '3 4' }, gCone);
      text(gText, PIVX, PIVY - 12, '悬点', 'mathlabel', 'middle').setAttribute('fill', muted);

      if (o.trail && posHist.length > 2) {
        var d = '';
        for (var i = 0; i < posHist.length; i++) {
          d += (i ? 'L' : 'M') + (PIVX + SCALE * posHist[i][0]).toFixed(1) + ' ' + (PIVY - SCALE * posHist[i][1]).toFixed(1);
        }
        el('path', { d: d, fill: 'none', stroke: warm, 'stroke-width': 1.2, opacity: .55 }, gTrail);
      }

      el('line', { x1: PIVX, y1: PIVY, x2: x1, y2: y1, stroke: ink, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, gRod);
      el('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: ink, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, gRod);
      el('circle', { cx: PIVX, cy: PIVY, r: 3.5, fill: ink }, gRod);
      el('circle', { cx: x1, cy: y1, r: 9, fill: page, stroke: accent, 'stroke-width': 2 }, gRod);
      el('circle', { cx: x2, cy: y2, r: 11, fill: accent }, gRod);

      text(gText, narrow ? 14 : 60, H - 14, '上杆 θ1 = ' + num(st[0] * 180 / Math.PI, 1) + '°', 'mathlabel', 'start').setAttribute('fill', muted);

      /* 右侧：角–时间曲线（窄屏隐藏，把空间让给摆本身） */
      if (!narrow) {
        var PX = 512, PY = 42, PW = 176, PH = H - 96;
      el('rect', { x: PX, y: PY, width: PW, height: PH, fill: 'none', stroke: rule }, gPlot);
      el('line', { x1: PX, y1: PY + PH / 2, x2: PX + PW, y2: PY + PH / 2, stroke: rule, 'stroke-dasharray': '2 4' }, gPlot);
      text(gPlot, PX, PY - 8, 'θ1 / θ2 随时间', 'mathlabel', 'start').setAttribute('fill', muted);

      function curve(idx, color) {
        if (hist.length < 2) return;
        var t0 = hist[0][0], t1 = hist[hist.length - 1][0];
        var span = Math.max(8, t1 - t0);
        var d = '';
        for (var k = 0; k < hist.length; k++) {
          var xx = PX + PW * (hist[k][0] - (t1 - span)) / span;
          var yy = PY + PH / 2 - (hist[k][idx] * 180 / Math.PI) / 90 * (PH / 2);
          d += (k ? 'L' : 'M') + xx.toFixed(1) + ' ' + yy.toFixed(1);
        }
        el('path', { d: d, fill: 'none', stroke: color, 'stroke-width': 1.6 }, gPlot);
      }
      curve(1, accent);
      curve(2, warm);
      if (hist.length < 2) {
        text(gPlot, PX + PW / 2, PY + PH / 2 - 14, '点「开始」后记录曲线', 'mathlabel', 'middle')
          .setAttribute('fill', muted);
      }
      }

      /* 读数 */
      var E = energy(st);
      var drift = E0 ? Math.abs((E - E0) / E0) * 100 : 0;
      read.innerHTML = '<span>t <b>' + num(t, 2) + '</b> s</span>' +
        '<span>θ1 <b>' + num(st[0] * 180 / Math.PI, 1) + '</b> °</span>' +
        '<span>θ2 <b>' + num(st[2] * 180 / Math.PI, 1) + '</b> °</span>' +
        '<span>E <b>' + num(E, 3) + '</b> J</span>' +
        '<span>能量漂移 <b>' + num(drift, 3) + '</b> %</span>';
    }

    function frame(ts) {
      if (!running) return;
      if (!last) last = ts;
      acc += Math.min((ts - last) / 1000, 0.05);
      last = ts;
      var h = 1 / 240, n = 0;
      while (acc >= h && n < 4) { advance(h); acc -= h; n++; }
      if (n) draw();
      raf = requestAnimationFrame(frame);
    }

    function play() {
      if (running) return;
      running = true;
      last = 0;
      playBtn.textContent = '暂停';
      raf = requestAnimationFrame(frame);
    }
    function pause() {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      playBtn.textContent = '继续';
    }
    /* 任何改变初始角的操作：清空时间/曲线/轨迹，并重算 E0，避免能量漂移从旧状态接上 */
    function rezero() {
      t = 0; acc = 0; hist = []; posHist = [];
      E0 = energy(st);
    }

    function reset() {
      pause();
      rezero();
      st = [parseFloat(s1.value) * Math.PI / 180, 0, parseFloat(s2.value) * Math.PI / 180, 0];
      E0 = energy(st);
      playBtn.textContent = '开始';
      draw();
    }

    /* 线性化后的简正模：对任意 m1,m2,l1,l2 解 2×2 广义本征问题，
       返回 θ2/θ1 的振幅比。等质量等杆长时慢模为 +√2、快模为 −√2。 */
    function normalRatio(which) {
      var M11 = (o.m1 + o.m2) * o.l1 * o.l1;
      var M12 = o.m2 * o.l1 * o.l2;
      var M22 = o.m2 * o.l2 * o.l2;
      var det = M11 * M22 - M12 * M12;
      var K1 = (o.m1 + o.m2) * G * o.l1;
      var K2 = o.m2 * G * o.l2;
      var a11 = M22 * K1 / det, a12 = -M12 * K2 / det;
      var a21 = -M12 * K1 / det, a22 = M11 * K2 / det;
      var tr = a11 + a22, dd = a11 * a22 - a12 * a21;
      var disc = Math.sqrt(Math.max(tr * tr / 4 - dd, 0));
      var lam = which === 'slow' ? tr / 2 - disc : tr / 2 + disc;
      var ratio;
      if (Math.abs(a12) > 1e-9) ratio = (lam - a11) / a12;
      else ratio = (lam - a22) / a21;
      if (!isFinite(ratio)) ratio = which === 'slow' ? Math.SQRT2 : -Math.SQRT2;
      return ratio;
    }

    function setMode(m) {
      mode = m;
      Object.keys(modeBtns).forEach(function (k) {
        modeBtns[k].setAttribute('aria-pressed', k === m ? 'true' : 'false');
      });
      if (m === 'free') return;
      var a = 8;
      var b = a * normalRatio(m);
      if (Math.abs(b) > 80) { b = (b > 0 ? 80 : -80); a = b / normalRatio(m); }
      s1.value = a; s2.value = b;
      document.getElementById('o-s-dp-t1').textContent = num(a, 2);
      document.getElementById('o-s-dp-t2').textContent = num(b, 2);
      st = [a * Math.PI / 180, 0, b * Math.PI / 180, 0];
      reset();
      play();
    }

    playBtn.addEventListener('click', function () { running ? pause() : play(); });
    resetBtn.addEventListener('click', function () { reset(); });

    reset();
    if (o.autoplay && !reduceMotion()) play();

    /* 离屏暂停 */
    var io = null;
    if (window.IntersectionObserver) {
      io = new IntersectionObserver(function (ents) {
        ents.forEach(function (e) { if (!e.isIntersecting && running) pause(); });
      }, { threshold: 0.05 });
      io.observe(mount);
    }

    /* 主题切换与尺寸变化后重绘 */
    window.addEventListener('ld-themechange', draw);
    var rT;
    function onResize() { clearTimeout(rT); rT = setTimeout(draw, 150); }
    window.addEventListener('resize', onResize);

    return {
      play: play, pause: pause, reset: reset, setMode: setMode,
      destroy: function () {
        pause();
        if (io) io.disconnect();
        window.removeEventListener('ld-themechange', draw);
        window.removeEventListener('resize', onResize);
        clearTimeout(rT);
      }
    };
  }

  /* ==========================================================================
     闵可夫斯基光锥
     ========================================================================== */
  function lightCone(mount, opt) {
    var o = Object.assign({
      height: 320, range: 3, event: [0.8, 0.4],
      showGrid: true, showLabels: true, compact: false
    }, opt || {});
    var H = o.height;
    var VW, CX, CY, SCALE;

    mount.classList.add('widget');
    if (o.compact) mount.classList.add('widget--compact');
    mount.innerHTML = '';
    var stage = box(mount, 'widget-stage');
    var svg = el('svg', {
      role: 'img', tabindex: '0',
      'aria-label': '闵可夫斯基时空图：横轴 x，纵轴 ct，拖动态事件点可以读出时空间隔与因果类型'
    }, stage);
    /* viewBox 由下方 draw() 按实际宽度计算后写入 */
    var read = box(mount, 'widget-read');

    var ev = { x: o.event[0], t: o.event[1] };
    var gGrid = el('g', {}, svg);
    var gCone = el('g', {}, svg);
    var gEv = el('g', {}, svg);
    var gLbl = el('g', {}, svg);

    function toX(x) { return CX + x * SCALE; }
    function toY(t) { return CY - t * SCALE; }
    function fromX(px) { return (px - CX) / SCALE; }
    function fromY(py) { return (CY - py) / SCALE; }

    function draw() {
      var narrow = (mount.clientWidth || 720) < 520;
      VW = narrow ? 340 : (o.compact ? 340 : 720);
      CX = narrow ? VW / 2 : (o.compact ? VW / 2 : 252);
      CY = Math.round(H / 2) + (o.compact ? 0 : 6);
      SCALE = (narrow || o.compact)
        ? (H / 2 - 22) / o.range
        : (Math.min(H, 560) / 2 - 26) / o.range;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + H);

      var accent = cssVar('--accent', '#1d5f63');
      var accentSoft = cssVar('--accent-soft', '#deeae8');
      var warm = cssVar('--warm', '#a07a37');
      var rule = cssVar('--rule', '#d9d0bd');
      var ink = cssVar('--ink', '#1a1916');
      var muted = cssVar('--muted', '#756e60');
      var page = cssVar('--page', '#fffdf8');
      var red = cssVar('--red', '#a03a2a');

      clear(gGrid); clear(gCone); clear(gEv); clear(gLbl);

      /* 坐标框 */
      el('rect', {
        x: toX(-o.range), y: toY(o.range),
        width: 2 * o.range * SCALE, height: 2 * o.range * SCALE,
        fill: page, stroke: rule
      }, gGrid);

      /* 网格 */
      if (o.showGrid && !o.compact) {
        for (var u = -o.range + 1; u < o.range; u++) {
          el('line', { x1: toX(u), y1: toY(-o.range), x2: toX(u), y2: toY(o.range), stroke: rule, 'stroke-width': .6, opacity: .5 }, gGrid);
          el('line', { x1: toX(-o.range), y1: toY(u), x2: toX(o.range), y2: toY(u), stroke: rule, 'stroke-width': .6, opacity: .5 }, gGrid);
        }
      }

      /* 光锥区域 */
      var R = o.range * SCALE;
      el('polygon', {
        points: (CX) + ',' + CY + ' ' + (CX - R) + ',' + (CY - R) + ' ' + (CX + R) + ',' + (CY - R),
        fill: accentSoft, opacity: .55
      }, gCone);
      el('polygon', {
        points: (CX) + ',' + CY + ' ' + (CX - R) + ',' + (CY + R) + ' ' + (CX + R) + ',' + (CY + R),
        fill: warm, opacity: .07
      }, gCone);

      /* 锥线 */
      el('line', { x1: toX(-o.range), y1: toY(-o.range), x2: toX(o.range), y2: toY(o.range), stroke: accent, 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, gCone);
      el('line', { x1: toX(-o.range), y1: toY(o.range), x2: toX(o.range), y2: toY(-o.range), stroke: accent, 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, gCone);

      /* 轴 */
      el('line', { x1: toX(-o.range), y1: CY, x2: toX(o.range), y2: CY, stroke: ink, 'stroke-width': 1 }, gGrid);
      el('line', { x1: CX, y1: toY(-o.range), x2: CX, y2: toY(o.range), stroke: ink, 'stroke-width': 1 }, gGrid);

      if (o.showLabels && !o.compact && !narrow) {
        text(gLbl, CX + R - 4, CY + 18, 'x', 'mathlabel', 'end').setAttribute('fill', ink);
        text(gLbl, CX + 8, CY - R + 4, 'ct', 'mathlabel', 'start').setAttribute('fill', ink);
        text(gLbl, CX - R + 4, CY - R + 40, '未来光锥', 'mathlabel', 'start').setAttribute('fill', accent);
        text(gLbl, CX + 8, CY + R - 8, '过去光锥', 'mathlabel', 'start').setAttribute('fill', muted);

        /* 右侧图例，填掉方图两侧的空白 */
        var lx = CX + R + 26, ly = CY - 62;
        text(gLbl, lx, ly - 22, '三类间隔', 'mathlabel', 'start').setAttribute('fill', muted);
        var legend = [
          ['类时 · 锥内', '可以有因果联系', accent],
          ['类光 · 锥面', '只有光信号可达', warm],
          ['类空 · 锥外', '不可能有因果联系', muted]
        ];
        legend.forEach(function (it, i) {
          var yy = ly + i * 44;
          el('circle', { cx: lx + 4, cy: yy - 4, r: 4, fill: it[2] }, gLbl);
          text(gLbl, lx + 16, yy, it[0], 'mathlabel', 'start').setAttribute('fill', it[2]);
          text(gLbl, lx + 16, yy + 16, it[1], 'mathlabel', 'start').setAttribute('fill', muted);
        });
      } else {
        text(gLbl, CX + R - 4, CY + 18, 'x', 'mathlabel', 'end').setAttribute('fill', ink);
        text(gLbl, CX + 8, CY - R + 4, 'ct', 'mathlabel', 'start').setAttribute('fill', ink);
      }

      /* 事件点与连线 */
      var s2 = ev.t * ev.t - ev.x * ev.x;
      var kind = s2 > 0.0001 ? 'timelike' : (s2 < -0.0001 ? 'spacelike' : 'lightlike');
      var col = kind === 'spacelike' ? red : accent;

      el('line', { x1: CX, y1: CY, x2: toX(ev.x), y2: toY(ev.t), stroke: col, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, gEv);
      el('line', { x1: toX(ev.x), y1: CY, x2: toX(ev.x), y2: toY(ev.t), stroke: rule, 'stroke-dasharray': '2 3' }, gEv);
      el('line', { x1: CX, y1: toY(ev.t), x2: toX(ev.x), y2: toY(ev.t), stroke: rule, 'stroke-dasharray': '2 3' }, gEv);
      var dot = el('circle', { cx: toX(ev.x), cy: toY(ev.t), r: 8, fill: col, stroke: page, 'stroke-width': 2, class: 'ev-handle', style: 'cursor:grab' }, gEv);
      text(gEv, toX(ev.x) + 13, toY(ev.t) - 10, 'E', 'mathlabel', 'start').setAttribute('fill', col);

      var cls = kind === 'timelike' ? 'pos' : (kind === 'spacelike' ? 'neg' : '');
      var kindTxt = kind === 'timelike' ? '类时（可以有因果联系）' : (kind === 'spacelike' ? '类空（不可能有因果联系）' : '类光（光信号恰好可达）');
      var tau = kind === 'timelike' ? '<span>固有时 τ <b>' + num(Math.sqrt(Math.max(s2, 0)), 3) + '</b></span>' : '';
      read.innerHTML = '<span>x <b>' + num(ev.x, 2) + '</b></span>' +
        '<span>ct <b>' + num(ev.t, 2) + '</b></span>' +
        '<span>s² <b class="' + cls + '">' + num(s2, 3) + '</b></span>' +
        '<span class="' + cls + '">' + kindTxt + '</span>' + tau;
    }

    /* 拖拽：监听器挂在 svg 上（事件委托），draw() 重建圆点不会把监听器丢掉 */
    var dragId = null;
    svg.addEventListener('pointerdown', function (e) {
      if (!e.target || !e.target.classList || !e.target.classList.contains('ev-handle')) return;
      e.preventDefault();
      dragId = e.pointerId;
      try { svg.setPointerCapture(dragId); } catch (err) {}
      svg.style.cursor = 'grabbing';
    });
    svg.addEventListener('pointermove', function (e) {
      if (dragId === null || e.pointerId !== dragId) return;
      setFromPointer(e);
    });
    function endDrag() {
      dragId = null;
      svg.style.cursor = '';
    }
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    function setFromPointer(pe) {
      var pt = svg.createSVGPoint();
      pt.x = pe.clientX; pt.y = pe.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var x = clamp(fromX(p.x), -o.range, o.range);
      var t = clamp(fromY(p.y), -o.range, o.range);
      ev.x = Math.round(x * 10) / 10;
      ev.t = Math.round(t * 10) / 10;
      draw();
    }

    svg.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 0.5 : 0.1, used = true;
      if (e.key === 'ArrowLeft') ev.x = clamp(ev.x - step, -o.range, o.range);
      else if (e.key === 'ArrowRight') ev.x = clamp(ev.x + step, -o.range, o.range);
      else if (e.key === 'ArrowUp') ev.t = clamp(ev.t + step, -o.range, o.range);
      else if (e.key === 'ArrowDown') ev.t = clamp(ev.t - step, -o.range, o.range);
      else used = false;
      if (used) { e.preventDefault(); draw(); }
    });

    draw();
    window.addEventListener('ld-themechange', draw);
    var rT2;
    function onResize() { clearTimeout(rT2); rT2 = setTimeout(draw, 150); }
    window.addEventListener('resize', onResize);

    return {
      setEvent: function (x, t) {
        ev.x = clamp(x, -o.range, o.range);
        ev.t = clamp(t, -o.range, o.range);
        draw();
      },
      destroy: function () {
        window.removeEventListener('ld-themechange', draw);
        window.removeEventListener('resize', onResize);
        clearTimeout(rT2);
      }
    };
  }

  Lab.widgets = { doublePendulum: doublePendulum, lightCone: lightCone };
})();
