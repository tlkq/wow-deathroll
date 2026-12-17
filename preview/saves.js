// Versioned character transfers. Credentials and browser-specific state never travel.
window.DeathrollSaves = (() => {
  'use strict';
  const slots = ['tier', 'daily'];
  const limit = 1024 * 1024;
  const clone = x => JSON.parse(JSON.stringify(x));
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function check(test, message = 'This save is incomplete or incompatible. Nothing was restored.') {
    if (!test) throw new Error(message);
  }
  function inspect(x, depth = 0) {
    check(depth < 32);
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      check(!['__proto__', 'prototype', 'constructor'].includes(k));
      inspect(v, depth + 1);
    }
  }
  // Stable across PostgreSQL JSONB key ordering. A checksum detects accidental damage.
  function canonical(x) {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (object(x)) return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
    return JSON.stringify(x);
  }
  async function digest(data) {
    const bytes = new TextEncoder().encode(canonical(data));
    const sum = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(sum), n => n.toString(16).padStart(2,'0')).join('');
  }
  function init(game) {
    const {store, runKey, active, preview, schema, normalize, validRun, canRestore} = game;
    const env = preview ? 'preview' : 'live';
    const previous = key => store + ':recovery:' + key;
    // A copy kept after choosing between two versions is held for 30 days, so routine syncs don't replace it.
    const held = key => previous(key) + ':held';
    const HOLD_MS = 30 * 864e5;
    const isHeld = key => { const t = Number(localStorage.getItem(held(key))); return t > 0 && Date.now() - t < HOLD_MS && localStorage.getItem(previous(key)) !== null; };
    function holdPrevious(key) { try { localStorage.setItem(held(key), String(Date.now())); } catch {} }
    const cloudLink = key => store + ':cloud:' + key;
    const all = () => JSON.parse(localStorage.getItem(store) || '{}');
    const current = key => Object.hasOwn(all(), key) ? all()[key] : null;
    function snapshot(key, overrides) {
      const character = overrides?.account ? clone(overrides.account) : current(key);
      check(character, 'No saved character found. Check that this browser allows local storage.');
      delete character.pinHash;
      const runs = {};
      for (const slot of slots) {
        const raw = overrides?.runs?.has(slot) ? overrides.runs.get(slot) : localStorage.getItem(runKey(slot,key));
        if (raw) {
          const s = JSON.parse(raw);
          delete s.tab;
          if (playable(slot,s)) runs[slot] = s;
        }
      }
      return {format:'deathroll', version:1, env, character, runs};
    }
    // A run saved before a game update can hold perks that no longer exist. Leave it out; never lose the character over it.
    function playable(slot,s) {
      try {
        return object(s) && object(s.run) && object(s.room) && object(s.room.round) &&
          Number.isInteger(s.stage) && s.stage >= 0 && Array.isArray(s.run.bosses) && object(s.run.bosses[s.stage]) && !!validRun(slot,s);
      } catch { return false; }
    }
    function usable(data) {
      if (!object(data) || !object(data.runs)) return data;
      return {...data, runs:Object.fromEntries(Object.entries(data.runs).filter(([slot,s]) => !slots.includes(slot) || playable(slot,s)))};
    }
    function validate(data) {
      check(object(data) && data.format === 'deathroll' && data.version === 1);
      check(data.env === env, 'Preview and live characters use separate saves. Open the site where this backup was made.');
      check(JSON.stringify(data).length <= limit);
      inspect(data);
      const a = data.character;
      check(object(a) && typeof a.name === 'string' && a.name.trim() === a.name && a.name.length >= 2 && a.name.length <= 18);
      const key = a.name.toLowerCase();
      check(!(key in Object.prototype) && typeof a.id === 'string' && /^acct_[a-z0-9]+$/i.test(a.id));
      check(Number.isInteger(a.schema) && a.schema >= 1 && game.validClass(a.cls) && !Object.hasOwn(a,'pinHash'));
      check(a.schema <= schema, 'This backup is from a newer version of the game. Refresh the page and try again.');
      for (const field of ['gold','level','xp','wins','losses']) check(Number.isSafeInteger(a[field]) && a[field] >= 0);
      check(a.level >= 1 && a.level <= 50);
      for (const field of ['achievements','unlockedCards','unlockedEmblems','unlockedFrames','unlockedTitles','seenPerks']) {
        check(Array.isArray(a[field]) && a[field].every(id => typeof id === 'string'));
      }
      check(object(data.runs) && Object.keys(data.runs).every(k => slots.includes(k)));
      for (const [slot,s] of Object.entries(data.runs)) {
        check(object(s) && object(s.run) && object(s.room) && object(s.room.round));
        check(Number.isInteger(s.stage) && s.stage >= 0 && Array.isArray(s.run.bosses) && object(s.run.bosses[s.stage]));
        check(validRun(slot, s), 'A saved Gauntlet run is incompatible. Nothing was changed.');
      }
      normalize(clone(a));
      return key;
    }
    function describe(data) {
      const a = data.character;
      const runs = Object.entries(data.runs).map(([slot,s]) => (slot === 'daily' ? 'Daily' : 'Gauntlet') + ' boss ' + (s.stage+1));
      return a.name + ' · Level ' + a.level + ' · ' + a.gold.toLocaleString() + 'g · ' + a.achievements.length + (a.achievements.length === 1 ? ' achievement' : ' achievements') +
        (runs.length ? ' · ' + runs.join(' · ') : ' · No active runs');
    }
    // Only a manual backup uses unsaved state. Normal cloud snapshots stay on disk.
    async function download(key, data = snapshot(key, game.backupOverrides?.(key))) {
      validate(data);
      const file = JSON.stringify({savedAt:new Date().toISOString(),data,sha256:await digest(data)});
      const blob = new Blob([file],{type:'application/json'});
      check(blob.size <= limit,'This character is too large for a backup. Nothing was changed.');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'Deathroll-' + key.replace(/[^a-z0-9_-]/gi,'_') + '-' + new Date().toISOString().slice(0,10) + '.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }
    async function decode(file) {
      check(file && file.size > 0 && file.size <= limit,'Choose a Deathroll backup under 1 MB.');
      let envelope;
      try {envelope = JSON.parse(await file.text());} catch {throw new Error('This is not a readable Deathroll backup.');}
      check(object(envelope) && object(envelope.data));
      inspect(envelope.data);
      check(envelope.sha256 === await digest(envelope.data),'This backup has been edited or damaged. Your character was not changed.');
      validate(usable(envelope.data));
      return envelope.data;
    }
    // No awaits between the final revision check and the writes. Roll back on a storage error.
    function install(data, expected, pin = '', cloud = false, note = '', relocate = false, routine = false) {
      const key = validate(data), records = all(), prior = current(key);
      const moving = Boolean(cloud && relocate && prior && prior.id !== data.character.id);
      check(!game.localSavePending?.(active()) && !game.localSavePending?.(key),
        'Retry the unsaved local progress before restoring. Download a backup if saving still fails.');
      check(canRestore(), 'Save and exit the table before restoring a character.');
      check(cloud || !active() || active() === key,'Sign out before restoring a different character.');
      check(cloud || !prior || active() === key,'Sign in to this local character first, then restore from Profile → Account.');
      check(!relocate || moving,'This character changed. Reopen the save before restoring.');
      check(!prior || prior.id === data.character.id || moving,'Another character already uses that name on this device. No saves were changed.');
      check(!Object.values(records).some(a => a.id === data.character.id && a.name.toLowerCase() !== key));
      check((prior ? canonical(snapshot(key)) : null) === expected,'This character changed. Reopen the save before restoring.');
      const next = normalize(clone(data.character));
      game.migrate(next);
      next.pinHash = prior && !moving ? prior.pinHash || '' : game.pinHash(pin);
      const before = new Map();
      function writeRaw(k,raw) {
        if (!before.has(k)) before.set(k,localStorage.getItem(k));
        if (raw === null) localStorage.removeItem(k); else localStorage.setItem(k,raw);
      }
      const write = (k,v) => writeRaw(k,v === null ? null : JSON.stringify(v));
      const move = (from,to) => {
        const raw = localStorage.getItem(from);
        if (raw !== null) { writeRaw(to,raw); writeRaw(from,null); }
      };
      try {
        if (moving) {
          // Keep the old character, its runs and link, in the same recoverable write as the new save.
          const name = availableName(records,prior.name), aside = name.toLowerCase();
          records[aside] = { ...prior, name };
          for (const slot of slots) move(runKey(slot,key),runKey(slot,aside));
          move(previous(key),previous(aside));
          move(held(key),held(aside));
          move(cloudLink(key),cloudLink(aside));
        } else if (prior && !(routine && isHeld(key))) {
          write(previous(key),snapshot(key));
          if (!routine) writeRaw(held(key),null); // a restore the player chose replaces the held copy
        }
        for (const slot of slots) write(runKey(slot,key), data.runs[slot] || null);
        records[key] = next;
        write(store,records);
      } catch {
        let rollbackFailed = false;
        for(const [k,v] of [...before].reverse()) {
          try {
            if (localStorage.getItem(k) === v) continue;
            if (v === null) localStorage.removeItem(k); else localStorage.setItem(k,v);
          } catch { rollbackFailed = true; }
        }
        throw new Error(rollbackFailed
          ? 'Browser storage interrupted the restore and some changes couldn’t be undone. Keep your backups before trying again.'
          : 'Couldn’t write to browser storage. No saves were changed. Free space or check your browser’s settings and retry.');
      }
      if (!cloud) game.changed(key);
      game.activate(key, note);
    }
    // Make room for a different character with the same name: "Thrall" becomes "Thrall 2", runs and all.
    function availableName(records, oldName) {
      const taken = (key) => Object.hasOwn(records,key) || [previous(key),cloudLink(key),...slots.map(slot=>runKey(slot,key))]
        .some(storageKey => localStorage.getItem(storageKey) !== null);
      let n = 2, name;
      do { name = oldName.slice(0, 17 - String(n).length).trim() + ' ' + n; n++; } while (taken(name.toLowerCase()));
      return name;
    }
    function panel(root,key) {
      const area = document.createElement('section');
      area.className='acct-section';
      area.innerHTML = '<span class="field-label">Backup file</span>' +
        (key ? '<p class="mode-desc">A separate copy of this character’s progress at download time. Keep it private and save it somewhere outside this browser.</p>' : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        (key ? '<button type="button" class="secondary-btn" data-export>Download backup</button>' : '') +
        '<button type="button" class="ghost-btn" data-import>Restore file</button>' +
        '<input type="file" accept=".json,application/json" hidden>' +
        (key && localStorage.getItem(previous(key)) ? '<button type="button" class="ghost-btn" data-undo>Previous save</button>' : '') +
        '</div><p class="mode-desc" role="status"></p><div data-review class="stack-form"></div>';
      root.prepend(area);
      const q = sel=>area.querySelector(sel), status=q('[role=status]'), review=q('[data-review]'), input=q('input');
      const attempt = async action => {
        try {review.replaceChildren();status.textContent='';await action();}
        catch(e){status.textContent=e.message || 'Unable to read this save.';}
      };
      function show(raw) {
        const data=usable(raw), dropped=Object.keys(data.runs).length<Object.keys(raw.runs).length;
        const k=validate(data), exists=current(k);
        check(!game.localSavePending?.(active()) && !game.localSavePending?.(k),
          'Retry the unsaved local progress before restoring. Download a backup if saving still fails.');
        check(canRestore(),'Save and exit your table before restoring.');
        check(!key || key===k,'Sign out to restore a different character.');
        check(!exists || key===k,'Sign in to the local character first. Then use Profile → Account to restore.');
        check(!exists || exists.id===data.character.id,'A different character has this name. Nothing was replaced.');
        const expected=exists?canonical(snapshot(k)):null;
        status.textContent='Incoming · '+describe(data)+(dropped?' · A saved run from an older version of the game can’t be continued and will be left out.':'');
        review.innerHTML=(exists?'<p class="mode-desc" data-old></p>':'<label class="field">New local PIN (optional)<input type="password" autocomplete="new-password" maxlength="24"></label>')+
          '<button type="button" class="cta-sm-btn" data-apply></button><button type="button" class="ghost-btn" data-cancel>Cancel</button>';
        if(exists)q('[data-old]').textContent='Replace '+describe(snapshot(k))+'? This includes both run slots. A recovery copy will be kept on this device.';
        q('[data-apply]').textContent=exists?'Replace with this save':'Restore character';
        q('[data-cancel]').onclick=()=>{review.replaceChildren();status.textContent='';};
        q('[data-apply]').onclick=()=>{
          const pin=review.querySelector('input')?.value || '';
          attempt(()=>install(data,expected,pin));
        };
      }
      if(key)q('[data-export]').onclick=()=>attempt(async()=>{
        await download(key);status.textContent='Backup prepared. Check Downloads or save the file to Files.';
      });
      q('[data-import]').onclick=()=>{input.value='';input.click();};
      input.onchange=()=>{if(input.files[0])attempt(async()=>show(await decode(input.files[0])));};
      if(q('[data-undo]'))q('[data-undo]').onclick=()=>attempt(()=>show(JSON.parse(localStorage.getItem(previous(key)))));
      return area;
    }
    return {panel,download,snapshot,validate,usable,describe,install,digest,canonical,current,previous,holdPrevious};
  }
  return {init};
})();
