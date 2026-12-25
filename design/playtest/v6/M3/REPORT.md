# V6-M3 · 动作与首领换相｜验收记录

基线为 M2 交接提交 `dc3b4f65a6da9ece4a3ef65d3d5b26f71686447f`。其正式入口包 `game-DxQ8wkhj.js` 的 SHA-256 是 `5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f`。这里不把 M2 早一轮的 PNG，当成这版或 M3 的新截图。

## 12 个可重复的真实换相入口

从已玩到首领房的离线旧档出发，通过正式 `Campaign.load`、普通移动/普攻/已装配技能及药瓶，打到押血点前。调用游戏本身的 `CombatSystem.checkpoint`、`Campaign.saveCheckpoint` 保存；新建另一个 Campaign 冷读，再从快照凭真实按键第二次打出同一场的二阶段事件。不写人物血量、战斗阶段、敌人 AI 或演出事件。这里的“实战数据”指游戏本体的战斗推进，不指 Chromium/WebGL 渲染或真人操控。

| 首领（内部定义 ID）| 存档时 HP / 上限 | 原阵容开战→换相 tick | 冷读后→换相 tick |
|---|---:|---:|---:|
| rootwarden | 983 / 1450 | 312 | 98 |
| bellsaint | 1464 / 2050 | 267 | 83 |
| tidalwidow | 1919 / 2750 | 254 | 71 |
| frostking | 2462 / 3450 | 274 | 82 |
| sunbeast | 4556 / 6953 | 414 | 76 |
| ringless | 3549 / 5650 | 586 | 109 |
| frontier_night07 | 3629 / 4894 | 490 | 127 |
| frontier_night17 | 3851 / 5302 | 449 | 110 |
| frontier_night27 | 3708 / 5710 | 477 | 117 |
| frontier_night37 | 4107 / 6118 | 428 | 100 |
| frontier_night47 | 4820 / 6526 | 457 | 77 |
| frontier_night57 | 5599 / 7138 | 603 | 193 |

每 tick 为 1/60 秒引擎输入，不能把 tick/60 当作屏幕上的墙钟时长。详见[12 道实战轨迹、按键、命中和原始哈希](baseline-prep.json)、[按键生成与冷读脚本](phase-prep.mjs)。五个军主入口与日炉主线进入路径的[出处和各房间推进方式](marshal-rooms.json)都有记录：为快速到达军主房，建档阶段曾调用正式 Campaign 收据/下一房接口，不声称这些前置副将都由我们的输入实击清除。进入首领房后及所有降血/换相由实际战斗计算完成，不接触玩家自己的浏览器存档。

## 首轮抓到的真实回归及复验

首轮所有首领都切到 `phase=2`，但单看这个字段会漏问题：**钟圣、潮寡妇、寒骨王、无环王**四条老式 AI 路径没有进入演出，没有近景/静场时钟，也没有发出冲击音效事件。保留[第一轮固定输入结果](intermediate/before-classic-branch-fix-prep.json)和[第一轮机器墙钟样本](intermediate/before-classic-branch-fix-native-wall.json)，不是通过换夹具修绿。四条路径接回同一演出入口后，同样 12 个存档、同样的事前按键、同样的原生越线 tick 全部复现。对照[冻结基线](baseline-native-wall.json)、[候选数据](candidate-native-wall.json)、[独立输入回放](candidate-prep.json)、[逐首领/动作交叉校验](evidence-summary.json)。

Air 实际 Node 单调时钟以系统定时器推进十二场本体战斗；用了游戏相同的显示帧积欠/步进预算，候选 12 场实际观察到三段、0.25 起速、1.12 峰值、在越线后第 21 个输入 tick 出唯一冲击声音事件，以及玩家 HP 在演出内不变。[实际调度器](measure-wall.mjs)同时记录前后相邻的计时区间，避免把离散采样当微秒精度。这里测量 **CPU 演出时钟和事件**，不是台词已经看清/声音已经听见/显示器真在 60 FPS。本次修复后的观测范围为 1499.582–1500.540 ms；常规战斗时钟在这段墙钟内推进约 0.765 秒。

![12 个真实冷档的换相实际 CPU 时钟（数据图，不是游戏截图）](phase-clock.svg)

## 动作输入与战斗前后对齐

三条独立实战流各留 250 帧角色状态、真实技能开销下的动作帧、落地/接触/伤害、物理按键边沿：十怪守卫（[前](baseline-motion-input.json)、[后](candidate-motion-input.json)），巡烬剑士根庭六连接鼠标右键重斩（[前](baseline-blade-input.json)、[后](candidate-blade-input.json)），已合法习得/装备墓陨的窑房剑士离地后真实坠击（[前](baseline-dive-input.json)、[后](candidate-dive-input.json)）。三条的 750 帧动作、位置、高度、生命与所有记录的攻击/命中事件一一相同。守卫在 tick 18 开始闪避、40 起跳、65 与 71 两次砸中敌人；根庭剑士于 tick 91 进入第四段、140 进入第六段兼确认击中、194 进入短按右键重斩的有效帧；窑房剑士 104 起跳、134 释放墓陨、142 落地，152 命中真实目标。此层证明动画处理没有把游戏动作和伤害“改得更容易通过”；不替代像素验证。用 [按键表](motion-pattern.cjs)、[重放](motion-input.mjs)、[校验](coverage.mjs)可逐项复核。

独立的[12 只首领及三处实测反事实核验](PHASE-CUES-QA.md)、[真实首招/无假红/真实重刀事件](independent-phase-contacts.json)另证。区分三类图形与证据：玩家/首领运动和真实游戏键位配合[双 ActorView 动态检查](gates/actor-motion.json)，重招[实际画笔提交与规则](weapon-smear-behavior.json)，以及白描边的[真正离屏 GPU 取色](enemy-contact-raster.json)；它们不代替下文的 Chromium 最终画面。十二场均好了不等于所有设备从不卡：额外安排[三次约 173ms 真实暂停](candidate-native-hitches.json)后，十二场均完整三段且只出一次冲击事件，但 CPU 的第一次采到结束范围扩大到 1.473–1.632 秒，超过理想画面间隔时结束动作有可能不可见。此为故意阻断的压力例，不代表正常硬件 FPS。

## 画面、墙钟与工程门禁

- [原始记录、逐 PNG SHA、相机、帧时间与渲染器](browser-proof.json)。实际在 Air 以临时 Chromium、Phaser 4.2.1 WebGL/SwiftShader、1280×720 标准 HUD 摄取：冻结 M2 为 **82 张**，首轮 M3 为 **87 张**，合计 169 张。五组各自无外部请求、HTTP 错误、脚本错误或 shader 错误。原图与 JSON 共存；[运动](motion-contact.jpg)、[武器](blade-contact.jpg)、[坠击](dive-contact.jpg)、[寒骨王](frostking-contact.jpg)、[赤冕军主](marshal4-contact.jpg)的拼图均由这些 SHA 验过的原图拼接。使用软件 WebGL 与受控取帧时钟，不是 Apple GPU 帧率/物理屏幕显示测试。[采集器](capture-evolution.cjs)、[重放说明](BROWSER-REPLAY.md)、[拼图](make-contact.py)和[索引](index-visual.mjs)。
- [原图 1:1 局部和同一裁切框坐标](action-details.json)（[PNG](action-details.png)）可避免 320px 拼图掩盖小差异。首轮 blade 使用真实根庭旧档，其选项为 **战斗特效关闭、减弱闪烁开启**；54 张剑士原图只能验退化时仍有持刀/动作，不算「高对比武器弧线已看见」。守卫、墓陨使用效果开/减闪开，这是新档出厂选项，不是手动取消减闪的最强效果。原轮前后相同标签的屏幕帧受绘制积欠影响，允许相邻 tick 偏差，不称全是精准配准；只有前述 750 个本体输入状态逐条相同。
- 起跳的[浏览器实帧与真实 Sprite 比例](spring-browser.json)：墓陨剑士起跳在两版均是 `t=1.7667s`、同相机同一格美术、落脚世界坐标相等，实际 scale 比为 **0.880 × 1.140**；落地首个接地格同美术实测 **1.160 × 0.860**（两版首帧 t 相差 1 tick），约五个显示步之后回到 **1.000 × 1.000**。脚边原有的火焰会遮掉一部分角色，不把几何变形等同于任意画面下肉眼都能看清。
- 寒骨王与第五名军主都从真实输入打入二相；可在「before→onset→push→shock→quote→release→restored」的七张实拍中追踪镜头。原图旁读数：绝对变焦从 1.12 到 1.2544，再回 1.12，即相对于战斗镜头推进了 **12%**，与图样中的环/色温一起出现。两个 quote 原帧均为转段后 0.7833 秒，旧版台词被真正的 DOM 首领血条挡住，无法完整阅读，**不能签收台词表现**，已交修复。没有把几何/着色器命令当作“玩家看得清”。
- 首轮不改时钟的真实 rAF 模式：同一较早冷档与按键，在两版各两场的四次试跑都没有打入二相。[执行器收据](combined-browser-run.json)因此如实为非零；这些试跑无法证明显示器上的 1.5 秒。后备复验用的两个冷档由真实攻击穿过血量阈值、AI尚在一相时用官方接口存下，冻结前后两版独立得到完全相同的 bytes；冷读后不按键即首 tick 真的换相，21 tick 有冲击声事件。详[掉血、命中、哈希和重新冷读](candidate-threshold-provenance.json)、[生成脚本](last-contact.mjs)。后续自然墙钟复拍与修正版本号须另外记录，不能覆盖这四次失败。
- **首轮而非最终**包是 `game-Dy7RMmLv.js`、SHA-256 `7bf3cfedf8c1d4dadc1b37c7ac50aa510d6585a43ee68731b3a32ca220a52cc3`，当时行为 346/346，默认全量 1,960/575/5（exit 1）；这版的 169 张不能冒称是下一版的逐像素画面。两件历史 RSI 和工程/输入指纹见[正式新旧构建对账](gates/portrait-first-frame-build-delta.json)。

## 最终集成实机：422b165d（结果含一项未通过）

同一台 Air、同一个本地无头 Chromium 进程、隔离的临时游戏档。实际加载 `game-DMON2zuq.js`，每项都按响应 bytes 验证了 SHA-256 `422b165d9e2d1023ffc4d56dbdc9ec5396b6df1de6ed7278e12f912ff1daddb5`。未使用个人档、未联网取素材、未上传原图。12 项均无 HTTP ≥400、跨域请求、JS 异常或 shader 错误；执行器 **11/12，exit 1**，唯一未过的是下文寒骨王的自然冷载长帧，不用可复现的 CPU 结果遮盖。[本次各项原始收据](focus-422b165d9e2d/run.json) · [不覆盖旧图的限定脚本](verify-focused-release.cjs)。

| 检查 | 原始测量 / 限度 |
| --- | --- |
| 390×844 手机，首次真的进战斗、无遮罩 | [逐夜军主](focus-422b165d9e2d/portrait-marshal.json)、[钟哨](focus-422b165d9e2d/portrait-guard.json)均首个非 inert 的游戏布局观测就有完整 `x0,y211,390×405.109` 可视区（48.0%）；从首个 play 到正确画幅测得 **0 ms**。原构建曾等 100.0 / 116.4 ms。首个游戏布局与最终实玩帧可签，并非这时用户已经看到战斗像素：保存 16+22 张合成帧中，军主最接近的 +9.3ms 仍是加载页，钟哨 +5.6ms 仍是99%加载；钟哨第22张才确有场景，军主这16张都是加载/过渡。两个 settled 均是实玩画面，但不拿它们冒充第一帧。 |
| 首领台词和核心姿 | [寒骨王同相位原图](focus-422b165d9e2d/quote-frostking-quote.png)与[军主](focus-422b165d9e2d/quote-marshal4-quote.png)均为真实换相后 `t=0.783333s`、画到的 Text alpha=1。独立读片能读全「谁写的归令？」和「开炉，把名字烧掉。」（含标点），也分辨了寒骨王侧边的冷白断旗、军主向外打开的炉门。台词与最近实际 DOM 控件分别间隔 **28.66px / 6.01px**（军主合格但紧）；前后测了各五帧（draw、break、quote、return、restored）。见[寒骨原始盒和轨迹](focus-422b165d9e2d/quote-frostking.json)、[军主](focus-422b165d9e2d/quote-marshal4.json)。 |
| 军主，浏览器不改时钟 | 真冷档、零输入。[真实 rAF 轨迹](focus-422b165d9e2d/natural-marshal4.json)观察到三段和一次真实冲击事件，演出内玩家血量 772 不变。首见到清除 **1433.3ms**；两端取样得到可证范围 **1416.2–1583.4ms**（不是“恰好 1500.0”）。 |
| 寒骨王，浏览器不改时钟 | [真实失败轨迹](focus-422b165d9e2d/natural-frostking.json)确实跨阈值并出一次冲击事件，但 SwiftShader 的两个观测间隔 **2283.3ms**，画面采样从 draw 直接到清除；首见→清除 2449.9ms（只能界定 166.6–2466.7ms）。**不签收本次冷启动的平顺性**，卡顿原因未定位。不把动作受控原图、CPU 时钟或另一场的成功替代这次测量；没有测原生 Apple GPU。 |
| 刀光、剪影和真受击 | 同一存档/同一真实键位做 6 场共 81 张完整 PNG。三列分别是「关特效」「新档默认：开特效+减闪」「完整：开特效+不减闪」。[原图 1:1 五行对照](focus-422b165d9e2d/effects-reading-sheet.png)、[配准误差和像素差](focus-422b165d9e2d/effects-comparison.json)、[真实键位采集脚本](capture-fx-pair.cjs)。5 个固定标记下共 10 个有参对照，9 个同游戏 tick、同原画格，脚点与相机投影差 ≤1px。另 1 个（第六刀的关效果版）同游戏 tick、脚点、原画，但相机差 4.59px，标为“近邻而非严配”。两个独立读者均能在默认与完整模式认出守卫灰蓝剪影（拥挤场面不能数清所有残像）、挑空第四刀贴刀的细金边和重斩逐色的扇形宽刃；第六段命中中心在完整模式很亮，会遮住手和部分白边，默认减闪更清楚，关效果不出现宽弧。全局选项也改变火星/闪光，不把区域所有像素差都归武器涂抹。 |

逐项独立视觉读片见[读图签收及局限](PHASE-CUES-QA.md)。

**工程门禁。** 最终 1,812 个源码、资产、用例与证据输入，门前/门后的指纹均为 `da3848c0b8ee46e712872c64152f108f228f30f3f6e320152a3e0c068526fc5b`；见[门前](gates/frozen-inputs.json)、[门后](gates/frozen-inputs-after.json)、[执行环境](gates/environment.json)。[`typecheck`](gates/typecheck.log)、[`assets:check`](gates/assets-check.log)、[`build`](gates/build.log) 都是 exit 0。[45 文件专项](gates/m3-behavior.json)：**354/354**。默认 [`npm test`](gates/npm-test.log) exit 1：426 文件，2,548 条，**1,968 通过 / 575 个既有 v2 失败 / 5 个旧条件跳过**；较 M2 净增 61 绿，零新增失败、原绿回退、删测或新跳过。详[逐例差异](gates/suite-delta.json)与[迁移理由](gates/phase-contract-migrations.md)。BGM、实际冲击声听感仍须 M4；该阶段全程静音。
