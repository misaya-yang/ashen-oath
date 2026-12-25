# M7 冻结门禁

Air 单 worker，基线 `04aff415159f268f750bf1aa7319176dcaf9958f`。没有修改 Vitest 配置，也没有按名称排除失败案例。此页仅记录命令行与物理输入对照，[里程碑报告](../REPORT.md)另列真浏览器截图、实际游玩和已知限制。

| 检查 | 结果 |
| --- | --- |
| [typecheck](typecheck.log) / [assets:check](assets-check.log) / [build](build.log) | 三项均退出 0 |
| [所有 M1–M7 及关联旧行为](m7-behavior.json) | 94 个文件：759 通过、0 失败、4 项原有条件跳过；退出 0 |
| [完整 npm test](suite-delta.json) | 总 451 文件、2733 用例：2153 通过、575 失败、5 项原有缺失私有档条件跳过；真实退出 1 |
| [冻结版本对照](suite-delta.json) | M6 445 文件、2098 绿/575 红/5 老跳过；本阶段净增 6 文件，新增绿 55，原红修复 0。原绿退化、未解释移除、新红、新跳过均 0 |

**精确身份对照：**相对文件名 + 完整案例名 + 同名序号；仅 [这 5 条](legacy-links-migrations.json) 因 FR-M7.2 主动更换旧四件规则而改名，每一条分别验证 M6 原名通过和 M7 新名通过。七条职业/2+2 等保留原名，绝未把混合文件当作整体豁免。原始增删也在 [suite-delta](suite-delta.json) 中公开，不把“保持旧名”当作“保持错误的旧设计”。保留历史失败交由 M8 正式清零，本阶段未声称全套通过。

- 复验：`python3 design/playtest/v6/M7/gates/verify-gates.py --check-built-entry`。也可加 `--candidate /path/to/current-vitest-report.json` 逐名检验实时重跑。
- [M6 原始计数和 SHA](baseline-provenance.json)、[M6 全结果](baseline-full-vitest.json.gz)、[M7 全结果](working-full-vitest.json.gz)、[M7 完整命令日志](npm-test.log)、[专项命令日志](behavior-test.log)。
- [单 worker 运行期间的真实 Git 版本](same-bytes-during-docs.json)：主线程另行提交一份 M9 文档，不属于生产或测试输入；保留实际前/后版本，逐字节核对其余所有字段均未变化。
- [生产树前](frozen-production.json)/[后](frozen-production-after.json)：1285 个输入，SHA-256 `4ae01d7624d4b6d7bf0ff98c6c59f0c27f7da8c53d570642a41b24d6a5147412`。
- [完整源/测试/读取的固定存档前](frozen-inputs.json)/[后](frozen-inputs-after.json)：1959 文件，SHA-256 `4a9dee7736c5f1a4ba9c219abb46612afc647c3238f9c4d94e1cc40777b48842`。
- [最终产物](environment.json)：`build/app/game-CjYM1z6G.js`，SHA-256 `c0fa0e58ce798889279314b8f748784b1ff184f4cd2ac369a72b8c924dc52071`。
- [旧档实际入账、强化洗练、六套控制组与冷读说明](../ledger/MIGRATION-AND-SET-QA.md)。
