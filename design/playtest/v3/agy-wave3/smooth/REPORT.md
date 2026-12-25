# 人群遮挡：结果不变，单项计算更少

**守卫八敌混战在改前和改后都是 60.00 FPS；没有证据表明整场更快。** 这次只优化人物相互挡住时的判定，并未调整画质、特效、敌人数、遮挡阈值或碰撞。一次真实战斗采下来的 937 对位置和姿势，改前改后 937 对结果全相同。用这些输入在同一 Chrome 里重复测量，遮挡计算本身中位耗时少 39%，但这段计算原本就很短。

## 真实游戏帧时间

在 MacBook Air（Apple M4 / ANGLE Metal）、Chrome 158.0.8127.108、1280×720、默认画质，以普通守卫键盘动作对阵无尽第一波八敌。两个构建只差 `src/game/animation/occlusion.ts` 一处；冻结基准的 JS 和已发布的 `C3vcnv4D` 逐字节相同。每次用新浏览器上下文，一次只开一个，ABBA 顺序，使用原来的 vault-performance-browser.py，不注入调试钩子、不改时间。

| | 改前 A1 / A2 | 改后 B1 / B2 |
|---|---:|---:|
| 实际 rAF 样本数 | 369 / 370 | 369 / 370 |
| 平均 FPS | 60.00 / 60.00 | 60.00 / 60.00 |
| rAF P95 / P99 / 最大 | 两轮均 16.7 / 16.8 / 16.8 ms | 同左 |
| 大于 20 ms / 页面错误 | 0 / 0 | 0 / 0 |
| 游戏 update P95 | 1.7 / 2.0 ms | 1.7 / 1.9 ms |
| 命中事件 | 22 / 22 | 22 / 23 |

这台设备在此场景已受 60 Hz 限制；0.1 ms 的轮间波动不是整帧性能结论。没有测低端设备、120 Hz 或完整游戏的 FPS。

## 同输入、同透明度的计算对照

遮挡本来会逐次遍历 24×24 的原图透明度网格；现在每个真正使用的动画帧只提取一次**有效躯干像素中心**。每次仍用最新坐标、朝向和缩放投影；按原有顺序计算前景透明度；达到三像素或指定面积比例后即可结束。缓存挂在弱引用的透明度表上，不会因房间素材卸载而持有它；原点、尺寸或躯干高度变化会重算。站位与遮挡结论本身不缓存。

另开真实守卫八敌混战，用普通按键 355 个显示帧、34 次命中，保存 937 对符合前后景深度顺序的实际人物姿势，不只挑中重叠的样本。346 对通过外框检查，207 对判定实际遮挡。暂停后，在**同一台 Chrome、同批对象、同样本序列**上先逐一比对新旧结果，再各预热并交替运行 12 轮。每轮重复整份记录 75 遍，共 70,275 次判断。中位数 **11.5 → 7.0 ms**（每次约 0.164 → 0.100 微秒）。这是专门的计算回放，不是 355 个真实渲染帧节约了 4.5 ms，也不涉及首次解码速度。

额外的独立逐格测试解码真实美术透明度：3,200 个输入组合覆盖双向朝向、小数缩放、同一帧换原点和高度，以及 0 / 28% / 38% / 100% 四档阈值。原有食音蛾实录遮挡两项也通过。TypeScript、387 项实际素材校验通过；当时的整套 v3 为 263/263 通过。

[实际 7 帧角色周边画面对照（上改前、下改后）](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/smooth/overlap-frames.webp)：推门前冻结时钟，实际用 D、I 和 J 行走与攻击，固定时钟仅用于对齐截图，不计 FPS。七组的模拟时间、主角位置、遮住主角的人数一致（0、0、1、2、2、1、3）；四组 256×180 RGB 逐像素一致，三组并不完全相同，不能称整帧逐像素一致。另做一次[同一旧构建 A/A 自身复测](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/smooth/pose-reference-repeat.json)，恰好是相同的三组也不完全相同。[改前改后逐张像素 SHA 与差异](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/smooth/pose-parity.json)。

[四轮完整帧率与 12 轮回放数据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/smooth/measurements.json)；[实际姿势输入，gzip JSON](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-wave3/smooth/native-pairs.json.gz)。构建哈希及测试外壳分开记录；集成版本的 JS 文件名会不同。

复测：从 `c557138` 导出旧 `occlusion.ts`，在同一目录放相同 `visibility-data.json`；用项目内 `rolldown {输入.ts} -f iife --platform browser --minify -n oldMask -o old.js`，新文件以 `newMask` 编译。运行 `tests/v3/occlusion-crowd-browser.py --chromium <Chrome> --url <冻结构建> --before-js <old.js> --after-js <new.js> --reuse-corpus <native-pairs.json.gz> --output <目录>` 可重放；去掉 `--reuse-corpus` 即重新实战采样。逐帧截图使用 `tests/v3/occlusion-parity-browser.py --chromium <Chrome> --before <A> --after <B> --output <目录>`。
