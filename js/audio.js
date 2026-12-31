/**
 * Web Audio 实时声景合成器
 * 全部声音由浏览器实时生成：无音频文件、无外链、离线可用。
 */

function makeNoiseBuffer(ctx, type, seconds = 4) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (type === 'white') {
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } else if (type === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.2;
    }
  }
  // 首尾短淡入淡出，避免循环接缝咔哒声
  const fade = Math.min(1200, Math.floor(len / 10));
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    data[i] *= g;
    data[len - 1 - i] *= g;
  }
  return buffer;
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sceneGain = null;
    this.buffers = {};
    this.nodes = [];
    this.currentId = null;
    this.volume = 0.55;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume * 0.55;
      this.master.connect(this.ctx.destination);
      this.sceneGain = this.ctx.createGain();
      this.sceneGain.gain.value = 1;
      this.sceneGain.connect(this.master);
      this.buffers.white = makeNoiseBuffer(this.ctx, 'white');
      this.buffers.pink = makeNoiseBuffer(this.ctx, 'pink');
      this.buffers.brown = makeNoiseBuffer(this.ctx, 'brown');
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v) || 0));
    this._applyMaster();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyMaster();
  }

  _applyMaster() {
    if (!this.ctx || !this.master) return;
    const target = this.muted ? 0 : this.volume * 0.55;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  _noise(type) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[type];
    src.loop = true;
    src.start();
    this.nodes.push(src);
    return src;
  }

  _osc(freq, type = 'sine') {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.start();
    this.nodes.push(osc);
    return osc;
  }

  _lfo(rate, depth, targetParam) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = rate;
    gain.gain.value = depth;
    osc.connect(gain);
    gain.connect(targetParam);
    osc.start();
    this.nodes.push(osc);
    return osc;
  }

  _filter(type, freq, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  _gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  stop(fade = 0.5) {
    if (!this.ctx || !this.nodes.length) {
      this.currentId = null;
      return;
    }
    const now = this.ctx.currentTime;
    const oldGain = this.sceneGain;
    const oldNodes = this.nodes;
    this.sceneGain = this.ctx.createGain();
    this.sceneGain.gain.value = 1;
    this.sceneGain.connect(this.master);
    oldGain.gain.cancelScheduledValues(now);
    oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
    oldGain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    setTimeout(() => {
      oldNodes.forEach((n) => { try { n.stop(); } catch {} try { n.disconnect(); } catch {} });
      try { oldGain.disconnect(); } catch {}
    }, (fade + 0.15) * 1000);
    this.nodes = [];
    this.currentId = null;
  }

  play(id) {
    if (!this.unlock()) return false;
    this.stop(0.35);
    this.currentId = id;
    const out = this.sceneGain;
    const now = this.ctx.currentTime;
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(1, now + 1.4);

    switch (id) {
      case 'rain': {
        const bp = this._filter('bandpass', 1250, 0.55);
        const g = this._gain(0.42);
        this._noise('pink').connect(bp).connect(g).connect(out);
        this._lfo(0.09, 260, bp.frequency);
        const low = this._filter('lowpass', 240, 0.7);
        const g2 = this._gain(0.16);
        this._noise('brown').connect(low).connect(g2).connect(out);
        break;
      }
      case 'stream': {
        const bp1 = this._filter('bandpass', 430, 0.9);
        const g1 = this._gain(0.36);
        this._noise('brown').connect(bp1).connect(g1).connect(out);
        this._lfo(0.28, 90, bp1.frequency);
        const bp2 = this._filter('bandpass', 2300, 1.3);
        const g2 = this._gain(0.2);
        this._noise('pink').connect(bp2).connect(g2).connect(out);
        this._lfo(0.41, 0.06, g2.gain);
        break;
      }
      case 'wind': {
        const lp = this._filter('lowpass', 620, 0.8);
        const g = this._gain(0.42);
        this._noise('pink').connect(lp).connect(g).connect(out);
        this._lfo(0.055, 280, lp.frequency);
        this._lfo(0.07, 0.12, g.gain);
        break;
      }
      case 'night': {
        const lp = this._filter('lowpass', 280, 0.7);
        const g = this._gain(0.28);
        this._noise('brown').connect(lp).connect(g).connect(out);
        [110, 164.8].forEach((f, i) => {
          const osc = this._osc(f + i * 0.35, 'sine');
          const og = this._gain(0.045);
          osc.connect(og).connect(out);
          this._lfo(0.04 + i * 0.015, 0.025, og.gain);
        });
        break;
      }
      case 'chord': {
        [174.6, 220, 261.6].forEach((f, i) => {
          const osc = this._osc(f, i === 1 ? 'triangle' : 'sine');
          const g = this._gain(0.055 - i * 0.008);
          osc.connect(g).connect(out);
          this._lfo(0.05 + i * 0.012, 0.025, g.gain);
        });
        const lp = this._filter('lowpass', 1400, 0.6);
        const tg = this._gain(0.08);
        this._noise('pink').connect(lp).connect(tg).connect(out);
        break;
      }
      case 'cafe': {
        // 室内暖底噪：低通棕噪垫底，近似远处人声与空间混响
        const room = this._filter('lowpass', 520, 0.7);
        const rg = this._gain(0.34);
        this._noise('brown').connect(room).connect(rg).connect(out);
        this._lfo(0.06, 110, room.frequency);
        // 中频轻声起伏：带通粉噪被极缓 LFO 调制，不形成可辨识语音
        const murmur = this._filter('bandpass', 760, 1.4);
        const mg = this._gain(0.14);
        this._noise('pink').connect(murmur).connect(mg).connect(out);
        this._lfo(0.11, 0.05, mg.gain);
        // 杯碟轻碰：双慢速 LFO 叠加推起高频带通，偶发而不规律
        const clink = this._filter('bandpass', 3400, 6);
        const cg = this._gain(0.03);
        this._noise('white').connect(clink).connect(cg).connect(out);
        this._lfo(0.037, 0.018, cg.gain);
        this._lfo(0.083, 0.01, cg.gain);
        break;
      }
      case 'white':
      default: {
        const lp = this._filter('lowpass', 2600, 0.5);
        const g = this._gain(0.22);
        this._noise('white').connect(lp).connect(g).connect(out);
        const lp2 = this._filter('lowpass', 500, 0.6);
        const g2 = this._gain(0.1);
        this._noise('brown').connect(lp2).connect(g2).connect(out);
        break;
      }
    }
    return true;
  }

  /** 轻柔提示音：不制造警报感 */
  playChime(kind = 'recovery-end') {
    if (!this.unlock() || this.muted) return;
    const notes = kind === 'recovery-end' ? [392, 523.25] : kind === 'focus-start' ? [329.63, 440] : [440, 329.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.26;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }
}
