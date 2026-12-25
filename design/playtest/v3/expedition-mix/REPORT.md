# M9 后续 · 远征界面、混音与帧稳定性

起始提交：4c90c04　结束提交：d5f32ff（测试补强 3572dcf）　构建入口：game-D0vy2mfc.js → game-BNKMpB6B.js

除 observations.json 中 integration 是三路合并构建 BOVC5xg5 的额外回归，其余均为独立 UI 分支的打包版本，不把其他两路的技能、敌人变动算作此处效果。截图、测量、回放索引见本目录。

## 1. FR 状态

| FR | 状态 | 代码位置 | 测试 | 证据 | 边界 |
|---|---|---|---|---|---|
| V4 FR1.6：技能冷却、地图与触屏操作 | 已完成 | src/ui/CombatHotbar.tsx:56、src/ui/Minimap.tsx:5、src/ui/HUD.tsx:168 | combat-hud-browser.py、expedition-mix-browser.py | combat.jpg、observations.json | 环按本次首次观察到的技能剩余量归一，倒计时继续向上取整到 0.1 秒 |
| 触屏与暂停 | 已完成 | src/ui/App.tsx:33、src/ui/Panels.tsx:77、src/ui/expedition-polish.css:1、114 | expedition-mix-browser.py | portrait.jpg、landscape.jpg、pause.jpg | 小屏菜单纵向滚动，四尺寸无横向溢出 |
| V3 FR1.7、FR3.1：法术接触与独立混音 | 已完成 | src/game/audio/Soundscape.ts:110、212、248、806，src/game/audio/MenuChimes.ts:12，src/ui/VolumeControl.tsx:5 | expedition-mix.test.ts、expedition-mix-browser.py、combat-voices-browser.py | observations.json、awakening.jpg | 沿用素材，新增旋律由 Web Audio 程序合成 |
| V3 FR7.3：帧稳定性 | 部分完成 | src/game/scenes/Scenes.ts:258、355，src/game/audio/Soundscape.ts:98，src/game/Runtime.ts:78 | vault-performance-browser.py | observations.json | 真实无尽开局 8 敌，不外推到 12 敌或手机真机 |

## 2. 命令结果

### npm run typecheck

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### npm test -- --maxWorkers=2 --reporter=default --reporter=json --outputFile.json=/tmp/ao-ui-qa/all5.json

```text
     50|   description:'在地面只按住 W 或 S（也可用 ↑ 或 ↓），再按 C：缩短前冲换纵向位移，三刀只扫身体实际走过的线路'});
     51|  // Do not add a third touch-group label to the compact layout. Its

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[637/637]⎯


 Test Files  215 failed | 115 passed (330)
      Tests  731 failed | 881 passed | 5 skipped (1617)
   Start at  02:04:52
   Duration  67.89s (tests 53%, import 40%, transform 5%, worker 1%)

    Isolate  330 workers spawned · ~102ms startup each (spawn + environment, per file)
             at least ~16.72s faster with isolate: false — reuses workers across files instead of one per file

JSON report written to /tmp/ao-ui-qa/all5.json
```

### npm run assets:check

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
```

### npm run build

```text
rendering chunks...
computing gzip size...
build/index.html                         0.70 kB │ gzip:   0.52 kB
build/animation-preview.html             2.16 kB │ gzip:   1.24 kB
build/app/charm-CRPgTIy2.webp           13.68 kB
build/app/eclipse-o79otbjL.webp        342.48 kB
build/app/invocations-BzjtN30w.webp    483.61 kB
build/app/ashen-serif-BdC3oVHE.woff    821.08 kB
build/app/crescendo-zhtft7JW.webp      973.71 kB
build/app/game-BZTc2umc.css            127.23 kB │ gzip:  29.69 kB
build/app/motion-BmmdAFAH.js             5.17 kB │ gzip:   2.99 kB
build/app/game-BNKMpB6B.js           1,323.67 kB │ gzip: 438.75 kB
build/app/load-WQZVPi0A.js           1,814.65 kB │ gzip: 491.31 kB

✓ built in 220ms
```

### 生产包实测

- 起两份隔离预览，均走仓库 start.py 的正式入口，不读写玩家浏览器存档。Chromium 149.0.7827.55，Apple M4 / ANGLE Metal，WebGL。用 tests/v3/vault-performance-browser.py 按新、旧版本交替跑 3 轮；每轮无尽开局 8 敌、实际命中 24 次。基线 60.00、60.00、59.99 FPS，新版 59.98、60.00、60.02 FPS。P95 帧间隔中位数 18.2 → 18.1 ms，P95 更新耗时中位数 2.1 → 2.2 ms，六次均无 >20ms 帧。差异在抖动范围内，未测得显著提帧。优化目标是减少无效快照、空掉落数组和重复噪声缓冲，而非改动模拟步长或降低战斗特效。
- tests/v4/expedition-mix-browser.py 通过用户入口监听 Web Audio 输出并实按技能：双零、总静音峰值均 0；只开音效 0.157、只开配乐 0.024；50% / 100% 试听峰值 0.00691 / 0.02746。验证重新载入、练习不回写、暂停冻结冷却、滑块焦点按 Esc。触屏 844×390、390×844、568×320、320×568 均实际轻点暂停、旋转、恢复。
- tests/v3/combat-hud-browser.py 验证 1280×720、568×320、320×568 下触屏按钮不互遮、键盘可激活和首领预警。tests/v3/combat-voices-browser.py 记录 7 职业实际觉醒的形成、4 段齐射、终结、消散，未见削波；静音守卫独立复测为 0。
- 复现实例：python tests/v4/expedition-mix-browser.py --chromium "$CHROME" --url http://localhost:8080/ --output "$OUT"。浏览器使用独立临时 profile。

## 3. 旧测试变更表

没有修改、删除、弱化或额外跳过任何旧测试。全量 881 通过、731 失败、5 跳过。与基线报告按测试文件、完整名称、状态保留重复次数比对，失败和跳过 736 项逐条相同，全部在 v2。v3 为 384/384，v4 为 95/95。

## 4. 假设

存档未记录音量时保留原平衡，显式零值有效。总静音不擦除两条音量设置。正式与独立远征分别保存；有旧档、未选择档案时不先播放菜单提示音。移动端检查使用 Chromium 触屏模拟，不是实机扬声器主观试听。

## 5. 已知问题与未完成项

全量旧测试仍红。首次 HUD 检查在 Enter 触发冷却的定时断言失败，原脚本重跑通过；全职业串行录音最后一个全静音 WebM 解码失败，单跑守卫及独立 PCM 静音检查通过。field-manual-browser.py 第一次在移动端闪避后守卫第一轮壁垒 25 秒未等到事件，单独复跑同脚本 mobile() 320×568 旧新两版均成功；不能把首次整套计为通过。未将不稳定的堆采样分析作为性能证据。

## 6. 改前改后拼图清单

以下旧版均为 D0vy2mfc，新版均为 BNKMpB6B。

- portrait.jpg 左旧右新、landscape.jpg 上旧下新：手机 390×844 及 844×390 标题。
- pause.jpg、combat.jpg 上旧下新：同样选星契法师直入暮灯地窟，经前进、I、J、J、U、O 以及暂停。两版为实时时钟，非同一命中帧。
- awakening.jpg 左旧右新：tests/v2/combat-browser.py --job mage --awakening-frames，从界面读取觉醒键，演武实际施放 falling_sun。按脚本帧序号 072 到 079 共八帧，原始时钟、血量与入口 SHA-256 见 observations.json。没有替换角色动作素材。
