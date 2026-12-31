/**
 * 背景工坊：内置动效 / 免费网络图片与视频 / 本地上传 / 自定义链接
 * 默认使用零网络 Canvas 动效，外部资源只在用户主动选择时加载。
 * 用户上传的媒体保存在 IndexedDB，不上传任何服务器。
 */

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export const MOTION_PRESETS = [
  { id: 'orb-flow', label: '双环流光', desc: '以 logo 的「8」为轨迹，蓝绿光斑缓慢交替', icon: '∞' },
  { id: 'aurora', label: '极光渐层', desc: '低饱和色带缓慢起伏，适合长时间注视', icon: '〜' },
  { id: 'stardust', label: '星尘微粒', desc: '稀疏微粒轻缓漂浮，夜航主题下更安静', icon: '·' },
  { id: 'tide', label: '潮汐波纹', desc: '自下而上的柔和波纹，配合呼吸节奏', icon: '◌' },
  { id: 'cafe-glow', label: '暖灯微尘', desc: '午后靠窗的斜射暖光与缓慢浮尘', icon: '◍' },
];

// Unsplash License：https://unsplash.com/license （免费商用，无需署名，允许热链）
export const IMAGE_PRESETS = [
  {
    id: 'img-forest',
    label: '晨光森林',
    desc: '阳光穿过林间小径',
    url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1920&q=80',
    thumb: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=420&q=70',
    source: 'Unsplash',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
  {
    id: 'img-coast',
    label: '海岸晨曦',
    desc: '浅浪与柔和天光',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80',
    thumb: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=420&q=70',
    source: 'Unsplash',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
  {
    id: 'img-meadow',
    label: '落日原野',
    desc: '低垂的日光与草地',
    url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1920&q=80',
    thumb: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=420&q=70',
    source: 'Unsplash',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
  {
    id: 'img-valley',
    label: '山谷松林',
    desc: '静谧的远山与冷杉',
    url: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1920&q=80',
    thumb: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=420&q=70',
    source: 'Unsplash',
    license: 'Unsplash License',
    licenseUrl: 'https://unsplash.com/license',
  },
];

// Mixkit Free Stock Video License：https://mixkit.co/license/#videoFree
// 仅收录页面中标注为 Free（非 Restricted）的素材，720p 版本体积约 5–8 MB。
export const VIDEO_PRESETS = [
  {
    id: 'vid-rain-window',
    label: '雨窗',
    desc: '雨天窗景，适合卸载阶段',
    url: 'https://assets.mixkit.co/videos/2846/2846-720.mp4',
    thumb: 'https://assets.mixkit.co/videos/2846/2846-thumb-720-0.jpg',
    source: 'Mixkit',
    license: 'Mixkit Free License',
    licenseUrl: 'https://mixkit.co/license/#videoFree',
  },
  {
    id: 'vid-rain-lake',
    label: '雨落湖面',
    desc: '近距离的雨滴与水纹',
    url: 'https://assets.mixkit.co/videos/18312/18312-720.mp4',
    thumb: 'https://assets.mixkit.co/videos/18312/18312-thumb-720-1.jpg',
    source: 'Mixkit',
    license: 'Mixkit Free License',
    licenseUrl: 'https://mixkit.co/license/#videoFree',
  },
  {
    id: 'vid-waterfall',
    label: '林间瀑布',
    desc: '森林深处的缓慢水流',
    url: 'https://assets.mixkit.co/videos/2213/2213-720.mp4',
    thumb: 'https://assets.mixkit.co/videos/2213/2213-thumb-720-0.jpg',
    source: 'Mixkit',
    license: 'Mixkit Free License',
    licenseUrl: 'https://mixkit.co/license/#videoFree',
  },
  {
    id: 'vid-river',
    label: '河上慢漂',
    desc: '顺着河面缓缓前行',
    url: 'https://assets.mixkit.co/videos/1218/1218-720.mp4',
    thumb: 'https://assets.mixkit.co/videos/1218/1218-thumb-720-0.jpg',
    source: 'Mixkit',
    license: 'Mixkit Free License',
    licenseUrl: 'https://mixkit.co/license/#videoFree',
  },
];

export const ALL_PRESETS = [...MOTION_PRESETS, ...IMAGE_PRESETS, ...VIDEO_PRESETS];

export function getPresetById(id) {
  return ALL_PRESETS.find((p) => p.id === id) || null;
}

export function validateExternalUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return { ok: false, reason: '请粘贴图片或视频链接' };
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { ok: false, reason: '仅支持 http / https 链接' };
    }
    return { ok: true, url: url.href };
  } catch {
    return { ok: false, reason: '链接格式不正确' };
  }
}

export function validateAssetFile(file) {
  if (!file) return { ok: false, reason: '未选择文件' };
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  const isImage = type.startsWith('image/') && !type.includes('svg');
  const isVideo = type.startsWith('video/');
  if (isImage) {
    if (file.size > MAX_IMAGE_BYTES) return { ok: false, reason: '图片不能超过 20 MB' };
    return { ok: true, kind: 'image', mime: type };
  }
  if (isVideo) {
    if (file.size > MAX_VIDEO_BYTES) return { ok: false, reason: '视频不能超过 100 MB' };
    return { ok: true, kind: 'video', mime: type };
  }
  if (name.endsWith('.svg')) return { ok: false, reason: '出于安全考虑不支持 SVG 文件' };
  return { ok: false, reason: '仅支持常见图片与视频格式' };
}

export function describeBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** IndexedDB 媒体仓：仅存本机浏览器，不进入导出 JSON */
export class MediaStore {
  constructor(dbName = 'rf8m-media') {
    this.dbName = dbName;
    this.storeName = 'assets';
  }

  _open() {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) return reject(new Error('当前浏览器不支持本地媒体存储'));
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('无法打开本地媒体存储'));
    });
  }

  async put(file, meta) {
    const db = await this._open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).put({
          id: meta.id,
          name: file.name || meta.name || '未命名',
          kind: meta.kind,
          mime: meta.mime || file.type,
          size: file.size,
          blob: file,
          createdAt: Date.now(),
        });
        tx.oncomplete = () => resolve(meta.id);
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  async get(id) {
    const db = await this._open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const req = tx.objectStore(this.storeName).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }

  async list() {
    const db = await this._open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const req = tx.objectStore(this.storeName).getAll();
        req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.createdAt - a.createdAt));
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }

  async remove(id) {
    const db = await this._open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
}

const MOTION_COLORS = {
  idle: { a: [108, 145, 197], b: [145, 189, 151] },
  focus: { a: [88, 132, 196], b: [108, 145, 197] },
  recovery: { a: [120, 178, 135], b: [145, 189, 151] },
};

const rgba = (rgb, alpha) => `rgba(${rgb.join(', ')}, ${alpha})`;

/** 全屏 Canvas 动效：低帧率、页面隐藏自动暂停、尊重减少动态效果偏好 */
export class BackgroundMotion {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.preset = 'orb-flow';
    this.mode = 'idle';
    this.speed = 1;
    this.running = false;
    this.raf = null;
    this.lastFrame = 0;
    this.t = 0;
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    this._resize();
    globalThis.addEventListener?.('resize', () => this._resize());
  }

  _resize() {
    const dpr = Math.min(1.5, globalThis.devicePixelRatio || 1);
    const w = globalThis.innerWidth || 1200;
    const h = globalThis.innerHeight || 800;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  }

  configure({ preset, speed = 1 }) {
    this.preset = MOTION_PRESETS.some((p) => p.id === preset) ? preset : 'orb-flow';
    this.speed = Math.max(0.2, Math.min(2, Number(speed) || 1));
    if (this.running) this._draw();
  }

  setMode(mode) {
    this.mode = MOTION_COLORS[mode] ? mode : 'idle';
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._loop();
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  _loop() {
    if (!this.running) return;
    if (!document.hidden && !this.reduced) {
      const now = performance.now();
      if (now - this.lastFrame > 33) {
        this.t += ((now - this.lastFrame) / 1000) * this.speed;
        this.lastFrame = now;
        this._draw();
      }
    }
    this.raf = requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    const { a, b } = MOTION_COLORS[this.mode];
    const dark = document.body?.dataset.theme === 'dark';
    const base = dark ? 0.36 : 0.46;

    if (this.preset === 'orb-flow') {
      // 8 字李萨如轨迹上的三团柔和光斑
      for (let i = 0; i < 3; i++) {
        const phase = this.t * 0.22 + i * (Math.PI * 2 / 3);
        const x = w * (0.5 + 0.32 * Math.sin(phase));
        const y = h * (0.5 + 0.22 * Math.sin(phase * 2));
        const r = Math.max(w, h) * (0.3 + 0.05 * Math.sin(phase * 1.3));
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        const c = i === 1 ? b : a;
        grad.addColorStop(0, rgba(c, base * 0.85));
        grad.addColorStop(0.5, rgba(c, base * 0.3));
        grad.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    } else if (this.preset === 'aurora') {
      for (let i = 0; i < 3; i++) {
        const yBase = h * (0.25 + i * 0.24);
        const grad = ctx.createLinearGradient(0, yBase - h * 0.22, 0, yBase + h * 0.22);
        const c = i % 2 ? b : a;
        grad.addColorStop(0, rgba(c, 0));
        grad.addColorStop(0.5, rgba(c, base * (dark ? 0.7 : 0.85)));
        grad.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) {
          const y = yBase + Math.sin(x / (260 + i * 90) + this.t * (0.3 + i * 0.08)) * h * 0.08;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (this.preset === 'stardust') {
      const count = 54;
      for (let i = 0; i < count; i++) {
        const seed = i * 137.508;
        const x = ((Math.sin(seed) * 0.5 + 0.5) * w + Math.sin(this.t * 0.18 + i) * 26 + w) % w;
        const y = ((Math.cos(seed * 1.7) * 0.5 + 0.5) * h - this.t * (3 + (i % 5)) + h * 10) % h;
        const r = 1.4 + (i % 4) * 0.7;
        const alpha = (dark ? 0.32 : 0.24) * (0.55 + 0.45 * Math.sin(this.t * 0.7 + i));
        const c = i % 3 === 0 ? b : a;
        const dot = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
        dot.addColorStop(0, rgba(c, alpha));
        dot.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(x, y, r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.preset === 'tide') {
      const cx = w * 0.5;
      const cy = h * 1.06;
      for (let i = 0; i < 5; i++) {
        const phase = (this.t * 0.14 + i / 5) % 1;
        const r = Math.max(w, h) * (0.18 + phase * 0.95);
        const alpha = base * 0.55 * (1 - phase);
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
        ctx.lineWidth = 28 + phase * 40;
        ctx.strokeStyle = rgba(i % 2 ? b : a, alpha);
        ctx.stroke();
      }
    } else if (this.preset === 'cafe-glow') {
      // 午后靠窗的两团斜射暖光
      const warm = dark ? [214, 158, 104] : [198, 146, 94];
      const cream = dark ? [236, 205, 164] : [226, 192, 150];
      for (let i = 0; i < 2; i++) {
        const x = w * (0.28 + i * 0.44) + Math.sin(this.t * 0.09 + i * 2) * w * 0.05;
        const y = h * (0.32 + i * 0.14);
        const r = Math.max(w, h) * 0.45;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, rgba(warm, base * 0.72));
        grad.addColorStop(0.55, rgba(cream, base * 0.22));
        grad.addColorStop(1, rgba(cream, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      // 光柱里缓慢上浮的微尘
      const count = 36;
      for (let i = 0; i < count; i++) {
        const seed = i * 91.37;
        const x = ((Math.sin(seed) * 0.5 + 0.5) * w + Math.sin(this.t * 0.12 + i * 0.7) * 18 + w) % w;
        const y = ((Math.cos(seed * 1.3) * 0.5 + 0.5) * h - this.t * (1.8 + (i % 4) * 0.6) + h * 10) % h;
        const alpha = (dark ? 0.3 : 0.22) * (0.55 + 0.45 * Math.sin(this.t * 0.5 + i));
        const dot = ctx.createRadialGradient(x, y, 0, x, y, 7);
        dot.addColorStop(0, rgba(cream, alpha));
        dot.addColorStop(1, rgba(cream, 0));
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/**
 * 背景渲染控制器：协调 Canvas / 图片 / 视频 / 遮罩 / 模式与可见性
 */
export class BackgroundController {
  constructor() {
    this.layer = document.getElementById('bg-layer');
    this.canvas = document.getElementById('bg-canvas');
    this.image = document.getElementById('bg-image');
    this.video = document.getElementById('bg-video');
    this.scrim = document.getElementById('bg-scrim');
    this.motion = new BackgroundMotion(this.canvas);
    this.config = { type: 'motion', preset: 'orb-flow', url: '', blur: 4, dim: 52, speed: 1, scope: 'all' };
    this.theme = 'light';
    this.mode = 'idle';
    this.objectUrl = null;
    this.onError = null;
    this._bindMediaEvents();
  }

  _bindMediaEvents() {
    this.image.addEventListener('error', () => {
      this._reportError('图片加载失败，请检查网络或链接是否可用');
    });
    this.video.addEventListener('error', () => {
      this._reportError('视频加载失败，请检查网络或格式是否受支持');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.video.pause();
      else if (this.config.type === 'video' && this._isVisible()) {
        this.video.play().catch(() => {});
      }
    });
  }

  _reportError(msg) {
    if (typeof this.onError === 'function') this.onError(msg);
  }

  _isVisible() {
    if (this.config.scope === 'desk') return this.mode !== 'recovery';
    if (this.config.scope === 'recovery') return this.mode === 'recovery';
    return true;
  }

  apply(config, theme = this.theme) {
    const prevUrl = this.config.url;
    this.config = {
      type: 'motion',
      preset: 'orb-flow',
      url: '',
      blur: 4,
      dim: 52,
      speed: 1,
      scope: 'all',
      ...config,
    };
    this.theme = theme;
    this.motion.configure({ preset: this.config.preset, speed: this.config.speed });
    this.motion.setMode(this.mode);
    this._render(prevUrl !== this.config.url);
  }

  setTheme(theme) {
    this.theme = theme;
    this._render(false);
  }

  setMode(mode) {
    this.mode = mode;
    this.motion.setMode(mode);
    this._render(false);
  }

  _render(loadSource) {
    const c = this.config;
    const visible = c.type !== 'none' && this._isVisible();
    document.body.dataset.bgActive = visible ? 'true' : 'false';
    document.body.dataset.bgType = c.type;
    document.body.style.setProperty('--bg-blur', `${c.blur}px`);
    document.body.style.setProperty('--bg-dim', `${Math.max(0, Math.min(85, c.dim)) / 100}`);
    this.scrim.style.opacity = visible ? String(Math.max(0, Math.min(85, c.dim)) / 100) : '0';

    const showMotion = visible && c.type === 'motion';
    const showImage = visible && c.type === 'image' && Boolean(c.url);
    const showVideo = visible && c.type === 'video' && Boolean(c.url);

    this.image.classList.toggle('hidden', !showImage);
    this.video.classList.toggle('hidden', !showVideo);
    this.canvas.classList.toggle('hidden', !showMotion);

    if (showMotion) this.motion.start(); else this.motion.stop();

    if (showImage) {
      if (loadSource || this.image.getAttribute('src') !== c.url) {
        this.image.src = c.url;
      }
    } else if (!showImage) {
      this.image.removeAttribute('src');
    }

    if (showVideo) {
      if (loadSource || this.video.getAttribute('src') !== c.url) {
        this.video.src = c.url;
        this.video.load();
      }
      if (!document.hidden && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        this.video.play().catch(() => {});
      }
    } else {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
    }
  }

  /** 释放由本地上传产生的 objectURL */
  releaseObjectUrl() {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
