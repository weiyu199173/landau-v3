# 版本记录与回退

发布仓库：`weiyu199173/landau-v3` ｜ 站点：https://weiyu199173.github.io/landau-v3/
约定：每个里程碑一个标签；标签只指向已验证可用的提交，回退不改写历史。

## n5-baseline（当前线上基线）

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
| `f8123dd` | 2026-12-02 | 卷八上线：词条 1,491、公式卡 128 |
| `7329478` | 2026-12-02 | 卷1–卷7 上线：词条 13,049、公式卡 1,976（含 `tools/publish.sh` 可执行位补位） |
| `50545a7` | 2026-12-01 | 第一卷上线 + 闸门口径修正（P1/P2 按「每小节」判定） |
| `ba7b731` | 2026-12-01 | 2.1 版全站替换（回填前状态） |

## 待发布

### n5-fixes-1（未发布）

- 内容：A 级 47 条、B 级 51 条、C 级 15 条（以实际完成为准）
- 发布前必过：八卷 `validate.py N` 全绿、`verify-vol0N.mjs` 全 PASS、双宽度巡检无横滚/无控制台错误
- 发布后确认：Pages 对当前 commit `built`、站点 `ETag/Last-Modified` 晚于提交时间、未登录抽检卷三至卷八各一节为新内容
- 回退：`git reset --hard n5-baseline` 可恢复上一版
