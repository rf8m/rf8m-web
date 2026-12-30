import {
  RhythmEngine, BREATH_PATTERNS, SOUNDSCAPES,
  computeActs, getRecoveryAct, breathPhaseAt, formatTime, createSessionRecord,
} from './engine.js';
import { SoundEngine } from './audio.js';
import { OrbVisual } from './visuals.js';
import {
  loadSettings, saveSettings, loadLedger, appendEntry, updateEntryQuality,
  clearLedger, exportData, importData,
  getTodayStats, getLast7Days, getNOf1Observations, getTotalStats,
} from './storage.js';

const $ = (id) => document.getElementById(id);
const CIRCUMFERENCE = 2 * Math.PI * 132;
const FOCUS_OPTIONS = [15, 25, 45, 50];
const RECOVERY_OPTIONS = [5, 8, 12];

let settings = loadSettings();
let ledger = loadLedger();
const engine = new RhythmEngine();
const sound = new SoundEngine();
const visual = new OrbVisual($('orb'));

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
}

function renderChips() {
  $('focus-chips').innerHTML = FOCUS_OPTIONS.map((m) =>
    `<button class="chip ${settings.focusMin === m ? 'is-active' : ''}" data-focus="${m}">${m} 分</button>`).join('');
  $('recovery-chips').innerHTML = RECOVERY_OPTIONS.map((m) =>
    `<button class="chip ${settings.recoveryMin === m ? 'is-active' : ''}" data-recovery="${m}">${m} 分</button>`).join('');
  $('sec-recovery-min').textContent = settings.recoveryMin;
  $('btn-secondary').innerHTML = `只休息 <span id="sec-recovery-min">${settings.recoveryMin}</span> 分钟`;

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
}

function syncSettings(patch) {
  settings = { ...settings, ...patch };
  saveSettings(settings);
  applyTheme();
  renderSettingsUI();
}

function renderDesk(snap = engine.snapshot()) {
  const stats = getTodayStats(ledger);
  $('today-line').textContent = `今日 ${stats.cycles} 个节律 · ${stats.recoveryMin} 分钟恢复`;

  const phase = snap.phase;
  document.body.dataset.mode = phase === 'idle' ? 'idle' : phase;
  visual.setMode(phase === 'idle' ? 'idle' : phase);

  const isRunning = snap.status === 'running';
  const badgeText = phase === 'idle' ? '待命 · 随时开始'
    : phase === 'focus' ? (isRunning ? '专注中 · 安静地做一件事' : '已暂停')
      : (recoveryDone ? '恢复完成' : '8 分钟恢复中');
  $('badge-text').textContent = badgeText;

  $('phase-kicker').textContent = phase === 'recovery' ? 'RECOVER · 八分恢复' : 'FOCUS · 专注';
  $('timer').textContent = formatTime(snap.remainingSec);
  $('ring-progress').style.strokeDashoffset = String(CIRCUMFERENCE * (1 - snap.progress));

  if (phase === 'idle') {
    $('phase-hint').textContent = '用一句话锚定这一段，然后只管开始';
    $('btn-primary').textContent = '开始专注';
    $('btn-secondary').innerHTML = `只休息 <span id="sec-recovery-min">${settings.recoveryMin}</span> 分钟`;
    $('btn-reset').classList.add('hidden');
    $('duration-row').classList.remove('hidden');
    $('task-box').classList.remove('hidden');
    $('acts').classList.add('hidden');
  } else if (phase === 'focus') {
    $('phase-hint').textContent = contextSwitches > 0
      ? `已安静记录 ${contextSwitches} 次切屏 · 看见就好，不必自责`
      : '注意力在这里。切屏只会被安静地记下';
    $('btn-primary').textContent = isRunning ? '暂停' : '继续专注';
    $('btn-secondary').textContent = '切到恢复';
    $('btn-reset').classList.remove('hidden');
    $('duration-row').classList.add('hidden');
    $('task-box').classList.add('hidden');
    $('acts').classList.add('hidden');
  } else {
    const act = getRecoveryAct(snap.plannedSec, snap.elapsedSec, computeActs(snap.plannedSec));
    $('phase-hint').textContent = act.act.hint;
    $('btn-primary').textContent = '恢复进行中';
    $('btn-secondary').textContent = '恢复进行中';
    $('btn-reset').classList.add('hidden');
    $('duration-row').classList.add('hidden');
    $('task-box').classList.add('hidden');
    $('acts').classList.remove('hidden');
    document.querySelectorAll('.act-pill').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.act === act.act.id);
    });
  }
}

function renderOverlay(snap) {
  const overlay = $('recovery-overlay');
  if (snap.phase !== 'recovery') {
    overlay.classList.add('hidden');
    return;
  }
  overlay.classList.remove('hidden');
  $('overlay-timer').textContent = formatTime(snap.remainingSec);

  if (recoveryDone) {
    $('overlay-act').textContent = '恢复完成';
    $('overlay-hint').textContent = '把这份松弛，带进下一段专注';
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
  $('overlay-act').textContent = `0${index + 1} · ${act.label}`;
  $('overlay-hint').textContent = act.hint;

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

function logFocus(completed, earlyExit = false) {
  const snap = engine.snapshot();
  const entry = createSessionRecord({
    mode: 'focus',
    startedAt: activeMeta.startedAt || Date.now() - snap.elapsedSec * 1000,
    endedAt: Date.now(),
    plannedSec: snap.plannedSec,
    actualSec: snap.elapsedSec,
    completed,
    earlyExit,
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
    quality: recoveryQuality,
  });
  ledger = appendEntry(entry);
  return entry;
}

function startFocus() {
  sound.unlock();
  const now = Date.now();
  activeMeta = {
    startedAt: now,
    task: $('task-input').value.trim(),
    soundscape: settings.soundscape,
    breath: settings.breath,
  };
  contextSwitches = 0;
  sound.stop(0.4);
  engine.start({ phase: 'focus', plannedSec: settings.focusMin * 60, now, meta: activeMeta });
  if (settings.chime) sound.playChime('focus-start');
  renderDesk();
}

function startRecovery(auto = false) {
  const now = Date.now();
  activeMeta = {
    startedAt: now,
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
  toast(earlyExit ? '已结束恢复，记录已保存' : '一次完整的 8 分钟，已记入账本');
}

function resetSession() {
  if (engine.phase === 'focus' && engine.snapshot().elapsedSec >= 5) {
    logFocus(false, true);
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
      const label = e.mode === 'focus' ? '专注' : '恢复';
      const title = e.mode === 'focus'
        ? (e.task ? escapeHtml(e.task) : '未命名专注')
        : `${escapeHtml(SOUNDSCAPES.find((s) => s.id === e.soundscape)?.label || '静默')} · ${e.completed ? '完成' : '中断'}`;
      const stars = e.mode === 'recovery' && e.completed
        ? `<span class="q-stars">${[1, 2, 3, 4, 5].map((n) =>
          `<button data-quality-id="${escapeHtml(e.id)}" data-q="${n}" class="${e.quality === n ? 'is-on' : ''}" title="恢复质量 ${n} 分">${n}</button>`).join('')}</span>`
        : '';
      const extra = e.mode === 'focus' && e.contextSwitches ? `${e.contextSwitches} 次切屏` : '';
      return `<div class="recent-row">
        <div class="recent-left"><span class="tag tag-${e.mode}">${label}</span><span class="recent-title">${title}</span></div>
        <div class="recent-right"><span>${Math.round(e.actualSec / 60)} 分</span><span>${extra}</span>${stars}<span>${time}</span></div>
      </div>`;
    }).join('')
    : '<div class="empty">还没有记录。完成第一段专注或一次 8 分钟恢复后就会出现。</div>';
}

function switchView(name) {
  if (engine.phase === 'recovery' && !recoveryDone) {
    toast('恢复进行中，先让这 8 分钟完整发生');
    return;
  }
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('is-active', v.id === `view-${name}`));
  if (name === 'ledger') renderLedger();
  if (name === 'sounds') renderSoundGrid();
}

function selectSoundscape(id) {
  settings.soundscape = id;
  saveSettings(settings);
  renderChips();
  renderSoundGrid();
  sound.unlock();
  if (engine.phase === 'recovery' || sound.currentId) {
    sound.play(id);
  }
}

function bindEvents() {
  document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));

  $('btn-primary').addEventListener('click', togglePrimary);
  $('btn-secondary').addEventListener('click', () => {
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
    toast(gatherIntent ? '已记下，下一段专注会带着它开始' : '留空也可以，回到节律台再写');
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
  applyTheme();
  renderSettingsUI();
  renderDesk();
  renderLedger();
  visual.start();
  bindEvents();
  setInterval(handleTick, 250);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
