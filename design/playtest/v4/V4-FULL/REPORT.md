# V4 全面优化实测与验收报告 (`V4-FULL`)

- 日期：2026-12-16
- 构建标签：`4UCdG713`（`build/app/game-4UCdG713.js`）
- 基线：`b7dcfe9`（此前 Codex 仅执行了 `V4-M1`）
- 依据文档：`docs/v4/PRD-v4-evolution.md`（v4.2）

## 1. 核心验证命令与真实结果

| 检查项 | 命令 | 结果 |
| --- | --- | --- |
| TypeScript 类型检查 | `npm run typecheck` | 通过（0 错误） |
| 单元测试（v3 + v4） | `npm test -- --reporter=dot tests/v4 tests/v3` | 通过（62/62 文件，435/435 用例；含新增 `tests/v4/v4-full-upgrade.test.ts` 7 项） |
| 资源清单校验 | `npm run assets:check` | 通过（415 个实际资源，167 张图集，1412 个载入帧） |
| 生产构建 | `npm run build` | 通过（`vite build` 261ms，283 modules） |
| 七职业数值快照 | `node tools/sim-balance.mjs` | 通过（Lv.30 均伤 DPS 600，浮动 `-3.7% ~ +1.6%`） |
| 实机浏览器截图 | `uv run --no-project --with playwright python tests/v4/m1-encounters-browser.py --chromium "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --output design/playtest/v4/V4-FULL --scene herl elite` | 通过（退出码 0） |

> 注：未改动 `tests/v2/` 的历史基线（基线即存在 722 项 v2.1 旧快照失败），也未触碰工作区既有未跟踪文件 `pelican-bicycle.html`、`pelican-ride.html`。

## 2. 重点测试变更登记（B 类数值/节奏项）

- [tests/v3/reliquary.test.ts](../../../../tests/v3/reliquary.test.ts)：遗物背包满容量从 `36` 更新为 `80`，并允许史诗/神话首领掉落进入溢出暂存箱（未改动防重复发放断言）。
- [tests/v3/experience-flow.test.ts](../../../../tests/v3/experience-flow.test.ts)：波次间隔 `WAVE_REST_SECONDS` 由 `0.72s` 缩短为 `0.40s`（V4-M5 节奏），对应下界断言 `.65 -> .35`。
- [tests/v4/m1-combat-hud-elite.test.ts](../../../../tests/v4/m1-combat-hud-elite.test.ts)：波次入场保护 `WAVE_ENTER_SECONDS` 由 `0.42s` 缩短为 `0.28s`，对应断言 `.42 -> .28` 与 `1.14 -> .68`。

## 3. 改前 / 改后实机截图证据与视觉回归修复

- [4UCdG713-herl-execution.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-FULL/4UCdG713-herl-execution.jpg)（对比改前 `design/playtest/v4/V4-M1/8xj9p94S-herl-execution.jpg`）：
  - 处决站位拉回 `±88px`，彻底消除主角插入赫尔胸腔穿模；受击瞬间触发高对比纯白闪白剪影。
  - 首轮截图暴露 `hitFlash` 期间 4 向 `combatOutline` 放大了 `rootwarden` 打包图集 1px 边缘形成淡粉矩形框；已在 [ActorView.ts](../../../../src/game/animation/ActorView.ts) 受击闪白时关闭轮廓并下调 P2 红边透明度，二轮截图矩形框完全消失。
  - （注：`first-rootcourt-chief-thorn.raw.json` 历史夹具本身配置了 `effects: false, reducedFlash: true`，故赫尔夹具帧关闭了粒子与脚底光环；同批另补拍 `effects: true` 帧 [4UCdG713-fx-herl-slash.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-FULL/4UCdG713-fx-herl-slash.jpg)。）
- [4UCdG713-elite-paired.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-FULL/4UCdG713-elite-paired.jpg)：
  - 双词缀精英（`反震外壳 · 焚骸余爆`）受击闪白 + 金色霸体描边 + 刀光火花 + 脚底站位环 + 飘浮余烬 + 右上角实时节点小地图（`2/5 间`）。
- [4UCdG713-herl-combo.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-FULL/4UCdG713-herl-combo.jpg)：
  - 首轮截图暴露小地图 `top: 78` 轻微压到导航栏底边，且可破坏箱子为纯色棕方块；已分别调整至 `top: 102` 与替换为既有手绘 `prop:vault-chest` / `prop:vault-votive` 贴图及加色发光 `spell:ink` 拾取灵珠。
  - 赫尔二阶段切换时触发非阻塞台词播报（`“够了！把你的名字也绑进年轮里吧！”`）。

## 4. 六阶段交付摘要

1. **战斗表现、阴影、贴图与打击感**：恢复普攻月牙刀光与手到刃丝带；移除 `CombatEffects.ts` 吞掉普攻/初阶剑技火花的 `continue`；将 `SkillSpectacle.ts`、`PaintedEffects.ts`、`PaintedFlightWake.ts` 与 `CombatEffects.ts` 元素投射物/印记切换为 `ADD` 混合并限幅透明度；加深落地阴影与 4 向描边；补全处决站位与 `boss_execute` 暗场/X 斩；放大非 v3 首领动作幅度；延长受击闪白至 3–5 帧；强化地面光环与余烬氛围。
2. **35 个强本体进阶/二觉技能与演武场 DPS**：新增 [advancedArts.ts](../../../../src/data/advancedArts.ts)（35 个进阶/二觉技能 + 20 个新职业专属被动）与 [BodyArts.ts](../../../../src/game/combat/BodyArts.ts)（`body-flurry`、`steerable-chain`、`hold-release`、`body-grab`、`stance-counter`、`air-plunge-combo`）；反转 Lv.1–5 起手脱手尾迹伤害占比（降至 `24%–26%`）；重构 [ProfessionBook.tsx](../../../../src/ui/ProfessionBook.tsx)（三分页 + SP + 一键直替 + 4 槽二觉替换 + 重修）并新增 [TrainingBench.tsx](../../../../src/ui/TrainingBench.tsx) 20 秒 DPS 统计。
3. **装备 2.0、42 枚炉心印记与掉落光柱**：新增 12 个专属特效、6 套遗物套装、6 种契铭、42 枚技能符文、随机副词条（修复 `rollAffixes` 在常量 RNG 下死循环）、80 格背包 + 20 格史诗/神话溢出箱、匠魂保底、同部位继承、词条洗练、锁定与一键分解、12 残页图鉴定向合成、主线精英/首领掉落、+7/+10 武器光环、稀有/史诗/神话地面光柱与磁吸，以及 JSON 存档导出/导入。
4. **刷图节奏与正反馈**：缩短波次等待/入场/门锁时长；新增 [Minimap.tsx](../../../../src/ui/Minimap.tsx)、可破坏手绘物件与回复/加速灵珠、多维 `SS/SSS` 评级（兼容 0 连击旧测试保持 `S`）、[FlipCards.tsx](../../../../src/ui/FlipCards.tsx) 通关四选一翻牌（含 180 烬魂加翻与 `claims` 防刷）、巡游密商、结算页直接切换难度再战。
5. **四城锻炉、城镇生态与剧情演出**：实装四城锻炉专精（圣所武器/继承、灰港防具、月港圣露/法系洗练、霜哨保底+25%）；修复 `rune_shard` 价格 `600 -> 500`；新增余铁换核心、一键卖杂物、12 种地域特产包、8 道地域料理、3 项每日悬赏、公告板支线直交、NPC 赠礼羁绊 Lv.1–5、NPC 呼吸/朝向/靠近气泡、救回小禾后守火庭现身、9 首领开场与 P2 台词、地域 `echoes` 字幕与 `无王之书` 立场统计、`R` 键快捷药水与濒危自动喝药。
6. **双档互通、终局拓展与传火援护**：`VAULT_BOONS` 扩至 18 个（9 组完整共鸣）；为 3 位地窟首领补齐 P2 场地仪式；新增深渊余火柱、4 枚秘境增幅印记、无尽 5/10/15/20/30 波里程碑、6 个可佩戴成就称号、通关后解锁的「六执誓者连战（Boss Rush）」、主档直入暮灯地窟与幂等单向合并 `mergeVaultIntoMain()`、教头处指定 `H` 键「传火援护（25s CD）」及 [sim-balance.mjs](../../../../tools/sim-balance.mjs)。

## 5. 客观边界说明

- 本次在不引入新运行时依赖、不外包/重绘全量角色骨骼的前提下，解决了「贴图当不透明贴片糊脸」「刀光火花被吞」「受击矩形边」「占位方块」「落地漂浮」及「技能脱手/动作缺失」问题；但仓库底层美术资源仍只有 `hero_sword` 与 `rootwarden` 具备 v3 打包高精度序列帧，其余 5 位主线首领为旧 49 帧图集、3 位地窟首领与 5 位地窟职业复用较少帧数序列帧、22/30 主线小怪共用 6 套角色底图——若要进一步升级角色/怪物美术本身，需要单独补画高帧率精灵图集。
