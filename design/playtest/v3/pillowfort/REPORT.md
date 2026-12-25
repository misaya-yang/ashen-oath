# 暮灯地窟 · Pillowfort 迁移验收

起始提交 `220332865f1aa8b231ddbb5d9d9c3f5e6a1d9819`。结束时仍为同一提交，工作区未提交。改前构建 `game-xLy5WgNv.js`，最终构建 `game-BM47T1Cl.js`，最终入口 SHA-256 为 `13f8b3b343493b4dbf6d4dfe0ebe0a708542f32044887e6dd3a69f2b883fd1cd`。改前快照包含任务开始时已有的本地改动。日期为 2026-12-10。

**主要结果**　元素魔导士从空白档出发，两次打通七间房，均获 S，最高 36 连击、7 件遗物，从 1 级升至 4 级。第二次在两个阶段分别触发处决，最后一次处决击杀锁墓堡主。两个结算重新加载后都与原记录一致。测试使用独立的 Chromium 上下文，未读取或替换玩家个人资料中的存档。

[标题](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/title.jpg) · [选角](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/selection.jpg) · [地窟战斗](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/dungeon.jpg) · [双词缀精英](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/elite.jpg) · [首领二阶段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/boss.jpg) · [破势](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/execution.jpg) · [结算](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/result.jpg) · [职业招式](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/book.jpg) · [行囊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/inventory.jpg) · [强化](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/loadout.jpg) · [无尽](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/endless.jpg) · [每日](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/daily-mobile.jpg) · [横屏触控](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/touch.jpg)

## 1. FR 状态

| 交付项 | 状态 | 生产代码与依据 | 行为证据 | 实拍与限制 |
|---|---|---|---|---|
| A · 缓冲、取消与分级反馈，FR1 / FR2 / FR4 | 已完成本轮接入 | `src/game/combat/CombatSystem.ts:17,252,1175,1324`，`src/game/combat/motions.ts:70`，`src/game/feel/hitFeel.ts:25`，`src/game/audio/Soundscape.ts` | `m1-hit-feel.test.ts`、`m2-controls.test.ts`、`room-clear-feedback.test.ts` 实际最后一击、待增援反例和更强终结反馈 | [普攻与觉醒现场](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/blood-moon.webp)。沿用接手时的分级时长，未回退到 PRD 最初版本的帧数。 |
| A · SSS 血月，FR3 扩展 | 已完成 | `src/game/combat/CombatSystem.ts:91–135`，`src/ui/BloodMoon.tsx`，`src/game/vfx/PaintedEffects.ts:23` | `blood-moon.test.ts` 第 35 击、零蓝空槽绝斩、手搓优先；[记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/performance.json) | [35 连击与七道绝斩](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/blood-moon.webp)。支持觉醒键、点击与上→下→轻击。 |
| B · 五职业、35 主动与 5 觉醒，FR3 / FR4 | 已完成 | `src/data/professions.ts:65,152`，`src/game/combat/bindings.ts:176`，`src/game/combat/ProfessionCombat.ts:9,34,80`，`src/domain/professionBars.ts`，`src/save/migrate.ts:85` | `professions.test.ts` 的 40 招键盘输入、双程飞盾、隐身、元素反应、实际伤害；`profession-save.test.ts` 的跨职业换槽、保存、异常布局 | [招式与指令](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/book.jpg) · [飞盾](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/flying-shield.jpg)。每职业有独立地面普攻链，沿用两种基础职业的空中与蓄力规则。 |
| C · 5 类小怪、双词缀与 3 位首领，FR5 | 已完成 | `src/data/vaultEnemies.ts:8,27,51,80,156`，`src/game/combat/Foes.ts`，`src/game/ai/BossMoveGraph.ts` | `vault-delves.test.ts` 三位首领换相、破势处决、仇恨、喝药反制；[两次处决记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/execution.json) | [锁墓堡主换相](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/boss.jpg) · [跪地](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/execution.jpg)。其余两位在输入帧模拟中验证。 |
| C · 七房、每日、无尽 | 已完成 | `src/data/delves.ts:32,81,160`，`src/domain/Campaign.ts:266,300,352,472`，`src/ui/DelveMap.tsx:11` | [七房记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/dungeon.json)、[再次通关](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/execution.json)、[无尽与每日读档](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/interface.json) | [无尽入口](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/endless.jpg) · [每日入口](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/daily-mobile.jpg)。每日为本地日期与本机成绩。 |
| E · 遗物与强化 | 已完成 | `src/data/gearConfig.ts:56,69,83,89`，`src/domain/gear.ts:90,152,203`，`src/ui/Gear.tsx:85` | `reliquary.test.ts` 的真实 J1 伤害、满包、+10 成败、重载去重；[两种视口的 UI 记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/gear.json) | [强化成功](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/loadout.jpg)。实玩到 +1，+10 由行为测试覆盖。四套使用属性加成，未复制附录的施法与闪避触发器。 |
| D · 角色、场景、UI 与特效，FR3 / FR6 | 已完成本轮素材 | `src/ui/Title.tsx:10`、`ProfessionSelect.tsx:20`、`HUD.tsx:14`、`CombatHotbar.tsx:46`、`vault.css`，`src/game/animation/vaultArt.ts:93`、`ActorView.ts:160`、`Backdrop.ts:65` | [76 个文件和 SHA-256](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/assets.json)，[来源与提示词索引](../../../ART_AND_AUDIO.md) | [七职业选择](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/selection.jpg) · [地窟](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/dungeon.jpg)。未逐招绘制完整独立动画，旧故事城镇和原敌人保留原图。 |
| 工程 · 60 FPS 与内存 | 部分完成 | `tools/bake_visibility.py`，`tools/check-assets.mjs`，`src/game/animation/occlusion.ts:14`，`src/game/vfx/PaintedEffects.ts:28` | [预烘前后与血月实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/performance.json)，`m9-performance.test.ts` | 当前设备短测达标。未证明长时间、所有显卡、最高波次数下均无泄漏或丢帧。 |

### 游戏内路径与证据条件

测试用 Chrome 158.0.8127.108，Phaser 4.2.1 WebGL，ANGLE Metal Apple M4，生产入口 [localhost:8080](http://localhost:8080/)。当前会话没有 Browser 插件技能，使用项目已有 Python Playwright 工作流。桌面 1280 × 720，横屏触控模拟 844 × 390。

- 七房以探索难度从标题新建角色，按 Tab 进入「地窟 · 无尽 · 每日」，清理四个战斗房的两波敌人，开启第 3 房的烛匣、点燃第 5 房祭坛，打完第 7 房。第 1 局模拟时间 51.28 秒，终结事件为 `mage_riposte`。第 2 局 49.68 秒，两次 `boss_execute`。两局均获 649 经验、556 烬魂。浏览器脚本只发界面操作和按键，使用虚拟时钟确保可复现。这里的模拟时间不用于计算 FPS。
- 无尽与每日从新建守卫起步，使用 N 将轮壁飞盾换至 U，实际释放、保存回标题、继续、撤离、再战和回城。UI 可见，未出现框架错误页。遗物检查使用此前真实七房获得的独立测试档，验证筛选、2/4 件预览、装备、强化、关闭后焦点恢复。最终串行执行未见页面错误、警告或失败响应。
- 四轮无尽首波使用真实墙钟，从 5 名敌人同屏开始，按键触发守卫多段攻击与觉醒。预烘前共 1,468 个帧间隔，其中 3 个超过 20 ms，最大 33.3 ms。另一次带调用栈诊断记录到初次遮挡时的 36 ms `getImageData`。将新图集的 44 个姿势加入原 24 × 24 alpha 遮挡表后，旧遮挡数据逐项不变。四轮共 1,465 个帧间隔，每轮 60.00 FPS，p99 16.8 ms，最大 16.8 ms。复跑调用栈诊断无超时读取。
- 普通法师由键盘输入打出 35 连击后按空格一次，复位后另做四轮技能栏点击。五段终结技共 470 个帧间隔，p99 最多 16.8 ms，无超过 20 ms 的帧。四轮开始时场景均为 115 个子对象和 10 个场景监听器。主动回收后的 JS 堆从约 14.15 MB 升至 15.05 MB，浏览器监听器在 481–483 间，未达到证明长期无泄漏的证据强度。
- [可复现实玩脚本](../../../../tests/v3/vault-browser.py) 支持 `--require-vault-art --expected-build BM47T1Cl`。另见 [无尽帧时间](../../../../tests/v3/vault-performance-browser.py) 和 [血月帧时间](../../../../tests/v3/blood-moon-browser.py)。脚本需要外部 Python Playwright、Chrome，未新增游戏运行时依赖。

## 2. 命令结果

### npm run typecheck · 退出码 0

```text
> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test · 退出码 1

```text
     49|  expect(skillLaneHint(dash,'C',false)).toMatchObject({axis:'depth',mar…
       |                                        ^
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[653/653]⎯


 Test Files  219 failed | 66 passed (285)
      Tests  750 failed | 493 passed | 5 skipped (1248)
   Start at  10:47:54
   Duration  9.66s (tests 53%, import 40%, transform 5%, worker 2%)

    Isolate  285 workers spawned · ~100ms startup each (spawn + environment, per file)
             at least ~3.07s faster with isolate: false — reuses workers across files instead of one per file
```

### npm test -- tests/v3 · 退出码 0

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  19 passed (19)
      Tests  110 passed (110)
   Start at  10:48:15
   Duration  697ms (tests 47%, import 31%, transform 21%, worker 2%)
```

### npm run assets:check · 退出码 0

```text
> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 346 个实际资源，140 张图集，1167 个载入帧。
```

### npm run build · 退出码 0

```text
transforming...
✓ 197 modules transformed.
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/game-CGVSOhTb.css             66.47 kB │ gzip:  16.15 kB
build/app/motion-uZlZEQRN.js             5.17 kB │ gzip:   2.99 kB
build/app/game-BM47T1Cl.js             965.64 kB │ gzip: 305.02 kB
build/app/load-DeUbEBfe.js           1,731.67 kB │ gzip: 457.85 kB

✓ built in 207ms
```

### 资源和旧测试核对

`node tools/check-assets.mjs --write` 后重新烘焙并以 `tools/bake_visibility.py --verify` 复核。21 个旧遮挡表保留，130 个校验项覆盖 563 帧。原始 270 个资源的 SHA-256 全部保留，新增 76 个 WebP，共 3,723,038 字节。[逐文件清单](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/assets.json) 和 [Image Gen 提示词](../../../../LICENSES/vault-interface.md) 可供审核。

全量测试仍失败。原始工作区 456 通过、750 失败、5 跳过，最终 493 通过、750 失败、5 跳过。按文件、测试全名、重复项序号比对全部 1,211 个旧用例，状态变化 0，新增 37 个全部通过。对原有 `*.test.ts` 逐文件比对，内容无变更。失败包含旧战斗、表现和旅程测试，不能据此认定所有旧功能通过。可查 [逐项差异](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/test-delta.json)。未新增跳过项、放宽断言或改动旧夹具。

## 3. 旧测试变更表

| 文件 | 测试名 | 处理方式 | 旧期望与新期望 | 依据 |
|---|---|---|---|---|
| `tests/v2/combat-browser.py:236` | `awakening_frames` | 增补独立的 `--awakening-frames` 录制入口 | 保留原六键流程与所有断言。新增 4+1 的第 5 格、七段事件、实际掉血、错误与构建哈希检查。 | FR3、FR4.4、PRD 第 11 节 |

## 4. 假设和可调项

参考目录是本次工作区中的 `Downloads/shadow-blade-arena-4ce8c9e8-73ae-406b-8988-9d06870f73e0 2/`。根目录没有 `appendix-pillowfort/`。依据该目录的 DEV_GUIDE 和各源文件适配既有模拟、事件队列、Phaser 表现、Campaign 和 React。保留 `ashen_oath_v2`、两套基础技能书和 4+1 快捷栏，五职业均可手搓全部八招。新装备独立于原温锻，三种地窟产出遗物，主线任务经济不另发遗物。

无需改配置即可游玩。数值总入口为 [balance.ts](../../../../src/data/balance.ts)，各项引用实际运行表。

| 调整方向 | 文件与参数 | 当前取值 |
|---|---|---|
| 连击与绝斩 | `src/data/combatBalance.ts` 的 `bloodMoon` | 35 连、持续 10 秒、结束后冷却 18 秒、增伤 35%，绝斩按攻击力缩放 |
| 手搓与职业 | `src/data/professions.ts` 的 `PROFESSION_RULES`、`PROFESSIONS` | 点按上限 155 ms、方向窗口 440 ms、伤害 ×1.10 |
| 怪物与首领 | `src/data/vaultEnemies.ts` 的 `VAULT_PRESETS`、`VAULT_AFFIX_PAIRS`、`VAULT_BOSS_TIMING` | 5 类、4 种词缀、5 组双词缀配对、3 名首领半血换相 |
| 无尽与每日 | `src/data/delves.ts` 的 `DELVE_BALANCE`、`DAILY_DELVE_AFFIXES` | 每波生命 +16%、伤害 +9%，每 3 波精英，每 5 波首领，最多 11 敌 |
| 遗物经济 | `src/data/gearConfig.ts` 的 `GEAR_DROP_SOURCES`、`GEAR_SETS`、`GEAR_ENHANCEMENT` | 普通掉率 22%，精英与首领必掉。+1 成功率 100%，+10 成功率 28% |
| 打击表现 | `src/game/feel/hitFeel.ts` 的 `hitFeel` 与 `hitFeelRules` | 保留工作区轻击 2、重击 4、破势 6、觉醒 7 帧。清场使用 6 帧并保留更强等级。 |

## 5. 已知问题与未完成项

- 现有全量旧测试未全绿。v3 和新增行为测试通过。旧主线各章节未逐个手动重打。
- 角色使用逐职业待机、两帧跑动、起手和出招的 5 种原画。普攻与技能复用本职业的起手和出招姿势。杂兵有 2 种姿势，首领有 3 种。旧故事场景、原有两职业的动作图集及部分旧技能视觉继续保留。
- 短测不覆盖数小时的稳定性、全部移动设备和 11 怪峰值。数值索引覆盖新系统与共用伤害、反馈参数，旧故事招式仍有原有局部常量。没有对全部旧逻辑做大范围改写。
- 两个浏览器同时冷加载时，本机现有 Python 服务曾出现连接重置，单独重跑也有一次图标请求未完成。已将启动器请求队列由默认 5 调至 64，不改监听地址。已有服务保持运行，最终游戏验收在该服务上串行通过；新队列须下次启动生效。在隔离的启动器实例中以 24 个并发客户端两次读取全部 76 项新资源，[152 次响应的内容哈希均通过](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/loader.json)。
- 人工美术审阅依据 Chrome 实拍和逐帧对照，玩家主观手感尚待体验。未推送或提交，未写入浏览器个人档案。

## 6. 改前改后拼图清单

| 拼图 | 改前 → 改后 | 采样 |
|---|---|---|
| [剑士 · 五誓俱明](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/swordsman.jpg) | `game-xLy5WgNv.js` → `game-BM47T1Cl.js` | 顶部四行是改前，底部四行是改后。空格触发，包含索引为 72–79 的连续渲染帧。 |
| [法师 · 焚星落](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/mage.jpg) | `game-xLy5WgNv.js` → `game-BM47T1Cl.js` | 同一操作、同一采样顺序，参见 [逐帧事件和 HP](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/awakening-frames.json)。 |
| [35 连击 · 普通觉醒与血月绝斩](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pillowfort/blood-moon.webp) | `game-xLy5WgNv.js` → `game-BM47T1Cl.js` | 上下两行均为真实连击输入。按 CDP 记录的施放时间取最接近的帧，时间标在图中。 |

每张拼图小于 2 MB。中间逐帧源图保存在本机 `work/pillowfort/before/`、`work/pillowfort/final/after/`、`work/pillowfort/moon/baseline-frames/` 和 `work/pillowfort/final/moon/`。未将录像、浏览器存档、构建目录或缓存纳入交付。
