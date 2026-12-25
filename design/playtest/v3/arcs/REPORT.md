# M11 报告

起始提交：`fedfd59ca9e5ab83296c14f119d765a58192a5c2`　结束提交：`fedfd59ca9e5ab83296c14f119d765a58192a5c2`（工作区未提交）　构建哈希：`BeH25hMU`

2026-12-10。基于上一轮交付的 `PhFrKLmB` 比较，最终入口 `game-BeH25hMU.js`，SHA-256 为 `5e8925ab9ac79d8a42ad0c7f8bbb3cad24727c994d3eff6dbc3176f24de2619e`。运行 [游戏](http://localhost:8080/) 后，从「直入暮灯地窟」选标准难度进入。双击 D 并按住，连续点按 J 复现冲刺衔接，长按 J 则蓄力。新开独立地窟会替换该入口的旧地窟进度，故事进度不受影响。

[剑士逐击拼图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/sprint-PhFrKLmB-BeH25hMU.webp) · [四招前后](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/before-after-PhFrKLmB-BeH25hMU.jpg) · [七职业触敌记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/skill-contacts.json) · [最终版技能画面](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/showcase.jpg) · [首领二阶段](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/boss.jpg) · [通关结算](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/victory.jpg)

## 1. FR 状态

| FR | 状态（已完成 / 部分完成 / 未开始） | 证据：代码位置（文件:行） | 证据：测试名 | 证据：截图或录像路径 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| FR2.4、FR2.5 普攻输入和衔接 | 已完成 | `src/game/combat/CombatSystem.ts:270–298,336–345,575–582,644,734–763` | `normal-input-chain.test.ts:42,64,79,93,106,118`、`campaign-chain-browser.py --check-chains` | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/sprint-PhFrKLmB-BeH25hMU.webp) · [走攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-walk.webp) | — |
| FR2.1、FR2.2 分段姿势 | 已完成 | `src/game/animation/skillVaultArt.ts:17–49,96–153`、`rigSheets.ts:113–141`、`mageRig.ts:313–355` | `normal-art.test.ts`、`motion-continuity-browser.py --check-movement-art`、`profession-motion-browser.py --check-art` | [七职业动作记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/movement.json) · [五职业出手帧](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/release-frames.json) | — |
| FR3.1、FR3.2 技能作用和范围 | 已完成 | `src/game/combat/ProfessionCombat.ts:90–268`、`Arts.ts:108–130,163–174,249–255,461–488`、`collision.ts:88–105`、`src/data/professions.ts:19–32,130–201` | `profession-active-arts.test.ts`、`starter-art-footprints.test.ts`、`skill-scale-browser.py` | [水龙挑空](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-beats-PhFrKLmB-BeH25hMU.jpg) · [冰棱推进](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/elementalist-beats-PhFrKLmB-BeH25hMU.jpg) | — |
| FR1.5、FR3.1、FR3.3 职业特效、声音和觉醒 | 部分完成 | `src/game/vfx/skillChoreography.ts:11–81`、`SkillSpectacle.ts:76–242,286–415`、`PaintedFlightWake.ts:17–95`、`ImpactVfxPool.ts:385,860`、`src/game/audio/Soundscape.ts:13,322` | `skill-scale-browser.py`、`tests/v2/combat-browser.py --awakening-frames`、`m5-skills.test.ts` | [圣翼](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/wings.jpg) · [冰峰](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/glacier.jpg) · [狮城](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/citadel.jpg) · [一线潮](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/tide.jpg) | 覆盖七职业 49 个开局主动技和五职业手搓。原版高阶解锁技能未全部逐个实拍，音色未做真人听辨。 |
| FR7.2、FR7.3 浏览器实战与性能 | 部分完成 | `src/game/vfx/SkillSpectacle.ts:66–96,399–423`、`PaintedFlightWake.ts:17–95`、`CombatEffects.ts:480–610` | `vault-browser.py`、`feel-load-browser.py`、`endless-crowd-browser.py`、`scene-reuse-browser.py` | [逐帧数据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/crowd-frames.json) · [压力记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/wall.json) · [场景复用](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/reuse.json) | 仅有一台 Apple M4，未做多机长时间测试。 |

### 普攻为何只剩一招

双击方向进入持续奔跑后，旧逻辑把每次轻击都截到冲刺斩，反复重置普攻段数。切换方向也会让剑士重复转身斩。另一个问题是同一采样帧内松开又按下 J 时，旧的长按可能延续到新一次按键。修复后一次奔跑只消耗一次开场机会，连段中换向保留下一段，普通空挥结束有效帧后允许衔接已缓冲的点按，长按仍走蓄力。通用 150 毫秒输入缓冲未延长。

正式地窟首房，标准难度，7 个职业各测三种输入。按住 D 每 67 毫秒点一次 J，按住 D 每 300 毫秒点一次 J，双击 D 并按住后每 67 毫秒点一次 J。改前与改后分别 21 场。[原版记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/chain-before.json) 与 [交付记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/chain-after.json) 保留每段实际动作、渲染画格、接触和受击数据。五个近战职业的冲刺场景都复现了原症状，修复后通过 21 项配对回放检查。

| 双击 D 后快按 J | 改前动作 | 改后动作 | 接触次数，含格挡 |
|---|---|---|---:|
| 巡烬剑士 | 连续 5 次突进 | 突进一次，再接 J1 至 J5 | 1 → 6 |
| 惩戒圣骑 | 连续 5 次突进 | 突进一次，再接 J1 至 J5 | 1 → 6 |
| 幽影刺客 | 连续 5 次突进 | 突进一次，打完五段再起手 | 1 → 7 |
| 铁壁守卫 | 连续 5 次突进 | 突进一次，打完四段再起手 | 1 → 5 |
| 狂怒祭司 | 连续 6 次突进 | 突进一次，打完四段再起手 | 0 → 3 |
| 星契法师 | 三段远程循环 | 三段远程循环 | 3 → 5 |
| 元素魔导士 | 四段远程循环 | 四段远程循环 | 12 → 12 |

在独立的剑士逐帧复拍中，两个版本都是第 15 拍开始点按，第一名敌人相距约 91.50 像素，纵深相差 2.61 像素。每版 92 个连续采样。改后 6 次接触里 3 次被格挡，伤害合计从 32 升到 81。正常走动时，快按和 300 毫秒间隔都出齐了六段。星契法师在 300 毫秒间隔那组出招顺序相同，接触数从 9 降到 7，见 [法师走攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/mage-paced.webp)。敌人会移动、格挡和反击，接触数字仅描述这次回放。

### 职业动作和技能如何区分

每一段普攻单独编排起手、接触、随势与收势。法师保留真实发射挂点，守卫以推盾、横撞、上挑、下砸区分四段。五个地窟职业逐个用手搓命令施放 7 个主动技和 1 个觉醒，实拍确认各职业内部八个主要释放画格互不相同。圣骑交焰裁线初次复拍与觉醒共用第 15 格，已将交焰的释放换回第 13 格，再承接第 15 格。七职业另各采样 630 帧，共 4,410 帧，覆盖跑步、转向、跳跃、闪避、蓄力、跑攻、空攻和受击。

从独立新档的首房重复 56 组输入，每组单独点按 J、U、I、O、P、1、2、3 中的一个键，改前改后各一次。每次从八名敌人开始，每个版本捕获 336 张画面。下表为按下后 1.23 秒内出现实际接触的不同目标数，计入格挡。控场和防护技能的收益不完全体现在该数字里。

| 角色和招式 | 改前 | 改后 | 实际变化 |
|---|---:|---:|---|
| 剑士 · 挑月式 | 0 | 2 | 初次放大水龙后仍可能空挥。现在浪头在有效帧内扫过前排，每名敌人只结算一次，挑起后才能追击。 |
| 剑士 · 一线潮 | 5 | 7 | 水龙起势，贯穿途中的侧线牵引与飞行尾迹沿实际路径展开。 |
| 圣骑 · 举誓裂刃 | 0 | 6 | 近身挑起，迟发圣翼光柱补到后排。 |
| 刺客 · 无烛背袭 | 1 | 3 | 穿背后从实际命中点回切，影鸦与交叉刃痕分时出现。 |
| 守卫 · 壁门震击 | 1 | 7 | 盾击后有第二次冲击。刻光壁垒由护盾实际吸收触发反震。 |
| 祭司 · 裂殿之锤 | 4 | 7 | 首次砸地后，两道熔岩裂缝向前推进。 |
| 元素魔导士 · 冰墓棱阵 | 5 | 8 | 三道冰棱分时升起，沿瞄准纵深推进。 |
| 元素魔导士 · 连锁霆狱 | 5 | 8 | 首个接触点延迟雷爆，同时沿目标之间的连线跳跃。 |
| 元素魔导士 · 坠星引井 | 6 | 8 | 先收拢杂兵，末次集中爆破。 |
| 星契法师 · 叩星电 | 3 | 5 | 最多五个不同目标，额外两跳不在单体上反复结算。 |

### 正式地窟和帧时

浏览器从标题进入标准难度，元素魔导士三次各打完七间，均取得 S、进入结算、读档后结果一致，故事存档未变化。使用公开游戏控件和真实键鼠输入，战斗回放由浏览器时钟驱动。局内秒数不能用于推算渲染帧率。

| 首领 | 局内秒数 | 最高连击 | 承伤 |
|---|---:|---:|---:|
| [锁墓堡主](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/route0.json) | 52.45 | 91 | 11 |
| [丧诗领唱](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/route1.json) | 45.28 | 66 | 0 |
| [负棺巨兽](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/route2.json) | 47.50 | 70 | 0 |

桌面 Chrome 158.0.8127.108，1280 × 720，Apple M4，WebGL / ANGLE Metal。测帧使用独立真实时钟，采样区间不截图。完整特效开启。下表的子区间有重叠。

| 场景 | 帧间隔样本 | FPS | 最长 | 超过 20 毫秒 |
|---|---:|---:|---:|---:|
| 空城走动 | 265 | 60.00 | 16.8 ms | 0 |
| 8 敌开场，4 轮 | 1,444 | 60.00 | 16.8 ms | 0 |
| 其中 4 次觉醒 | 384 | 60.00–60.01 | 16.8 ms | 0 |
| 其中同帧 3–4 敌倒下前后 | 100 | 60.01 | 16.8 ms | 0 |
| [无尽第九波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/crowd.json) | 325 | 60.00 | 16.8 ms | 0 |
| 其中 12 敌与觉醒同屏 | 41 | 60.00 | 16.8 ms | 0 |

四轮开局的最高绘制调用数为 15，第九波最高为 16。空走与四轮开局中，新增 Canvas 渐变、正值阴影模糊写入、像素回读均为 0。技能复用 40 个图层与 22 条轨迹，飞盾返程清掉去程尾迹，地裂用图集取代逐帧折线。

## 2. 命令结果

新增图集后先执行 `node tools/check-assets.mjs --write`。全量测试 606 项通过，750 项失败，5 项跳过。另用 Vitest 的 JSON 输出逐项对照上一轮。原有 1,304 项的状态未变，新增的 57 项均通过。[新旧结果差异](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/test-delta.json) 以文件、完整测试名和同名序号匹配。下列输出取末 15 行，不足则全部保留。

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


 Test Files  219 failed | 77 passed (296)
      Tests  750 failed | 606 passed | 5 skipped (1361)
   Start at  18:56:51
   Duration  9.92s (tests 51%, import 40%, transform 7%, worker 2%)

    Isolate  296 workers spawned · ~95ms startup each (spawn + environment, per file)
             at least ~3.03s faster with isolate: false — reuses workers across files instead of one per file

```

### npm test -- tests/v3　退出码 0

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  30 passed (30)
      Tests  223 passed (223)
   Start at  18:49:48
   Duration  3.79s (tests 43%, import 30%, transform 25%, worker 2%)

    Isolate  30 workers spawned · ~299ms startup each (spawn + environment, per file)
             at least ~699ms faster with isolate: false — reuses workers across files instead of one per file

```

### npm run assets:check　退出码 0

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 373 个实际资源，156 张图集，1346 个载入帧。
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
build/app/motion-BtyDjyqq.js             5.17 kB │ gzip:   2.98 kB
build/app/game-BeH25hMU.js           1,055.28 kB │ gzip: 338.22 kB
build/app/load-CTw58omv.js           1,739.11 kB │ gzip: 460.59 kB

✓ built in 211ms
```

## 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 依据 FR |
|---|---|---|---|---|
| 无 | 本轮从 `PhFrKLmB` 继续，未改写或删除既有测试 | 无 | 不变 | §10 |

上一轮已经登记的两个脚本改动仍在同一工作区，见 [M10 第 3 节](../surge/REPORT.md)。本轮新增行为测试 `tests/v3/normal-input-chain.test.ts`、`normal-art.test.ts`、`profession-active-arts.test.ts`、`starter-art-footprints.test.ts` 和两项实际关卡浏览器回放 `campaign-chain-browser.py`、`skill-scale-browser.py`。圣骑画格重复时原有 `profession-motion-browser.py --check-art` 失败，修复动作表后原样通过。

## 4. 假设

- 重点解决玩家连续轻击体验和开局即可使用的技能。沿用职业原有段数、角色图集、长按蓄力、既有手搓入口、改键和存档键。按原设计保留可以躲开的攻击、技能收招和无敌约束。初始时只有五个地窟职业直接有觉醒，原剑士和法师依照原传承解锁。
- [数值入口](../../../../src/data/balance.ts) 统一引用职业技能、初始技能判定和命中手感。主要可调项为 `src/data/professions.ts` 的 `activeArts`、`src/data/auxiliaryArts.ts` 的 `starterArtFootprints`、`src/data/combat-content.json` 的 `range`、`width` 和 `waveHeight`。画面调整在 `src/game/vfx/skillChoreography.ts`、`SkillSpectacle.ts` 和 `paintedProjectiles.ts`。不需要玩家手工修改。
- 用内置 Image Gen 新绘 [六格透明图集](../../../../assets/vault/apparitions.webp)，共 723,818 字节，新增 6 个 512 × 512 画格。圣翼、紫鸦、冰峰、狮城、熔岩和水龙按实际战斗事件分时叠加。详见 [原始提示词与来源](../../../../LICENSES/vault-apparitions.md) 和 [美术音效登记](../../../ART_AND_AUDIO.md)。新的九组释放音使用现有 Web Audio 合成，角色贴图复用。无新运行时依赖。
- Browser plugin not available。按前端测试流程调用本机 Chrome 与仓库 Python Playwright，使用隔离的临时上下文。页面地址和标题正确，实际首房、技能按键、战斗 HUD、首领结算均可见。配对回放另从冻结构建读取同一地址。正式通关和采样脚本访问 8080 服务，三次通关无页面错误、资源失败或控制台警告。[键鼠和模拟触控记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/touch.json) 与 [竖屏图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/touch.jpg) 覆盖 1280 × 720、844 × 390 和 390 × 844。

## 5. 已知问题与未完成项

- 全量测试保留上一轮 750 项失败，不能视为全库验收通过。未逐个处理无关的历史失败。
- 实际渲染和按键回放由脚本驱动，没有真人主观评分。斩击会被格挡，目标会移动，逐帧对照不能保证每局接触数一致。与原构建相比，星契法师的 300 毫秒节奏走攻少接触两次，完整三段循环仍可见。实机覆盖七职业首房和元素魔导士的三条完整标准路线。没有逐职业打完全部难度、手柄真机或移动设备实测。
- 最高并发 12 敌和觉醒重叠约 0.68 秒。24 轮演武觉醒并重置后，纹理 152、场景对象 256、事件类型 10、浏览器监听器 562 保持不变，结束时弹道和持续区域均归零。回收后 JS 堆从 12,478,408 增至 15,294,496 字节，战斗记录由空增长至 512 条上限。不能据此排除长时间泄漏。新图层增加了常驻资源占用，精简模式保留原有配置。

## 6. 改前改后拼图清单

下表全部是 `PhFrKLmB` → `BeH25hMU`。跑攻图对比实际接触画格，技能表按 J、U、I、O、P、1、2、3 从上到下排列，左旧右新。时序拼图上两行改前，下两行改后，按下按键后分别在 150、250、383、517、717、950 毫秒采样。单张拼图均小于 2 MB。

| 职业 | 冲刺接普攻 | 普攻与七招 | 代表招式逐帧 |
|---|---|---|---|
| 巡烬剑士 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-arts-PhFrKLmB-BeH25hMU.jpg) | [挑月式](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-beats-PhFrKLmB-BeH25hMU.jpg) |
| 星契法师 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/mage-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/mage-arts-PhFrKLmB-BeH25hMU.jpg) | [叩星电](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/mage-beats-PhFrKLmB-BeH25hMU.jpg) |
| 惩戒圣骑 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/paladin-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/paladin-arts-PhFrKLmB-BeH25hMU.jpg) | [举誓裂刃](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/paladin-beats-PhFrKLmB-BeH25hMU.jpg) |
| 幽影刺客 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/assassin-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/assassin-arts-PhFrKLmB-BeH25hMU.jpg) | [影牙挑空](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/assassin-beats-PhFrKLmB-BeH25hMU.jpg) |
| 铁壁守卫 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/guardian-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/guardian-arts-PhFrKLmB-BeH25hMU.jpg) | [盾根脉冲](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/guardian-beats-PhFrKLmB-BeH25hMU.jpg) |
| 狂怒祭司 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/priest-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/priest-arts-PhFrKLmB-BeH25hMU.jpg) | [裂殿之锤](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/priest-beats-PhFrKLmB-BeH25hMU.jpg) |
| 元素魔导士 | [跑攻](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/elementalist-run-PhFrKLmB-BeH25hMU.webp) | [技能](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/elementalist-arts-PhFrKLmB-BeH25hMU.jpg) | [冰墓棱阵](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/elementalist-beats-PhFrKLmB-BeH25hMU.jpg) |

[剑士觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/swordsman-awakening-PhFrKLmB-BeH25hMU.jpg) 与 [法师觉醒](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/mage-awakening-PhFrKLmB-BeH25hMU.jpg) 通过 `tests/v2/combat-browser.py --awakening-frames` 取样，每版 16 张。上半旧版，下半新版，构建、帧号和时间见 [逐帧回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/awakening-frames.json)。[四招拼图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/arcs/showcase.jpg) 为交付版实机原图等比例裁切。没有录制视频。

复测键盘与画面的主要命令如下。两份新脚本使用 `--archive work/arcs/base` 可访问工作区中保留的改前快照，对应版本参数改为 `PhFrKLmB`。下列脚本使用 Python Playwright，`CHROME` 为浏览器可执行文件路径。

```sh
python tests/v3/campaign-chain-browser.py --chromium "$CHROME" --build build --expect-build BeH25hMU --check-chains --output work/arcs/recheck/chain
python tests/v3/skill-scale-browser.py --chromium "$CHROME" --expect-build BeH25hMU --output work/arcs/recheck/skills
python tests/v3/vault-browser.py --chromium "$CHROME" --direct --difficulty standard --restart-before-entry 0 --expected-build BeH25hMU --output work/arcs/recheck/route0
python tests/v3/endless-crowd-browser.py --chromium "$CHROME" --expect-build BeH25hMU --out work/arcs/recheck/crowd
```
