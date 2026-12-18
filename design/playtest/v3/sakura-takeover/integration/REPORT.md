# Ashen Oath · 接手整合验收

在 `9347ccd` 的独立分支复用并完成了中断前留下的战斗改动。以下结果来自 Air 上的整合生产构建 `g3omSMT1`。

- **开新档走通第一趟。** 标准法师从标题页开新档，见伊芙拉、进入演武再回城、顺地面路签找璃灯、接任务进地窟。林路 → 炭窑 → 赫尔 → 归城交接；浏览器冷刷新再继续，主线仍为待交付。未改血量或存档，零页面错误、零资源请求失败。[原始结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/integration/first-expedition.json)
- **七职业连通。** 由标题进入演武，从七职业各检查四个代表主动槽和觉醒；七个觉醒均发出完整阶段事件。[结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/integration/seven-jobs.json) 这是功能验收，不是强弱平衡、全技能重做或帧率结论。
- **自动检查。** TypeScript、生产构建与资源检查（388 个资源、163 张图集、1,388 帧）通过。V3 共 313/313；历史 V2 原有 732 个失败、401 个通过、5 个跳过，按文件、完整用例名和重复计数比较无新增失败。[基线对照](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover/integration/legacy-delta.json) 没有改任何旧测试期望。

[技能逐帧对照](../../sakura-takeover-combat/REPORT.md) · [七职与触控](../ui/REPORT.md) · [伊芙拉与弓手](../../ivra-roadwatch/REPORT.md)
