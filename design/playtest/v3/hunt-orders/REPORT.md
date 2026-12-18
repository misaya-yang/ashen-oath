# 暮灯地窟 · 猎契与战装实玩记录

2026-12-18。原始工作区 2f72887，动作提交 5f98aed，地窟与工坊 d1bd0a2。正式构建 game-PdSApIKl.js，SHA-256 为 bd9c8cd7f012dc0b9d4cbdd2baa20d92222cbfb5e34712a6f4e0e055d9061b10。

## 1. 范围与证据

| 本次范围 | 状态 | 实现位置 | 验证与实玩索引 |
| --- | --- | --- | --- |
| FR1、FR2 普攻确认、职业转招与实战反馈 | 完成五个职业的普通技衔接，未重画整套角色 | src/game/combat/ContactLinks.ts 第 45 行、CombatSystem.ts 第 1850 行、src/game/vfx/contactBodyInk.ts、src/game/audio/Soundscape.ts | tests/v4/links.test.ts，七职 alljobs.jpg，五段 reel/*.webm，四本技能书 |
| FR3 配装与消耗 | 完成 | src/domain/Campaign.ts 第 1229 至 1277 行、gear.ts 第 463、540 行、attunement.ts 第 16 行、src/ui/BuildForge.tsx 第 11 行 | tests/v4/hunt-economy.test.ts，equipped/plan.jpg、mobile/after.jpg、ashes/forge.jpg |
| FR5 重刷动机与敌方施压 | 完成六层猎契、三令保底与分层纪录 | src/data/hunts.ts 第 25、37 行、delves.ts 第 219、348 行、src/game/combat/EncounterField.ts 第 208 行、src/domain/Campaign.ts 第 698、978 行 | hunt-economy.test.ts，iron/menu.jpg、order.jpg、receipt.jpg，releasephone 与 releasedesk 两个目录 |
| 旧档及重复领取 | 完成新增路径回归 | src/domain/Campaign.ts 第 126 行、vaultClearRecords.ts 第 49 行、src/save/migrate.ts | 合并后分解、跨修订号合并、读档后再结算、重复订单、失败保留、层级跳关与资源不足用例 |
| 赫尔与视口 | 现行实玩通过，旧脚本限制见第 5 节 | src/ui/expedition-routes.css、src/game/animation/ActorView.ts 第 554 行 | m1/PdSApIKl-herl-execution.jpg、rite/step-opening.jpg、releasephone/{town,menu,marks,receipt,card}.jpg |

临时证据根目录为 /tmp/ashen-loop.gNLktFZF/。依照本轮清理全部测试资料的要求，以上及后文的媒体路径是采集时的索引。逐帧和试听检查后移除临时截图、拼图、视频、浏览器存档及中间文件，仓库保留回归代码和这份实测记录。

### 路线与结果

隔离的 Playwright headless shell，使用正式构建、原生按键和界面。第一趟从标题创建元素魔导士独立档，后续通过存储副本续接真实结算。每趟七房，走位、选赐福、打队长、清余火柱、打首领。表内时间取游戏结算，非浏览器实耗。不同种子、装备、赐福和难度会影响数值。下表 13 趟都通关，未捕获页面异常和 HTTP 错误响应。

| 目录 | 构建 | 难度与路线 | 秒 | 承伤 | 最高连击 |
| --- | --- | --- | ---: | ---: | ---: |
| pre | CmdhQGKI | 标准首轮 | 55.15 | 41 | 159 |
| pre3 | CmdhQGKI | 标准重刷 | 44.25 | 10 | 247 |
| run1b | bM_38ibG | 标准 1 连祷 | 50.38 | 12 | 459 |
| run2 | bM_38ibG | 标准 2 焚骨 | 71.57 | 317 | 570 |
| run3 | bM_38ibG | 标准 3 震甲 | 58.33 | 182 | 506 |
| play4 | C77E5i0f | 标准 4 连祷 | 63.83 | 131 | 654 |
| play5 | C77E5i0f | 标准 5 焚骨 | 68.65 | 284 | 617 |
| play6 | CICHa5wY | 挑战 6 震甲 | 76.17 | 408 | 799 |
| bond | DVr_x9bi | 挑战 4 连祷 | 65.48 | 120 | 708 |
| ashes | DVr_x9bi | 挑战 5 焚骨 | 73.07 | 514 | 760 |
| iron | DVr_x9bi | 挑战 6 震甲 | 76.30 | 279 | 892 |
| releasedesk | PdSApIKl | 挑战 6 震甲，1280×720 | 77.25 | 356 | 826 |
| releasephone | PdSApIKl | 挑战 6 震甲，390×844 | 71.32 | 151 | 828 |

首轮重刷首领在 2.03 秒转阶段，4.80 秒倒下。末版用同一个两令档分别在桌面和竖屏重跑第三令。首领战桌面为 4.88 秒转阶段、11.25 秒击杀，竖屏为 4.18 秒、11.88 秒。首领分别掉落星律神话饰品与靴子，猎印从 7 到 11，三令归零，两份结果都有 huntCrown。控制台警告、页面错误、失败响应均为空。两个上下文都开启 effects。点开免费翻牌。竖屏点返回城镇、重新进入舆图，勾选三枚印记后第四枚禁用，取消后按原条件开战。触摸验证菜单，战斗有键盘参与。

第三层回城时有 2909 烬魂、7 猎印、174 炉铁、26 铭尘、4 核心。先存单件评分方案，再按套装换上四件穿廊，保存、切换、强化上衣至 +4、精炼移速、升格神话。剩余 1829 烬魂、1 猎印、124 炉铁、7 铭尘、1 核心。用这份配置继续刷。另一分支从同一工坊进度打挑战 4 至 6，第二趟前另用 60 铁和 600 魂熔一核。重刷战绩分职业、难度和深度保存。

### 动作、音效和难度

- 以巡烬剑士和惩戒圣骑为参照，七职业逐帧对照。五个职业在正常时间按两次 J 再接 U、I、G，录像取真实画布和 Web Audio 输出。确认五次独立的职业衔接，守卫起盾、祭司坠钟、刺客回锋、星契凝星、元素分岔。通过 N 在四个进阶职业技能书中换上首个进阶主动并按 O，观察到 guardian_adv_1、priest_adv_1、assassin_adv_1、elementalist_adv_1。演武场和地窟共用命中逻辑。
- 首次试听盾击、链锤偏薄，复用仓库已有受击与金属采样，按受击材质叠加。以每次出手第一次有效接触计算资源，散射或多段不会按目标数成倍退款。录像里连续白闪盖住敌人招式，改为短重击亮帧配合保留细节的提亮。短时间同处重复的“破隙”合并显示。密集交战仍会显示多组独立伤害。
- 敌人加速曾让盲走者提前被撞出盐闸，绕开潮水。保留机关布阵，剧情额外压力限定为第二章起的挑战或重刷。现行 m1-encounters-browser.py 的赫尔实战录到崩解 4.5 秒、24 连击和 264 点处决。boss-ritual-browser.py 另从二阶段附近的检查点复核裂地，站定 190 → 169 → 148，移开 190 → 190，反击窗口 1.08 秒。
- node tools/sim-balance.mjs 通过。25 级五种子固定轮转，七职 DPS 相对均值为 −13.6% 至 +14.7%，开场 4.5 秒最高 54.1%。标准埃瑟 10023 血，种子 19 的真实首领 AI 对战中剑士、星契、圣骑、刺客、守卫、祭司、元素分别用时 15.93、14.03、13.90、14.92、15.17、13.40、12.80 秒。固定轮转不能代表所有毕业配装。

## 2. 命令结果

以下为各命令尾部输出。全量测试按文件名、完整用例名、状态逐项核对 v2。

~~~text
$ npm run typecheck

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

~~~

~~~text
$ npm test -- --reporter=dot tests/v4 tests/v3
> vitest run --reporter=dot tests/v4 tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  86 passed (86)
      Tests  661 passed (661)
   Start at  13:42:04
   Duration  3.72s (tests 53%, import 38%, transform 8%, worker 1%)

    Isolate  86 workers spawned · ~103ms startup each (spawn + environment, per file)
             at least ~879ms faster with isolate: false — reuses workers across files instead of one per file

~~~

~~~text
$ npm test -- --reporter=json

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/ashen-loop.gNLktFZF/final.json

JSON report written to /tmp/ashen-loop.gNLktFZF/final.json
~~~

~~~text
$ npm run assets:check

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 609 个实际资源，167 张图集，1412 个载入帧。
~~~

~~~text
$ npm run build
computing gzip size...
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/index.html                         2.76 kB │ gzip:   1.39 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/title-hd-B2MkDIYL.webp       332.78 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-CRnhK8uj.css            190.43 kB │ gzip:  43.60 kB
build/app/motion-le9Cyw4o.js             5.18 kB │ gzip:   2.99 kB
build/app/game-PdSApIKl.js           1,785.34 kB │ gzip: 701.79 kB
build/app/load-DeVrO5FX.js           1,822.24 kB │ gzip: 493.82 kB

✓ built in 312ms
~~~

全量基线 1040 通过、737 失败、5 跳过。本次 1057 通过、737 失败、5 跳过。v3/v4 全部 661 项通过。v2 改前和改后均为 396 通过、737 失败、5 跳过，逐个状态一致，没有新增 A 类回归。

## 3. 旧测试变更表

旧测试改写 0，删除 0，新增跳过 0。无 B 类数值调整。新增 tests/v4/hunt-economy.test.ts 5 项、tests/v4/links.test.ts 12 项。

## 4. 设计假设

猎契由普通地窟首通解锁，标准与挑战开放，最高六层。挑战四层起按三种不同命令记录进度，重复令和失败不会消耗已取得的令。契印和装备按现有档案保存。独立档转入主档采用已接收余额上限，独立档花掉再赚回同一余额的部分不重复付。旧档若仅有历史合并标记，首次按当前余额建立基线。单件分解会清除关联战装方案，界面给出二次确认。批量分解保留战装引用、强化、保底和锁定物品。未增加运行时依赖、图片和音频素材。

## 5. 已知限制

- 历史 v2 套件仍有上述失败。额外运行 tests/v3/m4-herl-browser.py --verify-art，原始与末版都打赢、都有崩解、无页面异常，但该脚本只按 J 且未采到其要求的处决和转阶段帧，均以帧集合断言失败。未改旧断言。实际处决与二阶段单独由现行两份脚本核对。
- 在独立无头浏览器里检查两个视口，没有真机、多周经济或所有配装组合的样本。地窟录像使用固定步长推进，实际节拍以实时五职录音为准。

## 6. 改前改后拼图清单

- CmdhQGKI → PdSApIKl。tests/v2/combat-browser.py 的巡烬剑士觉醒，frames-pre/swordsman 和 frames-post/swordsman 第 014、033、046、059、074 帧，compare.jpg 上旧下新，SHA-256 为 5ea2f603a2d00a4694104882922eddec8b9de3204bc0a288d9ecaf079c242d75。
- 同两版的 normals 与 latest，alljobs.jpg 逐行对照七职业普攻。两组各左旧右新，第一击和后段接触帧。SHA-256 为 3f7af9905abc8b85f8180fe2fbd215d2e5552b2f187a1f662bce12a4aa1aa605。
- reel/{guardian,priest,assassin,elementalist,mage,releasedesk,releasephone}.webm。VP8 与 Opus 双轨。按本次清理要求不保留原文件。
