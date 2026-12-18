# 新一轮：怎么在游戏里找到新增玩法

不修改旧档的既有学会招式、装备、任务或访问的关卡；新机制需要实玩条件，不因更新自动回填奖励。

| 方向 | 玩家路径 |
|---|---|
| 关卡 | 主线本首通之后，重新进入该主本；原门照常，地图和房内提示另外标出「追猎」。清完新岔路的战斗可以开猎匣，然后进原首领。六章全通时基础 48 间、额外可解锁 6 间。 |
| 升级 | 角色达到 Lv.3，在城里打开传承，选两招编成「誓阶连契」。选择回收资源或缩短起手冷却；Lv.8 和 Lv.16 会解锁新的接招方式。 |
| 装备 | B → 地窟遗物，在城里装备并强化到 +1 后选择契铭。饮烬少最大生命、换真实命中回血；回梭少最大气力、换命中后取消的回气。仅有一道，换装不白补资源。 |
| 模式 | 无尽的特定精英波，读金字词缀的夺契目标。独自先击倒或留到最后，分别借到不同的下一波赐福；不做也能继续。每日入口会提前列路线、首领与计分方式。 |
| NPC | 把当地副本带回的材料交给城镇的两位候选人之一。对话先给两边的用途和补给，提交前有确认；一次性选择，另一位有对应反应。 |
| 剧情 | 第 1 章救回小禾并交付后，在灰港弦生案前递她的白布口信。此后新开第 2 章远征，清铅封衣室并取到原页，才开白布侧梯；可以照旧走唱席。实际走过侧梯才改变对应结尾回响。 |

手感和识别：七职觉醒各有对应音色与手绘笔势，仍保留剑士水龙和法师大轮廓；实际打出代表普通技与觉醒，各 7 个。更快的遮挡判断不降画质，不把已饱和的 60 FPS 宣称为提高。

## 合并版验收

Air 的 localhost:8080 已核对提供 `GJFezpIq`；已保留旧构建的哈希资源，未改用旧存档键，未部署网络。最终合并版从实际入口通过 [七职业演武](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/jobs-integration.json)、[新旅程首房两波及重载](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/first-room-integration.json)、[第 1 章旧档交信至第 2 章侧梯与双重载](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story-integrated.json)。各专项为 [关卡](stages/REPORT.md)、[等级](level/REPORT.md)、[装备](equipment/REPORT.md)、[模式](modes/REPORT.md)、[NPC](npc/REPORT.md)；音画帧节奏分别有 [音效](../agy-wave3/audio/REPORT.md)、[美术](../agy-wave3/art/REPORT.md)、[流畅性](../agy-wave3/smooth/REPORT.md) 证据。

V3 305/305；类型、387 个素材及构建通过。全套 v2 仍为原来的 732 个失败，逐用例无新增，不把它称为全套通过。没有声称完整人手通关六章或人工手感达分。
