/* ═══════════════════════════════════════════════════════════════════
   V9 · 💵 MONEY — data: records, sync with the Sheet's Money tab (script v1.14+), settings, the sums
   Records: expense · trip · stipend · qpip · income (see the V9 spec). Settings live in S.money (Config tab).
   Never sent to viewer keys, never in caseworker or doctor reports.
   ═══════════════════════════════════════════════════════════════════ */
const LS_MONEY = 'bld.money.v1';
let MONEY = (() => { const m = lsGet(LS_MONEY, null) || {}; return { rows: m.rows || [], dirty: m.dirty || {} }; })();
const moneyRows = () => MONEY.rows.filter(r => !r.del);
const MONEY_DEF = { perDay: 5, rate: '', since: '', until: '', places: [], home: '', dist: {}, stipend: [], parents: [], lastTrip: null };
/** The money settings, with defaults filled in place (the same object every time, so changes made through it stick). */
const MS = () => { if (!S.money || typeof S.money !== 'object') S.money = {}; for (const k in MONEY_DEF) if (S.money[k] === undefined) S.money[k] = JSON.parse(JSON.stringify(MONEY_DEF[k])); return S.money; };
const moneyOn = () => mod('money') && !viewOnly();
const placeMoneyOn = () => mod('placementMoney') && !viewOnly();

/* ── amounts ── */
const num$ = v => { const s = String(v ?? '').replace(/[\s$]/g, '').replace(/,(\d{1,2})$/, '.$1').replace(/,/g, ''); const n = parseFloat(s); return Number.isFinite(n) ? n : null; };
const fmt$ = (n, cents = true) => n == null ? '—' : new Intl.NumberFormat(FRL() ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n);
const fmtKm = n => `${(Math.round(n * 10) / 10).toLocaleString(FRL() ? 'fr-CA' : 'en-CA')} km`;
const amt = r => num$(r.amount) || 0;

/* ── types of expenses: icon, name, counts toward the $5/day, claimable by default ── */
const EXP_TYPES = [
  ['toys', '🧸', 'Toys', 'Jouets', 1, 0], ['clothes', '👕', 'Clothes', 'Vêtements', 1, 0], ['books', '📚', 'Books', 'Livres', 1, 0],
  ['shoes', '👟', 'Shoes', 'Chaussures', 1, 0], ['activities', '🎨', 'Activities & classes', 'Activités et cours', 1, 0], ['crafts', '🖍️', 'Arts & crafts', 'Bricolage', 1, 0],
  ['music', '🎵', 'Music', 'Musique', 1, 0], ['outings', '🎟️', 'Outings', 'Sorties', 1, 0], ['outdoor', '⛄', 'Outdoor & sports', 'Plein air et sports', 1, 0],
  ['gear', '🛏️', 'Gear & furniture', 'Équipement et meubles', 1, 0], ['keepsakes', '📸', 'Photos & keepsakes', 'Photos et souvenirs', 1, 0],
  ['care', '🧴', 'Basic care (diapers, food…)', 'Soins de base (couches, nourriture…)', 0, 0], ['health', '💊', 'Health', 'Santé', 0, 0],
  ['parking', '🅿️', 'Parking', 'Stationnement', 0, 1], ['meal', '🍽️', 'Meal', 'Repas', 0, 1], ['other', '➕', 'Other', 'Autre', 1, 0],
].map(([id, ic, en, fr, enrich, claim]) => ({ id, ic, n: () => L(en, fr), enrich: !!enrich, claim: !!claim }));
const expType1 = id => EXP_TYPES.find(t => t.id === id) || EXP_TYPES.at(-1);
/** 3.10.1: an ADP receipt can be for several things (Type “toys,books”): combined icon and name; kept as one item. */
const expTypeIds = v => [...new Set(String(v || '').split(',').map(x => x.trim()).filter(Boolean))];
const expType = id => { const ids = expTypeIds(id); if (ids.length < 2) return expType1(ids[0] ?? id); const ts = ids.map(expType1);
  return { id: ids.join(','), ic: ts.map(t => t.ic).join(''), n: () => ts.map(t => t.n()).join(' + '), enrich: ts.every(t => t.enrich), claim: ts[0].claim, multi: true }; };
/** 3.1.0: how an item came: new (with a receipt), used (e.g. Marketplace, no receipt), donated (listed, not counted). Kept in the Way column. */
const EXP_SRC = [['new', '🧾', 'New', 'Neuf', 'receipt', 'reçu'], ['used', '♻️', 'Used', 'Usagé', 'no receipt · not for ADP', 'sans reçu · hors ADP'], ['donated', '🎁', 'Donated', 'Donné', 'not counted', 'non compté']]
  .map(([id, ic, en, fr, sen, sfr]) => ({ id, ic, n: () => L(en, fr), sub: () => L(sen, sfr) }));
const expSrc = r => r.kind === 'expense' && ['used', 'donated'].includes(r.way) ? r.way : 'new';
const expSrcOf = id => EXP_SRC.find(x => x.id === id) || EXP_SRC[0];
const isDonated = r => expSrc(r) === 'donated';
/* 3.8.5: only spending with a receipt counts toward the ADP ($5 a day); used items bought without one, and donations, don't */
const adpCounts = r => expSrc(r) === 'new';
const isEnrich = r => r.kind === 'expense' && (r.enrich === '0' || r.enrich === false ? false : expType(r.type).enrich);

/* ── dates ── */
const monthOf = iso => String(iso || '').slice(0, 7);
const monthDays = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
const monthFirst = m => parseDate(m + '-01');
const monthAdd = (m, n) => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthName = (m, o = { month: 'long', year: 'numeric' }) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 15).toLocaleDateString(FRL() ? 'fr-CA' : 'en-CA', o); };
/** QPIP weeks run Sunday to Saturday: the Sunday that starts D's week. */
const weekOf = D => D - dsJS(D).getDay();
const weekIso = D => isoOf(weekOf(D));

/* ── child: expenses and stipend are per child when there are several ── */
const moneyKid = () => multiKid() ? kidName(kidIdx()) : '';
const forKid = r => !multiKid() || !r.child || r.child === kidName(kidIdx());

/* ── changes and sync (newer “at” wins, deletions kept as tombstones) ── */
function moneyNewId(){ return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function moneyPut(r){
  r = { ...r, at: Date.now(), by: ME.name || '' }; if (!r.id) r.id = moneyNewId();
  const i = MONEY.rows.findIndex(x => x.id === r.id); if (i >= 0) MONEY.rows[i] = { ...MONEY.rows[i], ...r, del: false }; else MONEY.rows.push({ ...r, del: false });
  MONEY.dirty[r.id] = 1; moneySave(); return r;
}
function moneyDrop(id){ const r = MONEY.rows.find(x => x.id === id); if (!r) return; r.del = true; r.at = Date.now(); MONEY.dirty[id] = 1; moneySave(); }
function moneySave(){ lsSet(LS_MONEY, MONEY); moneyPushSoon(); }
const moneyCanSync = () => DATA?.source === 'live' && S.endpoint && !viewOnly() && SCRIPT_SEEN && cmpVer(SCRIPT_SEEN, '1.14') >= 0;
let MONEY_T = null, MONEY_BUSY = false, MONEY_ERR = '';
function moneyPushSoon(){ clearTimeout(MONEY_T); if (moneyCanSync()) MONEY_T = setTimeout(moneyPush, 900); }
async function moneyPush(){
  if (!moneyCanSync() || MONEY_BUSY) return; const ids = Object.keys(MONEY.dirty); if (!ids.length) return;
  MONEY_BUSY = true;
  try { const rows = MONEY.rows.filter(r => ids.includes(r.id)), j = await cfgPost({ action: 'money', rows });
    ids.forEach(id => delete MONEY.dirty[id]); moneyMerge(j.money); MONEY_ERR = ''; }
  catch (e) { MONEY_ERR = String(e.message || e); }
  MONEY_BUSY = false; lsSet(LS_MONEY, MONEY); if (VIEW === 'money') renderMoney();
}
function moneyMerge(list){
  if (!Array.isArray(list)) return false; let ch = false; const m = new Map(MONEY.rows.map(r => [r.id, r]));
  list.forEach(x => { const r = { ...x, at: Number(x.at) || 0, del: x.del === true || x.del === '1' || x.del === 'TRUE' }; const cur = m.get(r.id);
    if (!cur) { MONEY.rows.push(r); m.set(r.id, r); ch = true; } else if (r.at > (cur.at || 0) && !MONEY.dirty[r.id]) { Object.assign(cur, r); ch = true; } });
  if (ch) lsSet(LS_MONEY, MONEY); return ch;
}
/** Every load from the Sheet. */
function moneyFromServer(list){ const ch = moneyMerge(list); setTimeout(() => { if (autoTrips() && VIEW === 'money') renderMoney(); }, 0); if (Object.keys(MONEY.dirty).length) moneyPushSoon(); return ch; }

/* ── $5 a day ── */
/** Spending toward the child's well-being in a month: target, target so far (pace), spent, by type. */
function enrichMonth(m){
  const M = MS(), per = num$(M.perDay) || 0, first = monthFirst(m), days = monthDays(m), last = first + days - 1, T0 = todayIdx();
  const since = M.since ? parseDate(M.since) : null, until = M.until ? parseDate(M.until) : null, from = since != null && since > first ? since : first, to = until != null && until < last ? until : last;
  const counted = Math.max(0, to - from + 1), soFar = T0 < from ? 0 : Math.max(0, Math.min(T0, to) - from + 1);
  const rows = moneyRows().filter(r => isEnrich(r) && monthOf(r.date) === m && forKid(r)), paid = rows.filter(r => !isDonated(r)), cnt = rows.filter(adpCounts);
  const spent = cnt.reduce((s, r) => s + amt(r), 0), by = {};
  cnt.forEach(r => { const ids = expTypeIds(r.type); if (!ids.length) ids.push('other'); ids.forEach(t => by[t] = (by[t] || 0) + amt(r) / ids.length); });   // a mixed receipt is split evenly between its types
  // 3.1.0: what's left at the end of the month can be set aside in the child's TFSA; spent + set aside = the month is settled
  const tfsaRows = moneyRows().filter(r => r.kind === 'tfsa' && r.for === m && forKid(r)), tfsa = tfsaRows.reduce((s, r) => s + amt(r), 0);
  const target = per * counted, left = Math.max(0, target - spent - tfsa), daysLeft = Math.max(0, to - Math.max(T0, from) + 1);   // today counts
  const ended = T0 > to, settled = target > 0 && spent + tfsa >= target - 0.5;
  return { m, target, toDate: per * soFar, spent, rows, by, left, daysLeft, current: T0 >= first && T0 <= last, future: T0 < first, counted, tfsa, tfsaRows, ended, settled,
    donated: rows.filter(isDonated), used: paid.filter(r => expSrc(r) === 'used').reduce((s, r) => s + amt(r), 0) };
}

/** Months that ended below the target and aren't settled yet (most recent first), for the month-end tally. */
function enrichOpen(){
  const out = [], cur = monthOf(isoOf(todayIdx()));
  for (let k = 1; k <= 6; k++) { const m = monthAdd(cur, -k), e = enrichMonth(m); if (e.target > 0 && e.ended && !e.settled) out.push(e); }
  const c = enrichMonth(cur); if (c.target > 0 && c.daysLeft <= 3 && !c.settled) out.unshift(c);   // the last days of this month too
  return out;
}
/** The child's TFSA: everything set aside, and what still has to be transferred. */
function tfsaTotals(){ const rows = moneyRows().filter(r => r.kind === 'tfsa' && forKid(r)); return { rows, total: rows.reduce((s, r) => s + amt(r), 0), todo: rows.filter(r => !r.claimed).reduce((s, r) => s + amt(r), 0) }; }

/* 3.10.0: the ADP balance: each month's allowance minus what was spent with receipts, since the placement began.
   A month spent past its allowance counts as fully spent (your own money doesn't carry over). The month in progress is shown apart. */
function adpStartMonth(){ const M = MS(); if (M.since) return monthOf(M.since);
  const ds = moneyRows().filter(r => isEnrich(r) && forKid(r)).map(r => monthOf(r.date)).filter(Boolean).sort(); return ds[0] || null; }
function adpLedger(fromM, toM){
  if (!(num$(MS().perDay) > 0)) return null; const start = adpStartMonth(); if (!start) return null;
  const cur = monthOf(isoOf(todayIdx())), a = fromM && fromM > start ? fromM : start, b = toM && toM < cur ? toM : cur, months = [];
  for (let m = a, k = 0; m <= b && k < 240; m = monthAdd(m, 1), k++) { const e = enrichMonth(m); if (e.counted > 0) months.push({ ...e, unspent: Math.max(0, e.target - e.spent) }); }
  const done = months.filter(x => x.ended), sum = (l, f) => l.reduce((t, x) => t + f(x), 0);
  const dep = sum(done, x => x.target), spent = sum(done, x => Math.min(x.spent, x.target)), unspent = sum(done, x => x.unspent), tfsa = sum(done, x => Math.min(x.tfsa, x.unspent));
  return { months, done, now: months.find(x => !x.ended) || null, dep, spent, unspent, tfsa, notAside: Math.max(0, unspent - tfsa), start };
}

/* ── mileage ── */
const placeOf = id => MS().places.find(p => p.id === id);
const placeName = v => placeOf(v)?.name || v || '?';
const placeAddr = v => placeOf(v)?.addr || v || '';
const tripKm = r => (num$(r.km) || 0) * (String(r.way) === '2' ? 2 : 1);
const rate = () => num$(MS().rate);
const tripMoney = r => rate() == null ? null : tripKm(r) * rate();
const claimable = r => r.kind === 'trip' || (r.kind === 'expense' && (r.claim === true || r.claim === '1' || r.claim === 'true'));
const distKey = (a, b) => [placeAddr(a).trim().toLowerCase(), placeAddr(b).trim().toLowerCase()].join('|');
/** 3.2.0: distances saved by v1.14 lookups (no country bias, first route only) may be off: forget them once. */
function distMigrate(){ const M = MS(); if (M.distV !== 2) { M.dist = {}; M.distV = 2; saveSettings(); } }
function knownKm(a, b){ distMigrate(); const d = MS().dist || {}; return d[distKey(a, b)] ?? d[distKey(b, a)] ?? null; }
async function lookupKm(a, b){
  const from = placeAddr(a), to = placeAddr(b); if (!from || !to) throw new Error(L('Both places need an address', 'Les deux endroits doivent avoir une adresse'));
  if (!moneyCanSync()) throw new Error(L('Distances come from your Sheet’s script (v1.14 or later)', 'Les distances viennent du script de votre feuille (v1.14 ou plus)'));
  const j = await cfgPost({ action: 'distance', from, to }); if (!j.ok) throw new Error(j.error || 'distance');
  distMigrate(); const M = MS(); M.dist = { ...(M.dist || {}), [distKey(a, b)]: j.km }; saveSettings(); return j;
}

/* ── 3.2.0: a round trip logged automatically for every visit day (home → the place you pick, e.g. the youth centre).
   One per day, with a fixed id so both phones make the same record; deleting one keeps it deleted. ── */
const autoVisitDays = (from, to) => { const out = []; for (let D = from; D <= to; D++) { const m = DAYS.get(D); if (m?.visit || (typeof plannedVisit === 'function' && plannedVisit(D))) out.push(D); } return out; };
function autoTripsNeedKm(){ const M = MS(), a = M.autoVisit || {}; return !!(a.on && M.home && a.to && knownKm(M.home, a.to) == null); }
function autoTrips(){
  const M = MS(), a = M.autoVisit || {}; if (!a.on || !M.home || !a.to || !placeMoneyOn()) return 0;
  const km = knownKm(M.home, a.to); if (km == null) return 0;
  const T0 = todayIdx(), start = parseDate(a.from || M.since || isoOf(T0 - 30)) ?? T0 - 30; let n = 0;
  const have = new Set(MONEY.rows.filter(r => r.kind === 'trip').map(r => r.id === 'auto-' + r.date ? r.date : (!r.del && r.to === a.to ? r.date : null)).filter(Boolean));
  autoVisitDays(start, T0).forEach(D => { const iso = isoOf(D); if (have.has(iso)) return;
    moneyPut({ id: 'auto-' + iso, kind: 'trip', date: iso, from: M.home, to: a.to, km: String(km), way: '2', note: L('Supervised visit', 'Visite supervisée'), type: 'auto', claim: '1' }); n++; });
  return n;
}

/* ── 3.2.0: claims: a month's mileage and claimable expenses are claimed by the 15th of the next month ── */
const claimDue = m => monthFirst(monthAdd(m, 1)) + 14;
function claimMonths(){   // past months with something not claimed yet, oldest first
  const cur = monthOf(isoOf(todayIdx())), by = {};
  moneyRows().filter(r => claimable(r) && !r.claimed && monthOf(r.date) < cur).forEach(r => { const m = monthOf(r.date); by[m] = (by[m] || 0) + (r.kind === 'trip' ? tripMoney(r) || 0 : amt(r)); });
  return Object.keys(by).sort().map(m => ({ m, total: by[m], due: claimDue(m) }));
}

/* ── stipend: a schedule of monthly amounts with “from” dates; the latest one that has started is the baseline ── */
/** Every stipend amount as entered (each with an id, in date order; incomplete ones too, for editing). */
function stipRows(){ const M = MS(); let ch = false; M.stipend = (M.stipend || []).map(x => x.id ? x : (ch = true, { ...x, id: moneyNewId() }));
  if (ch) saveSettings(); return [...M.stipend].sort((a, b) => (a.from || '9') < (b.from || '9') ? -1 : (a.from || '9') > (b.from || '9') ? 1 : 0); }
const stipSched = () => [...(MS().stipend || [])].filter(x => x.from && num$(x.amount) != null).sort((a, b) => a.from < b.from ? -1 : 1);
/** The full monthly amount in force for a month. */
function stipBase(m){ let v = null; stipSched().forEach(x => { if (monthOf(x.from) <= m) v = num$(x.amount); }); return v; }
/** Days of a month the child is placed (from the placement start to its end, if set). */
function placedDays(m){ const M = MS(), first = monthFirst(m), last = first + monthDays(m) - 1, a = M.since ? parseDate(M.since) : null, b = M.until ? parseDate(M.until) : null;
  return Math.max(0, Math.min(last, b ?? last) - Math.max(first, a ?? first) + 1); }
/** 3.0.5: what the month should pay: the monthly amount, prorated for a partial first or last month of the placement. */
function stipExpected(m){ const base = stipBase(m); if (base == null) return null; const dp = placedDays(m), days = monthDays(m);
  if (!dp) return null; return Math.round(base * dp / days * 100) / 100; }
/** 3.10.2: paid in two parts the following month: the fixed fees on the 1st, the rest on the 15th (next weekday when either falls on a weekend).
    With no fixed-fees amount set, it's one expectation, complete by the 15th. Prorated months prorate both parts. */
const stipWk = D => { const w = dsJS(D).getDay(); return D + (w === 6 ? 2 : w === 0 ? 1 : 0); };
function stipPay1(m){ return stipWk(monthFirst(monthAdd(m, 1))); }
function stipPay2(m){ return stipWk(monthFirst(monthAdd(m, 1)) + 14); }
const stipPayDate = stipPay2;
/** The fixed fees (paid on the 1st) of the schedule entry in force for a month, or null. */
function stipFixedBase(m){ let v = null; stipSched().forEach(x => { if (monthOf(x.from) <= m) v = num$(x.fixed); }); return v != null && v > 0 ? v : null; }
function stipMonth(m){ const rows = moneyRows().filter(r => r.kind === 'stipend' && (r.for || monthOf(r.date)) === m && forKid(r)), dp = placedDays(m), days = monthDays(m);
  const expected = stipExpected(m), fb = stipFixedBase(m), got = rows.reduce((s, r) => s + amt(r), 0), base = stipBase(m);
  const fixedExp = expected != null && fb != null && base ? Math.round(Math.min(fb, base) * dp / days * 100) / 100 : null;
  const lab = w => rows.filter(r => r.way === w).reduce((s, r) => s + amt(r), 0), un = rows.filter(r => r.way !== 'fixed' && r.way !== 'main').reduce((s, r) => s + amt(r), 0);
  let parts;
  if (fixedExp != null) { const gf = lab('fixed') + Math.min(un, Math.max(0, fixedExp - lab('fixed')));   // an unlabelled deposit fills the 1st's part first
    parts = [{ part: 'fixed', exp: fixedExp, pay: stipPay1(m), got: gf }, { part: 'main', exp: Math.round((expected - fixedExp) * 100) / 100, pay: stipPay2(m), got: got - gf }]; }
  else parts = [{ part: 'all', exp: expected, pay: stipPay2(m), got }];
  return { m, expected, base, fixedBase: fb, dp, days, partial: dp > 0 && dp < days, pay: stipPay2(m), pay1: stipPay1(m), got, rows, parts, split: fixedExp != null }; }
const stipPartName = p => p === 'fixed' ? L('1st · fixed fees', '1er · frais fixes') : p === 'main' ? L('15th · the rest', '15 · le reste') : L('Stipend', 'Allocation');

/* ── QPIP: leave weeks per parent, deposits matched to the weeks they pay ── */
/** Maximum insurable earnings by year (Revenu Québec); later years use the latest known until updated. */
const QPIP_MIE = { 2024: 94000, 2025: 98000, 2026: 103000 };
const qpipMie = y => { const ys = Object.keys(QPIP_MIE).map(Number).sort((a, b) => a - b); let v = QPIP_MIE[ys[0]]; ys.forEach(k => { if (k <= y) v = QPIP_MIE[k]; }); return v; };
/** The benefit year: when the parent's leave starts (its first week), else this year. */
const qpipYear = p => +(([...(p.weeks || [])].sort()[0] || isoOf(todayIdx())).slice(0, 4));
/** Gross weekly benefit: salary (capped at that year's maximum) ÷ 52 × the rate (75% by default). Else a weekly amount typed in. */
function qpipGross(p){
  const typed = num$(p.weekly); if (typed) return typed;   // 3.0.6: a gross typed in wins
  return qpipGrossFromSalary(p);
}
function qpipGrossFromSalary(p){ const sal = num$(p.salary), pct = num$(p.pct) ?? 75; return sal ? Math.min(sal, qpipMie(qpipYear(p))) / 52 * pct / 100 : null; }
/** Approximate net per week: QPIP withholds Québec and federal income tax from each payment, using the basic personal
    credits. Rough 2026 brackets, annualized from the weekly benefit (no QPP / EI / QPIP premiums on benefits). */
function qpipNetEst(gross){
  if (!gross) return null; const A = gross * 52;
  const band = (x, rows) => rows.reduce((t, [from, to, r]) => t + Math.max(0, Math.min(x, to) - from) * r, 0);
  const fed = Math.max(0, band(A, [[0, 58523, .14], [58523, 117045, .205], [117045, 181440, .26], [181440, 258482, .29], [258482, 1e12, .33]]) - 16452 * .14) * (1 - .165);   // Québec abatement
  const qc = Math.max(0, band(A, [[0, 54345, .14], [54345, 108680, .19], [108680, 132245, .24], [132245, 1e12, .2575]]) - 18952 * .14);
  return Math.max(0, gross - (fed + qc) / 52);
}
const parents = () => MS().parents || [];
const parentOf = id => parents().find(p => p.id === id);
function qpipStatus(p){
  const weeks = [...new Set(p.weeks || [])].sort(), deps = moneyRows().filter(r => r.kind === 'qpip' && r.who === p.id).sort((a, b) => a.date < b.date ? -1 : 1);
  const paid = new Set(deps.flatMap(r => String(r.for || '').split(',').map(s => s.trim()).filter(Boolean)));
  const T0 = todayIdx(), st = w => { const D = parseDate(w); return paid.has(w) ? 'paid' : D + 6 < T0 ? 'due' : D <= T0 ? 'now' : 'later'; };
  const list = weeks.map(w => ({ w, D: parseDate(w), s: st(w) })), got = deps.reduce((s, r) => s + amt(r), 0), nPaid = list.filter(x => x.s === 'paid').length;
  const netWeek = nPaid ? got / nPaid : null, gross = qpipGross(p), netEst = qpipNetEst(gross);
  return { p, list, deps, got, nPaid, due: list.filter(x => x.s === 'due'), later: list.filter(x => x.s === 'later' || x.s === 'now'), netWeek, gross, netEst,
    expectedLeft: (list.length - nPaid) * (netWeek ?? netEst ?? 0) };
}
/** For a new deposit: the unpaid weeks it most likely pays (oldest first), by its amount. */
function qpipGuess(p, amount, dateIso){
  const q = qpipStatus(p), D = parseDate(dateIso) ?? todayIdx(), open = q.list.filter(x => x.s !== 'paid' && x.D + 6 < D + 7).map(x => x.w);
  const per = q.netWeek || q.netEst;   // what actually lands, else the estimated net
  const n = per && amount && q.nPaid >= 2 ? Math.max(1, Math.min(open.length, Math.round(amount / per))) : Math.min(1, open.length);   // deposits are usually weekly: one week unless history says otherwise
  return open.slice(0, n);
}

/* ── things to watch: behind on $5 a day, a stipend late or short, QPIP weeks waiting ── */
function moneyAlerts(){
  const out = [], cur = monthOf(isoOf(todayIdx())), T0 = todayIdx();
  if (placeMoneyOn()) {
    const e = enrichMonth(cur), gap = e.toDate - e.spent;
    if (e.toDate > 0 && gap > Math.max(15, e.toDate * 0.25)) out.push(['💝', L(`${fmt$(gap, false)} behind on the $${num$(MS().perDay) || 5} a day this month: ${fmt$(e.left, false)} to spend in ${e.daysLeft} days`, `${fmt$(gap, false)} de retard sur les ${num$(MS().perDay) || 5} $ par jour ce mois-ci : ${fmt$(e.left, false)} à dépenser en ${e.daysLeft} jours`)]);
    const pm = monthAdd(cur, -1), p = enrichMonth(pm);
    if (p.target > 0 && !p.settled) out.push(['💝', L(`${monthName(pm, { month: 'long' })}: ${fmt$(p.left, false)} of the $${num$(MS().perDay) || 5} a day not accounted for: log what's missing or put it in the TFSA`, `${monthName(pm, { month: 'long' })} : ${fmt$(p.left, false)} des ${num$(MS().perDay) || 5} $ par jour pas encore justifiés : notez ce qui manque ou placez-les dans le CELI`),
      [[`＋ ${L('Log missing', 'Noter ce qui manque')}`, `data-mnmissing="${pm}-${String(monthDays(pm)).padStart(2, '0')}"`], [`🏦 ${L(`Set ${fmt$(p.left, false)} aside`, `Mettre ${fmt$(p.left, false)} de côté`)}`, `data-mntfsa="${pm}"`, true]]]);
    { const t = tfsaTotals(); if (t.todo > 0.5) out.push(['🏦', L(`${fmt$(t.todo, false)} to transfer to the TFSA`, `${fmt$(t.todo, false)} à transférer dans le CELI`),
      [[`✓ ${L('Transferred', 'Transféré')}`, 'data-mntransfer="1"', true]]]); }
    [monthAdd(cur, -3), monthAdd(cur, -2), monthAdd(cur, -1)].forEach(m => { const s = stipMonth(m); if (s.expected == null || stipSched()[0]?.from.slice(0, 7) > m) return;
      s.parts.forEach(p => { if (p.exp == null || p.pay + 3 > T0) return;   // flagged 3 days after its payment date
        const what = s.split ? ` (${stipPartName(p.part)})` : '', mn = monthName(m, { month: 'long' });
        if (!p.got) out.push(['🏛️', L(`No stipend logged for ${mn}${what}: ${fmt$(p.exp)} expected`, `Aucune allocation notée pour ${mn}${what} : ${fmt$(p.exp)} prévus`)]);
        else if (p.got < p.exp - 0.5) out.push(['🏛️', L(`${mn} stipend${what} ${fmt$(p.exp - p.got)} short`, `Allocation de ${mn}${what} : ${fmt$(p.exp - p.got)} de moins`)]); }); });
  }
  if (placeMoneyOn()) claimMonths().forEach(c => { const due = fmtDay(c.due, { month: 'short', day: 'numeric' });
    out.push(['📄', c.due >= T0 ? L(`${monthName(c.m, { month: 'long' })} mileage and expenses (${fmt$(c.total)}) to claim by ${due}`, `Kilométrage et dépenses de ${monthName(c.m, { month: 'long' })} (${fmt$(c.total)}) à réclamer d’ici le ${due}`)
      : L(`${monthName(c.m, { month: 'long' })} claim (${fmt$(c.total)}) was due ${due}`, `La réclamation de ${monthName(c.m, { month: 'long' })} (${fmt$(c.total)}) était due le ${due}`),
      [[`✓ ${L('Claimed', 'Réclamé')}`, `data-mnclaimed="${c.m}"`, true], [`📄 ${L('Report', 'Rapport')}`, `data-mnclaimrep="${c.m}"`]]]); });
  if (placeMoneyOn() && autoTripsNeedKm()) out.push(['🚗', L('Visit trips are on, but the distance from home to the visit place isn’t known yet: log one trip there (or tap Look up) and the rest fill in.', 'Les trajets de visite sont activés, mais la distance de la maison au lieu de visite n’est pas encore connue : notez un trajet (ou touchez Calculer) et le reste se remplit.')]);
  parents().forEach(p => { const q = qpipStatus(p), late = q.due.filter(x => x.D + 6 < T0 - 14);
    if (late.length) out.push(['👶', L(`${p.name || '?'}: ${late.length} leave week${late.length > 1 ? 's' : ''} not paid after 2 weeks (oldest from ${fmtDay(late[0].D, { month: 'short', day: 'numeric' })})`, `${p.name || '?'} : ${late.length} semaine${late.length > 1 ? 's' : ''} de congé non payée${late.length > 1 ? 's' : ''} après 2 semaines (la plus ancienne du ${fmtDay(late[0].D, { month: 'short', day: 'numeric' })})`)]); });
  return out;
}
/** Money in and out per month, for the chart. */
function moneySeries(toMonth, n = 12){
  const ms = []; for (let k = n - 1; k >= 0; k--) ms.push(monthAdd(toMonth, -k));
  const rows = moneyRows(), first = rows.map(r => monthOf(r.date)).filter(Boolean).sort()[0] || toMonth;
  return ms.filter(m => m >= first).map(m => { const o = moneyMonth(m); return { m, inc: o.inc, out: o.out, net: o.inc - o.out }; });
}

/* ── month overview ── */
function moneyMonth(m){
  const rows = moneyRows().filter(r => monthOf(r.date) === m);
  const inc = rows.filter(r => ['stipend', 'qpip', 'income'].includes(r.kind)), out = rows.filter(r => r.kind === 'expense' && !isDonated(r));   // donated: listed, no money out
  const trips = rows.filter(r => r.kind === 'trip'), km = trips.reduce((s, r) => s + tripKm(r), 0);
  return { inc: inc.reduce((s, r) => s + amt(r), 0), out: out.reduce((s, r) => s + amt(r), 0), trips, km, kmMoney: rate() == null ? null : km * rate(),
    unclaimed: moneyRows().filter(r => claimable(r) && !r.claimed).reduce((s, r) => s + (r.kind === 'trip' ? tripMoney(r) || 0 : amt(r)), 0) };
}
