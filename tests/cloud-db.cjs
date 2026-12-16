// Run from the repository root. See tools/cloud/README.md for dependencies.
const sql = require("node:fs").readFileSync("tools/cloud/migration.sql", "utf8");
const { PGlite } = require("@electric-sql/pglite");
const assert = require("node:assert/strict");
(async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email_confirmed_at timestamptz); create function auth.uid() returns uuid language sql as $$ select current_setting('test.player')::uuid $$;");
    await db.exec(sql);
    const uuid = (n) => "00000000-0000-4000-8000-00000000000" + n;
    await db.exec("insert into auth.users values ('" + uuid(1) + "',now()),('" + uuid(2) + "',now()),('" + uuid(3) + "',null);set role anon;");
    const user = async (n) => db.exec("set role authenticated; set test.player='" + uuid(n) + "';");
    const value = async (q, a = []) => {
      return (await db.query(q, a)).rows[0].v;
    };
    const read = (e = "live") => value("select public.deathroll_read($1) v", [e]);
    const put = (rev, id = "acct_1", e = "live", extra = {}) => value("select public.deathroll_save($1,$2,$3) v", [e, rev, JSON.stringify({ format: "deathroll", version: 1, env: e, runs: {}, character: { id, name: "Raider", ...extra } })]);
    await assert.rejects(read());
    await user(1);
    await assert.rejects(db.query("select * from deathroll_private.characters"));
    assert.equal(await read(), null);
    assert.equal(await put(0), 1);
    assert.equal(await put(0), 0);
    assert.equal(await put(1), 2);
    assert.equal(await put(1), 0);
    assert.equal(await put(2, "acct_2"), 0);
    assert.equal((await read()).revision, 2);
    assert.equal(await read("preview"), null);
    await assert.rejects(put(2, "acct_1", "live", { pinHash: "test" }));
    await user(2);
    assert.equal(await read(), null);
    assert.equal(await put(1), 0);
    assert.equal(await put(0, "acct_2"), 1);
    await user(3);
    await assert.rejects(put(0));
    console.log("PASS: owner isolation, grants, verified email, first link, stale write, wrong character, PIN rejection, preview isolation");
  } finally {
    await db.close();
  }
})();
