# 首领节拍与旧档返城（2026-12-17）

- 首领危险区域和生命量不随本轮节拍修正变化。Explore 启动前摇延长 16%、仪式冷却 9.5 秒；Standard 原样；Challenge 前摇缩短约 10%（最低 0.82 秒），仪式冷却 6.2 秒。正反例验证可走出真实判定区，不需硬扛或等无敌。
- Chrome 生产包 `5Zo3Pjs3` 各用新会话跑 Explore/Standard/Challenge 的完整七房，三次胜利、刷新后保留 Boss 回执和对应难度成绩。三次无页面错误、无资源加载失败。
- 旧档真实复现：`root-receipt-pending-first-report` 返城落点 x296，最近交互是小禾（x282），按 E 不会打开璃灯的交付。返城位置只对获救后的对应任务稍向璃灯靠拢，不移动 NPC，也不改变奖励。
- Chrome 生产包 `BwMGJXoy`：真实新档起步、6 条旧档章节交接（包含原先卡住的重复首章），两结局选择及刷新后确认全部通过。V3/V4 577 个单测、类型检查、构建、415 个资源校验通过。

复查脚本：`tests/v3/vault-browser.py --direct --difficulty explore|standard|challenge` 和 `tests/v3/chapter-handoffs-browser.py`。
