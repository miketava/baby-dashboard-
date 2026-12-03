/* ── Upcoming visits & appointments as a calendar strip (v1.40) ──
   One line per kind (🚗 parent visits · 🏠 home visits · 🩺 appointments): today's date, then up to the next three, each a
   small calendar page, with the gap in days between them on the arrows. Tap a page for the details below the strip. */
let UP_ITEMS = [];
const calMonth = D => new Date(isoOf(D) + 'T12:00:00').toLocaleDateString(S.lang === 'fr' ? 'fr-CA' : 'en-CA', { month: 'short' }).replace('.', '');
/* 3.7.1: tomorrow stands out: an amber page with “Tmrw” on top and a soft pulse */
/* 3.8.1: today's page says “Today”: solid green when something is on today, a quiet dashed “you are here” when not */
const calPage = (D, cls, i) => { const td = /today/.test(cls), tm = D === todayIdx() + 1 && !td;
  const lab = td ? L('Today', 'Auj.') : tm ? L('Tmrw', 'Demain') : calMonth(D);
  return `<button type="button" class="ucal ${cls}${tm ? ' tmrw' : ''}"${i != null ? ` data-up="${i}"` : ' disabled'} aria-label="${esc((td ? L('Today', 'Aujourd’hui') + ' · ' : tm ? L('Tomorrow', 'Demain') + ' · ' : '') + fmtDay(D))}"><span class="m">${esc(lab)}</span><span class="d">${+isoOf(D).slice(8)}</span></button>`; };
function upRowHTML(icon, label, list){
  const T0 = todayIdx(), ev = list.slice(0, 3); let prev = T0, html = '';
  const onToday = ev.find(e => e.D === T0);
  html += calPage(T0, `today${onToday ? ' has' : ''}`, onToday ? UP_ITEMS.push(onToday) - 1 : null);
  ev.filter(e => e !== onToday).forEach(e => { const d = e.D - prev; prev = e.D;
    html += `<span class="ugap"><small>${d ? d + L('d', 'j') : L('same', 'même')}</small>→</span>${calPage(e.D, '', UP_ITEMS.push(e) - 1)}`; });
  return `<div class="urow" title="${esc(label)}"><span class="uic" aria-label="${esc(label)}">${icon}</span>${html}${ev.length ? '' : `<span class="faint unone">${L('none in the next 60 days', 'aucune d’ici 60 jours')}</span>`}</div>`;
}
/** v1.43: “Coming up” box at the top of Today's plan: collapsed, the kinds with a count of what's ahead (next 60 days);
    expanded, the calendar strip. Open / closed is remembered on this device. '' when the calendar isn't connected. */
function upLists(m){
  const T0 = todayIdx(), byTime = (a, b) => a.D - b.D || a.st - b.st;
  /* 3.8.5: today's items stay on their row all day (even once over), so Today shows green whenever that row has something today */
  const pv = (Array.isArray(DATA.base?.planned) ? DATA.base.planned : []).map(x => ({ D: parseDate(x.date), st: parseTime(x.start), en: parseTime(x.end) })).filter(x => x.D === T0 && x.st != null);
  const ahead = upcomingVisits(99).filter(v => v.D !== T0 || m.visit);
  const visits = [...pv.filter(x => !ahead.some(v => v.D === x.D && v.st === x.st)).map(x => ({ ...x, past: true })), ...ahead].sort(byTime).map(v => ({ ...v, kind: 'visit' }));
  const ua = upcomingAppts(99), todayA = apptList().filter(a => apptMine(a) && a.D === T0 && !ua.includes(a)).map(a => ({ ...a, past: true }));
  const all = [...todayA, ...ua].sort(byTime), home = all.filter(a => a.home).map(a => ({ ...a, kind: 'home' })), appt = all.filter(a => !a.home).map(a => ({ ...a, kind: 'appt' }));
  return { visits, home, appt };
}
function upcomingBoxHTML(m){
  if (!Array.isArray(DATA.base?.planned)) return '';
  const { visits, home, appt } = upLists(m), T0 = todayIdx(), open = !!S.upOpen;
  const kinds = [['🚗', L('Parent visits', 'Visites des parents'), visits, mod('visits') || visits.length], ['🏠', L('Home visits', 'Visites à domicile'), home, home.length], ['🩺', L('Appointments', 'Rendez-vous'), appt, true]].filter(k => k[3]);
  const soon = l => l.some(e => e.D <= T0 + 1);   // today or tomorrow: highlighted
  const ct = l => l.filter(e => !e.past).length;   // the count is what's still ahead
  const sum = kinds.map(([ic, lab, l]) => `<span class="upk${ct(l) ? '' : ' none'}${soon(l) ? ' soon' : ''}" title="${esc(lab)}: ${ct(l)}">${ic}<span class="upn">${ct(l)}</span></span>`).join('');
  const next = [...visits, ...home, ...appt].filter(e => !e.past).sort((a, b) => a.D - b.D || a.st - b.st)[0];
  return `<div class="upbox${open ? ' open' : ''}">
    <button type="button" class="upsum" data-uptoggle aria-expanded="${open}"><span class="uptitle">📅 ${L('Coming up', 'À venir')}</span><span class="upks">${sum}</span>${!open && next ? `<span class="upnext ${next.D === T0 + 1 ? 'tmrw' : 'faint'}">${esc(relDay(next.D))}</span>` : ''}<span class="upchev">${open ? '▾' : '▸'}</span></button>
    ${open ? upcomingStripHTML(m) : ''}</div>`;
}
function upcomingStripHTML(m){
  if (!Array.isArray(DATA.base?.planned)) return '';
  UP_ITEMS = [];
  const { visits, home, appt } = upLists(m);
  const rows = [upRowHTML('🚗', L('Parent visits', 'Visites des parents'), visits)];
  if (home.length) rows.push(upRowHTML('🏠', L('Home visits', 'Visites à domicile'), home));
  if (appt.length || !home.length) rows.push(upRowHTML('🩺', L('Appointments', 'Rendez-vous'), appt));
  return `<div class="upstrip">${rows.join('')}<div class="upop" id="upPop" hidden></div></div>`;
}
function showUpcoming(i, btn){
  const e = UP_ITEMS[i], pop = $('#upPop'); if (!e || !pop) return;
  if (!pop.hidden && pop.dataset.i === String(i)) { pop.hidden = true; btn.classList.remove('sel'); return; }
  $$('.ucal.sel').forEach(b => b.classList.remove('sel')); btn.classList.add('sel');
  const kind = { visit: ['🚗', L('Parent visit', 'Visite des parents')], home: ['🏠', L('Home visit', 'Visite à domicile')], appt: ['🩺', L('Appointment', 'Rendez-vous')] }[e.kind];
  const dur = e.en != null ? e.en - e.st : null, link = e.where && /^https?:/i.test(e.where) ? e.where : null;
  const mapq = e.where && !link ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.where)}` : null;
  pop.dataset.i = i; pop.hidden = false;
  pop.innerHTML = `<div class="uph">${kind[0]} <b>${esc(e.title || kind[1])}</b></div>
    <div>📅 <b>${esc(relDay(e.D))}</b> · ${esc(fmtDay(e.D))}</div>
    <div>🕒 ${fmtTime(e.st)}${e.en != null ? '–' + fmtTime(e.en) : ''}${dur > 0 ? ` <span class="faint">(${fmtDur(dur)})</span>` : ''}</div>
    ${e.where ? `<div>📍 ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(e.where)}</a>` : `<a href="${mapq}" target="_blank" rel="noopener">${esc(e.where)}</a>`}</div>` : ''}
    ${e.desc ? `<div class="faint">${esc(e.desc)}</div>` : ''}
    ${e.kind === 'appt' && e.D <= todayIdx() + 1 && e.id ? `<div><button type="button" class="btn sm primary" data-docrep="${esc(e.id)}">📄 ${L('Summary for this appointment', 'Sommaire pour ce rendez-vous')}</button></div>` : ''}
    <div class="faint">${e.kind === 'visit' ? L('From your calendar (only the date and times are read for visits).', 'De votre agenda (seuls la date et les heures sont lus pour les visites).') : `${L('Calendar', 'Agenda')}: ${esc(e.calendar || '—')}`}</div>`;
}
