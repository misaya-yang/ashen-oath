# M12 六军主、逐夜四十八席与职业实战

基线 `7c6b054`，入口 `game-Bz8w1Mba.js` 为本次正式包。旧入口 `game-FnLFwOus.js`。结束提交由 `git log --diff-filter=A -1 --format=%H -- design/playtest/v5/M12/REPORT.md` 定位。

## 1. FR 状态

测试栏文件均在 `tests/v5/`，省略 `.test.ts`。浏览器与战斗仿真分列记录。

| FR | 状态 | 代码位置 | 测试 | 截图 | 范围 |
| --- | --- | --- | --- | --- | --- |
| 六军主专属形象与场地 | 已完成 | src/game/animation/nightRig.ts:18，frontierScenery.ts:50，Backdrop.ts:114 | night-motion | [同场对照](lords.jpg) | 六帧身体，前后景分层 |
| 独立开局、转相、反制与失败追击 | 已完成 | src/game/ai/nightMarshals.ts:20、395，src/game/vfx/MarshalArts.ts，src/game/audio/MarshalVoices.ts | night-marshals、marshal-arts | [六场转相](phase.jpg) | 含七职反打与走位解，静音检查音轨 |
| 四十二名副将 | 已完成 | src/game/ai/nightOfficers.ts:69，nightOfficerFloor.ts:12，src/game/animation/nightOfficerRig.ts:15 | night-officers、night-motion | [逐席实拍](officers.jpg) | 独立形象、开场与应对，保留七种位阶考验 |
| 双卫、拔旗与扩编 | 已完成 | src/data/nightPatrol.ts:43，roomFormations.ts:85，src/game/ai/nightSignal.ts:61 | night-patrol、room-formations | [执旗阵](patrol.jpg) | 精英主力新图，副手复用当地士兵 |
| 六条调查线与回城 | 已完成 | src/data/nightLegends.ts:14，src/ui/NightBoard.tsx:27，NightMemorial.tsx:11 | night-stories | [完整路线与回访](hunt.jpg)、[触屏](handheld.jpg) | 战册、支路、结算、证人、公会板 |
| 元素冰浪、命中结晶、地面预警 | 已完成 | src/game/vfx/elementalInk.ts:15、31，GroundEtching.ts:59 | frost-clasp、etched-lanes | [冰浪](element.jpg)、[警戒](tells.jpg) | 地窟与普通配装均试 |
| 星契法师星镜 | 已完成 | src/game/combat/StarMirror.ts:8 | star-mirror | [Y 与转阵](glass.jpg) | 7 秒、两次普攻借星，一次法术转阵 |
| 守卫盾面内侧、踏线和收步 | 已完成 | src/game/combat/collision.ts:92，CombatSystem.ts，ShieldDrive.ts:14 | guardian-coverage | [J 和 U](shield.jpg) | 伤害、外沿和后背限制保留 |
| 图标和装配顺序 | 已完成 | src/ui/quickSlots.ts，techniqueIcons.ts:81 | technique-icons | [选角、技能书与实战](icons.jpg) | 28 种开局装配，浏览器实开七职 |

### 正式构建与操作

调用 `tests/v2/combat-browser.py` 的隔离静态服务，旧构建附带原始清单。使用 Playwright 无头 WebKit，逐例新建临时上下文，特效开启，HTML 媒体静音，Web Audio 到设备入口前强制零增益。未使用个人浏览器。录制实时时单独截取设备静音前的音轨。截图只裁切、并排、缩放与压缩。连拍时使用浏览器时钟 16 毫秒步进，性能另用真实时钟。

- 从首页分别选择七个职业进入暮灯地窟，检查开局十键。用元素魔导士在地窟按 O 再反向 O。另在普通职业配装 I → O、1、2，核对冲浪尾迹、冻结、返回碎冰、技能书和落雷。旧地窟 O 是极寒冲浪步，普通 O 是连锁霆狱。火冰三拍的修改无法覆盖滑行、冻体这两条绘制路径，已拆开验证。
- 守卫沿 D 接近至脚点差约 15 像素，分别实测 D+J 四段、单独 U 和 I。改前同线约 16 像素时 U 仅有出招事件，并被敌人打中。改后同线 14.76 像素出现 guardian_crush 命中。仿真另覆盖强制收步、前后位置、敌人冲入和离开、空手、攻城、飞盾两程。
- 星契法师按 Y → J → J → U，实测 2 次 mirror-star 及 mirror-kiln。六军实际首房中另录到两次借星和双爆。真实时钟的 6.77 秒录屏含 1280×720 H.264 和双声道 AAC。提取画面复核，音频平均 −34.3 dB、峰值 −9.8 dB。WebKit 录屏场景 464 个样本，帧间隔 P50/P95 为 17/19 毫秒，逻辑更新 P95 为 2 毫秒。单机短测没有覆盖各设备长时热负载。
- 正式包在 1280×720、930×475、390×844 三种尺寸进战册，选择先锋、总旗寒骨并进图。实拍后将短横屏招式提示分列，避免台词截在底栏，收窄右上目标栏。三种战册宽度分别 1240、890、350 像素，均无横向溢出。触屏保留上下控件区。
- 通过 Campaign 生成独立的誓阶 26 挑战检查点，使用正常掉落函数建立装备池并穿戴前四件。进度准备使用章节记录、过房与交互接口。进入浏览器后仅用按键、普通 UI 和公开快照。42 名副将分别进场，逐人观察出手，核对与编号匹配的身体和实招，取样预警、打出第一招并尝试反击。每名副将的附加解法另用七职业战斗仿真。没有把看片段计作通关。
- 从城镇战册以法师打开万枝巢，完整打过 8 房。前庭、执旗阵、下路拔旗、传令间、长夜、候刑台、近卫庭观察到各房第一批为 7、8、8、6、7、8、6 只。拔旗后续房拆掉协同，尾房剩巢母。胜利后实际翻牌、回城并与璃灯交谈。另用通关记录从公会板打开寻家灯并回查原地。首轮停在拔旗后，核对发现旗帜在离开侧厅后才记录路线，按已完成交互继续出门，两轮都完整打通。新增敌人不额外产出装备、经验、货币和悬赏。
- 一度有 9 个旧用例从通过变成失败。扩编改变了救援与证词任务目标、首个教学房总人数以及无名门首次锁脚落星的走位。保留原任务、教学和首次预警的战斗配置后，全量原始状态逐条相同。未按测试环境切换行为。

### 六军主浏览器挑战

每 144 毫秒观测最近目标和公开前摇，按距离换线、靠近、施法、使用援护、招架或闪避。用时为模拟输入时长，最低生命取决策时快照。各场均已拔旗。六场均进入二阶段、打出胜利结算与首胜猎印，并回城。演武、单独首领与完整路线共用战斗。首轮刺客令巢母长时间失去目标，曾跳过仪式。现保留隐身，但军主可施放以自身为中心的仪式。持续伤害和援护不自动替代主动近击。

| 对手 | 出战者 | 用时（秒） | 初始生命 | 观测最低生命 |
| --- | --- | ---: | ---: | ---: |
| 巢母槐音 | 幽影刺客 | 11.66 | 816 | 600 |
| 仪典官弦柩 | 狂怒祭司 | 17.28 | 1087 | 468 |
| 倒悬船长泊夜 | 惩戒圣骑 | 14.40 | 997 | 653 |
| 总旗寒骨 | 元素魔导士 | 11.95 | 865 | 516 |
| 监工赤冕 | 铁壁守卫 | 16.85 | 1152 | 1152 |
| 末席空言 | 巡烬剑士 | 14.11 | 931 | 532 |

### 同档难度对照

`node tools/sim-marshals.mjs --seed 7 --decision-ms 144`。正式 CombatSystem，每军主各七职业，按推荐誓阶 12、15、18、21、24、27，初始装备、无药、无援护。表中累计掉血不扣除回血。无掉血可能包含护盾吸收。累计损血与通关率仅作两种固定策略的差异分析。


```text
Challenge | seed=7 | decision=144ms | recommended level, starter gear, no assist or flasks
Injury = cumulative HP damage / max HP, before healing. Clean = zero HP lost. Timeout = 60s.

Attack only
Army:Lv              Wins     Loss  Timeout    Clean   Injury    Parry    Evade  Mean(s)
0:12                  6/7        1        0        0    70.6%        0        0    16.60
1:15                  7/7        0        0        0    66.0%        0        0    15.35
2:18                  5/7        2        0        0    98.5%        0        0    16.48
3:21                  7/7        0        0        1    39.9%        0        0    14.95
4:24                  4/7        3        0        0    84.4%        0        0    17.69
5:27                  4/7        3        0        0    80.6%        0        0    20.39
Total               33/42        9        0        1    73.3%        0        0    16.91

Attack + timed defense
Army:Lv              Wins     Loss  Timeout    Clean   Injury    Parry    Evade  Mean(s)
0:12                  7/7        0        0        5     7.2%       14        9    16.83
1:15                  7/7        0        0        5     3.0%        5       13    14.75
2:18                  7/7        0        0        6     2.4%       14       20    16.07
3:21                  7/7        0        0        4     3.6%        8       13    14.34
4:24                  7/7        0        0        4    19.1%       13        9    17.67
5:27                  7/7        0        0        5     5.1%       27       10    18.18
Total               42/42        0        0       29     6.7%       81       74    16.31

```

## 2. 命令结果

命令 `npm run typecheck`，退出码 0。

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

```

命令 `npm test -- --reporter=dot --reporter=json --outputFile.json=$TMP/all.json`，退出码 1。

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[639/639]⎯


 Test Files  217 failed | 193 passed (410)
      Tests  737 failed | 1668 passed | 5 skipped (2410)
   Start at  11:57:32
   Duration  16.94s (tests 53%, import 40%, transform 5%, worker 1%)

    Isolate  410 workers spawned · ~85ms startup each (spawn + environment, per file)
             at least ~3.79s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to $TMP/all.json
```

命令 `npm test -- --reporter=dot tests/v3 tests/v4 tests/v5`，退出码 0。

```text
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 $REPO

················································································…

 Test Files  144 passed (144)
      Tests  1272 passed (1272)
   Start at  11:57:49
   Duration  6.44s (tests 58%, import 34%, transform 7%, worker 1%)

    Isolate  144 workers spawned · ~85ms startup each (spawn + environment, per file)
             at least ~1.28s faster with isolate: false — reuses workers across files instead of one per file

```

命令 `npm run assets:check`，退出码 0。

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 682 个实际资源，222 张图集，1661 个载入帧。
```

命令 `npm run build`，退出码 0。

```text
build/app/rootwarden-f5a5b8986d3f6e02.bin          851.02 kB
build/app/crescendo-zhtft7JW.webp                  973.71 kB
build/app/mage-73a38658b2badd7c.bin              1,121.08 kB
build/app/v3_hero_sword-b0d4a8911f8b94b9.bin     1,811.62 kB
build/app/game-C6gMcxUi.css                        301.32 kB │ gzip:  66.29 kB
build/app/warm-BGPsGNgc.js                           0.08 kB │ gzip:   0.10 kB
build/app/motion-CZSV1tWw.js                         5.18 kB │ gzip:   2.99 kB
build/app/sheetPacks-B0TGnPwy.js                    24.93 kB │ gzip:   9.32 kB
build/app/barIcons-DZiX-Od2.js                     126.37 kB │ gzip:  90.99 kB
build/app/silhouettes-BY7kRlY-.js                  229.68 kB │ gzip:  53.45 kB
build/app/impactBank-B6TCZxBI.js                   304.63 kB │ gzip: 129.65 kB
build/app/game-Bz8w1Mba.js                       1,894.06 kB │ gzip: 737.58 kB
build/app/load-CmVR_TjX.js                       1,935.59 kB │ gzip: 537.80 kB

✓ built in 324ms
```

长点号已截断并替换临时路径。全量基线 1545 通过、737 失败、5 跳过，当前 1668 通过、737 失败、5 跳过。按文件路径和完整测试名对照 JSON，原有用例状态变化 0，新增 123 例通过。v2 为 396 通过、737 失败、5 跳过。v3、v4、v5 分别通过 393、268、611 例。资源变更后运行 `node tools/check-assets.mjs --write`，新图按 `tools/bake_visibility.py` 的 24×24 透明度算法在无头 WebKit 烘焙，既有遮挡数据保留。

## 3. 旧测试变更表

| 文件 | 测试 | 改写或删除 | 旧期望与新期望 | 依据 |
| --- | --- | --- | --- | --- |
| 无 | 无 | 无 | A 类与 B 类均保留，未增加跳过 | 新增 12 份行为测试 |

## 4. 假设

沿用旧存档的远征名单和通关记录，扩编从下一次出发开始。剧情使用原有证人及首胜，不要求重打已清军主。六军主使用六种独立军令和六种转相机制，42 名副将分担七种位阶考试。新增 67 份素材由本作原创，见[登记和提示词](../../../../LICENSES/ashen-night-legions.md)与[现行设计](../../../../docs/v5/IMPLEMENTATION.md)。

## 5. 已知问题与未完成项

全量 v2 历史失败仍在。场地复用、部分追击和位阶规则仍然共享。六名军主与六名前卫各有六个身体帧，副将各四帧，快速转姿仍会看出帧间差异。短测中会出现贴身重叠和密集数字挡住局部武器的情况。守卫的护盾在赤冕一战吃下了全部生命损失。模拟中主动防御的策略仍可全胜，尚不能推定真人胜率。未进行实体手机、跨浏览器和开声听审。按用户要求清理临时录像、存档、脚本与日志，保存可复查的压缩拼图和仓内测试。

## 6. 改前改后拼图清单

以下均为浏览器内运行真实构建。旧版 FnLFwOus，最终版 Bz8w1Mba。连拍数字按 16 毫秒一步。中间版本另标。

| 拼图 | 时点与内容 |
| --- | --- |
| [军主](lords.jpg) | 六军依次每行一组。左二格旧、右二格新。各取进场后第 20、57 步 |
| [转相](phase.jpg) | 最终版每行同一名军主，转相仪式开始后第 2、6、10 次决策 |
| [副将](officers.jpg) | 最终版在首击前约 0.38 秒截取，六行按军团、七列按战册位阶 |
| [精英](patrol.jpg) | 左旧右新，六军执旗阵第 20、72 步 |
| [预警](tells.jpg) | 弦柩、寒骨与空言第 20、39 步。左两格为首轮 BkEmB0v-，右两格为最终版 |
| [元素](element.jpg) | 上旧下新。地窟 O 第 12 步、反向 O 第 16 步、演武 I 第 16 步与 O 第 24 步 |
| [星镜](glass.jpg) | 上旧下新。Y 第 46 步和普攻。旧版接一次 J 与 U，最终版接两次 J 与 U，后两格为不同接续 |
| [守卫](shield.jpg) | 上旧下新。D+J 四段及独立贴身 U 各取第 12 步 |
| [战册与结算](hunt.jpg) | 最终版的先锋、军主、拔旗、实领、战后对白与公会板独立回查 |
| [竖屏](handheld.jpg) | 最终版 390×844，选先锋、追军主、出征 |
| [图标](icons.jpg) | 最终版元素选人、进阶书、地窟与守卫快捷栏 |
