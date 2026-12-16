/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 3 (2.2) — Timeline on phones: one day at a time, hours top to bottom, blocks you can tap.
   ‹ › or a sideways swipe change the day; Day / Grid switches back to the 24-hour grid (rows or columns) as before.
   Uses the same segments as the grid (daySegments: midnight split, lanes, wakings drawn inside the night) and the
   same filters (funnel on the card).
   ════════════════════════════════════════════════════════════════════════════ */
const DV_H = 46;                 // pixels per hour
let DV_SCROLLED = false;         // scrolled to now / the morning since the Timeline was opened (only once: changing day keeps the hour in view)
const dvPhone = () => innerWidth <= 720;
const dvOn = () => dvPhone() && (UI.tlMode || 'day') === 'day' && !(multiKid() && S.kidView === 'all') && !(TOUR && TOUR.steps[TOUR.i]?.tab === 'timeline' && !TOUR.steps[TOUR.i].dayview);   // the tour shows the grid for its grid steps
/** The first day the day view reaches: the first log, or an earlier day summary. */
function dvFirstDay(){ const T0 = todayIdx(), f = dataSpan()[0] ?? T0, ds = typeof dsDates === 'function' ? dsDates() : []; return ds.length ? Math.min(f, parseDate(ds[0])) : f; }
function dvDay(){ const T0 = todayIdx(), first = dvFirstDay(); let D = UI.tlDay ?? T0; return Math.max(first, Math.min(T0, D)); }
const dvLabel = D => { const T0 = todayIdx(); return D === T0 ? L('Today', 'Aujourd’hui') : D === T0 - 1 ? L('Yesterday', 'Hier') : fmtDay(D, { weekday: 'long' }); };

function renderDayView(){
  const box = $('#dayView'); if (!box) return;
  document.body.classList.toggle('tl-day', dvOn());
  if (!dvPhone()) { if (box.innerHTML) box.innerHTML = ''; return; }
  const mode = `<div class="seg dvmode" role="group" aria-label="${esc(L('Timeline layout', 'Disposition'))}"><button type="button" data-dvmode="day" class="${dvOn() ? 'on' : ''}">${L('Day', 'Jour')}</button><button type="button" data-dvmode="grid" class="${dvOn() ? '' : 'on'}">${L('All days', 'Tous les jours')}</button></div>`;
  if (!dvOn()) { box.innerHTML = mode; return; }
  const D = dvDay(), T0 = todayIdx(), first = dvFirstDay(), m = DAYS.get(D);
  const { segs, marks, links } = daySegments(D);
  const y = min => (min / 60 * DV_H).toFixed(1);
  const hours = Array.from({ length: 25 }, (_, h) => `<div class="dvh" style="top:${y(h * 60)}px"><span>${h < 24 ? pad(h) + ':00' : ''}</span></div>`).join('');
  const blocks = segs.map(sg => {
    const e = sg.e, top = sg.x0, h = Math.max(20, (sg.x1 - sg.x0) / 60 * DV_H), n = sg.n || 1, lane = sg.lane || 0, col = catColor(e.cat);
    const inner = !!sg.host, tall = h >= 40;
    const time = `${fmtTime(Math.max(e.s, D * DAY) - D * DAY)}${e.t != null ? '–' + (e.ongoing ? L('now', 'maint.') : fmtTime(Math.min(e.t, (D + 1) * DAY) - D * DAY)) : ''}`;
    return `<button type="button" class="dvb${inner ? ' in' : ''}${e.ongoing ? ' live' : ''}${sg.cl ? ' cl' : ''}${sg.cr ? ' cr' : ''}" data-dvev="${e.id}" style="top:${y(top)}px;height:${h.toFixed(1)}px;--l:${lane};--n:${n};--c:${col}">
      <span class="dvt">${cat(e.cat).icon}${tall || (sg.x1 - sg.x0) >= 25 ? ` <b>${esc(catL(e.cat))}</b>` : ''}</span>${tall ? `<small>${time}${isSleep(e) && e.so > e.s && !sg.cl ? ` · ${L('asleep', 'endormie')} ${fmtTime((e.so - e.d * DAY) % DAY)}` : ''}</small>` : ''}</button>`; }).join('');
  // instant entries: icons in the right-hand column. 0.15: ones within 30 minutes of each other are one pill
  // (two icons + "+N"); tapping it lists them, so a busy bath-and-bedtime half hour doesn't pile up
  const groups = []; marks.slice().sort((a, b) => a.x - b.x).forEach(k => { const g = groups[groups.length - 1]; if (g && k.x - g[0].x <= 30) g.push(k); else groups.push([k]); });
  const mk = groups.map(g => { const py = g[0].x / 60 * DV_H;
    if (g.length === 1) { const k = g[0]; return `<button type="button" class="dvm" data-dvev="${k.e.id}" style="top:${(py - 13).toFixed(1)}px;--s:0" title="${esc(catL(k.e.cat) + ' ' + fmtTime(k.x))}">${cat(k.e.cat).icon}</button>`; }
    const ic = [...new Set(g.map(k => cat(k.e.cat).icon))];
    return `<button type="button" class="dvm grp" data-dvgrp="${g.map(k => k.e.id).join(',')}" style="top:${(py - 13).toFixed(1)}px;--s:0" title="${esc(L(`${g.length} entries`, `${g.length} entrées`))}">${ic.slice(0, 2).join('')}<b>${g.length}</b></button>`; }).join('');
  const lk = links.map(k => `<i class="dvlink" style="top:${y(k.x0)}px;height:${Math.max(2, (k.x1 - k.x0) / 60 * DV_H).toFixed(1)}px"></i><button type="button" class="dvm" data-dvev="${k.e.id}" style="top:${(k.x0 / 60 * DV_H - 13).toFixed(1)}px;--s:0">💬</button>`).join('');
  const vs = visitSpans(D).map(k => `<i class="dvlink dvvisit" style="top:${y(k.x0)}px;height:${Math.max(2, (k.x1 - k.x0) / 60 * DV_H).toFixed(1)}px" title="${esc(L('Visit', 'Visite') + ' ' + fmtTime(k.x0) + '–' + fmtTime(k.x1))}"></i>`).join('');   // 3.4.0: drop-off → pick-up
  const now = D === T0 ? `<div class="dvnow" style="top:${y(nowMin())}px"><span>${fmtTime(nowMin())}</span></div>` : '';
  const sc = m?.score?.score ?? (D === T0 && m && mod('schedule') ? scoreDay(m)?.score : null);
  const chip = (v, l) => v ? `<span class="dvc"><b>${v}</b><small>${l}</small></span>` : '';
  const chips = m ? [
    m.nightKnown ? chip(fmtDur(m.nightSleep), L('night', 'nuit')) : '',
    m.napCount || m.daySleep ? chip(`${m.napCount || 0} · ${fmtDur(m.daySleep || 0)}`, L('naps', 'siestes')) : '',
    m.milk != null ? chip(fmtOz(m.milk), L('milk', 'lait')) : '',
    mod('diapers') && (m.wet || m.poop) ? chip(`${m.wet || 0} · ${m.poop || 0}`, L('wet · dirty', 'pipi · caca')) : '',
    sc != null ? `<button type="button" class="dvc score ${scoreTone(sc)}" data-dvday="${D}"><b>${sc}</b><small>${L('score', 'score')}</small></button>` : '',
  ].join('') : '';
  // Already showing a day: change only what differs (title, date, arrows, chips, hours), so nothing else is rebuilt or flashes
  const card = box.querySelector('.dvcard');
  if (card && box.querySelector('.dvmode button.on')?.dataset.dvmode === 'day') {
    card.querySelector('.card-head h2').textContent = dvLabel(D);
    const dt = card.querySelector('.dvdate'); dt.innerHTML = dvDateHTML(D, T0); dt.dataset.dvday = D; dt.classList.toggle('istoday', D === T0); dt.classList.toggle('past', D < T0);
    card.querySelector('[data-dvgo="-1"]').disabled = D <= first; card.querySelector('[data-dvgo="1"]').disabled = D >= T0; card.querySelector('[data-dvtoday]').hidden = D >= T0;
    let ch = card.querySelector('.dvchips'); if (!ch) { card.querySelector('.dvnav').insertAdjacentHTML('afterend', '<div class="dvchips"></div>'); ch = card.querySelector('.dvchips'); }
    ch.innerHTML = chips; ch.hidden = !chips;
    const ag = card.querySelector('.dvag'); ag.innerHTML = `${hours}${blocks}${vs}${lk}${mk}${now}${segs.length || marks.length ? '' : `<p class="dvempty">${L('Nothing logged this day', 'Rien de noté ce jour-là')}</p>`}`;
    dvEntries(D); return dvFirstScroll(D, segs);
  }
  box.innerHTML = `${mode}
    <div class="card dvcard" data-noswipe>
      <div class="card-head"><div><h2>${esc(dvLabel(D))}</h2><div class="sub">${L('Tap a block for details and to edit · swipe sideways or ‹ › for other days · the funnel hides categories', 'Touchez un bloc pour les détails et pour modifier · glissez de côté ou ‹ › pour les autres jours · l’entonnoir masque des catégories')}</div></div></div>
      <div class="dvnav"><button type="button" class="btn" data-dvgo="-1" ${D <= first ? 'disabled' : ''} aria-label="${esc(L('Previous day', 'Jour précédent'))}">‹</button>
        <button type="button" class="dvdate${D === T0 ? ' istoday' : D < T0 ? ' past' : ''}" data-dvday="${D}">${dvDateHTML(D, T0)}</button>
        <button type="button" class="btn" data-dvgo="1" ${D >= T0 ? 'disabled' : ''} aria-label="${esc(L('Next day', 'Jour suivant'))}">›</button>
        <button type="button" class="btn dvtoday" data-dvtoday ${D >= T0 ? 'hidden' : ''}>${L('Today', 'Auj.')} »</button></div>
      ${chips ? `<div class="dvchips">${chips}</div>` : ''}
      <div class="dvag" style="height:${y(24 * 60)}px">${hours}${blocks}${vs}${lk}${mk}${now}${segs.length || marks.length ? '' : `<p class="dvempty">${L('Nothing logged this day', 'Rien de noté ce jour-là')}</p>`}</div>
      <div class="dventries" id="dvEntries"></div>
    </div>`;   /* inside the day card, so the sticky date bar stays on top while reading the list */
  dvEntries(D); dvFirstScroll(D, segs);
}
/** 3.14.0: the day button says when it isn't today (“3 days ago”), green when it is. */
/** The day's entries under the column, in order, like Today's entries: tap one for details, ✏️ to fix it. */
function dvEntries(D){
  const box = $('#dvEntries'); if (!box) return;
  const hid = hiddenSet(), m = DAYS.get(D);
  const carry = DATA.events.filter(e => e.t != null && e.d < D && e.t > D * DAY && showOnGrid(e, hid));
  const own = (m?.evs || []).filter(e => showOnGrid(e, hid)).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.s - b.s);
  const all = [...carry.map(e => [e, true]), ...own.map(e => [e, false])], open = UI.dvEvAll === D, N = 10;
  box.innerHTML = `<div class="card-head"><div><h2>${esc(L('Entries', 'Entrées'))}</h2><div class="sub">${all.length ? esc(L(`${all.length} entr${all.length === 1 ? 'y' : 'ies'} · in order · tap one for details, ✏️ to fix it`, `${plural(all.length, 'entrée', 'entrées', 'entrée', 'entrées')} · dans l’ordre · touchez-en une pour les détails, ✏️ pour corriger`)) : ''}</div></div></div>
    ${all.length ? `<ul class="evlist">${(open ? all : all.slice(0, N)).map(([e, c]) => evLi(e, D, c, null)).join('')}</ul>${all.length > N ? `<button type="button" class="btn sm ghost" data-dvevall style="margin-top:6px">${open ? L('Show fewer', 'Voir moins') : L(`Show all ${all.length}`, `Tout voir (${all.length})`)}</button>` : ''}`
      : `<p class="muted" style="margin:4px 0">${esc(L('Nothing logged this day.', 'Rien de noté ce jour-là.'))}</p>`}`;
}
document.addEventListener('click', e => {
  const box = e.target.closest?.('#dvEntries'); if (!box) return;
  if (e.target.closest('[data-dvevall]')) { UI.dvEvAll = UI.dvEvAll === dvDay() ? null : dvDay(); saveUI(); return dvEntries(dvDay()); }
  const li = e.target.closest('li[data-ev]'); if (li && !e.target.closest('[data-edit], a')) { const ev = evById(li.dataset.ev); if (ev) openDrawer(ev.d, ev.id); }
});
function dvDateHTML(D, T0){ const n = T0 - D;
  return `<span>${esc(fmtDay(D, { weekday: 'short', month: n > 0 ? 'short' : 'long', day: 'numeric' }))}</span>${n === 0 ? `<small class="dvrel">${L('today', 'aujourd’hui')}</small>` : n > 0 ? `<small class="dvrel">${n === 1 ? L('yesterday', 'hier') : L(`${n} days ago`, `il y a ${n} jours`)}</small>` : ''}`; }
/** Once when the Timeline is opened: bring now (today) or the morning into view. Changing day never scrolls. */
function dvFirstScroll(D, segs){
  if (DV_SCROLLED || VIEW !== 'timeline') return; DV_SCROLLED = true;
  const ag = $('#dayView .dvag'), at = D === todayIdx() ? nowMin() - 120 : (segs.filter(s => !isNight(s.e)).map(s => s.x0).sort((a, b) => a - b)[0] ?? 360) - 60;
  if (ag) requestAnimationFrame(() => scrollTo({ top: Math.max(0, ag.getBoundingClientRect().top + scrollY + at / 60 * DV_H - 140), behavior: 'auto' }));
}
function dvGo(delta){
  const D = dvDay() + delta, T0 = todayIdx(), first = dvFirstDay(); if (D < first || D > T0) { haptic(20); return false; }
  UI.tlDay = D; saveUI(); haptic(5);
  // the header (date, ‹ ›) stays put and the page keeps its scroll: only the day's chips and hours slide
  const y = scrollY, moving = () => $$('#dayView .dvag, #dayView .dvchips');
  const swap = () => { renderDayView(); if (Math.abs(scrollY - y) > 1) scrollTo(0, y); };
  if (reduceMotion()) { swap(); return true; }
  moving().forEach(el => { el.style.transition = 'transform .14s var(--ease),opacity .14s'; el.style.transform = `translateX(${delta > 0 ? -36 : 36}px)`; el.style.opacity = '0'; });
  setTimeout(() => { swap(); moving().forEach(el => { el.style.transition = 'none'; el.style.transform = `translateX(${delta > 0 ? 36 : -36}px)`; el.style.opacity = '0';
    requestAnimationFrame(() => { el.style.transition = 'transform .22s var(--spring),opacity .2s'; el.style.transform = ''; el.style.opacity = ''; }); }); }, 140);
  return true;
}
/** Details of one entry in the bottom sheet, with Edit and Open the day. */
/** A cluster of quick entries (within 30 min): list them; tap one for its details. */
function dvGroup(ids){
  const evs = ids.map(evById).filter(Boolean).sort((a, b) => a.s - b.s); if (!evs.length) return;
  const t = e => fmtTime(e.st ?? 0);
  openSheet(L(`${evs.length} entries · ${t(evs[0])}–${t(evs[evs.length - 1])}`, `${evs.length} entrées · ${t(evs[0])}–${t(evs[evs.length - 1])}`),
    `<div class="dvglist">${evs.map(e => `<button type="button" class="dvgrow" data-dvgev="${e.id}"><span class="tm">${t(e)}</span><span class="ic">${cat(e.cat).icon}</span><span class="nm">${esc(catL(e.cat))}${e.notes ? `<small>${esc(String(e.notes).slice(0, 60))}</small>` : ''}</span><span class="go">›</span></button>`).join('')}</div>`);
}
document.addEventListener('click', e => { const r = e.target.closest('[data-dvgev]'); if (!r) return; haptic(5); dvInfo(r.dataset.dvgev); });
function dvInfo(id){
  const e = evById(id); if (!e) return;
  const canEdit = !editBlock(e);   // includes your own just-logged entries, even with example data
  openSheet(`${cat(e.cat).icon} ${catL(e.cat)}`, `<div class="dvinfo">${eventHTML(e)}</div><div class="m2grid2">${canEdit ? `<button type="button" class="btn primary" data-edit="${e.id}" data-mclose>✏️ ${L('Edit', 'Modifier')}</button>` : ''}<button type="button" class="btn" data-dvopen="${e.d}:${e.id}" data-mclose>📅 ${L('Open the day', 'Ouvrir la journée')}</button></div>`);
}
(() => {
  const box = $('#dayView'); if (!box) return;
  box.addEventListener('click', e => {
    const md = e.target.closest('[data-dvmode]'); if (md) { UI.tlMode = md.dataset.dvmode; saveUI(); haptic(5); renderTimeline(); return; }
    const g = e.target.closest('[data-dvgo]'); if (g) return dvGo(+g.dataset.dvgo);
    if (e.target.closest('[data-dvtoday]')) { const d = todayIdx() - dvDay(); if (d > 0) dvGo(d); return; }   // 3.14.0: back to today in one tap
    const d = e.target.closest('[data-dvday]'); if (d) return openDrawer(+d.dataset.dvday);
    const gp = e.target.closest('[data-dvgrp]'); if (gp) { haptic(5); return dvGroup(gp.dataset.dvgrp.split(',')); }
    const b = e.target.closest('[data-dvev]'); if (b) { haptic(5); return dvInfo(b.dataset.dvev); }
  });
  let x0 = null, y0 = 0, dx = 0, on = false;
  box.addEventListener('touchstart', e => { if (!e.target.closest('.dvcard') || e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = false; }, { passive: true });
  box.addEventListener('touchmove', e => { if (x0 == null) return; dx = e.touches[0].clientX - x0; const dy = e.touches[0].clientY - y0;
    if (!on && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) on = true;
    if (on) $$('#dayView .dvag, #dayView .dvchips').forEach(c => { c.style.transition = 'none'; c.style.transform = `translateX(${dx * .5}px)`; }); }, { passive: true });
  box.addEventListener('touchend', () => { if (x0 == null) return; x0 = null;
    if (on && Math.abs(dx) > 70 && dvGo(dx < 0 ? 1 : -1)) return;
    $$('#dayView .dvag, #dayView .dvchips').forEach(c => { c.style.transition = 'transform .25s var(--spring)'; c.style.transform = ''; }); });
  document.addEventListener('click', e => { const o = e.target.closest('[data-dvopen]'); if (o) { const [D, id] = o.dataset.dvopen.split(':'); setTimeout(() => openDrawer(+D, +id), 50); } });
  addEventListener('resize', debounce(() => { if (VIEW === 'timeline') renderDayView(); }, 200));
})();
{ const base = renderTimeline; renderTimeline = function(){ if (dvOn()) { renderDayView(); return; } base(); renderDayView(); }; }

{ const base = setView; setView = function(v, ...a){ if (v === 'timeline' && VIEW !== 'timeline') DV_SCROLLED = false; return base.call(this, v, ...a); }; }
