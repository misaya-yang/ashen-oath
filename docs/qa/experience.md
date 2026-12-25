# 接手一次改动，怎样避免把旧手感做差

先看 [当前设计与交接](../v7/HANDOFF-v7.md)、[V7.5 实玩基线](../../design/playtest/v7/V7.5/REPORT.md) 和本轮 `git status -sb`。一个提交可以同时包含几块改动，评审时仍要分别说明玩家在哪一步能感知它们。

## 代码与资料放在哪里

| 路径 | 维护范围 |
|---|---|
| `src/data`、`src/domain`、`src/save` | 招式与剧情定义、远征和经济、读档与迁移 |
| `src/game/combat`、`ai`、`animation`、`vfx`、`audio` | 真实出手和命中、决策、身体与挂点、画面、听觉反馈 |
| `src/ui` | 键鼠和触屏共用战斗快照、槽位及任务状态 |
| `assets`、`LICENSES`、`design/ART_AND_AUDIO.md` | 运行素材、授权和剪辑说明。改资源后执行 `node tools/check-assets.mjs --write` |
| `tests/v2` 至 `tests/v7` | 在跑的保护与回归测试。旧版本目录也参与全量测试 |
| `design/playtest` | 已登记的验收证据和部分测试输入。不可按目录年份批量清除 |
| `work`、仓库外临时目录 | 本人本次草图、长视频、浏览器缓存、原始帧。选定少量证据后只清本次输出 |

## 用同一次输入检查完整链条

| 改动面 | 至少复核 | 具体退化信号 |
|---|---|---|
| 普攻、走位、取消 | 七职按住 D 接 J，立刻切 A 接 J，再折返 D 接 J。比较蓄势、首次接触、击停、收势和第三段 | 已判伤还在抬手、脚下横滑、刀光穿过膝盖、换向丢段 |
| 技能栏、技能书、职业 | 同一房升级、自动补位、固定、换主槽、换页，随后实际按下对应键 | UI 可按而输入拒绝，主副槽同招，升级当帧仍锁住 |
| 敌人、地图、精英 | 斜冲锋的最后 180 ms、不可挡红技、低闪光、危险区内的安全孔、护锋打断、残碑换场 | 点击相同颜色或观察起手帧不能证明终帧正确。检查命中和闪避两条路径 |
| 首领与回血 | 同种子同装备对比纯进攻和主动防御。看累计失血、倒地、死亡、破招和受保护时长 | 只看通关或剩余血量会漏掉吸血覆盖、站桩全胜和一击致死 |
| 对话与奖励 | 结算、翻牌、主动拜访、抉择、手动交付、读档复访 | 进度假满、跨城同名串台、没完成前置就得到破局奖励 |
| 视听和发布 | 实机输出端静音录制，检查整段混音。桌面与触屏冷开。对照线上 release.json 与本地包 | 只跑配置测试、看截图数量或只比较 index.html 都不能验收 |

## 复跑

日常执行 `npm run verify`。它串起类型、全套 Vitest、资源、正式构建、七职平衡、主线和军主攻防、远征脚本。手感敏感改动要在修改前、后各自打包。将两份产物放在不同的仓库外新目录，同样运行下面的采样。

```sh
out=$(mktemp -d)
node tools/stage-pages.mjs "$out/site"
python3 tools/play-v7.py "$out/site" "$out/frames"
```

Python 使用已安装 Playwright 的独立环境，只用无头 Chromium。需要时传 `--shell /绝对路径/chrome-headless-shell`。脚本在回环地址提供临时只读站点，独立上下文从新档开始，采 7 × 21 帧和竖屏按键，失败会返回非零。逐帧查看图、实际听取录制文件是单独的评审步骤。合入时记录变化原因和旧测试变更，保留真实证据。

## 炉纹与行进

- `tools/play-v7.py` 为每个职业另开隔离角色，记录实际可见的八张行进帧，原折返连段输入保持不变。检查肩胯、脚底、持盾状态和施法前后的器械是否跳动。
- `node tools/run-watches.mjs --crossings` 按章节装备跑六图两路，逐房保留生命和冷却。首领房前结束，交互与护送通过 Campaign 操作。另用 `node tools/sim-story-bosses.mjs --crossing risk --policy defend` 复跑首领，可切换为 `road` 和 `attack`。两者要区分统计。
- 桌面与触屏在地图中选炉纹，查看缺位、险路、锻造余额。重刷分别完成和错过追令，核对通关、翻牌、追踪下一印。转套前后复核强化与词条、合契的起手方向、换装和飞行中存档。

## 守将和复刷的整图对照

沿用上面的正式站点目录和无头 Playwright。用真实存档流程预备独立的 24 级第一房角色。每次从标题继续游戏，读取只读战斗快照，用键盘过房和打怪，在结算界面点击翻牌与打造。仅用隔离的无头浏览器，始终静音。一次全跑含 28 路，也可用 `--cases` 选子集。

```sh
node tools/crossing-starts.mjs "$out/starts"
python3 tools/play-crossings.py "$out/site" "$out/starts" "$out/cold" --cold-hud \
  --cases swordsman-1 mage-1 paladin-1 assassin-1 guardian-1 priest-1 elementalist-1
python3 tools/play-crossings.py "$out/site" "$out/starts" "$out/routes" --workers 2
python3 tools/play-crossings.py "$out/site" "$out/starts" "$out/rush" --workers 2 --assault \
  --cases swordsman-3 mage-3 paladin-3 assassin-3 guardian-3 priest-3 elementalist-3
```

编号 0 为标准首通，1 为挑战重访险路，2 为 10 热正路，3 为 20 热险路。`--cold-hud` 单独检查禁用缓存时桌面和触屏名册、战斗图标与分包。对照组 `--assault` 仍追敌、出招、喝药和处决，不专门响应招架、闪避或破仪窗口。保留所有败退，按 `run.json` 对比进房、守将动作、追令、承伤和费用。正常打输也应结算，页面错误、图集错用、首帧缺图和打造失败要让检查失败。模拟器的 `--rematch first` 与 `--rematch last` 可复查两种追令，另行统计。

冷开按相同浏览器、网络条件和起点对照。记录进入名册时刻、点击到战斗栏和画布同时出现且转场层已撤下的时间、首帧缺图和同名资源包重复请求。首屏耗时与点击后耗时分开看。整图记录同时保留三地机关的真实出招及胜利后到账的魂砂。经济联调时从同一个角色连续再战，带旧件回城，确认费用后再锻、重载、出发检查触发和冷却。

## 发布

从干净提交执行 `npm run release:pages -- "$out/site"`，使用一个新的输出目录。可用 `PYTHON` 选择 Python 可执行文件。通过后手工审阅相邻的 `site-frames`，只发布 `site` 的内容。脚本不写远端。Cloudflare Pages 项目是 `ashen-oath`。检查部署的提交号和 `release.json`，比对入口、清单摘要与主包，再用隔离的新角色进入正式站。需要退回时先找已验收版本对应的 Pages 部署和 Git 提交，保留问题版本记录，用后续修复或 revert 交代差异，保留玩家存档。

GitHub 的 Playable build 工作流用于 PR 和手动触发。它只读取源码并短期留存帧，不带发布凭据。直接推送主分支时使用同一条本地发布命令。
