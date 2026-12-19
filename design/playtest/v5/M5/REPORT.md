# M5 · 招式书、工坊、战况和奖励界面

正式版本 C1q4jOKW。用守卫新档对照最初界面。招式书从纵向长弹窗改成原画、索引与即时详情。七人共用研习和连契配装两章，保留重修、存入、装配、手搓、符文与副栏。工坊可以直接在目录点选铸造特效。舆图用目的地原画与路线索引，暂停、旅途手记、触控及翻牌重做层次。修复冷却提示穿越到结算、翻牌提示覆盖下一张卡、序号窄列断行、星契画面切脸、塔图选中项说明竖排。战场上方空白用于可读的血量、架势和反击提示。选择执火会保留一格给神话，两箱全满拒绝付费。

正式包 1280×720 和 390×844，从守卫开招式书，把轮盾飞扇换到 U，切至本体进阶与被动，再开印记页。星契点凝霜针、开工坊与定向合成。装配按钮最下沿桌面 625，手机 817。桌面元素魔导士执火，45.87 秒，315 连击、受伤 20，翻牌后去第六层。翻牌回执与四张卡同屏。无 JS 异常或失败响应。战局竖屏图来自前版 CpY2AFTJ，后续调整了触控外圈、翻牌反馈与地图副标题。

## 回归与 B 类登记

同一轮 BpESnI0S 在 localhost:8080 调用 tests/v4/party-browser.py 的 hero 逐人验证七职业蓄力、试装符文、招式绑定和进阶实放。首轮元素魔导士旧脚本硬要星契的 mage_charge 与 mage_prism，实际元素使用 elementalist_gather 与 elementalist_prism。按 tests/v4/party-1217.test.ts 各自核验蓄力起手与命中，增加弹道释放、职业身份、无挥剑检查。脚本重跑七人通过。这是唯一 B 类更新。另跑 tests/v3/field-manual-browser.py 和 art-weave-browser.py，含 320×568、568×320、热键重映射及旧档连契。全量 v2 的文件、用例名和结果逐一与基线一致。

node tools/sim-balance.mjs 保持原有输出范围检查，增加同一套穿廊史诗 +4 和温锻 8/6，五种种子。35 次标准首领战全胜。中位 9.25–11.6 秒，带装持续输出偏差 −14.0% 至 +18.2%，元素偏高。固定装等未覆盖全部构筑。

## 验收与复现

在 http://localhost:8080/ 下以正式构建验收。Browser plugin not available，采用 Playwright Chromium headless shell 独立上下文。测试存档为隔离副本。

~~~text
$ npm run typecheck

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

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
build/app/game-CqGcQKkr.css                   232.41 kB │ gzip:  52.31 kB
build/app/motion-le9Cyw4o.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-C1q4jOKW.js                  1,695.62 kB │ gzip: 623.35 kB
build/app/load-DeVrO5FX.js                  1,822.24 kB │ gzip: 493.82 kB

✓ built in 260ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  90 passed (90)
      Tests  678 passed (678)
   Start at  04:23:17
   Duration  3.24s (tests 49%, import 37%, transform 12%, worker 2%)

    Isolate  90 workers spawned · ~86ms startup each (spawn + environment, per file)
             at least ~778ms faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate5/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate5/all.json
~~~

全量 1074 通过、737 失败、5 跳过。B 类更新见上节，A 类未改。

![before](before.jpg)

![flip](flip.jpg)

![forge](forge.jpg)

![mage](mage.jpg)

![manual](manual.jpg)

![map](map.jpg)

![pause](pause.jpg)

![phone](phone.jpg)

![portrait](portrait.jpg)
