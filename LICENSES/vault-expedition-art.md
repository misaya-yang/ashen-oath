# Gloam Vault production artwork

Source: OpenAI built-in Image Gen, original project-specific artwork generated on December 10, 2026. Subject references used for the sequential poses are earlier Ashen Oath Image Gen outputs listed here. No third-party asset or IP references were supplied.

Output usage follows OpenAI's [Terms of Use](https://openai.com/policies/terms-of-use/) and the project's distribution terms. This file records provenance and does not add a separate public asset license.

The output atlases use alpha-preserving WebP encoding after masking, anchor placement and resizing. The production actor atlas has a fixed 256 × 256 cell size with each fighter aligned to its foot projection.

## Output locations

- `assets/vault/actors.webp` — all 44 actor poses below, including the hero run contact poses separately generated beside the main set.
- `assets/vault/portraits/{paladin,assassin,guardian,priest,elementalist}.webp` — hero idle art prepared for selection.
- `assets/vault/{nave,arch,reliquary,gargoyle,pier,paving}.webp` — far nave, separately layered props and scrolling paving.
- `assets/vault/brush.webp` — four hand-painted combat effects in a 2 × 2 atlas with 512 × 512 cells.

## Image Gen prompts and source receipts

### Walkable paving

Source file `exec-2504cbfd-9448-4071-b985-f3f2456b9cef.png`. The gameplay tile uses a feathered back edge and a short horizontal edge blend.

> A premium hand-painted dark Gothic dungeon ground asset for an original 2.5D side-scrolling action game. A ONLY a flat worn stone cathedral floor, viewed in gentle perspective from above along a 2.5D game walkable strip, with straight horizontal rows of masonry that repeat seamlessly across horizontal X and long broad irregular slate blocks. Highest visual quality atmospheric old master textured oil paint, gray-black medieval slate, size scale approximately 10 broad rectangular stones across the horizontal width; barely lit with soft cool moonlight and no cast shadows or bright highlights. Wide 3:1 landscape, surface uniformly lit and low contrast. The stones are slightly narrower toward the top from perspective but must remain flat walkable floor. No walls, houses, pillars, monsters, people, text, large patterns, carpets, fire or clutter. Frame is 100% floor from edge to edge. The stone appears tactile and refined, kept dark to ensure warm characters read in front of it.

### Hero idle poses

Source file `exec-050ccab7-91a9-4762-9a6c-c67037b42fe4.png`.

> Use case: stylized-concept. Production-ready transparent sprite sheet for an original side scrolling 2.5D dark Gothic fantasy action game, five illustrated RPG character sprites. A precise 5 column by 1 row grid, 5 equally wide cells across a very wide landscape picture, with one fully visible standing character per cell. No labels, borders, shadows on the floor, scenery, glow spill, or grid lines. All facing to the right at a slight 3/4 view (character eyes looking right), all ground foot points at exactly same vertical height, all upright heads and boots. Left to right: (1) pale gold and charcoal armor penitent paladin wielding a massive short blade, (2) soot black hooded female scarlet leather assassin holding twin curved daggers, (3) hulking blackened iron guardian carrying a tall obsidian tower shield, (4) russet monastic battle priest wielding a two handed heavy censer-mace, (5) blue-black robes elemental mage with silver rings and icy staff. Distinct silhouettes, cold matte oil painted forms, hand painted Gothic game asset quality, medium detail and readable shapes. Neutral stances with weapons close to silhouette and each cell visibly separated from next, no touching of forms. Center over both feet in each cell. Each figure fills at least 75 percent of height. Original concept, avoid likeness to commercial fantasy properties. Genuine alpha transparency throughout all background. Render crisp clean dark outlined silhouette, no bottom crops.

### Hero strike poses

Source file `exec-3af1a54c-bf19-4209-887b-a868a50073db.png`.

> Input image is an identity and concept reference for all five figures. Produce a second transparent RGB-alpha wide 3:1 5-column 1-row animation sprite sheet of the identical five character designs, order and colors. Keep character silhouettes upright enough to match a shared boot-scale and have feet at the same baseline and zero crops. Draw full body action contact poses facing to the right. Left to right: paladin commits into a horizontal greatsword cut (blade visible pointed toward right, one hand hilt). Assassin lowers torso and reaches one dagger forward in a forward cut, other guarding. Guardian extends shield for a shield bash, rear leg planted. Priest twists upper body with both hands on heavy bronze censer-mace, lunged grounded stance. Mage takes deliberate step and extends ice staff forward, off hand fingers point toward spell target. NO artistic FX (no slash energy, dust, sparks, fire, cold, or highlights drifting away), no environment, no cast shadows, no text. Match reference identities, lighting, scale exactly; pad equal-width cells especially on right edge, keep every part of each figure clear of neighbors and their cells, beautiful readable hand-painted original Gothic fantasy.

### Hero sprint mid-stride poses

Source file `exec-c5f7ac4a-9085-4979-94e2-f95dc4afdcdb.png`.

> Original original Gothic fantasy game sprite assets. Input is character identity reference. One transparent 5 equal columns by 1 row sheet. Duplicate these exact characters, designs, armor, garment color, hair and hairstyles, weapons and order, as silhouettes drawn in a clear mid-stride run pose facing right. Strong forward foreleg (feet visibly spread), rear leg kicked back with knee bent, upper body leans right and arms are bent holding their respective weapons near torso. Tip of weapon must tuck inside narrow cell. Matching scale and consistent brush painting style, dynamic cloak motion behind each shape. Align center of pelvis and head at exact 10%, 30%, 50%, 70% and 90% X, all same Y floor baseline. Keep space between characters. Do not lean into neighbors. Fully visible limbs, no lighting effects or environmental detail, no annotations, genuine alpha transparent. Design to work in animated sequence with second sprint pose.

### Hero windup poses

Source file `exec-aef2d82a-ed36-442c-a21c-71722273e982.png`.

> Paint a genuine transparent animation sprite sheet for the five ORIGINAL Gothic RPG characters in the reference, all full-body clearly separately in one row, same order, identical costumes and colors. Attack windup anticipation: paladin braces with drawn-back short heavy sword raised close by rear shoulder; assassin hunches into a compressed coiled crouch with both daggers back; guardian pitches backward and pulls tower shield tight while loading the lead foot; priest draws the large war censer-mace back overhead while bending knees; frost mage raises staff to the back and extends open off-hand, chants, staff is upright and clear. Slim width each, exact 5 equal columns, generously separated gutters, generous margin above and below. Strict right-facing 3/4 profile, matching painted light/rendering to source. Feet on one level, no annotations, no FX, no floor. Must have real transparent alpha, not painted checkerboard.

### Minor enemy idle poses

Source file `exec-c97c990b-3e6c-4d72-b4ff-b494bebd049d.png`.

> Use case: stylized-concept. Transparent cutout sprite sheet for Ashen Oath, original hand-painted Gothic dark fantasy 2.5D side-scroller. Wide landscape 5-column sheet. Five clearly separated enemies arranged horizontally with extra room at every cell edge. At exact grid centers 10, 30, 50, 70, 90 percent width. Each enemy a full body standing at a right-facing three-quarter profile idle stance, feet resting at the same vertical baseline. From left to right: wiry bone-mask marauder with chipped cleaver, heavy ceremonial black iron shield sentinel with a rusted tall shield gripped near body, thin black hooded marksman with a compact Gothic crossbow held close, ancient heretical acolyte in faded dark chlorotic green rags with a dim teal hand lantern, ground-hugging muscular long-horned ash hound on all fours with a long angular tail. Dark charcoal brown, verdigris and oxidized steel with copper accents; give limbs and tools distinct silhouettes at small scale. Original ink outline and medieval painterly textures, high quality action game sprites. Good warm edge light. Each subject 70–88% of cell height, transparent margins, no touching neighbors, no scenery, no panels, no markings or words, no cast shadow. Genuine transparent alpha background.

### Minor enemy active poses

Source file `exec-b6032e2c-33ff-4424-82aa-09eefb3ba4d3.png`.

> Draw a single row of EXACTLY FIVE isolated sprites on genuine alpha for an original Gothic 2.5D action role-playing game. Use attached art as enemy identity reference. Keep identical costumes, bodies, weapons, palette and left to right order, true full body right facing sprites with clear space around each sprite (cannot touch or overlap). Draw distinct active phase poses in same Painterly style: (1) Bone-mask marauder swinging cleaver downward diagonally with spread feet (2) Iron shield sentinel leaning shoulder-first into an extended giant shield bash (3) hooded marksman squatting with crossbow aimed straight forward (4) Dark olive acolyte extends one arm and swings hand lantern and cloak right in an expressive casting stance (5) long-horned ash hound leaps low to the right, four legs extended. Same brightly edged low-saturation brown and green tone, fine hand painted details. Width ample, weapon tips tucked within each cell, uniform baseline for booted figures. No environmental props, floor, signs, text or special effect layers.

### Boss idle poses

Source file `exec-e679ad80-35fe-4992-af0c-1027e328ea35.png`.

> Use case: stylized-concept. Original hand-painted grim Gothic 2.5D side-scrolling RPG, three elite boss transparent full-body game sprites side by side in exact wide 3-column by 1-row sheet, common foot baseline, ample transparent gutters, view facing right. Columns left to right: massive ash-black plated castellan with crenellated crown-like helmet and a dented cobalt-black tower shield, dragging a large spiked chain-mace held close; lanky spectral ragged bishop and many hanging lanterns glowing warm amber, chest and arms visible, bone mask, burnt indigo cloth and russet vest; four-legged iron reliquary beast with rounded nave-like armor over its hunched body, raw sulfur eyes, hooked claws and bronze spikes, fully visible in its wide cell. High-end stylized medieval oil-painted game sprites, distressed materials, dark umber with readable bright edge outlines at game size, distinct silhouette for shield boss / caster boss / beast boss, all feet visible and same Y baseline, no detached props, no ground, no scenery, no floor shadow, no words/borders/grids; true alpha transparency.

### Boss windup and collapse poses

Source file `exec-9fd194a3-4362-4973-8dbb-676cf5f6f798.png`.

> Original dark fantasy 2.5D game sprites with real alpha, no scenery. 3 columns × 2 rows perfectly aligned uniform sprite grid and generous margins of empty alpha between subjects. Reference image gives boss identities and exact order of columns. Draw exact same 3 named bosses, with same character costumes/materials/colors, hand-painted Gothic. Each row fully repeats three distinct bosses (castellan, bishop and beast), six finished sprites in total. Top row shows drawn-back anticipation poses before attack: left castellan draws its giant chain-mace back and lifts it high while holding tower shield close in front; middle bishop leans back and raises several lanterns in a casting hand overhead with clear body tension; right quadruped iron reliquary beast braces and lifts its front left claw, ready to pounce and slash. Bottom row shows crashed down impact or stagger: left castellan slams downward leaning forward, with shield on arm and one knee near ground; middle bishop reels forward, bowls over after release, one knee touching ground and scattered attached lanterns hang low; right beast with an extended claw and all four spread feet, body crouched close to floor. Use entire cell extent but leave clear gutters 8 percent of width. Every pose full body right facing in same three quarter profile as refs. No labels, axes, tiles, solid surfaces, scenery, effects, trails or text. Painterly high quality game sprites with readable posture, no touching silhouettes, genuine transparency.

### Vault far nave

Source file `exec-7db2d44d-d78f-4d70-a3f1-eb126b064032.png`.

> Use case: stylized-concept. Ultra-wide 3:1 painted side-view background panorama, scenery-only, for a Gothic underground crypt in a premium original dark-fantasy 2.5D side-scrolling RPG called Ashen Oath. Recurring arches, ruins of an austere subterranean Gothic cathedral, receding stone colonnade, flying ribs and broken stained glass filtering very dim slate-blue dawn, modest distant rust-and-amber votive lights. Ground/bottom 25% low detail dark gray to keep playable figures readable, wide open view along the horizontal movement axis. Back drop layers only, no prominent close foreground pillars or props. Neutral slate/charcoal, cool dim descending depth haze, textured old masters oil paint, restrained atmospheric color grade, no white patches as gameplay focus foreground will appear separately. Whole landscape at profile with depth; roof extends beyond the top edge. No character, no texts/border, no UI, no large glowing areas.

### Vault near scenery

Source file `exec-ed54cf8f-71ba-447a-97db-157a203db13d.png`.

> Use case: stylized-concept. Genuine transparent sprite strip for a premium original Gothic crypt 2.5D game parallax. Wide landscape in exact 4 column grid, single row. Four separated medieval oil-painted scenery sprites, full silhouettes and extra transparent margins between, from left to right (1) broken Gothic clustered masonry pier with a carved dragon gutter-spout from the upper quarter, tall slender ash gray; (2) ruined near-black pointed arcade arch with broken side and hanging iron chains, keep the arch opening and around it genuinely transparent; (3) low carved stone and heavy chained reliquary sarcophagus against its rear wall and a few ember orange votives, broad low silhouette; (4) slender whole clustered ribbed foreground pier blackish blue with weathered gilded ornament. Fully isolated layers on alpha, all mounted to the same bottom baseline, no detachable silhouette details, no floor cast shadows, no text, no labels, no borders. Dark slate, brown stone, low saturation hand painted 19th-century dark Romantic oils. Side-view game scene at same perspective as a stage, painted atmospheric surface texture, no line-art.

### Blade, Ice, Blood Moon and contact brushes

Source file `exec-3074168e-4535-47a1-94ee-e75b9ab89b56.png`.

> Use case: stylized-concept. Isolated 2D game VFX sprites on true alpha. Four independent original effects in exact 2 by 2 sheet, no overlap, no bows/weapons/objects, no UI, no text, empty gutters. Ashen Oath Gothic fantasy. Upper left: long tapered hand-painted ivory-gold saber slash stroke going lower left to upper right, slight crescent shape, asymmetric with broken bristle strands. Upper right: long tapered pale cyan-white icy arc brushstroke going lower left to upper right with tiny split trailing flakes nearby. Lower left: long tapered dark crimson red crescent with red-gold center going lower left to upper right, elegant narrow cut with broken bristle ends and a few curling painted wisps, full isolated arc, no blood or gore. Lower right: asymmetric impact spark from an exact central point with about five short dagger-angled streaks, ivory-yellow center with ember orange tips, sparse small gold spark chips. Energy has painted bristle texture and distinct silhouette, no huge diffuse bands dominating the cell, each sprite is completely isolated and occupies 4/5 of square cell width, clean antialiased alpha. Game effects have painterly texture and preserve visibility of units underneath.
