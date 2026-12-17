/* ════════════════════════════════════════════════════════════════════════════
   V18 — FAMILY REPORT (a warm monthly letter for grandparents and close family).
   Same data as the doctor summary, but a few plain counts, one chart, what we noticed, favourites,
   firsts and (from 18 months) things she says. One calendar month at a time. Never: Private Notes,
   check-ins, money, badges, visits / birth family, meds and health notes, scores or norms (V18 §7).
   ════════════════════════════════════════════════════════════════════════════ */
let frMonth = null;   // 'YYYY-MM' being shown
/** Kinds that never feed the family report, whatever is ticked (V18 §7). Notes are only read from milestones and quotes. */
const FR_NEVER = new Set(['contact', 'visit', 'homevisit', 'handover', 'medical', 'meds', 'incident', 'checkin', 'temp', 'vaccine', 'behaviour']);
const FR_SECTIONS = [['numbers', 'Four numbers', 'Quatre chiffres'], ['chart', 'Chart', 'Graphique'], ['noticed', 'What we noticed', 'Ce qu’on a remarqué'],
  ['says', 'Things she says', 'Ce qu’elle dit'], ['favs', 'Favourites', 'Préférés'], ['firsts', 'Firsts', 'Premières fois'], ['note', 'Note from us', 'Un mot de nous']];
const frFood = f => { const t = typeof tagsL === 'function' ? tagsL([f])[0] : f; return String(t || f).replace(/-/g, ' '); };
const frSec = k => (S.frSec || {})[k] !== false;
const frMonthNow = () => isoOf(todayIdx()).slice(0, 7);
const frMonthAdd = (m, k) => { const [y, mo] = m.split('-').map(Number), d = new Date(Date.UTC(y, mo - 1 + k, 1)); return d.toISOString().slice(0, 7); };
const frBounds = m => { const a = parseDate(m + '-01'), b = parseDate(frMonthAdd(m, 1) + '-01') - 1; return { a, b }; };
/** Default month: the one just ended, or the current one from the 21st. */
const frDefaultMonth = () => +isoOf(todayIdx()).slice(8) >= 21 ? frMonthNow() : frMonthAdd(frMonthNow(), -1);
const frMonthName = (m, opts = { month: 'long', year: 'numeric' }) => { const s = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1, 15)).toLocaleDateString(LOC(), { ...opts, timeZone: 'UTC' }); return s; };
/** First name only (the placement path never prints a last name). */
const frName = () => { const n = String(S.report?.childLabel || S.profile.name || '').trim(); return n.split(/\s+/)[0] || (childSex() === 'm' ? L('He', 'Il') : L('She', 'Elle')); };
const frHasName = () => !!String(S.report?.childLabel || S.profile.name || '').trim();
const frAgeMonths = D => dobIdx() == null ? null : (D - dobIdx()) / 30.4375;
function frAgeText(D){
  const mo = frAgeMonths(D); if (mo == null || mo < 0) return '';
  const m = Math.floor(mo); if (m < 1) return L(`${Math.floor(D - dobIdx())} days old`, `${Math.floor(D - dobIdx())} jours`);
  if (m < 24) return L(`${m} month${m === 1 ? '' : 's'} old`, `${m} mois`);
  const y = Math.floor(m / 12), r = m % 12; return L(`${y} years${r ? ` ${r} month${r === 1 ? '' : 's'}` : ''} old`, `${y} ans${r ? ` ${r} mois` : ''}`);
}
/** Canadian clothing sizes by weight (kg) and length (cm); the bigger of the two wins (V18 §5). `S.frSizeUp` moves one size up. */
const FR_SIZES = [['0–3', 5.7, 61], ['3–6', 7.5, 67], ['6–9', 9, 72], ['9–12', 10.2, 76], ['12–18', 11.3, 81], ['18–24', 12.5, 86], ['2T', 13.6, 91], ['3T', 15.4, 97], ['4T', 17.2, 104], ['5', 19, 110]];
function frSize(D){
  const last = mk => DATA.events.filter(e => e.mk === mk && e.mv > 0 && e.d <= D).sort((a, b) => b.d - a.d)[0];
  const w = last('weight'), l = last('length'); if (!w && !l) return null;
  if (Math.max(w?.d ?? -1e9, l?.d ?? -1e9) < D - 45) return null;
  const idx = (v, k) => v == null ? -1 : (i => i < 0 ? FR_SIZES.length - 1 : i)(FR_SIZES.findIndex(s => v <= s[k]));
  let i = Math.max(idx(w?.mv, 1), idx(l?.mv, 2)) + (S.frSizeUp ? 1 : 0); i = Math.min(i, FR_SIZES.length - 1);
  const s = FR_SIZES[i][0]; return /T$|^\d+$/.test(s) ? s : L(`${s} mo`, `${s} mois`);
}

/** Everything the report shows for a month, from the log. Pure (reads DATA / DAYS / S); used by the renderer and the tests. */
function familyReport(m, readers = S.frTo || ''){
  const { a, b } = frBounds(m), end = Math.min(b, todayIdx() - 1), pm = frMonthAdd(m, -1), P = frBounds(pm);
  const inM = e => e.d >= a && e.d <= b && !FR_NEVER.has(e.k), inP = e => e.d >= P.a && e.d <= P.b && !FR_NEVER.has(e.k);
  const evs = DATA.events.filter(inM), pevs = DATA.events.filter(inP);
  const ok = d => !d.nightSleep || d.nightSleep <= 15 * 60;   // a night over 15 h is a logging slip, not a record
  const days = [...DAYS.values()].filter(d => d.D >= a && d.D <= end && ok(d)), pdays = [...DAYS.values()].filter(d => d.D >= P.a && d.D <= P.b && ok(d));
  const name = frName(), out = { m, a, b, name, numbers: [], chart: null, noticed: [], says: [], favs: [], firsts: [], top: [] };
  const N = x => Math.round(x).toLocaleString(LOC());

  /* top line: age, teeth this month, clothing size */
  const age = frAgeText(Math.min(b, todayIdx())); if (age) out.top.push(age);
  const teeth = evs.filter(e => e.k === 'tooth').length; if (teeth) out.top.push(L(`${teeth} new ${teeth === 1 ? 'tooth' : 'teeth'}`, `${teeth} nouvelle${teeth === 1 ? '' : 's'} dent${teeth === 1 ? '' : 's'}`));
  const size = frSize(Math.min(b, todayIdx())); if (size) out.top.push(L(`now in ${size} clothes`, `porte maintenant du ${size}`));

  /* the candidates for the four numbers (V18 §4.1): [key, weight, current, previous, shown as, label] */
  const nights = ds => { const k = ds.filter(d => d.nightKnown); return { n: k.length, thru: k.filter(d => d.wakings === 0).length }; };
  const nt = nights(days), pnt = nights(pdays);
  const stories = es => es.filter(e => e.k === 'book').reduce((s, e) => s + bookInfo(e).times, 0);
  const dataStart = dataSpan()[0];
  const newFoods = foodStats(DATA.events).filter(f => f.first >= a && f.first <= b && (f.isNew || f.first > dataStart + 6));
  const pNewFoods = foodStats(DATA.events).filter(f => f.first >= P.a && f.first <= P.b && (f.isNew || f.first > dataStart + 6));
  const rWords = String(readers).toLowerCase().split(/[\s,&+/]+/).filter(w => w.length >= 3 && !['and', 'les', 'des', 'for', 'pour'].includes(w));
  const withReaders = es => rWords.length ? es.filter(e => e.k === 'guest' && rWords.some(w => [e.notes, e.raw?.content, e.raw?.present, e.givenBy].join(' ').toLowerCase().includes(w))).length : 0;
  const potty = es => es.filter(e => e.k === 'potty' && pottyInfo(e).success).length;
  const brushDays = es => new Set(es.filter(e => e.k === 'brush').map(e => e.d)).size;
  const longest = ds => Math.max(0, ...ds.map(d => d.nightSleep || 0));
  const cands = [
    ['visits', 3, withReaders(evs), withReaders(pevs), v => N(v), L(`Visits with ${readers || 'you'}`, `Visites avec ${readers || 'vous'}`)],
    ['foods', 2.5, newFoods.length, pNewFoods.length, v => N(v), L('New foods tried', 'Nouveaux aliments goûtés')],
    ['nights', 2, nt.n >= 5 ? nt.thru / nt.n : null, pnt.n >= 5 ? pnt.thru / pnt.n : null, () => L(`${nt.thru} of ${nt.n}`, `${nt.thru} sur ${nt.n}`), L('Nights slept through', 'Nuits complètes')],
    ['stories', 2, stories(evs), stories(pevs), v => N(v), L('Stories read', 'Histoires lues')],
    ['potty', 2, potty(evs), potty(pevs), v => N(v), L('Potty wins', 'Réussites au pot')],
    ['outings', 1.5, evs.filter(e => e.k === 'outing').length, pevs.filter(e => e.k === 'outing').length, v => N(v), L('Outings', 'Sorties')],
    ['longest', 1, longest(days) >= 240 ? longest(days) : null, longest(pdays) || null, v => fmtDur(v), L('Longest night', 'Plus longue nuit')],
    ['brush', 1, brushDays(evs) >= 5 ? brushDays(evs) : null, brushDays(pevs) || null, v => L(`${v} days`, `${v} jours`), L('Teeth brushed', 'Dents brossées')],
  ];
  out.numbers = cands.filter(([, , cur, prev]) => cur != null && cur > 0 && (prev == null || prev === 0 || cur >= prev))   // never a number that went the wrong way
    .map(([key, w, cur, prev, fmt, label]) => ({ key, label, text: fmt(cur), score: w * (1 + (prev ? Math.min(2, (cur - prev) / prev) : .5)) }))
    .sort((x, y) => y.score - x.score).slice(0, 4);

  /* one chart (V18 §4.2): the month's weeks, the area with the biggest rise */
  const weeks = []; for (let s = a; s <= end; s += 7) { const e = Math.min(end, s + 6); if (e - s < 2 && weeks.length) weeks[weeks.length - 1].b = e; else weeks.push({ a: s, b: e }); }
  const wk = (f) => weeks.map(w => f(w)), inW = (w, x) => x >= w.a && x <= w.b;
  const series = [
    ['night', L('Her nights, week by week', 'Ses nuits, semaine par semaine'), wk(w => { const n = days.filter(d => inW(w, d.D) && d.nightKnown); return n.length >= 3 ? mean(n.map(d => d.nightSleep)) : null; }), v => fmtDur(Math.round(v / 5) * 5)],
    ['stories', L('Stories, week by week', 'Histoires, semaine par semaine'), wk(w => { const x = evs.filter(e => e.k === 'book' && inW(w, e.d)); return x.length ? stories(x) : null; }), v => N(v)],
    ['foods', L('Foods tried so far this month', 'Aliments goûtés ce mois-ci'), wk(w => newFoods.length ? newFoods.filter(f => f.first <= w.b).length : null), v => N(v)],
  ].map(([key, title, vals, fmt]) => { const v = vals.filter(x => x != null); return { key, title, vals, fmt, ok: v.length >= 3, rise: v.length >= 2 && v[0] > 0 ? (v[v.length - 1] - v[0]) / v[0] : -1 }; })
    .filter(s => s.ok && s.rise >= .05).sort((x, y) => y.rise - x.rise);
  if (series[0]) out.chart = { ...series[0], weeks };

  /* what we noticed (V18 §4.3): plain, positive or neutral, at most 3 */
  const avgN = ds => { const k = ds.filter(d => d.nightKnown); return k.length >= 5 ? mean(k.map(d => d.nightSleep)) : null; };
  const avgW = ds => { const k = ds.filter(d => d.nightKnown && d.wakings != null); return k.length >= 5 ? mean(k.map(d => d.wakings)) : null; };
  const pName = frMonthName(pm, { month: 'long' }), noticed = [];
  const an = avgN(days), pan = avgN(pdays), aw = avgW(days), paw = avgW(pdays);
  if (an != null && pan != null && an - pan >= 15) noticed.push([3, L(`${name} slept about ${fmtDur(Math.round(an / 5) * 5)} a night, ${fmtDur(Math.round((an - pan) / 5) * 5)} more than in ${pName}.`, `${name} a dormi environ ${fmtDur(Math.round(an / 5) * 5)} par nuit, ${fmtDur(Math.round((an - pan) / 5) * 5)} de plus qu’en ${pName}.`)]);
  else if (aw != null && paw != null && paw - aw >= .5) noticed.push([3, L(`Fewer wake-ups at night: about ${dNum(aw)} a night, down from ${dNum(paw)}.`, `Moins de réveils la nuit : environ ${dNum(aw)} par nuit, contre ${dNum(paw)}.`)]);
  const monthFoods = foodStats(evs), loved = monthFoods.filter(f => f.n >= 2 && f.acc['Ate Well'] / f.n >= .6).sort((x, y) => y.acc['Ate Well'] - x.acc['Ate Well']).map(f => frFood(f.food));
  if (newFoods.length >= 2) noticed.push([2.5, L(`Tried ${newFoods.length} new foods${newFoods.length <= 4 ? `: ${newFoods.map(f => frFood(f.food)).join(', ')}` : ''}.${loved.length ? ` Loved most: ${loved.slice(0, 3).join(', ')}.` : ''}`,
    `A goûté ${newFoods.length} nouveaux aliments${newFoods.length <= 4 ? ` : ${newFoods.map(f => frFood(f.food)).join(', ')}` : ''}.${loved.length ? ` Ses préférés : ${loved.slice(0, 3).join(', ')}.` : ''}`)]);
  const bookFav = {}; evs.filter(e => e.k === 'book').forEach(e => { const c = bookInfo(e); if (!c.title) return; const k = c.title.toLowerCase(), f = bookFav[k] ||= { name: c.title, n: 0, asked: 0 }; f.n += c.times; if (c.engage.includes('asked-for-it') || c.engage.includes('picked-it')) f.asked++; });
  const topBook = Object.values(bookFav).sort((x, y) => y.n - x.n)[0];
  if (topBook && topBook.n >= 4) noticed.push([2, L(`“${topBook.name}” was the book of the month: read ${topBook.n} times${topBook.asked >= 2 ? `, often because ${frHasName() ? name : name.toLowerCase()} asked for it` : ''}.`, `« ${topBook.name} » a été le livre du mois : lu ${topBook.n} fois${topBook.asked >= 2 ? `, souvent à sa demande` : ''}.`)]);
  const pw = potty(evs), ppw = potty(pevs); if (pw >= 3 && pw > ppw) noticed.push([2, L(`${pw} potty wins this month${ppw ? `, up from ${ppw}` : ''}.`, `${pw} réussites au pot ce mois-ci${ppw ? `, contre ${ppw}` : ''}.`)]);
  const outs = evs.filter(e => e.k === 'outing').length; if (outs >= 8) noticed.push([1, L(`Out and about ${outs} times this month.`, `${outs} sorties ce mois-ci.`)]);
  out.noticed = noticed.sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => x[1]);

  /* favourites (V18 §4.4): one per kind */
  const favFood = monthFoods.filter(f => f.n >= 2).sort((x, y) => y.acc['Ate Well'] - x.acc['Ate Well'] || y.n - x.n)[0];
  if (favFood && favFood.acc['Ate Well'] >= 2) out.favs.push(['🍽', frFood(favFood.food)]);
  if (topBook) out.favs.push(['📖', topBook.name]);
  const shows = {}; evs.filter(e => e.k === 'screen').forEach(e => { const c = scrInfo(e); if (!c.content) return; const k = c.content.toLowerCase(), x = shows[k] ||= { name: c.content, n: 0, st: 0 }; x.n++; x.st += c.stars || 0; });
  const topShow = Object.values(shows).sort((x, y) => y.st - x.st || y.n - x.n)[0]; if (topShow) out.favs.push(['📺', topShow.name]);
  const play = {}; evs.filter(e => e.k === 'play' || e.k === 'outing').forEach(e => { const t = String(e.raw?.content || '').trim(); if (t) play[t.toLowerCase()] = { name: t, n: (play[t.toLowerCase()]?.n || 0) + 1 }; });
  const topPlay = Object.values(play).sort((x, y) => y.n - x.n)[0]; if (topPlay && topPlay.n >= 2) out.favs.push(['🧸', topPlay.name]);

  /* firsts (V18 §3.8): milestones in the month, a reader's first steps, the very first tooth */
  const dLbl = D => fmtDay(D, { month: 'short', day: 'numeric' });
  evs.filter(e => e.k === 'milestone').sort((x, y) => x.s - y.s).forEach(e => out.firsts.push([e.d, e.notes ? noteTxt(e.notes) : tagsL(e.tags.filter(t => t !== 'quote')).join(', ') || catL(e.cat)]));
  const allBooks = DATA.events.filter(e => e.k === 'book').sort((x, y) => x.s - y.s), firstStep = {};
  allBooks.forEach(e => bookInfo(e).engage.forEach(g => { if (BOOK_STEPS.includes(g) && firstStep[g] == null) firstStep[g] = e.d; }));
  Object.entries(firstStep).filter(([, d]) => d >= a && d <= b && d > dataStart + 6).forEach(([g, d]) => out.firsts.push([d, L(`First time ${bookPlain(g).toLowerCase()} with a book`, `Première fois : ${bookPlain(g).toLowerCase()} avec un livre`)]));
  const firstTooth = DATA.events.filter(e => e.k === 'tooth').sort((x, y) => x.d - y.d)[0];
  if (firstTooth && firstTooth.d >= a && firstTooth.d <= b) out.firsts.push([firstTooth.d, L('First tooth', 'Première dent')]);
  out.firsts = out.firsts.sort((x, y) => x[0] - y[0]).slice(0, 6).map(([D, t]) => ({ date: dLbl(D), text: t }));

  /* things she says (V18 §4.5): from 18 months; 💬 quote tag, or words in quotation marks in a note */
  if ((frAgeMonths(b) ?? 0) >= 18) {
    const QRX = /[“"«]\s*([^”"»]{2,140}?)\s*[”"»]/g;
    evs.filter(e => e.notes).sort((x, y) => x.s - y.s).forEach(e => {
      const txt = noteTxt(e.notes), tagged = e.tags.includes('quote'), q = [...txt.matchAll(QRX)].map(x => x[1]);
      if (tagged && !q.length) out.says.push({ date: dLbl(e.d), text: txt.replace(/^[“"«]|[”"»]$/g, '') });
      else q.forEach(t => out.says.push({ date: dLbl(e.d), text: t, ctx: txt.replace(QRX, '…').replace(/\s+/g, ' ').replace(/^[\s,.:;–—-]+|[\s,.:;–—-]+$/g, '').replace(/^…$/, '') }));
    });
    out.says = out.says.slice(0, 3);
  }
  return out;
}

const FR_CSS = `.frr{font:13.5px/1.5 Georgia,'Times New Roman',serif;color:#1f2937;max-width:720px;margin:0 auto}.frr .sans{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.frr .to{font:12px system-ui,sans-serif;color:#6b7280;margin:0}.frr h1{font:500 26px/1.2 Georgia,serif;margin:2px 0 4px;border:0}.frr .top{font:13px system-ui,sans-serif;color:#4b5563;margin:0 0 14px}
.frr h2{font:600 13px system-ui,sans-serif;margin:16px 0 6px;border:0;padding:0;color:#374151}.frr .nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.frr .nums div{background:#f5f3ff;border-radius:10px;padding:8px 12px}.frr .nums span{display:block;font:12px system-ui,sans-serif;color:#6b7280}.frr .nums b{font:600 20px system-ui,sans-serif;color:#3c3489}
.frr ul{margin:0;padding-left:18px}.frr li{margin:2px 0}.frr .favs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;font-family:system-ui,sans-serif}
.frr .fst{font-family:system-ui,sans-serif}.frr .fst b{display:inline-block;min-width:54px;color:#6b7280;font-weight:500}.frr q{font-style:italic;quotes:"“" "”"}.frr .ctx{color:#6b7280;font-size:12px}
.frr .note{background:#faf5ef;border-radius:10px;padding:10px 12px;white-space:pre-wrap;margin-top:10px}.frr [contenteditable]{outline:none;border-radius:4px}.frr [contenteditable]:focus{background:#fef9c3}
.frr .frx{border:0;background:none;color:#9ca3af;cursor:pointer;font-size:12px;padding:0 4px}.frr .foot{font:11px system-ui,sans-serif;color:#9ca3af;margin-top:18px}
@media print{.frr .frx,.frr .frhint{display:none!important}.frr [contenteditable]:focus{background:none}}`;

function frChartSVG(c){
  const W = 520, H = 120, n = c.weeks.length, bw = Math.min(70, (W - 20) / n - 14), max = Math.max(...c.vals.filter(v => v != null), 1);
  const x = i => 10 + i * ((W - 20) / n) + ((W - 20) / n - bw) / 2;
  return `<svg viewBox="0 0 ${W} ${H + 44}" width="100%" style="max-width:${W}px" role="img" aria-label="${esc(c.title)}">${c.vals.map((v, i) => v == null ? '' : (h => `<rect x="${x(i)}" y="${10 + H - h}" width="${bw}" height="${h}" rx="5" fill="${i === n - 1 ? '#7f77dd' : '#afa9ec'}"/>
    <text x="${x(i) + bw / 2}" y="${H + 24}" text-anchor="middle" font-size="12" font-family="system-ui,sans-serif" fill="#4b5563">${esc(c.fmt(v))}</text>`)(Math.max(4, v / max * H))).join('')}
    ${c.weeks.map((w, i) => `<text x="${x(i) + bw / 2}" y="${H + 38}" text-anchor="middle" font-size="10" font-family="system-ui,sans-serif" fill="#9ca3af">${esc(fmtDay(w.a, { month: 'short', day: 'numeric' }))}</text>`).join('')}</svg>`;
}

/** The title, with {month} filled in; families pick their own pattern (V18 §2). */
const frTitlePattern = () => S.frTitle || L('Family Report · {month}', 'Rapport familial · {month}');
const frTitle = m => frTitlePattern().replace('{month}', frMonthName(m));

/** Report → 💌 Family report: the toolbar, the options and the page. Called from renderReport0. */
function renderFamilyReport(){
  const free = !plusOK();
  if (!frMonth || free) frMonth = free ? frMonthNow() : frMonth || frDefaultMonth();
  ['#repNav', '#repDocNav', '#repQPrompt', '#repTrQ'].forEach(s => $(s)?.classList.add('hidden'));
  $('#repToggles')?.classList.add('hidden');
  const nav = $('#repFamNav'); nav.classList.remove('hidden');
  const first = dataSpan()[0], months = []; for (let m = frMonthNow(); m >= isoOf(first ?? todayIdx()).slice(0, 7) && months.length < 36; m = frMonthAdd(m, -1)) months.push(m);
  if (!months.includes(frMonth)) months.unshift(frMonth);
  const lang = S.frLang || S.lang || 'en';
  nav.innerHTML = `<select id="frMonth" title="${esc(L('Month', 'Mois'))}"${free ? ' disabled' : ''}>${months.map(m => `<option value="${m}"${m === frMonth ? ' selected' : ''}>${esc(frMonthName(m))}${m === frMonthNow() ? esc(L(' (so far)', ' (en cours)')) : ''}</option>`).join('')}</select>
    <select id="frLang" title="${esc(L('Language of the report', 'Langue du rapport'))}"><option value="en"${lang === 'en' ? ' selected' : ''}>English</option><option value="fr"${lang === 'fr' ? ' selected' : ''}>Français</option></select>`;
  $('#repCommentLbl').textContent = L('Note from us', 'Un mot de nous');
  $('#repComment').placeholder = L('A few words of your own for the family', 'Quelques mots de votre part pour la famille');
  $('#repOptsBtn').textContent = L('⚙ Title, sections & note', '⚙ Titre, sections et mot');
  fillRepSnaps();
  let fo = $('#repFamOpts'); if (!fo) { fo = document.createElement('div'); fo.id = 'repFamOpts'; fo.className = 'row wrap'; fo.style.gap = '10px 14px'; $('#repOpts').append(fo); }
  fo.classList.remove('hidden');
  const placement = S.profile.path === 'placement' && !S.frPlaceOk;
  fo.innerHTML = `${placement ? `<div class="callout info" style="flex-basis:100%">${L('Foster care rules may limit what you can share with extended family. Check with your worker if you’re not sure.', 'Les règles de la famille d’accueil peuvent limiter ce que vous partagez avec la famille élargie. Vérifiez auprès de votre intervenant·e en cas de doute.')} <button type="button" class="linkbtn" data-frplace>${L('Got it', 'Compris')}</button></div>` : ''}
    <label class="field" style="flex:1 1 240px">${L('Title', 'Titre')}<input type="text" id="frTitleIn" value="${esc(frTitle(frMonth))}"></label>
    <label class="field" style="flex:1 1 200px">${L('For (optional)', 'Pour (facultatif)')}<input type="text" id="frToIn" value="${esc(S.frTo || '')}" placeholder="${esc(L('Mamie and Papi', 'Mamie et Papi'))}"></label>
    <div style="flex-basis:100%" class="row wrap">${FR_SECTIONS.filter(([k]) => k !== 'says' || (frAgeMonths(todayIdx()) ?? 0) >= 18).map(([k, en, fr]) => `<label class="switch"><input type="checkbox" data-frsec="${k}"${frSec(k) ? ' checked' : ''}> ${esc(k === 'says' && childSex() === 'm' ? L('Things he says', 'Ce qu’il dit') : L(en, fr))}</label>`).join('')}
      <label class="switch"><input type="checkbox" id="frSizeUp"${S.frSizeUp ? ' checked' : ''}> ${L('Our clothes run small (size up)', 'Nos vêtements taillent petit (une taille de plus)')}</label></div>`;
  const key = 'FR' + frMonth;
  if (document.activeElement !== $('#repComment')) $('#repComment').value = REPS.comments[key] || '';
  $('#repOpts').classList.toggle('hidden', !!repSnap);
  if (repSnap) { const x = REPS.snaps.find(y => y.id === repSnap); $('#repBody').innerHTML = `<div class="snapnote">${L('Saved copy from', 'Copie enregistrée le')} ${new Date(x.created).toLocaleString(LOC())}. <a href="#" id="repLive">${L('Back to live report', 'Retour au rapport')}</a></div>` + x.html; return; }
  const appLang = S.lang; S.lang = lang;
  try { $('#repBody').innerHTML = familyReportHTML(frMonth, free); } finally { S.lang = appLang; }
}

function familyReportHTML(m, free){
  const r = familyReport(m), ed = (REPS.fr || {})['FR' + m] || {}, note = REPS.comments['FR' + m] || '';
  const sec = (k, title, body) => frSec(k) && body ? `<h2>${title}</h2>${body}` : '';
  const head = `${S.frTo ? `<p class="to">${esc(L(`For ${S.frTo}`, `Pour ${S.frTo}`))}</p>` : ''}<h1>${esc(frTitle(m))}</h1>${r.top.length ? `<p class="top">${esc(r.top.join(' · '))}</p>` : ''}`;
  const nums = r.numbers.length ? `<div class="nums">${r.numbers.map(n => `<div><span>${esc(n.label)}</span><b>${esc(n.text)}</b></div>`).join('')}</div>` : '';
  const favs = r.favs.length ? `<div class="favs">${r.favs.map(([i, t]) => `<div>${i} ${esc(t)}</div>`).join('')}</div>` : '';
  const editable = !repSnap && plusOK();
  const noticed = r.noticed.length ? `<ul>${r.noticed.map((t, i) => `<li${editable ? ` contenteditable="true" data-frf="${i}"` : ''}>${esc(ed.f?.[i] ?? t)}</li>`).join('')}</ul>${editable ? `<p class="frhint faint sans" style="font-size:11px">${L('Tap a line to reword it.', 'Touchez une ligne pour la reformuler.')}</p>` : ''}` : '';
  const says = r.says.some((q, i) => !(ed.q || []).includes(i)) ? `<div class="fst">${r.says.map((q, i) => (ed.q || []).includes(i) ? '' : `<div><b>${esc(q.date)}</b> <q>${esc(q.text)}</q>${q.ctx ? ` <span class="ctx">${esc(q.ctx)}</span>` : ''}${editable ? ` <button type="button" class="frx" data-frq="${i}" aria-label="${esc(L('Remove', 'Retirer'))}">✕</button>` : ''}</div>`).join('')}</div>` : '';
  const firsts = r.firsts.length ? `<div class="fst">${r.firsts.map(x => `<div><b>${esc(x.date)}</b> ⭐ ${esc(x.text)}</div>`).join('')}</div>` : '';
  const foot = `<p class="foot">${L(`Made with ${APP_NAME}`, `Fait avec ${APP_NAME}`)}</p>`;
  const empty = !r.numbers.length && !r.noticed.length && !r.favs.length && !r.firsts.length ? `<p class="sans faint">${L('Not much logged this month yet. Stories, meals, nights and milestones fill this page.', 'Peu d’entrées ce mois-ci. Les histoires, repas, nuits et étapes remplissent cette page.')}</p>` : '';
  if (free) return `<style>${FR_CSS}</style><div class="frr">${head}${sec('numbers', '', nums).replace('<h2></h2>', '')}${sec('favs', L('Favourites right now', 'Ses préférés en ce moment'), favs)}${empty}
    <div class="sans" style="margin-top:16px">${plusTeaser('report', L('The whole family report', 'Le rapport familial complet'), L('Any month, a chart, what we noticed, firsts, things she says and your note, as a PDF in English or French.', 'N’importe quel mois, un graphique, ce qu’on a remarqué, les premières fois, ce qu’elle dit et votre mot, en PDF en français ou en anglais.'))}</div>${foot}</div>`;
  return `<style>${FR_CSS}</style><div class="frr">${head}
    ${frSec('numbers') ? nums : ''}${sec('chart', r.chart ? esc(r.chart.title) : '', r.chart ? frChartSVG(r.chart) : '')}
    ${sec('noticed', L('What we noticed', 'Ce qu’on a remarqué'), noticed)}${sec('says', frHasName() ? L(`Things ${r.name} says`, `Ce que ${r.name} dit`) : childSex() === 'm' ? L('Things he says', 'Ce qu’il dit') : L('Things she says', 'Ce qu’elle dit'), says)}
    ${sec('favs', L('Favourites right now', 'Ses préférés en ce moment'), favs)}${sec('firsts', L('Firsts this month', 'Premières fois ce mois-ci'), firsts)}
    ${frSec('note') && note ? `<div class="note">${esc(note)}</div>` : ''}${empty}${foot}</div>`;
}

/** Toolbar and page events (wired once). */
function wireFamilyReport(){
  const nav = $('#repFamNav'); if (!nav || nav.dataset.wired) return; nav.dataset.wired = '1';
  nav.addEventListener('change', e => {
    if (e.target.id === 'frMonth') { frMonth = e.target.value; repSnap = null; renderReport(); }
    if (e.target.id === 'frLang') { S.frLang = e.target.value; saveSettings(); renderReport(); }
  });
  $('#repOpts').addEventListener('change', e => {
    const k = e.target.dataset?.frsec; if (k) { S.frSec = { ...(S.frSec || {}), [k]: e.target.checked }; saveSettings(); return renderReport(); }
    if (e.target.id === 'frSizeUp') { S.frSizeUp = e.target.checked; saveSettings(); return renderReport(); }
    if (e.target.id === 'frTitleIn') { const v = e.target.value.trim(), mn = frMonthName(frMonth); S.frTitle = !v ? '' : v.includes(mn) ? v.replace(mn, '{month}') : v.includes('{month}') ? v : v + ' · {month}'; saveSettings(); return renderReport(); }
    if (e.target.id === 'frToIn') { S.frTo = e.target.value.trim(); saveSettings(); return renderReport(); }
  });
  $('#repOpts').addEventListener('click', e => { if (e.target.closest('[data-frplace]')) { S.frPlaceOk = true; saveSettings(); renderReport(); } });
  const body = $('#repBody');
  body.addEventListener('focusout', e => { const li = e.target.closest?.('[data-frf]'); if (!li || repMode !== 'family') return;
    const k = 'FR' + frMonth; REPS.fr = REPS.fr || {}; const ed = REPS.fr[k] ||= {}; ed.f = { ...(ed.f || {}), [li.dataset.frf]: li.textContent.trim() }; saveReps(); });
  body.addEventListener('click', e => { const x = e.target.closest('[data-frq]'); if (!x || repMode !== 'family') return;
    const k = 'FR' + frMonth; REPS.fr = REPS.fr || {}; const ed = REPS.fr[k] ||= {}; ed.q = [...new Set([...(ed.q || []), +x.dataset.frq])]; saveReps(); renderReport(); });
}
