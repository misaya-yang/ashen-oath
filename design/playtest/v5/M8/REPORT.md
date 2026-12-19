# M8 报告 · 读招、回程与破令追装

起始提交 `5a9a1b4`　结束提交 `6fc060a`　生产入口 `game-DZipM8s_.js`　加载模块 `load-B6eJL1Dn.js`　样式 `game-C5-OAu_d.css`

## 1. FR 状态

| FR | 状态 | 代码 | 验证 | 图证 | 边界 |
| --- | --- | --- | --- | --- | --- |
| 视口与地图 | 已完成 | src/ui/Title.tsx:46、App.tsx:35、surfaces.css:142 | WebKit 27.2，八种实际视口的元素矩形、滚动量和截图 | viewport.jpg、town.jpg、touch.jpg | 战场留足整幅视野 |
| 后排号令与首领两拍 | 已完成 | src/data/watchOrders.ts:7、src/game/combat/EncounterField.ts:394、438、src/game/scenes/EncounterMarks.ts:121 | orders.test.ts 的 interrupting the marked caller 和 reading both cuts，完整远征输入对照 | orders.jpg、climb.jpg | 不引入额外加血或强制锁血 |
| 破令指定部位 | 已完成 | src/domain/Campaign.ts:820、gear.ts:353、src/ui/Tower.tsx:31 | two separate reads target one boss slot，重载、二次扣费、重复结算及实战掉落 | contract.jpg | 未达标按原规则掉落 |
| 祭司、刺客与剑士分工 | 已完成 | src/game/combat/Arts.ts:388、406、466、src/game/vfx/CombatEffects.ts:676 | distinct-lessons.test.ts 的 only the chain hammer、pin lands behind | chain.jpg、vault.jpg、pin.jpg、twins.jpg | 老档技能 ID 保留 |
| 七职业十招折返 | 已完成 | src/game/combat/Effects.ts:188、203 | cuts through the lane on both legs，逐次检查命中方向、次序、回程 | return.jpg | 远端、墙边或不同轴仍可能打空 |
| 图集与飘字 | 部分完成 | src/game/animation/compactSheets.ts:29、occlusion.ts、src/game/vfx/ImpactVfxPool.ts:923 | measure-actor-crops.py --check，浏览器读取实际纹理尺寸，检查近身、翻身及群击 | pin.jpg、orders.jpg | 未测驱动显存峰值及真机 |

### 首领与门口实玩复查

- 刺客在第 46、47 层之间连续按 E 时，来回经过同一扇门，记录中出现 65 次房间切换采样，按首次抵达顺序统计仍为五个不同房间。用这趟的清房存档再次过门，DK86kSuF 的玩家落点 x=176，0.117 秒时 E 会直接送回第 46 层。DZipM8s_ 在 0.10 秒时按 E 留在第 47 层，约 0.57 秒后正常按 E 返回第 46 层。src/game/scenes/Scenes.ts:677 让返程门沿用前进门已有的 0.28 秒到达缓冲，宝箱拾取和移动不受影响。见 [door.jpg](door.jpg)。
- 第 45 层领唱的灯与圈可分开处理。见 [choir-check.jpg](choir-check.jpg)。旧包取第 20 层的同一首领，新包 DK86kSuF 取第 45 层。上排两张仅比较仪式的三盏灯与实际圈位，不能用来比较伤害。下排为 DZipM8s_ 第 45 层前后两拍。

### 完整远征对照

`node tools/run-watches.mjs --sweep` 经过 Campaign、CombatSystem、InputController，每秒 60 次采样。由战斗事件驱动击杀、检查点、赐福和结算。起点代码从 Git 归档到临时目录，用同一份脚本去除旧版不存在的破令记账调用。两边各 147 趟、735 个房间。不是 294 场浏览器录像。每个职业 Lv.25，锻造 8/6/2，五件 +4 史诗穿廊装备（gale），默认快捷栏。第 1 段标准，第 4、10 段挑战。首项赐福，挑战走执火，指定护符。第 10 段逐职业跑第 14–18 次出发。出发序号及档位相同，不用结算好坏挑种子。

| 操作 | 旧第 10 段通关 | 新第 10 段通关 | 首领房承伤中位数，旧 → 新 | 新版全程用时中位数 |
| --- | ---: | ---: | ---: | ---: |
| 追最近敌人，轮放主栏、觉醒和普攻，不喝药 | 35/35 | 17/35 | 607 → 909 | 78.9 秒 |
| 相同轮转，按号令换线、跳或闪避，不喝药 | 35/35 | 35/35 | 607 → 365 | 92.4 秒 |
| 再加常规招式预判和药水 | 35/35 | 35/35 | 330 → 294 | 103.5 秒 |

每组 35 趟都已到达首领。承伤为累计实际命中伤害，含死亡样本，可以超过生命上限。旧版没有号令，前两组输入一致。新版纯轮转分职业胜场依次为剑士 0、法师 4、圣骑 3、刺客 1、守卫 5、祭司 2、元素 2，每人分母 5。主动防守的高胜率说明固定策略仍能破解这些种子。第 4 段不躲仍为 7 胜，首领承伤中位数从 0 到 240。新版本全部模式合计 129 胜、18 败，满足两层破令且通关的 120 趟均拿到指定护符。未将部位变更扩展成额外掉落或更高品质。

### 追加覆盖和复查

另在临时副本仅替换 routes 列表，追加第 2、3、5、6、7、8、9 段挑战，出发序号均为 14，每段七职业分别跑三类输入。起先第 9 段七人站桩全胜，首领房承伤中位数为 0，三灯在同一条线上，横扫很容易顺带破仪式。改成挑战模式下的分线追魂钟，各拍取一次脚下位置，空中光点连到地面，亮灯可拆。场景只展示实际判定，打掉当拍的灯立即撤去圈。补测 the lit bell fixes an echo，覆盖换线、拆灯撤销、下一拍重新取点与实际命中。

这批 147 趟与前表 147 趟分别统计。调整后的纯轮转胜场依次为 7、7、6、5、5、3、7（每段 7 人）。第 9 段首领房承伤中位数升至 199，读号令组为 0，仍偏宽松。全段主动应对均可完成。额外样本中 127 趟通关且达成定向，护符 127 件。无王者单体输出基准工具 sim-balance.mjs 仍有带装 35/35 的结果，原工具并未走五层挑战路线。这里的 17/35 来自同条件整趟对照，不能拿两种测法直接相减当作效果。

### 浏览器实玩

Playwright 独立无头 WebKit。每个角色使用独立出发存档，进入正式包后实际按键移动、战斗、过门、选择赐福和执火，观察结算。没有注入击杀、改写战斗状态或干预掉落。角色开局可由 `node tools/run-watches.mjs --fixtures <空目录>` 生成。战斗开启 effects，测试静音。共 23 趟进入正式结算。除下表三轮七职业，第 9 段额外以剑士（DK86kSuF，66.4 秒）、元素魔导士（最终包 DZipM8s_，58.2 秒）各走完第 41–45 层。两趟均在第一、四、五房破令，拿到本段套装神话护符。23 份结算记录中的页面异常和 HTTP 错误列表均为空。表内是墙钟秒数，含加载、选路和截图开销。第 4 段起点 DirGIxbg 使用简单轮转，中间构建 ojH9du4O 使用主动防守和副栏，两组操作不同，只用于验证真实五房通路，不从时间差推断平衡。第 10 段另开实战，版本见表。胜负以正式结算为准。

| 角色 | 第 4 段起点 | 第 4 段迭代 | 第 10 段 | 第 10 段输入和构建 |
| --- | --- | --- | --- | --- |
| 巡烬剑士 | 胜 55.0 | 胜 56.7 | 胜 122.6 | 主动防守，CngqDsJx |
| 星契法师 | 胜 78.6 | 胜 74.7 | 胜 185.7 | 主动防守，BUzML0tI |
| 惩戒圣骑 | 胜 47.7 | 胜 57.1 | 胜 83.7 | 主动防守，CngqDsJx |
| 幽影刺客 | 胜 53.7 | 胜 54.1 | 胜 94.7 | 主动防守，DK86kSuF |
| 铁壁守卫 | 胜 79.7 | 胜 78.7 | 胜 134.2 | 不主动闪避或喝药，CngqDsJx |
| 狂怒祭司 | 胜 55.9 | 胜 63.9 | 败 113.1 | 不主动闪避或喝药，BYQFdazs |
| 元素魔导士 | 胜 47.3 | 胜 48.1 | 胜 87.5 | 主动防守，BYQFdazs |

第 10 段第 14 次出发，键盘输入取最靠近的一名敌人追打，赐福选首项，执火指定护符。实玩含副栏，判断频率和脚本数值对照不同。星契法师于第 46、48、50 层破令，结算物品记录为护符、神话、破军（charm / mythic / breaker）。祭司在最后一层败退。清房状态下在两个触屏方向继续同一进度，实际点击护符，两个按钮状态均为选中。CngqDsJx 相比 BUzML0tI 只调整血月和提示的布局。BYQFdazs 到 BUzML0tI 另对镜头缩放时的飘字位置做了修正。DK86kSuF 另改领唱的三灯仪式，第 10 段战斗判定相同。最终 DZipM8s_ 仅追加返程门的交互缓冲。

## 2. 命令结果

以下保留输出末尾，临时目录以 $TMP 表示。全套用 JSON 报告保留逐项名称和状态，比较完成后删除原始 JSON。

### npm run typecheck

```text
> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --reporter=json --outputFile=$TMP/gate14/all.json

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=$TMP/gate14/all.json

JSON report written to $TMP/gate14/all.json
```

全量退出码非零。起点 1097 通过、737 失败、5 跳过。终点 1114 通过、737 失败、5 跳过。v2 同为 396 通过、737 失败、5 跳过，按相对路径、完整用例名、状态和重复次数双向比较无差异。v3、v4、v5 共 95 个文件、718 项全过。没有新增 A 类回归。未将历史红项归类为可忽略。

### npm run assets:check

```text
> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 609 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

```text
build/animation-preview.html                    2.16 kB │ gzip:   1.24 kB
build/app/art-furnace_bloom-DrShx6xc.webp       2.22 kB
build/index.html                                2.76 kB │ gzip:   1.39 kB
build/app/charm-CRPgTIy2.webp                  13.68 kB
build/app/title-hd-B2MkDIYL.webp              332.78 kB
build/app/eclipse-o79otbjL.webp               342.48 kB
build/app/invocations-BzjtN30w.webp           483.61 kB
build/app/ashen-serif-BdC3oVHE.woff           821.08 kB
build/app/crescendo-zhtft7JW.webp             973.71 kB
build/app/game-C5-OAu_d.css                   242.94 kB │ gzip:  54.45 kB
build/app/motion-m6EnNGiM.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-DZipM8s_.js                  1,718.11 kB │ gzip: 629.49 kB
build/app/load-B6eJL1Dn.js                  1,896.99 kB │ gzip: 520.85 kB

✓ built in 264ms
```

Sites 托管源码在独立检出目录按锁文件离线安装后再构建。对比本地 build、托管源码 build 和发布的 dist/app，入口和构建产物逐文件相同。未添加运行时依赖，未改动素材或存档键。

## 3. 旧测试变更表

| 文件 | 用例 | 改动 | 原期望 → 新期望 | 依据 |
| --- | --- | --- | --- | --- |
| tests/v5/lessons.test.ts:26、93、120 | every lesson、a press stays on its page、a level gate | 明确 EventTarget 的 Window 类型，运行时仍使用原事件源 | 原样保留 | tsconfig 新增 tests/v5 |
| tests/v5/release.test.ts:83 | shield trails never generate false hits | 负例数组声明为 CombatEvent[] | 原样保留 | 同上 |
| tests/v5/tower.test.ts:109 | plays all 50 connected floors | 标记当前塔房的宽度为非空 | 原样保留 | 同上 |

v2 至 v4 未改。B 类改写、删除均为零。新增 orders.test.ts 五项和 distinct-lessons.test.ts 十二项。第一次检查折返时，守卫破阵炬、祭司甩火流星只靠灼烧跳字也会出现复数命中，收紧为必须有反向命中后重现漏判。在原射程和穿透数内穿过最后一个碰撞体再折返。对手依然能通过换线躲掉回程。

## 4. 假设与实测

- 截图内网页以 838×678 CSS 像素复现。旧标题边界为 x=0、y=103.31、838×471.38，背景在上下重复。新版从 (0,0) 覆盖可视区。另测 1280×720、1920×1080、1024×768、700×860、390×844、844×390、1700×720。八个标题均与视口等宽高，纵向溢出均为 0。838×678 还实际打开舆图。最后一次 DZipM8s_ 构建也复测了相同八种尺寸。竖屏仍保留横版战场，未通过剪掉敌人换取铺满。
- 从交战开始按 16 毫秒步进，先按 D 接近，通过 N 打开传承装配小招。守卫破阵炬旧版 35 后跟灼烧，新版直接命中 35、28。甩火流星从 24 到 24、19。借力撞钟从把敌人拖回来的一击变成自己进场 23、落步 13。剑士双燕回巷在本次对线打出 17、17、13、13。刺客换影钉命中后越过敌人朝左。未改盾击伤害和震屏。
- 纹理按游戏诊断中实际载入的基级宽 × 高 × 4 求和，四舍五入至 MiB。演武场剑士 230 → 152，守卫 141 → 86，祭司和刺客各 139 → 85。文件数量未用作节省量。对清单的 102 张图集、584 帧执行离线 --check，核对非透明像素、边界和目的矩形不重叠。这个变化没有压低素材分辨率，也不能直接解释为进程内存或 FPS 改善。

## 5. 已知问题与未完成项

旧全量测试仍红。战斗数值来自可重现输入，不是人类通关率。中段及满装守卫仍有较高容错。选定的五个终段种子、穿廊套与默认栏不代表所有流派。未覆盖真机、不同 GPU、长时热降频、定制新原画和整套配音。仅使用独立无头 WebKit，未启动用户 Chrome。静音要求之后的页面均断开测试音频输出，不对混音作验收结论。原始抓帧、测试存档和临时目录在验收后清理，仅保留必要的压缩证据及常规回归源码。

## 6. 改前改后拼图

实战帧从真实输入取得，旧包用 tests/v2/combat-browser.py 提供的本地资源服务装载，浏览器由独立的无头 WebKit 驱动。未执行该脚本的 Chrome 启动段。下列序号为按键后循环的采样序号，单步 16 毫秒，受停顿与初始站位影响，不能当作招式动画的绝对帧号。

| 图 | 内容和构建 |
| --- | --- |
| [viewport.jpg](viewport.jpg) | 838×678 标题，左 DirGIxbg 右 CngqDsJx |
| [town.jpg](town.jpg) | 上排城镇同样左右对照，下排新版选角与地图 |
| [touch.jpg](touch.jpg) | CngqDsJx 竖屏标题、守火庭、继续远征后触摸选护符 |
| [chain.jpg](chain.jpg) | 祭司 I 狱链回拽，14、26、36，左 DirGIxbg 右 CngqDsJx |
| [vault.jpg](vault.jpg) | 祭司借力撞钟，10、22、26，同上 |
| [pin.jpg](pin.jpg) | 刺客换影钉，10、18、31，同上 |
| [twins.jpg](twins.jpg) | 剑士双燕回巷，14、36、66，同上 |
| [return.jpg](return.jpg) | 上三排守卫破阵炬，下三排祭司甩火流星，各 18、26、36，同上 |
| [orders.jpg](orders.jpg) | 上排剑士弩阵 CngqDsJx、法师钳阵 BUzML0tI，下排祭司首领两拍 BYQFdazs |
| [contract.jpg](contract.jpg) | 上排 BUzML0tI 快速清房时提示压住标题，右侧 CngqDsJx 提示移至下方。下排祭司败退 BYQFdazs、法师神话结算 BUzML0tI |
| [climb.jpg](climb.jpg) | 第 10 段首领实战，按上表顺序从左到右、从上到下，末格为刺客结算，构建见实玩表 |
| [choir-check.jpg](choir-check.jpg) | 上排剑士，左第 20 层原仪式 DirGIxbg，右第 45 层追魂钟 DK86kSuF。下排元素魔导士同一战斗两次投射 DZipM8s_ |
| [door.jpg](door.jpg) | 刺客连按 E，左 DK86kSuF 误返，右 DZipM8s_ 正常停留 |
