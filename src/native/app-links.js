/* ════════════════════════════════════════════════════════════════════════════
   App only: "a new version is ready" (Play in-app updates) and join links (cribsheets.ca/join).

   Updates: when the app starts or comes back to the foreground (at most every 6 hours), CribUpdate asks Google Play
   whether a newer version exists. If so, a bar at the top offers Update (Play's own update screen, which installs and
   restarts the app) or Later (asks again in a day). Sideloaded test builds never see it.

   Join links: https://cribsheets.ca/join/#s=<spreadsheetId>&n=<first name> (from Invite in Data source, also as a QR
   code). The fragment never reaches a server. Android opens the app on it (App Links), or the join page's button opens
   cribsheets://join?s=…&n=…; either way the app lands on Data source with a "Join <name>'s log" card (native/gsheet.js).
   ════════════════════════════════════════════════════════════════════════════ */
const UPD_LATER = 'cs.upd.later', UPD_CHECKED = 'cs.upd.checked';
async function appUpdateCheck(force = false){
  const U = capPlugin('CribUpdate'); if (!U) return;
  const now = Date.now();
  if (!force && now - (+lsGet(UPD_CHECKED, 0) || 0) < 6 * 3600e3) return;
  if (!force && now < (+lsGet(UPD_LATER, 0) || 0)) return;
  lsSet(UPD_CHECKED, now);
  let r; try { r = await U.check(); } catch { return; }
  if (!r?.available && !r?.inProgress) { $('#updBar')?.remove(); return; }
  if ($('#updBar')) return;
  const bar = document.createElement('div'); bar.id = 'updBar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>✨ ${L('A new version of CribSheets is ready', 'Une nouvelle version de CribSheets est prête')}</span>
    <button type="button" class="btn sm primary" data-upd="go">${L('Update', 'Mettre à jour')}</button><button type="button" class="btn sm ghost" data-upd="later">${L('Later', 'Plus tard')}</button>`;
  (document.getElementById('testStrip') || document.body.firstChild)?.after?.(bar) || document.body.prepend(bar);
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-upd]'); if (!b) return;
  if (b.dataset.upd === 'later') { lsSet(UPD_LATER, Date.now() + 24 * 3600e3); $('#updBar')?.remove(); return; }
  b.disabled = true;
  try { await capPlugin('CribUpdate').start(); } catch (err) { toast(L('Couldn’t open the update. Try again from the Play Store.', 'Impossible d’ouvrir la mise à jour. Réessayez depuis le Play Store.'), true); }
  finally { b.disabled = false; }
});

/** A join link → the join card in Data source. */
const ciNote = t => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:12px;right:12px;top:40%;z-index:9999;background:#111827;color:#fff;padding:14px;border-radius:12px;font:600 15px system-ui'; document.body.appendChild(d); };   // test builds: a note that stays for the CI screenshot
function appJoinFromUrl(url){
  if (SANDBOX) { try { toast(L('Not in the sandbox: it never connects to Google or the store. Exit the sandbox first.', 'Pas dans le bac à sable : il ne se connecte jamais à Google ni au magasin. Quittez-le d’abord.'), true); } catch {} return true; }   // V15: no connect / join links into the sandbox
  let u; try { u = new URL(url); } catch { return false; }
  // Test builds only (0.x): cribsheets://ci/tour opens the full tour and cribsheets://ci/signin the Google sign-in, so the
  // simulator job can screenshot real screens without tapping. Gone at 1.0.
  if (u.protocol === 'cribsheets:' && u.hostname === 'ci' && /^0\./.test(APP_VERSION)) {
    const what = u.pathname.replace(/^\/+/, '');
    try { closeModals(); } catch {}
    if (what === 'tour') { document.getElementById('wizSkip')?.click(); S.profile = { ...S.profile, demoTour: true }; loadDemo('tour'); }
    else if (what === 'print') { document.getElementById('wizSkip')?.click(); loadDemo('tour'); setTimeout(() => window.print(), 2500); }
    else if (what === 'calendar') {
      const C = capPlugin('CribCalendar');
      (async () => { try { const g = await C.request(), now = Date.now(), r = await C.events({ from: now - 35 * 864e5, to: now + 95 * 864e5 });
        ciNote(`CI calendar: ${g.granted ? 'allowed' : 'not allowed'} · ${(r.events || []).length} events · ${[...new Set((r.events || []).map(e => e.calendar))].join(', ')}`); }
        catch (e) { ciNote('CI calendar error: ' + (e.message || e)); } })();
    }
    else if (what === 'signin') { openSettings('source'); setTimeout(() => document.querySelector('[data-gs=signin]')?.click(), 600); }
    return true;
  }
  const isJoin = (u.protocol === 'https:' && u.hostname === 'cribsheets.ca' && u.pathname.startsWith('/join')) || (u.protocol === 'cribsheets:' && (u.hostname === 'join' || u.pathname.replace(/^\/+/, '').startsWith('join')));
  if (!isJoin) return false;
  const p = new URLSearchParams(u.search); new URLSearchParams(u.hash.replace(/^#/, '')).forEach((v, k) => p.set(k, v));
  const id = gsParseId(p.get('s'));
  if (!id) { toast(L('That join link is incomplete. Ask for a new one.', 'Ce lien d’invitation est incomplet. Demandez-en un nouveau.'), true); return true; }
  GS_JOIN = { id, by: (p.get('n') || '').slice(0, 24) };
  if (!S.profile?.onboarded) { S.profile = { ...S.profile, onboarded: true }; saveSettings(); }   // a joining parent gets the family's setup from the Sheet
  try { closeModals(); } catch {}
  if (isGsEndpoint(S.endpoint) && gsIdOf(S.endpoint) === id) { GS_JOIN = null; toast(L('This phone is already connected to that log ✓', 'Ce téléphone est déjà relié à ce journal ✓')); return true; }
  setTimeout(() => openSettings('source'), 150);
  return true;
}

if (IS_NATIVE) {
  const css = document.createElement('style');
  css.textContent = `#updBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#1e3a8a;color:#fff;font-weight:700;font-size:14px}
    #updBar span{flex:1 1 180px} @media print{#updBar{display:none}}
    .gs-join{border:2px solid var(--accent,#7c9cff);border-radius:14px;padding:12px 14px;margin:6px 0 14px}
    .gs-qr{display:flex;justify-content:center;margin:10px 0}.gs-qr svg{width:220px;height:220px;background:#fff;border-radius:12px;padding:10px}
    .gs-link{font-size:12.5px;word-break:break-all;opacity:.8}`;
  document.head.appendChild(css);
  addEventListener('DOMContentLoaded', () => setTimeout(() => appUpdateCheck(), 3000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) appUpdateCheck(); });
  const A = capPlugin('App');
  if (A) {
    A.addListener?.('appUrlOpen', ev => appJoinFromUrl(ev?.url));
    addEventListener('DOMContentLoaded', () => setTimeout(() => A.getLaunchUrl?.().then(r => r?.url && appJoinFromUrl(r.url)).catch(() => {}), 600));
  }
}
