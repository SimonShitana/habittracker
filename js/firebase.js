const firebaseReady = (async () => {
  const sdk = "https://www.gstatic.com/firebasejs/13.5.1/";
  const [{ initializeApp }, authSdk] = await Promise.all([
    import(sdk + "firebase-app.js"),
    import(sdk + "firebase-auth.js")
  ]);
  const app = initializeApp({
    apiKey: "AIzaSyBJE3K9RJOOlhumRBt0PAqdmRF5EEUkce0",
    authDomain: "kwatha-ht.firebaseapp.com",
    projectId: "kwatha-ht",
    storageBucket: "kwatha-ht.firebasestorage.app",
    messagingSenderId: "654385581088",
    appId: "1:654385581088:web:e6a6a7efd352e7f7e40045",
    measurementId: "G-8HVXQBZ53W"
  });

  // Analytics is optional and must never block sign-in.
  if (location.protocol !== "file:") {
    import(sdk + "firebase-analytics.js").then(async analytics => {
      if (await analytics.isSupported()) analytics.getAnalytics(app);
    }).catch(() => console.warn("Firebase Analytics unavailable."));
  }

  const auth = authSdk.initializeAuth(app, {
    persistence: authSdk.browserSessionPersistence
  });
  await auth.authStateReady();
  return {
    auth,
    // Enable only after deploying kwathaEmailCode (see functions/README.md).
    emailCodesEnabled: false,
    sendVerificationLink: user => authSdk.sendEmailVerification(user),
    async checkVerificationLink(user) {
      await user.reload();
      if (!user.emailVerified || auth.currentUser?.uid !== user.uid) return false;
      await user.getIdToken(true);
      return true;
    },
    async emailCode(user, action, code) {
      const sdkFunctions = await import(sdk + "firebase-functions.js");
      const functions = sdkFunctions.getFunctions(app, "us-central1");
      const call = sdkFunctions.httpsCallable(functions, "kwathaEmailCode", { timeout: 20000 });
      const { data } = await call(action === "send" ? { action } : { action, code });
      if (data.status === "verified") {
        await user.reload();
        if (!user.emailVerified || auth.currentUser?.uid !== user.uid) throw Error("Verification pending");
        await user.getIdToken(true);
      }
      return data;
    },
    async authenticate(create, email, password, name) {
      const action = create ? authSdk.createUserWithEmailAndPassword : authSdk.signInWithEmailAndPassword;
      const { user } = await action(auth, email, password);
      if (create) {
        await authSdk.updateProfile(user, { displayName: name })
          .catch(() => console.warn("Display name saved locally only."));
      }
      return user;
    },
    logout: () => authSdk.signOut(auth)
  };
})().catch(() => null);
