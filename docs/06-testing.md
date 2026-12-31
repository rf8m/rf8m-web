# 06 · 测试报告

v0.1.0 首次执行：2026-12-30 23:05 CST ｜ v0.1.1 复测：2026-12-31 08:15 CST ｜ 环境：Node v22.23.4、Python HTTP Server、Chrome Headless

## 1. 自动化测试

命令：`npm test`（`node --test tests/*.test.js`）— **当前 22/22 通过**（v0.1.0 基线 17/17）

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
- 浏览器端到端验收为一次性 CDP 脚本，尚未纳入 `npm test`；后续可接入 Playwright 做回归。

## 5. v0.1.1 背景工坊测试补充

新增 `tests/background.test.js`（5 项）：预设目录完整性与许可字段、外部 URL 协议白名单、上传类型与体积限制、旧设置自动补齐背景默认字段、SW 仅缓存同源资源。smoke 套件扩展为检查所有 `js/*.js` 的 DOM ID 引用。

真实浏览器交互验收（CDP，8 项全通过）：
1. 免费图片预设切换（`bgActive=true`、`img.src` 指向 Unsplash、设置持久化）
2. 遮罩与柔化滑块实时生效并写入设置
3. 免费视频预设切换（`video.src` 指向 Mixkit）
4. 自定义链接应用及 `javascript:` 协议拒绝
5. 「关闭背景」真正隐藏背景层
6. IndexedDB 上传并应用为 `blob:` 背景
7. `scope=recovery` 下专注阶段隐藏、恢复阶段显示
8. 页面刷新后从 IndexedDB 自动恢复上传背景

验收捕获并修复 3 个缺陷：「关闭背景」仅切面板未生效、「我的上传」切换时未刷新列表、待机计时器显示 `00:00`（现显示设定专注时长）；另将 Service Worker 同源缓存策略改为网络优先，避免发布后旧脚本滞留。详见 `docs/09-background-studio.md`。

## 6. v0.1.2 恢复模式叠影修复

背景工坊将恢复层改为半透明以透出背景后，底层节律台（大计时器、按钮、导航）也一并透出，与沉浸层叠加。修复：在 `body[data-mode='recovery']` 下隐藏 `.topbar` 与 `.main`（`opacity: 0; pointer-events: none`），使恢复层成为真正的模态，只透出背景层，并补充 0.4s 淡出过渡与静态回归测试（总计 23 项）。

Chrome Headless 逐状态视觉复核：默认动效、图片背景、视频背景、`scope=recovery`、严格模式均无叠影；退出恢复后主界面 `opacity` 恢复为 1；8 项 CDP 交互验收与 23 项 `npm test` 全通过。

## 7. v0.2.0 模式系统测试补充

新增 `tests/modes.test.js`（7 项）：模式注册表完整性与目录一致性（时长候选、呼吸法、声景、背景预设、主题、文案）、默认模式与冥想模式差异、推荐配置与 `DEFAULT_SETTINGS` 一致、切换模式时配置隔离与恢复、推荐配置重置只影响当前模式、旧版设置升级保留偏好、空存储下与默认设置一致。`npm test` **30/30 通过**。

Chrome Headless 8 项交互验收全通过：默认模式初始配置、冥想模式推荐配置、跨模式自定义互不污染、方法页模式摘要与「恢复本模式推荐」、运行中阻止切换、冥想沉浸层文案与无叠影、刷新持久化、`?mode=default` 直达。视觉核对了默认/冥想节律台、方法页与冥想沉浸层截图。

## 8. v0.2.1 咖啡馆模式验收

新增咖啡馆模式（`js/modes.js`）、「咖啡馆」Web Audio 合成声景（`js/engine.js`、`js/audio.js`）与「暖灯微尘」零网络动效（`js/background.js`）；`tests/modes.test.js` 增加场景化推荐、静音礼仪与档案隔离断言，`tests/background.test.js` 同步动效计数。`npm test` **31/31 通过**。

Chrome Headless CDP 6 项验收全通过：`?mode=cafe` 直达（节律 25+8、声景 cafe、背景 cafe-glow、chime 关闭、日光主题、25:00 待机、专属按钮与提示文案）、起身恢复层专属 eyebrow 与三幕引导且底层隐藏无叠影、漫恢复「续杯」引导、跨模式自定义隔离、背景工坊「暖灯微尘」卡片、刷新持久化且无 JS 异常。视觉核对节律台与起身恢复层截图，并调整 `.mode-card` 为均分布局，使三张模式卡在桌面宽度下排成一行。

## 9. v0.3.0 个人一天节律重构验收

重构为四个模式（日间专注 / 晨间拉伸 / 下午茶 / 睡前冥想），新增 `kind: 'ritual'` 单段活动协议与历史模式 ID 别名迁移。`npm test` **34/34 通过**（`tests/modes.test.js` 扩充为 12 项，覆盖四模式注册表与新命名、晨间三幕比例与无恢复选项、下午茶/睡前合并依据与静音礼仪、别名迁移与旧档案升级、模式隔离与推荐恢复）。

Chrome Headless CDP 8 项交互验收全通过：默认日间专注与四卡一行布局、`?mode=morning` 单段入口与隐藏恢复控件、晨间三幕引导且无恢复覆盖层、快进完成后账本写入 `mode: 'ritual'` 且不计入交替节律、`?mode=afternoon` 起身续杯沉浸层与「01 · 放手」专属标签、`?mode=bedtime` 4-7-8 + 深夜 + 星尘 + 「01 · 躺定」静息层、旧 `?mode=cafe` / `?mode=meditation` 别名直达、跨模式自定义隔离与切换恢复。四张关键页面截图视觉核对通过，无 JS 异常。
