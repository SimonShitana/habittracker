const test = require("node:test");
const assert = require("node:assert/strict");
const { createVerifier } = require("./verification");

function setup() {
  let time = Date.now();
  const records = new Map(), messages = [];
  const user = { email: "ada@example.org", emailVerified: false };
  const db = {
    collection: () => ({ doc: k => k }),
    runTransaction: fn => fn({
      get: k => ({ data: () => records.get(k) }),
      set: (k,v) => records.set(k,v),
      update: (k,v) => records.set(k,{...records.get(k),...v})
    })
  };
  const auth = {
    getUser: async () => user,
    updateUser: async (uid, patch) => Object.assign(user,patch)
  };
  const verify = createVerifier({ db, auth, secret: "test-only",
    deliver: async (email,code) => messages.push({email,code}), clock: () => time });
  return { user, records, messages, advance: ms => time += ms,
    call: (action,code,email=user.email) => verify({uid:"test",ip:"localhost",email,action,code}) };
}
test("delivery to authenticated address, single use, no plaintext in challenge",async () => {
  const f = setup();
  assert.equal((await f.call("send",null,"wrong@example.org")).status,"unauthorized");
  assert.equal((await f.call("send")).status,"sent");
  const {email,code} = f.messages[0];
  assert.equal(email,f.user.email);
  assert.match(code,/^[0-9]{6}$/);
  assert.ok([...f.records.values()].every(row=>!Object.values(row).includes(code)));
  assert.equal((await f.call("check",code)).status,"verified");
  assert.ok(f.user.emailVerified);
  f.user.emailVerified=false;
  assert.equal((await f.call("check",code)).status,"expired");
});
test("expiry, resend cooldown, attempts, hourly quota",async () => {
  const f=setup();
  await f.call("send");
  assert.equal((await f.call("send")).retryAfter,60);
  f.advance(600001);
  assert.equal((await f.call("check",f.messages[0].code)).status,"expired");
  await f.call("send");
  const wrong=f.messages[1].code==="000000"?"000001":"000000";
  for(let i=0;i<5;i++) assert.equal((await f.call("check",wrong)).status,i===4?"locked":"invalid");
  assert.equal((await f.call("check",f.messages[1].code)).status,"locked");
  for(let i=0;i<3;i++) { f.advance(61000); await f.call("send"); }
  f.advance(61000);
  assert.equal((await f.call("send")).status,"wait");
  assert.equal(f.messages.length,5);
  assert.equal(f.user.emailVerified,false);
});
