# 战斗 HUD：同帧前后对照

看 [同窗口对照图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/ui/combat-hud-before-after.jpg)；[逐项结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave2/ui/result.json)。两组桌面同为 1280×720、同一职业和实际按键，首领图使用同一真实存档的房间入口。前后「根刺破土」均为游戏时钟 0.317 秒的同一招启动；演武 U 技能同帧剩余 3.6 秒。色板以外的字与图标同样传达操作。局部放大是原始游戏帧裁剪，不是设计稿。

- 首领名、誓相和双条常驻；招式以独立标记提示。危招有三角形和「闪避」动作；破架区分已经够到与尚需靠近。赫尔撞墙跪地提示只读实际冲锋收招，不冒用处决。
- 技能冷却显示游戏时钟的准确余秒，不估算满冷却进度。无需新增计时器和全屏动画；玩家/首领量表使用 transform、静态头像和技能内层缓存。此处不将 Chrome 虚拟时钟当成 FPS；真实帧时间由独立性能报告给出。
- 页面用全新浏览器环境：键盘热键、焦点环、Enter 与实际触控施放均通过。568×320 横屏和 320×568 竖屏上，触控按钮全部在窗口内且至少 44×44 CSS px，彼此不重叠；实测技能触碰前后命中框完全相同；危招不与触控按钮或左右 HUD 相交，字号至少 10.5 CSS px（屏幕布局像素）。生命/架势量表有可读的名称与界限。触屏为设备模拟，不等同于实体手机性能。没有进行人工手感评分。
- 用户的 localhost:8080 存档未读取或改写。测试仅在独立临时端口，依赖仓库的原始素材；输入只通过页面/按键/触控，未注入游戏状态。

可复跑：在仓库根目录分别构建改前及改后到两个临时目录，再运行：
```sh
python3 tests/v3/combat-hud-browser.py --chromium /path/to/chrome --before /tmp/before --after /tmp/after --output /tmp/hud-proof
```
不提供 --before 时仍会完成改后桌面与两个窄窗口的验证。
