# 主角团审查 · 职业分工与接触表演

起始提交：`72f4c4d`；代码：`9eb3c5b`、`4f464e5`。构建：左版 `game-BOVC5xg5.js`，右版 `game-DFL1w-ZB.js`。本次使用七职业生产入口对照，不读取或修改日常玩家存档。

## 1. FR 状态

| FR | 状态 | 代码位置 | 证据 | 部分完成时缺什么 |
|---|---|---|---|---|
| FR2.1 职业归属、装备锁与快捷键 | 已完成（本次审查范围） | src/game/combat/CombatSystem.ts:277、515、1107；src/game/combat/ProfessionCombat.ts:79；src/ui/skillReadout.ts:8 | 实际按键测互换角色会取消旧招、三脉、残余场域；飞盾在途时不扣资源、不开冷却，回手立即可用 | — |
| FR2.2 星契法师 / 元素师同原语不同作战 | 已完成 | src/game/combat/BodyArts.ts:221、375、404；src/game/combat/Effects.ts:59 | 法师确实追踪偏线；元素师不开自瞄，手选纵深贯穿；单束和三脉实际击中不同敌人；重力聚拢且抬高，冰棺原地控场并冻结周围 | 二觉维持原区别，不更换既有底层原语 |
| FR2.2 本体反馈去公版刀花 | 已完成（进阶本体招式） | src/game/vfx/contactBodyInk.ts:24、117；src/game/vfx/CombatEffects.ts:245、912；src/game/animation/ActorView.ts:502 | 同一场景、同一施法时点逐帧对照。盾为短方形受力，锤为下坠厚击，双匕双短痕，剑刃细线，法术为碎芒和接触点。未命中不预播接触火花 | 一、二觉和普通技能保留各自原画；本次并非重画全部特效 |
| FR2.3 实测入口 | 已完成 | tests/v4/body-identity-browser.py；tests/v4/hero-identity.test.ts | 按键实机跑 11 组，覆盖七职业；直接检验实际状态、路径与真实命中，另对低特效显示同一条雷束作断言 | 未人工全通战役 |

### 审查矩阵：是否发生机械篡位

| 路线 | 真实区分点 | 额外动作或限制被验证 |
|---|---|---|
| 巡烬剑士 | 连斩与挑空，先打中再接后续 | 七斩 7 次命中；旧档、SP、快键维持 |
| 惩戒圣骑 | 慢起手圣刃、蓄势挨打放大反砍；普通技可挑空接圣波 | 三裁 3 次命中；有意共用「本体连段」原语，不复制控场效果 |
| 幽影刺客 | 快速双刺、潜行穿背与离场回切 | 八刺 8 次实伤；反馈是一对短反刺，不是长剑弧 |
| 铁壁守卫 | 重盾、破势、格挡与在途飞盾 | 四段盾压 4 次命中；盾在路上不能用原盾技，徒手照常 |
| 狂怒祭司 | 链锤远拉、贴身砸地，血量与风车的走位风险 | 四连锤 4 次命中；没有被守卫的方形盾推反馈替代 |
| 星契法师 | 单体追星、直线重束强后坐与聚拢 | 离线目标可追中；星枷聚怪；固定光路在角色后滑时不拖动 |
| 元素魔导士 | 自选纵深贯穿、扫射切线、冰棺控制 | 手瞄随触发瞬间保存；三次光束角度这一秒真正变化；不把目标吊起 |

## 2. 命令结果

`npm run typecheck`

~~~text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

~~~

`npm test -- --maxWorkers=2 --reporter=json --outputFile=/tmp/ashen-identity-proof-suite.json`

~~~text

> ashen-oath@3.0.0-rc.1 test
> vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/ashen-identity-proof-suite.json

JSON report written to /tmp/ashen-identity-proof-suite.json
~~~

`npm run assets:check`

~~~text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
~~~

`npm run build`

~~~text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-B17TVTMz.css            127.35 kB │ gzip:  29.72 kB
build/app/motion-Ddhb50Oj.js             5.17 kB │ gzip:   2.99 kB
build/app/game-DFL1w-ZB.js           1,350.65 kB │ gzip: 449.21 kB
build/app/load-Dilr0dh_.js           1,815.31 kB │ gzip: 491.49 kB

✓ built in 3.06s
~~~

V3/V4：552/552。全量：1690 条，954 通过、731 失败、5 pending；同一入口的基线 1678 条，942 通过、731 失败、5 pending，按路径、测试名和断言序号核对，失败集合完全一致。新增 12 样本全部通过，未改动任何现有断言。

复现命令：

```bash
python tests/v4/body-identity-browser.py --port 18743 \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --output /tmp/ashen-identity-final-9eb
```

对照旧版构建使用参数 `--root <独立旧版构建目录> --baseline`。脚本从生产主菜单选职业，城镇进入独立演武场，N 技能书选进阶并绑 U，按真实方向和技能键，读取只读战斗事件；未向页面注入存档、伤害或技能事件。11 组前后实测，均命中，0 页面异常，0 HTTP 4xx/5xx。新雷束 3 次发射的目标纵深分别为 y=445 / 375.502 / 332；同一旧技只有 1 次直线命中。两版共同用人工输入路线的相同目标；持盾禁用、雷束命中几何、左右切换和冰棺控场另以模拟器固定步实质性检查。

## 3. 旧测试变更表

无。保留普通/中性输入事件原 schema；只有带实际纵深的技能边沿才附加 depth，不会改旧录像和无方向操作。

## 4. 假设

未消灭所有同名原语：转职允许共用闪避、格挡、蓄招和位移规则；职业定位体现在目标选择、武器、资源约束、手动空间操作与真实命中。保留技能 ID、快捷键、存档兼容。基本法师的原有 J 蓄力仍保留，元素师的可扫束是进阶技，未改变进度门槛。

## 5. 已知问题与未完成项

v2 老测试仍有历史失败，见命令结果。未用这是「全套职业用时/输出平衡」或「全部 35 进阶逐招体感」的证明。性能和音效完整验收单独由并行线负责；本线前景绘制不新增贴图、不建立无限残影对象。

## 6. 改前改后拼图清单

- `caster-identity.jpg`：左原版、右新版。三色首次发射、单束 vs 三脉、悬浮牵引 vs 原地冰棺，取 146 至 536 ms 的动作帧。
- `melee-contact.jpg`：同一对靶位置的五路线进阶连击，161 ms。没有改五组命中数，去的是镜头前固定刀花，不是接触、伤害或重击动作。
- 证据是 JPEG；不含 raw 帧、录像、测试站、build、浏览器存档或依赖目录。
