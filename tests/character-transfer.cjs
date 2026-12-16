// Run from the repository root. See tools/cloud/README.md for dependencies.
const pw = require("playwright-core"), fs = require("fs");
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  const errors = [];
  async function page(prefix = "") {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    p.setDefaultTimeout(1e4);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) => {
      let u = new URL(r.request().url());
      if (u.hostname !== "localhost") return r.abort();
      let file = "." + u.pathname + (u.pathname.endsWith("/") ? "index.html" : "");
      return fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    await p.goto("https://localhost/" + prefix);
    return p;
  }
  const click = async (p, sel) => p.locator(sel).first().click(), signup = async (p, n, pin = "") => {
    await p.fill("#signup-name", n);
    await p.fill("#signup-pin", pin);
    await click(p, "#form-signup [type=submit]");
  };
  try {
    const assert = require("assert/strict"), open = async (p) => {
      await click(p, "#btn-open-profile");
      await click(p, "[data-ptab=account]");
    };
    const read = (p) => p.evaluate(() => JSON.parse(localStorage.wow_deathroll_accounts_v1 || "{}"));
    async function get(p) {
      let event = p.waitForEvent("download");
      await click(p, "[data-export]");
      let dl = await event;
      return fs.readFileSync(await dl.path(), "utf8");
    }
    async function put(p, txt) {
      await p.locator("input[type=file]:visible,section.acct-section:visible input[type=file]").first().setInputFiles({ name: "save.json", mimeType: "application/json", buffer: Buffer.from(txt) });
      await p.waitForTimeout(180);
    }
    const a = await page();
    await signup(a, "Raider", "4321");
    await click(a, "#btn-start-gauntlet");
    await click(a, ".draft-card");
    await click(a, ".draft-card");
    await a.waitForTimeout(200);
    await click(a, "#btn-leave");
    await open(a);
    const file = await get(a), obj = JSON.parse(file);
    assert(!file.includes("pinHash"));
    assert(obj.data.runs.tier);
    console.log("export", file.length, obj.data.character.name);
    const z = await page();
    await click(z, "#tab-signin");
    await put(z, file.replace('"gold":1000', '"gold":9000'));
    assert.equal(Object.keys(await read(z)).length, 0);
    console.log("corruption check", await z.locator(".acct-section [role=status]").first().innerText());
    await put(z, file);
    await click(z, "[data-apply]");
    assert.equal((await read(z)).raider.id, obj.data.character.id);
    assert.equal((await read(z)).raider.pinHash, "");
    console.log(await z.locator("#btn-start-gauntlet").innerText());
    await click(z, "#btn-start-gauntlet");
    await z.waitForSelector("#view-table:not([hidden])");
    console.log("run resumed");
    await z.locator(".ach-toast").first().waitFor({ state: "hidden" });
    await click(z, "#btn-leave");
    await open(z);
    await put(z, file);
    await click(z, "[data-apply]");
    await open(z);
    await click(z, "[data-undo]");
    await click(z, "[data-apply]");
    console.log("rollback passed");
    const c = await page();
    await signup(c, "Raider");
    await open(c);
    await put(c, file);
    assert.equal(await c.locator("[data-apply]").count(), 0);
    assert.notEqual((await read(c)).raider.id, obj.data.character.id);
    console.log("same-name collision blocked");
    const v = await page("preview/");
    await click(v, "#tab-signin");
    await put(v, file);
    assert.equal(await v.locator("[data-apply]").count(), 0);
    console.log("environment mismatch blocked");
    await put(a, file);
    await click(a, "[data-apply]");
    assert((await read(a)).raider.pinHash);
    console.log("PIN retained");
    assert.deepEqual(errors, []);
    await open(a);
    const first = await get(a);
    await click(a, "#btn-close-profile");
    await click(a, "#btn-start-daily");
    await a.waitForTimeout(400);
    for (let i = 0; i < 5 && await a.locator("#modal-draft[open]").count(); i++) {
      await click(a, ".draft-card");
      await a.waitForTimeout(240);
    }
    await click(a, "#btn-leave");
    await open(a);
    let both = await get(a);
    assert.deepEqual(Object.keys(JSON.parse(both).data.runs), ["tier", "daily"]);
    console.log("both slots exported");
    await put(a, first);
    const prior = await a.evaluate(() => JSON.stringify({ ...localStorage }));
    await a.evaluate(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k, v2) {
        if (k === "wow_deathroll_accounts_v1") {
          Storage.prototype.setItem = orig;
          throw new Error("Quota");
        }
        return orig.call(this, k, v2);
      };
    });
    await click(a, "[data-apply]");
    assert.deepEqual(JSON.parse(prior), await a.evaluate(() => ({ ...localStorage })));
    console.log("failed write rolled back");
  } catch (e) {
    console.log(e.stack.slice(0, 500));
    process.exitCode = 1;
  } finally {
    console.log("page errors", errors);
    await b.close();
  }
})();
