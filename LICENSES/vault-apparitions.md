# 暮灯地窟 · 职业技能幻象

游戏内图集在 [assets/vault/apparitions.webp](../assets/vault/apparitions.webp)。2026-12-10 使用 OpenAI 内置 Image Gen 为本项目生成。按适用的 [OpenAI 服务条款](https://openai.com/policies/terms-of-use/) 使用生成输出。未提供任何现有商业游戏的角色或画面作为图像输入，未使用第三方游戏版权素材。

源文件为 `exec-6e127c3c-fa87-48ad-b236-9a53ba37235e.png`。保留透明通道和原 1536 × 1024 像素分辨率，编码为 WebP。图集为 3 列 2 行的 512 像素方格，按行排列圣翼、紫鸦、冰峰、狮城、熔岩、水龙。实际资源摘要见 `assets/manifest-v2.json` 中的 `vault:apparitions`。

本轮音色使用 Web Audio 在运行时合成，沿用本项目已有采样库的接触音，未加入新音频文件或第三方依赖。

## Image Gen 提示词

```text
Use case: stylized-concept. Create one landscape 3:2 transparent PNG spritesheet of SIX gorgeous original high-end hand-painted dark-fantasy 2.5D action RPG spell VFX. Exactly three equal columns and two equal rows, total 6 isolated motifs, one per square, evenly spaced centers at x=16.67%,50%,83.33%, y=25%,75%. All 6 isolated by fully transparent breathing room on all sides, nothing touching outer edges or another cell. No grid visible. These are dramatic elemental apparitions for a side-view fighting game, NOT icons, no frames, no badges, no letters, no text, no backgrounds, no characters, no hands, no scenery, no solid ground. Graphic high-contrast white-hot luminous cores, marbled painterly strokes, ornate gothic shapes, sharply tapering directional streaks, ember flecks. High saturation. Top left: luminous ivory and gold angel wings opening symmetrically from a blazing vertical sunbeam with baroque filaments, very wide. Top middle: spectral violet and black raven rushing toward the right with enormous amethyst ink-brush feathers and three purple slashes streaming back. Top right: vast blue-white glacial eruption, jagged tall translucent crystalline mountain spires pierced by brilliant cyan cracks, rising from a narrow spray of ice below. Bottom left: an arch of five towering ghostly cyan and antique bronze cathedral buttresses with a gold lion's face formed of magical light between them, like a summoned fortress, no building background. Bottom middle: molten scarlet and bright orange volcanic ground rupture, a spray of jagged obsidian spires and fiery lava blasting upward, sparks and molten falling rocks. Bottom right: translucent azure Chinese water dragon head rearing to the RIGHT from a wide sweeping crest of turquoise storm water spilling leftward with crisp fine foam. Beautiful, legible large silhouettes. Entire canvas transparent around individual sprites, no checkerboard. Colorful production sprite atlas, completely original.
```
