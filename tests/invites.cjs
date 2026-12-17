// Two isolated browsers, with separate simulated MQTT relays and no shared tab channel.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const peers = new Map(), errors = [];
  let asleep = null;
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
      if (name === 'Hostman' && relay.includes('emqx')) { ws.close(); return; }
      ws.onClose(() => peers.delete(ws));
      ws.onMessage(buf => {
        if (ws === asleep) return;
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
            if (other !== asleep && other !== ws && info.relay === relay) other.send(packet);
          }
        }
        if (type === 12) ws.send(Buffer.from([208, 0]));
      });
    });
    await p.goto('https://localhost/');
    await p.fill('#signup-name', name);
    await p.click('#form-signup [type=submit]');
    await p.click('#mode-tab-table');
    await p.click('#rule-classic');
    return p;
  }
  try {
    const host = await player('Hostman'), guest = await player('Guestman');
    await host.click('#btn-create-room');
    const code = await host.innerText('#room-code-badge');
    await guest.goto('https://localhost/?code=' + code);
    await guest.click('#btn-join-invite');
    await guest.waitForSelector('#view-table .seat .cc-name:text("Hostman")');
    await host.waitForSelector('#view-table .seat .cc-name:text("Guestman")');
    // Every player stays on both relays, so the guest finds the host on whichever relay works.
    assert.equal(await host.locator('#view-table .seat').count(), 2);
    // A suspended host can still have an apparently open WebSocket.
    asleep = [...peers].find(([, info]) => info.name === 'Hostman')[0];
    await host.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const third = await player('Thirdman');
    await third.goto('https://localhost/?code=' + code + '&b=1');
    await third.click('#btn-join-invite');
    await host.waitForSelector('#view-table .seat .cc-name:text("Thirdman")');
    await third.waitForSelector('#view-table .seat .cc-name:text("Hostman")');
    assert.equal(await host.locator('#view-table .seat').count(), 3);
    assert.deepEqual(errors, []);
    console.log('Stale invite recovered on the host relay with two separate browser contexts.');
  } finally { await browser.close(); }
})();
