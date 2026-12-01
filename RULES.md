# 第三版三栏工程规则（RULES）

本文件是《从初中到朗道场论》第三版的可执行规格。构建脚本按本文件校验；违反即非零退出（Node 的 `process.exit(1)`，等价于 Python 的 `SystemExit`），不允许静默降级。

## 0. 底本与冻结原则

- **正文基准（最终口径）：第二版** `~/Documents/Trae-CN/temp_20261128_01/landau/sample/L0-01.html … L0-30.html`，一节一个文件，共 30 节；与线上公开站 `37mhhzstkdh3jagfcbu.traesite.cn` 字节一致。构建读 `src/vol01-ed2/`，产物落 `samples/three-col/vol01-ed2/`。
- 第一版源文 `~/.trae-cn/assistant/landau-course-textbook/vol1/index.html`（`src/vol01/`）保留为最上游对照与回退，不再作为正文基准；2.1 只取功能层，正文一概不取。
- **正文一字不改**。构建只做包裹、换行、公式预渲染和术语勾画；不改写、不删节、不补写正文句子。第二版抽取只做三件事：切出 `article.lesson`、套 `section.lesson` 外壳、把 `\(...\)`/`\[...\]` 包成 `span.tex` 以便勾画避让公式。
- 第二版正文没有“新概念注解”块；词条释义沿用第一版同名注解，只作词典释义（`definitions_from: ed1-annotation`），不冒充第二版正文。
- 原文确有错误时，只在正文加勘误标记，另附勘误卡；正文错误原样保留。第二版 L0-03 已不再出现第一版 `|a|=|-b|` 笔误，故第二版试点不挂该勘误卡；2.1 勘误候选冻结在 `acceptance/errata-candidates.md`，待重新评估。
- `src/vol01/L0-XX.html` 是第一版逐字源文，`src/vol01-ed2/L0-XX.html` 是第二版逐字源文；构建只读所选版本，第一版产物 `samples/three-col/vol01/` 原样保留作回退。

## 1. 工程结构

```
~/Documents/landau-v3/
├── RULES.md
├── glossary/
│   ├── sources.json        # 来源登记表
│   ├── terms.json          # 词条元数据（状态、来源、锚点）
│   └── claims.json         # 事实句及其 source_id
├── content/
│   ├── vol01/                # 第一版课节配置（回退）
│   │   ├── L0-01.json … L0-03.json
│   │   └── errata.json
│   └── vol01-ed2/            # 第二版课节配置（当前正文基准）
│       ├── L0-01.json … L0-03.json
│       └── errata.json
├── src/
│   ├── vol01/                # 第一版逐字源文 + 词条注解 + manifest（回退）
│   ├── vol01-ed2/            # 第二版逐字源文 + 释义 + manifest（含逐页 SHA-256）
│   ├── styles/three-col.css
│   └── scripts/page.js       # 只做滚动高亮，不参与正文渲染
├── assets/katex/             # 离线 KaTeX CSS + 字体
├── tools/
│   ├── extract.mjs           # 切节、抽词条、算源文 SHA-256（--ed2 走第二版）
│   ├── build.mjs             # 校验 + 三栏构建 + KaTeX 预渲染（LANDAU_EDITION=2）
│   ├── prepare-batch.mjs     # 按批生成课节配置、补词条与锚点、复用四段式算例
│   ├── scan-terms.mjs        # 术语扫描与缺口报告
│   ├── accept.mjs            # 无 JS / 390 / 1280 验收
│   └── test-guards.mjs       # 注入违规，证明构建硬失败
├── acceptance/               # 验收报告、截图、扫描报告、冻结的 2.1 勘误候选
├── dist/                     # 离线包（vol01-ed2.zip）
├── samples/three-col/vol01/      # 第一版产物（回退）
└── samples/three-col/vol01-ed2/  # 第二版产物（当前）
```

源码与产物分离：删掉 `samples/three-col/vol01-ed2/` 后执行 `npm run build:ed2` 可完整重建。

## 2. 来源登记表 `glossary/sources.json`

每条必须有以下非空字段：

| 字段 | 含义 |
|---|---|
| `source_id` | 唯一主键，如 `src.euclid-elements` |
| `title` | 书名/篇名/标准名 |
| `author` | 作者/颁布机构 |
| `year` | 年份（古籍可写“约公元前 300 年”） |
| `publisher` | 出版方/版本传统 |
| `identifier` | ISBN / 卷期页 / 卷章 / 标准号 |
| `verification_method` | 怎么核的（译本、目录、标准全文系统等） |
| `verification_date` | 核验日期 `YYYY-MM-DD` |
| `citable` | 布尔；`false` 表示来源真实但尚未完成原文/定位核验，不能支撑 `verified` |
| `kind` | `course` / `ancient` / `standard` / `modern` |

只登记真实可核的来源。`citable=false` 的来源只能支撑 `unverified_fact`，不能支撑 `verified`。

## 3. 外键硬校验

- `verified` 词条必须有非空 `source_id`；该来源必须存在、`citable=true`、`identifier` 非空。
- 每条事实句（`claims.json`）必须有非空 `source_id`；来源必须存在。
- `verified` 事实句必须挂 `citable=true` 的来源；`unverified_fact` 可以挂 `citable=false` 的真实来源。
- 上述任一违反，`tools/build.mjs` 立即 `BUILD FAIL` 并非零退出。

## 4. “本课正文”桶

事实句的 `bucket` 为 `course-text` 时：

1. `source_id` 必须是 `src.course-text`；
2. `text` 不得出现：
   - 书名号 `《》`；
   - 拉丁专名（连续 2 个以上拉丁字母）；
   - 人名 + 年份；
   - “约 N 年”“在 N 年”；
   - 教材定位词（年级、册次、第 N 章、第 N 节、章 N、节 N、第 N 课）。
3. `text` 提到任何著作名（`《…》`）时，`sources.json` 必须登记该著作；否则构建失败。

本课正文桶用于数学事实句（如“减法是加相反数”），不用于历史归属。历史归属必须走独立事实句并挂文献来源。

## 5. 文献定位

- 古籍（`kind=ancient`）必须定位到卷/章/篇/回/日/命题等；定位不到时，词条或事实句的 `grade` 必须写 `粗定位`。
- 页面在“来历”后对 `grade=粗定位` 显示琥珀色“（粗定位）”。
- 现代文献（`kind=modern`）必须有卷期页或 ISBN。
- 标准（`kind=standard`）以标准号定位（如 `GB 7258-2017`、`GB/T 1800.1-2020`），标准号视为现代文献的等价标识。
- 课程内部底本 `src.course-text` 的 `identifier` 必须写明卷与节范围。

## 6. 四态

| `status` | 显示 | 颜色 | 规则 |
|---|---|---|---|
| `verified` | 已核对 | 绿 | 有 `source_id`、来源 `citable=true`、`identifier` 非空、有来历、至少一条同源事实句 |
| `verified_definition` | 释义 | 蓝灰 | 通用术语；`source_id` 必须为空、无历史归属、无事实句、必须有勾画锚点 |
| `unverified_fact` | 待核对 | 琥珀 | 真实但未核完的事实；可挂 `citable=false` 来源 |
| `drafted` | 草稿 | 灰 | 不上页、不挂锚、不得进入 chip |

面板必须同时出现四态：本课词条卡、相关事实句、全书已核对 chip、四态图例与草稿计数。

**关联词条 chip 规则**：只渲染 `verified`，或 `verified_definition` 且当前页有挂锚的词条；`unverified_fact` 与 `drafted` 不得进入 chip。全书已核对 chip 只允许 `verified`。

## 7. 勾画与锚点

- 勾画元素为 `<a class="mk" data-anchor="L0-XX-aNN" data-term-id="…" data-status="…">`。
- `.mk` 不得落在公式定界符 `\(...\)`、`\[...\]` 内部，也不得成为 `.katex` / `.tex` 的后代。
- 每页 `page-anchors` JSON 脚本与 DOM 的 `.mk[data-anchor]` 必须**完全一致**（顺序、数量、集合）。
- `tools/build.mjs` 与 `tools/scan-terms.mjs` 双重核对；`accept.mjs` 在真实浏览器中再核对一次。
- 每个锚点必须解析到一个词条；每个词条必须有锚点卡；不允许死勾画。
- 勾画文本必须能在正文中找到；找不到即构建失败（防止源文被改后锚点漂移）。

## 8. 算例四段式

每个算例必须由四段组成，缺一不可：

1. `model`：题意与取值；
2. `solve`：求解；
3. `dimension`：量纲检查；
4. `check`：合理性/检验。

每段在 DOM 中为 `<section class="ex-part" data-part="…">`，非空。原有算例段落与 `.dim` 文本只做包裹和拆分，文字不改。

算例优先真实出处：教材、竞赛题、经典论文、现实事例、标准、经典著作。自拟算例必须 `self:true`，且全卷自拟占比严格低于 10%；当前试点 3 个算例全部挂真实来源（GB 7258-2017、伽利略《关于两门新科学的对话》第四日、GB/T 1800.1-2020），自拟 0 个。

## 9. 勘误

- 正文错误不修改，只在出错公式后加 `<sup class="errata-mark">[勘误 N]</sup>`。
- 勘误卡必须包含：原文、问题、建议，以及“正文一字未改”的说明。
- 勘误卡内公式必须走 KaTeX 预渲染；渲染后不得出现原始定界符 `\(` 或 `\[`。
- 勘误定位公式必须能在该课源文中找到；找不到即构建失败。

## 10. 公式与离线

- 公式在构建期用 KaTeX `renderToString` 预渲染为 HTML + MathML；页面不依赖客户端 KaTeX JS。
- KaTeX CSS 与字体从 `assets/katex/` 以相对路径加载；页面不得引用 `http://` 或 `https://` 资源。
- 关闭 JavaScript 后，正文、勾画栏、词典面板、公式、勘误均应完整可读。
- `page.js` 只做滚动高亮，是渐进增强；不得参与正文或公式渲染。

## 11. 验收

`node tools/accept.mjs` 在 Chromium 中执行，每页两个视口（1280×900、390×844），默认关闭 JavaScript：

- 可见文本不含原始 LaTeX 定界符；`.katex-error` 为 0；KaTeX 字体已加载。
- 正文标题齐全，正文文本长度达标。
- `document.documentElement.scrollWidth == window.innerWidth` 且 `document.body.scrollWidth == window.innerWidth`，页面级无横向滚动；内部公式滚动容器不计。
- 1280 下为三栏；390 下为单栏；正文栏不超出视口。
- DOM `data-anchor` 与 `PAGE_ANCHORS` 完全一致；`.mk` 不在公式内。
- chip 只出现允许状态，且只指向本页锚点；四态图例齐全。
- 算例四段式、非空、`self=false` 且挂真实来源。
- 勘误卡存在时，KaTeX 数量 ≥ 3、无原始 LaTeX、勘误标记 ≥ 1。
- 运行期无外网请求。
- 第二版截图写入 `acceptance/shots-ed2/`，报告写入 `acceptance/report-ed2.json`；第一版仍在 `acceptance/shots/`、`acceptance/report.json`。

`node tools/test-guards.mjs` 对临时副本注入违规，确认构建全部非零退出，报告写入 `acceptance/guards-report.json`；第二版执行 `LANDAU_EDITION=2 node tools/test-guards.mjs`，报告写入 `acceptance/guards-report-ed2.json`（第二版试点无勘误卡，勘误注入项不适用，共 8 项）。

## 12. 命令

```bash
cd ~/Documents/landau-v3
# 当前正文基准：第二版
npm run extract:ed2   # 切第二版 30 节 → src/vol01-ed2/，记逐页与汇总 SHA-256
npm run build:ed2     # 校验 + 三栏构建 → samples/three-col/vol01-ed2/
npm run scan:ed2      # 术语扫描与缺口报告
npm run accept:ed2    # 浏览器验收（无 JS / 390 / 1280）
npm run guards:ed2    # 硬失败守卫（第二版）
npm run all:ed2       # 以上全跑

# 第一版回退链路保持可用
npm run extract       # 第一版第 1 卷：切 30 节
npm run build         # 第一版三栏构建 → samples/three-col/vol01/
npm run scan && npm run accept && npm run guards
node tools/extract.mjs 8   # 第一版其他卷：第 8 卷（含 lesson lesson-end 末节）
```

浏览器验收默认使用本机缓存的 Chromium；如需指定：

```bash
CHROME_PATH=/path/to/chrome node tools/accept.mjs
```

## 13. 本轮范围与已知缺口

- 已完成：工程骨架、来源表、词条表、事实句表；第二版正文抽取（30/30 节，逐页 SHA-256 与汇总 SHA-256 已记）；第二版第一卷 30 节全部构建、扫描、验收、守卫。第一版 9 节产物保留作回退。
- 第一卷 30 节：100 处勾画、100 个页面词条（verified 3 / verified_definition 97 / drafted 0；另有 1 个未挂页草稿不计入）、30 个四段式算例（自拟 0）、0 张勘误卡、3716 个 KaTeX 公式；390/1280 页面级无横向滚动，关 JS 正文可读、无原始 LaTeX。
- 验收新增内容层检查：42 个算例复算点 + 3 条结论文本断言；21 个暂不能机械复算的算例列入人工签核清单；词条名/别名与勾画词、正文用词一致性；本卷实际引用来源的 identifier/重复卷号/古籍定位检查。
- 离线包：`dist/vol01-ed2.zip`（1,452,077 bytes，95 个文件），含 index、30 节页、assets 与 KaTeX 字体；解压副本用 `file://` 实测 index、L0-03、L0-06、L0-10、L0-30 通过。
- 未开工：第二至八卷 148 节；第二卷对应第二版 `vol2/L1-01.html … L1-28.html` 共 28 页。
- 已知缺口：14 条候选术语（L0-01 分配律/指数律/算术根/数轴、L0-02 求根公式、L0-03 数轴/符号表/公差/绝对值不等式、L0-04 指数律/算术根、L0-05 求根公式、L0-14 分配律、L0-17 数轴）未收为词条，见 `acceptance/scan-report-ed2.json`。“数轴”不再命中“对数轴”。
- 韦达定理的根与系数关系只做到“粗定位”（1591 年《分析术引论》，具体章节待核）；页面已显示琥珀色“（粗定位）”。
- 《九章算术》正负术条目挂 `citable=false`，只作 `unverified_fact` 展示，不进 chip。
