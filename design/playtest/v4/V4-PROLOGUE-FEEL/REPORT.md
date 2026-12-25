# V4-PROLOGUE-FEEL 里程碑报告

> 归档说明　发布前按要求清理了本轮录屏、截图、逐帧图与原始日志。下文保留验收时的记录，附件名称仅用于追溯。

- **日期**：2026-12-18
- **基线提交**：`0334a4c`（含前置 `V4-PERF-FUN` 与 `V4-DNF-OVERHAUL` 未提交改动；`pelican-bicycle.html`、`pelican-ride.html` 与 `src/data/world-content.json` 保持未改动）
- **最终产物**：`build/app/game-DBxp_n_U.js`（1,436.71 kB，gzip 478.92 kB）、`build/app/game-Q1vRfkmj.css`（156.13 kB，gzip 35.83 kB），构建耗时 `201ms`
- **新增运行时依赖**：无（0）
- **旧测试修改登记**：0（未改动任何既有测试断言或期望；新增 `tests/v4/prologue-and-recast.test.ts` 共 5 项用例）

---

## 1. 核心目标与改动清单

针对玩家反馈的三项核心体验缺口——缺少类似经典横版开局的「营救被劫少女」演出、技能脱手/缺乏连招层次、打击感偏轻——完成以下改动（全部为 100% 原创 IP，不含任何外部版权角色/名称/素材）：

### 1.1 原创少女 NPC「小禾」立绘与资源登记
- **新素材**：`assets/world/xiaohe-girl.webp`（`npc:xiaohe`，`226×600` RGBA WebP，`42,416` 字节，SHA-256 `baebd160dc3773e0d5f9ccbae8a7eb51d419b5ad098245b000e6f57f324f6826`），100% 原创守火庭巡夜灯童「小禾」（栗棕侧编发、赤陶连帽短斗篷、米白麻布衣、右腕白布带与黄铜窗灯），替换原先借用的 `npc:wanderer` 占位形象。
- **登记与许可**：
  - `tools/check-assets.mjs`：参照 `npc:ivra`（第 93 行）新增 `scalar('npc:xiaohe','world/xiaohe-girl.webp')`，并运行 `node tools/check-assets.mjs --write` 写入 `assets/manifest-v2.json`（总计 `417` 个实际资源，`167` 张图集，`1412` 个载入帧）。
  - `LICENSES/xiaohe-girl.md` 与 `design/ART_AND_AUDIO.md`：登记生成来源、原创性说明与许可。
- **按需加载**：`src/game/scenes/Scenes.ts` 仅在 `sanctuary`、`d_prologue_ambush`、护送对象为小禾的房间及首次进入 `d_rootcourt_path` 时载入 `npc:xiaohe` 并纳入 `scopeNpcs`（不会在赫尔首领房或地窟中常驻显存）。

### 1.2 可玩序章营救「序章 · 林径劫灯」与现场剧情演出
- `src/data/prologue.ts`（新建，零改动 `world-content.json`，保持 `m3-baseline.json` 校验哈希不变）：
  - 定义单房 `ashwood` 伏击本 `prologue_ambush`（`d_prologue_ambush`），4 名命名劫灯敌人（`抢灯灰骨`、`护笼荆犬`、`馋油小骨`、`独眼劫灯骨`），铁笼 `prologue_xiaohe_cage` 位于 `(928, 452)`，附 3 幕救出视觉小说对话 `PROLOGUE_RESCUE_DIALOGUE` 与护符 ID `["prologue","xiaohe-lamp-charm"]`。
- `src/save/migrate.ts`：`readRun` / `readResult` 支持 `PROLOGUE_DUNGEON_ID` 存档恢复，兼容既有 `ashen_oath_v2` 存档。
- `src/domain/Campaign.ts`：
  - 新增 `grantStarterBodyArts(state, isPrologue)`：解锁 `adv_1` + `adv_2`；地窟七职保留 `U`/`I` 基础技并装配 `O = adv_2`、`P = adv_1`、`G = ult`；`swordsman` 将 `P` 装配为近身体术 `焚影拔刀斩`（`swordsman_adv_1`），序章额外解锁并装配 `G = oath_wake`；`mage` 装配 `U = mage_adv_1`、`O = mage_adv_2`，序章装配 `G = falling_sun`。（保留 `Campaign.newGame` 与 `professionBar` 默认配置不变。）
  - 新增 `Campaign.newPrologueGame` 并在 `Campaign.newVaultGame` 调用 `grantStarterBodyArts(state, false)`；序章敌人血量/韧性调优（小怪 `0.62×` HP，头目 `独眼劫灯骨` `0.95×` HP / `1.24×` 体型，韧性 `0.55×`）。
  - 新增幂等 `completePrologueRescue(rewarded = true)`：设置 `flags.prologueRescued = true`，奖励 `120 XP`、`200 烬魂`、`2 伤药`、`12 铁`、`4 烬尘` 并自动装配稀有 `hearth` 护符；通过 `this.missionStatus('q1') === 'available'` 自动接取并追踪 `q1`（第七盏窗灯）；传送至 `sanctuary` `(420, 452)`。
- `src/game/Runtime.ts`：新增 `prologueStep`、`startPrologue`、`openPrologueDialogue`（`pause.add('prologue')`）、`advancePrologueDialogue`、`finishPrologue`（`pause.remove('prologue')`），并在 `navigate()` 中统一清理残留 `prologue` 暂停标记。
- `src/game/scenes/Scenes.ts`：
  - 序章铁笼受击晃动、小禾与劫匪实时漫画气泡（`setBubble` 内置镜头视口左右防裁切）、按击杀进度切换呼喊与求饶台词；清完 4 敌后铁笼泛起金色脉冲 `vfx:soft-ring` 与 `J 劈开囚笼 / E 救出小禾` 提示，支持挥斩劈开（`195px`）、按 `E` 或贴近（`< 58px`）触发 `burstCageBreak`、`cage-break` 音效、小禾跳到主角身旁并回满血，`420ms` 后展开 3 幕对话。
  - `d_rootcourt_hollow`（藏灯树洞）复用 `npc:xiaohe`、铁笼晃动/求救气泡与解救破笼特效；`d_rootcourt_path`（首次未救且未通关）追加 `3.2s` 拖走演出；`sanctuary` 在 `home || flags.prologueRescued` 时于璃灯旁展示小禾。
- `src/ui/Title.tsx` / `src/ui/HUD.tsx` / `src/ui/dnf-feel.css`：
  - 标题页顶部新增主 CTA `#startPrologue`（`救下小禾 · 序章开局`），创角弹窗提供 `#beginPrologue` 与 `#beginJourney` 并列入口（保留 `#quickVault` / `#newGame` / `#continueGame` / `#practiceGame` / `#beginJourney` 全部既有选择器与默认行为）。
  - HUD 新增序章 3 幕对话弹层 `PrologueDialogue`（含小禾 `226×600` 裁切半身像、`Space`/`Enter`/`E`/`J`/点击翻页与 `跳过对话`）及右上角 `跳过序章 → 守火庭`。
  - 觉醒切入展示时长由 `0.74s` 微调至 `0.66s`（仍较原版 `0.50s` 更饱满），为 `m5-awakening-browser.py` 的 `790ms` 退场断言留出稳定帧余量。

### 1.3 打击感强化（顿帧震颤、出招后坐、残影、漫画冲击帧、音效）
- `src/game/animation/ActorView.ts`：敌人顿帧期间叠加高频交错震颤（`Math.sin(visualClock * 260)`，强击追加纵向微振）；攻击者 `playerRecoil` 扩展至全部非次生直击近战（含体术与全地窟职业）；`GHOST_MOVES` 扩展至 `ground_4/5/6`、`cinder_slash`、全近战职业技、`_recast` 与体术技（按职业着色，池化最多 6 枚）。
- `src/game/feel/impactPresentation.ts`：`ImpactCamera` 震幅上限 `13 → 17`、余震系数 `0.42 → 0.56`、触发阈值 `5 → 3`；为 `light_mid`（`1.012`）、`launch`（`1.028`）、`heavy`（`1.032`）、`slam`（`1.038`）、`crit`（`+0.014`）增加微缩放推镜（上限严格钳位在 `hitFeel.ultimate.zoom = 1.08`）。
- `src/game/vfx/CombatEffects.ts`：新增 3 帧（`48ms`）漫画 `impactFrame`（暗靛闪帧 + 10 道外沿径向速度线 → 金白闪回，开启 `reducedFlash` 时跳过）；`painted` 体术命中保留 `emit.explode` 粒子爆发；新增 `burstCageBreak(x, y)`。
- `src/game/audio/Soundscape.ts`：新增 `punchStreak` 连击音高递增、中频清脆切击瞬态、增强低频下潜、`action/recast` 剑闪音与 `cage-break` 破笼音（保留防御 `1390/1549` 与清房 `272` 既有声学信号）。

### 1.4 脱手技改造与 2 段免费派生（`二段派生`）
- `src/game/combat/CombatSystem.ts` & `src/shared/types.ts`：
  - 新增 `RECAST_SPECS`（覆盖 11 个核心近战技能：`cinder_slash`、`sky_break`、`ashen_step`、`paladin_rise/charge`、`assassin_rise/flurry`、`guardian_crush/ram`、`priest_quake/shoulder`）。
  - 主体命中后开启免费 0 耗/0 冷却 2 段派生窗（`followUp.free = true`），再按同键执行贴身追击 `_recast`（`cross` / `slam` / `quake-slam` / `return-slash` / `upper-burst`，`+30` 战技分，派发 `action/recast`）；在 `player-death` 与 `dispose()` 中清空 `recast`。
  - 仅在 `!h.secondary && action?.motion.id === h.move` 时开启派生窗，防止 `cinder_slash` 延迟剑气等次生判定重复激活二段。
- `src/game/combat/ProfessionCombat.ts`：`profession-collapse`（`style === 'near-center'`，`paladin_vortex` / `assassin_lotus`）改为角色本体突进至 `center.x - dir * 28` 并附 `0.28s` 霸体（保留远程 `elementalist_well` 原行为）。
- `src/game/combat/Arts.ts`：非星契法师的 `meteor`（`priest_meteor`、`guardian_drop`）改为角色本体抛物线跃起（`z = sin(t*π)*138`）砸入落点。
- `src/game/vfx/impactNumberFont.ts` / `ImpactVfxPool.ts` / `bodyArtInk.ts` / `src/ui/CombatHotbar.tsx`：位图字库追加 `二段营救成功`（`43/56` 格）；`_recast` 绯金双月斩与 `二段!` 呼喊；`body-flurry` 刀光加宽 `~1.45×`、`hold-release` 满蓄（`≥ 0.85`）脉冲金环；技能栏派生窗显示 `state="confirm"` 金边与 `二段` 徽标（无冷却暗化）及 `二段派生` 横条。

---

## 2. QA 过程发现并修复的缺陷

1. **序章囚笼解锁死锁**：`PROLOGUE_DUNGEON` 将铁笼列为房间物件，`campaign.roomClear()` 在检查铁笼前恒为 `false`，导致清完 4 敌后无法劈开/按 `E` 开启。已改为 `enemies.every(e => e.dead)`。
2. **二段派生重复触发**：首轮 6 帧拼图发现 `cinder_slash_recast` 施放后，`cinder_slash` 的延迟 `slash-wake` 次生命中会再次点亮 `二段` 窗。已在 `CombatSystem.ts:1996` 增加 `!h.secondary && action?.motion.id === h.move` 校验，并在 `tests/v4/prologue-and-recast.test.ts` 补齐防重触发回归断言。
3. **标题页按钮排版与对比度**：首轮截图显示 `#startPrologue` 受默认横向 flex 影响发生换行，`#quickVault` 沿用金色底深棕副标题（`#493014`）在深蓝底上难以辨认。已在 `src/ui/dnf-feel.css` 用高优先级选择器修正纵向排版、琥珀金渐变与浅色副标题。
4. **序章画面杂项与气泡间距**：序章跳过 `roomBreakables` 以免在囚笼标签下方刷出杂物宝箱；屏蔽无关的 `ashwood` 区域随机家书提示；`setBubble` 增加镜头视口左右钳位；囚笼气泡由 `cy - 164` 抬高至 `cy - 178` 并统一提示为 `J 劈开囚笼 / E 救出小禾`。
5. **任务激活判断与清单生成**：`q1` 初始在存档中为 `undefined`（由 `missionStatus` 动态计算为 `'available'`），改为 `this.missionStatus('q1') === 'available'`；发现 `check-assets.mjs --write` 会从脚本内 `inventory()` 全量重写 `manifest-v2.json`，已将 `npc:xiaohe` 正式写入 `tools/check-assets.mjs`（第 94 行）并重新生成校验（`417` 项）。
6. **觉醒过场时间余量**：`0.74s` 距 `m5-awakening-browser.py` 的 `790ms` 断言仅余 `50ms`，调整为 `0.66s` 后双职业稳定通过。

---

## 3. 自动化与浏览器验证结果

| 检查项 | 结果 | 详情 |
| --- | --- | --- |
| `npm run typecheck` | PASS | 0 错误 |
| `npm test -- --reporter=dot tests/v4 tests/v3` | PASS | `77/77` 文件，`604/604` 用例（`2.27s`，含 manifest 更新后复跑） |
| `node tools/check-assets.mjs --write && npm run assets:check` | PASS | `417` 个实际资源，`167` 张图集，`1412` 个载入帧（含 `npc:xiaohe`） |
| `npm run build` | PASS | `201ms`，`game-DBxp_n_U.js`、`game-Q1vRfkmj.css` |
| 禁用标记扫描（`TODO`/`FIXME`/`console.log`/`it.skip`/`only`/`todo`） | PASS | 新增与修改行 0 命中 |
| `tests/v4/fullscreen-browser.py` | PASS | `1280×720` / `1440×900` / `844×390` / `390×844` 全通过 |
| `tests/v3/m5-awakening-browser.py` | PASS | `swordsman` (`oath_wake`) & `mage` (`falling_sun`)，`errors: []` |
| `tests/v4/m1-encounters-browser.py --scene herl elite` | PASS | `herl` 2 阶段处决 & `elite` 双词缀验证通过 |
| `tests/v4/journey-entry-browser.py`（`swordsman`, `guardian`, `touch`） | 部分通过 | `swordsman`、`guardian` 通过（`errors: []`）；`touch` 失败为既有的竖屏 `390×844` 非全屏下固定 `全屏` 按钮遮挡 `.native-dialogue .modal-heading` 关闭按钮（`expedition-polish.css:193` 仅在 `:fullscreen` 下加右内边距），本轮未顺手修改 |
| `ashen_prologue_qa.py`（端到端序章 + 地窟 + 藏灯树洞） | PASS | `01`–`08` + `01b` + `03b` 全通过，`ERRORS: []`、`BAD_HTTP: []`、`overlaps: []`、`rearmed_after_cast: false` |

> **说明**：`tests/v2/` 存在约 731 项既有历史失败用例，本次未重跑。

---

## 4. 实时性能基准对比（Apple M4，`1280×720`）

对比基线：`V4-DNF-OVERHAUL`（`game-BPX2WlLf.js`）→ 本次（`game-DBxp_n_U.js`）：

| 后端 | 场景 | FPS（前 → 后） | 帧时 p50 / p95 / p99 / max (ms) | `>20ms` 帧 | 显存 VRAM（前 → 后） | 加载 / Draw Calls / CPU idle |
| --- | --- | --- | --- | --- | --- | --- |
| Metal | `town_walk` | `60.0 → 60.0` | `16.7 / 16.7 / 16.8 / 16.8` | `0` | `51.5 → 52.0 MB`（`+0.5 MB`） | `516ms` / `19.5` |
| Metal | `herl_combat_fx` | `60.0 → 60.0` | `16.7 / 16.8 / 16.8 / 16.8` | `0` | `306.3 → 306.3 MB` | `767ms` / `14.6` / `88.1%` |
| Metal | `vault_combat_fx` | `60.0 → 60.0` | `16.7 / 16.7 / 16.8 / 16.8` | `0` | `94.0 → 94.0 MB` | `17.1` / `85.5%` |
| SwiftShader | `town_walk` | `57.6 → 60.0` | `16.7 / 16.7 / 16.7 / 16.8` | `0` | `51.4 → 52.0 MB` | `1505ms` / `19.0` |
| SwiftShader | `vault_combat_fx` | `45.4 → 49.1` | `16.7 / 33.4 / 50.0 / 183.3` | `28` | `94.0 → 94.0 MB` | `16.7` / `91.5%` |
| SwiftShader | `herl_combat_fx` | `36.7 → 38.5` | `16.7 / 66.6 / 233.3 / 333.3` | `13` | `306.3 → 306.3 MB` | `932ms` / `15.8` / `92.8%` |

全场景运行时 `linkProgSum = 0`、`genMipSum = 0`、`bufDataAvg = 0`；城镇 `+0.5 MB` 与 `npc:xiaohe`（`226×600×4 ≈ 0.52 MB`）完全吻合，战斗场景显存与帧率无回退。

---

## 5. 视觉验收截图（均已逐张目视复查）

- 01-title-prologue-cta.jpg — 标题页 `#startPrologue` 琥珀金纵向主按钮与 `#quickVault` 浅色副标题，5 按钮与页脚完整落于 `720px` 内。
- 01b-creation-modal.jpg — 创角面板 `#beginPrologue` 与 `#beginJourney` 并列对齐。
- 02-prologue-ambush-start.jpg — 序章开场：小禾在铁笼内呼救、4 名命名劫灯敌与头目嘲讽气泡（气泡完整不裁切、与名牌留白清晰）、无杂物宝箱与无关提示。
- 03-prologue-recast-hitfeel.jpg — `余烬斩` 命中瞬帧：漫画径向速度线、白闪、`破隙`、`53! 48!`、`U` 槽 `二段` 徽标与 `二段派生 · 余烬·回身十字` 横条。
- 03b-hitfeel-strip.jpg — 6 帧二段派生连拍拼图：绯金双月斩、残影、顿帧白闪、`柔化`/`袭背`/`二段` 呼喊，施放后 `U` 正常进入冷却（`2.6s → 1.8s`）未重复激活。
- 04-prologue-cage-ready.jpg — 清怪后铁笼金色脉冲环、`J 劈开囚笼 / E 救出小禾`、`快劈开笼子救我出去！` 与 `S 7连击`。
- 05-prologue-rescue-dialogue.jpg — 劈开囚笼后金色碎片爆发、小禾跳至主角身旁，弹出 3 幕救出对话与 `226×600` 原创半身像。
- 06-town-xiaohe-rescued.jpg — 领奖回守火庭：小禾立于伊芙拉与璃灯之间（融入画风、无绿边），`Lv.3`、`338 烬魂`、`R 药 ×2`、`P 焚影拔刀斩`、`G 觉醒·五誓俱明`、奖励提示条。
- 07-vault-guardian-bodyarts.jpg — 独立地窟 `铁壁守卫` 开局即装 `O 擒敌砸盾`、`P 铁山崩撞`，零 HUD 重叠。
- 08-rootcourt-hollow-cage.jpg — 旧存档 `first-rootcourt-hollow-entry.raw.json` 兼容读档：`藏灯树洞` 铁笼内正确渲染小禾新立绘与求救气泡。
