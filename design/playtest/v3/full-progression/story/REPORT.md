# 第七盏灯的回信

**小禾不再只是灰港的一句条件台词。** 第一章把她护送回家、向璃灯交付后，可在第二章灰港弦生案前主动“替小禾在港簿上报平安”。不点也能接主线。弦生把报平安的灯描亮，在港图背面画出一条搬钟梯。

- 开下一次哑钟圣堂远征时地图才增加记号。墓市下门到铅封衣室，守卫未清或名单原页还未取时不能走；已有原页则无需重复拾取。清场后，上门仍通无字唱席，下门的实景门牌为“白布侧梯 · 直上第十三钟室”。选择省一战，也少得唱席的经验和战利品。首领仍在、声誓印仍要亲自取得并回港交付。
- 捎话不是接任务，不消耗、赠送或复制任何物品，不改等级、追踪和任务状态。收信、远征出发时拿到的地图、真正走过这段路分别保存。旧档不会因为打开游戏就多出一扇门；未救/未递信仍是原路线。后来补做救援也可回灰港捎话。回程追猎的岔路仍在抄钟回廊，和衣室的白布侧梯互不覆盖。
- 真的走过这段梯子之后，两种原结局各多一小段后日谈。无王黎明里桥灯已熄，小禾在窗下替弦生报最后一级台阶；长明守望里，换班人也沿梯而行，小禾教人在值夜簿背面画了布结。没有走过只保留原结语，不增加第三种结局或额外通关条件。

## 验证

Chrome 真实游戏输入，从仓库保存的**已完成救援、尚未交第一章**的旧档出发，在隔离的浏览器档案首次载入原始存档，不改任何存档字段、游戏状态或伤害。实走从交付第一章起算；不是宣称重跑了整个第一章。探索难度，普通键盘与游戏 UI；实战段用受控时钟加快测试，不用来估计 FPS 或正常游玩时长。

1. [璃灯交付后到灰港，另行在簿上报平安](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/01-letter.jpg)；接第二章后刷新页面、读游戏自动存档，旧按钮消失，弦生回执与[路线说明](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/02-chart.jpg)仍在。
2. 清掉封蜡墓市 8 敌、衣室 2 敌，亲手取原页；接近[白布侧梯实景门牌](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/03-entrance.jpg)，走进[第十三钟室](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/04-arrival.jpg)。实际路径 `market → vestry → chief`，59 次命中，唱席未访问、首领仍待击败、第二章仍进行中。再次刷新，仍在首领房。另用没救小禾的真实旧档，确认弦生给主线但不显示捎信选项。独立测试构建 `CzN5a1_9`，0 页面错误；[游戏记录](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/browser.json)。
3. 另在同一构建以游戏写出的实际章节检查点复测第一章出发、第二章两种交接、第 3–6 章各自的真实接取与出发，以及两种结局确认。通过的是这些交接和结局界面**而非一次从零连续通关**。[原章节复检结果](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v3/full-progression/story/chapter-replay.json)。
4. 专项领域测试 5 个及原章节衔接 4 个均通过，覆盖不能远程捎信、不能绕过清场/证词、旧中途档原样、不补发奖励、原上门照旧、两种合法结语。TypeScript 和 387 项实际素材检查通过，集成时整套 v3 305/305 通过。未改变原有测试期望。

重现：`tests/v3/white-cloth-passage-browser.py --chromium <Chrome> --url <游戏地址> --output <目录>`；章节回归 `tests/v3/chapter-handoffs-browser.py` 用相同参数；领域测试 `vitest run tests/v3/white-cloth-passage.test.ts tests/v3/chapter-handoffs.test.ts`。
