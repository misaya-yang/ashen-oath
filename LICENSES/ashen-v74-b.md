# 锈桅与寒翎 · V7.4 炉纹守将动作

## 来源和使用

本项目原创角色，依据本项目《烬誓》潮腹船坞和雪盲哨线的战斗主题，使用 OpenAI 内置 ImageGen 分别生成两份动作原画。两份均采用文字提示生成，未向生成器提供副将图集、第三方角色、商业游戏图片或外部素材。成品作为本项目游戏素材随源码与构建分发，按项目许可使用。没有新增外部素材许可要求。

| 角色 | 图集 | 每格挂点 | 字节 |
| --- | --- | --- | ---: |
| 吃水监·锈桅 | `assets/crossings/keel.webp` | `src/game/animation/cross-keel.json` | 230,840 |
| 盲旗手·寒翎 | `assets/crossings/whiteout.webp` | `src/game/animation/cross-whiteout.json` | 176,704 |

两张 1448 × 1086 RGBA 原画均有半透明底色。打包时按透明度与亮度恢复遮罩，按连通轮廓切出全身动作，保留同套内相对比例，用 cwebp 以质量 84、透明度质量 80 编码为 1280 × 960 WebP。每张 4 列 3 行，每格 320 × 320。第 0 至 11 格依次为立姿、俯身、跨步两格、低蓄力、高蓄力、重砸或突刺、收势、放术、冲撞、二阶段仪式、破势。坐标逐格量取，顺序为髋中心横坐标、脚底纵坐标、头顶纵坐标、出手点横纵坐标、武器末端或施法点横纵坐标。角色向右，脚底基线分别为 297 与 300。

## 原画提示

以下公共段与每个角色各自的描述拼接，一份图集一次生成，均请求透明背景。

### 公共段

```text
Production 2D game spritesheet, hand-painted high fantasy boss for an original side-scrolling action RPG. Wide landscape exactly 4:3. STRICT 4 COLUMNS × 3 ROWS of equally spaced SQUARE cells, exactly twelve complete full-body drawings of ONE identical boss in different animation key poses, transparent background PNG. Each of the 12 drawings is isolated in its own square with 6% clear air on all four sides. All figures face RIGHT in near-profile side view, 10 degrees toward viewer, feet aligned at bottom of each cell, no overlap, even scale (six heads high) and baseline, no isometric angle. No cropping any feet/weapons or edges, no environment, no panels, no words, letters, labels, frames or grids, no shadows on the floor. Keep weapons clearly held and anatomically attached, both legs visible. Epic painterly 2D dark medieval fantasy, striking high-contrast edges, clean controlled readable silhouette, strong graphic shape design with painterly light and texture, silvered highlights for clarity against dark levels. Consistent anatomy, colors, outfit, and weapon in every cell. Motion must change stance and legs dramatically, no left-facing poses.
```

### 吃水监·锈桅

```text
Character is the Drowned Harbormaster, an imposing broad-shouldered bipedal shipwreck revenant boss, heavy ancient corroded bronze and dark verdigris steel diving helmet with round glowing mint-green porthole visor facing RIGHT, oversized layered metal pauldrons encrusted with red antler coral, barnacles, frayed navy seaweed cape hanging behind toward left, huge plated iron diving boots. Wields ONE menacing compact nautical iron ship anchor as a brutal two-fluke warhammer, top-lit mint edges, wrapped chain shank grip, dark rope. Strong broad hunched posture, both arms armored. Keep anchor contained. No other weapons or creatures, no ground or water, no floating effects.
Row 1, four cells: (1) steady heavy breathing stance, anchor high beside shoulder; (2) exhale leaning forward, anchor held lower; (3) takes a stomp step right, knee raised; (4) other leg stretched marching to right, cape blowing backward.
Row 2, four cells: (1) low crouching wind-up, anchor pulled back left; (2) two arms raise anchor above head skyward, brace legs; (3) OVERHEAD DOWNWARD SMASH, body lurches forward, anchor slams ground far right, deep planted lunge; (4) low follow-through, torso dips, dragging anchor from right.
Row 3, four cells: (1) left gauntlet extended casting forward right, other hand holds anchor back; (2) lightning forward shoulder ram to right, low sprint, anchor trailing to left; (3) ultimate, head up standing legs apart, anchor and free fist thrust straight up, sea-green visor and seams blazing; (4) struck staggering backward to left, dropped arms, one knee on ground, head still facing right.
```

### 盲旗手·寒翎

```text
Character is the Blind Snow Standard-Bearer, a tall powerful avian female general with silver-white long windswept ponytail, black blindfold across eyes, small crown of steel feather-blades, pale chin, fantastic single pair swept-back feathered white wings, intricate midnight navy and silver scale armour, plated boots, pale gold trim, ice-blue scarf. Wields a single two-handed halberd made of black metal, silver crescent axe blade on spear tip, a short vivid turquoise-blue silk pennant streams left just behind the blade. The wings are folded toward the left in normal poses. Spear at a diagonal. Handle and tip fully visible inside each cell. Distinct blindfold and flowing blue pennant in all frames. No other weapons or figures. No ground or snow and no aura.
Row 1 four cells: (1) standing at attention in profile, halberd pointed up to right; (2) exhale, bent knees and weapon halfway lowered; (3) forward step right, leading knee up and flag trailing; (4) wide stride to right, other foot forward, halberd low aimed forward.
Row 2 four cells: (1) wide crouch, coiled to strike, halberd retracted; (2) weapon lifted overhead, wings unfurl in wind-up; (3) EXTENDED SPEAR THRUST HORIZONTAL TO RIGHT, very deep rightward lunge; (4) follow-through low crouch with halberd swept down to right.
Row 3 four cells: (1) one palm extended forward to right to cast, halberd upright in other hand; (2) airborne dashing right, knees bent, wings swept back, weapon ready; (3) ultimate, frontal three-quarter facing RIGHT, wings spread wide, halberd overhead raised in salute; (4) taking a hit, staggering backward with left knee down, halberd slanted forward braces body.
```
