# V7-M5 终局闭环与 V7 全链路终审验收报告（余烬誓约、复调首领与发布终检）

## 1. 交付摘要（0 MB 新增媒体，独立 `v7-vows` Lazy Chunk 2.8 KB）
- **10 项模块化「余烬誓约（Ashen Vows · 0–20 烬度）」**：
  - [src/data/v7Endgame.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/data/v7Endgame.ts) 完整定义 10 项机制向誓约（复调首领 +3、焦土机关 +2、精锐巡界 +2、双煞必现 +2、断息血契 +1/+2、速战焦域 +2、急促节拍 +2、孤注一掷 +1、顽铁军阵 +2、残烬封疗 +2，合计 0–20 烬度），并在 [src/save/migrate.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/save/migrate.ts) 无损映射 V6 旧 4 项 `delveModifiers`（同时保留旧字段确保历史测试 100% 兼容）。
  - 4/8/12/16 烬度阶梯回报在 [src/domain/Campaign.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/domain/Campaign.ts) 幂等发奖（基石淬炼材、神话定向锁定石 `mythicLockStones`、12 烬度解锁全 10 项「他线抉择补全契约」保证单档零锁死 Build、16 烬度/击败真·埃瑟解锁荣誉称号 `ashen_sovereign`「无冠余烬」）。
  - 独立 `React.lazy` 面板 [src/ui/AshenVowsPanel.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/AshenVowsPanel.tsx) + [src/ui/ashen-vows.css](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/ashen-vows.css)（[vite.config.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/vite.config.ts) 命名分包 `v7-vows-*.js` 仅 **2.8 KB**，+0 KB 首屏负担），无新增顶层入口，直接内嵌于 [src/ui/DelveMap.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/DelveMap.tsx) 与 [src/ui/NightBoard.tsx](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/ui/NightBoard.tsx) 折叠抽屉中。
- **15 位复调首领（Boss Remix）与终局真·埃瑟「未冠真形·埃瑟（双誓回响）」**：
  - 覆盖 6 主线执誓者、3 地窟守墓者与 6 逐夜军主（共 15 席），开启 `boss_remix` 时在二阶段动态借调对应大区场地机关并适度提速节拍（不缩减单招前摇可读性），`vowHeat === 0` 时严格零改动确保所有基准仿真无回归。
  - 开启「复调首领」/ 达标 12+ 烬度 / 集齐 4 大区残响进入无王之座时，埃瑟自动升级为「未冠真形·埃瑟（双誓回响）」，二阶段每 14s 轮换前五位执誓者的场地残响并可通过机关/破势反制。
  - [src/game/scenes/Scenes.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/game/scenes/Scenes.ts) 与 [src/game/combat/CombatSystem.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/src/game/combat/CombatSystem.ts) 全量接入 10 项誓约实战机制（`焦土机关` 强制气候机关 + 战术可破坏物翻倍、`精锐巡界` 晋升核心军旗精英、`双煞必现` 必出余火柱、`断息血契` 减瓶 + 破势回血、`残烬封疗` 危招禁吸血、`孤注一掷` 赐福/赌局缩至 2 选 1、`速战焦域` 45s 边缘收圈）。

## 2. 全量工程门禁、回归仿真与总预算终审
- **四大工程门禁**：
  - `npm run typecheck`: **PASS (0 errors)**
  - `npm run assets:check`: **PASS（759 实际资源，223 图集，1,671 载入帧）**
  - `npm run build`: **PASS（651 modules；V7 全部新增面板均为独立 lazy chunk：`v7-vows` 2.8 KB、`story-stage` 7.2 KB、`ending-stage` 7.0 KB、`chronicle-journal` 15 KB、`v7-narrative` 39 KB）**
  - `npm test`: **422/422 文件全绿（2,659 passed, 3 skipped, 0 failed）**，含 [tests/v7/m5-vows-remix.test.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tests/v7/m5-vows-remix.test.ts) 与 [tests/v7/m5-full-regression.test.ts](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/tests/v7/m5-full-regression.test.ts)（覆盖 v1 / V5 / 冻结 V6-M3 进行中旧档冷迁移、M1→M5 完整闭环与 4.0 MB 媒体红线）。
- **四大平衡仿真终检（基准赛道零退化）**：
  - `node tools/sim-balance.mjs`: 裸装 `-10.5% ~ +11.4%`（4.5s `<=54.7%`）；成型装 `-8.9% ~ +11.2%`（4.5s `<=54.2%`，7 职 5/5 全胜）。
  - `node tools/sim-story-bosses.mjs`: 6 主线 Boss × 7 职标准/挑战全部 7/7 通过（39.96s–54.81s）。
  - `node tools/sim-marshals.mjs --seed 7 --decision-ms 144`: 标准纯攻 `13/42`、标准攻防 `38/42`（损血 `42.3%`）；挑战纯攻 `9/42`、挑战攻防 `39/42`（损血 `44.0%`）。
  - `node tools/run-watches.mjs`: **PASS**。
- **V7 累计资源与性能总账**：
  - V7 累计新增 WebP 媒体（`assets/v7/` 20 张原画/图集）：**1.84 MB**（严格低于 **4.0 MB** 硬预算上限，剩余 2.16 MB 裕量；M4 激活的 `assets/overhaul/gear-*.webp` 为盘存零增量）。
  - **十怪混战 + 气候 + 焦土机关高烬度实测帧耗**（Headless Chrome, `1280×720`, 10 敌同屏 + 翻倍爆炭桶/石障, 85 帧有效 rAF 采样）：**P50 = 16.70ms，P95 = 16.70ms**（严格满足 `<= 18.2ms` 帧耗红线）。
  - 音频混音未引入任何超标新母带资产或未受控音轨，既有 V6-M6 音频限幅与响度门禁回归全绿。

## 3. 双端实机浏览器验收证据（Headless Chrome，0 console errors）
- **桌面端 `1280×720`**：
  - [desktop-ashen-vows-panel.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M5/after/desktop-ashen-vows-panel.png)：地窟出发页内嵌「余烬誓约」抽屉单列清朗排布，10 项誓约卡片含标签、烬度、规则与「破局」提示，实时勾选即刻刷新烬度（13 → 14）。
  - [desktop-high-heat-vault.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M5/after/desktop-high-heat-vault.png)：14 烬度实进暮灯地窟——HUD 并发微徽章 `无影` + `烬度14`、10 怪混战、`焦土机关` 翻倍爆炭桶与石木障、6 枚举分岔小地图与 `P95 = 16.7ms` 稳定帧率。
  - [desktop-true-aether-arena.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M5/after/desktop-true-aether-arena.png)：无王之座高清决战场实拍「未冠真形·埃瑟（双誓回响）」首领血条、空签残碑与 `烬度13` 状态带。
- **手机竖屏 `390×844`**：
  - [portrait-ashen-vows.png](file:///Users/yang/misaya_project/Ashen_Oath_2.1_Play/design/playtest/v7/M5/after/portrait-ashen-vows.png)：余烬誓约 0–20 烬度进度条、4/8/12/16 阶梯回报、未冠真形解锁态与 10 项全宽触控卡（最小卡片高度 `99px >= 44px`，零横向溢出）。

## 4. 坦诚的证据边界
- 真·埃瑟二阶段 5 执誓者残响循环与 4/8/12/16 烬度阶梯幂等结算均已通过 `CombatSystem` + `Campaign` 实时引擎单测与高烬度实进验证；Chrome 实机截图采样了高烬度 10 怪地窟与无王之座入场帧及 85 帧 rAF 采样，长时 20 分钟连续多波无尽实战压力建议在发布前由人工在真机 MacBook / iOS Safari 上完整试玩一轮以确认主观节奏与音效体感。
