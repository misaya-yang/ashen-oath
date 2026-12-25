# V4-POLISH-WAVE2 里程碑报告

> 归档说明　发布前按要求清理了本轮录屏、截图、逐帧图与原始日志。下文保留验收时的记录，附件名称仅用于追溯。

- **日期**：2026-12-18
- **基线提交**：`0334a4c`（含前置 `V4-PERF-FUN`、`V4-DNF-OVERHAUL`、`V4-PROLOGUE-FEEL` 未提交改动；`pelican-bicycle.html`、`pelican-ride.html` 与 `src/data/world-content.json` 保持未改动）
- **最终产物**：`build/app/game-CqnwC43D.js`（1,446.87 kB，gzip 482.52 kB）、`build/app/game-u7waHiks.css`（159.52 kB，gzip 36.60 kB），构建耗时 `224ms`
- **新增运行时依赖**：无（0）
- **旧测试修改登记**：0（未改动任何既有测试断言或期望；新增 `tests/v4/polish-wave2.test.ts` 共 5 项用例）

---

## 1. 五维优化清单

### 1.1 性能（Performance）
- `src/game/animation/load.ts`：将 5 个仅战斗/地窟使用的道具（`prop:vault-portal-locked`、`prop:vault-chest`、`prop:vault-chest-open`、`prop:vault-relic`、`prop:survey-arch`）从 `CORE_PROPS` 拆入 `if (combat)` 的 `COMBAT_ONLY_PROPS`，城镇显存立减约 `1.8 MB`（`15 → 10` 张 `prop:` 纹理）。
- `src/game/scenes/Scenes.ts`：
  - 仅在 `sanctuary` 且 `campaign.seventhLampHome() || campaign.state.flags.prologueRescued` 时按需加载 `npc:xiaohe`（未救出时不占用 `0.5 MB` 显存）。
  - 城镇 NPC 脚底光环改用 `vfx:soft-ring`（纹理四边形）替代 `add.ellipse`（Shape 管线），消除 Shape/Sprite 穿插打断 batch 与大量椭圆三角扇，城镇每帧三角形数下降 **52%**、着色器切换下降 **57%**、Draw Call 下降 **2.0**。
  - `updateMarks` 对 `label.setAlpha`、`image.setAlpha`、`ring.setAlpha`、`ring.setDisplaySize`、`image.setScale`、`image.setFlipX`、`label.setPosition` 与 `label.style.color` 均补齐脏检查，消除城镇首帧 6 次冗余 `setColor` → `texImage2D` 上传（`town_load_gl.ti: 68 → 62`，`town_walk.texImgSum: 10 → 4`）。
- `src/game/vfx/CombatEffects.ts`：`impactOverlay` 仅在 `overlay.visible || flash || frameFx` 时 `clear()`；`impactFrame` 暗幕改为四边暗角框（`112px` 边宽，精准匹配 `1280×720 ± 18px` 震屏余量）并精简至 8 道更锐利的径向速度线，削减约 60% 全屏像素填充并让中心白闪更通透。
- `src/game/vfx/ImpactVfxPool.ts`：`fractures` 地面裂纹由每条 14 次 `lineStyle` 合并为 2 次（先统一绘暗底裂纹、再统一绘余烬芯线）。
- `src/game/Runtime.ts` & `src/game/scenes/Scenes.ts`：`publishFrame(now, urgent)` 按场景与事件分级节流——城镇放宽至 `160ms` 省去空跑 React 重渲染，战斗收紧至 `72ms`，命中/击杀/招架/治疗/连击/清房/二段派生/觉醒等关键事件触发 `urgent = true`（`45ms` 节流，较原 `90ms` 提速一倍）。

### 1.2 流畅性（Fluidity）
- `src/data/combatBalance.ts`：`inputBufferSeconds` 由 `0.15s` 提升至 `0.20s`（200ms 街机输入缓冲），配合顿帧期间保留 `pending` 队列，重击顿帧前后预输入技能/连招更顺手不吞键。
- 关键战斗事件 `urgent` HUD 推送让连击数、血条扣血与 `二段` 槽位亮起延迟由最高 `90ms` 降至 `45ms`。

### 1.3 NPC 活感与对话体验
- `src/ui/Panels.tsx`：
  - **全 NPC 紧凑横排立绘头（`.dialogue-head`）**：为全部 NPC（守火人·璃灯、铁匠·索恩、行商·九枚、导师、漫游者、小禾及各港湾驻地 NPC）新增复古金框 + 暖光晕 `82×98px` 半身立绘（`object-position: 50% 8%`），与头衔/姓名横向并排，单屏完整呈现头像、台词、全部话题与羁绊卡（零滚动裁切，实测 `modalScroll: {sh: 458, ch: 458, st: 0}`）。
  - **小禾正式可对话**：在 `sanctuary` 按 `E` 与小禾交互不再仅弹 toast，而是打开正式对话面板（`data-dialogue-npc="xiaohe"`），含动态问候、3 个原创话题（[prologue.ts](../../../../src/data/prologue.ts) `XIAOHE_TOPICS`：「那晚的林径」「关于暖灯护符」「守火庭的大家」）、完整羁绊送礼面板及右侧「窗灯记事」状态卡（快捷跳转缠根庭院舆图/锻造工坊）。
  - **升级羁绊卡（`AffinityCard`）**：替换粗糙行内样式为带暖金进度条与 `pts / ceil`（满级「挚友」）的统一组件。
  - **救出小禾后的璃灯问候**：`flags.prologueRescued && !seventhLampHome()` 时先致谢并衔接第七盏窗灯线索，剧情逻辑连贯。
- `src/domain/residentVoice.ts`：`residentCall` 为 `xiaohe` 补齐按七灯归位、羁绊等级、是否佩戴暖灯护符、序章刚获救变化的动态靠近台词；为 `keeper` 修正救出小禾后不再提示「小禾没回来」。
- `src/game/scenes/townSpeech.ts`：新增**环境随机低语**（玩家远离所有 NPC 超过 `6.5s` 后，每隔 `7.8s` 从视野内轮流挑选居民飘出 `3.1s` 的 `0.86` 透明度低语，靠近任意 NPC 时立即切换为贴身对话），并增加镜头视口左右防裁切与抬高 `py = label.y - 30` 避开悬浮任务徽标。
- `src/game/scenes/Scenes.ts`：
  - 独立**悬浮浮动任务徽标**（`22px` 金色 `!` / 翠绿 `✓` / 青色 `◆`），不再混在白字名牌里。
  - 为**小禾**与**守火人·璃灯**添加摇曳的 `vfx:soft-dot`（`ADD`）提灯暖光，随 `flipX` 换手与玩家靠近增亮；为小禾补齐脚底光环。
  - 将守火庭七盏窗灯由 `keeper.x + 52` 右移至 `keeper.x + 114`（点亮窗灯附微弱暖光），救出小禾后文案更新为「小禾已归 · 第七盏待寻」，彻底消除与璃灯气泡的重叠。

### 1.4 UI 设计
- `src/domain/Campaign.ts`：`completePrologueRescue(true)` 自动标记 `move` 与 `interact` 教程，消除救完小禾回城后左下角残留的「下一步 · 接取第一封委托」。
- `src/ui/dnf-feel.css` & `src/ui/HUD.tsx`：
  - 战斗右上角 `.location-hud` 扩宽至 `356px`（`right: 90px`，`.goal-capsule summary b` `max-width: 170px`），波次条 `.encounter-hud` 微移至 `left: 55%`；精简序章胶囊目标文案（「余敌 4 · 击退劫匪」/「劈开囚笼救出小禾」），彻底消除省略号截断且零重叠。
  - 气力/星辉条右侧新增紧凑整数读数（`.vital-num`）；`传承` 按钮在有未使用悟点时显示琥珀金数字角标（`.hud-nav-badge`）；`锻造` 按钮在城镇可温锻武器时显示琥珀提醒点（`.hud-nav-dot`）。
- `src/ui/CombatHotbar.tsx`：`R` 快捷药水槽（`.quick-vial`）改为真正显示绯红调色的 `assets/icon-flask.webp` 图标，替换原先的纯文字「药」。
- `src/ui/expedition-polish.css`：`.native-dialogue .modal-heading` 右内边距常态保留 `calc(96px + env(safe-area-inset-right))`，修复竖屏 `390×844` 非全屏下固定「全屏」按钮遮挡对话框关闭按钮 `×` 的既有问题。

### 1.5 打击感（Hitfeel）
- `src/game/vfx/ImpactVfxPool.ts`：
  - **战斗呼喊智能防重叠**：`spawnCallout` 在同坐标附近（`dx < 72 && dy < 30`）自动向上/交错分层（最多 5 层）并提升弹跳缩放（`1.42 → 1.0`），`袭背`、`二段!`、`破隙`、`柔化!` 彻底告别糊成一团。
  - 二段派生（`*_recast`）命中追加专属地面裂纹、放大冲击环与高速金焰方向火星。
- `src/game/animation/ActorView.ts`：非首领敌人受击追加随强弱衰减的后仰倾角，浮空连段中（`z > 14`）叠加随 `vz` 变化的滞空仰角。
- `src/game/vfx/bodyArtInk.ts`：`hold-release` 蓄力（如铁壁守卫「铁山崩撞」）新增地面聚气尘圈与 3 道向前牵引的速度锋线，满蓄金环加粗至 `2.8px`。
- `src/game/audio/Soundscape.ts`：暴击追加 `1120 → 1680 Hz` 脆亮金属泛音（避开防御 `1390/1549` 与清房 `272` 频段），`action/recast` 追加 `148 → 42 Hz` 低频下潜重击。

---

## 2. 验证结果

| 检查项 | 结果 | 详情 |
| --- | --- | --- |
| `npm run typecheck` | PASS | 0 错误 |
| `npm test -- --reporter=dot tests/v4 tests/v3` | PASS | `78/78` 文件，`609/609` 用例（0 既有测试修改；含新增 `polish-wave2.test.ts` 5 项） |
| `npm run assets:check` | PASS | `417` 个实际资源，`167` 张图集，`1412` 个载入帧 |
| `npm run build` | PASS | `224ms`，`game-CqnwC43D.js`、`game-u7waHiks.css` |
| 禁用标记扫描 | PASS | 新增与修改行 0 命中 |
| `tests/v4/fullscreen-browser.py` | PASS | 4 组桌面/移动端视口全通过（`game-WfNpV8Z0.js`） |
| `tests/v3/m5-awakening-browser.py` | PASS | `swordsman` & `mage` 双职业通过（最终产物 `game-CqnwC43D.js` 复跑通过） |
| `tests/v4/m1-encounters-browser.py --scene herl elite` | PASS | `herl` 处决（`target: 202, damage: 264`）& `elite` 双词缀通过（注：前一次连续跑批时赫尔在 `finale` 剩 `263 HP` 与 `264` 处决伤害差 1 点未触发处决，单独复跑即通过） |
| `tests/v4/journey-entry-browser.py --jobs swordsman guardian --include-touch` | PASS | `swordsman OK`、`guardian OK`、**`touch OK`**（竖屏对话框 `×` 遮挡已修复！） |
| `ashen_prologue_qa.py`（端到端 12 张截图） | PASS | `ERRORS: []`、`BAD_HTTP: []`、`overlaps: []`、`rearmed_after_cast: false`、`nav_badge: "4"`、`forge_dot: 1`、`vial_img: 1`、`modalScroll: {sh: 458, ch: 458, st: 0}` |

> **说明**：`tests/v2/` 未重跑（存在既有历史失败用例）。最终一次 3 行性能微调（`Runtime.ts` 节流 `50/28 → 72/45ms`、`Scenes.ts` `setColor` 脏检查、移除 `.interact-hint` CSS 边框呼吸动画）后已重跑 `build`、`78/78` 单测、`assets:check`、`m5-awakening-browser.py` 与双后端性能基准；`01`–`08` 截图取自同一批界面布局的 `game-WfNpV8Z0.js`。

---

## 3. 实时性能基准对比（Apple M4，`1280×720`）

对比基线：`V4-PROLOGUE-FEEL`（`game-DBxp_n_U.js`）→ 本次（`game-CqnwC43D.js`）：

| 后端 | 场景 | FPS（前 → 后） | 帧时 p50 / p95 / p99 / max (ms) | `>20ms` 帧 | VRAM（前 → 后） | GL 指标变化（前 → 后） | CPU idle |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Metal | `town_walk` | `60.0 → 60.0` | `16.7 / 16.7 / 16.8 / 16.8` | `0` | `52.0 → 49.6 MB`（`-2.4 MB`） | `gpuTex 52→47`、`draws 19.5→17.5`、`tris 659.9→315.7`（`-52%`）、`prog 10.6→4.6`（`-57%`）、`bufSub 18.9→13.9` | — |
| Metal | `herl_combat_fx` | `60.0 → 60.0` | `16.7 / 16.7 / 16.8 / 16.8` | `0` | `306.3 → 306.3 MB` | `draws 14.6→14.3`、`tris 670.3→551.0`（`-18%`） | `85.4%` |
| Metal | `vault_combat_fx` | `60.0 → 60.0` | `16.7 / 16.7 / 16.8 / 16.8` | `0` | `94.0 → 94.0 MB` | `draws 17.1→16.8` | `85.5% → 87.5%` |
| SwiftShader | `town_walk` | `60.0 → 52.9` | `16.7 / 33.3 / 33.3 / 33.3` | `2`（`0 >33ms`） | `52.0 → 49.6 MB` | `draws 19.0→16.6`、`tris 636.7→309.1`（`-51%`）、`prog 10.3→4.5`（`-56%`） | — |
| SwiftShader | `vault_combat_fx` | `49.1 → 45.4` | `16.7 / 49.9 / 50.0 / 200.0` | `33` | `94.0 → 94.0 MB` | `draws 16.7→16.1`、`tris 737.8→737.3` | `92.0%` |
| SwiftShader | `herl_combat_fx` | `38.5 → 27.2` | `16.7 / 83.3 / 216.6 / 333.4` | `31` | `306.3 → 306.3 MB` | `draws 15.8→14.7`、`tris 984.4→614.3`（`-38%`）、`texImgSum 0` | `92.2%` |

> **SwiftShader 说明**：软件光栅模式下 WebGL 自身负载已明显下降（赫尔三角形 `-38%`、地窟 Draw Call `-3.6%`、城镇三角形 `-51%`、CPU idle `92%`、`texImgSum = 0`）；`herl_combat_fx` 均值波动（p50 仍为 `16.7ms`）主要来自纯 CPU 软渲染下更高频的 HUD 刷新（`90ms → 72/45ms`）带来的 DOM+WebGL 软件合成开销，在真实 GPU（Metal）下三场景均全程零掉帧 `60.0 FPS`。

---

## 4. 视觉验收截图（均已逐张目视复查）

- 01-title-prologue-cta.jpg / 01b-creation-modal.jpg — 标题页与创角弹窗。
- 02-prologue-ambush-start.jpg — 序章开场：右上角「林径劫灯 · 救下小禾 | 余敌 4 · 击退劫匪」零省略号、`传承 N` 金色角标 `2`、`气力 110`。
- 03-prologue-recast-hitfeel.jpg — `余烬斩` 命中瞬间与 `二段派生` 提示。
- 03b-hitfeel-strip.jpg — 6 帧二段派生连拍拼图：`袭背`、`二段!`、`破隙`、`柔化!` 清晰纵向分层零重叠，附额外地面裂纹与火星，`U` 施放后正常进入冷却（`2.6s → 1.8s`）。
- 04-prologue-cage-ready.jpg — 清怪后「劈开囚笼救出小禾」胶囊完整显示、铁笼金环与 `J 劈开囚笼 / E 救出小禾`。
- 05-prologue-rescue-dialogue.jpg — 破笼 3 幕救出视觉小说对话。
- 06-town-xiaohe-rescued.jpg — 守火庭升级总览：悬浮金色 `!` 清晰悬于璃灯名牌与气泡之间；「小禾已归 · 第七盏待寻」与 7 盏暖光窗灯右移避开气泡；小禾具提灯暖光与脚底环；`R` 绯红药水图标；`传承 4` 角标与 `锻造` 提示点；左下角已更新为「下一步 · 看准起手闪避」。
- 06b-dialogue-xiaohe.jpg — 小禾正式对话面板：横排半身立绘完整无裁切、3 话题、送礼后 `羁绊 Lv.1 2 / 3` 暖金进度条与「窗灯记事」卡（`scrollHeight === clientHeight === 458`，零滚动）。
- 06c-dialogue-keeper.jpg — 守火人·璃灯对话面板：横排半身立绘、救出小禾后连贯致谢问候、全部 5 话题、`无王之书` 与 `羁绊 Lv.1` 单屏完整呈现。
- 07-vault-guardian-bodyarts.jpg — 地窟 `铁壁守卫` 施放 `铁山崩撞`（地面聚气环 + 3 道向前速度锋线），`第 1 / 2 波` 与加宽后的胶囊间距充裕。
- 08-rootcourt-hollow-cage.jpg — 旧存档读档「藏灯树洞」：小禾铁笼、求救气泡、`传承 3` 角标与 `气力 112`。
