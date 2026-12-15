// Azeroth Tavern — 33 Painted Calling Cards, 34 Metallic RPG Emblems, 38 Prestige Titles, 36 Achievements
window.DR_CATALOG = (() => {
  'use strict';

  const ASSET_ROOT = window.location.pathname.includes('/preview/') ? '../assets' : 'assets';
  const cardImg = (id) => `${ASSET_ROOT}/cards/${id}.webp`;
  const embImg = (id) => `${ASSET_ROOT}/emblems/${id}.webp`;

  const WOW_CLASSES = {
    warrior:     { label: 'Warrior',      color: '#D4A877', light: '#8B5A2B' },
    mage:        { label: 'Mage',         color: '#4DD0F2', light: '#0E7490' },
    rogue:       { label: 'Rogue',        color: '#FFF468', light: '#9A7B0A' },
    priest:      { label: 'Priest',       color: '#F5F5F5', light: '#57534E' },
    warlock:     { label: 'Warlock',      color: '#BCA6F7', light: '#6D4EA3' },
    hunter:      { label: 'Hunter',       color: '#B5DF7D', light: '#3F7D20' },
    paladin:     { label: 'Paladin',      color: '#F799C4', light: '#B53872' },
    shaman:      { label: 'Shaman',       color: '#57B0FF', light: '#0056B3' },
    druid:       { label: 'Druid',        color: '#FF8A24', light: '#C25900' },
    deathknight: { label: 'Death Knight', color: '#F5566F', light: '#A81730' }
  };

  // 32 Painted CoD-Style Horizontal Calling Cards (6 Starters + 26 Unlockables + 1-of-1 Playtester)
  const CALLING_CARDS = {
    goldshire:     { id: 'goldshire',     name: 'Goldshire Hearth',    rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('goldshire') },
    ironforge:     { id: 'ironforge',     name: 'Ironforge Anvil',     rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('ironforge') },
    elwynn:        { id: 'elwynn',        name: 'Elwynn Canopy',       rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('elwynn') },
    crossroads:    { id: 'crossroads',    name: 'Barrens Dusk',        rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('crossroads') },
    stormwind:     { id: 'stormwind',     name: 'Stormwind Keep',      rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('stormwind') },
    orgrimmar:     { id: 'orgrimmar',     name: 'Orgrimmar Gates',     rarity: 'common',    starter: true,  hint: 'Starter calling card',            img: cardImg('orgrimmar') },
    scarlet:       { id: 'scarlet',       name: 'Scarlet Crusade',     rarity: 'uncommon',  starter: false, hint: 'Unlock: First Blood',             img: cardImg('scarlet') },
    duskwood:      { id: 'duskwood',      name: 'Duskwood Lantern',    rarity: 'uncommon',  starter: false, hint: 'Unlock: Tavern Regular',          img: cardImg('duskwood') },
    tanaris:       { id: 'tanaris',       name: 'Tanaris Dunes',       rarity: 'uncommon',  starter: false, hint: 'Unlock: Lucky Streak',            img: cardImg('tanaris') },
    grizzly:       { id: 'grizzly',       name: 'Grizzly Timber',      rarity: 'uncommon',  starter: false, hint: 'Unlock: Opener\'s Edge',          img: cardImg('grizzly') },
    bootybay:      { id: 'bootybay',      name: 'Booty Bay Harbor',    rarity: 'uncommon',  starter: false, hint: 'Unlock: Cutpurse',                img: cardImg('bootybay') },
    stranglethorn: { id: 'stranglethorn', name: 'Stranglethorn Mist',  rarity: 'uncommon',  starter: false, hint: 'Unlock: Jungle Survivor',         img: cardImg('stranglethorn') },
    dalaran:       { id: 'dalaran',       name: 'Arcane Dalaran',      rarity: 'rare',      starter: false, hint: 'Unlock: Spellweaver',             img: cardImg('dalaran') },
    shadowfang:    { id: 'shadowfang',    name: 'Shadowfang Moon',     rarity: 'rare',      starter: false, hint: 'Unlock: Dancing with Death',      img: cardImg('shadowfang') },
    nagrand:       { id: 'nagrand',       name: 'Nagrand Skies',       rarity: 'rare',      starter: false, hint: 'Unlock: Against All Odds',        img: cardImg('nagrand') },
    winterspring:  { id: 'winterspring',  name: 'Winterspring Aurora', rarity: 'rare',      starter: false, hint: 'Unlock: Ice Cold',                img: cardImg('winterspring') },
    silvermoon:    { id: 'silvermoon',    name: 'Silvermoon Spire',    rarity: 'rare',      starter: false, hint: 'Unlock: High Roller',             img: cardImg('silvermoon') },
    plaguelands:   { id: 'plaguelands',   name: 'Plaguelands Blight',  rarity: 'rare',      starter: false, hint: 'Unlock: Grit & Thorns',           img: cardImg('plaguelands') },
    zulgurub:      { id: 'zulgurub',      name: 'Zul\'Gurub Totem',    rarity: 'rare',      starter: false, hint: 'Unlock: Blessed Roll',            img: cardImg('zulgurub') },
    shattrath:     { id: 'shattrath',     name: 'Shattrath Light',     rarity: 'rare',      starter: false, hint: 'Unlock: Blessed Roll',            img: cardImg('shattrath') },
    molten:        { id: 'molten',        name: 'Molten Core',         rarity: 'epic',      starter: false, hint: 'Unlock: Collector',               img: cardImg('molten') },
    blacktemple:   { id: 'blacktemple',   name: 'Black Temple',        rarity: 'epic',      starter: false, hint: 'Unlock: Curse of the 1',          img: cardImg('blacktemple') },
    karazhan:      { id: 'karazhan',      name: 'Karazhan Spire',      rarity: 'epic',      starter: false, hint: 'Unlock: Master of Perks',         img: cardImg('karazhan') },
    ulduar:        { id: 'ulduar',        name: 'Ulduar Titan Forge',  rarity: 'epic',      starter: false, hint: 'Unlock: Titan\'s Patience',       img: cardImg('ulduar') },
    naxxramas:     { id: 'naxxramas',     name: 'Naxxramas Dread',     rarity: 'epic',      starter: false, hint: 'Unlock: Bubble Hearth',           img: cardImg('naxxramas') },
    emerald:       { id: 'emerald',       name: 'Emerald Dream',       rarity: 'epic',      starter: false, hint: 'Unlock: Nature\'s Refresh',       img: cardImg('emerald') },
    ahnqiraj:      { id: 'ahnqiraj',      name: 'Ahn\'Qiraj Obelisk',  rarity: 'epic',      starter: false, hint: 'Unlock: Hat Trick',               img: cardImg('ahnqiraj') },
    darkmoon:      { id: 'darkmoon',      name: 'Darkmoon Faire',      rarity: 'epic',      starter: false, hint: 'Unlock: Trickster',               img: cardImg('darkmoon') },
    icecrown:      { id: 'icecrown',      name: 'Icecrown Citadel',    rarity: 'legendary', starter: false, hint: 'Unlock: Gauntlet Conqueror',      img: cardImg('icecrown') },
    goblinvault:   { id: 'goblinvault',   name: 'Goblin Vault',        rarity: 'legendary', starter: false, hint: 'Unlock: High Stakes (1,000g+)',   img: cardImg('goblinvault') },
    sulfuras:      { id: 'sulfuras',      name: 'Sulfuras Forged',     rarity: 'legendary', starter: false, hint: 'Unlock: Tavern Legend',           img: cardImg('sulfuras') },
    eclipse:       { id: 'eclipse',       name: 'Azeroth Eclipse',     rarity: 'legendary', starter: false, hint: 'Unlock: Grand Collector (15 Ach)',img: cardImg('eclipse') },
    playtester:    { id: 'playtester',    name: 'Playtester\'s Die',   rarity: 'legendary', starter: false, exclusive: true, hint: '1-of-1 · Private claim code', img: cardImg('playtester') }
  };

  // 32 Painted Metallic Warcraft-Style RPG Emblems (8 Starters + 24 Unlockables + 1-of-1 Playtester and Creator)
  const EMBLEMS = {
    die:       { name: 'Tavern Die',     starter: true,  img: embImg('die') },
    axe:       { name: 'Battleaxe',      starter: true,  img: embImg('axe') },
    star:      { name: 'Arcane Star',    starter: true,  img: embImg('star') },
    shield:    { name: 'Iron Shield',    starter: true,  img: embImg('shield') },
    bow:       { name: 'Ranger Bow',     starter: true,  img: embImg('bow') },
    coin:      { name: 'Gold Sovereign', starter: true,  img: embImg('coin') },
    hearth:    { name: 'Hearthstone',    starter: true,  img: embImg('hearth') },
    mug:       { name: 'Tavern Mug',     starter: true,  img: embImg('mug') },
    skull:     { name: 'Death Skull',    starter: false, hint: 'Dancing with Death',  img: embImg('skull') },
    crown:     { name: 'Trade Crown',    starter: false, hint: 'High Roller',         img: embImg('crown') },
    eye:       { name: 'Fel Eye',        starter: false, hint: 'Curse of the 1',      img: embImg('eye') },
    wing:      { name: 'Dragon Wing',    starter: false, hint: 'Tavern Regular',      img: embImg('wing') },
    phoenix:   { name: 'Phoenix Crest',  starter: false, hint: 'Collector',           img: embImg('phoenix') },
    frost:     { name: 'Runeblade',      starter: false, hint: 'Gauntlet Conqueror',  img: embImg('frost') },
    bomb:      { name: 'Goblin Bomb',    starter: false, hint: 'High Stakes',         img: embImg('bomb') },
    helm:      { name: 'Dominion Helm',  starter: false, hint: 'Hand of A\'dal',      img: embImg('helm') },
    lion:      { name: 'Lion Crest',     starter: false, hint: 'First Blood',         img: embImg('lion') },
    wolf:      { name: 'Frostwolf Fang', starter: false, hint: 'Lucky Streak',        img: embImg('wolf') },
    moon:      { name: 'Elune Crescent', starter: false, hint: 'Nature\'s Refresh',   img: embImg('moon') },
    sun:       { name: 'Sunwell Sigil',  starter: false, hint: 'Blessed Roll',        img: embImg('sun') },
    bolt:      { name: 'Storm Strike',   starter: false, hint: 'Opener\'s Edge',      img: embImg('bolt') },
    vial:      { name: 'Poison Vial',    starter: false, hint: 'Cutpurse',            img: embImg('vial') },
    hourglass: { name: 'Bronze Sands',   starter: false, hint: 'Titan\'s Patience',   img: embImg('hourglass') },
    anchor:    { name: 'Bloodsail Hook', starter: false, hint: 'Jungle Survivor',     img: embImg('anchor') },
    anvil:     { name: 'Titan Anvil',    starter: false, hint: 'Arena Regular',       img: embImg('anvil') },
    thorn:     { name: 'Bramble Rose',   starter: false, hint: 'Grit & Thorns',       img: embImg('thorn') },
    daggers:   { name: 'Twin Daggers',   starter: false, hint: 'Silent Assassin',     img: embImg('daggers') },
    hammer:    { name: 'Light Hammer',   starter: false, hint: 'Emergency Save',      img: embImg('hammer') },
    owl:       { name: 'Arcane Owl',     starter: false, hint: 'Spellweaver',         img: embImg('owl') },
    scarab:    { name: 'Qiraji Scarab',  starter: false, hint: 'Hat Trick',           img: embImg('scarab') },
    idol:      { name: 'Cursed Idol',    starter: false, hint: 'Trickster',           img: embImg('idol') },
    flame:     { name: 'Ragnaros Flame', starter: false, hint: 'Grand Collector',     img: embImg('flame') },
    playtester: { name: 'Prismatic Die',  starter: false, exclusive: true, hint: '1-of-1 · Private claim code', img: embImg('playtester') },
    creator:   { name: 'Titan Forge',    starter: false, exclusive: true, hint: '1-of-1 · Creator of Deathroll', img: embImg('creator') }
  };

  // 38 Prestige WoW-Style Name Titles with Rarity Styling & Banner Labels
  const TITLES = [
    { id: 'none',       label: 'No Title',                 rarity: 'common',    format: (n) => n,                                    starter: true,  hint: 'Default' },
    { id: 'bold',       label: 'the Bold',                 rarity: 'uncommon',  format: (n) => `${n} the Bold`,                      starter: false, hint: 'First Blood' },
    { id: 'tactician',  label: 'the Tactician',            rarity: 'uncommon',  format: (n) => `${n} the Tactician`,                 starter: false, hint: 'Roguelike Victor' },
    { id: 'brewmaster', label: 'Brewmaster of Goldshire',  rarity: 'uncommon',  format: (n) => `Brewmaster ${n}`,                    starter: false, hint: 'Tavern Regular (5 rounds)' },
    { id: 'seeker',     label: 'the Seeker',               rarity: 'uncommon',  format: (n) => `${n} the Seeker`,                    starter: false, hint: 'All-Seeing Eye' },
    { id: 'doors',      label: 'Death\'s Door',            rarity: 'rare',      format: (n) => `${n}, Death's Door`,                 starter: false, hint: 'Dancing with Death' },
    { id: 'tycoon',     label: 'Goblin Tycoon',            rarity: 'rare',      format: (n) => `${n}, Goblin Tycoon`,                starter: false, hint: 'High Roller (500g+)' },
    { id: 'admiral',    label: 'Bloodsail Admiral',        rarity: 'rare',      format: (n) => `Bloodsail Admiral ${n}`,             starter: false, hint: 'Cutpurse (Pick Pocket)' },
    { id: 'archmage',   label: 'Archmage of the Kirin',    rarity: 'rare',      format: (n) => `Archmage ${n}`,                      starter: false, hint: 'Spellweaver' },
    { id: 'crusader',   label: 'Argent Crusader',          rarity: 'rare',      format: (n) => `Crusader ${n}`,                      starter: false, hint: 'Emergency Save' },
    { id: 'gladiator',  label: 'Gladiator',                rarity: 'rare',      format: (n) => `Gladiator ${n}`,                     starter: false, hint: 'Arena Regular (5 wins)' },
    { id: 'patient',    label: 'the Patient',              rarity: 'rare',      format: (n) => `${n} the Patient`,                   starter: false, hint: 'Titan\'s Patience (8+ roll win)' },
    { id: 'cursed',     label: 'the Cursed',               rarity: 'rare',      format: (n) => `${n} the Cursed`,                    starter: false, hint: 'Curse of the 1' },
    { id: 'flameward',  label: 'Flame Warden',             rarity: 'rare',      format: (n) => `Flame Warden ${n}`,                  starter: false, hint: 'Fury of the Horde' },
    { id: 'loremaster', label: 'Loremaster',               rarity: 'rare',      format: (n) => `Loremaster ${n}`,                    starter: false, hint: 'Collector (5 achievements)' },
    { id: 'highlord',   label: 'Highlord',                 rarity: 'epic',      format: (n) => `Highlord ${n}`,                      starter: false, hint: 'Reach Level 3' },
    { id: 'bane',       label: 'Bane of the 1',            rarity: 'epic',      format: (n) => `${n}, Bane of the 1`,                starter: false, hint: 'Against All Odds' },
    { id: 'unbroken',   label: 'the Unbroken',             rarity: 'epic',      format: (n) => `${n} the Unbroken`,                  starter: false, hint: 'Hat Trick (3 streak)' },
    { id: 'dreadlord',  label: 'Dreadlord',                rarity: 'epic',      format: (n) => `Dreadlord ${n}`,                     starter: false, hint: 'Bubble Hearth' },
    { id: 'warlord',    label: 'High Warlord',             rarity: 'epic',      format: (n) => `High Warlord ${n}`,                  starter: false, hint: '10 total deathroll wins' },
    { id: 'undying',    label: 'the Undying',              rarity: 'epic',      format: (n) => `${n} the Undying`,                   starter: false, hint: 'Ice Cold (Ice Block win)' },
    { id: 'starcaller', label: 'Starcaller',               rarity: 'epic',      format: (n) => `Starcaller ${n}`,                    starter: false, hint: 'Master of Perks (10 casts)' },
    { id: 'astral',     label: 'the Astral Walker',        rarity: 'epic',      format: (n) => `${n} the Astral Walker`,             starter: false, hint: 'Trickster (Polymorph / Cursed Idol)' },
    { id: 'twilight',   label: 'Twilight Vanquisher',      rarity: 'epic',      format: (n) => `Twilight Vanquisher ${n}`,           starter: false, hint: 'Silent Assassin (Counterspell win)' },
    { id: 'kingslayer', label: 'the Bloodthirsty',         rarity: 'epic',      format: (n) => `${n} the Bloodthirsty`,              starter: false, hint: 'Beat a Stage 4 or 5 Gauntlet boss' },
    { id: 'insane',     label: 'the Insane',               rarity: 'legendary', format: (n) => `${n} the Insane`,                    starter: false, hint: 'High Stakes (1,000g+)' },
    { id: 'marshal',    label: 'Bane of the Fallen King',  rarity: 'legendary', format: (n) => `${n}, Bane of the Fallen King`,      starter: false, hint: 'Gauntlet Conqueror' },
    { id: 'adal',       label: 'Hand of A\'dal',           rarity: 'legendary', format: (n) => `${n}, Hand of A'dal`,                starter: false, hint: 'Earn 250+ achievement pts' },
    { id: 'legend',     label: 'the Light of Dawn',        rarity: 'legendary', format: (n) => `${n}, the Light of Dawn`,            starter: false, hint: 'Tavern Legend' },
    { id: 'herald',     label: 'Herald of the Titans',     rarity: 'legendary', format: (n) => `${n}, Herald of the Titans`,         starter: false, hint: 'Reach Level 5' },
    { id: 'scarablord', label: 'Scarab Lord',              rarity: 'legendary', format: (n) => `Scarab Lord ${n}`,                   starter: false, hint: '5-win streak' },
    { id: 'immortal',   label: 'Death\'s Demise',          rarity: 'legendary', format: (n) => `${n}, Death's Demise`,               starter: false, hint: 'Grand Collector (15 achievements)' },
    { id: 'purist',     label: 'the Purist',               rarity: 'legendary', format: (n) => `${n} the Purist`,                    starter: false, hint: 'No Perks Needed' },
    { id: 'destroyer',  label: 'Destroyer\'s End',         rarity: 'epic',      format: (n) => `${n}, Destroyer's End`,              starter: false, hint: 'Clear the Hard Gauntlet' },
    { id: 'sanity',     label: 'Keeper of Sanity',         rarity: 'legendary', format: (n) => `${n}, Keeper of Sanity`,             starter: false, hint: 'Clear the Expert Gauntlet' },
    { id: 'celestial',  label: 'Celestial Defender',       rarity: 'legendary', format: (n) => `${n}, Celestial Defender`,           starter: false, hint: 'Clear the Titan Gauntlet' },
    { id: 'playtester', label: 'the Playtester',           rarity: 'legendary', format: (n) => `${n} the Playtester`,                starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'creator',    label: 'Titan Architect',          rarity: 'legendary', format: (n) => `Titan Architect ${n}`,               starter: false, exclusive: true, hint: '1-of-1 · Creator of Deathroll' }
  ];

  const FRAMES = [
    { id: 'common',    name: 'Iron Slate',     rarity: 'Common',    starter: true,  hint: 'Starter frame' },
    { id: 'uncommon',  name: 'Emerald Edge',   rarity: 'Uncommon',  starter: false, hint: 'First Blood' },
    { id: 'rare',      name: 'Sapphire Crest', rarity: 'Rare',      starter: false, hint: 'Against All Odds' },
    { id: 'epic',      name: 'Azeroth Epic',   rarity: 'Epic',      starter: false, hint: 'Bubble Hearth' },
    { id: 'legendary', name: 'Sulfuras Gold',  rarity: 'Legendary', starter: false, hint: 'Tavern Legend' }
  ];

  // 36 Achievements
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
    { id: 'warlord_wins',     name: 'Seasoned Warlord',   pts: 40, desc: 'Win 10 total deathrolls.',                             reward: 'Title: High Warlord',                                   unlocks: { titles: ['warlord'] } },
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
    { id: 'openers_edge',     name: 'Opener\'s Edge',     pts: 15, desc: 'Cast a perk before the opening roll and win that round.', reward: 'Grizzly Timber Card · Storm Strike',              unlocks: { cards: ['grizzly'], emblems: ['bolt'] } },
    { id: 'grit_thorns',      name: 'Grit & Thorns',      pts: 20, desc: 'Survive a ceiling ≤ 5 roll with Thorns or Last Stand.',reward: 'Plaguelands Card · Bramble Rose',                       unlocks: { cards: ['plaguelands'], emblems: ['thorn'] } },
    { id: 'jungle_survivor',  name: 'Jungle Survivor',    pts: 20, desc: 'Win a 3-player deathroll (Online or Local).',          reward: 'Stranglethorn Card · Bloodsail Hook',                   unlocks: { cards: ['stranglethorn'], emblems: ['anchor'] } },
    { id: 'blessed_roll',     name: 'Blessed Roll',       pts: 20, desc: 'Trigger Shadowstep or Vampiric Embrace.',              reward: 'Shattrath & Zul\'Gurub Cards · Sunwell Sigil',          unlocks: { cards: ['shattrath', 'zulgurub'], emblems: ['sun'] } },
    { id: 'collector',        name: 'Tavern Collector',   pts: 30, desc: 'Unlock 5 other achievements.',                         reward: 'Title: Loremaster · Molten Core Card · Phoenix',        unlocks: { titles: ['loremaster'], cards: ['molten'], emblems: ['phoenix'] } },
    { id: 'tavern_legend',    name: 'Tavern Legend',      pts: 50, desc: 'Win Double or Nothing, or beat the 3rd Gauntlet boss.',   reward: 'Title: the Light of Dawn · Sulfuras Card & Gold Frame', unlocks: { titles: ['legend'], cards: ['sulfuras'], frames: ['legendary'] } },
    { id: 'gauntlet_king',    name: 'Gauntlet Conqueror', pts: 60, desc: 'Defeat The Lich King (Solo Gauntlet Stage 5).',        reward: 'Title: Bane of the Fallen King · Icecrown · Runeblade', unlocks: { titles: ['marshal'], cards: ['icecrown'], emblems: ['frost'] } },
    { id: 'no_perks',         name: 'No Perks Needed',    pts: 75, desc: 'Beat the first 5 Gauntlet bosses without drafting a single perk.', reward: 'Title: the Purist · 2,500g', gold: 2500, later: true, unlocks: { titles: ['purist'] } },
    { id: 'clear_hard',       name: 'The Cataclysm Ends', pts: 60, desc: 'Clear the Hard Gauntlet by beating Deathwing.',       reward: 'Title: Destroyer\'s End · 5,000g', gold: 5000, later: true, unlocks: { titles: ['destroyer'] } },
    { id: 'clear_expert',     name: 'Still Sane',         pts: 80, desc: 'Clear the Expert Gauntlet by beating Yogg-Saron.',   reward: 'Title: Keeper of Sanity · 10,000g', gold: 10000, later: true, unlocks: { titles: ['sanity'] } },
    { id: 'clear_titan',      name: 'Reply-Code Omega',   pts: 100, desc: 'Clear the Titan Gauntlet by beating Algalon.',      reward: 'Title: Celestial Defender · 25,000g', gold: 25000, later: true, unlocks: { titles: ['celestial'] } }
  ];

  return { WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS };
})();
