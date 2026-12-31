# rf8m · 八分节律

> **Relax & Focus in 8 Minutes** — 用 8 分钟有结构的微恢复，把下一段专注还给大脑。

`rf8m` 的 `r` 与 `f` 是 Relax 与 Focus，`8` 是放松 8 分钟，`m` 是交替循环。它不是又一个番茄钟：**恢复不是专注的附属奖励，而是产品的主体**。

[立即体验 v0.1](https://rf8m.github.io/rf8m-web/) ｜ [产品定位](docs/03-positioning.md) ｜ [PRD](docs/04-prd.md) ｜ [关键过程记录](docs/PROCESS.md)

## 核心机制

- **交替节律引擎**：默认「专注 → 8 分钟恢复 → 专注」，计时基于绝对时间戳，后台标签不漂移。
- **三段式 8 分钟恢复协议**：卸载 1.5 分钟（呼吸引导）→ 漫恢复 5 分钟（合成声景 + 离屏远眺）→ 回拢 1.5 分钟（写下一段意图）。没有信息流，避免把休息变成另一种分心循环。
- **Web Audio 实时声景**：细雨、溪流、林风、深夜、暖和弦、柔白噪全部由浏览器实时合成，零音频文件、离线可用。
- **节律账本 · N-of-1 自我观察**：本地记录完成率、恢复质量、切屏次数，按声景对比「恢复后下一段专注完成率」；样本不足不给结论，不做连胜羞辱。
- **背景工坊（v0.1.1）**：4 种零网络 Canvas 动效（默认「双环流光」，随专注/恢复变色）、4 张 Unsplash 免费图片、4 段 Mixkit Free 视频、本地上传（图片/视频存 IndexedDB）与自定义直链；可调可读性遮罩、柔化与显示范围。详见 [背景设计](docs/09-background-studio.md)。
- **零账号 / 零付费墙 / 本地优先**：设置与账本存在浏览器 localStorage，上传媒体仅存 IndexedDB；账本可导出/导入 JSON；无分析 SDK、无 Cookie。

## 科学边界（诚实宣称）

≤10 分钟微休息对**主观精力与疲劳**有稳定改善（Albulescu 等 2022，N=2,335，d≈0.35），但对**整体任务表现**的提升不显著（d=0.16，p=.116）。自然接触的可测认知收益约需 30 分钟真实环境。因此 rf8m 提供的是主观恢复感与节律保护，**不宣称绩效倍增，也不构成医疗建议**。详见 [行业调研](docs/01-industry-research.md) 与 [方法页](docs/05-design.md)。

## 本地运行

无需构建、零第三方依赖：

```bash
python3 -m http.server 4173
# 打开 http://localhost:4173
npm test   # 22 项单元测试与静态冒烟检查
```

ES Modules 需要通过 HTTP 打开，直接双击 `index.html`（file://）会被浏览器 CORS 限制。

## 快捷键

`Space` 开始/暂停 · `R` 重置 · `M` 静音 · `Esc` 温和模式下退出恢复

## 目录

```
index.html            主页面、背景层与 8 分钟沉浸层
css/styles.css        品牌视觉系统（Focus Blue / Relax Green）
js/engine.js          交替状态机、三幕协议、呼吸节奏
js/audio.js           Web Audio 实时声景与提示音合成
js/visuals.js         8 字双环呼吸视觉（Canvas）
js/storage.js         本地设置、账本、统计与 N-of-1 聚合
js/background.js      背景动效、免费预设、URL 校验与 IndexedDB 媒体仓
js/app.js             UI 控制器
docs/                 调研、洞察、定位、PRD、设计、测试、发布与过程记录（含 09 背景工坊）
tests/                Node 原生单元测试与静态冒烟检查
```

## 路线图

- v0.2 浏览器扩展：恢复期跨标签柔化、网站白名单
- v0.3 桌面客户端（Tauri）：后台计时与系统级专注保护
- v0.4 移动端 PWA 增强；团队版仅做节律共识，不做员工监控

## License

MIT © rf8m
