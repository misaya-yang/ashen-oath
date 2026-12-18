# 中期两间房 + Web Pro 摘取 · 整合验收

比较基线 `e5a85f2`，不读取玩家游玩中的存档、不覆盖 Pro 工作区。整合保留上一版的近身确认、七职业手感、活怪显示、改键和统一命中停顿逻辑。大批未提交内容未整包合并。

- **盐闸夹道**（第三章·倒月潮井）：先标出受水范围再实推，换干道、跃过和支撑在同一规则里都合法；直走湿端会被推退。剧情门槛及掉落不改。
- **埋旗雪沟**（第四章·白骨军径）：霜祭者在可见距离内给冲锋手减伤；打断施术与拆开站位都能破联系。能赢靠选择，不要求使用某职业专属技能。
- **旧档**：房间机制按发起远征的版本确定，原地继续旧远征不会突然刷新房间规则；需要重新出征才能看到新组合。两处从已解锁的正式远征地图可查看独立斥候短报。
- **摘取**：采用 Pro 的赫尔礼拜堂独立原画与对应房间标记修复；守火庭、提灯引导、整套改键和全局战斗改写不覆盖。保留原创生成来源说明。 [取舍和同一首领招式前后对照](../r4-pro-harvest/REPORT.md)
- **另一条可独立复用的修复**：墓廊弩手以释放帧的实际画面弩口为弹体起点。原生同一首射，2.8167 秒，视觉偏差约 87 → 0 世界像素；保持原释放帧、瞄准时序和角色坐标。见 [弩口对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-pro-harvest/bolt-origin-AB.webp)。
- **两房现场验证**：同一份实玩得到的测试档，真实原生浏览器开战并清房；三职业各走两间房的完整战斗用例另外覆盖。两版敌数和结算相同，没有以加怪、加血或限定某个技能做差异。 [两房同条件证据](../midroom-field-orders/REPORT.md)
- **整合构建**：395 资源，V3 346/346，V2 410 项通过 / 723 项历史失败 / 5 项跳过，对比上一版没有新增失败。 [原生两房](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-integrated/live-midrooms.json) · [进图情报](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-integrated/map.json) · [旧测试差值](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-integrated/legacy-delta.json)

[全新法师击败赫尔并冷启动继续](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/r4-integrated/first-expedition.json) 无页面异常和资源错误。
