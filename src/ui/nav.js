
/* ════════════════════════════════════════════════════════════════════════════
   20b. v4 ONBOARDING — feature modules, age bands, setup wizard, notices, guided tour
   ════════════════════════════════════════════════════════════════════════════ */

/** Show/hide everything tagged data-mod="…" and adjust labels for the current feature set. */
function applyModules(){
  $$('[data-mod]').forEach(el => { const on = el.dataset.mod.split(' ').every(mod); if (el.tagName === 'OPTION') { el.hidden = !on; el.disabled = !on; } else el.classList.toggle('hidden', !on); });
  renderNav();
  const opt = $(`#fDayType option[value="${F.dayType}"]`); if (opt?.hidden) { F.dayType = 'all'; saveFilter(); }
  if (!mod('quicklog')) $('#qlog').classList.remove('on');
  document.body.classList.toggle('viewonly', viewOnly());
}
/* ── Navigation: one list of sections, drawn as a sidebar (wide screens), icon tabs (medium) or a bottom bar + More sheet (phones) ── */
const TAB_GROUPS = { daily:['Daily', 'Au quotidien'], analysis:['Analysis', 'Analyses'], placement:['Placement', 'Placement'], records:['Data & reports', 'Données et rapports'], fun:['Just for fun', 'Pour le plaisir'] };
const NAV = () => [
  { v:'today',     ic:'📅', g:'daily',     n:L('Today', 'Aujourd’hui') },
  { v:'timeline',  ic:'🗓️', g:'daily',     n:L('Timeline', 'Chronologie') },
  { v:'calendar',  ic:'📆', g:'daily',     n:L('Calendar', 'Agenda') },   // 3.20.0
  { v:'checkins',  ic:'📝', g:'daily',     n:L('Check-ins', 'Bilans'), mod:'checkins' },
  ...(typeof viewOnly === 'function' && viewOnly() ? [] : [{ v:'music', ic:'🎵', g:'daily', n:L('Music', 'Musique') }]),   // 0.15.0 (V11b §14)
  ...(storyOn() ? [{ v:'story', ic:'📖', g:'daily', n:L('The story so far', 'L’histoire jusqu’ici') }] : []),   // 2.9.7: the day summaries as a book
  { v:'insights',  ic:'💡', g:'analysis',  n:L('Insights', 'Aperçus') },   // V7 hub
  { v:'patterns',  ic:'📊', g:'analysis',  n: mod('visits') ? L('Routine & Visits', 'Routine et visites') : L('Routine', 'Routine') },
  { v:'sleep',     ic:'😴', g:'analysis',  n:L('Sleep', 'Sommeil') },
  { v:'nutrition', ic:'🍼', g:'analysis',  n:L('Feeding', 'Alimentation') },
  { v:'health',    ic:'🩺', g:'analysis',  n:L('Health & Growth', 'Santé et croissance') },
  { v:'screen',    ic:'📺', g:'analysis',  n:L('Screen time', 'Temps d’écran'), mod:'screen' },   // 3.14.0
  { v:'books',     ic:'📚', g:'analysis',  n:L('Books & stories', 'Livres et histoires'), mod:'books' },   // 3.17.0
  { v:'potty',     ic:'🚽', g:'analysis',  n:L('Potty training', 'Propreté'), mod:'potty' },   // 3.16.0
  { v:'contact',   ic:'💬', g:'placement', n:L('Birth Family', 'Famille biologique'), mod:'familyContact' },
  { v:'family',    ic:'🌳', g: S.profile?.path === 'placement' || !S.profile?.path ? 'placement' : 'fun', n:L('Family tree', 'Arbre familial'), mod:'familyTree' },
  { v:'money',     ic:'💵', g:'records',   n:L('Money', 'Argent'), mod:'money' },   // V9
  { v:'data',      ic:'🗂️', g:'records',   n:L('Data', 'Données') },
  { v:'awards',    ic:'🏆', g:'fun',       n:L('Badges', 'Badges'), mod:'badges' },
  ...(typeof viewOnly === 'function' && viewOnly() ? [] : [{ v:'stats', ic:'📊', g:'fun', n:L('Stats', 'Statistiques') }]),   // 3.7.2 (not for viewer keys)
].filter(t => !t.mod || mod(t.mod));
/** Phone bar: Today · Timeline · ＋ · (Check-ins, or Routine) · More */
const BBAR_4 = () => 'insights';   // V7: Home · Timeline · ＋ · Insights · More
function renderNav(){
  const tabs = NAV(), grp = g => L(...TAB_GROUPS[g]); let last = '', h = '';
  // 2.9.5: collapse the computer sidebar to icons (this device only)
  document.body.classList.toggle('navmini', !!S.navMini);
  h += `<button type="button" class="tabmini" data-navmini aria-label="${esc(S.navMini ? L('Expand the menu', 'Agrandir le menu') : L('Collapse the menu to icons', 'Réduire le menu aux icônes'))}" title="${esc(S.navMini ? L('Expand the menu', 'Agrandir le menu') : L('Collapse the menu to icons', 'Réduire le menu aux icônes'))}">${S.navMini ? '»' : '«'}</button>`;
  tabs.forEach(t => { if (t.g !== last) { h += `<div class="tgrp">${esc(grp(t.g))}</div>`; last = t.g; }
    h += `<button class="tab${t.v === VIEW ? ' on' : ''}" data-v="${t.v}" title="${esc(t.n)}"${t.v === 'patterns' ? ' id="tabPatterns"' : ''}><span class="ti" aria-hidden="true">${t.ic}</span><span class="tn">${esc(t.n)}</span></button>`; });
  h += `<div class="tgrp">${esc(L('More', 'Plus'))}</div><button class="tab" data-more title="${esc(L('More', 'Plus'))}"><span class="ti" aria-hidden="true">☰</span><span class="tn">${esc(L('More: report, tour, settings…', 'Plus : rapport, visite, paramètres…'))}</span></button>`;
  // 2.9.5: on a computer (sidebar), EN | FR sits pinned at the bottom of the sidebar; below that width it's at the bottom of More
  h += `<div class="tablang" data-noi18n><span class="mf-l">🌐 ${esc(L('Language', 'Langue'))}</span><div class="langtg" role="group" aria-label="Language / Langue">${['en', 'fr'].map(l => `<button type="button" data-lang="${l}" class="${S.lang === l ? 'on' : ''}" aria-pressed="${S.lang === l}"><span>${l.toUpperCase()}</span></button>`).join('')}</div></div>`;
  $('#tabs').innerHTML = h; document.body.dataset.view = VIEW;
  const one = v => { const t = tabs.find(x => x.v === v); return t ? `<button data-v="${t.v}" class="${t.v === VIEW ? 'on' : ''}"><span class="ti" aria-hidden="true">${t.ic}</span>${esc(t.n)}</button>` : ''; };
  const four = BBAR_4(), inBar = ['today', 'timeline', four], moreOn = !inBar.includes(VIEW);
  $('#bbar').innerHTML = one('today') + one('timeline')
    + (mod('quicklog') ? `<button class="bplus" data-ql title="${esc(L('Log something', 'Noter quelque chose'))}"><i aria-hidden="true">＋</i>${esc(L('Log', 'Noter'))}</button>` : '<span></span>')
    + one(four) + `<button data-more class="${moreOn ? 'on' : ''}"><span class="ti" aria-hidden="true">${moreOn ? (tabs.find(x => x.v === VIEW)?.ic || '☰') : '☰'}</span>${esc(moreOn ? (tabs.find(x => x.v === VIEW)?.n || L('More', 'Plus')) : L('More', 'Plus'))}</button>`;
  // More sheet: the sections by group, each group followed by its own actions (no one-button groups); CribSheets+ is the bar below
  const act = (a, ic, en, fr, extra = '') => `<button data-act="${a}"${extra}><span class="ti">${ic}</span>${esc(L(en, fr))}</button>`;
  const EX = {
    daily: act('parentcheck', '🫶', 'My check-in', 'Mon bilan'),
    records: act('report', '📄', 'Report', 'Rapport') + (S.endpoint ? '' : act('csv', '📥', 'Import CSV', 'Importer un CSV')),
  };
  last = ''; let m = '';
  const close = g => { if (g && EX[g]) { m += EX[g]; delete EX[g]; } };
  tabs.forEach(t => { if (t.g !== last) { close(last); m += `<div class="mgrp">${esc(grp(t.g))}</div>`; last = t.g; }
    m += `<button data-v="${t.v}" class="${t.v === VIEW ? 'on' : ''}"><span class="ti" aria-hidden="true">${t.ic}</span>${esc(t.n)}</button>`; });
  close(last); Object.values(EX).forEach(x => m += x);   // a group with no sections left: its actions still show (in the app group)
  m += `<div class="mgrp">${esc(L('App', 'Application'))}</div>${act('settings', '⚙️', 'Settings', 'Paramètres')}${typeof openFeedback === 'function' ? act('feedback', '✉️', 'Send feedback', 'Envoyer un commentaire') : ''}${act('tour', '🧭', 'Guided tour', 'Visite guidée')}`
    + `<button data-act="theme"><span class="ti">${document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'}</span>${esc(document.documentElement.dataset.theme === 'dark' ? L('Light mode', 'Mode clair') : L('Dark mode', 'Mode sombre'))}</button>`
    + ((typeof SANDBOX !== 'undefined' && SANDBOX) || viewOnly() ? '' : `<button data-sbx="enter"><span class="ti">🧪</span>${esc(L('Show a new setup', 'Voir une nouvelle configuration'))}</button>`);
  const mp = $('#morePlus');
  if (mp) { const on = typeof openPaywall === 'function'; mp.hidden = !on;
    if (on) { const st = typeof plusState === 'function' ? plusState() : null;
      mp.innerHTML = `<button type="button" data-act="plus" class="moreplus-b${st?.active ? ' have' : ''}"><span class="pw-mark">✚</span><b>CribSheets+</b><small>${esc(st?.active ? (st.product === 'grant' || st.product === 'lifetime' ? L('On · for life', 'Actif · à vie') : st.trial ? L('On · free trial', 'Actif · essai gratuit') : L('On', 'Actif')) : L('See what Plus adds', 'Voir ce que Plus ajoute'))}</small><span class="mp-go">›</span></button>`; } }
  $('#moreList').innerHTML = m; $('#moreTitle').textContent = L('All sections', 'Toutes les sections');
}
function openMore(){ hideTip(); $('#moreSheet').classList.add('on'); $('#scrim').classList.add('on'); }
function closeMore(){ $('#moreSheet').classList.remove('on'); if (!$('.modal.on') && !$('.sheet.on') && drawerDay == null) $('#scrim').classList.remove('on'); }
function setView(v, opt = {}){
  if (!NAV().some(t => t.v === v)) v = 'today';
  if (opt.hist !== false && !TOUR && v !== VIEW && typeof navPushView === 'function') navPushView(v);
  if (v !== 'timeline' && S.kidView === 'all') { S.kidView = 'one'; renderKidSeg(); }
  VIEW = v; document.body.dataset.view = v; $('#filterbar').classList.remove('open'); closeMore();
  renderNav(); $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v)); renderView();
  if (innerWidth <= 720) scrollTo({ top: 0 });
}

