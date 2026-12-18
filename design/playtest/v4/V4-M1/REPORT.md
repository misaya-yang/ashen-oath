# V4-M1 验收报告

起始提交：`6c3c93e`｜实现提交：`0a6285c`｜正式构建：`game-8xj9p94S.js`

| FR | 状态 | 实现及验收 |
|---|---|---|
| FR1.1 格斗判定 | 已完成 | `src/game/combat/CombatSystem.ts:1445`，真输入验证破招 +25%、背击 +18%、合并 +43%，盾挡排除。 |
| FR1.2 虚弱与处决 | 已完成 | `CombatSystem.ts:842,1224`，测试覆盖 4.5 秒虚弱、E 压轴、最后一帧输入、半血穿透及仪式；赫尔实机附图。 |
| FR1.3 暴击、OTG、异常、受身 | 已完成 | `src/game/combat/StatusBuildup.ts:14`，测试涵盖确定性暴击、弹地、三元异常与 Shift；受身实机附图。 |
| FR1.4 连招连续性 | 已完成 | `CombatSystem.ts:472,673`、`StyleRank.ts:8`，换波冻结、过门 3 秒、纵深吸附、空中缓冲、免税柔化及 SSS 均经过输入测试。 |
| FR1.5 Boss 与精英 | 已完成 | `src/game/combat/EncounterField.ts:49`、`src/game/animation/graphGesture.ts`。六个二阶段场地、实战三拍姿态、五个互动词缀、余爆结算、补给球与减 CD 已测试。 |
| FR1.6 HUD | 已完成 | `src/ui/EncounterReadout.tsx:8,72`。正式构建验证多管分色、白条、双词缀目标与受身；低血和热键任意输入回归覆盖。 |

## 命令结果

### `npm run typecheck`

```text

> ashen-oath@3.0.0-rc.1 typecheck
> tsc --noEmit
```

### `npm test -- tests/v4`

```text

> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v4


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  1 passed (1)
      Tests  44 passed (44)
   Start at  08:16:38
   Duration  330ms (tests 49%, transform 28%, import 21%, worker 1%)
```

### `npm test -- tests/v3`

```text
> ashen-oath@3.0.0-rc.1 test
> vitest run tests/v3


 RUN  v5.1.2 /Users/yang/misaya_project/Ashen_Oath_2.1_Play


 Test Files  60 passed (60)
      Tests  384 passed (384)
   Start at  08:16:39
   Duration  1.59s (tests 48%, import 38%, transform 12%, worker 2%)

    Isolate  60 workers spawned · ~78ms startup each (spawn + environment, per file)
             at least ~442ms faster with isolate: false — reuses workers across files instead of one per file
```

### `npm run assets:check`

```text

> ashen-oath@3.0.0-rc.1 assets:check
> node tools/check-assets.mjs

已校验 415 个实际资源，167 张图集，1412 个载入帧。
```

### `npm run build`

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
build/app/game-CWdPpB1p.css            114.29 kB │ gzip:  26.73 kB
build/app/motion-DLhW2F5i.js             5.17 kB │ gzip:   2.99 kB
build/app/game-8xj9p94S.js           1,183.24 kB │ gzip: 388.51 kB
build/app/load-Cf9nEtkK.js           1,798.87 kB │ gzip: 485.24 kB

✓ built in 194ms
```

全套旧版对照：同机同依赖的起始提交有 **794 通过 / 723 失败 / 5 跳过**；本次为 **839 通过 / 722 失败 / 5 跳过**。逐测试名比较，**零新增失败**，修复一个既有终王回响用例。全套并非全绿，原有失败未掩盖。

## 旧测试和存档

- V2 共 13 个相关测试文件对齐 E 双输入来源、破隙/背击/虚弱伤害与新仪式时长，保留精确帧及原夹具；触屏热键栏旧用例未改，4/4 通过。
- V3 共 8 个战斗文件对齐 E、入场保护、4.5 秒窗及命中取消语义。没有新增跳过用例，存档、经济、任务、焦点和素材的既有断言未以规避方式处理。
- 整理旧设置时，自动处决保持可选默认关闭；仅前进过门继承，不通过往返重置。轻/技能/重击积累 35/60/80，单次出手只记一次战技分，重复招式权重衰减。
- 没有新增运行时依赖，未改正在运行的旧版 8080。

## 正式构建实机

浏览器通过本地独立端口和隔离存档执行真实键盘输入。赫尔从 4.50 秒虚弱打到 20 连，在 1.14 秒按 E 处决，命中 264；钟圣同一轮实战捕捉举镰、扫击和收势。最后一个精英的焚骸余爆结算覆盖活着胜利与致命失败两种分支。复现入口：`tests/v4/m1-encounters-browser.py`。

- [8xj9p94S-after-hud.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-after-hud.jpg)
- [8xj9p94S-bell-bellsaint-reprise-lift.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-bell-bellsaint-reprise-lift.jpg)
- [8xj9p94S-bell-bellsaint-reprise-return.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-bell-bellsaint-reprise-return.jpg)
- [8xj9p94S-bell-bellsaint-reprise-sweep.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-bell-bellsaint-reprise-sweep.jpg)
- [8xj9p94S-elite-paired.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-elite-paired.jpg)
- [8xj9p94S-herl-collapse.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-herl-collapse.jpg)
- [8xj9p94S-herl-combo.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-herl-combo.jpg)
- [8xj9p94S-herl-execution.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-herl-execution.jpg)
- [8xj9p94S-herl-finale.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-herl-finale.jpg)
- [8xj9p94S-rise-hold.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/8xj9p94S-rise-hold.jpg)
- [DbH0ryCD-before-hud.jpg](https://github.com/misaya-yang/ashen-oath/blob/0334a4cffc0180dcbf9a06b1a6a826470b2a6478/design/playtest/v4/V4-M1/DbH0ryCD-before-hud.jpg)
