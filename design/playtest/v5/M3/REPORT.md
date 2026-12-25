# M3 · 最后一句话

构建 CUIcjeSB。沿用六位执誓者已有的遗言和无王之书原文，按剧情给每场胜利配置信物、收信人、回信和下一幕的去处。首领开场横幅原来遮住中线；现在交手即收，转阶段台词回到各自的动机。结算回忆只在主动展开时占满画面，能倒回、关闭，不强制重复播放。若已在书中落笔则沿用原选项。城镇收到信后获得羁绊，可携带一位居民的叮嘱，影响截锋削势、短盾或冷却。六幕内容见 src/domain/letters.ts。支持旧档完成过章节后回来送信。外城行商、铁匠、教头按实际居民分开，保留老档原城好感，不推测老档送给过哪位异城同职居民。

1280×720，读取 first-rootcourt-chief-thorn.raw.json，开启效果和声音。移动、使用 U/I/O/P 与 J，破势后按 E。击败赫尔，读到“树……还会开花么？”，展开第七盏窗灯，读到第三句，选择剪灯芯。第一次选项被裁至首屏外，改成独立剧场后两项同屏。回城在璃灯身边按 E 转述，记录 oil、keeper 3 点、随身托付 keeper。重进六连战，主动出招时无斜幅遮住角色和怪物。另以城镇存档核对弦生、织沫与赤穗，分别使用 gray-scribe、moon-pilot、snow-standard；末位用 390×844。无页面异常和失败响应。未逐一实打其余五章。tests/v5/letters.test.ts 覆盖送信防重、同职不同城、前三幕立场、双驿站。v2 逐用例状态与基线一致。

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
build/app/game-HpEOYNPT.css                   194.87 kB │ gzip:  44.72 kB
build/app/motion-le9Cyw4o.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-CUIcjeSB.js                  1,682.73 kB │ gzip: 618.71 kB
build/app/load-DeVrO5FX.js                  1,822.24 kB │ gzip: 493.82 kB

✓ built in 253ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  89 passed (89)
      Tests  673 passed (673)
   Start at  03:52:21
   Duration  3.26s (tests 48%, import 39%, transform 11%, worker 2%)

    Isolate  89 workers spawned · ~93ms startup each (spawn + environment, per file)
             at least ~828ms faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate3/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate3/all.json
~~~

全量 1069 通过、737 失败、5 跳过。未调整旧测试期望，无 B 类改写或删除。

![memory](memory.jpg)

![pilot](pilot.jpg)

![reply](reply.jpg)

![rush](rush.jpg)

![scribe](scribe.jpg)

![signed](signed.jpg)

![standard](standard.jpg)
