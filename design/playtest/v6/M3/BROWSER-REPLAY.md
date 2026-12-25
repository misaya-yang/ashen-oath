# M3 浏览器复核手册

**这里不需要、也不应读取现有的 Chrome 浏览器资料。** 仅用测试浏览器临时 profile；凭仓库的 v2 夹具打开 localhost 生产构建，按完关掉。服务端仅绑定 127.0.0.1。未获系统运行许可时请留「未签收」，绝不拿模拟截图 / 渲染器测试当成实机。

**正式的一次性组合验收（M2＋M3）：** [受限命令](verify-local-release.cjs)以三份固定 SHA、三个 loopback 端口（8090/91/92）启动，不开 Finder 或正式浏览器。运行且只运行 `--plan` 会仅展示计划；`--capture` 才开临时 Chromium、写原图。由平台正常批准后一次串行运行；已有输出拒绝覆盖，不重复请求旧审批。

```sh
env M3_RELEASE_SHA=7bf3cfedf8c1d4dadc1b37c7ac50aa510d6585a43ee68731b3a32ca220a52cc3 \
  PLAYWRIGHT_MODULE=/Users/yang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
  BROWSER_EXECUTABLE=/Users/yang/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell \
  node design/playtest/v6/M3/verify-local-release.cjs --capture
```

独立复核其中某一项（仅在无已运行实例且有正常许可时）：

1. 冻结的 M2 基线必须是 `dc3b4f65a6da9ece4a3ef65d3d5b26f71686447f`、入口 `5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f`。单独开临时目录，放该签名的主包；在其目录用 `python3 start.py --no-browser --port 8091`。实际 M3 交付包在其另一个目录，另启 `--port 8092`。两者静态素材来自对应提交；测试脚本不替换正式 8080 用户存档。
2. 用正确的本机 Playwright 和无头 Chromium 可执行文件（环境变量 `PLAYWRIGHT_MODULE`、`BROWSER_EXECUTABLE`），随后把 `PLAY_ORIGIN` 填为该构建来源、`M3_EXPECTED_SHA` 填为最终核验的主包 SHA（不提供即拒绝启动）。以下命令展示参数，不自动开服务、不会登录网站。
3. 在项目仓库根目录依次执行（每条只运行一个无头浏览器，场与场之间用独立上下文；真实幕间换相先打一个主线、一个军主的两种计时）：

```sh
node design/playtest/v6/M3/capture-evolution.cjs baseline frames motion blade dive frostking marshal4
node design/playtest/v6/M3/capture-evolution.cjs baseline wall frostking marshal4
# 改 PLAY_ORIGIN 和 M3_EXPECTED_SHA 为最终签名候选的地址、摘要，再运行：
node design/playtest/v6/M3/capture-evolution.cjs candidate frames motion blade dive frostking marshal4
node design/playtest/v6/M3/capture-evolution.cjs candidate wall frostking marshal4
```

- `frames` 使用受控浏览器时钟，可以停在一张图上算裁切、观察角色 / 预告 / 文字；不能验证 FPS 或墙钟。全图 1280×720，真实画面+原生 HUD；每帧有 state、世界/摄像机坐标和 PNG SHA-256。使用与游戏综合输入对齐的固化普通按键、右键短蓄，不注入位置/血量或强制台词。有错误 HTTP、跨域、shader 或错误主包，拒绝当作验收。
- `wall` 保留真实系统的 `Date`、`performance.now`、请求动画帧及调度器。保存逐显示帧的 view state、相机、真实事件，并报告从首先可见状态到首先结束状态的差值，以及两端采样后可证明的较宽时间区间；该值不是有人听过/读过短句。基线无统一原生导演视图，不能把空值解释成零毫秒。
- `motion` 是 10 名敌人的第一地窟，观察滚动离地、真实砸中前后 0/1/2/5 帧；`blade` 是剑士根庭，攻击间隔 23 tick 后出第四段 / 第六段，从鼠标右键起收出重刀，4–6 连续有效帧；`dive` 必须使用真实墓陨合法学装的版本，重砸落地与普通落地分开。按 `M3/REPORT.md` 已观测实战判断，不能仅凭子元素存在就说可读。
- 图、数据与代码只留原仓库；不上传资料库。把检查失败也留在对应采集 JSON 中，重新选场景时不能覆盖旧记录。正常退出 HTTP 服务。页面未绘成、显卡错误或阵容未触发要明确标为无效，不拿第一帧黑屏充数。
- 可在已固定的两个样本之外追加其他 10 份真实冷档，无须更改场景配置：`rootwarden bellsaint tidalwidow frostking sunbeast ringless marshal marshal1 marshal2 marshal3 marshal4 marshal5`。没有采集到的首领只有真实战斗逻辑数据，不声称已逐只在原图检查。
- 对应场景前、后原图均已保存并通过哈希验证后才能运行 `python3 design/playtest/v6/M3/make-contact.py frostking`（其余角色同理）。如果缺图，程序退出；不生成占位图。

### 第一轮实拍发现问题后的锁定复验

- 已完成首轮 169 张的版本是 `7bf3cfed…cc3`。首领气泡被 DOM 血条覆盖；真实旧剑士档实际关闭了战斗特效；竖屏第一次自然显示会短暂使用 219px 画幅。同时，旧版启用完整键流的四次自然时钟并未打入二相。不要读这些文件的后缀猜结果；见 [首轮实拍索引](browser-proof.json)。
- 新[限定范围验收](verify-focused-release.cjs)拒绝相同版本与覆盖既有结果。精确新包 SHA 必须与本机 `build/app/game-*.js` 和实际响应 bytes 一起通过。仅起 127.0.0.1:8093 和一个无头浏览器；每项独立临时 context。新图一律在 `M3/focus-<新包 SHA 前12位>/`。默认 `--plan` 不开程序、不联网、不写档。
- 两个既有 390×844 关卡：继续前安装被动 rAF 采样和浏览器合成帧记录；区分首个真正 play+非遮罩/非 inert 状态、稳定画幅、相邻真实合成帧时间戳；采集本身不改成受控时钟。
- 寒骨王和赤冕军主：用[从普通攻击合法保存](candidate-threshold-provenance.json)的临界冷档作原生时间实验，不输入键、不动任何网页时钟。另用原始较早冷档和初版输入，逐帧采集 0.15/0.45/0.7833/1.18s 与恢复后的五张；画幅、原生台词/血条位置与相机一起记录。
- 根庭剑士 + 十怪守卫各三个选项对照：「关效果/不减闪」「新档默认：开效果/减闪」「完整：开效果/不减闪」。只改离线夹具中正式设置，查看实际产品的 settings 再记录；所有实机静音。相同一系列真实物理键与鼠标，停止于同一行动 phase 的预注册序号，将真正游戏 tick、角色和刀尖位置、首个受击事件、相机和哈希与原图同存。若物理 tick/姿势不相同，不能把帧差当作单一色带的效果量。
- 运行仅限可正常批准时，在仓库根目录执行 `env M3_RSI_SHA=<实际新生产入口的 SHA-256> PLAYWRIGHT_MODULE=<已安装的本机 Playwright> BROWSER_EXECUTABLE=<已安装的 Chromium> node design/playtest/v6/M3/verify-focused-release.cjs --capture`。无源码网络下载、不用正式用户浏览器、图片不离开本机。
