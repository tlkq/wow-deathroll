// Run from the repository root with CHROME_PATH and playwright-core.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    for (const prefix of ['', 'preview/']) {
      const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
      const errors = [];
      p.setDefaultTimeout(6000);
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/*', route => {
        const u = new URL(route.request().url());
        const file = '.' + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : '');
        return u.hostname === 'localhost' && fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
      });
      await p.addInitScript(() => {
        window.buses = [];
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (node, ...args) {
          if (node === this.context.destination) window.buses.push(this);
          return connect.call(this, node, ...args);
        };
      });
      await p.goto('https://localhost/' + prefix);
      await p.fill('#signup-name', 'TavernTester');
      await p.click('#form-signup [type=submit]');
      const open = async () => {
        await p.click('#btn-open-profile');
        await p.click('[data-ptab=settings]');
      };
      await p.click('#btn-settings');
      assert.ok(await p.locator('[data-ptab=settings]').evaluate(tab => {
        const rect = tab.getBoundingClientRect(), strip = tab.parentElement.getBoundingClientRect();
        return tab.matches(':last-child.is-active') && rect.left >= strip.left - 1 && rect.right <= strip.right + 1;
      }));
      for (const width of [355, 1280, 360]) {
        await p.setViewportSize({ width, height: 780 });
        assert.ok(await p.locator('.topbar').evaluate(bar => bar.scrollWidth <= bar.clientWidth + 1));
      }
      assert.equal(await p.inputValue('[data-volume=ambience]'), prefix ? '35' : '0');
      assert.equal(await p.inputValue('#preview-motion'), prefix ? 'on' : 'device');
      await p.selectOption('#settings-theme', 'dark');
      await p.selectOption('#preview-motion', 'off');
      await p.selectOption('#preview-dice-style', 'classic');
      await p.fill('[data-volume=effects]', '35');
      await p.fill('[data-volume=ambience]', '20');
      await p.check('[data-setting=turnAlerts]');
      assert.ok(await p.evaluate(() => {
        const box = document.querySelector('#profile-tab-body');
        return box.scrollWidth <= box.clientWidth + 1;
      }));
      await p.click('#btn-close-profile');
      const levels = (a, b) => p.waitForFunction(([a,b]) => buses.length === 2 &&
        Math.abs(buses[0].gain.value - a) < .01 && Math.abs(buses[1].gain.value - b) < .01, [a,b]);
      await levels(.35, .2);
      await p.click('#btn-sound');
      await levels(0, 0);
      await p.reload();
      await open();
      assert.equal(await p.inputValue('#settings-theme'), 'dark');
      assert.equal(await p.inputValue('#preview-motion'), 'off');
      assert.equal(await p.inputValue('#preview-dice-style'), 'classic');
      assert.ok(await p.isChecked('[data-setting=turnAlerts]'));
      await p.click('#settings-muted');
      await levels(.35, .2);
      await p.click('#btn-close-profile');
      await p.click('#mode-tab-table');
      await p.click('#rule-classic');
      await p.click('#btn-play-local');
      await p.click('#btn-roll');
      if (await p.isVisible('#btn-roll')) {
        let prompted = false;
        p.once('dialog', async d => { prompted = true; await d.dismiss(); });
        await p.click('#btn-leave');
        assert.ok(prompted && await p.isVisible('#btn-roll'));
      }
      assert.deepEqual(errors, []);
      console.log(prefix || 'live', 'settings passed');
      await p.close();
    }
  } finally { await browser.close(); }
})();
