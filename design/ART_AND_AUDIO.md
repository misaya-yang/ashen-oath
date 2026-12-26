# 2.0 资源与生产说明

## V7.6 · 第二百人

桑九的四表情半身像和独立步行图集、夜渡与早市两张同机位插画、可敲响的旧铜渡铃均为本项目原创新作。五个 WebP 共 672,044 B，`assets/v7` 的 WebP 合计 4,007,612 B。详见[图像来源、尺寸与许可](../LICENSES/ashen-v76-river.md)。

末渡护送使用 `npc:sangjiu`，站立为第 0 帧，行进按实际位移切换 1、2、3、2，停步、遇阻与到岸后收步。画面复用自有夜渡水面和渡船、卷盘、炭窑、书案与灯具。岸线只在入场时绘制，机关按可用状态亮起。风箱、绷绳、三响配重与锻件使用 Soundscape 原生合成音效和既有混音开关。

夜渡画面把两人留在画面两侧，船和红布结留在中央。晨景在打开交班簿时才加载。铜铃只在敲铃或赴约的原房与实际需要铜铃的救援房加载，`riverBell.ts` 以原图上的铜轴为中心摆动钟身，木柱与底座保持静止。只在场上确认新回复后发出两短一长的应声，使用 `Soundscape` 的效果音通道和本地合成，沿用静音与音效音量设置。没有新增音乐。

## V7.5 · 首屏字体

Ashen Serif 由本地 `assets/ashen-serif.woff` 分为 12 个 WOFF2，见[字体授权和复跑步骤](../LICENSES/README.md)。`src/ui/ashen-fonts.css` 按字符范围选择字库。默认新角色名册使用的 `ashen-hall.woff2` 为 38,448 B，选其他职业、读取房名或转场时按需加载对应分包。12 个分包共 723,756 B，覆盖原有 1,584 个码点，保留 821,088 B 的原 WOFF 供不支持 WOFF2 或分包载入失败时回退。超出原字集的文字仍沿用原有系统字体栈。

## V7.4 炉纹守将和战斗图标

- 内置 OpenAI ImageGen 按本项目设定绘制六张独立透明动作表。每张 1280 × 960，4 列 3 行，共 72 格。逐格整理轮廓与挂点，按动作进度、实际移动和阶段状态选帧。来源、生成提示和许可见[金琥与迟枢](../LICENSES/ashen-v74-a.md)、[锈桅与寒翎](../LICENSES/ashen-v74-b.md)、[烫印与迟幕](../LICENSES/ashen-v74-c.md)。[实机出手序列](playtest/v7/V7.4/boss-final.webp)来自游戏画面。
- 七职按需载入对应战斗图像。补入 29 张由现有技能画稿缩制的预览，详见[图标与小像登记](../LICENSES/ashen-v74-hud.md)。此次没有新增音频。

## 初版资源说明

当前画面由 Phaser WebGL 原生精灵、图集、Graphics、粒子与局部 Shader 渲染，音频由接入 Phaser 主输出的 WebAudio 合成。已从最新项目继承可用原创原画；本轮分层关节和关键姿势烘焙两职业及敌人动作，另通过内置图像生成器制作了四个互动道具。没有导入商业参考游戏的角色、背景、音频或影片帧。

详见 ../docs/v2/04-animation-vfx-audio.md。资源内容与帧映射以 ../assets/manifest-v2.json、../src/game/animation/hero-data.json、motion-data.json 为准；生成工具保存在 ../tools/。逐帧烘焙是分层原画与人工关键姿势，不宣称全套手绘逐帧原动画。前景遮挡掩码在构建时由原图 alpha 生成，运行时不回读画布。

完整正式路线原片不含系统音频。声音证据为浏览器 WebAudio 母线单独采集的 material-sounds.webm，不能把它称为外置扬声器听感评测。

Phaser、React 与 ReactDOM 许可证保存在 ../LICENSES/。离线字体保留原有 OFL 许可。下文为之前的素材来源与制作记录，涉及旧 Canvas 的描述仅属于旧引擎。

---

# 《烬誓：无王之环》美术与声音

## 资产来源与实现

本项目的标题、七地远景、结局、英雄动作、六位执誓者、人物肖像、技能图标与六类敌人均为本次使用内置图像生成工具生成的图像。没有使用《地下城与勇士》或《艾尔登法环》的现成图片、角色、音乐、字体或界面素材。

使用统一的深蓝黑阴影、旧金高光、绯红披风、冷色魂光与厚涂材质。所有运行时资源都已放入 `assets/`，无远程地址、模型请求或 CDN 依赖。

- `title-hd.webp`：完整高清标题画，左侧低对比暗区留给中文标题，右侧为巡烬者、断环与废都。
- `bg-*-hd.webp`：七个区域的 768×512 远景。引擎叠加近景、地面、环境粒子与独立视差。
- `ending-hd.webp`：黎明与断冠的结局画。
- `hero-{idle,run1,run2,windup,attack,jump}.png`：六个状态的透明人物图，统一 512×512 单元。
- `boss-*.png`：六种完全不同的执誓者透明立绘。
- `npc-*.webp`：守火人、铁匠、剑师、行商、寻名者与旅人肖像。
- `icon-*.webp`：旧版十六张绘画技能与圣瓶图标（1.2 技能书使用下述六十枚独立图标）。
- `enemy-{melee,ranged,shield,charger,caster,flier}.png`：剑卒、弓手、盾骑、四足兽、司祭与翼蛾。
- `gameplay-concept.webp`：开发时采用的画面构图参考，属于概念稿，非运行截图。

`js/art.js` 提供唯一资源映射。`GameArt.allPaths()` 返回去重后的引用路径，可用于检查漏图。

## 生成提示词设计

### 标题

Production TITLE SCREEN KEY ART for a hand-painted 2D dark fantasy action RPG. Cinematic wide composition. Right side: a lone hooded knight in scorched charcoal armor with a long dark crimson scarf and a slim ember-gold sword stands on a broken stone bridge. Behind the knight, an enormous fractured golden halo partially eclipses a cold moon above a ruined Gothic kingdom. The left 40 percent is quiet dark navy fog reserved for Chinese typography. Rich oil-paint illustration, intricate stone and metal, melancholy, sweeping scale, gold rimlight. No text, no UI, no logos.

### 环境

Production environment atlas in a precise equal grid. Premium painterly dark fantasy, intricate weathered architecture, layered atmospheric depth, low-contrast traversable foreground. Separate panels: sacred golden sanctuary; charred forest in crimson fog; moonlit Gothic bell graveyard; drowned turquoise city; snow-covered giant skeleton under aurora; volcanic sun forge; cosmic throne beneath broken gold rings; healing dawn with a broken crown. No characters, text, labels or UI.

### 英雄与执誓者

Transparent full-body side-view game sprite atlas with equal cells and generous empty margins. The hero wears charcoal armor, a hood and a crimson scarf, holding a narrow golden sword. The bosses are an antlered root guardian, a bell-headed saint, a drowned moon queen, a frost-bone king, a volcanic lion, and an uncrowned cosmic monarch. Strong differing silhouettes, aged materials, cold ghostlight, full weapons and feet visible, no background, no text.

### 英雄动作

Six separate poses of the same right-facing hooded knight, in a precise 3×2 grid: idle, first running stride, alternate running stride, attack wind-up, horizontal slash, airborne overhead strike. Identical equipment and body proportions, genuine alpha background, clear silhouettes, no labels.

### 肖像

Six waist-up painted portraits with consistent deep navy backgrounds and warm gold rimlight: silver-haired blindfolded firekeeper with flame; elderly bearded smith; scarred sword mentor; bird-mask merchant; lantern-carrying scholar; wounded young knight. Premium painterly dark fantasy, serious faces, no lettering.

### 技能

Sixteen separate square painted icons in a precise 4×4 atlas, aged-gold frames and dark navy backgrounds: crescent slash, rising sword, crimson dash, meteor blade, parry shield, fire rune, lunar spear, healing hands, shadow blades, frost storm, broken chains, fractured gold halo, steel swords, stamina leaf, armored heart, sacred flask. Every emblem readable at small size. No text.

### 普通敌人

Six isolated left-facing enemies, full body, genuine transparent background: thin undead sword soldier; crouching archer pulling a bow; broad knight behind huge kite shield; armored four-legged charging boar-wolf; tall levitating priest with lantern staff; wide-winged spectral moth. Dramatically different anatomy, equipment, stance and silhouette; equal cells, clean margins, no ground or text.

## 裁切与透明度检查

图集使用 Pillow 按等分单元裁切。人物保留真实 alpha；检查了暗色底图复合效果以排除白边与背景贴片。英雄动作保持统一单元尺寸，避免不同帧自动紧裁造成尺度变化。肖像和图标缩至运行尺寸；背景转换为高质量 WebP。

## 程序音乐与音效

`js/fx.js` 提供 `GameAudio` 与 `GameFX`。

七个区域分别使用不同的基音、音阶片段、节奏和合成音色；持续低音与延迟构成空间感。首领战会加快节奏并引入低鼓。挥剑、受击、弹反、破势、翻滚、跳跃、圣瓶、学习、咆哮、死亡、拾取与觉醒均为 Web Audio 实时合成，不需要音频文件或网络。

音频只在用户开始游戏的操作后启动，避免浏览器自动播放限制。音量经主增益与动态压缩器控制；暂停菜单可以关闭声音。

Canvas 粒子覆盖剑弧、火星、冲击环、弹反星芒、治疗微光、烟雾与浮动伤害。粒子有寿命并设总量上限，绘制恢复 Canvas 状态，防止混合模式污染后续界面。

## 环境绘制增强

`js/render-art.js` 在核心引擎之后加载，仅扩展资源和画面，不改动战斗或碰撞。背景使用原绘画资产的慢速视差；中景废墟道具使用独立速度；近景道具与粒子使用更快速度。地面使用本次生成的四种石地、焦土、湿石和冰雪纹理，并在远端渐隐衔接。六组透明环境道具包含墓碑、枯根、石柱、水边草木、赐火盆和铁栅，关卡按题材组合。

守火庭里的五位人物也使用本次生成的完整透明站姿，角色脚底锚定既有交互坐标。游戏内出现的六位人物肖像与全身图采用同一服装与身份设计。

新增文件：`ground-*.webp`、`prop-*.png`、`npcbody-*.png`。这些图像都已经登记到 `GameArt.allPaths()`。

## 1.2 双职业扩充

新增星契法师：银发、象牙色衣裙、青蓝飘带与旧金星环，使用独立透明立绘、肖像、职业选择图与七个动作状态。技能图标为两张统一风格生成图集拆分而来的六十张独立 WebP；法术图集提供冰棱、火纹、剑体、雷纹、星环与空间门等绘画材料。

- `assets/characters/`：双职业选择画、肖像、法师立绘与六个补充动作；法师总计七种姿态。
- `assets/skills/`：60 枚独立技能图标，按技能 ID 命名。
- `assets/spells/materials.webp`：16 单元法术材质图集。
- `js/spell-renderer.js`：以实际技能事件、弹道、目标点与伤害节拍构建的魔法、御剑和机关绘制。
- `js/combat-visuals.js`：剑士步伐、重心、双臂、剑尖轨迹与命中演出。

剑气离开角色并沿真实判定飞行，雷链按实际受击目标连线，延时冰棱与陨星在逻辑目标点爆发。定点法阵与可移动的角色分开更新。长夜雪庭的钟盘表示持续霜域与减速，不会暂停全局时间。根结使用绘画根须、金色核心、真实生命条与连接首领的脉动根线。

六个首领地标按同一纵深距离度量绘制：圆形在地面投影为纵向压缩的椭圆，环、线与通道的边界对应逻辑伤害范围。安全用青色虚线，危险用红色边缘，机关用金色。危险边缘在玩家大招之后再次绘制。

新增音色按剑波、冰裂、雷击、法阵与落星区分。OfflineAudioContext 验证六个代表性事件具有非零且不同的输出；此为信号验证，不代表主观听感评分。


## v3 M1 战斗采样

下列原始 Ogg 来自 Kenney（CC0 1.0），不改采样数据。骨响以瓷片的干裂声模拟，灵体用钟体共鸣，挥刀层取切削/抽刀作 Foley；均不声称为真实武器或人体录音。原包授权另见 `LICENSES/Kenney-Impact-Sounds-CC0.txt` 与 `LICENSES/Kenney-RPG-Audio-CC0.txt`。

| 文件（`assets/audio/sfx/`） | 用途 | 作者、来源、许可证 |
|---|---|---|
| `knifeSlice.ogg` | swing | Kenney，[原包](https://kenney.nl/assets/rpg-audio)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `knifeSlice2.ogg` | swing | Kenney，[原包](https://kenney.nl/assets/rpg-audio)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `drawKnife1.ogg` | swing | Kenney，[原包](https://kenney.nl/assets/rpg-audio)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_medium_000.ogg` | body | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_medium_001.ogg` | body | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_medium_002.ogg` | body | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactSoft_medium_000.ogg` | flesh | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactSoft_medium_001.ogg` | flesh | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactSoft_medium_002.ogg` | flesh | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPlate_light_000.ogg` | bone | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPlate_light_001.ogg` | bone | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPlate_light_002.ogg` | bone | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactWood_medium_000.ogg` | wood | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactWood_medium_001.ogg` | wood | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactWood_medium_002.ogg` | wood | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactMetal_medium_000.ogg` | metal | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactMetal_medium_001.ogg` | metal | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactMetal_medium_002.ogg` | metal | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactBell_heavy_000.ogg` | spirit | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactBell_heavy_001.ogg` | spirit | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactBell_heavy_002.ogg` | spirit | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_heavy_000.ogg` | weight | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_heavy_001.ogg` | weight | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `impactPunch_heavy_002.ogg` | weight | Kenney，[原包](https://kenney.nl/assets/impact-sounds)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

## v3 原创动作图
使用本项目已有女剑士与赫尔侧身待机第一帧作为两张固定参考，以 OpenAI 图像生成分别制作动作姿势表；未使用外部游戏角色或资源。透明底、轮廓/武器跨格、坐标及脚底对齐均逐动作检查。仅合格姿势进入 `assets/sprites_v3/raw`，另见 `LICENSES/Ashen-Oath-V3-art-provenance.txt`。重烘资源：`python3 tools/pack-v3-sprites.py`（仅开发需 Pillow），再按 README 刷新清单与浏览器遮挡表。两份不透明的赫尔换相原稿未采用，现有换相姿势保留。

赫尔的二阶段换相使用三张独立新姿势，分别为抱胸压低、仰头咆哮、垂锯立稳。连枷前两拍增加预备、横抡、回扫三个姿势，沿用原本的命中时间。以上由 ImageGen 以仓库中赫尔的原创姿势为参考生成，按轮廓分割、清除透明底噪并对齐双脚及手、锯尖锚点。来源见 LICENSES/Ashen-Oath-V3-art-provenance.txt。

### 轮壁飞盾

铁壁守卫的轮壁飞盾使用内置 Image Gen 制作的原创哥特式铜盾透明 WebP。盾体显示在实际投射物的位置，出手与回收共用精灵，回程以浅金尾迹区分。关闭友方特效时盾体仍然可见。生成提示词与许可记录见 [轮壁飞盾素材许可](../LICENSES/vault-flying-shield.md)。

### 五职业半身像

`assets/vault/busts/` 内的五张 448 × 448 半身像，以项目所用全身像为造型参考，分别为惩戒圣骑、幽影刺客、铁壁守卫、狂怒祭司与元素魔导士。统一面部尺度并保留头部周围暗色空间，以适配选角、传承、HUD 圆形徽章和觉醒特写。详见 [五职业半身像素材许可](../LICENSES/vault-profession-busts.md)。

### 行囊与遗物锻炉插画

行囊与地窟遗物共用 Image Gen 生成的哥特锻炉插画，画面以焦黑石壁、锻铁、旧铜和炉火呈现。左侧留白承载职业、誓阶、烬魂或强化材料。交付图为 `assets/ui/reliquary-forge.webp`，提示词与使用说明见 [锻炉插画来源](../LICENSES/reliquary-forge.md)。

## 幽暮地窟 · 手绘资源

五个职业各有一张待机、两张跑步、一起手和一出招原画。五类地窟敌人各有待机和出招画面，三位首领各有待机、蓄势和压低重心的打击姿势，压低重心的画面也服务于破势。姿势的切换来自战斗动作阶段和位移距离。角色图集使用同一 256 像素网格和统一的脚底锚点。走路循环使用两张画面，方向、冲刺、起跳、受击与倒地由模拟状态和变换补足。

- 人物、普通敌人、首领与选角身像放在 `assets/vault/actors.webp` 和 `assets/vault/portraits/`。
- 地窟远景 `assets/vault/nave.webp` 配合分层的拱门、石棺、石像柱与近侧支柱，在同一房间按各自速度移动。地面使用 `assets/vault/paving.webp`，在世界坐标中锁定。场景战斗亮度遵循现有暗层设置。
- `assets/vault/brush.webp` 包含金属刀光、冰系笔触、血月笔触和接触火花。命中特效从实际战斗事件定位，使用定长池。弱闪设置降低笔触亮度，敌方预警仍在更高层。
- 装备、强化材料、技能图标等资源见 [铭装来源](../LICENSES/reliquary.md)。职业身像与飞盾来源各见 `LICENSES/vault-profession-busts.md` 和 `LICENSES/vault-flying-shield.md`。

角色、地窟背景和笔触均由内置 Image Gen 生成。各批提示词、生成文件和使用说明见 [幽暮地窟美术来源](../LICENSES/vault-expedition-art.md)。

### 职业持续技能

内置 Image Gen 制作了圣骑誓旗、祭司战旗、刺客留影和守卫护壁四个透明绘画组件。Phaser 从真实法阵读取位置和生命周期并复用贴图对象。关闭友方特效时收起这些画面组件，护壁沿用低特效提示。更多信息见 [职业持续技能素材许可](../LICENSES/vault-profession-effects.md)。

### 暮灯地窟界面与交互图

标题、七职业选角和战斗头像、技能书、快捷栏、地窟地图与结算统一使用炭黑底、铜金边饰和职业色。顶栏的肖像、生命、气力与星辉使用实时战斗数据。底栏保留 4+1 及映射后的键位。三张路线画和七张头像全部为本项目新绘，旧档继续使用原职业和技能书。

| 内容 | 资源路径 | 来源与生成提示词 |
|---|---|---|
| 标题日蚀、地窟三联画、原职业头像、40 项技能、奔跑落地帧 | `assets/vault/ui/`、`assets/vault/busts/`、`assets/skills/vault/`、`assets/vault/actors.webp` | [界面来源](../LICENSES/vault-interface.md) |
| 五名新职业头像 | `assets/vault/busts/` | [半身像](../LICENSES/vault-profession-busts.md) |
| 行囊与遗物的铸造台、五个部位和晶石 | `assets/ui/reliquary-forge.webp`、`assets/reliquary/` | [锻炉](../LICENSES/reliquary-forge.md) · [遗物](../LICENSES/reliquary.md) |
| 角色、背景、地砖和特效笔触 | `assets/vault/` | [远征图集](../LICENSES/vault-expedition-art.md) |
| 回旋飞盾与四个持续技能 | `assets/vault/flying-shield.webp`、`assets/vault/skills/` | [飞盾](../LICENSES/vault-flying-shield.md) · [技能](../LICENSES/vault-profession-effects.md) |

本轮仅新增图像文件。击杀和血月音效沿用原有的音频采样和 WebAudio 合成链。

### 地窟场景道具与投射物

内置 Image Gen 生成拱门开合、宝箱开合、祭坛、委托板、壁灯和遗物剪影，分别贴到原有交互坐标。开门使用暖光，闭门使用铜栅门，拾取烛匣后保留打开的宝箱。遗物提示跟随实际入袋事件，并复用既有限量场景特效池。玩家投射物使用透明笔触帧表，按实际弹体位置与朝向绘制，首发引导弹体的专用定位标记沿用原有实现。敌方危险提示走独立绘制层。生成提示词见 [道具与投射物来源](../LICENSES/vault-props-and-projectiles.md)。

### 飞盾离手姿势

守卫投出轮壁飞盾后显示无盾待机与护拳姿势，接盾后换回持盾动作。贴图通过 OpenAI 内置 Image Gen 制作。详见 [卸盾动作素材许可](../LICENSES/vault-guardian-empty.md)。

### 地窟动作与敌人第二轮

五职业各新增跳跃、落脚、闪避、防御、跑步承重、跑步跨步、受击后仰和倒地支撑八张绘画。四姿势跑步循环按实际位移采样，两张承重帧在脚底做短距离补偿，物理坐标和镜头沿用模拟值。剑士和星契法师的原生轨道分别在同一组按键下复核。

- `assets/vault/movement.webp` 供五职业移动和受击使用。各帧按身体比例和脚底位置配准，蹲低或屈膝的姿势保留自然高度差。
- `assets/vault/guardian-empty-movement.webp` 供守卫投盾后移动、防御、闪避与起身使用。飞盾返还后切回有盾动作，徒手普攻取 `assets/vault/guardian-empty.webp` 的出拳帧。
- `assets/vault/enemy-roles.webp` 提供唤灯者与抱坛爆兵各自的常态和动作剪影。前者的灯杖和后者的炽红陶罐用于区分战术职责。
- 命中与防御闪光沿用战斗事件。移除身体前方的常驻防御圆，敌方普通起手保留暖白色，只有不可招架动作临近危险帧时转红。

确切提示词和来源见 [动作与敌人美术来源](../LICENSES/vault-motion-and-enemies.md)。

熔辉陨球使用独立火球图帧，和实际投射物共享位置与方向。裂殿之锤将裂纹与扬尘锚定在实际震地中心。职业施法直接使用各自的特效，去除固定起手闪光与施法者脚边的通用光圈。

### 职业动作、首领破势与血月

五张 `assets/vault/actions/` 图集共 80 格，分别对应惩戒圣骑、幽影刺客、铁壁守卫、狂怒祭司和元素魔导士。游戏按角色加载当前职业的一张，出手位置与朝向共用人物配准表。首领破势和进攻分开使用 `assets/vault/boss-poses.webp` 中的两行。觉醒、血月和血月快捷栏图标共用 `assets/vault/invocations.webp`。所有图集均由 OpenAI 内置 Image Gen 生成，[生成文件、提示词与使用条款](../LICENSES/vault-discipline-art.md) 可供核对。招架、危招和爆炸沿用原有采样与合成音轨，本轮没有引入音频文件。

### 暮灯地窟 · 2026-12-10 实机复查

- `assets/vault/crescendo.webp` 提供十二幅技能绘画，Phaser 复用 30 个精灵分时绘制。赐福面板从同一图集读取六幅图标，技能来源、起手、命中与终结的位置由战斗事件给出。
- `assets/vault/omens.webp` 提供三种入场裂隙、陷阱铜灯、弧形笔触和潮水白沫。入场可复用十二张精灵。安全区的边线仍与判定重合。
- `assets/vault/lagoon.webp`、`belfry.webp`、`apse.webp` 和原有中殿交替出现。地窟远景按镜头位移的 34% 移动，铺地与角色脚底保持世界坐标一致。
- 原版剑士、法师的六项副栏招式沿用各自对应的旧动作与图标。七职业继续使用已有声轨。此轮未引入音频或运行时依赖。

### 连段与大型技能演出

内置 Image Gen 生成的 [职业幻象图集](../assets/vault/apparitions.webp) 含 6 幅 512 × 512 的透明画格。圣翼、影鸦、冰峰、狮城、熔岩和水龙用于招式开场、真实命中脉冲和终结瞬间。[完整提示词、来源与使用条款](../LICENSES/vault-apparitions.md) 已登记。地裂复用现有 `cast-and-quake.webp` 的手绘裂缝，弹道尾迹采样实际飞行位置。角色的姿势重排使用原职业图集及注册挂点。

技能配色、轮廓与动作分组在 `src/game/vfx/skillChoreography.ts`。技能绘制复用 40 个图层，弹道尾迹复用 22 条轨迹。降低闪光和精简特效设置仍可使用。九种职业技能释放音由 `src/game/audio/Soundscape.ts` 按发招类型合成，命中仍使用真实接触事件。

来源、分格和使用许可见 [地窟新增素材](../LICENSES/vault-surge.md)。

## AGY 战斗改版接手
保留 AGY 已产出的 40 个地窟技能图标与草稿，接入 7 张 1024×512 的觉醒立绘，按当前职业选图；加载失败时回退到已有职业肖像。逐批记录见 [AGY 资源来源](../LICENSES/agy-combat-overhaul-art.md)。未接入的 VFX 图集继续保留为草稿。

### 七职业招式的手绘笔触（AGY 交接素材）
七张现有原画表各含六个**独立构图**，不是六帧连播。取职业实际出招、地面命中和觉醒分段的坐标驱动画面：剑士靠剑轨，法师靠术式，圣骑靠裁决圣剑，刺客靠交剪和扇刃，守卫靠蜂巢盾面，祭司靠链锤和火圈，元素师按伤害事件选对应元素。保留弹道、预警、命中特效与终结技原有大图；替换已有笔触，不叠加新的全屏闪光。每次战斗只装当前职业的一张 768×512 图集。来源及离线重烘见 [AGY 交接记录](../LICENSES/agy-combat-overhaul-art.md)。

### 引灯人·伊芙拉

四城引导人共用透明立绘 `assets/world/ivra-lamplighter.webp`。靛蓝披肩与暖铜灯在守火庭、灰港城、沉月水都和霜骸边境标识同一位旅伴；路签对话复用这张立绘。来源见 [伊芙拉立绘](../LICENSES/ivra-lamplighter.md)。

### 灰港城、沉月水都、霜骸边境

外镇委托人与专职居民使用六张独立透明人物像；服务台和世界交互保留自己的功能标识，不把别的镇同一个人或同张图当替身。详见[居民美术来源](../LICENSES/outlying-town-residents.md)。

### 赫尔 · 根誓礼拜堂

仅首章赫尔战采用 Web Pro 原创场景原画，按实际场地尺寸和脚底平面配准；远近景边缘与地面光层继续使用现有布景。来源、裁切、生成提示及散列见 [授权记录](../LICENSES/herl-rootcourt-stage.md)。

## 2026-12-11 · 暮灯地窟赐福共鸣

`assets/vault/confluence.webp` 是 OpenAI 内置 Image Gen 生成的原创透明图集。[来源、许可和完整提示词](../LICENSES/vault-confluence.md)。单格 512 像素，3 列 2 行。前三格在赐福配对及战场触发时出现，回燕用于精准闪避后再施，金芒用于职业连携，熔岩用于焰鹿的后续地裂。提示音由项目原有 Web Audio 合成器播放。

## 2026-12-11 · 地区敌人

三张透明角色图集为 OpenAI 内置 Image Gen 原创生成。[许可、来源和完整提示词](../LICENSES/regional-foes.md)。`assets/vault/sentinel-march.webp` 为钟盾卫，`oracle-march.webp` 为潮灯巫，`ram-march.webp` 为熔角兽。六个动作姿态分别对齐脚点，随战斗房间加载和释放。沿用已有移动和攻击声音。

## 2026-12-11 · 三城居民

[六位旅途居民的来源、许可和生成提示词](../LICENSES/district-people.md)。六位均为本项目使用内置 Image Gen 生成的原创透明人物，分格编码后在城镇场景使用。

新远景 `assets/vault/moonchannel.webp`、`ramfoundry.webp` 与 `votive.webp` 分别用于逆潮灯渠、熔角长庭和封烛祭坛。视差保留前景立柱和石像。[内置 Image Gen 提示词与许可](../LICENSES/regional-foes.md)。

### 首行调查 · 六处遗迹

六幕主线调查第二室分别使用 `assets/world/survey-{rootcourt,belltower,tidalwell,bonepass,sunworks,hollowthrone}.webp`。从送灯铜牌、浸水船牌到终章留空的誓座，每间的视线焦点都位于可行走地面上方。按房加载和释放，登记在 `roomPaintings.ts`。内置 OpenAI Image Gen 原创输出，完整来源与使用说明见 [调查场景登记](../LICENSES/survey-rooms.md)。

调查支路另配独立的青色提灯门 `assets/world/survey-arch.webp`，透明底，开启后显示。原有金色门继续标识直行路线。来源和许可见同页登记。

## 2026-12-18 · 序章灯童「小禾」立绘

`assets/world/xiaohe-girl.webp`（`npc:xiaohe`，`226×600` RGBA WebP）为本项目内置 Nano Banana 原创生成的独立透明全身像，替换原先借用的 `npc:wanderer` 占位形象，用于序章「林径劫灯」、缠根庭院「拾炭小径」劫持演出、「藏灯树洞」营救与「守火庭」窗灯归来。详见 [来源与许可](../LICENSES/xiaohe-girl.md)。

## 2026-12-18 · 加载画面与网页传输

- 过场使用已有的 `assets/title-hd.webp` 原画，竖屏重新取景。徽记与进度光点由 SVG 和 CSS 绘制，不增加视频、音频和第三方依赖。
- 为剑士与法师、首段敌人、赫尔、地窟角色与技能特效、地面装饰等 106 张原图制作等尺寸 WebP 传输副本。原图共 67,176,540 字节，副本共 13,631,880 字节。有损压缩颜色与部分透明度。帧数、格子、武器锚点、遮挡采样来源与判定不变。传输图路径含源哈希前 12 位，关联及许可见 [传输图登记](../LICENSES/delivery-webp.md)。
- 源图更新后可运行 `node tools/pack-delivery.mjs` 重新编码，再运行 `node tools/check-assets.mjs --write` 和 `npm run assets:check`。发布使用仓库中已经校验的副本。

## 2026-12-18 · 出战与归灯

选人页复用七职业觉醒画和半身像。85 张小图共 179,092 字节，预览先随程序显示，选中后再渐入对应的大图。含 7 张 352×176 预览、7 张 136×136 小像与 71 张 64×64 技能图标。原图、映射与许可见 [选人预览登记](../LICENSES/muster-previews.md)。更新源图时依次运行 `node tools/pack-muster.mjs`、`node tools/check-assets.mjs --write` 和 `npm run assets:check`。

七枚徽记为原创 SVG。武器尾迹、锁链、仪式与回程门边的灯由 Phaser 实时绘制。命中时以已有材质采样为底，用 Web Audio 合成铜音、链锤低频、盾板回声和刃风。无新增音频文件。

## 2026-12-18 · 驿路接应

新增 [驿路道具图集](../LICENSES/return-light.md) `assets/world/return-light.webp`。守火庭的空船、灰港的钟架、霜骸的伤兵车与炉门共用 2×2 透明图集。按任务所在城镇和房间加载，交谈画面复用同一张图。地面阴影、灯火、反震警戒圈及落地尖刺由 Phaser 绘制。居民、接应音、战斗预警和冲击音沿用项目已有资源。没有新增音频文件。

## 2026-12-19 · 人物列队、职业武器与六区来信

七个职业的武器印记、四招进阶和二觉的独立图形、地图路线与城镇摆设均在程序中绘制。技能栏和技能书共用同一招的标记。守卫用原盾上缘、底尖与握点定位光带，祭司用锤头和锁链落点。演出保留低闪分支。九位原首领与六名地区守关者沿用现有角色图，按实际技能事件绘制攻击和换相提示。城市补载当前职业必要的粒子、弹道和地面效果，实玩验收全程静音。详见[素材登记](../LICENSES/ashen-oath-districts.md)。

## 2026-12-19 · 觉醒与常驻技的光效合成

使用既有角色动作和特效图集，加上 Phaser 在武器经过的路径、接触点和落地处绘制的局部反光。构建时将相同用途的已登记图像、24 份现有音效和热键图标分别打包，素材内容和许可不变。没有新增外部图像或音频文件。

守火庭和相关地区的六张站姿新增 [WebP 传输副本](../LICENSES/ashen-resident-streams.md)。原始 PNG、锚点、尺寸和碰撞均未改。守火庭首次使用的五张从 1,332,685 字节降至 245,348 字节。

## 逐夜战册、职业武器和元素三拍

六军沿用现有敌人的身体图集，身后军饰跟随转身、起手与倒地。预警由真实攻击方向、范围和时钟驱动。三相共鸣的去程火浪、回程冰簇与落雷使用已登记的特效图及逐帧绘制的地面枝纹。战册使用八枚原创印记，背包和结算按领队显示武器轮廓。危险提示、出手和军团号音分层合成。详见[来源登记](../LICENSES/ashen-night-watch.md)与[实测](playtest/v5/M11/REPORT.md)。

## 2026-12-20 · 逐夜六军及主场

[图像来源与原始提示词](../LICENSES/ashen-night-legions.md)登记了 67 份 WebP，共 8,773,228 字节。六名军主、六名前卫各六帧。另有四十二名副将各四帧，共 240 个身体动作帧。战场机关另有九帧。战册使用军主全身像与副将战斗首帧。军主决战场按原画分界截取近景，地面跟随世界，远景半速。角色根据所在房间取图，不把全套动作放进首页。

`night-sockets.json` 和 `officer-sockets.json` 每帧使用足点横纵坐标、有效高度、握点横纵坐标、刃尖横纵坐标。以站立帧确定比例，下蹲不放大身体。军令后续动作跟随战斗脉冲计时。遮挡表按新图透明度烘焙。六军的音色与防御提示在 `MarshalVoices.ts` 和 `Soundscape.ts` 合成。操作和静音检查见[验收记录](playtest/v5/M12/REPORT.md)。

## V6-M4 · 烬誓原创配乐

守火庭的三拍大提琴与拨弦、地下城的错拍拨奏与木击、地窟五拍的低弦和钟、首领的分弓与重鼓、结算的晨光弦乐，各自是独立写作的循环，不是同一段 MIDI 换音色。五首共 2,584,597 字节；另有一个首领二阶段可用的 9,782 字节单击鼓音。全部使用各自的完整解码循环，不需要联网。见[谱面、音源与再分发登记](../LICENSES/ashen-score-v6.md)、[实际交付音频的逐首测量](playtest/v6/M4/score-masters.json)。

### V6 M4 · combat Foley

45 new local Ogg/Opus performances (15 families × 3 takes), added to the 24 original Kenney masters. These are material-specific CC0 Foley re-edits and original offline synthesis, not new actor recordings. A missed swing only has air and steel; clean parries ring while shield blocks stay short; the hero's nonverbal breaths and the boss throat are original synthetic effects. File-by-file source/measurement and baking details: [rights and recipes](../LICENSES/ashen-v6-foley.md), [decoded transient report](playtest/v6/M4/combat-foley-assets.json). Assets are decoded locally, after the initial game script, through the same spatial sound-effects bus as the existing material samples.

## V7-M1 · 剧场半身表情图集、主线执誓者亮相立绘与三态终局原画

新增 15 份 UI 懒加载 WebP 原创素材（合计 1.20 MB，严格低于 1.80 MB / 2.00 MB 阶段预算，首屏 JS 零增重）：6 份 `1024×1024`（2×2 格）核心人物表情半身图集（`assets/v7/expr-{keeper,smith,mentor,wanderer,xiaohe,aether}.webp`）、6 份 `512×512` 透明主线首领亮相立绘（`assets/v7/boss-{rootwarden,bellsaint,tidalwidow,frostking,sunbeast,ringless}.webp`）与 3 份 `1280×720` 终局全屏原画（`assets/v7/ending-{rekindle,break,shared_dawn}.webp`）。所有素材仅在打开剧场对话、进入对应首领房或终局舞台时按需拉取，来源与许可登记于 [V7-M1 美术来源登记](../LICENSES/ashen-v7-m1-art.md)。

## V7-M3 · 后四章首领决战场原画与 10 实体互动机关图集

新增 4 份 `1536×768` 主线首领决战场原画（`assets/v7/arena-{tidalwell,bonepass,sunworks,hollowthrone}.webp`，接入 `roomPaintings.ts` 按房载入并在离房经 `releaseRoomPaintings` 释放显存）与 1 份 `1280×512`（5×2 格、`256×256`/帧）10 实体透明机关与可破坏物图集（`assets/v7/props-atlas.webp`），全部走 `cwebp` 压制。来源与许可登记于 [V7-M3 美术来源登记](../LICENSES/ashen-v7-m3-art.md)。

## V7-M4 · 激活既有装备与材料图标（0 MB 新增媒体）

将磁盘中既有原创 `192×192` WebP 图标 `assets/overhaul/gear-{iron,dust,core,elixir,seal,staff}.webp`（共 6 份、源自 `2026-12-10` 改版原画批次，无新增图片体积）正式纳入 `assets/manifest-v2.json`（键名 `overhaul:gear:*`），替换行囊物资页中原先复用 `icon-flask.webp` 与 `reliquary/crystal.webp` 的通用占位图。来源与许可登记于 [V7-M4 既有图标激活登记](../LICENSES/ashen-v7-m4-art.md)。

## V7.2 · 七职动作与战场辨识

- 璃灯与白鸦的表情图集保留原 2×2 格顺序，由 ImageGen 按本项目人物重绘。剧场按角色加载，其他人物原画不变。
- Sound 的四条原创拟音剪为六个 Ogg。三记破岩走材质轮换，出刃、蓄势与点灯按文件名寻址，避免某条解码失败后播错语义。共用原效果音量与限幅器。
- 英雄轨迹随出招时间、武器坐标与击停。敌方预警依据攻击截面、孔洞与真实倒计时。保留低闪光模式。新增图形均由已有绘制层完成。
- [素材来源、用途、剪辑时间与许可](../LICENSES/ashen-v72.md) · [实测](playtest/v7/V7.2/REPORT.md)

## V7.3 · 跨步、炉纹与战术道具

- [角色原画依据、许可、分格与提示](../LICENSES/ashen-v73-motion.md)。`assets/vault/steps/{mage,paladin,assassin,guardian,priest,elementalist}.webp` 共 538,460 B。每职业 8 张跑步、4 张蓄势和收招候选。以脚底、手、武器尖端配准，跟随职业包加载。行进普攻仅在相应阶段切入，命中和击停仍沿用原笔触。剑士沿用原始八帧。
- [六座决战场、三件道具与提示](../LICENSES/ashen-v73-courts.md)。`assets/v7/court-{comb,pendulum,keel,whiteout,sluice,masque}.webp` 共 874,124 B。每张按地坪交界处划分远景与行走面，离房释放。守将沿用本项目已有的六套高清副将图集，新增身后特征与破局特效。
- `assets/v7/props-atlas.webp` 前三格重绘爆炭桶、霜柱与吊钟。其余 7 格保留，仍按 256 像素切图。全部 V7 目录 WebP 连同上述动作图集共 3,874,028 B。图片均使用内置 ImageGen，未引入第三方游戏资源或新增音频。
