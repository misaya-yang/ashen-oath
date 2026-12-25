# 《烬誓：无王之环》开发交接入口（V7 当前基线）

> **单一事实来源**：本项目当前处于 **V7（活世重燃与变奏纪元）**，所有设计决策、已交付范围与后续迭代计划请直接阅读：
> - **开发规范与门禁**：[AGENTS.md](AGENTS.md)
> - **V7 设计总纲**：[docs/v7/PRD-v7-master.md](docs/v7/PRD-v7-master.md)
> - **V7 详细交接基线（含 V7.2 验收与发布入口）**：[docs/v7/HANDOFF-v7.md](docs/v7/HANDOFF-v7.md)
> - **V7 里程碑实测报告**：[design/playtest/v7/](design/playtest/v7/)

历史说明：早期的 v2 基线（`252cc68`）与 v3 战斗重做说明均已合入主线并被 V7 替代；`docs/v3/PRD-combat-overhaul.md` 仅继续作为手感原则、禁止捷径与旧测试保护条款的参考基准。

## 快速上手与必过门禁

1. 环境：Node.js 24（或 ≥22.12）+ Python 3.10+。默认本地运行地址为 `http://localhost:8080/`（绑定浏览器存档键 `ashen_oath_v2`，勿改端口或主机名）。
2. 核心模块入口：
   - 战斗模拟与模块化子系统：`src/game/combat/CombatSystem.ts`、`ArenaMechanics.ts`、`AshenVowsRuntime.ts`、`ElementalReactions.ts`、`Foes.ts`、`Arts.ts`、`VaultBoons.ts`、`PartnerTactics.ts`
   - 视觉特效与地面预警：`src/game/vfx/CombatEffects.ts`、`ImpactVfxPool.ts`、`forecastInk.ts`、`BiomeAtmosphere.ts`
   - 剧情、进度与渐进解锁：`src/data/v7Narrative.ts`、`src/domain/Campaign.ts`、`src/domain/skillUnlock.ts`、`src/save/migrate.ts`
   - 界面与 HUD：`src/ui/HUD.tsx`、`PlayerVitalsHud.tsx`、`AwakeningCutin.tsx`、`CombatHotbar.tsx`、`StoryStage.tsx`、`AshenVowsPanel.tsx`
3. 每次提交前必须全部通过：
   ```sh
   npm run typecheck
   npm run assets:check
   npm run build
   npm test
   node tools/sim-balance.mjs
   node tools/sim-story-bosses.mjs
   node tools/sim-marshals.mjs --seed 7 --decision-ms 144
   node tools/run-watches.mjs
   ```

[跨系统回归与仓库导航](docs/qa/experience.md) · [V7.2 实测](design/playtest/v7/V7.2/REPORT.md)
