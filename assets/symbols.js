/* symbols.js · 符号对照表与“点符号弹定义”的唯一数据源 */
(function () {
  'use strict';

  var DATA = window.SYMBOLS_DATA || [];

  var VOL_NAME = {
    1: '第 1 卷', 2: '第 2 卷', 3: '第 3 卷', 4: '第 4 卷',
    5: '第 5 卷', 6: '第 6 卷', 7: '第 7 卷', 8: '第 8 卷'
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function buildTable(vol, query) {
    var q = (query || '').trim().toLowerCase();
    var rows = DATA.filter(function (d) {
      if (vol && d.vol !== vol) return false;
      if (!q) return true;
      return (d.disp + ' ' + d.read + ' ' + d.meaning + ' ' + d.first).toLowerCase().indexOf(q) >= 0;
    });
    var t = document.createElement('table');
    t.className = 'symbol-table';
    t.innerHTML = '<thead><tr><th>符号</th><th>读法</th><th>手写要点</th><th>在本卷的含义</th><th>首次出现</th></tr></thead>';
    var tb = document.createElement('tbody');
    if (!rows.length) {
      var tr0 = document.createElement('tr');
      tr0.innerHTML = '<td colspan="5" class="sym-empty">没有匹配的符号</td>';
      tb.appendChild(tr0);
    }
    rows.forEach(function (d) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td class="sym-cell"><span class="sym-glyph">' + d.disp + '</span></td>' +
        '<td>' + esc(d.read) + '</td>' +
        '<td>' + esc(d.hand) + '</td>' +
        '<td>' + esc(d.meaning) + '</td>' +
        '<td class="sym-first">' + esc(d.first) + '</td>';
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    return t;
  }

  function volumeOfPage() {
    var m = location.pathname.match(/\/sample\/index\.html$/);
    if (m) return 1;
    m = location.pathname.match(/\/vol(\d)\/index\.html$/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function injectVolumeTable() {
    var vol = volumeOfPage();
    if (!vol) return;
    var main = document.querySelector('main');
    if (!main || document.getElementById('symbols')) return;

    var sec = document.createElement('section');
    sec.id = 'symbols';
    sec.className = 'symbols-block';

    var head = document.createElement('div');
    head.className = 'symbols-head';
    head.innerHTML = '<h2>本卷符号对照</h2><a href="../symbols.html">全站符号汇总 →</a>';
    sec.appendChild(head);

    var note = document.createElement('p');
    note.className = 'symbols-note';
    note.textContent = '符号、读法、手写要点与在本卷的含义放在一处。正文里带下划虚线的符号可以直接点开同一张卡片。';
    sec.appendChild(note);

    sec.appendChild(buildTable(vol));

    var anchor = main.querySelector('.section-title') || main.querySelector('.toc');
    if (anchor) main.insertBefore(sec, anchor);
    else main.appendChild(sec);
  }

  /* ---------- 点符号弹卡片 ---------- */
  var card = null;
  function closeCard() {
    if (card) { card.remove(); card = null; }
  }
  function findEntry(key, vol) {
    var pool = DATA.filter(function (d) { return d.key === key; });
    if (!pool.length) return null;
    if (vol) {
      for (var i = 0; i < pool.length; i++) if (pool[i].vol === vol) return pool[i];
    }
    return pool[0];
  }
  function openCard(el, entry) {
    closeCard();
    card = document.createElement('div');
    card.className = 'sym-card';
    card.setAttribute('role', 'dialog');
    card.innerHTML = '<button type="button" class="sym-close" aria-label="关闭">×</button>' +
      '<div class="sym-card-glyph">' + entry.disp + '</div>' +
      '<dl>' +
      '<dt>读法</dt><dd>' + esc(entry.read) + '</dd>' +
      '<dt>手写要点</dt><dd>' + esc(entry.hand) + '</dd>' +
      '<dt>含义</dt><dd>' + esc(entry.meaning) + '</dd>' +
      '<dt>首次出现</dt><dd>' + VOL_NAME[entry.vol] + ' · ' + esc(entry.first) + '</dd>' +
      '</dl>';
    document.body.appendChild(card);
    var r = el.getBoundingClientRect();
    var top = window.scrollY + r.bottom + 8;
    var left = window.scrollX + Math.min(r.left, window.innerWidth - 300);
    card.style.top = top + 'px';
    card.style.left = Math.max(12, left) + 'px';
    card.querySelector('.sym-close').addEventListener('click', closeCard);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-sym]');
    if (t) {
      var entry = findEntry(t.getAttribute('data-sym'), parseInt(t.getAttribute('data-vol') || '0', 10));
      if (entry) { e.preventDefault(); openCard(t, entry); }
      return;
    }
    if (card && !e.target.closest('.sym-card')) closeCard();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCard(); });

  window.SymbolData = {
    all: DATA,
    hash: window.SYMBOLS_HASH || '',
    table: buildTable,
    renderAll: function (container, query) {
      container.innerHTML = '';
      var vols = [1, 2, 3, 4, 5, 6, 7, 8];
      vols.forEach(function (v) {
        var t = buildTable(v, query);
        if (!t.querySelector('tbody tr')) return;
        var h = document.createElement('h2');
        h.className = 'sym-vol-title';
        h.textContent = VOL_NAME[v];
        container.appendChild(h);
        container.appendChild(t);
      });
    },
    open: function (key, el) {
      var entry = findEntry(key);
      if (entry && el) openCard(el, entry);
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectVolumeTable);
  else injectVolumeTable();
})();
