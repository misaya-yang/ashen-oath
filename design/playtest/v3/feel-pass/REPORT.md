# 暮灯地窟 · 第二轮实机手感验收

2026 年 12 月 10 日。起始和结束提交均为 `220332865f1aa8b231ddbb5d9d9c3f5e6a1d9819`，修改保留在工作区。首轮构建 `game-BM47T1Cl.js`，本轮最终构建 `game-Op9n0PWO.js`，入口 SHA-256 为 `f91322609fa4436e8a305f5002e8a1c52a63343bb788e55d888bdbb8ad61856b`。

**实测结果**　用独立的 Chrome 上下文从空白存档开始，三次完整七房远征均进入第二阶段、获 S 并通过结算读档。另一路实战推进到无尽第九波，在 11 名敌人和 1 名召唤援兵同时在场时释放觉醒。检查使用键盘、游戏界面、实际渲染帧和只读战斗记录。没有修改个人档或向游戏写入角色数值。没有真人盲测。

[七职业动作](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/movement.webp) · [满蓄与受击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/charges.webp) · [23 段普攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/chains.webp) · [40 招](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/disciplines.webp) · [觉醒对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/awakening.webp) · [血月](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/moon.jpg) · [第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/crowd.jpg) · [首领破势](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/execution.jpg) · [二阶段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/phase2.jpg) · [结算](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/result.jpg)

## 1. FR 状态

本表仅评估本轮的六类问题。对应 FR 编号用于追溯设计依据，不延伸至整份 PRD 的其他章节。

| 范围 | 状态 | 实现证据 | 检查与实机证据 | 边界 |
|---|---|---|---|---|
| 动作与比例 · FR2.1、FR2.2、FR6.2 | 已完成 | `src/game/animation/ActorView.ts:202`、`vaultArt.ts:169`、`skillVaultArt.ts:81` | [七职业移动](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/movement.webp)、[蓄力与受击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/charges.webp)、[按键及脚点记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/charge-receipts.json) | 针对录像中能复现的异常，未测全部装备与极端刷新率组合。 |
| 职业差异 · FR3.1、FR3.3 | 已完成 | `src/data/professions.ts:37`、`src/game/combat/ProfessionCombat.ts:90`、`skillVaultArt.ts:16` | `professions.test.ts`、`feel-contacts.test.ts`、[起效帧](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/releases.json)、[飞盾](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/shield.webp) | 共用部分准备和收势动作，起效姿势、作用范围和效果按招式采样。 |
| 道具与特效 · FR1.5、FR3.1 | 已完成 | `src/game/vfx/CombatEffects.ts:198`、`ImpactVfxPool.ts:875`、`PaintedEffects.ts:58`、`src/game/scenes/Scenes.ts:135` | [门、箱、祭坛、冰与雷](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/props.webp)、[火球与地裂](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/cast.webp)、[血月起手](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/moon-ready.jpg) | 保留有战术含义的有效范围、仪式边界和可选辅助轮廓。 |
| 弹反、闪避和处决 · FR1.1、FR5.4、FR5.5 | 已完成 | `src/game/combat/execution.ts:4`、`CombatSystem.ts:1127`、`src/game/vfx/enemyTellPresentation.ts:24`、`src/ui/HUD.tsx:60` | `defense-readability.test.ts`、[赫尔前后对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/defense.webp)、[战斗记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/defense.json) | 红闪表示不可招架，默认没有近身攻击地面红圈。 |
| 怪物分工与首领恢复 · FR5.1、FR5.4、FR5.7 | 已完成 | `src/data/vaultEnemies.ts:9`、`src/game/combat/Foes.ts:114、184、577`、`src/game/ai/EnemyDirector.ts:246` | `vault-enemy-pressure.test.ts`、[招魂师](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/summoner.jpg)、[爆瓮](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/detonation.jpg)、下表三局 | 覆盖指定中断、转阶段与追击路径，有限回放无法证明所有状态组合都能恢复。 |
| 帧时与回收 · FR7.2、FR7.3 | 部分完成 | `ActorView.ts:67`、`Scenes.ts:248`、`src/game/animation/occlusion.ts:14`、`CombatEffects.ts:141` | [绘制批次](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/batches.json)、[12 敌觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/simultaneous.json)、[驻留和帧时](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/performance.json) | 本机目标场景通过，长期运行和其他设备仍需独立验证。 |

### 动作和职业

- 首轮五套职业都把多个出招映射到同一张起效图，跳跃和闪避还在使用跑步图。现在四帧跑步按实际位移推进，承重期做有限的脚点补偿。转身和停步时平滑归零。五职业的动作图逐帧登记脚点、身体显示高度、手和释放点。抬手、举盾和俯身时，让身体保留自然的高度差。原剑士和星契法师保留已有动画。
- 从实际按键读取每一段普攻和每个技能的生效时刻。五职业的 6、5、4、4、4 段普攻均有不同落点姿势。每职业 7 招加 1 个觉醒都能通过手搓触发，合计 40 个起效帧。职业图集按需加载，切换同一基础类别内的职业也会重新选择驻留页。
- 圣骑的挑空、突进、交叉裁线和落地分开处理。刺客穿背后最多潜行 2.55 秒，首击消耗伏击加成，受击破隐。遗影持续追击，玩家撤开时仍能配合输出。守卫投盾期间的移动、防御和普攻走徒手轨道，接回后才恢复持盾动作。祭司支付 14% 最大生命进入狂化，期间承伤增加 32%。元素魔导士直立施法，从真实发射点压低弹道，左右朝向均能命中近处矮小目标。
- 觉醒的五个落点按第 30、41、52、63、72 个固定时钟刻度驱动，终击实中保留 7 帧反馈，挥空不再无条件停顿或震屏。升起的门墙、圣光、羽刃、地裂、元素涡旋各自使用专门绘画。为避免挡住反击时机，职业大特效绘制在角色身后。血月状态和快捷栏使用月蚀图，倒计时位于首领血条和提示条之间。架势条去掉了 90 ms 的宽度过渡。
- 初测发现手掌火球下方还会冒出橙圈，砸地会生成悬空紫球。改成真实弹体和贴地扬尘。受击时的方形火星改为沿速度方向拉长的火花，地面双圆冲击改为共用烟尘贴图。移除预警时一度误删了已生效冲击波的真实半带边界。补回浅色内外沿和末拍采样后，七项新增回归消失。

### 攻防和首领实战

普通招架窗口 0.24 秒，守卫持盾 0.26 秒、离盾 0.095 秒，成功后 0.58 秒可反击。普通怪破势不再给处决。玩家须落地，精英或首领的架势必须清零、实际跪地窗口尚余 0.22 秒以上且在近身范围内。HUD 和输入逻辑复用同一判定。赫尔回放在 2.95 秒招架、4.28 秒破势、4.52 秒处决命中 254，9.88 秒出现危招提示，10.03 秒得到闪避回执。

首领出招和破势此前共用同一姿势。现有三张进攻和三张跪地格。破势、转阶段会清理失效的攻击与援兵，选招失败时追近，连续节点设置上限。敌人增加了正面格挡与背侧绕行的差别、猎犬直线冲锋落空后的 1.13 秒收招、弩手换线、限量援兵与可躲避的自爆。旧远征保留原编排，新开远征才启用补充兵种。

| 地窟回执 | 房间 | 评级 | 模拟时长（秒） | 最高连击 | 遗物 | 处决命中 |
|---|---|---|---|---|---|---|
| [锁墓堡主 · 沃铎](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/dungeon-0.json) | 7 / 7 | S | 60.68 | 54 | 7 | 2 |
| [丧诗领唱 · 烬伊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/dungeon-1.json) | 7 / 7 | S | 68.88 | 44 | 6 | 0 |
| [负棺巨兽 · 钉脊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/dungeon-2.json) | 7 / 7 | S | 64.90 | 38 | 5 | 0 |

三局均为元素魔导士、探索难度。使用游戏内撤离再战轮换首领，分别从空档开始，没有注入存档。各局均检查招魂师和爆瓮的起手纹理、召唤和自爆事件、首领转阶段、死亡和结算重载。各局页面错误、控制台警告和请求失败均为零。为对齐招式，这组三局采用虚拟时钟，不参与帧率统计。

### 性能

Chrome 158.0.8127.108，Phaser 4.2.1，ANGLE Metal / Apple M4，1280 × 720。下面记录浏览器真实 requestAnimationFrame 间隔。各行相互包含，不能按总帧数相加。多轮数据报告最低一轮的平均 FPS 和最差一轮的 p99。截屏与主动回收均在计时窗口之外进行。

| 负载 | 帧间隔数 | 最低轮均 FPS | p99 毫秒 | 峰值毫秒 | 超过 20 毫秒 |
|---|---:|---:|---:|---:|---:|
| 无敌人场景行走 | 264 | 60.00 | 16.8 | 16.8 | 0 |
| 无尽清房后往返 | 236 | 60.00 | 16.8 | 16.8 | 0 |
| 无尽首波 8 轮混战 | 2984 | 60.00 | 16.8 | 16.8 | 0 |
| 其中守卫觉醒 | 768 | 60.00 | 16.8 | 16.8 | 0 |
| 其中同拍至少 3 敌死亡前后 | 199 | 60.00 | 16.8 | 16.8 | 0 |
| 无尽第九波整段 | 295 | 60.00 | 16.8 | 16.8 | 0 |
| 其中 12 敌与觉醒重叠 | 41 | 60.00 | 16.8 | 16.8 | 0 |
| 四次血月终结技 | 373 | 60.00 | 16.8 | 16.8 | 0 |

- [首次无尽第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/before-crowd.json) 出现 12 敌同屏 57.56 FPS，118 个帧间隔中 5 个超过 20 毫秒。额外五轮诊断发现图形与精灵交替提交，纹理读回计数为零。将逐角色独立椭圆和矩形改成一次生成的柔边脚影与可合批血条。五轮 [WebGL 采样](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/batches.json) 的绘制调用中位数从 33 降到 8，最高从 39 降到 13。改后 808 个十二敌帧间隔均在 16.8 毫秒内。各次进场由实际战斗取得，敌人动作、命中数量和可用技能会变化，数据不代表严格相同的输入轨迹。
- [常规复测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/crowd.json) 与 [十二敌觉醒复测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/simultaneous.json) 使用实际打到第九波的进度。在第八波清场后等技能自然冷却，进入新浏览器上下文，读取同一次游戏的未修改内存档。新页面没有安装虚拟时钟。11 名原生敌人与一名召唤援兵全部有可见精灵，横坐标范围 520–1133。觉醒和十二敌同时存在 41 帧，单次模拟更新最多击杀 5 只。详见 [对应帧](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/simultaneous-frames.json) 与 [实机画面](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/simultaneous.jpg)。
- 首波测量中，空房与混战期间均未发现重复创建 Canvas 渐变、非零阴影模糊写入或纹理读回。角色插值与集合原地复用，遮挡视图按帧缓存。Phaser 的 maxParticles 统计空闲粒子和活跃粒子，达到总量上限后可能阻止复用。现预留 80 个粒子并限制同时活跃数量。
- 星契法师以实际连击触发血月后点按技能栏，四次均触发全场终结。另做 24 次元素魔导士觉醒和场景重进，重进时纹理数固定为 146，场景子对象 144，事件类型 10，无残留弹体或区域。浏览器监听器在 535–535 之间。主动回收后的 JS 堆从 11.86 MB 到 14.87 MB，战斗记录从 0 条增长到 512 条上限。此结果无法排除长时间缓慢增长。

## 2. 命令结果

### npm run typecheck · 退出码 0

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test · 退出码 1

```text
       |                                        ^
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[652/652]⎯


 Test Files  219 failed | 69 passed (288)
      Tests  750 failed | 526 passed | 5 skipped (1281)
   Start at  11:38:19
   Duration  9.67s (tests 53%, import 39%, transform 6%, worker 2%)

     Import  474 modules were evaluated 1605 times · 20.77s total, 39% of tracked time
             ~637ms faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

### npm test -- tests/v3 · 退出码 0

```text

> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  22 passed (22)
      Tests  143 passed (143)
   Start at  11:38:29
   Duration  794ms (tests 44%, import 33%, transform 21%, worker 2%)
```

### npm run assets:check · 退出码 0

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 367 个实际资源，153 张图集，1322 个载入帧。
```

### npm run build · 退出码 0

```text
✓ 202 modules transformed.
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/game-B9nSU2Ru.css             67.19 kB │ gzip:  16.35 kB
build/app/motion-CjPaXQ8c.js             5.17 kB │ gzip:   2.98 kB
build/app/game-Op9n0PWO.js           1,006.28 kB │ gzip: 320.09 kB
build/app/load-CUCFH0_F.js           1,739.06 kB │ gzip: 460.59 kB

✓ built in 196ms
```

使用 `node tools/check-assets.mjs --write` 更新清单，随后执行 `tools/bake_visibility.py` 并加 `--verify` 复核。21 份旧遮挡表不变，140 个绘画资源条目覆盖 701 帧。生产 JS 未检出 `installHitFeelPanel`、`目标抖动（px）` 或 `镜头推（px）`。最终入口使用 [localhost:8080](http://localhost:8080/)。

首轮 493 通过、750 失败、5 跳过。本轮 526 通过、750 失败、5 跳过。按文件、测试全名和重名序号比对，原有 1,248 项结果变化为零。新增的 33 项均通过。[逐项差异](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/test-delta.json) 列出了新增项和状态差异。全量套件仍失败。

## 3. 旧测试变更表

| 文件 | 测试 | 处理方式 | 旧期望与新期望 | 依据 |
|---|---|---|---|---|
| `tests/v3/professions.test.ts` | switches profession across base classes without stale casts and restores the former profession bar | 调整两次投盾的采样点，增加发射前断言 | 原为 tap 后 8 帧已发射。独立起手时长改为 0.16 秒，现精确断言 tap 后第 8 帧仍未离手、下一帧已发射，保留原有切换清理、恢复和次数断言。 | FR2.1、FR3.1 |
| 同文件 | session 和新增的 13 个职业用例 | 增补可选敌人种类 | 旧用例继续默认灰骨，新用例能对矮小目标分别向左右发射。 | FR3.1 |
| `tests/v3/vault-browser.py` | run | 增加首领轮换、分工压测和贴图核验选项 | 保留全部原断言，还需看见召唤、自爆和两种起手图。 | FR5.4、FR5.5、FR7.2 |

本轮没有改动旧的存档、任务、经济、资源清单、焦点测试或 `tests/v2/combat-browser.py`。没有删除或跳过测试。

## 4. 假设和调校

以首轮已交付状态为基线。保留主项目的 Phaser、TypeScript、React、Vite、固定步进、默认地址和 `ashen_oath_v2` 存档键。使用项目 Python Playwright 和本机 Chrome，不增加游戏运行时依赖。手感验收由浏览器按键、逐帧图和事件交叉验证。

| 内容 | 路径与建议关注项 |
|---|---|
| 总表 | `src/data/balance.ts` 汇合职业、战斗、敌人、地窟和装备数值。 |
| 容错与攻击节奏 | `src/data/combatBalance.ts` 的 defense、awakening，`src/game/feel/hitFeel.ts` 的 stopFrames、cameraPx、slowMs。 |
| 五职业风险和出招 | `src/data/professions.ts` 的 skillTimings、shadow、fury、guardian、awakening。 |
| 敌人追击和收势 | `src/data/vaultEnemies.ts` 的 tactics、missRecovery、liveness、summoned。 |
| 体型与步幅 | `src/game/animation/discipline-frames.json`、`vaultArt.ts` 的 cyclePx、`skillVaultArt.ts` 的 scores。 |

本轮新增 21 张 WebP，共 4,069,886 字节，原 346 个清单资源摘要不变。[逐文件尺寸、帧数与摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/assets.json) 覆盖五张职业图集、移动、无盾、首领、两名新敌人、投射物、施法、觉醒和八张道具。参见 [美术总表](../../../ART_AND_AUDIO.md)、[招式和首领](../../../../LICENSES/vault-discipline-art.md)、[移动与敌人](../../../../LICENSES/vault-motion-and-enemies.md)、[徒手](../../../../LICENSES/vault-guardian-empty.md)、[道具和弹体](../../../../LICENSES/vault-props-and-projectiles.md)。

## 5. 已知问题与未完成项

- 原有 750 个失败尚未解决，包括旧战斗、按键和旅程用例。没有通过改期望让整套测试转绿。
- 单机、短窗口采样无法承诺所有设备始终 60 FPS、长期零泄漏或任意输入下永不卡死。分层动作沿用格动画，仍有可见的关键姿势切换。
- 目前记录覆盖键盘、桌面 Chrome 和演武场技能栏点击。触摸端长时间操作、不同显示刷新率、低端集显和玩家主观判断仍未覆盖。

## 6. 改前改后拼图清单

| 画面 | 构建与方法 |
|---|---|
| [剑士觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/swordsman.jpg)、[法师觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/mage.jpg)、[采样时间与事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/awakening-frames.json) | BM47T1Cl → Op9n0PWO。`tests/v2/combat-browser.py --awakening-frames`，每组上半改前、下半改后，各 16 帧。 |
| [七职业满蓄与受击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/charges.webp)、[按键回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/charge-receipts.json) | BM47T1Cl → Op9n0PWO。`tests/v3/charge-recoil-browser.py`，同一像素比例，真正扣血后采集受击姿势。 |
| [职业技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/disciplines.webp)、[普攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/chains.webp)、[觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/awakening.webp) | BM47T1Cl → Op9n0PWO。`tests/v3/profession-motion-browser.py`，实按 WW、DD、SD、SS、AA、DS、AW、WS 再接 J。 |
| [跑动、跳跃、落地、闪避和格挡](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/movement.webp)、[投盾后跑动及拳击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/shield.webp)、[脱手回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/shield.json) | BM47T1Cl → Bh2yXGXX，投盾为后者单独时序。 |
| [弹反、崩解、处决和闪避](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/defense.webp)、[赫尔实机事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/defense.json) | BM47T1Cl → Bh2yXGXX。 |
| [场景和冰雷](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/props.webp)、[火球与砸地](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/cast.webp) | 道具 BM47T1Cl → CjuNIywo，起手修复 BO5XRfqy → CjuNIywo。 |
| [血月就绪](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/moon-ready.jpg)、[全场绝斩](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/moon.jpg)、[回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/moon-capture.json) | Op9n0PWO，`tests/v3/blood-moon-browser.py --record`，录像取帧不计入性能统计。 |
| [优化前第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/before-crowd.jpg)、[合批后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/crowd.jpg)、[十二敌同屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/feel-pass/pack.jpg) | BsYj2EmU → Op9n0PWO，`tests/v3/endless-crowd-browser.py`。场景、技能冷却和攻击时机随实战变化。 |

回放原始材料在本地 `work/feel-pass/`，包括 `before/`、`final/after/`、`final/verified-moves/`、`final/record/frames/` 和 `final/ultimate-crowd/`。报告目录只保留精简回执与低于 2 MB 的截图和拼图。
