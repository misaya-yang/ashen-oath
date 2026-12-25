# M8 报告 · 双职业星印与 Boss 反馈

起始提交：`057edb38af06025c05c89f57e96b913a9587bab8`　结束提交：未提交（当前候选工作树）　构建哈希：`BDL9R5D5`

本轮补齐法师真实元素状态、双职业处决表现和 Boss 招式/换相读数。没有通过改 Boss 血量、处决伤害或奖励制造“完成度”；既有 `boss_execute`、144 范围、破势窗口和奖励规则保持原路径。

## 1. FR 状态

| FR / 体验项 | 状态 | 证据：代码位置 | 证据：测试名 | 证据：截图或数据路径 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| 法师普攻依次集火 / 霜 / 雷星印 | 已完成 | `src/game/combat/CombatSystem.ts:58-68,1140-1147`；`src/ui/HUD.tsx:62-66` | `mage normals publish their actual fire, frost and lightning marks, then inject all three into the paid cast` | [星印前后 HUD](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-marks-DFu4KlMd-to-BDL9R5D5.jpg)、[数据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-marks-BDL9R5D5.json) | 无；HUD 只读真实 `mageMarks`，不是按截图假填 |
| 满印注入与受击中断返还 | 已完成 | `src/game/combat/CombatSystem.ts:637-639,691-702` | 同一测试验证真实付费施法消耗三印、未释放时被中断返还三印 | [注入实际装配“引炉柱”](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-infusion-BDL9R5D5.jpg) | 无；不同存档的已装技能名来自真实装配，不写死“灯芯火” |
| 双职业共享赚取的 Boss 处决窗口 | 已完成（赫尔） | `src/game/combat/CombatSystem.ts:484-494,819-827`；`src/game/vfx/CombatEffects.ts:218-230` | `both classes use the same earned boss window but keep their own real execution presentation` | [法师实机](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-execution-BDL9R5D5.jpg)、[剑士实机](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/sword-execution-BDL9R5D5.jpg)、[法师事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-execution-BDL9R5D5.json) | 其他 Boss 未逐一做处决专项实机 |
| Boss 当前起势招式与换相优先级 | 部分完成 | `src/ui/bossReadout.ts:4-12`；`src/game/Runtime.ts:204-210,250` | `boss readout names the actual transition and committed startup without hiding a real opening`；赫尔 Chrome 逐招断言 | [起势前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/boss-startup-DFu4KlMd-to-BDL9R5D5.jpg)、[换相前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/boss-transition-DFu4KlMd-to-BDL9R5D5.jpg) | 赫尔已完整验证；其他 Boss 的专属方向提示仍优先，未逐一重拍 |
| 破势改为世界坐标的短反馈 | 已完成 | `src/game/combat/CombatSystem.ts:1091-1094`；`src/game/vfx/CombatEffects.ts:186-194,1195-1199`；`src/game/scenes/Scenes.ts:163` | 双职业破势事件测试；赫尔浏览器断言中央 toast 不再重复“架势崩解” | [赫尔破势与处决](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/sword-execution-BDL9R5D5.jpg)；普通怪物见 M9 的 J6 拼图 | 无 |

### 实机结果摘要

- 法师演武真实三次 J 依次得到 `fire`、`fire+frost`、`fire+frost+lightning`。随后 U 使用演武场实际装配的 `hearth_pillar / 引炉柱`，快照包含三种注入元素；WebAudio 为 `running`，无资源或页面错误。
- 法师对满血赫尔使用真实蓄力、普攻、走位与闪避，10.42 秒开始“星锁破誓”，10.55 秒真实命中 254；事件为 `boss_execute / beam / lightning / break`。没有直接赋值 Boss 破势或调用处决函数。
- 剑士沿用 `tests/v3/m4-herl-browser.py` 的真实两阶段路线，实际覆盖起势名、换相、破势和 J 处决，最终 `victory`，无页面错误。
- 首轮法师自动路线曾失败；最终通过是修正浏览器驱动的鼠标位置、目标血量路线和蓄力策略后重新获得，不把失败日志算作成功证据。

## 2. 命令结果（每条命令输出的最后 15 行）

### `npm run typecheck`

```text
> ashen-oath@2.1.0 typecheck
> tsc --noEmit
```

### `npx vitest run tests/v3 --reporter=dot`

```text
 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play

··························································

 Test Files  9 passed (9)
      Tests  58 passed (58)
```

其中 `tests/v3/m8-class-boss-feel.test.ts` 新增 3 项，全部通过；后续 M9 另增 2 项。

### `npm test`

**744 失败 / 447 通过 / 5 跳过。** 与 M7 最终完整日志按“文件 > 测试名”比较，新增失败名称为 **0**。这不表示旧套件全绿。

```text
 Test Files  222 failed | 53 passed (275)
      Tests  744 failed | 447 passed | 5 skipped (1196)
FAIL_NAME_COUNTS 743 743
NEW_NAMES 0
FIXED_NAMES 0
```

原始日志：`work/reference-optimization/m9-test-final.log`。审核过程中发现部分 VFX 夹具不创建 `combatText`，实现已兼容这一既有调用方式；没有修改这些旧测试的期望。

### `npm run assets:check`

```text
> ashen-oath@2.1.0 assets:check
> node tools/check-assets.mjs

已校验 269 个实际资源，137 张图集，1113 个载入帧。
```

### `npm run build`

```text
vite v8.4.0 building client environment for production...
✓ 172 modules transformed.
build/app/game-BDL9R5D5.js             846.04 kB │ gzip: 263.20 kB
build/app/load-AUebKAQ1.js           1,715.28 kB │ gzip: 452.79 kB
✓ built in 355ms
```

### 真实 Chrome 法师星印 / 注入

```text
samples = [mage_spark: fire,
           mage_twin: fire+frost,
           mage_orb: fire+frost+lightning]
infusion = hearth_pillar / 引炉柱 / fire+frost+lightning
errors = []; bad = []; audio.state = running
```

### 真实 Chrome 双职业赫尔

法师：

```text
start = 星锁破誓 / boss_execute / lightning
strike = beam / boss_execute
hit = 254 / lightning / break
frames = [collapse, execution]; errors = []
```

剑士：`work/reference-optimization/m9-herl/result.json` 为 `victory`，包含 `collapse`、`execution`、`phase-transition`，无页面错误。

## 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 依据 FR / 本轮原因 |
|---|---|---|---|---|
| 无旧期望改写 | 无 | 无 | 不变 | 星印、职业处决和 Boss 读数为新增行为 |
| `tests/v3/m4-herl-browser.py` | 赫尔真实浏览器验收 | 增强而非削弱 | 新增起势名、换相、破势、处决与中央 toast 不遮挡断言；原胜利与阶段要求不变 | 本轮 Boss 可读性与处决证据 |

M7 的键位、波次与手感测试变更登记在 M7 报告；M9 没有旧测试期望变更，避免重复记账。

## 4. 假设

- `mageMarks` 是真实命中产生的元素 Set 快照；`mageInfusion` 只存在于已消耗满印的当前付费动作。中断返还未释放动作的元素，不返还 mana 或冷却。
- 法师“星锁破誓”只是同窗口、同范围、同伤害规则的雷光束表现；剑士仍为“破誓处决”。两职业都由真实 J 和 144 范围判定触发。
- Boss 换相优先于残留 opening 文案，避免在换相保护期间继续叫玩家反击；起势 / 换相 / 破势事件立即发布一次 HUD，普通伤害仍走原有限频。
- `poise-break` 的世界文字不再同时发送中央 toast；Boss 机制自己的“誓结破裂”等其他消息不属于重复删除。
- 存档键、端口、奖励、Boss 血量和处决范围未改；没有新增运行时依赖或素材。

## 5. 已知问题与未完成项

- 本轮是法师状态与 Boss 信息/处决表现纵切，**不声称全部怪物 AI、全部 Boss、全部职业技能或整体参考升级已经完成**。
- 赫尔的剑士与法师路径都有真实 Chrome 证据；其他 Boss 仅复用通用规则，未逐一拍摄处决与起势。
- 法师星印前后拼图用于比较 HUD 区域，上下不是同一招的逐帧同步样本；真实元素和伤害以事件 JSON / 行为测试为准。
- 完整旧套件仍有 744 个基线失败，本轮仅证明具体失败名称没有新增。
- 性能与长时间运行另见 M9；本报告不把那些数据倒算成法师所有战斗场景的 exhaustive 性能覆盖。

## 6. 改前改后拼图清单（路径 + 对应招式 + 构建哈希）

| 路径 | 招式 / 场景 | 构建 |
|---|---|---|
| [mage-marks-DFu4KlMd-to-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-marks-DFu4KlMd-to-BDL9R5D5.jpg) | 法师 HUD：无元素读数 → 火 / 霜 / 雷满印 | `DFu4KlMd → BDL9R5D5` |
| [boss-startup-DFu4KlMd-to-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/boss-startup-DFu4KlMd-to-BDL9R5D5.jpg) | 赫尔“断木三连”起势：第一誓相 → 当前招式名 | `DFu4KlMd → BDL9R5D5` |
| [boss-transition-DFu4KlMd-to-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/boss-transition-DFu4KlMd-to-BDL9R5D5.jpg) | 赫尔换相读数 | `DFu4KlMd → BDL9R5D5` |
| [mage-infusion-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-infusion-BDL9R5D5.jpg) | 满印注入实际装配“引炉柱” | `BDL9R5D5` |
| [mage-execution-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-execution-BDL9R5D5.jpg) | 法师“星锁破誓”真实命中 | `BDL9R5D5` |
| [sword-execution-BDL9R5D5.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/sword-execution-BDL9R5D5.jpg) | 剑士“破誓处决”真实命中 | `BDL9R5D5` |

所有报告图片均为 JPEG 且小于 2 MB；原始浏览器事件与性能日志保留在本地 `work/reference-optimization/`，不提交浏览器存档、缓存或录像。

## 7. 与远端 67f4925 整合后的复核

最终整合构建为 `Ct4Zzz4K`。法师星印仍依次得到火 / 霜 / 雷，并注入真实装配的“引炉柱”；法师赫尔路线在真实破势后先进入 144 范围再按 J，33.65 秒开始“星锁破誓”，33.783 秒以 `beam / lightning` 命中 254。剑士赫尔路线为 `victory`，覆盖两阶段、起势、破势、处决及新增动作资源；三者均无页面错误。

- [最终法师处决截图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-execution-Ct4Zzz4K.jpg)与[完整事件记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M8/mage-execution-Ct4Zzz4K.json)
- [整合浏览器与性能摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M9/integration-Ct4Zzz4K.json)
- 初次整合后的法师自动路线曾因破势后距离过远而未处决；最终只修正本地浏览器驱动的接近与输入优先级，没有改 Boss 血量、破势状态或处决判定。
- 最终完整套件为 731 失败 / 475 通过 / 5 跳过；与 `origin/main` 的 67f4925 基线按具体测试名比较，新增失败为 0。旧段的 744 失败是整合前历史结果。
