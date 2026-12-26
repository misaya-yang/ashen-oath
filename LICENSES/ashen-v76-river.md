# 《第二百人》原创资源登记

以下五幅图由 OpenAI ImageGen 按《烬誓》原创设定为本项目制作，未引入第三方角色、商业素材或模型权重。按仓库现有项目素材条款随游戏分发。输入参考图均为本项目已有画作或本次新画，出处可查 [V7 人物与终局](ashen-v7-m1-art.md) 和 [原始美术](Ashen-Oath-V3-art-provenance.txt)。完整成品校验值由 `assets/manifest-v2.json` 记录。

| 成品 | 尺寸 | 字节 | 设定、来源和转码 |
| --- | --- | ---: | --- |
| `assets/v7/expr-sangjiu.webp` | 1024 × 1024 RGBA | 186508 | 以我方璃灯图集的笔触和四格布局作参考。52 岁东亚女船工，额前银发、船钉发髻、赭红围巾、青色船衣和单肩蓑草。同一视角的平常、笑、警觉、悲伤四态。原始透明 PNG 1254 方，FFmpeg 透明补边至 1268 方对准中线，cwebp 缩至成品，q 80、alpha_q 60、sharp_yuv。 |
| `assets/v7/river-gate.webp` | 1536 × 864 | 190344 | 原创文本设定，破晓前的灰港断桥，撤离人群、蜿蜒金灯船队、左前景旧绞盘与近岸红结。古典深蓝油画。1672 × 941 原图用 cwebp 的 sharp_yuv、m 6、目标 193000 字节、8 遍转码。 |
| `assets/v7/river-morning.webp` | 1536 × 864 | 178462 | 以本次夜渡原画为唯一图像输入，同一断口、绞盘和红结，清晨换成热汤、木筷、早市船和飞鸟。1672 × 941 原图用 cwebp 的 sharp_yuv、m 6、目标 182000 字节、9 遍转码。 |
| `assets/v7/river-bell.webp` | 384 × 448 RGBA | 57956 | 参考自有 `assets/world/prop-wheel.webp` 的材质。独立旧木梁、锈绞盘、粗绳红结、青铜海潮纹大铃。原始透明 PNG 1161 × 1354，cwebp 等比缩放，q 90、alpha_q 70、sharp_yuv。挂绳、铜筹、发光和投影由 Phaser 绘制。 |
| `assets/v7/sangjiu-walk.webp` | 864 × 288 RGBA | 58774 | 以项目原创 `expr-sangjiu.webp` 为唯一角色参考，用 OpenAI ImageGen 新绘侧身站姿和步态。透明原图 2172 × 724，SHA-256 `6f3bfcdb1883b23c106cb42edd35c7f6df0173f09eaaf4e03c75691a42eae62e`。cwebp 等比缩放，sharp_yuv、m 6、q 88、alpha_q 86。每格 216 × 288，无第三方角色或外部图像。 |

回敲声来自本地 Web Audio 合成的敲击与共鸣。没有新增音乐或外录采样。
