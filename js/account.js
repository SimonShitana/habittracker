const account = (() => {
  const welcome = document.querySelector("#welcome");
  const assetVersion = new URL(document.currentScript.src).search;
  const session = "kwatha.session";
  let firebase;
  const encoder = new TextEncoder();
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  function encode(bytes) {
    const view = new Uint8Array(bytes);
    let binary = "";
    for (let i = 0; i < view.length; i += 8192)
      binary += String.fromCharCode(...view.subarray(i, i + 8192));
    return btoa(binary);
  }
  const decode = value => Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
  let id, key, salt, pending = Promise.resolve(), saving = false;
  const profile = {
    async logout() {
      kwathaAudio.stopAll();
      try {
        await pending.catch(() => {});
        sessionStorage.removeItem(session);
        await firebase.logout();
        location.replace("index.html");
      } catch { notice("Couldn’t sign out. Try again."); }
    }
  };

  async function derive(password, salt) {
    const base = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    return crypto.subtle.deriveBits({
      name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: decode(salt)
    }, base, 256);
  }

  async function decryptProfile(secret, email, record) {
    const bytes = await crypto.subtle.decrypt({
      name: "AES-GCM", iv: decode(record.iv), additionalData: encoder.encode(email)
    }, secret, decode(record.data));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function unlock(email, raw, record) {
    const secret = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    const payload = await decryptProfile(secret, email, record);
    key = secret;
    salt = record.salt;
    state = migrate(payload.state);
    appearance.apply(state.themeMode, state.liteMode, true);
    profile.name = payload.name;
    profile.email = email;
    profile.initials = profile.name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
  }

  // Snapshot just the signed-in account. Never serialize session keys or other profiles.
  profile.snapshot = async () => {
    await profile.save();
    const checkpoint = focusStore.read();
    if (checkpoint?.isRunning) throw Error("Focus session active");
    const snapshot = JSON.stringify({ name: profile.name, state, checkpoint });
    return {
      format: "kwatha-1.5", uid: profile.uid, exportedAt: Date.now(),
      record: JSON.parse(await encrypt(key, profile.email, salt, snapshot))
    };
  };
  profile.inspectBackup = async (file, password) => {
    if (file?.format !== "kwatha-1.5" || file.uid !== profile.uid || !file.record ||
        file.checkpoint?.isRunning) throw Error("Invalid backup or different account.");
    let secret = key;
    if (file.record.salt !== salt) {
      if (!password) return null;
      const raw = await derive(password, file.record.salt);
      secret = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    }
    const payload = await decryptProfile(secret, profile.email, file.record);
    return payload;
  };
  profile.restore = async payload => {
    await pending.catch(() => {});
    const next = await encrypt(key, profile.email, salt, JSON.stringify({name: payload.name, state: payload.state}));
    if (focusStore.read()?.isRunning) throw Error("Focus session active");
    const previous = localStorage.getItem(focusStore.key);
    try {
      if (payload.checkpoint) localStorage.setItem(focusStore.key, JSON.stringify(payload.checkpoint));
      else localStorage.removeItem(focusStore.key);
      // Commit the encrypted record last. A failed setItem leaves the previous record intact.
      localStorage.setItem(id, next);
    } catch (error) {
      if (previous === null) localStorage.removeItem(focusStore.key);
      else localStorage.setItem(focusStore.key, previous);
      throw error;
    }
    focusStore.fallback = payload.checkpoint;
    state = payload.state;
    profile.name = payload.name;
    profile.initials = profile.name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    appearance.apply(state.themeMode, state.liteMode, true);
  };

  async function encrypt(secret, email, salt, payload) {
    const iv = random(12);
    const data = await crypto.subtle.encrypt({
      name: "AES-GCM", iv, additionalData: encoder.encode(email)
    }, secret, encoder.encode(payload));
    return JSON.stringify({ salt, iv: encode(iv), data: encode(data) });
  }

  profile.save = () => {
    const snapshot = JSON.stringify({ name: profile.name, state });
    saving = true;
    const write = pending.catch(() => {}).then(async () => {
      const record = await encrypt(key, profile.email, salt, snapshot);
      try { localStorage.setItem(id, record); }
      catch (error) { storageNotice(); throw error; }
    });
    pending = write;
    write.catch(() => {
      if (typeof notice === "function") notice("Couldn’t save changes. Check browser storage.");
      else document.querySelector("output").textContent = "Couldn’t save changes. Check browser storage.";
    }).finally(() => { if (pending === write) saving = false; });
    return write;
  };

  document.addEventListener("click", async event => {
    const link = event.target.closest("a[href]");
    if (event.defaultPrevented || !saving || !link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    await pending;
    location.assign(link.href);
  });

  function enter() {
    profile.uid = firebase.auth.currentUser.uid;
    const script = document.createElement("script");
    script.src = "js/app.js" + assetVersion;
    script.onload = () => {
      welcome.remove();
      document.body.classList.remove("starting");
    };
    script.onerror = () => { welcome.textContent = "Couldn’t load Kwatha. Please reload."; };
    document.head.append(script);
    window.addEventListener("storage", async event => {
      if (event.key !== id || saving) return;
      if (!event.newValue) return location.reload();
      try {
        const current = JSON.parse(sessionStorage.getItem(session));
        await unlock(current.email, decode(current.raw), JSON.parse(event.newValue));
        profile.onchange?.();
      } catch { storageNotice(); }
    });
  }

  function verifyEmail(user, form) {
    return new Promise(resolve => {
      const panel = document.createElement("form");
      const codes = firebase.emailCodesEnabled;
      const sendAction = codes ? "send" : "link";
      panel.id = "email-check";
      panel.innerHTML = `
        <h1>Verify your email</h1>
        <p>${codes ? "Enter the six-digit code for" : "Check the inbox for"} <b></b>.</p>
        ${codes ? `<label>Verification code
          <input name="code" inputmode="numeric" autocomplete="one-time-code" required
            pattern="[0-9]{6}" maxlength="6" aria-describedby="code-status">
        </label>` : ""}
        <p id="code-status" role="status"></p>
        <button class="black wide" type="submit">${codes ? "Verify email" : "I’ve verified my email"}</button>
        <button type="button" id="resend"></button>
        <button type="button" id="email-link" hidden>Email me a verification link</button>
        <button type="button" id="check-link" hidden>I’ve verified my email</button>
        <button type="button" id="back-login">Back to sign in</button>`;
      panel.querySelector("b").textContent = user.email;
      form.hidden = true;
      const note = welcome.querySelector(".local-note");
      if (note) note.hidden = true;
      welcome.append(panel);
      const field = panel.elements.code;
      const status = panel.querySelector("#code-status");
      const submit = panel.querySelector("[type=submit]");
      const resend = panel.querySelector("#resend");
      const link = panel.querySelector("#email-link");
      const checkLink = panel.querySelector("#check-link");
      let busy = false, retryAt = 0, closed = false;
      function refresh() {
        const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
        resend.disabled = busy || seconds > 0;
        link.disabled = busy || seconds > 0;
        checkLink.disabled = busy;
        resend.textContent = seconds ? "Resend in " + seconds + "s" : codes ? "Resend code" : "Resend link";
        submit.disabled = busy;
      }
      const timer = setInterval(refresh, 1000);
      function finish(ok) {
        closed = true;
        clearInterval(timer);
        panel.remove();
        if (!ok) {
          form.hidden = false;
          if (note) note.hidden = false;
        }
        resolve(ok);
      }
      async function request(action) {
        if (busy || closed || (["send", "link"].includes(action) && Date.now() < retryAt)) return;
        busy = true;
        refresh();
        status.textContent = action === "send" ? "Sending your code…" : "Checking your code…";
        try {
          if (action === "link") {
            status.textContent = "Sending your verification link…";
            await firebase.sendVerificationLink(user);
            retryAt = Date.now() + 60000;
            checkLink.hidden = !codes;
            status.textContent = "Open the link in your email, then return here and tap “I’ve verified my email”.";
            return;
          }
          if (action === "check-link") {
            status.textContent = "Checking your email verification…";
            if (await firebase.checkVerificationLink(user)) {
              if (!closed) finish(true);
            } else status.textContent = "Open the link in your email first, then check again.";
            return;
          }
          const result = await firebase.emailCode(user, action, field.value);
          if (closed) return;
          if (result.status === "verified") return finish(true);
          if (result.retryAfter) retryAt = Date.now() + result.retryAfter * 1000;
          const messages = {
            sent: "Check your inbox and spam folder. The code expires in 10 minutes.",
            wait: "Use the latest code in your inbox or wait to request another.",
            invalid: "That code didn’t match. Try again.",
            expired: "Code expired or already used. Request a new code.",
            locked: "Too many attempts. Request a new code.",
            unauthorized: "Please return to sign in and try again."
          };
          status.textContent = messages[result.status] || "Verification unavailable. Try again later.";
          if (result.status === "sent") field.value = "";
          field.focus();
          field.select();
        } catch (err) {
          if (action === "send" || action === "check") {
            link.hidden = false;
            status.textContent = "Code verification is unavailable. Try again or request an email link below.";
          } else {
            status.textContent = err.code === "auth/too-many-requests"
              ? "Too many requests. Please wait before trying again."
              : "Email verification failed. Check your connection and try again.";
          }
        } finally {
          busy = false;
          refresh();
        }
      }
      panel.onsubmit = e => { e.preventDefault(); request(codes ? "check" : "check-link"); };
      resend.onclick = () => request(sendAction);
      link.onclick = () => request("link");
      checkLink.onclick = () => request("check-link");
      panel.querySelector("#back-login").onclick = () => finish(false);
      request(sendAction);
    });
  }

  function showForm() {
    welcome.insertAdjacentHTML("beforeend", `
      <form id="access">
        <h1></h1>
        <label hidden>Your name<input name="display" autocomplete="name" maxlength="32"></label>
        <label>Email<input name="email" type="email" autocomplete="username" required maxlength="254"></label>
        <label>Password (8+ characters)<span class="password"><input name="password" type="password" required minlength="8" maxlength="256"><button type="button" id="reveal">Show</button></span></label>
        <p role="alert"></p>
        <button class="black wide" type="submit"></button>
        <button type="button" id="switch"></button>
      </form>`);
    const form = welcome.querySelector("form");
    const { display, email, password } = form.elements;
    const error = form.querySelector("[role=alert]");
    const submit = form.querySelector("[type=submit]");
    const toggle = form.querySelector("#switch");
    const reveal = form.querySelector("#reveal");
    let signup = false;
    function mode(create) {
      signup = create;
      display.required = signup;
      display.parentElement.hidden = !signup;
      password.autocomplete = signup ? "new-password" : "current-password";
      password.value = error.textContent = "";
      password.type = "password";
      reveal.textContent = "Show";
      form.querySelector("h1").textContent = signup ? "Create your account" : "Welcome back";
      submit.textContent = signup ? "Sign up" : "Sign in";
      toggle.textContent = signup ? "Already have an account? Sign in" : "New to Kwatha? Sign up";
    }
    mode(!localStorage.getItem("kwatha.pendingSignup") &&
      !sessionStorage.getItem("kwatha.awaitingCode") &&
      !Object.keys(localStorage).some(k => k.startsWith("kwatha.uid.")));
    if (Object.keys(localStorage).some(k => k.startsWith("kwatha.user."))) {
      const note = document.createElement("p");
      note.className = "local-note";
      note.textContent =
        "Previously used Kwatha on this browser? Sign up with your original email and password to keep your local progress. Habits and journal entries stay on this device.";
      welcome.append(note);
    }
    toggle.onclick = () => mode(!signup);
    reveal.onclick = () => {
      password.type = password.type === "password" ? "text" : "password";
      reveal.textContent = password.type === "password" ? "Show" : "Hide";
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const address = email.value.trim().toLowerCase();
      const name = display.value.trim();
      if (signup && !name) {
        error.textContent = "Enter your name.";
        return;
      }
      error.textContent = "";
      submit.disabled = toggle.disabled = true;
      const passwordValue = password.value;
      submit.textContent = signup ? "Creating account…" : "Signing in…";
      try {
        firebase = await firebaseReady;
        if (!firebase) {
          error.textContent = "Firebase couldn’t load. Check your internet connection and reload.";
          return;
        }
        const oldId = "kwatha.user." + address;
        const oldRecord = JSON.parse(localStorage.getItem(oldId));
        // Verify the old password before registering an existing local profile.
        if (signup && oldRecord) {
          await unlock(address, await derive(passwordValue, oldRecord.salt), oldRecord);
        }
        const user = await firebase.authenticate(signup, address, passwordValue, name);
        id = "kwatha.uid." + user.uid;
        let record = JSON.parse(localStorage.getItem(id));
        // Existing local Firebase profiles predate verification. New profiles are
        // only written after Firebase confirms the server-side verification.
        if (!user.emailVerified && (signup || !record)) {
          localStorage.setItem("kwatha.pendingSignup", "1");
          sessionStorage.setItem("kwatha.awaitingCode", "1");
          password.value = "";
          if (!await verifyEmail(user, form)) {
            mode(false);
            await firebase.logout();
            return;
          }
        }
        sessionStorage.removeItem("kwatha.awaitingCode");
        record ||= oldRecord;
        const salt = record?.salt || encode(random(16));
        const raw = await derive(passwordValue, salt);
        if (!record) {
          const payload = JSON.stringify({
            name: user.displayName || name || address.split("@")[0],
            state: emptyState()
          });
          const secret = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
          const text = await encrypt(secret, address, salt, payload);
          record = JSON.parse(text);
        }
        await unlock(address, raw, record);
        if (!localStorage.getItem(id)) localStorage.setItem(id, JSON.stringify(record));
        localStorage.removeItem("kwatha.pendingSignup");
        sessionStorage.setItem(session, JSON.stringify({ uid: user.uid, email: address, raw: encode(raw) }));
        if (record === oldRecord) localStorage.removeItem(oldId);
        enter();
      } catch (err) {
        if (err.code?.startsWith("auth/")) {
          console.warn(signup ? "Kwatha signup" : "Kwatha sign-in", err.code);
        }
        if (err.code === "auth/email-already-in-use") {
          mode(false);
          localStorage.setItem("kwatha.pendingSignup", "1");
        }
        const messages = {
          "auth/email-already-in-use": "This email is already registered. Enter your original password to sign in and continue verification.",
          "auth/password-does-not-meet-requirements": "Try a longer password with uppercase and lowercase letters, a number and a symbol.",
          "auth/invalid-email": "Enter a valid email.",
          "auth/weak-password": "Choose a stronger password.",
          "auth/invalid-credential": "Check your email and password.",
          "auth/user-not-found": "Check your email and password.",
          "auth/wrong-password": "Check your email and password.",
          "auth/user-disabled": "This account has been disabled.",
          "auth/too-many-requests": "Too many attempts. Try again later.",
          "auth/network-request-failed": "Check your internet connection and try again.",
          "auth/operation-not-allowed": "Enable Email/Password in Firebase Authentication.",
          "auth/configuration-not-found": "Set up Authentication in Firebase first."
        };
        error.textContent = err.name === "OperationError"
          ? "Your local progress is locked. Use your original Kwatha password."
          : messages[err.code] || (err.code?.startsWith("auth/") ? "Firebase error (" + err.code + ")." : "Couldn’t open your account. Check browser storage.");
        if (firebase?.auth.currentUser) await firebase.logout();
      } finally {
        submit.textContent = signup ? "Sign up" : "Sign in";
        submit.disabled = toggle.disabled = false;
      }
    };
    welcome.classList.add("ready");
  }

  async function start() {
    if (!crypto.subtle) {
      welcome.textContent = "Open Kwatha on localhost or HTTPS to use accounts.";
      return;
    }
    const cached = sessionStorage.getItem(session);
    if (cached) {
      try {
        const { uid, email, raw } = JSON.parse(cached);
        firebase = await firebaseReady;
        if (!uid || firebase?.auth.currentUser?.uid !== uid) throw new Error("Sign in required");
        await firebase.auth.currentUser.getIdToken();
        id = "kwatha.uid." + uid;
        await unlock(email, decode(raw), JSON.parse(localStorage.getItem(id)));
        enter();
        return;
      } catch {
        sessionStorage.removeItem(session);
      }
    }
    if (!sessionStorage.getItem("kwatha.intro") && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      await new Promise(resolve => setTimeout(resolve, 1100));
    sessionStorage.setItem("kwatha.intro", "seen");
    showForm();
  }
  window.addEventListener("pagehide", event => {
    if (event.persisted) document.body.hidden = true;
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
  });
  start().catch(() => { welcome.textContent = "Enable browser storage and reload Kwatha."; });
  return profile;
})();
function save() {
  return account.save();
}
