const appearance = (() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const modes = ["light", "dark", "system"];
  const root = document.documentElement;
  function apply(mode, lite, persist = false) {
    root.dataset.mode = modes.includes(mode) ? mode : "system";
    root.dataset.theme = root.dataset.mode === "system" ? (system.matches ? "dark" : "light") : root.dataset.mode;
    root.classList.toggle("lite", !!lite);
    if (persist) {
      try {
        localStorage.setItem("kwatha.appearance", JSON.stringify({ mode, lite }));
      } catch { storageNotice(); }
    }
  }
  try {
    const cached = JSON.parse(localStorage.getItem("kwatha.appearance")) || {};
    apply(cached.mode, cached.lite);
  } catch { apply("system", false); }
  system.addEventListener("change", () => apply(root.dataset.mode, root.classList.contains("lite")));
  return { apply, modes };
})();
function storageNotice() {
  if (typeof notice === "function") notice("Storage unavailable. Check browser settings.");
}
const now = () => Date.now();
function day(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}
// A synchronous, account-scoped checkpoint survives reloads even while the
// encrypted profile write is pending. It contains no habit or journal text.
const focusStore = {
  get key() { return "kwatha.activeFocusSession." + account.uid; },
  read() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return this.fallback || null;
      const session = JSON.parse(raw);
      if (Number.isSafeInteger(session.endsAt) && Number.isSafeInteger(session.startedAt) &&
          Number.isFinite(session.totalSeconds) && session.totalSeconds > 0 &&
          [5, 25, 50].includes(session.minutes)) return session;
    } catch { storageNotice(); return this.fallback || null; }
    return null;
  },
  write(session) {
    session.remainingSeconds = session.isRunning
      ? Math.max(0, Math.ceil((session.endsAt - now()) / 1000)) : 0;
    this.fallback = session;
    try { localStorage.setItem(this.key, JSON.stringify(session)); }
    catch { storageNotice(); }
    return session;
  },
  start(timer) {
    const existing = this.read();
    if (existing?.isRunning) return existing;
    return this.write({
      isRunning: true, startedAt: now(), endsAt: timer.end, minutes: timer.minutes,
      totalSeconds: timer.total, linkedHabitId: timer.link < 0 ? null : timer.link,
      alarmCount: 0
    });
  },
  update(session, changes) {
    const current = this.read();
    if (!current?.isRunning || current.startedAt !== session.startedAt) return current;
    return this.write({ ...current, ...changes });
  }
};
const soundChoices = {
  tones: {
    "soft-chime": "Soft chime", "zen-bell": "Zen bell", "gentle-ripple": "Gentle ripple",
    "crystal-ding": "Crystal ding", "soft-pop": "Soft pop", "success-harmony": "Success harmony",
    "deep-gong": "Deep gong", "gentle-breeze": "Gentle breeze", "kwatha-signature": "Kwatha signature"
  },
  focus: {
    none: "None", rain: "Gentle rain", ocean: "Ocean waves", fireplace: "Crackling fireplace",
    forest: "Forest ambience", birds: "Morning birds", "coffee-shop": "Coffee shop",
    "brown-noise": "Brown noise", "white-noise": "White noise", piano: "Soft piano",
    "singing-bowls": "Meditation singing bowls"
  },
  quit: {
    "breathing-tones": "Guided breathing", heartbeat: "Slow heartbeat",
    "wind-chimes": "Wind chimes", "meditation-hum": "Meditation hum", "voice-prompts": "Voice prompts"
  }
};
function soundSettings(saved = {}) {
  const settings = {
    enabled: true, silentMode: false, volume: 0.7, vibration: true,
    signatureMotifEnabled: true, timerCompleteTone: "zen-bell",
    focusAmbience: "none", quitSound: "breathing-tones", voicePrompts: false,
    keepPlayingAcrossPages: false,
    eventTones: {
      habitCompleted: "soft-chime", timerComplete: "zen-bell", dailyReminder: "gentle-ripple",
      streakMilestone: "crystal-ding", buttonConfirmation: "soft-pop", allHabitsCompleted: "success-harmony",
      quitMilestone: "deep-gong", urgeReset: "gentle-breeze", signature: "kwatha-signature"
    }
  };
  if (!saved || typeof saved !== "object") return settings;
  for (const k of Object.keys(settings)) {
    if (typeof settings[k] === "boolean" && typeof saved[k] === "boolean") settings[k] = saved[k];
  }
  if (Number.isFinite(saved.volume)) settings.volume = Math.max(0, Math.min(1, saved.volume));
  for (const [key, list] of Object.entries({ timerCompleteTone: "tones", focusAmbience: "focus", quitSound: "quit" })) {
    if (Object.hasOwn(soundChoices[list], saved[key])) settings[key] = saved[key];
  }
  for (const k of Object.keys(settings.eventTones)) {
    const tone = saved.eventTones?.[k];
    if (Object.hasOwn(soundChoices.tones, tone)) settings.eventTones[k] = tone;
  }
  settings.eventTones.timerComplete = settings.timerCompleteTone;
  return settings;
}
function emptyState() {
  return {
    version: 2, origin: day(), habits: [], events: [], journal: {},
    themeMode: "system", liteMode: false, achievements: {}, restDays: [], freezeTokens: 2, yearGoals: {},
    reminders: true, strict: false, soundSettings: soundSettings(),
    timer: { minutes: 25, left: 1500, total: 1500, link: -1 },
    sessions: {},
  };
}

// Old records assigned the signup date to index 3 and included demo activity.
// Keep those indices so user-written journal entries and check-ins stay aligned.
function validYearGoals(plans) {
  return plans && typeof plans === "object" && !Array.isArray(plans) &&
    Object.entries(plans).every(([year, goals]) => /^\d{4}$/.test(year) && Array.isArray(goals) &&
      goals.every(goal => typeof goal?.text === "string" && goal.text.trim() &&
        goal.text.length <= 240 && typeof goal.done === "boolean"));
}
function migrate(data) {
  if (!validYearGoals(data.yearGoals)) data.yearGoals = {};
  if (!appearance.modes.includes(data.themeMode)) data.themeMode = "system";
  data.liteMode = data.liteMode === true;
  data.achievements ??= {};
  data.restDays ??= [];
  data.freezeTokens ??= 2;
  data.soundSettings = soundSettings(data.soundSettings);
  data.sessions ??= {};
  // Keep recent check-ins for streaks and insights, trim only expired UI history.
  const cutoff = now() - 400 * 86400000;
  data.events = Array.isArray(data.events) ? data.events.filter(e => Number.isFinite(e.at) && e.at >= cutoff) : [];
  const saved = data.timer;
  if (!saved || ![5, 25, 50].includes(saved.minutes) ||
      !Number.isFinite(saved.total) || saved.total < saved.minutes * 60 ||
      !Number.isFinite(saved.left) || saved.left <= 0 || saved.left > saved.total ||
      (saved.end != null && (!Number.isSafeInteger(saved.end) || saved.end < 0 ||
        saved.end > now() + saved.total * 1000))) {
    const minutes = [5, 25, 50].includes(saved?.minutes) ? saved.minutes : 25;
    data.timer = { minutes, left: minutes * 60, total: minutes * 60, link: saved?.link ?? -1 };
  }
  if (data.version >= 2) return data;
  data.origin -= 3;
  data.version = 2;
  const defaults = [
    ["Drink 2L water", "1111"], ["Morning walk", "1111"],
    ["Read 10 pages", "1101"], ["Stretch 5 min", "1110"],
    ["Journal", "0111"], ["Smoke-Free", "1111"]
  ];
  const indexes = new Map();
  const timer = data.timer;
  const habits = [];
  data.habits.forEach((h, i) => {
    if (h.name === defaults[i]?.[0] && h.created === 0) {
      const baseline = defaults[i][1];
      const changed = baseline.split("").some((bit, n) => h.checks[n] !== Number(bit));
      const used = data.events.some(e => e.i === i) || h.reset || h.triggers.length ||
        (timer.link === i && (i !== 2 || timer.end || timer.left !== timer.total));
      const checkedOnSignup = data.events.some(e => e.i === i && e.type === "success" &&
        day(new Date(e.at)) === data.origin + 3);
      h.checks = h.checks.map((v, n) => baseline[n] === "1" && !(n === 3 && checkedOnSignup) ? 0 : v);
      if (!changed && !used && !h.checks.some(Boolean)) return;
      const first = h.checks.findIndex(Boolean);
      h.created = first < 0 ? 3 : Math.min(3, first);
      // Reverse the old starter timer's artificial head start.
      if (!h.reset) h.start += 285852000;
    }
    indexes.set(i, habits.length);
    habits.push(h);
  });
  data.habits = habits;
  for (const event of data.events) event.i = indexes.get(event.i);
  timer.link = indexes.get(timer.link) ?? -1;
  if (data.sessions[3] > 1) data.sessions[3]--;
  else delete data.sessions[3];
  const entry = data.journal[3];
  if (entry) {
    if (entry.wins === "Walked before lunch. Said no to the second coffee.") delete entry.wins;
    if (entry.priority === "Finish the Q1 brief before 10am") delete entry.priority;
    if (entry.energy === 72) delete entry.energy;
    if (!Object.keys(entry).length) delete data.journal[3];
  }
  return data;
}

let state;
const today = () => day() - state.origin;
function dateAt(n) {
  const date = new Date((state.origin + n) * 86400000);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12);
}
const weekday = n => (dateAt(n).getDay() + 6) % 7;
const week = () => today() - weekday(today());
const range = n => Array.from({ length: n }, (_, i) => i);
const sum = a => a.reduce((s, v) => s + v, 0);
const pct = v => Math.max(0, Math.min(100, Math.round(v)));
const mean = values => values.length ? pct(sum(values) / values.length) : 0;
const eligible = n => state.habits.filter(h => h.created <= n);
const count = n => eligible(n).filter(h => h.checks[n]).length;
function rateAt(n) {
  const size = eligible(n).length;
  return size && n <= today() ? 100 * count(n) / size : 0;
}
function stats() {
  const d = today(), monday = week();
  let best = 0, streak = 0;
  for (let i = 0; i <= d; i++) {
    if (count(i)) streak++;
    else if (i < d && !state.restDays.includes(i) && (state.strict || !count(i - 1))) streak = 0;
    best = Math.max(best, streak);
  }
  const history = range(84).map(i => monday - 77 + i)
    .filter(n => n <= d && eligible(n).length && (!state.restDays.includes(n) || count(n)));
  const current = history.filter(n => n >= monday);
  const prior = history.filter(n => n >= monday - 7 && n < monday);
  return {
    done: count(d), size: eligible(d).length, best, streak,
    rates: range(7).map(i => pct(rateAt(monday + i))),
    weekly: mean(current.map(rateAt)),
    previous: prior.length ? mean(prior.map(rateAt)) : null,
    total: sum(history.map(count)),
    byDay: range(7).map(i => mean(history.filter(n => weekday(n) === i).map(rateAt))),
    avg: mean(history.map(rateAt)),
    sessions: sum(range(d - monday + 1).map(i => state.sessions[monday + i] || 0)),
  };
}
