# 选职业、找闪避、换招式

**本轮改善的是“我该怎么打”。** 新旅程和快速地窟把七个职业摆在同一份名册里。选狂怒祭司就看到“先把同线远敌拉进锤距，再落锤”，旁边是当前开局已装的狱链回拽与裂殿之锤，而不是再读一遍职业名。剑士与法师不再被压缩成五张大卡下面的两行小字。保留演武点击即入场，不把正式档招式槽假装成演武配置。

键鼠 HUD 把闪避单独标亮；快捷栏、技能书和开局提示读取玩家改过的键。触屏的技能栏显示招式名称，不再把一串 PC 键位当作说明。方向区左上的空位是“招式”，不挤战线：点一次暂停、查看或替换真实装配，关书接着打。选人、确认与技能面板在触屏使用屏幕实际尺寸，面板是原本的技能书而不是一个只能看的副本。

## 实玩结果

| 路径 | 改前 9347ccd | 改后 a985a74 |
|---|---|---|
| 选角 / 320×568 | 最矮职业按钮 14.5 CSS px | 全部 7 项都是 49px，最窄 144.5px |
| 选角 / 568×320 | 最矮 25.74px | 全部 7 项都是 49px，最窄 143.67px |
| 两种触屏尺寸 / 实战 | 守卫 8 招均有图标，无可见招名 | 8 个可见招名或觉醒标识；实点闪避、刻光壁垒，暂停后将轮壁飞盾换入主栏第一格并返回战斗；所有按钮 ≥44×44，无重叠 |
| 桌面 / 首次进入地窟 | 未展示开局组合 | 七职业逐一通过标题 → 出战 → 读取真实热栏；14 个示范招的 ID、按键都与热栏相符，7 个首招各实放成功一次 |
| 键位与焦点 | 各处部分硬编码；新旅程返回焦点会丢失 | 通过游戏设置将闪避改为 V、主招改为 H；HUD 和技能书跟随，按键产生真实闪避、剑波事件。关闭“新旅程”和“演武”各自回到原按钮 |
| 贮存隔离 | 设计上为两份独立进度 | 手机新开星契法师正式旅程 → 刷新 → 狂怒祭司地窟 → 刷新 → 继续正式旅程，仍在法师城镇；已有地窟时“返回 / 继续 / 重开”与覆盖提示均可见 |

原有危招/冷却回归也在桌面与两个触控尺寸运行：首领前摇的应对提示未与触控按钮重叠；同次技能显示 3.6 秒且触碰前后按钮矩形不变。所有场景使用独立无存档的 Chromium context、程序正常入口和真实按键/点击，未写测试专用游戏分支。手机为 Chrome 触控模拟，不是物理手机 FPS 测试。这次不主张全程重做界面、显著提帧或人工评分。

## 证据与复跑

- [桌面名册前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/ui/muster-comparison.webp)：同一角色、同一入口；左旧右新。
- [触屏前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/ui/touch-comparison.webp)：320×568 选人、568×320 战斗栏；左右截自各自真实页面。
- [竖屏换飞盾](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/ui/touch-book.webp)：实际职业书，已装入主栏第一格。
- [按角色和尺寸的观察记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/ui/observations.json) 包含技能 ID、实际改键、存档来回、危招与冷却。
- 原始脚本：`tests/v3/field-manual-browser.py`、`tests/v3/combat-hud-browser.py`。使用本机 Chrome 独立 headless 临时 profile；不打开玩家的 Chrome、不读 8080 存档。
- 锁定构建：改前 `9347ccd`，`game-GJFezpIq.js` / `game-IBCnRLsE.css`；改后 `a985a74`，`game-bm3hZ5vl.js` / `game-CmRbmugl.css`。已有项目画像与图标原样复用，没有增加游戏素材或依赖。

先在这两个 Git 版本分别构建并预览（使用不同临时端口），然后在改后仓库执行：

```sh
python tests/v3/field-manual-browser.py --chromium "$CHROME" --before http://127.0.0.1:5313 --url http://127.0.0.1:5312 --output /tmp/field-manual
python tests/v3/combat-hud-browser.py --chromium "$CHROME" --url http://127.0.0.1:5312 --output /tmp/field-hud
```

## 自动回归

TypeScript、生产构建、资源校验（387 个资源，163 图集，1388 帧）通过。V3 原 305 项加 2 项改键/卸槽测试，307/307 通过。全库测试基线 706 通过、732 失败、5 跳过；本轮 708 通过、732 失败、5 跳过。逐项对比了旧用例名、路径、通过/失败状态与重复计数，未增旧失败；未改任何旧测试期望。这不是全仓绿灯。
