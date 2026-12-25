# 烬誓 · 接手第二轮

三条并行开发线：赫尔首领、战斗 HUD、渲染帧节奏。主线补了奔跑和职业手搓抢占同一个 J 的问题。改动保存在 Air 的现有项目，未覆盖 AGY 的原始素材，未提交或推送。

## 输入与游戏路径
- 短点方向后松开仍可手搓；持续按住方向时，J 优先奔跑攻击。方向键在同渲染帧抬起也保留真实按下时状态。手搓技能仍在冷却时，不吞下普通 J。
- [改前 Chrome](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/sprint-before.json) 两种奔跑输入均错出了圣骑燃誓裂波，冷却中再按没有动作。[合并候选 Chrome](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/sprint-integrated.json) 两种输入都出踏云穿；有意手搓出燃誓裂波，冷却中再按出第一段普攻。
- [合并候选首房](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/first-room.json) 实际用键盘清理两波六敌，进入灰窑、刷新后续档，奖励未重发。测试使用隔离浏览器数据。

## 性能边界
- Air、Chrome 158 Apple M4 Metal、1280×720，八敌满特效，隔离 A/B 各三轮。六轮帧率均为 60.00 FPS，P95 帧间隔 16.7–16.8 ms，没有大于 20 ms 的帧间隔。不能把已经持平的 60 FPS 称为提帧。
- 另做实际 Phaser 计数：相同 371 帧/22 次命中，战斗中排序请求 12,941 → 4,142（少 68.0%），实际排序仍 371 次。静止城镇 121 帧的实际排序 121 → 0，使用相同 263 个对象。
- 60 Hz 固定战斗模拟不变；场景在短卡顿后保留不足一帧的插值相位，高刷新场景的确定性时钟测试单列，不把虚拟时钟当成实测 FPS。

## UI / 首领 / 上线
- [HUD 前后图和验收](ui/README.md)：强化危招、可反击和可处决的优先级，剩余冷却数字放到技能图标中央，不叠加持续发光。桌面、568×320 横屏和 320×568 竖屏实机 Chrome 路径通过，触控未占用键盘/手柄路径。
- [独立帧节奏与 FPS 报告](../agy-frame-pacing/REPORT.md) 包含六轮原始统计、排序探针和复跑命令。
- Air 默认 http://localhost:8080/ 已实际返回构建 `C3vcnv4D`；服务未重启，旧资源未被删除，未改用户存档。生产构建、类型、资源清单均通过。V3 249/249；全量旧 v2 原 732 个具名失败仍为同一批，无新增。未把本轮当作所有首领、所有画面和所有硬件的终审。

- [赫尔同模拟帧前后对照](../agy-boss-wall/REPORT.md)，[最终构建首领复跑](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/herl-release.json)：朽甲冲锋撞第一道边界后单膝停 1.2 秒，保留架势，真实反击成立。
