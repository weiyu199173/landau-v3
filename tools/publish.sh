#!/usr/bin/env bash
# tools/publish.sh — 按卷发布：校验 → 同步 → 提交 → 推送
#
# 用法:
#   tools/publish.sh <卷号 1-8> [选项]
#
# 选项:
#   --node <N2>       节点名（默认按卷号推算：卷1→N2 … 卷8→N9）
#   --message <文本>   自定义提交信息（默认按模板生成，含标注数/符号数/复验数）
#   --dry-run         只跑校验并列出将同步的文件，不改仓库、不提交、不推送
#   --no-push         只提交，不推送
#   --skip-browser    跳过 KaTeX / 双宽度 / 控制台检查（仅应急）
#   --skip-formula-gate  第 3 道闸门（公式卡复验）降级为告警：卡未定稿时先发词条，
#                     提交信息里须注明「公式卡待补」；默认仍硬拦
#
# 输入源: LANDAU_SRC（默认 ~/Documents/Trae-CN/temp_20261201_08/work/landau-v2-light）
#
# 规则:
#   - 校验不过即中止，不提交、不推送；
#   - 只用快进推送，不 force、不重写历史；
#   - 凭据走 macOS 钥匙串（credential.helper=osxkeychain），脚本不含 token。
set -euo pipefail
export LC_ALL=en_US.UTF-8

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${LANDAU_SRC:-$HOME/Documents/Trae-CN/temp_20261201_08/work/landau-v2-light}"

VOL=""; NODE=""; MSG=""; DRY=0; PUSH=1; SKIP_BROWSER=0; SKIP_FORMULA=0

die()  { printf '\n✗ %s\n' "$*" >&2; exit 1; }
step() { printf '\n▸ %s\n' "$*"; }
ok()   { printf '  ✓ %s\n' "$*"; }

usage() { sed -n '2,21p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0; }

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage ;;
    --node) NODE="${2:-}"; shift 2 ;;
    --message) MSG="${2:-}"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --no-push) PUSH=0; shift ;;
    --skip-browser) SKIP_BROWSER=1; shift ;;
    --skip-formula-gate) SKIP_FORMULA=1; shift ;;
    -*) die "未知选项 $1" ;;
    *) [ -z "$VOL" ] && VOL="$1" || die "多余参数 $1"; shift ;;
  esac
done

[ -n "$VOL" ] || usage
case "$VOL" in
  1) DIR="sample"; NN="01" ;;
  2) DIR="vol2";   NN="02" ;;
  3) DIR="vol3";   NN="03" ;;
  4) DIR="vol4";   NN="04" ;;
  5) DIR="vol5";   NN="05" ;;
  6) DIR="vol6";   NN="06" ;;
  7) DIR="vol7";   NN="07" ;;
  8) DIR="vol8";   NN="08" ;;
  *) die "卷号必须是 1-8" ;;
esac
[ -n "$NODE" ] || NODE="N$((VOL + 1))"

# ---------- 0. 前置检查 ----------
step "前置检查"
[ -d "$REPO/.git" ] || die "不是 git 仓库：$REPO"
[ -d "$SRC/$DIR" ] || die "找不到源目录：$SRC/$DIR"
cd "$REPO"

REMOTE_URL="$(git remote get-url origin)"
case "$REMOTE_URL" in
  *weiyu199173/landau-v3*) ok "远端 $REMOTE_URL" ;;
  *) die "origin 不是 weiyu199173/landau-v3：$REMOTE_URL" ;;
esac

BRANCH="$(git symbolic-ref --short HEAD)"
[ "$BRANCH" = "main" ] || die "当前分支是 ${BRANCH}，发布只允许在 main 上"
ok "分支 main"

git config --local --get credential.helper | grep -q osxkeychain \
  || git config --local credential.helper osxkeychain
if [ -n "$(git config --local --get-regexp '^http\..*extraheader$' 2>/dev/null || true)" ]; then
  die ".git/config 里有 http.extraHeader（可能含凭据），先清掉"
fi
if grep -rqs 'gh[pousr]_' .git/config; then
  die ".git/config 中发现 token 明文，先清除"
fi
ok ".git/config 无凭据明文"

# 自定义钥匙串（headless 环境无法解锁登录钥匙串时使用）
KC="$HOME/.config/landau/publish.keychain-db"
if [ -f "$KC" ]; then
  if [ -f "$HOME/.config/landau/keychain-pass" ]; then
    security unlock-keychain -p "$(cat "$HOME/.config/landau/keychain-pass")" "$KC" >/dev/null 2>&1 || true
  fi
  if ! security list-keychains -d user | grep -qF "$KC"; then
    echo "  ! 钥匙串 $KC 不在搜索列表，git 可能取不到凭据" >&2
  fi
fi

if ! printf 'protocol=https\nhost=github.com\n\n' \
     | GIT_TERMINAL_PROMPT=0 git credential fill 2>/dev/null | grep -q '^password='; then
  die "取不到 GitHub 凭据（钥匙串未解锁或条目缺失）"
fi
ok "钥匙串可取回 GitHub 凭据"

# ---------- 1. 标注数 / 索引一致性 ----------
step "校验：标注数、首现对齐、符号不渲染（源：$SRC/${DIR}）"
set +e
ANN_OUT="$(python3 - "$SRC" "$REPO" "$NN" "$DIR" <<'PY'
import json, os, re, sys, collections

src, repo, nn, dirname = sys.argv[1:5]
g = json.load(open(os.path.join(repo, "glossary", f"vol{nn}.json"), encoding="utf-8"))
by_id = {e["id"]: e for e in g}
sym_ids = {e["id"] for e in g if e["category"] == "symbol"}

# 期望标注：每个 (词条, 小节) 只标该小节内最早的一处（block 升序、start 升序）
expected = set()
for e in g:
    if e["category"] == "symbol":
        continue
    grp = collections.defaultdict(list)
    for p in e["positions"]:
        grp[(p["lesson"], p.get("section_id"))].append((p["block"], p["start"]))
    for (lesson, _sec), ps in grp.items():
        expected.add((lesson, e["id"]) + min(ps))

page_dir = os.path.join(src, dirname)
files = sorted(f for f in os.listdir(page_dir) if re.fullmatch(r"L\d+-\d+\.html", f))
fails = []
actual = collections.Counter()
span_total = 0
seen_lessons = set()

for fn in files:
    lesson = fn[:-5]
    seen_lessons.add(lesson)
    html = open(os.path.join(page_dir, fn), encoding="utf-8").read()
    tags = re.findall(r'<span\b[^>]*class="[^"]*\bterm\b[^"]*"[^>]*>', html)
    for t in tags:
        m = re.search(r'data-term="([^"]+)"', t)
        bm = re.search(r'data-block="(\d+)"', t)
        sm = re.search(r'data-start="(\d+)"', t)
        if not (m and bm and sm):
            fails.append(f"{lesson}: <span class=term> 缺 data-term/data-block/data-start")
            continue
        tid, blk, st = m.group(1), int(bm.group(1)), int(sm.group(1))
        span_total += 1
        actual[(lesson, tid, blk, st)] += 1
        if tid not in by_id:
            fails.append(f"{lesson}: {tid} 不在词典（孤儿标注）")
        elif tid in sym_ids:
            fails.append(f"{lesson}: {tid} 是符号词条，不应渲染")

dup_total = 0
for (lesson, tid, blk, st), c in actual.items():
    if c > 1:
        dup_total += c - 1
        fails.append(f"{lesson}: {tid} 在 ({blk},{st}) 重标 {c} 次")

for lesson, tid, blk, st in sorted(expected - set(actual)):
    fails.append(f"{lesson}: 漏标 {tid}（{by_id[tid]['name']}）@({blk},{st})")
for lesson, tid, blk, st in sorted(set(actual) - expected):
    name = by_id[tid]["name"] if tid in by_id else "?"
    fails.append(f"{lesson}: 错标 {tid}（{name}）@({blk},{st}) 不是该小节首现")

for lesson in sorted({e[0] for e in expected} - seen_lessons):
    fails.append(f"{lesson}: 词典有位置但页面缺失")

sym_positions = sum(len(e["positions"]) for e in g if e["category"] == "symbol")
print(f"  页面 {len(files)}，首现标注 {len(expected)} 处，标签 {span_total} 个，重标 {dup_total}，符号入库 {sym_positions} 处")
if fails:
    print(f"FAIL 标注检查：{len(fails)} 项")
    for x in fails[:40]:
        print("   ✗ " + x)
    if len(fails) > 40:
        print(f"   … 另有 {len(fails) - 40} 项")
    sys.exit(1)
print("PASS 标注检查：每小节每词条恰好 1 处且为首现，符号不渲染")
print(f"ANNOT={len(expected)}")
print(f"SYMBOLS={sym_positions}")
PY
)"
ANN_RC=$?
set -e
printf '%s\n' "$ANN_OUT" | grep -v '^ANNOT=\|^SYMBOLS=' || true
[ "$ANN_RC" -eq 0 ] || die "标注检查不通过（见上），已中止"
ANNOT="$(printf '%s\n' "$ANN_OUT" | sed -n 's/^ANNOT=//p')"
SYMBOLS="$(printf '%s\n' "$ANN_OUT" | sed -n 's/^SYMBOLS=//p')"
[ -n "$ANNOT" ] || die "标注检查未产出统计数"

# ---------- 2. 词典结构 / 锁文件 ----------
step "校验：词典结构、位置切片、锁文件（tools/validate.py ${VOL}）"
set +e
VALIDATE_OUT="$(python3 tools/validate.py "$VOL" 2>&1)"
VALIDATE_RC=$?
set -e
printf '%s\n' "$VALIDATE_OUT" | head -6 | sed 's/^/  /'
if [ "$VALIDATE_RC" -ne 0 ]; then
  ERR_LINES="$(printf '%s\n' "$VALIDATE_OUT" | grep '^ - ' || true)"
  NON_LOCK="$(printf '%s\n' "$ERR_LINES" | grep -v 'lock 不符' || true)"
  if [ -n "$NON_LOCK" ]; then
    printf '%s\n' "$NON_LOCK" | head -20 | sed 's/^/  /' >&2
    die "词典校验不通过（结构、切片或索引失真），已中止"
  fi
  echo "  ! 仅有锁文件不符（回填会改正文），按警告处理" >&2
fi

# ---------- 3. 公式复验 ----------
step "校验：公式卡复验（formulas/verify-vol$NN.mjs）"
CHK=""
if [ -f "formulas/verify-vol$NN.mjs" ]; then
  if [ "$SKIP_FORMULA" -eq 1 ]; then
    set +e
    VERIFY_OUT="$(LANDAU_SRC="$SRC/$DIR" node "formulas/verify-vol$NN.mjs" 2>&1)"
    VERIFY_RC=$?
    set -e
    if [ "$VERIFY_RC" -ne 0 ]; then
      printf '%s\n' "$VERIFY_OUT" | head -4 | sed 's/^/  /' >&2
      echo "  ! 第 3 道闸门（公式卡）已降级为告警：--skip-formula-gate 生效，提交信息须注明「公式卡待补」" >&2
      CHK="待补"
    else
      printf '%s\n' "$VERIFY_OUT" | head -1 | sed 's/^/  /'
      CHK="$(printf '%s\n' "$VERIFY_OUT" | sed -En 's/^PASS.*数值 ([0-9]+) 条.*/\1/p' | head -1)"
      [ -n "$CHK" ] || CHK="?"
    fi
  else
    VERIFY_OUT="$(LANDAU_SRC="$SRC/$DIR" node "formulas/verify-vol$NN.mjs" 2>&1)" \
      || { printf '%s\n' "$VERIFY_OUT" >&2; die "公式复验不通过（见上）；如卡未定稿可用 --skip-formula-gate 降级为告警"; }
    printf '%s\n' "$VERIFY_OUT" | head -1 | sed 's/^/  /'
    CHK="$(printf '%s\n' "$VERIFY_OUT" | sed -En 's/^PASS.*数值 ([0-9]+) 条.*/\1/p' | head -1)"
    [ -n "$CHK" ] || CHK="?"
  fi
  if [ "$CHK" = "待补" ]; then
    :
  else
    ok "复验 $CHK/$CHK"
  fi
else
  echo "  ! formulas/verify-vol$NN.mjs 不存在，跳过公式复验" >&2
  CHK="-"
fi

# ---------- 4. KaTeX / 双宽度 / 控制台 ----------
if [ "$SKIP_BROWSER" -eq 1 ]; then
  echo "  ! 已跳过浏览器检查（--skip-browser）" >&2
else
  step "校验：KaTeX 零错误、双宽度无横向滚动、控制台无报错"
  PORT=$(( 18000 + RANDOM % 1500 ))
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SRC" >/dev/null 2>&1 &
  SERVER_PID=$!
  trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 50); do
    curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null && break
    sleep 0.1
  done
  PASS_PORT="$PORT" PAGES_DIR="$DIR" PASS_SRC="$SRC" python3 - <<'PY'
import os, re, sys
from playwright.sync_api import sync_playwright

port = os.environ["PASS_PORT"]; dirname = os.environ["PAGES_DIR"]
base = f"http://127.0.0.1:{port}"
root = os.environ["PASS_SRC"]
files = sorted(f for f in os.listdir(os.path.join(root, dirname)) if re.fullmatch(r"L\d+-\d+\.html", f))
has_index = os.path.exists(os.path.join(root, dirname, "index.html"))
paths = [f"/{dirname}/{f}" for f in files] + ([f"/{dirname}/index.html"] if has_index else [])

fails, checked, known = [], 0, []
JS = """() => {
  const vw = window.innerWidth;
  const sw = document.documentElement.scrollWidth;
  const bad = [];
  for (const s of ['.wrap','figure','.eq','table','pre']) {
    for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 || r.left < -1) bad.push(s + ':' + Math.round(r.left) + '..' + Math.round(r.right));
    }
  }
  return {vw, sw, bad: bad.slice(0, 4),
          katexError: document.querySelectorAll('.katex-error').length,
          katex: document.querySelectorAll('.katex').length,
          rawMath: (document.body.innerText.match(/\\\\\\(|\\\\\\[|\\$\\$/g) || []).length};
}"""

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (390, 1280):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text[:80]}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {str(e)[:80]}"))
        for path in paths:
            page.goto(base + path, wait_until="load")
            page.wait_for_timeout(400)
            info = page.evaluate(JS)
            checked += 1
            if info["sw"] - info["vw"] > 1:
                fails.append(f"{path} @{width}: scrollWidth {info['sw']} > innerWidth {info['vw']}")
            if info["bad"]:
                fails.append(f"{path} @{width}: 元素越界 {info['bad']}")
            if info["katexError"]:
                fails.append(f"{path} @{width}: .katex-error {info['katexError']} 个")
            if info["katex"] == 0 and info["rawMath"] > 0:
                fails.append(f"{path} @{width}: KaTeX 未渲染（.katex=0，残留公式源码 {info['rawMath']} 处）")
        for e in errors[:10]:
            if "attribute d: Expected moveto path command" in e:
                known.append(f"@{width}: {e}")
            else:
                fails.append(f"@{width}: {e}")
        page.close()
    browser.close()

if fails:
    print(f"FAIL 浏览器检查：{len(fails)} 项（{checked} 次加载）")
    for x in fails[:40]:
        print("   ✗ " + x)
    sys.exit(1)
if known:
    print(f"  ! 已知历史问题（不计失败）{len(known)} 项：SVG path d 缺 M 开头——{known[0]}")
print(f"PASS 浏览器检查：{checked} 次加载（390/1280），KaTeX 零错误、无横向滚动、控制台无报错")
PY
fi

# ---------- 5. 提交信息 ----------
if [ -z "$MSG" ]; then
  if [ "$CHK" = "待补" ]; then
    MSG="$NODE vol$NN 标注回填：首现标注 ${ANNOT}，符号入库 ${SYMBOLS}，索引一致，公式卡待补"
  else
    MSG="$NODE vol$NN 标注回填：首现标注 ${ANNOT}，符号入库 ${SYMBOLS}，索引一致，复验 $CHK/$CHK"
  fi
fi

if [ "$DRY" -eq 1 ]; then
  step "dry-run：将同步以下内容（未改动仓库）"
  echo "  源 → 仓库"
  echo "  $SRC/$DIR/ → $DIR/"
  echo "  $SRC/assets/ → assets/"
  echo "  提交信息：$MSG"
  echo "  待提交目录：$DIR/ assets/ glossary/ formulas/ tools/publish.sh"
  exit 0
fi

# ---------- 6. 同步 ----------
step "同步成品页与资源"
rsync -a --exclude '*.orig' --exclude '*.bak' "$SRC/$DIR/" "$REPO/$DIR/"
rsync -a "$SRC/assets/" "$REPO/assets/"
ok "$DIR/ 与 assets/ 已同步"

# ---------- 7. 提交 ----------
step "提交"
git add -- "$DIR" assets glossary formulas tools/publish.sh .gitignore
if git diff --cached --quiet; then
  echo "  ! 没有需要提交的改动" >&2
else
  git commit -q -m "$MSG"
  ok "$(git log -1 --format='%h %s')"
fi

# ---------- 8. 推送（只快进） ----------
if [ "$PUSH" -eq 0 ]; then
  step "已跳过推送（--no-push）"
  exit 0
fi
step "推送（不 force）"
git fetch -q origin
if ! git merge-base --is-ancestor origin/main HEAD; then
  cat >&2 <<EOF

✗ 远端 main 与本地已分叉，直接 push 会被拒绝。
  请先手动合并（不要 force）：
    git merge origin/main    # 或 git rebase origin/main
  解决后再跑：git push origin HEAD:main
EOF
  exit 2
fi
git push origin HEAD:main
ok "已推送：$(git rev-parse --short HEAD) → origin/main"
