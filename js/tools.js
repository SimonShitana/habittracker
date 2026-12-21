const profileTools = (() => {
  let candidate, card, cardFile;
  const close = () => btn("close", "×", "close", 'aria-label="Close"');
  const settings = () => `<section class="appearance">
    <h3>Appearance</h3>
    <label>Theme<select id="theme-mode">${[["light","Light Frosted"],["dark","Obsidian Dark"],["system","System"]].map(([id,name]) =>
      `<option value="${id}" ${id === state.themeMode ? "selected" : ""}>${name}</option>`).join("")}</select></label>
    <label class="pref"><span>Lite mode<em>Reduce blur and motion. Sound stays available.</em></span>
      <input id="lite-mode" type="checkbox" ${state.liteMode ? "checked" : ""}></label>
    </section>
    <section class="backups"><h3>Backup & restore</h3>
    <em>Save an encrypted copy of your profile, journal and settings. Restore with the same account.</em>
    <div class="pair">${btn("backup", "Export JSON", "black")}${btn("import", "Restore")}</div>
    <input type="file" id="backup-file" accept=".json,application/json" hidden>
    <h3>Browser storage</h3><p id="storage-meter" role="status"></p>
    <div class="pair">${btn("demo-data", "Load Demo Data")}${btn("factory-reset", "Factory Reset", "")}</div>
    </section>`;
  function rest() {
    const taken = state.restDays.includes(today());
    return btn("rest", (taken ? "Rest day" : "Rest today") + " · " + state.freezeTokens +
      (state.freezeTokens === 1 ? " token left" : " tokens left"), "wide", !state.habits.length || taken || state.freezeTokens < 1 ? "disabled" : "");
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.append(a);
      try { a.click(); } finally { a.remove(); }
    } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
  }
  async function certificate(id) {
    if (!state.achievements[id] || !Object.hasOwn(achievements.badges, id)) return;
    const [title, detail] = achievements.badges[id];
    show(row("<h2>Milestone card</h2>", close()) +
      '<canvas id="certificate" width="1080" height="1350" role="img" aria-label="' + title + '"></canvas>' +
      '<div class="card-actions">' + btn("png","Download PNG","black") + btn("share-card","Share") +
      btn("print","Export PDF / Print") + '</div>');
    modal.classList.add("certificate-modal");
    const canvas = $("#certificate");
    card = canvas;
    cardFile = null;
    const controls = [...modal.querySelectorAll(".card-actions button")];
    controls.forEach(b => b.disabled = true);
    await document.fonts.ready;
    if (!canvas.isConnected) return;
    const c = canvas.getContext("2d");
    if (!c) throw Error("Canvas unavailable");
    const gradient = c.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, "#f8f8f8");
    gradient.addColorStop(1, "#bfc1c3");
    c.fillStyle = gradient;
    c.fillRect(0,0,1080,1350);
    for (let i = 0; i <= 1350; i += 60) {
      c.fillStyle = "#1717170c";
      c.fillRect(i,0,2,1350);
      c.fillRect(0,i,1080,2);
    }
    c.beginPath();
    c.roundRect(56,56,968,1238,66);
    c.fillStyle = "#ffffffb0";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#ffffff";
    c.stroke();
    const text = (value, y, size, weight = 700, color = "#161616") => {
      c.fillStyle = color;
      c.font = weight + " " + size + "px Jakarta, sans-serif";
      c.textAlign = "center";
      while (c.measureText(value).width > 836 && size > 22) c.font = weight + " " + (--size) + "px Jakarta, sans-serif";
      c.fillText(value,540,y,836);
    };
    text("Kwatha",165,54,800);
    text("M I L E S T O N E    /    C E R T I F I C A T E",222,23,700,"#525252");
    for (const [r,width,end] of [[154,2,2],[136,18,1.82],[110,2,2]]) {
      c.beginPath();
      c.arc(540,458,r,-Math.PI/2,Math.PI*(end-0.5));
      c.lineWidth = width;
      c.strokeStyle = width === 18 ? "#121212" : "#929292";
      c.stroke();
    }
    text(account.initials,484,72,800);
    text(account.name,720,52);
    text(title,838,86,800);
    text(detail,911,38,500);
    c.fillStyle = "#bbbbbb";
    c.fillRect(180,985,720,2);
    text("“Small choices become a rhythm.”",1072,37,500);
    text("Issued " + new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}),1212,29,700,"#525252");
    const blob = await new Promise((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error("PNG unavailable")), "image/png"));
    if (!canvas.isConnected) return;
    cardFile = new File([blob], "Kwatha-" + id + ".png", {type:"image/png"});
    controls.forEach(b => b.disabled = false);
  }

  function validate(data) {
    const s = data?.state;
    const checkpoint = data?.checkpoint;
    const map = value => value && typeof value === "object" && !Array.isArray(value);
    const valid = typeof data?.name === "string" && data.name.trim() && s?.version === 2 &&
      Number.isInteger(s.origin) && s.origin <= day() + 1 && s.origin >= day() - 36500 &&
      Array.isArray(s.habits) && s.habits.every(h => typeof h.name === "string" && typeof h.quit === "boolean" &&
        Number.isInteger(h.created) && Number.isFinite(h.start) && Array.isArray(h.triggers) &&
        Array.isArray(h.checks) && h.checks.every(c => c === null || c === 0 || c === 1)) &&
      Array.isArray(s.events) && s.events.every(e => Number.isInteger(e.i) && s.habits[e.i] && Number.isFinite(e.at)) &&
      map(s.journal) && Object.values(s.journal).every(j => map(j) &&
        typeof (j.wins ?? "") === "string" && typeof (j.priority ?? "") === "string" &&
        (j.energy == null || /^([0-9]{1,2}|100)$/.test(j.energy))) &&
      map(s.sessions) && Object.values(s.sessions).every(n => Number.isSafeInteger(n) && n >= 0) &&
      map(s.timer) && !s.timer.end && [5,25,50].includes(s.timer.minutes) &&
      Number.isFinite(s.timer.left) && s.timer.left > 0 && s.timer.left <= s.timer.total &&
      Array.isArray(s.restDays) && s.restDays.every(Number.isInteger) &&
      Number.isInteger(s.freezeTokens) && s.freezeTokens >= 0 && s.freezeTokens <= 2 &&
      (s.yearGoals === undefined || validYearGoals(s.yearGoals)) &&
      map(s.achievements) && Object.entries(s.achievements).every(([k,v]) =>
        Object.hasOwn(achievements.badges,k) && Number.isSafeInteger(v) && v > 0) &&
      appearance.modes.includes(s.themeMode) && typeof s.liteMode === "boolean";
    if (!valid || (checkpoint != null && (checkpoint.isRunning !== false ||
        !Number.isSafeInteger(checkpoint.startedAt) || !Number.isSafeInteger(checkpoint.endsAt) ||
        !Number.isInteger(checkpoint.alarmCount) || checkpoint.remainingSeconds !== 0))) throw Error("Invalid backup");
    data.state = migrate(s);
    return data;
  }
  async function inspect(file, password) {
    candidate = null;
    if (!file || file.size > 16000000) throw Error("Invalid file");
    const parsed = JSON.parse(await file.text());
    const result = await account.inspectBackup(parsed,password);
    if (activeFocusSession) return;
    if (!result) {
      show(row("<h2>Unlock backup</h2>", close()) +
        '<label>Original backup password<input id="backup-password" type="password" autocomplete="off"></label>' +
        btn("unlock-backup","Unlock","black wide"));
      return;
    }
    candidate = validate(result);
    show(row("<h2>Restore this backup?</h2>", close()) +
      "<p>Replace this profile’s progress, journal and settings with " + candidate.state.habits.length +
      " habits and " + Object.keys(candidate.state.journal).length + " journal days? Changes since export will be lost.</p>" +
      btn("restore","Replace my data","black wide") + btn("close","Cancel","wide"));
  }
  async function action(a, id) {
    try {
      switch (a) {
        case "demo-data":
          if (activeFocusSession) return notice("Finish your Focus session first.");
          state.habits.push({name:"Daily reading",quit:false,icon:"book",start:now(),createdAt:now(),reset:true,checks:[],created:today(),minimum:"Read one page",triggers:[]});
          await save();
          notice("Demo habit added. Your existing progress is preserved.");
          break;
        case "factory-reset":
          if (activeFocusSession) return notice("Finish your Focus session first.");
          show(row("<h2>Factory reset?</h2>",close())+"<p>This permanently clears this Kwatha profile’s habits, journal and settings from this device.</p>"+btn("factory-confirm","Clear profile","wide black")+btn("close","Cancel","wide"));
          break;
        case "factory-confirm":
          try { localStorage.removeItem("kwatha.uid."+account.uid); }
          catch { notice("Storage is unavailable. Nothing was cleared."); return; }
          await account.logout();
          break;
        case "certificate": await certificate(id); break;
        case "png": download(cardFile,cardFile.name); break;
        case "share-card": {
          const files = [cardFile];
          if (navigator.share && navigator.canShare?.({files})) {
            try { await navigator.share({files, title:"Kwatha milestone"}); break; }
            catch (err) { if (err.name === "AbortError") return; }
          }
          download(cardFile,cardFile.name);
          notice("File sharing unavailable. Downloading PNG.");
          break;
        }
        case "print":
          if (card?.isConnected) window.print();
          break;
        case "copy-week":
        case "share-week": {
          const text = achievements.weekly(stats()).text;
          if (a === "share-week" && navigator.share) {
            try { await navigator.share({text}); break; }
            catch (err) { if (err.name === "AbortError") return; }
          }
          try { await navigator.clipboard.writeText(text); notice("Weekly recap copied"); }
          catch {
            show(row("<h2>Copy weekly recap</h2>", close()) + '<textarea rows="7" readonly>' + safe(text) + '</textarea>');
            modal.querySelector("textarea").select();
          }
          break;
        }
        case "rest":
          if (state.freezeTokens && !state.restDays.includes(today())) {
            show(row("<h2>Rest today?</h2>", close()) +
              "<p>Use one token to protect your streak today. Rest doesn’t add a check-in or increase your streak.</p>" +
              btn("confirm-rest","Use one token","black wide") + btn("close","Cancel","wide"));
          }
          break;
        case "confirm-rest":
          if (!state.freezeTokens || state.restDays.includes(today())) return;
          state.freezeTokens--;
          state.restDays.push(today());
          modal.close();
          render();
          await save();
          notice("Rest day saved");
          break;
        case "backup": {
          const snapshot = await account.snapshot();
          download(new Blob([JSON.stringify(snapshot)], {type:"application/json"}), "Kwatha-" + day() + ".json");
          notice("Encrypted backup prepared");
          break;
        }
        case "import": $("#backup-file").value = ""; $("#backup-file").click(); break;
        case "inspect": await inspect($("#backup-file").files[0]); break;
        case "unlock-backup": await inspect($("#backup-file").files[0], $("#backup-password").value); break;
        case "restore":
          if (!candidate) return;
          await account.restore(candidate);
          candidate = null;
          modal.close();
          render();
          notice("Backup restored");
          break;
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      const restoring = ["inspect","unlock-backup","restore"].includes(a);
      if (restoring) candidate = null;
      notice(restoring ? "Couldn’t restore this backup. Your data is unchanged." : "Couldn’t complete that action. Please try again.");
    }
  }
  function clear() {
    card = cardFile = candidate = null;
    modal.classList.remove("certificate-modal");
  }
  return { settings, rest, action, clear };
})();
