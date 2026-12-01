/* theme.js · 对照页的 A/B/夜读 切换（不持久化，避免与正文页互相干扰） */
(function () {
  'use strict';
  var root = document.documentElement;
  var palBtns = Array.prototype.slice.call(document.querySelectorAll('[data-pal]'));
  var nightBtn = document.querySelector('[data-night]');

  function setPalette(p) {
    root.setAttribute('data-palette', p);
    palBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-pal') === p ? 'true' : 'false');
    });
    window.dispatchEvent(new CustomEvent('ld-themechange', { detail: { palette: p } }));
  }

  palBtns.forEach(function (b) {
    b.addEventListener('click', function () { setPalette(b.getAttribute('data-pal')); });
  });

  if (nightBtn) {
    nightBtn.addEventListener('click', function () {
      var night = root.getAttribute('data-mode') === 'night';
      if (night) root.removeAttribute('data-mode');
      else root.setAttribute('data-mode', 'night');
      nightBtn.setAttribute('aria-pressed', night ? 'false' : 'true');
      nightBtn.textContent = night ? '夜读' : '日读';
      window.dispatchEvent(new CustomEvent('ld-themechange', {
        detail: { mode: night ? 'light' : 'night' }
      }));
    });
  }

  /* 便于分享与截图：?night=1 */
  var q = location.search;
  if (q.indexOf('night=1') >= 0) {
    root.setAttribute('data-mode', 'night');
    if (nightBtn) { nightBtn.setAttribute('aria-pressed', 'true'); nightBtn.textContent = '日读'; }
    window.dispatchEvent(new CustomEvent('ld-themechange', { detail: { mode: 'night' } }));
  }
})();
