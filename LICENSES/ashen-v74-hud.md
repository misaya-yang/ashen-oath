# V7.4 · 战斗栏冷启动图像

本轮未新增外部画稿、图标或字体。沿用[原画来源与授权](Ashen-Oath-V3-art-provenance.txt)及[名册预览图登记](muster-previews.md)。`assets/muster/art-*.webp` 中新增 29 张 64×64 的 WebP 缩略图，均从同名 `assets/skills/<名称>.webp` 按 `tools/pack-muster.mjs` 的既有 cwebp 配置离线缩放，合计 48,350 字节。未替换原图。

新增名称为 ash_carpet、bell_counter、deep_well、ember_lance、ember_memory、ember_orb、frost_storm、grave_dive、hoarfrost_ward、last_warmth、living_ember、long_breath、lucid_rune、meridian、moon_thrust、moon_tide、orbit_ward、shore_break、sky_pin、slipstream、star_cage、stillwinter、storm_cadence、storm_lance、sun_fall、sword_comet、sword_recall、thunder_ring、winding_breath。

`assets/muster/face-*.webp`、`assets/icon-flask.webp`、地窟职业图标沿用本仓库既有资源。名册和战斗栏共用 136×136 小像，剧情继续使用原尺幅。每个角色的共用图案、职业图案与可学习招式随各自的独立代码块载入。变更技能库或图标映射后可运行 `node tools/pack-muster.mjs --index-only` 仅重建 `src/ui/artPacks/` 中的引入列表。修改图像时按项目规范执行完整转码和清单校验。
