# 战斗打磨：让招式离手、走完、落在该落的位置

这轮针对两个被层层贴图盖住的技能和剑士六段普攻。没有改碰撞尺寸、伤害、冷却、索敌、输入窗口、职业装备或存档。训练预设的 U 是剑士一线潮、法师引炉柱；主线剑士初始是一线潮在 P，法师引炉柱需解锁后装备，两者不要混为一谈。

## 到底改了什么

- **一线潮**：持剑蓄水 → 从原有剑尖释放 → 青色水脊沿真实弹体的速度和方向展开，下颌、亮眼、背鳍、浪尖和折光随弹体弯卷，身后的长度不超过已行进的距离。穿人时仅在实际付出伤害的位置短暂分成两股水花，格挡与破势保留各自的反馈。弹体消失，身形同时消失；没有把整张龙画从人物的位置平移过去。
- **引炉柱**：杖尖收拢余火，施法时记录实际杖端与落点；火种先飞到固定地面，裂纹逐渐张开，实际喷发帧才从根部推出错峰火舌、亮芯和飞炭。施法者走开、转身不会拖动火柱。移除了脉冲上额外叠的一张火图；保留了实打实的灼烧、浮空、借火提前喷发。
- **剑士六段 J**：探锋、回刃、贯步、挑烬、回环、断誓分别改变承重方向和收势；使用原有高分辨率动作帧，不冒充“新画了六套角色”。短拖痕取最终画面上的手与剑尖，随人物移动；贯步沿直线抽锋，上挑和回刃沿角度相反的弧线旋转。原来 J6 只挥空就有一道地裂，现在只在真实打击回执该出现时才有。没有额外延长停顿。血月终结的挥风保留，空挥不会播放命中低频。
- 原本保护了朝向、手动纵深瞄准、已消费耐力、起手可取消性、已发射实体的生命期。新光效只读取这些状态；没有为演武场或测试环境写逻辑。仍使用已有图集和自绘几何，无外部素材或依赖。

## 实机对照

Air，独立临时 Chrome headless profile，原生 WebGL / ANGLE Metal Apple M4，1280×720。基线为 `9347ccd`，候选为本分支。每个用例从标题点击「进入演武场」并选职业，以相同的真实按键走位、放招，固定模拟起始 tick。诊断接口只读；没有注入存档或修改战斗状态。Playwright 控制时间以便按帧截图，**不是 FPS 跑分，也不是主观打分**。

| 同一操作（前 → 后） | 起手至释放（模拟时间） | 起手至首个实伤 | 原生结果 |
|---|---:|---:|---|
| 剑士 U 一线潮 | 116.7 → 116.7 ms | 416.7 → 416.7 ms | 前排 100→54 HP、后排 245→229 HP；远处未命中。 |
| 法师走入射程后 U 引炉柱 | 100.0 → 100.0 ms | 416.7 → 416.7 ms | 前排 100→25 HP 并浮空；后排及远处未命中。 |
| 剑士背向敌人连按六次 J | 各段均经过起手 / 攻击 / 收势 | 无 | 每段至少两个已渲染有效帧，六段全无玩家命中、全无 hitstop。 |

记录：[真实浏览器回执](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover-combat/browser-receipt.json)；同输入按帧对照：[水刃](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover-combat/swordsman-AB.webp) / [火柱](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover-combat/mage-AB.webp) / [六段普通攻击](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover-combat/chain-AB.webp)；[1:1 实战接触近景](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/sakura-takeover-combat/contact-detail-AB.webp)。
上行是改前，下行是改后。拼图时间是按键后的显示时间；表中时间是模拟时间，命中停帧时两者不同。

## 核验与复现

- `npm run typecheck`、`npm run assets:check`、`npm run build` 通过；资源清单 387 个资源、163 张图集、1388 个载入帧。
- `node_modules/.bin/vitest run tests/v3 --maxWorkers 2`：43 文件、308 项全部通过（基线是 305 项）。新增三个测试覆盖同一场景中的命中/空放分支、炉柱落点及杖端、真实弹道和空挥音效；未改已有断言。
- 浏览器：`python tests/v3/takeover-carriers-browser.py --before /path/to/baseline/build --after /path/to/candidate/build --out /tmp/ink-evidence --raw /tmp/ink-frames --chromium /path/to/Chrome`（Python Playwright + Pillow）。六场独立浏览器会话，无页面 JS 异常或 HTTP 4xx/5xx。
- 旧 `role-ink-browser.py` 对这两招的「某张固定图集必显示」检查不再是现行美术验收。其它五职业绘制、旧素材都保留；当前脚本改为检查载体生灭、实伤和同帧截图，没有把一张静态贴图留着专为通过旧截图检查。
- 这些检查不会证明七个职业的所有招式都重新设计过，也不包含体感音量或长时间帧率测量。
