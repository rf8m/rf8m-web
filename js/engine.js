/**
 * rf8m 节律引擎 — 纯逻辑与状态机
 * 计时基于绝对时间戳，避免后台标签节流造成的漂移。
 */

export const ACT_SPEC = [
  { id: 'unload', label: '卸载', hint: '跟着呼吸，把速度降下来', ratio: 0.1875 },
  { id: 'drift', label: '漫恢复', hint: '看向 6 米之外，让眼睛和脑子一起松开', ratio: 0.625 },
  { id: 'gather', label: '回拢', hint: '给下一段专注留一句话', ratio: 0.1875 },
];

export const BREATH_PATTERNS = {
  'physiological-sigh': {
    label: '生理叹息',
    cycle: 8,
    phases: [
      { name: '吸气', sec: 2 },
      { name: '补吸', sec: 1 },
      { name: '长呼', sec: 5 },
    ],
  },
  '4-7-8': {
    label: '4-7-8 呼吸',
    cycle: 19,
    phases: [
      { name: '吸气', sec: 4 },
      { name: '屏息', sec: 7 },
      { name: '呼气', sec: 8 },
    ],
  },
  'box': {
    label: '方盒呼吸',
    cycle: 16,
    phases: [
      { name: '吸气', sec: 4 },
      { name: '屏息', sec: 4 },
      { name: '呼气', sec: 4 },
      { name: '停顿', sec: 4 },
    ],
  },
};

export const SOUNDSCAPES = [
  { id: 'rain', label: '细雨', desc: '粉红噪声 · 带通起伏', icon: '◌' },
  { id: 'stream', label: '溪流', desc: '棕噪双频 · 细颗粒', icon: '≈' },
  { id: 'wind', label: '林风', desc: '低通慢扫 · 极缓 LFO', icon: '〜' },
  { id: 'night', label: '深夜', desc: '低频暖噪 · 微失谐泛音', icon: '☾' },
  { id: 'chord', label: '暖和弦', desc: '三音正弦 · 慢速呼吸', icon: '♪' },
  { id: 'cafe', label: '咖啡馆', desc: '暖底噪 · 杯碟轻响 · 建议戴耳机', icon: '◉' },
  { id: 'white', label: '柔白噪', desc: '平滑白噪 · 遮蔽杂音', icon: '░' },
];

export function formatTime(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function computeActs(totalSec, spec = ACT_SPEC) {
  if (!spec || !spec.length) return [];
  const result = [];
  let cursor = 0;
  let cumulativeRatio = 0;
  spec.forEach((actSpec, index) => {
    const start = cursor;
    cumulativeRatio += actSpec.ratio;
    const end = index === spec.length - 1
      ? totalSec
      : Math.round(totalSec * cumulativeRatio);
    result.push({
      id: actSpec.id,
      label: actSpec.label,
      hint: actSpec.hint,
      start,
      end,
      duration: Math.max(0, end - start),
    });
    cursor = end;
  });
  // 保证严格单调递增且总时长等于 totalSec
  for (let i = 1; i < result.length; i++) {
    if (result[i].end <= result[i - 1].end) {
      result[i].start = result[i - 1].end;
      result[i].end = Math.min(totalSec, result[i].start + 1);
      result[i].duration = Math.max(0, result[i].end - result[i].start);
    }
  }
  result[result.length - 1].end = totalSec;
  result[result.length - 1].duration = Math.max(0, totalSec - result[result.length - 1].start);
  return result;
}

export function getRecoveryAct(totalSec, elapsedSec, acts = computeActs(totalSec)) {
  const t = Math.max(0, Math.min(totalSec, elapsedSec));
  const found = acts.findIndex((a) => t < a.end);
  const index = found === -1 ? acts.length - 1 : found;
  const act = acts[index] || acts[acts.length - 1];
  return {
    index,
    act,
    actElapsed: Math.max(0, t - act.start),
    actRemaining: Math.max(0, act.end - t),
  };
}

export function breathPhaseAt(patternId, elapsedSec) {
  const pattern = BREATH_PATTERNS[patternId] || BREATH_PATTERNS['physiological-sigh'];
  const t = ((elapsedSec % pattern.cycle) + pattern.cycle) % pattern.cycle;
  let cursor = 0;
  for (const phase of pattern.phases) {
    if (t < cursor + phase.sec) {
      return {
        name: phase.name,
        remaining: Math.ceil(cursor + phase.sec - t),
        progress: (t - cursor) / phase.sec,
        inhale: phase.name.includes('吸'),
        cycle: pattern.cycle,
        cycleElapsed: t,
      };
    }
    cursor += phase.sec;
  }
  return { name: pattern.phases[0].name, remaining: pattern.phases[0].sec, progress: 0, inhale: true, cycle: pattern.cycle, cycleElapsed: 0 };
}

export function computeRemaining(startedAt, plannedSec, now = Date.now()) {
  return Math.max(0, Math.ceil((startedAt + plannedSec * 1000 - now) / 1000));
}

export function createSessionRecord({
  mode, startedAt, endedAt, plannedSec, actualSec, completed,
  contextSwitches = 0, task = '', soundscape = '', breath = '', quality = null,
  earlyExit = false, profile = 'default',
}) {
  return {
    id: `${new Date(startedAt).toISOString()}-${mode}`,
    mode,
    profile,
    startedAt,
    endedAt,
    plannedSec,
    actualSec: Math.max(0, Math.round(actualSec)),
    completed: Boolean(completed),
    interrupted: Boolean(earlyExit || (!completed && actualSec < plannedSec)),
    contextSwitches,
    task,
    soundscape,
    breath,
    quality,
    earlyExit: Boolean(earlyExit),
  };
}

/**
 * 交替节律状态机
 * - phase: 'idle' | 'focus' | 'recovery'
 * - status: 'stopped' | 'running' | 'paused'
 */
export class RhythmEngine {
  constructor() {
    this.phase = 'idle';
    this.status = 'stopped';
    this.plannedSec = 0;
    this.remainingSec = 0;
    this.endAt = null;
    this.startedAt = null;
    this.accumulatedSec = 0;
    this.meta = {};
    this._lastCompletedPhase = null;
  }

  start({ phase = 'focus', plannedSec, now = Date.now(), meta = {} }) {
    this.phase = phase;
    this.status = 'running';
    this.plannedSec = Math.max(1, Math.round(plannedSec));
    this.remainingSec = this.plannedSec;
    this.startedAt = now;
    this.accumulatedSec = 0;
    this.endAt = now + this.plannedSec * 1000;
    this.meta = meta;
    this._lastCompletedPhase = null;
    return this.snapshot(now);
  }

  pause(now = Date.now()) {
    if (this.status !== 'running') return this.snapshot(now);
    this.remainingSec = computeRemaining(this.endAt, 0, now);
    this.accumulatedSec = this.plannedSec - this.remainingSec;
    this.endAt = null;
    this.status = 'paused';
    return this.snapshot(now);
  }

  resume(now = Date.now()) {
    if (this.status !== 'paused') return this.snapshot(now);
    this.endAt = now + this.remainingSec * 1000;
    this.status = 'running';
    return this.snapshot(now);
  }

  reset() {
    this.phase = 'idle';
    this.status = 'stopped';
    this.plannedSec = 0;
    this.remainingSec = 0;
    this.endAt = null;
    this.startedAt = null;
    this.accumulatedSec = 0;
    this.meta = {};
    this._lastCompletedPhase = null;
  }

  /** 返回当前快照；若本帧恰好完成，返回 justCompleted 供上层处理一次 */
  snapshot(now = Date.now()) {
    let justCompleted = null;
    if (this.status === 'running' && this.endAt !== null) {
      this.remainingSec = computeRemaining(this.endAt, 0, now);
      if (this.remainingSec <= 0 && this._lastCompletedPhase !== this.phase) {
        justCompleted = this.phase;
        this._lastCompletedPhase = this.phase;
      }
    }
    const elapsedSec = Math.max(0, this.plannedSec - this.remainingSec);
    return {
      phase: this.phase,
      status: this.status,
      plannedSec: this.plannedSec,
      remainingSec: this.remainingSec,
      elapsedSec,
      progress: this.plannedSec > 0 ? Math.min(1, elapsedSec / this.plannedSec) : 0,
      justCompleted,
      meta: this.meta,
      acts: this.phase === 'recovery' ? computeActs(this.plannedSec) : [],
    };
  }
}
