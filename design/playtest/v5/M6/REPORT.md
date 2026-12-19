# M6 · 七人流派与四页主栏

正式包 D7sQktGw。七人各有 50 项传承，21 支流派、195 招新主动。职业和页位见 [现行设计](../../../../docs/v5/IMPLEMENTATION.md)。技能数据按人物保存在 src/data/lessons，动作参考限自己已有的招式，不新增外来素材。页面由 V 和触屏按钮切换，支持改键，翻页不重建角色，按下的一刻就确定逻辑槽位。各页不会重复装备同一主动招。按住主招期间先松手才能换页。

## 实测

1. tests/v5/lessons.test.ts 使用正式 Campaign、InputController 与 CombatSystem。每人在 30 级用 40 悟点的独立测试起点，检查未学拒绝装配，逐个学习后装第二页 U。1600 宽，人物初始 (410,445)，三名高血目标初始 x 为 499、625、848，同纵深。每招 200 个 60 Hz 步长，按住 60 帧，可连突时补按。检查消费与冷却。189 招对目标造成正伤害，余烬护心、微光护心、卸锋、磬裂、醒血钟、奉炉礼触发对应的护盾、格挡、狂化或祝福。[逐招读数](lesson-actions.csv) 不含灼烧等独立来源。另测换人、重修、四页满装、无效及重复 ID 和连续两次读档。主副栏实战抓到的两个问题分别是进阶职业主栏漏掉小招，以及刺客「灯下无人」前摇先冲过近敌，均已修正。
2. tests/v5/lesson-motion.test.ts 从正式学习到第一页 U 出手，195 招均有至少两张注册动作帧。验证三相弹道、元素配色与延时飞刃的真实发射点。所有新招引用的预览或技能图标文件已检查。复用原画和接触帧，部分招式共享图标。通过独立用途标记区别突刺、挑空、聚怪、连突、远袭等。
3. ChatGPT 内置浏览器单个后台标签，1280×720，独立演武场，完整特效。BYvjyuTl 实打守卫，装第一页 U「门闩直抵」和第二页 U「挑灯沿」。前者显示 2.6 秒冷却，后者击中前方持盾敌人，出现格挡 11，伤害面板显示挑灯沿。D7sQktGw 重新打开元素魔导士，N → 小招 33 → 沸潮 → 炉屑 → 四 → P 空槽。V 跳过空页到第四页，按 P 见火弹与 2.3 秒剩余冷却，实测总伤 26。再按 V 恢复第一页 P 坠星引井。内置标签页无控制台错误。另在同一标签复查守卫，用途标记为突刺、挑空，重新实打普攻。按用户对 Chrome 干扰的反馈，后续没有再启动本机浏览器测试脚本。内置浏览器截帧已在会话目视核验，无可导出文件路径。本轮未在触屏实机重跑换页，未验证所有可能的装配组合。

## 盾击逐帧复核

对 a35b032 和当前源码各建一份 CombatSystem，用 tests/v4/guardian-shield-contact.test.ts 同样的 67 px 距离高血目标，第 0、16、32、48 步点按 J。96 步里 81 个有技能注册帧的采样，图集、帧、角色 X 和原点逐项相同。下图上旧下新，以实测命中帧索引 1 / 12 / 2 / 3 从各自原始图集取样，仅表示角色动作。它不包含浏览器粒子。完整特效下另在内置浏览器看到金色盾缘、格挡火星、上挑和落地冲击，贴近时前排角色会触发浅色轮廓。角色剪影深度 1710，金色拖尾与命中光层在 1830 和 1835。原有盾击绘制未减弱。

| 动作 | 命中步 | 伤害 | 镜头像素，旧 → 新 |
| --- | ---: | ---: | ---: |
| 顶盾 | 5 | 24 | 4 → 4 |
| 门盾 | 22 | 28 | 4 → 5 |
| 撞钟 | 39 | 32 | 7 → 7 |
| 砸地 | 60 | 47 | 11 → 11 |

第二击 M2 改用 light_mid 的镜头和火花，火花参考尺寸从 96 到 116。位移和停顿仍取原时间线。对照读数已保存为 [旧版](guard-base.json) 与 [当前](guard-now.json)。[七职业两组实战](balance.txt) 覆盖 35 次穿廊标准首领战，不代表 195 招都做过逐招首领平衡。

## 测试边界

v2 逐名对照仍为 396 通过、737 失败、5 跳过，变更 0。tests/v3/art-weave-browser.py、auxiliary-arts-browser.py 仅将启动通道从 chrome 改为显式 headless=True，保留给定 executable_path。静态语法检查通过，依用户要求未重启这两项。未更改测试期望。

## 验收与复现

在 http://localhost:8080/ 下以正式构建验收。使用 ChatGPT 内置浏览器的 Playwright 定位器、键盘与截图接口。演武场试装不写入正式档。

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
build/app/game-CD6CMxW2.css                   235.15 kB │ gzip:  52.83 kB
build/app/motion-DXlxdPF2.js                    5.18 kB │ gzip:   2.99 kB
build/app/game-D7sQktGw.js                  1,705.12 kB │ gzip: 626.10 kB
build/app/load-gteJKJ2C.js                  1,871.98 kB │ gzip: 511.08 kB

✓ built in 366ms
~~~
~~~text
$ npm test -- --reporter=dot tests/v3 tests/v4 tests/v5
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  92 passed (92)
      Tests  697 passed (697)
   Start at  04:41:48
   Duration  5.68s (tests 46%, import 40%, transform 13%, worker 1%)

    Isolate  92 workers spawned · ~139ms startup each (spawn + environment, per file)
             at least ~1.28s faster with isolate: false — reuses workers across files instead of one per file

~~~
~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/oath-v5.N5JzzPna/gate6/all.json

JSON report written to /tmp/oath-v5.N5JzzPna/gate6/all.json
~~~

全量 1093 通过、737 失败、5 跳过。未调整旧测试期望，无 B 类改写或删除。

![shield](shield.jpg)
