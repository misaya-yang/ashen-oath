# 新旅途 · 职业武器、真实接触与技能分工

基线 `6748c5e`、生产构建 `BF5Aaasi`；候选 `b78d7fd` + `abce43c` + `b07add1` + `26bec03`，构建 `BaGfm5u1`。黑屏冷启动另有场景恢复补丁，不在本报告的战斗变更里。

## 交付与实测

| 项目 | 修复 | 可核对结果 |
|---|---|---|
| 守卫普通四击 | 盾面实际扫过身体；盾推、横震、盾升、落盾分轨，飞盾期间是近身拳；四种动作分别做短冲量、真实盾沿发光和着点音。不会发通用刀弧，也不积剑气。 | 同一真实训练目标，旧攻击全 `sword`，命中高度 54/56/54/54；新全 `physical`，55/69/65/112。四次均命中，挑空→下砸，伤害总数前后均 100。 |
| 圣骑、刺客、祭司的 J | 重用各自现有原画的手、钢刃、匕尖、链锤注册点，不再用通用剑士碰撞或短棒模板。圣骑普通首剑实跨一步、双匕刀尖短光、祭司链头独立扫动与落地。 | 旧首击剑士/圣骑/刺客同为约 79.9 px；新低位出手圣骑约 63.1、刺客 48.4，祭司锤头约 71.9。首房约 107–114px 的旧测试站位仍可打中。 |
| 法师与元素师 J | 星契法师保持原高速单线火弹；元素师释放自己的多面火种、命中在触点才小范围爆开，形成元素连锁，而非只换叫法。 | 新生产动画法师 121.6px 发射点 `bolt`、元素师 109.5px 发射点 `orb`，均有命中。双目标固定步实验只在火种爆点伤及邻目标。 |
| 三个 U 玩法 | 圣骑远端有纵柱且能追浮空；刺客确实命中才在敌身后出现一次影刺，打空/吃盾不触发；守卫用低位盾波按路径行进，既不刷满圆也不追被抬高者。 | 首房圣骑远近各 6/8 次伤害回执，刺客 2 次/同一目标，守卫 3 次/2 目标；全动作/资源/CD/可动断言通过。 |
| 祭司职业定位 | 狂怒武器保持拉近、砸地、以风险换输出；战旗不再借圣骑增伤，保留护持并解除一次真实异常。只有站回坛内时才清；后续受击仍生效。 | 首房 P 命中 3 个目标、护盾生效；故意让敌方链击穿过护盾后，固定步验证减速真实存在，坛内清掉且没有重复免疫。 |
| 实际画面去贴图 | 盾、链锤、圣刃、双匕撤掉通用大月牙；着点短光贴随物理与实际武器；有区分的出手/接触音。最后追加避免整身白闪盖掉敌我轮廓。 | 下附同招同阶段的新旧截图；没有使用测试专用分支或添加版权外素材。音源调用逐分支测试，未做人耳盲听。 |

[盾四段在真实生产画面中的前后差异](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/journey-profession-1217/shield-four-contacts.jpg)

[七职业均实测，这四个职业是显著变化的首击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/journey-profession-1217/seven-opening-contacts.jpg)

## 验证命令、范围和结果

- `npm run typecheck`、`npm run assets:check`（415 个素材，167 张图集，1412 帧）、`npm run build` 通过。
- `npx vitest run tests/v3 tests/v4`：571/571，新增七个盾/职业合同用例。全量 `npm test -- --reporter=json`：基线 1702 项，966 通过 / 731 失败 / 5 pending；候选 1709 项，973 通过 / 同样 731 失败 / 5 pending。失败集合按路径及测试名核对完全一致，均为历史 V2；不跳过或弱化。纯画面附加对战斗逻辑不改，仅重新核验类型、构建和以下 22 个生产动作案例。
- 生产 Vault 从官方游戏入口选七职业，进入首房，按真实 J/U/P，额外圣骑近距 U：22/22，0 页面错误、0 HTTP 异常。保留资源扣除、冷却、击中与真正接触、既有控制恢复断言。
- 新旅途 → 城镇 → 暂停 → 独立演武场，Chromium Metal 由真实键鼠进入，完整前/后各 7 职业，全部命中并取真实绘制帧。只读诊断读取事件/图集端点，不写存档或环境。受控时钟只拍帧，不是性能数据。没有声称重制所有技能，也没有全难度全战役人工打通。
- 仅更新 `tests/v3/skill-scale-browser.py` 对有意改动的语义：盾普通首击 `shield-drive`、两个 U 的不同场域、元素师首击 `orb`、战旗不冒用共享增伤。此前玩法/资源和受击断言未减少；净化与实际减速由新增用例侧证。

```bash
# run start.py --no-browser separately on the immutable baseline and candidate.
python tests/v4/profession-normal-browser.py --baseline 18471 --candidate 18472 \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --output /tmp/ashen-profession-frames

python tests/v3/skill-scale-browser.py --archive "$PWD" --expect-build BaGfm5u1 \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --output /tmp/ashen-profession-vault --keys JUP --quick
```
