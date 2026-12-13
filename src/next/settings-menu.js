/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 4 (2.3, accordion since 2.5) — Settings on phones: one scrolling page of sections.
   Each section is a row (icon, name, what's in it). Tap one to expand it in place; its header sticks to the top
   while you scroll through it and scrolls away when its section ends. Tap the header again to fold it. Only one
   section is open at a time. Opening Settings on a given page (e.g. from the version pill) opens that section.
   ════════════════════════════════════════════════════════════════════════════ */
let SET_OPEN = false;
const SET_INFO = {
  general:   ['📱', 'Who am I, language, theme, haptics, sleep music', 'Qui je suis, langue, thème, vibrations, musique'],
  display:   ['🗓️', 'Week start, subtitle, when a day ends, how instant entries look', 'Début de semaine, sous-titre, fin de journée, entrées instantanées'],
  notes:     ['🔒', 'Translate notes, private notes', 'Traduction des notes, notes privées'],
  profile:   ['👶', 'Name, birth date, family path, features on or off', 'Nom, date de naissance, parcours, fonctions activées'],
  source:    ['🔗', 'Google Sheet connection, Apps Script, other phones', 'Connexion à la feuille Google, Apps Script, autres téléphones'],
  guide:     ['🧭', 'Set up the Sheet and the script, step by step', 'Installer la feuille et le script, étape par étape'],
  notify:    ['🔔', 'Reminders, medications, vaccines, phone push', 'Rappels, médicaments, vaccins, notifications'],
  care:      ['🧴', 'Creams in use, how often, what was tried before', 'Crèmes en cours, combien de fois, ce qui a été essayé'],
  targets:   ['🎯', 'Sleep, milk, water and wake-window targets', 'Cibles de sommeil, de lait, d’eau et d’éveil'],
  templates: ['📋', 'Day templates and calendar appointments', 'Modèles de journée et rendez-vous'],
  score:     ['📊', 'What the routine score counts, and how much', 'Ce que compte le score de routine, et combien'],
  reports:   ['📄', 'Report title, prepared by, sections', 'Titre du rapport, préparé par, sections'],
  money:     ['💵', 'ADP ($5 a day), mileage rate and places, stipend amounts, QPIP parents and leave weeks', 'ADP (5 $ par jour), taux et endroits du kilométrage, allocation, parents et semaines RQAP'],
  cats:      ['🏷️', 'Categories and their colours', 'Catégories et leurs couleurs'],
  foods:     ['🥕', 'Extra food names to recognize in meal notes', 'Noms d’aliments à reconnaître dans les notes de repas'],
  presets:   ['🔎', 'Saved filter presets', 'Filtres enregistrés'],
  sharing:   ['🤝', 'Viewer keys for a caseworker, versions', 'Clés de lecture pour l’intervenant, versions'],
  backup:    ['💾', 'Export, import, sync settings', 'Exporter, importer, synchroniser les réglages'],
  about:     ['ℹ️', 'What’s new and the full changelog', 'Nouveautés et historique complet'],
};
const setPhone = () => innerWidth <= 720;
function decorateSetNav(){
  $$('#setNav button[data-p]').forEach(b => {
    const i = SET_INFO[b.dataset.p]; if (!i) return;
    if (!b.querySelector('.sic')) { b.insertAdjacentHTML('afterbegin', `<i class="sic" aria-hidden="true" data-noi18n>${i[0]}</i>`); b.insertAdjacentHTML('beforeend', `<small class="sdesc" data-noi18n></small><span class="schev" aria-hidden="true" data-noi18n>▾</span>`); }
    b.querySelector('.sdesc').textContent = L(i[1], i[2]);
    b.setAttribute('aria-expanded', String(SET_OPEN && b.dataset.p === setPane));
  });
}
/** Put the open section's page right under its row, both inside one wrapper (so the row sticks only while its section is on screen). */
let SET_LAST = null;
function placeSetPane(){
  const m = $('#mSettings'), nav = $('#setNav'), pane = $('#setPane'); if (!m || !nav || !pane) return;
  const acc = setPhone();
  m.classList.toggle('setacc', acc); m.classList.toggle('secopen', acc && SET_OPEN);
  let w = $('#setSec');
  // 3.0.6: already in place (e.g. the phone keyboard opening resized the window): moving the nodes would drop the cursor
  if (acc && SET_OPEN && w && w.querySelector(`:scope > button[data-p="${setPane}"]`) && pane.parentElement === w) return;
  if (w) { const b = w.querySelector(':scope > button[data-p]'); if (b) w.before(b); }   // put the previous row back in the list
  if (SET_OPEN && $('#setNav')) $('#setNav').style.paddingBottom = '';
  if (!acc || !SET_OPEN) { if (w) w.remove(); if (pane.parentElement !== nav.parentElement) nav.after(pane); SET_LAST = null; return; }
  decorateSetNav();
  if (!w) { w = document.createElement('div'); w.id = 'setSec'; w.className = 'setsec'; }
  const b = nav.querySelector(`button[data-p="${setPane}"]`); if (!b) return;
  b.before(w); w.append(b, pane);
  if (SET_LAST !== setPane) {   // a section just opened: bring its row to the top
    SET_LAST = setPane;
    const sc = $('#mSettings .mbody');
    requestAnimationFrame(() => { sc.scrollTop += w.getBoundingClientRect().top - sc.getBoundingClientRect().top; });
  }
}
/** 3.0.4: fold the open section and keep its row at the top of the screen (from its header or the Back button). */
function setFold(){
  if (!SET_OPEN) return false; const p = setPane;
  SET_OPEN = false; placeSetPane(); decorateSetNav();
  const sc = $('#mSettings .mbody'), b = $(`#setNav button[data-p="${p}"]`), nav = $('#setNav');
  if (sc && b) { if (nav) nav.style.paddingBottom = sc.clientHeight + 'px';   // room to bring a row near the end to the top (cleared when a section opens)
    sc.scrollTop += b.getBoundingClientRect().top - sc.getBoundingClientRect().top; }
  return true;
}
(() => {
  // tap the open section's row again to fold it; any other row opens (event-wiring sets the pane and renders)
  $('#setNav')?.addEventListener('click', e => {
    const b = e.target.closest('button[data-p]'); if (!b || b.closest('#setPane') || !setPhone()) return;
    haptic(5);
    if (SET_OPEN && b.dataset.p === setPane) { e.stopPropagation(); setFold(); return; }
    SET_OPEN = true;
  }, true);
  addEventListener('resize', debounce(() => { if ($('#mSettings')?.classList.contains('on') && !$('#mSettings').contains(document.activeElement?.matches?.('input,textarea,select') ? document.activeElement : null)) { placeSetPane(); decorateSetNav(); } }, 200));   // not while typing (the keyboard resizes the window)
})();
{ const base = openSettings; openSettings = function(p){ SET_OPEN = !!p; SET_LAST = null; if ($('#setNav')) $('#setNav').style.paddingBottom = ''; base(p); }; }
{ const base = renderSettings; renderSettings = function(){ base(); if (setPhone()) { decorateSetNav(); placeSetPane(); } }; }
