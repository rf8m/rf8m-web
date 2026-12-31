import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES, ORDERED_MODES, DEFAULT_MODE_ID, MODE_ALIASES, DEFAULT_SETTINGS, DEFAULT_BACKGROUND,
  resolveModeId, getMode, getModeOptions, recommendedProfile, profileFromSettings,
  switchModeProfile, resetModeProfile, normalizeProfiles,
} from '../js/modes.js';
import { BREATH_PATTERNS, SOUNDSCAPES, computeActs } from '../js/engine.js';
import { MOTION_PRESETS, ALL_PRESETS } from '../js/background.js';
import { loadSettings, saveSettings } from '../js/storage.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

test('模式注册表结构完整且与现有目录一致', () => {
  assert.equal(MODES.length, 4);
  assert.deepEqual(ORDERED_MODES.map((m) => m.id), ['morning', 'default', 'afternoon', 'bedtime']);
  const ids = MODES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, '模式 ID 必须唯一');
  assert.equal(new Set(MODES.map((m) => m.name)).size, MODES.length, '模式名称必须唯一');
  assert.ok(ids.includes(DEFAULT_MODE_ID));

  const soundIds = SOUNDSCAPES.map((s) => s.id);
  const motionIds = MOTION_PRESETS.map((p) => p.id);
  const presetIds = ALL_PRESETS.map((p) => p.id);

  for (const m of MODES) {
    assert.ok(m.name && m.shortName && m.tag && m.icon && m.tagline && m.desc, `${m.id} 缺少展示字段`);
    assert.ok(['cycle', 'ritual'].includes(m.kind), `${m.id} 协议类型非法`);
    assert.ok(m.copy && m.copy.kicker && m.copy.primaryIdle && m.copy.focusNoun && m.copy.recoveryNoun);
    assert.ok(m.rhythm.focusOptions.includes(m.rhythm.focusMin), `${m.id} 默认主段时长不在候选中`);
    if (m.kind === 'cycle') {
      assert.ok(m.rhythm.recoveryOptions.includes(m.rhythm.recoveryMin), `${m.id} 默认恢复时长不在候选中`);
      assert.ok(m.copy.secondaryIdle && m.copy.overlayEyebrow);
    } else {
      assert.equal(m.rhythm.recoveryOptions.length, 0, `${m.id} 单段活动不应有恢复选项`);
    }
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

test('四个模式反映一天节律：命名、释义与配置各不相同', () => {
  const profiles = ORDERED_MODES.map((m) => recommendedProfile(m.id));
  assert.equal(new Set(profiles.map((p) => p.soundscape)).size, 4, '声景应各不相同');
  assert.equal(new Set(profiles.map((p) => p.background.preset)).size, 4, '背景应各不相同');
  assert.equal(new Set(ORDERED_MODES.map((m) => m.name)).size, 4);
  assert.equal(new Set(ORDERED_MODES.map((m) => m.tagline)).size, 4);

  const d = recommendedProfile(DEFAULT_MODE_ID);
  assert.equal(getMode(DEFAULT_MODE_ID).name, '日间专注');
  assert.equal(d.focusMin, 25);
  assert.equal(d.recoveryMin, 8);
  assert.equal(d.soundscape, 'rain');
  assert.equal(d.background.preset, 'orb-flow');
  assert.ok(getModeOptions(DEFAULT_MODE_ID).focusOptions.includes(45));
});

test('晨间拉伸为独立单段活动协议，三幕与恢复三幕不同', () => {
  const m = getMode('morning');
  const p = recommendedProfile('morning');
  assert.equal(m.name, '晨间拉伸');
  assert.equal(m.kind, 'ritual');
  assert.equal(m.copy.primaryIdle, '开始拉伸');
  assert.equal(m.copy.secondaryIdle, '');
  assert.deepEqual(getModeOptions('morning').focusOptions, [5, 8, 12]);
  assert.equal(getModeOptions('morning').recoveryOptions.length, 0);
  assert.equal(p.focusMin, 8);
  assert.equal(p.soundscape, 'wind');
  assert.equal(p.background.preset, 'tide');
  assert.equal(p.theme, 'light');
  assert.equal(m.acts.length, 3);
  assert.equal(m.acts.reduce((s, a) => s + a.ratio, 0), 1);
  assert.deepEqual(m.acts.map((a) => a.id), ['wake', 'open', 'settle']);
  assert.notDeepEqual(m.acts.map((a) => a.label), ['卸载', '漫恢复', '回拢']);
  const acts = computeActs(8 * 60, m.acts);
  assert.equal(acts.length, 3);
  assert.equal(acts[2].end, 8 * 60);
  assert.ok(acts.every((a, i) => i === 0 || a.start === acts[i - 1].end));
  assert.match(m.desc, /不是专注后的恢复/);
});

test('下午茶合并午后低谷与咖啡馆礼仪', () => {
  const p = recommendedProfile('afternoon');
  const m = getMode('afternoon');
  assert.equal(m.name, '下午茶');
  assert.equal(m.kind, 'cycle');
  assert.equal(p.focusMin, 15);
  assert.equal(p.recoveryMin, 8);
  assert.equal(p.soundscape, 'cafe');
  assert.equal(p.chime, false, '公共空间默认不外放提示音');
  assert.equal(p.background.preset, 'cafe-glow');
  assert.equal(p.theme, 'light');
  assert.match(m.desc, /咖啡馆|第三空间/);
  assert.match(m.copy.actHints.drift, /续杯|见光|起身/);

  const s = switchModeProfile({ ...DEFAULT_SETTINGS, focusMin: 45 }, 'afternoon');
  assert.equal(s.mode, 'afternoon');
  assert.equal(s.soundscape, 'cafe');
  assert.equal(s.profiles.default.focusMin, 45);
  assert.equal(s.profiles.afternoon.chime, false);
});

test('睡前冥想合并静坐正念与睡前放松，文案不承诺睡眠指标', () => {
  const p = recommendedProfile('bedtime');
  const m = getMode('bedtime');
  assert.equal(m.name, '睡前冥想');
  assert.equal(p.focusMin, 10);
  assert.equal(p.recoveryMin, 8);
  assert.equal(p.breath, '4-7-8');
  assert.equal(p.soundscape, 'night');
  assert.equal(p.background.preset, 'stardust');
  assert.equal(p.theme, 'dark');
  assert.equal(p.chime, false);
  assert.match(m.desc, /只承诺主观松弛/);
  assert.ok(getModeOptions('bedtime').focusOptions.includes(5));
});

test('历史模式 ID 别名与旧档案平滑迁移', () => {
  assert.equal(resolveModeId('cafe'), 'afternoon');
  assert.equal(resolveModeId('meditation'), 'bedtime');
  assert.equal(resolveModeId('afternoon'), 'afternoon');
  assert.equal(getMode('cafe').id, 'afternoon');
  assert.equal(getMode('meditation').id, 'bedtime');
  assert.deepEqual(MODE_ALIASES, { cafe: 'afternoon', meditation: 'bedtime' });

  const migrated = normalizeProfiles({
    cafe: { focusMin: 30, soundscape: 'cafe' },
    meditation: { focusMin: 15, breath: 'box' },
    unknown: { focusMin: 99 },
  });
  assert.deepEqual(Object.keys(migrated).sort(), ['afternoon', 'bedtime']);
  assert.equal(migrated.afternoon.focusMin, 30);
  assert.equal(migrated.bedtime.focusMin, 15);

  store.clear();
  saveSettings({ mode: 'meditation', focusMin: 15, profiles: { meditation: { focusMin: 15, breath: 'box' } } });
  const loaded = loadSettings();
  assert.equal(loaded.mode, 'bedtime');
  assert.equal(loaded.breath, 'box');
  assert.equal(loaded.profiles.bedtime.focusMin, 15);
});

test('默认推荐配置与 DEFAULT_SETTINGS 保持一致', () => {
  assert.deepEqual(getMode(DEFAULT_MODE_ID).background, DEFAULT_BACKGROUND);
  assert.deepEqual(recommendedProfile(DEFAULT_MODE_ID), DEFAULT_SETTINGS.profiles[DEFAULT_MODE_ID]);
  assert.equal(getMode('unknown').id, DEFAULT_MODE_ID);
});

test('切换模式保存当前模式自定义，且各模式设置互不污染', () => {
  const s0 = { ...DEFAULT_SETTINGS, focusMin: 45, soundscape: 'wind' };
  const s1 = switchModeProfile(s0, 'bedtime');
  assert.equal(s1.mode, 'bedtime');
  assert.equal(s1.focusMin, 10);
  assert.equal(s1.soundscape, 'night');
  assert.equal(s1.profiles.default.focusMin, 45);
  assert.equal(s1.profiles.default.soundscape, 'wind');

  // 在睡前冥想里自定义
  const s2 = switchModeProfile({ ...s1, focusMin: 20, soundscape: 'chord', theme: 'light' }, DEFAULT_MODE_ID);
  assert.equal(s2.mode, DEFAULT_MODE_ID);
  assert.equal(s2.focusMin, 45);
  assert.equal(s2.soundscape, 'wind');
  assert.deepEqual(s2.profiles.bedtime.background.preset, 'stardust');
  assert.equal(s2.profiles.bedtime.focusMin, 20);

  // 再切回睡前冥想，自定义仍保留
  const s3 = switchModeProfile(s2, 'bedtime');
  assert.equal(s3.focusMin, 20);
  assert.equal(s3.soundscape, 'chord');
  assert.equal(s3.theme, 'light');
});

test('恢复本模式推荐只影响当前模式', () => {
  const s = {
    ...DEFAULT_SETTINGS,
    mode: 'bedtime',
    focusMin: 20,
    soundscape: 'chord',
    profiles: {
      default: { ...DEFAULT_SETTINGS.profiles.default, focusMin: 45 },
      bedtime: { ...recommendedProfile('bedtime'), focusMin: 20, soundscape: 'chord' },
    },
  };
  const r = resetModeProfile(s, 'bedtime');
  assert.equal(r.mode, 'bedtime');
  assert.equal(r.focusMin, 10);
  assert.equal(r.soundscape, 'night');
  assert.equal(r.breath, '4-7-8');
  assert.equal(r.background.preset, 'stardust');
  assert.equal(r.profiles.default.focusMin, 45);
});

test('旧版设置升级为日间专注且不丢失既有偏好', () => {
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
