# 停更 Web Pro 草稿：取舍与实机核对

原工作区在 `9347ccd` 上有 49 个已跟踪变更，另有 21 个未跟踪条目（含目录、node_modules 链接）。以 `e5a85f2` 为接受分支基线，按功能摘取，不覆盖原工作区、不整包合并。

## 已接：赫尔礼拜堂，以及一个房间标签错误

- 将 Web Pro 的 **1420×720、124,720 B** 原创 WebP 用在 `d_rootcourt_chief`。炭径、炭窑和城镇不加载它。原始文件散列、裁切与完整提示已按原作者记录保留；见 [来源](../../../../LICENSES/herl-rootcourt-stage.md)。
- 从原 `roomPaintings.ts / Backdrop.ts` 取礼拜堂映射，以及“先写当前房间，再走单幅画提前返回”的顺序修复。不取重染整章的色带，复用当前已有的世界坐标光层和前景树根 1.09、1.12 两档视差，保留走线、敌方预警、人物缩放和闭塞遮挡。
- [同位置的新旧画面对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-pro-harvest/chief-AB.webp)：通过 Continue 读同一份本地测试用首领存档，用 D 真移动。两侧均在模拟 2.4667 s，赫尔 1450 HP、脚点 (344.87,445.41)，三连斩真前摇和 `tell-melee`；玩家脚点 (492.29,445.00)、215 HP。旧版仍是普通红森林，新版能看到祭座、石肋与包住它的根；无新增提示圈。
- 单独新配置读取炭径及铅封衣室，均未请求礼拜堂图。礼拜堂访客启动/标题零请求，首次进入才请求一次，保存回标题后纹理释放。原本铅封衣室的 `ash:paintedRoom` 为空，现为 `d_belltower_vestry`。这些读数及退出状态都在 [native.json](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-pro-harvest/native.json)。采用浏览器虚拟时钟对齐动作，没有把截图测试当 FPS 结论。

## 明确不采纳 / 暂缓

|Web Pro 文件组|判断|
|---|---|
|`firecourt-stage.webp`、`town_sanctuary`|市集原画本身可用，但整幅替换会丢掉当前守火庭的动态火盆、远景与明确的中心地标；不为“更换数量”换图。|
|`EvraTown.ts`、`evraPractice.ts`、`Evra.tsx`、story/world/Campaign/Runtime/Scenes 与 Evra 两张图|新增另一套引导、奖励、剧情状态与训练流程会重复现有提灯人伊芙拉；不覆盖她的当前职责。|
|`App/HUD/Panels/CombatHotbar/TouchControls/Title/ProfessionBook/ProfessionSelect/Skills`、`controlHints.ts`、`field-guide.css`|不是独立皮肤改动。依赖旧的七职业/快捷键目标、Evra 路线或课目状态；不回退现有改键、焦点、六路职业技衔接。|
|`ImpactVfxPool / Soundscape / castDrawing / SkillSpectacle / PaintedFlightWake / starterSwordSignatures / skillChoreography`|第一轮已接并实测一线潮和引炉柱。Pro 当前 castDrawing 与现行版仍有 43 行差异；不能原样覆盖已经验证的剑头接触、空挥、风切或新的数字字图。|
|`fieldDrawing / weaponCharge / awakeningBeats / paintedPoint / enemyGesture / weaponGeometry / mageRig / ActorView`|“蓄在手上”是有效方向，但依赖整套新坐标、身体变形和各招分支；贴在现行手部、转身与世界接触上不是安全的单文件替换。也不回滚当前活怪实体显示。|
|`EnemyDirector / Foes / execution / combatBalance / skillCost / CombatSystem / Effects / model` 及 `encounter-evidence.json`|大部分同时调整组队 AI、停顿、处决输入成本或时序。原始数值来自 `9347ccd`，不当成今日版成绩；保持现行时间、冷却和已确认的反击。|

礼拜堂独立提交的验证：typecheck、production build、395 项资源校验；v3 **337/337**。v2 与前一版均为 410 通过 / 723 已有失败 / 5 跳过，没有新失败。未把所有素材拼成新版本，也未把此小型对照当整部游戏美术验收。

## 另取：让墓廊弩手的箭从画面上的弩口出发

Pro 找到了一个真问题：早期章节敌人的通用弩手骨架被误用来计算墓廊专用弩手的箭矢起点。只摘了这个定位，不合并整份 `ActorView` 或敌人 AI。

- 从全新标题界面点进墓廊、选择守卫与标准难度，再用 D 走进射程。第一发是同一名弩手、同一招 `vault-marksman-strike`、同一 `vault:actors` 第 35 帧、同一模拟 2.8167 秒；弩手脚点、朝向、玩家位置和瞄准终点逐项相等。采集的是实际弹体释放事件，不是绘制一根示范箭。
- 旧版弹体从实际绘制弩口上方 85.20、右侧 17.09 个世界像素飞出，合计 **86.90 px**。改用正确图集后，原渲染层还会把射击帧当近战出刀一样旋转、压扁。保留准备和收招动作，只让画好的发射帧按原几何显示后，**偏差为 0.00 px**。对应 [两张同帧实机图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-pro-harvest/bolt-origin-AB.webp)（红圈是真实弹体起点，青圈是画出的弩口；右图为同心圆）与[原始坐标](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-pro-harvest/bolts.json)。
- 两个实际战斗系统测试分别从左/右靠近，核对镜像方向、发射点和目标。修正真实起点会修正弹道；没有调整射速、伤害、AI 选招、命中停顿或存档。测量比较的是这一发，不推广为全职业手部对齐率，也不是 FPS 测试。
- 新增两项后 v3 **339/339**；TypeScript 与生产构建通过。v2 与基线的 723 条已知失败逐项相同，410 通过、5 跳过，没有新增失败。
