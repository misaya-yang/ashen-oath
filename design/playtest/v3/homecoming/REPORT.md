# M 驿路回城与首领反制报告

起始提交 `5420f94`　结束提交 `a66270a`　验收入口 `build/app/game-CmdhQGKI.js`　2026-12-18

## 1. FR 状态

本次使用独立 Playwright Chromium Headless Shell，无用户浏览器配置。故事进度来自兼容旧档或 Campaign 正常写出的检查点，进入浏览器后由按键和页面控件操作。七房地窟从标题新建独立角色。战斗开启特效。表中路径相对于本次临时目录 `/tmp/oath-home.QRaN1vCv/`，仅作采集记录。按最新清理要求，复核后不保留测试媒体、临时脚本或测试存档。

| FR | 状态 | 代码位置 | 验证 | 实测媒体采集路径 | 边界 |
| --- | --- | --- | --- | --- | --- |
| 回城与接应 | 已完成 | src/domain/homecoming.ts:59、src/domain/Campaign.ts:224、src/game/scenes/HomecomingScene.ts:42 | homecoming.test.ts 全接、跳过、撤退、错路与读档，五站实际走位 | finals/1-contact.jpg、finals/2-door-jetty.jpg、finals/4-door-store.jpg、finals/5-door-court.jpg | 允许跳过对话，信号仅本趟有效，获胜才计归队 |
| 居民生意与分解 | 已完成 | src/domain/Campaign.ts:230、src/domain/gear.ts:433、src/ui/Homecoming.tsx:103 | homecoming.test.ts、forge-safeguards.test.ts，实际交付后刷新 | ui/wonq2-smith.jpg、ui/wonq2-ordered.jpg | 两单各限一次，扣款与记账一起存盘 |
| 首领反制 | 已完成 | src/data/regionalEncounters.ts:67、src/game/combat/EncounterField.ts:103、src/ui/bossReadout.ts:86 | boss-ritual-counter.test.ts、七房地窟和挑战实战 | reel/keep.webm、reel/bells.webm、reel/tomb.webm、reel/hard.webm | 使用战斗时钟和真实落点，保留 4.5 秒处决 |
| 视觉、声音与触屏 | 已完成 | src/game/animation/ActorView.ts:207、src/game/audio/Soundscape.ts:192、src/game/vfx/contactBodyInk.ts:138、src/ui/gear.css:372 | 三职业技能书与进阶招式、门牌与触屏工坊、翻牌和秘境增幅印记 | reel/crew1.webm、reel/crew2.webm、ui/afterq3m-gear.jpg、ui/wonq3m-flip.jpg | 390×844 触控菜单，战斗按键使用自动化键盘 |
| 进场性能 | 已完成 | src/game/animation/combatWarmup.ts:6、src/game/animation/load.ts:52 | 独立上下文三次采样、entry-performance-browser.py 断流恢复及限速用例 | 采用资源时序与网络事件记录 | 旧的 8 个重复请求是再校验，没有按整图大小重复计算节省量 |

## 2. 命令结果

`npm run typecheck`

```text
> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

`npm test -- --reporter=dot tests/v4 tests/v3`

```text
Test Files  84 passed (84)
Tests  644 passed (644)
```

`npm test -- --reporter=json --outputFile=…` 全量运行。按 v2 的相对文件名、完整测试名和状态组成多重集，对比同一套依赖运行的起始提交。

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-home.QRaN1vCv/allfinal.json
JSON report written to /tmp/oath-home.QRaN1vCv/allfinal.json
baseline.json [1033, 737, 5]
allfinal.json [1040, 737, 5]
v2 Counter({'failed': 737, 'passed': 396, 'skipped': 5}) identical True
```

`npm run assets:check`，此前已运行 `node tools/check-assets.mjs --write`。

```text
> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs
已校验 609 个实际资源，167 张图集，1412 个载入帧。
```

`npm run build`

```text
computing gzip size...
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/index.html                         2.76 kB │ gzip:   1.39 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/title-hd-B2MkDIYL.webp       332.78 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-BBosIxst.css            186.71 kB │ gzip:  42.81 kB
build/app/motion-le9Cyw4o.js             5.18 kB │ gzip:   2.99 kB
build/app/game-CmdhQGKI.js           1,754.82 kB │ gzip: 689.98 kB
build/app/load-DeVrO5FX.js           1,822.24 kB │ gzip: 493.82 kB

✓ built in 222ms
```

## 3. 旧测试变更表

| 文件 | 测试名 | 改写或删除 | 期望变化 | 依据 |
| --- | --- | --- | --- | --- |
| 无 | 无 | 无 | 无 | A、B 类旧测试均未改动。新增 7 项，不变更旧档、重领、经济、清单或焦点测试。 |

## 4. 假设

- 回城让玩家看到战果。向来客承诺、走支路接人、回来交工都是可选动作。老玩家可以从终章补接，不强迫重走已完成的整条剧情。
- 两种工单各换一张残页。修跳板等第一单用 6 炉铁与 120 烬魂。当地委托交付后，拓印用 2 铭尘与 180 烬魂。五地总上限 10 张，神话图鉴原定向配方仍需 12 张。常规分解和刷图仍有用途。
- 新开标准与挑战战役首领在 1.2 秒内受到超过约 11.5% 生命的伤害时可预警反震。起手后落点不再追人，进入开口、崩解、转相或死亡会撤销反震。探索难度保留宽容节奏。
- 进阶技能、召回动作及防反采用相同战斗逻辑。没有增加演武场或自动化专用战斗分支。

## 5. 已知问题与未完成项

全量测试仍有 737 项历史失败和 5 项历史跳过，v2 逐项无状态变化。七职业对战属于固定首领和轮转下的校准，不能代表所有装备、词缀、玩家能力和长线通胀。移动端由 Chromium 触控模拟，未覆盖真机 Safari。视听复核采用画布带声录制、抽帧、独立 HTML 界面截图和音轨试听。固定时钟会压缩短片时长，战斗秒数取自事件。

## 6. 改前改后拼图清单

- `compare-final.jpg`。由 `tests/v2/combat-browser.py --awakening-frames --job swordsman` 两次实跑的 014、033、046、059、074 帧拼合。上行 `BOTsSf-r`，下行 `CTdem8hy`。验证剑士觉醒动作未受影响。
- `boss-compare.jpg`。相同路线与职业的锁墓堡主两相，对比 `BOTsSf-r` 与 `CTdem8hy`。反震读条、门框和命中另见采集帧 `keep/attack-reprisal-2.jpg`、`keep/attack-gate-2.jpg`。
- `market-compare.jpg`。封蜡墓市 `rd4/1-arrival.jpg` 与 `play9/1-arrival.jpg`。修正剧情地图单独加载行军图集时出现的缺帧方块。
- 末轮仅调整清房 HUD。门牌由 `play9/5-door-court.jpg` 与 `finals/5-door-court.jpg` 对照。连击读数改放左侧。终章上门、盐闸下门与流渣槽下门均测到同时显示时拾取提示底边 509、交互提示顶边 520，间隔 11 像素。

各图为当次复核清单。原始测试资料按要求清理，保留正式用例、命令和本报告的计量结果。
