/* ════════════════════════════════════════════════════════════════════════════
   V15 §11–12 — daycare, preschool and school days (from S.profile.care, set in setup or Settings → Child & features).
   • The day's plan: on a care day the template is the family's Baseline with the hours away replaced by Drop-off ·
     At daycare · Pick-up (built each time, like the home-visit day, so it never goes stale). Naps and meals during those
     hours aren't in the plan, so they aren't scored or reminded: parents don't see them. Visits and appointments win.
   • The daycare block: one “Daycare” entry per day, open from drop-off until pick-up (the usual End logic closes it).
     At drop-off time a heads-up asks “Daycare today?” (✓ Yes · Change time · Not today), or with care.autoLog = 'auto'
     it's logged by itself with Undo. Around pick-up time: ✓ Picked up, or ✓ + how it went (nap, meals, diapers, mood,
     a note from the educators), which writes ordinary rows tagged `daycare` so every analysis counts them.
   • Not today (sick day, holiday): that day goes back to the home day. “It varies” families get the question each morning.
   ════════════════════════════════════════════════════════════════════════════ */
const CARE_KINDS = ['daycare', 'preschool', 'school', 'soon'];
const careDayKey = D => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(isoOf(D) + 'T12:00').getDay()];
const careWord = (k = S.profile?.care?.kind) => k === 'school' ? L('School', 'École') : k === 'preschool' ? L('Preschool', 'Prématernelle') : L('Daycare', 'Garderie');
/** Is D a care day, and which half? { am, pm, from, to } in minutes, or null. */
function careDay(D){
  const C = S.profile?.care; if (!C || !CARE_KINDS.includes(C.kind) || D == null) return null;
  if (C.kind === 'soon' && (!C.from || parseDate(C.from) > D)) return null;
  const iso = isoOf(D), ans = (S.careDays || {})[iso];
  if (ans === 'no') return null;
  let w = C.week?.[careDayKey(D)];
  if (ans === 'yes' && !(w?.am || w?.pm)) w = { am: true, pm: true };
  if (C.varies && ans !== 'yes') return null;
  if (!w?.am && !w?.pm) return null;
  const drop = parseTime(C.dropOff) ?? 480, pick = parseTime(C.pickUp) ?? 990;
  const from = w.am ? drop : Math.max(drop, 780), to = w.pm ? pick : Math.min(pick, 720);
  return to > from ? { am: !!w.am, pm: !!w.pm, from, to } : null;
}
/** The Baseline with the hours away swapped for the care day. */
function careTpl(base, D){
  const cd = careDay(D); if (!base || !cd) return null;
  const C = S.profile.care, word = careWord(), school = C.kind === 'school';
  const inside = i => { const a = parseTime(i.start); if (a == null || i.beforeBed || i.kind === 'bedtime' || i.kind === 'wake') return false; const b = i.end ? parseTime(i.end) : a; return b > cd.from - 10 && a < cd.to + 10; };
  const there = (base.items || []).filter(i => inside(i) && i.kind === 'nap' && !i.optional);
  const napNote = !school && there.length ? L(`Naps there (at home usually ${there.map(n => `${n.start}–${n.end}`).join(', ')})`, `Siestes sur place (à la maison d’habitude ${there.map(n => `${n.start}–${n.end}`).join(', ')})`) : '';
  const half = cd.am && cd.pm ? '' : cd.am ? L(' morning', ' le matin') : L(' afternoon', ' l’après-midi');
  return { ...base, id: 'care-day', virtual: true, care: true, name: L(`${word} day${half ? ' ·' + half : ''}`, `Journée ${word.toLowerCase()}${half ? ' ·' + half : ''}`),
    items: [...(base.items || []).filter(i => !inside(i)),
      { label: L('Drop-off', 'Arrivée'), kind: 'care', care: 'drop', start: fmtTime(cd.from), note: word },
      { label: L(`At ${word.toLowerCase()}`, `À la ${word.toLowerCase()}`), kind: 'care', care: 'block', start: fmtTime(cd.from), end: fmtTime(cd.to), note: napNote },
      { label: L('Pick-up', 'Départ'), kind: 'care', care: 'pick', start: fmtTime(cd.to) }] };
}
{ const base0 = autoTemplate; autoTemplate = function(m){ const t = base0(m), b = tplById('baseline') || S.templates[0]; return t === b ? careTpl(b, m?.D) || t : t; }; }

/* ── the block: drop-off, pick-up, not today ── */
const careEvToday = () => (DATA.events || []).filter(e => e.d === todayIdx() && e.k === 'care').pop() || null;
function careSetDay(iso, v){ S.careDays = Object.fromEntries(Object.entries(S.careDays || {}).filter(([k]) => k >= isoOf(todayIdx() - 14))); S.careDays[iso] = v; saveSettings(); }
function careDrop(atMin){
  const r = blankRow(); r['Category'] = 'Daycare'; r['Start Time'] = fmtTime(atMin ?? nowMin());
  if (S.profile.care?.kind && S.profile.care.kind !== 'daycare' && S.profile.care.kind !== 'soon') r['Tags'] = S.profile.care.kind;
  return quickAppend(r, careWord());
}
function careCallouts(S0){
  const out = [], C = S.profile?.care; if (!C || !CARE_KINDS.includes(C.kind) || viewOnly() || DATA.source === 'demo' || !mod('quicklog')) return out;
  const D = todayIdx(), iso = isoOf(D), now = nowMin(), cd = careDay(D), ev = careEvToday(), ans = (S.careDays || {})[iso], word = careWord();
  if (C.varies && !ans && !ev && now >= 360 && now < 600)
    out.push({ cls: 'info', html: `🏫 <b>${L(`${word} today?`, `${word} aujourd’hui?`)}</b><div class="cg-acts"><button type="button" class="btn sm primary" data-careact="yes">✓ ${L('Yes', 'Oui')}</button><button type="button" class="btn sm" data-careact="no">${L('Not today', 'Pas aujourd’hui')}</button></div>` });
  if (cd && !ev && C.autoLog !== 'off' && now >= cd.from - 30 && now < cd.to)
    out.push({ cls: 'info', html: `🏫 <b>${L(`${word} today?`, `${word} aujourd’hui?`)}</b> ${L('Drop-off', 'Arrivée')} ${fmtTime(cd.from)} · ${L('pick-up', 'départ')} ${fmtTime(cd.to)}<div class="cg-acts"><button type="button" class="btn sm primary" data-careact="drop">✓ ${L('Yes', 'Oui')}${now > cd.from + 15 ? ' · ' + fmtTime(cd.from) : ''}</button><button type="button" class="btn sm" data-careact="dropat">${L('Change time', 'Autre heure')}</button><button type="button" class="btn sm ghost" data-careact="no">${L('Not today', 'Pas aujourd’hui')}</button></div>` });
  if (ev?.ongoing && (!cd || now >= cd.to - 20))
    out.push({ cls: '', html: `🤗 <b>${L('Pick-up', 'Départ')}</b> · ${cd ? L(`usually ${fmtTime(cd.to)}`, `d’habitude ${fmtTime(cd.to)}`) : ''} · ${word} ${L('since', 'depuis')} ${fmtTime(ev.st)}<div class="cg-acts"><button type="button" class="btn sm primary" data-careact="pick">✓ ${L('Picked up', 'Récupéré')}</button><button type="button" class="btn sm" data-careact="picknotes">✓ ${L('+ how it went', '+ comment ça s’est passé')}</button></div>` });
  return out;
}
{ const base0 = todayState; todayState = function(...a){ const S0 = base0.apply(this, a); try { S0.callouts.unshift(...careCallouts(S0)); } catch (e) { console.warn(e); } return S0; }; }
/** care.autoLog = 'auto': the drop-off logs itself once, at its time, with Undo. */
function careAutoTick(){
  const C = S.profile?.care; if (C?.autoLog !== 'auto' || viewOnly() || DATA.source === 'demo' || TOUR) return;
  const D = todayIdx(), iso = isoOf(D), cd = careDay(D), now = nowMin();
  if (!cd || careEvToday() || now < cd.from || now >= cd.to || (S.careAuto || '') === iso) return;
  S.careAuto = iso; saveSettings(); careDrop(cd.from);
}
{ const base0 = renderAll; renderAll = function(...a){ const r = base0.apply(this, a); setTimeout(() => { try { careAutoTick(); } catch {} }, 600); return r; }; }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-careact]'); if (!b || !canLog()) return;
  const a = b.dataset.careact, D = todayIdx(), iso = isoOf(D), cd = careDay(D);
  if (a === 'yes') { careSetDay(iso, 'yes'); renderAll(); return; }
  if (a === 'no') { careSetDay(iso, 'no'); toast(L('Home day today ✓', 'Journée à la maison aujourd’hui ✓')); renderAll(); return; }
  if (a === 'drop') return careDrop(cd ? Math.min(nowMin(), cd.from) : nowMin());   // tapped late: the usual drop-off time
  if (a === 'dropat') return openQuickLogWith({ 'Category': 'Daycare', 'Start Time': fmtTime(cd?.from ?? nowMin()) });
  const ev = careEvToday(); if (!ev) return;
  if (a === 'pick') return quickEnd(ev);
  if (a === 'picknotes') return openPickupNotes(ev);
});

/* ── pick-up notes: what the daycare said, as ordinary rows ── */
let PU = null;
function openPickupNotes(ev){
  PU = { ev, nap: 'yes', napS: '12:30', napE: '14:30', ate: '', diapers: 0, mood: '', note: '' };
  const there = (tplById('baseline')?.items || []).find(i => i.kind === 'nap' && !i.optional && parseTime(i.start) >= (parseTime(S.profile.care?.dropOff) ?? 480));
  if (there) { PU.napS = there.start; PU.napE = there.end || PU.napE; }
  if (S.profile.care?.kind === 'school' || ageDays() >= 1460) PU.nap = 'no';
  let m = $('#mPickup');
  if (!m) { m = document.createElement('div'); m.className = 'modal'; m.id = 'mPickup'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="box narrow"><div class="mhead"><h3>🤗 ${L('How did it go?', 'Comment ça s’est passé?')}</h3><span class="grow"></span><button class="btn icon ghost" data-close aria-label="Close">✕</button></div><div class="mpane" id="puBody"></div>
      <div class="wiz-f"><button class="btn" data-pu="skip">${L('Just the pick-up', 'Seulement le départ')}</button><span class="grow"></span><button class="btn primary" data-pu="save">${L('Save', 'Enregistrer')}</button></div></div>`;
    document.body.appendChild(m); }
  renderPickupNotes(); openModal('mPickup');
}
function renderPickupNotes(){
  const seg = (k, opts) => `<div class="seg wideseg">${opts.map(([v, l]) => `<button type="button" data-puset="${k}:${v}" class="${PU[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $('#puBody').innerHTML = `<p class="hint">${L('Everything is optional. Each answer is saved as a normal entry, tagged “daycare”.', 'Tout est facultatif. Chaque réponse est une entrée normale, marquée « daycare ».')}</p>
    <div class="field">${L('Nap', 'Sieste')}${seg('nap', [['yes', L('Napped', 'A dormi')], ['no', L('No nap', 'Pas de sieste')], ['?', L('Don’t know', 'Je ne sais pas')]])}</div>
    ${PU.nap === 'yes' ? `<div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="field">${L('Fell asleep', 'Endormi')}<input type="time" id="puNapS" value="${PU.napS}"></label><label class="field">${L('Woke up', 'Réveil')}<input type="time" id="puNapE" value="${PU.napE}"></label></div>` : ''}
    ${mod('food') ? `<div class="field">${L('Ate', 'A mangé')}${seg('ate', [['good', L('Well', 'Bien')], ['ok', L('Some', 'Un peu')], ['poor', L('Not much', 'Peu')]])}</div>` : ''}
    ${mod('diapers') || mod('potty') ? `<div class="field">${mod('potty') && !mod('diapers') ? L('Potty / diapers', 'Pot / couches') : L('Diapers changed there', 'Couches changées sur place')}<div class="agestep" style="max-width:220px"><button type="button" class="btn" data-puset="diapers:-1">−</button><output id="puDia">${PU.diapers}</output><button type="button" class="btn" data-puset="diapers:+1">＋</button></div></div>` : ''}
    <div class="field">${L('Mood at pick-up', 'Humeur au départ')}${seg('mood', [['good', '🙂'], ['mixed', '😐'], ['hard', '😣']])}</div>
    <label class="field">${L('From the educators', 'Des éducatrices')}<textarea id="puNote" rows="3" placeholder="${L('What the daycare app or the teacher said', 'Ce que l’app de la garderie ou l’éducatrice a dit')}">${esc(PU.note)}</textarea></label>`;
}
function puCollect(){ if ($('#puNapS')) PU.napS = $('#puNapS').value; if ($('#puNapE')) PU.napE = $('#puNapE').value; if ($('#puNote')) PU.note = $('#puNote').value; }
document.addEventListener('click', async e => {
  if (!PU) return;
  const s = e.target.closest('#mPickup [data-puset]');
  if (s) { puCollect(); const [k, v] = s.dataset.puset.split(':'); if (k === 'diapers') PU.diapers = Math.max(0, Math.min(10, PU.diapers + +v)); else PU[k] = PU[k] === v ? '' : v; renderPickupNotes(); return; }
  const b = e.target.closest('#mPickup [data-pu]'); if (!b) return;
  puCollect(); const ev = PU.ev, now = nowMin(), iso = isoOf(todayIdx()), save = b.dataset.pu === 'save';
  closeModals();
  const end = { 'Category': ev.cat, 'End Time': fmtTime(now), 'Duration (min)': Math.max(1, nowAbs() - ev.s),
    'Notes': save && PU.note.trim() ? PU.note.trim() : '', 'Outcome / Rating': save && PU.mood ? { good: 'Calm', mixed: 'Unsettled', hard: 'Distressed' }[PU.mood] : '' };
  await saveQuickOp('end', end, { batch: true });
  if (save) {
    const rows = [], base = { 'Date': iso, 'Tags': 'daycare' };
    if (PU.nap === 'yes' && parseTime(PU.napS) != null && parseTime(PU.napE) > parseTime(PU.napS)) rows.push({ ...base, 'Category': 'Sleep - Nap', 'Start Time': PU.napS, 'End Time': PU.napE, 'Notes': L('At daycare', 'À la garderie') });
    if (PU.ate) rows.push({ ...base, 'Category': 'Lunch', 'Start Time': '11:30', 'Outcome / Rating': { good: 'Ate Well', ok: 'Partial', poor: 'Refused' }[PU.ate] || '', 'Notes': L('At daycare', 'À la garderie') });
    const from = ev.st, span = Math.max(30, now - from);
    for (let i = 0; i < PU.diapers; i++) rows.push({ ...base, 'Category': mod('diapers') ? 'Diaper - Wet' : 'Potty', 'Start Time': fmtTime(Math.round(from + span * (i + 1) / (PU.diapers + 1))), 'Notes': L('Counted by the daycare', 'Compté par la garderie') });
    for (const r of rows) await saveQuickOp('append', r, { batch: true });
  }
  PU = null; haptic(10); toast(L('Pick-up saved ✓', 'Départ enregistré ✓'));
  if (S.endpoint) syncLive({ quiet: true, skipFlush: true });
});

/** Settings → Child & features: the care week in one line, and the button to change it (the setup question on its own). */
function careSummary(){
  const C = S.profile?.care; if (!C || !CARE_KINDS.includes(C.kind)) return L('None. With daycare, preschool or school days set, each of those days gets its own plan, and a drop-off to pick-up entry.', 'Aucune. Avec des jours de garderie, de prématernelle ou d’école, chacun de ces jours a son propre plan, et une entrée de l’arrivée au départ.');
  const days = WEEKDAYS.filter(d => C.week?.[d]?.am || C.week?.[d]?.pm).map(d => WD_LABEL(d) + (C.week[d].am && C.week[d].pm ? '' : C.week[d].am ? ' ' + L('AM', 'AM') : ' ' + L('PM', 'PM')));
  return `${careWord(C.kind)} · ${C.varies ? L('varies (asked each morning)', 'variable (demandé chaque matin)') : days.join(', ') || '—'} · ${esc(C.dropOff || '')}–${esc(C.pickUp || '')}${C.kind === 'soon' && C.from ? ' · ' + L('from', 'à partir du') + ' ' + esc(C.from) : ''}`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-caresetup]')) { closeModals(); openWizard({ careOnly: true, noWelcome: true }); } });

/* ── the big button and Quick Log: Drop-off on a care morning, Pick-up while there ── */
{ const base0 = qlPresets; qlPresets = function(...a){ const P = base0.apply(this, a);
  try {
    P.forEach(p => { if (p.op === 'end' && p.target?.k === 'care') { p.e = '🤗'; p.label = L('Pick-up', 'Départ'); } });
    if (careDay(todayIdx()) && !careEvToday()) P.unshift({ e: '🏫', label: L('Drop-off', 'Arrivée'), sub: careWord(), cat: 'Daycare', start: true, care: true });
  } catch {} return P; }; }
{ const base0 = primaryActions; primaryActions = function(S0){ const r = base0.apply(this, arguments), P = window.__m2p || [], i = P.findIndex(p => p.care), cd = careDay(todayIdx());
  return i >= 0 && cd && S0.now >= cd.from - 60 && S0.now < cd.to && !r.some(x => x.p?.live) ? [{ p: P[i], i }, ...r].slice(0, 2) : r; }; }
{ const base0 = actLabel; actLabel = function(p){
  if (p?.op === 'end' && p.target?.k === 'care') return { ic: '🤗', t: L('Pick-up', 'Départ'), s: `${careWord()} · ${p.sub || ''}` };
  if (p?.care) return { ic: '🏫', t: L('Drop-off', 'Arrivée'), s: careWord() };
  return base0.apply(this, arguments); }; }
