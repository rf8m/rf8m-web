/**
 * 可扩展模式注册表
 *
 * 新增模式只需在 MODES 中追加一条定义：UI 会自动渲染模式切换卡片，
 * 节律选项、呼吸法、声景、背景、主题、严格度与文案都随模式生效。
 * 每个模式的用户自定义配置独立保存在 settings.profiles[modeId]。
 */

export const DEFAULT_MODE_ID = 'default';

export const DEFAULT_BACKGROUND = {
  type: 'motion',      // none | motion | image | video
  preset: 'orb-flow',  // 内置动效 ID
  presetId: '',        // 网络预设 ID
  uploadId: '',        // 本地上传资产 ID（IndexedDB）
  url: '',             // 实际渲染地址（网络预设 / 自定义链接 / objectURL）
  customUrl: '',       // 用户填写的自定义链接
  blur: 4,             // px
  dim: 52,             // 可读性遮罩百分比
  speed: 1,            // 动效速度倍率
  scope: 'all',        // all | desk | recovery
};

// 音量属于设备级偏好，不随模式切换；其余偏好按模式独立保存
export const PROFILE_KEYS = [
  'focusMin', 'recoveryMin', 'breath', 'soundscape',
  'strict', 'chime', 'theme', 'autoSound', 'background',
];

const BASE_PREFERENCES = {
  focusMin: 25,
  recoveryMin: 8,
  breath: 'physiological-sigh',
  soundscape: 'rain',
  strict: false,
  volume: 0.55,
  chime: true,
  theme: 'light',
  autoSound: true,
};

export const MODES = [
  {
    id: 'default',
    name: '默认模式',
    tag: 'DEFAULT',
    icon: '∞',
    tagline: '专注 ↔ 8 分钟受保护恢复',
    desc: '为深度工作与学习设计：专注一段，再用 8 分钟三段式恢复，把下一段注意力还给大脑。',
    rhythm: {
      focusOptions: [15, 25, 45, 50],
      recoveryOptions: [5, 8, 12],
      focusMin: 25,
      recoveryMin: 8,
    },
    breath: 'physiological-sigh',
    soundscape: 'rain',
    theme: 'light',
    strict: false,
    chime: true,
    autoSound: true,
    background: { ...DEFAULT_BACKGROUND },
    copy: {
      focusNoun: '专注',
      recoveryNoun: '恢复',
      kicker: 'FOCUS · 专注',
      primaryIdle: '开始专注',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续专注',
      secondaryIdle: '只休息 <span id="sec-recovery-min">{rec}</span> 分钟',
      hintIdle: '用一句话锚定这一段，然后只管开始',
      hintFocus: '注意力在这里。切屏只会被安静地记下',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次切屏 · 看见就好，不必自责`,
      badgeIdle: '待命 · 随时开始',
      badgeFocus: '专注中 · 安静地做一件事',
      taskPlaceholder: '这一段，只做一件事…（可留空）',
      overlayEyebrow: 'rf8m · RECOVERY',
      overlayDoneHint: '把这份松弛，带进下一段专注',
      gatherLabel: '下一段专注，我想做…',
      gatherToast: '已记下，下一段专注会带着它开始',
      completeToast: '一次完整的 8 分钟，已记入账本',
      actHints: {},
    },
  },
  {
    id: 'meditation',
    name: '冥想模式',
    tag: 'MEDITATION',
    icon: '◌',
    tagline: '安住 ↔ 轻柔回神',
    desc: '为静坐、呼吸与正念设计：更短的安住段、方盒呼吸、慢速极光背景与暖和弦，结束后轻柔回神。',
    rhythm: {
      focusOptions: [10, 15, 20, 30],
      recoveryOptions: [5, 8, 12],
      focusMin: 20,
      recoveryMin: 8,
    },
    breath: 'box',
    soundscape: 'chord',
    theme: 'dark',
    strict: false,
    chime: true,
    autoSound: true,
    background: {
      type: 'motion',
      preset: 'aurora',
      presetId: '',
      uploadId: '',
      customUrl: '',
      url: '',
      blur: 10,
      dim: 62,
      speed: 0.5,
      scope: 'all',
    },
    copy: {
      focusNoun: '安住',
      recoveryNoun: '静息',
      kicker: 'STILLNESS · 安住',
      primaryIdle: '开始安住',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续安住',
      secondaryIdle: '只静息 <span id="sec-recovery-min">{rec}</span> 分钟',
      hintIdle: '不必清空念头，坐下来，跟着呼吸就好',
      hintFocus: '念头来了就看见它，再回到呼吸上',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次离席 · 回来就好`,
      badgeIdle: '待命 · 找一个舒服的姿势',
      badgeFocus: '安住中 · 不需要做任何事',
      taskPlaceholder: '这一坐，给自己一个温和的意图…（可留空）',
      overlayEyebrow: 'rf8m · STILLNESS',
      overlayDoneHint: '慢慢睁开眼，把这份安静带回去',
      gatherLabel: '回到日常前，我想带走…',
      gatherToast: '已记下，带着它慢慢回来',
      completeToast: '这一坐已记入账本',
      actHints: {
        unload: '让身体慢慢坐定，跟随方盒呼吸',
        drift: '不追念头，只听暖和弦与自己的呼吸',
        gather: '轻轻记下这一坐的感受，再回到日常',
      },
    },
  },
  {
    id: 'cafe',
    name: '咖啡馆模式',
    tag: 'CAFÉ',
    icon: '◍',
    tagline: '一段一杯 ↔ 8 分钟起身',
    desc: '为咖啡馆与第三空间设计：按「一杯咖啡的时间」切分专注，8 分钟起身续杯、走动、远眺。默认关闭提示音、推荐戴耳机听咖啡馆声景，不打扰邻座。',
    rhythm: {
      focusOptions: [15, 25, 45, 50],
      recoveryOptions: [5, 8, 12],
      focusMin: 25,
      recoveryMin: 8,
    },
    breath: 'physiological-sigh',
    soundscape: 'cafe',
    theme: 'light',
    strict: false,
    chime: false,
    autoSound: true,
    background: {
      type: 'motion',
      preset: 'cafe-glow',
      presetId: '',
      uploadId: '',
      customUrl: '',
      url: '',
      blur: 6,
      dim: 48,
      speed: 0.7,
      scope: 'all',
    },
    copy: {
      focusNoun: '专注',
      recoveryNoun: '起身',
      kicker: 'CAFÉ · 一段一杯',
      primaryIdle: '开始这一段',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续这一段',
      secondaryIdle: '只起身 <span id="sec-recovery-min">{rec}</span> 分钟',
      hintIdle: '点一杯，坐下来，用一句话锚定这一段',
      hintFocus: '邻座的动静会自然退远，只管这一件事',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次切屏 · 回来就好`,
      badgeIdle: '待命 · 一杯咖啡的时间',
      badgeFocus: '专注中 · 这一杯，只做一件事',
      taskPlaceholder: '这一杯的时间，我想完成…（可留空）',
      overlayEyebrow: 'rf8m · CAFÉ RESET',
      overlayDoneHint: '回到座位，续杯也续上下一段清醒',
      gatherLabel: '回到座位前，下一段我想做…',
      gatherToast: '已记下，带着这杯余温回去',
      completeToast: '一轮「一段一杯」已记入账本',
      actHints: {
        unload: '合上电脑、摘下耳机，把速度交给呼吸',
        drift: '起身去吧台续杯或接水，看向 6 米之外；不必回到屏幕',
        gather: '回到座位，写下一段要做的那一件事',
      },
    },
  },
];

export const DEFAULT_SETTINGS = {
  ...BASE_PREFERENCES,
  mode: DEFAULT_MODE_ID,
  background: { ...DEFAULT_BACKGROUND },
  profiles: {
    [DEFAULT_MODE_ID]: {
      focusMin: BASE_PREFERENCES.focusMin,
      recoveryMin: BASE_PREFERENCES.recoveryMin,
      breath: BASE_PREFERENCES.breath,
      soundscape: BASE_PREFERENCES.soundscape,
      strict: BASE_PREFERENCES.strict,
      chime: BASE_PREFERENCES.chime,
      theme: BASE_PREFERENCES.theme,
      autoSound: BASE_PREFERENCES.autoSound,
      background: { ...DEFAULT_BACKGROUND },
    },
  },
};

export function getMode(id) {
  return MODES.find((m) => m.id === id) || MODES.find((m) => m.id === DEFAULT_MODE_ID);
}

export function getModeOptions(modeId) {
  const mode = getMode(modeId);
  return {
    focusOptions: mode.rhythm.focusOptions,
    recoveryOptions: mode.rhythm.recoveryOptions,
  };
}

export function recommendedProfile(modeId) {
  const mode = getMode(modeId);
  return {
    focusMin: mode.rhythm.focusMin,
    recoveryMin: mode.rhythm.recoveryMin,
    breath: mode.breath,
    soundscape: mode.soundscape,
    strict: mode.strict,
    chime: mode.chime,
    theme: mode.theme,
    autoSound: mode.autoSound,
    background: { ...DEFAULT_BACKGROUND, ...mode.background },
  };
}

export function profileFromSettings(settings, modeId = settings?.mode || DEFAULT_MODE_ID) {
  const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const profile = {};
  for (const key of PROFILE_KEYS) {
    profile[key] = key === 'background'
      ? { ...DEFAULT_BACKGROUND, ...(s.background || {}) }
      : s[key];
  }
  return profile;
}

/** 切换模式：保存当前模式的自定义配置，载入目标模式配置（首次使用推荐值） */
export function switchModeProfile(settings, targetId) {
  const mode = getMode(targetId);
  const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const currentId = getMode(s.mode).id;
  const profiles = { ...(s.profiles || {}) };
  profiles[currentId] = profileFromSettings(s, currentId);
  const nextProfile = profiles[mode.id]
    ? { ...recommendedProfile(mode.id), ...profiles[mode.id], background: { ...DEFAULT_BACKGROUND, ...(profiles[mode.id].background || {}) } }
    : recommendedProfile(mode.id);
  profiles[mode.id] = nextProfile;
  return {
    ...s,
    ...nextProfile,
    mode: mode.id,
    profiles,
  };
}

/** 把当前模式恢复为注册表里的推荐配置，不影响其它模式 */
export function resetModeProfile(settings, modeId = settings?.mode || DEFAULT_MODE_ID) {
  const mode = getMode(modeId);
  const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const nextProfile = recommendedProfile(mode.id);
  return {
    ...s,
    ...nextProfile,
    mode: mode.id,
    profiles: {
      ...(s.profiles || {}),
      [mode.id]: nextProfile,
    },
  };
}
