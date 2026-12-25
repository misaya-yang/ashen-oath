# V7.1 Review & Live Playtest Fixes Report

- **Date**: 2026-12-25
- **Base Commit**: `d6dab1c` (`First commit: Ashen Oath V7`)
- **Scope**: 针对 6 项评审意见 + 2 项实机试玩反馈（普攻特效、怪物攻击预警、Boss 伤害与回血透明度）完成修复、模块化拆分与实机逐帧验证。

---

## 1. 修复清单与对应文件

| # | 问题 | 根因 | 修复方案 | 关键文件 |
|---|---|---|---|---|
| 1 | 故事开头单薄，点「开始旅程」直接开打 | 进入 `Prologue` 无前置剧场 | 新增 4 拍序章开场剧场 `prologueOpeningScene`（离灯 / 小禾 / 旅者，`id: 'prologue_opening'`），首次进序章自动暂停战斗展开铺垫 | [v7Narrative.ts](../../../../src/data/v7Narrative.ts), [Scenes.ts](../../../../src/game/scenes/Scenes.ts) |
| 2 | 新手 Lv 1 序章一次性展示 10 技能 + 觉醒 + 副栏 + 15 键位 | 技能栏与战斗输入未按剧情章节渐进解锁 | 新增 `skillUnlockProfile` 三阶段渐进解锁：`prologue` 仅开 3 核心技（`U/I/O` + `Q` 圣露，隐藏 `P/G/1-4/Y/K/N`）；`act1` 开放 5 核心技 + `K` 招架；`full`（第 2 章 / Lv 4 / 秘窟 / 演武场）全开 | [skillUnlock.ts](../../../../src/domain/skillUnlock.ts), [CombatSystem.ts](../../../../src/game/combat/CombatSystem.ts), [CombatHotbar.tsx](../../../../src/ui/CombatHotbar.tsx), [FieldControls.tsx](../../../../src/ui/FieldControls.tsx), [TouchControls.tsx](../../../../src/ui/TouchControls.tsx), [HUD.tsx](../../../../src/ui/HUD.tsx) |
| 3 | 敌人攻击预警像调试碰撞框 | `drawForecast` 直接用细线矩形 `strokeRect` 勾边 | 保留完全相同的碰撞判定，将绘制层改为柔和焦土底晕 + 2 条带分叉碎石的锯齿状地裂纹 + 弧形炽焰前锋波；圆形范围改为断环符文与放射地裂；金/红区分可招架与破势红技 | [forecastInk.ts](../../../../src/game/vfx/forecastInk.ts) |
| 4 | 觉醒切入约 0.6s 处只有红黄色带、无立绘 | `.awakening-intro` 挂载看仿真 `oath.age < 0.36`，但 `img` 的 CSS 动画 `oath-slide-v4 0.36s both` 按墙钟时间在 0.36s 归零透明，而 `::before` 红黄色带未同步淡出，导致掉帧/卡顿或解码略慢时留下空色带 | 抽出独立 `AwakeningCutin.tsx`：HUD 挂载时预加载 `cutin-${path}.webp`，移除墙钟脱节 CSS 动画，将容器透明度/立绘位移/缩放/字标滑入全部锁死到仿真 `oath.age`（窗宽 `0.44s`），同步淡出红黄色带与立绘 | [AwakeningCutin.tsx](../../../../src/ui/AwakeningCutin.tsx), [styles.css](../../../../src/ui/styles.css), [dnf-feel.css](../../../../src/ui/dnf-feel.css) |
| 5 | 核心文件过大、单行过长与包体说明 | `CombatSystem.ts` 3,543 行；`HUD.tsx` 单行达 3,219 字符 | 拆出 `ArenaMechanics.ts`（293 行）、`AshenVowsRuntime.ts`（144 行）、`ElementalReactions.ts`（249 行），`CombatSystem.ts` 降至 **3,089 行（-454 行）**；拆出 `PlayerVitalsHud.tsx`（240 行）与 `AwakeningCutin.tsx`（90 行），`HUD.tsx` 最长行降至 **324 字符**。注：`phaser` 4.2.1 ESM 原始体积约 1.3 MB（`phaser-*.js`）且已与 `combat-core-*.js`（1.0 MB）按 `deferredEntry` 从标题页拆分懒加载 | [CombatSystem.ts](../../../../src/game/combat/CombatSystem.ts), [ArenaMechanics.ts](../../../../src/game/combat/ArenaMechanics.ts), [AshenVowsRuntime.ts](../../../../src/game/combat/AshenVowsRuntime.ts), [ElementalReactions.ts](../../../../src/game/combat/ElementalReactions.ts), [HUD.tsx](../../../../src/ui/HUD.tsx), [PlayerVitalsHud.tsx](../../../../src/ui/PlayerVitalsHud.tsx) |
| 6 | 文档权威互相矛盾 | `AGENTS.md` / `README.md` / `HANDOFF.md` 分别指向 v3、`252cc68` 与 v7 | 统一三份入口文档，明确 V7（`docs/v7/PRD-v7-master.md` + `docs/v7/HANDOFF-v7.md`）为唯一当前设计权威，`docs/v3/PRD-combat-overhaul.md` 仅作继承的手感原则、禁止捷径与旧测试保护宪法 | [AGENTS.md](../../../../AGENTS.md), [HANDOFF.md](../../../../HANDOFF.md), [README.md](../../../../README.md) |
| 7 | 普攻特效缺失/偏淡（实机反馈） | `ImpactVfxPool.ts` 屏蔽了 `paladin`/`assassin`/`priest`/`guardian` 4 个职业的普攻弯月刀光；默认 `reducedFlash: true` 将剑士刀光压至约 31% 透明度 | 放开圣骑/刺客普攻弯月斩痕，为重盾/祭司普攻补足钝击震环与裂地冲击特效，提亮法师/元素师普攻焰星，将刀光透明度与全屏防闪解耦（`reducedFlash` 下保持 `0.86` 清晰度），增强敌方挥砍弧光 | [ImpactVfxPool.ts](../../../../src/game/vfx/ImpactVfxPool.ts) |
| 8 | 莫名其妙回血 & Boss 攻击偏软（实机反馈） | `ImpactVfxPool.ts` 对 `e.type === 'heal'` 零浮字渲染，血月 6% 吸血/圣骑招架回血/祭司被动/遗物汲取全静默抵消了 Boss 掉血 | 为所有玩家回血事件渲染明确翠绿浮字（`+{量} 血月吸血 / 圣露 / 圣骑招架 / 狂怒吸血 / 遗物汲取`）与微光粒；将 `BLOOD_MOON.lifeSteal` 由 `0.06` 下调至 `0.035`（在守住旧测试红线的前提下收敛免费满血续航） | [ImpactVfxPool.ts](../../../../src/game/vfx/ImpactVfxPool.ts), [CombatSystem.ts](../../../../src/game/combat/CombatSystem.ts), [combatBalance.ts](../../../../src/data/combatBalance.ts) |

---

## 2. 旧测试改写登记（依据 AGENTS.md 旧测试保护规则）

- **[technique-icons.test.ts](../../../../tests/v5/technique-icons.test.ts)**：
  - **原因**：明确的需求变更——实施「按章节渐进解锁技能」（序章仅 3 招、第 1 章守火庭 5 招、秘窟与演武场全 10 招）。
  - **改动**：按阶段更新 `expectedCount`（`prologue: 3`、`town: 5`、`vault/practice: 10`），仍完整校验所有 10 张技能 WebP 图标唯一性（通过 `JourneyPaths` 路径与满解场景验证）。
  - 其余 422 个历史测试套件（含存档、任务、经济、资源清单、UI 焦点及 22 个旧版 Boss 受击数值测试）**零修改、全通过**。

---

## 3. 自动化门禁与仿真结果

- `npm run typecheck`：PASS（0 错误）
- `npm run assets:check`：PASS（已校验 759 个实际资源，223 张图集，1671 个载入帧）
- `npm run build`：PASS（657 modules，`phaser-*.js` 1.3 MB / `combat-core-*.js` 1.0 MB，标题页按需拆包）
- `npm test`：PASS — **423 / 423 测试文件通过，2,664 passed，3 skipped，0 failed**（含新增 [v71-review-fixes.test.ts](../../../../tests/v7/v71-review-fixes.test.ts) 5 项回归）
- 平衡仿真（均退出码 0）：`sim-balance.mjs`、`sim-story-bosses.mjs`、`sim-marshals.mjs --seed 7 --decision-ms 144`、`run-watches.mjs`

---

## 4. 实机浏览器截图证据（0 控制台报错）

所有截图均由无头 Chrome（CDP）在生产构建包上实时运行采集，并经逐张视觉检查确认：

1. **序章开场剧场**：[01-prologue-opening-story.png](01-prologue-opening-story.png) — 进入序章先弹出离灯 / 小禾 4 拍剧情剧场，战斗暂停。
2. **序章 3 技能新手栏**：[02-prologue-3skill-hotbar.png](02-prologue-3skill-hotbar.png) — 仅展示 `Q` 圣露 + `U/I/O` 3 核心技与渐进提示条，左下键位简化（隐藏 `K/N`）。
3. **手绘地裂怪物攻击预警**：[03-enemy-fissure-telegraph.png](03-enemy-fissure-telegraph.png) — 零闭合矩形调试框，地面呈现柔焦土底晕 + 2 条带分叉碎石的锯齿炽金地裂与弧形前锋波。
4. **普攻特效实机对比**：[04-paladin-normal-vfx.png](04-paladin-normal-vfx.png)（惩戒圣骑轻击弯月弧光）与 [04b-swordsman-normal-vfx.png](04b-swordsman-normal-vfx.png)（巡烬剑士轻击炽焰弧光与命中星芒）。
5. **觉醒切入 6 帧逐帧拼图**：[05-awakening-filmstrip.png](05-awakening-filmstrip.png) — Frame 0 (`t=35ms, age=0.033, op=0.45, imgOk=True`) 与 Frame 1 (`t=283ms, age=0.267, op=1, imgOk=True`) 完整呈现立绘 + 色带 + 标题；Frame 2 (`t=518ms, age=0.5`) 干净卸载转入剑雨连击，全程无空红黄色带帧。
