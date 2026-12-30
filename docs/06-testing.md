# 06 · 测试报告（v0.1.0）

执行时间：2026-12-30 23:05 CST ｜ 环境：Node v22.23.4、Python HTTP Server

## 1. 自动化测试

命令：`npm test`（`node --test tests/*.test.js`）— **17/17 通过**

| 套件 | 覆盖内容 |
|---|---|
| `tests/engine.test.js` | 时间格式化、三幕时长守恒与边界、呼吸周期、绝对时间戳倒计时、状态机完成/暂停/恢复、中断标记 |
| `tests/storage.test.js` | 设置默认值与持久化、账本写入与质量自评、今日/7 日/累计统计、N-of-1 聚合与小样本门限、JSON 导出导入校验 |
| `tests/smoke.test.js` | `app.js` 引用的全部 DOM ID 与 `index.html` 一致、本地资源存在、manifest 与 Service Worker 缓存清单完整、无外部脚本/统计 SDK |

## 2. HTTP 与资源冒烟

| 路径 | 状态 |
|---|---|
| `/` | 200 · 12,367 B |
| `/css/styles.css` | 200 · 21,094 B |
| `/js/app.js` | 200 · 21,843 B |
| `/js/engine.js` | 200 · 7,295 B |
| `/manifest.webmanifest` | 200 · 422 B |
| `/assets/logo.png` | 200 · 74,881 B |

## 3. 缺陷与修复记录

1. `computeActs` 初版用_each_ 幕自身比例而非累计比例计算分段终点，导致 480 秒被分成 90/210/180（应为 90/300/90）。由单元测试捕获并修复，测试补入边界断言。
2. `getRecoveryAct` 在 `elapsedSec === totalSec` 时 `findIndex` 返回 -1、`Math.max(0, -1)` 误落到第一幕。修复为回退到最后一幕，并补入边界测试。
3. `createSessionRecord.interrupted` 布尔表达式优先级不清，简化为 `earlyExit || (!completed && actualSec < plannedSec)`。
4. `getTotalStats.avgQuality` 在无质量评分时存在除零风险，改为过滤数值后再求均值。
5. `SoundEngine.playChime` 初始峰值音量重复乘以 `volume`（master 已应用一次），修正为固定峰值由 master 统一控制。

## 4. 已知限制（v0.1）

- Web 平台无法在标签页后台持续播放受保护的计时界面，也未做系统级网站屏蔽；计时用绝对时间戳保证准确，严格模式仅作用于当前页面的沉浸层。
- 浏览器要求用户首次交互后才能启动 AudioContext；首次点击「开始」或声景卡片时自动解锁。
- 本地预览若用 `file://` 直接打开会因 ES Modules 的 CORS 策略失败，需通过 HTTP 服务访问（GitHub Pages 与 PWA 无此问题）。
- 无自动化浏览器端到端测试环境；已用 DOM ID 静态一致性检查弥补，后续接入 Playwright。
