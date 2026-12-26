# Ashen Oath V7 交付交接与下一阶段开发基线（HANDOFF-v7）

## V7.6 接手入口

[渡口实机复检](../../design/playtest/v7/V7.6-field/REPORT.md) · 进入原房敲铃后由 `Campaign.enterRiverRescue` 接入同一远征。记住 `riverRecord` 表示约定，`riverRescueCleared` 表示现场完成。地图、手记、结算与旧档补救指向第一处未办完的事。只有 `riverHomecoming` 可以开启结局后的交班簿。保留旧版已见过的结局，不倒推新奖励。

- 路线和目标见 `riverRescue.ts` 与 `Campaign.riverObjective`。有效交互、HUD、场景金标共用目标。接入时一并检查回退路径、清场后的延迟爆炸、渡客受阻和读档、三响计时、失败后再进与回到原首领。
- `riverWorksite.ts` 负责实景和护送，`riverEnemies.ts` 负责七个敌人定义。沿用已有区域动画资源。末渡守闸者属于精英，别当作第七位主线首领。四帧桑九仅在护送她的房间加载。

[《第二百人》六幕设计](05-river-watch.md) · [关键帧与实玩](../../design/playtest/v7/V7.6/REPORT.md) · [防回退](../qa/experience.md)

- 原主线的当夜危机和人物反应从 `v7Narrative.ts` 进入。读到哪一幕由 `riverWatch.ts` 判断，选择数量按连续有效前缀计算。现场按实际清场与所在房间，回城补答按已击败的主线首领。只有 `Campaign.answerRiver` 写回答。回听用原领队和当时誓约，返回时恢复手记焦点。
- `riverScript.ts` 仅在手记和敲铃时载入。不要将正文、插画和晨间书信一起加进名册。实体铃挂载由 `riverBellStop` 统一判断，关卡装载和创建设施须同步。四城看 `riverMemory`、`riverKeepsakes` 和 `townSpeech`。
- 炉纹正路和险路的见闻各在胜利结算记一次。可花的炉印与交班记录无关。旧档只有通关记录时，`riverMorning.ts` 给出中性信件。城内手记的晨景和信件独立按需加载。老存档的 `chronicle_*` 沿用迁移规则，新版手记回答另记来源，避免读档抢走尚未发生的誓约。

## V7.5 历史入口

[冷启动、三地高烬和六地炉魂实测](../../design/playtest/v7/V7.5/REPORT.md) · [复核流程](../qa/experience.md)

- 名册随入口展示。出发意图可以触发引擎模块预取，实际点击后 `scenePackPrimer.ts` 按角色、目的地与存活阵容预取图片。选角不启动 WebGL、不写档。生产包把精简的 Phaser 清单编入场景模块，完整清单仍用于校验和开发。预取与 Phaser 共用请求，分片损坏要回退原图。首屏字体分片见 `tools/split-ashen-font.py`。
- 挑战 16 烬起的三地机关见 `crossingHeat.ts`。青巢、钟索、船心响应正确会打断守将。连续两拍失误后的击倒只发生在最后一次封路重击，预警锁定后仍能撤出。不要让预警追着人走。
- 六地的重刷进度在 `forgeSoul.ts`。发放与地图预览共用 `soulYield`，首通、探索和未获胜都不发放。追令和二阶段破仪最多共加一份。余温仍按原规则独立结算。单件刻魂绑定物品 ID，只有已穿戴的主魂在 `ForgeSoul.ts` 中生效。换装时检查未落地的追击、弹体和共用冷却。旧档不自动激活。

## V7.4 历史入口

[守将、冷启动与七职完整路线验收](../../design/playtest/v7/V7.4/REPORT.md) · [复跑方法](../qa/experience.md)

- 六地守将按 `frontier_cross_*` 选独立的 `actor:cross-*`。动作入口在 `crossingRig.ts`。变动图集时同步更新逐格握点、武器发力点和脚底，重建清单与 `visibility-data.json`，逐个检查施法、追击、展势和破势。副将图集继续供原角色使用。
- 名册选中职业就异步载入相应的 `artPacks`，技能栏、技能书和竖屏共用。不要把七职全部预载进首包。变动招式映射后运行 `node tools/pack-muster.mjs --index-only` 并核对真实冷启动的首帧和后续切换。新图另需转码、登记与校验。
- 挑战重访时，`crossingRematch.ts` 分开处理持续贴身和远离。格挡后的余印、破仪失败后的余印由 `crossingRites.ts` 在落锁时记录位置。中招封烬会暂时阻止吸血，仍能用药。保持预警和命中共用椭圆，保留招架后反击时间。
- `quarry.ts` 在发放本次炉印之前记下掉落部位。入场已持本地印、挑战重刷获胜才有炉心余温，离开结算失效。每次只可付费确认一项。两条追令各升一档，破仪可补一档，上限两档。追令材料仍只按真实击杀结算。检验翻牌前后、自动分解、暂存、锁定、读档和重复确认，保留装备 ID 与炉印。

## V7.3 历史入口

[炉纹远征验收与实机对照](../../design/playtest/v7/V7.3/REPORT.md) · [复核流程](../qa/experience.md)

- 跑步帧由实际位移驱动，`strideFrames.ts` 用独立锚点。接招前保留原接触姿势、击停、盾离手和剑士末三帧蓄势。重画角色后同步写清单、用无头 Playwright 重烘遮挡，再复查七职跑打。
- 六地设计见 `crossings.ts`。每个地区主线图实际通关后开一座。房间机关见 `CrossingFloor.ts`，守将与抢救窗口见 `crossingChief.ts`、`crossingRites.ts` 与 `CrossingRites.ts`。首领房单独决斗，不自动增派攻阵。两路以清空分叉房、完成机关后离开为准。迁移按击杀和机关记录复核。
- 标准与挑战通关各得当地套装史诗以上一件，险路定部位，挑战险路另有猎印。同一地区最多留一枚未用炉印。重刷追令见 `crossingHunt.ts`，只计首波原驻军，按首次清图后的通关次数交替。计数由击杀记录导出，额外材料只在胜利结算写入。探索沿用较低掉落档位。
- 三印转套见 `crossingForge.ts`。只在城里用背包中未锁的非署名史诗、神话。消耗目标印和两枚不同地域的辅印、6 铭尘、1 核心、360 烬魂。保留物品 ID、部位、强化、特效与契铭，所有战装谱对该件的引用也随之改变。3+2 合契见 `hybridSets.ts`、`hybridOutfit.ts` 和 `FourPieceResonance.ts`，保留双二件回能，起手与回响换向后效果改变。
- 角色、场地和职业构筑只用现有 V2 数据结构的兼容扩展。主线与军主的强化反制在挑战难度生效。新图守将的生命与架势按所在章及出发等级分配，打得好可以更快击杀。

## V7.2 历史入口

- [本轮报告](../../design/playtest/v7/V7.2/REPORT.md) 与 [仓库导航和防回退检查](../qa/experience.md)。下文 V7-M1 至 M5 的测试量与调色图说明保留为历史记录。
- 战斗判定和表现分别查 `duelCounters.ts`、`BossMoveGraph.ts`、`Foes.ts`、`CompanyRhythm.ts`、`EliteEscort.ts`、`stride.ts`、`playerStroke.ts`、`forecastInk.ts` 和 `BiomeTellInk.ts`。机关注入、元素反应、誓约分别由 V7.1 拆出的三个战斗模块负责。
- 剧场和回城联动查 `v7BondScenes.ts`、`v7Narrative.ts`、`townVisit.ts` 与 `Runtime.ts`。心结以实际回访写回。保留自由回城，不自动交任务。
- `npm run verify` 复核代码。正式出包使用 `npm run release:pages -- /绝对路径/新目录`。第六节的 stage-pages 仍可用于开发对照。只有带版本回执、源码与远端一致、实机复核完成的成品才作为正式交付。

## 历史基线

> **当前基线**：完整 V7-M1 ~ V7-M5 发布快照。开发阶段 V6 基线为 `eb7d6af`；仓库历史已重新初始化，不再保留旧提交引用。
> **设计依据**：[docs/v7/PRD-v7-master.md](PRD-v7-master.md) · [01 叙事与活态 NPC](01-narrative-and-living-npcs.md) · [02 玩法与构筑多样性](02-gameplay-and-diversity.md) · [03 UI/美术与表现](03-ui-art-and-presentation.md) · [04 路线图与验收门禁](04-roadmap-and-acceptance.md)

---

## 1. 已完成里程碑与验收报告索引

| 里程碑 | 核心落地内容 | 验收报告与实机截图 |
| :--- | :--- | :--- |
| **V7-M1** | 剧场/工坊双形态、6 核心 NPC 4 表情半身图集、6 幕进行时主线 + 5 现场誓约抉择（清理 8 死分支）、6 章节标题卡、6 主线 Boss 立绘/冷开场/临终一刻、三合一日志、三态全屏插画终局（`rekindle`/`break`/`shared_dawn`） | `design/playtest/v7/M1/REPORT.md` |
| **V7-M2** | Hades 式战局遥测反应池、四城 `TownMemory` + 双人隔空闲聊、5 核心 NPC 4 阶实操心结 + 弥娅/索拉 Boss 剧情破局 + 五选一单槽叮嘱、7 誓团同伴营火/1 步试炼/2 阶被动同契/3 阶非阻塞合誓终结技 | `design/playtest/v7/M2/REPORT.md` |
| **V7-M3** | 11 区对象池气候层、后 4 章高清决战场 + 10 实体机关/可破坏物图集、6 大区敌我共用场地机关 + 4 战术可破坏物 + 通用 `wall_slam`、实时战斗微事件与残响实体化、6 枚举双门分岔小地图 + 红金 3 选 1 血誓祭坛（`v7Arena` 隔离旧远征） | `design/playtest/v7/M3/REPORT.md` |
| **V7-M4** | 7 职 × 2 功率中性基石符文（14 枚）、4 武器形态功能重构、补齐剑士/圣骑 `ContactLinks`、全职 4 元素反应（爆汽/超导/过载/誓散）、18 赐福三分型重做 + 无尽每 5 波升华台、HUD `<=4` 微徽章行、工坊构筑摘要带、激活 6 张盘存 `gear-*.webp` 与古金暗曜石 Token 收口 | `design/playtest/v7/M4/REPORT.md` |
| **V7-M5** | 10 项模块化「余烬誓约（0–20 烬度）」独立 lazy 面板（无损迁移旧 `delveModifiers`）、4/8/12/16 烬度回报（含 12 烬他线抉择全补全与 16 烬荣誉称号）、15 席复调首领（6 主线 + 3 地窟 + 6 军主）与终极形态「未冠真形·埃瑟（双誓回响）」 | `design/playtest/v7/M5/REPORT.md` |

---

## 2. 关键新增文件地图（方便下次快速定位）

- **数据层**：`src/data/v7NarrativeCore.ts`（轻核心，供 `Campaign`/`migrate`/`HUD` 零首屏膨胀引用）、`src/data/v7Narrative.ts`（lazy 剧本文本）、`src/data/v7LivingWorld.ts`、`src/data/v7Companions.ts`、`src/data/v7ArenaMechanics.ts`、`src/data/v7BuildSystem.ts`、`src/data/v7Endgame.ts`
- **战斗与场景层**：`src/game/vfx/BiomeAtmosphere.ts`、`src/game/combat/CombatSystem.ts`、`src/game/combat/VaultBoons.ts`、`src/game/combat/PartnerTactics.ts`、`src/game/scenes/Scenes.ts`、`src/game/scenes/sanctuaryMemory.ts`、`src/game/scenes/townSpeech.ts`
- **独立 Lazy UI 分包**（命名配置于 `vite.config.ts`）：
  - `src/ui/StoryStage.tsx` (`story-stage`, 7.41 KB)
  - `src/ui/ChapterTitleCard.tsx` (`chapter-card`, 2.34 KB)
  - `src/ui/ChronicleJournal.tsx` (`chronicle-journal`, 15.71 KB)
  - `src/ui/EndingStage.tsx` (`ending-stage`, 7.14 KB)
  - `src/ui/AshenVowsPanel.tsx` (`v7-vows`, 2.87 KB)
  - `src/data/v7Narrative.ts` (`v7-narrative`, 39.92 KB)
- **原创资源与许可**：`assets/v7/*.webp`（20 文件，**1.84 MB** `<= 4.0 MB`），已全量登记至 `assets/manifest-v2.json`、`tools/check-assets.mjs`、`design/ART_AND_AUDIO.md`、`LICENSES/ashen-v7-{m1,m3,m4}-art.md`。
- **自动化测试套件**：`tests/v7/` 下 9 个文件共 60 用例（已纳入 `vitest.config.ts`）。

---

## 3. 终检指标与受保护测试变更登记

- **四大工程门禁全绿**：
  - `npm run typecheck`: 0 errors
  - `npm run assets:check`: 759 实际资源 · 223 图集 · 1,671 载入帧
  - `npm run build`: 651 modules，0 warnings/errors
  - `npm test`: **422/422 文件全绿（2,659 passed, 3 skipped, 0 failed）**
- **四大平衡仿真全绿**：
  - `node tools/sim-balance.mjs`: 裸装 `-10.5%..+11.4%`（4.5s `<=54.7%`）；成型装 `-8.9%..+11.2%`（4.5s `<=54.2%`，7 职 5/5 全胜）；14 套基石全遍历通过功率中性防火墙。
  - `node tools/sim-story-bosses.mjs`: 6×7 标准/挑战全通（39.96s–54.81s）。
  - `node tools/sim-marshals.mjs --seed 7 --decision-ms 144`: 标准攻防 `38/42`（损血 `42.3%`），挑战攻防 `39/42`（损血 `44.0%`）。
  - `node tools/run-watches.mjs`: 全绿（同步补齐与 `Runtime.ts:642` 一致的 `formation-rout` 溃逃结算）。
- **性能与视口实测**：Headless Chrome `1280×720` 14 烬度十怪+焦土机关+气候实测 **P50 = 16.70ms / P95 = 16.70ms**（`<= 18.2ms`），桌面战斗可视区 `93%`，`390×844` 竖屏零横向溢出。
- **唯一受保护旧测试调整登记**（遵循 `AGENTS.md` 第 5 条）：
  - `tests/v2/ashen-q3-lastferry-receipt.test.ts:88-89`：因 V7-M4 全职 `过载` 反应真实生效，固定脚本基础法师第一房 `pier` 的击杀/溃逃分布由 V6-M5 的 `[15, 3]` 调整为 `[16, 2]`（总结算仍为 18、`originalKills=2`，所有任务/奖励/护符/九折经济/冷重载断言 100% 原样保留）。

---

## 4. 发布收尾复核（2026-12-25）

- 独立复跑：422 文件，2,659 passed / 3 skipped / 0 failed；typecheck、assets:check 通过，重新构建正式入口。
- 同一旧存档及相同脚本输入的 A/B 复核：启用真实过载反应为 16 杀 2 逃，隔离关闭过载时恢复 15 杀 3 逃；总计 18 与原任务、奖励、重载等断言一致。
- 重建包独立 Chromium 实点验证（1280×720 桌面、390×844 模拟触屏）：新旅程、四敌序章、委托手记、三标签及延迟加载正常；冻档导入后刷新仍保留 7 件遗物，演武未修改存档；双指操作及松手中立通过。0 console/page/HTTP errors。未测实体 iOS。
- 补纳六枚此前仅存本地但已被 manifest 引用的 gear 图标，完整源码可从 Git 获取。
- V6 非必要原始验收媒体已移除，保留报告、链接证据、回归输入和脚本；参见 [V6 历史归档](../../design/playtest/v6/ARCHIVE.md)。V7 现场证据全部保留。

## 5. 下次开发 / 提交前必读提示

1. **提交前注意排除项**：工作区中除 V7 文件外，存在项目早先遗留的未跟踪目录/文件（如 `docs/v5/`、`pelican-*.html`），`git add` 时请按模块显式暂存 V7 相关路径，勿误提交 `build/` 或无关草稿；同时保留 `http://localhost:8080/` 端口与 `ashen_oath_v2` 存档键不变。
2. **建议优先人工实玩验证的 4 个点**：
   - 真机 MacBook + iOS 竖屏走通一遍「新开档第 1 幕剧场 → 挑抉择 → 进灰林撞墙/爆炭桶 → 战败回城听遥测反应」。
   - 用老存档体验「地窟双门分岔 → 血誓祭坛 3 选 1 → 无尽第 10 波无尽升华台」。
   - 切「余烬誓约」到 12+ 烬度，进无王之座亲手打一局「未冠真形·埃瑟（双誓回响）」并感受二阶段 5 誓残响轮转。
   - 检查主观音量混音与不同职业 14 套基石符文的手感微调需求。
3. **V8 候选演进方向（P2 预留池，当前版本未纳入）**：
   - 每职业第 3 条互斥基石符文（扩展为 7 职 × 3 流派 = 21 基石）。
   - 为 `keeper`/`mentor` 补绘独立 AI 4 表情原画、为 `hollowthrone` 补绘全新独立手绘底图（当前用既有原画高精合成，V7 新增媒体余量还有 **2.16 MB**）。
   - 真·埃瑟专属二阶段独立 BGM 变奏与更多同伴双人城镇事件。
4. **一键本地复跑命令**：
   ```bash
   npm run typecheck && npm run assets:check && npm run build && npm test
   node tools/sim-balance.mjs && node tools/sim-story-bosses.mjs && node tools/sim-marshals.mjs --seed 7 --decision-ms 144 && node tools/run-watches.mjs
   ```

## 6. Cloudflare Pages 静态发布

使用现有 `ashen-oath` Pages 项目（生产分支 `main`，网址 https://ashen-oath-ae3.pages.dev/）。在仓库外的新目录中生成完整静态发布树；不可直接上传只包含 Vite 产物的 `build/`。

```sh
npm run build
release_parent=$(mktemp -d)
node tools/stage-pages.mjs "$release_parent/site"
```

该工具校验 manifest 中资源的 SHA-256、收集入口依赖、场景素材与再分发许可，不依赖额外 npm 包。上传 `site/` 内容，随后验证生产主入口、资源加载和实际进入序章。完成后可删除生成的临时发布树。
