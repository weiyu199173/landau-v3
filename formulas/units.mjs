/**
 * 极小的量纲代数：把 "m^2/s^2 / (m/s^2) == m" 这样的式子化成基本量指数向量再比较。
 * 支持 + - * / ^ ( ) 与整数指数；没有数值系数，系数一律忽略。
 */
const BASE = ["m", "s", "kg", "A", "K", "mol", "cd"];
const DERIVED = {
  Hz: { s: -1 },
  N: { kg: 1, m: 1, s: -2 },
  J: { kg: 1, m: 2, s: -2 },
  W: { kg: 1, m: 2, s: -3 },
  Pa: { kg: 1, m: -1, s: -2 },
  C: { A: 1, s: 1 },
  V: { kg: 1, m: 2, s: -3, A: -1 },
  F: { kg: -1, m: -2, s: 4, A: 2 },
  Ohm: { kg: 1, m: 2, s: -3, A: -2 },
  H: { kg: 1, m: 2, s: -2, A: -2 },
  T: { kg: 1, s: -2, A: -1 },
  Wb: { kg: 1, m: 2, s: -2, A: -1 },
  S: { kg: -1, m: -2, s: 3, A: 2 },
  rad: {},
};

function zero() { return {}; }
function add(a, b, sign = 1) {
  const r = {};
  for (const k of BASE) {
    const v = (a[k] || 0) + sign * (b[k] || 0);
    if (v !== 0) r[k] = v;
  }
  return r;
}
function scale(a, n) {
  const r = {};
  for (const k of BASE) {
    const v = (a[k] || 0) * n;
    if (v !== 0) r[k] = v;
  }
  return r;
}
function norm(a) {
  return BASE.filter((k) => a[k]).map((k) => `${k}^${a[k]}`).join("*") || "1";
}

function tokenize(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (s.startsWith("==", i)) { out.push("=="); i += 2; continue; }
    if ("+-*/^()".includes(ch)) { out.push(ch); i++; continue; }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9]/.test(s[j])) j++;
      out.push({ num: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      out.push({ id: s.slice(i, j) });
      i = j;
      continue;
    }
    throw new Error(`量纲式里有不认识的字符「${ch}」`);
  }
  return out;
}

function parseSide(tokens) {
  let p = 0;
  function peek() { return tokens[p]; }
  function eat(t) {
    if (JSON.stringify(tokens[p]) !== JSON.stringify(t)) throw new Error(`量纲式期望 ${JSON.stringify(t)}`);
    p++;
  }
  function factor() {
    const t = peek();
    if (t === "(") { eat("("); const v = expr(); eat(")"); return v; }
    if (t === "+") { eat("+"); return factor(); }
    if (t === "-") { eat("-"); const v = factor(); return scale(v, -1); }
    if (t && typeof t === "object" && "id" in t) {
      p++;
      if (t.id in DERIVED) return { ...DERIVED[t.id] };
      if (BASE.includes(t.id)) return { [t.id]: 1 };
      throw new Error(`未知单位「${t.id}」`);
    }
    if (t && typeof t === "object" && "num" in t) {
      p++;
      return zero();
    }
    throw new Error("量纲式在因子处断了");
  }
  function term() {
    let v = factor();
    if (peek() === "^") {
      eat("^");
      const t = peek();
      if (!t || typeof t !== "object" || !("num" in t)) throw new Error("量纲指数必须是整数");
      p++;
      v = scale(v, t.num);
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === "*" || peek() === "/") {
      const op = peek(); p++;
      const r = term();
      v = op === "*" ? add(v, r, 1) : add(v, r, -1);
    }
    return v;
  }
  const v = expr();
  if (p !== tokens.length) throw new Error("量纲式有多余记号");
  return v;
}

export function parseDimension(expr) {
  if (typeof expr !== "string" || !expr.includes("==")) {
    return { ok: false, msg: "量纲式必须含 ==" };
  }
  const [l, r] = expr.split("==");
  try {
    const lhs = parseSide(tokenize(l));
    const rhs = parseSide(tokenize(r));
    const equal = norm(lhs) === norm(rhs);
    return { ok: equal, msg: equal ? "" : `左边 ${norm(lhs)}，右边 ${norm(rhs)}`, lhs: norm(lhs), rhs: norm(rhs) };
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}
