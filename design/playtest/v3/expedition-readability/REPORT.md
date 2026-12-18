# 远征可读性、结算保存和战斗音色复审

起始提交：`72f4c4d`（`game-BOVC5xg5.js`）
功能提交：`f60c960`（`game-DBpc7CGS.js`）、`d8caa21`、`85672e1`（`game-DH2bKtaW.js`）、`4e961bc`（`game-C6BdO3FO.js`）

## 1. FR 状态

| FR | 状态 | 实现 | 验证与图像 |
|---|---|---|---|
| FR1.7 命中和环境音前后景 | 已完成本次修订 | `src/game/audio/Soundscape.ts`、`CombatVoices.ts` | 真实未挡的伤害用承伤闷音，成功闪避用短上扬；被盾接住与实际破盾是不同声音，不冒充斩肉。并发伤害优先保留真防御破势，次生伤害不冒充重复接触。最终清房用 `room_clear`，不会把援军尚待入场的首波误报成完成。输入测试见 `tests/v4/expedition-foley.test.ts`。 |
| FR3.1 技能音色 | 已完成本次修订 | 同上 | 法术接触保留火、霜、雷、奥术泛音，移除通用重刀受击尾。七个职业真实释放觉醒，主音轨峰值 0.191–0.583，无削波，守护静音 0；由 `tests/v3/combat-voices-browser.py` 直接采样，不依赖 WebM。职业模块将发出的雷束脉冲、压场与晶锁以事件配置消费，分支不伪造击中。 |
| 远征复玩与保存 | 已完成本次修订 | `src/save/migrate.ts`、`src/ui/DelveMap.tsx`、`src/ui/Results.tsx`、`src/ui/FlipCards.tsx`、`src/game/audio/MenuChimes.ts` | 实走七间、确实选齐三枚赐福、打出共鸣、领取结果；桌面 46.0 秒、最高 136 连、0 伤。重新加载并从原档继续，SSS、密商和其购买状态不丢，翻牌在音效 0 不发声，恢复后购买可闻。城镇出发前能对照当前职业和难度的记录，另一难度不会串；重开换 seed 与 run ID、保留已获得物品，主线档逐字一致。 |
| 无尽与每日 | 已完成本次修订 | `src/ui/DelveMap.tsx` | 同一正常入口先读每日七间布局，难度锁定，切换无尽后按自己的目标走。实走至第 5 波，第 3 波独留精英，观测第 4 波寒径、第 5 波消失，未触碰独立存档。 |
| 移动端择福与再闯 | 已完成本次修订 | `src/ui/App.tsx`、`VaultDraft.tsx`、`expedition-routes.css` | [竖屏对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/expedition-readability/portrait.jpg) · [横屏对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/expedition-readability/landscape.jpg) · [完整七房与择福](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/expedition-readability/vault.jpg)。390×844 实走：52.0 秒、147 连、承伤 11；战斗部分使用键盘，择福/结算/舆图用触摸。原 390×844 的出发、再闯分别只有约 16、12 CSS px 高，改后和另外三种尺寸一致均 44 px。首次「暂不选」不消耗，重新打开可正常选择，不锁住出口。 |

## 2. 命令结果

生产入口用项目原有 `python3 start.py --no-browser --port <独立端口>`，Chromium 149，Air 的 ANGLE Metal WebGL。全程新隔离浏览器存档，不覆盖玩家数据、不打开桌面窗口。

```text
npm run typecheck   -> tsc --noEmit，0 错误
npm run assets:check -> 已校验 415 个实际资源，167 张图集，1412 个载入帧。
npm run build -> ✓ 294 modules transformed; game-C6BdO3FO.js; ✓ built
npm test -- --maxWorkers=2 tests/v3 tests/v4 -> Test Files 68 passed; Tests 544 passed
全量同命令比较（未跳过 v2）：72f4c4d 941 过、732 失败、5 跳过；本分支 946 过、731 失败、5 跳过。
两处旧音效测试只改了名称和实际音色预期；按旧用例对应后无新增失败，4 个新测试通过、1 个旧失败修复。
```

浏览器复验：

```sh
python tests/v3/vault-browser.py --chromium "$CHROMIUM" --url http://localhost:8080/ --direct --departure-record --output /tmp/ashen-vault-desktop
python tests/v3/vault-browser.py --chromium "$CHROMIUM" --url http://localhost:8080/ --direct --touch --viewport 390x844 --departure-record --output /tmp/ashen-vault-touch
python tests/v3/endless-edicts-browser.py --chromium "$CHROMIUM" --url http://localhost:8080/ --out /tmp/ashen-endless
python tests/v3/combat-voices-browser.py --chromium "$CHROMIUM" --build build --output /tmp/ashen-voices.json
```

[真实浏览器收据、主混音峰值与 DOM 像素](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/expedition-readability/observations.json)。兼容修订后在 `C6BdO3FO` 再次独立完成七房：52.1 秒、131 连、承伤 4；刷新后复查评级、密商与购买状态、难度各自纪录和菜单音量均通过。

## 3. 旧测试变更表

| 文件 | 测试 | 变更 | 原因 |
|---|---|---|---|
| `tests/v3/vault-browser.py` | 选择赐福、完成七房、重载/再开 | 按实战实际提供的牌而不是旧 6 张名单挑牌，并继续校验三张互异、未选历史、三次选择、共鸣、新 seed 和持久化。增加触控、历史分难度、密商和音量验证。 | 18 张牌按真实牌池抽出全新的合法选择，基线原脚本第一房 `StopIteration` 阻断后续验收。 |
| `tests/v2/ashen-first-foe-spatial-audio.test.ts` | 柴刀蓄势与击中、多人双声道 | 微调前摇相对幅度 .30→.56，挥击仍为 .30；旧混合受伤 984/1623/1730/156 → 735/308/121。实际 12 伤、前后发生顺序、方向、静音、原有输入/位置断言保留。 | FR1.7 告警和真实受伤不可混成一声。 |
| `tests/v2/ashen-frostseer-floor-audio.test.ts` | 实际吃 33 伤时的裂地与本人受伤 | 不改早亮一拍、不改裂地 2770/465 或命中 33；仅将其后的伤声换成 735/308/121 并精确检查音量、位于中央。 | FR1.7 冰裂和受伤分层。 |
| `tests/v2/ashen-kiln-bow-body-edge.test.ts` | 横弓击空和真接触 | 真接触仍 11 伤、原先仍 15 箭伤，扬声器上仅在命中时添 735/308/121。横弓告警及击空的 .30/1.0 音量判断不变。 | FR1.7 接触证明不能由挥空冒领。 |
| `tests/v3/combat-voices-browser.py` | 正式入口七职业觉醒、主音轨静音 | 改采浏览器真实 `AnalyserNode` 波形并保留原阶段、独有频率、非零响度、不削波/静音为零断言。可选 `--clips` 供本机听录音；不跟踪录像。 | 旧流程在完全静音时发布版 Chromium 可返回没可解码帧的 WebM，不能把它等同于静音验证。 |

## 4. 假设

七房单一实战角色为元素魔导士，配置「探索」。无尽实走 5 波，非 30 波耐久。触摸布局比较使用同一分辨率和控件入口，未把键盘完成的战斗冒充纯触屏打法。AudioContext 采样来自浏览器主输出节点，房间事件归属校验来自生产逻辑与实际输入，未测玩家扬声器的主观响度。

## 5. 已知问题与未完成项

- 没有把第 30 波、六首领连战或全部七种构筑的长期平衡归为本轮已验证。
- 保留现有 18 种不重复赐福、9 种配对、原难度/敌人/掉落数值。未加入新的动态难度或成长来源。
- 手机竖屏原生 UI 不缩放战斗画布；主战斗视野优先选横屏。没有显示合成伪战斗帧来填黑边。
- 没有提交 WebM、浏览器缓存、独立浏览器备份或 build 目录。

## 6. 图像清单

- `portrait.jpg`，390×844 舆图及无尽撤离结算，`BOVC5xg5` → `DH2bKtaW`。
- `landscape.jpg`，568×320 舆图及无尽撤离结算，`BOVC5xg5` → `DH2bKtaW`。
- `vault.jpg`，`DH2bKtaW` 七房真实手机择福、胜利纪录；`DBpc7CGS` 桌面出发与重开。

### 发布回归复核：无环之影的倒影验收

旧的 `tests/v2/ashen-final-echo-counter.test.ts` 用同步循环推进 60Hz 战斗，但键盘双按以测试宿主的真实毫秒计时。单独执行，`72f4c4d`、两次遭遇代码提交、界面/音效提交、职业提交及 `773bf14` 各 3/3；综合测试的一次偶发失败是贴身组被宿主调度成走路。强制让输入以 60Hz 慢走时，基线和整合版同样两项「两道倒影」断言都收到第三道脉冲，排除合并改变反噬规则。此次只把旧脚本的快速输入回放固定为每帧前进 1ms 的虚拟输入时钟，战斗依然使用 60Hz；两版均 3/3，全部旧断言（包括第二道触发、第三道取消、留在范围的伤害及 4.5 秒反击窗）原封不动。生产键盘、技能和倒影几何未改。
