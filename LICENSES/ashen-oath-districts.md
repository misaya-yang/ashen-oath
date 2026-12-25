# 六区来信与职业武器绘制

本轮新增图形在项目内绘制，遵循本项目原有授权。没有引入第三方图标、图片、角色、音频、字体或运行时代码包。

- `src/ui/techniqueIcons.ts` 的七款武器、运动纹样和装配印记，`HeroHall.tsx` 与 `RegionAtlas.tsx` 的徽记和路线，均为本作原创 SVG 路径。浏览器在需要时生成技能标记。
- `src/game/animation/frontierScenery.ts` 用既有场景原画和 Canvas 绘制 18 座地下城的地标。城中手艺物、盾沿、锁链、首领预警与终击按位置实时绘制，相关模块位于 `src/game/scenes/returneeStalls.ts` 和 `src/game/vfx/`。
- 职业肖像、城镇人物、地窟素材和受击音效均复用原项目的已登记素材。相应许可见本目录既有登记。本轮没有新增图集文件或录音。
