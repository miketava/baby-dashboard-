/* ── Sync progress: a thin bar across the top while a sync runs, plus a caption on syncs someone asked for.
   The bar jumps between the steps it can see (send queued entries, reach the Sheet, work it out, draw) and creeps
   inside each one, never reaching the end until the sync is done. It moves with transform, so it keeps going while
   the page is busy drawing. Each step is timed: the "Synced" toast gives the total, SYNC_PROG.last the breakdown. ── */
const SYNC_PROG = { on: false, t0: 0, step: null, st0: 0, last: null, steps: [], timer: null, at: 0, goal: 0 };
const SP_STEPS = {
  send:  { at: 4,  goal: 12, en: 'Sending new entries…',   fr: 'Envoi des nouvelles entrées…' },
  fetch: { at: 12, goal: 82, en: 'Getting your log…',      fr: 'Récupération du journal…' },
  sheet: { at: 12, goal: 48, en: 'Reading your Sheet…',    fr: 'Lecture de la feuille…' },
  cal:   { at: 50, goal: 58, en: 'Checking the calendar…', fr: 'Vérification de l’agenda…' },
  work:  { at: 60, goal: 82, en: 'Putting it together…',   fr: 'Assemblage…' },
  draw:  { at: 85, goal: 97, en: 'Drawing…',               fr: 'Affichage…' },
};
function spEl(){
  let b = document.getElementById('syncProg');
  if (!b) { b = document.createElement('div'); b.id = 'syncProg'; b.innerHTML = '<i></i><span></span>'; document.body.appendChild(b); }
  return b;
}
function spSet(p, ms = 400){ const i = spEl().firstChild; i.style.transitionDuration = ms + 'ms'; i.style.transform = `scaleX(${Math.max(0, Math.min(100, p)) / 100})`; SYNC_PROG.at = p; }
function spStart(quiet){
  if (SYNC_PROG.on) return; Object.assign(SYNC_PROG, { on: true, t0: performance.now(), step: null, steps: [] });
  const b = spEl(); b.classList.toggle('cap', !quiet); b.classList.add('on'); spSet(0, 0); spSet(3);
  clearInterval(SYNC_PROG.timer);
  SYNC_PROG.timer = setInterval(() => { if (SYNC_PROG.at < SYNC_PROG.goal) spSet(SYNC_PROG.at + (SYNC_PROG.goal - SYNC_PROG.at) * 0.06, 500); }, 500);   // creep: never quite there
}
function spStep(k){
  if (!SYNC_PROG.on) return; const s = SP_STEPS[k]; if (!s) return; const now = performance.now();
  if (SYNC_PROG.step) SYNC_PROG.steps.push([SYNC_PROG.step, Math.round(now - SYNC_PROG.st0)]);
  SYNC_PROG.step = k; SYNC_PROG.st0 = now; SYNC_PROG.goal = s.goal;
  if (SYNC_PROG.at < s.at) spSet(s.at);
  spEl().lastChild.textContent = L(s.en, s.fr);
  if (k === 'draw') spSet(s.goal, 2500);   // drawing blocks the page: let the compositor carry the bar
}
/** Ends the bar; returns the total time in ms. */
function spDone(ok){
  if (!SYNC_PROG.on) return 0; const now = performance.now();
  if (SYNC_PROG.step) SYNC_PROG.steps.push([SYNC_PROG.step, Math.round(now - SYNC_PROG.st0)]);
  const total = Math.round(now - SYNC_PROG.t0); SYNC_PROG.last = { ok, total, steps: SYNC_PROG.steps, at: new Date().toISOString() };
  console.info('sync', ok ? 'ok' : 'failed', total + 'ms', SYNC_PROG.steps.map(([k, ms]) => `${k} ${ms}ms`).join(' · '));
  clearInterval(SYNC_PROG.timer); SYNC_PROG.on = false; SYNC_PROG.step = null;
  const b = spEl(); b.classList.toggle('bad', !ok); spSet(100, 200);
  setTimeout(() => { if (!SYNC_PROG.on) { b.classList.remove('on', 'bad'); } }, 450);
  return total;
}
const spSecs = ms => (ms / 1000).toFixed(ms < 10000 ? 1 : 0).replace('.', FRL() ? ',' : '.');
/** Lets the bar and caption paint before work that blocks the page. */
const spPaint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
