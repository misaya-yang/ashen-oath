# 推送前终审：UI、音效和技能

起始提交：`c557138`（本轮复核时的远端 main）。Air 本地复核的 JS 入口为 `game-GJFezpIq.js`，和 8080 实际服务的入口一致。

- **UI**：用 Air 的 Chrome 打开实际 8080 服务；1280×720、568×320 和 320×568 都验证冷却数字、首领危招、触屏按钮边界和碰撞。触屏目标至少 44×44；桌面焦点可见，Enter 能发动技能。截图见本轮 [HUD 对照](../agy-wave2/ui/README.md)，[本次实测记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pre-push/hud.json)。最初独立 Python 测试服务在横屏首领加载时触发了资源载入告警；以游戏本身的服务重跑通过。复测脚本现在支持真实的 loopback 地址，并用与启动器一致的连接队列、超时和 HTTP 版本做本地备选服务。
- **音效**：7 个职业真正施放觉醒，采集 WebAudio 主混音；7 段均不同且无削顶；守卫静音对照仍可出招、采样峰值为零。[音频记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pre-push/audio.json)。这是可测输出，不是人工盲听评分。
- **技能**：7 个职业分别以真实按键验证普攻、4 个装备技能和觉醒，共 42 项施放；觉醒阶段完整、无页面或资源错误。[技能记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/pre-push/skills.json)。技能平衡不以演武场烟测代替。
- **类型、构建、资源**：生产构建包含 TypeScript 检查；资源检查 387 个文件、163 张图集、1388 个载入帧；V3 305/305。全套含 V2：本轮 706 通过、732 失败、5 跳过；同机从远端基线代码重跑为 606 通过、750 失败、5 跳过，按文件与用例名比对，零新增失败。旧失败未被标成通过。
- **三个 V2 测试调整登记**：`ashen-rear-mage-ward` 的招架后观察从 15 到 34 tick（覆盖新招架停顿与慢放）；`ashen-ringless-echo-audio` 的两次脉冲、尾音与取消帧统一 +7 tick；`ashen-ritual-line-caps` 的发招帧 539→543。对应 V3 战斗节奏及打击反馈变更；仍检查贴身与远处、静音、换道及有无命中，不改结算或掉落期望。

不提交本地播放器存档、构建或调试录音。
