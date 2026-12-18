# 伊芙拉与四城居民验收

起始提交 `64887ac`。模块验收使用独立构建 `work/guide-qa/build/app/game-CPLUj5SB.js`。

## 1. 实现与证据

| 项目 | 状态 | 证据 |
|---|---|---|
| 六章路签 | 代码与自动验证通过 | [引导](../../../../src/domain/lamplighter.ts#L37)覆盖首次见面、进行中、远征归来、跨城及结局。使用真实旧存档验证第一章回城交付、第十三响回城、霜境转守火庭和结局处理。 |
| 四城出场与可操作引导 | 代码与自动验证通过 | [城镇场景](../../../../src/game/scenes/Scenes.ts#L124)放置同一位引灯人。[路签面板](../../../../src/ui/Lamplighter.tsx)支持按需开启、走地面路签、聚焦远征、搭乘已开放驿路、查看追踪支线或主线。 |
| 四城驻地服务 | 代码与自动验证通过 | [居民资料](../../../../src/data/districtDesks.ts)区分立绘、称呼、在地对话与锻造提示。东堤吊索、沉月选泊、雪沟伤药和三类强锻继续走原功能。 |
| 角色与许可 | 资源检查通过 | 六张新立绘已登记[来源与许可](../../../../LICENSES/district-people.md)。守火庭索恩、灰港佟叔与伊芙拉使用项目内原立绘。 |

## 2. 命令结果

- `npm run typecheck` 通过。
- `node_modules/.bin/vitest run tests/v3/ivra-campaign-guide.test.ts tests/v3/ivra-roadwatch.test.ts tests/v3/district-roster.test.ts tests/v2/ashen-ending-preview-gate.test.ts tests/v2/ashen-practice-return-focus.test.ts` 通过，5 个文件共 24 项。
- `npm run assets:check` 通过，校验 408 个实际资源、167 张图集、1412 个载入帧。
- `node_modules/.bin/vite build --outDir work/guide-qa/build` 通过，258 个模块，入口 `game-CPLUj5SB.js`。

## 3. 旧测试变更

既有测试期望未修改。新增 [引灯人全程验证](../../../../tests/v3/ivra-campaign-guide.test.ts)。

## 4. 设计取舍

路签由玩家从城镇 HUD 或现场人物开启，远征中不弹出。跨城引导使用原有驿路与解锁条件。守火庭、灰港、沉月和霜境分别突出开锋、补甲、调露和哨火回锻，四城沿用原来的锻造账本和价格。

## 5. 实机复核

整合构建 DuZB28fI 已用隔离的 Chrome 上下文完成 [新档实走](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/ivra.json)、[灰港、沉月、霜境与当地服务](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/district-services.json)、[首胜交付及驿路](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/chapters.json)。见 [沿途调查验收](../moonrise/REPORT.md)。下列步骤可供复查。

1. 新旅程接近守火庭左侧的伊芙拉，或者点击「问伊芙拉」，选择照路去见璃灯，确认路签从玩家所在处画到璃灯脚下。
2. 载入第一章真实首胜收据，回城后确认伊芙拉提示交付，实际交给璃灯后可从引导选择去灰港。到灰港确认弦生路线与佟叔的锻造、吊索菜单。
3. 载入沉月与霜境旧档，确认鹭砂、冬钉的不同立绘及锻造提示，并可从伊芙拉处查看本地帮手和当前主线。打开进行中的委托舆图，手动点出发，确认战斗中无引导入口。

## 6. 逐帧拼图

模块涉及城镇交互、对话、美术和既有功能入口。[实机关卡引导](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/town-guide.jpg) · [驻地居民与铁匠](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/moonrise/captures/workshops.jpg)。战斗动作见整合报告第 6 节。
