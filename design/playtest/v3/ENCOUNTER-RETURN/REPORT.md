# 遭遇连续性与支路回响验收

起始提交：`72f4c4d`；结束提交：`ff88de0`。生产入口对照：`game-BOVC5xg5.js` → `game-94VobDI-.js`。

## 1. FR 状态

| 目标 | 状态 | 代码与复验 |
|---|---|---|
| FR5.3 / FR5.7 援军按批进入、每只只计一次 | 已完成 | `Campaign.roomBattle` 给出完整波次与实际幸存者；`Foes.nextWave` 在上批清掉、残留自爆圈消失后预告。旧版首房第二波续档显示 1 / 1，并直接刷三只；新版先给 0.40 秒，由「下一波 2 / 2」转为三只在预告原址入场。两版仍同为 6 杀、70 XP、70 烬魂、1 铜扣，最终 202 HP。 |
| 援军入场有站位选择 | 已完成 | `encounterFlow.planArrivals` 只挪开挡住英雄的落点（100 逻辑像素内），避开其他队友的落点；一旦标记，不再跟着玩家漂。场内替代格、固定坐标、无立即出招用 `wave-continuity.test.ts` 回归。余火双煞也走同一预告；战斗房和祭坛房均验证结算、重读不多刷。|
| 调查支路与驻地 NPC 形成闭环 | 已完成 | `Campaign.inspectObject` 只在到物件身边、清场后将证据记入无王之书，不加货币/奖励；`residentVoice.surveyTopics` 按真实发现和当地委托人解锁交谈。两版用键盘跑拾炭小径→沉炭旧道→旧送灯台，互动铜牌后撤离并找璃灯；旧版只弹一次说明，新版带着记入存档的铜牌内容，璃灯能解释西桥的交灯、白布和小禾。小禾的回复跟随救援、交信、走过钟梯、结局状态。 |
| 普通地窟复玩中的换班 | 已完成 | `Campaign.prepareDelve` 及 `nextVaultPatrol` 在每次普通地窟通关后变更中段三个区域的守军顺序，并固定到该次出发；撤离不推进轮值，未标记旧档和同日挑战不变。`expedition-payoff.test.ts` 用同一 seed 对照身份、波次、奖励、首领和重载。没有新增数值或资源。 |

## 2. 命令结果

`npm run typecheck`、`npm run assets:check`、`npm run build` 通过。资产校验为 415 项、167 张图集、1,412 个载入帧。Vite 生成 `game-94VobDI-.js`。

`npm test`：基线 942 通过 / 731 失败 / 5 跳过，本分支 950 通过 / 731 失败 / 5 跳过；按文件路径和测试完整标题比较，731 个失败原样继承，无新增或消失。V3/V4 540 → 548，全部通过，其中新增 8 例。

## 3. 旧测试变更表

无；未修改、跳过或放宽已有用例。

## 4. 假设

不是处处随机刷怪。保持已设计阵型，只有落点压到英雄时才换到附近；旧存档已见过的敌人按 ID 恢复血量和站位。恰好在波次切换保存时，重开约 0.4 秒预告，而非重建已被领取的敌人或奖励。对小禾及各地委托人只补既存故事的回声。

## 5. 已知问题与未完成项

Chrome headless 1280×720，正式本地入口的处理器，独立存档，生产包和真实 WASD / J / U / I / E / Esc 输入。未对 Safari、触屏和长时间的复玩感受做人工验证；贴身让位、三次不同轮值及祭坛余火主要由确定性模拟/存档测试验证。Chrome 两版无页面 JS 异常或 HTTP 4xx/5xx；一段新版测试出现启动器的空闲 keep-alive timeout，三房流转、铜牌和返城均继续成功，未发现资源读取失败。无录像。

## 6. 改前改后拼图

[波次恢复与 NPC 同路径对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-RETURN/wave-and-witness.webp)；[原生事件与奖励摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-RETURN/native.json)。可以用 `uv run --with playwright tests/v4/encounter-return-browser.py --chromium "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --out /tmp/encounter-return <baseline build> <candidate build>` 复现。
