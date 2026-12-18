# 活怪交错时“虚幻”：复现与修复

旧逻辑不是丢贴图：普通敌人位于人物前、实际遮住身体像素、且没在前摇/有效帧或刚受击时，渲染器把它淡到 47%。退回追击/收招又能突然变淡，生命值仍然正常。这是 12 月 11 日试玩反馈修订的 FR1.3，并非降低测试门槛。

修复 `04d1bce`：实心活怪不再为遮挡让出透明度，遮到玩家只显示**玩家**的原有轮廓。首领深度遮挡的加强剪影仍在。出生和死亡淡出、技能主动隐身仍走各自的路径。战斗模拟、判定、掉落和存档未改。

[三组相同输入时刻的 Chrome 原生实拍](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/round2-solid-foes/live-overlap-AB.webp) · [实际渲染器采样](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/round2-solid-foes/live-overlap.json)

- 干净页面新建守卫→无尽第一波。两版同一串键盘输入，在 5.7 秒中各取 **95 帧、706 个存活且非进场/非隐身的敌人样本**。
- 修前最低 alpha **0.47**、**76/706** 低于 0.8；修后 **706/706 全是 1**。玩家剪影 35 帧→80 帧。旧版进场/死亡/隐身不计入分母，不把它们当 bug。
- 同一目标 `wave-1/mob4`，1.38 s 时两边均还剩 85 HP 且正在追击；修前 alpha=0.47，修后=1，原来的灰影消失。3.48 s 两边均 81 HP，修前 0.47、修后 1。
- 两个独立原生 Chrome 进程、Apple M4 Metal、1280×720；无页面或 HTTP 错误。按键只走正常 UI；CDP 只读实际显示精灵的 alpha，没有注入存档/移动/伤害。此项不是性能或 FPS 基准。
- 本支最终 `npm run typecheck`、`npm run assets:check`、`npm run build`、v3 全部 316 项通过。复核：`uvx --offline --from playwright --with pillow python tests/v3/round2-solid-foes-browser.py --before /path/to/78ed431/build --after /path/to/04d1bce/build --out /tmp/ashen-solid-proof`。
