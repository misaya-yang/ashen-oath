# ENCOUNTER-LIFE 报告

起始提交：4c90c04　结束提交：f13af0b　构建哈希：game-DLNHRFeo.js

本报告记录怪物、NPC 独立分支，不把其它分支的改动计入结果。

## 1. FR 状态

| FR | 状态 | 证据：代码位置（文件:行） | 证据：测试名 | 证据：截图或录像路径 | 部分完成时缺什么 |
| --- | --- | --- | --- | --- | --- |
| FR5.3 近战包抄与轮替 | 已完成 | src/game/ai/EnemyDirector.ts:71–104, 327–367 | pack-counterplay：同侧三人只让一个绕背，队友占据另一侧后有人守正面 | [首房逐帧](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/formation.webp) | — |
| FR5.3/5.5 弩手换线且留出反应时间 | 已完成 | src/game/ai/shootingLane.ts:10–48；src/game/ai/EnemyDirector.ts:181–185, 230, 368–375 | pack-counterplay：弩手不再往斜挡弩线的盾后挤（两侧；180 帧内出箭，前摇 >0.4 秒，挪开后未命中） | 此项用战斗事件和命中判定验收，非首房截图 | — |
| FR5.1/5.7 爆瓮反制，不额外送击杀 | 已完成 | src/game/combat/Foes.ts:762–785；src/data/districtRoster.ts:13 | pack-counterplay：点燃后撤出，借陶瓮撬开盾；爆瓮只影响圈内普通敌人 | [炭窑](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/kiln.webp)；教学见 [驻地第 5 行](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/residents.webp) | — |
| 驻地迎语、询问敌情 | 已完成 | src/domain/residentVoice.ts:39,65；src/game/scenes/townSpeech.ts:8；src/game/scenes/Scenes.ts:454–494；src/ui/Panels.tsx:158–178 | resident-voice：首访/接取/交还；跟随追踪和转职；旧档四镇的房间和敌人实核 | [驻地对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/residents.webp) | — |

**首房对照。** 新法师从主菜单出生，镜头下的站位、职业和难度一致，不给战斗输入。1.77 秒，旧版两个步卒都选了绕背；新版一人让出冲锋线，另一人绕行。2.37 秒，法师均在 (146,445)，荆犬均在 (122,426)。旧版两个步卒的脚点是 (254,400)、(234,369)，新版是 (233,436)、(284,398)，横向间距从 20 增至 51。现在前者起手、后者错步接应。此为一组同步截帧，不是全局均值。

**反制。** 引爆只借用伤害区的中心、纵深和高度，给范围内未受保护的普通杂兵一次失衡和破绽，不扣这些敌人的血。不开连环点火，不波及精英和首领。演示测试的盾兵不走动，方便隔离格挡变量；角色靠方向输入出圈，再走回正面普攻。只在真实攻击命中后扣血。五个新增战斗测试原样放回 4c90c04 全部失败，放到本分支全部通过。

**驻地。** 从守火人处点“打听缠根庭院的敌情”，法师能得知废弃炭窑怎样借爆瓮破阵；接取“第七盏窗灯”后，守火人不再重复首访台词。接近铁匠、教头，分别得到杖芯和施法站位提示。不抢话，停留不循环，不替玩家交任务或领材料。

## 2. 命令结果

全量：890 通过、731 失败、5 跳过。基线 879 通过、731 失败、5 跳过。两次 JSON 以 tests/ 下相对路径和完整测试名做多重集差分，新增失败 0、消失失败 0。失败均为基线 v2，不据此声称全量通过。另跑 v3+v4：65 文件、488/488（基线 477），含 11 个新增用例。

### npm run typecheck

```text
> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --maxWorkers=2 --reporter=default --reporter=json --outputFile.json=/tmp/ao-monsters-after.json

```text
50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[636/636]⎯


 Test Files  215 failed | 116 passed (331)
      Tests  731 failed | 890 passed | 5 skipped (1626)
   Start at  02:00:31
   Duration  27.87s (import 49%, tests 47%, transform 3%, worker 2%)

    Isolate  331 workers spawned · ~59ms startup each (spawn + environment, per file)
             at least ~9.73s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to /tmp/ao-monsters-after.json
```

### npm run assets:check

```text
> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

```text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-D4MtSNof.css            117.68 kB │ gzip:  27.61 kB
build/app/motion-DEvPpwHl.js             5.17 kB │ gzip:   2.99 kB
build/app/game-DLNHRFeo.js           1,324.99 kB │ gzip: 439.97 kB
build/app/load-BRb3TRa3.js           1,814.67 kB │ gzip: 491.33 kB

✓ built in 234ms
```

**追加生产检查。** 剑士新旅程走 tests/v3/m3-first-encounter-browser.py，旧版/新版均清首房两波 6 只，HP 220，经验、烬魂各 70，铜扣 1。首次新版运行脚本在固定的 750ms 截点仍读到 WorldMap；原样重试通过。后续扩展检查用到场景条件再开始移动，沿用原脚本首房检查，进炭窑后走相同策略但不强制各帧相同位置。新版 1.467 秒弩手射箭，第二波 7.733 秒背瓮炭鬼原地引燃，剑士斜向撤离；8.867 秒引爆，荆犬 78 HP 不变，获得 0.82 秒破绽，剑士 208 HP 不变，仅背瓮炭鬼自爆记一杀。页面出现“借火破阵 · 1 名敌人失衡”。未修改测试文件、存档或游戏状态。

## 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 依据 FR |
| --- | --- | --- | --- | --- |
| 无 | 无 | 无 | 无 | 无 |

新增 tests/v4/pack-counterplay.test.ts（5 项）和 tests/v4/resident-voice.test.ts（6 项）。

## 4. 假设

- 步卒根据已观察到的玩家和队友位置分工；不预测冲锋落点，不改已发出的攻击，不额外获取攻击名额。
- 驻地只提示下一次正常出发会遇到的首位地区特色敌人。NPC 依任务、职业和可交还战利品改变台词；不持久化新字段。

## 5. 已知问题与未完成项

- Chrome 生产包实走覆盖了从主菜单、驻地到缠根庭院首房、炭窑引爆。弩手两侧斜挡、爆瓮撬开盾兵在战斗模拟器中单测；浏览器实际震到的是荆犬。未验证触屏、Safari 或每一种旧存档组合。
- 继承的 v2 失败不在本次修复范围。未调整生命、伤害、掉落、每房人数或首领招式。

## 6. 改前改后拼图清单

以下图均左为 4c90c04 的 game-D0vy2mfc.js，右为 f13af0b 的 game-DLNHRFeo.js。原图来自独立 Chrome 159.0.8154.59 上的 1280×720 页面；拼图仅裁剪、缩放、标行号和压缩。

1. [formation.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/formation.webp)：缠根庭院首房，荆犬冲锋与双步卒。按战斗时钟 1.30、1.77、2.10、2.37、2.52、2.77、3.22 秒采样。
2. [residents.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/residents.webp)：依次为首访、接取后、走到铁匠、走到教头、对话附页（旧版无此话题，对照默认对话）。前两张拼图用 start.py --no-browser --port 8897 运行各版生产包，隔离常用地址的存档；新旅程 → 法师 → E → 询问敌情（新版） → 接 q1 → Esc → D 2.58 秒 → D 0.835 秒 → Tab → 缠根庭院 → 进入。战斗只读取页面公开快照、无状态写入。两版页面异常和 HTTP 4xx/5xx 均为 0。
3. [awakening.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/awakening.webp)：用仓库 tests/v2/combat-browser.py --job mage --awakening-frames 分别指向两份生产构建，在演武场记录 falling_sun 的 14、59、72–79、93 帧。两版均通过原脚本招式顺序、受击扣血和页面异常断言；这是演武场回归，不用于证明战役敌人行为。序号为脚本截图步数，起始帧有微小偏差。
4. [kiln.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/ENCOUNTER-LIFE/kiln.webp)：废弃炭窑第二波，两版各取引燃、爆裂两帧。旧版荆犬在圈外，新版在圈内；图仅展示两个真实战况，不是同站位机制对照。等站位的隔离复验见 pack-counterplay.test.ts:55,74。
