// Deathroll rules engine: perks, schools, combos, and round resolution.
// Pure logic with no DOM access, so the balance simulator runs exactly the rules the game plays.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DR_ENGINE = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  // --- Tuning ---
  const T = {
    clutch: 10,      // Blessed, Cursed and Burn wait for a ceiling this low
    guardAt: 5,      // Guard waits for a ceiling this low
    stackCap: 6,     // most Guard or Burn one player can hold
    fateCap: 2       // most Blessed or Cursed rolls one player can hold
  };

  const KEYWORDS = {
    guard: { name: 'Guard', icon: '🛡️', desc: `Raises your ceiling by 1 per point when your turn comes at ${T.guardAt} or lower, then it's spent.` },
    burn: { name: 'Burn', icon: '🔥', desc: `Lowers your ceiling by 1 per point when your turn comes at ${T.clutch} or lower, then it's spent. Cancels Guard.` },
    bless: { name: 'Blessed', icon: '✨', desc: `Your next roll at ${T.clutch} or lower rolls twice and keeps the higher. Cancels Cursed.` },
    curse: { name: 'Cursed', icon: '💀', desc: `Your next roll at ${T.clutch} or lower rolls twice and keeps the lower. Cancels Blessed.` }
  };

  // Two or three perks of one school switch on its bonuses.
  const SCHOOLS = {
    holy:   { name: 'Holy',     icon: '☀️', color: '#f3cf6b', two: 'The first time you spend Guard each round, that roll is also Blessed.', three: 'Start each round with 2 Guard.' },
    shadow: { name: 'Shadow',   icon: '🌑', color: '#b08cf0', two: 'Once a round, surviving at ceiling 5 or lower Curses the next player.', three: 'It can happen up to 3 times a round, starting at ceiling 10.' },
    frost:  { name: 'Frost',    icon: '❄️', color: '#7cc8f5', two: 'Start each round with 2 Guard.', three: 'Start with 2 more, and only spend half your Guard at a time.' },
    fire:   { name: 'Fire',     icon: '🔥', color: '#f58a4b', two: 'The first 2 times you Burn someone each round, it\'s 2 higher.', three: 'When your Burn goes off, it leaves 2 behind and you gain 2 Guard.' },
    nature: { name: 'Nature',   icon: '🌿', color: '#7fcf77', two: 'Your first 2 safe rolls each round grow 1 Guard each.', three: 'The first perk you use each round refreshes.' },
    arcane: { name: 'Arcane',   icon: '🔮', color: '#d78bea', two: 'Your first cast each round also gives 2 Guard.', three: 'Your first cast each round also Curses the next player.' },
    steel:  { name: 'Steel',    icon: '⚔️', color: '#c8bfae', two: 'The first time you face ceiling 2 each round, it becomes 3.', three: 'Once a round, a 1 rolled at ceiling 3 or lower has a 50% chance to become a 2.' },
    trick:  { name: 'Trickery', icon: '🎲', color: '#f0b93a', two: 'The first 2 times you gain gold each round, gain 1 Guard.', three: 'At ceiling 3 or lower, 25% chance to dodge your turn.' }
  };

  // ai: when a boss (or the simulator) casts it. A number means "at this ceiling or lower".
  const PERKS = {};
  const perk = (school, id, name, rarity, kind, icon, desc, extra) => { PERKS[id] = { id, school, name, rarity, kind, icon, desc, uses: 1, ai: 1e9, ...extra }; };

  // HOLY — stay alive
  perk('holy', 'divine_shield', 'Divine Shield', 'legendary', 'passive', '🔰', 'Once a round, a 1 rolled at ceiling 6 or higher becomes a 3.');
  perk('holy', 'pw_shield', 'Power Word: Shield', 'common', 'active', '🔆', 'Gain 3 Guard.');
  perk('holy', 'lay_on_hands', 'Lay on Hands', 'legendary', 'active', '🙏', 'At ceiling 20 or lower, raise it halfway back to the start.', { ai: 3 });
  perk('holy', 'guardian_spirit', 'Guardian Spirit', 'rare', 'passive', '👼', 'The first time your turn comes at ceiling 4 or lower, that roll is Blessed.');
  perk('holy', 'beacon', 'Beacon of Light', 'uncommon', 'passive', '🕯️', 'Start each round with 1 Guard. Spending Guard always leaves you 1.');
  perk('holy', 'holy_fire', 'Holy Fire', 'common', 'active', '🌞', 'Gain 2 Guard and Burn the next player for 2.');
  perk('holy', 'prayer_mending', 'Prayer of Mending', 'uncommon', 'passive', '📿', 'Surviving a roll at ceiling 10 or lower gives 2 Guard.');
  perk('holy', 'judgment', 'Judgment', 'rare', 'active', '🔨', 'Curse the next player and gain 1 Guard.');

  // SHADOW — curse the table
  perk('shadow', 'cheat_death', 'Cheat Death', 'epic', 'passive', '🪦', 'Once a round, a 1 rolled at ceiling 8 or higher becomes a 4 and Curses the next player.');
  perk('shadow', 'soulstone', 'Soulstone', 'uncommon', 'passive', '💎', 'Start each round with 3 Guard. Recover 35% of your wager when you lose.');
  perk('shadow', 'vampiric', 'Vampiric Embrace', 'rare', 'passive', '🦇', 'Surviving on an odd number under 20 pays gold and gives 2 Guard.');
  perk('shadow', 'cursed_idol', 'Cursed Idol', 'epic', 'active', '🗿', 'Raise the ceiling by half (at least 2) and Curse the next player.', { ai: 3 });
  perk('shadow', 'curse_agony', 'Curse of Agony', 'common', 'active', '☠️', 'Curse the next player.');
  perk('shadow', 'sw_pain', 'Shadow Word: Pain', 'uncommon', 'passive', '🕳️', 'Surviving at ceiling 10 or lower Burns the next player for 3.');
  perk('shadow', 'dark_pact', 'Dark Pact', 'epic', 'active', '🩸', 'Burn yourself for 1. Curse the next player twice.');
  perk('shadow', 'siphon_soul', 'Siphon Soul', 'rare', 'active', '👻', 'Gain 2 Guard, then steal all of the next player\'s Guard and Blessings.');

  // FROST — stack Guard, then use it
  perk('frost', 'ice_block', 'Ice Block', 'epic', 'active', '🧊', 'At ceiling 3 or higher, roll without any chance of a 1.', { ai: 5 });
  perk('frost', 'frost_armor', 'Frost Armor', 'uncommon', 'passive', '🥶', 'Start each round with 2 Guard. Blocks the first Burn or Curse aimed at you.');
  perk('frost', 'icy_veins', 'Icy Veins', 'rare', 'active', '💉', 'Become Blessed.');
  perk('frost', 'cold_snap', 'Cold Snap', 'rare', 'active', '🌬️', 'Gain 1 Guard, or 5 if you have none.');
  perk('frost', 'blizzard', 'Blizzard', 'common', 'active', '🌨️', 'Burn every other player for 3.');
  perk('frost', 'glacial_spike', 'Glacial Spike', 'rare', 'active', '🔱', 'Burn the next player for 2, plus 1 for each Guard you have.');
  perk('frost', 'frozen_orb', 'Frozen Orb', 'uncommon', 'passive', '🔵', 'Every second safe roll gives 2 Guard.');
  perk('frost', 'winters_chill', 'Winter\'s Chill', 'rare', 'passive', '☃️', 'When you spend Guard, Burn the next player for that much. Start each round with 2 Guard.');

  // FIRE — burn the ceiling down
  perk('fire', 'bloodlust', 'Bloodlust', 'epic', 'active', '🐺', 'Raise the pot by 50% (up to double) and gain 3 Guard.');
  perk('fire', 'pyroblast', 'Pyroblast', 'uncommon', 'active', '☄️', 'Burn the next player for 5.');
  perk('fire', 'ignite', 'Ignite', 'rare', 'passive', '🧨', 'When your Burn goes off, the target is also Cursed once a round. Start by Burning the next player for 1.');
  perk('fire', 'combustion', 'Combustion', 'rare', 'active', '💥', 'Burn the next player for 2, then double their Burn.', { order: 3 });
  perk('fire', 'living_bomb', 'Living Bomb', 'uncommon', 'passive', '💣', 'The first time you leave the ceiling at 10 or lower, Burn the next player for 4.');
  perk('fire', 'fire_blast', 'Fire Blast', 'common', 'active', '🎇', 'Burn the next player for 2. Can be used twice a round.', { uses: 2 });
  perk('fire', 'molten_armor', 'Molten Armor', 'uncommon', 'passive', '🌋', 'Start each round with 2 Guard. Spending Guard Burns the next player for 2.');
  perk('fire', 'backdraft', 'Backdraft', 'uncommon', 'passive', '🌪️', 'Every perk you cast also Burns the next player for 2. Start by Burning them for 2.');

  // NATURE — grow and refresh
  perk('nature', 'innervate', 'Innervate', 'rare', 'active', '🍃', 'Gain 3 Guard and refresh another perk you\'ve used.', { order: 9 });
  perk('nature', 'reincarnation', 'Reincarnation', 'legendary', 'passive', '⚡', 'Once a round, a 1 rolled at ceiling 4 or lower flips a coin: heads, you come back at 2, but Cursed.');
  perk('nature', 'thorns', 'Thorns', 'uncommon', 'passive', '🌹', 'Surviving at ceiling 5 or lower pays gold and Curses the next player.');
  perk('nature', 'mark_wild', 'Mark of the Wild', 'common', 'passive', '🐾', 'Safe rolls above ceiling 10 give 1 Guard. +15 XP every round.');
  perk('nature', 'windfury', 'Windfury', 'rare', 'passive', '🌀', 'The first time you leave the ceiling at 10 or lower, Curse the next player.');
  perk('nature', 'rejuvenation', 'Rejuvenation', 'common', 'active', '🌱', 'Gain 1 Guard now and 1 after each of your next 4 safe rolls.');
  perk('nature', 'earth_shield', 'Earth Shield', 'uncommon', 'passive', '🪨', 'The first 5 times another player survives a roll each round, gain 1 Guard.');
  perk('nature', 'roots', 'Entangling Roots', 'uncommon', 'active', '🌾', 'Destroy the next player\'s Guard and Burn them for 3.');

  // ARCANE — bend the rules
  perk('arcane', 'blink', 'Blink', 'rare', 'active', '💫', 'Above ceiling 5: halve it, gain 2 Guard, and pass your turn.', { ai: 14, min: 6 });
  perk('arcane', 'counterspell', 'Counterspell', 'rare', 'active', '🚫', 'Silence the next player\'s passives for a roll and Burn them for 3.');
  perk('arcane', 'polymorph', 'Polymorph', 'epic', 'active', '🐑', 'The next player\'s next roll uses a random ceiling, from 2 up to half of what you leave them.', { ai: 30 });
  perk('arcane', 'arcane_bril', 'Arcane Brilliance', 'uncommon', 'passive', '📘', 'On the 5th roll of the round, become Blessed. Winning a round of 8+ rolls pays 30% more.');
  perk('arcane', 'far_sight', 'Far Sight', 'epic', 'active', '👁', 'See your roll first. Keep it, or pay 10% of the wager to roll again.', { ai: 5 });
  perk('arcane', 'time_warp', 'Time Warp', 'epic', 'active', '⏳', 'Put the ceiling back to what it was before the last roll.', { ai: 4 });
  perk('arcane', 'mirror_image', 'Mirror Image', 'rare', 'passive', '🪞', 'Start each round with 2 Guard. The first 2 times you cast a perk each round, gain 2 more.');
  perk('arcane', 'evocation', 'Evocation', 'uncommon', 'active', '📖', 'Gain 3 Guard, plus 2 for each other perk you\'ve used this round.', { order: 8 });

  // STEEL — win the endgame
  perk('steel', 'mortal_strike', 'Mortal Strike', 'rare', 'active', '🗡️', 'Your next safe roll leaves the ceiling 3 lower. Burn the next player for 2, and they can\'t use death saves.', { ai: 12 });
  perk('steel', 'execute', 'Execute', 'uncommon', 'passive', '🪓', 'If you survive at ceiling 10 or lower and leave 4 or less, Curse the next player. Once a round.');
  perk('steel', 'last_stand', 'Last Stand', 'epic', 'passive', '🦁', 'Once a round, when you face ceiling 2 or 3, it becomes 5.');
  perk('steel', 'battle_shout', 'Battle Shout', 'common', 'passive', '📣', 'Start each round with gold and 2 Guard.');
  perk('steel', 'heroism', 'Heroism', 'epic', 'passive', '📯', 'The first time you roll a 2, 3 or 4, become Blessed. Win that round for 40% more.');
  perk('steel', 'death_grip', 'Death Grip', 'rare', 'active', '⛓', 'Your next safe roll leaves the ceiling at 4 or lower.');
  perk('steel', 'shield_wall', 'Shield Wall', 'uncommon', 'active', '🧱', 'Gain 2 Guard, or 5 at ceiling 3 or lower.', { ai: 3 });
  perk('steel', 'enrage', 'Enrage', 'rare', 'passive', '😡', 'Guard you gain becomes Burn on the next player instead. Start by Burning them for 3.');

  // TRICKERY — dice and gold
  perk('trick', 'vanish', 'Vanish', 'epic', 'active', '💨', 'Skip your turn. A ceiling of 5 or lower goes up by 1 first.', { ai: 3 });
  perk('trick', 'loaded_bone', 'Loaded Bone Die', 'epic', 'active', '🦴', 'Roll 2 dice and choose which one counts.', { ai: 8 });
  perk('trick', 'pick_pocket', 'Pick Pocket', 'common', 'active', '🫳', 'Take 15% of the wager in gold and 2 Guard, plus up to 2 Guard from the next player.');
  perk('trick', 'goblin_tax', 'Goblin Tax', 'uncommon', 'passive', '💰', 'Start each round with gold and 2 Guard. Wins pay 20% more.');
  perk('trick', 'shadowstep', 'Shadowstep', 'rare', 'passive', '👣', 'Surviving on an even number under 20 pays gold and gives 2 Guard.');
  perk('trick', 'sap', 'Sap', 'uncommon', 'active', '😵', 'Gain 3 Guard and remove the next player\'s Blessings. With 3 players, reverse turn order.');
  perk('trick', 'coin_flip', 'Coin Flip', 'uncommon', 'active', '🪙', 'Heads, you\'re Blessed. Tails, the next player is Cursed.');
  perk('trick', 'evasion', 'Evasion', 'rare', 'passive', '🤸', 'At ceiling 4 or lower, 25% chance to dodge your turn.');

  // Named combos: both perks in one build switch on an extra effect.
  const DUOS = [
    { id: 'shatter', name: 'Shatter', perks: ['ice_block', 'glacial_spike'], desc: 'Ice Block also Burns the next player for 3.' },
    { id: 'bubble_hearth', name: 'Bubble Hearth', perks: ['divine_shield', 'vanish'], desc: 'When Divine Shield saves you, Vanish refreshes.' },
    { id: 'blood_money', name: 'Blood Money', perks: ['vampiric', 'shadowstep'], desc: 'The first gold either one pays each round also makes you Blessed.' },
    { id: 'death_taxes', name: 'Death and Taxes', perks: ['cheat_death', 'goblin_tax'], desc: 'When Cheat Death saves you, take 25% of the wager. It also works from ceiling 5.' },
    { id: 'twin_fates', name: 'Twin Fates', perks: ['loaded_bone', 'far_sight'], desc: 'Loaded Bone Die rolls 3 dice.' },
    { id: 'baad_luck', name: 'Baa-d Luck', perks: ['polymorph', 'coin_flip'], desc: 'Coin Flip lands on both sides.' },
    { id: 'frostfire', name: 'Frostfire', perks: ['frost_armor', 'molten_armor'], desc: 'Molten Armor also Curses the next player, once a round.' },
    { id: 'time_loop', name: 'Time Loop', perks: ['time_warp', 'innervate'], desc: 'Innervate also makes you Blessed.' },
    { id: 'avatar', name: 'Avatar', perks: ['last_stand', 'shield_wall'], desc: 'When Last Stand triggers, that roll is Blessed.' },
    { id: 'grip_agony', name: 'Grip of Agony', perks: ['death_grip', 'curse_agony'], desc: 'Death Grip also Curses the next player.' },
    { id: 'firestorm', name: 'Firestorm', perks: ['blizzard', 'backdraft'], desc: 'Blizzard also Curses everyone it hits.' },
    { id: 'meteor', name: 'Meteor', perks: ['pyroblast', 'combustion'], desc: 'Combustion also Curses the next player.' },
    { id: 'divine_verdict', name: 'Divine Verdict', perks: ['judgment', 'holy_fire'], desc: 'Judgment also makes you Blessed.' },
    { id: 'stormstrike', name: 'Stormstrike', perks: ['windfury', 'mortal_strike'], desc: 'Mortal Strike also Curses the next player.' },
    { id: 'grand_heist', name: 'Grand Heist', perks: ['pick_pocket', 'sap'], desc: 'Pick Pocket takes all of their Guard and Curses them.' },
    { id: 'living_mountain', name: 'Living Mountain', perks: ['earth_shield', 'rejuvenation'], desc: 'Your Guard limit doubles, and spending Guard also makes that roll Blessed, once a round.' },
    { id: 'undying', name: 'Undying', perks: ['reincarnation', 'soulstone'], desc: 'Reincarnation works 75% of the time.' },
    { id: 'arcane_echo', name: 'Arcane Echo', perks: ['mirror_image', 'evocation'], desc: 'Evocation also makes you Blessed and Curses the next player.' },
    { id: 'war_cry', name: 'War Cry', perks: ['battle_shout', 'heroism'], desc: 'Heroism also Curses the next player.' },
    { id: 'inner_light', name: 'Light and Shadow', perks: ['sw_pain', 'prayer_mending'], desc: 'Their effects trigger at ceiling 20 or lower.' }
  ];

  // --- Solo Gauntlet ---
  // Each run draws one boss per stage and one of that boss's builds. The Lich King always waits at the end.
  const GAUNTLET = [
    { wager: 100, bosses: [
      { name: 'Goldshire Peon', cls: 'warrior', botTitle: 'the Sleepy', emblem: 'axe', card: 'goldshire', frame: 'common', builds: [[]] },
      { name: 'Hogger', cls: 'hunter', botTitle: 'Terror of Elwynn', emblem: 'wolf', card: 'elwynn', frame: 'common', builds: [[]] },
      { name: 'Barrens Drifter', cls: 'shaman', botTitle: 'Chat Veteran', emblem: 'mug', card: 'crossroads', frame: 'common', builds: [[]] }
    ] },
    { wager: 250, bosses: [
      { name: 'Innkeeper Allison', cls: 'paladin', botTitle: 'of Lion\'s Pride', emblem: 'hammer', card: 'scarlet', frame: 'uncommon', builds: [['beacon'], ['pw_shield'], ['holy_fire']] },
      { name: 'Edwin VanCleef', cls: 'rogue', botTitle: 'Defias Kingpin', emblem: 'daggers', card: 'duskwood', frame: 'uncommon', builds: [['pick_pocket'], ['evasion'], ['coin_flip']] },
      { name: 'Captain Cutlass', cls: 'hunter', botTitle: 'Bloodsail Raider', emblem: 'anchor', card: 'bootybay', frame: 'uncommon', builds: [['battle_shout'], ['execute'], ['shield_wall']] }
    ] },
    { wager: 500, bosses: [
      { name: 'Millhouse', cls: 'mage', botTitle: 'Manastorm', emblem: 'star', card: 'dalaran', frame: 'rare', builds: [['mirror_image', 'evocation'], ['polymorph', 'coin_flip'], ['counterspell', 'blink']] },
      { name: 'Baron Geddon', cls: 'shaman', botTitle: 'the Living Bomb', emblem: 'flame', card: 'molten', frame: 'rare', builds: [['living_bomb', 'fire_blast'], ['backdraft', 'blizzard'], ['ignite', 'pyroblast']] },
      { name: 'Archmage Arugal', cls: 'warlock', botTitle: 'of Shadowfang', emblem: 'owl', card: 'shadowfang', frame: 'rare', builds: [['curse_agony', 'sw_pain'], ['vampiric', 'shadowstep'], ['siphon_soul', 'soulstone']] }
    ] },
    { wager: 1000, bosses: [
      { name: 'Gallywix', cls: 'rogue', botTitle: 'Trade Prince', emblem: 'crown', card: 'goblinvault', frame: 'epic', builds: [['goblin_tax', 'cheat_death', 'pick_pocket'], ['loaded_bone', 'coin_flip', 'sap'], ['bloodlust', 'shadowstep', 'evasion']] },
      { name: 'Illidan', cls: 'warlock', botTitle: 'the Betrayer', emblem: 'eye', card: 'blacktemple', frame: 'epic', builds: [['dark_pact', 'vampiric', 'evasion'], ['execute', 'heroism', 'sw_pain'], ['cursed_idol', 'curse_agony', 'ignite']] },
      { name: 'Kel\'Thuzad', cls: 'mage', botTitle: 'Lord of Naxxramas', emblem: 'vial', card: 'naxxramas', frame: 'epic', builds: [['blizzard', 'glacial_spike', 'frost_armor'], ['winters_chill', 'frozen_orb', 'curse_agony'], ['ice_block', 'counterspell', 'cold_snap']] }
    ] },
    { wager: 2500, bosses: [
      { name: 'The Lich King', cls: 'deathknight', botTitle: 'Lord of the Scourge', emblem: 'frost', card: 'icecrown', frame: 'legendary', builds: [
        ['death_grip', 'frost_armor', 'curse_agony'], ['reincarnation', 'soulstone', 'execute'],
        ['ice_block', 'glacial_spike', 'winters_chill'], ['dark_pact', 'cheat_death', 'mortal_strike']
      ] }
    ] }
  ];
  function rollGauntlet(rand = Math.random) {
    const pick = (list) => list[Math.floor(rand() * list.length)];
    return GAUNTLET.map((stage) => { const { builds, ...boss } = pick(stage.bosses); return { ...boss, wager: stage.wager, perks: pick(builds).slice() }; });
  }

  // --- Build helpers ---
  const schoolCount = (perks, school) => perks.filter((id) => PERKS[id] && PERKS[id].school === school).length;
  const duosFor = (perks) => DUOS.filter((d) => d.perks.every((id) => perks.includes(id)));
  const bonusesFor = (perks) => Object.keys(SCHOOLS).map((s) => ({ school: s, count: schoolCount(perks, s) })).filter((x) => x.count >= 2);
  // What adding a perk would switch on, for draft hints.
  function synergyOf(perks, id) {
    const p = PERKS[id];
    const n = schoolCount(perks, p.school) + 1;
    const duo = DUOS.find((d) => d.perks.includes(id) && d.perks.some((x) => x !== id && perks.includes(x))) || null;
    return { school: p.school, count: n, setBonus: n === 2 ? SCHOOLS[p.school].two : n >= 3 ? SCHOOLS[p.school].three : null, duo };
  }
  // Three offers. Once a build has started, one of them always connects to it.
  function draftOffers(perks, rand = Math.random) {
    const shuffle = (list) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pool = shuffle(Object.keys(PERKS).filter((id) => !perks.includes(id)));
    const linked = perks.length ? pool.find((id) => { const s = synergyOf(perks, id); return s.count >= 2 || s.duo; }) : null;
    const picks = linked ? [linked] : [];
    for (const id of pool) {
      if (picks.length >= 3) break;
      if (picks.includes(id) || picks.some((x) => PERKS[x].school === PERKS[id].school)) continue;
      picks.push(id);
    }
    return shuffle(picks);
  }

  // --- State helpers ---
  const freshTokens = () => ({ guard: 0, burn: 0, bless: 0, curse: 0 });
  function resetPlayer(p) { p.spentPerks = []; p.tok = freshTokens(); p.fx = {}; }
  function ready(p) { if (!p.tok) p.tok = freshTokens(); if (!p.fx) p.fx = {}; if (!p.spentPerks) p.spentPerks = []; }
  const nextIndex = (room, i) => (i + (room.round.direction || 1) + room.players.length) % room.players.length;

  function makeCtx(room, rng) {
    room.players.forEach(ready);
    return { room, r: room.round, rng, ev: [], gold: [], ach: [] };
  }
  const on = (c) => c.room.ruleset === 'perks';
  const muted = (p) => Boolean(p.fx.silenced);
  const has = (c, p, id) => on(c) && p.perks.includes(id) && !(PERKS[id].kind === 'passive' && muted(p));
  const duo = (c, p, id) => on(c) && !muted(p) && DUOS.find((d) => d.id === id).perks.every((x) => p.perks.includes(x));
  const set = (c, p, school, n) => on(c) && !muted(p) && schoolCount(p.perks, school) >= n;
  function once(p, key, limit = 1) { const n = p.fx[key] || 0; if (n >= limit) return false; p.fx[key] = n + 1; return true; }
  const foeOf = (c, p) => c.room.players[nextIndex(c.room, c.room.players.indexOf(p))];
  const capOf = (c, p) => T.stackCap * (duo(c, p, 'living_mountain') ? 2 : 1);

  function payGold(c, p, share) {
    const amount = Math.max(5, Math.min(1000, Math.round(c.room.wager * share)));
    p.net = (p.net || 0) + amount;
    c.gold.push({ playerId: p.id, amount });
    if (set(c, p, 'trick', 2) && once(p, 'set_trick', 2)) give(c, p, p, 'guard', 1);
    return amount;
  }

  // Every Guard, Burn, Blessing and Curse passes through here, so perks can react to each other.
  function give(c, from, to, kind, n) {
    if (n <= 0) return 0;
    if (kind === 'guard' && has(c, to, 'enrage')) return give(c, to, foeOf(c, to), 'burn', n);
    if (kind === 'burn' && from !== to && set(c, from, 'fire', 2) && once(from, 'set_fire', 2)) n += 2;
    if ((kind === 'burn' || kind === 'curse') && from !== to && has(c, to, 'frost_armor') && once(to, 'frost_armor')) {
      c.ev.push(`🥶 ${to.name}'s Frost Armor blocks ${KEYWORDS[kind].name}.`);
      return 0;
    }
    const anti = { guard: 'burn', burn: 'guard', bless: 'curse', curse: 'bless' }[kind];
    const cancelled = Math.min(to.tok[anti], n);
    to.tok[anti] -= cancelled;
    const cap = (kind === 'guard' || kind === 'burn') ? capOf(c, to) : T.fateCap;
    to.tok[kind] = Math.min(cap, to.tok[kind] + n - cancelled);
    if (kind === 'burn') to.fx.burnedBy = c.room.players.indexOf(from) + 1;
    return n;
  }

  function begin(c) {
    startRound(c);
    c.before = c.room.players.map((p) => ({ ...p.tok }));
  }
  // Short "who gained what" note, so every effect is visible in the log.
  function tokenNote(c) {
    const notes = c.room.players.map((p, i) => {
      const gains = Object.keys(KEYWORDS).filter((k) => p.tok[k] > c.before[i][k]).map((k) => `+${p.tok[k] - c.before[i][k]} ${KEYWORDS[k].name}`);
      return gains.length ? `${p.name}: ${gains.join(', ')}` : null;
    }).filter(Boolean);
    return notes.length ? `${notes.join(' · ')}.` : null;
  }
  function startRound(c) {
    if (c.r.begun) return;
    c.r.begun = true;
    if (!on(c)) return;
    c.room.players.forEach((p) => {
      const guard = { beacon: 1, soulstone: 3, frost_armor: 2, winters_chill: 2, molten_armor: 2, mirror_image: 2, battle_shout: 2, goblin_tax: 2 };
      Object.keys(guard).forEach((id) => { if (has(c, p, id)) give(c, p, p, 'guard', guard[id]); });
      if (set(c, p, 'frost', 2)) give(c, p, p, 'guard', 2);
      if (set(c, p, 'frost', 3)) give(c, p, p, 'guard', 2);
      if (set(c, p, 'holy', 3)) give(c, p, p, 'guard', 2);
      if (has(c, p, 'battle_shout')) payGold(c, p, 0.05);
      if (has(c, p, 'goblin_tax')) payGold(c, p, 0.05);
      const burn = { ignite: 1, backdraft: 2, enrage: 3 };
      Object.keys(burn).forEach((id) => { if (has(c, p, id)) give(c, p, foeOf(c, p), 'burn', burn[id]); });
    });
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  // What the player about to act is really facing once Guard, Burn and fate are counted.
  function forecast(liveRoom) {
    const room = clone(liveRoom);
    const c = makeCtx(room, () => 1);
    begin(c);
    const p = room.players[room.round.turnIndex];
    if (!p) return { room, max: room.round.currentMax, fate: 0, deathChance: 1 / room.round.currentMax, random: false };
    const random = Boolean(p.fx.poly);
    p.fx.poly = 0;
    const roll = prepareRoll(c, p);
    const base = 1 / roll.max;
    const deathChance = roll.fate > 0 ? base * base : roll.fate < 0 ? 1 - (1 - base) * (1 - base) : base;
    return { room: (() => { const shown = clone(liveRoom); begin(makeCtx(shown, () => 1)); return shown; })(), max: roll.max, fate: roll.fate, deathChance, random };
  }

  // Spend tokens and work out the real ceiling and fate for this roll.
  function prepareRoll(c, p, fixed = false) {
    let max = c.r.currentMax;
    const foe = foeOf(c, p);
    let blessedNow = false;
    if (on(c)) {
      if (p.fx.poly) {
        p.fx.poly = 0;
        max = 1 + c.rng(Math.max(1, Math.ceil(max / 2) - 1));
        c.ev.push(`🐑 ${p.name} is a sheep! Rolling from a ceiling of ${max}.`);
      }
      const guardAt = T.guardAt;
      if (p.tok.guard > 0 && max <= guardAt) {
        const spent = set(c, p, 'frost', 3) ? Math.ceil(p.tok.guard / 2) : p.tok.guard;
        p.tok.guard -= spent;
        max = Math.min(c.r.startMax, max + spent);
        c.ev.push(`🛡️ Guard lifts ${p.name}'s ceiling to ${max}.`);
        if (has(c, p, 'beacon') && p.tok.guard < 1) p.tok.guard = 1;
        if (set(c, p, 'holy', 2) && once(p, 'set_holy')) blessedNow = true;
        if (duo(c, p, 'living_mountain') && once(p, 'living_mountain')) blessedNow = true;
        if (has(c, p, 'winters_chill')) give(c, p, foe, 'burn', spent);
        if (has(c, p, 'molten_armor')) { give(c, p, foe, 'burn', 2); if (duo(c, p, 'frostfire') && once(p, 'frostfire')) give(c, p, foe, 'curse', 1); }
      }
      if (p.tok.burn > 0 && max <= T.clutch && max > 2) {
        const heat = p.tok.burn;
        p.tok.burn = 0;
        max = Math.max(2, max - heat);
        c.ev.push(`🔥 Burn drops ${p.name}'s ceiling to ${max}.`);
        const source = c.room.players[(p.fx.burnedBy || 0) - 1];
        if (source && source !== p) {
          if (set(c, source, 'fire', 3)) { p.tok.burn = 2; give(c, source, source, 'guard', 2); }
          if (has(c, source, 'ignite') && once(source, 'ignite')) give(c, source, p, 'curse', 1);
        }
      }
      if (max <= 3 && has(c, p, 'last_stand') && once(p, 'last_stand')) {
        max = Math.min(c.r.startMax, 5);
        c.ev.push(`🦁 Last Stand raises the ceiling to ${max}.`);
        c.stood = true;
        if (duo(c, p, 'avatar')) blessedNow = true;
      }
      if (max === 2 && c.r.startMax > 2 && set(c, p, 'steel', 2) && once(p, 'set_steel')) max = 3;
      if (c.r.currentMax <= 4 && has(c, p, 'guardian_spirit') && once(p, 'guardian_spirit')) blessedNow = true;
    }
    let fate = 0;
    if (!fixed && max <= T.clutch) {
      if (p.tok.curse > 0) { p.tok.curse -= 1; fate -= 1; }
      else if (p.tok.bless > 0) { p.tok.bless -= 1; fate += 1; }
      if (blessedNow) fate = Math.min(1, fate + 1);
    }
    return { max, fate };
  }

  function silenceCheck(c, p) {
    if (p.fx.silenceNext) { p.fx.silenceNext = 0; p.fx.silenced = 1; c.ev.push(`🚫 ${p.name}'s passives are silenced.`); }
  }

  // --- Rolling ---
  function resolveRoll(room, actorId, opts) {
    const { rng, forced = null, safe = false, via = null } = opts;
    const r = room.round;
    if (r.finished || room.players.length < 2) return null;
    const p = room.players[r.turnIndex];
    if (!p || p.id !== actorId) return null;
    const c = makeCtx(room, rng);
    begin(c);
    const opening = !r.rollCount;
    const foe = foeOf(c, p);
    if (via) c.ev.push(`${PERKS[via].icon} ${p.name} casts ${PERKS[via].name}.`);
    silenceCheck(c, p);

    // Dodging only happens on a plain roll, never after paying for a perk.
    if (on(c) && forced === null && !safe) {
      const dodges = (has(c, p, 'evasion') && r.currentMax <= 4 && rng(4) === 1) || (set(c, p, 'trick', 3) && r.currentMax <= 3 && rng(4) === 1);
      if (dodges) {
        p.fx.silenced = 0;
        r.active = true;
        r.turnIndex = nextIndex(room, r.turnIndex);
        c.ev.push(`🤸 ${p.name} dodges! ${room.players[r.turnIndex].name} has to roll ${r.currentMax}.`);
        return finishAction(c, p, { nonRoll: true, value: r.currentMax, max: r.currentMax });
      }
    }

    const start = r.currentMax;
    const { max, fate } = prepareRoll(c, p, forced !== null || safe);
    let value;
    if (forced !== null) value = Math.max(1, Math.min(max, forced));
    else if (safe && max >= 2) value = rng(max - 1) + 1;
    else if (fate) {
      const a = rng(max), b = rng(max);
      value = fate > 0 ? Math.max(a, b) : Math.min(a, b);
      c.ev.push(`${fate > 0 ? '✨ Blessed' : '💀 Cursed'}: ${a} and ${b}, keeps ${value}.`);
    } else value = rng(max);

    let saved = false;
    if (value === 1 && on(c) && !p.fx.noSave) {
      if (max >= (duo(c, p, 'death_taxes') ? 5 : 8) && has(c, p, 'cheat_death') && once(p, 'cheat_death')) {
        value = 4; saved = true;
        c.ev.push(`🪦 ${p.name} cheats death and survives at 4!`);
        give(c, p, foe, 'curse', 1);
        if (duo(c, p, 'death_taxes')) payGold(c, p, 0.25);
      } else if (max >= 6 && has(c, p, 'divine_shield') && once(p, 'divine_shield')) {
        value = 3; saved = true;
        c.ev.push(`🔰 Divine Shield saves ${p.name} at 3!`);
        if (duo(c, p, 'bubble_hearth')) { p.spentPerks = p.spentPerks.filter((x) => x !== 'vanish'); p.fx.use_vanish = 0; }
      } else if (max <= 4 && has(c, p, 'reincarnation') && once(p, 'reincarnation')) {
        const lives = duo(c, p, 'undying') ? rng(4) > 1 : rng(2) === 1;
        if (lives) { value = 2; saved = true; c.ev.push(`⚡ Heads! ${p.name} comes back at 2!`); give(c, p, p, 'curse', 1); } else c.ev.push(`⚡ Tails. Reincarnation fails.`);
      }
      if (value === 1 && max <= 3 && set(c, p, 'steel', 3) && once(p, 'set_steel3') && rng(2) === 1) {
        value = 2; saved = true; c.ev.push(`⚔️ ${p.name} refuses to fall and holds at 2!`);
      }
    }
    p.fx.noSave = 0;

    if (value > 1 && on(c)) {
      if (p.fx.mortal) { p.fx.mortal = 0; value = Math.max(2, value - 3); foe.fx.noSave = 1; c.ev.push(`🗡️ Mortal Strike cuts the ceiling to ${value}.`); }
      if (p.fx.grip) { p.fx.grip = 0; if (value > 4) { value = 4; c.ev.push(`⛓ Death Grip drags the ceiling to 4.`); } }
      afterSurvive(c, p, foe, start, value);
    }
    p.fx.silenced = 0;

    r.active = true;
    r.rollCount = (r.rollCount || 0) + 1;
    r.prevMax = start;
    const roll = { value, max, savedByPerk: saved, isOpeningRoll: opening };
    if (value === 1) {
      r.currentMax = 1;
      r.finished = true;
      r.loserId = p.id;
      settle(c, p);
    } else {
      if (on(c) && r.rollCount === 5) room.players.forEach((x) => { if (has(c, x, 'arcane_bril')) give(c, x, x, 'bless', 1); });
      r.currentMax = value;
      r.turnIndex = nextIndex(room, r.turnIndex);
    }
    return finishAction(c, p, roll);
  }

  function afterSurvive(c, p, foe, start, value) {
    const lit = duo(c, p, 'inner_light') ? 20 : 10;
    const bloodMoney = () => { give(c, p, p, 'guard', 2); if (duo(c, p, 'blood_money') && once(p, 'blood_money')) give(c, p, p, 'bless', 1); };
    if (value < 20 && value % 2 === 1 && has(c, p, 'vampiric')) { payGold(c, p, 0.05); bloodMoney(); c.ach.push({ playerId: p.id, id: 'blessed_roll' }); }
    if (value < 20 && value % 2 === 0 && has(c, p, 'shadowstep')) { payGold(c, p, 0.05); bloodMoney(); c.ach.push({ playerId: p.id, id: 'blessed_roll' }); }
    if (start <= lit && has(c, p, 'prayer_mending')) give(c, p, p, 'guard', 2);
    if (start <= lit && has(c, p, 'sw_pain')) give(c, p, foe, 'burn', 3);
    if (start <= 5 && has(c, p, 'thorns')) { payGold(c, p, 0.1); give(c, p, foe, 'curse', 1); c.ach.push({ playerId: p.id, id: 'grit_thorns' }); }
    if (start > 10 && has(c, p, 'mark_wild')) give(c, p, p, 'guard', 1);
    if (has(c, p, 'frozen_orb')) { p.fx.orb = (p.fx.orb || 0) + 1; if (p.fx.orb % 2 === 0) give(c, p, p, 'guard', 2); }
    if (p.fx.rejuv > 0) { p.fx.rejuv -= 1; give(c, p, p, 'guard', 1); }
    if (set(c, p, 'nature', 2) && once(p, 'set_nature', 2)) give(c, p, p, 'guard', 1);
    if (value <= 10 && has(c, p, 'living_bomb') && once(p, 'living_bomb')) give(c, p, foe, 'burn', 4);
    if (value <= 10 && has(c, p, 'windfury') && once(p, 'windfury', 1)) give(c, p, foe, 'curse', 1);
    if (start <= 10 && value <= 4 && has(c, p, 'execute') && once(p, 'execute')) give(c, p, foe, 'curse', 1);
    if (value <= 4 && has(c, p, 'heroism') && once(p, 'heroism')) {
      give(c, p, p, 'bless', 1);
      if (duo(c, p, 'war_cry')) give(c, p, foe, 'curse', 1);
      if (!c.r.heroismIds) c.r.heroismIds = [];
      if (!c.r.heroismIds.includes(p.id)) c.r.heroismIds.push(p.id);
      c.ev.push(`📯 Heroism! ${p.name} is Blessed and plays for 40% more.`);
    }
    if (start <= (set(c, p, 'shadow', 3) ? 10 : 5) && set(c, p, 'shadow', 2) && once(p, 'set_shadow', set(c, p, 'shadow', 3) ? 3 : 1)) give(c, p, foe, 'curse', 1);
    if (c.stood) c.ach.push({ playerId: p.id, id: 'grit_thorns' });
    c.room.players.forEach((x) => { if (x !== p && has(c, x, 'earth_shield') && once(x, 'earth_shield', 5)) give(c, x, x, 'guard', 1); });
  }

  // What one winner collects and what the loser pays.
  function payouts(room, loser) {
    const r = room.round;
    const perksOn = room.ruleset === 'perks';
    const stake = Math.round(room.wager * (r.potBonusMult || 1));
    const winners = room.players.filter((x) => x.id !== loser.id);
    const lost = stake * winners.length;
    const refund = perksOn && loser.perks.includes('soulstone') ? Math.round(lost * 0.35) : 0;
    return {
      loss: lost - refund, refund,
      wins: winners.map((w) => {
        let bonus = 0;
        if (perksOn && w.perks.includes('goblin_tax')) bonus += 0.2;
        if (perksOn && w.perks.includes('arcane_bril') && r.rollCount >= 8) bonus += 0.3;
        if ((r.heroismIds || []).includes(w.id)) bonus += 0.4;
        return { id: w.id, amount: stake + Math.round(stake * bonus) };
      })
    };
  }
  function settle(c, loser) {
    const { room } = c;
    const pay = payouts(room, loser);
    const bank = (x, d) => { x.net = (x.net || 0) + d; if (Number.isFinite(x.bank)) x.bank = Math.max(0, x.bank + d); };
    bank(loser, -pay.loss);
    pay.wins.forEach((w) => bank(room.players.find((x) => x.id === w.id), w.amount));
    room.round.winnerIds = pay.wins.map((w) => w.id);
  }

  function finishAction(c, p, roll) {
    const r = c.r;
    const note = on(c) && !r.finished ? tokenNote(c) : null;
    if (note) c.ev.push(note);
    r.rollSeq = (r.rollSeq || 0) + 1;
    r.lastRoll = {
      seq: r.rollSeq, playerId: p.id, name: p.name, cls: p.cls, nonRoll: false, ...roll,
      perkEvent: c.ev.length ? c.ev.join(' ') : null, goldPayouts: c.gold, achTriggers: c.ach
    };
    return r.lastRoll;
  }

  // --- Casting ---
  const usesLeft = (p, id) => PERKS[id].uses - ((p.fx && p.fx['use_' + id]) || 0);

  function availability(room, p, id) {
    const perkDef = PERKS[id];
    if (!room || !p || !perkDef || room.ruleset !== 'perks') return { usable: false, label: '' };
    if (perkDef.kind !== 'active') return { usable: false, label: 'Passive' };
    if ((p.spentPerks || []).includes(id)) return { usable: false, label: 'Used' };
    const r = room.round;
    if (r.finished || room.players.length < 2 || !room.players[r.turnIndex] || room.players[r.turnIndex].id !== p.id) return { usable: false, label: 'Active' };
    const max = r.currentMax;
    if (id === 'ice_block' && max < 3) return { usable: false, label: '3+ only' };
    if (id === 'lay_on_hands' && max > 20) return { usable: false, label: '≤20 only' };
    if (id === 'lay_on_hands' && max >= r.startMax) return { usable: false, label: 'At max' };
    if (id === 'cursed_idol' && max >= r.startMax) return { usable: false, label: 'At max' };
    if (id === 'bloodlust' && (r.potBonusMult || 1) >= 2) return { usable: false, label: 'Max 2×' };
    if (id === 'blink' && max <= 5) return { usable: false, label: '6+ only' };
    if (id === 'time_warp' && !(r.prevMax > max)) return { usable: false, label: 'No roll yet' };
    const left = usesLeft(p, id);
    return { usable: true, label: left > 1 ? `Cast ×${left}` : 'Cast' };
  }

  const diceCount = (p) => (DUOS.find((d) => d.id === 'twin_fates').perks.every((x) => p.perks.includes(x)) ? 3 : 2);

  // Loaded Bone Die and Far Sight need a choice from the player, so the game passes the chosen number in.
  function castWithChoice(room, actorId, id, value, rng) {
    const p = room.players[room.round.turnIndex];
    if (!p || p.id !== actorId || !availability(room, p, id).usable) return null;
    const c = makeCtx(room, rng);
    begin(c);
    spend(c, p, id);
    afterCast(c, p, foeOf(c, p), id);
    return resolveRoll(room, actorId, { rng, forced: value, via: id });
  }

  function spend(c, p, id) {
    p.fx['use_' + id] = (p.fx['use_' + id] || 0) + 1;
    p.fx.casts = (p.fx.casts || 0) + 1;
    if (p.fx['use_' + id] >= PERKS[id].uses && !p.spentPerks.includes(id)) p.spentPerks.push(id);
  }
  function refresh(p, id) { p.spentPerks = p.spentPerks.filter((x) => x !== id); p.fx['use_' + id] = 0; }

  function afterCast(c, p, foe, id) {
    if (has(c, p, 'backdraft')) give(c, p, foe, 'burn', 2);
    if (has(c, p, 'mirror_image') && once(p, 'mirror', 2)) give(c, p, p, 'guard', 2);
    if (p.fx.casts === 1) {
      if (set(c, p, 'arcane', 2)) give(c, p, p, 'guard', 2);
      if (set(c, p, 'arcane', 3)) give(c, p, foe, 'curse', 1);
      if (set(c, p, 'nature', 3) && id !== 'innervate') refresh(p, id);
    }
  }

  function castPerk(room, actorId, id, opts) {
    const { rng } = opts;
    const p = room.players[room.round.turnIndex];
    if (!p || p.id !== actorId || !p.perks.includes(id) || !availability(room, p, id).usable) return null;
    if (id === 'loaded_bone' || id === 'far_sight') return null;
    const c = makeCtx(room, rng);
    const r = room.round;
    begin(c);
    const foe = foeOf(c, p);
    spend(c, p, id);
    r.active = true;

    if (id === 'ice_block') {
      if (duo(c, p, 'shatter')) give(c, p, foe, 'burn', 3);
      afterCast(c, p, foe, id);
      return resolveRoll(room, actorId, { rng, safe: true, via: id });
    }

    c.ev.push(`${PERKS[id].icon} ${p.name} casts ${PERKS[id].name}.`);
    const guard = (n) => give(c, p, p, 'guard', n);
    const burn = (n) => give(c, p, foe, 'burn', n);
    const curse = (n) => give(c, p, foe, 'curse', n);
    const bless = () => give(c, p, p, 'bless', 1);
    const ceiling = (n) => { r.currentMax = Math.max(2, Math.min(r.startMax, n)); c.ev.push(`Ceiling is now ${r.currentMax.toLocaleString('en-US')}.`); };
    const passTurn = () => { r.turnIndex = nextIndex(room, r.turnIndex); };

    switch (id) {
      case 'pw_shield': guard(3); break;
      case 'lay_on_hands': ceiling(Math.ceil((r.currentMax + r.startMax) / 2)); break;
      case 'holy_fire': guard(2); burn(2); break;
      case 'judgment': curse(1); guard(1); if (duo(c, p, 'divine_verdict')) bless(); break;
      case 'cursed_idol': ceiling(Math.max(r.currentMax + 2, Math.ceil(r.currentMax * 1.5))); curse(1); break;
      case 'curse_agony': curse(1); break;
      case 'dark_pact': give(c, p, p, 'burn', 1); curse(2); break;
      case 'siphon_soul': {
        const g = foe.tok.guard, b = foe.tok.bless;
        foe.tok.guard = 0; foe.tok.bless = 0;
        guard(2 + g); give(c, p, p, 'bless', b);
        break;
      }
      case 'icy_veins': bless(); break;
      case 'cold_snap': guard(p.tok.guard === 0 ? 5 : 1); break;
      case 'blizzard': room.players.forEach((x) => { if (x !== p) { give(c, p, x, 'burn', 3); if (duo(c, p, 'firestorm')) give(c, p, x, 'curse', 1); } }); break;
      case 'glacial_spike': burn(2 + p.tok.guard); break;
      case 'bloodlust': r.potBonusMult = Math.min(2, (r.potBonusMult || 1) + 0.5); guard(3); break;
      case 'pyroblast': burn(5); break;
      case 'combustion': burn(2); burn(foe.tok.burn); if (duo(c, p, 'meteor')) curse(1); break;
      case 'fire_blast': burn(2); break;
      case 'innervate': {
        guard(3);
        const back = p.spentPerks.find((x) => x !== 'innervate');
        if (back) { refresh(p, back); c.ev.push(`${PERKS[back].name} is ready again.`); }
        if (duo(c, p, 'time_loop')) bless();
        break;
      }
      case 'rejuvenation': guard(1); p.fx.rejuv = 4; break;
      case 'roots': foe.tok.guard = 0; burn(3); break;
      case 'blink': guard(2); ceiling(Math.max(3, Math.ceil(r.currentMax / 2))); passTurn(); break;
      case 'counterspell': foe.fx.silenceNext = 1; burn(3); break;
      case 'polymorph': foe.fx.poly = 1; break;
      case 'time_warp': ceiling(r.prevMax); r.prevMax = 0; break;
      case 'evocation': guard(3 + 2 * (p.fx.casts - 1)); if (duo(c, p, 'arcane_echo')) { bless(); curse(1); } break;
      case 'mortal_strike': p.fx.mortal = 1; burn(2); if (duo(c, p, 'stormstrike')) curse(1); break;
      case 'death_grip': p.fx.grip = 1; if (duo(c, p, 'grip_agony')) curse(1); break;
      case 'shield_wall': guard(r.currentMax <= 3 ? 5 : 2); break;
      case 'vanish': if (r.currentMax <= 5) ceiling(r.currentMax + 1); passTurn(); break;
      case 'pick_pocket': {
        payGold(c, p, 0.15);
        const g = duo(c, p, 'grand_heist') ? foe.tok.guard : Math.min(2, foe.tok.guard);
        foe.tok.guard -= g; guard(2 + g); if (duo(c, p, 'grand_heist')) curse(1);
        break;
      }
      case 'sap': guard(3); foe.tok.bless = 0; if (room.players.length >= 3) { r.direction = -(r.direction || 1); c.ev.push('Turn order reverses!'); } break;
      case 'coin_flip': {
        const heads = rng(2) === 1, both = duo(c, p, 'baad_luck');
        c.ev.push(both ? 'It lands on both sides!' : heads ? 'Heads!' : 'Tails!');
        if (heads || both) bless();
        if (!heads || both) curse(1);
        break;
      }
      default: break;
    }
    afterCast(c, p, foe, id);
    return finishAction(c, p, { nonRoll: true, value: r.currentMax, max: r.currentMax });
  }

  // --- Computer player (bosses and the balance simulator) ---
  const aiReady = (room, p, id, limits) => {
    const def = PERKS[id];
    const limit = limits && limits[id] !== undefined ? limits[id] : def.ai;
    return def.kind === 'active' && availability(room, p, id).usable && room.round.currentMax <= limit;
  };
  function chooseCast(room, p, limits) {
    if (room.ruleset !== 'perks') return null;
    const options = p.perks.filter((id) => aiReady(room, p, id, limits));
    options.sort((a, b) => (PERKS[a].order || 5) - (PERKS[b].order || 5) || (rollsDice(a) - rollsDice(b)));
    return options[0] || null;
  }
  const endsTurn = ['ice_block', 'loaded_bone', 'far_sight', 'vanish', 'blink'];
  const rollsDice = (id) => (endsTurn.includes(id) ? 1 : 0);

  // One computer action: a cast or a roll.
  function aiStep(room, rng, limits) {
    const p = room.players[room.round.turnIndex];
    const id = chooseCast(room, p, limits);
    if (id === 'loaded_bone' || id === 'far_sight') {
      const { max } = forecast(room);
      let pick;
      if (id === 'far_sight') { pick = rng(max); if (pick === 1) pick = rng(max); }
      else {
        const safe = Array.from({ length: diceCount(p) }, () => rng(max)).filter((v) => v > 1);
        pick = safe.length ? Math.min(...safe) : 1;
      }
      return castWithChoice(room, p.id, id, pick, rng);
    }
    if (id) return castPerk(room, p.id, id, { rng });
    return resolveRoll(room, p.id, { rng });
  }

  return {
    T, KEYWORDS, SCHOOLS, PERKS, DUOS, GAUNTLET, rollGauntlet,
    schoolCount, duosFor, bonusesFor, synergyOf, draftOffers,
    freshTokens, resetPlayer, forecast, availability, usesLeft, diceCount,
    resolveRoll, castPerk, castWithChoice, payouts, nextIndex, aiStep, chooseCast
  };
});
