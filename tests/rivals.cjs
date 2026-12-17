// Three isolated browsers, with separate simulated MQTT relays and no shared tab channel.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');

function testDuelBadges() {
  const window = {};
  require('node:vm').runInNewContext(fs.readFileSync('preview/rivals.js', 'utf8'), { window });
  const acct = {};
  const players = ['a','b'].map(id => ({ id, name:id, rivalId:'rv_' + id.repeat(16) }));
  for (let i = 1; i <= 100; i++) {
    const win = i <= 50;
    const round = { id:String(i), finished:true, loserId:win ? 'b' : 'a', winnerIds:[win ? 'a' : 'b'] };
    window.DR_RIVALS.record(acct, { players, round }, players[0], 1000);
  }
  const [r] = acct.rivals;
  assert.equal(r.w, 50);
  assert.equal(r.l, 50);
  assert.equal(r.w3 + r.l3, 0);
  assert.equal(r.earned, 31);
}
testDuelBadges();

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const peers = new Map(), errors = [];

  async function player(name) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', r => {
      const u = new URL(r.request().url());
      const file = '.' + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : '');
      return u.hostname === 'localhost' && fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    await p.routeWebSocket('**/*', ws => {
      const relay = new URL(ws.url()).hostname;

      ws.onClose(() => peers.delete(ws));
      ws.onMessage(buf => {
        const type = buf[0] >> 4;
        if (type === 1) ws.send(Buffer.from([32, 2, 0, 0]));
        if (type === 8) {
          peers.set(ws, { relay, name });
          ws.send(Buffer.from([144, 4, 0, 1, 0, 0]));
        }
        if (type === 3) {
          const packet = Buffer.from(buf);
          packet[0] = 48;
          for (const [other, info] of peers) {
            if (other !== ws && info.relay === relay) other.send(packet);
          }
        }
        if (type === 12) ws.send(Buffer.from([208, 0]));
      });
    });
    await p.addInitScript(() => { localStorage.wow_deathroll_preview_motion_v1 = 'off'; });
    await p.goto('https://localhost/preview/');
    await p.fill('#signup-name', name);
    await p.click('#form-signup [type=submit]');
    await p.click('#mode-tab-table');
    await p.click('#rule-classic');
    return p;
  }
  try {
    const pages = await Promise.all(['Hostman','Guestman','Thirdman'].map(player));
    const [host, guest, third] = pages;
    await host.click('#btn-create-room');
    const code = await host.innerText('#room-code-badge');
    for (const p of [guest,third]) {
      await p.goto('https://localhost/preview/?code=' + code);
      await p.click('#btn-join-invite');
      await p.waitForSelector('#view-table .seat .cc-name:text("Hostman")');
    }
    await host.waitForSelector('#view-table .seat .cc-name:text("Thirdman")');
    await host.evaluate(() => {
      const original = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 ? a.fill(0) : original(a);
    });
    await host.click('#btn-roll');
    const account = () => Object.values(JSON.parse(localStorage.wow_deathroll_preview_accounts_v1))[0];
    for (const p of pages) {
      await p.waitForFunction(() => Object.values(JSON.parse(localStorage.wow_deathroll_preview_accounts_v1))[0].roundsPlayed === 1);
      const a = await p.evaluate(account);
      assert.equal(a.losses, p === host ? 1 : 0);
      assert.equal(a.wins, p === host ? 0 : 1);
      assert.equal(a.rivals.length, 2);
      for (const r of a.rivals) {
        assert.equal(r.games, 1);
        assert.equal(r.l, p === host ? 1 : 0);
        assert.equal(r.w, r.name === 'Hostman' ? 1 : 0);
        assert.equal(r.w3, r.w);
        assert.equal(r.l3, r.l);
        assert.equal(r.streak, r.w - r.l);
        assert.equal(r.paid, r.l * 100);
        assert.equal(r.taken, r.w * 100);
      }
    }
    await host.locator('.seat[data-rival]').first().evaluate(el => el.click());
    await host.waitForSelector('.rival-entry[open]');
    await host.reload();
    await host.waitForSelector('#view-table .seat .cc-name:text("Guestman")');
    const saved = await host.evaluate(account);
    assert.equal(saved.losses, 1);
    assert.equal(saved.roundsPlayed, 1);
    assert.deepEqual(saved.rivals.map(r => r.l), [1,1]);
    assert.deepEqual(errors, []);
    console.log('3P settlement, rivalry details and reload passed');
  } catch (e) { console.error(errors); throw e; }
  finally { await browser.close(); }
})();
