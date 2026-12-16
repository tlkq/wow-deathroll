// Run from the repository root. See tools/cloud/README.md for dependencies.
const pw = require("playwright-core"), fs = require("fs");
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  const { PGlite } = require("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email_confirmed_at timestamptz); create function auth.uid() returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$; insert into auth.users values(auth.uid(),now());");
  await db.exec(fs.readFileSync("tools/cloud/migration.sql", "utf8"));
  await db.exec("set role authenticated;");
  const errors = [];
  let row = null;
  const headers = { "Access-Control-Allow-Origin": "https://localhost", "Access-Control-Allow-Methods": "POST,GET,OPTIONS", "Access-Control-Allow-Headers": "authorization,apikey,x-client-info,content-type,x-supabase-api-version", "Content-Type": "application/json" };
  const token = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const user = { id: "test-identity", email: "raider@example.invalid", aud: "authenticated", app_metadata: {}, user_metadata: {} };
  const login = { user, access_token: token({ alg: "HS256" }) + "." + token({ sub: user.id, exp: Math.floor(Date.now() / 1e3) + 3600 }) + ".abcdef", refresh_token: "test-only", expires_in: 3600, token_type: "bearer" };
  async function fake(r, u) {
    const req = r.request(), path = u.pathname;
    const send = (body) => r.fulfill({ status: 200, headers, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS" || path.endsWith("/otp") || path.endsWith("/logout")) return send({});
    if (path.endsWith("/verify") || path.endsWith("/token")) return send(login);
    if (path.endsWith("/user")) return send(user);
    if (path.endsWith("deathroll_read")) {
      const { p_env } = req.postDataJSON();
      return send((await db.query("select public.deathroll_read($1) as value", [p_env])).rows[0].value);
    }
    if (path.endsWith("deathroll_save")) {
      const { p_expected, p_snapshot } = req.postDataJSON();
      const { p_env } = req.postDataJSON();
      const result = await db.query("select public.deathroll_save($1,$2,$3) as value", [p_env, p_expected, JSON.stringify(p_snapshot)]);
      row = (await db.query("select public.deathroll_read($1) as value", [p_env])).rows[0].value;
      return send(result.rows[0].value);
    }
    return r.abort();
  }
  async function page(prefix = "") {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) => {
      let u = new URL(r.request().url());
      if (u.hostname === "mock.supabase.co") return fake(r, u);
      if (u.pathname.endsWith("/cloud-config.js")) return r.fulfill({ contentType: "application/javascript", body: "window.DR_CLOUD_CONFIG={url:'https://mock.supabase.co',key:'sb_publishable_dummy'}" });
      if (u.hostname !== "localhost") return r.abort();
      let file = "." + u.pathname + (u.pathname.endsWith("/") ? "index.html" : "");
      return fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    await p.goto("https://localhost/preview/");
    await p.waitForFunction(() => !!window.DRAuth);
    return p;
  }
  const click = async (p, sel) => p.locator(sel).first().click(), signup = async (p, n, pin = "") => {
    await p.fill("#signup-name", n);
    await p.fill("#signup-pin", pin);
    await click(p, "#form-signup [type=submit]");
  };
  try {
    const assert = require("node:assert/strict");
    const button = (p, t) => p.getByRole("button", { name: t, exact: true }).click();
    async function verify(p) {
      await p.getByPlaceholder("Email address").filter({ visible: true }).fill(user.email);
      await button(p, "Send sign-in code");
      await p.getByPlaceholder("Email code").filter({ visible: true }).fill("123456");
      await button(p, "Verify code");
    }
    const acct = (p) => p.evaluate(() => JSON.parse(localStorage.wow_deathroll_preview_accounts_v1).raider);
    const profile = async (p) => {
      await click(p, "#btn-open-profile");
      await click(p, "[data-ptab=account]");
    };
    const one = await page();
    await signup(one, "Raider", "4433");
    await profile(one);
    await verify(one);
    await button(one, "Link or review saves");
    await button(one, "Link this character");
    await one.waitForTimeout(350);
    assert.equal(row.revision, 1);
    assert(!("pinHash" in row.snapshot.character));
    console.log("linked phone");
    await click(one, "#sb-gold");
    await one.waitForTimeout(1400);
    assert.equal(row.snapshot.character.gold, 2e3);
    console.log("auto sync", row.revision);
    const two = await page();
    await click(two, "#tab-signin");
    await verify(two);
    await button(two, "Load cloud character");
    await button(two, "Restore on this device");
    await two.waitForSelector("#view-lobby:not([hidden])");
    assert.equal((await acct(two)).gold, 2e3);
    console.log("second device restored");
    await two.reload();
    await profile(two);
    await two.getByRole("button", { name: "Sync now" }).waitFor();
    console.log("session persisted");
    await click(one, "#sb-gold");
    await one.waitForTimeout(1400);
    const original = (await acct(one)).gold;
    assert(original > 2e3);
    assert.equal(row.snapshot.character.gold, original);
    await click(two, "#sb-gold-50k");
    await two.waitForTimeout(1500);
    assert.equal(row.snapshot.character.gold, original);
    assert.equal((await acct(two)).gold, 52e3);
    console.log("conflict guarded");
    await button(two, "Link or review saves");
    await button(two, "Use cloud and keep a recovery copy");
    await two.waitForTimeout(350);
    assert.equal((await acct(two)).gold, original);
    assert.equal(await two.evaluate(() => JSON.parse(localStorage["wow_deathroll_preview_accounts_v1:recovery:raider"]).character.gold), 52e3);
    console.log("conflict resolved with rollback copy");
    await click(two, "#btn-open-profile");
    await click(two, "[data-ptab=account]");
    await click(two, "#sb-gold");
    await two.waitForTimeout(1500);
    const next = (await acct(two)).gold;
    assert.equal(row.snapshot.character.gold, next);
    await click(one, "#btn-close-profile");
    await one.evaluate(() => window.dispatchEvent(new Event("online")));
    await one.waitForTimeout(1200);
    assert.equal((await acct(one)).gold, next);
    assert((await acct(one)).pinHash);
    console.log("automatic pull and PIN protection");
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(e.stack.slice(0, 500));
    process.exitCode = 1;
  } finally {
    console.log("page errors", errors);
    await b.close();
    await db.close();
  }
})();
