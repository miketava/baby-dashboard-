function renderSettings(){
  $$('#setNav button').forEach(b => b.classList.toggle('on', b.dataset.p === setPane));
  let h = '';
  if (setPane === 'profile') h = profilePaneHTML();
  else if (setPane === 'source') {
    const loc = QUEUE.filter(q => q.status === 'local').length, pend = QUEUE.filter(q => q.status === 'pending').length;
    h = `
    <h4>Google Sheet (live sync + Quick Log)</h4>
    <div class="fgrid" style="grid-template-columns:1fr">
      <label class="field">Apps Script Web App URL<input type="url" data-set="endpoint" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.endpoint)}"></label>
      <label class="field">${L('Secret', 'Secret')}<input type="password" data-set="token" placeholder="${esc(L('Created automatically when you connect', 'Créé automatiquement à la connexion'))}" value="${esc(S.token)}" autocomplete="off"><span class="faint">${L('Leave blank for a new script. Other phones get it with “Connect another phone”.', 'Laissez vide pour un nouveau script. Les autres téléphones le reçoivent avec « Relier un autre téléphone ».')}</span></label>
    </div>
    <div class="row wrap" style="margin-top:10px"><button class="btn primary" data-act="sync">Save &amp; sync now</button><button class="btn" data-pane="guide">Setup guide →</button></div>
    <div class="fgrid" style="margin-top:14px">
      <label class="field">Auto-refresh<select data-set="autoRefreshMin" data-num>${[0,5,15,30,60].map(v => `<option value="${v}" ${+S.autoRefreshMin === v ? 'selected' : ''}>${v ? 'Every ' + v + ' min' : 'Off'}</option>`).join('')}</select></label>
    </div>
    <p class="hint">Your Sheet stays private: only someone with both the URL and the secret can read or write it. Nothing is sent anywhere except your own Apps Script.</p>
    ${QUEUE.length ? `<h4>Quick-log entries not in the Sheet</h4>
      <p>${loc ? `<b>${loc}</b> saved on this device only` : ''}${loc && pend ? ' · ' : ''}${pend ? `<b>${pend}</b> waiting to retry` : ''}.</p>
      <div class="row wrap">${S.endpoint ? `<button class="btn primary" data-act="sendLocal">Send ${QUEUE.length} to Sheet</button>` : ''}<button class="btn" data-act="exportQueue">Download as CSV</button><button class="btn danger" data-act="clearQueue">Discard</button></div>` : ''}
    ${connectPaneHTML()}
    ${cfgStatusHTML()}
    <h4>Offline / one-off data</h4>
    <div class="row wrap"><button class="btn" data-act="csv">Import Daily Log CSV…</button><button class="btn" data-act="demo">Load demo week</button><button class="btn" data-act="daysumImport">📥 ${L('Import day summaries (Google Keep)…', 'Importer des résumés du jour (Google Keep)…')}</button>
      ${chk('cacheData','Keep last data on this device for offline viewing')}</div>
    <p class="hint">Tip: you can also drag a CSV file anywhere onto the page. In Google Sheets use File → Download → CSV on the Daily Log tab.</p>
    <h4>Currently showing</h4><p>${esc(DATA.source === 'demo' ? 'Built-in demo data' : DATA.label)} · ${DATA.events.length} events · ${DAYS.size} days${DATA.source !== 'demo' ? ' · synced ' + new Date(DATA.synced).toLocaleString(LOC()) : ''}</p>`;
  }
  else if (setPane === 'guide') h = `
    <h4>${L('Connect your Google Sheet in ~10 minutes', 'Reliez votre feuille Google en ~10 minutes')}</h4>
    <p class="callout info" style="margin:0 0 8px">💻 ${L('<b>Do steps 1–4 on a computer.</b> Step 2 happens in Google’s script editor, which is very hard to use on a phone. Open this dashboard on the computer too (same address) to follow along; the phones connect at the end with a link.', '<b>Faites les étapes 1 à 4 sur un ordinateur.</b> L’étape 2 se fait dans l’éditeur de scripts de Google, presque impossible à utiliser sur un téléphone. Ouvrez aussi ce tableau de bord sur l’ordinateur (même adresse) pour suivre; les téléphones se relient à la fin avec un lien.')}</p>
    <ol class="steps">
      <li>${L('<b>Make your own copy of the template Sheet</b> (it lands in your Google Drive, private to you; rename it if you like):', '<b>Faites votre copie de la feuille modèle</b> (elle arrive dans votre Google Drive, privée; renommez-la au besoin) :')}
        <div class="row wrap" style="margin:6px 0"><a class="btn primary" href="${TEMPLATE_SHEET_URL}" target="_blank" rel="noopener" style="text-decoration:none">📄 ${L('Copy the template Sheet', 'Copier la feuille modèle')}</a></div>
        <span class="faint">${L('Using a Sheet you already have? It needs a tab named <b>Daily Log</b> with headers <span class="mono">Date, Start Time, End Time, Duration (min), Category, Milk (oz), Notes</span> and (optional) <span class="mono">Water (ml), Tags, Outcome / Rating</span>.', 'Vous avez déjà une feuille ? Il lui faut un onglet <b>Daily Log</b> avec les en-têtes <span class="mono">Date, Start Time, End Time, Duration (min), Category, Milk (oz), Notes</span> et (facultatif) <span class="mono">Water (ml), Tags, Outcome / Rating</span>.')}</span></li>
      <li>${L('In your copy, go to <b>Extensions → Apps Script</b>. Delete everything in <span class="mono">Code.gs</span> (even if a script is already there: this gets you the latest), tap <b>Copy script</b> below, paste, and Save (💾). There’s nothing to edit in it.', 'Dans votre copie, allez dans <b>Extensions → Apps Script</b>. Effacez tout le contenu de <span class="mono">Code.gs</span> (même s’il y a déjà un script : vous aurez la dernière version), touchez <b>Copier le script</b> ci-dessous, collez, puis Enregistrez (💾). Rien à y modifier.')}</li>
      <li>${L('<b>Deploy → New deployment</b> → gear → <b>Web app</b>; <b>Execute as: Me</b>, <b>Who has access: Anyone</b>; Deploy, and approve the permissions (Google warns that the app isn’t verified: <b>Advanced → Go to … (unsafe)</b>; it’s your own script).', '<b>Déployer → Nouveau déploiement</b> → engrenage → <b>Application Web</b> ; <b>Exécuter en tant que : moi</b>, <b>Qui a accès : tout le monde</b> ; Déployer, et autorisez (Google prévient que l’app n’est pas validée : <b>Paramètres avancés → Accéder à … (non sécurisé)</b> ; c’est votre propre script).')}</li>
      <li>${L('Copy the <b>Web app URL</b> (ends in <span class="mono">/exec</span>) into <b>Data source</b> and tap <b>Save &amp; sync</b>. That’s it: this phone creates a private secret and stores it in the script (Apps Script → ⚙ Project Settings → Script properties).', 'Copiez l’<b>URL de l’application Web</b> (finit par <span class="mono">/exec</span>) dans <b>Source de données</b> et touchez <b>Enregistrer et synchroniser</b>. C’est tout : ce téléphone crée un secret privé et le garde dans le script (Apps Script → ⚙ Paramètres du projet → Propriétés du script).')}</li>
      <li>${L('<b>Phones:</b> on the computer, Data source → <b>Connect another phone</b>, and send the link to each phone privately. On Android, opening it connects the phone. <b>iPhone:</b> first add the dashboard to the Home Screen (Safari → Share → Add to Home Screen) and open it from that icon; then copy the link and paste it in <b>Data source → Got a connect link?</b> (an iPhone Home Screen app doesn’t share anything with Safari, so tapping the link would only connect Safari).', '<b>Téléphones :</b> sur l’ordinateur, Source de données → <b>Relier un autre téléphone</b>, et envoyez le lien à chaque téléphone en privé. Sur Android, l’ouvrir relie le téléphone. <b>iPhone :</b> ajoutez d’abord le tableau de bord à l’écran d’accueil (Safari → Partager → Sur l’écran d’accueil) et ouvrez-le depuis cette icône; puis copiez le lien et collez-le dans <b>Source de données → Vous avez un lien de connexion ?</b> (une app d’écran d’accueil iPhone ne partage rien avec Safari : toucher le lien ne relierait que Safari).')}</li>
      <li>${L('<b>Timestamps (recommended):</b> in the Apps Script toolbar choose <span class="mono">markExistingRows</span> and click ▸ <b>Run</b> once. It adds a <b>Logged At</b> column, labels existing rows “before tracking”, and from then on every new row is stamped with the time it was entered.', '<b>Horodatage (recommandé) :</b> dans la barre d’Apps Script, choisissez <span class="mono">markExistingRows</span> et cliquez ▸ <b>Exécuter</b> une fois. Une colonne <b>Logged At</b> est ajoutée, les lignes existantes sont marquées « avant le suivi », et chaque nouvelle ligne reçoit l’heure de sa saisie.')}</li>
    </ol>
    <p class="hint">${L('<b>Updating later:</b> Copy script, paste it over everything in Code.gs, Save, then Deploy → Manage deployments → ✏️ → Version: <b>New version</b> → Deploy (same URL). Your secret and viewer keys are kept: they aren’t in the code.', '<b>Mettre à jour plus tard :</b> Copier le script, collez-le à la place de tout le contenu de Code.gs, Enregistrez, puis Déployer → Gérer les déploiements → ✏️ → Version : <b>Nouvelle version</b> → Déployer (même URL). Votre secret et vos clés lecteur sont conservés : ils ne sont pas dans le code.')}</p>
    <p class="hint">If another tool (e.g. Gemini) turns your written notes into rows, have it fill an optional <b>Noted At</b> column with the time the note was written; reports then show those entries as transcribed from contemporaneous notes rather than as late entries.</p>
    <div class="row sp"><b>Apps Script (Code.gs)</b><button class="btn sm" data-act="copyScript">${L('Copy script', 'Copier le script')}</button></div>
    <pre class="code" id="scriptCode">${esc(APPS_SCRIPT)}</pre>
    <p class="hint"><b>doGet</b> reads the tab; <b>doPost</b> appends a row (or fills in End Time on the latest open row of that category, for “End Nap”). Both check the secret. “Anyone” means anyone <i>with the link and the secret</i>. If you add new columns later, the dashboard picks them up automatically.</p>
    <p class="hint">Want phone reminders even when the dashboard is closed? See <a href="#" data-pane="notify">Reminders → Phone push</a>.</p>`;
  else if (setPane === 'notify') {
    const perm = !('Notification' in window) ? 'not supported in this browser' : Notification.permission;
    h = `<h4>In-browser reminders (while this tab is open)</h4>
      <div class="row wrap" style="gap:16px">${chk('reminders.enabled','Enable tab reminders')}${chk('reminders.chime','Soft chime')}</div>
      <div class="fgrid" style="margin-top:10px">${numField('reminders.lead','Minutes before',5)}<label class="field">${L('Vaccine schedule', 'Calendrier de vaccination')}<select data-set="vaxSchedule"><option value="qc" ${(S.vaxSchedule || 'qc') === 'qc' ? 'selected' : ''}>${L('Québec (PIQ)', 'Québec (PIQ)')}</option><option value="on" ${S.vaxSchedule === 'on' ? 'selected' : ''}>Ontario</option><option value="off" ${S.vaxSchedule === 'off' ? 'selected' : ''}>${L('Off', 'Désactivé')}</option></select></label>${mod('checkins') ? `<label class="field">${L('End-of-day check-in reminder', 'Rappel du bilan de fin de journée')}<input type="time" data-set="checkinAt" value="${esc(S.checkinAt || '19:30')}"></label>` : ''}</div>
      <div class="row wrap" style="gap:16px;margin-top:10px">${chk('reminders.naps','Naps &amp; bedtime')}${chk('reminders.meals','Meals')}${chk('reminders.cutoff','Hard nap cutoff')}${chk('reminders.dynamic','Live “nap window opens” (from actual wake time)')}</div>
      ${mod('newborn') ? `<div class="fgrid" style="margin-top:10px">${numField('reminders.feedEvery','Feed reminder: minutes after a feed starts (0 = off)',15,'e.g. 150 = remind 2½ h after each feed began')}</div>` : ''}
      <div class="row wrap" style="margin-top:10px"><button class="btn" data-act="testRem">Send a test reminder</button><span class="muted">Notification permission: <b>${esc(perm)}</b></span></div>
      <p class="hint">Uses today's active template (auto-selected from today's rows, or your override in the Today banner). System notifications need the page served over https (GitHub Pages, Netlify) or localhost; otherwise reminders appear as in-page alerts with the chime. Desktop and Android Chrome work well; iOS Safari only notifies for pages added to the Home Screen.</p>
      <h4>${L('Phone push (works when the phone is locked)', 'Notifications sur le téléphone (même verrouillé)')}</h4>
      <ol class="steps">
        <li>${L('Install the free <b>ntfy</b> app (Android / iPhone) on each caregiver’s phone.', 'Installez l’app gratuite <b>ntfy</b> (Android / iPhone) sur le téléphone de chaque personne.')}</li>
        <li>${L('Pick a long, private topic name below and <b>subscribe</b> to it in the app on every phone.', 'Choisissez ci-dessous un nom de sujet long et privé, et <b>abonnez-vous</b>-y dans l’app sur chaque téléphone.')}</li>
        <li>${L('In Apps Script (your Sheet → Extensions → Apps Script): <b>＋ → Script</b>, name it <span class="mono">Reminders</span>, paste the copied add-on there (next to <span class="mono">Code.gs</span>, not over it) and Save.', 'Dans Apps Script (votre feuille → Extensions → Apps Script) : <b>＋ → Script</b>, nommez-le <span class="mono">Reminders</span>, collez-y le module copié (à côté de <span class="mono">Code.gs</span>, pas par-dessus) et enregistrez.')}</li>
        <li>${L('Choose <span class="mono">installReminderTrigger</span> in the toolbar, click ▸ <b>Run</b> once and approve. A test message arrives on your phones. No new deployment is needed.', 'Choisissez <span class="mono">installReminderTrigger</span> dans la barre d’outils, cliquez ▸ <b>Exécuter</b> une fois et autorisez. Un message test arrive sur vos téléphones. Aucun nouveau déploiement n’est requis.')}</li>
      </ol>
      <div class="fgrid" style="grid-template-columns:1fr auto;align-items:end"><label class="field">ntfy topic<input type="text" data-set="ntfyTopic" value="${esc(S.ntfyTopic)}" placeholder="baby-routine-…"></label><button class="btn" data-act="genTopic">${L('Generate random', 'Générer')}</button></div>
      <div class="row sp" style="margin-top:10px"><b>${L('Reminders add-on (v2)', 'Module de rappels (v2)')}</b><button class="btn sm" data-act="copyNtfy">${L('Copy add-on', 'Copier le module')}</button></div>
      <pre class="code" id="ntfyCode">${esc(ntfySnippet())}</pre>
      <p class="hint">${L('Runs every 5 minutes on Google’s servers (well inside the free quota). It follows the same day as the dashboard (visit and appointment days from your calendar, today’s template if you changed it, bedtime routines on their nights), reminds you of medication doses (and again an hour later if not checked off), and stays quiet while she’s asleep. It reads your templates and medications from the Sheet’s Config and Medications tabs, so changes made here reach it without re-pasting. Needs Apps Script v1.5. In Apps Script, ▸ Run <span class="mono">previewReminders</span> to see today’s list. Anyone who knows the topic name can read the reminders, so keep it unguessable.', 'S’exécute toutes les 5 minutes sur les serveurs de Google (bien dans le quota gratuit). Il suit la même journée que le tableau de bord (jours de visite et de rendez-vous de votre agenda, modèle du jour si vous l’avez changé, routines du coucher selon les soirs), rappelle les doses de médicaments (et encore une heure plus tard si non cochées), et reste silencieux pendant qu’elle dort. Il lit vos modèles et médicaments dans les onglets Config et Medications de la feuille : vos changements l’atteignent sans recoller. Requiert l’Apps Script v1.5. Dans Apps Script, ▸ Exécuter <span class="mono">previewReminders</span> montre la liste du jour. Toute personne qui connaît le nom du sujet peut lire les rappels : gardez-le impossible à deviner.')}</p>${medSettingsHTML()}`;
  }
  else if (setPane === 'general') h = `
    <h4>${L('On this device', 'Sur cet appareil')}</h4>
    <div class="fgrid">
      <label class="field">${L('Who am I (first name)', 'Qui suis-je (prénom)')}<input type="text" id="meName" value="${esc(ME.name || '')}" placeholder="${esc(L('e.g. Mike', 'p. ex. Mike'))}" maxlength="24"></label>
    </div>
    <p class="hint">${L('Entries you add from this device are signed with this name (a “Logged By” column in the Sheet), shown small under each entry’s time. It stays on this device and isn’t included when you export the config, so each person sets their own.', 'Les entrées ajoutées depuis cet appareil sont signées de ce nom (colonne « Logged By » de la feuille), affiché en petit sous l’heure de chaque entrée. Il reste sur cet appareil et n’est pas inclus quand vous exportez la configuration : chaque personne règle le sien.')}</p>
    <h4>Display</h4>
    <div class="fgrid">
      <label class="field">Language / Langue<select id="langSel"><option value="en" ${S.lang !== 'fr' ? 'selected' : ''}>English</option><option value="fr" ${S.lang === 'fr' ? 'selected' : ''}>Français</option></select><span class="faint">${L('Whole app, reports included. Your own entries (notes, categories, template names) stay as you wrote them, and the Sheet always stores English column values.', 'Toute l’application, rapports compris. Vos propres entrées (notes, catégories, noms de modèles) restent telles que vous les avez écrites, et la feuille garde toujours les valeurs en anglais.')}</span></label>
      <label class="field">Subtitle (optional)<input type="text" data-set="title" value="${esc(S.title)}" placeholder="e.g. Maya's Routine"><span class="faint">Shown next to CribSheets on a computer, in the browser tab and on reports</span></label>
      <label class="field">Theme<select data-set="theme">${['auto','light','dark'].map(v => `<option ${S.theme === v ? 'selected' : ''} value="${v}">${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label>
    </div>
    <div style="margin-top:8px">${chk('swipeNav', L('Phones: swipe left / right to move between sections (Today → Timeline → … → Data) and between Settings pages', 'Téléphones : glisser à gauche / à droite pour passer d’une section à l’autre (Aujourd’hui → Chronologie → … → Données) et d’une page de Réglages à l’autre'))}</div>${storyTurnSetHTML()}${pplSetHTML()}
    ${viewOnly() ? '' : sleepMusicSettingsHTML()}
    <h4>🌐 ${L('Notes in the app’s language', 'Notes dans la langue de l’app')}</h4>
    <div>${chk('translateNotes', L('Translate notes written in the other language (English ⇄ French)', 'Traduire les notes écrites dans l’autre langue (anglais ⇄ français)'))}</div>
    <p class="hint">${trNoteStatus()}</p>${viewOnly() ? '' : trBackHTML()}
    <h4>🔒 ${L('Private notes', 'Notes privées')}</h4>
    ${viewOnly() ? '' : `<div>${privReady() ? chk('privateNotes', L('Add a “Private notes” field to Quick Log', 'Ajouter un champ « Notes privées » à l’Entrée rapide')) : `<label class="switch"><input type="checkbox" disabled> ${L('Add a “Private notes” field to Quick Log', 'Ajouter un champ « Notes privées » à l’Entrée rapide')}</label>`}</div>
    <p class="hint">${L('For things only the two of you should read. They go in their own <b>Private Notes</b> column in the Sheet and are never in reports, printouts, CSV exports, Copy for AI or anything a viewer key (e.g. a caseworker) receives: the Apps Script removes the column before anything leaves Google. They show with a 🔒 in the day details. Anyone with edit access to the Sheet itself can still see the column.', 'Pour ce que vous seuls devez lire. Elles vont dans leur propre colonne <b>Private Notes</b> de la feuille et ne sont jamais dans les rapports, impressions, exports CSV, Copier pour l’IA ni rien de ce que reçoit une clé lecteur (p. ex. une TS) : l’Apps Script retire la colonne avant que quoi que ce soit quitte Google. Elles s’affichent avec un 🔒 dans le détail des journées. Toute personne qui peut modifier la feuille elle-même voit quand même la colonne.')}${privReady() ? '' : ` <b>${L(`Needs Apps Script v1.8 or later; the script this dashboard is talking to reports <u>v${SCRIPT_SEEN || '?'}</u>. If you just redeployed, tap ↻ Refresh; if it still says v1.7, the web app deployment is still on the old version (Deploy → Manage deployments → ✏️ → Version: New version).`, `Nécessite l’Apps Script v1.8 ou plus; le script auquel ce tableau de bord parle indique <u>v${SCRIPT_SEEN || '?'}</u>. Si vous venez de redéployer, touchez ↻ Actualiser; s’il indique encore v1.7, le déploiement de l’application Web est resté sur l’ancienne version (Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version).`)}</b> <a href="#" data-pane="source">${L('Data source → Apps Script', 'Source de données → Apps Script')}</a>`}</p>`}
    <h4>Day logic</h4>
    <div class="fgrid">
      <label class="field">Day boundary<select data-set="dayBoundary" data-num><option value="360" ${+S.dayBoundary === 360 ? 'selected' : ''}>06:00 — night belongs to the evening before</option><option value="0" ${+S.dayBoundary === 0 ? 'selected' : ''}>00:00 — calendar date</option></select></label>
      ${timeField('targets.nightStart','Overnight window starts')}${timeField('targets.nightEnd','Overnight window ends')}
    </div>
    <p class="hint">With a 06:00 boundary, a 01:00 or 03:00 wake-up is attributed to the night that started the previous evening, so each row reads “day → the night after it”. The timeline grid always splits midnight-crossing events at 24:00 regardless.</p>
    <h4>Instant events (e.g. Milk with no end time)</h4>
    <div class="fgrid">
      <label class="field">Show as<select data-set="instantMode"><option value="marker" ${S.instantMode === 'marker' ? 'selected' : ''}>Dot markers</option><option value="block" ${S.instantMode === 'block' ? 'selected' : ''}>Short blocks</option></select></label>
      ${numField('instantWidth','Block width (min)',5)}
    </div>
    <p class="hint">Instant events never count toward duration totals. Sleep, visits and other span-type rows with a start but no end are shown as <b>in progress</b> if they began recently.</p>`;
  else if (setPane === 'targets') h = `
    <h4>Sleep</h4><div class="fgrid">${numField('targets.maxDaySleep','Max daytime sleep (min)',5)}${timeField('targets.napCutoff','Hard nap cutoff')}${timeField('targets.bedtime','Default bedtime target')}${numField('targets.splitNightMin','Split night = awake ≥ (min)',5)}</div>
    <h4>${L('Falling asleep', 'Endormissement')}</h4><p class="hint" style="margin-top:0">${L('Start times of naps and bedtime are when the routine starts (going up). When an entry has no “asleep at” time and no Awake / Restless stretch at its start, she’s counted asleep this many minutes later. Sleep amounts and wake windows use the asleep time; schedule targets keep using the start.', 'Les heures de début des siestes et du coucher sont le début de la routine. Sans heure d’endormissement ni période agitée au début, elle est comptée endormie ce nombre de minutes plus tard. Les durées de sommeil et fenêtres d’éveil utilisent l’heure d’endormissement; les cibles d’horaire gardent le début.')}</p><div class="fgrid">${numField('targets.settleNap', L('Naps: typical minutes to fall asleep', 'Siestes : minutes typiques pour s’endormir'), 1)}${numField('targets.settleNight', L('Bedtime: typical minutes to fall asleep', 'Coucher : minutes typiques pour s’endormir'), 1)}</div>
    <h4>Wake windows (minutes)</h4><div class="fgrid">${numField('targets.ww1','Wake → Nap 1',15,'default 180 (3h)')}${numField('targets.ww2','Nap 1 → Nap 2',15,'default 210 (3.5h)')}${numField('targets.wwFinal','Last nap → Bedtime',15,'default 240 (4h)')}${numField('targets.underTired','Under-tired if final window <',15,'default 210 (3.5h)')}${numField('targets.earlyWakeShift', L('Early wake-up: move Nap 1 by up to', 'Réveil hâtif : avancer la sieste 1 d’au plus'), 5, L('default 30 · 0 = keep template times. Applies when she wakes 20+ min before the template’s Wake.', 'défaut 30 · 0 = garder l’horaire du modèle. S’applique quand le réveil a lieu 20 min ou plus avant celui du modèle.'))}</div>
    <h4>Feeding</h4><div class="fgrid">${milkField('targets.milkMin','Milk minimum')}${milkField('targets.milkMax','Milk maximum')}${numField('targets.waterMl','Water target (ml/day, 0 = none)',10)}<label class="field">${L('Water amounts in Quick Log (ml)', 'Quantités d’eau dans l’ajout rapide (ml)')}<input type="text" data-set="targets.waterChips" value="${esc(T().waterChips || '')}" placeholder="10, 30, 60, 90, 120, 150"></label>${timeField('targets.lateDinner','Late dinner after')}</div>
    ${mod('diapers') ? `<h4>Diapers (per day — from your provider's guidance; 0 = no target)</h4><div class="fgrid">${numField('targets.wetMin','Wet diapers at least',1)}${numField('targets.dirtyMin','Dirty diapers at least',1)}</div>` : ''}
    <h4>Routine</h4><div class="fgrid">${numField('targets.bathMin','Bath every at least (nights)',1)}${numField('targets.bathMax','Bath every at most (nights)',1)}${timeField('targets.earlyVisitCutoff','Early-visit template if Visit starts by','default 09:30')}</div>
    <p class="hint">Templates can override max daytime sleep and the milk range (Schedule templates). Bedtime targets per day type also come from the templates.</p>`;
  else if (setPane === 'templates') {
    tplIdx = clamp(tplIdx, 0, S.templates.length - 1); const tp = S.templates[tplIdx]; tp.targets ||= {};
    h = `${apptPaneHTML()}${libPaneHTML()}<h4>${L('Your templates', 'Vos modèles')}</h4><div class="row wrap"><select id="tplSel">${S.templates.map((x,i) => `<option value="${i}" ${i === tplIdx ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <button class="btn sm" data-act="tplNew">＋ New</button><button class="btn sm" data-act="tplDup">Duplicate</button><button class="btn sm danger" data-act="tplDel" ${S.templates.length < 2 ? 'disabled' : ''}>Delete</button><button class="btn sm ghost" data-act="tplReset">Restore defaults</button></div>
      <h4>Edit “${esc(tp.name)}”</h4>
      <div class="fgrid"><label class="field">Name<input type="text" id="tplName" value="${esc(tp.name)}"></label>
        ${['maxDaySleep','milkMin','milkMax'].map(k => { const ml = k !== 'maxDaySleep'; return `<label class="field">${{ maxDaySleep:'Max day sleep (min)', milkMin:`Milk min (${MU()})`, milkMax:`Milk max (${MU()})` }[k]}<input type="number" step="${ml ? (metric() ? 10 : .5) : 5}" data-tt="${k}" ${ml ? 'data-milk' : ''} value="${esc(tp.targets[k] == null || tp.targets[k] === '' ? '' : ml ? toDisp(tp.targets[k]) : tp.targets[k])}" placeholder="global: ${ml ? toDisp(T()[k]) : T()[k]}"></label>`; }).join('')}</div>
      <table class="tpl-items" style="margin-top:10px"><thead><tr class="faint" style="font-size:12px"><td>Label</td><td style="width:130px">Type</td><td style="width:100px">Start</td><td style="width:100px">End (opt.)</td><td style="width:64px">Optional</td><td style="width:36px"></td></tr></thead><tbody>
      ${tp.items.map((it,i) => `<tr data-i="${i}"><td><input type="text" data-ti="label" value="${esc(it.label)}"></td><td><select data-ti="kind">${Object.keys(KIND_STYLE).map(k => `<option value="${k}" ${it.kind === k ? 'selected' : ''}>${KIND_STYLE[k].label}</option>`).join('')}</select></td><td><input type="time" data-ti="start" value="${esc(it.start)}"></td><td><input type="time" data-ti="end" value="${esc(it.end || '')}"></td><td style="text-align:center"><input type="checkbox" data-ti="optional" ${it.optional ? 'checked' : ''} ${it.kind === 'nap' ? '' : 'disabled'}></td><td><button class="btn sm ghost danger" data-act="tiDel" title="Remove">✕</button></td></tr><tr data-i="${i}" class="tpl-sub"><td colspan="6"><div class="row" style="gap:6px"><input type="text" data-ti="note" value="${esc(it.note || '')}" placeholder="${esc(L('Notes & instructions (shown in Today’s plan)', 'Notes et consignes (affichées dans le plan du jour)'))}" style="flex:3"><input type="text" data-ti="days" value="${esc(it.days || '')}" placeholder="${esc(L('Every day (or e.g. Mon, Thu, Sun)', 'Tous les jours (ou p. ex. lun, jeu, dim)'))}" style="flex:2"><input type="number" min="0" step="5" data-ti="beforeBed" value="${it.beforeBed ?? ''}" placeholder="${esc(L('min before bed', 'min avant coucher'))}" title="${esc(L('Minutes before bedtime: the step then follows each day’s bedtime, including on visit days', 'Minutes avant le coucher : l’étape suit alors l’heure du coucher de chaque jour, y compris les jours de visite'))}" style="flex:1;min-width:90px"></div></td></tr>`).join('')}
      </tbody></table><button class="btn sm" data-act="tiAdd" style="margin-top:8px">＋ Add target</button>
      <p class="hint">Bands (with an end time) and lines (without) draw on the timeline; meal targets show as ▼ markers and drive the “coming up” cues and reminders. Each target can have <b>notes</b> (shown in Today’s plan), be limited to some <b>days</b> of the week (bath nights, a weekly home visit), and be set in <b>minutes before bedtime</b> so it moves with each day’s bedtime (Baseline’s bedtime routines also apply on visit days). <b>Optional</b> naps (e.g. the bridge nap) are never flagged as late; when a template has two bedtimes, the later one applies only on days the optional nap happened. In <b>Auto</b> mode, an off-site Visit starting by ${T().earlyVisitCutoff} uses <i>Early-Morning Visit Day</i>, later visits use <i>Late-Morning Visit Day</i>, and all other days (including in-home visits and appointments) use <i>Baseline Home Day</i>.</p>`;
  }
  else if (setPane === 'score') {
    const W = S.score.weights;
    h = `<h4>Routine score</h4>
      <p class="hint" style="margin-top:0">${L('A 0–100 score per day for how closely it followed <b>your</b> routine. Share out 100 points between the parts: the more points, the more that part counts. 0 = ignore it. Parts with no data that day are skipped; a day needs at least three parts to get a score.', 'Un score de 0 à 100 par jour selon le respect de <b>votre</b> routine. Répartissez 100 points entre les volets : plus un volet a de points, plus il compte. 0 = ignoré. Les volets sans données ce jour-là sont omis; il en faut au moins trois pour obtenir un score.')}</p>
      ${scoreWeightsHTML()}
      <h4>Colour bands</h4><div class="fgrid">${numField('score.good','Good from',5)}${numField('score.ok','OK from',5)}</div>
      <h4>How each part is scored</h4>
      <ul class="hint" style="margin-top:0">
        <li><b>Naps on schedule</b> — for each (non-optional) nap in the template: full credit for a nap starting within 20 min of the planned start, sliding to none at 75 min off; a missed nap scores 0.</li>
        <li><b>Daytime sleep in budget</b> — full marks up to the max (and at least half of it); loses credit for each minute over, reaching 0 at 60 min over.</li>
        <li><b>No nap past cutoff</b> — full up to 10 min past the cutoff, sliding to none at 60 min past (optional naps such as the bridge nap don't count).</li>
        <li><b>Bedtime on target</b> — full within 20 min of the template bedtime, 0 at 60 min off.</li>
        <li><b>Unbroken night</b> — full at ≤ 10 min awake, 40% at the split-night threshold (${T().splitNightMin} min), 0 at 20 min beyond it.</li>
        <li><b>Milk in range</b> — full inside the target range, 0 at 3 oz outside it.</li>
        <li><b>Meals accepted</b> — Ate Well 100%, Partial 50%, Refused 0%, averaged over rated meals.</li></ul>`;
  }
  else if (setPane === 'reports') {
    const O = S.report;
    h = `<h4>Report details</h4><div class="fgrid">
        <label class="field">Child label on reports<input type="text" data-set="report.childLabel" value="${esc(O.childLabel)}" placeholder="e.g. initials only"></label>
        <label class="field">Prepared by<input type="text" data-set="report.preparedBy" value="${esc(O.preparedBy)}"></label>
        <label class="field">Case / file reference<input type="text" data-set="report.caseRef" value="${esc(O.caseRef)}"></label></div>
      <h4>Reporting periods</h4><div class="fgrid">
        <label class="field">First period starts<input type="date" data-set="report.anchor" value="${esc(O.anchor)}"><span class="faint">blank = first day of data</span></label>
        ${numField('report.periodDays','Period length (days)',1)}</div>
      <p class="hint">Periods run back to back from the start date, so each report lines up with your submission schedule. “All visits to date” covers everything from the day before the first visit — useful for court summaries.</p>
      <h4>Saved copies</h4>
      <p>${REPS.snaps.length} saved report${REPS.snaps.length === 1 ? '' : 's'} on this device.${REPS.snaps.length ? ' <button class="btn sm danger" data-act="clearSnaps">Delete all</button>' : ''}</p>
      <p class="hint">“Save copy” in the report keeps an unchangeable copy here, so a report you've already submitted can be shown exactly as sent even after the log is corrected. Use Download to keep your own file copy.</p>`;
  }
  else if (setPane === 'cats') {
    const present = new Set(DATA.events.map(e => e.cat));
    h = `<h4>Category colors</h4><p class="hint" style="margin-top:0">New categories found in your data are added automatically with a stable color and a behaviour inferred from the name (sleep, meal, visit, health…). Override any color here.</p>
      ${GROUPS.map(g => { const cs = [...CATS.values()].filter(c => c.group === g.id && (c.known || present.has(c.name))); return cs.length ? `<div style="margin-top:10px;font-weight:700;font-size:12.5px;color:var(--muted)">${g.label}</div>` + cs.map(c => `<div class="catrow"><span>${c.icon}</span><span>${esc(c.name)} ${c.known ? '' : '<span class="pill">auto-discovered</span>'} ${present.has(c.name) ? '' : '<span class="faint">(not in data)</span>'}</span><input type="color" data-catcolor="${esc(c.name)}" value="${catColor(c.name)}"><button class="btn sm ghost" data-catreset="${esc(c.name)}" title="Reset color" ${S.catColors[c.name] ? '' : 'disabled'}>↺</button></div>`).join('') : ''; }).join('')}`;
  }
  else if (setPane === 'foods') {
    const st = foodStats(DATA.events);
    h = `<h4>Food detection</h4>
      <p class="hint" style="margin-top:0">Foods come from the <b>Tags</b> column of meal rows (most accurate) plus keywords found in meal <b>Notes</b>. ${st.length} distinct foods detected so far.</p>
      <label class="field">Extra food keywords (comma-separated)<textarea rows="3" data-set="foodWords" placeholder="e.g. arepa, dal, congee, pierogi">${esc(S.foodWords)}</textarea></label>
      <p class="hint">Tags such as <span class="mono">new-food</span>, <span class="mono">accepted</span>, <span class="mono">refused</span>, <span class="mono">grandparents</span> describe the meal and are not counted as foods. Mark a first taste with the <span class="mono">new-food</span> tag to list it in the New Foods log.</p>`;
  }
  else if (setPane === 'sharing') h = sharingPaneHTML();
  else if (setPane === 'about') h = aboutPaneHTML();
  else if (setPane === 'money') h = moneySetPaneHTML();   // 3.0.4: V9 money settings
  else if (setPane === 'presets') h = `<h4>Saved filter presets</h4>
      ${S.presets.length ? S.presets.map((p,i) => `<div class="catrow" style="grid-template-columns:1fr auto auto"><span><b>${esc(p.name)}</b> <span class="faint">${esc(describeFilter(p.filter))}</span></span><button class="btn sm" data-preset-apply="${i}">Apply</button><button class="btn sm ghost danger" data-preset-del="${i}">Delete</button></div>`).join('') : '<p class="muted">No presets yet.</p>'}
      <div class="row" style="margin-top:12px"><button class="btn" data-act="presetSave">＋ Save current filters as preset</button></div>`;
  else if (setPane === 'backup') h = `<h4>Move settings between devices</h4>
      <p class="hint" style="margin-top:0">Exports everything in Settings (endpoint, token, targets, templates, colors, presets, reminders) — not your log data. Send privately: it contains your token.</p>
      <div class="row wrap"><button class="btn primary" data-act="cfgExport">Export config (JSON)</button><button class="btn" data-act="cfgImport">Import config…</button><input type="file" id="cfgFile" accept=".json,application/json" hidden></div>
      <h4>Reset</h4>
      <div class="row wrap"><button class="btn" data-act="clearCache">Clear cached data</button><button class="btn danger" data-act="resetAll">Reset all settings</button></div>
      <p class="hint">Everything is stored only in this browser (localStorage). Clearing site data removes it. ${APP_NAME} v${APP_VERSION} · <a href="#" data-act="about">${L('what’s new', 'nouveautés')}</a>.</p>`;
  $('#setPane').innerHTML = `<section class="on">${h}</section>`;
  // v1.44: long explanations fold behind a small ⓘ (tap to show); short hints and warnings stay visible
  $$('#setPane p.hint, #setPane .field > span.faint').forEach(p => { if (p.textContent.trim().length < (p.tagName === 'P' ? 110 : 70) || p.querySelector('b.warn,.err') || p.closest('.duppair')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm ghost hintbtn'; b.innerHTML = '<span class="ic">i</span>'; b.setAttribute('aria-label', L('More about this', 'En savoir plus')); b.title = L('More about this', 'En savoir plus');
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); p.hidden = !p.hidden; b.classList.toggle('on', !p.hidden); }; p.hidden = true;
    // v1.45.4: the ⓘ sits at the END of the row it explains (a field's label line, or the switch / row just above), not on a line of its own
    if (p.tagName !== 'P') { const f = p.closest('.field'); f.classList.add('hasinfo'); f.prepend(b); b.classList.add('inl'); return; }
    // v2.7.8: right-aligned on the section's title (SLEEP MUSIC…) when it doesn't have one yet; otherwise top-right of the row it explains
    let h = p.previousElementSibling; while (h && !h.matches('h4')) h = h.previousElementSibling;
    if (h && !h.classList.contains('hashint')) { h.classList.add('hashint'); h.append(b); return; }
    let prev = p.previousElementSibling; while (prev && !prev.textContent.trim() && !prev.querySelector('input,select,textarea')) prev = prev.previousElementSibling;   // skip empty rows
    if (prev && !prev.matches('h4, .hintrow') && prev.offsetParent !== undefined) { const row = document.createElement('div'); row.className = 'hintrow'; prev.before(row); row.append(prev, b); }
    else if (prev?.matches('h4')) { prev.classList.add('hashint'); prev.append(b); }
    else p.before(b); });
  if (setPane === 'score') syncScoreWeights();
}
function describeFilter(f){ const r = { last7:'Last 7 days', last14:'Last 14 days', week:'This week', all:'All time', custom:'Custom range' }[f.range] || f.range; return [r, f.dayType !== 'all' ? f.dayType + ' days' : '', f.q ? `“${f.q}”` : '', f.hidden?.length ? f.hidden.length + ' hidden categories' : ''].filter(Boolean).join(' · '); }
function savePreset(){ const name = prompt('Name this preset:', describeFilter(F)); if (!name) return; S.presets.push({ name, filter: structuredClone(F) }); saveSettings(); renderFilterBar(); if ($('#mSettings').classList.contains('on')) renderSettings(); toast('Preset saved'); }
function applyPreset(i){ const p = S.presets[i]; if (!p) return; F = Object.assign({ ...DEFAULT_FILTER }, structuredClone(p.filter)); ensureCustomRange(); saveFilter(); renderAll(); toast('Applied “' + p.name + '”'); }
/** Settings changed that affect analytics → recompute; everything else → just re-render. */
const settingsChanged = debounce((reanalyze) => { saveSettings(); FOOD_DICT = null; if (reanalyze) analyze(); applyTheme(); setupAutoRefresh(); renderAll(); }, 250);
function exportQueueCSV(){
  const lines = [HEADERS.map(csvCell).join(',')].concat(QUEUE.filter(q => q.op === 'append').map(q => HEADERS.map(h => csvCell(q.row[h] ?? '')).join(',')));
  download('quick_log_device_entries.csv', lines.join('\r\n'));
}

