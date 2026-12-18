# AGY 断点接手：首个可玩战斗切片

一线验收完成，**不是全量改版完成**。基线 `BeH25hMU`，Air 本地构建 `Duq2KqZs`。未动用户存档、未改默认 8080、未推送。

## 1. 改动与证据
- FR1.1：恢复原设计命中停顿和击退，J1 4 帧 / 14px，J6 9 帧 / 70px，独立后续命中 2 帧，破势 12 帧，清房 14 帧。招架、终结技与清房的慢动作在硬停顿后接续。M0/M1 用固定数值验证，不读取实现表来给断言算答案。
- 命中判定：锤和盾沿用近战纵深而非射弹深度；短距离锤落点不再漏掉贴身小怪，实输入测试同时验证背面和线外不打中。未替换全部职业攻击动画或统一重做全部技能判定。
- FR3.3 接入：复用 AGY 的 7 张觉醒立绘，两个基础职业在实际浏览器中完成出场、四段、最终击、退出；最终击停 15 帧，并保持落地接触姿势。同目录 `awakening.json` 与两张 intro 图。
- 实际 Chrome 的同位置、同 J1 输入帧对照：停顿 **2 → 4** [拼图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-takeover/ground_1-BeH25hMU-to-Duq2KqZs.webp)，[原始帧读数](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-takeover/j1-fixed-input.json)。
- 从标题开始用键盘打通第一房的两波共六敌，真实进入灰窑，刷新后恢复同房间、六个击杀及同一份奖励（70 经验、70 烬魂、1 炭屑，不重复发放），满血清房。验证使用隔离浏览器数据。[实机收据](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/agy-takeover/first-room.json)。

## 2. 检查
TypeScript、生产构建、380 个实际资产清单和 `git diff --check` 通过。V3 224/224。全套旧测试未达到全绿：接手基线 750 个失败，本轮 732 个，按 Vitest 的具名失败列表无新增。完整计数及各命令末尾见旁边的 `*-tail.txt`。本地默认地址已核对实际返回新构建。

## 3. 调整过的历史测试
- M0/M1、M2、M5、M7、feel-contacts、room-clear-feedback、experience-flow：记录设计规定的硬停、慢动作和由此推导的输入/波次时钟，同时保留存档及跨波检查。
- vault-enemy-pressure：只在角色能行动时发觉醒，仍要求真实命中与首领恢复攻击。新增贴身锤、跨线锤、背向和线外对照。
- 两条旧首领回放重新固定 v2 的墙钟刻度；霜王端帽伤害、避让、原存档摘要，终王落刀、声像、静音断言未改。折镜仍必须命中同一原目标，观察窗口改长以覆盖招架停顿加慢动作。
- 浏览器首房步骤使用当前 E/Q/U 键位，并等待真实第二波；无直接存档写入、无注入战斗状态。

## 4. 尚未交付
AGY 余下的敌人/Boss、整套 VFX 图集、全职业动作和商用 UI 改版未在此切片里验收。遗留 v2 套件仍失败；不能把可玩构建说成整个 PRD 验收通过。
