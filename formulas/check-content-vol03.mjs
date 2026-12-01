#!/usr/bin/env node
/**
 * 内容分片自检：node formulas/check-content.mjs formulas/content-vol03/L2-03.json [...]
 * 只查结构与可执行性；课页对齐由 build-vol03.mjs 负责。
 */
import fs from "node:fs";
import { parseDimension } from "./units.mjs";

const BASES = ["定义", "代数变形", "三角恒等式", "微积分基本定理", "题设条件", "物理定律", "量纲检查", "数值代入"];
const FORBIDDEN = ["显然", "易得", "不难看出", "不言而喻", "同理可得", "由连续性可得", "略"];
const CROSS = /见第\s*\d+\s*[节章]|参见|如前所述|同上|见上一?节|同第\s*\d+\s*节/;
const TIME_ANCHOR = "1991-07-03T15:23:07+08:00";

function sigDigits(s) {
  s = String(s).toLowerCase().split("e")[0].replace(/^[+-]/, "").replace(".", "").replace(/^0+/, "");
  return s.length || 1;
}
function fmtSig(v, sig) {
  if (v === 0) return "0";
  let s = v.toPrecision(sig);
  if (s.includes("e")) {
    const n = Number(s);
    s = n.toFixed(Math.max(0, sig - 1 - Math.floor(Math.log10(Math.abs(n)))));
  }
  return s;
}
function walkStrings(node, out = []) {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((x) => walkStrings(x, out));
  else if (node && typeof node === "object") Object.values(node).forEach((v) => walkStrings(v, out));
  return out;
}

const fails = [];
function fail(f, m) { fails.push(`${f}: ${m}`); }

for (const file of process.argv.slice(2)) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const cards = Array.isArray(raw) ? raw : raw.cards;
  if (!Array.isArray(cards) || cards.length === 0) { fail(file, "空文件"); continue; }
  const seen = new Set();
  for (const c of cards) {
    const id = `${c.lesson}/${c.eq_id || "?"}`;
    if (!c.eq_id || !/^eq-3-\d+-\d+-\d+$/.test(c.eq_id)) { fail(id, "eq_id 形状不对"); continue; }
    if (seen.has(c.eq_id)) fail(id, "eq_id 重复");
    seen.add(c.eq_id);
    for (const k of ["title", "question", "tex", "result", "reading"]) if (!c[k]) fail(id, `缺 ${k}`);
    if (!Array.isArray(c.given) || !c.given.length) fail(id, "given 为空");
    if (!Array.isArray(c.unknown) || !c.unknown.length) fail(id, "unknown 为空");
    if (!Array.isArray(c.symbols) || !c.symbols.length) fail(id, "symbols 为空");
    if (!Array.isArray(c.steps) || c.steps.length < 3) fail(id, "步骤少于 3");
    for (const s of c.steps || []) {
      if (!s.tex) fail(id, `${s.no} 缺 tex`);
      if (!s.note) fail(id, `${s.no} 缺 note`);
      if (!BASES.some((b) => String(s.basis || "").startsWith(b))) fail(id, `${s.no} 依据非法 ${s.basis}`);
    }
    if (!Array.isArray(c.pitfalls) || c.pitfalls.length < 2) fail(id, "pitfalls 少于 2");
    if (!c.source || !["contest", "mock", "real", "self"].includes(c.source.type)) fail(id, "source.type 非法");
    if (!c.dimension || !c.dimension.expr) fail(id, "缺 dimension.expr");
    else {
      const d = parseDimension(c.dimension.expr);
      if (!d.ok) fail(id, `量纲式不通过：${d.msg}`);
    }
    const text = walkStrings(c).join("\n");
    for (const w of FORBIDDEN) if (text.includes(w)) fail(id, `禁用词「${w}」`);
    const m = text.match(CROSS);
    if (m) fail(id, `跨节引用「${m[0]}」`);

    const ex = c.example;
    if (!ex) { fail(id, "缺 example"); continue; }
    if (!["contest", "mock", "real", "self"].includes(ex.source_type)) fail(id, "example.source_type 非法");
    if (!ex.time_note) fail(id, "缺 time_note");
    if (ex.time_anchor) {
      if (ex.time_anchor !== TIME_ANCHOR) fail(id, "time_anchor 不是统一值");
      for (const t of ["1991-07-03", "15:23", "刻意选定"]) if (!String(ex.time_note).includes(t)) fail(id, `time_note 缺「${t}」`);
    } else if (!String(ex.time_note).includes("不含时间变量")) fail(id, "无时刻算例须写「不含时间变量」");
    if (!Array.isArray(ex.calc) || ex.calc.length < 2) { fail(id, "calc 少于 2"); continue; }
    for (const item of ex.calc) {
      if (!item.no || !item.expr) { fail(id, "calc 条目缺 no/expr"); continue; }
      let v;
      try { v = new Function("Math", `"use strict"; return (${item.expr});`)(Math); }
      catch (e) { fail(id, `${item.no} 不可求值：${e.message}`); continue; }
      if (!Number.isFinite(v)) fail(id, `${item.no} 非有限`);
      if (item.value !== undefined && Math.abs(item.value - v) > 1e-9 * Math.max(1, Math.abs(v))) {
        fail(id, `${item.no} 手填 ${item.value} 与求值 ${v} 不符`);
      }
      const sig = item.sig_figs || 3;
      if (item.display && sigDigits(item.display) !== sig) fail(id, `${item.no} display 不是 ${sig} 位`);
    }
  }
}

if (fails.length) {
  console.log(`FAIL ${fails.length} 项`);
  for (const f of fails.slice(0, 80)) console.log("  ✗ " + f);
  if (fails.length > 80) console.log(`  … 另有 ${fails.length - 80} 项`);
  process.exit(1);
}
console.log(`PASS ${process.argv.length - 2} 个内容文件`);
