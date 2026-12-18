# M10 报告 · 沿途调查、四城与战斗反打

起始提交 `64887ac38b5d2dd89dd7dcf08ac2b4e4e9522e4a`　结束提交为 Sites 托管源码 `85dfe39f3541f1adb30859b7cd0f0e5a56a2537e`。本地工作树未提交，GitHub 分支未推送。[Sites 第 3 版](https://ashen-oath-playtest.lvy-u.chatgpt.site) 入口 `game-DbH0ryCD.js`，SHA-256 `1cecd3bcac0464956bb8336cb9dcffc033b90e2859de9b34f72822c8c3540245`。

按 2026-12-11 工作区记录。下列路径相对项目根。浏览器验收使用隔离 Chrome 的键鼠或触屏和前台按钮，包含新档、已获存档及清晰标明的性能夹具。动作和流程由 Playwright 复现，并抽查关键帧及实机画面。性能采样使用真实时钟。

## 1. FR 状态

| FR | 状态 | 代码位置 | 测试名或驱动 | 截图及记录 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| 首行调查、回访与旧档 | 已完成 | src/data/expeditionSurvey.ts:23、158，src/domain/Campaign.ts:325，src/save/migrate.ts:67，src/ui/WorldMap.tsx:57 | expedition-survey.test.ts 的 opens a two-room investigation 及 preserves the original direct payout，return-hunts-browser.py | [11 趟路径](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/passages.json) · [青门与金门](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/fork.jpg) · [六幕](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/six-scenes.jpg) · [委托](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/contracts.jpg) | — |
| 章节交付与结局 | 已完成 | src/data/world-content.json:2808–3140，src/domain/Campaign.ts:241，src/ui/Results.tsx | chapter-handoffs.test.ts、chapter-handoffs-browser.py | [首胜证词](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/route.jpg) · [跨章与两结局](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/chapters.json) | — |
| 城镇、引导和当地委托 | 已完成 | src/data/districtDesks.ts:19，src/domain/lamplighter.ts:79，src/ui/Panels.tsx:139，src/ui/Lamplighter.tsx:16 | ivra-campaign-guide.test.ts 的 a recovered original and an issued dressing，district-roads-browser.py、ivra-roadwatch-browser.py | [引灯人](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/town-guide.jpg) · [铁匠](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/workshops.jpg) · [实玩记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/ivra.json) · [驻地服务](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/district-services.json) | — |
| FR2.5、FR4.1–4.2 输入、反打和追击 | 已完成 | src/game/combat/CombatSystem.ts:94、385、595、644、1277，src/game/combat/ClassFollows.ts:46，src/ui/CombatHotbar.tsx:77 | second-wind.test.ts、class-follows.test.ts、class-follows-browser.py | [六职业追击提示](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/follow-cues.jpg) · [触发与实付](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/follow-throughs.json) | — |
| 技能动作及接触点 | 已完成 | src/game/animation/weaponGeometry.ts:106、221，src/data/professions.ts:150，src/game/combat/CombatSystem.ts:1036 | second-wind.test.ts 的 the three passing cuts，skill-scale-browser.py | [刺客](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/shadow-cross.jpg) · [拾烬索](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/hook.jpg) · [挑空](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/rise.jpg) · [近战量测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/melee.json) | — |
| FR4.5 选角、改键和触控界面 | 已完成 | src/ui/JourneyPaths.tsx:86，src/domain/trainingBook.ts，src/ui/muster.css | field-manual-browser.py、combat-route-guide.test.ts | [选角](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/muster.jpg) · [小屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/phone.jpg) · [装配记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/muster.json) | — |
| FR5 敌人分工与首领追击 | 已完成 | src/data/regionalEncounters.ts:12，src/game/ai/EnemyDirector.ts:317，src/game/ai/BossMoveGraph.ts:59，src/game/combat/Foes.ts:230，src/ui/bossReadout.ts:27 | region-tactics.test.ts 每位首领独立演算，boss-hud-encounter.test.ts、combat-hud-browser.py | [三位首领的两阶段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/chiefs.jpg) · [敌群](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/vault.jpg) · [首领条](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/field.jpg) | — |
| 赐福组合、战绩与再闯 | 已完成 | src/data/vaultBoons.ts:20，src/game/combat/VaultBoons.ts:48，src/game/vfx/SkillSpectacle.ts:397，src/domain/vaultClearRecords.ts:49，src/ui/VaultClearSheet.tsx:24 | second-wind.test.ts 的 two storm pulses 及 frost counters，vault-clear-records.test.ts、vault-browser.py | [雷鳐](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/storm.jpg) · [胜利](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/victory.jpg) · [再闯](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/retry.jpg) | — |
| 多怪与连续施法性能 | 部分完成 | src/game/animation/load.ts:112，src/game/animation/regionalFrames.ts，src/game/vfx/SkillSpectacle.ts:360 | vault-performance-browser.py、endless-crowd-browser.py、m9-performance-browser.py | [第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/crowd.jpg) · [逐帧记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/crowd.json) | 未做多小时内存耐久和低端真机普测 |

### 实测复盘

- 全部 11 张图均走下门、打两室、取线索并汇回。首行从缠根庭院与五个支线委托实走，其余五个主线使用既有结局档从舆图选择调查。11 张图首次出发、冷读、回走、直达及首通收益另有领域回归。调查房总计 67 个敌人，通常分 2 + 4 名，终章为 2 + 5 名。首胜交付的后续对白会读取小禾、港簿原页、引渡灯、下山门等决定。
- 原先伊芙拉在撤离后仍会提示已经领取的药，卷宗库的委托人和返城托付姓名也可能与实际驻地不符。现根据本趟和永久领取状态分别提示。守火庭索恩、灰港佟叔、沉月鹭砂、霜境冬钉共享锻造进度，菜单提示和当地服务各自独立。
- 某些首领在远端连续选择仪式，追击始终够不着。现在当远距暴露时间足够且追击就绪，优先缩短距离。已起手的攻击照常承诺，冷却中可照常施法。首房前排保留原生起手，增援和后续房间会封线、换位和截击。
- 修复防御队列挡住 G、冷却中的闪避吞掉 U、举盾有效帧不能切闪避。精准闪避给最近已经出手的非觉醒技能一次再施机会，最多两秒，仍付资源、原冷却继续。已飞离的盾、祭司生命不足时均不误报。法师与祭司的追击改用面向键，单纯 W / S 换线保留原招。
- 刺客的幻潮连步原先按站桩斩处理，被第一个敌人截停。起脚横坐标同为 247.185，旧构建实际移动 92.15，修复后 205，三段共六次命中三名敌人。首领及锚定目标仍会挡路。另一轮从 252.27 起脚只走 87.06，正是复查的触发点。剑士的钩索改为前探后收臂，和青苇剑波不再共享活动帧。
- 圣骑 U 的远近验收曾用固定 233 ms 走位。起步差一帧便可能闯入直刃范围。改用真实按键走到可量测的 112–125 或 66–78 像素间距，保留余波不能挑空、近身必须直击挑空的独立断言。实测间距 120.39 时敌人最高离地 0，75.15 时最高离地 72.17。

### 七房标准难度

以下三个种子均由标题出发，元素魔导士，普通按键操作。每局 4 间交战房依次 17、18、19、18 人，另有宝室、祭坛和首领。全部触发换相、处决和击杀，重载结算后保留个人纪录，下一局首房核对新种子、收益清零、已有物品不变。表中时间为游戏内战斗时间，驱动使用受控时钟。

| 版本与首领 | 种子 | 秒 | 最高连击 | 受伤 | 记录 |
|---|---:|---:|---:|---:|---|
| DuZB28fI · 锁墓堡主 | 3308167789 | 53.12 | 104 | 0 | [实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/victory-0.json) |
| DuZB28fI · 丧诗领唱 | 3257834932 | 52.93 | 95 | 0 | [实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/victory-1.json) |
| DuZB28fI · 负棺巨兽 | 3274612551 | 52.30 | 110 | 19 | [实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/victory-2.json) |
| DbH0ryCD · 负棺巨兽复测 | 3274612551 | 52.78 | 85 | 0 | [实测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/victory-hot.json) |

### 资源和调参

20 张新增 WebP，均用内置 Image Gen 为本项目生成。下列清单及 [美术登记](../../../ART_AND_AUDIO.md) 对应源文件和许可。

| 目录 | 文件 | 用途和来源 |
|---|---|---|
| assets/world | survey-rootcourt、survey-belltower、survey-tidalwell、survey-bonepass、survey-sunworks、survey-hollowthrone、survey-arch | [六幅调查场景和透明青门](../../../../LICENSES/survey-rooms.md) |
| assets/world | harbor-coach、harbor-trader、moon-coach、moon-smith、frost-smith、frost-trader | [驻地居民](../../../../LICENSES/district-people.md) |
| assets/vault | sentinel-march、oracle-march、ram-march、moonchannel、ramfoundry、votive | [三张六姿势图集与三个环境](../../../../LICENSES/regional-foes.md) |
| assets/vault | confluence | [赐福与反打特效](../../../../LICENSES/vault-confluence.md) |

无需手动修改即可游玩。调参入口为 src/data/balance.ts。调查两室经验与烬魂比例在 expeditionSurvey.ts，远距触发、追击间隔在 bossPursuit.ts，阵型、侧移、预判在 regionalEncounters.ts，资源、二次施放时长在 combatBalance.ts，赐福伤害和间距在 vaultBoons.ts，职业位移在 professions.ts。


### 性能采样

Chrome 158，Apple M4，ANGLE Metal，1280 × 720。间隔来自浏览器 requestAnimationFrame，命中顿帧由模拟层控制。

| 构建 · 场景 | 有效间隔数 | 平均 FPS | P99 毫秒 | 最大毫秒 | 超过 20 毫秒 |
|---|---:|---:|---:|---:|---:|
| [DbH0ryCD · 无尽首波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/endless-perf.json) | 370 | 60.00 | 16.8 | 16.8 | 0 |
| [DbH0ryCD · 无尽第九波全段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/crowd.json) | 325 | 60.00 | 16.8 | 16.8 | 0 |
| [DbH0ryCD · 同屏十二敌](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/crowd.json) | 43 | 60.01 | 16.8 | 16.8 | 0 |
| [DbH0ryCD · 玩家觉醒与十二敌同屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/crowd.json) | 41 | 60.00 | 16.8 | 16.8 | 0 |
| [DuZB28fI · 法师跑动及连续施法](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/perf-drill-mage.json) | 1354 | 60.00 | 16.8 | 16.8 | 0 |
| [DuZB28fI · 首章剑士清场](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/perf-wave-swordsman.json) | 151 | 60.00 | 16.8 | 16.8 | 0 |
| [DuZB28fI · 赫尔战](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/perf-boss.json) | 682 | 60.00 | 16.8 | 16.8 | 0 |

第九波由正常按键打至第八波后继续，记录 12 个实绘敌人、首领后的增援与觉醒。同屏十二敌与觉醒时段是第九波的子区间。三份 M9 性能夹具以 3 秒预热后剩余可战时间为准，剑士清场样本只有 151 个间隔。演武样本包括跑动和冷却允许的施法，无充能作弊。

七个职业的实机检查共 57 例，包含七套首击、49 个主动技能及圣骑近身补例。[逐招回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/skills.json)保留贴图与帧号、目标数、资源与冷却，辅助技的正确结果可能是零伤害。每职业的 J 首击和七个主动技能在这些样本中有八种不同的活动期绘制序列。部分招式仍共用单张素材。

## 2. 命令结果

### npm run typecheck

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --reporter=default --reporter=json --outputFile.json=work/moonrise/ship.json

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[631/631]⎯


 Test Files  215 failed | 111 passed (326)
      Tests  723 failed | 794 passed | 5 skipped (1522)
   Start at  16:46:26
   Duration  21.56s (tests 50%, import 45%, transform 4%, worker 1%)

    Isolate  326 workers spawned · ~150ms startup each (spawn + environment, per file)
             at least ~5.28s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to /Users/yang/misaya_project/Ashen_Oath_2.1_Play/work/moonrise/ship.json
```

### npm run assets:check

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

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
build/app/game-yp8vpHCh.css            107.60 kB │ gzip:  25.07 kB
build/app/motion-BmYZl0Qg.js             5.17 kB │ gzip:   2.98 kB
build/app/game-DbH0ryCD.js           1,181.69 kB │ gzip: 389.12 kB
build/app/load-yQeINQbg.js           1,760.99 kB │ gzip: 469.82 kB

✓ built in 202ms
```

### npm test -- tests/v3

```text

> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  60 passed (60)
      Tests  384 passed (384)
   Start at  16:46:22
   Duration  3.03s (tests 46%, import 40%, transform 12%, worker 2%)

    Isolate  60 workers spawned · ~129ms startup each (spawn + environment, per file)
             at least ~730ms faster with isolate: false — reuses workers across files instead of one per file
```

## 3. 旧测试变更表

| 文件 | 测试名 | 处理方式 | 旧期望 → 新期望 | 依据 |
|---|---|---|---|---|
| tests/v2/combat-browser.py | awakening_frames 的两职业觉醒 | 改写输入与取证 | 固定 Space，任选首个旧包 → 读取第五格实际键并触发 G 或旧版 Space，从当前 HTML 解析入口和校验和。保留五格、分段、伤害和错误检查 | FR4.1、FR4.2、FR4.5 |
| tests/v3/class-follows.test.ts | mage points the same paid ice well、priest plants the hammer | 改写纵深输入，补正反例 | W / S 直接修饰技能 → 面向键触发，冰涡靠近邻线敌人，锤击消耗远端余波。W / S 独立输入验证不改招 | FR4.1、FR4.2 |
| tests/v3/combat-route-guide.test.ts、class-follows-browser.py | six playable class routes、职业实战连携 | 同步提示、增加实际键回查 | 原纵深键 → A / D 面向键，保留真实施放、命中、资源和未触发条件 | FR4.2、FR4.5 |
| tests/v3/skill-scale-browser.py | 七职业逐键及圣骑成对试验 | 加强 | 除了动作还核实槽位、真实效果、扣费、冷却、绘制、受击目标和位移。刺客 1 的最低位移从 90 提高至 195，圣骑远近采用实测间距。保留原六个采图点 | FR2.5、FR4.1、FR4.5 |
| tests/v3 下的 field-manual、vault、chapter-handoffs、district-roads、return-hunts 浏览器驱动及 chapter-handoffs.test.ts | 选角、重开、驻地和路径 | 追加 | 保留原流程与断言，增加新功能检查。门切换要等场景和角色实际就绪，再检查新房。无测试删除 | FR4.5，PRD 第 10 节 A |

全量原先 756 通过、723 失败、5 跳过。按文件、完整测试名与同名序号逐条对照，原有 1484 项状态变化 0、删除 0。新增 38 项全通过。全部现存失败位于 tests/v2，未逐项断定为可废弃。见 [比较结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/test-difference.json)。没有修改旧档、经济、资源、任务或焦点的受保护期望。

## 4. 假设

- 保留短线直达。青门增加两个有不同编队的可选房，第二室有可读线索，无需重复刷取道具才能推进。舆图重访可切换调查或追猎。已拴吊索的封蜡卷宗库保留吊索出口。正在进行的旧远征保持原图，旧地窟保持原敌人编号和掉落。
- 同一城镇的铁匠共享玩家经济与强化记录。伊芙拉能指路和带你乘驿车，接受委托、交付与结局仍由本人决定。
- 仅更新既有 Sites 项目并保留原公开范围。原始玩家浏览器未被读取或写入，两个存档键分别为 `ashen_oath_v2` 和 `ashen_oath_v2_vault`。旧玩家请用原浏览器及原地址继续。
- 代理复核中，桌面显式模型覆盖的对照任务仍由 Sol 运行。另行启动的两个独立只读 Codex CLI 任务均记录 gpt-6.3-astra、max。主线程核对并修正了防御队列、代价提示、纵深修饰、跨城姓名、已领道具及委托人问题。

## 5. 已知问题与未完成项

- 全量 npm test 仍为非零退出。V3 测试、构建、类型和资源通过。旧用例大规模重写超出本次迭代，测试基线保留。
- 不同浏览器、设备和长时运行仍可能有性能差异。峰值混战与觉醒相交的有效间隔数为 41。性能报告仅描述记录到的样本。未在手机硬件上复现发热降频，也未做通宵内存耐久。
- 回放使用本地正式 Vite 包和浏览器独立临时上下文。分章覆盖使用既有旅程档与真实交互，未用单份空白存档连续通关六幕。Sites 发布返回 succeeded，托管静态入口与本地成品逐字节一致，未在玩家的线上存档中实玩。
- 地窟旧版复测发现远近样本存在一帧站位差，刺客在实战受阻。最终版全套重新运行通过。少数并行的独立回放服务器曾记录空闲连接超时，成功路径要求零页面错误、零失败响应，并核实六张调查画作确实被请求。

## 6. 改前改后拼图清单

| 拼图 | 对应招式与取样方式 | 构建 |
|---|---|---|
| 巡烬剑士 [改前](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/swordsman-before.jpg) · [改后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/swordsman-release.jpg) | oath_wake，tests/v2/combat-browser.py，逐行 0、14、26、33、46、59、72–79、93、104 帧 | Bf5Nygll → DbH0ryCD |
| 星契法师 [改前](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/mage-before.jpg) · [改后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/mage-release.jpg) | falling_sun，同一套 16 帧窗口。两职业觉醒原有分段保留 | Bf5Nygll → DbH0ryCD |
| [幻潮连步](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/shadow-cross.jpg) | 上两行改前，下两行改后。按键后 150、250、383、517、717、950 ms，老版未达到穿行位移门槛 | Bf5Nygll → DbH0ryCD |
| [圣骑举誓裂刃的远近对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/rise.jpg) | 上两行远端余波，下两行近身挑空。与幻潮连步相同的六个时点 | DbH0ryCD |
| [拾烬索](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/hook.jpg) · [青苇剑波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/wave.jpg) · [逐帧帧号](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/sword-drawings.json) | 上两行改前，下两行改后。前者前探、收索，后者仍有挥斩出波 | Bf5Nygll → DuZB28fI |
| [盾卫卸盾横推](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/follow-guardian.jpg) | 上改前下改后，跟招起手后 0、133、300 ms | Bf5Nygll → DuZB28fI |
| [四城引导](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/town-guide.jpg) · [选角与对战](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/field.jpg) · [竖屏检查](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/phone.jpg) · [青门及首胜](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/route.jpg) | 新旅程、三城实玩保存点、桌面与触屏 | DuZB28fI |

DuZB28fI 是已发布的第 2 版。DbH0ryCD 是第 3 版，仅对幻潮连步的移动及技能说明作了运行时变更。第 3 版重跑 57 个技能案例、[第一幕调查](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/first-expedition.json)、七房、觉醒逐帧和无尽压力。原始回放记录保留在本地 work/moonrise 目录，未打入站点。
