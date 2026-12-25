# V6-M4｜离线配乐、分层打击音效与真实混战验收

**交付结论：** 五首配乐和 45 个新增 Foley 成品已接入游戏。沿同一套按键打满一分钟、127 连击和一次真实首领转阶段，最终未经后期处理的混音测为 **−14.346 LUFS / −3.365 dBTP**，满足 PRD 与 backlog 的严格交集 **−16～−14 LUFS、真峰≤−1.5 dBTP**。数字门已过，**实物耳机、外放的人耳听审均未完成，不能写成全项通过**。没有动用户系统音量、没有启动麦克风、没有播放到设备。

[60 秒原始立体声 WAV](release-783fea577081/candidate-mix.wav) · [同按键 M3 对照 WAV](premix-48bb6618eadc/baseline-mix.wav) · [60 秒频谱对照图](60s-mix-spectrum.png) · [实机拼图](scene-contact.jpg) · [独立审核](INDEPENDENT-AUDIO-QA.md)

## 1｜实际运行了什么

- 机器：Air，Darwin arm64；以 M3 `d0520e7` 为冻结基线。M4 构建 `build/app/game-0KGQZq6_.js`，SHA-256 `783fea577081b9e6c65f47b3c73adcca73190ced37efe73d01f83d84f9e9a5bd`。[构建环境](gates/environment.json) · [门前指纹](gates/frozen-inputs.json) · [门后指纹](gates/frozen-inputs-after.json)。
- 把已经正常打到房门的 10 份 `ashen_oath_v2` 档与 8 套物理按键策略组合筛选，选出一场可持续满一分钟、能自然跨过二相阈值的路线：标准难度、法师、`frontier_night57` 末席空言、seed 30。同一开场 [旧档](../M3/seed-rooms/frontier_night57.json)，经 `Campaign.load → InputController.setKey → CombatSystem.update`；没有写血条、制造命中、拼事件或重复截一段循环。[生成与筛选脚本](real-runs.mjs) · [基线逐帧](baseline-combat.json) · [候选逐帧](candidate-combat.json)。两份文件 SHA 相同（`972a27da…`）。
- 连续 3,600 个 60 Hz 输入帧，467 次按键集合变更，127 次玩家命中、7 次真招架、4 次治疗、1 次相变；头尾命中在 f41（0.683 s）与 f3591（59.850 s）。首领从 7,138 HP 打到死亡，玩家 796→462.5 HP，不跳帧、不跳过音乐缓拍。墙钟排程 60.000 s，而游戏世界累计 50.837 s：游戏自带 hitstop 与慢动作，无手动拉伸 WAV。
- Chrome 原生 `OfflineAudioContext` 立体声 48 kHz，导出每声道 2,880,000 个 Float32 样本；真实生产 `Soundscape` 使用自己的声部、滤波、立体声和压缩。每个游戏 tick 已完成的实际事件与生产同序输入，播放率变化用固定种子便于复查；以原生 128 样本量子暂停/续渲，实测该回放最大时钟偏差 **2.0 ms**。只为取生产 class，在原包末尾追加一个 `export`；没有修改类实现。最后接 unity 节点，不做录后归一；同次浏览器的截图则**没有追加导出**，每个画面重新校验加载的生产包。[原生渲染器](render-offline-page.cjs) · [取样入口](verify-offline-release.cjs) · [文件及完整指纹](release-783fea577081/run.json)。这是实际碰撞驱动的离线渲染，不是麦克风录用户游戏，也不是用音符生成的示意音。

## 2｜五首配乐、切场、十五族音效

| 正常场景 | 曲长 | 每轨角色 |
|---|---:|---|
|守火庭与外镇|32.73 s|66 BPM 三拍，低弦与拨弦留出空拍。|
|常规地牢|38.40 s|100 BPM，错位拨弦和木鼓。|
|暮灯地窟|45.00 s|80 BPM 五拍，金属钟与低弦。|
|首领|26.67 s|144 BPM，强弓与军鼓，二阶段再开亮度与同步鼓层。|
|终章与胜利|40.00 s|72 BPM，渐暖的无鼓弦乐问答。|

五首为本作原创制作的循环曲，不是实录乐团；成品 Opus 48 kHz 立体声、约 113 kb/s，最大 636,215 B，总计 **2,584,597 B**。单个二相同步鼓是额外的第六份媒体，不冒充一首歌。[乐曲原始测试](score-masters.json) · [双份复产比较](gates/score-rebuild.json) · [乐谱与制作来源](../../../../LICENSES/ashen-score-v6.md)。

独立的[十秒五场景切换 WAV](release-783fea577081/candidate-score-demo.wav) 按正常播放器 `town → dungeon → vault → boss → ending`，每两秒切换；每次旧曲渐出和新曲渐入均 **0.600 s**。这是五次选择/四次跨曲的播放器实测，**不是**声称在十秒中实际通关五处。真正游戏场景的进出、暂停、关音量不自开、落后返回的异步解码不能抢歌、Boss 二相读档不重播冲击，见 [路由行为门](gates/m4-behavior.json) 和 [独立冷读](INDEPENDENT-AUDIO-QA.md)。

在已有 24 份 Kenney 取样之外，新做 **15 族×3=45** 份成品。刃轻/重/终、撕裂和重击、招架/盾撞、火/冰/雷、警报、首领咆哮和钟、角色发力/受伤；材料用已有 CC0 底材重切、拼层，并做原创声门/噪声/共振设计，**不是 45 次现场录音或演员配音**。±6% 随机音高与连击升调是两条独立规则。保留声像、同族近时合并、预算与 duck。来自真实攻击/格挡/危招/二相的 [15 族路径收据](combat-foley-receipts.json)；[逐变体频谱、来源及峰值](combat-foley-assets.json)；[授权登记](../../../../LICENSES/ashen-v6-foley.md)。包内 **5 曲 + 1 鼓 + 69 SFX = 75 个可解码的真实音源**，离线真实入口对 hash 资源、延迟加载音效 bank 和对应源文件逐字节核验，全部实解 PCM。[打包验收](gates/offline-media.json)。

## 3｜同场混音结果与遗留的听感风险

| 无后期原始输出 | 独立 48 kHz BS.1770 / 4 倍样间峰 | FFmpeg 原生 EBU 显示 | FFmpeg `loudnorm` 输入表（192 kHz） |
|---|---:|---:|---:|
|M3，同轨同键|−29.980 LUFS / −5.522 dBTP|−30.0 / −5.5|−29.84 / −5.52|
|M4 正式终混|**−14.346 / −3.365**|**−14.4 / −3.4**|**−14.38 / −3.37**|
|[只开音乐](release-783fea577081/candidate-music.wav)|−14.293 / −3.329|−14.3 / −3.3|−14.33 / −3.33|
|[只开音效](release-783fea577081/candidate-sfx.wav)|−22.604 / −5.400|−22.6 / −5.4|−22.62 / −5.40|

每个分轨都按该设置从头渲染过自身的非线性压缩与 duck，不是可相加复原终混的工程 stems。M4 正式数字轨 SHA `292cfeffc2abe54afa749f11879ce28bf7abf863c5ca4534c6e26119608d8822`；输出 WAV 从未覆写。预混版本保留在 [premix 原件](premix-48bb6618eadc/run.json)，不用它冒充正式版本。[三个表的源数据和校准](release-783fea577081/independent-waveform.json) · [FFmpeg 原始读数与逐秒 RMS](mix-analysis.json) · [独立表校准](gates/independent-meter-calibration.json)。

- **相位时序。** f1117 / 18.617 s 真阈值；f1138 / 18.967 s `oath-phase-impact` 只发一次，本首领调用 **`v6-boss-bell-3.ogg`**，播放率 0.962381，并非笼统写成野兽咆哮。音乐母线目标从 0.74→0.53，攻击时间常数 12 ms；19.277 s 开始按 90 ms 常数回升。f1183 / 19.717 s 回正，低通从 3.4 kHz 开到 14.5 kHz（105 ms 常数）；额外鼓首击对齐在 **19.802 s**，没有在阈值前假响。全程源自实际缓冲的启动 267 次，其余瞬态仍有合成层；0 次回退，所有解码源都认到了。[声源与 AudioParam 排程收据](release-783fea577081/candidate-mix.json)。
- **频谱。** 同一分钟平均功率分布：20–80 Hz 30.9%、80–250 Hz 39.6%、250–1k 22.8%、1–4k 6.34%、4–12k 0.25%。这条实战母带能量重心在低频。分带最强 FFT bin 分别 58.6/82.0/585.9/1171.9/4195.3 Hz（−35.0/−35.5/−43.1/−51.8/−71.3 dBFS/Hz）；60 秒总峰是上表的**真峰**，不是把谱峰当峰值。终混 RMS/峰值的 crest 为 12.51 dB，响度范围 1.4 LU。[新旧同尺度频谱](60s-mix-spectrum.png) · [绘图/计算](analyze-render.py)。
- **哪些提示可能被音乐盖住？** 这次实战 7/7 个危招、7/7 次金属格挡，在成品取样的特征频带上比独开音乐更强（终混对音乐中位 **+7.92/+10.68 dB**）。58 个盾击的同口径中位只 **+0.75 dB**，唯一相位钟约 **+1.46 dB**。这支持优先用小音量外放检查盾击和相位钟，而不支持加大全局增益，也不证明人人能分辨每个 cue。[单变量频段复核](release-783fea577081/independent-mask-probe.json)。83 个互隔至少 200 ms 的玩家命中，相对击前 90 ms 的局部起音对比，中位由 +13.65 dB 降至 +2.64 dB；M4 音乐底变厚是实测现象，不把“更响”写成“打击更可读”。
- **人工听审留位。** 耳机：未实听；外放：未实听。没有真实监听者或已获实物输出许可，独立复核端也未支持直接听音。留给设备验收的片段：4.97 s 首次招架、18.62–20.12 s 相位钟至鼓层、34.5–35.0 s 三次命中、59.0–60.0 s 终击；具体听起音是否刺耳、盾闷响和相位钟能否在低音量分开、跌落后音乐是否遮盖警报。**设备、听者、通过/失败均未填，数字检测不代签。**

## 4｜实机画面、完整性和门禁

在同一个静音 Chromium 进程中用三个新的临时上下文，从这一战 **普通 Campaign 存出**的三个检查点冷读，未用玩家个人存档。读取官方网页的真实战斗层，画布 1280×720、WebGL ANGLE SwiftShader。画面是本次生产场景，**不是**逐毫秒配准的背景图；还原检查点会让输入/镜头重新接管。

|原始实机 PNG|看得见的画面与旁证|
|---|---|
|[起手](release-783fea577081/engage-battle.png)|HUD 上一拍为 **26连**，同帧仿真已 27；可见本体、近身攻击及战场。[sidecar](release-783fea577081/scene-engage.json)|
|[真正二相](release-783fea577081/phase-oath.png)|双方均 45 连；断誓 `.7333 s`，末席空言台词「这一笔，不许写。」可见。记录到一次真实 phase 与 sound。[sidecar](release-783fea577081/scene-phase.json)|
|[高连实机](release-783fea577081/combo-battle.png)|HUD **107连**，仿真刚递增到 108。保留两种读数，不把日志写成上屏数字。[sidecar](release-783fea577081/scene-combo.json)|

[三图拼版](scene-contact.jpg) · [原始脚本](sample-m4-scenes.cjs)。所有四条录音/三次画面流程同次状态 exit 0，无外部网络请求、控制台或 HTTP 错误；本测试没有测量用户 Mac 的即时帧率。

- `npm run typecheck`、`npm run assets:check`、`npm run build` 均 exit 0。资源 **682→733**，原条目未改未删。[typecheck](gates/typecheck.log) · [assets](gates/assets-check.log) · [build](gates/build.log) · [清单差异](gates/manifest-delta.json)。
- 里程碑定点行为 **26 文件，161 / 161、0 skip**。[逐例](gates/m4-behavior.json)。全量 `npm test` **exit 1**：433 文件，2,573 例，**1,993 通过、575 个原 v2 历史失败、5 个原跳过**。相对 M3 新增 25 绿，无新红、无旧绿回退、无删测或新增跳过；不是宣称整个仓库全绿。[逐案对比](gates/suite-delta.json)。

复跑：先以相应冻结源、旧档和 `real-runs.mjs <baseline|candidate> word:3:60` 记录 3,600 tick；生产包已构建时用 `verify-offline-release.cjs --plan` 查看隔离范围，提供两个本地发行路径、实际 SHA 及测试 Chromium 后可执行 `--premix` 或 `--final`，脚本拒绝覆写同名证据。对已有 WAV 重测无需浏览器：`python3 design/playtest/v6/M4/analyze-render.py`；独立值见 `independent-mix-timeline.py` 与 [审核说明](INDEPENDENT-AUDIO-QA.md)。
