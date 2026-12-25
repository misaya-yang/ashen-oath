# V7-M3 实玩与验收报告：生态气候、可利用机关与双门分岔地牢

- **里程碑**：`V7-M3`（对照上游 V7-M2 基线）
- **验收日期**：2026-12-25
- **验收状态**：**PASS**（四大门禁全绿、三大数值仿真零退化、新增媒体 `0.68 MB` 远低于预算、双端真机 0 报错验证通过）

---

## 一、交付摘要

1. **6+1 区域专属程序气候光影与后 4 章高清首领决战场**
   - 新增 `src/game/vfx/BiomeAtmosphere.ts`（覆盖 11 地区气候粒子、风向倾角与薄雾带，对象池 0 每帧分配、严格位于角色与地面预警之后），替换 `CombatEffects.ts` 硬编码全图橙火星。
   - 补齐 `src/game/animation/stageDepth.ts` 全部 5 处缺失 `livingScenery` 微动（`bellcrypt`/`drowned`/`frostpeak`/`sunforge`/`throne`）。
   - 新增 4 张 `1536×768` 主线首领决战场原画（`assets/v7/arena-{tidalwell,bonepass,sunworks,hollowthrone}.webp`）接入 `roomPaintings.ts` 按房载入与 `releaseRoomPaintings` 离房释放；新增 1 张 `1280×512`（10 帧 `256×256` RGBA）透明机关/可破坏物图集（`assets/v7/props-atlas.webp`），合计新增媒体 **`0.68 MB` WebP**（累计 V7 媒体 `1.84 MB` `<= 4.00 MB`），全数登记 `tools/check-assets.mjs`、`LICENSES/ashen-v7-m3-art.md` 与 `design/ART_AND_AUDIO.md`。
2. **六大区敌我共用机关、战术可破坏物、通用 `wall_slam` 与旧远征隔离**
   - 新增 `src/data/v7ArenaMechanics.ts` 统一 `RoomArchetype` 六枚举（`combat`/`elite`/`altar`/`hazard`/`echo`/`boss`）、4 类战术可破坏物（爆炭桶/霜晶柱/共鸣钟桩/挡箭盾障）、6 大区共享机关与 `CURSED_BARGAINS` 红金 3 选 1 血誓赌局。
   - `CombatSystem.ts` 落地通用 `wall_slam` 撞墙/撞柱额外顿帧 + 反弹挑空 + 20% 破势伤害、战术道具引爆与盾障挡箭、以及仅对带 `v7Arena: 1` 出发旗标生效的共享机关（旧 V6 进行中远征零突变）。
   - `Campaign.ts` 解锁 `midCombat: true` 战斗中实时交互并落地幂等 `resolveCursedBargain` 与去重 `collectRoomEcho`；`Scenes.ts` 实体化发光残响遗物并移除旧进房 Toast 刷屏。
3. **双门可视分岔地窟、1:1 小地图与「血誓赌局」祭坛 UI**
   - `src/data/delves.ts` 为暮灯地窟新出征注入双门分岔拓扑（`combat` → `elite`/`echo` → `hazard` → `altar`/`elite` → `boss`），`Minimap.tsx` 与场景门顶徽记实现 6 枚举形色 1:1 映射。
   - `VaultDraft.tsx` 新增红（代价）/ 金（回报）3 选 1「血誓赌局」双端触控卡。
   - 同步修复 V7-M2 真机核查捕获的 `.assist-slot .partner-face` 尺寸溢出缺陷，复拍确认 `assistOk: true`。

---

## 二、自动化与实机验证结果

| 校验项 | 实测结果 | 结论 |
| :--- | :--- | :---: |
| `npm run typecheck` | 0 error | PASS |
| `npm run assets:check` | **753 资源 / 223 图集 / 1,671 帧** | PASS |
| `npm run build` | 253ms PASS | PASS |
| `npm test` | **418 / 418 文件全绿（2,637 passed, 3 skipped, 0 failed）**，含 `m3-climate-arenas`（8/8）与 `m3-hazards-branching`（7/7） | PASS |
| `sim-balance` / `sim-story-bosses` / `sim-marshals` | 与 V7-M2 基线比特级一致，零数值退化 | PASS |
| 真实浏览器双端实拍（0 console error） | `after/desktop-vault-branching.png`、`after/portrait-vault-branching.png`（小地图实测全部 6 枚举分岔节点，`assistOk: true`）、`after/desktop-arena-tidalwell.png`（沉月退潮月井决战场原画 + 专属青白水萤气候） | PASS |
