// Cloud saves. One private save code links the same character on every device.
// Nothing is sent until the player turns it on, and a local character is never replaced without a copy being kept.
window.DeathrollCloud = (() => {
  'use strict';
  const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => LETTERS[n % 32]).join('');
  const readCode = (text) => String(text || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  const pretty = (code) => code.replace(/(.{4})(?=.)/g, '$1-');

  function init(game, saves, restore) {
    const config = window.DR_CLOUD_CONFIG;
    if (!config?.url || !config?.key) return;
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) || !config.key.startsWith('sb_publishable_')) return;
    const env = game.preview ? 'preview' : 'live';
    const prefix = game.store + ':cloud:';
    const meta = (key) => { try { return JSON.parse(localStorage.getItem(prefix + key) || 'null'); } catch { return null; } };
    const forget = (key) => localStorage.removeItem(prefix + key);
    const wait = (text) => Object.assign(new Error(text), { offline: true });
    const localPending = (key) => game.localSavePending?.(key);
    const localPendingMessage = 'Sync paused. Retry your local save or download a backup.';
    const synced = 'Synced to your cloud save.';
    const notSynced = 'Your last local save is safe on this device while this browser keeps its data. The cloud copy isn’t confirmed.';

    async function rpc(name, args, keepalive = false) {
      const body = JSON.stringify({ p_env: env, ...args });
      let res;
      try {
        res = await fetch(`${config.url}/rest/v1/rpc/deathroll_code_${name}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: config.key }, body,
          keepalive: keepalive && body.length < 60000, signal: AbortSignal.timeout(15000)
        });
      } catch { throw wait('Can’t reach the cloud right now. ' + notSynced); }
      if (res.ok) return res.json();
      const why = await res.json().then((x) => x.message, () => '');
      if (/full/.test(why)) throw new Error('Cloud saves are full. Keep playing with your local save and download a backup for a separate copy.');
      if (/Invalid save code/.test(why)) throw new Error('That isn’t a full save code. It has 16 letters and numbers.');
      throw wait('Cloud saves aren’t available right now. ' + notSynced);
    }

    // What a player would call progress. Daily contracts reset by themselves on every device, so they don't count as a change.
    const CORE = ['gold', 'level', 'xp', 'wins', 'losses', 'roundsPlayed', 'cls', 'achievements', 'purchased', 'tableRewards', 'dieSkin', 'tableSkin', 'equippedCard', 'equippedEmblem', 'equippedFrame', 'equippedTitle', 'creator'];
    const core = (data) => saves.digest({ c: Object.fromEntries(CORE.filter((f) => data.character[f] !== undefined).map((f) => [f, data.character[f]])), r: data.runs });
    const same = (a, b) => saves.canonical(a) === saves.canonical(b);
    async function remember(key, code, revision, data) {
      localStorage.setItem(prefix + key, JSON.stringify({ code, revision, id: data.character.id, hash: await saves.digest(data), core: await core(data), at: Date.now() }));
    }

    let busy = false, again = false, timer, snoozed = '', state = '', told = '';
    function tell(key, text, toast = false) {
      if (key !== game.active()) return;
      if (localPending(key)) { text = localPendingMessage; toast = false; }
      state = text;
      document.querySelectorAll('[data-cloud-state]').forEach((n) => { if (n.textContent !== text) n.textContent = text; });
      if (toast && told !== text) { told = text; game.notify(text); }
    }
    async function exclusive(action) {
      for (let i = 0; busy && i < 80; i++) await new Promise((r) => setTimeout(r, 100));
      if (busy) throw new Error('Still syncing. Try again in a moment.');
      busy = true;
      try { return await action(); }
      finally { busy = false; if (again) { again = false; changed(game.active(), 0); } }
    }
    function changed(key, delay = 800) {
      if (!key || key !== game.active() || !localStorage.getItem(prefix + key)) return;
      clearTimeout(timer);
      if (localPending(key)) { tell(key, localPendingMessage); return; }
      if (!state || state === synced || state === localPendingMessage) tell(key, 'Checking cloud sync. Your local save stays in this browser.');
      timer = setTimeout(() => sync(key), delay);
    }

    async function upload(key, code, expected, keepalive) {
      if (localPending(key)) throw new Error('Retry your local save before syncing. You can still download a backup.');
      const data = saves.snapshot(key);
      saves.validate(data);
      const next = await rpc('save', { p_code: code, p_expected: expected, p_snapshot: data }, keepalive);
      if (next !== expected + 1) return false;
      await remember(key, code, next, data);
      return true;
    }
    async function take(key, code, remote, data, expected, pin, note, relocate = false, routine = false) {
      saves.install(data, expected, pin, true, note, relocate, routine);
      await remember(key, code, remote.revision, saves.snapshot(key));
    }

    async function sync(key, leaving = false, ask = false) {
      if (busy) { again = true; return; }
      busy = true;
      try {
        const link = meta(key);
        if (!link || key !== game.active()) return;
        if (localPending(key)) {
          tell(key, localPendingMessage);
          return;
        }
        const data = saves.snapshot(key);
        if (data.character.id !== link.id) { forget(key); return; }
        const hash = await saves.digest(data);
        if (hash !== link.hash && await upload(key, link.code, link.revision, leaving)) {
          if (saves.canonical(saves.snapshot(key)) !== saves.canonical(data)) {
            again = true;
            tell(key, 'Newer progress was saved in this browser. It’s waiting to sync.');
          } else tell(key, synced);
          return;
        }
        if (leaving) return;
        const remote = await rpc('read', { p_code: link.code });
        if (key !== game.active() || meta(key)?.code !== link.code) return;
        if (!remote) throw new Error('This save code was replaced. Enter the new one in Profile, Account.');
        if (remote.revision === link.revision && hash === link.hash) { tell(key, synced); return; }
        const theirs = saves.usable(remote.snapshot);
        if (same(theirs, data)) { await remember(key, link.code, remote.revision, data); tell(key, synced); return; }
        const untouched = hash === link.hash || await core(data) === link.core;
        if (!game.canRestore()) { tell(key, 'Newer progress from another device is waiting. Save and exit to load it.', true); return; }
        if (!ask && document.querySelector('dialog[open]')) { tell(key, 'Newer progress is waiting. Close this window to load it.'); return; }
        if (untouched) {
          await take(key, link.code, remote, theirs, saves.canonical(data), '', 'Loaded your progress from another device.', false, true);
          tell(key, synced);
        } else {
          tell(key, 'This device and the cloud both have new progress. Choose which to keep.');
          const id = remote.revision + hash;
          if (ask || snoozed !== id) { snoozed = id; choose(key, link.code, remote, theirs); }
        }
      } catch (err) {
        tell(key, err.message || 'Sync paused.', !err.offline);
      } finally {
        busy = false;
        if (again) { again = false; changed(game.active()); }
      }
    }

    // --- Windows ---
    function windowFor(title) {
      const box = document.createElement('dialog');
      box.className = 'modal sheet-modal'; box.setAttribute('aria-label', title);
      box.innerHTML = '<div class="modal-card"><div class="modal-head"><h2></h2><button type="button" class="ghost-btn">Close</button></div><div class="modal-body"></div></div>';
      box.querySelector('h2').textContent = title;
      box.querySelector('button').onclick = () => box.close();
      box.addEventListener('keydown', (e) => e.stopPropagation());
      box.addEventListener('close', () => box.remove());
      document.body.append(box); box.showModal();
      return { box, body: box.querySelector('.modal-body') };
    }
    const line = (root, text, cls = 'mode-desc') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; root.append(p); return p; };
    function button(root, text, cls, action) {
      const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text;
      b.onclick = async () => {
        const all = [...root.querySelectorAll('button')]; all.forEach((x) => { x.disabled = true; });
        let note = root.querySelector('[role=alert]'); if (note) note.textContent = '';
        try { await action(); }
        catch (e) { if (!note) { note = line(root, '', 'form-error'); note.setAttribute('role', 'alert'); } note.textContent = e.message || 'Something went wrong. Nothing was changed.'; }
        finally { all.forEach((x) => { x.disabled = false; }); }
      };
      root.append(b); return b;
    }
    function version(root, title, data, when) {
      const card = document.createElement('div'); card.className = 'save-version';
      line(card, title + (when ? ' · ' + when : ''), 'field-label'); line(card, saves.describe(data), '');
      root.append(card);
    }
    const stamp = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

    // Two different versions of one character: show both and let the player pick.
    function choose(key, code, remote, theirs) {
      const { box, body } = windowFor('Which progress do you want?');
      const mine = saves.snapshot(key), expected = saves.canonical(mine);
      line(body, 'You played on two devices before they could sync. The one you don’t pick is kept on this device under Previous save.');
      version(body, 'Cloud', theirs, stamp(remote.updated));
      button(body, 'Use the cloud save', 'secondary-btn', () => exclusive(async () => {
        await fresh(code, remote);
        await take(key, code, remote, theirs, expected, '', 'Loaded your cloud save.');
        saves.holdPrevious?.(key);
        box.close();
      }));
      version(body, 'This device', mine);
      button(body, 'Use this device’s save', 'secondary-btn', () => exclusive(async () => {
        await fresh(code, remote);
        localStorage.setItem(saves.previous(key), JSON.stringify(theirs));
        saves.holdPrevious?.(key);
        if (!await upload(key, code, remote.revision)) throw new Error('The cloud save just changed. Close this and try again.');
        if (game.active() !== key) game.activate(key, 'Your cloud save is up to date.');
        tell(key, synced);
        box.close();
      }));
    }
    async function fresh(code, remote) {
      if ((await rpc('read', { p_code: code }))?.revision !== remote.revision) throw new Error('The cloud save just changed. Close this and try again.');
    }

    // Load a character onto this device with its code.
    async function open(text) {
      const code = readCode(text);
      if (code.length !== 16) throw new Error('That isn’t a full save code. It has 16 letters and numbers.');
      if (localPending(game.active())) throw new Error('Retry the unsaved local progress before loading another save.');
      if (!game.canRestore()) throw new Error('Save and exit your table first.');
      const remote = await rpc('read', { p_code: code });
      if (!remote) throw new Error('No character uses that code. Check it and try again.' + (game.preview ? ' Preview and live have separate codes.' : ''));
      const data = saves.usable(remote.snapshot), key = saves.validate(data), old = saves.current(key);
      if (old && old.id === data.character.id) {
        const local = saves.snapshot(key), link = meta(key);
        const settled = same(local, data) || (link?.code === code && (await saves.digest(local) === link.hash || await core(local) === link.core));
        if (!settled) { choose(key, code, remote, data); return; }
        await exclusive(() => take(key, code, remote, data, saves.canonical(local), '', 'Your cloud save is ready.'));
        return;
      }
      const expected = old ? saves.canonical(saves.snapshot(key)) : null;
      const { box, body } = windowFor('Load ' + data.character.name + '?');
      version(body, 'Cloud', data, stamp(remote.updated));
      if (old) line(body, 'This device already has a different character named ' + old.name + '. It will be kept and renamed.');
      const pin = document.createElement('input');
      pin.type = 'password'; pin.maxLength = 24; pin.autocomplete = 'new-password'; pin.className = 'perk-search';
      pin.placeholder = 'PIN for this device (optional)'; pin.setAttribute('aria-label', pin.placeholder);
      body.append(pin);
      button(body, 'Load on this device', 'cta-btn', () => exclusive(async () => {
        if (localPending(game.active()) || localPending(key)) throw new Error('Retry the unsaved local progress before loading another save.');
        if (!game.canRestore()) throw new Error('Save and exit your table first.');
        await fresh(code, remote);
        await take(key, code, remote, data, expected, pin.value, 'This device will stay in sync.', Boolean(old));
        box.close();
      }));
    }

    const linkFor = (code) => location.origin + location.pathname + '#save=' + code;
    const canShare = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
    async function copy(text, done) {
      // On a phone, the share sheet can put the link straight into Notes or Passwords.
      if (canShare()) {
        try { await navigator.share({ title: 'Deathroll save link', url: text }); done(); return; }
        catch (e) { if (e?.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(text); } catch { throw new Error('Couldn’t copy. Tap Show code and write it down.'); }
      done();
    }
    function codeEntry(root, label, cls = 'secondary-btn') {
      const form = document.createElement('div'); form.className = 'stack-form';
      const input = document.createElement('input');
      input.type = 'text'; input.className = 'perk-search save-code-input'; input.maxLength = 120; input.placeholder = 'XXXX-XXXX-XXXX-XXXX';
      input.setAttribute('aria-label', 'Private save code'); input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'characters');
      form.append(input);
      const go = button(form, label, cls, async () => { await open(input.value.includes('#save=') ? input.value.split('#save=')[1] : input.value); input.value = ''; });
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
      root.append(form);
      return input;
    }
    function panel(root, key) {
      const box = document.createElement('section'); box.className = 'acct-section';
      root.prepend(box);
      function draw(shown = false) {
        box.replaceChildren(); line(box, 'Cloud save', 'field-label');
        const link = key && meta(key);
        if (!key) {
          line(box, 'Enter the private save code from your other device’s Account tab. A backup file can also be restored below.');
          codeEntry(box, 'Load character'); return;
        }
        if (!link) {
          line(box, 'Cloud save is optional and can be full or temporarily unavailable. Download a backup to keep a copy outside this browser.');
          line(box, 'Turn on cloud save to get a private code you can use on another device.');
          button(box, 'Turn on cloud save', 'cta-sm-btn', () => exclusive(async () => {
            const code = newCode();
            if (!await upload(key, code, 0)) throw new Error('Couldn’t save to the cloud. Try again.');
            tell(key, synced); draw(true);
          }));
          const more = button(box, 'I have a save code', 'ghost-btn', async () => { more.remove(); codeEntry(box, 'Load character').focus(); });
          return;
        }
        const status = line(box, state || 'Cloud save is on. Current sync isn’t confirmed.'); status.dataset.cloudState = ''; status.setAttribute('role', 'status');
        line(box, 'A local save stays in this browser. Sync is separate and may be unavailable. Keep a backup file, especially before switching devices or clearing site data.');
        if (shown) {
          line(box, pretty(link.code), 'save-code');
          line(box, 'Keep this code and its link private. Anyone with them can load or change your character. There’s no email reset if you lose your code.');
          line(box, 'This browser is the only place the code is stored. Save it in Notes or your password manager, so you still have it if Safari clears this site’s data.');
        }
        const row = document.createElement('div'); row.className = 'save-row'; box.append(row);
        button(row, shown ? 'Hide code' : 'Show code', 'secondary-btn', async () => draw(!shown));
        const c = button(row, canShare() ? 'Save private link' : 'Copy private save link', 'secondary-btn', () => copy(linkFor(link.code), () => { c.textContent = canShare() ? 'Saved' : 'Copied'; }));
        if (/Choose which/.test(state)) button(box, 'Choose which to keep', 'cta-sm-btn', () => sync(key, false, true));
        if (/replaced/.test(state)) codeEntry(box, 'Use new code');
        const rest = document.createElement('div'); rest.className = 'save-row'; box.append(rest);
        button(rest, 'Get a new code', 'ghost-btn', async () => {
          const w = windowFor('Get a new code?');
          line(w.body, 'The old code and link stop working. Your other devices will need the new code.');
          button(w.body, 'Replace the code', 'cta-btn', () => exclusive(async () => {
            const now = meta(key), code = newCode();
            if (!await rpc('replace', { p_code: now.code, p_new: code })) throw new Error('This code was already replaced on another device.');
            localStorage.setItem(prefix + key, JSON.stringify({ ...now, code }));
            w.box.close(); draw(true);
          }));
        });
        button(rest, 'Stop syncing here', 'ghost-btn', async () => {
          const w = windowFor('Stop syncing on this device?');
          line(w.body, 'This character stays here and in the cloud, but the two won’t update each other. Save the code first if you want to link this device again: ' + pretty(link.code));
          button(w.body, 'Stop syncing', 'secondary-btn', async () => { forget(key); state = ''; w.box.close(); draw(); });
        });
      }
      draw();
    }

    // A private link carries the code after the #, so it is never sent to the web host. Strip it from the address bar at once.
    function takeLink() {
      const hit = /^#save=(.+)$/i.exec(location.hash); if (!hit) return;
      history.replaceState(null, '', location.pathname + location.search);
      setTimeout(() => open(hit[1]).catch((e) => game.notify(e.message)), 0);
    }

    const login = document.createElement('div');
    restore.prepend(login); panel(login, null);
    window.addEventListener('hashchange', takeLink);
    window.addEventListener('online', () => changed(game.active(), 0));
    document.addEventListener('visibilitychange', () => {
      const key = game.active(); if (!key || !meta(key)) return;
      if (document.hidden) { clearTimeout(timer); sync(key, true); } else changed(key, 0);
    });
    document.addEventListener('close', () => { if (/waiting/.test(state)) changed(game.active(), 0); }, true);
    setInterval(() => { if (!document.hidden && game.canRestore()) changed(game.active(), 0); }, 60000);
    changed(game.active(), 0);
    takeLink();
    // Sync now and wait for it, but never longer than ms.
    async function ready(key, ms = 3500) {
      if (!key || key !== game.active() || !meta(key)) return;
      clearTimeout(timer);
      await Promise.race([sync(key), new Promise((r) => setTimeout(r, ms))]);
    }
    return { panel, changed, ready, isOn: (key) => Boolean(key && meta(key)), switched: () => { clearTimeout(timer); state = told = snoozed = ''; } };
  }
  return { init };
})();
