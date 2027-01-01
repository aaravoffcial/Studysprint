(() => {
  'use strict';

  const STORAGE_KEY = 'studysprint_data_v1';
  const CATEGORIES = ['Math', 'Science', 'Revision', 'Mock Test', 'Language', 'Other'];
  const ACCENTS = ['emerald', 'blue', 'violet', 'amber', 'rose'];
  const BACKGROUNDS = ['slate', 'aurora', 'sunset', 'nebula', 'mountains', 'linen'];
  const MUSIC_TRACKS = ['water', 'dawn', 'night'];
  const WIDGETS = ['tips', 'activity'];
  const PRIORITIES = ['normal', 'high', 'low'];
  const AVATARS = [
    ['initials', 'Initials'], ['book', 'Books'], ['science', 'Science'],
    ['math', 'Math'], ['flame', 'Flame'], ['sun', 'Sun'], ['moon', 'Moon']
  ];
  const TIPS = [
    ['recall', 'Active recall', 'Close the book first', 'After reading a section, close your notes and write down what you remember. Check your answer and revisit the gaps.'],
    ['spacing', 'Revision', 'Space out your reviews', 'Revisit a topic after a day, then a few days later. Short reviews spread over time help you remember it longer.'],
    ['practice', 'Exam prep', 'Practice under time limits', 'Try a few past questions with a timer. Review your mistakes and choose one skill to practice next.'],
    ['focus', 'Focus', 'Choose one clear goal', 'Before starting a focus session, decide what you want to finish, such as solving three problems or outlining one topic.'],
    ['break', 'Study habits', 'Take a real break', 'Between sessions, step away from the screen, stretch or get some water. Return when you feel ready to focus.'],
    ['mix', 'Practice', 'Mix related problem types', 'Once you understand each method, practice a mix of question types. Explain how you chose the method for each one.'],
    ['teach', 'Active recall', 'Explain it simply', 'Explain a concept in your own words as if teaching it. When you get stuck, check the source and try again.'],
    ['errors', 'Exam prep', 'Keep a mistake list', 'For each missed question, note what went wrong and the correct approach. Revisit the list before your next practice test.'],
    ['cards', 'Revision', 'Make focused flashcards', 'Put one question on each card and attempt the answer before turning it over. Review difficult cards more often.'],
    ['plan', 'Study habits', 'Plan a manageable session', 'Break a large task into small steps and give each one a time estimate. Leave room for breaks and other commitments.'],
    ['diagram', 'Practice', 'Draw from memory', 'For a process or system, sketch the key parts without looking at your notes. Compare the sketch with the original.'],
    ['sleep', 'Study habits', 'Protect your sleep', 'Give yourself time to rest, especially before an exam. A shorter review followed by enough sleep is a useful plan.']
  ].map(([id, category, title, text]) => ({ id, category, title, text }));
  const pad = n => String(n).padStart(2, '0');
  const localDate = (date = new Date()) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const parseLocal = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d, 12);
    return localDate(date) === value ? date : null;
  };
  const shiftDate = (value, amount) => {
    const date = parseLocal(value);
    if (!date) throw new Error('Invalid calendar date');
    date.setDate(date.getDate() + amount);
    return localDate(date);
  };
  const dayNumber = value => {
    const date = parseLocal(value);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  };
  function recalculate(habit, today = localDate()) {
    const dates = [...new Set(habit.completedDates.filter(d => parseLocal(d) && d <= today))].sort();
    let longest = 0, run = 0, previous = null;
    for (const date of dates) {
      run = previous && dayNumber(date) - dayNumber(previous) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      previous = date;
    }
    habit.completedDates = dates;
    habit.lastCompletedDate = dates.at(-1) || null;
    habit.longestStreak = longest;
    habit.currentStreak = habit.lastCompletedDate === today || habit.lastCompletedDate === shiftDate(today, -1) ? run : 0;
    return habit;
  }
  function toggleDate(habit, today = localDate()) {
    const index = habit.completedDates.indexOf(today);
    if (index >= 0) habit.completedDates.splice(index, 1);
    else habit.completedDates.push(today);
    if (Array.isArray(habit.sampleDates)) habit.sampleDates = habit.sampleDates.filter(d => d !== today);
    return recalculate(habit, today);
  }
  const emptyData = () => ({
    version: 1, habits: [],
    plans: {}, dismissedPlanDates: [],
    profile: { name: '', avatar: 'initials', photo: null }, savedTips: [],
    settings: { theme: 'dark', accent: 'emerald', background: 'slate', musicTrack: 'water', musicVolume: 35,
      widgets: [...WIDGETS], hiddenWidgets: [],
      defaultCategory: 'Math', defaultMinutes: 25, defaultPriority: 'normal', timerMinutes: 25,
      reminderEnabled: false, reminderTime: '19:00', lastReminderDate: null, weeklyGoal: 5, timerSound: true }
  });
  function normalizeProfile(raw) {
    const p = raw && typeof raw === 'object' ? raw : {};
    const photo = typeof p.photo === 'string' && p.photo.length <= 350000 &&
      /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.photo) ? p.photo : null;
    const avatar = p.avatar === 'photo' && photo ? 'photo' : AVATARS.some(a => a[0] === p.avatar) ? p.avatar : 'initials';
    return { name: typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '', avatar, photo };
  }
  const scheduledFor = (habit, date = localDate(), plans = null) => plans
    ? (plans[date]?.blockIds || []).includes(habit.id)
    : habit.schedule === 'daily' ? habit.startDate <= date : habit.startDate === date;
  const blocksForDate = (habits, date = localDate(), plans = null) => habits.filter(h => scheduledFor(h, date, plans));
  function migratePlans(habits, today) {
    const plans = {};
    const add = (date, id) => {
      if (!parseLocal(date)) return;
      const plan = plans[date] ||= { blockIds: [], note: '' };
      if (!plan.blockIds.includes(id)) plan.blockIds.push(id);
    };
    habits.forEach(h => {
      add(h.startDate, h.id);
      h.completedDates.forEach(d => add(d, h.id));
      if (h.schedule === 'daily' && h.startDate <= today) add(today, h.id);
    });
    return plans;
  }
  function normalizePlans(raw, habits, today) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return migratePlans(habits, today);
    const plans = {}, ids = new Set(habits.map(h => h.id));
    Object.entries(raw).forEach(([date, plan]) => {
      if (!parseLocal(date) || !plan || typeof plan !== 'object') return;
      plans[date] = {
        blockIds: Array.isArray(plan.blockIds) ? [...new Set(plan.blockIds.filter(id => ids.has(id)))] : [],
        note: typeof plan.note === 'string' ? plan.note.slice(0, 500) : ''
      };
    });
    return plans;
  }

  // Older releases marked illustrative dates explicitly. Remove only those dates
  // and untouched example blocks, preserving any real completions and edits.
  function removeLegacySamples(workspace, today = localDate()) {
    const examples = {
      calculus: ['Calculus practice', 'Math', 45],
      biology: ['Biology revision', 'Science', 25],
      papers: ['Timed past papers', 'Mock Test', 60]
    };
    let changed = false;
    workspace.habits = workspace.habits.filter(h => {
      const samples = new Set(h.sampleDates || []);
      if (!samples.size) return true;
      changed = true;
      samples.forEach(date => {
        if (workspace.plans?.[date]) workspace.plans[date].blockIds = workspace.plans[date].blockIds.filter(id => id !== h.id);
      });
      h.completedDates = h.completedDates.filter(d => !samples.has(d));
      h.sampleDates = [];
      recalculate(h, today);
      const example = examples[h.id];
      if (example && h.title === example[0] && h.category === example[1] &&
          h.targetMinutes === example[2] && !h.completedDates.length) return false;
      if (samples.has(h.startDate)) h.startDate = h.lastCompletedDate || today;
      return true;
    });
    if (changed && workspace.plans) {
      const ids = new Set(workspace.habits.map(h => h.id));
      Object.entries(workspace.plans).forEach(([date, plan]) => {
        plan.blockIds = plan.blockIds.filter(id => ids.has(id));
        if (!plan.blockIds.length && !plan.note) delete workspace.plans[date];
      });
    }
    return changed;
  }
  function normalizeData(raw, today = localDate()) {
    if (!raw || raw.version !== 1 || !Array.isArray(raw.habits) || raw.habits.length > 500) {
      throw new Error('This is not a StudySprint version 1 backup.');
    }
    const ids = new Set();
    const habits = raw.habits.map(h => {
      if (!h || typeof h.id !== 'string' || !/^[\w-]{1,80}$/.test(h.id) || ids.has(h.id) ||
          typeof h.title !== 'string' || !h.title.trim() || h.title.trim().length > 70 ||
          !CATEGORIES.includes(h.category) || !Number.isInteger(h.targetMinutes) || h.targetMinutes < 1 ||
          h.targetMinutes > 1440 || !Array.isArray(h.completedDates) ||
          h.completedDates.some(d => !parseLocal(d) || d > today)) {
        throw new Error('The backup contains an invalid study block or date.');
      }
      ids.add(h.id);
      const completedDates = [...new Set(h.completedDates)];
      const sampleDates = Array.isArray(h.sampleDates) ? h.sampleDates.filter(d => completedDates.includes(d)) : [];
      const habit = recalculate({ id: h.id, title: h.title.trim(), category: h.category, targetMinutes: h.targetMinutes, completedDates, sampleDates }, today);
      habit.startDate = parseLocal(h.startDate) ? h.startDate : (habit.lastCompletedDate || today);
      habit.schedule = h.schedule === 'daily' ? 'daily' : 'once';
      habit.priority = PRIORITIES.includes(h.priority) ? h.priority : 'normal';
      return habit;
    });
    const s = raw.settings || {};
    const widgets = Array.isArray(s.widgets) ? [...new Set(s.widgets.filter(w => WIDGETS.includes(w)))] : [...WIDGETS];
    return { version: 1, habits, plans: normalizePlans(raw.plans, habits, today),
      dismissedPlanDates: Array.isArray(raw.dismissedPlanDates) ? [...new Set(raw.dismissedPlanDates.filter(d => parseLocal(d)))] : [],
      profile: normalizeProfile(raw.profile),
      savedTips: Array.isArray(raw.savedTips) ? [...new Set(raw.savedTips.filter(id => TIPS.some(t => t.id === id)))] : [],
      settings: {
      theme: s.theme === 'light' ? 'light' : 'dark',
      reminderEnabled: s.reminderEnabled === true,
      reminderTime: typeof s.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.reminderTime) ? s.reminderTime : '19:00',
      lastReminderDate: parseLocal(s.lastReminderDate) ? s.lastReminderDate : null,
      weeklyGoal: Number.isInteger(s.weeklyGoal) && s.weeklyGoal >= 1 && s.weeklyGoal <= 7 ? s.weeklyGoal : 5,
      timerSound: s.timerSound !== false,
      accent: ACCENTS.includes(s.accent) ? s.accent : 'emerald', widgets,
      background: BACKGROUNDS.includes(s.background) ? s.background : 'slate',
      musicTrack: MUSIC_TRACKS.includes(s.musicTrack) ? s.musicTrack : 'water',
      musicVolume: Number.isInteger(s.musicVolume) && s.musicVolume >= 0 && s.musicVolume <= 100 ? s.musicVolume : 35,
      hiddenWidgets: Array.isArray(s.hiddenWidgets) ? [...new Set(s.hiddenWidgets.filter(w => WIDGETS.includes(w)))] : [],
      defaultCategory: CATEGORIES.includes(s.defaultCategory) ? s.defaultCategory : 'Math',
      defaultMinutes: Number.isInteger(s.defaultMinutes) && s.defaultMinutes >= 1 && s.defaultMinutes <= 1440 ? s.defaultMinutes : 25,
      defaultPriority: PRIORITIES.includes(s.defaultPriority) ? s.defaultPriority : 'normal',
      timerMinutes: [25, 45].includes(s.timerMinutes) ? s.timerMinutes : 25
    } };
  }

  // The pure calendar functions can also be exercised with Node.js.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { localDate, parseLocal, shiftDate, dayNumber, recalculate, toggleDate, emptyData, normalizeData, scheduledFor, blocksForDate, removeLegacySamples, migratePlans, normalizePlans };
  }
  if (typeof document === 'undefined') return;

  const $ = id => document.getElementById(id);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const categoryIcon = { Math: 'math', Science: 'science', Revision: 'book', 'Mock Test': 'clipboard', Language: 'book', Other: 'grid' };
  const categoryClass = category => category.toLowerCase().replace(/ /g, '-');
  const makeId = () => globalThis.crypto?.randomUUID?.() || `block-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  let data, storageAvailable = true, lastDay = localDate(), editingId = null, menuId = null;
  let confirmCallback = null, installPrompt = null, toastTimeout, confettiTimeout, swRegistration = null;
  let samplesRemoved = false;
  let audioContext = null;
  let profileDraft = null, photoRequest = 0;
  let ambient = null, keepMusicOnClose = false;
  let viewDate = localDate();
  const dailyTipIndex = () => dayNumber(localDate()) % TIPS.length;
  let tipIndex = dailyTipIndex();
  const timer = { minutes: 25, remaining: 25 * 60, end: null, habitId: null };

  // Browsers usually require a user gesture before allowing audio playback.
  async function prepareAudio() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      if (!audioContext || audioContext.state === 'closed') audioContext = new AudioContextClass();
      if (audioContext.state !== 'running') await audioContext.resume();
      return audioContext.state === 'running' ? audioContext : null;
    } catch {
      return null;
    }
  }
  async function playTimerChime() {
    const context = await prepareAudio();
    if (!context) return false;
    try {
      const start = context.currentTime + 0.03;
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator(), gain = context.createGain();
        const at = start + index * 0.16;
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.09, at + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(at);
        oscillator.stop(at + 0.25);
      });
      return true;
    } catch {
      return false;
    }
  }

  function warnStorage(message) {
    $('storage-warning').textContent = message;
    $('storage-warning').hidden = false;
    const status = document.querySelector('.local-card small');
    if (status) status.textContent = 'Storage unavailable';
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      storageAvailable = true;
      return true;
    } catch {
      storageAvailable = false;
      warnStorage('Local storage is unavailable. Export a JSON backup before closing this page.');
      return false;
    }
  }
  function load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        data = emptyData();
        save();
      } else {
        try {
          data = normalizeData(JSON.parse(saved));
          samplesRemoved = removeLegacySamples(data);
          save();
        }
        catch {
          data = emptyData();
          warnStorage('Saved data could not be read. Import a backup to restore it. Changes will replace the unreadable data.');
        }
      }
    } catch {
      data = emptyData();
      storageAvailable = false;
      warnStorage('Local storage is unavailable. Export a JSON backup before closing this page.');
    }
  }
  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => $('toast').classList.remove('visible'), 3200);
  }
  function renderAvatar(element, profile) {
    element.replaceChildren();
    element.dataset.style = profile.avatar;
    if (profile.avatar === 'photo' && profile.photo) {
      const image = document.createElement('img');
      image.src = profile.photo; image.alt = '';
      element.append(image);
    } else if (profile.avatar === 'initials' && profile.name) {
      const words = profile.name.trim().split(/\s+/);
      const letters = words.length > 1 ? [Array.from(words[0])[0], Array.from(words.at(-1))[0]] : Array.from(words[0]).slice(0, 2);
      element.textContent = letters.join('').toLocaleUpperCase();
    } else {
      element.innerHTML = icon(profile.avatar === 'initials' ? 'user' : profile.avatar);
    }
  }
  function renderProfile() {
    const profile = data.profile;
    renderAvatar($('header-avatar'), profile);
    $('header-profile-name').textContent = profile.name || 'Your profile';
    $('dashboard-greeting').textContent = profile.name
      ? `Welcome, ${profile.name}. Your daily study plan and progress, at a glance.`
      : 'Your daily study plan and progress, at a glance.';
  }
  function renderProfileDraft() {
    if (!profileDraft) return;
    renderAvatar($('profile-preview-avatar'), profileDraft);
    const choices = profileDraft.photo ? [...AVATARS, ['photo', 'Photo']] : AVATARS;
    $('avatar-choices').innerHTML = choices.map(([id, label]) =>
      `<button class="avatar-choice ${profileDraft.avatar === id ? 'selected' : ''}" type="button" data-avatar="${id}" aria-pressed="${profileDraft.avatar === id}">
        <span class="avatar choice-avatar" data-style="${id}"></span><span>${label}</span></button>`).join('');
    $('avatar-choices').querySelectorAll('[data-avatar]').forEach(button => {
      const id = button.dataset.avatar;
      if (id === 'photo') renderAvatar(button.querySelector('.avatar'), { ...profileDraft, avatar: 'photo' });
      else button.querySelector('.avatar').innerHTML = icon(id === 'initials' ? 'user' : id);
    });
    $('remove-photo').hidden = !profileDraft.photo;
  }
  function openProfile() {
    profileDraft = { ...data.profile }; photoRequest++;
    $('profile-name').value = profileDraft.name;
    $('profile-help').textContent = 'Your profile stays in this browser and is included in backups.';
    $('save-profile').disabled = false;
    renderProfileDraft(); $('profile-dialog').showModal();
  }
  async function loadAvatarPhoto(file) {
    if (!file || !profileDraft) return;
    const request = ++photoRequest;
    $('save-profile').disabled = false;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      $('profile-help').textContent = 'Choose a JPG, PNG, or WebP image up to 5 MB.'; return;
    }
    $('save-profile').disabled = true;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
      if (request !== photoRequest || !$('profile-dialog').open || !profileDraft) return;
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      if (!side) throw new Error('Empty image');
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
      profileDraft.photo = canvas.toDataURL('image/jpeg', .82); profileDraft.avatar = 'photo';
      renderProfileDraft(); $('profile-help').textContent = 'Photo ready. Save your profile to keep it.';
    } catch {
      if (request === photoRequest) $('profile-help').textContent = 'That image could not be opened. Try another photo.';
    } finally {
      URL.revokeObjectURL(url);
      if (request === photoRequest) $('save-profile').disabled = false;
    }
  }
  function renderTip() {
    const tip = TIPS[tipIndex], saved = data.savedTips.includes(tip.id);
    $('tip-category').textContent = `Study tip · ${tip.category}`;
    $('tip-title').textContent = tip.title; $('tip-text').textContent = tip.text;
    $('save-tip').setAttribute('aria-pressed', String(saved));
    $('save-tip').querySelector('span').textContent = saved ? 'Saved' : 'Save tip';
    $('saved-tip-count').textContent = data.savedTips.length;
  }
  function renderSavedTips() {
    const tips = TIPS.filter(t => data.savedTips.includes(t.id));
    $('saved-tips-list').innerHTML = tips.length ? tips.map(t =>
      `<article class="saved-tip"><div class="tip-label">${escapeHTML(t.category)}</div><h3>${escapeHTML(t.title)}</h3>
        <p>${escapeHTML(t.text)}</p><button class="button secondary focus-shortcut" type="button" data-remove-tip="${t.id}">Remove from saved</button></article>`).join('')
      : '<p class="help-text">No saved tips yet. Save a tip from the dashboard to find it here.</p>';
  }
  function applyTheme() {
    document.documentElement.dataset.theme = data.settings.theme;
    document.documentElement.dataset.accent = data.settings.accent;
    document.documentElement.dataset.background = data.settings.background;
    const light = data.settings.theme === 'light';
    $('theme-toggle').innerHTML = icon(light ? 'moon' : 'sun');
    $('theme-toggle').setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
    document.querySelector('meta[name="theme-color"]').content = light ? '#f3f6f8' : '#111923';
  }
  function renderMusic() {
    const playing = !!ambient?.playing, paused = !playing && !!ambient?.step;
    $('music-dialog').classList.toggle('is-playing', playing);
    $('music-trigger').classList.toggle('is-playing', playing);
    $('music-dock').hidden = !playing;
    $('dock-track').textContent = ambient?.name || 'Still Water';
    $('music-play').innerHTML = `${icon(playing ? 'stop' : 'play')} ${playing ? 'Pause music' : paused ? 'Resume music' : 'Play music'}`;
    $('music-keep').disabled = !playing;
    $('music-status').textContent = playing ? 'Playing in the background.' : paused ? 'Music is paused.' : 'Music is off. Press play to begin.';
  }
  function openMusic() {
    keepMusicOnClose = false;
    $('music-track').value = data.settings.musicTrack;
    $('music-volume').value = data.settings.musicVolume;
    $('music-volume-label').textContent = `${data.settings.musicVolume}%`;
    renderMusic(); $('music-dialog').showModal();
  }
  async function playMusic() {
    if (!ambient) { $('music-status').textContent = 'Audio is unavailable in this browser.'; return; }
    ambient.setVolume(data.settings.musicVolume);
    const started = await ambient.play(data.settings.musicTrack);
    if (!started && !ambient.playing) $('music-status').textContent = 'Audio could not start. Check browser sound settings and try again.';
  }
  function applyDashboardLayout() {
    const settings = data.settings, tips = document.querySelector('.tips-section'), activity = $('activity');
    tips.hidden = settings.hiddenWidgets.includes('tips');
    activity.hidden = settings.hiddenWidgets.includes('activity');
    document.querySelector('[data-nav="activity"]').hidden = activity.hidden;
    const first = settings.widgets[0] || 'tips';
    if (first === 'activity' && activity.nextElementSibling !== tips) $('checklist').after(activity, tips);
    if (first === 'tips' && tips.nextElementSibling !== activity) $('checklist').after(tips, activity);
  }
  function ensurePlan(date) {
    return data.plans[date] ||= { blockIds: [], note: '' };
  }
  function previousPlan(date) {
    return Object.keys(data.plans).filter(d => d < date && data.plans[d].blockIds.length).sort().at(-1) || null;
  }
  function createPlan(mode) {
    if (data.plans[viewDate]) return;
    const source = previousPlan(viewDate), plan = ensurePlan(viewDate);
    if (source && (mode === 'copy' || mode === 'unfinished')) {
      plan.blockIds = data.plans[source].blockIds.filter(id => {
        const h = data.habits.find(item => item.id === id);
        return h && (mode === 'copy' || !h.completedDates.includes(source));
      });
    }
    save(); render(); toast('Daily plan created.');
  }
  function selectPlanDate(date) {
    if (!parseLocal(date)) return;
    viewDate = date; render();
  }
  function renderPlanControls() {
    $('view-date').value = viewDate;
    $('back-today').hidden = viewDate === localDate();
    $('checklist-title').textContent = viewDate === localDate() ? 'Today’s checklist' :
      `Checklist · ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parseLocal(viewDate))}`;
    const plan = data.plans[viewDate], prompt = $('plan-prompt');
    prompt.hidden = !!plan;
    if (!plan) {
      const source = previousPlan(viewDate);
      const dismissed = data.dismissedPlanDates.includes(viewDate);
      prompt.innerHTML = `<div><h3>${dismissed ? 'No checklist created yet' : 'Create a checklist for this day'}</h3>
        <p>${source ? 'Start fresh or bring blocks forward from your last plan.' : 'Your checklist starts blank. Add blocks when you are ready.'}</p></div>
        <div class="empty-actions"><button class="button primary" type="button" data-plan-action="blank">Create blank plan</button>
        ${source ? '<button class="button secondary" type="button" data-plan-action="copy">Copy last plan</button><button class="button secondary" type="button" data-plan-action="unfinished">Carry unfinished</button>' : ''}
        ${dismissed ? '' : '<button class="button secondary" type="button" data-plan-action="dismiss">Later</button>'}</div>`;
    }
    $('plan-note').hidden = !plan;
    const note = plan?.note || '';
    if ($('note-text').value !== note) $('note-text').value = note;
  }
  function renderSummary() {
    const today = localDate();
    const planned = blocksForDate(data.habits, today, data.plans);
    const completed = planned.filter(h => h.completedDates.includes(today)).length;
    const total = planned.length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    $('today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
    $('progress-text').textContent = total ? `${completed} of ${total} study blocks completed today.` : 'Add a study block to start your daily plan.';
    $('active-streak').textContent = planned.reduce((sum, h) => sum + h.currentStreak, 0);
    $('progress-percent').textContent = `${percent}%`;
    $('progress-ring').setAttribute('aria-valuenow', percent);
    $('ring-value').style.strokeDashoffset = String(370.708 * (1 - percent / 100));
  }
  function renderHabits() {
    menuId = null;
    const today = localDate();
    const planned = blocksForDate(data.habits, viewDate, data.plans)
      .sort((a, b) => PRIORITIES.indexOf(a.priority) === PRIORITIES.indexOf(b.priority) ? 0 :
        (a.priority === 'high' ? -1 : b.priority === 'high' ? 1 : a.priority === 'low' ? 1 : -1));
    if (!data.plans[viewDate]) { $('habit-list').replaceChildren(); return; }
    if (!planned.length) {
      $('habit-list').innerHTML = `<div class="empty-state">
        <span class="empty-icon">${icon('book')}</span>
        <h3>Your checklist is blank</h3>
        <p>Add a study block or bring one in from All blocks.</p>
        <div class="empty-actions"><button class="button primary" type="button" data-open="habit">Add study block</button>
        ${data.habits.length ? '<button class="button secondary" type="button" data-open="library">View all blocks</button>' :
          '<button class="button secondary" type="button" data-template="math">Math template</button><button class="button secondary" type="button" data-template="revision">Revision template</button>'}</div>
      </div>`;
      return;
    }
    $('habit-list').innerHTML = planned.map(h => {
      const done = h.completedDates.includes(viewDate), id = escapeHTML(h.id);
      return `<article class="habit-card ${done ? 'is-complete' : ''}" data-id="${id}">
        <span class="category-icon ${categoryClass(h.category)}">${icon(categoryIcon[h.category])}</span>
        <div class="habit-info"><h3 class="habit-title">${escapeHTML(h.title)}</h3>
          <div class="habit-meta"><span class="tag ${categoryClass(h.category)}">${escapeHTML(h.category)}</span>
          <span class="duration">${icon('clock')} ${h.targetMinutes} min</span><span class="priority-tag ${h.priority}">${h.priority} priority</span></div></div>
        <span class="habit-streak" title="Current streak" aria-label="${h.currentStreak} day streak">${icon('flame')} ${h.currentStreak}</span>
        <button class="complete-button" type="button" data-action="toggle" ${viewDate > today ? 'disabled' : ''} aria-pressed="${done}" aria-label="${done ? 'Undo completion of' : 'Complete'} ${escapeHTML(h.title)}">${icon('check')} ${done ? 'Completed' : 'Complete'}</button>
        <div class="card-menu"><button class="more-button" type="button" data-action="menu" aria-label="Options for ${escapeHTML(h.title)}" aria-expanded="false">${icon('more')}</button>
        <div class="menu-popover" hidden>
          <button type="button" data-action="focus">${icon('timer')} Focus timer</button>
          <button type="button" data-action="edit">${icon('edit')} Edit block</button>
          <button type="button" data-action="remove-plan">${icon('close')} Remove from day</button>
          <button type="button" class="delete-action" data-action="delete">${icon('trash')} Delete block</button>
        </div></div></article>`;
    }).join('');
  }
  function renderHeatmap() {
    const today = localDate(), first = shiftDate(today, -89);
    const start = shiftDate(first, -((parseLocal(first).getDay() + 6) % 7));
    const weeks = Math.ceil((dayNumber(today) - dayNumber(start) + 1) / 7);
    const counts = new Map();
    data.habits.forEach(h => h.completedDates.forEach(d => {
      if (d >= first && d <= today) counts.set(d, (counts.get(d) || 0) + 1);
    }));
    const grid = $('heatmap-grid'), months = $('heatmap-months');
    grid.replaceChildren(); months.replaceChildren();
    months.style.setProperty('--weeks', weeks);
    let lastMonth = '';
    const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
    const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'short' });
    for (let col = 0; col < weeks; col++) {
      const weekDate = shiftDate(start, col * 7);
      const visibleDate = weekDate < first ? first : weekDate;
      const month = visibleDate.slice(0, 7);
      const label = document.createElement('span');
      label.textContent = month !== lastMonth ? monthFormat.format(parseLocal(visibleDate)) : '';
      lastMonth = month;
      months.append(label);
      for (let row = 0; row < 7; row++) {
        const date = shiftDate(weekDate, row);
        if (date < first || date > today) {
          const blank = document.createElement('span');
          blank.className = 'heat-cell blank'; blank.setAttribute('aria-hidden', 'true'); grid.append(blank);
        } else {
          const count = counts.get(date) || 0;
          const cell = document.createElement('button');
          cell.type = 'button'; cell.className = `heat-cell level-${Math.min(4, count)}`;
          const description = `${formatter.format(parseLocal(date))}: ${count} study block${count === 1 ? '' : 's'} completed`;
          cell.title = description; cell.setAttribute('aria-label', description);
          cell.addEventListener('click', () => {
            if (data.plans[date]) { selectPlanDate(date); $('checklist').scrollIntoView({ behavior: 'smooth' }); }
            else toast(description);
          });
          grid.append(cell);
        }
      }
    }
    const monday = shiftDate(today, -((parseLocal(today).getDay() + 6) % 7));
    const weekDays = [...counts.keys()].filter(d => d >= monday).length;
    const goal = data.settings.weeklyGoal;
    $('weekly-count').innerHTML = `${weekDays} <small>/ ${goal} days</small>`;
    $('weekly-bars').setAttribute('aria-valuemax', goal);
    $('weekly-bars').setAttribute('aria-valuenow', Math.min(weekDays, goal));
    $('weekly-bars').setAttribute('aria-valuetext', `${weekDays} of ${goal} study days`);
    $('weekly-bars').replaceChildren(...Array.from({ length: goal }, (_, i) => {
      const bar = document.createElement('i');
      if (i < weekDays) bar.className = 'filled';
      return bar;
    }));
    $('activity-summary').textContent = `${counts.size} study day${counts.size === 1 ? '' : 's'} in the last 90 days`;
    let planned = 0, completed = 0;
    const categories = new Map();
    for (let d = monday; d <= today; d = shiftDate(d, 1)) {
      const blocks = blocksForDate(data.habits, d, data.plans);
      planned += blocks.length;
      blocks.filter(h => h.completedDates.includes(d)).forEach(h => {
        completed++; categories.set(h.category, (categories.get(h.category) || 0) + 1);
      });
    }
    const top = [...categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    $('weekly-insights').innerHTML = `<div><span>Blocks completed</span><strong>${completed} / ${planned}</strong></div>
      <div><span>Completion rate</span><strong>${planned ? Math.round(completed / planned * 100) : 0}%</strong></div>
      <div><span>Top category</span><strong>${escapeHTML(top)}</strong></div>`;
  }
  function render() {
    data.habits.forEach(h => recalculate(h));
    if (timer.habitId && !blocksForDate(data.habits, localDate(), data.plans).some(h => h.id === timer.habitId)) {
      timer.habitId = null; resetTimer();
    }
    applyTheme(); applyDashboardLayout(); renderProfile(); renderSummary(); renderPlanControls(); renderHabits(); renderTip(); renderHeatmap();
    if ($('library-dialog').open) renderLibrary();
    if ($('plans-dialog').open) renderPlans();
  }
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('confetti');
    box.replaceChildren(); clearTimeout(confettiTimeout);
    const colors = ['#35d399', '#70e6af', '#70adff', '#d0a2ff', '#efc275'];
    for (let i = 0; i < 48; i++) {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--duration', `${1.3 + Math.random() * 1.2}s`);
      piece.style.setProperty('--drift', `${Math.random() * 160 - 80}px`);
      piece.style.animationDelay = `${Math.random() * .35}s`;
      box.append(piece);
    }
    confettiTimeout = setTimeout(() => box.replaceChildren(), 3000);
  }
  function toggleHabit(id) {
    const h = data.habits.find(item => item.id === id);
    const today = localDate(), date = viewDate;
    if (!h || date > today || !scheduledFor(h, date, data.plans)) return;
    const wasDone = h.completedDates.includes(date);
    h.completedDates = wasDone ? h.completedDates.filter(d => d !== date) : [...h.completedDates, date];
    recalculate(h, today);
    save(); render();
    if (date === today && !wasDone && (h.currentStreak === 7 || blocksForDate(data.habits, today, data.plans).every(item => item.completedDates.includes(today)))) {
      celebrate(); toast(h.currentStreak === 7 ? 'Seven-day streak reached!' : 'All study blocks completed today!');
    } else toast(wasDone ? 'Completion undone.' : 'Study block completed.');
  }
  function closeMenus() {
    document.querySelectorAll('.menu-popover:not([hidden])').forEach(menu => {
      menu.hidden = true; menu.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
    menuId = null;
  }
  function showHabit(id = null, template = null) {
    editingId = id;
    const h = data.habits.find(item => item.id === id);
    const templates = {
      math: { title: 'Math practice', category: 'Math', targetMinutes: 45 },
      revision: { title: 'Exam revision', category: 'Revision', targetMinutes: 25 }
    };
    const preset = templates[template] || {};
    $('habit-form-status').hidden = true;
    $('habit-dialog-title').textContent = h ? 'Edit study block' : 'Add study block';
    $('habit-title').value = h?.title || preset.title || '';
    $('habit-category').value = h?.category || preset.category || data.settings.defaultCategory;
    $('habit-minutes').value = h?.targetMinutes || preset.targetMinutes || data.settings.defaultMinutes;
    $('habit-date').value = viewDate;
    $('habit-date-field').hidden = !!h;
    $('habit-date').disabled = !!h;
    $('habit-priority').value = h?.priority || data.settings.defaultPriority;
    $('habit-dialog').showModal();
    $('habit-title').focus();
  }
  function renderLibrary() {
    const list = $('library-list');
    if (!data.habits.length) {
      list.innerHTML = '<p class="help-text">No study blocks yet.</p>';
      return;
    }
    const query = $('block-search').value.trim().toLowerCase();
    const ordered = data.habits.filter(h => `${h.title} ${h.category}`.toLowerCase().includes(query));
    if (!ordered.length) { list.innerHTML = '<p class="help-text">No matching blocks.</p>'; return; }
    list.innerHTML = ordered.map(h => {
      const included = scheduledFor(h, viewDate, data.plans);
      return `<article class="library-item" data-id="${escapeHTML(h.id)}">
        <div><strong>${escapeHTML(h.title)}</strong><p>${escapeHTML(h.category)} · ${h.targetMinutes} min</p></div>
        <div class="library-actions"><button class="button secondary focus-shortcut" type="button" data-action="add-plan" ${included ? 'disabled' : ''}>${included ? 'Added' : 'Add to day'}</button>
        <button class="icon-button" type="button" data-action="edit" aria-label="Edit ${escapeHTML(h.title)}">${icon('edit')}</button>
        <button class="icon-button" type="button" data-action="delete" aria-label="Delete ${escapeHTML(h.title)}">${icon('trash')}</button></div></article>`;
    }).join('');
  }
  function openLibrary() {
    $('block-search').value = '';
    renderLibrary();
    $('library-dialog').showModal();
  }
  function renderPlans() {
    const query = $('plan-search').value.trim().toLowerCase(), list = $('plans-list');
    const dates = Object.keys(data.plans).sort().reverse().filter(date => {
      const plan = data.plans[date];
      const titles = data.habits.filter(h => plan.blockIds.includes(h.id)).map(h => h.title).join(' ');
      return `${date} ${plan.note} ${titles}`.toLowerCase().includes(query);
    });
    list.innerHTML = dates.length ? dates.map(date => {
      const plan = data.plans[date], done = data.habits.filter(h => plan.blockIds.includes(h.id) && h.completedDates.includes(date)).length;
      return `<button class="plan-list-item" type="button" data-plan-date="${date}"><strong>${date}</strong>
        <span>${done} / ${plan.blockIds.length} complete</span>${plan.note ? `<small>${escapeHTML(plan.note)}</small>` : ''}</button>`;
    }).join('') : '<p class="help-text">No matching plans yet.</p>';
  }
  function openPlans() {
    $('plan-search').value = ''; renderPlans(); $('plans-dialog').showModal();
  }
  function confirmAction(title, text, label, callback) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    $('confirm-action').textContent = label;
    confirmCallback = callback;
    $('confirm-dialog').showModal();
  }
  function deleteHabit(id) {
    const h = data.habits.find(item => item.id === id);
    if (!h) return;
    confirmAction('Delete study block?', `“${h.title}” and its study history will be removed.`, 'Delete block', () => {
      data.habits = data.habits.filter(item => item.id !== id);
      Object.values(data.plans).forEach(plan => { plan.blockIds = plan.blockIds.filter(item => item !== id); });
      if (timer.habitId === id) { timer.habitId = null; resetTimer(); }
      save(); render(); toast('Study block deleted.');
    });
  }
  function removeFromPlan(id) {
    const plan = data.plans[viewDate], h = data.habits.find(item => item.id === id);
    if (!plan || !h) return;
    confirmAction('Remove from this day?', `Remove “${h.title}” and its completion for ${viewDate}? The block stays in All blocks.`, 'Remove from day', () => {
      plan.blockIds = plan.blockIds.filter(item => item !== id);
      h.completedDates = h.completedDates.filter(d => d !== viewDate); recalculate(h);
      save(); render(); toast('Block removed from this day.');
    });
  }
  function addToPlan(id) {
    const h = data.habits.find(item => item.id === id);
    if (!h) return;
    const plan = ensurePlan(viewDate);
    if (!plan.blockIds.includes(id)) plan.blockIds.push(id);
    save(); render(); toast('Block added to selected day.');
  }
  function updateFocusOptions(preferred) {
    const select = $('focus-habit');
    select.replaceChildren();
    const planned = blocksForDate(data.habits, localDate(), data.plans);
    for (const h of planned) {
      const option = document.createElement('option'); option.value = h.id; option.textContent = h.title; select.append(option);
    }
    const desired = preferred || timer.habitId;
    if (planned.some(h => h.id === desired)) select.value = desired;
    timer.habitId = select.value || null;
    select.disabled = !planned.length || timer.end !== null;
    $('timer-start').disabled = !timer.habitId;
  }
  function openFocus(id = null) {
    if (id && timer.habitId !== id) resetTimer();
    updateFocusOptions(id);
    updateTimer();
    $('focus-dialog').showModal();
  }
  function updateTimer() {
    if (timer.end !== null) {
      timer.remaining = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
      if (!timer.remaining) {
        timer.end = null;
        toast('Focus session finished.');
        if (data.settings.timerSound) void playTimerChime();
      }
    }
    $('timer-face').textContent = `${pad(Math.floor(timer.remaining / 60))}:${pad(timer.remaining % 60)}`;
    $('timer-start').textContent = timer.end ? 'Pause timer' : timer.remaining === 0 ? 'Start again' : timer.remaining < timer.minutes * 60 ? 'Resume timer' : 'Start timer';
    const hasPlanned = blocksForDate(data.habits, localDate(), data.plans).length > 0;
    $('focus-habit').disabled = timer.end !== null || !hasPlanned;
    $('timer-start').disabled = !timer.habitId;
    $('timer-status').textContent = !hasPlanned ? 'Plan a block for today before starting a session.' :
      timer.remaining === 0 ? 'Session complete. Mark your block complete in the checklist when ready.' :
      timer.end ? 'Focus session in progress. You can close this window.' : 'Choose a block and start a focused session.';
  }
  function resetTimer() {
    timer.end = null; timer.remaining = timer.minutes * 60;
    updateTimer();
  }
  function openSettings() {
    $('timer-sound-enabled').checked = data.settings.timerSound;
    $('timer-sound-help').textContent = 'The chime plays while StudySprint is open and audio is allowed.';
    $('weekly-goal').value = String(data.settings.weeklyGoal);
    $('backup-status').hidden = true;
    $('reminder-enabled').checked = data.settings.reminderEnabled;
    $('reminder-time').value = data.settings.reminderTime;
    $('reminder-help').textContent = 'Reminders work while StudySprint is open. Browser permission is required.';
    if (!('Notification' in window)) {
      $('reminder-enabled').disabled = true;
      $('reminder-help').textContent = 'This browser does not support notifications. Use a device alarm for a daily reminder.';
    } else if (Notification.permission === 'denied') {
      $('reminder-enabled').disabled = true;
      $('reminder-help').textContent = 'Notifications are blocked. Change browser site permissions to enable reminders.';
    } else $('reminder-enabled').disabled = false;
    $('settings-dialog').showModal();
  }
  function fillCustomize(settings) {
    $('custom-theme').value = settings.theme;
    $('custom-accent').value = settings.accent;
    document.querySelector(`input[name="background"][value="${settings.background}"]`).checked = true;
    $('custom-category').value = settings.defaultCategory;
    $('custom-minutes').value = settings.defaultMinutes;
    $('custom-priority').value = settings.defaultPriority;
    $('custom-timer').value = settings.timerMinutes;
    $('custom-weekly').value = settings.weeklyGoal;
    $('custom-sound').checked = settings.timerSound;
    $('custom-tips').checked = !settings.hiddenWidgets.includes('tips');
    $('custom-activity').checked = !settings.hiddenWidgets.includes('activity');
    $('custom-order').value = settings.widgets[0] || 'tips';
  }
  function openCustomize() {
    $('settings-dialog').close(); fillCustomize(data.settings); $('customize-dialog').showModal();
  }
  function updateTimerPreset() {
    document.querySelectorAll('[data-minutes]').forEach(b => b.classList.toggle('selected', Number(b.dataset.minutes) === timer.minutes));
  }
  async function saveReminder() {
    const enabled = $('reminder-enabled').checked, time = $('reminder-time').value;
    if (!time) { $('reminder-help').textContent = 'Choose a valid reminder time.'; return; }
    if (enabled) {
      if (!('Notification' in window)) return;
      let permission;
      try { permission = await Notification.requestPermission(); } catch { permission = 'denied'; }
      if (permission !== 'granted') {
        $('reminder-help').textContent = 'Notification permission was not granted. You can use a device alarm instead.';
        $('reminder-enabled').checked = false;
        data.settings.reminderEnabled = false; save(); return;
      }
    }
    data.settings.reminderEnabled = enabled; data.settings.reminderTime = time;
    save(); $('reminder-help').textContent = enabled ? 'Reminder saved. Keep StudySprint open to receive it.' : 'Reminder turned off.';
    toast('Reminder settings saved.');
  }
  async function checkReminder() {
    const settings = data.settings, now = new Date(), today = localDate(now);
    if (!settings.reminderEnabled || !('Notification' in window) || Notification.permission !== 'granted' ||
        settings.lastReminderDate === today || `${pad(now.getHours())}:${pad(now.getMinutes())}` !== settings.reminderTime) return;
    settings.lastReminderDate = today; save();
    const options = { body: 'Your daily study plan is ready.', icon: './icon-192.png', tag: 'studysprint-daily' };
    try {
      if (swRegistration?.showNotification) await swRegistration.showNotification('StudySprint reminder', options);
      else new Notification('StudySprint reminder', options);
    } catch { toast('Daily study reminder.'); }
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `studysprint-${localDate()}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importData(file) {
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Backup must be smaller than 5 MB.');
      const imported = normalizeData(JSON.parse(await file.text()));
      removeLegacySamples(imported);
      $('settings-dialog').close();
      confirmAction('Restore backup?', 'This replaces the study blocks and settings on this device.', 'Restore backup', () => {
        data = imported; ambient?.stop(); resetTimer(); timer.habitId = null; save(); render(); toast('Backup restored.');
      });
    } catch (error) {
      $('backup-status').textContent = error instanceof SyntaxError ? 'That file is not valid JSON.' : error.message;
      $('backup-status').hidden = false;
    } finally { $('import-file').value = ''; }
  }
  function resetWorkspace() {
    $('settings-dialog').close();
    confirmAction('Clear all study data?', 'All study blocks and their completion history will be removed from this browser. Download a backup first if you want to keep them.', 'Clear all data', () => {
      data.habits = []; data.plans = {}; data.dismissedPlanDates = []; timer.habitId = null; resetTimer();
      save(); render(); toast('Study workspace cleared.');
    });
  }
  function init() {
    load();
    if (window.StudyAmbient) ambient = new window.StudyAmbient(renderMusic);
    render(); renderMusic();
    timer.minutes = data.settings.timerMinutes; resetTimer(); updateTimerPreset();
    if (samplesRemoved) toast('Old sample history removed. Your own study records were kept.');
    document.addEventListener('click', event => {
      const open = event.target.closest('[data-open]');
      if (open) {
        closeMenus();
        if (open.dataset.open === 'habit') showHabit();
        if (open.dataset.open === 'focus') openFocus();
        if (open.dataset.open === 'settings') openSettings();
        if (open.dataset.open === 'library') openLibrary();
        if (open.dataset.open === 'plans') openPlans();
        if (open.dataset.open === 'music') openMusic();
        if (open.dataset.open === 'profile') openProfile();
        if (open.dataset.open === 'saved-tips') { renderSavedTips(); $('saved-tips-dialog').showModal(); }
        return;
      }
      const planAction = event.target.closest('[data-plan-action]');
      if (planAction) {
        const mode = planAction.dataset.planAction;
        if (mode === 'dismiss') {
          data.dismissedPlanDates.push(viewDate); save(); renderPlanControls();
        } else createPlan(mode);
        return;
      }
      const planDate = event.target.closest('[data-plan-date]');
      if (planDate) {
        $('plans-dialog').close(); selectPlanDate(planDate.dataset.planDate);
        $('checklist').scrollIntoView({ behavior: 'smooth' }); return;
      }
      const avatar = event.target.closest('[data-avatar]');
      if (avatar && profileDraft) {
        photoRequest++; $('save-profile').disabled = false;
        profileDraft.avatar = avatar.dataset.avatar; renderProfileDraft(); return;
      }
      const removeTip = event.target.closest('[data-remove-tip]');
      if (removeTip) {
        data.savedTips = data.savedTips.filter(id => id !== removeTip.dataset.removeTip);
        save(); renderTip(); renderSavedTips(); return;
      }
      const template = event.target.closest('[data-template]');
      if (template) { showHabit(null, template.dataset.template); return; }
      if (event.target.closest('[data-close]')) { event.target.closest('dialog').close(); return; }
      const nav = event.target.closest('[data-nav]');
      if (nav) {
        document.querySelectorAll('[data-nav]').forEach(a => { a.classList.toggle('active', a === nav); a.removeAttribute('aria-current'); });
        nav.setAttribute('aria-current', 'page');
        document.querySelector('.breadcrumb strong').textContent = nav.textContent.trim();
      }
      const action = event.target.closest('[data-action]');
      if (!action) { closeMenus(); return; }
      const id = action.closest('[data-id]')?.dataset.id;
      if (action.dataset.action === 'menu') {
        const wasOpen = menuId === id; closeMenus();
        if (!wasOpen) { action.nextElementSibling.hidden = false; action.setAttribute('aria-expanded', 'true'); menuId = id; }
        return;
      }
      closeMenus();
      if (action.dataset.action === 'toggle') toggleHabit(id);
      if (action.dataset.action === 'edit') showHabit(id);
      if (action.dataset.action === 'delete') deleteHabit(id);
      if (action.dataset.action === 'remove-plan') removeFromPlan(id);
      if (action.dataset.action === 'add-plan') addToPlan(id);
      if (action.dataset.action === 'focus') openFocus(id);
    });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenus(); });
    document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
      }
    }));
    $('habit-form').addEventListener('submit', event => {
      event.preventDefault();
      const title = $('habit-title').value.trim(), category = $('habit-category').value, targetMinutes = Number($('habit-minutes').value);
      const existing = data.habits.find(h => h.id === editingId);
      const startDate = existing?.startDate || $('habit-date').value, priority = $('habit-priority').value;
      if (!title || !CATEGORIES.includes(category) || !Number.isInteger(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440 ||
          !parseLocal(startDate) || !PRIORITIES.includes(priority)) {
        $('habit-form-status').textContent = 'Enter a title, valid duration, and valid start date.';
        $('habit-form-status').hidden = false; return;
      }
      if (existing) Object.assign(existing, { title, category, targetMinutes, priority });
      else {
        if (data.habits.length >= 500) {
          $('habit-form-status').textContent = 'Study block limit reached.';
          $('habit-form-status').hidden = false; return;
        }
        const habit = recalculate({ id: makeId(), title, category, targetMinutes, startDate, schedule: 'once', priority, completedDates: [], sampleDates: [] });
        data.habits.push(habit); ensurePlan(startDate).blockIds.push(habit.id); viewDate = startDate;
      }
      save(); render(); $('habit-dialog').close(); toast(existing ? 'Study block updated.' : 'Study block added.');
    });
    $('confirm-action').addEventListener('click', () => {
      const callback = confirmCallback; confirmCallback = null; $('confirm-dialog').close(); callback?.();
    });
    $('theme-toggle').addEventListener('click', () => {
      data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save();
    });
    $('music-play').addEventListener('click', () => {
      if (ambient?.playing) ambient.pause();
      else void playMusic();
    });
    $('music-stop').addEventListener('click', () => { ambient?.stop(); renderMusic(); });
    $('dock-stop').addEventListener('click', () => { ambient?.stop(); renderMusic(); });
    $('music-close').addEventListener('click', () => $('music-dialog').close());
    $('music-keep').addEventListener('click', () => {
      keepMusicOnClose = true; $('music-dialog').close();
    });
    $('music-dialog').addEventListener('close', () => {
      if (!keepMusicOnClose) ambient?.stop();
      keepMusicOnClose = false;
    });
    $('music-track').addEventListener('change', () => {
      const wasPlaying = !!ambient?.playing;
      ambient?.stop();
      data.settings.musicTrack = $('music-track').value; save();
      if (wasPlaying) void playMusic();
      else renderMusic();
    });
    $('music-volume').addEventListener('input', () => {
      data.settings.musicVolume = Number($('music-volume').value);
      $('music-volume-label').textContent = `${data.settings.musicVolume}%`;
      ambient?.setVolume(data.settings.musicVolume); save();
    });
    $('previous-day').addEventListener('click', () => selectPlanDate(shiftDate(viewDate, -1)));
    $('next-day').addEventListener('click', () => selectPlanDate(shiftDate(viewDate, 1)));
    $('back-today').addEventListener('click', () => selectPlanDate(localDate()));
    $('view-date').addEventListener('change', () => {
      if (parseLocal($('view-date').value)) selectPlanDate($('view-date').value);
      else $('view-date').value = viewDate;
    });
    $('note-text').addEventListener('input', () => {
      if (data.plans[viewDate]) { data.plans[viewDate].note = $('note-text').value.slice(0, 500); save(); }
    });
    $('block-search').addEventListener('input', renderLibrary);
    $('plan-search').addEventListener('input', renderPlans);
    $('open-customize').addEventListener('click', openCustomize);
    $('reset-custom').addEventListener('click', () => fillCustomize(emptyData().settings));
    $('customize-form').addEventListener('submit', event => {
      event.preventDefault();
      const s = data.settings, first = $('custom-order').value;
      Object.assign(s, {
        theme: $('custom-theme').value, accent: $('custom-accent').value,
        background: document.querySelector('input[name="background"]:checked').value,
        defaultCategory: $('custom-category').value, defaultMinutes: Number($('custom-minutes').value),
        defaultPriority: $('custom-priority').value, timerMinutes: Number($('custom-timer').value),
        weeklyGoal: Number($('custom-weekly').value), timerSound: $('custom-sound').checked,
        widgets: [first, ...WIDGETS.filter(w => w !== first)],
        hiddenWidgets: [...(!$('custom-tips').checked ? ['tips'] : []), ...(!$('custom-activity').checked ? ['activity'] : [])]
      });
      if (!timer.end && timer.remaining === timer.minutes * 60) {
        timer.minutes = s.timerMinutes; resetTimer(); updateTimerPreset();
      }
      save(); render(); $('customize-dialog').close(); toast('Your app defaults were saved.');
    });
    $('profile-name').addEventListener('input', () => {
      if (!profileDraft) return;
      profileDraft.name = $('profile-name').value.trim();
      renderAvatar($('profile-preview-avatar'), profileDraft);
    });
    $('choose-photo').addEventListener('click', () => $('avatar-file').click());
    $('avatar-file').addEventListener('change', () => {
      const file = $('avatar-file').files[0]; $('avatar-file').value = '';
      void loadAvatarPhoto(file);
    });
    $('remove-photo').addEventListener('click', () => {
      if (!profileDraft) return;
      photoRequest++; $('save-profile').disabled = false;
      profileDraft.photo = null;
      if (profileDraft.avatar === 'photo') profileDraft.avatar = 'initials';
      renderProfileDraft(); $('profile-help').textContent = 'Photo removed from the preview.';
    });
    $('profile-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!profileDraft) return;
      data.profile = normalizeProfile({ ...profileDraft, name: $('profile-name').value });
      save(); renderProfile(); $('profile-dialog').close(); toast('Profile saved.');
    });
    $('profile-dialog').addEventListener('close', () => { photoRequest++; profileDraft = null; });
    $('next-tip').addEventListener('click', () => { tipIndex = (tipIndex + 1) % TIPS.length; renderTip(); });
    $('save-tip').addEventListener('click', () => {
      const id = TIPS[tipIndex].id;
      const saved = data.savedTips.includes(id);
      data.savedTips = saved ? data.savedTips.filter(t => t !== id) : [...data.savedTips, id];
      save(); renderTip(); toast(saved ? 'Tip removed from saved.' : 'Tip saved.');
    });
    $('focus-habit').addEventListener('change', () => { timer.habitId = $('focus-habit').value; });
    document.querySelectorAll('[data-minutes]').forEach(button => button.addEventListener('click', () => {
      timer.minutes = Number(button.dataset.minutes); resetTimer();
      updateTimerPreset();
    }));
    $('timer-reset').addEventListener('click', resetTimer);
    $('timer-start').addEventListener('click', () => {
      if (timer.end) { updateTimer(); timer.end = null; }
      else if (timer.habitId) {
        if (data.settings.timerSound) void prepareAudio();
        if (!timer.remaining) timer.remaining = timer.minutes * 60;
        timer.end = Date.now() + timer.remaining * 1000;
      }
      updateTimer();
    });
    $('timer-sound-enabled').addEventListener('change', () => {
      data.settings.timerSound = $('timer-sound-enabled').checked; save();
    });
    $('test-timer-sound').addEventListener('click', async () => {
      const played = await playTimerChime();
      $('timer-sound-help').textContent = played ? 'Test chime played.' : 'Audio is unavailable or blocked in this browser.';
    });
    $('save-reminder').addEventListener('click', saveReminder);
    $('export-data').addEventListener('click', exportData);
    $('import-data').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', () => importData($('import-file').files[0]));
    $('reset-workspace').addEventListener('click', resetWorkspace);
    $('save-goal').addEventListener('click', () => {
      data.settings.weeklyGoal = Number($('weekly-goal').value); save(); render(); toast('Weekly goal saved.');
    });
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault(); installPrompt = event; $('install-help').textContent = 'Install StudySprint on this device.';
    });
    window.addEventListener('appinstalled', () => { installPrompt = null; toast('StudySprint installed.'); });
    $('install-app').addEventListener('click', async () => {
      if (installPrompt) {
        try { await installPrompt.prompt(); await installPrompt.userChoice; } catch { /* Use browser instructions below. */ }
        installPrompt = null;
      } else $('install-help').textContent = 'Open your browser menu and choose Install app or Add to Home Screen. On iPhone, use Share → Add to Home Screen.';
    });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
        .then(reg => { swRegistration = reg; }).catch(() => { /* App remains usable online. */ });
    }
    function refreshClock() {
      const today = localDate();
      if (today !== lastDay) {
        lastDay = today; viewDate = today; tipIndex = dailyTipIndex(); timer.habitId = null; resetTimer(); render(); save();
        if ($('focus-dialog').open) updateFocusOptions();
      }
      updateTimer(); checkReminder();
    }
    setInterval(refreshClock, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshClock(); });
    refreshClock();
  }
  init();
})();
