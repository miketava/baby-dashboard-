/* ════════════════════════════════════════════════════════════════════════════
   V15 §4–§9 — the setup questions (rendered inside the setup wizard, onboarding/wizard.js).
   • Age: birthday, or years + months (with a box that reads "26mo", "2y2m", "2 ans 2 mois", "2.5"), or a due date.
   • How the child joined the family, and for adoption / foster: are there visits or a caseworker?
   • Daycare, preschool or school: full / half days / it varies, an optional Mon–Fri AM / PM grid, drop-off and pick-up.
   • Features as tiles (icon · name · switch · ⓘ), pre-set from the answers.
   The old `path` (birth / routine / placement) is derived from the answers, so everything that reads it keeps working.
   Re-running the wizard on an existing household changes nothing unless an answer is changed (V15 §3).
   ════════════════════════════════════════════════════════════════════════════ */
const MOD_ICONS = { schedule:'🕒', visits:'🚗', workerReports:'📋', newborn:'🍼', diapers:'🧷', growth:'📏', teeth:'🦷', health:'🩺', milestones:'⭐', food:'🍽️', hydration:'💧',
  checkins:'📝', familyContact:'💬', cocooning:'🏡', reminders:'🔔', quicklog:'✍️', familyTree:'🌳', money:'💵', placementMoney:'🧾', grooming:'✂️', potty:'🚽', books:'📚', screen:'📺', badges:'🏆' };
/** The back of each tile: one short line, so a flipped tile keeps its size (V15 §9). */
const MOD_BLURB = {
  schedule: ['Nap windows, today’s plan and a daily routine score', 'Fenêtres de sieste, plan du jour et score de routine'],
  visits: ['Visits, handovers and the nights after', 'Visites, transitions et nuits suivantes'],
  workerReports: ['Period reports for the caseworker, ready to print', 'Rapports pour l’intervenant, prêts à imprimer'],
  newborn: ['Breast sides and timer, bottles, pumping', 'Côtés et minuterie, biberons, tire-lait'],
  diapers: ['Wet and dirty diapers per day, and medications', 'Couches mouillées et souillées par jour, et médicaments'],
  growth: ['Weight, length and head size on WHO growth curves', 'Poids, taille et tour de tête sur les courbes de l’OMS'],
  teeth: ['A tooth chart, and how teething lines up with sleep', 'Un schéma des dents, et le lien entre poussées et sommeil'],
  health: ['Fevers, illness, appointments and vaccines', 'Fièvres, maladies, rendez-vous et vaccins'],
  milestones: ['Firsts and new skills, with the date and age', 'Premières fois et nouveaux acquis, avec la date et l’âge'],
  food: ['Meals, new foods, and which allergens have been tried', 'Repas, nouveaux aliments et allergènes essayés'],
  hydration: ['Water through the day, against a daily target', 'L’eau bue dans la journée, selon une cible'],
  checkins: ['End-of-day notes for the caseworker', 'Notes de fin de journée pour l’intervenant'],
  familyContact: ['Texts and calls with the birth family', 'Textos et appels avec la famille biologique'],
  cocooning: ['Outings and visitors in the first weeks', 'Sorties et visiteurs des premières semaines'],
  reminders: ['Phone reminders for naps, meals, bedtime and doses', 'Rappels : siestes, repas, coucher et doses'],
  familyTree: ['Grandparents, aunts, uncles and cousins around your child', 'Grands-parents, oncles, tantes et cousins autour de votre enfant'],
  money: ['Child expenses and income, with monthly totals', 'Dépenses et revenus liés à l’enfant, avec totaux mensuels'],
  placementMoney: ['Allowance, daily amount and mileage', 'Allocation, montant quotidien, kilométrage'],
  grooming: ['Nails, haircuts, baths and creams', 'Ongles, coupes de cheveux, bains et crèmes'],
  potty: ['Potty tries, wins and accidents', 'Essais sur le pot, réussites et accidents'],
  books: ['Stories read, favourite books and streaks', 'Histoires lues, livres préférés et séries'],
  screen: ['Shows and videos, minutes per day', 'Émissions et vidéos, minutes par jour'],
  badges: ['Fun badges for all the logging you do', 'Des badges amusants pour toutes vos notes'],
};
const modBlurb = (k, row) => k === 'familyTree' && W?.contact === true ? L('Your family and the birth family, as two trees', 'Votre famille et la famille biologique, en deux arbres') : MOD_BLURB[k] ? L(...MOD_BLURB[k]) : row?.[2] || '';
const TILE_GROUPS = [
  ['Every day', 'Au quotidien', ['schedule', 'newborn', 'food', 'hydration', 'diapers', 'potty', 'reminders', 'books', 'screen', 'grooming']],
  ['Health & growth', 'Santé et croissance', ['growth', 'teeth', 'health', 'milestones']],
  ['Family', 'Famille', ['visits', 'workerReports', 'familyContact', 'checkins', 'cocooning', 'familyTree', 'money', 'placementMoney']],
  ['Just for fun', 'Juste pour le plaisir', ['badges']],
];
/** Tiles only offered when there are visits or a caseworker (V15 §6), unless the household already has them on. */
const CONTACT_ONLY = ['visits', 'workerReports', 'familyContact', 'checkins', 'cocooning', 'placementMoney'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WD_LABEL = d => ({ mon: L('Mon', 'Lun'), tue: L('Tue', 'Mar'), wed: L('Wed', 'Mer'), thu: L('Thu', 'Jeu'), fri: L('Fri', 'Ven'), sat: L('Sat', 'Sam'), sun: L('Sun', 'Dim') })[d];
const CARE_DEFAULT = () => ({ kind: '', when: '', week: {}, weekend: false, varies: false, dropOff: '08:00', pickUp: '16:30', afterCare: false, from: '', grid: false });

/* ── age ── */
const wizAgeDays = () => { const d = W?.dob ? parseDate(W.dob) : null; return d == null ? null : todayIdx() - d; };
const isoDate = d => { const p2 = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
/** Months → an approximate date of birth: the same day of the month, m months ago (clamped to that month's length),
    so “22mo” reads back as 22 months everywhere. */
function dobFromMonths(m){
  const t = new Date(), last = new Date(t.getFullYear(), t.getMonth() - m + 1, 0).getDate();
  return isoDate(new Date(t.getFullYear(), t.getMonth() - m, Math.min(t.getDate(), last)));
}
/** What people type for an age → whole months, or null. "26mo", "26 m", "2y2m", "2 ans 2 mois", "2.5" (years), "10w", "18" (months). */
function parseAgeText(t){
  const s = String(t || '').toLowerCase().replace(',', '.').trim(); if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return s.includes('.') ? Math.round(parseFloat(s) * 12) : parseInt(s, 10);   // a decimal is years, a whole number months
  const y = s.match(/(\d+(?:\.\d+)?)\s*(?:y|yr|yrs|years?|ans?)\b/), m = s.match(/(\d+)\s*(?:m|mo|mos|months?|mois)\b/), w = s.match(/(\d+)\s*(?:w|wk|wks|weeks?|sem|semaines?)\b/);
  const compact = s.match(/^(\d+)\s*y\s*(\d+)\s*m?$/);   // 2y2 / 2y2m
  if (compact) return +compact[1] * 12 + +compact[2];
  if (!y && !m && !w) return null;
  return Math.round((y ? parseFloat(y[1]) * 12 : 0) + (m ? +m[1] : 0) + (w ? +w[1] / 4.345 : 0));
}
const ageYM = months => ({ y: Math.floor(months / 12), m: months % 12 });
const ymLabel = months => { const { y, m } = ageYM(months); return y ? `${y} ${L('y', 'a')} ${m} ${L('m', 'm')}` : `${m} ${L(m === 1 ? 'month' : 'months', 'mois')}`; };
function ageLine(){
  if (W.ageMode !== 'age') { const a = wizAgeDays(); return a == null ? '' : ageLabel(a); }
  const mo = W.ageY * 12 + W.ageM, d = new Date(dobFromMonths(mo) + 'T12:00');
  return `<b>${ymLabel(mo)}</b> · ${L('born around', 'né(e) vers')} ${d.toLocaleDateString(LOC(), { month: 'short', year: 'numeric' })}`;
}

/* ── what the answers mean: the old path, and suggested features ── */
function wizPathFromAnswers(){
  const a = wizAgeDays(), young = W.expecting || (a != null && a < 183);
  return W.contact === true ? 'placement' : young ? 'birth' : 'routine';
}
function wizSuggested(){
  const a = wizAgeDays(), young = W.expecting || (a != null && a < 183), path = wizPathFromAnswers();
  const m = { ...ALL_ON, ...PATHS[path].modules };
  if (path === 'placement' && young) m.newborn = true;                    // a baby placed with you: bottles and feeds
  if (W.contactAns === 'unsure') m.workerReports = false;                 // visits yes, caseworker reports once one is asked for
  if (a != null && a >= 548) m.potty = true;                              // offered from 18 months
  if (W.feeding === 'solids' || (a != null && a >= 183)) m.food = true;
  if (a != null && a >= 1095) m.newborn = false;
  m.familyTree = W.joinedBy === 'adoption' || W.joinedBy === 'foster';   // suggested with a birth family to keep track of; offered to everyone (one tree when born to us)
  return m;
}
/** Re-derive after an answer changes. Features follow until the family touches them; an existing household's path stays put until it changes an answer. */
function wizAnswersChanged(){
  if (!W.pathLocked) W.path = wizPathFromAnswers();
  if (!W.modTouched) W.modules = wizSuggested();
}

/* ── steps ── */
const whyWeAsk = (en, fr) => `<details class="why"><summary>${L('Why we ask?', 'Pourquoi cette question?')}</summary><p>${L(en, fr)}</p></details>`;
function wizStepShown(st){
  if (W?.careOnly) return st === 'care';
  if (st === 'joined') return !W.expecting;
  if (st === 'care') { const a = wizAgeDays(); return !W.expecting && a != null && a >= 120; }
  return true;
}
function renderAgeStep(){
  const nm = esc(W.name || L('your child', 'votre enfant')), mode = W.ageMode;
  const modes = [['dob', L('Birthday', 'Date de naissance')], ['age', L('Age', 'Âge')], ['due', L('Not born yet', 'Pas encore né')]];
  const stepper = (k, v, max, lab) => `<div class="agebox"><span class="faint">${lab}</span><div class="agestep"><button type="button" class="btn" data-agestep="${k}:-1" aria-label="−1">−</button><output id="wAge${k}">${v}</output><button type="button" class="btn" data-agestep="${k}:1" aria-label="+1">＋</button></div></div>`;
  let body = '';
  if (mode === 'dob') body = `<label class="field">${L('Date of birth', 'Date de naissance')}<input type="date" id="wDob" value="${W.expecting ? '' : esc(W.dob)}" max="${isoDate(new Date())}"></label>`;
  else if (mode === 'age') body = `<div class="agerow">${stepper('Y', W.ageY, 12, L('Years', 'Ans'))}${stepper('M', W.ageM, 11, L('Months', 'Mois'))}</div>
    <label class="field">${L('Or type it', 'Ou tapez-le')}<input type="text" id="wAgeTxt" inputmode="text" autocomplete="off" placeholder="${L('26mo, 2y2m, 2.5…', '26 mois, 2 ans 2 mois, 2,5…')}"></label>
    <p class="hint">${L('Good enough for now. Add the exact birthday later for vaccine reminders and growth curves.', 'C’est suffisant pour l’instant. Ajoutez la date exacte plus tard pour les rappels de vaccins et les courbes de croissance.')}</p>`;
  else body = `<label class="field">${L('Due date', 'Date prévue')}<input type="date" id="wDue" value="${W.expecting ? esc(W.dob) : ''}" min="${isoDate(new Date())}"></label>
    <p class="hint">${L('You can set everything up now. When the baby arrives, tap “The baby is here!” and it switches to newborn.', 'Vous pouvez tout préparer maintenant. À l’arrivée du bébé, touchez « Le bébé est là! » et tout passe au mode nouveau-né.')}</p>`;
  return `<h3>${L(`How old is ${nm}?`, `Quel âge a ${nm}?`)}</h3>
    <div class="seg wideseg" id="wAgeMode" role="tablist">${modes.map(([k, l]) => `<button type="button" data-agemode="${k}" class="${mode === k ? 'on' : ''}" role="tab" aria-selected="${mode === k}">${l}</button>`).join('')}</div>
    <div class="agepane">${body}</div><p class="ageline" id="wAgeLine">${ageLine()}</p>
    <label class="field" style="margin-top:8px">${L('Sex', 'Sexe')} <span class="faint">${L('(optional, for growth curves)', '(facultatif, pour les courbes de croissance)')}</span><select id="wSex"><option value="">${L('Prefer not to say', 'Préfère ne pas dire')}</option><option value="f" ${W.sex === 'f' ? 'selected' : ''}>${L('Girl', 'Fille')}</option><option value="m" ${W.sex === 'm' ? 'selected' : ''}>${L('Boy', 'Garçon')}</option></select></label>`;
}
function renderJoinedStep(){
  const nm = esc(W.name || L('your child', 'votre enfant'));
  const opts = [['birth', '👶', L('Born to us', 'Né(e) chez nous')], ['adoption', '🤝', L('Adoption', 'Adoption')], ['foster', '🏡', L('Foster or kinship placement', 'Famille d’accueil ou proche')]];
  const fam = W.joinedBy === 'adoption' || W.joinedBy === 'foster';
  return `<h3>${L(`How did ${nm} join your family?`, `Comment ${nm} est-il arrivé dans votre famille?`)}</h3>
    <div class="paths tight">${opts.map(([k, ic, l]) => `<button type="button" class="pathcard ${W.joinedBy === k ? 'on' : ''}" data-joined="${k}" aria-pressed="${W.joinedBy === k}"><span class="pi">${ic}</span><b>${l}</b></button>`).join('')}</div>
    ${fam ? `<div class="field followup">${L('Are there visits with the birth family, or a caseworker involved?', 'Y a-t-il des visites avec la famille biologique, ou un intervenant?')}
      <div class="seg wideseg">${[['yes', L('Yes', 'Oui')], ['no', L('No', 'Non')], ['unsure', L('Not sure yet', 'Pas encore sûr')]].map(([k, l]) => `<button type="button" data-contact="${k}" class="${W.contactAns === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : ''}
    ${whyWeAsk('Birth turns on breastfeeding and recovery check-ins. Adoption and foster care turn on tools some families need: visits, contact with the birth family, caseworker reports. You can change this any time. Nothing leaves your phone.',
      'La naissance active l’allaitement et les bilans de récupération. L’adoption et l’accueil activent des outils dont certaines familles ont besoin : visites, contacts avec la famille biologique, rapports à l’intervenant. Modifiable en tout temps. Rien ne quitte votre téléphone.')}
    <p class="hint">${L('Rather not say? Just tap Next.', 'Vous préférez ne pas répondre? Touchez Suivant.')}</p>`;
}
function renderCareStep(){
  const nm = esc(W.name || L('your child', 'votre enfant')), a = wizAgeDays() ?? 0, C = W.care;
  const kinds = [['home', '🏠', L('No, home with us', 'Non, à la maison')], ['daycare', '🧸', L('Daycare', 'Garderie')]];
  if (a >= 913) kinds.push(['preschool', '🎨', L('Preschool / pre-K', 'Prématernelle')]);
  if (a >= 1460) kinds.push(['school', '🎒', L('School', 'École')]);
  kinds.push(['soon', '📅', L('Not yet, starting soon', 'Pas encore, bientôt')]);
  const att = C.kind === 'daycare' || C.kind === 'preschool' || C.kind === 'soon', school = C.kind === 'school';
  const days = WEEKDAYS.slice(0, C.weekend ? 7 : 5);
  const grid = `<div class="caregrid" style="--cols:${days.length}" role="grid" aria-label="${L('Week', 'Semaine')}">
      <span></span>${days.map(d => `<button type="button" class="cg-day" data-cday="${d}">${WD_LABEL(d)}</button>`).join('')}
      ${['am', 'pm'].map(h => `<span class="cg-h">${h === 'am' ? L('AM', 'AM') : L('PM', 'PM')}</span>${days.map(d => { const on = !!C.week[d]?.[h]; return `<button type="button" class="cg-cell ${on ? 'on' : ''}" data-cell="${d}:${h}" aria-pressed="${on}" aria-label="${WD_LABEL(d)} ${h.toUpperCase()}">${on ? '✓' : ''}</button>`; }).join('')}`).join('')}
    </div>
    <div class="row wrap cg-short"><button type="button" class="btn sm" data-cgrid="full">${L('Every full day', 'Toutes les journées')}</button><button type="button" class="btn sm" data-cgrid="am">${L('Every morning', 'Tous les matins')}</button><button type="button" class="btn sm" data-cgrid="clear">${L('Clear', 'Effacer')}</button><button type="button" class="btn sm ghost" data-cgrid="weekend">${C.weekend ? L('− Weekend', '− Fin de semaine') : L('+ Weekend', '+ Fin de semaine')}</button></div>`;
  return `<h3>${L(`Does ${nm} go to daycare, preschool or school?`, `${nm} va-t-il à la garderie, à la prématernelle ou à l’école?`)}</h3>
    <div class="paths tight cols2">${kinds.map(([k, ic, l]) => `<button type="button" class="pathcard ${C.kind === k ? 'on' : ''}" data-care="${k}" aria-pressed="${C.kind === k}"><span class="pi">${ic}</span><b>${l}</b></button>`).join('')}</div>
    ${C.kind === 'soon' ? `<label class="field">${L('Starting on', 'À partir du')}<input type="date" id="wCareFrom" value="${esc(C.from)}" min="${isoDate(new Date())}"></label>` : ''}
    ${att ? `<div class="field">${L('When?', 'Quand?')}<div class="seg wideseg">${[['full', L('Full days', 'Journées')], ['half', L('Half days', 'Demi-journées')], ['varies', L('It varies', 'Ça varie')]].map(([k, l]) => `<button type="button" data-cwhen="${k}" class="${C.when === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : ''}
    ${att || school ? (C.grid || school ? grid : `<button type="button" class="linkbtn" data-cgrid="show">${L('Set the week (optional)', 'Choisir les jours (facultatif)')} →</button>`) : ''}
    ${att || school ? `<div class="fgrid" style="grid-template-columns:1fr 1fr;margin-top:8px">
      <label class="field">${school ? L('School starts', 'Début de l’école') : L('Drop-off', 'Arrivée')}<input type="time" id="wDrop" value="${esc(C.dropOff)}"></label>
      <label class="field">${school ? L('School ends', 'Fin de l’école') : L('Pick-up', 'Départ')}<input type="time" id="wPick" value="${esc(C.pickUp)}"></label></div>
      ${school ? `<label class="switch"><input type="checkbox" id="wAfter" ${C.afterCare ? 'checked' : ''}> ${L('Before / after-school care', 'Service de garde avant / après l’école')}</label>` : ''}
      <div class="field" style="margin-top:8px">${L('Log the days away', 'Noter les journées')}<div class="seg wideseg">${[['ask', L('Ask me', 'Me demander')], ['auto', L('Automatically', 'Automatiquement')], ['off', L('I’ll do it', 'Moi-même')]].map(([k, l]) => `<button type="button" data-cauto="${k}" class="${(C.autoLog || 'ask') === k ? 'on' : ''}">${l}</button>`).join('')}</div><span class="faint">${L('One entry from drop-off to pick-up. “Ask me” checks at drop-off time; you can change the times or say “not today”.', 'Une entrée de l’arrivée au départ. « Me demander » vérifie à l’heure de l’arrivée; vous pouvez changer l’heure ou dire « pas aujourd’hui ».')}</span></div>` : ''}
    ${whyWeAsk('We have day templates built around drop-off, pick-up and naps at daycare, so the plan and reminders fit your real week.', 'Nous avons des modèles de journée pensés autour de l’arrivée, du départ et des siestes à la garderie, pour que le plan et les rappels suivent votre vraie semaine.')}`;
}
function renderFeatureTiles(){
  const rec = wizSuggested(), contactOn = W.contact === true;
  const n = Object.keys(W.modules).filter(k => W.modules[k] && MOD_ICONS[k] && k !== 'quicklog').length;
  const who = W.expecting ? L('a baby on the way', 'un bébé à venir') : (() => { const a = wizAgeDays(); return a == null ? L('your family', 'votre famille') : ageLabel(a).replace(/ old$/, ''); })();
  const tile = k => {
    const row = MODULES.find(x => x[0] === k); if (!row) return '';
    const on = !!W.modules[k], label = row[1];
    return `<div class="ftile ${on ? 'on' : ''}" data-ftk="${k}"><div class="ftinner">
      <div class="ftface ftfront"><button type="button" class="ftmain" data-ft="${k}" role="switch" aria-checked="${on}"><span class="fti" aria-hidden="true">${MOD_ICONS[k]}</span><span class="ftn">${esc(label)}${rec[k] ? `<i class="ftrec" title="${L('Suggested', 'Suggéré')}"></i>` : ''}</span><span class="ftsw" aria-hidden="true"></span></button><button type="button" class="ftinfo" data-ftinfo="${k}" aria-label="${L('About', 'À propos de')} ${esc(label)}" aria-expanded="false">ⓘ</button></div>
      <button type="button" class="ftface ftback" data-ftinfo="${k}" aria-label="${L('Back to', 'Retour à')} ${esc(label)}" inert><span class="ftbt">${MOD_ICONS[k]} <b>${esc(label)}</b></span><span class="ftbd">${esc(modBlurb(k, row))}</span><span class="ftbx" aria-hidden="true">✕</span></button>
    </div></div>`;
  };
  return `<h3>${L('Your features', 'Vos fonctions')}</h3>
    <p class="muted">${W.modTouched ? L('Tap a tile to switch it on or off. ⓘ says what it does. Anything off keeps its data.', 'Touchez une tuile pour l’activer ou la désactiver. ⓘ explique. Ce qui est désactivé garde ses données.') : L(`We turned on ${n} features for ${who}. Change anything.`, `Nous avons activé ${n} fonctions pour ${who}. Changez ce que vous voulez.`)}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0 2px"><button type="button" class="btn sm" data-wmods="rec">✨ ${L('Suggested', 'Suggéré')}</button><button type="button" class="btn sm" data-wmods="all">☑️ ${L('Everything', 'Tout')}</button><button type="button" class="btn sm" data-wmods="min">◻️ ${L('Just the basics', 'L’essentiel')}</button></div>
    ${TILE_GROUPS.map(([en, fr, keys]) => { const ks = keys.filter(k => (contactOn || !CONTACT_ONLY.includes(k) || W.modules[k] && W.pathLocked));
      return ks.length ? `<h4 class="ftgroup">${L(en, fr)}</h4><div class="ftgrid">${ks.map(tile).join('')}</div>` : ''; }).join('')}`;
}

/* ── answering ── */
document.addEventListener('click', e => {
  if (!W || !e.target.closest('#wizBody')) return;
  const t = e.target;
  const am = t.closest('[data-agemode]');
  if (am) { wizardCollect(); W.ageMode = am.dataset.agemode; if (W.ageMode === 'due') { W.expecting = true; W.dob = W.dob && wizAgeDays() < 0 ? W.dob : ''; } else if (W.expecting) { W.expecting = false; W.dob = ''; }
    if (W.ageMode === 'age') { W.dob = dobFromMonths(W.ageY * 12 + W.ageM); W.dobApprox = true; } wizAnswersChanged(); renderWizard(); return; }
  const as = t.closest('[data-agestep]');
  if (as) { const [k, dv] = as.dataset.agestep.split(':'); if (k === 'Y') W.ageY = Math.max(0, Math.min(12, W.ageY + +dv)); else W.ageM = Math.max(0, Math.min(11, W.ageM + +dv));
    W.dob = dobFromMonths(W.ageY * 12 + W.ageM); W.dobApprox = true; W.expecting = false; wizAnswersChanged();
    $('#wAgeY').textContent = W.ageY; $('#wAgeM').textContent = W.ageM; $('#wAgeLine').innerHTML = ageLine(); return; }
  const jb = t.closest('[data-joined]');
  if (jb) { W.joinedBy = W.joinedBy === jb.dataset.joined ? null : jb.dataset.joined; W.pathLocked = false;
    if (W.joinedBy === 'birth' || !W.joinedBy) { W.contact = W.joinedBy ? false : null; W.contactAns = ''; } else if (!W.contactAns) { W.contact = null; }
    wizAnswersChanged(); renderWizard(); return; }
  const cb = t.closest('[data-contact]');
  if (cb) { W.contactAns = cb.dataset.contact; W.contact = W.contactAns !== 'no'; W.pathLocked = false; wizAnswersChanged(); renderWizard(); return; }
  const ck = t.closest('[data-care]');
  if (ck) { wizardCollect(); W.care.kind = ck.dataset.care;
    if (W.care.kind === 'school' && !Object.keys(W.care.week).length) { WEEKDAYS.slice(0, 5).forEach(d => W.care.week[d] = { am: true, pm: true }); W.care.dropOff = '08:00'; W.care.pickUp = '15:00'; }
    renderWizard(); return; }
  const wd = t.closest('[data-wdata]');
  if (wd) { wizardCollect(); W.data = W.data === 'demo' && wd.dataset.wdata === 'demo' ? (IS_NATIVE ? 'phone' : 'empty') : wd.dataset.wdata; renderWizard(); return; }
  const ca = t.closest('[data-cauto]');
  if (ca) { wizardCollect(); W.care.autoLog = ca.dataset.cauto; renderWizard(); return; }
  const cw = t.closest('[data-cwhen]');
  if (cw) { wizardCollect(); const C = W.care; C.when = cw.dataset.cwhen; C.varies = C.when === 'varies';
    if (C.when === 'full') { WEEKDAYS.slice(0, 5).forEach(d => C.week[d] = { am: true, pm: true }); C.pickUp = C.pickUp === '12:00' ? '16:30' : C.pickUp; }
    if (C.when === 'half') { WEEKDAYS.slice(0, 5).forEach(d => C.week[d] = { am: true, pm: false }); C.pickUp = '12:00'; }
    if (C.when === 'varies') C.grid = true;
    renderWizard(); return; }
  const cg = t.closest('[data-cgrid]');
  if (cg) { wizardCollect(); const C = W.care, a = cg.dataset.cgrid, five = WEEKDAYS.slice(0, 5);
    if (a === 'show') C.grid = true;
    if (a === 'full') five.forEach(d => C.week[d] = { am: true, pm: true });
    if (a === 'am') five.forEach(d => C.week[d] = { am: true, pm: false });
    if (a === 'clear') C.week = {};
    if (a === 'weekend') { C.weekend = !C.weekend; if (!C.weekend) { delete C.week.sat; delete C.week.sun; } }
    renderWizard(); return; }
  const cd = t.closest('[data-cday]');
  if (cd) { wizardCollect(); const d = cd.dataset.cday, w = W.care.week[d], full = w?.am && w?.pm; W.care.week[d] = { am: !full, pm: !full }; W.care.grid = true; renderWizard(); return; }
  const cc = t.closest('[data-cell]');
  if (cc) { wizardCollect(); const [d, h] = cc.dataset.cell.split(':'); W.care.week[d] = { am: false, pm: false, ...W.care.week[d] }; W.care.week[d][h] = !W.care.week[d][h]; W.care.grid = true; renderWizard(); return; }
  const ft = t.closest('[data-ft]');
  if (ft) { const k = ft.dataset.ft; W.modules[k] = !W.modules[k]; W.modTouched = true; renderWizard(); return; }
  const fi = t.closest('[data-ftinfo]');
  if (fi) {   // flip the tile over in place: the description on its back, nothing else on the screen moves
    const tile = fi.closest('.ftile'), open = !tile.classList.contains('flipped');
    tile.classList.toggle('flipped', open);
    tile.querySelector('.ftfront').inert = open; tile.querySelector('.ftback').inert = !open;
    tile.querySelector('.ftinfo').setAttribute('aria-expanded', open);
    (open ? tile.querySelector('.ftback') : tile.querySelector('.ftinfo')).focus({ preventScroll: true });
    return; }
});
document.addEventListener('input', e => {
  if (!W || e.target.id !== 'wAgeTxt') return;
  const mo = parseAgeText(e.target.value); e.target.classList.toggle('bad', e.target.value.trim() !== '' && mo == null);
  if (mo == null || mo > 155) return;
  ({ y: W.ageY, m: W.ageM } = ageYM(mo)); W.dob = dobFromMonths(mo); W.dobApprox = true; W.expecting = false; wizAnswersChanged();
  $('#wAgeY').textContent = W.ageY; $('#wAgeM').textContent = W.ageM; $('#wAgeLine').innerHTML = ageLine();
});
document.addEventListener('change', e => {
  if (!W) return;
  if (e.target.id === 'wDob' || e.target.id === 'wDue') { wizardCollect(); wizAnswersChanged(); $('#wAgeLine').innerHTML = ageLine(); }
});
/** “Skip the rest”: jump to the last step with everything derived from the answers so far. */
document.addEventListener('click', e => {
  if (!W || !e.target.closest('#wizRest')) return;
  wizardCollect(); W.step = wizSteps().length - 1; renderWizard();
});
