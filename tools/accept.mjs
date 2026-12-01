#!/usr/bin/env node
/**
 * 验收：无 JS 可读、无原始 LaTeX、390/1280 页面级无横向滚动、
 * DOM 锚点 == PAGE_ANCHORS、chip 不泄漏、四段式算例、勘误 KaTeX。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VOL = Number(process.env.LANDAU_VOL || 1);
const VOLS = String(VOL).padStart(2, '0');
const PREFIX = `L${VOL - 1}-`;
const ED2 = process.env.LANDAU_EDITION === '2' || VOL === 2;
const OUT = path.join(ROOT, ED2 ? `samples/three-col/vol${VOLS}-ed2` : `samples/three-col/vol${VOLS}`);
const CONTENT = path.join(ROOT, ED2 ? `content/vol${VOLS}-ed2` : `content/vol${VOLS}`);
const SRC = path.join(ROOT, ED2 ? `src/vol${VOLS}-ed2` : `src/vol${VOLS}`);
const SHOTS = path.join(ROOT, ED2 ? `acceptance/shots-ed2${VOL === 1 ? '' : `-vol${VOLS}`}` : `acceptance/shots${VOL === 1 ? '' : `-vol${VOLS}`}`);
const TAG = (ED2 ? '-ed2' : '') + (VOL === 1 ? '' : `-vol${VOLS}`);
const LESSON_RE = new RegExp(`^${PREFIX}\\d{2}$`);
const PILOT = fs.readdirSync(CONTENT)
  .filter(f => LESSON_RE.test(f.replace(/\.json$/, '')))
  .map(f => f.replace(/\.json$/, ''))
  .sort();
const VIEWPORTS = [
  { width: 1280, height: 900, name: '1280' },
  { width: 390, height: 844, name: '390' },
];
const CHROME_FALLBACK = '/Users/15251941qq.com/Library/Caches/ms-playwright/chromium_headless_shell-1148/chrome-mac/headless_shell';
// 第二版正文没有第一版那套固定栏目名；只校验“练习”与足够的 h2 小节。
const EXPECTED_HEADINGS = ED2 ? ['练习'] : ['开场问题', '正文讲解', '数值算例', '常见错误清单', '练习', '本课速记卡'];
const MIN_H2 = ED2 ? 3 : 0;

function fail(msg) {
  console.error(`\nACCEPT FAIL: ${msg}\n`);
  process.exit(1);
}
function urlFor(id) { return 'file://' + path.join(OUT, `${id}.html`); }

const report = {
  accepted_at: new Date().toISOString(),
  browser: null,
  pages: [],
  failures: [],
};
fs.mkdirSync(SHOTS, { recursive: true });

// ── 内容层检查（不依赖浏览器）────────────────────────────────────────────
const contentFailures = [];
const contentReport = {
  examples: { checked: [], manual: [], failures: [] },
  terms: { checked: 0, failures: [] },
  sources: { checked: 0, failures: [] },
};
function contentFail(msg) {
  contentFailures.push(msg);
}
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function evalExpr(expr) {
  return Function('Math', `"use strict"; return (${expr});`)(Math);
}
function normText(s) { return String(s).replace(/\s+/g, ' ').trim(); }

const allTerms = readJson(path.join(ROOT, 'glossary/terms.json')).terms;
const termsById = new Map(allTerms.map(t => [t.id, t]));
const allSources = readJson(path.join(ROOT, 'glossary/sources.json')).sources;

// 3) 来源定位字段完整性：只查本卷实际引用到的来源，避免别卷的待核条目卡住本卷验收。
const usedSources = new Set();
for (const id of PILOT) {
  const cfg = readJson(path.join(CONTENT, `${id}.json`));
  for (const e of cfg.examples || []) if (e.source_id) usedSources.add(e.source_id);
  for (const m of cfg.marks) {
    const t = termsById.get(m.term_id);
    if (t?.source_id) usedSources.add(t.source_id);
  }
}
for (const c of readJson(path.join(ROOT, 'glossary/claims.json')).claims) {
  if (String(c.page || '').startsWith(PREFIX)) usedSources.add(c.source_id);
}
for (const s of allSources) {
  if (!usedSources.has(s.source_id)) continue;
  contentReport.sources.checked++;
  if (!String(s.identifier || '').trim()) {
    contentReport.sources.failures.push(`${s.source_id}: identifier 为空`);
  }
  const vols = [...`${s.title || ''} ${s.identifier || ''}`.matchAll(/第\s*(\d+)\s*卷/g)].map(m => m[1]);
  if (new Set(vols).size !== vols.length) {
    contentReport.sources.failures.push(`${s.source_id}: 标题/identifier 重复卷号（${vols.join('、')}）`);
  }
  if (s.kind === 'ancient' && !/(卷|章|篇|节|日|命题|附录|Appendix)/i.test(String(s.identifier || ''))) {
    contentReport.sources.failures.push(`${s.source_id}: 古籍缺卷/章级定位`);
  }
}
for (const f of contentReport.sources.failures) contentFail(f);

// 1)、2) 算例复算 + 词条名/勾画词/正文用词一致性
for (const id of PILOT) {
  const cfgPath = path.join(CONTENT, `${id}.json`);
  const cfg = readJson(cfgPath);
  const srcDoc = new JSDOM(fs.readFileSync(path.join(SRC, `${id}.html`), 'utf8')).window.document;
  const prose = [...srcDoc.querySelectorAll('section.lesson p, section.lesson li, section.lesson h2, section.lesson h3')]
    .filter(el => !el.closest('figcaption, figure, .lab, nav, .terms, svg, [aria-label]'))
    .filter(el => !el.closest('header') || el.closest('.standfirst'))
    .map(el => el.textContent)
    .join('\n');

  for (const m of cfg.marks) {
    contentReport.terms.checked++;
    const t = termsById.get(m.term_id);
    if (!t) { contentReport.terms.failures.push(`${id}/${m.anchor}: term_id 不存在 ${m.term_id}`); continue; }
    if (!prose.includes(m.text)) {
      contentReport.terms.failures.push(`${id}/${m.anchor}: 勾画词「${m.text}」不在本页散文/正文里（可能只在 SVG、aria-label 或图注中）`);
    }
    if ([...m.text].length <= 12) {
      const names = [t.term, ...(t.aliases || [])];
      if (!names.includes(m.text)) {
        contentReport.terms.failures.push(`${id}/${m.anchor}: 勾画词「${m.text}」与词条名「${t.term}」不一致且未登记别名`);
      }
      if (!names.some(n => prose.includes(n))) {
        contentReport.terms.failures.push(`${id}/${m.anchor}: 词条名/别名（${names.join('、')}）都不在本页正文用词里`);
      }
    }
  }

  for (const ex of cfg.examples || []) {
    if (Array.isArray(ex.checks) && ex.checks.length) {
      for (const c of ex.checks) {
        let v;
        try { v = evalExpr(c.expr); } catch (e) {
          contentReport.examples.failures.push(`${id}/${ex.id}/${c.label}: 表达式无法求值（${c.expr}）`);
          continue;
        }
        let ok;
        if (typeof c.expect === 'boolean') {
          ok = (v === true) === c.expect;
        } else {
          ok = Math.abs(v - c.value) <= (c.tol ?? 1e-9);
        }
        const rec = { page: id, example: ex.id, label: c.label, expr: c.expr, value: v, expected: c.expect ?? c.value, ok };
        contentReport.examples.checked.push(rec);
        if (!ok) contentReport.examples.failures.push(`${id}/${ex.id}/${c.label}: 复算得 ${v}，与文中期望 ${c.expect ?? c.value} 不符`);
      }
    } else {
      contentReport.examples.manual.push({ page: id, example: ex.id, title: ex.title });
    }
    const exText = normText((ex.parts || []).map(p => new JSDOM(p.html || '').window.document.body.textContent).join(' '));
    for (const pat of ex.text_patterns || []) {
      let ok = false;
      try { ok = new RegExp(pat).test(exText); } catch (e) { ok = false; }
      contentReport.examples.text_patterns = (contentReport.examples.text_patterns || 0) + 1;
      if (!ok) contentReport.examples.failures.push(`${id}/${ex.id}: 文中结论与复算不一致（未匹配 ${pat}）`);
    }
  }
}
for (const f of contentReport.terms.failures) contentFail(f);
for (const f of contentReport.examples.failures) contentFail(f);

report.content = contentReport;
if (contentFailures.length) {
  report.failures = contentFailures.map(x => ({ content: x }));
  report.summary = { pages: 0, viewports: 0, index_ok: false, failures: contentFailures.length, ok: false };
  fs.writeFileSync(path.join(ROOT, `acceptance/report${TAG}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8');
  fail(`内容层检查未通过：\n- ${contentFailures.join('\n- ')}`);
}


const executablePath = process.env.CHROME_PATH || (fs.existsSync(CHROME_FALLBACK) ? CHROME_FALLBACK : undefined);

const browser = await chromium.launch({ headless: true, executablePath });
report.browser = browser.version();

for (const id of PILOT) {
  if (!fs.existsSync(path.join(OUT, `${id}.html`))) fail(`构建产物不存在：${id}.html`);
  const pageReport = { id, viewports: [], js: null, screenshots: [] };
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    const requests = [];
    page.on('request', req => requests.push(req.url()));
    await page.goto(urlFor(id), { waitUntil: 'load' });
    await page.waitForTimeout(350);

    const metrics = await page.evaluate((expected) => {
      const text = document.body.innerText;
      const article = document.querySelector('.lesson');
      const pageAnchorNode = document.getElementById('page-anchors');
      let pageAnchors = [];
      try { pageAnchors = JSON.parse(pageAnchorNode ? pageAnchorNode.textContent : '[]'); } catch (e) { pageAnchors = []; }
      const domAnchors = [...document.querySelectorAll('.mk[data-anchor]')].map(el => el.getAttribute('data-anchor'));
      const chips = [...document.querySelectorAll('.chip[data-status]')].map(el => ({
        for: el.getAttribute('data-chip-for'),
        status: el.getAttribute('data-status'),
      }));
      const globals = [...document.querySelectorAll('.global-chip[data-status]')].map(el => el.getAttribute('data-status'));
      const legend = [...document.querySelectorAll('.legend .legend-item[data-status]')].map(el => el.getAttribute('data-status'));
      const examples = [...document.querySelectorAll('.example')].map(el => ({
        self: el.getAttribute('data-self'),
        source: el.getAttribute('data-source-id'),
        parts: [...el.querySelectorAll(':scope > .ex-part')].map(p => p.getAttribute('data-part')),
        emptyParts: [...el.querySelectorAll(':scope > .ex-part')].filter(p => !p.innerText.trim()).length,
      }));
      const errataCards = [...document.querySelectorAll('.errata-card')];
      const katex = document.querySelector('.katex');
      return {
        width: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        articleWidth: article ? article.getBoundingClientRect().width : 0,
        articleRight: article ? article.getBoundingClientRect().right : 0,
        articleTextLength: article ? article.innerText.length : 0,
        rawDelimiters: (text.match(/\\\(|\\\)|\\\[|\\\]|\$\$/g) || []).length,
        katexCount: document.querySelectorAll('.katex').length,
        katexError: document.querySelectorAll('.katex-error').length,
        katexFont: katex ? getComputedStyle(katex).fontFamily : '',
        headings: expected.filter(h => text.includes(h)),
        missingHeadings: expected.filter(h => !text.includes(h)),
        h2Count: document.querySelectorAll('.lesson h2').length,
        pageAnchors,
        domAnchors,
        anchorsEqual: JSON.stringify([...pageAnchors].sort()) === JSON.stringify([...domAnchors].sort()),
        marksInsideMath: document.querySelectorAll('.katex .mk, .tex .mk').length,
        marks: document.querySelectorAll('.mk').length,
        railItems: document.querySelectorAll('.rail-item[data-rail-anchor]').length,
        chips,
        globalChips: globals,
        legend,
        legendComplete: ['verified', 'verified_definition', 'unverified_fact', 'drafted'].every(s => legend.includes(s)),
        examples,
        errataCards: errataCards.length,
        errataKatex: document.querySelectorAll('.errata-card .katex').length,
        errataRaw: errataCards.reduce((a, el) => {
          const n = (el.innerText.match(/\\\(|\\\[/g) || []).length;
          return a + n;
        }, 0),
        errataMarks: document.querySelectorAll('.errata-mark').length,
        gridColumns: getComputedStyle(document.querySelector('.layout')).gridTemplateColumns,
        externalLinks: [...document.querySelectorAll('link[href],script[src],img[src]')]
          .map(el => el.getAttribute('href') || el.getAttribute('src') || '')
          .filter(u => /^https?:\/\//i.test(u)),
        lang: document.documentElement.lang,
        viewportMeta: !!document.querySelector('meta[name="viewport"]'),
      };
    }, EXPECTED_HEADINGS);

    const externalRequests = requests.filter(u => !/^(file:|data:|about:)/i.test(u));
    const vpReport = {
      width: vp.width,
      ...metrics,
      externalRequests,
      ok: true,
    };
    const checks = [];
    const check = (cond, msg) => {
      checks.push({ ok: !!cond, msg });
    };
    check(metrics.scrollWidth === vp.width, `页面 scrollWidth=${metrics.scrollWidth} 不等于 viewport=${vp.width}`);
    check(metrics.bodyScrollWidth === vp.width, `body scrollWidth=${metrics.bodyScrollWidth} 不等于 viewport=${vp.width}`);
    check(metrics.rawDelimiters === 0, `可见文本残留原始 LaTeX 定界符 ${metrics.rawDelimiters} 处`);
    check(metrics.katexCount > 0, '页面没有 KaTeX 公式');
    check(metrics.katexError === 0, `存在 ${metrics.katexError} 个 KaTeX 错误`);
    check(metrics.katexFont.includes('KaTeX'), 'KaTeX 字体未加载');
    check(metrics.missingHeadings.length === 0, `缺标题：${metrics.missingHeadings.join(',')}`);
    check(metrics.h2Count >= MIN_H2, `正文小节不足：h2=${metrics.h2Count}`);
    check(metrics.articleTextLength > 3000, `正文过短：${metrics.articleTextLength}`);
    check(metrics.anchorsEqual, 'DOM data-anchor 与 PAGE_ANCHORS 不一致');
    check(metrics.marksInsideMath === 0, '.mk 落进公式内部');
    check(metrics.marks === metrics.pageAnchors.length, `勾画数 ${metrics.marks} != PAGE_ANCHORS ${metrics.pageAnchors.length}`);
    check(metrics.railItems === metrics.pageAnchors.length, `勾画栏条目 ${metrics.railItems} != 锚点 ${metrics.pageAnchors.length}`);
    check(metrics.chips.every(c => c.status === 'verified' || c.status === 'verified_definition'), 'chip 出现待核对/草稿状态');
    check(metrics.chips.every(c => metrics.pageAnchors.includes(c.for)), 'chip 指向了本页不存在的锚点');
    check(metrics.globalChips.every(s => s === 'verified'), '全书 chip 出现非 verified 状态');
    check(metrics.legendComplete, '四态图例不完整');
    check(metrics.examples.length >= 1, '没有算例');
    check(metrics.examples.every(e => e.parts.length === 4 && e.parts.includes('model') && e.parts.includes('solve') && e.parts.includes('dimension') && e.parts.includes('check')), '算例不是四段式');
    check(metrics.examples.every(e => e.emptyParts === 0), '算例存在空段');
    check(metrics.examples.every(e => e.self === 'false' && e.source), '算例缺真实出处标记');
    check(metrics.errataCards === 0 || (metrics.errataKatex >= 3 && metrics.errataRaw === 0 && metrics.errataMarks >= 1), '勘误卡片 KaTeX/标记不完整');
    check(metrics.externalLinks.length === 0, `页面含外链：${metrics.externalLinks.join(',')}`);
    check(externalRequests.length === 0, `运行期请求外网：${externalRequests.join(',')}`);
    check(metrics.lang === 'zh-CN' && metrics.viewportMeta, '缺少 lang 或 viewport');
    if (vp.width === 1280) {
      check(metrics.gridColumns.trim().split(/\s+/).length === 3, `1280 下不是三栏：${metrics.gridColumns}`);
      check(metrics.articleWidth > 500 && metrics.articleRight <= vp.width + 1, '1280 下正文栏宽度异常');
    } else {
      check(metrics.gridColumns.trim().split(/\s+/).length === 1, `390 下不是单栏：${metrics.gridColumns}`);
      check(metrics.articleWidth <= vp.width, `390 下正文栏宽 ${metrics.articleWidth} 超出 viewport`);
    }
    vpReport.checks = checks;
    vpReport.ok = checks.every(c => c.ok);
    if (!vpReport.ok) report.failures.push({ page: id, viewport: vp.width, failed: checks.filter(c => !c.ok) });
    pageReport.viewports.push(vpReport);
    if (!vpReport.ok) fail(`${id} @ ${vp.width}px 验收未通过`);

    const shot = path.join(SHOTS, `${id}-${vp.name}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    const full = path.join(SHOTS, `${id}-${vp.name}-full.png`);
    await page.screenshot({ path: full, fullPage: true });
    pageReport.screenshots.push({ viewport: vp.width, view: shot, full });
    await ctx.close();
  }

  // JS 开启：PAGE_ANCHORS 常量存在且与 DOM 一致
  {
    const ctx = await browser.newContext({ javaScriptEnabled: true, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(urlFor(id), { waitUntil: 'load' });
    await page.waitForTimeout(200);
    const js = await page.evaluate(() => ({
      defined: Array.isArray(window.PAGE_ANCHORS),
      pageAnchors: window.PAGE_ANCHORS || [],
      domAnchors: [...document.querySelectorAll('.mk[data-anchor]')].map(el => el.getAttribute('data-anchor')),
    }));
    js.equal = JSON.stringify([...js.pageAnchors].sort()) === JSON.stringify([...js.domAnchors].sort());
    pageReport.js = js;
    if (!js.defined || !js.equal) fail(`${id}: JS 下的 PAGE_ANCHORS 缺失或与 DOM 不一致`);
    await ctx.close();
  }
  report.pages.push(pageReport);
}

// 目录页：同样做页面级 390/1280 检查
{
  const indexReport = { id: 'index', viewports: [] };
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    const requests = [];
    page.on('request', req => requests.push(req.url()));
    await page.goto('file://' + path.join(OUT, 'index.html'), { waitUntil: 'load' });
    await page.waitForTimeout(200);
    const m = await page.evaluate(() => ({
      width: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      raw: (document.body.innerText.match(/\\\(|\\\[/g) || []).length,
      tableScroll: !!document.querySelector('.table-scroll'),
      externalLinks: [...document.querySelectorAll('link[href],script[src],img[src]')]
        .map(el => el.getAttribute('href') || el.getAttribute('src') || '')
        .filter(u => /^https?:\/\//i.test(u)),
      textLength: document.body.innerText.length,
    }));
    const externalRequests = requests.filter(u => !/^(file:|data:|about:)/i.test(u));
    const ok = m.scrollWidth === vp.width && m.bodyScrollWidth === vp.width && m.raw === 0 &&
      m.tableScroll && m.externalLinks.length === 0 && externalRequests.length === 0 && m.textLength > 200;
    indexReport.viewports.push({ ...m, externalRequests, ok });
    if (!ok) report.failures.push({ page: 'index', viewport: vp.width, metrics: m, externalRequests });
    const shot = path.join(SHOTS, `index-${vp.name}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    indexReport.viewports[indexReport.viewports.length - 1].shot = shot;
    await ctx.close();
    if (!ok) fail(`index @ ${vp.width}px 验收未通过`);
  }
  report.index = indexReport;
}

// 勘误专页截图（没有勘误卡时自然跳过）
{
  const errataLesson = PILOT.find(id => {
    try { return (readJson(path.join(CONTENT, `${id}.json`)).errata || []).length > 0; } catch { return false; }
  }) || PILOT[0];
  const first = await (async () => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(urlFor(errataLesson), { waitUntil: 'load' });
    const has = await page.locator('#errata').count();
    if (has) {
      await page.locator('#errata').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(SHOTS, `${errataLesson}-errata-1280.png`), fullPage: false });
    }
    await ctx.close();
    return has;
  })();
  report.errata_page = first > 0;
}

await browser.close();

report.summary = {
  pages: report.pages.length,
  viewports: report.pages.reduce((a, p) => a + p.viewports.length, 0),
  index_ok: !!report.index && report.index.viewports.every(v => v.ok),
  failures: report.failures.length,
  ok: report.failures.length === 0,
};
fs.writeFileSync(path.join(ROOT, `acceptance/report${TAG}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log('accept ok');
for (const p of report.pages) {
  const v = p.viewports.map(x => `${x.width}: sw=${x.scrollWidth}/${x.width} raw=${x.rawDelimiters} katex=${x.katexCount} anchors=${x.anchorsEqual ? 'exact' : 'BAD'} chips=${x.chips.length} legend=${x.legendComplete ? '4/4' : 'BAD'} ex4=${x.examples.every(e => e.parts.length === 4)} errata=${x.errataCards}`).join(' | ');
  console.log(`  ${p.id}  ${v}  js=${p.js && p.js.equal ? 'PAGE_ANCHORS ok' : 'BAD'}`);
}
console.log(`  index  ${report.index.viewports.map(x => `${x.width}: sw=${x.scrollWidth}/${x.width} table=${x.tableScroll}`).join(' | ')}`);
console.log('  report: ' + path.relative(ROOT, path.join(ROOT, `acceptance/report${TAG}.json`)));
