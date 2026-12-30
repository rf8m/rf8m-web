# 04 · 产品需求文档（PRD v0.1）

## 1. 状态机

```
IDLE ──startFocus()──> FOCUS ──timer end──> RECOVERY
  │                      │  pause/resume      │  三幕自动推进（卸载 90s / 漫恢复 300s / 回拢 90s）
  └──startRecovery()─────┴──────────────────> │
                                               └──timer end──> IDLE（写入账本，回到下一次锚定）
```
- 任何阶段可 `reset()` 回到 IDLE；未完成的专注会记录为「中断」，不惩罚、不删除历史。
- 严格模式下恢复阶段仅允许「紧急结束」并记录 `earlyExit=true`；温和模式允许暂停。
- 计时以 `Date.now()` 绝对时间计算，避免标签页节流造成倒计时漂移；恢复页面重开时按时间戳校准。

## 2. 功能需求

| 编号 | 需求 | 验收标准 |
|---|---|---|
| F-01 | 启动专注 | 输入一句话目标（可空，默认「保持清醒，完成一件事」），选时长后开始，画布切换蓝色态 |
| F-02 | 专注切屏计数 | `visibilitychange` 隐藏时 +1，界面静默显示次数，不弹打断式提示 |
| F-03 | 8 分钟恢复 | 默认 480s，可配置 5/8/12 分钟；三幕按 18.75% / 62.5% / 18.75% 比例分配 |
| F-04 | 三段式引导 | 卸载：呼吸节奏环（4-7-8 / 生理叹息 / 方盒呼吸）；漫恢复：声景 + 离屏远眺提示；回拢：下一段意图输入 |
| F-05 | 声景合成 | 6 种预设，Web Audio 实时生成，无需音频文件；静音与音量滑块即时生效 |
| F-06 | 提示音 | 阶段切换用柔和合成钟声，可单独静音；首次用户交互时解锁 AudioContext |
| F-07 | 严格/温和模式 | 严格：恢复期全屏且隐藏常规退出入口，仅保留紧急结束；温和：可暂停/跳过 |
| F-08 | 节律账本 | 每次完成或中断写入 localStorage；展示今日累计、近 7 日柱状图、恢复质量 1–5 自评 |
| F-09 | N-of-1 观察 | 按声景/恢复方式聚合「恢复后下一段专注完成率」，样本不足时显示「样本不足」 |
| F-10 | 数据主权 | JSON 导出 / 导入 / 清空；全部本地，无网络请求（PWA 资源除外） |
| F-11 | 设置与主题 | 专注时长、恢复时长、呼吸法、模式、音量、浅色/夜航主题，即时持久化 |
| F-12 | 快捷键 | `Space` 开始/暂停，`R` 重置，`M` 静音，`Esc` 关闭弹层 |

## 3. 数据模型（localStorage）

```js
// key: rf8m.ledger.v1
[{
  id: "2026-12-30T...",
  type: "focus" | "recovery",
  startedAt: 1767..., endedAt: 1767...,
  plannedSec: 1500, actualSec: 1500,
  completed: true,
  interrupted: false,
  contextSwitches: 3,
  task: "写完 PRD",
  soundscape: "rain",
  breath: "physiological-sigh",
  quality: 4            // 仅恢复记录，1-5 可选
}]
// key: rf8m.settings.v1
{ focusMin:25, recoveryMin:8, breath:"physiological-sigh", soundscape:"rain",
  strict:false, volume:0.55, chime:true, theme:"light" }
```

## 4. 非功能需求

- **性能**：纯静态资源 < 200KB，无第三方依赖与外链字体；Canvas 动画在后台标签自动暂停。
- **离线**：Service Worker 缓存全部静态资源；Web Audio 离线合成。
- **可访问性**：对比度 ≥ 4.5:1，全部交互可键盘到达，尊重 `prefers-reduced-motion`。
- **隐私**：零账号、零分析 SDK、零 Cookie，数据仅存于浏览器本地。

## 5. 科学宣称审查

- 允许：「帮助你在 8 分钟内完成一次结构化放松」「微休息对主观精力与疲劳有稳定改善」「记录你自己的节律数据」。
- 禁止：「提升专注力 N 倍」「降低压力 N 倍」「治疗焦虑/ADHD」「科学证明最佳时长」。
