import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTime, computeActs, getRecoveryAct, breathPhaseAt,
  computeRemaining, createSessionRecord, RhythmEngine,
} from '../js/engine.js';

test('formatTime 处理边界值', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(480), '08:00');
  assert.equal(formatTime(-5), '00:00');
});

test('computeActs 三幕严格衔接且总时长守恒', () => {
  const acts = computeActs(480);
  assert.equal(acts.length, 3);
  assert.deepEqual(acts.map((a) => a.id), ['unload', 'drift', 'gather']);
  assert.equal(acts[0].start, 0);
  assert.equal(acts[0].end, 90);
  assert.equal(acts[1].start, 90);
  assert.equal(acts[1].end, 390);
  assert.equal(acts[2].start, 390);
  assert.equal(acts[2].end, 480);
  assert.equal(acts.reduce((s, a) => s + a.duration, 0), 480);
  // 短时长仍不重叠
  const short = computeActs(30);
  assert.ok(short[1].start >= short[0].end);
  assert.ok(short[2].start >= short[1].end);
  assert.equal(short[2].end, 30);
});

test('getRecoveryAct 正确落在边界', () => {
  assert.equal(getRecoveryAct(480, 0).act.id, 'unload');
  assert.equal(getRecoveryAct(480, 89).act.id, 'unload');
  assert.equal(getRecoveryAct(480, 90).act.id, 'drift');
  assert.equal(getRecoveryAct(480, 389).act.id, 'drift');
  assert.equal(getRecoveryAct(480, 390).act.id, 'gather');
  assert.equal(getRecoveryAct(480, 480).act.id, 'gather');
});

test('breathPhaseAt 生理叹息周期正确', () => {
  assert.equal(breathPhaseAt('physiological-sigh', 0).name, '吸气');
  assert.equal(breathPhaseAt('physiological-sigh', 2.5).name, '补吸');
  assert.equal(breathPhaseAt('physiological-sigh', 4).name, '长呼');
  assert.equal(breathPhaseAt('physiological-sigh', 8).name, '吸气');
  assert.equal(breathPhaseAt('4-7-8', 5).name, '屏息');
  assert.equal(breathPhaseAt('box', 12).name, '停顿');
});

test('computeRemaining 基于绝对时间戳', () => {
  const start = 1_700_000_000_000;
  assert.equal(computeRemaining(start, 480, start), 480);
  assert.equal(computeRemaining(start, 480, start + 60_000), 420);
  assert.equal(computeRemaining(start, 480, start + 999_999), 0);
});

test('RhythmEngine 完成一次专注后进入恢复', () => {
  const t0 = 1_700_000_000_000;
  const engine = new RhythmEngine();
  engine.start({ phase: 'focus', plannedSec: 60, now: t0 });
  assert.equal(engine.snapshot(t0 + 10_000).remainingSec, 50);
  assert.equal(engine.snapshot(t0 + 10_000).justCompleted, null);
  const done = engine.snapshot(t0 + 60_000);
  assert.equal(done.justCompleted, 'focus');
  assert.equal(done.remainingSec, 0);
  // 不会重复报告完成
  assert.equal(engine.snapshot(t0 + 61_000).justCompleted, null);
});

test('RhythmEngine 暂停恢复不漂移', () => {
  const t0 = 1_700_000_000_000;
  const engine = new RhythmEngine();
  engine.start({ phase: 'recovery', plannedSec: 480, now: t0 });
  engine.pause(t0 + 100_000);
  assert.equal(engine.status, 'paused');
  assert.equal(engine.remainingSec, 380);
  assert.equal(engine.snapshot(t0 + 900_000).remainingSec, 380);
  engine.resume(t0 + 900_000);
  assert.equal(engine.snapshot(t0 + 900_000).remainingSec, 380);
  assert.equal(engine.snapshot(t0 + 900_000 + 380_000).justCompleted, 'recovery');
});

test('createSessionRecord 中断标记正确', () => {
  const ok = createSessionRecord({ mode: 'focus', startedAt: 1, endedAt: 2, plannedSec: 10, actualSec: 10, completed: true });
  assert.equal(ok.interrupted, false);
  const bad = createSessionRecord({ mode: 'focus', startedAt: 1, endedAt: 2, plannedSec: 10, actualSec: 4, completed: false });
  assert.equal(bad.interrupted, true);
  const early = createSessionRecord({ mode: 'recovery', startedAt: 1, endedAt: 2, plannedSec: 480, actualSec: 60, completed: false, earlyExit: true });
  assert.equal(early.interrupted, true);
});
