# 守火庭 · 伊芙拉与枯弦猎手

**可玩路线。** 新角色入城仍先看见璃灯的交互提示。左前方提双窗灯的伊芙拉是另一位住民，不取代委托人。找她可以点亮通往璃灯或驿门的地面路签，或问棘背猎犬的脚步，按自己设置的按键进独立演武场练习。路签在目的地交互或离开场景后消失，不写入存档。打完首领以后她先认出守火庭的变化：小禾有没有归家，也是两句不同的话。

**怪物。** 枯弦猎手仍有正面的横弓和原有远射。它放箭后，若有人贴身穿过**刚才放箭的那一侧**到了背后，会保持原朝向，用一次至多 0.72 秒的横步找空间。这段脚步认准一条路，不随玩家后来换位转向；玩家能追落脚点，猎手也不会无限后撤。没有加伤、加血、改射速、加屏闪；没有改首领和主线门槛。判定是实际收招后穿过弓手，而不是从伤害数字猜测箭是否打空。

| 实测 | 证据 |
|---|---|
| 全新标准法师，与伊芙拉交谈→独立演武→归来行囊及 q1 不变→路签见璃灯接单→亲自走到驿门→林路、炭窑、首领间→击败赫尔→归城再次与她说话；q1 仍待向璃灯交付 | [原始记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/native.json)、[初见](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/01-newcomer.jpg)、[地面路签](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/02-physical-chalk.jpg)、[首领后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/03-boss-return.jpg) |
| 390×844 的问答没有横向溢出，练习按钮可滚动到屏内 | [窄屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/04-narrow-portrait.jpg) |
| 留存的 **真实首进炭窑剑士存档**，相同 130 步键盘输入，首次射箭均在 1.633 秒；约 2.60–3.25 秒的同一组输入里，原猎手转身移了 (−27.05,−19.25)；新猎手保持原朝向移了 (0,−29.89) | [A/B 逐帧同裁切](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/kiln-close-pass_9347ccd_D5HNXRRq.jpg)、[输入与读数说明](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ivra-roadwatch/native-bow.json) |

新手通关和敌人对照是两次不同实玩；法师通关没有触发贴身横步。两组 Chrome 均使用全新临时上下文、真实键鼠操作与只读场景探针，没有修改玩家血量、推进任务或替换敌人。对照存档由测试在隔离来源读取；没有访问玩家的 localhost:8080 浏览器档。首领首次击败不是通过既有存档模拟的。窄屏是在同次 Chrome 中改视口检查，不是手机实机测试。

**复现。** 编译后分别启动两版 preview，换成本机端口与 Chrome 路径：`python tests/v3/ivra-roadwatch-browser.py --url http://127.0.0.1:5341/ --out /tmp/ivra`；`python tests/v3/ivra-kiln-bow-browser.py --before http://127.0.0.1:5315/ --after http://127.0.0.1:5341/ --out /tmp/ivra-bow`。分支独立构建 game-D5HNXRRq，基线 9347ccd。无需从证据目录拿浏览器存档。

`typecheck`、资源核查、生产构建和 3 个新增 Vitest 通过。完整套件相对 pristine 基线为 706→709 项通过；732 个既有失败、5 个跳过不变，没有新增失败名。没有修改旧测试期望。
