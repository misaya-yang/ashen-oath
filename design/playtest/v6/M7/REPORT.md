# V6-M7 · 一套五部位行装，六种四件战斗效果

**实机验收：** 同一台 Air、一个静音临时 Chromium，20/20 个测试场景通过；34/34 张原图与现场记录的 SHA-256 对上，20/20 次载入的生产 JS 字节与指定版本一致。没有页面异常、网络错误、游戏域外请求或误用真用户档。无声录屏环境不用于试听，按帧重播不测硬件帧率。

**先看真画面：** [新旧装备台，含手机署名详情](release-c0fa0e58ce79/equipment-layouts.jpg) · [六套前后对照 1/2](release-c0fa0e58ce79/field-pairs-01.jpg) · [对照 2/2](release-c0fa0e58ce79/field-pairs-02.jpg) · [按游戏摄像机坐标裁出的六个局部](release-c0fa0e58ce79/field-details.jpg)。全幅图没有画标记；拼图只缩放、裁切、加图注。[所有原图及逐案记录](release-c0fa0e58ce79/) · [源图、坐标与裁片哈希](release-c0fa0e58ce79/plate-sources.json) · [独立重算出的实机结果](release-c0fa0e58ce79/verified-summary.json)。

## 前后版本与证据口径

- 前态为 M6 提交 `04aff415159f268f750bf1aa7319176dcaf9958f`。[原版源码 / bundle 指纹](baseline-origin.json)，不是把新开关关掉来拟造前态。终包 `game-CjYM1z6G.js` SHA-256 `c0fa0e58ce798889279314b8f748784b1ff184f4cd2ac369a72b8c924dc52071`；[冻结产品源](gates/frozen-production.json) SHA-256 `4ae01d7624d4b6d7bf0ff98c6c59f0c27f7da8c53d570642a41b24d6a5147412`。其间另一提交只加了 M9 规划文档，没有产品代码差异。
- 四件并非手填：用六章结束的 Lv19 法师档进标准游戏，付费买装备、锻造，64 次实际挑战地窟首房，1,253 个真实记账击杀，未阵亡；回镇退出下一层，保留六套各四种不同部位。由同一母档切职业、入图，生成 6 张四件存档及同房三件对照。[购买及击杀/掉落账](earned/provenance.json) · [三件脱下的实物与哈希](earned/three-piece-controls.json) · [还原过程](reproduction/earn-loadouts.mjs)。这是自动化按键的真实游戏逻辑，不是人手实刷的说法。
- 另从 M6 原生档在空签刻印所走 3 房（各 11、13、2 笔真击杀），亲到空契书位置调查，回城向九枚领取**未刻之戒**。二次申领被拒；它不是商店出售的归途指环。[输入/交付记录](earned/last-signer-receipt.json)。千户甲来自另一份真正付出余铁和烬魂的旧档，七职带付费锻造/换装页的旧档也分别保留。[独立原档来历和战力](independent/m6-baseline.json)。
- [逐帧四件输入锁档](keybook/final.json) · [旧版复用相同键谱](keybook/m6-identical-inputs.json) · [署名银刃+三件普通掉落的四件钟波](keybook/signed-vigil.json) · [有效回血、返气和非斩杀回响的取样选择](qualified-opportunities.json)。每套覆盖 0–4 个中性入场偏移；代码版测量、浏览器实画与独立肉眼判断分开记录。390×844 的工作台用实际触控事件点选；手机画幅战斗沿用同组键谱以保证因果对照，不等于在实体手机上测试触屏格斗速度。房内未伪造伤害、资源、命中、掉落或事件。
- [装备台审查](GEAR-WORKBENCH.md) · [23件署名物与传奇真实效果](STORY-RELICS.md) · [六种套装规格与二次效果边界](SET-MECHANICS.md) · [双轨迁移与商业账本 / 3、4件冲突](ledger/MIGRATION-AND-SET-QA.md) · [独立跨职和存档权益复核](INDEPENDENT-QA.md)。

## FR-M7.1 · 署名物并入五槽

B 行囊和锻造走同一五部位工作台：武器、衣甲、护腿、战靴、护符。原有的主线署名物成为同一系统的可穿物，可筛选、强化、洗练副词条；身份/固定传奇不会被洗掉。旧档若有一件已穿的同槽随机物，其原有署名收益随该实物穿脱，而非暗留第六槽。不能用「摘下护符后总血一定更少」来判旧档：既有饮烬誓印有生命代价，须在同职业、同页、同誓印的上下文比较。

**浏览器里真正购买过的装备：** 同一份 M6 守卫档在旧版 B 键先开独立行囊，再另开五槽遗物；新版 B 键直进五槽。6 件随机遗物保留、12 件已拥有的剧情署名归位，无新增购买。告解银刃换掉的仅是武器一格；实际强化铁 32→30，+0→+1，再洗练尘 14→10，产生新副词条，固定金效仍为 `bell_verdict`；真实刷新后仍是一把银刃（总数 18，署名 12），两套原换装与饮烬誓印不变。[桌面实机账单](release-c0fa0e58ce79/after-paid-bell_blade-desktop.json) · [强化后原图](release-c0fa0e58ce79/after-paid-bell_blade-desktop--forged-and-rerolled.jpg)。

[390×844 千户甲实机](release-c0fa0e58ce79/after-crafted-hinge_mail-phone--signed-details.jpg)由真实触屏点击，文档无水平滚动，详情需纵向浏览；其对应原档没有随机遗物，不能据此声称手机端重新走过全部强化/洗练流程。五件独特效果都通过真实 UI 查看：银刃破招 −1.5 秒、拂晓重击 +34%、测潮星盘 +32% 资源、千户甲破招 −1.8 秒，以及[未刻之戒破势/低血增伤 +32%](release-c0fa0e58ce79/after-signet-blank_signet-desktop--signed-details.jpg)。

## FR-M7.2 · 真实操作后发生了什么

下表列冻结前已注册的零偏移**原生战斗回放**，不是拿静帧数值充作可听/可见验收。只有敌人真实遭遇、有收益才记；无额外凭空伤害。时间线既记录物理帧，也记录游戏世界时钟，顿帧会分开二者。

| 四件 | 原生操作和后果，桌面/手机实画另验 |
|---|---|
| 续火 | 剑士按住右键释放蓄力斩。留下约 3 秒的地面焦痕，六笔火场脉冲；目标在圈外不应强吃六次。 |
| 守钟 | 守卫 K 真格反生钟波；额外的混搭档把实际掉落武器换成已购告解银刃，同样凑足四件，进入真实战斗。 |
| 穿廊 | 精准翻滚→原脚点留影→约 1.2 秒后爆裂；合法耗气后返 12，原本满气的第一次实测则实领 0。 |
| 镇祷 | 挑战日轮炉场击破精英，冷却中的普通技被直接重置；受伤、无禁疗窗口时实际回 82.3，生命上限 823。较早受禁疗的分支只清 CD、不强补血。 |
| 星律 | 元素师用已装备技能触发真实元素反应，追发同源闪电星矢；原样本中星矢另打 24。额外 0.6 秒作用于技能冷却，不是令所有闪避/格反 CD 也缩短。 |
| 破军 | 法师真实 Boss Rush 的血月下，原命中 169、延迟追伤 42 且 Boss 仍活（25% 折为整点）。不把残血封顶或同回响二次递归计作额外输出。 |

**实机配对，而非截图推演伤害：** 同一旧档字节、0 帧起步、同一组物理输入，M6 与 M7 六对留样物理帧分别严格一致：85 / 174 / 140 / 318 / 95 / 643。M7 的首次回执在客户端观察到的帧比输入步号大 1，这是按键影响“下一次更新”的采样约定。17ms 量化可能让一次 0.24s 效果按游戏日志显示约 .233s。玩家默认特效开启、降低闪光开启。更换手机或异种装备的补充样本不冒充完全相同的对照。

| 浏览器真场景 | 观察到的结果 |
|---|---|
| [续火](release-c0fa0e58ce79/after-combat-hearth-desktop.json) | 真实蓄力招 `sword_crescent` 后发出一次 `resonance`；6拍按当时站位在多人间共结13笔伤害。不是13次发动。 |
| [守钟](release-c0fa0e58ce79/after-combat-vigil-desktop.json) | 一次原生格反，波刃覆盖4敌，实伤145、145、166、185；另换成署名银刃作为第4件，同输入确实[触发4个范围接触](release-c0fa0e58ce79/after-combat-vigil-signed-desktop.json)。 |
| [穿廊](release-c0fa0e58ce79/after-combat-gale-desktop.json) | 真身离开原脚点，2.983世界秒留影炸中3敌（135＋183＋183），实返12。[390手机画幅](release-c0fa0e58ce79/after-combat-gale-phone--active-field.jpg)同键结果相同；[少穿一件](release-c0fa0e58ce79/after-combat-gale-three-desktop.json)同帧无该场、二次命中或返气。 |
| [镇祷](release-c0fa0e58ce79/after-combat-reliquary-desktop.json) | 精英实际崩势，`cinder_slash` 此时被重置；回生82.3/823，地面仪印不额外造成攻击伤害。 |
| [星律](release-c0fa0e58ce79/after-combat-astral-desktop.json) | 真实已装备技能的雷元素反应生成一枚真实雷矢；拖过多张快照再命中，额外实际伤害24，不拿原技能命中冒充。 |
| [破军](release-c0fa0e58ce79/after-combat-breaker-desktop.json) | 真实血月时法师两次不同的原招各产生一次回响：169→42、181→45；前一次 游戏帧 643 看前奏，652 首次实收回响。 |

**像素上能分辨多少？** 续火的三道炭红折纹最容易在第二拍看出；穿廊青绿留影的位置和真身已经分开，但狗与角色遮住上半身，不宜承诺每帧看见完整的分身。守钟金色椭圆会和格盾、脚环与预警交叠；镇祷地印也可能被支路路标文字盖住。树根间的破军斩迹最难辨；手机长武器名在窄槽有省略，完整详情可读，契铭需下滚。这些场伤回血的归属需要和真实事件对账，不是从一个光圈“看出”数值。详见[独立未参与美术实现者的读图意见](INDEPENDENT-QA.md)。

## 两处真实回归，而不是“测绿了就算完成”

- 破军暴击计数最初在换房时暗中归零。独立检查保留了旧版、新版和完全相同的三组过门输入：军主车轮 4、普通地窟 11、无尽 3 个暴击现在均随尚未中断的连击延续；上一房没有把火场或飞矢一并带过门。回退、死亡和断连不赠送计数。[修前](independent/rsi-before-cold.json) · [修后，67/67](independent/rsi-after-cold.json)。
- 同族普通传奇和署名传奇共用了家族文案，拂晓的实战 34% 一度显示成 26%。最终画面要求核对每件真值，不能只凭金色标题签收；普通装备仍保留原有的普通说明。21 套旧配装页、七职实配和未穿戴时的基础值另有[原账本回归](independent/final-pages.json)。

## 工程门禁

| 冻结后在 Air 实跑 | 结果 |
|---|---|
| TypeScript / 本地资产 / 生产构建 | 三项 exit 0；[typecheck](gates/typecheck.log)、[assets](gates/assets-check.log)、[build](gates/build.log) |
| 专项与关联行为 | [94 个文件](gates/m7-behavior.json)：759 通过、0 失败、4 个既有条件跳过；exit 0 |
| 默认、未过滤的完整 `npm test` | [451 个文件、2733 条](gates/suite-delta.json)：2153 通过、575 项历史 v2 失败、5 项原有条件跳过；**exit 1，本里程碑不称全绿**。 |
| 同口径 M6 对照（2098 / 575 / 5） | 新增 55 绿，旧绿回退/新增红/未解释删除/新增跳过均 0；5 条用户要求改变的旧规则保留[逐条迁移对照](gates/legacy-links-migrations.json)。 |

1,959 个测试/源码及读取的固定输入前后一致（`4a9dee7736c5f1a4ba9c219abb46612afc647c3238f9c4d94e1cc40777b48842`）。[原始全门记录及复核入口](gates/README.md)。存档迁移和六机制在该 SHA 可交；清零 575 个旧失败属于 M8 的最终交付，不在 M7 偷作已完成。

## 重现

`reproduction/scene.mjs` 只依赖仓库已有工具，对生产 Campaign、CombatSystem 与 InputController 进行重播；浏览器脚本不借此改实机存档、HP 或战斗世界。档案/回放脚本集中在 [reproduction/](reproduction/)；画面计划可执行 `node design/playtest/v6/M7/reproduction/capture-m7.cjs --plan` 查看。截图只在本地报告目录留存。

1. 从旧提交 `04aff415` 和本阶段冻结提交各取一个独立测试副本，按项目 lockfile 与 [工具版本](gates/environment.json) 生产构建；先核对新旧 `build/app/game-*.js` 的字节，未命中原 SHA 则不作同发行物复验。
2. 在没有历史实机结果的**测试副本**运行 `M7_PREVIOUS=<M6仓库> M7_ENTRY_SHA=<上述新包完整SHA> PLAYWRIGHT_MODULE=<本机playwright-core> BROWSER_EXECUTABLE=<隔离测试Chromium程序> node design/playtest/v6/M7/reproduction/capture-m7.cjs --final`。脚本只绑定本机 8100/8101；同一发行物的既有证据目录不会被覆盖。无需登录或云素材。
3. `python3 design/playtest/v6/M7/reproduction/release-audit.py design/playtest/v6/M7/release-c0fa0e58ce79` 可重算原图校验、套装实收与逐例断言。以 `plates.py` 和同一参数可从现有照片生成拼图；它不改原图。
