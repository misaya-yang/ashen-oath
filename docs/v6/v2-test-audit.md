# v6 — v2 测试债逐文件审计（M1 实测基线）

**A 不是白名单，B 不是 skip 列表。** 继续默认运行全部 `tests/v2`；文件内只要兼有不可丢失的跨版本契约，按 A 处理。仅在 M8 为相同活跃不变量留下可运行的行为测试后才可归档。下表记录 M1 的 **前置干净基线**，不是修改后的通过数。

- `9c0f1c4135f229a55da642c6893dcec07fb5e3d3`（V6 开工前 HEAD；PRD 的 M12 引用为 `7c6b054`）。在干净 `git archive HEAD` 目录复用预装 node_modules，未载入六路开发中的文件。命令：`npm test -- --maxWorkers=1 --reporter=json --outputFile=actual.json`，退出 1。JS reporter 同时统计内部 describe，不要拿 `numFailedTestSuites` 当文件数。
- 默认全量 **410 文件：193 绿 / 217 红；2410 用例：1668 通过 / 737 失败 / 5 旧条件跳过**。v2 266 文件、396 通过 / 737 失败 / 5 条件跳过；v3 60 文件 / 393 通过；v4 26 / 268；v5 58 / 611。分母与 PRD 的 217 **文件**一致。
- 共 5 条条件跳过继承自 v2 的私人 earned save 捕获：`ashen-root-echo-salvage` 1、`ashen-root-trial-exit` 1、`ashen-vestry-salvage` 3（含两个重排精英参数）。公开构建不应杜撰这些旧档；跳过与失败单独报告。
- 制动线：`ashen_oath_v2` 冷读、任务/经验、撤退结算、奖励幂等、正版资源清单、暂停/焦点与输入安全必须为真实通过；不能靠排除 glob、批量改快照、skip 或降低阈值转绿。没有涉及许可/资源路径的基线红例，不代表可以免运行 `assets:check`。

## 分类、证据与验收范围

以下 v3/v4/v5 简记均指实际 `tests/<版本>/<名称>.test.ts`。PRD v3 §10、FR2.4/4.1/4.2/4.4 对应旧操作替换：J 点按／长按，Shift 闪避、K 弹反、U/I/O/P＋G 主技／觉醒；W/S 保持纵向移动；废除旧六主槽并不删除已学技能。分类 B 对比测试是**行为族入口**，不是声称每一个旧用例都已经获得相同覆盖；若具体不变量在后继套件中不存在，先补相应测试或升 A，再谈归档。

| 分类 | 文件 | 失败断言 | 依据 | 活跃比较测试 |
|---|---:|---:|---|---|
| A | 35 | 162 | 承诺跨版本的保护行为；先迁驱动再验原有不变量。 | `v2/world · v3/profession-save · v4/forge-safeguards · v6/m1-entry-lifecycle` |
| B-F | 23 | 87 | FR2.4/FR4：旧 Q/E/R/F/C/V、I 蓄力、W/S+J 及特定取消/出招序列已重设计。 | `v3/m2-controls · v3/deliberate-controls · v3/normal-input-chain` |
| B-V | 50 | 138 | M0/M1/M6 重写命中姿势、绘制层、发光与受创反馈；旧坐标/图元/帧和旧 Phaser stub 不作现设计指标。 | `v3/feel-contacts · v4/foe-impact-read · v5/discipline-poses · v5/etched-lanes` |
| B-D | 45 | 141 | M3/M4/M7 重做敌群、生成与首领考题；旧种子、固定摆位／碰撞拍点不再复现。 | `v3/m3-enemies · v3/m4-herl · v3/bell-rite · v4/boss-ritual-counter · v5/boss-pressure` |
| B-S | 19 | 49 | 声效由旧频率／次数／片段换为动作、命中与受击分层；不可把旧音色数组当金标准。 | `v3/combat-voice-receipts · v4/expedition-foley · v4/expedition-mix` |
| B-K | 40 | 145 | M2/M5及职业扩展替换旧职业按键、位移、冷却和范围，重放须以现职业的真实发招和命中核验。 | `v3/m2-controls · v3/class-follows · v3/m5-skills · v5/core-skills-distinct` |
| B-H | 5 | 15 | 旧六格和方向技提示以现 4+1 / 副栏和现场可用技能替代，仍须有可用可见入口。 | `v3/field-manual-bindings · v3/combat-hud-signals · v5/technique-icons · v6/m1-touch-controls` |

## M1 实际修复与移交

- `effect-preferences` 揭示新档 `reducedFlash` 默认值曾在 `fedfd59` 的无关功能提交里从 true 变 false；v3–v5 无相反要求。恢复新角色低闪光默认值，显式 false/true 的已存设置仍按原值读回；不能用修改旧保存夹具掩盖回归。
- `first-imprint-receipt` 恢复重刷时“首通奖励不重发”的短反馈，统一真实 K 弹反/Shift 闪避键，保留所有首通/冷读/不重复发奖断言。
- `practice-current-loadout` 保留主动技能空槽、习得阶数、返回同一 campaign、正式存档原字节以及练习场可切换/改装；换成现四主槽与独立觉醒。以上两组联跑 11/11。
- `touch-hotbar-press` 废弃直接调用过时组件函数的假探针；改以 React 真实渲染后的按钮/浏览器输入及战斗系统核查。该探针发现 WebKit 模拟鼠标 click 在 pointerup 后可能重复发招；界面不应以重复消耗换取测试成功。
- 每阶段都保留全量测试的真实退出码与变化；M1 仅包含首批入口/HUD 修复，**绝不把整个 217 红写成已解决**。M8 前以实测的单例对照补完 A 与 B。

### 受保护交叉复核（工作树核验）

- 第一轮含全部 v2-v6 的中间快照：2440 个用例，1717 通过 / 718 失败 / 5 个基线 skip；与基线同名且原来通过的断言 **0 新红、0 遗失**，未移除任何基线文件。v3-v6 全绿。具体版本及剩余失败逐条见 [m1-interim-suite.json](../../design/playtest/v6/M1/m1-interim-suite.json)，以最终 `REPORT.md` 的再次全跑为准。
- 键鼠、手柄、触控与焦点：参考 [v2-touch-audit.md](v2-touch-audit.md)。控件从真 React/输入到引擎，最终 11 个 v2 文件原红 39 项全部实修，连同 v3/v5/v6 共 [14 文件 88/88](../../design/playtest/v6/M1/input-behavior.json)；另核 `dialog-tab-recovery`、`result/worldmap-handoff-atomic`、`practice-return-focus`、`report-keeps-expedition-focus`、`deliberate-controls`、`touch-hotbar-press`、`town-quest-guidance` 共 33/33。
- `learn-keeps-slot-intent`、`ward-accessible-receipt`、`trial-imprint-readback` 三组共 14/14：保留确认聚焦、无障碍 .95s 吸收收据、负控制和无重奖，换到实际 O/P、K/Shift；对照冻结 v5 的真 60Hz 回放。见 [legacy-ui/](../../design/playtest/v6/M1/legacy-ui/)。`frost-overlap` 真正重新接 P/I/O 后 **7/7**，减速与 checkpoint 恢复的全部细尺度数值原样保留。
- 抽查发现 `combat` 和 `light-chain-practice` 是混合档：失败的旧版肌肉记忆不能成为移除同文件**绿色**药剂扣一次、杀怪奖励、演武隔离、冷读条件的借口。`frost-overlap` 有实质保护也迁 A；下表与 TSV 已同步更正。

- 选学/装备/重进：`explicit-first-learn` 9/9；`rank-loadout-continuity` 6/6；`q2-rollover-build` 3/3；`retry-prep-real-cast` 2/2；`respec-receipt` 6/6。负例包含未选/被占空槽、空槽不付资源、四主格+觉醒、副栏/三预设、重进仍是同一已结算 run。Q1 学钩/剑枪的原始 SHA 冷档在冻结 v5 和候选的两分支用相同 P 和 I 实际施法，100# 支付 15 或 18，116# 追加上挑；控制分支挡下狗扑，穿刺分支 184# 实际受到 18 伤。候选 [真 UI + 60Hz 全序列](../../design/playtest/v6/M1/legacy-ui/explicit-first-learn.json) 和 [冻结 v5 战斗回放对照](../../design/playtest/v6/M1/legacy-ui/frozen-v5-explicit-first-learn.json) 同步。
- `paid-step-tutorial/paid-ward-checkpoint/prepared-ward-crossing/q3-lastferry-receipt/repeat-quest-track` 23/23；冻结 v5 源码 20/20：[已存档 SHA / 技能、伤害、货币、旅程与冷读对照](../../design/playtest/v6/M1/legacy-ui/entry-contract-parity.json)。`first-room-threshold/ice-charge-opt-in-help/opening-use-readout/frost-overlap` 21/21；换真实键盘/触摸驱动，不改单位击杀、43px 门槛、.42/.33/1.65s 恢复数值。新档 `effect-preferences`、工作中辅助级别、`growth-guide`、`root-imprint/root-echo-salvage` 均跑回真战斗，不模拟发奖。
- 另外两个混合套件 `combat-integration-21` 与 `vestry-double-cut` 都升 A：真实命中支付、同帧多来源和 SHA 旧档不能随失效动作接口删除；[不可遗失用例逐条索引](../../design/playtest/v6/M1/protected-v2-cases.tsv)。

### M1 收口门禁（非 M8 放行）

- `typecheck`、`assets:check`（682 个资源，222 张图集、1661 帧）、`build` 均退出 0；[实际日志和逐例对比](../../design/playtest/v6/M1/gates/)。在没有排除任何文件或添加 skip 的默认 `npm test` 跑出了 **413 文件、2,452 例，1,866 通过 / 581 失败 / 5 原有条件跳过，退出 1**；原 217 红文件降至 179，737 红例降至 581。v3 393/393、v4 268/268、v5 611/611、v6 30/30。完整 JSON 已压缩留存（冻结、当前各一份），[M1 delta](../../design/playtest/v6/M1/gates/suite-delta.json) 含两份 SHA-256、所有剩余 A 断言和三条原绿改名语义映射。
- **M1 的 UI／入口／焦点旧断言 0 红；基线原绿契约 0 退化。** 1,665 项原名/文件通过，2 个开门/场景快照用例把旧 G 改为实际交互键、1 项右键 cancel 用例明确满蓄第 56 帧（三个原绿逐案对照仍绿）。有一条原已红的折枝断言从 L 改为 K，不能当成新失败，也没有宣称已解决。
- 保留的 581 红按审计：557 为 B 候选（音频 49、职业技能 145、敌阵动作 141、旧输入连段 85、旧绘制 137），未作 blanket 归档；快照中 24 条在混合 A 文件，分别是折枝目标归属 13、具体旧战斗动作 7、旧六刀训练回放 2、渡船两次完整对局终局结算 2（不属于入口/HUD；正式通关标准仍是全量 0 失败）。[逐例保护登记](protected-v2-cases.md) 标记 51 文件共 356 个不可误删/需逐条审看的既有用例。
- 全量运行后的定点复核：渡船整套已在冻结 v5 与候选两次重放 6/6；折枝的冷读/跨场不复活用例在两边各 1/1。包含最后改动的最终全量见交付报告，不从基线快照中偷偷扣数字。
- [M1 行为门禁](../../design/playtest/v6/M1/gates/m1-behavior.json) 独立运行 UI、输入、焦点、真实学习/支付/存档与相邻 v3/v5/v6 用例。实机照片和验收另见 [REPORT.md](../../design/playtest/v6/M1/REPORT.md)。

## 逐文件可追踪索引

下表含全部 217 个失败文件。每个“第一现场”来自隔离基线实际失败用例的首个测试源码栈帧，辅助区分驱动失败与真正正向／反向断言。文件均位于 `tests/v2/`，完整 737 条案例与失败位置见 [baseline-failures.tsv](../../design/playtest/v6/M1/baseline-failures.tsv)。

| # | 源文件 | 类别 | 失败数 | 第一现场（测试源码行） | A 必须保留的业务条件／B 目标 |
|---:|---|---|---:|---|---|
| 1 | `ashen-action-audio.test.ts` | B-S | 1 | L65：精准躲开真实攻击才响确认，空按、非玩家声源和静音都不响 | 按上表 S 族转录；不承担现行数值快照。 |
| 2 | `ashen-air-pursuit-release.test.ts` | B-K | 4 | L59：炭窑真E已追起，明确向反方向飞切不再被旧目标拽回箭线上，仍要舍弃空中命中 | 按上表 K 族转录；不承担现行数值快照。 |
| 3 | `ashen-bailiff-beam.test.ts` | B-D | 2 | L55：同一个真冷档、两次绕章：旧尾外仍实际挨24，用绘制凸区域区分真可躲边 | 按上表 D 族转录；不承担现行数值快照。 |
| 4 | `ashen-bell-audible.test.ts` | B-S | 1 | L94：同一前摇中多按一次火珠提早打崩架势：未敲的钟绝不预播，敲过的外钟不因稍晚打崩而消失 | 按上表 S 族转录；不承担现行数值快照。 |
| 5 | `ashen-bell-scythe-triplet.test.ts` | B-D | 2 | L72：三镰各有真接触和收镰再举；站满仍吃旧伤，早格能中且不虚画后续挥 | 按上表 D 族转录；不承担现行数值快照。 |
| 6 | `ashen-censer-pulse-audio.test.ts` | B-S | 2 | L55：墓市提灯祷告：先在司祭手里响链，真落炉才在锁点响，上一拍亮起的地印不先炸 | 按上表 S 族转录；不承担现行数值快照。 |
| 7 | `ashen-charge-readout.test.ts` | B-H | 3 | L12：剑士的合法轻枝和剑潮按实际准备进度显示，放招即撤掉 | 按上表 H 族转录；不承担现行数值快照。 |
| 8 | `ashen-charged-wave-choir.test.ts` | B-F | 4 | L45：二章无字唱席：抱锋整蓄出波的当拍，剑尖后只浅切真实刀段覆盖的香炉一次 | 按上表 F 族转录；不承担现行数值快照。 |
| 9 | `ashen-choir-board-audio.test.ts` | B-S | 1 | L72：同一锁线被真倒炉拦在前摇，只有准备声；关闭友效不影响它，静音则两种路线都保持沉默 | 按上表 S 族转录；不承担现行数值快照。 |
| 10 | `ashen-choir-lane.test.ts` | B-D | 1 | L61：同样一记冲锋：正常站在红线内仍中原伤，迈过端头再回身可兑现落空 | 按上表 D 族转录；不承担现行数值快照。 |
| 11 | `ashen-cinder-airborne-body.test.ts` | B-V | 2 | L47：新档拾炭小径同跳同脚：空中出火铳收膝、实掌放弹、接回脚，普通点星及冰针仍自己的动作 | 按上表 V 族转录；不承担现行数值快照。 |
| 12 | `ashen-cinder-body-commit.test.ts` | B-V | 2 | L28：独立余烬斩真第一房：肩后横蓄、原刃实中、刀下前膝承重并收肘；空镇不假承重 | 按上表 V 族转录；不承担现行数值快照。 |
| 13 | `ashen-cinder-lane-choice.test.ts` | B-K | 3 | L64：向下斜射可以不被近处引偏，打中小径另一纵深的真荆犬；箭序不同、脚和施法同拍 | 按上表 K 族转录；不承担现行数值快照。 |
| 14 | `ashen-cinder-painted-cast.test.ts` | B-V | 6 | L47：标准首房配对 right：真实张掌时才同拍出弹，画脚和实际弹道都钉在原位 | 按上表 V 族转录；不承担现行数值快照。 |
| 15 | `ashen-cinder-settle-choice.test.ts` | B-K | 4 | L46：真首访已读到棘犬锁线后，Q同刀53，单拍S选收刀换深，真扑仍放但不再命中 | 按上表 K 族转录；不承担现行数值快照。 |
| 16 | `ashen-cinderbow-prep.test.ts` | B-D | 1 | L58：首炭窑弓的实际木臂和已绷弦接管在屏内的打弓提醒；截掉就没有，箭与伤害仍真 | 按上表 D 族转录；不承担现行数值快照。 |
| 17 | `ashen-class-opening-help.test.ts` | B-H | 3 | L57：实际Lv1法师三个方向+I都发棱光，不应在自己的帮助里把剑士的上挑、踏盾踢、突刺写成能用 | 按上表 H 族转录；不承担现行数值快照。 |
| 18 | `ashen-cleaver-full-rear-geometry.test.ts` | B-V | 1 | L59：真小径追割：等整个身体过去再回线，刀仍按原速跑，已经到身后的玩家才不被尾框刮伤 | 按上表 V 族转录；不承担现行数值快照。 |
| 19 | `combat.test.ts` | A | 9 | L36：I 的按下、按住、松开分离，W/S+J 不会触发突刺/挑空，数字槽和 UI 命令互不抢键 | 混合文件：旧控制轨迹可重录，但药瓶一次扣费、读档药瓶/冷却、相同敌人不重复给奖励等必须保留（含原已绿用例）。 |
| 20 | `combat-integration-21.test.ts` | A | 2 | L65：一次渲染间隔内轻点 W＋I 并点跳，保留挑空方向，追跳仍以真实刀锋接触为条件 | 混合：14 个原绿，包括同帧多来源输入排序、命中后实际少扣 3 气，死亡事件不可二次结算。 |
| 21 | `ashen-confirmed-cinder-fx.test.ts` | B-V | 2 | L52：real confirmed Q starts on the sword and releases an independent low fire cut; regular Q is unchanged | 按上表 V 族转录；不承担现行数值快照。 |
| 22 | `ashen-defense-deadline.test.ts` | B-F | 1 | L55：真实小径接荆犬：挡后过早重按L不吞J，临近冷却的L仍保持优先 | 按上表 F 族转录；不承担现行数值快照。 |
| 23 | `ashen-depleted-spell-keeps-light.test.ts` | B-F | 3 | L41：空星辉真小径 KeyQ+J，提示仍在但真轻击反应和回蓝不再等一拍 | 按上表 F 族转录；不承担现行数值快照。 |
| 24 | `ashen-distinct-touch-source.test.ts` | A | 2 | L28：touch direction lives in the original ordered sword command edge | 不同设备共同持键的释放归属，触控取消不可误释放鼠标或键盘；改为现行输入方案。 |
| 25 | `ashen-dragged-cleaver-body-tell.test.ts` | B-V | 1 | L34：visible ordinary chase reads the actual low cleaver, but its damage and offscreen warning are still real | 按上表 V 族转录；不承担现行数值快照。 |
| 26 | `ashen-drawn-blade-contact-cues.test.ts` | B-V | 2 | L32：反身 J 与闪接 J 同样打到原画 draw/1，命中当拍两种真刀痕均穿过同一物理接触点 | 按上表 V 族转录；不承担现行数值快照。 |
| 27 | `ashen-effect-preferences.test.ts` | A | 3 | L39：真实Pause界面两态可见，精简明确择入，不混用减闪，重按当前模式不重复写 | 暂停设置、默认减闪、读取既有设置与独立演武；其中最后一个用例仍需现代实战输入验证设置不改变命中。 |
| 28 | `ashen-ember-hook-chain.test.ts` | B-K | 3 | L33：1 命中后链点按原接触偏移随原怪身体回收 | 按上表 K 族转录；不承担现行数值快照。 |
| 29 | `ashen-ember-orb-body.test.ts` | B-V | 2 | L17：付费火珠先低提、真实捧掌出珠，和真普攻第三杖弹不同；两向旧球路不偏一像素 | 按上表 V 族转录；不承担现行数值快照。 |
| 30 | `ashen-ember-tether-loses-anchor.test.ts` | B-K | 3 | L45：真初访唱席的同一付费 V：被打断的同一拍停位清线，真换步避刺则持续原拖 | 按上表 K 族转录；不承担现行数值快照。 |
| 31 | `ashen-empty-slot-order.test.ts` | B-K | 2 | L34：真实唱席空槽不吞同拍的合法闪切；晚一拍没有免费保护 | 按上表 K 族转录；不承担现行数值快照。 |
| 32 | `ashen-enemy-tell-presentation.test.ts` | B-V | 4 | L44：拾炭小径真亡卒：最后有效斩仍落14；在原画刀尖收束，不画地面红条 | 按上表 V 族转录；不承担现行数值快照。 |
| 33 | `ashen-explicit-first-learn.test.ts` | A | 9 | L49：swordsman ember_hook 在选中 V 后学习，冷读仍对键 | 显式选择的学习槽必须一致且能冷读；废弃的是第六槽，不是 SP、意图或落盘。 |
| 34 | `ashen-fallen-censer-chain.test.ts` | B-K | 3 | L42：两个真实前推脚位均可兑现短窗口 | 按上表 K 族转录；不承担现行数值快照。 |
| 35 | `ashen-final-air-drop.test.ts` | B-K | 7 | L67：空中输入先于首次实际落地，同拍是坠星，不误踢；第一次接触仍在落地之后 | 按上表 K 族转录；不承担现行数值快照。 |
| 36 | `ashen-fire-explicit-aim.test.ts` | B-K | 5 | L52：真实新档首访拾炭小径：切左后从原杖口、原耗星辉打到脚下同线亡卒 | 按上表 K 族转录；不承担现行数值快照。 |
| 37 | `ashen-first-foe-spatial-audio.test.ts` | B-S | 5 | L97：新档走进两敌之间：同刻左边挥刀、右边起爪；两者都朝左，声音仍按各自来源 | 按上表 S 族转录；不承担现行数值快照。 |
| 38 | `ashen-first-foe-tell-audio.test.ts` | B-S | 2 | L49：已有攻击动画的真实起势与击发各响自己的材质；受击还是原时刻和原声 | 按上表 S 族转录；不承担现行数值快照。 |
| 39 | `ashen-first-foes-weighted-recoil.test.ts` | B-V | 5 | L35：真首房第二刀的轻触不整身后折，短收架后仍按原节拍迈步 | 按上表 V 族转录；不承担现行数值快照。 |
| 40 | `ashen-first-ground-lesson.test.ts` | B-F | 2 | L64：同一第四刀实际给出跳追，照做可当场空杀；持J和按兵不动分流 | 按上表 F 族转录；不承担现行数值快照。 |
| 41 | `ashen-first-guard-catch-ink.test.ts` | B-V | 4 | L58：first-rootcourt-path-entry 真L只在挡中那拍给原画剑/杖窄边，低/全见，假L和先接J没有伪延时 | 按上表 V 族转录；不承担现行数值快照。 |
| 42 | `ashen-first-hound-guard-reply.test.ts` | B-D | 5 | L52：鲜按无方向可接同一只 {} | 按上表 D 族转录；不承担现行数值快照。 |
| 43 | `ashen-first-imprint-receipt.test.ts` | A | 6 | L51：swordsman 首通确认 pursuit 后立即可回看；冷读同一结算不让重选 | 首通选择持久且不再发奖，旧 L/K 指令迁到 K/Shift。 |
| 44 | `ashen-first-pair-readable-handoff.test.ts` | B-D | 3 | L56：标准首房：正面真斩与背后的真咬分开起势；不加地红框，不把两种真威胁删掉 | 按上表 D 族转录；不承担现行数值快照。 |
| 45 | `ashen-first-planted-cleaver.test.ts` | B-D | 1 | L66：真剑士首档：以步走完整过肩，等最后有效拍结束，普通反向J吃真破绽 | 按上表 D 族转录；不承担现行数值快照。 |
| 46 | `ashen-first-rime-fence.test.ts` | B-D | 7 | L79：正式第一战：北侧漏过犬扑；南侧则脚位真实穿栏才碎冰、打断且可被雷消费 | 按上表 D 族转录；不承担现行数值快照。 |
| 47 | `ashen-first-room-threshold.test.ts` | A | 2 | L43：fresh standard mage clears two real enemies on the threshold without automatically leaving the strike behind | 开门时不能自动把进场角色拖走、HUD 门标不共用快照；旧两个首怪的精确移动另算。 |
| 48 | `ashen-first-stance-lesson.test.ts` | B-F | 1 | L41：legally sourced standard level-1 path: actual quick-draw strike counts as attack; windup alone does not | 按上表 F 族转录；不承担现行数值快照。 |
| 49 | `ashen-foe-wave.test.ts` | B-D | 4 | L49：换道躲过赫尔锁定冲线，终点明显越过旧站位；无伤、可追、预警与动作同拍 | 按上表 D 族转录；不承担现行数值快照。 |
| 50 | `ashen-folded-branch-identity.test.ts` | A | 20 | L33：swordsman 架A后普通破B仍可对B处决但不能借A的折枝 | 印章被动命中归属与配置、主动选择；不接受错误持有者／跨目标消耗；旧防御输入 L 改 K。 |
| 51 | `ashen-fresh-chase-target.test.ts` | B-K | 7 | L54：首访双挑：第二个确实受挑才换跟随（第二挑空挥=false） | 按上表 K 族转录；不承担现行数值快照。 |
| 52 | `ashen-frost-camp-grip.test.ts` | B-V | 1 | L47：空饷行营真存档：被挡拖刀的可见后护手才亮，身体与长线警告留着；低和正常绘制相同 | 按上表 V 族转录；不承担现行数值快照。 |
| 53 | `ashen-frost-mark-expiry.test.ts` | B-K | 3 | L45：真首访炭窑：一发针前后各中一人，前标先结束，轻霜仍在且后标继续 | 按上表 K 族转录；不承担现行数值快照。 |
| 54 | `ashen-frost-overlap.test.ts` | A | 7 | L24：碎镜扇 → 凝霜针，保留原强霜结束时刻，过时只剩针的短尾 | 混合文件：保留检查点不可写回短时霜印；其它旧 C 键及精确效果轨迹须另核。 |
| 55 | `ashen-frost-ranks-counter.test.ts` | B-D | 1 | L66：only actual grounded footfalls under both successive flags buy one real opening | 按上表 D 族转录；不承担现行数值快照。 |
| 56 | `ashen-frost-ranks-opening-audio.test.ts` | B-S | 2 | L143：两份真王门档：两次落地踩旗才有单声，判定听位在霜王而不是旗的横轴 | 按上表 S 族转录；不承担现行数值快照。 |
| 57 | `ashen-frost-step-body.test.ts` | B-V | 5 | L42：标准首房同拍实测：left-hit 用真实落脚与画格，不画第二身体 | 按上表 V 族转录；不承担现行数值快照。 |
| 58 | `ashen-frost-window-ink.test.ts` | B-V | 3 | L43：真炭窑双弦轻霜刷新了慢没有刷新青钻：一先一后两层真实印仍独立 | 按上表 V 族转录；不承担现行数值快照。 |
| 59 | `ashen-glacier-winghold.test.ts` | B-K | 3 | L20：墓市：相同两片、同等伤害；留住翼霜才能赢得原地等待没有的换位窗口 | 按上表 K 族转录；不承担现行数值快照。 |
| 60 | `ashen-grave-dive-commit.test.ts` | B-K | 3 | L19：真复刷炭窑：空中左落避箭却放弃亡卒68，原位落仍能接触且仍吃箭15 | 按上表 K 族转录；不承担现行数值快照。 |
| 61 | `ashen-ground-three-contact.test.ts` | B-F | 1 | L42：同一真档近贴中立出刀，六段都打原敌且不靠持续J或转身续上 | 按上表 F 族转录；不承担现行数值快照。 |
| 62 | `ashen-ground-three-lane.test.ts` | B-F | 3 | L93：moves the exact same sword out of the real kiln arrow line and into the advancing Ashbone after a true J2 | 按上表 F 族转录；不承担现行数值快照。 |
| 63 | `ashen-ground-wheel-withdraw.test.ts` | B-F | 3 | L72：grounded fifth cut can leave the lock-on lane on ordinary feet without iframes, after the same five real hits | 按上表 F 族转录；不承担现行数值快照。 |
| 64 | `ashen-grounded-cinder-confirm.test.ts` | B-K | 13 | L76：首访根盾前，真实D停→J擦盾→Q保原取消和削血，但仅为普通余烬斩 | 按上表 K 族转录；不承担现行数值快照。 |
| 65 | `ashen-grounded-turnbite-height.test.ts` | B-K | 2 | L53：真首房首次回身咬：越过犬顶，原地看清它真的咬空，落地一刀实际抓收势 | 按上表 K 族转录；不承担现行数值快照。 |
| 66 | `ashen-growth-guide.test.ts` | A | 3 | L17：霜雷说明随装槽/套用变化，未装入不会显示默认键 | 技能页读取真实槽位、护符净增益／真实换装、根印控制说明、读档与切职业。 |
| 67 | `ashen-guard-contact-pose.test.ts` | B-V | 2 | L36：swordsman 真接触格跨停顿，鲜按J仍首步反击 | 按上表 V 族转录；不承担现行数值快照。 |
| 68 | `ashen-hearth-fed-floor.test.ts` | B-V | 3 | L18：同一溺灵起手，可烧掉燎原三拍换火柱反打，也可按原折光步保留五拍并省蓝 | 按上表 V 族转录；不承担现行数值快照。 |
| 69 | `ashen-hel-thorn-aftershock.test.ts` | B-D | 2 | L45：先避开主砸、返回原红边之外仍确实两次受伤；新红边和真接触一致 | 按上表 D 族转录；不承担现行数值快照。 |
| 70 | `ashen-held-light-paid-guard.test.ts` | B-F | 6 | L29：二章真钟圣：原长按 J 不会提前收掉已付费的守势，挡击和自动反斩与松 J 相同 | 按上表 F 族转录；不承担现行数值快照。 |
| 71 | `ashen-herl-crown-choice.test.ts` | B-D | 2 | L50：一相仍可错开冲线，二相按真实前锋向内滚过才有0.7秒且拔斩兑现 | 按上表 D 族转录；不承担现行数值快照。 |
| 72 | `ashen-herl-ground-thrust-release.test.ts` | B-D | 3 | L79：中心吃实砸28，抡杖仍在起势时不偷亮，再与真实砸格同时 | 按上表 D 族转录；不承担现行数值快照。 |
| 73 | `ashen-herl-ritual-ground.test.ts` | B-D | 2 | L57：赫尔真门：旧假绿圈内侧仍中22，真椭圆界外9u不伤；绿圈消而真金结始终存在到实际消耗 | 按上表 D 族转录；不承担现行数值快照。 |
| 74 | `ashen-herl-root-rite-audio.test.ts` | B-S | 3 | L112：首王真正结根时木土由右侧结点传来，而非站桩挥砍；4.5秒后只在活脉冲裂地 | 按上表 S 族转录；不承担现行数值快照。 |
| 75 | `ashen-herl-summoned-bite-body.test.ts` | B-V | 3 | L77：真赫尔右犬回头咬不到普通高跳，但原收势仍能实打 | 按上表 V 族转录；不承担现行数值快照。 |
| 76 | `ashen-herl-sweep-earned-recoil.test.ts` | B-V | 3 | L76：真实王门正向L，受击状态要在接刃停顿中可看见，不让赫尔跳回待机 | 按上表 V 族转录；不承担现行数值快照。 |
| 77 | `ashen-hollow-shield-recovery.test.ts` | B-D | 2 | L46：真首次树洞：侧步让盾击落空，普通攻击的真实受击表现不提前重置盾防 | 按上表 D 族转录；不承担现行数值快照。 |
| 78 | `ashen-hook-load-pose.test.ts` | B-V | 5 | L50：真小径 pull：留发射挂点；只有实体连上才先伸臂承力、再拉肘，链清立即退势 | 按上表 V 族转录；不承担现行数值快照。 |
| 79 | `ashen-hook-shield-opening.test.ts` | B-D | 5 | L40：rootguard/1：钩中十二拍后看到退架，可 E→J，过期仍挡 | 按上表 D 族转录；不承担现行数值快照。 |
| 80 | `ashen-hook-side-footwork.test.ts` | B-K | 3 | L26：真唱席三怪同场：侧踏避蛾但把盾留远，原地强牵仍能挑飞；C同付费、同实体盾面命中 | 按上表 K 族转录；不承担现行数值快照。 |
| 81 | `ashen-hotbar-skill-axis.test.ts` | B-H | 4 | L29：swordsman 手机同一行可见两招，重装到 V 的轴徽及消耗文字对两种布局都正确 | 按上表 H 族转录；不承担现行数值快照。 |
| 82 | `ashen-hound-clearance.test.ts` | B-D | 2 | L83：swordsman 真格和真K不被起跳偷换，窗口与拔刀规则仍走原路径 | 按上表 D 族转录；不承担现行数值快照。 |
| 83 | `ashen-hound-planted-turn.test.ts` | B-D | 3 | L52：亡卒举柴刀时棘犬仍按原落脚伏扑；跨过玩家后，犬先真踩住八拍、再转向原地咬 | 按上表 D 族转录；不承担现行数值快照。 |
| 84 | `ashen-ice-charge-opt-in-help.test.ts` | A | 4 | L43：真Q3交付后先不打扰月港，正式走到赤穗身边才可在主动问的帮助中看到双解 | 帮助只解释已到达的章节且不改变正式进度；新版招架与移动要用当前招式呈现，不能以文案过时为由删掉门禁。 |
| 85 | `ashen-ice-charge-readable-ground.test.ts` | B-D | 1 | L59：真雪沟低/全效：窄冰轨的原端盖外无碰撞，轨中实伤与移动接触描边逐拍一致 | 按上表 D 族转录；不承担现行数值快照。 |
| 86 | `ashen-ice-charge-riposte.test.ts` | B-D | 3 | L58：冰兽肩头真L接住但横深49.7；明确向它横踏才打中，普通/反向/长按不吞真正的反击 | 按上表 D 族转录；不承担现行数值快照。 |
| 87 | `ashen-ice-mirror-shell-paint.test.ts` | B-V | 2 | L17：真墓市低/全效：实 C 才出现薄壳，吸收同一拍有玻璃应力，横向 E 舍壳同拍清除 | 按上表 V 族转录；不承担现行数值快照。 |
| 88 | `ashen-idle-pad-disconnect.test.ts` | A | 11 | L31：键盘蓄力遇静默手柄掉线不断；只有真实松 I 才出重刀 | 掉线不能伪释放、暂停和重新聚焦不得漏发；同档断连的真实设备所有权不可归档。 |
| 89 | `ashen-impossible-skill-queue.test.ts` | B-F | 4 | L32：无字唱席：香炉同拍压身时，仍冷2.82秒的F不得吞掉已就绪的掠火步R | 按上表 F 族转录；不承担现行数值快照。 |
| 90 | `ashen-interrupted-resonance.test.ts` | B-K | 1 | L40：未出手的真打断只返回已攒三元素，不返蓝、冷却、已出手空挥或死亡 | 按上表 K 族转录；不承担现行数值快照。 |
| 91 | `ashen-j6-authored-release.test.ts` | B-K | 2 | L43：真首王六次鲜J：高举不先击，真实下刀当拍才扣44并冻结相同实物刃 | 按上表 K 族转录；不承担现行数值快照。 |
| 92 | `ashen-kiln-arrow-hidden-flight.test.ts` | B-V | 2 | L59：实赚窑门 swordsman：无地面线，真实遮挡时箭尖在实弹上、无遮挡就不重复画 | 按上表 V 族转录；不承担现行数值快照。 |
| 93 | `ashen-kiln-bow-bash-paint.test.ts` | B-V | 2 | L43：炭窑实 J→R 第三刀仍打22；同拍可见弓臂替代近战老红盒，离屏原盒保留 | 按上表 V 族转录；不承担现行数值快照。 |
| 94 | `ashen-kiln-bow-body-edge.test.ts` | B-V | 2 | L68：真炭窑同一次锁定横持：后退离开弓身就真打空，回身只在原收势中实打一刀 | 按上表 V 族转录；不承担现行数值快照。 |
| 95 | `ashen-kiln-cleaver-cover.test.ts` | B-D | 6 | L72：实进炭窑 sword：同锁线选身位，真刀挡住或正常吃15 | 按上表 D 族转录；不承担现行数值快照。 |
| 96 | `ashen-kiln-forward-cleaver.test.ts` | B-D | 2 | L61：真炭窑正向拖刀扫过后，近处身体和刀仍可读，整个人在背后才不被误击并可追斩 | 按上表 D 族转录；不承担现行数值快照。 |
| 97 | `ashen-kiln-rime-wire.test.ts` | B-D | 5 | L58：标准炭窑 Q=180：旧刀口位置不变，已放箭的实体穿第二导线才断、用掉第三跳 | 按上表 D 族转录；不承担现行数值快照。 |
| 98 | `ashen-lamp-footwork.test.ts` | B-D | 2 | L50：首通回刷的一次真实K/J追犬：落步逐帧经过原有蓄势、到脚才回执，仍在原活跃帧碰到原刀口 | 按上表 D 族转录；不承担现行数值快照。 |
| 99 | `ashen-lance-true-arrow-clash.test.ts` | B-K | 3 | L67：真重刷：箭已飞、同脚正面投枪，实消耗第二次穿透截箭；不退资源也不送无敌 | 按上表 K 族转录；不承担现行数值快照。 |
| 100 | `ashen-learn-keeps-slot-intent.test.ts` | A | 5 | L78：swordsman：保留主动招，V 才会实出，C 保持为空 | 主动选槽、书中技能换空槽、消费前说明、存取；用有效的 4+1 普通槽重演。 |
| 101 | `ashen-light-chain-practice.test.ts` | A | 2 | L95：普通敌的真实盾挡和第六刀破盾各异；打开读数不改双方任意一拍 | 混合文件：保留现绿的城镇演武正式档零写入及同一 Campaign 返回；仅旧固定六拍属于 B。 |
| 102 | `ashen-light-ground-weight.test.ts` | B-F | 3 | L73：首访真亡卒：二刀命中回收脚，快速续刺保原拍，主动向前照吃柴刀 | 按上表 F 族转录；不承担现行数值快照。 |
| 103 | `ashen-linked-light-leads.test.ts` | B-V | 2 | L25：真实赫尔六刀：直接命中接刀时收腕往下一刀，不倒放到脑后；六击及真正有效帧原样 | 按上表 V 族转录；不承担现行数值快照。 |
| 104 | `ashen-lowfx-fire-bolt.test.ts` | B-V | 7 | L75：真实首房 KeyQ 左侧 false：只按实际飞行投影画，命中或落空同一拍清掉 | 按上表 V 族转录；不承担现行数值快照。 |
| 105 | `ashen-mage-burn-contact.test.ts` | B-K | 1 | L32：火柱的首撞照常挑起，后续灼烧命中实体而非旧碰撞点，不伪造再次挑空 | 按上表 K 族转录；不承担现行数值快照。 |
| 106 | `ashen-mage-intercept.test.ts` | B-K | 10 | L68：等敌弓绘制进入拉满拍并确实站在预警线上时，原范围内 R 改选弓手并用原架势值中断 | 按上表 K 族转录；不承担现行数值快照。 |
| 107 | `ashen-mage-orb.test.ts` | B-K | 3 | L19：同一角色的散按槽、斜向槽仍发送旧火珠；纯纵深组合锁落点，展示独立埋珠姿态和延迟 | 按上表 K 族转录；不承担现行数值快照。 |
| 108 | `ashen-mage-orb-body-kick.test.ts` | B-V | 3 | L51：真小径站稳的第三拍在原位置释放雷核，身体后坐五步、命中停拍不偷偷推脚 | 按上表 V 族转录；不承担现行数值快照。 |
| 109 | `ashen-mage-step.test.ts` | B-K | 5 | L40：W+F 短按锁在纵深，之后按 A 不会改写位移；伤害只在降落，不沿路扫过或从起点造成 | 按上表 K 族转录；不承担现行数值快照。 |
| 110 | `ashen-mage-ward-meaning.test.ts` | B-K | 4 | L34：不可招架的真足迹冲击被既有护壳吸收，正在念咒不被中断，不学会闪避/招架 | 按上表 K 族转录；不承担现行数值快照。 |
| 111 | `ashen-mage-wave.test.ts` | B-K | 9 | L34：同一组 E、R，针真正刺中后排才越过较近的敌人；偏一条道还是普通近敌链 | 按上表 K 族转录；不承担现行数值快照。 |
| 112 | `ashen-manual-flight-shapes.test.ts` | B-V | 4 | L65：真首章 sword 纯纵向：同一实体发射、命中后原帧不保留伪焰或伪刀 | 按上表 V 族转录；不承担现行数值快照。 |
| 113 | `ashen-market-board-active-warning.test.ts` | B-D | 3 | L23：真墓市告解板仍在起手时，地面轴不提前亮；真正出手和站在线内的原伤不变 | 按上表 D 族转录；不承担现行数值快照。 |
| 114 | `ashen-market-committed-shield-back.test.ts` | B-D | 4 | L46：真墓市同一掠火，起势正面挡；锁面冲锋的第二击从实体背外透入 | 按上表 D 族转录；不承担现行数值快照。 |
| 115 | `ashen-mirror-arrow-audio.test.ts` | B-S | 3 | L60：首访钟室的同一飞箭确实由已付费霜镜吃掉；只在真接点一声，双侧箭照旧掠过 | 按上表 S 族转录；不承担现行数值快照。 |
| 116 | `ashen-mirror-body-contact.test.ts` | B-V | 3 | L35：墓市实接：真的打开霜镜才立杖，钟徒完整撞上当拍才沉肩；不改实际事件和判定 | 按上表 V 族转录；不承担现行数值快照。 |
| 117 | `ashen-mirror-choice-readback.test.ts` | B-D | 3 | L25：真C才提示，满挡精确该拍变为可选，提前换针才显示舍壳 | 按上表 D 族转录；不承担现行数值快照。 |
| 118 | `ashen-mirror-cold-commitment.test.ts` | B-D | 3 | L17：真二章墓市：可舍唯一剩余的盾换七拍真空档，贯穿三敌；普通出针保盾但只有远司祭命中 | 按上表 D 族转录；不承担现行数值快照。 |
| 119 | `ashen-mirror-fence-trade.test.ts` | B-D | 2 | L64：真实雪沟：用活镜接住亡卒后交余壳给地面冰栏，拦下奔兽留在雷梭能扫到的同侧 | 按上表 D 族转录；不承担现行数值快照。 |
| 120 | `ashen-moon-thrust-hold-lane.test.ts` | B-D | 4 | L110：true out/back into the tide eye leaves a same-side J at the paid blade, not from multiplied damage | 按上表 D 族转录；不承担现行数值快照。 |
| 121 | `ashen-moth-landing.test.ts` | B-D | 13 | L88：标准种子 11：同一条亮线判攻，过早踩回挨打，站桩仍可清 | 按上表 D 族转录；不承担现行数值快照。 |
| 122 | `ashen-mouse-chord.test.ts` | A | 1 | L46：mixed keyboard ownership survives both genuine mouse release and pointer cancellation | 多个物理鼠标键的边缘路由、取消/焦点清理和键鼠隔离，不保过时的 J/I 取消窗口。 |
| 123 | `ashen-namegate-starfall-release.test.ts` | B-K | 2 | L59：真六章首房最后一拍的实中挑月取消落星，连提前一帧的区域音画都不能漏 | 按上表 K 族转录；不承担现行数值快照。 |
| 124 | `ashen-neutral-heavy-authored-contact.test.ts` | B-F | 5 | L51：标准初访亡卒的轻点I仍真打47，起落足时钟不动，第二帧真刀之前不报挥刀 | 按上表 F 族转录；不承担现行数值快照。 |
| 125 | `ashen-neutral-opposed-input.test.ts` | B-V | 1 | L27：完成的单键短点仍只多一拍，且按键间出招保留当时的方向 | 按上表 V 族转录；不承担现行数值快照。 |
| 126 | `ashen-normal-steel-signatures.test.ts` | B-V | 2 | L30：six true releases retain separate ink silhouettes while empty inputs create no hit art | 按上表 V 族转录；不承担现行数值快照。 |
| 127 | `ashen-opening-lift-audio.test.ts` | B-S | 2 | L56：同脚位真E带人上去再落下，空E只切空气；真普通揽月挑中，玩家依然站地 | 按上表 S 族转录；不承担现行数值快照。 |
| 128 | `ashen-opening-use-readout.test.ts` | A | 4 | L63：剑士真档：F 在近刀外能中，真 J 命中再 Q 少付三气，没有覆盖抱锋和后续近身读数 | 正式城镇只显示已能接的任务、提示不写任务、训练与主线提示不能串。涉及旧战斗招式另标 B。 |
| 129 | `ashen-ordered-stance-release.test.ts` | B-F | 19 | L26：中短及已蓄满均遵守先J后松I (9拍) | 按上表 F 族转录；不承担现行数值快照。 |
| 130 | `ashen-ordinary-nova-extent.test.ts` | B-V | 3 | L27：普通浮灵与已经正确的司祭一样，从第一条预警就给够最远30单位半带 | 按上表 V 族转录；不承担现行数值快照。 |
| 131 | `ashen-ordinary-ring-terminal-frame.test.ts` | B-K | 2 | L23：脚点距 %.3f：同最后真半带，不能因此多伤或晚一拍红 | 按上表 K 族转录；不承担现行数值快照。 |
| 132 | `ashen-organic-cleaver-anticipation.test.ts` | B-D | 1 | L48：真实接触、攻击拍和所有其他身体姿态不换，只替换追割的显示起势 | 按上表 D 族转录；不承担现行数值快照。 |
| 133 | `ashen-pad-stance.test.ts` | B-F | 2 | L20：剑士手柄在重击保持后接一枚 RB 轻击，松面键不会再补重斩 | 按上表 F 族转录；不承担现行数值快照。 |
| 134 | `ashen-paid-guard-commitment.test.ts` | B-F | 8 | L24：持架接住照原规则还击一次；保留气力和冷却 | 按上表 F 族转录；不承担现行数值快照。 |
| 135 | `ashen-paid-sky-lift-pose.test.ts` | B-V | 3 | L51：first-room paid E keeps the actual painted sweep and only then carries the high blade on tucked knees | 按上表 V 族转录；不承担现行数值快照。 |
| 136 | `ashen-paid-step-tutorial.test.ts` | A | 5 | L45：真首访小径，晚 F 正常扣星辉又被亡卒斩断，不凭未发生位移写教程 | 主动技能放出前被打断不能误写永久教程，已显示不重复。保留 save flag；实战输入／帧号更新。 |
| 137 | `ashen-paid-ward-checkpoint.test.ts` | A | 3 | L25：真实已耗霜镜：重启只续54.32/2.9167秒，挡同一26.4矛，双次冷读不回满 | 存档不能复活未释放／未付费或非有限护盾；有效剩余量经两次冷读仍一致。 |
| 138 | `ashen-phase-continuity.test.ts` | B-D | 12 | L56：rootwarden 标准种子 18：相同前缀，换相期间有效攻击继续扣血，既有停攻和判定只走一次 | 按上表 D 族转录；不承担现行数值快照。 |
| 139 | `ashen-pointer-cancel-heavy.test.ts` | A | 7 | L28：满蓄 swordsman 意外取消没有资源或延迟释放，新键盘移动不断 | 捕获丢失、指针取消／失焦不能触发蓄力或吞新输入；旧键位另换。 |
| 140 | `ashen-practice-current-loadout.test.ts` | A | 3 | L52：swordsman 原档 C/E 真招、技能阶与空槽复制，练习可换、返程同字节 | 演武借用正式装备，空正常槽、觉醒与点数相容；退出后正式档逐字节不变。 |
| 141 | `ashen-prepared-ward-crossing.test.ts` | A | 10 | L42：swordsman 主动买并提前布防，进铅封衣室只续原余量，在真正第一击有效 | 已付费状态跨房／读档延续、切图不充值；旧装备槽夹具先换新绑键。 |
| 142 | `ashen-prism-strength-readout.test.ts` | B-H | 2 | L17：同一真实按住输入的形态门、满强度、松手以及剑士分支不混写 | 按上表 H 族转录；不承担现行数值快照。 |
| 143 | `ashen-pursuit-direction.test.ts` | B-K | 3 | L41：真躲开右侧飞箭之后，左向轻击仍打左侧盾背 | 按上表 K 族转录；不承担现行数值快照。 |
| 144 | `ashen-q2-rollover-build.test.ts` | A | 3 | L78：swordsman 真失败收据不动，确认才退款，下一趟确实用到备选 V | 失败结算／换构筑退款、切换、冷读、下轮真实生效，不复活旧 6 格。 |
| 145 | `ashen-q3-lastferry-receipt.test.ts` | A | 2 | L39：sword：真实末班灯船的未交付、已交和护符战备首尾一致 | 未提交／已提交任务和护符备战的终局状态与旧版变量顺序分离。 |
| 146 | `ashen-quiet-frost-step.test.ts` | B-K | 1 | L20：the simplified F marker uses only the actual blink endpoints and expires, including a wall-clamped cast | 按上表 K 族转录；不承担现行数值快照。 |
| 147 | `ashen-quiet-sword-ward-ink.test.ts` | B-V | 3 | L58：抄钟回廊真付费 V：释放而非按键给两刃，实吸收仍只有同两刃，剩时但池清空的一拍马上不画 | 按上表 V 族转录；不承担现行数值快照。 |
| 148 | `ashen-rank-loadout-continuity.test.ts` | A | 6 | L31：swordsman 保留 Q 空位，首次学的新招冷读后在第2趟实战占 Q | 升级不擅填空槽，实战和冷读一致；六格字符串属于过时驱动。 |
| 149 | `ashen-real-sky-lift-ink.test.ts` | B-V | 2 | L55：真实 E 自追：付费主刃仍原拍，停顿时没有第二静止高弧，只有起升后真实脚线 | 按上表 V 族转录；不承担现行数值快照。 |
| 150 | `ashen-rear-shield-cut.test.ts` | B-D | 4 | L54：自然首次树洞，锁定盾击的实体背刃以同一实际接触结算 | 按上表 D 族转录；不承担现行数值快照。 |
| 151 | `ashen-reed-wave-edge.test.ts` | B-V | 3 | L31：1：真刀段轻切一次，远敌仍是整道剑气 | 按上表 V 族转录；不承担现行数值快照。 |
| 152 | `ashen-reed-wave-lane-choice.test.ts` | B-K | 4 | L55：首趟炭窑：同帧、同脚位、同刀尖，斜放截不同纵深的弓，直放被箭罚 15 | 按上表 K 族转录；不承担现行数值快照。 |
| 153 | `ashen-repeat-quest-track.test.ts` | A | 1 | L42：已交首委托的法师用正常Q击杀二刷赫尔：掉落照发，回城冷启地图仍选七灯渡桥 | 二刷不再发首奖且冷读地图指向下一主线；旧火珠 Q 已变治疗。 |
| 154 | `ashen-respec-receipt.test.ts` | A | 6 | L51：swordsman：第一次只预览，放弃后可冷读、套用原本三套 | 确认前不退款，预览无副作用，另一职业、战利品与已有印不变，禁止重复刷退款。 |
| 155 | `ashen-retry-prep-real-cast.test.ts` | A | 2 | L46：swordsman 结算选择曾经保存的另一套，再次挑战后真出这套 V 技能 | 保存构筑从结算进入下一次实际战斗要生效；旧 V 改为现行槽。 |
| 156 | `ashen-returning-wave-true-ink.test.ts` | B-V | 3 | L55：标准铅室真 C 去/回确有两击：只在真正活体折向时换双翎，位置、实际切线和层级仍由活弹决定 | 按上表 V 族转录；不承担现行数值快照。 |
| 157 | `ashen-rib-bridge-ice-cap.test.ts` | B-D | 1 | L71：真肋桥只多一步换纵深就出线，返身一刀兑现收势；早一步停仍扣37 | 按上表 D 族转录；不承担现行数值快照。 |
| 158 | `ashen-rime-needle-fence-pose.test.ts` | B-V | 5 | L63：同一真实首房、同足起手：直针明横杖，只有真立冰栏的那拍双手立杖，无第二颗针 | 按上表 V 族转录；不承担现行数值快照。 |
| 159 | `ashen-rime-step-charge-cross.test.ts` | B-F | 2 | L57：真一章：实际迈向同一闪身轴，单次冰击落在正在冲的犬身体而非落脚灰骨 | 按上表 F 族转录；不承担现行数值快照。 |
| 160 | `ashen-rime-step-honest-shield.test.ts` | B-D | 2 | L58：真二章正撞盾面：扣费、格挡伤触和敌人仍冲锋，不冒充打断，也不退回加炸落点 | 按上表 D 族转录；不承担现行数值快照。 |
| 161 | `ashen-ringless-echo-audio.test.ts` | B-S | 1 | L90：真终王同三旧脚印：提示和挥空不抢音，只有三处实际落地各响一次，跨过脚印左右真翻转 | 按上表 S 族转录；不承担现行数值快照。 |
| 162 | `ashen-ringless-echo-ink.test.ts` | B-V | 1 | L50：真王门近重叠：低/全都只亮即将落下的一圈，后圈真边虚画，旧圈到时熄；不改实际命中 | 按上表 V 族转录；不承担现行数值快照。 |
| 163 | `ashen-ringless-shoulder-reply.test.ts` | B-D | 2 | L46：真终战第二相，肩后重合仍真架；中立鲜J用原反击，不改已经明确回身的物理命中 | 按上表 D 族转录；不承担现行数值快照。 |
| 164 | `ashen-rise-jump-choice.test.ts` | B-F | 3 | L41：真炭窑：揽月挑6气实挑同一敌后，反向跳不被牵进已瞄准的箭线；追击仍可接26 | 按上表 F 族转录；不承担现行数值快照。 |
| 165 | `ashen-root-echo-salvage.test.ts` | A | 1 | L52：第一次树洞精英只掉1；撤退不作归家，也不补发 | 撤退不可冒充归家或补发掉落；核实际可掉落的敌人，不锁旧格阵人数。 |
| 166 | `ashen-root-imprint.test.ts` | A | 1 | L42：必须击败赫尔并明确选一项；立即重刷出现双怪同阵而非重复发奖 | 首印仅首杀可选、重打不发旧奖。阵容差异不让领奖断言失效。 |
| 167 | `ashen-root-transfer-deadline.test.ts` | B-D | 6 | L61：最后一刀及时起手 #644：实际命中先于脉冲，打断回血并拿反击 | 按上表 D 族转录；不承担现行数值快照。 |
| 168 | `ashen-script-moth-descending-clearance.test.ts` | B-D | 1 | L67：同一俯冲下端，已整拍过顶的正常跳避开，落地真开窗，同手输入变实追斩 | 按上表 D 族转录；不承担现行数值快照。 |
| 169 | `ashen-short-lunge-shape.test.ts` | B-V | 5 | L51：先见同侧刀接盾，再穿到背面，方向1 | 按上表 V 族转录；不承担现行数值快照。 |
| 170 | `ashen-skill-footwork.test.ts` | B-F | 3 | L39：real first-room straight miss and diagonal three-hit each have precisely one honest recovery plant | 按上表 F 族转录；不承担现行数值快照。 |
| 171 | `skill-readout.test.ts` | B-H | 3 | L30：uses the actual slot on keyboard and gives literal touch timing and tradeoffs | 按上表 H 族转录；不承担现行数值快照。 |
| 172 | `ashen-skill-ready-edge.test.ts` | B-V | 2 | L37：首访小径：空闲时提前六拍点一次凝霜针，和真正就绪拍施放完全一致；过早、晚按或反向都不保命 | 按上表 V 族转录；不承担现行数值快照。 |
| 173 | `ashen-sky-break-depth-release.test.ts` | B-K | 2 | L52：行营真E接飞切：主动朝挑起目标的反面退出锁定足印，放弃空击62，没获得新无敌 | 按上表 K 族转录；不承担现行数值快照。 |
| 174 | `ashen-sky-break-fitted-body.test.ts` | B-V | 2 | L86：real first-room E both facings show the tucked knees during the last live edge without moving either blade endpoint | 按上表 V 族转录；不承担现行数值快照。 |
| 175 | `ashen-sky-break-land-link.test.ts` | B-V | 2 | L28：real standard path E land and J can share a fixed tick without skipping or delaying the weight of the landing | 按上表 V 族转录；不承担现行数值快照。 |
| 176 | `ashen-sky-break-lane-choice.test.ts` | B-K | 5 | L57：首趟炭窑只因踏到枯弦所在纵深才真挑起来，同拍刀、气、冷却不偷增 | 按上表 K 族转录；不承担现行数值快照。 |
| 177 | `ashen-spark-competing-threats.test.ts` | B-K | 3 | L61：首访炭窑：已有真霜标，朝待发的弓手放电才先截箭，不把霜标、跳距或干净闪避一并送掉 | 按上表 K 族转录；不承担现行数值快照。 |
| 178 | `ashen-spark-first-lane.test.ts` | B-K | 2 | L53：真二章：W+R 不再被持真霜标的正面盾吸走，抢断北侧祷术；S/直放/J 不能代替 | 按上表 K 族转录；不承担现行数值快照。 |
| 179 | `ashen-spark-relay-side.test.ts` | B-K | 1 | L45：叩星电逐跳区分盐甲前后，真盾保霜，手里起手不是回跳的来向 | 按上表 K 族转录；不承担现行数值快照。 |
| 180 | `ashen-spark-staff-conduit.test.ts` | B-K | 4 | L46：standard first room: connect staff holds only after its real initial reveal and aligns arc to its paint | 按上表 K 族转录；不承担现行数值快照。 |
| 181 | `ashen-stance-foes.test.ts` | B-F | 5 | L34：种子 11：骨兵刀已抬到眼前，快拔先中，较慢的两路都被真实攻击打断 | 按上表 F 族转录；不承担现行数值快照。 |
| 182 | `ashen-starter-ember-audio.test.ts` | B-S | 4 | L66：同一真首访起点，J1 是干火屑，付费 Q 有低压和余焰；新声只挂真实杖口出手 | 按上表 S 族转录；不承担现行数值快照。 |
| 183 | `ashen-starter-foot-audio.test.ts` | B-S | 4 | L68：剑 R 旧线空挥和下斜三刀都只在同一真实收身边给一次鞋底声，不改中刀时序 | 按上表 S 族转录；不承担现行数值快照。 |
| 184 | `ashen-starter-mage-signatures.test.ts` | B-V | 4 | L67：真新档朝空处施放，Q/E/R也分别给三瓣火、出针手部冷折、手边开叉电丝；J与空按不借用 | 按上表 V 族转录；不承担现行数值快照。 |
| 185 | `ashen-starter-spark-audio.test.ts` | B-S | 4 | L83：同真首访：对着柴刀直 R 一跳，背朝空路 R 真付费，只闻拨杖，不会冒充跳雷 | 按上表 S 族转录；不承担现行数值快照。 |
| 186 | `ashen-starter-sword-contact.test.ts` | B-V | 1 | L73：starts and resolves only real first-room contacts; the same skill cast in an empty town never produces a contact | 按上表 V 族转录；不承担现行数值快照。 |
| 187 | `ashen-starter-sword-signatures.test.ts` | B-V | 3 | L47：real no-enemy Town releases draw different silhouettes; expiry and fake hit/chase cannot supply a cue | 按上表 V 族转录；不承担现行数值快照。 |
| 188 | `ashen-step-held-commit.test.ts` | B-F | 2 | L58：炭窑真实J1接地面R：一直按J保第三刀；主动松按仍能比它早收招 | 按上表 F 族转录；不承担现行数值快照。 |
| 189 | `ashen-step-real-lane.test.ts` | B-K | 2 | L53：真Lv1首访，短斜掠在三个实际接触点打进邻线，处在旧线或反向仍空 | 按上表 K 族转录；不承担现行数值快照。 |
| 190 | `ashen-storm-lance-air-choice.test.ts` | B-K | 3 | L18：二章墓市：空中压低同一雷梭能截断真实地面砸地，但无法顺手避掉另一只蛾的攻击 | 按上表 K 族转录；不承担现行数值快照。 |
| 191 | `ashen-storm-lance-body.test.ts` | B-V | 2 | L17：同一真墓市起跳出梭：低飞先照常从杖头出手，只有实际低发后才压肩；旧发射点逐位不变 | 按上表 V 族转录；不承担现行数值快照。 |
| 192 | `ashen-swallow-return-audio.test.ts` | B-S | 2 | L18：二章同存档合法学习：回斩独立于起手、区域脉冲、普通飞剑寻敌和原样回收 | 按上表 S 族转录；不承担现行数值快照。 |
| 193 | `ashen-swallow-return-choice.test.ts` | B-K | 3 | L22：真抄钟回廊的三剑返程实际跨到正面盾背后，去程不穿怪白拿伤害 | 按上表 K 族转录；不承担现行数值快照。 |
| 194 | `ashen-sword-charge-body-gates.test.ts` | B-V | 3 | L27：同采样点 J 再松 I：第 3 拍按下前，架势图应与是否能抢拔一致 | 按上表 V 族转录；不承担现行数值快照。 |
| 195 | `ashen-sword-ground-audio.test.ts` | B-S | 5 | L62：赫尔首访室真输入打满：六段声型不靠加音量，贯步和断誓各有不同的接触与时序 | 按上表 S 族转录；不承担现行数值快照。 |
| 196 | `ashen-sword-heavy-audio.test.ts` | B-S | 4 | L109：同首房短 I 向实物与反向空挥：只真刃响，真47破架才给实体层；J1快刀仍原样 | 按上表 S 族转录；不承担现行数值快照。 |
| 197 | `ashen-sword-j4-jump-choice.test.ts` | B-F | 4 | L68：vestry：同一真J4挑升之后朝后+A/Space出普通后跳，不被牵回去；中立仍追 | 按上表 F 族转录；不承担现行数值快照。 |
| 198 | `ashen-sword-step-settlement.test.ts` | B-V | 2 | L78：first-room real R from all three sweeps to a grounded catch, not another collision | 按上表 V 族转录；不承担现行数值快照。 |
| 199 | `ashen-tidal-add-audio.test.ts` | B-S | 2 | L110：真到第三誓二相：左右哀潮浮灵各有起势，亮圈先于真实释放；只在各自实际动环起点呼一次，不把受伤提前 | 按上表 S 族转录；不承担现行数值快照。 |
| 200 | `ashen-tidal-summon-dive-band.test.ts` | B-D | 2 | L76：summoned dive honours its visible band, including the exact early/late side step | 按上表 D 族转录；不承担现行数值快照。 |
| 201 | `ashen-tidal-summon-presentation.test.ts` | B-V | 1 | L18：真实未命中召唤不用假脚下圆或玩家准星；真正水葬和浮灵自发警示保留 | 按上表 V 族转录；不承担现行数值快照。 |
| 202 | `ashen-tidalwidow-moon-spear-floor.test.ts` | B-D | 2 | L30：同一正式入场，横压的旧安全假象、枪口附近的旧红区假象，以及外翼侧步都有对照 | 按上表 D 族转录；不承担现行数值快照。 |
| 203 | `ashen-tide-audio.test.ts` | B-S | 1 | L83：相同的首印已经响，V 雷枪后真转相取消末浪和潮眼，无预播；静音保持、友效关闭照响 | 按上表 S 族转录；不承担现行数值快照。 |
| 204 | `ashen-tide-ferry-route.test.ts` | A | 6 | L105：盐闸同一真档：三敌水镜与一精英灯舟都可首通；只有真搭船才留故事，不加奖励 | 全程任务／奖励、渡船支线标志只由实走写入、重跑不重复发；不保 v2 敌人数。 |
| 205 | `ashen-tide-opening.test.ts` | B-D | 2 | L98：a real phase transition after the first pulse cannot turn a forecast into an opening | 按上表 D 族转录；不承担现行数值快照。 |
| 206 | `ashen-touch-hotbar-press.test.ts` | A | 4 | L16：queues one edge at physical second-finger press, not at modern or older touch click | 移动第二指同步技能、WebKit 尾随 click 去重、鼠标／键盘无障碍、空槽及药剂边界必须保留。 |
| 207 | `ashen-town-quest-guidance.test.ts` | A | 2 | L81：swordsman 灰港织沫不发第三章；舆图到沉月水都才可接 | 同一城镇任务前置、交付／旅行与冷读；显示触控还是键盘提示必须由实际输入决定。 |
| 208 | `ashen-town-sword-locomotion.test.ts` | B-V | 2 | L24：守火庭真实走停：双向低步、停/顶墙均直立，不以静帧在地上滑 | 按上表 V 族转录；不承担现行数值快照。 |
| 209 | `ashen-trial-imprint-readback.test.ts` | A | 5 | L38：swordsman 实触发 | 真触发、实练反馈及正式选择不改写；重放对照需迁旧控制。 |
| 210 | `ashen-uncastable-flask-queue.test.ts` | B-F | 2 | L40：真炭窑，满血空饮不能吃掉同采样挑招；晚一拍仍被柴刀和真飞箭反制 | 按上表 F 族转录；不承担现行数值快照。 |
| 211 | `ashen-vestry-double-cut.test.ts` | A | 1 | L82：第一刀站桩、第二刀踩回，各扣原23；读第二挥再按L→J才能真正格反 | 混合：冻结触屏存档哈希、房间和真实 Campaign.load 是绿的；旧 L/J 搏斗轨迹单独迁。 |
| 212 | `ashen-vestry-second-beat-space.test.ts` | B-D | 2 | L50：同一首访 sword：读完两真刀、短回击得果，蛾仍随后俯冲 | 按上表 D 族转录；不承担现行数值快照。 |
| 213 | `ashen-ward-accessible-receipt.test.ts` | A | 4 | L24：实际施法给余量，首次真完全吸收才给短确认；真实过期收据不反复写 | 战况播报无假吸收、同一条不能重复写、时限与暂停行为；过时的第六槽不构成归档理由。 |
| 214 | `ashen-ward-axes-readback.test.ts` | B-K | 2 | L22：真V全吸收：横向早出针、纵向早布栏，HUD 按真实选项且不声称已击中 | 按上表 K 族转录；不承担现行数值快照。 |
| 215 | `ashen-weapon-stance.test.ts` | B-F | 1 | L25：按住重击后点轻击才快拔，松重击不叠第二招；快/蓄力松手仍分开 | 按上表 F 族转录；不承担现行数值快照。 |
| 216 | `ashen-winter-well-ring-origin.test.ts` | B-D | 2 | L61：反向牵引正在咏唱的浮灵，环仍由同一风起点击中、不是脚下的新位置 | 按上表 D 族转录；不承担现行数值快照。 |
| 217 | `ashen-winter-well-withdrawal.test.ts` | B-D | 3 | L16：真实潮井绕过近团向空道侧退，寒井才留在让出的地面；只侧退仍吃两招 | 按上表 D 族转录；不承担现行数值快照。 |
