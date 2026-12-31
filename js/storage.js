/**
 * 本地优先存储：设置与节律账本
 * 无账号、无网络、无 Cookie；所有数据仅保存在当前浏览器。
 */

import {
  DEFAULT_MODE_ID, DEFAULT_BACKGROUND, DEFAULT_SETTINGS, PROFILE_KEYS,
  getMode, recommendedProfile, profileFromSettings, normalizeProfiles,
} from './modes.js';

export { DEFAULT_BACKGROUND, DEFAULT_SETTINGS };

export const SETTINGS_KEY = 'rf8m.settings.v1';
export const LEDGER_KEY = 'rf8m.ledger.v1';

function safeRead(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  const raw = safeRead(SETTINGS_KEY, {});
  const mode = getMode(raw?.mode || DEFAULT_MODE_ID).id;
  const profiles = normalizeProfiles(raw?.profiles || {});
  // 旧版数据升级：把原有顶层设置快照为默认模式配置，不丢失用户既有偏好
  if (!profiles[DEFAULT_MODE_ID]) {
    profiles[DEFAULT_MODE_ID] = profileFromSettings({ ...DEFAULT_SETTINGS, ...raw }, DEFAULT_MODE_ID);
  }
  for (const id of Object.keys(profiles)) {
    if (!profiles[id]) { delete profiles[id]; continue; }
    profiles[id] = {
      ...recommendedProfile(id),
      ...profiles[id],
      background: { ...DEFAULT_BACKGROUND, ...(profiles[id].background || {}) },
    };
  }
  // 顶层字段是当前生效配置的权威来源，同步回当前模式档案
  const rawOverlay = {};
  for (const key of PROFILE_KEYS) {
    if (raw && Object.prototype.hasOwnProperty.call(raw, key)) rawOverlay[key] = raw[key];
  }
  const active = {
    ...(profiles[mode] || recommendedProfile(mode)),
    ...rawOverlay,
    background: { ...DEFAULT_BACKGROUND, ...(rawOverlay.background || profiles[mode]?.background || {}) },
  };
  profiles[mode] = active;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    ...active,
    mode,
    profiles,
    background: { ...DEFAULT_BACKGROUND, ...active.background },
  };
}

export function saveSettings(settings) {
  return safeWrite(SETTINGS_KEY, settings);
}

export function loadLedger() {
  const data = safeRead(LEDGER_KEY, []);
  return Array.isArray(data) ? data.filter((e) => e && typeof e === 'object' && e.startedAt) : [];
}

export function saveLedger(entries) {
  return safeWrite(LEDGER_KEY, entries.slice(-2000));
}

export function appendEntry(entry) {
  const entries = loadLedger();
  entries.push(entry);
  saveLedger(entries);
  return entries;
}

export function updateEntryQuality(id, quality) {
  const entries = loadLedger();
  const next = entries.map((e) => (e.id === id ? { ...e, quality } : e));
  saveLedger(next);
  return next;
}

export function clearLedger() {
  return safeWrite(LEDGER_KEY, []);
}

export function exportData() {
  return JSON.stringify({
    app: 'rf8m',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    ledger: loadLedger(),
  }, null, 2);
}

export function importData(raw) {
  const parsed = JSON.parse(raw);
  if (!parsed || parsed.app !== 'rf8m' || !Array.isArray(parsed.ledger)) {
    throw new Error('不是有效的 rf8m 数据文件');
  }
  if (parsed.settings) {
    safeWrite(SETTINGS_KEY, parsed.settings);
    saveSettings(loadSettings());
  }
  saveLedger(parsed.ledger);
  return parsed.ledger.length;
}

function dayKey(ts, now = Date.now()) {
  const d = new Date(ts || now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 今日统计：完成的交替节律（专注 + 紧随其后的恢复）、恢复分钟、切屏数 */
export function getTodayStats(entries, now = Date.now()) {
  const today = dayKey(now);
  const todayEntries = entries.filter((e) => dayKey(e.startedAt, now) === today);
  const focus = todayEntries.filter((e) => e.mode === 'focus' && e.completed);
  const recovery = todayEntries.filter((e) => e.mode === 'recovery' && e.completed);
  const qualities = recovery.map((e) => e.quality).filter((q) => typeof q === 'number');
  return {
    cycles: Math.min(focus.length, recovery.length),
    focusMin: Math.round(focus.reduce((s, e) => s + (e.actualSec || 0), 0) / 60),
    recoveryMin: Math.round(recovery.reduce((s, e) => s + (e.actualSec || 0), 0) / 60),
    switches: focus.reduce((s, e) => s + (e.contextSwitches || 0), 0),
    avgQuality: qualities.length
      ? Math.round((qualities.reduce((a, b) => a + b, 0) / qualities.length) * 10) / 10
      : null,
  };
}

export function getLast7Days(entries, now = Date.now()) {
  const days = [];
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const key = dayKey(d.getTime(), now);
    const dayEntries = entries.filter((e) => dayKey(e.startedAt, now) === key && e.completed);
    days.push({
      key,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      cycles: Math.min(
        dayEntries.filter((e) => e.mode === 'focus').length,
        dayEntries.filter((e) => e.mode === 'recovery').length,
      ),
      recoveryMin: Math.round(dayEntries.filter((e) => e.mode === 'recovery').reduce((s, e) => s + (e.actualSec || 0), 0) / 60),
    });
  }
  return days;
}

/** N-of-1 自我观察：按声景分组，统计「该次恢复之后的下一段专注」完成率 */
export function getNOf1Observations(entries) {
  const sorted = [...entries].sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
  const map = new Map();
  sorted.forEach((entry, idx) => {
    if (entry.mode !== 'recovery' || !entry.completed) return;
    const key = entry.soundscape || '未指定';
    if (!map.has(key)) map.set(key, { soundscape: key, samples: 0, completed: 0, qualitySum: 0, qualityCount: 0 });
    const row = map.get(key);
    const nextFocus = sorted.slice(idx + 1).find((e) => e.mode === 'focus');
    if (!nextFocus) return;
    row.samples += 1;
    if (nextFocus.completed) row.completed += 1;
    if (typeof entry.quality === 'number') {
      row.qualitySum += entry.quality;
      row.qualityCount += 1;
    }
  });
  return [...map.values()].map((row) => ({
    ...row,
    rate: row.samples ? Math.round((row.completed / row.samples) * 100) : 0,
    avgQuality: row.qualityCount ? Math.round((row.qualitySum / row.qualityCount) * 10) / 10 : null,
    enough: row.samples >= 2,
  })).sort((a, b) => b.samples - a.samples);
}

export function getTotalStats(entries) {
  const completed = entries.filter((e) => e.completed);
  const recovery = completed.filter((e) => e.mode === 'recovery');
  const focus = completed.filter((e) => e.mode === 'focus');
  const qualities = recovery.map((e) => e.quality).filter((q) => typeof q === 'number');
  return {
    cycles: Math.min(focus.length, recovery.length),
    recoveryMin: Math.round(recovery.reduce((s, e) => s + (e.actualSec || 0), 0) / 60),
    quality: qualities.length
      ? Math.round((qualities.reduce((a, b) => a + b, 0) / qualities.length) * 10) / 10
      : null,
    switches: focus.reduce((s, e) => s + (e.contextSwitches || 0), 0),
  };
}
