/* ── Setup wizard ── */
let W = null;
const WIZ_STEPS = ['welcome', 'child', 'path', 'units', 'features', 'data'];
/* 3.8.0: a brand-new visitor starts on a welcome page: take the tour with example data, or set up for your child */
const wizSteps = () => W?.addKid ? WIZ_STEPS.slice(1, 5) : W?.welcome ? WIZ_STEPS : WIZ_STEPS.slice(1);
function openWizard(opts = {}){
  const P = S.profile;
  W = { addKid: !!opts.addKid, prevKid: opts.prevKid, step:0, name:P.name, dob:P.dob, sex:P.sex, path:P.path || '', units:P.units || 'imperial', feeding:P.feeding || 'mixed', modules:{ ...ALL_ON, ...P.modules },
        data: P.trial ? 'empty' : DATA.source === 'demo' ? 'demo' : 'keep', tour: !P.trial, first: !P.onboarded || !!P.trial, welcome: !P.onboarded && !opts.addKid && !opts.noWelcome, demoPath: 'routine', vax: S.vaxSchedule || (STORED_SETTINGS ? 'qc' : vaxGuess()) };
  renderWizard(); openModal('mWizard');
}
function renderWizard(){
  const st = wizSteps()[W.step], last = W.step === wizSteps().length - 1;
  $('#mWizard .wiz-f').style.display = st === 'welcome' ? 'none' : ''; $('#wizDots').style.visibility = st === 'welcome' ? 'hidden' : '';
  $('#wizSkip').textContent = W.addKid ? L('Cancel', 'Annuler') : L('Skip setup', 'Passer');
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
    h = `<div class="welcome"><div class="field" style="margin-bottom:6px">Language / Langue<div class="seg" id="wLang"><button data-lang="en" class="${FRL() ? '' : 'on'}">English</button><button data-lang="fr" class="${FRL() ? 'on' : ''}">Français</button></div></div>
      <div class="wl-hero"><span class="wl-logo" aria-hidden="true">{{BRAND_MARK:wz}}</span><h2>${L(`Welcome to ${APP_NAME}`, `Bienvenue dans ${APP_NAME}`)}</h2><p class="muted">${L('A calm log of your baby’s days: tap to log, and see routines, patterns and progress at a glance. Private: your data stays on your devices and in your own Google Sheet.', 'Un journal calme des journées de votre bébé : un toucher pour noter, et routines, tendances et progrès d’un coup d’œil. Privé : vos données restent sur vos appareils et dans votre propre Google Sheet.')}</p></div>
      <div class="wl-go">
        <div class="wl-card main"><b>👶 ${L('Set up for your child', 'Configurer pour votre enfant')}</b><span class="muted">${L('About a minute: name and age, how they joined the family, units, and the features you want. Everything can be changed later.', 'Environ une minute : nom et âge, comment l’enfant est arrivé, unités, et les fonctions voulues. Tout se change plus tard.')}</span>
          <button type="button" class="btn primary" id="wSetupGo">${L('Set up', 'Configurer')} →</button></div>
        <div class="wl-card"><b>🎈 ${L('Take the tour', 'Faire la visite')}</b><span class="muted">${L('Explore with example data first. Nothing is saved; set up for your child whenever you’re ready.', 'Explorez d’abord avec des données d’exemple. Rien n’est enregistré; configurez pour votre enfant quand vous voulez.')}</span>
          <div class="seg wrapseg" id="wDemo">${[['birth', '👶', L('Newborn', 'Nouveau-né')], ['routine', '🗓️', L('6 months +', '6 mois +')], ['placement', '🏡', L('Adoption / foster', 'Adoption / accueil')]].map(([k, ic, l]) => `<button data-demo="${k}" class="${W.demoPath === k ? 'on' : ''}">${ic} ${l}</button>`).join('')}</div>
          <button type="button" class="btn" id="wTourGo">${L('Start the tour', 'Commencer la visite')} →</button></div>
      </div>
      <h4 class="wl-h">${L('What you can track', 'Ce que vous pouvez suivre')}</h4>
      <div class="wl-feats">${F.map(([ic, en, ed, fr, fd]) => `<div class="wl-f"><span class="ic">${ic}</span><span><b>${L(en, fr)}</b><small>${L(ed, fd)}</small></span></div>`).join('')}</div>
    </div>`;
  }
  else if (st === 'child') h = `${W.addKid ? `<h3>${L('Add a child', 'Ajouter un enfant')}</h3><p class="muted">${L('Their own profile, targets and schedule. Your existing data stays as it is.', 'Son propre profil, ses cibles et son horaire. Vos données actuelles ne changent pas.')}</p>` : ''}<h3 ${W.addKid ? 'hidden' : ''}>${L(`Welcome to ${APP_NAME} 👋`, `Bienvenue dans ${APP_NAME} 👋`)}</h3><p class="muted" ${W.addKid ? 'hidden' : ''}><b>${APP_TAGLINE()}.</b> ${L('A few questions so it shows what matters for your family. Everything stays in this browser and can be changed later in Settings.', 'Quelques questions pour qu’il montre ce qui compte pour votre famille. Tout reste dans ce navigateur et peut être changé plus tard dans les Réglages.')}</p>
    ${W.addKid ? '' : `<div class="field" style="margin-bottom:8px">Language / Langue<div class="seg" id="wLang"><button data-lang="en" class="${FRL() ? '' : 'on'}">English</button><button data-lang="fr" class="${FRL() ? 'on' : ''}">Français</button></div></div>`}
    <div class="fgrid" style="grid-template-columns:1fr 1fr">
      <label class="field">Child's name or initials<input type="text" id="wName" value="${esc(W.name)}" placeholder="e.g. Leo or L.M."></label>
      <label class="field">Date of birth <span class="faint">(or due date)</span><input type="date" id="wDob" value="${esc(W.dob)}"></label>
      <label class="field">Sex <span class="faint">(optional — used for growth curves)</span><select id="wSex"><option value="">Prefer not to say</option><option value="f" ${W.sex === 'f' ? 'selected' : ''}>Girl</option><option value="m" ${W.sex === 'm' ? 'selected' : ''}>Boy</option></select></label>
    </div>${W.dob ? `<p class="hint">${ageLabel(todayIdx() - parseDate(W.dob))}${bandFor(todayIdx() - parseDate(W.dob)) ? ' · ' + bandFor(todayIdx() - parseDate(W.dob)).label : ''}</p>` : ''}${W.addKid ? '' : `<p class="hint">${L('Tracking more than one child? Set up the first one here, then add the others in Settings → Child & features.', 'Vous suivez plus d’un enfant? Configurez le premier ici, puis ajoutez les autres dans Paramètres → Enfant et fonctions.')}</p>`}`;
  else if (st === 'path') h = `<h3>How did your little one join the family?</h3><p class="muted">This decides which features are switched on. You can change any of them on the next steps or later.</p>
    <div class="paths">${Object.entries(PATHS).map(([k, p]) => `<button class="pathcard ${W.path === k ? 'on' : ''}" data-path="${k}"><span class="pi">${p.icon}</span><b>${p.label}</b><span class="muted">${p.blurb}</span></button>`).join('')}</div>
    ${!W.path ? '<p class="hint">Pick one to continue.</p>' : ''}`;
  else if (st === 'units') h = `<h3>Units &amp; feeding</h3>
    <div class="fgrid" style="grid-template-columns:1fr 1fr">
      <div class="field">Units<div class="seg" id="wUnits"><button data-u="imperial" class="${W.units === 'imperial' ? 'on' : ''}">oz · lb · in · °F</button><button data-u="metric" class="${W.units === 'metric' ? 'on' : ''}">ml · kg · cm · °C</button></div></div>
      <div class="field">Feeding right now<div class="seg wrapseg" id="wFeed">${[['breast','Breast'],['formula','Formula'],['mixed','Mixed'],['solids','Solids too']].map(([k, l]) => `<button data-f="${k}" class="${W.feeding === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    </div><p class="hint">Milk amounts are shown in your units everywhere; a Sheet column named <span class="mono">Milk (ml)</span> is read as ml automatically.</p>
    ${W.addKid ? '' : `<label class="field" style="margin-top:10px">${L('Vaccine schedule (where you live)', 'Calendrier de vaccination (où vous habitez)')}<select id="wVax">${vaxOptions(W.vax)}</select><span class="faint">${L('Reminds you when the next vaccines are due and what to watch for after. Other places: choose the last option and log Vaccine rows as they happen.', 'Vous rappelle les prochains vaccins et quoi surveiller après. Ailleurs : choisissez la dernière option et notez les vaccins au fur et à mesure.')}</span></label>`}`;
  else if (st === 'features') h = `<h3>Features</h3><p class="muted">Pre-selected for <b>${esc(PATHS[W.path]?.label || '')}</b>. Untick anything you don't need — hidden features keep their data and come back when re-enabled.</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0 2px"><button type="button" class="btn sm" data-wmods="rec">✨ ${L('Recommended', 'Recommandé')}</button><button type="button" class="btn sm" data-wmods="all">☑️ ${L('Everything', 'Tout')}</button><button type="button" class="btn sm" data-wmods="min">◻️ ${L('Just the basics', 'L’essentiel')}</button></div>
    ${MOD_GROUPS.map(([en, fr, keys]) => `<h4 style="margin:12px 0 4px">${L(en, fr)}</h4><div class="modlist">${MODULES.filter(([k]) => keys.includes(k)).map(([k, l, d]) => `<label class="modrow"><input type="checkbox" data-m="${k}" ${W.modules[k] ? 'checked' : ''}><span><b>${l}</b><span class="muted">${d}</span></span></label>`).join('')}</div>`).join('')}`;
  else if (st === 'data') {
    const hasData = DATA.source !== 'demo' && DATA.events.length;
    const opt = (k, t, d) => `<label class="modrow"><input type="radio" name="wData" value="${k}" ${W.data === k ? 'checked' : ''}><span><b>${t}</b><span class="muted">${d}</span></span></label>`;
    h = `<h3>Your data</h3><div class="modlist">
      ${hasData ? opt('keep', 'Keep my current data', `${DATA.events.length} events from ${esc(DATA.label)}`) : ''}
      ${opt('demo', 'Explore with example data first', PATHS[W.path]?.demo === 'newborn' ? 'A fictional newborn’s first four weeks' : PATHS[W.path]?.demo === 'placement' ? 'Three fictional weeks with visits and handovers' : 'Three fictional weeks of naps, meals and outings')}
      ${opt('sheet', 'Connect a Google Sheet', 'Copy our ready-made template Sheet, then about 10 minutes with the setup guide, <b>on a computer</b> (one step happens in Google’s script editor, which doesn’t work well on a phone). Live sync for all caregivers; Quick Log writes to the Sheet')}
      ${opt('csv', 'Import a CSV file', 'One-off import of a Daily Log export')}
      ${opt('empty', 'Start empty', 'Log with Quick Log on this device; connect a Sheet any time')}
    </div><label class="switch" style="margin-top:12px"><input type="checkbox" id="wTour" ${W.tour ? 'checked' : ''}> Show me a guided tour when I finish</label>`;
  }
  $('#wizBody').innerHTML = h;
  $('#wizBack').disabled = W.step === 0;
  $('#wizNext').textContent = last ? L('Start cribsheeting', 'C’est parti') : L('Next', 'Suivant');
  $('#wizNext').disabled = st === 'path' && !W.path;
}
function wizardCollect(){
  const st = wizSteps()[W.step];
  if (st === 'child') { W.name = $('#wName').value.trim(); W.dob = $('#wDob').value; W.sex = $('#wSex').value; }
  if (st === 'features') $$('#wizBody [data-m]').forEach(c => W.modules[c.dataset.m] = c.checked);
  if (st === 'units' && $('#wVax')) W.vax = $('#wVax').value;
  if (st === 'data') { W.data = $('#wizBody input[name=wData]:checked')?.value || 'demo'; W.tour = $('#wTour').checked; }
}
/** End of the wizard when adding another child: keep the data, apply age-based targets, show the new child. */
function finishAddKid(){
  S.profile = { ...S.profile, onboarded:true, whatsNew:'', name:W.name, dob:W.dob, sex:W.sex, path:W.path, units:W.units, feeding:W.feeding, modules:{ ...W.modules } };
  S.report.childLabel = W.name || S.report.childLabel;
  const b = bandFor(ageDays());
  if (b?.ww && mod('schedule')) applyBand(b); else if (b) S.profile.bandAck = b.id;
  if (!mod('visits')) S.templates = S.templates.filter(t => !['early-visit', 'late-visit'].includes(t.id));
  ensureLibTemplates();
  W.done = true; W = null; S.kidView = 'one'; storeActiveKid(); saveSettings(); closeModals(); reingest();
  toast(L(`${kidName(kidIdx())} added — log rows for them with “${kidName(kidIdx())}” in the Child column`, `${kidName(kidIdx())} ajouté — indiquez « ${kidName(kidIdx())} » dans la colonne Child pour ses lignes`));
}
function finishWizard(){
  if (W.addKid) return finishAddKid();
  if (W.vax) S.vaxSchedule = W.vax;
  const prevPath = S.profile.path, first = W.first;
  const wasTrial = !!S.profile.trial;
  S.profile = { ...S.profile, onboarded:true, trial:false, whatsNew:'', name:W.name, dob:W.dob, sex:W.sex, path:W.path, units:W.units, feeding:W.feeding, modules:{ ...W.modules } };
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
  if (go === 'csv') $('#csvInput').click();
  if (go === 'sheet') openSettings('guide');
  else if (tour) setTimeout(startTour, 250);
  if (prevPath && prevPath !== W.path) toast('Feature set updated for ' + PATHS[W.path].label);
}


/* ── 3.8.0: the welcome page's two ways in, and the “exploring” bar ── */
const WMIN = ['schedule', 'diapers', 'growth', 'health', 'quicklog', 'reminders'];   // “just the basics”
document.addEventListener('click', e => {
  const dm = e.target.closest('#wDemo [data-demo]');
  if (dm && W) { W.demoPath = dm.dataset.demo; $$('#wDemo [data-demo]').forEach(b => b.classList.toggle('on', b === dm)); return; }
  if (e.target.closest('#wSetupGo') && W) { W.step = 1; W.data = 'empty'; renderWizard(); return; }
  if (e.target.closest('#wTourGo') && W) {   // explore: a profile on that path, example data, the tour; set up later from the bar
    const p = W.demoPath || 'routine';
    S.profile = { ...S.profile, onboarded:true, trial:true, path:p, modules:{ ...ALL_ON, ...PATHS[p].modules } };
    saveSettings(); W = null; closeModals(); loadDemo(PATHS[p].demo); setTimeout(startTour, 200); return; }
  const wm = e.target.closest('[data-wmods]');
  if (wm && W) { const k = wm.dataset.wmods, rec = { ...ALL_ON, ...PATHS[W.path]?.modules };
    $$('#wizBody [data-m]').forEach(c => { c.checked = k === 'all' ? true : k === 'rec' ? !!rec[c.dataset.m] : WMIN.includes(c.dataset.m); }); return; }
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
