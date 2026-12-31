import {
  RhythmEngine, BREATH_PATTERNS, SOUNDSCAPES,
  computeActs, getRecoveryAct, breathPhaseAt, formatTime, createSessionRecord,
} from './engine.js';
import { SoundEngine } from './audio.js';
import { OrbVisual } from './visuals.js';
import {
  MOTION_PRESETS, IMAGE_PRESETS, VIDEO_PRESETS, getPresetById,
  validateExternalUrl, validateAssetFile, describeBytes,
  MediaStore, BackgroundController,
} from './background.js';
import {
  loadSettings, saveSettings, loadLedger, appendEntry, updateEntryQuality,
  clearLedger, exportData, importData,
  getTodayStats, getLast7Days, getNOf1Observations, getTotalStats,
} from './storage.js';
import {
  ORDERED_MODES, DEFAULT_MODE_ID, getMode, getModeOptions, recommendedProfile,
  profileFromSettings, switchModeProfile, resetModeProfile,
} from './modes.js';

const $ = (id) => document.getElementById(id);
const CIRCUMFERENCE = 2 * Math.PI * 132;
const modeCopy = () => getMode(settings.mode).copy;

let settings = loadSettings();
let ledger = loadLedger();
const engine = new RhythmEngine();
const sound = new SoundEngine();
const visual = new OrbVisual($('orb'));
const background = new BackgroundController();
const mediaStore = new MediaStore();

let bgAssets = [];
let bgThumbUrls = [];
let bgTab = inferBackgroundTab(settings.background);
let contextSwitches = 0;
let recoveryQuality = null;
let gatherIntent = '';
let recoveryDone = false;
let activeMeta = {};
let toastTimer = null;

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function applyTheme() {
  document.body.dataset.theme = settings.theme;
  $('btn-theme').textContent = settings.theme === 'dark' ? '☀' : '☾';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = settings.theme === 'dark' ? '#13171B' : '#F7F6F2';
  sound.setVolume(settings.volume);
  sound.setMuted($('btn-mute').classList.contains('is-off'));
  background.setTheme(settings.theme);
}

function renderModeBar() {
  $('mode-bar').innerHTML = ORDERED_MODES.map((m) => `
    <button class="mode-card ${settings.mode === m.id ? 'is-active' : ''}"
            data-mode-id="${escapeHtml(m.id)}" role="tab"
            aria-selected="${settings.mode === m.id ? 'true' : 'false'}">
      <span class="mode-icon">${m.icon}</span>
      <span class="mode-text"><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.tagline)}</small></span>
    </button>`).join('');
  $('mode-desc').textContent = getMode(settings.mode).desc;
}

function describeActiveBackground() {
  const b = settings.background;
  if (b.type === 'none') return '关闭背景';
  if (b.type === 'motion') return MOTION_PRESETS.find((p) => p.id === b.preset)?.label || '内置动效';
  if (b.type === 'upload') return '我的上传';
  if (b.type === 'custom') return '自定义链接';
  return getPresetById(b.presetId)?.label || '网络素材';
}

function renderModeSummary() {
  const mode = getMode(settings.mode);
  const c = mode.copy;
  const soundLabel = SOUNDSCAPES.find((s) => s.id === settings.soundscape)?.label || settings.soundscape;
  const breathLabel = BREATH_PATTERNS[settings.breath]?.label || settings.breath;
  $('mode-summary-title').textContent = `${mode.name} · 当前设置`;
  $('mode-summary-desc').textContent = mode.desc;
  const rhythmText = mode.kind === 'ritual'
    ? `${settings.focusMin} 分钟${c.focusNoun} · 单段活动`
    : `${settings.focusMin} 分${c.focusNoun} + ${settings.recoveryMin} 分${c.recoveryNoun}`;
  $('mode-summary-items').innerHTML = [
    ['节律', rhythmText],
    ['呼吸引导', breathLabel],
    ['声景', soundLabel],
    ['背景', `${describeActiveBackground()} · 遮罩 ${settings.background.dim}% · 柔化 ${settings.background.blur}px`],
    ['主题', settings.theme === 'dark' ? '夜航' : '日光'],
    ['严格恢复', settings.strict ? '开启' : '关闭'],
  ].map(([k, v]) => `<div class="mode-summary-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`).join('');
}

async function applyMode(targetId) {
  const mode = getMode(targetId);
  if (!mode || mode.id === settings.mode) return;
  if (engine.phase !== 'idle') { toast('先完成或重置当前节律，再切换模式'); return; }
  background.releaseObjectUrl();
  sound.stop(0.3);
  settings = switchModeProfile(settings, mode.id);
  saveSettings(settings);
  bgTab = inferBackgroundTab(settings.background);
  applyTheme();
  renderSettingsUI();
  renderDesk();
  await restoreBackground();
  renderBackgroundPanel();
  toast(`已切换到${mode.name}`);
}

async function restoreRecommendedMode() {
  if (engine.phase !== 'idle') { toast('先完成或重置当前节律，再恢复推荐配置'); return; }
  const mode = getMode(settings.mode);
  background.releaseObjectUrl();
  sound.stop(0.3);
  settings = resetModeProfile(settings, mode.id);
  saveSettings(settings);
  bgTab = inferBackgroundTab(settings.background);
  applyTheme();
  renderSettingsUI();
  renderDesk();
  await restoreBackground();
  renderBackgroundPanel();
  toast(`已恢复${mode.name}推荐配置`);
}

function inferBackgroundTab(b = {}) {
  if (b.type === 'none') return 'none';
  if (b.uploadId) return 'upload';
  const preset = getPresetById(b.presetId);
  if (preset) return preset.url.endsWith('.mp4') ? 'video' : 'image';
  if (b.customUrl && b.url === b.customUrl) return 'custom';
  return 'motion';
}

function releaseBgThumbs() {
  bgThumbUrls.forEach((u) => URL.revokeObjectURL(u));
  bgThumbUrls = [];
}

function renderBackgroundPanel() {
  const b = settings.background;
  document.querySelectorAll('#bg-type-chips [data-bg-type]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.bgType === bgTab);
  });

  const area = $('bg-preset-area');
  const uploadArea = $('bg-upload-area');
  const customArea = $('bg-custom-area');
  area.classList.add('hidden');
  uploadArea.classList.add('hidden');
  customArea.classList.add('hidden');
  releaseBgThumbs();

  if (bgTab === 'motion' || bgTab === 'image' || bgTab === 'video') {
    area.classList.remove('hidden');
    const presets = bgTab === 'motion' ? MOTION_PRESETS : bgTab === 'image' ? IMAGE_PRESETS : VIDEO_PRESETS;
    const isActive = (p) => bgTab === 'motion'
      ? (b.type === 'motion' && b.preset === p.id)
      : (b.type === bgTab && b.presetId === p.id);
    area.innerHTML = `<div class="bg-grid">${presets.map((p) => {
      const thumb = bgTab === 'motion'
        ? `<div class="bg-thumb">${p.icon}</div>`
        : `<div class="bg-thumb"><img src="${escapeHtml(p.thumb)}" alt="" loading="lazy"></div>`;
      const meta = bgTab === 'motion'
        ? '<div class="bg-source"><span>本地实时绘制 · 离线可用</span></div>'
        : `<div class="bg-source"><span>${escapeHtml(p.source)} · ${escapeHtml(p.license)}</span></div>`;
      return `<button class="bg-card ${isActive(p) ? 'is-active' : ''}" data-bg-preset="${escapeHtml(p.id)}" data-bg-kind="${bgTab}">
        ${isActive(p) ? '<span class="bg-badge">使用中</span>' : ''}
        ${thumb}
        <div class="bg-card-body"><strong>${escapeHtml(p.label)}</strong><small>${escapeHtml(p.desc)}</small>${meta}</div>
      </button>`;
    }).join('')}</div>${bgTab === 'motion'
      ? '<p class="bg-license-note">动效全部由本机浏览器实时绘制，不联网、不下载素材，并随专注 / 恢复模式变色。</p>'
      : `<p class="bg-license-note">网络素材需联网加载，不写入离线缓存。许可详情见页面底部说明，点击卡片即可预览。</p>`}`;
  } else if (bgTab === 'upload') {
    uploadArea.classList.remove('hidden');
    renderUploadList();
  } else if (bgTab === 'custom') {
    customArea.classList.remove('hidden');
    if (b.customUrl && $('bg-url-input').value !== b.customUrl) $('bg-url-input').value = b.customUrl;
  }

  $('bg-controls').classList.toggle('hidden', bgTab === 'none');
  $('bg-dim').value = b.dim;
  $('bg-dim-val').textContent = `${b.dim}%`;
  $('bg-blur').value = b.blur;
  $('bg-blur-val').textContent = `${b.blur} px`;
  $('bg-speed').value = Math.round(b.speed * 10);
  $('bg-speed-val').textContent = `${Number(b.speed).toFixed(1)}×`;
  $('bg-speed').closest('.bg-slider').classList.toggle('hidden', b.type !== 'motion' || bgTab === 'none');
  $('bg-scope').value = b.scope;
}

function renderUploadList() {
  $('bg-upload-list').innerHTML = bgAssets.length
    ? bgAssets.map((a) => {
      const thumb = a.kind === 'image'
        ? (() => {
          const url = URL.createObjectURL(a.blob);
          bgThumbUrls.push(url);
          return `<div class="upload-thumb"><img src="${url}" alt=""></div>`;
        })()
        : '<div class="upload-thumb">▶</div>';
      const active = settings.background.type === a.kind && settings.background.uploadId === a.id;
      const kind = a.kind === 'video' ? '视频' : '图片';
      return `<div class="upload-row ${active ? 'is-active' : ''}">
        ${thumb}
        <div class="upload-info"><strong>${escapeHtml(a.name)}</strong><small>${kind} · ${describeBytes(a.size)} · 仅存本机</small></div>
        <div class="upload-actions">
          <button class="btn btn-small" data-bg-use="${escapeHtml(a.id)}">${active ? '使用中' : '使用'}</button>
          <button class="btn btn-small btn-danger" data-bg-delete="${escapeHtml(a.id)}">删除</button>
        </div>
      </div>`;
    }).join('')
    : '<div class="empty">还没有上传文件。把一张照片或一段短视频拖进上面的区域，它会保存在当前浏览器里。</div>';
}

function applyBackground(patch, runtimeUrl = null, renderPanel = true) {
  const b = { ...settings.background, ...patch };
  settings.background = b;
  settings.profiles = {
    ...(settings.profiles || {}),
    [settings.mode]: profileFromSettings(settings),
  };
  saveSettings(settings);
  const effective = runtimeUrl === null ? b : { ...b, url: runtimeUrl };
  background.apply(effective, settings.theme);
  if (renderPanel) renderBackgroundPanel();
  renderModeSummary();
}

function selectPreset(id, kind) {
  const preset = getPresetById(id);
  if (!preset) return;
  background.releaseObjectUrl();
  bgTab = kind;
  applyBackground({
    type: kind,
    preset: kind === 'motion' ? preset.id : settings.background.preset,
    presetId: kind === 'motion' ? '' : preset.id,
    uploadId: '',
    customUrl: '',
    url: kind === 'motion' ? '' : preset.url,
    blur: kind === 'motion' ? 4 : 6,
    dim: kind === 'motion' ? 52 : 48,
  });
  toast(`已切换背景：${preset.label}`);
}

async function refreshUploads() {
  try {
    bgAssets = await mediaStore.list();
  } catch {
    bgAssets = [];
  }
}

async function handleUploadFiles(files) {
  const list = [...files];
  if (!list.length) return;
  let okCount = 0;
  for (const file of list) {
    const check = validateAssetFile(file);
    if (!check.ok) { toast(`${file.name || '文件'}：${check.reason}`); continue; }
    const id = `bg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await mediaStore.put(file, { id, kind: check.kind, mime: check.mime });
      okCount += 1;
    } catch (err) {
      toast(err.message || '本地存储失败，可能是浏览器空间不足');
    }
  }
  await refreshUploads();
  renderBackgroundPanel();
  if (okCount) toast(`已保存 ${okCount} 个文件到本机，点「使用」即可应用`);
}

function selectUpload(id) {
  const asset = bgAssets.find((a) => a.id === id);
  if (!asset) return;
  background.releaseObjectUrl();
  const url = URL.createObjectURL(asset.blob);
  background.objectUrl = url;
  bgTab = 'upload';
  applyBackground({
    type: asset.kind,
    presetId: '',
    uploadId: id,
    customUrl: '',
    url: '',
    blur: 6,
    dim: 48,
  }, url);
  toast(`已应用：${asset.name}`);
}

async function removeUpload(id) {
  try {
    await mediaStore.remove(id);
  } catch {
    toast('删除失败');
    return;
  }
  await refreshUploads();
  if (settings.background.uploadId === id) {
    background.releaseObjectUrl();
    const rec = recommendedProfile(settings.mode).background;
    bgTab = inferBackgroundTab(rec);
    applyBackground({ ...rec });
  } else {
    renderBackgroundPanel();
  }
  toast('已从本机删除');
}

async function restoreBackground() {
  const b = settings.background;
  await refreshUploads();
  if (b.uploadId) {
    const asset = bgAssets.find((a) => a.id === b.uploadId);
    if (asset) {
      const url = URL.createObjectURL(asset.blob);
      background.objectUrl = url;
      background.apply({ ...b, url }, settings.theme);
      return;
    }
    // 备份中引用的本地文件在当前设备不存在，安全回退到当前模式推荐背景
    const rec = recommendedProfile(settings.mode).background;
    settings.background = { ...rec };
    settings.profiles = { ...(settings.profiles || {}), [settings.mode]: profileFromSettings(settings) };
    saveSettings(settings);
    bgTab = inferBackgroundTab(rec);
    background.apply(settings.background, settings.theme);
    toast('原上传文件不在本机，已恢复当前模式推荐背景');
    return;
  }
  background.apply(b, settings.theme);
}

function bindBackgroundEvents() {
  $('bg-type-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bg-type]');
    if (!btn) return;
    bgTab = btn.dataset.bgType;
    if (bgTab === 'none') {
      background.releaseObjectUrl();
      applyBackground({ type: 'none', url: '' });
      return;
    }
    if (bgTab === 'upload') {
      refreshUploads().then(renderBackgroundPanel);
      return;
    }
    renderBackgroundPanel();
  });

  $('bg-preset-area').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bg-preset]');
    if (btn) selectPreset(btn.dataset.bgPreset, btn.dataset.bgKind);
  });

  const dropzone = $('bg-dropzone');
  dropzone.addEventListener('click', () => $('bg-file-input').click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('bg-file-input').click(); }
  });
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    handleUploadFiles(e.dataTransfer?.files || []);
  });
  $('bg-file-input').addEventListener('change', (e) => {
    handleUploadFiles(e.target.files || []);
    e.target.value = '';
  });

  $('bg-upload-list').addEventListener('click', (e) => {
    const use = e.target.closest('[data-bg-use]');
    if (use) return selectUpload(use.dataset.bgUse);
    const del = e.target.closest('[data-bg-delete]');
    if (del) return removeUpload(del.dataset.bgDelete);
  });

  $('bg-url-apply').addEventListener('click', () => {
    const check = validateExternalUrl($('bg-url-input').value);
    if (!check.ok) { toast(check.reason); return; }
    const type = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(check.url) ? 'video' : 'image';
    background.releaseObjectUrl();
    bgTab = 'custom';
    applyBackground({ type, url: check.url, customUrl: check.url, presetId: '', uploadId: '', blur: 6, dim: 48 });
    toast(`已应用${type === 'video' ? '视频' : '图片'}链接，若加载失败请检查直链是否有效`);
  });
  $('bg-url-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('bg-url-apply').click();
  });

  $('bg-dim').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('bg-dim-val').textContent = `${v}%`;
    applyBackground({ dim: v }, background.config.url, false);
  });
  $('bg-blur').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('bg-blur-val').textContent = `${v} px`;
    applyBackground({ blur: v }, background.config.url, false);
  });
  $('bg-speed').addEventListener('input', (e) => {
    const v = Number(e.target.value) / 10;
    $('bg-speed-val').textContent = `${v.toFixed(1)}×`;
    applyBackground({ speed: v }, background.config.url, false);
  });
  $('bg-scope').addEventListener('change', (e) => {
    applyBackground({ scope: e.target.value }, background.config.url, false);
  });

  $('btn-bg-reset').addEventListener('click', () => {
    background.releaseObjectUrl();
    bgTab = 'motion';
    const rec = recommendedProfile(settings.mode).background;
    bgTab = inferBackgroundTab(rec);
    applyBackground({ ...rec });
    toast(`背景已恢复${getMode(settings.mode).name}推荐设置`);
  });

  background.onError = (msg) => toast(msg);
}

function renderChips() {
  const mode = getMode(settings.mode);
  const c = mode.copy;
  const { focusOptions, recoveryOptions, kind } = getModeOptions(settings.mode);
  const isRitual = kind === 'ritual';
  $('focus-opt-label').textContent = isRitual ? '时长' : c.focusNoun;
  $('focus-chips').innerHTML = focusOptions.map((m) =>
    `<button class="chip ${settings.focusMin === m ? 'is-active' : ''}" data-focus="${m}">${m} 分</button>`).join('');
  $('recovery-opt').classList.toggle('hidden', isRitual);
  $('recovery-chips').innerHTML = recoveryOptions.map((m) =>
    `<button class="chip ${settings.recoveryMin === m ? 'is-active' : ''}" data-recovery="${m}">${m} 分</button>`).join('');
  $('btn-secondary').classList.toggle('hidden', isRitual || !c.secondaryIdle);
  if (c.secondaryIdle) $('btn-secondary').innerHTML = c.secondaryIdle.replace('{rec}', settings.recoveryMin);

  const chipHtml = SOUNDSCAPES.map((s) =>
    `<button class="chip ${settings.soundscape === s.id ? 'is-active' : ''}" data-sound="${s.id}">${s.label}</button>`).join('');
  $('quick-sound-chips').innerHTML = chipHtml;
  $('overlay-sound-chips').innerHTML = chipHtml;
}

function renderSoundGrid() {
  $('sound-grid').innerHTML = SOUNDSCAPES.map((s) => `
    <button class="sound-card ${settings.soundscape === s.id ? 'is-active' : ''}" data-sound="${s.id}">
      <div class="sound-top">
        <span class="sound-icon">${s.icon}</span>
        <span class="sound-bars"><i></i><i></i><i></i><i></i></span>
      </div>
      <strong>${s.label}</strong>
      <small>${s.desc}</small>
    </button>`).join('');
}

function renderSettingsUI() {
  $('setting-breath').innerHTML = Object.entries(BREATH_PATTERNS)
    .map(([id, p]) => `<option value="${id}" ${settings.breath === id ? 'selected' : ''}>${p.label}</option>`).join('');
  $('setting-strict').checked = settings.strict;
  $('setting-chime').checked = settings.chime;
  $('auto-sound').checked = settings.autoSound;
  $('volume').value = Math.round(settings.volume * 100);
  $('volume-val').textContent = `${Math.round(settings.volume * 100)}%`;
  renderChips();
  renderSoundGrid();
  renderModeBar();
  renderModeSummary();
}

function syncSettings(patch) {
  settings = { ...settings, ...patch };
  settings.profiles = {
    ...(settings.profiles || {}),
    [settings.mode]: profileFromSettings(settings),
  };
  saveSettings(settings);
  applyTheme();
  renderSettingsUI();
}

function currentActSpec(snap) {
  const mode = getMode(settings.mode);
  return mode.kind === 'ritual' && snap.phase === 'focus' ? mode.acts : undefined;
}

function currentActs(snap) {
  return computeActs(snap.plannedSec, currentActSpec(snap));
}

function renderActPills(acts, activeId, labels = null) {
  document.querySelectorAll('#acts .act-pill').forEach((el, i) => {
    const act = acts[i];
    if (!act) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.dataset.act = act.id;
    el.innerHTML = `<span>0${i + 1} ${escapeHtml(labels?.[i] || act.label)}</span>`;
    el.classList.toggle('is-active', act.id === activeId);
  });
}

function renderDesk(snap = engine.snapshot()) {
  const stats = getTodayStats(ledger);
  $('today-line').textContent = `今日 ${stats.cycles} 个节律 · ${stats.recoveryMin} 分钟恢复`;

  const mode = getMode(settings.mode);
  const c = mode.copy;
  const isRitual = mode.kind === 'ritual';
  const phase = snap.phase;
  document.body.dataset.mode = phase === 'idle' ? 'idle' : phase;
  document.body.dataset.profileKind = mode.kind;
  visual.setMode(phase === 'idle' ? 'idle' : phase);
  background.setMode(phase === 'idle' ? 'idle' : phase);

  const isRunning = snap.status === 'running';
  const badgeText = phase === 'idle' ? c.badgeIdle
    : phase === 'focus' ? (isRunning ? c.badgeFocus : '已暂停')
      : (recoveryDone ? `${c.recoveryNoun}完成` : `${settings.recoveryMin} 分钟${c.recoveryNoun}中`);
  $('badge-text').textContent = badgeText;

  $('phase-kicker').textContent = phase === 'recovery'
    ? (c.recoveryNoun === '静息' ? 'STILLNESS · 轻柔静息' : 'RECOVER · 八分恢复')
    : c.kicker;
  $('timer').textContent = formatTime(snap.phase === 'idle' ? settings.focusMin * 60 : snap.remainingSec);
  $('ring-progress').style.strokeDashoffset = String(CIRCUMFERENCE * (1 - snap.progress));

  if (phase === 'idle') {
    $('phase-hint').textContent = c.hintIdle;
    $('btn-primary').textContent = c.primaryIdle;
    if (c.secondaryIdle) $('btn-secondary').innerHTML = c.secondaryIdle.replace('{rec}', settings.recoveryMin);
    $('task-input').placeholder = c.taskPlaceholder;
    $('btn-reset').classList.add('hidden');
    $('duration-row').classList.remove('hidden');
    $('task-box').classList.remove('hidden');
    $('acts').classList.add('hidden');
  } else if (phase === 'focus' && isRitual) {
    const acts = currentActs(snap);
    const { act } = getRecoveryAct(snap.plannedSec, snap.elapsedSec, acts);
    $('phase-hint').textContent = c.actHints[act.id] || act.hint;
    $('btn-primary').textContent = isRunning ? c.primaryFocusRunning : c.primaryFocusPaused;
    $('btn-secondary').classList.add('hidden');
    $('btn-reset').classList.remove('hidden');
    $('duration-row').classList.add('hidden');
    $('task-box').classList.add('hidden');
    $('acts').classList.remove('hidden');
    renderActPills(acts, act.id);
  } else if (phase === 'focus') {
    $('phase-hint').textContent = contextSwitches > 0
      ? c.hintFocusSwitches(contextSwitches)
      : c.hintFocus;
    $('btn-primary').textContent = isRunning ? c.primaryFocusRunning : c.primaryFocusPaused;
    $('btn-secondary').textContent = `切到${c.recoveryNoun}`;
    $('btn-reset').classList.remove('hidden');
    $('duration-row').classList.add('hidden');
    $('task-box').classList.add('hidden');
    $('acts').classList.add('hidden');
  } else {
    const acts = currentActs(snap);
    const { act } = getRecoveryAct(snap.plannedSec, snap.elapsedSec, acts);
    $('phase-hint').textContent = c.actHints[act.id] || act.hint;
    $('btn-primary').textContent = `${c.recoveryNoun}进行中`;
    $('btn-secondary').textContent = `${c.recoveryNoun}进行中`;
    $('btn-reset').classList.add('hidden');
    $('duration-row').classList.add('hidden');
    $('task-box').classList.add('hidden');
    $('acts').classList.remove('hidden');
    renderActPills(acts, act.id, c.actLabels);
  }
}

function renderOverlay(snap) {
  const overlay = $('recovery-overlay');
  if (snap.phase !== 'recovery') {
    overlay.classList.add('hidden');
    return;
  }
  overlay.classList.remove('hidden');
  const c = modeCopy();
  $('overlay-eyebrow').innerHTML = `<span class="dot"></span> ${escapeHtml(c.overlayEyebrow)}`;
  $('overlay-timer').textContent = formatTime(snap.remainingSec);
  $('gather-label').textContent = c.gatherLabel;

  if (recoveryDone) {
    $('overlay-act').textContent = `${c.recoveryNoun}完成`;
    $('overlay-hint').textContent = c.overlayDoneHint;
    $('overlay-breath').classList.add('hidden');
    $('overlay-gather').classList.add('hidden');
    $('overlay-quality').classList.remove('hidden');
    $('overlay-actions').classList.add('hidden');
    return;
  }

  $('overlay-quality').classList.add('hidden');
  $('overlay-actions').classList.remove('hidden');
  $('btn-overlay-pause').textContent = snap.status === 'paused' ? '继续' : '暂停';
  $('btn-overlay-pause').classList.toggle('hidden', settings.strict && snap.status === 'running');

  const acts = computeActs(snap.plannedSec);
  const { index, act, actElapsed } = getRecoveryAct(snap.plannedSec, snap.elapsedSec, acts);
  $('overlay-act').textContent = `0${index + 1} · ${c.actLabels?.[index] || act.label}`;
  $('overlay-hint').textContent = c.actHints[act.id] || act.hint;

  if (act.id === 'gather') {
    $('overlay-breath').classList.add('hidden');
    $('overlay-gather').classList.remove('hidden');
  } else {
    $('overlay-gather').classList.add('hidden');
    const b = breathPhaseAt(settings.breath, actElapsed);
    $('overlay-breath').classList.remove('hidden');
    $('overlay-breath').textContent = `${b.name} · ${b.remaining}s`;
    if (snap.status === 'running') {
      const scale = b.inhale ? 0.96 + 0.1 * b.progress : 1.06 - 0.1 * b.progress;
      visual.setBreath(scale);
      $('overlay-breath').style.transform = `scale(${scale.toFixed(3)})`;
    }
  }
}

function logFocus(completed, earlyExit = false, modeOverride = 'focus') {
  const snap = engine.snapshot();
  const entry = createSessionRecord({
    mode: modeOverride,
    startedAt: activeMeta.startedAt || Date.now() - snap.elapsedSec * 1000,
    endedAt: Date.now(),
    plannedSec: snap.plannedSec,
    actualSec: snap.elapsedSec,
    completed,
    earlyExit,
    profile: settings.mode,
    contextSwitches,
    task: activeMeta.task || $('task-input').value.trim(),
  });
  ledger = appendEntry(entry);
  return entry;
}

function logRecovery(earlyExit = false) {
  const snap = engine.snapshot();
  const entry = createSessionRecord({
    mode: 'recovery',
    startedAt: activeMeta.startedAt || Date.now() - snap.elapsedSec * 1000,
    endedAt: Date.now(),
    plannedSec: snap.plannedSec,
    actualSec: snap.elapsedSec,
    completed: !earlyExit,
    earlyExit,
    soundscape: activeMeta.soundscape || settings.soundscape,
    breath: activeMeta.breath || settings.breath,
    profile: settings.mode,
    quality: recoveryQuality,
  });
  ledger = appendEntry(entry);
  return entry;
}

function startFocus() {
  sound.unlock();
  const now = Date.now();
  const ritual = getMode(settings.mode).kind === 'ritual';
  activeMeta = {
    startedAt: now,
    profile: settings.mode,
    ritual,
    task: $('task-input').value.trim(),
    soundscape: settings.soundscape,
    breath: settings.breath,
  };
  contextSwitches = 0;
  sound.stop(0.4);
  engine.start({ phase: 'focus', plannedSec: settings.focusMin * 60, now, meta: activeMeta });
  if (settings.chime) sound.playChime('focus-start');
  if (ritual && settings.autoSound) sound.play(settings.soundscape);
  renderDesk();
}

function finishRitual() {
  logFocus(true, false, 'ritual');
  engine.reset();
  sound.stop(1.2);
  if (settings.chime) sound.playChime('recovery-end');
  ledger = loadLedger();
  renderDesk();
  renderLedger();
  toast(modeCopy().completeToast);
}

function startRecovery(auto = false) {
  const now = Date.now();
  activeMeta = {
    startedAt: now,
    profile: settings.mode,
    soundscape: settings.soundscape,
    breath: settings.breath,
    auto,
  };
  recoveryQuality = null;
  gatherIntent = '';
  recoveryDone = false;
  $('next-intent').value = '';
  document.querySelectorAll('#quality-stars button').forEach((b) => b.classList.remove('is-on'));
  engine.start({ phase: 'recovery', plannedSec: settings.recoveryMin * 60, now, meta: activeMeta });
  if (settings.chime) sound.playChime('recovery-start');
  if (settings.autoSound) sound.play(settings.soundscape);
  renderDesk();
  renderOverlay(engine.snapshot());
}

function finishRecovery(earlyExit = false) {
  if (!earlyExit) {
    const snap = engine.snapshot();
    // 若用户提前点「回到节律台」而倒计时未归零，按未完成处理
    if (snap.remainingSec > 1) earlyExit = true;
  }
  logRecovery(earlyExit);
  engine.reset();
  $('recovery-overlay').classList.add('hidden');
  sound.stop(0.6);
  if (gatherIntent) $('task-input').value = gatherIntent;
  recoveryDone = false;
  recoveryQuality = null;
  ledger = loadLedger();
  renderDesk();
  renderLedger();
  toast(earlyExit ? '已结束恢复，记录已保存' : modeCopy().completeToast);
}

function resetSession() {
  if (engine.phase === 'focus' && engine.snapshot().elapsedSec >= 5) {
    logFocus(false, true, getMode(settings.mode).kind === 'ritual' ? 'ritual' : 'focus');
  } else if (engine.phase === 'recovery' && !recoveryDone) {
    logRecovery(true);
  }
  engine.reset();
  $('recovery-overlay').classList.add('hidden');
  sound.stop(0.4);
  recoveryDone = false;
  ledger = loadLedger();
  renderDesk();
  renderLedger();
  toast('已重置，随时可以重新开始');
}

function togglePrimary() {
  const snap = engine.snapshot();
  if (snap.phase === 'idle') return startFocus();
  if (snap.phase === 'recovery') {
    if (recoveryDone) return finishRecovery(false);
    return;
  }
  if (snap.status === 'running') {
    engine.pause();
    sound.unlock();
  } else {
    engine.resume();
    sound.unlock();
  }
  renderDesk();
}

function handleTick() {
  const snap = engine.snapshot();
  if (snap.justCompleted === 'focus') {
    if (getMode(settings.mode).kind === 'ritual') {
      finishRitual();
      return;
    }
    logFocus(true);
    ledger = loadLedger();
    if (settings.chime) sound.playChime('recovery-end');
    startRecovery(true);
    return;
  }
  if (snap.justCompleted === 'recovery') {
    recoveryDone = true;
    sound.stop(1.2);
    if (settings.chime) sound.playChime('recovery-end');
    renderOverlay(engine.snapshot());
    renderDesk(engine.snapshot());
    return;
  }
  if (snap.phase === 'recovery') {
    renderOverlay(snap);
    if (snap.status === 'running' && snap.elapsedSec < 1.5) visual.setBreath(1);
  } else if (snap.phase === 'focus' && snap.status === 'running') {
    visual.setBreath(1 + 0.012 * Math.sin(Date.now() / 1400));
  }
  renderDesk(snap);
}

function renderLedger() {
  ledger = loadLedger();
  const today = getTodayStats(ledger);
  const total = getTotalStats(ledger);
  $('stat-cycles').textContent = today.cycles;
  $('stat-rec-min').textContent = today.recoveryMin;
  $('stat-total').textContent = total.cycles;
  $('stat-quality').textContent = total.quality === null ? '—' : total.quality.toFixed(1);

  const days = getLast7Days(ledger);
  const max = Math.max(1, ...days.map((d) => d.cycles));
  $('week-chart').innerHTML = days.map((d) => `
    <div class="week-col">
      <span class="week-num">${d.cycles || ''}</span>
      <div class="week-bar-wrap"><div class="week-bar" style="height:${Math.round((d.cycles / max) * 100)}%"></div></div>
      <span class="week-label">${d.label}</span>
    </div>`).join('');

  const obs = getNOf1Observations(ledger);
  $('n-of-1').innerHTML = obs.length
    ? obs.map((o) => `
      <div class="n-row">
        <strong>${escapeHtml(o.soundscape)}</strong>
        <div class="n-track"><div class="n-fill" style="width:${o.enough ? o.rate : 0}%"></div></div>
        <span class="n-meta">${o.enough ? `下一段完成 ${o.rate}% · ${o.samples} 次` : `样本不足 (${o.samples})`}</span>
      </div>`).join('')
    : '<div class="empty">完成几次「恢复 → 专注」后，这里会出现你自己的观察数据。</div>';

  const recent = [...ledger].sort((a, b) => b.startedAt - a.startedAt).slice(0, 12);
  $('recent-list').innerHTML = recent.length
    ? recent.map((e) => {
      const d = new Date(e.startedAt);
      const time = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const label = e.mode === 'focus' ? '专注' : e.mode === 'ritual' ? '单段活动' : '恢复';
      const title = e.mode === 'focus'
        ? (e.task ? escapeHtml(e.task) : '未命名专注')
        : e.mode === 'ritual'
          ? `${escapeHtml(getMode(e.profile).name)} · ${e.completed ? '完成' : '中断'}`
          : `${escapeHtml(SOUNDSCAPES.find((s) => s.id === e.soundscape)?.label || '静默')} · ${e.completed ? '完成' : '中断'}`;
      const stars = e.mode === 'recovery' && e.completed
        ? `<span class="q-stars">${[1, 2, 3, 4, 5].map((n) =>
          `<button data-quality-id="${escapeHtml(e.id)}" data-q="${n}" class="${e.quality === n ? 'is-on' : ''}" title="恢复质量 ${n} 分">${n}</button>`).join('')}</span>`
        : '';
      const extra = e.mode === 'focus' && e.contextSwitches ? `${e.contextSwitches} 次切屏` : '';
      const profileTag = e.profile && e.profile !== DEFAULT_MODE_ID
        ? `<span class="tag tag-profile">${escapeHtml(getMode(e.profile).shortName || getMode(e.profile).name)}</span>` : '';
      return `<div class="recent-row">
        <div class="recent-left">${profileTag}<span class="tag tag-${escapeHtml(e.mode)}">${label}</span><span class="recent-title">${title}</span></div>
        <div class="recent-right"><span>${Math.round(e.actualSec / 60)} 分</span><span>${extra}</span>${stars}<span>${time}</span></div>
      </div>`;
    }).join('')
    : '<div class="empty">还没有记录。完成第一段专注或一次 8 分钟恢复后就会出现。</div>';
}

function switchView(name) {
  if (engine.phase === 'recovery' && !recoveryDone) {
    toast(`先让这 ${settings.recoveryMin} 分钟${modeCopy().recoveryNoun}完整发生`);
    return;
  }
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('is-active', v.id === `view-${name}`));
  if (name === 'method') renderModeSummary();
  if (name === 'ledger') renderLedger();
  if (name === 'sounds') renderSoundGrid();
  if (name === 'background') refreshUploads().then(() => { if (bgTab === 'upload') renderBackgroundPanel(); });
}

function selectSoundscape(id) {
  syncSettings({ soundscape: id });
  sound.unlock();
  if (engine.phase === 'recovery' || sound.currentId) {
    sound.play(id);
  }
}

function bindEvents() {
  $('mode-bar').addEventListener('click', (e) => {
    const card = e.target.closest('[data-mode-id]');
    if (card) applyMode(card.dataset.modeId);
  });
  $('btn-mode-reset').addEventListener('click', restoreRecommendedMode);
  document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));

  $('btn-primary').addEventListener('click', togglePrimary);
  $('btn-secondary').addEventListener('click', () => {
    if (getMode(settings.mode).kind === 'ritual') return;
    if (engine.phase === 'idle') {
      startRecovery(false);
    } else if (engine.phase === 'focus') {
      if (engine.snapshot().elapsedSec >= 5) logFocus(false, true);
      engine.reset();
      startRecovery(false);
    }
  });
  $('btn-reset').addEventListener('click', resetSession);

  $('focus-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-focus]');
    if (btn && engine.phase === 'idle') syncSettings({ focusMin: Number(btn.dataset.focus) });
  });
  $('recovery-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-recovery]');
    if (btn && engine.phase === 'idle') syncSettings({ recoveryMin: Number(btn.dataset.recovery) });
  });
  for (const id of ['quick-sound-chips', 'overlay-sound-chips']) {
    $(id).addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sound]');
      if (btn) selectSoundscape(btn.dataset.sound);
    });
  }
  $('sound-grid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-sound]');
    if (card) selectSoundscape(card.dataset.sound);
  });

  $('volume').addEventListener('input', (e) => {
    const v = Number(e.target.value) / 100;
    $('volume-val').textContent = `${Math.round(v * 100)}%`;
    sound.unlock();
    sound.setVolume(v);
    settings.volume = v;
    saveSettings(settings);
  });
  $('auto-sound').addEventListener('change', (e) => syncSettings({ autoSound: e.target.checked }));
  $('setting-strict').addEventListener('change', (e) => syncSettings({ strict: e.target.checked }));
  $('setting-chime').addEventListener('change', (e) => syncSettings({ chime: e.target.checked }));
  $('setting-breath').addEventListener('change', (e) => syncSettings({ breath: e.target.value }));

  $('btn-theme').addEventListener('click', () => syncSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }));
  $('btn-mute').addEventListener('click', () => {
    const btn = $('btn-mute');
    btn.classList.toggle('is-off');
    btn.textContent = btn.classList.contains('is-off') ? '◎' : '◉';
    sound.setMuted(btn.classList.contains('is-off'));
  });

  // 恢复沉浸层
  $('btn-overlay-pause').addEventListener('click', () => {
    const snap = engine.snapshot();
    if (snap.status === 'running') engine.pause(); else engine.resume();
    renderOverlay(engine.snapshot());
  });
  $('btn-overlay-exit').addEventListener('click', () => finishRecovery(true));
  $('btn-save-intent').addEventListener('click', () => {
    gatherIntent = $('next-intent').value.trim();
    toast(gatherIntent ? modeCopy().gatherToast : '留空也可以，回到节律台再写');
  });
  $('quality-stars').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-q]');
    if (!btn) return;
    const q = Number(btn.dataset.q);
    recoveryQuality = recoveryQuality === q ? null : q;
    document.querySelectorAll('#quality-stars button').forEach((b) =>
      b.classList.toggle('is-on', Number(b.dataset.q) === recoveryQuality));
  });
  $('btn-finish').addEventListener('click', () => finishRecovery(false));

  // 账本数据
  $('btn-export').addEventListener('click', () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rf8m-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('已导出本地数据');
  });
  $('btn-import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const count = importData(String(reader.result));
        settings = loadSettings();
        applyTheme();
        renderSettingsUI();
        bgTab = inferBackgroundTab(settings.background);
        restoreBackground().then(renderBackgroundPanel);
        renderLedger();
        renderDesk();
        toast(`已导入 ${count} 条记录`);
      } catch (err) {
        toast(err.message || '导入失败');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
  $('btn-clear').addEventListener('click', () => {
    if (!confirm('确定清空本地全部节律记录？此操作不可撤销，建议先导出备份。')) return;
    clearLedger();
    renderLedger();
    renderDesk();
    toast('记录已清空');
  });
  $('recent-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quality-id]');
    if (!btn) return;
    ledger = updateEntryQuality(btn.dataset.qualityId, Number(btn.dataset.q));
    renderLedger();
  });

  // 切屏计数：只统计专注阶段，静默记录
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.phase === 'focus' && engine.status === 'running') {
      contextSwitches += 1;
      renderDesk();
    }
  });

  // 快捷键
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') { e.preventDefault(); togglePrimary(); }
    else if (e.key === 'r' || e.key === 'R') { if (engine.phase !== 'idle') resetSession(); }
    else if (e.key === 'm' || e.key === 'M') { $('btn-mute').click(); }
    else if (e.key === 'Escape') {
      if (engine.phase === 'recovery' && !recoveryDone && !settings.strict) finishRecovery(true);
    }
  });
}

function init() {
  const params = new URLSearchParams(location.search);
  const initialMode = params.get('mode');
  if (initialMode && getMode(initialMode).id !== settings.mode) {
    settings = switchModeProfile(settings, initialMode);
    saveSettings(settings);
    bgTab = inferBackgroundTab(settings.background);
  }
  saveSettings(settings);
  applyTheme();
  renderSettingsUI();
  renderBackgroundPanel();
  renderDesk();
  renderLedger();
  visual.start();
  bindEvents();
  bindBackgroundEvents();
  restoreBackground();
  const initialView = params.get('view');
  if (['desk', 'sounds', 'background', 'ledger', 'method'].includes(initialView)) switchView(initialView);
  const initialBg = params.get('bg');
  if (['motion', 'image', 'video', 'upload', 'custom', 'none'].includes(initialBg)) {
    bgTab = initialBg;
    renderBackgroundPanel();
  }
  setInterval(handleTick, 250);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
