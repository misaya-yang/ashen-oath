# Air 本地复跑 M9

从仓库根执行。M8 和 M9 必须分别构建，不能把相同 `build` 两次标成对比；若主机压缩工具不同，可能有不同内容散列，应在每次复跑记下实际值。全部浏览器脚本只向 **127.0.0.1 上的本地成品**请求资源，启用独立临时 Chrome 用户配置，不接触使用者自己的浏览器、存档或云端部署。

```sh
# 切到对应版本的独立 git worktree 后，使用现有依赖 / lockfile。
npm run typecheck
npm run assets:check
npm run build
npm test -- --reporter=json --outputFile=/tmp/m9-full.json
```

- `DNF_BUILD` 是绝对路径，指到冻结的 M8 或 M9 的 build 目录；脚本对 build/app/game-*.js 校验散列。`M8_BROWSER` 指向系统已装的 Chromium 可执行文件；`PLAYWRIGHT_MODULE` 指向本机安装的 Playwright。需要 Node、Python 3 + Pillow 和 ffmpeg，不用登录。
- 近似复跑：`DNF_BUILD=/path/to/m8/build node design/playtest/v6/M9/reproduction/endless-release.cjs before`，M9 用 `/path/to/m9/build` 和 `after`。相同方式跑 `boss-action-release.cjs`（可加单个 boss 名只作临时抽测；生成全套报告时不加）、`company-release.cjs` 和 `frame-pacing.cjs`。只在自己的输出副本重跑，因为会重写各自的前后记录。保存素材清单与输入脚本可逐项抽查；浏览器并非文字快照测试，同控制器跨两次真正进场的异步装载/帧边界可能使动作选择或数值不同。
- `boss-action-release.cjs` 直接打开 M3 真实达成的 12 个在场存档，不篡改血量或动画。等待每个角色真实攻击并记录动作，主动应对直到第二阶段，然后采同样的状态；**不**宣称 1,551 招均由此在浏览器自然触发。
- `company-release.cjs` 冻结正常城镇档、原生点击无尽、实际发键。3 波从普通至精英并进入第4波；视频保持144 ms 采样间隔，对齐操作记录，并非从全速视频插帧。场内 `CombatSystem` 的事件 ID 过房重置，`Runtime.combatLog` 的 512 条窗口却跨房：复查相邻样本共同后/前缀，只记新追加的事件，避免把上一波的拾取/伤害记到下一波。
- `frame-pacing.cjs` 在真实墙钟下，读已达成的十怪档；全特效/减特效各开新浏览器上下文。抽样期间不按暂停/进入标题，p95 只计算活人且至少八个敌人的 requestAnimationFrame 间隔。不是长时热稳保证。
- `node design/playtest/v6/M9/reproduction/attack-catalog.mjs <m9-repo> <out> after` 枚举真实首领/精英/杂兵/不同模式的工厂，自然链优先，部分条件连段按原动作分支隔离激活，来源记录在每个条目。不同运行方式不能混写。耐久矩阵用 `field-trials.mjs`，前后根目录与版名分开。
- `python3 design/playtest/v6/M9/reproduction/compose-field.py` 拼接实拍图；`python3 design/playtest/v6/M9/reproduction/independent-check.py` 校验所有门口的生命、截图哈希、录制哈希和产出指标。company-map.py 单独生成真实 XY 轨迹图。
- `python3 design/playtest/v6/M9/reproduction/final-gates.py /tmp/m9-full.json /path/to/m9/build` 对 M8 全仓原有测试身份逐一对账并生成 `gates/verified.json`。之前已缺输入的 3 个私有存档用例单列，不算通过，也未新增 skip。

录制器只在启用视频时建立临时逐帧 JPEG 目录；两支录制脚本在编码成功后自动移除中间帧。若 ffmpeg 失败，逐帧图会原样保留，错误日志给出路径，方便重试。正式的命名截图、事件记录和最终影片不受影响。
