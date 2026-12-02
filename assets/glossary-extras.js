/* glossary-extras.js · 词条面板「拓展」折叠区
   数据源：glossary/extras/volNN.json，按卷按需加载（首次打开该卷词条时请求一次）。
   只往 .gloss-panel-body 末尾追加一个 <details>，不改动面板既有结构与滚动逻辑。 */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) {
    var all = document.getElementsByTagName('script');
    script = all[all.length - 1];
  }
  var BASE = script && script.src
    ? new URL('../glossary/extras/', script.src)
    : new URL('glossary/extras/', document.baseURI);

  var LABELS = [
    ['origin', '从哪来'],
    ['history', '转折点'],
    ['misconception', '常见误解'],
    ['further', '往外走']
  ];

  var cache = {};        // vol -> { byId: {} } | null
  var waiting = {};      // vol -> [callback]
  var currentId = null;

  function volOf(id) {
    var m = /^t-vol(\d+)-/.exec(id || '');
    return m ? parseInt(m[1], 10) : 0;
  }

  function fileName(vol) {
    var n = vol < 10 ? '0' + vol : String(vol);
    return 'vol' + n + '.json';
  }

  function clean(v) {
    return v == null ? '' : String(v).trim();
  }

  function getData(id) {
    var vol = volOf(id);
    if (!vol) return;
    if (cache[vol] !== undefined) {
      if (cache[vol]) render(cache[vol][id]);
      return;
    }
    if (waiting[vol]) {
      waiting[vol].push(function (data) { if (currentId === id) render(data ? data[id] : null); });
      return;
    }
    waiting[vol] = [];
    var url = new URL(fileName(vol), BASE);
    fetch(url.href, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('missing');
        return res.json();
      })
      .then(function (doc) {
        var byId = {};
        var list = doc && doc.entries;
        if (list) {
          for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].id) byId[list[i].id] = list[i];
          }
        }
        cache[vol] = byId;
        var q = waiting[vol] || [];
        delete waiting[vol];
        q.forEach(function (fn) { fn(byId); });
        if (currentId === id) render(byId[id]);
      })
      .catch(function () {
        cache[vol] = null;
        var q = waiting[vol] || [];
        delete waiting[vol];
        q.forEach(function (fn) { fn(null); });
      });
  }

  function panelBody() {
    return document.querySelector('#gloss-panel .gloss-panel-body');
  }

  function removeExtras() {
    var body = panelBody();
    if (!body) return;
    var old = body.querySelector('.gloss-extras');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }

  function render(entry) {
    var body = panelBody();
    if (!body) return;
    removeExtras();
    if (!entry) return;

    var rows = [];
    for (var i = 0; i < LABELS.length; i++) {
      var key = LABELS[i][0];
      var val = clean(entry[key]);
      if (val) rows.push([LABELS[i][1], val]);
    }
    if (!rows.length) return;

    var det = document.createElement('details');
    det.className = 'gloss-extras';

    var sum = document.createElement('summary');
    sum.textContent = '拓展';
    det.appendChild(sum);

    var dl = document.createElement('dl');
    dl.className = 'gloss-extras-list';
    for (var j = 0; j < rows.length; j++) {
      var dt = document.createElement('dt');
      dt.textContent = rows[j][0];
      var dd = document.createElement('dd');
      dd.textContent = rows[j][1];
      dl.appendChild(dt);
      dl.appendChild(dd);
    }
    det.appendChild(dl);

    var srcs = Array.isArray(entry.sources) ? entry.sources.filter(function (s) {
      return clean(s);
    }) : [];
    if (srcs.length) {
      var p = document.createElement('p');
      p.className = 'gloss-extras-src';
      var b = document.createElement('b');
      b.textContent = '出处';
      p.appendChild(b);
      p.appendChild(document.createTextNode(srcs.join('；')));
      det.appendChild(p);
    }

    body.appendChild(det);
  }

  function onOpen(e) {
    var id = e && e.detail ? e.detail.term : null;
    currentId = id || null;
    removeExtras();
    if (!id) return;
    getData(id);
  }

  function init() {
    if (!document.querySelector('.glossary-block')) return;
    window.addEventListener('glossopen', onOpen);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
