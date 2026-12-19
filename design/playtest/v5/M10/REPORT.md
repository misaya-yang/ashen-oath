# M10 验收 · 进图等待与技能演出

基线 `990de13`，入口 `game-2QUV5ZGS.js`。结束提交可用 `git log --diff-filter=A -1 --format=%H -- design/playtest/v5/M10/REPORT.md` 定位。正式包 `game-CXZuT2M2.js`、`load-CJktmb69.js`。

## 1. FR 状态

| 项目 | 状态 | 代码位置 | 验证 | 证据 |
| --- | --- | --- | --- | --- |
| 首屏取消串行下载 | 已完成 | index.html，src/game/animation/load.ts:138 | 正式包注入清单 404、超时、背景坏图，三次均显示错误，点重新读取恢复到选角 | 下方浏览器数据 |
| 进城、地图与续玩 | 已完成 | tools/scenePacks.ts:20，src/game/animation/sheetPacks.ts:25，src/game/animation/load.ts:173 | tests/v5/scene-packs.test.ts 逐帧文件字节还原，拦截全部 .bin 为 404 后从首页入城、入图、Y 出招 | 下方三轮实测 |
| 小招出手与命中 | 已完成 | src/game/vfx/CombatEffects.ts:467，src/game/vfx/WeaponArtInk.ts | tests/v5/strike-light.test.ts 飞盾碰撞位置，七人 1–4 实玩 | [守卫、刺客、祭司](hit1.jpg)、[剑士、圣骑、元素、法师](hit2.jpg) |
| 觉醒蓄力、分段和落地 | 已完成 | src/game/vfx/SkillSpectacle.ts:358，src/game/vfx/strikeLight.ts:15 | tests/v5/strike-light.test.ts 七职业运动轨迹与双向落光，正式包 N 选二觉再 G | [前三人](prima.jpg)、[其余四人](p2.jpg) |

### 实玩记录

使用 Playwright 无头 WebKit 27.2，全程静音，隔离上下文，不读取用户浏览器。调取 `tests/v2/combat-browser.py` 的静态服务，运行实际 Vite 输出。测试脚本只用公开界面、键盘与已有快照功能。特效开启。通过首页选择守卫、直接入城、Tab、盲灯林道、进入地下城，等待 1.3 秒后刷新并继续角色。以导航发起至按钮可见、场景就绪的墙钟时间计，续玩单独从刷新起算。请求数只计 HTTP，排除内存 URL。世界场景切换保留主角贴图，释放敌人。复用同一个浏览器进程，各次新建上下文。

改前 Sites 两次冷启动的选人时间为 6.54、6.25 秒，进城为 10.14、9.12 秒，进林道为 11.91、10.81 秒。资源时间线显示清单 preload 与 XHR 各发一次，随后才下载背景图。重做后页面只请求一次清单，和背景并行，图片由 Phaser 复用。启动不预取尚未使用的地窟图。技能图标、原 24 个音效各用一个按需分块。碰到缓存拒绝、缺包或大小不对，仍走正常网络路径。

受控复测使用同一台电脑，每个 HTTP GET 在响应前延迟 180 毫秒，交替执行改前和改后，各三轮。此项测量反映请求等待，不能推算线上带宽或手机帧率。

| 测量项 | v22 三轮 | 本次三轮 | 中位数变化 |
| --- | --- | --- | --- |
| 看到选人，毫秒 | 1021 / 1022 / 992 | 996 / 991 / 1023 | 1021 → 996 |
| 进入城镇，毫秒 | 2269 / 2275 / 2236 | 1664 / 1713 / 1709 | 2269 → 1709 |
| 进入林道，毫秒 | 4427 / 4418 / 4373 | 2275 / 2315 / 2402 | 4418 → 2315 |
| 首次进图请求 | 107 / 107 / 107 | 35 / 35 / 35 | 107 → 35 |
| 刷新并继续，毫秒 | 1330 / 1423 / 1178 | 1080 / 1072 / 1091 | 1330 → 1080 |
| 刷新续玩新增请求 | 94 / 94 / 94 | 21 / 21 / 21 | 94 → 21 |

首轮用 Cache Storage，当前 WebKit 隔离上下文刷新后失去了先前的条目。改用独立的 IndexedDB，仅存按组压缩的图像字节，三轮刷新均未再次请求图像包。构建校验逐一还原切片并与交付文件对照，不改变原图、图集逻辑帧、音频来源或角色进度。该轮实玩没有页面异常或非预期 HTTP 错误。

### 特效回溯

从 `4933f8d` 还原 v21 并与 v22 核对。v22 的近战觉醒手绘层尺寸系数 1.05 → 0.65，透明度 0.97 → 0.34，存续 320 → 215 毫秒。原全屏白闪改为边缘亮、中心弱。小招的武器绘制提前返回，还会拦截职业专属起手与落点。首轮补光后再次对照发现反击护盾、狂化与祝福仍缺失，因而保留真实武器运动并恢复独立的起手与落点绘制。高速连续命中限制局部光源数量，低闪模式再次减光，地面反光位于人物下方。伤害、冷却、判定和震屏参数未改。

## 2. 命令结果

v3–v5 共 1021 通过。全量 1417 通过、737 失败、5 跳过，退出码 1。基线全量 1408 通过、737 失败、5 跳过。比较两份 JSON 的 v2 文件、测试全名和状态，396 通过、737 失败、5 跳过，没有差异。命令输出截取最后 15 行，临时目录和仓库路径已缩写。

### npm run typecheck

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --reporter=dot --reporter=json --outputFile.json=$TMP/gate6/all.json

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[639/639]⎯


 Test Files  217 failed | 171 passed (388)
      Tests  737 failed | 1417 passed | 5 skipped (2159)
   Start at  11:02:19
   Duration  27.76s (tests 50%, import 46%, transform 3%, worker 1%)

    Isolate  388 workers spawned · ~136ms startup each (spawn + environment, per file)
             at least ~5.73s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to $TMP/gate6/all.json
```

### npm test -- --reporter=dot tests/v3 tests/v4 tests/v5

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 $REPO

·····························································································································································································································································································································································································································································································································································································································································································································································································································································································································································································································································

 Test Files  122 passed (122)
      Tests  1021 passed (1021)
   Start at  11:02:13
   Duration  6.57s (tests 54%, import 37%, transform 8%, worker 1%)

    Isolate  122 workers spawned · ~110ms startup each (spawn + environment, per file)
             at least ~1.39s faster with isolate: false — reuses workers across files instead of one per file
```

### npm run assets:check

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 609 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

```text
build/app/movement-8ef43c30a41b8d56.bin         762.57 kB
build/app/ashen-serif-BdC3oVHE.woff             821.08 kB
build/app/rootwarden-f5a5b8986d3f6e02.bin       851.02 kB
build/app/crescendo-zhtft7JW.webp               973.71 kB
build/app/mage-73a38658b2badd7c.bin           1,121.08 kB
build/app/sanctuary-bdc495a5fffa3f83.bin      1,332.68 kB
build/app/v3_hero_sword-b0d4a8911f8b94b9.bin  1,811.62 kB
build/app/game-U1ahkBOy.css                     279.67 kB │ gzip:  62.16 kB
build/app/motion-Pe1yxGKY.js                      5.18 kB │ gzip:   2.99 kB
build/app/barIcons-DZiX-Od2.js                  126.37 kB │ gzip:  90.99 kB
build/app/impactBank-B6TCZxBI.js                304.63 kB │ gzip: 129.65 kB
build/app/game-CXZuT2M2.js                    1,908.25 kB │ gzip: 706.99 kB
build/app/load-CJktmb69.js                    1,943.35 kB │ gzip: 539.15 kB

✓ built in 297ms
```

## 3. 旧测试变更表

未改动旧用例，A、B 类均无变更。新增九条回归测试，覆盖资源包还原、七人觉醒的运动位置与终击扩散、飞盾接触光。

## 4. 假设

使用当前既有美术，优先表现武器和落点。保留中心低遮挡的闪光，允许背景体现大招规模。资源包是构建输出，现有清单与逐文件路径继续保留。图像缓存与冒险、地窟存档相互独立。

## 5. 已知问题与未完成项

网络带宽、首次解析脚本、GPU 上传和设备缓存策略仍可能影响等待时间。首个完整构建额外生成约 11 MiB 的分组副本，运行时按需请求。首次进入时旧设备仍需解码。以上测试不包含真机 Safari 或 Chrome，也未进行声音主观试听。全量旧版失败未清零。

## 6. 改前改后拼图清单

每个职业连续两行，上行为 v22，下行为本次。1280×720，按键后 16 毫秒步进，只裁切、缩放和拼接。对照包含起手、命中和收势的不同时点，瞬时飘字可能有差异。技能效果时间只作画面对照，不用来推断伤害。

- [守卫、刺客、祭司觉醒](prima.jpg) 从左到右为一觉第 35、46、85 步，二觉第 46、85 步。
- [剑士、圣骑、元素、法师觉醒](p2.jpg) 一觉第 35、85 步，二觉第 57、85 步。
- [前三人数字栏](hit1.jpg) 依次为 1、2、3、4 的第 14、22、41、22 步。
- [其余四人数字栏](hit2.jpg) 依次为 1、2、3、4 的第 14、22、14、22 步。

只留压缩证据，删除原始帧、运行时临时存档、日志与发布归档。
