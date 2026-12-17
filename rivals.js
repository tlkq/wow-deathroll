// Pairwise history is separate from account wins and losses. Only the normal
// match settlement function updates the player's overall statistics.
window.DR_RIVALS = (() => {
  const valid = id => typeof id === 'string' && /^rv_[0-9a-f]{16}$/.test(id);
  const number = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const badges = [
    ['Arch Nemesis', 'Play 100 rounds together', r => r.games >= 100],
    ['Rent Free', 'Win 10 straight decisions', r => r.best >= 10],
    ['Personal Banker', 'Win 50,000g in wagers', r => r.taken >= 50000],
    ['Kryptonite', 'Reach 70% wins over 50+ decisions', r => r.w + r.l >= 50 && r.w * 10 >= 7 * (r.w + r.l)],
    ['Blood Feud', 'Both win 50 decisions', r => Math.min(r.w, r.l) >= 50]
  ];
  function normalize(acct) {
    if (!Array.isArray(acct.rivals)) { delete acct.rivals; return; }
    acct.rivals = acct.rivals.filter(r => r && valid(r.id)).map(r => {
      const out = { id: r.id, name: String(r.name || 'Rival').slice(0, 18) };
      for (const key of ['w','l','w3','l3','games','taken','paid','best','pot','earned','upset']) out[key] = number(r[key]);
      out.streak = Number.isSafeInteger(r.streak) ? r.streak : 0;
      return out;
    });
  }
  const find = (acct, id) => acct.rivals?.find(r => r.id === id);
  function record(acct, snapshot, me, unit) {
    const { players, round } = snapshot;
    if (!round.finished || !round.id || !round.loserId || snapshot.practice || snapshot.noWager ||
        !players.some(p => p.id === round.loserId) || !valid(me.rivalId)) return;
    const lost = me.id === round.loserId;
    if (!lost && !round.winnerIds.includes(me.id)) return;
    const seen = new Set([me.rivalId]);
    const amount = number(unit);
    for (const p of players) {
      if (p.id === me.id || p.isBot || !valid(p.rivalId) || seen.has(p.rivalId)) continue;
      seen.add(p.rivalId);
      let r = find(acct, p.rivalId);
      if (!r) {
        r = { id:p.rivalId, name:p.name, w:0, l:0, w3:0, l3:0, games:0,
          taken:0, paid:0, best:0, upset:0, pot:0, streak:0, earned:0 };
        (acct.rivals ||= []).push(r);
      }
      r.name = p.name;
      r.games++;
      // Co-survivors share a game for Arch Nemesis, never a decision or stake.
      if (lost || p.id === round.loserId) {
        r[lost ? 'l' : 'w']++;
        if (players.length === 3) r[lost ? 'l3' : 'w3']++;
        r[lost ? 'paid' : 'taken'] += amount;
        if (!lost) r.upset = Math.max(r.upset, -r.streak);
        r.streak = lost ? Math.min(0, r.streak) - 1 : Math.max(0, r.streak) + 1;
        r.best = Math.max(r.best, r.streak);
        if (!lost) r.pot = Math.max(r.pot, amount * (players.length - 1));
      }
      badges.forEach(([, , test], i) => { if (test(r)) r.earned |= 1 << i; });
    }
    // Keep saves small: hold the 50 rivals you've played most, plus this table.
    if (acct.rivals?.length > 50) {
      const here = new Set(players.map(p => p.rivalId));
      acct.rivals = acct.rivals.map((r, i) => [r, i])
        .sort((a, b) => here.has(b[0].id) - here.has(a[0].id) || b[0].games - a[0].games || a[1] - b[1])
        .slice(0, 50).map(([r]) => r);
    }
  }
  function render(box, acct, focus, escape, gold) {
    const rows = [...(acct.rivals || [])].sort((a,b) => b.games - a.games);
    const rate = r => r.w + r.l ? Math.round(100 * r.w / (r.w + r.l)) + '%' : '—';
    const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + gold(Math.abs(n));
    const pair = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
    const active = focus && rows.find(r => r.id === focus.id);
    if (active) { rows.splice(rows.indexOf(active), 1); rows.unshift(active); }
    const intro = '<p class="rival-info">Online rounds only. A 3-player loss counts once overall. Both survivors beat the loser and stay even with each other.</p>';
    const empty = focus && !active ? '<p class="rival-empty">No finished rounds against <strong>' + escape(focus.name) + '</strong> yet.</p>' :
      !rows.length ? '<p class="rival-empty">Finish an online round to start your first rivalry.</p>' : '';
    box.innerHTML = '<section class="rival-book">' + intro + empty + rows.map((r, i) => {
      const streak = !r.streak ? '—' : (r.streak > 0 ? 'W' : 'L') + Math.abs(r.streak);
      const crown = badges.filter((_, j) => r.earned & (1 << j)).at(-1);
      const marks = badges.map(([label, hint], j) => {
        const earned = !!(r.earned & (1 << j));
        return `<li class="${earned ? 'earned' : ''}"><strong>${earned ? '★ ' : ''}${label}</strong><span>${hint}</span></li>`;
      }).join('');
      return `<details class="rival-entry" ${i === 0 && !empty ? 'open' : ''}>
        <summary><strong>${escape(r.name)}</strong><b>${r.w}W · ${r.l}L</b></summary>
        ${crown ? `<h3 class="rival-honor">${crown[0]} · vs ${escape(r.name)}</h3>` : ''}
        <dl>${pair('Win rate',rate(r))}${pair('Streak',streak)}${pair('Net gold',signed(r.taken-r.paid))}
          ${pair('1v1', (r.w-r.w3)+'–'+(r.l-r.l3))}${pair('3-player', r.w3+'–'+r.l3)}${pair('Best pot',gold(r.pot))}
          ${pair('Won',gold(r.taken))}${pair('Paid',gold(r.paid))}${pair('Together',r.games)}</dl>
        <p class="rival-info">Gold tracks wagers only. Best pot includes all winner shares.</p>
        ${r.upset ? `<p class="rival-info">Biggest comeback · Broke a ${r.upset}-loss streak</p>` : ''}
        <h3>Rivalry badges</h3><ul>${marks}</ul>
      </details>`;
    }).join('') + '</section>';
  }
  return { valid, normalize, record, render, find, badges };
})();
