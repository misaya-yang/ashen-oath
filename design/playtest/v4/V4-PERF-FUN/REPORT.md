# V4 性能与核心手感/可玩性深度优化报告

> 归档说明　发布前按要求清理了本轮录屏、截图、逐帧图与原始日志。下文保留验收时的记录，附件名称仅用于追溯。

- **基线提交**：`0334a4c`（`build/app/game-wM1uV_YJ.js`）
- **实测对比构建**：`RtpM1lVB`（完整性能优化基准），随后仅微调 `ImpactVfxPool.ts` 刀光/冲击波透明度与 `normalBladeStyle.ts` 线宽得到最终构建 `CnVS4UK7`（`build/app/game-CnVS4UK7.js`）。
- **测试环境**：macOS Apple M4，Chrome headless（`--use-angle=metal` 与 `--use-angle=swiftshader`），`1280×720`，由 `start.py` 提供生产包；Herl 存档开启 `effects: true, reducedFlash: false, reducedShake: false`。

## 一、性能根因与实测对比

### 定位到的主要瓶颈
1. **无条件全量纹理常驻与 Mipmap 生成**：`src/game/animation/load.ts` 在任意城镇/地窟都会载入全部 `vault:*`（31 张，87.3 MB）、全部 `bg:*`（11 张，30.4 MB）、全部 `floor:*`（8 张，28.0 MB）、全部 `npc:*`（19 张，12.4 MB）与全部 `prop:*`；同时 `PhaserHost.tsx` 开启 `mipmapFilter: 'LINEAR_MIPMAP_LINEAR'`，导致切图触发 20–27 次 `gl.generateMipmap()` 与三线性 8-tap 采样及额外约 33% 显存开销；进城未选 `profession` 时若 `vault:actors` 未驻留还会连带载入整套 `hero_sword` 精选图集。
2. **城镇场景创建完整战斗 VFX 池与每帧 `Graphics` 重建**：城镇实例仍创建 `ImpactVfxPool` / `PaintedEffects` / `SkillSpectacle` / `PaintedFlightWake` / 粒子发射器（约 200+ 隐藏对象），且 `CombatEffects` 每帧清空 4 个 `Graphics` 并用 `22×fillCircle`（704 三角形）和 `strokeEllipse` 重绘火星与脚底环；`ImpactVfxPool.fillRibbon` 与 `starterSwordSignatures.strip` 通过 `fillPath()` 触发重复多边形三角化（`fillRibbon` 还以完全相同顶点绘制了两遍）。
3. **过量角色描边与 CPU 模糊**：`ActorView.combatOutline` 对每名普通活体敌人也绘制 4 份全尺寸 `FILL` 精灵（5× 填充率过绘），受击再叠加 4 份 `whiteOutline`；`stageDepth.paintStageLight` 使用 `ctx.filter = 'blur(2.1px)'` 循环百余次且 `Backdrop.destroy()` 每次切房都销毁全部程序贴图；`combatVeil` 为 `Rectangle`（触发 `Shape` 管线切换）。
4. **React / CSS 合成开销**：`.player-hud` 与 `.oath-crown` 的 `filter: drop-shadow` 随 90ms 生命/气力刷新反复触发高斯滤镜；`.combo-counter` 使用 `key={combo}` 每次连击卸载重建整棵 DOM 子树；`GameFullscreen` 未 `memo`。

### 前后实测数据（同脚本、同输入序列）

| 场景 / 指标 | 优化前 (`0334a4c`) | 优化后 (`RtpM1lVB`) | 变化 |
|---|---:|---:|---:|
| **守火庭 VRAM（常驻）** | 246.9 MB（134 纹理） | **51.5 MB**（49 纹理） | **-79.1%** |
| **守火庭加载耗时（Metal）** | 1116 ms（248.0 MB / 27 mip） | **591 ms**（50.6 MB / 0 mip） | **-47.0%** |
| **守火庭加载耗时（SwiftShader）** | 1895 ms | **1316 ms** | **-30.6%** |
| **守火庭场景对象数** | 284 | **83** | **-70.8%** |
| **暮灯地窟战斗 VRAM** | 245.7 MB（124 纹理） | **94.0 MB**（50 纹理） | **-61.7%** |
| **赫尔 Boss 战 VRAM** | 434.3 MB（153 纹理） | **306.3 MB**（90 纹理） | **-29.5%** |
| **赫尔加载耗时（Metal / Swift）** | 1404 / 1439 ms（20 mip） | **857 / 945 ms**（0 mip） | **-39.0% / -34.3%** |
| **赫尔战斗 Metal FPS / p99 / max** | 55.8 / 50.0 / 133.3 ms | **59.4 / 16.8 / 50.0 ms** | **p99 -66%，>50ms 帧 2→0** |
| **赫尔战斗 SwiftShader FPS / p95 / p99** | 25.5 / 83.4 / 250.0 ms | **43.8 / 33.4 / 66.7 ms** | **FPS +71.8%，p99 -73%** |
| **地窟战斗 SwiftShader FPS / p95 / max** | 41.1 / 49.9 / 250.0 ms | **49.1 / 33.4 / 183.3 ms** | **FPS +19.5%，p95 -33%** |
| **JS `updateP95`（赫尔 Metal / Swift）** | 1.5 / 2.2 ms | **1.1 / 1.3 ms** | **-27% / -41%** |
| **JS `updateP95`（地窟 Metal / Swift）** | 2.2 / 2.1 ms | **1.5 / 1.3 ms** | **-32% / -38%** |
| **平均三角形数/帧（赫尔 / 地窟）** | 1018 / 945 | **700 / 813** | **-31% / -14%** |
| **主线程空闲率（赫尔 / 地窟 Metal）** | 86.3% / 84.3% | **89.5% / 89.3%** | 主动 CPU 降 ~24–32% |
| **`gl.generateMipmap` 次数** | 27（城）/ 20（赫尔） | **0 / 0** | **-100%** |

> 说明：赫尔战剩余约 306 MB VRAM 主要来自 `v3_rootwarden`、`v3_hero_sword` 与 `hero_sword_atlas:trim-v1` 的单张高分辨率动画图集（约 250 MB），属于当前原图素材本身的真实工作集；未降采样或裁帧。另 `CnVS4UK7` 在 `RtpM1lVB` 基础上仅调整了 3 处透明度/半径常量，未改变任何渲染路径或纹理加载。

## 二、手感、画面可读性与节奏优化

1. **恢复“夸张优于真实”的打击反馈**：
   - `ImpactVfxPool.ts`：解除 `connectedBody` 对全部五大转职普攻与 35 个本体进阶技的受击火花/星芒/冲击波屏蔽（盾卫/祭司普攻仍跳过通用剑光斩线，保留钝击辨识度）；`BodyArts` 施放恢复对应冲击波/裂地/斩击；击杀新增爆闪星芒与轻冲击波；暴击/破势伤害数字弹出缩放增强。
   - `ActorView.ts`：将敌方非破势受击从几乎不可见的 `0xfaf1df MULTIPLY` 恢复为清晰的纯白/暖白 `FILL` 受击闪白；为普通/精英血条增加延迟白黄扣血残影条；普通小怪去掉冗余 4 层黑描边，仅保留主角黑底轮廓、精英霸体金边与 Boss 二阶段红边，人物主次瞬间拉开；提高 `coversPlayer` 阈值至 `0.08` 并将遮挡剪影提亮为淡青白，避免轻微擦边就变灰糊。
   - `contactBodyInk.ts` & `CombatEffects.ts`：放大盾卫（盾面震波）、祭司（链锤重击）、刺客（双匕交叉斩）、圣骑（金枪突刺）的专属武器接触特效与辉光；`foeImpactRead.ts` 适度增强命中顿挫位移（保持单调性与 `scaleY > 0.8` 契约）。
   - `CombatEffects.ts` & `starterSwordSignatures.ts`：脚底线框圆改为缓存径向柔光环贴图；环境火星改为 18 个加法柔光精灵；柔化 `reed_wave` 不透明青色使其更接近剑气。
2. **修复战斗节奏断层**：
   - `combatBalance.ts`：连击保持窗口 `comboTimeoutSeconds` 由 `1.4s` 延长至 `2.8s`（与切房 `doorCarry: 3s` 一致）。
   - `StyleRank.ts` & `CombatSystem.ts`：保留 `repeat[0] = 72` 基线不变，为精准闪避（+50）、招架（+70）、破隙（+35）、破势（+95）、连击/精英/Boss 击杀（+30/+60/+120）增加战技评分奖励；实测同样 3 秒地窟脚本下，评分从 `30 连击 B` 跃升至 `31 连击 SSS`，守卫 `13 连击 SSS`，祭司 `6 连击 S`。
   - 普通杂兵击杀新增 `0.55s` 非觉醒技能减 CD 与 `10 气力 / 8 星辉` 返还（精英击杀保留原有 PRD `1.5s` 落露减 CD 不叠加）。
3. **修复画面/UI 明显缺陷**：
   - `vault.css` / `combat-hud.css`：桌面端 `.location-hud` 左移至 `right: 100px`，彻底解决右上角「全屏」按钮遮挡任务胶囊末尾文字的问题（含全屏切换为「退出全屏」后仍有 `5px+` 间距，与 `boss-hud`、`encounter-hud`、`Minimap` 均无重叠）。
   - `roomProps.ts` & `Scenes.ts`：Boss 房可破坏道具改为靠两侧边缘摆放的木箱并柔化接地影，去除原先悬浮在赫尔场地中央的壁灯感。

## 三、修改文件与校验

- **变更规模**：21 个源码文件，+577 / -271 行；未新增运行时依赖；未改 `ashen_oath_v2` 存档键或 `http://localhost:8080/`；未删改任何现有测试断言（0 条弱化）。
- **校验结果（最终构建 `CnVS4UK7`）**：
  - `npm run typecheck`：通过（0 错误）
  - `npm test -- --reporter=dot tests/v4 tests/v3`：**75/75 文件，592/592 测试通过**（2.30s）
  - `npm run assets:check`：通过（416 实际资源，167 图集，1412 载入帧）
  - `npm run build`：通过（208ms，`build/app/game-CnVS4UK7.js`）
  - `tests/v4/fullscreen-browser.py`：通过（`1280×720` / `1440×900` / `844×390` / `390×844` 全过）
  - `tests/v4/m1-encounters-browser.py --scene herl elite`：通过
  - 实机视觉巡检（城镇祭司 / 地窟守卫 / 地窟祭司 / 赫尔）：`ERRORS: []`，全部 HUD 重叠断言为 `False`
  - 未运行：`tests/v2/` 全量旧基线（沿用此前 `33b11a9` 报告记录的约 731 条历史失败基线）

## 四、真实截图证据

- **优化前**：赫尔（旧） · 地窟（旧）
- **优化后**：赫尔连斩（新） · 赫尔危招与布局（新） · 地窟元素 31 连 SSS（新） · 守卫盾击命中（新） · 守卫技能（新） · 祭司链锤命中（新） · 守火庭城镇 51.5 MB VRAM（新） · 双词缀精英破隙闪白（新） · 赫尔处决（新）
