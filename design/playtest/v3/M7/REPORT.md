# M7 报告 · 后五章、法师与战斗体验纵切

> 本报告合并远端后五章验收（`67f4925`）与本地参考工程体验纵切（原提交 `cb696fe`）。两部分保留各自的构建、测试口径和证据，不把不同基线的数据混算。

## A. 后五章与法师验收

第二幕叙事提交 `38a0df2`。战斗与美术提交 `81620f0`。最终游戏代码 `c660d98`，生产入口 `game-CDE0Jgsc.js`，候选版 `3.0.0-rc.1`。

### 1. FR 状态

| 范围 | 状态 | 实现与实测 |
|---|---|---|
| FR5.4、FR5.6 后五名首领 | 已完成 | 伊瑟尔、弥娅、霜王、日兽和无王者各保留原有仪式和攻击，增加两套可根据命中、距离、连续闪避改变收尾的连段。喝药可引出突进；落空留出反击时间。每场具 1.5 秒换相和可处决的架势条。招式节拍及距离见 `src/data/chapterBossMoves.ts:9`。标准档位实战使用已获得的职业能力，两阶段都出招，五场均胜。 |
| FR5.3 后五章房间 | 已完成 | 10 座主线、支线地下城的 31 个普通房间中，29 间布置增援，共 106 个新增敌位。铅封衣室和无名小码头保留短遭遇，玩家清场后有时间开匣、点灯。第一组保留各自的招式与提示，再分波加入同区敌人。总经验与烬魂按照原房间结算，增援不额外掉材料。见 `src/domain/Campaign.ts:98`、`src/data/world-content.json`。灰港实测见下图。 |
| FR1.1、FR2.4、FR3.3 法师 | 已完成 | 真实法弹飞行后命中停 4 帧，空弹停 0 帧。J 点按、长按与松开的光束、Shift 折镜、两职业觉醒参见 M2/M5 专项。生产浏览器按空格触发焚星落，依次收到起阵、四次齐射、终击和消散。 |
| 六幕交付、证词、路线、结局 | 已完成 | 剑士和法师均走完首章四房、交付，并在第二本命中新学的两项技能。另有一个全新标准法师档用固定步长实战走完 12 座地下城、六名首领、四座城镇、末章选择，并回访漏走岔路。回城、任务、重开和结局的受保护断言继续验证。旧远征不在途中加怪或改首领编排，下一次出发进入新编排。无选择的旧档第一次直接确认结局，只改写结局和修订号。 |
| 历史测试迁移 | 部分完成 | 全量测试尚未全绿。见下一节。 |

### 2. 命令与数值

| 验证 | 结果 |
|---|---|
| `npm run typecheck` | `tsc --noEmit`，退出码 0 |
| `npm run assets:check` | 已校验 270 个实际资源、138 张图集、1119 个载入帧 |
| `npm run build` | 入口 `game-CDE0Jgsc.js`，843.50 kB，gzip 262.55 kB |
| V3 专项 | 64 / 64 通过 |
| V3 加本轮世界、完整旅程、证词、结局和雪沟专项 | 99 / 99 通过 |
| `npm test -- --maxWorkers=6 --reporter=json` | 466 通过、731 失败、5 跳过，共 1202 条，退出码 1 |

按测试文件和完整用例名对照本轮起点 f8e1306，剩余 731 个红项在起点也失败；没有新增红项。该起点为 442 通过、744 失败、5 跳过。既有失败包括仍用 2.1 键位、六普通槽、旧战斗帧和旧渲染替身的用例；全量套件不能据此签发全绿发布。未新增跳过或待办。运行完整法师旅程需要几秒钟的模拟时间加速执行；浏览器复测按场景分段进行。

### 3. 旧测试变更表

| 文件与用例 | 处理 | 旧条件 → 新条件 | 依据 |
|---|---|---|---|
| `world.test.ts` 两职业首通、存配装；死亡与重试 | 改写输入与旧版数量 | 普通技能放第 5、6 槽 → 第 3、4 槽；首房重生 2 敌 → 6 敌。仍检查传承、三份配装、资源、重试和首通幂等。 | FR4.4、FR5.3 |
| `journey-input.test.ts` 两职业首通、完整 12 本、死亡及两组三种子比较 | 改写操作 | 跨观察间隔按住 J → 按下后松开；6 槽轮询 → 实际栏位；两项新技能进普通槽；临时召唤不登记永久房间击杀。重开首房 6 敌。两阶段、技能真实命中及最终结算断言保留。 | FR2.4、FR4.4、FR5.3、FR5.4 |
| `combat.test.ts` 六首领的定点仪式夹具 | 修正夹具构造 | 仅配置试探和指定仪式时，同时解除完整招式图；夹具中原有伤害、时间和位置断言保持。完整首领走五场普通输入实战。 | FR5.4 |
| `ashen-frostseer-floor-audio.test.ts` 雪沟打断，`ashen-snow-trench-ice-cap.test.ts` 冲身后反击 | 改写按键 | 同一已装配雷链从 R 改为 O。真实伤害、锁点、擦边、扣血、音色与精确帧数不变。 | FR4.2 |

### 4. 设计与边界

两套近身连段的风格随首领变化。钟圣先收绳再回镰，弥娅抬桨追身，霜王的旗阵给出较长起势，日兽的折扑更快，无王者以换手和延迟斩压缩出招空隙。证物影响人物台词及正式归档，与玩家能否读懂首领招式分开结算。灰港钟谱不占存档字段。

### 5. 当前版本

以候选版本交付。完整 V2 历史套件仍有上表所列失败。五场单首领实战与 12 本流程由战斗模拟器执行；本轮生产浏览器复测覆盖赫尔、灰港、觉醒、六幕交接及两种结局。CPU 软件渲染环境没有用于判定中端 GPU 的最终帧率。

### 6. 实玩对照

[法师觉醒三段实机演出](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/mage-awakening-BQM5RmY0.webp)

[法师从灰港出发并清完三波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/greyharbor-CDE0Jgsc.webp)

赫尔换相与连枷前两拍的旧、新画面以及钟室的前后时间轴，分别见 [M6 报告](../M6/REPORT.md) 和 [钟谱实战](../bell-score/REPORT.md)。复测入口为 `tests/v3/m4-herl-browser.py`、`tests/v3/m5-awakening-browser.py`、`tests/v3/m7-greyharbor-browser.py` 与 `tests/v3/chapter-handoffs-browser.py`。

---

## B. 参考工程体验纵切

起始提交：`057edb38af06025c05c89f57e96b913a9587bab8`　结束提交：未提交（当前候选工作树）　构建哈希：`DFu4KlMd`

本里程碑以用户提供的 `Downloads/shadow-blade-arena-4ce8c9e8-73ae-406b-8988-9d06870f73e0` 为机制研究主参考，产品主体、世界、角色、素材和存档仍属《烬誓》。参考工程许可不清，**没有复制其代码、图、音频或 UI**。本轮不是只堆数值：保留现有六段连击、技能取消、AI 绕位与采样音效，落地波次换气、入场预告、技能用途表达、多段数字合并和声音分层。

### 1. FR 状态

| FR / 体验项 | 状态 | 证据：代码位置（文件:行） | 证据：测试名 | 证据：截图或数据路径 | 部分完成时缺什么 |
|---|---|---|---|---|---|
| 清波换气、下一波信息与真实入场点 | 已完成 | `src/game/combat/encounterFlow.ts:1-8`；`src/game/combat/Foes.ts:60-98,159`；`src/game/combat/CombatSystem.ts:63-65,323-326`；`src/game/vfx/CombatEffects.ts:825-846` | `a cleared wave breathes, previews the exact arrival feet, and blocks AI during materialization`；正式首房 Chrome 驱动 | [预告](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave-preview-DFu4KlMd.jpg)、[第二波](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave2-DFu4KlMd.jpg)、[前后对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave-cadence-Bv220kWB-to-DFu4KlMd.jpg)、[战役结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/campaign-DFu4KlMd.json) | 无；预告是援军落点，不冒充攻击红圈 |
| 援军显形与 AI 延迟 | 已完成 | `src/game/combat/CombatSystem.ts:19`；`src/game/animation/ActorView.ts:194-240`；`src/game/combat/Foes.ts:92-93,159` | 同一波次行为测试验证入场后 12 tick 无攻击动作，aiState 为“入场” | [第二波显形](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave2-DFu4KlMd.jpg) | 无 |
| 技能名称、用途标签与现行教学 | 已完成 | `src/ui/CombatHotbar.tsx:35`；`src/ui/styles.css:160-166`；`src/ui/HUD.tsx:23-40,72-76`；`src/game/scenes/lightChainPractice.ts:24` | `tests/v3/m3-first-encounter-browser.py` 读取“援军将入”和“下一波 2 / 2 波”；旧提示驱动的改键见第 3 节 | [技能栏前后对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/hotbar-Bv220kWB-to-DFu4KlMd.jpg) | 无 |
| 同招同目标多段伤害数字合并 | 已完成 | `src/game/vfx/damageNumberModel.ts:1-18`；`src/game/vfx/CombatEffects.ts:217-237,1167-1172` | `damage merging is bounded to .20s and does not assume age-sorted targets`；`real alternating ultimate hits keep one running number per target and move without losing damage` | [觉醒前后对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/awakening-Bv220kWB-to-DFu4KlMd.jpg)、[事件汇总](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/awakening-comparison.json) | 无；`ultimate_final` 保留独立终结样式 |
| 音乐、命中音效与高潮层次 | 已完成 | `src/game/audio/Soundscape.ts:83-130,168-173,622-637` | `audio crests duck only music and route the real master through a gentle limiter` | [浏览器音频状态](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/audio-DFu4KlMd.json)、[ffprobe / astats](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/audio-stats-DFu4KlMd.txt) | 无；只压音乐，不压低命中声 |

#### 实机结果摘要

- 改前 `Bv220kWB` 与改后 `DFu4KlMd` 使用同一公开演武场输入路线；两版均为 **19 次玩家命中、815 总伤害**。觉醒本身均为 **15 次命中、639 伤害**；每目标四段 `31` 在改后合成 `124`，事件流和伤害未改。
- 正式第一章从新旅程、真实 E 接任务开始，连续清完两波；改后记录到 `waves: [0,1]`、`preview: true`、6 个指定敌人击杀、70 XP、70 烬魂、1 个炭屑，无页面或资源错误。旧版同驱动也保持同样奖励，未通过波次改动重复结算。
- Chrome WebAudio 真实输出为 48 kHz、69,392 字节；16 次玩家命中，AudioContext 为 `running`，无页面错误。FFmpeg 测得峰值约 `-6.74 dB`、总体 RMS 约 `-31.82 dB`，NaN/Inf 均为 0。原始录音仅在本地 `work/reference-optimization/audio/combat-0.webm`，不把媒体塞入报告目录。

### 2. 命令结果（每条命令输出的最后 15 行）

#### `npm run typecheck`

```text

> ashen-oath@2.1.0 typecheck
> tsc --noEmit
```

#### `npx vitest run tests/v3 --reporter=dot`

```text

 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play

·····················································

 Test Files  7 passed (7)
      Tests  53 passed (53)
   Start at  07:28:59
   Duration  401ms (transform 45%, import 27%, tests 27%, worker 1%)
```

#### `npm test`

**结果：222 个文件失败、51 个文件通过；744 个用例失败、442 个通过、5 个跳过。** 基线为 224 / 48 文件与 750 / 432 / 5 用例；本轮净修复 6 个既有 v3 失配，新增 4 个体验用例全部通过。对完整日志中的失败测试名称做集合比较，**新增失败名称为空**；这不等于其余 744 项已经验收通过。

```text
     83|     expect(c.enterDungeon('rootcourt')).toBe(true);expect(c.spawns()).…
       |                                                                       ^
     84|   });
     85|   it('房间检查点保留受伤敌人、玩家药瓶和小数冷却；换房继承资源',()=>{

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[646/646]⎯


 Test Files  222 failed | 51 passed (273)
      Tests  744 failed | 442 passed | 5 skipped (1191)
   Start at  07:16:52
   Duration  8.59s (tests 54%, import 36%, transform 8%, worker 2%)

    Isolate  273 workers spawned · ~94ms startup each (spawn + environment, per file)
             at least ~2.76s faster with isolate: false — reuses workers across files instead of one per file
```

基线与最终原始日志：`work/reference-optimization/baseline-test.log`、`work/reference-optimization/final-test.log`。

#### `npm run assets:check`

```text

> ashen-oath@2.1.0 assets:check
> node tools/check-assets.mjs

已校验 269 个实际资源，137 张图集，1113 个载入帧。
```

#### `npm run build`

```text

vite v8.4.0 building client environment for production...
transforming...
✓ 171 modules transformed.
rendering chunks...
computing gzip size...
build/index.html                         0.61 kB │ gzip:   0.46 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/game-BvP8iHE1.css             38.40 kB │ gzip:   9.79 kB
build/app/motion-D83ewOEk.js             5.17 kB │ gzip:   2.99 kB
build/app/game-DFu4KlMd.js             843.03 kB │ gzip: 262.24 kB
build/app/load-AUebKAQ1.js           1,715.28 kB │ gzip: 452.79 kB

✓ built in 189ms
```

#### 真实 Chrome 首房

命令：

```sh
uv run --with playwright python tests/v3/m3-first-encounter-browser.py \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --output work/reference-optimization/campaign-final build
```

```text
build {'waves': [0, 1], 'preview': True, 'kills': ['path/mob0', 'path/mob1', 'path/mob2', 'path/mob3', 'path/mob4', 'path/mob5'], 'earned': {'xp': 70, 'runes': 70, 'sp': 0, 'drops': {'soot_token': 1}}, 'hp': 202, 'scriptedFrames': 144}
```

#### 改前改后逐帧采样

命令使用保留原仓库默认六段覆盖之外的本地观察脚本；没有把旧脚本的默认断言删成两招：

```sh
uv run --with playwright --with pillow python work/reference-optimization/m0-experience-browser.py \
  --chromium '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  --before work/v3/m6-ship-1713 --after build --output design/playtest/v3/M7 \
  --lanes near --moves ground_1,ground_2
```

两版起点均为 `x=355.716666…, y=445`，目标均为 `drill-center`，J1/J2 接触均从 4 帧停顿衰减到 0。17 ms 外部采样存在一个 tick 左右的相位差，个别采样会跳过中间读数，因此不声称两版每个浏览器采样读数完全相同；精确 J1/J6 停顿由上述 v3 模拟验收断言。完整逐帧读数在 [traces.json](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/traces.json)。

#### 音频捕获

```text
{
  "captures": [
    {
      "sampleRate": 48000,
      "bytes": 69392
    }
  ],
  "audio": {
    "state": "running",
    "sampleRate": 48000,
    "currentTime": 5.552
  },
  "errors": [],
  "hits": 16
}
```

### 3. 旧测试变更表

| 文件 | 测试名 | 改写 / 删除 | 旧期望 → 新期望 | 依据 FR / 本轮原因 |
|---|---|---|---|---|
| `tests/v2/ashen-first-ground-lesson.test.ts` | 第一战现场读到真实挑空与出手（共享驱动及提示断言） | 改写 | 追跳输入 `Space` → `KeyK`；“空格追，再接 J” → “K 追，再接 J” | FR4.2 机械改键与现行改键提示；该文件其余旧路线失败仍在基线中，未宣称通过 |
| `tests/v3/m0-hit-feel-config.test.ts` | `FR1.1 exposes all eleven levels and the complete schema` | 改写 | 11 个层级 → 现行 12 个层级，补入 `ultimate`；其他 schema 字段不变 | FR1.1，对齐已存在的觉醒命中等级 |
| 同上 | `FR1.1 six fresh J inputs reach a true J6 hit that freezes nine frames` | 改写 | 从会被现行赫尔招式图真实打断的旧路线 → 静止骨兵上的六次新鲜 J 真命中；仍要求 `ground_1…6` 与 J6 九帧停顿 | FR1.1，隔离普通 J6 自身停顿，不把首领破势混入 |
| 同上 | `FR1.1 one V cast…` | 改写 | 已失去输入入口的 V / `ember_lance` → 夹具真实装备的 P / `reed_wave`；两目标首次 4 帧、跨目标重复 2 帧期望不变 | FR4.2 + FR1.1 |
| 同上 | `FR1.1 a real close rear parry…` | 改写 | 招架 `KeyL` → `ShiftLeft`；真实接触、无伤、反击与位移期望不变 | FR4.2 |
| `tests/v3/m1-hit-feel.test.ts` | `FR1.1: J6 actually knocks…` | 改写 | 长按 J（会进入蓄力）→ 每次真实命中后新鲜点击 J；70 px、倒地、9 帧与慢放起点期望不变 | FR1.1 |
| 同上 | `FR1.1: J during hitstop survives…` | 改写 | 重击旧槽 `KeyI` → `MouseHeavy`；缓冲时机期望不变 | FR4.2 |
| `tests/v2/journey-input.test.ts` | 两职业四房、完整十二本、死亡重开及两组三种子旅程驱动 | 驱动修正 | 当前一波全灭就尝试开门 → `wave < total` 时继续用普通输入等待援军；任务、经济、首通、死亡、战斗和最终结算断言均未改 | 本轮 0.72 s 清波换气；与远端 67f4925 整合时发现并修复 |
| `tests/v3/m3-enemies.test.ts` | `clearRoom` 波次驱动 | 改写 | 清波后等待上限 24 帧 → 90 帧；奖励、击杀登记、救援与进度断言均未改 | 本轮 0.72 s 清波换气与命中停顿共用时钟 |
| `tests/v3/m3-first-encounter-browser.py` | 正式首房两波 Chrome 验收 | 改写增强 | 新增必须实际遇到预告、保存截图，并断言“援军将入 / 下一波 2 / 2 波”；6 敌、70 XP、70 烬魂和掉落期望不变 | 本轮波次可读性；不削弱奖励保护 |

新增而非改写的 `tests/v3/experience-flow.test.ts` 共 4 项，未改动任何存档键、存档迁移、经济或资源清单期望。

整合远端 `67f4925` 时，`m0-hit-feel-config.test.ts` 与 `m1-hit-feel.test.ts` 最终采用远端已更新的完整版本，保留其真实赫尔路线、存档迁移和 `ember_lance` 验证；上表记录的是本地纵切过程中的原始改动，不把临时骨兵 / `reed_wave` 替换夹具覆盖到最终远端测试。

### 4. 假设

- `0.72 s` 与 `0.42 s` 都使用现有模拟时钟；命中停顿时一起暂停，不另开一套墙钟计时。
- 预告只显示下一组非临时援军的真实 `x/y` 脚底位置；敌人尚未生成时不存在隐形碰撞体或 AI。
- 数字合并是纯表现层：只查最多 18 个现有标签，以 `targetId + moveId + age <= .20 s` 为条件；交替命中多个目标不依赖年龄排序。原始 combat events、连击、伤害和奖励不变。
- 破势与精准命中仍可把已合并标签升级为对应样式；终结技 `ultimate_final` 不与普通 `oath_wake` 段合并。
- 音乐经独立 `musicBus` 进入主总线；破势、招架、终结和觉醒只闪避音乐。主输出限制器为可支持的 WebAudio 节点，不支持时保留原直连回退。
- 没有新增运行时依赖、游戏素材或存档字段；`ashen_oath_v2` 与默认 `http://localhost:8080/` 未改。

### 5. 已知问题与未完成项

- **完整套件仍不是全绿。** 最终 744 个失败均能在基线失败名称集合中找到，本轮没有新增失败名称；但没有逐项重写或证明所有旧坐标、旧内容断言，因此不宣称全量战斗、存档、任务和经济验收通过。
- 一次与其他 Chrome 任务并行启动时，首房脚本遇到 fatal 遮罩且当时未读取其文本；同一 `DFu4KlMd` 随后单独重跑通过，另一路完整演武 probe 也无错误。该并行启动异常记为未复现问题，不声称已从代码层根除。
- 逐帧图只覆盖本轮同输入的 J1/J2；没有把多目标练习路线伪装成完整六段实机验收。六次 J 的完整连段与 J6 九帧停顿由 v3 行为测试覆盖，觉醒、四技能和正式两波另有真实 Chrome 证据。
- 本轮是参考体验纵切，不声称已经重做全部地下城、全部怪物或双职业所有招式。

### 6. 改前改后拼图清单（路径 + 对应招式 + 构建哈希）

| 路径 | 招式 / 场景 | 构建 |
|---|---|---|
| [ground_1-Bv220kWB-to-DFu4KlMd.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/ground_1-Bv220kWB-to-DFu4KlMd.webp) | J1 真接触后连续 5 个外部采样帧，上旧下新 | `Bv220kWB → DFu4KlMd` |
| [ground_2-Bv220kWB-to-DFu4KlMd.webp](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/ground_2-Bv220kWB-to-DFu4KlMd.webp) | J2 真接触后连续 5 个外部采样帧，上旧下新 | `Bv220kWB → DFu4KlMd` |
| [awakening-Bv220kWB-to-DFu4KlMd.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/awakening-Bv220kWB-to-DFu4KlMd.jpg) | 剑士觉醒 `oath_wake` 四段数字：每目标 31×4 → 124 | `Bv220kWB → DFu4KlMd` |
| [wave-cadence-Bv220kWB-to-DFu4KlMd.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave-cadence-Bv220kWB-to-DFu4KlMd.jpg) | 第一章首房：立即出第二波 → 下一波信息、脚下符文预告 | `Bv220kWB → DFu4KlMd` |
| [hotbar-Bv220kWB-to-DFu4KlMd.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/hotbar-Bv220kWB-to-DFu4KlMd.jpg) | U/I/O/P/空格：技能名 → 技能名与用途双层标签 | `Bv220kWB → DFu4KlMd` |

另附改后单帧：[援军预告](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave-preview-DFu4KlMd.jpg)、[第二波显形](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/wave2-DFu4KlMd.jpg)、[首房清场](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/M7/path-clear-DFu4KlMd.jpg)。所有报告图片均为 JPEG/WebP 且小于 2 MB；未提交录像或浏览器缓存。
