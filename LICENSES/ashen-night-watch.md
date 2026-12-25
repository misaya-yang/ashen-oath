# 逐夜战册与三相共鸣

本轮新增图形路径、合成音参数、程序演出由《烬誓》项目原创，按项目现有许可使用。没有导入外部角色、图层、图标、音乐或采样。

- `src/ui/armamentArt.ts` 绘制法杖、星仪、双匕、塔盾、链锤与重剑。巡火长剑沿用既有遗物图标。`src/ui/NightBoard.tsx` 绘制八类战印。
- 逐夜军阵、披挂、破阵、续章地标、武器轨迹和三相元素分别由 `src/game/vfx/` 与 `src/game/animation/frontierScenery.ts` 合成。底图、角色帧、冰晶、火焰与光照贴图复用项目原有资源，仍遵循该资源在本目录的登记。
- `src/game/audio/ThreatVoices.ts` 定义警示、出手、军团号音的音高、包络与扫频。`Soundscape.ts` 使用 Web Audio 合成。不含第三方录音或配音。
