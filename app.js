(() => {
  'use strict';

  const STORAGE_KEY = 'studysprint_data_v1';
  const CATEGORIES = ['Math', 'Science', 'Revision', 'Mock Test', 'Language', 'Other'];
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
  function starterData(today = localDate()) {
    const definitions = [
      ['calculus', 'Calculus practice', 'Math', 45],
      ['biology', 'Biology revision', 'Science', 25],
      ['papers', 'Timed past papers', 'Mock Test', 60]
    ];
    const habits = definitions.map(([id, title, category, targetMinutes], index) => {
      const completedDates = [];
      for (let ago = 89; ago >= 0; ago--) {
        const recent = index === 0 ? ago <= 3 : index === 1 ? ago >= 1 && ago <= 3 : ago >= 1 && ago <= 2;
        const older = ago >= 5 && ((ago * 7 + index * 11 + Math.floor(ago / 7)) % (index === 2 ? 6 : 5) < (index === 2 ? 2 : 3));
        if (recent || older) completedDates.push(shiftDate(today, -ago));
      }
      return recalculate({ id, title, category, targetMinutes, completedDates, sampleDates: [...completedDates] }, today);
    });
    return { version: 1, habits, settings: { theme: 'dark', reminderEnabled: false, reminderTime: '19:00', lastReminderDate: null } };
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
      return recalculate({ id: h.id, title: h.title.trim(), category: h.category, targetMinutes: h.targetMinutes, completedDates, sampleDates }, today);
    });
    const s = raw.settings || {};
    return { version: 1, habits, settings: {
      theme: s.theme === 'light' ? 'light' : 'dark',
      reminderEnabled: s.reminderEnabled === true,
      reminderTime: typeof s.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.reminderTime) ? s.reminderTime : '19:00',
      lastReminderDate: parseLocal(s.lastReminderDate) ? s.lastReminderDate : null
    } };
  }

  // The pure calendar functions can also be exercised with Node.js.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { localDate, parseLocal, shiftDate, dayNumber, recalculate, toggleDate, starterData, normalizeData };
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
  const timer = { minutes: 25, remaining: 25 * 60, end: null, habitId: null };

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
        data = starterData();
        save();
      } else {
        try { data = normalizeData(JSON.parse(saved)); }
        catch {
          data = starterData();
          warnStorage('Saved data could not be read. Import a backup to restore it. Changes will replace the unreadable data.');
        }
      }
    } catch {
      data = starterData();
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
  function applyTheme() {
    document.documentElement.dataset.theme = data.settings.theme;
    const light = data.settings.theme === 'light';
    $('theme-toggle').innerHTML = icon(light ? 'moon' : 'sun');
    $('theme-toggle').setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
    document.querySelector('meta[name="theme-color"]').content = light ? '#f3f6f8' : '#111923';
  }
  function renderSummary() {
    const today = localDate();
    const completed = data.habits.filter(h => h.completedDates.includes(today)).length;
    const total = data.habits.length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    $('today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
    $('progress-text').textContent = total ? `${completed} of ${total} study blocks completed today.` : 'Add a study block to start your daily plan.';
    $('active-streak').textContent = data.habits.reduce((sum, h) => sum + h.currentStreak, 0);
    $('progress-percent').textContent = `${percent}%`;
    $('progress-ring').setAttribute('aria-valuenow', percent);
    $('ring-value').style.strokeDashoffset = String(370.708 * (1 - percent / 100));
  }
  function renderHabits() {
    menuId = null;
    const today = localDate();
    if (!data.habits.length) {
      $('habit-list').innerHTML = '<div class="empty-state">No study blocks yet. Use Add study block to create your first one.</div>';
      return;
    }
    $('habit-list').innerHTML = data.habits.map(h => {
      const done = h.completedDates.includes(today), id = escapeHTML(h.id);
      return `<article class="habit-card ${done ? 'is-complete' : ''}" data-id="${id}">
        <span class="category-icon ${categoryClass(h.category)}">${icon(categoryIcon[h.category])}</span>
        <div class="habit-info"><h3 class="habit-title">${escapeHTML(h.title)}</h3>
          <div class="habit-meta"><span class="tag ${categoryClass(h.category)}">${escapeHTML(h.category)}</span>
          <span class="duration">${icon('clock')} ${h.targetMinutes} min</span></div></div>
        <span class="habit-streak" title="Current streak" aria-label="${h.currentStreak} day streak">${icon('flame')} ${h.currentStreak}</span>
        <button class="complete-button" type="button" data-action="toggle" aria-pressed="${done}" aria-label="${done ? 'Undo completion of' : 'Complete'} ${escapeHTML(h.title)}">${icon('check')} ${done ? 'Completed' : 'Complete'}</button>
        <div class="card-menu"><button class="more-button" type="button" data-action="menu" aria-label="Options for ${escapeHTML(h.title)}" aria-expanded="false">${icon('more')}</button>
        <div class="menu-popover" hidden>
          <button type="button" data-action="focus">${icon('timer')} Focus timer</button>
          <button type="button" data-action="edit">${icon('edit')} Edit block</button>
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
          cell.addEventListener('click', () => toast(description));
          grid.append(cell);
        }
      }
    }
    $('study-days').innerHTML = `${counts.size} <small>/ 90</small>`;
    $('activity-summary').textContent = `${counts.size} study day${counts.size === 1 ? '' : 's'} in the last 90 days`;
  }
  function render() {
    data.habits.forEach(h => recalculate(h));
    applyTheme(); renderSummary(); renderHabits(); renderHeatmap();
    $('sample-group').hidden = !data.habits.some(h => h.sampleDates?.length);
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
    if (!h) return;
    const today = localDate(), wasDone = h.completedDates.includes(today);
    toggleDate(h, today);
    save(); render();
    if (!wasDone && (h.currentStreak === 7 || data.habits.every(item => item.completedDates.includes(today)))) {
      celebrate(); toast(h.currentStreak === 7 ? 'Seven-day streak reached!' : 'All study blocks completed today!');
    } else toast(wasDone ? 'Completion undone.' : 'Study block completed.');
  }
  function closeMenus() {
    document.querySelectorAll('.menu-popover:not([hidden])').forEach(menu => {
      menu.hidden = true; menu.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
    menuId = null;
  }
  function showHabit(id = null) {
    editingId = id;
    const h = data.habits.find(item => item.id === id);
    $('habit-dialog-title').textContent = h ? 'Edit study block' : 'Add study block';
    $('habit-title').value = h?.title || '';
    $('habit-category').value = h?.category || 'Math';
    $('habit-minutes').value = h?.targetMinutes || 25;
    $('habit-dialog').showModal();
    $('habit-title').focus();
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
      if (timer.habitId === id) resetTimer();
      save(); render(); toast('Study block deleted.');
    });
  }
  function updateFocusOptions(preferred) {
    const select = $('focus-habit');
    select.replaceChildren();
    for (const h of data.habits) {
      const option = document.createElement('option'); option.value = h.id; option.textContent = h.title; select.append(option);
    }
    const desired = preferred || timer.habitId;
    if (data.habits.some(h => h.id === desired)) select.value = desired;
    timer.habitId = select.value || null;
    select.disabled = !data.habits.length || timer.end !== null;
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
      }
    }
    $('timer-face').textContent = `${pad(Math.floor(timer.remaining / 60))}:${pad(timer.remaining % 60)}`;
    $('timer-start').textContent = timer.end ? 'Pause timer' : timer.remaining === 0 ? 'Start again' : timer.remaining < timer.minutes * 60 ? 'Resume timer' : 'Start timer';
    $('focus-habit').disabled = timer.end !== null || !data.habits.length;
    $('timer-start').disabled = !timer.habitId;
    $('timer-status').textContent = !data.habits.length ? 'Add a study block before starting a session.' :
      timer.remaining === 0 ? 'Session complete. Mark your block complete in the checklist when ready.' :
      timer.end ? 'Focus session in progress. You can close this window.' : 'Choose a block and start a focused session.';
  }
  function resetTimer() {
    timer.end = null; timer.remaining = timer.minutes * 60;
    updateTimer();
  }
  function openSettings() {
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
      $('settings-dialog').close();
      confirmAction('Restore backup?', 'This replaces the study blocks and settings on this device.', 'Restore backup', () => {
        data = imported; resetTimer(); timer.habitId = null; save(); render(); toast('Backup restored.');
      });
    } catch (error) {
      $('backup-status').textContent = error instanceof SyntaxError ? 'That file is not valid JSON.' : error.message;
      $('backup-status').hidden = false;
    } finally { $('import-file').value = ''; }
  }
  function clearSamples() {
    $('settings-dialog').close();
    confirmAction('Clear sample history?', 'Only the illustrative starter dates will be removed. Your study blocks and new completions stay.', 'Clear history', () => {
      data.habits.forEach(h => {
        const samples = new Set(h.sampleDates || []);
        h.completedDates = h.completedDates.filter(d => !samples.has(d)); h.sampleDates = []; recalculate(h);
      });
      save(); render(); toast('Sample history cleared.');
    });
  }
  function init() {
    load(); render();
    document.addEventListener('click', event => {
      const open = event.target.closest('[data-open]');
      if (open) {
        closeMenus();
        if (open.dataset.open === 'habit') showHabit();
        if (open.dataset.open === 'focus') openFocus();
        if (open.dataset.open === 'settings') openSettings();
        return;
      }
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
      if (!title || !CATEGORIES.includes(category) || !Number.isInteger(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) {
        toast('Enter a title and a valid duration.'); return;
      }
      const existing = data.habits.find(h => h.id === editingId);
      if (existing) Object.assign(existing, { title, category, targetMinutes });
      else {
        if (data.habits.length >= 500) { toast('Study block limit reached.'); return; }
        data.habits.push(recalculate({ id: makeId(), title, category, targetMinutes, completedDates: [], sampleDates: [] }));
      }
      save(); render(); $('habit-dialog').close(); toast(existing ? 'Study block updated.' : 'Study block added.');
    });
    $('confirm-action').addEventListener('click', () => {
      const callback = confirmCallback; confirmCallback = null; $('confirm-dialog').close(); callback?.();
    });
    $('theme-toggle').addEventListener('click', () => {
      data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save();
    });
    $('focus-habit').addEventListener('change', () => { timer.habitId = $('focus-habit').value; });
    document.querySelectorAll('[data-minutes]').forEach(button => button.addEventListener('click', () => {
      timer.minutes = Number(button.dataset.minutes); resetTimer();
      document.querySelectorAll('[data-minutes]').forEach(b => b.classList.toggle('selected', b === button));
    }));
    $('timer-reset').addEventListener('click', resetTimer);
    $('timer-start').addEventListener('click', () => {
      if (timer.end) { updateTimer(); timer.end = null; }
      else if (timer.habitId) { if (!timer.remaining) timer.remaining = timer.minutes * 60; timer.end = Date.now() + timer.remaining * 1000; }
      updateTimer();
    });
    $('save-reminder').addEventListener('click', saveReminder);
    $('export-data').addEventListener('click', exportData);
    $('import-data').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', () => importData($('import-file').files[0]));
    $('clear-samples').addEventListener('click', clearSamples);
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
      if (today !== lastDay) { lastDay = today; render(); save(); }
      updateTimer(); checkReminder();
    }
    setInterval(refreshClock, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshClock(); });
    refreshClock();
  }
  init();
})();
