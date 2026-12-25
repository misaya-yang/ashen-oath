# V7.4 · 赤砂铸渠和倒影剧院守将

使用内置 OpenAI ImageGen 根据文字设定绘制的两套原创新角色与动作。没有使用商业游戏或既有副将的图像。成品随本项目依现有许可条款使用和分发。烫印先生成整张动作表，再以首张图为输入请求修正透明底和冲撞帧。迟幕用首次生成的透明图。

| 地点与角色 | 画面 | 挂点 | 成品大小 |
| --- | --- | --- | ---: |
| 赤砂铸渠 · 铸伪师·烫印 | `assets/crossings/sluice.webp` | `src/game/animation/cross-sluice.json` | 241,860 B |
| 倒影剧院 · 借影伶·迟幕 | `assets/crossings/masque.webp` | `src/game/animation/cross-masque.json` | 211,922 B |

两张源图各 1448 × 1086。按实际透明轮廓分离 12 幅完整动作，忽略微量透明噪点，依据胯部和落脚位置统一等比装箱。烫印用 420 像素源格，迟幕用 428 像素源格。使用 cwebp 的质量 86、alpha 质量 100 和 method 6，输出 1280 × 960 四列三行 WebP。各格四周至少三像素完全透明，暗底合成检查无白框。

格内挂点为 `[胯部横坐标, 落脚纵坐标, 头顶纵坐标, 执柄手横坐标, 执柄手纵坐标, 武器尖端横坐标, 武器尖端纵坐标]`。以 320 × 320 的格内左上为原点，源姿态向右。头顶取实际角色高度，排除背负的钱轮和羽饰。0、1 为呼吸，2、3 为迈步，4 到 7 为蓄势、举武、挥出与落势，8 为以掌施法，9 为向前冲撞，10 为二阶段展开，11 为破势。第 8 格手和尖端改取前手腕和指尖。

## 实际提示

### 铸伪师

```text
Use case: stylized-concept. Asset: high resolution 2D game animation sprite atlas for an original dark fantasy side-view brawler. Produce one wide 4:3 transparent RGBA sheet of EXACTLY 12 separate full body drawings of the SAME character, neatly arranged FOUR across and THREE rows. Every pose faces screen RIGHT with consistent strictly side-on camera, slight front view of torso. Consistent character size, anatomy and prop size at every pose. Every drawing completely inside its own square cell, with empty transparent margin at the edges and clear gaps, no clipping of the weapon, feet or head. Full body including visible feet. No text, numbers, dividers, guide lines, watermarks, shadow, ground, scenery, smoke, glows outside the figure or speed lines. Elegant painted AA game art, strong silhouette, crisp detailed ink and textured painterly shading of forms, dramatic warm rim highlights on dark graphic materials. Distinct dynamic poses with expressive weight.
Character: Branded Mintmaster, a hulking, heavy and broad armored foundry golem of black iron, glowing molten orange furnace behind ribs of the torso, one huge antique bronze coin with square-cut middle mounted vertically behind the shoulders like a crest with clear gold edges, and short leathery apron. Heavy plated boots, dark helmet with blazing narrow orange visor pointing RIGHT. Two thick arms. Holds a single giant long-handled iron sledgehammer with bright orange brand face, a giant weapon that visibly changes position during attacks. Design original, imposing, bold, distinctive.
Row 1, four right-facing poses: A. standing menacingly with heavy hammer low in front; B. chest out exhaling with hammer slightly higher; C. wide energetic stride leading foot right, hammer tucked; D. next half-step with other leg swung forward and elbow lifted.
Row 2, dramatic SMASH sequence facing right: A. crouches, winds hammer back; B. full upright extension, hammer raised far overhead; C. explosive outward swing, hammer extended horizontally well to the RIGHT; D. deep kneel after overhead smash, hammer head planted on ground far right.
Row 3: A. spellcasting with outstretched palm to RIGHT, hammer in off hand; B. horizontal rushing shoulder tackle towards the RIGHT; C. phase change bellowing upright, the crest coin turns radiant, mighty hammer blazing raised skyward; D. staggering with buckled knees, bowed helmet to right, drops hammer to the ground.
```

### 铸伪师修正

```text
Use case: background-extraction. This is a 4 by 3 animation sprite sheet. Remove the pale white checkerboard around all twelve creatures and between all their limbs, preserve the original full-color artwork of every creature in place, create an actual transparent PNG with zero-alpha empty areas, no white pixels around silhouettes, no shadows or tiles. Keep all feet, helmets, coins and hammers intact. The leaping creature on bottom row, second column is missing his hammer; give him the exact same sledgehammer brand as his brothers, in his raised hand pointing right, completely contained within his own box. Preserve the other poses. All twelve must remain separated by clear transparent margins, each in its own square. No printed grid or text.
```

### 借影伶

```text
Use case: stylized-concept. Asset: high resolution 2D game animation sprite atlas for an original dark fantasy side-view brawler. Produce one wide 4:3 transparent RGBA sheet of EXACTLY 12 separate full body drawings of the SAME character, neatly arranged FOUR across and THREE rows. Every pose faces screen RIGHT with consistent strictly side-on camera, slight front view of torso. Consistent character size, anatomy and prop size at every pose. Every drawing completely inside its own square cell, with empty transparent margin at the edges and clear gaps, no clipping of the weapon, feet or head. Full body including visible feet. No text, numbers, dividers, guide lines, watermarks, shadow, ground, scenery, smoke, glows outside the figure or speed lines. Elegant painted AA game art, strong silhouette, crisp detailed ink and textured painterly shading of forms, dramatic warm rim highlights on dark graphic materials. Distinct dynamic poses with expressive weight.
Character: The Mirror Prima, a tall and slender adult clockwork theater ballerina in a fully covered plum-red and black antique baroque costume. Long articulated legs in black tights, pointed gold-trimmed boots, tiny brass joints, decadent torn magenta-and-maroon split tailcoat trailing behind, porcelain ivory weeping opera mask with long pointed profile facing screen RIGHT. A second small white smiling mask fixed to the back of her head, like a two-faced headdress, a curled purple feather. Holds a single large open crimson bladed folding fan with sharp gold tips in her right hand. Dramatic theatrical gestures, predatory cunning. Design original, elegant, distinctive.
Row 1, four right-facing poses: A. tall poised idle, fan lightly covering chin; B. idle relaxed, fan lowered to chest; C. poised long balletic stride to the right, cape trailing left; D. skipping step other leg bent forward in air.
Row 2, dramatic bladed fan strike sequence all face right: A. crouches, sweeping fan back towards her waist; B. arches with fan raised overhead; C. huge diagonal lunge, fan fully extended far RIGHT toward her victim; D. low sweep, planted bent knee, fan held low far forward to right after stroke.
Row 3: A. casting pose extending splayed left hand right, fan poised behind her; B. acrobatic knee-leading leap towards right, wings of tailcoat trailing; C. transformation flourish, balanced on one foot in a pirouette with fan high and tails spread into a bright red semicircle; D. defeated, buckling on one knee, hunched, mask bowed to right, bladed fan drooping to ground.
```
