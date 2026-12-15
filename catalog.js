// Azeroth Tavern — 32 Calling Cards, 32 Emblems, 32 Titles, 32 Achievements & 32 Balanced Roguelike Perks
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

  // Compact SVG Calling Card generator keeping all 32 banners crisp, distinct, and lightweight
  function makeCardSvg(id, c1, c2, c3, art) {
    return `<svg viewBox="0 0 360 72" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cc_${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="56%" stop-color="${c2}"/><stop offset="100%" stop-color="${c3}"/></linearGradient></defs><rect width="360" height="72" fill="url(#cc_${id})"/>${art}</svg>`;
  }

  // 32 CoD-Style Horizontal Illustrated Calling Cards (6 Starters + 26 Unlockables)
  const CALLING_CARDS = {
    goldshire: {
      id: 'goldshire', name: 'Goldshire Hearth', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('gold', '#2b1f14', '#47301b', '#21160d', '<path d="M0 18H360M0 36H360M0 54H360" stroke="#181009" stroke-width="1.3" opacity="0.55"/><circle cx="308" cy="36" r="38" fill="#d9942a" opacity="0.16"/><path d="M294 22h28v28h-28z" fill="none" stroke="#e4b158" stroke-width="1.5" opacity="0.55" transform="rotate(45 308 36)"/>')
    },
    ironforge: {
      id: 'ironforge', name: 'Ironforge Anvil', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('iron', '#1b1c1f', '#2d2926', '#4a2514', '<path d="M214 72L246 0h15L229 72zM248 72L280 0h11L259 72z" fill="#e86a24" opacity="0.18"/><path d="M286 48h46l6 10h-58zM295 34h28l4 14h-36z" fill="#141312" stroke="#d97b34" stroke-width="1.2" opacity="0.8"/><circle cx="298" cy="20" r="2" fill="#ffae42"/><circle cx="322" cy="14" r="1.5" fill="#ffcf70"/>')
    },
    elwynn: {
      id: 'elwynn', name: 'Elwynn Canopy', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('elw', '#142119', '#1e3526', '#2a3d24', '<path d="M220 72l22-48 22 48zM254 72l26-56 26 56zM294 72l24-44 24 44z" fill="#0d1711" opacity="0.74"/><path d="M260 0L220 72M296 0L256 72M332 0L292 72" stroke="#d8c373" stroke-width="8" opacity="0.09"/>')
    },
    crossroads: {
      id: 'crossroads', name: 'Barrens Dusk', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('bar', '#291713', '#612c1c', '#9e4c21', '<circle cx="305" cy="40" r="24" fill="#f5b349" opacity="0.45"/><path d="M180 72L204 48h26l14 10h24l18-16h34l18 14h22v16z" fill="#1f110d" opacity="0.88"/>')
    },
    stormwind: {
      id: 'stormwind', name: 'Stormwind Keep', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('sw', '#132036', '#1d355e', '#263f66', '<path d="M244 72V28l14-14 14 14v44zM284 72V18l18-14 18 14v54zM324 72V30l12-10 12 10v42z" fill="#0d1729" stroke="#e5b94c" stroke-width="1" opacity="0.85"/><path d="M210 56h150" stroke="#e5b94c" stroke-width="1" opacity="0.3"/>')
    },
    orgrimmar: {
      id: 'orgrimmar', name: 'Orgrimmar Gates', rarity: 'common', starter: true, hint: 'Starter calling card',
      svg: makeCardSvg('org', '#261210', '#4f1b16', '#33120e', '<path d="M242 72L254 14l14 58zM272 72L284 26l14 46zM310 72L324 10l16 62z" fill="#140b09" stroke="#d45534" stroke-width="1.2" opacity="0.85"/><path d="M236 46h116" stroke="#c99224" stroke-width="2" opacity="0.4"/>')
    },
    scarlet: {
      id: 'scarlet', name: 'Scarlet Crusade', rarity: 'uncommon', starter: false, hint: 'Unlock: First Blood',
      svg: makeCardSvg('scr', '#2b0d10', '#6e161d', '#3c0c10', '<path d="M235 0h18l-28 72h-18zM264 0h8l-28 72h-8z" fill="#f0d9b5" opacity="0.22"/><path d="M308 14c8 10 10 18 0 26 10 2 14 10 4 18-10-4-14-12-12-20-8-6-8-14 8-24z" fill="#f3c158" opacity="0.52"/>')
    },
    duskwood: {
      id: 'duskwood', name: 'Duskwood Lantern', rarity: 'uncommon', starter: false, hint: 'Unlock: Tavern Regular',
      svg: makeCardSvg('dusk', '#111518', '#1f282d', '#141c21', '<circle cx="304" cy="34" r="26" fill="#eab308" opacity="0.16"/><rect x="297" y="24" width="14" height="20" rx="3" fill="#facc15" opacity="0.45" stroke="#fde047" stroke-width="1.2"/><path d="M220 72c18-24 26-44 20-72M336 72c-12-20-16-42-8-72" stroke="#090d0f" stroke-width="5" opacity="0.75"/>')
    },
    tanaris: {
      id: 'tanaris', name: 'Tanaris Dunes', rarity: 'uncommon', starter: false, hint: 'Unlock: Lucky Streak',
      svg: makeCardSvg('tan', '#2e2211', '#6b4c1e', '#946b29', '<circle cx="316" cy="22" r="14" fill="#ffe599" opacity="0.5"/><path d="M160 72Q230 34 300 54T360 44v28z" fill="#2b1d0c" opacity="0.72"/><path d="M220 72Q285 44 360 60v12z" fill="#1b1207" opacity="0.82"/>')
    },
    grizzly: {
      id: 'grizzly', name: 'Grizzly Timber', rarity: 'uncommon', starter: false, hint: 'Unlock: Opener\'s Edge',
      svg: makeCardSvg('griz', '#181f17', '#2f3d28', '#423522', '<path d="M212 72l26-50 26 50zM264 72l30-58 30 58zM310 72l24-44 24 44z" fill="#10160f" opacity="0.78"/><path d="M180 62h180" stroke="#c78b3a" stroke-width="1.5" opacity="0.3"/>')
    },
    bootybay: {
      id: 'bootybay', name: 'Booty Bay Harbor', rarity: 'uncommon', starter: false, hint: 'Unlock: Cutpurse',
      svg: makeCardSvg('bb', '#0e222b', '#174252', '#2b3b29', '<path d="M190 56q24-8 48 0t48 0t48 0t48 0v16H190z" fill="#0b1820" opacity="0.82"/><path d="M294 52V14l28 18-28 6z" fill="#e8c373" opacity="0.45"/><circle cx="326" cy="20" r="9" fill="#f59e0b" opacity="0.4"/>')
    },
    stranglethorn: {
      id: 'stranglethorn', name: 'Stranglethorn Mist', rarity: 'uncommon', starter: false, hint: 'Unlock: Jungle Survivor',
      svg: makeCardSvg('stv', '#0d211b', '#164234', '#264d2b', '<path d="M220 72c14-36 44-56 76-60-14 20-16 40-10 60z" fill="#091712" opacity="0.78"/><path d="M270 72c18-28 52-46 90-42-22 14-32 28-36 42z" fill="#34d399" opacity="0.22"/>')
    },
    dalaran: {
      id: 'dalaran', name: 'Arcane Dalaran', rarity: 'rare', starter: false, hint: 'Unlock: Spellweaver',
      svg: makeCardSvg('dal', '#101b2e', '#183459', '#0e223d', '<circle cx="304" cy="36" r="30" fill="none" stroke="#62c4f5" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.55"/><circle cx="304" cy="36" r="18" fill="none" stroke="#a6e1ff" stroke-width="1.2" opacity="0.6"/><path d="M304 10l5 21 21 5-21 5-5 21-5-21-21-5 21-5z" fill="#62c4f5" opacity="0.34"/>')
    },
    shadowfang: {
      id: 'shadowfang', name: 'Shadowfang Moon', rarity: 'rare', starter: false, hint: 'Unlock: Dancing with Death',
      svg: makeCardSvg('shf', '#12171e', '#202e3e', '#151f2b', '<circle cx="302" cy="30" r="20" fill="#dbe8f5" opacity="0.45"/><circle cx="310" cy="26" r="17" fill="#1d2a38"/><path d="M210 72l18-26 14 14 20-32 20 26 24-22 26 40z" fill="#0d1218" opacity="0.88"/>')
    },
    nagrand: {
      id: 'nagrand', name: 'Nagrand Skies', rarity: 'rare', starter: false, hint: 'Unlock: Against All Odds',
      svg: makeCardSvg('nag', '#132830', '#1e505e', '#275941', '<ellipse cx="296" cy="28" rx="32" ry="9" fill="#1f3d28" stroke="#6ee7b7" stroke-width="1" opacity="0.75"/><path d="M276 34l18 22 14-22z" fill="#122119" opacity="0.8"/><path d="M308 32v38" stroke="#7dd3fc" stroke-width="2" opacity="0.45"/>')
    },
    winterspring: {
      id: 'winterspring', name: 'Winterspring Aurora', rarity: 'rare', starter: false, hint: 'Unlock: Ice Cold',
      svg: makeCardSvg('win', '#0d1b26', '#163547', '#17424a', '<path d="M180 28q60-24 120 0t60-6" fill="none" stroke="#5eead4" stroke-width="6" opacity="0.24"/><path d="M200 40q55-20 110 4t50-8" fill="none" stroke="#7dd3fc" stroke-width="4" opacity="0.28"/><path d="M230 72l30-34 26 20 28-30 34 44z" fill="#0b151e" opacity="0.82"/>')
    },
    silvermoon: {
      id: 'silvermoon', name: 'Silvermoon Spire', rarity: 'rare', starter: false, hint: 'Unlock: High Roller',
      svg: makeCardSvg('sm', '#2b1014', '#5c1c20', '#7a4518', '<path d="M272 72l12-56 12 56zM302 72l16-66 16 66z" fill="#f5c85b" opacity="0.3"/><path d="M240 52h120" stroke="#fde08a" stroke-width="1.2" opacity="0.4"/>')
    },
    plaguelands: {
      id: 'plaguelands', name: 'Plaguelands Blight', rarity: 'rare', starter: false, hint: 'Unlock: Grim Reaping',
      svg: makeCardSvg('plg', '#181c14', '#2d381d', '#1e2615', '<circle cx="296" cy="40" r="24" fill="#a3e635" opacity="0.16"/><circle cx="322" cy="24" r="14" fill="#bef264" opacity="0.18"/><path d="M220 72l22-18 28 8 24-20 28 12 38-18v36z" fill="#10140d" opacity="0.82"/>')
    },
    zulgurub: {
      id: 'zulgurub', name: 'Zul\'Gurub Totem', rarity: 'rare', starter: false, hint: 'Unlock: Voodoo Hustle',
      svg: makeCardSvg('zg', '#142219', '#254a32', '#4a3d14', '<path d="M286 10h36l-6 52h-24z" fill="#101c14" stroke="#facc15" stroke-width="1.3" opacity="0.82"/><circle cx="298" cy="28" r="3" fill="#4ade80"/><circle cx="310" cy="28" r="3" fill="#4ade80"/><path d="M294 42h20" stroke="#facc15" stroke-width="1.5"/>')
    },
    shattrath: {
      id: 'shattrath', name: 'Shattrath Light', rarity: 'rare', starter: false, hint: 'Unlock: Blessed Roll',
      svg: makeCardSvg('sha', '#1c1824', '#332d42', '#52442c', '<path d="M306 6l8 30-8 30-8-30z" fill="#fef08a" opacity="0.48"/><path d="M276 36l30-8 30 8-30 8z" fill="#fde68a" opacity="0.34"/><circle cx="306" cy="36" r="24" fill="none" stroke="#fef08a" stroke-width="1" opacity="0.4"/>')
    },
    molten: {
      id: 'molten', name: 'Molten Core', rarity: 'epic', starter: false, hint: 'Unlock: Collector',
      svg: makeCardSvg('mc', '#1a110e', '#3b160d', '#1b0b08', '<path d="M200 72l26-26 18 10 34-36 22 14 40-34" fill="none" stroke="#ff6b2b" stroke-width="2.4" opacity="0.72"/><path d="M232 72l32-24 24 8 42-28" fill="none" stroke="#ffb347" stroke-width="1.4" opacity="0.65"/><circle cx="312" cy="36" r="26" fill="#ff5514" opacity="0.16"/>')
    },
    blacktemple: {
      id: 'blacktemple', name: 'Black Temple', rarity: 'epic', starter: false, hint: 'Unlock: Curse of the 1',
      svg: makeCardSvg('bt', '#111713', '#172c1e', '#0f1f15', '<path d="M250 72V18l24-12 24 12v54M274 6v66" fill="none" stroke="#4ade80" stroke-width="1.3" opacity="0.35"/><path d="M294 36c14-14 28-14 42 0-14 14-28 14-42 0z" fill="#4ade80" opacity="0.22" stroke="#6ee7b7" stroke-width="1.2"/><circle cx="315" cy="36" r="5" fill="#86efac" opacity="0.72"/>')
    },
    karazhan: {
      id: 'karazhan', name: 'Karazhan Spire', rarity: 'epic', starter: false, hint: 'Unlock: Master of Perks',
      svg: makeCardSvg('kz', '#151324', '#2a2247', '#1a152e', '<path d="M294 72V14l14-10 14 10v58z" fill="#0d0b17" stroke="#c4b5fd" stroke-width="1.1" opacity="0.85"/><circle cx="268" cy="24" r="14" fill="#ddd6fe" opacity="0.22"/><path d="M230 60h120" stroke="#a78bfa" stroke-width="1" opacity="0.35"/>')
    },
    ulduar: {
      id: 'ulduar', name: 'Ulduar Titan Forge', rarity: 'epic', starter: false, hint: 'Unlock: Titan\'s Patience',
      svg: makeCardSvg('uld', '#161b21', '#273540', '#4a3d22', '<circle cx="304" cy="36" r="28" fill="none" stroke="#e5ba5c" stroke-width="2" stroke-dasharray="8 4" opacity="0.55"/><circle cx="304" cy="36" r="14" fill="none" stroke="#7dd3fc" stroke-width="1.5" opacity="0.65"/><path d="M276 36h56M304 8v56" stroke="#e5ba5c" stroke-width="1" opacity="0.35"/>')
    },
    naxxramas: {
      id: 'naxxramas', name: 'Naxxramas Dread', rarity: 'epic', starter: false, hint: 'Unlock: Bubble Hearth',
      svg: makeCardSvg('nax', '#101917', '#1b332d', '#11211e', '<path d="M270 52L306 8l36 44-36 14z" fill="#09100f" stroke="#5eead4" stroke-width="1.2" opacity="0.86"/><path d="M286 36h40M306 16v42" stroke="#2dd4bf" stroke-width="1" opacity="0.4"/>')
    },
    emerald: {
      id: 'emerald', name: 'Emerald Dream', rarity: 'epic', starter: false, hint: 'Unlock: Nature\'s Refresh',
      svg: makeCardSvg('emd', '#0b2117', '#124a32', '#1b6142', '<circle cx="304" cy="36" r="30" fill="#34d399" opacity="0.16"/><path d="M260 64c24-44 64-48 88-16-24 8-54 14-88 16z" fill="#6ee7b7" opacity="0.26"/><circle cx="284" cy="24" r="2.2" fill="#a7f3d0"/><circle cx="326" cy="18" r="1.8" fill="#a7f3d0"/>')
    },
    ahnqiraj: {
      id: 'ahnqiraj', name: 'Ahn\'Qiraj Obelisk', rarity: 'epic', starter: false, hint: 'Unlock: Hat Trick',
      svg: makeCardSvg('aq', '#241b11', '#4d3719', '#2b1d0d', '<path d="M294 72l12-62 12 62z" fill="#171007" stroke="#eab308" stroke-width="1.3" opacity="0.85"/><path d="M262 72l10-38 10 38zM324 72l10-38 10 38z" fill="#171007" opacity="0.72"/>')
    },
    darkmoon: {
      id: 'darkmoon', name: 'Darkmoon Faire', rarity: 'epic', starter: false, hint: 'Unlock: Trickster',
      svg: makeCardSvg('dmf', '#1c1226', '#3d1c4a', '#261433', '<path d="M240 0l24 72h20L260 0zM290 0l24 72h20L310 0z" fill="#f59e0b" opacity="0.16"/><circle cx="308" cy="36" r="16" fill="none" stroke="#fbbf24" stroke-width="1.6" opacity="0.65"/><circle cx="308" cy="36" r="5" fill="#fde68a" opacity="0.7"/>')
    },
    icecrown: {
      id: 'icecrown', name: 'Icecrown Citadel', rarity: 'legendary', starter: false, hint: 'Unlock: Gauntlet Conqueror',
      svg: makeCardSvg('icc', '#0e1621', '#18324a', '#0c1b29', '<path d="M244 72L258 14l14 58zM284 72L302 4l18 68zM320 72L334 22l14 50z" fill="#09111a" stroke="#67c7f5" stroke-width="1.1" opacity="0.86"/><path d="M220 56L350 10" stroke="#a5e6ff" stroke-width="1.5" opacity="0.45"/>')
    },
    goblinvault: {
      id: 'goblinvault', name: 'Goblin Vault', rarity: 'legendary', starter: false, hint: 'Unlock: High Stakes (1,000g+)',
      svg: makeCardSvg('gv', '#241b0c', '#5c4114', '#8a621c', '<circle cx="308" cy="36" r="28" fill="none" stroke="#ffd873" stroke-width="2" stroke-dasharray="5 3" opacity="0.52"/><circle cx="308" cy="36" r="15" fill="#f5b938" opacity="0.28" stroke="#ffe49c" stroke-width="1.4"/><rect x="242" y="48" width="32" height="12" rx="2" fill="#f5b938" opacity="0.45"/>')
    },
    sulfuras: {
      id: 'sulfuras', name: 'Sulfuras Forged', rarity: 'legendary', starter: false, hint: 'Unlock: Tavern Legend',
      svg: makeCardSvg('sul', '#291709', '#7c4711', '#b86b14', '<path d="M225 0l30 36-30 36h22l30-36-30-36zM268 0l30 36-30 36h22l30-36-30-36z" fill="#ffd466" opacity="0.22"/><path d="M312 12l16 24-16 24-16-24z" fill="#ffdf85" opacity="0.5"/>')
    },
    eclipse: {
      id: 'eclipse', name: 'Azeroth Eclipse', rarity: 'legendary', starter: false, hint: 'Unlock: Grand Collector (15 Ach)',
      svg: makeCardSvg('ecl', '#121014', '#2e2214', '#16111c', '<circle cx="304" cy="36" r="24" fill="#f59e0b" opacity="0.45"/><circle cx="304" cy="36" r="19" fill="#0d0b0f"/><path d="M236 36h136" stroke="#fde68a" stroke-width="1.2" opacity="0.42"/>')
    }
  };

  // 32 Crisp Custom SVG Emblems (8 Starters + 24 Unlockables)
  const EMBLEMS = {
    die:       { name: 'Tavern Die',     starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.5L21 7.5V16.5L12 21.5L3 16.5V7.5L12 2.5Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>' },
    axe:       { name: 'Battleaxe',      starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L19 5M14 4c3 1 5 3 6 6l-5 1-2-2 1-5z"/></svg>' },
    star:      { name: 'Arcane Star',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></svg>' },
    shield:    { name: 'Iron Shield',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/></svg>' },
    bow:       { name: 'Ranger Bow',     starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19C5 10 10 5 19 5M5 19L19 5M15 5h4v4"/></svg>' },
    coin:      { name: 'Gold Sovereign', starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 2-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2 2.5-.8 2.5-2"/></svg>' },
    hearth:    { name: 'Hearthstone',    starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9z"/><path d="M12 8c2.2 0 3.5 1.5 3.5 3.5S14 15 12 15s-3-1.2-3-2.8c0-1.2 1-2.2 2.2-2.2"/></svg>' },
    mug:       { name: 'Tavern Mug',     starter: true,  svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 7h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7zM15 9h3a2 2 0 0 1 0 4h-3M6 7c0-2 2-3 4-3s4 1 4 3"/></svg>' },
    skull:     { name: 'Death Skull',    starter: false, hint: 'Dancing with Death', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a7 7 0 0 0-7 7c0 2.7 1.5 4.8 3 5.8V19h8v-3.2c1.5-1 3-3.1 3-5.8a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.2" fill="currentColor"/></svg>' },
    crown:     { name: 'Trade Crown',    starter: false, hint: 'High Roller', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z"/></svg>' },
    eye:       { name: 'Fel Eye',        starter: false, hint: 'Curse of the 1', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/></svg>' },
    wing:      { name: 'Dragon Wing',    starter: false, hint: 'Tavern Regular', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 19c2-6 7-12 16-14-1 5-4 8-8 9 2 1 4 1 6 0-3 4-8 6-14 5z"/></svg>' },
    phoenix:   { name: 'Phoenix Crest',  starter: false, hint: 'Collector', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 20V8M12 8C9 5 5 5 3 8c3 1 5 3 5 6M12 8c3-3 7-3 9 0-3 1-5 3-5 6M12 4l2 3h-4l2-3z"/></svg>' },
    frost:     { name: 'Runeblade',      starter: false, hint: 'Gauntlet Conqueror', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v15M8 14h8M10 19h4M12 2l2.5 4.5-2.5 2-2.5-2L12 2z"/></svg>' },
    bomb:      { name: 'Goblin Bomb',    starter: false, hint: 'High Stakes', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="14" r="6.5"/><path d="M15 9l3-3M18 3v2M21 6h-2"/></svg>' },
    helm:      { name: 'Dominion Helm',  starter: false, hint: 'Hand of A\'dal', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 10l2-6 5 4 5-4 2 6v6l-7 5-7-5v-6zM9 12h6"/></svg>' },
    lion:      { name: 'Lion Crest',     starter: false, hint: 'First Blood', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l3 2 3-1 1 3 2 3-2 3-1 4-6 3-6-3-1-4-2-3 2-3 1-3 3 1 3-2z"/><circle cx="9.5" cy="11" r="1" fill="currentColor"/><circle cx="14.5" cy="11" r="1" fill="currentColor"/></svg>' },
    wolf:      { name: 'Frostwolf Fang', starter: false, hint: 'Lucky Streak', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 4l3 7-2 4 6 5 6-5-2-4 3-7-5 4h-4L5 4z"/></svg>' },
    moon:      { name: 'Elune Crescent', starter: false, hint: 'Nature\'s Refresh', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 14.5A7.5 7.5 0 1 1 11.5 4a6 6 0 0 0 7.5 10.5z"/></svg>' },
    sun:       { name: 'Sunwell Sigil',  starter: false, hint: 'Blessed Roll', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>' },
    bolt:      { name: 'Storm Strike',   starter: false, hint: 'Opener\'s Edge', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>' },
    vial:      { name: 'Poison Vial',    starter: false, hint: 'Cutpurse', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 3h6M10 3v5l-5 8a3 3 0 0 0 2.6 4.5h8.8A3 3 0 0 0 19 16l-5-8V3"/></svg>' },
    hourglass: { name: 'Bronze Sands',   starter: false, hint: 'Titan\'s Patience', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12M6 21h12M7 3v3l5 6-5 6v3M17 3v3l-5 6 5 6v3"/></svg>' },
    anchor:    { name: 'Bloodsail Hook', starter: false, hint: 'Jungle Survivor', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="5" r="2"/><path d="M12 7v13M8 11h8M5 14a7 7 0 0 0 14 0"/></svg>' },
    anvil:     { name: 'Titan Anvil',    starter: false, hint: 'Arena Regular', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8h15l3 4-4 2H8l-5-6zM8 14l-2 6h12l-2-6"/></svg>' },
    thorn:     { name: 'Bramble Rose',   starter: false, hint: 'Grit & Thorns', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="9" r="4"/><path d="M12 13v8M9 17c-2 0-3-1-3-3M15 16c2 0 3-1 3-3"/></svg>' },
    daggers:   { name: 'Twin Daggers',   starter: false, hint: 'Silent Assassin', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20L18 6M20 20L6 6M15 5l4 4M9 5L5 9"/></svg>' },
    hammer:    { name: 'Light Hammer',   starter: false, hint: 'Emergency Save', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="4" width="12" height="6" rx="1"/><path d="M12 10v11"/></svg>' },
    owl:       { name: 'Arcane Owl',     starter: false, hint: 'Spellweaver', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 8l2-4 4 2 4-2 2 4v8a6 6 0 0 1-12 0V8z"/><circle cx="9.5" cy="11" r="1.2"/><circle cx="14.5" cy="11" r="1.2"/></svg>' },
    scarab:    { name: 'Qiraji Scarab',  starter: false, hint: 'Hat Trick', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="13" rx="5.5" ry="7"/><path d="M12 6v14M6.5 11H4M17.5 11H20M6.5 15H4M17.5 15H20"/></svg>' },
    idol:      { name: 'Cursed Idol',    starter: false, hint: 'Trickster', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 20l2-14 3-3 3 3 2 14H7zM10 10h4M10 14h4"/></svg>' },
    flame:     { name: 'Ragnaros Flame', starter: false, hint: 'Grand Collector', svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c3 4 6 6.5 6 10.5a6 6 0 1 1-12 0c0-2.5 1.5-4.5 3-6 0 2 1 3 2 3 0-3 0-5.5 1-7.5z"/></svg>' }
  };

  // 32 WoW-Inspired Name Titles (Prefix & Suffix)
  const TITLES = [
    { id: 'none',       format: (n) => n,                                     starter: true,  hint: 'Default' },
    { id: 'bold',       format: (n) => `${n} the Bold`,                       starter: false, hint: 'First Blood' },
    { id: 'tactician',  format: (n) => `${n} the Tactician`,                  starter: false, hint: 'Roguelike Victor' },
    { id: 'doors',      format: (n) => `${n}, Death's Door`,                  starter: false, hint: 'Dancing with Death' },
    { id: 'tycoon',     format: (n) => `${n}, Goblin Tycoon`,                 starter: false, hint: 'High Roller (500g+)' },
    { id: 'unbroken',   format: (n) => `${n} the Unbroken`,                   starter: false, hint: 'Hat Trick (3 streak)' },
    { id: 'cursed',     format: (n) => `${n} the Cursed`,                     starter: false, hint: 'Curse of the 1' },
    { id: 'archmage',   format: (n) => `Archmage ${n}`,                       starter: false, hint: 'Spellweaver' },
    { id: 'gladiator',  format: (n) => `Gladiator ${n}`,                      starter: false, hint: 'Arena Regular (5 wins)' },
    { id: 'bane',       format: (n) => `${n}, Bane of the 1`,                 starter: false, hint: 'Against All Odds' },
    { id: 'highlord',   format: (n) => `Highlord ${n}`,                       starter: false, hint: 'Reach Level 3' },
    { id: 'dreadlord',  format: (n) => `Dreadlord ${n}`,                      starter: false, hint: 'Bubble Hearth' },
    { id: 'insane',     format: (n) => `${n} the Insane`,                     starter: false, hint: 'High Stakes (1,000g+)' },
    { id: 'marshal',    format: (n) => `Grand Marshal ${n}`,                  starter: false, hint: 'Gauntlet Conqueror' },
    { id: 'adal',       format: (n) => `${n}, Hand of A'dal`,                 starter: false, hint: 'Earn 250+ achievement pts' },
    { id: 'legend',     format: (n) => `${n}, Tavern Legend`,                 starter: false, hint: 'Tavern Legend' },
    { id: 'patient',    format: (n) => `${n} the Patient`,                    starter: false, hint: 'Titan\'s Patience (8+ roll win)' },
    { id: 'brewmaster', format: (n) => `Brewmaster ${n}`,                     starter: false, hint: 'Tavern Regular (5 rounds)' },
    { id: 'crusader',   format: (n) => `Crusader ${n}`,                       starter: false, hint: 'Emergency Save' },
    { id: 'kingslayer', format: (n) => `${n} the Kingslayer`,                 starter: false, hint: 'Beat Gallywix or Lich King' },
    { id: 'undying',    format: (n) => `${n} the Undying`,                    starter: false, hint: 'Ice Cold (win with Ice Block)' },
    { id: 'starcaller', format: (n) => `Starcaller ${n}`,                     starter: false, hint: 'Master of Perks (10 casts)' },
    { id: 'astral',     format: (n) => `${n} the Astral Walker`,              starter: false, hint: 'Trickster (Polymorph / Cursed Idol)' },
    { id: 'warlord',    format: (n) => `Warlord ${n}`,                        starter: false, hint: '10 total deathroll wins' },
    { id: 'admiral',    format: (n) => `Bloodsail Admiral ${n}`,              starter: false, hint: 'Cutpurse (use Pick Pocket)' },
    { id: 'loremaster', format: (n) => `Loremaster ${n}`,                     starter: false, hint: 'Collector (5 achievements)' },
    { id: 'seeker',     format: (n) => `${n} the Seeker`,                     starter: false, hint: 'Far Sight peek win' },
    { id: 'flameward',  format: (n) => `Flame Warden ${n}`,                   starter: false, hint: 'Win a Bloodlust pot' },
    { id: 'twilight',   format: (n) => `Twilight Vanquisher ${n}`,            starter: false, hint: 'Silent Assassin (Counterspell win)' },
    { id: 'herald',     format: (n) => `${n}, Herald of the Titans`,          starter: false, hint: 'Reach Level 5' },
    { id: 'scarablord', format: (n) => `Scarab Lord ${n}`,                    starter: false, hint: '5-win streak' },
    { id: 'immortal',   format: (n) => `${n} the Immortal`,                   starter: false, hint: 'Grand Collector (15 achievements)' }
  ];

  // 5 Rarity Frames
  const FRAMES = [
    { id: 'common',    name: 'Iron Slate',     rarity: 'Common',    starter: true,  hint: 'Starter frame' },
    { id: 'uncommon',  name: 'Emerald Edge',   rarity: 'Uncommon',  starter: false, hint: 'First Blood' },
    { id: 'rare',      name: 'Sapphire Crest', rarity: 'Rare',      starter: false, hint: 'Against All Odds' },
    { id: 'epic',      name: 'Azeroth Epic',   rarity: 'Epic',      starter: false, hint: 'Bubble Hearth' },
    { id: 'legendary', name: 'Sulfuras Gold',  rarity: 'Legendary', starter: false, hint: 'Tavern Legend' }
  ];

  // 32 Balanced Roguelike Perks (16 Active · 16 Passive)
  const PERKS = {
    // --- 16 ACTIVE PERKS (1 use per round on your turn) ---
    vanish: {
      id: 'vanish', name: 'Vanish', rarity: 'rare', kind: 'active', icon: '💨',
      desc: 'Skip your turn and pass the ceiling (+1 cushion if ceiling ≤ 5).'
    },
    loaded_bone: {
      id: 'loaded_bone', name: 'Loaded Bone Die', rarity: 'rare', kind: 'active', icon: '🎲',
      desc: 'Roll 2 dice and pick which number to lock in.'
    },
    bloodlust: {
      id: 'bloodlust', name: 'Bloodlust', rarity: 'epic', kind: 'active', icon: '🔥',
      desc: 'Boost the active gold pot by +50% (max 2× total pot).'
    },
    blink: {
      id: 'blink', name: 'Blink', rarity: 'uncommon', kind: 'active', icon: '✨',
      desc: 'Cut the current ceiling in half (min 3) before you roll.'
    },
    ice_block: {
      id: 'ice_block', name: 'Ice Block', rarity: 'epic', kind: 'active', icon: '❄️',
      desc: 'Roll safely without hitting 1 (usable only at ceiling 4+).'
    },
    counterspell: {
      id: 'counterspell', name: 'Counterspell', rarity: 'rare', kind: 'active', icon: '🔮',
      desc: 'Silence the next player\'s passive perks for their upcoming roll.'
    },
    innervate: {
      id: 'innervate', name: 'Innervate', rarity: 'rare', kind: 'active', icon: '🌿',
      desc: 'Refresh 1 other spent perk for this round.'
    },
    cursed_idol: {
      id: 'cursed_idol', name: 'Cursed Idol', rarity: 'legendary', kind: 'active', icon: '🗿',
      desc: 'Raise ceiling by +50% (min +2, up to start max) before rolling.'
    },
    pick_pocket: {
      id: 'pick_pocket', name: 'Pick Pocket', rarity: 'uncommon', kind: 'active', icon: '🗡',
      desc: 'Siphon +15% of the wager (max 150g) straight into your purse.'
    },
    death_grip: {
      id: 'death_grip', name: 'Death Grip', rarity: 'uncommon', kind: 'active', icon: '⛓',
      desc: 'Yank the ceiling down by -20% (min 4) before you roll.'
    },
    pw_shield: {
      id: 'pw_shield', name: 'Power Word: Shield', rarity: 'common', kind: 'active', icon: '🔆',
      desc: 'Add +3 to the current ceiling (up to start max) before rolling.'
    },
    sap: {
      id: 'sap', name: 'Sap', rarity: 'rare', kind: 'active', icon: '💫',
      desc: 'Reverse turn order in 3P (or add +1 ceiling cushion in 2P).'
    },
    mortal_strike: {
      id: 'mortal_strike', name: 'Mortal Strike', rarity: 'rare', kind: 'active', icon: '🩸',
      desc: 'Empower your next roll: if you survive, shave -2 extra off ceiling (min 2).'
    },
    far_sight: {
      id: 'far_sight', name: 'Far Sight', rarity: 'uncommon', kind: 'active', icon: '👁',
      desc: 'Peek at 1 roll: lock it in, or pay 10% wager to roll fresh instead.'
    },
    polymorph: {
      id: 'polymorph', name: 'Polymorph', rarity: 'epic', kind: 'active', icon: '🐑',
      desc: 'Scramble the ceiling randomly to 50%–125% of current (min 3).'
    },
    lay_on_hands: {
      id: 'lay_on_hands', name: 'Lay on Hands', rarity: 'legendary', kind: 'active', icon: '🙏',
      desc: 'At ceiling ≤ 20, heal ceiling halfway back to starting max for everyone.'
    },

    // --- 16 PASSIVE PERKS (auto-trigger) ---
    divine_shield: {
      id: 'divine_shield', name: 'Divine Shield', rarity: 'rare', kind: 'passive', icon: '🛡',
      desc: 'Once/round: absorb a rolled 1 and survive at 3 (or 2 if ceiling was 2).'
    },
    reincarnation: {
      id: 'reincarnation', name: 'Reincarnation', rarity: 'epic', kind: 'passive', icon: '⚡',
      desc: 'Once/round: if you roll 1, automatically Ankh-reroll once.'
    },
    execute: {
      id: 'execute', name: 'Execute', rarity: 'uncommon', kind: 'passive', icon: '⚔',
      desc: 'At ceiling ≤ 15, your safe rolls shave -1 extra off ceiling (min 2).'
    },
    goblin_tax: {
      id: 'goblin_tax', name: 'Goblin Tax', rarity: 'uncommon', kind: 'passive', icon: '💰',
      desc: 'Earn +20% bonus gold from the tavern chest on victories.'
    },
    soulstone: {
      id: 'soulstone', name: 'Soulstone', rarity: 'uncommon', kind: 'passive', icon: '💎',
      desc: 'Recover 35% of your wager from the Nether whenever you lose.'
    },
    shadowstep: {
      id: 'shadowstep', name: 'Shadowstep', rarity: 'rare', kind: 'passive', icon: '🌑',
      desc: 'Rolling an even number under 20 grants +35g tavern bounty.'
    },
    heroism: {
      id: 'heroism', name: 'Heroism', rarity: 'legendary', kind: 'passive', icon: '📯',
      desc: 'Surviving a 2 or 3 empowers you: +40% bonus gold if you win.'
    },
    thorns: {
      id: 'thorns', name: 'Thorns', rarity: 'uncommon', kind: 'passive', icon: '🌹',
      desc: 'Surviving a turn that started at ceiling ≤ 5 awards +40g grit bonus.'
    },
    windfury: {
      id: 'windfury', name: 'Windfury', rarity: 'rare', kind: 'passive', icon: '🌪',
      desc: 'Once/round above ceiling 50: roll twice and keep the lower number.'
    },
    mark_wild: {
      id: 'mark_wild', name: 'Mark of the Wild', rarity: 'common', kind: 'passive', icon: '🐾',
      desc: 'Gain +15 bonus XP at the end of every finished round, win or lose.'
    },
    vampiric: {
      id: 'vampiric', name: 'Vampiric Embrace', rarity: 'rare', kind: 'passive', icon: '🦇',
      desc: 'Rolling an odd number under 15 (and surviving) grants +25g.'
    },
    cheat_death: {
      id: 'cheat_death', name: 'Cheat Death', rarity: 'epic', kind: 'passive', icon: '💀',
      desc: 'Once/round: if sniped by a 1 from ceiling 10+, survive at 4 instead.'
    },
    battle_shout: {
      id: 'battle_shout', name: 'Battle Shout', rarity: 'common', kind: 'passive', icon: '📣',
      desc: 'Opening roll of a round earns +20g tavern tip immediately.'
    },
    frost_armor: {
      id: 'frost_armor', name: 'Frost Armor', rarity: 'rare', kind: 'passive', icon: '🧊',
      desc: 'Once/round: if opponent used an aggressive perk, gain +2 ceiling cushion.'
    },
    arcane_bril: {
      id: 'arcane_bril', name: 'Arcane Brilliance', rarity: 'uncommon', kind: 'passive', icon: '📘',
      desc: 'Winning a round lasting 8+ rolls grants +30% bonus gold.'
    },
    last_stand: {
      id: 'last_stand', name: 'Last Stand', rarity: 'legendary', kind: 'passive', icon: '🦁',
      desc: 'Once/round: if your turn starts at ceiling 2, raise it to 3 (33% vs 50%).'
    }
  };

  // 32 Achievements covering every Calling Card, Emblem, Title & Frame
  const ACHIEVEMENTS = [
    { id: 'first_blood',      name: 'First Blood',        pts: 15, desc: 'Win your first deathroll.',                            reward: 'Title: the Bold · Scarlet Card · Lion · Emerald Frame', unlocks: { titles: ['bold'], cards: ['scarlet'], emblems: ['lion'], frames: ['uncommon'] } },
    { id: 'roguelike_victor', name: 'Roguelike Victor',   pts: 15, desc: 'Win a round with Roguelike Perks enabled.',            reward: 'Title: the Tactician',                                  unlocks: { titles: ['tactician'] } },
    { id: 'spellweaver',      name: 'Spellweaver',        pts: 20, desc: 'Cast 3 active roguelike perks.',                       reward: 'Title: Archmage · Dalaran Card · Arcane Owl',           unlocks: { titles: ['archmage'], cards: ['dalaran'], emblems: ['owl'] } },
    { id: 'master_perks',     name: 'Master of Perks',    pts: 30, desc: 'Cast 10 active roguelike perks total.',                reward: 'Title: Starcaller · Karazhan Card',                     unlocks: { titles: ['starcaller'], cards: ['karazhan'] } },
    { id: 'dancing_death',    name: 'Dancing with Death', pts: 25, desc: 'Roll a 2 (from ceiling 5+) and survive.',              reward: 'Title: Death\'s Door · Skull · Shadowfang Card',        unlocks: { titles: ['doors'], emblems: ['skull'], cards: ['shadowfang'] } },
    { id: 'high_roller',      name: 'High Roller',        pts: 25, desc: 'Win a deathroll with a 500g+ wager.',                  reward: 'Title: Goblin Tycoon · Trade Crown · Silvermoon Card',  unlocks: { titles: ['tycoon'], emblems: ['crown'], cards: ['silvermoon'] } },
    { id: 'high_stakes',      name: 'High Stakes',        pts: 35, desc: 'Win a deathroll with a 1,000g+ wager.',                reward: 'Title: the Insane · Goblin Bomb · Goblin Vault Card',   unlocks: { titles: ['insane'], emblems: ['bomb'], cards: ['goblinvault'] } },
    { id: 'against_odds',     name: 'Against All Odds',   pts: 30, desc: 'Survive a turn at ceiling ≤ 5 and win the round.',     reward: 'Title: Bane of the 1 · Nagrand Card · Sapphire Frame',  unlocks: { titles: ['bane'], cards: ['nagrand'], frames: ['rare'] } },
    { id: 'lucky_streak',     name: 'Lucky Streak',       pts: 15, desc: 'Win 2 deathrolls in a row.',                           reward: 'Tanaris Card · Frostwolf Fang',                         unlocks: { cards: ['tanaris'], emblems: ['wolf'] } },
    { id: 'hat_trick',        name: 'Hat Trick',          pts: 30, desc: 'Win 3 deathrolls in a row.',                           reward: 'Title: the Unbroken · Ahn\'Qiraj Card · Scarab',        unlocks: { titles: ['unbroken'], cards: ['ahnqiraj'], emblems: ['scarab'] } },
    { id: 'scarab_streak',    name: 'Unstoppable Five',   pts: 45, desc: 'Win 5 deathrolls in a row.',                           reward: 'Title: Scarab Lord',                                    unlocks: { titles: ['scarablord'] } },
    { id: 'gladiator_wins',   name: 'Arena Regular',      pts: 25, desc: 'Win 5 total deathrolls.',                              reward: 'Title: Gladiator · Titan Anvil',                        unlocks: { titles: ['gladiator'], emblems: ['anvil'] } },
    { id: 'warlord_wins',     name: 'Seasoned Warlord',   pts: 40, desc: 'Win 10 total deathrolls.',                             reward: 'Title: Warlord',                                        unlocks: { titles: ['warlord'] } },
    { id: 'curse_of_1',       name: 'Curse of the 1',     pts: 15, desc: 'Roll a 1 from a ceiling of 20 or higher.',             reward: 'Title: the Cursed · Fel Eye · Black Temple Card',       unlocks: { titles: ['cursed'], emblems: ['eye'], cards: ['blacktemple'] } },
    { id: 'bubble_hearth',    name: 'Bubble Hearth',      pts: 35, desc: 'Survive a 1 via Divine Shield, Reincarnation, or Cheat Death & win.', reward: 'Title: Dreadlord · Naxxramas Card · Epic Frame', unlocks: { titles: ['dreadlord'], cards: ['naxxramas'], frames: ['epic'] } },
    { id: 'tavern_regular',   name: 'Tavern Regular',     pts: 20, desc: 'Complete 5 deathroll matches.',                        reward: 'Title: Brewmaster · Duskwood Card · Dragon Wing',       unlocks: { titles: ['brewmaster'], cards: ['duskwood'], emblems: ['wing'] } },
    { id: 'titan_patience',   name: 'Titan\'s Patience',  pts: 25, desc: 'Win a deathroll that lasted 8 or more rolls.',         reward: 'Title: the Patient · Ulduar Card · Bronze Sands',       unlocks: { titles: ['patient'], cards: ['ulduar'], emblems: ['hourglass'] } },
    { id: 'ice_cold',         name: 'Ice Cold',           pts: 25, desc: 'Cast Ice Block and win that round.',                   reward: 'Title: the Undying · Winterspring Card',                unlocks: { titles: ['undying'], cards: ['winterspring'] } },
    { id: 'cutpurse',         name: 'Cutpurse',           pts: 15, desc: 'Cast Pick Pocket during a match.',                     reward: 'Title: Bloodsail Admiral · Booty Bay Card · Vial',      unlocks: { titles: ['admiral'], cards: ['bootybay'], emblems: ['vial'] } },
    { id: 'silent_assassin',  name: 'Silent Assassin',    pts: 25, desc: 'Cast Counterspell and win that round.',                reward: 'Title: Twilight Vanquisher · Twin Daggers',             unlocks: { titles: ['twilight'], emblems: ['daggers'] } },
    { id: 'trickster',        name: 'Trickster',          pts: 20, desc: 'Cast Polymorph or Cursed Idol in a match.',            reward: 'Title: the Astral Walker · Darkmoon Card · Idol',       unlocks: { titles: ['astral'], cards: ['darkmoon'], emblems: ['idol'] } },
    { id: 'natures_refresh',  name: 'Nature\'s Refresh',  pts: 20, desc: 'Cast Innervate to refresh a spent perk.',              reward: 'Emerald Dream Card · Elune Crescent',                   unlocks: { cards: ['emerald'], emblems: ['moon'] } },
    { id: 'emergency_save',   name: 'Emergency Save',     pts: 25, desc: 'Cast Lay on Hands or Power Word: Shield and win.',     reward: 'Title: Crusader · Light Hammer',                        unlocks: { titles: ['crusader'], emblems: ['hammer'] } },
    { id: 'blood_win',        name: 'Fury of the Horde',  pts: 25, desc: 'Cast Bloodlust and win the boosted pot.',              reward: 'Title: Flame Warden',                                   unlocks: { titles: ['flameward'] } },
    { id: 'far_seeker',       name: 'All-Seeing Eye',     pts: 20, desc: 'Use Far Sight and win the round.',                     reward: 'Title: the Seeker',                                     unlocks: { titles: ['seeker'] } },
    { id: 'openers_edge',     name: 'Opener\'s Edge',     pts: 15, desc: 'Open a round and win with Windfury, Blink, or Battle Shout.', reward: 'Grizzly Timber Card · Storm Strike',              unlocks: { cards: ['grizzly'], emblems: ['bolt'] } },
    { id: 'grit_thorns',      name: 'Grit & Thorns',      pts: 20, desc: 'Survive a ceiling ≤ 5 roll with Thorns or Last Stand.',reward: 'Plaguelands Card · Bramble Rose',                       unlocks: { cards: ['plaguelands'], emblems: ['thorn'] } },
    { id: 'jungle_survivor',  name: 'Jungle Survivor',    pts: 20, desc: 'Win a 3-player deathroll (Online or Local).',          reward: 'Stranglethorn Card · Bloodsail Hook',                   unlocks: { cards: ['stranglethorn'], emblems: ['anchor'] } },
    { id: 'blessed_roll',     name: 'Blessed Roll',       pts: 20, desc: 'Trigger Shadowstep, Vampiric Embrace, or Zul\'Gurub hustle.', reward: 'Shattrath & Zul\'Gurub Cards · Sunwell Sigil',   unlocks: { cards: ['shattrath', 'zulgurub'], emblems: ['sun'] } },
    { id: 'collector',        name: 'Tavern Collector',   pts: 30, desc: 'Unlock 5 other achievements.',                         reward: 'Title: Loremaster · Molten Core Card · Phoenix',        unlocks: { titles: ['loremaster'], cards: ['molten'], emblems: ['phoenix'] } },
    { id: 'tavern_legend',    name: 'Tavern Legend',      pts: 50, desc: 'Win Double or Nothing, or clear Gauntlet Stage 3+.',   reward: 'Title: Tavern Legend · Sulfuras Card & Gold Frame',     unlocks: { titles: ['legend'], cards: ['sulfuras'], frames: ['legendary'] } },
    { id: 'gauntlet_king',    name: 'Gauntlet Conqueror', pts: 60, desc: 'Defeat The Lich King (Solo Gauntlet Stage 5).',        reward: 'Title: Grand Marshal · Icecrown Card · Runeblade',      unlocks: { titles: ['marshal'], cards: ['icecrown'], emblems: ['frost'] } }
  ];

  const GAUNTLET_BOSSES = [
    { name: 'Goldshire Peon',    cls: 'warrior',     botTitle: 'the Sleepy',          emblem: 'axe',    card: 'goldshire',   frame: 'common',    wager: 100,  perks: [] },
    { name: 'Innkeeper Allison', cls: 'paladin',     botTitle: 'of Lion\'s Pride',    emblem: 'shield', card: 'scarlet',     frame: 'uncommon',  wager: 250,  perks: ['execute'] },
    { name: 'Millhouse',         cls: 'mage',        botTitle: 'Manastorm',           emblem: 'star',   card: 'dalaran',     frame: 'rare',      wager: 500,  perks: ['divine_shield'] },
    { name: 'Gallywix',          cls: 'rogue',       botTitle: 'Trade Prince',        emblem: 'crown',  card: 'goblinvault', frame: 'epic',      wager: 1000, perks: ['execute', 'cheat_death'] },
    { name: 'The Lich King',     cls: 'deathknight', botTitle: 'Lord of the Scourge', emblem: 'frost',  card: 'icecrown',    frame: 'legendary', wager: 2500, perks: ['divine_shield', 'execute', 'reincarnation'] }
  ];

  return { WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS, PERKS, GAUNTLET_BOSSES };
})();
