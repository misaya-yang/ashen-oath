# M9 报告 · 战斗流畅度与冷态 shader

起始提交：`057edb38af06025c05c89f57e96b913a9587bab8`　结束提交：未提交（当前候选工作树）　最终构建哈希：`BDL9R5D5`

本轮只优化实际流畅度，不用降低怪物数量、关闭技能特效、减少预警或削弱命中停顿换取数字。测量环境为本机真实 Chrome / Apple M4 / ANGLE Metal，1280×720，生产构建。结论只覆盖下列实测场景，不外推为所有硬件均稳定 60 FPS。

## 1. 验收状态

| 项目 | 状态 | 代码位置 | 测试 / 实机证据 | 未覆盖范围 |
|---|---|---|---|---|
| 怪群首次出现新纹理组合时的卡顿 | 已修复实测根因 | `src/game/rendering/StableQuadBatch.ts:3-18`；`src/game/PhaserHost.tsx:9-13` | `multi-texture batches reuse one capacity shader while single-texture batches stay unchanged`；冷态炭窑 shader 记录 | 其他 GPU / 驱动尚未实测 |
| 双职业与 Boss 持续帧率 | 已测场景通过 | 固定 4 纹理 quad program；剑士原画布 shader 保持不变 | 剑士/法师三目标演武、真实炭窑三波、赫尔；`tests/v3/m9-performance-browser.py` | 不是全部地下城与全部后期 Boss 的 exhaustive 覆盖 |
| 法师自定义光束首次使用 | 已在场景创建时预热 | `src/game/vfx/CombatEffects.ts:131-150`；`src/game/scenes/Scenes.ts:75` | 法师演武和炭窑实际施法，无页面错误 | 场景切换本身的加载耗时未伪称为零 |
| 超过一分钟后的统计开销 | 已完成 | `src/game/Runtime.ts:253-258` | 3605 次绕回单元测试；74 秒真实 Chrome 长会话，`samples=3600` | 不表示 74 秒始终处于最大粒子密度 |
| 无必要的每帧工作 | 已完成本轮安全项 | `src/game/scenes/Scenes.ts:176-179`；`src/game/animation/ActorView.ts:248-254,283-301` | J3/J6 同输入前后拼图；控制、存档、赫尔回归 | 没有为微小收益重写整个 VFX 系统 |

### 根因

冷态波次不是毁在普通 update：CPU 调用栈为 `BatchHandler.run → getCurrentProgramSuite → createProgram → getProgramParameter(LINK_STATUS)`。Phaser 4.2.1 默认按子批次实际纹理数生成 `TEXTURE_COUNT` 变体。炭窑和法术组合增长时，首次链接 11/12 纹理 program 落在真实战斗中。

修复后，多纹理 quad 始终使用容量 4 的同一个 program；更多纹理只拆分批次数，提交的精灵、帧、tint、混合模式与预警均不变。单纹理路径和剑士 `AshSwordOriginalCanvas` 路径不套用这项多纹理替换。

### 改前 / 改后核心数据

| 场景与构建 | 平均 FPS | P95 / P99 | 最大帧 | >20 / >34 / >50ms | Long Task |
|---|---:|---:|---:|---:|---:|
| 法师炭窑冷态，改前 `BhIA0E6N` | 55.269 | 16.8 / 16.8ms | **666.6ms** | 5 / 2 / 2 | **676ms + 298ms** |
| 法师炭窑冷态，最终 `BDL9R5D5` | 60.002 | 16.7 / 16.8ms | 16.8ms | 0 / 0 / 0 | 0 |
| 中间候选同场景复跑 `B0EmrTQV` | 60.002 | 16.7 / 16.8ms | 16.8ms | 0 / 0 / 0 | 0 |
| 剑士连段，改前 `BhIA0E6N` → 改后 `B0EmrTQV` | 60.002 → 60.002 | P99 均 16.8ms | 均 16.8ms | 均 0 / 0 / 0 | 均 0 |
| 法师连段，改前 `BhIA0E6N` → 改后 `B0EmrTQV` | 60.002 → 60.002 | P99 均 16.8ms | 均 16.8ms | 均 0 / 0 / 0 | 均 0 |
| 赫尔，改前 `BhIA0E6N` → 改后 `B0EmrTQV` | 60.002 → 60.002 | P99 均 16.8ms | 均 16.8ms | 均 0 / 0 / 0 | 均 0 |
| 法师 74.247 秒长会话，最终 `BDL9R5D5` | 60.002 | 16.8 / 16.8ms | 16.8ms | 0 / 0 / 0 | 0 |

改前 shader 记录含 `TEXTURE_COUNT=1,2,3,4,5,6,7,8,9,10,11,12`；其中 12 的 `LINK_STATUS` 为 **668.3ms**，11 为 **296.1ms**。最终炭窑记录只出现固定 `STANDARD … 4TexCount …`，不再出现 5–16 的战斗内变体；其他既有单纹理 / TileSprite / 剑士原画布 program 仍走原路径。

原始数据：`work/reference-optimization/cold-before-wave-mage/result.json`、`m9-final-wave/result.json`、`m9-final-long/result.json`、`cold-after-wave-mage-repeat/result.json`、`cold-after-drill-swordsman/result.json`、`cold-after-drill-mage/result.json`、`cold-after-boss/result.json`。关键摘要另存于 [performance-summary.json](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M9/performance-summary.json)。平均 FPS 不单独作为结论；P99 会漏掉少于 1% 的巨大离群帧，因此同时列出 max 和 Long Task。

## 2. 命令结果（每条命令输出的最后 15 行）

### `npm run typecheck`

```text
> ashen-oath@2.1.0 typecheck
> tsc --noEmit
```

### `npx vitest run tests/v3 --reporter=dot`

```text
 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play

··························································

 Test Files  9 passed (9)
      Tests  58 passed (58)
```

### `npm test`

**完整套件不是全绿：744 失败 / 447 通过 / 5 跳过。** 与 M7 最终日志按 `文件 > 测试名` 比较：新增失败名称 **0**，消失失败名称 **0**。新加 5 项 v3 用例通过；没有声称既有 744 项已经验收。

```text
 Test Files  222 failed | 53 passed (275)
      Tests  744 failed | 447 passed | 5 skipped (1196)
   Duration  14.00s

FAIL_NAME_COUNTS 743 743
NEW_NAMES 0
FIXED_NAMES 0
```

原始日志：`work/reference-optimization/m9-test-final.log`。开发中新增的复用数组曾破坏轻量 VFX 夹具，已撤回该微优化并恢复基线；没有通过修改旧期望掩盖。M8 的世界文字也改为与既有 `damageText` 一样允许部分夹具不创建该列表。

### `npm run assets:check`

```text
> ashen-oath@2.1.0 assets:check
> node tools/check-assets.mjs

已校验 269 个实际资源，137 张图集，1113 个载入帧。
```

### `npm run build`

```text
vite v8.4.0 building client environment for production...
✓ 172 modules transformed.
build/app/game-BDL9R5D5.js             846.04 kB │ gzip: 263.20 kB
build/app/load-AUebKAQ1.js           1,715.28 kB │ gzip: 452.79 kB
✓ built in 355ms
```

### 真实 Chrome 控制、存档和赫尔

`tests/v3/m2-controls-browser.py` 验证五个技能槽、J 点按/长按/释放、右键蓄力、独立改键及刷新保留、旧 `ashen_oath_v2` 存档继续；结果 `errors: []`。

`tests/v3/m4-herl-browser.py` 使用真实移动、攻击、闪避与破势后的 J，覆盖起势、换相、破势和处决；结果为 `victory`，无页面错误。原始结果：`work/reference-optimization/m9-controls/result.json`、`work/reference-optimization/m9-herl/result.json`。

性能复测命令示例：

```sh
uv run --with playwright python tests/v3/m9-performance-browser.py \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --build build --scenario wave-mage --seconds 16 \
  --output work/reference-optimization/m9-final-wave
```

脚本只使用真实键盘/鼠标输入和只读诊断；禁用 GPU shader 磁盘缓存以覆盖冷态。它断言 renderer 容量为 4、记录到的标准多纹理变体不超过 4，并保存原始帧间隔、Long Task、CPU profile、分配采样与截图；不以测试机 FPS 数字冒充所有设备的硬性保证。

最终构建摘要：

```text
wave-mage: frames=459, seconds=7.6498, fps=60.0016, p95=16.7, p99=16.8,
           max=16.8, over20=0, over34=0, over50=0, longTasks=0, errors=[]
drill-mage long: frames=4455, seconds=74.247, fps=60.0024, p95=16.8,
                 p99=16.8, max=16.8, over20=0, samples=3600,
                 longTasks=0, errors=[]
```

## 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 原因 |
|---|---|---|---|---|
| 无 | 无 | 本轮性能改动没有改写或删除旧测试期望 | 不变 | shader、分配与重复 setTexture 不改变战斗规则 |

`tests/v3/m9-performance.test.ts` 新增 2 项；`tests/v3/m9-performance-browser.py` 是可复跑的实机观察脚本。此前 M7/M8 的测试变更仍分别按各轮记录，不在这张表里重复算作性能改动。

## 4. 假设

- 4 是批次的纹理容量，不是怪物、粒子、技能或贴图资源上限。超过 4 时只拆分 draw batch。
- `Campaign.setSettings` 会替换设置对象，因此场景用引用比较替代每帧 JSON 序列化；游戏内没有原地改写设置的入口。
- 统计数组只需提供最近 3600 项的分位数，不要求诊断数组按时间排序；环形覆盖不会更改模拟或输入。
- 描边仍保留 4 个方向、elite 金色和受击白色路径，只是相同贴图/帧不再重复调用 `setTexture`。
- 没有新增运行时依赖、素材、存档字段或端口变更。

## 5. 已知问题与未完成项

- **不能承诺所有设备始终 60 FPS。** 当前结论来自 Apple M4 Chrome；移动 GPU、Intel/AMD 驱动与高分辨率屏幕仍需各自实测。
- 完整套件仍有 744 个基线失败，本轮仅证明失败名称集合没有新增。
- 连段长会话用于验证长时运行与统计绕回；技能和星辉仍服从真实消耗，不能把整段写成“全程满屏技能”。
- 没有声称全部怪物、全部 Boss、法师全部后续内容或整体参考升级均在本轮完成；本轮交付是性能根因与已测战斗路径。
- 控制脚本刷新页面时，本地静态服务器日志可能记录客户端断开造成的 BrokenPipe；脚本自身的页面错误数组为空，不把它伪装成应用异常或性能指标。

## 6. 改前改后拼图清单（路径 + 招式 + 构建）

| 路径 | 招式 / 场景 | 构建 |
|---|---|---|
| [ground_3-BDL9R5D5.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M9/ground_3-BDL9R5D5.webp) | J3 startup / active / recovery，上旧下新 | `BhIA0E6N → BDL9R5D5` |
| [ground_6-BDL9R5D5.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M9/ground_6-BDL9R5D5.webp) | J6 与破势，上旧下新 | `BhIA0E6N → BDL9R5D5` |

两张拼图由 `tests/v3/m6-sprites-browser.py` 使用相同真实六次 J 输入生成；脚本断言两版命中列表相同。性能提升以本节前面的帧间隔和 shader 数据证明，不用静态截图伪装帧率证据。

## 7. 与远端 67f4925 整合后的复核

最终整合构建为 `Ct4Zzz4K`，仍在 Apple M4、真实 Chrome、ANGLE Metal、1280×720 下冷态运行 `wave-mage`：476 帧 / 7.933 秒，60.0025 FPS，P99 / 最大 16.8 ms，`>20 ms` 帧 0，Long Task 0，页面错误 0。启动阶段仅记录到 4 纹理与 FLAT 的 3.4 / 2.1 ms 链接，没有重新出现高纹理数 shader 变体。

首章两波 Chrome 回归保持 6 击杀、70 XP、70 烬魂和原掉落；赫尔为 `victory`，法师星印与真实处决也通过。V3 为 13 文件、73 / 73 通过；完整套件为 731 失败 / 475 通过 / 5 跳过，与 67f4925 独立 worktree 基线按具体失败名称比较，新增和消失均为 0。类型检查、资源检查（270 资源 / 138 图集 / 1119 帧）与生产构建通过。

原始摘要：[integration-Ct4Zzz4K.json](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M9/integration-Ct4Zzz4K.json)。这一小节是整合后的最终复核；上文 `BDL9R5D5` 和 744 个失败均保留为整合前的历史测量，不混作同一构建。
