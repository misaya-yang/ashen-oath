# M7 报告 · 近身金光与发布复测

起始提交 `e330418`　结束代码 `1df1be5`　构建 `game-DirGIxbg.js`　Sites 源码 `d81c892`

## 1. FR 状态

| 项目 | 状态 | 代码位置 | 验收 | 证据及限制 |
| --- | --- | --- | --- | --- |
| 守卫四段与七人贴身 | 已完成 | src/game/animation/ActorView.ts:704、src/game/vfx/CombatEffects.ts:1340、src/game/vfx/contactBodyInk.ts:82、src/game/vfx/ImpactVfxPool.ts:740 | tests/v5/release.test.ts:70、82 及 tests/v4/guardian-shield-contact.test.ts | [四段](shield.jpg) · [六人](company.jpg) · [命中](qa.json) |
| 触屏与小招 | 已完成 | src/ui/TrainingBench.tsx:56、src/ui/HUD.tsx:364、src/ui/manual.css、src/data/lessons | 实点测伤、重置目标、清冷却、招式和流派。解码全部小招图标 | [竖屏](phone.jpg) · [横屏](touch.jpg) |
| FR7.1 双配装 | 已完成 | tools/sim-balance.mjs:96、111，src/data/advancedArts.ts:107、127、178、181、212 | node tools/sim-balance.mjs | [两组战斗](balance.txt) |
| FR7.2 性能 | 部分完成 | src/game/vfx/contactBodyInk.ts:43 | WebKit 27.2，Apple GPU，实时输入，特效开启 | [四视口](qa.json)。未取得独立显存、SwiftShader 或实体手机数据 |
| FR7.3 存档与历史测试 | 部分完成 | src/domain/Campaign.ts:118、133 | tests/v5/release.test.ts:12、31，v2 全量状态比较 | 三种存档往返通过，旧测试红项仍在 |
| FR7.4 可玩版本 | 已完成 | 各阶段见[实施与取舍](../../../../docs/v5/IMPLEMENTATION.md) | 守火庭到演武，七人 J，四组实战，触屏测伤，剑士和法师 G，重建 Sites 产物 | [试玩](trial.jpg) · [觉醒](wake.jpg)。发布为公开试玩版，未认定草案全项达标 |

### 调整依据

角色被普通敌人局部遮挡时，旧代码将整张角色原画填成浅蓝色再叠加。保留原色、姿势和透明度后，薄边只出现在原画外侧。敌人维持实色。另一处问题是普通白色星芒和飘字同时遮住盾面。现在金边从盾面插槽生长，前推、架盾、挑起和下砸有不同传播方向。落盾沿地面展开，空挥、空手、盾离手和次生伤害不会生成盾面命中。弱闪与精简特效另有衰减。

在同一演武对局起点按 J，四次实际扣血分别为 30、28、32、10，最后一击受余血限制。两版相同。六人的首次实际扣血也逐项相同。本阶段未改盾击的普攻倍率、停顿和震屏。另按二十秒持续输出复核进阶轮转。焚影拔刀斩 6.5 → 5.5 秒，擒敌砸盾 8.5 → 7 秒，城门连壁推 7.5 → 7 秒，雷翼滑翔冲与极寒冲浪步均从 7.5 → 8.5 秒。原先穿廊套最高偏差为 +18.2%，见 [M6](../M6/balance.txt)。

## 2. 命令结果

~~~text
$ npm run typecheck
> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
~~~

~~~text
$ npm test -- --reporter=json
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/ashen-release.6HIqxs7o/gate7b/all.json

JSON report written to /tmp/ashen-release.6HIqxs7o/gate7b/all.json
~~~

~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play

·····························································································································································································································································································································································································································································································································································································································································································································

 Test Files  93 passed (93)
      Tests  701 passed (701)
   Start at  05:04:36
   Duration  3.37s (tests 50%, import 35%, transform 13%, worker 1%)

    Isolate  93 workers spawned · ~84ms startup each (spawn + environment, per file)
             at least ~781ms faster with isolate: false — reuses workers across files instead of one per file
~~~

~~~text
$ npm run assets:check
> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 609 个实际资源，167 张图集，1412 个载入帧。
~~~

~~~text
$ npm run build
build/animation-preview.html                    2.16 kB │ gzip:   1.24 kB
build/app/art-furnace_bloom-DrShx6xc.webp       2.22 kB
build/index.html                                2.76 kB │ gzip:   1.39 kB
build/app/charm-CRPgTIy2.webp                  13.68 kB
build/app/title-hd-B2MkDIYL.webp              332.78 kB
build/app/eclipse-o79otbjL.webp               342.48 kB
build/app/invocations-BzjtN30w.webp           483.61 kB
build/app/ashen-serif-BdC3oVHE.woff           821.08 kB
build/app/crescendo-zhtft7JW.webp             973.71 kB
build/app/game-BgIV8Z0W.css                   237.68 kB │ gzip:  53.32 kB
build/app/motion-D_X-Itt7.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-DirGIxbg.js                  1,706.76 kB │ gzip: 626.72 kB
build/app/load-CVqFep6f.js                  1,875.42 kB │ gzip: 511.72 kB

✓ built in 236ms
~~~

全量 1097 通过、737 失败、5 跳过。起点 1093 通过、737 失败、5 跳过。v2 共 1138 条，396 通过、737 失败、5 跳过。按相对文件、完整用例名、状态与重名次数双向比较完全相同。新旧测试均未筛掉失败项。v3、v4、v5 合计 93 个文件，701 项全过。Sites 使用原项目的依赖锁和托管配置独立重建，两个 build 目录递归比较一致。

## 3. 旧测试变更表

无 A、B 类用例改写、删除或新增跳过。新增四项行为测试，覆盖旧档补偿、跨档防重复结算、方向和地面冲击、空挥及弱闪。模拟器保留原样本和检查，把裸装上限从 15% 收紧到 12%，补上带装持续输出和爆发的硬检查。

## 4. 假设与实测

全程复用一份隔离的无头 Playwright WebKit，使用正式构建。训练和实战沿用项目同一套输入、动作和伤害代码。访客上下文独立，未接触个人浏览器。启用 effects，画面步进对比采用 16 ms 时钟与浏览器截图。性能测试另取没有暂停时钟的实时对局，D 接 J、U、I、O、P、G 组合，包含动作与冷却时间。

| 视口 | 职业 | rAF 样本数 | 平均 FPS | p99 帧间隔 | 直接观测的命中事件 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1280×720 | 守卫 | 278 | 59.97 | 19 ms | 17 |
| 1920×1080 | 刺客 | 278 | 60.13 | 22 ms | 18 |
| 844×390 | 祭司 | 279 | 60.09 | 27 ms | 17 |
| 390×844 | 元素 | 278 | 60.13 | 22 ms | 30 |

各组横向页面溢出为 0，未观察到页面异常或 HTTP 失败。另测 375×667 的测伤和招式书。依次点击七人共 21 个流派，实际加载并解码图标，每个职业的 15 或 33 个小招地址互不重复。复用原有授权图标，跨职业与基础招式仍有共用。未新增素材。

## 5. 已知问题与未完成项

完整 npm test 仍为失败。旧接口、输入、历史数值与画面断言需分批核验，未将全部红项判定为过时。连续实测是短时间窗口，无法外推到耗电、长时内存、低配设备和所有技能搭配。带装五种子各职业均 5 胜，元素魔导士所受伤害中位数为 0，远程压制仍有优势。胜率仅表示指定轮转和首领种子。

## 6. 改前改后拼图

左列 D7sQktGw，右列 DirGIxbg。均为实机浏览器帧裁切和缩放，未重绘画面。

- [守卫](shield.jpg) 从上到下为贴身、前推后 96 ms、架盾、上挑、落盾及落盾余光。中间三次取收到命中后 32 ms。
- [其余职业](company.jpg) 为剑士、星契法师、圣骑、刺客、祭司、元素魔导士。首击后 96 ms。
- [觉醒](wake.jpg) 使用 tests/v2/combat-browser.py 的 awakening_frames 与同一 WebKit 实例比较剑士 G 的第 33、59、77 帧。法师另验新版完整七段事件与实际掉血。
- [守火庭与招式](trial.jpg)、[横屏](touch.jpg)、[竖屏](phone.jpg) 只展示发布包。
- 带声试录的临时路径为 `/tmp/ashen-release.6HIqxs7o/watch/play.webm`。守卫从标题经守火庭进演武，记录四段普通攻击、技能与觉醒，1280×720、VP9 和 48 kHz Opus。浏览器画面与 WebAudio 输出分流采集，拼接供检查。已查看关键帧并试听，按清理要求删除视频和原始轨道。保留本页链接的压缩验收证据。
