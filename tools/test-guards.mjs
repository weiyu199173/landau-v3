#!/usr/bin/env node
/**
 * 守卫测试：对临时副本注入违规数据，确认 build.mjs 非零退出（硬失败），
 * 而不是静默降级。覆盖：外键、citable、本课正文桶、著作登记、锚点、
 * 勾画落进公式、自拟占比、勘误残留 LaTeX、词条失锚。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VOL = Number(process.env.LANDAU_VOL || 1);
const VOLS = String(VOL).padStart(2, '0');
const PREFIX = `L${VOL - 1}-`;
const ED2 = process.env.LANDAU_EDITION === '2' || VOL === 2;
const CONTENT = ED2 ? `content/vol${VOLS}-ed2` : `content/vol${VOLS}`;
const TAG = (ED2 ? '-ed2' : '') + (VOL === 1 ? '' : `-vol${VOLS}`);
const LESSONS = fs.readdirSync(path.join(ROOT, CONTENT))
  .filter(f => new RegExp(`^${PREFIX}\\d{2}\\.json$`).test(f))
  .map(f => f.replace(/\.json$/, ''))
  .sort();
if (!LESSONS.length) {
  console.error(`GUARDS FAIL: ${CONTENT} 没有课节配置`);
  process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landau-v3-guards-'));

function copyProject() {
  for (const d of ['tools', 'glossary', 'content', 'src', 'assets']) {
    fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true });
  }
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
  const nm = path.join(tmp, 'node_modules');
  if (!fs.existsSync(nm)) fs.symlinkSync(path.join(ROOT, 'node_modules'), nm, 'dir');
}
function resetAll() {
  const files = ['glossary/terms.json', 'glossary/sources.json', 'glossary/claims.json', `${CONTENT}/errata.json`,
    ...LESSONS.slice(0, 4).map(id => `${CONTENT}/${id}.json`)];
  for (const f of files) {
    if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
  }
}
function mutate(file, fn) {
  const p = path.join(tmp, file);
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  fn(data);
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
function runBuild() {
  return spawnSync(process.execPath, ['--max-old-space-size=4096', 'tools/build.mjs'], {
    cwd: tmp,
    encoding: 'utf8',
    env: { ...process.env, LANDAU_EDITION: ED2 ? '2' : '1', LANDAU_VOL: String(VOL) },
  });
}
function expectFail(name, mutateFn, expectText) {
  resetAll();
  mutateFn();
  const r = runBuild();
  const output = `${r.stdout || ''}${r.stderr || ''}`;
  const ok = r.status !== 0 && output.includes('BUILD FAIL') && (!expectText || output.includes(expectText));
  return { name, ok, status: r.status, expected: expectText || 'BUILD FAIL', output: output.trim().split('\n').slice(0, 6).join('\n') };
}

copyProject();

const tests = [];
tests.push(expectFail('verified 词条缺 source_id', () => {
  mutate('glossary/terms.json', d => {
    const t = d.terms.find(x => x.id === 'term.vieta');
    t.source_id = null;
  });
}, 'source_id 为空'));

tests.push(expectFail('verified 词条挂 citable=false 来源', () => {
  mutate('glossary/sources.json', d => {
    d.sources.find(x => x.source_id === 'src.euclid-elements').citable = false;
  });
}, 'citable=false'));

tests.push(expectFail('本课正文事实句含书名号', () => {
  mutate('glossary/claims.json', d => {
    d.claims.find(x => x.id === 'claim.L0-01.course.subtraction').text = '《九章算术》载有减法法则。';
  });
}, '书名号'));

tests.push(expectFail('事实句提到未登记著作', () => {
  mutate('glossary/claims.json', d => {
    d.claims.find(x => x.id === 'claim.L0-03.history.euclid').text = '《不存在的书》给出三角不等式。';
  });
}, '未登记该著作'));

tests.push(expectFail('DOM 锚点与 PAGE_ANCHORS 不一致', () => {
  mutate(`${CONTENT}/${LESSONS[0]}.json`, d => { d.page_anchors[0] = `${LESSONS[0]}-a99`; });
}, 'PAGE_ANCHORS'));

tests.push(expectFail('勾画文本落进公式内部', () => {
  mutate(`${CONTENT}/${LESSONS[0]}.json`, d => { d.marks[0].text = 'a-b=a+(-b)'; });
}, '找不到勾画文本'));

tests.push(expectFail('自拟算例占比 ≥ 10%', () => {
  for (const id of LESSONS.slice(0, 4)) {
    const file = `${CONTENT}/${id}.json`;
    if (!fs.existsSync(path.join(tmp, file))) continue;
    mutate(file, d => {
      for (const e of d.examples) {
        e.self = true;
        delete e.source_id;
      }
    });
  }
}, '自拟算例占比'));

if (!ED2) {
  tests.push(expectFail('勘误残留原始 LaTeX', () => {
    mutate(`${CONTENT}/errata.json`, d => {
      d.errata[0].suggestion_html = '坏公式 \\(x';
    });
  }, '残留原始 LaTeX'));
}

tests.push(expectFail('词条勾画失锚', () => {
  mutate('glossary/terms.json', d => {
    d.terms.find(x => x.id === 'term.power').anchors = [];
  });
}, '没有勾画锚点'));

fs.rmSync(tmp, { recursive: true, force: true });

const report = {
  tested_at: new Date().toISOString(),
  edition: ED2 ? 2 : 1,
  total: tests.length,
  passed: tests.filter(t => t.ok).length,
  ok: tests.every(t => t.ok),
  tests,
};
fs.writeFileSync(path.join(ROOT, `acceptance/guards-report${TAG}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log(`guards (edition ${ED2 ? 2 : 1})`);
for (const t of tests) {
  console.log(`  ${t.ok ? 'PASS' : 'FAIL'}  ${t.name}  (exit=${t.status})`);
}
console.log(`  ${report.passed}/${report.total} 守卫按预期硬失败`);
if (!report.ok) process.exit(1);
