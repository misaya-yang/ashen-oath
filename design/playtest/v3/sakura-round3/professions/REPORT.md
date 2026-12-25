# 六职业：先打到，再决定怎么接

六种跟招绑定**实际命中、实际挑空、或实际吸收的盾伤**，不因按出前一个技能就触发。不增加一个通用伤害乘区，也不增加全局顿帧。一次确认只给一次短窗口；跟招仍要自己输入、支付原有消耗、遵守原有冷却。普通释放和已有觉醒保留。存档、职业等级和栏位格式没动。

| 职业 | 新玩法（默认键） | 第一间真实遗窟里的结果 |
| --- | --- | --- |
| 星契法师 | J 的杖弹命中，再按上/下＋凝霜涡（新档副栏 3，进阶版寒井也支持）。主动把涡放到命中地点相邻的纵深，不追踪敌人，不能超出射程。 | 按下＋3，原来冰涡在 y≈446，新版实际生成在 y≈508。上下对应两条相差 124 的路线；不选方向仍是原版。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/mage.webp) |
| 惩戒圣骑 | U 的近刃把活敌挑起来，接 I。原本的圣火波斜向空中，只调整这同一枚贯穿波的弹道，不新增追踪弹。 | 遗窟里 I 的单枚波实际命中 U 刚挑起的同一只敌兵。只中远处的延迟余波时不能抬线。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/paladin.webp) |
| 幽影刺客 | I 真正穿背命中，朝起手位置＋Shift；沿斜线收回到原本深度，不是无条件传送。也可继续留在背后打，不追加回斩。 | 斜向接近后，原地形普通左闪 y=459→459，新版返影 y=457→433；最大回程为 166，仍消耗正常气力与闪避冷却。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/assassin.webp) |
| 铁壁守卫 | I 真正吸收敌方伤害后，朝面向方向＋U：交出剩余护盾，把上挑和延迟余震换成贴身破架、横向推离。无方向 U 仍可留盾挑空。 | 敌方远程打入护壁，余盾 68.6；新版出盾后为 0，盾沿击中近兵，原版同输入仍有 68.6 并放出延迟冲击。更强旧护盾不冒充本次 I。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/guardian.webp) |
| 狂怒祭司 | I 直击并把可牵引的敌人拉进锤距，再按下＋U。砸身前 58 的落点，更强破架，放弃原锤继续向前的两段地裂。 | 原版有 x≈298 的起锤和 x≈406、514 的两段余震；新版只砸 x≈234，击中实际被拉过来的目标，没凭空砸中后排。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/priest.webp) |
| 元素魔导士 | I 命中挂冰，接 O 优先给那名仍在范围、带冰的敌人首雷。首目标破架提高，少跳一次；打无冰目标仍是常规连锁。 | 遗窟中首道雷真的打向原冰兵，触发碎冰。在这个自然队形里它也恰是普通首目标；另用双敌交换远近的同场模拟，确认新版首击仍去冰兵、普通版会改打近敌，总跳数少一次。 [帧图](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/elementalist.webp) |

**怎么核的。** 在 Air 上，以 96f0bc4 的生产包 `CZaFjGZa` 和这轮代码（b88b78d）的生产包 `BnKIWdu3` 各开六个全新、隔离的 Chromium 配置。点击角色，从真实标题“快速遗窟”进入第一房；只发原生按键，用只读事件、实际敌方 HP/架势、弹体、区域和人物坐标核验。改前、改后各六条流程全部完成，没有脚本或资源报错，均未创建正式战役存档。每张图上、下两行是改前/改后，三列对齐到跟招实际起手后的 0、133、300 ms。模拟钟用于对齐动作，不是 GPU 帧耗时测量。

**回归。** 新的六组可运行战斗测试同时验普通分支与代价，例如错方向、过期或未命中的准备、只打中圣骑余波、守卫没有受击或旧盾更强、祭司放弃远端命中、元素近敌抢先。沿用手柄/触屏通用输入，普通技不因 W/S 改瞄准；此次六路原生实玩覆盖键鼠，没有逐职业拿物理手柄再打六轮。类型检查、生产构建与 394 项资源通过。V3 **335/335**；V2 **410 过 / 723 个既有失败 / 5 跳过**，与 96f0bc4 的失败用例逐条比较新增 0。

[六组输入与接触摘要](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/six-routes.json) · [完整双版本、十二条经过核验的状态与事件（gzip）](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-round3/professions/native-traces.json.gz)

复跑：先在工作树 `npm run build`，在回环地址启动这份构建；运行 `python tests/v3/class-follows-browser.py --url <本地地址> --out <结果目录>`（需 Playwright，可指定 `--chromium`）。对旧版同跑加 `--before`。固定局面：`npx vitest run tests/v3/class-follows.test.ts`。
