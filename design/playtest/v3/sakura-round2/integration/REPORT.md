# 实玩反馈：人物、背景、遭遇、城镇与键位 · 整合验收

本分支基于上一轮已提交的 `78dfff4`。整合生产构建 `CmzL0s7g`；没有为截图改血量、跳过战斗或替换正式游戏入口。

- **画面**：常态镜头拉近至 1.25×，面对分散敌人或首领会拉开；没有改人物碰撞体、刀口位置和伤害。城镇的地面和远景拆开，脚下投影、场景明暗和近景保留自己的层次。不是所有地图重画，也不是 FPS 跑分。
- **遭遇/城镇**：四类有不同进攻和反制方式的敌人进入区域编队，六章各有调整；只在部分稀疏房间加兵，开始新远征才启用，避免把正在走的房间换掉。灰港、沉月、霜骸共六张独立人物像，各自有实际不同的备战服务，保留原任务和商店锻造能力。
- **活怪透明修复**：相同真实无尽房键序、95 个采样帧、各 706 个正常存活且已入场敌人样本，基线最低不透明度 47%，其中 76 个低于 80%；候选最低 100%，低于 80% 的样本为 0。重叠改描玩家轮廓，不让敌人变成半透明；明确隐身、入场和死亡的演出仍在。
- **键盘**：新默认双侧 Shift 闪避、空格跳、K 招架、G 觉醒。手柄、触屏不改，已有明确自定义的键位优先。原生浏览器上实测新档在觉醒按钮上连按空格只跳，Shift 闪避，G 触发觉醒；加载旧自定义后原键保留。[按键记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/integration/keyboard.json)
- **新档回归**：标准法师从守火庭开档，找伊芙拉、演武后原行囊不变、按路签找璃灯、通关林路和炭窑，击败赫尔再冷刷新继续，主线仍待交付。零页面和资源加载错误。[新档记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/integration/first-expedition.json)
- **自动检查**：生产构建、TypeScript、394 个资源完整性过关；V3 327/327。V2 对比上一版为 410 过、723 失败、5 跳过，按失败文件、用例全名和重复数比较，无新失败；不是全仓绿灯。[逐项差值](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/integration/legacy-delta.json) 七个职业分别实放测试预设主动技及觉醒。[实机记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/integration/seven-jobs.json)

[镜头前后对照](../../round2-stage/REPORT.md) · [三城实机](../../district-roads/REPORT.md) · [键位记录](../controls/REPORT.md)
