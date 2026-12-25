# 烬誓选人预览图

2026-12-18。所有 `assets/muster/*.webp` 由 `tools/pack-muster.mjs` 从本仓库原图离线缩放转码，沿用原图的来源与许可。没有新增外部素材。

- 7 张 `face-*` 来自 `assets/vault/busts/`，见 [职业半身像登记](vault-profession-busts.md)。
- 7 张 `cutin-*` 和 40 张职业图标的原图分别在 `assets/overhaul/` 和 `assets/skills/vault/`，见 [职业原画与图标登记](agy-combat-overhaul-art.md)。
- 31 张基础招式图标缩自 `assets/skills/`，见 [项目美术登记](Ashen-Oath-V3-art-provenance.txt)。

在 `assets/manifest-v2.json` 中从预览图的 key 去掉 `muster:` 即对应原始记录。离线使用 libwebp 的 cwebp 编码，应用不分发编码工具。选人徽记、轨迹、锁链与回程灯使用项目原创 SVG、CSS 和 Phaser 绘制。新增声音由 Web Audio 合成并混合项目原有的 CC0 命中音源，见 [Kenney Impact Sounds](Kenney-Impact-Sounds-CC0.txt)。
