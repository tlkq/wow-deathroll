(() => {
  'use strict';

  const MAX_PLAYERS = 3;
  const TOPIC_PREFIX = 'ag-wow-deathroll/preview-v1';
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const ACCOUNTS_KEY = 'wow_deathroll_preview_accounts_v1';
  const SESSION_ACCT_KEY = 'wow_deathroll_preview_active_acct';
  const PREFS_KEY = 'wow_deathroll_preview_prefs_v1';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const WOW_CLASSES = {
    warrior:     { label: 'Warrior',      color: '#C79C6E', light: '#8B5A2B' },
    mage:        { label: 'Mage',         color: '#3FC7EB', light: '#0E7490' },
    rogue:       { label: 'Rogue',        color: '#FFF468', light: '#9A7B0A' },
    priest:      { label: 'Priest',       color: '#E6E6E6', light: '#57534E' },
    warlock:     { label: 'Warlock',      color: '#9482C9', light: '#6D4EA3' },
    hunter:      { label: 'Hunter',       color: '#AAD372', light: '#3F7D20' },
    paladin:     { label: 'Paladin',      color: '#F48CBA', light: '#B53872' },
    shaman:      { label: 'Shaman',       color: '#3B9EFF', light: '#0056B3' },
    druid:       { label: 'Druid',        color: '#FF7C0A', light: '#C25900' },
    deathknight: { label: 'Death Knight', color: '#E23A53', light: '#A81730' }
  };

  const EMBLEMS = {
    die:    { name: 'Tavern Die',   starter: true,  svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.5L21 7.5V16.5L12 21.5L3 16.5V7.5L12 2.5Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>' },
    axe:    { name: 'Battleaxe',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L19 5M14 4c3 1 5 3 6 6l-5 1-2-2 1-5z"/></svg>' },
    star:   { name: 'Arcane Star',  starter: true,  svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></svg>' },
    shield: { name: 'Iron Shield',  starter: true,  svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/></svg>' },
    skull:  { name: 'Death Skull',  starter: false, hint: 'Unlock: Dancing with Death', svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a7 7 0 0 0-7 7c0 2.7 1.5 4.8 3 5.8V19h8v-3.2c1.5-1 3-3.1 3-5.8a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.2" fill="currentColor"/></svg>' },
    crown:  { name: 'Trade Crown',  starter: false, hint: 'Unlock: High Roller', svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z"/></svg>' },
    eye:    { name: 'Fel Eye',      starter: false, hint: 'Unlock: Curse of the 1', svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/></svg>' },
    wing:   { name: 'Dragon Wing',  starter: false, hint: 'Unlock: Tavern Regular', svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 19c2-6 7-12 16-14-1 5-4 8-8 9 2 1 4 1 6 0-3 4-8 6-14 5z"/></svg>' }
  };

  const TITLES = [
    { id: 'none',       label: 'No Title',            format: (n) => n,                          starter: true,  hint: 'Default' },
    { id: 'bold',       label: '<Name> the Bold',     format: (n) => `${n} the Bold`,            starter: false, hint: 'Win your first deathroll' },
    { id: 'tactician',  label: '<Name> the Tactician',format: (n) => `${n} the Tactician`,       starter: false, hint: 'Win a Perks-mode deathroll' },
    { id: 'doors',      label: '<Name>, Death\'s Door',format: (n) => `${n}, Death's Door`,      starter: false, hint: 'Roll a 2 and survive' },
    { id: 'tycoon',     label: '<Name>, Goblin Tycoon',format: (n) => `${n}, Goblin Tycoon`,     starter: false, hint: 'Win a 500g+ wager' },
    { id: 'unbroken',   label: '<Name> the Unbroken', format: (n) => `${n} the Unbroken`,        starter: false, hint: 'Win 3 deathrolls in a row' },
    { id: 'cursed',     label: '<Name> the Cursed',   format: (n) => `${n} the Cursed`,          starter: false, hint: 'Roll a 1 from ceiling 20+' },
    { id: 'highlord',   label: 'Highlord <Name>',     format: (n) => `Highlord ${n}`,            starter: false, hint: 'Reach Level 3' },
    { id: 'legend',     label: '<Name>, Tavern Legend',format: (n) => `${n}, Tavern Legend`,     starter: false, hint: 'Win Double or Nothing or Stage 3+ Gauntlet' }
  ];

  const FRAMES = [
    { id: 'common',    name: 'Iron Slate',      rarity: 'Common',    starter: true,  hint: 'Starter frame' },
    { id: 'uncommon',  name: 'Emerald Edge',    rarity: 'Uncommon',  starter: false, hint: 'Win your first deathroll' },
    { id: 'rare',      name: 'Sapphire Crest',  rarity: 'Rare',      starter: false, hint: 'Unlock: Against All Odds' },
    { id: 'epic',      name: 'Azeroth Epic',    rarity: 'Epic',      starter: false, hint: 'Unlock: Bubble Hearth' },
    { id: 'legendary', name: 'Sulfuras Gold',   rarity: 'Legendary', starter: false, hint: 'Unlock: Tavern Legend' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_blood',      name: 'First Blood',        pts: 15, desc: 'Win your first deathroll.',                            reward: 'Title: the Bold · Emerald Frame',  unlocks: { titles: ['bold'], frames: ['uncommon'] } },
    { id: 'roguelike_victor', name: 'Roguelike Victor',   pts: 20, desc: 'Win a round with Roguelike Perks enabled.',            reward: 'Title: the Tactician',             unlocks: { titles: ['tactician'] } },
    { id: 'dancing_death',    name: 'Dancing with Death', pts: 25, desc: 'Roll a 2 (from 5+) and survive.',                      reward: 'Title: Death\'s Door · Skull Emblem', unlocks: { titles: ['doors'], emblems: ['skull'] } },
    { id: 'high_roller',      name: 'High Roller',        pts: 25, desc: 'Win a deathroll with a 500g+ wager.',                  reward: 'Title: Goblin Tycoon · Crown Emblem', unlocks: { titles: ['tycoon'], emblems: ['crown'] } },
    { id: 'against_odds',     name: 'Against All Odds',   pts: 30, desc: 'Survive a turn starting at ceiling 5 or lower & win.', reward: 'Sapphire Rare Frame',              unlocks: { frames: ['rare'] } },
    { id: 'hat_trick',        name: 'Hat Trick',          pts: 30, desc: 'Win 3 deathrolls in a row.',                           reward: 'Title: the Unbroken',              unlocks: { titles: ['unbroken'] } },
    { id: 'curse_of_1',       name: 'Curse of the 1',     pts: 15, desc: 'Roll a 1 from a ceiling of 20 or higher.',             reward: 'Title: the Cursed · Fel Eye',      unlocks: { titles: ['cursed'], emblems: ['eye'] } },
    { id: 'bubble_hearth',    name: 'Bubble Hearth',      pts: 35, desc: 'Survive a 1 via Divine Shield or Reincarnation & win.',reward: 'Azeroth Epic Frame',               unlocks: { frames: ['epic'] } },
    { id: 'tavern_regular',   name: 'Tavern Regular',     pts: 20, desc: 'Complete 5 deathroll matches.',                        reward: 'Dragon Wing Emblem',               unlocks: { emblems: ['wing'] } },
    { id: 'tavern_legend',    name: 'Tavern Legend',      pts: 50, desc: 'Win Double or Nothing, or beat Stage 3+ in Gauntlet.', reward: 'Title: Tavern Legend · Gold Frame',unlocks: { titles: ['legend'], frames: ['legendary'] } }
  ];

  const PERKS = {
    divine_shield: {
      id: 'divine_shield', name: 'Divine Shield', rarity: 'rare', kind: 'passive', icon: '🛡',
      desc: 'Once per round, if you roll a 1, bubble survives at 2 instead and passes the 2.'
    },
    reincarnation: {
      id: 'reincarnation', name: 'Reincarnation', rarity: 'epic', kind: 'passive', icon: '⚡',
      desc: 'Once per round, if you roll a 1, automatically Ankh-reroll once.'
    },
    vanish: {
      id: 'vanish', name: 'Vanish', rarity: 'rare', kind: 'active', icon: '💨',
      desc: 'Once per round on your turn, skip rolling and pass the current ceiling to the next player.'
    },
    loaded_bone: {
      id: 'loaded_bone', name: 'Loaded Bone Die', rarity: 'rare', kind: 'active', icon: '🎲',
      desc: 'Once per round on your turn, roll two dice and choose which number to lock in.'
    },
    bloodlust: {
      id: 'bloodlust', name: 'Bloodlust', rarity: 'epic', kind: 'active', icon: '🔥',
      desc: 'Once per round on your turn, double the active gold pot mid-round.'
    },
    execute: {
      id: 'execute', name: 'Execute', rarity: 'uncommon', kind: 'passive', icon: '⚔',
      desc: 'When ceiling is 15 or lower, your safe rolls shave -1 extra off the ceiling (min 2).'
    },
    goblin_tax: {
      id: 'goblin_tax', name: 'Goblin Tax', rarity: 'uncommon', kind: 'passive', icon: '💰',
      desc: 'Earn +25% bonus gold from the tavern chest whenever you win a round.'
    },
    soulstone: {
      id: 'soulstone', name: 'Soulstone', rarity: 'uncommon', kind: 'passive', icon: '💎',
      desc: 'Recover 40% of your wager from the Nether whenever you lose.'
    }
  };

  const GAUNTLET_BOSSES = [
    { name: 'Goldshire Peon',     cls: 'warrior',     title: 'the Sleepy',     emblem: 'axe',    frame: 'common',    wager: 100,  perks: [] },
    { name: 'Innkeeper Allison',  cls: 'paladin',     title: 'of Lion\'s Pride',emblem: 'shield', frame: 'uncommon',  wager: 250,  perks: ['execute'] },
    { name: 'Millhouse',          cls: 'mage',        title: 'Manastorm',      emblem: 'star',   frame: 'rare',      wager: 500,  perks: ['divine_shield'] },
    { name: 'Gallywix',           cls: 'rogue',       title: 'Trade Prince',   emblem: 'crown',  frame: 'epic',      wager: 1000, perks: ['execute', 'reincarnation'] },
    { name: 'The Lich King',      cls: 'deathknight', title: 'Lord of the Scourge', emblem: 'skull', frame: 'legendary', wager: 2500, perks: ['divine_shield', 'execute'] }
  ];

  // --- Minimal Zero-Dependency MQTT 3.1.1 over WebSocket ---
  class MiniMqtt {
    constructor(urls, onReady, onMessage, onStatus) {
      this.urls = urls; this.brokerIndex = 0;
      this.onReady = onReady; this.onMessage = onMessage; this.onStatus = onStatus;
      this.ws = null; this.closed = false; this.connected = false;
      this.pingTimer = null; this.reconnectTimer = null;
      this.topics = []; this.buf = new Uint8Array(0);
      this.enc = new TextEncoder(); this.dec = new TextDecoder();
      this.clientId = 'drp_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    }
    encodeVarLen(n) { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); return o; }
    encodeStr(s) { const b = this.enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = (b.length >> 8) & 255; o[1] = b.length & 255; o.set(b, 2); return o; }
    concat(...arrs) { const t = arrs.reduce((s, a) => s + a.length, 0), o = new Uint8Array(t); let i = 0; for (const a of arrs) { o.set(a, i); i += a.length; } return o; }
    connect(topics, idx = 0) { this.topics = topics; this.brokerIndex = idx % this.urls.length; this.closed = false; this._open(); }
    _open() {
      if (this.closed) return;
      clearTimeout(this.reconnectTimer); clearInterval(this.pingTimer);
      this.connected = false; this.buf = new Uint8Array(0);
      this.onStatus('connecting', this.brokerIndex);
      let ws; try { ws = new WebSocket(this.urls[this.brokerIndex], 'mqtt'); } catch { this._failover(); return; }
      ws.binaryType = 'arraybuffer'; this.ws = ws;
      const to = setTimeout(() => { if (!this.connected && this.ws === ws) try { ws.close(); } catch {} }, 5000);
      ws.onopen = () => {
        const vh = this.concat(this.encodeStr('MQTT'), new Uint8Array([4, 2, 0, 60]));
        const pl = this.encodeStr(this.clientId);
        ws.send(this.concat(new Uint8Array([0x10, ...this.encodeVarLen(vh.length + pl.length)]), vh, pl));
      };
      ws.onmessage = (e) => { if (e.data instanceof ArrayBuffer) { this.buf = this.concat(this.buf, new Uint8Array(e.data)); this._drain(to); } };
      ws.onerror = () => {};
      ws.onclose = () => { clearTimeout(to); clearInterval(this.pingTimer); if (!this.closed) { this.connected = false; this._failover(); } };
    }
    _failover() { if (this.closed) return; this.brokerIndex = (this.brokerIndex + 1) % this.urls.length; this.onStatus('reconnecting', this.brokerIndex); this.reconnectTimer = setTimeout(() => this._open(), 2200); }
    _drain(to) {
      while (this.buf.length >= 2) {
        let m = 1, rl = 0, i = 1, ok = false;
        while (i < this.buf.length && i <= 4) { const b = this.buf[i++]; rl += (b & 127) * m; if ((b & 128) === 0) { ok = true; break; } m *= 128; }
        if (!ok || this.buf.length < i + rl) return;
        const pkt = this.buf.slice(0, i + rl); this.buf = this.buf.slice(i + rl);
        const type = pkt[0] >> 4;
        if (type === 2) {
          clearTimeout(to);
          if (pkt[3] === 0) {
            this.connected = true; this._sub();
            this.pingTimer = setInterval(() => { if (this.ws && this.ws.readyState === 1) this.ws.send(new Uint8Array([0xc0, 0])); }, 28000);
          }
        } else if (type === 9) { this.onStatus('live', this.brokerIndex); this.onReady(); }
        else if (type === 3) {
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
    close() { this.closed = true; this.connected = false; clearTimeout(this.reconnectTimer); clearInterval(this.pingTimer); if (this.ws) { try { this.ws.close(); } catch {} this.ws = null; } }
  }

  // --- Web Audio ---
  let audioCtx = null;
  function getAudio() {
    if (!prefs.soundOn) return null;
    if (!audioCtx) { const C = window.AudioContext || window.webkitAudioContext; if (C) audioCtx = new C(); }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function playTick(pitch = 420) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.032);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.038);
  }
  function playLock(clutch) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(clutch ? 660 : 320, t); o.frequency.exponentialRampToValueAtTime(clutch ? 880 : 210, t + 0.11);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.14);
  }
  function playFanfare() {
    const ctx = getAudio(); if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.075, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.075, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.3);
    });
  }
  function playPerkCue() {
    const ctx = getAudio(); if (!ctx) return;
    [440, 660].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.06, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
    });
  }
  function playDeathToll() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    [130.8, 123.5].forEach((f, idx) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = idx === 0 ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.65);
      g.gain.setValueAtTime(idx === 0 ? 0.05 : 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.72);
    });
  }

  // --- Persistence & Account Store ---
  function loadPrefs() {
    try { return { soundOn: true, theme: null, defaultRule: 'perks', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; }
    catch { return { soundOn: true, theme: null, defaultRule: 'perks' }; }
  }
  const prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} };

  function loadAccounts() {
    try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}'); }
    catch { return {}; }
  }
  let accounts = loadAccounts();
  const saveAccounts = () => { try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); } catch {} };

  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }

  function createAccountRecord(name, cls, pin, starterEmblem) {
    return {
      id: 'acct_' + Math.random().toString(36).slice(2, 10),
      name,
      cls: WOW_CLASSES[cls] ? cls : 'shaman',
      pinHash: pin ? simpleHash(pin) : '',
      gold: 1000,
      xp: 0,
      level: 1,
      wins: 0,
      losses: 0,
      winStreak: 0,
      bestStreak: 0,
      roundsPlayed: 0,
      equippedTitle: 'none',
      equippedEmblem: EMBLEMS[starterEmblem] ? starterEmblem : 'die',
      equippedFrame: 'common',
      unlockedTitles: ['none'],
      unlockedEmblems: ['die', 'axe', 'star', 'shield'],
      unlockedFrames: ['common'],
      achievements: []
    };
  }

  // --- Runtime Session State ---
  const ui = {
    activeAcctKey: sessionStorage.getItem(SESSION_ACCT_KEY) || null,
    myPeerId: sessionStorage.getItem('wow_drp_pid') || ('p_' + Math.random().toString(36).slice(2, 10)),
    inviteCode: null,
    inviteBroker: 0,
    mode: 'online', // 'online' | 'local' | 'gauntlet'
    ruleset: prefs.defaultRule || 'perks', // 'perks' | 'classic'
    roomCode: null,
    brokerIdx: 0,
    isHost: false,
    connState: 'idle',
    animating: false,
    lastRollSeq: 0,
    activeProfileTab: 'titles',
    selectedStarterEmblem: 'die',
    gauntletStage: 0,
    isDoubleRound: false,
    roundFlags: { lowStart: false, usedSavePerk: false }
  };
  sessionStorage.setItem('wow_drp_pid', ui.myPeerId);

  let room = null;
  let mqtt = null;
  let bc = null;
  let rollFrame = null;
  let botTimer = null;
  let joinRetryTimer = null;
  const seenMsgs = new Set();

  function activeAccount() {
    return ui.activeAcctKey && accounts[ui.activeAcctKey] ? accounts[ui.activeAcctKey] : null;
  }

  function setActiveAccount(key) {
    ui.activeAcctKey = key;
    if (key) sessionStorage.setItem(SESSION_ACCT_KEY, key);
    else sessionStorage.removeItem(SESSION_ACCT_KEY);
  }

  function achievementPoints(acct) {
    return acct.achievements.reduce((sum, id) => {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      return sum + (a ? a.pts : 0);
    }, 0);
  }

  function titleObj(id) {
    return TITLES.find((t) => t.id === id) || TITLES[0];
  }

  function formatPlayerTitle(name, titleId) {
    return titleObj(titleId).format(name);
  }

  // --- DOM ---
  const $ = (id) => document.getElementById(id);
  const el = {
    roomBar: $('room-bar'), connDot: $('conn-dot'), roomCodeBadge: $('room-code-badge'), btnCopyLink: $('btn-copy-link'),
    btnAccount: $('btn-account'), acctPillEmblem: $('acct-pill-emblem'), acctPillName: $('acct-pill-name'), acctPillMeta: $('acct-pill-meta'),
    btnSound: $('btn-sound'), iconSoundOn: $('icon-sound-on'), iconSoundOff: $('icon-sound-off'),
    btnTheme: $('btn-theme'), btnLeave: $('btn-leave'),
    viewAuth: $('view-auth'), viewLobby: $('view-lobby'), viewTable: $('view-table'),
    tabSignup: $('tab-signup'), tabSignin: $('tab-signin'),
    inviteAuthNote: $('invite-auth-note'), inviteAuthCode: $('invite-auth-code'),
    formSignup: $('form-signup'), signupName: $('signup-name'), signupClass: $('signup-class'), signupPin: $('signup-pin'),
    signupEmblems: $('signup-emblems'), signupError: $('signup-error'),
    formSignin: $('form-signin'), signinName: $('signin-name'), signinPin: $('signin-pin'), signinError: $('signin-error'),
    savedAccountsWrap: $('saved-accounts-wrap'), savedAccountsList: $('saved-accounts-list'),
    lobbyNameplate: $('lobby-nameplate'), btnOpenProfile: $('btn-open-profile'),
    inviteLobbyBanner: $('invite-lobby-banner'), inviteLobbyCode: $('invite-lobby-code'),
    lobbyInviteActions: $('lobby-invite-actions'), lobbyDefaultActions: $('lobby-default-actions'),
    btnJoinInvite: $('btn-join-invite'), btnCancelInvite: $('btn-cancel-invite'),
    rulePerks: $('rule-perks'), ruleClassic: $('rule-classic'),
    btnCreateRoom: $('btn-create-room'), joinForm: $('join-form'), inputJoinCode: $('input-join-code'),
    btnStartGauntlet: $('btn-start-gauntlet'), btnPlayLocal: $('btn-play-local'), btnSwitchAccount: $('btn-switch-account'),
    wagerBar: $('wager-bar'), wagerControls: $('wager-controls'), wagerChips: document.querySelectorAll('.chip[data-wager]'),
    inputWager: $('input-wager'), gauntletBanner: $('gauntlet-banner'), gauntletStageLabel: $('gauntlet-stage-label'), gauntletBossLabel: $('gauntlet-boss-label'),
    btnRulesetToggle: $('btn-ruleset-toggle'), btnMult: $('btn-mult'), btnLocalSeats: $('btn-local-seats'),
    seatsRow: $('seats-row'), perksTray: $('perks-tray'), perksList: $('perks-list'), btnDraftPerk: $('btn-draft-perk'),
    stage: $('roll-stage'), rangeReadout: $('range-readout'), oddsReadout: $('odds-readout'), potReadout: $('pot-readout'),
    turnBanner: $('turn-banner'), rollNumber: $('roll-number'), rollSubline: $('roll-subline'),
    decayFill: $('decay-fill'), rollsCount: $('rolls-count'), startMaxLabel: $('start-max-label'),
    btnRoll: $('btn-roll'), btnRollLabel: $('btn-roll-label'), btnRollHint: $('btn-roll-hint'),
    postRoundActions: $('post-round-actions'), btnRematch: $('btn-rematch'), rematchText: $('rematch-text'), rematchWager: $('rematch-wager'),
    btnDouble: $('btn-double'), doubleWager: $('double-wager'),
    connLabel: $('conn-label'), chatLog: $('chat-log'), chatForm: $('chat-form'), chatInput: $('chat-input'),
    modalProfile: $('modal-profile'), profileLevelLine: $('profile-level-line'), modalNameplatePreview: $('modal-nameplate-preview'),
    profileXpFill: $('profile-xp-fill'), profileStatsMini: $('profile-stats-mini'), profileTabBody: $('profile-tab-body'),
    profileTabs: document.querySelectorAll('.modal-tab'), btnCloseProfile: $('btn-close-profile'), btnDoneProfile: $('btn-done-profile'), btnSignout: $('btn-signout'),
    modalDraft: $('modal-draft'), draftChoices: $('draft-choices'), btnCloseDraft: $('btn-close-draft'),
    modalLoaded: $('modal-loaded'), loadedOptions: $('loaded-options'),
    toastStack: $('toast-stack')
  };

  // --- Helpers ---
  const isDarkTheme = () => prefs.theme === 'dark' || (prefs.theme !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const applyTheme = () => { if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme); else document.documentElement.removeAttribute('data-theme'); };
  const classColor = (k, forLog = false) => { const c = WOW_CLASSES[k] || WOW_CLASSES.warrior; return forLog ? c.color : (isDarkTheme() ? c.color : c.light); };
  const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const formatGold = (n) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()}g`;
  const formatNum = (n) => Number(n).toLocaleString();
  const styledName = (p) => `<strong style="color:${classColor(p.cls, true)}">${escapeHtml(p.name)}</strong>`;

  function secureRandomInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return (v % max) + 1;
  }

  function genCode() {
    const b = new Uint8Array(5); crypto.getRandomValues(b);
    return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
  }
  const sanitizeCode = (r) => String(r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  function shareUrl() {
    const u = new URL(window.location.href);
    u.search = ''; u.hash = '';
    if (ui.mode === 'online' && ui.roomCode) {
      u.searchParams.set('code', ui.roomCode);
      if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx));
    }
    return u.toString();
  }

  function syncUrl(code) {
    const u = new URL(window.location.href); u.search = '';
    if (code) { u.searchParams.set('code', code); if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx)); }
    history.replaceState(null, '', u.toString());
  }

  function appendLog(type, html) {
    const li = document.createElement('li');
    li.className = `log-${type}`;
    const ts = new Date().toTimeString().slice(0, 8);
    li.innerHTML = `<span class="log-time">[${ts}]</span>${html}`;
    el.chatLog.appendChild(li);
    while (el.chatLog.children.length > 130) el.chatLog.removeChild(el.chatLog.firstChild);
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
  }

  // --- Achievement & XP Progression ---
  function showAchievementToast(ach) {
    playFanfare();
    const node = document.createElement('div');
    node.className = 'ach-toast';
    node.innerHTML = `
      <div class="ach-toast-icon" aria-hidden="true">🏆</div>
      <div>
        <div class="ach-toast-kicker">Achievement Earned · +${ach.pts} pts</div>
        <div class="ach-toast-title">${escapeHtml(ach.name)}</div>
        <div class="ach-toast-reward">${escapeHtml(ach.reward)}</div>
      </div>
    `;
    el.toastStack.appendChild(node);
    setTimeout(() => node.remove(), 4600);
  }

  function unlockAchievement(id) {
    const acct = activeAccount();
    if (!acct || acct.achievements.includes(id)) return false;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return false;
    acct.achievements.push(id);
    if (ach.unlocks) {
      (ach.unlocks.titles || []).forEach((t) => { if (!acct.unlockedTitles.includes(t)) acct.unlockedTitles.push(t); });
      (ach.unlocks.emblems || []).forEach((e) => { if (!acct.unlockedEmblems.includes(e)) acct.unlockedEmblems.push(e); });
      (ach.unlocks.frames || []).forEach((f) => { if (!acct.unlockedFrames.includes(f)) acct.unlockedFrames.push(f); });
    }
    saveAccounts();
    showAchievementToast(ach);
    renderTopbarAccount();
    return true;
  }

  function grantXp(amount) {
    const acct = activeAccount();
    if (!acct) return;
    acct.xp += amount;
    while (acct.xp >= acct.level * 100) {
      acct.xp -= acct.level * 100;
      acct.level += 1;
      if (acct.level >= 3 && !acct.unlockedTitles.includes('highlord')) {
        acct.unlockedTitles.push('highlord');
      }
    }
    saveAccounts();
    renderTopbarAccount();
  }

  // --- Nameplate Component ---
  function renderNameplateInto(container, acct) {
    const color = classColor(acct.cls, false);
    const emb = EMBLEMS[acct.equippedEmblem] || EMBLEMS.die;
    const fullName = formatPlayerTitle(acct.name, acct.equippedTitle);
    container.className = `nameplate-preview frame-${acct.equippedFrame || 'common'}`;
    container.innerHTML = `
      <span class="np-emblem" style="color:${color}">${emb.svg}</span>
      <div class="np-text">
        <div class="np-name" style="color:${color}">${escapeHtml(fullName)}</div>
        <div class="np-sub mono-num">Lv ${acct.level} ${WOW_CLASSES[acct.cls].label} · ${formatGold(acct.gold)}</div>
      </div>
    `;
  }

  function renderTopbarAccount() {
    const acct = activeAccount();
    el.btnAccount.hidden = !acct;
    if (!acct) return;
    const emb = EMBLEMS[acct.equippedEmblem] || EMBLEMS.die;
    el.acctPillEmblem.innerHTML = emb.svg;
    el.acctPillEmblem.style.color = classColor(acct.cls, false);
    el.acctPillName.textContent = acct.name;
    el.acctPillName.style.color = classColor(acct.cls, false);
    el.acctPillMeta.textContent = `${formatGold(acct.gold)} · ${achievementPoints(acct)} pts`;
    el.btnAccount.className = `account-pill frame-${acct.equippedFrame || 'common'}`;
    if (!el.viewLobby.hidden) renderNameplateInto(el.lobbyNameplate, acct);
  }

  // --- Room Snapshot & Player Descriptor ---
  function myPlayerDescriptor(idOverride = null) {
    const acct = activeAccount();
    return {
      id: idOverride || ui.myPeerId,
      name: acct.name,
      cls: acct.cls,
      title: acct.equippedTitle,
      emblem: acct.equippedEmblem,
      frame: acct.equippedFrame,
      net: 0,
      perks: [], // array of perk ids (max 3)
      spentPerks: [] // perk ids used this round
    };
  }

  function makeInitialRoom(code, hostPlayer, ruleset) {
    return {
      code,
      hostId: hostPlayer.id,
      ruleset, // 'perks' | 'classic'
      wager: 100,
      mult: 10,
      players: [hostPlayer],
      round: {
        active: false,
        finished: false,
        startMax: 1000,
        currentMax: 1000,
        potBonusMult: 1,
        turnIndex: 0,
        rollSeq: 0,
        lastRoll: null,
        loserId: null,
        winnerIds: []
      }
    };
  }

  // --- Transport (Online 2-3P MQTT + BroadcastChannel) ---
  const stateTopic = (c) => `${TOPIC_PREFIX}/${c}/state`;
  const eventTopic = (c) => `${TOPIC_PREFIX}/${c}/events`;

  function closeTransport() {
    clearInterval(joinRetryTimer); joinRetryTimer = null;
    clearTimeout(botTimer);
    if (mqtt) { mqtt.close(); mqtt = null; }
    if (bc) { bc.close(); bc = null; }
  }

  function sendPacket(kind, payload, retain = false) {
    const msg = { msgId: ui.myPeerId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), kind, from: ui.myPeerId, payload };
    seenMsgs.add(msg.msgId);
    if (seenMsgs.size > 400) seenMsgs.delete(seenMsgs.values().next().value);
    if (ui.mode === 'online' && ui.roomCode) {
      const topic = kind === 'state' ? stateTopic(ui.roomCode) : eventTopic(ui.roomCode);
      if (mqtt) mqtt.publish(topic, msg, retain);
      if (bc) { try { bc.postMessage({ topic, msg }); } catch {} }
    }
  }

  function broadcastState() { if (room && ui.mode === 'online' && ui.isHost) sendPacket('state', room, true); }

  function connectOnline(code, asHost, preferredBroker = 0) {
    closeTransport();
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
      bc = new BroadcastChannel(`wow-deathroll-preview-${code}`);
      bc.onmessage = (ev) => { if (ev.data && ev.data.msg) handleInbound(ev.data.topic, ev.data.msg, true); };
    }

    mqtt = new MiniMqtt(
      BROKERS,
      () => { if (ui.isHost && room) broadcastState(); else sendPacket('join', myPlayerDescriptor()); },
      (topic, text) => handleInbound(topic, text, false),
      (status, bIdx) => { ui.connState = status; ui.brokerIdx = bIdx; if (status === 'live') syncUrl(code); renderTopbarRoom(); }
    );
    mqtt.connect([stateTopic(code), eventTopic(code)], preferredBroker);

    if (asHost) {
      setTimeout(() => { if (ui.mode === 'online' && room) broadcastState(); }, 150);
    } else {
      let attempts = 0;
      const tryJoin = () => {
        if (ui.mode !== 'online' || ui.isHost) { clearInterval(joinRetryTimer); return; }
        const seated = room && room.players.some((p) => p.id === ui.myPeerId);
        const full = room && room.players.length >= MAX_PLAYERS;
        if (seated || full || attempts >= 8) { clearInterval(joinRetryTimer); return; }
        attempts++;
        sendPacket('join', myPlayerDescriptor());
      };
      setTimeout(tryJoin, 150);
      joinRetryTimer = setInterval(tryJoin, 2400);
    }
  }

  // --- Authoritative Round & Roguelike Perk Resolution ---
  function startNewRound(wagerOverride = null, announce = true, isDouble = false) {
    if (!room) return;
    clearTimeout(botTimer);
    ui.isDoubleRound = isDouble;
    ui.roundFlags = { lowStart: false, usedSavePerk: false };
    if (wagerOverride !== null) room.wager = Math.max(1, Math.min(1000000, Math.floor(wagerOverride)));
    const startMax = Math.max(2, room.wager * room.mult);
    room.players.forEach((p) => { p.spentPerks = []; });
    room.round = {
      active: false, finished: false, startMax, currentMax: startMax, potBonusMult: 1,
      turnIndex: 0, rollSeq: room.round.rollSeq, lastRoll: null, loserId: null, winnerIds: []
    };
    if (announce) {
      const pot = computePot();
      appendLog('system', `New round ready — Wager ${formatGold(room.wager)} (Pot ${formatGold(pot)}), start 1–${formatNum(startMax)}.`);
    }
    broadcastState();
    renderTable();
  }

  function computePot() {
    if (!room) return 0;
    const base = room.players.length >= 3 ? room.wager * (room.players.length - 1) : room.wager;
    return base * (room.round.potBonusMult || 1);
  }

  function hasUnusedPerk(player, perkId) {
    return room && room.ruleset === 'perks' && player.perks.includes(perkId) && !player.spentPerks.includes(perkId);
  }

  function resolveRollForActor(actorId, forcedValue = null, viaPerk = null) {
    if (!room || room.round.finished || room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor || actor.id !== actorId) return;

    const currentMax = room.round.currentMax;
    const isMyRoll = (ui.mode === 'gauntlet' && actor.id === 'hero') || (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'local' && actor.id === 'local_1');
    if (isMyRoll && currentMax <= 5) ui.roundFlags.lowStart = true;

    let value = forcedValue !== null ? forcedValue : secureRandomInt(currentMax);
    let perkEvent = viaPerk ? `${actor.name} used ${PERKS[viaPerk].name}!` : null;

    // Passive Death-Save Perks on rolling 1!
    if (value === 1 && hasUnusedPerk(actor, 'divine_shield')) {
      actor.spentPerks.push('divine_shield');
      value = Math.min(2, currentMax);
      perkEvent = `${actor.name}'s Divine Shield absorbed a 1 → survived at 2!`;
      if (isMyRoll) ui.roundFlags.usedSavePerk = true;
    } else if (value === 1 && hasUnusedPerk(actor, 'reincarnation')) {
      actor.spentPerks.push('reincarnation');
      value = secureRandomInt(currentMax);
      perkEvent = `${actor.name}'s Reincarnation triggered! Ankh-rerolled ${formatNum(value)} (1–${formatNum(currentMax)}).`;
      if (isMyRoll) ui.roundFlags.usedSavePerk = true;
    }

    // Passive Execute Perk (shaves -1 off safe rolls when ceiling <= 15)
    if (value > 2 && currentMax <= 15 && room.ruleset === 'perks' && actor.perks.includes('execute')) {
      value = Math.max(2, value - 1);
      perkEvent = (perkEvent ? perkEvent + ' ' : '') + `Execute shaved ceiling to ${value}!`;
    }

    const seq = room.round.rollSeq + 1;
    room.round.active = true;
    room.round.rollSeq = seq;
    room.round.lastRoll = {
      seq, playerId: actor.id, name: actor.name, cls: actor.cls,
      value, max: currentMax, perkEvent
    };

    if (value === 1) {
      room.round.currentMax = 1;
      room.round.finished = true;
      room.round.loserId = actor.id;
      const winners = room.players.filter((p) => p.id !== actor.id);
      room.round.winnerIds = winners.map((w) => w.id);
      const unitStake = room.wager * (room.round.potBonusMult || 1);
      const loserLoss = unitStake * winners.length;
      const refund = (room.ruleset === 'perks' && actor.perks.includes('soulstone')) ? Math.round(loserLoss * 0.4) : 0;
      actor.net -= (loserLoss - refund);
      winners.forEach((w) => {
        const bonus = (room.ruleset === 'perks' && w.perks.includes('goblin_tax')) ? Math.round(unitStake * 0.25) : 0;
        w.net += unitStake + bonus;
      });
    } else {
      room.round.currentMax = value;
      room.round.turnIndex = (room.round.turnIndex + 1) % room.players.length;
    }

    broadcastState();
    applyStateUpdate(room);
  }

  function useActivePerk(actorId, perkId) {
    if (!room || room.round.finished || room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor || actor.id !== actorId || !hasUnusedPerk(actor, perkId)) return;

    if (perkId === 'vanish') {
      actor.spentPerks.push('vanish');
      room.round.active = true;
      room.round.turnIndex = (room.round.turnIndex + 1) % room.players.length;
      room.round.rollSeq += 1;
      room.round.lastRoll = {
        seq: room.round.rollSeq, playerId: actor.id, name: actor.name, cls: actor.cls,
        value: room.round.currentMax, max: room.round.currentMax,
        vanished: true, perkEvent: `${actor.name} casts Vanish! Passed ceiling ${formatNum(room.round.currentMax)} to ${room.players[room.round.turnIndex].name}.`
      };
      broadcastState();
      applyStateUpdate(room);
      return;
    }

    if (perkId === 'bloodlust') {
      actor.spentPerks.push('bloodlust');
      room.round.active = true;
      room.round.potBonusMult = (room.round.potBonusMult || 1) * 2;
      room.round.rollSeq += 1;
      room.round.lastRoll = {
        seq: room.round.rollSeq, playerId: actor.id, name: actor.name, cls: actor.cls,
        value: room.round.currentMax, max: room.round.currentMax,
        bloodlust: true, perkEvent: `${actor.name} casts Bloodlust! Pot doubled to ${formatGold(computePot())}!`
      };
      broadcastState();
      applyStateUpdate(room);
      return;
    }

    if (perkId === 'loaded_bone') {
      // Roll 2 choices locally for the active player, then submit the chosen number
      const max = room.round.currentMax;
      const a = secureRandomInt(max);
      const b = secureRandomInt(max);
      el.loadedOptions.innerHTML = [a, b].map((v, i) => `
        <button type="button" class="loaded-btn" data-val="${v}">
          <span class="muted-xs">Die ${i + 1} (1–${formatNum(max)})</span>
          <strong class="mono-num ${v === 1 ? 'val-neg' : ''}">${formatNum(v)}</strong>
          <span class="muted-xs">${v === 1 ? 'Death!' : v <= 3 ? 'Aggressive' : 'Safe'}</span>
        </button>
      `).join('');
      el.loadedOptions.querySelectorAll('.loaded-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = Number(btn.dataset.val);
          el.modalLoaded.close();
          if (ui.mode === 'online' && !ui.isHost) {
            sendPacket('perk_use', { id: ui.myPeerId, perkId: 'loaded_bone', chosenValue: chosen });
          } else {
            actor.spentPerks.push('loaded_bone');
            resolveRollForActor(actor.id, chosen, 'loaded_bone');
          }
        });
      });
      el.modalLoaded.showModal();
    }
  }

  function onRemoteMessage(msg) {
    if (msg.kind === 'state') {
      const incoming = msg.payload;
      if (!incoming || incoming.code !== ui.roomCode) return;
      if (!ui.isHost) {
        const prev = room;
        room = incoming;
        if (!prev && !room.players.some((p) => p.id === ui.myPeerId) && room.players.length < MAX_PLAYERS) {
          sendPacket('join', myPlayerDescriptor());
        }
        applyStateUpdate(room);
      }
      return;
    }

    if (msg.kind === 'chat') {
      const p = msg.payload;
      if (p && p.text) appendLog(p.emote ? 'emote' : 'say', p.emote ? `${styledName(p)} ${escapeHtml(p.text)}` : `${styledName(p)}: ${escapeHtml(p.text)}`);
      return;
    }

    if (!ui.isHost || !room) return;

    if (msg.kind === 'join' || msg.kind === 'profile_sync') {
      const p = msg.payload;
      if (!p || !p.id) return;
      const existing = room.players.find((x) => x.id === p.id);
      if (existing) {
        existing.name = p.name; existing.cls = p.cls; existing.title = p.title;
        existing.emblem = p.emblem; existing.frame = p.frame;
        if (Array.isArray(p.perks) && p.perks.length) existing.perks = p.perks.slice(0, 3);
      } else if (room.players.length < MAX_PLAYERS && msg.kind === 'join') {
        room.players.push({ ...p, net: 0, perks: [], spentPerks: [] });
        appendLog('system', `${styledName(p)} joined the table (${room.players.length}/${MAX_PLAYERS}).`);
      }
      broadcastState(); renderTable();
      return;
    }

    if (msg.kind === 'perk_pick') {
      const p = room.players.find((x) => x.id === msg.from);
      if (p && PERKS[msg.payload.perkId] && !p.perks.includes(msg.payload.perkId)) {
        if (p.perks.length >= 3) p.perks.shift();
        p.perks.push(msg.payload.perkId);
        appendLog('perk', `${styledName(p)} drafted ${PERKS[msg.payload.perkId].icon} ${PERKS[msg.payload.perkId].name}.`);
        broadcastState(); renderTable();
      }
      return;
    }

    if (msg.kind === 'perk_use') {
      const { perkId, chosenValue } = msg.payload || {};
      const actor = room.players[room.round.turnIndex];
      if (!actor || actor.id !== msg.from) return;
      if (perkId === 'loaded_bone' && Number.isFinite(chosenValue) && hasUnusedPerk(actor, 'loaded_bone')) {
        actor.spentPerks.push('loaded_bone');
        resolveRollForActor(actor.id, Math.max(1, Math.min(room.round.currentMax, chosenValue)), 'loaded_bone');
      } else {
        useActivePerk(msg.from, perkId);
      }
      return;
    }

    if (msg.kind === 'roll_req') {
      resolveRollForActor(msg.from);
      return;
    }

    if (msg.kind === 'leave') {
      const idx = room.players.findIndex((x) => x.id === msg.from);
      if (idx !== -1 && msg.from !== ui.myPeerId) {
        const [rem] = room.players.splice(idx, 1);
        appendLog('system', `${styledName(rem)} left the table.`);
        if (room.round.turnIndex >= room.players.length) room.round.turnIndex = 0;
        broadcastState(); renderTable();
      }
    }
  }

  function applyStateUpdate(snapshot) {
    const lr = snapshot.round.lastRoll;
    if (lr && lr.seq > ui.lastRollSeq) {
      ui.lastRollSeq = lr.seq;
      if (lr.vanished || lr.bloodlust) {
        playPerkCue();
        appendLog('perk', escapeHtml(lr.perkEvent));
        renderTable();
        scheduleBotIfNeeded();
      } else {
        animateRoll(lr, snapshot);
      }
    } else {
      renderTable();
      scheduleBotIfNeeded();
    }
  }

  function animateRoll(lr, snapshot) {
    cancelAnimationFrame(rollFrame);
    ui.animating = true;
    renderControlsOnly();
    const duration = lr.max <= 10 ? 460 : 300;
    const start = performance.now();
    let lastTick = 0;

    el.rollNumber.classList.remove('is-dead', 'is-clutch', 'is-impact');
    el.rollNumber.classList.add('is-rolling');

    function finish() {
      ui.animating = false;
      el.rollNumber.classList.remove('is-rolling');
      el.rollNumber.classList.add('is-impact');
      setTimeout(() => el.rollNumber.classList.remove('is-impact'), 150);

      if (lr.perkEvent) {
        playPerkCue();
        appendLog('perk', escapeHtml(lr.perkEvent));
      }

      const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
      const isMe = lr.playerId === myId;
      const isDeath = lr.value === 1;
      const isClutch = !isDeath && lr.value === 2 && lr.max >= 5;

      if (isDeath) {
        playDeathToll();
        appendLog('death', `${styledName(lr)} rolls 1 (1-${formatNum(lr.max)})<span class="log-badge log-badge-dead">DEATH</span>`);
        if (isMe && lr.max >= 20) unlockAchievement('curse_of_1');
        recordMatchOutcome(snapshot, myId);
      } else {
        playLock(isClutch);
        const badge = isClutch ? `<span class="log-badge log-badge-clutch">CLUTCH</span>` : '';
        appendLog('roll', `${styledName(lr)} rolls <strong>${formatNum(lr.value)}</strong> (1-${formatNum(lr.max)})${badge}`);
        if (isMe && isClutch) unlockAchievement('dancing_death');
      }

      renderTable();
      scheduleBotIfNeeded();
    }

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      if (now - lastTick >= 28 + t * t * 70) {
        lastTick = now;
        el.rollNumber.textContent = formatNum(secureRandomInt(lr.max));
        playTick(360 + (1 - t) * 240);
      }
      if (t < 1) rollFrame = requestAnimationFrame(step);
      else finish();
    }
    rollFrame = requestAnimationFrame(step);
  }

  function recordMatchOutcome(snapshot, myId) {
    const acct = activeAccount();
    if (!acct) return;
    const meSeated = snapshot.players.find((p) => p.id === myId);
    if (!meSeated) return;

    acct.roundsPlayed += 1;
    const won = snapshot.round.winnerIds.includes(myId);
    const unitStake = snapshot.wager * (snapshot.round.potBonusMult || 1);

    if (won) {
      const bonus = (snapshot.ruleset === 'perks' && meSeated.perks.includes('goblin_tax')) ? Math.round(unitStake * 0.25) : 0;
      acct.gold += unitStake + bonus;
      acct.wins += 1;
      acct.winStreak += 1;
      if (acct.winStreak > acct.bestStreak) acct.bestStreak = acct.winStreak;
      grantXp(45);
      appendLog('system', `${styledName(meSeated)} wins ${formatGold(unitStake + bonus)}${bonus ? ' (incl. Goblin Tax)' : ''}!`);

      unlockAchievement('first_blood');
      if (snapshot.ruleset === 'perks') unlockAchievement('roguelike_victor');
      if (snapshot.wager >= 500) unlockAchievement('high_roller');
      if (acct.winStreak >= 3) unlockAchievement('hat_trick');
      if (ui.roundFlags.lowStart) unlockAchievement('against_odds');
      if (ui.roundFlags.usedSavePerk) unlockAchievement('bubble_hearth');
      if (ui.isDoubleRound || (ui.mode === 'gauntlet' && ui.gauntletStage >= 2)) unlockAchievement('tavern_legend');
    } else {
      const totalLoss = unitStake * (snapshot.players.length - 1);
      const refund = (snapshot.ruleset === 'perks' && meSeated.perks.includes('soulstone')) ? Math.round(totalLoss * 0.4) : 0;
      acct.gold = Math.max(0, acct.gold - (totalLoss - refund));
      acct.losses += 1;
      acct.winStreak = 0;
      grantXp(20);
      appendLog('system', `${styledName(meSeated)} pays ${formatGold(totalLoss - refund)}${refund ? ` (Soulstone saved ${formatGold(refund)})` : ''}.`);
    }

    if (acct.roundsPlayed >= 5) unlockAchievement('tavern_regular');
    saveAccounts();
    renderTopbarAccount();
  }

  function scheduleBotIfNeeded() {
    if (ui.mode !== 'gauntlet' || !room || room.round.finished || ui.animating) return;
    const actor = room.players[room.round.turnIndex];
    if (actor && actor.isBot) {
      clearTimeout(botTimer);
      botTimer = setTimeout(() => resolveRollForActor(actor.id), room.round.currentMax <= 10 ? 720 : 500);
    }
  }

  // --- Perk Drafting Modal ---
  function openPerkDraft() {
    if (!room || room.ruleset !== 'perks') return;
    const me = getMySeat();
    if (!me) return;
    const pool = Object.values(PERKS).filter((p) => !me.perks.includes(p.id));
    const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    if (shuffled.length === 0) return;

    el.draftChoices.innerHTML = shuffled.map((p) => `
      <button type="button" class="draft-card frame-${p.rarity}" data-perk="${p.id}">
        <div class="draft-head">
          <span class="draft-name">${p.icon} ${escapeHtml(p.name)}</span>
          <span class="draft-rarity" style="color:var(--rarity-${p.rarity})">${p.rarity}</span>
        </div>
        <div class="draft-desc">${escapeHtml(p.desc)}</div>
        <div class="draft-type">${p.kind === 'active' ? 'Active · Click on your turn' : 'Passive · Triggers automatically'}</div>
      </button>
    `).join('');

    el.draftChoices.querySelectorAll('.draft-card').forEach((card) => {
      card.addEventListener('click', () => {
        const pid = card.dataset.perk;
        el.modalDraft.close();
        if (ui.mode === 'online' && !ui.isHost) {
          sendPacket('perk_pick', { perkId: pid });
        } else {
          if (me.perks.length >= 3) me.perks.shift();
          me.perks.push(pid);
          playPerkCue();
          appendLog('perk', `${styledName(me)} drafted ${PERKS[pid].icon} ${PERKS[pid].name}.`);
          broadcastState();
          renderTable();
        }
      });
    });

    el.modalDraft.showModal();
  }

  function getMySeat() {
    if (!room) return null;
    if (ui.mode === 'gauntlet') return room.players[0];
    if (ui.mode === 'local') return room.players[room.round.turnIndex] || room.players[0];
    return room.players.find((p) => p.id === ui.myPeerId) || null;
  }

  // --- Table Rendering ---
  function renderTopbarRoom() {
    const inTable = !el.viewTable.hidden;
    el.btnLeave.hidden = !inTable;
    el.roomBar.hidden = !inTable;
    if (!inTable) return;

    if (ui.mode === 'gauntlet') {
      el.roomCodeBadge.textContent = `RUN ${ui.gauntletStage + 1}/5`;
      el.btnCopyLink.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = 'Solo Roguelike Gauntlet';
    } else if (ui.mode === 'local') {
      el.roomCodeBadge.textContent = 'LOCAL';
      el.btnCopyLink.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = 'Local · Same screen';
    } else {
      el.roomCodeBadge.textContent = ui.roomCode || '—';
      el.btnCopyLink.hidden = false;
      el.connDot.className = 'status-dot' + (ui.connState === 'live' ? ' is-live' : '');
      const count = room ? room.players.length : 1;
      el.connLabel.textContent = ui.connState === 'live' ? `Online · ${count}/${MAX_PLAYERS} seated` : ui.connState === 'reconnecting' ? 'Reconnecting…' : 'Connecting…';
    }
    el.iconSoundOn.hidden = !prefs.soundOn;
    el.iconSoundOff.hidden = prefs.soundOn;
  }

  function renderSeats() {
    el.seatsRow.innerHTML = '';
    if (!room) return;
    const r = room.round;
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'online' ? ui.myPeerId : null;

    room.players.forEach((p, idx) => {
      const card = document.createElement('div');
      card.className = `seat-card frame-${p.frame || 'common'}`;
      const isTurn = !r.finished && room.players.length >= 2 && r.turnIndex === idx;
      const isDead = r.finished && r.loserId === p.id;
      const isWin = r.finished && r.winnerIds.includes(p.id);
      if (isTurn) card.classList.add('is-turn');
      if (isDead) card.classList.add('is-dead');
      if (isWin) card.classList.add('is-winner');

      const color = classColor(p.cls, false);
      const emb = EMBLEMS[p.emblem] || EMBLEMS.die;
      const fullName = p.isBot ? p.name : formatPlayerTitle(p.name, p.title || 'none');
      const perkIcons = (p.perks || []).map((id) => PERKS[id] ? PERKS[id].icon : '').join(' ');
      const subText = p.isBot
        ? `${p.botTitle}${perkIcons ? ' · ' + perkIcons : ''}`
        : `${p.net === 0 ? WOW_CLASSES[p.cls].label : (p.net > 0 ? '+' : '') + formatGold(p.net)}${perkIcons ? ' · ' + perkIcons : ''}`;

      const tag = isDead ? `<span class="seat-tag tag-dead">Dead</span>`
        : isWin ? `<span class="seat-tag tag-win">Win</span>`
        : isTurn ? `<span class="seat-tag tag-turn">Rolling</span>` : '';

      card.innerHTML = `
        <div class="seat-left">
          <span class="np-emblem" style="color:${color}">${emb.svg}</span>
          <div class="seat-meta">
            <div class="seat-name" style="color:${color}">${escapeHtml(fullName)}${p.id === myId ? ' (You)' : ''}</div>
            <div class="seat-sub mono-num">${escapeHtml(subText)}</div>
          </div>
        </div>
        ${tag}
      `;
      el.seatsRow.appendChild(card);
    });

    if (ui.mode === 'online' && room.players.length < MAX_PLAYERS) {
      const empty = document.createElement('button');
      empty.type = 'button';
      empty.className = 'seat-card seat-empty';
      empty.textContent = room.players.length === 1 ? '+ Copy invite link for friend' : '+ Invite 3rd player';
      empty.addEventListener('click', copyInviteLink);
      el.seatsRow.appendChild(empty);
    }
  }

  function renderPerksTray() {
    const show = room && room.ruleset === 'perks';
    el.perksTray.hidden = !show;
    if (!show) return;

    const me = getMySeat();
    const r = room.round;
    const isMyTurn = me && !r.finished && room.players.length >= 2 && room.players[r.turnIndex]?.id === me.id && !ui.animating;
    const canDraft = me && me.perks.length < 3 && (!r.active || r.finished) && ui.mode !== 'gauntlet';
    el.btnDraftPerk.hidden = !canDraft;

    if (!me || me.perks.length === 0) {
      el.perksList.innerHTML = `<span class="muted-xs">No perks drafted yet — click <strong>Draft Perk</strong> to build your roguelike loadout.</span>`;
      return;
    }

    el.perksList.innerHTML = '';
    me.perks.forEach((pid) => {
      const p = PERKS[pid]; if (!p) return;
      const spent = (me.spentPerks || []).includes(pid);
      const usable = p.kind === 'active' && isMyTurn && !spent;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perk-chip frame-${p.rarity} ${usable ? 'is-usable' : ''} ${spent ? 'is-spent' : ''}`;
      btn.disabled = !usable;
      btn.title = p.desc;
      btn.innerHTML = `
        <span>${p.icon} <strong>${escapeHtml(p.name)}</strong></span>
        <span class="perk-chip-meta">${spent ? 'Used' : p.kind === 'active' ? (usable ? 'Cast' : 'Active') : 'Passive'}</span>
      `;
      if (usable) {
        btn.addEventListener('click', () => {
          if (ui.mode === 'online' && !ui.isHost) {
            if (pid === 'loaded_bone') useActivePerk(me.id, 'loaded_bone');
            else sendPacket('perk_use', { id: ui.myPeerId, perkId: pid });
          } else {
            useActivePerk(me.id, pid);
          }
        });
      }
      el.perksList.appendChild(btn);
    });
  }

  function renderControlsOnly() {
    if (!room) return;
    const r = room.round;
    const isGauntlet = ui.mode === 'gauntlet';
    const canEdit = !isGauntlet && (ui.mode === 'local' || ui.isHost) && (!r.active || r.finished);

    el.wagerControls.hidden = isGauntlet;
    el.gauntletBanner.hidden = !isGauntlet;
    if (isGauntlet) {
      const boss = GAUNTLET_BOSSES[ui.gauntletStage];
      el.gauntletStageLabel.textContent = `Stage ${ui.gauntletStage + 1} / ${GAUNTLET_BOSSES.length}`;
      el.gauntletBossLabel.textContent = `${boss.name} (${formatGold(boss.wager)})`;
    }

    el.wagerBar.classList.toggle('is-locked', !isGauntlet && !canEdit);
    el.inputWager.value = room.wager;
    el.inputWager.disabled = !canEdit;
    el.wagerChips.forEach((c) => { c.disabled = !canEdit; c.classList.toggle('is-active', Number(c.dataset.wager) === room.wager); });
    el.btnRulesetToggle.hidden = isGauntlet;
    el.btnRulesetToggle.disabled = !canEdit;
    el.btnRulesetToggle.textContent = room.ruleset === 'perks' ? 'Perks: ON' : 'Perks: OFF';
    el.btnRulesetToggle.classList.toggle('is-active', room.ruleset === 'perks');
    el.btnMult.hidden = isGauntlet;
    el.btnMult.disabled = !canEdit;
    el.btnMult.textContent = `Start: ${room.mult}×`;
    el.btnLocalSeats.hidden = ui.mode !== 'local';
    if (ui.mode === 'local') {
      el.btnLocalSeats.disabled = r.active && !r.finished;
      el.btnLocalSeats.textContent = room.players.length === 2 ? '2P · + Add 3rd' : '3P · Drop to 2P';
    }

    el.btnRoll.hidden = r.finished;
    el.postRoundActions.hidden = !r.finished;

    if (!r.finished) {
      if (room.players.length < 2) {
        el.btnRoll.disabled = true;
        el.btnRollLabel.textContent = 'Waiting for 2nd player…';
        el.btnRollHint.hidden = true;
      } else {
        const actor = room.players[r.turnIndex];
        const isMyTurn = ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot) || (ui.mode === 'online' && actor.id === ui.myPeerId);
        el.btnRoll.disabled = ui.animating || !isMyTurn;
        el.btnRollLabel.textContent = isMyTurn ? `/roll ${r.currentMax}` : `${actor.name} rolling…`;
        el.btnRollHint.hidden = !isMyTurn;
      }
    } else if (isGauntlet) {
      const won = r.winnerIds.includes('hero');
      const moreBosses = ui.gauntletStage < GAUNTLET_BOSSES.length - 1;
      el.btnRematch.disabled = false;
      el.btnDouble.hidden = true;
      if (won && moreBosses) {
        el.rematchText.textContent = 'Draft Perk & Next Boss';
        el.rematchWager.textContent = `Stage ${ui.gauntletStage + 2}/5`;
      } else if (won) {
        el.rematchText.textContent = 'Gauntlet Cleared! Play Again';
        el.rematchWager.textContent = 'New Run';
      } else {
        el.rematchText.textContent = 'Run Ended — Retry Gauntlet';
        el.rematchWager.textContent = 'Stage 1/5';
      }
    } else {
      const canHostNext = ui.mode === 'local' || ui.isHost;
      el.btnDouble.hidden = false;
      el.btnRematch.disabled = !canHostNext;
      el.btnDouble.disabled = !canHostNext;
      el.rematchText.textContent = 'Rematch';
      el.rematchWager.textContent = formatGold(room.wager);
      el.doubleWager.textContent = formatGold(room.wager * 2);
    }
  }

  function renderTable() {
    renderTopbarRoom();
    renderTopbarAccount();
    if (!room) {
      el.turnBanner.textContent = `Joining table ${ui.roomCode}…`;
      el.rollNumber.textContent = '—';
      el.rollSubline.textContent = 'Waiting for host to sync table state';
      el.btnRoll.disabled = true; el.btnRollLabel.textContent = 'Joining…'; el.btnRollHint.hidden = true;
      return;
    }

    renderSeats();
    renderPerksTray();
    const r = room.round;
    const pot = computePot();
    el.rangeReadout.textContent = `1 – ${formatNum(r.currentMax)}`;
    const odds = (1 / Math.max(1, r.currentMax)) * 100;
    el.oddsReadout.textContent = odds >= 10 ? `${odds.toFixed(1)}%` : `${odds.toFixed(2)}%`;
    el.potReadout.textContent = formatGold(pot);

    el.stage.setAttribute('data-danger', r.finished ? 'dead' : r.currentMax <= 10 ? 'high' : 'low');
    el.rollNumber.classList.remove('is-dead', 'is-clutch');

    if (r.finished) {
      el.rollNumber.textContent = '1';
      el.rollNumber.classList.add('is-dead');
      const loser = room.players.find((p) => p.id === r.loserId);
      const winners = room.players.filter((p) => r.winnerIds.includes(p.id));
      el.turnBanner.textContent = `${loser ? loser.name : 'Player'} rolled 1 — Death`;
      el.rollSubline.textContent = winners.length > 1
        ? `${loser.name} pays ${formatGold(room.wager * r.potBonusMult)} to each survivor (${formatGold(pot)} pot)`
        : `${winners[0].name} wins ${formatGold(pot)}`;
    } else if (room.players.length < 2) {
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = 'Waiting for 1–2 players';
      el.rollSubline.textContent = `Share code ${ui.roomCode} or copy the invite link above`;
    } else if (!r.lastRoll) {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = isMe ? 'Your turn to open' : `${actor.name} opens the roll`;
      el.rollSubline.textContent = `Roll 1–${formatNum(r.currentMax)} · First to hit 1 pays ${formatGold(pot)}`;
    } else {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.lastRoll.value);
      if (r.lastRoll.value === 2) el.rollNumber.classList.add('is-clutch');
      el.turnBanner.textContent = isMe ? 'Your turn!' : `${actor.name}'s turn`;
      el.rollSubline.textContent = r.lastRoll.perkEvent || `${r.lastRoll.name} rolled ${formatNum(r.lastRoll.value)} (1–${formatNum(r.lastRoll.max)}) · Next ceiling ${formatNum(r.currentMax)}`;
    }

    const logPct = r.finished ? 0 : r.startMax <= 2 ? 100 : Math.max(3, (Math.log(r.currentMax) / Math.log(r.startMax)) * 100);
    el.decayFill.style.width = `${logPct.toFixed(1)}%`;
    el.rollsCount.textContent = r.lastRoll ? `Ceiling ${formatNum(r.currentMax)}` : 'Ready';
    el.startMaxLabel.textContent = formatNum(r.startMax);
    renderControlsOnly();
  }

  // --- Profile Modal (Titles, Emblems & Frames, Achievements, Test Sandbox Tools) ---
  function renderProfileModal() {
    const acct = activeAccount(); if (!acct) return;
    renderNameplateInto(el.modalNameplatePreview, acct);
    const xpNeeded = acct.level * 100;
    el.profileLevelLine.textContent = `Level ${acct.level} · ${acct.xp} / ${xpNeeded} XP`;
    el.profileXpFill.style.width = `${Math.min(100, (acct.xp / xpNeeded) * 100)}%`;
    el.profileStatsMini.textContent = `${acct.wins}W–${acct.losses}L · Streak ${acct.bestStreak} · ${achievementPoints(acct)} pts`;

    el.profileTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.ptab === ui.activeProfileTab));
    const tab = ui.activeProfileTab;

    if (tab === 'titles') {
      el.profileTabBody.innerHTML = `<div class="cosmetic-list">${TITLES.map((t) => {
        const unlocked = acct.unlockedTitles.includes(t.id);
        const equipped = acct.equippedTitle === t.id;
        return `
          <div class="cosmetic-item ${equipped ? 'is-equipped' : ''} ${!unlocked ? 'is-locked' : ''}">
            <div>
              <strong>${escapeHtml(t.format(acct.name))}</strong>
              <div class="muted-xs">${escapeHtml(t.hint)}</div>
            </div>
            ${unlocked
              ? `<button type="button" class="${equipped ? 'chip is-active' : 'ghost-btn'} equip-title" data-id="${t.id}">${equipped ? 'Equipped' : 'Equip'}</button>`
              : `<span class="muted-xs">Locked</span>`}
          </div>`;
      }).join('')}</div>`;
      el.profileTabBody.querySelectorAll('.equip-title').forEach((b) => b.addEventListener('click', () => {
        acct.equippedTitle = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
    } else if (tab === 'emblems') {
      el.profileTabBody.innerHTML = `
        <div class="field-label">Emblems</div>
        <div class="cosmetic-grid">${Object.entries(EMBLEMS).map(([id, e]) => {
          const unlocked = acct.unlockedEmblems.includes(id);
          const eq = acct.equippedEmblem === id;
          return `<button type="button" class="grid-card equip-emblem ${eq ? 'is-equipped' : ''}" data-id="${id}" ${!unlocked ? 'disabled' : ''} title="${escapeHtml(e.hint || e.name)}">
            <span style="color:${classColor(acct.cls, false)}">${e.svg}</span>
            <span>${escapeHtml(e.name)}</span>
            <span class="muted-xs">${eq ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}</span>
          </button>`;
        }).join('')}</div>
        <div class="field-label" style="margin-top:6px">Nameplate Frames</div>
        <div class="cosmetic-grid">${FRAMES.map((f) => {
          const unlocked = acct.unlockedFrames.includes(f.id);
          const eq = acct.equippedFrame === f.id;
          return `<button type="button" class="grid-card frame-${f.id} equip-frame ${eq ? 'is-equipped' : ''}" data-id="${f.id}" ${!unlocked ? 'disabled' : ''} title="${escapeHtml(f.hint)}">
            <strong style="color:var(--rarity-${f.id})">${escapeHtml(f.rarity)}</strong>
            <span>${escapeHtml(f.name)}</span>
            <span class="muted-xs">${eq ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}</span>
          </button>`;
        }).join('')}</div>`;
      el.profileTabBody.querySelectorAll('.equip-emblem').forEach((b) => b.addEventListener('click', () => {
        acct.equippedEmblem = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
      el.profileTabBody.querySelectorAll('.equip-frame').forEach((b) => b.addEventListener('click', () => {
        acct.equippedFrame = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
    } else if (tab === 'achievements') {
      el.profileTabBody.innerHTML = `<div class="cosmetic-list">${ACHIEVEMENTS.map((a) => {
        const done = acct.achievements.includes(a.id);
        return `
          <div class="ach-item ${done ? 'is-unlocked' : ''}">
            <div>
              <strong>${done ? '🏆 ' : ''}${escapeHtml(a.name)}</strong>
              <div class="muted-xs">${escapeHtml(a.desc)}</div>
              <div class="muted-xs gold-text">${escapeHtml(a.reward)}</div>
            </div>
            <span class="ach-pts">${done ? '✓ ' : ''}${a.pts} pts</span>
          </div>`;
      }).join('')}</div>`;
    } else {
      el.profileTabBody.innerHTML = `
        <p class="mode-desc">Preview sandbox controls for testing cosmetics, gold balance, and achievement popups.</p>
        <div class="sandbox-grid">
          <button type="button" class="secondary-btn" id="sb-gold">+1,000g &amp; +100 XP</button>
          <button type="button" class="secondary-btn" id="sb-unlock-all">Unlock All Titles &amp; Gear</button>
          <button type="button" class="secondary-btn" id="sb-toast">Test Achievement Toast</button>
          <button type="button" class="ghost-btn" id="sb-reset">Reset This Account</button>
        </div>
      `;
      $('sb-gold').addEventListener('click', () => { acct.gold += 1000; grantXp(100); saveAccounts(); renderProfileModal(); });
      $('sb-unlock-all').addEventListener('click', () => {
        acct.unlockedTitles = TITLES.map((t) => t.id);
        acct.unlockedEmblems = Object.keys(EMBLEMS);
        acct.unlockedFrames = FRAMES.map((f) => f.id);
        ACHIEVEMENTS.forEach((a) => { if (!acct.achievements.includes(a.id)) acct.achievements.push(a.id); });
        acct.level = Math.max(acct.level, 5);
        saveAccounts(); renderProfileModal(); renderTopbarAccount();
        showAchievementToast({ name: 'Sandbox Master', pts: 255, reward: 'All titles, emblems & frames unlocked!' });
      });
      $('sb-toast').addEventListener('click', () => {
        const sample = ACHIEVEMENTS.find((a) => !acct.achievements.includes(a.id)) || ACHIEVEMENTS[0];
        showAchievementToast(sample);
      });
      $('sb-reset').addEventListener('click', () => {
        accounts[ui.activeAcctKey] = createAccountRecord(acct.name, acct.cls, '', 'die');
        accounts[ui.activeAcctKey].pinHash = acct.pinHash;
        saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      });
    }
  }

  function syncProfileToRoom() {
    if (!room) return;
    const acct = activeAccount(); if (!acct) return;
    const me = getMySeat();
    if (me) {
      me.name = acct.name; me.title = acct.equippedTitle; me.emblem = acct.equippedEmblem; me.frame = acct.equippedFrame;
      if (ui.mode === 'online') {
        if (ui.isHost) broadcastState();
        else sendPacket('profile_sync', { ...myPlayerDescriptor(), perks: me.perks });
      }
      renderSeats();
    }
  }

  // --- Navigation Between Views ---
  function showAuthView() {
    closeTransport(); room = null; ui.roomCode = null;
    el.viewLobby.hidden = true; el.viewTable.hidden = true; el.viewAuth.hidden = false;
    el.inviteAuthNote.hidden = !ui.inviteCode;
    if (ui.inviteCode) el.inviteAuthCode.textContent = ui.inviteCode;
    renderTopbarAccount(); renderTopbarRoom(); renderSavedAccounts();
  }

  function showLobbyView() {
    const acct = activeAccount();
    if (!acct) { showAuthView(); return; }
    closeTransport(); room = null; ui.roomCode = null; ui.isHost = false;
    el.viewAuth.hidden = true; el.viewTable.hidden = true; el.viewLobby.hidden = false;
    renderTopbarAccount(); renderTopbarRoom();
    renderNameplateInto(el.lobbyNameplate, acct);

    const hasInvite = Boolean(ui.inviteCode);
    el.inviteLobbyBanner.hidden = !hasInvite;
    el.lobbyInviteActions.hidden = !hasInvite;
    el.lobbyDefaultActions.hidden = hasInvite;
    if (hasInvite) {
      el.inviteLobbyCode.textContent = ui.inviteCode;
      el.btnJoinInvite.textContent = `Join Table ${ui.inviteCode}`;
    } else {
      syncUrl(null);
    }
  }

  function showTableView() {
    el.viewAuth.hidden = true; el.viewLobby.hidden = true; el.viewTable.hidden = false;
    el.chatLog.innerHTML = ''; ui.lastRollSeq = 0;
    renderTopbarRoom(); renderTopbarAccount();
  }

  function renderSavedAccounts() {
    const list = Object.entries(accounts);
    el.savedAccountsWrap.hidden = list.length === 0;
    el.savedAccountsList.innerHTML = list.map(([key, a]) => {
      const emb = EMBLEMS[a.equippedEmblem] || EMBLEMS.die;
      return `
        <button type="button" class="saved-item frame-${a.equippedFrame}" data-key="${escapeHtml(key)}">
          <span class="seat-left">
            <span class="acct-emblem" style="color:${classColor(a.cls, false)}">${emb.svg}</span>
            <span><strong style="color:${classColor(a.cls, false)}">${escapeHtml(formatPlayerTitle(a.name, a.equippedTitle))}</strong><br/><span class="muted-xs">Lv ${a.level} · ${formatGold(a.gold)} · ${a.achievements.length}/${ACHIEVEMENTS.length} ach</span></span>
          </span>
          <span class="muted-xs">Sign in →</span>
        </button>`;
    }).join('');
    el.savedAccountsList.querySelectorAll('.saved-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveAccount(btn.dataset.key);
        showLobbyView();
      });
    });
  }

  // --- Game Mode Launchers ---
  function createOnlineRoom() {
    const code = genCode();
    room = makeInitialRoom(code, myPlayerDescriptor(), ui.ruleset);
    showTableView();
    appendLog('system', `Preview table ${code} created (${ui.ruleset === 'perks' ? 'Roguelike Perks' : 'Classic'}). Share link to invite 1–2 friends.`);
    connectOnline(code, true, 0);
    renderTable();
  }

  function joinOnlineRoom(code, brokerIdx = 0) {
    const clean = sanitizeCode(code);
    if (clean.length < 3) { el.inputJoinCode.focus(); return; }
    ui.inviteCode = null;
    room = null;
    showTableView();
    appendLog('system', `Joining table ${clean}…`);
    connectOnline(clean, false, brokerIdx);
    renderTable();
  }

  function startLocalTable() {
    closeTransport();
    ui.mode = 'local'; ui.isHost = true; ui.roomCode = null; syncUrl(null);
    room = makeInitialRoom('LOCAL', myPlayerDescriptor('local_1'), ui.ruleset);
    room.players.push({ id: 'local_2', name: 'Jaina', cls: 'mage', title: 'none', emblem: 'star', frame: 'rare', net: 0, perks: [], spentPerks: [] });
    showTableView();
    appendLog('system', `Local 2P table ready (${ui.ruleset === 'perks' ? 'Perks ON' : 'Classic'}).`);
    renderTable();
  }

  function startGauntletRun(stageIdx = 0, carryPerks = []) {
    closeTransport();
    ui.mode = 'gauntlet'; ui.isHost = true; ui.roomCode = null; ui.gauntletStage = stageIdx; syncUrl(null);
    const boss = GAUNTLET_BOSSES[stageIdx];
    const hero = myPlayerDescriptor('hero');
    hero.perks = carryPerks.slice(0, 3);
    room = makeInitialRoom('GAUNTLET', hero, 'perks');
    room.wager = boss.wager;
    room.mult = 10;
    room.players.push({
      id: 'boss', name: boss.name, cls: boss.cls, title: 'none', botTitle: boss.title,
      emblem: boss.emblem, frame: boss.frame, isBot: true, net: 0, perks: [...boss.perks], spentPerks: []
    });
    if (stageIdx === 0) showTableView();
    startNewRound(boss.wager, false, false);
    appendLog('system', `Gauntlet Stage ${stageIdx + 1}/5: ${styledName(room.players[1])} challenges you for ${formatGold(boss.wager)}!`);
    openPerkDraft();
  }

  function triggerRoll() {
    if (!room || room.round.finished || ui.animating || room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor) return;
    if (ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot)) {
      resolveRollForActor(actor.id);
    } else if (ui.mode === 'online' && actor.id === ui.myPeerId) {
      if (ui.isHost) resolveRollForActor(ui.myPeerId);
      else sendPacket('roll_req', { id: ui.myPeerId });
    }
  }

  async function copyInviteLink() {
    const url = shareUrl();
    try { await navigator.clipboard.writeText(url); } catch {
      const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    el.btnCopyLink.textContent = 'Copied!'; el.btnCopyLink.classList.add('is-copied');
    setTimeout(() => { el.btnCopyLink.textContent = 'Copy Link'; el.btnCopyLink.classList.remove('is-copied'); }, 1500);
  }

  // --- Wire UI ---
  Object.entries(WOW_CLASSES).forEach(([k, v]) => {
    const o = document.createElement('option'); o.value = k; o.textContent = v.label; el.signupClass.appendChild(o);
  });
  el.signupClass.value = 'shaman';

  Object.entries(EMBLEMS).filter(([, e]) => e.starter).forEach(([id, e]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `emblem-opt ${id === ui.selectedStarterEmblem ? 'is-selected' : ''}`;
    b.dataset.emblem = id;
    b.innerHTML = `${e.svg}<span>${e.name.split(' ')[0]}</span>`;
    b.addEventListener('click', () => {
      ui.selectedStarterEmblem = id;
      el.signupEmblems.querySelectorAll('.emblem-opt').forEach((x) => x.classList.toggle('is-selected', x === b));
    });
    el.signupEmblems.appendChild(b);
  });

  el.tabSignup.addEventListener('click', () => {
    el.tabSignup.classList.add('is-active'); el.tabSignin.classList.remove('is-active');
    el.formSignup.hidden = false; el.formSignin.hidden = true;
  });
  el.tabSignin.addEventListener('click', () => {
    el.tabSignin.classList.add('is-active'); el.tabSignup.classList.remove('is-active');
    el.formSignin.hidden = false; el.formSignup.hidden = true;
  });

  el.formSignup.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.signupName.value.trim().slice(0, 18);
    if (name.length < 2) { el.signupError.textContent = 'Name must be at least 2 characters.'; el.signupError.hidden = false; return; }
    const key = name.toLowerCase();
    if (accounts[key]) { el.signupError.textContent = 'That character already exists. Use Sign In instead.'; el.signupError.hidden = false; return; }
    el.signupError.hidden = true;
    accounts[key] = createAccountRecord(name, el.signupClass.value, el.signupPin.value, ui.selectedStarterEmblem);
    saveAccounts();
    setActiveAccount(key);
    el.signupName.value = ''; el.signupPin.value = '';
    showLobbyView();
  });

  el.formSignin.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = el.signinName.value.trim().toLowerCase();
    const acct = accounts[key];
    if (!acct) { el.signinError.textContent = 'Account not found in this browser.'; el.signinError.hidden = false; return; }
    if (acct.pinHash && simpleHash(el.signinPin.value) !== acct.pinHash) {
      el.signinError.textContent = 'Incorrect PIN / passphrase.'; el.signinError.hidden = false; return;
    }
    el.signinError.hidden = true;
    setActiveAccount(key);
    el.signinName.value = ''; el.signinPin.value = '';
    showLobbyView();
  });

  [el.rulePerks, el.ruleClassic].forEach((btn) => btn.addEventListener('click', () => {
    ui.ruleset = btn.dataset.rule; prefs.defaultRule = ui.ruleset; savePrefs();
    el.rulePerks.classList.toggle('is-active', ui.ruleset === 'perks');
    el.ruleClassic.classList.toggle('is-active', ui.ruleset === 'classic');
  }));
  el.rulePerks.classList.toggle('is-active', ui.ruleset === 'perks');
  el.ruleClassic.classList.toggle('is-active', ui.ruleset === 'classic');

  el.btnCreateRoom.addEventListener('click', createOnlineRoom);
  el.joinForm.addEventListener('submit', (e) => { e.preventDefault(); joinOnlineRoom(el.inputJoinCode.value, 0); });
  el.btnJoinInvite.addEventListener('click', () => joinOnlineRoom(ui.inviteCode, ui.inviteBroker));
  el.btnCancelInvite.addEventListener('click', () => { ui.inviteCode = null; showLobbyView(); });
  el.btnStartGauntlet.addEventListener('click', () => startGauntletRun(0, []));
  el.btnPlayLocal.addEventListener('click', startLocalTable);
  el.btnSwitchAccount.addEventListener('click', () => { setActiveAccount(null); showAuthView(); });

  el.btnCopyLink.addEventListener('click', copyInviteLink);
  el.btnLeave.addEventListener('click', () => {
    if (ui.mode === 'online') sendPacket('leave', { id: ui.myPeerId });
    ui.inviteCode = null;
    showLobbyView();
  });

  el.wagerChips.forEach((c) => c.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(Number(c.dataset.wager), false);
  }));
  el.inputWager.addEventListener('change', () => {
    if (!room || ui.mode === 'gauntlet' || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(Number(el.inputWager.value) || 100, false);
  });
  el.btnRulesetToggle.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    room.ruleset = room.ruleset === 'perks' ? 'classic' : 'perks';
    broadcastState(); renderTable();
  });
  el.btnMult.addEventListener('click', () => {
    if (!room || ui.mode === 'gauntlet' || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    room.mult = room.mult === 10 ? 1 : 10;
    startNewRound(null, false);
  });
  el.btnLocalSeats.addEventListener('click', () => {
    if (!room || ui.mode !== 'local' || (room.round.active && !room.round.finished)) return;
    if (room.players.length === 2) room.players.push({ id: 'local_3', name: 'Valeera', cls: 'rogue', title: 'none', emblem: 'axe', frame: 'uncommon', net: 0, perks: [], spentPerks: [] });
    else room.players.pop();
    startNewRound(null, false);
  });

  el.btnDraftPerk.addEventListener('click', openPerkDraft);
  el.btnCloseDraft.addEventListener('click', () => el.modalDraft.close());
  el.btnRoll.addEventListener('click', triggerRoll);

  el.btnRematch.addEventListener('click', () => {
    if (!room) return;
    if (ui.mode === 'gauntlet') {
      const won = room.round.winnerIds.includes('hero');
      if (won && ui.gauntletStage < GAUNTLET_BOSSES.length - 1) {
        startGauntletRun(ui.gauntletStage + 1, room.players[0].perks);
      } else {
        startGauntletRun(0, []);
      }
      return;
    }
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(null, true, false);
  });

  el.btnDouble.addEventListener('click', () => {
    if (!room || (ui.mode === 'online' && !ui.isHost)) return;
    startNewRound(room.wager * 2, true, true);
  });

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

  // Profile modal wiring
  const openProfile = () => { renderProfileModal(); el.modalProfile.showModal(); };
  el.btnAccount.addEventListener('click', openProfile);
  el.btnOpenProfile.addEventListener('click', openProfile);
  el.btnCloseProfile.addEventListener('click', () => el.modalProfile.close());
  el.btnDoneProfile.addEventListener('click', () => el.modalProfile.close());
  el.btnSignout.addEventListener('click', () => { el.modalProfile.close(); setActiveAccount(null); showAuthView(); });
  el.profileTabs.forEach((t) => t.addEventListener('click', () => { ui.activeProfileTab = t.dataset.ptab; renderProfileModal(); }));

  el.btnSound.addEventListener('click', () => { prefs.soundOn = !prefs.soundOn; savePrefs(); renderTopbarRoom(); if (prefs.soundOn) playTick(520); });
  el.btnTheme.addEventListener('click', () => {
    prefs.theme = isDarkTheme() ? 'light' : 'dark'; applyTheme(); savePrefs();
    renderTopbarAccount(); if (room) renderSeats(); if (el.modalProfile.open) renderProfileModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || el.viewTable.hidden || el.modalProfile.open || el.modalDraft.open || el.modalLoaded.open) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (!el.btnRoll.hidden && !el.btnRoll.disabled) triggerRoll();
  });

  window.addEventListener('beforeunload', () => { if (ui.mode === 'online' && ui.roomCode) sendPacket('leave', { id: ui.myPeerId }); });

  // --- Boot ---
  applyTheme();
  const params = new URLSearchParams(window.location.search);
  const invited = sanitizeCode(params.get('code'));
  if (invited.length >= 3) { ui.inviteCode = invited; ui.inviteBroker = Number(params.get('b')) || 0; }

  if (activeAccount()) showLobbyView();
  else showAuthView();
})();
