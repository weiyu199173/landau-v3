#!/usr/bin/env node
/**
 * 第二卷公式卡复算与结构校验。
 * 用法：node formulas/verify-vol02.mjs
 * 只读课页；任何数值、容差、位置、量纲或结构不合格即非零退出。
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { parseDimension } from "./units.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VOL = path.join(HERE, "vol02.json");
const CHK = path.join(HERE, "vol02.checks.json");
const SRC = process.env.LANDAU_SRC2 ||
  path.join(os.homedir(), "Documents/Trae-CN/temp_20261201_08/work/landau-v2-light/vol2");

const BASES = ["定义", "代数变形", "三角恒等式", "微积分基本定理", "题设条件", "物理定律", "量纲检查", "数值代入"];
const FORBIDDEN = ["显然", "易得", "不难看出", "不言而喻", "同理可得", "由连续性可得", "略"];
const CROSS = /见第\s*\d+\s*[节章]|参见|如前所述|同上|见上一?节|同第\s*\d+\s*节/;

const fails = [];
const notes = [];
function fail(msg) { fails.push(msg); }
function ok(msg) { notes.push(msg); }

const data = JSON.parse(fs.readFileSync(VOL, "utf8"));
const checks = JSON.parse(fs.readFileSync(CHK, "utf8"));

function sigDigits(s) {
  s = String(s).toLowerCase().split("e")[0].replace(/^[+-]/, "").replace(".", "").replace(/^0+/, "");
  return s.length || 1;
}
function tolFor(expected, sig) {
  if (expected === 0) return 1e-12;
  const k = Math.floor(Math.log10(Math.abs(expected))) - (sig - 1);
  return 0.5 * Math.pow(10, k);
}
function sha12(s) { return crypto.createHash("sha1").update(s, "utf8").digest("hex").slice(0, 12); }
function decodeEntities(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function stripTags(s) { return decodeEntities(s.replace(/<[^>]*>/g, "")); }
function walkStrings(node, out, skipKeys = new Set()) {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((x) => walkStrings(x, out, skipKeys));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (skipKeys.has(k)) continue;
      walkStrings(v, out, skipKeys);
    }
  }
  return out;
}
function lessonHtml(lesson) {
  const p = path.join(SRC, lesson + ".html");
  if (!fs.existsSync(p)) throw new Error(`找不到课页 ${p}`);
  return fs.readFileSync(p, "utf8");
}
function eqIds(html) {
  return [...html.matchAll(/<div\b[^>]*class="[^"]*\beq\b[^"]*"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)]
    .map((m) => ({ id: m[1], inner: stripTags(m[2]) }));
}

// ---------- 1. 数值复算 ----------
for (const ch of checks.checks) {
  let val;
  try {
    val = new Function("Math", `"use strict"; return (${ch.expr});`)(Math);
  } catch (e) {
    fail(`${ch.id}: 表达式无法求值 ${JSON.stringify(ch.expr)}: ${e.message}`);
    continue;
  }
  const tol = ch.exact ? 1e-12 : tolFor(ch.expected, ch.sig_figs);
  if (Math.abs(tol - ch.tol) > 1e-12) fail(`${ch.id}: 容差记录 ${ch.tol} 与按有效数字复算 ${tol} 不一致`);
  if (Math.abs(val - ch.expected) > ch.tol + 1e-15) {
    fail(`${ch.id}: ${ch.expr} = ${val}，期望 ${ch.expected}，偏差 ${Math.abs(val - ch.expected)} > 容差 ${ch.tol}`);
  }
  if (!ch.exact && sigDigits(ch.expected_display) !== ch.sig_figs) {
    fail(`${ch.id}: 期望值显示 ${ch.expected_display} 不是 ${ch.sig_figs} 位有效数字`);
  }
  if (ch.pass !== true) fail(`${ch.id}: checks.json 未标记 pass`);
}

// ---------- 2. 卡片结构与文本 ----------
const cards = data.cards;
const ids = new Set();
let contestCards = 0;
for (const c of cards) {
  if (ids.has(c.id)) fail(`${c.id}: 卡片 id 重复`);
  ids.add(c.id);
  if (c.type !== "derivation") fail(`${c.id}: type 应为 derivation`);
  if (!Array.isArray(c.steps) || c.steps.length < 3) fail(`${c.id}: 步骤少于 3 步`);
  for (const s of c.steps || []) {
    if (!s.note || !String(s.note).trim()) fail(`${c.id}/${s.no}: 步骤缺少说明`);
    if (!BASES.some((b) => String(s.basis || "").startsWith(b))) fail(`${c.id}/${s.no}: 依据不在枚举内：${s.basis}`);
  }
  const strings = walkStrings(c, [], new Set(["position"]));
  const text = strings.join("\n");
  for (const w of FORBIDDEN) if (text.includes(w)) fail(`${c.id}: 出现禁用词「${w}」`);
  const m = text.match(CROSS);
  if (m) fail(`${c.id}: 出现跨节引用「${m[0]}」`);
  if (!c.example || !c.example.calc || c.example.calc.length < 1) fail(`${c.id}: 缺少数值算例`);
  if (c.example && c.example.time_anchor) {
    for (const t of ["1991-07-03", "15:23", "刻意选定"]) {
      if (!String(c.example.time_note || "").includes(t)) fail(`${c.id}: 时刻说明缺少「${t}」`);
    }
    if (c.example.time_anchor !== data.time_anchor) fail(`${c.id}: time_anchor 不等于统一值`);
  } else if (c.example && !String(c.example.time_note || "").includes("不含时间变量")) {
    fail(`${c.id}: 无时刻算例须写明「不含时间变量」`);
  }
  if (!c.pitfalls || c.pitfalls.length < 1) fail(`${c.id}: 缺少常见错法`);
  if (c.verify?.script !== "formulas/verify-vol02.mjs") fail(`${c.id}: verify.script 路径不对`);
  if (!c.source || !["contest", "mock", "real", "self"].includes(c.source.type)) fail(`${c.id}: source.type 非法`);
  if (c.source?.type === "contest") {
    contestCards += 1;
    const ref = String(c.source.ref || "");
    if (!/(19|20)\d{2}/.test(ref) || !/(第\s*\d+\s*题|Q\s*\d+)/.test(ref)) {
      fail(`${c.id}: 真题 source_ref 须含年份与题号：${ref}`);
    }
  }
  if (c.example?.source_type === "contest") {
    if (!/(19|20)\d{2}/.test(String(c.example.source_ref || ""))) fail(`${c.id}: example.source_ref 缺年份`);
  }
  if (!c.dimension || !c.dimension.expr) fail(`${c.id}: 缺可执行量纲式`);
  else {
    const d = parseDimension(c.dimension.expr);
    if (!d.ok) fail(`${c.id}: 量纲检查不通过：${d.msg}`);
    if (c.dimension.ok !== true) fail(`${c.id}: dimension.ok 未标记 true`);
  }
}

// ---------- 3. 覆盖率与位置 ----------
for (const les of data.lessons) {
  const html = lessonHtml(les.lesson);
  const eqs = eqIds(html);
  const disp = cards.filter((c) => c.lesson === les.lesson && c.kind === "display");
  if (eqs.length !== disp.length) fail(`${les.lesson}: 页面 .eq 数 ${eqs.length}，display 卡片数 ${disp.length}`);
  const pageIds = new Set(eqs.map((e) => e.id));
  for (const c of disp) {
    if (!pageIds.has(c.eq_id)) fail(`${c.id}: 页面上找不到 ${c.eq_id}`);
    const e = eqs.find((x) => x.id === c.eq_id);
    if (!e) continue;
    if (e.inner !== c.position.snippet) fail(`${c.id}: position.snippet 与页面内文不一致`);
    if (c.position.start !== 0 || c.position.end !== c.position.snippet.length) {
      const u16 = Buffer.byteLength(c.position.snippet, "utf16le") / 2;
      if (c.position.end !== u16) fail(`${c.id}: position.end 不是 UTF-16 长度`);
    }
    if (sha12(c.position.snippet) !== c.position.hash) fail(`${c.id}: position.hash 不符`);
  }
  ok(`${les.lesson}: ${disp.length} 张卡对齐 ${eqs.length} 个 .eq`);
}

// ---------- 4. 汇总 ----------
for (const c of cards) {
  const own = checks.checks.filter((x) => x.card === c.id);
  if (own.length === 0) fail(`${c.id}: checks.json 中没有数值条目`);
}
for (const ch of checks.checks) {
  if (!ids.has(ch.card)) fail(`${ch.id}: 指向不存在的卡片 ${ch.card}`);
}
const selfCards = cards.filter((c) => c.source.type === "self").length;

if (fails.length === 0) {
  console.log(`PASS  卡片 ${cards.length} 张，数值 ${checks.checks.length} 条，课节 ${data.lessons.length} 个（真题 ${contestCards} / 自编 ${selfCards}）`);
  for (const n of notes) console.log("  " + n);
  process.exit(0);
} else {
  console.log(`FAIL  ${fails.length} 项`);
  for (const f of fails.slice(0, 80)) console.log("  ✗ " + f);
  if (fails.length > 80) console.log(`  … 另有 ${fails.length - 80} 项`);
  process.exit(1);
}
