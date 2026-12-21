const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const { createVerifier } = require("./verification");
initializeApp();

const apiKey = defineSecret("RESEND_API_KEY");
const signingKey = defineSecret("KWATHA_CODE_KEY");
const sender = defineString("KWATHA_FROM", { description: "Verified Resend sender email address" });

async function deliver(email, code) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey.value(), "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Kwatha <" + sender.value() + ">",
      to: [email],
      subject: "Verify your Kwatha email",
      text: "Welcome to Kwatha!\n\nYour verification code is " + code +
        ".\n\nEnter it in Kwatha within 10 minutes. Don’t share this code. If you didn’t request it, you can ignore this email."
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Email delivery unavailable");
}

exports.kwathaEmailCode = onCall({
  region: "us-central1", secrets: [apiKey, signingKey], maxInstances: 5
}, async request => {
  const identity = request.auth;
  if (!identity || identity.token.firebase?.sign_in_provider !== "password") {
    throw new HttpsError("unauthenticated", "Sign in again.");
  }
  try {
    const verify = createVerifier({ auth: getAuth(), db: getFirestore(), secret: signingKey.value(), deliver });
    return await verify({
      uid: identity.uid, email: identity.token.email, ip: request.rawRequest.ip || "unknown",
      action: request.data?.action, code: request.data?.code
    });
  } catch {
    throw new HttpsError("unavailable", "Verification temporarily unavailable.");
  }
});
