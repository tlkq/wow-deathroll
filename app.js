(() => {
  'use strict';

  const MAX_PLAYERS = 3;
  const TOPIC_PREFIX = 'ag-wow-deathroll/v2';
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  const WOW_CLASSES = {
    warrior:     { label: 'Warrior',      color: '#C79C6E', light: '#8B5A2B', glyph: '⚔' },
    mage:        { label: 'Mage',         color: '#3FC7EB', light: '#0E7490', glyph: '✦' },
    rogue:       { label: 'Rogue',        color: '#FFF468', light: '#9A7B0A', glyph: '🗡' },
    priest:      { label: 'Priest',       color: '#E6E6E6', light: '#57534E', glyph: '✚' },
    warlock:     { label: 'Warlock',      color: '#9482C9', light: '#6D4EA3', glyph: '☽' },
    hunter:      { label: 'Hunter',       color: '#AAD372', light: '#3F7D20', glyph: '🏹' },
    paladin:     { label: 'Paladin',      color: '#F48CBA', light: '#B53872', glyph: '🛡' },
    shaman:      { label: 'Shaman',       color: '#3B9EFF', light: '#0056B3', glyph: '⚡' },
    druid:       { label: 'Druid',        color: '#FF7C0A', light: '#C25900', glyph: '❀' },
    deathknight: { label: 'Death Knight', color: '#E23A53', light: '#A81730', glyph: '☠' }
  };

  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PROFILE_KEY = 'wow_deathroll_profile_v2';

  // --- Minimal zero-dependency MQTT 3.1.1 over WebSocket client ---
  class MiniMqtt {
    constructor(urls, onReady, onMessage, onStatus) {
      this.urls = urls;
      this.brokerIndex = 0;
      this.onReady = onReady;
      this.onMessage = onMessage;
      this.onStatus = onStatus;
      this.ws = null;
      this.closed = false;
      this.connected = false;
      this.pingTimer = null;
      this.reconnectTimer = null;
      this.topics = [];
      this.buf = new Uint8Array(0);
      this.enc = new TextEncoder();
      this.dec = new TextDecoder();
      this.clientId = 'dr_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    }

    encodeVarLen(n) {
      const out = [];
      do {
        let b = n % 128;
        n = Math.floor(n / 128);
        if (n > 0) b |= 128;
        out.push(b);
      } while (n > 0);
      return out;
    }

    encodeStr(s) {
      const bytes = this.enc.encode(s);
      const out = new Uint8Array(2 + bytes.length);
      out[0] = (bytes.length >> 8) & 0xff;
      out[1] = bytes.length & 0xff;
      out.set(bytes, 2);
      return out;
    }

    concat(...arrays) {
      const total = arrays.reduce((s, a) => s + a.length, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const a of arrays) {
        out.set(a, off);
        off += a.length;
      }
      return out;
    }

    connect(topics, preferredBrokerIndex = 0) {
      this.topics = topics;
      this.brokerIndex = preferredBrokerIndex % this.urls.length;
      this.closed = false;
      this._open();
    }

    _open() {
      if (this.closed) return;
      clearTimeout(this.reconnectTimer);
      clearInterval(this.pingTimer);
      this.connected = false;
      this.buf = new Uint8Array(0);

      const url = this.urls[this.brokerIndex];
      this.onStatus('connecting', this.brokerIndex);

      let ws;
      try {
        ws = new WebSocket(url, 'mqtt');
      } catch {
        this._scheduleFailover();
        return;
      }
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      const connectTimeout = setTimeout(() => {
        if (!this.connected && this.ws === ws) {
          try { ws.close(); } catch {}
        }
      }, 5000);

      ws.onopen = () => {
        const proto = this.encodeStr('MQTT');
        const vh = this.concat(proto, new Uint8Array([0x04, 0x02, 0x00, 0x3c]));
        const payload = this.encodeStr(this.clientId);
        const rem = this.encodeVarLen(vh.length + payload.length);
        ws.send(this.concat(new Uint8Array([0x10, ...rem]), vh, payload));
      };

      ws.onmessage = (ev) => {
        if (!(ev.data instanceof ArrayBuffer)) return;
        this.buf = this.concat(this.buf, new Uint8Array(ev.data));
        this._drain(connectTimeout);
      };

      ws.onerror = () => {
        // onclose handles failover
      };

      ws.onclose = () => {
        clearTimeout(connectTimeout);
        clearInterval(this.pingTimer);
        if (this.closed) return;
        this.connected = false;
        this._scheduleFailover();
      };
    }

    _scheduleFailover() {
      if (this.closed) return;
      this.brokerIndex = (this.brokerIndex + 1) % this.urls.length;
      this.onStatus('reconnecting', this.brokerIndex);
      this.reconnectTimer = setTimeout(() => this._open(), 2200);
    }

    _drain(connectTimeout) {
      while (this.buf.length >= 2) {
        let mult = 1;
        let remLen = 0;
        let idx = 1;
        let done = false;
        while (idx < this.buf.length && idx <= 4) {
          const b = this.buf[idx++];
          remLen += (b & 0x7f) * mult;
          if ((b & 0x80) === 0) {
            done = true;
            break;
          }
          mult *= 128;
        }
        if (!done) return;
        const total = idx + remLen;
        if (this.buf.length < total) return;

        const pkt = this.buf.slice(0, total);
        this.buf = this.buf.slice(total);

        const type = pkt[0] >> 4;
        if (type === 2) {
          // CONNACK
          clearTimeout(connectTimeout);
          if (pkt[3] === 0) {
            this.connected = true;
            this._subscribeAll();
            this.pingTimer = setInterval(() => {
              if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(new Uint8Array([0xc0, 0x00]));
              }
            }, 28000);
          }
        } else if (type === 9) {
          // SUBACK
          this.onStatus('live', this.brokerIndex);
          this.onReady();
        } else if (type === 3) {
          // PUBLISH
          const qos = (pkt[0] >> 1) & 3;
          let p = idx;
          const tLen = (pkt[p] << 8) | pkt[p + 1];
          p += 2;
          const topic = this.dec.decode(pkt.slice(p, p + tLen));
          p += tLen;
          if (qos > 0) p += 2;
          const text = this.dec.decode(pkt.slice(p));
          this.onMessage(topic, text);
        }
      }
    }

    _subscribeAll() {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.topics.length === 0) return;
      const parts = [new Uint8Array([0x00, 0x01])];
      for (const t of this.topics) {
        parts.push(this.encodeStr(t), new Uint8Array([0x00]));
      }
      const body = this.concat(...parts);
      const rem = this.encodeVarLen(body.length);
      this.ws.send(this.concat(new Uint8Array([0x82, ...rem]), body));
    }

    publish(topic, jsonObj, retain = false) {
      if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
      const tBytes = this.encodeStr(topic);
      const pBytes = this.enc.encode(JSON.stringify(jsonObj));
      const rem = this.encodeVarLen(tBytes.length + pBytes.length);
      const header = retain ? 0x31 : 0x30;
      this.ws.send(this.concat(new Uint8Array([header, ...rem]), tBytes, pBytes));
      return true;
    }

    close() {
      this.closed = true;
      this.connected = false;
      clearTimeout(this.reconnectTimer);
      clearInterval(this.pingTimer);
      if (this.ws) {
        try { this.ws.close(); } catch {}
        this.ws = null;
      }
    }
  }

  // --- Web Audio Synth ---
  let audioCtx = null;
  function getAudio() {
    if (!ui.soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTick(pitch = 420) {
    const ctx = getAudio(); if (!ctx) return;
    const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(pitch, now); o.frequency.exponentialRampToValueAtTime(140, now + 0.032);
    g.gain.setValueAtTime(0.055, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.038);
  }

  function playLock(clutch) {
    const ctx = getAudio(); if (!ctx) return;
    const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(clutch ? 660 : 320, now); o.frequency.exponentialRampToValueAtTime(clutch ? 880 : 210, now + 0.11);
    g.gain.setValueAtTime(0.085, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.14);
  }

  function playCoins() {
    const ctx = getAudio(); if (!ctx) return;
    [1174, 1568, 2093].forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.055, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.24);
    });
  }

  function playDeathToll() {
    const ctx = getAudio(); if (!ctx) return;
    const now = ctx.currentTime;
    [130.8, 123.5].forEach((freq, idx) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = idx === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(freq, now); o.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.65);
      g.gain.setValueAtTime(idx === 0 ? 0.055 : 0.085, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.72);
    });
  }

  // --- Profile & Persistent Preferences ---
  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { name: 'Thrall', cls: 'shaman', soundOn: true, theme: null };
  }

  const profile = loadProfile();
  const ui = {
    soundOn: profile.soundOn !== false,
    theme: profile.theme || null,
    myId: sessionStorage.getItem('wow_dr_pid') || ('p_' + Math.random().toString(36).slice(2, 10)),
    mode: 'online', // 'online' | 'local'
    roomCode: null,
    brokerIdx: 0,
    isHost: false,
    connState: 'idle', // 'idle' | 'connecting' | 'live' | 'reconnecting' | 'local'
    animating: false,
    lastRollSeq: 0
  };
  sessionStorage.setItem('wow_dr_pid', ui.myId);

  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        name: profile.name,
        cls: profile.cls,
        soundOn: ui.soundOn,
        theme: ui.theme
      }));
    } catch {}
  }

  // --- Canonical Room State ---
  let room = null;
  let mqtt = null;
  let bc = null;
  let rollFrame = null;
  let joinRetryTimer = null;
  const seenMsgs = new Set();

  function makeInitialRoom(code, hostPlayer) {
    return {
      code,
      hostId: hostPlayer.id,
      wager: 100,
      mult: 10,
      players: [{ ...hostPlayer, net: 0 }],
      round: {
        active: false,
        finished: false,
        startMax: 1000,
        currentMax: 1000,
        turnIndex: 0,
        rollSeq: 0,
        lastRoll: null, // { seq, playerId, name, cls, value, max }
        loserId: null,
        winnerIds: []
      }
    };
  }

  // --- DOM ---
  const $ = (id) => document.getElementById(id);
  const el = {
    viewLobby: $('view-lobby'),
    viewTable: $('view-table'),
    inviteBanner: $('invite-banner'),
    inviteCodeDisplay: $('invite-code-display'),
    lobbyName: $('lobby-name'),
    lobbyClass: $('lobby-class'),
    lobbyActionsDefault: $('lobby-actions-default'),
    lobbyActionsInvite: $('lobby-actions-invite'),
    btnCreateRoom: $('btn-create-room'),
    joinForm: $('join-form'),
    inputJoinCode: $('input-join-code'),
    btnJoinInvite: $('btn-join-invite'),
    btnCancelInvite: $('btn-cancel-invite'),
    btnPlayLocal: $('btn-play-local'),
    btnThemeLobby: $('btn-theme-lobby'),
    roomBar: $('room-bar'),
    connDot: $('conn-dot'),
    roomCodeBadge: $('room-code-badge'),
    btnCopyLink: $('btn-copy-link'),
    btnSound: $('btn-sound'),
    iconSoundOn: $('icon-sound-on'),
    iconSoundOff: $('icon-sound-off'),
    btnTheme: $('btn-theme'),
    btnLeave: $('btn-leave'),
    wagerBar: $('wager-bar'),
    wagerChips: document.querySelectorAll('.chip[data-wager]'),
    inputWager: $('input-wager'),
    btnMult: $('btn-mult'),
    btnLocalSeats: $('btn-local-seats'),
    seatsRow: $('seats-row'),
    stage: $('roll-stage'),
    rangeReadout: $('range-readout'),
    oddsReadout: $('odds-readout'),
    potReadout: $('pot-readout'),
    turnBanner: $('turn-banner'),
    rollNumber: $('roll-number'),
    rollSubline: $('roll-subline'),
    decayFill: $('decay-fill'),
    rollsCount: $('rolls-count'),
    startMaxLabel: $('start-max-label'),
    btnRoll: $('btn-roll'),
    btnRollLabel: $('btn-roll-label'),
    btnRollHint: $('btn-roll-hint'),
    postRoundActions: $('post-round-actions'),
    btnRematch: $('btn-rematch'),
    rematchWager: $('rematch-wager'),
    btnDouble: $('btn-double'),
    doubleWager: $('double-wager'),
    connLabel: $('conn-label'),
    chatLog: $('chat-log'),
    chatForm: $('chat-form'),
    chatInput: $('chat-input')
  };

  // --- Helpers ---
  function isDarkTheme() {
    if (ui.theme === 'dark') return true;
    if (ui.theme === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function applyTheme() {
    if (ui.theme) document.documentElement.setAttribute('data-theme', ui.theme);
    else document.documentElement.removeAttribute('data-theme');
  }

  function classColor(clsKey, forLog = false) {
    const info = WOW_CLASSES[clsKey] || WOW_CLASSES.warrior;
    if (forLog) return info.color;
    return isDarkTheme() ? info.color : info.light;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatGold(n) {
    return `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()}g`;
  }

  function formatNum(n) {
    return Number(n).toLocaleString();
  }

  function styledName(p) {
    return `<strong style="color:${classColor(p.cls, true)}">${escapeHtml(p.name)}</strong>`;
  }

  function genCode() {
    const buf = new Uint8Array(5);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  }

  function sanitizeCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }

  function secureRandomInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let v;
    do {
      crypto.getRandomValues(buf);
      v = buf[0];
    } while (v >= limit);
    return (v % max) + 1;
  }

  function shareUrl() {
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    if (ui.mode === 'online' && ui.roomCode) {
      u.searchParams.set('code', ui.roomCode);
      if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx));
    }
    return u.toString();
  }

  function syncBrowserUrl(code) {
    const u = new URL(window.location.href);
    u.search = '';
    if (code) {
      u.searchParams.set('code', code);
      if (ui.brokerIdx > 0) u.searchParams.set('b', String(ui.brokerIdx));
    }
    history.replaceState(null, '', u.toString());
  }

  function appendLog(type, html) {
    const li = document.createElement('li');
    li.className = `log-${type}`;
    const ts = new Date().toTimeString().slice(0, 8);
    li.innerHTML = `<span class="log-time">[${ts}]</span>${html}`;
    el.chatLog.appendChild(li);
    while (el.chatLog.children.length > 120) el.chatLog.removeChild(el.chatLog.firstChild);
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
  }

  // --- Transport Layer (MQTT-over-WSS + BroadcastChannel mirror) ---
  function stateTopic(code) { return `${TOPIC_PREFIX}/${code}/state`; }
  function eventTopic(code) { return `${TOPIC_PREFIX}/${code}/events`; }

  function closeTransport() {
    clearInterval(joinRetryTimer);
    joinRetryTimer = null;
    if (mqtt) { mqtt.close(); mqtt = null; }
    if (bc) { bc.close(); bc = null; }
  }

  function sendPacket(kind, payload, retain = false) {
    const msg = {
      msgId: ui.myId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      kind,
      from: ui.myId,
      payload
    };
    seenMsgs.add(msg.msgId);
    if (seenMsgs.size > 400) {
      const first = seenMsgs.values().next().value;
      seenMsgs.delete(first);
    }

    if (ui.mode === 'online' && ui.roomCode) {
      const topic = kind === 'state' ? stateTopic(ui.roomCode) : eventTopic(ui.roomCode);
      if (mqtt) mqtt.publish(topic, msg, retain);
      if (bc) {
        try { bc.postMessage({ topic, msg }); } catch {}
      }
    }
  }

  function connectOnline(code, asHost, preferredBroker = 0) {
    closeTransport();
    ui.mode = 'online';
    ui.roomCode = code;
    ui.isHost = asHost;
    ui.brokerIdx = preferredBroker;
    ui.connState = 'connecting';
    syncBrowserUrl(code);

    const sTopic = stateTopic(code);
    const eTopic = eventTopic(code);

    const handleInbound = (topic, rawOrObj, viaBc = false) => {
      let msg;
      try {
        msg = typeof rawOrObj === 'string' ? JSON.parse(rawOrObj) : rawOrObj;
      } catch { return; }
      if (!msg || !msg.msgId || seenMsgs.has(msg.msgId)) return;
      seenMsgs.add(msg.msgId);
      if (msg.from === ui.myId) return;
      if (viaBc && ui.connState !== 'live') {
        ui.connState = 'live';
        renderHeader();
      }
      onRemoteMessage(msg);
    };

    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(`wow-deathroll-${code}`);
      bc.onmessage = (ev) => {
        if (ev.data && ev.data.msg) handleInbound(ev.data.topic, ev.data.msg, true);
      };
    }

    mqtt = new MiniMqtt(
      BROKERS,
      () => {
        if (ui.isHost && room) {
          broadcastState();
        } else {
          sendPacket('join', { id: ui.myId, name: profile.name, cls: profile.cls });
        }
      },
      (topic, text) => handleInbound(topic, text, false),
      (status, bIdx) => {
        ui.connState = status;
        ui.brokerIdx = bIdx;
        if (status === 'live') syncBrowserUrl(code);
        renderHeader();
      }
    );

    mqtt.connect([sTopic, eTopic], preferredBroker);

    if (asHost) {
      setTimeout(() => { if (ui.mode === 'online' && room) broadcastState(); }, 150);
    } else {
      let attempts = 0;
      const tryJoin = () => {
        if (ui.mode !== 'online' || ui.isHost) { clearInterval(joinRetryTimer); return; }
        const seated = room && room.players.some((p) => p.id === ui.myId);
        const full = room && room.players.length >= MAX_PLAYERS;
        if (seated || full || attempts >= 8) { clearInterval(joinRetryTimer); return; }
        attempts++;
        sendPacket('join', { id: ui.myId, name: profile.name, cls: profile.cls });
      };
      setTimeout(tryJoin, 150);
      joinRetryTimer = setInterval(tryJoin, 2400);
    }
  }

  function broadcastState() {
    if (!room) return;
    sendPacket('state', room, true);
  }

  // --- Authoritative Game Logic (runs on Host or Local mode) ---
  function startNewRound(wagerOverride = null, announce = true) {
    if (!room) return;
    if (wagerOverride !== null) {
      room.wager = Math.max(1, Math.min(1000000, Math.floor(wagerOverride)));
    }
    const startMax = Math.max(2, room.wager * room.mult);
    room.round = {
      active: false,
      finished: false,
      startMax,
      currentMax: startMax,
      turnIndex: 0,
      rollSeq: room.round.rollSeq,
      lastRoll: null,
      loserId: null,
      winnerIds: []
    };
    if (announce) {
      const pot = room.players.length >= 3 ? room.wager * (room.players.length - 1) : room.wager;
      appendLog('system', `New table ready — Wager ${formatGold(room.wager)} (Pot ${formatGold(pot)}), start 1–${formatNum(startMax)}.`);
    }
    if (ui.mode === 'online' && ui.isHost) broadcastState();
    renderTable();
  }

  function hostProcessRoll(actorId) {
    if (!room || room.round.finished) return;
    if (room.players.length < 2) return;
    const expected = room.players[room.round.turnIndex];
    if (!expected || expected.id !== actorId) return;

    const currentMax = room.round.currentMax;
    const value = secureRandomInt(currentMax);
    const seq = room.round.rollSeq + 1;

    room.round.active = true;
    room.round.rollSeq = seq;
    room.round.lastRoll = {
      seq,
      playerId: expected.id,
      name: expected.name,
      cls: expected.cls,
      value,
      max: currentMax
    };

    if (value === 1) {
      room.round.currentMax = 1;
      room.round.finished = true;
      room.round.loserId = expected.id;
      const winners = room.players.filter((p) => p.id !== expected.id);
      room.round.winnerIds = winners.map((p) => p.id);
      const payoutPerWinner = room.wager;
      expected.net -= payoutPerWinner * winners.length;
      winners.forEach((w) => { w.net += payoutPerWinner; });
    } else {
      room.round.currentMax = value;
      room.round.turnIndex = (room.round.turnIndex + 1) % room.players.length;
    }

    if (ui.mode === 'online' && ui.isHost) {
      broadcastState();
    }
    applyStateUpdate(room);
  }

  function onRemoteMessage(msg) {
    if (msg.kind === 'state') {
      const incoming = msg.payload;
      if (!incoming || incoming.code !== ui.roomCode) return;

      // If we're a guest and not yet seated in incoming state, re-request join once
      if (!ui.isHost) {
        const prevRoom = room;
        room = incoming;
        const seated = room.players.some((p) => p.id === ui.myId);
        if (!seated && room.players.length < MAX_PLAYERS && !prevRoom) {
          sendPacket('join', { id: ui.myId, name: profile.name, cls: profile.cls });
        }
        applyStateUpdate(room);
      } else if (room && incoming.hostId === room.hostId && incoming.round.rollSeq > room.round.rollSeq) {
        room = incoming;
        applyStateUpdate(room);
      }
      return;
    }

    if (msg.kind === 'chat') {
      const p = msg.payload;
      if (p && p.text) {
        if (p.emote) appendLog('emote', `${styledName(p)} ${escapeHtml(p.text)}`);
        else appendLog('say', `${styledName(p)}: ${escapeHtml(p.text)}`);
      }
      return;
    }

    if (!ui.isHost || !room) return;

    if (msg.kind === 'join') {
      const p = msg.payload;
      if (!p || !p.id) return;
      const existing = room.players.find((x) => x.id === p.id);
      if (existing) {
        existing.name = p.name || existing.name;
        existing.cls = WOW_CLASSES[p.cls] ? p.cls : existing.cls;
      } else if (room.players.length < MAX_PLAYERS) {
        const added = {
          id: p.id,
          name: (p.name || 'Adventurer').slice(0, 18),
          cls: WOW_CLASSES[p.cls] ? p.cls : 'warrior',
          net: 0
        };
        room.players.push(added);
        appendLog('system', `${styledName(added)} joined the table (${room.players.length}/${MAX_PLAYERS}).`);
      } else {
        appendLog('system', `${escapeHtml(p.name || 'Someone')} is spectating (table full).`);
      }
      broadcastState();
      renderTable();
      return;
    }

    if (msg.kind === 'leave') {
      const idx = room.players.findIndex((p) => p.id === msg.from);
      if (idx !== -1 && msg.from !== ui.myId) {
        const [removed] = room.players.splice(idx, 1);
        appendLog('system', `${styledName(removed)} left the table.`);
        if (room.round.turnIndex >= room.players.length) room.round.turnIndex = 0;
        if (room.players.length < 2 && room.round.active && !room.round.finished) {
          startNewRound(null, false);
        } else {
          broadcastState();
          renderTable();
        }
      }
      return;
    }

    if (msg.kind === 'roll_req') {
      hostProcessRoll(msg.from);
    }
  }

  function applyStateUpdate(nextRoom) {
    const lr = nextRoom.round.lastRoll;
    if (lr && lr.seq > ui.lastRollSeq) {
      ui.lastRollSeq = lr.seq;
      animateRollVisual(lr, nextRoom);
    } else {
      renderTable();
    }
  }

  function animateRollVisual(lr, snapshot) {
    cancelAnimationFrame(rollFrame);
    ui.animating = true;
    renderControlsOnly();

    const duration = lr.max <= 10 ? 480 : 320;
    const start = performance.now();
    let lastTick = 0;

    el.rollNumber.classList.remove('is-dead', 'is-clutch', 'is-impact');
    el.rollNumber.classList.add('is-rolling');

    function finish() {
      ui.animating = false;
      el.rollNumber.classList.remove('is-rolling');
      el.rollNumber.classList.add('is-impact');
      setTimeout(() => el.rollNumber.classList.remove('is-impact'), 150);

      const isDeath = lr.value === 1;
      const isClutch = !isDeath && lr.value === 2 && lr.max >= 5;

      if (isDeath) {
        playDeathToll();
        appendLog(
          'death',
          `${styledName(lr)} rolls 1 (1-${formatNum(lr.max)})<span class="log-badge log-badge-dead">DEATH</span>`
        );
        const winners = snapshot.players.filter((p) => p.id !== lr.playerId);
        if (winners.length === 1) {
          appendLog('system', `${styledName(lr)} pays ${formatGold(snapshot.wager)} to ${styledName(winners[0])}.`);
        } else if (winners.length > 1) {
          appendLog('system', `${styledName(lr)} pays ${formatGold(snapshot.wager)} to each survivor (${formatGold(snapshot.wager * winners.length)} total).`);
        }
        if (winners.some((w) => w.id === ui.myId) || ui.mode === 'local') {
          setTimeout(() => playCoins(), 240);
        }
      } else {
        playLock(isClutch);
        const badge = isClutch ? `<span class="log-badge log-badge-clutch">CLUTCH</span>` : '';
        appendLog('roll', `${styledName(lr)} rolls <strong>${formatNum(lr.value)}</strong> (1-${formatNum(lr.max)})${badge}`);
      }

      renderTable();
    }

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      if (now - lastTick >= 28 + t * t * 70) {
        lastTick = now;
        el.rollNumber.textContent = formatNum(secureRandomInt(lr.max));
        playTick(360 + (1 - t) * 250);
      }
      if (t < 1) rollFrame = requestAnimationFrame(step);
      else finish();
    }

    rollFrame = requestAnimationFrame(step);
  }

  // --- Rendering ---
  function renderHeader() {
    if (ui.mode === 'local') {
      el.roomCodeBadge.textContent = 'LOCAL';
      el.btnCopyLink.hidden = true;
      el.connDot.className = 'status-dot is-local';
      el.connLabel.textContent = 'Local · Same screen';
    } else {
      el.roomCodeBadge.textContent = ui.roomCode || '—';
      el.btnCopyLink.hidden = false;
      el.connDot.className = 'status-dot' + (ui.connState === 'live' ? ' is-live' : '');
      const count = room ? room.players.length : 1;
      if (ui.connState === 'live') el.connLabel.textContent = `Online · ${count}/${MAX_PLAYERS} seated`;
      else if (ui.connState === 'reconnecting') el.connLabel.textContent = 'Reconnecting…';
      else el.connLabel.textContent = 'Connecting…';
    }
    el.iconSoundOn.hidden = !ui.soundOn;
    el.iconSoundOff.hidden = ui.soundOn;
    el.btnSound.setAttribute('aria-pressed', String(ui.soundOn));
  }

  function renderSeats() {
    el.seatsRow.innerHTML = '';
    if (!room) return;

    const r = room.round;
    room.players.forEach((p, idx) => {
      const card = document.createElement('div');
      card.className = 'seat-card';
      const isTurn = !r.finished && room.players.length >= 2 && r.turnIndex === idx;
      const isDead = r.finished && r.loserId === p.id;
      const isWin = r.finished && r.winnerIds.includes(p.id);
      if (isTurn) card.classList.add('is-turn');
      if (isDead) card.classList.add('is-dead');
      if (isWin) card.classList.add('is-winner');

      const cls = WOW_CLASSES[p.cls] || WOW_CLASSES.warrior;
      const color = classColor(p.cls, false);
      const isMe = ui.mode === 'online' && p.id === ui.myId;
      const netStr = p.net === 0 ? cls.label : `${p.net > 0 ? '+' : ''}${formatGold(p.net)}`;

      let tag = '';
      if (isDead) tag = `<span class="seat-tag tag-dead">Dead</span>`;
      else if (isWin) tag = `<span class="seat-tag tag-win">Win</span>`;
      else if (isTurn) tag = `<span class="seat-tag tag-turn">Rolling</span>`;

      card.innerHTML = `
        <div class="seat-left">
          <span class="class-badge" style="color:${color}" aria-hidden="true">${cls.glyph}</span>
          <div class="seat-meta">
            <div class="seat-name" style="color:${color}">${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</div>
            <div class="seat-sub mono-num">${escapeHtml(netStr)}</div>
          </div>
        </div>
        ${tag}
      `;
      el.seatsRow.appendChild(card);
    });

    // Show clean invite slot when waiting for players in online mode
    if (ui.mode === 'online' && room.players.length < MAX_PLAYERS) {
      const empty = document.createElement('button');
      empty.type = 'button';
      empty.className = 'seat-card seat-empty';
      empty.textContent = room.players.length === 1
        ? '+ Share link to invite friend'
        : '+ Invite 3rd player';
      empty.addEventListener('click', copyInviteLink);
      el.seatsRow.appendChild(empty);
    }
  }

  function renderControlsOnly() {
    if (!room) return;
    const r = room.round;
    const canEditWager = (ui.mode === 'local' || ui.isHost) && (!r.active || r.finished);

    el.wagerBar.classList.toggle('is-locked', !canEditWager);
    el.inputWager.value = room.wager;
    el.inputWager.disabled = !canEditWager;
    el.btnMult.disabled = !canEditWager;
    el.btnMult.textContent = `Start: ${room.mult}×`;
    el.wagerChips.forEach((c) => {
      c.disabled = !canEditWager;
      c.classList.toggle('is-active', Number(c.dataset.wager) === room.wager);
    });

    el.btnLocalSeats.hidden = ui.mode !== 'local';
    if (ui.mode === 'local') {
      el.btnLocalSeats.disabled = r.active && !r.finished;
      el.btnLocalSeats.textContent = room.players.length === 2 ? '2P · + Add 3rd' : '3P · Drop to 2P';
    }

    const canControlNext = ui.mode === 'local' || ui.isHost;
    el.btnRoll.hidden = r.finished;
    el.postRoundActions.hidden = !r.finished;

    if (!r.finished) {
      if (room.players.length < 2) {
        el.btnRoll.disabled = true;
        el.btnRollLabel.textContent = 'Waiting for 2nd player…';
        el.btnRollHint.hidden = true;
      } else {
        const actor = room.players[r.turnIndex];
        const isMyTurn = ui.mode === 'local' || (actor && actor.id === ui.myId);
        el.btnRoll.disabled = ui.animating || !isMyTurn;
        el.btnRollLabel.textContent = isMyTurn
          ? `/roll ${r.currentMax}`
          : `Waiting for ${actor ? actor.name : 'player'}…`;
        el.btnRollHint.hidden = !isMyTurn;
      }
    } else {
      el.btnRematch.disabled = !canControlNext;
      el.btnDouble.disabled = !canControlNext;
      el.rematchWager.textContent = formatGold(room.wager);
      el.doubleWager.textContent = formatGold(room.wager * 2);
      if (!canControlNext) {
        el.btnRematch.title = 'Waiting for host to start rematch';
      }
    }
  }

  function renderTable() {
    renderHeader();
    if (!room) {
      el.turnBanner.textContent = `Connecting to table ${ui.roomCode}…`;
      el.rollNumber.textContent = '—';
      el.rollSubline.textContent = 'Waiting for host to sync table state';
      el.btnRoll.disabled = true;
      el.btnRollLabel.textContent = 'Joining…';
      el.btnRollHint.hidden = true;
      return;
    }

    renderSeats();
    const r = room.round;
    const pot = room.players.length >= 3 ? room.wager * (room.players.length - 1) : room.wager;

    el.rangeReadout.textContent = `1 – ${formatNum(r.currentMax)}`;
    const odds = (1 / Math.max(1, r.currentMax)) * 100;
    el.oddsReadout.textContent = odds >= 10 ? `${odds.toFixed(1)}%` : `${odds.toFixed(2)}%`;
    el.potReadout.textContent = formatGold(pot);

    const danger = r.finished ? 'dead' : r.currentMax <= 10 ? 'high' : 'low';
    el.stage.setAttribute('data-danger', danger);

    el.rollNumber.classList.remove('is-dead', 'is-clutch');
    if (r.finished) {
      el.rollNumber.textContent = '1';
      el.rollNumber.classList.add('is-dead');
      const loser = room.players.find((p) => p.id === r.loserId);
      const winners = room.players.filter((p) => r.winnerIds.includes(p.id));
      el.turnBanner.textContent = `${loser ? loser.name : 'Player'} rolled 1 — Death`;
      el.rollSubline.textContent = winners.length > 1
        ? `${loser ? loser.name : 'Loser'} pays ${formatGold(room.wager)} to each survivor (${formatGold(pot)} pot)`
        : `${winners[0] ? winners[0].name : 'Winner'} wins ${formatGold(pot)}`;
    } else if (room.players.length < 2) {
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = 'Waiting for 1–2 players';
      el.rollSubline.textContent = `Share code ${ui.roomCode} or copy the invite link above`;
    } else if (!r.lastRoll) {
      const actor = room.players[r.turnIndex];
      const isMe = ui.mode === 'online' && actor.id === ui.myId;
      el.rollNumber.textContent = formatNum(r.currentMax);
      el.turnBanner.textContent = isMe ? 'Your turn to open' : `${actor.name} opens the roll`;
      el.rollSubline.textContent = `Roll 1–${formatNum(r.currentMax)} · First to hit 1 pays ${formatGold(pot)}`;
    } else {
      const actor = room.players[r.turnIndex];
      const isMe = ui.mode === 'online' && actor.id === ui.myId;
      el.rollNumber.textContent = formatNum(r.lastRoll.value);
      if (r.lastRoll.value === 2) el.rollNumber.classList.add('is-clutch');
      el.turnBanner.textContent = isMe ? 'Your turn!' : `${actor.name}'s turn`;
      el.rollSubline.textContent = `${r.lastRoll.name} rolled ${formatNum(r.lastRoll.value)} (1–${formatNum(r.lastRoll.max)}) · Next ceiling ${formatNum(r.currentMax)}`;
    }

    const logPct = r.finished
      ? 0
      : r.startMax <= 2
        ? 100
        : Math.max(3, (Math.log(r.currentMax) / Math.log(r.startMax)) * 100);
    el.decayFill.style.width = `${logPct.toFixed(1)}%`;
    el.rollsCount.textContent = r.lastRoll ? `Ceiling ${formatNum(r.currentMax)}` : 'Ready';
    el.startMaxLabel.textContent = formatNum(r.startMax);

    renderControlsOnly();
  }

  // --- User Actions ---
  function readLobbyProfile() {
    profile.name = (el.lobbyName.value.trim() || 'Thrall').slice(0, 18);
    profile.cls = el.lobbyClass.value || 'shaman';
    saveProfile();
  }

  function showTableView() {
    el.viewLobby.hidden = true;
    el.viewTable.hidden = false;
    el.chatLog.innerHTML = '';
    ui.lastRollSeq = 0;
  }

  function showLobbyView(inviteCode = null) {
    closeTransport();
    cancelAnimationFrame(rollFrame);
    room = null;
    ui.roomCode = null;
    ui.isHost = false;
    ui.connState = 'idle';
    el.viewTable.hidden = true;
    el.viewLobby.hidden = false;

    if (inviteCode) {
      el.inviteBanner.hidden = false;
      el.inviteCodeDisplay.textContent = inviteCode;
      el.lobbyActionsDefault.hidden = true;
      el.lobbyActionsInvite.hidden = false;
      el.btnJoinInvite.textContent = `Join Table ${inviteCode}`;
      el.btnJoinInvite.dataset.code = inviteCode;
    } else {
      el.inviteBanner.hidden = true;
      el.lobbyActionsDefault.hidden = false;
      el.lobbyActionsInvite.hidden = true;
      syncBrowserUrl(null);
    }
  }

  function createOnlineRoom() {
    readLobbyProfile();
    const code = genCode();
    room = makeInitialRoom(code, { id: ui.myId, name: profile.name, cls: profile.cls });
    showTableView();
    appendLog('system', `Table ${code} created. Share the link to invite 1–2 friends.`);
    connectOnline(code, true, 0);
    renderTable();
  }

  function joinOnlineRoom(code, preferredBroker = 0) {
    const clean = sanitizeCode(code);
    if (clean.length < 3) {
      el.inputJoinCode.focus();
      return;
    }
    readLobbyProfile();
    room = null;
    showTableView();
    appendLog('system', `Joining table ${clean}…`);
    connectOnline(clean, false, preferredBroker);
    renderTable();
  }

  function startLocalTable() {
    readLobbyProfile();
    closeTransport();
    ui.mode = 'local';
    ui.isHost = true;
    ui.roomCode = null;
    ui.connState = 'local';
    syncBrowserUrl(null);

    room = makeInitialRoom('LOCAL', { id: 'local_1', name: profile.name, cls: profile.cls });
    room.players.push({ id: 'local_2', name: 'Jaina', cls: 'mage', net: 0 });
    showTableView();
    appendLog('system', 'Local 2-player table ready. Click /roll or press Space.');
    renderTable();
  }

  function triggerRoll() {
    if (!room || room.round.finished || ui.animating) return;
    if (room.players.length < 2) return;
    const actor = room.players[room.round.turnIndex];
    if (!actor) return;

    if (ui.mode === 'local') {
      hostProcessRoll(actor.id);
    } else if (actor.id === ui.myId) {
      if (ui.isHost) hostProcessRoll(ui.myId);
      else sendPacket('roll_req', { id: ui.myId });
    }
  }

  async function copyInviteLink() {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    el.btnCopyLink.textContent = 'Copied!';
    el.btnCopyLink.classList.add('is-copied');
    setTimeout(() => {
      el.btnCopyLink.textContent = 'Copy Link';
      el.btnCopyLink.classList.remove('is-copied');
    }, 1600);
  }

  function handleChatSubmit(raw) {
    const text = raw.trim();
    if (!text || !room) return;
    const cmd = text.split(/\s+/)[0].toLowerCase();
    const me = ui.mode === 'local'
      ? room.players[room.round.turnIndex] || room.players[0]
      : { name: profile.name, cls: profile.cls };

    if (cmd === '/roll' || cmd === '/random') {
      if (room.round.finished && (ui.mode === 'local' || ui.isHost)) {
        startNewRound(null, true);
      } else {
        triggerRoll();
      }
      return;
    }

    const emotes = {
      '/cry': 'cries on the tavern bar.',
      '/laugh': 'laughs maniacally.',
      '/lol': 'laughs maniacally.',
      '/cheer': 'raises a mug in triumph!',
      '/dance': 'bursts into dance.'
    };

    if (emotes[cmd]) {
      appendLog('emote', `${styledName(me)} ${emotes[cmd]}`);
      if (ui.mode === 'online') sendPacket('chat', { name: me.name, cls: me.cls, text: emotes[cmd], emote: true });
      return;
    }

    appendLog('say', `${styledName(me)}: ${escapeHtml(text)}`);
    if (ui.mode === 'online') sendPacket('chat', { name: me.name, cls: me.cls, text, emote: false });
  }

  // --- Wire Events ---
  Object.entries(WOW_CLASSES).forEach(([k, v]) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = `${v.glyph} ${v.label}`;
    el.lobbyClass.appendChild(opt);
  });
  el.lobbyName.value = profile.name;
  el.lobbyClass.value = WOW_CLASSES[profile.cls] ? profile.cls : 'shaman';

  el.btnCreateRoom.addEventListener('click', createOnlineRoom);
  el.joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    joinOnlineRoom(el.inputJoinCode.value, 0);
  });
  el.btnJoinInvite.addEventListener('click', () => {
    const params = new URLSearchParams(window.location.search);
    const bIdx = Number(params.get('b')) || 0;
    joinOnlineRoom(el.btnJoinInvite.dataset.code, bIdx);
  });
  el.btnCancelInvite.addEventListener('click', () => showLobbyView(null));
  el.btnPlayLocal.addEventListener('click', startLocalTable);

  el.btnCopyLink.addEventListener('click', copyInviteLink);

  el.btnLeave.addEventListener('click', () => {
    if (ui.mode === 'online') sendPacket('leave', { id: ui.myId });
    showLobbyView(null);
  });

  el.wagerChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      if (!room || (room.round.active && !room.round.finished)) return;
      if (ui.mode === 'online' && !ui.isHost) return;
      startNewRound(Number(chip.dataset.wager), false);
    });
  });

  el.inputWager.addEventListener('change', () => {
    if (!room || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    const val = Math.max(1, Math.min(1000000, Math.floor(Number(el.inputWager.value) || 100)));
    startNewRound(val, false);
  });

  el.btnMult.addEventListener('click', () => {
    if (!room || (room.round.active && !room.round.finished)) return;
    if (ui.mode === 'online' && !ui.isHost) return;
    room.mult = room.mult === 10 ? 1 : 10;
    startNewRound(null, false);
  });

  el.btnLocalSeats.addEventListener('click', () => {
    if (!room || ui.mode !== 'local' || (room.round.active && !room.round.finished)) return;
    if (room.players.length === 2) {
      room.players.push({ id: 'local_3', name: 'Valeera', cls: 'rogue', net: 0 });
      appendLog('system', 'Added 3rd seat (Valeera).');
    } else {
      room.players.pop();
      appendLog('system', 'Back to 2 players.');
    }
    startNewRound(null, false);
  });

  el.btnRoll.addEventListener('click', triggerRoll);
  el.btnRematch.addEventListener('click', () => {
    if (ui.mode === 'online' && !ui.isHost) return;
    startNewRound(null, true);
  });
  el.btnDouble.addEventListener('click', () => {
    if (!room || (ui.mode === 'online' && !ui.isHost)) return;
    startNewRound(room.wager * 2, true);
  });

  el.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleChatSubmit(el.chatInput.value);
    el.chatInput.value = '';
  });

  el.btnSound.addEventListener('click', () => {
    ui.soundOn = !ui.soundOn;
    saveProfile();
    renderHeader();
    if (ui.soundOn) playTick(520);
  });

  const toggleTheme = () => {
    ui.theme = isDarkTheme() ? 'light' : 'dark';
    applyTheme();
    saveProfile();
    if (room) renderSeats();
  };
  el.btnTheme.addEventListener('click', toggleTheme);
  el.btnThemeLobby.addEventListener('click', toggleTheme);

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || el.viewTable.hidden) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (room && room.round.finished && (ui.mode === 'local' || ui.isHost)) {
      startNewRound(null, true);
    } else if (!el.btnRoll.disabled) {
      triggerRoll();
    }
  });

  window.addEventListener('beforeunload', () => {
    if (ui.mode === 'online' && ui.roomCode) {
      sendPacket('leave', { id: ui.myId });
    }
  });

  // --- Boot ---
  applyTheme();
  const params = new URLSearchParams(window.location.search);
  const invitedCode = sanitizeCode(params.get('code'));
  showLobbyView(invitedCode.length >= 3 ? invitedCode : null);
})();
