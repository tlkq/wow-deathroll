// Deathroll rules engine: perks, schools, combos, bosses, and round resolution.
// Pure logic with no DOM access, so the balance simulator runs exactly the rules the game plays.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DR_ENGINE = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const SLOTS = 5;
  const MAX_USES = 3; // most uses one perk can hold after charging
  const PER_TURN = 3; // perks a player can use before rolling

  // Two or four perks of one school switch on its bonuses.
  const SCHOOLS = {
    holy:   { name: 'Holy',     color: '#f3cf6b', two: 'Once a round, a 1 has a 1 in 4 chance to become a 5.', four: 'That chance becomes 2 in 5.' },
    shadow: { name: 'Shadow',   color: '#b08cf0', two: 'When you roll a 1, there\'s a 10% chance the next player dies instead.', four: 'That chance becomes 20%.' },
    frost:  { name: 'Frost',    color: '#7cc8f5', two: 'The first time you face a ceiling of 3 or lower each round, it becomes 6.', four: 'Ceiling 4 or lower becomes 12, up to 3 times a round.' },
    fire:   { name: 'Fire',     color: '#f58a4b', two: 'Any ceiling you leave at 10 or lower drops by 2 more.', four: 'Once a round, that also makes the next player roll 3 dice and keep the lowest.' },
    nature: { name: 'Nature',   color: '#7fcf77', two: 'The first rechargeable active you use up each round comes back.', four: 'The first 3 come back, and once a round a ceiling of 5 or lower goes up by 5.' },
    arcane: { name: 'Arcane',   color: '#d78bea', two: 'Start each round with one recharge.', four: 'Start with one recharge for every rechargeable active, and your first perk each round lets you roll 2 dice and keep the highest.' },
    steel:  { name: 'Steel',    color: '#c8bfae', two: 'Once a round, surviving a ceiling of 3 or lower makes the next player roll 2 dice and keep the lowest.', four: 'It works every time at ceiling 10 or lower, and raises your next ceiling by 2.' },
    trick:  { name: 'Trickery', color: '#f0b93a', two: 'At ceiling 10 or lower, you have a 1 in 10 chance to dodge your turn.', four: 'That chance becomes 1 in 3.' }
  };

  const times = (n) => (n === 1 ? 'Once a round' : n === 2 ? 'Twice a round' : `${n} times a round`);
  const PERKS = {};
  const add = (school, kind, id, name, n, desc, extra) => { PERKS[id] = { id, school, kind, name, n, text: desc, ai: 10, order: 5, ...extra }; };
  // n is [normal, Titanforged]. For active perks it's the uses per round.
  const active = (school, id, name, desc, extra = {}) => add(school, 'active', id, name, extra.n || [1, 2], () => desc, extra);
  const passive = (school, id, name, n, desc) => add(school, 'passive', id, name, n, desc);

  // IDs are persisted in builds, achievements, icons and saved drafts. Keep the
  // original keys when replacing a card, including cards that changed type.
  // HOLY: refuse to die
  passive('holy', 'divine_shield', 'Divine Shield', [1, 2], (n) => `${times(n)}, a 1 rolled at ceiling 6 or higher becomes an 8.`);
  active('holy', 'pw_shield', 'Power Word: Shield', 'Reroll a 1 once on your next roll. Blocked by No saves.', { ai: 5 });
  active('holy', 'lay_on_hands', 'Lay on Hands', 'At ceiling 20 or lower, raise it to 100.', { ai: 3 });
  passive('holy', 'guardian_spirit', 'Guardian Spirit', [1, 3], (n) => `${times(n)}, when you face a ceiling of 4 or lower, roll 2 dice and keep the highest.`);
  passive('holy', 'prayer_mending', 'Prayer of Mending', [2, 4], (n) => `${times(n)}, surviving a ceiling of 6 or lower grants a recharge and raises your next ceiling by 2.`);
  active('holy', 'judgment', 'Judgment', 'The next player rolls 2 dice and keeps the lowest.', { ai: 10 });
  passive('holy', 'retribution', 'Aegis', [1, 2], (n) => `${times(n)}, if a normal roll would keep the lowest, cancel that penalty and give the next player one extra low die.`);
  passive('holy', 'kings', 'Blessing of Kings', [1, 2], (n) => `${times(n)}, survive a roll at the exact maximum to skip your next turn.`);

  // SHADOW: make them pay
  passive('shadow', 'cheat_death', 'Cheat Death', [1, 2], (n) => `${times(n)}, a 1 rolled at ceiling 6 or higher becomes half the ceiling instead.`);
  passive('shadow', 'soulstone', 'Soul Link', [1, 2], (n) => `${times(n)}, when you roll a 1 at ceiling 3 or higher, the next player must roll the same die. If they roll a 1 too, they die instead of you.`);
  passive('shadow', 'vampiric', 'Vampiric Embrace', [1, 2], (n) => `${times(n)}, surviving on an odd number under 20 makes the next player roll 2 dice and keep the lowest.`);
  active('shadow', 'cursed_idol', 'Cursed Idol', 'Double the ceiling now. The ceiling you leave is cut in half.', { ai: 4 });
  passive('shadow', 'curse_agony', 'Curse of Agony', [2, 3], (n) => `Every ceiling the next player faces is ${n} lower.`);
  active('shadow', 'doom', 'Curse of Doom', 'Marks the next player\'s second roll from now. On that roll, a 1, 2 or 3 is death for whoever is rolling.', { ai: 1e9 });
  active('shadow', 'dark_pact', 'Dark Pact', 'Cut the ceiling in half, then recharge all eligible actives.', { ai: 1e9, min: 12, order: 8 });
  active('shadow', 'siphon_soul', 'Siphon Soul', 'Copy one of the next player\'s perks for the rest of the round. If there are no new perks to copy, gain a recharge.', { ai: 1e9, order: 1 });

  // FROST: control the number
  active('frost', 'ice_block', 'Ice Block', 'When your shown roll ceiling is 3 or higher, roll now with no chance of a 1.', { ai: 5, order: 9 });
  passive('frost', 'frost_armor', 'Frost Armor', [3, 4], (n) => `You never face a ceiling below ${n}.`);
  active('frost', 'deep_freeze', 'Split Ice', 'When your shown roll ceiling is 3 or higher, roll once, then keep it or flip to the opposite face. On a d10, a 2 flips to 9.', { ai: 8, order: 9 });
  active('frost', 'blizzard', 'Blizzard', 'At ceiling 5 or higher, opponents roll that die in random order. A 1 is lethal.', { ai: 6 });
  active('frost', 'cold_snap', 'Cold Snap', 'Refill all spent rechargeable actives to their starting uses. Roll 2 dice and keep the highest this turn.', { ai: 10, order: 10 });
  active('frost', 'frostbolt', 'Frostbolt', 'Your ceiling goes up by 2 this turn, and the ceiling you leave is cut in half.', { n: [2, 3], ai: 14 });
  passive('frost', 'winters_chill', 'Winter\'s Chill', [2, 4], (n) => `${times(n)}, rolling the highest number possible makes the next player roll 2 dice and keep the lowest.`);
  passive('frost', 'frozen_orb', 'Frozen Orb', [1, 2], (n) => `${times(n)}, leave the ceiling at 2 to bank +6 for your next roll.`);

  // FIRE: speed everything up
  active('fire', 'bloodlust', 'Bloodlust', 'Double the pot and gain two recharges.', { ai: 1e9, order: 2 });
  active('fire', 'pyroblast', 'Pyroblast', 'At 4 or more, bet on the lower half of your next die. Survive there to leave 2. Roll higher and roll again.', { ai: 30, min: 4 });
  passive('fire', 'ignite', 'Ignite', [3, 6], (n) => `Any ceiling you leave at 10 or lower drops by ${n} more.`);
  active('fire', 'combustion', 'Combustion', 'Flip a coin. Heads, the next player takes your turn at ceiling 2. Tails, you roll at ceiling 2.', { ai: 2, order: 9 });
  passive('fire', 'cauterize', 'Cauterize', [1, 2], (n) => `${times(n)}, when another player survives a ceiling of 5 or lower, the ceiling you face goes up by 6.`);
  active('fire', 'fire_blast', 'Fire Blast', 'Above 8, cut the ceiling to 8 now. Survive your next roll to leave a 2.', { min: 9, ai: 30 });
  active('fire', 'hot_streak', 'Living Bomb', 'Trap the next player if they have an active use left. Casting makes them roll twice. Rolling first defuses it.', { ai: 15, order: 1 });
  passive('fire', 'backdraft', 'Backdraft', [1, 2], (n) => `${times(n)}, using a perk also makes the next player roll 2 dice and keep the lowest.`);

  // NATURE: keep going
  active('nature', 'innervate', 'Innervate', 'Gain two recharges and raise the ceiling by 3.', { ai: 12, order: 2 });
  passive('nature', 'reincarnation', 'Reincarnation', [1, 2], (n) => `${times(n)}, a 1 rolled at ceiling 4 or lower flips a coin. Heads, it becomes a 4.`);
  passive('nature', 'thorns', 'Thorns', [1, 2], (n) => `${times(n)}, surviving on 2, 3, 4 or 5 makes the next player roll 2 dice and keep the lowest, with no saves.`);
  passive('nature', 'mark_wild', 'Mark of the Wild', [2, 4], (n) => `${times(n)}, when one of your passive perks runs out, it works one more time.`);
  passive('nature', 'windfury', 'Windfury', [1, 2], (n) => `${times(n)}, surviving on 10 or lower has a 1 in 2 chance to make the next player roll twice in a row.`);
  active('nature', 'rejuvenation', 'Rejuvenation', 'The next 2 ceilings you face are 3 higher.', { ai: 8 });
  active('nature', 'wild_growth', 'Seed of Life', 'Above 4, bank the ceiling (up to 20). Restore it on your next roll at 4 or less.', { min: 5, ai: 1e9, order: 1 });
  passive('nature', 'eclipse', 'Eclipse', [2, 4], (n) => `${times(n)}, survive on 10 or less. Even: roll an extra die next time and keep the highest. Odd: the next player rolls an extra die and keeps the lowest.`);

  // ARCANE: break the rules
  active('arcane', 'blink', 'Blink', 'Above ceiling 3, cut it in half and skip your turn.', { ai: 14, order: 9 });
  active('arcane', 'counterspell', 'Counterspell', 'The next player can\'t use active perks on their next turn, and rolls 2 dice and keeps the lowest.', { ai: 10 });
  active('arcane', 'polymorph', 'Polymorph', 'The ceiling becomes a random number from 2 to 30.', { ai: 3 });
  passive('arcane', 'arcane_bril', 'Arcane Brilliance', [1, 2], (n) => `Start each round with a recharge. ${times(n)}, using a perk doesn't use it up.`);
  active('arcane', 'far_sight', 'Far Sight', 'See your roll first. Keep it or roll again.', { ai: 6, order: 9 });
  active('arcane', 'time_warp', 'Time Warp', 'Restore the ceiling from before the last roll. Other effects stay.', { ai: 3 });
  active('arcane', 'mirror_image', 'Mirror Image', 'Copy the last active cast, skipping Mirror Image and choice perks. Gain +2 on your next roll.', { ai: 8, order: 4 });
  passive('arcane', 'presence', 'Presence of Mind', [1, 3], (n) => `${times(n)}, using a perk at ceiling 10 or lower lets you roll 2 dice and keep the highest.`);

  // STEEL: win the endgame
  active('steel', 'mortal_strike', 'Mortal Strike', 'The ceiling you leave is 5 lower, and the next player can\'t be saved from a 1.', { ai: 12 });
  passive('steel', 'execute', 'Execute', [1, 2], (n) => `${times(n)}, leaving a ceiling of 4 or lower makes the next player roll 2 dice and keep the lowest.`);
  passive('steel', 'last_stand', 'Last Stand', [1, 2], (n) => `${times(n)}, when you face a ceiling of 3 or lower, it becomes 15.`);
  active('steel', 'battle_shout', 'Battle Shout', 'When your shown roll ceiling is 10 or lower, roll an extra die and keep the highest. The next player rolls an extra die and keeps the lowest.', { ai: 10 });
  passive('steel', 'heroism', 'Heroism', [1, 2], (n) => `${times(n)}, rolling a 2, 3 or 4 lets you roll 2 dice and keep the highest next turn. Win that round for 40% more.`);
  active('steel', 'death_grip', 'Death Grip', 'Roll 2 dice and keep the highest this turn. The ceiling you leave is dragged down to 4.', { ai: 20 });
  active('steel', 'duel', 'Duel', 'Duel the next player on a d20. You win ties. The loser takes this turn. The winner rolls an extra die and keeps the highest next time.', { ai: 4, order: 9 });
  passive('steel', 'enrage', 'Enrage', [2, 3], (n) => `${times(n)}, surviving a ceiling of 3 or lower makes the next player roll twice in a row.`);

  // TRICKERY: cheat
  active('trick', 'vanish', 'Vanish', 'At ceiling 3 or higher, skip your turn without changing the ceiling.', { ai: 4, order: 9 });
  active('trick', 'loaded_bone', 'Loaded Bone Die', 'Roll 2 dice and choose which one counts.', { ai: 8, order: 9 });
  active('trick', 'pick_pocket', 'Pick Pocket', 'Take a use from one of the next player\'s perks and gain a recharge.', { ai: 1e9, order: 1 });
  passive('trick', 'goblin_tax', 'Goblin Tax', [2, 4], (n) => `${times(n)}, when an opponent casts a perk, gain +3 on your next roll. Stacks.`);
  passive('trick', 'shadowstep', 'Shadowstep', [1, 2], (n) => `${times(n)}, surviving on an even number under 20 has a 1 in 2 chance to skip your next turn.`);
  active('trick', 'sap', 'Sap', 'The next player has to roll twice in a row.', { ai: 10 });
  passive('trick', 'evasion', 'Evasion', [5, 3], (n) => `At ceiling 5 or lower, you have a 1 in ${n} chance to dodge your turn.`);
  passive('trick', 'lucky_sevens', 'Lucky Sevens', [3, 5], (n) => `${times(n)}, rolling any number with a 7 in it pays bonus gold and makes the next player roll twice in a row.`);

  // Recharge effects cannot refill one another. Mirror Image can copy them.
  const NO_CHARGE = ['cold_snap', 'dark_pact', 'innervate', 'bloodlust', 'pick_pocket', 'mirror_image', 'siphon_soul', 'deep_freeze', 'battle_shout'];
  NO_CHARGE.forEach((id) => { PERKS[id].noCharge = true; });
  // Passives that only work a set number of times each round.
  Object.values(PERKS).forEach((p) => { p.limited = p.kind === 'passive' && /^(Once|Twice|\d+ times) a round/.test(p.text(p.n[0])); });

  // Some perks only help other perks, so they aren't offered until there's something for them to help.
  const NEEDS_ACTIVE = ['arcane_bril', 'backdraft', 'presence'];
  const NEEDS_CHARGE = ['innervate', 'cold_snap', 'dark_pact', 'bloodlust'];
  const chargeable = (id) => PERKS[id].kind === 'active' && !PERKS[id].noCharge;
  function usefulWith(perks, id) {
    if (NEEDS_ACTIVE.includes(id)) return perks.some((x) => PERKS[x].kind === 'active');
    if (NEEDS_CHARGE.includes(id)) return perks.some(chargeable);
    if (id === 'mark_wild') return perks.some((x) => PERKS[x].limited);
    return true;
  }

  const describe = (id, forged = false) => {
    const p = PERKS[id], n = p.n[forged ? 1 : 0];
    return p.kind === 'active' ? p.text() + (n > 1 ? ` ${n} uses a round.` : '') : p.text(n);
  };

  // Named combos: both perks in one build switch on an extra effect.
  const DUOS = [
    { id: 'bubble_hearth', name: 'Bubble Hearth', perks: ['divine_shield', 'vanish'], desc: 'When Divine Shield saves you, recharge Vanish.' },
    { id: 'twin_fates', name: 'Twin Fates', perks: ['loaded_bone', 'far_sight'], desc: 'Loaded Bone Die rolls 3 dice.' },
    { id: 'loaded_sevens', name: 'Jackpot', perks: ['loaded_bone', 'lucky_sevens'], desc: 'At ceiling 7 or higher, one of your Loaded Bone dice is always a 7.' },
    { id: 'shatter', name: 'Shatter', perks: ['ice_block', 'frostbolt'], desc: 'Ice Block also cuts the ceiling you leave in half.' },
    { id: 'meteor', name: 'Meteor', perks: ['pyroblast', 'combustion'], desc: 'When Combustion lands on tails, you roll at ceiling 6 instead of 2.' },
    { id: 'undying', name: 'Undying', perks: ['reincarnation', 'soulstone'], desc: 'Reincarnation works 3 times out of 4.' },
    { id: 'avatar', name: 'Avatar', perks: ['last_stand', 'enrage'], desc: 'When Last Stand triggers, you also roll 2 dice and keep the highest.' },
    { id: 'grip_agony', name: 'Grip of Agony', perks: ['death_grip', 'curse_agony'], desc: 'Once a round, Death Grip also makes the next player roll 2 dice and keep the lowest.' },
    { id: 'time_loop', name: 'Time Loop', perks: ['time_warp', 'innervate'], desc: 'Innervate fully recharges Time Warp as well.' },
    { id: 'grand_heist', name: 'Grand Heist', perks: ['pick_pocket', 'siphon_soul'], desc: 'Pick Pocket uses up one of their perks completely and recharges all eligible actives.' },
    { id: 'war_cry', name: 'War Cry', perks: ['battle_shout', 'heroism'], desc: 'When Heroism triggers, recharge all eligible actives.' },
    { id: 'baad_company', name: 'Baa-d Company', perks: ['polymorph', 'mirror_image'], desc: 'Polymorph rolls from 15 to 60.' },
    { id: 'death_taxes', name: 'Death and Taxes', perks: ['cheat_death', 'goblin_tax'], desc: 'Cheat Death works from ceiling 4.' },
    { id: 'stormstrike', name: 'Stormstrike', perks: ['windfury', 'mortal_strike'], desc: 'After Mortal Strike, Windfury always works.' },
    { id: 'verdict', name: 'Final Verdict', perks: ['judgment', 'retribution'], desc: 'Aegis reflects two low dice instead of one.' },
    { id: 'firestorm', name: 'Firestorm', perks: ['blizzard', 'backdraft'], desc: 'Blizzard hits with 2 dice. Either 1 kills.' },
    { id: 'overgrowth', name: 'Overgrowth', perks: ['wild_growth', 'rejuvenation'], desc: 'When Seed of Life blooms, your next two rolls get +3 ceiling.' },
    { id: 'doomsday', name: 'Doomsday', perks: ['doom', 'dark_pact'], desc: 'Curse of Doom kills on anything up to 4.' },
    { id: 'smoke_bomb', name: 'Smoke Bomb', perks: ['shadowstep', 'evasion'], desc: 'Shadowstep always works.' },
    { id: 'arcane_power', name: 'Arcane Power', perks: ['presence', 'arcane_bril'], desc: 'Presence of Mind can trigger two extra times a round.' }
  ];

  // --- Solo Gauntlet ---
  const SIGNATURES = {
    Hogger: ['Enrage', 'Once per fight, when Hogger faces a ceiling below 20, he adds a die and keeps the highest.'],
    'The Lich King': ['Frostmourne', 'The first time he dies, he flips a coin. Heads, he rises at ceiling 15 and you act next.'],
    Deathwing: ['Cataclysm', 'Every surviving roll burns 2 more off the ceiling, down to 2. This affects both sides.'],
    "C'Thun": ['Eye Beam', 'Every third roll, a 3 is lethal too. Skipping a turn passes the danger along.'],
    'Yogg-Saron': ['Whispers', 'Every other turn, starting on your second, one active is locked. The lock rotates through your active slots.'],
    Algalon: ['Big Bang', 'After six rolls the ceiling collapses to 2 once. Save a way to raise it or pass the turn.']
  };
  const fight = (room, name) => room.gauntletBoss === name && room.ruleset === 'perks';
  const eyeTurn = (room) => fight(room, "C'Thun") && (room.round.rollCount || 0) % 3 === 2;
  function whisper(room) {
    const turn = room.round.heroTurns || 0;
    const active = perksOf(room.players[0]).filter((id) => PERKS[id].kind === 'active');
    const id = room.round.lockedPerk || (active.length ? active[Math.floor(turn / 2) % active.length] : null);
    return { id, locked: Boolean(turn % 2), next: active.length ? active[(Math.floor(turn / 2) + 1) % active.length] : null };
  }
  function signature(room) {
    const name = room?.gauntletBoss;
    if (!name || !Object.prototype.hasOwnProperty.call(SIGNATURES, name) || !fight(room, name)) return null;
    const [title, description] = SIGNATURES[name];
    const r = room.round, count = r.rollCount || 0;
    let status = description;
    if (name === 'Hogger') status = room.players[1].fx?.enraged ? 'Enrage spent' : 'One extra die for Hogger below 20, once';
    if (name === 'The Lich King') status = r.risen ? 'Resurrection spent' : 'Coin flip to rise at 15 when he dies';
    if (name === 'Deathwing') status = 'Both sides leave 2 less, minimum 2';
    if (name === "C'Thun") status = eyeTurn(room) ? 'A 3 is lethal this roll' : `3 becomes lethal in ${3 - count % 3} rolls`;
    if (name === 'Yogg-Saron') {
      const { id, locked, next } = whisper(room);
      status = !id ? 'No active to lock' : locked && r.turnIndex === 0 ? `${PERKS[id].name} is locked` : `Locks ${PERKS[id].name} next`;
      if (locked && r.turnIndex === 0 && next) status += `, then ${PERKS[next].name}`;
    }
    if (name === 'Algalon') status = count >= 6 ? 'Big Bang spent' : `Ceiling falls to 2 in ${6 - count} roll${count === 5 ? '' : 's'}`;
    return { name, title, description, status };
  }

  // Every run draws one boss per stage and one of that boss's builds. Harder tiers add two bosses each.
  const boss = (name, cls, botTitle, emblem, card, frame, builds) => ({ name, cls, botTitle, emblem, card, frame, builds });
  const STAGES = [
    { wager: 100, bosses: [
      boss('Goldshire Peon', 'warrior', 'the Sleepy', 'axe', 'goldshire', 'common', [[]]),
      boss('Hogger', 'hunter', 'Terror of Elwynn', 'wolf', 'elwynn', 'common', [[]]),
      boss('Barrens Drifter', 'shaman', 'Chat Veteran', 'mug', 'crossroads', 'common', [[]])
    ] },
    { wager: 250, bosses: [
      boss('Innkeeper Allison', 'paladin', 'of Lion\'s Pride', 'hammer', 'scarlet', 'uncommon', [['kings'], ['pw_shield'], ['judgment']]),
      boss('Edwin VanCleef', 'rogue', 'Defias Kingpin', 'daggers', 'duskwood', 'uncommon', [['loaded_bone'], ['evasion'], ['sap']]),
      boss('Captain Cutlass', 'hunter', 'Bloodsail Raider', 'anchor', 'bootybay', 'uncommon', [['duel'], ['execute'], ['pick_pocket']])
    ] },
    { wager: 500, bosses: [
      boss('Millhouse', 'mage', 'Manastorm', 'star', 'dalaran', 'rare', [['polymorph', 'mirror_image'], ['far_sight', 'presence'], ['counterspell', 'blink']]),
      boss('Baron Geddon', 'shaman', 'the Living Bomb', 'flame', 'molten', 'rare', [['pyroblast', 'fire_blast'], ['combustion', 'ignite'], ['backdraft', 'hot_streak']]),
      boss('Archmage Arugal', 'warlock', 'of Shadowfang', 'owl', 'shadowfang', 'rare', [['curse_agony', 'vampiric'], ['doom', 'soulstone'], ['siphon_soul', 'cursed_idol']])
    ] },
    { wager: 1000, bosses: [
      boss('Gallywix', 'rogue', 'Trade Prince', 'crown', 'goblinvault', 'epic', [['goblin_tax', 'loaded_bone', 'pick_pocket'], ['lucky_sevens', 'loaded_bone', 'vanish'], ['shadowstep', 'evasion', 'sap']]),
      boss('Illidan', 'warlock', 'the Betrayer', 'eye', 'blacktemple', 'epic', [['vampiric', 'evasion', 'dark_pact'], ['curse_agony', 'execute', 'cursed_idol'], ['thorns', 'soulstone', 'ignite']]),
      boss('Kel\'Thuzad', 'mage', 'Lord of Naxxramas', 'vial', 'naxxramas', 'epic', [['blizzard', 'frostbolt', 'frost_armor'], ['winters_chill', 'frozen_orb', 'doom'], ['ice_block', 'counterspell', 'deep_freeze']])
    ] },
    { wager: 2500, bosses: [
      boss('The Lich King', 'deathknight', 'Lord of the Scourge', 'frost', 'icecrown', 'legendary', [
        ['death_grip', 'curse_agony', 'frost_armor', 'execute'], ['reincarnation', 'soulstone', 'mortal_strike', 'sap'],
        ['ice_block', 'frostbolt', 'winters_chill', 'blizzard'], ['cheat_death', 'doom', 'dark_pact', 'judgment']
      ])
    ] },
    { wager: 3500, bosses: [
      boss('Onyxia', 'warlock', 'Brood Mother', 'wing', 'tanaris', 'epic', [['pyroblast', 'ignite', 'fire_blast', 'cauterize'], ['backdraft', 'sap', 'combustion', 'hot_streak']]),
      boss('Hakkar', 'shaman', 'the Soulflayer', 'idol', 'zulgurub', 'epic', [['siphon_soul', 'vampiric', 'soulstone', 'curse_agony'], ['thorns', 'wild_growth', 'reincarnation', 'windfury']]),
      boss('Kael\'thas', 'mage', 'the Sun King', 'phoenix', 'silvermoon', 'epic', [['presence', 'arcane_bril', 'pyroblast', 'far_sight'], ['mirror_image', 'polymorph', 'time_warp', 'counterspell']])
    ] },
    { wager: 5000, bosses: [
      boss('Deathwing', 'warrior', 'the Destroyer', 'flame', 'sulfuras', 'legendary', [
        ['pyroblast', 'combustion', 'ignite', 'execute', 'last_stand'], ['death_grip', 'curse_agony', 'execute', 'judgment', 'kings'], ['bloodlust', 'sap', 'mortal_strike', 'windfury', 'vanish']
      ])
    ] },
    { wager: 7500, bosses: [
      boss('C\'Thun', 'priest', 'the Old God', 'eye', 'ahnqiraj', 'legendary', [['doom', 'dark_pact', 'soulstone', 'curse_agony', 'evasion'], ['siphon_soul', 'pick_pocket', 'judgment', 'retribution', 'vampiric']]),
      boss('Archimonde', 'warlock', 'the Defiler', 'skull', 'plaguelands', 'legendary', [['thorns', 'soulstone', 'ignite', 'backdraft', 'sap'], ['divine_shield', 'cheat_death', 'reincarnation', 'curse_agony', 'doom']]),
      boss('Lady Vashj', 'hunter', 'Coilfang Matron', 'bow', 'stranglethorn', 'legendary', [['frostbolt', 'ice_block', 'frost_armor', 'winters_chill', 'sap'], ['loaded_bone', 'far_sight', 'evasion', 'shadowstep', 'vanish']])
    ] },
    { wager: 10000, bosses: [
      boss('Yogg-Saron', 'priest', 'the Beast with a Thousand Maws', 'scarab', 'ulduar', 'legendary', [
        ['doom', 'dark_pact', 'sap', 'curse_agony', 'evasion'], ['soulstone', 'thorns', 'reincarnation', 'siphon_soul', 'judgment'], ['combustion', 'polymorph', 'duel', 'windfury', 'vanish']
      ])
    ] },
    { wager: 15000, bosses: [
      boss('Kil\'jaeden', 'warlock', 'the Deceiver', 'sun', 'emerald', 'legendary', [['backdraft', 'sap', 'pyroblast', 'cauterize', 'curse_agony'], ['mirror_image', 'arcane_bril', 'judgment', 'vanish', 'presence']]),
      boss('Sargeras', 'warrior', 'the Dark Titan', 'helm', 'blacktemple', 'legendary', [['execute', 'enrage', 'last_stand', 'mortal_strike', 'heroism'], ['death_grip', 'execute', 'curse_agony', 'sap', 'kings']])
    ] },
    { wager: 25000, bosses: [
      boss('Algalon', 'deathknight', 'the Observer', 'moon', 'eclipse', 'legendary', [
        ['far_sight', 'presence', 'arcane_bril', 'vanish', 'sap'], ['divine_shield', 'kings', 'reincarnation', 'judgment', 'retribution'],
        ['last_stand', 'enrage', 'execute', 'curse_agony', 'soulstone'], ['ice_block', 'frost_armor', 'frostbolt', 'vanish', 'judgment']
      ])
    ] }
  ];
  // forgeOffer: chance a newly offered perk is already Titanforged. bossForged: Titanforged perks per boss, by stage.
  const TIERS = {
    normal: { name: 'Normal', stages: 5, lives: 1, checkpoint: 0, entry: 0,    chest: 2500,   forgeOffer: 0,    bossForged: [],                                   blurb: '5 bosses. The Lich King waits at the end.' },
    hard:   { name: 'Hard',   stages: 7, lives: 1, checkpoint: 0, entry: 500,  chest: 10000,  forgeOffer: 0.2,  bossForged: [0, 0, 0, 1, 1, 2, 3],                blurb: '7 bosses, ending with Deathwing. Titanforged perks appear.' },
    expert: { name: 'Expert', stages: 9, lives: 1, checkpoint: 0, entry: 2000, chest: 35000,  forgeOffer: 0.35, bossForged: [0, 0, 1, 1, 2, 2, 3, 3, 4],          blurb: '9 bosses, ending with Yogg-Saron. Brutal Titanforged bosses.' },
    titan:  { name: 'Titan',  stages: 11, lives: 1, checkpoint: 0, entry: 5000, chest: 100000, forgeOffer: 0.6, bossForged: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5],    blurb: '11 bosses, ending with Algalon. All his perks are Titanforged.' }
  };
  function rollGauntlet(tier = 'normal', rand = Math.random) {
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const t = TIERS[tier];
    return STAGES.slice(0, t.stages).map((stage, i) => {
      const { builds, ...who } = pick(stage.bosses);
      const perks = pick(builds).slice();
      const order = shuffled(perks, rand);
      return { ...who, wager: stage.wager, perks, forged: order.slice(0, t.bossForged[i] || 0) };
    });
  }

  // Deterministic PRNG (FNV-1a hash -> Mulberry32) so Daily Bounties & Daily Gauntlets match for everyone on the same UTC date.
  function seededRand(seedStr) {
    let h = 2166136261 >>> 0;
    const s = String(seedStr || '0');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return function () {
      h = (h + 0x6D2B79F5) >>> 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DAILY_MODS = [
    { id: 'blood_moon',      name: 'Blood Moon',      desc: 'Every boss starts at ceiling 250 — fast, lethal rounds.' },
    { id: 'arcane_surge',    name: 'Arcane Surge',    desc: 'Your opening drafts are guaranteed Titanforged.' },
    { id: 'high_volatility', name: 'High Volatility', desc: 'Every ceiling left at 10 or lower drops by 1 extra.' },
    { id: 'double_draft',    name: 'Tavern Feast',    desc: 'Start the run with 3 opening perk drafts instead of 2.' },
    { id: 'goblin_bazaar',   name: 'Goblin Bazaar',   desc: 'All 3 draft rerolls per stage are completely free.' },
    { id: 'iron_gauntlet',   name: 'Iron Gauntlet',   desc: 'Zero second chances, but bosses have 1 fewer Titanforged perk.' }
  ];

  // Every modifier comes up once every six days, and never twice in a row.
  function dailyMod(dateStr) {
    const day = Math.floor(Date.parse(`${String(dateStr).slice(0, 10)}T12:00:00Z`) / 86400000);
    const deck = (n) => shuffled(DAILY_MODS, seededRand('deck:' + n));
    const block = Math.floor(day / 6), mods = deck(block);
    if (mods[0] === deck(block - 1)[5]) [mods[0], mods[1]] = [mods[1], mods[0]];
    return mods[day % 6];
  }

  function rollDailyGauntlet(dateStr) {
    const rand = seededRand('daily-gauntlet:' + dateStr);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const mod = dailyMod(dateStr);
    const baseForged = [0, 0, 0, 1, 1, 2, 2];
    const stages = STAGES.slice(0, 7).map((stage, i) => {
      const { builds, ...who } = pick(stage.bosses);
      const perks = pick(builds).slice();
      const order = shuffled(perks, rand);
      const forgedCount = Math.max(0, (baseForged[i] || 0) - (mod.id === 'iron_gauntlet' ? 1 : 0));
      const startMax = mod.id === 'blood_moon' ? 250 : stage.wager * 10;
      return { ...who, wager: stage.wager, startMax, perks, forged: order.slice(0, forgedCount) };
    });
    return {
      date: dateStr,
      mod,
      stages,
      noWager: true,
      lives: mod.id === 'iron_gauntlet' ? 0 : 1,
      checkpoint: 0,
      chest: 7500,
      retryFee: 500,
      forgeOffer: 0.25,
      openingDrafts: mod.id === 'double_draft' ? 3 : 2
    };
  }

  // --- Build helpers ---
  const schoolCount = (perks, school) => perks.filter((id) => PERKS[id] && PERKS[id].school === school).length;
  const duosFor = (perks) => DUOS.filter((d) => d.perks.every((id) => perks.includes(id)));
  const bonusesFor = (perks) => Object.keys(SCHOOLS).map((s) => ({ school: s, count: schoolCount(perks, s) })).filter((x) => x.count >= 2);
  // What adding a perk would switch on, for draft hints.
  function synergyOf(perks, id) {
    const p = PERKS[id];
    const n = schoolCount(perks, p.school) + 1;
    const duos = DUOS.filter((d) => d.perks.includes(id) && d.perks.some((x) => x !== id && perks.includes(x)));
    return { school: p.school, count: n, setBonus: n === 2 ? SCHOOLS[p.school].two : n === 4 ? SCHOOLS[p.school].four : null, duos };
  }
  const shuffled = (list, rand) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Three offers. Once a build has started, one always connects to it. With a full hand on the
  // harder tiers, one offer upgrades a perk you already hold.
  function draftOffers(perks, { rand = Math.random, forged = [], forgeChance = 0, upgrades = false, slots = SLOTS, opponent = null } = {}) {
    const all = shuffled(Object.keys(PERKS), rand), luck = {};
    all.forEach((id) => { luck[id] = rand(); }); // settled before looking at the build, so a seeded draft is the same for everyone
    // Avoid drafting counters into a fight where they cannot trigger.
    const canCast = !opponent || opponent.some((id) => PERKS[id].kind === 'active');
    const canPenalize = !opponent || opponent.some((id) => ['judgment', 'vampiric', 'winters_chill', 'backdraft',
      'execute', 'battle_shout', 'siphon_soul', 'mirror_image', 'retribution', 'thorns', 'counterspell'].includes(id))
      || schoolCount(opponent, 'steel') >= 2 || schoolCount(opponent, 'fire') >= 4
      || duosFor(opponent).some((d) => d.id === 'grip_agony');
    const pool = all.filter((id) => !perks.includes(id) && usefulWith(perks, id)
      && (canCast || !['hot_streak', 'goblin_tax', 'mirror_image', 'pick_pocket', 'counterspell'].includes(id))
      && (canPenalize || id !== 'retribution'));
    const picks = [];
    const plain = perks.filter((id) => !forged.includes(id));
    if (upgrades && perks.length >= slots && plain.length) picks.push({ id: shuffled(plain, rand)[0], forged: true, upgrade: true });
    const linked = perks.length ? pool.find((id) => { const s = synergyOf(perks, id); return s.setBonus || s.duos.length; }) : null;
    const push = (id) => picks.push({ id, forged: luck[id] < forgeChance, upgrade: false });
    if (linked) push(linked);
    for (const id of pool) {
      if (picks.length >= 3) break;
      if (picks.some((x) => PERKS[x.id].school === PERKS[id].school)) continue;
      push(id);
    }
    return shuffled(picks, rand);
  }

  // --- State helpers ---
  // fx holds small per-round numbers: uses left, trigger counts, and one-off effects on the next roll.
  function resetPlayer(p) { p.spentPerks = []; p.fx = {}; p.extra = []; if (!p.forged) p.forged = []; }
  function ready(p) { ['spentPerks', 'extra', 'forged'].forEach((k) => { if (!p[k]) p[k] = []; }); if (!p.fx) p.fx = {}; }
  const perksOf = (p) => (p.perks || []).concat(p.extra || []);
  const nextIndex = (room, i) => (i + 1) % room.players.length;
  const rank = (p, id) => PERKS[id].n[(p.forged || []).includes(id) ? 1 : 0];

  const makeCtx = (room, rng) => { room.players.forEach(ready); return { room, r: room.round, rng, ev: [], gold: [], ach: [] }; };
  const on = (c) => c.room.ruleset === 'perks';
  const has = (c, p, id) => on(c) && perksOf(p).includes(id);
  const duo = (c, p, id) => on(c) && DUOS.find((d) => d.id === id).perks.every((x) => perksOf(p).includes(x));
  const set = (c, p, school, n) => on(c) && schoolCount(perksOf(p), school) >= n;
  const foeOf = (c, p) => c.room.players[nextIndex(c.room, c.room.players.indexOf(p))];
  function once(p, key, limit = 1) { const n = p.fx[key] || 0; if (n >= limit) return false; p.fx[key] = n + 1; return true; }
  // Honor passive bonuses already banked in older saved rounds.
  const limitOf = (p, id) => rank(p, id) + ((p.fx && p.fx['b_' + id]) || 0);
  const passiveLeft = (p, id) => Math.max(0, limitOf(p, id) - ((p.fx && p.fx['t_' + id]) || 0));
  // A passive with a per-round limit. Mark of the Wild gives worn-out ones another go.
  function trigger(c, p, id) {
    if (!has(c, p, id)) return false;
    if (once(p, 't_' + id, limitOf(p, id))) return true;
    if (id !== 'mark_wild' && has(c, p, 'mark_wild') && once(p, 't_mark_wild', rank(p, 'mark_wild'))) { c.ev.push(`Mark of the Wild renews ${PERKS[id].name}.`); return true; }
    return false;
  }

  const usesLeft = (p, id) => { const n = p.fx && p.fx['u_' + id]; return n === undefined ? rank(p, id) : n; };
  function setUses(p, id, n) {
    p.fx['u_' + id] = n;
    p.spentPerks = p.spentPerks.filter((x) => x !== id);
    if (n <= 0) p.spentPerks.push(id);
  }
  const activesOf = (p, except) => perksOf(p).filter((id) => chargeable(id) && id !== except);
  function payGold(c, p, share) {
    if (c.room.noWager) return;
    const amount = Math.max(5, Math.min(1000, Math.round(c.room.wager * share)));
    p.net = (p.net || 0) + amount;
    c.gold.push({ playerId: p.id, amount });
  }
  // Stable slot order breaks ties. Re-evaluate after each use is added.
  function rechargeTarget(p, except = null) {
    let best = null;
    for (const id of activesOf(p, except)) {
      if (usesLeft(p, id) < (best ? usesLeft(p, best) : MAX_USES)) best = id;
    }
    return best;
  }
  function charge(c, p, count = 1, except = null) {
    for (let i = 0; i < count; i++) {
      const id = rechargeTarget(p, except);
      if (!id) return;
      setUses(p, id, usesLeft(p, id) + 1);
      c.ev.push(`${p.name} recharges ${PERKS[id].name} (${usesLeft(p, id)}/${MAX_USES}).`);
    }
  }
  const chargeAll = (c, p, except) => activesOf(p, except).forEach((id) => {
    if (usesLeft(p, id) < MAX_USES) {
      setUses(p, id, usesLeft(p, id) + 1);
      c.ev.push(`${p.name} recharges ${PERKS[id].name}.`);
    }
  });
  const lowDice = (p, n = 1) => { p.fx.low = Math.min(3, (p.fx.low || 0) + n); };
  const highDice = (p, n = 1) => { p.fx.high = Math.min(2, (p.fx.high || 0) + n); };

  function begin(c) {
    if (c.r.begun) return;
    c.r.begun = true;
    if (!on(c)) return;
    c.room.players.forEach((p) => {
      if (has(c, p, 'arcane_bril')) charge(c, p, 1);
      if (set(c, p, 'arcane', 4)) chargeAll(c, p); else if (set(c, p, 'arcane', 2)) charge(c, p);
    });
  }

  // Move to the next player, skipping anyone who has slipped away.
  function passTurn(c) {
    c.passed = true;
    c.room.players.forEach((q) => { q.fx.turn = 0; });
    let i = nextIndex(c.room, c.r.turnIndex);
    for (let k = 0; k < c.room.players.length; k++) {
      const q = c.room.players[i];
      if (!q.fx.slip) break;
      q.fx.slip = 0;
      c.ev.push(`${q.name} slips past the turn.`);
      i = nextIndex(c.room, i);
    }
    c.r.turnIndex = i;
  }

  // Apply pre-roll effects. Forecasts use a private copy of the player state.
  function face(c, p, normal = true) {
    const test = (id) => trigger(c, p, id);
    let max = c.r.currentMax;
    let dice = (p.fx.high || 0) - (p.fx.low || 0);
    if (on(c)) {
      c.room.players.forEach((q) => { if (q !== p && foeOf(c, q) === p && has(c, q, 'curse_agony')) max = Math.max(2, max - rank(q, 'curse_agony')); });
      if (p.fx.selfBump > 0) { max += p.fx.selfBump; p.fx.selfBump = 0; }
      if (p.fx.nextBump > 0) { max += p.fx.nextBump; p.fx.nextBump = 0; }
      if (p.fx.rejuv > 0) { max += 3; p.fx.rejuv -= 1; }
      if (max <= 4 && p.fx.seed && !p.fx.briars) {
        max = p.fx.seed;
        p.fx.seed = 0;
        if (duo(c, p, 'overgrowth')) p.fx.rejuv = 2;
        c.ev.push(`Seed of Life blooms at ${max}!`);
      }
      if (p.fx.cauter > 0) { max += 6; p.fx.cauter = 0; }
      if (has(c, p, 'frost_armor')) max = Math.max(max, rank(p, 'frost_armor'));
      if (max <= 3 && test('last_stand')) {
        max = 15;
        if (duo(c, p, 'avatar')) dice += 1;
        c.ev.push(`Last Stand raises ${p.name}'s ceiling to 15.`); c.stood = true;
      }
      const thaw = set(c, p, 'frost', 4) ? 3 : set(c, p, 'frost', 2) ? 1 : 0;
      if (max <= (thaw > 1 ? 4 : 3) && thaw && once(p, 'set_frost', thaw)) max = thaw > 1 ? 12 : 6;
      if (max <= 5 && set(c, p, 'nature', 4) && once(p, 'set_nature_heal')) max += 5;
      if (max <= 4 && test('guardian_spirit')) dice += 1;
      if (fight(c.room, 'Hogger') && p.id === 'boss' && max < 20 && once(p, 'enraged')) {
        dice += 1;
        c.ev.push('Enrage! Hogger adds a high die.');
      }
      if (normal && dice < 0 && trigger(c, p, 'retribution')) {
        dice = 0;
        c.reflect = true;
        const target = foeOf(c, p);
        lowDice(target, duo(c, p, 'verdict') ? 2 : 1);
        c.ev.push(`Aegis reflects the penalty onto ${target.name}!`);
      }
      if (p.fx.briars) {
        max = Math.min(5, max);
        p.fx.briars = 0;
        c.ev.push('Thorns caps this die at 5.');
      }
      max = Math.min(Math.max(c.r.startMax, c.r.currentMax), max);
    }
    p.fx.high = 0; p.fx.low = 0;
    return { max, dice };
  }

  const doomLine = (c) => (c.r.doomDeep ? 4 : 3);
  // Resolve a card's timing and target before the one-tap cast, including copied spells.
  function actionInfo(id, room, owner) {
    const last = room?.round.lastCast;
    const copy = id === 'mirror_image' && last !== id && !CHOICE.includes(last) && PERKS[last]?.kind === 'active' ? last : null;
    const effect = copy || id;
    const timing = PERKS[id].kind === 'passive' ? 'Passive'
      : CHOICE.includes(effect) ? 'Choose'
      : effect === 'ice_block' ? 'Roll now'
      : ['blink', 'vanish'].includes(effect) ? 'End turn'
      : ['duel', 'combustion'].includes(effect) ? 'May pass'
      : effect === 'blizzard' ? 'Foes roll'
      : effect === 'mirror_image' ? 'Copy' : 'Instant';
    const index = owner && room ? room.players.findIndex((q) => q.id === owner.id) : -1;
    let target = '';
    if (index >= 0 && room.players.length > 1) {
      const next = room.players[nextIndex(room, index)];
      if (effect === 'blizzard') target = room.players.filter((q) => q.id !== owner.id).map((q) => q.name).join(', ');
      else if (['judgment', 'siphon_soul', 'hot_streak', 'combustion', 'counterspell', 'mortal_strike',
        'battle_shout', 'duel', 'pick_pocket', 'sap'].includes(effect)
        || (effect === 'death_grip' && !owner.fx?.grip_agony && duosFor(perksOf(owner)).some((d) => d.id === 'grip_agony'))) target = next.name;
    }
    return { timing, target, copy };
  }

  function protection(c, p, max) {
    if (!on(c)) return {};
    if (p.fx.noSave) return { blocked: true };
    const ready = (id) => has(c, p, id) && (passiveLeft(p, id) > 0 ||
      (has(c, p, 'mark_wild') && passiveLeft(p, 'mark_wild') > 0));
    const guaranteed = max >= (duo(c, p, 'death_taxes') ? 4 : 6) && ready('cheat_death') ? 'Cheat Death'
      : max >= 6 && ready('divine_shield') ? 'Divine Shield' : '';
    const chance = max <= 4 && ready('reincarnation') ? 'Reincarnation'
      : set(c, p, 'holy', 2) && !p.fx.set_holy ? 'Holy'
      : max >= 3 && ready('soulstone') ? 'Soul Link'
      : set(c, p, 'shadow', 2) ? 'Shadow' : '';
    return { guaranteed, chance, reroll: Boolean(p.fx.shield) };
  }

  // What the player about to act is really facing. Reads only, never changes the room.
  function forecast(room) {
    // Consume pre-roll effects on a copy so a single Mark cannot renew two saves.
    const players = room.players.map((q) => ({ ...q, fx: { ...q.fx } }));
    const c = makeCtx({ ...room, players }, () => 2);
    const p = players[room.round.turnIndex];
    if (!p) return { max: room.round.currentMax, dice: 0, deathChance: 1, doom: false };
    const { max, dice } = face(c, p);
    const doom = Boolean(c.r.doom && c.r.doom === (c.r.rollCount || 0) + 1);
    const lethalMax = Math.min(max, doom ? doomLine(c) : 1);
    const marked = eyeTurn(room) && max >= 3 && lethalMax < 3;
    const bad = (lethalMax + Number(marked)) / max;
    const k = 1 + Math.abs(dice);
    const risk = (fraction) => dice >= 0 ? Math.pow(fraction, k) : 1 - Math.pow(1 - fraction, k);
    const shield = on(c) && p.fx.shield && !p.fx.noSave;
    const danger = risk(lethalMax / max) + (marked ? risk(3 / max) - risk(2 / max) : 0);
    return { max, dice, doom, lethalMax, marked, reflect: Boolean(c.reflect), saves: protection(c, p, max), deathChance: danger - (shield ? risk(1 / max) * (1 - bad) : 0) };
  }

  // Short plain-language notes about what's waiting for a player.
  function notes(room, p) {
    if (!p.fx || room.ruleset !== 'perks') return [];
    const out = [];
    if (p.fx.shield && !p.fx.noSave) out.push({ good: true, text: 'Reroll a 1' });
    if (p.fx.bomb) out.push({ good: false, text: 'Cast = extra roll' });
    if (p.fx.briars) out.push({ good: false, text: 'Die capped at 5' });
    if (p.fx.seed) out.push({ good: true, text: `Seed banked: ${p.fx.seed}` });
    if (p.fx.pyro) out.push({ good: false, text: 'Upper half = roll again' });
    if (p.fx.blast) out.push({ good: true, text: 'Leaves 2' });
    const dice = (p.fx.high || 0) - (p.fx.low || 0);
    if (dice) out.push({ good: dice > 0, text: `${1 + Math.abs(dice)} dice, keeps ${dice > 0 ? 'highest' : 'lowest'}` });
    if (p.fx.again > 0) out.push({ good: false, text: p.fx.again > 1 ? 'Rolls 3 times' : 'Rolls twice' });
    if (p.fx.silenced) out.push({ good: false, text: 'Active casts blocked' });
    if (p.fx.noSave) out.push({ good: false, text: 'No saves' });
    // Frozen can still be pending in saves from before Split Ice.
    if (p.fx.frozen) out.push({ good: false, text: 'Frozen' });
    if (p.fx.slip) out.push({ good: true, text: 'Skips next turn' });
    if (p.fx.rejuv > 0) {
      out.push({ good: true, text: `+3 for ${p.fx.rejuv}` });
    }
    const bump = (p.fx.selfBump || 0) + (p.fx.nextBump || 0);
    if (bump > 0) out.push({ good: true, text: `+${bump} ceiling` });
    if (p.fx.cauter > 0) out.push({ good: true, text: '+6 ceiling' });
    return out;
  }

  // --- Rolling ---
  function rollDice(c, max, dice) {
    const all = Array.from({ length: 1 + Math.abs(dice) }, () => c.rng(max));
    const value = dice >= 0 ? Math.max(...all) : Math.min(...all);
    if (dice) c.ev.push(`${all.join(', ')}: keeps the ${dice > 0 ? 'highest' : 'lowest'}, ${value}.`);
    return value;
  }

  function resolveRoll(room, actorId, opts) {
    const { rng, forced = null, safe = false } = opts;
    const r = room.round;
    if (r.finished || room.players.length < 2) return null;
    const p = room.players[r.turnIndex];
    if (!p || p.id !== actorId) return null;
    const c = opts.ctx || makeCtx(room, rng);
    begin(c);
    const foe = foeOf(c, p);

    // Dodging only happens on a plain roll, never after paying for a perk.
    if (on(c) && forced === null && !safe) {
      const dodged = (r.currentMax <= 5 && has(c, p, 'evasion') && rng(rank(p, 'evasion')) === 1)
        || (r.currentMax <= 10 && set(c, p, 'trick', 2) && rng(set(c, p, 'trick', 4) ? 3 : 10) === 1);
      if (dodged) {
        r.active = true;
        p.fx.silenced = 0;
        c.ev.push(`${p.name} dodges the turn.`);
        passTurn(c);
        return finishAction(c, p, { nonRoll: true, value: r.currentMax, max: r.currentMax });
      }
    }

    if (on(c) && p.fx.bomb) {
      p.fx.bomb = 0;
      c.ev.push(`${p.name} defuses Living Bomb.`);
    }
    const faced = r.currentMax;
    const opening = !r.rollCount;
    const { max, dice } = face(c, p, forced === null && !safe);
    let value = forced !== null ? Math.max(1, Math.min(max, forced)) : safe ? rng(Math.max(1, max - 1)) + 1 : rollDice(c, max, dice);
    if (safe) value = Math.min(value, Math.max(2, max));
    if (on(c) && p.fx.shield) {
      p.fx.shield = 0;
      if (value === 1 && !p.fx.noSave) {
        value = rng(max);
        c.ev.push(`Power Word: Shield rerolls 1 into ${value}.`);
      }
    }
    const doomed = r.doom && r.doom === (r.rollCount || 0) + 1;
    let dead = value === 1;
    if (eyeTurn(room) && value === 3) { dead = true; c.ev.push("Eye Beam! C'Thun marked 3."); }
    if (doomed) {
      r.doom = 0;
      if (value <= doomLine(c)) { dead = true; c.ev.push(`Curse of Doom! ${value} is death.`); } else c.ev.push('Curse of Doom passes.');
    }

    let saved = false, victim = p;
    const rescue = (v, text) => { value = Math.min(v, Math.max(2, r.startMax)); dead = false; saved = true; c.ev.push(text); };
    if (dead && on(c) && !p.fx.noSave) {
      if (max >= (duo(c, p, 'death_taxes') ? 4 : 6) && trigger(c, p, 'cheat_death')) rescue(Math.ceil(max / 2), `${p.name} cheats death and lands on ${Math.ceil(max / 2)}.`);
      else if (max >= 6 && trigger(c, p, 'divine_shield')) {
        rescue(8, `Divine Shield saves ${p.name} at 8.`);
        if (duo(c, p, 'bubble_hearth') && usesLeft(p, 'vanish') < MAX_USES) setUses(p, 'vanish', usesLeft(p, 'vanish') + 1);
      } else if (max <= 4 && trigger(c, p, 'reincarnation')) {
        if (duo(c, p, 'undying') ? rng(4) > 1 : rng(2) === 1) rescue(4, `Heads! ${p.name} reincarnates at 4.`); else c.ev.push('Tails. Reincarnation fails.');
      }
      if (dead && set(c, p, 'holy', 2) && once(p, 'set_holy') && rng(20) <= (set(c, p, 'holy', 4) ? 8 : 5)) rescue(5, `The Light saves ${p.name} at 5.`);
      if (dead && max >= 3 && trigger(c, p, 'soulstone')) {
        const linked = rng(max);
        c.ev.push(`Soul Link: ${foe.name} rolls ${linked}.`);
        if (linked === 1) victim = foe;
      }
      if (dead && victim === p && set(c, p, 'shadow', 2) && rng(20) <= (set(c, p, 'shadow', 4) ? 4 : 2)) { victim = foe; c.ev.push(`The shadows take ${foe.name} instead!`); }
    }
    p.fx.noSave = 0;

    r.active = true;
    r.rollCount = (r.rollCount || 0) + 1;
    r.prevMax = faced;
    const roll = { value, max, savedByPerk: saved || (dead && victim !== p), isOpeningRoll: opening, dead };
    if (dead) {
      die(c, victim);
      roll.dead = Boolean(r.finished);
      return finishAction(c, p, roll);
    }

    let left = value;
    if (on(c)) {
      if (p.fx.pyro) {
        p.fx.pyro = 0;
        if (value * 2 <= max) {
          p.fx.blast = 1;
          c.ev.push('Pyroblast hits! Leave 2.');
        } else {
          p.fx.again = Math.min(2, (p.fx.again || 0) + 1);
          c.ev.push('Pyroblast misses! Roll again.');
        }
      }
      left = ceilingLeft(c, p, value, faced);
      afterSurvive(c, p, foe, max, value, left);
    }
    r.currentMax = left;
    p.fx.silenced = 0;
    if (p.fx.again > 0) { p.fx.again -= 1; p.fx.turn = 0; c.ev.push(`${p.name} has to roll again.`); } else passTurn(c);
    return finishAction(c, p, roll);
  }

  // Everything that changes the number a player leaves behind.
  function ceilingLeft(c, p, value, faced) {
    const f = p.fx;
    let v = value;
    // Finish effects armed by older saves before the perk replacements.
    if (f.frozen) { f.frozen = 0; v = Math.max(v, faced); }
    if (f.quarter) { v = Math.ceil(v / Math.pow(4, f.quarter)); f.quarter = 0; }
    if (f.half) { v = Math.ceil(v / Math.pow(2, f.half)); f.half = 0; }
    if (f.minus) { v -= f.minus; f.minus = 0; }
    if (f.blast) { f.blast = 0; v = 2; }
    if (f.grip) { f.grip = 0; v = Math.min(v, 4); }
    if (v <= 10 && has(c, p, 'ignite')) v -= rank(p, 'ignite');
    if (v <= 10 && set(c, p, 'fire', 2)) { v -= 2; if (set(c, p, 'fire', 4) && once(p, 'set_fire')) lowDice(foeOf(c, p), 2); }
    if (fight(c.room, 'Deathwing')) v -= 2;
    if (fight(c.room, 'Algalon') && c.r.rollCount === 6) {
      v = 2;
      c.ev.push('Big Bang! The ceiling collapses to 2.');
    }
    if (c.room.dailyMod === 'high_volatility' && v <= 10) v -= 1;
    v = Math.max(2, v);
    if (v !== value) c.ev.push(`The ceiling ${v < value ? 'drops' : 'stays'} at ${v}.`.replace('drops at', 'drops to'));
    return v;
  }

  function afterSurvive(c, p, foe, max, value, left) {
    const { r, rng } = c;
    if (p.fx.strike) { p.fx.strike = 0; foe.fx.noSave = 1; }
    if (value < 20 && value % 2 === 1 && trigger(c, p, 'vampiric')) { lowDice(foe); c.ach.push({ playerId: p.id, id: 'blessed_roll' }); }
    if (value < 20 && value % 2 === 0 && trigger(c, p, 'shadowstep')) {
      if (duo(c, p, 'smoke_bomb') || rng(2) === 1) p.fx.slip = 1;
      c.ach.push({ playerId: p.id, id: 'blessed_roll' });
    }
    if (max <= 6 && trigger(c, p, 'prayer_mending')) { charge(c, p); p.fx.nextBump = (p.fx.nextBump || 0) + 2; }
    if (value >= 2 && value <= 5 && !foe.fx.noSave && trigger(c, p, 'thorns')) {
      foe.fx.noSave = 1;
      lowDice(foe);
      c.ev.push(`Thorns! ${foe.name} rolls an extra low die with no saves.`);
    }
    if (value <= 10 && trigger(c, p, 'eclipse')) {
      if (value % 2) { lowDice(foe); c.ev.push(`Eclipse! ${foe.name} gets an extra die and keeps the lowest.`); }
      else { highDice(p); c.ev.push(`Eclipse! ${p.name} gets an extra die and keeps the highest.`); }
    }
    if (value === max && !p.fx.slip && trigger(c, p, 'kings')) {
      p.fx.slip = 1;
      c.ev.push(`Blessing of Kings! ${p.name} skips the next turn.`);
    }
    if (String(value).includes('7') && trigger(c, p, 'lucky_sevens')) { payGold(c, p, 0.25); foe.fx.again = Math.min(2, (foe.fx.again || 0) + 1); c.ev.push(`Lucky Sevens! ${foe.name} has to roll twice.`); }
    if (left === 2 && trigger(c, p, 'frozen_orb')) {
      p.fx.nextBump = (p.fx.nextBump || 0) + 6;
      c.ev.push(`Frozen Orb! ${p.name} banks +6 for the next roll.`);
    }
    if (value === max && trigger(c, p, 'winters_chill')) lowDice(foe);
    if (value <= 10 && trigger(c, p, 'windfury')) {
      if (rng(2) === 1 || (p.fx.storm && duo(c, p, 'stormstrike'))) { foe.fx.again = Math.min(2, (foe.fx.again || 0) + 1); c.ev.push(`Windfury! ${foe.name} has to roll twice.`); }
    }
    p.fx.storm = 0;
    if (left <= 4 && trigger(c, p, 'execute')) lowDice(foe);
    if (max <= 3 && trigger(c, p, 'enrage')) { foe.fx.again = Math.min(2, (foe.fx.again || 0) + 1); c.ev.push(`${p.name} is enraged! ${foe.name} has to roll twice.`); }
    if (set(c, p, 'steel', 4) && max <= 10) { lowDice(foe); p.fx.nextBump = (p.fx.nextBump || 0) + 2; }
    else if (max <= 3 && set(c, p, 'steel', 2) && once(p, 'set_steel')) lowDice(foe);
    if (value >= 2 && value <= 4 && trigger(c, p, 'heroism')) {
      highDice(p);
      if (duo(c, p, 'war_cry')) chargeAll(c, p);
      if (!r.heroismIds) r.heroismIds = [];
      if (!r.heroismIds.includes(p.id)) r.heroismIds.push(p.id);
      c.ev.push(`Heroism! ${p.name} plays for 40% more.`);
    }
    if (c.stood || (max <= 5 && has(c, p, 'thorns'))) c.ach.push({ playerId: p.id, id: 'grit_thorns' });
    if (max <= 5) c.room.players.forEach((q) => { if (q !== p && trigger(c, q, 'cauterize')) q.fx.cauter = 1; });
  }

  // What each winner collects and what the loser pays.
  function payouts(room, loser) {
    const r = room.round;
    const winners = room.players.filter((x) => x.id !== loser.id);
    if (room.noWager) return { loss: 0, refund: 0, wins: winners.map((w) => ({ id: w.id, amount: 0 })) };
    const stake = Math.round(room.wager * (r.potBonusMult || 1));
    return {
      loss: stake * winners.length, refund: 0,
      wins: winners.map((w) => {
        let bonus = 0;
        if ((r.heroismIds || []).includes(w.id)) bonus += 0.4;
        return { id: w.id, amount: stake + Math.round(stake * bonus) };
      })
    };
  }
  function die(c, loser) {
    const { room, r } = c;
    if (fight(room, 'The Lich King') && loser.id === 'boss' && !r.risen && c.rng(2) === 1) {
      r.risen = true;
      r.currentMax = Math.min(15, r.startMax);
      r.prevMax = 0;
      r.turnIndex = 0;
      room.players.forEach((q) => { q.fx.turn = 0; });
      loser.fx.again = loser.fx.silenced = 0;
      c.ev.push(`Heads! The Lich King rises at ${r.currentMax}. You act next.`);
      return;
    }
    r.finished = true;
    r.currentMax = 1;
    r.loserId = loser.id;
    const pay = payouts(room, loser);
    const bank = (x, d) => { x.net = (x.net || 0) + d; if (Number.isFinite(x.bank)) x.bank = Math.max(0, x.bank + d); };
    bank(loser, -pay.loss);
    pay.wins.forEach((w) => bank(room.players.find((x) => x.id === w.id), w.amount));
    r.winnerIds = pay.wins.map((w) => w.id);
  }

  function finishAction(c, p, roll) {
    const r = c.r;
    if (fight(c.room, 'Yogg-Saron') && p.id === 'hero' && (c.passed || !roll.nonRoll)) {
      r.heroTurns = (r.heroTurns || 0) + 1;
      r.lockedPerk = null;
      if (r.heroTurns % 2) r.lockedPerk = whisper(c.room).id;
    }
    r.rollSeq = (r.rollSeq || 0) + 1;
    r.lastRoll = {
      seq: r.rollSeq, playerId: p.id, name: p.name, cls: p.cls, nonRoll: false, dead: false, ...roll,
      perkEvent: c.ev.length ? c.ev.join(' ') : null, goldPayouts: c.gold, achTriggers: c.ach
    };
    return r.lastRoll;
  }

  // --- Casting ---
  // These perks act on the next die, not on the unmodified table ceiling.
  const usesForecastCap = (id) => id === 'battle_shout' || id === 'ice_block' || id === 'deep_freeze';
  function checkCastRule(room, p, id) {
    const r = room.round;
    const max = r.currentMax, top = max >= r.startMax;
    const castCap = usesForecastCap(id) ? forecast(room).max : max;
    if (id === 'hot_streak') {
      const foe = room.players[nextIndex(room, r.turnIndex)];
      if (foe.fx?.bomb) return 'Already armed';
      if (!perksOf(foe).some((x) => PERKS[x].kind === 'active' && usesLeft(foe, x))) return 'No active target';
    }
    if (id === 'wild_growth' && p.fx?.seed) return 'Seed planted';
    if (id === 'wild_growth' && max <= 4) return '5 or more';
    if (id === 'pyroblast' && p.fx?.pyro) return 'Bet placed';
    if (id === 'pyroblast' && forecast(room).max < 4) return '4 or more';
    if (['ice_block', 'deep_freeze'].includes(id) && castCap < 3) return '3 or more';
    if (id === 'blizzard' && max < 5) return '5 or more';
    if (id === 'lay_on_hands' && max > 20) return '20 or less';
    if (id === 'bloodlust' && (r.potBonusMult || 1) >= 2) return 'Pot is max';
    if (id === 'blink' && max <= 3) return '4 or more';
    if (id === 'vanish' && max < 3) return '3 or more';
    if (id === 'lay_on_hands' && top) return 'At the top';
    if (id === 'pw_shield' && p.fx?.shield) return 'Shield ready';
    if (id === 'fire_blast' && p.fx?.blast) return 'Blast ready';
    if (id === 'fire_blast' && max <= 8) return '9 or more';
    if (id === 'battle_shout' && castCap > 10) return '10 or less';
    if (id === 'dark_pact' && max < 4) return '4 or more';
    if (id === 'time_warp' && !(r.prevMax > max)) return 'No roll yet';
    if (id === 'doom' && r.doom) return 'Doom is set';
    if (id === 'cold_snap' && !(p.spentPerks || []).some((x) => !PERKS[x].noCharge)) return 'None used';
    if (['innervate', 'dark_pact'].includes(id) && !rechargeTarget(p)) return 'Nothing to recharge';
    return null;
  }

  function availability(room, p, id) {
    const def = PERKS[id];
    if (!room || !p || !def || room.ruleset !== 'perks') return { usable: false, label: '' };
    const no = (label) => ({ usable: false, label });
    if (def.kind !== 'active') return no(!def.limited ? 'Passive' : passiveLeft(p, id) <= 0 ? 'Used' : `${passiveLeft(p, id)} left`);
    const left = usesLeft(p, id);
    if (left <= 0) return no('Used');
    const r = room.round;
    const label = left > 1 ? `x${left}` : 'Ready';
    if (r.finished || room.players.length < 2 || !room.players[r.turnIndex] || room.players[r.turnIndex].id !== p.id) return no(label);
    if (p.fx && p.fx.silenced) return no('Blocked');
    if (fight(room, 'Yogg-Saron') && p.id === 'hero') {
      const lock = whisper(room);
      if (lock.locked && lock.id === id) return no('Locked');
    }
    if (p.fx && p.fx.turn >= (room.perTurn || PER_TURN)) return no('Next turn');
    if (id === 'mirror_image') {
      if (!r.lastCast || r.lastCast === 'mirror_image' || PERKS[r.lastCast]?.kind !== 'active' || CHOICE.includes(r.lastCast)) return no('Nothing to copy');
      const blocked = checkCastRule(room, p, r.lastCast);
      if (blocked) return no(blocked);
      return { usable: true, label };
    }
    const blocked = checkCastRule(room, p, id);
    if (blocked) return no(blocked);
    return { usable: true, label };
  }

  function spend(c, p, id) {
    const r = c.r;
    p.fx.turn = (p.fx.turn || 0) + 1;
    if (p.fx.bomb) {
      p.fx.bomb = 0;
      p.fx.again = Math.min(2, (p.fx.again || 0) + 1);
      c.ev.push(`Living Bomb explodes! ${p.name} owes an extra roll.`);
    }
    const free = trigger(c, p, 'arcane_bril');
    if (free) c.ev.push(`Arcane Brilliance keeps ${PERKS[id].name}.`);
    else setUses(p, id, usesLeft(p, id) - 1);
    if (usesLeft(p, id) <= 0 && !PERKS[id].noCharge && set(c, p, 'nature', 2) && once(p, 'set_nature', set(c, p, 'nature', 4) ? 3 : 1)) setUses(p, id, 1);
    if (set(c, p, 'arcane', 4) && once(p, 'set_arcane_high')) highDice(p);
    const foe = foeOf(c, p);
    if (trigger(c, p, 'backdraft')) lowDice(foe);
    if (r.currentMax <= 10 && !p.fx.high && (trigger(c, p, 'presence') || (duo(c, p, 'arcane_power') && once(p, 'arcane_power', 2)))) highDice(p);
    c.room.players.forEach((q) => {
      if (q === p) return;
      if (trigger(c, q, 'goblin_tax')) {
        q.fx.nextBump = (q.fx.nextBump || 0) + 3;
        c.ev.push(`Goblin Tax! ${q.name} banks +3 for the next roll.`);
      }
    });
  }

  const CHOICE = ['loaded_bone', 'far_sight', 'deep_freeze'];
  // Host generates the entire choice, including the opposite face.
  function choiceDice(room, id, rng) {
    const p = room.players[room.round.turnIndex];
    const { max } = forecast(room);
    if (id === 'deep_freeze') {
      const roll = rng(max);
      return { max, dice: [roll, max + 1 - roll] };
    }
    if (id === 'far_sight') return { max, dice: [rng(max)] };
    const mine = perksOf(p), both = (name) => DUOS.find((d) => d.id === name).perks.every((x) => mine.includes(x));
    const dice = Array.from({ length: both('twin_fates') ? 3 : 2 }, () => rng(max));
    if (max >= 7 && both('loaded_sevens')) dice[0] = 7;
    return { max, dice };
  }
  function castWithChoice(room, actorId, id, value, rng) {
    const p = room.players[room.round.turnIndex];
    if (!p || p.id !== actorId || !CHOICE.includes(id) || !perksOf(p).includes(id) || !availability(room, p, id).usable) return null;
    const c = makeCtx(room, rng);
    begin(c);
    c.ev.push(`${p.name} uses ${PERKS[id].name}.`);
    spend(c, p, id);
    p.fx.high = 0;
    return resolveRoll(room, actorId, { rng, forced: value, ctx: c });
  }

  function castPerk(room, actorId, id, opts) {
    const { rng } = opts;
    const p = room.players[room.round.turnIndex];
    if (!p || p.id !== actorId || CHOICE.includes(id) || !perksOf(p).includes(id) || !availability(room, p, id).usable) return null;
    const c = makeCtx(room, rng);
    const r = room.round;
    begin(c);
    r.active = true;
    c.ev.push(`${p.name} uses ${PERKS[id].name}.`);
    spend(c, p, id);
    let effect = id;
    if (id === 'mirror_image') { p.fx.selfBump = (p.fx.selfBump || 0) + 2; effect = r.lastCast; c.ev.push(`It copies ${PERKS[effect].name}.`); } else r.lastCast = id;
    if (effect === 'ice_block') {
      if (duo(c, p, 'shatter')) p.fx.half = (p.fx.half || 0) + 1;
      return resolveRoll(room, actorId, { rng, safe: true, ctx: c });
    }
    apply(c, p, foeOf(c, p), effect, id);
    return finishAction(c, p, { nonRoll: true, value: r.currentMax, max: r.currentMax, dead: r.finished });
  }

  function apply(c, p, foe, id, used) {
    const { r, rng, room } = c;
    const ceiling = (n) => { r.currentMax = Math.max(2, Math.min(Math.max(r.startMax, r.currentMax), n)); c.ev.push(`The ceiling is now ${r.currentMax.toLocaleString('en-US')}.`); };
    switch (id) {
      case 'pw_shield': p.fx.shield = 1; break;
      case 'battle_shout': highDice(p); lowDice(foe); break;
      case 'lay_on_hands': ceiling(Math.max(100, r.currentMax)); break;
      case 'wild_growth': p.fx.seed = Math.min(20, r.currentMax); c.ev.push(`Seed of Life banks ${p.fx.seed}.`); break;
      case 'polymorph': ceiling(duo(c, p, 'baad_company') ? 14 + rng(46) : 1 + rng(29)); break;
      case 'time_warp': if (r.prevMax > r.currentMax) ceiling(r.prevMax); r.prevMax = 0; break;
      case 'cursed_idol': ceiling(r.currentMax * 2); p.fx.half = (p.fx.half || 0) + 1; break;
      case 'judgment': lowDice(foe); break;
      case 'doom': r.doom = (r.rollCount || 0) + room.players.length + 2; r.doomDeep = duo(c, p, 'doomsday'); break;
      case 'dark_pact': ceiling(Math.ceil(r.currentMax / 2)); chargeAll(c, p, used); break;
      case 'siphon_soul': {
        const theirs = perksOf(foe);
        if (!theirs.length) { charge(c, p, 1, used); break; }
        const fresh = theirs.filter((x) => !perksOf(p).includes(x));
        if (!fresh.length) { charge(c, p, 1, used); break; }
        const take = fresh[rng(fresh.length) - 1];
        p.extra.push(take);
        c.ev.push(`${p.name} copies ${PERKS[take].name}.`);
        break;
      }
      case 'hot_streak': foe.fx.bomb = 1; c.ev.push(`${foe.name} can roll to defuse Living Bomb.`); break;
      case 'blizzard': {
        const dice = duo(c, p, 'firestorm') ? 2 : 1, size = r.currentMax;
        const targets = room.players.filter((q) => q !== p);
        // The first lethal roll still settles the round, but seat order must not decide who rolls first.
        for (let i = targets.length - 1; i > 0; i--) {
          const j = rng(i + 1) - 1;
          [targets[i], targets[j]] = [targets[j], targets[i]];
        }
        for (const q of targets) {
          if (r.finished) break;
          const hits = Array.from({ length: dice }, () => rng(size));
          c.ev.push(`${q.name} rolls ${hits.join(' and ')} in the storm.`);
          if (hits.includes(1)) { c.ev.push(`The Blizzard kills ${q.name}!`); die(c, q); }
        }
        break;
      }
      case 'cold_snap': p.spentPerks.filter((x) => !PERKS[x].noCharge).forEach((x) => setUses(p, x, rank(p, x))); highDice(p); break;
      case 'frostbolt': p.fx.selfBump = (p.fx.selfBump || 0) + 2; p.fx.half = (p.fx.half || 0) + 1; break;
      case 'pyroblast': p.fx.pyro = 1; break;
      case 'fire_blast': ceiling(8); p.fx.blast = 1; break;
      case 'bloodlust': r.potBonusMult = 2; charge(c, p, 2, used); break;
      case 'combustion': {
        const heads = rng(2) === 1;
        c.ev.push(heads ? 'Heads!' : 'Tails.');
        ceiling(heads ? 2 : duo(c, p, 'meteor') ? 6 : 2);
        if (heads) passTurn(c);
        break;
      }
      case 'innervate': {
        ceiling(r.currentMax + 3);
        charge(c, p, 2, used);
        if (duo(c, p, 'time_loop')) setUses(p, 'time_warp', MAX_USES);
        break;
      }
      case 'rejuvenation': p.fx.rejuv = 2; break;
      case 'blink': ceiling(Math.ceil(r.currentMax / 2)); passTurn(c); break;
      case 'counterspell': foe.fx.silenced = 1; lowDice(foe); break;
      case 'mortal_strike': p.fx.minus = (p.fx.minus || 0) + 5; p.fx.strike = 1; p.fx.storm = 1; break;
      case 'death_grip': highDice(p); p.fx.grip = 1; if (duo(c, p, 'grip_agony') && once(p, 'grip_agony')) lowDice(foe); break;
      case 'duel': {
        const a = rng(20), b = rng(20);
        c.ev.push(`${p.name} rolls ${a}, ${foe.name} rolls ${b}.`);
        const winner = a >= b ? p : foe;
        highDice(winner);
        c.ev.push(`${winner.name} wins${a === b ? ' on a tie' : ''} and gains an extra high die.`);
        if (winner === p) { c.ev.push(`${foe.name} takes the turn.`); passTurn(c); }
        else c.ev.push(`${p.name} still has to roll.`);
        break;
      }
      case 'vanish': passTurn(c); break;
      case 'pick_pocket': {
        const list = perksOf(foe).filter((x) => PERKS[x].kind === 'active' && usesLeft(foe, x) > 0);
        if (list.length) { const x = list[rng(list.length) - 1]; setUses(foe, x, duo(c, p, 'grand_heist') ? 0 : usesLeft(foe, x) - 1); c.ev.push(`${foe.name} loses a use of ${PERKS[x].name}.`); }
        if (duo(c, p, 'grand_heist')) chargeAll(c, p, used); else charge(c, p, 1, used);
        break;
      }
      case 'sap': foe.fx.again = Math.min(2, (foe.fx.again || 0) + 1); break;
      default: break;
    }
  }

  // --- Computer player (bosses and the balance simulator) ---
  function chooseCast(room, p, limits) {
    if (room.ruleset !== 'perks') return null;
    const max = room.round.currentMax;
    const facing = forecast(room).max;
    const ok = (id) => {
      const def = PERKS[id];
      if (def.kind !== 'active' || !availability(room, p, id).usable) return false;
      const limit = limits && limits[id] !== undefined ? limits[id] : def.ai;
      const castCap = usesForecastCap(id) ? facing : max;
      if (castCap > limit || (def.min && castCap < def.min)) return false;
      if (limit <= 4 && facing > limit + 1) return false; // already safe enough
      const f = p.fx || {}, foe = room.players[nextIndex(room, room.round.turnIndex)];
      if (id === 'mirror_image') { const last = room.round.lastCast; return last !== 'mirror_image' && max <= Math.min(8, PERKS[last].ai) && !(PERKS[last].min > max); }
      if (['frostbolt', 'pyroblast', 'death_grip'].includes(id) && (f.blast || f.half || f.quarter || f.grip || (f.minus || 0) >= 8)) return false;
      if (id === 'counterspell' && !perksOf(foe).some((x) => PERKS[x].kind === 'active' && usesLeft(foe, x))) return false;
      if (f.bomb && facing > 4) return false;
      if (id === 'sap' && foe.fx && foe.fx.again) return false;
      return true;
    };
    return perksOf(p).filter(ok).sort((a, b) => PERKS[a].order - PERKS[b].order)[0] || null;
  }

  // One computer action: a perk or a roll.
  function aiStep(room, rng, limits) {
    const p = room.players[room.round.turnIndex];
    const id = chooseCast(room, p, limits);
    if (CHOICE.includes(id)) {
      const { lethalMax, marked } = forecast(room);
      const lethal = (v) => v <= lethalMax || (marked && v === 3);
      const { max, dice } = choiceDice(room, id, rng);
      let pick;
      if (id === 'far_sight') pick = lethal(dice[0]) ? rng(max) : dice[0];
      else { const safe = dice.filter((v) => !lethal(v)); pick = safe.length ? Math.min(...safe) : dice[0]; }
      return castWithChoice(room, p.id, id, pick, rng);
    }
    if (id) return castPerk(room, p.id, id, { rng });
    return resolveRoll(room, p.id, { rng });
  }

  return {
    SLOTS, PER_TURN, SCHOOLS, PERKS, DUOS, STAGES, TIERS, DAILY_MODS,
    seededRand, rollGauntlet, rollDailyGauntlet, describe, schoolCount, duosFor, bonusesFor, synergyOf, draftOffers, usefulWith,
    resetPlayer, perksOf, notes, forecast, signature, actionInfo, availability, usesLeft, rechargeTarget, MAX_USES, CHOICE, choiceDice,
    resolveRoll, castPerk, castWithChoice, payouts, nextIndex, aiStep, chooseCast
  };
});
