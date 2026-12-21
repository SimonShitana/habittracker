// One lazy Web Audio graph per document. No timers or media start before activation.
const kwathaAudio = (() => {
  const settings = () => state?.soundSettings;
  const canVibrate = typeof navigator.vibrate === "function";
  const patterns = {
    "soft-chime": 18, "zen-bell": [35, 65, 30], "gentle-ripple": [10, 55, 15],
    "crystal-ding": [12, 45, 22], "soft-pop": 7, "success-harmony": [24, 65, 32],
    "deep-gong": [45, 75, 25], "gentle-breeze": [10, 65, 22, 65, 10],
    "kwatha-signature": [10, 40, 10, 40, 16], "focus-warning": [28, 90, 28]
  };
  let ctx, master, previewGain, background, preview, voice, lastPulse = -Infinity;
  let pendingWarning = false;
  const pulses = new Set();
  function pulse(id, delay) {
    if (!canVibrate || !settings().vibration) return;
    const handle = setTimeout(() => {
      pulses.delete(handle);
      const time = performance.now();
      if (settings().silentMode || !settings().vibration || time - lastPulse < 75) return;
      try { navigator.vibrate(patterns[id]); } catch {}
      lastPulse = time;
    }, delay);
    pulses.add(handle);
  }
  function stopHaptics() {
    pulses.forEach(clearTimeout);
    pulses.clear();
    if (canVibrate) {
      try { navigator.vibrate(0); } catch {}
    }
  }
  const cooldown = new Map(), effects = new Set(), noise = new Map();
  const audible = () => settings()?.enabled && !settings().silentMode && settings().volume > 0;
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        master.gain.value = audible() ? settings().volume : 0;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.ratio.value = 5;
        master.connect(limiter).connect(ctx.destination);
        // A deliberate preview never unmutes automatic alerts or background audio.
        previewGain = ctx.createGain();
        previewGain.gain.value = settings()?.volume ?? 0;
        previewGain.connect(limiter);
        ctx.onstatechange = () => {
          if (ctx.state !== "running") return;
          sync();
          if (pendingWarning && state?.timer.end > Date.now() &&
              document.querySelector("dialog.lock-warning[open]")) playWarning();
          pendingWarning = false;
        };
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch { /* Audio may be disabled by the browser. */ }
  }
  for (const event of ["pointerdown", "keydown", "touchend", "click"]) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }

  function fade(param, value, seconds) {
    const at = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
    else {
      const level = param.value;
      param.cancelScheduledValues(at);
      param.setValueAtTime(level, at);
    }
    param.linearRampToValueAtTime(value, at + seconds);
  }
  function group(id, ramp = 0.01, sample = false) {
    const bus = ctx.createGain();
    bus.connect(sample ? previewGain : master);
    bus.gain.value = 0;
    fade(bus.gain, 1, ramp);
    const sources = new Set(), jobs = new Set();
    const g = {
      id, bus, sample, stopped: false,
      start(node, time, duration) {
        sources.add(node);
        node.onended = () => sources.delete(node);
        node.start(time);
        if (duration) node.stop(time + duration);
      },
      later(fn, ms) {
        const handle = setTimeout(() => {
          jobs.delete(handle);
          if (!g.stopped) fn();
        }, ms);
        jobs.add(handle);
      },
      stop(seconds = 0.04) {
        if (g.stopped) return;
        g.stopped = true;
        jobs.forEach(clearTimeout);
        g.abort?.abort();
        if (voice === g) cancelVoice();
        fade(bus.gain, 0, seconds);
        sources.forEach(node => node.stop(ctx.currentTime + seconds));
        setTimeout(() => bus.disconnect(), seconds * 1000 + 60);
        effects.delete(g);
      }
    };
    return g;
  }
  function note(g, hz, delay, length, level, endHz = hz, attack = 0.016) {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + length);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(amp).connect(g.bus);
    g.start(osc, at, length);
  }
  function noiseBuffer(brown) {
    if (noise.has(brown)) return noise.get(brown);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      sum = 0.986 * sum + 0.085 * white;
      data[i] = brown ? Math.tanh(sum) : white;
    }
    noise.set(brown, buffer);
    return buffer;
  }
  function wash(g, brown, hz, volume, rate = 0, duration = 0) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
    source.buffer = noiseBuffer(brown);
    source.loop = true;
    filter.frequency.value = hz;
    amp.gain.value = volume;
    if (rate) {
      const osc = ctx.createOscillator(), depth = ctx.createGain();
      osc.frequency.value = rate;
      depth.gain.value = volume * 0.78;
      osc.connect(depth).connect(amp.gain);
      g.start(osc, ctx.currentTime);
    }
    if (duration) {
      const t = ctx.currentTime;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(volume, t + duration * 0.35);
      amp.gain.linearRampToValueAtTime(0, t + duration);
    }
    source.connect(filter).connect(amp).connect(g.bus);
    g.start(source, ctx.currentTime, duration);
  }
  function tone(g, id) {
    const series = (notes, spacing, duration, level) =>
      notes.forEach((hz, i) => note(g, hz, spacing * i, duration, level));
    switch (id) {
      case "soft-chime": series([659.25, 987.77], 0.11, 1.15, 0.16); break;
      case "zen-bell": series([392, 785, 1058, 1570], 0.005, 3.6, 0.105); break;
      case "gentle-ripple": series([440, 554, 659, 554], 0.13, 0.68, 0.12); break;
      case "crystal-ding": series([1175, 1760, 2349], 0.045, 1.7, 0.084); break;
      case "soft-pop": note(g, 620, 0, 0.105, 0.12, 230, 0.005); break;
      case "success-harmony": series([261.63, 329.63, 392, 493.88, 587.33], 0.075, 1.9, 0.11); break;
      case "deep-gong": series([98, 147, 201, 294, 407], 0.009, 4, 0.12); break;
      case "gentle-breeze": wash(g, false, 1120, 0.22, 0, 2.4); note(g, 330, 0, 2.5, 0.075, 494, 0.7); break;
      case "kwatha-signature": series([523.25, 659.25, 783.99], 0.16, 1.3, 0.15); break;
    }
  }
  function emit(event, delay = 0) {
    const s = settings();
    if (state.timer.end && event !== "timerComplete" && event !== "urgeReset") return;
    if (!s || s.silentMode) return;
    const id = s.eventTones[event], time = performance.now();
    if (!id || time - (cooldown.get(event) ?? -Infinity) < (event === "buttonConfirmation" ? 90 : 450)) return;
    cooldown.set(event, time);
    pulse(id, delay);
    if (!audible() || !ctx || ctx.state !== "running") return;
    const g = group(id);
    effects.add(g);
    if (delay) g.later(() => tone(g, id), delay);
    else tone(g, id);
    const tails = { "soft-pop": 150, "soft-chime": 1350, "kwatha-signature": 1700 };
    g.later(() => g.stop(), delay + (tails[id] || 4200));
  }
  function beginFocus() {
    stopHaptics();
    stopPreview(false);
    effects.forEach(g => g.stop());
    cancelVoice();
  }
  function warnFocus() {
    const time = performance.now();
    if (time - (cooldown.get("focus-warning") ?? -Infinity) < 850) return;
    cooldown.set("focus-warning", time);
    if (settings().silentMode) return;
    pulse("focus-warning", 0);
    if (!audible()) return;
    if (!ctx || ctx.state !== "running") {
      pendingWarning = true;
      return;
    }
    playWarning();
  }
  function playWarning() {
    pendingWarning = false;
    const g = group("focus-warning");
    effects.add(g);
    for (const delay of [0, 0.32]) {
      note(g, 587.33, delay, 0.65, 0.21);
      note(g, 1174.66, delay, 0.48, 0.065);
    }
    g.later(() => g.stop(), 1050);
  }
  function cycle(g, seconds, play) {
    play();
    g.later(() => cycle(g, seconds, play), seconds * 1000);
  }
  function drone(g, hz, level, rate) {
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.frequency.value = hz;
    amp.gain.value = level;
    if (rate) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = rate;
      depth.gain.value = level * 0.55;
      lfo.connect(depth).connect(amp.gain);
      g.start(lfo, ctx.currentTime);
    }
    osc.connect(amp).connect(g.bus);
    g.start(osc, ctx.currentTime);
  }
  function synth(g, id) {
    switch (id) {
      case "rain":
        wash(g, false, 7500, 0.085, 0.07);
        cycle(g, 1, () => {
          for (let i = 0; i < 14; i++) note(g, 1100 + Math.random() * 1600, Math.random(), 0.06, 0.014, 650, 0.002);
        });
        break;
      case "ocean":
        wash(g, true, 730, 0.25, 0.11);
        wash(g, false, 2100, 0.09, 0.105);
        break;
      case "fireplace":
        wash(g, true, 390, 0.14, 0.32);
        cycle(g, 2, () => {
          for (let i = 0; i < 12; i++) note(g, 450 + Math.random() * 2600, Math.random() * 2, 0.025 + Math.random() * 0.07, 0.07, 120, 0.002);
        });
        break;
      case "forest":
      case "birds":
        wash(g, id === "forest", 1600, id === "forest" ? 0.17 : 0.04, 0.16);
        cycle(g, id === "forest" ? 6 : 2.6, () => {
          const f = 1400 + Math.random() * 1100;
          for (let i = 0; i < 4; i++) note(g, f, 0.25 + i * 0.18, 0.17, 0.042, f * (i % 2 ? 0.85 : 1.5));
        });
        break;
      case "coffee-shop":
        wash(g, true, 1100, 0.13);
        wash(g, false, 4200, 0.035, 0.3);
        cycle(g, 4, () => {
          for (let i = 0; i < 32; i++) note(g, 115 + Math.random() * 230, Math.random() * 4, 0.7, 0.022, 110 + Math.random() * 170, 0.16);
          note(g, 2100, 1.1, 0.31, 0.04);
          note(g, 2900, 1.24, 0.24, 0.028);
        });
        break;
      case "brown-noise": wash(g, true, 16500, 0.19); break;
      case "white-noise": wash(g, false, ctx.sampleRate / 2, 0.08); break;
      case "piano":
        cycle(g, 16, () => [261.63, 392, 493.88, 587.33, 329.63, 440, 523.25, 392, 220, 329.63, 440, 493.88, 196, 293.66, 392, 329.63]
          .forEach((f, i) => [1, 2, 3.002].forEach(h => note(g, f * h, i, 4 / h, 0.13 / (h * h)))));
        break;
      case "singing-bowls":
        cycle(g, 6, () => [196, 196.6, 392, 540].forEach(f => note(g, f, 0, 12, 0.095, f, 0.4)));
        break;
      case "breathing-tones":
        cycle(g, 12, () => {
          const osc = ctx.createOscillator(), amp = ctx.createGain(), t = ctx.currentTime;
          osc.frequency.setValueAtTime(196, t);
          osc.frequency.linearRampToValueAtTime(330, t + 4);
          osc.frequency.setValueAtTime(330, t + 6);
          osc.frequency.linearRampToValueAtTime(196, t + 12);
          amp.gain.setValueAtTime(0, t);
          amp.gain.linearRampToValueAtTime(0.13, t + 4);
          amp.gain.linearRampToValueAtTime(0.09, t + 6);
          amp.gain.linearRampToValueAtTime(0, t + 12);
          osc.connect(amp).connect(g.bus);
          g.start(osc, t, 12);
        });
        break;
      case "heartbeat":
        cycle(g, 1.16, () => {
          note(g, 95, 0, 0.34, 0.33, 47, 0.035);
          note(g, 115, 0.26, 0.26, 0.2, 55, 0.025);
        });
        break;
      case "wind-chimes":
        wash(g, false, 1200, 0.05, 0.12);
        cycle(g, 4, () => [784, 880, 1175, 1319, 1568].forEach((f, i) => note(g, f, i * 0.55 + Math.random() * 0.45, 3.4, 0.056)));
        break;
      case "meditation-hum":
        [110, 110.5, 165, 220, 330].forEach((f, i) => drone(g, f, 0.085 / (1 + i * 0.55), 0.08));
        break;
    }
  }

  // Start procedural audio immediately. Upgrade to a recording only once it decodes.
  const missing = new Set();
  // Keep the bundled prompt available if the connection drops after startup.
  const promptURL = "assets/audio/quit/voice-prompts.wav";
  const promptBytes = (async () => {
    if (location.protocol === "file:") return;
    const response = await fetch(promptURL, { cache: "force-cache" });
    if (response.ok) return response.arrayBuffer();
  })().catch(() => undefined);
  async function recording(g, folder, id, extensions = ["mp3", "ogg"]) {
    if (location.protocol === "file:") return;
    const abort = new AbortController();
    g.abort = abort;
    for (const ext of extensions) {
      const url = "assets/audio/" + folder + "/" + id + "." + ext;
      if (missing.has(url) || g.stopped) continue;
      try {
        const r = await fetch(url, { signal: abort.signal, cache: "force-cache" });
        if (!r.ok) {
          if (r.status === 404) missing.add(url);
          continue;
        }
        return await ctx.decodeAudioData(await r.arrayBuffer());
      } catch { /* Missing, offline, or unsupported format. */ }
    }
  }
  function playBuffer(g, buffer, loop) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(g.bus);
    g.start(source, ctx.currentTime);
  }
  let speech, localSpeech;
  function cancelVoice() {
    voice = null;
    if (speech) {
      speech.onerror = null;
      window.speechSynthesis?.cancel();
      speech = null;
    }
    if (localSpeech) {
      localSpeech.pause();
      localSpeech = null;
    }
  }
  async function recordedVoice(g) {
    let buffer = await recording(g, "quit", "voice-prompts");
    if (!buffer && !g.stopped) {
      const bytes = await promptBytes;
      if (bytes) buffer = await ctx.decodeAudioData(bytes.slice(0)).catch(() => null);
    }
    if (g.stopped || voice !== g || !(g.sample ? settings().volume : audible())) return;
    if (buffer) playBuffer(g, buffer, false);
    else {
      localSpeech = new Audio(promptURL);
      localSpeech.volume = settings().volume;
      localSpeech.play().catch(() => {});
    }
  }
  function speak(g) {
    if (g.stopped || !(g.sample ? settings().volume : audible())) return;
    cancelVoice();
    voice = g;
    try {
      const engine = window.speechSynthesis;
      const local = engine?.getVoices().find(v => v.localService && /^en/i.test(v.lang));
      if (!local) return recordedVoice(g);
      speech = new SpeechSynthesisUtterance("Take a slow breath. You can take this one moment at a time.");
      speech.voice = local;
      speech.rate = 0.82;
      speech.pitch = 0.94;
      speech.volume = settings().volume;
      const utterance = speech;
      let started = false;
      speech.onstart = () => { started = true; };
      speech.onend = () => { if (speech === utterance) speech = null; };
      speech.onerror = () => {
        if (speech !== utterance || voice !== g) return;
        speech = null;
        recordedVoice(g);
      };
      engine.speak(speech);
      // Some devices advertise a voice but never start its utterance.
      g.later(() => {
        if (!started && speech === utterance && voice === g) {
          speech = null;
          engine.cancel();
          recordedVoice(g);
        }
      }, 1600);
    } catch { recordedVoice(g); }
  }
  function track(folder, id, withVoice, sample = false) {
    const g = group(id, sample ? 0.06 : 0.8, sample);
    const localRecordingTracks = new Set(["rain","ocean","fireplace","forest","birds","coffee-shop","piano","singing-bowls"]);
    if (id !== "voice-prompts") {
      synth(g, id);
      if (localRecordingTracks.has(id)) recording(g, folder, id).then(buffer => {
        if (!buffer || g.stopped) return;
        const recorded = group(id, 0.8, sample);
        playBuffer(recorded, buffer, true);
        if (background === g) background = recorded;
        if (preview === g) preview = recorded;
        recorded.key = g.key;
        g.stop(0.8);
        if (withVoice) cycle(recorded, 35, () => speak(recorded));
      });
    }
    if (id === "voice-prompts") cycle(g, 35, () => speak(g));
    else if (withVoice) g.later(() => cycle(g, 35, () => speak(g)), 900);
    return g;
  }
  let previewTimeout, previewButton;
  function stopPreview(restore = true) {
    clearTimeout(previewTimeout);
    preview?.stop();
    preview = null;
    if (previewButton) {
      previewButton.textContent = "Preview";
      previewButton.setAttribute("aria-pressed", "false");
      previewButton = null;
    }
    if (restore) sync();
  }
  function sample(button, folder, id) {
    const toggle = previewButton === button;
    stopPreview(false);
    if (toggle || !settings().volume || !ctx || id === "none") {
      sync();
      return;
    }
    background?.stop(0.12);
    background = null;
    if (folder === "tones") {
      preview = group(id, 0.01, true);
      tone(preview, id);
    } else preview = track(folder, id, false, true);
    previewButton = button;
    button.textContent = "Stop";
    button.setAttribute("aria-pressed", "true");
    previewTimeout = setTimeout(stopPreview, folder === "tones" ? 4200 : 8000);
  }
  function sync() {
    if (!ctx || !settings()) return;
    const s = settings();
    fade(master.gain, audible() ? s.volume : 0, 0.035);
    fade(previewGain.gain, s.volume, 0.035);
    if (localSpeech) localSpeech.volume = s.volume;
    if (!audible()) {
      if (!s.volume) stopPreview(false);
      effects.forEach(g => g.stop());
      if (!voice?.sample) cancelVoice();
    }
    const quitting = !!document.querySelector("dialog[open] #elapsed");
    const running = state.timer.end > Date.now();
    const playFocus = running && (document.body.dataset.page === "focus" || s.keepPlayingAcrossPages);
    const id = quitting ? s.quitSound : playFocus ? s.focusAmbience : "none";
    const withVoice = quitting && s.voicePrompts && id !== "voice-prompts";
    const key = id + ":" + withVoice;
    if (preview || !audible() || id === "none") {
      background?.stop(audible() ? 0.8 : 0.035);
      background = null;
    } else if (background?.key !== key) {
      background?.stop(0.8);
      background = track(quitting ? "quit" : "focus", id, withVoice);
      background.key = key;
    }
  }
  function completed(before, quit = false, delay = 0) {
    const after = stats();
    const streak = after.streak > before.streak && (after.streak === 3 || after.streak % 7 === 0);
    emit("habitCompleted", delay);
    if (settings().signatureMotifEnabled) emit("signature", delay + 160);
    if (streak) emit("streakMilestone", delay + 560);
    if (quit) emit("quitMilestone", delay + 780);
    if (after.size && after.done === after.size && before.done < after.done) emit("allHabitsCompleted", delay + 1020);
  }

  function picker(key, title, folder) {
    const selected = settings()[key];
    return `<div class="sound-picker"><label for="sound-${key}">${title}</label>
      <select id="sound-${key}" data-sound="${key}">${Object.entries(soundChoices[folder]).map(([value, text]) =>
        `<option value="${value}" ${value === selected ? "selected" : ""}>${text}</option>`).join("")}</select>
      <button type="button" data-preview="${folder}" aria-label="Preview ${title}" aria-pressed="false">Preview</button></div>`;
  }
  function panel() {
    const s = settings();
    const toggle = (key, text, help = "") =>
      `<label class="pref"><span>${text}${help ? "<em>" + help + "</em>" : ""}</span><input type="checkbox" data-sound="${key}" ${s[key] ? "checked" : ""}></label>`;
    const volume = Math.round(s.volume * 100);
    return `<section class="sound-panel"><h3>Sound & haptics <span id="silent-badge" ${s.silentMode ? "" : "hidden"}>Silent</span></h3>
      ${toggle("enabled", "Sound")}
      ${toggle("silentMode", "Silent mode", "Mute automatic sounds and vibration. Previews still play.")}
      <label class="volume-label">Volume <span id="volume-value">${volume}%</span>
        <input type="range" data-sound="volume" min="0" max="100" value="${volume}" style="--v:${volume}%"></label>
      ${toggle("vibration", "Vibration", canVibrate ? "" : "Unavailable in this browser.")}
      ${toggle("signatureMotifEnabled", "Kwatha signature", "Three notes for check-ins and milestones.")}
      ${picker("timerCompleteTone", "Timer completion tone", "tones")}
      ${picker("focusAmbience", "Focus background", "focus")}
      ${toggle("keepPlayingAcrossPages", "Keep playing across pages", "Continue focus audio while browsing Kwatha.")}
      ${picker("quitSound", "Quit Mode sound", "quit")}
      ${toggle("voicePrompts", "Add voice prompts", "Add encouragement to other Quit Mode sounds.")}
      <details class="sound-library"><summary>Preview all sounds</summary>
      ${Object.entries({ tones: "Notifications", focus: "Focus", quit: "Quit Mode" }).map(([folder, title]) =>
        `<h4>${title}</h4>` + Object.entries(soundChoices[folder]).filter(([id]) => id !== "none")
          .map(([id, name]) => `<div class="row"><span>${name}</span><button type="button"
            data-preview="${folder}" data-track="${id}" aria-label="Preview ${name}" aria-pressed="false">Preview</button></div>`).join("")
      ).join("")}</details>
      <em id="sound-help" role="status"></em></section>`;
  }
  function refreshControls() {
    const panel = document.querySelector(".sound-panel");
    if (!panel) return;
    const s = settings();
    panel.querySelector("#silent-badge").hidden = !s.silentMode;
    const vibration = panel.querySelector("[data-sound=vibration]");
    vibration.disabled = !canVibrate;
    if (!canVibrate) vibration.checked = false;
    const message = !(window.AudioContext || window.webkitAudioContext) ? "Audio is unavailable in this browser."
      : !s.volume ? "Increase the volume to preview." : "";
    panel.querySelector("#sound-help").textContent = message;
    panel.querySelectorAll("[data-preview]").forEach(b => {
      b.disabled = !!message || !b.dataset.track && b.previousElementSibling.value === "none";
    });
    panel.querySelector(".sound-library").ontoggle = e => {
      if (!e.target.open && previewButton?.dataset.track) stopPreview();
    };
  }
  function update(input) {
    const s = settings(), key = input.dataset.sound;
    if (key !== "volume") stopPreview(false);
    if (key === "volume") {
      s.volume = input.valueAsNumber / 100;
      input.style.setProperty("--v", input.value + "%");
      document.querySelector("#volume-value").textContent = input.value + "%";
      if (speech) cancelVoice();
    } else if (input.type === "checkbox") s[key] = input.checked;
    else s[key] = input.value;
    if (key === "timerCompleteTone") s.eventTones.timerComplete = s.timerCompleteTone;
    if (s.silentMode || !s.vibration) stopHaptics();
    refreshControls();
    sync();
    save();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || !settings()) return;
    if (b.dataset.preview) sample(b, b.dataset.preview, b.dataset.track || b.previousElementSibling.value);
    else if (!b.closest("#access") && !/^(check |success|logout|play|lock-)/.test(b.dataset.do || "")) emit("buttonConfirmation");
  });
  function stopAll() {
    pendingWarning = false;
    stopHaptics();
    stopPreview(false);
    background?.stop(0.04);
    background = null;
    effects.forEach(g => g.stop());
    cancelVoice();
  }
  window.addEventListener("pagehide", stopAll);
  return { emit, completed, sync, panel, update, refreshControls, stopPreview, stopAll, beginFocus, warnFocus };
})();

