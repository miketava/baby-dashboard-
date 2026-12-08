/* ═════════════════════════════════════════════════════════════════════════════
   3.20.0 — CALENDAR. A month of what's scheduled: family visits (from the Google Calendar and as logged), home visits
   and appointments (the calendar's, accepted for this child; unanswered ones with a ?), vaccines due, the birthday.
   Tap a day for its list; a past day also opens its entries. Weeks start on the day set in Settings → General.
   ═════════════════════════════════════════════════════════════════════════════ */
const wkStart = () => { const v = +S.weekStart; return Number.isInteger(v) && v >= 0 && v <= 6 ? v : 1; };
const weekStartOf = D => D - ((idxDate(D).getUTCDay() - wkStart() + 7) % 7);
const WD_NAMES = () => FRL() ? ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_FULL = () => FRL() ? ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const wdHeads = () => { const n = WD_NAMES(), s = wkStart(); return [0, 1, 2, 3, 4, 5, 6].map(i => n[(s + i) % 7]); };

/** Everything scheduled on day D: [{ ic, t, time, kind, pending }] sorted by time. */
function calEvents(D){
  const out = [], T0 = todayIdx(), iso = isoOf(D), tm = (a, b) => a != null ? fmtTime(a) + (b != null && b > a ? '–' + fmtTime(b) : '') : '';
  const planned = (Array.isArray(DATA.base?.planned) ? DATA.base.planned : []).filter(x => x.date === iso);
  planned.forEach(x => out.push({ ic: '👨‍👩‍👧', t: L('Family visit', 'Visite de la famille'), time: tm(parseTime(x.start), parseTime(x.end)), st: parseTime(x.start), kind: 'visit' }));
  if (!planned.length) DATA.events.filter(e => e.d === D && e.k === 'visit').forEach(e => out.push({ ic: '👨‍👩‍👧', t: L('Family visit', 'Visite de la famille'), time: tm(e.st, e.t), st: e.st, kind: 'visit' }));
  const appts = typeof apptList === 'function' ? apptList().filter(a => a.D === D && !(typeof apptIgnored === 'function' && apptIgnored(a))) : [];
  appts.forEach(a => { const mine = apptMine(a), pend = !(S.apptFor || {})[a.id]; if (!mine && !pend) return;
    out.push({ ic: a.home ? '🏡' : '🩺', t: String(a.title || L('Appointment', 'Rendez-vous')).split(/\s+[-–—]\s+/)[0] + (pend ? ' ?' : ''), time: tm(a.st, a.en), st: a.st, kind: a.home ? 'home' : 'appt', pending: pend }); });
  if (!appts.length) DATA.events.filter(e => e.d === D && (e.k === 'homevisit' || e.k === 'medical')).forEach(e => out.push({ ic: e.k === 'homevisit' ? '🏡' : '🩺', t: e.notes ? String(e.notes).slice(0, 40) : catL(e.cat), time: tm(e.st, e.t), st: e.st, kind: e.k === 'homevisit' ? 'home' : 'appt' }));
  DATA.events.filter(e => e.d === D && e.k === 'vaccine').forEach(e => out.push({ ic: '💉', t: L('Vaccines', 'Vaccins'), time: tm(e.st), st: e.st, kind: 'vax' }));
  if (mod('health') && typeof vaxStatus === 'function') (vaxStatus() || []).filter(v => !v.got && v.due === D && D >= T0 - 30).forEach(v => out.push({ ic: '💉', t: L(`Vaccines due (${v.mo} months)`, `Vaccins prévus (${v.mo} mois)`), time: '', st: -1, kind: 'vax', pending: true }));
  const dob = typeof dobIdx === 'function' ? dobIdx() : null;
  if (dob != null && D > dob && iso.slice(5) === isoOf(dob).slice(5)) { const y = +iso.slice(0, 4) - +isoOf(dob).slice(0, 4); out.push({ ic: '🎂', t: L(`${kidName(kidIdx())} turns ${y}`, `${kidName(kidIdx())} a ${y} an${y > 1 ? 's' : ''}`), time: '', st: -2, kind: 'bday' }); }
  return out.sort((a, b) => (a.st ?? 9e9) - (b.st ?? 9e9));
}
const calYM = () => { const m = /^\d{4}-\d{2}$/.test(UI.calMonth || '') ? UI.calMonth : isoOf(todayIdx()).slice(0, 7); return m; };
function calMonthShift(n){ const [y, m] = calYM().split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); UI.calMonth = d.toISOString().slice(0, 7); saveUI(); renderCalendar(); }
function renderCalendar(){
  const root = $('#calRoot'); if (!root) return;
  const ym = calYM(), first = parseDate(ym + '-01'), [y, mo] = ym.split('-').map(Number), last = parseDate(new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10));
  const start = weekStartOf(first), end = weekStartOf(last) + 6, T0 = todayIdx(), sel = UI.calDay != null && UI.calDay >= start && UI.calDay <= end ? UI.calDay : (T0 >= first && T0 <= last ? T0 : first);
  const title = idxDate(first).toLocaleDateString(FRL() ? 'fr-CA' : 'en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  let g = '';
  for (let D = start; D <= end; D++) { const ev = calEvents(D), dt = idxDate(D).getUTCDate();
    g += `<button type="button" class="calc${D < first || D > last ? ' c-out' : ''}${D === T0 ? ' c-today' : ''}${D === sel ? ' c-sel' : ''}${D < T0 ? ' c-past' : ''}" data-calday="${D}" aria-label="${esc(fmtDay(D))}${ev.length ? ' · ' + esc(ev.map(e => e.t).join(', ')) : ''}">
      <span class="caln">${dt}</span><span class="calev">${ev.slice(0, 3).map(e => `<i class="k-${e.kind}${e.pending ? ' pend' : ''}">${e.ic}</i>`).join('')}${ev.length > 3 ? `<small>+${ev.length - 3}</small>` : ''}</span></button>`; }
  const dayList = D => { const ev = calEvents(D); return `<div class="calday"><div class="row" style="justify-content:space-between;align-items:center"><b>${esc(fmtDay(D))}</b>${D <= T0 && DAYS.get(D) ? `<button type="button" class="btn sm" data-calopen="${D}">${L('Entries', 'Entrées')} ›</button>` : ''}</div>
    ${ev.length ? `<ul class="callist">${ev.map(e => `<li class="${e.pending ? 'pend' : ''}"><span>${e.ic}</span><b>${esc(e.t)}</b>${e.time ? `<small>${esc(e.time)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="faint">${L('Nothing scheduled.', 'Rien de prévu.')}</p>`}</div>`; };
  const up = []; for (let D = T0; D <= T0 + 21 && up.length < 8; D++) calEvents(D).forEach(e => up.push({ D, e }));
  root.innerHTML = `<div class="card"><div class="card-head"><div><h2>📅 ${esc(title.charAt(0).toUpperCase() + title.slice(1))}</h2><div class="sub">${L('Visits, appointments, vaccines due and the birthday · weeks start on', 'Visites, rendez-vous, vaccins prévus et l’anniversaire · semaines débutant le')} ${WD_FULL()[wkStart()]}</div></div>
      <div class="row" style="gap:6px"><button type="button" class="btn sm" data-calmo="-1" aria-label="${L('Previous month', 'Mois précédent')}">‹</button><button type="button" class="btn sm" data-calmo="0">${L('Today', 'Aujourd’hui')}</button><button type="button" class="btn sm" data-calmo="1" aria-label="${L('Next month', 'Mois suivant')}">›</button></div></div>
    <div class="calh">${wdHeads().map(x => `<span>${x}</span>`).join('')}</div><div class="calg">${g}</div>
    <div class="tl-legend" style="margin-top:8px"><span>👨‍👩‍👧 ${L('family visit', 'visite de la famille')}</span><span>🏡 ${L('home visit', 'visite à domicile')}</span><span>🩺 ${L('appointment', 'rendez-vous')}</span><span>💉 ${L('vaccines', 'vaccins')}</span><span class="faint">${L('faded = not confirmed yet', 'pâle = pas encore confirmé')}</span></div>
    ${dayList(sel)}</div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>⏭ ${L('Coming up', 'À venir')}</h2><div class="sub">${L('The next three weeks', 'Les trois prochaines semaines')}</div></div></div>
      ${up.length ? `<ul class="callist">${up.map(({ D, e }) => `<li class="${e.pending ? 'pend' : ''}"><span>${e.ic}</span><b>${esc(e.t)}</b><small>${esc(D === T0 ? L('today', 'aujourd’hui') : D === T0 + 1 ? L('tomorrow', 'demain') : fmtDayShort(D))}${e.time ? ' · ' + esc(e.time) : ''}</small></li>`).join('')}</ul>` : `<p class="faint">${L('Nothing in the next three weeks. Visits come from your Google Calendar (Settings → Setup guide).', 'Rien dans les trois prochaines semaines. Les visites viennent de votre agenda Google (Réglages → Guide d’installation).')}</p>`}</div>`;
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-calmo]'); if (m) { if (+m.dataset.calmo === 0) { UI.calMonth = isoOf(todayIdx()).slice(0, 7); UI.calDay = todayIdx(); saveUI(); return renderCalendar(); } return calMonthShift(+m.dataset.calmo); }
  const d = e.target.closest('[data-calday]'); if (d) { UI.calDay = +d.dataset.calday; saveUI(); haptic(5); return renderCalendar(); }
  const o = e.target.closest('[data-calopen]'); if (o) openDrawer(+o.dataset.calopen);
});
