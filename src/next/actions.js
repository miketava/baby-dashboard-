/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 1 — one-tap logging, Undo / Edit snackbar, haptics, mini sheets.
   Appends (diaper, milk, start a nap…) are saved at once, so they show everywhere straight away; Undo deletes the
   row again. Ending something (Woke up, End outing) waits 5 seconds before it is saved, so Undo costs nothing; it
   is saved at once if the app goes to the background.
   ════════════════════════════════════════════════════════════════════════════ */
const UNDO_MS = 5000;
let SNACK = null;           // { timer, commit?, undo, edit }
let HERO_HOLD = null;       // optimistic hero state while an “end” waits for its undo window

const haptic = ms => { try { if (S.haptics !== false && navigator.vibrate) navigator.vibrate(ms); } catch {} };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const blankRow = () => ({ 'Date': isoOf(todayIdx()), 'Start Time': fmtTime(nowMin()), 'End Time': '', 'Duration (min)': '', 'Category': '', 'Milk (oz)': '', 'Notes': '', 'Water (ml)': '', 'Tags': '', 'Outcome / Rating': '', 'Value': '' });
const canLog = () => { if (viewOnly()) { toast(L('This is a view-only connection — logging is done by the family', 'Accès en lecture seulement — la famille fait les entrées')); return false; } return true; };

/* ── Snackbar ── */
function snack(text, { undo, edit, commit } = {}){
  snackFlush();   // a new action settles the previous one
  const el = $('#snack'); if (!el) return;
  el.innerHTML = `<span class="sn-t">${text}</span>${undo ? `<button type="button" class="sn-b" data-sn="undo">${L('Undo', 'Annuler')}</button>` : ''}${edit ? `<button type="button" class="sn-b" data-sn="edit">${L('Edit', 'Modifier')}</button>` : ''}<i class="sn-bar"></i>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  SNACK = { undo, edit, commit, timer: setTimeout(() => snackFlush(), UNDO_MS) };
}
/** Close the snackbar; a waiting “end” is saved now. */
function snackFlush(){
  const s = SNACK; if (!s) return; SNACK = null; clearTimeout(s.timer);
  $('#snack')?.classList.remove('on');
  if (s.commit) s.commit();
}
function onSnack(e){
  if (!SNACK) return; const b = e.target.closest('[data-sn]');
  if (!b && !SNACK.edit) return;   // tapping the message itself opens Edit when there's something to edit
  const s = SNACK; SNACK = null; clearTimeout(s.timer); $('#snack').classList.remove('on');
  if (b?.dataset.sn === 'undo') { haptic(20); s.undo?.(); } else { haptic(8); s.edit?.(); }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') snackFlush(); });
/* the snackbar sits at the top, clear of the bottom bar, sheets and the family tree panel; flick it up to dismiss */
{ let y0 = null; const el = () => $('#snack');
  addEventListener('pointerdown', e => { if (e.target.closest('#snack') && !e.target.closest('button')) y0 = e.clientY; });
  addEventListener('pointermove', e => { if (y0 == null) return; const d = Math.min(0, e.clientY - y0); el().style.transform = d ? `translateY(${d}px)` : ''; });
  addEventListener('pointerup', e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; el().style.transform = ''; if (d < -24) snackFlush(); }); }
addEventListener('pagehide', snackFlush);

/* ── Saving ── */
const evOfRow = (row, q) => DATA.events.find(e => q && e.local && e.localId === q.id)
  || DATA.events.filter(e => !e.local && e.cat === canonCat(row['Category']) && e.d === parseDate(row['Date']) && (row['Start Time'] ? e.st === parseTime(row['Start Time']) : e.allDay)).sort((a, b) => (b.sheetRow ?? 0) - (a.sheetRow ?? 0))[0];
/** Save a new row now; the snackbar offers Undo (deletes it) and Edit (opens it in Quick Log). */
async function quickAppend(row, what, { tile } = {}){
  if (!canLog()) return;
  const before = new Set(QUEUE.map(q => q.id)), pr = saveQuickOp('append', row, { batch: true }), q = QUEUE.find(x => !before.has(x.id));
  haptic(10); if (tile) tileDone(tile);
  snack(`✓ ${what}${row['Start Time'] ? ` · ${row['Start Time']}` : ''}`, {
    undo: async () => { await pr; const still = q && QUEUE.find(x => x.id === q.id && x.op === 'append');
      if (still) return saveQuickOp('delete', {}, { localId: q.id });
      const ev = evOfRow(row, null); if (ev?.sheetRow != null) saveQuickOp('delete', {}, { rowNum: ev.sheetRow, match: ev.match }); else toast(L('Couldn’t find it to undo: fix it from Today’s entries', 'Introuvable pour annuler : corrigez-la dans les entrées du jour'), true); },
    edit: async () => { await pr; const find = () => evOfRow(row, q && QUEUE.some(x => x.id === q.id) ? q : null);
      let ev = find();
      if (!ev && S.endpoint) {   // sent, but not reloaded from the Sheet yet: wait for the reload that's running, or start one
        toast(L('Opening…', 'Ouverture…'));
        for (let i = 0; i < 80 && syncing; i++) await new Promise(r => setTimeout(r, 120));
        ev = find(); if (!ev) { await syncLive({ quiet: true, skipFlush: true }); ev = find(); } }
      if (ev) openEdit(ev); else toast(L('Couldn’t open it yet: edit it from Today’s entries', 'Impossible de l’ouvrir pour l’instant : modifiez-la dans les entrées du jour'), true); },
  });
  await pr;
  if (S.endpoint && q && !QUEUE.some(x => x.id === q.id)) await syncLive({ quiet: true, skipFlush: true });
}
/** End something in progress now, after the undo window. */
function quickEnd(tgt){
  if (!canLog()) return;
  const endAbs = nowAbs(), row = { 'Category': tgt.cat, 'End Time': fmtTime(endAbs % DAY), 'Duration (min)': Math.max(1, endAbs - tgt.s), 'Notes': '', 'Outcome / Rating': '' };
  const sleep = isSleep(tgt);
  const waking = isAwake(tgt);
  HERO_HOLD = waking ? null : { kind: 'awake', since: endAbs, label: sleep ? L('Awake', 'Éveillé') : L('Back home', 'De retour'), icon: '☀️' };
  haptic(10); renderToday();
  const what = waking ? L(`Back asleep · awake ${fmtDur(endAbs - tgt.s)}`, `Rendormi · éveillé ${fmtDur(endAbs - tgt.s)}`) : sleep ? L(`Woke up · ${isNight(tgt) ? 'night' : 'nap'} ${fmtDur(endAbs - tgt.s)}`, `Réveil · ${isNight(tgt) ? 'nuit' : 'sieste'} ${fmtDur(endAbs - tgt.s)}`) : L(`${catL(tgt.cat)} ended · ${fmtDur(endAbs - tgt.s)}`, `${catL(tgt.cat)} terminé · ${fmtDur(endAbs - tgt.s)}`);
  snack(`✓ ${esc(what)}`, {
    commit: () => { HERO_HOLD = null; saveQuickOp('end', row, { batch: true }).then(() => S.endpoint && syncLive({ quiet: true, skipFlush: true })); },
    undo: () => { HERO_HOLD = null; renderToday(); },
    edit: () => { HERO_HOLD = null; QL = { op: 'end', row: { ...row, 'Duration (min)': undefined }, target: tgt }; renderQuickLog(); $('#qlog').classList.add('on'); $('#scrim').classList.add('on'); renderToday(); },
  });
}
/** A tile shows a ✓ for a moment. */
function tileDone(el){ if (!el || reduceMotion()) return; el.classList.remove('done'); void el.offsetWidth; el.classList.add('done'); setTimeout(() => el.classList.remove('done'), 900); }

/* ── Mini sheets (diaper, milk, meal, water, meds, feed, measurements) ── */
const MEAS = [{ cat: 'Weight', mk: 'weight', e: '⚖️', n: () => L('Weight', 'Poids'), ph: ['9.7 kg', '21 lb 6 oz'] },
  { cat: 'Height', mk: 'length', e: '📏', n: () => L('Length', 'Taille'), ph: ['76 cm', '30 in'] },
  { cat: 'Head Circumference', mk: 'head', e: '📐', n: () => L('Head', 'Tête'), ph: ['45.5 cm', '17.9 in'] }];
/** 2.10.1: a unit picked per measure (kg / lb, cm / in), remembered; a number typed alone gets that unit. */
const MEAS_UNITS = { weight: ['kg', 'lb'], length: ['cm', 'in'], head: ['cm', 'in'] };
const MEAS_EX = { kg: '9.7', lb: '21.4', cm: '76', in: '30' };
const MEAS_UL = u => u === 'in' ? L('in', 'po') : u;
const measUnit = m => M2S?.sel?.u?.[m.cat] || S.measUnits?.[m.mk] || (m.mk === 'weight' ? (metric() ? 'kg' : 'lb') : (metric() ? 'cm' : 'in'));
/** The value as saved: the number with the picked unit, unless a unit was typed. */
const measWithUnit = (raw, m) => /^\d+(?:[.,]\d+)?$/.test(raw) ? `${raw.replace(',', '.')} ${measUnit(m)}` : raw;
/** Measurements sheet: what's ticked (remembered), a date (a past checkup from the booklet), notes. */
function openMeasure(cats, date){
  if (!canLog()) return;
  M2S = { kind: 'measure', sel: { ms: cats || (Array.isArray(S.lastMeasures) && S.lastMeasures.length ? [...S.lastMeasures] : ['Weight']), v: {}, date: date || '' } };
  renderMini(); $('#m2sheet').classList.add('on'); haptic(5);
  setTimeout(() => $('#m2sheetBody [data-mval]')?.focus(), 250);
}
async function saveMeasures(){
  const s = M2S.sel, on = MEAS.filter(m => s.ms?.includes(m.cat)), D = s.date || isoOf(todayIdx()), rows = [];
  for (const m of on) { const raw = String(s.v?.[m.cat] || '').trim();
    if (!raw) return toast(L(`Enter the ${m.n().toLowerCase()}, or tap it again to leave it out`, `Indiquez ${m.cat === 'Weight' ? 'le poids' : m.cat === 'Height' ? 'la taille' : 'la tête'}, ou touchez-la de nouveau pour l’enlever`), true);
    const val = measWithUnit(raw, m);
    if (parseMeasure(val, m.mk) == null) return toast(L(`Couldn’t read “${raw}”: try e.g. ${m.ph.join(' or ')}`, `Lecture impossible de « ${raw} » : essayez p. ex. ${m.ph.join(' ou ')}`), true);
    rows.push({ ...blankRow(), 'Date': D, 'Start Time': '', 'Category': m.cat, 'Value': val, 'Notes': s.note || '', ...(s.priv ? { 'Private Notes': s.priv } : {}) }); }
  if (!rows.length) return;
  if (!s.wok) {   // 3.3.0: impossible or out-of-line values: fix, change, or confirm before saving
    const warn = on.map((m, i) => { const w = measSanity(m.mk, parseMeasure(rows[i]['Value'], m.mk), parseDate(D), rows[i]['Value']); return w && { ...w, cat: m.cat, n: m.n() }; }).filter(Boolean);
    if (warn.length) { s.warn = warn; haptic(20); renderMini(); $('#m2sheetBody .mwarn')?.scrollIntoView({ block: 'nearest' }); return; }
  }
  s.wok = false; s.warn = null;
  S.lastMeasures = on.map(m => m.cat); saveSettings(); closeMini(); haptic(10);
  const before = new Set(QUEUE.map(q => q.id)), prs = rows.map(r => saveQuickOp('append', r, { batch: true })), qs = QUEUE.filter(x => !before.has(x.id));
  snack(`✓ ${on.map((m, i) => `${m.n()} ${rows[i]['Value']}`).join(' · ')}`, {
    undo: async () => { await Promise.all(prs); for (const [i, r] of rows.entries()) { const q = qs[i];
      if (q && QUEUE.find(x => x.id === q.id && x.op === 'append')) { await saveQuickOp('delete', {}, { localId: q.id }); continue; }
      const ev = evOfRow(r, null); if (ev?.sheetRow != null) await saveQuickOp('delete', {}, { rowNum: ev.sheetRow, match: ev.match }); } } });
  await Promise.all(prs);
  if (S.endpoint && !QUEUE.some(x => qs.some(q => q.id === x.id))) await syncLive({ quiet: true, skipFlush: true });
}
let M2S = null;   // { kind, sel:{} }
function openMini(kind){
  if (!canLog()) return;
  M2S = { kind, sel: { meal: mealByTime(nowMin()) } }; renderMini();
  $('#m2sheet').classList.add('on'); haptic(5);
}
/** Any content in the bottom sheet (entry details from the day view…). */
function openSheet(title, html){ M2S = { kind: 'html', title, html, sel: {} }; renderMini(); $('#m2sheet').classList.add('on'); }
function closeMini(){ $('#m2sheet')?.classList.remove('on'); M2S = null; }
/** “When”: now, a few minutes ago, or a picked time (catching up on several logs at once). Past only: a picked time later than now is yesterday. */
const M2_AGO = [[0, () => L('Now', 'Maint.')], [5, () => '−5m'], [15, () => '−15m'], [30, () => '−30m'], [60, () => '−1h']];
function m2When(s = M2S?.sel){
  const w = s?.when, now = nowMin(); let d = todayIdx(), t = now;
  if (typeof w === 'number') t = now - w; else if (typeof w === 'string' && parseTime(w) != null) { t = parseTime(w); if (t > now + 1) t -= 1440; }
  if (t < 0) { t += 1440; d -= 1; }
  return { d, t, now: w == null || w === 0 };
}
const whenRow = s => `<div class="m2lbl">${L('When', 'Quand')}</div><div class="m2pills m2when">${M2_AGO.map(([m, l]) => `<button type="button" class="m2pill${(s.when ?? 0) === m ? ' on' : ''}" data-mwhen="${m}">${l()}</button>`).join('')}<label class="m2pill m2at${typeof s.when === 'string' ? ' on' : ''}">⏱ <input type="time" data-mat value="${typeof s.when === 'string' ? esc(s.when) : ''}" aria-label="${esc(L('Pick a time', 'Choisir une heure'))}"></label></div>`;
const bigBtn = (act, icon, label, sub = '') => `<button type="button" class="m2big" data-mact="${act}"><span class="e">${icon}</span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
const pillRow = (key, opts, sel) => `<div class="m2pills">${opts.map(([v, l, ic = '']) => `<button type="button" class="m2pill${sel === v ? ' on' : ''}" data-mpick="${key}" data-v="${esc(v)}">${ic}${esc(l)}</button>`).join('')}</div>`;
function renderMini(){
  const box = $('#m2sheetBody'); if (!box || !M2S) return;
  const k = M2S.kind, s = M2S.sel, unit = metric() ? 'ml' : 'oz';
  let title = '', body = '';
  if (k === 'html') { title = M2S.title; body = M2S.html; }
  else if (k === 'diaper') {
    title = L('Diaper', 'Couche');
    body = `<div class="m2lbl">${L('How wet (optional)', 'Quantité de pipi (facultatif)')}</div>${pillRow('pee', PEE().map(([v, n], i) => [v, n, '💧'.repeat(i + 1) + ' ']), s.pee)}
      <div class="m2lbl">${L('Poop (optional)', 'Caca (facultatif)')}</div>${pillRow('stool', STOOL().map(([v, n]) => [v, n]), s.stool)}
      <div class="m2grid3">${bigBtn('wet', '💧', L('Wet', 'Pipi'))}${bigBtn('poop', '💩', L('Poop', 'Caca'))}${bigBtn('both', '💧💩', L('Both', 'Les deux'))}</div>`;
  } else if (k === 'measure') {   // 2.9.8: weight, length and head in one go
    title = L('Measurements', 'Mesures');
    const on = MEAS.filter(m => s.ms?.includes(m.cat)), ph = m => metric() ? m.ph[0] : m.ph[1];
    body = `<div class="m2lbl">${L('What did you measure? Tap one or more', 'Qu’avez-vous mesuré? Touchez-en un ou plusieurs')}</div>
      <div class="m2grid3 m2meas">${MEAS.map(m => `<button type="button" class="m2big m2tog${s.ms?.includes(m.cat) ? ' on' : ''}" data-mtog="${m.cat}" aria-pressed="${!!s.ms?.includes(m.cat)}"><span class="e">${m.e}</span><b>${m.n()}</b>${s.ms?.includes(m.cat) ? '<small>✓</small>' : ''}</button>`).join('')}</div>
      ${on.map(m => { const u = measUnit(m); return `<div class="m2field"><span>${m.e} ${m.n()}</span><div class="m2mrow"><input type="text" inputmode="text" data-mval="${m.cat}" value="${esc(s.v?.[m.cat] || '')}" placeholder="${esc(L('e.g. ', 'p. ex. ') + MEAS_EX[u])}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${esc(m.n())}">
        <div class="m2units" role="group" aria-label="${esc(L('Unit', 'Unité'))}">${MEAS_UNITS[m.mk].map(x => `<button type="button" class="m2unit${x === u ? ' on' : ''}" data-munit="${m.cat}" data-u="${x}" aria-pressed="${x === u}">${MEAS_UL(x)}</button>`).join('')}</div></div></div>`; }).join('')}
      ${on.length ? `<p class="m2hint faint">${L('Pick the unit, or type it with the number (4200 g, 21 lb 6 oz, 760 mm…).', 'Choisissez l’unité, ou écrivez-la avec le nombre (4200 g, 21 lb 6 oz, 760 mm…).')}</p>` : ''}
      <label class="m2field">${L('Date', 'Date')}<input type="date" data-mdate value="${esc(s.date || isoOf(todayIdx()))}" max="${isoOf(todayIdx())}" data-cx="1"></label>
      <label class="m2field">${L('Notes (optional)', 'Notes (facultatif)')}<input type="text" data-mnote value="${esc(s.note || '')}" placeholder="${esc(L('e.g. 12-month checkup', 'p. ex. visite des 12 mois'))}"></label>${privOn() ? `<label class="m2field">🔒 ${L('Private notes (optional)', 'Notes privées (facultatif)')}<input type="text" data-mpriv value="${esc(s.priv || '')}"></label>` : ''}
      ${(s.warn || []).map(w => measWarnHTML(w, 'data-mw', w.n).replace(/data-mw="(\w+)"/g, `data-mact="w$1:${w.cat}"`)).join('')}
      <button type="button" class="m2big m2save" data-mact="measure"${on.length ? '' : ' disabled'}><b>✓ ${on.length > 1 ? L(`Save ${on.length} measurements`, `Enregistrer ${on.length} mesures`) : L('Save', 'Enregistrer')}</b></button>`;
  } else if (k === 'milk' || k === 'water') {
    const water = k === 'water', chips = water ? waterChips() : milkChips();
    title = water ? L('Water', 'Eau') : L('Milk', 'Lait');
    // 3.15.0: still breastfeeding after the newborn weeks: the left / right buttons (with which side is next) come along
    const nursing = !water && breastOn() && !mod('newborn'), last = nursing ? FEEDS.filter(f => f.s <= nowAbs() && f.breastMin).pop() : null;
    const hint = sd => last ? (last.lastSide === sd ? L('ended last feed', 'a fini le dernier') : last.firstSide === sd ? L('started last feed', 'a commencé le dernier') : '') : '';
    body = `${nursing ? `<div class="m2grid2">${bigBtn('feed:left', '<span class="m2flip">🤱</span>', L('Breast, left', 'Sein gauche'), hint('left'))}${bigBtn('feed:right', '🤱', L('Breast, right', 'Sein droit'), hint('right'))}</div><div class="m2lbl">${L('Bottle', 'Biberon')}</div>` : ''}<div class="m2grid${chips.length > 4 ? '3' : '2'}">${chips.map(v => bigBtn(`${k}:${v}`, water ? '🚰' : '🍼', `${v} ${water ? 'ml' : unit}`)).join('')}</div>
`;
  } else if (k === 'meal') {
    title = L('Food', 'Nourriture');   // 3.5.2: covers snacks too
    body = `${pillRow('meal', ['Breakfast', 'Lunch', 'Snack', 'Dinner'].map(c => [c, catL(c)]), s.meal)}
      <div class="m2grid3">${bigBtn('meal:Ate Well', '😋', L('Ate well', 'Bien mangé'))}${bigBtn('meal:Partial', '😐', L('Partly', 'En partie'))}${bigBtn('meal:Refused', '🙅', L('Refused', 'Refusé'))}</div>
`;
  } else if (k === 'meds') {
    title = L('Medication', 'Médicament');
    const ds = medDoses(todayIdx());
    body = `${ds.length ? `<div class="m2list">${ds.map(d => `<div class="m2row"><div><b>${esc(d.md.name)}</b>${d.md.dose ? ' ' + esc(d.md.dose) : ''}<small>${d.t != null ? fmtTime(d.t) : L('today', 'aujourd’hui')}</small></div>${d.given ? `<span class="pl-did">✓ ${fmtTime(d.given.st ?? 0)}</span>` : `<button type="button" class="btn primary" data-medgive="${d.i}" data-mclose>✓ ${L('Given', 'Donné')}</button>`}</div>`).join('')}</div>` : `<p class="muted">${L('No medication scheduled today (Settings → Reminders → Medications).', 'Aucun médicament prévu aujourd’hui (Réglages → Rappels → Médicaments).')}</p>`}
`;
  } else if (k === 'feed') {
    title = L('Feed', 'Boire');
    const last = FEEDS.filter(f => f.s <= nowAbs() && f.breastMin).pop();
    const hint = sd => last ? (last.lastSide === sd ? L('ended last feed', 'a fini le dernier') : last.firstSide === sd ? L('started last feed', 'a commencé le dernier') : '') : '';
    body = `<div class="m2grid2">${bigBtn('feed:left', '<span class="m2flip">🤱</span>', L('Start left', 'Commencer à gauche'), hint('left'))}${bigBtn('feed:right', '🤱', L('Start right', 'Commencer à droite'), hint('right'))}</div>
      <div class="m2lbl">${L('Bottle', 'Biberon')}</div><div class="m2grid${milkChips().length > 4 ? '3' : '2'}">${milkChips().map(v => bigBtn(`bottle:${v}`, '🍼', `${v} ${unit}`)).join('')}</div>`;
  }
  if (k !== 'html' && k !== 'measure') body = whenRow(s) + body;
  if (k !== 'html' && k !== 'measure') body += `<button type="button" class="m2link m2more" data-mact="detail">⌃ ${L('Time, notes & more', 'Heure, notes et plus')}</button>`;
  $('#m2pullhint').textContent = k === 'html' || k === 'measure' ? '' : L('Swipe up for time and notes', 'Glissez vers le haut pour l’heure et les notes');
  $('#m2sheetTitle').textContent = title; box.innerHTML = body;
}
document.addEventListener('input', e => { if (M2S?.kind !== 'measure') return; const t = e.target;   // keep what's typed across re-draws
  if (t.dataset?.mval) { (M2S.sel.v ||= {})[t.dataset.mval] = t.value; M2S.sel.wok = false; } else if (t.dataset && 'mdate' in t.dataset) M2S.sel.date = t.value; else if (t.dataset && 'mnote' in t.dataset) M2S.sel.note = t.value; else if (t.dataset && 'mpriv' in t.dataset) M2S.sel.priv = t.value; });
document.addEventListener('change', e => { const i = e.target.closest?.('[data-mat]'); if (!i || !M2S) return; M2S.sel.when = i.value || null; haptic(5); renderMini(); });
/** The full Quick Log form for what the mini sheet was about, with what's picked so far (start time now, end time, notes…). */
/* 3.2.3: only these sheets have a full form to swipe up to. Others (Measurements, money…) used to fall back to Milk and lose what was typed. */
const M2_FULL = { milk: 'Milk', water: 'Water', meds: 'Meds', feed: 'Breastfeed', diaper: 1, meal: 1 };
const miniHasFull = () => !!M2S && !!M2_FULL[M2S.kind];
function miniDetail(){
  if (!miniHasFull()) return;
  const k = M2S.kind, s = M2S.sel, w = m2When(s), row = { 'Date': isoOf(w.d), 'Start Time': fmtTime(w.t) };
  if (k === 'diaper') { row['Category'] = s.pee && s.stool ? 'Diaper - Wet + Poop' : s.stool ? 'Diaper - Poop' : 'Diaper - Wet'; row['Tags'] = [s.pee, s.stool].filter(Boolean).join(', '); }
  else row['Category'] = k === 'meal' ? s.meal : M2_FULL[k];
  if (k === 'milk') milkExtras(row, s);
  haptic(10); closeMini(); openQuickLogWith(row);
}
function onMini(e){
  if (e.target.closest('[data-mclose]')) { setTimeout(closeMini, 0); return; }
  const p = e.target.closest('[data-mpick]');
  const wh = e.target.closest('[data-mwhen]'); if (wh) { M2S.sel.when = +wh.dataset.mwhen || null; haptic(5); renderMini(); return; }
  if (e.target.closest('.m2at')) return;   // the time picker
  const mu = e.target.closest('[data-munit]'); if (mu && M2S?.kind === 'measure') { const m = MEAS.find(x => x.cat === mu.dataset.munit);
    (M2S.sel.u ||= {})[m.cat] = mu.dataset.u; S.measUnits = { ...(S.measUnits || {}), [m.mk]: mu.dataset.u }; saveSettings(); haptic(5); renderMini(); setTimeout(() => $(`#m2sheetBody [data-mval="${m.cat}"]`)?.focus(), 30); return; }
  const mt = e.target.closest('[data-mtog]'); if (mt && M2S?.kind === 'measure') { const c = mt.dataset.mtog, ms = M2S.sel.ms || (M2S.sel.ms = []);
    const i = ms.indexOf(c); if (i < 0) ms.push(c); else ms.splice(i, 1); ms.sort((a, b) => MEAS.findIndex(m => m.cat === a) - MEAS.findIndex(m => m.cat === b));
    haptic(5); renderMini(); if (i < 0) setTimeout(() => $(`#m2sheetBody [data-mval="${c}"]`)?.focus(), 30); return; }
  if (p) { const k = p.dataset.mpick; M2S.sel[k] = M2S.sel[k] === p.dataset.v && k !== 'meal' ? null : p.dataset.v; haptic(5); renderMini(); return; }
  const b = e.target.closest('[data-mact]'); if (!b || !M2S) return;
  const [act, arg] = b.dataset.mact.split(':'), s = M2S.sel, r = blankRow(), w = m2When(s), tile = $(`.m2tile[data-tile="${M2S.kind === 'feed' ? 'feed' : M2S.kind}"]`);
  if (act === 'detail') return miniDetail();
  if (act === 'measure') return saveMeasures();
  if (act === 'wok') { s.wok = true; return saveMeasures(); }
  if (act === 'wfix') { const w = s.warn?.find(x => x.cat === arg); if (w?.sug) { (s.v ||= {})[arg] = w.sug.raw; s.warn = s.warn.filter(x => x !== w); if (!s.warn.length) return saveMeasures(); renderMini(); } return; }
  if (act === 'wchange') { s.warn = (s.warn || []).filter(x => x.cat !== arg); renderMini(); setTimeout(() => { const i = $(`#m2sheetBody [data-mval="${arg}"]`); i?.focus(); i?.select?.(); }, 40); return; }
  r['Date'] = isoOf(w.d); r['Start Time'] = fmtTime(w.t);
  closeMini();
  if (act === 'wet' || act === 'poop' || act === 'both') {
    r['Category'] = act === 'wet' ? 'Diaper - Wet' : act === 'poop' ? 'Diaper - Poop' : 'Diaper - Wet + Poop';
    r['Tags'] = [act !== 'poop' && s.pee, act !== 'wet' && s.stool].filter(Boolean).join(', ');
    return quickAppend(r, { wet: L('Wet diaper', 'Couche pipi'), poop: L('Poop diaper', 'Couche caca'), both: L('Wet + poop', 'Pipi + caca') }[act], { tile });
  }
  if (act === 'milk' || act === 'bottle') { r['Category'] = act === 'bottle' ? 'Bottle' : 'Milk'; r['Milk (oz)'] = +fromDisp(+arg).toFixed(2); milkExtras(r, s); return quickAppend(r, `${act === 'bottle' ? L('Bottle', 'Biberon') : L('Milk', 'Lait')} ${arg} ${metric() ? 'ml' : 'oz'}`, { tile }); }
  if (act === 'water') { r['Category'] = 'Water'; r['Water (ml)'] = +arg; return quickAppend(r, `${L('Water', 'Eau')} ${arg} ml`, { tile }); }
  if (act === 'meal') { r['Category'] = s.meal; r['Outcome / Rating'] = arg; return quickAppend(r, `${catL(s.meal)} · ${ocL(arg)}`, { tile }); }
  if (act === 'feed') { r['Category'] = 'Breastfeed'; r['Tags'] = arg; return quickAppend(r, arg === 'left' ? L('Feeding, left side', 'Boire, côté gauche') : L('Feeding, right side', 'Boire, côté droit'), { tile }); }
}
