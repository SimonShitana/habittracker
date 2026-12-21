const achievements = (() => {
  const DAY = 86400000;
  const badges = {
    smoke: ["First 24h Smoke-Free", "24 hours without smoking", "24h", "Track a smoking quit habit for a full day."],
    rhythm: ["7-Day Rhythm", "7 days of consistency", "7d", "Reach a seven-day check-in streak."],
    focus: ["10 Focus Locks", "10 completed focus sessions", "10×", "Finish ten timers. Early exits don’t count."],
    anchor: ["30-Day Anchor", "30 days of consistency", "30d", "Reach a thirty-day check-in streak."],
    bounce: ["Bounce-Back", "Back on track after a slip", "↗", "After a slip, stay clean for three days or through Sunday."]
  };
  function intervals(h, i) {
    const slips = state.events.filter(e => e.i === i && e.type === "slip").map(e => e.at).sort((a,b) => a-b);
    // Older profiles retained only the latest reset. Never invent an earlier start.
    const spans = [];
    let start = h.createdAt ?? (slips.length ? slips[0] : h.start);
    for (const at of slips) {
      if (at > start) spans.push([start, at, slips.includes(start)]);
      start = at;
    }
    spans.push([Math.max(start, h.start), now(), slips.length > 0]);
    return spans;
  }
  function evaluate(s) {
    const unlocked = [];
    function earn(id, condition) {
      if (condition && !state.achievements[id]) {
        state.achievements[id] = now();
        unlocked.push(id);
      }
    }
    earn("rhythm", s.best >= 7);
    earn("anchor", s.best >= 30);
    earn("focus", sum(Object.values(state.sessions)) >= 10);
    state.habits.forEach((h, i) => {
      if (!h.quit) return;
      const smoking = h.smoking ?? /\b(smok(?:e|ing|er|efree)|cigarettes?|tobacco)\b/i.test(h.name);
      for (const [start, end, afterSlip] of intervals(h, i)) {
        earn("smoke", smoking && end - start >= DAY);
        const monday = new Date(start);
        monday.setDate(monday.getDate() + 7 - (monday.getDay() + 6) % 7);
        monday.setHours(0, 0, 0, 0);
        earn("bounce", afterSlip && (end - start >= 3 * DAY || end >= monday.getTime()));
      }
    });
    return unlocked;
  }
  function pill() {
    return '<a class="badge-pill" href="analytics.html">' + icon("shield") +
      Object.keys(badges).filter(k => state.achievements[k]).length + ' / 5 badges</a>';
  }
  function grid() {
    return '<section class="achievements"><h3>Achievements</h3><div class="badge-grid">' +
      Object.entries(badges).map(([id, [title, , symbol, hint]]) => {
        const stamp = state.achievements[id];
        const info = stamp ? new Date(stamp).toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric"}) + " · View card" : "Locked · " + hint;
        return btn("certificate " + id, '<b>' + symbol + '</b><span>' + title + '<em>' + info + '</em></span>',
          "badge", stamp ? "" : "disabled");
      }).join("") + "</div></section>";
  }
  function weekly(s) {
    const monday = dateAt(week());
    monday.setHours(0,0,0,0);
    let top = "", best = 0, longest = 0;
    state.habits.forEach((h, i) => {
      const checks = range(today() - week() + 1).filter(j => h.checks[week() + j]).length;
      if (checks > best) { best = checks; top = h.name; }
      if (h.quit) for (const [start, end] of intervals(h, i)) {
        longest = Math.max(longest, end - Math.max(start, monday.getTime()));
      }
    });
    const urges = state.events.filter(e => e.type === "success" && e.at >= monday.getTime() && e.at <= now()).length;
    const hours = Math.floor(longest / 3600000);
    const duration = hours >= 24 ? Math.floor(hours / 24) + "d " + hours % 24 + "h" :
      hours ? hours + "h" : Math.floor(longest / 60000) + " min";
    const format = date => date.toLocaleDateString("en-GB", {day:"numeric",month:"short"});
    const heading = week() === today() ? format(monday) : format(monday) + " – " + format(new Date());
    const rows = [["Completion", s.weekly + "%"], ["Top habit", top || "No check-ins"],
      ["Longest clean stretch", duration], ["Urges ridden out", String(urges)]];
    return {
      text: "Kwatha · " + heading + "\n" + rows.map(r => r.join(" · ")).join("\n"),
      html: '<section class="recap">' + row("<h3>Weekly recap</h3>", label(heading)) +
        rows.map(([k,v]) => row("<em>" + k + "</em>", "<b>" + safe(v) + "</b>")).join("") +
        '<div class="pair">' + btn("copy-week","Copy") + btn("share-week","Share","black") + "</div></section>"
    };
  }
  return { badges, evaluate, grid, pill, weekly };
})();
