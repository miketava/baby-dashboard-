/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 2 (2.4) — analysis sections on phones read as a list of takeaways.
   Each card folds to its title and a one-line takeaway (the card's own bold line when it has one, otherwise one
   worked out here from the same data); tap the title to open the charts and tables. The first card of a section
   starts open; what you open or close is remembered on this device. Off during the guided tour.
   ════════════════════════════════════════════════════════════════════════════ */
const FOLD_VIEWS = ['sleep', 'nutrition', 'health', 'patterns', 'checkins', 'contact'];
const foldPhone = () => innerWidth <= 720;
function last7(f){ const T0 = todayIdx(), v = []; for (let D = T0 - 7; D < T0; D++) { const d = DAYS.get(D); const x = d ? f(d) : null; if (x != null && isFinite(x)) v.push(x); } return v; }
const avg7 = f => { const v = last7(f); return v.length ? mean(v) : null; };
const prev7 = f => { const T0 = todayIdx(), v = []; for (let D = T0 - 14; D < T0 - 7; D++) { const d = DAYS.get(D); const x = d ? f(d) : null; if (x != null && isFinite(x)) v.push(x); } return v.length ? mean(v) : null; };
const vsWeek = (a, b, tol, fmt) => a == null || b == null ? '' : Math.abs(a - b) < tol ? L(', same as the week before', ', comme la semaine d’avant') : L(`, ${a > b ? 'up' : 'down'} ${fmt(Math.abs(a - b))} on the week before`, `, ${a > b ? 'en hausse' : 'en baisse'} de ${fmt(Math.abs(a - b))} sur la semaine d’avant`);
const evs14 = f => { const s = todayIdx() - 14; return DATA.events.filter(e => e.d >= s && e.d < todayIdx() && f(e)); };
/** Takeaways for the cards that open on a chart or a table, keyed by an element id inside the card. */
const TAKES = {
  chMilk: () => { const a = avg7(d => d.milk), p = prev7(d => d.milk), t = T(); return a == null ? '' : L(`About ${fmtOz(a)} of milk a day this week${t.milkMin ? ` (target ${fmtOz(t.milkMin)}–${fmtOz(t.milkMax)})` : ''}`, `Environ ${fmtOz(a)} de lait par jour cette semaine${t.milkMin ? ` (cible ${fmtOz(t.milkMin)}–${fmtOz(t.milkMax)})` : ''}`) + vsWeek(a, p, metric() ? 30 / OZ_ML : 1, fmtOz) + '.'; },
  chMilkHour: () => { const by = {}; evs14(e => e.milk != null && e.st != null).forEach(e => { const h = Math.floor(e.st / 60); by[h] = (by[h] || 0) + e.milk; }); const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0];
    return top ? L(`Most milk is drunk around ${pad(+top[0])}:00 (last two weeks).`, `C’est vers ${pad(+top[0])} h qu’elle boit le plus de lait (deux dernières semaines).`) : ''; },
  chFluids: () => { const w = avg7(d => d.water), m = avg7(d => d.milk); return w == null && m == null ? '' : L(`This week: ${m != null ? fmtOz(m) + ' of milk' : ''}${m != null && w != null ? ' and ' : ''}${w != null ? fmtMl(w) + ' of water' : ''} a day.`, `Cette semaine : ${m != null ? fmtOz(m) + ' de lait' : ''}${m != null && w != null ? ' et ' : ''}${w != null ? fmtMl(w) + ' d’eau' : ''} par jour.`); },
  lateBox: () => { const ps = [...document.querySelectorAll('#lateBox p, #lateBox .sub, #lateBox div')].map(x => x.textContent.trim()).filter(t => /\.$/.test(t) && t.length > 20 && t.length < 200); return ps[0] || ''; },
  bathBox: () => { const b = DATA.events.filter(e => e.k === 'bath' && e.s <= nowAbs()).sort((a, b) => b.s - a.s)[0]; return b ? L(`Last bath ${relDay(b.d)}.`, `Dernier bain ${relDay(b.d)}.`) : ''; },
  chMeals: () => { const ms = evs14(isMeal), ref = ms.filter(e => acceptanceOf(e) === 'Refused').length; return ms.length ? L(`${ms.length} meals in two weeks, ${ref} refused.`, `${ms.length} repas en deux semaines, ${ref} refusé${ref > 1 ? 's' : ''}.`) : ''; },
  foodBoard: () => { const f = new Set(evs14(isMeal).flatMap(e => foodsOf ? foodsOf(e) : [])); return f.size ? L(`${f.size} different foods offered in the last two weeks.`, `${f.size} aliments différents offerts ces deux dernières semaines.`) : ''; },
  newFoods: () => { const s = todayIdx() - 14, n = foodStats(DATA.events).filter(f => f.first >= s).length; return L(`${n} new food${n === 1 ? '' : 's'} in the last two weeks.`, `${n} nouvel${n > 1 ? 'aux' : ''} aliment${n > 1 ? 's' : ''} ces deux dernières semaines.`); },
  msTags: () => { const ms = DATA.events.filter(e => e.k === 'milestone').sort((a, b) => b.s - a.s); return ms.length ? L(`${ms.length} milestone${ms.length === 1 ? '' : 's'}; latest ${fmtDayShort(ms[0].d)}: ${noteTxt(ms[0].notes || catL(ms[0].cat))}`, `${ms.length} étape${ms.length > 1 ? 's' : ''}; la dernière le ${fmtDayShort(ms[0].d)} : ${noteTxt(ms[0].notes || catL(ms[0].cat))}`) : ''; },
  hlFeed: () => { const h = evs14(e => e.k === 'incident' || e.k === 'medical'), fu = h.filter(e => e.outcome === 'Follow-up Needed').length; return L(`${h.length} health note${h.length === 1 ? '' : 's'} in two weeks${fu ? `, ${fu} needing follow-up` : ''}.`, `${h.length} note${h.length > 1 ? 's' : ''} de santé en deux semaines${fu ? `, ${fu} à suivre` : ''}.`); },
  growthSeg: () => { const w = DATA.events.filter(e => e.mk === 'weight' && e.mv != null).sort((a, b) => a.s - b.s).pop(), dob = dobIdx(); if (!w) return ''; const pc = dob != null ? percentileOf('weight', w.d - dob, w.mv) : null;
    return L(`Latest weight ${fmtMeasure('weight', w.mv)}${pc ? ` (${pc} percentile)` : ''}, ${fmtDayShort(w.d)}.`, `Dernier poids ${fmtMeasure('weight', w.mv)}${pc ? ` (${pc} percentile)` : ''}, le ${fmtDayShort(w.d)}.`); },
  vaxBox: () => { const vs = vaxStatus() || [], v = vs.find(x => !x.got && x.due >= todayIdx() - 30), late = vs.filter(x => !x.got && x.due < todayIdx() - 30).length;
    if (!v && late) return L(`${late} earlier vaccine visit${late > 1 ? 's' : ''} not logged yet (✓ Log date from the booklet).`, `${late} vaccination${late > 1 ? 's' : ''} antérieure${late > 1 ? 's' : ''} pas encore notée${late > 1 ? 's' : ''} (✓ Noter la date du carnet).`);
    return v ? L(`Next: ${v.to ? '4–6 years' : v.mo + '-month'} vaccines, ${relDay(v.due)}.`, `Prochains : vaccins de ${v.to ? '4–6 ans' : v.mo + ' mois'}, ${relDay(v.due)}.`) : L('Up to date with the schedule.', 'À jour selon le calendrier.'); },
  calBox: () => { const a = avg7(d => d.score?.score), p = prev7(d => d.score?.score); return a == null ? '' : L(`Routine score ${Math.round(a)} on average this week`, `Score de routine moyen de ${Math.round(a)} cette semaine`) + vsWeek(a, p, 3, v => Math.round(v)) + '.'; },
  chScore: () => { const ds = [...DAYS.values()].filter(d => d.D >= todayIdx() - 7 && d.D < todayIdx() && d.score?.score != null).sort((a, b) => a.score.score - b.score.score); return ds.length > 1 ? L(`This week from ${ds[0].score.score} (${fmtDayShort(ds[0].D)}) to ${ds[ds.length - 1].score.score} (${fmtDayShort(ds[ds.length - 1].D)}).`, `Cette semaine, de ${ds[0].score.score} (${fmtDayShort(ds[0].D)}) à ${ds[ds.length - 1].score.score} (${fmtDayShort(ds[ds.length - 1].D)}).`) : ''; },
  teethBox: () => { const t = DATA.events.filter(e => e.k === 'tooth').sort((a, b) => b.s - a.s); return t.length ? L(`${t.length === 1 ? '1 tooth' : t.length + ' teeth'} so far; the latest ${fmtDayShort(t[0].d)}.`, `${t.length} dent${t.length > 1 ? 's' : ''} notée${t.length > 1 ? 's' : ''}; la dernière le ${fmtDayShort(t[0].d)}.`) : ''; },
  careBox: () => { const w = avg7(d => d.wet), p = avg7(d => d.poop), last = DATA.events.filter(e => e.k === 'diaper' && isPoopCat(e.cat) && e.s <= nowAbs()).pop();
    return w == null && !last ? '' : L(`This week: ${w != null ? Math.round(w * 10) / 10 + ' wet' : ''}${p != null ? ` · ${Math.round(p * 10) / 10} dirty` : ''} a day${last ? ` · last poop ${relDay(last.d)}` : ''}.`, `Cette semaine : ${w != null ? Math.round(w * 10) / 10 + ' pipi' : ''}${p != null ? ` · ${Math.round(p * 10) / 10} caca` : ''} par jour${last ? ` · dernier caca ${relDay(last.d)}` : ''}.`); },
  chCtTopic: () => { const by = {}; evs14(e => e.k === 'contact').forEach(e => e.tags.filter(t => !/=/.test(t) && !/^(text|call|email|video|from-family|to-family|mom|dad|basic|in-depth|follow-up|answered)$/i.test(t)).forEach(t => by[t] = (by[t] || 0) + 1)); const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 3);
    return top.length ? L(`Most asked about: ${top.map(([t, n]) => `${t} ×${n}`).join(', ')}.`, `Sujets les plus fréquents : ${top.map(([t, n]) => `${tagL(t)} ×${n}`).join(', ')}.`) : ''; },
  ciStrip: () => { let n = 0; for (let D = todayIdx() - 7; D < todayIdx(); D++) if (ciDone(D)) n++; return L(`Check-ins done on ${n} of the last 7 days.`, `Bilans faits ${n} des 7 derniers jours.`); },
  chCtDay: () => { const n = evs14(e => e.k === 'contact').length; return L(`${n} contact${n === 1 ? '' : 's'} in the last two weeks (about ${Math.round(n / 2)} a week).`, `${n} contact${n > 1 ? 's' : ''} ces deux dernières semaines (environ ${Math.round(n / 2)} par semaine).`); },
  ctPer: () => { const c = DATA.events.filter(e => e.k === 'contact' && e.d >= todayIdx() - 6).length; return L(`${c} contact${c === 1 ? '' : 's'} in the last 7 days.`, `${c} contact${c > 1 ? 's' : ''} ces 7 derniers jours.`); },
  chCtHour: () => { const by = {}; evs14(e => e.k === 'contact' && e.st != null).forEach(e => { const b = e.st < 720 ? 'm' : e.st < 1020 ? 'a' : 'e'; by[b] = (by[b] || 0) + 1; }); const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0];
    return top ? L(`Mostly in the ${{ m: 'morning', a: 'afternoon', e: 'evening' }[top[0]]}.`, `Surtout ${{ m: 'le matin', a: 'l’après-midi', e: 'le soir' }[top[0]]}.`) : ''; },
};
/** The takeaway text for a card: its own .take, a TAKES entry, or the first short line it shows. */
function cardTake(card){
  if (card.querySelector(':scope > .take')?.textContent.trim()) return null;   // the card's own bold line already is the takeaway
  for (const el of card.querySelectorAll('[id]')) { const f = TAKES[el.id]; if (f) { try { const t = f(); if (t) return t; } catch {} } }
  const first = card.querySelector(':scope > :not(.card-head):not(.chartbox):not(.tbl-wrap) li, :scope > :not(.card-head) p:not(.hint):not(.sub):not(.faint):not(.take), :scope > p:not(.hint):not(.sub):not(.take)')
    || [...card.children].find(x => !x.matches('.card-head, .take, .m2take, .chartbox, .tbl-wrap, .chips, .seg, .hint, .sub, .row') && !x.querySelector('table, canvas') && x.innerText.trim());
  const txt = (first ? [...first.querySelectorAll('*')].filter(n => !n.children.length).map(n => n.textContent.trim()).filter(Boolean).join(' ') || first.textContent : '').replace(/\s+/g, ' ').trim();
  return txt && txt.length > 8 ? (txt.length > 120 ? txt.slice(0, 117) + '…' : txt) : '';
}
function foldCards(view){
  const box = $('#v-' + view); if (!box) return;
  const on = foldPhone() && FOLD_VIEWS.includes(view) && !TOUR && !(view === 'health' && (box.dataset.ht || 'all') !== 'all');   // 3.4.2: a Health tab shows its card open
  const cards = [...box.querySelectorAll('.card')].filter(c => !c.closest('.hidden') && !c.classList.contains('hidden') && c.querySelector(':scope > .card-head'));
  UI.m2open ||= {};
  cards.forEach((c, i) => {
    c.querySelector(':scope > .m2take')?.remove();
    if (!on) { c.classList.remove('m2fold', 'open'); return; }
    const key = view + ':' + (c.id || c.querySelector('[id]')?.id || i), open = UI.m2open[key] ?? true;   // 3.4.5: open unless you folded it
    c.dataset.fold = key; c.classList.add('m2fold'); c.classList.toggle('open', open);
    const t = cardTake(c); if (t) c.querySelector(':scope > .card-head').insertAdjacentHTML('afterend', `<p class="m2take">${esc(t)}</p>`);
  });
  // 3.4.5: one tap folds every section to its takeaway (or opens them all again)
  box.querySelector(':scope > .m2all')?.remove();
  if (on && cards.length > 2) { const any = cards.some(c => c.classList.contains('open'));
    box.insertAdjacentHTML('afterbegin', `<div class="m2all"><button type="button" class="linkbtn" data-m2all="${any ? 0 : 1}">${any ? L('▴ Fold all to their takeaways', '▴ Tout replier') : L('▾ Open all', '▾ Tout ouvrir')}</button></div>`); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-m2all]'); if (!b) return;
  const open = b.dataset.m2all === '1'; UI.m2open ||= {};
  $$(`#v-${VIEW} .m2fold`).forEach(c => { UI.m2open[c.dataset.fold] = open; }); saveUI(); haptic(5); foldCards(VIEW);
  if (open) $$(`#v-${VIEW} canvas`).forEach(cv => { try { Chart.getChart(cv)?.resize(); } catch {} });
});
document.addEventListener('click', e => {
  const h = e.target.closest('.m2fold > .card-head'); if (!h || e.target.closest('button, a, input, select, label')) return;
  const c = h.parentElement, open = !c.classList.contains('open');
  c.classList.toggle('open', open); UI.m2open ||= {}; UI.m2open[c.dataset.fold] = open; saveUI(); haptic(5);
  if (open) { c.querySelectorAll('canvas').forEach(cv => { try { Chart.getChart(cv)?.resize(); } catch {} }); if (!reduceMotion()) { c.classList.remove('unfold'); void c.offsetWidth; c.classList.add('unfold'); } }
});
{ const base = renderView; renderView = function(...a){ const r = base.apply(this, a); try { foldCards(VIEW); } catch (err) { console.warn('fold', err); } return r; }; }

/* Day panel (phones): the score shows only the parts that lost points (tap “All parts” for the rest); numbers three across. */
function compactDrawer(){
  const body = $('#drBody'); if (!body || !foldPhone()) return;
  const prs = [...body.querySelectorAll('.parts .pr')]; if (!prs.length) return;
  let full = 0;
  prs.forEach(pr => { const t = pr.lastElementChild?.textContent.replace(/\s/g, '') || '', m = t.match(/^([\d.]+)\/([\d.]+)/);
    const isFull = m && +m[1] >= +m[2]; pr.classList.toggle('full', !!isFull); if (isFull) full++; });
  const parts = body.querySelector('.parts');
  if (full && !body.querySelector('.drallparts')) parts.insertAdjacentHTML('afterend', `<button type="button" class="btn sm drallparts">${L(`All parts (${full} at full points) ▾`, `Toutes les parties (${full} au maximum) ▾`)}</button>`);
  parts.classList.toggle('showall', !!UI.drAllParts);
}
document.addEventListener('click', e => { if (e.target.closest('.drallparts')) { UI.drAllParts = !UI.drAllParts; saveUI(); compactDrawer(); } });
{ const base = renderDrawer; renderDrawer = function(...a){ const r = base.apply(this, a); try { compactDrawer(); } catch {} return r; }; }
