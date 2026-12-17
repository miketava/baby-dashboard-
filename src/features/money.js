/* ═══════════════════════════════════════════════════════════════════
   V9 · 💵 MONEY — the section: month overview, $5/day, mileage, stipend, QPIP, other income,
   bottom-sheet forms with big tiles, the leave-week grid, the claim report.
   ═══════════════════════════════════════════════════════════════════ */
let UIM = { m: null, claim: null, adp: null };   // m: the month shown (set on first draw)
let MF = null;   // the open form: { kind, r (record being edited), ... }

/* ── the section ── */
function renderMoney(){
  const root = $('#moneyRoot'); if (!root) return;
  if (!moneyOn()) { root.innerHTML = ''; return; }
  if (!plusOK()) { root.innerHTML = plusTeaser('money', L('Money', 'Argent'), L('Track the placement stipend, mileage to visits and appointments, expenses and QPIP, with monthly reports and reminders to file claims. Rows you already logged stay in your Sheet.', 'Suivez l’allocation de placement, le kilométrage des visites et rendez-vous, les dépenses et le RQAP, avec des rapports mensuels et des rappels de réclamation. Les lignes déjà notées restent dans votre feuille.')); return; }
  if (!UIM.m) UIM.m = monthOf(isoOf(todayIdx()));
  autoTrips();   // 3.2.0: visit days → round trips
  if (UIM.claim) return renderClaim(root);
  if (UIM.adp) return renderAdp(root);
  const m = UIM.m, M = MS(), cur = monthOf(isoOf(todayIdx())), o = moneyMonth(m), place = placeMoneyOn();
  const live = DATA?.source === 'live' && S.endpoint;
  const warn = live && !moneyCanSync() ? `<div class="callout warn">${L('Update your Sheet’s Apps Script to v1.14 (Settings → Data source) to keep these in the Sheet, shared with the other phone, and to look up distances. Until then they stay on this device.', 'Mettez à jour l’Apps Script de votre feuille à la v1.14 (Paramètres → Source de données) pour les garder dans la feuille, partagés avec l’autre téléphone, et pour calculer les distances. D’ici là, elles restent sur cet appareil.')}</div>`
    : MONEY_ERR ? `<div class="callout warn">${L('Not saved to the Sheet yet: ', 'Pas encore dans la feuille : ')}${esc(MONEY_ERR)}</div>` : '';
  root.innerHTML = `<div class="mn-bar">
      <button type="button" class="btn sm ghost" data-mn="prev" aria-label="${esc(L('Previous month', 'Mois précédent'))}">‹</button>
      <b class="mn-month">${esc(monthName(m))}</b>
      <button type="button" class="btn sm ghost" data-mn="next" aria-label="${esc(L('Next month', 'Mois suivant'))}"${m >= cur ? ' disabled' : ''}>›</button>
      ${m !== cur ? `<button type="button" class="btn sm ghost" data-mn="now">${L('This month', 'Ce mois-ci')}</button>` : ''}
      <span class="mn-sp"></span>
      ${place ? `<button type="button" class="btn sm" data-mn="claim">📄 ${L('Claim report', 'Réclamation')}</button>` : ''}
      <button type="button" class="btn sm ghost" data-mn="settings" aria-label="${esc(L('Money settings', 'Réglages argent'))}">⚙</button>
      <button type="button" class="btn sm primary" data-mn="add">＋ ${L('Add', 'Ajouter')}</button></div>
    ${warn}
    <div class="mn-tiles">
      <div class="mn-tile in"><small>${L('Money in', 'Entrées')}</small><b>${fmt$(o.inc)}</b></div>
      <div class="mn-tile out"><small>${L('Spent', 'Dépenses')}</small><b>${fmt$(o.out)}</b></div>
      ${place ? `<div class="mn-tile km"><small>${L('Mileage', 'Kilométrage')}</small><b>${fmtKm(o.km)}</b>${o.kmMoney != null ? `<small>${fmt$(o.kmMoney)}</small>` : ''}</div>` : ''}
      ${place ? nextStipTileHTML() : ''}
    </div>
    ${m === cur ? alertsHTML() : ''}
    ${place ? enrichCardHTML(m) + tripCardHTML(m) + stipCardHTML(m) : ''}
    ${qpipCardHTML(m)}${incomeCardHTML(m)}${!place ? spendCardHTML(m) : ''}${trendCardHTML(m)}`;
  requestAnimationFrame(() => { drawMoneyChart(m); setTimeout(() => { try { CH.chMoney?.resize(); } catch {} }, 300); });   // resize once the section has its final width
}
/** 3.1.0: month-end tally: a month below the target is settled by logging what's missing or setting the rest aside. */
function monthEndHTML(e){
  if (!(e.target > 0) || e.settled || !(e.ended || (e.current && e.daysLeft <= 3))) return e.settled && e.ended ? `<p class="mn-ok mn-settled">✓ ${L(`${monthName(e.m, { month: 'long' })} accounted for`, `${monthName(e.m, { month: 'long' })} justifié`)}${e.tfsa ? L(` (${fmt$(e.tfsa, false)} in the TFSA)`, ` (${fmt$(e.tfsa, false)} au CELI)`) : ''}</p>` : '';
  const last = isoOf(Math.min(monthFirst(e.m) + monthDays(e.m) - 1, todayIdx()));
  return `<div class="mn-eom"><div><b>${e.ended ? L(`${monthName(e.m, { month: 'long' })}: ${fmt$(e.left, false)} not accounted for`, `${monthName(e.m, { month: 'long' })} : ${fmt$(e.left, false)} non justifiés`) : L(`Month end: ${fmt$(e.left, false)} left`, `Fin du mois : ${fmt$(e.left, false)} restants`)}</b>
    <small>${L(`${fmt$(e.spent, false)} with receipts of ${fmt$(e.target, false)}. Log any receipt that’s missing, or set the rest aside in the TFSA (used items without a receipt don’t count).`, `${fmt$(e.spent, false)} avec reçus sur ${fmt$(e.target, false)}. Notez les reçus manquants, ou mettez le reste de côté dans le CELI (les articles usagés sans reçu ne comptent pas).`)}</small></div>
    <div class="mn-actions"><button type="button" class="btn" data-mnmissing="${last}">＋ ${L('Log missing', 'Noter ce qui manque')}</button><button type="button" class="btn primary" data-mntfsa="${e.m}">🏦 ${L(`Put ${fmt$(e.left, false)} in the TFSA`, `Mettre ${fmt$(e.left, false)} au CELI`)}</button></div></div>`;
}
function tfsaLineHTML(){ const t = tfsaTotals(); if (!t.rows.length) return '';
  return `<p class="mn-tfsa">🏦 ${L(`TFSA: ${fmt$(t.total, false)} set aside`, `CELI : ${fmt$(t.total, false)} mis de côté`)}${t.todo > 0.5 ? ` · <b>${L(`${fmt$(t.todo, false)} to transfer`, `${fmt$(t.todo, false)} à transférer`)}</b> <button type="button" class="btn sm" data-mntransfer>✓ ${L('Transferred', 'Transféré')}</button>` : ` · ✓ ${L('all transferred', 'tout transféré')}`}</p>`; }
/** 3.1.0 / 3.10.2: the next stipend deposit (the 1st's fixed fees or the 15th's rest): the earliest part not received whose date is today or later (or just past). */
function nextStipTileHTML(){
  const T0 = todayIdx(), cur = monthOf(isoOf(T0)), c = [];
  [-2, -1, 0].forEach(k => { const x = stipMonth(monthAdd(cur, k)); if (x.expected != null) x.parts.forEach(p => { if (p.exp != null && !p.got && p.pay >= T0 - 3) c.push({ x, p }); }); });
  c.sort((a, b) => a.p.pay - b.p.pay); const n = c[0]; if (!n) return ''; const { x: s, p } = n;
  return `<div class="mn-tile next"><small>${L('Next stipend', 'Prochaine allocation')}${s.split ? ` · ${p.part === 'fixed' ? L('fixed fees', 'frais fixes') : L('the rest', 'le reste')}` : ''}</small><b>${fmt$(p.exp, p.exp % 1 !== 0)}</b><small>${esc(fmtDay(p.pay, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${esc(monthName(s.m, { month: 'long' }))}${s.partial ? ` (${L(`${s.dp} of ${s.days} days`, `${s.dp} j. sur ${s.days}`)})` : ''}</small></div>`;
}
/** Each reminder can carry its own fix (✓ Transferred, ✓ Claimed…), so a done task never lingers into next month. */
function alertsHTML(){ const a = moneyAlerts(); return a.length ? `<div class="mn-alerts">${a.map(([ic, t, acts]) => `<div class="mn-alert"><span>${ic}</span><div class="mn-alert-b">${esc(t)}${acts?.length ? `<div class="mn-alert-acts">${acts.map(([lab, attr, main]) => `<button type="button" class="btn sm${main ? ' primary' : ''}" ${attr}>${esc(lab)}</button>`).join('')}</div>` : ''}</div></div>`).join('')}</div>` : ''; }
function trendCardHTML(m){
  const s = moneySeries(m); if (s.length < 1 || !s.some(x => x.inc || x.out)) return '';
  const tin = s.reduce((a, x) => a + x.inc, 0), tout = s.reduce((a, x) => a + x.out, 0);
  return `<div class="card mn-card"><div class="card-head"><div><h2>📈 ${L('In and out', 'Entrées et sorties')}</h2><div class="sub">${L(`Last ${s.length} month${s.length > 1 ? 's' : ''}: ${fmt$(tin, false)} in, ${fmt$(tout, false)} out (expenses), ${fmt$(tin - tout, false)} net`, `${s.length} dernier${s.length > 1 ? 's' : ''} mois : ${fmt$(tin, false)} d’entrées, ${fmt$(tout, false)} de dépenses, ${fmt$(tin - tout, false)} net`)}</div></div></div>
    <div class="chartbox" style="height:230px;position:relative;width:100%"><canvas id="chMoney"></canvas></div></div>`;
}
function drawMoneyChart(m){
  if (!$('#chMoney')) return; const s = moneySeries(m), lab = s.map(x => monthName(x.m, { month: 'short' }).replace('.', ''));
  mkChart('chMoney', { type: 'bar', data: { labels: lab, datasets: [
    { label: L('In', 'Entrées'), data: s.map(x => +x.inc.toFixed(2)), backgroundColor: 'rgba(16,185,129,.75)', borderRadius: 5, stack: 's' },
    { label: L('Out', 'Sorties'), data: s.map(x => -x.out.toFixed(2)), backgroundColor: 'rgba(244,63,94,.7)', borderRadius: 5, stack: 's' },
    { type: 'line', label: L('Net', 'Net'), data: s.map(x => +x.net.toFixed(2)), borderColor: cssVar('--accent'), backgroundColor: cssVar('--accent'), tension: .3, pointRadius: 3, stack: 'net' } ] },
    options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: v => fmt$(v, false) } } },
      plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt$(Math.abs(c.raw))}` } } } } });
}
const mnRow = (r, left, right, sub = '') => (isPlanned(r) && (sub = `🗓 ${L('planned', 'prévu')}${sub ? ' · ' + sub : ''}`), `<button type="button" class="mn-row${isPlanned(r) ? ' planned' : ''}" data-mnedit="${r.id}"><span class="mn-rl">${left}${sub ? `<small>${sub}</small>` : ''}</span><span class="mn-rr">${right}</span></button>`);
const dayShort = iso => { const D = parseDate(iso); return D == null ? '' : fmtDay(D, { month: 'short', day: 'numeric' }); };

function enrichCardHTML(m){
  const e = enrichMonth(m), M = MS(), kid = kidName(kidIdx()), pct = x => e.target ? Math.min(100, x / e.target * 100) : 0;
  const diff = e.spent - e.toDate;
  const status = e.future ? '' : e.current
    ? (diff >= 0 ? `<span class="mn-ok">✓ ${L(`On track (${fmt$(diff, false)} ahead of pace)`, `Dans les temps (${fmt$(diff, false)} d’avance)`)}</span>` : `<span class="mn-behind">${L(`${fmt$(-diff, false)} behind pace`, `${fmt$(-diff, false)} de retard`)}</span>`)
      + ` · ${e.left > 0 ? L(`${fmt$(e.left, false)} left: about ${fmt$(e.daysLeft ? e.left / e.daysLeft : e.left)}/day for the ${e.daysLeft} day${e.daysLeft === 1 ? '' : 's'} left`, `${fmt$(e.left, false)} à dépenser : environ ${fmt$(e.daysLeft ? e.left / e.daysLeft : e.left)}/jour pour les ${e.daysLeft} jour${e.daysLeft === 1 ? '' : 's'} restants`) : L('target reached', 'objectif atteint')}`
    : (e.spent >= e.target ? `<span class="mn-ok">✓ ${L('Target reached', 'Objectif atteint')}</span>` : `<span class="mn-behind">${L(`${fmt$(e.target - e.spent, false)} short`, `${fmt$(e.target - e.spent, false)} de moins`)}</span>`);
  const hist = [5, 4, 3, 2, 1, 0].map(k => enrichMonth(monthAdd(m, -k))).filter(x => !x.future && x.counted > 0 && (x.spent || x.m >= (M.since ? monthOf(M.since) : x.m)));
  const hmax = Math.max(1, ...hist.map(x => Math.max(x.spent, x.target)));
  return `<div class="card mn-card"><div class="card-head"><div><h2>💝 ${L(`ADP · $${num$(M.perDay) || 5} a day for ${kid}`, `ADP · ${num$(M.perDay) || 5} $ par jour pour ${kid}`)}</h2>
      <div class="sub">${L('Toys, clothes, books, activities, outings: things for her well-being. Only purchases with a receipt count; used items bought without one don’t.', 'Jouets, vêtements, livres, activités, sorties : pour son bien-être. Seuls les achats avec reçu comptent; les articles usagés achetés sans reçu, non.')}</div></div></div>
    <div class="mn-gauge"><div class="mn-fill${e.spent >= e.target ? ' done' : ''}" style="width:${pct(e.spent)}%"></div>${e.current ? `<div class="mn-pace" style="left:${pct(e.toDate)}%" title="${esc(L('Where you’d be at $5 a day', 'Où vous seriez à 5 $ par jour'))}"></div>` : ''}</div>
    <div class="mn-gl"><b>${fmt$(e.spent)}</b>${e.tfsa ? `<span class="faint"> + ${fmt$(e.tfsa, false)} ${L('TFSA', 'CELI')}</span>` : ''}${e.used ? `<span class="faint"> · ♻️ ${fmt$(e.used, false)} ${L('used, not counted', 'usagé, non compté')}</span>` : ''}<span class="faint"> / ${fmt$(e.target, false)}${e.counted < monthDays(m) ? L(` (from ${dayShort(M.since)})`, ` (depuis le ${dayShort(M.since)})`) : ''}</span></div>
    <p class="mn-status">${status}</p>
    ${Object.keys(e.by).length ? `<div class="chips mn-by">${Object.entries(e.by).sort((a, b) => b[1] - a[1]).map(([t, v]) => `<span class="chip">${expType(t).ic} ${esc(expType(t).n())} ${fmt$(v, false)}</span>`).join('')}</div>` : ''}
    ${monthEndHTML(e)}
    <div class="mn-list">${e.rows.sort((a, b) => a.date < b.date ? 1 : -1).map(r => mnRow(r, `${expType(r.type).ic} ${esc(r.note || expType(r.type).n())}`, isDonated(r) ? `<span class="faint">🎁 ${L('donated', 'donné')}</span>${amt(r) ? `<small>${L('value', 'valeur')} ${fmt$(amt(r), amt(r) % 1 !== 0)}</small>` : ''}` : fmt$(amt(r), amt(r) % 1 !== 0), `${dayShort(r.date)}${expSrc(r) === 'used' ? ' · ♻️ ' + L('used, no receipt', 'usagé, sans reçu') : ''}`)).join('')
      + e.tfsaRows.map(r => mnRow(r, `🏦 ${L('Set aside in the TFSA', 'Mis de côté au CELI')}`, fmt$(amt(r)), r.claimed ? `✓ ${L('transferred', 'transféré')} ${dayShort(r.claimed)}` : L('to transfer', 'à transférer'))).join('') || `<p class="faint mn-none">${L('Nothing yet this month.', 'Rien encore ce mois-ci.')}</p>`}</div>
    ${tfsaLineHTML()}
    ${adpBalanceHTML()}
    ${hist.length > 1 ? `<div class="mn-hist" aria-label="${esc(L('Last months', 'Derniers mois'))}">${hist.map(x => `<div class="mn-hb${x.m === m ? ' on' : ''}" title="${esc(monthName(x.m))}: ${fmt$(x.spent, false)} / ${fmt$(x.target, false)}"><div class="mn-hbar"><i style="height:${x.target / hmax * 100}%" class="t"></i><i style="height:${x.spent / hmax * 100}%" class="s${x.spent >= x.target ? ' ok' : ''}"></i></div><small>${esc(monthName(x.m, { month: 'short' }).replace('.', ''))}</small></div>`).join('')}</div>` : ''}
    <div class="mn-actions"><button type="button" class="btn primary" data-mnadd="expense">＋ ${L('Expense', 'Dépense')}</button><button type="button" class="btn" data-mn="adpreport">📄 ${L('ADP report', 'Rapport ADP')}</button></div></div>`;
}
/** 3.10.0: the running ADP balance since the placement began (ended months), with what's in the TFSA and what isn't yet. */
function adpBalanceHTML(){
  const g = adpLedger(); if (!g || !g.done.length) return '';
  return `<div class="mn-adpbal"><div class="mn-ab-h">🧮 ${L(`ADP since ${monthName(g.start)}`, `ADP depuis ${monthName(g.start)}`)} <small class="faint">${L(`${g.done.length} full month${g.done.length > 1 ? 's' : ''}`, `${g.done.length} mois complet${g.done.length > 1 ? 's' : ''}`)}</small></div>
    <div class="mn-ab-g"><span><small>${L('Received', 'Reçu')}</small><b>${fmt$(g.dep, false)}</b></span><span><small>${L('Spent, with receipts', 'Dépensé, avec reçus')}</small><b>${fmt$(g.spent, false)}</b></span><span class="rem"><small>${L('Not spent', 'Non dépensé')}</small><b>${fmt$(g.unspent, g.unspent % 1 !== 0)}</b></span></div>
    ${g.unspent > 0.5 ? `<small class="faint">${L(`Of that: ${fmt$(g.tfsa, false)} set aside in the TFSA${g.notAside > 0.5 ? `, <b>${fmt$(g.notAside, false)} not set aside yet</b>` : ''}.`, `Dont ${fmt$(g.tfsa, false)} mis de côté au CELI${g.notAside > 0.5 ? `, <b>${fmt$(g.notAside, false)} pas encore mis de côté</b>` : ''}.`)}</small>` : ''}
    ${g.now ? `<small class="faint">${L(`${monthName(g.now.m, { month: 'long' })} so far: ${fmt$(g.now.spent, g.now.spent % 1 !== 0)} of ${fmt$(g.now.target, false)} (not in the balance until the month ends).`, `${monthName(g.now.m, { month: 'long' })} jusqu’ici : ${fmt$(g.now.spent, g.now.spent % 1 !== 0)} sur ${fmt$(g.now.target, false)} (hors du solde jusqu’à la fin du mois).`)}</small>` : ''}</div>`;
}
function tripCardHTML(m){
  const rows = moneyRows().filter(r => monthOf(r.date) === m && (r.kind === 'trip' || (r.kind === 'expense' && claimable(r)))).sort((a, b) => a.date < b.date ? 1 : -1);
  const o = moneyMonth(m), rt = rate();
  return `<div class="card mn-card"><div class="card-head"><div><h2>🚗 ${L('Mileage & claims', 'Kilométrage et réclamations')}</h2><div class="sub">${o.trips.length} ${L(o.trips.length === 1 ? 'trip' : 'trips', o.trips.length === 1 ? 'trajet' : 'trajets')} · ${fmtKm(o.km)}${o.kmMoney != null ? ' · ' + fmt$(o.kmMoney) : ''}${(n => n ? ` · 🗓 ${n} ${L('planned', n === 1 ? 'prévu' : 'prévus')}` : '')(o.planned.filter(r => r.kind === 'trip').length)}${o.unclaimed ? ` · <b>${L(`${fmt$(o.unclaimed)} not claimed yet`, `${fmt$(o.unclaimed)} pas encore réclamés`)}</b>` : ''}</div></div></div>
    ${rt == null ? `<div class="callout info">${L('Set your rate per km in ⚙ to see the reimbursement.', 'Indiquez votre taux par km dans ⚙ pour voir le remboursement.')}</div>` : ''}
    <p class="faint mn-due">📄 ${(c => c ? L(`${monthName(c.m, { month: 'long' })} to claim by ${fmtDay(c.due, { month: 'short', day: 'numeric' })}: ${fmt$(c.total)}`, `${monthName(c.m, { month: 'long' })} à réclamer d’ici le ${fmtDay(c.due, { month: 'short', day: 'numeric' })} : ${fmt$(c.total)}`) : L(`Each month is claimed by the 15th of the next (${monthName(m, { month: 'long' })}: by ${fmtDay(claimDue(m), { month: 'short', day: 'numeric' })})`, `Chaque mois se réclame d’ici le 15 du mois suivant (${monthName(m, { month: 'long' })} : d’ici le ${fmtDay(claimDue(m), { month: 'short', day: 'numeric' })})`))(claimMonths()[0])}</p>
    <div class="mn-list">${rows.map(r => r.kind === 'trip'
      ? mnRow(r, `${r.type === 'auto' ? '🔁 ' : ''}${esc(placeName(r.from))} → ${esc(placeName(r.to))}${String(r.way) === '2' ? ' ⇄' : ''}`, `${fmtKm(tripKm(r))}${tripMoney(r) != null ? `<small>${fmt$(tripMoney(r))}</small>` : ''}`, `${dayShort(r.date)}${r.note ? ' · ' + esc(r.note) : ''}${r.claimed ? ' · ✓ ' + L('claimed', 'réclamé') : ''}`)
      : mnRow(r, `${expType(r.type).ic} ${esc(r.note || expType(r.type).n())}`, fmt$(amt(r)), `${dayShort(r.date)}${r.claimed ? ' · ✓ ' + L('claimed', 'réclamé') : ''}`)).join('') || `<p class="faint mn-none">${L('No trips this month.', 'Aucun trajet ce mois-ci.')}</p>`}</div>
    <div class="mn-actions"><button type="button" class="btn primary" data-mnadd="trip">＋ ${L('Trip', 'Trajet')}</button><button type="button" class="btn" data-mnadd="expense" data-mntype="parking">🅿️ ${L('Parking', 'Stationnement')}</button><button type="button" class="btn" data-mnadd="expense" data-mntype="meal">🍽️ ${L('Meal', 'Repas')}</button></div></div>`;
}
function stipCardHTML(m){
  const s = stipMonth(m), base = stipBase(monthOf(isoOf(todayIdx()))), fixNow = stipFixedBase(monthOf(isoOf(todayIdx()))), sched = stipSched(), T0 = todayIdx();
  const payTxt = fmtDay(s.pay, { weekday: 'short', month: 'short', day: 'numeric' });
  const hist = [5, 4, 3, 2, 1, 0].map(k => stipMonth(monthAdd(m, -k))).filter(x => x.expected != null || x.got);
  const mark = x => x.expected == null ? '' : x.got >= x.expected - 0.005 ? '✓' : x.parts.some(p => p.exp != null && p.got < p.exp - 0.5 && p.pay + 3 <= T0) ? '⚠' : x.got || x.pay1 <= T0 ? '⏳' : '';   // ⚠ only once a part is overdue
  return `<div class="card mn-card"><div class="card-head"><div><h2>🏛️ ${L('Monthly stipend', 'Allocation mensuelle')}</h2><div class="sub">${base != null ? (fixNow != null ? L(`Now ${fmt$(base)} a month, paid the next month: ${fmt$(fixNow)} fixed fees on the 1st, ${fmt$(base - fixNow)} on the 15th`, `Actuellement ${fmt$(base)} par mois, versés le mois suivant : ${fmt$(fixNow)} de frais fixes le 1er, ${fmt$(base - fixNow)} le 15`) : L(`Now ${fmt$(base)} a month, paid the next month on the 1st (fixed fees) and the 15th. Set the fixed fees in ⚙ to track both.`, `Actuellement ${fmt$(base)} par mois, versés le mois suivant le 1er (frais fixes) et le 15. Indiquez les frais fixes dans ⚙ pour suivre les deux.`)) : L('Set the amount in ⚙ or with your first deposit', 'Indiquez le montant dans ⚙ ou au premier dépôt')}</div></div></div>
    <p class="mn-status">${esc(monthName(m))} : ${s.expected != null ? `${L('expected', 'prévu')} <b>${fmt$(s.expected)}</b>${s.partial ? ` <span class="faint">(${L(`${s.dp} of ${s.days} days`, `${s.dp} jours sur ${s.days}`)})</span>` : ''} · ` : ''}${s.got ? `<b>${fmt$(s.got)}</b> ${L('received', 'reçu')}` : s.pay > T0 ? L(`paid by ${payTxt}`, `versé d’ici le ${payTxt}`) : L(`due ${payTxt}, not logged yet`, `prévu le ${payTxt}, pas encore noté`)}${s.expected != null && s.got >= s.expected - 0.5 && Math.abs(s.got - s.expected) > 0.005 ? ` · <span class="mn-behind">${L('different', 'différent')}</span>` : ''}</p>
    ${s.split ? `<div class="mn-parts">${s.parts.map(p => { const pt = fmtDay(p.pay, { weekday: 'short', month: 'short', day: 'numeric' }), ok = p.got >= p.exp - 0.005;
      return `<div class="mn-part${ok ? ' ok' : p.got ? ' warn' : p.pay + 3 <= T0 ? ' late' : ''}"><small>${esc(stipPartName(p.part))}</small><b>${fmt$(p.exp, p.exp % 1 !== 0)}</b><small>${ok ? '✓ ' + L('received', 'reçu') : p.got ? `⚠ ${fmt$(p.got)} ${L('received', 'reçu')}` : esc(pt)}</small></div>`; }).join('')}</div>` : ''}
    ${hist.length > 1 ? `<table class="mn-tbl"><tbody>${hist.map(x => `<tr${x.m === m ? ' class="on"' : ''}><td>${esc(monthName(x.m, { month: 'short', year: 'numeric' }))}</td><td>${x.got ? fmt$(x.got) : '—'}</td><td class="faint">${x.expected != null ? fmt$(x.expected) : ''}</td><td>${mark(x)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${sched.length > 1 ? `<p class="faint mn-sched">${L('Amounts', 'Montants')}: ${sched.map(x => `${fmt$(num$(x.amount), false)}${num$(x.fixed) ? ` (${fmt$(num$(x.fixed), false)} ${L('fixed', 'fixes')})` : ''} ${L('from', 'dès')} ${esc(dayShort(x.from))}`).join(' → ')}</p>` : ''}
    <div class="mn-list">${s.rows.map(r => mnRow(r, `🏛️ ${r.way === 'fixed' || r.way === 'main' ? esc(stipPartName(r.way)) : L('Deposit', 'Dépôt')}${r.note ? ' · ' + esc(r.note) : ''}`, fmt$(amt(r)), dayShort(r.date))).join('')}</div>
    <div class="mn-actions"><button type="button" class="btn primary" data-mnadd="stipend">＋ ${L('Deposit', 'Dépôt')}</button><button type="button" class="btn" data-mn="stipchange">${L('Amount changed', 'Nouveau montant')}</button></div></div>`;
}
function qpipCardHTML(m){
  const ps = parents();
  if (!ps.length) return `<div class="card mn-card"><div class="card-head"><div><h2>👶 ${L('QPIP parental leave', 'Congé parental RQAP')}</h2><div class="sub">${L('Each parent’s leave weeks and the deposits that pay them', 'Les semaines de congé de chaque parent et les dépôts qui les paient')}</div></div></div>
    <div class="mn-actions"><button type="button" class="btn primary" data-mn="addparent">＋ ${L('Set up leave', 'Configurer le congé')}</button></div></div>`;
  return `<div class="card mn-card"><div class="card-head"><div><h2>👶 ${L('QPIP parental leave', 'Congé parental RQAP')}</h2><div class="sub">${L('Weeks run Sunday to Saturday. Tap a parent’s weeks to change them.', 'Les semaines vont du dimanche au samedi. Touchez les semaines d’un parent pour les modifier.')}</div></div></div>
    ${ps.map(p => { const q = qpipStatus(p), mdeps = q.deps.filter(r => monthOf(r.date) === m);
      return `<div class="mn-par"><div class="mn-ph"><b>${esc(p.name || '?')}</b><span class="faint">${L(`${q.nPaid} of ${q.list.length} weeks paid`, `${q.nPaid} semaines payées sur ${q.list.length}`)}${q.due.length ? ` · <span class="mn-behind">${L(`${q.due.length} waiting`, `${q.due.length} en attente`)}</span>` : ''}${q.later.length ? ' · ' + L(`${q.later.length} to come`, `${q.later.length} à venir`) : ''}</span></div>
        <button type="button" class="mn-strip" data-mnweeks="${p.id}" aria-label="${esc(L('Edit leave weeks', 'Modifier les semaines'))}">${q.list.map(x => `<i class="${x.s}" title="${esc(L('Week of ', 'Semaine du ') + fmtDay(x.D, { month: 'short', day: 'numeric' }))}"></i>`).join('') || `<span class="faint">${L('No weeks picked yet: tap to pick them', 'Aucune semaine choisie : touchez pour les choisir')}</span>`}</button>
        <p class="faint mn-qs">${L('Received', 'Reçu')} ${fmt$(q.got)}${q.netWeek ? ` · ${L('about', 'environ')} ${fmt$(q.netWeek)} ${L('net / week (from deposits)', 'net / semaine (selon les dépôts)')}` : q.gross ? ` · ${fmt$(q.gross)} ${L('gross', 'brut')}, ${L('about', 'environ')} ${fmt$(q.netEst)} ${L('net / week (estimate)', 'net / semaine (estimation)')}` : ''}${q.list.length - q.nPaid > 0 && (q.netWeek || q.netEst) ? ` · ${L('still to come about', 'encore environ')} ${fmt$(q.expectedLeft, false)}` : ''}</p>
        <div class="mn-list">${mdeps.map(r => mnRow(r, `💵 ${L('Deposit', 'Dépôt')}`, fmt$(amt(r)), `${dayShort(r.date)} · ${String(r.for || '').split(',').filter(Boolean).map(dayShort).join(', ') || L('weeks not set', 'semaines non indiquées')}`)).join('')}</div></div>`; }).join('')}
    <div class="mn-actions"><button type="button" class="btn primary" data-mnadd="qpip">＋ ${L('Deposit', 'Dépôt')}</button></div></div>`;
}
function incomeCardHTML(m){
  const rows = moneyRows().filter(r => r.kind === 'income' && monthOf(r.date) === m);
  return `<div class="card mn-card"><div class="card-head"><div><h2>💵 ${L('Other income', 'Autres revenus')}</h2><div class="sub">${L('e.g. family allowance', 'p. ex. allocation famille')}</div></div></div>
    <div class="mn-list">${rows.map(r => mnRow(r, `💵 ${esc(r.type || r.note || L('Income', 'Revenu'))}`, fmt$(amt(r)), dayShort(r.date))).join('') || `<p class="faint mn-none">${L('None this month.', 'Aucun ce mois-ci.')}</p>`}</div>
    <div class="mn-actions"><button type="button" class="btn" data-mnadd="income">＋ ${L('Income', 'Revenu')}</button></div></div>`;
}
/** Birth path: plain expense list (no $5 a day). */
function spendCardHTML(m){
  const rows = moneyRows().filter(r => r.kind === 'expense' && monthOf(r.date) === m && forKid(r)).sort((a, b) => a.date < b.date ? 1 : -1);
  return `<div class="card mn-card"><div class="card-head"><div><h2>🧾 ${L('Expenses', 'Dépenses')}</h2></div></div>
    <div class="mn-list">${rows.map(r => mnRow(r, `${expType(r.type).ic} ${esc(r.note || expType(r.type).n())}`, fmt$(amt(r)), dayShort(r.date))).join('') || `<p class="faint mn-none">${L('Nothing yet this month.', 'Rien encore ce mois-ci.')}</p>`}</div>
    <div class="mn-actions"><button type="button" class="btn primary" data-mnadd="expense">＋ ${L('Expense', 'Dépense')}</button></div></div>`;
}

/* ── forms (bottom sheet) ── */
const today = () => isoOf(todayIdx());
function mfOpen(kind, r = null, extra = {}){
  if (!moneyOn() || !canLog()) return;
  const M = MS(), base = { date: today(), child: moneyKid() };
  if (kind === 'trip' && !r) { const lt = M.lastTrip || {}; base.from = lt.from || M.home || M.places[0]?.id || ''; base.to = lt.to || M.places.find(p => p.id !== base.from)?.id || ''; base.way = '2'; }
  if (kind === 'stipend' && !r) { const t = today(); base.for = monthAdd(monthOf(t), -1);   // 3.10.2: paid the month after: the 1st (fixed fees), then the 15th
    const sm = stipMonth(base.for); if (sm.split) { const p = sm.parts.find(x => x.got < x.exp - 0.005) || sm.parts[+t.slice(8) >= 14 ? 1 : 0]; base.way = p.part; base.amount = String(p.exp); } else if (sm.expected != null) base.amount = String(Math.max(0, Math.round((sm.expected - sm.got) * 100) / 100) || sm.expected); }
  if (kind === 'qpip' && !r) base.who = parents()[0]?.id || '';
  if (kind === 'expense' && !r) { base.type = extra.type || ''; base.way = 'new'; if (extra.date) base.date = extra.date; }
  MF = { kind, r: r ? { ...r } : { kind, ...base, ...(extra.type ? { type: extra.type, claim: expType(extra.type).claim ? '1' : '' } : {}) }, edit: !!r, ...extra };
  if (kind === 'qpip' && !r && MF.r.who) MF.r.for = '';
  openSheet(mfTitle(), ''); mfPaint();
  setTimeout(() => $('#m2sheetBody [data-mfv=amount]')?.focus(), 250);
}
function mfTitle(){ const k = MF.kind, e = MF.edit;
  return { expense: e ? L('Expense', 'Dépense') : L('New expense', 'Nouvelle dépense'), trip: e ? L('Trip', 'Trajet') : L('New trip', 'Nouveau trajet'), stipend: L('Stipend deposit', 'Dépôt d’allocation'),
    qpip: L('QPIP deposit', 'Dépôt RQAP'), tfsa: L('TFSA set-aside', 'Mis de côté au CELI'), income: L('Income', 'Revenu'), add: L('Add', 'Ajouter'), settings: L('Money settings', 'Réglages argent'), weeks: L('Leave weeks', 'Semaines de congé'), stipchange: L('New monthly amount', 'Nouveau montant mensuel') }[k] || ''; }
const mfIn = (k, label, type = 'text', extra = '') => `<label class="m2field">${label}<input type="${type}" data-mfv="${k}" value="${esc(MF.r[k] ?? '')}" ${extra}></label>`;
const mfAmt = (label = L('Amount', 'Montant')) => `<label class="m2field mn-amt">${label}<span class="mn-amtw"><input type="text" inputmode="decimal" data-mfv="amount" value="${esc(MF.r.amount ?? '')}" placeholder="0.00" autocomplete="off"><i>$</i></span></label>`;
const mfTiles = (key, opts, cols = 4) => `<div class="mn-tiles${cols}">${opts.map(([v, ic, n, sub]) => `<button type="button" class="m2big m2tog${(key === 'type' ? expTypeIds(MF.r.type).includes(String(v)) : String(key === 'way' ? expSrc(MF.r) : MF.r[key] ?? '') === String(v)) ? ' on' : ''}" data-mfset="${key}" data-v="${esc(v)}"><span class="e">${ic}</span><b>${esc(n)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`).join('')}</div>`;
const mfSave = (label = L('Save', 'Enregistrer')) => `<div class="mn-fa">${MF.edit ? `<button type="button" class="btn danger" data-mfdo="delete">🗑 ${L('Delete', 'Supprimer')}</button>` : ''}<button type="button" class="m2big m2save" data-mfdo="save"><b>✓ ${label}</b></button></div>`;
function mfPaint(){
  const box = $('#m2sheetBody'); if (!box || !MF) return; const r = MF.r, M = MS(); let h = '';
  $('#m2sheetTitle').textContent = mfTitle(); $('#m2pullhint').textContent = '';
  if (MF.kind === 'add') {
    const t = [['expense', '🧾', L('Expense', 'Dépense')], ...(placeMoneyOn() ? [['trip', '🚗', L('Trip', 'Trajet')], ['stipend', '🏛️', L('Stipend', 'Allocation')]] : []), ['qpip', '👶', L('QPIP', 'RQAP')], ['income', '💵', L('Other income', 'Autre revenu')]];
    h = `<div class="mn-tiles3">${t.map(([k, ic, n]) => `<button type="button" class="m2big" data-mfgo="${k}"><span class="e">${ic}</span><b>${esc(n)}</b></button>`).join('')}</div>`;
  } else if (MF.kind === 'expense') {
    const t = expType(r.type);
    const src = expSrc(r), forKidItem = placeMoneyOn() && (!r.type || t.enrich);
    h = mfAmt(src === 'donated' ? L('Estimated value (optional, not counted)', 'Valeur estimée (facultatif, non comptée)') : L('Amount', 'Montant'))
      + (forKidItem ? `<div class="m2lbl">${L('How it came', 'Provenance')}</div>${mfTiles('way', EXP_SRC.map(x => [x.id, x.ic, x.n(), x.sub()]), 3).replace(/data-v="new"([^>]*)class="m2big m2tog sm?"/, '$&')}` : '')
      + `<div class="m2lbl">${L('What for', 'Pour quoi')}${placeMoneyOn() ? ` <span class="faint" style="font-weight:400">${L('· pick several if the receipt mixes them', '· plusieurs si le reçu les mélange')}</span>` : ''}</div>` + mfTiles('type', EXP_TYPES.map(x => [x.id, x.ic, x.n()]))
      + (r.type ? `<p class="m2hint faint">${placeMoneyOn() && t.enrich ? '💝 ' + (r.way === 'used' ? L('Used without a receipt: not counted toward the ADP', 'Usagé sans reçu : non compté dans l’ADP') : r.way === 'donated' ? L('Donated: not counted toward the ADP', 'Donné : non compté dans l’ADP') : L('Counts toward the ADP ($5 a day) with its receipt', 'Compte dans l’ADP (5 $ par jour) avec son reçu')) : t.claim ? '🚗 ' + L('Claimable with your mileage', 'Réclamable avec votre kilométrage') : ''}</p>` : '')
      + (placeMoneyOn() && r.type && !t.enrich ? `<label class="mn-chk"><input type="checkbox" data-mfchk="claim"${r.claim === '1' || r.claim === true ? ' checked' : ''}> ${L('Claimable (reimbursed with mileage)', 'Réclamable (remboursé avec le kilométrage)')}</label>` : '')
      + mfIn('note', L('What was it? (optional)', 'Quoi? (facultatif)'), 'text', `placeholder="${esc(L('e.g. winter boots', 'p. ex. bottes d’hiver'))}"`) + mfIn('date', L('Date', 'Date'), 'date', `data-cx="1"`) + mfSave();
  } else if (MF.kind === 'trip') {
    const pl = M.places, tiles = key => `<div class="mn-tiles3">${pl.map(p => `<button type="button" class="m2big m2tog sm${r[key] === p.id ? ' on' : ''}" data-mfset="${key}" data-v="${p.id}"><span class="e">${esc(p.ic || '📍')}</span><b>${esc(p.name)}</b></button>`).join('')}<button type="button" class="m2big m2tog sm${r[key] && !placeOf(r[key]) ? ' on' : ''}" data-mfother="${key}"><span class="e">✏️</span><b>${L('Other address', 'Autre adresse')}</b></button></div>
      ${r[key] && !placeOf(r[key]) || MF['other_' + key] ? `<label class="m2field"><input type="text" data-mfv="${key}" value="${esc(placeOf(r[key]) ? '' : r[key] || '')}" placeholder="${esc(L('Street address or place name', 'Adresse ou nom de l’endroit'))}"></label>` : ''}`;
    const km = num$(r.km), total = km == null ? null : km * (String(r.way) === '2' ? 2 : 1), purposes = tripPurposes(parseDate(r.date));
    h = (pl.length ? '' : `<div class="callout info">${L('Save your usual places (home, youth centre, hospital) in ⚙ to pick them with one tap.', 'Enregistrez vos endroits habituels (maison, centre jeunesse, hôpital) dans ⚙ pour les choisir d’un geste.')} <button type="button" class="linkbtn" data-mfgo="settings">⚙</button></div>`)
      + `<div class="m2lbl">${L('From', 'Départ')}</div>${tiles('from')}<div class="m2lbl">${L('To', 'Arrivée')}</div>${tiles('to')}
      <div class="m2pills mn-way">${[['1', L('One way', 'Aller simple')], ['2', L('Round trip', 'Aller-retour')]].map(([v, n]) => `<button type="button" class="m2pill${String(r.way || '1') === v ? ' on' : ''}" data-mfset="way" data-v="${v}">${n}</button>`).join('')}</div>
      <div class="mn-kmrow"><label class="m2field">${L('Distance one way (km)', 'Distance aller (km)')}<input type="text" inputmode="decimal" data-mfv="km" value="${esc(r.km ?? '')}" placeholder="—"></label><button type="button" class="btn mn-kmb" data-mfdo="km"${MF.busy ? ' disabled' : ''} title="${esc(L('Driving distance from Google Maps', 'Distance en auto selon Google Maps'))}">${MF.busy ? '…' : '📍 ' + L('Look up', 'Calculer')}</button></div>
      ${MF.look ? `<p class="mn-match faint">📍 ${L('Google matched', 'Google a trouvé')} <b>${esc(MF.look.from)}</b> → <b>${esc(MF.look.to)}</b>. ${L('Not the right place? Add the city or postal code to the address in ⚙.', 'Pas le bon endroit? Ajoutez la ville ou le code postal à l’adresse dans ⚙.')}</p>
        ${(MF.look.routes || []).length > 1 ? `<div class="m2pills mn-routes">${MF.look.routes.map(x => `<button type="button" class="m2pill${num$(r.km) === x.km ? ' on' : ''}" data-mfroute="${x.km}">${esc(fmtKm(x.km))} · ${x.min} min${x.via ? ` · ${esc(x.via)}` : ''}</button>`).join('')}</div>` : ''}` : ''}
      ${total != null ? `<p class="mn-prev"><b>${fmtKm(total)}</b>${rate() != null ? ` × ${fmt$(rate())}/km = <b>${fmt$(total * rate())}</b>` : ''}</p>` : ''}
      ${mfIn('date', L('Date', 'Date'), 'date', `data-cx="1"`)}
      ${purposes.length ? `<div class="m2lbl">${L('Purpose', 'Motif')}</div><div class="m2pills">${purposes.map(p => `<button type="button" class="m2pill${r.note === p ? ' on' : ''}" data-mfset="note" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
      ${mfIn('note', L('Purpose / note', 'Motif / note'), 'text', `placeholder="${esc(L('e.g. Supervised visit', 'p. ex. Visite supervisée'))}"`)}${mfSave()}`;
  } else if (MF.kind === 'stipend') {
    const smo = stipMonth(r.for || monthOf(r.date)), pt = smo.split ? smo.parts.find(p => p.part === r.way) : null, ex = pt ? pt.exp : stipExpected(r.for || monthOf(r.date)), a = num$(r.amount), diff = ex != null && a != null && Math.abs(a - ex) > 0.005 && !smo.partial;
    h = (smo.split ? `<div class="m2pills">${['fixed', 'main'].map(w => `<button type="button" class="m2pill${r.way === w ? ' on' : ''}" data-mfset="way" data-v="${w}">${esc(stipPartName(w))}</button>`).join('')}</div>` : '')
      + mfAmt() + mfIn('date', L('Deposited on', 'Déposé le'), 'date', `max="${today()}" data-cx="1"`)
      + `<div class="m2lbl">${L('For the month of', 'Pour le mois de')}</div><div class="m2pills">${[-2, -1, 0].map(k => monthAdd(monthOf(r.date || today()), k)).map(mm => `<button type="button" class="m2pill${(r.for || monthOf(r.date)) === mm ? ' on' : ''}" data-mfset="for" data-v="${mm}">${esc(monthName(mm, { month: 'long' }))}</button>`).join('')}</div>`
      + (ex != null ? `<p class="m2hint faint">${L('Expected', 'Prévu')}${pt ? ` (${esc(stipPartName(pt.part))})` : ''} ${fmt$(ex)}${(sm => sm.partial ? ` (${L(`${sm.dp} of ${sm.days} days of ${fmt$(sm.base)}`, `${sm.dp} jours sur ${sm.days} de ${fmt$(sm.base)}`)})` : '')(stipMonth(r.for || monthOf(r.date)))}</p>` : '')
      + (ex == null || diff ? `<label class="mn-chk"><input type="checkbox" data-mfchk="newbase"${MF.newbase ? ' checked' : ''}> ${ex == null ? L('Use this as the monthly amount from now on', 'Utiliser ce montant comme montant mensuel à partir de maintenant') : pt ? L(`It changed: make ${a != null ? fmt$(a) : 'this'} the ${pt.part === 'fixed' ? 'fixed fees (1st)' : '15th’s amount'} from ${monthName(r.for || monthOf(r.date), { month: 'long' })}`, `Il a changé : ${a != null ? fmt$(a) : 'ce montant'} devient ${pt.part === 'fixed' ? 'les frais fixes (1er)' : 'le montant du 15'} dès ${monthName(r.for || monthOf(r.date), { month: 'long' })}`) : L(`It changed: make ${a != null ? fmt$(a) : 'this'} the monthly amount from ${monthName(r.for || monthOf(r.date), { month: 'long' })}`, `Il a changé : ${a != null ? fmt$(a) : 'ce montant'} devient le montant mensuel dès ${monthName(r.for || monthOf(r.date), { month: 'long' })}`)}</label>` : '')
      + mfIn('note', L('Note (optional)', 'Note (facultatif)')) + mfSave();
  } else if (MF.kind === 'qpip') {
    const p = parentOf(r.who), q = p ? qpipStatus(p) : null, sel = new Set(String(r.for || '').split(',').filter(Boolean));
    const weeks = q ? q.list.filter(x => x.s !== 'paid' || sel.has(x.w)).filter(x => x.D <= (parseDate(r.date) ?? todayIdx()) + 7) : [];
    h = (parents().length > 1 ? `<div class="m2lbl">${L('Whose leave', 'Le congé de')}</div>` + mfTiles('who', parents().map(x => [x.id, '👤', x.name || '?']), 2) : '')
      + mfAmt(L('Amount deposited', 'Montant déposé')) + mfIn('date', L('Deposited on', 'Déposé le'), 'date', `max="${today()}" data-cx="1"`)
      + (p ? `<div class="m2lbl">${L('Weeks it pays (tap to change)', 'Semaines payées (touchez pour changer)')}</div><div class="m2pills mn-wk">${weeks.map(x => `<button type="button" class="m2pill${sel.has(x.w) ? ' on' : ''}" data-mfweek="${x.w}">${esc(fmtDay(x.D, { month: 'short', day: 'numeric' }))}${x.s === 'due' && !sel.has(x.w) ? ' ⏳' : ''}</button>`).join('') || `<span class="faint">${L('No unpaid weeks before this date: pick the leave weeks first.', 'Aucune semaine impayée avant cette date : choisissez d’abord les semaines de congé.')}</span>`}</div>
        <p class="m2hint faint">${sel.size ? L(`${sel.size} week${sel.size > 1 ? 's' : ''}`, `${sel.size} semaine${sel.size > 1 ? 's' : ''}`) + (num$(r.amount) ? ` · ${fmt$(num$(r.amount) / sel.size)} ${L('per week', 'par semaine')}` : '') : ''}</p>`
        : `<div class="callout info">${L('Add the parent and their leave weeks first.', 'Ajoutez d’abord le parent et ses semaines de congé.')} <button type="button" class="linkbtn" data-mfgo="settings">⚙</button></div>`) + mfSave();
  } else if (MF.kind === 'income') {
    h = mfAmt() + mfIn('type', L('What', 'Quoi'), 'text', `placeholder="${esc(L('e.g. Family allowance', 'p. ex. Allocation famille'))}" list="mnIncList"`) + `<datalist id="mnIncList">${[...new Set(moneyRows().filter(x => x.kind === 'income' && x.type).map(x => x.type))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`
      + mfIn('date', L('Date', 'Date'), 'date', `max="${today()}" data-cx="1"`) + mfIn('note', L('Note (optional)', 'Note (facultatif)')) + mfSave();
  } else if (MF.kind === 'tfsa') {
    h = mfAmt(L('Set aside', 'Mis de côté')) + `<div class="m2lbl">${L('For the month of', 'Pour le mois de')}</div><div class="m2pills">${[-2, -1, 0].map(k => monthAdd(monthOf(today()), k)).map(mm => `<button type="button" class="m2pill${r.for === mm ? ' on' : ''}" data-mfset="for" data-v="${mm}">${esc(monthName(mm, { month: 'long' }))}</button>`).join('')}</div>`
      + `<label class="mn-chk"><input type="checkbox" data-mfchk="claimed"${r.claimed ? ' checked' : ''}> ${L('Transferred to the TFSA', 'Transféré dans le CELI')}</label>` + mfIn('note', L('Note (optional)', 'Note (facultatif)')) + mfSave();
  } else if (MF.kind === 'stipchange') {
    h = mfAmt(L('New monthly amount (both deposits together)', 'Nouveau montant mensuel (les deux dépôts ensemble)')) + mfIn('fixed', L('Of which fixed fees, paid on the 1st (optional)', 'Dont frais fixes, versés le 1er (facultatif)'), 'text', 'inputmode="decimal"') + `<div class="m2lbl">${L('From the month of', 'À partir du mois de')}</div><div class="m2pills">${[0, 1, 2].map(k => monthAdd(monthOf(today()), k)).map(mm => `<button type="button" class="m2pill${MF.r.for === mm ? ' on' : ''}" data-mfset="for" data-v="${mm}">${esc(monthName(mm, { month: 'long' }))}</button>`).join('')}</div>` + mfSave();
  } else if (MF.kind === 'settings') h = settingsHTML();
  else if (MF.kind === 'weeks') h = weeksHTML();
  const pan = box.closest('.m2panel'), wk = box.querySelector('.mn-weeks'), keep = [pan?.scrollTop, wk?.scrollTop, MF.kind + (MF.pid || '')], same = mfPaint.last === keep[2];
  box.innerHTML = h; mfPaint.last = keep[2];
  // 3.0.5: a redraw (e.g. adding a range of weeks) keeps where you were; the week grid opens at this week
  if (same) { if (pan && keep[0] != null) pan.scrollTop = keep[0]; const w2 = box.querySelector('.mn-weeks'); if (w2 && keep[1] != null) w2.scrollTop = keep[1]; }
  else { const w2 = box.querySelector('.mn-weeks'), now = w2?.querySelector('.mn-w.now'); if (w2 && now) w2.scrollTop = now.closest('.mn-wm').offsetTop - w2.offsetTop - 40; }
}
/** Purposes for a trip on a day: that day's visits and appointments (calendar and log). */
function tripPurposes(D){
  if (D == null) return []; const out = [];
  if ((DATA.base?.planned || []).some(v => parseDate(v.date) === D) || DATA.events.some(e => e.d === D && e.k === 'handover')) out.push(L('Supervised visit', 'Visite supervisée'));
  (typeof apptList === 'function' ? apptList() : []).filter(a => a.D === D).forEach(a => out.push(String(a.title || '').split(/\s+[-–—]\s+/)[0].slice(0, 40)));
  DATA.events.filter(e => e.d === D && e.k === 'medical').forEach(() => out.push(L('Medical appointment', 'Rendez-vous médical')));
  return [...new Set(out)].slice(0, 4);
}
function mfValidate(){
  const r = MF.r, a = num$(r.amount);
  if (['expense', 'stipend', 'qpip', 'income', 'stipchange', 'tfsa'].includes(MF.kind) && (a == null || a <= 0) && !(MF.kind === 'expense' && r.way === 'donated')) return L('Enter the amount', 'Indiquez le montant');
  if (MF.kind === 'expense' && !r.type) return L('Pick what it was for', 'Choisissez pour quoi');
  if (MF.kind === 'trip') { if (!r.from || !r.to) return L('Pick where from and where to', 'Choisissez le départ et l’arrivée');
    if (num$(r.km) == null) return L('Enter the distance, or tap Look up', 'Indiquez la distance, ou touchez Calculer'); }
  if (MF.kind === 'qpip' && !r.who) return L('Set up the parent first', 'Configurez d’abord le parent');
  if (MF.kind !== 'stipchange' && !r.date) return L('Pick a date', 'Choisissez une date');
  return '';
}
function mfDoSave(){
  const bad = mfValidate(); if (bad) return toast(bad, true);
  const r = { ...MF.r }, M = MS();
  if (MF.kind === 'stipchange') { M.stipend = [...(M.stipend || []).filter(x => monthOf(x.from) !== r.for), { id: moneyNewId(), from: r.for + '-01', amount: String(num$(r.amount)), ...(num$(r.fixed) > 0 ? { fixed: String(num$(r.fixed)) } : {}) }]; saveSettings(); closeMini(); MF = null; renderMoney(); return toast(L('New monthly amount saved', 'Nouveau montant mensuel enregistré')); }
  if (r.amount != null) r.amount = String(num$(r.amount) ?? '');
  if (r.km != null && r.km !== '') r.km = String(num$(r.km));
  if (MF.kind === 'trip') { r.claim = '1'; M.lastTrip = { from: r.from, to: r.to }; if (num$(r.km) != null && !knownKm(r.from, r.to)) M.dist = { ...(M.dist || {}), [distKey(r.from, r.to)]: num$(r.km) }; saveSettings(); }
  if (MF.kind === 'stipend') { r.for = r.for || monthOf(r.date);
    if (MF.newbase) { const fb = stipFixedBase(r.for), b = stipBase(r.for), a = num$(r.amount), ent = r.way === 'fixed' && b != null ? { amount: String(b - (fb || 0) + a), fixed: String(a) } : r.way === 'main' && fb != null ? { amount: String(fb + a), fixed: String(fb) } : { amount: r.amount };
      M.stipend = [...(M.stipend || []).filter(x => monthOf(x.from) !== r.for), { id: moneyNewId(), from: r.for + '-01', ...ent }]; saveSettings(); } }
  if (r.claim === true) r.claim = '1'; if (r.claim === false) r.claim = '';
  const before = MF.edit ? MONEY.rows.find(x => x.id === r.id) : null, prev = before ? { ...before } : null;
  const saved = moneyPut(r); closeMini(); MF = null;
  if (VIEW !== 'money') setView('money'); else renderMoney(); haptic(10);
  snack(`✓ ${saved.kind === 'trip' ? `${placeName(saved.from)} → ${placeName(saved.to)} · ${fmtKm(tripKm(saved))}` : fmt$(amt(saved))}`, { undo: () => { if (prev) moneyPut(prev); else moneyDrop(saved.id); renderMoney(); } });
}
/* ── settings: $5 a day, places & rate, stipend amounts, parents ── */
function settingsHTML(inSheet = true){
  const M = MS();
  return `<div class="mn-set">
    ${placeMoneyOn() ? `<h4>💝 ${L('For the child’s well-being', 'Pour le bien-être de l’enfant')}</h4>
      <div class="mn-2"><label class="m2field">${L('ADP per day', 'ADP par jour')}<input type="text" inputmode="decimal" data-mss="perDay" value="${esc(M.perDay ?? 5)}"></label><label class="m2field">${L('Placement start', 'Début du placement')}<input type="date" data-mss="since" value="${esc(M.since || '')}" data-cx="1"></label></div>
      <div class="mn-2"><span></span><label class="m2field">${L('Placement end (if any)', 'Fin du placement (s’il y a lieu)')}<input type="date" data-mss="until" value="${esc(M.until || '')}"></label></div>
      <p class="m2hint faint">${L('The month’s target is this × the days in the month (about $150). The placement dates also prorate the first and last month, here and for the stipend.', 'L’objectif du mois est ce montant × les jours du mois (environ 150 $). Les dates du placement calculent aussi au prorata le premier et le dernier mois, ici et pour l’allocation.')}</p>
      <h4>🚗 ${L('Mileage', 'Kilométrage')}</h4>
      <label class="m2field">${L('Reimbursed per km ($)', 'Remboursé par km ($)')}<input type="text" inputmode="decimal" data-mss="rate" value="${esc(M.rate ?? '')}" placeholder="0.50"></label>
      <label class="mn-chk"><input type="checkbox" data-msauto="on"${M.autoVisit?.on ? ' checked' : ''}> ${L('Log a round trip from home for every visit day', 'Noter un aller-retour depuis la maison pour chaque jour de visite')}</label>
      ${M.autoVisit?.on ? `<div class="mn-2"><label class="m2field">${L('To', 'Vers')}<select data-msauto="to"><option value="">—</option>${M.places.filter(p => p.id !== M.home).map(p => `<option value="${p.id}"${M.autoVisit.to === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label class="m2field">${L('From the day', 'À partir du')}<input type="date" data-msauto="from" value="${esc(M.autoVisit.from || M.since || '')}" data-cx="1"></label></div>
        <p class="m2hint faint">${L('Visit days come from the calendar and from logged drop-offs. Each trip can be edited or deleted like any other; a deleted one isn’t added again.', 'Les jours de visite viennent du calendrier et des dépôts notés. Chaque trajet se modifie ou se supprime comme les autres; un trajet supprimé n’est pas rajouté.')}</p>` : ''}
      <div class="m2lbl">${L('Places', 'Endroits')}</div>
      ${M.places.map(p => `<div class="mn-place"><input type="text" class="mn-pic" data-msp="${p.id}" data-k="ic" value="${esc(p.ic || '📍')}" maxlength="4" aria-label="icon"><input type="text" data-msp="${p.id}" data-k="name" value="${esc(p.name)}" placeholder="${esc(L('Name', 'Nom'))}"><input type="text" class="mn-addr" data-msp="${p.id}" data-k="addr" value="${esc(p.addr || '')}" placeholder="${esc(L('Address', 'Adresse'))}"><label class="mn-home" title="${esc(L('Home: where trips start', 'Maison : où les trajets commencent'))}"><input type="radio" name="mnhome" data-mshome="${p.id}"${M.home === p.id ? ' checked' : ''}>🏠</label><button type="button" class="btn sm ghost" data-msdel="${p.id}" aria-label="${esc(L('Remove', 'Retirer'))}">✕</button></div>`).join('')}
      <div class="mn-actions">${M.places.length ? '' : `<button type="button" class="btn" data-msdo="starter">${L('Start with Home, Youth centre, Hospital', 'Commencer avec Maison, Centre jeunesse, Hôpital')}</button>`}<button type="button" class="btn" data-msdo="place">＋ ${L('Place', 'Endroit')}</button></div>
      <h4>🏛️ ${L('Monthly stipend', 'Allocation mensuelle')}</h4>
      ${stipRows().map(x => `<div class="mn-place"><input type="date" data-mst="${x.id}" data-k="from" value="${esc(x.from || '')}" data-cx="1" aria-label="${esc(L('From', 'À partir du'))}"><input type="text" inputmode="decimal" data-mst="${x.id}" data-k="amount" value="${esc(x.amount ?? '')}" placeholder="2400" aria-label="${esc(L('Amount per month', 'Montant par mois'))}"><input type="text" inputmode="decimal" data-mst="${x.id}" data-k="fixed" value="${esc(x.fixed ?? '')}" placeholder="${esc(L('fixed, 1st', 'fixes, 1er'))}" aria-label="${esc(L('Of which fixed fees, paid on the 1st', 'Dont frais fixes, versés le 1er'))}"><button type="button" class="btn sm ghost" data-mstdel="${x.id}" aria-label="${esc(L('Remove', 'Retirer'))}">✕</button></div>`).join('')}
      <div class="mn-actions"><button type="button" class="btn" data-msdo="stip">＋ ${L('Amount from a date', 'Montant à partir d’une date')}</button></div>` : ''}
    <h4>👶 ${L('QPIP parental leave', 'Congé parental RQAP')}</h4>
    ${parents().map(p => `<div class="mn-parset"><div class="mn-place"><input type="text" data-mspar="${p.id}" data-k="name" value="${esc(p.name || '')}" placeholder="${esc(L('Parent', 'Parent'))}"><button type="button" class="btn sm ghost" data-mspardel="${p.id}" aria-label="${esc(L('Remove', 'Retirer'))}">✕</button></div>
      <div class="mn-place"><label class="mn-sal">${L('Salary / year', 'Salaire / an')}<input type="text" inputmode="decimal" data-mspar="${p.id}" data-k="salary" value="${esc(p.salary || '')}" placeholder="${esc(L('optional', 'facultatif'))}"></label><label class="mn-sal">×<input type="text" inputmode="decimal" data-mspar="${p.id}" data-k="pct" value="${esc(p.pct || '75')}" class="mn-pct">%</label></div>
      <div class="mn-place"><label class="mn-sal mn-gross">${L('Gross / week', 'Brut / semaine')}<input type="text" inputmode="decimal" data-mspar="${p.id}" data-k="weekly" value="${esc(p.weekly || '')}" placeholder="${esc(qpipGrossFromSalary(p) ? (Math.round(qpipGrossFromSalary(p) * 100) / 100).toFixed(2) : L('from your QPIP notice', 'selon votre avis RQAP'))}"></label></div>
      <p class="m2hint faint" data-qest="${p.id}">${qpipEstText(p)}</p>
      <div class="mn-actions"><button type="button" class="btn sm" data-mnweeks="${p.id}">📅 ${L(`Leave weeks (${(p.weeks || []).length})`, `Semaines de congé (${(p.weeks || []).length})`)}</button></div></div>`).join('')}
    <p class="m2hint faint">${L('The salary is only for the estimate: QPIP pays the rate you chose (75%, 70% or 55%) of your insurable salary, capped each year ($103,000 in 2026), and withholds Québec and federal income tax. Log what actually lands in your account; once deposits come in, the estimate uses them instead.', 'Le salaire ne sert qu’à l’estimation : le RQAP verse le taux choisi (75 %, 70 % ou 55 %) du salaire assurable, plafonné chaque année (103 000 $ en 2026), et retient l’impôt du Québec et fédéral. Notez ce qui arrive vraiment dans votre compte; dès les premiers dépôts, l’estimation les utilise.')}</p>
    <div class="mn-actions"><button type="button" class="btn" data-msdo="parent">＋ ${L('Parent', 'Parent')}</button></div>
    ${inSheet ? `<div class="mn-fa"><button type="button" class="m2big m2save" data-msdo="done"><b>✓ ${L('Done', 'Terminé')}</b></button></div>` : ''}</div>`;
}
/** Under a parent's salary: the gross (with the cap when it applies) and the estimated net per week. */
function qpipEstText(p){
  const g = qpipGross(p), sal = num$(p.salary), mie = qpipMie(qpipYear(p)), typed = !!num$(p.weekly);
  if (!g) return L('Add the salary, or the gross per week from your QPIP notice, to estimate the net.', 'Ajoutez le salaire, ou le brut par semaine de votre avis RQAP, pour estimer le net.');
  return L(`${typed ? '' : '≈ '}${fmt$(g)} gross${typed ? ' (as entered)' : ''}, about ${fmt$(qpipNetEst(g))} net a week${!typed && sal && sal > mie ? ` (salary capped at ${fmt$(mie, false)} for ${qpipYear(p)})` : ''}`, `${typed ? '' : '≈ '}${fmt$(g)} brut${typed ? ' (tel qu’entré)' : ''}, environ ${fmt$(qpipNetEst(g))} net par semaine${!typed && sal && sal > mie ? ` (salaire plafonné à ${fmt$(mie, false)} pour ${qpipYear(p)})` : ''}`);
}
/** 3.0.4: the same settings in Settings → 💵 Money. */
const moneySetPaneHTML = () => `<p class="hint" style="margin-top:0">${L('Used by the 💵 Money section. Saved in the Sheet’s Config tab, so both phones share them.', 'Utilisés par la section 💵 Argent. Enregistrés dans l’onglet Config de la feuille, partagés par les deux téléphones.')}</p><div id="mnSetPane">${settingsHTML(false)}</div>`;
/** Redraw the money settings wherever they're open (the sheet, Settings), and the section behind. */
function moneySetRepaint(){ if (MF?.kind === 'settings') mfPaint(); const p = $('#mnSetPane'); if (p) p.innerHTML = settingsHTML(false); if (VIEW === 'money') renderMoney(); }
/* ── leave weeks: tap weeks on a grid, or fill a range ── */
function weeksHTML(){
  const p = parentOf(MF.pid); if (!p) return '';
  const q = qpipStatus(p), on = new Set(p.weeks || []), st = new Map(q.list.map(x => [x.w, x.s])), T0 = todayIdx();
  const first = Math.min(weekOf(T0) - 7 * 26, ...q.list.map(x => x.D)), last = Math.max(weekOf(T0) + 7 * 60, ...q.list.map(x => x.D + 7 * 8));
  const months = new Map(); for (let D = weekOf(first); D <= last; D += 7) { const m = monthOf(isoOf(D)); if (!months.has(m)) months.set(m, []); months.get(m).push(D); }
  return `<p class="m2hint faint" style="margin-top:0">${esc(p.name)} : <b data-wkcount>${L(`${on.size} week${on.size === 1 ? '' : 's'} picked`, `${on.size} semaine${on.size === 1 ? '' : 's'} choisie${on.size === 1 ? '' : 's'}`)}</b>. ${L('Tap a week (Sunday’s date) to add or remove it.', 'Touchez une semaine (date du dimanche) pour l’ajouter ou la retirer.')}</p>
    <div class="mn-legend"><span><i class="sel"></i>${L('On leave', 'En congé')}</span><span><i class="paid"></i>${L('Paid', 'Payée')}</span><span><i class="due"></i>${L('Waiting for payment', 'En attente')}</span></div>
    <div class="mn-weeks">${[...months].map(([m, ds]) => `<div class="mn-wm"><b>${esc(monthName(m, { month: 'short', year: '2-digit' }))}</b>${ds.map(D => { const w = isoOf(D), s = st.get(w);
      return `<button type="button" class="mn-w${on.has(w) ? ' sel' : ''}${s === 'paid' ? ' paid' : s === 'due' ? ' due' : ''}${D <= T0 && T0 < D + 7 ? ' now' : ''}" data-mfwk="${w}" aria-pressed="${on.has(w)}">${+w.slice(8)}</button>`; }).join('')}</div>`).join('')}</div>
    <div class="m2lbl">${L('Or a range', 'Ou une période')}</div>
    <div class="mn-2"><label class="m2field">${L('From', 'Du')}<input type="date" data-mfr="a" data-cx="1"></label><label class="m2field">${L('To', 'Au')}<input type="date" data-mfr="b" data-cx="1"></label></div>
    <div class="mn-actions"><button type="button" class="btn" data-mfrng="add">＋ ${L('Add these weeks', 'Ajouter ces semaines')}</button><button type="button" class="btn ghost" data-mfrng="del">− ${L('Remove them', 'Les retirer')}</button></div>
    <div class="mn-fa"><button type="button" class="m2big m2save" data-msdo="weeksdone"><b>✓ ${L('Done', 'Terminé')}</b></button></div>`;
}
function setParent(id, f){ const M = MS(); M.parents = parents().map(p => p.id === id ? f({ ...p }) : p); saveSettings(); }

/* ── claim report: trips + claimable expenses (+ optional $5/day list), print / copy / CSV, mark as claimed ── */
function claimRows(c){
  const inRange = r => r.date >= c.from && r.date <= c.to && !isPlanned(r) && (!c.open || !r.claimed);
  const trips = moneyRows().filter(r => r.kind === 'trip' && inRange(r)).sort((a, b) => a.date < b.date ? -1 : 1);
  const exps = moneyRows().filter(r => r.kind === 'expense' && claimable(r) && inRange(r)).sort((a, b) => a.date < b.date ? -1 : 1);
  const enr = c.enrich ? moneyRows().filter(r => isEnrich(r) && adpCounts(r) && r.date >= c.from && r.date <= c.to && forKid(r)).sort((a, b) => a.date < b.date ? -1 : 1) : [];
  const km = trips.reduce((s, r) => s + tripKm(r), 0), kmM = rate() == null ? null : km * rate(), ex = exps.reduce((s, r) => s + amt(r), 0);
  const tfsa = c.enrich ? moneyRows().filter(r => r.kind === 'tfsa' && r.for && r.for + '-01' >= c.from.slice(0, 7) + '-01' && r.for + '-01' <= c.to && forKid(r)) : [];
  return { trips, exps, enr, tfsa, km, kmM, ex, total: (kmM || 0) + ex, enrTotal: enr.filter(r => !isDonated(r)).reduce((s, r) => s + amt(r), 0), tfsaTotal: tfsa.reduce((s, r) => s + amt(r), 0) };
}
function renderClaim(root){
  const c = UIM.claim, x = claimRows(c), kid = kidName(kidIdx()), rt = rate();
  const d = iso => fmtDay(parseDate(iso), { year: 'numeric', month: 'short', day: 'numeric' });
  root.innerHTML = `<div class="mn-bar noprint"><button type="button" class="btn sm ghost" data-mn="claimclose">← ${L('Money', 'Argent')}</button><span class="mn-sp"></span>
      <button type="button" class="btn sm" data-mn="print">🖨 ${L('Print / PDF', 'Imprimer / PDF')}</button><button type="button" class="btn sm" data-mn="copy">📋 ${L('Copy', 'Copier')}</button><button type="button" class="btn sm" data-mn="csv">⬇ CSV</button></div>
    <div class="card noprint mn-copts"><div class="mn-2"><label class="m2field">${L('From', 'Du')}<input type="date" data-mnc="from" value="${c.from}" data-cx="1"></label><label class="m2field">${L('To', 'Au')}<input type="date" data-mnc="to" value="${c.to}" data-cx="1"></label></div>
      <div class="m2pills">${[[0, L('This month', 'Ce mois-ci')], [-1, L('Last month', 'Mois dernier')]].map(([k, n]) => `<button type="button" class="m2pill" data-mncm="${k}">${n}</button>`).join('')}</div>
      <label class="mn-chk"><input type="checkbox" data-mncc="open"${c.open ? ' checked' : ''}> ${L('Only what hasn’t been claimed yet', 'Seulement ce qui n’a pas encore été réclamé')}</label>
      <label class="mn-chk"><input type="checkbox" data-mncc="enrich"${c.enrich ? ' checked' : ''}> ${L('Add the list of spending for the child’s well-being', 'Ajouter la liste des dépenses pour le bien-être de l’enfant')}</label></div>
    <div class="card mn-doc" id="claimDoc">
      <h2>${L('Mileage and expense claim', 'Réclamation de kilométrage et de dépenses')}</h2>
      <p class="mn-dmeta">${esc(kid)} · ${d(c.from)} – ${d(c.to)}${ME.name ? ` · ${L('Prepared by', 'Préparé par')} ${esc(ME.name)}` : ''} · ${new Date().toLocaleDateString(FRL() ? 'fr-CA' : 'en-CA')}</p>
      <h3>🚗 ${L('Trips', 'Déplacements')}</h3>
      ${x.trips.length ? `<div class="mn-tw"><table class="mn-dt"><thead><tr><th>${L('Date', 'Date')}</th><th>${L('From', 'Départ')}</th><th>${L('To', 'Arrivée')}</th><th>${L('Purpose', 'Motif')}</th><th></th><th class="n">km</th>${rt != null ? `<th class="n">$</th>` : ''}</tr></thead><tbody>
        ${x.trips.map(r => `<tr><td>${d(r.date)}</td><td>${esc(placeName(r.from))}<small>${esc(placeOf(r.from) ? placeAddr(r.from) : '')}</small></td><td>${esc(placeName(r.to))}<small>${esc(placeOf(r.to) ? placeAddr(r.to) : '')}</small></td><td>${esc(r.note || '')}</td><td>${String(r.way) === '2' ? L('round trip', 'aller-retour') : L('one way', 'aller')}</td><td class="n">${(Math.round(tripKm(r) * 10) / 10).toLocaleString(FRL() ? 'fr-CA' : 'en-CA')}</td>${rt != null ? `<td class="n">${fmt$(tripMoney(r))}</td>` : ''}</tr>`).join('')}
        <tr class="tot"><td colspan="5">${L('Total', 'Total')}${rt != null ? ` (${fmt$(rt)}/km)` : ''}</td><td class="n">${fmtKm(x.km)}</td>${rt != null ? `<td class="n">${fmt$(x.kmM)}</td>` : ''}</tr></tbody></table></div>` : `<p class="faint">${L('No trips in this period.', 'Aucun déplacement dans cette période.')}</p>`}
      <h3>🧾 ${L('Expenses', 'Dépenses')}</h3>
      ${x.exps.length ? `<div class="mn-tw"><table class="mn-dt"><thead><tr><th>${L('Date', 'Date')}</th><th>${L('Type', 'Type')}</th><th>${L('Details', 'Détails')}</th><th class="n">$</th></tr></thead><tbody>
        ${x.exps.map(r => `<tr><td>${d(r.date)}</td><td>${esc(expType(r.type).n())}</td><td>${esc(r.note || '')}</td><td class="n">${fmt$(amt(r))}</td></tr>`).join('')}
        <tr class="tot"><td colspan="3">${L('Total', 'Total')}</td><td class="n">${fmt$(x.ex)}</td></tr></tbody></table></div>` : `<p class="faint">${L('No claimable expenses in this period.', 'Aucune dépense réclamable dans cette période.')}</p>`}
      <p class="mn-grand">${L('Amount claimed', 'Montant réclamé')} : <b>${fmt$(x.total)}</b>${rt == null && x.trips.length ? ` <span class="faint">(${L('+ mileage: set a rate per km', '+ kilométrage : indiquez un taux par km')})</span>` : ''}</p>
      ${c.enrich ? `<h3>💝 ${L('Spending for the child’s well-being', 'Dépenses pour le bien-être de l’enfant')}</h3>
        ${x.enr.length || x.tfsa.length ? `<div class="mn-tw"><table class="mn-dt"><thead><tr><th>${L('Date', 'Date')}</th><th>${L('Type', 'Type')}</th><th>${L('Details', 'Détails')}</th><th>${L('Receipt', 'Reçu')}</th><th class="n">$</th></tr></thead><tbody>${x.enr.map(r => `<tr><td>${d(r.date)}</td><td>${esc(expType(r.type).n())}</td><td>${esc(r.note || '')}</td><td>${esc({ new: L('yes', 'oui'), used: L('used, no receipt', 'usagé, sans reçu'), donated: L('donated', 'donné') }[expSrc(r)])}</td><td class="n">${isDonated(r) ? '—' : fmt$(amt(r))}</td></tr>`).join('')}
          ${x.tfsa.map(r => `<tr><td>${d(r.date)}</td><td>${L('TFSA', 'CELI')}</td><td>${L(`Set aside for ${monthName(r.for, { month: 'long', year: 'numeric' })}`, `Mis de côté pour ${monthName(r.for, { month: 'long', year: 'numeric' })}`)}</td><td></td><td class="n">${fmt$(amt(r))}</td></tr>`).join('')}
          <tr class="tot"><td colspan="4">${L('Total', 'Total')}</td><td class="n">${fmt$(x.enrTotal + x.tfsaTotal)}</td></tr></tbody></table></div>` : `<p class="faint">${L('None in this period.', 'Aucune dans cette période.')}</p>`}` : ''}
    </div>
    ${x.trips.length + x.exps.length ? `<div class="mn-actions noprint"><button type="button" class="btn primary" data-mn="markclaimed">✓ ${L('Mark these as claimed', 'Marquer comme réclamés')}</button></div>` : ''}`;
}
function claimText(){
  const c = UIM.claim, x = claimRows(c), rt = rate(), lines = [L('Mileage and expense claim', 'Réclamation de kilométrage et de dépenses') + ` · ${kidName(kidIdx())} · ${c.from} – ${c.to}`, ''];
  x.trips.forEach(r => lines.push(`${r.date}  ${placeName(r.from)} → ${placeName(r.to)}${String(r.way) === '2' ? ' ⇄' : ''}  ${r.note || ''}  ${fmtKm(tripKm(r))}${rt != null ? '  ' + fmt$(tripMoney(r)) : ''}`));
  if (x.trips.length) lines.push(`${L('Total', 'Total')}: ${fmtKm(x.km)}${x.kmM != null ? ' = ' + fmt$(x.kmM) : ''}`, '');
  x.exps.forEach(r => lines.push(`${r.date}  ${expType(r.type).n()}  ${r.note || ''}  ${fmt$(amt(r))}`));
  if (x.exps.length) lines.push(`${L('Total', 'Total')}: ${fmt$(x.ex)}`, '');
  lines.push(`${L('Amount claimed', 'Montant réclamé')}: ${fmt$(x.total)}`); return lines.join('\n');
}
function claimCSV(){
  const c = UIM.claim, x = claimRows(c), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rt = rate();
  const rows = [['Date', 'Kind', 'From', 'To', 'Purpose / details', 'Way', 'Km', 'Amount']];
  x.trips.forEach(r => rows.push([r.date, 'trip', placeName(r.from), placeName(r.to), r.note || '', String(r.way) === '2' ? 'round trip' : 'one way', Math.round(tripKm(r) * 10) / 10, rt != null ? (tripMoney(r)).toFixed(2) : '']));
  x.exps.forEach(r => rows.push([r.date, r.type, '', '', r.note || '', '', '', amt(r).toFixed(2)]));
  if (c.enrich) x.enr.forEach(r => rows.push([r.date, 'well-being: ' + r.type, '', '', r.note || '', '', '', amt(r).toFixed(2)]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `claim-${c.from}-${c.to}.csv`; document.body.appendChild(a); a.click(); a.remove();
}

/* ── 3.10.0: ADP report: each receipted purchase (date, item, price, receipt no.), month by month, and the balance — for the caseworker, with the receipt scans ── */
function adpReportRows(c){
  const g = adpLedger(monthOf(c.from), monthOf(c.to)); if (!g) return null;
  const inR = r => r.date >= c.from && r.date <= c.to, n = { i: 0 };
  const months = g.months.map(e => ({ ...e, buys: e.rows.filter(r => adpCounts(r) && inR(r)).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).map(r => ({ r, no: ++n.i })),
    used: e.rows.filter(r => expSrc(r) === 'used' && inR(r)).sort((a, b) => a.date < b.date ? -1 : 1) }));
  return { g, months, all: adpLedger() };
}
function renderAdp(root){
  const c = UIM.adp, x = adpReportRows(c), kid = kidName(kidIdx());
  const d = iso => fmtDay(parseDate(iso), { year: 'numeric', month: 'short', day: 'numeric' }), dm = iso => fmtDay(parseDate(iso), { month: 'short', day: 'numeric' }), $$f = v => fmt$(v);
  const pills = [['all', L('Since the start', 'Depuis le début')], [0, L('This month', 'Ce mois-ci')], [-1, L('Last month', 'Mois dernier')]];
  const body = !x ? `<p class="faint">${L('Set the ADP per day and the placement start in Money settings.', 'Indiquez l’ADP par jour et le début du placement dans les réglages Argent.')}</p>` : `
      <div class="mn-tw"><table class="mn-dt adp"><thead><tr><th>#</th><th>${L('Date', 'Date')}</th><th>${L('Item', 'Article')}</th><th>${L('Type', 'Type')}</th><th class="n">${L('Price', 'Prix')}</th></tr></thead><tbody>
      ${x.months.map(e => `<tr class="mh"><td colspan="5">${esc(monthName(e.m))}${e.counted < monthDays(e.m) ? ` <span class="faint">(${L(`${e.counted} days`, `${e.counted} jours`)})</span>` : ''}</td></tr>
        ${e.buys.map(({ r, no }) => `<tr><td class="faint">${no}</td><td>${dm(r.date)}</td><td>${esc(r.note || expType(r.type).n())}</td><td>${esc(expType(r.type).n())}</td><td class="n">${$$f(amt(r))}</td></tr>`).join('') || `<tr><td></td><td colspan="4" class="faint">${L('No purchases with a receipt.', 'Aucun achat avec reçu.')}</td></tr>`}
        <tr class="tot"><td colspan="4">${L(`Spent ${fmt$(e.spent)} of the ${fmt$(e.target)} allowance`, `Dépensé ${fmt$(e.spent)} sur l’allocation de ${fmt$(e.target)}`)}${e.ended ? (e.unspent > 0.005 ? ` · ${L('not spent', 'non dépensé')} ${fmt$(e.unspent)}${e.tfsa ? ` (${L('TFSA', 'CELI')} ${fmt$(Math.min(e.tfsa, e.unspent))})` : ''}` : '') : ` · ${L('month in progress', 'mois en cours')}`}</td><td class="n">${fmt$(e.spent)}</td></tr>
        ${c.used && e.used.length ? e.used.map(r => `<tr class="usedr"><td></td><td>${dm(r.date)}</td><td>${esc(r.note || expType(r.type).n())}</td><td>♻️ ${L('used, no receipt: not counted', 'usagé, sans reçu : non compté')}</td><td class="n faint">${$$f(amt(r))}</td></tr>`).join('') : ''}`).join('')}
      </tbody></table></div>
      <h3>🧮 ${L('ADP balance', 'Solde ADP')}</h3>
      <table class="mn-dt mn-bal"><tbody>
        <tr><td>${L(`Received (${x.g.done.length} full month${x.g.done.length === 1 ? '' : 's'}${x.g.done.length ? `, ${monthName(x.g.done[0].m, { month: 'short', year: 'numeric' })} – ${monthName(x.g.done.at(-1).m, { month: 'short', year: 'numeric' })}` : ''})`, `Reçu (${x.g.done.length} mois complet${x.g.done.length === 1 ? '' : 's'}${x.g.done.length ? `, ${monthName(x.g.done[0].m, { month: 'short', year: 'numeric' })} – ${monthName(x.g.done.at(-1).m, { month: 'short', year: 'numeric' })}` : ''})`)}</td><td class="n">${fmt$(x.g.dep)}</td></tr>
        <tr><td>${L('Spent, with receipts', 'Dépensé, avec reçus')}</td><td class="n">${fmt$(x.g.spent)}</td></tr>
        <tr class="tot"><td>${L('Not spent', 'Non dépensé')}</td><td class="n">${fmt$(x.g.unspent)}</td></tr>
        <tr><td>&nbsp;&nbsp;${L('set aside in the TFSA', 'mis de côté au CELI')}</td><td class="n">${fmt$(x.g.tfsa)}</td></tr>
        <tr><td>&nbsp;&nbsp;${L('not set aside yet', 'pas encore mis de côté')}</td><td class="n">${fmt$(x.g.notAside)}</td></tr>
        ${x.g.now && c.to >= x.g.now.m + '-01' ? `<tr><td class="faint">${L(`${monthName(x.g.now.m, { month: 'long' })} (in progress): spent so far`, `${monthName(x.g.now.m, { month: 'long' })} (en cours) : dépensé jusqu’ici`)}</td><td class="n faint">${fmt$(x.g.now.spent)} / ${fmt$(x.g.now.target)}</td></tr>` : ''}
      </tbody></table>
      ${x.all && (x.all.done.length !== x.g.done.length) ? `<p class="faint">${L(`Since the start (${monthName(x.all.start)}): ${fmt$(x.all.unspent)} not spent, ${fmt$(x.all.tfsa)} of it in the TFSA.`, `Depuis le début (${monthName(x.all.start)}) : ${fmt$(x.all.unspent)} non dépensés, dont ${fmt$(x.all.tfsa)} au CELI.`)}</p>` : ''}
      <p class="faint">${L('Only purchases with a receipt count. # = the receipt’s number in the attached scans.', 'Seuls les achats avec reçu comptent. # = le numéro du reçu dans les numérisations jointes.')}</p>`;
  root.innerHTML = `<div class="mn-bar noprint"><button type="button" class="btn sm ghost" data-mn="adpclose">← ${L('Money', 'Argent')}</button><span class="mn-sp"></span>
      <button type="button" class="btn sm" data-mn="print">🖨 ${L('Print / PDF', 'Imprimer / PDF')}</button><button type="button" class="btn sm" data-mn="adpcopy">📋 ${L('Copy', 'Copier')}</button><button type="button" class="btn sm" data-mn="adpcsv">⬇ CSV</button></div>
    <div class="card noprint mn-copts"><div class="mn-2"><label class="m2field">${L('From', 'Du')}<input type="date" data-mna="from" value="${c.from}" data-cx="1"></label><label class="m2field">${L('To', 'Au')}<input type="date" data-mna="to" value="${c.to}" data-cx="1"></label></div>
      <div class="m2pills">${pills.map(([k, n]) => `<button type="button" class="m2pill" data-mnam="${k}">${n}</button>`).join('')}</div>
      <label class="mn-chk"><input type="checkbox" data-mnac="used"${c.used ? ' checked' : ''}> ${L('Also list used items bought without a receipt (not counted)', 'Lister aussi les articles usagés sans reçu (non comptés)')}</label></div>
    <div class="card mn-doc" id="claimDoc">
      <h2>${L('ADP: spending for the child’s well-being', 'ADP : dépenses pour le bien-être de l’enfant')}</h2>
      <p class="mn-dmeta">${esc(kid)} · ${d(c.from)} – ${d(c.to)} · ${L(`$${num$(MS().perDay) || 5} a day`, `${num$(MS().perDay) || 5} $ par jour`)}${ME.name ? ` · ${L('Prepared by', 'Préparé par')} ${esc(ME.name)}` : ''} · ${new Date().toLocaleDateString(FRL() ? 'fr-CA' : 'en-CA')}</p>
      ${body}
    </div>`;
}
function adpRange(k){ const cur = monthOf(today());
  if (k === 'all') { const s = MS().since || ((adpStartMonth() || cur) + '-01'); return { from: s, to: today() }; }
  const m = monthAdd(cur, +k); return { from: m + '-01', to: +k === 0 ? today() : `${m}-${String(monthDays(m)).padStart(2, '0')}` }; }
function adpText(){
  const c = UIM.adp, x = adpReportRows(c); if (!x) return ''; const lines = [L('ADP', 'ADP') + ` · ${kidName(kidIdx())} · ${c.from} – ${c.to}`, ''];
  x.months.forEach(e => { lines.push(monthName(e.m)); e.buys.forEach(({ r, no }) => lines.push(`  #${no}  ${r.date}  ${r.note || expType(r.type).n()}  ${fmt$(amt(r))}`));
    if (c.used) e.used.forEach(r => lines.push(`  —  ${r.date}  ${r.note || expType(r.type).n()}  ${fmt$(amt(r))}  (${L('used, no receipt: not counted', 'usagé, sans reçu : non compté')})`));
    lines.push(`  ${L('Spent', 'Dépensé')} ${fmt$(e.spent)} / ${fmt$(e.target)}${e.ended ? ` · ${L('not spent', 'non dépensé')} ${fmt$(e.unspent)}` : ` · ${L('in progress', 'en cours')}`}`, ''); });
  lines.push(`${L('Received', 'Reçu')}: ${fmt$(x.g.dep)}`, `${L('Spent, with receipts', 'Dépensé, avec reçus')}: ${fmt$(x.g.spent)}`, `${L('Not spent', 'Non dépensé')}: ${fmt$(x.g.unspent)} (${L('TFSA', 'CELI')} ${fmt$(x.g.tfsa)} · ${L('not set aside yet', 'pas encore mis de côté')} ${fmt$(x.g.notAside)})`);
  return lines.join('\n');
}
function adpCSV(){
  const c = UIM.adp, x = adpReportRows(c); if (!x) return; const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Receipt #', 'Date', 'Month', 'Item', 'Type', 'Price', 'Counted']];
  x.months.forEach(e => { e.buys.forEach(({ r, no }) => rows.push([no, r.date, e.m, r.note || '', r.type || '', amt(r).toFixed(2), 'yes']));
    if (c.used) e.used.forEach(r => rows.push(['', r.date, e.m, r.note || '', r.type || '', amt(r).toFixed(2), 'no (used, no receipt)'])); });
  rows.push([], ['', '', '', 'Received (full months)', '', x.g.dep.toFixed(2)], ['', '', '', 'Spent with receipts', '', x.g.spent.toFixed(2)], ['', '', '', 'Not spent', '', x.g.unspent.toFixed(2)], ['', '', '', 'Set aside in TFSA', '', x.g.tfsa.toFixed(2)], ['', '', '', 'Not set aside yet', '', x.g.notAside.toFixed(2)]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `adp-${c.from}-${c.to}.csv`; document.body.appendChild(a); a.click(); a.remove();
}

/* ── events ── */
function wireMoney(){
  const root = $('#moneyRoot'); if (!root) return;
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-mn]'), add = e.target.closest('[data-mnadd]'), ed = e.target.closest('[data-mnedit]'), wk = e.target.closest('[data-mnweeks]'), cm = e.target.closest('[data-mncm]');
    if (add) return mfOpen(add.dataset.mnadd, null, add.dataset.mntype ? { type: add.dataset.mntype } : {});
    const mis = e.target.closest('[data-mnmissing]'), tf = e.target.closest('[data-mntfsa]'), tr = e.target.closest('[data-mntransfer]');
    if (mis) return mfOpen('expense', null, { date: mis.dataset.mnmissing });
    if (tf) { const en = enrichMonth(tf.dataset.mntfsa); if (en.left < 0.5) return; const r = moneyPut({ kind: 'tfsa', date: today(), for: en.m, amount: String(Math.round(en.left * 100) / 100), child: moneyKid() });
      renderMoney(); haptic(10); return snack(L(`✓ ${fmt$(en.left, false)} set aside for ${monthName(en.m, { month: 'long' })}`, `✓ ${fmt$(en.left, false)} mis de côté pour ${monthName(en.m, { month: 'long' })}`), { undo: () => { moneyDrop(r.id); renderMoney(); } }); }
    const clm = e.target.closest('[data-mnclaimed]'), crp = e.target.closest('[data-mnclaimrep]');
    if (clm) { const m = clm.dataset.mnclaimed, when = today(), list = moneyRows().filter(r => claimable(r) && !r.claimed && monthOf(r.date) === m);
      list.forEach(r => moneyPut({ ...r, claimed: when })); renderMoney(); haptic(10);
      return snack(L(`✓ ${monthName(m, { month: 'long' })} marked as claimed`, `✓ ${monthName(m, { month: 'long' })} marqué comme réclamé`), { undo: () => { list.forEach(r => moneyPut({ ...r, claimed: '' })); renderMoney(); } }); }
    if (crp) { const m = crp.dataset.mnclaimrep; UIM.claim = { from: m + '-01', to: `${m}-${String(monthDays(m)).padStart(2, '0')}`, open: true, enrich: false }; scrollTo(0, 0); return renderMoney(); }
    if (tr) { const list = tfsaTotals().rows.filter(r => !r.claimed), when = today(); list.forEach(r => moneyPut({ ...r, claimed: when })); renderMoney();
      return snack(L('✓ Marked as transferred', '✓ Marqué comme transféré'), { undo: () => { list.forEach(r => moneyPut({ ...r, claimed: '' })); renderMoney(); } }); }
    if (ed) { const r = MONEY.rows.find(x => x.id === ed.dataset.mnedit); if (r) mfOpen(r.kind, r); return; }
    if (wk) { mfPaint.last = null; MF = { kind: 'weeks', pid: wk.dataset.mnweeks, r: {} }; openSheet(mfTitle(), ''); return mfPaint(); }
    const am = e.target.closest('[data-mnam]'); if (am) { Object.assign(UIM.adp, adpRange(am.dataset.mnam)); return renderMoney(); }
    if (cm) { const mm = monthAdd(monthOf(today()), +cm.dataset.mncm); UIM.claim.from = mm + '-01'; UIM.claim.to = `${mm}-${String(monthDays(mm)).padStart(2, '0')}`; return renderMoney(); }
    if (!b) return; const a = b.dataset.mn;
    if (a === 'prev' || a === 'next') { UIM.m = monthAdd(UIM.m, a === 'prev' ? -1 : 1); return renderMoney(); }
    if (a === 'now') { UIM.m = monthOf(today()); return renderMoney(); }
    if (a === 'add') { MF = { kind: 'add', r: {} }; openSheet(mfTitle(), ''); return mfPaint(); }
    if (a === 'settings') return openSettings('money');   // 3.0.4: its own section in Settings
    if (a === 'addparent') { const M = MS(); M.parents = [...parents(), { id: moneyNewId(), name: ME.name || '', weekly: '', weeks: [] }]; saveSettings(); return openSettings('money'); }
    if (a === 'stipchange') { MF = { kind: 'stipchange', r: { for: monthOf(today()), amount: '' } }; openSheet(mfTitle(), ''); return mfPaint(); }
    if (a === 'claim') { const m = claimMonths()[0]?.m || UIM.m; /* 3.2.0: the oldest month still to claim */ UIM.claim = { from: m + '-01', to: `${m}-${String(monthDays(m)).padStart(2, '0')}`, open: true, enrich: false }; return renderMoney(); }
    if (a === 'claimclose') { UIM.claim = null; return renderMoney(); }
    if (a === 'print') { document.body.classList.add('print-claim'); setTimeout(() => window.print(), 50); return; }   // afterprint removes print-claim (event-wiring)
    if (a === 'copy') { if (await copyText(claimText())) toast(L('Copied', 'Copié')); return; }
    if (a === 'csv') return claimCSV();
    if (a === 'adpreport') { UIM.adp = { ...adpRange('all'), used: false }; scrollTo(0, 0); return renderMoney(); }
    if (a === 'adpclose') { UIM.adp = null; return renderMoney(); }
    if (a === 'adpcopy') { if (await copyText(adpText())) toast(L('Copied', 'Copié')); return; }
    if (a === 'adpcsv') return adpCSV();
    if (a === 'markclaimed') { const x = claimRows(UIM.claim), when = today(), list = [...x.trips, ...x.exps];
      list.forEach(r => moneyPut({ ...r, claimed: when })); renderMoney(); snack(L(`✓ ${list.length} marked as claimed`, `✓ ${list.length} marqués comme réclamés`), { undo: () => { list.forEach(r => moneyPut({ ...r, claimed: '' })); renderMoney(); } }); }
  });
  root.addEventListener('change', e => { const t = e.target;
    if (t.dataset.mnc) { UIM.claim[t.dataset.mnc] = t.value; renderMoney(); }
    if (t.dataset.mncc) { UIM.claim[t.dataset.mncc] = t.checked; renderMoney(); }
    if (t.dataset.mna) { UIM.adp[t.dataset.mna] = t.value; renderMoney(); }
    if (t.dataset.mnac) { UIM.adp[t.dataset.mnac] = t.checked; renderMoney(); } });
  // the sheet
  const sb = $('#m2sheetBody'); wireMoneySettings(sb);
  sb?.addEventListener('click', async e => {
    if (!MF) return; const t = e.target;
    const set = t.closest('[data-mfset]'), go = t.closest('[data-mfgo]'), oth = t.closest('[data-mfother]'), doo = t.closest('[data-mfdo]'), wk = t.closest('[data-mfweek]'), gw = t.closest('[data-mfwk]'), rng = t.closest('[data-mfrng]'), wd = t.closest('[data-msdo=weeksdone]');
    if (go) { const k = go.dataset.mfgo; if (k === 'settings') { closeMini(); MF = null; return openSettings('money'); } return mfOpen(k); }
    if (set && set.dataset.mfset === 'type' && MF.kind === 'expense' && placeMoneyOn()) {   // 3.10.1: ADP types toggle together (toys + books); others stay single
      const v = set.dataset.v, cur = expTypeIds(MF.r.type), multi = expType1(v).enrich && cur.length && cur.every(x => expType1(x).enrich);
      const next = !multi ? [v] : cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
      MF.r.type = next.join(','); MF.r.claim = next.length && expType(MF.r.type).claim ? '1' : ''; haptic(5); return mfPaint(); }
    if (set) { const k = set.dataset.mfset, v = set.dataset.v; MF.r[k] = k === 'note' && MF.r.note === v ? '' : v; MF['other_' + k] = false;
      if (k === 'type' && placeMoneyOn()) MF.r.claim = expType(v).claim ? '1' : '';
      if (k === 'who' && MF.kind === 'qpip') MF.r.for = '';
      if ((k === 'for' || k === 'way') && MF.kind === 'stipend' && !MF.amtTouched) { const sm = stipMonth(MF.r.for || monthOf(MF.r.date)), p = sm.split ? sm.parts.find(x => x.part === MF.r.way) || sm.parts[0] : null;
        if (p && MF.r.way !== p.part) MF.r.way = p.part; const ex = p ? p.exp : sm.expected; if (ex != null) MF.r.amount = String(ex); }
      if ((k === 'from' || k === 'to') && MF.kind === 'trip') { MF.look = null; const km = knownKm(MF.r.from, MF.r.to); if (km != null) MF.r.km = String(km); else if (MF.r.from && MF.r.to && placeAddr(MF.r.from) && placeAddr(MF.r.to) && moneyCanSync()) setTimeout(() => mfKm(), 0); }
      haptic(5); return mfPaint(); }
    if (oth) { const k = oth.dataset.mfother; MF['other_' + k] = true; if (placeOf(MF.r[k])) MF.r[k] = ''; mfPaint(); setTimeout(() => $(`#m2sheetBody [data-mfv="${k}"]`)?.focus(), 30); return; }
    const rt = t.closest('[data-mfroute]'); if (rt && MF.kind === 'trip') { MF.r.km = rt.dataset.mfroute; const M = MS(); M.dist = { ...(M.dist || {}), [distKey(MF.r.from, MF.r.to)]: num$(rt.dataset.mfroute) }; saveSettings(); haptic(5); return mfPaint(); }   // the route you drove
    if (wk) { const sel = new Set(String(MF.r.for || '').split(',').filter(Boolean)); sel.has(wk.dataset.mfweek) ? sel.delete(wk.dataset.mfweek) : sel.add(wk.dataset.mfweek); MF.r.for = [...sel].sort().join(','); MF.touchedWeeks = true; haptic(5); return mfPaint(); }
    if (gw) { const w = gw.dataset.mfwk; let on = false; setParent(MF.pid, p => { const s = new Set(p.weeks || []); s.has(w) ? s.delete(w) : s.add(w); on = s.has(w); p.weeks = [...s].sort(); return p; });
      gw.classList.toggle('sel', on); gw.setAttribute('aria-pressed', String(on)); haptic(5);   // 3.0.5: just that week (a redraw lost the scroll position)
      const n = (parentOf(MF.pid)?.weeks || []).length, c = $('#m2sheetBody [data-wkcount]'); if (c) c.textContent = L(`${n} week${n === 1 ? '' : 's'} picked`, `${n} semaine${n === 1 ? '' : 's'} choisie${n === 1 ? '' : 's'}`);
      const sp = $('#mnSetPane'); if (sp) sp.innerHTML = settingsHTML(false); if (VIEW === 'money') renderMoney(); return; }
    if (rng) { const a = parseDate($('#m2sheetBody [data-mfr=a]')?.value), b = parseDate($('#m2sheetBody [data-mfr=b]')?.value); if (a == null || b == null || b < a) return toast(L('Pick both dates', 'Choisissez les deux dates'), true);
      setParent(MF.pid, p => { const s = new Set(p.weeks || []); for (let D = weekOf(a); D <= b; D += 7) rng.dataset.mfrng === 'add' ? s.add(isoOf(D)) : s.delete(isoOf(D)); p.weeks = [...s].sort(); return p; }); mfPaint(); return renderMoney(); }
    if (wd) { closeMini(); MF = null; return moneySetRepaint(); }
    if (doo) { const a = doo.dataset.mfdo;
      if (a === 'save') return mfDoSave();
      if (a === 'km') return mfKm();
      if (a === 'delete') { const r = MONEY.rows.find(x => x.id === MF.r.id); if (!r) return; const prev = { ...r }; moneyDrop(r.id); closeMini(); MF = null; renderMoney(); snack(L('Deleted', 'Supprimé'), { undo: () => { moneyPut(prev); renderMoney(); } }); } }
  });
  sb?.addEventListener('input', e => { if (!MF) return; const t = e.target;
    if (t.dataset.mfv) { MF.r[t.dataset.mfv] = t.value;
      if (MF.kind === 'qpip' && t.dataset.mfv === 'amount' && !MF.touchedWeeks) { const p = parentOf(MF.r.who); if (p) MF.r.for = qpipGuess(p, num$(t.value), MF.r.date).join(','); clearTimeout(MF.pt); MF.pt = setTimeout(() => { const pos = t.selectionStart; mfPaint(); const i = $('#m2sheetBody [data-mfv=amount]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch {} } }, 500); }
      if (MF.kind === 'trip' && t.dataset.mfv === 'km') { const p = $('#m2sheetBody .mn-prev'); const km = num$(t.value); if (p && km != null) { const tot = km * (String(MF.r.way) === '2' ? 2 : 1); p.innerHTML = `<b>${fmtKm(tot)}</b>${rate() != null ? ` × ${fmt$(rate())}/km = <b>${fmt$(tot * rate())}</b>` : ''}`; } }
      if (MF.kind === 'stipend' && t.dataset.mfv === 'amount') { MF.amtTouched = true; clearTimeout(MF.pt); MF.pt = setTimeout(() => { const pos = t.selectionStart; mfPaint(); const i = $('#m2sheetBody [data-mfv=amount]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch {} } }, 600); }
      return; }
  });
  sb?.addEventListener('change', e => { if (!MF) return; const t = e.target;
    if (t.dataset.mfchk) { if (t.dataset.mfchk === 'newbase') MF.newbase = t.checked; else if (t.dataset.mfchk === 'claimed') MF.r.claimed = t.checked ? today() : ''; else MF.r[t.dataset.mfchk] = t.checked ? '1' : ''; }
    if (t.dataset.mfv === 'date' && (MF.kind === 'trip' || MF.kind === 'qpip' || MF.kind === 'stipend')) mfPaint(); });
}
/* ── money settings: the same handlers in the sheet and in Settings → 💵 Money ── */
function wireMoneySettings(box){
  if (!box || box.dataset.mnset) return; box.dataset.mnset = '1';
  box.addEventListener('click', e => { const t = e.target;
    const ms = t.closest('[data-msdo]'), del = t.closest('[data-msdel]'), sdel = t.closest('[data-mstdel]'), pdel = t.closest('[data-mspardel]'), pw = t.closest('[data-mnweeks]');
    if (!ms && !del && !sdel && !pdel && !pw) return; if (ms?.dataset.msdo === 'weeksdone') return;
    e.stopPropagation(); const M = MS();
    if (pw) { mfPaint.last = null; MF = { kind: 'weeks', pid: pw.dataset.mnweeks, r: {} }; if (!$('#m2sheet')?.classList.contains('on')) openSheet(mfTitle(), ''); return mfPaint(); }
    if (del) { M.places = M.places.filter(p => p.id !== del.dataset.msdel); if (M.home === del.dataset.msdel) M.home = ''; saveSettings(); return moneySetRepaint(); }
    if (sdel) { M.stipend = stipRows().filter(x => x.id !== sdel.dataset.mstdel); saveSettings(); return moneySetRepaint(); }
    if (pdel) { const p = parentOf(pdel.dataset.mspardel); if (p && (p.weeks || []).length && !confirm(L(`Remove ${p.name || 'this parent'} and their leave weeks? Deposits stay.`, `Retirer ${p.name || 'ce parent'} et ses semaines de congé? Les dépôts restent.`))) return;
      M.parents = parents().filter(x => x.id !== pdel.dataset.mspardel); saveSettings(); return moneySetRepaint(); }
    const a = ms.dataset.msdo;
    if (a === 'place') { M.places = [...M.places, { id: moneyNewId(), ic: '📍', name: '', addr: '' }]; saveSettings(); moneySetRepaint(); return setTimeout(() => [...box.querySelectorAll('[data-k=name]')].at(-1)?.focus(), 30); }
    if (a === 'starter') { M.places = [['🏠', L('Home', 'Maison')], ['🏢', L('Youth centre', 'Centre jeunesse')], ['🏥', L('Hospital', 'Hôpital')]].map(([ic, name]) => ({ id: moneyNewId(), ic, name, addr: '' })); M.home = M.places[0].id; saveSettings(); return moneySetRepaint(); }
    if (a === 'stip') { const id = moneyNewId(); M.stipend = [...stipRows(), { id, from: today(), amount: '' }]; saveSettings(); moneySetRepaint(); return setTimeout(() => box.querySelector(`[data-mst="${id}"][data-k=amount]`)?.focus(), 30); }
    if (a === 'parent') { M.parents = [...parents(), { id: moneyNewId(), name: '', weekly: '', weeks: [] }]; saveSettings(); return moneySetRepaint(); }
    if (a === 'done') { saveSettings(); closeMini(); MF = null; return renderMoney(); }
  }, true);
  box.addEventListener('input', e => { const t = e.target; if (t.dataset.mfv) return;
    const M = MS();
    if (t.dataset.mss) { M[t.dataset.mss] = t.value; saveSettings(); renderMoney(); }
    if (t.dataset.msp) { M.places = M.places.map(p => p.id === t.dataset.msp ? { ...p, [t.dataset.k]: t.value } : p); saveSettings(); }
    if (t.dataset.mst && t.dataset.k) { M.stipend = stipRows().map(x => x.id === t.dataset.mst ? { ...x, [t.dataset.k]: t.value } : x); saveSettings(); }   // 3.0.5: by id (rows were mixed up by index)
    if (t.dataset.mspar) { setParent(t.dataset.mspar, p => ({ ...p, [t.dataset.k]: t.value })); }
    if (t.dataset.mspar && ['salary', 'pct', 'weekly'].includes(t.dataset.k)) { const p = parentOf(t.dataset.mspar), el = box.querySelector(`[data-qest="${t.dataset.mspar}"]`); if (p && el) el.textContent = qpipEstText(p);
      const gi = box.querySelector(`[data-mspar="${t.dataset.mspar}"][data-k=weekly]`), gs = p && qpipGrossFromSalary(p); if (gi && t.dataset.k !== 'weekly') gi.placeholder = gs ? (Math.round(gs * 100) / 100).toFixed(2) : L('from your QPIP notice', 'selon votre avis RQAP'); }
    if (VIEW === 'money' && !t.dataset.mss) renderMoney(); });
  box.addEventListener('change', e => { const t = e.target; if (t.dataset.mshome) { MS().home = t.dataset.mshome; saveSettings(); }
    if (t.dataset.msauto) { const M = MS(), a = { ...(M.autoVisit || {}) }; if (t.dataset.msauto === 'on') { a.on = t.checked; if (a.on && !a.to) a.to = M.places.find(p => p.id !== M.home && /jeunesse|youth|centre|center/i.test(p.name))?.id || M.places.find(p => p.id !== M.home)?.id || ''; if (a.on && !a.from) a.from = M.since || isoOf(todayIdx()); } else a[t.dataset.msauto] = t.value;
      M.autoVisit = a; saveSettings(); moneySetRepaint(); return; }
    if (t.dataset.mst && t.dataset.k) { MS().stipend = stipRows().map(x => x.id === t.dataset.mst ? { ...x, [t.dataset.k]: t.value } : x); saveSettings(); if (VIEW === 'money') renderMoney(); }   // some date pickers only send “change”
    if (t.dataset.mss) { MS()[t.dataset.mss] = t.value; saveSettings(); if (VIEW === 'money') renderMoney(); } });
}
async function mfKm(){
  if (!MF || MF.kind !== 'trip' || MF.busy) return; const r = MF.r;
  if (!r.from || !r.to) return toast(L('Pick where from and where to', 'Choisissez le départ et l’arrivée'), true);
  MF.busy = true; mfPaint();
  try { const j = await lookupKm(r.from, r.to); if (MF?.kind === 'trip') { MF.r.km = String(j.km); MF.look = j; } }   // 3.2.0: the matched addresses and the routes show under the field
  catch (e) { toast(String(e.message || e), true); }
  if (MF) { MF.busy = false; mfPaint(); }
}
