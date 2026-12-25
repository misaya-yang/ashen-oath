# V7-M2 实玩与验收报告：活态城镇、核心心结与 7 同伴协战

- **里程碑**：`V7-M2`（对照上游 V7-M1 冻结基线）
- **验收日期**：2026-12-25
- **验收状态**：**PASS**（四大工程门禁全绿、三大数值仿真门禁全绿、零新增贴图、双端真机 0 报错验证通过）

---

## 一、交付摘要

1. **Hades 式实时战局遥测反应池与活态四城（`src/data/v7LivingWorld.ts`、`sanctuaryMemory.ts`、`townSpeech.ts`）**
   - 接入 `CampaignState.telemetry` 写入（致死怪、连败次数、无伤/残血绝杀、所携同伴、烬度、誓约抉择；演武场零污染），返城打开 NPC 对话优先触发 1–3 句活人反应（带 `✦ 战后回响` 标识）并写入 `seenBeats` 消费去重。
   - 将 `SanctuaryMemory` 泛化为四城 `TownMemory`（守火庭、灰港、沉月、霜望均随世界旗标演化灯光、门轴、榜文与旗帜），升级 `TownSpeech` 支持跨 NPC 双人隔空闲聊与头顶形色双编码徽记。
2. **5 核心 NPC 4 阶心结与「五选一单槽」功率防火墙（`src/domain/letters.ts`、`Panels.tsx`、`ChronicleJournal.tsx`）**
   - 补齐 5 位核心人物 4 阶心结轨迹、每人专属偏爱收礼反应台词，以及复用 `flags.carrier` 单槽的 Lv5 轻机制叮嘱（`activeV7NpcBlessing`），确保同场仅生效 1 人、严守 V6-M5 35% 护盾总上限。
   - 落地 2 处首遇单次 Boss 剧情破局互动（三幕弥娅二阶段呼唤真名 2.5s 失神窗、五幕索拉战前索恩敲钟预断架势），严格隔离在显式首遇剧情标下，不影响常规复刷与仿真基线。
3. **7 位余火誓团同伴觉醒与非阻塞合誓终结技（`src/data/v7Companions.ts`、`PartnerTactics.ts`、`CombatSystem.ts`、`Company.tsx`、`HUD.tsx`）**
   - 守火庭营火旁动态停驻出战搭档与 2 名轮换同伴（复用既有贴图，**0 KB 新贴图**），靠近可问候并快速打开誓团面板。
   - 全 7 位同伴落地 1 步高浓度宿命实操试炼（不造 7 个一次性心魔 Boss）、2 阶被动同契、专属双人战场喊话与 3 阶合誓终结技（血月或处决窗触发，独立 45s 冷却，`340ms` `<=0.35s` 侧缘非阻塞双人肖像切入带）。

---

## 二、自动化与平衡仿真门禁结果

| 校验项 | 实测结果 | 结论 |
| :--- | :--- | :---: |
| `npm run typecheck` | 0 error | PASS |
| `npm run assets:check` | 748 资源 / 222 图集 / 1,661 帧（M2 新增媒体 **0 KB**） | PASS |
| `npm run build` | PASS（`game-*.js` 639.18 kB / 235.59 kB gz） | PASS |
| `npm test` | **416 / 416 文件全绿（2,622 passed, 3 skipped, 0 failed）**，含 `tests/v7/m2-living-town.test.ts`（6/6）与 `tests/v7/m2-companions-balance.test.ts`（7/7） | PASS |
| `node tools/sim-balance.mjs` | Lv.25 `-10.6%..+11.1%`（4.5s `<=54.7%`）；成装 `-8.9%..+11.2%`（4.5s `<=54.2%`，7 职全 5/5 胜） | PASS |
| `node tools/sim-story-bosses.mjs` | 全部 6 位主线执誓者 7/7 胜，有效战时 `40.0–50.6s` | PASS |
| `node tools/sim-marshals.mjs --seed 7 --decision-ms 144` | 标准进攻 13/42（31%）、攻防 38/42（90.5%，损血 43.5%，55.2s）；挑战进攻 9/42（21.4%）、攻防 38/42（90.5%，损血 43.5%，59.3s） | PASS |

---

## 三、双端真机浏览器实拍验证

- **测试方式**：隔离临时 Chrome Profile 访问本地生产构建，`1280×720` 与 `390×844` 全流程 **0 console/page error**，`hasTelemetry: true` 双端实测命中。
- **实拍证据**：
  - 活态守火庭（营火同伴 + 四城演化 + 双人闲聊）：`after/desktop-living-town.png`、`after/portrait-living-town.png`
  - 战局遥测反应（`✦ 战后回响` 卡片与心结阶位）：`after/desktop-dialogue-telemetry.png`、`after/portrait-dialogue-telemetry.png`
  - 7 位誓团同伴试炼与 2/3 阶协战预览：`after/desktop-company-trials.png`、`after/portrait-company-trials.png`
  - 三合一手记「誓团与羁绊」实时态：`after/desktop-journal-bonds.png`、`after/portrait-journal-bonds.png`
