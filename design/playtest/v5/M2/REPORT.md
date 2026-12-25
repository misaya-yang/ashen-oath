# M2 · 七人誓团与截锋

DULyOnWE。src/data/company.ts 定义七位同伴。src/game/combat/CrossLane.ts 只计主动地面纵移，贴近目标后在 0.72 秒内命中，获得额外架势压制和 1.35 秒援护窗口。合击使用刚才的战斗位置，冷却从 25 变为 17 秒。七人可在城内互换领队和搭档，新增职业三套快捷谱。主动换位和同伴选择避免战中换人刷新血量与技能。既有五人援护、两名主角的新增援护都按真实命中处理，同伴没有独立寻路和身体碰撞。

src/game/Runtime.ts 的实装测伤创建无存储副本；试招与实装选择不同输入档案，敌人攻击、碰撞和命中共用正式逻辑。去掉 Foes 中按演武场区分的攻击分支，近战后段反馈与位移分开，取消无消费的副职业剑气和第四类星印。首次调整让盾击第四段高度从 112 偏到 111，已修正并保留旧断言。

1280×720 与 390×844 读入带史诗上衣的 30 级守卫档。暂停 → 誓团 → 泠砂 → 实装测伤。桌面和竖屏均读到 1252 HP，沿纵深切回敌人一线再用 J，首击 100，键盘 H 和触屏援护各触发一次合击。160 毫秒后剩余 16.85 和 16.83 秒。退出后核对装备和余额无变化。首轮竖屏名册末排需滚动，已加高并复测。无页面异常或失败响应。tests/v5/party.test.ts 对照直走、入线、未及时追击和职业切换。v2 逐项与基线相同。tests/v2/combat-browser.py 的觉醒拼图从上至下为 PdSApIKl 与 DULyOnWE，帧号 014、033、046、059、074。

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
build/app/game-u6WTaVYr.css                   192.74 kB │ gzip:  44.16 kB
build/app/motion-le9Cyw4o.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-DULyOnWE.js                  1,674.32 kB │ gzip: 615.79 kB
build/app/load-DeVrO5FX.js                  1,822.24 kB │ gzip: 493.82 kB

✓ built in 239ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  88 passed (88)
      Tests  669 passed (669)
   Start at  03:43:51
   Duration  3.08s (tests 49%, import 37%, transform 12%, worker 2%)

    Isolate  88 workers spawned · ~86ms startup each (spawn + environment, per file)
             at least ~756ms faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate2/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate2/all.json
~~~

全量 1065 通过、737 失败、5 跳过。未调整旧测试期望，无 B 类改写或删除。

![desk-combo](desk-combo.jpg)

![frames](frames.jpg)

![phone-combo](phone-combo.jpg)

![phone-party](phone-party.jpg)
