// Azeroth Tavern — character cosmetics and achievements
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

  // Calling cards, including private claim sets
  const CALLING_CARDS = {
    // Starters (6)
    goldshire:     { id: 'goldshire',     name: 'Tavern Oak',      rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('goldshire') },
    ironforge:     { id: 'ironforge',     name: 'Ironforge Plate',       rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('ironforge') },
    elwynn:        { id: 'elwynn',        name: 'Elwynn Canopy',         rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('elwynn') },
    crossroads:    { id: 'crossroads',    name: 'Barrens Red Clay',          rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('crossroads') },
    stormwind:     { id: 'stormwind',     name: 'Stormwind Stonework',        rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('stormwind') },
    orgrimmar:     { id: 'orgrimmar',     name: 'Orgrimmar Hide',       rarity: 'common',    starter: true,  hint: 'Starter background',                            img: cardImg('orgrimmar') },

    // Uncommon (8)
    scarlet:       { id: 'scarlet',       name: 'Scarlet Crusade',       rarity: 'uncommon',  starter: false, hint: 'Unlock: Seasoned Gambler (10 wins)',            img: cardImg('scarlet') },
    duskwood:      { id: 'duskwood',      name: 'Duskwood Lantern',      rarity: 'uncommon',  starter: false, hint: 'Unlock: Tavern Regular (25 rounds)',            img: cardImg('duskwood') },
    tanaris:       { id: 'tanaris',       name: 'Tanaris Dunes',         rarity: 'uncommon',  starter: false, hint: 'Unlock: Hat Trick (3-win streak)',              img: cardImg('tanaris') },
    grizzly:       { id: 'grizzly',       name: 'Grizzly Timber',        rarity: 'uncommon',  starter: false, hint: 'Unlock: Opener\'s Edge (5 opener wins)',        img: cardImg('grizzly') },
    bootybay:      { id: 'bootybay',      name: 'Booty Bay Mooring',      rarity: 'uncommon',  starter: false, price: 4000,  hint: 'Gold Shop · 4,000g',                    img: cardImg('bootybay') },
    stranglethorn: { id: 'stranglethorn', name: 'Stranglethorn Idol',    rarity: 'uncommon',  starter: false, hint: 'Unlock: Jungle Survivor (5 3P wins)',           img: cardImg('stranglethorn') },
    lights_hope:   { id: 'lights_hope',   name: 'Light\'s Hope Sunburst',  rarity: 'uncommon',  starter: false, price: 3500,  hint: 'Gold Shop · 3,500g',                    banner: { bg: 'linear-gradient(115deg,#18140d 0%,#3a2c14 55%,#7a5a1e 100%)', accent: '#f6d26e', icon: 'divine_shield' } },
    undermine:     { id: 'undermine',     name: 'Undermine Gauge',      rarity: 'uncommon',  starter: false, price: 6000,  hint: 'Gold Shop · 6,000g',                    banner: { bg: 'linear-gradient(115deg,#14170f 0%,#26351a 55%,#5b6d1e 100%)', accent: '#f0c43a', icon: 'goblin_tax' } },

    // Rare (13)
    dalaran:       { id: 'dalaran',       name: 'Arcane Dalaran',        rarity: 'rare',      starter: false, hint: 'Unlock: Spellweaver (25 perks cast)',           img: cardImg('dalaran') },
    shadowfang:    { id: 'shadowfang',    name: 'Shadowfang Moon',       rarity: 'rare',      starter: false, hint: 'Unlock: Dancing with Death (5 clutch 2s)',      img: cardImg('shadowfang') },
    nagrand:       { id: 'nagrand',       name: 'Nagrand Skies',         rarity: 'rare',      starter: false, hint: 'Unlock: Against All Odds (15 low survivals)',   img: cardImg('nagrand') },
    winterspring:  { id: 'winterspring',  name: 'Winterspring Aurora',   rarity: 'rare',      starter: false, hint: 'Unlock: Master of Frost (4+ Frost clear)',      img: cardImg('winterspring') },
    silvermoon:    { id: 'silvermoon',    name: 'Silvermoon Spire',      rarity: 'rare',      starter: false, price: 12000, hint: 'Gold Shop · 12,000g',                   img: cardImg('silvermoon') },
    plaguelands:   { id: 'plaguelands',   name: 'Plaguelands Blight',    rarity: 'rare',      starter: false, hint: 'Unlock: Boss Hunter (15 bosses slain)',         img: cardImg('plaguelands') },
    zulgurub:      { id: 'zulgurub',      name: 'Zul\'Gurub Serpent Altar',      rarity: 'rare',      starter: false, hint: 'Unlock: Master of Nature (4+ Nature clear)',    img: cardImg('zulgurub') },
    shattrath:     { id: 'shattrath',     name: 'Shattrath Light',       rarity: 'rare',      starter: false, hint: 'Unlock: Master of Light (4+ Holy clear)',       img: cardImg('shattrath') },
    jadesanctuary: { id: 'jadesanctuary', name: 'Jade Serpent Temple',   rarity: 'rare',      starter: false, price: 18000, hint: 'Gold Shop · 18,000g',                   img: cardImg('jadesanctuary') },
    frostfire:     { id: 'frostfire',     name: 'Frostfire Ridge',       rarity: 'rare',      starter: false, price: 15000, hint: 'Gold Shop · 15,000g',                   banner: { bg: 'linear-gradient(115deg,#0f1722 0%,#1f3a59 52%,#7a3216 100%)', accent: '#7cc8f5', icon: 'frostbolt' } },
    shadowmoon:    { id: 'shadowmoon',    name: 'Shadowmoon Eclipse',    rarity: 'rare',      starter: false, hint: 'Unlock: Master of Shadow (4+ Shadow clear)',    banner: { bg: 'linear-gradient(115deg,#120d1c 0%,#2c194d 55%,#4f247d 100%)', accent: '#c084fc', icon: 'doom' } },
    nexus:         { id: 'nexus',         name: 'The Arcane Nexus',      rarity: 'rare',      starter: false, hint: 'Unlock: Master of Arcane (4+ Arcane clear)',    banner: { bg: 'linear-gradient(115deg,#0e1326 0%,#261f5c 52%,#6e2e8a 100%)', accent: '#e09eff', icon: 'arcane_bril' } },
    wrathgate:     { id: 'wrathgate',     name: 'Angrathar Wrathgate',   rarity: 'rare',      starter: false, hint: 'Unlock: Master of Steel (4+ Steel clear)',      banner: { bg: 'linear-gradient(115deg,#151517 0%,#352a26 54%,#6b3828 100%)', accent: '#e2c598', icon: 'mortal_strike' } },

    // Epic (14)
    molten:        { id: 'molten',        name: 'Molten Core',           rarity: 'epic',      starter: false, hint: 'Unlock: The Cataclysm Ends (Clear Hard)',        img: cardImg('molten') },
    blacktemple:   { id: 'blacktemple',   name: 'Black Temple',          rarity: 'epic',      starter: false, hint: 'Unlock: Seasoned Challenger (5 Gauntlet clears)',   img: cardImg('blacktemple') },
    karazhan:      { id: 'karazhan',      name: 'Karazhan Spire',        rarity: 'epic',      starter: false, hint: 'Unlock: Spellmaster (100 perks cast)',          img: cardImg('karazhan') },
    ulduar:        { id: 'ulduar',        name: 'Ulduar Titan Forge',    rarity: 'epic',      starter: false, hint: 'Unlock: Veteran Gambler (50 total wins)',       img: cardImg('ulduar') },
    naxxramas:     { id: 'naxxramas',     name: 'Naxxramas Dread',       rarity: 'epic',      starter: false, hint: 'Unlock: Defying Death (10 perk saves)',         img: cardImg('naxxramas') },
    emerald:       { id: 'emerald',       name: 'Emerald Dream',         rarity: 'epic',      starter: false, hint: 'Unlock: Tavern Veteran (100 rounds played)',    img: cardImg('emerald') },
    ahnqiraj:      { id: 'ahnqiraj',      name: 'Ahn\'Qiraj Gate',    rarity: 'epic',      starter: false, hint: 'Unlock: Unstoppable Five (5-win streak)',       img: cardImg('ahnqiraj') },
    darkmoon:      { id: 'darkmoon',      name: 'Darkmoon Faire',        rarity: 'epic',      starter: false, price: 35000, hint: 'Gold Shop · 35,000g',                   img: cardImg('darkmoon') },
    nighthold:     { id: 'nighthold',     name: 'Suramar Nighthold',     rarity: 'epic',      starter: false, price: 45000, hint: 'Gold Shop · 45,000g',                   img: cardImg('nighthold') },
    blackrock:     { id: 'blackrock',     name: 'Blackrock Foundry',     rarity: 'epic',      starter: false, price: 40000, hint: 'Gold Shop · 40,000g',                   img: cardImg('blackrock') },
    bloodcastle:   { id: 'bloodcastle',   name: 'Castle of the Blood Moon', rarity: 'epic',   starter: false, hint: 'Unlock: Arena Champion (25 PvP wins)',          img: cardImg('bloodcastle') },
    nightmare:     { id: 'nightmare',     name: 'Emerald Nightmare',     rarity: 'epic',      starter: false, hint: 'Unlock: Boss Executioner (50 bosses slain)',    img: cardImg('nightmare') },
    firelands:     { id: 'firelands',     name: 'Sulfuron Firelands',    rarity: 'epic',      starter: false, price: 50000, hint: 'Gold Shop · 50,000g',                   banner: { bg: 'linear-gradient(115deg,#1c0e0a 0%,#5e1e0d 55%,#c44914 100%)', accent: '#ff9642', icon: 'pyroblast' } },
    nordrassil:    { id: 'nordrassil',    name: 'Nordrassil World Tree', rarity: 'epic',      starter: false, hint: 'Unlock: Daily Devotion (5 Daily clears)',    banner: { bg: 'linear-gradient(115deg,#0d1a14 0%,#1d4a34 55%,#448a4c 100%)', accent: '#86efac', icon: 'wild_growth' } },

    // Legendary (11)
    icecrown:      { id: 'icecrown',      name: 'Icecrown Citadel',      rarity: 'legendary', starter: false, hint: 'Unlock: Bane of the Lich King (10 Lich King kills)',     img: cardImg('icecrown') },
    goblinvault:   { id: 'goblinvault',   name: 'Goblin Vault',          rarity: 'legendary', starter: false, hint: 'Unlock: Dragon\'s Hoard (350,000g earned)',       img: cardImg('goblinvault') },
    sulfuras:      { id: 'sulfuras',      name: 'Sulfuras Forged',       rarity: 'legendary', starter: false, hint: 'Unlock: Centurion (100 total wins)',            img: cardImg('sulfuras') },
    eclipse:       { id: 'eclipse',       name: 'Azeroth Eclipse',       rarity: 'legendary', starter: false, hint: 'Unlock: Grand Collector (30 achievements)',     img: cardImg('eclipse') },
    feltomb:       { id: 'feltomb',       name: 'Tomb of Sargeras',      rarity: 'legendary', starter: false, price: 85000, hint: 'Gold Shop · 85,000g',                   img: cardImg('feltomb') },
    sunwell:       { id: 'sunwell',       name: 'Sunwell Plateau',       rarity: 'legendary', starter: false, price: 110000, hint: 'Gold Shop · 110,000g',                 img: cardImg('sunwell') },
    frozenthrone:  { id: 'frozenthrone',  name: 'The Frozen Throne',     rarity: 'legendary', starter: false, hint: 'Unlock: Still Sane (Clear Expert)',      img: cardImg('frozenthrone') },
    obsidian:      { id: 'obsidian',      name: 'Obsidian Dragon Sanctum', rarity: 'legendary', starter: false, price: 35000, reqAch: 'clear_hard', hint: 'Vendor · Clear Hard + 35,000g', img: cardImg('obsidian') },
    thunderisle:   { id: 'thunderisle',   name: 'Throne of Thunder',     rarity: 'legendary', starter: false, hint: 'Unlock: Deathless Cataclysm (Deathless Hard clear)',      img: cardImg('thunderisle') },
    maelstrom:     { id: 'maelstrom',     name: 'The Maelstrom Abyss',   rarity: 'legendary', starter: false, hint: 'Unlock: Tenfold Legend (10-win streak)',         banner: { bg: 'linear-gradient(115deg,#081520 0%,#123d59 50%,#1f7b94 100%)', accent: '#67e8f9', icon: 'blizzard' } },
    valdrakken:    { id: 'valdrakken',    name: 'Dragon Aspect Spire',   rarity: 'legendary', starter: false, price: 150000, hint: 'Gold Shop · 150,000g',                 banner: { bg: 'linear-gradient(115deg,#1d160c 0%,#4f3918 52%,#b58129 100%)', accent: '#fde68a', icon: 'kings' } },

    // Mythic (4 — ultimate endgame prestige & gold flex)
    nyalotha:      { id: 'nyalotha',      name: 'Ny\'alotha, Black Empire', rarity: 'mythic', starter: false, price: 75000,  reqAch: 'clear_expert', hint: 'Vendor · Clear Expert + 75,000g', img: cardImg('nyalotha') },
    celestial:     { id: 'celestial',     name: 'Algalon\'s Planetarium',   rarity: 'mythic', starter: false, price: 175000, reqAch: 'clear_titan',  hint: 'Vendor · Clear Titan + 175,000g', img: cardImg('celestial') },
    brutosaur:     { id: 'brutosaur',     name: 'Brutosaur Night Market',   rarity: 'mythic', starter: false, price: 500000, hint: 'Gold Shop · 500,000g',                           img: cardImg('brutosaur') },
    argus:         { id: 'argus',         name: 'Shattered Argus',  rarity: 'mythic', starter: false, hint: 'Unlock: Immortal Legend (250 total wins)',                banner: { bg: 'linear-gradient(115deg,#180909 0%,#52160c 46%,#9e2b11 78%,#24592c 100%)', accent: '#fb923c', icon: 'combustion' } },

    // 1-of-1 Exclusives (hidden from non-holders)
    creator:       { id: 'creator', name: 'The Last Eclipse', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Gamemaster', img: `${ASSET_ROOT}/gamemaster/eclipse.webp` },
    playtester:    { id: 'playtester',    name: 'Playtester\'s Die',     rarity: 'legendary', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',          img: cardImg('playtester') },
    ceilingfan:    { id: 'ceilingfan',    name: 'Ceiling Fan',           rarity: 'legendary', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',          img: cardImg('ceilingfan') },
    dawn:          { id: 'dawn',          name: 'The Light Returns',     rarity: 'mythic',    starter: false, exclusive: true, hint: '1-of-1 · Private claim code',          img: cardImg('dawn') },
    ebon:          { id: 'ebon',          name: 'Shadow of the Necropolis', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',          img: cardImg('ebon') }
  };

  // 64 Earnable/Buyable Emblems (32 Painted WebP + 32 Metallic Engraved RPG Medallions) + 2 Exclusives
  const EMBLEMS = {
    // Starter Painted WebPs (8)
    die:       { name: 'Tavern Die',     rarity: 'common',    starter: true,  img: embImg('die') },
    axe:       { name: 'Battleaxe',      rarity: 'common',    starter: true,  img: embImg('axe') },
    star:      { name: 'Arcane Star',    rarity: 'common',    starter: true,  img: embImg('star') },
    shield:    { name: 'Iron Shield',    rarity: 'common',    starter: true,  img: embImg('shield') },
    bow:       { name: 'Ranger Bow',     rarity: 'common',    starter: true,  img: embImg('bow') },
    coin:      { name: 'Gold Sovereign', rarity: 'common',    starter: true,  img: embImg('coin') },
    hearth:    { name: 'Hearthstone',    rarity: 'common',    starter: true,  img: embImg('hearth') },
    mug:       { name: 'Tavern Mug',     rarity: 'common',    starter: true,  img: embImg('mug') },

    // Painted WebP Unlockables & Shop (24)
    lion:      { name: 'Lion Crest',     rarity: 'uncommon',  starter: false, hint: 'Seasoned Gambler (10 wins)',           img: embImg('lion') },
    wing:      { name: 'Dragon Wing',    rarity: 'uncommon',  starter: false, hint: 'Tavern Regular (25 rounds)',           img: embImg('wing') },
    wolf:      { name: 'Frostwolf Howl', rarity: 'uncommon',  starter: false, hint: 'Hat Trick (3-win streak)',             img: embImg('wolf') },
    bolt:      { name: 'Storm Strike',   rarity: 'uncommon',  starter: false, hint: 'Opener\'s Edge (5 opener wins)',       img: embImg('bolt') },
    vial:      { name: 'Poison Vial',    rarity: 'uncommon',  starter: false, price: 3000, hint: 'Gold Shop · 3,000g',            img: embImg('vial') },
    anchor:    { name: 'Bloodsail Hook', rarity: 'uncommon',  starter: false, hint: 'Jungle Survivor (5 3P wins)',          img: embImg('anchor') },
    skull:     { name: 'Death Skull',    rarity: 'rare',      starter: false, hint: 'Dancing with Death (5 clutch 2s)',     img: embImg('skull') },
    crown:     { name: 'Trade Crown',    rarity: 'rare',      starter: false, price: 10000, hint: 'Gold Shop · 10,000g',          img: embImg('crown') },
    eye:       { name: 'Fel Eye',        rarity: 'rare',      starter: false, hint: 'Curse of the 1 (3 high-ceiling 1s)',   img: embImg('eye') },
    owl:       { name: 'Arcane Owl',     rarity: 'rare',      starter: false, hint: 'Spellweaver (25 perks cast)',          img: embImg('owl') },
    hammer:    { name: 'Light Hammer',   rarity: 'rare',      starter: false, hint: 'Master of Light (4+ Holy clear)',      img: embImg('hammer') },
    moon:      { name: 'Elune Crescent', rarity: 'rare',      starter: false, hint: 'Master of Nature (4+ Nature clear)',   img: embImg('moon') },
    sun:       { name: 'Sunwell Sigil',  rarity: 'rare',      starter: false, price: 14000, hint: 'Gold Shop · 14,000g',          img: embImg('sun') },
    thorn:     { name: 'Bramble Rose',   rarity: 'rare',      starter: false, hint: 'Boss Hunter (15 bosses slain)',        img: embImg('thorn') },
    daggers:   { name: 'Twin Daggers',   rarity: 'rare',      starter: false, hint: 'Master of Trickery (4+ Trick clear)',  img: embImg('daggers') },
    anvil:     { name: 'Titan Anvil',    rarity: 'epic',      starter: false, hint: 'The Cataclysm Ends (Clear Hard)',            img: embImg('anvil') },
    hourglass: { name: 'Bronze Sands',   rarity: 'epic',      starter: false, hint: 'Seasoned Challenger (5 Gauntlet clears)',  img: embImg('hourglass') },
    scarab:    { name: 'Qiraji Scarab',  rarity: 'epic',      starter: false, hint: 'Unstoppable Five (5-win streak)',      img: embImg('scarab') },
    idol:      { name: 'Cursed Idol',    rarity: 'epic',      starter: false, price: 22000, hint: 'Gold Shop · 22,000g',          img: embImg('idol') },
    phoenix:   { name: 'Phoenix Crest',  rarity: 'epic',      starter: false, hint: 'Daily Devotion (5 Daily clears)',   img: embImg('phoenix') },
    bomb:      { name: 'Goblin Bomb',    rarity: 'epic',      starter: false, hint: 'High Stakes Regular (5 1,000g+ wins)', img: embImg('bomb') },
    frost:     { name: 'Runeblade',      rarity: 'legendary', starter: false, hint: 'Bane of the Lich King (10 Lich King kills)',    img: embImg('frost') },
    helm:      { name: 'Dominion Helm',  rarity: 'legendary', starter: false, hint: 'Hand of A\'dal (500 ach pts)',         img: embImg('helm') },
    flame:     { name: 'Ragnaros Flame', rarity: 'legendary', starter: false, hint: 'Grand Collector (30 achievements)',    img: embImg('flame') },

    // 32 New Metallic Engraved RPG Medallions (School Mastery, Deep Grinds, Gold Shop, Vendor)
    m_aegis:      { name: 'Silver Hand Aegis',    rarity: 'uncommon',  starter: false, price: 2500,   hint: 'Gold Shop · 2,500g',                    crest: { icon: 'divine_shield', color: '#f6d26e', metal: 'gold' } },
    m_judgment:   { name: 'Gavel of Light',       rarity: 'uncommon',  starter: false, price: 3500,   hint: 'Gold Shop · 3,500g',                    crest: { icon: 'judgment',      color: '#ffe29a', metal: 'gold' } },
    m_stealth:    { name: 'Nightblade Steps',     rarity: 'uncommon',  starter: false, price: 4500,   hint: 'Gold Shop · 4,500g',                    crest: { icon: 'shadowstep',    color: '#facc15', metal: 'obsidian' } },
    m_loaded:     { name: 'Bone Gambler',         rarity: 'uncommon',  starter: false, hint: 'Boss Hunter Initiate (5 bosses slain)',             crest: { icon: 'loaded_bone',   color: '#f5d061', metal: 'silver' } },
    m_frostorb:   { name: 'Glacial Orb',          rarity: 'rare',      starter: false, hint: 'Master of Frost (4+ Frost clear)',               crest: { icon: 'frozen_orb',    color: '#7cc8f5', metal: 'frost' } },
    m_doom:       { name: 'Doom Hourglass',       rarity: 'rare',      starter: false, hint: 'Master of Shadow (4+ Shadow clear)',             crest: { icon: 'doom',          color: '#c084fc', metal: 'void' } },
    m_pyro:       { name: 'Living Pyroblast',     rarity: 'rare',      starter: false, hint: 'Master of Fire (4+ Fire clear)',                 crest: { icon: 'pyroblast',     color: '#fb923c', metal: 'crimson' } },
    m_arcane:     { name: 'Kirin Tor Eye',        rarity: 'rare',      starter: false, hint: 'Master of Arcane (4+ Arcane clear)',             crest: { icon: 'far_sight',     color: '#e09eff', metal: 'void' } },
    m_steel:      { name: 'Blademaster Cross',    rarity: 'rare',      starter: false, hint: 'Master of Steel (4+ Steel clear)',               crest: { icon: 'duel',          color: '#e2d7c5', metal: 'silver' } },
    m_windfury:   { name: 'Totem of Fury',        rarity: 'rare',      starter: false, price: 9000,   hint: 'Gold Shop · 9,000g',                    crest: { icon: 'windfury',      color: '#7fcf77', metal: 'fel' } },
    m_blizzard:   { name: 'Northrend Icefist',      rarity: 'rare',      starter: false, price: 11000,  hint: 'Gold Shop · 11,000g',                   crest: { icon: 'blizzard',      color: '#93c5fd', metal: 'frost' } },
    m_rejuv:      { name: 'Cenarius Seedpod',       rarity: 'rare',      starter: false, price: 12000,  hint: 'Gold Shop · 12,000g',                   crest: { icon: 'wild_growth',   color: '#4ade80', metal: 'fel' } },
    m_mortal:     { name: 'Executioner Axe',      rarity: 'rare',      starter: false, hint: 'Gauntlet Conqueror (Clear Normal)',                      crest: { icon: 'execute',       color: '#f87171', metal: 'crimson' } },
    m_mirror:     { name: 'Prism Reflection',     rarity: 'rare',      starter: false, hint: 'Draft Tactician (15 rerolls used)',              crest: { icon: 'mirror_image',  color: '#c084fc', metal: 'silver' } },
    m_soul:       { name: 'Soul Harvester',       rarity: 'epic',      starter: false, hint: 'Master of Perks (250 perks cast)',               crest: { icon: 'siphon_soul',   color: '#a855f7', metal: 'void' } },
    m_deathgrip:  { name: 'Ebon Grip',            rarity: 'epic',      starter: false, hint: 'Boss Executioner (50 bosses slain)',             crest: { icon: 'death_grip',    color: '#60a5fa', metal: 'frost' } },
    m_bloodlust:  { name: 'Warchief Fury',        rarity: 'epic',      starter: false, price: 25000,  hint: 'Gold Shop · 25,000g',                   crest: { icon: 'bloodlust',     color: '#f87171', metal: 'crimson' } },
    m_timewarp:   { name: 'Bronze Chronos',       rarity: 'epic',      starter: false, price: 30000,  hint: 'Gold Shop · 30,000g',                   crest: { icon: 'time_warp',     color: '#fbbf24', metal: 'gold' } },
    m_vanish:     { name: 'Shadow Smoke',         rarity: 'epic',      starter: false, hint: 'Arena Champion (25 PvP wins)',                   crest: { icon: 'vanish',        color: '#e5e7eb', metal: 'obsidian' } },
    m_sevens:     { name: 'Jackpot Sigil',        rarity: 'epic',      starter: false, price: 35000,  hint: 'Gold Shop · 35,000g',                   crest: { icon: 'lucky_sevens',  color: '#fde047', metal: 'gold' } },
    m_guardian:   { name: 'Val\'kyr Wings',       rarity: 'epic',      starter: false, hint: 'Clean Sweep (Deathless Normal clear)',               crest: { icon: 'guardian_spirit', color: '#fef08a', metal: 'gold' } },
    m_retrib:     { name: 'Ashbringer Halo',      rarity: 'epic',      starter: false, hint: 'Veteran Gambler (50 total wins)',                crest: { icon: 'retribution',   color: '#fbbf24', metal: 'gold' } },
    m_combustion: { name: 'Ragnaros Core',        rarity: 'legendary', starter: false, price: 65000,  hint: 'Gold Shop · 65,000g',                   crest: { icon: 'combustion',    color: '#fb923c', metal: 'crimson' } },
    m_coldsnap:   { name: 'Lich Sovereign',       rarity: 'legendary', starter: false, hint: 'Still Sane (Clear Expert)',               crest: { icon: 'cold_snap',     color: '#7dd3fc', metal: 'frost' } },
    m_blackwing:  { name: 'Destroyer Fang',       rarity: 'legendary', starter: false, price: 25000,  reqAch: 'clear_hard', hint: 'Vendor · Clear Hard + 25,000g', crest: { icon: 'ignite', color: '#f97316', metal: 'obsidian' } },
    m_darkpact:   { name: 'Old God Sigil',        rarity: 'legendary', starter: false, price: 50000,  reqAch: 'clear_expert', hint: 'Vendor · Clear Expert + 50,000g', crest: { icon: 'dark_pact', color: '#c084fc', metal: 'void' } },
    m_kings:      { name: 'Sovereign Crown',      rarity: 'legendary', starter: false, hint: 'Centurion (100 total wins)',                     crest: { icon: 'kings',         color: '#fde047', metal: 'gold' } },
    m_reincarn:   { name: 'Eternal Ankh',         rarity: 'legendary', starter: false, hint: 'Gauntlet Master (10 Gauntlet clears)',           crest: { icon: 'reincarnation', color: '#4ade80', metal: 'gold' } },
    m_celestial:  { name: 'Algalon Astrolabe',    rarity: 'mythic',    starter: false, price: 120000, reqAch: 'clear_titan', hint: 'Vendor · Clear Titan + 120,000g', crest: { icon: 's_arcane', color: '#7dd3fc', metal: 'celestial' } },
    m_auctioneer: { name: 'Brutosaur Medallion',  rarity: 'mythic',    starter: false, price: 350000, hint: 'Gold Shop · 350,000g',                  crest: { icon: 'goblin_tax',    color: '#fef08a', metal: 'celestial' } },
    m_warlord:    { name: 'Grand Marshal Crest',  rarity: 'mythic',    starter: false, hint: 'Immortal Legend (250 total wins)',               crest: { icon: 'battle_shout',  color: '#fca5a5', metal: 'crimson' } },
    m_titanforge: { name: 'Titanforged Relic',    rarity: 'mythic',    starter: false, hint: 'Archivist of Azeroth (50 achievements)',         crest: { icon: 'forge',         color: '#fde68a', metal: 'celestial' } },

    // 1-of-1 Exclusives (hidden from non-holders)
    playtester:   { name: 'Prismatic Die',  rarity: 'legendary', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',     img: embImg('playtester') },
    creator:      { name: 'Crown of Fate', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Gamemaster', img: `${ASSET_ROOT}/gamemaster/crown.webp` },
    stone:        { name: 'A Stone',        rarity: 'legendary', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',     img: embImg('stone') },
    dawn:         { name: 'Halo of the Risen', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',     img: embImg('dawn') },
    ebon:         { name: 'Sigil of Three Runes', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Private claim code',  img: embImg('ebon') }
  };

  // Ornamental frames
  const FRAMES = [
    { id: 'creator', name: 'Astral Regalia', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Gamemaster' },
    { id: 'dawn', name: 'Dawnforged Aegis', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'ebon', name: 'Runebound Saronite', rarity: 'mythic', starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'common',      name: 'Iron Slate',             rarity: 'common',    starter: true,  hint: 'Starter frame' },
    { id: 'oak',         name: 'Goldshire Oak',          rarity: 'common',    starter: true,  hint: 'Starter border' },
    { id: 'hide',        name: 'Stitched Hide',           rarity: 'common',    starter: true,  hint: 'Starter border' },
    { id: 'uncommon',    name: 'Emerald Edge',           rarity: 'uncommon',  starter: false, hint: 'Unlock: Seasoned Gambler (10 wins)' },
    { id: 'rope',        name: 'Deckhand\'s Rope',       rarity: 'uncommon',  starter: false, hint: 'Unlock: Boss Hunter Initiate (5 bosses slain)' },
    { id: 'antler',      name: 'Grizzly Antler',         rarity: 'uncommon',  starter: false, hint: 'Unlock: Opener\'s Edge (5 opener wins)' },
    { id: 'scarlet',     name: 'Scarlet Gilt',           rarity: 'uncommon',  starter: false, price: 8000,   hint: 'Gold Shop · 8,000g' },
    { id: 'rare',        name: 'Sapphire Crest',         rarity: 'rare',      starter: false, hint: 'Unlock: Gauntlet Conqueror (Clear Normal)' },
    { id: 'felflame',    name: 'Fel-Forged Legion',      rarity: 'rare',      starter: false, price: 15000,  hint: 'Gold Shop · 15,000g' },
    { id: 'darkiron',    name: 'Dark Iron Forge',        rarity: 'rare',      starter: false, price: 22000,  hint: 'Gold Shop · 22,000g' },
    { id: 'arcane',      name: 'Kirin Tor Runes',        rarity: 'rare',      starter: false, hint: 'Unlock: Master of Arcane (4+ Arcane clear)' },
    { id: 'epic',        name: 'Amethyst Talon',           rarity: 'epic',      starter: false, hint: 'Unlock: Veteran Gambler (50 total wins)' },
    { id: 'emerald',     name: 'Emerald Dreamweave',     rarity: 'epic',      starter: false, hint: 'Unlock: Treasure Hoarder (100,000g earned)' },
    { id: 'frostmourne', name: 'Frostmourne Ice',        rarity: 'epic',      starter: false, hint: 'Unlock: Seasoned Challenger (5 Gauntlet clears)' },
    { id: 'bloodmoon',   name: 'Blood Moon Eclipse',     rarity: 'epic',      starter: false, hint: 'Unlock: Sevenfold Fury (7-win streak)' },
    { id: 'obsidian',    name: 'Black Dragonflight',     rarity: 'epic',      starter: false, price: 25000,  reqAch: 'clear_hard',   hint: 'Vendor · Clear Hard + 25,000g' },
    { id: 'sunwell',     name: 'Sunwell Radiant',        rarity: 'legendary', starter: false, price: 75000,  hint: 'Gold Shop · 75,000g' },
    { id: 'nightfin',    name: 'Nightfin',               rarity: 'legendary', starter: false, price: 75000,  hint: 'Gold Shop · 75,000g' },
    { id: 'legendary',   name: 'Sulfuras Gold',          rarity: 'legendary', starter: false, hint: 'Unlock: Centurion (100 total wins)' },
    { id: 'voidwhisper', name: 'Old God Void',           rarity: 'legendary', starter: false, price: 55000,  reqAch: 'clear_expert', hint: 'Vendor · Clear Expert + 55,000g' },
    { id: 'shadowflame', name: 'Shadowflame Crown',      rarity: 'legendary', starter: false, hint: 'Unlock: Gauntlet Master (10 Gauntlet clears)' },
    { id: 'stormforged', name: 'Stormforged Titan',      rarity: 'mythic',    starter: false, hint: 'Unlock: Immortal Legend (250 total wins)' },
    { id: 'celestial',   name: 'Algalon Celestial',      rarity: 'mythic',    starter: false, price: 150000, reqAch: 'clear_titan',  hint: 'Vendor · Clear Titan + 150,000g' },
    { id: 'tavernking',  name: 'Grand Tavern Sovereign', rarity: 'mythic',    starter: false, price: 300000, hint: 'Gold Shop · 300,000g' },
    { id: 'brutosaur',   name: 'Gilded Brutosaur',       rarity: 'mythic',    starter: false, price: 750000, hint: 'Gold Shop · 750,000g' }
  ];

  // 84 Earnable/Buyable Prestige WoW Titles + 2 Exclusives (86 total)
  const TITLES = [
    // Common & Uncommon
    { id: 'none',          label: 'No Title',                 rarity: 'common',    format: (n) => n,                                       starter: true,  hint: 'Default' },
    { id: 'bold',          label: 'the Bold',                 rarity: 'uncommon',  format: (n) => `${n} the Bold`,                         starter: false, hint: 'First Blood (1 win)' },
    { id: 'tactician',     label: 'the Tactician',            rarity: 'uncommon',  format: (n) => `${n} the Tactician`,                    starter: false, hint: 'Roguelike Victor (10 perk wins)' },
    { id: 'brewmaster',    label: 'Brewmaster of Goldshire',  rarity: 'uncommon',  format: (n) => `Brewmaster ${n}`,                       starter: false, hint: 'Tavern Regular (25 rounds)' },
    { id: 'seeker',        label: 'the Seeker',               rarity: 'uncommon',  format: (n) => `${n} the Seeker`,                       starter: false, hint: 'All-Seeing Eye (5 Far Sight wins)' },
    { id: 'footman',       label: 'Private',                  rarity: 'uncommon',  format: (n) => `Private ${n}`,                          starter: false, price: 2500,  hint: 'Gold Shop · 2,500g' },
    { id: 'innkeeper',     label: 'Innkeeper',                rarity: 'uncommon',  format: (n) => `Innkeeper ${n}`,                        starter: false, price: 3500,  hint: 'Gold Shop · 3,500g' },
    { id: 'brawler',       label: 'Brawler',                  rarity: 'uncommon',  format: (n) => `Brawler ${n}`,                          starter: false, hint: 'PvP Duelist (10 PvP wins)' },
    { id: 'scout',         label: 'the Explorer',             rarity: 'uncommon',  format: (n) => `${n} the Explorer`,                     starter: false, hint: 'Perk Student (32 perks drafted)' },
    { id: 'grunt',         label: 'Stone Guard',              rarity: 'uncommon',  format: (n) => `Stone Guard ${n}`,                      starter: false, price: 5000,  hint: 'Gold Shop · 5,000g' },

    // Rare
    { id: 'doors',         label: 'Death\'s Door',            rarity: 'rare',      format: (n) => `${n}, Death's Door`,                    starter: false, hint: 'Dancing with Death (5 clutch 2s)' },
    { id: 'tycoon',        label: 'Goblin Tycoon',            rarity: 'rare',      format: (n) => `${n}, Goblin Tycoon`,                   starter: false, hint: 'High Roller (25,000g earned)' },
    { id: 'admiral',       label: 'Bloodsail Admiral',        rarity: 'rare',      format: (n) => `Bloodsail Admiral ${n}`,                starter: false, hint: 'Cutpurse (10 Pick Pocket casts)' },
    { id: 'archmage',      label: 'Archmage of the Kirin',    rarity: 'rare',      format: (n) => `Archmage ${n}`,                         starter: false, hint: 'Spellweaver (25 perks cast)' },
    { id: 'crusader',      label: 'Argent Crusader',          rarity: 'rare',      format: (n) => `Crusader ${n}`,                         starter: false, hint: 'Emergency Save (5 Lay on Hands/PWS wins)' },
    { id: 'gladiator',     label: 'Gladiator',                rarity: 'rare',      format: (n) => `Gladiator ${n}`,                        starter: false, hint: 'Gladiator (25 total wins)' },
    { id: 'patient',       label: 'the Patient',              rarity: 'rare',      format: (n) => `${n} the Patient`,                      starter: false, hint: 'Titan\'s Patience (5 marathon wins)' },
    { id: 'cursed',        label: 'the Cursed',               rarity: 'rare',      format: (n) => `${n} the Cursed`,                       starter: false, hint: 'Curse of the 1 (3 high-ceiling 1s)' },
    { id: 'flameward',     label: 'Flame Warden',             rarity: 'rare',      format: (n) => `Flame Warden ${n}`,                     starter: false, hint: 'Fury of the Horde (5 Bloodlust wins)' },
    { id: 'loremaster',    label: 'Loremaster',               rarity: 'rare',      format: (n) => `Loremaster ${n}`,                       starter: false, hint: 'Tavern Collector (15 achievements)' },
    { id: 'lightbringer',  label: 'the Lightbringer',         rarity: 'rare',      format: (n) => `${n} the Lightbringer`,                 starter: false, hint: 'Master of Light (4+ Holy clear)' },
    { id: 'blackharvest',  label: 'of the Black Harvest',     rarity: 'rare',      format: (n) => `${n} of the Black Harvest`,             starter: false, hint: 'Master of Shadow (4+ Shadow clear)' },
    { id: 'frostlord',     label: 'Lord of Frost',            rarity: 'rare',      format: (n) => `Lord of Frost ${n}`,                    starter: false, hint: 'Master of Frost (4+ Frost clear)' },
    { id: 'firelord',      label: 'the Firelord',             rarity: 'rare',      format: (n) => `${n} the Firelord`,                     starter: false, hint: 'Master of Fire (4+ Fire clear)' },
    { id: 'archdruid',     label: 'Archdruid',                rarity: 'rare',      format: (n) => `Archdruid ${n}`,                        starter: false, hint: 'Master of Nature (4+ Nature clear)' },
    { id: 'timelord',      label: 'Master of Time',           rarity: 'rare',      format: (n) => `${n}, Master of Time`,                  starter: false, hint: 'Master of Arcane (4+ Arcane clear)' },
    { id: 'blademaster',   label: 'Blademaster',              rarity: 'rare',      format: (n) => `Blademaster ${n}`,                      starter: false, hint: 'Master of Steel (4+ Steel clear)' },
    { id: 'shadowblade',   label: 'Shadowblade',              rarity: 'rare',      format: (n) => `Shadowblade ${n}`,                      starter: false, hint: 'Master of Trickery (4+ Trick clear)' },
    { id: 'bootybaron',    label: 'Baron of Booty Bay',       rarity: 'rare',      format: (n) => `${n}, Baron of Booty Bay`,              starter: false, price: 12000, hint: 'Gold Shop · 12,000g' },
    { id: 'nightfall',     label: 'of the Nightfall',         rarity: 'rare',      format: (n) => `${n} of the Nightfall`,                 starter: false, price: 15000, hint: 'Gold Shop · 15,000g' },
    { id: 'patron',        label: 'Patron of the Tavern',     rarity: 'rare',      format: (n) => `Patron ${n}`,                           starter: false, hint: 'Big Spender (25,000g spent)' },
    { id: 'bossbane',      label: 'Dragonslayer',             rarity: 'rare',      format: (n) => `${n} the Dragonslayer`,                 starter: false, hint: 'Boss Hunter (15 bosses slain)' },
    { id: 'salty',         label: 'Salty',                    rarity: 'rare',      format: (n) => `Salty ${n}`,                            starter: false, price: 18000, hint: 'Gold Shop · 18,000g' },

    // Epic
    { id: 'highlord',      label: 'Highlord',                 rarity: 'epic',      format: (n) => `Highlord ${n}`,                         starter: false, hint: 'Reach Level 10' },
    { id: 'bane',          label: 'Bane of the 1',            rarity: 'epic',      format: (n) => `${n}, Bane of the 1`,                   starter: false, hint: 'Defying Death (10 perk saves)' },
    { id: 'unbroken',      label: 'the Unbroken',             rarity: 'epic',      format: (n) => `${n} the Unbroken`,                     starter: false, hint: 'Unstoppable Five (5-win streak)' },
    { id: 'dreadlord',     label: 'Dreadlord',                rarity: 'epic',      format: (n) => `Dreadlord ${n}`,                        starter: false, hint: 'Defying Death (10 perk saves)' },
    { id: 'warlord',       label: 'High Warlord',             rarity: 'epic',      format: (n) => `High Warlord ${n}`,                     starter: false, hint: 'Veteran Gambler (50 total wins)' },
    { id: 'undying',       label: 'the Undying',              rarity: 'epic',      format: (n) => `${n} the Undying`,                      starter: false, hint: 'Clean Sweep (Deathless Normal clear)' },
    { id: 'starcaller',    label: 'Starcaller',               rarity: 'epic',      format: (n) => `Starcaller ${n}`,                       starter: false, hint: 'Spellmaster (100 perks cast)' },
    { id: 'astral',        label: 'the Astral Walker',        rarity: 'epic',      format: (n) => `${n} the Astral Walker`,                starter: false, hint: 'Trickster (15 Polymorph/Idol casts)' },
    { id: 'twilight',      label: 'Twilight Vanquisher',      rarity: 'epic',      format: (n) => `Twilight Vanquisher ${n}`,              starter: false, hint: 'Silent Assassin (5 Counterspell wins)' },
    { id: 'kingslayer',    label: 'the Kingslayer',           rarity: 'epic',      format: (n) => `${n} the Kingslayer`,                   starter: false, hint: 'Boss Executioner (50 bosses slain)' },
    { id: 'destroyer',     label: 'Destroyer\'s End',         rarity: 'epic',      format: (n) => `${n}, Destroyer's End`,                 starter: false, hint: 'The Cataclysm Ends (Clear Hard)' },
    { id: 'duelist',       label: 'Rival Gladiator',          rarity: 'epic',      format: (n) => `Rival ${n}`,                            starter: false, hint: 'Arena Champion (25 PvP wins)' },
    { id: 'grandmaster',   label: 'Grand Master of Perks',    rarity: 'epic',      format: (n) => `${n}, Grand Master`,                    starter: false, hint: 'Encyclopedia (All 64 perks drafted)' },
    { id: 'gilded',        label: 'the Gilded',               rarity: 'epic',      format: (n) => `${n} the Gilded`,                       starter: false, price: 35000, hint: 'Gold Shop · 35,000g' },
    { id: 'blackhand',     label: 'Blackhand\'s Bane',        rarity: 'epic',      format: (n) => `${n}, Blackhand's Bane`,                starter: false, price: 42000, hint: 'Gold Shop · 42,000g' },
    { id: 'nightborne',    label: 'Arcanist of Suramar',      rarity: 'epic',      format: (n) => `Arcanist ${n}`,                         starter: false, price: 48000, hint: 'Gold Shop · 48,000g' },
    { id: 'bloodcount',    label: 'Count of Nathria',         rarity: 'epic',      format: (n) => `Count ${n}`,                            starter: false, price: 55000, hint: 'Gold Shop · 55,000g' },
    { id: 'blackwing',     label: 'Blackwing Vanquisher',     rarity: 'epic',      format: (n) => `${n}, Blackwing Vanquisher`,            starter: false, price: 20000, reqAch: 'clear_hard', hint: 'Vendor · Clear Hard + 20,000g' },
    { id: 'veteran',       label: 'Tavern Veteran',           rarity: 'epic',      format: (n) => `${n}, Tavern Veteran`,                  starter: false, hint: 'Tavern Veteran (100 rounds played)' },
    { id: 'bloodthirsty',  label: 'the Bloodthirsty',         rarity: 'epic',      format: (n) => `${n} the Bloodthirsty`,                 starter: false, hint: 'Sevenfold Fury (7-win streak)' },
    { id: 'shatterhand',   label: 'the Shatterer',            rarity: 'epic',      format: (n) => `${n} the Shatterer`,                    starter: false, hint: 'Ice Cold (10 Ice Block wins)' },
    { id: 'mogul',         label: 'Trade Prince',             rarity: 'epic',      format: (n) => `Trade Prince ${n}`,                     starter: false, hint: 'Treasure Hoarder (100,000g earned)' },
    { id: 'conqueror',     label: 'Conqueror of Azeroth',     rarity: 'epic',      format: (n) => `Conqueror ${n}`,                        starter: false, hint: 'Reach Level 20' },

    // Legendary
    { id: 'insane',        label: 'the Insane',               rarity: 'legendary', format: (n) => `${n} the Insane`,                       starter: false, hint: 'Deathless Cataclysm (Deathless Hard clear)' },
    { id: 'marshal',       label: 'Bane of the Fallen King',  rarity: 'legendary', format: (n) => `${n}, Bane of the Fallen King`,         starter: false, hint: 'Bane of the Lich King (10 Lich King kills)' },
    { id: 'adal',          label: 'Hand of A\'dal',           rarity: 'legendary', format: (n) => `${n}, Hand of A'dal`,                   starter: false, hint: 'Earn 500+ achievement pts' },
    { id: 'legend',        label: 'the Light of Dawn',        rarity: 'legendary', format: (n) => `${n}, the Light of Dawn`,               starter: false, hint: 'Centurion (100 total wins)' },
    { id: 'herald',        label: 'Herald of the Titans',     rarity: 'legendary', format: (n) => `${n}, Herald of the Titans`,            starter: false, hint: 'Reach Level 35' },
    { id: 'scarablord',    label: 'Scarab Lord',              rarity: 'legendary', format: (n) => `Scarab Lord ${n}`,                      starter: false, hint: 'Tenfold Legend (10-win streak)' },
    { id: 'immortal',      label: 'Death\'s Demise',          rarity: 'legendary', format: (n) => `${n}, Death's Demise`,                  starter: false, hint: 'Grand Collector (30 achievements)' },
    { id: 'purist',        label: 'the Purist',               rarity: 'legendary', format: (n) => `${n} the Purist`,                       starter: false, hint: 'No Perks Needed (0-perk Stage 5 clear)' },
    { id: 'sanity',        label: 'Keeper of Sanity',         rarity: 'legendary', format: (n) => `${n}, Keeper of Sanity`,                starter: false, hint: 'Still Sane (Clear Expert)' },
    { id: 'scourgebane',   label: 'Scourge Bane',             rarity: 'legendary', format: (n) => `${n}, Scourge Bane`,                    starter: false, hint: 'Bane of the Lich King (10 Lich King kills)' },
    { id: 'spellgod',      label: 'Archon of the Arcane',     rarity: 'legendary', format: (n) => `Archon ${n}`,                           starter: false, hint: 'Arcane Sovereign (500 perks cast)' },
    { id: 'bosslord',      label: 'Slayer of Gods',           rarity: 'legendary', format: (n) => `${n}, Slayer of Gods`,                  starter: false, hint: 'Godslayer (150 bosses slain)' },
    { id: 'goldbaron',     label: 'Auction House Mogul',      rarity: 'legendary', format: (n) => `${n}, Auction House Mogul`,             starter: false, price: 95000,  hint: 'Gold Shop · 95,000g' },
    { id: 'sunstrider',    label: 'of the Sunwell',           rarity: 'legendary', format: (n) => `${n} of the Sunwell`,                   starter: false, price: 120000, hint: 'Gold Shop · 120,000g' },
    { id: 'nyalothan',     label: 'Herald of Ny\'alotha',     rarity: 'legendary', format: (n) => `${n}, Herald of Ny'alotha`,             starter: false, price: 45000,  reqAch: 'clear_expert', hint: 'Vendor · Clear Expert + 45,000g' },
    { id: 'gauntletlord',  label: 'Lord of the Gauntlet',     rarity: 'legendary', format: (n) => `${n}, Lord of the Gauntlet`,            starter: false, hint: 'Gauntlet Master (10 Gauntlet clears)' },
    { id: 'highroller',    label: 'Vault Sovereign',          rarity: 'legendary', format: (n) => `${n}, Vault Sovereign`,                 starter: false, hint: 'Dragon\'s Hoard (350,000g earned)' },
    { id: 'rankone',       label: 'Merciless Gladiator',      rarity: 'legendary', format: (n) => `Merciless Gladiator ${n}`,              starter: false, hint: 'Grand Marshal (50 PvP wins)' },
    { id: 'lifetimer',     label: 'Tavern Immortal',          rarity: 'legendary', format: (n) => `${n}, Tavern Immortal`,                 starter: false, hint: 'Eternal Patron (250 rounds played)' },

    // Mythic (Ultimate endgame flex!)
    { id: 'celestial',     label: 'Celestial Defender',       rarity: 'mythic',    format: (n) => `${n}, Celestial Defender`,              starter: false, hint: 'Reply-Code Omega (Clear Titan)' },
    { id: 'starlight',     label: 'Starlight Sovereign',      rarity: 'mythic',    format: (n) => `${n}, Starlight Sovereign`,             starter: false, price: 125000, reqAch: 'clear_titan', hint: 'Vendor · Clear Titan + 125,000g' },
    { id: 'flawless_god',  label: 'the Unkillable',           rarity: 'mythic',    format: (n) => `${n} the Unkillable`,                   starter: false, hint: 'Untouchable (Deathless Expert or Titan clear)' },
    { id: 'immortal_250',  label: 'Eternal Champion',         rarity: 'mythic',    format: (n) => `${n}, Eternal Champion`,                starter: false, hint: 'Immortal Legend (250 total wins)' },
    { id: 'gauntlet_25',   label: 'God of the Gauntlet',      rarity: 'mythic',    format: (n) => `${n}, God of the Gauntlet`,             starter: false, hint: 'Gauntlet Deity (25 Gauntlet clears)' },
    { id: 'millionaire',   label: 'the Millionaire',          rarity: 'mythic',    format: (n) => `${n} the Millionaire`,                  starter: false, hint: 'Azeroth Billionaire (1,000,000g earned)' },
    { id: 'apex_level',    label: 'Aspect of Fate',           rarity: 'mythic',    format: (n) => `${n}, Aspect of Fate`,                  starter: false, hint: 'Aspect of Fate (Reach Level 50)' },
    { id: 'longboi',       label: 'Longboi Sovereign',        rarity: 'mythic',    format: (n) => `${n}, Longboi Sovereign`,               starter: false, price: 400000, hint: 'Gold Shop · 400,000g' },
    { id: 'whale',         label: 'Supreme Gold Baron',       rarity: 'mythic',    format: (n) => `Supreme Baron ${n}`,                    starter: false, price: 1000000, hint: 'Gold Shop · 1,000,000g' },
    { id: 'grand_meta',    label: 'Scion of Eternity',        rarity: 'mythic',    format: (n) => `${n}, Scion of Eternity`,               starter: false, hint: 'Earn 1,500+ achievement pts' },

    // 1-of-1 Exclusives (hidden from non-holders)
    { id: 'playtester',    label: 'the Playtester',           rarity: 'legendary', format: (n) => `${n} the Playtester`,                   starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'creator', label: 'Gamemaster', rarity: 'mythic', format: (n) => `Gamemaster ${n}`, starter: false, exclusive: true, hint: '1-of-1 · Gamemaster' },
    { id: 'stentbound',    label: 'the Stentbound',           rarity: 'legendary', format: (n) => `${n} the Stentbound`,                   starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'dawn',          label: 'Hope of the Fallen',       rarity: 'mythic',    format: (n) => `${n}, Hope of the Fallen`,              starter: false, exclusive: true, hint: '1-of-1 · Private claim code' },
    { id: 'ebon',          label: 'Deathlord',                rarity: 'mythic',    format: (n) => `Deathlord ${n}`,                         starter: false, exclusive: true, hint: '1-of-1 · Private claim code' }
  ];

  // 72 Long-Haul Achievements (no 4-run dumps — true WoW multi-tier progression!)
  const ACHIEVEMENTS = [
    // Win Milestones
    { id: 'first_blood',      name: 'First Blood',          pts: 10,  desc: 'Win your first deathroll.',                                  tier: 'uncommon', reward: 'Title: the Bold',                                          unlocks: { titles: ['bold'] } },
    { id: 'wins_10',          name: 'Seasoned Gambler',     pts: 20,  desc: 'Win 10 total deathrolls.',                                   tier: 'uncommon', reward: 'Scarlet Crusade Background · Lion Crest · Emerald Edge Frame',                unlocks: { cards: ['scarlet'], emblems: ['lion'], frames: ['uncommon'] } },
    { id: 'gladiator_wins',   name: 'Gladiator',            pts: 30,  desc: 'Win 25 total deathrolls.',                                   tier: 'rare', reward: 'Title: Gladiator',          unlocks: { titles: ['gladiator'] } },
    { id: 'warlord_wins',     name: 'Veteran Gambler',      pts: 45,  desc: 'Win 50 total deathrolls.',                                   tier: 'epic', reward: 'Title: High Warlord · Ulduar Titan Forge Background · Ashbringer Halo · Amethyst Talon Frame', unlocks: { titles: ['warlord'], cards: ['ulduar'], emblems: ['m_retrib'], frames: ['epic'] } },
    { id: 'wins_100',         name: 'Centurion',            pts: 65,  desc: 'Win 100 total deathrolls.',                                  tier: 'legendary', reward: 'Title: the Light of Dawn · Sulfuras Forged Background · Sovereign Crown · Sulfuras Gold Frame', unlocks: { titles: ['legend'], cards: ['sulfuras'], emblems: ['m_kings'], frames: ['legendary'] } },
    { id: 'wins_250',         name: 'Immortal Legend',      pts: 100, desc: 'Win 250 total deathrolls.',                                  tier: 'mythic', reward: 'Title: Eternal Champion · Shattered Argus Background · Grand Marshal Crest · Stormforged Titan Frame', unlocks: { titles: ['immortal_250'], cards: ['argus'], emblems: ['m_warlord'], frames: ['stormforged'] } },

    // Rounds Played Milestones
    { id: 'tavern_regular',   name: 'Tavern Regular',       pts: 20,  desc: 'Complete 25 deathroll rounds.',                              tier: 'uncommon', reward: 'Title: Brewmaster of Goldshire · Duskwood Lantern Background · Dragon Wing',          unlocks: { titles: ['brewmaster'], cards: ['duskwood'], emblems: ['wing'] } },
    { id: 'rounds_100',       name: 'Tavern Veteran',       pts: 40,  desc: 'Complete 100 deathroll rounds.',                             tier: 'epic', reward: 'Title: Tavern Veteran · Emerald Dream Background',               unlocks: { titles: ['veteran'], cards: ['emerald'] } },
    { id: 'rounds_250',       name: 'Eternal Patron',       pts: 75,  desc: 'Complete 250 deathroll rounds.',                             tier: 'legendary', reward: 'Title: Tavern Immortal · 10,000g',                         gold: 10000, unlocks: { titles: ['lifetimer'] } },

    // Win Streak Milestones
    { id: 'hat_trick',        name: 'Hat Trick',            pts: 20,  desc: 'Win 3 deathrolls in a row.',                                 tier: 'uncommon', reward: 'Tanaris Dunes Background · Frostwolf Howl',                            unlocks: { cards: ['tanaris'], emblems: ['wolf'] } },
    { id: 'scarab_streak',    name: 'Unstoppable Five',     pts: 40,  desc: 'Win 5 deathrolls in a row.',                                 tier: 'epic', reward: 'Title: the Unbroken · Ahn\'Qiraj Gate Background · Qiraji Scarab',    unlocks: { titles: ['unbroken'], cards: ['ahnqiraj'], emblems: ['scarab'] } },
    { id: 'streak_7',         name: 'Sevenfold Fury',       pts: 60,  desc: 'Win 7 deathrolls in a row.',                                 tier: 'epic', reward: 'Title: the Bloodthirsty · Blood Moon Eclipse Frame', unlocks: { titles: ['bloodthirsty'], frames: ['bloodmoon'] } },
    { id: 'streak_10',        name: 'Tenfold Legend',       pts: 90,  desc: 'Win 10 deathrolls in a row.',                                tier: 'legendary', reward: 'Title: Scarab Lord · The Maelstrom Abyss Background · 15,000g',                             gold: 15000, unlocks: { titles: ['scarablord'], cards: ['maelstrom'] } },

    // Perk Casting & Drafting Milestones
    { id: 'roguelike_victor', name: 'Roguelike Victor',     pts: 20,  desc: 'Win 10 rounds with Roguelike Perks enabled.',                tier: 'uncommon', reward: 'Title: the Tactician',                                     unlocks: { titles: ['tactician'] } },
    { id: 'spellweaver',      name: 'Spellweaver',          pts: 25,  desc: 'Cast 25 active roguelike perks.',                            tier: 'rare', reward: 'Title: Archmage of the Kirin · Arcane Dalaran Background · Arcane Owl',              unlocks: { titles: ['archmage'], cards: ['dalaran'], emblems: ['owl'] } },
    { id: 'master_perks',     name: 'Spellmaster',          pts: 40,  desc: 'Cast 100 active roguelike perks total.',                     tier: 'epic', reward: 'Title: Starcaller · Karazhan Spire Background',                        unlocks: { titles: ['starcaller'], cards: ['karazhan'] } },
    { id: 'perks_250',        name: 'Master of Perks',      pts: 60,  desc: 'Cast 250 active roguelike perks total.',                     tier: 'epic', reward: 'Soul Harvester',            unlocks: { emblems: ['m_soul'] } },
    { id: 'perks_500',        name: 'Arcane Sovereign',     pts: 85,  desc: 'Cast 500 active roguelike perks total.',                     tier: 'legendary', reward: 'Title: Archon of the Arcane · 10,000g',                    gold: 10000, unlocks: { titles: ['spellgod'] } },
    { id: 'seen_32',          name: 'Perk Student',         pts: 25,  desc: 'Draft 32 different perks across your runs.',                 tier: 'uncommon', reward: 'Title: the Explorer',                                      unlocks: { titles: ['scout'] } },
    { id: 'seen_64',          name: 'Encyclopedia',         pts: 60,  desc: 'Draft all 64 unique perks across your runs.',                tier: 'epic', reward: 'Title: Grand Master of Perks · 7,500g',                    gold: 7500, unlocks: { titles: ['grandmaster'] } },
    { id: 'reroll_15',        name: 'Draft Tactician',      pts: 25,  desc: 'Reroll 15 perk drafts across your runs.',                    tier: 'rare', reward: 'Prism Reflection',                                  unlocks: { emblems: ['m_mirror'] } },

    // Clutch, Survival & Skill Grinds
    { id: 'dancing_death',    name: 'Dancing with Death',   pts: 30,  desc: 'Roll a 2 (from ceiling 5+) and survive 5 times.',            tier: 'rare', reward: 'Title: Death\'s Door · Shadowfang Moon Background · Death Skull',     unlocks: { titles: ['doors'], cards: ['shadowfang'], emblems: ['skull'] } },
    { id: 'against_odds',     name: 'Against All Odds',     pts: 35,  desc: 'Survive 15 rolls at ceiling ≤ 5 and win those rounds.',      tier: 'rare', reward: 'Nagrand Skies Background',                      unlocks: { cards: ['nagrand'] } },
    { id: 'bubble_hearth',    name: 'Defying Death',        pts: 40,  desc: 'Survive a 1 via Divine Shield, Reincarnation, or Cheat Death 10 times.', tier: 'epic', reward: 'Titles: Dreadlord, Bane of the 1 · Naxxramas Dread Background',        unlocks: { titles: ['dreadlord', 'bane'], cards: ['naxxramas'] } },
    { id: 'curse_of_1',       name: 'Curse of the 1',       pts: 25,  desc: 'Roll a 1 from ceiling 20 or higher 3 times.',                tier: 'rare', reward: 'Title: the Cursed · Fel Eye',                              unlocks: { titles: ['cursed'], emblems: ['eye'] } },
    { id: 'titan_patience',   name: 'Titan\'s Patience',    pts: 35,  desc: 'Win 5 marathon deathrolls lasting 8 or more rolls.',         tier: 'rare', reward: 'Title: the Patient',                 unlocks: { titles: ['patient'] } },
    { id: 'ice_cold',         name: 'Ice Cold',             pts: 35,  desc: 'Cast Ice Block and win that round 10 times.',                tier: 'epic', reward: 'Title: the Shatterer',                                     unlocks: { titles: ['shatterhand'] } },
    { id: 'cutpurse',         name: 'Cutpurse',             pts: 25,  desc: 'Cast Pick Pocket 10 times across your matches.',             tier: 'rare', reward: 'Title: Bloodsail Admiral',        unlocks: { titles: ['admiral'] } },
    { id: 'silent_assassin',  name: 'Silent Assassin',      pts: 30,  desc: 'Cast Counterspell and win that round 5 times.',              tier: 'epic', reward: 'Title: Twilight Vanquisher',                               unlocks: { titles: ['twilight'] } },
    { id: 'trickster',        name: 'Trickster',            pts: 30,  desc: 'Cast Polymorph or Cursed Idol 15 times.',                    tier: 'epic', reward: 'Title: the Astral Walker',                                 unlocks: { titles: ['astral'] } },
    { id: 'emergency_save',   name: 'Emergency Save',       pts: 30,  desc: 'Cast Lay on Hands or PW: Shield and win 5 times.',           tier: 'rare', reward: 'Title: Argent Crusader',                                   unlocks: { titles: ['crusader'] } },
    { id: 'blood_win',        name: 'Fury of the Horde',    pts: 30,  desc: 'Cast Bloodlust and win the boosted pot 5 times.',            tier: 'rare', reward: 'Title: Flame Warden',                                      unlocks: { titles: ['flameward'] } },
    { id: 'far_seeker',       name: 'All-Seeing Eye',       pts: 25,  desc: 'Use Far Sight and win that round 5 times.',                  tier: 'uncommon', reward: 'Title: the Seeker',                                        unlocks: { titles: ['seeker'] } },
    { id: 'openers_edge',     name: 'Opener\'s Edge',       pts: 25,  desc: 'Cast a perk before the opening roll and win 5 times.',       tier: 'uncommon', reward: 'Grizzly Timber Background · Storm Strike · Grizzly Antler Border', unlocks: { cards: ['grizzly'], emblems: ['bolt'], frames: ['antler'] } },
    { id: 'grit_thorns',      name: 'Grit & Thorns',        pts: 25,  desc: 'Survive ceiling ≤ 5 with Thorns or Last Stand.',             tier: 'uncommon', reward: '2,000g',                                                   gold: 2000, unlocks: {} },
    { id: 'blessed_roll',     name: 'Shadowtouched',        pts: 25,  desc: 'Trigger Shadowstep or Vampiric Embrace in combat.',          tier: 'uncommon', reward: '2,000g',                                                   gold: 2000, unlocks: {} },
    { id: 'high_stakes',      name: 'High Stakes Regular',  pts: 35,  desc: 'Win 5 deathrolls with a 1,000g+ wager.',                     tier: 'epic', reward: 'Goblin Bomb',                                       unlocks: { emblems: ['bomb'] } },
    { id: 'double_5',         name: 'Double or Nothing',    pts: 35,  desc: 'Win 5 Double-or-Nothing rounds.',                            tier: 'rare', reward: '5,000g',                                                   gold: 5000, unlocks: {} },

    // PvP & Social Grinds
    { id: 'pvp_10',           name: 'PvP Duelist',          pts: 25,  desc: 'Win 10 online deathrolls.',                     tier: 'uncommon', reward: 'Title: Brawler',                  unlocks: { titles: ['brawler'] } },
    { id: 'pvp_25',           name: 'Arena Champion',       pts: 45,  desc: 'Win 25 online deathrolls.',                     tier: 'epic', reward: 'Title: Rival Gladiator · Castle of the Blood Moon Background · Shadow Smoke',  unlocks: { titles: ['duelist'], cards: ['bloodcastle'], emblems: ['m_vanish'] } },
    { id: 'pvp_50',           name: 'Grand Marshal',        pts: 75,  desc: 'Win 50 online deathrolls.',                     tier: 'legendary', reward: 'Title: Merciless Gladiator · 15,000g',                     gold: 15000, unlocks: { titles: ['rankone'] } },
    { id: 'jungle_survivor',  name: 'Jungle Survivor',      pts: 30,  desc: 'Win 5 online three-player deathrolls.',           tier: 'uncommon', reward: 'Stranglethorn Idol Background · Bloodsail Hook',                      unlocks: { cards: ['stranglethorn'], emblems: ['anchor'] } },

    // Gold Economy Grinds
    { id: 'high_roller',      name: 'High Roller',          pts: 25,  desc: 'Earn 25,000g over your character\'s lifetime.',               tier: 'rare', reward: 'Title: Goblin Tycoon',               unlocks: { titles: ['tycoon'] } },
    { id: 'gold_100k',        name: 'Treasure Hoarder',     pts: 45,  desc: 'Earn 100,000g over your character\'s lifetime.',              tier: 'epic', reward: 'Title: Trade Prince · Emerald Dreamweave Frame', unlocks: { titles: ['mogul'], frames: ['emerald'] } },
    { id: 'gold_350k',        name: 'Dragon\'s Hoard',      pts: 70,  desc: 'Earn 350,000g over your character\'s lifetime.',              tier: 'legendary', reward: 'Title: Vault Sovereign · Goblin Vault Background · 15,000g',                         gold: 15000, unlocks: { titles: ['highroller'], cards: ['goblinvault'] } },
    { id: 'gold_1m',          name: 'Azeroth Billionaire',  pts: 100, desc: 'Earn 1,000,000g over your character\'s lifetime.',            tier: 'mythic', reward: 'Title: the Millionaire · 25,000g',                         gold: 25000, unlocks: { titles: ['millionaire'] } },
    { id: 'shop_25k',         name: 'Big Spender',          pts: 30,  desc: 'Spend 25,000g on cosmetics, entry fees, or rerolls.',                   tier: 'rare', reward: 'Title: Patron of the Tavern',                              unlocks: { titles: ['patron'] } },

    // Solo Gauntlet Boss & Clear Milestones
    { id: 'bosses_5',         name: 'Boss Hunter Initiate', pts: 15,  desc: 'Defeat 5 Solo Gauntlet bosses.',                             tier: 'uncommon', reward: 'Bone Gambler · Deckhand\'s Rope Border', unlocks: { emblems: ['m_loaded'], frames: ['rope'] } },
    { id: 'bosses_15',        name: 'Boss Hunter',          pts: 25,  desc: 'Defeat 15 Solo Gauntlet bosses.',                            tier: 'rare', reward: 'Title: Dragonslayer · Plaguelands Blight Background · Bramble Rose',    unlocks: { titles: ['bossbane'], cards: ['plaguelands'], emblems: ['thorn'] } },
    { id: 'bosses_50',        name: 'Boss Executioner',     pts: 45,  desc: 'Defeat 50 Solo Gauntlet bosses.',                            tier: 'epic', reward: 'Title: the Kingslayer · Emerald Nightmare Background · Ebon Grip',       unlocks: { titles: ['kingslayer'], cards: ['nightmare'], emblems: ['m_deathgrip'] } },
    { id: 'bosses_150',       name: 'Godslayer',            pts: 80,  desc: 'Defeat 150 Solo Gauntlet bosses.',                           tier: 'legendary', reward: 'Title: Slayer of Gods · 20,000g',                          gold: 20000, unlocks: { titles: ['bosslord'] } },
    { id: 'gauntlet_king',    name: 'Gauntlet Conqueror',   pts: 50,  desc: 'Defeat the Lich King in any Gauntlet, including the Daily.',                 tier: 'rare', reward: 'Executioner Axe · Sapphire Crest Frame',    unlocks: { emblems: ['m_mortal'], frames: ['rare'] } },
    { id: 'lichking_10',      name: 'Bane of the Lich King', pts: 75, desc: 'Defeat the Lich King 10 times, including the Daily.',        tier: 'legendary', reward: 'Titles: Bane of the Fallen King, Scourge Bane · Icecrown Citadel Background · Runeblade', unlocks: { titles: ['marshal', 'scourgebane'], cards: ['icecrown'], emblems: ['frost'] } },
    { id: 'clear_hard',       name: 'The Cataclysm Ends',   pts: 70,  desc: 'Clear the Hard Gauntlet (Deathwing). Unlocks Hard Vendor.',  tier: 'epic', reward: 'Title: Destroyer\'s End · Molten Core Background · Titan Anvil · 5,000g',                         gold: 5000, later: true, unlocks: { titles: ['destroyer'], cards: ['molten'], emblems: ['anvil'] } },
    { id: 'clear_expert',     name: 'Still Sane',           pts: 95,  desc: 'Clear the Expert Gauntlet (Yogg-Saron). Unlocks Expert Vendor.', tier: 'legendary', reward: 'Title: Keeper of Sanity · The Frozen Throne Background · Lich Sovereign · 12,000g',                    gold: 12000, later: true, unlocks: { titles: ['sanity'], cards: ['frozenthrone'], emblems: ['m_coldsnap'] } },
    { id: 'clear_titan',      name: 'Reply-Code Omega',     pts: 125, desc: 'Clear the Titan Gauntlet (Algalon). Unlocks Titan Vendor.',  tier: 'mythic', reward: 'Title: Celestial Defender · 30,000g',                      gold: 30000, later: true, unlocks: { titles: ['celestial'] } },
    { id: 'gauntlet_5',       name: 'Seasoned Challenger',         pts: 55,  desc: 'Clear any Solo Gauntlet 5 times.',                           tier: 'epic', reward: 'Black Temple Background · Bronze Sands · Frostmourne Ice Frame', unlocks: { cards: ['blacktemple'], emblems: ['hourglass'], frames: ['frostmourne'] } },
    { id: 'gauntlet_10',      name: 'Gauntlet Master',      pts: 80,  desc: 'Clear any Solo Gauntlet 10 times.',                          tier: 'legendary', reward: 'Title: Lord of the Gauntlet · Eternal Ankh · Shadowflame Crown Frame', unlocks: { titles: ['gauntletlord'], emblems: ['m_reincarn'], frames: ['shadowflame'] } },
    { id: 'gauntlet_25',      name: 'Gauntlet Deity',       pts: 115, desc: 'Clear any Solo Gauntlet 25 times.',                          tier: 'mythic', reward: 'Title: God of the Gauntlet · 35,000g',                     gold: 35000, unlocks: { titles: ['gauntlet_25'] } },
    { id: 'daily_clears_5',   name: 'Daily Devotion',       pts: 45,  desc: 'Clear the Daily Gauntlet 5 times.',                          tier: 'epic', reward: 'Nordrassil World Tree Background · Phoenix Crest', unlocks: { cards: ['nordrassil'], emblems: ['phoenix'] } },
    { id: 'flawless_normal',  name: 'Clean Sweep',          pts: 45,  desc: 'Clear the Normal Gauntlet without using a second chance.',    tier: 'epic', reward: 'Title: the Undying · Val\'kyr Wings', unlocks: { titles: ['undying'], emblems: ['m_guardian'] } },
    { id: 'flawless_clear',   name: 'Deathless Cataclysm',     pts: 65,  desc: 'Clear the Hard Gauntlet without using a second chance.', tier: 'legendary', reward: 'Title: the Insane · Throne of Thunder Background', unlocks: { titles: ['insane'], cards: ['thunderisle'] } },
    { id: 'flawless_apex',    name: 'Untouchable',          pts: 110, desc: 'Clear Expert or Titan Gauntlet without using a second chance.',  tier: 'mythic', reward: 'Title: the Unkillable · 25,000g',                      gold: 25000, unlocks: { titles: ['flawless_god'] } },
    { id: 'no_perks',         name: 'No Perks Needed',      pts: 85,  desc: 'Beat the first 5 Gauntlet bosses without drafting a single perk.', tier: 'legendary', reward: 'Title: the Purist · 5,000g',                         gold: 5000, later: true, unlocks: { titles: ['purist'] } },

    // 8 School Mastery Achievements (Clear any Gauntlet with 4+ perks of one school!)
    { id: 'school_holy',      name: 'Master of Light',      pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Holy perks.',                tier: 'rare', reward: 'Title: the Lightbringer · Shattrath Light Background · Light Hammer',  unlocks: { titles: ['lightbringer'], cards: ['shattrath'], emblems: ['hammer'] } },
    { id: 'school_shadow',    name: 'Master of Shadow',     pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Shadow perks.',              tier: 'rare', reward: 'Title: of the Black Harvest · Shadowmoon Eclipse Background · Doom Hourglass', unlocks: { titles: ['blackharvest'], cards: ['shadowmoon'], emblems: ['m_doom'] } },
    { id: 'school_frost',     name: 'Master of Frost',      pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Frost perks.',               tier: 'rare', reward: 'Title: Lord of Frost · Winterspring Aurora Background · Glacial Orb',   unlocks: { titles: ['frostlord'], cards: ['winterspring'], emblems: ['m_frostorb'] } },
    { id: 'school_fire',      name: 'Master of Fire',       pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Fire perks.',                tier: 'rare', reward: 'Title: the Firelord · Living Pyroblast', unlocks: { titles: ['firelord'], emblems: ['m_pyro'] } },
    { id: 'school_nature',    name: 'Master of Nature',     pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Nature perks.',              tier: 'rare', reward: 'Title: Archdruid · Zul\'Gurub Serpent Altar Background · Elune Crescent',      unlocks: { titles: ['archdruid'], cards: ['zulgurub'], emblems: ['moon'] } },
    { id: 'school_arcane',    name: 'Master of Arcane',     pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Arcane perks.',              tier: 'rare', reward: 'Title: Master of Time · The Arcane Nexus Background · Kirin Tor Eye · Kirin Tor Runes Frame',       unlocks: { titles: ['timelord'], cards: ['nexus'], emblems: ['m_arcane'], frames: ['arcane'] } },
    { id: 'school_steel',     name: 'Master of Steel',      pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Steel perks.',               tier: 'rare', reward: 'Title: Blademaster · Angrathar Wrathgate Background · Blademaster Cross',  unlocks: { titles: ['blademaster'], cards: ['wrathgate'], emblems: ['m_steel'] } },
    { id: 'school_trick',     name: 'Master of Trickery',   pts: 45,  desc: 'Clear a Gauntlet run holding 4+ Trickery perks.',            tier: 'rare', reward: 'Title: Shadowblade · Twin Daggers',    unlocks: { titles: ['shadowblade'], emblems: ['daggers'] } },

    // Collection & Meta Progression
    { id: 'collector',        name: 'Tavern Collector',     pts: 40,  desc: 'Unlock 15 other achievements.',                              tier: 'rare', reward: 'Title: Loremaster',      unlocks: { titles: ['loremaster'] } },
    { id: 'grand_collector',  name: 'Grand Collector',      pts: 75,  desc: 'Unlock 30 other achievements.',                              tier: 'legendary', reward: 'Title: Death\'s Demise · Azeroth Eclipse Background · Ragnaros Flame', unlocks: { titles: ['immortal'], cards: ['eclipse'], emblems: ['flame'] } },
    { id: 'archivist',        name: 'Archivist of Azeroth', pts: 120, desc: 'Unlock 50 other achievements.',                              tier: 'mythic', reward: 'Titanforged Relic · 25,000g',          gold: 25000, unlocks: { emblems: ['m_titanforge'] } },
    { id: 'level_50',         name: 'Aspect of Fate',       pts: 100, desc: 'Reach Character Level 50.',                                  tier: 'mythic', reward: 'Title: Aspect of Fate · 25,000g',                          gold: 25000, unlocks: { titles: ['apex_level'] } }
  ];

  return { WOW_CLASSES, CALLING_CARDS, EMBLEMS, TITLES, FRAMES, ACHIEVEMENTS };
})();
