# 版本记录与回退

发布仓库：`weiyu199173/landau-v3` ｜ 站点：https://weiyu199173.github.io/landau-v3/
约定：每个里程碑一个标签；标签只指向已验证可用的提交，回退不改写历史。

## n5-extras-1（当前线上版本）

| 项 | 值 |
|---|---|
| 日期 | 2026-12-02 |
| 标签 | `n5-extras-1` |
| commit | `7ade81a`（`n5-extras-1：词条拓展 2,566 条、八卷注入、新首页与启动页`） |
| 首页 | `index.html` 改用《数理炼气篇》，星场首屏 + 光点聚「炼」启动页（`localStorage.ld-boot-v2` 记忆，刷新不重播）；内页书名仍为《从初中到朗道场论》，全站除首页外新书名出现 0 次 |
| 拓展 | `assets/glossary-extras.js / .css`；`glossary/extras/vol01–vol08.json` 共 **2,566** 条（`status=ok` 2,406 / `partial` 160）；178 个课页（卷一 30 + 卷二至卷八 148）全部注入 |
| 校验 | 八卷 `validate.py` errors=0；词条 14,540（1,431/2,140/1,985/1,584/1,478/2,199/2,232/1,491）；公式卡 2,104（245/233/408/371/189/238/292/128）全 PASS；32 次双宽巡检零报错 |
| 走查 | 193 页 / 5,321 条链接 0 缺失；24 节 × 双宽、48 次词条、24 次公式卡全部通过；详见 `docs/问题记录-n5-extras-1.md`（阻断 0 / 明显 1 / 轻微 2） |
| 回退 | `git reset --hard n5-fixes-1` 可回到本版之前（修补版） |

```bash
cd ~/Documents/landau-v3
git fetch --tags
git reset --hard n5-extras-1     # 本版
git reset --hard n5-fixes-1      # 回退到修补版（无拓展、旧首页）
git checkout n5-fixes-1 -- index.html   # 只退回旧首页
```

## n5-fixes-1

| 项 | 值 |
|---|---|
| 日期 | 2026-12-02 |
| 标签 | `n5-fixes-1` |
| commit | `b154849`（`n5-fixes-1：修补 112 条（A 47 / B 50 / C 15），3 条误报未改`） |
| 修补 | **112 条**：A 级 47（卷三 1、卷四 21、卷五 6、卷六 7、卷七 7、卷八 5）、B 级 50（卷四 36、卷五 3、卷六 4、卷七 7）、C 级 15（卷三 1、卷四 10、卷六 2、卷七 2）；另有 3 条经复算判为清单误报未改、5 条 D 级存疑未动 |
| 页面 | vol3 1 页、vol4 23 页、vol5 9 页、vol6 12 页、vol7 11 页（卷八修正已随基线在线，本次无页面变更） |
| 词典 | vol03–vol07 正文/解释同步；vol07 小节归属重算 101 处；vol01 lock 按页面字节重算 30 页 |
| 校验 | 八卷 `validate.py` 全 0 错；词条 14,540（1,431/2,140/1,985/1,584/1,478/2,199/2,232/1,491）；公式卡 2,104（245/233/408/371/189/238/292/128）全 PASS；八卷 × 390/1280 巡检 KaTeX 0、控制台 0、404 0、无整页横滚 |
| 回退 | `git reset --hard n5-baseline` 可恢复上一版 |

```bash
cd ~/Documents/landau-v3
git fetch --tags
git reset --hard n5-fixes-1        # 回到本版（发布现状）
git reset --hard n5-baseline       # 回退到修补前
git checkout n5-fixes-1 -- vol5/   # 只取某卷的修补版
```

## n5-baseline（上一版）

| 项 | 值 |
|---|---|
| 日期 | 2026-12-02 |
| 标签 | `n5-baseline` |
| commit | `f8123dd`（`N5 vol08 上线：词条 1,491，公式卡 128`） |
| 内容 | 八卷全部上线：sample/（卷1）30 页、vol2 28、vol3 19、vol4 23、vol5 23、vol6 23、vol7 22、vol8 10 |
| 词条 | **14,540**（1,431 / 2,140 / 1,985 / 1,584 / 1,478 / 2,199 / 2,232 / 1,491），每小节 1 处首现标注，重标 0 |
| 公式卡 | **2,104**（245 / 233 / 408 / 371 / 189 / 238 / 292 / 128） |
| 状态 | GitHub Pages `built`；八卷各抽一节未登录实测通过（就地弹卡、390 底部弹层、公式卡、零 KaTeX 错误、零 404、零控制台错误） |
| 已知问题 | 无阻断项；A/B/C 级修补尚未合入 |
| 工作区快照 | `backups/n5-worktree-20261202-1304.tar.gz`（19 MB，520 个条目） |
| 快照范围 | `sample/ vol2/-vol8/ glossary/ assets/ formulas/`（含当时未提交的修补改动）；已排除 `.git`、`node_modules`、`probe/` 大截图、`*.bak`、`*.gloss.bak` |

### 回退到 n5-baseline

```bash
cd ~/Documents/landau-v3
git fetch --tags
git reset --hard n5-baseline          # 整仓回到基线（会丢弃未提交改动，先确认快照已存）
git push --force-with-lease origin HEAD:main   # 仅在上线事故时使用；常规修补不要动
```

只回退某个目录/页面：

```bash
git checkout n5-baseline -- vol3/          # 回退整卷
git checkout n5-baseline -- sample/L0-01.html   # 回退单页
```

从快照恢复工作区（含修补现场）：

```bash
mkdir -p /tmp/n5-restore && tar -xzf backups/n5-worktree-20261202-1304.tar.gz -C /tmp/n5-restore
```

## 历史里程碑

| 标签/commit | 日期 | 内容 |
|---|---|---|
| `n5-extras-1` / `7ade81a` | 2026-12-02 | 词条拓展 2,566 条、八卷注入、新首页《数理炼气篇》 |
| `n5-fixes-1` / `b154849` | 2026-12-02 | 修补 112 条（A 47 / B 50 / C 15），八卷校验全绿 |
| `n5-baseline` / `f8123dd` | 2026-12-02 | 卷八上线：词条 1,491、公式卡 128 |
| `7329478` | 2026-12-02 | 卷1–卷7 上线：词条 13,049、公式卡 1,976（含 `tools/publish.sh` 可执行位补位） |
| `50545a7` | 2026-12-01 | 第一卷上线 + 闸门口径修正（P1/P2 按「每小节」判定） |
| `ba7b731` | 2026-12-01 | 2.1 版全站替换（回填前状态） |

## 待发布

（暂无）

## 发布后确认清单（每版必做）

1. Pages 构建状态对当前 commit 为 `built`；
2. 站点 `ETag` / `Last-Modified` 晚于本次提交时间；
3. 未登录抽检受影响卷各一节，确认是新内容（必要时加 `?v=<commit>` 绕过缓存）。
