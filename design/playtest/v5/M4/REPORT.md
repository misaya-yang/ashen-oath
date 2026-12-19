# M4 · 归灯塔

DRRS8ryE，effects 开启。新增五十层十段，首通后解下一段，死亡或撤离重开本段，塔顶可重刷。九种首领、三种队长和六个指定套装。第二层才可选灯，付费在此刻扣除，退出也不返还。借火只在进入第三层时恢复一次生命。灯印与图鉴走已有存档收据。见 src/data/tower.ts、src/data/delves.ts、src/domain/Campaign.ts。

## 实际战斗

用隔离档，30 级元素魔导士，950 生命，星律四件史诗 +4、穿廊上衣 +3、温锻 8/6/2。城内开舆图，选择归灯塔。复用 tests/v3/vault-browser.py 的观测与键盘连段，在 Chromium 中加速时钟，移动追线、U/I/O/P/G、J、援护、药剂、闪避，门前按 E。手机点按进塔、借火和再战，战斗用同样的键盘输入。最高段直接预置前九段通关记录。时间为游戏结算秒数。

| 起点 | 选择 | 首领生命 | 用时 | 受伤 / 最高连击 | 结果 |
| --- | --- | ---: | ---: | --- | --- |
| 桌面标准 1 | 执火 | 8542 | 48.18 | 100 / 326 | 续火神话护符合计新得 4 页，次段从 6 层起 |
| 竖屏标准 1 | 借火 | 7234 | 41.75 | 194 / 259 | 续火史诗战靴，3 页，次段从 6 层起 |
| 桌面挑战 46 | 执火 | 58971 | 70.07 | 958 / 817 | 破军神话护符，5 页，仍从 46 层起 |

首轮发现「区域肃清」横幅盖住付费项和赐福卡，举灯前小地图已报开门。修正后重新实打三趟。390×844 的拾取提示已移到选择上方，末次拾取在结算战利品中直读。仍发现冷却提示进入手机翻牌区，列入下一轮。没有页面异常或 HTTP 错误。frames 用 tests/v2/combat-browser.py 的 swordsman 觉醒采集，14 / 33 / 46 / 59 / 74 帧，上一行 a35b032，下一行当前构建，作手感回归参考。

tests/v5/tower.test.ts 顺序通过全部五十层，检查守灯人实战出招并打伤未防御玩家，结算通过击杀接口验证。另测扣费失败、读档、折返回血、重试、换领队和复刷。浏览器只完整打了上述三趟。全量 v2 逐名状态与基线一致，未隐藏历史失败。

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
build/app/game-DnE2b3gk.css                   197.14 kB │ gzip:  45.21 kB
build/app/motion-le9Cyw4o.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-DRRS8ryE.js                  1,690.08 kB │ gzip: 621.53 kB
build/app/load-DeVrO5FX.js                  1,822.24 kB │ gzip: 493.82 kB

✓ built in 244ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  90 passed (90)
      Tests  677 passed (677)
   Start at  04:03:54
   Duration  3.13s (tests 48%, import 36%, transform 14%, worker 2%)

    Isolate  90 workers spawned · ~86ms startup each (spawn + environment, per file)
             at least ~772ms faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate4/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate4/all.json
~~~

全量 1073 通过、737 失败、5 跳过。未调整旧测试期望，无 B 类改写或删除。

![choice](choice.jpg)

![fifty](fifty.jpg)

![frames](frames.jpg)

![map](map.jpg)

![phone](phone.jpg)

![result](result.jpg)

![summit](summit.jpg)
