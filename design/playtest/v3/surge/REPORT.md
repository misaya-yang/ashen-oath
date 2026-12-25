# M10 报告

起始提交：`fedfd59ca9e5ab83296c14f119d765a58192a5c2`　结束提交：`fedfd59ca9e5ab83296c14f119d765a58192a5c2`（改动留在工作区）　构建哈希：`PhFrKLmB`

2026-12-10，暮灯地窟第三轮手感检查。比较起点为 `game-Op9n0PWO.js`，交付入口为 `game-PhFrKLmB.js`，SHA-256 为 `a385de7d7db50dc135708eb240c9853d3d6f480d7b0564872777433f596d7595`。本轮从已迁移版本继续，初次迁移记录见 [Pillowfort 报告](../pillowfort/REPORT.md)。

[本地游戏](http://localhost:8080/)　[首房前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/entry-Op9n0PWO-PhFrKLmB.jpg)　[群战招式](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/room-spells.webp)　[余火赐福](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/draft.jpg)　[觉醒与援军](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/awakening.jpg)　[首领二阶段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/boss.jpg)　[结算](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/victory.jpg)

## 1. FR 状态

下表评估本轮六项检查覆盖的行为，FR 编号用于对应设计文档。浏览器用公开界面与按键驱动，检查游戏实际绘制和事件。角色逐帧、剧情和通关脚本使用可控时钟，性能另用墙钟采样。没有真人盲测。

| FR | 状态（已完成 / 部分完成 / 未开始） | 证据：代码位置（文件:行） | 证据：测试名 | 证据：截图或录像路径 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| FR2.1–2.2、FR1.3　动作与体型 | 部分完成 | `src/game/animation/ActorView.ts:189–245,540–554`、`src/game/animation/vaultArt.ts:133`、`src/game/animation/skillVaultArt.ts:56`、`src/game/animation/occlusion.ts:52` | `tests/v3/motion-continuity-browser.py` | [步态](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/motion-locomotion.webp) · [衔接](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/motion-combat.webp) · [遮挡](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/boss-player-cover.webp) | 五职业的支撑脚滑移下降，仍有帧间残差。两位原职业使用另一套骨架，无法共用该比值。 |
| FR3.1–3.3、FR4.3–4.5　职业差异和技能入口 | 已完成 | `src/data/professions.ts:12–30`、`src/game/combat/ProfessionCombat.ts:36,90,195`、`src/data/auxiliaryArts.ts:11,31`、`src/game/combat/CombatSystem.ts:252`、`src/ui/CombatHotbar.tsx:48–72` | `professions.test.ts`、`auxiliary-arts.test.ts`、`profession-motion-browser.py`、`auxiliary-arts-browser.py` | [五职业动作数据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/casts.json) · [横屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/touch.jpg) · [竖屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/portrait.jpg) | — |
| FR1.5、FR3.1、FR6.1　技能、机关与场景 | 部分完成 | `src/game/vfx/SkillSpectacle.ts:73–117`、`src/game/vfx/CombatEffects.ts:145–159,691,831`、`src/game/vfx/ImpactVfxPool.ts:1042`、`src/game/animation/Backdrop.ts:67–98` | `profession-motion-browser.py --check-art`、`vault-browser.py --direct`、`tools/check-assets.mjs` | [群战前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/room-spells.webp) · [远景](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/belfry.jpg) · [宝箱和门](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/draft.jpg) | 复查覆盖了本轮主要玩法，未逐一浏览所有旧剧情机关与低特效组合。 |
| FR1.2、FR5.5　攻防、闪避与处决 | 已完成 | `src/data/combatBalance.ts:16–17`、`src/game/vfx/enemyTellPresentation.ts:24–61`、`src/game/combat/execution.ts:4–20`、`src/game/combat/CombatSystem.ts:1268–1285` | `defense-readability.test.ts:31,49,71`、`vault-lane-recovery.test.ts:9,88` | [实战逐帧](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/defense.webp) · [处决事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/defense.json) | — |
| FR5.1、FR5.3–5.4、FR5.7　首领恢复与小怪分工 | 已完成 | `src/data/delves.ts:39,218,260`、`src/data/vaultEnemies.ts:28`、`src/game/combat/Foes.ts:227–261`、`src/game/ai/EnemyDirector.ts:121,159,231` | `surge-roster.test.ts`、`vault-enemy-pressure.test.ts:58–189`、`vault-lane-recovery.test.ts:9,52,88`、`vault-browser.py` | [恢复过程](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/foes-recovery.webp) · [破势](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/collapse.jpg) · [援军](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/story-wave.jpg) | — |
| FR7.2–7.3　帧时与回收 | 部分完成 | `src/game/vfx/CombatEffects.ts:145–159`、`src/game/vfx/SkillSpectacle.ts:73–93`、`src/domain/Campaign.ts:306`、`src/game/Runtime.ts:294` | `feel-load-browser.py`、`endless-crowd-browser.py`、`blood-moon-browser.py`、`scene-reuse-browser.py` | [无尽第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/wave9/twelve-20.jpg) · [帧时间](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/performance-final.json) · [重复进场](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/reuse.json) | 仅核验一台 Apple M4，未测中低端独显、安卓真机或数小时常驻。 |

### 1.1 动作和体型

绘制前同步挂点时，零时长刷新提前用掉了步幅。转身的短过渡也会在行进中退回站姿。现按实际移动距离推进步相，支撑脚相对地面后移补偿，起步、转身和停止逐渐释放补偿。远端法术命中不再重复压缩施法者。首领挡住玩家时用玩家的蓝色轮廓显示位置，首领保持不透明。[同一时刻遮挡对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/boss-player-cover.json)

七人改前、改后各取 630 帧，共 8,820 个采样。记录包括待机、跑动、转向、闪避、跳跃、跑攻、空攻、蓄力、出招和受击。[逐职业原始统计](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/motion-continuity.json) 的指标是同一支撑画格内脚锚点移动距离相对角色位移的比值，越低表示残余滑动越少。每次只统计符合条件的连续支撑帧。压缩量相对已标定姿势的身高，无法等价于逐像素人体轮廓变化。

| 职业 | 支撑脚位移比，前 → 后 | 首招最大额外压缩，前 → 后 |
|---|---:|---:|
| 惩戒圣骑 | 0.489 → 0.301 | 1.61% → 0.80% |
| 幽影刺客 | 0.707 → 0.336 | 1.97% → 0.99% |
| 铁壁守卫 | 0.587 → 0.329 | 2.33% → 1.16% |
| 狂怒祭司 | 0.802 → 0.291 | 3.01% → 1.50% |
| 元素魔导士 | 0.508 → 0.283 | 1.93% → 0.60% |

星契法师蓄力时的额外压缩从 5.23% 降至 0。巡烬剑士首招从 5.23% 降至 0，保留蓄力时有意下沉的 7% 峰值。

### 1.2 职业差异和局内选择

之前的主栏只有四项主动技与觉醒，另三招只能换装或手搓。现在五个职业直接用 `U I O P` 和 `1 2 3`，空格觉醒。换装后副栏自动补足，保留原有自定义键位与手搓 10% 加成。[键鼠和模拟触控记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/controls.json) 包含四种组合共 12 次副栏释放。原剑士和法师各新增三项低阶过渡技，分别提供拉近、震开、追击和扇火、护幕、冰涡。学会对应传承后会被替换。

| 职业 | 普攻段数 | 本轮核验的战术区别 |
|---|---:|---|
| 惩戒圣骑 | 6 | 连段收尾、延迟交叉攻击、格挡回复和审判 |
| 幽影刺客 | 5 | 持续 2.55 秒的潜行、绕背位移、影子追击 |
| 铁壁守卫 | 4 | 盾击、脱手往返命中，离手时普攻范围和格挡窗口减弱 |
| 狂怒祭司 | 4 | 重锤震地、狂化消耗 14% 生命，期间承伤增加 32% |
| 元素魔导士 | 4 | 远程法弹、冰棱、连锁闪电、引力井和元素反应 |

实际记录 23 段普攻和 40 次技能释放。每个职业的八个技能对应不同的出手画格。共用基础姿势仍会复用，40 招是本轮复核量。切换职业、快捷栏和机制测试见 `tests/v3/professions.test.ts` 与 `tests/v3/auxiliary-arts.test.ts`。

第 1、3、5 间完成后可从三项余火赐福中选一项，下一间开始生效。响雷按直接命中次数触发，回潮让技能聚怪，焚羽让击杀产生火浪，陨星对应重击，寒径对应闪避，狮心对应弹反与精准闪避。可点选或默认按 `Z X C`，遇到改键冲突会换提示。重载保留选择，已选项从后续选池移除。卡片上移，避免盖住玩家、箱子和出口。见 `src/ui/VaultDraft.tsx:17–58`、`src/data/vaultBoons.ts:4–54`、`src/game/combat/VaultBoons.ts:12–64` 和 `tests/v3/vault-boons.test.ts`。

### 1.3 技能画面、场景与占位符

旧版远景在镜头走过 294 像素时横移了 562 像素，放大了角色滑行感。现远景随镜头移动 34%，中层拱门移动 59%。幽湖、钟楼、祭殿按房型使用，保留原有近景地板和柱廊。火球依命中方向展开火凤，连锁闪电沿实际目标连线分叉，首个落点强化雷柱，重锤贴地展开岩刺。波次入场、机关触发和水花使用带透明通道的画格。宝箱、石门和掉落继续使用已有绘制资源，保留实际危险区域、状态条及选中反馈。

[第九波复拍](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/crowd-B4EbiLDF-PhFrKLmB.jpg) 暴露了长觉醒名断行和密集飘字相叠。现在按游戏舞台宽度计算字号，标题不拆行。飘字生成时在最多十五个相邻位置中选择遮挡较少的位置，连击合并沿用原有标签，不逐帧求解。参见 `src/ui/styles.css:223–229` 与 `src/game/vfx/ImpactVfxPool.ts:735–808`。在减少动态效果的设置下，七人各测 1280 × 720、844 × 390、390 × 844，全部标题单行且在舞台内。[21 个布局样本](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/intro.json)

本轮内置 Image Gen 新增 5 个 WebP，共 1,844,192 字节。旧清单 367 个资源的 SHA-256 保持不变。见 [文件尺寸与摘要](art.json)、[来源和许可](../../../../LICENSES/vault-surge.md) 与 [美术登记](../../../ART_AND_AUDIO.md)。

| 路径 | 规格与用途 |
|---|---|
| `assets/vault/crescendo.webp` | 1536 × 1152，12 格。技能、觉醒和赐福图标 |
| `assets/vault/omens.webp` | 1152 × 768，6 格。援军、机关、弧光与水沫 |
| `assets/vault/lagoon.webp` | 1536 × 336，幽湖 |
| `assets/vault/belfry.webp` | 1536 × 338，钟楼 |
| `assets/vault/apse.webp` | 1536 × 342，首领祭殿 |

### 1.4 攻防和处决门槛

密集混战中只在出手前短闪容易被遮住。盾兵、冲锋、召唤、自爆和首领现在按配置从前摇进度 26% 起逐步提亮，保留有效帧前约 150 毫秒的两帧强闪。危招红闪须躲。近身默认不画预警圈。远端实际落点、爆瓮裂纹与可选的危险提示辅助保留。通用弹反窗口 240 毫秒，瞬反后可追击 580 毫秒，闪避无敌 215 毫秒，精准判定 170 毫秒。

精英或首领必须架势归零且崩解窗口仍有效，玩家落地并靠近才可按轻击处决。杂兵踉跄不抢轻击。[赫尔实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/defense.json) 使用测试仓库的第一章首领存档夹具和独立浏览器环境，记录到精准格挡、崩解、254 点真实处决伤害和擒抱闪避。

### 1.5 首领恢复、小怪分工和通关

出现站桩有两个可复现原因。连续命中已经空架势的目标时，每一击都可能重置跪地。旧版沃铎在 1.733 至 2.517 秒间重复触发 9 次。现在只在架势从正数降到零时开启，连续命中不续期。二阶段故意不按处决，3.833 秒破势，5.500 秒重新起手，符合 1.65 秒窗口加一次逻辑更新。[首领时间线](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/foes-recovery.json) 同时显示了跨纵深近战落空的问题，已改为先调整纵深再提交近身连段。

前排占满攻击名额时，招魂师曾长期无法行动。现允许一名施法者独立起手，同时存在的召唤物最多两只。盾兵的正面格挡和背击、猎犬扑空超过一秒的破绽、弩手换位、召唤物入场及自爆锁点由 `vault-enemy-pressure.test.ts` 验证。三位首领的追近、转阶段、觉醒压制后恢复和无效招式图回退均有行为测试，覆盖范围见 `vault-lane-recovery.test.ts` 与 `vault-enemy-pressure.test.ts`。

新普通七房地窟的战斗编成依次为 8+9、8+10、9+10、8+10 和首领 1，另有宝室、祭坛。原编成 30 名，现为 73 名，临时召唤另算。首波包含近战、冲锋、盾兵、远程和施法五种分工。故事第一间仍为 3+3，首敌从 x=465 移至 351，援军首位从 835 移至 556。修正清完首波后连招教学压住援军提示的问题。[故事回归](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/story.json) 保留 70 经验、70 烬魂和一枚 `soot_token`。

三次标准难度均由元素魔导士从标题新开独立地窟，走完七房、转阶段、结算并刷新重载。三次共九个所选赐福都记录到了对应触发，故事存档逐字一致，页面报错、资源加载失败和控制台警告均为零。表中时间为局内计时。

| 最终构建 | 结果 | 局内秒数 | 最高连击 | 承伤 | 赐福 |
|---|---|---:|---:|---:|---|
| [锁墓堡主 · 沃铎](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/vault-0.json) | S | 66.05 | 139 | 9 | 寒径、响雷、回潮 |
| [丧诗领唱 · 烬伊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/vault-1.json) | S | 57.25 | 69 | 19 | 响雷、回潮、焚羽 |
| [负棺巨兽 · 钉脊](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/vault-2.json) | S | 61.00 | 93 | 23 | 响雷、焚羽、回潮 |

在三个独立浏览器同时冷启动时，旧本地服务器有两路报连接重置。`start.py:20–25` 启用 HTTP/1.1 连接复用，空闲 12 秒超时。相同并发复测三路通过。[失败与复测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/cold-start.json)

### 1.6 60 FPS 和资源回收

Chrome 158.0.8127.108，Phaser 4.2.1，WebGL / ANGLE Metal，Apple M4，1280 × 720。墙钟记录来自浏览器 `requestAnimationFrame`，全特效，采样时不截图、不手动 GC、不改游戏时钟。无尽前八波先通过正常操作获得进度，随后在新浏览器上下文读取该进度，以实时速度测第九波。各子窗口可重叠，不相加计算总时长。

| 场景 | 帧间隔样本数 | FPS | 最长间隔 | 超过 20 ms | 每帧最多 WebGL 绘制调用 |
|---|---:|---:|---:|---:|---:|
| 空城往返约 1,007 逻辑像素 | 265 | 60.00 | 16.8 ms | 0 | 10 |
| 铁壁守卫，8 敌开局，4 轮 | 1,445 | 60.00 | 16.8 ms | 0 | 14 |
| 上述 4 次觉醒 | 384 | 60.00–60.01 | 16.8 ms | 0 | 14 |
| 同帧 3 至 4 人死亡前后 | 100 | 60.00–60.01 | 16.8 ms | 0 | 14 |
| 无尽第九波，含一次同帧 5 人死亡 | 324 | 60.00 | 16.8 ms | 0 | 15 |
| 11 名敌人加 1 名实际召唤物 | 42 | 60.00 | 16.8 ms | 0 | 12 |
| 12 名敌人与觉醒重叠 | 41 | 59.99 | 16.8 ms | 0 | 12 |

[最终版四轮](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/performance-final.json) · [无尽第九波摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/crowd.json) · [逐帧间隔](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/crowd-frames.json) · [清场后画面](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/crowd.jpg) · [另一次独立复拍](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/wave9/crowd-capture.json)

四轮混战和空场内，Canvas 渐变新建、正值阴影模糊写入、像素回读计数均为 0。每轮觉醒有 7 个命中停顿采样，空走为 0。技能画层预备 30 个，入场幽影 12 个，活跃粒子上限 80，预留相同容量供复用。此前多只敌人同帧结算会多次保存和通知界面，现合并为一次，逐只核算战利品并去重。

另有 `BkPkNetP` 构建的 [6 轮混战](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/performance.json)、[4 次血月终结](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/moon.json)、[24 次重复进场](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/reuse.json) 和 `-c-oo-cB` 构建的 [4 轮混战](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/performance-release.json)。血月终结共 382 个帧间隔，最大 16.8 毫秒。24 次回收检查中，纹理 151、场景对象 186、场景事件类型 10、浏览器监听器 559 保持稳定，收尾没有弹道或持续区域残留。手动回收后 JS 堆从 11,991,416 字节增至 15,085,400 字节，记录缓冲上限 512 条，末六次约 14.97 至 15.13 MB。未观察到对象数随轮次增长，尚不能据此排除长期泄漏。

## 2. 命令结果

新增资源后已执行 `node tools/check-assets.mjs --write`。以下保留交付构建各命令的末 15 行，不足 15 行则全部保留。全量测试通过 549、失败 750、跳过 5。另用 `npm test -- --reporter=default --reporter=json --outputFile.json=work/surge/live/tests.json` 生成机器可读结果，按文件、完整测试名和同名序号与上一轮 `work/feel-pass/final-tests.json` 对比。原有 1,281 项的通过、失败和跳过状态无变化，新增 23 项全通过。[逐项差异与新增断言](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/test-delta.json)

### npm run typecheck　退出码 0

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

```

### npm test　退出码 1

```text
       |                                        ^
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[652/652]⎯


 Test Files  219 failed | 73 passed (292)
      Tests  750 failed | 549 passed | 5 skipped (1304)
   Start at  14:27:08
   Duration  9.82s (tests 53%, import 40%, transform 5%, worker 2%)

    Isolate  292 workers spawned · ~96ms startup each (spawn + environment, per file)
             at least ~3.01s faster with isolate: false — reuses workers across files instead of one per file

```

### npm test -- tests/v3　退出码 0

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  26 passed (26)
      Tests  166 passed (166)
   Start at  14:24:22
   Duration  2.11s (tests 42%, transform 35%, import 22%, worker 1%)

    Isolate  26 workers spawned · ~147ms startup each (spawn + environment, per file)
             at least ~278ms faster with isolate: false — reuses workers across files instead of one per file

```

### npm run assets:check　退出码 0

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 372 个实际资源，155 张图集，1340 个载入帧。
```

### npm run build　退出码 0

```text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-BSCQJkED.css             72.22 kB │ gzip:  17.58 kB
build/app/motion-HyH3-WZh.js             5.17 kB │ gzip:   2.98 kB
build/app/game-PhFrKLmB.js           1,033.62 kB │ gzip: 330.83 kB
build/app/load-DFCXFgit.js           1,739.14 kB │ gzip: 460.64 kB

✓ built in 198ms
```

## 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 依据 FR |
|---|---|---|---|---|
| `tests/v2/ashen-tide-opening.test.ts:104` | reads only its own visible pending phases and never claims an opening early | 改写 | 精确文案「潮印 · 先离开红圈」→「潮印 · 先离开浪区」。保留时序、可见性、归属和提前反击的否定断言。 | FR4.5、FR5.5 |
| `tests/v3/vault-browser.py:39` | `run` 的入口、两波编成与通关重载 | 改写并加强 | 第 1、2、4、6 间的首波数和总数由 (3,7)、(3,7)、(4,8)、(3,7) 更新至 (8,17)、(8,18)、(9,19)、(8,18)。直入路径另逐波断言实际人数、赐福、存档隔离和重载。保留原城镇入口和首领验收。 | FR5.3、FR5.7、FR7.2 及本轮加密要求 |

没有删除、跳过测试或修改存档夹具。新增回归用例见 `tests/v3/auxiliary-arts.test.ts`、`surge-roster.test.ts`、`vault-boons.test.ts`、`vault-lane-recovery.test.ts`。测试名只写文件名时均位于 `tests/v3/`，另行注明的除外。

## 4. 假设

- 标题默认选中元素魔导士，难度为标准。新入口「直入暮灯地窟」用 `ashen_oath_v2_vault` 写独立进度。已有独立档时可继续，明确选择「重新出战」会替换该独立档。原故事键 `ashen_oath_v2` 保留。`src/ui/Title.tsx:14–51`、`src/game/Runtime.ts:101–108`、`src/save/storage.ts` 和 `src/save/migrate.ts` 负责入口和兼容。
- 新密度用于新开的远征。已保存的旧地窟编成和敌人编号不重排。新增的 43 名增援参与攻击、连击、受击、击杀和清房，沿用原奖励敌人总额，增援不额外支付装备、经验、烬魂或每日击杀分。连击和耗时仍参与每日计分。剧情首房保持教学节奏。
- 原版剑士、法师的六项过渡招式复用对应招式的图标和动作，原版觉醒仍按传承解锁。新职业装配继续保存四个普通槽和一个觉醒槽，副栏为动态推导。免去旧档槽位扩容。
- 无需手工更改配置即可运行。想改变平衡可从 [数值总入口](../../../../src/data/balance.ts) 跳转。`src/data/delves.ts` 的 `DELVE_BALANCE.dense` 管人数、队形和增援强度。`src/data/vaultBoons.ts` 管选池、触发和冷却。`src/data/professions.ts` 与 `src/data/auxiliaryArts.ts` 管职业和过渡招式。`src/data/combatBalance.ts` 管输入、弹反与闪避。`src/data/gearConfig.ts` 管套装、掉落与强化。`src/game/vfx/SkillSpectacle.ts` 的图格和时间参数只影响演出。
- 本次环境未提供前端测试技能所指的 Browser 插件，使用仓库的 Python Playwright 脚本驱动本机 Chrome。默认服务为 `http://localhost:8080/`。隔离的历史构建与存档夹具脚本使用自己的临时回环服务，不接触个人浏览器档。

## 5. 已知问题与未完成项

- 最终版批量启动浏览器与全量单测时，使用独立临时服务器的两个脚本首次未通过。`combat-browser.py` 的演武入口被加载错误层挡住，`m3-first-encounter-browser.py` 检查场景时还处于地图页。未修改脚本和断言，结束并发后顺次运行通过。没有足够证据确认这两次失败的具体原因。常规 8080 服务的三路地窟测试均已通过。[两次失败及原样重跑](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/browser-retries.json)

- 全量 `npm test` 仍有 750 项失败。逐项检查未发现新增失败。失败主要分布在旧 v2 套件，本轮未逐个确认根因，不能把全部失败归结为过时数值。类型检查、v3、资源检查与构建均通过。
- 三次完整远征验证的是标准难度元素魔导士。其他职业核验了招式、机制和输入，没有对七人各自穷举三首领与全难度。标准难度的高连击远程打法能很快结束首领战。脚本能验证输入响应、画面与战斗结果，仍缺真人盲测。
- 触控在 Chrome 模拟。手柄映射经过自动测试，未接物理手柄。保留极简模式与必要的危险区轮廓。逐帧拼图中部分职业动作和效果取自分阶段构建，具体版本见下表。
- 12 敌与觉醒的同时段受首批敌人死亡限制，仅约 0.7 秒。四次觉醒是在重复正常开局中测量，血月由正常累积连击触发，没有清冷却连续强放。不同输入、硬件和长时间游戏仍可能出现帧时波动。

## 6. 改前改后拼图清单

所有路径相对本报告，图片为 WebP 或 JPEG，每张小于 2 MB。成对拼图按上下或图内标签对照。分阶段构建记录用于定位各次修改。最终版另有完整的远征、攻防、觉醒与帧时复测。

| 证据 | 画面 | 构建哈希 |
|---|---|---|
| [首房](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/entry-Op9n0PWO-PhFrKLmB.jpg) | 开局 3 人至 8 人、技能副栏与手绘远景 | Op9n0PWO → PhFrKLmB |
| [赐福](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/draft-BaCufQOx-PhFrKLmB.jpg) | 宝室选择卡与人物、掉落的位置 | BaCufQOx → PhFrKLmB |
| [七职业移动](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/motion-locomotion.webp)、[实战衔接](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/motion-combat.webp) | 跑、转、跳、落地、闪避、蓄力、出招和受击 | Op9n0PWO → ClfS1SyE |
| [圣骑](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/paladin.webp)、[刺客](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/assassin.webp)、[守卫](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/guardian.webp)、[祭司](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/priest.webp)、[魔导士](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/elementalist.webp) | 升空、绕背、飞盾、重锤、冰棱、各职业觉醒阶段 | Op9n0PWO → C_FXt5IY |
| [方向与减闪](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/directions.webp)、[事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/directions.json) | 圣骑左右朝向、减闪及精简设置 | C_FXt5IY 同构建 |
| [八敌群战](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/room-spells.webp)、[命中事件](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/room-receipts.json) | 火球、连锁雷、祭司震地的命中瞬间 | C_FXt5IY → BwZPTmOv |
| [首领恢复](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/foes-recovery.webp) | 沃铎连击、破势与再次起手 | C_FXt5IY → DoMdDCZ- |
| [玩家轮廓](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/boss-player-cover.webp) | 二阶段 5.50 秒，首领遮挡与玩家位置 | DoMdDCZ- → D-0OjXe_ |
| [赫尔](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/defense.webp) | 前摇、瞬反、崩解、处决与危招闪避 | Op9n0PWO → PhFrKLmB |
| [巡烬剑士](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/swordsman-Op9n0PWO-PhFrKLmB.jpg)、[星契法师](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/mage-Op9n0PWO-PhFrKLmB.jpg) | `tests/v2/combat-browser.py --awakening-frames` 各 16 帧，含[帧号和时序](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/awakening-frames.json) | Op9n0PWO → PhFrKLmB |
| [十二敌与觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/crowd-B4EbiLDF-PhFrKLmB.jpg) | 第九波密集飘字和觉醒标题，另行拍摄，截图过程不计入性能 | B4EbiLDF → PhFrKLmB |
| [前一候选首房](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/entry-Op9n0PWO--c-oo-cB.jpg)、[宝室](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/draft-BaCufQOx--c-oo-cB.jpg)、[剑士](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/swordsman-Op9n0PWO--c-oo-cB.jpg)、[法师](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/mage-Op9n0PWO--c-oo-cB.jpg) | 早期联调对照 | Op9n0PWO 或 BaCufQOx → -c-oo-cB |
| [阵容](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/entry-Op9n0PWO-B4EbiLDF.jpg)、[卡片](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/draft-BaCufQOx-B4EbiLDF.jpg)、[剑士](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/swordsman-Op9n0PWO-B4EbiLDF.jpg)、[法师](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/surge/mage-Op9n0PWO-B4EbiLDF.jpg) | 调整飘字排布前的候选版本 | Op9n0PWO 或 BaCufQOx → B4EbiLDF |

复现脚本为 `tests/v3/vault-browser.py --direct --difficulty standard --restart-before-entry 0`，末参数依次换为 1、2 进入另外两位首领。传入 Chrome 路径和独立输出路径即可。`tests/v3/feel-load-browser.py --repeats 4` 与 `tests/v3/endless-crowd-browser.py` 分别记录四轮开局和第九波。未录制视频。
