#!/usr/bin/env node
/**
 * 术语扫描与缺口报告（不通过项不硬失败，构建硬失败在 build.mjs）。
 * 输出 acceptance/scan-report.json，并打印摘要。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VOL = Number(process.env.LANDAU_VOL || 1);
const VOLS = String(VOL).padStart(2, '0');
const PREFIX = `L${VOL - 1}-`;
const ED2 = process.env.LANDAU_EDITION === '2' || VOL === 2;
const SRC = path.join(ROOT, ED2 ? `src/vol${VOLS}-ed2` : `src/vol${VOLS}`);
const CONTENT = path.join(ROOT, ED2 ? `content/vol${VOLS}-ed2` : `content/vol${VOLS}`);
const OUT = path.join(ROOT, ED2 ? `samples/three-col/vol${VOLS}-ed2` : `samples/three-col/vol${VOLS}`);
const GLOSSARY = path.join(ROOT, 'glossary');
const TAG = (ED2 ? '-ed2' : '') + (VOL === 1 ? '' : `-vol${VOLS}`);
const LESSON_RE = new RegExp(`^${PREFIX}\\d{2}$`);
const PILOT = fs.readdirSync(CONTENT)
  .filter(f => LESSON_RE.test(f.replace(/\.json$/, '')))
  .map(f => f.replace(/\.json$/, ''))
  .sort();

function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function hasCandidate(text, candidate) {
  // 中文复合词误报：数轴 不能命中“对数轴”。
  if (candidate === '数轴') {
    let from = 0;
    while (true) {
      const i = text.indexOf(candidate, from);
      if (i < 0) return false;
      if (i === 0 || text[i - 1] !== '对') return true;
      from = i + candidate.length;
    }
  }
  return text.includes(candidate);
}

const manifest = readJson(path.join(SRC, 'manifest.json'));
const terms = readJson(path.join(GLOSSARY, 'terms.json')).terms;
const claims = readJson(path.join(GLOSSARY, 'claims.json')).claims;
const lessons = PILOT.map(id => readJson(path.join(CONTENT, `${id}.json`)));
const extracted = Object.fromEntries(PILOT.map(id => [id, readJson(path.join(SRC, `${id}.terms.json`))]));

const CANDIDATES = {
  1: [
    '分配律', '指数律', '算术根', '量纲', '数轴',
    '配方法', '求根公式', '抛物线',
    '符号表', '公差', '闭区间', '绝对值不等式',
  ],
  2: [
    '极限', '导数', '微分', '定积分', '不定积分', '级数', '泰勒公式', '中值定理',
    '偏导数', '梯度', '全微分', '二重积分', '曲线积分', '曲面积分', '散度', '旋度',
    '通量', '雅可比', '收敛半径', '幂级数', '反常积分', '微分方程', '特征方程',
    '共振', '欧拉公式', '复数', '局部线性化',
  ],
};
const candidates = CANDIDATES[VOL] || [];

const report = {
  scanned_at: new Date().toISOString(),
  volume: VOL,
  edition: ED2 ? 2 : 1,
  pilot: PILOT,
  remaining_lessons: manifest.lessons.filter(x => !PILOT.includes(x.id)).map(x => x.id),
  lessons: [],
  gaps: [],
  integrity: {},
  totals: {},
};

for (const lesson of lessons) {
  const srcText = new JSDOM(fs.readFileSync(path.join(SRC, `${lesson.id}.html`), 'utf8')).window.document.body.textContent;
  const srcTerms = extracted[lesson.id].terms.map(t => t.term);
  const curated = terms.filter(t => t.pages.includes(lesson.id));
  const curatedNames = new Set(curated.map(t => t.term));
  const missing = srcTerms.filter(t => !curatedNames.has(t));
  const anchors = lesson.page_anchors;
  const marks = lesson.marks.map(m => m.anchor);
  const dead = marks.filter(a => !terms.some(t => t.anchors.includes(a)));
  const termAnchors = curated.flatMap(t => t.anchors.filter(a => a.startsWith(lesson.id + '-')));
  const unanchored = curated.filter(t => !t.anchors.some(a => a.startsWith(lesson.id + '-')));
  const foundGaps = candidates.filter(c => hasCandidate(srcText, c) && !curatedNames.has(c) && !terms.some(t => t.term === c));
  report.lessons.push({
    id: lesson.id,
    source_terms: srcTerms,
    curated_terms: curated.map(t => ({ term: t.term, status: t.status })),
    marks: marks.length,
    anchors: anchors.length,
    dead_marks: dead,
    unanchored_terms: unanchored.map(t => t.term),
    missing_curation: missing,
    candidate_gaps: foundGaps,
  });
  for (const g of foundGaps) report.gaps.push({ page: lesson.id, candidate: g, note: '正文出现，但本轮未收为词条' });
}

// 独立复核每页 DOM 与 PAGE_ANCHORS、chip 状态
report.integrity.pages = [];
for (const id of PILOT) {
  const file = path.join(OUT, `${id}.html`);
  if (!fs.existsSync(file)) {
    report.integrity.pages.push({ id, error: '构建产物不存在' });
    continue;
  }
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'));
  const doc = dom.window.document;
  const json = doc.getElementById('page-anchors');
  let pageAnchors = [];
  try { pageAnchors = JSON.parse(json ? json.textContent : '[]'); } catch (e) { /* noop */ }
  const domAnchors = [...doc.querySelectorAll('.mk[data-anchor]')].map(el => el.getAttribute('data-anchor'));
  const chips = [...doc.querySelectorAll('.chip[data-status]')].map(el => ({
    for: el.getAttribute('data-chip-for'),
    status: el.getAttribute('data-status'),
  }));
  const leaked = chips.filter(c => c.status === 'unverified_fact' || c.status === 'drafted');
  const legend = [...doc.querySelectorAll('.legend .legend-item[data-status]')].map(el => el.getAttribute('data-status'));
  report.integrity.pages.push({
    id,
    page_anchors: pageAnchors,
    dom_anchors: domAnchors,
    anchors_equal: JSON.stringify(pageAnchors) === JSON.stringify(domAnchors),
    marks_inside_math: doc.querySelectorAll('.katex .mk, .tex .mk').length,
    chips: chips.length,
    leaked_chips: leaked,
    legend_states: legend,
    legend_complete: ['verified', 'verified_definition', 'unverified_fact', 'drafted'].every(s => legend.includes(s)),
  });
}

report.totals = {
  source_lessons: manifest.lessons.length,
  processed_lessons: PILOT.length,
  remaining_lessons: report.remaining_lessons.length,
  source_terms: Object.values(extracted).reduce((a, x) => a + x.terms.length, 0),
  curated_terms: terms.length,
  on_page_terms: report.lessons.reduce((a, x) => a + x.curated_terms.length, 0),
  marks: report.lessons.reduce((a, x) => a + x.marks, 0),
  claims: claims.length,
  candidate_gaps: report.gaps.length,
};

fs.mkdirSync(path.join(ROOT, 'acceptance'), { recursive: true });
fs.writeFileSync(path.join(ROOT, `acceptance/scan-report${TAG}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log('scan ok');
console.log(`  已处理 ${PILOT.length}/${manifest.lessons.length} 节，剩余 ${report.remaining_lessons.length} 节`);
console.log(`  源词条 ${report.totals.source_terms} · 已并入 ${terms.length} · 本页 ${report.totals.on_page_terms} · 勾画 ${report.totals.marks}`);
console.log(`  缺口候选 ${report.gaps.length}：${report.gaps.map(g => `${g.page}:${g.candidate}`).join(' · ') || '无'}`);
for (const p of report.integrity.pages) {
  console.log(`  ${p.id}: anchors=${p.anchors_equal ? 'exact' : 'MISMATCH'} · mk-in-math=${p.marks_inside_math} · leaked-chips=${p.leaked_chips.length} · legend=${p.legend_complete ? '4/4' : 'INCOMPLETE'}`);
}
