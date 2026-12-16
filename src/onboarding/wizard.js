/* ── Setup wizard ── */
let W = null;
const WIZ_STEPS = ['welcome', 'child', 'age', 'joined', 'units', 'care', 'features', 'data'];   // V15: questions instead of a path pick (onboarding/questions.js)
/* 3.8.0: a brand-new visitor starts on a welcome page: take the tour with example data, or set up for your child */
const wizSteps = () => W?.careOnly ? ['care'] : (W?.addKid ? WIZ_STEPS.slice(1, 7) : W?.welcome ? WIZ_STEPS : WIZ_STEPS.slice(1)).filter(st => !W || wizStepShown(st));
function openWizard(opts = {}){
  const P = S.profile;
  const known = !!P.onboarded && !P.trial && !opts.addKid || !!opts.careOnly;   // V15 §3: re-running setup changes nothing until an answer changes
  const dobD = P.dob ? parseDate(P.dob) : null, mo0 = dobD == null ? 0 : Math.max(0, Math.floor((todayIdx() - dobD) / 30.44));
  W = { addKid: !!opts.addKid, prevKid: opts.prevKid, step:0, name: opts.addKid ? '' : P.name, dob: opts.addKid ? '' : P.dob, sex: opts.addKid ? '' : P.sex, path:P.path || '', units:P.units || 'imperial', feeding:P.feeding || 'mixed', modules:{ ...ALL_ON, ...P.modules },
        joinedBy: opts.addKid ? null : P.joinedBy ?? null, contact: opts.addKid ? null : P.contact ?? null, contactAns: P.contact === true ? 'yes' : P.contact === false && P.joinedBy && P.joinedBy !== 'birth' ? 'no' : '',
        expecting: !opts.addKid && !!P.expecting, dobApprox: !opts.addKid && !!P.dobApprox, ageMode: P.expecting && !opts.addKid ? 'due' : P.dobApprox && !opts.addKid ? 'age' : 'dob', ageY: Math.floor(mo0 / 12), ageM: mo0 % 12,
        care: { ...CARE_DEFAULT(), ...(opts.addKid ? {} : structuredClone(P.care || {})) }, modTouched: known, pathLocked: known, info: '', careOnly: !!opts.careOnly,
        data: P.trial ? 'empty' : DATA.source === 'demo' ? 'demo' : 'keep', tour: !P.trial, first: !P.onboarded || !!P.trial, welcome: !P.onboarded && !opts.addKid && !opts.noWelcome, demoPath: 'routine', vax: S.vaxSchedule || (STORED_SETTINGS ? 'qc' : vaxGuess()) };
  if (!known) wizAnswersChanged();   // a new household starts from what the (empty) answers suggest, not from everything on
  renderWizard(); openModal('mWizard');
}
function renderWizard(){
  const st = wizSteps()[W.step], last = W.step === wizSteps().length - 1;
  $('#mWizard .wiz-f').style.display = st === 'welcome' ? 'none' : ''; $('#wizDots').style.visibility = st === 'welcome' ? 'hidden' : '';
  $('#wizSkip').textContent = W.addKid || W.careOnly ? L('Cancel', 'Annuler') : L('Skip setup', 'Passer');
  $('#wizDots').innerHTML = wizSteps().map((_, i) => `<i class="${i === W.step ? 'on' : i < W.step ? 'done' : ''}"></i>`).join('');
  let h = '';
  if (st === 'welcome') {
    const F = [['😴', 'Sleep & naps', 'Nap windows, bedtime, nights and wakings, with what’s next', 'Sommeil et siestes', 'Fenêtres de sieste, coucher, nuits et réveils, avec la suite'],
      ['🍼', 'Feeding', 'Milk and bottles, food, new foods and allergens, water', 'Alimentation', 'Lait et biberons, nourriture, nouveaux aliments et allergènes, eau'],
      ['🧷', 'Diapers & care', 'Wet and dirty, baths, brushing', 'Couches et soins', 'Pipi et caca, bains, brossage'],
      ['📈', 'Health & growth', 'WHO growth curves, teeth, meds, vaccines, milestones', 'Santé et croissance', 'Courbes de l’OMS, dents, médicaments, vaccins, étapes'],
      ['💡', 'Insights', 'A daily routine score, patterns and what helps sleep', 'Tendances', 'Un score de routine, des tendances et ce qui aide le sommeil'],
      ['📖', 'The story so far', 'Day summaries, read like a book', 'L’histoire jusqu’ici', 'Résumés de journée, à lire comme un livre'],
      ['👨‍👩‍👧', 'Shared by caregivers', 'Everyone logs into one Google Sheet that you own', 'Partagé entre parents', 'Chacun note dans une Google Sheet qui vous appartient'],
      ['🏡', 'Adoption & foster tools', 'Visits, handovers, birth-family contact, caseworker reports', 'Outils adoption et accueil', 'Visites, passations, contacts avec la famille biologique, rapports'],
      ['🏆', 'Just for fun', 'Badges and all-time stats', 'Juste pour le plaisir', 'Badges et statistiques']];
    h = `<div class="welcome">
      <div class="wl-hero"><span class="wl-logo" aria-hidden="true">{{BRAND_MARK:wz}}</span><h2>${L(`Welcome to ${APP_NAME}`, `Bienvenue dans ${APP_NAME}`)}</h2><p class="muted">${L('A calm log of your baby’s days: tap to log, and see routines, patterns and progress at a glance. Private: your data stays on your devices and in your own Google Sheet.', 'Un journal calme des journées de votre bébé : un toucher pour noter, et routines, tendances et progrès d’un coup d’œil. Privé : vos données restent sur vos appareils et dans votre propre Google Sheet.')}</p></div>
      <div class="wl-go">
        <div class="wl-card main"><b>👶 ${L('Set up for your child', 'Configurer pour votre enfant')}</b><span class="muted">${L('About a minute: name and age, how they joined the family, units, and the features you want. Everything can be changed later.', 'Environ une minute : nom et âge, comment l’enfant est arrivé, unités, et les fonctions voulues. Tout se change plus tard.')}</span>
          <button type="button" class="btn primary" id="wSetupGo">${L('Set up', 'Configurer')} →</button></div>
        <div class="wl-card"><b>🎈 ${L('Take the tour', 'Faire la visite')}</b><span class="muted">${L('Explore with example data first. Nothing is saved; set up for your child whenever you’re ready.', 'Explorez d’abord avec des données d’exemple. Rien n’est enregistré; configurez pour votre enfant quand vous voulez.')}</span>
          <div class="seg wrapseg" id="wDemo">${[['birth', '👶', L('Newborn', 'Nouveau-né')], ['routine', '🗓️', L('6 months +', '6 mois +')], ['placement', '🏡', L('Adoption / foster', 'Adoption / accueil')], ['tour', '✨', L('Everything', 'Tout voir')]].map(([k, ic, l]) => `<button data-demo="${k}" class="${W.demoPath === k ? 'on' : ''}">${ic} ${l}</button>`).join('')}</div>
          <button type="button" class="btn" id="wTourGo">${L('Start the tour', 'Commencer la visite')} →</button></div>
      </div>
      <h4 class="wl-h">${L('What you can track', 'Ce que vous pouvez suivre')}</h4>
      <div class="wl-feats">${F.map(([ic, en, ed, fr, fd]) => `<div class="wl-f"><span class="ic">${ic}</span><span><b>${L(en, fr)}</b><small>${L(ed, fd)}</small></span></div>`).join('')}</div>
    </div>`;
  }
  else if (st === 'child') h = `${W.addKid ? `<h3>${L('Add a child', 'Ajouter un enfant')}</h3><p class="muted">${L('Their own profile, targets and schedule. Your existing data stays as it is.', 'Son propre profil, ses cibles et son horaire. Vos données actuelles ne changent pas.')}</p>` : `<h3>${L(`Welcome to ${APP_NAME} 👋`, `Bienvenue dans ${APP_NAME} 👋`)}</h3><p class="muted"><b>${APP_TAGLINE()}.</b> ${L('A few quick questions so it shows what matters for your family. Every one can be skipped and changed later.', 'Quelques questions rapides pour qu’il montre ce qui compte pour votre famille. Chacune peut être passée et changée plus tard.')}</p>`}
    <label class="field">${L('Child’s name or initials', 'Nom ou initiales de l’enfant')}<input type="text" id="wName" value="${esc(W.name)}" placeholder="${L('e.g. Leo or L.M.', 'p. ex. Léo ou L.M.')}" autocomplete="off"></label>
    ${W.addKid ? '' : `<p class="hint">${L('Tracking more than one child? Set up the first one here, then add the others in Settings → Child & features.', 'Vous suivez plus d’un enfant? Configurez le premier ici, puis ajoutez les autres dans Paramètres → Enfant et fonctions.')}</p>`}`;
  else if (st === 'age') h = renderAgeStep();
  else if (st === 'joined') h = renderJoinedStep();
  else if (st === 'care') h = renderCareStep();
  else if (st === 'units') { const feedQ = W.expecting || (wizAgeDays() ?? 0) < 548;
    h = `<h3>${feedQ ? L('Units &amp; feeding', 'Unités et alimentation') : L('Units', 'Unités')}</h3>
    <div class="fgrid" style="grid-template-columns:1fr 1fr">
      <div class="field">${L('Units', 'Unités')}<div class="seg" id="wUnits"><button data-u="imperial" class="${W.units === 'imperial' ? 'on' : ''}">oz · lb · in · °F</button><button data-u="metric" class="${W.units === 'metric' ? 'on' : ''}">ml · kg · cm · °C</button></div></div>
      ${feedQ ? `<div class="field">${L('Feeding right now', 'Alimentation en ce moment')}<div class="seg wrapseg" id="wFeed">${[['breast', L('Breast', 'Sein')], ['formula', L('Formula', 'Préparation')], ['mixed', L('Mixed', 'Mixte')], ['solids', L('Solids too', 'Solides aussi')]].map(([k, l]) => `<button data-f="${k}" class="${W.feeding === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : ''}
    </div><p class="hint">${L('Milk amounts are shown in your units everywhere.', 'Les quantités de lait sont affichées dans vos unités partout.')}</p>
    ${W.addKid ? '' : `<label class="field" style="margin-top:10px">${L('Vaccine schedule (where you live)', 'Calendrier de vaccination (où vous habitez)')}<select id="wVax">${vaxOptions(W.vax)}</select><span class="faint">${L('Reminds you when the next vaccines are due and what to watch for after. Other places: choose the last option and log Vaccine rows as they happen.', 'Vous rappelle les prochains vaccins et quoi surveiller après. Ailleurs : choisissez la dernière option et notez les vaccins au fur et à mesure.')}</span></label>`}`; }
  else if (st === 'features') h = renderFeatureTiles();
  else if (st === 'data') {
    const hasData = DATA.source !== 'demo' && DATA.events.length;
    if ((W.data === 'keep' && !hasData) || W.data === 'csv') W.data = IS_NATIVE ? 'phone' : 'empty';
    const card = (k, ic, t, d) => `<button type="button" class="pathcard datacard ${W.data === k ? 'on' : ''}" data-wdata="${k}" aria-pressed="${W.data === k}"><span class="pi">${ic}</span><b>${t}</b><span class="muted">${d}</span></button>`;
    h = `<h3>${L('Where should the log live?', 'Où garder le journal?')}</h3><div class="paths tight">
      ${hasData ? card('keep', '✓', L('Keep my current data', 'Garder mes données'), L(`${DATA.events.length} entries`, `${DATA.events.length} entrées`)) : ''}
      ${IS_NATIVE ? card('phone', '📱', L('On this phone', 'Sur ce téléphone'), L('Private, no account. Move it to Google any time.', 'Privé, sans compte. À déplacer vers Google en tout temps.'))
        : card('empty', '💻', L('On this device', 'Sur cet appareil'), L('Private, no account. Connect a Sheet any time.', 'Privé, sans compte. Connectez une feuille en tout temps.'))}
      ${IS_NATIVE ? card('sheet', '☁️', L('Google Sheet, shared', 'Feuille Google partagée'), L('Both parents’ phones, in your own Drive.', 'Les téléphones des deux parents, dans votre propre Drive.'))
        : card('sheet', '☁️', L('Google Sheet, shared', 'Feuille Google partagée'), L('Both parents, in your own Drive. About 10 minutes with the setup guide, on a computer.', 'Les deux parents, dans votre propre Drive. Environ 10 minutes avec le guide, sur un ordinateur.'))}
    </div>
    <button type="button" class="linkbtn datademo ${W.data === 'demo' ? 'on' : ''}" data-wdata="demo">${W.data === 'demo' ? '✓ ' : ''}${L('Or look around with example data first', 'Ou explorer d’abord avec des données d’exemple')}</button>
    <label class="switch" style="margin-top:14px"><input type="checkbox" id="wTour" ${W.tour ? 'checked' : ''}> ${S.v15?.existing ? L('Show me a guided tour when I finish', 'Me faire la visite guidée à la fin') : L('Show me around when I finish (1 minute)', 'Me faire faire le tour à la fin (1 minute)')}</label>`;
  }
  $('#wizBody').innerHTML = h;
  if (W._shown !== st) { W._shown = st; $('#wizBody').scrollTop = 0; const box = $('#wizBody').closest('.box'); if (box) box.scrollTop = 0; }   // each step starts at its top
  $('#wizBack').disabled = W.step === 0;
  $('#wizNext').textContent = W.careOnly ? L('Save', 'Enregistrer') : last ? L('Start cribsheeting', 'C’est parti') : L('Next', 'Suivant');
  $('#wizNext').disabled = false;
  const rest = $('#wizRest'); if (rest) rest.style.display = last || wizSteps().indexOf(st) <= wizSteps().indexOf('age') ? 'none' : '';
}
function wizardCollect(){
  const st = wizSteps()[W.step];
  if (st === 'child') W.name = $('#wName').value.trim();
  if (st === 'age') { if ($('#wSex')) W.sex = $('#wSex').value;
    if ($('#wDob') && W.ageMode === 'dob') { W.dob = $('#wDob').value; W.dobApprox = false; W.expecting = false; }
    if ($('#wDue')) { W.dob = $('#wDue').value; W.expecting = true; W.dobApprox = false; } }
  if (st === 'care') { const C = W.care; if ($('#wDrop')) C.dropOff = $('#wDrop').value; if ($('#wPick')) C.pickUp = $('#wPick').value; if ($('#wAfter')) C.afterCare = $('#wAfter').checked; if ($('#wCareFrom')) C.from = $('#wCareFrom').value; }
  if (st === 'units' && $('#wVax')) W.vax = $('#wVax').value;
  if (st === 'data') W.tour = $('#wTour').checked;   // the place itself is set by tapping a card (data-wdata)
}
/** End of the wizard when adding another child: keep the data, apply age-based targets, show the new child. */
function finishAddKid(){
  S.profile = { ...S.profile, onboarded:true, whatsNew:'', joinedBy:W.joinedBy, contact:W.contact, expecting:!!W.expecting, dobApprox:!!W.dobApprox && !W.expecting, care: W.care.kind && W.care.kind !== 'home' ? (({ grid, ...c }) => c)(W.care) : null, name:W.name, dob:W.dob, sex:W.sex, path:W.path, units:W.units, feeding:W.feeding, modules:{ ...W.modules } };
  S.report.childLabel = W.name || S.report.childLabel;
  const b = bandFor(ageDays());
  if (b?.ww && mod('schedule')) applyBand(b); else if (b) S.profile.bandAck = b.id;
  if (!mod('visits')) S.templates = S.templates.filter(t => !['early-visit', 'late-visit'].includes(t.id));
  ensureLibTemplates();
  W.done = true; W = null; S.kidView = 'one'; storeActiveKid(); saveSettings(); closeModals(); reingest();
  toast(L(`${kidName(kidIdx())} added — log rows for them with “${kidName(kidIdx())}” in the Child column`, `${kidName(kidIdx())} ajouté — indiquez « ${kidName(kidIdx())} » dans la colonne Child pour ses lignes`));
}
function finishWizard(){
  if (W.careOnly) { wizardCollect(); S.profile = { ...S.profile, care: W.care.kind && W.care.kind !== 'home' ? (({ grid, ...c }) => c)(W.care) : null }; W = null; saveSettings(); closeModals(); analyze(); renderAll(); renderSettings?.(); toast(L('Daycare days saved ✓', 'Jours de garderie enregistrés ✓')); return; }
  if (!W.pathLocked) W.path = wizPathFromAnswers();
  if (!W.modTouched || !S.v15?.existing) MODULES.forEach(([k]) => { if (W.modules[k] === undefined) W.modules[k] = false; });   // every tile was on the screen: setup answered them all, so no “ready for…?” offers right after
  if (W.expecting && !W.joinedBy) W.joinedBy = 'birth';   // a due date: born to us, unless they said otherwise
  if (W.addKid) return finishAddKid();
  if (W.vax) S.vaxSchedule = W.vax;
  const prevPath = S.profile.path, first = W.first;
  const wasTrial = !!S.profile.trial;
  S.profile = { ...S.profile, onboarded:true, trial:false, demoTour:false, whatsNew:'', joinedBy:W.joinedBy, contact:W.contact, expecting:!!W.expecting, dobApprox:!!W.dobApprox && !W.expecting, care: W.care.kind && W.care.kind !== 'home' ? (({ grid, ...c }) => c)(W.care) : null, name:W.name, dob:W.dob, sex:W.sex, path:W.path, units:W.units, feeding:W.feeding, modules:{ ...W.modules } };
  // 2.9.5: no auto title from the child's name: CribSheets is the header; a subtitle is optional (Settings)
  if (W.name && !S.report.childLabel) S.report.childLabel = W.name;
  const b = bandFor(ageDays());
  if (b?.ww && mod('schedule') && first && (!STORED_SETTINGS || wasTrial)) applyBand(b);     // brand-new users: start from age-appropriate targets
  else if (b) S.profile.bandAck = (first && !b.ww) || !mod('schedule') ? b.id : (S.profile.bandAck === b.id ? b.id : 'review');   // existing users get a "review suggestions" notice instead of silent changes
  if (first && !STORED_SETTINGS && !mod('visits')) S.templates = S.templates.filter(t => !['early-visit', 'late-visit'].includes(t.id));   // visit days only on the placement path
  ensureLibTemplates();
  saveSettings(); FOOD_DICT = null;
  closeModals();
  const go = W.data, tour = W.tour;
  if (go === 'demo') loadDemo(PATHS[W.path]?.demo);
  else if (go === 'empty') { lsSet(LS_CACHE, null); ingest({ headers: HEADERS, records: [] }, 'local', 'No data yet'); }
  else { analyze(); renderAll(); }
  if (go === 'keep' && DATA.events?.length) S.v15 = { ...S.v15, existing: true };   // V15 §3: a log with entries is an existing household
  if (first && !S.v15?.existing && !S.v15?.setupAt) { S.v15 = { ...S.v15, setupAt: isoOf(todayIdx()) }; saveSettings(); }   // the Getting started card's 7 days
  if (go === 'csv') $('#csvInput').click();
  if (go === 'phone' && typeof gsConnect === 'function') { gsConnect(GS_LOCAL).then(ok => { if (ok) toast(L('Your log lives on this phone ✓', 'Votre journal est sur ce téléphone ✓')); if (tour) setTimeout(() => S.v15?.existing ? startTour() : startQuickLook(), 250); }).catch(e => toast(String(e.message || e), true)); }
  else if (go === 'sheet') openSettings(IS_NATIVE ? 'source' : 'guide');
  else if (tour) setTimeout(() => S.v15?.existing ? startTour() : startQuickLook(), 250);   // V15: new households get the 1-minute look; the full tour is in More
  if (prevPath && prevPath !== W.path) toast('Feature set updated for ' + PATHS[W.path].label);
}


/* ── 3.8.0: the welcome page's two ways in, and the “exploring” bar ── */
const WMIN = ['schedule', 'diapers', 'growth', 'health', 'quicklog', 'reminders'];   // “just the basics”
document.addEventListener('click', e => {
  const dm = e.target.closest('#wDemo [data-demo]');
  if (dm && W) { W.demoPath = dm.dataset.demo; $$('#wDemo [data-demo]').forEach(b => b.classList.toggle('on', b === dm)); return; }
  if (e.target.closest('#wSetupGo') && W) { W.step = 1; W.data = IS_NATIVE ? 'phone' : 'empty'; renderWizard(); return; }
  if (e.target.closest('#wTourGo') && W) {   // explore: a profile on that path, example data, the tour; set up later from the bar
    const p = W.demoPath || 'routine', tour = p === 'tour', path = tour ? 'placement' : p;   // Everything: the placement path with every feature on
    S.profile = { ...S.profile, onboarded:true, trial:true, path, demoTour: tour, modules: tour ? Object.fromEntries(MODULES.map(([k]) => [k, true])) : { ...ALL_ON, ...PATHS[p].modules } };
    saveSettings(); W = null; closeModals(); loadDemo(tour ? 'tour' : PATHS[p].demo); setTimeout(startTour, 200); return; }
  const wm = e.target.closest('[data-wmods]');
  if (wm && W) { const k = wm.dataset.wmods, rec = wizSuggested();
    MODULES.forEach(([m]) => { W.modules[m] = k === 'all' ? true : k === 'rec' ? !!rec[m] : WMIN.includes(m) || m === 'quicklog'; });
    W.modTouched = k !== 'rec'; renderWizard(); return; }
  if (e.target.closest('[data-trialsetup]')) { openWizard({ noWelcome: true }); return; }
  if (e.target.closest('[data-trialtour]')) { startTour(); return; }
});
/** While exploring with example data: a thin bar to set up for real, or take the tour again. */
function trialBarSync(){
  const on = !!S.profile?.trial && DATA.source === 'demo' && !TOUR && !viewOnly();
  let b = $('#trialBar');
  if (!on) { b?.remove(); document.body.classList.remove('trial'); return; }
  if (!b) { b = document.createElement('div'); b.id = 'trialBar'; $('main')?.insertAdjacentElement('afterbegin', b) || document.body.prepend(b); }
  b.innerHTML = `<span>🎈 ${L('You’re exploring example data.', 'Vous explorez des données d’exemple.')}</span><span class="grow"></span><button type="button" class="btn sm ghost" data-trialtour>${L('Tour', 'Visite')}</button><button type="button" class="btn sm primary" data-trialsetup>👶 ${L('Set up for your child', 'Configurer pour votre enfant')}</button>`;
  document.body.classList.add('trial');
}
{ const base = renderAll; renderAll = function(){ const r = base.apply(this, arguments); try { trialBarSync(); } catch {} return r; }; }
{ const base = endTour; endTour = function(){ const r = base.apply(this, arguments); trialBarSync(); return r; }; }

/** First guess for the province, from the phone's time zone (and French for Toronto/Montréal); always shown to confirm. */
function vaxGuess(){
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  const z = { 'America/Vancouver': 'bc', 'America/Edmonton': 'ab', 'America/Regina': 'sk', 'America/Swift_Current': 'sk', 'America/Winnipeg': 'mb',
    'America/Moncton': 'nb', 'America/Halifax': 'ns', 'America/Glace_Bay': 'ns', 'America/St_Johns': 'nl', 'America/Goose_Bay': 'nl' }[tz];
  return z || (FRL() || tz === 'America/Montreal' ? 'qc' : 'on');
}
