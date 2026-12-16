// Run from the repository root. See tools/cloud/README.md for dependencies.
const sql = require("node:fs").readFileSync("tools/cloud/migration.sql", "utf8");
const { PGlite } = require("@electric-sql/pglite");
const assert = require("node:assert/strict");
(async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated;");
    await db.exec(sql);
    await db.exec("set role anon;");
    const A = "0123456789ABCDEF", B = "FEDCBA9876543210", C = "ZZZZZZZZZZZZZZZZ";
    const value = async (q, a = []) => (await db.query(q, a)).rows[0].v;
    const read = (code, e = "live") => value("select public.deathroll_code_read($1,$2) v", [e, code]);
    const put = (code, rev, id = "acct_1", e = "live", extra = {}, env = e) => value("select public.deathroll_code_save($1,$2,$3,$4) v",
      [e, code, rev, JSON.stringify({ format: "deathroll", version: 1, env, runs: {}, character: { id, name: "Raider", ...extra } })]);
    const swap = (from, to) => value("select public.deathroll_code_replace('live',$1,$2) v", [from, to]);
    await assert.rejects(db.query("select * from deathroll_private.saves"));
    await assert.rejects(db.query("select deathroll_private.code_key($1)", [A]));
    assert.equal(await read(A), null);
    assert.equal(await put(A, 1), 0); // nothing to update yet
    assert.equal(await put(A, 0), 1);
    assert.equal(await put(A, 0), 0);
    assert.equal(await put(A, 1), 2);
    assert.equal(await put(A, 1), 0); // out of date
    assert.equal(await put(A, 2, "acct_2"), 0); // different character
    assert.equal((await read(A)).revision, 2);
    assert.equal(await read(B), null);
    assert.equal(await read(A, "preview"), null);
    for (const bad of ["", "short", A.toLowerCase(), A + "0", "0123456789ABCDEO", null]) await assert.rejects(read(bad).then((v) => { if (v === null && bad === null) throw Error("null"); }));
    await assert.rejects(put(A, 2, "acct_1", "live", { pinHash: "x" }));
    await assert.rejects(put(A, 2, "acct_1", "live", {}, "preview"));
    await assert.rejects(put(A, 2, "acct_1", "live", { pad: "x".repeat(270000) }));
    assert.equal(await put(B, 0, "acct_2"), 1);
    await assert.rejects(swap(A, B)); // cannot take over another save
    assert.equal(await swap(C, A.replace("0", "1")), false);
    assert.equal(await swap(A, C), true);
    assert.equal(await read(A), null);
    assert.equal((await read(C)).revision, 2);
    await db.exec("reset role;");
    const raw = JSON.stringify((await db.query("select encode(code_hash,'escape') h, snapshot from deathroll_private.saves")).rows);
    assert(!raw.includes(C) && !raw.includes(B)); // codes are never stored
    await db.exec("insert into deathroll_private.saves select sha256(n::text::bytea),'live',1,'{}' from generate_series(1,200) n; set role anon;");
    await assert.rejects(put("AAAAAAAAAAAAAAAA", 0));
    assert.equal(await put(C, 2), 3); // existing saves keep working when full
    await db.exec("reset role; set role authenticated;");
    await assert.rejects(read(C));
    console.log("PASS: private table, code needed, hashed codes, first link, stale write, wrong character, PIN rejection, size limit, code swap, cap, preview isolation");
  } finally {
    await db.close();
  }
})();
