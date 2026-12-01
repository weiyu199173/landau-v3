# 词典库收口报告（八卷）

- 生成日期：2026-12-02
- 数据版本：schema v3-1
- 本书规模：8 卷 / 178 课 / 12199 正文块 / 2,566 词条
- 校验状态：八卷 `validate.py` 全部 0 错误（逐卷输出见 §6）

## 0. 结论摘要

| 项 | 结论 |
|---|---|
| 卷四 / 卷五 / 卷八 版本 | 以盘上版本为准（卷四 383 条 / 卷五 315 条 / 卷八 238 条）；未发现第三份版本，294 与 231 两个旧版可由旧构建脚本复现 |
| 单字母别名 | 卷四清 3 条、卷五清 8 条（均为概念条）；卷八本来没有；清后卷四术语出现 2731→2677、卷五 4513→2582 |
| 卷六 | 经全量审计已完整（328 条、23/23 课、205/205 节、0 错误）；比 00:26 的 summary 多 2 条，正是最后补录的 2 条 |
| 卷七 5 处 | 全部修完并重建：删 2 条、改 2 条（开放/闭合空间）、修 2 个符号正则（狄拉克 δ、∇²） |
| 交叉去重 | 全书 id 全局唯一 2566/2566；378 个同名跨卷组，其中 39 组类别冲突、343 组解释不一致；已给出统一方案（§5） |
| 总表 | `glossary/summary.json`（八卷合计见 §6） |

## 1. 清点

### 1.1 目录文件（`~/Documents/landau-v3/glossary/`）

| 文件 | 大小(字节) | mtime |
|---|---:|---|
| vol01.json | 2,459,798 | 12-02 00:05 |
| vol01.lock.json | 2,523 | 12-02 00:05 |
| vol02.json | 3,199,496 | 12-02 00:23 |
| vol02.lock.json | 2,355 | 12-02 00:23 |
| vol03.json | 3,788,651 | 12-02 00:32 |
| vol03.lock.json | 1,599 | 12-02 00:32 |
| vol04.json | 2,179,070 | 12-02 01:22 |
| vol04.lock.json | 1,935 | 12-02 01:15 |
| vol05.json | 2,912,403 | 12-02 01:27 |
| vol05.lock.json | 1,935 | 12-02 01:16 |
| vol06.json | 2,888,566 | 12-02 00:27 |
| vol06.lock.json | 1,935 | 12-02 00:27 |
| vol07.json | 4,469,947 | 12-02 01:30 |
| vol07.lock.json | 1,851 | 12-02 01:22 |
| vol08.json | 2,527,964 | 12-02 01:22 |
| vol08.lock.json | 843 | 12-02 01:16 |

> 卷四、卷五清理前分别为 2,200,908 / 3,639,258 字节；清理并补 4 个符号位置后为 2,179,070 / 2,912,403 字节。

### 1.2 每卷校验与规模

| 卷 | 词条数 | 术语数 | 符号数 | 术语出现数 | 可标注处数（节内首现） | 符号出现数 | validate |
|---:|---:|---:|---:|---:|---:|---:|:---|
| 1 | 301 | 252 | 49 | 2780 | 1431 | 3022 | entries=301 positions=5802 errors=0 |
| 2 | 318 | 255 | 63 | 3830 | 2140 | 3816 | entries=318 positions=7646 errors=0 |
| 3 | 327 | 277 | 50 | 3404 | 1985 | 5770 | entries=327 positions=9174 errors=0 |
| 4 | 383 | 321 | 62 | 2677 | 1584 | 2163 | entries=383 positions=4840 errors=0 |
| 5 | 315 | 263 | 52 | 2582 | 1478 | 4347 | entries=315 positions=6929 errors=0 |
| 6 | 328 | 285 | 43 | 3995 | 2199 | 2849 | entries=328 positions=6844 errors=0 |
| 7 | 356 | 288 | 68 | 4012 | 2232 | 6869 | entries=356 positions=10881 errors=0 |
| 8 | 238 | 201 | 37 | 3142 | 1491 | 2691 | entries=238 positions=5833 errors=0 |
| **合计** | **2566** | **2142** | **424** | **26422** | **14540** | **31527** | **8/8 通过** |

### 1.3 备份与临时副本

在 `/tmp`、`/var/folders`、`~/Documents`、`~/Desktop`、`~/Downloads`、`~/.Trash` 搜索，未发现 `.bak/.orig/.rej` 或第三份 `vol04/vol05` 词典。找到两类有效副本：

1. `~/Documents/Trae-CN/temp_20261202_03/_vol45/out/vol04.json`、`vol05.json`：与清理前的盘上文件 **SHA-256 完全一致**，是同版本的临时副本。
2. `~/Documents/Trae-CN/temp_20261202_03/_vol45/entries4*.py`、`entries5*.py`、`build_vol.py`：生成 383 / 315 版本的源模块与构建脚本。
3. `landau-v3/tools/build_vol4.py` 用旧条目模块复现出 **294 条**版本；`build_vol5.py` 复现出 **231 条**版本。

**判断**：卷四/卷五没有“丢失某版本”。盘上 383/315 是后写版本，其生成源仍保存在 `_vol45`；294/231 是更早版本，可由 `tools/` 旧脚本复现。

### 1.4 一致性验证（清理后的卷四、卷五）

把 `_vol45` 源模块复制到 `/tmp` 并仅删除概念条的单字符别名后重建：

- 卷四：重建结果与盘上清理版 **位置逐条一致**（383 条 / 4840 位置 / 术语 2677 / 符号 2163），仅 id 因首现顺序变化而重排，故不采用重建文件，保留盘上 id。
- 卷五：重建结果与盘上清理版仅差 4 个符号位置（`固有时 τ` +3、`洛伦兹矩阵 Λ` +1），已把这 4 个位置补回盘上文件；现为 315 条 / 6929 位置 / 术语 2582 / 符号 4347。

## 2. 版本仲裁与单字母别名清理

卷四、卷五、卷八一律以盘上版本为准，只做“概念条单字符别名”清理（符号条的单字符别名是符号本身，保留）。

| 卷 | 被清理的概念条 | 别名 | 删除位置数 | 术语出现数 前→后 |
|---|---|---|---:|---|
| 4 | 实部 / 虚部 / 权函数 | ℜ / ℑ / 权 | 0+0+54 | 2731 → 2677 |
| 5 | 作用量 / 能量密度 / 折射率 / 拉格朗日量 / 矢量势 / 固有时 / 洛伦兹矩阵 / 电流密度 | S / u / n / L / A / τ / Λ / j | 263+664+452+176+234+3+1+138 | 4513 → 2582 |
| 8 | 无 | — | 0 | 3142 → 3142 |

清理后复跑：卷四 `entries=383 positions=4840 errors=0`；卷五 `entries=315 positions=6929 errors=0`；卷八 `entries=238 positions=5833 errors=0`。术语出现数按预期回落，符号出现数未被概念条吞掉。

> 注意：`_vol45/entries4*.py`、`entries5*.py` 源模块里仍保留这些概念条单字符别名；本轮只按“盘上版本为准”清理 glossary JSON，未改该临时目录。若日后用 `_vol45/build_vol.py` 重建，需先同步删除同样的别名，否则会回退。

## 3. 卷六补齐审计

对 `vol06.json` 做了全量核对，结论是**已经完成，无需补录**：

- 328 条词条（concept 249 / theorem 33 / person 3 / symbol 43），id `t-vol06-0001…0285` + `sym-01…43` 连续无缺口。
- 23/23 课、205/205 节均有词条位置；每节均 ≥3 个术语，无空节。
- 1,635 个正文字块中 1,389 块有命中；`validate.py 6` 报 `entries=328 positions=6844 errors=0`。
- 26 个旧符号表条目全部已迁移（电场 E、磁场 B、矢势 A、四维势 Aμ…），无遗漏。
- `summary.json`（00:26）记 326 条，`vol06.json`（00:27）为 328 条，差额 2 条即扫描停止前最后补录的条目；此后文件未再变化。

## 4. 卷七 5 处修正

| # | 修正 | 结果 |
|---|---|---|
| 1 | 删除「束缚轨道」 | 该词在 L6-15 只作「束缚区/束缚能」出现，非规范术语；已删 |
| 2 | 删除「密度参数」概念条 | 与符号条「Ω（欧米伽，密度参数）」重复；已删概念条，符号条保留 |
| 3 | 「开放宇宙」→「开放空间」 | 名称改为「开放空间」，别名「开放」，`bad` 排除「开放宇宙」；命中 L6-19 2 处 |
| 4 | 「闭合宇宙」→「闭合空间」 | 名称改为「闭合空间」，别名「闭合」，`bad` 排除闭合曲线/回路/椭圆/圆轨道等轨道义；命中 L6-19 2 处 |
| 5 | δ、∇² 正则 | 狄拉克 δ 要求字面 3 与花括号：`\delta^{3}`；∇² 要求花括号：`\nabla^{2}`；重建后 δ 1 处、∇² 36 处 |

执行 `build_vol7.py` 与 `validate.py 7`：

```
词条 356 concept 254 theorem 15 person 19 symbol 68
出现总次数 10881 术语 4012 符号 6869
可标注处数（首现计） 1029
vol07: entries=356 positions=10881 errors=0
```

修正前 vol07 为 352 条 / 10877 位置；删除 2 条无位置条目，新增 4 条（2 个概念 + 2 个符号）后为 356 条。

> id 稳定性：`build_vol7.py` 会按首现顺序重排 id，重建后有 35 条既有词条被改号。为遵守“id 只增不改”，已把 35 条恢复为原 id；4 个新条追加为 `t-vol07-0287`、`t-vol07-0288`、`t-vol07-sym-69`、`t-vol07-sym-70`，复跑 `validate.py 7` 仍为 0 错误。

## 5. 全书交叉去重

- id：2566 个，去重后 2566 个，**全局唯一**。
- name：2021 个不同名称；378 个名称出现在 2 卷及以上。
- 其中：类别冲突 **39** 组、解释不一致 **343** 组、仅别名不同 217 组、完全一致 35 组。
- 符号名后缀造成拼写变体 10 组（如「四维势 A^μ / A_μ / Aμ」）。

### 5.1 统一方案（建议，本轮不批量改 JSON）

1. **名称唯一**：概念/定理/人物条用纯中文名；符号条一律「纯中文名 + 空格 + 字形」，如「固有时 τ」「光速 c」「作用量 S」。这样同名只保留一条规范名，其余以 `aliases` 承载字形。
2. **类别唯一**：同一名称只允许一个 category。符号义与概念义必须分名：概念保留「作用量」，符号条改名「作用量 S」。39 组类别冲突按此规则处理。
3. **解释唯一**：每组指定最早出现卷为 owner（见 `cross_volume.json` 的 `canonical_vol`/`canonical_id`），其余卷复用 owner 的解释；本卷差异只写进 `usage`。
4. **id 不改**：id 为卷内编号，已全局唯一；owner id 记入跨卷登记表，非 owner 条在 `notes` 写「同名规范条：<owner id>」。
5. **落地方式**：以 `glossary/cross_volume.json` 为清单逐组确认；批量改写需升 schema 版本（新增登记字段），不在本轮静默改义。

### 5.2 类别冲突 39 组（全部）

| 名称 | 出现卷（类别） | 规范条 |
|---|---|---|
| 亚伯拉罕–洛伦兹力 | v05=concept、v06=theorem | t-vol05-0243（vol05） |
| 位移 | v01=concept、v04=symbol | t-vol01-0035（vol01） |
| 作用量 | v03=concept、v04=symbol、v05=concept、v06=concept、v07=concept、v08=concept | t-vol03-0087（vol03） |
| 光速 | v05=symbol、v07=concept、v08=concept | t-vol07-0019（vol07） |
| 光速不变 | v05=theorem、v06=concept、v08=theorem | t-vol05-0007（vol05） |
| 初值 | v02=concept、v04=symbol | t-vol02-0132（vol02） |
| 动量 | v01=concept、v03=concept、v05=symbol、v08=concept | t-vol01-0194（vol01） |
| 压强 | v05=symbol、v07=concept | t-vol07-0138（vol07） |
| 叠加原理 | v01=theorem、v06=concept | t-vol01-0241（vol01） |
| 四维电流 | v05=symbol、v08=concept | t-vol08-0127（vol08） |
| 对偶张量 | v05=symbol、v06=concept | t-vol06-0249（vol06） |
| 振幅 | v01=concept、v02=concept、v03=concept、v04=symbol | t-vol01-0124（vol01） |
| 散度定理 | v04=concept、v06=theorem | t-vol04-0235（vol04） |
| 时间常数 | v02=concept、v04=symbol | t-vol02-0228（vol02） |
| 李纳–维谢尔势 | v05=concept、v06=theorem | t-vol05-0241（vol05） |
| 标量势 | v05=symbol、v06=concept、v08=concept | t-vol06-0174（vol06） |
| 格林函数 | v04=concept、v05=concept、v06=theorem | t-vol04-0075（vol04） |
| 欧拉方程 | v03=theorem、v04=concept | t-vol03-0213（vol03） |
| 比安基恒等式 | v05=concept、v06=theorem、v07=theorem、v08=theorem | t-vol05-0212（vol05） |
| 法拉第定律 | v05=concept、v06=theorem | t-vol05-0211（vol05） |
| 波动方程 | v04=concept、v05=concept、v06=theorem、v08=theorem | t-vol04-0171（vol04） |
| 波数 | v01=concept、v04=symbol、v05=symbol、v06=concept、v08=concept | t-vol01-0232（vol01） |
| 波速 | v01=concept、v04=symbol | t-vol01-0233（vol01） |
| 洛伦兹变换 | v01=concept、v05=theorem、v06=theorem、v08=theorem | t-vol01-0175（vol01） |
| 温度 | v04=symbol、v07=concept | t-vol07-0213（vol07） |
| 电场 | v05=symbol、v06=concept、v08=concept | t-vol06-0004（vol06） |
| 电荷密度 | v05=symbol、v06=concept | t-vol06-0141（vol06） |
| 相对性原理 | v05=theorem、v06=concept | t-vol05-0005（vol05） |
| 磁场 | v05=symbol、v06=concept、v08=concept | t-vol06-0023（vol06） |
| 磁荷 | v05=symbol、v06=concept | t-vol06-0091（vol06） |
| 线电荷密度 | v05=symbol、v06=concept | t-vol06-0058（vol06） |
| 能量 | v01=concept、v03=concept、v05=symbol、v07=concept、v08=concept | t-vol01-0088（vol01） |
| 角频率 | v01=concept、v03=concept、v04=symbol | t-vol01-0128（vol01） |
| 诺特定理 | v03=theorem、v04=concept | t-vol03-0140（vol03） |
| 辐角 | v02=concept、v04=symbol | t-vol02-0249（vol02） |
| 边界项 | v02=concept、v03=concept、v04=symbol、v06=concept、v07=concept、v08=concept | t-vol02-0149（vol02） |
| 连续性方程 | v03=concept、v05=concept、v06=theorem、v07=concept、v08=theorem | t-vol03-0264（vol03） |
| 高斯定律 | v05=concept、v06=theorem | t-vol05-0206（vol05） |
| 高斯定理 | v02=theorem、v05=concept、v07=theorem、v08=theorem | t-vol02-0201（vol02） |

### 5.3 拼写变体组

| 基名 | 变体 |
|---|---|
| 作用量 | 作用量 S、作用量 𝒮 |
| 四维势 | 四维势 A^μ、四维势 A_μ、四维势 Aμ |
| 四维电流 | 四维电流 j^μ、四维电流 jμ |
| 导数记号 | 导数记号 dy/dx、导数记号 f′ |
| 电磁场张量 | 电磁场张量 F_{μν}、电磁场张量 Fμν |
| 相位 | 相位 φ、相位 ψ |
| 约化普朗克常数 | 约化普朗克常数 ħ、约化普朗克常数 ℏ |
| 能动张量 | 能动张量 T^{μν}、能动张量 Tμν |
| 能量密度 | 能量密度 T^{00}、能量密度 ρ |
| 闵可夫斯基度规 | 闵可夫斯基度规 η、闵可夫斯基度规 η^{μν}、闵可夫斯基度规 η_{μν} |

## 6. 全书总表

| 卷 | 课数 | 词条数 | 术语数 | 符号数 | 术语出现数 | 可标注处数（节内首现） | 符号出现数 | validate 结果 |
|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| 1 | 30 | 301 | 252 | 49 | 2780 | 1431 | 3022 | 0 错误 |
| 2 | 28 | 318 | 255 | 63 | 3830 | 2140 | 3816 | 0 错误 |
| 3 | 19 | 327 | 277 | 50 | 3404 | 1985 | 5770 | 0 错误 |
| 4 | 23 | 383 | 321 | 62 | 2677 | 1584 | 2163 | 0 错误 |
| 5 | 23 | 315 | 263 | 52 | 2582 | 1478 | 4347 | 0 错误 |
| 6 | 23 | 328 | 285 | 43 | 3995 | 2199 | 2849 | 0 错误 |
| 7 | 22 | 356 | 288 | 68 | 4012 | 2232 | 6869 | 0 错误 |
| 8 | 10 | 238 | 201 | 37 | 3142 | 1491 | 2691 | 0 错误 |
| **合计** | **178** | **2566** | **2142** | **424** | **26422** | **14540** | **31527** | **0 错误** |

可标注处数按 `(lesson, section_id)` 去重：同一节内同一术语只算一处，跨节各算一处。`occurrences`（全量出现）合计 57,949 处。

## 7. 附录：全部跨卷同名组（378 组）

| 名称 | 卷 | 类别 | 解释 | 规范条 | 处理建议 |
|---|---|---|---|---|---|
| Green 公式 | 2,4 | v02=theorem；v04=theorem | 不一致 | t-vol02-0189 | 解释统一采用 vol02（t-vol02-0189）版本 |
| TT 规范 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0270 | 解释统一采用 vol07（t-vol07-0270）版本 |
| β（贝塔） | 1,6 | v01=symbol；v06=symbol | 不一致 | t-vol01-sym-13 | 解释统一采用 vol01（t-vol01-sym-13）版本 |
| θ（西塔） | 1,2 | v01=symbol；v02=symbol | 不一致 | t-vol01-sym-09 | 解释统一采用 vol01（t-vol01-sym-09）版本 |
| 上标 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0103 | 解释统一采用 vol05（t-vol05-0103）版本 |
| 下标 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0105 | 解释统一采用 vol05（t-vol05-0105）版本 |
| 不变量 | 1,5,6,7 | v01=concept；v05=concept；v06=concept；v07=concept | 不一致 | t-vol01-0171 | 解释统一采用 vol01（t-vol01-0171）版本 |
| 不等于 | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-23 | 一致，无需处理 |
| 临界点 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0096 | 解释统一采用 vol02（t-vol02-0096）版本 |
| 乘号 | 1,2 | v01=symbol；v02=symbol | 不一致 | t-vol01-sym-02 | 解释统一采用 vol01（t-vol01-sym-02）版本 |
| 乘号 × | 3,7 | v03=symbol；v07=symbol | 不一致 | t-vol03-sym-31 | 解释统一采用 vol03（t-vol03-sym-31）版本 |
| 二阶导数 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0223 | 一致，无需处理 |
| 亚伯拉罕–洛伦兹力 | 5,6 | v05=concept；v06=theorem | 不一致 | t-vol05-0243 | 统一类别为 concept（以 vol05 为准）；解释统一采用 vol05（t-vol05-0243）版本 |
| 介质 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0033 | 解释统一采用 vol06（t-vol06-0033）版本 |
| 以太 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0014 | 解释统一采用 vol05（t-vol05-0014）版本 |
| 位移 | 1,4 | v01=concept；v04=symbol | 不一致 | t-vol01-0035 | 符号条改名为「位移 u」，概念/定理条保留「位移」；解释统一采用 vol01（t-vol01-0035）版本 |
| 位置 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0002 | 解释统一采用 vol01（t-vol01-0002）版本 |
| 余项 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0098 | 解释统一采用 vol02（t-vol02-0098）版本 |
| 作用量 | 3,4,5,6,7,8 | v03=concept；v04=symbol；v05=concept；v06=concept；v07=concept；v08=concept | 不一致 | t-vol03-0087 | 符号条改名为「作用量 S」，概念/定理条保留「作用量」；解释统一采用 vol03（t-vol03-0087）版本 |
| 保守力 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0206 | 解释统一采用 vol01（t-vol01-0206）版本 |
| 偏导 ∂ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-33 | 解释统一采用 vol06（t-vol06-sym-33）版本 |
| 偏导号 ∂ | 3,7 | v03=symbol；v07=symbol | 一致 | t-vol03-sym-24 | 一致，无需处理 |
| 偏导数 | 2,4,7 | v02=concept；v04=concept；v07=concept | 不一致 | t-vol02-0165 | 解释统一采用 vol02（t-vol02-0165）版本 |
| 偏振 | 1,6,7 | v01=concept；v06=concept；v07=concept | 不一致 | t-vol01-0239 | 解释统一采用 vol01（t-vol01-0239）版本 |
| 偶函数 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0118 | 解释统一采用 vol01（t-vol01-0118）版本 |
| 偶极矩 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0045 | 解释统一采用 vol06（t-vol06-0045）版本 |
| 光压 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0230 | 解释统一采用 vol05（t-vol05-0230）版本 |
| 光子 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0067 | 解释统一采用 vol05（t-vol05-0067）版本 |
| 光年 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0031 | 解释统一采用 vol05（t-vol05-0031）版本 |
| 光行差 | 5,8 | v05=concept；v08=concept | 不一致 | t-vol05-0066 | 解释统一采用 vol05（t-vol05-0066）版本 |
| 光速 | 5,7,8 | v05=symbol；v07=concept；v08=concept | 不一致 | t-vol07-0019 | 符号条改名为「光速 c」，概念/定理条保留「光速」；解释统一采用 vol07（t-vol07-0019）版本 |
| 光速 c | 3,6,8 | v03=symbol；v06=symbol；v08=symbol | 不一致 | t-vol03-sym-48 | 解释统一采用 vol03（t-vol03-sym-48）版本 |
| 光速不变 | 5,6,8 | v05=theorem；v06=concept；v08=theorem | 不一致 | t-vol05-0007 | 统一类别为 theorem（以 vol05 为准）；解释统一采用 vol05（t-vol05-0007）版本 |
| 光锥 | 4,5,6,7,8 | v04=concept；v05=concept；v06=concept；v07=concept；v08=concept | 不一致 | t-vol04-0173 | 解释统一采用 vol04（t-vol04-0173）版本 |
| 全导数 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0183 | 解释统一采用 vol02（t-vol02-0183）版本 |
| 冲量 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0213 | 解释统一采用 vol01（t-vol01-0213）版本 |
| 几何光学 | 4,8 | v04=concept；v08=concept | 不一致 | t-vol04-0321 | 解释统一采用 vol04（t-vol04-0321）版本 |
| 几何级数 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0121 | 解释统一采用 vol02（t-vol02-0121）版本 |
| 函数 | 1,2,3 | v01=concept；v02=concept；v03=concept | 不一致 | t-vol01-0042 | 解释统一采用 vol01（t-vol01-0042）版本 |
| 分离变量 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0217 | 解释统一采用 vol02（t-vol02-0217）版本 |
| 分部积分 | 2,3,6,8 | v02=concept；v03=concept；v06=concept；v08=concept | 不一致 | t-vol02-0137 | 解释统一采用 vol02（t-vol02-0137）版本 |
| 切线 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0188 | 一致，无需处理 |
| 刘维尔定理 | 3,4 | v03=theorem；v04=theorem | 不一致 | t-vol03-0243 | 解释统一采用 vol03（t-vol03-0243）版本 |
| 刚体 | 3,5 | v03=concept；v05=concept | 不一致 | t-vol03-0024 | 解释统一采用 vol03（t-vol03-0024）版本 |
| 初值 | 2,4 | v02=concept；v04=symbol | 不一致 | t-vol02-0132 | 符号条改名为「初值 f(0⁺)」，概念/定理条保留「初值」；解释统一采用 vol02（t-vol02-0132）版本 |
| 初始条件 | 1,2,3,4,6 | v01=concept；v02=concept；v03=concept；v04=concept；v06=concept | 不一致 | t-vol01-0226 | 解释统一采用 vol01（t-vol01-0226）版本 |
| 判别式 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0019 | 解释统一采用 vol01（t-vol01-0019）版本 |
| 判别式 Δ | 1,2 | v01=symbol；v02=symbol | 不一致 | t-vol01-sym-05 | 解释统一采用 vol01（t-vol01-sym-05）版本 |
| 割线 | 1,2,4 | v01=concept；v02=concept；v04=concept | 不一致 | t-vol01-0187 | 解释统一采用 vol01（t-vol01-0187）版本 |
| 加速度 | 1,2,3 | v01=concept；v02=concept；v03=concept | 不一致 | t-vol01-0001 | 解释统一采用 vol01（t-vol01-0001）版本 |
| 动能 | 1,3,5 | v01=concept；v03=concept；v05=concept | 不一致 | t-vol01-0183 | 解释统一采用 vol01（t-vol01-0183）版本 |
| 动量 | 1,3,5,8 | v01=concept；v03=concept；v05=symbol；v08=concept | 不一致 | t-vol01-0194 | 符号条改名为「动量 p」，概念/定理条保留「动量」；解释统一采用 vol01（t-vol01-0194）版本 |
| 动量密度 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0225 | 解释统一采用 vol05（t-vol05-0225）版本 |
| 动量流 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0226 | 解释统一采用 vol05（t-vol05-0226）版本 |
| 势能 | 1,3,8 | v01=concept；v03=concept；v08=concept | 不一致 | t-vol01-0207 | 解释统一采用 vol01（t-vol01-0207）版本 |
| 包络 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0131 | 一致，无需处理 |
| 区间 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0029 | 一致，无需处理 |
| 半衰期 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0044 | 一致，无需处理 |
| 协变 | 5,6,7,8 | v05=concept；v06=concept；v07=concept；v08=concept | 不一致 | t-vol05-0117 | 解释统一采用 vol05（t-vol05-0117）版本 |
| 单位圆 | 1,2,4 | v01=concept；v02=concept；v04=concept | 不一致 | t-vol01-0098 | 解释统一采用 vol01（t-vol01-0098）版本 |
| 单摆 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0100 | 解释统一采用 vol01（t-vol01-0100）版本 |
| 单连通 | 2,5,6 | v02=concept；v05=concept；v06=concept | 不一致 | t-vol02-0193 | 解释统一采用 vol02（t-vol02-0193）版本 |
| 压强 | 5,7 | v05=symbol；v07=concept | 不一致 | t-vol07-0138 | 符号条改名为「压强 p」，概念/定理条保留「压强」；解释统一采用 vol07（t-vol07-0138）版本 |
| 原函数 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0072 | 解释统一采用 vol02（t-vol02-0072）版本 |
| 参数 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0115 | 解释统一采用 vol02（t-vol02-0115）版本 |
| 参数化 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0048 | 解释统一采用 vol03（t-vol03-0048）版本 |
| 参考系 | 3,5,8 | v03=concept；v05=concept；v08=concept | 不一致 | t-vol03-0078 | 解释统一采用 vol03（t-vol03-0078）版本 |
| 双曲旋转 | 5,8 | v05=concept；v08=concept | 不一致 | t-vol05-0087 | 解释统一采用 vol05（t-vol05-0087）版本 |
| 双曲线 | 1,5,8 | v01=concept；v05=concept；v08=concept | 不一致 | t-vol01-0081 | 解释统一采用 vol01（t-vol01-0081）版本 |
| 双生子佯谬 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0119 | 解释统一采用 vol05（t-vol05-0119）版本 |
| 反对称 | 3,7 | v03=concept；v07=concept | 不一致 | t-vol03-0258 | 解释统一采用 vol03（t-vol03-0258）版本 |
| 变分 | 3,4,6,8 | v03=concept；v04=concept；v06=concept；v08=concept | 不一致 | t-vol03-0062 | 解释统一采用 vol03（t-vol03-0062）版本 |
| 变分 δ | 3,8 | v03=symbol；v08=symbol | 不一致 | t-vol03-sym-22 | 解释统一采用 vol03（t-vol03-sym-22）版本 |
| 变化率 | 1,2 | v01=concept；v02=concept | 不一致 | t-vol01-0181 | 解释统一采用 vol01（t-vol01-0181）版本 |
| 变量 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0058 | 解释统一采用 vol02（t-vol02-0058）版本 |
| 叠加原理 | 1,6 | v01=theorem；v06=concept | 不一致 | t-vol01-0241 | 统一类别为 theorem（以 vol01 为准）；解释统一采用 vol01（t-vol01-0241）版本 |
| 可去间断点 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0057 | 一致，无需处理 |
| 可微 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0171 | 解释统一采用 vol02（t-vol02-0171）版本 |
| 史瓦西 | 7,8 | v07=person；v08=person | 不一致 | t-vol07-0040 | 解释统一采用 vol07（t-vol07-0040）版本 |
| 史瓦西半径 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0174 | 解释统一采用 vol07（t-vol07-0174）版本 |
| 右手定则 | 1,3,5,6 | v01=concept；v03=concept；v05=concept；v06=concept | 不一致 | t-vol01-0179 | 解释统一采用 vol01（t-vol01-0179）版本 |
| 号差 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0002 | 解释统一采用 vol07（t-vol07-0002）版本 |
| 各向同性 | 6,7 | v06=concept；v07=concept | 不一致 | t-vol06-0210 | 解释统一采用 vol06（t-vol06-0210）版本 |
| 同步辐射 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0238 | 解释统一采用 vol05（t-vol05-0238）版本 |
| 向心加速度 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0216 | 解释统一采用 vol01（t-vol01-0216）版本 |
| 周期 | 1,2,3 | v01=concept；v02=concept；v03=concept | 不一致 | t-vol01-0110 | 解释统一采用 vol01（t-vol01-0110）版本 |
| 哈勃 | 7,8 | v07=person；v08=person | 不一致 | t-vol07-0146 | 解释统一采用 vol07（t-vol07-0146）版本 |
| 哈勃常数 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0233 | 解释统一采用 vol07（t-vol07-0233）版本 |
| 哈密顿量 | 3,5 | v03=concept；v05=concept | 不一致 | t-vol03-0055 | 解释统一采用 vol03（t-vol03-0055）版本 |
| 唯一性 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0157 | 解释统一采用 vol03（t-vol03-0157）版本 |
| 四极辐射 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0271 | 解释统一采用 vol07（t-vol07-0271）版本 |
| 四维势 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0189 | 解释统一采用 vol05（t-vol05-0189）版本 |
| 四维电流 | 5,8 | v05=symbol；v08=concept | 不一致 | t-vol08-0127 | 符号条改名为「四维电流 j^μ」，概念/定理条保留「四维电流」；解释统一采用 vol08（t-vol08-0127）版本 |
| 四维矢量 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0084 | 解释统一采用 vol05（t-vol05-0084）版本 |
| 因果性 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0090 | 解释统一采用 vol05（t-vol05-0090）版本 |
| 固有时 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0050 | 解释统一采用 vol05（t-vol05-0050）版本 |
| 圆周率 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 一致 | t-vol01-sym-07 | 一致，无需处理 |
| 场 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0015 | 解释统一采用 vol06（t-vol06-0015）版本 |
| 场强张量 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0167 | 解释统一采用 vol05（t-vol05-0167）版本 |
| 场方程 | 6,8 | v06=concept；v08=concept | 一致 | t-vol06-0256 | 一致，无需处理 |
| 坐标 | 1,3,7 | v01=concept；v03=concept；v07=concept | 不一致 | t-vol01-0023 | 解释统一采用 vol01（t-vol01-0023）版本 |
| 坐标变换 | 3,7 | v03=concept；v07=concept | 不一致 | t-vol03-0169 | 解释统一采用 vol03（t-vol03-0169）版本 |
| 坐标奇点 | 4,7 | v04=concept；v07=concept | 不一致 | t-vol04-0263 | 解释统一采用 vol04（t-vol04-0263）版本 |
| 坡印廷定理 | 5,6,8 | v05=theorem；v06=theorem；v08=theorem | 不一致 | t-vol05-0228 | 解释统一采用 vol05（t-vol05-0228）版本 |
| 坡印廷矢量 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0227 | 解释统一采用 vol05（t-vol05-0227）版本 |
| 基本量 | 1,6 | v01=concept；v06=concept | 不一致 | t-vol01-0230 | 解释统一采用 vol01（t-vol01-0230）版本 |
| 基频 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0246 | 解释统一采用 vol01（t-vol01-0246）版本 |
| 增量 Δ | 2,7 | v02=symbol；v07=symbol | 一致 | t-vol02-sym-10 | 一致，无需处理 |
| 复合函数 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0069 | 一致，无需处理 |
| 复平面 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0252 | 解释统一采用 vol02（t-vol02-0252）版本 |
| 复数 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0248 | 解释统一采用 vol02（t-vol02-0248）版本 |
| 外法向 | 2,6 | v02=concept；v06=concept | 不一致 | t-vol02-0200 | 解释统一采用 vol02（t-vol02-0200）版本 |
| 多极展开 | 4,8 | v04=concept；v08=concept | 不一致 | t-vol04-0150 | 解释统一采用 vol04（t-vol04-0150）版本 |
| 大于等于 | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-25 | 一致，无需处理 |
| 奇函数 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0119 | 解释统一采用 vol01（t-vol01-0119）版本 |
| 奇点 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0064 | 解释统一采用 vol03（t-vol03-0064）版本 |
| 守恒量 | 3,7 | v03=concept；v07=concept | 不一致 | t-vol03-0077 | 解释统一采用 vol03（t-vol03-0077）版本 |
| 定义域 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0050 | 一致，无需处理 |
| 实部 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0235 | 解释统一采用 vol02（t-vol02-0235）版本 |
| 对偶张量 | 5,6 | v05=symbol；v06=concept | 不一致 | t-vol06-0249 | 符号条改名为「对偶张量 F̃^μν」，概念/定理条保留「对偶张量」；解释统一采用 vol06（t-vol06-0249）版本 |
| 对数 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0037 | 一致，无需处理 |
| 对称性 | 3,6,7 | v03=concept；v06=concept；v07=concept | 不一致 | t-vol03-0105 | 解释统一采用 vol03（t-vol03-0105）版本 |
| 导数 | 1,2,3,8 | v01=concept；v02=concept；v03=concept；v08=concept | 不一致 | t-vol01-0043 | 解释统一采用 vol01（t-vol01-0043）版本 |
| 小于等于 | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-24 | 一致，无需处理 |
| 小角近似 | 1,2,3 | v01=theorem；v02=theorem；v03=theorem | 不一致 | t-vol01-0112 | 解释统一采用 vol01（t-vol01-0112）版本 |
| 差商 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0057 | 解释统一采用 vol02（t-vol02-0057）版本 |
| 常数 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0024 | 解释统一采用 vol02（t-vol02-0024）版本 |
| 干涉 | 1,6 | v01=concept；v06=concept | 不一致 | t-vol01-0242 | 解释统一采用 vol01（t-vol01-0242）版本 |
| 平均速度 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0184 | 一致，无需处理 |
| 平面 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0150 | 解释统一采用 vol02（t-vol02-0150）版本 |
| 平面波 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0176 | 解释统一采用 vol05（t-vol05-0176）版本 |
| 库仑定律 | 6,8 | v06=theorem；v08=theorem | 不一致 | t-vol06-0002 | 解释统一采用 vol06（t-vol06-0002）版本 |
| 库仑规范 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0196 | 解释统一采用 vol05（t-vol05-0196）版本 |
| 应力 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0261 | 解释统一采用 vol06（t-vol06-0261）版本 |
| 应力 σ_ij | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-21 | 解释统一采用 vol06（t-vol06-sym-21）版本 |
| 度 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-19 | 解释统一采用 vol01（t-vol01-sym-19）版本 |
| 度规 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0002 | 解释统一采用 vol05（t-vol05-0002）版本 |
| 引力波 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0049 | 解释统一采用 vol07（t-vol07-0049）版本 |
| 引力红移 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0167 | 解释统一采用 vol07（t-vol07-0167）版本 |
| 张力 | 3,6,8 | v03=concept；v06=concept；v08=concept | 不一致 | t-vol03-0005 | 解释统一采用 vol03（t-vol03-0005）版本 |
| 张量 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0021 | 解释统一采用 vol07（t-vol07-0021）版本 |
| 弧度 | 1,2,3,4 | v01=concept；v02=concept；v03=concept；v04=concept | 不一致 | t-vol01-0099 | 解释统一采用 vol01（t-vol01-0099）版本 |
| 弧长 | 1,2,3 | v01=concept；v02=concept；v03=concept | 不一致 | t-vol01-0102 | 解释统一采用 vol01（t-vol01-0102）版本 |
| 弹性碰撞 | 1,5 | v01=concept；v05=concept | 不一致 | t-vol01-0212 | 解释统一采用 vol01（t-vol01-0212）版本 |
| 微分 | 2,3 | v02=concept；v03=concept | 一致 | t-vol02-0053 | 一致，无需处理 |
| 微分号 d | 2,3,7 | v02=symbol；v03=symbol；v07=symbol | 不一致 | t-vol02-sym-14 | 解释统一采用 vol02（t-vol02-sym-14）版本 |
| 惯性力 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0201 | 解释统一采用 vol01（t-vol01-0201）版本 |
| 惯性系 | 1,3,5,6,8 | v01=concept；v03=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol01-0193 | 解释统一采用 vol01（t-vol01-0193）版本 |
| 折射率 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0010 | 解释统一采用 vol05（t-vol05-0010）版本 |
| 拉普拉斯方程 | 4,6,8 | v04=theorem；v06=theorem；v08=theorem | 不一致 | t-vol04-0032 | 解释统一采用 vol04（t-vol04-0032）版本 |
| 拉格朗日 | 3,8 | v03=person；v08=person | 不一致 | t-vol03-0103 | 解释统一采用 vol03（t-vol03-0103）版本 |
| 拉格朗日密度 | 4,5,6,8 | v04=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol04-0312 | 解释统一采用 vol04（t-vol04-0312）版本 |
| 拉格朗日密度 ℒ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-42 | 解释统一采用 vol06（t-vol06-sym-42）版本 |
| 拉格朗日量 | 3,5,7,8 | v03=concept；v05=concept；v07=concept；v08=concept | 不一致 | t-vol03-0015 | 解释统一采用 vol03（t-vol03-0015）版本 |
| 拉莫尔公式 | 5,6 | v05=theorem；v06=theorem | 不一致 | t-vol05-0234 | 解释统一采用 vol05（t-vol05-0234）版本 |
| 指标 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0085 | 解释统一采用 vol05（t-vol05-0085）版本 |
| 振幅 | 1,2,3,4 | v01=concept；v02=concept；v03=concept；v04=symbol | 不一致 | t-vol01-0124 | 符号条改名为「振幅 A」，概念/定理条保留「振幅」；解释统一采用 vol01（t-vol01-0124）版本 |
| 推迟势 | 4,5,6 | v04=concept；v05=concept；v06=concept | 不一致 | t-vol04-0218 | 解释统一采用 vol04（t-vol04-0218）版本 |
| 支持力 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0161 | 解释统一采用 vol01（t-vol01-0161）版本 |
| 收敛半径 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0109 | 解释统一采用 vol02（t-vol02-0109）版本 |
| 散度 | 2,3,6,7 | v02=concept；v03=concept；v06=concept；v07=concept | 不一致 | t-vol02-0198 | 解释统一采用 vol02（t-vol02-0198）版本 |
| 散度定理 | 4,6 | v04=concept；v06=theorem | 不一致 | t-vol04-0235 | 统一类别为 concept（以 vol04 为准）；解释统一采用 vol04（t-vol04-0235）版本 |
| 数密度 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0164 | 解释统一采用 vol05（t-vol05-0164）版本 |
| 斜率 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0047 | 一致，无需处理 |
| 方程 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0046 | 解释统一采用 vol02（t-vol02-0046）版本 |
| 无穷 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-08 | 解释统一采用 vol01（t-vol01-sym-08）版本 |
| 无穷 ∞ | 7,8 | v07=symbol；v08=symbol | 一致 | t-vol07-sym-51 | 一致，无需处理 |
| 无迹 | 6,7,8 | v06=concept；v07=concept；v08=concept | 不一致 | t-vol06-0265 | 解释统一采用 vol06（t-vol06-0265）版本 |
| 时间常数 | 2,4 | v02=concept；v04=symbol | 不一致 | t-vol02-0228 | 符号条改名为「时间常数 τ」，概念/定理条保留「时间常数」；解释统一采用 vol02（t-vol02-0228）版本 |
| 普朗克 | 3,8 | v03=person；v08=person | 不一致 | t-vol03-0276 | 解释统一采用 vol03（t-vol03-0276）版本 |
| 普朗克长度 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0224 | 解释统一采用 vol07（t-vol07-0224）版本 |
| 曲线 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0054 | 解释统一采用 vol02（t-vol02-0054）版本 |
| 曲线积分 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0157 | 解释统一采用 vol02（t-vol02-0157）版本 |
| 曲面 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0167 | 解释统一采用 vol02（t-vol02-0167）版本 |
| 最小作用量原理 | 3,6,8 | v03=theorem；v06=theorem；v08=theorem | 不一致 | t-vol03-0146 | 解释统一采用 vol03（t-vol03-0146）版本 |
| 有效数字 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0250 | 一致，无需处理 |
| 机械动量 | 3,5 | v03=concept；v05=concept | 不一致 | t-vol03-0240 | 解释统一采用 vol03（t-vol03-0240）版本 |
| 机械能 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0211 | 解释统一采用 vol01（t-vol01-0211）版本 |
| 李纳–维谢尔势 | 5,6 | v05=concept；v06=theorem | 不一致 | t-vol05-0241 | 统一类别为 concept（以 vol05 为准）；解释统一采用 vol05（t-vol05-0241）版本 |
| 极值 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0077 | 解释统一采用 vol02（t-vol02-0077）版本 |
| 极坐标 | 1,2,7 | v01=concept；v02=concept；v07=concept | 不一致 | t-vol01-0150 | 解释统一采用 vol01（t-vol01-0150）版本 |
| 极点 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0159 | 解释统一采用 vol01（t-vol01-0159）版本 |
| 极限 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0041 | 一致，无需处理 |
| 标量 | 1,3,5,7 | v01=concept；v03=concept；v05=concept；v07=concept | 不一致 | t-vol01-0173 | 解释统一采用 vol01（t-vol01-0173）版本 |
| 标量势 | 5,6,8 | v05=symbol；v06=concept；v08=concept | 不一致 | t-vol06-0174 | 符号条改名为「标量势 φ」，概念/定理条保留「标量势」；解释统一采用 vol06（t-vol06-0174）版本 |
| 标量场 | 4,8 | v04=concept；v08=concept | 不一致 | t-vol04-0311 | 解释统一采用 vol04（t-vol04-0311）版本 |
| 根号 | 1,2 | v01=symbol；v02=symbol | 一致 | t-vol01-sym-01 | 一致，无需处理 |
| 格林函数 | 4,5,6 | v04=concept；v05=concept；v06=theorem | 不一致 | t-vol04-0075 | 统一类别为 concept（以 vol04 为准）；解释统一采用 vol04（t-vol04-0075）版本 |
| 梯度 ∇ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-34 | 解释统一采用 vol06（t-vol06-sym-34）版本 |
| 梯度算子 ∇ | 3,7 | v03=symbol；v07=symbol | 不一致 | t-vol03-sym-26 | 解释统一采用 vol03（t-vol03-sym-26）版本 |
| 模长 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0178 | 解释统一采用 vol02（t-vol02-0178）版本 |
| 横波 | 1,6 | v01=concept；v06=concept | 不一致 | t-vol01-0235 | 解释统一采用 vol01（t-vol01-0235）版本 |
| 欧拉 | 2,3 | v02=person；v03=person | 不一致 | t-vol02-0161 | 解释统一采用 vol02（t-vol02-0161）版本 |
| 欧拉–拉格朗日方程 | 3,5,7,8 | v03=theorem；v05=theorem；v07=theorem；v08=theorem | 不一致 | t-vol03-0030 | 解释统一采用 vol03（t-vol03-0030）版本 |
| 欧拉公式 | 2,4 | v02=theorem；v04=theorem | 不一致 | t-vol02-0234 | 解释统一采用 vol02（t-vol02-0234）版本 |
| 欧拉方程 | 3,4 | v03=theorem；v04=concept | 不一致 | t-vol03-0213 | 统一类别为 theorem（以 vol03 为准）；解释统一采用 vol03（t-vol03-0213）版本 |
| 正则动量 | 3,5 | v03=concept；v05=concept | 不一致 | t-vol03-0239 | 解释统一采用 vol03（t-vol03-0239）版本 |
| 正比于 ∝ | 7,8 | v07=symbol；v08=symbol | 不一致 | t-vol07-sym-55 | 解释统一采用 vol07（t-vol07-sym-55）版本 |
| 正负 | 1,2 | v01=symbol；v02=symbol | 不一致 | t-vol01-sym-22 | 解释统一采用 vol01（t-vol01-sym-22）版本 |
| 正负 ± | 7,8 | v07=symbol；v08=symbol | 一致 | t-vol07-sym-58 | 一致，无需处理 |
| 比安基恒等式 | 5,6,7,8 | v05=concept；v06=theorem；v07=theorem；v08=theorem | 不一致 | t-vol05-0212 | 统一类别为 concept（以 vol05 为准）；解释统一采用 vol05（t-vol05-0212）版本 |
| 求和号 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-23 | 解释统一采用 vol01（t-vol01-sym-23）版本 |
| 求和号 ∑ | 7,8 | v07=symbol；v08=symbol | 一致 | t-vol07-sym-66 | 一致，无需处理 |
| 泊松方程 | 6,7,8 | v06=theorem；v07=theorem；v08=theorem | 不一致 | t-vol06-0186 | 解释统一采用 vol06（t-vol06-0186）版本 |
| 法向量 | 1,2 | v01=concept；v02=concept | 不一致 | t-vol01-0138 | 解释统一采用 vol01（t-vol01-0138）版本 |
| 法拉第定律 | 5,6 | v05=concept；v06=theorem | 不一致 | t-vol05-0211 | 统一类别为 concept（以 vol05 为准）；解释统一采用 vol05（t-vol05-0211）版本 |
| 泛函 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0145 | 解释统一采用 vol03（t-vol03-0145）版本 |
| 波 | 1,8 | v01=concept；v08=concept | 不一致 | t-vol01-0114 | 解释统一采用 vol01（t-vol01-0114）版本 |
| 波动方程 | 4,5,6,8 | v04=concept；v05=concept；v06=theorem；v08=theorem | 不一致 | t-vol04-0171 | 统一类别为 concept（以 vol04 为准）；解释统一采用 vol04（t-vol04-0171）版本 |
| 波包 | 4,6,8 | v04=concept；v06=concept；v08=concept | 不一致 | t-vol04-0217 | 解释统一采用 vol04（t-vol04-0217）版本 |
| 波数 | 1,4,5,6,8 | v01=concept；v04=symbol；v05=symbol；v06=concept；v08=concept | 不一致 | t-vol01-0232 | 符号条改名为「波数 k」，概念/定理条保留「波数」；解释统一采用 vol01（t-vol01-0232）版本 |
| 波腹 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0244 | 解释统一采用 vol01（t-vol01-0244）版本 |
| 波速 | 1,4 | v01=concept；v04=symbol | 不一致 | t-vol01-0233 | 符号条改名为「波速 c」，概念/定理条保留「波速」；解释统一采用 vol01（t-vol01-0233）版本 |
| 波长 | 1,7,8 | v01=concept；v07=concept；v08=concept | 不一致 | t-vol01-0234 | 解释统一采用 vol01（t-vol01-0234）版本 |
| 波长 λ | 1,6,8 | v01=symbol；v06=symbol；v08=symbol | 不一致 | t-vol01-sym-14 | 解释统一采用 vol01（t-vol01-sym-14）版本 |
| 洛伦兹力 | 1,3,5,6 | v01=concept；v03=concept；v05=concept；v06=concept | 不一致 | t-vol01-0217 | 解释统一采用 vol01（t-vol01-0217）版本 |
| 洛伦兹变换 | 1,5,6,8 | v01=concept；v05=theorem；v06=theorem；v08=theorem | 不一致 | t-vol01-0175 | 统一类别为 concept（以 vol01 为准）；解释统一采用 vol01（t-vol01-0175）版本 |
| 洛伦兹标量 | 5,8 | v05=concept；v08=concept | 不一致 | t-vol05-0112 | 解释统一采用 vol05（t-vol05-0112）版本 |
| 渐近线 | 1,5 | v01=concept；v05=concept | 不一致 | t-vol01-0148 | 解释统一采用 vol01（t-vol01-0148）版本 |
| 温度 | 4,7 | v04=symbol；v07=concept | 不一致 | t-vol07-0213 | 符号条改名为「温度 u(x,t)」，概念/定理条保留「温度」；解释统一采用 vol07（t-vol07-0213）版本 |
| 源项 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0063 | 解释统一采用 vol06（t-vol06-0063）版本 |
| 漂移速度 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0184 | 解释统一采用 vol05（t-vol05-0184）版本 |
| 点乘号 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-20 | 解释统一采用 vol01（t-vol01-sym-20）版本 |
| 点电荷 | 4,6,8 | v04=concept；v06=concept；v08=concept | 不一致 | t-vol04-0134 | 解释统一采用 vol04（t-vol04-0134）版本 |
| 点积 | 1,5 | v01=concept；v05=concept | 不一致 | t-vol01-0172 | 解释统一采用 vol01（t-vol01-0172）版本 |
| 焦耳热 | 6,8 | v06=concept；v08=concept | 一致 | t-vol06-0119 | 一致，无需处理 |
| 爱因斯坦 | 5,7,8 | v05=person；v07=person；v08=person | 不一致 | t-vol05-0012 | 解释统一采用 vol05（t-vol05-0012）版本 |
| 牛顿 | 1,2,3,7,8 | v01=person；v02=person；v03=person；v07=person；v08=person | 不一致 | t-vol01-0222 | 解释统一采用 vol01（t-vol01-0222）版本 |
| 牛顿极限 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0109 | 解释统一采用 vol07（t-vol07-0109）版本 |
| 特例 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0085 | 解释统一采用 vol02（t-vol02-0085）版本 |
| 状态方程 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0257 | 解释统一采用 vol05（t-vol05-0257）版本 |
| 狄拉克 | 4,6 | v04=person；v06=person | 不一致 | t-vol04-0139 | 解释统一采用 vol04（t-vol04-0139）版本 |
| 环路积分号 | 2,3 | v02=symbol；v03=symbol | 不一致 | t-vol02-sym-18 | 解释统一采用 vol02（t-vol02-sym-18）版本 |
| 球坐标 | 4,7 | v04=concept；v07=concept | 不一致 | t-vol04-0239 | 解释统一采用 vol04（t-vol04-0239）版本 |
| 球对称 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0051 | 解释统一采用 vol06（t-vol06-0051）版本 |
| 理想流体 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0231 | 解释统一采用 vol05（t-vol05-0231）版本 |
| 生成函数 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0271 | 解释统一采用 vol03（t-vol03-0271）版本 |
| 电位移 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0046 | 解释统一采用 vol06（t-vol06-0046）版本 |
| 电场 | 5,6,8 | v05=symbol；v06=concept；v08=concept | 不一致 | t-vol06-0004 | 符号条改名为「电场 E」，概念/定理条保留「电场」；解释统一采用 vol06（t-vol06-0004）版本 |
| 电流密度 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0104 | 解释统一采用 vol05（t-vol05-0104）版本 |
| 电荷 | 6,7 | v06=concept；v07=concept | 不一致 | t-vol06-0006 | 解释统一采用 vol06（t-vol06-0006）版本 |
| 电荷守恒 | 5,6,8 | v05=concept；v06=concept；v08=concept | 不一致 | t-vol05-0181 | 解释统一采用 vol05（t-vol05-0181）版本 |
| 电荷密度 | 5,6 | v05=symbol；v06=concept | 不一致 | t-vol06-0141 | 符号条改名为「电荷密度 ρ」，概念/定理条保留「电荷密度」；解释统一采用 vol06（t-vol06-0141）版本 |
| 电荷密度 ρ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-11 | 解释统一采用 vol06（t-vol06-sym-11）版本 |
| 电阻 | 6,8 | v06=concept；v08=concept | 一致 | t-vol06-0131 | 一致，无需处理 |
| 相位 | 1,2,3,4,8 | v01=concept；v02=concept；v03=concept；v04=concept；v08=concept | 不一致 | t-vol01-0115 | 解释统一采用 vol01（t-vol01-0115）版本 |
| 相位 φ | 1,6 | v01=symbol；v06=symbol | 不一致 | t-vol01-sym-10 | 解释统一采用 vol01（t-vol01-sym-10）版本 |
| 相位差 | 1,6 | v01=concept；v06=concept | 不一致 | t-vol01-0125 | 解释统一采用 vol01（t-vol01-0125）版本 |
| 相对性原理 | 5,6 | v05=theorem；v06=concept | 不一致 | t-vol05-0005 | 统一类别为 theorem（以 vol05 为准）；解释统一采用 vol05（t-vol05-0005）版本 |
| 相速 | 4,5 | v04=concept；v05=concept | 不一致 | t-vol04-0314 | 解释统一采用 vol04（t-vol04-0314）版本 |
| 相速度 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0148 | 解释统一采用 vol06（t-vol06-0148）版本 |
| 真空 | 6,7 | v06=concept；v07=concept | 不一致 | t-vol06-0001 | 解释统一采用 vol06（t-vol06-0001）版本 |
| 瞬时速度 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0185 | 一致，无需处理 |
| 矢势 | 3,6 | v03=concept；v06=concept | 不一致 | t-vol03-0229 | 解释统一采用 vol03（t-vol03-0229）版本 |
| 矢量 | 1,3,7,8 | v01=concept；v03=concept；v07=concept；v08=concept | 不一致 | t-vol01-0034 | 解释统一采用 vol01（t-vol01-0034）版本 |
| 磁单极 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0210 | 解释统一采用 vol05（t-vol05-0210）版本 |
| 磁场 | 5,6,8 | v05=symbol；v06=concept；v08=concept | 不一致 | t-vol06-0023 | 符号条改名为「磁场 B」，概念/定理条保留「磁场」；解释统一采用 vol06（t-vol06-0023）版本 |
| 磁荷 | 5,6 | v05=symbol；v06=concept | 不一致 | t-vol06-0091 | 符号条改名为「磁荷 ρ_m」，概念/定理条保留「磁荷」；解释统一采用 vol06（t-vol06-0091）版本 |
| 离心力 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0218 | 解释统一采用 vol01（t-vol01-0218）版本 |
| 积分 | 1,2,3,8 | v01=concept；v02=concept；v03=concept；v08=concept | 不一致 | t-vol01-0180 | 解释统一采用 vol01（t-vol01-0180）版本 |
| 积分号 | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-15 | 一致，无需处理 |
| 积分号 ∫ | 7,8 | v07=symbol；v08=symbol | 不一致 | t-vol07-sym-48 | 解释统一采用 vol07（t-vol07-sym-48）版本 |
| 积分因子 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0223 | 解释统一采用 vol02（t-vol02-0223）版本 |
| 稳定性 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0129 | 解释统一采用 vol03（t-vol03-0129）版本 |
| 稳态 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0242 | 解释统一采用 vol02（t-vol02-0242）版本 |
| 立体角 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0240 | 解释统一采用 vol05（t-vol05-0240）版本 |
| 端点 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0093 | 解释统一采用 vol02（t-vol02-0093）版本 |
| 等值线 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0179 | 解释统一采用 vol02（t-vol02-0179）版本 |
| 等效原理 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0003 | 解释统一采用 vol07（t-vol07-0003）版本 |
| 等时性 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0227 | 解释统一采用 vol01（t-vol01-0227）版本 |
| 简谐振动 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0113 | 解释统一采用 vol01（t-vol01-0113）版本 |
| 类光 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0042 | 解释统一采用 vol05（t-vol05-0042）版本 |
| 类时 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0033 | 解释统一采用 vol05（t-vol05-0033）版本 |
| 类空 | 5,7,8 | v05=concept；v07=concept；v08=concept | 不一致 | t-vol05-0041 | 解释统一采用 vol05（t-vol05-0041）版本 |
| 约化普朗克常数 ℏ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-39 | 解释统一采用 vol06（t-vol06-sym-39）版本 |
| 约等于 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-03 | 解释统一采用 vol01（t-vol01-sym-03）版本 |
| 约等于 ≈ | 7,8 | v07=symbol；v08=symbol | 不一致 | t-vol07-sym-52 | 解释统一采用 vol07（t-vol07-sym-52）版本 |
| 纵波 | 1,6 | v01=concept；v06=concept | 不一致 | t-vol01-0238 | 解释统一采用 vol01（t-vol01-0238）版本 |
| 线密度 | 1,5,8 | v01=concept；v05=concept；v08=concept | 不一致 | t-vol01-0236 | 解释统一采用 vol01（t-vol01-0236）版本 |
| 线性 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0024 | 解释统一采用 vol05（t-vol05-0024）版本 |
| 线性化 | 3,7,8 | v03=concept；v07=concept；v08=concept | 不一致 | t-vol03-0122 | 解释统一采用 vol03（t-vol03-0122）版本 |
| 线性无关 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0230 | 解释统一采用 vol02（t-vol02-0230）版本 |
| 线电荷密度 | 5,6 | v05=symbol；v06=concept | 不一致 | t-vol06-0058 | 符号条改名为「线电荷密度 λ」，概念/定理条保留「线电荷密度」；解释统一采用 vol06（t-vol06-0058）版本 |
| 绝对值 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0030 | 一致，无需处理 |
| 绝对值 |x| | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-06 | 解释统一采用 vol01（t-vol01-sym-06）版本 |
| 绝对收敛 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0124 | 解释统一采用 vol02（t-vol02-0124）版本 |
| 缩并 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0109 | 解释统一采用 vol05（t-vol05-0109）版本 |
| 群速 | 4,5 | v04=concept；v05=concept | 不一致 | t-vol04-0315 | 解释统一采用 vol04（t-vol04-0315）版本 |
| 群速度 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0152 | 解释统一采用 vol06（t-vol06-0152）版本 |
| 能动张量 | 5,6,7,8 | v05=concept；v06=concept；v07=concept；v08=concept | 不一致 | t-vol05-0201 | 解释统一采用 vol05（t-vol05-0201）版本 |
| 能动张量 T^{μν} | 5,8 | v05=symbol；v08=symbol | 不一致 | t-vol05-sym-36 | 解释统一采用 vol05（t-vol05-sym-36）版本 |
| 能流 | 4,5,8 | v04=concept；v05=concept；v08=concept | 不一致 | t-vol04-0320 | 解释统一采用 vol04（t-vol04-0320）版本 |
| 能量 | 1,3,5,7,8 | v01=concept；v03=concept；v05=symbol；v07=concept；v08=concept | 不一致 | t-vol01-0088 | 符号条改名为「能量 E」，概念/定理条保留「能量」；解释统一采用 vol01（t-vol01-0088）版本 |
| 能量密度 | 5,6,7,8 | v05=concept；v06=concept；v07=concept；v08=concept | 不一致 | t-vol05-0009 | 解释统一采用 vol05（t-vol05-0009）版本 |
| 自旋 | 6,7 | v06=concept；v07=concept | 不一致 | t-vol06-0138 | 解释统一采用 vol06（t-vol06-0138）版本 |
| 自然单位 | 5,8 | v05=concept；v08=concept | 不一致 | t-vol05-0208 | 解释统一采用 vol05（t-vol05-0208）版本 |
| 自然对数 | 1,2 | v01=concept；v02=concept | 一致 | t-vol01-0040 | 一致，无需处理 |
| 自然常数 e | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-60 | 一致，无需处理 |
| 自然边界条件 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0139 | 解释统一采用 vol03（t-vol03-0139）版本 |
| 自由度 | 3,5,6,8 | v03=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol03-0031 | 解释统一采用 vol03（t-vol03-0031）版本 |
| 色散 | 4,5,6,8 | v04=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol04-0082 | 解释统一采用 vol04（t-vol04-0082）版本 |
| 色散关系 | 4,5,6,8 | v04=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol04-0081 | 解释统一采用 vol04（t-vol04-0081）版本 |
| 节线 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0210 | 解释统一采用 vol03（t-vol03-0210）版本 |
| 蓝移 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0083 | 解释统一采用 vol05（t-vol05-0083）版本 |
| 虚数单位 i | 2,3 | v02=symbol；v03=symbol | 一致 | t-vol02-sym-61 | 一致，无需处理 |
| 虚部 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0236 | 解释统一采用 vol02（t-vol02-0236）版本 |
| 衍射 | 1,8 | v01=concept；v08=concept | 不一致 | t-vol01-0247 | 解释统一采用 vol01（t-vol01-0247）版本 |
| 衰变 | 2,5 | v02=concept；v05=concept | 不一致 | t-vol02-0210 | 解释统一采用 vol02（t-vol02-0210）版本 |
| 规范 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0141 | 解释统一采用 vol07（t-vol07-0141）版本 |
| 规范不变性 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0178 | 解释统一采用 vol06（t-vol06-0178）版本 |
| 规范变换 | 3,5,6,8 | v03=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol03-0094 | 解释统一采用 vol03（t-vol03-0094）版本 |
| 规范固定 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0196 | 解释统一采用 vol06（t-vol06-0196）版本 |
| 规范自由度 | 3,6 | v03=concept；v06=concept | 不一致 | t-vol03-0090 | 解释统一采用 vol03（t-vol03-0090）版本 |
| 视界 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0041 | 解释统一采用 vol07（t-vol07-0041）版本 |
| 角动量 | 3,7 | v03=concept；v07=concept | 不一致 | t-vol03-0151 | 解释统一采用 vol03（t-vol03-0151）版本 |
| 角速度 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0107 | 解释统一采用 vol01（t-vol01-0107）版本 |
| 角频率 | 1,3,4 | v01=concept；v03=concept；v04=symbol | 不一致 | t-vol01-0128 | 符号条改名为「角频率 ω_d」，概念/定理条保留「角频率」；解释统一采用 vol01（t-vol01-0128）版本 |
| 角频率 ω | 1,2,3,4,8 | v01=symbol；v02=symbol；v03=symbol；v04=symbol；v08=symbol | 不一致 | t-vol01-sym-11 | 解释统一采用 vol01（t-vol01-sym-11）版本 |
| 解耦 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0193 | 解释统一采用 vol05（t-vol05-0193）版本 |
| 误差 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0017 | 解释统一采用 vol02（t-vol02-0017）版本 |
| 诺特定理 | 3,4 | v03=theorem；v04=concept | 不一致 | t-vol03-0140 | 统一类别为 theorem（以 vol03 为准）；解释统一采用 vol03（t-vol03-0140）版本 |
| 谐振子 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0075 | 解释统一采用 vol03（t-vol03-0075）版本 |
| 谐波 | 1,4 | v01=concept；v04=concept | 不一致 | t-vol01-0231 | 解释统一采用 vol01（t-vol01-0231）版本 |
| 质量 | 3,7,8 | v03=concept；v07=concept；v08=concept | 不一致 | t-vol03-0016 | 解释统一采用 vol03（t-vol03-0016）版本 |
| 质量 m | 1,3 | v01=symbol；v03=symbol | 不一致 | t-vol01-sym-42 | 解释统一采用 vol01（t-vol01-sym-42）版本 |
| 趋于 | 1,2,3 | v01=symbol；v02=symbol；v03=symbol | 不一致 | t-vol01-sym-21 | 解释统一采用 vol01（t-vol01-sym-21）版本 |
| 趋于 → | 7,8 | v07=symbol；v08=symbol | 一致 | t-vol07-sym-50 | 一致，无需处理 |
| 轨迹 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0139 | 解释统一采用 vol01（t-vol01-0139）版本 |
| 辐射功率 | 5,8 | v05=concept；v08=concept | 不一致 | t-vol05-0235 | 解释统一采用 vol05（t-vol05-0235）版本 |
| 辐射反作用 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0242 | 解释统一采用 vol05（t-vol05-0242）版本 |
| 辐角 | 2,4 | v02=concept；v04=symbol | 不一致 | t-vol02-0249 | 符号条改名为「辐角 arg z」，概念/定理条保留「辐角」；解释统一采用 vol02（t-vol02-0249）版本 |
| 边界条件 | 3,6 | v03=concept；v06=concept | 不一致 | t-vol03-0159 | 解释统一采用 vol03（t-vol03-0159）版本 |
| 边界项 | 2,3,4,6,7,8 | v02=concept；v03=concept；v04=symbol；v06=concept；v07=concept；v08=concept | 不一致 | t-vol02-0149 | 符号条改名为「边界项 [p(uv′−vu′)]_a^b」，概念/定理条保留「边界项」；解释统一采用 vol02（t-vol02-0149）版本 |
| 达朗贝尔 | 3,8 | v03=person；v08=person | 不一致 | t-vol03-0202 | 解释统一采用 vol03（t-vol03-0202）版本 |
| 达朗贝尔算符 | 4,5 | v04=symbol；v05=symbol | 不一致 | t-vol04-sym-34 | 解释统一采用 vol04（t-vol04-sym-34）版本 |
| 过去光锥 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0093 | 解释统一采用 vol05（t-vol05-0093）版本 |
| 近似 | 2,3 | v02=concept；v03=concept | 一致 | t-vol02-0003 | 一致，无需处理 |
| 进动 | 3,7 | v03=concept；v07=concept | 不一致 | t-vol03-0067 | 解释统一采用 vol03（t-vol03-0067）版本 |
| 远小于 ≪ | 7,8 | v07=symbol；v08=symbol | 不一致 | t-vol07-sym-53 | 解释统一采用 vol07（t-vol07-sym-53）版本 |
| 连续 | 1,2 | v01=concept；v02=concept | 不一致 | t-vol01-0058 | 解释统一采用 vol01（t-vol01-0058）版本 |
| 连续性方程 | 3,5,6,7,8 | v03=concept；v05=concept；v06=theorem；v07=concept；v08=theorem | 不一致 | t-vol03-0264 | 统一类别为 concept（以 vol03 为准）；解释统一采用 vol03（t-vol03-0264）版本 |
| 连续谱 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0157 | 解释统一采用 vol05（t-vol05-0157）版本 |
| 迹 | 5,6,7 | v05=concept；v06=concept；v07=concept | 不一致 | t-vol05-0025 | 解释统一采用 vol05（t-vol05-0025）版本 |
| 逆变 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0079 | 解释统一采用 vol07（t-vol07-0079）版本 |
| 通量 | 2,6,8 | v02=concept；v06=concept；v08=concept | 不一致 | t-vol02-0197 | 解释统一采用 vol02（t-vol02-0197）版本 |
| 速度 | 2,3 | v02=concept；v03=concept | 不一致 | t-vol02-0006 | 解释统一采用 vol02（t-vol02-0006）版本 |
| 速度场 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0237 | 解释统一采用 vol05（t-vol05-0237）版本 |
| 邻域 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0097 | 解释统一采用 vol02（t-vol02-0097）版本 |
| 里奇张量 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0036 | 解释统一采用 vol07（t-vol07-0036）版本 |
| 重力加速度 g | 1,3 | v01=symbol；v03=symbol | 不一致 | t-vol01-sym-38 | 解释统一采用 vol01（t-vol01-sym-38）版本 |
| 重根 | 1,2 | v01=concept；v02=concept | 不一致 | t-vol01-0024 | 解释统一采用 vol01（t-vol01-0024）版本 |
| 量子化 | 4,6 | v04=concept；v06=concept | 不一致 | t-vol04-0265 | 解释统一采用 vol04（t-vol04-0265）版本 |
| 量纲 | 1,3,6,8 | v01=concept；v03=concept；v06=concept；v08=concept | 不一致 | t-vol01-0013 | 解释统一采用 vol01（t-vol01-0013）版本 |
| 钟慢 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0049 | 解释统一采用 vol05（t-vol05-0049）版本 |
| 链式法则 | 2,3 | v02=theorem；v03=theorem | 不一致 | t-vol02-0065 | 解释统一采用 vol02（t-vol02-0065）版本 |
| 闵可夫斯基 | 7,8 | v07=person；v08=person | 不一致 | t-vol07-0006 | 解释统一采用 vol07（t-vol07-0006）版本 |
| 闵可夫斯基度规 | 5,7 | v05=concept；v07=concept | 不一致 | t-vol05-0101 | 解释统一采用 vol05（t-vol05-0101）版本 |
| 阈值 | 2,5 | v02=concept；v05=concept | 不一致 | t-vol02-0023 | 解释统一采用 vol02（t-vol02-0023）版本 |
| 阶乘 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0102 | 解释统一采用 vol02（t-vol02-0102）版本 |
| 雅可比矩阵 | 3,5,7 | v03=concept；v05=concept；v07=concept | 不一致 | t-vol03-0059 | 解释统一采用 vol03（t-vol03-0059）版本 |
| 零测地线 | 7,8 | v07=concept；v08=concept | 不一致 | t-vol07-0182 | 解释统一采用 vol07（t-vol07-0182）版本 |
| 雷诺数 | 1,5 | v01=concept；v05=concept | 不一致 | t-vol01-0252 | 解释统一采用 vol01（t-vol01-0252）版本 |
| 静能 | 3,5 | v03=concept；v05=concept | 不一致 | t-vol03-0237 | 解释统一采用 vol03（t-vol03-0237）版本 |
| 非完整约束 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0203 | 解释统一采用 vol03（t-vol03-0203）版本 |
| 非惯性系 | 1,3 | v01=concept；v03=concept | 不一致 | t-vol01-0203 | 解释统一采用 vol01（t-vol01-0203）版本 |
| 面电荷密度 | 5,6 | v05=concept；v06=concept | 不一致 | t-vol05-0183 | 解释统一采用 vol05（t-vol05-0183）版本 |
| 面电荷密度 σ | 6,8 | v06=symbol；v08=symbol | 不一致 | t-vol06-sym-19 | 解释统一采用 vol06（t-vol06-sym-19）版本 |
| 鞍点 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0147 | 解释统一采用 vol03（t-vol03-0147）版本 |
| 频率 | 1,2,3,7,8 | v01=concept；v02=concept；v03=concept；v07=concept；v08=concept | 不一致 | t-vol01-0123 | 解释统一采用 vol01（t-vol01-0123）版本 |
| 驻值 | 3,4,5,6,8 | v03=concept；v04=concept；v05=concept；v06=concept；v08=concept | 不一致 | t-vol03-0104 | 解释统一采用 vol03（t-vol03-0104）版本 |
| 驻波 | 1,4,6 | v01=concept；v04=concept；v06=concept | 不一致 | t-vol01-0245 | 解释统一采用 vol01（t-vol01-0245）版本 |
| 驻点 | 3,4 | v03=concept；v04=concept | 不一致 | t-vol03-0154 | 解释统一采用 vol03（t-vol03-0154）版本 |
| 高斯 | 2,7,8 | v02=person；v07=person；v08=person | 不一致 | t-vol02-0203 | 解释统一采用 vol02（t-vol02-0203）版本 |
| 高斯制 | 6,8 | v06=concept；v08=concept | 不一致 | t-vol06-0003 | 解释统一采用 vol06（t-vol06-0003）版本 |
| 高斯定律 | 5,6 | v05=concept；v06=theorem | 不一致 | t-vol05-0206 | 统一类别为 concept（以 vol05 为准）；解释统一采用 vol05（t-vol05-0206）版本 |
| 高斯定理 | 2,5,7,8 | v02=theorem；v05=concept；v07=theorem；v08=theorem | 不一致 | t-vol02-0201 | 统一类别为 theorem（以 vol02 为准）；解释统一采用 vol02（t-vol02-0201）版本 |
| 高斯积分 | 2,4 | v02=concept；v04=concept | 不一致 | t-vol02-0162 | 解释统一采用 vol02（t-vol02-0162）版本 |
| 麦克斯韦方程 | 5,6,8 | v05=theorem；v06=theorem；v08=theorem | 不一致 | t-vol05-0190 | 解释统一采用 vol05（t-vol05-0190）版本 |

> 机器可读明细（含每卷 id、位置数、issues、proposal）见 `glossary/cross_volume.json`。

