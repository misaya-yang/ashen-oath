# M11 逐夜战册、六区续章、职业动作与经济

基线 `fc3b50d`，入口 `game-BTItTksd.js`。结束提交用 `git log --diff-filter=A -1 --format=%H -- design/playtest/v5/M11/REPORT.md` 查询。正式构建 `game-FnLFwOus.js`、`load-dAgOlPEW.js`、`game-CV_j0zt7.css`。

## 1. FR 状态

| FR | 状态 | 代码位置 | 测试（tests/v5/ 下的 .test.ts） | 证据 | 范围 |
| --- | --- | --- | --- | --- | --- |
| 走跑与普攻 | 已完成 | src/game/animation/stride.ts:11、24 | stride | [跑动](stride.jpg) [刺客和祭司](normal.jpg) | 现有原画重排、贴地与动作接缝 |
| 三相共鸣、位移与连携 | 已完成 | src/data/advancedArts.ts:195、src/game/combat/SpellLines.ts:15、PartnerTactics.ts:12 | lane-and-reversal、partner-tactics | [三版对比](elements3.jpg) [援护追击](night.jpg) | 重点处理轨迹重复的招式 |
| 首领追击与精英 | 已完成 | src/game/ai/EnemyDirector.ts:247、BossMoveGraph.ts:40、src/data/elitePatrols.ts:11 | foe-interception、enemy-art | [实战](boss.jpg) | 锁定后可躲，仪式有最长等待 |
| 逐夜与无尽 | 已完成 | src/game/ai/nightChief.ts:36、102，src/data/delves.ts:194，src/game/combat/EncounterField.ts:432 | night-chief、night-road、night-ink | [七职与双唇使](night.jpg) [战册](systems.jpg) | 48 席共享 8 类破阵动作 |
| 续章、城镇交接 | 已完成 | src/data/chronicles.ts:76、src/game/ai/chronicleChief.ts:13 | chronicle-play | [地图与对话](layout.jpg) | 12 篇，原六章进度保持独立 |
| 武器改型、套装与神话供给 | 已完成 | src/domain/attunement.ts:19、src/ui/armamentArt.ts:16、src/data/armaments.ts:10 | armament-drops | [改型与翻牌](systems.jpg) | 旧物品保留原属性 |
| 演出、音效与触屏 | 部分完成 | src/game/vfx/spellLineInk.ts:88、src/game/audio/ThreatVoices.ts:1、src/ui/NightBoard.tsx:22 | enemy-art、night-ink | [竖屏](mobile.jpg) [元素](elements3.jpg) | 测过合成信号，未外放听审。非真机 |

### 逐帧与性能

使用 Playwright 无头 WebKit，隔离用户数据，特效开启，浏览器音频出口接零增益，媒体元素静音。复用 `tests/v2/combat-browser.py` 的静态服务对比两份正式输出。连拍用浏览器时钟每步 16 毫秒，性能单独用真实时钟测。逐帧拼图只做裁切、并排和压缩。

在演武场按住 D，连续约 1.12 秒采集 requestAnimationFrame 时刻和渲染坐标。舍去头六次采样，用相邻帧横坐标差除以时间差。旧版给角色叠加的横向摆动会周期性抵消位移，画面呈现忽停忽走。现由移动坐标控制前进，重心起伏、前倾和落脚单独计算，保留顿帧。下表为像素每秒，四舍五入。

| 角色 | 旧最低至最高 | 新最低至最高 |
| --- | --- | --- |
| 刺客 | 13–601 | 305–305 |
| 祭司 | 4–471 | 239–239 |
| 守卫 | 4–453 | 229–229 |
| 圣骑 | 5–521 | 263–263 |
| 元素 | 7–536 | 271–271 |
| 剑士、法师 | 263–263 | 263–263 |

最终构建七职各 69 次采样，帧间隔 P50 为 17 毫秒，P95 为 18 毫秒。由城镇切换到回声阁后最初约 50 个样本的 P95 在 1280×720、390×844、930×475 依次为 30、29、36 毫秒，仍有进入场景时的峰值。无尽 30 波法师攻防实测 469 个样本，帧间隔 P95 为 18 毫秒，更新 P95 为 2 毫秒。Web Audio 总线静音前观测到峰值 0.233。没有改动系统音量。仅代表本次本机 WebKit。

### 职业与战场

技能书 N → 本体进阶 → 三相共鸣 → 主栏 U，前移贴近两名敌人后施放。首轮晶体和火舌为重复三角形，复看后改成已有绘制素材与实时枝纹、碎光、落雷合成。火向外推，霜从远端回扫，雷在原线上落下。三次命中同一人时最后一击穿防并多削 45% 架势。术线和伤害共用前沿位置。刺客「偷一息」可以换位，「穿门步」穿过才反刺。法师「潮痕」收拢敌人，圣骑「踏火开路」收剑退回。复测法师接元素援护 H → O，按次序记录到标记、裂冰落雷、雷击脉冲和命中。修复刺客援护的易伤被当成持续燃烧的问题。

城镇 Tab → 逐夜战册 → 缄声仪仗 → 双唇使 → 讨伐，三种视口均进入回声阁并用 U、G。另实测续章入口、璃灯对话、工坊部位和套装筛选、七种武器名。法杖改型后猎印由 4 降至 3，消耗 8 炉铁、4 铭尘、200 符文。双唇使结算翻牌一次，显示余火伤药 ×2。以上浏览器复测没有 pageerror。

逐夜六军各八席，48 个目的地共 288 间。续章六区上下篇共 96 间。合计 384 是包含支路的房间定义数。六军采用不同开场、追击、精英兵种和号音，按位阶学习穿栅、换线、返照、击扣、跃浪、镇火、骗刀、追身。五种地窟巡卫各有两种攻击。长路线可拔旗锁定部位，首胜得猎印。续章测试遍历 24 条支路，逐夜测试逐席核对结算和重载。首领仿真每席各跑开场一段、标准二阶段两段、挑战二阶段八段，包括站立受击对照和七职业输入。共 528 段，二阶段从阈值下起步，只验证破招窗口与后果。

### 后期实战

用正式 Campaign 建立一次性挑战档，誓阶 20，通过掉落函数生成 24 件装备，穿前四件。用过房接口准备检查点。进入浏览器后从继续游戏出发，按最近目标、读招、冷却和血量轮换移动、闪避、招架、攻击、援护和药。战斗中只发按键，读取已有快照。每次决策推进 160 毫秒。表中计时是模拟输入时长。各人面对的波数与配置不同，不能据此排名，也没有声称手打从第一波连续通关。

首轮七职业对低阶双唇使和无尽第二波 14 场均过关。后段曾出现法系站桩回满、守卫打近一分钟的问题。调整后段成长，引入换线避斩、诱敌踩阵和限时断恢复。噬火先显标记，落点固定，离开火印可以反引首领入阵。新局每五波抽一次首领，一轮 57 席不放回，读档保留结果。旧局继续原序列。

| 角色 | 无尽波次 | 前一候选构建 | 最终正式包 | 最终用时（秒） |
| --- | --- | --- | --- | --- |
| 星契法师 | 30 | 阵亡 | 阵亡 | 26.1 |
| 铁壁守卫 | 15 | 过关 | 过关 | 49.6 |
| 幽影刺客 | 25 | 过关 | 过关 | 34.1 |
| 狂怒祭司 | 30 | 阵亡 | 阵亡 | 29.8 |
| 元素魔导士 | 20 | 过关 | 过关 | 21.0 |
| 巡烬剑士 | 15 | 到时未完 | 阵亡 | 34.2 |
| 惩戒圣骑 | 25 | 过关 | 过关 | 31.8 |

### 经济抽样

直接调用正式 grantGearLoot，每格独立使用 sample1 至 sample30000，敌人 ID 为 chief，无额外加成。分母为击杀次数，包含未掉装备的普通怪。保底史诗另取 boss 来源并开启 guaranteedEpic。神话数量及占比如下。

| 难度 | 普通 | 精英 | 首领 | 史诗保底 |
| --- | --- | --- | --- | --- |
| 探索 | 1 / 0.003% | 59 / 0.197% | 297 / 0.990% | 1532 / 5.107% |
| 标准 | 6 / 0.020% | 137 / 0.457% | 578 / 1.927% | 1532 / 5.107% |
| 挑战 | 15 / 0.050% | 362 / 1.207% | 1061 / 3.537% | 1532 / 5.107% |

保底史诗升神话概率由 30% 调为 5%。首次和重复点火分开，重复获取指定保底需要挑战难度并完成至少两道军令。样本未计入额外增益、首胜、指定保底与后续合成。

## 2. 命令结果

命令 `npm run typecheck`，退出码 0。

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit

```

命令 `npm test -- --reporter=dot --reporter=json --outputFile.json=$TMP/all.json`，退出码 1。

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[639/639]⎯


 Test Files  217 failed | 181 passed (398)
      Tests  737 failed | 1545 passed | 5 skipped (2287)
   Start at  10:49:01
   Duration  27.68s (tests 51%, import 45%, transform 4%, worker 1%)

    Isolate  398 workers spawned · ~126ms startup each (spawn + environment, per file)
             at least ~5.43s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to $TMP/all.json
```

命令 `npm test -- --reporter=dot tests/v3 tests/v4 tests/v5`，退出码 0。

```text
> vitest run --reporter=dot tests/v3 tests/v4 tests/v5


 RUN  v5.1.2 $REPO

················································································…

 Test Files  132 passed (132)
      Tests  1149 passed (1149)
   Start at  10:49:29
   Duration  9.60s (tests 57%, import 37%, transform 5%, worker 1%)

    Isolate  132 workers spawned · ~127ms startup each (spawn + environment, per file)
             at least ~1.73s faster with isolate: false — reuses workers across files instead of one per file

```

命令 `npm run assets:check`，退出码 0。

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 615 个实际资源，167 张图集，1412 个载入帧。
```

命令 `npm run build`，退出码 0。

```text
build/app/rootwarden-f5a5b8986d3f6e02.bin          851.02 kB
build/app/crescendo-zhtft7JW.webp                  973.71 kB
build/app/mage-73a38658b2badd7c.bin              1,121.08 kB
build/app/v3_hero_sword-b0d4a8911f8b94b9.bin     1,811.62 kB
build/app/game-CV_j0zt7.css                        291.04 kB │ gzip:  64.37 kB
build/app/warm-BGPsGNgc.js                           0.08 kB │ gzip:   0.10 kB
build/app/motion-BzoZB-pv.js                         5.17 kB │ gzip:   2.99 kB
build/app/sheetPacks-B0TGnPwy.js                    24.93 kB │ gzip:   9.32 kB
build/app/barIcons-DZiX-Od2.js                     126.37 kB │ gzip:  90.99 kB
build/app/silhouettes-BGXU0Pjb.js                  200.76 kB │ gzip:  44.26 kB
build/app/impactBank-B6TCZxBI.js                   304.63 kB │ gzip: 129.65 kB
build/app/game-FnLFwOus.js                       1,810.84 kB │ gzip: 703.59 kB
build/app/load-dAgOlPEW.js                       1,923.53 kB │ gzip: 532.45 kB

✓ built in 507ms
```

全量未通过。原始基线 1417 通过、737 失败、5 跳过。当前 1545 通过、737 失败、5 跳过。按相对文件路径与完整用例名比对两次 Vitest JSON，原有状态变化 0。v2 的 396 通过、737 失败、5 跳过一致，未增加 A 类回归。v3、v4、v5 各通过 393、268、488 项。新增 128 项全部通过。中途曾出现离轴首领仪式不触发，修复通用等待条件后重跑全部门禁。日志中临时目录名已替换，省略过长的连续点号。

## 3. 旧测试变更表

| 文件 | 测试名 | 改写或删除 | 旧期望与新期望 | 依据 |
| --- | --- | --- | --- | --- |
| 无 | 无 | 无 | A 类、B 类均保留，未增加跳过 | 仅增加十份 v5 行为测试 |

## 4. 假设

新增内容以能独立选择、结算、回城和续玩的续章与战册为主，保留六章顺序。原创世界沿用七职，军团与战术的取舍见[现行设计](../../../../docs/v5/IMPLEMENTATION.md)。新图集文件和外部音频均为零，[来源登记](../../../../LICENSES/ashen-night-watch.md)。

## 5. 已知问题与未完成项

- 仍有上述历史 v2 失败。无头 WebKit 的触屏模拟没有覆盖实体手机、其他浏览器或设备发热。首轮进图仍有帧时峰值。
- 房间复用地貌与编队，军官共享部分身体和动作图集。没有 60 套独立手绘首领，也没有从零通关计时或逐个手打全部军官。首领仿真、地图账本和真实浏览器抽测分开记录。
- 后段实战中守卫第 15 波仍近 50 秒，元素第 20 波满血过关。还需更多同档同敌玩家样本评估职业差距。
- 服从静音要求，仅测音频信号。按清理要求只留报告与以下压缩拼图，临时录制、单帧、隔离存档与原始日志不作为交付物。

## 6. 改前改后拼图清单

| 路径 | 内容与采样 | 构建 |
| --- | --- | --- |
| [elements3.jpg](elements3.jpg) | 元素 U，按下后第 17、39、46、53 步。上为原三发，中为锯齿版，下为火浪、倒卷冰簇和雷击 | BTItTksd → 5DaPFxsu → FnLFwOus |
| [stride.jpg](stride.jpg) | 刺客、祭司、守卫、元素、圣骑，每两行上旧下新。按 D 后 4、7、10、13、16、19、22 步 | BTItTksd → FnLFwOus |
| [normal.jpg](normal.jpg) | 刺客与祭司，按 J 后第 2 至 16 步，间隔两步。每组上旧下新 | BTItTksd → FnLFwOus |
| [layout.jpg](layout.jpg) | 对话、法杖页面、地图，左旧右新 | BTItTksd → FnLFwOus |
| [systems.jpg](systems.jpg) | 战册、续章、回城、工坊、改型、翻牌 | FnLFwOus |
| [mobile.jpg](mobile.jpg) | 390×844 战册、进图、续章、回城、筛选 | FnLFwOus |
| [boss.jpg](boss.jpg) | 逐夜 44、57 与无尽第 30 波，恢复后第 21、75、115 步 | FnLFwOus |
| [night.jpg](night.jpg) | 首格为 H → O。接着按表中顺序展示七职无尽输入，第九格为双唇使仪式 | FnLFwOus |
