# 10 · 模式系统设计与扩展指南（v0.2.0）

## 背景与决策

v0.1 只有一套「专注 + 8 分钟恢复」节律，所有设置写在 `localStorage` 顶层。用户需求：把现有形态明确命名为**默认模式**，新增**冥想模式**，并让节律、声景、背景等随模式切换而不同，且未来能继续扩展更多模式。

关键设计取舍：

1. **模式是独立注册表，不是散落在 UI 里的 if/else**。`js/modes.js` 定义 `MODES` 数组，每条模式声明节律候选与默认值、呼吸法、声景、背景、主题、严格度与全部界面文案。模式切换卡片、方法页模式摘要、URL 参数 `?mode=<id>` 都从注册表动态生成。
2. **每个模式有独立的配置档案**。`settings.profiles[modeId]` 保存该模式下用户的自定义值；切换模式时先快照当前模式，再载入目标模式档案（首次使用其推荐值）。因此在冥想模式换背景或调时长，不会污染默认模式，反之亦然。
3. **顶层字段是当前生效配置的权威来源**。加载时顶层字段会同步回当前模式档案，保证直接改写设置或导入旧版备份都不丢失用户偏好。
4. **音量是设备级偏好，不随模式切换**。避免换模式时音量突然变化；其余（节律、呼吸、声景、背景、主题、严格度、提示音、自动声景）均按模式独立。
5. **运行中禁止切换模式**，防止节律与配置错位；给出温和提示，不打断当前计时。
6. **数据兼容**：旧版设置没有 `mode` / `profiles` 字段，首次升级会把原有顶层配置快照为 `profiles.default`，用户既有偏好原样保留；账本新增 `profile` 字段标记记录来自哪个模式，旧记录无该字段则视为默认模式。

## 两种模式的推荐配置

| 维度 | 默认模式（DEFAULT） | 冥想模式（MEDITATION） |
|---|---|---|
| 定位 | 深度工作与学习 | 静坐、呼吸与正念 |
| 节律 | 25 分专注 + 8 分恢复；选项 15/25/45/50 | 20 分安住 + 8 分静息；选项 10/15/20/30 |
| 呼吸引导 | 生理叹息（2+1+5s） | 方盒呼吸（4+4+4+4s） |
| 声景 | 细雨（粉红噪声） | 暖和弦（三音正弦慢速呼吸） |
| 背景 | 双环流光 · 遮罩 52% · 柔化 4px · 1.0× | 极光渐层 · 遮罩 62% · 柔化 10px · 0.5× |
| 主题 | 日光 | 夜航 |
| 严格恢复 | 关闭 | 关闭 |
| 恢复三幕文案 | 卸载 / 漫恢复 / 回拢（默认提示） | 坐定跟随方盒呼吸 / 不追念头 / 轻轻记下感受 |
| 主按钮文案 | 开始专注 · 只休息 8 分钟 | 开始安住 · 只静息 8 分钟 |

两模式的恢复资料仍然共用三段式协议与 18.75% / 62.5% / 18.75% 时长比例，且都不含信息流、不做连胜惩罚。冥想模式默认选夜航主题和零网络极光动效，是为了让静坐环境安静、稳定、不触发额外视觉搜索；用户可在模式内自由覆盖任何一项，包括换成上传照片或网络视频。

## 如何新增一个模式

只需在 `js/modes.js` 的 `MODES` 数组中追加一条对象，无需修改 HTML、CSS 或 `app.js`：

```js
{
  id: 'sleep',                    // 唯一 ID，用于 settings.mode 与 ?mode=sleep
  name: '睡前模式',
  tag: 'SLEEP',
  icon: '☾',
  tagline: '慢下来 ↔ 安静入夜',
  desc: '一句话说明这个模式适合什么场景。',
  rhythm: {
    focusOptions: [10, 15, 20],   // 界面上出现的时长选项
    recoveryOptions: [5, 8, 12],
    focusMin: 15,                 // 必须在 focusOptions 中
    recoveryMin: 8,               // 必须在 recoveryOptions 中
  },
  breath: '4-7-8',                // 见 engine.js BREATH_PATTERNS
  soundscape: 'night',            // 见 engine.js SOUNDSCAPES
  theme: 'dark',                  // light | dark
  strict: false,
  chime: false,
  autoSound: true,
  background: {                   // 只需写与 DEFAULT_BACKGROUND 不同的字段
    preset: 'stardust',
    blur: 12,
    dim: 68,
    speed: 0.4,
  },
  copy: {
    focusNoun: '入夜',
    recoveryNoun: '静息',
    kicker: 'WIND DOWN · 入夜',
    primaryIdle: '开始慢下来',
    primaryFocusRunning: '暂停',
    primaryFocusPaused: '继续慢下来',
    secondaryIdle: '只静息 <span id="sec-recovery-min">{rec}</span> 分钟',
    hintIdle: '把屏幕放暗，慢慢呼吸',
    hintFocus: '不需要完成什么',
    hintFocusSwitches: (n) => `已安静记录 ${n} 次离席 · 回来就好`,
    badgeIdle: '待命 · 准备休息',
    badgeFocus: '慢下来中',
    taskPlaceholder: '睡前放下一件事…（可留空）',
    overlayEyebrow: 'rf8m · WIND DOWN',
    overlayDoneHint: '把这份安静带进睡眠',
    gatherLabel: '睡前想留下一句话…',
    gatherToast: '已记下，晚安',
    completeToast: '已记入账本',
    actHints: { unload: '…', drift: '…', gather: '…' },
  },
}
```

`tests/modes.test.js` 会自动校验新模式的配置合法性（时长候选、呼吸法、声景、背景预设、主题、文案字段）。如需给新模式增加专属恢复协议或计时语义，再在 `js/engine.js` 扩展 `ACT_SPEC` 或状态机，并在模式定义中增加对应字段。

## 测试与验收

- `npm test` 30/30 通过（新增 `tests/modes.test.js` 7 项：注册表完整性、模式差异、默认一致性、切换隔离、推荐恢复、旧版升级、空存储）。
- Chrome Headless 8 项交互验收全部通过：默认模式初始配置、冥想模式推荐值、跨模式自定义隔离、方法页摘要与推荐恢复、运行中阻止切换、冥想沉浸层文案与无叠影、刷新持久化、`?mode=` 直达。
