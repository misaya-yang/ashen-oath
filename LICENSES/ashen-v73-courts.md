# V7.3 炉纹远征首领战场原画

六张画面均为《烬誓：无王之环》通过内置 OpenAI ImageGen 新生成的场景美术。每幅独立生成一次，仅以文字为输入。构图时对照本仓库已有的夜军主战场和主线决战图。未导入第三方游戏画面、商标或角色。成品随本项目依现有许可条款使用和分发。

源图为 1774 × 887 PNG。成品保留原始尺寸，以 `cwebp -q 80 -m 6 -mt -sharp_yuv` 转为不透明 WebP。共 874,124 字节。地平线为原图从上往下的像素坐标，依据地坪交界处的画面和逐行色差确定。游戏按房间加载，地坪与远景分层跟随镜头。

| 首领战场 | 文件 | 地平线 | 字节 |
| --- | --- | ---: | ---: |
| 蜜烬蜂场 | `assets/v7/court-comb.webp` | 416 | 162,234 |
| 逆摆钟楼 | `assets/v7/court-pendulum.webp` | 441 | 147,768 |
| 潮腹船坞 | `assets/v7/court-keel.webp` | 434 | 140,840 |
| 雪盲哨线 | `assets/v7/court-whiteout.webp` | 448 | 123,738 |
| 赤砂铸渠 | `assets/v7/court-sluice.webp` | 449 | 158,076 |
| 倒影剧院 | `assets/v7/court-masque.webp` | 453 | 141,468 |

## 最终提示集

各图使用下列共用描述，换行后附上对应场景的独立描述。

Create one bespoke, horizontal **2:1 wide full-bleed landscape background painting** for an original 2.5D side-scrolling fantasy action RPG boss arena. An EMPTY stage viewed straight on from across its broad side, slightly elevated like painted theatre scenery, no tilt. Strong hand-painted dark fantasy oil illustration, richly layered atmospheric depth, arresting silhouette, sophisticated brush texture, crafted materials and moody soft chiaroscuro. This must be a functional game backdrop. The lower 54 percent of this painting, across the ENTIRE width, is one huge very open, flat, medium-dark, low-contrast weathered floor, subtle texture in lateral strokes and faint pools of reflected color. Its far edge is a straight horizontal seam just above the middle of the image. No obstructions at all on this ground, no designs, no high-contrast lines, no foreground framing. The upper 46 percent contains all the detailed landmarks, light and drama, distant so they never touch the foreground. No characters, enemies, figures, creatures, HUD, lettering, numbers, graphic border, grids, logos or watermark.

### 蜜烬蜂场

Cinder Apiary. A black forest at blue dusk. Above the far edge of the floor ancient charred trees arc together in an immense hooked bower, holding a huge irregular jewel of translucent golden honeycomb whose broken wax cells sag with glowing hot honey. Delicate streams down distant roots. Deep teal smoke, dusky distant blue mist glowing through trunks, tiny amber embers. Rich burnt umber, gold, charcoal and pine. Floor is the ash dark compacted stone and earth of an abandoned forecourt, faint dull waxy reflections.

### 逆摆钟楼

Reverse Bell Tower. An open, impossibly high copper belfry over a night city of blue gothic spires. A giant tapered golden pendulum suspended from a diagonal brass shaft swings left through partly visible tarnished filigree gear trains, chipped bronze bells and raised vaulted arches, silhouetted before a remote lapis dusk sky seen through soaring arched windows. Cool shafts of light cut through peacock-blue haze and fine dust, glimmers on carved warm brass. Floor of worn dark blue slate with subtle seams and warm brass reflections.

### 潮腹船坞

The Drowned Shipyard. In wan green moonlight a gigantic wrecked ship hangs on its side above a misty tidal dock, its crescent ribs and thick dripping keel exposed in silhouette against a radiant turquoise sea-cave opening. Tattered sails and baroque carved timber hook upward. Huge rust chains anchored into high stone arches, thin waterfalls in the far distance and a few tiny warm ship lanterns. Strong sense of scale, salt verdigris and muted sea-green light. Floor is broad nearly seamless, very dark, wet old oak planking running sideways weathered like stone, faint teal glints.

### 雪盲哨线

The Blind Beacon. An immense overcast mountain panorama above the timberline. An ancient basalt fort split by a glacier; its broken stone viaduct ends in open air above a ravine to the left; a towering signal brazier on the right burns a single vivid orange flame through blue snow squalls, torn scarlet ribbons stream in the wind. Gigantic craggy peaks ghost through softly luminous cloud with narrow red afterglow. Cold powder blue and charcoal with orange-red sparks. Floor is an unobstructed dark bluish glacier rock shelf burnished smooth, scattered restrained horizontal wisps of frost.

### 赤砂铸渠

The Vermilion Sluice. Ancient volcanic bronze foundry opens on a landscape of smoking furnace stacks. Colossal dark stone sluice gates with red pottery channels pour molten copper in three unequal arcing falls into a sunken pit beyond the stage, an immense heavy toothed mill wheel on the left cuts off at the very top, suspended troughs feed the foundry, bright concentrated molten sunlight, sparks, brass pipes and smoky violet shadows. Rich oxblood, deep umber, bright orange and tarnished copper. Floor is a flat soot-dark basalt casting yard with dim bronze reflected gleam, NO lava on the ground.

### 倒影剧院

The Mirror Opera. A grand abandoned baroque opera house. Through voluminous torn plum velvet curtains, tiers of delicate blackened gold boxes recede in half-light. Several enormous cracked silver looking-glasses with elaborate rococo frames are suspended at odd angles behind the empty stage, reflecting an impossible pale violet moonlit sky instead of the auditorium. A softly lit crystal chandelier high to one side, muted amethyst light, velvet wine and faded antique gold. Dark polished ebony stage floor with faint diffuse lavender reflections, NO sharp mirror images on floor.

## 战术机关

`assets/v7/props-atlas.webp` 维持 1280 × 512，按五列两行保存 256 × 256 的十个格子。使用内置 OpenAI ImageGen 分别以透明背景生成三幅原创场景道具，依宽高比缩放后更换原图集的第 0 至 2 格。有效底缘在格内 y = 251，透明边距为接地阴影和相邻帧采样保留余地。最终以 `cwebp -lossless -z 8 -exact` 打包，527,500 字节。用 `dwebp` 解码新旧图集后逐像素比对，第 3 至 9 格的四个通道均保持不变。保留部分的来源见 [V7-M3 场景与道具](ashen-v7-m3-art.md)。

三幅新增图与上述战场原画同样随项目使用和分发。以下是每次生成的共用提示和换行后追加的场景描述。

Use case: stylized-concept. A single isolated, full body, transparent cutout environment prop used in a premium original dark medieval fantasy side-scrolling RPG with semi-realistic hand painted detailed oil illustration. Near-front view looking slightly down so just a little of the top can be seen. Strong graphic silhouette and big planes that remain immediately legible EVEN AT 60 PIXELS TALL. Single coherent solid object, centered, filling a square canvas with a small margin around the entire silhouette. Chipped textures, deep warm directional light from upper left, subtle painterly edge lighting and inky shadows on bottom right, ancient craftsmanship. No text, no numbers or lettering, no outline, no frame, no stock icon badge, no emblems, no background glow, no surrounding atmosphere. No ground plane or landscape, no characters, no checker pattern. Fully transparent outside the silhouette.

### 第 0 格 · 爆炭桶（cask）

One explosive cinder cask, a stout cylinder made of individually curved, scorched dark umber oak staves. Tightly bound by three thick blackened medieval iron hoops with chunky bronze rivets. Fiery orange veins of light leaking through broken vertical seams. Overflowing with incandescent orange coals, one small bold amber flame curling above. The glowing coals and brightest gold rub on rivets contrast the charcoal wood. Flat grounded base.

### 第 1 格 · 霜柱（frost_pillar）

One compact thrusting cluster of three overlapping giant pale cyan ice crystals as a tactical frost column. Natural asymmetrically shattered translucent blue glacier ice with bright icy white tips. Central jagged shard tapers to a very sharp slightly slanted tip, with shorter splintered shards on each side; triangular silhouette, altogether about 1.5 times as high as wide. Fine branching silver fractures inside the brilliant deep blue crystal and some frost on the edges. Low broken ancient iron mounting ring partially buried under ice chips at the base. No floating splinters, no other objects, no architecture.

### 第 2 格 · 吊钟（bell_post）

One ancient low wooden bell stand. A large rich warm gold weathered bronze bell with a heavy flared lip and dark hanging clapper, a narrow ornamental raised band of curling relief near the lip, hanging from a short iron chain below a thick blackened oak crossbeam. A stout carved timber post at the LEFT and RIGHT supports the beam with muted bronze brackets. A few short small faded crimson cloth ribbons tied to the top left join. Bell occupies most of the display, hanging in the central opening large enough to strike. Front view. Old-fashioned, charming yet somber, physically grounded footings on both posts.
