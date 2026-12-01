/* store.js · 笔记数据层 v3
   种子用 <script> 装载（file:// 可用），本地改动进 IndexedDB，失败退 localStorage。
   所有页面共用的导出／导入／统计也在这里。 */
(function () {
  'use strict';

  var DB_NAME = 'landau-notes-v3', STORE = 'entries', LS_KEY = 'landau-notes-v3';
  var base = '../notes/';
  var dbPromise = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error('无法加载 ' + src)); };
      document.head.appendChild(s);
    });
  }

  function seed(vol) {
    var key = '__LANDAU_NOTES_V' + vol;
    if (window[key]) return Promise.resolve(window[key]);
    return loadScript(base + 'data/vol' + vol + '.js').then(function () {
      return window[key] || { volume: vol, entries: [] };
    });
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('浏览器不支持 IndexedDB'));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB 打开失败')); };
    });
    return dbPromise;
  }

  function lsAll() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; }
  }
  function lsPut(entry) {
    var m = lsAll();
    m[entry.id] = entry;
    localStorage.setItem(LS_KEY, JSON.stringify(m));
  }

  function local() {
    return openDB().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(STORE, 'readonly');
        var req = tx.objectStore(STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      return Object.keys(lsAll()).map(function (k) { return lsAll()[k]; });
    });
  }

  function put(entry) {
    entry.schema = 3;
    entry.updated = entry.updated || new Date().toISOString();
    return openDB().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(entry);
        tx.oncomplete = function () { resolve(entry); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function (err) {
      lsPut(entry);
      if (window.console) console.warn('IndexedDB 写入失败，已退回 localStorage：' + err.message);
      return entry;
    });
  }

  function byId(list) {
    var m = {};
    (list || []).forEach(function (e) { if (e && e.id) m[e.id] = e; });
    return m;
  }

  function lesson(vol, lessonId) {
    return Promise.all([seed(vol), local()]).then(function (pair) {
      var map = byId(pair[0].entries);
      var loc = byId(pair[1]);
      Object.keys(loc).forEach(function (k) { map[k] = loc[k]; });
      return Object.keys(map).map(function (k) { return map[k]; })
        .filter(function (e) { return e.lesson === lessonId; });
    });
  }

  function allEffective() {
    var vols = [1, 2, 3, 4, 5, 6, 7, 8];
    return Promise.all([Promise.all(vols.map(seed)), local()]).then(function (pair) {
      var map = {};
      pair[0].forEach(function (d) { (d.entries || []).forEach(function (e) { map[e.id] = e; }); });
      pair[1].forEach(function (e) { map[e.id] = e; });
      return Object.keys(map).map(function (k) { return map[k]; });
    });
  }

  function exportJSON() {
    return allEffective().then(function (entries) {
      return { version: 3, exportedAt: new Date().toISOString(), entries: entries };
    });
  }

  function importJSON(obj) {
    if (!obj || obj.version !== 3 || !Array.isArray(obj.entries)) {
      return Promise.reject(new Error('不是 v3 笔记文件'));
    }
    var ok = 0, skipped = 0;
    return obj.entries.reduce(function (p, e) {
      return p.then(function () {
        if (!e || !e.id || !e.lesson || !e.anchor) { skipped++; return; }
        if (!e.body) e.body = { understanding: e.note || '', check: '' };
        return put(e).then(function () { ok++; });
      });
    }, Promise.resolve()).then(function () {
      return { imported: ok, skipped: skipped };
    });
  }

  function clear() {
    return openDB().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      localStorage.removeItem(LS_KEY);
      return true;
    });
  }

  window.NoteStore = {
    get base() { return base; },
    set base(v) { base = v; },
    seed: seed,
    local: local,
    put: put,
    lesson: lesson,
    all: allEffective,
    exportJSON: exportJSON,
    importJSON: importJSON,
    clear: clear
  };
})();
