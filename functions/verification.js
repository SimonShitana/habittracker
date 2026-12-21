const { randomInt, randomUUID, createHmac, timingSafeEqual } = require("node:crypto");

const minute = 60000;
function createVerifier({ auth, db, deliver, secret, clock = Date.now }) {
  const sign = (...values) => createHmac("sha256", secret).update(JSON.stringify(values)).digest();
  const ref = (...values) => db.collection("_kwathaEmailVerification").doc(sign(...values).toString("hex"));

  return async function verify({ uid, email, ip, code, action }) {
    const account = await auth.getUser(uid);
    if (account.disabled || !email || account.email !== email) return { status: "unauthorized" };
    if (account.emailVerified) return { status: "verified" };
    const key = ref("address", email.toLowerCase());
    if (action === "send") {
      const network = ref("network", ip);
      const challenge = randomUUID();
      const digits = String(randomInt(1000000)).padStart(6, "0");
      const digest = sign(uid, email, challenge, digits).toString("hex");
      const result = await db.runTransaction(async tx => {
        const [a,b] = await Promise.all([tx.get(key),tx.get(network)]);
        const last = a.data() || {}, net = b.data() || {};
        const time = clock();
        const recent = doc => (doc.times || []).filter(t => t > time - 60 * minute);
        const sends = recent(last), requests = recent(net);
        const wait = Math.max((last.sentAt || 0) + minute,
          sends.length >= 5 ? sends[0] + 60 * minute : 0,
          requests.length >= 25 ? requests[0] + 60 * minute : 0) - time;
        if (wait > 0) return { status: "wait", retryAfter: Math.ceil(wait / 1000) };
        const deleteAt = new Date(time + 2 * 60 * minute);
        tx.set(network, { times: [...requests,time], deleteAt });
        tx.set(key, { challenge, digest, attempts: 0, sentAt: time,
          times: [...sends,time], expires: time + 10 * minute, deleteAt });
        return { status: "sent", retryAfter: 60 };
      });
      if (result.status === "sent") await deliver(email, digits);
      return result;
    }
    if (action !== "check" || typeof code !== "string" || !/^[0-9]{6}$/.test(code)) return { status: "invalid" };
    const status = await db.runTransaction(async tx => {
      const row = (await tx.get(key)).data();
      if (!row || row.expires <= clock() || row.used) return "expired";
      if (row.attempts >= 5) return "locked";
      const expected = sign(uid, email, row.challenge, code);
      if (!timingSafeEqual(expected, Buffer.from(row.digest, "hex"))) {
        tx.update(key, { attempts: row.attempts + 1 });
        return row.attempts === 4 ? "locked" : "invalid";
      }
      tx.update(key, { used: true, digest: "" });
      return "accepted";
    });
    if (status !== "accepted") return { status };
    const current = await auth.getUser(uid);
    if (current.email !== email || current.disabled) return { status: "unauthorized" };
    await auth.updateUser(uid, { emailVerified: true });
    return { status: "verified" };
  };
}
module.exports = { createVerifier };
