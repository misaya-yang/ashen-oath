# M1 · 供给与存档

基线 a35b032，正式包 PdSApIKl → BCxmRBmt。购入并使用六次烬魂碎片后余额仍为 500，正常商品保留折扣。赠招只退已付升级点，序章借用觉醒在离开时归还，既有档案不追缴既得技能。图鉴收录路径覆盖击杀、金卡、商人和无尽里程碑。已知套装和特效可组合，30 级有一次未知研究。原始副词条保持原值，第四条按神话上限计算。修复跨模式金卡率与裂器血契实际收益。见 src/domain/Campaign.ts 的 price、receiveLoot、codexMode 与 tests/v5/ledger.test.ts 的六条行为测试。

桌面 1280×720，从标题选择守卫，等候城镇图标加载完毕。另读入 30 级六首领已击败的守卫档，工坊打开图鉴，点击研究后 24 残页变为 12。舆图选择挑战六连战，第一场赫尔实测 7016 HP，已造成伤害。六场结算的领域测试验证奖励合计 1440，重载前后一致。没有浏览器异常和失败响应。视频帧中对峙横幅会盖住出招，列入 M3。

选人脸与切入图保留内嵌，技能图标改按使用请求。game 主包 gzip 从 701.79 到 613.18 kB，Phaser 493.82 kB 未变。v2 逐用例状态一致，396 过、737 失败、5 跳过。历史红项尚未收敛。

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
build/app/game-CRnhK8uj.css                   190.43 kB │ gzip:  43.60 kB
build/app/motion-le9Cyw4o.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-BCxmRBmt.js                  1,667.91 kB │ gzip: 613.18 kB
build/app/load-DeVrO5FX.js                  1,822.24 kB │ gzip: 493.82 kB

✓ built in 240ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  87 passed (87)
      Tests  667 passed (667)
   Start at  03:36:23
   Duration  3.19s (tests 46%, import 35%, transform 17%, worker 2%)

    Isolate  87 workers spawned · ~87ms startup each (spawn + environment, per file)
             at least ~755ms faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate1/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate1/all.json
~~~

全量 1063 通过、737 失败、5 跳过。未调整旧测试期望，无 B 类改写或删除。

![codex](codex.jpg)

![rush](rush.jpg)
