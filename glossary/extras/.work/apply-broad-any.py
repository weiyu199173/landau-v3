#!/usr/bin/env python3
"""Apply broad-standard patches to glossary/extras/volNN.json.

Usage: python3 apply-broad-any.py <volume 2..6> <patch.json>
patch.json = {"t-vol02-0001": {"origin": "...", "history": "..."}, ...}

Rules enforced:
- id must exist; field must currently be empty
- forbidden vague phrases rejected
- four-field total <= 120 chars
- appends filled field names to broad_fields
- recomputes status
- refreshes PROGRESS-volNN.md after each flush
"""
import json
import os
import sys
import datetime

ROOT = os.path.expanduser("~/Documents/landau-v3/glossary")
FIELDS = ("origin", "history", "misconception", "further")
BROAD = ("origin", "history")
BANNED = ("据说", "相传", "一般认为", "听说", "据传", "据称")


def nchars(e):
    return len("".join(e.get(k) or "" for k in FIELDS))


def progress(doc, vol, total, last_ids):
    es = doc["entries"]
    ok = sum(1 for e in es if e["status"] == "ok")
    partial = len(es) - ok
    filled = [e for e in es if e.get("broad_fields")]
    both = sum(1 for e in filled if set(e["broad_fields"]) >= {"origin", "history"})
    only_o = sum(1 for e in filled if e["broad_fields"] == ["origin"])
    only_h = sum(1 for e in filled if e["broad_fields"] == ["history"])
    remain = sum(1 for e in es if not e["origin"].strip() or not e["history"].strip())
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    lines = [
        f"# PROGRESS vol{vol:02d}",
        "",
        f"- 目标条数：{total}",
        f"- 已补写条数：{len(filled)}",
        f"- 剩余待补：{remain}",
        f"- ok：{ok}",
        f"- partial：{partial}",
        f"- 最后写入：{', '.join(last_ids) if last_ids else '无'}",
        f"- 更新时间：{now}",
        f"- 状态：{'完成' if remain == 0 else '进行中'}",
        "",
        "## broad_fields 分布",
        "",
        f"- 仅 origin：{only_o}",
        f"- 仅 history：{only_h}",
        f"- origin + history：{both}",
        "",
        "## 校验",
        "",
        f"- 条目数与 glossary/vol{vol:02d}.json 一致（{len(es)} / {total}）",
        f"- 四段合计超过 120 字：{sum(1 for e in es if nchars(e) > 120)}",
        f"- status 与留空/sources 不一致：{sum(1 for e in es if (e['status'] == 'ok') != (all((e.get(k) or '').strip() for k in FIELDS) and bool(e.get('sources'))))}",
        f"- 禁用语命中：{sum(1 for e in es for k in BROAD for w in BANNED if w in (e.get(k) or ''))}",
    ]
    p = os.path.join(ROOT, "extras", f"PROGRESS-vol{vol:02d}.md")
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    os.replace(tmp, p)


def main():
    vol = int(sys.argv[1])
    patch_path = sys.argv[2]
    out_path = os.path.join(ROOT, "extras", f"vol{vol:02d}.json")
    glos = json.load(open(os.path.join(ROOT, f"vol{vol:02d}.json"), encoding="utf-8"))
    order = {e["id"]: i for i, e in enumerate(glos)}
    doc = json.load(open(out_path, encoding="utf-8"))
    by = {e["id"]: e for e in doc["entries"]}
    patch = json.load(open(patch_path, encoding="utf-8"))
    last_ids = []
    errs = []
    for eid, add in patch.items():
        if eid not in by:
            errs.append(f"unknown id {eid}")
            continue
        e = by[eid]
        for k in BROAD:
            if k not in add or not str(add[k]).strip():
                continue
            text = str(add[k]).strip()
            if (e.get(k) or "").strip():
                errs.append(f"{eid} {k} already filled")
                continue
            if any(w in text for w in BANNED):
                errs.append(f"{eid} {k} contains banned phrase")
                continue
            e[k] = text
            bf = set(e.get("broad_fields") or [])
            bf.add(k)
            e["broad_fields"] = [x for x in BROAD if x in bf]
        n = nchars(e)
        if n > 120:
            errs.append(f"{eid} total {n} > 120")
            continue
        filled = all((e.get(k) or "").strip() for k in FIELDS)
        want = "ok" if (filled and bool(e.get("sources"))) else "partial"
        e["status"] = want
        last_ids.append(eid)
    if errs:
        print("\n".join(errs))
        sys.exit(1)
    doc["entries"].sort(key=lambda e: order[e["id"]])
    tmp = out_path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, out_path)
    progress(doc, vol, len(glos), last_ids)
    print(f"patched {len(last_ids)} in vol{vol:02d}; max chars {max(nchars(e) for e in doc['entries'])}")


if __name__ == "__main__":
    main()
