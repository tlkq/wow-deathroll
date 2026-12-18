(() => {
  'use strict';

  const {
    WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS
  } = window.DR_CATALOG;
  const ART = window.DR_COSMETIC_ART;
  const ENGINE = window.DR_ENGINE;
  const { PERKS, SCHOOLS, DUOS, SLOTS, TIERS } = ENGINE;
  const PVP_SLOTS = 3;
  const TIER_IDS = Object.keys(TIERS);
  const ICONS = window.DR_ICONS;
  const icon = (key, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 512 512" aria-hidden="true">${ICONS[key] || ICONS.dice}</svg>`;
  const perkIcon = (id, cls = '') => `<span class="perk-ico ${cls}" style="--school:${SCHOOLS[PERKS[id].school].color}">${icon(id)}</span>`;

  const MAX_PLAYERS = 3;
  // /preview/ runs this same file with its own rooms, accounts, and sandbox tools.
  const IS_PREVIEW = window.location.pathname.includes('/preview/');
  const TOPIC_PREFIX = IS_PREVIEW ? 'ag-wow-deathroll/preview-v4' : 'ag-wow-deathroll/v4';
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const ACCOUNTS_KEY = IS_PREVIEW ? 'wow_deathroll_preview_accounts_v1' : 'wow_deathroll_accounts_v1';
  const SESSION_ACCT_KEY = IS_PREVIEW ? 'wow_deathroll_preview_active_acct' : 'wow_deathroll_active_acct';
  const HOSTED_ROOM_KEY = IS_PREVIEW ? 'wow_dr3_preview_hosted' : 'wow_dr3_hosted';
  const RUN_KEY = IS_PREVIEW ? 'wow_deathroll_preview_run_v1' : 'wow_deathroll_run_v1';
  const OPEN_RUN_KEY = IS_PREVIEW ? 'wow_dr3_preview_open_run' : 'wow_dr3_open_run';
  const ACCOUNT_SCHEMA = 4;
  const MIN_WAGER_LIMIT = 100; // a broke player can always sit at a 100g table
  const MAX_WAGER = 1000000;
  // Salted SHA-256 of the private claim codes. Never commit the codes themselves.
  const CLAIM_SALT = 'wow-deathroll-founder-v1:';
  const CLAIM_HASHES = {
    'cf6eaa0e94bc6224e68fa05f2dd235eeeabc30ce24da8835668446c2a541215e': 'playtester',
    '1c46cad7b8274ea43d82ec9a0d1a4da7a793a00447d5e2d8ceb6120a82a0b7e7': 'creator',
    '8aac738dbf017b43aa418de3b32261c1cd39d13a14d1640bfdad7c6b8f10719a': 'stonefan'
  };
  const CLAIM_REWARDS = {
    playtester: { name: 'Playtester', unlocks: { titles: ['playtester'], emblems: ['playtester'], cards: ['playtester'] }, detail: 'Badge · Title: the Playtester · Background · Emblem' },
    creator: { name: 'Gamemaster', unlocks: { titles: ['creator'], emblems: ['creator'], cards: ['creator'], frames: ['creator'] }, detail: '<DEV> badge · Gamemaster · Crown of Fate · The Last Eclipse · Astral Regalia' },
    stonefan: { name: 'Stone & Ceiling Fan', unlocks: { titles: ['stentbound'], emblems: ['stone'], cards: ['ceilingfan'] }, detail: 'Title: the Stentbound · Background: Ceiling Fan · Emblem: A Stone' }
  };
  const PREFS_KEY = 'wow_deathroll_prefs_v1';
  const DICE_VERSION = 'finishes1';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const JOIN_DEADLINE_MS = 20000;

  const STARTER_EMBLEMS = Object.keys(EMBLEMS).filter((k) => EMBLEMS[k].starter);
  const STARTER_CARDS = Object.keys(CALLING_CARDS).filter((k) => CALLING_CARDS[k].starter);
  const STARTER_FRAMES = FRAMES.filter((f) => f.starter).map((f) => f.id);

  // --- Zero-Dependency MQTT 3.1.1 over WebSocket ---
  class MiniMqtt {
    constructor(urls, onReady, onMessage, onStatus) {
      this.urls = urls; this.brokerIndex = 0;
      this.onReady = onReady; this.onMessage = onMessage; this.onStatus = onStatus;
      this.ws = null; this.closed = false; this.connected = false;
      this.pingTimer = null; this.reconnectTimer = null; this.pongDeadline = null;
      this.topics = []; this.buf = new Uint8Array(0);
      this.enc = new TextEncoder(); this.dec = new TextDecoder();
      this.clientId = 'dr3_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    }
    encodeVarLen(n) { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); return o; }
    encodeStr(s) { const b = this.enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = (b.length >> 8) & 255; o[1] = b.length & 255; o.set(b, 2); return o; }
    concat(...arrs) { const t = arrs.reduce((s, a) => s + a.length, 0), o = new Uint8Array(t); let i = 0; for (const a of arrs) { o.set(a, i); i += a.length; } return o; }
    connect(topics, idx = 0) { this.topics = topics; this.brokerIndex = idx % this.urls.length; this.closed = false; this._open(); }
    // iOS may resume a tab with a dead socket that still reports OPEN.
    checkConnection() {
      if (this.closed || this.pongDeadline) return;
      if (!this.connected || this.ws?.readyState !== 1) { this.restart(); return; }
      this.pongDeadline = setTimeout(() => this.restart(), 6000);
      try { this.ws.send(new Uint8Array([0xc0, 0])); } catch { this.restart(); }
    }
    restart(idx = this.brokerIndex) {
      if (this.closed) return;
      this.close();
      this.connect(this.topics, idx);
    }
    _open() {
      if (this.closed) return;
      clearTimeout(this.reconnectTimer); clearInterval(this.pingTimer);
      this.connected = false; this.buf = new Uint8Array(0);
      this.onStatus('connecting', this.brokerIndex);
      let ws; try { ws = new WebSocket(this.urls[this.brokerIndex], 'mqtt'); } catch { this._failover(); return; }
      ws.binaryType = 'arraybuffer'; this.ws = ws;
      const to = setTimeout(() => { if (!this.connected && this.ws === ws) this.restart((this.brokerIndex + 1) % this.urls.length); }, 5000);
      ws.onopen = () => {
        if (this.ws !== ws) return;
        const vh = this.concat(this.encodeStr('MQTT'), new Uint8Array([4, 2, 0, 60]));
        const pl = this.encodeStr(this.clientId);
        ws.send(this.concat(new Uint8Array([0x10, ...this.encodeVarLen(vh.length + pl.length)]), vh, pl));
      };
      ws.onmessage = (e) => { if (this.ws === ws && e.data instanceof ArrayBuffer) { this.buf = this.concat(this.buf, new Uint8Array(e.data)); this._drain(to); } };
      ws.onerror = () => {};
      ws.onclose = () => { clearTimeout(to); if (this.ws !== ws) return; clearTimeout(this.pongDeadline); this.pongDeadline = null; clearInterval(this.pingTimer); if (!this.closed) { this.connected = false; this._failover(); } };
    }
    _failover() {
      if (this.closed) return;
      this.brokerIndex = (this.brokerIndex + 1) % this.urls.length;
      this.fails = (this.fails || 0) + 1;
      this.onStatus('reconnecting', this.brokerIndex);
      this.reconnectTimer = setTimeout(() => this._open(), Math.min(2200 * 2 ** Math.min(this.fails - 1, 4), 30000));
    }
    _drain(to) {
      while (this.buf.length >= 2) {
        let m = 1, rl = 0, i = 1, ok = false;
        while (i < this.buf.length && i <= 4) { const b = this.buf[i++]; rl += (b & 127) * m; if ((b & 128) === 0) { ok = true; break; } m *= 128; }
        if (!ok || this.buf.length < i + rl) return;
        const pkt = this.buf.slice(0, i + rl); this.buf = this.buf.slice(i + rl);
        const type = pkt[0] >> 4;
        if (type === 2) {
          if (pkt[3] === 0) this._sub();
          else this.ws.close();
        } else if (type === 9) {
          if (pkt.slice(i + 2).includes(0x80)) { this.ws.close(); return; }
          clearTimeout(to);
          this.connected = true; this.fails = 0;
          this.pingTimer = setInterval(() => this.checkConnection(), 28000);
          this.onStatus('live', this.brokerIndex); this.onReady();
        } else if (type === 13) {
          clearTimeout(this.pongDeadline); this.pongDeadline = null;
        }
        else if (type === 3) {
          // A cached room is not proof the host is still there. A live host
          // answers each join with a fresh snapshot, including on reconnect.
          if (pkt[0] & 1) continue;
          const qos = (pkt[0] >> 1) & 3; let p = i;
          const tl = (pkt[p] << 8) | pkt[p + 1]; p += 2;
          const topic = this.dec.decode(pkt.slice(p, p + tl)); p += tl;
          if (qos > 0) p += 2;
          this.onMessage(topic, this.dec.decode(pkt.slice(p)));
        }
      }
    }
    _sub() {
      if (!this.ws || this.ws.readyState !== 1) return;
      const parts = [new Uint8Array([0, 1])];
      this.topics.forEach((t) => parts.push(this.encodeStr(t), new Uint8Array([0])));
      const body = this.concat(...parts);
      this.ws.send(this.concat(new Uint8Array([0x82, ...this.encodeVarLen(body.length)]), body));
    }
    publish(topic, obj, retain = false) {
      if (!this.connected || !this.ws || this.ws.readyState !== 1) return false;
      const tb = this.encodeStr(topic), pb = this.enc.encode(JSON.stringify(obj));
      this.ws.send(this.concat(new Uint8Array([retain ? 0x31 : 0x30, ...this.encodeVarLen(tb.length + pb.length)]), tb, pb));
      return true;
    }
    close() { clearTimeout(this.pongDeadline); this.pongDeadline = null; this.closed = true; this.connected = false; clearTimeout(this.reconnectTimer); clearInterval(this.pingTimer); if (this.ws) { try { this.ws.close(); } catch {} this.ws = null; } }
  }

  // Every player stays connected to both relays and sends on both. A phone
  // that drops reconnects to the same relays, so host and guests can never
  // end up split across them. Duplicates are dropped by msgId on arrival.
  class RelayPair {
    constructor(urls, onReady, onMessage, onStatus) {
      this.onStatus = onStatus; this.queue = []; this.closed = false;
      this.clients = urls.map((url, i) => new MiniMqtt([url],
        () => { this._flush(); onReady(i); },
        onMessage,
        () => this._status()));
    }
    get connected() { return this.clients.some((c) => c.connected); }
    _status() {
      if (this.closed) return;
      const live = this.clients.findIndex((c) => c.connected);
      this.onStatus(live >= 0 ? 'live' : 'reconnecting', Math.max(live, 0));
    }
    connect(topics) { this.closed = false; this.clients.forEach((c) => c.connect(topics, 0)); }
    checkConnection() { this.clients.forEach((c) => c.checkConnection()); }
    publish(topic, obj, retain = false) {
      let sent = false;
      this.clients.forEach((c) => { if (c.publish(topic, obj, retain)) sent = true; });
      // Hold taps made while both relays are down and send them on reconnect.
      // Full table state is re-sent on reconnect anyway, so it isn't queued.
      if (!sent && !retain && obj && obj.kind !== 'presence') {
        this.queue.push({ topic, obj, at: Date.now() });
        if (this.queue.length > 30) this.queue.shift();
      }
      return sent;
    }
    _flush() {
      const now = Date.now(), due = this.queue.filter((m) => now - m.at < 45000);
      this.queue = [];
      due.forEach((m) => this.clients.forEach((c) => c.publish(m.topic, m.obj, false)));
    }
    close() { this.closed = true; this.queue = []; this.clients.forEach((c) => c.close()); }
  }

  // --- Web Audio ---
  let audioCtx = null, effectsBus, tavernMusic, ambienceBus;
  function getAudio() {
    if (!prefs.soundOn) return null;
    if (!audioCtx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      audioCtx = new C();
      effectsBus = audioCtx.createGain();
      effectsBus.gain.value = prefs.effects / 100;
      effectsBus.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  // Shuffle without replacement. A single media element keeps iOS playback
  // permission, and only the current song is fetched. Gains match measured RMS.
  const songs = [
    ['the-bards-tale', 'The Bard’s Tale', .16],
    ['the-old-tower-inn', 'The Old Tower Inn', .14],
    ['exploration', 'Exploration', .28],
    ['market-day', 'Market Day', .053],
    ['harvest-season', 'Harvest Season', .072]
  ];
  let queue = [], currentSong = null, musicGain, skipTimer, failures = 0;
  function showSong() {
    const link = $('song-credit');
    if (!link) return;
    link.textContent = currentSong ? currentSong[1] : 'Tavern playlist';
    link.href = currentSong ? 'https://opengameart.org/content/medieval-' + currentSong[0] : 'https://opengameart.org/users/randommind';
    $('song-next').disabled = !prefs.soundOn || !prefs.ambience || !currentSong;
  }
  function loadSong() {
    clearTimeout(skipTimer);
    if (!queue.length) {
      queue = songs.slice();
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue[0] === currentSong) [queue[0], queue[1]] = [queue[1], queue[0]];
    }
    currentSong = queue.shift();
    musicGain.gain.cancelScheduledValues(audioCtx.currentTime);
    musicGain.gain.value = 0;
    tavernMusic.src = 'audio/' + currentSong[0] + '.mp3';
    showSong();
  }
  function advanceSong() {
    if (!prefs.soundOn || !prefs.ambience || document.hidden) return;
    loadSong();
    syncAudio();
  }
  function setupPlaylist(ctx) {
    tavernMusic = new Audio();
    musicGain = ctx.createGain();
    ambienceBus = ctx.createGain();
    ambienceBus.gain.value = 0;
    ctx.createMediaElementSource(tavernMusic).connect(musicGain).connect(ambienceBus).connect(ctx.destination);
    tavernMusic.onplaying = () => {
      failures = 0;
      musicGain.gain.setTargetAtTime(currentSong[2], ctx.currentTime, .32);
    };
    tavernMusic.ontimeupdate = () => {
      if (tavernMusic.duration - tavernMusic.currentTime < 2 && !tavernMusic.paused)
        musicGain.gain.setTargetAtTime(0, ctx.currentTime, .45);
    };
    tavernMusic.onended = advanceSong;
    tavernMusic.onerror = () => {
      if (++failures < songs.length) skipTimer = setTimeout(advanceSong, 500);
      else if ($('song-credit')) $('song-credit').textContent = 'Music unavailable';
    };
    loadSong();
  }
  function skipSong() {
    if (!tavernMusic || !prefs.ambience || !prefs.soundOn) return;
    clearTimeout(skipTimer);
    failures = 0;
    musicGain.gain.setTargetAtTime(0, audioCtx.currentTime, .045);
    skipTimer = setTimeout(advanceSong, 190);
  }
  function syncAudio() {
    const audible = activeAccount() && prefs.soundOn && !document.hidden && prefs.ambience > 0;
    if (effectsBus) effectsBus.gain.value = prefs.soundOn ? prefs.effects / 100 : 0;
    const ctx = audible ? getAudio() : null;
    if (ctx && !tavernMusic) setupPlaylist(ctx);
    showSong();
    if (!tavernMusic) return;
    if (!audible) {
      ambienceBus.gain.cancelScheduledValues(audioCtx.currentTime);
      ambienceBus.gain.value = 0;
      tavernMusic.pause();
      return;
    }
    ambienceBus.gain.setTargetAtTime(prefs.ambience / 100, audioCtx.currentTime, .05);
    if (tavernMusic.paused) tavernMusic.play().catch(() => {
      // Autoplay can be blocked until a gesture. unlockAudio retries synchronously.
    });
  }
  function playTick(pitch = 420) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.032);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    o.connect(g).connect(effectsBus); o.start(t); o.stop(t + 0.038);
  }
  function playLock(clutch) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(clutch ? 660 : 320, t); o.frequency.exponentialRampToValueAtTime(clutch ? 880 : 210, t + 0.11);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g).connect(effectsBus); o.start(t); o.stop(t + 0.14);
  }
  function playFanfare() {
    const ctx = getAudio(); if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.075, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(effectsBus); o.start(t); o.stop(t + 0.3);
    });
  }
  function playPerkCue() {
    const ctx = getAudio(); if (!ctx) return;
    [440, 660].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.06, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.065, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(effectsBus); o.start(t); o.stop(t + 0.2);
    });
  }
  function playVictory(big = false) {
    const ctx = getAudio(); if (!ctx) return;
    const notes = big ? [392, 523.25, 659.25, 783.99, 1046.5, 1318.5] : [392, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.1, len = i === notes.length - 1 ? 0.75 : 0.2;
      [f, f / 2].forEach((hz, k) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(hz, t);
        g.gain.setValueAtTime(k ? 0.05 : 0.085, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g).connect(effectsBus); o.start(t); o.stop(t + len + 0.02);
      });
    });
  }

  function playDeathToll() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    [130.8, 123.5].forEach((f, idx) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = idx === 0 ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.65);
      g.gain.setValueAtTime(idx === 0 ? 0.05 : 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      o.connect(g).connect(effectsBus); o.start(t); o.stop(t + 0.72);
    });
  }

  // --- Accounts & Prefs ---
  function loadPrefs() {
    try { return { soundOn: true, defaultRule: 'perks', tier: 'normal', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; }
    catch { return { soundOn: true, defaultRule: 'perks', tier: 'normal' }; }
  }
  const prefs = loadPrefs();
  delete prefs.theme;
  // Preview music has its own level so it never turns on live's ambient loop. Live keeps it in prefs.
  const MUSIC_KEY = IS_PREVIEW ? 'wow_deathroll_preview_music_v1' : null;
  let musicLevel = prefs.ambience;
  if (MUSIC_KEY) try {
    const saved = localStorage.getItem(MUSIC_KEY);
    if (saved !== null) musicLevel = Number(saved);
  } catch {}
  Object.assign(prefs, {
    effects: Number.isFinite(prefs.effects) ? Math.min(100, Math.max(0, prefs.effects)) : 100,
    ambience: Number.isFinite(musicLevel) ? Math.min(100, Math.max(0, musicLevel)) : 35,
    haptics: prefs.haptics !== false, turnAlerts: prefs.turnAlerts === true, confirmLeave: prefs.confirmLeave !== false
  });
  function unlockAudio() {
    if (!activeAccount() || !prefs.soundOn || document.hidden) return;
    if (!prefs.ambience) {
      if (audioCtx?.state !== 'running') getAudio();
    } else if (audioCtx?.state !== 'running' || !tavernMusic || tavernMusic.paused) {
      syncAudio();
    }
  }
  // Try on arrival and on return from the background. On iOS a touch can
  // unlock playback at touchend even when pointerdown came too early.
  window.addEventListener('pageshow', syncAudio);
  document.addEventListener('visibilitychange', syncAudio);
  for (const event of ['touchend', 'click', 'keydown']) {
    document.addEventListener(event, unlockAudio, { capture: true, passive: true });
  }
  const savePrefs = () => {
    if (!MUSIC_KEY) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} return; }
    try {
      const { ambience, ...shared } = prefs;
      const live = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (Number.isFinite(live?.ambience)) shared.ambience = live.ambience;
      localStorage.setItem(MUSIC_KEY, String(ambience));
      localStorage.setItem(PREFS_KEY, JSON.stringify(shared));
    } catch {}
  };

  const STAT_KEYS = [
    'goldEarned', 'goldSpent', 'pvpWins', 'pvp3Wins', 'perkWins', 'bossesSlain', 'gauntletClears',
    'flawlessClears', 'clutchRolls', 'lowSurvivals', 'savesTriggered', 'highCurses', 'marathonWins',
    'iceBlockWins', 'pickPocketCasts', 'counterspellWins', 'tricksterCasts', 'emergencyWins',
    'bloodlustWins', 'farSightWins', 'openerWins', 'highStakesWins', 'doubleWins', 'rerollsUsed',
    'dailyClears', 'lichKills'
  ];

  function normalizeTierStats(raw) {
    const out = {};
    ['normal', 'hard', 'expert', 'titan', 'daily'].forEach((k) => {
      const s = raw && raw[k] && typeof raw[k] === 'object' ? raw[k] : {};
      out[k] = {
        a: Number.isFinite(s.a) && s.a > 0 ? Math.floor(s.a) : 0,
        c: Number.isFinite(s.c) && s.c > 0 ? Math.floor(s.c) : 0
      };
    });
    return out;
  }

  function normalizeAccount(a) {
    a.equippedCard = CALLING_CARDS[a.equippedCard] ? a.equippedCard : 'goldshire';
    a.equippedEmblem = EMBLEMS[a.equippedEmblem] ? a.equippedEmblem : 'die';
    a.equippedTitle = TITLES.some((t) => t.id === a.equippedTitle) ? a.equippedTitle : 'none';
    a.equippedFrame = FRAMES.some((f) => f.id === a.equippedFrame) ? a.equippedFrame : 'common';
    a.unlockedCards = Array.from(new Set([...STARTER_CARDS, ...(a.unlockedCards || []).filter((id) => Boolean(CALLING_CARDS[id]))]));
    a.unlockedEmblems = Array.from(new Set([...STARTER_EMBLEMS, ...(a.unlockedEmblems || []).filter((id) => Boolean(EMBLEMS[id]))]));
    a.unlockedTitles = Array.from(new Set(['none', ...(a.unlockedTitles || []).filter((id) => TITLES.some((t) => t.id === id))]));
    a.unlockedFrames = Array.from(new Set([...STARTER_FRAMES, ...(a.unlockedFrames || []).filter((id) => FRAMES.some((f) => f.id === id))]));
    a.achievements = Array.from(new Set((a.achievements || []).filter((id) => ACHIEVEMENTS.some((x) => x.id === id))));
    a.seenPerks = Array.from(new Set((a.seenPerks || []).filter((id) => Boolean(PERKS[id]))));
    a.perksCast = a.perksCast || 0;
    a.playtester = a.playtester === true;
    a.creator = a.creator === true;
    // Upgrade old claims without replacing the holder's chosen cosmetics.
    if (a.creator) grantUnlocks(a, CLAIM_REWARDS.creator.unlocks);
    a.stonefan = a.stonefan === true;
    a.level = Number.isFinite(a.level) && a.level >= 1 ? Math.min(50, Math.floor(a.level)) : 1;
    a.paragon = Number.isFinite(a.paragon) && a.paragon > 0 ? Math.floor(a.paragon) : 0;
    a.claimedMilestones = Array.isArray(a.claimedMilestones) ? Array.from(new Set(a.claimedMilestones.filter((n) => Number.isInteger(n) && n >= 5 && n <= 50))) : [];
    a.bounties = a.bounties && typeof a.bounties === 'object' && typeof a.bounties.date === 'string' && Array.isArray(a.bounties.items) ? a.bounties : null;
    a.bountyStreak = Number.isFinite(a.bountyStreak) && a.bountyStreak > 0 ? Math.floor(a.bountyStreak) : 0;
    a.lastBountyClearDate = typeof a.lastBountyClearDate === 'string' ? a.lastBountyClearDate : '';
    a.dailyRuns = a.dailyRuns && typeof a.dailyRuns === 'object' ? a.dailyRuns : {};
    a.tierStats = normalizeTierStats(a.tierStats);
    DR_TABLE.grant(a);
    [a.dieSkin,a.tableSkin]=DR_TABLE.equipped(a);
    const pdc = a.perkDraftCounts && typeof a.perkDraftCounts === 'object' ? a.perkDraftCounts : {};
    a.perkDraftCounts = {};
    Object.keys(pdc).forEach((k) => { if (PERKS[k] && Number.isFinite(pdc[k]) && pdc[k] > 0) a.perkDraftCounts[k] = Math.floor(pdc[k]); });
    a.recentRuns = Array.isArray(a.recentRuns) ? a.recentRuns.slice(0, 15) : [];
    // Older saved share text used colored squares.
    a.recentRuns.concat(Object.values(a.dailyRuns)).forEach((x) => { if (x && typeof x.shareText === 'string') x.shareText = x.shareText.replace(/\u{1F7E9}/gu, '■').replace(/\u{1F7E5}|\u{2B1C}/gu, '□'); });
    a.tiersCleared = Number.isInteger(a.tiersCleared) ? a.tiersCleared : (a.achievements.includes('gauntlet_king') ? 1 : 0);
    STAT_KEYS.forEach((k) => { a[k] = Number.isFinite(a[k]) && a[k] > 0 ? Math.floor(a[k]) : 0; });
    const p = a.purchased && typeof a.purchased === 'object' ? a.purchased : {};
    a.purchased = {
      cards: Array.isArray(p.cards) ? Array.from(new Set(p.cards.filter((id) => Boolean(CALLING_CARDS[id])))) : [],
      emblems: Array.isArray(p.emblems) ? Array.from(new Set(p.emblems.filter((id) => Boolean(EMBLEMS[id])))) : [],
      titles: Array.isArray(p.titles) ? Array.from(new Set(p.titles.filter((id) => TITLES.some((t) => t.id === id)))) : [],
      frames: Array.isArray(p.frames) ? Array.from(new Set(p.frames.filter((id) => FRAMES.some((f) => f.id === id)))) : []
    };
    window.DR_RIVALS?.normalize(a);
    return a;
  }

  function loadAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}') || {};
      Object.keys(raw).forEach((k) => { raw[k] = normalizeAccount(raw[k]); });
      return raw;
    } catch { return {}; }
  }
  let accounts = loadAccounts();
  const pendingAccountWrites = new Map(), pendingRunWrites = new Map();
  const localSavePending = (key) => Boolean(key && (pendingAccountWrites.has(key) || pendingRunWrites.has(key)));

  // Writes only this tab's character, so a second tab signed in as someone else isn't overwritten.
  function persistLocalAccount(key, account) {
    try {
      const stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}') || {};
      stored[key] = account;
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(stored));
    } catch {
      pendingAccountWrites.set(key, account);
      localWriteChanged(key);
      return false;
    }
    pendingAccountWrites.delete(key);
    localWriteChanged(key);
    return true;
  }

  const saveAccounts = (key = ui.activeAcctKey) => {
    if (key && accounts[key]) return persistLocalAccount(key, accounts[key]);
    return false;
  };

  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }

  function createAccountRecord(name, cls, pin, emblem, card) {
    return normalizeAccount({
      id: 'acct_' + Math.random().toString(36).slice(2, 10),
      name,
      cls: WOW_CLASSES[cls] ? cls : 'shaman',
      pinHash: pin ? simpleHash(pin) : '',
      gold: 1000, xp: 0, level: 1, paragon: 0, claimedMilestones: [],
      wins: 0, losses: 0, winStreak: 0, bestStreak: 0, roundsPlayed: 0, perksCast: 0,
      bounties: null, bountyStreak: 0, lastBountyClearDate: '', dailyRuns: {},
      tierStats: normalizeTierStats(null), perkDraftCounts: {}, recentRuns: [],
      equippedTitle: 'none',
      equippedEmblem: EMBLEMS[emblem] ? emblem : 'die',
      equippedCard: CALLING_CARDS[card] ? card : 'goldshire',
      equippedFrame: 'common',
      unlockedTitles: ['none'],
      unlockedEmblems: [...STARTER_EMBLEMS],
      unlockedCards: [...STARTER_CARDS],
      unlockedFrames: [...STARTER_FRAMES],
      purchased: { cards: [], emblems: [], titles: [], frames: [] },
      achievements: [],
      seenPerks: [],
      playtester: false,
      creator: false,
      stonefan: false,
      schema: ACCOUNT_SCHEMA
    });
  }

  // --- Session State ---
  const ui = {
    activeAcctKey: sessionStorage.getItem(SESSION_ACCT_KEY) || null,
    myPeerId: sessionStorage.getItem('wow_dr3_pid') || ('p_' + Math.random().toString(36).slice(2, 10)),
    inviteCode: null, inviteBroker: 0,
    mode: 'online', ruleset: prefs.defaultRule || 'perks', lobbyDice3d: null,
    roomCode: null, brokerIdx: 0, isHost: false, connState: 'idle',
    animating: false, lastRollSeq: 0,
    activeProfileTab: 'cards',
    collectionFilter: 'all', // 'all' | 'unlocked'
    collectionGroup: 'rarity', // 'rarity' | 'source'
    collectionQuery: {}, // search text per collection tab
    openSections: {}, // 'tab:mode:key' -> true when that collapsible section is open
    profileGroupLast: { collection: 'cards', progress: 'achievements', shop: 'shop' }, // last section seen in each menu group
    shopFilter: 'all', // 'all' | 'frames' | 'cards' | 'emblems' | 'titles' | 'vendor'
    perkFilter: 'all', // 'all' | 'table' | 'combos' | a school id
    perkQuery: '',
    activeTooltip: null, // null | { kind: 'perk', perkId } | { kind: 'seat', seatId }
    selectedStarterEmblem: 'die', selectedStarterCard: 'goldshire',
    gauntletStage: 0, gauntletRun: null, pendingDrafts: 0, draftOffer: null, draftWait: { key: '', over: false }, draftPrompted: null, roundId: null,
    pendingClaim: null,
    localDrafts: {}, // same-screen drafts taken since the last round
    roundFlags: {}
  };
  sessionStorage.setItem('wow_dr3_pid', ui.myPeerId);

  function resetRoundFlags() {
    ui.roundFlags = {
      lowStart: false, lowRolls: 0, usedSavePerk: false, heroismActive: false,
      usedIceBlock: false, usedCounterspell: false, usedEmergency: false,
      usedBloodlust: false, usedFarSight: false, usedOpener: false
    };
  }
  resetRoundFlags();

  let room = null, mqtt = null, bc = null, rollFrame = null, botTimer = null, joinRetryTimer = null;
  let pendingChoices = {}, joinAttempt = null, joinDeadline = null;
  const seenMsgs = new Set();
  const slotsFor = (r = room) => (r && r.slots) ? r.slots : (ui.mode === 'gauntlet' ? SLOTS : PVP_SLOTS);

  const activeAccount = () => (ui.activeAcctKey && accounts[ui.activeAcctKey]) ? accounts[ui.activeAcctKey] : null;
  const setActiveAccount = (key) => {
    ui.activeAcctKey = key;
    // Use the login gesture directly so mobile browsers can start playback.
    syncAudio();
    if(key) cloud?.changed(key,0);
    else cloud?.switched();
    if (key) sessionStorage.setItem(SESSION_ACCT_KEY, key);
    else sessionStorage.removeItem(SESSION_ACCT_KEY);
    try {
      const { order } = deviceChars();
      localStorage.setItem(DEVICE_KEY, JSON.stringify({ stay: key || null, order: key ? [key, ...order.filter((k) => k !== key)] : order }));
    } catch {}
    renderLocalSaveNotice();
  };
  // Who played here last, and whether to walk them straight in. Signing out or switching clears `stay`.
  const DEVICE_KEY = ACCOUNTS_KEY + ':device';
  function deviceChars() {
    let d; try { d = JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null'); } catch {}
    return { known: Boolean(d), stay: (d && d.stay) || null, order: d && Array.isArray(d.order) ? d.order : [] };
  }
  function returningChar() {
    const d = deviceChars(), keys = Object.keys(accounts);
    const key = d.known ? d.stay : keys.length === 1 ? keys[0] : null;
    return key && accounts[key] && !accounts[key].pinHash ? key : null; // a PIN is always asked for
  }
  const achievementPoints = (acct) => acct.achievements.reduce((s, id) => s + ((ACHIEVEMENTS.find((x) => x.id === id) || {}).pts || 0), 0);
  const formatPlayerTitle = (name, titleId) => (TITLES.find((t) => t.id === titleId) || TITLES[0]).format(name);

  // --- DOM ---
  const $ = (id) => document.getElementById(id);
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const newRoundId = () => 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const el = {
    topbar: document.querySelector('.topbar'),
    roomPill: $('room-pill'), connDot: $('conn-dot'), roomCodeBadge: $('room-code-badge'), copyTag: $('copy-tag'),
    btnSound: $('btn-sound'), iconSoundOn: $('icon-sound-on'), iconSoundOff: $('icon-sound-off'),
    btnLeave: $('btn-leave'),
    viewAuth: $('view-auth'), viewLobby: $('view-lobby'), viewTable: $('view-table'),
    tabSignup: $('tab-signup'), tabSignin: $('tab-signin'),
    inviteAuthNote: $('invite-auth-note'), inviteAuthCode: $('invite-auth-code'),
    signupCardPreview: $('signup-card-preview'),
    formSignup: $('form-signup'), signupName: $('signup-name'), signupClass: $('signup-class'),
    signupCards: $('signup-cards'), signupEmblems: $('signup-emblems'), signupPin: $('signup-pin'), signupError: $('signup-error'),
    formSignin: $('form-signin'), signinName: $('signin-name'), signinPin: $('signin-pin'), signinError: $('signin-error'),
    savedAccountsWrap: $('saved-accounts-wrap'), savedAccountsList: $('saved-accounts-list'),
    lobbyCallingCard: $('lobby-calling-card'), btnOpenProfile: $('btn-open-profile'),
    inviteLobbyBanner: $('invite-lobby-banner'), inviteLobbyCode: $('invite-lobby-code'),
    lobbyInviteActions: $('lobby-invite-actions'), lobbyDefaultActions: $('lobby-default-actions'),
    btnJoinInvite: $('btn-join-invite'), btnCancelInvite: $('btn-cancel-invite'),
    joinRecovery: $('join-recovery'), joinRecoveryTitle: $('join-recovery-title'),
    joinRecoveryStatus: $('join-recovery-status'), joinRecoveryCode: $('join-recovery-code'),
    btnJoinRetry: $('btn-join-retry'), btnJoinCopy: $('btn-join-copy'), btnJoinBack: $('btn-join-back'),
    joinCopyStatus: $('join-copy-status'),
    rulePerks: $('rule-perks'), ruleClassic: $('rule-classic'),
    lobbyDiceStyle: $('lobby-dice-style'), tableDiceStyle: $('table-dice-style'),
    tableDiceStyleControl: $('table-dice-style-control'), tableDiceStyleStatus: $('table-dice-style-status'),
    btnCreateRoom: $('btn-create-room'), joinForm: $('join-form'), inputJoinCode: $('input-join-code'),
    btnStartGauntlet: $('btn-start-gauntlet'), btnEndRun: $('btn-end-run'), tierPicker: $('tier-picker'), tierBlurb: $('tier-blurb'),
    dailyBoard: $('daily-board'), dailyStreakPill: $('daily-streak-pill'), dailyGauntletSlot: $('daily-gauntlet-slot'), dailyBountiesSlot: $('daily-bounties-slot'),
    btnPlayLocal: $('btn-play-local'), btnLobbyShop: $('btn-lobby-shop'), btnLobbyStats: $('btn-lobby-stats'), btnLobbyIndex: $('btn-lobby-index'),
    summaryText: $('summary-text'), connLabel: $('conn-label'), btnTableIndex: $('btn-table-index'), btnToggleWager: $('btn-toggle-wager'),
    wagerDrawer: $('wager-drawer'), wagerControls: $('wager-controls'), wagerChips: document.querySelectorAll('.chip[data-wager]'),
    inputWager: $('input-wager'), btnRulesetToggle: $('btn-ruleset-toggle'), btnMult: $('btn-mult'), btnLocalSeats: $('btn-local-seats'),
    seatsRow: $('seats-row'), perkCallout: $('perk-callout'), perkTooltip: $('perk-tooltip'), outcome: $('outcome'), perksTray: $('perks-tray'), buildLine: $('build-line'), perksList: $('perks-list'), btnDraftPerk: $('btn-draft-perk'),
    stage: $('roll-stage'), rangeReadout: $('range-readout'), oddsReadout: $('odds-readout'), rollWarning: $('roll-warning'), lethalRange: $('lethal-range'), potReadout: $('pot-readout'),
    turnBanner: $('turn-banner'), rollNumber: $('roll-number'), diceTray: $('dice-tray'), diceTip: $('dice-tip'), diceCanvas: $('dice-canvas'), rollSubline: $('roll-subline'),
    decayFill: $('decay-fill'), rollsCount: $('rolls-count'), startMaxLabel: $('start-max-label'),
    btnRoll: $('btn-roll'), btnRollLabel: $('btn-roll-label'), btnRollHint: $('btn-roll-hint'),
    postRoundActions: $('post-round-actions'), btnRematch: $('btn-rematch'), rematchText: $('rematch-text'), rematchWager: $('rematch-wager'),
    btnDouble: $('btn-double'), doubleWager: $('double-wager'), btnShareDaily: $('btn-share-daily'),
    chatLog: $('chat-log'), chatForm: $('chat-form'), chatInput: $('chat-input'),
    modalProfile: $('modal-profile'), profileLevelLine: $('profile-level-line'), modalCallingCard: $('modal-calling-card'),
    profileXpFill: $('profile-xp-fill'), profileStatsMini: $('profile-stats-mini'), profileTabBody: $('profile-tab-body'), profileScroll: $('profile-scroll'),
    profileTabs: document.querySelectorAll('#modal-profile [data-ptab]'), profileGroups: document.querySelectorAll('#modal-profile [data-pgroup]'), profileSections: $('profile-sections'), btnCloseProfile: $('btn-close-profile'), btnDoneProfile: $('btn-done-profile'), btnSignout: $('btn-signout'),
    modalDraft: $('modal-draft'), draftTitle: $('draft-title'), draftSub: $('draft-sub'), draftChoices: $('draft-choices'),
    btnCloseDraft: $('btn-close-draft'), btnDraftBack: $('btn-draft-back'), btnSkipDraft: $('btn-skip-draft'), btnRerollDraft: $('btn-reroll-draft'),
    modalLoaded: $('modal-loaded'), loadedTitle: $('loaded-title'), loadedDesc: $('loaded-desc'), loadedOptions: $('loaded-options'),
    toastStack: $('toast-stack'),
    localSaveNotices: [...document.querySelectorAll('[data-local-save-notice]')]
  };

  // --- Helpers ---
  // The tavern look is always dark; an old saved light or dark choice is ignored.
  const applyTheme = () => document.documentElement.setAttribute('data-theme', 'dark');
  const classColor = (k) => (WOW_CLASSES[k] || WOW_CLASSES.warrior).color;
  const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const formatGold = (n) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()}g`;
  const formatNum = (n) => Number(n).toLocaleString();
  // Gold is the main resource, so it sits on your own name plate.
  const goldPlateHtml = (gold) => `<span class="coin-count" title="Gold"><span class="coin-ico" aria-hidden="true"></span>${formatNum(Math.round(gold || 0))}</span>`;
  const styledName = (p) => `<strong style="color:${classColor(p.cls, true)}">${escapeHtml(p.name)}</strong>`;
  const levelBadgeText = (level, paragon) => (paragon > 0 ? `P${paragon}` : `Lv ${level || 1}`);

  const rand01 = () => (secureRandomInt(1e6) - 1) / 1e6;
  function secureRandomInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1); let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return (v % max) + 1;
  }
  function genCode() { const b = new Uint8Array(5); crypto.getRandomValues(b); return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join(''); }
  const sanitizeCode = (r) => String(r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  function shareUrl() {
    const u = new URL(window.location.href); u.search = ''; u.hash = '';
    if (ui.mode === 'online' && ui.roomCode) { u.searchParams.set('code', ui.roomCode); if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx)); }
    return u.toString();
  }
  function syncUrl(code) {
    const u = new URL(window.location.href); u.search = '';
    if (code) { u.searchParams.set('code', code); if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx)); }
    history.replaceState(null, '', u.toString());
  }

  function appendLog(type, html) {
    const li = document.createElement('li'); li.className = `log-${type}`;
    li.innerHTML = `<span class="log-time">[${new Date().toTimeString().slice(0, 8)}]</span>${html}`;
    el.chatLog.appendChild(li);
    while (el.chatLog.children.length > 120) el.chatLog.removeChild(el.chatLog.firstChild);
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
  }

  // --- Calling Card & Emblem Renderers ---
  function cardBgHtml(card) {
    const art = ART?.background(card?.id);
    if (art) return art;
    if (card && card.img) return `<img src="${card.img}" alt="" loading="lazy" decoding="async" />`;
    const b = (card && card.banner) || { bg: 'linear-gradient(115deg,#1d1914,#332a1f)', accent: '#d9a441', icon: 'dice' };
    return `<div class="cc-banner-art" style="background:${b.bg};--accent:${b.accent}"><span class="cc-banner-sigil">${icon(b.icon)}</span></div>`;
  }

  function emblemHtml(emb, id) {
    const art = ART?.emblem(id);
    if (art) return art;
    if (emb && emb.img) return `<img src="${emb.img}" alt="" loading="lazy" decoding="async" />`;
    const c = (emb && emb.crest) || { icon: 'dice', color: '#f5d061', metal: 'gold' };
    return `<span class="emb-crest metal-${c.metal}" style="--crest:${c.color}">${icon(c.icon)}</span>`;
  }

  function titleAttributes(title, baseClass = 'cc-title') {
    return ART?.titleAttributes(title, baseClass) || `class="${baseClass} title-${title.rarity}${title.id === 'creator' ? ' gm-title' : ''}"`;
  }

  function frameSwatch(id) {
    const border = ART?.border(id);
    if (!border) return `<span class="frame-swatch frame-${id}" aria-hidden="true"></span>`;
    return `<span class="frame-swatch${ART.borderClasses(id)}" aria-hidden="true"><span class="cosmetic-swatch-stage">${border}</span></span>`;
  }

  function renderCallingCard(container, opts) {
    const card = CALLING_CARDS[opts.card] || CALLING_CARDS.goldshire;
    const emb = EMBLEMS[opts.emblem] || EMBLEMS.die;
    const color = classColor(opts.cls, true);
    const titleObj = TITLES.find((t) => t.id === (opts.title || 'none')) || TITLES[0];
    const hasTitle = !opts.rawName && titleObj.id !== 'none';
    const frame = FRAMES.some((f) => f.id === opts.frame) ? opts.frame : 'common';
    const showLvl = !opts.rawName && Number.isFinite(opts.level) && opts.level >= 1;
    const isParagon = showLvl && (opts.paragon || 0) > 0;
    const stateClasses = [
      'calling-card', `frame-${frame}${ART?.borderClasses(frame) || ''}`, opts.card === 'creator' ? 'gm-sky' : '',
      opts.isTurn ? 'is-turn' : '', opts.isDead ? 'is-dead' : '', opts.isWin ? 'is-winner' : ''
    ].filter(Boolean).join(' ');

    container.className = stateClasses;
    container.innerHTML = `
      <div class="cc-bg" aria-hidden="true">${cardBgHtml(card)}</div>
      <div class="cc-scrim" aria-hidden="true"></div>
      ${ART?.border(frame) || ''}
      <div class="cc-left">
        <span class="cc-emblem frame-${frame}">${emblemHtml(emb, opts.emblem)}</span>
        <div class="cc-info">
          <div class="cc-name-row">
            <div class="cc-name" style="color:${color}">${escapeHtml(opts.name)}${opts.isMe ? ' (You)' : ''}</div>
            ${showLvl ? `<span class="cc-lvl-badge mono-num ${isParagon ? 'is-paragon' : ''}" title="${isParagon ? `Level 50 · Paragon ${opts.paragon}` : `Account Level ${opts.level}`}">${levelBadgeText(opts.level, opts.paragon)}</span>` : ''}
            ${opts.creator ? '<span class="cc-dev" title="Deathroll developer">&lt;DEV&gt;</span>' : ''}
            ${opts.playtester ? `<span class="cc-playtester" title="1-of-1 Playtester badge">${opts.creator ? 'PT' : 'Playtester'}</span>` : ''}
          </div>
          ${hasTitle ? `<div ${titleAttributes(titleObj)}>${escapeHtml(titleObj.label)}</div>` : ''}
          <div class="cc-sub-row">
            <div class="cc-sub mono-num">${opts.subHtml || escapeHtml(opts.subtitle || '')}</div>
            ${opts.notesHtml || ''}
          </div>
        </div>
      </div>
      <div class="cc-right">
        ${opts.tagHtml || ''}
        ${opts.perkIcons ? (opts.seatId
          ? `<button type="button" class="cc-perks" data-seat-perks="${escapeHtml(opts.seatId)}" title="Tap to inspect perks" aria-label="Inspect ${escapeHtml(opts.name)}'s perks">${opts.perkIcons}</button>`
          : `<span class="cc-perks" aria-label="Equipped perks">${opts.perkIcons}</span>`) : ''}
      </div>
    `;
  }

  // --- Achievements & Progression ---
  function showToast(kicker, title, detail) {
    const node = document.createElement('div');
    node.className = 'ach-toast';
    node.innerHTML = `
      <div class="ach-toast-icon" aria-hidden="true">${icon('trophy')}</div>
      <div>
        <div class="ach-toast-kicker">${escapeHtml(kicker)}</div>
        <div class="ach-toast-title">${escapeHtml(title)}</div>
        <div class="ach-toast-reward">${escapeHtml(detail)}</div>
      </div>
    `;
    // Let a round result finish first, so neither one hides the other.
    const show = () => {
      if (!el.outcome.hidden) { setTimeout(show, 250); return; }
      playFanfare();
      el.toastStack.appendChild(node);
      setTimeout(() => node.remove(), 4200);
    };
    setTimeout(show, 40);
  }
  const showAchievementToast = (ach) => showToast(`Achievement · +${ach.pts} pts`, ach.name, ach.reward);

  function checkMetaUnlocks(acct) {
    const pts = achievementPoints(acct);
    if (pts >= 500) grantUnlocks(acct, { titles: ['adal'], emblems: ['helm'] });
    if (pts >= 1500) grantUnlocks(acct, { titles: ['grand_meta'] });
  }

  function grantUnlocks(acct, unlocks = {}) {
    const add = (list, ids = []) => ids.forEach((x) => { if (!list.includes(x)) list.push(x); });
    add(acct.unlockedTitles, unlocks.titles);
    add(acct.unlockedEmblems, unlocks.emblems);
    add(acct.unlockedCards, unlocks.cards);
    add(acct.unlockedFrames, unlocks.frames);
  }

  function grantAchievement(acct, ach) {
    if (!ach) return;
    if (!acct.achievements.includes(ach.id)) acct.achievements.push(ach.id);
    grantUnlocks(acct, ach.unlocks);
  }

  function grantLevelTitles(acct, silent = false) {
    if (acct.level >= 10) grantUnlocks(acct, { titles: ['highlord'] });
    if (acct.level >= 20) grantUnlocks(acct, { titles: ['conqueror'] });
    if (acct.level >= 35) grantUnlocks(acct, { titles: ['herald'] });
    if (acct.level >= 50) {
      if (silent) grantAchievement(acct, ACHIEVEMENTS.find((a) => a.id === 'level_50'));
      else unlockAchievement('level_50');
    }
  }

  function evaluateMilestones(acct, silent = false) {
    if (!acct) return;
    const award = (id) => {
      if (silent) grantAchievement(acct, ACHIEVEMENTS.find((a) => a.id === id));
      else unlockAchievement(id);
    };
    const checks = [
      ['first_blood', acct.wins >= 1],
      ['wins_10', acct.wins >= 10],
      ['gladiator_wins', acct.wins >= 25],
      ['warlord_wins', acct.wins >= 50],
      ['wins_100', acct.wins >= 100],
      ['wins_250', acct.wins >= 250],
      ['tavern_regular', acct.roundsPlayed >= 25],
      ['rounds_100', acct.roundsPlayed >= 100],
      ['rounds_250', acct.roundsPlayed >= 250],
      ['hat_trick', (acct.bestStreak || 0) >= 3],
      ['scarab_streak', (acct.bestStreak || 0) >= 5],
      ['streak_7', (acct.bestStreak || 0) >= 7],
      ['streak_10', (acct.bestStreak || 0) >= 10],
      ['roguelike_victor', (acct.perkWins || 0) >= 10],
      ['spellweaver', (acct.perksCast || 0) >= 25],
      ['master_perks', (acct.perksCast || 0) >= 100],
      ['perks_250', (acct.perksCast || 0) >= 250],
      ['perks_500', (acct.perksCast || 0) >= 500],
      ['seen_32', (acct.seenPerks || []).length >= 32],
      ['seen_64', (acct.seenPerks || []).length >= 64],
      ['reroll_15', (acct.rerollsUsed || 0) >= 15],
      ['dancing_death', (acct.clutchRolls || 0) >= 5],
      ['against_odds', (acct.lowSurvivals || 0) >= 15],
      ['bubble_hearth', (acct.savesTriggered || 0) >= 10],
      ['curse_of_1', (acct.highCurses || 0) >= 3],
      ['titan_patience', (acct.marathonWins || 0) >= 5],
      ['ice_cold', (acct.iceBlockWins || 0) >= 10],
      ['cutpurse', (acct.pickPocketCasts || 0) >= 10],
      ['silent_assassin', (acct.counterspellWins || 0) >= 5],
      ['trickster', (acct.tricksterCasts || 0) >= 15],
      ['emergency_save', (acct.emergencyWins || 0) >= 5],
      ['blood_win', (acct.bloodlustWins || 0) >= 5],
      ['far_seeker', (acct.farSightWins || 0) >= 5],
      ['openers_edge', (acct.openerWins || 0) >= 5],
      ['high_stakes', (acct.highStakesWins || 0) >= 5],
      ['double_5', (acct.doubleWins || 0) >= 5],
      ['pvp_10', (acct.pvpWins || 0) >= 10],
      ['pvp_25', (acct.pvpWins || 0) >= 25],
      ['pvp_50', (acct.pvpWins || 0) >= 50],
      ['jungle_survivor', (acct.pvp3Wins || 0) >= 5],
      ['high_roller', (acct.goldEarned || 0) >= 25000],
      ['gold_100k', (acct.goldEarned || 0) >= 100000],
      ['gold_350k', (acct.goldEarned || 0) >= 350000],
      ['gold_1m', (acct.goldEarned || 0) >= 1000000],
      ['shop_25k', (acct.goldSpent || 0) >= 25000],
      ['bosses_5', (acct.bossesSlain || 0) >= 5],
      ['bosses_15', (acct.bossesSlain || 0) >= 15],
      ['bosses_50', (acct.bossesSlain || 0) >= 50],
      ['bosses_150', (acct.bossesSlain || 0) >= 150],
      ['gauntlet_5', (acct.gauntletClears || 0) >= 5],
      ['gauntlet_10', (acct.gauntletClears || 0) >= 10],
      ['gauntlet_25', (acct.gauntletClears || 0) >= 25],
      ['lichking_10', (acct.lichKills || 0) >= 10],
      ['daily_clears_5', (acct.dailyClears || 0) >= 5],
      ['level_50', (acct.level || 1) >= 50]
    ];
    checks.forEach(([id, ok]) => { if (ok) award(id); });
    if (silent) {
      const nonMeta = acct.achievements.filter((x) => !['collector', 'grand_collector', 'archivist'].includes(x)).length;
      if (nonMeta >= 15) award('collector');
      if (nonMeta >= 30) award('grand_collector');
      if (nonMeta >= 50) award('archivist');
      checkMetaUnlocks(acct);
    }
  }

  // Everything the old live "Unlock All" test button handed out, minus achievements that no longer exist.
  const UNLOCK_ALL_IDS = [
    'first_blood', 'roguelike_victor', 'spellweaver', 'master_perks', 'dancing_death', 'high_roller', 'high_stakes', 'against_odds',
    'hat_trick', 'scarab_streak', 'gladiator_wins', 'warlord_wins', 'curse_of_1', 'bubble_hearth', 'tavern_regular', 'titan_patience',
    'ice_cold', 'cutpurse', 'silent_assassin', 'trickster', 'emergency_save', 'blood_win', 'far_seeker', 'openers_edge', 'grit_thorns',
    'jungle_survivor', 'blessed_roll', 'collector', 'gauntlet_king'
  ];
  // Anything a player earned stays earned, even when an achievement or level now asks for more. Only accounts
  // from before the Unlock All button was removed, with every box ticked, are worked out again from their record.
  // Challenges the save can't recount from its stats. A player who already holds one keeps it.
  const EVENT_ACHIEVEMENTS = [
    'school_holy', 'school_shadow', 'school_frost', 'school_fire', 'school_nature', 'school_arcane', 'school_steel', 'school_trick',
    'no_perks', 'grit_thorns', 'blessed_roll', 'gauntlet_king'
  ];
  // Rewards now follow challenge difficulty, so unlocks are rebuilt from the player's record under the new ladder.
  // Gold, level, stats, bought items and 1-of-1 sets stay. Nothing pays out gold twice.
  function reworkLadder(acct) {
    const had = new Set(acct.achievements);
    const keptPurchased = {
      cards: [...(acct.purchased.cards || [])],
      emblems: [...(acct.purchased.emblems || [])],
      titles: [...(acct.purchased.titles || [])],
      frames: [...(acct.purchased.frames || [])]
    };
    const fresh = createAccountRecord(acct.name, acct.cls, '', 'die', 'goldshire');
    ['achievements', 'unlockedTitles', 'unlockedEmblems', 'unlockedCards', 'unlockedFrames'].forEach((k) => { acct[k] = fresh[k]; });
    acct.purchased = keptPurchased;
    grantUnlocks(acct, keptPurchased);
    Object.keys(CLAIM_REWARDS).filter((k) => acct[k]).forEach((k) => grantUnlocks(acct, CLAIM_REWARDS[k].unlocks));

    // Every clear went past the Lich King at stage 5.
    acct.lichKills = Math.max(acct.lichKills || 0, acct.gauntletClears || 0);
    const grant = (id) => grantAchievement(acct, ACHIEVEMENTS.find((a) => a.id === id));
    const tiers = acct.tiersCleared || 0;
    if (tiers >= 1 || acct.lichKills >= 1) grant('gauntlet_king');
    if (tiers >= 2) grant('clear_hard');
    if (tiers >= 3) grant('clear_expert');
    if (tiers >= 4) grant('clear_titan');
    // Old deathless clears didn't record the tier, so they count as the Normal one unless it was Expert or Titan.
    if ((acct.flawlessClears || 0) > 0) {
      if (had.has('flawless_clear') || had.has('flawless_apex')) grant('flawless_normal');
      if (had.has('flawless_apex') && tiers >= 3) grant('flawless_apex');
    }
    EVENT_ACHIEVEMENTS.forEach((id) => { if (had.has(id)) grant(id); });
    grantLevelTitles(acct, true);
    evaluateMilestones(acct, true);

    if (!acct.unlockedTitles.includes(acct.equippedTitle)) acct.equippedTitle = 'none';
    if (!acct.unlockedEmblems.includes(acct.equippedEmblem)) acct.equippedEmblem = 'die';
    if (!acct.unlockedCards.includes(acct.equippedCard)) acct.equippedCard = 'goldshire';
    if (!acct.unlockedFrames.includes(acct.equippedFrame)) acct.equippedFrame = 'common';
  }

  function migrateAccount(acct) {
    if (acct.schema === ACCOUNT_SCHEMA) return false;
    const from = Number(acct.schema) || 1;
    acct.schema = ACCOUNT_SCHEMA;
    if (IS_PREVIEW) {
      if (from >= 4) return false;
      reworkLadder(acct);
      return true;
    }
    if (from >= 2 || !UNLOCK_ALL_IDS.every((id) => acct.achievements.includes(id))) {
      acct.achievements.slice().forEach((id) => grantAchievement(acct, ACHIEVEMENTS.find((a) => a.id === id)));
      grantLevelTitles(acct, true);
      evaluateMilestones(acct, true);
      return true;
    }

    const keptClaims = Object.keys(CLAIM_REWARDS).filter((k) => acct[k]);
    const keptPurchased = {
      cards: [...(acct.purchased.cards || [])],
      emblems: [...(acct.purchased.emblems || [])],
      titles: [...(acct.purchased.titles || [])],
      frames: [...(acct.purchased.frames || [])]
    };
    const keptSeen = [...(acct.seenPerks || [])];
    const keptTiers = acct.tiersCleared || 0;
    const hadNoPerks = acct.achievements.includes('no_perks');
    const hadGrit = acct.achievements.includes('grit_thorns');
    const hadBlessed = acct.achievements.includes('blessed_roll');

    const fresh = createAccountRecord(acct.name, acct.cls, '', 'die', 'goldshire');
    ['achievements', 'unlockedTitles', 'unlockedEmblems', 'unlockedCards', 'unlockedFrames', 'level', 'xp']
      .forEach((k) => { acct[k] = fresh[k]; });
    acct.seenPerks = keptSeen;
    acct.purchased = keptPurchased;
    grantUnlocks(acct, keptPurchased);
    keptClaims.forEach((k) => { acct[k] = true; grantUnlocks(acct, CLAIM_REWARDS[k].unlocks); });

    acct.xp = (acct.wins || 0) * 45 + (acct.losses || 0) * 20;
    while (acct.xp >= acct.level * 150) { acct.xp -= acct.level * 150; acct.level += 1; }
    grantLevelTitles(acct, true);

    const byId = (id) => ACHIEVEMENTS.find((a) => a.id === id);
    if (keptTiers >= 1) grantAchievement(acct, byId('gauntlet_king'));
    if (keptTiers >= 2) grantAchievement(acct, byId('clear_hard'));
    if (keptTiers >= 3) grantAchievement(acct, byId('clear_expert'));
    if (keptTiers >= 4) grantAchievement(acct, byId('clear_titan'));
    if (hadNoPerks) grantAchievement(acct, byId('no_perks'));
    if (hadGrit) grantAchievement(acct, byId('grit_thorns'));
    if (hadBlessed) grantAchievement(acct, byId('blessed_roll'));
    evaluateMilestones(acct, true);

    if (!acct.unlockedTitles.includes(acct.equippedTitle)) acct.equippedTitle = 'none';
    if (!acct.unlockedEmblems.includes(acct.equippedEmblem)) acct.equippedEmblem = 'die';
    if (!acct.unlockedCards.includes(acct.equippedCard)) acct.equippedCard = 'goldshire';
    if (!acct.unlockedFrames.includes(acct.equippedFrame)) acct.equippedFrame = 'common';
    return true;
  }

  // --- Private Claim Code (1-of-1 Playtester and Creator sets) ---
  function equipClaim(acct, items) {
    if (items.titles?.length) acct.equippedTitle = items.titles[0];
    if (items.emblems?.length) acct.equippedEmblem = items.emblems[0];
    if (items.cards?.length) acct.equippedCard = items.cards[0];
    if (items.frames?.length) acct.equippedFrame = items.frames[0];
  }

  async function claimCode(rawCode) {
    const acct = activeAccount();
    const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!acct || !code) return { ok: false, message: 'Enter a code first.' };
    if (!window.crypto || !crypto.subtle) return { ok: false, message: 'Codes only work over https.' };
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CLAIM_SALT + code));
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    if (!has(CLAIM_HASHES, hex)) return { ok: false, message: 'That code isn\'t valid.' };
    const kind = CLAIM_HASHES[hex], reward = CLAIM_REWARDS[kind];
    if (acct[kind]) return { ok: true, message: `This character already has the ${reward.name} set.` };
    acct[kind] = true;
    grantUnlocks(acct, reward.unlocks);
    equipClaim(acct, reward.unlocks);
    saveAccounts(); syncProfileToRoom(); renderTopbarAccount();
    showToast('1-of-1 unlocked', reward.name, reward.detail);
    return { ok: true, message: `${reward.name} set claimed.` };
  }

  async function runPendingClaim() {
    if (!ui.pendingClaim || !activeAccount()) return;
    const code = ui.pendingClaim; ui.pendingClaim = null;
    const res = await claimCode(code);
    if (!res.ok) showToast('Claim link', 'Code not accepted', res.message);
  }

  function unlockAchievement(id) {
    const acct = activeAccount();
    if (!acct || acct.achievements.includes(id)) return false;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return false;
    grantAchievement(acct, ach);
    if (ach.gold) acct.gold += ach.gold;
    const nonMeta = acct.achievements.filter((x) => !['collector', 'grand_collector', 'archivist'].includes(x)).length;
    if (nonMeta >= 15 && id !== 'collector') unlockAchievement('collector');
    if (nonMeta >= 30 && id !== 'grand_collector') unlockAchievement('grand_collector');
    if (nonMeta >= 50 && id !== 'archivist') unlockAchievement('archivist');
    checkMetaUnlocks(acct);
    saveAccounts();
    showAchievementToast(ach);
    renderTopbarAccount();
    return true;
  }

  const MAX_BASE_LEVEL = 50;
  const PARAGON_XP = 7500;
  const PARAGON_GOLD = 10000;
  const LEVEL_MILESTONES = [
    { lv: 5,  gold: 1000,  label: '+1,000g Tavern Regular Bonus' },
    { lv: 10, gold: 2000,  label: '+2,000g · Title: Highlord' },
    { lv: 15, gold: 3500,  label: '+3,500g Seasoned Roller Bonus' },
    { lv: 20, gold: 5000,  label: '+5,000g · Title: Conqueror' },
    { lv: 25, gold: 7500,  label: '+7,500g Veteran Vault Bonus' },
    { lv: 30, gold: 10000, label: '+10,000g Mythic Contender Bonus' },
    { lv: 35, gold: 12500, label: '+12,500g · Title: Herald of the Titans' },
    { lv: 40, gold: 15000, label: '+15,000g Grand Tavern Bonus' },
    { lv: 45, gold: 20000, label: '+20,000g Apex Challenger Bonus' },
    { lv: 50, gold: 30000, label: '+30,000g · Cap 50 & Endless Paragon' }
  ];
  const xpRequiredFor = (acct) => (acct.level >= MAX_BASE_LEVEL ? PARAGON_XP : acct.level * 150);

  function grantXp(amount, silent = false) {
    const acct = activeAccount(); if (!acct || !amount) return;
    acct.xp = (acct.xp || 0) + amount;
    let gainedLevels = 0, gainedParagon = 0, bonusGold = 0;
    const hitMilestones = [];
    while (acct.xp >= xpRequiredFor(acct)) {
      const req = xpRequiredFor(acct);
      acct.xp -= req;
      if (acct.level < MAX_BASE_LEVEL) {
        acct.level += 1;
        gainedLevels += 1;
        const lvlGold = acct.level * 150;
        acct.gold += lvlGold;
        acct.goldEarned = (acct.goldEarned || 0) + lvlGold;
        bonusGold += lvlGold;
        const ms = LEVEL_MILESTONES.find((m) => m.lv === acct.level);
        if (ms && !(acct.claimedMilestones || []).includes(ms.lv)) {
          if (!acct.claimedMilestones) acct.claimedMilestones = [];
          acct.claimedMilestones.push(ms.lv);
          acct.gold += ms.gold;
          acct.goldEarned = (acct.goldEarned || 0) + ms.gold;
          bonusGold += ms.gold;
          hitMilestones.push(ms);
        }
      } else {
        acct.paragon = (acct.paragon || 0) + 1;
        gainedParagon += 1;
        acct.gold += PARAGON_GOLD;
        acct.goldEarned = (acct.goldEarned || 0) + PARAGON_GOLD;
        bonusGold += PARAGON_GOLD;
      }
    }
    if (gainedLevels > 0) grantLevelTitles(acct, silent);
    if (!silent && (gainedLevels > 0 || gainedParagon > 0)) {
      if (gainedParagon > 0) {
        showToast('Paragon Level Up!', `Paragon ${acct.paragon}`, `+${formatGold(bonusGold)} Paragon Chest awarded`);
      } else {
        const msNote = hitMilestones.length ? ` · Milestone Lv ${hitMilestones[hitMilestones.length - 1].lv}!` : '';
        showToast('Level Up!', `Level ${acct.level}`, `+${formatGold(bonusGold)} bonus${msNote}`);
      }
    }
    saveAccounts(); renderTopbarAccount();
  }

  // --- Daily Tavern Bounties & Daily Seeded Gauntlet ---
  // A new day starts at midnight Eastern for everyone, wherever they are.
  const dayParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  function gameDay() {
    const part = {}; dayParts.formatToParts(new Date()).forEach((x) => { part[x.type] = x.value; });
    const day = `${part.year}-${part.month}-${part.day}`;
    // The 16th's Daily was already out the evening before, when days still flipped at midnight UTC. Deal a fresh one.
    return day === '2026-12-16' ? `${day}.2` : day;
  }
  const dayShift = (day, n) => new Date(Date.parse(`${day.slice(0, 10)}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const dayBefore = (day) => dayShift(day, -1);
  // Each contract takes about three Normal runs, so the full set is an evening's goal rather than one run.
  const BOUNTY_POOL = [
    { id: 'win_rounds',        title: 'Win 15 rounds',                          target: 15, gold: 2000, xp: 250, event: 'win' },
    { id: 'slay_bosses',       title: 'Slay 15 Gauntlet bosses',                target: 15, gold: 2400, xp: 300, event: 'boss', modeHint: 'Solo Gauntlet or Daily' },
    { id: 'cast_perks',        title: 'Use 25 active perks',                    target: 25, gold: 1800, xp: 220, event: 'cast' },
    { id: 'survive_low',       title: 'Survive 10 rolls at ceiling 5 or lower', target: 10, gold: 2000, xp: 250, event: 'low_survive' },
    { id: 'draft_perks',       title: 'Draft 18 perks',                         target: 18, gold: 1500, xp: 200, event: 'draft' },
    { id: 'play_rounds',       title: 'Play 20 rounds',                         target: 20, gold: 1600, xp: 200, event: 'round' },
    { id: 'win_streak_2',      title: 'Reach a 6-win streak',                   target: 6,  gold: 1800, xp: 230, event: 'streak' },
    { id: 'high_wager',        title: 'Win 6 rounds at 500g+ wager',            target: 6,  gold: 2200, xp: 280, event: 'high_wager', modeHint: 'Solo Gauntlet or Online only' },
    { id: 'clutch_rolls',      title: 'Roll 3 clutch 2s (ceiling 5+)',          target: 3,  gold: 2000, xp: 250, event: 'clutch' },
    { id: 'win_holy_shadow',   title: 'Win 8 rounds with a Holy or Shadow perk', target: 8, gold: 1900, xp: 240, event: 'school_hs' },
    { id: 'win_frost_fire',    title: 'Win 8 rounds with a Frost or Fire perk', target: 8,  gold: 1900, xp: 240, event: 'school_ff' },
    { id: 'win_other_school',  title: 'Win 8 rounds with Nature, Arcane, Steel or Trickery', target: 8, gold: 1900, xp: 240, event: 'school_other' }
  ];

  function ensureDailyBounties(acct) {
    if (!acct) return null;
    const today = gameDay();
    // Days used to flip at midnight UTC, so an evening save can be dated tomorrow. It still counts.
    const ahead = dayShift(today, 1);
    if (acct.lastBountyClearDate && ![dayBefore(today), today.slice(0, 10), ahead].includes(acct.lastBountyClearDate.slice(0, 10))) {
      acct.bountyStreak = 0;
    }
    if (!acct.bounties || ![today, ahead].includes(acct.bounties.date) || !Array.isArray(acct.bounties.items) || acct.bounties.items.length !== 3) {
      const rand = ENGINE.seededRand('bounties:' + today);
      const pool = BOUNTY_POOL.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      acct.bounties = {
        date: today,
        bonusClaimed: false,
        items: pool.slice(0, 3).map((b) => ({ id: b.id, progress: 0, target: b.target, done: false }))
      };
      // Prune stale dailyRuns older than 14 entries so localStorage stays lean.
      const runDates = Object.keys(acct.dailyRuns || {}).sort();
      while (runDates.length > 14) { delete acct.dailyRuns[runDates.shift()]; }
      saveAccounts();
    }
    // Contracts drawn before a retune pick up the new counts.
    acct.bounties.items.forEach((item) => {
      const def = BOUNTY_POOL.find((x) => x.id === item.id);
      if (def && !item.done && item.target !== def.target) item.target = def.target;
    });
    return acct.bounties;
  }

  function progressBounties(event, amount = 1) {
    const acct = activeAccount(); if (!acct || ui.mode === 'local') return; // local tables don't count
    const b = ensureDailyBounties(acct); if (!b) return;
    let changed = false;
    b.items.forEach((item) => {
      if (item.done) return;
      const def = BOUNTY_POOL.find((x) => x.id === item.id);
      if (!def || def.event !== event) return;
      item.progress = event === 'streak'
        ? Math.min(item.target, Math.max(item.progress, amount))
        : Math.min(item.target, item.progress + amount);
      changed = true;
      if (item.progress >= item.target) {
        item.done = true;
        acct.gold += def.gold;
        acct.goldEarned = (acct.goldEarned || 0) + def.gold;
        grantXp(def.xp);
        showToast('Daily Bounty Complete!', def.title, `+${formatGold(def.gold)} · +${def.xp} XP`);
      }
    });
    if (changed && !b.bonusClaimed && b.items.every((x) => x.done)) {
      b.bonusClaimed = true;
      const today = b.date;
      const last = (acct.lastBountyClearDate || '').slice(0, 10);
      if (last !== today.slice(0, 10)) acct.bountyStreak = last === dayBefore(today) ? (acct.bountyStreak || 0) + 1 : 1;
      acct.lastBountyClearDate = today;
      const streakBonus = Math.min(5000, acct.bountyStreak * 500);
      const totalGold = 2500 + streakBonus;
      acct.gold += totalGold;
      acct.goldEarned = (acct.goldEarned || 0) + totalGold;
      grantXp(300);
      showToast('All 3 Bounties Cleared!', `Day ${acct.bountyStreak} Daily Streak`, `+${formatGold(totalGold)} · +300 XP`);
    }
    if (changed) {
      saveAccounts();
      if (!el.viewLobby.hidden) renderDailyBoard();
    }
  }

  function buildDailyShareText(run, stageIdx, wonFinal, perks = []) {
    const total = run.bosses.length;
    const cells = Array.from({ length: total }, (_, i) => {
      return i < stageIdx || wonFinal ? '■' : '□';
    }).join('');
    const names = (perks || []).map((id) => (PERKS[id] ? PERKS[id].name : id));
    const status = wonFinal
      ? `Cleared! (${run.deaths || 0} death${run.deaths === 1 ? '' : 's'})`
      : `Fell at Boss ${stageIdx + 1}/${total}`;
    return [
      `Deathroll Daily · ${run.date.slice(0, 10)}`,
      `Modifier: ${run.mod.name}`,
      `${cells} ${status}`,
      names.length ? `Build: ${names.join(', ')}` : 'Build: Purist (0 perks)'
    ].join('\n');
  }

  async function copyShareText(text, label = gameDay()) {
    if (!text) return;
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    showToast('Daily Run Copied!', `Deathroll Daily · ${label.slice(0, 10)}`, 'Paste into Discord or group chat to compare!');
  }

  // A lobby left open past midnight picks up the new day on its own.
  let boardDay = '';
  const checkNewDay = () => { if (boardDay && !el.viewLobby.hidden && boardDay !== gameDay()) renderDailyBoard(); };
  setInterval(checkNewDay, 30000);
  document.addEventListener('visibilitychange', checkNewDay);

  // Time left until the next midnight Eastern, when the Daily and contracts reset.
  const easternClock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function msToDailyReset(now = Date.now()) {
    const part = {}; easternClock.formatToParts(new Date(now)).forEach((x) => { part[x.type] = x.value; });
    let left = 86400000 - (((+part.hour % 24) * 3600 + (+part.minute) * 60 + (+part.second)) * 1000 + (now % 1000));
    // A day with a clock change runs 23 or 25 hours.
    const dayOf = (t) => dayParts.format(new Date(t)), today = dayOf(now);
    if (dayOf(now + left) === today) left += 3600000;
    else if (dayOf(now + left - 3600000) !== today) left -= 3600000;
    return Math.max(0, left);
  }
  const resetLeftText = (ms) => {
    const t = Math.ceil(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
  };
  const resetTimerHtml = () => `<span id="daily-reset" class="reset-timer" role="timer" title="Resets at midnight Eastern"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span class="reset-left mono-num">${resetLeftText(msToDailyReset())}</span></span>`;
  function tickResetTimer() {
    const box = $('daily-reset');
    if (!box || el.viewLobby.hidden || document.hidden) return;
    const left = msToDailyReset(), text = resetLeftText(left);
    const out = box.querySelector('.reset-left');
    if (out.textContent !== text) { out.textContent = text; box.setAttribute('aria-label', `New Daily in ${text}`); }
    if (left < 1500) setTimeout(checkNewDay, 1600);
  }
  setInterval(tickResetTimer, 1000);

  function renderDailyBoard() {
    const acct = activeAccount();
    if (!acct || !el.dailyGauntletSlot || !el.dailyBountiesSlot) return;
    const today = boardDay = gameDay();
    const daily = ENGINE.rollDailyGauntlet(today);
    const runRec = (acct.dailyRuns && acct.dailyRuns[today]) || { attempts: 0, cleared: false, bestStage: 0 };
    const freeRun = runRec.attempts === 0;
    const fee = freeRun ? 0 : daily.retryFee;
    const canAfford = fee === 0 || acct.gold >= fee;
    const saved = savedRun('daily');
    const shownMod = saved ? saved.run.mod : daily.mod;
    const bounties = ensureDailyBounties(acct);
    const doneCount = bounties.items.filter((x) => x.done).length;

    const tips = ['tip-daily', 'tip-contracts'].filter((id) => $(id) && !$(id).hidden), tip = (id) => tips.includes(id) ? '' : 'hidden';
    const best = runRec.cleared ? 'Cleared' : runRec.attempts ? `${runRec.bestStage || 0} of ${daily.stages.length} bosses beaten` : 'Not played';
    el.dailyGauntletSlot.innerHTML = `
      <header class="mode-scene" style="--scene:url('${new URL(CALLING_CARDS.darkmoon.img, location.href)}')">
        <h2>Daily <button type="button" class="tip-btn" aria-label="How the Daily works" aria-expanded="${!tip('tip-daily')}" aria-controls="tip-daily">?</button>${resetTimerHtml()}</h2>
        <p><strong>${escapeHtml(shownMod.name)}</strong> ${escapeHtml(shownMod.desc)}</p>
      </header>
      <p id="tip-daily" class="tip-text" ${tip('tip-daily')}>Everyone gets the same 7 bosses and perk drafts. No wagers. The first try is free, and a new one starts at midnight Eastern. Clear the regular Normal Gauntlet to unlock Hard.</p>
      <dl class="mode-facts">${factsHtml(saved
        ? [['Boss', `${saved.bossNo} of ${saved.run.bosses.length}`], ['Perks', saved.room.players[0].perks.length], ['First clear', formatGold(daily.chest)]]
        : [['Today', best], ['First clear', formatGold(daily.chest)], acct.bountyStreak > 0 ? ['Streak', `${acct.bountyStreak} ${acct.bountyStreak === 1 ? 'day' : 'days'}`] : ['Entry', fee ? formatGold(fee) : 'Free']])}</dl>
      <button id="btn-start-daily" type="button" class="cta-btn" ${saved || canAfford ? '' : 'disabled'}>${saved ? (saved.run.date === today ? 'Continue run' : 'Continue last run') : runRec.cleared ? `Play again for ${formatGold(fee)}` : freeRun ? 'Play today’s Daily' : canAfford ? `Try again for ${formatGold(fee)}` : `Need ${formatGold(fee)}`}</button>
      ${saved ? '<button id="btn-end-daily" type="button" class="text-link-btn">End run</button>' : ''}
      ${runRec.shareText && !saved ? '<button id="btn-lobby-share-daily" type="button" class="secondary-btn full-btn">Share result</button>' : ''}`;

    const playBtn = $('btn-start-daily');
    if (playBtn) playBtn.addEventListener('click', () => { if (!resumeRun('daily')) startDailyGauntletRun(); });
    const endBtn = $('btn-end-daily');
    if (endBtn) wireEndRun(endBtn, 'daily');
    const shareBtn = $('btn-lobby-share-daily');
    if (shareBtn) shareBtn.addEventListener('click', () => copyShareText(runRec.shareText, today));

    el.dailyBountiesSlot.innerHTML = `
      <div class="contracts-head">
        <h3>Contracts <button type="button" class="tip-btn" aria-label="How contracts work" aria-expanded="${!tip('tip-contracts')}" aria-controls="tip-contracts">?</button></h3>
        <span>${bounties.bonusClaimed || doneCount === 3 ? 'All done' : `All 3: <strong class="gold-text">+${formatGold(2500 + Math.min(5000, ((acct.bountyStreak || 0) + 1) * 500))}</strong>`}</span>
      </div>
      <p id="tip-contracts" class="tip-text" ${tip('tip-contracts')}>Contracts pay gold and XP. Check the mode on each contract; local tables don’t count. Finish all 3 each day to build your streak bonus.</p>
      ${bounties.items.map((item) => {
        const def = BOUNTY_POOL.find((x) => x.id === item.id) || { title: item.id, gold: 1000, xp: 100 };
        const pct = Math.min(100, Math.round((item.progress / item.target) * 100));
        return `<div class="contract ${item.done ? 'is-done' : ''}" style="--done:${pct}%">
            <span class="contract-title">${escapeHtml(def.title)}${def.modeHint ? `<br><small class="muted-xs contract-mode">${escapeHtml(def.modeHint)}</small>` : ''}</span>
            <span class="contract-count">${item.done ? 'Done' : `${item.progress}/${item.target}`}</span>
            <span class="contract-gold">${formatGold(def.gold)}</span>
          </div>`;
      }).join('')}`;
  }

  function renderTopbarAccount() {
    const acct = activeAccount();
    $('btn-settings').hidden = !acct;
    if (!acct) return;
    // Your gold also rides on your own seat at the table.
    const seatGold = el.seatsRow?.querySelector('.seat-gold');
    if (seatGold) setHtml(seatGold, goldPlateHtml(acct.gold));
    if (!el.viewLobby.hidden) {
      renderCallingCard(el.lobbyCallingCard, {
        name: acct.name, cls: acct.cls, title: acct.equippedTitle, emblem: acct.equippedEmblem,
        card: acct.equippedCard, frame: acct.equippedFrame, level: acct.level, paragon: acct.paragon,
        playtester: acct.playtester, creator: acct.creator,
        subHtml: goldPlateHtml(acct.gold)
      });
    }
  }

  // --- Room Descriptor & Transport ---
  // Stable public alias for a character, independent of its tab, display name
  // and save code. Like display names, these are player-supplied, not verified.
  function rivalId(acct) {
    if (!acct?.id) return null;
    return 'rv_' + ['table:', 'rival:'].map(s => simpleHash(s + acct.id).padStart(8, '0')).join('');
  }
  function myPlayerDescriptor(idOverride = null) {
    const acct = activeAccount();
    return {
      id: idOverride || ui.myPeerId,
      rivalId: idOverride ? null : rivalId(acct),
      name: acct.name, cls: acct.cls, title: acct.equippedTitle,
      emblem: acct.equippedEmblem, card: acct.equippedCard, frame: acct.equippedFrame,
      level: acct.level || 1, paragon: acct.paragon || 0,
      playtester: acct.playtester, creator: acct.creator,
      bank: acct.gold, presence: true, net: 0, perks: [], spentPerks: []
    };
  }

  // --- Saved Gauntlet runs ---
  // One regular run and one Daily are kept per character, so a refresh, a closed tab or the Leave button never costs a run.
  const TAB_ID = Math.random().toString(36).slice(2);
  const runSlot = (run) => (run.isDaily ? 'daily' : 'tier');
  const runKey = (slot, acctKey = ui.activeAcctKey) => `${RUN_KEY}:${acctKey}:${slot}`;

  function persistLocalRun(key, slot, raw) {
    const pending = pendingRunWrites.get(key) || new Map();
    try {
      if (raw === null) localStorage.removeItem(runKey(slot, key));
      else localStorage.setItem(runKey(slot, key), raw);
    } catch {
      pending.set(slot, raw);
      pendingRunWrites.set(key, pending);
      localWriteChanged(key);
      return false;
    }
    pending.delete(slot);
    if (!pending.size) pendingRunWrites.delete(key);
    localWriteChanged(key);
    return true;
  }

  function saveRun() {
    const run = ui.gauntletRun;
    if (ui.mode !== 'gauntlet' || !room || !run || run.over || !activeAccount()) return;
    const slot = runSlot(run);
    persistLocalRun(ui.activeAcctKey, slot, JSON.stringify({
      tab: TAB_ID, run, stage: ui.gauntletStage, pendingDrafts: ui.pendingDrafts, draftOffer: ui.draftOffer,
      peek: ui.runPeek, flags: ui.roundFlags, settledSeq: ui.settledSeq, room
    }));
    // If only the tab marker fails, the saved run can still be opened from the lobby.
    try { sessionStorage.setItem(OPEN_RUN_KEY, runKey(slot)); } catch {}
  }
  function forgetRun(slot, acctKey = ui.activeAcctKey) {
    if (acctKey) persistLocalRun(acctKey, slot, null);
  }
  function savedRun(slot) {
    const pending = pendingRunWrites.get(ui.activeAcctKey);
    let s;
    try {
      const raw = pending?.has(slot) ? pending.get(slot) : localStorage.getItem(runKey(slot));
      s = JSON.parse(raw || 'null');
    } catch { return null; }
    if (!s || !s.run || !s.room || !s.room.round || !Array.isArray(s.run.bosses) || !s.run.bosses[s.stage]) return null;
    if (!Array.isArray(s.room.players) || s.room.players.length !== 2) return null;
    // A Daily can be finished the day after it started, then it's gone.
    if (slot === 'daily' ? !(s.run.isDaily && s.run.mod && s.run.date >= dayBefore(gameDay())) : !TIERS[s.run.tier]) return null;
    s.room.players.forEach((p) => ['perks', 'forged', 'extra', 'spentPerks'].forEach((k) => { p[k] = (p[k] || []).filter((id) => has(PERKS, id)); }));
    if (s.draftOffer && !s.draftOffer.picks.every((x) => has(PERKS, x.id))) s.draftOffer = null;
    const won = s.room.round.finished && s.room.round.winnerIds.includes('hero');
    s.bossNo = Math.min(s.run.bosses.length, s.stage + 1 + (won ? 1 : 0));
    return s;
  }
  function resumeLabel(s) {
    const name = s.run.bosses[s.bossNo - 1].name;
    const phase = s.room.round.finished ? (s.room.round.winnerIds.includes('hero') ? 'Next up' : 'Spirit Healer')
      : s.pendingDrafts > 0 && !s.room.round.active ? 'Draft' : 'Fight';
    return `${phase} · ${name}`;
  }

  function resumeRun(slot) {
    const s = savedRun(slot); if (!s) return false;
    closeTransport(); ui.mode = 'gauntlet'; ui.isHost = true; ui.roomCode = null; syncUrl(null);
    ui.gauntletRun = s.run; ui.gauntletStage = s.stage; ui.pendingDrafts = s.pendingDrafts || 0;
    ui.draftOffer = s.draftOffer || null; ui.runPeek = s.peek || null;
    room = s.room; ui.roundId = room.round.id;
    showTableView();
    resetRoundFlags(); Object.assign(ui.roundFlags, s.flags);
    ui.lastRollSeq = room.round.rollSeq; ui.settledSeq = s.settledSeq || 0;
    appendLog('system', `Run restored: boss ${s.stage + 1} of ${runStages()}, ${styledName(room.players[1])}.`);
    syncProfileToRoom();
    // The page may have closed while a roll was still spinning. Its result stands.
    const lr = room.round.lastRoll, unseen = Boolean(lr && lr.seq > ui.settledSeq);
    if (unseen) applyClientRollSideEffects(lr);
    if (room.round.finished) {
      const won = room.round.winnerIds.includes('hero');
      // Daily and regular fights can be resumed in any order. Older saves only stored stage results.
      const settled = s.run.settledRoundId ? s.run.settledRoundId === room.round.id
        : !unseen && s.run.results?.[s.stage] === (won ? 'W' : 'L');
      if (!settled) recordMatchOutcome(room, 'hero');
      if (won && !unseen && s.stage + 1 < runStages()) {
        startGauntletRun(s.stage + 1, room.players[0]);
        return true;
      }
      if (unseen) showOutcome(room);
    }
    saveRun(); // claims the run for this tab
    renderTable(); scheduleBotIfNeeded();
    if (draftPending()) openPerkDraft();
    else if (!room.round.finished && ui.runPeek) {
      const id = ENGINE.CHOICE.find((pid) => ui.runPeek.key === [ui.roundId, room.round.rollSeq, pid].join('|'));
      if (id) useActivePerk('hero', id);
    }
    return true;
  }
  // Give up a saved run from the lobby. It goes in the match history as a loss.
  function endSavedRun(slot) {
    const acct = activeAccount(), s = savedRun(slot); if (!acct || !s) return;
    const { run } = s, hero = s.room.players[0];
    const beaten = s.room.round.finished && s.room.round.winnerIds.includes('hero') ? s.stage + 1 : s.stage;
    let shareText = null;
    if (run.isDaily) {
      shareText = buildDailyShareText(run, beaten, false, hero.perks);
      const dr = (acct.dailyRuns || {})[run.date];
      if (dr && !dr.cleared) dr.shareText = shareText;
    }
    logRecentRun(acct, {
      mode: 'gauntlet', tier: run.tier, label: run.isDaily ? `Daily (${run.mod.name})` : `${TIERS[run.tier].name} Gauntlet`,
      cleared: false, stage: beaten + 1, total: run.bosses.length, net: run.net || 0, perks: hero.perks.slice(0, 5), shareText
    });
    forgetRun(slot); saveAccounts(); renderTierPicker(); renderDailyBoard();
  }
  // Two taps to end a run, so a stray thumb can't.
  function wireEndRun(btn, slot) {
    let armed = false;
    btn.onclick = () => {
      if (armed) { endSavedRun(slot); return; }
      armed = true; btn.textContent = 'Tap again to end it'; btn.classList.add('is-danger');
      setTimeout(() => { armed = false; btn.textContent = 'End run'; btn.classList.remove('is-danger'); }, 4000);
    };
    btn.textContent = 'End run'; btn.classList.remove('is-danger');
  }

  let calloutTimer = null;
  // One reserved line under the saves. Several events in one roll take turns on it; the log keeps them all.
  function showPerkCallout(text, ms = 4500) {
    if (!text) return;
    clearTimeout(calloutTimer);
    const parts = String(text).split(/(?<=[.!]) (?=\S)/).reduce((out, x) => {
      const last = out[out.length - 1];
      if (last && (last + ' ' + x).length <= 54) out[out.length - 1] = last + ' ' + x; else out.push(x);
      return out;
    }, []);
    const each = Math.max(1700, ms / parts.length);
    const next = () => {
      if (!parts.length) { el.perkCallout.hidden = true; el.rollSubline.classList.remove('is-covered'); return; }
      el.perkCallout.textContent = parts.shift();
      el.perkCallout.hidden = false; el.rollSubline.classList.add('is-covered');
      calloutTimer = setTimeout(next, each);
    };
    next();
  }

  function recordSeenPerk(perkId) {
    const acct = activeAccount();
    if (!acct || !PERKS[perkId]) return;
    if (!acct.seenPerks.includes(perkId)) {
      acct.seenPerks.push(perkId);
      saveAccounts();
      evaluateMilestones(acct);
    }
  }

  // --- Build helpers: schools and combos ---
  const schoolTag = (id, extra = '') => `<span class="school-tag" style="--school:${SCHOOLS[id].color}">${icon('s_' + id)}${escapeHtml(SCHOOLS[id].name)}${extra}</span>`;
  const comboTag = (d) => `<span class="combo-tag">${icon('combo')}${escapeHtml(d.name)}</span>`;
  const forgedTag = '<span class="forged-tag">Titanforged</span>';
  const isForged = (seat, id) => (seat.forged || []).includes(id);
  const kindText = (id, forged) => {
    const p = PERKS[id], uses = p.n[forged ? 1 : 0];
    return p.kind === 'passive' ? 'Passive' : `${ENGINE.actionInfo(id).timing} · ${uses} ${uses === 1 ? 'use' : 'uses'}${p.noCharge ? ' · No recharge' : ''}`;
  };
  function buildRowsHtml(perks) {
    const row = (head, desc) => `<div class="perk-tip-seat-row"><div class="perk-tip-seat-row-head">${head}</div><div class="muted-xs">${escapeHtml(desc)}</div></div>`;
    return ENGINE.bonusesFor(perks).map((b) => row(schoolTag(b.school, ` ${b.count}`), SCHOOLS[b.school].two + (b.count >= 4 ? ` ${SCHOOLS[b.school].four}` : ''))).join('')
      + ENGINE.duosFor(perks).map((d) => row(comboTag(d), d.desc)).join('');
  }
  // Soft breaks so long names wrap cleanly in the five small tiles.
  const tileName = (name) => escapeHtml(name).replace(/Shadowstep|Counterspell|Reincarnation|Retribution|Rejuvenation|Combustion|Brilliance/g, (w) => ({ Shadowstep: 'Shadow&shy;step', Counterspell: 'Counter&shy;spell', Reincarnation: 'Reincar&shy;nation', Retribution: 'Retri&shy;bution', Rejuvenation: 'Rejuve&shy;nation', Combustion: 'Combus&shy;tion', Brilliance: 'Brilli&shy;ance' }[w]));
  const notesHtml = (seat) => {
    const list = ENGINE.notes(room, seat);
    return list.length ? `<span class="note-row">${list.map((n) => `<span class="note ${n.good ? 'is-good' : 'is-bad'}">${escapeHtml(n.text)}</span>`).join('')}</span>` : '';
  };

  function closePerkTooltip() {
    if (!ui.activeTooltip) return;
    ui.activeTooltip = null;
    el.perkTooltip.hidden = true;
    el.perkTooltip.innerHTML = '';
    el.perksList.querySelectorAll('.perk-chip.is-selected').forEach((c) => c.classList.remove('is-selected'));
  }

  function castActivePerk(me, pid) {
    closePerkTooltip();
    if (ui.animating || dice.down) return; // the roll is already decided, even if it's still under the mug
    if (ui.mode === 'online' && !ui.isHost) {
      if (ENGINE.CHOICE.includes(pid)) sendPacket('perk_choice_req', { perkId: pid });
      else { recordActivePerkCast(me.id, pid); sendPacket('perk_use', { id: ui.myPeerId, perkId: pid }); }
    } else {
      useActivePerk(me.id, pid);
    }
  }

  function renderPerkTooltip() {
    const tip = ui.activeTooltip;
    if (!tip || !room) {
      el.perkTooltip.hidden = true;
      el.perkTooltip.innerHTML = '';
      return;
    }

    if (tip.kind === 'perk') {
      const me = getMySeat();
      const p = PERKS[tip.perkId];
      if (!me || !p || !ENGINE.perksOf(me).includes(p.id)) { closePerkTooltip(); return; }
      const { usable, label } = perkAvailability(me, p.id);
      const forged = isForged(me, p.id);
      const info = ENGINE.actionInfo(p.id, room, me);
      const details = [info.timing, info.target && `Target → ${info.target}`].filter(Boolean).join(' · ');
      const statusText = usable ? details : p.kind === 'passive' ? (label === 'Used' ? 'Used up this round' : 'Works on its own')
        : label === 'Used' ? 'Used up this round' : label === 'Ready' || /^x/.test(label) ? 'Use it on your turn' : label;

      el.perkTooltip.innerHTML = `
        <div class="perk-tip-head">
          <div class="perk-tip-title">
            ${perkIcon(p.id)}<strong>${escapeHtml(p.name)}</strong>
            ${schoolTag(p.school)}${forged ? forgedTag : ''}
            <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${kindText(p.id, forged)}</span>
          </div>
          <div class="perk-tip-actions-head">
            <button type="button" class="perk-tip-link" data-tip-index>All 64 ›</button>
            <button type="button" class="perk-tip-close" data-tip-close aria-label="Close tooltip">✕</button>
          </div>
        </div>
        <p class="perk-tip-desc">${escapeHtml(ENGINE.describe(p.id, forged))}</p>
        ${info.copy ? `<p class="perk-tip-desc"><strong>Copies ${escapeHtml(PERKS[info.copy].name)}</strong> · ${escapeHtml(ENGINE.describe(info.copy))}</p>` : ''}
        <div class="perk-tip-foot">
          <span class="perk-tip-status">${escapeHtml(statusText)}</span>
          ${usable ? `<button type="button" class="perk-tip-cast-btn" data-tip-cast="${p.id}">Use ${escapeHtml(p.name)}</button>` : ''}
        </div>`;
      el.perkTooltip.hidden = false;
      const castBtn = el.perkTooltip.querySelector('[data-tip-cast]');
      if (castBtn) castBtn.addEventListener('click', () => castActivePerk(me, p.id));
    } else if (tip.kind === 'seat') {
      const seat = room.players.find((pl) => pl.id === tip.seatId);
      const held = seat ? ENGINE.perksOf(seat) : [];
      if (!held.length) { closePerkTooltip(); return; }
      const rows = held.map((pid) => {
        const p = PERKS[pid];
        if (!p) return '';
        const forged = isForged(seat, pid);
        const left = ENGINE.usesLeft(seat, pid);
        const typeLabel = p.kind === 'passive' ? 'Passive' : left <= 0 ? 'Used' : `${left} ${left === 1 ? 'use' : 'uses'} left`;
        return `
          <div class="perk-tip-seat-row">
            <div class="perk-tip-seat-row-head">
              ${perkIcon(pid)}<strong>${escapeHtml(p.name)}</strong>${forged ? forgedTag : ''}
              <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${escapeHtml(typeLabel)}</span>
            </div>
            <div class="muted-xs">${escapeHtml(ENGINE.describe(pid, forged))}</div>
          </div>`;
      }).join('');
      el.perkTooltip.innerHTML = `
        <div class="perk-tip-head">
          <div class="perk-tip-title"><strong>${escapeHtml(seat.name)}'s perks</strong></div>
          <div class="perk-tip-actions-head">
            <button type="button" class="perk-tip-link" data-tip-index>All 64 ›</button>
            <button type="button" class="perk-tip-close" data-tip-close aria-label="Close tooltip">✕</button>
          </div>
        </div>
        <div class="perk-tip-list">${rows}${buildRowsHtml(held)}</div>`;
      el.perkTooltip.hidden = false;
    } else if (tip.kind === 'build') {
      const me = getMySeat();
      const rows = me ? buildRowsHtml(ENGINE.perksOf(me)) +
        (ENGINE.rechargeTarget(me) ? `<div class="muted-xs">Next recharge goes to <strong>${escapeHtml(PERKS[ENGINE.rechargeTarget(me)].name)}</strong>.</div>` : '') +
        '<div class="muted-xs">Instant keeps your turn. Roll now resolves it immediately. Choose lets you pick a result. End turn passes without rolling. May pass depends on the outcome.</div>' +
        '<div class="muted-xs">Recharge adds one use to the eligible active with the fewest uses (max 3). Ties go to the first slot. Passives and No recharge cards are skipped.</div>' : '';
      if (!rows) { closePerkTooltip(); return; }
      el.perkTooltip.innerHTML = `
        <div class="perk-tip-head">
          <div class="perk-tip-title"><strong>Your build</strong></div>
          <div class="perk-tip-actions-head"><button type="button" class="perk-tip-close" data-tip-close aria-label="Close">✕</button></div>
        </div>
        <div class="perk-tip-list">${rows}</div>`;
      el.perkTooltip.hidden = false;
    }

    const closeBtn = el.perkTooltip.querySelector('[data-tip-close]');
    if (closeBtn) closeBtn.addEventListener('click', closePerkTooltip);
    const idxBtn = el.perkTooltip.querySelector('[data-tip-index]');
    if (idxBtn) idxBtn.addEventListener('click', () => { closePerkTooltip(); openProfile('perks'); });
  }

  // --- Sanitize Remote Data (rooms run over a public relay, so never trust a packet) ---
  const cleanInt = (v, min, max, fallback) => Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;
  const cleanText = (v, max) => String(v === undefined || v === null ? '' : v).slice(0, max);
  const cleanId = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(v)) ? v : null;
  const cleanPerks = (list, max = SLOTS) => Array.isArray(list)
    ? Array.from(new Set(list.filter((id) => typeof id === 'string' && has(PERKS, id)))).slice(0, max) : [];

  // Per-round counters: plain small numbers under plain keys, nothing else.
  function cleanCounters(v) {
    const out = {};
    if (v && typeof v === 'object') {
      Object.keys(v).slice(0, 160).forEach((k) => {
        if (/^[a-z][a-zA-Z0-9_]{0,30}$/.test(k) && k !== 'constructor') out[k] = cleanInt(v[k], 0, 999, 0);
      });
    }
    return out;
  }

  function cleanPlayer(p) {
    const id = p && cleanId(p.id);
    if (!id) return null;
    return {
      id,
      rivalId: window.DR_RIVALS?.valid(p.rivalId) ? p.rivalId : null,
      name: cleanText(p.name, 18).trim() || 'Stranger',
      cls: has(WOW_CLASSES, p.cls) ? p.cls : 'warrior',
      title: TITLES.some((t) => t.id === p.title) ? p.title : 'none',
      emblem: has(EMBLEMS, p.emblem) ? p.emblem : 'die',
      card: has(CALLING_CARDS, p.card) ? p.card : 'goldshire',
      frame: FRAMES.some((f) => f.id === p.frame) ? p.frame : 'common',
      level: cleanInt(p.level, 1, 50, 1), paragon: cleanInt(p.paragon, 0, 9999, 0),
      playtester: p.playtester === true, creator: p.creator === true,
      bank: cleanInt(p.bank, 0, 1e12, null), presence: p.presence === true,
      net: cleanInt(p.net, -1e12, 1e12, 0),
      perks: cleanPerks(p.perks),
      forged: cleanPerks(p.forged, 64),
      extra: cleanPerks(p.extra, 64),
      spentPerks: cleanPerks(p.spentPerks, 64),
      fx: cleanCounters(p.fx)
    };
  }

  function cleanLastRoll(lr) {
    const playerId = lr && cleanId(lr.playerId);
    if (!playerId) return null;
    const list = (v) => Array.isArray(v) ? v.slice(0, 12) : [];
    return {
      seq: cleanInt(lr.seq, 0, 1e9, 0), playerId,
      name: cleanText(lr.name, 18), cls: has(WOW_CLASSES, lr.cls) ? lr.cls : 'warrior',
      value: cleanInt(lr.value, 1, 1e8, 1), max: cleanInt(lr.max, 1, 1e8, 1),
      nonRoll: lr.nonRoll === true, dead: lr.dead === true, savedByPerk: lr.savedByPerk === true, isOpeningRoll: lr.isOpeningRoll === true,
      perkEvent: lr.perkEvent ? cleanText(lr.perkEvent, 1200) : null,
      goldPayouts: list(lr.goldPayouts).filter((g) => g && cleanId(g.playerId)).map((g) => ({ playerId: g.playerId, amount: cleanInt(g.amount, 0, 1000, 0) })),
      achTriggers: list(lr.achTriggers).filter((t) => t && cleanId(t.playerId) && ['grit_thorns', 'blessed_roll'].includes(t.id)).map((t) => ({ playerId: t.playerId, id: t.id }))
    };
  }

  function cleanRoom(r) {
    if (!r || !r.round || !Array.isArray(r.players)) return null;
    const players = r.players.slice(0, MAX_PLAYERS).map(cleanPlayer).filter(Boolean);
    const hostId = cleanId(r.hostId);
    if (!players.length || !hostId) return null;
    const o = r.round;
    const ids = (v) => Array.isArray(v) ? v.filter(cleanId).slice(0, MAX_PLAYERS) : [];
    const startMax = cleanInt(o.startMax, 2, MAX_WAGER * 10, 1000);
    return {
      code: sanitizeCode(r.code), hostId, ruleset: r.ruleset === 'classic' ? 'classic' : 'perks',
      dice3d: typeof r.dice3d === 'boolean' ? r.dice3d : undefined,
      wager: cleanInt(r.wager, 1, MAX_WAGER, 100), mult: r.mult === 1 ? 1 : 10,
      perTurn: cleanInt(r.perTurn, 1, 5, 2), slots: cleanInt(r.slots, 3, SLOTS, PVP_SLOTS), players,
      waiting: (Array.isArray(r.waiting) ? r.waiting : []).slice(0, MAX_PLAYERS).map(cleanPlayer).filter(Boolean),
      departedIds: ids(r.departedIds), revision: cleanInt(r.revision, 0, 1e12, 0), closed: r.closed === true,
      round: {
        id: cleanId(o.id), isDouble: o.isDouble === true, voided: o.voided === true,
        active: o.active === true, finished: o.finished === true, startMax,
        currentMax: cleanInt(o.currentMax, 1, startMax, startMax),
        potBonusMult: o.potBonusMult === 2 ? 2 : o.potBonusMult === 1.5 ? 1.5 : 1,
        rollCount: cleanInt(o.rollCount, 0, 1e6, 0),
        begun: o.begun === true, prevMax: cleanInt(o.prevMax, 0, startMax, 0),
        doom: cleanInt(o.doom, 0, 1e6, 0), doomDeep: o.doomDeep === true, lastCast: typeof o.lastCast === 'string' && has(PERKS, o.lastCast) ? o.lastCast : null,
        heroismIds: ids(o.heroismIds), draftedIds: ids(o.draftedIds), turnIndex: cleanInt(o.turnIndex, 0, players.length - 1, 0),
        rollSeq: cleanInt(o.rollSeq, 0, 1e9, 0), lastRoll: cleanLastRoll(o.lastRoll),
        loserId: cleanId(o.loserId), winnerIds: ids(o.winnerIds)
      },
      lastFinished: cleanFinished(r.lastFinished)
    };
  }
  // Only a settled, unvoided round can be paid out late.
  function cleanFinished(f) {
    if (!f || typeof f !== 'object') return null;
    const done = cleanRoom({ ...f, lastFinished: null });
    if (!done || !done.round.id || !done.round.finished || done.round.voided) return null;
    delete done.lastFinished;
    return done;
  }

  function makeInitialRoom(code, hostPlayer, ruleset) {
    ui.roundId = newRoundId();
    ui.lastRollSeq = 0; ui.settledSeq = 0; // a new room counts its rolls from zero
    pendingChoices = {};
    resetRoundFlags();
    return {
      code, hostId: hostPlayer.id, ruleset, wager: 100, mult: 10,
      perTurn: ui.mode === 'gauntlet' ? ENGINE.PER_TURN : 2,
      slots: ui.mode === 'gauntlet' ? SLOTS : PVP_SLOTS,
      players: [hostPlayer], waiting: [], departedIds: [],
      round: {
        id: ui.roundId, isDouble: false,
        active: false, finished: false, startMax: 1000, currentMax: 1000,
        potBonusMult: 1, rollCount: 0,
        begun: false, prevMax: 0, doom: 0, doomDeep: false, lastCast: null, heroismIds: [], draftedIds: [],
        turnIndex: 0, rollSeq: 0, lastRoll: null, loserId: null, winnerIds: []
      }
    };
  }

  const stateTopic = (c) => `${TOPIC_PREFIX}/${c}/state`;
  const eventTopic = (c) => `${TOPIC_PREFIX}/${c}/events`;
  const TURN_PACKETS = new Set(['perk_choice_req', 'perk_choice', 'perk_use', 'roll_req']);
  const ROUND_PACKETS = new Set([...TURN_PACKETS, 'perk_pick', 'draft_skip']);
  const PRESENCE_INTERVAL = 8000, PRESENCE_TIMEOUT = 120000;
  const peerSeen = new Map();
  let presenceTimer, relaySearchTimer;
  // A sleeping host phone freezes the whole table, so keep the screen on
  // while an online table is open. Browsers drop the lock when hidden.
  let screenLock = null;
  async function holdScreen() {
    if (screenLock || document.hidden || ui.mode !== 'online' || !navigator.wakeLock) return;
    try {
      screenLock = await navigator.wakeLock.request('screen');
      screenLock.addEventListener('release', () => { screenLock = null; });
      if (ui.mode !== 'online') releaseScreen();
    } catch { screenLock = null; }
  }
  function releaseScreen() { const lock = screenLock; screenLock = null; lock?.release().catch(() => {}); }
  function wakeTable() {
    if (!document.hidden && ui.mode === 'online') { mqtt?.checkConnection(); holdScreen(); }
  }
  document.addEventListener('visibilitychange', wakeTable);
  window.addEventListener('pageshow', e => { if (e.persisted) wakeTable(); });
  window.addEventListener('online', wakeTable);

  function closeTransport() {
    releaseScreen();
    clearTimeout(relaySearchTimer);
    clearInterval(joinRetryTimer); joinRetryTimer = null; clearTimeout(botTimer);
    clearInterval(presenceTimer); peerSeen.clear();
    pendingChoices = {};
    if (mqtt) { mqtt.close(); mqtt = null; }
    if (bc) { bc.close(); bc = null; }
  }

  function sendPacket(kind, payload, retain = false) {
    if (room && ROUND_PACKETS.has(kind)) {
      payload = { ...payload, roundId: room.round.id };
      if (TURN_PACKETS.has(kind)) payload.rollSeq = room.round.rollSeq;
    }
    const msg = { msgId: ui.myPeerId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), kind, from: ui.myPeerId, payload };
    seenMsgs.add(msg.msgId);
    if (seenMsgs.size > 400) seenMsgs.delete(seenMsgs.values().next().value);
    if (ui.mode === 'online' && ui.roomCode) {
      const topic = kind === 'state' ? stateTopic(ui.roomCode) : eventTopic(ui.roomCode);
      if (mqtt) mqtt.publish(topic, msg, retain);
      if (bc) { try { bc.postMessage({ topic, msg }); } catch {} }
    }
  }

  function broadcastState() {
    if (!room || ui.mode !== 'online' || !ui.isHost) return;
    // Older snapshots can arrive after newer ones via the other transport.
    room.revision = (room.revision || 0) + 1;
    // Keep a copy so the host can refresh without killing the table.
    try { sessionStorage.setItem(HOSTED_ROOM_KEY, JSON.stringify({ acct: ui.activeAcctKey, brokerIdx: ui.brokerIdx, room })); } catch {}
    sendPacket('state', room, true);
    closeLateDraft(); // the host never receives its own state, so close a pick the round has overtaken here
  }
  const forgetHostedRoom = () => sessionStorage.removeItem(HOSTED_ROOM_KEY);

  function resumeHostedRoom(code) {
    let saved; try { saved = JSON.parse(sessionStorage.getItem(HOSTED_ROOM_KEY) || 'null'); } catch { return false; }
    const restored = saved && cleanRoom(saved.room);
    if (!restored || restored.closed || restored.code !== code || restored.hostId !== ui.myPeerId || saved.acct !== ui.activeAcctKey || !activeAccount()) return false;
    const host = restored.players.find((p) => p.id === ui.myPeerId);
    if (host) host.presence = true;
    room = restored; ui.mode = 'online'; ui.roomCode = code; ui.isHost = true; ui.inviteCode = null;
    ui.ruleset = room.ruleset; ui.roundId = room.round.id;
    showTableView();
    ui.lastRollSeq = room.round.rollSeq;
    if (room.round.finished) recordMatchOutcome(room, ui.myPeerId);
    appendLog('system', `Table ${code} restored.`);
    connectOnline(code, true, saved.brokerIdx || 0); renderTable();
    return true;
  }

  function connectOnline(code, asHost, preferredBroker = 0) {
    closeTransport();
    if (!Number.isInteger(preferredBroker) || !BROKERS[preferredBroker]) preferredBroker = 0;
    ui.mode = 'online'; ui.roomCode = code; ui.isHost = asHost; ui.brokerIdx = preferredBroker; ui.connState = 'connecting';
    syncUrl(code);

    const handleInbound = (topic, raw, viaBc = false) => {
      let msg; try { msg = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return; }
      if (!msg || !msg.msgId || seenMsgs.has(msg.msgId)) return;
      seenMsgs.add(msg.msgId);
      if (msg.from === ui.myPeerId) return;
      if (viaBc && ui.connState !== 'live') { ui.connState = 'live'; renderTopbarRoom(); }
      onRemoteMessage(msg);
    };

    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(`${IS_PREVIEW ? 'wow-deathroll-preview4' : 'wow-deathroll-v4'}-${code}`);
      bc.onmessage = (ev) => { if (ev.data && ev.data.msg) handleInbound(ev.data.topic, ev.data.msg, true); };
    }

    mqtt = new RelayPair(
      BROKERS,
      () => { if (ui.isHost && room) broadcastState(); else sendPacket('join', myPlayerDescriptor()); },
      (topic, text) => handleInbound(topic, text, false),
      (status, bIdx) => {
        clearTimeout(relaySearchTimer);
        ui.connState = status; ui.brokerIdx = bIdx;
        if (status === 'live') syncUrl(code);
        renderTopbarRoom();
      }
    );
    mqtt.connect([stateTopic(code), eventTopic(code)]);
    holdScreen();

    if (asHost) {
      setTimeout(() => { if (ui.mode === 'online' && room) broadcastState(); }, 150);
    } else {
      let attempts = 0;
      const tryJoin = () => {
        if (ui.mode !== 'online' || ui.isHost) { clearInterval(joinRetryTimer); return; }
        const seated = room && room.players.some((p) => p.id === ui.myPeerId);
        const queued = room && room.waiting.some((p) => p.id === ui.myPeerId);
        if (seated || queued) { clearInterval(joinRetryTimer); return; }
        // Quick tries first, then every third tick, so a host who is still
        // sending the invite from another app is answered when they return.
        attempts++;
        if (attempts <= 8 || attempts % 3 === 0) sendPacket('join', myPlayerDescriptor());
      };
      const client = mqtt;
      setTimeout(() => { if (client === mqtt) tryJoin(); }, 150);
      joinRetryTimer = setInterval(tryJoin, 2400);
    }
    watchOnlinePresence();
  }

  // Reloads retain the peer ID. Unlike explicit Leave, a lost tab/connection
  // gets a grace period to return without disturbing the round.
  function watchOnlinePresence() {
    const opened = performance.now();
    let lastTick = opened, graceUntil = opened;
    presenceTimer = setInterval(() => {
      if (!room) return;
      const now = performance.now();
      // After a suspended/background tab wakes, give live peers time to check in.
      if (now - lastTick > PRESENCE_INTERVAL * 2) graceUntil = now + PRESENCE_INTERVAL * 2;
      lastTick = now;
      const me = room.players.find((p) => p.id === ui.myPeerId) || room.waiting.find((p) => p.id === ui.myPeerId);
      if (me) sendPacket('presence', {});
      if (now < graceUntil) return;
      const gone = (p) => p?.presence && now - (peerSeen.get(p.id) ?? opened) >= PRESENCE_TIMEOUT;
      if (ui.isHost) {
        const stale = [...room.players, ...room.waiting].filter((p) => p.id !== ui.myPeerId && !room.departedIds.includes(p.id) && gone(p));
        if (stale.length) removeOnlinePlayers(stale.map((p) => p.id), true);
      } else if (gone(room.players.find((p) => p.id === room.hostId))) {
        closeOnlineTable('The host stopped responding. Any unfinished wager was voided.');
      }
    }, PRESENCE_INTERVAL);
  }

  function clearRoundPrompts() {
    [el.modalDraft, el.modalLoaded].forEach((modal) => { if (modal.open) modal.close(); });
    ui.draftOffer = null;
    closePerkTooltip();
  }

  function closeOnlineTable(message) {
    clearRoundPrompts();
    ui.inviteCode = null;
    showLobbyView();
    showToast('Online table', 'Table closed', message);
  }

  function nextOnlinePlayers() {
    const seated = room.players.filter((p) => !room.departedIds.includes(p.id));
    return seated.concat(room.waiting.slice(0, MAX_PLAYERS - seated.length));
  }

  function fillNextOnlineSeats() {
    const seated = room.players.length - room.departedIds.length;
    const next = nextOnlinePlayers();
    room.waiting.splice(0, next.length - seated).forEach((p) => appendLog('system', `${styledName(p)} sat down for the next round.`));
    room.players = next;
    room.departedIds = [];
  }

  function removeOnlinePlayers(ids, disconnected = false) {
    const drop = new Set(ids);
    const seats = room.players.filter((p) => drop.has(p.id) && !room.departedIds.includes(p.id));
    const waiting = room.waiting.filter((p) => !drop.has(p.id));
    if (!seats.length && waiting.length === room.waiting.length) return;
    room.waiting = waiting;
    ids.forEach((id) => { delete pendingChoices[id]; peerSeen.delete(id); });
    seats.forEach((p) => appendLog('system', `${styledName(p)} ${disconnected ? 'disconnected' : 'left the table'}.`));
    room.departedIds.push(...seats.map((p) => p.id));

    if (seats.length && room.round.active && !room.round.finished) {
      flushRoll(); // preserve an already accepted action, but never settle this unfinished wager
      clearRoundPrompts();
      startNewRound(null, false, false, true);
      return;
    }
    if (seats.length && !room.round.finished) {
      fillNextOnlineSeats();
      room.round.draftedIds = room.round.draftedIds.filter((id) => !drop.has(id));
      room.round.turnIndex = 0;
      if (room.wager > wagerLimit()) { startNewRound(null, false); offerRoundDraft(); return; }
    }
    // A finished round must retain all original seats until Rematch.
    broadcastState(); renderTable(); offerRoundDraft();
  }

  // --- Rounds (the rules themselves live in engine.js) ---
  function computePot() {
    if (!room || room.noWager) return 0;
    const base = room.players.length >= 3 ? room.wager * (room.players.length - 1) : room.wager;
    return Math.round(base * (room.round.potBonusMult || 1));
  }

  const onlineBank = (p) => p.id === ui.myPeerId ? activeAccount()?.gold ?? p.bank : p.bank;

  // Highest wager every seat can actually cover (a loser pays each winner).
  function wagerLimit(players = room?.players) {
    if (!room || ui.mode === 'gauntlet') return MAX_WAGER;
    const acct = activeAccount();
    const banks = ui.mode === 'local' ? [acct ? acct.gold : 0] : players.map(onlineBank).filter(Number.isFinite);
    if (!banks.length) return MAX_WAGER;
    const payouts = Math.max(1, players.length - 1);
    return Math.min(MAX_WAGER, Math.max(MIN_WAGER_LIMIT, Math.floor(Math.min(...banks) / payouts)));
  }
  const roundLocked = () => ui.animating || (room.round.active && !room.round.finished);

  // The room chooses presentation only. Motion and renderer support are local.
  const preferredDice3d = () => ui.mode === 'online' && typeof room?.dice3d === 'boolean' ? room.dice3d : personalDice3d();
  const lobbyDice3d = () => ui.lobbyDice3d ?? personalDice3d();
  const diceStyleValue = (animated) => animated ? 'animated' : 'classic';
  const canEditTableDiceStyle = () => Boolean(room && ui.mode === 'online' && ui.isHost && !room.closed && !roundLocked());

  function renderLobbyDiceStyle() {
    el.lobbyDiceStyle.value = diceStyleValue(lobbyDice3d());
  }

  function renderTableDiceStyle() {
    const online = ui.mode === 'online';
    el.tableDiceStyleControl.hidden = !online || !ui.isHost;
    el.tableDiceStyle.disabled = !canEditTableDiceStyle();
    const shared = online && typeof room.dice3d === 'boolean';
    el.tableDiceStyle.value = shared ? diceStyleValue(room.dice3d) : '';
    el.tableDiceStyleStatus.hidden = !shared;
    const label = room.dice3d ? '3D dice' : 'Numbers';
    if (el.tableDiceStyleStatus.textContent !== label) el.tableDiceStyleStatus.textContent = label;
  }

  function startNewRound(wagerOverride = null, announce = true, isDouble = false, voided = false) {
    if (!room) return;
    clearTimeout(botTimer);
    pendingChoices = {};
    hideOutcome();
    // Changing the wager before anyone rolls is still the same round, so finished drafts and offers stay put.
    const fresh = room.round.active || room.round.finished;
    const keptDrafts = fresh ? [] : (room.round.draftedIds || []);
    if (ui.mode === 'online' && room.round.finished && !room.round.voided) {
      const { lastFinished, ...done } = room;
      room.lastFinished = JSON.parse(JSON.stringify(done));
    }
    if (fresh) $('roll-announcement').textContent = '';
    if (ui.mode === 'online' && fresh) fillNextOnlineSeats();
    ui.roundId = fresh ? newRoundId() : room.round.id;
    resetRoundFlags();
    const asked = Math.max(1, Math.floor(wagerOverride !== null ? wagerOverride : room.wager));
    room.wager = Math.min(asked, wagerLimit());
    if (room.wager < asked) appendLog('system', `Wager capped at ${formatGold(room.wager)} — the most everyone at the table can cover.`);
    const startMax = Math.max(2, room.stageStartMax || (room.wager * room.mult));
    room.players.forEach(ENGINE.resetPlayer);
    ui.localDrafts = {};
    room.round = {
      id: ui.roundId, isDouble, voided,
      active: false, finished: false, startMax, currentMax: startMax,
      potBonusMult: 1, rollCount: 0,
      begun: false, prevMax: 0, doom: 0, doomDeep: false, lastCast: null, heroismIds: [], draftedIds: keptDrafts,
      turnIndex: 0, rollSeq: room.round.rollSeq, lastRoll: null, loserId: null, winnerIds: []
    };
    if (voided) appendLog('system', 'Round voided. No wager was paid.');
    if (announce) appendLog('system', room.practice ? `New practice round (no wager), start 1–${formatNum(startMax)}.`
      : `New round — ${formatGold(room.wager)} wager (Pot ${formatGold(computePot())}), start 1–${formatNum(startMax)}.`);
    broadcastState(); renderTable();
    if (fresh) offerRoundDraft();
  }

  // --- Online drafts: the round waits until everyone has picked or skipped ---
  const DRAFT_WAIT_MS = 20000;
  let draftWaitTimer = null;
  const hasDrafted = (id) => (room.round.draftedIds || []).includes(id);
  function markDrafted(id) {
    if (!room.round.draftedIds) room.round.draftedIds = [];
    if (!hasDrafted(id)) room.round.draftedIds.push(id);
  }
  const draftsOpen = () => Boolean(room) && ui.mode === 'online' && room.ruleset === 'perks' && room.players.length >= 2 && !room.round.active && !room.round.finished;
  const stillDrafting = () => (draftsOpen() ? room.players.filter((p) => p.id !== ui.myPeerId && !hasDrafted(p.id)) : []);
  // After 20 seconds the host can start without someone who has wandered off.
  function waitingOnDrafts() {
    const waiting = stillDrafting();
    const key = waiting.length ? `${room.round.id}|${waiting.map((p) => p.id).join(',')}` : '';
    if (key !== ui.draftWait.key) {
      clearTimeout(draftWaitTimer);
      ui.draftWait = { key, over: false };
      if (key) draftWaitTimer = setTimeout(() => { ui.draftWait.over = true; if (room) { renderPerksTray(); renderControlsOnly(); } }, DRAFT_WAIT_MS);
    }
    return { waiting, blocked: waiting.length > 0 && !ui.draftWait.over };
  }
  // Open the draft for this player once per round, as soon as there's someone to play.
  function offerRoundDraft() {
    if (!draftsOpen() || ui.animating || hasDrafted(ui.myPeerId) || !getMySeat()) return;
    if (ui.draftPrompted === room.round.id) return;
    const id = ui.draftPrompted = room.round.id;
    // Let the last round's result be seen before covering it with the draft.
    const open = () => {
      if (room?.round.id !== id || !draftsOpen() || !getMySeat() || hasDrafted(ui.myPeerId)) return;
      if (!el.outcome.hidden) { setTimeout(open, 200); return; }
      if (!el.modalDraft.open) openPerkDraft();
    };
    setTimeout(open, 350);
  }
  // If the round got going without this player's pick, close the draft and say so.
  function closeLateDraft() {
    if (ui.mode !== 'online' || !room || !room.round.active || room.round.finished || !el.modalDraft.open) return;
    el.modalDraft.close();
    showPerkCallout('The round started before you picked. You can draft again next round.', 5200);
  }

  function draftPending() {
    return ui.mode === 'gauntlet' && ui.pendingDrafts > 0 && room && !room.round.active && !room.round.finished;
  }

  function perkAvailability(player, perkId) {
    if (draftPending() && PERKS[perkId].kind === 'active') return { usable: false, label: 'Draft first' };
    const a = ENGINE.availability(room, player, perkId);
    if (a.usable && ui.mode === 'online' && (perkId === 'bloodlust' || (perkId === 'mirror_image' && room.round.lastCast === 'bloodlust'))) {
      // The existing floor is for base casual stakes, not for doubling a live wager.
      const liability = 2 * room.wager * (room.players.length - 1);
      if (room.players.some((p) => !Number.isFinite(onlineBank(p)) || onlineBank(p) < liability)) {
        return { usable: false, label: 'Table can’t cover double' };
      }
    }
    return a.usable && (ui.animating || (ui.mode === 'online' && waitingOnDrafts().blocked)) ? { usable: false, label: a.label } : a;
  }

  function recordActivePerkCast(actorId, perkId) {
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
    if (actorId !== myId) return;
    const acct = activeAccount(); if (!acct) return;
    acct.perksCast = (acct.perksCast || 0) + 1;
    if (perkId === 'pick_pocket') acct.pickPocketCasts = (acct.pickPocketCasts || 0) + 1;
    if (perkId === 'polymorph' || perkId === 'cursed_idol') acct.tricksterCasts = (acct.tricksterCasts || 0) + 1;
    saveAccounts();
    evaluateMilestones(acct);
    progressBounties('cast', 1);
    if (perkId === 'ice_block') ui.roundFlags.usedIceBlock = true;
    if (perkId === 'counterspell') ui.roundFlags.usedCounterspell = true;
    if (perkId === 'lay_on_hands' || perkId === 'pw_shield') ui.roundFlags.usedEmergency = true;
    if (perkId === 'bloodlust') ui.roundFlags.usedBloodlust = true;
    if (perkId === 'far_sight') ui.roundFlags.usedFarSight = true;
    if (room && room.round.rollCount === 0) ui.roundFlags.usedOpener = true;
  }

  // Share whatever the engine just did, then animate it here.
  function commit(result) {
    if (!result) return;
    saveRun(); // before the animation, so refreshing can't undo a roll
    broadcastState();
    applyStateUpdate(room);
  }
  const rollForActor = (actorId) => {
    if (ui.mode === 'online' && waitingOnDrafts().blocked) return;
    commit(ENGINE.resolveRoll(room, actorId, { rng: secureRandomInt }));
  };

  function offerChoice(title, desc, options, onPick) {
    el.loadedTitle.textContent = title;
    el.loadedDesc.textContent = desc;
    el.loadedOptions.innerHTML = options.map((o, i) => `
      <button type="button" class="loaded-btn" data-i="${i}">
        <span class="muted-xs">${escapeHtml(o.top)}</span>
        <strong class="mono-num">${escapeHtml(o.big)}</strong>
        <span class="muted-xs">${escapeHtml(o.sub)}</span>
      </button>`).join('');
    el.loadedOptions.querySelectorAll('.loaded-btn').forEach((btn) => btn.addEventListener('click', () => {
      el.modalLoaded.close();
      onPick(options[Number(btn.dataset.i)]);
    }));
    if (!el.modalLoaded.open) el.modalLoaded.showModal();
  }

  function showChoiceDialog(perkId, max, dice, onSelect) {
    const prediction = ENGINE.forecast(room);
    const { lethalMax, saves } = prediction;
    const actor = room.players[room.round.turnIndex];
    const verdict = (v) => {
      if (v > lethalMax && !(prediction.marked && v === 3)) {
        if (actor.fx?.pyro) return v * 2 <= max ? 'Leave 2' : 'Roll again';
        return v <= 3 ? 'Pressure' : 'Survive';
      }
      if (v === 1 && saves.reroll) return 'Shield reroll';
      if (saves.guaranteed) return `Saved by ${saves.guaranteed}`;
      return saves.chance ? `Lethal · ${saves.chance} chance` : 'Lethal';
    };
    const warning = (actor.fx?.bomb ? 'Casting triggers Living Bomb. You owe an extra roll. ' : '') + (prediction.marked ? 'Eye Beam makes 1 and 3 lethal before saves. ' : prediction.doom ? `Doom makes 1–${lethalMax} lethal before saves. ` : '');
    if (perkId === 'deep_freeze') {
      offerChoice('Split Ice', warning + `Keep your roll or flip the die. The two faces add up to ${formatNum(max + 1)}.`,
        dice.map((v, i) => ({ top: i ? 'Flip' : 'Keep', big: formatNum(v), sub: verdict(v), idx: i, v })),
        (o) => onSelect(o.idx, o.v));
    } else if (perkId === 'loaded_bone') {
      offerChoice('Loaded Bone Die', warning + 'Pick the roll that counts. Lower surviving rolls put pressure on the next player.',
        dice.map((v, i) => ({ top: `Die ${i + 1} (1–${formatNum(max)})`, big: formatNum(v), sub: verdict(v), idx: i, v })),
        (o) => onSelect(o.idx, o.v));
    } else {
      const peek = dice[0];
      offerChoice('Far Sight', `${warning}You see a ${formatNum(peek)} coming (1–${formatNum(max)}). Keep it or roll again.`, [
        { top: 'Keep it', big: formatNum(peek), sub: verdict(peek), idx: 0, v: peek },
        { top: 'Roll again', big: '?', sub: `1–${formatNum(max)}`, idx: -1, v: 0 }
      ], (o) => onSelect(o.idx, o.v));
    }
  }

  function lockOnlineChoice() {
    if (ui.mode !== 'online' || room.round.active) return;
    // Revealing a choice is the first game action, even before a die is selected.
    room.round.active = true;
    broadcastState(); renderTable();
  }

  function useActivePerk(actorId, perkId) {
    if (!room || room.round.finished || room.players.length < 2) return;
    if (ui.mode === 'online' && waitingOnDrafts().blocked) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor || actor.id !== actorId || !ENGINE.perksOf(actor).includes(perkId) || !perkAvailability(actor, perkId).usable) return;

    if (ENGINE.CHOICE.includes(perkId)) {
      // In a saved run the dice stay put until one is chosen, so refreshing can't reroll them.
      const peekKey = `${room.round.id}|${room.round.rollSeq}|${perkId}`;
      const kept = ui.mode === 'gauntlet' && ui.runPeek && ui.runPeek.key === peekKey ? ui.runPeek : null;
      const { max, dice } = kept || ENGINE.choiceDice(room, perkId, secureRandomInt);
      ui.runPeek = { key: peekKey, max, dice }; saveRun();
      lockOnlineChoice();
      showChoiceDialog(perkId, max, dice, (idx, v) => {
        recordActivePerkCast(actor.id, perkId);
        const finalVal = (perkId === 'far_sight' && idx === -1) ? secureRandomInt(max) : v;
        commit(ENGINE.castWithChoice(room, actor.id, perkId, finalVal, secureRandomInt));
      });
      return;
    }

    recordActivePerkCast(actor.id, perkId);
    commit(ENGINE.castPerk(room, actor.id, perkId, { rng: secureRandomInt }));
  }

  function onRemoteMessage(msg) {
    if (msg.kind === 'state') {
      if (ui.isHost) return;
      const incoming = cleanRoom(msg.payload);
      if (!incoming || incoming.code !== ui.roomCode || msg.from !== (room ? room.hostId : incoming.hostId)) return;
      peerSeen.set(msg.from, performance.now());
      if (room && incoming.revision && incoming.revision <= room.revision) return;
      const prev = room; room = incoming;
      // Arriving mid-game: show the table as it stands instead of replaying a roll.
      if (!prev) {
        ui.roundId = room.round.id; resetRoundFlags(); ui.lastRollSeq = room.round.rollSeq;
        settleMissedRound(room.lastFinished);
        settleMissedRound(room);
      }
      if (prev && prev.round.id !== room.round.id) {
        clearRoundPrompts();
        if (room.round.voided) appendLog('system', 'Round voided. No wager was paid.');
      }
      if (room.closed) {
        if (prev && room.round.finished) applyStateUpdate(room);
        closeOnlineTable('The host closed this table. Any unfinished wager was voided.');
        return;
      }
      closeLateDraft();
      if (!getMySeat() && !room.waiting.some((p) => p.id === ui.myPeerId)) {
        const now = performance.now();
        if (!prev || now - (ui.lastRejoinAt || 0) > 5000) { ui.lastRejoinAt = now; sendPacket('join', myPlayerDescriptor()); }
      }
      if (!prev || prev.dice3d !== room.dice3d) syncDicePresentation();
      applyStateUpdate(room);
      offerRoundDraft();
      return;
    }
    if (room && (msg.from === room.hostId || (ui.isHost && [...room.players, ...room.waiting].some((p) => p.id === msg.from)))) {
      peerSeen.set(msg.from, performance.now());
    }
    if (msg.kind === 'presence') return;
    if (msg.kind === 'leave' && !ui.isHost && room && msg.from === room.hostId) {
      closeOnlineTable('The host closed this table. Any unfinished wager was voided.');
      return;
    }
    if (ROUND_PACKETS.has(msg.kind) && (!room ||
      (msg.payload?.roundId !== undefined && msg.payload.roundId !== room.round.id) ||
      (TURN_PACKETS.has(msg.kind) && msg.payload?.rollSeq !== undefined && msg.payload.rollSeq !== room.round.rollSeq))) return;
    if (msg.kind === 'perk_choice') {
      if (ui.isHost || !room || msg.from !== room.hostId) return;
      const { to, perkId, max, dice } = msg.payload || {};
      if (to !== ui.myPeerId || !ENGINE.CHOICE.includes(perkId)) return;
      if (!Array.isArray(dice) || !dice.length || !Number.isFinite(max)) return;
      const cleanMax = cleanInt(max, 2, MAX_WAGER * 10, 100);
      const cleanDice = dice.slice(0, 3).map((d) => cleanInt(d, 1, cleanMax, 1));
      showChoiceDialog(perkId, cleanMax, cleanDice, (pickIndex) => {
        recordActivePerkCast(ui.myPeerId, perkId);
        sendPacket('perk_use', { id: ui.myPeerId, perkId, pickIndex });
      });
      return;
    }
    if (msg.kind === 'chat') {
      const raw = msg.payload || {};
      const p = { name: cleanText(raw.name, 18), cls: raw.cls, text: cleanText(raw.text, 240), emote: raw.emote === true };
      if (p.text) document.dispatchEvent(new CustomEvent('deathroll:said', { detail: `${p.name}${p.emote ? '' : ':'} ${p.text}` }));
      if (p.text) appendLog(p.emote ? 'emote' : 'say', p.emote ? `${styledName(p)} ${escapeHtml(p.text)}` : `${styledName(p)}: ${escapeHtml(p.text)}`);
      return;
    }
    if (!ui.isHost || !room) return;

    if (msg.kind === 'join' || msg.kind === 'profile_sync') {
      const p = cleanPlayer(msg.payload); if (!p || p.id !== msg.from) return;
      const existing = room.players.find((x) => x.id === p.id) || room.waiting.find((x) => x.id === p.id);
      if (existing) {
        existing.name = p.name; existing.cls = p.cls; existing.title = p.title;
        existing.emblem = p.emblem; existing.card = p.card; existing.frame = p.frame;
        existing.level = p.level; existing.paragon = p.paragon;
        existing.playtester = p.playtester; existing.creator = p.creator; existing.bank = p.bank;
        existing.presence = p.presence;
        if (!existing.rivalId || (!room.round.active && !room.round.finished)) existing.rivalId = p.rivalId;
        if (msg.kind === 'join') room.departedIds = room.departedIds.filter((id) => id !== p.id);
        if (p.perks.length && !room.round.active && !room.round.finished) existing.perks = p.perks.slice(0, slotsFor(room));
        peerSeen.set(p.id, performance.now());
      } else if (msg.kind === 'join') {
        // The engine's players array is the round's roster until it ends. Its order
        // controls turns, targets and payouts, so never add a live or settled seat.
        const joiner = { ...p, net: 0, perks: [], spentPerks: [], forged: [], extra: [], fx: {} };
        if (!room.round.active && !room.round.finished && room.players.length < MAX_PLAYERS) {
          peerSeen.set(p.id, performance.now());
          room.players.push(joiner);
          appendLog('system', `${styledName(p)} joined (${room.players.length}/${MAX_PLAYERS}).`);
          if (room.wager > wagerLimit()) { startNewRound(null, false); offerRoundDraft(); return; }
        } else if (room.waiting.length < MAX_PLAYERS) {
          peerSeen.set(p.id, performance.now());
          room.waiting.push(joiner);
          appendLog('system', `${styledName(p)} is waiting for a seat next round.`);
        }
      }
      broadcastState(); renderTable(); offerRoundDraft();
      return;
    }
    if (msg.kind === 'bank') {
      const p = room.players.find((x) => x.id === msg.from) || room.waiting.find((x) => x.id === msg.from);
      const bank = cleanInt(msg.payload && msg.payload.gold, 0, 1e12, null);
      if (p && bank !== null && p.bank !== bank) { p.bank = bank; broadcastState(); renderControlsOnly(); }
      return;
    }
    if (msg.kind === 'perk_pick') {
      const p = room.players.find((x) => x.id === msg.from);
      const { perkId, replaceIndex } = msg.payload || {};
      if (room.round.active && !room.round.finished) return;
      const maxSlots = slotsFor(room);
      if (!room.round.draftedIds) room.round.draftedIds = [];
      if (!p || room.round.draftedIds.includes(p.id)) return;
      if (has(PERKS, perkId) && !p.perks.includes(perkId)) {
        if (Number.isInteger(replaceIndex) && replaceIndex >= 0 && replaceIndex < p.perks.length) {
          const oldId = p.perks[replaceIndex];
          p.perks[replaceIndex] = perkId;
          p.spentPerks = (p.spentPerks || []).filter((id) => id !== oldId);
          appendLog('perk', `${styledName(p)} swapped ${PERKS[oldId].name} for ${PERKS[perkId].name}.`);
        } else {
          if (p.perks.length >= maxSlots) p.perks.shift();
          p.perks.push(perkId);
          appendLog('perk', `${styledName(p)} drafted ${PERKS[perkId].name}.`);
        }
        markDrafted(p.id);
        broadcastState(); renderTable();
      }
      return;
    }
    if (msg.kind === 'draft_skip') {
      if (draftsOpen() && room.players.some((x) => x.id === msg.from) && !hasDrafted(msg.from)) { markDrafted(msg.from); broadcastState(); renderTable(); }
      return;
    }
    if (msg.kind === 'perk_choice_req') {
      const { perkId } = msg.payload || {};
      const actor = room.players[room.round.turnIndex];
      if (!actor || actor.id !== msg.from || waitingOnDrafts().blocked) return;
      if (!ENGINE.CHOICE.includes(perkId)) return;
      if (!ENGINE.perksOf(actor).includes(perkId) || !perkAvailability(actor, perkId).usable) return;
      const cur = pendingChoices[msg.from];
      const reuse = cur && cur.roundId === room.round.id && cur.rollSeq === room.round.rollSeq && cur.perkId === perkId;
      const offer = reuse ? cur : { roundId: room.round.id, rollSeq: room.round.rollSeq, perkId, ...ENGINE.choiceDice(room, perkId, secureRandomInt) };
      pendingChoices[msg.from] = offer;
      lockOnlineChoice();
      sendPacket('perk_choice', { to: msg.from, perkId, max: offer.max, dice: offer.dice });
      return;
    }
    if (msg.kind === 'perk_use') {
      const { perkId, pickIndex } = msg.payload || {};
      const actor = room.players[room.round.turnIndex];
      if (!actor || actor.id !== msg.from) return;
      if (!has(PERKS, perkId) || !ENGINE.perksOf(actor).includes(perkId)) return;
      if (ENGINE.CHOICE.includes(perkId)) {
        const saved = pendingChoices[msg.from];
        if (!saved || saved.roundId !== room.round.id || saved.rollSeq !== room.round.rollSeq || saved.perkId !== perkId) return;
        let value = null;
        if (perkId === 'far_sight' && pickIndex === -1) value = secureRandomInt(saved.max);
        else if (Number.isInteger(pickIndex) && pickIndex >= 0 && pickIndex < saved.dice.length) value = saved.dice[pickIndex];
        if (value === null) return;
        delete pendingChoices[msg.from];
        commit(ENGINE.castWithChoice(room, actor.id, perkId, value, secureRandomInt));
      } else useActivePerk(msg.from, perkId);
      return;
    }
    if (msg.kind === 'roll_req') { rollForActor(msg.from); return; }
    if (msg.kind === 'leave' && msg.from !== ui.myPeerId) removeOnlinePlayers([msg.from]);
  }

  function applyClientRollSideEffects(lr) {
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
    const acct = activeAccount();
    let changed = false;
    if (acct && Array.isArray(lr.goldPayouts)) {
      let gained = 0;
      lr.goldPayouts.forEach((g) => { if (g.playerId === myId) gained += g.amount; });
      if (gained > 0) {
        acct.gold += gained;
        acct.goldEarned = (acct.goldEarned || 0) + gained;
        changed = true;
      }
    }
    if (Array.isArray(lr.achTriggers)) {
      lr.achTriggers.forEach((t) => { if (t.playerId === myId) unlockAchievement(t.id); });
    }
    if (lr.playerId === myId) {
      if (lr.max <= 5) {
        ui.roundFlags.lowStart = true;
        if (!lr.dead && !lr.nonRoll) {
          ui.roundFlags.lowRolls = (ui.roundFlags.lowRolls || 0) + 1;
          progressBounties('low_survive', 1);
        }
      }
      if (lr.savedByPerk) {
        ui.roundFlags.usedSavePerk = true;
        if (acct) { acct.savesTriggered = (acct.savesTriggered || 0) + 1; changed = true; }
      }
    }
    if (changed && acct) { saveAccounts(); evaluateMilestones(acct); renderTopbarAccount(); }
    ui.settledSeq = lr.seq; saveRun();
  }

  // A guest who reloaded, rejoined, or was away when the host started a
  // rematch never watched the last roll land. Pay that round out now.
  function settleMissedRound(done) {
    if (!done || ui.mode !== 'online' || ui.isHost || !done.round.finished || done.round.voided) return;
    const acct = activeAccount();
    if (!acct || !done.players.some((p) => p.id === ui.myPeerId)) return;
    const seen = [...(acct.settledRounds || []), ...(acct.onlineResults || [])];
    if (acct.lastRoundId === done.round.id || seen.includes(done.round.id)) return;
    recordMatchOutcome(done, ui.myPeerId);
    appendLog('system', 'The last round’s result was added to your record.');
    afterRoundSaved();
  }

  function applyStateUpdate(snapshot) {
    if (snapshot.round.id && snapshot.round.id !== ui.roundId) {
      flushRoll(); // settle the previous round before its flags are cleared
      settleMissedRound(snapshot.lastFinished);
      ui.roundId = snapshot.round.id;
      resetRoundFlags();
    }
    const lr = snapshot.round.lastRoll;
    if (lr && lr.seq > ui.lastRollSeq) {
      ui.lastRollSeq = lr.seq;
      if (lr.nonRoll) {
        playPerkCue();
        applyClientRollSideEffects(lr);
        appendLog('perk', escapeHtml(lr.perkEvent));
        showPerkCallout(lr.perkEvent);
        if (snapshot.round.finished) endRound(snapshot); // a perk ended the round
        renderTable(); scheduleBotIfNeeded();
      } else {
        animateRoll(lr, snapshot);
      }
    } else {
      renderTable(); scheduleBotIfNeeded();
    }
  }

  // --- 3D dice (dice.js) ---
  // The engine decides every roll first. The dice only act it out, and the plain number roll stays as the fallback.
  const dice = { on: false, r: null, down: null, gesture: null, peeking: false, max: 2, landedAt: 0, swap: null, tapAt: 0, loading: false, unavailable: false };

  const osMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MOTION_KEY = IS_PREVIEW ? 'wow_deathroll_preview_motion_v1' : 'wow_deathroll_motion_v1';
  const MOTION_NOTICE_KEY = IS_PREVIEW ? 'wow_deathroll_preview_motion_notice_v1' : 'wow_deathroll_motion_notice_v1';
  const DICE_STYLE_KEY = IS_PREVIEW ? 'wow_deathroll_preview_dice_style_v1' : 'wow_deathroll_dice_style_v1';
  const legacyDiceStyle = prefs.dice === false ? 'classic' : 'animated';
  const validDiceStyle = (style) => style === 'animated' || style === 'classic' ? style : legacyDiceStyle;
  const validMotionMode = (mode) => mode === 'device' || mode === 'off' ? mode : 'on';
  let motionMode = 'on', motionNoticeSeen = false, diceStyle = legacyDiceStyle;
  try {
    motionMode = validMotionMode(localStorage.getItem(MOTION_KEY));
    diceStyle = validDiceStyle(localStorage.getItem(DICE_STYLE_KEY));
    motionNoticeSeen = localStorage.getItem(MOTION_NOTICE_KEY) === '1';
  } catch {}
  const motionPaused = () => motionMode === 'off' || (motionMode === 'device' && osMotion.matches);
  function personalDice3d() { return diceStyle === 'animated'; }
  const wants3DDice = () => !motionPaused() && (typeof preferredDice3d === 'function' ? preferredDice3d() : personalDice3d());

  function motionDescription() {
    if (motionMode === 'on') return 'Card and roll effects are on, even if your device reduces motion.';
    if (motionMode === 'off') return 'Cards stay still and rolls show the result immediately.';
    return osMotion.matches ? 'Your device has Reduce Motion on, so card and roll effects are paused.'
      : 'Following your device’s Reduce Motion setting. Card and roll effects are on.';
  }
  function diceStyleDescription() {
    const online = ui.mode === 'online' && !el.viewTable.hidden && typeof room?.dice3d === 'boolean';
    const style = online ? `This table uses ${room.dice3d ? 'Animated 3D' : 'Classic numbers'}.`
      : 'Used in solo and pass-and-play, and as your default when you host. The host chooses the shared style online.';
    if (motionPaused()) return style + ' Your Motion setting shows the result immediately on this device.';
    return wants3DDice() && dice.unavailable ? style + ' 3D is unavailable on this device, so rolls use numbers.' : style;
  }
  function updateDiceStyleControls() {
    const select = $('preview-dice-style');
    if (select) {
      select.value = diceStyle;
      $('dice-style-detail').textContent = diceStyleDescription();
    }
  }
  function syncDicePresentation() {
    if (!wants3DDice()) {
      if (dice.on || (motionPaused() && pendingRoll)) setDice(false);
    } else if (!el.viewTable.hidden) loadDice();
    updateDiceStyleControls();
  }

  function maybeShowMotionNotice() {
    const notice = $('motion-notice');
    if (el.viewLobby.hidden || ui.inviteCode || motionMode !== 'device' || !osMotion.matches) {
      notice.hidden = true;
      return;
    }
    if (motionNoticeSeen) return;
    notice.hidden = false;
    motionNoticeSeen = true;
    try { localStorage.setItem(MOTION_NOTICE_KEY, '1'); } catch {}
  }

  function applyMotionPreference() {
    const paused = motionPaused();
    document.documentElement.dataset.previewMotion = paused ? 'off' : 'on';
    document.body.classList.toggle('motion-off', paused);
    syncDicePresentation();
    const select = $('preview-motion');
    if (select) {
      select.value = motionMode;
      $('preview-motion-detail').textContent = motionDescription();
    }
    maybeShowMotionNotice();
  }

  function loadDice() {
    if (dice.loading || dice.on || dice.unavailable || !wants3DDice()) return;
    if (dice.r) { setDice(true); return; }
    dice.loading = true;
    const s = document.createElement('script');
    s.src = `dice.js?v=${DICE_VERSION}`;
    s.onload = async () => {
      try { await Promise.race([document.fonts.load('900 40px Cinzel'), new Promise((ok) => setTimeout(ok, 1500))]); } catch {}
      if (dice.r || !wants3DDice()) { dice.loading = false; return; }
      try {
        dice.r = window.DR_DICE.createRoller(el.diceCanvas, {
          onKnock: (power) => playKnock(power, power > 1.2), onRattle: () => playKnock(0.2, false),
          onPeek: () => { if (dice.peeking) renderControlsOnly(); }, onSlow: () => { if (!navigator.webdriver) setDice(false); }
        });
      } catch { // no WebGL here: keep the number roll
        dice.loading = false;
        dice.unavailable = true;
        updateDiceStyleControls();
        return;
      }
      dice.r.setLook(...DR_TABLE.equipped(activeAccount()));
      dice.loading = false; setDice(true);
    };
    s.onerror = () => { dice.loading = false; };
    document.head.appendChild(s);
  }
  function setDice(on) {
    flushRoll();
    dice.on = on && Boolean(dice.r) && wants3DDice(); dice.down = dice.gesture = null; dice.peeking = false;
    el.stage.classList.toggle('has-dice', dice.on); el.stage.classList.remove('show-number');
    if (room) renderTable();
  }
  function playKnock(power, hollow) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime, buf = ctx.createBuffer(1, 2400, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (hollow ? 520 : 260));
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = buf; f.type = 'bandpass'; f.frequency.value = hollow ? 240 : 900 + Math.random() * 700; g.gain.value = Math.min(1, power) * (hollow ? 0.9 : 0.4);
    n.connect(f).connect(g).connect(effectsBus); n.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(hollow ? 110 : 190, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    og.gain.setValueAtTime(0.14 * Math.min(1, power), t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(og).connect(effectsBus); o.start(t); o.stop(t + 0.12);
  }

  // Put the die for the next roll on the table, once the last result has had a moment.
  function layDie() {
    if (!dice.on || ui.animating || dice.down) return;
    const st = dice.r.state;
    if (st.n !== dice.max || st.mode !== 'ready') dice.r.setCeiling(dice.max);
    el.stage.classList.remove('show-number');
  }
  function syncDice(max) {
    if (!dice.on || !room) return;
    clearTimeout(dice.swap);
    if (room.round.finished) return;
    dice.max = Math.max(2, max);
    const wait = dice.r.state.mode === 'shown' ? dice.landedAt + (dice.max > 10 ? 480 : 850) - performance.now() : 0;
    if (wait > 0) dice.swap = setTimeout(layDie, wait); else layDie();
  }

  // Short tips for the two hidden moves. Each one goes away once the move is used and stays away for this session.
  const TIP_KEY = 'wow_dr_dice_tips_v1';
  let tipsUsed = {};
  try { tipsUsed = JSON.parse(sessionStorage.getItem(TIP_KEY) || '{}') || {}; } catch {}
  function useTip(k) {
    if (tipsUsed[k]) return;
    tipsUsed[k] = true;
    try { sessionStorage.setItem(TIP_KEY, JSON.stringify(tipsUsed)); } catch {}
    updateDiceTip();
  }
  function updateDiceTip() {
    const t = el.diceTip; if (!t) return;
    let text = '';
    if (dice.on && room && !dice.down) {
      if (dice.peeking && dice.r.state.mode === 'peek') { if (!tipsUsed.peek) text = 'Drag the mug up to peek'; }
      else if (!tipsUsed.shake && canThrow()) text = 'Hold to shake, flick to throw';
    }
    if (text) t.textContent = text;
    t.hidden = !text;
  }

  const canThrow = () => dice.on && room && !room.round.finished && !ui.animating && !draftPending() && !el.btnRoll.hidden && !el.btnRoll.disabled;
  function dicePress(e) {
    if (!dice.on || e.button > 0) return;
    if (dice.peeking && dice.r.state.mode === 'peek') { dice.down = { peek: true, y: e.clientY, base: dice.r.state.liftTo, moved: 0 }; return; }
    if (!canThrow()) return;
    getAudio(); clearTimeout(dice.swap); layDie();
    dice.down = { x: e.clientX, y: e.clientY, at: performance.now(), trail: [] };
    dice.r.hold();
    updateDiceTip();
  }
  function diceMove(e) {
    const d = dice.down; if (!d) return;
    if (d.peek) { d.moved = Math.max(d.moved, Math.abs(d.y - e.clientY)); dice.r.peek(d.base + (d.y - e.clientY) / 190); if (d.moved >= 8) useTip('peek'); return; }
    d.trail.push([performance.now(), e.clientX, e.clientY]); if (d.trail.length > 6) d.trail.shift();
  }
  function diceRelease() {
    const d = dice.down; if (!d) return;
    dice.down = null; dice.tapAt = performance.now();
    if (d.peek) { if (d.moved < 8) dice.r.whip(); else if (dice.r.state.liftTo < 0.2) dice.r.peek(0); return; }
    const a = d.trail[0], b = d.trail[d.trail.length - 1];
    const far = b ? Math.hypot(b[1] - d.x, b[2] - d.y) : 0, dt = a ? Math.max(16, b[0] - a[0]) : 1;
    dice.gesture = { quick: performance.now() - d.at < 220 && far < 14, vx: a ? (b[1] - a[1]) / dt : 0, vy: a ? (b[2] - a[2]) / dt : -1 };
    if (!dice.gesture.quick) useTip('shake'); else updateDiceTip();
    triggerRoll();
    // A guest's roll comes back from the host. If it never does, put the die down again.
    if (!ui.animating) setTimeout(() => { if (!ui.animating && !dice.down && dice.r.state.mode === 'shake') { dice.gesture = null; layDie(); } }, 5000);
  }

  function playDice(lr, finish) {
    const R = dice.r, g = dice.gesture, live = () => pendingRoll === finish;
    const max = Math.max(2, lr.max), mug = max <= 3, mine = Boolean(g) || ui.mode === 'local' || lr.playerId === mySeatId();
    const value = Math.max(1, lr.value), lethal = Boolean(lr.dead) || value === 1;
    dice.gesture = null; dice.down = null; clearTimeout(dice.swap);
    el.stage.classList.remove('show-number');
    if (R.state.n !== max || !['ready', 'shake'].includes(R.state.mode)) R.setCeiling(max);
    const land = () => { if (!live()) return; dice.peeking = false; dice.landedAt = performance.now(); finish(); };
    const quick = mine ? !g || g.quick : max > 10;
    const go = (vx, vy) => { if (live()) R.release(value, vx, vy, quick, lethal).then(land); };
    if (mine) {
      dice.peeking = mug && !quick;
      go(g ? g.vx : 0, g ? g.vy : -1);
      // Online, nobody should wait forever on a mug.
      if (dice.peeking && ui.mode === 'online') rollFallback = setTimeout(() => { R.whip(); rollFallback = setTimeout(finish, 1500); }, 7000);
      else if (!dice.peeking) rollFallback = setTimeout(finish, 4000);
      return;
    }
    // Everyone else: a straight throw up high, a short shake down low, and a peek under the mug.
    rollFallback = setTimeout(finish, 5000);
    if (quick) { go(0, -1); return; }
    R.hold();
    setTimeout(() => {
      go(Math.random() - 0.5, -0.8);
      if (mug) { setTimeout(() => { if (live()) R.peek(0.34); }, 260); setTimeout(() => { if (live()) R.whip(); }, 760); }
    }, 320);
  }

  let pendingRoll = null, rollFallback = null;
  osMotion.addEventListener('change', applyMotionPreference);
  window.addEventListener('storage', (e) => {
    if (e.key === MOTION_KEY) {
      motionMode = validMotionMode(e.newValue);
      applyMotionPreference();
    } else if (e.key === DICE_STYLE_KEY) {
      diceStyle = validDiceStyle(e.newValue);
      syncDicePresentation();
      if (typeof renderLobbyDiceStyle === 'function') renderLobbyDiceStyle();
    } else if (e.key === MOTION_NOTICE_KEY && e.newValue === '1') {
      motionNoticeSeen = true;
    }
  });
  // Finish any roll still animating right now, so its result is never dropped.
  function flushRoll() { if (pendingRoll) pendingRoll(); }
  // iPhone freezes hidden tabs, and a closed tab never finishes its animation.
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushRoll(); });
  window.addEventListener('pagehide', flushRoll);

  function rollDurationMs(max) {
    if (max <= 2) return 1850;
    if (max <= 5) return 1480;
    if (max <= 10) return 1180;
    if (max <= 20) return 900;
    if (max <= 50) return 660;
    if (max <= 250) return 460;
    return 300;
  }

  function animateRoll(lr, liveRoom) {
    flushRoll();
    const snapshot = JSON.parse(JSON.stringify(liveRoom)); // the host mutates its room in place
    const calm = motionPaused();
    ui.animating = true; ui.rollingMax = lr.max; pendingRoll = finish;
    if (!calm) renderControlsOnly();
    const duration = rollDurationMs(lr.max);
    const lowTension = lr.max <= 10;
    const start = performance.now(); let lastTick = 0; let lastShown = null;
    el.rollNumber.classList.remove('is-dead', 'is-clutch', 'is-impact');
    if (!calm) el.rollNumber.classList.add('is-rolling');

    function finish() {
      if (pendingRoll !== finish) return;
      pendingRoll = null; cancelAnimationFrame(rollFrame); clearTimeout(rollFallback);
      ui.animating = false;
      dice.peeking = false; el.stage.classList.add('show-number');
      el.rollNumber.classList.remove('is-rolling');
      if (!motionPaused()) {
        el.rollNumber.classList.add('is-impact');
        setTimeout(() => el.rollNumber.classList.remove('is-impact'), 140);
      }

      if (snapshot.practice) ui.settledSeq = lr.seq;
      else applyClientRollSideEffects(lr);
      if (lr.perkEvent) {
        playPerkCue();
        appendLog('perk', escapeHtml(lr.perkEvent));
        showPerkCallout(lr.perkEvent, 5200);
      }
      const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
      const isMe = lr.playerId === myId;
      const isDeath = snapshot.round.finished;
      const isClutch = !isDeath && lr.value === 2 && lr.max >= 5;
      const acct = snapshot.practice ? null : activeAccount();

      if (isDeath) {
        appendLog('death', `${styledName(lr)} rolls ${formatNum(lr.value)} (1-${formatNum(lr.max)})<span class="log-badge log-badge-dead">DEATH</span>`);
        if (isMe && lr.value === 1 && lr.max >= 20 && acct) {
          acct.highCurses = (acct.highCurses || 0) + 1;
          saveAccounts();
          evaluateMilestones(acct);
        }
        endRound(snapshot);
      } else {
        playLock(isClutch);
        const badge = isClutch ? `<span class="log-badge log-badge-clutch">CLUTCH</span>` : '';
        appendLog('roll', `${styledName(lr)} rolls <strong>${formatNum(lr.value)}</strong> (1-${formatNum(lr.max)})${badge}`);
        if (isMe && isClutch && acct) {
          acct.clutchRolls = (acct.clutchRolls || 0) + 1;
          saveAccounts();
          evaluateMilestones(acct);
          progressBounties('clutch', 1);
        }
      }
      renderTable();
      // Announce the committed result once, not the suspense digits or a newer room's turn.
      if (!el.viewTable.hidden && room && room.round.id === snapshot.round.id && room.round.lastRoll?.seq === lr.seq) {
        $('roll-announcement').textContent = `${lr.name} rolled ${formatNum(lr.value)}. ${el.turnBanner.textContent}.`;
      }
      scheduleBotIfNeeded();
    }

    if (calm) { finish(); return; }
    if (dice.on) { playDice(lr, finish); renderControlsOnly(); return; }

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const baseGap = lr.max <= 2 ? 75 : lr.max <= 5 ? 56 : lr.max <= 10 ? 44 : 28;
      const slowSpan = lr.max <= 2 ? 320 : lr.max <= 5 ? 240 : lr.max <= 10 ? 175 : 70;
      if (now - lastTick >= baseGap + Math.pow(t, 2.2) * slowSpan) {
        lastTick = now;
        let shown = secureRandomInt(lr.max);
        if (lr.max >= 2 && shown === lastShown) shown = (shown % lr.max) + 1;
        lastShown = shown;
        el.rollNumber.textContent = formatNum(shown);
        const pitch = lowTension ? (220 + (1 - t) * 200) : (360 + (1 - t) * 240);
        playTick(pitch);
      }
      if (t < 1) rollFrame = requestAnimationFrame(step);
      else finish();
    }
    rollFrame = requestAnimationFrame(step);
    rollFallback = setTimeout(finish, duration + 700); // animation frames pause in background tabs
  }

  // --- Save safety ---
  // Safari can clear a site's storage after about a week away. Ask it to keep
  // ours, and once a character has some progress, suggest cloud save once.
  const SAVE_NUDGE_KEY = IS_PREVIEW ? 'wow_deathroll_preview_save_nudge_v1' : 'wow_deathroll_save_nudge_v1';
  function keepStorage() { try { navigator.storage?.persist?.().catch(() => {}); } catch {} }
  function afterRoundSaved() {
    keepStorage();
    const acct = activeAccount(), key = ui.activeAcctKey;
    let on = false; try { on = Boolean(cloud?.isOn?.(key)); } catch {}
    if (!acct || !key || (acct.roundsPlayed || 0) < 3 || on) return;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(SAVE_NUDGE_KEY) || '{}') || {}; } catch {}
    if (seen[key]) return;
    seen[key] = Date.now();
    try { localStorage.setItem(SAVE_NUDGE_KEY, JSON.stringify(seen)); } catch {}
    showToast('Keep your character safe', 'Turn on cloud save', 'Safari can clear saves after a week away. Profile › Account has cloud save and a backup file.');
  }

  // --- Round results ---
  const mySeatId = () => (ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId);
  function endRound(snapshot) {
    recordMatchOutcome(snapshot, mySeatId());
    afterRoundSaved();
    // Let the die that did it be seen first.
    const last = snapshot.round.lastRoll;
    if (!dice.on || !last || last.nonRoll) { showOutcome(snapshot); return; }
    setTimeout(() => { if (room && room.round.id === snapshot.round.id && room.round.finished && !el.viewTable.hidden) showOutcome(snapshot); }, 750);
  }

  // Everything the result screen and the table need to say about a finished round.
  function outcomeOf(snapshot) {
    const r = snapshot.round;
    const loser = snapshot.players.find((p) => p.id === r.loserId) || { id: r.loserId, name: 'Player', perks: [] };
    const pay = ENGINE.payouts(snapshot, loser);
    const me = ui.mode === 'local' ? null : snapshot.players.find((p) => p.id === mySeatId());
    const winners = snapshot.players.filter((p) => r.winnerIds.includes(p.id));
    const how = r.lastRoll && !r.lastRoll.nonRoll && r.lastRoll.value === 1 && r.lastRoll.playerId === r.loserId ? 'rolled a 1' : 'is dead';
    if (!me) return { kind: 'neutral', noGold: Boolean(snapshot.practice), title: `${winners.map((p) => p.name).join(' & ')} win${winners.length > 1 ? '' : 's'}`, detail: `${loser.name} ${how}`, amount: pay.wins[0] ? pay.wins[0].amount : 0 };
    const won = r.winnerIds.includes(me.id);
    let amount = won ? (pay.wins.find((w) => w.id === me.id) || { amount: 0 }).amount : -pay.loss;
    if (ui.mode !== 'gauntlet') return { kind: won ? 'win' : 'lose', title: won ? 'Victory' : 'Defeat', detail: won ? `${loser.name} ${how}` : `You ${how === 'is dead' ? 'died' : how}`, amount };
    const run = ui.gauntletRun;
    const last = ui.gauntletStage === runStages() - 1;
    const retry = !won && run.lives > 0;
    const tierName = run.isDaily ? `Daily (${run.mod.name})` : TIERS[run.tier].name;
    const chestGold = won && last ? (run.lastChestAwarded || 0) : 0;
    amount += chestGold;
    const noGold = Boolean(snapshot.noWager && amount === 0);
    const clearNote = chestGold > 0 ? `${tierName} cleared! +${formatGold(chestGold)} Clear Chest` : `${tierName} complete. ${loser.name} ${how}`;
    return won
      ? { kind: 'win', big: last, noGold, title: last ? (run.isDaily ? 'Daily Cleared!' : 'Gauntlet Cleared') : 'Victory', detail: last ? clearNote : `${loser.name} ${how}`, amount }
      : { kind: 'lose', noGold, title: retry ? 'Defeat' : 'Run Over', detail: retry ? 'The Spirit Healer can bring you back' : `You fell to boss ${ui.gauntletStage + 1} of ${runStages()}`, amount };
  }

  let outcomeTimer = null, outcomeFrame = null;
  function hideOutcome() {
    clearTimeout(outcomeTimer); cancelAnimationFrame(outcomeFrame);
    el.outcome.hidden = true; el.outcome.className = 'outcome';
    document.body.classList.remove('is-shaking', 'has-outcome');
  }
  function showOutcome(snapshot) {
    hideOutcome();
    const o = outcomeOf(snapshot);
    const win = o.kind !== 'lose';
    if (win) playVictory(o.big); else playDeathToll();
    if (prefs.haptics && navigator.vibrate) { try { navigator.vibrate(win ? [40, 40, 90] : [180, 60, 260]); } catch {} }
    const calm = motionPaused();
    const hold = calm ? 1500 : o.big ? 3600 : 2300;
    const { amount } = o;
    el.outcome.innerHTML = `
      ${win ? '<canvas class="outcome-fx"></canvas><div class="outcome-rays"></div>' : ''}
      <div class="outcome-card">
        <span class="outcome-icon">${icon(win ? 'trophy' : 'skull')}</span>
        <strong class="outcome-title">${escapeHtml(o.title)}</strong>
        <span class="outcome-detail">${escapeHtml(o.detail)}</span>
        <span class="outcome-gold mono-num">${o.noGold ? (snapshot.practice ? 'No wager' : 'Challenge Run') : `${amount < 0 ? '-' : '+'}${formatGold(Math.abs(amount))}`}</span>
      </div>`;
    el.outcome.className = `outcome is-${o.kind} ${o.big ? 'is-big' : ''} ${calm ? 'is-calm' : ''}`;
    el.outcome.hidden = false;
    document.body.classList.add('has-outcome');
    if (!calm) {
      if (!o.noGold) countUp(el.outcome.querySelector('.outcome-gold'), amount);
      if (win) burst(el.outcome.querySelector('.outcome-fx'), o.big ? 150 : 80, hold);
      if (!win) { void document.body.offsetWidth; document.body.classList.add('is-shaking'); }
    }
    outcomeTimer = setTimeout(() => {
      el.outcome.classList.add('is-leaving');
      outcomeTimer = setTimeout(hideOutcome, 320);
    }, hold);
  }
  function countUp(node, amount) {
    const start = performance.now(), sign = amount < 0 ? '-' : '+';
    (function tick(now) {
      if (!node.isConnected) return;
      const t = motionPaused() ? 1 : Math.max(0, Math.min(1, (now - start - 350) / 700));
      node.textContent = `${sign}${formatGold(Math.round(Math.abs(amount) * (1 - Math.pow(1 - t, 3))))}`;
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }
  // Gold coins for the winners.
  function burst(canvas, count, life) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const bits = Array.from({ length: count }, () => ({ x: w / 2 + rnd(-40, 40), y: h * 0.44, vx: rnd(-330, 330), vy: rnd(-760, -260), s: rnd(5, 10), a: rnd(0, 6), va: rnd(5, 13), d: rnd(0, 0.18) }));
    const start = performance.now(); let prev = start;
    (function draw(now) {
      if (!canvas.isConnected) return;
      const t = (now - start) / 1000, dt = Math.min(0.04, Math.max(0, (now - prev) / 1000)); prev = now;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (life / 1000 - t) * 2.2));
      bits.forEach((b) => {
        if (t < b.d) return;
        b.vy += 1150 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
        const flat = Math.abs(Math.cos(b.a));
        g.fillStyle = flat > 0.5 ? '#ffd86b' : '#c98a1e'; g.beginPath(); g.ellipse(b.x, b.y, Math.max(1, b.s * flat), b.s, 0, 0, 7); g.fill();
        if (flat > 0.6) { g.strokeStyle = '#fff2bd'; g.lineWidth = 1; g.beginPath(); g.ellipse(b.x, b.y, b.s * flat * 0.6, b.s * 0.6, 0, 0, 7); g.stroke(); }
      });
      if (t < life / 1000) outcomeFrame = requestAnimationFrame(draw);
    })(start);
  }

  function logRecentRun(acct, entry) {
    if (!acct) return;
    if (!Array.isArray(acct.recentRuns)) acct.recentRuns = [];
    acct.recentRuns.unshift({ date: gameDay().slice(0, 10), ...entry });
    if (acct.recentRuns.length > 15) acct.recentRuns = acct.recentRuns.slice(0, 15);
  }

  function recordMatchOutcome(snapshot, myId) {
    if (snapshot.practice) return;
    const acct = activeAccount(); if (!acct) return;
    const meSeated = snapshot.players.find((p) => p.id === myId); if (!meSeated) return;
    if (snapshot.round.id) {
      if (acct.lastRoundId === snapshot.round.id) return;
      if (!Array.isArray(acct.settledRounds)) acct.settledRounds = [];
      if (acct.settledRounds.includes(snapshot.round.id)) return;
      acct.settledRounds.push(snapshot.round.id);
      if (acct.settledRounds.length > 40) acct.settledRounds.splice(0, acct.settledRounds.length - 40);
      if (ui.mode === 'online') {
        const recent = Array.isArray(acct.onlineResults) ? acct.onlineResults : [];
        if (recent.includes(snapshot.round.id)) return;
        acct.onlineResults = [snapshot.round.id, ...recent.slice(0, 31)];
      }
      acct.lastRoundId = snapshot.round.id;
    }
    acct.roundsPlayed += 1;
    const won = snapshot.round.winnerIds.includes(myId);
    const unitStake = Math.round(snapshot.wager * (snapshot.round.potBonusMult || 1));
    if (ui.mode === 'online' && window.DR_RIVALS && meSeated.rivalId === rivalId(acct)) {
      DR_RIVALS.record(acct, snapshot, meSeated, unitStake);
      if (el.modalProfile.open && ui.activeProfileTab === 'rivals') renderProfileModal();
    }
    const pay = ENGINE.payouts(snapshot, snapshot.players.find((p) => p.id === snapshot.round.loserId) || { id: snapshot.round.loserId, perks: [] });
    const run = ui.mode === 'gauntlet' ? ui.gauntletRun : null;

    if (won) {
      const mine = pay.wins.find((w) => w.id === myId);
      const winnings = snapshot.noWager ? 0 : (mine ? mine.amount : unitStake);
      if (winnings > 0) {
        acct.gold += winnings;
        acct.goldEarned = (acct.goldEarned || 0) + winnings;
      }
      acct.wins += 1; acct.winStreak += 1;
      if (acct.winStreak > acct.bestStreak) acct.bestStreak = acct.winStreak;
      if (snapshot.ruleset === 'perks') acct.perkWins = (acct.perkWins || 0) + 1;
      if (ui.mode === 'online') { // both seats at a local table can be the same person
        acct.pvpWins = (acct.pvpWins || 0) + 1;
        if (snapshot.players.length >= 3) acct.pvp3Wins = (acct.pvp3Wins || 0) + 1;
      }
      if (!snapshot.noWager && snapshot.wager >= 1000) acct.highStakesWins = (acct.highStakesWins || 0) + 1;
      if (snapshot.round.isDouble) acct.doubleWins = (acct.doubleWins || 0) + 1;
      if ((snapshot.round.rollCount || 0) >= 8) acct.marathonWins = (acct.marathonWins || 0) + 1;
      if (ui.roundFlags.lowStart) acct.lowSurvivals = (acct.lowSurvivals || 0) + Math.max(1, ui.roundFlags.lowRolls || 0);
      if (ui.roundFlags.usedIceBlock) acct.iceBlockWins = (acct.iceBlockWins || 0) + 1;
      if (ui.roundFlags.usedCounterspell) acct.counterspellWins = (acct.counterspellWins || 0) + 1;
      if (ui.roundFlags.usedEmergency) acct.emergencyWins = (acct.emergencyWins || 0) + 1;
      if (ui.roundFlags.usedBloodlust) acct.bloodlustWins = (acct.bloodlustWins || 0) + 1;
      if (ui.roundFlags.usedFarSight) acct.farSightWins = (acct.farSightWins || 0) + 1;
      if (ui.roundFlags.usedOpener) acct.openerWins = (acct.openerWins || 0) + 1;
      grantXp(45);
      appendLog('system', snapshot.noWager ? `${styledName(meSeated)} wins the stage!` : `${styledName(meSeated)} wins ${formatGold(winnings)}!`);

      // Daily Bounty progress on wins
      progressBounties('win', 1);
      progressBounties('streak', acct.winStreak);
      if (!snapshot.noWager && snapshot.wager >= 500) progressBounties('high_wager', 1);
      const heldPerks = ENGINE.perksOf(meSeated);
      if (heldPerks.some((id) => PERKS[id] && ['holy', 'shadow'].includes(PERKS[id].school))) progressBounties('school_hs', 1);
      if (heldPerks.some((id) => PERKS[id] && ['frost', 'fire'].includes(PERKS[id].school))) progressBounties('school_ff', 1);
      if (heldPerks.some((id) => PERKS[id] && ['nature', 'arcane', 'steel', 'trick'].includes(PERKS[id].school))) progressBounties('school_other', 1);

      if (run) {
        run.net = (run.net || 0) + winnings;
        if (!run.results) run.results = [];
        run.results[ui.gauntletStage] = 'W';
        run.settledRoundId = snapshot.round.id;
        acct.bossesSlain = (acct.bossesSlain || 0) + 1;
        progressBounties('boss', 1);
        if (run.isDaily) {
          if (!acct.dailyRuns) acct.dailyRuns = {};
          const dr = acct.dailyRuns[run.date] || { attempts: 1, cleared: false, bestStage: 0, deaths: 0 };
          dr.bestStage = Math.max(dr.bestStage || 0, ui.gauntletStage + 1);
          acct.dailyRuns[run.date] = dr;
        }
        if (ui.gauntletStage === 4) {
          acct.lichKills = (acct.lichKills || 0) + 1;
          unlockAchievement('gauntlet_king');
          if (acct.lichKills >= 10) unlockAchievement('lichking_10');
          // Perks carry between stages and can't be dropped, so an empty hand means none were drafted all run.
          if (meSeated.perks.length === 0) unlockAchievement('no_perks');
          const cp = !run.isDaily && TIERS[run.tier] ? TIERS[run.tier].checkpoint : 0;
          if (cp > 0 && runStages() > 5) {
            run.lives += cp;
            appendLog('system', `Checkpoint! The Spirit Healer grants +${cp} second chance for the endgame.`);
            showPerkCallout(`Stage 5 cleared! +${cp} Spirit Healer second chance.`, 4500);
          }
        }
        if (ui.gauntletStage === runStages() - 1) {
          run.over = true;
          const tier = run.tier;
          acct.gauntletClears = (acct.gauntletClears || 0) + 1;
          if (acct.tierStats && acct.tierStats[tier]) acct.tierStats[tier].c += 1;
          let chestGold = 0;
          let dailyShare = null;
          if (run.isDaily) {
            const dr = (acct.dailyRuns && acct.dailyRuns[run.date]) || { attempts: 1, cleared: false, bestStage: 7, deaths: 0 };
            dailyShare = buildDailyShareText(run, ui.gauntletStage, true, meSeated.perks);
            dr.shareText = dailyShare;
            if (!dr.cleared) {
              chestGold = run.chest || 7500;
              dr.cleared = true;
              dr.deaths = run.deaths || 0;
              acct.dailyClears = (acct.dailyClears || 0) + 1;
              if (acct.dailyClears >= 5) unlockAchievement('daily_clears_5');
              grantXp(400);
            }
            acct.dailyRuns[run.date] = dr;
          } else {
            chestGold = (TIERS[tier] && TIERS[tier].chest) || 0;
            acct.tiersCleared = Math.max(acct.tiersCleared || 0, TIER_IDS.indexOf(tier) + 1);
            if (tier !== 'normal') unlockAchievement(`clear_${tier}`);
          }
          const mastery=Object.keys(SCHOOLS).some(s=>ENGINE.schoolCount(meSeated.perks,s)>=4);
          const finishes=DR_TABLE.grant(acct,run,mastery);
          if(finishes.length){
            appendLog('system','Unlocked in Dice & Tables · '+finishes.join(', '));
            showToast('Dice & Tables',finishes.join(' · '),'Equip in your profile');
          }
          run.lastChestAwarded = chestGold;
          if (chestGold > 0) {
            acct.gold += chestGold;
            acct.goldEarned = (acct.goldEarned || 0) + chestGold;
            run.net += chestGold;
            const chestName = run.isDaily ? 'Daily Clear Chest' : `${TIERS[tier].name} Clear Bounty Chest`;
            appendLog('system', `${chestName}! +${formatGold(chestGold)}${run.isDaily ? ' · +400 XP' : ''}!`);
            showToast(chestName, `+${formatGold(chestGold)}`, run.isDaily ? 'First daily clear bonus (+400 XP)' : `${TIERS[tier].name} Gauntlet conquered!`);
          }
          if ((run.deaths || 0) === 0) {
            acct.flawlessClears = (acct.flawlessClears || 0) + 1;
            if (tier === 'expert' || tier === 'titan') unlockAchievement('flawless_apex');
            else if (tier === 'hard') unlockAchievement('flawless_clear');
            else unlockAchievement('flawless_normal');
          }
          Object.keys(SCHOOLS).forEach((s) => {
            if (ENGINE.schoolCount(meSeated.perks, s) >= 4) unlockAchievement(`school_${s}`);
          });
          logRecentRun(acct, {
            mode: 'gauntlet', tier,
            label: run.isDaily ? `Daily (${run.mod.name})` : `${TIERS[tier].name} Gauntlet`,
            cleared: true, stage: runStages(), total: runStages(), net: run.net,
            perks: meSeated.perks.slice(0, 5),
            shareText: dailyShare
          });
        }
      } else {
        logRecentRun(acct, {
          mode: ui.mode, tier: snapshot.ruleset,
          label: `${ui.mode === 'online' ? 'Online' : 'Local'} ${snapshot.players.length}P`,
          cleared: true, stage: 1, total: 1, net: winnings,
          perks: meSeated.perks.slice(0, 5)
        });
      }
    } else {
      const loss = snapshot.noWager ? 0 : pay.loss;
      if (loss > 0) acct.gold = Math.max(0, acct.gold - loss);
      acct.losses += 1; acct.winStreak = 0;
      grantXp(20);
      appendLog('system', snapshot.noWager ? `${styledName(meSeated)} falls on this stage.` : `${styledName(meSeated)} pays ${formatGold(loss)}.`);
      if (run) {
        run.net = (run.net || 0) - loss;
        if (!run.results) run.results = [];
        run.results[ui.gauntletStage] = 'L';
        run.settledRoundId = snapshot.round.id;
        if (run.lives <= 0) {
          run.over = true;
          let dailyShare = null;
          if (run.isDaily) {
            if (!acct.dailyRuns) acct.dailyRuns = {};
            const dr = acct.dailyRuns[run.date] || { attempts: 1, cleared: false, bestStage: 0, deaths: 0 };
            dailyShare = buildDailyShareText(run, ui.gauntletStage, false, meSeated.perks);
            if (!dr.cleared) dr.shareText = dailyShare;
            acct.dailyRuns[run.date] = dr;
          }
          logRecentRun(acct, {
            mode: 'gauntlet', tier: run.tier,
            label: run.isDaily ? `Daily (${run.mod.name})` : `${TIERS[run.tier].name} Gauntlet`,
            cleared: false, stage: ui.gauntletStage + 1, total: runStages(), net: run.net,
            perks: meSeated.perks.slice(0, 5),
            shareText: dailyShare
          });
        }
      } else {
        logRecentRun(acct, {
          mode: ui.mode, tier: snapshot.ruleset,
          label: `${ui.mode === 'online' ? 'Online' : 'Local'} ${snapshot.players.length}P`,
          cleared: false, stage: 1, total: 1, net: -loss,
          perks: meSeated.perks.slice(0, 5)
        });
      }
    }
    progressBounties('round', 1);
    evaluateMilestones(acct);
    checkMetaUnlocks(acct);
    saveAccounts(); renderTopbarAccount();
    if (run && run.over) { forgetRun(runSlot(run)); sessionStorage.removeItem(OPEN_RUN_KEY); } else saveRun();
    if (ui.mode === 'online' && room) {
      if (ui.isHost) { const seat = getMySeat(); if (seat) { seat.bank = acct.gold; broadcastState(); } }
      else sendPacket('bank', { gold: acct.gold });
      // Two tabs in one browser save this result at the same instant; save again a beat apart so neither is lost.
      setTimeout(saveAccounts, ui.isHost ? 250 : 600, ui.activeAcctKey);
    }
  }

  function scheduleBotIfNeeded() {
    if (ui.mode !== 'gauntlet' || !room || room.round.finished || ui.animating) return;
    const actor = room.players[room.round.turnIndex];
    if (actor && actor.isBot) {
      clearTimeout(botTimer);
      const justCast = room.round.lastRoll && room.round.lastRoll.nonRoll;
      const delay = justCast ? 1100 : room.round.currentMax <= 5 ? 950 : room.round.currentMax <= 10 ? 780 : 520;
      botTimer = setTimeout(() => commit(ENGINE.aiStep(room, secureRandomInt)), delay);
    }
  }

  // --- Perk Draft, Skip & Explicit Slot Swapping ---
  let pendingDraftPicks = [];

  function applyDraftSelection(me, pick, replaceIndex = null) {
    const pid = pick.id;
    el.modalDraft.close();
    closePerkTooltip();
    recordSeenPerk(pid);
    const acct = activeAccount();
    if (acct && PERKS[pid]) {
      if (!acct.perkDraftCounts) acct.perkDraftCounts = {};
      acct.perkDraftCounts[pid] = (acct.perkDraftCounts[pid] || 0) + 1;
      saveAccounts();
      progressBounties('draft', 1);
    }
    ui.draftOffer = null;
    ui.localDrafts[me.id] = (ui.localDrafts[me.id] || 0) + 1;
    if (ui.mode === 'online' && !ui.isHost) {
      sendPacket('perk_pick', { perkId: pid, replaceIndex });
      markDrafted(me.id); renderTable(); // the host's next update confirms it
      return;
    }
    if (!me.forged) me.forged = [];
    const maxSlots = slotsFor(room);
    let msg;
    if (pick.upgrade) msg = `${me.name}'s ${PERKS[pid].name} is now Titanforged.`;
    else if (Number.isInteger(replaceIndex) && replaceIndex >= 0 && replaceIndex < me.perks.length) {
      const oldId = me.perks[replaceIndex];
      me.perks[replaceIndex] = pid;
      me.spentPerks = (me.spentPerks || []).filter((id) => id !== oldId);
      me.forged = me.forged.filter((id) => id !== oldId);
      msg = `${me.name} swapped ${PERKS[oldId].name} for ${PERKS[pid].name}.`;
    } else {
      if (me.perks.length >= maxSlots) me.forged = me.forged.filter((id) => id !== me.perks[0]), me.perks.shift();
      me.perks.push(pid);
      msg = `${me.name} drafted ${pick.forged ? 'a Titanforged ' : ''}${PERKS[pid].name}.`;
    }
    if (pick.forged && !me.forged.includes(pid)) me.forged.push(pid);
    if (ui.mode !== 'gauntlet') {
      if (!room.round.draftedIds) room.round.draftedIds = [];
      if (!room.round.draftedIds.includes(me.id)) room.round.draftedIds.push(me.id);
    }
    playPerkCue();
    appendLog('perk', escapeHtml(msg));
    showPerkCallout(msg);
    broadcastState(); renderTable();
    finishDraft();
  }

  // Gauntlet runs open with two drafts in a row (or 3 on Tavern Feast daily).
  function finishDraft() {
    if (ui.mode !== 'gauntlet' || ui.pendingDrafts <= 0) return;
    ui.pendingDrafts -= 1;
    ui.draftOffer = null;
    if (ui.pendingDrafts > 0) openPerkDraft();
    else { saveRun(); renderTable(); }
  }

  // The opening draft and Daily challenge runs pay no skip gold, so starting runs can't print gold.
  const skipBonusActive = () => ui.mode === 'gauntlet' && ui.gauntletStage > 0 && !(ui.gauntletRun && ui.gauntletRun.isDaily);

  const GAUNTLET_REROLL_COSTS = [50, 150, 400];
  const ONLINE_REROLL_COSTS = [0]; // One redraw per offer, equally available to every seat.
  const LOCAL_REROLL_COSTS = [50];
  const rerollCosts = () => ui.mode === 'gauntlet' ? GAUNTLET_REROLL_COSTS
    : ui.mode === 'online' ? ONLINE_REROLL_COSTS : LOCAL_REROLL_COSTS;
  function rerollCostFor() {
    const costs = rerollCosts();
    const used = (ui.draftOffer && ui.draftOffer.rerolls) || 0;
    if (used >= costs.length) return null;
    if (ui.mode === 'gauntlet' && ui.gauntletRun && ui.gauntletRun.isDaily && ui.gauntletRun.mod && ui.gauntletRun.mod.id === 'goblin_bazaar') return 0;
    return costs[used];
  }
  // What this pick would switch on with the perks already held.
  function synergyHtml(perks, id) {
    const s = ENGINE.synergyOf(perks, id);
    const lines = s.duos.map((d) => `<div class="draft-link">${comboTag(d)} with ${escapeHtml(PERKS[d.perks.find((x) => x !== id)].name)}: ${escapeHtml(d.desc)}</div>`);
    if (s.setBonus && perks.length < slotsFor(room)) lines.push(`<div class="draft-link">${schoolTag(s.school, ` ${s.count}`)} ${escapeHtml(s.setBonus)}</div>`);
    return lines.join('');
  }
  const draftCardHtml = (id, forged, attrs, extra, foot) => `
      <button type="button" class="draft-card ${forged ? 'is-forged' : ''}" style="--school:${SCHOOLS[PERKS[id].school].color}" ${attrs}>
        ${perkIcon(id, 'is-large')}
        <div class="draft-body">
          <div class="draft-head"><span class="draft-name">${escapeHtml(PERKS[id].name)}</span>${schoolTag(PERKS[id].school)}</div>
          ${forged ? forgedTag : ''}
          <div class="draft-desc">${escapeHtml(ENGINE.describe(id, forged))}</div>
          ${extra}
          <div class="draft-type">${foot}</div>
        </div>
      </button>`;

  function renderBossRule(preview) {
    const bar = $(preview ? 'boss-preview' : 'boss-rule');
    const inFight = ui.mode === 'gauntlet' && room && !room.round.finished;
    const rule = inFight && ENGINE.signature(room);
    if (preview && inFight) {
      const boss = room.players[1];
      const loadout = boss.perks.map((id) => {
        const forged = isForged(boss, id);
        return `<div><strong>${escapeHtml(PERKS[id].name)}${forged ? ' ★' : ''}</strong> · ${escapeHtml(ENGINE.describe(id, forged))}</div>`;
      }).join('');
      bar.hidden = false;
      bar.innerHTML = `<strong>Boss ${ui.gauntletStage + 1}/${runStages()} · ${escapeHtml(boss.name)}</strong>
        ${rule ? `<div>${escapeHtml(rule.title)} · ${escapeHtml(rule.description)}</div>` : ''}
        ${loadout ? `<details><summary>Inspect ${boss.perks.length} boss perk${boss.perks.length === 1 ? '' : 's'}</summary>${loadout}</details>` : ' · No perks'}`;
      return;
    }
    if (!preview && ui.mode === 'gauntlet' && room && room.round.finished) return; // keep its place until the next fight
    bar.hidden = !rule;
    if (!rule) return;
    const { title, status: detail } = rule;
    bar.innerHTML = `<strong>${escapeHtml(title)}</strong> · ${escapeHtml(detail)}`;
    bar.title = rule.description;
  }

  function updateDraftScrollCue() {
    const list = el.draftChoices;
    $('draft-scroll-cue').hidden = !el.modalDraft.open || list.scrollHeight - list.clientHeight - list.scrollTop <= 6;
  }
  new ResizeObserver(updateDraftScrollCue).observe(el.draftChoices);
  el.draftChoices.addEventListener('scroll', updateDraftScrollCue, { passive: true });

  function renderDraftChoicesView(me, picks) {
    renderBossRule(true);
    const maxSlots = slotsFor(room);
    const full = me.perks.length >= maxSlots;
    el.draftTitle.textContent = `${ui.mode === 'local' ? `${me.name}: ` : ''}${full ? 'Swap a Perk' : 'Draft a Perk'}`;
    el.draftSub.textContent = full
      ? `You hold ${maxSlots} perks. Pick one to swap in, or skip.`
      : `Pick 1 of 3 (${me.perks.length} of ${maxSlots} slots filled).${ui.mode === 'gauntlet' && ui.pendingDrafts > 1 ? ` ${ui.pendingDrafts - 1} more draft${ui.pendingDrafts > 2 ? 's' : ''} after this.` : ''}`;
    if (ui.mode === 'gauntlet') {
      const total = ui.gauntletStage === 0 ? ui.gauntletRun.openingDrafts || 2 : 1;
      const upgrade = full && picks.some((pick) => pick.upgrade);
      el.draftTitle.textContent = full ? (upgrade ? 'Upgrade or swap' : 'Swap a perk')
        : total > 1 ? `Draft ${total - ui.pendingDrafts + 1} of ${total}` : 'Draft a perk';
      el.draftSub.textContent = full ? 'Choose a card or skip to keep your build.' : `Pick one · ${me.perks.length}/${maxSlots} slots filled`;
    }
    el.btnRerollDraft.hidden = false;
    const acct = activeAccount();
    const cost = rerollCostFor();
    const leftCount = rerollCosts().length - ((ui.draftOffer && ui.draftOffer.rerolls) || 0);
    el.btnRerollDraft.textContent = cost !== null
      ? `Reroll (${cost === 0 ? 'Free' : formatGold(cost)})${ui.mode === 'gauntlet' ? ` · ${leftCount}` : ''}`
      : 'No rerolls left';
    el.btnRerollDraft.disabled = cost === null || !acct || acct.gold < cost;
    el.btnDraftBack.hidden = true;
    el.btnSkipDraft.textContent = skipBonusActive() ? 'Skip (+50g)' : 'Skip Draft';

    el.draftChoices.innerHTML = picks.map((x, i) => draftCardHtml(x.id, x.forged, `data-pick="${i}" data-perk="${x.id}"`,
      x.upgrade ? `<div class="draft-link">Upgrades the one you hold. Now: ${escapeHtml(ENGINE.describe(x.id))}</div>` : synergyHtml(me.perks, x.id),
      kindText(x.id, x.forged))).join('');
    el.draftChoices.scrollTop = 0;
    updateDraftScrollCue();
    el.draftChoices.querySelectorAll('.draft-card').forEach((card) => card.addEventListener('click', () => {
      const pick = picks[Number(card.dataset.pick)];
      if (me.perks.length >= maxSlots && !pick.upgrade) renderSwapSlotView(me, pick);
      else applyDraftSelection(me, pick, null);
    }));
  }

  function swapResultHtml(perks, idx, incomingId) {
    const next = perks.slice(); next[idx] = incomingId;
    const on = [...ENGINE.bonusesFor(next).map((b) => schoolTag(b.school, ` ${b.count}`)), ...ENGINE.duosFor(next).map(comboTag)];
    return `<div class="draft-link">${on.length ? `You'd have ${on.join(' ')}` : 'You\'d have no bonuses'}</div>`;
  }

  function renderSwapSlotView(me, pick) {
    el.draftTitle.textContent = `Equip ${PERKS[pick.id].name}`;
    el.draftSub.textContent = 'Choose which perk it replaces:';
    el.btnDraftBack.hidden = false;
    el.btnSkipDraft.textContent = 'Cancel';
    el.btnRerollDraft.hidden = true;
    el.draftChoices.innerHTML = me.perks.map((oldId, idx) => draftCardHtml(oldId, isForged(me, oldId), `data-slot="${idx}"`, swapResultHtml(me.perks, idx, pick.id), `Replace ${escapeHtml(PERKS[oldId].name)}`)).join('');
    el.draftChoices.scrollTop = 0;
    updateDraftScrollCue();
    el.draftChoices.querySelectorAll('.draft-card').forEach((card) => card.addEventListener('click', () => applyDraftSelection(me, pick, Number(card.dataset.slot))));
  }

  function newOffer(me) {
    const run = ui.mode === 'gauntlet' ? ui.gauntletRun : null;
    let forgeChance = run ? (run.isDaily ? (run.forgeOffer || 0.25) : TIERS[run.tier].forgeOffer) : 0;
    if (run && run.isDaily && run.mod && run.mod.id === 'arcane_surge' && ui.gauntletStage === 0) forgeChance = 1;
    const allowUpgrades = forgeChance > 0 && ui.gauntletStage >= 4;
    // Daily drafts are seeded: the same picks lead to the same offers for everyone.
    const daily = run && run.isDaily ? `daily-draft:${run.date}:${ui.gauntletStage}:${ui.pendingDrafts}:${(ui.draftOffer && ui.draftOffer.rerolls) || 0}` : null;
    return ENGINE.draftOffers(me.perks, { rand: daily ? ENGINE.seededRand(daily) : rand01, forged: me.forged || [], forgeChance, upgrades: allowUpgrades, slots: slotsFor(room), opponent: run ? room.players[1].perks : null });
  }
  const ONLINE_DRAFT_KEY = IS_PREVIEW ? 'wow_dr3_preview_draft_offer' : 'wow_dr3_draft_offer';
  function restoreOnlineOffer(key) {
    if (ui.mode !== 'online') return null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(ONLINE_DRAFT_KEY) || 'null');
      const offer = saved?.offer;
      if (saved?.room !== ui.roomCode || saved?.account !== ui.activeAcctKey || offer?.key !== key) return null;
      if (!Number.isInteger(offer.rerolls) || offer.rerolls < 0 || offer.rerolls > ONLINE_REROLL_COSTS.length) return null;
      if (!Array.isArray(offer.picks) || !offer.picks.length || offer.picks.length > 3 ||
          !offer.picks.every((x) => x && has(PERKS, x.id) && x.forged === false && x.upgrade === false)) return null;
      return offer;
    } catch { return null; }
  }
  function rememberOnlineOffer() {
    if (ui.mode !== 'online') return;
    // Same tab and round, not character progression or a cloud save.
    try {
      sessionStorage.setItem(ONLINE_DRAFT_KEY, JSON.stringify({
        account: ui.activeAcctKey, room: ui.roomCode, offer: ui.draftOffer
      }));
    } catch {}
  }

  function rerollDraft() {
    const acct = activeAccount(), me = getMySeat();
    const cost = rerollCostFor();
    if (!acct || !me || !ui.draftOffer || cost === null || acct.gold < cost) return;
    if (ui.mode === 'online' && (!draftsOpen() || hasDrafted(me.id))) return;
    if (cost > 0) {
      acct.gold -= cost;
      acct.goldSpent = (acct.goldSpent || 0) + cost;
      if (ui.mode === 'gauntlet' && ui.gauntletRun) ui.gauntletRun.net = (ui.gauntletRun.net || 0) - cost;
    }
    acct.rerollsUsed = (acct.rerollsUsed || 0) + 1;
    saveAccounts(); evaluateMilestones(acct); renderTopbarAccount();
    ui.draftOffer.rerolls = (ui.draftOffer.rerolls || 0) + 1;
    ui.draftOffer.picks = pendingDraftPicks = newOffer(me);
    rememberOnlineOffer();
    saveRun();
    renderDraftChoicesView(me, pendingDraftPicks);
  }

  function openPerkDraft() {
    if (!room || room.ruleset !== 'perks') return;
    const me = getMySeat(); if (!me) return;
    if (ui.mode !== 'gauntlet' && (room.round.draftedIds || []).includes(me.id)) return;
    if (ui.mode === 'online' && room.round.active && !room.round.finished) return; // no picking once the round is under way
    // The offer stays put until it's used, so closing and reopening can't fish for better perks.
    if (ui.mode === 'gauntlet' && !draftPending()) return;
    const key = [ui.roundId, me.id, ui.pendingDrafts].join('|');
    if (!ui.draftOffer || ui.draftOffer.key !== key) {
      ui.draftOffer = restoreOnlineOffer(key) || { key, rerolls: 0, picks: [] };
      if (!ui.draftOffer.picks.length) ui.draftOffer.picks = newOffer(me);
      rememberOnlineOffer();
    }
    pendingDraftPicks = ui.draftOffer.picks;
    saveRun();
    renderDraftChoicesView(me, pendingDraftPicks);
    if (!el.modalDraft.open) el.modalDraft.showModal();
  }

  function getMySeat() {
    if (!room) return null;
    if (ui.mode === 'gauntlet') return room.players[0];
    if (ui.mode === 'local') {
      // Same-screen play: between rounds each player who hasn't drafted yet gets a turn; during a round it's whoever is up.
      if (!room.round.active || room.round.finished) {
        const done = room.round.draftedIds || [];
        const next = room.players.find((p) => !done.includes(p.id));
        return next || room.players[room.round.turnIndex] || room.players[0];
      }
      return room.players[room.round.turnIndex] || room.players[0];
    }
    return room.players.find((p) => p.id === ui.myPeerId) || null;
  }

  // --- Table Rendering ---
  function renderTopbarRoom() {
    const inTable = !el.viewTable.hidden;
    renderSound();
    if (!inTable) updateTurnAlert(false);
    el.topbar.classList.toggle('in-table', inTable);
    el.btnLeave.hidden = !inTable;
    el.btnLeave.textContent = ui.mode === 'gauntlet' && !ui.gauntletRun?.over ? 'Save & exit' : 'Leave';
    el.roomPill.hidden = !inTable;
    if (!inTable) return;

    if (ui.mode === 'gauntlet') {
      const prefix = ui.gauntletRun && ui.gauntletRun.isDaily ? 'DAILY' : 'RUN';
      el.roomCodeBadge.textContent = `${prefix} ${ui.gauntletStage + 1}/${runStages()}`;
      el.copyTag.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = room ? room.players[1].name : '';
    } else if (ui.mode === 'local') {
      el.roomCodeBadge.textContent = 'LOCAL';
      el.copyTag.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = 'Same screen';
    } else {
      el.roomCodeBadge.textContent = ui.roomCode || '—';
      el.copyTag.hidden = false;
      if (!el.roomPill.classList.contains('is-copied')) el.copyTag.textContent = inviteTagLabel();
      el.connDot.className = 'status-dot' + (ui.connState === 'live' && room ? ' is-live' : '');
      const count = room ? room.players.length : 1;
      el.connLabel.textContent = ui.connState === 'live' ? `Online · ${count}/${MAX_PLAYERS}` : 'Connecting…';
    }
  }
  function renderSound() {
    el.iconSoundOn.toggleAttribute('hidden', !prefs.soundOn);
    el.iconSoundOff.toggleAttribute('hidden', prefs.soundOn);
    el.btnSound.setAttribute('aria-pressed', String(prefs.soundOn));
    el.btnSound.title = prefs.soundOn ? 'Mute sound' : 'Unmute sound';
    if ($('settings-muted')) $('settings-muted').hidden = prefs.soundOn;
  }

  // Every seat has the same fixed spots: name, title, status, turn tag, perks. A seat is built once and then only
  // the spots that changed are updated, so nothing moves, reloads or restarts an animation between turns.
  function buildSeat(p) {
    const node = document.createElement('div');
    const card = CALLING_CARDS[p.card] || CALLING_CARDS.goldshire, emb = EMBLEMS[p.emblem] || EMBLEMS.die;
    const title = !p.isBot && p.title && p.title !== 'none' ? TITLES.find((t) => t.id === p.title) : null;
    const frame = FRAMES.some((f) => f.id === p.frame) ? p.frame : 'common';
    node.className = `calling-card seat frame-${frame}${ART?.borderClasses(frame) || ''}${p.card === 'creator' ? ' gm-sky' : ''}`;
    node.innerHTML = `
      <div class="cc-bg" aria-hidden="true">${cardBgHtml(card)}</div>
      <div class="cc-scrim" aria-hidden="true"></div>
      ${ART?.border(frame) || ''}
      <span class="cc-emblem frame-${frame}">${emblemHtml(emb, p.emblem)}</span>
      <div class="seat-top">
        <span class="cc-name" style="color:${classColor(p.cls, true)}">${escapeHtml(p.name)}${p.me ? ' (You)' : ''}</span>
        ${p.isBot ? '' : `<span class="cc-lvl-badge mono-num ${p.paragon > 0 ? 'is-paragon' : ''}">${levelBadgeText(p.level, p.paragon)}</span>`}
        <span class="seat-notes"></span>
        <span class="seat-state"></span>
      </div>
      <div class="seat-line">
        ${title ? `<span ${titleAttributes(title)}>${escapeHtml(title.label)}</span>` : `<span class="cc-sub">${p.isBot ? escapeHtml(p.botTitle) : ''}</span>`}
        ${p.creator ? '<span class="cc-dev" title="Deathroll developer">&lt;DEV&gt;</span>' : ''}
        ${p.playtester ? `<span class="cc-playtester" title="1-of-1 Playtester badge">${p.creator ? 'PT' : 'Playtester'}</span>` : ''}
        ${p.me ? '<span class="seat-gold"></span>' : ''}
        <span class="seat-net mono-num"></span>
      </div>
      <button type="button" class="cc-perks" title="Tap to inspect perks" aria-label="Inspect ${escapeHtml(p.name)}'s perks"></button>`;
    if (p.me) {
      // Your own name plate at the table opens your Collection, as it does in the lobby
      node.dataset.mine = '1';
      node.tabIndex = 0;
      node.setAttribute('aria-label', 'Open your collection');
      const openMine = () => { closePerkTooltip(); openProfile('cards'); };
      node.addEventListener('click', openMine);
      node.addEventListener('keydown', e => {
        if (e.target !== node || !['Enter', ' '].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation(); openMine();
      });
    } else if (ui.mode === 'online' && p.rivalId) {
      node.dataset.rival = p.rivalId;
      node.tabIndex = 0;
      node.setAttribute('aria-label', 'View rivalry with ' + p.name);
      const inspect = () => {
        closePerkTooltip();
        openProfile('rivals', { id: p.rivalId, name: p.name });
      };
      node.addEventListener('click', inspect);
      node.addEventListener('keydown', e => {
        if (e.target !== node || !['Enter', ' '].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation(); inspect();
      });
    }
    node.querySelector('.cc-perks').addEventListener('click', (e) => {
      e.stopPropagation();
      if (ui.activeTooltip && ui.activeTooltip.kind === 'seat' && ui.activeTooltip.seatId === p.id) closePerkTooltip();
      else { ui.activeTooltip = { kind: 'seat', seatId: p.id }; renderPerksTray(); renderPerkTooltip(); }
    });
    return node;
  }
  function setHtml(node, html) { if (node._html !== html) { node._html = html; node.innerHTML = html; } }
  function renderSeats() {
    if (!room) { el.seatsRow.innerHTML = ''; return; }
    const r = room.round;
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'online' ? ui.myPeerId : null;
    const old = new Map([...el.seatsRow.querySelectorAll('.seat')].map((n) => [n._look, n]));
    const nodes = room.players.map((p, idx) => {
      const look = { id: p.id, name: p.name, cls: p.cls, isBot: Boolean(p.isBot), botTitle: p.botTitle, title: p.title, emblem: p.emblem || 'die', card: p.card || 'goldshire',
        frame: p.frame || 'common', level: p.level || 1, paragon: p.paragon || 0, creator: p.creator, playtester: p.playtester, me: p.id === myId };
      look.rivalId = p.rivalId;
      const key = JSON.stringify(look);
      let node = old.get(key);
      if (node) old.delete(key); else { node = buildSeat(look); node._look = key; }
      const isDead = r.finished && r.loserId === p.id, isWin = r.finished && r.winnerIds.includes(p.id);
      const isTurn = !r.finished && room.players.length >= 2 && r.turnIndex === idx;
      node.classList.toggle('is-turn', isTurn); node.classList.toggle('is-dead', isDead); node.classList.toggle('is-winner', isWin);
      const held = ENGINE.perksOf(p).filter((id) => PERKS[id]), list = r.finished ? [] : ENGINE.notes(room, p);
      setHtml(node.querySelector('.seat-state'), isDead ? '<span class="seat-tag tag-dead">Dead</span>' : isWin ? '<span class="seat-tag tag-win">Win</span>' : isTurn ? '<span class="seat-tag tag-turn">Rolling</span>' : '');
      setHtml(node.querySelector('.seat-notes'), (list.length > 1 ? [list[0], { good: list[0].good, text: `+${list.length - 1}` }] : list).map((n) => `<span class="note ${n.good ? 'is-good' : 'is-bad'}">${escapeHtml(n.text)}</span>`).join(''));
      node.querySelector('.seat-notes').title = list.map((n) => n.text).join(', ');
      const goldBox = look.me && node.querySelector('.seat-gold');
      if (goldBox) setHtml(goldBox, goldPlateHtml(activeAccount()?.gold));
      setHtml(node.querySelector('.seat-net'), !p.isBot && p.net ? `${p.net > 0 ? '+' : ''}${formatGold(p.net)}` : '');
      const perks = node.querySelector('.cc-perks');
      perks.classList.toggle('is-empty', !held.length); perks.disabled = !held.length;
      setHtml(perks, held.map((id) => perkIcon(id, isForged(p, id) ? 'is-forged' : '')).join(''));
      return node;
    });
    [...el.seatsRow.children].forEach((n) => { if (!nodes.includes(n)) n.remove(); });
    nodes.forEach((n, i) => { if (el.seatsRow.children[i] !== n) el.seatsRow.insertBefore(n, el.seatsRow.children[i] || null); });

    if (ui.mode === 'online' && room.players.length < MAX_PLAYERS) {
      const empty = document.createElement('button');
      empty.type = 'button'; empty.className = 'seat-empty';
      empty.textContent = room.players.length === 1 ? '+ Tap to copy invite link (2–3P)' :
        room.round.active || room.round.finished ? '+ Invite 3rd player for next round' : '+ Invite 3rd player';
      empty.addEventListener('click', copyInviteLink);
      el.seatsRow.appendChild(empty);
    }
  }

  function renderPerksTray() {
    const show = room && room.ruleset === 'perks';
    el.perksTray.hidden = !show;
    if (!show) { el.buildLine.hidden = true; closePerkTooltip(); return; }

    const me = getMySeat();
    const r = room.round;
    const maxSlots = slotsFor(room);
    const alreadyDrafted = me && (r.draftedIds || []).includes(me.id);
    const canDraftOrSwap = me && !ui.animating && (ui.mode === 'gauntlet' ? ui.pendingDrafts > 0 && !r.active : (!r.active || r.finished) && !alreadyDrafted);
    el.btnDraftPerk.hidden = !canDraftOrSwap;
    if (canDraftOrSwap) {
      el.btnDraftPerk.textContent = `${ui.mode === 'local' ? `${me.name}: ` : ''}${me.perks.length >= maxSlots ? 'Swap Perk' : `+ Draft (${me.perks.length}/${maxSlots})`}`;
    }

    const held = me ? ENGINE.perksOf(me) : [];
    const linked = [...ENGINE.bonusesFor(held).map((b) => schoolTag(b.school, ` ${b.count}`)), ...ENGINE.duosFor(held).map(comboTag)];
    const myTurn = Boolean(me) && !r.finished && room.players[r.turnIndex]?.id === me.id, casts = held.some((id) => PERKS[id].kind === 'active');
    const left = myTurn ? Math.max(0, room.perTurn - (me.fx?.turn || 0)) : room.perTurn;
    el.buildLine.hidden = !held.length;
    setHtml(el.buildLine, `<span class="build-tags">${linked.join('') || '<span class="muted-xs">No school bonus yet</span>'}</span>${casts ? `<span class="build-casts ${myTurn ? '' : 'is-waiting'}">${left}/${room.perTurn} casts</span>` : ''}`);

    if (!held.length) {
      el.perksList.classList.remove('is-grid', 'is-overflow');
      if (ui.mode === 'gauntlet' && !canDraftOrSwap) {
        el.perksList.innerHTML = ui.gauntletStage < 5
          ? '<span class="purist-pill">Purist Run · 0 perks taken (beat Stage 5 for No Perks Needed)</span>'
          : '<span class="muted-xs" style="align-self:center">0 perks drafted this run</span>';
      } else if (canDraftOrSwap) {
        el.perksList.innerHTML = `<span class="muted-xs" style="align-self:center">Tap <strong>+ Draft</strong> to pick a perk (${maxSlots} slots)</span>`;
      } else {
        el.perksList.innerHTML = '<span class="muted-xs" style="align-self:center">No perks equipped this round</span>';
      }
      if (ui.activeTooltip && ui.activeTooltip.kind === 'perk') closePerkTooltip();
      else renderPerkTooltip();
      return;
    }

    el.perksList.innerHTML = '';
    el.perksList.classList.add('is-grid');
    el.perksList.style.setProperty('--slots', String(maxSlots));
    el.perksList.classList.toggle('is-overflow', held.length > maxSlots);
    held.forEach((pid) => {
      const p = PERKS[pid]; if (!p) return;
      const { usable, label } = perkAvailability(me, pid);
      const spent = label === 'Used';
      const isSelected = Boolean(ui.activeTooltip && ui.activeTooltip.kind === 'perk' && ui.activeTooltip.perkId === pid);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perk-chip ${isForged(me, pid) ? 'is-forged' : ''} ${p.kind === 'passive' ? 'is-passive' : ''} ${usable ? 'is-usable' : 'is-inactive'} ${spent ? 'is-spent' : ''} ${!usable && isSelected ? 'is-selected' : ''}`;
      btn.setAttribute('aria-disabled', String(!usable));
      btn.style.setProperty('--school', SCHOOLS[p.school].color);
      const { timing, target, copy } = ENGINE.actionInfo(pid, room, me);
      const hint = usable ? [timing, label === 'Ready' ? '' : label].filter(Boolean).join(' · ') : label;
      const detail = usable ? [copy && PERKS[copy].name, target && `→ ${target}`].filter(Boolean).join(' ') : '';
      btn.title = [hint, detail, ENGINE.describe(pid, isForged(me, pid))].filter(Boolean).join(' · ');
      btn.innerHTML = `${perkIcon(pid)}<strong>${tileName(p.name)}</strong><span class="perk-chip-meta">${escapeHtml([hint, usable && copy ? PERKS[copy].name : '', usable && target && room.players.length > 2 ? `→ ${target}` : ''].filter(Boolean).join(' '))}</span>`;

      if (usable) {
        btn.addEventListener('click', () => castActivePerk(me, pid));
        const wrap = document.createElement('div');
        wrap.className = 'perk-chip-group';
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = `perk-chip-info ${isSelected ? 'is-selected' : ''}`;
        infoBtn.textContent = '?';
        infoBtn.title = `Inspect ${p.name}`;
        infoBtn.setAttribute('aria-label', `Inspect ${p.name}`);
        infoBtn.setAttribute('aria-expanded', String(isSelected));
        infoBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (ui.activeTooltip && ui.activeTooltip.kind === 'perk' && ui.activeTooltip.perkId === pid) closePerkTooltip();
          else { ui.activeTooltip = { kind: 'perk', perkId: pid }; renderPerksTray(); renderPerkTooltip(); }
        });
        wrap.appendChild(btn);
        wrap.appendChild(infoBtn);
        el.perksList.appendChild(wrap);
      } else {
        btn.setAttribute('aria-expanded', String(isSelected));
        btn.addEventListener('click', () => {
          if (ui.activeTooltip && ui.activeTooltip.kind === 'perk' && ui.activeTooltip.perkId === pid) closePerkTooltip();
          else { ui.activeTooltip = { kind: 'perk', perkId: pid }; renderPerksTray(); renderPerkTooltip(); }
        });
        el.perksList.appendChild(btn);
      }
    });
    renderPerkTooltip();
  }

  const runStages = () => (ui.gauntletRun ? ui.gauntletRun.bosses.length : 5);
  const chancesText = () => { const n = ui.gauntletRun ? ui.gauntletRun.lives : 0; return n > 0 ? `${n} second chance${n > 1 ? 's' : ''}` : 'No second chances'; };
  const rollCeilingText = () => { const f = ENGINE.forecast(room); return String(f.max); };

  const pageTitle = document.title;
  let alertRound = null;
  function updateTurnAlert(ready) {
    const next = ready && prefs.turnAlerts ? room.round.id : null;
    if (next && next !== alertRound) playLock(true);
    alertRound = next;
    document.title = next ? 'Your turn! · ' + pageTitle : pageTitle;
  }
  function renderControlsOnly() {
    if (!room) return;
    const r = room.round;
    const isGauntlet = ui.mode === 'gauntlet';
    const watching = ui.mode === 'online' && !getMySeat();
    const canEdit = !room.practice && !isGauntlet && (ui.mode === 'local' || ui.isHost) && !roundLocked();
    el.perksTray.classList.toggle('is-locked', ui.animating);
    const over = r.finished && !ui.animating; // hold the rematch buttons until the last roll lands
    updateTurnAlert(ui.mode === 'online' && !watching && !r.finished && !ui.animating &&
      room.players.length >= 2 && room.players[r.turnIndex]?.id === ui.myPeerId &&
      !draftPending() && !waitingOnDrafts().waiting.length);
    const limit = canEdit ? wagerLimit() : MAX_WAGER;

    el.summaryText.textContent = isGauntlet
      ? `${ui.gauntletRun.isDaily ? ui.gauntletRun.mod.name : `${TIERS[ui.gauntletRun.tier].name} · ${formatGold(room.wager)}`} · ${chancesText()}`
      : room.practice ? 'Classic practice · No wager'
      : `${formatGold(room.wager)} · ${room.mult}× · ${room.ruleset === 'perks' ? 'Perks ON' : 'Classic'}`;

    el.btnToggleWager.hidden = isGauntlet || !canEdit;
    if (!canEdit || isGauntlet) { el.wagerDrawer.hidden = true; el.btnToggleWager.setAttribute('aria-expanded', 'false'); }

    renderTableDiceStyle();
    el.inputWager.value = room.wager; el.inputWager.disabled = !canEdit;
    el.wagerChips.forEach((c) => { c.disabled = !canEdit || Number(c.dataset.wager) > limit; c.classList.toggle('is-active', Number(c.dataset.wager) === room.wager); });
    el.btnRulesetToggle.disabled = !canEdit;
    el.btnRulesetToggle.textContent = room.ruleset === 'perks' ? 'Perks: ON' : 'Perks: OFF';
    el.btnRulesetToggle.classList.toggle('is-active', room.ruleset === 'perks');
    el.btnMult.disabled = !canEdit;
    el.btnMult.textContent = `Start: ${room.mult}×`;
    el.btnLocalSeats.hidden = ui.mode !== 'local';
    if (ui.mode === 'local') {
      el.btnLocalSeats.disabled = roundLocked();
      el.btnLocalSeats.textContent = room.players.length === 2 ? '2P · +3rd' : '3P · -1';
    }

    el.btnRoll.hidden = over;
    el.postRoundActions.hidden = !over || watching;
    if (el.btnShareDaily) el.btnShareDaily.hidden = true;

    if (!over) {
      if (watching) {
        el.btnRoll.disabled = true;
        el.btnRollLabel.textContent = room.waiting.some((p) => p.id === ui.myPeerId) ? 'Queued for next round' : 'Waiting for an open seat…';
        el.btnRollHint.hidden = true;
      } else if (room.players.length < 2) {
        el.btnRoll.disabled = true; el.btnRollLabel.textContent = 'Waiting for 2nd player…'; el.btnRollHint.hidden = true;
      } else {
        const actor = room.players[r.turnIndex];
        const isMyTurn = ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot) || (ui.mode === 'online' && actor.id === ui.myPeerId);
        const drafts = ui.mode === 'online' ? waitingOnDrafts() : { waiting: [], blocked: false };
        el.btnRoll.disabled = dice.peeking ? dice.r.state.mode !== 'peek' : ui.animating || !isMyTurn || drafts.blocked;
        el.btnRollLabel.textContent = dice.on ? `/roll ${formatNum(ui.animating ? ui.rollingMax : ENGINE.forecast(room).max)}` : r.finished ? 'Rolling…' : isMyTurn ? `/roll ${rollCeilingText()}` : `${actor.name} rolling…`;
        el.btnRollHint.hidden = !isMyTurn || drafts.waiting.length > 0;
        if (draftPending()) {
          el.btnRollLabel.textContent = 'Resume draft';
          el.btnRollHint.hidden = true;
        } else if (drafts.waiting.length) {
          const names = drafts.waiting.map((p) => p.name).join(' and ');
          el.btnRollLabel.textContent = drafts.blocked ? `Waiting for ${names} to draft…` : isMyTurn ? `Start without ${names}` : `${actor.name} opens`;
        }
      }
    } else if (isGauntlet) {
      const run = ui.gauntletRun;
      const won = r.winnerIds.includes('hero');
      const more = ui.gauntletStage < runStages() - 1;
      const retry = !won && run && run.lives > 0;
      const startingFresh = (!won && !retry) || (won && !more);
      // After midnight this button starts the new Daily, and the first run of a day is free.
      const tried = run.isDaily && ((((activeAccount() || {}).dailyRuns || {})[gameDay()] || {}).attempts || 0) > 0;
      const entry = run.isDaily ? (tried ? run.retryFee || 500 : 0) : ((TIERS[run.tier] && TIERS[run.tier].entry) || 0);
      const tierLabel = run.isDaily ? 'Daily' : TIERS[run.tier].name;
      const acct = activeAccount();
      const canAfford = !startingFresh || !entry || (acct && acct.gold >= entry);
      el.btnRematch.disabled = !canAfford; el.btnDouble.hidden = true;
      if (el.btnShareDaily) el.btnShareDaily.hidden = !(run.isDaily && startingFresh);
      el.rematchText.textContent = won && more ? `Draft vs ${run.bosses[ui.gauntletStage + 1].name}`
        : !canAfford ? `Need ${formatGold(entry)}`
        : won ? (run.isDaily ? (tried ? 'Replay Daily' : 'New Daily') : 'Gauntlet Cleared! New Run')
        : retry ? 'Retry · Use 1 second chance'
        : (run.isDaily ? (tried ? 'Retry Daily' : 'New Daily') : 'New Gauntlet Run');
      el.rematchWager.textContent = won && more ? `Boss ${ui.gauntletStage + 2}/${runStages()}`
        : retry ? `Boss ${ui.gauntletStage + 1}/${runStages()}`
        : entry > 0 ? `${tierLabel} · ${formatGold(entry)}` : run.isDaily ? 'Free' : tierLabel;
    } else {
      const canHostNext = ui.mode === 'local' || ui.isHost;
      const nextSeats = ui.mode === 'online' ? nextOnlinePlayers() : room.players;
      const nextLimit = wagerLimit(nextSeats);
      el.btnDouble.hidden = Boolean(room.practice); el.btnRematch.disabled = !canHostNext; el.btnDouble.disabled = !canHostNext || Boolean(room.practice) || nextSeats.length < 2 || room.wager * 2 > nextLimit;
      el.rematchText.textContent = 'Rematch';
      el.rematchWager.textContent = room.practice ? 'No wager' : formatGold(canHostNext ? Math.min(room.wager, nextLimit) : room.wager);
      el.doubleWager.textContent = formatGold(room.wager * 2);
    }
    updateDiceTip();
  }

  function renderTable() {
    if (room && dice.on && ui.animating) return; // the roll in progress redraws when it lands, so nothing gives it away
    renderTopbarRoom(); renderTopbarAccount();
    if (joinAttempt && room) clearJoinAttempt(); // a validated response may seat, queue, or admit a spectator
    if (joinAttempt) { renderJoinAttempt(); return; }
    renderBossRule(false);
    if (!room) {
      el.rollWarning.hidden = true;
      el.oddsReadout.textContent = el.lethalRange.textContent = '—';
      el.oddsReadout.classList.remove('has-odds', 'is-lethal');
      el.turnBanner.textContent = `Joining table ${ui.roomCode}…`;
      el.rollNumber.textContent = '—'; el.rollSubline.textContent = 'Syncing table state';
      el.btnRoll.disabled = true; el.btnRollLabel.textContent = 'Joining…'; el.btnRollHint.hidden = true;
      return;
    }

    renderSeats(); renderPerksTray();
    const r = room.round; const pot = computePot();
    // Show what the next roll really is once every perk is counted.
    const next = !r.finished && room.players.length >= 2 ? ENGINE.forecast(room) : { max: r.currentMax, deathChance: 1 / Math.max(1, r.currentMax), dice: 0, doom: false };
    el.rangeReadout.textContent = `1–${formatNum(next.max)}`;
    const odds = next.deathChance * 100;
    const active = !r.finished && room.players.length >= 2;
    el.oddsReadout.textContent = !active ? '—' : odds < 0.005 && odds > 0 ? '<0.01%' : `${odds.toFixed(odds >= 10 ? 1 : 2)}%`;
    // Green when safe, through yellow, to red at 20%, where it starts to flash.
    el.oddsReadout.style.setProperty('--odds-hue', Math.round(140 * (1 - Math.min(1, odds / 20))));
    el.oddsReadout.classList.toggle('has-odds', active);
    el.oddsReadout.classList.toggle('is-lethal', active && odds >= 20);
    el.lethalRange.textContent = !active ? '—' : next.marked ? '1 & 3 lethal' : next.doom ? `1–${next.lethalMax} lethal` : '1 lethal';
    const alerts = [];
    if (active) {
      const { saves, lethalMax } = next;
      if (next.doom) alerts.push(`Doom · 1–${lethalMax} lethal`);
      const effects = room.players[r.turnIndex].fx || {};
      if (effects.bomb) alerts.push('Living Bomb · Casting first costs an extra roll');
      if (effects.pyro) alerts.push(`Pyroblast · Above ${formatNum(Math.floor(next.max / 2))} rolls again`);
      if (next.reflect) alerts.push('Aegis reflects the low dice on a normal roll');
      if (saves.blocked) alerts.push('Saves blocked');
      if (saves.reroll) alerts.push('Shield rerolls a 1');
      if (saves.guaranteed) alerts.push(`${saves.guaranteed} ready`);
      else if (saves.chance) alerts.push(`${saves.chance} may save the roller`);
    }
    el.rollWarning.classList.toggle('is-danger', Boolean(next.doom || next.marked || next.saves?.blocked));
    el.rollWarning.textContent = alerts.join(' · ');
    el.potReadout.textContent = room.noWager ? 'No wager' : formatGold(pot);
    syncDice(next.max);

    el.stage.setAttribute('data-danger', r.finished ? 'dead' : next.doom || next.marked || next.max <= 10 ? 'high' : 'low');
    el.rollNumber.classList.remove('is-dead', 'is-clutch');
    if (r.finished) el.stage.dataset.result = outcomeOf(room).kind; else delete el.stage.dataset.result;

    if (r.finished) {
      const last = r.lastRoll;
      el.rollNumber.textContent = last && !last.nonRoll ? formatNum(last.value) : '1'; el.rollNumber.classList.add('is-dead');
      const winners = room.players.filter((p) => r.winnerIds.includes(p.id));
      const o = outcomeOf(room);
      el.turnBanner.textContent = o.title;
      el.rollSubline.textContent = o.noGold
        ? o.detail
        : `${o.detail} · ${o.amount < 0 ? '-' : '+'}${formatGold(Math.abs(o.amount))}${o.amount > 0 && winners.length > 1 ? ' each' : ''}`;
    } else if (room.players.length < 2) {
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = 'Waiting for 1–2 players';
      el.rollSubline.textContent = `Tap ${ui.roomCode} above to copy invite link`;
    } else if (!r.lastRoll) {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = isMe ? 'Your turn' : `${actor.name}'s turn`;
      el.rollSubline.textContent = '';
    } else {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.lastRoll.value);
      if (r.lastRoll.value === 2) el.rollNumber.classList.add('is-clutch');
      const doomIn = r.doom ? r.doom - r.rollCount : 0;
      el.turnBanner.textContent = `${isMe ? 'Your turn' : `${actor.name}'s turn`}${doomIn > 0 ? ` · Doom ${doomIn === 1 ? 'is on this roll' : `in ${doomIn} rolls`}` : ''}`;
      el.rollSubline.textContent = r.lastRoll.nonRoll ? r.lastRoll.perkEvent || '' : `${r.lastRoll.name} rolled ${formatNum(r.lastRoll.value)} (1–${formatNum(r.lastRoll.max)})`;
    }

    if (ui.mode === 'online' && !getMySeat()) {
      el.rollSubline.textContent = room.waiting.some((p) => p.id === ui.myPeerId) ? 'Watching · You’ll play when a seat opens next round.' : 'Watching · Waiting for a seat.';
    } else if (r.voided && !r.active) {
      const invite = room.players.length < 2 ? ` · Tap ${ui.roomCode} to copy the invite` : '';
      el.rollSubline.textContent = 'Previous round voided. No wager was paid.' + invite;
    }

    const logPct = r.finished ? 0 : r.startMax <= 2 ? 100 : Math.max(3, (Math.log(r.currentMax) / Math.log(r.startMax)) * 100);
    el.decayFill.style.width = `${logPct.toFixed(1)}%`;
    el.rollsCount.textContent = r.rollCount ? `${r.rollCount} ${r.rollCount === 1 ? 'roll' : 'rolls'}` : 'Ready';
    el.startMaxLabel.textContent = formatNum(r.startMax);
    renderControlsOnly();
  }

  // --- Profile Bottom Sheet Modal ---
  // The menu is two short rows: a group row (Collection, Progress, Shop & Perks, Account, Settings)
  // and, for groups with more than one section, a row of that group's sections. Every section keeps
  // its data-ptab id so openProfile('rivals'), openProfile('settings') and the rest still land on it.
  const PROFILE_GROUPS = {
    collection: ['cards', 'emblems', 'borders', 'titles', 'finishes'],
    progress: ['achievements', 'stats', 'rivals'],
    shop: ['shop', 'perks']
  };
  const profileGroupOf = (tab) => Object.keys(PROFILE_GROUPS).find((g) => PROFILE_GROUPS[g].includes(tab)) || null;

  // Scroll a tab row sideways just enough to show its active button. Leaves the page scroll alone.
  function revealTab(btn) {
    const row = btn && btn.parentElement;
    if (!row || btn.hidden || row.scrollWidth <= row.clientWidth + 1) return;
    const r = btn.getBoundingClientRect(), box = row.getBoundingClientRect();
    if (r.left < box.left) row.scrollLeft -= box.left - r.left + 12;
    else if (r.right > box.right) row.scrollLeft += r.right - box.right + 12;
  }
  function revealProfileTabs() {
    el.modalProfile.querySelectorAll('[data-ptab].is-active, [data-pgroup].is-active').forEach(revealTab);
  }

  function syncProfileNav() {
    const tab = ui.activeProfileTab;
    const group = profileGroupOf(tab);
    if (group) ui.profileGroupLast[group] = tab;
    el.profileGroups.forEach((b) => {
      const on = b.dataset.pgroup === group;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    el.profileTabs.forEach((t) => {
      const on = t.dataset.ptab === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      if (t.dataset.in) t.hidden = t.dataset.in !== group;
    });
    el.profileSections.hidden = !group;
  }

  // --- Big cosmetic lists: All / Unlocked, grouped by rarity or source, collapsible sections ---
  const RARITY_SECTIONS = [['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare'], ['epic', 'Epic'], ['legendary', 'Legendary'], ['mythic', 'Mythic']];
  const RARITY_LABEL = Object.fromEntries(RARITY_SECTIONS);
  const SOURCE_SECTIONS = [['starter', 'Starter'], ['achievement', 'Achievement Rewards'], ['shop', 'Gold Shop & Vendor'], ['exclusive', 'Exclusive']];
  function cosmeticSource(item) {
    if (item.exclusive) return 'exclusive';
    if (item.starter) return 'starter';
    if (item.price || item.reqAch || /^(Gold Shop|Vendor)/.test(item.hint || '')) return 'shop';
    return 'achievement';
  }
  // Achievements carry no category field; the catalog lists them in runs, so each run starts at one id.
  const ACH_CATEGORY_STARTS = {
    first_blood: 'Victories', tavern_regular: 'Rounds Played', hat_trick: 'Win Streaks', roguelike_victor: 'Perks',
    dancing_death: 'Survival & Skill', pvp_10: 'PvP', high_roller: 'Gold', bosses_5: 'Gauntlet',
    school_holy: 'School Mastery', collector: 'Collection'
  };
  let achCategories = null;
  function achievementCategories() {
    if (achCategories) return achCategories;
    const byId = {}, order = [];
    let current = 'Victories';
    ACHIEVEMENTS.forEach((a) => {
      current = ACH_CATEGORY_STARTS[a.id] || current;
      if (!order.includes(current)) order.push(current);
      byId[a.id] = current;
    });
    achCategories = { byId, order: order.map((c) => [c, c]) };
    return achCategories;
  }

  function collectionToolsHtml(label, owned, total, grouping) {
    const seg = (attr, value, text, on) => `<button type="button" class="mini-seg ${on ? 'is-active' : ''}" data-${attr}="${value}" aria-pressed="${on}">${text}</button>`;
    return `
      <div class="coll-tools">
        <span class="field-label">${escapeHtml(label)} <span class="mono-num gold-text">${owned}/${total}</span></span>
        <div class="coll-tool-pills">
          <div class="filter-pills" role="group" aria-label="Show">
            ${seg('cfilter', 'all', 'All', ui.collectionFilter !== 'unlocked')}${seg('cfilter', 'unlocked', 'Unlocked', ui.collectionFilter === 'unlocked')}
          </div>
          ${grouping ? `<div class="filter-pills" role="group" aria-label="Group by">
            ${seg('cgroup', 'rarity', 'Rarity', ui.collectionGroup !== 'source')}${seg('cgroup', 'source', 'Source', ui.collectionGroup === 'source')}
          </div>` : ''}
        </div>
      </div>`;
  }

  // cfg.items: [{ id, owned, equipped, text (lowercase, for search), rarity, source, order }]
  // cfg.renderItem(item) returns one tile; cfg.onEquip(id) runs for a tap on [data-equip].
  // Closed sections hold no tiles, so their art is never built or animated until opened.
  function renderCollection(tab, cfg) {
    const onlyOwned = ui.collectionFilter === 'unlocked';
    const custom = cfg.sectionsBy || null;
    const mode = custom ? 'cat' : ui.collectionGroup === 'source' ? 'source' : 'rarity';
    const order = custom ? custom.order : mode === 'source' ? SOURCE_SECTIONS : RARITY_SECTIONS;
    const keyOf = custom ? custom.key : (it) => (mode === 'source' ? it.source : it.rarity);
    const owned = cfg.items.filter((it) => it.owned).length;
    const pinned = cfg.items.filter((it) => it.equipped);
    const bodies = new Map();
    const queryOf = () => (cfg.search ? (ui.collectionQuery[tab] || '').trim().toLowerCase() : '');

    const sectionsHtml = () => {
      const q = queryOf();
      bodies.clear();
      const rows = order.map(([key, name]) => {
        const all = cfg.items.filter((it) => keyOf(it) === key);
        if (!all.length) return null;
        const have = all.filter((it) => it.owned).length;
        const shown = all.filter((it) => !it.equipped && (!onlyOwned || it.owned) && (!q || it.text.includes(q)));
        if ((q && !shown.length) || (onlyOwned && !have)) return null;
        if (cfg.ownedFirst !== false) shown.sort((a, b) => (b.owned - a.owned) || (a.order - b.order));
        return { key, name, all, have, shown, id: `${tab}:${mode}:${key}` };
      }).filter(Boolean);
      if (!rows.length) return `<div class="perk-index-empty">${q ? `Nothing matches "${escapeHtml(q)}".` : `No unlocked ${escapeHtml(cfg.noun)} yet.`}</div>`;
      return rows.map((s) => {
        const open = Boolean(q) || rows.length === 1 || Boolean(ui.openSections[s.id]);
        bodies.set(s.id, s.shown);
        const tint = mode === 'rarity' ? `var(--rarity-${s.key})` : 'var(--gold)';
        const pct = Math.round((s.have / s.all.length) * 100);
        return `
          <details class="coll-sec" data-sec="${s.id}" style="--sec:${tint}"${open ? ' open' : ''}>
            <summary>
              <span class="coll-sec-name">${escapeHtml(s.name)}</span>
              <span class="coll-sec-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
              <span class="coll-sec-count mono-num">${s.have}/${s.all.length}</span>
            </summary>
            <div class="coll-sec-body ${cfg.wrapClass}">${open ? tilesHtml(s.shown) : ''}</div>
          </details>`;
      }).join('');
    };
    const tilesHtml = (list) => list.map(cfg.renderItem).join('') || `<p class="muted-xs coll-empty">${pinned.length ? 'Only your equipped one, shown above.' : 'Nothing here.'}</p>`;

    el.profileTabBody.innerHTML = `
      <div class="coll-view">
        ${collectionToolsHtml(cfg.label, owned, cfg.items.length, !custom)}
        ${cfg.search ? `<input class="perk-search coll-search" type="search" value="${escapeHtml(ui.collectionQuery[tab] || '')}" placeholder="${escapeHtml(cfg.searchHint)}" aria-label="Search ${escapeHtml(cfg.noun)}" />` : ''}
        ${cfg.topHtml || ''}
        ${pinned.length ? `<div class="coll-pinned"><div class="coll-pinned-label">Equipped</div><div class="${cfg.wrapClass}">${pinned.map(cfg.renderItem).join('')}</div></div>` : ''}
        <div class="coll-sections">${sectionsHtml()}</div>
      </div>`;

    const view = el.profileTabBody.querySelector('.coll-view');
    const list = view.querySelector('.coll-sections');
    view.querySelectorAll('[data-cfilter]').forEach((b) => b.addEventListener('click', () => { ui.collectionFilter = b.dataset.cfilter; renderProfileModal(); }));
    view.querySelectorAll('[data-cgroup]').forEach((b) => b.addEventListener('click', () => { ui.collectionGroup = b.dataset.cgroup; renderProfileModal(); }));
    view.querySelector('.coll-search')?.addEventListener('input', (e) => {
      ui.collectionQuery[tab] = e.target.value;
      list.innerHTML = sectionsHtml();
    });
    // toggle does not bubble, so listen in the capture phase.
    list.addEventListener('toggle', (e) => {
      const sec = e.target;
      if (!sec.matches || !sec.matches('details.coll-sec')) return;
      if (!queryOf()) ui.openSections[sec.dataset.sec] = sec.open;
      const body = sec.querySelector('.coll-sec-body');
      if (sec.open && body && !body.childElementCount) body.innerHTML = tilesHtml(bodies.get(sec.dataset.sec) || []);
    }, true);
    if (cfg.onEquip) view.addEventListener('click', (e) => {
      const b = e.target.closest('[data-equip]');
      if (b && !b.disabled && view.contains(b)) cfg.onEquip(b.dataset.equip);
    });
  }

  const lockedText = (item) => (item.price ? formatGold(item.price) : (item.hint || 'Locked'));

  let closeFittings;
  function clearFittings(){closeFittings?.();closeFittings=null;}
  el.modalProfile.addEventListener('close',clearFittings);
  function renderProfileModal() {
    clearFittings();
    const acct = activeAccount(); if (!acct) return;
    renderCallingCard(el.modalCallingCard, {
      name: acct.name, cls: acct.cls, title: acct.equippedTitle, emblem: acct.equippedEmblem,
      card: acct.equippedCard, frame: acct.equippedFrame, level: acct.level, paragon: acct.paragon,
      playtester: acct.playtester, creator: acct.creator,
      subHtml: goldPlateHtml(acct.gold)
    });
    const xpNeeded = xpRequiredFor(acct);
    el.profileLevelLine.textContent = acct.level >= MAX_BASE_LEVEL
      ? `Level 50 · Paragon ${acct.paragon || 0} · ${formatNum(acct.xp)} / ${formatNum(xpNeeded)} XP`
      : `Level ${acct.level} · ${formatNum(acct.xp)} / ${formatNum(xpNeeded)} XP`;
    el.profileXpFill.style.width = `${Math.min(100, (acct.xp / xpNeeded) * 100)}%`;
    el.profileStatsMini.textContent = `${acct.wins}W–${acct.losses}L · ${achievementPoints(acct)} pts`;
    syncProfileNav();

    const tab = ui.activeProfileTab;

    if (tab === 'finishes') {
      closeFittings=DR_TABLE.mount(el.profileTabBody,acct,()=>{
        saveAccounts();dice.r?.setLook(...DR_TABLE.equipped(acct));
      },motionPaused);
      return;
    }
    if (tab === 'perks') {
      const allPerks = Object.values(PERKS);
      const mySeat = room ? getMySeat() : null;
      const myPerkIds = new Set(mySeat ? mySeat.perks : []);
      const seatOwners = new Map();
      if (room && room.players) {
        room.players.forEach((pl) => {
          if (mySeat && pl.id === mySeat.id) return;
          (pl.perks || []).forEach((pid) => {
            if (!seatOwners.has(pid)) seatOwners.set(pid, []);
            seatOwners.get(pid).push(pl.name);
          });
        });
      }
      const tablePerkIds = new Set([...myPerkIds, ...seatOwners.keys()]);
      if (ui.perkFilter === 'table' && tablePerkIds.size === 0) ui.perkFilter = 'all';

      const buildPerkCardsHtml = () => {
        const q = (ui.perkQuery || '').trim().toLowerCase();
        if (ui.perkFilter === 'combos') {
          const list = DUOS.filter((d) => !q || [d.name, d.desc, ...d.perks.map((x) => PERKS[x].name)].join(' ').toLowerCase().includes(q));
          return list.map((d) => `
            <div class="perk-index-card">
              <div class="perk-index-head"><span class="perk-index-name">${escapeHtml(d.name)}</span></div>
              <div class="perk-index-tags">${d.perks.map((x) => `<span class="perk-pair">${perkIcon(x)}${escapeHtml(PERKS[x].name)}</span>`).join('')}</div>
              <div class="perk-index-desc">${escapeHtml(d.desc)}</div>
            </div>`).join('') || '<div class="perk-index-empty">No combos match.</div>';
        }
        const school = SCHOOLS[ui.perkFilter];
        const intro = school
          ? `<div class="school-card" style="--school:${school.color}"><div><strong>2 ${school.name} perks:</strong> ${escapeHtml(school.two)}</div><div><strong>4 ${school.name} perks (Gauntlet only):</strong> ${escapeHtml(school.four)}</div></div>`
          : ui.perkFilter === 'all' && !q ? '<div class="school-card" style="--school:var(--gold)"><strong>Recharge</strong> adds one use to the active with the fewest uses left (max 3). Ties go to the first slot. Passives and cards marked “No recharge” are skipped.</div>' : '';
        const filtered = allPerks.filter((p) => {
          if (ui.perkFilter === 'table' && !tablePerkIds.has(p.id)) return false;
          if (school && p.school !== ui.perkFilter) return false;
          if (!q) return true;
          return p.name.toLowerCase().includes(q)
            || ENGINE.describe(p.id).toLowerCase().includes(q)
            || SCHOOLS[p.school].name.toLowerCase().includes(q)
            || p.kind.toLowerCase().includes(q);
        });
        filtered.sort((a, b) => {
          const aScore = (myPerkIds.has(a.id) ? 2 : 0) + (seatOwners.has(a.id) ? 1 : 0);
          const bScore = (myPerkIds.has(b.id) ? 2 : 0) + (seatOwners.has(b.id) ? 1 : 0);
          return bScore - aScore;
        });
        if (!filtered.length) {
          return `<div class="perk-index-empty">No perks match "${escapeHtml(ui.perkQuery)}".</div>`;
        }
        return intro + filtered.map((p) => {
          const isEq = myPerkIds.has(p.id);
          const owners = seatOwners.get(p.id) || [];
          const seen = (acct.seenPerks || []).includes(p.id);
          return `
            <div class="perk-index-card" style="--school:${SCHOOLS[p.school].color}"><div class="perk-index-row ${isEq ? 'is-equipped' : ''}">
              <div class="perk-index-head">
                <span class="perk-index-name">${perkIcon(p.id)}${escapeHtml(p.name)}</span>
                ${schoolTag(p.school)}
              </div>
              <div class="perk-index-tags">
                <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${kindText(p.id, false)}</span>
                ${isEq ? `<span class="perk-tag perk-tag-equipped">Equipped</span>` : ''}
                ${owners.length ? `<span class="perk-tag perk-tag-table">On ${escapeHtml(owners.join(', '))}</span>` : ''}
                ${!isEq && seen ? `<span class="perk-tag perk-tag-seen">Drafted</span>` : ''}
              </div>
              <div class="perk-index-desc">${escapeHtml(ENGINE.describe(p.id))}</div>
              <div class="perk-index-forged">${forgedTag} ${p.kind === 'active' ? `${p.n[1]} uses a round.` : escapeHtml(ENGINE.describe(p.id, true))}</div>
              ${DUOS.filter((d) => d.perks.includes(p.id)).map((d) => `<div class="draft-link">${comboTag(d)} with ${escapeHtml(PERKS[d.perks.find((x) => x !== p.id)].name)}: ${escapeHtml(d.desc)}</div>`).join('')}
            </div></div>`;
        }).join('') + '<p class="muted-xs icon-credit">Perk icons by Lorc, Delapouite and others at <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a>, CC BY 3.0.</p>';
      };

      el.profileTabBody.innerHTML = `
        <div class="perk-index-controls">
          <div class="filter-row">
            <span class="field-label">Perks (${allPerks.length} total · ${(acct.seenPerks || []).length}/${allPerks.length} drafted)</span>
          </div>
          <input id="perk-search" class="perk-search" type="search" value="${escapeHtml(ui.perkQuery)}" placeholder="Search perks (e.g. coin, ceiling, skip)..." aria-label="Search perks" />
          <div class="filter-pills is-wrap">
            <button type="button" class="mini-seg ${ui.perkFilter === 'all' ? 'is-active' : ''}" data-pfilter="all">All (${allPerks.length})</button>
            ${tablePerkIds.size ? `<button type="button" class="mini-seg ${ui.perkFilter === 'table' ? 'is-active' : ''}" data-pfilter="table">At Table (${tablePerkIds.size})</button>` : ''}
            <button type="button" class="mini-seg ${ui.perkFilter === 'combos' ? 'is-active' : ''}" data-pfilter="combos">Combos (${DUOS.length})</button>
            ${Object.keys(SCHOOLS).map((k) => `<button type="button" class="mini-seg ${ui.perkFilter === k ? 'is-active' : ''}" data-pfilter="${k}">${icon('s_' + k)}${SCHOOLS[k].name}</button>`).join('')}
          </div>
        </div>
        <div id="perk-index-list" class="perk-index-list">${buildPerkCardsHtml()}</div>`;

      const searchEl = $('perk-search');
      const listEl = $('perk-index-list');
      if (searchEl && listEl) {
        searchEl.addEventListener('input', () => {
          ui.perkQuery = searchEl.value;
          listEl.innerHTML = buildPerkCardsHtml();
        });
      }
      el.profileTabBody.querySelectorAll('[data-pfilter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ui.perkFilter = btn.dataset.pfilter;
          renderProfileModal();
        });
      });
    } else if (tab === 'shop') {
      renderShopTab(acct);
    } else if (tab === 'cards') {
      const visible = Object.values(CALLING_CARDS).filter((c) => !c.exclusive || acct.unlockedCards.includes(c.id));
      renderCollection('cards', {
        label: 'Backgrounds', noun: 'backgrounds', wrapClass: 'coll-bg-grid',
        items: visible.map((c, i) => ({
          id: c.id, raw: c, order: i, rarity: c.rarity, source: cosmeticSource(c),
          owned: acct.unlockedCards.includes(c.id), equipped: acct.equippedCard === c.id,
          text: `${c.name} ${c.hint || ''}`.toLowerCase()
        })),
        renderItem: (it) => {
          const c = it.raw;
          return `
            <button type="button" class="cc-picker-item coll-bg frame-${c.rarity} rar-${c.rarity} ${it.equipped ? 'is-equipped' : ''}" data-equip="${c.id}" ${!it.owned ? 'disabled' : ''} aria-pressed="${it.equipped}" title="${escapeHtml(it.owned ? c.name : (c.hint || c.name))}">
              <div class="cc-bg" aria-hidden="true">${cardBgHtml(c)}</div>
              <div class="cc-scrim" aria-hidden="true"></div>
              <div class="cc-picker-meta">
                <strong class="coll-name" style="color:var(--rarity-${c.rarity})">${escapeHtml(c.name)}</strong>
                <span class="coll-status">${it.equipped ? 'Equipped' : it.owned ? RARITY_LABEL[c.rarity] : escapeHtml(lockedText(c))}</span>
              </div>
            </button>`;
        },
        onEquip: (id) => { acct.equippedCard = id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount(); }
      });
    } else if (tab === 'emblems') {
      const visible = Object.entries(EMBLEMS).filter(([id, e]) => !e.exclusive || acct.unlockedEmblems.includes(id));
      renderCollection('emblems', {
        label: 'Emblems', noun: 'emblems', wrapClass: 'coll-grid',
        items: visible.map(([id, e], i) => ({
          id, raw: e, order: i, rarity: e.rarity, source: cosmeticSource(e),
          owned: acct.unlockedEmblems.includes(id), equipped: acct.equippedEmblem === id,
          text: `${e.name} ${e.hint || ''}`.toLowerCase()
        })),
        renderItem: (it) => `
          <button type="button" class="grid-card coll-tile rar-${it.rarity} ${it.equipped ? 'is-equipped' : ''}" data-equip="${it.id}" ${!it.owned ? 'disabled' : ''} aria-pressed="${it.equipped}" title="${escapeHtml(it.raw.hint || it.raw.name)}">
            <span class="grid-emb">${emblemHtml(it.raw, it.id)}</span>
            <span class="coll-name" style="color:var(--rarity-${it.rarity})">${escapeHtml(it.raw.name)}</span>
            <span class="coll-status muted-xs">${it.equipped ? 'Equipped' : it.owned ? 'Equip' : escapeHtml(lockedText(it.raw))}</span>
          </button>`,
        onEquip: (id) => { acct.equippedEmblem = id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount(); }
      });
    } else if (tab === 'borders') {
      const visible = FRAMES.filter((f) => !f.exclusive || acct.unlockedFrames.includes(f.id));
      renderCollection('borders', {
        label: 'Borders', noun: 'borders', wrapClass: 'coll-grid coll-grid-wide',
        items: visible.map((f, i) => ({
          id: f.id, raw: f, order: i, rarity: f.rarity, source: cosmeticSource(f),
          owned: acct.unlockedFrames.includes(f.id), equipped: acct.equippedFrame === f.id,
          text: `${f.name} ${f.hint || ''}`.toLowerCase()
        })),
        renderItem: (it) => `
          <button type="button" class="grid-card coll-tile rar-${it.rarity} ${ART?.borderClasses(it.id) ? '' : `frame-${it.id}`} equip-frame ${it.equipped ? 'is-equipped' : ''}" data-equip="${it.id}" ${!it.owned ? 'disabled' : ''} aria-pressed="${it.equipped}" title="${escapeHtml(it.raw.hint || it.raw.name)}">
            ${frameSwatch(it.id)}
            <span class="coll-name" style="color:var(--rarity-${it.rarity})">${escapeHtml(it.raw.name)}</span>
            <span class="coll-status muted-xs">${it.equipped ? 'Equipped' : it.owned ? 'Equip' : escapeHtml(lockedText(it.raw))}</span>
          </button>`,
        onEquip: (id) => { acct.equippedFrame = id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount(); }
      });
    } else if (tab === 'titles') {
      const visible = TITLES.filter((t) => !t.exclusive || acct.unlockedTitles.includes(t.id));
      renderCollection('titles', {
        label: 'Titles', noun: 'titles', wrapClass: 'cosmetic-list', search: true, searchHint: 'Search titles or how to earn them',
        items: visible.map((t, i) => ({
          id: t.id, raw: t, order: i, rarity: t.rarity, source: cosmeticSource(t),
          owned: acct.unlockedTitles.includes(t.id), equipped: acct.equippedTitle === t.id,
          text: `${t.format(acct.name)} ${t.label || ''} ${t.hint || ''}`.toLowerCase()
        })),
        renderItem: (it) => {
          const t = it.raw;
          return `
            <div class="cosmetic-item coll-title rar-${t.rarity} ${it.equipped ? 'is-equipped' : ''} ${!it.owned ? 'is-locked' : ''}">
              <div>
                <strong ${!ART || t.exclusive || t.id === 'none' ? (t.id === 'creator' ? 'class="gm-title"' : '') : titleAttributes(t, 'cosmetic-title-sample')}>${escapeHtml(t.format(acct.name))}</strong>
                <span class="title-rarity-pill" style="color:var(--rarity-${t.rarity})">${t.rarity}</span>
                <div class="muted-xs">${escapeHtml(t.hint)}</div>
              </div>
              ${it.owned ? `<button type="button" class="${it.equipped ? 'chip is-active' : 'ghost-btn'} equip-title" data-equip="${t.id}" aria-pressed="${it.equipped}">${it.equipped ? 'Equipped' : 'Equip'}</button>` : `<span class="muted-xs">${t.price ? formatGold(t.price) : 'Locked'}</span>`}
            </div>`;
        },
        onEquip: (id) => { acct.equippedTitle = id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount(); }
      });
    } else if (tab === 'achievements') {
      renderAchievementsTab(acct);
    } else if (tab === 'stats') {
      renderStatsTab(acct);
    } else if (tab === 'rivals') {
      if (window.DR_RIVALS) DR_RIVALS.render(el.profileTabBody, acct, ui.rivalFocus, escapeHtml, formatGold);
      else el.profileTabBody.textContent = 'Rivals could not load. Refresh to try again.';
    } else if (tab === 'settings') {
      renderSettingsTab();
    } else {
      renderAccountTab(acct);
    }
  }

  function achievementProgress(acct, id) {
    const nonMeta = acct.achievements.filter((x) => !['collector', 'grand_collector', 'archivist'].includes(x)).length;
    const map = {
      first_blood: [acct.wins, 1],
      wins_10: [acct.wins, 10],
      gladiator_wins: [acct.wins, 25],
      warlord_wins: [acct.wins, 50],
      wins_100: [acct.wins, 100],
      wins_250: [acct.wins, 250],
      tavern_regular: [acct.roundsPlayed, 25],
      rounds_100: [acct.roundsPlayed, 100],
      rounds_250: [acct.roundsPlayed, 250],
      hat_trick: [acct.bestStreak || 0, 3],
      scarab_streak: [acct.bestStreak || 0, 5],
      streak_7: [acct.bestStreak || 0, 7],
      streak_10: [acct.bestStreak || 0, 10],
      roguelike_victor: [acct.perkWins || 0, 10],
      spellweaver: [acct.perksCast || 0, 25],
      master_perks: [acct.perksCast || 0, 100],
      perks_250: [acct.perksCast || 0, 250],
      perks_500: [acct.perksCast || 0, 500],
      seen_32: [(acct.seenPerks || []).length, 32],
      seen_64: [(acct.seenPerks || []).length, 64],
      reroll_15: [acct.rerollsUsed || 0, 15],
      dancing_death: [acct.clutchRolls || 0, 5],
      against_odds: [acct.lowSurvivals || 0, 15],
      bubble_hearth: [acct.savesTriggered || 0, 10],
      curse_of_1: [acct.highCurses || 0, 3],
      titan_patience: [acct.marathonWins || 0, 5],
      ice_cold: [acct.iceBlockWins || 0, 10],
      cutpurse: [acct.pickPocketCasts || 0, 10],
      silent_assassin: [acct.counterspellWins || 0, 5],
      trickster: [acct.tricksterCasts || 0, 15],
      emergency_save: [acct.emergencyWins || 0, 5],
      blood_win: [acct.bloodlustWins || 0, 5],
      far_seeker: [acct.farSightWins || 0, 5],
      openers_edge: [acct.openerWins || 0, 5],
      high_stakes: [acct.highStakesWins || 0, 5],
      double_5: [acct.doubleWins || 0, 5],
      pvp_10: [acct.pvpWins || 0, 10],
      pvp_25: [acct.pvpWins || 0, 25],
      pvp_50: [acct.pvpWins || 0, 50],
      jungle_survivor: [acct.pvp3Wins || 0, 5],
      high_roller: [acct.goldEarned || 0, 25000, 'g'],
      gold_100k: [acct.goldEarned || 0, 100000, 'g'],
      gold_350k: [acct.goldEarned || 0, 350000, 'g'],
      gold_1m: [acct.goldEarned || 0, 1000000, 'g'],
      shop_25k: [acct.goldSpent || 0, 25000, 'g'],
      bosses_5: [acct.bossesSlain || 0, 5],
      bosses_15: [acct.bossesSlain || 0, 15],
      bosses_50: [acct.bossesSlain || 0, 50],
      bosses_150: [acct.bossesSlain || 0, 150],
      gauntlet_5: [acct.gauntletClears || 0, 5],
      gauntlet_10: [acct.gauntletClears || 0, 10],
      gauntlet_25: [acct.gauntletClears || 0, 25],
      lichking_10: [acct.lichKills || 0, 10],
      daily_clears_5: [acct.dailyClears || 0, 5],
      level_50: [acct.level || 1, 50],
      collector: [nonMeta, 15],
      grand_collector: [nonMeta, 30],
      archivist: [nonMeta, 50]
    };
    const row = map[id];
    if (!row) return null;
    const [rawCur, max, unit = ''] = row;
    const cur = Math.min(max, Math.max(0, rawCur || 0));
    const pct = Math.min(100, Math.round((cur / max) * 100));
    const fmt = (n) => (unit === 'g' ? formatGold(n) : formatNum(n));
    return { cur, max, pct, label: `${fmt(cur)} / ${fmt(max)}` };
  }

  function renderAchievementsTab(acct) {
    const onlyUnlocked = ui.collectionFilter === 'unlocked';
    const closest = !onlyUnlocked
      ? ACHIEVEMENTS
          .filter((a) => !acct.achievements.includes(a.id))
          .map((a) => ({ a, prog: achievementProgress(acct, a.id) }))
          .filter((x) => x.prog && x.prog.pct < 100)
          .sort((x, y) => y.prog.pct - x.prog.pct || x.prog.max - y.prog.max)
          .slice(0, 3)
      : [];

    const closestHtml = closest.length ? `
      <div class="ach-closest">
        <div class="field-label">Closest to Unlock</div>
        <div class="ach-closest-list">${closest.map(({ a, prog }) => `
          <div class="ach-closest-card">
            <div class="ach-closest-top">
              <strong>${escapeHtml(a.name)}</strong>
              <span class="mono-num gold-text">${prog.pct}%</span>
            </div>
            <div class="ach-prog-bar"><div class="ach-prog-fill" style="width:${prog.pct}%"></div></div>
            <div class="ach-closest-sub">
              <span class="mono-num muted-xs">${prog.label}</span>
              <span class="muted-xs" style="color:var(--rarity-${a.tier || 'common'})">${escapeHtml(a.reward)}</span>
            </div>
          </div>`).join('')}</div>
      </div>` : '';

    const cats = achievementCategories();
    renderCollection('achievements', {
      label: 'Achievements', noun: 'achievements', wrapClass: 'cosmetic-list', search: true,
      searchHint: 'Search achievements or rewards', ownedFirst: false, topHtml: closestHtml,
      sectionsBy: { order: cats.order, key: (it) => cats.byId[it.id] },
      items: ACHIEVEMENTS.map((a, i) => ({
        id: a.id, raw: a, order: i, owned: acct.achievements.includes(a.id), equipped: false,
        text: `${a.name} ${a.desc} ${a.reward}`.toLowerCase()
      })),
      renderItem: (it) => {
        const a = it.raw, done = it.owned;
        const prog = !done ? achievementProgress(acct, a.id) : null;
        return `
          <div class="ach-item ${done ? 'is-unlocked' : ''}">
            <div class="ach-body">
              <strong>${done ? icon('trophy', 'inline') + ' ' : ''}${escapeHtml(a.name)}</strong>
              <div class="muted-xs">${escapeHtml(a.desc)}</div>
              <div class="muted-xs ach-reward" style="color:var(--rarity-${a.tier || 'common'})" title="${a.tier ? `${a.tier[0].toUpperCase()}${a.tier.slice(1)} rewards` : ''}">${escapeHtml(a.reward)}</div>
              ${prog ? `<div class="ach-prog"><div class="ach-prog-bar"><div class="ach-prog-fill" style="width:${prog.pct}%"></div></div><span class="ach-prog-text mono-num">${prog.label}</span></div>` : ''}
            </div>
            <span class="ach-pts">${a.pts}</span>
          </div>`;
      }
    });
  }

  function renderStatsTab(acct) {
    const totalGames = (acct.wins || 0) + (acct.losses || 0);
    const wr = totalGames > 0 ? `${((acct.wins / totalGames) * 100).toFixed(1)}%` : '—';
    const netGold = (acct.goldEarned || 0) - (acct.goldSpent || 0);
    const ts = acct.tierStats || normalizeTierStats(null);
    const tierRows = [
      ['normal', 'Normal (5)'],
      ['hard', 'Hard (7)'],
      ['expert', 'Expert (9)'],
      ['titan', 'Titan (11)'],
      ['daily', 'Daily (7)']
    ];
    const topPerks = Object.entries(acct.perkDraftCounts || {})
      .filter(([id]) => Boolean(PERKS[id]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const runs = acct.recentRuns || [];

    const milestoneHtml = LEVEL_MILESTONES.map((m) => {
      const done = acct.level >= m.lv;
      const next = !done && LEVEL_MILESTONES.find((x) => acct.level < x.lv)?.lv === m.lv;
      return `
        <div class="ms-chip ${done ? 'is-done' : next ? 'is-next' : ''}">
          <div class="ms-lv mono-num">Lv ${m.lv}</div>
          <div class="ms-reward">${escapeHtml(m.label)}</div>
        </div>`;
    }).join('');

    el.profileTabBody.innerHTML = `
      <section class="stats-section">
        <div class="stats-head">
          <span class="field-label">Career Overview</span>
          <span class="mono-num muted-xs">${levelBadgeText(acct.level, acct.paragon)} · ${achievementPoints(acct)} pts</span>
        </div>
        <div class="stats-grid">
          <div class="stat-tile"><span class="stat-k">Win Rate</span><strong class="stat-v mono-num">${wr}</strong><span class="stat-s mono-num">${acct.wins}W–${acct.losses}L</span></div>
          <div class="stat-tile"><span class="stat-k">Best Streak</span><strong class="stat-v mono-num">${acct.bestStreak || 0}</strong><span class="stat-s">Current: ${acct.winStreak || 0}</span></div>
          <div class="stat-tile"><span class="stat-k">Daily Streak</span><strong class="stat-v mono-num">${acct.bountyStreak || 0}d</strong><span class="stat-s">${acct.dailyClears || 0} daily clears</span></div>
          <div class="stat-tile"><span class="stat-k">Gold Earned</span><strong class="stat-v mono-num gold-text">${formatGold(acct.goldEarned || 0)}</strong><span class="stat-s">Spent: ${formatGold(acct.goldSpent || 0)}</span></div>
          <div class="stat-tile"><span class="stat-k">Bosses Slain</span><strong class="stat-v mono-num">${formatNum(acct.bossesSlain || 0)}</strong><span class="stat-s">${acct.gauntletClears || 0} full clears</span></div>
          <div class="stat-tile"><span class="stat-k">Perks Seen</span><strong class="stat-v mono-num">${(acct.seenPerks || []).length}/64</strong><span class="stat-s">${formatNum(acct.perksCast || 0)} casts</span></div>
        </div>
      </section>

      <section class="stats-section">
        <div class="stats-head">
          <span class="field-label">Level Milestones &amp; Paragon</span>
          <span class="muted-xs">Every level pays Lv × 150g · Past Lv 50: +10,000g / Paragon</span>
        </div>
        <div class="milestone-grid">
          ${milestoneHtml}
          <div class="ms-chip is-paragon ${acct.paragon > 0 ? 'is-done' : ''}">
            <div class="ms-lv mono-num">Paragon ${acct.paragon || 0}</div>
            <div class="ms-reward">+10,000g Chest every 7,500 XP past Lv 50</div>
          </div>
        </div>
      </section>

      <section class="stats-section">
        <span class="field-label">Gauntlet Record by Tier</span>
        <div class="tier-stats-list">
          ${tierRows.map(([k, lbl]) => {
            const s = ts[k] || { a: 0, c: 0 };
            const rate = s.a > 0 ? `${Math.round((s.c / s.a) * 100)}%` : '—';
            return `<div class="tier-stat-row"><span>${lbl}</span><span class="mono-num">${s.c} / ${s.a} clears <span class="muted-xs">(${rate})</span></span></div>`;
          }).join('')}
        </div>
      </section>

      <section class="stats-section">
        <span class="field-label">Most-Drafted Perks</span>
        ${topPerks.length ? `<div class="top-perks-list">${topPerks.map(([id, cnt]) => `
          <div class="top-perk-row">
            <span class="top-perk-name">${perkIcon(id)}<strong>${escapeHtml(PERKS[id].name)}</strong>${schoolTag(PERKS[id].school)}</span>
            <span class="mono-num muted-xs">${cnt}×</span>
          </div>`).join('')}</div>` : '<p class="muted-xs">Draft perks in Gauntlet or PvP to track your favorites.</p>'}
      </section>

      <section class="stats-section">
        <span class="field-label">Recent Runs &amp; Matches (${runs.length})</span>
        ${runs.length ? `<div class="run-log-list">${runs.map((r, idx) => `
          <div class="run-log-item ${r.cleared ? 'is-win' : 'is-loss'}">
            <div class="run-log-main">
              <strong>${escapeHtml(r.label || 'Match')}</strong>
              <span class="muted-xs mono-num">${r.mode === 'gauntlet' ? (r.cleared ? `Cleared ${r.total}/${r.total}` : `Boss ${r.stage}/${r.total}`) : (r.cleared ? 'Victory' : 'Defeat')} · ${escapeHtml(r.date || '')}</span>
            </div>
            <div class="run-log-right">
              ${r.shareText ? `<button type="button" class="ghost-btn run-share-btn" data-share-run="${idx}">Share</button>` : ''}
              <span class="run-log-net mono-num ${(r.net || 0) >= 0 ? 'gold-text' : 'loss-text'}">${(r.net || 0) === 0 && r.tier === 'daily' ? '0g' : `${(r.net || 0) >= 0 ? '+' : ''}${formatGold(r.net || 0)}`}</span>
            </div>
          </div>`).join('')}</div>` : '<p class="muted-xs">Finish a match or Gauntlet run to build your match history.</p>'}
      </section>`;

    el.profileTabBody.querySelectorAll('[data-share-run]').forEach((btn) => btn.addEventListener('click', () => {
      const r = runs[Number(btn.dataset.shareRun)];
      if (r && r.shareText) copyShareText(r.shareText, r.date || gameDay());
    }));
  }

  function renderShopTab(acct) {
    const inActiveRound = Boolean(room && room.round.active && !room.round.finished);
    const achById = (id) => ACHIEVEMENTS.find((a) => a.id === id);
    const catalog = [
      ...FRAMES.filter((f) => f.price > 0 && !f.exclusive).map((f) => ({ kind: 'frames', kindLabel: 'Border', id: f.id, name: f.name, rarity: f.rarity, price: f.price, reqAch: f.reqAch || null, raw: f })),
      ...Object.values(CALLING_CARDS).filter((c) => c.price > 0 && !c.exclusive).map((c) => ({ kind: 'cards', kindLabel: 'Background', id: c.id, name: c.name, rarity: c.rarity, price: c.price, reqAch: c.reqAch || null, raw: c })),
      ...Object.entries(EMBLEMS).filter(([, e]) => e.price > 0 && !e.exclusive).map(([id, e]) => ({ kind: 'emblems', kindLabel: 'Emblem', id, name: e.name, rarity: e.rarity, price: e.price, reqAch: e.reqAch || null, raw: e })),
      ...TITLES.filter((t) => t.price > 0 && !t.exclusive).map((t) => ({ kind: 'titles', kindLabel: 'Title', id: t.id, name: t.label, rarity: t.rarity, price: t.price, reqAch: t.reqAch || null, raw: t }))
    ];
    catalog.sort((a, b) => a.price - b.price || a.kind.localeCompare(b.kind));

    const ownedOf = (item) => {
      if (item.kind === 'frames') return acct.unlockedFrames.includes(item.id);
      if (item.kind === 'cards') return acct.unlockedCards.includes(item.id);
      if (item.kind === 'emblems') return acct.unlockedEmblems.includes(item.id);
      return acct.unlockedTitles.includes(item.id);
    };
    const equippedOf = (item) => {
      if (item.kind === 'frames') return acct.equippedFrame === item.id;
      if (item.kind === 'cards') return acct.equippedCard === item.id;
      if (item.kind === 'emblems') return acct.equippedEmblem === item.id;
      return acct.equippedTitle === item.id;
    };

    const ownedCount = catalog.filter(ownedOf).length;
    const vendorCount = catalog.filter((x) => Boolean(x.reqAch)).length;
    const filters = [
      ['all', `All (${catalog.length})`],
      ['frames', 'Borders'],
      ['cards', 'Backgrounds'],
      ['emblems', 'Emblems'],
      ['titles', 'Titles'],
      ['vendor', `Vendor (${vendorCount})`]
    ];
    const shown = catalog.filter((x) => {
      if (ui.shopFilter === 'all') return true;
      if (ui.shopFilter === 'vendor') return Boolean(x.reqAch);
      return x.kind === ui.shopFilter;
    });

    const previewHtml = (item) => {
      if (item.kind === 'frames') return `<div class="shop-preview shop-preview-frame">${frameSwatch(item.id)}</div>`;
      if (item.kind === 'cards') return `<div class="shop-preview shop-preview-card frame-${item.rarity}"><div class="cc-bg" aria-hidden="true">${cardBgHtml(item.raw)}</div><div class="cc-scrim" aria-hidden="true"></div></div>`;
      if (item.kind === 'emblems') return `<div class="shop-preview shop-preview-emb"><span class="grid-emb">${emblemHtml(item.raw, item.id)}</span></div>`;
      return `<div ${titleAttributes(item.raw, 'shop-preview shop-preview-title')}>${escapeHtml(item.raw.format(acct.name))}</div>`;
    };

    el.profileTabBody.innerHTML = `
      <div class="shop-banner">
        <div>
          <strong>Azeroth Cosmetic Vault</strong>
          <div class="muted-xs">Cosmetics only · ${ownedCount}/${catalog.length} owned</div>
        </div>
      </div>
      ${inActiveRound ? '<div class="shop-locked-note">Gold Shop purchases are closed during an active round — finish your roll first.</div>' : ''}
      <div class="filter-pills is-wrap">
        ${filters.map(([k, lbl]) => `<button type="button" class="mini-seg ${ui.shopFilter === k ? 'is-active' : ''}" data-sfilter="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="shop-list">${shown.map((item) => {
        const owned = ownedOf(item);
        const eq = equippedOf(item);
        const reqObj = item.reqAch ? achById(item.reqAch) : null;
        const reqMet = !item.reqAch || acct.achievements.includes(item.reqAch);
        const canAfford = acct.gold >= item.price;
        const canBuy = !owned && !inActiveRound && reqMet && canAfford;

        let actionHtml;
        if (eq) actionHtml = `<button type="button" class="chip is-active" disabled>Equipped</button>`;
        else if (owned) actionHtml = `<button type="button" class="ghost-btn shop-equip-btn" data-kind="${item.kind}" data-id="${item.id}">Equip</button>`;
        else if (!reqMet) actionHtml = `<button type="button" class="shop-price-btn is-locked" disabled>Locked · ${formatGold(item.price)}</button>`;
        else if (inActiveRound) actionHtml = `<button type="button" class="shop-price-btn is-locked" disabled>In Round</button>`;
        else actionHtml = `<button type="button" class="shop-price-btn ${canBuy ? 'can-buy' : 'is-poor'}" data-buy-kind="${item.kind}" data-buy-id="${item.id}" ${canBuy ? '' : 'disabled'}>${canBuy ? 'Buy · ' : ''}${formatGold(item.price)}</button>`;

        return `
          <div class="shop-card rar-${item.rarity} ${owned ? 'is-owned' : ''} ${item.reqAch ? 'is-vendor' : ''}">
            ${previewHtml(item)}
            <div class="shop-info">
              <div class="shop-name-row">
                <strong>${escapeHtml(item.name)}</strong>
                <span class="title-rarity-pill" style="color:var(--rarity-${item.rarity})">${item.rarity}</span>
              </div>
              <div class="shop-meta-row">
                <span class="shop-kind-tag">${item.kindLabel}</span>
                ${reqObj ? `<span class="shop-req-pill ${reqMet ? 'is-met' : ''}">${reqMet ? 'Earned' : 'Needs'}: ${escapeHtml(reqObj.name)}</span>` : ''}
              </div>
            </div>
            <div class="shop-action">${actionHtml}</div>
          </div>`;
      }).join('')}</div>`;

    el.profileTabBody.querySelectorAll('[data-sfilter]').forEach((b) => b.addEventListener('click', () => {
      ui.shopFilter = b.dataset.sfilter;
      renderProfileModal();
    }));

    el.profileTabBody.querySelectorAll('.shop-equip-btn').forEach((b) => b.addEventListener('click', () => {
      const { kind, id } = b.dataset;
      if (kind === 'frames') acct.equippedFrame = id;
      else if (kind === 'cards') acct.equippedCard = id;
      else if (kind === 'emblems') acct.equippedEmblem = id;
      else if (kind === 'titles') acct.equippedTitle = id;
      saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
    }));

    el.profileTabBody.querySelectorAll('[data-buy-id]').forEach((b) => b.addEventListener('click', () => {
      const stillInRound = Boolean(room && room.round.active && !room.round.finished);
      if (stillInRound) return;
      const item = catalog.find((x) => x.kind === b.dataset.buyKind && x.id === b.dataset.buyId);
      if (!item || ownedOf(item) || acct.gold < item.price) return;
      if (item.reqAch && !acct.achievements.includes(item.reqAch)) return;
      acct.gold -= item.price;
      acct.goldSpent = (acct.goldSpent || 0) + item.price;
      grantUnlocks(acct, { [item.kind]: [item.id] });
      if (!acct.purchased[item.kind].includes(item.id)) acct.purchased[item.kind].push(item.id);
      if (item.kind === 'frames') acct.equippedFrame = item.id;
      else if (item.kind === 'cards') acct.equippedCard = item.id;
      else if (item.kind === 'emblems') acct.equippedEmblem = item.id;
      else if (item.kind === 'titles') acct.equippedTitle = item.id;
      evaluateMilestones(acct);
      saveAccounts(); syncProfileToRoom(); renderTopbarAccount();
      if (!el.viewLobby.hidden) renderTierPicker();
      renderProfileModal();
      showToast('Gold Shop', item.name, `Purchased for ${formatGold(item.price)} & equipped!`);
    }));
  }

  function renderSettingsTab() {
    const slider = (key, label) => `
      <label class="pref-row">
        <span>${label}</span>
        <input type="range" min="0" max="100" value="${prefs[key]}" data-volume="${key}">
        <output>${prefs[key]}%</output>
      </label>`;
    const toggle = (key, label, hint) => `
      <label class="pref-row">
        <span>${label}<small>${hint}</small></span>
        <input type="checkbox" role="switch" data-setting="${key}" ${prefs[key] ? 'checked' : ''}>
      </label>`;
    el.profileTabBody.innerHTML = `
      <section class="acct-section preferences">
        <h3>Appearance</h3>
        <label class="field">
          <span class="field-label">Motion</span>
          <select id="preview-motion" aria-describedby="preview-motion-detail">
            ${[['device', 'Device'], ['on', 'On'], ['off', 'Off']].map(([value, label]) =>
              `<option value="${value}"${motionMode === value ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        <p class="mode-desc" id="preview-motion-detail" role="status">${motionDescription()}</p>
        <label class="field">
          <span class="field-label">Dice Style</span>
          <select id="preview-dice-style" aria-describedby="dice-style-detail">
            <option value="animated"${personalDice3d() ? ' selected' : ''}>Animated 3D</option>
            <option value="classic"${personalDice3d() ? '' : ' selected'}>Classic numbers</option>
          </select>
        </label>
        <p class="mode-desc" id="dice-style-detail">${diceStyleDescription()}</p>
      </section>
      <section class="acct-section preferences">
        <h3>Audio &amp; feedback</h3>
        <button class="chip" id="settings-muted" ${prefs.soundOn ? 'hidden' : ''}>Sound muted · Unmute</button>
        ${slider('effects', 'Sound effects')}
        ${slider('ambience', 'Tavern music')}
        <div class="song-row"><p class="mode-desc"><a id="song-credit" target="_blank" rel="noopener"></a><br>RandomMind · CC0</p>
          <button id="song-next" type="button" class="chip">Next track</button></div>
        ${navigator.vibrate ? toggle('haptics', 'Haptic feedback', 'Vibrate on victory or defeat.') : ''}
      </section>
      <section class="acct-section preferences">
        <h3>Gameplay</h3>
        ${toggle('turnAlerts', 'Turn alerts', 'Chime and mark the browser tab on your online turn.')}
        ${toggle('confirmLeave', 'Confirm before leaving', 'Ask before leaving an active match. Gauntlet saves automatically.')}
      </section>`;
    showSong();
    $('song-next').onclick = skipSong;
    $('settings-muted').onclick = () => el.btnSound.click();
    el.profileTabBody.querySelectorAll('[data-volume]').forEach((input) => {
      input.oninput = () => {
        prefs[input.dataset.volume] = input.valueAsNumber;
        input.nextElementSibling.value = input.value + '%';
        savePrefs(); syncAudio();
      };
      input.onchange = () => { if (input.dataset.volume === 'effects') playTick(520); };
    });
    el.profileTabBody.querySelectorAll('[data-setting]').forEach((input) => {
      input.onchange = () => {
        prefs[input.dataset.setting] = input.checked;
        savePrefs();
        if (input.dataset.setting === 'turnAlerts' && room) renderControlsOnly();
      };
    });
    $('preview-motion').addEventListener('change', (e) => {
      motionMode = validMotionMode(e.target.value);
      try { localStorage.setItem(MOTION_KEY, motionMode); } catch {}
      applyMotionPreference();
    });
    $('preview-dice-style').addEventListener('change', (e) => {
      diceStyle = validDiceStyle(e.target.value);
      try { localStorage.setItem(DICE_STYLE_KEY, diceStyle); } catch {}
      syncDicePresentation();
      if (typeof renderLobbyDiceStyle === 'function') renderLobbyDiceStyle();
    });
  }

  function renderAccountTab(acct) {
    const claimed = Object.keys(CLAIM_REWARDS).filter((k) => acct[k]).map((k) => CLAIM_REWARDS[k].name);
    el.profileTabBody.innerHTML = `
      <section class="acct-section">
        <span class="field-label">Redeem Code</span>
        <form id="redeem-form" class="redeem-row" autocomplete="off">
          <input id="redeem-input" class="perk-search" type="text" maxlength="40" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Enter code" aria-label="Code" />
          <button type="submit" class="cta-sm-btn">Redeem</button>
        </form>
        <p id="redeem-msg" class="muted-xs" role="status">${claimed.length ? `This character holds the 1-of-1 ${claimed.join(' and ')} set${claimed.length > 1 ? 's' : ''}.` : ''}</p>
      </section>
      ${acct.creator ? '<section class="acct-section"><button id="equip-gm" type="button" class="secondary-btn frame-creator">Equip Gamemaster set</button></section>' : ''}
      <section class="acct-section">
        <span class="field-label">Reset Account</span>
        <p class="mode-desc">Clears ${escapeHtml(acct.name)}'s gold, level, record, and unlocks. Name, class, PIN${claimed.length ? ', and 1-of-1 sets' : ''} stay.</p>
        <button type="button" class="ghost-btn" id="acct-reset">Reset Account</button>
      </section>
      ${IS_PREVIEW ? `
      <section class="acct-section">
        <span class="field-label">Preview Sandbox</span>
        <div class="sandbox-grid">
          <button type="button" class="secondary-btn" id="sb-gold">+1,000g &amp; +100 XP</button>
          <button type="button" class="secondary-btn" id="sb-gold-50k">+50,000g (Shop Test)</button>
          <button type="button" class="secondary-btn" id="sb-xp-5k">+5,000 XP (Level / Paragon)</button>
          <button type="button" class="secondary-btn" id="sb-unlock-all">Unlock All (except 1-of-1 sets)</button>
          <button type="button" class="secondary-btn" id="sb-toast">Test Achievement Toast</button>
        </div>
      </section>` : ''}`;

    transfers?.panel(el.profileTabBody,ui.activeAcctKey);
    cloud?.panel(el.profileTabBody,ui.activeAcctKey);
    $('redeem-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await claimCode($('redeem-input').value);
      if (res.ok) renderProfileModal();
      const msg = $('redeem-msg');
      if (msg) { msg.textContent = res.message; msg.className = res.ok ? 'muted-xs' : 'form-error'; }
    });

    $('equip-gm')?.addEventListener('click', () => {
      if (!acct.creator) return;
      equipClaim(acct, CLAIM_REWARDS.creator.unlocks);
      saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      showToast('Gamemaster', 'Set equipped', CLAIM_REWARDS.creator.detail);
    });

    const resetBtn = $('acct-reset');
    let armed = false;
    resetBtn.addEventListener('click', () => {
      if (!armed) {
        armed = true; resetBtn.textContent = 'Tap again to erase progress'; resetBtn.classList.add('is-danger');
        setTimeout(() => { armed = false; resetBtn.textContent = 'Reset Account'; resetBtn.classList.remove('is-danger'); }, 4000);
        return;
      }
      const fresh = createAccountRecord(acct.name, acct.cls, '', 'die', 'goldshire');
      fresh.id = acct.id;
      fresh.pinHash = acct.pinHash; fresh.lastRoundId = acct.lastRoundId; fresh.settledRounds = acct.settledRounds; fresh.onlineResults = acct.onlineResults;
      Object.keys(CLAIM_REWARDS).forEach((k) => {
        if (acct[k]) {
          fresh[k] = true;
          grantUnlocks(fresh, CLAIM_REWARDS[k].unlocks);
        }
      });
      accounts[ui.activeAcctKey] = fresh;
      forgetRun('tier'); forgetRun('daily');
      saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      if (!el.viewLobby.hidden) { renderTierPicker(); renderDailyBoard(); }
    });

    if (!IS_PREVIEW) return;
    $('sb-gold').addEventListener('click', () => { acct.gold += 1000; grantXp(100); saveAccounts(); renderProfileModal(); if (!el.viewLobby.hidden) { renderTierPicker(); renderDailyBoard(); } });
    $('sb-gold-50k').addEventListener('click', () => { acct.gold += 50000; saveAccounts(); renderTopbarAccount(); renderProfileModal(); if (!el.viewLobby.hidden) { renderTierPicker(); renderDailyBoard(); } });
    $('sb-xp-5k').addEventListener('click', () => { grantXp(5000); saveAccounts(); renderProfileModal(); if (!el.viewLobby.hidden) { renderTierPicker(); renderDailyBoard(); } });
    $('sb-unlock-all').addEventListener('click', () => {
      const open = (list) => list.filter((x) => !x.exclusive).map((x) => x.id);
      const withIds = (obj) => Object.entries(obj).map(([id, x]) => ({ ...x, id }));
      grantUnlocks(acct, { cards: open(withIds(CALLING_CARDS)), emblems: open(withIds(EMBLEMS)), titles: open(TITLES), frames: open(FRAMES) });
      acct.tableRewards=DR_TABLE.all.slice();
      acct.seenPerks = Object.keys(PERKS);
      ACHIEVEMENTS.forEach((a) => grantAchievement(acct, a));
      acct.level = Math.max(acct.level, 50);
      acct.tiersCleared = TIER_IDS.length;
      saveAccounts(); renderProfileModal(); renderTopbarAccount();
      if (!el.viewLobby.hidden) { renderTierPicker(); renderDailyBoard(); }
      showToast('Preview sandbox', 'Everything unlocked', 'All dice, tables, cards, emblems, frames, titles & achievements except 1-of-1 sets');
    });
    $('sb-toast').addEventListener('click', () => showAchievementToast(ACHIEVEMENTS.find((a) => !acct.achievements.includes(a.id)) || ACHIEVEMENTS[0]));
  }

  function syncProfileToRoom() {
    if (!room) return;
    const acct = activeAccount(); if (!acct) return;
    const me = ui.mode === 'local' ? room.players[0] : getMySeat() || (ui.mode === 'online' && room.waiting.find((p) => p.id === ui.myPeerId));
    if (me) {
      me.name = acct.name; me.title = acct.equippedTitle; me.emblem = acct.equippedEmblem;
      me.card = acct.equippedCard; me.frame = acct.equippedFrame;
      me.level = acct.level || 1; me.paragon = acct.paragon || 0;
      me.playtester = acct.playtester; me.creator = acct.creator;
      if (ui.mode === 'online') {
        me.bank = acct.gold;
        if (ui.isHost) broadcastState();
        else sendPacket('profile_sync', { ...myPlayerDescriptor(), perks: me.perks });
      }
      renderSeats();
    }
  }

  // --- Views & Auth Preview ---
  function updateSignupPreview() {
    renderCallingCard(el.signupCardPreview, {
      name: el.signupName.value.trim() || 'Thrall',
      cls: el.signupClass.value || 'shaman',
      title: 'none',
      emblem: ui.selectedStarterEmblem,
      card: ui.selectedStarterCard,
      frame: 'common',
      level: 1, paragon: 0
    });
  }

  function renderSavedAccounts() {
    const { order } = deviceChars(), rank = (k) => { const n = order.indexOf(k); return n < 0 ? 99 : n; };
    const list = Object.entries(accounts).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1].level - a[1].level);
    el.savedAccountsList.append(el.formSignin); el.formSignin.hidden = true;
    el.savedAccountsList.querySelectorAll('.saved-item').forEach((x) => x.remove());
    list.forEach(([key, a]) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'saved-item'; btn.setAttribute('aria-label', `Play ${a.name}`);
      const cardBox = document.createElement('div');
      renderCallingCard(cardBox, {
        name: a.name, cls: a.cls, title: a.equippedTitle, emblem: a.equippedEmblem,
        card: a.equippedCard, frame: a.equippedFrame, level: a.level, paragon: a.paragon,
        playtester: a.playtester, creator: a.creator,
        subtitle: formatGold(a.gold),
        tagHtml: `<span class="cc-pill">${a.pinHash ? 'PIN' : 'Play'}</span>`
      });
      btn.appendChild(cardBox);
      const askPin = () => {
        btn.after(el.formSignin); el.formSignin.hidden = false;
        el.signinName.value = key; el.signinPin.value = ''; el.signinError.hidden = true;
        el.signinPin.placeholder = `PIN for ${a.name}`; el.signinPin.focus();
      };
      btn.addEventListener('click', () => {
        if (a.pinHash) { askPin(); return; }
        setActiveAccount(key); showLobbyView();
      });
      el.savedAccountsList.insertBefore(btn, el.formSignin);
      if (list.length === 1 && a.pinHash) askPin();
    });
  }

  // Three faces of one screen: pick a saved character, make a new one, or bring one from another device.
  function setAuthMode(mode) {
    const any = Object.keys(accounts).length > 0;
    if (mode === 'pick' && !any) mode = 'create';
    $('auth-title').textContent = { pick: 'Welcome back', create: 'Create your character', load: 'Load your character' }[mode];
    el.savedAccountsWrap.hidden = mode !== 'pick';
    el.formSignup.hidden = el.signupCardPreview.hidden = mode !== 'create';
    $('auth-load').hidden = mode !== 'load';
    $('btn-auth-back').hidden = mode === 'pick' || (mode === 'create' && !any);
    el.tabSignup.hidden = mode !== 'pick';
    el.tabSignin.hidden = mode === 'load';
    el.signupError.hidden = true;
  }

  function showAuthView() {
    clearJoinAttempt();
    flushRoll(); closeTransport(); forgetHostedRoom(); sessionStorage.removeItem(OPEN_RUN_KEY); room = null; ui.roomCode = null;
    el.viewLobby.hidden = true; el.viewTable.hidden = true; el.viewAuth.hidden = false;
    $('motion-notice').hidden = true;
    el.inviteAuthNote.hidden = !ui.inviteCode;
    if (ui.inviteCode) el.inviteAuthCode.textContent = ui.inviteCode;
    renderTopbarAccount(); renderTopbarRoom(); updateSignupPreview(); renderSavedAccounts(); setAuthMode('pick');
  }

  function showLobbyView() {
    clearJoinAttempt();
    cloud?.changed(ui.activeAcctKey);
    const acct = activeAccount(); if (!acct) { showAuthView(); return; }
    flushRoll(); closeTransport(); forgetHostedRoom(); sessionStorage.removeItem(OPEN_RUN_KEY); room = null; ui.roomCode = null; ui.isHost = false;
    el.viewAuth.hidden = true; el.viewTable.hidden = true; el.viewLobby.hidden = false;
    renderTopbarAccount(); renderTopbarRoom(); renderLobbyDiceStyle();
    const hasInvite = Boolean(ui.inviteCode);
    el.inviteLobbyBanner.hidden = !hasInvite;
    el.lobbyInviteActions.hidden = !hasInvite;
    el.lobbyDefaultActions.hidden = hasInvite;
    if (hasInvite) { el.inviteLobbyCode.textContent = ui.inviteCode; el.btnJoinInvite.textContent = `Join Table ${ui.inviteCode}`; }
    else syncUrl(null);
    maybeShowMotionNotice();
    el.viewLobby.querySelectorAll('.tip-text').forEach((t) => { t.hidden = true; });
    el.viewLobby.querySelectorAll('.tip-btn').forEach((t) => t.setAttribute('aria-expanded', 'false'));
    renderTierPicker();
    renderDailyBoard();
    if (!hasInvite) {
      const unfinishedMode = savedRun('daily') ? 'daily' : savedRun('tier') ? 'gauntlet' : null;
      $('lobby-quick-start').hidden = acct.roundsPlayed > 0 || Boolean(unfinishedMode);
      openMode(unfinishedMode || lobbyMode || 'daily');
    }
    runPendingClaim();
  }

  // Daily, Gauntlet and Multiplayer sit side by side: tap a tab or swipe. Wide screens show all three.
  const modeTabs = [...document.querySelectorAll('.mode-tabs [data-mode]')], modeTrack = $('mode-track'), modePanels = [...modeTrack.children];
  let lobbyMode = null;
  function markMode(mode) {
    lobbyMode = mode;
    modeTabs.forEach((t) => { const on = t.dataset.mode === mode; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    fitMode();
  }
  function fitMode() {
    const panel = modePanels.find((x) => x.dataset.mode === lobbyMode);
    const swipes = modeTrack.scrollWidth > modeTrack.clientWidth + 2;
    modeTrack.style.height = panel && swipes ? `${panel.offsetHeight}px` : '';
  }
  function openMode(mode, smooth = false) {
    const i = modePanels.findIndex((x) => x.dataset.mode === mode);
    markMode(mode);
    const left = modePanels[i].offsetLeft - modePanels[0].offsetLeft, way = Math.sign(left - modeTrack.scrollLeft);
    modeTrack.scrollTo({ left, behavior: 'instant' });
    if (smooth && way && !motionPaused()) modePanels[i].animate([{ transform: `translateX(${way * 28}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 130, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  modeTabs.forEach((t, i) => {
    t.addEventListener('click', () => openMode(t.dataset.mode, true));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
      e.preventDefault(); const next = modeTabs[(i + step + modeTabs.length) % modeTabs.length]; next.focus(); openMode(next.dataset.mode, true);
    });
  });
  // While swiping, the tab changes as soon as the next panel is past halfway.
  let modeFrame = 0;
  modeTrack.addEventListener('scroll', () => {
    if (modeFrame) return;
    modeFrame = requestAnimationFrame(() => {
      modeFrame = 0;
      const w = modeTrack.clientWidth; if (el.viewLobby.hidden || !w || modeTrack.scrollWidth <= w + 2) return;
      const near = modePanels[Math.min(modePanels.length - 1, Math.round(modeTrack.scrollLeft / (w + 12)))];
      if (near.dataset.mode !== lobbyMode) markMode(near.dataset.mode);
    });
  }, { passive: true });
  const modeSize = new ResizeObserver(() => fitMode()); modePanels.forEach((x) => modeSize.observe(x));
  window.addEventListener('resize', () => { if (!el.viewLobby.hidden && lobbyMode) openMode(lobbyMode); });
  // "?" opens one line of help right where it's needed.
  el.viewLobby.addEventListener('click', (e) => {
    const b = e.target.closest('.tip-btn'); if (!b) return;
    const tip = $(b.getAttribute('aria-controls')); tip.hidden = !tip.hidden; b.setAttribute('aria-expanded', String(!tip.hidden));
  });
  // Have every scene ready, so changing tab or difficulty never waits for a picture.
  setTimeout(() => ['darkmoon', 'goldshire', 'frozenthrone', 'obsidian', 'nyalotha', 'celestial'].forEach((c) => { new Image().src = CALLING_CARDS[c].img; }), 600);
  $('table-scene').style.setProperty('--scene', `url("${new URL(CALLING_CARDS.goldshire.img, location.href)}")`);

  function showTableView() {
    hideOutcome();
    el.viewAuth.hidden = true; el.viewLobby.hidden = true; el.viewTable.hidden = false;
    $('motion-notice').hidden = true;
    el.chatLog.innerHTML = ''; ui.lastRollSeq = 0;
    $('roll-announcement').textContent = '';
    el.viewTable.classList.toggle('is-practice', Boolean(room?.practice));
    dice.r?.setLook(...DR_TABLE.equipped(activeAccount()));
    syncDicePresentation(); el.stage.classList.remove('show-number');
    el.wagerDrawer.hidden = true; el.btnToggleWager.setAttribute('aria-expanded', 'false');
    renderTopbarRoom(); renderTopbarAccount();
  }

  function createOnlineRoom() {
    const code = genCode();
    ui.mode = 'online';
    room = makeInitialRoom(code, myPlayerDescriptor(), ui.ruleset);
    room.dice3d = lobbyDice3d();
    showTableView();
    appendLog('system', `Table ${code} created (${ui.ruleset === 'perks' ? 'Perks ON' : 'Classic'}). Tap the code above to ${canShareInvite() ? 'invite friends' : 'copy the invite link'}.`);
    connectOnline(code, true, 0); renderTable();
  }

  function clearJoinAttempt() {
    clearTimeout(relaySearchTimer);
    clearTimeout(joinDeadline);
    joinDeadline = null;
    joinAttempt = null;
    el.joinRecovery.hidden = true;
    el.viewTable.classList.remove('awaiting-join');
  }

  function renderJoinAttempt() {
    const timedOut = joinAttempt.timedOut;
    el.viewTable.classList.add('awaiting-join');
    el.joinRecovery.hidden = false;
    const heading = timedOut ? 'Still waiting for the host' : 'Joining table';
    const status = timedOut
      ? 'The host’s table isn’t answering yet. You’ll join as soon as they open Deathroll again. Check the code if this keeps going.'
      : 'Waiting for a response from the host.';
    if (el.joinRecoveryTitle.textContent !== heading) el.joinRecoveryTitle.textContent = heading;
    if (el.joinRecoveryStatus.textContent !== status) el.joinRecoveryStatus.textContent = status;
    el.btnJoinRetry.hidden = !timedOut;
  }

  function joinOnlineRoom(code, brokerIdx = 0) {
    const clean = sanitizeCode(code);
    if (clean.length < 3) { el.inputJoinCode.focus(); return; }
    clearJoinAttempt();
    const attempt = joinAttempt = { code: clean, brokerIdx, timedOut: false };
    el.joinRecoveryCode.value = clean;
    el.joinCopyStatus.hidden = true;
    el.joinCopyStatus.textContent = '';
    ui.inviteCode = null; room = null; showTableView();
    appendLog('system', `Joining table ${clean}…`);
    joinDeadline = setTimeout(() => {
      if (joinAttempt !== attempt || ui.mode !== 'online' || ui.isHost || ui.roomCode !== clean) return;
      if (room) { clearJoinAttempt(); renderTable(); return; }
      // Keep listening and asking: the host may still be in Messages
      // sending the invite. Only the wording changes after the deadline.
      attempt.timedOut = true;
      renderTable();
    }, JOIN_DEADLINE_MS);
    connectOnline(clean, false, brokerIdx); renderTable();
  }

  function startLocalTable(practice = false) {
    closeTransport(); ui.mode = 'local'; ui.isHost = true; ui.roomCode = null; syncUrl(null);
    room = makeInitialRoom('LOCAL', myPlayerDescriptor('local_1'), practice ? 'classic' : ui.ruleset);
    if (practice) { room.practice = true; room.noWager = true; }
    room.players.push({ id: 'local_2', name: 'Jaina', cls: 'mage', title: 'archmage', emblem: 'star', card: 'dalaran', frame: 'rare', level: 1, paragon: 0, net: 0, perks: [], spentPerks: [] });
    showTableView(); appendLog('system', practice ? 'Classic practice table ready. Same device, no wagers or rewards.' : 'Local 2P table ready.'); renderTable();
  }

  const tierOpen = (tier) => IS_PREVIEW || TIER_IDS.indexOf(tier) <= ((activeAccount() || {}).tiersCleared || 0);
  const TIER_SCENES = {
    normal: ['frozenthrone', 'The Lich King waits at the end.'], hard: ['obsidian', 'Deathwing waits at the end.'],
    expert: ['nyalotha', 'Yogg-Saron waits at the end.'], titan: ['celestial', 'Algalon waits at the end.']
  };
  const factsHtml = (rows) => rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  function renderTierPicker() {
    if (!tierOpen(prefs.tier)) prefs.tier = 'normal';
    const saved = savedRun('tier'), shown = saved ? saved.run.tier : prefs.tier, t = TIERS[shown];
    $('tier-scene').style.setProperty('--scene', `url("${new URL(CALLING_CARDS[TIER_SCENES[shown][0]].img, location.href)}")`);
    $('tip-gauntlet').textContent = `Draft perks between bosses and hold up to 5. ${t.lives === 1 ? 'One second chance' : `${t.lives} second chances`} if you fall.${t.forgeOffer ? ' Titanforged perks are stronger versions, and some bosses have them too.' : ''} Each clear opens the next difficulty.`;
    el.btnEndRun.hidden = !saved;
    el.tierPicker.hidden = Boolean(saved);
    if (saved) {
      const n = saved.run.lives;
      el.tierBlurb.textContent = `${t.name}, boss ${saved.bossNo} of ${saved.run.bosses.length}: ${saved.run.bosses[saved.bossNo - 1].name}`;
      $('tier-facts').innerHTML = factsHtml([['Perks', saved.room.players[0].perks.length], ['Second chances', n], ['Clear reward', formatGold(t.chest || 0)]]);
      el.btnStartGauntlet.disabled = false;
      el.btnStartGauntlet.textContent = 'Continue run';
      wireEndRun(el.btnEndRun, 'tier');
      return;
    }
    el.tierPicker.innerHTML = TIER_IDS.map((id) => `<button type="button" class="seg-btn ${id === shown ? 'is-active' : ''} ${tierOpen(id) ? '' : 'is-locked'}" data-tier="${id}" aria-pressed="${id === shown}" ${tierOpen(id) ? '' : 'aria-disabled="true"'}>${TIERS[id].name}</button>`).join('');
    const entry = t.entry || 0, acct = activeAccount(), canAfford = !entry || (acct && acct.gold >= entry);
    el.tierBlurb.textContent = TIER_SCENES[shown][1];
    $('tier-facts').innerHTML = factsHtml([['Bosses', t.stages], ['Entry', entry ? formatGold(entry) : 'Free'], ['Clear reward', formatGold(t.chest || 0)]]);
    el.btnStartGauntlet.disabled = !canAfford;
    el.btnStartGauntlet.textContent = canAfford ? `Start ${t.name}` : `Need ${formatGold(entry)}`;
    el.tierPicker.querySelectorAll('[data-tier]').forEach((b) => b.addEventListener('click', () => {
      if (!tierOpen(b.dataset.tier)) { el.tierBlurb.textContent = `Clear ${TIERS[TIER_IDS[TIER_IDS.indexOf(b.dataset.tier) - 1]].name} to unlock ${TIERS[b.dataset.tier].name}.`; return; }
      prefs.tier = b.dataset.tier; savePrefs(); renderTierPicker();
    }));
  }

  function startDailyGauntletRun() {
    const acct = activeAccount(); if (!acct) return;
    const today = gameDay();
    const daily = ENGINE.rollDailyGauntlet(today);
    if (!acct.dailyRuns) acct.dailyRuns = {};
    const rec = acct.dailyRuns[today] || { attempts: 0, cleared: false, bestStage: 0, deaths: 0 };
    const fee = rec.attempts === 0 ? 0 : daily.retryFee;
    if (fee > 0) {
      if (acct.gold < fee) {
        showToast('Daily Gauntlet', 'Not enough gold', `Need ${formatGold(fee)} to retry today's Daily Gauntlet.`);
        return;
      }
      acct.gold -= fee;
      acct.goldSpent = (acct.goldSpent || 0) + fee;
    }
    rec.attempts += 1;
    acct.dailyRuns[today] = rec;
    if (!acct.tierStats) acct.tierStats = normalizeTierStats(null);
    acct.tierStats.daily.a += 1;
    saveAccounts(); renderTopbarAccount();
    ui.gauntletRun = {
      tier: 'daily', isDaily: true, date: today, mod: daily.mod,
      bosses: daily.stages, lives: daily.lives, deaths: 0,
      chest: daily.chest, retryFee: daily.retryFee, forgeOffer: daily.forgeOffer,
      openingDrafts: daily.openingDrafts, net: -fee, results: [], lastChestAwarded: 0
    };
    startGauntletRun(0, null, false, true, fee);
  }

  function startGauntletRun(stageIdx = 0, carry = null, retry = false, useExistingRun = false, prePaidFee = 0) {
    let paidEntry = prePaidFee;
    if (stageIdx === 0 && !retry && !useExistingRun) {
      const tier = tierOpen(prefs.tier) ? prefs.tier : 'normal';
      const t = TIERS[tier];
      const entry = t.entry || 0;
      const acct = activeAccount();
      if (entry > 0 && acct) {
        if (acct.gold < entry) {
          showToast('Gauntlet Entry', 'Not enough gold', `Need ${formatGold(entry)} to enter ${t.name}.`);
          return;
        }
        acct.gold -= entry;
        acct.goldSpent = (acct.goldSpent || 0) + entry;
        paidEntry = entry;
      }
      if (acct) {
        if (!acct.tierStats) acct.tierStats = normalizeTierStats(null);
        if (acct.tierStats[tier]) acct.tierStats[tier].a += 1;
        saveAccounts();
        renderTopbarAccount();
      }
      ui.gauntletRun = {
        tier, isDaily: false, bosses: ENGINE.rollGauntlet(tier, rand01),
        lives: t.lives, deaths: 0, openingDrafts: 2, net: -paidEntry, results: [], lastChestAwarded: 0
      };
    }
    closeTransport(); ui.mode = 'gauntlet'; ui.isHost = true; ui.roomCode = null; ui.gauntletStage = stageIdx; syncUrl(null);
    const run = ui.gauntletRun;
    const boss = run.bosses[stageIdx];
    const hero = myPlayerDescriptor('hero');
    if (carry) { hero.perks = carry.perks.slice(0, SLOTS); hero.forged = (carry.forged || []).slice(); }
    room = makeInitialRoom('GAUNTLET', hero, 'perks');
    room.dailyMod = run.isDaily && run.mod ? run.mod.id : null;
    room.noWager = Boolean(run.isDaily);
    room.gauntletBoss = boss.name;
    room.stageStartMax = boss.startMax || null;
    room.wager = boss.wager; room.mult = 10;
    room.players.push({
      id: 'boss', name: boss.name, cls: boss.cls, title: 'none', botTitle: boss.botTitle,
      emblem: boss.emblem, card: boss.card, frame: boss.frame, isBot: true, net: 0, perks: [...boss.perks], forged: [...boss.forged], spentPerks: []
    });
    ui.draftOffer = null;
    ui.runPeek = null;
    ui.pendingDrafts = retry ? 0 : stageIdx === 0 ? (run.openingDrafts || 2) : 1;
    if (stageIdx === 0 && !retry) showTableView();
    startNewRound(boss.wager, false, false);
    const runTitle = run.isDaily ? `Daily Gauntlet (${run.mod.name})` : `${TIERS[run.tier].name} Gauntlet`;
    if (paidEntry > 0) appendLog('system', `Paid ${formatGold(paidEntry)} entry fee for ${runTitle}.`);
    if (stageIdx === 0 && !retry && run.isDaily && run.mod) appendLog('perk', `Daily Modifier — ${escapeHtml(run.mod.name)}: ${escapeHtml(run.mod.desc)}`);
    appendLog('system', retry
      ? `The Spirit Healer returns you to face ${styledName(room.players[1])} again. ${chancesText()} left.`
      : room.noWager
        ? `${runTitle}, boss ${stageIdx + 1} of ${runStages()}: ${styledName(room.players[1])} steps up (1–${formatNum(room.round.startMax)}, no wager)!`
        : `${runTitle}, boss ${stageIdx + 1} of ${runStages()}: ${styledName(room.players[1])} challenges you for ${formatGold(boss.wager)}!`);
    if (boss.perks.length) appendLog('system', `${styledName(room.players[1])} brings ${boss.perks.map((id) => `${boss.forged.includes(id) ? 'Titanforged ' : ''}${escapeHtml(PERKS[id].name)}`).join(', ')}.`);
    const rule = ENGINE.signature(room);
    if (rule) appendLog('perk', escapeHtml(`${rule.title} · ${rule.description}`));
    if (retry) saveRun(); else openPerkDraft();
  }

  async function copyDailyShareCard() {
    const run = ui.gauntletRun;
    if (!run || !run.isDaily || !room) return;
    const total = run.bosses.length;
    const wonFinal = room.round.winnerIds.includes('hero') && ui.gauntletStage === total - 1;
    const heroPerks = (room.players[0] && room.players[0].perks) || [];
    const text = buildDailyShareText(run, ui.gauntletStage, wonFinal, heroPerks);
    const acct = activeAccount();
    if (acct) {
      if (!acct.dailyRuns) acct.dailyRuns = {};
      const dr = acct.dailyRuns[run.date] || { attempts: 1, cleared: wonFinal, bestStage: ui.gauntletStage + (wonFinal ? 1 : 0), deaths: run.deaths || 0 };
      if (wonFinal || !dr.cleared) dr.shareText = text;
      acct.dailyRuns[run.date] = dr;
      saveAccounts();
    }
    await copyShareText(text, run.date);
  }

  function triggerRoll() {
    if (dice.peeking) { dice.r.whip(); return; }
    if (!room || room.round.finished || ui.animating || room.players.length < 2) return;
    if (draftPending()) { openPerkDraft(); return; }
    closePerkTooltip();
    const actor = room.players[room.round.turnIndex]; if (!actor) return;
    if (ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot)) rollForActor(actor.id);
    else if (ui.mode === 'online' && actor.id === ui.myPeerId) {
      if (ui.isHost) rollForActor(ui.myPeerId);
      else sendPacket('roll_req', { id: ui.myPeerId });
    }
  }

  // Phones get the share sheet, which sends the invite without leaving the
  // game. Leaving Safari freezes the host's table until they come back.
  function canShareInvite() { return typeof navigator.share === 'function' && Boolean(window.matchMedia?.('(pointer: coarse)').matches); }
  function inviteTagLabel() { return canShareInvite() ? 'Invite' : 'Copy'; }

  async function copyInviteLink() {
    if (ui.mode !== 'online' || !ui.roomCode) return;
    const url = shareUrl();
    let done = 'Copied!';
    if (canShareInvite()) {
      try {
        await navigator.share({ title: 'Deathroll', text: `Join my Deathroll table ${ui.roomCode}`, url });
        done = 'Sent!';
      } catch (err) {
        // Closing the share sheet isn't an error; anything else falls back to copying.
        if (err && err.name === 'AbortError') { mqtt?.checkConnection(); return; }
        done = null;
      }
      mqtt?.checkConnection();
    }
    if (done !== 'Sent!') {
      try { await navigator.clipboard.writeText(url); } catch {
        const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      done = 'Copied!';
    }
    el.copyTag.textContent = done; el.roomPill.classList.add('is-copied');
    setTimeout(() => { el.copyTag.textContent = inviteTagLabel(); el.roomPill.classList.remove('is-copied'); }, 1500);
  }

  // --- Wire Events ---
  Object.entries(WOW_CLASSES).forEach(([k, v]) => {
    const o = document.createElement('option'); o.value = k; o.textContent = v.label; el.signupClass.appendChild(o);
  });
  el.signupClass.value = 'shaman';
  el.signupName.addEventListener('input', updateSignupPreview);
  el.signupClass.addEventListener('change', updateSignupPreview);

  STARTER_CARDS.forEach((cid) => {
    const c = CALLING_CARDS[cid];
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.card = cid;
    b.className = `starter-card-opt ${cid === ui.selectedStarterCard ? 'is-selected' : ''}`;
    b.innerHTML = `<div class="cc-bg" aria-hidden="true">${cardBgHtml(c)}</div><div class="cc-scrim" aria-hidden="true"></div><span>${escapeHtml(c.name)}</span>`;
    b.addEventListener('click', () => {
      ui.selectedStarterCard = cid;
      el.signupCards.querySelectorAll('.starter-card-opt').forEach((x) => x.classList.toggle('is-selected', x === b));
      updateSignupPreview();
    });
    el.signupCards.appendChild(b);
  });

  STARTER_EMBLEMS.forEach((eid) => {
    const e = EMBLEMS[eid];
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.emblem = eid; b.title = e.name;
    b.className = `emblem-opt ${eid === ui.selectedStarterEmblem ? 'is-selected' : ''}`;
    b.setAttribute('aria-label', e.name);
    b.innerHTML = emblemHtml(e, eid);
    b.addEventListener('click', () => {
      ui.selectedStarterEmblem = eid;
      el.signupEmblems.querySelectorAll('.emblem-opt').forEach((x) => x.classList.toggle('is-selected', x === b));
      updateSignupPreview();
    });
    el.signupEmblems.appendChild(b);
  });

  el.tabSignup.addEventListener('click', () => setAuthMode('create'));
  el.tabSignin.addEventListener('click', () => setAuthMode('load'));
  $('btn-auth-back').addEventListener('click', () => setAuthMode('pick'));

  el.formSignup.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.signupName.value.trim().slice(0, 18);
    if (name.length < 2) { el.signupError.textContent = 'Name must be at least 2 characters.'; el.signupError.hidden = false; return; }
    const key = name.toLowerCase();
    if (accounts[key]) { el.signupError.textContent = 'You already have a character with that name on this device.'; el.signupError.hidden = false; return; }
    el.signupError.hidden = true;
    accounts[key] = createAccountRecord(name, el.signupClass.value, el.signupPin.value, ui.selectedStarterEmblem, ui.selectedStarterCard);
    saveAccounts(key); setActiveAccount(key);
    el.signupName.value = ''; el.signupPin.value = '';
    showLobbyView();
  });

  el.formSignin.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = el.signinName.value.trim().toLowerCase();
    const acct = accounts[key];
    if (!acct) { el.signinError.textContent = 'That character isn’t on this device.'; el.signinError.hidden = false; return; }
    if (acct.pinHash && simpleHash(el.signinPin.value) !== acct.pinHash) { el.signinError.textContent = 'Wrong PIN. Try again.'; el.signinError.hidden = false; return; }
    el.signinError.hidden = true; setActiveAccount(key); el.signinName.value = ''; el.signinPin.value = ''; showLobbyView();
  });

  [el.rulePerks, el.ruleClassic].forEach((btn) => btn.addEventListener('click', () => {
    ui.ruleset = btn.dataset.rule; prefs.defaultRule = ui.ruleset; savePrefs();
    el.rulePerks.classList.toggle('is-active', ui.ruleset === 'perks');
    el.ruleClassic.classList.toggle('is-active', ui.ruleset === 'classic');
  }));
  el.rulePerks.classList.toggle('is-active', ui.ruleset === 'perks');
  el.ruleClassic.classList.toggle('is-active', ui.ruleset === 'classic');

  el.lobbyDiceStyle.addEventListener('change', () => {
    ui.lobbyDice3d = el.lobbyDiceStyle.value === 'animated';
  });
  el.btnCreateRoom.addEventListener('click', createOnlineRoom);
  el.joinForm.addEventListener('submit', (e) => { e.preventDefault(); joinOnlineRoom(el.inputJoinCode.value, 0); });
  el.btnJoinInvite.addEventListener('click', () => joinOnlineRoom(ui.inviteCode, ui.inviteBroker));
  el.btnCancelInvite.addEventListener('click', () => { ui.inviteCode = null; showLobbyView(); });
  el.btnJoinRetry.addEventListener('click', () => {
    if (joinAttempt?.timedOut) joinOnlineRoom(joinAttempt.code, 0);
  });
  el.btnJoinCopy.addEventListener('click', async () => {
    const attempt = joinAttempt;
    if (!attempt) return;
    let copied = false;
    try { await navigator.clipboard.writeText(attempt.code); copied = true; } catch {}
    if (joinAttempt !== attempt) return;
    if (!copied) { el.joinRecoveryCode.focus(); el.joinRecoveryCode.select(); }
    el.joinCopyStatus.hidden = false;
    el.joinCopyStatus.textContent = copied ? 'Table code copied.' : 'The code is selected. Copy it from the field.';
  });
  el.btnJoinBack.addEventListener('click', () => {
    if (!joinAttempt) return;
    el.inputJoinCode.value = joinAttempt.code;
    ui.inviteCode = null;
    showLobbyView();
    openMode('table');
    $('mode-tab-table').focus({ preventScroll: true });
  });
  el.btnStartGauntlet.addEventListener('click', () => { if (!resumeRun('tier')) startGauntletRun(0); });
  el.btnPlayLocal.addEventListener('click', () => startLocalTable());
  $('btn-classic-practice').addEventListener('click', () => startLocalTable(true));

  el.roomPill.addEventListener('click', copyInviteLink);
  el.btnLeave.addEventListener('click', () => {
    if (prefs.confirmLeave && room?.round.active && !room.round.finished && ui.mode !== 'gauntlet' &&
        (ui.mode === 'local' || ui.isHost || getMySeat()) &&
        !window.confirm(ui.mode === 'online' && ui.isHost ? 'Close this table for everyone?' : 'Leave this round before it ends?')) return;
    if (ui.mode === 'online') {
      if (ui.isHost && room) {
        flushRoll();
        room.closed = true;
        broadcastState();
      }
      sendPacket('leave', { id: ui.myPeerId });
    }
    ui.inviteCode = null;
    showLobbyView();
  });

  el.btnToggleWager.addEventListener('click', () => {
    const open = el.wagerDrawer.hidden;
    el.wagerDrawer.hidden = !open;
    el.btnToggleWager.setAttribute('aria-expanded', String(open));
    el.btnToggleWager.textContent = 'Settings';
  });

  el.tableDiceStyle.addEventListener('change', () => {
    if (!canEditTableDiceStyle()) { if (room) renderTableDiceStyle(); return; }
    const value = el.tableDiceStyle.value;
    if (value !== 'animated' && value !== 'classic') return;
    const animated = value === 'animated';
    if (room.dice3d === animated) return;
    room.dice3d = animated;
    broadcastState();
    syncDicePresentation();
    renderControlsOnly();
  });

  el.wagerChips.forEach((c) => c.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || roundLocked()) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(Number(c.dataset.wager), false);
  }));
  el.inputWager.addEventListener('change', () => {
    if (!room || ui.mode === 'gauntlet' || roundLocked()) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(Number(el.inputWager.value) || 100, false);
  });
  el.btnRulesetToggle.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || roundLocked()) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    room.ruleset = room.ruleset === 'perks' ? 'classic' : 'perks';
    broadcastState(); renderTable();
  });
  el.btnMult.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || roundLocked()) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    room.mult = room.mult === 10 ? 1 : 10; startNewRound(null, false);
  });
  el.btnLocalSeats.addEventListener('click', () => {
    if (!room || ui.mode !== 'local' || roundLocked()) return;
    if (room.players.length === 2) room.players.push({ id: 'local_3', name: 'Valeera', cls: 'rogue', title: 'bold', emblem: 'axe', card: 'scarlet', frame: 'uncommon', net: 0, perks: [], spentPerks: [] });
    else room.players.pop();
    startNewRound(null, false);
  });

  el.btnDraftPerk.addEventListener('click', openPerkDraft);
  el.btnCloseDraft.addEventListener('click', () => el.modalDraft.close());
  el.btnDraftBack.addEventListener('click', () => {
    const me = getMySeat();
    if (me && pendingDraftPicks.length) renderDraftChoicesView(me, pendingDraftPicks);
  });
  el.btnRerollDraft.addEventListener('click', rerollDraft);
  el.btnSkipDraft.addEventListener('click', () => {
    if (!el.btnDraftBack.hidden) { el.btnDraftBack.click(); return; } // "Cancel" inside the swap view
    el.modalDraft.close();
    if (ui.mode !== 'gauntlet' && room) {
      const me = getMySeat();
      if (me) {
        markDrafted(me.id);
        if (ui.mode === 'online') { if (ui.isHost) broadcastState(); else sendPacket('draft_skip', {}); }
        renderTable();
      }
      return;
    }
    if (skipBonusActive()) {
      const acct = activeAccount();
      if (acct) {
        acct.gold += 50;
        ui.gauntletRun.net = (ui.gauntletRun.net || 0) + 50;
        saveAccounts(); renderTopbarAccount();
      }
      appendLog('system', 'Skipped perk draft (+50g bonus).');
      showPerkCallout('Skipped perk draft (+50g bonus).', 3200);
    }
    finishDraft();
  });
  el.modalLoaded.addEventListener('cancel', (e) => e.preventDefault()); // no peeking, closing, and peeking again
  el.buildLine.addEventListener('click', () => {
    if (ui.activeTooltip && ui.activeTooltip.kind === 'build') closePerkTooltip();
    else { ui.activeTooltip = { kind: 'build' }; renderPerksTray(); }
  });
  // With dice on, the pointer handlers have already rolled by the time the click arrives.
  el.btnRoll.addEventListener('click', (e) => { if (dice.on && e.detail > 0 && performance.now() - dice.tapAt < 500) return; triggerRoll(); });
  [el.diceTray, el.btnRoll].forEach((t) => {
    t.addEventListener('pointerdown', (e) => { if (!dice.on) return; try { t.setPointerCapture(e.pointerId); } catch {} dicePress(e); });
    t.addEventListener('pointermove', diceMove); t.addEventListener('pointerup', diceRelease); t.addEventListener('pointercancel', diceRelease);
    t.addEventListener('contextmenu', (e) => { if (dice.on) e.preventDefault(); });
  });
  el.btnRematch.addEventListener('click', () => {
    if (!room || !room.round.finished || ui.animating) return;
    if (ui.mode === 'gauntlet') {
      const won = room.round.winnerIds.includes('hero');
      if (won && ui.gauntletStage < runStages() - 1) startGauntletRun(ui.gauntletStage + 1, room.players[0]);
      else if (!won && ui.gauntletRun && ui.gauntletRun.lives > 0) {
        ui.gauntletRun.lives -= 1;
        ui.gauntletRun.deaths = (ui.gauntletRun.deaths || 0) + 1;
        startGauntletRun(ui.gauntletStage, room.players[0], true);
      }
      else if (ui.gauntletRun && ui.gauntletRun.isDaily) startDailyGauntletRun();
      else startGauntletRun(0);
      return;
    }
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(null, true, false);
  });
  el.btnDouble.addEventListener('click', () => {
    if (!room || room.practice || !room.round.finished || ui.animating || !(ui.mode === 'local' || ui.isHost)) return;
    const nextSeats = ui.mode === 'online' ? nextOnlinePlayers() : room.players;
    if (nextSeats.length >= 2 && room.wager * 2 <= wagerLimit(nextSeats)) startNewRound(room.wager * 2, true, true);
  });
  if (el.btnShareDaily) el.btnShareDaily.addEventListener('click', copyDailyShareCard);

  el.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = el.chatInput.value.trim(); el.chatInput.value = '';
    if (!text || !room) return;
    const cmd = text.split(/\s+/)[0].toLowerCase();
    const me = getMySeat() || { name: activeAccount().name, cls: activeAccount().cls };
    if (cmd === '/roll') { triggerRoll(); return; }
    const emotes = { '/cry': 'cries on the tavern bar.', '/laugh': 'laughs maniacally.', '/cheer': 'raises a mug in triumph!', '/dance': 'bursts into dance.' };
    if (emotes[cmd]) {
      appendLog('emote', `${styledName(me)} ${emotes[cmd]}`);
      if (ui.mode === 'online') sendPacket('chat', { name: me.name, cls: me.cls, text: emotes[cmd], emote: true });
      return;
    }
    appendLog('say', `${styledName(me)}: ${escapeHtml(text)}`);
    if (ui.mode === 'online') sendPacket('chat', { name: me.name, cls: me.cls, text, emote: false });
  });

  function openProfile(tabName = null, rivalFocus = null) {
    ui.rivalFocus = rivalFocus;
    if (typeof tabName === 'string') {
      ui.activeProfileTab = tabName;
      if (tabName === 'perks') { ui.perkFilter = 'all'; ui.perkQuery = ''; }
    }
    renderProfileModal();
    el.modalProfile.showModal();
    el.profileTabBody.scrollTop = 0;
    if (el.profileScroll) el.profileScroll.scrollTop = 0;
    revealProfileTabs();
  }
  $('btn-settings').addEventListener('click', () => openProfile('settings'));
  el.btnOpenProfile.addEventListener('click', () => openProfile('cards'));
  $('btn-motion-settings').addEventListener('click', () => {
    $('motion-notice').hidden = true;
    openProfile('settings');
    $('preview-motion').focus();
  });
  $('btn-motion-dismiss').addEventListener('click', () => {
    $('motion-notice').hidden = true;
    el.btnOpenProfile.focus({ preventScroll: true });
  });
  if (el.btnLobbyShop) el.btnLobbyShop.addEventListener('click', () => openProfile('shop'));
  if (el.btnLobbyStats) el.btnLobbyStats.addEventListener('click', () => openProfile('stats'));
  if (el.btnLobbyIndex) el.btnLobbyIndex.addEventListener('click', () => openProfile('perks'));
  if (el.btnTableIndex) el.btnTableIndex.addEventListener('click', () => openProfile('perks'));
  el.btnCloseProfile.addEventListener('click', () => el.modalProfile.close());
  el.btnDoneProfile.addEventListener('click', () => el.modalProfile.close());
  el.btnSignout.addEventListener('click', () => { el.modalProfile.close(); setActiveAccount(null); showAuthView(); });
  function showProfileTab(tab) {
    ui.rivalFocus = null;
    const changed = tab !== ui.activeProfileTab;
    ui.activeProfileTab = tab;
    renderProfileModal();
    if (changed) {
      el.profileTabBody.scrollTop = 0;
      // Start the new tab's list just under the tabs; the character banner stays scrolled away if it already was.
      const sc = el.profileScroll, nav = sc && sc.querySelector('.ptab-nav');
      if (nav) sc.scrollTop = Math.min(sc.scrollTop, nav.offsetTop);
    }
    revealProfileTabs();
  }
  el.profileTabs.forEach((t) => t.addEventListener('click', () => showProfileTab(t.dataset.ptab)));
  // A group opens on the section last seen in it.
  el.profileGroups.forEach((g) => g.addEventListener('click', () => showProfileTab(ui.profileGroupLast[g.dataset.pgroup] || PROFILE_GROUPS[g.dataset.pgroup][0])));

  el.btnSound.addEventListener('click', () => { prefs.soundOn = !prefs.soundOn; savePrefs(); renderSound(); syncAudio(); if (prefs.soundOn) playTick(520); });

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || el.viewTable.hidden || el.modalProfile.open || el.modalDraft.open || el.modalLoaded.open) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (!el.btnRoll.hidden && !el.btnRoll.disabled) triggerRoll();
  });

  document.addEventListener('click', (e) => {
    if (!ui.activeTooltip) return;
    if (el.perkTooltip.contains(e.target) || el.perksList.contains(e.target) || el.buildLine.contains(e.target)) return;
    if (e.target.closest && e.target.closest('[data-seat-perks]')) return;
    closePerkTooltip();
  });

  // The same run opened in a second tab moves there, so it can't be played or paid twice.
  window.addEventListener('storage', (e) => {
    if (ui.mode !== 'gauntlet' || !room || !ui.gauntletRun || ui.gauntletRun.over || e.key !== runKey(runSlot(ui.gauntletRun))) return;
    let tab = null; try { tab = JSON.parse(e.newValue || '{}').tab; } catch {}
    if (tab === TAB_ID) return;
    pendingRoll = null; cancelAnimationFrame(rollFrame); clearTimeout(rollFallback); ui.animating = false; dice.peeking = false; dice.down = dice.gesture = null;
    el.rollNumber.classList.remove('is-rolling');
    [el.modalDraft, el.modalLoaded].forEach((m) => { if (m.open) m.close(); });
    room = null; accounts = loadAccounts(); showLobbyView();
    showToast('Gauntlet', 'Run moved', 'This run is open in another tab.');
  });

  // A transfer never includes the local PIN, a hosted room, or the browser session.
  let transfers, cloud;
  function renderLocalSaveNotice() {
    const pending = localSavePending(ui.activeAcctKey);
    for (const notice of el.localSaveNotices) {
      if (notice.hidden && pending) {
        const result = notice.querySelector('[data-local-save-result]');
        if (result) { result.hidden = true; result.textContent = ''; }
      }
      notice.hidden = !pending;
    }
  }

  function localWriteChanged(key) {
    renderLocalSaveNotice();
    try { cloud?.changed(key); } catch {} // optional cloud metadata is separate from the local write
  }

  function wireLocalSaveNotices() {
    for (const notice of el.localSaveNotices) {
      notice.append($('local-save-notice-template').content.cloneNode(true));
      const result = notice.querySelector('[data-local-save-result]');
      const tell = (text) => { result.hidden = false; result.textContent = text; };
      notice.querySelector('[data-local-save-retry]').addEventListener('click', () => {
        const key = ui.activeAcctKey;
        if (!key || !localSavePending(key)) return;
        const account = pendingAccountWrites.get(key);
        if (account && persistLocalAccount(key, account)) accounts[key] = account;
        for (const [slot, raw] of pendingRunWrites.get(key) || []) persistLocalRun(key, slot, raw);
        if (localSavePending(key)) tell('The browser still couldn’t save. Download a backup and keep this tab open.');
        else {
          result.hidden = true;
          showToast('Local save', 'Progress saved in this browser', 'Download a backup for a separate copy.');
        }
      });
      const backup = notice.querySelector('[data-local-save-backup]');
      backup.addEventListener('click', async () => {
        const key = ui.activeAcctKey;
        if (!key) return;
        backup.disabled = true;
        try {
          if (!transfers) throw new Error('Backup tools aren’t available in this browser.');
          await transfers.download(key);
          tell('Backup prepared. Open Downloads or Files to check the copy before closing this tab.');
        } catch (err) { tell(err.message || 'Couldn’t prepare a backup. Keep this tab open.'); }
        finally { backup.disabled = false; }
      });
    }
    renderLocalSaveNotice();
  }

  function initTransfers() {
    if (!window.DeathrollSaves) return;
    const game = {
      notify: message => showToast('Cloud save','Needs a look',message),
      store: ACCOUNTS_KEY, runKey, schema: ACCOUNT_SCHEMA, preview: IS_PREVIEW,
      active: () => ui.activeAcctKey,
      canRestore: () => !room && el.viewTable.hidden && !localSavePending(ui.activeAcctKey),
      localSavePending,
      backupOverrides: (key) => ({ account: pendingAccountWrites.get(key), runs: pendingRunWrites.get(key) }),
      validClass: cls => typeof cls === 'string' && has(WOW_CLASSES, cls),
      normalize: normalizeAccount, migrate: migrateAccount,
      pinHash: pin => pin ? simpleHash(pin) : '',
      validRun(slot,s) {
        const {run,room:r}=s;
        if (slot === 'daily' ? !run.isDaily || !run.mod || typeof run.date !== 'string' : run.isDaily || !has(TIERS,run.tier)) return false;
        const perks = list => Array.isArray(list) && list.every(id=>typeof id==='string' && has(PERKS,id));
        return r.code === 'GAUNTLET' && r.players?.length === 2 &&
          r.players[0].id === 'hero' && r.players[1].id === 'boss' &&
          r.players.every(p=>perks(p.perks) && perks(p.forged||[]) && perks(p.spentPerks||[])) &&
          run.bosses.every(b=>b && typeof b.name==='string' && perks(b.perks) && perks(b.forged||[])) &&
          (!s.draftOffer || (Array.isArray(s.draftOffer.picks) && s.draftOffer.picks.every(p=>has(PERKS,p.id))));
      },
      changed: key => cloud?.changed(key),
      activate(key, note) {
        if (el.modalProfile.open) el.modalProfile.close();
        accounts=loadAccounts();
        setActiveAccount(key);
        showLobbyView();
        showToast('Character save', accounts[key]?.name || 'Restored', note || 'Your character is ready.');
      }
    };
    transfers=DeathrollSaves.init(game);
    const restore=$('auth-load');
    transfers.panel(restore,null);
    if(window.DeathrollCloud) cloud=DeathrollCloud.init(game,transfers,restore);
  }

  // A refresh reopens the run that was on screen. With cloud save on, first see
  // whether another device has newer progress, so an old run isn't played on top of it.
  async function reopenRunAfterCloudCheck(slot) {
    const key = ui.activeAcctKey;
    let on = false; try { on = Boolean(cloud?.isOn?.(key)); } catch {}
    if (!on) { if (!resumeRun(slot)) showLobbyView(); return; }
    showLobbyView();
    try { await cloud.ready(key, 3500); } catch {}
    // Stay in the lobby if the player has moved on or is choosing between two saves.
    if (room || ui.activeAcctKey !== key || !el.viewTable.hidden || document.querySelector('dialog[open]')) return;
    resumeRun(slot);
  }

  // --- Boot ---
  applyTheme();
  wireLocalSaveNotices();
  applyMotionPreference();
  const params = new URLSearchParams(window.location.search);
  const invited = sanitizeCode(params.get('code'));
  if (invited.length >= 3) { ui.inviteCode = invited; ui.inviteBroker = Number(params.get('b')) || 0; }
  const claim = /^#claim=(.+)$/i.exec(window.location.hash);
  if (claim) {
    try { ui.pendingClaim = decodeURIComponent(claim[1]); } catch { ui.pendingClaim = claim[1]; }
    history.replaceState(null, '', window.location.pathname + window.location.search); // keep the code out of the address bar
  }

  const cleanedUp = Object.keys(accounts).filter((key) => { const reset = migrateAccount(accounts[key]); saveAccounts(key); return reset; });
  if (cleanedUp.length) {
    if (IS_PREVIEW) showToast('Collection rebuilt', 'Rewards now match each challenge', 'Your gold, level, stats and bought items stayed.');
    else showToast('Account updated', 'New progression', 'Your level, gold, achievements and unlocks carried over.');
  }

  // iPhone Safari ignores user-scalable=no, so stop its pinch here; double-tap is handled in styles.css
  ['gesturestart', 'gesturechange'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));

  try { initTransfers(); } catch (err) { console.warn('Character transfers unavailable', err); }
  if (!activeAccount()) { const back = returningChar(); if (back) setActiveAccount(back); }
  else syncAudio();
  if (ui.inviteCode && resumeHostedRoom(ui.inviteCode)) runPendingClaim();
  else if (activeAccount()) {
    const open = sessionStorage.getItem(OPEN_RUN_KEY);
    const slot = ui.inviteCode || ui.pendingClaim ? null : ['tier', 'daily'].find((x) => open === runKey(x));
    if (!slot) showLobbyView();
    else reopenRunAfterCloudCheck(slot);
  } else showAuthView();
})();
