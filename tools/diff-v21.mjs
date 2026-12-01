#!/usr/bin/env node
/**
 * 2.1 小版本正文 vs 第一版源文：逐节块级差异 + 数值/公式/结论专项表。
 * 输出 acceptance/v21-diff.json 与 acceptance/v21-diff.md。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FIRST = path.join(ROOT, 'src/vol01');
const V21 = path.join(
  process.env.HOME || '',
  'Documents/Trae-CN/temp_20261201_08/work/landau-v2-light/sample'
);
const OUT = path.join(ROOT, 'acceptance');
const LESSONS = Array.from({ length: 30 }, (_, i) => `L0-${String(i + 1).padStart(2, '0')}`);

const BOILERPLATE = new Set(['新概念注解', '正文讲解', '数值算例', '常见错误清单', '练习', '本课速记卡', '目录']);
const BLOCK_SEL = 'h1,h2,h3,h4,p,li,blockquote,dt,dd,figcaption,.key,.dim,.note,.eq,.core,.step>b,.flash,.wrong';

function norm(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}
function fail(msg) {
  console.error(`DIFF FAIL: ${msg}`);
  process.exit(1);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function texFrom(el) {
  const ann = el.querySelector?.('annotation[encoding="application/x-tex"]');
  if (ann) return ann.textContent || '';
  const t = el.textContent || '';
  let m = t.match(/\\\(([\s\S]*?)\\\)/);
  if (m) return m[1];
  m = t.match(/\\\[([\s\S]*?)\\\]/);
  if (m) return m[1];
  return t;
}
function normTex(t) {
  return String(t)
    .replace(/\\left|\\right/g, '')
    .replace(/\\[,!;:]/g, '')
    .replace(/\\ /g, '')
    .replace(/\\dfrac/g, '\\frac')
    .replace(/\\tfrac/g, '\\frac')
    .replace(/\s+/g, ' ')
    .trim();
}
function replaceMath(root) {
  const doc = root.ownerDocument;
  for (const el of [...root.querySelectorAll('.katex')]) {
    if (el.closest('.tex')) continue;
    const span = doc.createElement('span');
    span.textContent = `⟦M:${normTex(texFrom(el))}⟧`;
    el.replaceWith(span);
  }
  for (const el of [...root.querySelectorAll('.tex')]) {
    const span = doc.createElement('span');
    span.textContent = `⟦M:${normTex(texFrom(el))}⟧`;
    el.replaceWith(span);
  }
  const walker = doc.createTreeWalker(root, 4);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    let v = node.nodeValue;
    if (!v || (!v.includes('\\(') && !v.includes('\\['))) continue;
    let changed = false;
    v = v.replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => { changed = true; return `⟦M:${normTex(m)}⟧`; });
    v = v.replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => { changed = true; return `⟦M:${normTex(m)}⟧`; });
    if (changed) node.nodeValue = v;
  }
}
function kindOf(el) {
  if (/^H[1-4]$/.test(el.tagName)) return 'heading';
  if (el.matches('.core,.eq')) return 'equation';
  if (el.matches('.key,.dim,.note')) return 'note';
  if (el.matches('figcaption')) return 'caption';
  if (el.matches('li')) return 'list';
  return 'paragraph';
}
function collectBlocks(html, rootSel, label) {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const root = doc.querySelector(rootSel);
  if (!root) fail(`${label}: 找不到内容根 ${rootSel}`);
  root.querySelectorAll('header.lesson-head,nav,script,style,.terms,.term,.topbar,.readbar,.symbol-panel,.notes,.toc,.lesson-nav').forEach(e => e.remove());
  for (const h of [...root.querySelectorAll('h3')]) {
    if (h.textContent.includes('新概念注解')) h.remove();
  }
  replaceMath(root);
  const els = [...root.querySelectorAll(BLOCK_SEL)];
  const blocks = [];
  for (const el of els) {
    if (el.closest('.terms')) continue;
    if (el.querySelector(BLOCK_SEL)) continue;
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.eqno,.tag,.n,.fig-no,.kicker,.byline,button,script,style').forEach(x => x.remove());
    const text = norm(clone.textContent);
    if (!text || BOILERPLATE.has(text)) continue;
    blocks.push({
      kind: kindOf(el),
      level: /^H[1-4]$/.test(el.tagName) ? Number(el.tagName[1]) : 0,
      text,
      formulas: [...text.matchAll(/⟦M:(.*?)⟧/g)].map(m => m[1]),
      numbers: extractNumbers(text),
    });
  }
  return blocks;
}
function extractNumbers(text) {
  const s = text
    .replace(/[−–—]/g, '-')
    .replace(/[０-９]/g, d => String(d.charCodeAt(0) - 0xFF10));
  const out = [];
  for (const m of s.matchAll(/(?<![\w.])-?\d+(?:\.\d+)?/g)) out.push(m[0]);
  return out;
}
function bare(t) {
  return t.replace(/⟦M:.*?⟧/g, ' ').replace(/[^\p{L}\p{N}]+/gu, '');
}
function bigrams(s) {
  const a = [...s];
  const out = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const k = a[i] + a[i + 1];
    out.set(k, (out.get(k) || 0) + 1);
  }
  return out;
}
function dice(a, b) {
  const A = bare(a), B = bare(b);
  if (!A && !B) return 1;
  if (!A || !B) return 0;
  if (A === B) return 1;
  const x = bigrams(A), y = bigrams(B);
  let inter = 0, total = 0;
  for (const [k, v] of x) { total += v; if (y.has(k)) inter += Math.min(v, y.get(k)); }
  for (const v of y.values()) total += v;
  return total ? (2 * inter) / total : 0;
}
function sim(a, b) {
  if (a.kind === 'equation' || b.kind === 'equation') {
    const fa = a.formulas.join('|'), fb = b.formulas.join('|');
    if (fa === fb) return 1;
    return dice(fa, fb) * 0.8;
  }
  return dice(a.text, b.text);
}
function stripPunct(t) {
  return t.replace(/⟦M:.*?⟧/g, ' ').replace(/[\p{P}\p{S}\s]/gu, '');
}
function onlyPunct(a, b) {
  return stripPunct(a) === stripPunct(b);
}
function classify(oldB, newB, s) {
  if (oldB.kind === 'heading' || newB.kind === 'heading') {
    return s >= 0.9 ? '标题微调' : '标题';
  }
  if (onlyPunct(oldB.text, newB.text)) return '断句/标点';
  const ao = bare(oldB.text), bn = bare(newB.text);
  if (ao && bn && (ao.includes(bn) || bn.includes(ao))) {
    return bn.length > ao.length * 1.12 ? '补过渡句/扩写' : ao.length > bn.length * 1.12 ? '删减/压缩' : '措辞润色';
  }
  if (s >= 0.8) return '措辞润色';
  if (s >= 0.55) return '改写（保留结构）';
  return '整段改写';
}
function align(oldB, newB) {
  const n = oldB.length, m = newB.length;
  const GAP = 0.42, MIN = 0.32;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const bt = Array.from({ length: n + 1 }, () => Array(m + 1).fill(''));
  for (let i = 1; i <= n; i++) { dp[i][0] = dp[i - 1][0] - GAP; bt[i][0] = 'up'; }
  for (let j = 1; j <= m; j++) { dp[0][j] = dp[0][j - 1] - GAP; bt[0][j] = 'left'; }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = sim(oldB[i - 1], newB[j - 1]);
      const diag = s >= MIN ? dp[i - 1][j - 1] + s : -Infinity;
      const up = dp[i - 1][j] - GAP;
      const left = dp[i][j - 1] - GAP;
      if (diag >= up && diag >= left) { dp[i][j] = diag; bt[i][j] = 'diag'; }
      else if (up >= left) { dp[i][j] = up; bt[i][j] = 'up'; }
      else { dp[i][j] = left; bt[i][j] = 'left'; }
    }
  }
  const out = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const dir = bt[i][j];
    if (dir === 'diag') { out.push({ old: oldB[i - 1], new: newB[j - 1], s: sim(oldB[i - 1], newB[j - 1]), type: 'pair' }); i--; j--; }
    else if (dir === 'up') { out.push({ old: oldB[i - 1], new: null, s: 0, type: 'removed' }); i--; }
    else { out.push({ old: null, new: newB[j - 1], s: 0, type: 'added' }); j--; }
  }
  return out.reverse();
}
function valueCounts(items) {
  const m = new Map();
  for (const x of items) m.set(x.value, (m.get(x.value) || 0) + 1);
  return m;
}
function diffNumbers(oldB, newB) {
  const oldNums = oldB.flatMap(b => b.numbers.map(v => ({ value: v, ctx: b.text })));
  const newNums = newB.flatMap(b => b.numbers.map(v => ({ value: v, ctx: b.text })));
  const oc = valueCounts(oldNums), nc = valueCounts(newNums);
  const added = [], removed = [];
  for (const [v, n] of nc) {
    const d = n - (oc.get(v) || 0);
    if (d > 0) added.push(...newNums.filter(x => x.value === v).slice(0, d));
  }
  for (const [v, n] of oc) {
    const d = n - (nc.get(v) || 0);
    if (d > 0) removed.push(...oldNums.filter(x => x.value === v).slice(0, d));
  }
  return { added, removed };
}
function diffFormulas(oldB, newB) {
  const oldF = oldB.flatMap(b => b.formulas.map(v => ({ value: v, ctx: b.text })));
  const newF = newB.flatMap(b => b.formulas.map(v => ({ value: v, ctx: b.text })));
  const oc = valueCounts(oldF), nc = valueCounts(newF);
  const added = [], removed = [];
  for (const [v, n] of nc) {
    const d = n - (oc.get(v) || 0);
    if (d > 0) added.push(...newF.filter(x => x.value === v).slice(0, d));
  }
  for (const [v, n] of oc) {
    const d = n - (nc.get(v) || 0);
    if (d > 0) removed.push(...oldF.filter(x => x.value === v).slice(0, d));
  }
  return { added, removed };
}
function conclusionBlocks(blocks) {
  return blocks.filter(b =>
    b.kind === 'note' ||
    /结论|小结|要点|记住|一句话|核心|所以|因此|可见|由此|总之|这说明/.test(b.text)
  );
}
function titleOf(html, rootSel, sel) {
  const doc = new JSDOM(html).window.document;
  const root = doc.querySelector(rootSel);
  const el = root?.querySelector(sel);
  return norm(el?.textContent || '');
}
function mdInline(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

const report = {
  generated_at: new Date().toISOString(),
  first_source: FIRST,
  v21_source: V21,
  lessons: [],
  numeric_changes: [],
  formula_changes: [],
  conclusion_changes: [],
  title_changes: [],
  summary: {},
};

for (const id of LESSONS) {
  const firstFile = path.join(FIRST, `${id}.html`);
  const v21File = path.join(V21, `${id}.html`);
  if (!fs.existsSync(firstFile)) fail(`第一版缺 ${id}`);
  if (!fs.existsSync(v21File)) fail(`2.1 缺 ${id}`);
  const firstHtml = fs.readFileSync(firstFile, 'utf8');
  const v21Html = fs.readFileSync(v21File, 'utf8');
  const oldB = collectBlocks(firstHtml, 'section.lesson', `first/${id}`);
  const newB = collectBlocks(v21Html, 'article.lesson', `v21/${id}`);

  const oldTitle = titleOf(firstHtml, 'section.lesson', 'header.lesson-head h2').replace(/^PDFL0-\d+\s*/, '');
  const newTitle = titleOf(v21Html, 'article.lesson', 'header.lesson-head h1');
  if (oldTitle !== newTitle) {
    report.title_changes.push({ lesson: id, old: oldTitle, new: newTitle });
  }

  const aligned = align(oldB, newB);
  const diffs = [];
  for (const a of aligned) {
    if (a.type === 'pair') {
      if (a.old.text === a.new.text) continue;
      const type = classify(a.old, a.new, a.s);
      const nums = diffNumbers([a.old], [a.new]);
      const forms = diffFormulas([a.old], [a.new]);
      diffs.push({
        type,
        similarity: Number(a.s.toFixed(3)),
        old: a.old.text,
        new: a.new.text,
        old_kind: a.old.kind,
        new_kind: a.new.kind,
        numeric_added: nums.added.map(x => x.value),
        numeric_removed: nums.removed.map(x => x.value),
        formula_added: forms.added.map(x => x.value),
        formula_removed: forms.removed.map(x => x.value),
      });
    } else if (a.type === 'removed') {
      diffs.push({ type: '删除', similarity: 0, old: a.old.text, new: '', old_kind: a.old.kind, new_kind: '' });
    } else {
      diffs.push({ type: '新增', similarity: 0, old: '', new: a.new.text, old_kind: '', new_kind: a.new.kind });
    }
  }

  const nums = diffNumbers(oldB, newB);
  const forms = diffFormulas(oldB, newB);
  const uniqueOld = new Set(oldB.flatMap(b => b.numbers));
  const uniqueNew = new Set(newB.flatMap(b => b.numbers));
  const uniqueAdded = [...uniqueNew].filter(v => !uniqueOld.has(v));
  const uniqueRemoved = [...uniqueOld].filter(v => !uniqueNew.has(v));
  const uniqueAddedCtx = uniqueAdded.map(v => ({ value: v, context: (newB.find(b => b.numbers.includes(v)) || {}).text || '' }));
  const uniqueRemovedCtx = uniqueRemoved.map(v => ({ value: v, context: (oldB.find(b => b.numbers.includes(v)) || {}).text || '' }));
  for (const x of nums.added) report.numeric_changes.push({ lesson: id, change: '新增', value: x.value, context: x.ctx });
  for (const x of nums.removed) report.numeric_changes.push({ lesson: id, change: '删除', value: x.value, context: x.ctx });
  for (const x of forms.added) report.formula_changes.push({ lesson: id, change: '新增', value: x.value, context: x.ctx });
  for (const x of forms.removed) report.formula_changes.push({ lesson: id, change: '删除', value: x.value, context: x.ctx });

  const oldC = conclusionBlocks(oldB), newC = conclusionBlocks(newB);
  const usedNew = new Set();
  for (const c of oldC) {
    let best = null, bestS = 0;
    for (let j = 0; j < newC.length; j++) {
      if (usedNew.has(j)) continue;
      const s = sim(c, newC[j]);
      if (s > bestS) { bestS = s; best = j; }
    }
    if (best !== null && bestS >= 0.55) {
      usedNew.add(best);
      if (newC[best].text !== c.text) {
        report.conclusion_changes.push({ lesson: id, type: '结论改写', similarity: Number(bestS.toFixed(3)), old: c.text, new: newC[best].text });
      }
    } else {
      report.conclusion_changes.push({ lesson: id, type: '结论缺失/改写', similarity: Number(bestS.toFixed(3)), old: c.text, new: '' });
    }
  }
  for (let j = 0; j < newC.length; j++) {
    if (!usedNew.has(j)) report.conclusion_changes.push({ lesson: id, type: '新增结论', similarity: 0, old: '', new: newC[j].text });
  }

  const headingDiffs = diffs.filter(d => d.type.includes('标题'));
  report.lessons.push({
    id,
    old_title: oldTitle,
    new_title: newTitle,
    old_blocks: oldB.length,
    new_blocks: newB.length,
    diff_items: diffs.length,
    numeric_added: nums.added.length,
    numeric_removed: nums.removed.length,
    unique_numeric_added: uniqueAdded.length,
    unique_numeric_removed: uniqueRemoved.length,
    unique_numeric_added_values: uniqueAddedCtx,
    unique_numeric_removed_values: uniqueRemovedCtx,
    formula_added: forms.added.length,
    formula_removed: forms.removed.length,
    conclusion_changes: report.conclusion_changes.filter(x => x.lesson === id).length,
    title_changed: oldTitle !== newTitle,
    heading_diffs: headingDiffs.length,
    diffs,
  });
}

const pilotCheck = [];
for (const id of ['L0-01', 'L0-02', 'L0-03']) {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/vol01', `${id}.json`), 'utf8'));
  const v21Html = fs.readFileSync(path.join(V21, `${id}.html`), 'utf8');
  const blocks = collectBlocks(v21Html, 'article.lesson', `v21-pilot/${id}`);
  const text = blocks.map(b => b.text).join(' ');
  const marks = cfg.marks.map(m => ({
    anchor: m.anchor,
    text: m.text,
    present: text.includes(m.text),
  }));
  const rawDoc = new JSDOM(v21Html).window.document;
  const art = rawDoc.querySelector('article.lesson');
  pilotCheck.push({
    lesson: id,
    marks,
    marks_present: marks.filter(m => m.present).length,
    marks_total: marks.length,
    v21_ex_blocks: art ? art.querySelectorAll('.ex').length : 0,
    v21_example_labels: art ? (art.textContent.match(/算例/g) || []).length : 0,
    first_edition_examples: (cfg.examples || []).length,
  });
}

const lessonsWithDiff = report.lessons.filter(x => x.diff_items > 0 || x.title_changed).length;
const diffTotal = report.lessons.reduce((a, x) => a + x.diff_items, 0);
const numericTotal = report.numeric_changes.length;
const formulaTotal = report.formula_changes.length;
const conclusionTotal = report.conclusion_changes.length;
const uniqueNumericAdded = report.lessons.reduce((a, x) => a + x.unique_numeric_added, 0);
const uniqueNumericRemoved = report.lessons.reduce((a, x) => a + x.unique_numeric_removed, 0);
report.pilot_check = pilotCheck;
report.summary = {
  lessons_total: LESSONS.length,
  lessons_with_diff: lessonsWithDiff,
  diff_items_total: diffTotal,
  numeric_changes_total: numericTotal,
  unique_numeric_added: uniqueNumericAdded,
  unique_numeric_removed: uniqueNumericRemoved,
  unique_numeric_total: uniqueNumericAdded + uniqueNumericRemoved,
  formula_changes_total: formulaTotal,
  conclusion_changes_total: conclusionTotal,
  critical_items_total: numericTotal + conclusionTotal,
  title_changes_total: report.title_changes.length,
  pilot_marks_present: pilotCheck.reduce((a, x) => a + x.marks_present, 0),
  pilot_marks_total: pilotCheck.reduce((a, x) => a + x.marks_total, 0),
  lessons: report.lessons.map(x => ({
    id: x.id,
    title_changed: x.title_changed,
    diff_items: x.diff_items,
    numeric: x.numeric_added + x.numeric_removed,
    unique_numeric: x.unique_numeric_added + x.unique_numeric_removed,
    formula: x.formula_added + x.formula_removed,
    conclusion: x.conclusion_changes,
  })),
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'v21-diff.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

const md = [];
md.push('# 2.1 小版本 vs 第一版源文：逐节差异清单');
md.push('');
md.push(`生成时间：${report.generated_at}`);
md.push('');
md.push('## 汇总');
md.push('');
md.push(`- 课节：${LESSONS.length}`);
md.push(`- 有差异课节：${lessonsWithDiff} / ${LESSONS.length}`);
md.push(`- 块级差异条数：${diffTotal}`);
md.push(`- 数值变化条数（出现级）：${numericTotal}`);
md.push(`- 数值变化（去重值）：新增 ${uniqueNumericAdded} / 删除 ${uniqueNumericRemoved} / 合计 ${uniqueNumericAdded + uniqueNumericRemoved}`);
md.push(`- 公式变化条数：${formulaTotal}`);
md.push(`- 结论类变化条数：${conclusionTotal}`);
md.push(`- 数值或结论类合计（出现级）：${numericTotal + conclusionTotal}`);
md.push(`- 试点 9 处勾画在 2.1 中可逐字命中：${pilotCheck.reduce((a, x) => a + x.marks_present, 0)} / ${pilotCheck.reduce((a, x) => a + x.marks_total, 0)}`);
md.push('');
md.push('## 试点锚点 / 算例在 2.1 中的可迁移性');
md.push('');
md.push('| 课节 | 勾画命中 | 2.1 `.ex` 练习块 | 2.1 “算例”标签 | 第一版算例 |');
md.push('|---|---:|---:|---:|---:|');
for (const x of pilotCheck) md.push(`| ${x.lesson} | ${x.marks_present}/${x.marks_total} | ${x.v21_ex_blocks} | ${x.v21_example_labels} | ${x.first_edition_examples} |`);
md.push('');
for (const x of pilotCheck) {
  const miss = x.marks.filter(m => !m.present);
  if (miss.length) md.push(`- ${x.lesson} 未逐字命中：${miss.map(m => `\`${m.anchor}\`「${m.text}」`).join('；')}`);
}
md.push('');
md.push('## 逐节汇总');
md.push('');
md.push('| 课节 | 标题变化 | 块级差异 | 数值增删（出现级） | 数值增删（去重） | 公式增删 | 结论变化 |');
md.push('|---|---|---:|---:|---:|---:|---:|');
for (const x of report.summary.lessons) {
  md.push(`| ${x.id} | ${x.title_changed ? '是' : '否'} | ${x.diff_items} | ${x.numeric} | ${x.unique_numeric} | ${x.formula} | ${x.conclusion} |`);
}
md.push('');
if (report.title_changes.length) {
  md.push('## 标题变化');
  md.push('');
  md.push('| 课节 | 第一版标题 | 2.1 标题 |');
  md.push('|---|---|---|');
  for (const x of report.title_changes) md.push(`| ${x.lesson} | ${mdInline(x.old)} | ${mdInline(x.new)} |`);
  md.push('');
}
md.push('## 数值变化（去重值，逐条）');
md.push('');
md.push('同一课节内同一数值只列一次；出现级完整上下文见 `v21-diff.json` 的 `numeric_changes`。');
md.push('');
md.push('| 课节 | 增删 | 数值 | 首次出现上下文 |');
md.push('|---|---|---:|---|');
for (const lesson of report.lessons) {
  for (const x of lesson.unique_numeric_added_values) md.push(`| ${lesson.id} | 新增 | ${mdInline(x.value)} | ${mdInline(x.context).slice(0, 300)} |`);
  for (const x of lesson.unique_numeric_removed_values) md.push(`| ${lesson.id} | 删除 | ${mdInline(x.value)} | ${mdInline(x.context).slice(0, 300)} |`);
}
md.push('');
md.push('## 结论类变化（逐条）');
md.push('');
md.push('| 课节 | 类型 | 相似度 | 第一版 | 2.1 |');
md.push('|---|---|---:|---|---|');
for (const x of report.conclusion_changes) {
  md.push(`| ${x.lesson} | ${x.type} | ${x.similarity} | ${mdInline(x.old).slice(0, 400)} | ${mdInline(x.new).slice(0, 400)} |`);
}
md.push('');
md.push('## 块级差异（逐节）');
md.push('');
for (const lesson of report.lessons) {
  md.push(`### ${lesson.id} ${lesson.old_title} → ${lesson.new_title}`);
  md.push('');
  md.push(`块数：第一版 ${lesson.old_blocks} / 2.1 ${lesson.new_blocks}；差异 ${lesson.diff_items} 条。`);
  md.push('');
  if (!lesson.diffs.length) {
    md.push('无块级差异。');
    md.push('');
    continue;
  }
  md.push('<details><summary>展开差异</summary>');
  md.push('');
  md.push('| 类型 | 相似度 | 第一版 | 2.1 |');
  md.push('|---|---:|---|---|');
  for (const d of lesson.diffs) {
    md.push(`| ${mdInline(d.type)} | ${d.similarity} | ${mdInline(d.old).slice(0, 500)} | ${mdInline(d.new).slice(0, 500)} |`);
  }
  md.push('');
  md.push('</details>');
  md.push('');
}
fs.writeFileSync(path.join(OUT, 'v21-diff.md'), md.join('\n') + '\n', 'utf8');

console.log('diff v21 ok');
console.log(`  课节 ${LESSONS.length} · 有差异 ${lessonsWithDiff} · 块级差异 ${diffTotal}`);
console.log(`  数值变化 ${numericTotal}（去重 ${uniqueNumericAdded + uniqueNumericRemoved}） · 公式变化 ${formulaTotal} · 结论类 ${conclusionTotal}`);
console.log(`  试点勾画命中 ${pilotCheck.reduce((a, x) => a + x.marks_present, 0)}/${pilotCheck.reduce((a, x) => a + x.marks_total, 0)}`);
console.log(`  输出 ${path.join(OUT, 'v21-diff.json')} / ${path.join(OUT, 'v21-diff.md')}`);
