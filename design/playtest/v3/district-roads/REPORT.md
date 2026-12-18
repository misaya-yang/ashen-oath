# 地区敌群与城镇班底：原生实机核对

这轮没有改已有怪物的血量来提高“难度”。新开的远征在六章各选一个主线房和一个支线房，把重复单位换成需要另一种处理的敌人；其中五个偏空的支线房各补一名后援，不一次堆满屏幕。旧远征维持存档时的敌我编制。四种普通怪由陶瓮爆手（拉出火圈或抢杀）、续芯司铃（打断读条或处理短命纸灯犬）、分潮叉手（注意分叉两道实际弹道）与钉旗盾卒（正面格挡，绕过盾面争一个转身窗口）组成。普通敌人定义 30→34；纸犬是临时召唤物，无击杀掉落，不另计新品种。

三座后续城镇各有一位有姓名的当值人、两处本地设施，替代重复出现的同套商人、铁匠和导师；本地任务主角也分别有自己的立绘。原商店、工坊、技能传承和任务接口都保留。初始避难所没有替换。以下均在独立无头原生 Chrome 1280×720 中续读仓库内**实际玩出来的存档**，从城内走到 NPC 按 E，真实接取、出发、清房、执行现场互动；非调试器瞬移或补发物品：

| 城镇 / 真服务 | 可见结果 |
| --- | --- |
| 灰港城 · 盘索匠佟叔 | 找抄钟人承接原任务；进入封蜡库压印间。实见续芯司铃召出纸灯犬。清房、取原铜印、拉索取得证词副本，经新门到达实际首领房 `chief`；普通卷宗架路线未删除。 |
| 沉月水都 · 量潮人竹湾 | 找织沫承接原任务；按选择改靠北泊。首波实为鱼叉手 + 分潮叉手，后援仍见盐盾。叉手同时拉出 2 条预警，实际弹速为 (−254,−68.19)/(−254,+43.57)；不是换名字或重复播放贴图。 |
| 霜骸边境 · 军医绒枝 | 另访当地旗手，进入山口前壕；清掉霜尸/冲锋者/祭者后实走到包扎点解开白布，库存 0→1 凝烬药，再次按 E 不增。 |

- [三城新面孔](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/local-residents.jpg) / [三处街景](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/local-streets.jpg) / [三种现场结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/field-orders.jpg)。
- 每次存档输入 SHA-256、遇敌、奖励和异常统计见 [灰港](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/rope.json)、[水都](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/sounding.json)、[边境](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/district-roads/care.json)。三次均为 0 页面异常。截图不作 FPS 或全章通关证明。
- 四个编制与服务测试覆盖 12 房、同档重开、前后编组经济不变、奖励领取约束。旧测试 30 个普通怪物的常量更新成 34，并显式检查四个名单成员，保留原非 Boss 分类判定。
- 分开用真实战斗模拟器锁住另外两种对策：炭鬼引爆后向后跑，实测爆心不挪、半径 94、玩家无伤、只清房一次；钉旗盾卒的同一首剑打正面触发格挡，打未转过身的背面不格挡、伤害大于正面的 4 倍。
- 初次霜骸交互回归发现提示半径与后端交互椭圆不同：边上提示已出现，按 E 却够不着。对齐判定并补“伤药已取”，重跑取药通过。
- 本地复验：`npm run build` 后运行游戏，`uv run --with playwright python tests/v3/district-roads-browser.py --url http://127.0.0.1:5348 --out /tmp/district-roads`。支持 `--case rope|sounding|care`、`--chrome`。只在临时浏览器上下文写入测试存档。
