# 10 · 模式系统设计与扩展指南（v0.3.0）

## 从「功能列表」到「个人一天节律」

v0.2.x 按能力逐条加模式：默认模式、冥想模式、咖啡馆模式。用户随后指出产品主打个人场景，于是把模式重新按**一天里的能量转换**编排，并做了一次收敛与重命名：

- **晨间拉伸**：单独新增，且不是「专注后的恢复」，而是独立单段活动（`kind: 'ritual'`）。
- **下午茶**：由原「咖啡馆模式」与午后低谷合并，既服务个人 13–15 点重启，也兼容咖啡馆与第三空间礼仪。
- **睡前冥想**：由原「冥想模式」与睡前放松合并，把静坐正念与入夜收尾放进同一条节律。
- **日间专注**：原「默认模式」明确命名，作为白天主力与产品默认形态。

四个模式按时间顺序排列（晨 → 日 → 午 → 夜），`settings.profiles[modeId]` 彼此隔离，用户在同一模式下的自定义互不污染。

## 四种模式的命名、释义与配置

| 维度 | 晨间拉伸 `morning` | 日间专注 `default` | 下午茶 `afternoon` | 睡前冥想 `bedtime` |
|---|---|---|---|---|
| 一句话 | 8 分唤醒身体 | 专注 ↔ 8 分恢复 | 一段一杯 ↔ 起身 | 安住 ↔ 轻柔静息 |
| 释义 | 一天的开场，不是专注后的恢复；用动作与呼吸把身体从睡眠里打开，之后可接一段日间专注 | 白天主力节律；专注一段，再用受保护的 8 分钟三幕恢复把下一段注意力还给大脑 | 午后 13–15 点低谷与咖啡馆、第三空间共用；15 分轻专注 + 起身续杯、见光、补水与远眺，公共空间默认静音 | 静坐正念与睡前放松合一；默认静音、夜航主题，只承诺主观松弛，不承诺睡眠指标 |
| 协议类型 | `ritual` 单段活动 | `cycle` 交替节律 | `cycle` 交替节律 | `cycle` 交替节律 |
| 主段时长 | 5 / **8** / 12 分拉伸 | 15 / **25** / 45 / 50 分专注 | 15 / **15** / 20 / 25 / 45 分轻专注 | 5 / **10** / 15 / 20 分安住 |
| 恢复段 | 无（结束后直接回到节律台） | 5 / **8** / 12 分恢复 | 5 / **8** / 12 分起身 | 5 / **8** / 12 分静息 |
| 呼吸引导 | 生理叹息（2+1+5s） | 生理叹息（2+1+5s） | 生理叹息（2+1+5s） | **4-7-8 呼吸**（4+7+8s） |
| 声景 | 林风 | 细雨 | 咖啡馆（建议戴耳机） | 深夜 |
| 背景 | 潮汐波纹 · 遮罩 46% · 4px · 0.9× | 双环流光 · 遮罩 52% · 4px · 1.0× | 暖灯微尘 · 遮罩 48% · 6px · 0.7× | 星尘微粒 · 遮罩 62% · 10px · 0.5× |
| 主题 / 提示音 | 日光 / 开 | 日光 / 开 | 日光 / **关** | 夜航 / **关** |
| 三幕标签 | 唤醒 / 舒展 / 定锚 | 卸载 / 漫恢复 / 回拢 | 放手 / 起身 / 回座 | 躺定 / 静息 / 回神 |
| 沉浸层 | 不进入恢复覆盖层 | `rf8m · RECOVERY` | `rf8m · AFTERNOON RESET` | `rf8m · STILLNESS` |

`cycle` 模式仍共用 18.75% / 62.5% / 18.75% 三幕时长比例，但动作提示语随模式改写；`ritual` 用同样的比例跑「唤醒 → 舒展 → 定锚」，计时结束时记一条 `mode: 'ritual'` 账本记录，不计入「专注 + 恢复」节律数，避免把晨间活动伪装成工作产出。全模式不含信息流、不做连胜惩罚。

### 为什么这样合并

- **午后与咖啡馆合并**：两者共享「一段一杯 ↔ 8 分钟起身」的同一动作协议；差别只是发起地点，不值得占两个模式位。门店侧「消费入座 / 2 小时续杯」与长停留的摩擦，靠 8 分钟起身把续杯自然发生，不用店员催；声景注明建议戴耳机，不碰商用公播版权，不开全屏覆盖层遮挡屏幕与点单码。
- **睡前与冥想合并**：静坐正念与入夜放松本就是同一段安静时间；合并后采用 4-7-8 慢呼吸、深夜声景与星尘微粒，默认静音。2026 年《Sleep Medicine Reviews》系统综述（9 项研究、457 人）显示睡前缓慢呼吸改善的是**自报**睡眠时长与质量，客观指标结论不一致，因此文案只写「让身体慢下来」。
- **晨间独立成 `ritual`**：若套用 25+8 三幕协议，「先唤醒身体」会被误做成「专注后的恢复」，语义错位。`kind: 'ritual'` 为以后「呼吸练习」「眼保健」这类独立单段活动留出了结构。

## 架构与兼容

1. **注册表驱动**：`js/modes.js` 的 `MODES` 声明节律、呼吸、声景、背景、主题、严格度、三幕标签与全部文案；`ORDERED_MODES` 决定一天的时间顺序。UI 模式卡、方法页摘要、`?mode=` 直达均从注册表生成。
2. **两种协议类型**：`kind: 'cycle'` 走「主段 → 三幕恢复」，`kind: 'ritual'` 走单段活动，`mode.acts` 可定义专属三幕；`app.js` 通过 `currentActSpec()` / `currentActs()` 分派，状态机 `computeActs(totalSec, spec)` 接受自定义幕定义，无需改引擎主逻辑。
3. **按模式隔离档案**：`settings.profiles[modeId]` 保存自定义；顶层字段是当前生效配置的权威来源，切换前快照、切换后载入目标档案（首次用推荐值）。音量为设备级偏好，不随模式变化。运行中禁止切模式。
4. **历史 ID 别名与迁移**：`MODE_ALIASES = { cafe: 'afternoon', meditation: 'bedtime' }`，`getMode()` 与 `resolveModeId()` 统一解析，`normalizeProfiles()` 在加载或导入时把旧档案迁移到新 ID。旧链接 `?mode=cafe`、`?mode=meditation`、旧账本 `profile` 字段均继续有效。

## 如何新增一个模式

在 `js/modes.js` 的 `MODES` 中追加一条对象；如需按一天顺序展示，同步更新 `MODE_ORDER`。常规 `cycle` 模式无需改 HTML/CSS/控制器：

```js
{
  id: 'reading',
  name: '慢读',
  shortName: '慢读',
  tag: 'READING',
  icon: '▤',
  tagline: '阅读 ↔ 8 分回味',
  desc: '一句话说明适合什么场景。',
  kind: 'cycle',
  rhythm: { focusOptions: [15, 25, 45], recoveryOptions: [5, 8, 12], focusMin: 25, recoveryMin: 8 },
  breath: 'physiological-sigh',   // 见 engine.js BREATH_PATTERNS
  soundscape: 'wind',             // 见 engine.js SOUNDSCAPES
  theme: 'light',
  strict: false, chime: false, autoSound: true,
  background: { preset: 'tide', blur: 6, dim: 50, speed: 0.7 }, // 只需写与 DEFAULT_BACKGROUND 不同的字段
  copy: {
    focusNoun: '阅读', recoveryNoun: '回味',
    kicker: 'READING · 慢读',
    primaryIdle: '开始阅读', primaryFocusRunning: '暂停', primaryFocusPaused: '继续阅读',
    secondaryIdle: '只回味 <span id="sec-recovery-min">{rec}</span> 分钟',
    hintIdle: '翻到想读的那一页', hintFocus: '慢慢读，不必赶进度',
    hintFocusSwitches: (n) => `已安静记录 ${n} 次切屏 · 回来就好`,
    badgeIdle: '待命 · 翻开一页', badgeFocus: '阅读中 · 只与这一页相处',
    taskPlaceholder: '今天想读哪一段…（可留空）',
    overlayEyebrow: 'rf8m · READING',
    overlayDoneHint: '把读到的带走',
    gatherLabel: '合上书前，想记下哪一句…',
    gatherToast: '已记下',
    completeToast: '一次回味已记入账本',
    actLabels: ['放手', '回味', '记下'],
    actHints: { unload: '…', drift: '…', gather: '…' },
  },
}
```

`kind: 'ritual'` 模式则把 `rhythm.recoveryOptions` 置空，并提供 `acts: [{ id, label, hint, ratio }]`（三项比例之和为 1）与 `copy.completeToast`。`tests/modes.test.js` 会自动校验 ID、命名、时长候选、呼吸法、声景、背景预设、主题与文案字段。

## 未来边界

「模式（意图）」与「场景（环境）」保持正交：在咖啡馆里照样可以切睡前冥想或日间专注。若后续引入门店桌贴二维码、安静约定展示等空间能力，作为独立只读 `?venue=` 图层叠加，不混入模式注册表，也不做计费、门禁或座位监控。

## 测试与验收

- `npm test` **34/34 通过**：`tests/modes.test.js` 覆盖四模式注册表与新命名、晨间 `ritual` 三幕比例与无恢复选项、下午茶/睡前合并依据与静音礼仪、历史 ID 别名与档案迁移、模式切换隔离、推荐恢复与旧版升级。
- Chrome Headless CDP **8 项交互验收全通过**：默认日间专注与四卡一行布局、`?mode=morning` 单段入口、晨间三幕引导且无恢复覆盖层、快进完成入账为 `ritual`、`?mode=afternoon` 起身续杯沉浸层与专属三幕标签、`?mode=bedtime` 4-7-8 + 星尘 + 静息层、旧 `?mode=cafe` / `?mode=meditation` 别名直达、跨模式自定义隔离与恢复。四张关键页面截图视觉核对通过，无 JS 异常。
