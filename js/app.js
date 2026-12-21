const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  days = "MTWTFSS",
  safe = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let page = document.body.dataset.page,
  filter = "All",
  offset = 0,
  active = -1,
  toast,
  renderDay;
const paths = {
  Home: "M3 10L12 2L21 10V21H15V14H9V21H3Z",
  Habits: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  Focus: "M9 2H15M12 9V14L15 16M21 14A9 9 0 1 1 3 14A9 9 0 1 1 21 14",
  Insights: "M2 21H22M5 18V10M11 18V3M17 18V13",
  water: "M12 2Q-2 20 12 21Q26 20 12 2Z",
  book: "M12 6Q7 3 3 5V20Q7 18 12 21Q17 18 21 20V5Q17 3 12 6V21",
  walk: "M15 4A2 2 0 1 1 11 4A2 2 0 1 1 15 4M4 13L8 8L12 9L16 13H20M12 9L10 14L15 17L16 22M10 14L6 21",
  leaf: "M4 20Q3 5 20 4Q20 21 4 20L14 10",
  pen: "M4 20L5 15L17 3L21 7L9 19Z",
  shield: "M4 5L12 2L20 5V12Q20 18 12 22Q4 18 4 12Z",
};
const icon = (k) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const logo = () => '<picture class="kwatha-logo"><source srcset="assets/kwatha-logo-dark.svg" media="(prefers-color-scheme: dark)"><img src="assets/kwatha-logo-light.svg" alt="Kwatha"></picture>';
const btn = (action, label, cls = "", extra = "") =>
  `<button data-do="${action}" class="${cls}" ${extra}>${label}</button>`;
const ring = (p, html, cls = "") =>
  `<div class="ring ${cls}" style="--p:${p}%"><svg data-chart viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" pathLength="100" stroke-dasharray="${p} 100"/></svg>${html}</div>`;
const bars = (a) =>
  `<div class="bars">${a.map((v, i) => `<div title="${v}%"><i style="--v:${v}%"></i>${days[i]}</div>`).join("")}</div>`;
const row = (a, b) => `<div class="row">${a}${b}</div>`,
  label = (s) => `<small>${s}</small>`;
let pendingHeader;
function header(sub, title) {
  const logoPath = document.documentElement.dataset.theme === "dark" ? "./assets/white-logo.png" : "./assets/black-logo.png";
  pendingHeader =
    row(
      page === "index"
        ? `<div class="home-brand"><img class="kwatha-logo" src="${logoPath}" alt="Kwatha"><div>${label(sub)}<h1>${title}</h1></div></div>`
        : `<div class="page-brand"><img class="kwatha-logo" src="${logoPath}" alt="Kwatha"><div>${label(sub)}<h1>${title}</h1></div></div>`,
      page === "journal"
        ? `<a class="avatar" href="index.html" aria-label="Home">${icon("Home")}</a>`
        : `<a class="avatar" href="journal.html" aria-label="Profile, journal and settings">${safe(account.initials)}</a>`,
    );
}
function dock() {
  $("nav").innerHTML = ["index", "habits", "", "focus", "analytics"].map((p, i) => {
    const name = ["Home", "Habits", "", "Focus", "Insights"][i];
    return p ? `<a href="${p}.html"${page === p ? ' aria-current="page"' : ""}>${icon(name)}${name}</a>`
      : btn("add", "+", "plus black", 'aria-label="Add habit"');
  }).join("");
}
function drawDock() {
  $("nav").innerHTML = ["index", "habits", "", "focus", "analytics"]
    .map((p, i) => {
      const n = ["Home", "Habits", "", "Focus", "Insights"][i];
      return p
        ? `<a href="${p}.html"${page === p ? ' aria-current="page"' : ""}>${icon(n)}${n}</a>`
        : btn("add", "+", "plus black", 'aria-label="Add habit"');
    })
    .join("");
}
function quits() {
  return state.habits
    .map((h, i) =>
      h.quit
        ? btn(
            "quit " + i,
            icon("shield") + safe(h.name) + " · Beat an Urge",
            "wide",
          )
        : "",
    )
    .join("");
}
function readingCard() {
  if (typeof dailyReading === "undefined" || !globalThis.KwathaQuotes?.getDailyQuote) return "";
  return dailyReading.card();
}
function plannerCard() {
  return typeof yearPlanner === "undefined" ? "" : yearPlanner.card();
}
function home(s) {
  let date = dateAt(today()),
    diff = s.previous === null ? null : s.weekly - s.previous;
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Time to wind down" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  header(
    greeting,
    safe(account.name.trim().split(/\s+/)[0] || account.name),
  );
  return `<section class="hero">${label("Daily momentum")}<div class="big">${s.streak}<span> day streak</span></div><div class="chips"><b>Best · ${s.best} days</b><b>${s.done} of ${s.size} done today</b></div><div class="week">${[...days].map((x, i) => `<b class="${s.rates[i] ? "hit" : ""} ${i === weekday(today()) ? "today" : ""}">${x}</b>`).join("")}</div></section>
<div class="daily-actions">${achievements.pill()}${profileTools.rest()}</div>
${s.size ? "" : emptyHabits()}
<button type="button" class="card wide announcement-button" data-do="notifications">Notifications <span aria-hidden="true">›</span></button>
${readingCard()}
${plannerCard()}
${state.achievements.anchor || state.achievements.rhythm ? btn("certificate " + (state.achievements.anchor ? "anchor" : "rhythm"), "View streak milestone", "wide") : ""}
<section>${row(label("Weekly consistency"), diff === null ? "" : `<em>${diff >= 0 ? "+" : ""}${diff} pts vs last week</em>`)}<h2>${s.weekly}%</h2>${bars(s.rates)}</section>
<div class="pair">
<a class="card" href="habits.html"><h2>${s.done} / ${s.size}</h2>Habits<em>Completed today</em></a>
<a class="card" href="focus.html"><h2>${s.sessions}</h2>Focus sessions<em>This week</em></a>
</div>${quits()}<a class="wide" href="journal.html">Journal & Settings →</a>`;
}
function emptyHabits() {
  return '<section class="center"><h2>Start your first habit</h2><p>Choose something to build or quit. Check in each day to track your progress.</p></section>' +
    btn("add", "＋ Add Habit", "wide black");
}
function habits() {
  const list = state.habits, d = today();
  const shortDate = n => dateAt(n).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  header(shortDate(week()) + " – " + shortDate(week() + 6), "Habits");
  if (!list.length) return emptyHabits();
  const next = list.findIndex(h => !h.quit && !h.checks[d]);
  return `<div class="chips">${["All", "Build", "Quit"].map((f) => btn("filter " + f, f + "  " + list.filter((h) => f === "All" || h.quit === (f === "Quit")).length, f === filter ? "black" : "")).join("")}</div>${btn("add", "＋ Add Habit", "wide black")}
<section class="matrix"><div>${label("Habit")}${[...days].map((x) => label(x)).join("")}</div>${list
    .map((h, i) =>
      filter !== "All" && h.quit !== (filter === "Quit")
        ? ""
        : `<div><div class="name"><i>${icon(h.icon)}</i><div>${safe(h.name)}<em>${h.quit ? "Quit · Day " + Math.floor((now() - h.start) / 86400000) : "Build"}</em></div></div>${!h.quit && h.minimum ? btn("minimum " + i, "Minimum · " + safe(h.minimum), "minimum-button") : ""}${range(
            7,
          )
            .map((j) => {
              let n = week() + j,
                on = h.checks[n];
              return btn(
                "check " + i + " " + n,
                on ? "✓" : "",
                "check " + (on ? "black" : ""),
                `data-day="${days[j]}" aria-label="Habit ${i + 1}, ${dateAt(n).toDateString()}" aria-pressed="${!!on}" ${n > d || n < h.created ? "disabled" : ""}`,
              );
            })
            .join("")}</div>`,
    )
    .join(
      "",
    )}</section><em>✓ Done　 ◌ Available　 <span class="upcoming">●</span> Unavailable</em>
${next < 0 ? '<a class="wide" href="focus.html">Open focus timer</a>' :
    `<a class="card" href="focus.html?habit=${next}">${row("<div>Focus on<em>" + safe(list[next].name) + "</em></div>", "Open timer →")}</a>`}${quits()}`;
}
function analytics(s) {
  header("Last 12 weeks", "Analytics");
  const awards = achievements.grid() + achievements.weekly(s).html;
  if (!s.size) return awards + emptyHabits();
  let values = s.byDay;
  const triggers = [0,1,2,3].map(i => [0,0,0,0]).map((row,trigger) => {
    for (const event of state.events) if (event.type === "urge" && event.triggers?.includes(trigger)) {
      const hour = new Date(event.at).getHours(), bucket = hour < 12 ? 0 : hour < 17 ? 1 : hour < 21 ? 2 : 3;
      row[bucket]++;
    }
    return `<div class="trigger-row"><b>${["Stress","Breaks","After meals","Boredom"][trigger]}</b>${row.map((n,i)=>`<span>${["Morning","Afternoon","Evening","Night"][i]} · ${n}</span>`).join("")}</div>`;
  }).join("");
  return `${awards}<section><h3>Quit triggers by time</h3>${triggers}</section><section class="metrics">${["Check-ins", "Best ever", "Best day", "Avg completion"].map((x, i) => `<div>${label(x)}${[s.total, s.best + "d", !s.total ? "—" : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][values.indexOf(Math.max(...values))], s.avg + "%"][i]}</div>`).join("")}</section>
<section>${row(label("Consistency"), label("Mon → Sun"))}Every day, 12 weeks<div class="dots">${range(
    84,
  )
    .map((i) => {
      let n = week() - 77 + (i % 12) * 7 + Math.floor(i / 12),
        v = rateAt(n);
      return `<i title="${dateAt(n).toDateString()}" style="opacity:${0.08 + (0.92 * v) / 100}"></i>`;
    })
    .join(
      "",
    )}</div><em style="text-align:right">Less　○ ◔ ◑ ◕ ●　More</em></section><section>${row(label("Day of week"), "<em>Avg " + s.avg + "%</em>")}Completions by day${bars(values)}</section>`;
}
const pad = (n) => String(n).padStart(2, "0"),
  clock = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
function focusScreen() {
  let t = state.timer;
  header(
    (state.sessions[today()] || 0) + " completed today",
    "Focus Timer",
  );
  const paused = !t.end && t.left < t.total;
  const status = t.end ? "In progress" : t.finished ? "Session complete" : paused ? "Paused" : "Ready when you are";
  const action = t.end ? "End early" : t.finished ? "Start again" : paused ? "Resume" : "Start";
  const banner = t.end ? '<aside class="focus-banner" role="status">In-app alerts muted. For full phone silence, enable Do Not Disturb on your device.</aside>' : "";
  return `${banner}<div class="chips">${[25, 50, 5].map((m, i) => btn("mode " + m, ["Focus 25m", "Deep Work 50m", "5-Min Urge Reset"][i], t.minutes === m ? "black" : "")).join("")}</div><section class="center">${ring(100, label(t.minutes === 5 ? "Urge reset" : t.minutes === 50 ? "Deep work" : "Focus") + '<div id="time" role="timer"></div><em role="status">' + status + "</em>", "timer")}<p>One task. Phone face down.</p><div class="controls">${btn("reset", "↺", "", 'aria-label="Reset"') + btn("play", action, "black") + btn("extend", "+5")}</div></section><h3>Linked habit</h3><div class="chips">${btn("link -1", "No habit", t.link === -1 ? "black" : "") + range(state.habits.length).map((i) => btn("link " + i, safe(state.habits[i].name), i === t.link ? "black" : "")).join("")}</div>`;
}
function journal() {
  header("Reflection", "Journal");
  let n = today(),
    d = dateAt(n),
    j = state.journal[n] || {};
  return `<section><details class="account-profile">
<summary>Profile</summary>
<div>${safe(account.name)}<em>${safe(account.email)}</em></div>
${btn("logout", "Sign out", "wide black")}
</details></section>
<section>${row("<div>" + label("Energy") + "How charged do you feel?</div>", `<strong>${j.energy == null ? "Not set" : j.energy + "%"}</strong>`)}<input type="range" aria-label="Energy" value="${j.energy ?? 50}" style="--v:${j.energy ?? 50}%" name="energy">${row("<em>Low</em>", "<em>Charged</em>")}</section>
${["wins", "priority"].map((k, i) => `<section><label>${label(i ? "Tomorrow’s priority" : "Wins")}<textarea rows="${i ? 1 : 3}" name="${k}">${safe(j[k] || "")}</textarea></label></section>`).join("")}
${plannerCard()}
<section class="support"><h3>Support & feedback</h3>
<em>Your journal stays private unless you choose to share it.</em>
${btn("contact", "Counselling, advice & feedback", "wide black")}
${btn("share", "Review & share this entry", "wide")}</section>
<h3>Preferences</h3><section>${["strict", "reminders"].map((k, i) => `<label class="pref"><span>${i ? "Reminders" : "Strict Streak Mode"}<em>${i ? "A gentle nudge at 20:30" : "A missed day resets your streak"}</em></span><input type="checkbox" name="${k}" ${state[k] ? "checked" : ""}></label>`).join("")}</section>
${profileTools.settings()}
${kwathaAudio.panel()}`;
}
function show(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
  kwathaAudio.sync();
}
function contact(sharing) {
  const close = btn("close", "×", "close", 'aria-label="Close"');
  show(`${row(`<h2>${sharing ? "Review your entry" : "Contact Kwatha"}</h2>`, close)}
    <form id="contact" action="https://formspree.io/f/xvkrwkyz" method="post">
      ${sharing ? "" : `<label>Topic<select name="topic" required>
        <option value="">Choose a topic</option>
        <option>Counselling enquiry</option>
        <option>Advice request</option>
        <option>App feedback</option>
      </select></label>`}
      <label>Reply email<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      <label>${sharing ? "Edit the copy you want to send" : "Message"}
        <textarea name="message" rows="5" required></textarea>
      </label>
      <p>Formspree will send your ${sharing ? "edited copy" : "topic and message"} and reply email to the Kwatha administrator at simonshitana21@gmail.com.</p>
      ${sharing ? '<label class="consent"><input type="checkbox" required>I agree to share the text above by email.</label>' : ""}
      <p role="alert"></p>
      <button type="submit" class="wide black">${sharing ? "Share by email" : "Send message"}</button>
    </form>`);
  const form = modal.querySelector("form");
  const { email, message } = form.elements;
  email.value = account.email;
  if (sharing) {
    const wins = $('main [name="wins"]').value.trim();
    const priority = $('main [name="priority"]').value.trim();
    message.value = [wins && "Wins — " + wins, priority && "Tomorrow’s priority — " + priority]
      .filter(Boolean).join("\n\n");
    message.oninput = () => { form.querySelector("input[type=checkbox]").checked = false; };
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector("button");
    const error = form.querySelector("[role=alert]");
    if (submit.disabled) return;
    if (!message.value.trim()) {
      error.textContent = "Enter a message before sending.";
      message.focus();
      return;
    }
    const data = new FormData();
    data.set("topic", sharing ? "Shared journal entry" : form.elements.topic.value);
    data.set("email", email.value.trim());
    data.set("message", message.value.trim());
    const original = submit.textContent;
    error.textContent = "";
    submit.textContent = "Sending…";
    form.inert = true;
    submit.disabled = true;
    try {
      const response = await fetch(form.action, {
        method: "POST", body: data, headers: { Accept: "application/json" },
        referrerPolicy: "strict-origin", signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error("Submission failed");
      if (form.isConnected) {
        show(`${row("<h2>Message sent</h2>", close)}<p role="status">Thanks for reaching out to Kwatha.</p>${btn("close", "Done", "wide black")}`);
      }
    } catch {
      error.textContent = "We couldn’t confirm delivery. Your message is still here. Please try again.";
    } finally {
      form.inert = false;
      submit.disabled = false;
      submit.textContent = original;
    }
  };
}
function notifications() {
  let messages = [];
  try { messages = JSON.parse(localStorage.getItem("kwatha.announcements") || "[]"); } catch {}
  const icon = '<span class="notice-icon" aria-hidden="true">✓</span>';
  const inbox = messages.length ? messages.map((m,i) => '<article class="notice-item"><span class="notice-icon" aria-hidden="true">' + (i % 2 ? "✦" : "✓") + '</span><div class="notice-copy"><b>' + safe(m.title) + '</b><p>' + safe(m.body) + '</p><time>' + safe(m.date) + '</time></div><button type="button" class="notice-menu" aria-label="Message options">⋮</button></article>').join("") :
    '<article class="notice-item">' + icon + '<div class="notice-copy"><b>Welcome to Kwatha</b><p>Updates from the administrator will appear here.</p><time>Today</time></div></article>';
  const isAdmin = account.email?.toLowerCase() === "simonshitana21@gmail.com";
  document.querySelector("#notifications-overlay")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "notifications-overlay";
  overlay.innerHTML = '<div class="notifications-backdrop" data-dismiss-notifications></div><section class="notifications-panel" role="dialog" aria-modal="true" aria-label="Notifications"><div class="notifications-screen"><header class="notifications-heading"><button data-dismiss-notifications aria-label="Back">‹</button><h2>NOTIFICATIONS</h2><span></span></header><div class="notifications-list">' + inbox + '</div>' +
    (isAdmin ? btn("compose-update", "＋ New update", "wide black") : "") + '</div></section>';
  document.body.append(overlay);
}
function composeUpdate() {
  if (account.email?.toLowerCase() !== "simonshitana21@gmail.com") return;
  show(row("<h2>New message to users</h2>", btn("close","×","close")) +
    '<form id="admin-message"><label>Subject<input name="title" required maxlength="90"></label><label>Message<textarea name="body" rows="6" required maxlength="2000"></textarea></label><p role="alert"></p><button class="wide black">Publish update</button></form>');
}
function quit(i) {
  active = i;
  let h = state.habits[i],
    name = safe(h.name),
    started = new Date(h.start).toLocaleString();
  show(
    row(
      `<div>${label("Quit · " + name)}<h2>Riding out an urge</h2><em>One breath at a time</em></div>`,
      btn("close", "×", "close"),
    ) +
      `${state.achievements.bounce || state.achievements.smoke ? btn("certificate " + (state.achievements.bounce ? "bounce" : "smoke"), "View quit milestone", "wide") : ""}<section class="center">${ring(((now() - h.start) % 86400000) / 864000, label(name) + '<div id="elapsed"></div><em>Started ' + started + "</em>", "elapsed")}<p>Take it one minute at a time. The urge usually peaks and passes within ten.</p></section>
<h3>What’s setting it off?</h3><div class="chips">${["Stress", "Breaks", "After meals", "Boredom"].map((x, j) => btn("trigger " + j, x, h.triggers.includes(j) ? "black" : "")).join("")}</div>
<section class="swap">${icon("water")}<div>Try a swap instead<em>Drink a glass of water, then take a 2-min walk.</em></div>${btn("swap", "Start", "black")}</section><p>Slipped today? That’s information, not failure.<br><b>Resetting the timer doesn’t erase what you learned.</b></p><div class="pair">${btn("confirm", "Reset timer") + btn("success", "Still on track", "black")}</div>`,
  );
  tick();
}
function quitCheckinPage() {
  header("Quit mode", "Check-in");
  return quits() || '<section><h2>No quit habits yet</h2><p>Add a habit and choose Quit to start tracking.</p></section>' + btn("add", "＋ Add Habit", "wide black");
}
const screens = { index: home, habits, analytics, journal, focus: focusScreen, "quit-checkin": quitCheckinPage };
let nextBadgeCheck = 0;
function render() {
  renderDay = today();
  // Build both parts before publishing a route. Never leave a previous screen under a new title.
  pendingHeader = "";
  let content;
  try {
    const summary = stats();
    if (achievements.evaluate(summary).length) save();
    nextBadgeCheck = now() + 30000;
    content = screens[page](summary);
  } catch (error) {
    console.error("Unable to render", page, error);
    header("Kwatha", routes[page] || "Home");
    content = '<section><p>This page couldn’t load. Your saved data is still in this browser.</p></section>' +
      btn("reload", "Reload page", "wide black");
  }
  $("header").innerHTML = pendingHeader;
  $("main").innerHTML = content;
  kwathaAudio.stopPreview(false);
  kwathaAudio.refreshControls();
  kwathaAudio.sync();
  tick();
}
function notice(msg) {
  const target = modal.open ? (modal.querySelector(".dialog-notice") || modal.appendChild(document.createElement("div"))) : $("output");
  if (modal.open) {
    target.className = "dialog-notice";
    target.setAttribute("role", "status");
  }
  target.textContent = msg;
  clearTimeout(toast);
  toast = setTimeout(() => target.textContent = "", 3500);
}
function reset(m) {
  Object.assign(state.timer, {
    minutes: m,
    left: m * 60,
    total: m * 60,
    end: 0,
    finished: false,
  });
}
// The deadline is authoritative. The stored seconds are a display checkpoint.
let activeFocusSession = null;
function guardLeave(event) {
  if (!activeFocusSession || state.timer.end <= now()) return;
  event.preventDefault();
  event.returnValue = true;
  warnFocus();
}
function anchorFocus(push = false) {
  const url = location.protocol === "file:" ? "#focus" : "focus.html";
  history[push ? "pushState" : "replaceState"]({ route: "focus", focusGuard: true }, "", url);
}
function unguard() {
  activeFocusSession = null;
  window.removeEventListener("beforeunload", guardLeave);
  if (modal.classList.contains("lock-warning")) modal.close();
  document.body.classList.remove("focus-locked");
  if (history.state?.focusGuard) history.replaceState({ route: "focus" }, "");
}
function syncFocus(session = focusStore.read()) {
  const timer = state.timer;
  if (!session?.isRunning) {
    if (activeFocusSession || (timer.end && session?.endsAt === timer.end)) {
      reset(timer.minutes);
      timer.finished = !!session?.finished;
      unguard();
    }
    return;
  }
  const entering = activeFocusSession?.startedAt !== session.startedAt;
  activeFocusSession = session;
  Object.assign(timer, {
    minutes: session.minutes, total: session.totalSeconds, end: session.endsAt,
    left: session.remainingSeconds, link: session.linkedHabitId ?? -1, finished: false
  });
  if (!entering) return;
  clearTimeout(toast);
  $("output").textContent = "";
  kwathaAudio.beginFocus();
  document.body.classList.add("focus-locked");
  window.addEventListener("beforeunload", guardLeave);
  if (modal.open) modal.close();
  if (page !== "focus" || !history.state?.route) anchorFocus(true);
  else anchorFocus();
}
function warnFocus(confirm = false) {
  if (!activeFocusSession) return;
  if (state.timer.end <= now()) return tick();
  if (!confirm) {
    if (modal.open && modal.classList.contains("lock-warning")) return;
    const latest = focusStore.read();
    if (!latest?.isRunning) return;
    activeFocusSession = focusStore.update(latest, { alarmCount: latest.alarmCount + 1 });
    kwathaAudio.warnFocus();
  }
  modal.classList.add("lock-warning");
  modal.setAttribute("aria-labelledby", "lock-title");
  show(`<h2 id="lock-title">${confirm ? "End this session?" : "Time Not Up Yet"}</h2>
    <div id="lock-time" role="timer">${clock(Math.max(0, Math.ceil((state.timer.end - now()) / 1000)))}</div>
    <p>${confirm ? "This session won’t count or check off a habit. Your previous progress will stay saved." : "Your focus session isn't finished yet."}</p>
    ${btn("lock-stay", "Stay in Focus", "wide black", "autofocus")}
    ${confirm ? btn("lock-confirm", "Confirm End Session", "wide lock-end") : btn("lock-end", "End Session Early", "wide lock-end")}`);
  modal.querySelector("[data-do=lock-stay]").focus();
}
function finishFocus(completed) {
  const session = activeFocusSession;
  if (!session) return;
  const current = focusStore.read();
  if (!current?.isRunning || current.startedAt !== session.startedAt ||
      current.endsAt !== session.endsAt) {
    syncFocus(current);
    render();
    return;
  }
  const t = state.timer;
  const n = day(new Date(t.end)) - state.origin;
  const linked = state.habits[t.link];
  focusStore.update(session, { isRunning: false, finished: completed });
  unguard();
  reset(t.minutes);
  t.finished = completed;
  if (completed) {
    state.sessions[n] = (state.sessions[n] || 0) + 1;
    if (linked && linked.created <= n) linked.checks[n] = 1;
    kwathaAudio.emit("timerComplete");
    if (t.minutes === 5) kwathaAudio.emit("urgeReset", 500);
  }
  save();
  render();
  notice(completed ? (linked ? "Session complete · Habit checked" : "Session complete") : "Session ended early");
}
let finishing = false;
function settleFocus() {
  if (finishing || !activeFocusSession) return;
  // Let a visible tab play the completion tone before a background tab claims it.
  if (document.hidden && now() - state.timer.end < 750) return;
  const id = activeFocusSession.startedAt;
  const finish = () => {
    if (activeFocusSession?.startedAt === id && state.timer.end <= now()) finishFocus(true);
  };
  if (!navigator.locks) return finish();
  finishing = true;
  navigator.locks.request(focusStore.key, finish).finally(() => { finishing = false; });
}
function tick() {
  if (renderDay !== today()) {
    if (modal.classList.contains("reading-sheet")) modal.close();
    render();
    return;
  }
  if (now() >= nextBadgeCheck && !activeFocusSession) {
    nextBadgeCheck = now() + 30000;
    if (achievements.evaluate(stats()).length) {
      save();
      if (page === "analytics" || page === "index") render();
    }
  }
  const t = state.timer;
  const left = t.finished ? 0 : Math.max(0, Math.ceil(t.end ? (t.end - now()) / 1000 : t.left));
  if (t.end && left === 0) return settleFocus();
  if (activeFocusSession && activeFocusSession.remainingSeconds !== left) {
    const latest = focusStore.read();
    if (!latest?.isRunning || latest.endsAt !== t.end) {
      syncFocus(latest);
      render();
      return;
    }
    activeFocusSession = latest.remainingSeconds === left ? latest : focusStore.update(latest, {});
  }
  if ($("#time")) {
    const display = clock(left);
    if ($("#time").textContent !== display) $("#time").textContent = display;
    if ($("#lock-time")) $("#lock-time").textContent = display;
    document.title = (t.finished ? "Session complete" : display) + " · Kwatha Focus";
    $(".timer circle").setAttribute(
      "stroke-dasharray",
      (left / t.total) * 100 + " 100",
    );
  }
  let h = state.habits[active];
  if (h && $("#elapsed")) {
    let s = Math.floor((now() - h.start) / 1000);
    $("#elapsed").textContent =
      Math.floor(s / 86400) +
      "d " +
      pad(Math.floor(s / 3600) % 24) +
      ":" +
      clock(s % 3600);
    if (h.swap && h.swap <= now() && h.swap !== h.swapNotified) {
      h.swapNotified = h.swap;
      save();
      kwathaAudio.emit("urgeReset");
    }
    if (h.swap)
      $('[data-do="swap"]').textContent =
        h.swap > now() ? clock(Math.ceil((h.swap - now()) / 1000)) : "Start";
  }
  let d = new Date();
  if (
    state.reminders &&
    d.getHours() === 20 &&
    d.getMinutes() === 30 &&
    state.nudged !== today()
  ) {
    state.nudged = today();
    if (activeFocusSession) return;
    save();
    kwathaAudio.emit("dailyReminder");
    notice("Time for your daily check-in");
  }
}
document.onclick = (e) => {
  if (e.target.closest("[data-dismiss-notifications]")) {
    document.querySelector("#notifications-overlay")?.remove();
    return;
  }
  let b = e.target.closest("[data-do]");
  if (!b) return;
  let [a, x, y] = b.dataset.do.split(" "),
    i = +x,
    t = state.timer,
    h = state.habits[active];
  if (activeFocusSession) {
    if (t.end <= now()) return settleFocus();
    if (a === "lock-stay") return modal.close();
    if (a === "lock-end") return warnFocus(true);
    if (a === "lock-confirm") return finishFocus(false);
    if (a !== "extend") return warnFocus();
  }
  switch (a) {
    case "reload":
      return location.reload();
    case "reading":
      return dailyReading.open();
    case "notifications":
      return notifications();
    case "compose-update":
      return composeUpdate();
    case "year-plan":
      return yearPlanner.open();
    case "certificate": case "png": case "share-card": case "print":
    case "copy-week": case "share-week": case "rest": case "confirm-rest":
    case "backup": case "import": case "unlock-backup": case "restore":
      return profileTools.action(a, x);
    case "contact":
    case "share":
      contact(a === "share");
      return;
    case "logout":
      return account.logout();
    case "add":
      show(
        row("<h2>Add Habit</h2>", btn("close", "×", "close")) +
          `<form><label>Habit name<input name="name" required maxlength="45" pattern=".*\\S.*" autofocus></label><select name="type" aria-label="Habit type"><option>Build</option><option>Quit</option></select><label>Bad-day minimum (optional)<input name="minimum" maxlength="60" placeholder="Example: stretch for 1 minute"></label><button class="black wide">Add Habit</button></form>`,
      );
      return;
    case "close":
      modal.close();
      return;
    case "filter":
      filter = x;
      break;
    case "check":
      let c = state.habits[i].checks;
      const beforeCheck = stats();
      c[y] = c[y] ? 0 : 1;
      if (c[y]) kwathaAudio.completed(beforeCheck, state.habits[i].quit);
      else kwathaAudio.emit("buttonConfirmation");
      break;
    case "quit":
      state.events.push({ type: "urge", i, at: now() });
      save();
      quit(i);
      return;
    case "trigger":
      h.triggers = h.triggers.includes(i)
        ? h.triggers.filter((v) => v !== i)
        : [...h.triggers, i];
      save();
      b.classList.toggle("black");
      return;
    case "swap":
      if (!(h.swap > now())) h.swap = now() + 120000;
      save();
      tick();
      return;
    case "confirm":
      show(
        '<h2>Reset your timer?</h2><p>Your previous check-ins will be saved.</p><div class="pair">' +
          btn("cancel", "Cancel") +
          btn("slip", "Reset timer", "black") +
          "</div>",
      );
      return;
    case "cancel":
      quit(active);
      return;
    case "success":
    case "slip":
      const priorBest = Math.max(0, Math.floor((h.start - (h.createdAt || h.start)) / 86400000));
      const cleanDays = Math.max(0, today() - Math.floor((h.createdAt || h.start) / 86400000) + state.origin);
      state.events.push({
        type: a,
        i: active,
        at: now(),
        triggers: h.triggers,
      });
      h.triggers = [];
      const beforeQuit = stats();
      const alreadyChecked = h.checks[today()];
      h.checks[today()] = +(a === "success");
      if (a === "success") {
        if (!alreadyChecked) kwathaAudio.completed(beforeQuit, true);
        else kwathaAudio.emit("quitMilestone");
      }
      if (a === "slip") {
        h.start = now();
        h.reset = true;
        save();
        notice("Comeback · Previous best " + priorBest + " days · " + cleanDays + " clean days logged");
        quit(active);
        render();
        return;
      }
      modal.close();
      notice(a === "slip" ? "Comeback · See your updated quit streak" : "Check-in saved");
      break;
    case "prev":
      offset--;
      break;
    case "next":
      offset++;
      break;
    case "mode":
      if (t.minutes !== i || t.finished) reset(i);
      break;
    case "reset":
      reset(t.minutes);
      break;
    case "play":
      t.finished = false;
      t.end = now() + Math.round(t.left * 1000);
      syncFocus(focusStore.start(t));
      break;
    case "minimum": {
      const habit = state.habits[i];
      habit.checks[today()] = 1;
      habit.minimumDays ??= [];
      if (!habit.minimumDays.includes(today())) habit.minimumDays.push(today());
      save();
      render();
      notice("Minimum version complete");
      return;
    }
    case "extend":
      if (t.end && t.end <= now()) return tick();
      t.finished = false;
      t.total += 300;
      t.left += 300;
      if (t.end) syncFocus(focusStore.update(activeFocusSession, {
        endsAt: t.end + 300000, totalSeconds: t.total
      }));
      break;
    case "link":
      t.link = i;
      break;
  }
  save();
  render();
};
document.onsubmit = async (e) => {
  if (e.target.id === "admin-message") {
    e.preventDefault();
    if (account.email?.toLowerCase() !== "simonshitana21@gmail.com") return;
    const data = new FormData(e.target);
    try {
      const messages = JSON.parse(localStorage.getItem("kwatha.announcements") || "[]");
      messages.unshift({title:String(data.get("title")).trim(),body:String(data.get("body")).trim(),date:new Date().toLocaleDateString()});
      localStorage.setItem("kwatha.announcements",JSON.stringify(messages.slice(0,50)));
      notifications();
    } catch { e.target.querySelector('[role=alert]').textContent = "Could not save the message."; }
    return;
  }
  if (!e.target.matches("dialog form:not(#contact, #goal-form)")) return;
  e.preventDefault();
  let f = new FormData(e.target),
    name = f.get("name").trim(),
    isQuit = f.get("type") === "Quit";
  if (!name) return;
  state.habits.push({
    name,
    quit: isQuit,
    icon: isQuit ? "shield" : "leaf",
    start: now(),
    createdAt: now(),
    reset: true,
    checks: [],
    created: today(),
    minimum: f.get("minimum")?.trim() || "",
    triggers: [],
  });
  await save();
  modal.close();
  navigate("habits.html");
};
document.oninput = (e) => {
  if (page !== "journal" || modal.open) return;
  if (e.target.id === "backup-file") return;
  if (e.target.id === "theme-mode" || e.target.id === "lite-mode") {
    state.themeMode = $("#theme-mode").value;
    state.liteMode = $("#lite-mode").checked;
    appearance.apply(state.themeMode, state.liteMode, true);
    const logoImage = document.querySelector(".kwatha-logo");
    if (logoImage) logoImage.src = document.documentElement.dataset.theme === "dark" ? "./assets/white-logo.png" : "./assets/black-logo.png";
    save();
    return;
  }
  if (e.target.matches("[data-sound]")) return kwathaAudio.update(e.target);
  let el = e.target,
    k = el.name;
  if (el.type === "checkbox") state[k] = el.checked;
  else {
    let j = (state.journal[today() + offset] ??= {});
    j[k] = el.value;
    if (k === "energy") {
      $("strong").textContent = el.value + "%";
      el.style.setProperty("--v", el.value + "%");
    }
  }
  save();
};
document.addEventListener("change", event => {
  if (event.target.id === "backup-file" && !activeFocusSession && !modal.open) profileTools.action("inspect");
});
modal.onclose = () => {
  if (modal.open) return;
  modal.classList.remove("reading-sheet");
  profileTools.clear();
  modal.classList.remove("lock-warning");
  modal.classList.remove("notifications-panel");
  modal.removeAttribute("aria-labelledby");
  modal.innerHTML = "";
  active = -1;
  kwathaAudio.sync();
  if (page === "quit-checkin") navigate("index.html", true);
};
function refreshFocus() {
  syncFocus();
  if (activeFocusSession && page !== "focus") openPage("focus", new URLSearchParams());
  else render();
}
account.onchange = refreshFocus;
window.addEventListener("storage", event => {
  if (event.key !== focusStore.key) return;
  const session = focusStore.read();
  if (session?.isRunning && activeFocusSession?.startedAt === session.startedAt &&
      session.endsAt === activeFocusSession.endsAt) {
    activeFocusSession = session;
    return;
  }
  refreshFocus();
});

// Keep the unlocked audio context for internal links. Each HTML file also boots independently.
const routes = { index: "Home", habits: "Habits", analytics: "Analytics", focus: "Focus", journal: "Journal", "quit-checkin": "Quit check-in" };
function openPage(route, query) {
  clearTimeout(toast);
  $("output").textContent = "";
  page = document.body.dataset.page = route;
  document.title = "Kwatha · " + routes[route];
  offset = 0;
  filter = "All";
  if (modal.open) modal.close();
  const habit = query.get("habit");
  const timer = state.timer;
  if (page === "focus" && habit !== null && /^\d+$/.test(habit) && state.habits[Number(habit)] &&
      !timer.end && timer.left === timer.total) {
    timer.link = Number(habit);
    save();
  }
  drawDock();
  render();
  if (page === "quit-checkin") {
    const firstQuit = state.habits.findIndex(h => h.quit);
    if (firstQuit >= 0) quit(firstQuit);
  }
}
function navigate(href, replace = false) {
  if (activeFocusSession) return warnFocus();
  const url = new URL(href, location.href);
  const route = url.pathname.split("/").pop().replace(/\.html$/, "");
  const path = location.protocol === "file:" ? "#" + route : url.pathname;
  history[replace ? "replaceState" : "pushState"]({ route }, "", path);
  openPage(route, url.searchParams);
  window.scrollTo(0, 0);
}
document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (activeFocusSession && link && link.origin === location.origin) {
    event.preventDefault();
    event.stopImmediatePropagation();
    warnFocus();
    return;
  }
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey || link.target || link.hasAttribute("download")) return;
  const href = link.getAttribute("href");
  const route = /^([a-z-]+)\.html(?:\?.*)?$/.exec(href)?.[1];
  if (!Object.hasOwn(routes, route)) return;
  event.preventDefault();
  navigate(href);
}, true);
const initialPage = page;
function restorePage(event) {
  if (activeFocusSession) {
    if (event) anchorFocus(true);
    if (!event || page !== "focus") openPage("focus", new URLSearchParams());
    if (event) warnFocus();
    return;
  }
  const route = history.state?.route || (location.protocol === "file:" && location.hash.slice(1));
  openPage(Object.hasOwn(routes, route) ? route : initialPage, new URLSearchParams(location.search));
}
window.addEventListener("popstate", restorePage);
const savedFocus = focusStore.read();
syncFocus(!savedFocus && state.timer.end ? focusStore.start(state.timer) : savedFocus);
restorePage();
if (activeFocusSession && initialPage !== "focus") warnFocus();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && activeFocusSession) warnFocus();
  if (!document.hidden) tick();
});
setInterval(tick, 250);
