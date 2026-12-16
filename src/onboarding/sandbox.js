/* ════════════════════════════════════════════════════════════════════════════
   V15 §15 — the new-family sandbox.
   Try the whole first-run experience (welcome, questions, the first Home) on a real phone without touching the real log.
   • Storage: next/storage.js maps every bld.* / cs.* key to sbx.* while the raw key `sandbox.on` is '1', so the app
     starts as a brand-new household. The app's on-phone log uses its own file (sandbox-log.json).
   • Never: Google (Apps Script, Sheets, Drive, Calendar), the store (RevenueCat), connect / join links, or the phone's
     scheduled reminders. Each of those has its own `if (SANDBOX)` guard where it happens.
   • Always visible: the orange strip at the top, with ⋯ (start over, preview the upgrade) and Exit.
   • Ways in: the Plus test panel (triple-tap the moon, 0.x), More → Show a new setup, or ?sandbox=1 in a browser.
   ════════════════════════════════════════════════════════════════════════════ */
const SBX_PREFIX = 'sbx.';
function sbxFlag(on){ try { LS_RAW.set('sandbox.on', on ? '1' : '0'); } catch {} }
function sbxReload(){
  const u = new URL(location.href); u.searchParams.delete('sandbox');
  location.replace(u.pathname + (u.search || '') + u.hash);
}
/** Enter: flag on, reload into the empty sandbox (or the one left last time). */
function sandboxEnter(){
  if (SANDBOX) return;
  if (!confirm(L('Open the sandbox? It starts like a brand-new install: your real log, settings and Sheet aren’t touched, and Exit brings you straight back.',
    'Ouvrir le bac à sable ? Il démarre comme une nouvelle installation : votre vrai journal, vos réglages et votre feuille ne sont pas touchés, et Quitter vous ramène directement.'))) return;
  sbxFlag(true); sbxReload();
}
function sandboxExit(){ sbxFlag(false); sbxReload(); }
/** Wipe everything the sandbox stored (its keys and its log file); stays in the sandbox. */
async function sandboxWipe(){
  try {
    const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(SBX_PREFIX)) ks.push(k); }
    ks.forEach(k => LS_RAW.rem(k));
  } catch {}
  const FS = typeof capPlugin === 'function' ? capPlugin('Filesystem') : null;
  if (FS) for (const path of ['sandbox-log.json', 'sandbox-log.json.prev']) { try { await FS.deleteFile({ path, directory: 'DATA' }); } catch {} }
}
async function sandboxStartOver(){
  if (!confirm(L('Start over? Everything in the sandbox is cleared and setup begins again from the first screen.', 'Recommencer ? Tout le bac à sable est effacé et la configuration reprend du début.'))) return;
  await sandboxWipe(); sbxReload();
}
/** V15 §3 check: copy the real settings (no entries, no connection, no secrets) into the sandbox, to see an upgrade. */
async function sandboxPreviewUpgrade(){
  let real = null; try { real = JSON.parse(LS_RAW.get('bld.settings.v1') || 'null'); } catch {}
  if (!real) return toast(L('No real settings were found on this device.', 'Aucun réglage réel trouvé sur cet appareil.'), true);
  if (!confirm(L('Replace the sandbox with a copy of your real settings? No entries, Sheet connection, secrets or Plus status come along.', 'Remplacer le bac à sable par une copie de vos vrais réglages ? Aucune entrée, connexion à la feuille, clé ni statut Plus ne suit.'))) return;
  await sandboxWipe();
  const s = structuredClone(real); ['endpoint', 'token', 'gAccount', 'household'].forEach(k => delete s[k]);   // household = the Plus household ID
  if (s.share) s.share.viewers = [];
  try { localStorage.setItem(LS_SETTINGS, JSON.stringify(s)); localStorage.setItem('bld.sbx.preview', JSON.stringify({ at: new Date().toISOString(), version: APP_VERSION })); } catch {}
  sbxReload();
}
/* ── the strip and its menu ── */
function sandboxBarSync(){
  if (!SANDBOX) return;
  let b = $('#sbxBar');
  if (!b) {
    b = document.createElement('div'); b.id = 'sbxBar'; b.setAttribute('role', 'status');
    document.body.prepend(b); document.body.classList.add('sandbox');
  }
  const preview = lsGet('bld.sbx.preview', null);
  b.innerHTML = `<span class="sbx-t">🧪 <b>${L('Sandbox', 'Bac à sable')}</b> · ${preview ? L('a copy of your settings, no entries', 'une copie de vos réglages, sans entrées') : L('your real log isn’t touched', 'votre vrai journal n’est pas touché')}</span>
    <span class="grow"></span><button type="button" class="btn sm ghost" data-sbx="menu" aria-label="${L('Sandbox options', 'Options du bac à sable')}">⋯</button><button type="button" class="btn sm" data-sbx="exit">${L('Exit', 'Quitter')}</button>`;
}
function openSandboxMenu(){
  let m = $('#mSandbox');
  if (!m) {
    m = document.createElement('div'); m.className = 'modal'; m.id = 'mSandbox'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="box narrow"><div class="mhead"><h3>🧪 ${L('Sandbox', 'Bac à sable')}</h3><span class="grow"></span><button class="btn icon ghost" data-close aria-label="Close">✕</button></div><div class="mpane" id="sbxBody"></div></div>`;
    document.body.appendChild(m);
  }
  $('#sbxBody').innerHTML = `<p class="hint">${L('A brand-new household on this phone, kept apart from your real one. It never connects to Google or the store and never sets phone reminders.', 'Un tout nouveau foyer sur ce téléphone, séparé du vrai. Il ne se connecte jamais à Google ni au magasin et ne programme aucun rappel.')}</p>
    <div class="sbx-list">
      <button type="button" class="btn" data-sbx="restart">↺ <span><b>${L('Start over', 'Recommencer')}</b><small>${L('Clear the sandbox and run setup from the first screen', 'Vider le bac à sable et refaire la configuration du début')}</small></span></button>
      <button type="button" class="btn" data-sbx="upgrade">⬆️ <span><b>${L('Preview the upgrade', 'Aperçu de la mise à jour')}</b><small>${L('Your real settings, no entries: check that nothing moved', 'Vos vrais réglages, sans entrées : vérifier que rien n’a bougé')}</small></span></button>
      <button type="button" class="btn primary" data-sbx="exit">← <span><b>${L('Exit to my real log', 'Revenir à mon vrai journal')}</b><small>${L('Everything here stays for next time', 'Tout ici reste pour la prochaine fois')}</small></span></button>
    </div>`;
  openModal('mSandbox');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sbx]'); if (!b) return;
  const a = b.dataset.sbx;
  if (a === 'enter') { try { closeModals(); } catch {} return sandboxEnter(); }
  if (a === 'exit') return sandboxExit();
  if (a === 'menu') return openSandboxMenu();
  if (a === 'restart') return sandboxStartOver();
  if (a === 'upgrade') return sandboxPreviewUpgrade();
});
if (SANDBOX) {
  sandboxBarSync();
  { const base = renderAll; renderAll = function(...a){ const r = base.apply(this, a); try { sandboxBarSync(); } catch {} return r; }; }
}
