#!/usr/bin/env node
/**
 * 按卷切出课节，并抽取词条释义。
 * 用法：
 *   node tools/extract.mjs [卷号]                 第一版（整卷 index.html，默认）
 *   node tools/extract.mjs [卷号] --ed2           第二版（一节一个 HTML 文件）
 * 源：
 *   第一版 ~/.trae-cn/assistant/landau-course-textbook/volN/index.html
 *   第二版 ~/Documents/Trae-CN/temp_20261128_01/landau/sample（第 1 卷）
 * 输出：
 *   第一版 src/volNN/LN-XX.html + LN-XX.terms.json
 *   第二版 src/volNN-ed2/LN-XX.html + LN-XX.terms.json
 * 第二版正文一字不改；只做三件事：切出 <article class="lesson">、套上
 * section.lesson 外壳、把 \(...\)/\[...\] 包成 span.tex（便于锚点避开公式）。
 * 第二版页面没有“新概念注解”块，词条释义沿用第一版同名注解，仅作词典释义。
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const EXPECTED = { 1: 30, 2: 28, 3: 19, 4: 23, 5: 23, 6: 23, 7: 22, 8: 10 };
// 第二版逐页底本目录：第 1 卷在 sample/，第 2 卷在 vol2/。
const ED2_SOURCE_DIRS = {
  1: path.join(os.homedir(), 'Documents/Trae-CN/temp_20261128_01/landau/sample'),
  2: path.join(os.homedir(), 'Documents/Trae-CN/temp_20261128_01/landau/vol2'),
  3: path.join(os.homedir(), 'Documents/Trae-CN/temp_20261128_01/landau/vol3'),
};
const args = process.argv.slice(2);
const ED2 = args.includes('--ed2') || process.env.LANDAU_EDITION === '2';
const volArg = args.find(a => !a.startsWith('--')) || '1';
const vol = Number(volArg);
if (!EXPECTED[vol]) {
  console.error(`EXTRACT FAIL: 卷号必须是 1…8，收到 ${volArg}`);
  process.exit(1);
}
if (ED2 && !ED2_SOURCE_DIRS[vol]) {
  console.error(`EXTRACT FAIL: 第二版目前只登记了第 1、2、3 卷，收到第 ${vol} 卷`);
  process.exit(1);
}
const VOL = String(vol).padStart(2, '0');
const PREFIX = `L${vol - 1}-`;
const OUT = path.join(ROOT, ED2 ? `src/vol${VOL}-ed2` : `src/vol${VOL}`);
const PILOT = vol === 1 ? new Set(['L0-01', 'L0-02', 'L0-03']) : new Set();
const EXPECTED_LESSONS = EXPECTED[vol];
const ED1_DIR = path.join(ROOT, `src/vol${VOL}`);

function fail(msg) {
  console.error(`EXTRACT FAIL: ${msg}`);
  process.exit(1);
}
function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

/** 把正文里的原始 TeX 定界符包成 span.tex，避免勾画落进公式。 */
function wrapTeX(article) {
  const doc = article.ownerDocument;
  const walker = doc.createTreeWalker(article, 4 /* SHOW_TEXT */);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent) continue;
    if (parent.closest('.tex, .katex, script, style, textarea, code')) continue;
    const value = node.nodeValue;
    if (!value || (!value.includes('\\(') && !value.includes('\\['))) continue;
    const re = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
    let m, last = 0, changed = false;
    const frag = doc.createDocumentFragment();
    while ((m = re.exec(value)) !== null) {
      changed = true;
      if (m.index > last) frag.appendChild(doc.createTextNode(value.slice(last, m.index)));
      const span = doc.createElement('span');
      span.className = 'tex';
      span.textContent = m[0];
      frag.appendChild(span);
      last = re.lastIndex;
    }
    if (!changed) continue;
    if (last < value.length) frag.appendChild(doc.createTextNode(value.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
}

function extractTerms(html, page) {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const terms = [];
  for (const details of doc.querySelectorAll('.terms details.term')) {
    const term = details.getAttribute('data-term') || '';
    const en = details.getAttribute('data-en') || '';
    if (!term) fail(`${page} 存在缺少 data-term 的注解`);
    const rec = {
      term,
      en,
      gloss_html: null, gloss_text: null,
      definition_html: null, definition_text: null,
      misconception_html: null, misconception_text: null,
      tdef_html: null, tdef_text: null,
    };
    for (const p of details.querySelectorAll('.tbody p')) {
      const label = p.querySelector('b')?.textContent || '';
      const key = label.includes('通俗解释') ? 'gloss'
        : label.includes('严谨定义') ? 'definition'
        : label.includes('常见误解') ? 'misconception'
        : p.classList.contains('tdef') ? 'tdef'
        : null;
      if (!key) continue;
      rec[`${key}_html`] = p.innerHTML.trim();
      rec[`${key}_text`] = p.textContent.replace(/\s+/g, ' ').trim();
    }
    if (!rec.definition_html || !rec.tdef_html) {
      fail(`${page} 词条「${term}」缺少严谨定义或一句话定义`);
    }
    terms.push(rec);
  }
  return terms;
}

/** 第二版：逐文件切 article.lesson，正文不改，只加外壳与 tex 包裹。 */
function extractEd2() {
  const SRC_DIR = process.env.LANDAU_ED2_DIR || ED2_SOURCE_DIRS[vol];
  if (!fs.existsSync(SRC_DIR)) fail(`第二版源目录不存在：${SRC_DIR}`);

  const ids = [];
  for (let i = 1; i <= EXPECTED_LESSONS; i++) ids.push(`${PREFIX}${String(i).padStart(2, '0')}`);
  const files = ids.map(id => path.join(SRC_DIR, `${id}.html`));
  for (const f of files) {
    if (!fs.existsSync(f)) fail(`第二版缺页面：${f}`);
    if (fs.statSync(f).size < 5000) fail(`第二版页面异常短：${f}`);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const manifest = {
    edition: 2,
    volume: vol,
    source_dir: SRC_DIR,
    extracted_at: new Date().toISOString(),
    lessons: [],
  };
  const hashLines = [];

  for (const id of ids) {
    const file = path.join(SRC_DIR, `${id}.html`);
    const raw = fs.readFileSync(file, 'utf8');
    const fileSha = sha256(raw);
    hashLines.push(`${id}:${fileSha}`);

    const dom = new JSDOM(raw);
    const doc = dom.window.document;
    const article = doc.querySelector('article.lesson');
    if (!article) fail(`${id}: 页面里找不到 article.lesson`);
    article.querySelectorAll('nav.lesson-nav, script').forEach(el => el.remove());
    wrapTeX(article);

    const html = `<section class="lesson"><a class="anch" id="${id}"></a>\n${article.innerHTML}\n</section>`;
    fs.writeFileSync(path.join(OUT, `${id}.html`), html, 'utf8');

    // 第二版没有注解块：沿用第一版同名课节的释义，只作词典释义，来源另记。
    const ed1Terms = path.join(ED1_DIR, `${id}.terms.json`);
    if (!fs.existsSync(ed1Terms)) fail(`${id}: 缺第一版释义 ${ed1Terms}，先跑 node tools/extract.mjs ${vol}`);
    const terms = JSON.parse(fs.readFileSync(ed1Terms, 'utf8')).terms || [];
    for (const t of terms) t.definition_origin = 'ed1-annotation';
    fs.writeFileSync(
      path.join(OUT, `${id}.terms.json`),
      JSON.stringify({ page: id, edition: 2, definitions_from: 'ed1-annotation', terms }, null, 2) + '\n',
      'utf8'
    );

    manifest.lessons.push({
      id,
      file: `${id}.html`,
      source_sha256: fileSha,
      source_bytes: Buffer.byteLength(raw, 'utf8'),
      bytes: Buffer.byteLength(html, 'utf8'),
      terms: terms.length,
      term_names: terms.map(t => t.term),
      pilot: PILOT.has(id),
    });
  }

  manifest.source_sha256 = sha256(hashLines.join('\n'));
  manifest.source_hash_scope = `${EXPECTED_LESSONS} 个第二版页面按 id 排序后 id:sha256 的汇总`;
  manifest.source_bytes = manifest.lessons.reduce((a, x) => a + x.source_bytes, 0);
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const pilot = manifest.lessons.filter(x => x.pilot);
  console.log(`extract ed2 vol${vol}: ${manifest.lessons.length}/${EXPECTED_LESSONS} 节`);
  console.log(`  第二版源目录 ${SRC_DIR}`);
  console.log(`  汇总 sha256 ${manifest.source_sha256}`);
  console.log(`  试点 ${pilot.map(x => `${x.id}(${x.terms} 条释义)`).join(' · ')}`);
  for (const lesson of pilot) {
    if (lesson.terms === 0) fail(`试点 ${lesson.id} 没有可用释义`);
  }
}

function extractEd1() {
  const SOURCE = process.env.LANDAU_ED1_SOURCE
    || path.join(os.homedir(), `.trae-cn/assistant/landau-course-textbook/vol${vol}/index.html`);
  if (!fs.existsSync(SOURCE)) fail(`底本不存在或不可读：${SOURCE}`);
  const source = fs.readFileSync(SOURCE, 'utf8');
  if (!source || source.length < 10000) fail(`底本为空或异常短：${SOURCE}`);

  const lessonPrefix = `L${vol - 1}-`;
  // 第 8 卷最后一节使用 class="lesson lesson-end"，这里一并识别。
  const sectionRe = new RegExp(`<section class="lesson(?: lesson-end)?"><a class="anch" id="(${lessonPrefix}\\d{2})"><\\/a>`, 'g');
  const found = [];
  let m;
  while ((m = sectionRe.exec(source)) !== null) {
    const id = m[1];
    const start = m.index;
    const close = source.indexOf('</section>', start);
    if (close < 0) fail(`课节 ${id} 找不到闭合 </section>`);
    const end = close + '</section>'.length;
    found.push({ id, html: source.slice(start, end) });
  }

  if (found.length !== EXPECTED_LESSONS) {
    fail(`底本应有 ${EXPECTED_LESSONS} 节，实际切出 ${found.length} 节：${found.map(x => x.id).join(', ')}`);
  }
  const ids = found.map(x => x.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) fail(`课节编号重复：${[...new Set(dup)].join(', ')}`);

  fs.mkdirSync(OUT, { recursive: true });

  const manifest = {
    edition: 1,
    volume: vol,
    source: SOURCE,
    source_sha256: sha256(source),
    source_bytes: Buffer.byteLength(source, 'utf8'),
    extracted_at: new Date().toISOString(),
    lessons: [],
  };

  for (const { id, html } of found) {
    fs.writeFileSync(path.join(OUT, `${id}.html`), html, 'utf8');
    const terms = extractTerms(html, id);
    fs.writeFileSync(
      path.join(OUT, `${id}.terms.json`),
      JSON.stringify({ page: id, terms }, null, 2) + '\n',
      'utf8'
    );
    manifest.lessons.push({
      id,
      bytes: Buffer.byteLength(html, 'utf8'),
      terms: terms.length,
      term_names: terms.map(t => t.term),
      pilot: PILOT.has(id),
    });
  }

  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const pilot = manifest.lessons.filter(x => x.pilot);
  console.log(`extract vol${vol}: ${found.length}/${EXPECTED_LESSONS} 节，源文 ${manifest.source_bytes} bytes，sha256 ${manifest.source_sha256.slice(0, 16)}…`);
  if (pilot.length) console.log(`pilot: ${pilot.map(x => `${x.id}(${x.terms} 词条)`).join(' · ')}`);
  for (const lesson of pilot) {
    if (lesson.terms === 0) fail(`试点 ${lesson.id} 没有抽到任何词条`);
  }
}

if (ED2) extractEd2();
else extractEd1();
