# M5 冻结门禁

基线 `c08c3642f9c70ffae8b731290b7f9570cd2603e3`。Air，默认全测试发现规则，单 Vitest worker，未修改过滤器。

|门禁|结果|
|---|---|
|[typecheck](typecheck.log) / [assets:check](assets-check.log) / [build](build.log)|全部 exit 0；733 个离线素材|
|[专项](m5-behavior.json)|42 个文件，256/256；M1–M5 及触及的旧交互|
|[完整 npm test](suite-delta.json)|440 个文件，2,610 例：2,030 通过，575 个既有 v2 失败，5 个既有跳过；exit 1|
|[基线](baseline-provenance.json)差分|1993→2030 绿，新增 7 文件、37 例全部通过。原绿变红/缺席、删除、添加跳过、新增失败均为 0|

### 先红后绿

- [首轮原始差分](round-1/suite-delta.json)及[原始输出](round-1/working-full-vitest.json.gz)保留。四个旧文件的通关夹具仍用原先的出阵、结算或版本标记约定：灯船、潮汐重进、巡防和主线旅程，合计 8 个失败；另有一份纯 Node 冻结试验因为新增了对整套 Phaser 视图的运行时依赖，未能收集。当天没有将这些归于「历史债」。
- 旗位的视图层修复为由生产 Scene 注入原有 `actorGeometry(...).head`；真实绘图的尺寸/定位没换，未伪造浏览器 window。原始 frost-clasp 试验保持不变，原样重新通过。其他旧例改用正式 Campaign 房间阵形和 Runtime 的真实逃散/击杀分流；继续等最后的延迟尸爆，并核对每个实际结算名额。保留武器/任务/原始伤害/首通/灯船与冷读的行为断言。新增/重进远征的版本标记与既有进行中档分别验证。
- 本地重启前，三门以及 42 文件的 256 项已跑完。恢复后检测到完整全量 JSON 时间仍为首轮，旧进程已结束；比对产品和测试输入未变化，只重跑当时还没有结果的完整门。
- [原始基线](baseline-full-vitest.json.gz) / [候选](working-full-vitest.json.gz)，按文件+原断言全名+重名序号对齐。[三门、构建条目和环境](environment.json)：`game-yNtsm49U.js`, `c66bb898df9403d0310d29aa1fcaecd1857cfb15565d0bd8f5a1f3118df498c5`。[生产输入](frozen-production.json) 1278 文件、[整个测试冻结](frozen-inputs.json) 1890 文件；两者门前门后均一致。

未把浏览器/玩家反应的证据混入 CLI 门禁。M8 仍需真正处置 575 例旧红并以全量 exit 0 验收。
