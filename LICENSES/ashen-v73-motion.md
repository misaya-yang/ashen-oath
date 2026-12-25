# 《烬誓》V7.3 跑步与出招衔接图集

项目角色专用原创游戏素材，使用内置 OpenAI ImageGen 参考本仓库既有角色图集绘制。由本项目随源码与构建分发。未混入商业游戏的素材、外部角色或第三方动作包。原图集的来源与许可沿用先前登记。

| 游戏角色 | 画稿依据 | 本次交付 |
|---|---|---|
| 星契法师 | `assets/sprites_v2/mage/processed/run.png` | `assets/vault/steps/mage.webp` |
| 惩戒圣骑 | `assets/vault/actions/paladin.webp` | `assets/vault/steps/paladin.webp` |
| 幽影刺客 | `assets/vault/actions/assassin.webp` | `assets/vault/steps/assassin.webp` |
| 铁壁守卫 | `assets/vault/actions/guardian.webp` | `assets/vault/steps/guardian.webp` |
| 狂怒祭司 | `assets/vault/actions/priest.webp` | `assets/vault/steps/priest.webp` |
| 元素魔导士 | `assets/vault/actions/elementalist.webp` | `assets/vault/steps/elementalist.webp` |

## 裁切与接入

每套 4 列 3 行。前两行组成双脚交替的八张行进姿势，末行提供刹步、沉身、送出武器和收回重心四个过渡姿势。星契法师初稿有多余手臂，弃用后采用双手持杖的新画稿。沿用剑士原八张跑步图和原有举刃姿势。

原稿 1448 × 1086，每格以 362 px 为基础，四周加 9 px 透明留边。圣骑与元素魔导士末行第三格的武器向右越过分界，按轮廓重新分格。使用 Node 与 FFmpeg 读取 RGBA 数据分格、压掉透明底噪，再用 cwebp 压为 1024 × 768，质量 82，透明度质量 58。每张图集约 79 至 96 KiB。按出战角色加载。每张姿势的胯位、足底、握点、武器端点与显示高度见 `src/game/animation/strideFrames.ts`。

## 生成提示

将每个角色段替入公共提示的 `ROLE`，并附表中对应参考图。下列为采用的生成提示。

```text
Draw a NEW landscape 4:3 transparent sprite sheet, strictly 4 columns x 3 rows of 12 equal-size square cells, for a side-scrolling animation. Input is our own character design and painting reference. Preserve the character identity, proportions, detailed low-contrast painterly grimdark style, materials, costume, palette and soft top-left directional light. Plain true alpha transparency everywhere else. Each cell contains exactly one complete figure seen in profile facing RIGHT, full body, same scale, stable head height, no clipping. Centre the hips on each cell. Leave a visible gutter of empty padding between silhouettes. No shadows on ground, no weapons missing, no lines, no borders, no text, no visual effects, no detached pieces. Character = ROLE
First two rows show a classic 8 pose full RUN CYCLE moving to the right. Continuous smooth motion. Deliberate alternating legs with arms counter-swinging. Row 1 col 1 near leg reaches forward, heel lands and rear leg extends straight behind. 2 body sinks as front knee bends, rear boot kicks up behind. 3 passing position, supporting foot directly beneath hips, back knee overtakes it. 4 fully extended flying stride, near leg goes back with toe extended and far knee reaches forward. Row 2 col 1 far heel lands, near leg stretched behind. 2 far knee compresses, near boot rises high behind. 3 passing position on the far foot, near knee lifted high and forward. 4 flying stride, near boot extending forward and far leg stretching behind. Keep the torso facing right and only slightly raised during passing and flight.
Third row is a separate attack anticipation / recovery set: 1 from a run both legs brake as arms draw back, 2 crouch further into a low wound-up guard facing right, 3 planted legs and arms midway accelerating into a thrust to screen right, 4 bring the weapon down and back close into guard after a strike, feet settled. Treat all 12 images as separate animation cels, do not trace the reference poses.
```

**assassin**

The lean female assassin in a charcoal hood, dark leather and tattered oxblood half-cloak, a short silver curved dagger in each hand. Keep both knives drawn. Low agile run, cloak always trailing to screen left.

**priest**

The burly bald male priest with a dark cropped beard and layered chestnut monk robes with faded embroidered trim, both hands firmly gripping the same long-handled, heavy brass hanging censer throughout the cycle. His robe flares behind him revealing dark leather boots. Weighty controlled charge.

**guardian**

The burly greathelm guardian in dark pewter plate armour, his visor down. The same one big gothic kite shield gripped ahead to screen right in every cel. No sword. Pounding, grounded run, pumping the empty fist in counterpoint.

**mage**

The agile white-haired young sorceress wears her long white ponytail tied with a teal ribbon, dark navy tunic, white and gold leaf mantle, flowing long open teal skirt, white leggings and brown knee-high boots. In all frames retain the same long thin GOLD staff with a single bright blue suspended stone. Runs lightly in a graceful, springing stride. Maintain identical stylized hand-painted proportions to reference. No hood. Exception to counter-swing rule: BOTH hands on the staff! In all frames hold this single golden staff in two hands with elbows bent. Her hands are always gripping the staff. Exactly two arms, no other hand or fingers beyond the staff. No ground, no texture outside her silhouette, no smoke or noise. True alpha background.

**elementalist**

The elderly silver-haired woman with a loose knotted bun, her long charcoal-black floor-length robe with subtle antique gold embroidered trim. Keep her blue crystal on her dark twisted metal staff intact, angled diagonally up ahead of her, in all twelve poses. Wide sleeves and flowing charcoal cloak billow behind. Keep the same long robe length. No magical effects or sparks.

**paladin**

The athletic paladin in a white hood, antique dark steel armor, faded ivory and red tabard, the same spiked metallic halo behind his head. Same single straight silver broadsword with gold hilt kept at the ready angled forward in each frame. Never add a shield, never use a second sword.
