# AGENTS.md

- 原创横版动作 RPG（Phaser 4 + TypeScript + Vite + React）。可借鉴 DNF、艾尔登法环等游戏的机制，但不得使用其角色、名称、画面、音频或 UI。
- **单一设计权威**：当前版本设计依据以 `docs/v7/PRD-v7-master.md`（及其子文档 `docs/v7/01~04`）与 `docs/v7/HANDOFF-v7.md` 为准；它高于 `docs/v2/*`、`docs/v3/*`、`docs/v4~v6/*` 与旧 README 说明。`docs/v3/PRD-combat-overhaul.md` 仅作为继承沿用的**战斗手感原则、第 7 节禁止捷径与第 10 节测试保护宪法**保留；旧 `HANDOFF.md` 仅作指向 `docs/v7/HANDOFF-v7.md` 的总入口。
- 手感原则：夸张优于真实。"真实接触点"只用来定位特效与音效，不是压低停顿、震屏、击退或特效的理由。
- 禁止的捷径（继承自 v3 PRD 第 7 节）任何一条都不能出现：不为演武场或测试环境写分支、不跳过或弱化测试、不写自证测试、不留 TODO、不顺手重构、不引入新运行时依赖。
- 旧测试保护（继承自 v3 PRD 第 10 节）：存档、任务、经济、资源清单、UI 焦点类测试不得改期望；记录旧版本手感数值的测试仅在明确需求变更时可改写，且每一处都要在报告中登记。
- 每个里程碑结束时按规范写 `design/playtest/<版本>/<里程碑>/REPORT.md`（当前为 `v7/`），证据必须真实存在。
- 存档键 `ashen_oath_v2` 必须保持可读；默认地址 `http://localhost:8080/` 关联玩家存档，不要改端口或主机名。
- 不提交 `build/`、`node_modules/`、浏览器存档或缓存。新素材（图、音效）的来源与许可写入 `LICENSES/` 与 `design/ART_AND_AUDIO.md`。
- 提交前运行 `npm run typecheck`、`npm test`、`npm run assets:check`、`npm run build`。改了图集或新增任何素材文件，先运行 `node tools/check-assets.mjs --write`。
- 自动测试不能代替实玩：涉及手感或视觉的改动要附改前改后或逐帧实机截图验证。

## 防回退

- 参照 [实玩对照表](docs/qa/experience.md) 复核受改动影响的相邻系统。先保留当前可玩的基线，再用相同输入比较。不要用累计通过数代替实机检查。
- `npm run verify` 一次执行四项既有门禁和战斗仿真。打包与七职逐帧回放见 `npm run release:pages`。只使用隔离、静音、无头的测试实例。
