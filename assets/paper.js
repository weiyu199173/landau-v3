/* paper.js · 主题状态与夜读开关（不改 KaTeX） */
(function () {
  'use strict';
  var root = document.documentElement;
  var SELF = (document.currentScript && document.currentScript.src) || '';
  /* 站点根：统一去掉卷目录与 assets/paper.js，避免生成 /volN/search.html 这类死链 */
  var SITE = (function () {
    try {
      var u = new URL(SELF, location.href);
      /* 去掉末尾 assets/paper.js 得到站点根；若上上位是卷目录（volN/、sample/）再退一层。
         这样 GitHub Pages 子路径（/landau-v3/…）与本地根路径都能得到正确根，
         不会生成 /search.html 这类越级死链。 */
      u.pathname = u.pathname.replace(/assets\/paper\.js$/, '');
      var segs = u.pathname.split('/');
      if (/^(?:vol\d+|sample)$/i.test(segs[segs.length - 2] || '')) segs.splice(segs.length - 2, 1);
      u.pathname = segs.join('/');
      u.search = ''; u.hash = '';
      return u.href;
    } catch (e) {
      return SELF.replace(/assets\/paper\.js(?:\?.*)?$/, '');
    }
  })();
  var KEY_MODE = 'ld-mode';
  var KEY_PAL = 'ld-palette';

  function read(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  /* 尽早应用，避免夜读状态闪烁；doctype 已解析时直接生效 */
  if (!root.getAttribute('data-palette')) {
    var p = read(KEY_PAL);
    if (p === 'a' || p === 'b') root.setAttribute('data-palette', p);
  }
  if (read(KEY_MODE) === 'night') root.setAttribute('data-mode', 'night');

  function label() {
    var night = root.getAttribute('data-mode') === 'night';
    return night ? '日读' : '夜读';
  }

  function sync(btn) {
    var night = root.getAttribute('data-mode') === 'night';
    btn.textContent = label();
    btn.setAttribute('aria-pressed', night ? 'true' : 'false');
    btn.setAttribute('aria-label', night ? '切换到浅色纸感模式' : '切换到夜读模式');
  }

  function mount() {
    var bar = document.querySelector('.topbar');
    if (!bar) return;

    /* 全局入口：搜索 / 符号（由脚本注入，不改 178 页顶栏标记） */
    var nav = bar.querySelector('.topnav');
    if (nav && SITE && !nav.querySelector('[data-global-nav]')) {
      [['search.html', '搜索'], ['symbols.html', '符号']].forEach(function (it) {
        var a = document.createElement('a');
        a.href = SITE + it[0];
        a.textContent = it[1];
        a.setAttribute('data-global-nav', '');
        nav.appendChild(a);
      });
    }

    if (bar.querySelector('.theme-toggle')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool theme-toggle';
    sync(btn);
    btn.addEventListener('click', function () {
      var night = root.getAttribute('data-mode') === 'night';
      if (night) root.removeAttribute('data-mode');
      else root.setAttribute('data-mode', 'night');
      write(KEY_MODE, night ? 'light' : 'night');
      sync(btn);
      window.dispatchEvent(new CustomEvent('ld-themechange', {
        detail: { mode: night ? 'light' : 'night', palette: root.getAttribute('data-palette') || 'a' }
      }));
    });
    bar.appendChild(btn);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.LabTheme = {
    setMode: function (m) {
      if (m === 'night') root.setAttribute('data-mode', 'night');
      else root.removeAttribute('data-mode');
      write(KEY_MODE, m === 'night' ? 'night' : 'light');
      var btn = document.querySelector('.theme-toggle');
      if (btn) sync(btn);
    },
    setPalette: function (p) {
      if (p !== 'a' && p !== 'b') return;
      root.setAttribute('data-palette', p);
      write(KEY_PAL, p);
    }
  };
})();
