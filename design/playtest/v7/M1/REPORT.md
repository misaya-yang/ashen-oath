# V7-M1 实玩与验收报告：剧场舞台与主线戏剧脊梁

- **里程碑**：`V7-M1`（对照冻结上游基线 `eb7d6af`）
- **验收日期**：2026-12-24
- **验收状态**：**PASS**（四大工程门禁全绿、旧档无损迁移全绿、双端真机无报错与遮挡修复闭环）

---

## 一、交付摘要（核心落地项）

1. **原创美术与合规登记（新增 15 份 UI 懒加载 WebP，合计 `1.16 MB` / 硬预算 `<= 1.80 MB`）**
   - 6 位核心人物 4 表情半身图集（`1024×1024` 2×2）：`assets/v7/expr-{keeper,smith,mentor,wanderer,xiaohe,aether}.webp`（合计 `464 KB`）。
   - 6 位主线执誓者透明亮相立绘（`512×512` RGBA）：`assets/v7/boss-{rootwarden,bellsaint,tidalwidow,frostking,sunbeast,ringless}.webp`（合计 `381 KB`）。
   - 3 张终局全屏原画（`1280×720`）：`assets/v7/ending-{rekindle,break,shared_dawn}.webp`（合计 `343.5 KB`）。
   - 全数登记至 `tools/check-assets.mjs`、`assets/manifest-v2.json`、`LICENSES/ashen-v7-m1-art.md` 与 `design/ART_AND_AUDIO.md`。
2. **数据、存档迁移与领域契约**
   - 落地轻量核心 `src/data/v7NarrativeCore.ts` 与按需剧本 `src/data/v7Narrative.ts`（6 幕标题卡、6 幕进行时主线反转与 5 现场誓约抉择、6 主线 Boss 冷开场/临终一刻、3 态结局与 7 张群像后日谈，单拍严格 `<= 45` 字）。
   - `src/domain/types.ts` 与 `src/save/migrate.ts` 保持 `ashen_oath_v2` / `version: 2`，新增可选增量字段（`v7Oaths`/`npcBonds`/`companionTrials`/`seenBeats`/`telemetry`），无损将旧 `chronicle_*` 映射为默认倾向并自动预填老档已通首领 `seenBeats` 防止复刷打断。
   - `src/domain/Campaign.ts` 新增 `hasSeenBeat`/`markBeatSeen`/`resolveV7Oath`/`sharedDawnStatus`/`canUnlockSharedDawn`，支持隐藏第三结局 `shared_dawn` 且永不阻塞旧档 `rekindle`/`break`。
3. **懒加载剧场 UI 与双形态交互分流**
   - 新增 4 组独立 lazy chunk：`StoryStage`（`7.3 kB`）、`ChapterTitleCard`（`2.3 kB`）、`ChronicleJournal`（`15 kB`，三合一「旅途主轴 / 誓团与羁绊 / 无王之书」）、`EndingStage`（`7.0 kB`，全屏三态预览 + 群像后日谈轮播）及 `v7-narrative`（`39.96 kB`）。
   - `Panels.tsx` 落地「主线与心结 / 赏金卷宗」分流、核心人物 1:1 表情半身像、`✦ 开启剧场对谈` 入口并清理 8 个死分支按钮；`HUD.tsx` 升级 6 位主线首领非阻塞亮相立绘；`Scenes.ts` 接入首房章节卡、首次 Boss 冷开场、首胜现地临终一刻与返城主线剧场。

---

## 二、四大工程门禁与包体对照

| 校验项 | 基线 `eb7d6af` | V7-M1 实测 | 结论 |
| :--- | :--- | :--- | :---: |
| `npm run typecheck` | PASS | PASS（0 error） | PASS |
| `npm run assets:check` | 733 资源 / 222 图集 / 1,661 帧 | **748 资源 / 222 图集 / 1,661 帧** | PASS |
| `npm test` | 413 文件 / 2,599 passed / 0 failed | **414 文件 / 2,609 passed / 3 skipped / 0 failed**（含 `tests/v7/m1-narrative-save.test.ts` 10/10） | PASS |
| `npm run build` | `game-*.css` 169.5 KB / `game-*.js` 603.8 KiB | `game-*.css` **+0.00 KB**；4 组新 UI + 40 KB 剧本 100% 移出首屏（独立 lazy chunk）；`game-*.js` 612.6 KiB（仅含存档迁移与核心状态机） | PASS |
| V7-M1 新增媒体总增量 | 0 MB | **1.16 MB WebP**（远低于 `<= 1.80 MB` 预算） | PASS |

---

## 三、双端真实浏览器改前 / 改后对比与缺陷闭环

- **测试方式**：隔离临时 Chrome Profile 访问 `127.0.0.1` 本地生产构建（`build/`），真实按键 `KeyE` / `Escape` 与按钮点击走通全流程；**0 console/page error**。
- **改前基线实拍（冻结 `eb7d6af`）**：
  - 桌面 `1280×720`：`before/desktop-dialogue-keeper.png`、`before/desktop-ending.png`、`before/desktop-journal.png`、`before/desktop-lore.png`
  - 竖屏 `390×844`：`before/portrait-dialogue-keeper.png`、`before/portrait-ending.png`、`before/portrait-journal.png`、`before/portrait-lore.png`
- **改后实拍（V7-M1）**：
  - 剧场对戏与五幕三选一誓约：`after/desktop-story-stage.png`、`after/desktop-story-choices.png`、`after/portrait-story-stage.png`、`after/portrait-story-choices.png`
  - 双形态对话（剧场入口 + 主线/赏金分流 + 1:1 半身像）：`after/desktop-dialogue-keeper.png`、`after/portrait-dialogue-keeper.png`
  - 三合一《旅途手记 / 誓团羁绊 / 无王之书》：`after/desktop-journal.png`、`after/desktop-journal-bonds.png`、`after/desktop-lore.png`、`after/portrait-journal.png`、`after/portrait-lore.png`
  - 全屏插画三结局预览与隐藏真结局「众火同明」群像后日谈：`after/desktop-ending-shared-preview.png`、`after/desktop-ending-epilogue.png`、`after/portrait-ending-shared-preview.png`、`after/portrait-ending-epilogue.png`
- **实拍捕获并已当场修复的真实缺陷**：
  1. 首次实拍发现全局 `全屏` 按钮在 `StoryStage` 打开时覆盖右上角 `跳过` 按钮 → 修复 `src/ui/App.tsx` 在 `storyStage` / `chapterCard` 激活时隐藏 `GameFullscreen`，复拍确认桌面与竖屏均零遮挡。
  2. 初版 `boss-frostking.webp` 使用第 0 帧带原图剑柄缝隙 → 切换第 1 帧紧裁半身胸像重压至 `39.2 KB` 并重跑 `check-assets.mjs --write` 验证通过。
