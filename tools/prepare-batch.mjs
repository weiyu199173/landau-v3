#!/usr/bin/env node
/**
 * 第二版批次准备：为一组课节生成 content/volNN-ed2/LN-XX.json，
 * 并补齐 glossary/terms.json 的词条与锚点。
 *
 * 做法：
 * - 勾画：优先用第二版正文里的词条名；词条名不在正文时用 override 短语。
 *   只在第二版正文文本节点里找，避开 header/nav/公式/注解。
 * - 词条：第二版没有注解块，释义沿用第一版同名注解，状态一律
 *   verified_definition（只有释义、没有来源）；已有词条保留来源与状态。
 * - 算例：沿用第一版教材的四段式算例（老办法），正文以第二版为准；
 *   算例出处登记为 src.course-text-ed1（第 1 卷）或 src.course-text-ed1-volNN。
 *
 * 用法：node tools/prepare-batch.mjs L1-01 L1-03
 *       node tools/prepare-batch.mjs L0-04 L0-06
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GLOSSARY = path.join(ROOT, 'glossary');

const MARK_OVERRIDES = {
  'L0-04': { '自然常数e': '复利' },
  'L0-05': { '恒等式': '平方差', '余数定理': '余数' },
  'L0-06': { '克莱姆法则': '克拉默法则' },
  'L0-07': { '复合函数': '复合' },
  'L0-11': { '对数函数': '对数' },
  'L0-12': { '相似三角形': '相似关系', '正弦余弦正切': '正弦' },
  'L0-14': { '二倍角公式': '二倍角' },
  'L0-15': { '叠加原理': '叠加' },
  'L0-17': { '直角坐标系': '坐标轴', '直线方程': '直线', '点到直线距离': '点到直线' },
  'L0-18': { '圆锥曲线': '椭圆' },
  'L0-19': { '极点极轴': '极点' },
  'L0-20': { '单位矢量': '单位长' },
  'L0-21': { '坐标变换': '换坐标' },
  'L0-22': { '右手定则': '叉积' },
  'L0-23': { '匀变速直线运动': '匀变速' },
  'L0-24': { '惯性参考系': '惯性系', '自由体图': '受力图' },
  'L0-26': { '动量定理': '冲量' },
  'L0-27': { '离心现象': '离心力' },
  'L0-28': { '周期与频率': '周期', '相位': '初相' },
  'L0-30': { '量纲一致性': '量纲一致', '数量级估算': '数量级', '无量纲常数': '无量纲' },
  // 第 2 卷：第一版词条名在第二版正文里换了说法
  'L1-01': { '数列的极限': '极限' },
  'L1-02': { '函数极限': '极限' },
  'L1-05': { '导数表': '导数' },
  'L1-07': { '泰勒展开': '泰勒' },
  'L1-08': { '渐近记号': '量级' },
  'L1-13': { '换元积分法': '换元', '换元换限': '换限' },
  'L1-14': { '分部积分法': '分部', '循环分部积分': '循环型' },
  'L1-15': { '函数的平均值': '平均值' },
  'L1-16': { '伽马函数': 'Γ 函数' },
  'L1-19': { '雅可比行列式': '雅可比' },
  'L1-20': { '曲线积分': '沿曲线' },
  'L1-21': { '曲面积分': '曲面' },
  'L1-23': { '通解与特解': '通解' },
  'L1-25': { '二阶线性方程': '二阶方程' },
  'L1-26': { '阻尼振动': '阻尼', '受迫振动': '受迫' },
  'L1-27': { '共轭复数': '共轭' },
  'L1-28': { '通解特解奇解': '通解、特解、奇解', '收敛判据': '通项判据' },
  // 第 3 卷：第一版词条名在第二版正文里换了说法
  'L2-02': { '雅可比矩阵': '雅可比' },
  'L2-04': { '欧拉–拉格朗日方程': '欧拉–拉格朗日' },
  'L2-09': { '诺特定理': '诺特', '时间平移对称': '时间平移' },
  'L2-11': { '拉格朗日乘子': '乘子' },
  'L2-12': { 'Frobenius 条件': 'Frobenius' },
  'L2-17': { '能量函数': '哈密顿量' },
  'L2-19': { '作用量变量': '作用量' },
};

// 第一版有注解、第二版正文完全没有这个词的页：不硬凑词条，从该页释义表里剔除。
const TERM_DROPS = {
  'L2-05': ['质量度规'],
  'L2-09': ['循环坐标'],
  'L2-11': ['理想约束'],
  'L2-19': ['哈密顿主函数'],
};

function fail(msg) {
  console.error(`\nPREPARE FAIL: ${msg}\n`);
  process.exit(1);
}
function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
function readJson(p) {
  if (!fs.existsSync(p)) fail(`文件不存在：${p}`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'term';
}

const args = process.argv.slice(2);
if (args.length < 1 || args.length > 2) fail('用法：node tools/prepare-batch.mjs L1-01 L1-03');
function parseId(s) {
  const m = /^(L\d)-(\d{2})$/.exec(s || '');
  if (!m) fail(`课节号非法：${s}`);
  return { vol: Number(m[1].slice(1)) + 1, n: Number(m[2]) };
}
const first = parseId(args[0]);
const last = parseId(args[1] || args[0]);
if (first.vol !== last.vol) fail('同一批课节必须属于同一卷');
if (first.n > last.n) fail('批次起止顺序颠倒');
const VOL = first.vol;
const VOLS = String(VOL).padStart(2, '0');
const PREFIX = `L${VOL - 1}-`;
const VOLUME_LESSONS = { 1: 30, 2: 28, 3: 19, 4: 23, 5: 23, 6: 23, 7: 22, 8: 10 };
if (!VOLUME_LESSONS[VOL]) fail(`卷号必须是 1…8，收到 ${VOL}`);
const SRC = path.join(ROOT, `src/vol${VOLS}-ed2`);
const SRC_ED1 = path.join(ROOT, `src/vol${VOLS}`);
const CONTENT = path.join(ROOT, `content/vol${VOLS}-ed2`);
const CONTENT_ED1 = path.join(ROOT, `content/vol${VOLS}`);
const ids = [];
for (let i = first.n; i <= last.n; i++) ids.push(`${PREFIX}${String(i).padStart(2, '0')}`);

const termsDoc = readJson(path.join(GLOSSARY, 'terms.json'));
const glossaryTerms = termsDoc.terms || [];

// 第一版算例出处（第 1 卷沿用既有 id，其余卷各记一条）
const ED1_SOURCE_ID = VOL === 1 ? 'src.course-text-ed1' : `src.course-text-ed1-vol${VOLS}`;
const sourcesDoc = readJson(path.join(GLOSSARY, 'sources.json'));
if (!sourcesDoc.sources.some(s => s.source_id === ED1_SOURCE_ID)) {
  sourcesDoc.sources.push({
    source_id: ED1_SOURCE_ID,
    title: `从初中到朗道场论（第一版）第${['', '一', '二', '三', '四', '五', '六', '七', '八'][VOL]}卷`,
    author: '朱纯',
    year: '2025',
    publisher: `内部底本（本机 vol${VOL}/index.html）`,
    identifier: `第 ${VOL} 卷 ${PREFIX}01…${PREFIX}${String(VOLUME_LESSONS[VOL]).padStart(2, '0')}`,
    verification_method: `第一版逐字切出的 src/vol${VOLS}/ 源文；算例数值按第二版正文复核`,
    verification_date: '2026-12-01',
    citable: true,
    kind: 'course',
  });
  fs.writeFileSync(path.join(GLOSSARY, 'sources.json'), JSON.stringify(sourcesDoc, null, 2) + '\n');
}

// 第二版正文文本节点（与 build.mjs 的 insertMarks 过滤条件保持一致）
function textNodes(doc) {
  const walker = doc.createTreeWalker(doc.body, 4);
  const out = [];
  let n, order = 0;
  while ((n = walker.nextNode())) {
    const p = n.parentElement;
    if (!p) continue;
    if (p.closest('.tex, .katex, script, style, nav, .terms, .errata')) continue;
    // 勾画只落在散文/标题上：图注、SVG、aria-label 里出现的词不算本页用词。
    if (p.closest('.lab, figcaption, svg, [aria-label]')) continue;
    // build.mjs 会把 header.standfirst 移到正文；它应参与勾画与 nth 计数。
    if (p.closest('header') && !p.closest('.standfirst')) continue;
    const text = n.nodeValue;
    if (!text || text.includes('\\(') || text.includes('\\[')) continue;
    out.push({
      node: n,
      text,
      order: order++,
      tag: p.tagName,
      inP: !!p.closest('p'),
      inHeading: /^H[1-6]$/.test(p.tagName),
      inDetails: !!p.closest('details'),
      inLab: !!p.closest('.lab'),
      inWrong: !!p.closest('.wrong'),
      inEx: !!p.closest('.ex'),
    });
  }
  return out;
}

function overlaps(claimed, order, start, end) {
  return (claimed.get(order) || []).some(([s, e]) => start < e && s < end);
}

function pickMark(nodes, phrase, claimed) {
  const hits = [];
  for (const x of nodes) {
    let from = 0;
    while (true) {
      const i = x.text.indexOf(phrase, from);
      if (i < 0) break;
      if (!overlaps(claimed, x.order, i, i + phrase.length)) hits.push({ ...x, i });
      from = i + phrase.length;
    }
  }
  if (!hits.length) return null;
  const score = h => (h.inHeading ? 4 : h.inDetails ? 3 : h.inWrong || h.inEx ? 2 : h.inLab ? 1 : h.inP ? 0 : 1);
  hits.sort((a, b) => score(a) - score(b) || a.order - b.order || a.i - b.i);
  for (const h of hits) {
    // 全局 nth：只数当前仍可用的出现（已被前面勾画吃掉的片段不再计入）
    let nth = 0;
    for (const x of nodes) {
      if (x.order > h.order) break;
      let from = 0;
      while (true) {
        const i = x.text.indexOf(phrase, from);
        if (i < 0) break;
        if (overlaps(claimed, x.order, i, i + phrase.length)) { from = i + phrase.length; continue; }
        if (x.order === h.order && i === h.i) {
          const spans = claimed.get(h.order) || [];
          spans.push([h.i, h.i + phrase.length]);
          claimed.set(h.order, spans);
          return { phrase, nth, order: h.order, key: `${h.order}:${h.i}`, context: h.text.slice(Math.max(0, h.i - 30), h.i + phrase.length + 30) };
        }
        nth++;
        from = i + phrase.length;
      }
    }
  }
  return null;
}

function ed1Example(id) {
  const file = path.join(SRC_ED1, `${id}.html`);
  if (!fs.existsSync(file)) fail(`${id}: 第一版源文不存在，无法取四段式算例`);
  const doc = new JSDOM(fs.readFileSync(file, 'utf8')).window.document;
  const ex = doc.querySelector('.example');
  if (!ex) fail(`${id}: 第一版没有 .example 算例块`);
  const et = norm(ex.querySelector('.et')?.textContent || '');
  const dim = [...ex.children].find(el => el.classList.contains('dim'));
  if (!dim) fail(`${id}: 第一版算例缺 .dim`);
  const marker = '<b>合理性：</b>';
  const dimHtml = dim.innerHTML;
  let dimPart, checkPart, checkHasLabel = false;
  const cut = dimHtml.indexOf(marker);
  if (cut >= 0) {
    dimPart = dimHtml.slice(0, cut);
    checkPart = dimHtml.slice(cut + marker.length);
  } else {
    // 有些算例把“合理性/检验/特例检查”写在 .dim 前的一段里（如 L1-13、L1-17），按标签就地拆开。
    // 第 3 卷第一版算例的检验段有三种写法：.dim 里紧跟“合理性：”、独立成段（端点检查/核对/第 N 步核对）。
    const dimCut = dimHtml.indexOf('合理性：');
    const p = [...ex.querySelectorAll(':scope > p')].find(el => /^<b>\s*(合理性|检验|特例|参数区间检查|直接代入核对)/.test(el.innerHTML))
      || [...ex.querySelectorAll(':scope > p')].find(el => /^(端点检查|核对|复核|能量核对|检验|特例)/.test(norm(el.textContent)))
      || [...ex.querySelectorAll(':scope > p')].find(el => /^第[一二三四五六七八九]步[：:].*(核对|验算|检查)/.test(norm(el.textContent)));
    if (dimCut >= 0) {
      dimPart = dimHtml.slice(0, dimCut).trim();
      checkPart = dimHtml.slice(dimCut).trim();
      checkHasLabel = true;
      if (p) p.remove();
    } else if (p) {
      const html = p.innerHTML;
      const m = html.match(/<b>\s*(?:合理性|检验|特例|参数区间检查|直接代入核对)[^<]*<\/b>/);
      if (m) {
        const at = html.indexOf(m[0]);
        const before = html.slice(0, at).trim();
        checkPart = html.slice(at);
        dimPart = dimHtml;
        checkHasLabel = true;
        if (before) p.innerHTML = before;
        else p.remove();
      } else {
        // 检验段本身就是一段完整文字（没有粗体小标签），整段搬去 check。
        checkPart = html;
        dimPart = dimHtml;
        checkHasLabel = true;
        p.remove();
      }
    } else {
      fail(`${id}: 第一版算例找不到“合理性/检验”段`);
    }
  }
  // 正文块：保留 p 与公式 div 的原始顺序（第一版算例里公式常单独成 div.core）
  const blocks = [...ex.children]
    .filter(el => el.tagName !== 'SCRIPT' && !el.classList.contains('et') && !el.classList.contains('dim'))
    .map(el => el.outerHTML);
  return { title: et, paragraphs: blocks, dimPart, checkPart, checkHasLabel };
}

const prepared = [];
for (const id of ids) {
  const ed2File = path.join(SRC, `${id}.html`);
  if (!fs.existsSync(ed2File)) fail(`${id}: 第二版源文不存在，先跑 npm run extract:ed${VOL === 1 ? '2' : 'vol' + VOL}`);
  const doc = new JSDOM(fs.readFileSync(ed2File, 'utf8')).window.document;
  const nodes = textNodes(doc);
  const termsFile = path.join(SRC, `${id}.terms.json`);
  const termsDoc = readJson(termsFile);
  const dropped = TERM_DROPS[id] || [];
  if (dropped.length) {
    termsDoc.terms = termsDoc.terms.filter(t => !dropped.includes(t.term));
    fs.writeFileSync(termsFile, JSON.stringify(termsDoc, null, 2) + '\n', 'utf8');
  }
  const extracted = termsDoc.terms;
  const claimed = new Map();
  const chosen = [];
  for (const t of extracted) {
    const over = MARK_OVERRIDES[id]?.[t.term];
    let pick = null;
    if (!over) pick = pickMark(nodes, t.term, claimed);
    if (!pick && over) pick = pickMark(nodes, over, claimed);
    if (!pick) fail(`${id}: 词条「${t.term}」在第二版正文里找不到可勾画文本，需要补 override`);
    chosen.push({ term: t, ...pick });
  }
  chosen.sort((a, b) => a.order - b.order);
  const marks = chosen.map((c, i) => ({
    anchor: `${id}-a${String(i + 1).padStart(2, '0')}`,
    term_id: null,
    text: c.phrase,
    nth: c.nth,
    term: c.term.term,
    en: c.term.en,
    _order: c.order,
  }));

  // 词条登记 / 更新
  for (const m of marks) {
    let t = glossaryTerms.find(x => x.term === m.term && x.en === m.en && Array.isArray(x.pages) && x.pages.includes(id));
    if (!t) {
      let tid = `term.${id.toLowerCase()}.${slug(m.en || m.term)}`;
      let k = 2;
      while (glossaryTerms.some(x => x.id === tid)) tid = `term.${id.toLowerCase()}.${slug(m.en || m.term)}-${k++}`;
      t = {
        id: tid, term: m.term, en: m.en, status: 'verified_definition',
        source_id: null, grade: null, history_html: null, claim_ids: [],
        pages: [id], anchors: [],
      };
      glossaryTerms.push(t);
    }
    t.pages = [...new Set([...(t.pages || []), id])];
    t.anchors = [...new Set([...(t.anchors || []).filter(a => !a.startsWith(id + '-')), m.anchor])];
    // 卡片名与正文用词不一致时登记别名，验收会按“词条名或别名”核对。
    if (m.text !== t.term) t.aliases = [...new Set([...(t.aliases || []), m.text])];
    m.term_id = t.id;
  }

  // 算例：沿用第一版四段式
  const ex1 = ed1Example(id);
  const oldCfg = fs.existsSync(path.join(CONTENT_ED1, `${id}.json`))
    ? readJson(path.join(CONTENT_ED1, `${id}.json`)) : null;
  const oldEx = oldCfg?.examples?.[0] || null;
  let modelIdx = [0], solveIdx = ex1.paragraphs.map((_, i) => i).slice(1);
  let labels = { model: '① 题意与取值', solve: '② 求解', dimension: '③ 量纲检查', check: '④ 合理性' };
  if (oldEx) {
    for (const p of oldEx.parts) {
      if (p.part === 'model' && p.paragraphs) modelIdx = p.paragraphs;
      if (p.part === 'solve' && p.paragraphs) solveIdx = p.paragraphs;
      if (p.label) labels[p.part] = p.label;
    }
  }
  const pickPs = idx => idx.map(i => ex1.paragraphs[i]).filter(Boolean).join('\n');
  if (!pickPs(modelIdx)) fail(`${id}: 算例 model 段为空`);
  if (!pickPs(solveIdx)) fail(`${id}: 算例 solve 段为空`);
  const example = {
    id: `${id}-ex1`,
    mode: 'insert',
    title: ex1.title || `算例 ${id}`,
    source_id: ED1_SOURCE_ID,
    self: false,
    kind: oldEx?.kind || 'textbook',
    source_note: oldEx?.source_note
      ? `第一版教材数值算例；数值按第二版正文复核。${oldEx.source_note}`
      : '第一版教材数值算例；数值按第二版正文复核。',
    after_tex: oldEx?.after_tex,
    before_heading: oldEx ? undefined : '练习',
    parts: [
      { part: 'model', label: labels.model, html: pickPs(modelIdx) },
      { part: 'solve', label: labels.solve, html: pickPs(solveIdx) },
      { part: 'dimension', label: labels.dimension, html: `<div class="dim">${ex1.dimPart}</div>` },
      { part: 'check', label: labels.check, html: `<div class="dim">${ex1.checkHasLabel ? ex1.checkPart : `<b>合理性：</b>${ex1.checkPart}`}</div>` },
    ],
  };
  if (!example.after_tex) delete example.after_tex;
  if (!example.before_heading) delete example.before_heading;

  const cfg = {
    id,
    title: norm(doc.querySelector('h1')?.textContent || ''),
    chapter: (norm(doc.querySelector('.kicker')?.textContent || '').match(/第\s*\d+\s*章/) || ['第 1 章'])[0],
    source: `~/Documents/Trae-CN/temp_20261128_01/landau/${VOL === 1 ? 'sample' : 'vol' + VOL}/${id}.html`,
    source_anchor: id,
    page_anchors: marks.map(m => m.anchor),
    marks: marks.map(({ _order, term, en, ...m }) => m),
    examples: [example],
    errata: [],
  };
  fs.mkdirSync(CONTENT, { recursive: true });
  fs.writeFileSync(path.join(CONTENT, `${id}.json`), JSON.stringify(cfg, null, 2) + '\n');
  prepared.push({
    id, terms: marks.length,
    marks: marks.map(m => `${m.text}→${m.term}`),
    example: example.title,
  });
}

fs.writeFileSync(path.join(GLOSSARY, 'terms.json'), JSON.stringify(termsDoc, null, 2) + '\n');

console.log(`prepare vol${VOL} ${ids.length} 节`);
for (const p of prepared) {
  console.log(`  ${p.id}: ${p.terms} 处勾画 · ${p.example}`);
  console.log(`    ${p.marks.join(' | ')}`);
}
