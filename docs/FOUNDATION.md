# 基座使用说明

给 8 条并行写作线用。**所有权模型：写作线只交三组文件——本卷 HTML、`notes/volN.json`、`data/symbols/volN.json`；其余共享产物（`data/curriculum.json`、`notes/data/manifest.js`、`data/symbols.json`、`assets/symbols-data.js`、`data/search-index.js`、`notes/data/volN.js`、`data/id-report.json`）只能由基座维护者串行生成。写作线不运行 `tools/` 下的脚本。** 本文里的命令都在仓库根目录 `temp_20261130_03/` 下执行。

活示例页：`foundation.html`（与本站课页同一套骨架、同一套样式）。

---

## 1. 目录约定

| 目录 | 卷 | 谁碰 |
| --- | --- | --- |
| `sample/` | 第 1 卷 | 第 1 条线（只改 HTML） |
| `vol2/` … `vol8/` | 第 2 … 8 卷 | 对应那一条线（只改 HTML） |
| `assets/` | 共享样式与脚本 | 只由基座维护者改 |
| `notes/volN.json` | 本卷笔记种子 | 对应写作线可改自己的那一份 |
| `notes/data/`、`notes/manifest.json`、`notes/notes.js`、`notes/store.js` | 笔记运行层与生成物 | 只由基座维护者改 |
| `data/symbols/volN.json` | 本卷符号片段 | 对应写作线可改自己的那一份 |
| `data/` 其余（`curriculum.json`、`symbols.json`、`search-index.js`、`id-report.json`） | 生成物 | 只由基座维护者串行重生成 |
| `docs/`、`foundation.html`、`index.html`、`spec.html` | 基座文档与入口 | 只由基座维护者改 |

每卷目录里有自己的 `assets/` 副本（`katex.css`、`katex.min.js`、`auto-render.min.js`、`base.css`、`core.js`）。**只读**：不要手改，也不要直接编辑副本；改共享文件走 §10。

### 1.1 编号契约（唯一口径）

| 对象 | 格式 | 权威来源 |
|---|---|---|
| 卷号 | `sample=1`，`volN=N` | 目录名 |
| 课号 | `L{卷号-1}-{两位课次}`，如第 7 卷第 2 课是 `L6-02` | 文件名 + 卷目录 |
| 章号 | 卷内 1 起 | 该卷 `index.html` 的「第 N 章」块 |
| 节 id | `s-{课号}-{两位节序}` | 课页 `h2` 顺序 |
| 式 id | `eq-{卷号}-{章号}-{课次}-{两位式序}` | 课页 `.eq` 顺序（含 `class="eq wide"`） |
| 图号 | `图 {章号}-{两位章内图序}`，变体 `图 {章号}-{nn}b` | 章内跨课连续计数 |
| 图 id | `fig-<页内语义名>`，页内唯一 | 课页 `<figure>` |
| 算例号 | `算例 {章号}.{章内序号}` | 章内连续计数 |
| 公式显示号 | `（{章号}.{章内序号}）` | 同上 |

机器可读版本在 `data/curriculum.json` 的 `contract` 字段。页眉、节/式 id、图号都由 `tools/gen-ids.mjs` 按它生成；`tools/check-ids.mjs` 逐页复核。**文件名里的 `L` 数字不是章号**：`vol7/L6-02.html` 属于第 7 卷第 1 章，式 id 是 `eq-7-1-2-01`，不是 `eq-7-6-2-01`。

---

## 2. 标准页面骨架

新建一节**不要整页复制手工改**。用生成器一次填好标题、卷号、章号、顶栏、上一课/下一课、三节骨架和脚本引入：

```bash
node tools/new-lesson.mjs --vol 7 --lesson 23 --title "标题" --chapter 5 --prereq L6-22 --minutes 3
# 先看将改哪些文件：加 --dry-run
```

生成器会写新课页、更新卷目录与章计数、重排本章顶栏，并重跑 manifest 与该卷编号。之后只需要把正文写进三节骨架。手工复制模板仍可，但页眉章号、页内导航、上一课/下一课必须用工具重算，否则 `check-ids` 会报错。

引入顺序不能变（KaTeX 必须最先，`core.js` 最后一批脚本里第一个）。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>L4-08 这一节的标题 · 从初中到朗道场论 第二版</title>
<meta name="author" content="朱纯">
<link rel="stylesheet" href="assets/katex.css">
<link rel="stylesheet" href="assets/base.css">
<link rel="stylesheet" href="../assets/paper.css">
<link rel="stylesheet" href="../assets/symbols.css">
<script src="../assets/paper.js"></script>
</head>
<body>

<header class="topbar">
  <a class="brand" href="index.html"><b>从初中到朗道场论</b><span>第二版 · 第 5 卷</span></a>
  <nav class="topnav" aria-label="课节导航">
    <a href="L4-07.html">07</a><a href="L4-08.html">08</a><a href="L4-09.html">09</a>
    <a href="index.html">目录</a><a href="../index.html">总目录</a>
  </nav>
  <div class="readbar" aria-hidden="true"><i></i></div>
</header>

<main class="wrap">
<article class="lesson">

<header class="lesson-head">
  <div class="kicker"><span>第 5 卷 · 第 2 章 · L4-08</span></div>
  <h1>这一节的标题</h1>
  <p class="standfirst">导语：从一个可观察的事实或一个会被问出口的疑问开头。</p>
  <div class="byline">
    <span><b>朱纯</b> 著</span>
    <span>建议 3 学时</span>
    <span>前置：L4-07</span>
  </div>
</header>

<h2>小节标题（id 由工具补，见 §3）</h2>

<p>正文。行内公式写 \(E=mc^{2}\)，不要写 Unicode 上标。</p>

<div class="eq" id="eq-5-4-8-01">
  \[ \mathrm ds^{2}=g_{\mu\nu}\,\mathrm dx^{\mu}\mathrm dx^{\nu}. \]
</div>

<figure class="lab" id="fig-demo">
  <div class="lab-head"><span class="fig-no">图 2-07</span><h3>图的标题</h3></div>
  <div class="lab-stage"><svg viewBox="0 0 720 360" role="img" aria-label="给读屏软件的一句话描述"></svg></div>
  <figcaption class="lab-foot"><p>图注：说清这张图在讲哪一句、拖哪个控件会看到什么。</p></figcaption>
</figure>

<nav class="lesson-nav">
  <a href="L4-07.html"><span class="dir">上一课 · L4-07</span><span class="to">← 上一节标题</span></a>
  <a class="next" href="L4-09.html"><span class="dir">下一课 · L4-09</span><span class="to">下一节标题 →</span></a>
</nav>

</article>
</main>

<footer class="foot"><b>从初中到朗道场论</b> · 第二版 · 第 5 卷 · 朱纯 著 · 本页断网可读，公式由本地 KaTeX 渲染</footer>

<script src="assets/katex.min.js"></script>
<script src="assets/auto-render.min.js"></script>
<script src="assets/core.js"></script>
<script src="../assets/widgets.js"></script>
<script src="../assets/symbols-data.js"></script>
<script src="../assets/symbols.js"></script>
</body>
</html>
```

说明：

- `assets/…` 是本卷副本，`../assets/…` 是根共享文件。第一卷写 `sample/` 时路径形制相同。
- `paper.js` 会自己在顶栏追加「搜索 / 符号」两个链接和「夜读」按钮，**不要再手写**。
- `core.js` 已负责 KaTeX 渲染、阅读进度、导航高亮；页面里不要再调用 `renderMathInElement`。
- 组件脚本（`widgets.js`）必须在 `core.js` 之后，因为它用 `window.Lab`。
- `symbols-data.js` 必须在 `symbols.js` 之前。

---

## 3. 新增一节

**文件命名**：`L<卷号-1>-<课次>.html`，两位数补零，放在本卷目录下，例如 `vol5/L4-08.html`。`L` 后面的数是卷号减一，横线后是卷内课次；**卷内章号不由文件名决定**，以 `index.html` 的「第 N 章」块为准。文件名大小写敏感（线上 Linux），链接里也必须同大小写。

**必须的容器**：

```html
<main class="wrap"><article class="lesson"> … </article></main>
```

`.lesson` 决定版心宽度（`--measure`）、小节自动编号、行距；缺了它，`h2` 不会自动编号，笔记层也找不到正文（`notes.js` 用 `document.querySelector('.lesson')`）。

**小节标题自动获得 id**：

- 每个 `<h2>` 都会由工具拿到 `s-<lesson>-<nn>`，`nn` 是本节第几个 `h2`（两位，从 01 起）。例如 `L6-02` 的第一个小节是 `s-L6-02-01`。
- 公式 id 是 `eq-<vol>-<chapter>-<lessonNo>-<nn>`：卷号、**卷内真实章号**、节号、页内第几个 `.eq`。例如第 7 卷第 1 章第 2 节第一个式子是 `eq-7-1-2-01`。
- 这两类 id 由 `tools/gen-ids.mjs` 按 `data/curriculum.json` 统一重写，`tools/check-ids.mjs` 校验。**不要手写别的形状**，否则重跑工具会被改名。

**手动指定**：可以手写 `id`，但必须写成工具算出来的同一个值（同一小节序号、同一式子序号）。手写与自动结果一致，重跑工具就是幂等的；写成 `id="s-metric"` 这类“好记名字”，下一次 `gen-ids.mjs` 会被覆盖成 `s-L6-02-01`，深链接就断了。需要口语化入口时，另加一个独立锚点元素，例如 `<span id="metric-def"></span>`，不要挂在 `h2` / `.eq` 上。

---

## 4. 公式

结构固定为 `div.eq` 包一段 `\[ … \]`：

```html
<div class="eq" id="eq-7-1-2-01">
  \[ J^{\mu}{}_{\nu}=\frac{\partial x'^{\mu}}{\partial x^{\nu}}. \]
</div>
```

- 编号即 id。正文不显示式号时，`.eq` 里只放公式；若本卷要显示式号，再加 `<span class="no">(3.4.14)</span>`（`.eq` 内、公式之后），序号自己维护，工具不生成。
- 深链接：`vol7/L6-02.html#eq-7-1-2-01`，整页 URL 加 `#id` 即可，页面无需额外脚本。
- 笔记锚定：公式锚点只认 `anchor.kind = "formula"` 与 `anchor.target = "eq-…"`，见 §8。目标 id 不存在时，这条注会落到本节末尾的「本节补充注」，不会静默消失。
- 多行推导拆成多个 `.eq` 块，一块一个 id；不要在一个 `.eq` 里堆十几行，笔记和小屏横向滚动都会难处理。
- 分隔符只有 `\(…\)`（行内）与 `\[…\]`（独立行）两种，宏 `\d` `\e` 已定义为正体 d、e。

---

## 5. 图

```html
<figure class="lab" id="fig-metric">
  <div class="lab-head"><span class="fig-no">图 1-04</span><h3>图的标题</h3></div>
  <div class="lab-stage">
    <svg viewBox="0 0 720 360" role="img" aria-label="图的文字描述">
      <!-- 内联 SVG 元素 -->
    </svg>
  </div>
  <div class="lab-controls"><!-- 可选：滑块、读数 --></div>
  <figcaption class="lab-foot"><p>图注。</p></figcaption>
</figure>
```

- **id 自己写**，形如 `fig-<语义>`（如 `fig-cone`）。工具只在缺失时补 `fig-<lesson>-<nn>`；已有 id 一律保留。页内 id 不能重复。
- **内联 SVG 优先，禁止位图**（png/jpg/webp 一律不进正文）。理由：断网、夜读换色、打印三件事都要靠矢量与 CSS 变量。`viewBox` 必写，不写 `width`/`height`，让它随容器缩放；`role="img"` + `aria-label` 必写。
- 颜色用 CSS 变量或 `class`（`.lab svg .axis/.grid/.curve/.curve2/.ghost/.dot/.dot2`），不要在属性里写死颜色，否则夜读不换色。需要文字时加 `class="mathlabel"`。
- **连续场**（热图、二维场、时间演化拖影）才允许运行时 `<canvas>`。最小写法：

```html
<canvas id="field" width="720" height="360"
        style="display:block;width:100%;height:auto"></canvas>
<script>
(function(){
  var c = document.getElementById('field');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = 720 * dpr; c.height = 360 * dpr;
  var ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  /* 只画一帧静态可读图；动画用 Lab.tween 或 rAF，尊重 prefers-reduced-motion */
})();
</script>
```

  canvas 不受 `.lab-stage svg` 的样式管，`style="width:100%"` 自己写；容器按 `viewBox` 比例给高度时用 `aspect-ratio` 或直接固定 CSS 高度。
- 一张图只讲一件事；图注写“拖哪个控件 → 看到什么变化 → 这说明哪句话”，不重复正文。

---

## 6. 组件：双摆与光锥

只在**现象本身是动态的、且读者必须动手才抓得住**时挂组件。判断标准：

- 用它：双摆的简正模与混沌（同一个小角度差，结果指数分离）、光锥里拖事件点看类时/类空（`s²` 的符号决定因果类型）。
- 不用它：能用一张静态 SVG 讲清的结构、定义、流程，或读者只需要一条可展开推导的内容。那类一律「静态 SVG + `<details>` 展开推导」（练习区已有 `.ex` + `.sol` 的写法）。
- 一节最多挂一个重组件，且 `autoplay: false`。

**双摆**：

```html
<div id="demo-dp"></div>
<script>
Lab.widgets.doublePendulum(document.getElementById('demo-dp'), {
  l1: 0.5, l2: 0.5, m1: 1, m2: 1,
  theta1: 18, theta2: -12,   // 初始角，度
  height: 320, trail: true,  // 末端轨迹
  autoplay: false            // 默认不自动跑
});
</script>
```

选项：`l1 l2 m1 m2 theta1 theta2 height trail autoplay`。返回 `{ play, pause, reset, setMode('slow'|'fast'|'free'), destroy }`。
**限制**：组件内部固定使用滑块 id `s-dp-t1` / `s-dp-t2`，一页只能挂一个双摆。

**光锥**：

```html
<div id="demo-lc"></div>
<script>
Lab.widgets.lightCone(document.getElementById('demo-lc'), {
  height: 320,          // 画布高
  range: 3,             // 坐标范围 [-3,3]，c=1
  event: [0.8, 0.4],    // 事件点 (x, ct)
  showGrid: true,
  showLabels: true,
  compact: false        // 窄栏（卷内边栏、图 1-06b）用 true
});
</script>
```

返回 `{ setEvent(x, t), destroy }`；点可拖、可键盘微调。`s² = t² − x²`，`>0` 类时、`=0` 类光、`<0` 类空。

两者都自己给 `<div>` 加 `.widget`，读出区、按钮样式在 `paper.css`；挂载点直接放 `<figure class="lab">` 里即可（参考 `vol7/L6-02.html` 图 1-06b）。

---

## 7. 符号

**增一条**：写作线只改自己那一卷的片段 `data/symbols/volN.json`（数组，字段 `vol/key/disp/read/hand/meaning/first`）；维护者跑 `node tools/build-symbols.mjs` 合并成 `data/symbols.json` 与 `assets/symbols-data.js`。不要直接改生成物。

```json
{
 "vol": 7,
 "key": "Weyl",
 "disp": "C<sub>μνρσ</sub>",
 "read": "外尔张量",
 "hand": "大写 C，四个下标",
 "meaning": "曲率中不被里奇张量包含的部分",
 "first": "L6-08"
}
```

| 字段 | 含义 |
| --- | --- |
| `vol` | 卷号 1–8，决定它出现在哪一卷的卷首表 |
| `key` | 正文 `data-sym` 用的键，同一卷内唯一（跨卷可重名，靠 `data-vol` 区分） |
| `disp` | 显示用的 HTML 片段，只允许 `<sub>` `<sup>` `<b>` |
| `read` | 读法 |
| `hand` | 手写要点 |
| `meaning` | 在本卷的含义 |
| `first` | 首次出现的节号，如 `L6-08` |

生成：

```bash
node tools/build-symbols.mjs
```

它把 `data/symbols/volN.json` 分卷片段合并成 `data/symbols.json`，再写成 `assets/symbols-data.js`（`window.SYMBOLS_DATA` + `SYMBOLS_HASH`）。`--vol N` 只并入该卷片段，其余卷不动。

**正文调用**（放在 `.sym-line` 段落里）：

```html
<p class="sym-line">先认一个符号：<button type="button" class="sym-hit"
  data-sym="g" data-vol="7">g<sub>μν</sub></button> 度规。点一下看卡片。</p>
```

**为什么三处同源**：卷首页的表（`symbols.js` 注入到 `main` 的 `.symbols-block`）、全站表 `symbols.html`（`SymbolData.renderAll`）、正文的 `data-sym` 卡片，三者读的都是同一个 `window.SYMBOLS_DATA` 数组，`disp/read/hand/meaning/first` 一字不差。`hash` 只是版本戳；改了 JSON 必须重跑生成命令，否则三处仍是旧数据。

---

## 8. 笔记

数据层在 `notes/store.js`（schema v3）：种子用 `<script>` 装载，本地改动进 IndexedDB（库名 `landau-notes-v3`），失败退 localStorage（键同名）。笔记层只对 `sample|volN/Lx-xx.html` 自动注入，所以页面正文里不需要任何笔记标记。

**种子文件**是 `notes/volN.json`（按卷），改完跑：

```bash
node tools/make-note-seeds.mjs
```

生成 `notes/data/volN.js`（`window.__LANDAU_NOTES_V<N>`）。不要手改生成的 `.js`。公式锚点会顺带写入内容指纹 `fp`；运行期 `notes.js` 比对不一致时，卡片落到「本节补充注」并提示“该式内容已变更，请确认”，不会静默挂到改过的式子上。

`progress.html` 不再 `fetch` JSON：它用 `<script>` 装载 `notes/data/manifest.js` 与 8 个种子文件，再用 `NoteStore.all()` 合并 IndexedDB 里的本机笔记，所以 `file://` 直接双击也能用。

**文本锚点**（挂在正文原句上）：

```json
{
  "id": "L6-23-n1",
  "lesson": "L6-23",
  "anchor": {
    "path": "article.lesson > p:nth-of-type(3)",
    "before": "坐标只是标签，",
    "text": "长度不随换卡而变",
    "after": "；这句话后面会反复用"
  },
  "quote": "长度不随换卡而变",
  "body": { "understanding": "……", "check": "" },
  "question": null,
  "result": null,
  "schema": 3,
  "updated": "2026-11-30T00:00:00.000Z"
}
```

`before` / `text` / `after` 是**去掉空白后**的正文片段，前后各约 20 字；`text` 是要标红的原句。`path` 只是提示，定位不靠它。

**公式锚点**（挂在一个编号式子上）：

```json
{
  "id": "L6-23-f1",
  "lesson": "L6-23",
  "anchor": {
    "kind": "formula",
    "target": "eq-7-1-2-01",
    "quote": "",
    "before": "",
    "after": "",
    "path": "",
    "fp": ""
  },
  "body": { "understanding": "……", "check": "……" },
  "question": null,
  "result": null,
  "schema": 3
}
```

公式锚点只认 `target`。`fp` 留空即可：`tools/make-note-seeds.mjs` 会把目标式的 TeX 归一化后算出指纹写进生成物；运行期 `notes.js` 复算比对，内容变了就不静默挂卡，而是落到「本节补充注」并提示“该式内容已变更，请确认”。它的卡片插在式子的下一个兄弟位置，序号 `.note-no` 挂在公式末尾，不会切断 KaTeX。

**为什么抗正文改动**：文本锚点不记段落序号，记的是“原句 + 前后 20 字”。定位按六级降级：目标 id → 前文+原句+后文 → 前文+原句 → 原句+后文 → 全文唯一原句 → 去标点空白后的唯一原句。改了周围字词通常还能命中；真找不到，会带着“原句可能已改动”的说明落到本节「本节补充注」，并给出可能在哪个小节，不会丢。

**导出 / 导入 / 清空**：`notes/manage.html`（导出全部笔记 JSON、导入 JSON 按 id 合并、清空本地改动）。程序接口是 `NoteStore.exportJSON()` / `importJSON(obj)` / `clear()`；`NoteStore.lesson(vol, lessonId)` 取某节合并后的生效条目。

---

## 9. 主题

默认 D1「象牙纸 · 黛青强调」，令牌在 `assets/paper.css`：

| 令牌 | 值 | 用途 |
| --- | --- | --- |
| `--paper` | `#F7F2E7` | 纸底（body 背景） |
| `--page` | `#FFFDF7` | 页/卡片底（图版、表格、公式块） |
| `--ink` | `#1B1A17` | 正文字色 |
| `--ink-2` | `#3E3A33` | 次级正文、图注 |
| `--muted` | `#736C5E` | 说明文字、轴标签 |
| `--rule` | `#DCD3C1` | 分隔线、边框 |
| `--rule-soft` | `#EBE4D6` | 更浅的网格线 |
| `--accent` | `#1E5B5E` | 小节号、链接、图版主色 |
| `--accent-2` | `#2C7A7D` | 强调色的浅一档 |
| `--accent-soft` | `#DCE9E7` | 强调底色 |
| `--warm` | `#A67C3D` | 第二色（轨迹、对照曲线） |
| `--warm-soft` | `#F2E8D2` | 提示框底色 |
| `--red` | `#A8432B` | 反例、类空区域 |
| `--term` | `#F0EADC` | 行悬停、浅块 |

夜读：顶栏的「夜读」按钮由 `paper.js` 注入，切换 `html[data-mode="night"]`，状态存 `localStorage["ld-mode"]`；`window.LabTheme.setMode('night'|'light')`、`setPalette('a'|'b')` 可程序化切换，组件监听 `ld-themechange` 重绘。页面里不要自己写死颜色，不要加 `!important` 覆盖令牌。

强调色不用于正文长段落：正文靠 `--ink` 的 12:1 以上对比度撑长时间阅读；`--accent` 只到 4.5:1 的可用门槛，且承担“这一处可点 / 这是编号”的语义。正文整段染成强调色，既降低可读性，也让真正的强调失效。

---

## 10. 共享资产变更流程

改 `base.css` 或 `core.js`（只有基座维护者能做）：

```bash
# 1. 改根源文件
#    landau-v2-light/assets/base.css 或 assets/core.js
# 2. 复制到 8 份卷内副本
node tools/sync-shared.mjs
# 3. 校验 md5 全一致（不一致会非零退出）
node tools/sync-shared.mjs --check
```

只同步 `base.css` 与 `core.js`。`paper.css`、`paper.js`、`symbols.css`、`symbols.js`、`symbols-data.js`、`widgets.js` 在根 `assets/` 只有一份，页面用 `../assets/…` 直接引，无需同步。KaTeX 三个文件（`katex.css`、`katex.min.js`、`auto-render.min.js`）**冻结**，不改、不升级、不重排引入位置。

---

## 11. 自检清单

在仓库根目录执行：

```bash
# 维护者串行执行；--vol N 只处理该卷
node tools/build-manifest.mjs                 # 8 卷目录 -> data/curriculum.json + notes/data/manifest.js
node tools/gen-ids.mjs [--vol N]              # 页眉章号、节/式 id、图号、上一课/下一课
node tools/check-ids.mjs [--vol N]            # 编号契约校验 -> data/id-report.json（失败非零退出）
node tools/build-symbols.mjs [--vol N]        # data/symbols/volN.json 片段 -> 全局表与 assets/symbols-data.js
node tools/check-symbols.mjs                  # 符号三处同源、hash、字段
node tools/build-search.mjs [--vol N]         # 重建/增量更新 data/search-index.js
node tools/make-note-seeds.mjs [--vol N]      # notes/volN.json -> notes/data/volN.js（公式指纹）
node tools/new-lesson.mjs --vol 7 --lesson 23 --title "标题" --chapter 5 [--dry-run]
node tools/sync-shared.mjs --check            # 共享文件 md5 一致
node probe/scan-links.mjs landau-v2-light     # 内部链接精确大小写
node probe/scan-glyphs.mjs landau-v2-light    # 数学环境外的缺字符号
node probe/verify-ref.mjs                     # 参考页三态：锚点、夜读、390 顶栏、双摆、光锥
```

页面级验收（本地静态服务，根目录设为 `landau-v2-light`）：

```bash
cd landau-v2-light && python3 -m http.server 8099
```

逐页确认：

1. 控制台 0 报错，网络 0 个 404（KaTeX 字体、`paper.css`、`symbols.css` 都 200）。
2. `.katex` 节点数 > 0，`.katex-error` = 0，正文里没有残留的 `\(` / `\[` 文本。
3. 图版里 `svg` 有内容；挂组件的页面，组件容器内 `svg` 存在且能操作。
4. 390 px 宽：`document.documentElement.scrollWidth <= window.innerWidth + 1`，不出现横向滚动；公式块只在自身内部横向滚动。
5. 夜读切换后背景、正文、公式、图线全部换色；刷新保持。

**规矩：自检不过不部署。** 任何一项不过，先修到过，再把页面交给基座维护者合并；不要“先上线后补”。
