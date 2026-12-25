# 主角团 · 施法、出招与成长

起始提交：4c90c04　结束提交：5d75481　构建入口：game-DEmugzRl.js / load-Dt5efy18.js。以下为此分支单独验收，集成其他分支后哈希会变化。

## 1. FR 状态

仅列本次涉及的行为，非整个 v4 需求的完成声明。测试名来自 tests/v4/party-1217.test.ts，下表省略职业前缀。

| FR | 状态 | 代码位置 | 测试名 | 截图 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| FR2.1 升阶、重修、旧存档换栏、方向指令 | 已完成 | src/domain/progression.ts:49，src/domain/professionBars.ts:30，src/game/combat/CombatSystem.ts:492 | has no SP arbitrage via ranking up, changing profession or resetting a book；can actually perform ↑↑J after rebinding the first slot, including hold-release skills | 逻辑断言 | — |
| FR2.2 两个施法职业长按、处决、远程连射 | 已完成 | src/game/combat/CombatSystem.ts:950、1360，src/game/combat/BodyArts.ts:219，src/game/vfx/ImpactVfxPool.ts:512、675，src/game/vfx/PaintedEffects.ts:62 | executes with a single beam, then blood moon triggers a spell, not a blade；launches three staggered projectiles before distant targets take damage; blood moon cannot eat a beat | caster-compare.jpg / volley-compare.jpg | — |
| FR2.3 演武场试戴、实战招式名 | 已完成 | src/game/Runtime.ts:220，src/ui/SkillRunesPanel.tsx:9，src/game/combat/CombatSystem.ts:691 | tests/v4/party-browser.py 中从城镇进入、试戴后换 U | volley-compare.jpg | — |
| FR2.4 七套符文改形 | 已完成 | src/data/skillRunes.ts:27，src/domain/progression.ts:147，src/game/combat/BodyArts.ts:119、355 | applies all six forms independently; removing a rune restores the pristine skill catalog；rune extends the redirect chain only once and cannot restart during cooldown | volley-compare.jpg | — |
| FR2.5 冷却、数值透明 | 已完成 | src/domain/skillCooldown.ts:4，src/game/combat/CombatSystem.ts:1159、1616 | rank five awakening honors its real cooldown and lands damage；mage fire mastery increases only the fire hit in a mixed volley | 逻辑断言 | — |

## 2. 命令结果

npm run typecheck

~~~text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

~~~

npm test -- --reporter=json --outputFile=/tmp/ashen-party-full.json

~~~text

> ashen-oath@3.0.0-rc.1 test
> vitest run --reporter=json --outputFile=/tmp/ashen-party-full.json

JSON report written to /tmp/ashen-party-full.json
~~~

npm run assets:check

~~~text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
~~~

npm run build

~~~text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-LNWbDVFW.css            117.56 kB │ gzip:  27.59 kB
build/app/motion-CwHxBdu7.js             5.17 kB │ gzip:   2.99 kB
build/app/game-DEmugzRl.js           1,327.10 kB │ gzip: 439.67 kB
build/app/load-Dt5efy18.js           1,814.92 kB │ gzip: 491.36 kB

✓ built in 531ms
~~~

V3+V4：527 / 527（基线 477 个，加本次 50 个）；全量 1665 个，929 通过、731 失败、5 pending。基线全量 1615 个，879 通过、731 失败、5 pending。以相对测试路径及 fullName 比较 JSON，失败集合相同，无新增、无移除。

生产构建实玩回放：独立浏览器上下文，不改玩家存档。执行 `python tests/v4/party-browser.py --port 18731 --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' --output /tmp/ashen-party-final-frames`（环境中需有 Playwright）。通过 start.py 临时端口，只读事件和场景，输入经真实菜单和按键。7 个职业均走完新旅程→城镇→独立演武场→J 按住 1.25 秒并释放→打开 N→试戴→将进阶 1 绑到 U 并施放；每个职业 0 个页面异常、0 个 HTTP 4xx/5xx。法师和元素师均得到 fire / frost / lightning 三次 projectile.release，且 J 的 action 与 hit 无 sword。对照版本对同两个职业传 --baseline --jobs mage elementalist，保留旧版禁用试戴的状态以便继续后续步骤。

## 3. 旧测试变更表

无。复测中发现旧输入录像会在边移动边按 J 时误触新手搓，已收紧为基础职业松开方向再按 J，未修改旧录像及断言。

## 4. 假设

按本次反馈优先让法师与元素师远程施法，替代旧版近身横挥和元素鞭的表现。普通攻击、蓄力、处决、进阶技与剑士分离，近战职业保留挥击。旧存档、重修只补回失去资格的进阶槽，不覆盖已安排的基础技能。训练试戴只写练习角色。

## 5. 已知问题与未完成项

未修复原有的 731 个 v2 测试。42 种改形都做了载入、卸下和数据隔离核对，另有代表性的实际连击、位移、命中、蓄力、挑空和穿透输入对照，未逐个录制 42 种动画。剧情处决、血月、满阶二觉由实际战斗系统回放覆盖；未从空档人工通关全剧情，未人工听音。

## 6. 改前改后拼图清单

- caster-compare.jpg：元素魔导士、星契法师，J 按下后 155、720 ms 及松开后 166 ms。第一、三行原版 game-D0vy2mfc.js，第二、四行本版 game-DEmugzRl.js。
- volley-compare.jpg：同上，U 进阶 1 在 145、290、435、580 ms。实机画面截取同一 630×305 区域；原版默认无试戴，改后两职业均试戴各自首枚符文。二者伤害数字不构成等装备伤害对比。
