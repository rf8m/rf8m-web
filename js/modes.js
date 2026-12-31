/**
 * 可扩展模式注册表（个人一天节律）
 *
 * 四个模式对应一天里的四次能量转换：
 *   晨间拉伸 → 日间专注 ↔ 8 分钟恢复 → 下午茶（一段一杯 ↔ 起身） → 睡前冥想
 *
 * 新增模式只需在 MODES 中追加一条定义：UI 会自动渲染模式切换卡片，
 * 节律选项、呼吸法、声景、背景、主题、严格度与文案都随模式生效。
 * kind = 'cycle' 走「主段 → 三幕恢复」，kind = 'ritual' 走独立单段活动协议。
 * 每个模式的用户自定义配置独立保存在 settings.profiles[modeId]。
 */

export const DEFAULT_MODE_ID = 'default';

/** 历史模式 ID 别名：保证旧链接、旧账本与旧设置平稳迁移 */
export const MODE_ALIASES = {
  cafe: 'afternoon',
  meditation: 'bedtime',
};

export function resolveModeId(id) {
  if (!id) return DEFAULT_MODE_ID;
  return MODE_ALIASES[id] || id;
}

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
    name: '日间专注',
    shortName: '专注',
    tag: 'FOCUS',
    icon: '∞',
    tagline: '专注 ↔ 8 分恢复',
    desc: '白天主力节律，也是 rf8m 的默认形态：专注一段，再用受保护的 8 分钟三段式恢复，把下一段注意力还给大脑。适合工作、学习与深度创作。',
    kind: 'cycle',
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
      actLabels: ['卸载', '漫恢复', '回拢'],
      actHints: {},
    },
  },
  {
    id: 'morning',
    name: '晨间拉伸',
    shortName: '晨间',
    tag: 'MORNING',
    icon: '☀',
    tagline: '8 分唤醒身体',
    desc: '一天的开场，不是专注后的恢复。用 5–12 分钟动作与呼吸把身体从睡眠里慢慢打开，结束后可以顺势接一段日间专注。',
    kind: 'ritual',
    rhythm: {
      focusOptions: [5, 8, 12],       // ritual 模式下作为「活动时长」使用
      recoveryOptions: [],
      focusMin: 8,
      recoveryMin: 8,
    },
    acts: [
      { id: 'wake', label: '唤醒', hint: '颈肩与手腕慢慢转动，先让呼吸跟上', ratio: 0.25 },
      { id: 'open', label: '舒展', hint: '起身伸展背与髋，看向窗外的自然光', ratio: 0.5 },
      { id: 'settle', label: '定锚', hint: '站定做三次生理叹息，给今天留一句话', ratio: 0.25 },
    ],
    breath: 'physiological-sigh',
    soundscape: 'wind',
    theme: 'light',
    strict: false,
    chime: true,
    autoSound: true,
    background: {
      type: 'motion',
      preset: 'tide',
      presetId: '',
      uploadId: '',
      customUrl: '',
      url: '',
      blur: 4,
      dim: 46,
      speed: 0.9,
      scope: 'all',
    },
    copy: {
      focusNoun: '拉伸',
      recoveryNoun: '收势',
      kicker: 'MORNING · 唤醒',
      primaryIdle: '开始拉伸',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续拉伸',
      secondaryIdle: '',
      hintIdle: '站起来，先给身体 8 分钟，不急着碰屏幕',
      hintFocus: '慢一点，呼吸比幅度重要',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次切屏 · 回来继续就好`,
      badgeIdle: '待命 · 唤醒身体',
      badgeFocus: '拉伸中 · 把身体慢慢打开',
      taskPlaceholder: '今天想以什么状态开始…（可留空）',
      overlayEyebrow: '',
      overlayDoneHint: '',
      gatherLabel: '',
      gatherToast: '',
      completeToast: '晨间拉伸已记入账本，可以开始专注了',
      actHints: {
        wake: '颈肩与手腕慢慢转动，先让呼吸跟上',
        open: '起身伸展背与髋，看向窗外的自然光',
        settle: '站定做三次生理叹息，给今天留一句话',
      },
    },
  },
  {
    id: 'afternoon',
    name: '下午茶',
    shortName: '下午茶',
    tag: 'AFTERNOON',
    icon: '◍',
    tagline: '一段一杯 ↔ 起身',
    desc: '午后 13–15 点低谷与咖啡馆、第三空间共用的一套节律：15 分轻专注，接 8 分钟起身续杯、见光、补水与远眺。公共空间默认静音，建议戴耳机听声景，不打扰邻座。',
    kind: 'cycle',
    rhythm: {
      focusOptions: [15, 20, 25, 45],
      recoveryOptions: [5, 8, 12],
      focusMin: 15,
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
      focusNoun: '轻专注',
      recoveryNoun: '起身',
      kicker: 'AFTERNOON · 一段一杯',
      primaryIdle: '开始这一段',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续这一段',
      secondaryIdle: '只起身 <span id="sec-recovery-min">{rec}</span> 分钟',
      hintIdle: '午后是自然的低谷，不用硬扛；点一杯，坐下来',
      hintFocus: '邻座的动静会自然退远，只管这一件事',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次切屏 · 回来就好`,
      badgeIdle: '待命 · 一段一杯的时间',
      badgeFocus: '轻专注中 · 这一杯，只做一件事',
      taskPlaceholder: '这一杯的时间，我想完成…（可留空）',
      overlayEyebrow: 'rf8m · AFTERNOON RESET',
      overlayDoneHint: '回到座位，续杯也续上下一段清醒',
      gatherLabel: '回到座位前，下一段我想做…',
      gatherToast: '已记下，带着这杯余温回去',
      completeToast: '一轮「一段一杯」已记入账本',
      actLabels: ['放手', '起身', '回座'],
      actHints: {
        unload: '合上电脑、摘下耳机，把速度交给呼吸',
        drift: '起身续杯或接水，走向窗边见光，看向 6 米之外；不必回到屏幕',
        gather: '回到座位，写下一段要做的那一件事',
      },
    },
  },
  {
    id: 'bedtime',
    name: '睡前冥想',
    shortName: '睡前',
    tag: 'BEDTIME',
    icon: '☾',
    tagline: '安住 ↔ 轻柔静息',
    desc: '一天的收尾节律，把静坐正念与睡前放松合在一起：10 分安住 + 8 分静息，4-7-8 慢呼吸、深夜声景与缓慢星尘。默认静音、夜航主题；只承诺主观松弛，不承诺睡眠指标。',
    kind: 'cycle',
    rhythm: {
      focusOptions: [5, 10, 15, 20],
      recoveryOptions: [5, 8, 12],
      focusMin: 10,
      recoveryMin: 8,
    },
    breath: '4-7-8',
    soundscape: 'night',
    theme: 'dark',
    strict: false,
    chime: false,
    autoSound: true,
    background: {
      type: 'motion',
      preset: 'stardust',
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
      kicker: 'BEDTIME · 安住',
      primaryIdle: '开始安住',
      primaryFocusRunning: '暂停',
      primaryFocusPaused: '继续安住',
      secondaryIdle: '只静息 <span id="sec-recovery-min">{rec}</span> 分钟',
      hintIdle: '不必清空念头，坐下来或躺定，跟着呼吸就好',
      hintFocus: '念头来了就看见它，再回到 4-7-8 的呼气上',
      hintFocusSwitches: (n) => `已安静记录 ${n} 次离席 · 回来就好`,
      badgeIdle: '待命 · 让身体慢下来',
      badgeFocus: '安住中 · 不需要做任何事',
      taskPlaceholder: '今晚给自己一个温和的意图…（可留空）',
      overlayEyebrow: 'rf8m · STILLNESS',
      overlayDoneHint: '慢慢睁开眼，把这份安静留给自己',
      gatherLabel: '回到夜晚前，我想带走…',
      gatherToast: '已记下，带着它慢慢休息',
      completeToast: '这一坐已记入账本',
      actLabels: ['躺定', '静息', '回神'],
      actHints: {
        unload: '让身体慢慢躺定或坐定，跟随 4-7-8 慢呼吸',
        drift: '不追念头，只听深夜声景与自己的呼吸；不再看屏幕',
        gather: '轻轻记下这一坐的感受，慢慢回到夜晚',
      },
    },
  },
];

/** 四种模式按一天的时间顺序排列，UI 展示顺序与注册表一致 */
export const MODE_ORDER = ['morning', 'default', 'afternoon', 'bedtime'];
export const ORDERED_MODES = MODE_ORDER.map((id) => MODES.find((m) => m.id === id));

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
  const resolved = resolveModeId(id);
  return MODES.find((m) => m.id === resolved) || MODES.find((m) => m.id === DEFAULT_MODE_ID);
}

export function getModeOptions(modeId) {
  const mode = getMode(modeId);
  return {
    focusOptions: mode.rhythm.activityOptions || mode.rhythm.focusOptions,
    recoveryOptions: mode.rhythm.recoveryOptions,
    kind: mode.kind,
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
  const profiles = normalizeProfiles(s.profiles);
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
      ...normalizeProfiles(s.profiles),
      [mode.id]: nextProfile,
    },
  };
}

/** 规范化档案表：丢弃未知 ID，合并历史别名档案 */
export function normalizeProfiles(profiles = {}) {
  const out = {};
  for (const [rawId, value] of Object.entries(profiles || {})) {
    if (!value) continue;
    const id = resolveModeId(rawId);
    if (!MODES.some((m) => m.id === id)) continue;
    out[id] = {
      ...recommendedProfile(id),
      ...value,
      background: { ...DEFAULT_BACKGROUND, ...(value.background || {}) },
    };
  }
  return out;
}
