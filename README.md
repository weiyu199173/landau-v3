# 从初中到朗道场论 · 第三版

三栏网页版：左栏正文、右栏术语勾画、侧栏词典并排；公式在构建期用离线 KaTeX 预渲染，不依赖任何外部资源，可整包离线阅读。

- 在线阅读（GitHub Pages）：<https://weiyu199173.github.io/landau-v3/>
- 第 1 卷（L0-01 至 L0-30）：[目录](samples/three-col/vol01-ed2/index.html) · [离线包](dist/vol01-ed2.zip) · 已完工
- 第 2 卷（L1-01 至 L1-28）：[目录](samples/three-col/vol02-ed2/index.html) · [离线包](dist/vol02-ed2.zip) · 已完工
- 第 3 卷（L2）：在写，当前已构建 10 / 19 节，暂不开放

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `samples/three-col/vol01-ed2/`、`vol02-ed2/` | 第一、二卷成品页面（逐节 HTML + KaTeX 字体 + 样式） |
| `samples/three-col/vol03-ed2/` | 第三卷在建产物（当前 10 / 19 节） |
| `src/`、`content/` | 逐字源文与抽取后的中间内容 |
| `tools/` | 抽取、构建、术语扫描、验收、守卫测试脚本 |
| `acceptance/` | 验收报告、扫描报告、勘误候选（不含截图） |
| `glossary/` | 术语与来源登记 |
| `dist/` | 第一、二卷离线整包 |
| `RULES.md` | 三栏工程的可执行规格 |

## 本地构建

```bash
npm install
npm run build:ed2       # 第 1 卷
npm run build:vol2      # 第 2 卷
npm run accept:ed2      # 验收（第 1 卷）
```

正文一字不改；构建只做包裹、换行、公式预渲染与术语勾画。原文确有错误时只加勘误标记并另附勘误卡。
