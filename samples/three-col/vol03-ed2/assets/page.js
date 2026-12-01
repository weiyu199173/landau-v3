/* 渐进增强：只做滚动高亮，不参与正文渲染。关闭 JS 后页面仍完整可读。 */
(function () {
  var dataNode = document.getElementById('page-anchors');
  var PAGE_ANCHORS = [];
  try {
    PAGE_ANCHORS = dataNode ? JSON.parse(dataNode.textContent || '[]') : [];
  } catch (e) {
    PAGE_ANCHORS = [];
  }
  window.PAGE_ANCHORS = PAGE_ANCHORS;

  var marks = Array.prototype.slice.call(document.querySelectorAll('.mk[data-anchor]'));
  var railItems = Array.prototype.slice.call(document.querySelectorAll('.rail-item[data-rail-anchor]'));
  var railMap = {};
  railItems.forEach(function (el) { railMap[el.getAttribute('data-rail-anchor')] = el; });

  function activate(anchor) {
    railItems.forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-rail-anchor') === anchor);
    });
    marks.forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-anchor') === anchor);
    });
  }

  if ('IntersectionObserver' in window && marks.length) {
    var io = new IntersectionObserver(function (entries) {
      var visible = entries.filter(function (e) { return e.isIntersecting; })
        .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
      if (visible.length) activate(visible[0].target.getAttribute('data-anchor'));
    }, { rootMargin: '-18% 0px -66% 0px', threshold: [0, 1] });
    marks.forEach(function (el) { io.observe(el); });
  }

  railItems.forEach(function (el) {
    el.addEventListener('click', function () {
      activate(el.getAttribute('data-rail-anchor'));
    });
  });
})();
