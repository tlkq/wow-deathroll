// Azeroth Tavern Preview — Calling Cards, Emblems, Titles, Frames, Achievements & 16 Roguelike Perks
window.DR_CATALOG = (() => {
  'use strict';

  const WOW_CLASSES = {
    warrior:     { label: 'Warrior',      color: '#C79C6E', light: '#8B5A2B' },
    mage:        { label: 'Mage',         color: '#3FC7EB', light: '#0E7490' },
    rogue:       { label: 'Rogue',        color: '#FFF468', light: '#9A7B0A' },
    priest:      { label: 'Priest',       color: '#F2F2F2', light: '#57534E' },
    warlock:     { label: 'Warlock',      color: '#B39DF3', light: '#6D4EA3' },
    hunter:      { label: 'Hunter',       color: '#AAD372', light: '#3F7D20' },
    paladin:     { label: 'Paladin',      color: '#F48CBA', light: '#B53872' },
    shaman:      { label: 'Shaman',       color: '#4DA6FF', light: '#0056B3' },
    druid:       { label: 'Druid',        color: '#FF7C0A', light: '#C25900' },
    deathknight: { label: 'Death Knight', color: '#F04D66', light: '#A81730' }
  };

  // 12 CoD-style Horizontal Illustrated SVG Calling Cards
  const CALLING_CARDS = {
    goldshire: {
      id: 'goldshire', name: 'Goldshire Hearth', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2b1f14"/><stop offset="55%" stop-color="#47301b"/><stop offset="100%" stop-color="#21160d"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_gold)"/>
        <path d="M0 18H360M0 36H360M0 54H360" stroke="#181009" stroke-width="1.4" opacity="0.55"/>
        <circle cx="308" cy="36" r="44" fill="#d9942a" opacity="0.16"/>
        <circle cx="308" cy="36" r="22" fill="#f3b84c" opacity="0.24"/>
        <path d="M294 22h28v28h-28z" fill="none" stroke="#e4b158" stroke-width="1.5" opacity="0.5" transform="rotate(45 308 36)"/>
        <path d="M250 0L272 72" stroke="#d9942a" stroke-width="1" opacity="0.22"/>
      </svg>`
    },
    ironforge: {
      id: 'ironforge', name: 'Ironforge Anvil', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_iron" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1b1c1f"/><stop offset="65%" stop-color="#2d2926"/><stop offset="100%" stop-color="#452414"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_iron)"/>
        <path d="M210 72L242 0h16L226 72zM246 72L278 0h12L258 72z" fill="#e86a24" opacity="0.18"/>
        <path d="M286 48h46l6 10h-58zM295 34h28l4 14h-36z" fill="#141312" stroke="#d97b34" stroke-width="1.2" opacity="0.75"/>
        <circle cx="298" cy="20" r="2" fill="#ffae42"/><circle cx="322" cy="14" r="1.5" fill="#ffcf70"/><circle cx="278" cy="26" r="1.8" fill="#ff7f2a"/>
      </svg>`
    },
    elwynn: {
      id: 'elwynn', name: 'Elwynn Canopy', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_elw" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#142119"/><stop offset="60%" stop-color="#1e3526"/><stop offset="100%" stop-color="#2a3d24"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_elw)"/>
        <path d="M220 72l22-48 22 48zM254 72l26-56 26 56zM294 72l24-44 24 44z" fill="#0d1711" opacity="0.72"/>
        <path d="M260 0L220 72M296 0L256 72M332 0L292 72" stroke="#d8c373" stroke-width="8" opacity="0.09"/>
      </svg>`
    },
    crossroads: {
      id: 'crossroads', name: 'Barrens Dusk', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#291713"/><stop offset="55%" stop-color="#612c1c"/><stop offset="100%" stop-color="#9e4c21"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_bar)"/>
        <circle cx="305" cy="40" r="24" fill="#f5b349" opacity="0.45"/>
        <path d="M180 72L204 48h26l14 10h24l18-16h34l18 14h22v16z" fill="#1f110d" opacity="0.88"/>
      </svg>`
    },
    scarlet: {
      id: 'scarlet', name: 'Scarlet Crusade', rarity: 'uncommon', starter: false, hint: 'Unlock: First Blood',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_scr" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#2b0d10"/><stop offset="60%" stop-color="#6e161d"/><stop offset="100%" stop-color="#3c0c10"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_scr)"/>
        <path d="M235 0h18l-28 72h-18zM264 0h8l-28 72h-8z" fill="#f0d9b5" opacity="0.22"/>
        <path d="M308 14c8 10 10 18 0 26 10 2 14 10 4 18-10-4-14-12-12-20-8-6-8-14 8-24z" fill="#f3c158" opacity="0.52"/>
      </svg>`
    },
    dalaran: {
      id: 'dalaran', name: 'Arcane Dalaran', rarity: 'rare', starter: false, hint: 'Unlock: Spellweaver',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_dal" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#101b2e"/><stop offset="60%" stop-color="#183459"/><stop offset="100%" stop-color="#0e223d"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_dal)"/>
        <circle cx="304" cy="36" r="32" fill="none" stroke="#62c4f5" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.55"/>
        <circle cx="304" cy="36" r="20" fill="none" stroke="#a6e1ff" stroke-width="1.2" opacity="0.6"/>
        <path d="M304 10l5 21 21 5-21 5-5 21-5-21-21-5 21-5z" fill="#62c4f5" opacity="0.32"/>
        <circle cx="242" cy="18" r="2" fill="#9de0ff" opacity="0.7"/><circle cx="264" cy="52" r="1.5" fill="#9de0ff" opacity="0.6"/>
      </svg>`
    },
    shadowfang: {
      id: 'shadowfang', name: 'Shadowfang Moon', rarity: 'rare', starter: false, hint: 'Unlock: Dancing with Death',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_shf" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#12171e"/><stop offset="65%" stop-color="#202e3e"/><stop offset="100%" stop-color="#151f2b"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_shf)"/>
        <circle cx="302" cy="30" r="20" fill="#dbe8f5" opacity="0.45"/>
        <circle cx="310" cy="26" r="17" fill="#1d2a38"/>
        <path d="M210 72l18-26 14 14 20-32 20 26 24-22 26 40z" fill="#0d1218" opacity="0.88"/>
      </svg>`
    },
    molten: {
      id: 'molten', name: 'Molten Core', rarity: 'epic', starter: false, hint: 'Unlock: Collector',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_mc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1a110e"/><stop offset="55%" stop-color="#3b160d"/><stop offset="100%" stop-color="#1b0b08"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_mc)"/>
        <path d="M200 72l26-26 18 10 34-36 22 14 40-34" fill="none" stroke="#ff6b2b" stroke-width="2.4" opacity="0.72"/>
        <path d="M232 72l32-24 24 8 42-28" fill="none" stroke="#ffb347" stroke-width="1.4" opacity="0.65"/>
        <circle cx="312" cy="36" r="28" fill="#ff5514" opacity="0.16"/>
      </svg>`
    },
    blacktemple: {
      id: 'blacktemple', name: 'Black Temple', rarity: 'epic', starter: false, hint: 'Unlock: Curse of the 1',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_bt" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#111713"/><stop offset="60%" stop-color="#172c1e"/><stop offset="100%" stop-color="#0f1f15"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_bt)"/>
        <path d="M250 72V18l24-12 24 12v54M274 6v66" fill="none" stroke="#4ade80" stroke-width="1.3" opacity="0.35"/>
        <path d="M294 36c14-14 28-14 42 0-14 14-28 14-42 0z" fill="#4ade80" opacity="0.22" stroke="#6ee7b7" stroke-width="1.2"/>
        <circle cx="315" cy="36" r="5" fill="#86efac" opacity="0.72"/>
      </svg>`
    },
    icecrown: {
      id: 'icecrown', name: 'Icecrown Citadel', rarity: 'epic', starter: false, hint: 'Unlock: Gauntlet Conqueror',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_icc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0e1621"/><stop offset="60%" stop-color="#18324a"/><stop offset="100%" stop-color="#0c1b29"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_icc)"/>
        <path d="M244 72L258 14l14 58zM284 72L302 4l18 68zM320 72L334 22l14 50z" fill="#09111a" stroke="#67c7f5" stroke-width="1" opacity="0.82"/>
        <path d="M220 56L350 10" stroke="#a5e6ff" stroke-width="1.5" opacity="0.4"/>
      </svg>`
    },
    goblinvault: {
      id: 'goblinvault', name: 'Goblin Vault', rarity: 'legendary', starter: false, hint: 'Unlock: High Stakes (1,000g+)',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_gv" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#241b0c"/><stop offset="55%" stop-color="#5c4114"/><stop offset="100%" stop-color="#8a621c"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_gv)"/>
        <circle cx="308" cy="36" r="28" fill="none" stroke="#ffd873" stroke-width="2" stroke-dasharray="5 3" opacity="0.5"/>
        <circle cx="308" cy="36" r="16" fill="#f5b938" opacity="0.28" stroke="#ffe49c" stroke-width="1.4"/>
        <rect x="242" y="48" width="32" height="12" rx="2" fill="#f5b938" opacity="0.45"/>
        <rect x="252" y="34" width="32" height="12" rx="2" fill="#ffd873" opacity="0.4"/>
      </svg>`
    },
    sulfuras: {
      id: 'sulfuras', name: 'Sulfuras Forged', rarity: 'legendary', starter: false, hint: 'Unlock: Tavern Legend',
      svg: `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g_sul" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#291709"/><stop offset="50%" stop-color="#7c4711"/><stop offset="100%" stop-color="#b86b14"/></linearGradient></defs>
        <rect width="360" height="72" fill="url(#g_sul)"/>
        <path d="M225 0l30 36-30 36h22l30-36-30-36zM268 0l30 36-30 36h22l30-36-30-36z" fill="#ffd466" opacity="0.22"/>
        <path d="M312 12l16 24-16 24-16-24z" fill="#ffdf85" opacity="0.48"/>
      </svg>`
    }
  };

  // 14 Crisp Custom SVG Emblems (6 Starters + 8 Unlockables)
  const EMBLEMS = {
    die:     { name: 'Tavern Die',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.5L21 7.5V16.5L12 21.5L3 16.5V7.5L12 2.5Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>' },
    axe:     { name: 'Battleaxe',     starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L19 5M14 4c3 1 5 3 6 6l-5 1-2-2 1-5z"/></svg>' },
    star:    { name: 'Arcane Star',   starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></svg>' },
    shield:  { name: 'Iron Shield',   starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/></svg>' },
    bow:     { name: 'Ranger Bow',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19C5 10 10 5 19 5M5 19L19 5M15 5h4v4"/></svg>' },
    coin:    { name: 'Gold Sovereign',starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 2-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2 2.5-.8 2.5-2"/></svg>' },
    skull:   { name: 'Death Skull',   starter: false, hint: 'Unlock: Dancing with Death', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a7 7 0 0 0-7 7c0 2.7 1.5 4.8 3 5.8V19h8v-3.2c1.5-1 3-3.1 3-5.8a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.2" fill="currentColor"/></svg>' },
    crown:   { name: 'Trade Crown',   starter: false, hint: 'Unlock: High Roller', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z"/></svg>' },
    eye:     { name: 'Fel Eye',       starter: false, hint: 'Unlock: Curse of the 1', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/></svg>' },
    wing:    { name: 'Dragon Wing',   starter: false, hint: 'Unlock: Tavern Regular', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 19c2-6 7-12 16-14-1 5-4 8-8 9 2 1 4 1 6 0-3 4-8 6-14 5z"/></svg>' },
    phoenix: { name: 'Phoenix Crest', starter: false, hint: 'Unlock: Collector', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 20V8M12 8C9 5 5 5 3 8c3 1 5 3 5 6M12 8c3-3 7-3 9 0-3 1-5 3-5 6M12 4l2 3h-4l2-3z"/></svg>' },
    frost:   { name: 'Runeblade',     starter: false, hint: 'Unlock: Gauntlet Conqueror', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v15M8 14h8M10 19h4M12 2l2.5 4.5-2.5 2-2.5-2L12 2z"/></svg>' },
    bomb:    { name: 'Goblin Bomb',   starter: false, hint: 'Unlock: High Stakes', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="14" r="6.5"/><path d="M15 9l3-3M18 3v2M21 6h-2"/></svg>' },
    helm:    { name: 'Dominion Helm', starter: false, hint: 'Unlock: Hand of A\'dal', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 10l2-6 5 4 5-4 2 6v6l-7 5-7-5v-6zM9 12h6"/></svg>' }
  };

  // 16 WoW-Inspired Name Titles (Prefix & Suffix)
  const TITLES = [
    { id: 'none',      format: (n) => n,                           starter: true,  hint: 'Default' },
    { id: 'bold',      format: (n) => `${n} the Bold`,             starter: false, hint: 'Win your first deathroll' },
    { id: 'tactician', format: (n) => `${n} the Tactician`,        starter: false, hint: 'Win a Perks-mode deathroll' },
    { id: 'doors',     format: (n) => `${n}, Death's Door`,        starter: false, hint: 'Roll a 2 (from 5+) and survive' },
    { id: 'tycoon',    format: (n) => `${n}, Goblin Tycoon`,       starter: false, hint: 'Win a 500g+ wager' },
    { id: 'unbroken',  format: (n) => `${n} the Unbroken`,         starter: false, hint: 'Win 3 deathrolls in a row' },
    { id: 'cursed',    format: (n) => `${n} the Cursed`,           starter: false, hint: 'Roll a 1 from ceiling 20+' },
    { id: 'archmage',  format: (n) => `Archmage ${n}`,             starter: false, hint: 'Cast 3 active perks' },
    { id: 'gladiator', format: (n) => `Gladiator ${n}`,            starter: false, hint: 'Win 5 total deathrolls' },
    { id: 'bane',      format: (n) => `${n}, Bane of the 1`,       starter: false, hint: 'Survive a turn starting at ceiling ≤ 5 & win' },
    { id: 'highlord',  format: (n) => `Highlord ${n}`,             starter: false, hint: 'Reach Level 3' },
    { id: 'dreadlord', format: (n) => `Dreadlord ${n}`,            starter: false, hint: 'Survive via Divine Shield or Reincarnation & win' },
    { id: 'insane',    format: (n) => `${n} the Insane`,           starter: false, hint: 'Win a 1,000g+ wager' },
    { id: 'marshal',   format: (n) => `Grand Marshal ${n}`,        starter: false, hint: 'Defeat The Lich King (Gauntlet Stage 5)' },
    { id: 'adal',      format: (n) => `${n}, Hand of A'dal`,       starter: false, hint: 'Earn 200+ achievement points' },
    { id: 'legend',    format: (n) => `${n}, Tavern Legend`,       starter: false, hint: 'Win Double or Nothing or Stage 3+ Gauntlet' }
  ];

  // 5 Rarity Frames
  const FRAMES = [
    { id: 'common',    name: 'Iron Slate',     rarity: 'Common',    starter: true,  hint: 'Starter frame' },
    { id: 'uncommon',  name: 'Emerald Edge',   rarity: 'Uncommon',  starter: false, hint: 'Unlock: First Blood' },
    { id: 'rare',      name: 'Sapphire Crest', rarity: 'Rare',      starter: false, hint: 'Unlock: Against All Odds' },
    { id: 'epic',      name: 'Azeroth Epic',   rarity: 'Epic',      starter: false, hint: 'Unlock: Bubble Hearth' },
    { id: 'legendary', name: 'Sulfuras Gold',  rarity: 'Legendary', starter: false, hint: 'Unlock: Tavern Legend' }
  ];

  // 14 Unlockable Achievements
  const ACHIEVEMENTS = [
    { id: 'first_blood',      name: 'First Blood',        pts: 15, desc: 'Win your first deathroll.',                            reward: 'Title: the Bold · Scarlet Card · Emerald Frame', unlocks: { titles: ['bold'], cards: ['scarlet'], frames: ['uncommon'] } },
    { id: 'roguelike_victor', name: 'Roguelike Victor',   pts: 20, desc: 'Win a round with Roguelike Perks enabled.',            reward: 'Title: the Tactician',                           unlocks: { titles: ['tactician'] } },
    { id: 'spellweaver',      name: 'Spellweaver',        pts: 20, desc: 'Cast 3 active roguelike perks.',                       reward: 'Title: Archmage · Arcane Dalaran Card',          unlocks: { titles: ['archmage'], cards: ['dalaran'] } },
    { id: 'dancing_death',    name: 'Dancing with Death', pts: 25, desc: 'Roll a 2 (from ceiling 5+) and survive.',              reward: 'Title: Death\'s Door · Skull · Shadowfang Card', unlocks: { titles: ['doors'], emblems: ['skull'], cards: ['shadowfang'] } },
    { id: 'high_roller',      name: 'High Roller',        pts: 25, desc: 'Win a deathroll with a 500g+ wager.',                  reward: 'Title: Goblin Tycoon · Trade Crown Emblem',      unlocks: { titles: ['tycoon'], emblems: ['crown'] } },
    { id: 'high_stakes',      name: 'High Stakes',        pts: 35, desc: 'Win a deathroll with a 1,000g+ wager.',                reward: 'Title: the Insane · Goblin Bomb · Vault Card',   unlocks: { titles: ['insane'], emblems: ['bomb'], cards: ['goblinvault'] } },
    { id: 'against_odds',     name: 'Against All Odds',   pts: 30, desc: 'Survive a turn at ceiling ≤ 5 and win the round.',     reward: 'Title: Bane of the 1 · Sapphire Frame',          unlocks: { titles: ['bane'], frames: ['rare'] } },
    { id: 'hat_trick',        name: 'Hat Trick',          pts: 30, desc: 'Win 3 deathrolls in a row.',                           reward: 'Title: the Unbroken',                            unlocks: { titles: ['unbroken'] } },
    { id: 'gladiator_wins',   name: 'Arena Regular',      pts: 25, desc: 'Win 5 total deathrolls.',                              reward: 'Title: Gladiator',                               unlocks: { titles: ['gladiator'] } },
    { id: 'curse_of_1',       name: 'Curse of the 1',     pts: 15, desc: 'Roll a 1 from a ceiling of 20 or higher.',             reward: 'Title: the Cursed · Fel Eye · Black Temple Card',unlocks: { titles: ['cursed'], emblems: ['eye'], cards: ['blacktemple'] } },
    { id: 'bubble_hearth',    name: 'Bubble Hearth',      pts: 35, desc: 'Survive a 1 via Divine Shield or Reincarnation & win.',reward: 'Title: Dreadlord · Azeroth Epic Frame',          unlocks: { titles: ['dreadlord'], frames: ['epic'] } },
    { id: 'tavern_regular',   name: 'Tavern Regular',     pts: 20, desc: 'Finish 5 deathroll matches.',                          reward: 'Dragon Wing Emblem',                             unlocks: { emblems: ['wing'] } },
    { id: 'collector',        name: 'Tavern Collector',   pts: 30, desc: 'Unlock 5 other achievements.',                         reward: 'Phoenix Crest Emblem · Molten Core Card',        unlocks: { emblems: ['phoenix'], cards: ['molten'] } },
    { id: 'tavern_legend',    name: 'Tavern Legend',      pts: 50, desc: 'Win Double or Nothing, or clear Gauntlet Stage 3+.',   reward: 'Title: Tavern Legend · Sulfuras Card & Frame',   unlocks: { titles: ['legend'], cards: ['sulfuras'], frames: ['legendary'] } },
    { id: 'gauntlet_king',    name: 'Gauntlet Conqueror', pts: 60, desc: 'Defeat The Lich King (Solo Gauntlet Stage 5).',        reward: 'Title: Grand Marshal · Runeblade · Icecrown Card',unlocks: { titles: ['marshal'], emblems: ['frost'], cards: ['icecrown'] } }
  ];

  // 16 Tactical WoW Roguelike Perks
  const PERKS = {
    divine_shield: {
      id: 'divine_shield', name: 'Divine Shield', rarity: 'rare', kind: 'passive', icon: '🛡',
      desc: 'Once/round: if you roll 1, bubble survives at 2 and passes the 2.'
    },
    reincarnation: {
      id: 'reincarnation', name: 'Reincarnation', rarity: 'epic', kind: 'passive', icon: '⚡',
      desc: 'Once/round: if you roll 1, automatically Ankh-reroll once.'
    },
    vanish: {
      id: 'vanish', name: 'Vanish', rarity: 'rare', kind: 'active', icon: '💨',
      desc: 'Once/round on your turn: skip rolling and pass the current ceiling.'
    },
    loaded_bone: {
      id: 'loaded_bone', name: 'Loaded Bone Die', rarity: 'rare', kind: 'active', icon: '🎲',
      desc: 'Once/round on your turn: roll 2 dice and choose which to lock in.'
    },
    bloodlust: {
      id: 'bloodlust', name: 'Bloodlust', rarity: 'epic', kind: 'active', icon: '🔥',
      desc: 'Once/round on your turn: double the active gold pot mid-round.'
    },
    blink: {
      id: 'blink', name: 'Blink', rarity: 'uncommon', kind: 'active', icon: '✨',
      desc: 'Once/round on your turn: cut the current ceiling in half (min 2) before rolling.'
    },
    ice_block: {
      id: 'ice_block', name: 'Ice Block', rarity: 'epic', kind: 'active', icon: '❄️',
      desc: 'Once/round on your turn: roll safely — guaranteed not to hit 1 (rolls 2–max).'
    },
    counterspell: {
      id: 'counterspell', name: 'Counterspell', rarity: 'rare', kind: 'active', icon: '🔮',
      desc: 'Once/round on your turn: silence the next player\'s passive perks for their roll.'
    },
    innervate: {
      id: 'innervate', name: 'Innervate', rarity: 'rare', kind: 'active', icon: '🌿',
      desc: 'Once/round on your turn: refresh all your other spent perks this round.'
    },
    cursed_idol: {
      id: 'cursed_idol', name: 'Cursed Idol', rarity: 'legendary', kind: 'active', icon: '🗿',
      desc: 'Once/round on your turn: raise ceiling by +50% (up to start max) to buy breathing room.'
    },
    pick_pocket: {
      id: 'pick_pocket', name: 'Pick Pocket', rarity: 'uncommon', kind: 'active', icon: '🗡',
      desc: 'Once/round on your turn: immediately steal +20% of the wager into your purse.'
    },
    execute: {
      id: 'execute', name: 'Execute', rarity: 'uncommon', kind: 'passive', icon: '⚔',
      desc: 'At ceiling ≤ 15, your safe rolls shave -1 extra off the ceiling (min 2).'
    },
    goblin_tax: {
      id: 'goblin_tax', name: 'Goblin Tax', rarity: 'uncommon', kind: 'passive', icon: '💰',
      desc: 'Earn +25% bonus gold from the tavern chest whenever you win.'
    },
    soulstone: {
      id: 'soulstone', name: 'Soulstone', rarity: 'uncommon', kind: 'passive', icon: '💎',
      desc: 'Recover 40% of your wager from the Nether whenever you lose.'
    },
    shadowstep: {
      id: 'shadowstep', name: 'Shadowstep', rarity: 'rare', kind: 'passive', icon: '🌑',
      desc: 'Rolling an even number under 20 grants +50g tavern bounty immediately.'
    },
    heroism: {
      id: 'heroism', name: 'Heroism', rarity: 'legendary', kind: 'passive', icon: '📯',
      desc: 'Surviving a roll of 2 or 3 empowers you: +50% gold payout if you win this round.'
    }
  };

  const GAUNTLET_BOSSES = [
    { name: 'Goldshire Peon',    cls: 'warrior',     botTitle: 'the Sleepy',          emblem: 'axe',    card: 'goldshire',   frame: 'common',    wager: 100,  perks: [] },
    { name: 'Innkeeper Allison', cls: 'paladin',     botTitle: 'of Lion\'s Pride',    emblem: 'shield', card: 'scarlet',     frame: 'uncommon',  wager: 250,  perks: ['execute'] },
    { name: 'Millhouse',         cls: 'mage',        botTitle: 'Manastorm',           emblem: 'star',   card: 'dalaran',     frame: 'rare',      wager: 500,  perks: ['divine_shield'] },
    { name: 'Gallywix',          cls: 'rogue',       botTitle: 'Trade Prince',        emblem: 'crown',  card: 'goblinvault', frame: 'epic',      wager: 1000, perks: ['execute', 'reincarnation'] },
    { name: 'The Lich King',     cls: 'deathknight', botTitle: 'Lord of the Scourge', emblem: 'frost',  card: 'icecrown',    frame: 'legendary', wager: 2500, perks: ['divine_shield', 'execute', 'reincarnation'] }
  ];

  return { WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS, PERKS, GAUNTLET_BOSSES };
})();
