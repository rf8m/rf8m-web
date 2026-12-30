import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, loadSettings, saveSettings, loadLedger, appendEntry,
  updateEntryQuality, clearLedger, exportData, importData,
  getTodayStats, getLast7Days, getNOf1Observations, getTotalStats,
} from '../js/storage.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const NOW = new Date('2026-12-30T15:00:00Z').getTime();

function makeEntry(overrides = {}) {
  return {
    id: `${overrides.startedAt || NOW}-${overrides.mode || 'focus'}`,
    mode: 'focus',
    startedAt: NOW,
    endedAt: NOW + 1500_000,
    plannedSec: 1500,
    actualSec: 1500,
    completed: true,
    interrupted: false,
    contextSwitches: 1,
    task: '写代码',
    soundscape: 'rain',
    breath: 'physiological-sigh',
    quality: null,
    earlyExit: false,
    ...overrides,
  };
}

test('设置默认值与持久化', () => {
  clearLedger();
  store.clear();
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
  saveSettings({ ...DEFAULT_SETTINGS, focusMin: 45, theme: 'dark' });
  assert.equal(loadSettings().focusMin, 45);
  assert.equal(loadSettings().recoveryMin, 8);
});

test('账本写入、质量自评与清空', () => {
  clearLedger();
  appendEntry(makeEntry({ id: 'r1', mode: 'recovery', actualSec: 480, plannedSec: 480, soundscape: 'rain', quality: null }));
  updateEntryQuality('r1', 4);
  assert.equal(loadLedger()[0].quality, 4);
  assert.equal(loadLedger().length, 1);
  clearLedger();
  assert.equal(loadLedger().length, 0);
});

test('今日统计与近 7 天', () => {
  clearLedger();
  appendEntry(makeEntry({ id: 'f1', startedAt: NOW - 3000_000 }));
  appendEntry(makeEntry({ id: 'r1', mode: 'recovery', startedAt: NOW - 2000_000, plannedSec: 480, actualSec: 480, quality: 5 }));
  appendEntry(makeEntry({ id: 'f2', startedAt: NOW - 1000_000, contextSwitches: 3 }));
  const today = getTodayStats(loadLedger(), NOW);
  assert.equal(today.cycles, 1);
  assert.equal(today.recoveryMin, 8);
  assert.equal(today.focusMin, 50);
  assert.equal(today.switches, 4);
  assert.equal(today.avgQuality, 5);
  assert.equal(getLast7Days(loadLedger(), NOW).length, 7);
  assert.equal(getTotalStats(loadLedger()).cycles, 1);
});

test('N-of-1 观察按声景聚合且小样本不展示结论', () => {
  clearLedger();
  appendEntry(makeEntry({ id: 'r1', mode: 'recovery', startedAt: NOW - 5000_000, soundscape: 'rain', quality: 4 }));
  appendEntry(makeEntry({ id: 'f1', startedAt: NOW - 4000_000, completed: true }));
  appendEntry(makeEntry({ id: 'r2', mode: 'recovery', startedAt: NOW - 3000_000, soundscape: 'rain', quality: 5 }));
  appendEntry(makeEntry({ id: 'f2', startedAt: NOW - 2000_000, completed: false }));
  appendEntry(makeEntry({ id: 'r3', mode: 'recovery', startedAt: NOW - 1500_000, soundscape: 'wind' }));
  const obs = getNOf1Observations(loadLedger());
  const rain = obs.find((o) => o.soundscape === 'rain');
  const wind = obs.find((o) => o.soundscape === 'wind');
  assert.equal(rain.samples, 2);
  assert.equal(rain.rate, 50);
  assert.equal(rain.enough, true);
  assert.equal(rain.avgQuality, 4.5);
  assert.equal(wind.enough, false);
});

test('导出与导入数据校验', () => {
  clearLedger();
  appendEntry(makeEntry({ id: 'f1' }));
  const raw = exportData();
  assert.equal(JSON.parse(raw).app, 'rf8m');
  clearLedger();
  assert.equal(importData(raw), 1);
  assert.equal(loadLedger().length, 1);
  assert.throws(() => importData('{"app":"other","ledger":[]}'), /不是有效的 rf8m/);
});
