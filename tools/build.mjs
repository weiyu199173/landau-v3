#!/usr/bin/env node
/**
 * 第三版三栏构建器。
 * - 硬校验 glossary/sources.json、terms.json、claims.json 与 content/vol01/*.json
 * - 从 src/vol01 的逐字底本装配正文，正文文字不改
 * - 公式在构建期用 KaTeX 预渲染，关闭 JS 仍可读
 * - 输出 samples/three-col/vol01/{L0-XX,index}.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
// 正文基准：默认第一版（回退用）；LANDAU_EDITION=2 或第 2 卷切到第二版正文。
const VOL = Number(process.env.LANDAU_VOL || 1);
if (!Number.isInteger(VOL) || VOL < 1 || VOL > 8) {
  console.error(`BUILD FAIL: LANDAU_VOL 必须是 1…8，收到 ${process.env.LANDAU_VOL}`);
  process.exit(1);
}
const VOLS = String(VOL).padStart(2, '0');
const PREFIX = `L${VOL - 1}-`;
const ED2 = process.env.LANDAU_EDITION === '2' || VOL === 2;
const SRC = path.join(ROOT, ED2 ? `src/vol${VOLS}-ed2` : `src/vol${VOLS}`);
const CONTENT = path.join(ROOT, ED2 ? `content/vol${VOLS}-ed2` : `content/vol${VOLS}`);
const GLOSSARY = path.join(ROOT, 'glossary');
const OUT = path.join(ROOT, ED2 ? `samples/three-col/vol${VOLS}-ed2` : `samples/three-col/vol${VOLS}`);
const LESSON_RE = new RegExp(`^${PREFIX}\\d{2}$`);
const ANCHOR_RE = new RegExp(`^${PREFIX}\\d{2}-a\\d{2}$`);
// 以 content 中实际存在的课节配置为准；新增一批就自动纳入构建。
const PILOT = fs.readdirSync(CONTENT)
  .filter(f => LESSON_RE.test(f.replace(/\.json$/, '')))
  .map(f => f.replace(/\.json$/, ''))
  .sort();
const LOCATOR_RE = /卷|章|篇|回|第\s*\d+\s*日|命题|Book|Chapter|Part|节/;
const MODERN_ID_RE = /ISBN|第\s*\d+\s*卷|第\s*\d+\s*期|\d+\s*[-–—]\s*\d+/;
const STANDARD_ID_RE = /(GB\/T|GB|ISO|IEC)\s*\d/;

function fail(msg) {
  console.error(`\nBUILD FAIL: ${msg}\n`);
  process.exit(1);
}
function readJson(file) {
  if (!fs.existsSync(file)) fail(`文件不存在：${file}`);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { fail(`JSON 解析失败：${file}\n${e.message}`); }
}
function requireString(obj, key, ctx) {
  if (typeof obj[key] !== 'string' || !obj[key].trim()) fail(`${ctx}: 缺少或为空字段 ${key}`);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function cssId(s) { return String(s).replace(/[^A-Za-z0-9_-]/g, '-'); }
function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

const STATUS_LABEL = {
  verified: '已核对',
  verified_definition: '释义',
  unverified_fact: '待核对',
  drafted: '草稿',
};
const STATUS_ORDER = ['verified', 'verified_definition', 'unverified_fact', 'drafted'];

// ---------- 载入 ----------
const sourcesDoc = readJson(path.join(GLOSSARY, 'sources.json'));
const termsDoc = readJson(path.join(GLOSSARY, 'terms.json'));
const claimsDoc = readJson(path.join(GLOSSARY, 'claims.json'));
const errataDoc = readJson(path.join(CONTENT, 'errata.json'));
const manifest = readJson(path.join(SRC, 'manifest.json'));

const sources = sourcesDoc.sources || [];
const terms = termsDoc.terms || [];
const claims = claimsDoc.claims || [];
const errata = errataDoc.errata || [];
const lessons = PILOT.map(id => readJson(path.join(CONTENT, `${id}.json`)));
const sourceHtml = Object.fromEntries(PILOT.map(id => [id, fs.readFileSync(path.join(SRC, `${id}.html`), 'utf8')]));
const extracted = Object.fromEntries(PILOT.map(id => [id, readJson(path.join(SRC, `${id}.terms.json`))]));

const sourcesById = new Map(sources.map(s => [s.source_id, s]));
const termsById = new Map(terms.map(t => [t.id, t]));
const claimsById = new Map(claims.map(c => [c.id, c]));
const errataById = new Map(errata.map(e => [e.id, e]));

// ---------- 校验 ----------
function validateSources() {
  if (!sources.length) fail('sources.json 为空');
  const seen = new Set();
  for (const s of sources) {
    for (const k of ['source_id', 'title', 'author', 'year', 'publisher', 'identifier', 'verification_method', 'verification_date']) {
      requireString(s, k, `来源 ${s.source_id || '?'}`);
    }
    if (typeof s.citable !== 'boolean') fail(`来源 ${s.source_id}: citable 必须是布尔值`);
    if (!['course', 'ancient', 'standard', 'modern'].includes(s.kind)) fail(`来源 ${s.source_id}: 未知 kind=${s.kind}`);
    if (seen.has(s.source_id)) fail(`来源 source_id 重复：${s.source_id}`);
    seen.add(s.source_id);
    if (s.kind === 'standard' && !STANDARD_ID_RE.test(s.identifier)) fail(`标准来源 ${s.source_id} 的 identifier 不像标准号：${s.identifier}`);
    if (s.kind === 'modern' && !MODERN_ID_RE.test(s.identifier)) fail(`现代文献 ${s.source_id} 缺卷期页或 ISBN：${s.identifier}`);
  }
}

function validateClaims() {
  if (!claims.length) fail('claims.json 为空');
  const seen = new Set();
  for (const c of claims) {
    for (const k of ['id', 'page', 'text', 'source_id', 'bucket', 'status']) requireString(c, k, `事实句 ${c.id || '?'}`);
    if (seen.has(c.id)) fail(`事实句 id 重复：${c.id}`);
    seen.add(c.id);
    const src = sourcesById.get(c.source_id);
    if (!src) fail(`事实句 ${c.id} 的 source_id 不存在：${c.source_id}`);
    if (!src.identifier.trim()) fail(`事实句 ${c.id} 的来源 ${src.source_id} 缺 identifier`);
    if (!STATUS_ORDER.includes(c.status)) fail(`事实句 ${c.id} 状态非法：${c.status}`);
    if (c.term_id && !termsById.has(c.term_id)) fail(`事实句 ${c.id} 的 term_id 不存在：${c.term_id}`);
    if (c.bucket === 'course-text') {
      if (c.source_id !== 'src.course-text') fail(`事实句 ${c.id} 属于本课正文桶，却挂了 ${c.source_id}`);
      const forbidden = [
        [/《|》/, '书名号'],
        [/[A-Za-z]{2,}/, '拉丁专名'],
        [/[\u4e00-\u9fa5]{2,4}\s*[（(]?\s*\d{3,4}\s*[)）]?/, '人名+年份'],
        [/约\s*\d+\s*年/, '“约 N 年”'],
        [/在\s*\d+\s*年/, '“在 N 年”'],
        [/(年级|册次|第\s*\d+\s*章|第\s*\d+\s*节|章\s*\d+|节\s*\d+|第\s*\d+\s*课)/, '教材定位词'],
      ];
      for (const [re, name] of forbidden) {
        if (re.test(c.text)) fail(`本课正文事实句 ${c.id} 含禁用成分（${name}）：${c.text}`);
      }
    }
    for (const m of c.text.matchAll(/《([^》]+)》/g)) {
      const work = m[1];
      const hit = sources.some(s => s.title.includes(work) || s.work_title === work);
      if (!hit) fail(`事实句 ${c.id} 提到《${work}》，但 sources.json 未登记该著作`);
    }
    if (src.kind === 'ancient') {
      if (!c.grade) fail(`事实句 ${c.id} 引古籍但缺 grade`);
      if (c.status === 'verified') {
        if (!src.citable) fail(`事实句 ${c.id} 标 verified，但来源 ${src.source_id} citable=false`);
        if (c.grade !== '粗定位' && !LOCATOR_RE.test(src.identifier)) {
          fail(`事实句 ${c.id} 引古籍但定位不到卷/章，且未标 grade=粗定位：${src.identifier}`);
        }
      }
    }
    if (src.kind === 'standard' && !STANDARD_ID_RE.test(src.identifier)) {
      fail(`事实句 ${c.id} 引标准，但 identifier 不是标准号：${src.identifier}`);
    }
    if (c.status === 'verified' && !src.citable) {
      fail(`事实句 ${c.id} 标 verified，但来源 ${src.source_id} citable=false`);
    }
  }
}

function validateTerms() {
  if (!terms.length) fail('terms.json 为空');
  const seen = new Set();
  const anchorSeen = new Set();
  for (const t of terms) {
    for (const k of ['id', 'term', 'en', 'status']) requireString(t, k, `词条 ${t.id || '?'}`);
    if (seen.has(t.id)) fail(`词条 id 重复：${t.id}`);
    seen.add(t.id);
    if (!STATUS_ORDER.includes(t.status)) fail(`词条 ${t.id} 状态非法：${t.status}`);
    if (t.status === 'verified') {
      if (!t.source_id) fail(`词条 ${t.id} 标 verified 但 source_id 为空`);
      const src = sourcesById.get(t.source_id);
      if (!src) fail(`词条 ${t.id} 的 source_id 不存在：${t.source_id}`);
      if (!src.citable) fail(`词条 ${t.id} 标 verified，但来源 ${src.source_id} citable=false`);
      if (!src.identifier.trim()) fail(`词条 ${t.id} 的来源缺 identifier`);
      if (!['精确定位', '粗定位'].includes(t.grade)) fail(`词条 ${t.id} 标 verified 但 grade 非法：${t.grade}`);
      if (src.kind === 'ancient' && t.grade !== '粗定位' && !LOCATOR_RE.test(src.identifier)) {
        fail(`词条 ${t.id} 引古籍但定位不到卷/章，且未标粗定位：${src.identifier}`);
      }
      if (!t.history_html || !t.history_html.trim()) fail(`词条 ${t.id} 标 verified 但没有来历`);
      if (!Array.isArray(t.claim_ids) || t.claim_ids.length === 0) fail(`词条 ${t.id} 标 verified 但没有事实句`);
      for (const cid of t.claim_ids) {
        const c = claimsById.get(cid);
        if (!c) fail(`词条 ${t.id} 引用不存在的事实句：${cid}`);
        if (c.source_id !== t.source_id) fail(`词条 ${t.id} 与事实句 ${cid} 的来源不一致`);
      }
    } else if (t.status === 'verified_definition') {
      if (t.source_id) fail(`词条 ${t.id} 是通用释义，不应有 source_id`);
      if (t.history_html) fail(`词条 ${t.id} 是通用释义，不应有历史归属`);
      if (Array.isArray(t.claim_ids) && t.claim_ids.length) fail(`词条 ${t.id} 是通用释义，不应挂事实句`);
      if (!Array.isArray(t.anchors) || !t.anchors.length) fail(`词条 ${t.id} 是通用释义但没有勾画锚点`);
    } else if (t.status === 'drafted') {
      if (t.source_id) fail(`草稿词条 ${t.id} 不应有 source_id`);
      if (Array.isArray(t.anchors) && t.anchors.length) fail(`草稿词条 ${t.id} 不应上页（anchors 非空）`);
      if (Array.isArray(t.pages) && t.pages.length) fail(`草稿词条 ${t.id} 不应有 pages`);
    }
    for (const a of t.anchors || []) {
      // 词条库跨卷共用：锚点按自身卷号校验，不能拿当前卷前缀卡别的卷。
      if (!/^L\d-\d{2}-a\d{2}$/.test(a)) fail(`词条 ${t.id} 的锚点格式非法：${a}`);
      const page = a.slice(0, 5);
      if (!Array.isArray(t.pages) || !t.pages.includes(page)) fail(`词条 ${t.id} 的锚点 ${a} 与 pages 不一致`);
      if (anchorSeen.has(a)) fail(`锚点重复：${a}`);
      anchorSeen.add(a);
    }
  }
}

function validateCoverage() {
  for (const page of PILOT) {
    for (const x of extracted[page].terms) {
      const t = terms.find(t => ((t.term === x.term && t.en === x.en) || (t.aliases || []).includes(x.term)) && t.pages.includes(page));
      if (!t) fail(`${page} 的源词条「${x.term}」未并入 glossary/terms.json`);
      if (!t.anchors.some(a => a.startsWith(page + '-'))) fail(`词条「${t.term}」在 ${page} 没有挂锚`);
    }
  }
}

function validateLessons() {
  for (const lesson of lessons) {
    if (!PILOT.includes(lesson.id)) fail(`试点配置出现未知课节：${lesson.id}`);
    for (const k of ['id', 'title', 'chapter', 'source', 'source_anchor']) requireString(lesson, k, `课节 ${lesson.id}`);
    if (!Array.isArray(lesson.page_anchors) || !lesson.page_anchors.length) fail(`${lesson.id}: page_anchors 为空`);
    if (!Array.isArray(lesson.marks) || !lesson.marks.length) fail(`${lesson.id}: marks 为空`);
    if (new Set(lesson.page_anchors).size !== lesson.page_anchors.length) fail(`${lesson.id}: page_anchors 重复`);
    if (lesson.page_anchors.length !== lesson.marks.length) fail(`${lesson.id}: page_anchors 与 marks 数量不一致`);
    for (const a of lesson.page_anchors) if (!ANCHOR_RE.test(a)) fail(`${lesson.id}: 锚点格式非法 ${a}`);
    for (const m of lesson.marks) {
      for (const k of ['anchor', 'term_id', 'text']) requireString(m, k, `${lesson.id} 勾画`);
      if (!lesson.page_anchors.includes(m.anchor)) fail(`${lesson.id}: mark 锚点 ${m.anchor} 不在 PAGE_ANCHORS`);
      const t = termsById.get(m.term_id);
      if (!t) fail(`${lesson.id}: mark 的 term_id 不存在 ${m.term_id}`);
      if (!t.anchors.includes(m.anchor)) fail(`${lesson.id}: 词条 ${t.id} 未登记锚点 ${m.anchor}`);
      if (!t.pages.includes(lesson.id)) fail(`${lesson.id}: 词条 ${t.id} 的 pages 缺本页`);
      if (m.nth !== undefined && (!Number.isInteger(m.nth) || m.nth < 0)) fail(`${lesson.id}: mark nth 非法`);
    }
    if (!Array.isArray(lesson.examples) || !lesson.examples.length) fail(`${lesson.id}: examples 为空`);
    for (const e of lesson.examples) {
      const required = e.mode === 'insert'
        ? ['id', 'title', 'source_id', 'source_note']
        : ['id', 'title_contains', 'source_id', 'source_note'];
      for (const k of required) {
        if (k === 'source_id' && e.self) continue;
        requireString(e, k, `${lesson.id} 算例`);
      }
      if (typeof e.self !== 'boolean') fail(`${lesson.id}/${e.id}: self 必须是布尔值`);
      if (e.self) {
        if (e.source_id) fail(`${lesson.id}/${e.id}: 自拟算例不应有 source_id`);
      } else {
        const src = sourcesById.get(e.source_id);
        if (!src) fail(`${lesson.id}/${e.id}: source_id 不存在 ${e.source_id}`);
        if (!src.citable) fail(`${lesson.id}/${e.id}: 来源 ${src.source_id} citable=false，不能作为算例出处`);
      }
      if (!Array.isArray(e.parts) || e.parts.length !== 4) fail(`${lesson.id}/${e.id}: 算例必须是四段式`);
      const parts = e.parts.map(p => p.part);
      for (const p of ['model', 'solve', 'dimension', 'check']) if (!parts.includes(p)) fail(`${lesson.id}/${e.id}: 缺四段式部件 ${p}`);
      for (const p of e.parts) {
        if (p.html !== undefined) {
          requireString(p, 'html', `${lesson.id}/${e.id} 算例段 ${p.part}`);
        } else if (p.paragraphs) {
          if (!Array.isArray(p.paragraphs) || !p.paragraphs.length) fail(`${lesson.id}/${e.id}: 段落配置为空`);
        } else if (p.dim !== undefined) {
          if (![0, 1].includes(p.dim)) fail(`${lesson.id}/${e.id}: dim 只能是 0 或 1`);
        } else {
          fail(`${lesson.id}/${e.id}: 四段式部件既无 paragraphs、html 也无 dim`);
        }
      }
    }
    for (const id of lesson.errata || []) {
      if (!errataById.has(id)) fail(`${lesson.id}: 引用了不存在的勘误 ${id}`);
      if (errataById.get(id).page !== lesson.id) fail(`${lesson.id}: 勘误 ${id} 的 page 不匹配`);
    }
  }
  // 自拟占比
  const allExamples = lessons.flatMap(l => l.examples.map(e => ({ ...e, page: l.id })));
  const selfCount = allExamples.filter(e => e.self).length;
  if (allExamples.length && selfCount / allExamples.length >= 0.10) {
    fail(`自拟算例占比 ${(selfCount / allExamples.length * 100).toFixed(1)}% ≥ 10%（${selfCount}/${allExamples.length}）`);
  }
  return { allExamples, selfCount };
}

function validateErrata() {
  const seen = new Set();
  for (const e of errata) {
    for (const k of ['id', 'page', 'title', 'locate_tex', 'original_html', 'problem_html', 'suggestion_html']) {
      requireString(e, k, `勘误 ${e.id || '?'}`);
    }
    if (seen.has(e.id)) fail(`勘误 id 重复：${e.id}`);
    seen.add(e.id);
    // 先试渲染，任何 KaTeX 错误都硬失败
    for (const k of ['original_html', 'problem_html', 'suggestion_html']) {
      renderMathFragment(e[k], `勘误 ${e.id}/${k}`);
    }
  }
}

// ---------- KaTeX ----------
function renderMathInDom(doc, ctx) {
  const walker = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent) continue;
    if (parent.closest('.katex, script, style, textarea')) continue;
    const value = node.nodeValue;
    if (!value || (!value.includes('\\(') && !value.includes('\\['))) continue;
    const re = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
    let m, last = 0, changed = false;
    const frag = doc.createDocumentFragment();
    while ((m = re.exec(value)) !== null) {
      changed = true;
      if (m.index > last) frag.appendChild(doc.createTextNode(value.slice(last, m.index)));
      const display = m[2] !== undefined;
      const tex = (display ? m[2] : m[1]).trim();
      if (!tex) fail(`${ctx}: 遇到空公式`);
      const wrap = doc.createElement('span');
      wrap.className = display ? 'katex-display-wrap' : 'katex-inline';
      wrap.setAttribute('data-tex', tex);
      try {
        wrap.innerHTML = katex.renderToString(tex, {
          displayMode: display,
          throwOnError: true,
          strict: 'ignore',
          output: 'htmlAndMathml',
        });
      } catch (e) {
        fail(`${ctx}: KaTeX 渲染失败\nTeX: ${tex}\n${e.message}`);
      }
      frag.appendChild(wrap);
      last = re.lastIndex;
    }
    if (!changed) continue;
    if (last < value.length) frag.appendChild(doc.createTextNode(value.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
}

/** 原始定界符只查可见文本：MathML 的 annotation 里会合法保留 \\[2pt] 之类的换行。 */
function rawDelimiterSnippets(html) {
  const doc = new JSDOM(`<body>${html}</body>`).window.document;
  const walker = doc.createTreeWalker(doc.body, 4);
  const hits = [];
  let n;
  while ((n = walker.nextNode())) {
    const p = n.parentElement;
    if (!p || p.closest('.katex')) continue;
    const v = n.nodeValue;
    if (v && /\\\(|\\\)|\\\[|\\\]/.test(v)) hits.push(norm(v).slice(0, 100));
  }
  return hits;
}
function assertNoRawDelimiters(html, ctx) {
  const hits = rawDelimiterSnippets(html);
  if (hits.length) fail(`${ctx}: 渲染后仍残留原始 LaTeX 定界符：${hits[0]}`);
}
/** 直接在已渲染的 DOM 上查残留，避免把整页 KaTeX 结果再解析一遍（26 节时曾把内存顶到 4.5 GB）。 */
function assertNoRawInDom(root, ctx) {
  const walker = root.ownerDocument.createTreeWalker(root, 4);
  let n;
  while ((n = walker.nextNode())) {
    const p = n.parentElement;
    if (!p || p.closest('.katex')) continue;
    const v = n.nodeValue;
    if (v && /\\\(|\\\)|\\\[|\\\]/.test(v)) fail(`${ctx}: 渲染后仍残留原始 LaTeX 定界符：${norm(v).slice(0, 100)}`);
  }
}

const mathFragmentCache = new Map();
function renderMathFragment(html, ctx) {
  if (mathFragmentCache.has(html)) return mathFragmentCache.get(html);
  const dom = new JSDOM(`<body>${html}</body>`);
  renderMathInDom(dom.window.document, ctx);
  const out = dom.window.document.body.innerHTML;
  assertNoRawDelimiters(out, ctx);
  mathFragmentCache.set(html, out);
  return out;
}

// ---------- 正文装配 ----------
function takeHeaderMeta(doc) {
  const head = doc.querySelector('header.lesson-head');
  if (!head) fail('底本缺 header.lesson-head');
  const clone = head.cloneNode(true);
  clone.querySelectorAll('.pdf-anchor').forEach(el => el.remove());
  const title = norm(clone.querySelector('h1, h2')?.textContent || '');
  const metaSpans = ED2
    ? [...clone.querySelectorAll('.byline > span')].map(s => norm(s.textContent))
    : [...clone.querySelectorAll('.lm > span')].map(s => norm(s.textContent));
  const hours = metaSpans.find(x => x.includes('学时')) || '';
  const prereq = metaSpans.find(x => x.startsWith('前置')) || '';
  return { title, hours, prereq };
}

function stripNonBody(doc, lesson) {
  doc.querySelector('a.anch')?.remove();
  // 第二版把导语句放在 header.standfirst 里；先移到正文再删 header。
  const head = doc.querySelector('header.lesson-head');
  const standfirst = head?.querySelector('.standfirst');
  if (standfirst && head.parentElement) head.parentElement.insertBefore(standfirst, head.nextSibling);
  head?.remove();
  doc.querySelector('nav.lesson-nav')?.remove();
  for (const h3 of [...doc.querySelectorAll('h3')]) {
    if (h3.textContent.includes('新概念注解')) {
      const next = h3.nextElementSibling;
      if (next && next.classList.contains('terms')) next.remove();
      h3.remove();
    }
  }
}

function insertMarks(doc, lesson) {
  for (const m of lesson.marks) {
    const term = termsById.get(m.term_id);
    const walker = doc.createTreeWalker(doc.body, 4);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let seen = 0, done = false;
    for (const node of nodes) {
      const parent = node.parentElement;
      if (!parent) continue;
      if (parent.closest('.katex, .tex, .mk, script, style, header, nav, .terms, .errata')) continue;
      const value = node.nodeValue;
      if (!value || value.includes('\\(') || value.includes('\\[')) continue;
      let from = 0;
      while (true) {
        const idx = value.indexOf(m.text, from);
        if (idx < 0) break;
        if (seen === (m.nth || 0)) {
          const a = doc.createElement('a');
          a.className = 'mk';
          a.id = m.anchor;
          a.setAttribute('data-anchor', m.anchor);
          a.setAttribute('data-term-id', m.term_id);
          a.setAttribute('data-status', term.status);
          a.setAttribute('href', `#glossary-${term.id}`);
          a.textContent = m.text;
          const frag = doc.createDocumentFragment();
          if (idx > 0) frag.appendChild(doc.createTextNode(value.slice(0, idx)));
          frag.appendChild(a);
          if (idx + m.text.length < value.length) frag.appendChild(doc.createTextNode(value.slice(idx + m.text.length)));
          node.parentNode.replaceChild(frag, node);
          done = true;
          break;
        }
        seen++;
        from = idx + m.text.length;
      }
      if (done) break;
    }
    if (!done) fail(`${lesson.id}: 找不到勾画文本「${m.text}」（anchor ${m.anchor}）`);
  }
}

function exampleSourceLine(doc, cfg) {
  const src = cfg.source_id ? sourcesById.get(cfg.source_id) : null;
  const exSource = doc.createElement('div');
  exSource.className = 'ex-source';
  exSource.innerHTML = `<span class="badge ${cfg.self ? 'badge-unverified_fact' : 'badge-verified'}">${cfg.self ? '自拟' : '真实出处'}</span>` +
    (src ? ` <span>来源：${esc(src.title)} · ${esc(src.identifier)}</span>` : '') +
    ` <span class="ex-note">${esc(cfg.source_note)}</span>`;
  return exSource;
}

/** 第二版正文没有 .example 块：按配置在指定公式后插入四段式算例。 */
function insertAuthoredExample(doc, lesson, cfg) {
  const sec = doc.createElement('section');
  sec.className = 'example';
  sec.setAttribute('data-example-id', cfg.id);
  sec.setAttribute('data-self', String(cfg.self));
  if (cfg.source_id) sec.setAttribute('data-source-id', cfg.source_id);
  sec.setAttribute('data-source-kind', cfg.kind || '');

  const title = doc.createElement('div');
  title.className = 'et';
  title.textContent = cfg.title;
  sec.appendChild(title);
  sec.appendChild(exampleSourceLine(doc, cfg));

  for (const part of cfg.parts) {
    const block = doc.createElement('section');
    block.className = 'ex-part';
    block.setAttribute('data-part', part.part);
    const label = doc.createElement('div');
    label.className = 'ex-part-label';
    label.textContent = part.label;
    block.appendChild(label);
    const body = doc.createElement('div');
    body.className = 'ex-body';
    body.innerHTML = part.html;
    block.appendChild(body);
    sec.appendChild(block);
  }
  if (sec.querySelectorAll(':scope > .ex-part').length !== 4) fail(`${lesson.id}/${cfg.id}: 期望四段式`);

  if (cfg.before_heading) {
    const h = [...doc.querySelectorAll('h2')].find(el => norm(el.textContent).includes(cfg.before_heading));
    if (!h) fail(`${lesson.id}/${cfg.id}: 找不到算例挂载标题 ${cfg.before_heading}`);
    h.before(sec);
    return;
  }
  let target = null;
  if (cfg.after_tex) {
    const tex = [...doc.querySelectorAll('.tex')].find(el => norm(el.textContent).includes(cfg.after_tex));
    if (!tex) fail(`${lesson.id}/${cfg.id}: 找不到算例挂载公式 ${cfg.after_tex}`);
    target = tex.closest('.eq') || tex;
  } else if (cfg.after_heading) {
    target = [...doc.querySelectorAll('h2')].find(el => norm(el.textContent).includes(cfg.after_heading)) || null;
    if (!target) fail(`${lesson.id}/${cfg.id}: 找不到算例挂载标题 ${cfg.after_heading}`);
  }
  if (!target) target = doc.querySelector('.eq') || doc.querySelector('h2');
  if (!target) fail(`${lesson.id}/${cfg.id}: 正文里没有可挂载算例的位置`);
  target.after(sec);
}

function transformExamples(doc, lesson) {
  const examples = [...doc.querySelectorAll('.example')];
  for (const cfg of lesson.examples) {
    if (cfg.mode === 'insert') {
      insertAuthoredExample(doc, lesson, cfg);
      continue;
    }
    const example = examples.find(el => norm(el.querySelector('.et')?.textContent || '').includes(cfg.title_contains));
    if (!example) fail(`${lesson.id}: 找不到算例「${cfg.title_contains}」`);
    example.setAttribute('data-example-id', cfg.id);
    example.setAttribute('data-self', String(cfg.self));
    if (cfg.source_id) example.setAttribute('data-source-id', cfg.source_id);
    example.setAttribute('data-source-kind', cfg.kind || '');

    example.insertBefore(exampleSourceLine(doc, cfg), example.querySelector('.et')?.nextSibling || null);

    const ps = [...example.children].filter(el => el.tagName === 'P');
    const dim = [...example.children].find(el => el.classList.contains('dim'));
    if (!dim) fail(`${lesson.id}/${cfg.id}: 算例缺 .dim`);
    const dimHtml = dim.innerHTML;
    const marker = '<b>合理性：</b>';
    const cut = dimHtml.indexOf(marker);
    if (cut < 0) fail(`${lesson.id}/${cfg.id}: .dim 中找不到“合理性：”`);
    const dimPart = dimHtml.slice(0, cut);
    const checkPart = dimHtml.slice(cut + marker.length);
    ps.forEach(p => p.remove());
    dim.remove();

    for (const part of cfg.parts) {
      const sec = doc.createElement('section');
      sec.className = 'ex-part';
      sec.setAttribute('data-part', part.part);
      const label = doc.createElement('div');
      label.className = 'ex-part-label';
      label.textContent = part.label;
      sec.appendChild(label);
      if (part.paragraphs) {
        for (const i of part.paragraphs) {
          if (!ps[i]) fail(`${lesson.id}/${cfg.id}: 段落索引越界 ${i}`);
          sec.appendChild(ps[i]);
        }
      } else if (part.dim === 0) {
        const d = doc.createElement('div');
        d.className = 'dim';
        d.innerHTML = dimPart;
        sec.appendChild(d);
      } else if (part.dim === 1) {
        const d = doc.createElement('div');
        d.className = 'dim';
        d.innerHTML = '<b>合理性：</b>' + checkPart;
        sec.appendChild(d);
      }
      example.appendChild(sec);
    }
    const n = example.querySelectorAll(':scope > .ex-part').length;
    if (n !== 4) fail(`${lesson.id}/${cfg.id}: 期望四段式，实际 ${n} 段`);
  }
}

function insertErrata(doc, lesson) {
  let n = 0;
  for (const id of lesson.errata || []) {
    const e = errataById.get(id);
    n++;
    const tex = [...doc.querySelectorAll('.tex')].find(el => el.textContent.includes(e.locate_tex));
    if (!tex) fail(`${lesson.id}: 勘误 ${e.id} 找不到定位公式 ${e.locate_tex}`);
    const sup = doc.createElement('sup');
    sup.className = 'errata-mark';
    sup.innerHTML = `<a href="#${cssId(e.id)}" title="${esc(e.title)}">[勘误 ${n}]</a>`;
    tex.after(sup);
  }
  if (!n) return;
  const section = doc.createElement('section');
  section.className = 'errata';
  section.id = 'errata';
  const cards = (lesson.errata || []).map((id, i) => {
    const e = errataById.get(id);
    return `<article class="errata-card" id="${cssId(e.id)}" data-errata-id="${esc(e.id)}">
      <div class="errata-head"><span class="badge badge-errata">勘误 ${i + 1}</span><b>${esc(e.title)}</b></div>
      <p><b>原文：</b>${e.original_html}</p>
      <p><b>问题：</b>${e.problem_html}</p>
      <p><b>建议：</b>${e.suggestion_html}</p>
      <p class="errata-note">正文一字未改；此处只加标记与校读意见。</p>
    </article>`;
  }).join('\n');
  section.innerHTML = `<h3>勘误</h3>${cards}`;
  const flash = doc.querySelector('.flash');
  if (flash) flash.before(section);
  else doc.querySelector('section.lesson')?.appendChild(section);
}

function addEquationConditions(doc) {
  for (const core of doc.querySelectorAll('.core[data-cond]')) {
    const cond = core.getAttribute('data-cond');
    if (!cond) continue;
    const div = doc.createElement('div');
    div.className = 'eq-cond';
    div.textContent = `条件：${cond}`;
    core.appendChild(div);
  }
}

function checkAnchors(section, lesson) {
  const mks = [...section.querySelectorAll('.mk[data-anchor]')];
  const dom = mks.map(el => el.getAttribute('data-anchor'));
  const domSet = [...dom].sort();
  const pageSet = [...lesson.page_anchors].sort();
  if (JSON.stringify(domSet) !== JSON.stringify(pageSet)) {
    fail(`${lesson.id}: DOM data-anchor 与 PAGE_ANCHORS 集合不一致\nDOM=${dom.join(',')}\nPAGE=${lesson.page_anchors.join(',')}`);
  }
  if (new Set(dom).size !== dom.length) fail(`${lesson.id}: DOM 存在重复 data-anchor`);
  if (section.querySelectorAll('.katex .mk, .tex .mk').length) fail(`${lesson.id}: .mk 落进了公式内部`);
  for (const el of mks) {
    const t = termsById.get(el.getAttribute('data-term-id'));
    if (!t) fail(`${lesson.id}: 死勾画 ${el.getAttribute('data-anchor')}`);
    if (!t.anchors.includes(el.getAttribute('data-anchor'))) fail(`${lesson.id}: 勾画 ${el.getAttribute('data-anchor')} 未登记到词条 ${t.id}`);
  }
  return mks;
}

// ---------- 文字不变校验 ----------
function mathPlaceholderClone(el, doc) {
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.pdf-anchor').forEach(x => x.remove());
  for (const x of [...clone.querySelectorAll('.tex, .katex-inline, .katex-display-wrap')]) {
    if (!x.parentElement) continue;
    if (x.parentElement.closest('.tex')) continue;
    const s = doc.createElement('span');
    s.textContent = '⟦MATH⟧';
    x.replaceWith(s);
  }
  return norm(clone.textContent);
}

function checkTextPreserved(lesson, srcHtml, articleHtml) {
  const srcDoc = new JSDOM(srcHtml).window.document;
  const srcSection = srcDoc.querySelector('section.lesson');
  if (!srcSection) fail(`${lesson.id}: 底本段缺失`);
  srcSection.querySelectorAll('header, nav, .terms').forEach(el => el.remove());
  for (const h3 of [...srcSection.querySelectorAll('h3')]) if (h3.textContent.includes('新概念注解')) h3.remove();

  const blocks = [...srcSection.querySelectorAll('p, li, h3, .key, .step > b, .flash .ft, .et, .exercise .q')]
    .map(el => mathPlaceholderClone(el, srcDoc))
    .filter(Boolean);

  const builtDoc = new JSDOM(`<body><article id="a">${articleHtml}</article></body>`).window.document;
  const article = builtDoc.getElementById('a');
  article.querySelectorAll('.lesson-head, .errata, .ex-source, .ex-part-label, .badge, .errata-mark').forEach(el => el.remove());
  const builtText = mathPlaceholderClone(article, builtDoc);

  for (const b of blocks) {
    if (!builtText.includes(b)) fail(`${lesson.id}: 正文文字未原样保留\n缺失片段：${b.slice(0, 180)}`);
  }
  return blocks.length;
}

// ---------- 面板 ----------
function badge(status) {
  return `<span class="badge badge-${status}">${STATUS_LABEL[status]}</span>`;
}

function renderClaim(c) {
  const src = sourcesById.get(c.source_id);
  return `<div class="claim" data-status="${c.status}">
    <div class="claim-head">${badge(c.status)}<span class="claim-src">${esc(src.title)} · ${esc(src.identifier)}</span></div>
    <p class="claim-text">${esc(c.text)}</p>
    ${c.grade === '粗定位' ? '<span class="grade-coarse">（粗定位）</span>' : ''}
  </div>`;
}

function renderTermCard(t, page, anchorOrder) {
  const x = extracted[page].terms.find(v => v.term === t.term && v.en === t.en)
    || extracted[page].terms.find(v => (t.aliases || []).includes(v.term) && v.en === t.en)
    || extracted[page].terms.find(v => (t.aliases || []).includes(v.term));
  if (!x) fail(`${page}: 词条 ${t.id} 找不到源注解`);
  const src = t.source_id ? sourcesById.get(t.source_id) : null;
  const def = renderMathFragment(x.definition_html, `${page}/${t.id}/定义`);
  const gloss = x.gloss_html ? `<details class="term-detail"><summary>通俗解释</summary>${renderMathFragment(x.gloss_html, `${page}/${t.id}/通俗`)}</details>` : '';
  const mis = x.misconception_html ? `<details class="term-detail"><summary>常见误解</summary>${renderMathFragment(x.misconception_html, `${page}/${t.id}/误解`)}</details>` : '';
  const tdef = renderMathFragment(x.tdef_html, `${page}/${t.id}/一句话`);
  const historyClaims = claims.filter(c => c.term_id === t.id && c.bucket === 'history');
  const prov = t.history_html
    ? `<div class="prov"><div class="prov-label">来历</div><p>${renderMathFragment(t.history_html, `${page}/${t.id}/来历`)}${t.grade === '粗定位' ? ' <span class="grade-coarse">（粗定位）</span>' : ''}</p>` +
      (src ? `<div class="source-line">来源：${esc(src.title)} · ${esc(src.author)} · ${esc(src.year)} · ${esc(src.identifier)}</div>` : '') + `</div>`
    : `<div class="prov prov-none"><span class="prov-label">来历</span> 通用术语 · 无历史归属</div>`;
  const chips = t.anchors.filter(a => anchorOrder.has(a) && (t.status === 'verified' || t.status === 'verified_definition'))
    .map(a => `<a class="chip" href="#${a}" data-chip-for="${a}" data-status="${t.status}">勾画 ${String(anchorOrder.get(a) + 1).padStart(2, '0')}</a>`)
    .join('');
  return `<article class="term-card" id="glossary-${t.id}" data-term-id="${t.id}" data-status="${t.status}">
    <header class="term-head"><h3>${esc(t.term)} <span class="en">${esc(t.en)}</span></h3>${badge(t.status)}</header>
    ${(t.aliases || []).length ? `<div class="term-alias">别名：${t.aliases.map(esc).join('、')}</div>` : ''}
    <div class="term-def">${def}</div>
    ${gloss}${mis}
    <p class="tdef">${tdef}</p>
    ${prov}
    ${historyClaims.length ? `<div class="claims"><div class="claims-label">相关事实句</div>${historyClaims.map(renderClaim).join('')}</div>` : ''}
    ${chips ? `<div class="chips">${chips}</div>` : ''}
  </article>`;
}

function buildGlossary(page, marks) {
  const anchorOrder = new Map(marks.map((el, i) => [el.getAttribute('data-anchor'), i]));
  const pageTerms = terms
    .filter(t => t.pages.includes(page) && t.anchors.some(a => anchorOrder.has(a)))
    .sort((a, b) => {
      const ai = Math.min(...a.anchors.filter(x => anchorOrder.has(x)).map(x => anchorOrder.get(x)));
      const bi = Math.min(...b.anchors.filter(x => anchorOrder.has(x)).map(x => anchorOrder.get(x)));
      return ai - bi;
    });
  const cards = pageTerms.map(t => renderTermCard(t, page, anchorOrder)).join('\n');
  // 全书已核对 chip 只在本卷内跳转，避免链到其他卷的页面。
  const global = terms.filter(t => t.status === 'verified' && !t.pages.includes(page) && t.pages.some(p => p.startsWith(PREFIX)));
  const globalHtml = global.map(t => {
    const target = t.pages.find(p => p.startsWith(PREFIX));
    return `<a class="global-chip" href="${target}.html#glossary-${t.id}" data-status="verified">${esc(t.term)}<span>已核对</span></a>`;
  }).join('');
  const draftCount = terms.filter(t => t.status === 'drafted').length;
  const legend = STATUS_ORDER.map(s => `<span class="legend-item" data-status="${s}"><i></i>${STATUS_LABEL[s]}</span>`).join('');
  return `<div class="gloss-head"><div><b>词典</b><span>本课 ${pageTerms.length} 条</span></div><div class="gloss-count">全库 ${terms.length} 条</div></div>
    <p class="gloss-note">只渲染已核对、释义或本页有挂锚的词条；待核对标琥珀，草稿不上页。</p>
    <div class="term-list">${cards}</div>
    ${globalHtml ? `<div class="global-block"><div class="global-label">全书已核对</div><div class="global-list">${globalHtml}</div></div>` : ''}
    <div class="legend-block"><div class="legend-label">状态图例</div><div class="legend">${legend}</div>
      <p class="draft-count"><span class="legend-item inline" data-status="drafted"><i></i>草稿</span> ${draftCount} 条（未上页，不计入本课词条）</p>
    </div>`;
}

function buildRail(marks) {
  const items = marks.map((el, i) => {
    const anchor = el.getAttribute('data-anchor');
    const t = termsById.get(el.getAttribute('data-term-id'));
    return `<a class="rail-item" href="#${anchor}" data-rail-anchor="${anchor}" data-status="${t.status}">
      <span class="rail-num">${String(i + 1).padStart(2, '0')}</span><span class="dot"></span><span class="rail-term">${esc(t.term)}</span>
    </a>`;
  }).join('\n');
  return `<div class="rail-head"><span>勾画</span><b>${marks.length} 处</b></div>
    <p class="rail-note">点标记跳到正文；词条在右栏。</p>
    <nav class="rail-list" aria-label="本课勾画">${items}</nav>`;
}

// ---------- 页面 ----------
function pageShell({ title, lessonId, articleHtml, railHtml, glossHtml, anchors }) {
  const volLabel = `第 ${VOL} 卷`;
  const pilotTag = VOL === 1 ? '<span class="pilot-tag">试点</span>' : '';
  const nav = PILOT.map(id => {
    const n = id.slice(-2);
    return `<a href="${id}.html" class="${id === lessonId ? 'on' : ''}"${id === lessonId ? ' aria-current="page"' : ''}>${n}</a>`;
  }).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · 从初中到朗道场论 第三版</title>
<link rel="stylesheet" href="assets/katex/katex.min.css">
<link rel="stylesheet" href="assets/three-col.css">
</head>
<body>
<a class="skip" href="#main">跳到正文</a>
<header class="topbar">
  <a class="brand" href="index.html"><b>从初中到朗道场论</b><span>第三版 · ${volLabel}</span></a>
  <nav class="topnav" aria-label="课节导航">${nav}<a href="index.html">目录</a>${pilotTag}</nav>
</header>
<main id="main" class="layout">
<article class="lesson" id="lesson-${lessonId}">
${articleHtml}
</article>
<aside class="rail" aria-label="勾画（术语标记）">
${railHtml}
</aside>
<aside class="glossary" aria-label="词典面板">
${glossHtml}
</aside>
</main>
<footer class="page-foot"><span>底本：${ED2 ? '第二版' : '第一版'}${volLabel} · 正文一字未改</span><span>离线 KaTeX · 相对资源</span></footer>
<script type="application/json" id="page-anchors">${JSON.stringify(anchors)}</script>
<script src="assets/page.js" defer></script>
</body>
</html>`;
}

function buildLesson(lesson) {
  const dom = new JSDOM(sourceHtml[lesson.id]);
  const doc = dom.window.document;
  const section = doc.querySelector('section.lesson');
  if (!section) fail(`${lesson.id}: 底本段不存在`);

  const meta = takeHeaderMeta(doc);
  stripNonBody(doc, lesson);
  insertMarks(doc, lesson);
  transformExamples(doc, lesson);
  insertErrata(doc, lesson);
  addEquationConditions(doc);
  renderMathInDom(doc, lesson.id);

  const mks = checkAnchors(section, lesson);
  const articleBody = section.innerHTML;
  const header = `<header class="lesson-head">
    <div class="kicker">第 ${VOL} 卷 · ${esc(lesson.chapter)} · ${lesson.id}</div>
    <h1>${esc(meta.title || lesson.title)}</h1>
    <div class="meta">${meta.hours ? `<span>${esc(meta.hours)}</span>` : ''}${meta.prereq ? `<span>${esc(meta.prereq)}</span>` : ''}<span class="meta-pilot">${VOL === 1 ? '第三版试点' : `第三版 · 第 ${VOL} 卷`}</span></div>
  </header>`;
  const articleHtml = header + articleBody;

  const textBlocks = checkTextPreserved(lesson, sourceHtml[lesson.id], articleHtml);
  assertNoRawInDom(section, `${lesson.id} 正文`);
  const katexCount = section.querySelectorAll('.katex').length;
  const exCount = section.querySelectorAll('.example').length;
  const selfCount = section.querySelectorAll('.example[data-self="true"]').length;
  const errataCount = section.querySelectorAll('.errata-card').length;

  const railHtml = buildRail(mks);
  const glossHtml = buildGlossary(lesson.id, mks);
  const html = pageShell({
    title: `${lesson.id} ${meta.title || lesson.title}`,
    lessonId: lesson.id,
    articleHtml,
    railHtml,
    glossHtml,
    anchors: lesson.page_anchors,
  });
  fs.writeFileSync(path.join(OUT, `${lesson.id}.html`), html, 'utf8');
  return {
    id: lesson.id,
    title: meta.title || lesson.title,
    marks: mks.length,
    terms: terms.filter(t => t.pages.includes(lesson.id)).length,
    examples: exCount,
    self_examples: selfCount,
    errata: errataCount,
    formulas: katexCount,
    text_blocks: textBlocks,
    anchors_match: true,
    html_bytes: Buffer.byteLength(html, 'utf8'),
  };
}

function buildIndex(stats) {
  const rows = stats.map(s => `<tr>
    <td><a href="${s.id}.html">${s.id}</a></td>
    <td>${esc(s.title)}</td>
    <td class="num">${s.marks}</td>
    <td class="num">${s.terms}</td>
    <td class="num">${s.examples}${s.self_examples ? `（自拟 ${s.self_examples}）` : '（真实）'}</td>
    <td class="num">${s.errata}</td>
    <td class="num">${s.formulas}</td>
  </tr>`).join('\n');
  const indexTerms = terms.filter(t => (t.pages || []).some(p => p.startsWith(PREFIX)));
  const indexClaims = claims.filter(c => String(c.page || '').startsWith(PREFIX));
  const statusCount = Object.fromEntries(STATUS_ORDER.map(s => [s, indexTerms.filter(t => t.status === s).length]));
  const claimCount = Object.fromEntries(STATUS_ORDER.map(s => [s, indexClaims.filter(c => c.status === s).length]));
  const legend = STATUS_ORDER.map(s => `<span class="legend-item" data-status="${s}"><i></i>${STATUS_LABEL[s]}</span>`).join('');
  const volLabel = `第 ${VOL} 卷`;
  const pilotTag = VOL === 1 ? '<span class="pilot-tag">试点</span>' : '';
  const scope = stats.length ? `${stats[0].id} 至 ${stats[stats.length - 1].id}` : PREFIX;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${volLabel}目录 · 从初中到朗道场论 第三版</title>
<link rel="stylesheet" href="assets/katex/katex.min.css">
<link rel="stylesheet" href="assets/three-col.css">
</head>
<body>
<header class="topbar"><a class="brand" href="index.html"><b>从初中到朗道场论</b><span>第三版 · ${volLabel}</span></a><nav class="topnav">${pilotTag}</nav></header>
<main class="index-wrap">
  <section class="index-hero">
    <div class="kicker">${volLabel} · 目录</div>
    <h1>${scope}</h1>
    <p class="lede">正文取自${ED2 ? '第二版' : '第一版'}权威底本，正文文字一字未改；公式在构建期用离线 KaTeX 预渲染；术语注解并入词典，正文以勾画标记。本卷 ${stats.length} 节已全部构建。</p>
    <div class="index-stats">
      <div><b>${stats.length}</b><span>课节</span></div>
      <div><b>${stats.reduce((a, s) => a + s.marks, 0)}</b><span>勾画</span></div>
      <div><b>${terms.length}</b><span>词条（全库，含 ${statusCount.drafted} 草稿）</span></div>
      <div><b>${claims.length}</b><span>事实句（全库）</span></div>
    </div>
  </section>
  <section class="index-card">
    <h2>本卷清单</h2>
    <p class="table-hint">表格可左右滑动查看全部列</p>
    <div class="table-scroll"><table class="index-table"><thead><tr><th>课节</th><th>标题</th><th>勾画</th><th>词条</th><th>算例</th><th>勘误</th><th>公式</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="legend-block"><div class="legend-label">状态图例</div><div class="legend">${legend}</div></div>
  </section>
  <section class="index-card">
    <h2>状态分布</h2>
    <div class="dist-grid">
      <div><h3>词条</h3><p>verified ${statusCount.verified} · verified_definition ${statusCount.verified_definition} · unverified_fact ${statusCount.unverified_fact} · drafted ${statusCount.drafted}</p></div>
      <div><h3>事实句</h3><p>verified ${claimCount.verified} · unverified_fact ${claimCount.unverified_fact} · 其他 ${claims.length - claimCount.verified - claimCount.unverified_fact}</p></div>
      <div><h3>底本</h3><p class="mono">${esc(manifest.source_sha256)}</p><p>${manifest.source_bytes} bytes · ${manifest.lessons.length} 节已切出</p></div>
      <div><h3>算例</h3><p>${stats.reduce((a, s) => a + s.examples, 0)} 个，其中自拟 ${stats.reduce((a, s) => a + s.self_examples, 0)} 个</p></div>
    </div>
  </section>
</main>
<footer class="page-foot"><span>工程：~/Documents/landau-v3</span><span>构建产物：samples/three-col/vol${VOLS}${ED2 ? '-ed2' : ''}</span></footer>
</body>
</html>`;
}

// ---------- 主流程 ----------
function main() {
  validateSources();
  validateClaims();
  validateTerms();
  validateCoverage();
  const { allExamples, selfCount } = validateLessons();
  validateErrata();

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'assets/katex'), path.join(OUT, 'assets/katex'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'src/styles/three-col.css'), path.join(OUT, 'assets/three-col.css'));
  fs.copyFileSync(path.join(ROOT, 'src/scripts/page.js'), path.join(OUT, 'assets/page.js'));

  const stats = lessons.map(buildLesson);
  fs.writeFileSync(path.join(OUT, 'index.html'), buildIndex(stats), 'utf8');

  // 统计只算本卷；glossary 可能同时存有其他卷的词条与事实句。
  const volumeTerms = terms.filter(t => (t.pages || []).some(p => p.startsWith(PREFIX)));
  const volumeClaims = claims.filter(c => String(c.page || '').startsWith(PREFIX));
  const statusCount = Object.fromEntries(STATUS_ORDER.map(s => [s, volumeTerms.filter(t => t.status === s).length]));
  const claimCount = Object.fromEntries(STATUS_ORDER.map(s => [s, volumeClaims.filter(c => c.status === s).length]));
  const report = {
    built_at: new Date().toISOString(),
    source: {
      edition: manifest.edition || 1,
      path: manifest.source || manifest.source_dir,
      bytes: manifest.source_bytes,
      sha256: manifest.source_sha256,
      extracted_lessons: manifest.lessons.length,
    },
    pilot: PILOT,
    lessons: stats,
    totals: {
      lessons: stats.length,
      marks: stats.reduce((a, s) => a + s.marks, 0),
      terms: volumeTerms.length,
      on_page_terms: stats.reduce((a, s) => a + s.terms, 0),
      claims: volumeClaims.length,
      examples: allExamples.length,
      self_examples: selfCount,
      self_ratio: allExamples.length ? selfCount / allExamples.length : 0,
      errata: stats.reduce((a, s) => a + s.errata, 0),
      formulas: stats.reduce((a, s) => a + s.formulas, 0),
      sources: sources.length,
    },
    status_distribution_terms: statusCount,
    status_distribution_claims: claimCount,
    guards: {
      foreign_keys: 'pass',
      course_text_bucket: 'pass',
      literature_locator: 'pass',
      example_self_ratio: 'pass',
      anchor_exact_match: 'pass',
      raw_latex_free: 'pass',
      text_preserved: 'pass',
    },
  };
  fs.writeFileSync(path.join(OUT, 'build-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('build ok');
  console.log(`  底本：第${manifest.edition || 1}版 · ${manifest.source || manifest.source_dir}`);
  console.log(`  课节 ${stats.length} · 勾画 ${report.totals.marks} · 词条 ${volumeTerms.length} · 事实句 ${volumeClaims.length} · 算例 ${allExamples.length}（自拟 ${selfCount}） · 勘误 ${report.totals.errata} · 公式 ${report.totals.formulas}`);
  console.log(`  状态：词条 ${JSON.stringify(statusCount)} · 事实句 ${JSON.stringify(claimCount)}`);
  console.log(`  输出：${OUT}`);
}

main();
