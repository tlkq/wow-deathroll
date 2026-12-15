(() => {
  'use strict';

  const {
    WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS, PERKS, GAUNTLET_BOSSES
  } = window.DR_CATALOG;

  const MAX_PLAYERS = 3;
  // /preview/ runs this same file with its own rooms, accounts, and sandbox tools.
  const IS_PREVIEW = window.location.pathname.includes('/preview/');
  const TOPIC_PREFIX = IS_PREVIEW ? 'ag-wow-deathroll/preview-v2' : 'ag-wow-deathroll/v3';
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const ACCOUNTS_KEY = IS_PREVIEW ? 'wow_deathroll_preview_accounts_v1' : 'wow_deathroll_accounts_v1';
  const SESSION_ACCT_KEY = IS_PREVIEW ? 'wow_deathroll_preview_active_acct' : 'wow_deathroll_active_acct';
  const HOSTED_ROOM_KEY = IS_PREVIEW ? 'wow_dr3_preview_hosted' : 'wow_dr3_hosted';
  const ACCOUNT_SCHEMA = 2;
  const MIN_WAGER_LIMIT = 100; // a broke player can always sit at a 100g table
  const MAX_WAGER = 1000000;
  // Salted SHA-256 of the private claim code. Never commit the code itself.
  const CLAIM_SALT = 'wow-deathroll-founder-v1:';
  const CLAIM_HASHES = { 'cf6eaa0e94bc6224e68fa05f2dd235eeeabc30ce24da8835668446c2a541215e': 'playtester' };
  const PREFS_KEY = 'wow_deathroll_prefs_v1';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const STARTER_EMBLEMS = Object.keys(EMBLEMS).filter((k) => EMBLEMS[k].starter);
  const STARTER_CARDS = Object.keys(CALLING_CARDS).filter((k) => CALLING_CARDS[k].starter);

  // --- Zero-Dependency MQTT 3.1.1 over WebSocket ---
  class MiniMqtt {
    constructor(urls, onReady, onMessage, onStatus) {
      this.urls = urls; this.brokerIndex = 0;
      this.onReady = onReady; this.onMessage = onMessage; this.onStatus = onStatus;
      this.ws = null; this.closed = false; this.connected = false;
      this.pingTimer = null; this.reconnectTimer = null;
      this.topics = []; this.buf = new Uint8Array(0);
      this.enc = new TextEncoder(); this.dec = new TextDecoder();
      this.clientId = 'dr3_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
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
      g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.3);
    });
  }
  function playPerkCue() {
    const ctx = getAudio(); if (!ctx) return;
    [440, 660].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.06, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.065, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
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

  // --- Accounts & Prefs ---
  function loadPrefs() {
    try { return { soundOn: true, theme: null, defaultRule: 'perks', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; }
    catch { return { soundOn: true, theme: null, defaultRule: 'perks' }; }
  }
  const prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} };

  function normalizeAccount(a) {
    a.equippedCard = CALLING_CARDS[a.equippedCard] ? a.equippedCard : 'goldshire';
    a.unlockedCards = Array.from(new Set([...STARTER_CARDS, ...(a.unlockedCards || [])]));
    a.unlockedEmblems = Array.from(new Set([...STARTER_EMBLEMS, ...(a.unlockedEmblems || [])]));
    a.unlockedTitles = Array.from(new Set(['none', ...(a.unlockedTitles || [])]));
    a.unlockedFrames = Array.from(new Set(['common', ...(a.unlockedFrames || [])]));
    a.achievements = a.achievements || [];
    a.seenPerks = Array.from(new Set(a.seenPerks || []));
    a.perksCast = a.perksCast || 0;
    a.playtester = a.playtester === true;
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
  // Writes only this tab's character, so a second tab signed in as someone else isn't overwritten.
  const saveAccounts = (key = ui.activeAcctKey) => {
    try {
      const stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}') || {};
      if (key && accounts[key]) stored[key] = accounts[key];
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(stored));
    } catch {}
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
      gold: 1000, xp: 0, level: 1, wins: 0, losses: 0, winStreak: 0, bestStreak: 0, roundsPlayed: 0, perksCast: 0,
      equippedTitle: 'none',
      equippedEmblem: EMBLEMS[emblem] ? emblem : 'die',
      equippedCard: CALLING_CARDS[card] ? card : 'goldshire',
      equippedFrame: 'common',
      unlockedTitles: ['none'],
      unlockedEmblems: [...STARTER_EMBLEMS],
      unlockedCards: [...STARTER_CARDS],
      unlockedFrames: ['common'],
      achievements: [],
      seenPerks: [],
      playtester: false,
      schema: ACCOUNT_SCHEMA
    });
  }

  // --- Session State ---
  const ui = {
    activeAcctKey: sessionStorage.getItem(SESSION_ACCT_KEY) || null,
    myPeerId: sessionStorage.getItem('wow_dr3_pid') || ('p_' + Math.random().toString(36).slice(2, 10)),
    inviteCode: null, inviteBroker: 0,
    mode: 'online', ruleset: prefs.defaultRule || 'perks',
    roomCode: null, brokerIdx: 0, isHost: false, connState: 'idle',
    animating: false, lastRollSeq: 0,
    activeProfileTab: 'cards',
    collectionFilter: 'all', // 'all' | 'unlocked'
    perkFilter: 'all', // 'all' | 'table' | 'active' | 'passive'
    perkQuery: '',
    activeTooltip: null, // null | { kind: 'perk', perkId } | { kind: 'seat', seatId }
    selectedStarterEmblem: 'die', selectedStarterCard: 'goldshire',
    gauntletStage: 0, roundId: null,
    pendingClaim: null,
    roundFlags: {}
  };
  sessionStorage.setItem('wow_dr3_pid', ui.myPeerId);

  function resetRoundFlags() {
    ui.roundFlags = {
      lowStart: false, usedSavePerk: false, heroismActive: false,
      usedIceBlock: false, usedCounterspell: false, usedEmergency: false,
      usedBloodlust: false, usedFarSight: false, usedOpener: false
    };
  }
  resetRoundFlags();

  let room = null, mqtt = null, bc = null, rollFrame = null, botTimer = null, joinRetryTimer = null;
  const seenMsgs = new Set();

  const activeAccount = () => (ui.activeAcctKey && accounts[ui.activeAcctKey]) ? accounts[ui.activeAcctKey] : null;
  const setActiveAccount = (key) => {
    ui.activeAcctKey = key;
    if (key) sessionStorage.setItem(SESSION_ACCT_KEY, key);
    else sessionStorage.removeItem(SESSION_ACCT_KEY);
  };
  const achievementPoints = (acct) => acct.achievements.reduce((s, id) => s + ((ACHIEVEMENTS.find((x) => x.id === id) || {}).pts || 0), 0);
  const formatPlayerTitle = (name, titleId) => (TITLES.find((t) => t.id === titleId) || TITLES[0]).format(name);

  // --- DOM ---
  const $ = (id) => document.getElementById(id);
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const newRoundId = () => 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const el = {
    topbar: document.querySelector('.topbar'),
    roomPill: $('room-pill'), connDot: $('conn-dot'), roomCodeBadge: $('room-code-badge'), copyTag: $('copy-tag'),
    btnAccount: $('btn-account'), acctPillEmblem: $('acct-pill-emblem'), acctPillGold: $('acct-pill-gold'),
    btnSound: $('btn-sound'), iconSoundOn: $('icon-sound-on'), iconSoundOff: $('icon-sound-off'),
    btnTheme: $('btn-theme'), btnLeave: $('btn-leave'),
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
    rulePerks: $('rule-perks'), ruleClassic: $('rule-classic'),
    btnCreateRoom: $('btn-create-room'), joinForm: $('join-form'), inputJoinCode: $('input-join-code'),
    btnStartGauntlet: $('btn-start-gauntlet'), btnPlayLocal: $('btn-play-local'), btnLobbyIndex: $('btn-lobby-index'), btnSwitchAccount: $('btn-switch-account'),
    summaryText: $('summary-text'), connLabel: $('conn-label'), btnTableIndex: $('btn-table-index'), btnToggleWager: $('btn-toggle-wager'),
    wagerDrawer: $('wager-drawer'), wagerControls: $('wager-controls'), wagerChips: document.querySelectorAll('.chip[data-wager]'),
    inputWager: $('input-wager'), btnRulesetToggle: $('btn-ruleset-toggle'), btnMult: $('btn-mult'), btnLocalSeats: $('btn-local-seats'),
    seatsRow: $('seats-row'), perkCallout: $('perk-callout'), perkTooltip: $('perk-tooltip'), perksTray: $('perks-tray'), perksList: $('perks-list'), btnDraftPerk: $('btn-draft-perk'),
    stage: $('roll-stage'), rangeReadout: $('range-readout'), oddsReadout: $('odds-readout'), potReadout: $('pot-readout'),
    turnBanner: $('turn-banner'), rollNumber: $('roll-number'), rollSubline: $('roll-subline'),
    decayFill: $('decay-fill'), rollsCount: $('rolls-count'), startMaxLabel: $('start-max-label'),
    btnRoll: $('btn-roll'), btnRollLabel: $('btn-roll-label'), btnRollHint: $('btn-roll-hint'),
    postRoundActions: $('post-round-actions'), btnRematch: $('btn-rematch'), rematchText: $('rematch-text'), rematchWager: $('rematch-wager'),
    btnDouble: $('btn-double'), doubleWager: $('double-wager'),
    chatLog: $('chat-log'), chatForm: $('chat-form'), chatInput: $('chat-input'),
    modalProfile: $('modal-profile'), profileLevelLine: $('profile-level-line'), modalCallingCard: $('modal-calling-card'),
    profileXpFill: $('profile-xp-fill'), profileStatsMini: $('profile-stats-mini'), profileTabBody: $('profile-tab-body'),
    profileTabs: document.querySelectorAll('.modal-tab'), btnCloseProfile: $('btn-close-profile'), btnDoneProfile: $('btn-done-profile'), btnSignout: $('btn-signout'),
    modalDraft: $('modal-draft'), draftTitle: $('draft-title'), draftSub: $('draft-sub'), draftChoices: $('draft-choices'),
    btnCloseDraft: $('btn-close-draft'), btnDraftBack: $('btn-draft-back'), btnSkipDraft: $('btn-skip-draft'),
    modalLoaded: $('modal-loaded'), loadedTitle: $('loaded-title'), loadedDesc: $('loaded-desc'), loadedOptions: $('loaded-options'),
    toastStack: $('toast-stack')
  };

  // --- Helpers ---
  const isDarkTheme = () => prefs.theme === 'dark' || (prefs.theme !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const applyTheme = () => { if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme); else document.documentElement.removeAttribute('data-theme'); };
  const classColor = (k, onDark = true) => { const c = WOW_CLASSES[k] || WOW_CLASSES.warrior; return onDark ? c.color : (isDarkTheme() ? c.color : c.light); };
  const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const formatGold = (n) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()}g`;
  const formatNum = (n) => Number(n).toLocaleString();
  const styledName = (p) => `<strong style="color:${classColor(p.cls, true)}">${escapeHtml(p.name)}</strong>`;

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

  // --- Calling Card Renderer ---
  function renderCallingCard(container, opts) {
    const card = CALLING_CARDS[opts.card] || CALLING_CARDS.goldshire;
    const emb = EMBLEMS[opts.emblem] || EMBLEMS.die;
    const color = classColor(opts.cls, true);
    const titleObj = TITLES.find((t) => t.id === (opts.title || 'none')) || TITLES[0];
    const hasTitle = !opts.rawName && titleObj.id !== 'none';
    const frame = FRAMES.some((f) => f.id === opts.frame) ? opts.frame : 'common';
    const stateClasses = [
      'calling-card', `frame-${frame}`,
      opts.isTurn ? 'is-turn' : '', opts.isDead ? 'is-dead' : '', opts.isWin ? 'is-winner' : ''
    ].filter(Boolean).join(' ');

    container.className = stateClasses;
    container.innerHTML = `
      <div class="cc-bg" aria-hidden="true"><img src="${card.img}" alt="" loading="lazy" decoding="async" /></div>
      <div class="cc-scrim" aria-hidden="true"></div>
      <div class="cc-left">
        <span class="cc-emblem frame-${frame}"><img src="${emb.img}" alt="" loading="lazy" decoding="async" /></span>
        <div class="cc-info">
          <div class="cc-name-row">
            <div class="cc-name" style="color:${color}">${escapeHtml(opts.name)}${opts.isMe ? ' (You)' : ''}</div>
            ${opts.playtester ? '<span class="cc-playtester" title="1-of-1 Playtester badge">Playtester</span>' : ''}
          </div>
          ${hasTitle ? `<div class="cc-title title-${titleObj.rarity}">${escapeHtml(titleObj.label)}</div>` : ''}
          <div class="cc-sub mono-num">${escapeHtml(opts.subtitle || '')}</div>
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
    playFanfare();
    const node = document.createElement('div');
    node.className = 'ach-toast';
    node.innerHTML = `
      <div class="ach-toast-icon" aria-hidden="true">🏆</div>
      <div>
        <div class="ach-toast-kicker">${escapeHtml(kicker)}</div>
        <div class="ach-toast-title">${escapeHtml(title)}</div>
        <div class="ach-toast-reward">${escapeHtml(detail)}</div>
      </div>
    `;
    el.toastStack.appendChild(node);
    setTimeout(() => node.remove(), 4200);
  }
  const showAchievementToast = (ach) => showToast(`Achievement · +${ach.pts} pts`, ach.name, ach.reward);

  function checkMetaUnlocks(acct) {
    if (acct.achievements.length >= 15) {
      if (!acct.unlockedCards.includes('eclipse')) acct.unlockedCards.push('eclipse');
      if (!acct.unlockedEmblems.includes('flame')) acct.unlockedEmblems.push('flame');
      if (!acct.unlockedTitles.includes('immortal')) acct.unlockedTitles.push('immortal');
    }
    if (achievementPoints(acct) >= 250) {
      if (!acct.unlockedTitles.includes('adal')) acct.unlockedTitles.push('adal');
      if (!acct.unlockedEmblems.includes('helm')) acct.unlockedEmblems.push('helm');
    }
  }

  function grantUnlocks(acct, unlocks = {}) {
    const add = (list, ids = []) => ids.forEach((x) => { if (!list.includes(x)) list.push(x); });
    add(acct.unlockedTitles, unlocks.titles);
    add(acct.unlockedEmblems, unlocks.emblems);
    add(acct.unlockedCards, unlocks.cards);
    add(acct.unlockedFrames, unlocks.frames);
  }

  function grantAchievement(acct, ach) {
    if (!acct.achievements.includes(ach.id)) acct.achievements.push(ach.id);
    grantUnlocks(acct, ach.unlocks);
  }

  function grantLevelTitles(acct) {
    if (acct.level >= 3) grantUnlocks(acct, { titles: ['highlord'] });
    if (acct.level >= 5) grantUnlocks(acct, { titles: ['herald'] });
  }

  // One-time cleanup for live accounts that used the old "Unlock All" test button.
  // Anything the account's own win/cast counters prove was earned is granted back.
  function migrateAccount(acct) {
    if (acct.schema === ACCOUNT_SCHEMA) return false;
    acct.schema = ACCOUNT_SCHEMA;
    const original = ACHIEVEMENTS.filter((a) => a.id !== 'no_perks');
    if (IS_PREVIEW || !original.every((a) => acct.achievements.includes(a.id))) return false;

    const fresh = createAccountRecord(acct.name, acct.cls, '', 'die', 'goldshire');
    ['achievements', 'unlockedTitles', 'unlockedEmblems', 'unlockedCards', 'unlockedFrames', 'seenPerks', 'level', 'xp']
      .forEach((k) => { acct[k] = fresh[k]; });
    acct.xp = (acct.wins || 0) * 45 + (acct.losses || 0) * 20;
    while (acct.xp >= acct.level * 100) { acct.xp -= acct.level * 100; acct.level += 1; }
    grantLevelTitles(acct);

    const best = acct.bestStreak || 0;
    const earned = {
      first_blood: acct.wins >= 1, gladiator_wins: acct.wins >= 5, warlord_wins: acct.wins >= 10,
      lucky_streak: best >= 2, hat_trick: best >= 3, scarab_streak: best >= 5,
      tavern_regular: acct.roundsPlayed >= 5, spellweaver: acct.perksCast >= 3, master_perks: acct.perksCast >= 10
    };
    const byId = (id) => ACHIEVEMENTS.find((a) => a.id === id);
    Object.keys(earned).filter((id) => earned[id]).forEach((id) => grantAchievement(acct, byId(id)));
    if (acct.achievements.length >= 5) grantAchievement(acct, byId('collector'));
    checkMetaUnlocks(acct);

    if (!acct.unlockedTitles.includes(acct.equippedTitle)) acct.equippedTitle = 'none';
    if (!acct.unlockedEmblems.includes(acct.equippedEmblem)) acct.equippedEmblem = 'die';
    if (!acct.unlockedCards.includes(acct.equippedCard)) acct.equippedCard = 'goldshire';
    if (!acct.unlockedFrames.includes(acct.equippedFrame)) acct.equippedFrame = 'common';
    return true;
  }

  // --- Private Claim Code (1-of-1 Playtester badge) ---
  async function claimCode(rawCode) {
    const acct = activeAccount();
    const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!acct || !code) return { ok: false, message: 'Enter a code first.' };
    if (!window.crypto || !crypto.subtle) return { ok: false, message: 'Codes only work over https.' };
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CLAIM_SALT + code));
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    if (!has(CLAIM_HASHES, hex)) return { ok: false, message: 'That code isn\'t valid.' };
    if (acct.playtester) return { ok: true, message: 'This character already has the Playtester badge.' };
    acct.playtester = true;
    grantUnlocks(acct, { titles: ['playtester'], emblems: ['playtester'], cards: ['playtester'] });
    acct.equippedTitle = 'playtester'; acct.equippedEmblem = 'playtester'; acct.equippedCard = 'playtester';
    saveAccounts(); syncProfileToRoom(); renderTopbarAccount();
    showToast('1-of-1 unlocked', 'Playtester', 'Badge · Title: the Playtester · Calling Card · Emblem');
    return { ok: true, message: 'Playtester badge claimed.' };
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
    if (acct.achievements.length >= 5 && id !== 'collector') unlockAchievement('collector');
    checkMetaUnlocks(acct);
    saveAccounts();
    showAchievementToast(ach);
    renderTopbarAccount();
    return true;
  }

  function grantXp(amount) {
    const acct = activeAccount(); if (!acct) return;
    acct.xp += amount;
    while (acct.xp >= acct.level * 100) {
      acct.xp -= acct.level * 100;
      acct.level += 1;
    }
    grantLevelTitles(acct);
    saveAccounts(); renderTopbarAccount();
  }

  function renderTopbarAccount() {
    const acct = activeAccount();
    el.btnAccount.hidden = !acct;
    if (!acct) return;
    const emb = EMBLEMS[acct.equippedEmblem] || EMBLEMS.die;
    el.acctPillEmblem.innerHTML = `<img src="${emb.img}" alt="" />`;
    el.acctPillGold.textContent = formatGold(acct.gold);
    el.btnAccount.className = `acct-chip frame-${acct.equippedFrame || 'common'}`;
    if (!el.viewLobby.hidden) {
      renderCallingCard(el.lobbyCallingCard, {
        name: acct.name, cls: acct.cls, title: acct.equippedTitle, emblem: acct.equippedEmblem,
        card: acct.equippedCard, frame: acct.equippedFrame, playtester: acct.playtester,
        subtitle: `Lv ${acct.level} ${WOW_CLASSES[acct.cls].label} · ${formatGold(acct.gold)} · ${achievementPoints(acct)} pts`
      });
    }
  }

  // --- Room Descriptor & Transport ---
  function myPlayerDescriptor(idOverride = null) {
    const acct = activeAccount();
    return {
      id: idOverride || ui.myPeerId,
      name: acct.name, cls: acct.cls, title: acct.equippedTitle,
      emblem: acct.equippedEmblem, card: acct.equippedCard, frame: acct.equippedFrame, playtester: acct.playtester,
      bank: acct.gold, net: 0, perks: [], spentPerks: []
    };
  }

  let calloutTimer = null;
  function showPerkCallout(text, ms = 4500) {
    if (!text) return;
    clearTimeout(calloutTimer);
    el.perkCallout.textContent = text;
    el.perkCallout.hidden = false;
    calloutTimer = setTimeout(() => { el.perkCallout.hidden = true; }, ms);
  }

  function recordSeenPerk(perkId) {
    const acct = activeAccount();
    if (!acct || !PERKS[perkId]) return;
    if (!acct.seenPerks.includes(perkId)) {
      acct.seenPerks.push(perkId);
      saveAccounts();
    }
  }

  function closePerkTooltip() {
    if (!ui.activeTooltip) return;
    ui.activeTooltip = null;
    el.perkTooltip.hidden = true;
    el.perkTooltip.innerHTML = '';
    el.perksList.querySelectorAll('.perk-chip.is-selected').forEach((c) => c.classList.remove('is-selected'));
  }

  function castActivePerk(me, pid) {
    closePerkTooltip();
    if (ui.mode === 'online' && !ui.isHost) {
      if (pid === 'loaded_bone' || pid === 'far_sight') useActivePerk(me.id, pid);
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
      if (!me || !p || !me.perks.includes(p.id)) { closePerkTooltip(); return; }
      const { usable, label } = perkAvailability(me, p.id);
      const typeMeta = p.kind === 'active' ? `Active · ${p.uses || 1}×/round` : 'Passive';
      const statusText = usable
        ? 'Ready to cast on your turn'
        : p.kind === 'passive' ? 'Passive — triggers automatically' : `Unavailable · ${label}`;

      el.perkTooltip.innerHTML = `
        <div class="perk-tip-head">
          <div class="perk-tip-title">
            <strong>${p.icon} ${escapeHtml(p.name)}</strong>
            <span class="perk-tag" style="color:var(--rarity-${p.rarity})">${escapeHtml(p.rarity)}</span>
            <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${escapeHtml(typeMeta)}</span>
          </div>
          <div class="perk-tip-actions-head">
            <button type="button" class="perk-tip-link" data-tip-index>All perks ›</button>
            <button type="button" class="perk-tip-close" data-tip-close aria-label="Close tooltip">✕</button>
          </div>
        </div>
        <p class="perk-tip-desc">${escapeHtml(p.desc)}</p>
        <div class="perk-tip-foot">
          <span class="perk-tip-status">${escapeHtml(statusText)}</span>
          ${usable ? `<button type="button" class="perk-tip-cast-btn" data-tip-cast="${p.id}">Cast ${escapeHtml(p.name)}</button>` : ''}
        </div>`;
      el.perkTooltip.hidden = false;
      const castBtn = el.perkTooltip.querySelector('[data-tip-cast]');
      if (castBtn) castBtn.addEventListener('click', () => castActivePerk(me, p.id));
    } else if (tip.kind === 'seat') {
      const seat = room.players.find((pl) => pl.id === tip.seatId);
      if (!seat || !seat.perks || seat.perks.length === 0) { closePerkTooltip(); return; }
      const rows = seat.perks.map((pid) => {
        const p = PERKS[pid];
        if (!p) return '';
        const spent = (seat.spentPerks || []).includes(pid);
        const typeLabel = p.kind === 'active' ? (spent ? 'Used' : `Active · ${p.uses || 1}×`) : 'Passive';
        return `
          <div class="perk-tip-seat-row">
            <div class="perk-tip-seat-row-head">
              <strong>${p.icon} ${escapeHtml(p.name)}</strong>
              <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${escapeHtml(typeLabel)}</span>
            </div>
            <div class="muted-xs">${escapeHtml(p.desc)}</div>
          </div>`;
      }).join('');
      el.perkTooltip.innerHTML = `
        <div class="perk-tip-head">
          <div class="perk-tip-title"><strong>${escapeHtml(seat.name)}'s Perks (${seat.perks.length}/3)</strong></div>
          <div class="perk-tip-actions-head">
            <button type="button" class="perk-tip-link" data-tip-index>All perks ›</button>
            <button type="button" class="perk-tip-close" data-tip-close aria-label="Close tooltip">✕</button>
          </div>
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
  const cleanPerks = (list, max = 3) => Array.isArray(list)
    ? Array.from(new Set(list.filter((id) => typeof id === 'string' && has(PERKS, id)))).slice(0, max) : [];

  function cleanPlayer(p) {
    const id = p && cleanId(p.id);
    if (!id) return null;
    return {
      id,
      name: cleanText(p.name, 18).trim() || 'Stranger',
      cls: has(WOW_CLASSES, p.cls) ? p.cls : 'warrior',
      title: TITLES.some((t) => t.id === p.title) ? p.title : 'none',
      emblem: has(EMBLEMS, p.emblem) ? p.emblem : 'die',
      card: has(CALLING_CARDS, p.card) ? p.card : 'goldshire',
      frame: FRAMES.some((f) => f.id === p.frame) ? p.frame : 'common',
      playtester: p.playtester === true,
      bank: cleanInt(p.bank, 0, 1e12, null),
      net: cleanInt(p.net, -1e12, 1e12, 0),
      perks: cleanPerks(p.perks),
      spentPerks: cleanPerks(p.spentPerks, 32)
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
      nonRoll: lr.nonRoll === true, savedByPerk: lr.savedByPerk === true, isOpeningRoll: lr.isOpeningRoll === true,
      perkEvent: lr.perkEvent ? cleanText(lr.perkEvent, 600) : null,
      goldPayouts: list(lr.goldPayouts).filter((g) => g && cleanId(g.playerId)).map((g) => ({ playerId: g.playerId, amount: cleanInt(g.amount, 0, 150, 0) })),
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
      wager: cleanInt(r.wager, 1, MAX_WAGER, 100), mult: r.mult === 1 ? 1 : 10, players,
      round: {
        id: cleanId(o.id), isDouble: o.isDouble === true,
        active: o.active === true, finished: o.finished === true, startMax,
        currentMax: cleanInt(o.currentMax, 1, startMax, startMax),
        potBonusMult: o.potBonusMult === 2 ? 2 : o.potBonusMult === 1.5 ? 1.5 : 1,
        direction: o.direction === -1 ? -1 : 1, rollCount: cleanInt(o.rollCount, 0, 1e6, 0),
        silencedBy: cleanId(o.silencedBy), mortalArmed: o.mortalArmed === true, aggressiveBy: cleanId(o.aggressiveBy),
        heroismIds: ids(o.heroismIds), turnIndex: cleanInt(o.turnIndex, 0, players.length - 1, 0),
        rollSeq: cleanInt(o.rollSeq, 0, 1e9, 0), lastRoll: cleanLastRoll(o.lastRoll),
        loserId: cleanId(o.loserId), winnerIds: ids(o.winnerIds)
      }
    };
  }

  function makeInitialRoom(code, hostPlayer, ruleset) {
    ui.roundId = newRoundId();
    ui.lastRollSeq = 0; // a new room counts its rolls from zero
    resetRoundFlags();
    return {
      code, hostId: hostPlayer.id, ruleset, wager: 100, mult: 10,
      players: [hostPlayer],
      round: {
        id: ui.roundId, isDouble: false,
        active: false, finished: false, startMax: 1000, currentMax: 1000,
        potBonusMult: 1, direction: 1, rollCount: 0,
        silencedBy: null, mortalArmed: false, aggressiveBy: null, heroismIds: [],
        turnIndex: 0, rollSeq: 0, lastRoll: null, loserId: null, winnerIds: []
      }
    };
  }

  const stateTopic = (c) => `${TOPIC_PREFIX}/${c}/state`;
  const eventTopic = (c) => `${TOPIC_PREFIX}/${c}/events`;

  function closeTransport() {
    clearInterval(joinRetryTimer); joinRetryTimer = null; clearTimeout(botTimer);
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

  function broadcastState() {
    if (!room || ui.mode !== 'online' || !ui.isHost) return;
    // Keep a copy so the host can refresh without killing the table.
    try { sessionStorage.setItem(HOSTED_ROOM_KEY, JSON.stringify({ acct: ui.activeAcctKey, brokerIdx: ui.brokerIdx, room })); } catch {}
    sendPacket('state', room, true);
  }
  const forgetHostedRoom = () => sessionStorage.removeItem(HOSTED_ROOM_KEY);

  function resumeHostedRoom(code) {
    let saved; try { saved = JSON.parse(sessionStorage.getItem(HOSTED_ROOM_KEY) || 'null'); } catch { return false; }
    const restored = saved && cleanRoom(saved.room);
    if (!restored || restored.code !== code || restored.hostId !== ui.myPeerId || saved.acct !== ui.activeAcctKey || !activeAccount()) return false;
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
      bc = new BroadcastChannel(`${IS_PREVIEW ? 'wow-deathroll-preview2' : 'wow-deathroll-v3'}-${code}`);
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

  // --- Authoritative Round & 32-Perk Balanced Engine ---
  function computePot() {
    if (!room) return 0;
    const base = room.players.length >= 3 ? room.wager * (room.players.length - 1) : room.wager;
    return Math.round(base * (room.round.potBonusMult || 1));
  }

  // Highest wager every seat can actually cover (a loser pays each winner).
  function wagerLimit() {
    if (!room || ui.mode === 'gauntlet') return MAX_WAGER;
    const acct = activeAccount();
    const banks = ui.mode === 'local' ? [acct ? acct.gold : 0] : room.players.map((p) => p.bank).filter(Number.isFinite);
    if (!banks.length) return MAX_WAGER;
    const payouts = Math.max(1, room.players.length - 1);
    return Math.min(MAX_WAGER, Math.max(MIN_WAGER_LIMIT, Math.floor(Math.min(...banks) / payouts)));
  }
  const roundLocked = () => ui.animating || (room.round.active && !room.round.finished);

  function advanceTurnIndex(curIdx, dir, len) {
    return (curIdx + (dir || 1) + len) % len;
  }

  function startNewRound(wagerOverride = null, announce = true, isDouble = false) {
    if (!room) return;
    clearTimeout(botTimer);
    ui.roundId = newRoundId();
    resetRoundFlags();
    const asked = Math.max(1, Math.floor(wagerOverride !== null ? wagerOverride : room.wager));
    room.wager = Math.min(asked, wagerLimit());
    if (room.wager < asked) appendLog('system', `Wager capped at ${formatGold(room.wager)} — the most everyone at the table can cover.`);
    const startMax = Math.max(2, room.wager * room.mult);
    room.players.forEach((p) => { p.spentPerks = []; });
    room.round = {
      id: ui.roundId, isDouble,
      active: false, finished: false, startMax, currentMax: startMax,
      potBonusMult: 1, direction: 1, rollCount: 0,
      silencedBy: null, mortalArmed: false, aggressiveBy: null, heroismIds: [],
      turnIndex: 0, rollSeq: room.round.rollSeq, lastRoll: null, loserId: null, winnerIds: []
    };
    if (announce) appendLog('system', `New round — ${formatGold(room.wager)} wager (Pot ${formatGold(computePot())}), start 1–${formatNum(startMax)}.`);
    broadcastState(); renderTable();
  }

  function hasUnusedPerk(player, perkId) {
    return room && room.ruleset === 'perks' && player.perks.includes(perkId) && !player.spentPerks.includes(perkId);
  }

  function perkAvailability(player, perkId) {
    if (!room || !player || room.ruleset !== 'perks') return { usable: false, label: '' };
    const p = PERKS[perkId];
    if (!p) return { usable: false, label: '' };
    const spent = (player.spentPerks || []).includes(perkId);
    if (spent) return { usable: false, label: 'Used' };
    if (p.kind !== 'active') return { usable: false, label: 'Passive' };

    const r = room.round;
    const isMyTurn = !r.finished && room.players.length >= 2 && room.players[r.turnIndex]?.id === player.id && !ui.animating;
    if (!isMyTurn) return { usable: false, label: 'Active' };

    if (perkId === 'ice_block' && r.currentMax < 4) return { usable: false, label: '4+ only' };
    if (perkId === 'lay_on_hands' && r.currentMax > 20) return { usable: false, label: '≤20 only' };
    if (perkId === 'bloodlust' && (r.potBonusMult || 1) >= 2) return { usable: false, label: 'Max 2×' };
    if (perkId === 'innervate' && (player.spentPerks || []).length === 0) return { usable: false, label: 'No spent' };
    if ((perkId === 'pw_shield' || perkId === 'cursed_idol') && r.currentMax >= r.startMax) return { usable: false, label: 'At max' };
    if (perkId === 'blink' && r.currentMax <= 3) return { usable: false, label: 'At min' };
    if (perkId === 'death_grip' && r.currentMax <= 4) return { usable: false, label: 'At min' };
    return { usable: true, label: 'Cast' };
  }

  function recordActivePerkCast(actorId, perkId) {
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
    if (actorId !== myId) return;
    const acct = activeAccount(); if (!acct) return;
    acct.perksCast = (acct.perksCast || 0) + 1;
    saveAccounts();
    if (acct.perksCast >= 3) unlockAchievement('spellweaver');
    if (acct.perksCast >= 10) unlockAchievement('master_perks');
    if (perkId === 'pick_pocket') unlockAchievement('cutpurse');
    if (perkId === 'polymorph' || perkId === 'cursed_idol') unlockAchievement('trickster');
    if (perkId === 'innervate') unlockAchievement('natures_refresh');
    if (perkId === 'ice_block') ui.roundFlags.usedIceBlock = true;
    if (perkId === 'counterspell') ui.roundFlags.usedCounterspell = true;
    if (perkId === 'lay_on_hands' || perkId === 'pw_shield') ui.roundFlags.usedEmergency = true;
    if (perkId === 'bloodlust') ui.roundFlags.usedBloodlust = true;
    if (perkId === 'far_sight') ui.roundFlags.usedFarSight = true;
    if (perkId === 'blink' && room && room.round.rollCount === 0) ui.roundFlags.usedOpener = true;
  }

  function resolveRollForActor(actorId, forcedValue = null, viaPerk = null, safeRoll = false) {
    if (!room || room.round.finished || room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor || actor.id !== actorId) return;

    const silenced = Boolean(room.round.silencedBy && room.round.silencedBy !== actor.id);
    const mortalArmed = Boolean(room.round.mortalArmed);
    const aggressiveAgainstMe = Boolean(room.round.aggressiveBy && room.round.aggressiveBy !== actor.id);
    const isOpeningRoll = (room.round.rollCount || 0) === 0;

    if (silenced) room.round.silencedBy = null;
    room.round.mortalArmed = false;
    if (aggressiveAgainstMe) room.round.aggressiveBy = null;
    if (mortalArmed) room.round.aggressiveBy = actor.id;

    let currentMax = room.round.currentMax;
    const events = [];
    const goldPayouts = [];
    const achTriggers = [];

    if (viaPerk) events.push(`${actor.name} cast ${PERKS[viaPerk].name}!`);
    if (silenced) events.push(`Counterspell silenced ${actor.name}'s passives!`);

    // Pre-roll passive cushions (unless silenced)
    if (!silenced && room.ruleset === 'perks') {
      if (currentMax === 2 && hasUnusedPerk(actor, 'last_stand')) {
        actor.spentPerks.push('last_stand');
        currentMax = 3;
        events.push(`🦁 Last Stand raised ceiling 2 → 3!`);
        achTriggers.push({ playerId: actor.id, id: 'grit_thorns' });
      }
      if (aggressiveAgainstMe && hasUnusedPerk(actor, 'frost_armor')) {
        actor.spentPerks.push('frost_armor');
        currentMax = Math.min(room.round.startMax, currentMax + 2);
        events.push(`🧊 Frost Armor cushioned ceiling to ${formatNum(currentMax)}!`);
      }
      if (isOpeningRoll && actor.perks.includes('battle_shout')) {
        actor.net += 20;
        goldPayouts.push({ playerId: actor.id, amount: 20 });
        events.push(`📣 Battle Shout tip: +20g!`);
      }
    }

    let value;
    if (forcedValue !== null) {
      value = Math.max(1, Math.min(currentMax, forcedValue));
    } else if (safeRoll && currentMax >= 4) {
      value = secureRandomInt(currentMax - 1) + 1;
    } else if (!silenced && currentMax > 50 && hasUnusedPerk(actor, 'windfury')) {
      actor.spentPerks.push('windfury');
      const r1 = secureRandomInt(currentMax), r2 = secureRandomInt(currentMax);
      value = Math.min(r1, r2);
      events.push(`🌪 Windfury rolled ${formatNum(r1)} & ${formatNum(r2)} → kept ${formatNum(value)}!`);
    } else {
      value = secureRandomInt(currentMax);
    }

    // Passive death-save perks (checked sequentially so stacked saves never waste or fail silently)
    let savedByPerk = false;
    if (!silenced && value === 1) {
      if (hasUnusedPerk(actor, 'cheat_death') && currentMax >= 10) {
        actor.spentPerks.push('cheat_death');
        value = 4;
        savedByPerk = true;
        events.push(`💀 Cheat Death deflected an early 1 → survived at 4!`);
      } else if (hasUnusedPerk(actor, 'divine_shield')) {
        actor.spentPerks.push('divine_shield');
        value = Math.min(currentMax, 3);
        savedByPerk = true;
        events.push(`🛡 Divine Shield absorbed a 1 → survived at ${value}!`);
      } else if (hasUnusedPerk(actor, 'reincarnation')) {
        actor.spentPerks.push('reincarnation');
        const ankhMax = Math.min(room.round.startMax, Math.max(2, currentMax + 2));
        value = ankhMax <= 2 ? 2 : (secureRandomInt(ankhMax - 1) + 1);
        savedByPerk = true;
        events.push(`⚡ Reincarnation! Ankh revived ${actor.name} at ${formatNum(value)} (2–${formatNum(ankhMax)})!`);
      }
    }

    // Post-roll modifiers (if survived)
    if (value > 1) {
      if (mortalArmed && value > 2) {
        value = Math.max(2, value - 2);
        events.push(`🩸 Mortal Strike shaved ceiling to ${value}!`);
      }
      if (!silenced && room.ruleset === 'perks') {
        if (value > 2 && currentMax <= 15 && actor.perks.includes('execute')) {
          value = Math.max(2, value - 1);
          events.push(`⚔ Execute shaved ceiling to ${value}!`);
        }
        if (currentMax <= 5 && actor.perks.includes('thorns')) {
          actor.net += 40;
          goldPayouts.push({ playerId: actor.id, amount: 40 });
          achTriggers.push({ playerId: actor.id, id: 'grit_thorns' });
          events.push(`🌹 Thorns grit bonus: +40g!`);
        }
        if (value < 20 && value % 2 === 0 && actor.perks.includes('shadowstep')) {
          actor.net += 35;
          goldPayouts.push({ playerId: actor.id, amount: 35 });
          achTriggers.push({ playerId: actor.id, id: 'blessed_roll' });
          events.push(`🌑 Shadowstep bounty: +35g!`);
        }
        if (value < 15 && value % 2 === 1 && actor.perks.includes('vampiric')) {
          actor.net += 25;
          goldPayouts.push({ playerId: actor.id, amount: 25 });
          achTriggers.push({ playerId: actor.id, id: 'blessed_roll' });
          events.push(`🦇 Vampiric Embrace: +25g!`);
        }
        if ((value === 2 || value === 3) && actor.perks.includes('heroism')) {
          if (!room.round.heroismIds) room.round.heroismIds = [];
          if (!room.round.heroismIds.includes(actor.id)) room.round.heroismIds.push(actor.id);
          events.push(`📯 Heroism empowered (+40% win bonus)!`);
        }
      }
    }

    const seq = room.round.rollSeq + 1;
    room.round.active = true;
    room.round.rollSeq = seq;
    room.round.rollCount = (room.round.rollCount || 0) + 1;
    room.round.lastRoll = {
      seq, playerId: actor.id, name: actor.name, cls: actor.cls,
      value, max: currentMax, savedByPerk, isOpeningRoll,
      perkEvent: events.length ? events.join(' ') : null,
      goldPayouts, achTriggers
    };

    if (value === 1) {
      room.round.currentMax = 1;
      room.round.finished = true;
      room.round.loserId = actor.id;
      const winners = room.players.filter((p) => p.id !== actor.id);
      room.round.winnerIds = winners.map((w) => w.id);
      const unitStake = Math.round(room.wager * (room.round.potBonusMult || 1));
      const loserLoss = unitStake * winners.length;
      const refund = (!silenced && room.ruleset === 'perks' && actor.perks.includes('soulstone')) ? Math.round(loserLoss * 0.35) : 0;
      actor.net -= (loserLoss - refund);
      if (Number.isFinite(actor.bank)) actor.bank = Math.max(0, actor.bank - (loserLoss - refund));
      winners.forEach((w) => {
        const tax = (room.ruleset === 'perks' && w.perks.includes('goblin_tax')) ? Math.round(unitStake * 0.2) : 0;
        const bril = (room.ruleset === 'perks' && room.round.rollCount >= 8 && w.perks.includes('arcane_bril')) ? Math.round(unitStake * 0.3) : 0;
        const hero = ((room.round.heroismIds || []).includes(w.id)) ? Math.round(unitStake * 0.4) : 0;
        w.net += unitStake + tax + bril + hero;
        if (Number.isFinite(w.bank)) w.bank += unitStake + tax + bril + hero;
      });
    } else {
      room.round.currentMax = value;
      room.round.turnIndex = advanceTurnIndex(room.round.turnIndex, room.round.direction, room.players.length);
    }

    broadcastState();
    applyStateUpdate(room);
  }

  function useActivePerk(actorId, perkId) {
    if (!room || room.round.finished || room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor || actor.id !== actorId || !hasUnusedPerk(actor, perkId)) return;
    const avail = perkAvailability(actor, perkId);
    if (!avail.usable) return;

    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;

    if (perkId === 'loaded_bone') {
      const max = room.round.currentMax;
      const a = secureRandomInt(max), b = secureRandomInt(max);
      el.loadedTitle.textContent = 'Loaded Bone Die';
      el.loadedDesc.textContent = 'Pick which die to lock in — high to stay safe, or low to pressure the table.';
      el.loadedOptions.innerHTML = [a, b].map((v, i) => `
        <button type="button" class="loaded-btn" data-val="${v}">
          <span class="muted-xs">Die ${i + 1} (1–${formatNum(max)})</span>
          <strong class="mono-num">${formatNum(v)}</strong>
          <span class="muted-xs">${v === 1 ? 'Death!' : v <= 3 ? 'Aggressive' : 'Safe'}</span>
        </button>`).join('');
      el.loadedOptions.querySelectorAll('.loaded-btn').forEach((btn) => btn.addEventListener('click', () => {
        const chosen = Number(btn.dataset.val);
        el.modalLoaded.close();
        recordActivePerkCast(actor.id, 'loaded_bone');
        if (ui.mode === 'online' && !ui.isHost) {
          sendPacket('perk_use', { id: ui.myPeerId, perkId: 'loaded_bone', chosenValue: chosen });
        } else {
          actor.spentPerks.push('loaded_bone');
          resolveRollForActor(actor.id, chosen, 'loaded_bone');
        }
      }));
      el.modalLoaded.showModal();
      return;
    }

    if (perkId === 'far_sight') {
      const max = room.round.currentMax;
      const peek = secureRandomInt(max);
      const fee = Math.max(5, Math.round(room.wager * 0.1));
      el.loadedTitle.textContent = 'Far Sight Peek';
      el.loadedDesc.textContent = `You foresee rolling ${formatNum(peek)} (1–${formatNum(max)}). Lock it in, or pay ${formatGold(fee)} to roll fresh.`;
      el.loadedOptions.innerHTML = `
        <button type="button" class="loaded-btn" data-action="lock">
          <span class="muted-xs">Keep Vision</span>
          <strong class="mono-num">${formatNum(peek)}</strong>
          <span class="muted-xs">${peek === 1 ? 'Death!' : 'Lock In'}</span>
        </button>
        <button type="button" class="loaded-btn" data-action="reroll">
          <span class="muted-xs">Reject Vision</span>
          <strong class="mono-num">🎲</strong>
          <span class="muted-xs">Roll Fresh (-${formatGold(fee)})</span>
        </button>`;
      el.loadedOptions.querySelectorAll('.loaded-btn').forEach((btn) => btn.addEventListener('click', () => {
        const keep = btn.dataset.action === 'lock';
        el.modalLoaded.close();
        recordActivePerkCast(actor.id, 'far_sight');
        if (!keep && actor.id === myId && activeAccount()) {
          activeAccount().gold = Math.max(0, activeAccount().gold - fee);
          saveAccounts(); renderTopbarAccount();
        }
        const finalVal = keep ? peek : secureRandomInt(max);
        if (ui.mode === 'online' && !ui.isHost) {
          sendPacket('perk_use', { id: ui.myPeerId, perkId: 'far_sight', chosenValue: finalVal });
        } else {
          actor.spentPerks.push('far_sight');
          resolveRollForActor(actor.id, finalVal, 'far_sight');
        }
      }));
      el.modalLoaded.showModal();
      return;
    }

    recordActivePerkCast(actor.id, perkId);
    actor.spentPerks.push(perkId);
    room.round.active = true;

    if (perkId === 'ice_block') {
      resolveRollForActor(actor.id, null, 'ice_block', true);
      return;
    }

    let note = '';
    const goldPayouts = [];
    if (perkId === 'vanish') {
      if (room.round.currentMax <= 5) {
        room.round.currentMax = Math.min(room.round.startMax, room.round.currentMax + 1);
      }
      room.round.turnIndex = advanceTurnIndex(room.round.turnIndex, room.round.direction, room.players.length);
      note = `💨 ${actor.name} casts Vanish! Passed ceiling ${formatNum(room.round.currentMax)} to ${room.players[room.round.turnIndex].name}.`;
    } else if (perkId === 'bloodlust') {
      room.round.potBonusMult = Math.min(2, (room.round.potBonusMult || 1) + 0.5);
      note = `🔥 ${actor.name} casts Bloodlust! Pot raised to ${formatGold(computePot())}!`;
    } else if (perkId === 'blink') {
      room.round.currentMax = Math.max(3, Math.ceil(room.round.currentMax / 2));
      room.round.aggressiveBy = actor.id;
      note = `✨ ${actor.name} casts Blink! Ceiling halved to ${formatNum(room.round.currentMax)}!`;
    } else if (perkId === 'death_grip') {
      room.round.currentMax = Math.max(4, Math.floor(room.round.currentMax * 0.8));
      room.round.aggressiveBy = actor.id;
      note = `⛓ ${actor.name} casts Death Grip! Ceiling pulled down to ${formatNum(room.round.currentMax)}.`;
    } else if (perkId === 'pw_shield') {
      room.round.currentMax = Math.min(room.round.startMax, room.round.currentMax + 3);
      note = `🔆 ${actor.name} casts Power Word: Shield (+3 ceiling → ${formatNum(room.round.currentMax)}).`;
    } else if (perkId === 'sap') {
      if (room.players.length >= 3) {
        room.round.direction = -(room.round.direction || 1);
        note = `💫 ${actor.name} casts Sap! Turn order reversed!`;
      } else {
        room.round.currentMax = Math.min(room.round.startMax, room.round.currentMax + 1);
        note = `💫 ${actor.name} casts Sap (+1 ceiling cushion → ${formatNum(room.round.currentMax)}).`;
      }
    } else if (perkId === 'mortal_strike') {
      room.round.mortalArmed = true;
      note = `🩸 ${actor.name} readies Mortal Strike (-2 extra off next safe roll)!`;
    } else if (perkId === 'cursed_idol') {
      room.round.currentMax = Math.min(room.round.startMax, Math.max(room.round.currentMax + 2, Math.ceil(room.round.currentMax * 1.5)));
      note = `🗿 ${actor.name} invokes Cursed Idol! Ceiling raised to ${formatNum(room.round.currentMax)}.`;
    } else if (perkId === 'polymorph') {
      const low = Math.max(3, Math.floor(room.round.currentMax * 0.5));
      const high = Math.min(room.round.startMax, Math.max(low + 1, Math.ceil(room.round.currentMax * 1.25)));
      room.round.currentMax = low + secureRandomInt(high - low + 1) - 1;
      note = `🐑 ${actor.name} casts Polymorph! Ceiling scrambled to ${formatNum(room.round.currentMax)}!`;
    } else if (perkId === 'lay_on_hands') {
      room.round.currentMax = Math.ceil((room.round.currentMax + room.round.startMax) / 2);
      note = `🙏 ${actor.name} casts Lay on Hands! Ceiling restored to ${formatNum(room.round.currentMax)}!`;
    } else if (perkId === 'counterspell') {
      room.round.silencedBy = actor.id;
      note = `🔮 ${actor.name} casts Counterspell! Opponent's next roll passives are silenced.`;
    } else if (perkId === 'innervate') {
      const others = actor.spentPerks.filter((id) => id !== 'innervate');
      const restored = others.length ? others[0] : null;
      actor.spentPerks = actor.spentPerks.filter((id) => id !== restored);
      note = restored
        ? `🌿 ${actor.name} casts Innervate! Refreshed ${PERKS[restored].name}.`
        : `🌿 ${actor.name} casts Innervate.`;
    } else if (perkId === 'pick_pocket') {
      const stolen = Math.min(150, Math.max(10, Math.round(room.wager * 0.15)));
      actor.net += stolen;
      goldPayouts.push({ playerId: actor.id, amount: stolen });
      note = `🗡 ${actor.name} casts Pick Pocket and siphons +${formatGold(stolen)}!`;
    }

    room.round.rollSeq += 1;
    room.round.lastRoll = {
      seq: room.round.rollSeq, playerId: actor.id, name: actor.name, cls: actor.cls,
      value: room.round.currentMax, max: room.round.currentMax, nonRoll: true, perkEvent: note,
      goldPayouts, achTriggers: []
    };
    broadcastState();
    applyStateUpdate(room);
  }

  function onRemoteMessage(msg) {
    if (msg.kind === 'state') {
      if (ui.isHost) return;
      const incoming = cleanRoom(msg.payload);
      if (!incoming || incoming.code !== ui.roomCode || msg.from !== (room ? room.hostId : incoming.hostId)) return;
      {
        const prev = room; room = incoming;
        // Arriving mid-game: show the table as it stands instead of replaying (and re-paying) the last roll.
        if (!prev) { ui.roundId = room.round.id; resetRoundFlags(); ui.lastRollSeq = room.round.rollSeq; }
        if (!prev && !room.players.some((p) => p.id === ui.myPeerId) && room.players.length < MAX_PLAYERS) {
          sendPacket('join', myPlayerDescriptor());
        }
        applyStateUpdate(room);
      }
      return;
    }
    if (msg.kind === 'chat') {
      const raw = msg.payload || {};
      const p = { name: cleanText(raw.name, 18), cls: raw.cls, text: cleanText(raw.text, 240), emote: raw.emote === true };
      if (p.text) appendLog(p.emote ? 'emote' : 'say', p.emote ? `${styledName(p)} ${escapeHtml(p.text)}` : `${styledName(p)}: ${escapeHtml(p.text)}`);
      return;
    }
    if (!ui.isHost || !room) return;

    if (msg.kind === 'join' || msg.kind === 'profile_sync') {
      const p = cleanPlayer(msg.payload); if (!p || p.id !== msg.from) return;
      const existing = room.players.find((x) => x.id === p.id);
      if (existing) {
        existing.name = p.name; existing.cls = p.cls; existing.title = p.title;
        existing.emblem = p.emblem; existing.card = p.card; existing.frame = p.frame;
        existing.playtester = p.playtester; existing.bank = p.bank;
        if (p.perks.length) existing.perks = p.perks;
      } else if (room.players.length < MAX_PLAYERS && msg.kind === 'join') {
        room.players.push({ ...p, net: 0, perks: [], spentPerks: [] });
        appendLog('system', `${styledName(p)} joined (${room.players.length}/${MAX_PLAYERS}).`);
        if (!room.round.active && room.wager > wagerLimit()) { startNewRound(null, false); return; }
      }
      broadcastState(); renderTable();
      return;
    }
    if (msg.kind === 'bank') {
      const p = room.players.find((x) => x.id === msg.from);
      const bank = cleanInt(msg.payload && msg.payload.gold, 0, 1e12, null);
      if (p && bank !== null && p.bank !== bank) { p.bank = bank; broadcastState(); renderControlsOnly(); }
      return;
    }
    if (msg.kind === 'perk_pick') {
      const p = room.players.find((x) => x.id === msg.from);
      const { perkId, replaceIndex } = msg.payload || {};
      if (p && has(PERKS, perkId) && !p.perks.includes(perkId)) {
        if (Number.isInteger(replaceIndex) && replaceIndex >= 0 && replaceIndex < p.perks.length) {
          const oldId = p.perks[replaceIndex];
          p.perks[replaceIndex] = perkId;
          p.spentPerks = (p.spentPerks || []).filter((id) => id !== oldId);
          appendLog('perk', `${styledName(p)} swapped ${PERKS[oldId].name} → ${PERKS[perkId].icon} ${PERKS[perkId].name}.`);
        } else {
          if (p.perks.length >= 3) p.perks.shift();
          p.perks.push(perkId);
          appendLog('perk', `${styledName(p)} drafted ${PERKS[perkId].icon} ${PERKS[perkId].name}.`);
        }
        broadcastState(); renderTable();
      }
      return;
    }
    if (msg.kind === 'perk_use') {
      const { perkId, chosenValue } = msg.payload || {};
      const actor = room.players[room.round.turnIndex];
      if (!actor || actor.id !== msg.from) return;
      if ((perkId === 'loaded_bone' || perkId === 'far_sight') && Number.isFinite(chosenValue) && hasUnusedPerk(actor, perkId)) {
        actor.spentPerks.push(perkId);
        resolveRollForActor(actor.id, Math.max(1, Math.min(room.round.currentMax, chosenValue)), perkId);
      } else {
        useActivePerk(msg.from, perkId);
      }
      return;
    }
    if (msg.kind === 'roll_req') { resolveRollForActor(msg.from); return; }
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

  function applyClientRollSideEffects(lr) {
    const myId = ui.mode === 'gauntlet' ? 'hero' : ui.mode === 'local' ? 'local_1' : ui.myPeerId;
    const acct = activeAccount();
    if (acct && Array.isArray(lr.goldPayouts)) {
      let gained = 0;
      lr.goldPayouts.forEach((g) => { if (g.playerId === myId) gained += g.amount; });
      if (gained > 0) { acct.gold += gained; saveAccounts(); renderTopbarAccount(); }
    }
    if (Array.isArray(lr.achTriggers)) {
      lr.achTriggers.forEach((t) => { if (t.playerId === myId) unlockAchievement(t.id); });
    }
    if (lr.playerId === myId) {
      if (lr.max <= 5) ui.roundFlags.lowStart = true;
      if (lr.savedByPerk) ui.roundFlags.usedSavePerk = true;
      if (lr.isOpeningRoll && lr.perkEvent && (lr.perkEvent.includes('Battle Shout') || lr.perkEvent.includes('Windfury'))) {
        ui.roundFlags.usedOpener = true;
      }
    }
  }

  function applyStateUpdate(snapshot) {
    if (snapshot.round.id && snapshot.round.id !== ui.roundId) {
      flushRoll(); // settle the previous round before its flags are cleared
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
        renderTable(); scheduleBotIfNeeded();
      } else {
        animateRoll(lr, snapshot);
      }
    } else {
      renderTable(); scheduleBotIfNeeded();
    }
  }

  let pendingRoll = null, rollFallback = null;
  // Finish any roll still animating right now, so its result is never dropped.
  function flushRoll() { if (pendingRoll) pendingRoll(); }

  function animateRoll(lr, liveRoom) {
    flushRoll();
    const snapshot = JSON.parse(JSON.stringify(liveRoom)); // the host mutates its room in place
    ui.animating = true; pendingRoll = finish; renderControlsOnly();
    const duration = lr.max <= 10 ? 440 : 280;
    const start = performance.now(); let lastTick = 0;
    el.rollNumber.classList.remove('is-dead', 'is-clutch', 'is-impact');
    el.rollNumber.classList.add('is-rolling');

    function finish() {
      if (pendingRoll !== finish) return;
      pendingRoll = null; cancelAnimationFrame(rollFrame); clearTimeout(rollFallback);
      ui.animating = false;
      el.rollNumber.classList.remove('is-rolling'); el.rollNumber.classList.add('is-impact');
      setTimeout(() => el.rollNumber.classList.remove('is-impact'), 140);

      applyClientRollSideEffects(lr);
      if (lr.perkEvent) {
        playPerkCue();
        appendLog('perk', escapeHtml(lr.perkEvent));
        showPerkCallout(lr.perkEvent, 5200);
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
      renderTable(); scheduleBotIfNeeded();
    }

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      if (now - lastTick >= 28 + t * t * 65) {
        lastTick = now;
        el.rollNumber.textContent = formatNum(secureRandomInt(lr.max));
        playTick(360 + (1 - t) * 240);
      }
      if (t < 1) rollFrame = requestAnimationFrame(step);
      else finish();
    }
    rollFrame = requestAnimationFrame(step);
    rollFallback = setTimeout(finish, duration + 700); // animation frames pause in background tabs
  }

  function recordMatchOutcome(snapshot, myId) {
    const acct = activeAccount(); if (!acct) return;
    const meSeated = snapshot.players.find((p) => p.id === myId); if (!meSeated) return;
    if (snapshot.round.id) {
      if (acct.lastRoundId === snapshot.round.id) return;
      acct.lastRoundId = snapshot.round.id;
    }
    acct.roundsPlayed += 1;
    const won = snapshot.round.winnerIds.includes(myId);
    const unitStake = Math.round(snapshot.wager * (snapshot.round.potBonusMult || 1));
    const bonusXp = (snapshot.ruleset === 'perks' && meSeated.perks.includes('mark_wild')) ? 15 : 0;

    if (won) {
      const tax = (snapshot.ruleset === 'perks' && meSeated.perks.includes('goblin_tax')) ? Math.round(unitStake * 0.2) : 0;
      const heroBonus = ((snapshot.round.heroismIds || []).includes(myId)) ? Math.round(unitStake * 0.4) : 0;
      const bril = (snapshot.ruleset === 'perks' && (snapshot.round.rollCount || 0) >= 8 && meSeated.perks.includes('arcane_bril')) ? Math.round(unitStake * 0.3) : 0;
      acct.gold += unitStake + tax + heroBonus + bril;
      acct.wins += 1; acct.winStreak += 1;
      if (acct.winStreak > acct.bestStreak) acct.bestStreak = acct.winStreak;
      grantXp(45 + bonusXp);
      appendLog('system', `${styledName(meSeated)} wins ${formatGold(unitStake + tax + heroBonus + bril)}!`);

      unlockAchievement('first_blood');
      if (snapshot.ruleset === 'perks') unlockAchievement('roguelike_victor');
      if (snapshot.wager >= 500) unlockAchievement('high_roller');
      if (snapshot.wager >= 1000) unlockAchievement('high_stakes');
      if (acct.winStreak >= 2) unlockAchievement('lucky_streak');
      if (acct.winStreak >= 3) unlockAchievement('hat_trick');
      if (acct.winStreak >= 5) unlockAchievement('scarab_streak');
      if (acct.wins >= 5) unlockAchievement('gladiator_wins');
      if (acct.wins >= 10) unlockAchievement('warlord_wins');
      if ((snapshot.round.rollCount || 0) >= 8) unlockAchievement('titan_patience');
      if (snapshot.players.length >= 3) unlockAchievement('jungle_survivor');
      if (ui.roundFlags.lowStart) unlockAchievement('against_odds');
      if (ui.roundFlags.usedSavePerk) unlockAchievement('bubble_hearth');
      if (ui.roundFlags.usedIceBlock) unlockAchievement('ice_cold');
      if (ui.roundFlags.usedCounterspell) unlockAchievement('silent_assassin');
      if (ui.roundFlags.usedEmergency) unlockAchievement('emergency_save');
      if (ui.roundFlags.usedBloodlust) unlockAchievement('blood_win');
      if (ui.roundFlags.usedFarSight) unlockAchievement('far_seeker');
      if (ui.roundFlags.usedOpener) unlockAchievement('openers_edge');
      if (snapshot.round.isDouble || (ui.mode === 'gauntlet' && ui.gauntletStage >= 2)) unlockAchievement('tavern_legend');
      if (ui.mode === 'gauntlet' && ui.gauntletStage >= 3 && !acct.unlockedTitles.includes('kingslayer')) acct.unlockedTitles.push('kingslayer');
      if (ui.mode === 'gauntlet' && ui.gauntletStage === GAUNTLET_BOSSES.length - 1) {
        unlockAchievement('gauntlet_king');
        // Perks carry between stages and can't be dropped, so an empty hand means none were drafted all run.
        if (meSeated.perks.length === 0) unlockAchievement('no_perks');
      }
    } else {
      const totalLoss = unitStake * (snapshot.players.length - 1);
      const refund = (snapshot.ruleset === 'perks' && meSeated.perks.includes('soulstone')) ? Math.round(totalLoss * 0.35) : 0;
      acct.gold = Math.max(0, acct.gold - (totalLoss - refund));
      acct.losses += 1; acct.winStreak = 0;
      grantXp(20 + bonusXp);
      appendLog('system', `${styledName(meSeated)} pays ${formatGold(totalLoss - refund)}${refund ? ` (Soulstone saved ${formatGold(refund)})` : ''}.`);
    }
    if (acct.roundsPlayed >= 5) unlockAchievement('tavern_regular');
    checkMetaUnlocks(acct);
    saveAccounts(); renderTopbarAccount();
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
      botTimer = setTimeout(() => resolveRollForActor(actor.id), room.round.currentMax <= 10 ? 700 : 480);
    }
  }

  // --- Perk Draft, Skip & Explicit Slot Swapping ---
  let pendingDraftPicks = [];

  function applyDraftSelection(me, pid, replaceIndex = null) {
    el.modalDraft.close();
    closePerkTooltip();
    recordSeenPerk(pid);
    if (ui.mode === 'online' && !ui.isHost) {
      sendPacket('perk_pick', { perkId: pid, replaceIndex });
      return;
    }
    if (Number.isInteger(replaceIndex) && replaceIndex >= 0 && replaceIndex < me.perks.length) {
      const oldId = me.perks[replaceIndex];
      me.perks[replaceIndex] = pid;
      me.spentPerks = (me.spentPerks || []).filter((id) => id !== oldId);
      playPerkCue();
      const msg = `${me.name} swapped ${PERKS[oldId].name} → ${PERKS[pid].icon} ${PERKS[pid].name}.`;
      appendLog('perk', escapeHtml(msg));
      showPerkCallout(msg);
    } else {
      if (me.perks.length >= 3) me.perks.shift();
      me.perks.push(pid);
      playPerkCue();
      const msg = `${me.name} drafted ${PERKS[pid].icon} ${PERKS[pid].name}.`;
      appendLog('perk', escapeHtml(msg));
      showPerkCallout(msg);
    }
    broadcastState(); renderTable();
  }

  // The opening draft pays nothing, or starting and leaving runs would print gold.
  const skipBonusActive = () => ui.mode === 'gauntlet' && ui.gauntletStage > 0;

  function renderDraftChoicesView(me, picks) {
    const full = me.perks.length >= 3;
    el.draftTitle.textContent = full ? 'Swap a Roguelike Perk' : 'Draft a Roguelike Perk';
    el.draftSub.textContent = full
      ? 'You hold 3/3 perks — pick a boon to choose which slot to replace, or skip.'
      : `Choose 1 of 3 boons (${me.perks.length}/3 slots filled), or skip.`;
    el.btnDraftBack.hidden = true;
    el.btnSkipDraft.textContent = skipBonusActive() ? 'Skip (+50g)' : 'Skip Draft';

    el.draftChoices.innerHTML = picks.map((p) => `
      <button type="button" class="draft-card frame-${p.rarity}" data-perk="${p.id}">
        <div class="draft-head">
          <span class="draft-name">${p.icon} ${escapeHtml(p.name)}</span>
          <span class="draft-rarity" style="color:var(--rarity-${p.rarity})">${p.rarity}</span>
        </div>
        <div class="draft-desc">${escapeHtml(p.desc)}</div>
        <div class="draft-type">${p.kind === 'active' ? 'Active · Tap on your turn' : 'Passive · Auto-triggers'}</div>
      </button>`).join('');

    el.draftChoices.querySelectorAll('.draft-card').forEach((card) => card.addEventListener('click', () => {
      const pid = card.dataset.perk;
      if (me.perks.length >= 3) {
        renderSwapSlotView(me, pid);
      } else {
        applyDraftSelection(me, pid, null);
      }
    }));
  }

  function renderSwapSlotView(me, incomingPerkId) {
    const incoming = PERKS[incomingPerkId];
    el.draftTitle.textContent = `Equip ${incoming.icon} ${incoming.name}`;
    el.draftSub.textContent = 'Choose which of your 3 equipped perks to replace:';
    el.btnDraftBack.hidden = false;
    el.btnSkipDraft.textContent = 'Cancel';

    el.draftChoices.innerHTML = me.perks.map((oldId, idx) => {
      const oldP = PERKS[oldId];
      return `
        <button type="button" class="draft-card frame-${oldP.rarity}" data-slot="${idx}">
          <div class="draft-head">
            <span class="draft-name">Replace Slot ${idx + 1}: ${oldP.icon} ${escapeHtml(oldP.name)}</span>
            <span class="draft-rarity" style="color:var(--rarity-${oldP.rarity})">${oldP.rarity}</span>
          </div>
          <div class="draft-desc">${escapeHtml(oldP.desc)}</div>
          <div class="draft-type">Tap to swap in ${incoming.icon} ${escapeHtml(incoming.name)}</div>
        </button>`;
    }).join('');

    el.draftChoices.querySelectorAll('.draft-card').forEach((card) => card.addEventListener('click', () => {
      applyDraftSelection(me, incomingPerkId, Number(card.dataset.slot));
    }));
  }

  function openPerkDraft() {
    if (!room || room.ruleset !== 'perks') return;
    const me = getMySeat(); if (!me) return;
    const pool = Object.values(PERKS).filter((p) => !me.perks.includes(p.id));
    pendingDraftPicks = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    if (!pendingDraftPicks.length) return;
    renderDraftChoicesView(me, pendingDraftPicks);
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
    el.topbar.classList.toggle('in-table', inTable);
    el.btnLeave.hidden = !inTable;
    el.roomPill.hidden = !inTable;
    if (!inTable) return;

    if (ui.mode === 'gauntlet') {
      el.roomCodeBadge.textContent = `RUN ${ui.gauntletStage + 1}/5`;
      el.copyTag.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = GAUNTLET_BOSSES[ui.gauntletStage].name;
    } else if (ui.mode === 'local') {
      el.roomCodeBadge.textContent = 'LOCAL';
      el.copyTag.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = 'Same screen';
    } else {
      el.roomCodeBadge.textContent = ui.roomCode || '—';
      el.copyTag.hidden = false;
      el.connDot.className = 'status-dot' + (ui.connState === 'live' ? ' is-live' : '');
      const count = room ? room.players.length : 1;
      el.connLabel.textContent = ui.connState === 'live' ? `Online · ${count}/${MAX_PLAYERS}` : 'Connecting…';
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
      const cardEl = document.createElement('div');
      const isTurn = !r.finished && room.players.length >= 2 && r.turnIndex === idx;
      const isDead = r.finished && r.loserId === p.id;
      const isWin = r.finished && r.winnerIds.includes(p.id);
      const tagHtml = isDead ? `<span class="seat-tag tag-dead">Dead</span>`
        : isWin ? `<span class="seat-tag tag-win">Win</span>`
        : isTurn ? `<span class="seat-tag tag-turn">Rolling</span>` : '';

      const perkIcons = (p.perks || []).map((id) => PERKS[id] ? PERKS[id].icon : '').join('');
      const subtitle = p.isBot
        ? `${p.botTitle} · ${WOW_CLASSES[p.cls].label}`
        : `${WOW_CLASSES[p.cls].label}${p.net !== 0 ? ` · ${p.net > 0 ? '+' : ''}${formatGold(p.net)}` : ''}`;

      renderCallingCard(cardEl, {
        name: p.name, cls: p.cls, title: p.title || 'none', rawName: Boolean(p.isBot),
        emblem: p.emblem || 'die', card: p.card || 'goldshire', frame: p.frame || 'common', playtester: p.playtester,
        subtitle, isMe: p.id === myId, isTurn, isDead, isWin, tagHtml, perkIcons,
        seatId: p.perks && p.perks.length ? p.id : null
      });
      const perksBtn = cardEl.querySelector('[data-seat-perks]');
      if (perksBtn) {
        perksBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (ui.activeTooltip && ui.activeTooltip.kind === 'seat' && ui.activeTooltip.seatId === p.id) {
            closePerkTooltip();
          } else {
            ui.activeTooltip = { kind: 'seat', seatId: p.id };
            renderPerksTray();
            renderPerkTooltip();
          }
        });
      }
      el.seatsRow.appendChild(cardEl);
    });

    if (ui.mode === 'online' && room.players.length < MAX_PLAYERS) {
      const empty = document.createElement('button');
      empty.type = 'button'; empty.className = 'seat-empty';
      empty.textContent = room.players.length === 1 ? '+ Tap to copy invite link (2–3P)' : '+ Invite 3rd player';
      empty.addEventListener('click', copyInviteLink);
      el.seatsRow.appendChild(empty);
    }
  }

  function renderPerksTray() {
    const show = room && room.ruleset === 'perks';
    el.perksTray.hidden = !show;
    if (!show) { closePerkTooltip(); return; }

    const me = getMySeat();
    const r = room.round;
    const canDraftOrSwap = me && (!r.active || r.finished) && ui.mode !== 'gauntlet';
    el.btnDraftPerk.hidden = !canDraftOrSwap;
    if (canDraftOrSwap) {
      el.btnDraftPerk.textContent = me.perks.length >= 3 ? 'Swap Perk' : `+ Draft (${me.perks.length}/3)`;
    }

    if (!me || me.perks.length === 0) {
      el.perksList.innerHTML = ui.mode === 'gauntlet'
        ? '<span class="muted-xs" style="align-self:center">No perks drafted this run</span>'
        : '<span class="muted-xs" style="align-self:center">Tap <strong>+ Draft</strong> to pick a roguelike perk (3 slots)</span>';
      if (ui.activeTooltip && ui.activeTooltip.kind === 'perk') closePerkTooltip();
      else renderPerkTooltip();
      return;
    }

    el.perksList.innerHTML = '';
    me.perks.forEach((pid) => {
      const p = PERKS[pid]; if (!p) return;
      const { usable, label } = perkAvailability(me, pid);
      const spent = (me.spentPerks || []).includes(pid);
      const isSelected = Boolean(ui.activeTooltip && ui.activeTooltip.kind === 'perk' && ui.activeTooltip.perkId === pid);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perk-chip frame-${p.rarity} ${usable ? 'is-usable' : 'is-inactive'} ${spent ? 'is-spent' : ''} ${!usable && isSelected ? 'is-selected' : ''}`;
      btn.setAttribute('aria-disabled', String(!usable));
      btn.title = p.desc;
      btn.innerHTML = `<span>${p.icon} <strong>${escapeHtml(p.name)}</strong></span><span class="perk-chip-meta">${escapeHtml(label)}</span>`;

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

  function renderControlsOnly() {
    if (!room) return;
    const r = room.round;
    const isGauntlet = ui.mode === 'gauntlet';
    const canEdit = !isGauntlet && (ui.mode === 'local' || ui.isHost) && !roundLocked();
    const over = r.finished && !ui.animating; // hold the rematch buttons until the last roll lands
    const limit = canEdit ? wagerLimit() : MAX_WAGER;

    el.summaryText.textContent = isGauntlet
      ? `Stage ${ui.gauntletStage + 1}/5 · ${formatGold(room.wager)} · ${room.players[0].perks.length ? 'Perks' : 'No perks'}`
      : `${formatGold(room.wager)} · ${room.mult}× · ${room.ruleset === 'perks' ? 'Perks ON' : 'Classic'}`;

    el.btnToggleWager.hidden = isGauntlet || !canEdit;
    if (!canEdit || isGauntlet) { el.wagerDrawer.hidden = true; el.btnToggleWager.setAttribute('aria-expanded', 'false'); }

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
    el.postRoundActions.hidden = !over;

    if (!over) {
      if (room.players.length < 2) {
        el.btnRoll.disabled = true; el.btnRollLabel.textContent = 'Waiting for 2nd player…'; el.btnRollHint.hidden = true;
      } else {
        const actor = room.players[r.turnIndex];
        const isMyTurn = ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot) || (ui.mode === 'online' && actor.id === ui.myPeerId);
        el.btnRoll.disabled = ui.animating || !isMyTurn;
        el.btnRollLabel.textContent = r.finished ? 'Rolling…' : isMyTurn ? `/roll ${r.currentMax}` : `${actor.name} rolling…`;
        el.btnRollHint.hidden = !isMyTurn;
      }
    } else if (isGauntlet) {
      const won = r.winnerIds.includes('hero');
      const more = ui.gauntletStage < GAUNTLET_BOSSES.length - 1;
      el.btnRematch.disabled = false; el.btnDouble.hidden = true;
      el.rematchText.textContent = won && more ? 'Draft Perk & Next Boss' : won ? 'Gauntlet Cleared! Play Again' : 'Retry Gauntlet';
      el.rematchWager.textContent = won && more ? `Stage ${ui.gauntletStage + 2}/5` : 'Stage 1/5';
    } else {
      const canHostNext = ui.mode === 'local' || ui.isHost;
      el.btnDouble.hidden = false; el.btnRematch.disabled = !canHostNext; el.btnDouble.disabled = !canHostNext || room.wager * 2 > wagerLimit();
      el.rematchText.textContent = 'Rematch';
      el.rematchWager.textContent = formatGold(canHostNext ? Math.min(room.wager, wagerLimit()) : room.wager);
      el.doubleWager.textContent = formatGold(room.wager * 2);
    }
  }

  function renderTable() {
    renderTopbarRoom(); renderTopbarAccount();
    if (!room) {
      el.turnBanner.textContent = `Joining table ${ui.roomCode}…`;
      el.rollNumber.textContent = '—'; el.rollSubline.textContent = 'Syncing table state';
      el.btnRoll.disabled = true; el.btnRollLabel.textContent = 'Joining…'; el.btnRollHint.hidden = true;
      return;
    }

    renderSeats(); renderPerksTray();
    const r = room.round; const pot = computePot();
    el.rangeReadout.textContent = `1–${formatNum(r.currentMax)}`;
    const odds = (1 / Math.max(1, r.currentMax)) * 100;
    el.oddsReadout.textContent = odds >= 10 ? `${odds.toFixed(1)}%` : `${odds.toFixed(2)}%`;
    el.potReadout.textContent = formatGold(pot);

    el.stage.setAttribute('data-danger', r.finished ? 'dead' : r.currentMax <= 10 ? 'high' : 'low');
    el.rollNumber.classList.remove('is-dead', 'is-clutch');

    if (r.finished) {
      el.rollNumber.textContent = '1'; el.rollNumber.classList.add('is-dead');
      const loser = room.players.find((p) => p.id === r.loserId);
      const winners = room.players.filter((p) => r.winnerIds.includes(p.id));
      el.turnBanner.textContent = `${loser ? loser.name : 'Player'} rolled 1 — Death`;
      el.rollSubline.textContent = winners.length > 1
        ? `${loser ? loser.name : 'Player'} pays ${formatGold(Math.round(room.wager * r.potBonusMult))} each (${formatGold(pot)} pot)`
        : `${winners[0] ? winners[0].name : 'Winner'} wins ${formatGold(pot)}`;
    } else if (room.players.length < 2) {
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = 'Waiting for 1–2 players';
      el.rollSubline.textContent = `Tap ${ui.roomCode} above to copy invite link`;
    } else if (!r.lastRoll) {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = isMe ? 'Your turn to open' : `${actor.name} opens`;
      el.rollSubline.textContent = `Roll 1–${formatNum(r.currentMax)} · First to 1 pays ${formatGold(pot)}`;
    } else {
      const actor = room.players[r.turnIndex];
      const isMe = (ui.mode === 'online' && actor.id === ui.myPeerId) || (ui.mode === 'gauntlet' && !actor.isBot);
      el.rollNumber.textContent = formatNum(r.lastRoll.value);
      if (r.lastRoll.value === 2) el.rollNumber.classList.add('is-clutch');
      el.turnBanner.textContent = isMe ? 'Your turn!' : `${actor.name}'s turn`;
      el.rollSubline.textContent = r.lastRoll.perkEvent || `${r.lastRoll.name} rolled ${formatNum(r.lastRoll.value)} (1–${formatNum(r.lastRoll.max)})`;
    }

    const logPct = r.finished ? 0 : r.startMax <= 2 ? 100 : Math.max(3, (Math.log(r.currentMax) / Math.log(r.startMax)) * 100);
    el.decayFill.style.width = `${logPct.toFixed(1)}%`;
    el.rollsCount.textContent = r.rollCount ? `${r.rollCount} ${r.rollCount === 1 ? 'roll' : 'rolls'}` : 'Ready';
    el.startMaxLabel.textContent = formatNum(r.startMax);
    renderControlsOnly();
  }

  // --- Profile Bottom Sheet Modal (with All / Unlocked Filter) ---
  function filterBarHtml(label, unlockedCount, totalCount) {
    return `
      <div class="filter-row">
        <span class="field-label">${escapeHtml(label)} (${unlockedCount}/${totalCount})</span>
        <div class="filter-pills">
          <button type="button" class="mini-seg ${ui.collectionFilter === 'all' ? 'is-active' : ''}" data-cfilter="all">All</button>
          <button type="button" class="mini-seg ${ui.collectionFilter === 'unlocked' ? 'is-active' : ''}" data-cfilter="unlocked">Unlocked</button>
        </div>
      </div>`;
  }

  function wireFilterButtons() {
    el.profileTabBody.querySelectorAll('[data-cfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.collectionFilter = btn.dataset.cfilter;
        renderProfileModal();
      });
    });
  }

  function renderProfileModal() {
    const acct = activeAccount(); if (!acct) return;
    renderCallingCard(el.modalCallingCard, {
      name: acct.name, cls: acct.cls, title: acct.equippedTitle, emblem: acct.equippedEmblem,
      card: acct.equippedCard, frame: acct.equippedFrame, playtester: acct.playtester,
      subtitle: `Lv ${acct.level} ${WOW_CLASSES[acct.cls].label} · ${formatGold(acct.gold)}`
    });
    const xpNeeded = acct.level * 100;
    el.profileLevelLine.textContent = `Level ${acct.level} · ${acct.xp} / ${xpNeeded} XP`;
    el.profileXpFill.style.width = `${Math.min(100, (acct.xp / xpNeeded) * 100)}%`;
    el.profileStatsMini.textContent = `${acct.wins}W–${acct.losses}L · ${achievementPoints(acct)} pts`;
    el.profileTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.ptab === ui.activeProfileTab));

    const tab = ui.activeProfileTab;
    const onlyUnlocked = ui.collectionFilter === 'unlocked';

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

      const activeCount = allPerks.filter((p) => p.kind === 'active').length;
      const passiveCount = allPerks.length - activeCount;

      const buildPerkCardsHtml = () => {
        const q = (ui.perkQuery || '').trim().toLowerCase();
        const filtered = allPerks.filter((p) => {
          if (ui.perkFilter === 'table' && !tablePerkIds.has(p.id)) return false;
          if (ui.perkFilter === 'active' && p.kind !== 'active') return false;
          if (ui.perkFilter === 'passive' && p.kind !== 'passive') return false;
          if (!q) return true;
          return p.name.toLowerCase().includes(q)
            || p.desc.toLowerCase().includes(q)
            || p.rarity.toLowerCase().includes(q)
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
        return filtered.map((p) => {
          const isEq = myPerkIds.has(p.id);
          const owners = seatOwners.get(p.id) || [];
          const seen = (acct.seenPerks || []).includes(p.id);
          const typeLabel = p.kind === 'active' ? `Active · ${p.uses || 1}×/rd` : 'Passive';
          return `
            <div class="perk-index-card frame-${p.rarity} ${isEq ? 'is-equipped' : ''}">
              <div class="perk-index-head">
                <span class="perk-index-name">${p.icon} ${escapeHtml(p.name)}</span>
                <span class="perk-tag" style="color:var(--rarity-${p.rarity})">${escapeHtml(p.rarity)}</span>
              </div>
              <div class="perk-index-tags">
                <span class="perk-tag ${p.kind === 'active' ? 'perk-tag-active' : 'perk-tag-passive'}">${escapeHtml(typeLabel)}</span>
                ${isEq ? `<span class="perk-tag perk-tag-equipped">Equipped</span>` : ''}
                ${owners.length ? `<span class="perk-tag perk-tag-table">On ${escapeHtml(owners.join(', '))}</span>` : ''}
                ${!isEq && seen ? `<span class="perk-tag perk-tag-seen">✓ Drafted</span>` : ''}
              </div>
              <div class="perk-index-desc">${escapeHtml(p.desc)}</div>
            </div>`;
        }).join('');
      };

      el.profileTabBody.innerHTML = `
        <div class="perk-index-controls">
          <div class="filter-row">
            <span class="field-label">Perks (${allPerks.length} total · ${(acct.seenPerks || []).length}/${allPerks.length} drafted)</span>
          </div>
          <input id="perk-search" class="perk-search" type="search" value="${escapeHtml(ui.perkQuery)}" placeholder="Search perks (e.g. ankh, frost, gold, shield)..." aria-label="Search perks" />
          <div class="filter-pills">
            <button type="button" class="mini-seg ${ui.perkFilter === 'all' ? 'is-active' : ''}" data-pfilter="all">All (${allPerks.length})</button>
            ${tablePerkIds.size ? `<button type="button" class="mini-seg ${ui.perkFilter === 'table' ? 'is-active' : ''}" data-pfilter="table">At Table (${tablePerkIds.size})</button>` : ''}
            <button type="button" class="mini-seg ${ui.perkFilter === 'active' ? 'is-active' : ''}" data-pfilter="active">Active (${activeCount})</button>
            <button type="button" class="mini-seg ${ui.perkFilter === 'passive' ? 'is-active' : ''}" data-pfilter="passive">Passive (${passiveCount})</button>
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
    } else if (tab === 'cards') {
      const allCards = Object.values(CALLING_CARDS);
      const shown = onlyUnlocked ? allCards.filter((c) => acct.unlockedCards.includes(c.id)) : allCards;
      el.profileTabBody.innerHTML = `
        ${filterBarHtml('Calling Cards', acct.unlockedCards.length, allCards.length)}
        <div class="cc-picker-list">${shown.map((c) => {
          const unlocked = acct.unlockedCards.includes(c.id);
          const eq = acct.equippedCard === c.id;
          return `
            <button type="button" class="cc-picker-item frame-${c.rarity} ${eq ? 'is-equipped' : ''}" data-card="${c.id}" ${!unlocked ? 'disabled' : ''}>
              <div class="cc-bg" aria-hidden="true"><img src="${c.img}" alt="" loading="lazy" decoding="async" /></div>
              <div class="cc-scrim" aria-hidden="true"></div>
              <div class="cc-picker-meta">
                <strong>${escapeHtml(c.name)}</strong>
                <span>${unlocked ? c.rarity.toUpperCase() : escapeHtml(c.hint)}</span>
              </div>
              <span class="cc-pill">${eq ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}</span>
            </button>`;
        }).join('')}</div>`;
      wireFilterButtons();
      el.profileTabBody.querySelectorAll('.cc-picker-item').forEach((b) => b.addEventListener('click', () => {
        acct.equippedCard = b.dataset.card; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
    } else if (tab === 'emblems') {
      const allEmblems = Object.entries(EMBLEMS);
      const shownEmblems = onlyUnlocked ? allEmblems.filter(([id]) => acct.unlockedEmblems.includes(id)) : allEmblems;
      el.profileTabBody.innerHTML = `
        ${filterBarHtml('Emblems', acct.unlockedEmblems.length, allEmblems.length)}
        <div class="cosmetic-grid">${shownEmblems.map(([id, e]) => {
          const unlocked = acct.unlockedEmblems.includes(id);
          const eq = acct.equippedEmblem === id;
          return `<button type="button" class="grid-card equip-emblem ${eq ? 'is-equipped' : ''}" data-id="${id}" ${!unlocked ? 'disabled' : ''} title="${escapeHtml(e.hint || e.name)}">
            <span class="grid-emb"><img src="${e.img}" alt="" loading="lazy" decoding="async" /></span>
            <span>${escapeHtml(e.name)}</span>
            <span class="muted-xs">${eq ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}</span>
          </button>`;
        }).join('')}</div>
        <div class="field-label" style="margin-top:6px">Frames (${acct.unlockedFrames.length}/${FRAMES.length})</div>
        <div class="cosmetic-grid">${FRAMES.map((f) => {
          const unlocked = acct.unlockedFrames.includes(f.id);
          const eq = acct.equippedFrame === f.id;
          return `<button type="button" class="grid-card frame-${f.id} equip-frame ${eq ? 'is-equipped' : ''}" data-id="${f.id}" ${!unlocked ? 'disabled' : ''}>
            <strong style="color:var(--rarity-${f.id})">${escapeHtml(f.rarity)}</strong>
            <span>${escapeHtml(f.name)}</span>
            <span class="muted-xs">${eq ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}</span>
          </button>`;
        }).join('')}</div>`;
      wireFilterButtons();
      el.profileTabBody.querySelectorAll('.equip-emblem').forEach((b) => b.addEventListener('click', () => {
        acct.equippedEmblem = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
      el.profileTabBody.querySelectorAll('.equip-frame').forEach((b) => b.addEventListener('click', () => {
        acct.equippedFrame = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
    } else if (tab === 'titles') {
      const shownTitles = onlyUnlocked ? TITLES.filter((t) => acct.unlockedTitles.includes(t.id)) : TITLES;
      el.profileTabBody.innerHTML = `
        ${filterBarHtml('Titles', acct.unlockedTitles.length, TITLES.length)}
        <div class="cosmetic-list">${shownTitles.map((t) => {
          const unlocked = acct.unlockedTitles.includes(t.id);
          const eq = acct.equippedTitle === t.id;
          return `
            <div class="cosmetic-item ${eq ? 'is-equipped' : ''} ${!unlocked ? 'is-locked' : ''}">
              <div>
                <strong>${escapeHtml(t.format(acct.name))}</strong>
                <span class="title-rarity-pill" style="color:var(--rarity-${t.rarity})">${t.rarity}</span>
                <div class="muted-xs">${escapeHtml(t.hint)}</div>
              </div>
              ${unlocked ? `<button type="button" class="${eq ? 'chip is-active' : 'ghost-btn'} equip-title" data-id="${t.id}">${eq ? 'Equipped' : 'Equip'}</button>` : `<span class="muted-xs">Locked</span>`}
            </div>`;
        }).join('')}</div>`;
      wireFilterButtons();
      el.profileTabBody.querySelectorAll('.equip-title').forEach((b) => b.addEventListener('click', () => {
        acct.equippedTitle = b.dataset.id; saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
      }));
    } else if (tab === 'achievements') {
      const shownAch = onlyUnlocked ? ACHIEVEMENTS.filter((a) => acct.achievements.includes(a.id)) : ACHIEVEMENTS;
      el.profileTabBody.innerHTML = `
        ${filterBarHtml('Achievements', acct.achievements.length, ACHIEVEMENTS.length)}
        <div class="cosmetic-list">${shownAch.map((a) => {
          const done = acct.achievements.includes(a.id);
          return `
            <div class="ach-item ${done ? 'is-unlocked' : ''}">
              <div><strong>${done ? '🏆 ' : ''}${escapeHtml(a.name)}</strong><div class="muted-xs">${escapeHtml(a.desc)}</div><div class="muted-xs gold-text">${escapeHtml(a.reward)}</div></div>
              <span class="ach-pts">${done ? '✓ ' : ''}${a.pts}</span>
            </div>`;
        }).join('')}</div>`;
      wireFilterButtons();
    } else {
      renderAccountTab(acct);
    }
  }

  function renderAccountTab(acct) {
    el.profileTabBody.innerHTML = `
      <section class="acct-section">
        <span class="field-label">Redeem Code</span>
        <form id="redeem-form" class="redeem-row" autocomplete="off">
          <input id="redeem-input" class="perk-search" type="text" maxlength="40" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Enter code" aria-label="Code" />
          <button type="submit" class="cta-sm-btn">Redeem</button>
        </form>
        <p id="redeem-msg" class="muted-xs" role="status">${acct.playtester ? 'This character holds the 1-of-1 Playtester badge.' : ''}</p>
      </section>
      <section class="acct-section">
        <span class="field-label">Reset Account</span>
        <p class="mode-desc">Clears ${escapeHtml(acct.name)}'s gold, level, record, and unlocks. Name, class, and PIN stay.${acct.playtester ? ' You can redeem your Playtester code again afterwards.' : ''}</p>
        <button type="button" class="ghost-btn" id="acct-reset">Reset Account</button>
      </section>
      ${IS_PREVIEW ? `
      <section class="acct-section">
        <span class="field-label">Preview Sandbox</span>
        <div class="sandbox-grid">
          <button type="button" class="secondary-btn" id="sb-gold">+1,000g &amp; +100 XP</button>
          <button type="button" class="secondary-btn" id="sb-unlock-all">Unlock All (except Playtester)</button>
          <button type="button" class="secondary-btn" id="sb-toast">Test Achievement Toast</button>
        </div>
      </section>` : ''}`;

    $('redeem-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await claimCode($('redeem-input').value);
      if (res.ok) renderProfileModal();
      const msg = $('redeem-msg');
      if (msg) { msg.textContent = res.message; msg.className = res.ok ? 'muted-xs' : 'form-error'; }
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
      fresh.pinHash = acct.pinHash; fresh.lastRoundId = acct.lastRoundId;
      accounts[ui.activeAcctKey] = fresh;
      saveAccounts(); syncProfileToRoom(); renderProfileModal(); renderTopbarAccount();
    });

    if (!IS_PREVIEW) return;
    $('sb-gold').addEventListener('click', () => { acct.gold += 1000; grantXp(100); saveAccounts(); renderProfileModal(); });
    $('sb-unlock-all').addEventListener('click', () => {
      const open = (list) => list.filter((x) => !x.exclusive).map((x) => x.id);
      const withIds = (obj) => Object.entries(obj).map(([id, x]) => ({ ...x, id }));
      grantUnlocks(acct, { cards: open(withIds(CALLING_CARDS)), emblems: open(withIds(EMBLEMS)), titles: open(TITLES), frames: FRAMES.map((f) => f.id) });
      acct.seenPerks = Object.keys(PERKS);
      ACHIEVEMENTS.forEach((a) => grantAchievement(acct, a));
      acct.level = Math.max(acct.level, 5);
      saveAccounts(); renderProfileModal(); renderTopbarAccount();
      showToast('Preview sandbox', 'Everything unlocked', 'All cards, emblems, titles & achievements except Playtester');
    });
    $('sb-toast').addEventListener('click', () => showAchievementToast(ACHIEVEMENTS.find((a) => !acct.achievements.includes(a.id)) || ACHIEVEMENTS[0]));
  }

  function syncProfileToRoom() {
    if (!room) return;
    const acct = activeAccount(); if (!acct) return;
    const me = getMySeat();
    if (me) {
      me.name = acct.name; me.title = acct.equippedTitle; me.emblem = acct.equippedEmblem;
      me.card = acct.equippedCard; me.frame = acct.equippedFrame; me.playtester = acct.playtester;
      if (ui.mode === 'online') {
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
      subtitle: `Lv 1 ${WOW_CLASSES[el.signupClass.value || 'shaman'].label} · 1,000g`
    });
  }

  function renderSavedAccounts() {
    const list = Object.entries(accounts);
    el.savedAccountsWrap.hidden = list.length === 0;
    el.savedAccountsList.innerHTML = '';
    list.forEach(([key, a]) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'saved-item';
      const cardBox = document.createElement('div');
      renderCallingCard(cardBox, {
        name: a.name, cls: a.cls, title: a.equippedTitle, emblem: a.equippedEmblem,
        card: a.equippedCard, frame: a.equippedFrame, playtester: a.playtester,
        subtitle: `Lv ${a.level} · ${formatGold(a.gold)} · ${a.achievements.length}/${ACHIEVEMENTS.length} ach`,
        tagHtml: `<span class="cc-pill">${a.pinHash ? 'Enter PIN' : 'Sign in'}</span>`
      });
      btn.appendChild(cardBox);
      btn.addEventListener('click', () => {
        if (!a.pinHash) { setActiveAccount(key); showLobbyView(); return; }
        el.tabSignin.click();
        el.signinName.value = a.name; el.signinPin.value = ''; el.signinError.hidden = true;
        el.signinPin.focus();
      });
      el.savedAccountsList.appendChild(btn);
    });
  }

  function showAuthView() {
    flushRoll(); closeTransport(); forgetHostedRoom(); room = null; ui.roomCode = null;
    el.viewLobby.hidden = true; el.viewTable.hidden = true; el.viewAuth.hidden = false;
    el.inviteAuthNote.hidden = !ui.inviteCode;
    if (ui.inviteCode) el.inviteAuthCode.textContent = ui.inviteCode;
    renderTopbarAccount(); renderTopbarRoom(); updateSignupPreview(); renderSavedAccounts();
  }

  function showLobbyView() {
    const acct = activeAccount(); if (!acct) { showAuthView(); return; }
    flushRoll(); closeTransport(); forgetHostedRoom(); room = null; ui.roomCode = null; ui.isHost = false;
    el.viewAuth.hidden = true; el.viewTable.hidden = true; el.viewLobby.hidden = false;
    renderTopbarAccount(); renderTopbarRoom();
    const hasInvite = Boolean(ui.inviteCode);
    el.inviteLobbyBanner.hidden = !hasInvite;
    el.lobbyInviteActions.hidden = !hasInvite;
    el.lobbyDefaultActions.hidden = hasInvite;
    if (hasInvite) { el.inviteLobbyCode.textContent = ui.inviteCode; el.btnJoinInvite.textContent = `Join Table ${ui.inviteCode}`; }
    else syncUrl(null);
    runPendingClaim();
  }

  function showTableView() {
    el.viewAuth.hidden = true; el.viewLobby.hidden = true; el.viewTable.hidden = false;
    el.chatLog.innerHTML = ''; ui.lastRollSeq = 0;
    el.wagerDrawer.hidden = true; el.btnToggleWager.setAttribute('aria-expanded', 'false');
    renderTopbarRoom(); renderTopbarAccount();
  }

  function createOnlineRoom() {
    const code = genCode();
    room = makeInitialRoom(code, myPlayerDescriptor(), ui.ruleset);
    showTableView();
    appendLog('system', `Table ${code} created (${ui.ruleset === 'perks' ? 'Perks ON' : 'Classic'}). Tap code above to copy link.`);
    connectOnline(code, true, 0); renderTable();
  }

  function joinOnlineRoom(code, brokerIdx = 0) {
    const clean = sanitizeCode(code);
    if (clean.length < 3) { el.inputJoinCode.focus(); return; }
    ui.inviteCode = null; room = null; showTableView();
    appendLog('system', `Joining table ${clean}…`);
    connectOnline(clean, false, brokerIdx); renderTable();
  }

  function startLocalTable() {
    closeTransport(); ui.mode = 'local'; ui.isHost = true; ui.roomCode = null; syncUrl(null);
    room = makeInitialRoom('LOCAL', myPlayerDescriptor('local_1'), ui.ruleset);
    room.players.push({ id: 'local_2', name: 'Jaina', cls: 'mage', title: 'archmage', emblem: 'star', card: 'dalaran', frame: 'rare', net: 0, perks: [], spentPerks: [] });
    showTableView(); appendLog('system', 'Local 2P table ready.'); renderTable();
  }

  function startGauntletRun(stageIdx = 0, carryPerks = []) {
    closeTransport(); ui.mode = 'gauntlet'; ui.isHost = true; ui.roomCode = null; ui.gauntletStage = stageIdx; syncUrl(null);
    const boss = GAUNTLET_BOSSES[stageIdx];
    const hero = myPlayerDescriptor('hero'); hero.perks = carryPerks.slice(0, 3);
    room = makeInitialRoom('GAUNTLET', hero, 'perks');
    room.wager = boss.wager; room.mult = 10;
    room.players.push({
      id: 'boss', name: boss.name, cls: boss.cls, title: 'none', botTitle: boss.botTitle,
      emblem: boss.emblem, card: boss.card, frame: boss.frame, isBot: true, net: 0, perks: [...boss.perks], spentPerks: []
    });
    if (stageIdx === 0) showTableView();
    startNewRound(boss.wager, false, false);
    appendLog('system', `Gauntlet ${stageIdx + 1}/5: ${styledName(room.players[1])} challenges you for ${formatGold(boss.wager)}!`);
    openPerkDraft();
  }

  function triggerRoll() {
    if (!room || room.round.finished || ui.animating || room.players.length < 2) return;
    closePerkTooltip();
    const actor = room.players[room.round.turnIndex]; if (!actor) return;
    if (ui.mode === 'local' || (ui.mode === 'gauntlet' && !actor.isBot)) resolveRollForActor(actor.id);
    else if (ui.mode === 'online' && actor.id === ui.myPeerId) {
      if (ui.isHost) resolveRollForActor(ui.myPeerId);
      else sendPacket('roll_req', { id: ui.myPeerId });
    }
  }

  async function copyInviteLink() {
    if (ui.mode !== 'online' || !ui.roomCode) return;
    const url = shareUrl();
    try { await navigator.clipboard.writeText(url); } catch {
      const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    el.copyTag.textContent = 'Copied!'; el.roomPill.classList.add('is-copied');
    setTimeout(() => { el.copyTag.textContent = 'Copy'; el.roomPill.classList.remove('is-copied'); }, 1500);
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
    b.innerHTML = `<div class="cc-bg" aria-hidden="true"><img src="${c.img}" alt="" /></div><div class="cc-scrim" aria-hidden="true"></div><span>${escapeHtml(c.name)}</span>`;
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
    b.innerHTML = `<img src="${e.img}" alt="${escapeHtml(e.name)}" />`;
    b.addEventListener('click', () => {
      ui.selectedStarterEmblem = eid;
      el.signupEmblems.querySelectorAll('.emblem-opt').forEach((x) => x.classList.toggle('is-selected', x === b));
      updateSignupPreview();
    });
    el.signupEmblems.appendChild(b);
  });

  el.tabSignup.addEventListener('click', () => { el.tabSignup.classList.add('is-active'); el.tabSignin.classList.remove('is-active'); el.formSignup.hidden = false; el.formSignin.hidden = true; el.signupCardPreview.hidden = false; });
  el.tabSignin.addEventListener('click', () => { el.tabSignin.classList.add('is-active'); el.tabSignup.classList.remove('is-active'); el.formSignin.hidden = false; el.formSignup.hidden = true; el.signupCardPreview.hidden = true; });

  el.formSignup.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.signupName.value.trim().slice(0, 18);
    if (name.length < 2) { el.signupError.textContent = 'Name must be at least 2 characters.'; el.signupError.hidden = false; return; }
    const key = name.toLowerCase();
    if (accounts[key]) { el.signupError.textContent = 'That character exists. Use Sign In.'; el.signupError.hidden = false; return; }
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
    if (!acct) { el.signinError.textContent = 'Account not found in this browser.'; el.signinError.hidden = false; return; }
    if (acct.pinHash && simpleHash(el.signinPin.value) !== acct.pinHash) { el.signinError.textContent = 'Incorrect PIN.'; el.signinError.hidden = false; return; }
    el.signinError.hidden = true; setActiveAccount(key); el.signinName.value = ''; el.signinPin.value = ''; showLobbyView();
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

  el.roomPill.addEventListener('click', copyInviteLink);
  el.btnLeave.addEventListener('click', () => { if (ui.mode === 'online') sendPacket('leave', { id: ui.myPeerId }); ui.inviteCode = null; showLobbyView(); });

  el.btnToggleWager.addEventListener('click', () => {
    const open = el.wagerDrawer.hidden;
    el.wagerDrawer.hidden = !open;
    el.btnToggleWager.setAttribute('aria-expanded', String(open));
    el.btnToggleWager.textContent = open ? 'Settings ▴' : 'Settings ▾';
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
  el.btnSkipDraft.addEventListener('click', () => {
    el.modalDraft.close();
    if (skipBonusActive() && el.btnDraftBack.hidden) {
      const acct = activeAccount();
      if (acct) { acct.gold += 50; saveAccounts(); renderTopbarAccount(); }
      appendLog('system', 'Skipped perk draft (+50g bonus).');
      showPerkCallout('Skipped perk draft (+50g bonus).', 3200);
    }
  });
  el.btnRoll.addEventListener('click', triggerRoll);
  el.btnRematch.addEventListener('click', () => {
    if (!room || !room.round.finished || ui.animating) return;
    if (ui.mode === 'gauntlet') {
      const won = room.round.winnerIds.includes('hero');
      if (won && ui.gauntletStage < GAUNTLET_BOSSES.length - 1) startGauntletRun(ui.gauntletStage + 1, room.players[0].perks);
      else startGauntletRun(0, []);
      return;
    }
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(null, true, false);
  });
  el.btnDouble.addEventListener('click', () => {
    if (!room || !room.round.finished || ui.animating || !(ui.mode === 'local' || ui.isHost)) return;
    if (room.wager * 2 <= wagerLimit()) startNewRound(room.wager * 2, true, true);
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

  function openProfile(tabName = null) {
    if (typeof tabName === 'string') {
      ui.activeProfileTab = tabName;
      if (tabName === 'perks') { ui.perkFilter = 'all'; ui.perkQuery = ''; }
    }
    renderProfileModal();
    el.modalProfile.showModal();
  }
  el.btnAccount.addEventListener('click', () => openProfile());
  el.btnOpenProfile.addEventListener('click', () => openProfile('cards'));
  if (el.btnLobbyIndex) el.btnLobbyIndex.addEventListener('click', () => openProfile('perks'));
  if (el.btnTableIndex) el.btnTableIndex.addEventListener('click', () => openProfile('perks'));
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
  const claim = /^#claim=(.+)$/i.exec(window.location.hash);
  if (claim) {
    try { ui.pendingClaim = decodeURIComponent(claim[1]); } catch { ui.pendingClaim = claim[1]; }
    history.replaceState(null, '', window.location.pathname + window.location.search); // keep the code out of the address bar
  }

  const cleanedUp = Object.keys(accounts).filter((key) => { const reset = migrateAccount(accounts[key]); saveAccounts(key); return reset; });
  if (cleanedUp.length) showToast('Account update', 'Test unlocks removed', 'Everything your record shows you earned was kept.');

  if (ui.inviteCode && resumeHostedRoom(ui.inviteCode)) runPendingClaim();
  else if (activeAccount()) showLobbyView();
  else showAuthView();
})();
