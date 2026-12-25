# M9 验收 · 常驻十招、七人档案与六区来客

起始提交 `4933f8db155a95d51aa566596e5bf8fc4250f71f`。结束提交为本报告首次加入的合并提交，可用 `git log --diff-filter=A -1 --format=%H -- design/playtest/v5/M9/REPORT.md` 唯一定位。发布入口 `game-2QUV5ZGS.js`，运行块 `load-NSbt0C79.js`，样式 `game-jubSwqHc.css`。

## 1. FR 状态

代码位置相对 `src/`，用例位置相对 `tests/v5/`。操作表和六区路线见[设计演进](../../../../docs/v5/IMPLEMENTATION.md)。

| FR | 状态 | 代码位置 | 测试或实玩步骤 | 证据 | 尚缺 |
| --- | --- | --- | --- | --- | --- |
| 首页直达、地窟档隔离 | 已完成 | ui/HeroHall.tsx:15 | hero-slots.test.ts:14，七档轮流进城、续档 | [选角](screens.jpg)、[触屏](touch.jpg) | — |
| 已穿部位筛选 | 已完成 | ui/Gear.tsx:212、295 | 下文浏览器筛选步骤，含键盘焦点与触控 | [武器](screens.jpg)、[空结果](touch.jpg) | — |
| 十个常驻键、旧键位迁移 | 已完成 | data/auxiliaryArts.ts:47，game/combat/bindings.ts:14，domain/skillPages.ts:41 | permanent-arts.test.ts 的七职业独立出招，number-pins.test.ts:26 | [桌面](controls.jpg)、[竖屏](portable.jpg)、[横屏](wide.jpg) | — |
| 数字技连携和专属技 | 已完成 | game/combat/SignatureArts.ts:25，game/vfx/WeaponSignatureInk.ts:7 | auxiliary-links.test.ts 的命中、挥空及转向对照，signature-arts.test.ts:37 | [起手与数字技](numbers.jpg)、[专属技](signature.jpg) | — |
| 职业武器、城内特效 | 已完成 | game/combat/ShieldDrive.ts:14，game/animation/load.ts:167 | trio-weapons.test.ts:28，lesson-contact.test.ts:35，discipline-arts-play.test.ts:33 | [普攻](melee.jpg)、[城镇](yard.jpg)、[进阶](arts.jpg) | — |
| 觉醒页与二觉独立判定 | 已完成 | game/combat/AwakeningMotion.ts:58、109，ui/AwakeningPage.tsx | awakening-play.test.ts:36，实选二觉后按 G | [一觉](g-split.jpg)、[二觉](gtwo-split.jpg) | — |
| 六区地下城、回城交接 | 已完成 | data/frontiers.ts:308，data/aftermath.ts:43，data/returnees.ts:9 | frontier-play.test.ts:62，aftermath-play.test.ts:90、140、169 | [浅深层](duo.jpg)、[来客](arrivals.jpg)、[交付](caravan.jpg) | — |
| 首领追击、二阶段和破招 | 已完成 | game/ai/BossMoveGraph.ts:40，game/ai/aftermathChief.ts:27，game/ai/aftermathRites.ts:14 | boss-pressure.test.ts:32，aftermath-chiefs.test.ts:84、107、119 | [原九位](keepers.jpg)、[六区首领](six.jpg) | 高强化平衡见第 5 节 |

### 实玩方法和结果

正式构建使用 Playwright 无头 WebKit 27.2。复用 `tests/v2/combat-browser.py` 的静态服务，隔离浏览器上下文和临时端口，不连接个人浏览器或读写日常存档。开启 effects。按要求从测试端静音，未听评音效。逐帧对照由按键发招，按 16 ms 步进浏览器时钟。刷图使用实时时钟，观察快照和事件，操作键盘、指针及触屏。跨阶段存档仅在进入游戏前载入，未向战斗注入伤害、刷新资源或强制胜利。

- **新档与续档**　从首页依次创建七位角色。每位入城检查十个技能 ID 均非空且不同，按 G，保存返回，再选下一位。重进三个旧角色和一次演武场后逐字节对比，七份冒险记录均未变化。另用触屏创建刺客、守卫，开启并续玩第二位的地窟第一层。两人的冒险档不变，第一位无地窟档。保留原 `ashen_oath_v2`、`ashen_oath_v2_vault` 和 v1 迁移入口。
- **按键与改装**　满配置守卫在 1280×720、390×844、844×390，剑士在 1280×720，法师在 390×844。逐一量取十招与 Q、R、H、V 共 14 个可见控件，越界、相交、技能空位各为 0。N → 常驻，把已学小招固定到 Y 和 1。重载后在城内依次发动两招和 4，事件与选择一致。触屏会在 touch 之后合成 mouse click。修复后法师点 4 一次，820 ms 后仍有一次换位机会，间隔 460 ms 点两次才发出第二段。普通鼠标和键盘点击仍走原入口。
- **背包**　桌面和竖屏均从 13 件开始，点武器剩 4，再点恢复 13。依次点武器、上衣、空护腿、战靴、护符，分别为 4、3、2、2、2 件。选择史诗仅余武器 1 件，换护腿为 0，详情同时清空。保留品级和排序，清除后恢复 13，键盘 Enter 选战靴得到 2。
- **武器与觉醒**　以多距离实战判定检查 195 个可学小招，修正近身越过目标、侧排方向丢失与回程落空等具体问题。对照三位近战 J、28 个进阶技、两轮七职业觉醒。守卫朝前推盾时前排受压，遇硬阻挡停止。祭司通过锤头、收链与落点控制敌人，刺客保留穿身后去留的选择。城里之前按场景省掉了部分玩家效果图集，这次把玩家特效与首领预警分开加载。
- **地区**　12 条浅深层地城共 50 房，6 处来客地城共 33 房。遍历可行出口分别有 23、14 条路径。三种难度共 111 组路线校验，统计路线逻辑，不计为浏览器通关。首区另用 5 级剑士走盲灯林道、扶灯护送、酒馆打听、挑战黑炭连窑险路、救匠、回城，获得穿廊史诗护腿及铜扣 2，主线进度独立。
- **回城**　六处已通深层的隔离存档，分别到当事人附近接委托。最终包复跑石砚，从未接任务的地图指引回城，E 交谈、出发、解驿旗、追车、扳闸、卸栏栅、击败焚驿獒。结算得到守钟史诗武器、铜扣 1。回城答复按首次险路结案，核心 4 → 5、残页 0 → 3。重载再见石砚仍是 5 和 3，领取按钮数为 0。
- **首领**　25 级剑士挑战难度，九位原首领逐一从战前存档实打，9 场进二阶段，8 胜，败于无王者。新委托的吞声祭在 5250 最大生命下曾卡在 2940，浮点阈值和整数截断不一致。修复后以同个存档进入二阶段并获胜，最终包复测也已通过。新增用例覆盖各入场等级和难度、错过预警和成功破招。另用 22 级剑士、五件穿廊史诗、武器 +6 防具 +4 跑六处挑战险路首领，均进二阶段，均胜。按最后一次采样的战斗时钟依次为 6.32、9.38、13.65、9.75、9.22、12.40 秒。

### 七职业实战与自动远征分开统计

[浏览器实玩拼图](hunt.jpg) 每次从首页创建新角色、直接进城、打开舆图进入盲灯林道。追最近的怪物，按可用的 Y、4、1、2、3、U、I、O、P、G 接普通攻击，低血喝药，清敌后扶灯、护送、进门。下表是实时时钟的房间记录。取第一房首次记录至末房最后一笔轮询，不包含返回城镇的时间。每职业只抽一局，不能用来估计胜率。

`node tools/run-watches.mjs --sweep` 则从固定种子跑实际战斗逻辑。147 趟五层，七人各 21 趟，全部抵达第五层。标准难度 21 胜。挑战下，追击轮转 23 胜 19 败，读预警换线 42 胜，主动应对 42 胜。后者沿用仓库原脚本的按键策略，和十键开局的浏览器对照不同。

| 职业 | 浏览器结果 | 三房实时时长（秒） | 五层挑战只追击 | 读招换线 | 主动应对 |
| --- | --- | ---: | ---: | ---: | ---: |
| 刺客 | 胜 | 19.5 | 4/6 | 6/6 | 6/6 |
| 祭司 | 胜 | 24.4 | 4/6 | 6/6 | 6/6 |
| 守卫 | 胜 | 29.4 | 6/6 | 6/6 | 6/6 |
| 圣骑 | 胜 | 19.8 | 2/6 | 6/6 | 6/6 |
| 剑士 | 胜 | 20.5 | 1/6 | 6/6 | 6/6 |
| 元素 | 胜 | 20.9 | 3/6 | 6/6 | 6/6 |
| 法师 | 胜 | 44.6 | 3/6 | 6/6 | 6/6 |

[法师距离复跑](spacing.jpg) 使用相同开局，接敌距离从 62 调至 256，优先用冰矢、连雷再接棱镜。两次分别为 44.6 秒与 20.6 秒。复跑也改变了按键顺序，不能单独归因于距离，更不适合用贴身脚本推断职业强弱。

## 2. 命令结果

与起始提交的干净导出逐条比较 v2 的文件、用例全名和状态，多重集合相同。起始全量 1114 通过、737 失败、5 跳过。最终全量 1408 通过、737 失败、5 跳过，命令退出码为 1。两次 v2 都为 396 通过、737 失败、5 跳过。v3 393、v4 268、v5 351 全部通过。以下为各命令末 15 行或完整短输出，去掉终端颜色，以 $TMP 和 $REPO 替代临时目录与仓库路径。

### npm run typecheck

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --reporter=dot --reporter=json --outputFile.json=$TMP/gate10/all.json

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[639/639]⎯


 Test Files  217 failed | 169 passed (386)
      Tests  737 failed | 1408 passed | 5 skipped (2150)
   Start at  10:25:34
   Duration  23.51s (tests 51%, import 44%, transform 4%, worker 1%)

    Isolate  386 workers spawned · ~125ms startup each (spawn + environment, per file)
             at least ~5.24s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to $TMP/gate10/all.json
```

### npm test -- --reporter=dot tests/v3 tests/v4 tests/v5

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 $REPO

····················································································································································································································································································································································································································································································································································································································································································································································································································································································································································································································································

 Test Files  120 passed (120)
      Tests  1012 passed (1012)
   Start at  10:25:28
   Duration  5.13s (tests 52%, import 38%, transform 8%, worker 1%)

    Isolate  120 workers spawned · ~93ms startup each (spawn + environment, per file)
             at least ~1.15s faster with isolate: false — reuses workers across files instead of one per file
```

### npm run assets:check

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 609 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

```text
build/app/art-furnace_bloom-DrShx6xc.webp       2.22 kB
build/index.html                                2.76 kB │ gzip:   1.39 kB
build/app/charm-CRPgTIy2.webp                  13.68 kB
build/app/bg-sanctuary-hd-Cv06P30w.webp       189.74 kB
build/app/title-hd-B2MkDIYL.webp              332.78 kB
build/app/eclipse-o79otbjL.webp               342.48 kB
build/app/invocations-BzjtN30w.webp           483.61 kB
build/app/ashen-serif-BdC3oVHE.woff           821.08 kB
build/app/crescendo-zhtft7JW.webp             973.71 kB
build/app/game-jubSwqHc.css                   279.65 kB │ gzip:  62.17 kB
build/app/motion-CjH7dA_-.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-2QUV5ZGS.js                  1,903.28 kB │ gzip: 705.30 kB
build/app/load-NSbt0C79.js                  1,920.56 kB │ gzip: 531.10 kB

✓ built in 278ms
```

## 3. 旧测试变更表

| 文件 | 测试 | 类型 | 旧期望 → 新期望 | 依据 |
| --- | --- | --- | --- | --- |
| tests/v3/m2-controls.test.ts:39 | FR4.1 new keyboard edges dispatch ten slots… | B 类改写 | 原先五热键，Y 被忽略。保留原有出招与负例，新增逐次精确断言 1、2、3、4、Y 分派到逻辑位 5、6、7、20、21，Y 从忽略集合移出 | 用户指定六字母加四数字，旧备用技能占 8–19 |

未删除或跳过旧测试，未修改存档、任务奖励、经济、资源清单及焦点保护期望。新建用例使用输入采样、实际碰撞、伤害事件、位置、怪物出手、结算、重载及重复领取验证。

## 4. 假设

- 第六字母取相邻的 Y。Y 和 1–3 可以换招，4 永远保留职业专属操作。按 V 切主栏页，G 仍独立。22 个逻辑位置不等于开局获得 22 个已学技能，老存档特意留空的普通位继续留空。
- 地图入口依剧情展开。浅层不抢主线首通，深层为回城委托提供人物。来客正路补缺、险路定向，重复刷图不再发一次性材料。没有新增货币、外部资产或运行时依赖。
- 角色和首领沿用项目既有美术，新增程序动作、武器路径、碰撞、地标与首领演出。[授权说明](../../../../LICENSES/ashen-oath-districts.md)。

## 5. 已知问题与未完成项

- 全量旧测试仍为红色。逐项比对前后 v2 断言名称与结果未变，不代表已修复这些历史问题。
- 高强化挑战档六位来客首领仍可快速击杀。守卫在五层挑战只追击不读招的六场也全胜。当前结果只覆盖报告中的配装与输入，不能据此判断所有组合的平衡或玩家胜率。
- 城镇补载的玩家图集增加常驻内存。根据纹理尺寸估算，守卫、祭司从约 34 增至 49 MiB，法师约 35 至 50 MiB，并非硬件显存读数。竖屏沿用横版战场完整视野，控件位于战场外。未做物理手机、手柄、不同 GPU 或扬声器试听验收。
- 按清理要求，保留压缩拼图和本记录。临时浏览器资料、测试档、原始帧与部署归档均不入库。

## 6. 改前改后拼图清单

表中为正式构建入口 `game-<标识>.js`。DZipM8s_ 为起始包，2QUV5ZGS 为最终包。阶段包用来保留当次实玩结果。七人动作对照行序为刺客、祭司、守卫、圣骑、剑士、元素、法师。帧号自按键后的第一步 0 开始。截图只裁切、缩放和排版。

| 证据 | 内容与构建 |
| --- | --- |
| [选人、装备、地图、觉醒](screens.jpg) | 前三行 DZipM8s_ → 2QUV5ZGS，末行 DOqzhbXx → CCQedLVc |
| [触屏](touch.jpg) | 390×844，2QUV5ZGS 选角、地窟和装备，阶段包地图与觉醒 |
| [三人普攻](melee.jpg) | 刺客、祭司、守卫各两行，先旧后新。J 的 9、21、39、57 帧，DZipM8s_ → 2QUV5ZGS |
| [城内](yard.jpg) | 守卫 G 第 56 帧、法师和祭司 U 第 21 帧，DZipM8s_ → C5Y67sFB |
| [一觉](g-split.jpg)、[二觉](gtwo-split.jpg) | 每行前两列 DZipM8s_，后两列 2QUV5ZGS。G 的 35、75 帧，二觉 35、79 帧。二觉在 12–37 帧向上调整 |
| [守卫推盾](wall.jpg)、[祭司收锤](hammer.jpg) | DOqzhbXx → Dx7e3ld4。进阶三、进阶二，6、13、20 帧，末帧分别 42、30 |
| [七人进阶](arts.jpg) | Dx7e3ld4，四列对应每人四个普通进阶动作 |
| [旧首领](keepers.jpg) | DZipM8s_ 出招与新出招、仪式。C5Y67sFB，第二、七行 DOqzhbXx |
| [地图](atlas.jpg)、[林道到连窑](duo.jpg) | 2QUV5ZGS 六区选路。Dx7e3ld4 进入林道，酒馆、险路救匠和两次结算沿用同一会话 |
| [来客](arrivals.jpg)、[六首领](six.jpg) | 2QUV5ZGS 来客交谈。D5a6pxs2 各首领起手、出招和二阶段。六行对应驿站、船坞、鱼市、雪营、铸币局、客栈 |
| [石砚委托](caravan.jpg) | 2QUV5ZGS，八张从地图、对话到交付与读档 |
| [数字连携](numbers.jpg)、[职业专属](signature.jpg) | CCQedLVc 的 Y、1、2、3 分别取 15、23、15、15 帧。2QUV5ZGS 的 4 取 13、21、38、53 帧，守卫先掷盾、元素按上、可接续的三人二次按键 |
| [常驻设置](controls.jpg)、[竖屏](portable.jpg)、[触屏横屏](wide.jpg) | 2QUV5ZGS，设置与战斗栏。桌面右下角为 CCQedLVc 的二觉已装配 |
| [开局刷图](hunt.jpg) | 2QUV5ZGS，每人从新档进入林道，三列对应途中战斗、末房、结算 |
| [法师距离](spacing.jpg) | 2QUV5ZGS，首行近身，次行保持距离。两行依次为前两房、末房、结算 |
