# M6 冻结门禁

基线 `bd32e1dffc34bafc4b4df3f1fe94d5711cc908f5`，Air，1 个 Vitest worker。没有更改测试发现规则。下表只讲命令行门禁；实机画面与输入轨迹另见 [M6 报告](../REPORT.md)。

| 项目 | 检查结果 |
| --- | --- |
| [typecheck](typecheck.log) / [assets:check](assets-check.log) / [build](build.log) | 三项退出 0 |
| [行为测试](m6-behavior.json) | 62 个文件，531/531；包含全部 M1–M6 及触及的历史输入/音频/阵型/战役收据 |
| [默认完整 npm test](suite-delta.json) | 445 个文件，2678 个用例：通过 2098、失败 575、已有条件跳过 5；实际退出 1 |
| [完整前后对照](suite-delta.json) | M5 440 文件、2030 绿 / 575 红 / 5 老跳过。M6 新增 5 文件和 68 个用例，原绿变红/缺失、净删除、增加跳过、新增失败均为 0。仅修复旧红 0。 |

比较键为相对路径 + 完整测试名 + 重名序号。两条 v3 手搓测试的旧名把 10% 直接写进标题，正好被 FR-M6.3 改成了 8%：[完整原名与新名](suite-delta.json)中分别列出。这 2 条在两版均为绿色，命中对照与原有数值取整容差仍在；没有按子串批量忽略任何其他旧名。全部旧红和旧跳过继续执行/显示，M8 才能签署最终零失败。

- [原始 M5 输入](baseline-provenance.json)、[原始测试结果](baseline-full-vitest.json.gz)、[候选测试结果](working-full-vitest.json.gz)，[日志](npm-test.log)保留真实退出码。
- [生产树前](frozen-production.json) / [后](frozen-production-after.json)：1281 文件，`f489c5a9b495a15870318964ffc9e40e97c38a5aebe78e9a69724f45555003b0`。
- [源、测试与所读存档前](frozen-inputs.json) / [后](frozen-inputs-after.json)：1914 文件，`8b362a8b0b5a5e55969d3629fcf410093d732533e76d333cb18f395ef7634730`。
- [构建信息](environment.json)：`build/app/game-BCqBrMP1.js`，SHA-256 `54bd3375dbe87a1743a6495ae658f6dbd5a78efa68c01f5b082898f663632b53`。
- [真实手搓支付](../DIRECTION-COMMANDS.md)；[旧的非手搓裸装旋转](legacy-rotation-probe.txt)：实测与 M5 同值，留存独立未过阈值，未用于虚报均衡或篡改默认测试总数。
