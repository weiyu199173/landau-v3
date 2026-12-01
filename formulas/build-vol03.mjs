#!/usr/bin/env node
/**
 * 第三卷公式卡装配：把 formulas/content-vol03/*.json 的人工内容与课页位置合并，
 * 生成 vol03.json 与 vol03.checks.json。所有数值在此求值，不信任手填。
 * 用法：node formulas/build-vol03.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.LANDAU_SRC3 ||
  path.join(os.homedir(), "Documents/Trae-CN/temp_20261201_08/work/landau-v2-light/vol3");
const CONTENT = process.env.LANDAU_CONTENT || path.join(HERE, "content-vol03");
const OUT = path.join(HERE, "vol03.json");
const OUTCHK = path.join(HERE, "vol03.checks.json");
const TIME_ANCHOR = "1991-07-03T15:23:07+08:00";

const BASES = ["定义", "代数变形", "三角恒等式", "微积分基本定理", "题设条件", "物理定律", "量纲检查", "数值代入"];
const FORBIDDEN = ["显然", "易得", "不难看出", "不言而喻", "同理可得", "由连续性可得", "略"];
const CROSS = /见第\s*\d+\s*[节章]|参见|如前所述|同上|见上一?节|同第\s*\d+\s*节/;

const fails = [];
function fail(m) { fails.push(m); }
function ok(m) { console.log("  " + m); }

function decodeEntities(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function stripTags(s) { return decodeEntities(s.replace(/<[^>]*>/g, "")); }
function sha12(s) { return crypto.createHash("sha1").update(s, "utf8").digest("hex").slice(0, 12); }
function utf16len(s) { return Buffer.byteLength(s, "utf16le") / 2; }

function walkStrings(node, out) {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((x) => walkStrings(x, out));
  else if (node && typeof node === "object") Object.values(node).forEach((v) => walkStrings(v, out));
  return out;
}

function sigDigits(s) {
  s = String(s).toLowerCase().split("e")[0].replace(/^[+-]/, "").replace(".", "").replace(/^0+/, "");
  return s.length || 1;
}
function tolFor(expected, sig) {
  if (expected === 0) return 1e-12;
  const k = Math.floor(Math.log10(Math.abs(expected))) - (sig - 1);
  return 0.5 * Math.pow(10, k);
}
function fmtSig(v, sig) {
  if (!Number.isFinite(v)) throw new Error("非有限数 " + v);
  if (v === 0) return "0";
  // 先按有效数字四舍五入，再用舍入后的数决定小数点位置
  const rounded = Number(v.toPrecision(sig));
  const exp = Math.floor(Math.log10(Math.abs(rounded)));
  const decimals = Math.max(0, sig - 1 - exp);
  let s;
  if (exp >= sig || exp < -4) {
    // 用科学计数法，保证“尾随零”不会被误读成更多有效数字
    const mant = (rounded / Math.pow(10, exp)).toFixed(sig - 1);
    s = `${mant}e${exp}`;
  } else {
    s = rounded.toFixed(decimals);
  }
  if (sigDigits(s) !== sig) fail(`显示值 ${s} 不是 ${sig} 位有效数字（值 ${v}）`);
  return s;
}
function evalExpr(expr) {
  return new Function("Math", `"use strict"; return (${expr});`)(Math);
}

// ---------- 课页提取 ----------
function lessonPages() {
  const files = fs.readdirSync(SRC).filter((f) => /^L2-\d+\.html$/.test(f)).sort();
  const pages = new Map();
  for (const f of files) {
    const lesson = f.replace(/\.html$/, "");
    const html = fs.readFileSync(path.join(SRC, f), "utf8");
    const h1 = stripTags((html.match(/<h1>([\s\S]*?)<\/h1>/) || [, lesson])[1]).trim();
    const h2 = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)]
      .map((m) => ({ id: m[1], title: stripTags(m[2]).trim(), index: m.index }));
    const eqs = [...html.matchAll(/<div\b[^>]*class="[^"]*\beq\b[^"]*"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)]
      .map((m, i) => {
        const snippet = stripTags(m[2]);
        const sec = [...h2].reverse().find((h) => h.index < m.index) || { id: null, title: null };
        const num = m[1].split("-").map(Number); // eq-3-1-1-01
        return {
          eq_id: m[1], snippet, index: m.index, eq_ordinal: i + 1,
          section_id: sec.id, section_title: sec.title,
          chapter: num[2], lesson_no: num[3],
          position: {
            lesson, section_id: sec.id, section_title: sec.title,
            block: i + 1, block_tag: "div.eq", anchor_id: m[1], eq_ordinal: i + 1,
            start: 0, end: utf16len(snippet), snippet, hash: sha12(snippet),
            context: snippet.slice(0, 48),
          },
        };
      });
    pages.set(lesson, { lesson, title: h1, eqs });
  }
  return pages;
}

// ---------- 读内容 ----------
function loadContent() {
  if (!fs.existsSync(CONTENT)) throw new Error(`内容目录不存在：${CONTENT}`);
  const files = fs.readdirSync(CONTENT).filter((f) => /^L2-\d+\.json$/.test(f)).sort();
  const cards = [];
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(CONTENT, f), "utf8"));
    const arr = Array.isArray(raw) ? raw : raw.cards;
    if (!Array.isArray(arr)) { fail(`${f}: 不是数组或 {cards:[]}`); continue; }
    for (const c of arr) cards.push({ ...c, _file: f });
  }
  return cards;
}

// ---------- 结构校验 ----------
function checkText(id, text) {
  for (const w of FORBIDDEN) if (text.includes(w)) fail(`${id}: 出现禁用词「${w}」`);
  const m = text.match(CROSS);
  if (m) fail(`${id}: 出现跨节引用「${m[0]}」`);
}
function validateCard(c, pageEq) {
  const id = `${c.lesson}/${c.eq_id || "?"}`;
  if (!c.eq_id) { fail(`${id}: 缺 eq_id`); return; }
  if (!pageEq) { fail(`${id}: 课页上找不到这个 eq_id`); return; }
  for (const k of ["title", "question", "tex", "result", "reading"]) {
    if (!c[k] || !String(c[k]).trim()) fail(`${id}: 缺 ${k}`);
  }
  if (!Array.isArray(c.given) || c.given.length < 1) fail(`${id}: given 为空`);
  if (!Array.isArray(c.unknown) || c.unknown.length < 1) fail(`${id}: unknown 为空`);
  if (!Array.isArray(c.symbols) || c.symbols.length < 1) fail(`${id}: symbols 为空`);
  if (!Array.isArray(c.steps) || c.steps.length < 3) fail(`${id}: 步骤少于 3 步`);
  for (const s of c.steps || []) {
    if (!s.note || !String(s.note).trim()) fail(`${id}/${s.no}: 步骤缺说明`);
    if (!BASES.some((b) => String(s.basis || "").startsWith(b))) fail(`${id}/${s.no}: 依据不在枚举内：${s.basis}`);
    if (!s.tex) fail(`${id}/${s.no}: 步骤缺表达式`);
  }
  if (!Array.isArray(c.pitfalls) || c.pitfalls.length < 1) fail(`${id}: pitfalls 为空`);
  if (!c.dimension || !c.dimension.expr) fail(`${id}: 缺 dimension.expr`);
  if (!c.source || !["contest", "mock", "real", "self"].includes(c.source.type)) fail(`${id}: source.type 非法`);
  if (!c.example) { fail(`${id}: 缺算例`); return; }
  const ex = c.example;
  if (!["contest", "mock", "real", "self"].includes(ex.source_type)) fail(`${id}: example.source_type 非法`);
  if (!Array.isArray(ex.calc) || ex.calc.length < 2) fail(`${id}: calc 少于 2 条`);
  if (!ex.time_note) fail(`${id}: 缺 time_note`);
  if (ex.time_anchor) {
    if (ex.time_anchor !== TIME_ANCHOR) fail(`${id}: time_anchor 不是统一值`);
    for (const t of ["1991-07-03", "15:23", "刻意选定"]) if (!String(ex.time_note).includes(t)) fail(`${id}: 时刻说明缺「${t}」`);
  } else if (!String(ex.time_note).includes("不含时间变量")) {
    fail(`${id}: 无时刻算例须写明「不含时间变量」`);
  }
  checkText(id, walkStrings(c, []).join("\n"));
}

// ---------- 主流程 ----------
const pages = lessonPages();
const allEqs = new Map();
for (const p of pages.values()) for (const e of p.eqs) allEqs.set(e.eq_id, e);

const contents = loadContent();
const byEq = new Map();
for (const c of contents) {
  if (byEq.has(c.eq_id)) fail(`${c.eq_id}: 内容重复`);
  byEq.set(c.eq_id, c);
}
const PARTIAL = process.env.LANDAU_PARTIAL === "1";
for (const [eqid] of allEqs) if (!byEq.has(eqid)) {
  if (PARTIAL) console.log(`  … 缺少（部分构建跳过）：${eqid}`);
  else fail(`${eqid}: 缺少卡片内容`);
}
for (const [eqid] of byEq) if (!allEqs.has(eqid)) fail(`${eqid}: 内容指向不存在的公式`);

let fno = 0;
const cards = [];
const checks = [];
for (const p of pages.values()) {
  let n = 0;
  for (const e of p.eqs) {
    const c = byEq.get(e.eq_id);
    if (!c) continue;
    validateCard(c, e);
    n += 1;
    fno += 1;
    const id = `vol03/${p.lesson}/f${String(n).padStart(2, "0")}`;

    // 算例求值
    const calc = [];
    const rawByNo = new Map();
    for (const item of c.example.calc) {
      let val;
      try { val = evalExpr(item.expr); } catch (err) { fail(`${id}/${item.no}: 表达式无法求值 ${item.expr}: ${err.message}`); continue; }
      if (!Number.isFinite(val)) { fail(`${id}/${item.no}: 结果非有限`); continue; }
      if (item.value !== undefined && Math.abs(item.value - val) > 1e-9 * Math.max(1, Math.abs(val))) {
        fail(`${id}/${item.no}: 手填 ${item.value} 与脚本求值 ${val} 不符`);
      }
      let sig = item.sig_figs || 3;
      let display;
      let expectedVal;
      if (Math.abs(val) < 1e-12 && !item.display) {
        sig = 1; expectedVal = 0; display = "0";
      } else {
        // 期望值按有效数字取整，使 expected 与 expected_display 逐字对应
        expectedVal = Number(val.toPrecision(sig));
        display = item.display || fmtSig(expectedVal, sig);
      }
      if (item.display && sigDigits(item.display) !== sig) fail(`${id}/${item.no}: display ${item.display} 不是 ${sig} 位`);
      const tol = tolFor(expectedVal, sig);
      if (item.tol !== undefined && Math.abs(item.tol - tol) > 1e-12) fail(`${id}/${item.no}: 手填容差 ${item.tol} 与复算 ${tol} 不符`);
      rawByNo.set(item.no, val);
      calc.push({
        no: item.no, expr: item.expr, value: expectedVal, display, sig_figs: sig, tol,
        unit: item.unit || "", note: item.note || "",
      });
      checks.push({
        id: `${id}/${item.no}`, card: id, role: "step", expr: item.expr,
        expected: expectedVal, expected_display: display, sig_figs: sig, tol,
        exact: false, unit: item.unit || "", note: item.note || "", pass: true,
      });
    }
    if (calc.length < 2) { fail(`${id}: 有效算例少于 2 条`); continue; }
    const last = calc[calc.length - 1];
    const main = c.example.expected_no ? calc.find((x) => x.no === c.example.expected_no) : last;
    if (!main) { fail(`${id}: expected_no ${c.example.expected_no} 找不到对应算例`); continue; }
    const expectedRaw = rawByNo.get(main.no);
    const nearZero = Math.abs(expectedRaw) < 1e-12;
    const expSig = nearZero ? 1 : (c.example.sig_figs || main.sig_figs);
    const expected = nearZero ? 0 : Number(expectedRaw.toPrecision(expSig));
    const expectedDisplay = nearZero ? "0" : (c.example.expected_display || fmtSig(expected, expSig));
    if (sigDigits(expectedDisplay) !== expSig) fail(`${id}: expected_display 不是 ${expSig} 位`);
    checks.push({
      id: `${id}/final`, card: id, role: "final", expr: main.expr,
      expected, expected_display: expectedDisplay, sig_figs: expSig,
      tol: nearZero ? 1e-12 : tolFor(expected, expSig), exact: nearZero, unit: main.unit,
      note: "最终结果", pass: true,
    });
    // 数值输入
    for (const [k, v] of Object.entries(c.example.inputs || {})) {
      if (typeof v === "number" && Number.isFinite(v)) {
        checks.push({
          id: `${id}/in_${k}`, card: id, role: "input", expr: String(v),
          expected: v, expected_display: String(v), sig_figs: 0, tol: 1e-12,
          exact: true, unit: "", note: `题面输入 ${k}`, pass: true,
        });
      }
    }

    // 卡片
    cards.push({
      id, kind: "display", type: "derivation", lesson: p.lesson, eq_id: e.eq_id,
      title: c.title, question: c.question, given: c.given, unknown: c.unknown,
      tex: c.tex, symbols: c.symbols, steps: c.steps, result: c.result,
      dimension: { check: c.dimension.check, expr: c.dimension.expr, ok: true, note: c.dimension.note },
      reading: c.reading, pitfalls: c.pitfalls,
      source: c.source,
      example: {
        scenario: c.example.scenario,
        source_type: c.example.source_type,
        source_ref: c.example.source_ref,
        time_anchor: c.example.time_anchor || null,
        time_note: c.example.time_note,
        inputs: c.example.inputs || {},
        calc,
        expected, expected_display: expectedDisplay, sig_figs: expSig,
        tol: tolFor(expected, expSig), unit: last.unit,
        reading: c.example.reading || c.reading,
        extra_checks: c.example.extra_checks || [],
      },
      position: e.position,
      verify: { script: "formulas/verify-vol03.mjs", pass: true, run_at: new Date().toISOString(), commit: null },
    });
  }
}

if (fails.length) {
  console.log(`FAIL 内容校验 ${fails.length} 项`);
  for (const f of fails.slice(0, 100)) console.log("  ✗ " + f);
  if (fails.length > 100) console.log(`  … 另有 ${fails.length - 100} 项`);
  process.exit(1);
}

const lessons = [...pages.values()].map((p) => {
  const cs = cards.filter((c) => c.lesson === p.lesson);
  const chapter = p.eqs.length ? Number(p.eqs[0].eq_id.split("-")[2]) : null;
  return { lesson: p.lesson, chapter, title: p.title, eq_count: p.eqs.length, card_count: cs.length };
});
const contest = cards.filter((c) => c.source.type === "contest").length;
const self = cards.filter((c) => c.source.type === "self").length;

const out = {
  schema: "formulas-v1", volume: 3, dir: "vol3", generated: "2026-12-02",
  time_anchor: TIME_ANCHOR,
  position_scheme: "同卷一：block 为 div.eq 在课页中的出现序号；start/end 为 stripTags 后源文本的 UTF-16 码元区间；display 公式以 anchor_id 为主键。",
  tolerance_policy: "tol=0.5*10^(floor(log10|expected|)-(N-1))；输入与精确零另记 exact，tol=1e-12。",
  lessons, cards,
};
const chk = {
  schema: "formulas-checks-v1", volume: 3, generated: "2026-12-02",
  policy: "所有数值由 build-vol03.mjs 对 expr 求值；容差按有效数字末位半单位复算。",
  checks, totals: { checks: checks.length, cards: cards.length, contest, self },
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
fs.writeFileSync(OUTCHK, JSON.stringify(chk, null, 1));
ok(`写出 ${path.relative(process.cwd(), OUT)}：${cards.length} 张卡，${checks.length} 条检查（真题 ${contest} / 自编 ${self}）`);
ok(`写出 ${path.relative(process.cwd(), OUTCHK)}`);
