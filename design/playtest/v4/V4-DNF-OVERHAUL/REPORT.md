# V4-DNF-OVERHAUL 里程碑报告

> 归档说明　发布前按要求清理了本轮录屏、截图、逐帧图与原始日志。下文保留验收时的记录，附件名称仅用于追溯。

- **日期**：2026-12-18
- **基线提交**：`0334a4c`（含前置 `V4-PERF-FUN` 未提交改动；`pelican-bicycle.html`、`pelican-ride.html` 保持未改动）
- **最终产物**：`build/app/game-BPX2WlLf.js`（1,413.60 kB，gzip 470.87 kB）、`build/app/game-Dn9g3KrY.css`（152.89 kB，gzip 35.19 kB），构建耗时 `211ms`
- **新增运行时依赖**：无（0）
- **旧测试修改登记**：0（未改动任何既有测试断言或期望；新增 `tests/v4/dnf-feel.test.ts` 共 7 项用例）

---

## 1. 核心改动清单

### 1.1 战斗物理与节奏（DNF 街机连段手感）
- `src/game/combat/CombatSystem.ts`
  - **撞墙弹回（Wall Bounce）**：非首领、非锚定且处于硬直或浮空的敌人在场边（`rawX <= 38` 或 `>= width - 38`）以 `|vx| >= 240` 撞击时，向内弹回（`vx = inward * min(280, |vx| * 0.62)`、`vz = max(vz, 290)`、`z = max(z, 12)`、`stagger = max(stagger, 0.48)`），附带 `1.6s` `wallBounced` 冷却、`+25` 战技分并派发 `land`（`kind: 'wall-bounce'`）事件。
  - **非对称浮空滞空与 5 段追击上限**：保留上升重力 `1180`（确保 `ground_4 -> ground_5 -> ground_6` 既有挑空高度与 `ground_6` 命中一致），下落阶段（`vz <= 0`）硬直/浮空敌人重力降至 `880`；浮空上限提升至 `5`（`launchGuard: 0.64 -> 0.52`、`stand: 0.39 -> 0.36`、二次起跳衰减 `0.78 -> 0.82`）；对下落中的浮空目标（`z > 8 && vz <= 0`）追加轻托举 `vz = max(vz, 185)` 维持连段。
  - **柔化衔接（Soft Cancel）**：非普攻技能命中后取消衔接另一非觉醒技能时，给予 `+35` 战技分并在 `action/cancel` 附带 `data: { softCancel: true }`。
  - **脱战跑图加速与资源节奏**：无敌人且无待刷波次（非演武场）移速 `×1.32`；`manaDelay: 0.48 -> 0.22`（保留 `staminaDelay: 0.29` 以维持 `FR2.5` 技能取消精确气力扣减校验）。
- `src/domain/progression.ts`：`staminaRegen: 34 -> 48`、`manaRegen: 6.4 -> 11.5`；`weaponGlow = Math.max(forge.weapon, equippedWeaponRelic.level)`。
- `src/data/combatBalance.ts`：`dodgeCost: 17 -> 11`、`parryCost: 10 -> 6`。
- `src/data/advancedArts.ts`：全部 7 条职业线进阶技与二觉解锁等级由 `6 / 10 / 15 / 22 / 30` 下调至 `1 / 4 / 8 / 14 / 20`，`adv_1` 消耗由 `2` 下调至 `1` 悟点（1 级即可直接学用）。

### 1.2 视觉反馈（金币喷泉、起落尘烟、强化光效、飘字与呼喊）
- `src/game/vfx/impactNumberFont.ts`：位图字库追加 `柔化撞墙击✦肃清`（共 37/56 格，零额外贴图）。
- `src/game/vfx/CombatEffects.ts`
  - 缓存 `vfx:coin`（16×16 刻面金币）与 `vfx:dust`（32×32 柔边尘烟）程序化贴图。
  - **弹跳烬魂币池（36 枚 + 阴影）**：击杀普通/精英/首领分别喷出 `3 / 7 / 14` 枚（纯视听反馈，不增发货币），弹跳两次旋转并在 `0.52s` / `480px` 内磁吸回玩家（`1.6s` 自动回收），触发 `onCoinPickup`。
  - **尘烟池（战斗 28 / 城镇 10）**：闪避、跳跃、着陆、撞墙、重击/砸地/破势及奔跑（`0.18s` 间隔）生成地面尘烟。
  - **武器强化光效（+4/+7/+10/+12）**：在城镇与地下城均沿 `actorHand` 握柄至剑尖渲染 3 枚池化 `ADD` 光点（蓝 / 金 / 绯红 / 紫金交替），并在 `Scenes.refresh()` 时即时同步。
  - 新增 `burstAbyssPillar(x, y)` 供深渊余火柱唤醒调用。
- `src/game/vfx/ImpactVfxPool.ts`：响应 `softCancel`（金青双环 + `柔化!`）、`wall-bounce`（橙环 + `撞墙!`）、`roomClear`（`360` 双环 + 火花爆发）；新增 `burstAt`；伤害飘字按暴击（`✦数字!`）、破势、破隙、袭背与火/冰/雷元素着色并附带外抛 `vx` 漂移与更强弹跳缩放。
- `src/game/scenes/Scenes.ts`：接入 `onCoinPickup`、首领房 `boss-intro` 音效、锁门转开一次性 `go-cue` 音效与脉冲 `vfx:soft-ring` 光门地环、深渊柱唤醒特效与音效、`refresh()` 即时同步 `weaponGlow`，并移除与首领入场横幅重复的初始 `runtime.toast`。

### 1.3 音频提示与地下城律动
- `src/game/audio/Soundscape.ts`：新增 `playWorldCue('coin' | 'go-cue' | 'boss-intro' | 'abyss-wake')`（金币连拾 `1.045^n` 递增音高并节流）；新增 `softCancel`、`wall-bounce`、`room_clear` 三和弦+低频下潜（保留 `combatFeedback.clearance` 原 272Hz 信号）；非首领非城镇地下城新增挂载于 `musicBus` 的柔和低音脉冲与反拍高频沙锤。
- `src/game/audio/MenuChimes.ts`：`RewardChime` 扩展 `enhance-ok`（上行和弦）与 `enhance-fail`（沉闷下行音）。

### 1.4 街机化 HUD 演出与 3D 翻牌 / 锻造便利性
- `src/ui/dnf-feel.css`、`src/ui/App.tsx`、`src/ui/HUD.tsx`、`src/ui/combat-hud.css`
  - 新增右下角脉冲 `GO ▶ 前进`（清房、非首领房、有出口、无弹窗且 `区域肃清` 横幅结束后显示，避开连击数与门牌）。
  - 新增 `1.5s` `STAGE CLEAR / 区域肃清`（或 `BOSS DEFEATED / 首领击破`）与 `1.9s` 斜切 `首领遭遇` 横幅（采用紧凑居中合成层与轻量阴影以减少 SwiftShader 负担，使用 `ref` 定时器避免状态切换导致横幅卡死）。
  - 觉醒立绘演出延长至 `0.74s`（匹配 `tests/v3/m5-awakening-browser.py` 的 `790ms` 退场断言），新增 `誓约 · 觉醒解放` / `真誓 · 二觉觉醒` 副标、速度线与上下光束。
  - 连击评阶 `D/C/B/A/S/SS/SSS` 逐级变色与 `SSS` 脉动，展示 `总伤`。
  - 底部 5px 十段式 DNF 经验条（满级后自动切换紫金铭阶经验）。
  - 城镇右上角导航栏新增 `锻造` 快捷按钮。
  - 调整 `.hud[data-battle] .encounter-hud` 至 `left: 60%` 紧凑字号与间距，与左侧 `.target-ribbon`（留 `21.7px`）和右侧 `.location-hud`（留 `27.3px`）互不重叠。
- `src/ui/EncounterReadout.tsx` & `src/ui/bossReadout.ts`：保留 `Math.ceil(max / 570)` 管数与 `450ms` 白条延迟算法，锐化 5 档血条配色，血条内居中显示 `当前 / 上限` 数值并在掉管时触发 `×N` 缩放脉冲。
- `src/domain/gear.ts` & `src/domain/Campaign.ts`：新增 `gearPower(item, caster)`、`equipBestGear(gear, caster)`（同分优先保留已装备确保幂等）与 `Campaign.equipBestRelics()`（仅限城镇生效，地下城返回 `0`）。
- `src/ui/Gear.tsx` & `src/ui/Panels.tsx`：新增 `战力` 徽章、`一键最佳` 按钮、强化成功/失败边框脉冲/抖动反馈（不改 `key` 避免丢失焦点）及音效，强化成功后同步刷新 `loadout` 与 `weaponGlow`。
- `src/ui/FlipCards.tsx` & `src/ui/Results.tsx`：升级为 `perspective` + `preserve-3d` + `rotateY(180deg)` 3D 翻牌（未翻开不渲染奖励文本；修复 `polish.css` `filter` 压平 3D 与全局 `button:disabled` 置灰已翻开卡面的问题；次数用尽后未翻开卡面显示 `未翻开`）；结算评分加入盖章动画，遗物芯片显示品级色点并附回城 `锻造` 提示。
- `start.py`：`/app/` 哈希构建资源返回 `Cache-Control: public, max-age=31536000, immutable`，其余路径保持 `no-cache`。

---

## 2. 自动化校验结果

| 检查项 | 命令 | 结果 |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | 通过（0 错误） |
| Vitest（v3 + v4） | `npm test -- --reporter=dot tests/v4 tests/v3` | 通过（**76/76 文件，599/599 用例**，`2.38s`） |
| 资源清单校验 | `npm run assets:check` | 通过（416 实际资源，167 图集，1412 载入帧） |
| 生产构建 | `npm run build` | 通过（`211ms`，`game-BPX2WlLf.js`） |
| 缓存响应头 | `curl -sI`（`/`、`/app/game-*.js`、`/assets/...`） | 通过（`no-cache` / `immutable` / `no-cache`） |
| 全屏多视口回归 | `tests/v4/fullscreen-browser.py`（于 `game-ruluWh2x.js` 运行） | 通过（`1280×720`、`1440×900`、`844×390`、`390×844`） |
| 觉醒演出回归 | `tests/v3/m5-awakening-browser.py`（`game-BPX2WlLf.js`） | 通过（`swordsman`、`mage` 均 `introArt: true, errors: []`） |
| 遭遇与精英回归 | `tests/v4/m1-encounters-browser.py --scene herl elite`（`game-BPX2WlLf.js`） | 通过（赫尔 21 连击处决 + 双词缀精英） |
| 视觉 QA 脚本 | `scratch/ashen_dnf_qa.py`（`game-BPX2WlLf.js`） | 通过（`ERRORS: []`，全部 11 张截图生成，无 HUD 重叠） |

> 注：`tests/v2/` 遗留测试集本次未重跑（基线已存在约 731 项历史失败）。

---

## 3. 性能复测对比（`1280×720`，Apple M4 Headless Chrome）

对比对象：`0334a4c` 基线 → `V4-PERF-FUN`（`RtpM1lVB`）→ 本次最终产物 `V4-DNF-OVERHAUL`（`BPX2WlLf`）。

### Metal（硬件 GPU）
| 场景 | 基线 | `V4-PERF-FUN` | `V4-DNF-OVERHAUL`（本次） |
| --- | --- | --- | --- |
| 城镇行走 `town_walk` | `246.9 MB` / 载入 `1116 ms` | `51.5 MB` / 载入 `591 ms` | **60.0 FPS**（p99 `16.8 ms` / max `16.8 ms` / 0 帧 >20ms），**51.5 MB**，载入 **526 ms** |
| 赫尔战斗 `herl_combat_fx` | `434.3 MB` / `55.8 FPS` / p99 `50.0 ms` / max `133.3 ms` | `306.3 MB` / `59.4 FPS` / p99 `16.8 ms` / max `50.0 ms` | **60.0 FPS**（p99 `16.8 ms` / max `16.8 ms` / 0 帧 >20ms），**306.3 MB**，载入 **825 ms**，drawsAvg `14.6`，CPU 空闲 `85.1%` |
| 地窟战斗 `vault_combat_fx` | `245.7 MB` | `94.0 MB` / `60.0 FPS` | **60.0 FPS**（p99 `16.8 ms` / max `16.8 ms` / 0 帧 >20ms），**94.0 MB**，drawsAvg `17.0`，CPU 空闲 `84.9%` |

### SwiftShader（CPU 软渲染）
| 场景 | `V4-PERF-FUN` | `V4-DNF-OVERHAUL` 首轮（`ruluWh2x`） | `V4-DNF-OVERHAUL` 最终（`BPX2WlLf`） |
| --- | --- | --- | --- |
| `town_walk` | `51.5 MB` | `55.0 FPS` / `51.4 MB` | **57.6 FPS**（p99 `16.8 ms`），**51.4 MB** |
| `vault_combat_fx` | `49.1 FPS`（p95 `33.4 ms`），`94.0 MB` | `45.5 FPS`（p95 `33.4 ms`），`94.0 MB` | **45.4 FPS**（p95 `33.4 ms` / p99 `50.1 ms`），**94.0 MB** |
| `herl_combat_fx` | `43.8 FPS`（p95 `33.4 ms` / p99 `66.7 ms`），`306.3 MB` | `35.5 FPS`（p95 `66.7 ms` / p99 `216.7 ms`） | **36.7 FPS**（p50 `16.7 ms` / p95 `50.0 ms` / p99 `133.3 ms`，CPU 空闲 `93.4%`），**306.3 MB** |

> 说明：赫尔房 SwiftShader 均值略低于 `V4-PERF-FUN` 主要受入场首领斜切横幅首次软件合成尖峰影响（`p50` 仍为 `16.7 ms`、`updateP95` 为 `1.4 ms`）；改为紧凑合成层后 `p95` 从 `66.7 ms` 降至 `50.0 ms`（-25%），`p99` 从 `216.7 ms` 降至 `133.3 ms`（-38%）。

---

## 4. 实机截图证据（全部已人工检视）

- 01-town-glow-ribbon.jpg — 灰港城：`+12` 紫金武器光效、底部十段经验条、右上角 `锻造` 按钮，无全屏按钮遮挡。
- 02-gear-workshop-before.jpg — 契印遗物工坊：`一键最佳` 按钮与 `战力 385` 徽章。
- 03-gear-workshop-after.jpg — 点击 `一键最佳` 后自动换装史诗武器 + 稀有上衣，并展示强化失败提示与焦点保持。
- 04-boss-intro-banner.jpg — 赫尔 `首领遭遇` 斜切横幅（已去重 toast）与顶部 `1,450 / 1,450` `×3` 血条。
- 05-awakening-cutin.jpg — 铁壁守卫觉醒立绘演出（`誓约 · 觉醒解放`、速度线与上下光束）。
- 06-combat-numbers-coins.jpg — 暮灯地窟战斗：弹跳烬魂币、`SSS 28 连击 · 总伤 452`、着色飘字、波次条与任务栏 `27.3px` 间距。
- 07-stage-clear-banner.jpg — `STAGE CLEAR / 区域肃清` 横幅（期间隐藏 `GO ▶`）、`破隙` 呼喊与半空金币。
- 08-go-indicator-portal.jpg — 清房后右下角 `GO ▶ 前进` 与开启光门金色脉冲光环（避开连击数与门牌）。
- 09-results-flip-before.jpg — 结算界面 `S` 评分与 4 张 3D 翻牌背面（完整落于首屏内）。
- 10-results-flip-after.jpg — 翻开 2 张后保持 100% 亮度展示奖励，其余 2 张显示 `未翻开`。
- 11-results-loot-hint.jpg — 结算遗物芯片品级色点与回城 `锻造` 提示。

---

## 5. 已知上限与后续空间

- **赫尔房 306.3 MB 显存上限**：其中约 250 MB 来自 15 张 `v3_hero_sword` 图集、11 张 `v3_rootwarden` 图集与 4 张 `hero_sword_atlas:trim-v1` 页（均为当前招式实际使用），进一步压缩需离线降采样并运行 `node tools/check-assets.mjs --write`（同时核对 `swordTrim` 尺寸校验）。
- **美术帧数密度**：5 个地窟转职与多数主线小怪仍复用稀疏赛璐珞动作帧，后续若要继续逼近 DNF 原画质感，需从美术序列帧本身补充中割帧。
