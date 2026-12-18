# 首次进城：场景进度、返回与流畅性

## 复现与修改

在公开生产包 `BF5Aaasi` 上实际点击「开始新的旅程 → 选择职业 → 踏入守火庭」。桌面快网有时在 600ms 内已显示场景，390×844 模拟触摸页面在同一时点可为空：旧标题场景已经停止，但新城镇仍下载职业素材，运行状态保持 `Title / play / paused`，HUD 和进度都不可见。场景成功后恢复；未宣称用户截图中的等待已永久卡死。另用受控的资源响应延迟模拟慢网，确保看得到进度。

修复版 `CC-m1cjy`（`6124589`）：原生 viewport 上显示目标名称、进度和「返回标题」。无反应到 20 秒、资源传输失败或解码失败时用同一处明确说明，不把不完整场景交给玩家。返回不需要等待下载完成；正式档和独立地窟档仅在各自新场景成功初始化之后才替换，玩家可取消或回来继续旧档。原版重置独立档时保留远征纪录的语义不变；不更改存档键或战斗判定。

实测照片：[线上等待黑屏](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/before-waiting.jpg) · [慢网加载](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/after-waiting.jpg) · [404 回退](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/after-error.jpg) · [20 秒超时回退](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/after-timeout.jpg)。

## 渲染实测

`dc2b1ac`（`UXbxYuVn`）只关闭 1280×720 framebuffer 的 4×MSAA，不降低画布分辨率、不关贴图线性采样、不减层、不隐藏角色、不改判定。程序生成图形的轮廓少了一层硬件亚像素抗锯齿。所有数据在同一 MacBook Air M4 的 Chrome headless，以实际键盘走动、渲染帧 `requestAnimationFrame` 计时，不是只看模拟循环的 CPU。

| 后端 / 状态 | 版本 | 帧数 | 均值 FPS | p95 / p99 | >25ms 帧 |
|---|---|---:|---:|---:|---:|
| Metal / 走动 | 线上旧版 4× | 256 | 60.00 | 16.7 / 16.8 ms | 0 |
| Metal / 走动 | 新版无 MSAA | 255 | 60.00 | 16.7 / 16.8 ms | 0 |
| SwiftShader / 走动 | 线上旧版 4× | 105 | 24.80 | 50.1 / 66.7 ms | 104 |
| SwiftShader / 走动 | 新版无 MSAA | 253 | 59.53 | 16.8 / 16.8 ms | 2 |

守卫从 x=282 走到 x≈774 再返回；未改 60Hz 模拟及角色物理。本次只能确认软件渲染在该机上的影响、硬件路径基本不变，不能推断用户打开游戏时使用了 SwiftShader。画布实测均为 1280×720，WebGL 样本数 4→0，静立与走动两组对照人物位置、纹理和姿态相同；[静立](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/town-comparison.jpg)、[走动](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/walk-comparison.jpg) 图均为左旧右新，RGB 每通道平均绝对偏差 0.398/0.476（满量程 255）。详见 [收据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/observations.json)。

### 实际委托路线与尚未解决的边界

同机沿用户入口接取璃灯 q1，再在城里往返、进入缠根庭院首房并对三个敌人走位。两后端均以冷 GPU shader 磁盘缓存、1280×720 测四个区间。Metal 在城镇/地窟所有区间都是 60.0 FPS、p95 16.7 ms、p99 16.8 ms；单独的首房切换有一次 132 ms 浏览器任务（未掩入走动样本，其中 840×212 灯光图层上传 78.6 ms）。

SwiftShader 新版在这条路线中，冷/热首房分别约 22.7 / 31.5 FPS，p95 50 / 50 ms（另一组回放分别约 25–31 / 20–20 FPS），仍非流畅，故不能把守火庭轻负载的 59.53 FPS 外推至首房战斗。房间创建阶段可见 1536×512 图层上传 93 ms 和 840×212 灯光层上传 92.4 ms；城镇首次实际使用 TILESPRITE shader 链接 183.2 ms。走动区间抽查没有再出现超过 50 ms 的浏览器主线程 Long Task 或同步 shader 链接，仍会出现一段 650 ms 帧间空档，尚未确认其具体浏览器或 GPU 进程阻塞。

另试降低背板分辨率、去除装饰性轮廓、改用批处理白纹理做幕层，三者在这组软件路径均未取得一致改善，未纳入发布。不要根据此测试断言用户设备就是软件 WebGL。原始区间及对照见 [任务渲染收据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/scene-transfer/q1-rendering.json)。

## 校验

- `npm run typecheck`、`npm run assets:check`、`npm run build` 正常。
- 全量测试（`--maxWorkers=2`）966 通过、731 旧 v2 失败、5 跳过，该版 V3/V4 没有新增失败。
- `tests/v3/scene-transfer-browser.py`：慢网正常加载、触屏 HTTP 404、桌面 HTTP 200 但损坏 WebP、触屏主动取消、浏览器时钟前进并触发生产 20 秒超时共五条都过；浏览器真实建立旧法师存档，在错误/取消后逐字比对并通过正常「继续旅程」进入旧剧情。慢网成功后才写入新铁壁守卫。
- 本机 WebKit MiniBrowser 2388 已走星契法师至 Town、无报错；不等于用户现场的 Safari/内置运行环境。不包括长时间温度降频或其个人存档验证，没有提交浏览器缓存、录像及原始大型图片。

### 加载对话焦点与无 WebGL 的开场

在旧界面，场景加载时焦点直接进入「返回标题」，会让再次按 Enter 意外重载；全屏控件又是一个独立的 portal。现在打开或变成失败态时先聚焦对话本身，Tab 和反向 Tab 只走到恢复按钮，场景恢复后全屏控件重新出现。生产浏览器五条真人输入路径含这两项断言。

使用独立 Chromium 进程的 `--disable-webgl` 在 390×844 触控 viewport 复现渲染不可用。原先 Phaser 中断在起始页；新版明确提示 WebGL，44 CSS px 的「重新读取」可以触摸，重复打开无页面异常。不等同于替设备启用 WebGL，也不把这种错误归为首房帧时间问题。
