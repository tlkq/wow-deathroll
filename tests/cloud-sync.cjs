// Run from the repository root. See tools/cloud/README.md for dependencies.
const pw = require("playwright-core"), fs = require("fs"), assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  const db = new PGlite(), errors = [];
  await db.exec("create role anon; create role authenticated;");
  await db.exec(fs.readFileSync("tools/cloud/migration.sql", "utf8"));
  await db.exec("set role anon;");
  const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST,OPTIONS", "Access-Control-Allow-Headers": "apikey,content-type", "Content-Type": "application/json" };
  let down = false;
  async function fake(r, u) {
    if (down) return r.abort();
    const req = r.request(); if (req.method() === "OPTIONS") return r.fulfill({ status: 200, headers, body: "" });
    const a = req.postDataJSON(), fn = u.pathname.split("/").pop();
    const args = fn.endsWith("read") ? [a.p_env, a.p_code] : fn.endsWith("save") ? [a.p_env, a.p_code, a.p_expected, JSON.stringify(a.p_snapshot)] : [a.p_env, a.p_code, a.p_new];
    try {
      const v = (await db.query(`select public.${fn}(${args.map((_, i) => "$" + (i + 1))}) v`, args)).rows[0].v;
      return r.fulfill({ status: 200, headers, body: JSON.stringify(v) });
    } catch (e) { return r.fulfill({ status: 400, headers, body: JSON.stringify({ message: e.message }) }); }
  }
  async function device(hash = "") {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
    p.setDefaultTimeout(6500); p.on("pageerror", (e) => errors.push(e.message));
    await c.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.hostname.endsWith(".supabase.co")) return fake(r, u);
      if (u.hostname !== "localhost") return r.abort();
      const file = "." + u.pathname + (u.pathname.endsWith("/") ? "index.html" : "");
      return fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    await p.goto("https://localhost/preview/" + hash); await p.waitForTimeout(300);
    return p;
  }
  const S = "wow_deathroll_preview_accounts_v1";
  const press = (p, t) => p.getByRole("button", { name: t, exact: true }).filter({ visible: true }).first().click();
  const signup = async (p, n, pin = "") => { if (!(await p.isVisible("#signup-name"))) await p.evaluate(() => document.querySelector("#tab-signup").click()); await p.fill("#signup-name", n); await p.fill("#signup-pin", pin); await p.locator("#form-signup [type=submit]").click(); };
  const acct = (p, k = "raider") => p.evaluate(([s, k]) => JSON.parse(localStorage[s] || "{}")[k], [S, k]);
  const edit = (p, gold) => p.evaluate(([s, g]) => { const a = JSON.parse(localStorage[s]); a.raider.gold = g; localStorage[s] = JSON.stringify(a); }, [S, gold]);
  const account = async (p) => { await p.click("#btn-settings"); await p.click("[data-ptab=account]"); };
  const enter = async (p, code) => { await p.evaluate(() => document.querySelector("#tab-signin").click()); await p.locator(".save-code-input").filter({ visible: true }).first().fill(code); await press(p, "Load character"); };
  const row = async () => { await db.exec("reset role"); const x = (await db.query("select revision, snapshot from deathroll_private.saves order by updated_at desc limit 1")).rows[0]; await db.exec("set role anon"); return x; };
  try {
    const one = await device(); await signup(one, "Raider", "4433"); await account(one);
    await press(one, "Turn on cloud save"); await one.waitForSelector(".save-code");
    const code = await one.innerText(".save-code"); assert.match(code, /^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/);
    assert.equal(Number((await row()).revision), 1); assert(!("pinHash" in (await row()).snapshot.character)); console.log("turned on, code shown");
    if (process.env.SHOT) await one.screenshot({ path: process.env.SHOT + "1.png" });
    await one.click("#sb-gold"); await one.waitForTimeout(1500); assert.equal((await row()).snapshot.character.gold, 2000); console.log("saves by itself");
    await one.click("#btn-done-profile");

    const two = await device(); await enter(two, "nope"); await two.getByText("16 letters and numbers").waitFor();
    await enter(two, "ZZZZ-ZZZZ-ZZZZ-ZZZZ"); await two.getByText("No character uses that code").waitFor();
    await enter(two, code.toLowerCase()); if (process.env.SHOT) { await two.waitForTimeout(400); await two.screenshot({ path: process.env.SHOT + "2.png" }); }
    await press(two, "Load on this device"); await two.waitForSelector("#view-lobby:not([hidden])"); assert.equal((await acct(two)).gold, 2000); console.log("loaded with a code");

    const three = await device(); await signup(three, "Raider"); const other = (await acct(three)).id;
    await three.evaluate((h) => { location.hash = h; }, "save=" + code); await three.getByText("kept and renamed").waitFor(); await press(three, "Load on this device"); await three.waitForTimeout(500);
    assert.equal((await acct(three)).gold, 2000); assert.equal((await acct(three, "raider 2")).id, other); assert(!three.url().includes("save=")); console.log("private link works, same-name character kept");

    await account(two); await two.click("#sb-gold"); await two.waitForTimeout(1500); await two.click("#btn-done-profile");
    await one.evaluate(() => window.dispatchEvent(new Event("online"))); await one.waitForTimeout(900);
    assert.equal((await acct(one)).gold, (await acct(two)).gold); assert((await acct(one)).pinHash); console.log("other device catches up, PIN kept");

    // a new day resets the contracts on both devices; that alone is never a conflict
    await account(two); await two.click("#sb-gold"); await two.waitForTimeout(1500); await two.click("#btn-done-profile");
    await one.evaluate((s) => { const a = JSON.parse(localStorage[s]); a.raider.bounties = null; a.raider.bountyStreak = 0; localStorage[s] = JSON.stringify(a); }, S);
    await one.evaluate(() => window.dispatchEvent(new Event("online"))); await one.waitForTimeout(900);
    assert.equal(await one.locator("dialog[open]").count(), 0); assert.equal((await acct(one)).gold, (await acct(two)).gold); console.log("new day is not a conflict");

    // played on both before syncing
    const rev = Number((await row()).revision); await account(two); await two.click("#sb-gold"); await two.waitForTimeout(1500); await two.click("#btn-done-profile"); assert.equal(Number((await row()).revision), rev + 1);
    const cloud = (await acct(two)).gold; await edit(one, 77777); await one.evaluate(() => window.dispatchEvent(new Event("online"))); await one.getByText("Which progress do you want?").waitFor();
    if (process.env.SHOT) await one.screenshot({ path: process.env.SHOT + "3.png" });
    assert.equal((await row()).snapshot.character.gold, cloud); assert.equal((await acct(one)).gold, 77777);
    await press(one, "Use the cloud save"); await one.waitForTimeout(600); assert.equal((await acct(one)).gold, cloud);
    assert.equal(await one.evaluate((s) => JSON.parse(localStorage[s + ":recovery:raider"]).character.gold, S), 77777); console.log("real conflict asks, other copy kept");
    await account(two); await two.click("#sb-gold"); await two.waitForTimeout(1500); await two.click("#btn-done-profile");
    await edit(one, 88888); await one.evaluate(() => window.dispatchEvent(new Event("online"))); await press(one, "Use this device’s save"); await one.waitForTimeout(600);
    assert.equal((await row()).snapshot.character.gold, 88888); console.log("can keep this device instead");

    // offline
    down = true; await account(one); await one.click("#sb-gold"); await one.waitForTimeout(1500); await one.getByText("safe on this device").first().waitFor(); const off = (await acct(one)).gold;
    down = false; await one.evaluate(() => window.dispatchEvent(new Event("online"))); await one.waitForTimeout(1500); assert.equal((await row()).snapshot.character.gold, off); console.log("offline progress syncs later");

    // replace the code
    await press(one, "Get a new code"); await press(one, "Replace the code"); await one.waitForSelector(".save-code"); const fresh = await one.innerText(".save-code"); assert.notEqual(fresh, code);
    await two.evaluate(() => window.dispatchEvent(new Event("online"))); await two.getByText("This save code was replaced").first().waitFor({ state: "attached" });
    await account(two); await two.locator("#profile-tab-body .save-code-input").fill(fresh); await press(two, "Use new code"); await two.waitForTimeout(700);
    if (await two.getByText("Which progress do you want?").count()) await press(two, "Use the cloud save"); await two.waitForTimeout(500);
    assert.equal((await acct(two)).gold, off); const four = await device("#save=" + code); await four.getByText("No character uses that code").first().waitFor(); console.log("old code stops working");

    // a Gauntlet run moves with the character
    await one.click("#btn-done-profile"); await one.evaluate(() => document.querySelector("#btn-start-gauntlet").click()); await one.waitForTimeout(400);
    for (let i = 0; i < 4 && await one.isVisible("#btn-skip-draft"); i++) { await one.click("#btn-skip-draft"); await one.waitForTimeout(250); }
    await one.click("#btn-leave"); await one.waitForTimeout(1500); assert((await row()).snapshot.runs.tier);
    await two.reload(); await two.waitForTimeout(1500); assert(await two.evaluate(() => !!localStorage["wow_deathroll_preview_run_v1:raider:tier"])); console.log("run moves across");
    assert.deepEqual(errors, []);
  } catch (e) { console.log(e.stack.slice(0, 900)); process.exitCode = 1; }
  finally { console.log("page errors", errors); await b.close(); await db.close(); }
})();
