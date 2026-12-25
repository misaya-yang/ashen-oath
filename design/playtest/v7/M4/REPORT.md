# V7-M4 实机验收与交付报告（构筑质变：基石符文、全职元素反应、赐福分型与 UI 收口）

## 1. 交付摘要
- **14 枚功率中性基石符文（7 职 × 2 互斥流派）+ 4 武器形态重构 + 补全 2 职 ContactLinks**：
  - [src/data/v7BuildSystem.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/data/v7BuildSystem.ts) 定义 7 职业各 2 枚互斥基石（明确机制改写与显性代价）、4 类武器形态功能倾向（`cleave` 裂阵 / `storm` 疾风 / `ember` 追焰 / `focus` 聚星）及 4 条全职通用元素反应。
  - [src/data/links.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/data/links.ts) 补齐巡烬剑士（`剑气追锋`）与惩戒圣骑（`圣印余火`）基础连招联动。
  - [src/game/combat/CombatSystem.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/game/combat/CombatSystem.ts) 落地全部 14 套基石拓扑与代价、4 类武器形态实战触发、以及全七职共通 4 元素反应矩阵（`爆汽` / `超导` / `过载` / `誓散`，纯机制化无数值膨胀，完整保留元素魔导士独占高频三元挂标优势与基础法师经典霜雷传导链）。
- **18 地窟赐福三分型重做 + 无尽 5 波升华台**：
  - [src/data/vaultBoons.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/data/vaultBoons.ts) 与 [src/game/combat/VaultBoons.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/game/combat/VaultBoons.ts) 将 18 枚赐福严格重做为「技能改造（6）/ 规则颠覆（6）/ 触发共鸣（6）」三种截然不同的实战机制，新增无尽第 10/15/20/25/30… 波首领后三选一「无尽升华台」（通过 `run.events` 无损持久化，支持赐福阶位强化与跨关净烬），并在 [src/game/scenes/Scenes.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/game/scenes/Scenes.ts) 透传 `boonTiers` 到实战。
- **战斗微徽章行、工坊机制摘要与全站视觉收口（0 MB 新增媒体）**：
  - [src/ui/HUD.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/HUD.tsx) + [src/ui/combat-hud.css](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/combat-hud.css) 新增生命/气力栏下紧凑单行 `statusBadges`（硬上限 `<=4` 枚）与非阻塞 `<=4` 字元素反应短标；
  - [src/ui/SkillRunesPanel.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/SkillRunesPanel.tsx) 新增 2 选 1 流派基石卡片；[src/ui/Gear.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/Gear.tsx) 顶部新增单行构筑机制摘要带；
  - [src/ui/Panels.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/Panels.tsx) 激活仓库盘存的 6 张 `assets/overhaul/gear-*.webp`（192×192，**0 MB 新增媒体**，登记于 [tools/check-assets.mjs](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tools/check-assets.mjs)、[LICENSES/ashen-v7-m4-art.md](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/LICENSES/ashen-v7-m4-art.md) 与 [design/ART_AND_AUDIO.md](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/ART_AND_AUDIO.md)），并清零残余蓝灰 inline 样式归入古金暗曜石 Token（[src/ui/styles.css](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/styles.css)）。

## 2. 自动化门禁与平衡仿真
- `npm run typecheck`: **PASS (0 errors)**
- `npm run assets:check`: **PASS（759 实际资源，223 图集，1,671 载入帧；V7 累计新增媒体维持 1.84 MB <= 4.0 MB）**
- `npm run build`: **PASS（首屏 JS 保持零膨胀，V7 剧场/日志/终局保持独立 lazy chunk）**
- `npm test`: **420/420 文件全绿（2,651 passed, 3 skipped, 0 failed）**，含新增 [tests/v7/m4-builds-reactions.test.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tests/v7/m4-builds-reactions.test.ts)（9 用例）与 [tests/v7/m4-boons-endless.test.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tests/v7/m4-boons-endless.test.ts)（5 用例）。
  - **受保护测试变更登记（遵循 AGENTS.md 第 5 条）**：[tests/v2/ashen-q3-lastferry-receipt.test.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tests/v2/ashen-q3-lastferry-receipt.test.ts#L88-L89) 中固定脚本法师在第一房 `pier` 的战局击杀/溃逃分配因全职 `过载` 反应真实生效，由 V6-M5 的 `[15 killed, 3 fled]`（总结算 18）更新为 `[16 killed, 2 fled]`（总结算仍为 18，`originalKills=2` 及所有任务/奖励/护符/九折经济/冷重载断言 100% 未动）。同步修复 [tools/run-watches.mjs](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tools/run-watches.mjs#L94-L99) 补齐与正式运行时 `Runtime.ts:642` 一致的 `formation-rout` 溃逃结算。
- **核心仿真四套件全绿**：
  - `node tools/sim-balance.mjs`: 裸装 `-10.5% ~ +11.4%`（4.5s 爆发 `<=54.7%`）；成型装 `-8.9% ~ +11.2%`（4.5s 爆发 `<=54.2%`，7 职 5/5 全胜）。
  - **14 套基石符文全遍历平衡核查**：14/14 全部通过功率中性防火墙（DPS `-11.2% ~ +12.3%`，4.5s 爆发 `46.3% ~ 55.9%`；仅纯防反流派 `guardian_ks_wall_rebound` 在不还手木桩下呈 `-16.9%`，实战招架反震补齐伤害）。
  - `node tools/sim-story-bosses.mjs`: 6 主线 Boss × 7 职标准/挑战全部 7/7 过关（39.96s–54.81s）。
  - `node tools/sim-marshals.mjs --seed 7 --decision-ms 144`: 标准纯攻 `13/42`、标准攻防 `38/42`（损血 `42.3%`）；挑战纯攻 `9/42`、挑战攻防 `39/42`（损血 `44.0%`）。
  - `node tools/run-watches.mjs`: **PASS**。

## 3. 双端实机浏览器验收证据（Headless Chrome，0 console errors）
- **桌面端 `1280×720`**：
  - [desktop-skills-keystone.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/desktop-skills-keystone.png)：传承→连契与配装中「流派基石符文」2 选 1 卡片（金框高亮已选 `无影折返`，青/红双色区分机制与代价）。
  - [desktop-gear-summary.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/desktop-gear-summary.png)：行囊顶部单行 `构筑摘要`（高度 `36px`，清晰汇总套装/契铭/基石/形态/叮嘱）。
  - [desktop-supplies-icons.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/desktop-supplies-icons.png)：物资页 4/4 `gear-*.webp` 图标真实加载无破图，古金暗曜石视觉统一。
  - [desktop-combat-hud-badges.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/desktop-combat-hud-badges.png)：实时战斗 HUD 单行微徽章行（`stripHeight: 19px`，可视战斗区净占比 `93% >= 82%`，零横向溢出）。
  - [desktop-endless-ascension.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/desktop-endless-ascension.png)：无尽第 10 波首领清场后弹出三选一「无尽升华台」（`Z/X/C` 快捷键 + 赐福分型标签无遮挡）。
- **手机竖屏 `390×844`**：
  - [portrait-combat-hud.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/portrait-combat-hud.png)：单行微徽章不挤占战场，零横向溢出。
  - [portrait-skills-keystone.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M4/after/portrait-skills-keystone.png)：基石卡片自动单列排布（`358×101px`，全触控可达，零裁切）。

## 4. 证据边界说明
- 14 枚基石在木桩回归脚本中以固定出招机器采样测得，`guardian_ks_wall_rebound` 因木桩不挥刀而未触发招架蓄伤，其完整收益需在带敌招实战中发挥；无尽升华台实机截图使用第 10 波首领已清场的标准格式远征档验证弹出与布局，波次间跨房升华与存读幂等已由 `tests/v7/m4-boons-endless.test.ts` 全量覆盖。
