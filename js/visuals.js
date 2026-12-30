/**
 * 中央呼吸视觉：以 logo 中「8」的双环循环为几何母题
 * Canvas 绘制柔和光晕与慢速 8 字轨迹，尊重 prefers-reduced-motion。
 */

const COLORS = {
  idle: { a: '108, 145, 197', b: '145, 189, 151' },
  focus: { a: '108, 145, 197', b: '82, 124, 180' },
  recovery: { a: '145, 189, 151', b: '123, 168, 135' },
};

export class OrbVisual {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'idle';
    this.breathScale = 1;
    this.targetScale = 1;
    this.running = false;
    this.raf = null;
    this.t = 0;
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    this._resize();
    globalThis.addEventListener?.('resize', () => this._resize());
  }

  _resize() {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(240, rect.width || 320);
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = size;
  }

  setMode(mode) {
    this.mode = COLORS[mode] ? mode : 'idle';
  }

  setBreath(scale) {
    this.targetScale = Math.max(0.86, Math.min(1.14, scale));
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
    if (!document.hidden) {
      this.t += 0.016;
      this.breathScale += (this.targetScale - this.breathScale) * 0.06;
      this._draw();
    }
    this.raf = requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const ctx = this.ctx;
    const s = this.size;
    const c = s / 2;
    const { a, b } = COLORS[this.mode];
    ctx.clearRect(0, 0, s, s);

    // 柔和底色光晕
    const breath = this.reduced ? 1 : this.breathScale;
    const r = s * 0.43 * breath;
    const grad = ctx.createRadialGradient(c, c, s * 0.04, c, c, r);
    grad.addColorStop(0, `rgba(${a}, 0.28)`);
    grad.addColorStop(0.55, `rgba(${b}, 0.13)`);
    grad.addColorStop(1, `rgba(${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fill();

    // 8 字双环 · 交替节律轨迹
    if (!this.reduced) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(Math.sin(this.t * 0.08) * 0.08);
      const loopR = s * 0.165 * breath;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.arc(dir * loopR * 0.62, 0, loopR * 0.78, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${a}, 0.16)`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      });
      // 沿双环缓慢移动的光点
      const phase = this.t * 0.34;
      const x = Math.sin(phase) * loopR * 1.05;
      const y = Math.sin(phase * 2) * loopR * 0.62;
      const dot = ctx.createRadialGradient(x, y, 0, x, y, 9);
      dot.addColorStop(0, `rgba(${a}, 0.8)`);
      dot.addColorStop(1, `rgba(${a}, 0)`);
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
