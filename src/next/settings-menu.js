/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 4 (2.3) — Settings on phones: a list of pages first (icon, name, what's in it), then the page full
   screen with ‹ Settings to go back. Back (phone / browser) goes to the list before closing. Swiping between
   pages still works. Opening Settings on a given page (e.g. from the version pill) goes straight there.
   ════════════════════════════════════════════════════════════════════════════ */
let SET_MENU = false;
const SET_INFO = {
  general:   ['⚙️', 'Who am I, language, theme, music, translation, private notes', 'Qui je suis, langue, thème, musique, traduction, notes privées'],
  profile:   ['👶', 'Name, birth date, family path, features on or off', 'Nom, date de naissance, parcours, fonctions activées'],
  source:    ['🔗', 'Google Sheet connection, Apps Script, other phones', 'Connexion à la feuille Google, Apps Script, autres téléphones'],
  guide:     ['🧭', 'Set up the Sheet and the script, step by step', 'Installer la feuille et le script, étape par étape'],
  notify:    ['🔔', 'Reminders, medications, vaccines, phone push', 'Rappels, médicaments, vaccins, notifications'],
  targets:   ['🎯', 'Sleep, milk, water and wake-window targets', 'Cibles de sommeil, de lait, d’eau et d’éveil'],
  templates: ['🗓️', 'Day templates and calendar appointments', 'Modèles de journée et rendez-vous'],
  score:     ['📊', 'What the routine score counts, and how much', 'Ce que compte le score de routine, et combien'],
  reports:   ['📄', 'Report title, prepared by, sections', 'Titre du rapport, préparé par, sections'],
  cats:      ['🏷️', 'Categories and their colours', 'Catégories et leurs couleurs'],
  foods:     ['🥕', 'Food words and allergens', 'Aliments et allergènes'],
  presets:   ['🔎', 'Saved filter presets', 'Filtres enregistrés'],
  sharing:   ['🤝', 'Viewer keys for a caseworker, versions', 'Clés de lecture pour l’intervenant, versions'],
  backup:    ['💾', 'Export, import, sync settings', 'Exporter, importer, synchroniser les réglages'],
  about:     ['ℹ️', 'What’s new and the full changelog', 'Nouveautés et historique complet'],
};
const setPhone = () => innerWidth <= 720;
function decorateSetNav(){
  $$('#setNav button').forEach(b => {
    const i = SET_INFO[b.dataset.p]; if (!i) return;
    if (!b.querySelector('.sic')) { b.insertAdjacentHTML('afterbegin', `<i class="sic" aria-hidden="true" data-noi18n>${i[0]}</i>`); b.insertAdjacentHTML('beforeend', `<small class="sdesc" data-noi18n></small><span class="schev" aria-hidden="true" data-noi18n>›</span>`); }
    b.querySelector('.sdesc').textContent = L(i[1], i[2]);
  });
}
function setMenuState(){
  const m = $('#mSettings'); if (!m) return;
  const menu = setPhone() && SET_MENU;
  m.classList.toggle('setmenu', menu); m.classList.toggle('setpage', setPhone() && !SET_MENU);
  const back = $('#setBack'), title = $('#mSettings .mhead h3');
  if (back) back.classList.toggle('hidden', !(setPhone() && !SET_MENU));
  const lbl = b => b ? [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : '';
  if (title) title.textContent = setPhone() && !SET_MENU ? lbl($(`#setNav button[data-p="${setPane}"]`)) || L('Settings', 'Réglages') : L('Settings', 'Réglages');
  if (setPhone()) decorateSetNav();
}
(() => {
  const head = $('#mSettings .mhead'); if (!head) return;
  head.insertAdjacentHTML('afterbegin', `<button type="button" class="btn icon ghost hidden" id="setBack" aria-label="Settings">‹</button>`);
  $('#setBack').onclick = () => { SET_MENU = true; haptic(5); renderSettings(); $('#mSettings .mbody')?.scrollTo?.(0, 0); };
  // the nav list opens a page (event-wiring sets the pane and renders)
  $('#setNav').addEventListener('click', e => { if (e.target.closest('button')) { SET_MENU = false; haptic(5); } }, true);
})();
{ const base = openSettings; openSettings = function(p){ SET_MENU = setPhone() && !p; base(p); }; }
{ const base = renderSettings; renderSettings = function(){ base(); setMenuState(); }; }
