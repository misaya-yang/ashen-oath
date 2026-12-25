# V7.4 · 蜡巢主与逆时吏

使用 OpenAI 内置 ImageGen 按下方文字分别生成两套透明原画，每套 1448 × 1086 像素。首领设计来自本项目原创的蜂场与钟楼故事。生成时未导入副将图集、外部游戏角色、第三方图像或动作包。成品作为项目原创游戏资源随本仓库及游戏构建使用和分发，依项目现有许可管理。

| 区域与角色 | 透明 WebP | 锚点记录 | 文件大小 |
| --- | --- | --- | ---: |
| 蜜烬蜂场 · 蜡巢主金琥 | `assets/crossings/comb.webp` | `src/game/animation/cross-comb.json` | 183,966 B |
| 逆摆钟楼 · 逆时吏迟枢 | `assets/crossings/pendulum.webp` | `src/game/animation/cross-pendulum.json` | 238,876 B |

## 分帧与特效挂点

每套 4 列 3 行，每格 320 × 320。按八邻域透明度连通分量提取 12 个主轮廓，保留越过原分界线的蜂刺与摆锤，不纳入分离的小噪点。两套各自统一缩放比例，金琥按每格 452 像素宽的底板排布，迟枢按 416 像素宽排布。交付用 cwebp 压制为 1280 × 960，质量 84、透明度质量 76。

前四格为静息与迈步，中四格为蓄力、举武、送出和收势，末四格为施法、冲撞、仪式和破势。方向均以朝右为正。逐格按 320 像素局部坐标记录胯位 X、触地 Y、头顶 Y、握点 XY 和发力点 XY。金琥的飞冲、展翅姿势以尾尖对齐地面，发力点取蜂刺尖。迟枢头顶按兜帽确定，背轮高于头顶，发力点取摆锤圆心。压制后解码复核，24 格的握点与发力点均在实体轮廓内。

## 最终生成提示

### 金琥

```text
Production sprite atlas for an original dark fantasy 2.5D hand-painted action RPG. LANDSCAPE 4:3 exact grid of FOUR columns by THREE rows (12 equal square tiles) on a genuinely TRANSPARENT background. Draw the SAME one entire huge boss in each tile, complete, right-facing profile view with its weapon pointing right. Absolutely no contact between tiles. Each full figure occupies about 80% of its square, silhouette spaced apart with generous clear margins on ALL sides. No cropped weapon tips or wings touching another tile. Identical apparent scale, left-to-right animation. Highly crafted, majestic, frightening and tactile. Detailed, sharply painted semi-realistic grotesque shapes, weathered materials catching soft cool light above left and amber highlights, strong hand-inked silhouette readable at small size. No UI, no label, no backdrop, no floor shadows, no border or white matte, no illustration effects, no text, no extra pixels or loose glowing particles. No energy trails or spells. Only the actual body and its attached weapon. Maintain correct anatomy, one weapon, well-articulated high amplitude animation poses.
A towering, sinister WAX HIVE MONARCH. A bee queen insectoid armored biped, non-human. Tall thin crown made of 3 amber-glass shards fused to black wasp helmet, narrow luminous gold compound eyes, high hunched spiked pauldrons made of black chitin lined in amber. Narrow waist, regal layered black and ochre wasp-striped abdomen projecting backwards like a train of armor and 2 long translucent amber insect wings swept back. Two strong clawed legs. TWO arms. Her weapon is a long bright golden stinger-lance growing straight from the armored RIGHT forearm. Warm honey yellow and black palette. The wings and abdomen fold as she moves so the full sprite fits in each tile.
ROW ONE left to right: (1) signature standing poised, stinger lowered at a diagonal to the right, alert with folded wings. (2) standing breathing in, wings slightly raised, stinger higher. (3) lunging stride right, front leg outstretched, leaning forward. (4) fast passing step right, opposite leading knee tucked up high, folded lance.
ROW TWO: (5) braced low crouch drawing forearm back to charge. (6) arched back, lifting stinger high over head in a huge windup. (7) front knee bent, entire body lunging horizontally, stinger thrust straight and far to the right. (8) completing downward sweep to the right, tip near ground, crouching, wings up.
ROW THREE: (9) leg braced, free claw palm extended to cast, stinger lifted upward. (10) airborne horizontal tackle diving right with legs folded and stinger extended, wings raised. (11) airborne full ascension, wings dramatically spread, arms and stinger raised high to invoke her ultimate ritual. (12) collapsed in exhaustion to one knee, hunched head lowered, stinger arm down, wings drooping.
```

### 迟枢

```text
Production sprite atlas for an original dark fantasy 2.5D hand-painted action RPG. LANDSCAPE 4:3 exact grid of FOUR columns by THREE rows (12 equal square tiles) on a genuinely TRANSPARENT background. Draw the SAME one entire huge boss in each tile, complete, right-facing profile view with its weapon pointing right. Absolutely no contact between tiles. Each full figure occupies about 80% of its square, silhouette spaced apart with generous clear margins on ALL sides. No cropped weapon tips or wings touching another tile. Identical apparent scale, left-to-right animation. Highly crafted, majestic, frightening and tactile. Detailed, sharply painted semi-realistic grotesque shapes, weathered materials catching soft cool light above left and amber highlights, strong hand-inked silhouette readable at small size. No UI, no label, no backdrop, no floor shadows, no border or white matte, no illustration effects, no text, no extra pixels or loose glowing particles. No energy trails or spells. Only the actual body and its attached weapon. Maintain correct anatomy, one weapon, well-articulated high amplitude animation poses.
A gigantic bronze clockwork abbey automaton, the gothic bell tower WARDEN OF BACKWARDS HOURS. A massive broad-shouldered brass and iron monk golem. Deep blue-black hood, shadowed empty face with TWO piercing ice-blue eye glints, a solemn engraved iron faceplate. A huge single radial antique gold CLOCK GEAR, ornate spoked wheel, copper gears and clock hands, bolted upright to his bowed back like a mechanical halo. Heavy indigo robes with strips of brass embroidery, worn brass armored shoulders, huge forearms and heavy visible sabatons. Two arms. Two legs. ALWAYS gripping the same large blunt steel hammer like a monumental CLOCK PENDULUM, with one long brass handle terminating in a circular brass pendulum disk head containing a turquoise gem. The pendulum hammer head is separate from the back wheel and it is clearly visible to the right of the body. Weathered gold, heavy bronze and faded deep navy, cyan glints.
ROW ONE left to right: (1) standing guard, head bowed slightly, disk hammer lowered at diagonal to the right. (2) breathing in lifting head and slightly raising the weapon. (3) giant forward lumbering stride right, far foot up, starts shouldering hammer. (4) second stride right, weight on opposite leg, forward knee raised, hammer close.
ROW TWO: (5) brace, crouch low tugging hammer back into windup. (6) heave massive disk hammer high overhead with both hands, arch backwards. (7) long horizontal strike lunging hard to the right, the hammer extending as far to the right as possible inside the cell. (8) follow through exhausting overhead downward bash with hammer head planted on floor to right, torso very low.
ROW THREE: (9) one armored palm outstretched toward right commanding a stop, hammer resting obliquely. (10) aggressive shoulder charge sprint to the right with weapon held tight, head down. (11) grand ultimate power pose fully upright, both arms raised above head presenting the huge clock scepter to heaven, back wheel expanded. (12) staggered on one knee, head bowed low, leaning on weapon on floor.
```
