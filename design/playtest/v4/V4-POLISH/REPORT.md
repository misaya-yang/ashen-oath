# V4-POLISH 实玩报告

2026-12-16 · 起始 HEAD `b7dcfe9` · 结束 HEAD `b7dcfe9`（沿用未提交的 V4-FULL 工作区） · 对照构建 `4UCdG713` · 验收构建 `game-D0vy2mfc.js`。未提交或推送。

## 1. 本轮范围与结果

| FR | 本轮状态 | 代码位置 | 验证 | 实机证据 |
| --- | --- | --- | --- | --- |
| 1.2、1.5 赫尔 | 已完成本轮目标 | src/game/vfx/CombatEffects.ts:677，src/game/vfx/ImpactVfxPool.ts | herl 压轴处决命中 264，executionFinale 为真 | [裂纹前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-herl-cracks.jpg) · [处决前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-herl-execute.jpg) |
| 2.2 进阶与二觉 | 35 招均通过命中、落地、收招后移动测试。各招完整设计表仍有差距 | src/game/combat/bindings.ts:352，src/game/combat/BodyArts.ts:450，src/game/vfx/bodyArtInk.ts:7，src/game/animation/skillVaultArt.ts | polish.test.ts 的 7 × 5 实战输入、charge、steers、chain catches | [守卫](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-1p.jpg) · [祭司](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-priest-3p.jpg) · [刺客](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-assassin-1o.jpg) · [魔导士](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-elementalist-0hold.jpg) |
| 2.3、2.6 引导 | 已完成本轮目标 | src/ui/HUD.tsx:103，src/game/combat/CombatSystem.ts:1895，src/game/scenes/Scenes.ts | first 输入 P/U/I/O，training 实测首击计时 | [拾炭小径](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-first-start.jpg) · [试招和 DPS](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-training-dps.jpg) |
| 1.6、2.4、3.4 装备和界面 | 已完成本轮检查 | src/ui/App.tsx:27，src/ui/CombatHotbar.tsx，src/ui/polish.css | town 用 12 残页合成，背包 6→7。guardian-phone 打开技能书、滑到符文、触发援护 | [工坊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-town-gear.jpg) · [图鉴](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-town-codex.jpg) · [合成后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-town-crafted.jpg) · [触屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-phone-assist.jpg) |
| 4.3、4.4 四城 | 已完成本轮目标 | src/game/audio/Soundscape.ts:828，src/game/scenes/Scenes.ts | 四个独立城市起点，接入原有音乐总线和静音控制 | [守火庭](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-town-start.jpg) · [灰港](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-greyharbor-walk.jpg) · [月港](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-moonquay-walk.jpg) · [霜哨](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-frostwatch-walk.jpg) |
| 5.3、5.4 结算 | 已完成本轮目标 | src/domain/Campaign.ts:814，src/ui/Results.tsx:89 | results 免费翻一张，切沿途调查＋挑战，再战进入 Dungeon，surveyEdition=1，difficulty=challenge | [翻牌](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-results-flip.jpg) · [选路](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-results-route.jpg) · [进入新一局](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-results-retry.jpg) |
| 6.2 深渊 | 已完成余火柱与印记检查 | src/data/delves.ts:173，src/domain/Campaign.ts:465，src/game/combat/Foes.ts | saves a half-finished pillar fight，两种击杀次序均跨存档复验 | [召唤](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-abyss-duel.jpg) · [金柱](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-abyss-beam.jpg) · [三印出征](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-town-marks.jpg) |
| 6.3 地窟 P2 | 三场已验证 | src/game/combat/EncounterField.ts:213，src/game/combat/Foes.ts:769，src/game/scenes/EncounterMarks.ts | 三个 rewards its own ritual response 用例均含原地不操作的失败对照 | [铁门合围](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-castellan-break.jpg) · [三拍丧钟](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-choirmaster-break.jpg) · [坠棺地震](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-beast-break.jpg) |
| 6.4 平衡与测试 | 部分完成 | tools/sim-balance.mjs:29 | 七职业通过本轮两道数值检查，历史 v2 仍有失败 | [平衡实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/checks/balance.txt) · [逐项比对](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/checks/v2-diff.txt) |

### 实玩中发现了什么

- 赫尔起手的亮色蛛网来自跟踪裂纹预警。将预警移到脚下层，按分叉分段收细，保留危险区和起爆亮度变化。处决已有 X 斩，额外的大月牙在起手悬空，现只保留命中点的交叉斩、震波和火星。首房字幕也移出了会随推镜裁切的底栏。
- 旧输入每帧只保留技能按下沿。现在每个槽独立跟踪按住状态，鼠标、方向键或其他技能不会替原槽保持蓄力。触屏按下捕获指针，松手解除。连突后续段可穿过冷却筛选，使用实际方向，热键栏显示剩余段数。前方直击原先把横向距离再次计入纵深，导致中距离抓空、后坐力射线打不中。修正后按横向范围、纵深和高度分别判断。
- 抓取时按两端实际显示位置绘制锁链，松手背摔转身，落地清掉残留速度。蓄力压身、聚能、推镜、满蓄闪环和提示音，盾架与反击、突进轨迹、连打接触帧、跳砸落点均由战斗动作驱动。二觉使用职业动作帧与各自位移，去掉重复出招和重复齐射事件。命中复用原有材质采样，音效去重区分不同提示。
- 初轮双煞被满级二觉一次清掉。现在按入场等级固定生命和伤害成长。普通地窟每趟至多一柱，探索/标准 15%，挑战 28%，由种子选房。清房靠近后按 E，生成「反震外壳＋回声」和「缚影锁链＋焚骸余爆」。最后一杀才发 180 烬魂和保底装备，现有稀有度抽取为 70% 史诗、30% 神话。录到 run-40 的稀有和史诗各一，未把这次金柱当作神话实拍。装备沿用现有背包、溢出和满容分解规则。
- 锁墓堡主合拢时招架，丧诗领唱击破三盏可受击的灯，负棺巨兽连续三次跳过震波。全部触发真实 ritual-break，共用 4.5 秒虚弱、资源与冷却返还。保留仪式横幅，移除重复浮条。隔离小地图与赐福栏，四个远征模式同排。
- 390×844 下原本对白压住首领提示，最终放入画布上方留白。八个主按钮从 x=12 到 x=378，各宽 44px，触屏援护实触后进入 25 秒冷却。1280×720 检查了 Q/R、U/I/O/P、G/H 以及副栏。仪式起手、处决和落地关键帧未见持续穿模、矩形贴片或漂浮。穿身突进、近身聚怪会短时交叠，重叠时保留主角轮廓。竖屏仍按原 16:9 画布居中，场景内小字比横屏小。

### 七职业平衡口径

旧脚本读源码正则并估算 DPS。现经 Vite 加载生产模块，使用 Campaign 装配、InputController 采样和 CombatSystem 每秒 60 次更新。Lv.25、默认装备、四招进阶各 1 级、J 补空档，无援护与二觉。五个种子做 20 秒高血量静止首领对照，4.5 秒按输入侧时钟计，爆发取五次最大值。另用原始 AI、血量和换相实打无王者，种子 19，允许纵深追击。没有 Lv.25 主线首领，选推荐 Lv.16 的最终主线首领 5650 HP 作参照，无法据此断言同级、满配或所有流派均衡。

| 职业 | 20s DPS | 相对均值 | 4.5s 伤害 / 参照 HP | AI 战击杀时间 |
| --- | ---: | ---: | ---: | ---: |
| 巡烬剑士 | 634.1 | −12.7% | 3052 / 54.0% | 9.92s |
| 星契法师 | 803.7 | +10.6% | 3048 / 53.9% | 10.22s |
| 惩戒圣骑 | 740.2 | +1.9% | 3036 / 53.7% | 9.45s |
| 幽影刺客 | 760.0 | +4.6% | 3040 / 53.8% | 10.63s |
| 铁壁守卫 | 631.1 | −13.1% | 3031 / 53.6% | 9.52s |
| 狂怒祭司 | 728.1 | +0.2% | 2846 / 50.4% | 9.98s |
| 元素魔导士 | 787.6 | +8.4% | 2995 / 53.0% | 9.13s |

改用战斗引擎后、数值调整前，守卫 −32.8%、祭司 +27.6%。调整了守卫与祭司的职业系数、旋锤分段占比、连击增益和部分进阶技倍率。输出见 checks/balance.txt。此次浏览器复核覆盖四个新职业，七职业横向对照在无渲染的战斗模块中进行。

## 2. 命令结果

四项指定检查全部通过。全量 npm test 退出 1，879 通过、731 失败、5 跳过。v2 基线以改动前本工作区的实际运行结果为准，旧报告记载的 722 不能代表这次起点。逐项比较两次 Vitest JSON 中的相对文件、完整测试名和状态，含重名条目在内共 1138 条，全部一致。由此确认未新增 A 类失败。已有失败没有作重新归类或豁免。见[比对摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/checks/v2-diff.txt)。

### `npm run typecheck`

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit


```

### `npm test -- --reporter=dot tests/v4 tests/v3`

```text
> vitest run --reporter=dot tests/v4 tests/v3


 RUN  v5.1.2 <项目根目录>

·····························································································································································································································································································································································································································································································

 Test Files  63 passed (63)
      Tests  477 passed (477)
   Start at  11:28:30
   Duration  3.28s (tests 43%, import 32%, transform 23%, worker 1%)

    Isolate  63 workers spawned · ~112ms startup each (spawn + environment, per file)
             at least ~670ms faster with isolate: false — reuses workers across files instead of one per file


```

### `npm run assets:check`

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。

```

### `npm run build`

```text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-LNWbDVFW.css            117.56 kB │ gzip:  27.59 kB
build/app/motion-BmmdAFAH.js             5.17 kB │ gzip:   2.99 kB
build/app/game-D0vy2mfc.js           1,317.66 kB │ gzip: 436.53 kB
build/app/load-WQZVPi0A.js           1,814.65 kB │ gzip: 491.31 kB

✓ built in 275ms

```

### `npm test`

```text
       |                                        ^
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[637/637]⎯


 Test Files  215 failed | 114 passed (329)
      Tests  731 failed | 879 passed | 5 skipped (1615)
   Start at  11:29:01
   Duration  30.19s (tests 52%, import 43%, transform 4%, worker 1%)

    Isolate  329 workers spawned · ~156ms startup each (spawn + environment, per file)
             at least ~5.55s faster with isolate: false — reuses workers across files instead of one per file


```

## 3. 旧测试与存档登记

| 文件 | 项目 | 本轮操作 | 期望或迁移 | 依据 |
| --- | --- | --- | --- | --- |
| tests/v2/ | A 类与其余历史测试 | 未改 | 逐项状态完全一致 | AGENTS.md |
| tests/v3/、原有 tests/v4/ | B 类节奏和手感 | 本轮改写 0、删除 0 | 维持本轮起点的期望 | FR1、FR2 |
| tests/v4/polish.test.ts | 35 招、方向与蓄力、背摔、3 场仪式、双煞 | 新增 42 项 | 用真实按键和固定步进验证战斗结果，奖励测试走 Campaign 和存读档 | FR2、FR6 |
| src/domain/Campaign.ts | 余火柱 | 新增房间开战标记 | 旧已领奖事件不触发战斗。新进度复用 run.events 与 slain，读档仅生成存活者 | FR6.2 |

进入本轮前已有三处未提交的测试改动，均保留原样。它们是 tests/v3/reliquary.test.ts 的背包容量和溢出预期、tests/v3/experience-flow.test.ts 的波次间隔、tests/v4/m1-combat-hud-elite.test.ts 的入场保护。原登记见 [V4-FULL](../V4-FULL/REPORT.md)。本轮未修改迁移代码、夹具或任何旧测试，未改变两把存档键。

## 4. 验收方法与边界

- 原入口 http://localhost:8080/，使用已存在的 Vite 生产预览和全新浏览器上下文，不读写玩家浏览器档。首房与结算使用旧档夹具构造入口。职业用合法技能书和 30 级装配，工坊入口预置 6 件遗物和 12 残页。余火柱从已清房存档开始，首领从 47% 血量检查点触发换相。以上准备在浏览器载入前完成。战斗中通过实际按键、触屏与 UI 操作，只读快照和事件。四城为分别载入，不代表连续通关。
- 所有录屏使用 effects 开、减闪关、减震关、静音关。Playwright 通过 CDP 录制合成画面，复用 tests/v2/combat-browser.py 的 WebAudio 旁路采集，FFmpeg 按时间戳合并 H.264 与 AAC。可看[浏览器实测记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/checks/playwright.txt)及[媒体探测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/checks/media.txt)。中间一次构建与录屏并发造成字体和图标 404，完成构建后重新检查均返回 200，重录魔导士。守卫首次 P 键落在倒地期间，改为起身后按键重录。交付的 18 段均无页面异常、控制台错误或 HTTP 失败。
- 按发布要求已移除录屏、剪辑、一次性录制脚本、临时日志和冗余截图。保留逐帧拼图和关键截图，媒体统计为清理前的实测记录。短录屏可检查时序、破招与关卡切换，无法代替长周期留存观察。当前二觉复用既有职业动作和五拍时钟，未给每招重绘独立帧组。蓄力光束为单次直接命中加短尾迹，未完整实现 PRD 中持续 0.65 秒的可控扫射。地窟三场验证的是招架、击灯和跳震路径，撞墙与受身替代路径未逐一实拍。
- 没有新增运行时依赖、游戏素材、按测试环境区分的战斗逻辑、跳过项或新存档槽。粒子与灯光使用已有贴图和运行时绘制，环境音床由 WebAudio 合成。未改两份 pelican 文件，未提交构建、缓存或浏览器存档。没有执行 Git 提交或推送。

### 复核方式

执行 `node tools/sim-balance.mjs` 复核平衡。执行 `npm test -- --reporter=dot tests/v4 tests/v3` 复核回归。双职业觉醒可通过原有 `tests/v2/combat-browser.py --awakening-frames` 重录，输出应指向仓库外临时目录。

## 5. 关键帧与前后对照

前后拼图每张按行从左到右阅读，金线以上为 4UCdG713，以下为 D0vy2mfc。每组截取视频连续 6 帧，25 fps，停顿时可能有重复帧。两次按键与敌人时序有差异，不按同一个模拟 tick 对齐。拼图取自清理前录制的对照构建与验收构建。

| 内容 | 对照拼图 | 最终实拍 |
| --- | --- | --- |
| 赫尔蓄势、地表分叉 | [裂纹](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-herl-cracks.jpg) | [近地裂纹](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-herl-crack.jpg) |
| 赫尔压轴 E | [处决](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-herl-execute.jpg) | [命中](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-herl-execute.jpg) |
| 铁壁守卫 | [盾架](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-guardian.jpg) | [蓄力](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-0hold.jpg) · [技能书](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-book.jpg) |
| 狂怒祭司 | [背摔](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-priest.jpg) | [锁链](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-priest-0i.jpg) · [技能书](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-priest-book.jpg) |
| 幽影刺客 | [连突](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-assassin.jpg) | [变向](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-assassin-1o.jpg) |
| 元素魔导士 | [蓄力光束](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/compare-elementalist.jpg) | [技能书](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-elementalist-book.jpg) |
| 触屏 | [赫尔战预警](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-herl-phone-start.jpg) | [援护冷却](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-phone-assist.jpg) · [印记](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-POLISH/D0vy2mfc-guardian-phone-runes.jpg) |

## 2026-12-18 发布补验

本次战斗、结算、七职业平衡和 B 类采集调整见[连招与再战记录](../V4-CHAIN/REPORT.md)。按要求已清理录屏、截图、逐帧图片、临时浏览器数据和测试输出，保留文字记录与正式回归测试。

Sites 第 12 版冷启动实测，序章进入第 18 至 21 秒浏览器已完成的资源请求数从 42 增到 46，但原有整场 20 秒超时会中止加载。启动和转场现按下载活动计时，连续 20 秒没有进展仍提示失败。没有改战斗参数、存档键或写入时机。

- 独立 Playwright 无头程序加载本地正式构建 `game-1BX068N6.js`。将序章两张贴图分别延后 13 和 26 秒，26.22 秒进入林径劫灯，D 前进后连按两次 U，命中两次各 33，WebGL 和音频运行正常。
- 单独卡住最后一张贴图，20.64 秒显示超时。新档未落盘，点击返回标题成功。两次均无页面异常。
- 增加两项转场回归，验证慢速载入、跨场进度、超时后迟到的场景通知和旧存档保护，未改现有 A、B 类断言。类型检查、417 项资产检查、构建和 v3/v4 共 624 项通过。v2 与开工前逐项一致，396 通过、737 失败、5 跳过。

## 2026-12-18 · 闭灯回廊与首次加载

基线 `9a81e23` 的 `game-1BX068N6.js`，新版 `game-Dva1kQob.js`。原有 20 秒无进展保护解决了下载超时误判，但剑士首次进场仍需读取约 17.67 MB 动作图。实测在地窟也会加载野外和城镇摆件，旧进度按文件数估算，下载大图时会停在同一位置。

- 全屏复用城堡与巡烬者原画。脚本启动前先显示原画与点火提示。转场在原生视口绘制，展示地点、地窟房序、二段提示和下载百分比。小文件和大图按清单字节数计权，最后 1% 留给场景就绪。保留错误重试、取消、焦点与存档保护。
- 在战斗选角时低优先级预取通用特效，浏览器启用节省流量时不预取。地窟不再请求野外装饰和城镇告示牌，有全景时不再加载未绘制的拱门和圣物台。传输副本保留全部帧和尺寸，剑士两组动作图为 3.39 MB。未更改战斗参数或存档格式。
- 独立 Playwright chrome-headless-shell，正式构建，空浏览器上下文，12 Mbps 下行、110 毫秒延迟。选定职业后等待 600 毫秒，记录点击出战到可读到战斗状态的时间。各取一趟带截图的样本，网络数据是从打开页面至进入战斗时资源计时 API 记录的总传输量，包含选角预取。实际公网耗时取决于带宽、站点节点和缓存。

| 路线 | 改前 | 改后 | 总传输量 |
| --- | ---: | ---: | ---: |
| 剑士 · 闭灯回廊 · 1280×720 | 17.66 秒 | 4.51 秒 | 31.96 → 12.47 MB |
| 守卫 · 闭灯回廊 · 390×844 | 6.71 秒 | 3.26 秒 | 15.72 → 10.42 MB |
| 剑士 · 序章 · 1280×720 | 19.98 秒 | 5.12 秒 | 35.47 → 12.88 MB |

新增加载回归脚本 `tests/v4/entry-performance-browser.py --chromium <Playwright 独立 chrome-headless-shell 路径>`，可用装有 Playwright 的 Python 运行。另一次不录屏复测上表三条路线分别为 4.51、3.00、4.86 秒，元素职业 2.46 秒。四条路线均进入可控制的战斗，观察到 75 至 90 个进度值，无倒退。限速下打开网页到主菜单另需约 4 秒。

已查看加载、进场、命中、返回标题和异常画面。七职业实战入口、触屏、慢速和旧档共十例通过。转场浏览器六例与启动失败三例通过。旧焦点检查曾发现标题拆行，修正布局后按原断言通过。无 A、B 类测试改写或删除。类型检查、523 项资源检查、构建、v3/v4 共 624 项通过。完整测试与同机原提交逐项比对，v2 为 396 通过、737 失败、5 跳过，无状态变化。按要求清理临时截图及日志，仅保留记录和可重跑脚本。

### 启动中断补验

Sites 第 14 版首次公网空缓存检查在主菜单出现前超时，未捕获直接原因。核对主程序、引擎、清单和城镇底图均为 200 且字节一致，随后三个独立空缓存上下文正常。剑士地窟、剑士序章和触屏守卫地窟从确认出战起依次为 4.44、3.83、4.49 秒。赫尔本地实战复核为 4.5 秒崩解、20 连击、处决 264 点，命中瞬间仍有白闪。

独立断流实验确认主程序缺失时原页面停在点火提示，无法操作。最终构建 `game-BYlytAF_.js` 在 HTML 中加入脚本和样式加载失败时的重试入口，脚本迟迟未启动时 12 秒后也允许手动重试，不强行刷新。使用加载回归脚本的 `--check-retry` 分别阻断主程序、引擎和样式表，竖屏点击重新读取均恢复主菜单且未建立两份存档。四次限速进场分别为 4.57、3.09、5.00、2.46 秒。启动失败和转场共九例复验通过，类型、资源、构建及全部测试复查结果与上文一致。

## 2026-12-18 · 归灯、职业手感与首领节奏

对照 `86c9700`，战斗 `a9b640c`，选人和操作 `0e324c9`，剧情 `6f07528`。验收构建 `game-DkfFdBFk.js`。沿用原有六阶段工作区，未改存档键、默认地址和运行时依赖。

### 过图时发生了什么

- 六张主线和六张支线的普通房间在清场后显示线索，留到玩家离开。救出小禾的序章档改找窗灯，取回原页会改变唱席的回应，走过断崖与铁料库也会影响下一间。门刚解锁时站在门里不会自动被送走，可交互或退一步重新走入。正常跑图没有新增停顿。
- 七房地窟用失踪的提灯人串起三次赐福。已选的火种在后续房间的回程门边亮起。第二房线索、第六房破招提示和结尾跟随实际抽到的首领。拿齐三盏与主动跳过有不同的归途文字。复用既有赐福记录，无额外奖励和强制对话。每日、无尽及连战保留原流程。
- 选人使用七张原画、职业徽记和真实开局招式。序章、守火庭、独立档和演武场分别预览。修正小屏触摸时出战按钮变窄、技能书关闭键与全屏键重叠、H 和 R 从旧配置恢复时抢占玩家键位的问题。药水与援护默认仍为 R 和 H，主动占用未改过的默认键会交换并提示。
- 觉醒按职业分配重心和移动。剑士升空回斩，圣骑突进落剑，刺客穿身折返，盾卫压进，祭司抡锤，星契法师后撤升空，元素魔导士踏空换位。二觉沿用武器家族，放大位移并收拢两侧特效。前四击仅在接触后分别停 2、2、3、4 帧，多目标不重复计，终结停 15 帧。盾冲与肩撞用实际命中的重量反馈。另有起手前踏、盾波、锁链和九名首领的起手与释放轨迹。
- 新普通地窟四间战斗房从 72 人增至 93 人，约增加 29.2%。支援队加入断绳双钩卫、碎灯弓手和葬烛司祭。新剧情战斗按原阵容约增三成，受房间人数、空间及线路限制，序章四名劫匪不变。保留旧版阵容与既有付费掉落编号，增援不增加经验、烬魂或装备掉落。普通地窟标准与挑战在六成血转阶段，第二阶段降低架势上限。旧趟和探索保留原先的阶段阈值。

### 实战记录

独立 Chromium headless shell 在 `http://localhost:8080/` 实玩。生产构建、全新浏览器上下文、正常键鼠及触摸操作。录屏与战斗关键帧开启特效。阶段检查另用导入的存档缩短赶路，未写运行中战斗对象。没有调用系统 Chrome。

| 检查 | 观察 |
| --- | --- |
| 出战和改键 | `field-manual-browser.py` 七职业预览与出战键位逐一匹配。320×568 和 568×320 的技能书可将轮壁飞盾换到第一栏，可关闭并恢复战斗。改键为 V、H 后实放一线潮，焦点能返回。两份档各自保留职业。 |
| 主线 | `chapter-handoffs-browser.py` 用已有节点存档分别走过交付、跨镇、接委托、进下一章，含两种第一章状态与两种结局。并非一个新档顺序打完全篇。七职业进场、触摸、慢加载和旧档共十例通过，首次圣骑的 Playwright 时钟暂停超时在重跑中未复现。 |
| 真实七房 | 标准、元素魔导士，桌面 47.58 秒、133 连击、承伤 8。390×844 触屏界面 49.68 秒、135 连击、承伤 31。均为结算计时，SSS。移动和战斗为键盘输入，触屏轮次用触摸选赐福和操作结算。独立档不改主档，重载可复现战绩。验证免费翻牌、静音、商人、锻造工坊、勾选再取消秘境印记、再次出发。 |
| 首领 | 两次带赐福实跑曾在 P1 击倒沃铎，余下倒地时间跨过 P2，仪式未出。修正后元素魔导士与盾卫分别在首领模拟时间 3.30 和 3.38 秒看见铁门起手，4.62 和 4.70 秒打崩，5.32 和 5.40 秒击杀。保留高手快速破招的空间。盾卫该趟无伤。三个首领的独立阶段存档另看了铁门、三灯与地震的预警及落点。 |
| 赫尔及觉醒 | `m1-encounters-browser.py --scene herl` 记录崩解、连击、终段和处决。另比较两次裂地的留在原地、走出范围和反击窗口。七职业逐帧观察，圣骑和祭司录音复听。详见 [对照记录](../../v3/return-lights/REPORT.md)。 |
| 负载与边界 | 两个七房回执里 JS 异常和失败响应均为空。桌面完整回执有 24 条资源预加载警告，涉及浏览器未复用的预加载和 Phaser 的 Blob 请求。未得到此次公网性能提升比例。叠加特效多时有瞬间闪白，抽查未发现持续遮挡，不能推断所有技能组合与屏幕均无穿模。 |

同一固定输入策略用真实 `CombatSystem` 对七职业和三名首领各测一场。用战役接口完成前六房后直接取首领配置，无赐福，优先觉醒和可用主栏，穿插普攻，不主动闪避。对照为 3.7–5.6 秒，18/21 场首领无出招。最终为 9.9–14.7 秒，21/21 场首领出招且转阶段，14 场有仪式起手，18 场有崩解。该固定步进对照与七房带赐福的回执口径不同。`node tools/sim-balance.mjs` 的 25 级独立场景七职业都胜，DPS 相对均值约 −14.1% 至 +14.8%。这些结果不能当作真人胜率。

### 回归与证据去留

类型检查、资源检查（608 项、167 张图集、1412 帧）、构建通过。v3/v4 共 82 个文件，637 项全过。完整 `npm test` 与单独展开的基线均运行。v2 按文件、用例名、状态和重复数逐条相同，396 通过、737 失败、5 跳过，未新增 A 类回归，完整套件仍有历史失败。

B 类改动仅两处。`tests/v3/surge-roster.test.ts` 更新普通、每日及无尽的新阵容期望，并对第 4 版保留旧阵容断言。`tests/v3/vault-browser.py` 更新 1、2、4、6 房两波累计人数为 10/22、10/23、12/25、10/23。保留奖励、存档与重载检查。新增 `tests/v4/awakening-contact.test.ts` 和 `tests/v4/chapter-signals.test.ts` 共 13 例，覆盖命中和挥空、位移、冲撞、转相恢复、三灯选择和按键冲突。未修改或跳过 A 类测试。

临时证据根为 `/tmp/oath-picker.l1JaDfEb`。选人 `release-startPrologue-*.jpg`，地窟 `complete/vault-*-evidence.jpg`、`complete/{flip-claimed,camp,gear,modifier}.jpg`、`full-touch/result.jpg`，赫尔 `m1/DkfFdBFk-herl-*.jpg`，转阶段 `phases/vault-*.jpg`，回执 `complete/receipt.json` 的 SHA-256 前 16 位为 `eb9ddf57d557eb89`。按后续清理要求，截图、视频、临时存档与构建副本均在验看后删除，不作为可访问附件。保留正式回归脚本及文字记录。

### 公网首房补验

第 16 版空缓存桌面会话从打开页面到出现标题为 19.9 秒，另一独立触屏会话为 4.73 秒。桌面从确认职业到首房为 3.60 秒，圣骑 O 已在 10 名首波敌人中生效，但首招截图里有多处热键图标仍在等待原图。最后一轮将 71 张已打包的招式预览接到共享图标组件，覆盖选人、战斗栏和技能书，未打包的后续技能依然取原图。

补丁构建 `game-C12d3Ywg.js`。在无头浏览器阻断 `assets/skills/**` 后实测七种独立地窟新角色。剑士、法师各 7 个已装备按钮，其余各 8 个，共 54 个都解码为 64 像素的内置图标。桌面首招已能看清整排圣骑技能，390×844 盾卫预览也正常。补丁未改战斗、房间逻辑和判定。重跑类型、清单、构建和 637 项 v3/v4 通过，完整 v2 状态与同一基线逐项一致。本次解决的是进房后部分图标延迟出现，公网冷启动仍受网络影响。

### 静止指针与焦点补验

图标断流检查后，旧脚本的键盘阶段两次等待剑士预览超时。复现时记录到打开演武场后焦点在剑士上，原地不动的鼠标却触发了新出现的圣骑头像的 pointerover。现在移动鼠标才会切换悬停预览。键盘 focus 和触屏原有选择逻辑保留。1280×720、1366×768、1440×900、1920×1080、1280×850 各重复三次，修正后 15 次焦点和预览均为剑士。

最终发布构建 `game-BOTsSf-r.js` 重跑未经修改的 `tests/v3/field-manual-browser.py`，七职业、两种小屏、改键、焦点返回、双档全部通过。阻断外部技能图后，桌面圣骑八个战斗图标和手机盾卫八个预览图标仍正常。类型检查、资源、构建、v3/v4 637 项通过，v2 与基线逐项一致。

## 2026-12-18 · 回城以后，谁还在等你

基线 `5420f94`，游戏代码截至 `a66270a`，出口复核构建 `game-CmdhQGKI.js`。另见 [里程碑报告及命令记录](../../v3/homecoming/REPORT.md)。

### 城市、角色、路线与收获

战役原有的交付、旅行、主线追踪和终章选择照常可用。清掉一个主线首领回城，主事人附近会有新的交付回应，广场出现来客和设施。可以看路签去找他，也可以直接走主线。接应成功后还要打通这趟远征。撤退或走错路不会把人计为归家。已接委托保留，漏接的可以在终章托赤穗捎信。两种结局和五份回信分别读档。

| 回城见闻 | 下一趟做什么 | 这次战斗的变化 | 回城找谁 |
| --- | --- | --- | --- |
| 守火庭空船无人 | 封蜡墓市收渡缆 | 绞盘拖拽，可中途追击 | 灰港佟叔 |
| 灰港无舌钟自鸣 | 盐闸下门去无名小码头 | 钟波震住附近守军 | 沉月竹湾 |
| 沉月空出担架位 | 埋旗雪沟解担架 | 战地救治，最多回两成生命 | 霜骸绒枝 |
| 霜骸伤兵车上有求救暗号 | 流渣槽下门去黑铁料库 | 放汽打断并掀起轻敌 | 霜骸冬钉 |
| 炉门背面有手印 | 照名门上门去空签内庭 | 取得六秒限额护幕 | 守火庭九枚 |

归来者在城内落脚，相关居民有新话题与工单，六份地方委托会在公会板旁留下物件。工单按居民和委托进度校验，不能远程、越城、重复或无材料领取。灰港实测交付一次，烬魂 4424 → 4304，炉铁 15 → 9，图鉴残页 0 → 1，刷新留存。第二单等本地支线正式交付才开放。地窟独立档实测见到岑石，从营地接下第四间敲归营钟的委托并再次出发。

批量分解显示实际可回收量，保留身上、锁定、强化、保底、刻铭与当前职业各部位推荐遗物。贵重单件须点确认分解。装备与残页一次存盘。没有改旧存档键、奖励表、神话配方成本或任务到账次数。

### 实测战斗

- 使用独立无界面 Chromium Headless Shell 访问本地正式构建，开启特效。普通战役从旧存档或战役命令生成的存档进入，按键走动、交谈、选门和战斗。七房地窟使用真实标题入口，不导入存档。对照取模拟事件时间，非录像时长。
- 标准和挑战有锁脚反震。预警之后站桩输出会受到短时减伤和抗削韧，走出、跳起或及时防反可以争回主动权。提前打崩或转阶段能消掉反震。地窟首领读仪式期间护体，破仪式保留原崩解收益。战役二相优先用已经就绪的仪式。探索保留原节奏。
- 元素魔导士同路线对锁墓堡主，基线 6.85 秒击杀。末版 2.55 秒反震落空出现追击机会，3.90 秒转相，6.88 秒铁门扣 23 血，9.98 秒击杀。整趟七房 60.90 秒，244 连击。输出受输入与择福影响，此为单局实测。
- 清房 HUD 调整前的同版战斗代码 `CTdem8hy`。元素魔导士挑战锁墓堡主 10.18 秒，铁门扣 30 血。铁壁守卫 390×844 在丧诗领唱房 8.33 秒取胜，全程未失血。惩戒圣骑对负棺巨兽 10.25 秒，三次裂地各扣 20 血。三条路线页面错误、请求失败、控制台警告均为零。单次无伤不代表所有流派或装备难度合适。
- 末版兼容旧档的赫尔实战，4.5 秒崩解窗口、21 连击、处决 264 伤害。原生键盘分两轮读双裂，站定受到 21 + 21 伤害，两次走开没有受击，获得 1.08 秒追击窗口。钟圣拍到抬手、横扫和回刃。
- 从技能书实装后取样元素魔导士、惩戒圣骑、铁壁守卫三种进阶动作，脚本分别记录 1、3、4 次接触。星契法师的蓄力光束用螺旋，元素魔导士分段脉冲用双色导轨。关闭装饰效果仍保留判定中心线。接应有绞盘、回钟、救护、蒸汽和护幕音色，反震另用两次升音。曾在封蜡墓市看见缺帧方块，修正地区行军图集独立加载后复跑了钟盾、潮灯和熔角三类敌人。
- `node tools/sim-balance.mjs` 通过。25 级七职固定轮转五种子，平均 DPS 偏差 −14.1% 至 +14.8%，4.5 秒窗口最高占基准首领血量 54.1%。独立实战模拟改用战役实际的等级差、血量、架势和反震，按受击累计而非战后缺血统计。标准埃瑟 10023 血，种子 19 七职分别用时 12.73 至 15.93 秒，实收伤害 29 至 215。没有据此宣称全装备平衡。

### 画面、性能与测试资料

- 1280×720 和 390×844 走过选人、出发、回城、行囊、工坊、图鉴合成、翻牌和秘境增幅印记。手机工坊从缩在游戏画面里改为独立触屏布局。面板宽和滚动内容宽均为 390，工坊内容分别为 366 和 366。竖屏接应对话和转场用触摸，战斗输入有键盘参与。清房连击数会让出门牌，交互键与拾取提示分行。未测试真机。
- 标题选择元素魔导士进地窟，独立桌面上下文三次，进入选择后等 740 毫秒。8 张预载特效表由 Phaser 直接接收已加载图像。资源记录 70 → 62，重复请求 8 → 0，预载告警 8 → 0。修复前进场 412、386、381 毫秒，首次复测 391、371、373 毫秒，之后 `CTdem8hy` 复测 362、352、373 毫秒。原重复项多为 HTTP 再验证，传输体积没有同等比例下降。限速 1.5 MB/s、延迟 110 毫秒下四组进场 2.98 至 4.84 秒，标题首次可按约 3.94 秒。脚本、引擎包和样式各断流一次，均能重试。
- 采集根目录为 `/tmp/oath-home.QRaN1vCv/`。剧情记录位于 `finals/*-town.jpg`、`finals/*-contact.jpg`、`finals/*-door-*.jpg`、`finals/*-used.jpg`，交工与尾声在 `ui/` 和 `uifinal/`。战斗记录有 `finalfx/CmdhQGKI-herl-execution.jpg`、`finalroot/step-opening.jpg`、`books-final/*/book.jpg`、`releaseplay/attack-gate-2.jpg`、`reel/releaseplay.webm`、`reel/bells.webm`、`reel/tomb.webm` 和 `reel/crew*.webm`。画布视频含游戏 Web Audio 音轨，另看界面全帧。按要求复核后删除测试媒体和临时文件，上述为原采集位置，不是留存链接。
- 类型检查、资源清单和正式构建通过。v3/v4 共 84 个文件、644 项通过。全套 1040 项通过、737 项失败、5 项跳过。v2 对比独立基线 396 通过、737 失败、5 跳过，逐个用例相同。新增正式用例 7 项，A 类无新增回归，B 类改写和删除均为零。

### 提交拆分

`27f415a` 进场资源与区域敌人，`122fefd` 分解保护与触屏工坊，`7838dac` 首领反制、蓄力光束与平衡校验，`2cd64eb` 回城、接应与工单，`a66270a` 清房提示避让。本次验收单独记录。

## 2026-12-18 · 暮灯地窟猎契与高阶构筑

- 5f98aed 补齐五职两次普攻命中后接技能的职业效果、动作与声音，六套四件共鸣和双二件回能。d1bd0a2 增加六层定向猎契、三类队长、余火柱加赏、三令神话保底、按深度分榜、战装谱和熔炉。独立档跨版本重复领取、已分解物品回流、继承保底及手机地图返回键遮挡一并修复。
- 采集从 CmdhQGKI 到 PdSApIKl。[逐趟结果、命令输出和完整证据索引](../../v3/hunt-orders/REPORT.md) 记录 13 次七房通关。末版用同一两令档重打挑战六层，1280×720 用时 77.25 秒，390×844 用时 71.32 秒。两趟均收到星律神话和 4 枚猎印。另有七职实际战斗校验、五职实时录音、四本进阶技能书、赫尔双裂和处决。临时目录 /tmp/ashen-loop.gNLktFZF/ 下 compare.jpg、alljobs.jpg、reel/*.webm、releasedesk 与 releasephone 截图在复核后依用户要求清理。
- 类型、清单、构建和 v3/v4 的 661 项通过。全量 1057 通过、737 失败、5 跳过。v2 前后逐用例一致，A 类无新增回归，B 类改写、删除均 0。另跑的旧 m4 赫尔脚本在两版都未收齐帧，现行 m1 和 boss-ritual 分别验证处决及裂地。未修改旧测试。
