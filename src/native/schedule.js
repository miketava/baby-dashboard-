/* ════════════════════════════════════════════════════════════════════════════
   Reminders that fire with the app closed (app only).

   The web edition checks reminders every minute while the page is open. In the app, the same reminders are also
   handed to Android ahead of time (LocalNotifications), so they arrive on time with the app closed or the phone
   locked:
     • today's routine reminders (naps, meals, cutoff, bedtime, newborn feeds, the live wake-window one), `lead`
       minutes early, from the same reminderItems() as the in-app check;
     • medication doses today and tomorrow, at dose time, plus a second one an hour later if it isn't checked off;
     • the end-of-day check-in.
   The plan is rebuilt after every render (each sync, each entry) and when the app goes to the background, so a dose
   checked off on the other parent's phone cancels its reminder at the next sync. Same reminder = same notification id
   (nativeNotifId), and the in-app checker skips what Android already delivers, so nothing shows twice.
   Tomorrow's routine reminders are planned the next time the app is opened (they depend on how today went).
   ════════════════════════════════════════════════════════════════════════════ */
const NSCHED = { timer: 0, sig: '', plan: [] };
const NPLAN_KEY = 'cs.nplan';
function nativeReminderPlan(){
  const out = [], now = Date.now(), D = todayIdx(), soon = now + 30e3;
  if (!(window.Notification && Notification.permission === 'granted') || viewOnly() || DATA.source === 'demo' || !DATA.events) return out;
  const at = (d, min) => { const x = new Date(isoOf(d) + 'T00:00'); x.setMinutes(min); return x.getTime(); };
  if (S.reminders?.enabled && mod('reminders')) {
    const lead = +S.reminders.lead || 15;
    try { for (const i of reminderItems()) { const t = at(D, i.at - lead); if (t > soon) out.push({ key: i.key, t, title: i.title, body: `${i.body} (${L('in', 'dans')} ${fmtDur(lead)})` }); } } catch {}
  }
  if ((S.meds || []).length) for (const d of [D, D + 1]) {
    let doses = []; try { doses = medDoses(d); } catch {}
    for (const x of doses) {
      if (x.given || x.t == null) continue;
      const name = `💊 ${x.md.name}${x.md.dose ? ' ' + x.md.dose : ''}`, key = `med-${isoOf(d)}-${x.i}-${x.t}`;
      const t = at(d, x.t), late = at(d, x.t + 60);
      if (t > soon) out.push({ key, t, title: name, body: L(`Due at ${fmtTime(x.t)}. Tap ✓ Given once it’s done.`, `Prévu à ${fmtTime(x.t)}. Touchez ✓ Donné une fois fait.`) });
      if (late > soon) out.push({ key: key + '-late', t: late, title: name + ' · ' + L('not checked off', 'pas coché'),
        body: L(`It was due at ${fmtTime(x.t)}. If it’s been given, tap ✓ Given.`, `C’était prévu à ${fmtTime(x.t)}. S’il a été donné, touchez ✓ Donné.`) });
    }
  }
  try {
    if (mod('checkins') && !ciDone(D)) { const t = at(D, parseTime(S.checkinAt || '19:30') ?? 1170);
      if (t > soon) out.push({ key: 'ci-' + isoOf(D), t, title: L('End-of-day check-in', 'Bilan de fin de journée'), body: L('A few taps on language, feelings, feeding, play, sleep and family contact.', 'Quelques touches : langage, affectif, alimentation, jeu, sommeil et contacts avec la famille.') }); }
  } catch {}
  return out.sort((a, b) => a.t - b.t).slice(0, 60);
}
/** Keys Android has (or will) deliver: the in-app checker leaves those alone. */
window.nativeIsScheduled = key => NSCHED.plan.some(p => p.key === key && p.t <= Date.now() + 120e3);
async function nativeReschedule(){
  if (SANDBOX) return;   // V15: the sandbox neither schedules nor cancels the phone's real reminders
  const LN = capPlugin('LocalNotifications'); if (!LN) return;
  // what was delivered since the last plan counts as fired for the in-app checker
  const prev = NSCHED.plan.length ? NSCHED.plan : lsGet(NPLAN_KEY, []);
  const done = prev.filter(p => p.t <= Date.now()); if (done.length) { const fired = new Set(lsGet(firedKey(), [])); done.forEach(p => fired.add(p.key)); lsSet(firedKey(), [...fired]); }
  const plan = nativeReminderPlan(), sig = JSON.stringify(plan.map(p => [p.key, p.t, p.title]));
  NSCHED.plan = plan.concat(done.filter(p => p.t > Date.now() - 3 * 3600e3)); lsSet(NPLAN_KEY, NSCHED.plan);
  if (sig === NSCHED.sig) return; NSCHED.sig = sig;
  try { const pend = await LN.getPending(); const ours = (pend.notifications || []).filter(n => n.extra?.cs); if (ours.length) await LN.cancel({ notifications: ours.map(n => ({ id: n.id })) }); } catch {}
  if (!plan.length) return;
  try { await LN.schedule({ notifications: plan.map(p => ({ id: nativeNotifId(p.key), title: p.title, body: p.body, schedule: { at: new Date(p.t), allowWhileIdle: true }, extra: { cs: 1, key: p.key } })) }); } catch {}
}
const nativeRescheduleSoon = () => { clearTimeout(NSCHED.timer); NSCHED.timer = setTimeout(() => nativeReschedule().catch(() => {}), 1500); };
if (IS_NATIVE) {
  { const base = renderAll; renderAll = function(...a){ const r = base.apply(this, a); nativeRescheduleSoon(); return r; }; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(NSCHED.timer); nativeReschedule().catch(() => {}); } });
  setInterval(nativeRescheduleSoon, 5 * 60e3);
}
