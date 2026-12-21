# Enable Kwatha signup emails

Deploy the backend to enable six-digit codes. If the callable fails, users can request a Firebase Authentication verification link, open the email, then return to Kwatha and select “I’ve verified my email”. This fallback requires no Resend credentials. The app reloads the Firebase user to confirm verification. Keep mail credentials out of the web app.

## One-time setup

1. In [Firebase Console](https://console.firebase.google.com/project/kwatha-ht/overview), use project `kwatha-ht`. Confirm Email/Password Authentication, billing for Cloud Functions (Blaze), and a default Firestore database in production mode. Cloud resources can incur charges.
2. Keep `_kwathaEmailVerification` inaccessible to client reads and writes. The function accesses it using the Admin SDK. Audit existing wildcard rules, since any matching allow rule grants access. Do not replace unrelated production rules. For a new database the default production deny rules are sufficient. Configure Firestore TTL for the `deleteAt` field of this collection group to clean up old records. Code expiry is checked separately.
3. In [Resend](https://resend.com/domains), verify a sending domain you control. Create a sending-only key for that domain. Choose a sender such as `verify@your-verified-domain`. A personal Gmail address or a Formspree inbox is not a verified sending domain.
4. From the Kwatha project root, use the Firebase CLI with an authorized account. Store secrets at the interactive prompts. For KWATHA_CODE_KEY generate a new random 32-byte secret with a password manager. Keep both secrets out of chat, HTML, source control and static hosting.

```powershell
npm.cmd ci --prefix functions
npm.cmd test --prefix functions
npx.cmd firebase-tools login
npx.cmd firebase-tools functions:secrets:set RESEND_API_KEY --project kwatha-ht
npx.cmd firebase-tools functions:secrets:set KWATHA_CODE_KEY --project kwatha-ht
npx.cmd firebase-tools deploy --only functions:kwatha-email --project kwatha-ht
```

Enter the verified sender address when the CLI prompts for `KWATHA_FROM`. The function name is `kwathaEmailCode`, codebase `kwatha-email`, region `us-central1`. If using a restricted service account, ensure it can read and update Firebase Auth users, access Firestore and read the two bound secrets. The callable requires an authenticated email/password user.

5. The default client sends Firebase verification links directly. After successful deployment, set `emailCodesEnabled: true` in `js/firebase.js` to switch to six-digit codes. Publish only the client HTML files and the css, js and assets directories. Do not publish the functions directory. Use HTTPS or localhost.
6. With a test inbox you own, register a new email address. Verify one automatic email arrives. Enter its six digits, including any leading zero. Check the user's verified flag in Firebase Authentication. No journal data or password is sent to the email provider.

## Behavior

Codes expire after 10 minutes. A new request replaces the previous code. Resends are limited to one per minute, five per address per hour and 25 per network address per hour. Five incorrect entries invalidate the challenge. A delivery failure does not create a local profile. Use Sign in with the same email and password to retry without creating a second Firebase user.

Previously saved Firebase profiles can still sign in on their original browser. Unverified accounts without a local profile must verify. For protected cloud resources enforce verified email in the backend or service rules. The local UI alone does not restrict other Firebase services.

[Firebase callable functions](https://firebase.google.com/docs/functions/callable) · [Secret management](https://firebase.google.com/docs/functions/config-env) · [Firestore TTL](https://firebase.google.com/docs/firestore/ttl) · [Resend email API](https://resend.com/docs/api-reference/emails/send-email)
