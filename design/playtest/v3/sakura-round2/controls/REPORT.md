# 实玩反馈：把空格从默认觉醒上挪开

现在按**空格跳跃，左 / 右 Shift 闪避，K 防御或招架，G 觉醒**。这四个键均可改；U / I / O / P 仍是主技能，1 / 2 / 3 仍是副栏。原先用来跳/闪的 K、L 没有暗中作为别名重复触发。战斗 HUD、觉醒槽、技能书、手札、教学和设置读同一套当前键位。

**老玩家不用重配。** 载入时先保留存档中明确指定的每个键，再给未设置的动作分配空闲键；不开局写存档，不覆盖手柄或触屏输入。例：已把 G 配成普攻，觉醒会让位到 Y；已明确选择空格觉醒的玩家保持原样。未明确改键的人直接使用新默认。右 Shift 可单独改成其他动作；这时 HUD 明确写“左 Shift”。

## 验了什么

- 独立桌面 Chrome、生产构建，未使用真实用户存档。从标题开快速遗窟，以守卫进入实际地下城。先给真实觉醒按钮键盘焦点，连按五次空格，首跳高度 **46.99**；觉醒冷却仍是 **0**。左 Shift、右 Shift 各触发一次闪避，K 触发招架，G 才产生守卫觉醒的起手、成形两条事件。
- 第二个独立环境载入带五项明确改键的旧设置，实际进入演武场：G 普攻，J 跳跃，左 Shift 闪避，2 防御，Y 真的释放觉醒。空格完全空闲时，即使焦点留在觉醒按钮也没有偷偷触发。设置内容逐字节不变；两种入口都没有创建正式战役存档。两次没有脚本或资源错误。
- TypeScript 与生产构建通过，388 项资源通过校验。V3 单测 **318/318**。和 78dfff4 逐条比较，V2 为 **410 过 / 723 个历史失败 / 5 跳过**，新增失败 0，恢复 9；没有把历史红项说成全绿。两条历史测试分别改为按实际交互键、按当年磁带的明确旧布局回放，并保留其余断言。新测试还分别覆盖按住双 Shift 去重、手柄和触摸动作、用户明确保留空格觉醒。
- 额外在最终合并版与单路版各实玩复核：原脚本朝怪堆连续向前闪，偶尔因被击硬直漏掉 G。现在角色用正常方向键退避，格挡后等待真实可行动帧，只按一次 G；本轮独立构建一次、合并构建两次通过。没有修改战斗状态、清怪或重试按键。
- 跨历史版本对照美术、音效、帧耗时的脚本会先读取当版界面显示的觉醒键，确保旧包真的用空格、新包真的用 G。旧、新两包守卫均实放到觉醒收势，静音采样也为零。专门验新默认键的七职业和防误触测试仍直接发送 G，不从界面推断正确答案。
- 本轮是改键与提示修正，没有宣称提升 FPS。热路径使用预先解析好的键表，不在游戏帧内复制按键数组。

[输入与觉醒事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/controls/receipt.json) · [逐条回归](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/controls/regression.json) · [遗窟 HUD](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/controls/vault-controls.jpg) · [战斗手札](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round2/controls/controls-handbook.jpg)

复核：运行 `npm run build`，在本机回环地址启动本构建，然后用 `tests/v3/deliberate-controls-browser.py --url <本地地址> --chromium <Chrome 可执行文件> --output <临时目录>`。脚本使用自己的浏览器配置，不操作现有会话。
