import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES, DEFAULT_MODE_ID, DEFAULT_SETTINGS, DEFAULT_BACKGROUND,
  getMode, getModeOptions, recommendedProfile, profileFromSettings,
  switchModeProfile, resetModeProfile,
} from '../js/modes.js';
import { BREATH_PATTERNS, SOUNDSCAPES } from '../js/engine.js';
import { MOTION_PRESETS, ALL_PRESETS } from '../js/background.js';
import { loadSettings, saveSettings } from '../js/storage.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

test('模式注册表结构完整且与现有目录一致', () => {
  assert.ok(MODES.length >= 3);
  const ids = MODES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, '模式 ID 必须唯一');
  assert.equal(new Set(MODES.map((m) => m.name)).size, MODES.length, '模式名称必须唯一');
  assert.ok(ids.includes(DEFAULT_MODE_ID));

  const soundIds = SOUNDSCAPES.map((s) => s.id);
  const motionIds = MOTION_PRESETS.map((p) => p.id);
  const presetIds = ALL_PRESETS.map((p) => p.id);

  for (const m of MODES) {
    assert.ok(m.name && m.tag && m.icon && m.tagline && m.desc, `${m.id} 缺少展示字段`);
    assert.ok(m.copy && m.copy.kicker && m.copy.primaryIdle && m.copy.focusNoun && m.copy.recoveryNoun);
    assert.ok(m.rhythm.focusOptions.includes(m.rhythm.focusMin), `${m.id} 默认专注时长不在候选中`);
    assert.ok(m.rhythm.recoveryOptions.includes(m.rhythm.recoveryMin), `${m.id} 默认恢复时长不在候选中`);
    assert.ok(BREATH_PATTERNS[m.breath], `${m.id} 呼吸法不存在`);
    assert.ok(soundIds.includes(m.soundscape), `${m.id} 声景不存在`);
    assert.ok(['light', 'dark'].includes(m.theme), `${m.id} 主题非法`);
    assert.ok(m.background.preset && presetIds.includes(m.background.preset), `${m.id} 背景预设不存在`);
    assert.ok(motionIds.includes(m.background.preset), `${m.id} 推荐背景应为零网络内置动效`);
    assert.ok(m.background.dim >= 0 && m.background.dim <= 85);
    assert.ok(['all', 'desk', 'recovery'].includes(m.background.scope));
    assert.ok(m.copy.actHints && typeof m.copy.actHints === 'object');
  }
});

test('默认模式与冥想模式的推荐配置有明确差异', () => {
  const d = recommendedProfile(DEFAULT_MODE_ID);
  const m = recommendedProfile('meditation');
  for (const key of ['focusMin', 'breath', 'soundscape', 'theme', 'background']) {
    assert.notDeepEqual(d[key], m[key], `${key} 应体现模式差异`);
  }
  assert.equal(d.focusMin, 25);
  assert.equal(d.soundscape, 'rain');
  assert.equal(d.background.preset, 'orb-flow');
  assert.equal(m.focusMin, 20);
  assert.equal(m.breath, 'box');
  assert.equal(m.soundscape, 'chord');
  assert.equal(m.theme, 'dark');
  assert.equal(m.background.preset, 'aurora');
  assert.ok(getModeOptions('meditation').focusOptions.includes(10));
  assert.ok(!getModeOptions(DEFAULT_MODE_ID).focusOptions.includes(10));
});

test('咖啡馆模式具备场景化推荐与静音礼仪', () => {
  const d = recommendedProfile(DEFAULT_MODE_ID);
  const c = recommendedProfile('cafe');
  assert.equal(c.focusMin, 25);
  assert.equal(c.recoveryMin, 8);
  assert.equal(c.soundscape, 'cafe');
  assert.equal(c.chime, false, '公共空间默认不外放提示音');
  assert.equal(c.background.preset, 'cafe-glow');
  assert.equal(c.background.type, 'motion', '推荐背景应为零网络内置动效');
  assert.equal(c.theme, 'light');
  assert.notDeepEqual(d.background, c.background);
  assert.match(getMode('cafe').copy.actHints.drift, /续杯|起身/);

  const s = switchModeProfile({ ...DEFAULT_SETTINGS, focusMin: 45 }, 'cafe');
  assert.equal(s.mode, 'cafe');
  assert.equal(s.soundscape, 'cafe');
  assert.equal(s.profiles.default.focusMin, 45);
  assert.equal(s.profiles.cafe.chime, false);
});

test('默认推荐配置与 DEFAULT_SETTINGS 保持一致', () => {
  assert.deepEqual(getMode(DEFAULT_MODE_ID).background, DEFAULT_BACKGROUND);
  assert.deepEqual(recommendedProfile(DEFAULT_MODE_ID), DEFAULT_SETTINGS.profiles[DEFAULT_MODE_ID]);
  assert.equal(getMode('unknown').id, DEFAULT_MODE_ID);
});

test('切换模式保存当前模式自定义，且各模式设置互不污染', () => {
  const s0 = { ...DEFAULT_SETTINGS, focusMin: 45, soundscape: 'wind' };
  const s1 = switchModeProfile(s0, 'meditation');
  assert.equal(s1.mode, 'meditation');
  assert.equal(s1.focusMin, 20);
  assert.equal(s1.soundscape, 'chord');
  assert.equal(s1.profiles.default.focusMin, 45);
  assert.equal(s1.profiles.default.soundscape, 'wind');

  // 在冥想模式里自定义
  const s2 = switchModeProfile({ ...s1, focusMin: 30, soundscape: 'night', theme: 'light' }, DEFAULT_MODE_ID);
  assert.equal(s2.mode, DEFAULT_MODE_ID);
  assert.equal(s2.focusMin, 45);
  assert.equal(s2.soundscape, 'wind');
  assert.deepEqual(s2.profiles.meditation.background.preset, 'aurora');
  assert.equal(s2.profiles.meditation.focusMin, 30);

  // 再切回冥想模式，自定义仍保留
  const s3 = switchModeProfile(s2, 'meditation');
  assert.equal(s3.focusMin, 30);
  assert.equal(s3.soundscape, 'night');
  assert.equal(s3.theme, 'light');
});

test('恢复本模式推荐只影响当前模式', () => {
  const s = {
    ...DEFAULT_SETTINGS,
    mode: 'meditation',
    focusMin: 30,
    soundscape: 'night',
    profiles: {
      default: { ...DEFAULT_SETTINGS.profiles.default, focusMin: 45 },
      meditation: { ...recommendedProfile('meditation'), focusMin: 30, soundscape: 'night' },
    },
  };
  const r = resetModeProfile(s, 'meditation');
  assert.equal(r.mode, 'meditation');
  assert.equal(r.focusMin, 20);
  assert.equal(r.soundscape, 'chord');
  assert.equal(r.background.preset, 'aurora');
  assert.equal(r.profiles.default.focusMin, 45);
});

test('旧版设置升级为默认模式且不丢失既有偏好', () => {
  store.clear();
  saveSettings({ focusMin: 45, soundscape: 'wind', theme: 'dark' });
  const loaded = loadSettings();
  assert.equal(loaded.mode, DEFAULT_MODE_ID);
  assert.equal(loaded.focusMin, 45);
  assert.equal(loaded.soundscape, 'wind');
  assert.equal(loaded.theme, 'dark');
  assert.deepEqual(loaded.profiles.default.background, DEFAULT_BACKGROUND);
  assert.equal(loaded.profiles.default.focusMin, 45);
  assert.deepEqual(profileFromSettings(loaded), loaded.profiles.default);
});

test('空存储下 loadSettings 与 DEFAULT_SETTINGS 完全一致', () => {
  store.clear();
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
});
