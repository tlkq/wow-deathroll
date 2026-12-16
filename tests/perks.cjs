// Run with node tests/perks.cjs
const E = require('../engine.js');
function check(ok, label) { if (!ok) throw new Error(label); }
function game(max, ...builds) {
  const players = builds.map((perks, id) => ({ id, name: 'P' + id, perks, fx: {}, forged: [], spentPerks: [] }));
  return { ruleset: 'perks', players, wager: 100, round: { currentMax: max, startMax: 100, turnIndex: 0 } };
}
const cast = (g, id) => E.castPerk(g, g.round.turnIndex, id, { rng: n => n });
const roll = (g, value, reroll = 1) => E.resolveRoll(g, g.round.turnIndex, { forced: value, rng: () => reroll });
let g = game(4, ['pw_shield'], []);
cast(g, 'pw_shield');
check(E.forecast(g).deathChance === 1/16, 'shield forecast');
check(roll(g, 1, 3).value === 3 && !g.players[0].fx.shield, 'one reroll');
g = game(5, ['pw_shield'], []);
g.round.doom = 1;
cast(g, 'pw_shield');
check(roll(g, 1, 2).dead, 'Doom still applies to the reroll');
g = game(5, ['pw_shield'], []);
g.players[0].fx.noSave = 1;
cast(g, 'pw_shield');
check(roll(g, 1, 5).dead, 'no saves');
g = game(8, ['kings'], [], []);
roll(g, 8); roll(g, 6); roll(g, 4);
check(g.round.turnIndex === 1, 'Kings skips exactly one seat');
g = game(15, ['fire_blast', 'frozen_orb'], []);
cast(g, 'fire_blast');
check(g.round.currentMax === 6, 'Fire Blast puts caster at risk');
roll(g, 5);
check(g.round.currentMax === 2, 'leaves 2');
roll(g, 2);
check(E.forecast(g).max === 8, 'Orb banked six');
g = game(10, ['eclipse'], []);
roll(g, 8); roll(g, 7);
check(E.forecast(g).dice === 1, 'even Eclipse');
roll(g, 3);
check(E.forecast(g).dice === -1, 'odd Eclipse');
g = game(11, ['battle_shout'], ['goblin_tax'], ['goblin_tax']);
check(!cast(g, 'battle_shout'), 'shout threshold');
g.round.currentMax = 10;
cast(g, 'battle_shout');
check(E.forecast(g).dice === 1, 'shout advantage');
roll(g, 4);
check(E.forecast(g).dice === -1 && E.forecast(g).max === 7, 'shout penalty and tax');
check(g.players[2].fx.nextBump === 3, 'third seat taxes cast too');
check(E.payouts(g, g.players[0]).wins.every(w => w.amount === 100), 'no passive payout');
g = game(12, ['innervate', 'blink', 'sap', 'kings'], []);
const p = g.players[0];
p.fx.u_sap = 0; p.spentPerks.push('sap');
check(E.rechargeTarget(p) === 'sap', 'fewest uses first');
cast(g, 'innervate');
check(E.usesLeft(p, 'sap') === 1 && E.usesLeft(p, 'blink') === 2 && !p.spentPerks.includes('sap') && p.spentPerks.includes('innervate'), 'slot order after first refill');
p.fx.u_sap = p.fx.u_blink = 3;
check(!E.rechargeTarget(p), 'skip capped, passive and non-rechargeable cards');
g = game(10, ['prayer_mending'], []);
roll(g, 4); roll(g, 3); roll(g, 2);
check(!g.players[0].fx.b_prayer_mending && g.players[0].fx.nextBump === 2, 'no passive refill');
check(Object.keys(E.PERKS).length === 64 && E.DUOS.length === 20, 'catalog preserved');
for (const id of Object.keys(E.PERKS)) {
  check(E.describe(id) && E.describe(id, true), id);
}
for (const d of E.DUOS) check(d.perks.every(key => E.PERKS[key]), d.name);
