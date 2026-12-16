/* ════════════════════════════════════════════════════════════════════════════
   V15 §8 — start simple: the first Home of a NEW household (never an existing one, V15 §3).
   Day 0 shows the hero, the main button, three quick tiles (+ More…) and a Getting started card. The rest of Home and
   Insights appears as the log fills up, whatever features were switched on at setup:
     • Today's entries: once something is logged today · Today's plan: from then on, or after a first day logged
     • Today chips: after the first full day logged · the routine score chip: after 3 days
     • Coming up, Tomorrow and the 24-hour grid: after 3 days · heads-up cards: one at a time until then
     • Insights: the cards after 3 days of logging; until then three “ready after…” placeholders
   Settings → General → Show everything now (S.v15.showAll) turns it off for the household.
   Also here: the 1-minute look (five stops on the family's own Home, no example data), which replaces the full tour
   at the end of setup. The full tour stays in More → Guided tour.
   ════════════════════════════════════════════════════════════════════════════ */
const simpleOn = () => !!S.profile?.onboarded && !S.profile.trial && !S.v15?.existing && !S.v15?.showAll && !viewOnly() && DATA.source !== 'demo';
/** How much has been logged: days with entries (check-ins aside), past days among them, and whether today has any. */
function simpleStage(){
  const days = new Set(), T = todayIdx();
  for (const e of DATA.events || []) if (e.d != null && e.d <= T && !/^Check-in/.test(e.cat || '')) days.add(e.d);
  return { n: days.size, past: [...days].filter(d => d < T).length, today: days.has(T) };
}
{ const base = homeTiles; homeTiles = function(...a){ const t = base.apply(this, a); if (!simpleOn()) return t; const more = t.find(x => x.id === 'more'); return t.filter(x => x.id !== 'more').slice(0, 3).concat(more ? [more] : []); }; }
{ const base = glanceChips; glanceChips = function(...a){ const c = base.apply(this, a); if (!simpleOn()) return c; const st = simpleStage(); return st.past < 1 ? [] : st.past < 3 ? c.filter(x => x.k !== 'score') : c; }; }

/* ── Getting started ── */
function gsItems(){
  const st = simpleStage(), V = S.v15 || {};
  const others = new Set((DATA.base?.records || []).map(r => String(r['Logged By'] || '').trim()).filter(Boolean));   // two names signing entries: the other phone is in
  const items = [
    { k: 'log', done: st.n > 0, t: L('Log your first nap or feed', 'Notez votre première sieste ou boire'), sub: L('Tap a tile, or ＋ at the bottom', 'Touchez une tuile, ou ＋ en bas') },
  ];
  if (mod('schedule')) items.push({ k: 'bed', done: !!V.bedSet, t: L('Pick a bedtime', 'Choisir l’heure du coucher'), sub: L('The day’s plan and reminders count back from it', 'Le plan et les rappels se calculent à partir de là') });
  if (!S.profile.expecting && !V.soloOk) items.push({ k: 'invite', done: !!V.invited || others.size > 1, skip: true, t: L('Add another caregiver', 'Ajouter un autre parent ou proche'), sub: L('Optional: a partner, grandparent or nanny on their phone', 'Facultatif : un partenaire, grand-parent ou gardienne sur son téléphone') });
  items.push({ k: 'look', done: !!V.lookDone, t: L('Take the 1-minute look', 'Faire le tour en 1 minute'), sub: L('Five stops on your own Home', 'Cinq arrêts sur votre propre accueil') });
  return items;
}
function gsCardHTML(){
  const V = S.v15 || {}; if (V.gsHidden) return '';
  const since = V.setupAt ? todayIdx() - parseDate(V.setupAt) : 0, items = gsItems(), left = items.filter(i => !i.done).length;
  if (!left || since > 7) return '';
  const bedTime = (S.templates.find(t => t.id === 'baseline')?.items || []).find(i => i.kind === 'bedtime')?.start || '19:30';
  return `<div class="m2card gscard" data-noswipe><div class="gs-h"><b>👋 ${L('Getting started', 'Pour commencer')}</b><span class="faint">${items.length - left} / ${items.length}</span><span class="grow"></span><button type="button" class="m2x" data-gs="hide" aria-label="${L('Hide', 'Masquer')}">✕</button></div>
    <ul class="gs-list">${items.map(i => `<li class="${i.done ? 'done' : ''}"><button type="button" data-gs="${i.k}" ${i.done ? 'disabled' : ''}><span class="gs-c" aria-hidden="true">${i.done ? '✓' : ''}</span><span><b>${esc(i.t)}</b><small>${esc(i.sub)}</small></span></button>${i.skip && !i.done ? `<button type="button" class="gs-skip" data-gs="solo">${L('Just me', 'Juste moi')}</button>` : ''}
      ${i.k === 'bed' && UI.gsBed && !i.done ? `<div class="gs-bed"><input type="time" id="gsBedT" value="${esc(bedTime)}"><button type="button" class="btn primary" data-gs="bedsave">${L('Save', 'Enregistrer')}</button></div>` : ''}</li>`).join('')}</ul>
    <button type="button" class="linkbtn gs-all" data-gs="all">${L('Show everything now', 'Tout afficher maintenant')}</button></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.gscard [data-gs]'); if (!b) return;
  const a = b.dataset.gs; S.v15 ||= {};
  if (a === 'hide') { S.v15.gsHidden = true; saveSettings(); renderHome(); return; }
  if (a === 'all') { S.v15.showAll = true; saveSettings(); renderAll(); toast(L('Everything is on Home now. Settings → This phone brings back the simple start.', 'Tout est maintenant sur l’accueil. Paramètres → Ce téléphone ramène le début simple.')); return; }
  if (a === 'log') return openQuickLog();
  if (a === 'bed') { UI.gsBed = !UI.gsBed; renderHome(); setTimeout(() => $('#gsBedT')?.focus(), 50); return; }
  if (a === 'bedsave') { const v = $('#gsBedT')?.value; const tp = S.templates.find(t => t.id === 'baseline'), it = tp?.items.find(i => i.kind === 'bedtime');
    if (v && it) { it.start = v; it.note = L(`Down by ${v}`, `Couché à ${v}`); }
    S.v15.bedSet = true; UI.gsBed = false; settingsChanged(true); toast(L(`Bedtime ${v} ✓`, `Coucher ${v} ✓`)); return; }
  if (a === 'solo') { S.v15.soloOk = true; saveSettings(); renderHome(); return; }   // no one else to invite: the item goes, the rest stays
  if (a === 'invite') { S.v15.invited = true; saveSettings(); openSettings('source'); return; }
  if (a === 'look') return startQuickLook();
});

/* ── Home and Insights follow the log ── */
function applySimpleHome(){
  const on = simpleOn(), st = on ? simpleStage() : null, show = (el, v) => { if (el) el.classList.toggle('simplehide', on && !v); };
  document.body.classList.toggle('startsimple', on);
  show($('#upBox'), st?.n >= 3); show($('#tomorrowCard'), st?.n >= 3);
  show($('#planCard'), (st?.today || st?.past >= 1) && mod('schedule'));   // the plan once there's something to compare it with
  show($('#todayEv')?.closest('.card'), st?.today);
  show($('#todayTl')?.closest('.card'), st?.past >= 3);
  show($('#scorePill'), st?.past >= 3);   // the routine score needs a few days to mean anything
  const box = $('#m2home'); if (!box) return;
  if (on && st.n < 3) $$('#m2home .m2card:not(.gscard)').forEach((c, i) => { if (i > 0) c.remove(); });   // heads-up: one at a time at first
  box.querySelector('.gscard')?.remove();
  const gs = on ? gsCardHTML() : ''; if (!gs) return;
  const after = box.querySelector('.m2tiles') || box.querySelector('.m2acts') || box.querySelector('.m2hero');
  after ? after.insertAdjacentHTML('afterend', gs) : box.insertAdjacentHTML('beforeend', gs);
}
{ const base = renderHome; renderHome = function(...a){ const r = base.apply(this, a); try { applySimpleHome(); } catch (err) { console.warn(err); } return r; }; }
{ const base = renderInsights; renderInsights = function(...a){
  if (!simpleOn() || simpleStage().n >= 3) return base.apply(this, a);
  const box = $('#insightsBody'); if (!box) return;
  const n = simpleStage().n, left = 3 - n;
  const ghost = (ic, en, fr) => `<div class="m2ins ghostins"><span class="e">${ic}</span><span><b>${L(en, fr)}</b><small>${L(`Ready after ${left} more day${left === 1 ? '' : 's'} of logging`, `Prêt après encore ${left} jour${left === 1 ? '' : 's'} de notes`)}</small></span></div>`;
  box.innerHTML = `<p class="muted">${L('Insights look for patterns, so they need a few days of logging first. Keep going: the first ones appear after 3 days.', 'Les tendances ont besoin de quelques jours de notes. Continuez : les premières apparaissent après 3 jours.')}</p>
    <div class="m2inslist">${mod('newborn') && !mod('schedule') ? ghost('🍼', 'Feeding', 'Alimentation') : ghost('😴', 'Sleep', 'Sommeil')}${mod('diapers') ? ghost('🧷', 'Diapers', 'Couches') : ghost('🍽️', 'Food', 'Alimentation')}${ghost('📊', 'Your routine', 'Votre routine')}</div>`;
}; }

/* ── the 1-minute look: five stops on the family's own Home, no example data ── */
function quickSteps(){
  const phone = innerWidth <= 720;
  return [
    { tab: 'today', el: () => $('#m2home .m2hero') || $('#today'), title: L('Right now', 'En ce moment'),
      body: L('Awake or asleep, for how long, and what’s next.', 'Éveillé ou endormi, depuis quand, et la suite.') },
    { tab: 'today', el: () => $('#m2home .m2acts') || $('#m2home .m2tiles'), title: L('One tap to log', 'Un toucher pour noter'),
      body: L('Tap to log. Hold to log right now. Everything has Undo.', 'Touchez pour noter. Maintenez pour noter tout de suite. Tout s’annule.') },
    { tab: 'today', el: () => phone ? $('#bbar .bplus') : $('#fab'), title: L('Everything else', 'Tout le reste'),
      body: L('Every other kind of entry is under ＋.', 'Tous les autres types d’entrées sont sous ＋.') },
    { tab: 'today', el: () => phone ? bbarBtn('insights') : $('#tabs [data-v=insights]'), title: L('Insights', 'Tendances'),
      body: L('Patterns show up here after a few days.', 'Les tendances apparaissent ici après quelques jours.') },
    { tab: 'today', el: () => phone ? $('#bbar [data-more]') : $('#btnSettings'), title: L('More', 'Plus'),
      body: L('Settings, reports and the full tour. That’s it!', 'Réglages, rapports et la visite complète. C’est tout!') },
  ];
}
function startQuickLook(){
  closeModals(); closeDrawer?.(); closeQuickLog?.();
  if (TOUR) endTour();
  TOUR = { i: 0, steps: quickSteps(), saved: null, savedF: structuredClone(F), view: VIEW, quick: true };
  if (VIEW !== 'today') setView('today', { hist: false });
  $('#tour').classList.add('on'); showTourStep(0);
}
{ const base = endTour; endTour = function(...a){ const q = TOUR?.quick; const r = base.apply(this, a); if (q) { S.v15 = { ...S.v15, lookDone: true }; saveSettings(); renderHome(); } return r; }; }
