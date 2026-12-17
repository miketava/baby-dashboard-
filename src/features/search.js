/* ═════════════════════════════════════════════════════════════════════════════
   3.11.0 — SEARCH: one box for everything. The 🔍 in the header (or “/” on a keyboard) opens it.
   Sections: Features (where to log or see something, with synonyms), Logs (entries: category, notes,
   private notes, tags, who), Day summaries, Reports, Settings (every page and the fields on it),
   What's new. Fuzzy: small typos, accents, “apps script” = “appscript”. A result goes to the place:
   the section, the Health tab, the card (opened and flashed), the settings page, the log entry's day.
   ═════════════════════════════════════════════════════════════════════════════ */
const SRCH_KINDS = [['all', '🔎', 'All', 'Tout'], ['features', '🧭', 'Features', 'Fonctions'], ['logs', '📒', 'Logs', 'Entrées'],
  ['summaries', '📝', 'Day summaries', 'Résumés'], ['reports', '📄', 'Reports', 'Rapports'], ['settings', '⚙️', 'Settings', 'Paramètres'], ['help', '✨', 'What’s new', 'Nouveautés']];
let SRCH = { q: '', kind: 'all', more: {} };

/* ── matching ── */
const srNorm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9#$%]+/g, ' ').trim();
/** Words people use for the same thing (both ways; English and French). Each group is one meaning. */
const SR_SYN = [
  ['poop', 'poo', 'stool', 'caca', 'selle', 'selles', 'bm', 'dirty'], ['pee', 'wet', 'pipi', 'urine'], ['diaper', 'nappy', 'couche', 'change'],
  ['milk', 'bottle', 'formula', 'lait', 'biberon', 'feed', 'feeding', 'boire', 'oz', 'ml'], ['breast', 'nurse', 'nursing', 'breastfeed', 'sein', 'allaitement'],
  ['food', 'meal', 'solids', 'snack', 'repas', 'nourriture', 'collation', 'eat', 'eating', 'manger'], ['water', 'eau', 'hydration', 'drink'],
  ['nap', 'sieste', 'sleep', 'sommeil', 'dodo', 'asleep'], ['bedtime', 'night', 'coucher', 'nuit', 'bed'], ['wake', 'woke', 'reveil', 'lever', 'waking', 'awake'],
  ['tooth', 'teeth', 'dent', 'dents', 'teething', 'molar', 'incisor', 'eruption'], ['brush', 'brushing', 'brosser', 'hygiene', 'oral'],
  ['weight', 'poids', 'length', 'height', 'taille', 'head', 'measure', 'measurement', 'measurements', 'mesure', 'mesures', 'growth', 'croissance', 'percentile'],
  ['temperature', 'fever', 'fievre', 'temp', 'thermometer'], ['meds', 'medicine', 'medication', 'medicament', 'medicaments', 'tylenol', 'advil', 'dose', 'pill'],
  ['vaccine', 'vaccines', 'vaccin', 'vaccins', 'shot', 'shots', 'immunization'], ['doctor', 'pediatrician', 'medecin', 'pediatre', 'appointment', 'rendez', 'checkup', 'clinic'],
  ['milestone', 'milestones', 'etape', 'etapes', 'first', 'firsts', 'premiere'], ['visit', 'visits', 'visite', 'visites', 'dropoff', 'drop', 'pickup', 'pick', 'handover', 'depart', 'retour'],
  ['birth', 'bio', 'biological', 'biologique', 'family', 'famille', 'contact', 'text', 'texts', 'call', 'calls', 'sms'], ['tree', 'arbre', 'genealogy', 'relatives'],
  ['caseworker', 'worker', 'social', 'intervenant', 'intervenante', 'dpj', 'court', 'tribunal'], ['report', 'reports', 'rapport', 'rapports', 'pdf', 'print', 'imprimer'],
  ['money', 'argent', 'expense', 'expenses', 'depense', 'depenses', 'receipt', 'receipts', 'recu', 'recus', 'cost', 'spending'], ['adp', 'enrichment', '5$', '$5', 'allowance'],
  ['stipend', 'allocation', 'payment', 'deposit', 'depot'], ['mileage', 'km', 'kilometrage', 'trip', 'trips', 'trajet', 'drive', 'claim', 'reimbursement', 'remboursement'],
  ['qpip', 'rqap', 'leave', 'conge', 'parental'], ['tfsa', 'celi', 'savings', 'epargne'],
  ['appscript', 'script', 'google', 'sheet', 'sheets', 'spreadsheet', 'feuille', 'endpoint', 'sync', 'connect', 'connection'],
  ['viewer', 'viewers', 'share', 'sharing', 'partage', 'key', 'keys', 'cle', 'readonly'], ['private', 'privee', 'privees', 'secret', 'hidden'],
  ['reminder', 'reminders', 'rappel', 'rappels', 'notification', 'notifications', 'push', 'alarm'], ['theme', 'dark', 'light', 'sombre', 'clair', 'mode'],
  ['language', 'langue', 'french', 'english', 'francais', 'anglais', 'translate', 'translation', 'traduction'], ['target', 'targets', 'cible', 'cibles', 'goal', 'goals'],
  ['template', 'templates', 'modele', 'modeles', 'schedule', 'horaire', 'routine'], ['score', 'routine', 'ring'], ['badge', 'badges', 'achievement', 'achievements', 'award', 'awards', 'trophy'],
  ['story', 'book', 'histoire', 'livre', 'summary', 'summaries', 'resume', 'resumes', 'journal', 'diary'], ['checkin', 'check', 'bilan', 'bilans', 'questionnaire'],
  ['mood', 'behaviour', 'behavior', 'reaction', 'humeur', 'cry', 'crying', 'fussy', 'tantrum', 'pleurs'], ['bath', 'bain'], ['nail', 'nails', 'ongle', 'ongles', 'clip', 'clipper', 'dremel', 'grinder', 'manicure', 'trim'], ['haircut', 'hair', 'cheveux', 'coupe', 'barber', 'salon'], ['cream', 'creams', 'creme', 'cremes', 'lotion', 'eczema', 'ointment', 'moisturizer', 'rash'], ['potty', 'pot', 'toilet', 'proprete', 'pullup', 'pull-up', 'accident', 'accidents'], ['screen', 'screens', 'ecran', 'ecrans', 'tv', 'tele', 'television', 'youtube', 'netflix', 'disney', 'show', 'shows', 'movie', 'movies', 'film', 'cartoon', 'watch', 'watched', 'bluey'], ['book', 'books', 'livre', 'livres', 'story', 'stories', 'histoire', 'histoires', 'read', 'reading', 'lecture', 'bedtime', 'conte'], ['music', 'musique', 'song', 'lullaby', 'white', 'noise'],
  ['guest', 'guests', 'invite', 'invites', 'visitor', 'visitors'], ['outing', 'outings', 'sortie', 'sorties', 'park', 'excursion'], ['allergen', 'allergens', 'allergy', 'allergie', 'allergies'],
  ['export', 'import', 'backup', 'sauvegarde', 'csv', 'json', 'restore'], ['category', 'categories', 'categorie', 'color', 'colour', 'couleur'], ['filter', 'filters', 'filtre', 'filtres', 'preset', 'presets'],
  ['stats', 'statistics', 'statistiques', 'fun', 'numbers', 'totals'], ['calendar', 'calendrier', 'upcoming', 'coming', 'agenda'], ['who', 'present', 'attendance', 'people', 'qui', 'gave', 'giver'],
];
const SR_SYNMAP = (() => { const m = new Map(); SR_SYN.forEach(g => g.forEach(w => m.set(w, g))); return m; })();
function srLev(a, b, max){ if (Math.abs(a.length - b.length) > max) return max + 1; let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let best = i; for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
    if (best > max) return max + 1; prev = cur; } return prev[b.length]; }
/** How well one query word matches one item word (0 = not at all). */
function srWord(q, w, fuzzy = true){
  if (w === q) return 3; if (w.startsWith(q)) return q.length >= 2 ? 2.2 : 0; if (q.length >= 4 && w.includes(q)) return 1.4;
  if (fuzzy && q.length >= 4 && w.length >= 4) { const mx = q.length >= 9 ? 2 : 1, d = Math.min(srLev(q, w, mx), w.length > q.length ? srLev(q, w.slice(0, q.length), mx) + 0.5 : 9); if (d <= mx) return 1.1; }   // a typo (or a typo in the start of a longer word)
  return 0;
}
/** Query → words, each with its synonyms (weaker). */
function srQuery(q){ const ws = srNorm(q).split(' ').filter(Boolean); if (!ws.length) return null;
  return { raw: srNorm(q), compact: srNorm(q).replace(/ /g, ''), words: ws.map(w => ({ w, syn: [...new Set(SR_SYNMAP.get(w) || [...SR_SYNMAP.keys()].filter(k => k.length >= 5 && w.length >= 5 && srLev(w, k, 1) <= 1).flatMap(k => SR_SYNMAP.get(k)))].filter(s => s !== w) })) }; }
/** Score an item: fields = [[text, weight], …]. Every query word has to match somewhere (or the whole query, without spaces). */
/** loose: allow one word in two to be missing (scored lower) — used when the strict search finds next to nothing. */
function srScore(Q, fields, loose = false){
  const F = fields.filter(f => f[0]).map(([t, wt]) => { const n = srNorm(t); return { n, ws: n.split(' '), c: n.replace(/ /g, ''), wt }; }); if (!F.length) return 0;
  if (Q.words.length > 1) { const c = F.find(f => f.c.includes(Q.compact)); if (c) return 2.6 * c.wt; }   // “apps script” = “appscript”, the words as typed
  let tot = 0, miss = 0;
  for (const { w, syn } of Q.words) { let best = 0;
    for (const f of F) { for (const x of f.ws) { const s = Math.max(srWord(w, x), ...syn.map(y => srWord(y, x, false) * 0.55)); if (s * f.wt > best) best = s * f.wt; } }
    if (!best && w.length >= 5) { const c = F.find(f => f.c.includes(w)); if (c) best = 1.6 * c.wt; }   // “appscript” inside “apps script”
    if (!best) miss++; tot += best; }
  if (miss && (!loose || Q.words.length < 2 || miss > Math.floor(Q.words.length / 2))) return 0;
  return tot / Q.words.length * (miss ? 0.7 : 1);
}
function srMark(text, Q, max = 140){
  const t = String(text ?? ''), n = srNorm(t), hit = Q.words.map(x => x.w).sort((a, b) => b.length - a.length).find(w => n.includes(w));
  let s = t; if (t.length > max) { const at = hit ? Math.max(0, t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(hit) - 40) : 0; s = (at ? '…' : '') + t.slice(at, at + max) + (at + max < t.length ? '…' : ''); }
  let h = esc(s); Q.words.forEach(({ w }) => { if (w.length < 2) return; const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); h = h.replace(re, '<mark>$1</mark>'); });
  return h;
}

/* ── the features: where to log or see each thing (curated, with synonyms) ── */
const srItem = (id, ic, en, fr, den, dfr, kw, go, opt = {}) => ({ id, ic, t: L(en, fr), d: L(den, dfr), kw, go, ...opt });
function srFeatures(){
  const v = (view, el, tab) => ({ view, el, tab }), A = [];
  A.push(
    srItem('log', '＋', 'Log something', 'Noter quelque chose', 'Quick Log: every kind of entry. Tap a button for the form, hold it to log now.', 'Entrée rapide : tous les types d’entrées. Touchez pour le formulaire, maintenez pour noter tout de suite.', 'quick log add new entry ajouter saisie', { fn: () => openQuickLog() }, { log: 1 }),
    srItem('lognap', '💤', 'Log a nap', 'Noter une sieste', 'Start a nap now, or log one with its times.', 'Commencer une sieste ou en noter une avec ses heures.', 'nap sleep sieste start end', { ql: 'Sleep - Nap' }, { log: 1, mod: 'quicklog' }),
    srItem('logbed', '🌙', 'Log bedtime / the night', 'Noter le coucher / la nuit', 'Bedtime, night wakings and the morning wake-up.', 'Coucher, réveils de nuit et lever.', 'bedtime night wake waking coucher nuit reveil', { ql: 'Sleep - Night' }, { log: 1 }),
    srItem('logmilk', '🍼', 'Log a bottle / milk', 'Noter un biberon / du lait', 'Amount, milk type (formula, breast milk, cow’s milk) and who gave it.', 'Quantité, type de lait et qui l’a donné.', 'milk bottle formula cow breast given by', { mini: () => mod('newborn') ? 'feed' : 'milk' }, { log: 1 }),
    srItem('logfood', '🍽', 'Log food / a meal', 'Noter un repas', 'Breakfast, lunch, snack or dinner: what was eaten and how it went, new foods.', 'Déjeuner, dîner, collation ou souper : ce qui a été mangé, nouveaux aliments.', 'meal snack food solids new food', { mini: 'meal' }, { log: 1, mod: 'food' }),
    srItem('logwater', '🥤', 'Log water', 'Noter de l’eau', 'Water in ml.', 'Eau en ml.', 'water drink', { mini: 'water' }, { log: 1, mod: 'hydration' }),
    srItem('logdiaper', '🧷', 'Log a diaper', 'Noter une couche', 'Wet, poop or both, how wet, and poop consistency (hard, formed, soft, loose, watery).', 'Pipi, caca ou les deux, et consistance.', 'diaper wet poop consistency soft loose', { mini: 'diaper' }, { log: 1, mod: 'diapers' }),
    srItem('logmeds', '💊', 'Give / log medication', 'Donner / noter un médicament', 'Doses due today and a log of what was given.', 'Doses à donner aujourd’hui et ce qui a été donné.', 'meds medicine dose tylenol', { mini: 'meds' }, { log: 1, mod: 'diapers' }),
    srItem('logmeas', '📏', 'Log weight, length or head', 'Noter poids, taille ou tête', 'Measurements: tick what you measured; checks typos and impossible numbers.', 'Mesures : cochez ce que vous avez mesuré.', 'weight length head measure growth', { fn: () => openMeasure() }, { log: 1, mod: 'growth' }),
    srItem('logtooth', '🦷', 'Log a new tooth', 'Noter une nouvelle dent', 'Health & Growth → Teeth: tap the tooth on the chart when it comes through.', 'Santé et croissance → Dents : touchez la dent sur le schéma quand elle perce.', 'tooth teeth eruption teething came through chart', v('health', '#teethBox', 'teeth'), { log: 1, mod: 'teeth' }),
    srItem('logbrush', '🪥', 'Brush teeth', 'Brosser les dents', 'Quick Log → Brush teeth (gums count too; hold to log it now). Oral hygiene shows under Health → Care.', 'Un toucher dans l’entrée rapide (les gencives comptent).', 'brush teeth oral hygiene gums', { fn: () => logBrush() }, { log: 1, mod: 'teeth' }),
    srItem('logtemp', '🌡️', 'Log a temperature', 'Noter une température', 'Temperature in Quick Log; fevers show in Health.', 'Température dans l’entrée rapide.', 'temperature fever', { ql: 'Temperature' }, { log: 1, mod: 'health' }),
    srItem('logmile', '⭐', 'Log a milestone', 'Noter une étape', 'Firsts for the family updates and the milestones feed.', 'Premières fois, pour la famille.', 'milestone first steps words', { ql: 'Milestone' }, { log: 1, mod: 'milestones' }),
    srItem('logincident', '✚', 'Log an incident', 'Noter un incident', 'A fall, a rash, anything health-related.', 'Une chute, une éruption, tout ce qui touche la santé.', 'incident injury fall rash bump', { ql: 'Health / Incident' }, { log: 1, mod: 'health' }),
    srItem('logappt', '🩺', 'Log an appointment', 'Noter un rendez-vous', 'Doctor or clinic visits; the doctor visit summary uses them.', 'Rendez-vous médicaux.', 'appointment doctor clinic', { ql: 'Medical / Appointment' }, { log: 1, mod: 'health' }),
    srItem('logvisit', '🤝', 'Log a drop-off / pick-up / visit', 'Noter un départ / retour / une visite', 'Visits with who was there; while a visit is on, Quick Log offers its pick-up.', 'Visites avec qui était là.', 'visit dropoff pickup handover present', { ql: 'Handover', tags: 'drop-off', notes: 'Drop-off' }, { log: 1, mod: 'visits' }),
    srItem('logguest', '👥', 'Log guests at home', 'Noter des invités', 'Who came over, and where.', 'Qui est venu, et où.', 'guest visitors company', { ql: 'Guest' }, { log: 1 }),
    srItem('logcontact', '💬', 'Log contact with the birth family', 'Noter un contact avec la famille biologique', 'Texts, calls and emails: who, how, what about.', 'Textos, appels, courriels.', 'contact text call birth family', { ql: 'Family Contact' }, { log: 1, mod: 'familyContact' }),
    srItem('logmood', '🙂', 'Log a reaction / mood', 'Noter une réaction / humeur', 'Fussy, calm, upset: with tags.', 'Agitée, calme, contrariée.', 'mood reaction behaviour fussy upset calm', { ql: 'Behaviour' }, { log: 1 }),
    srItem('logscreen', '📺', 'Log screen time', 'Noter du temps d’écran', 'Start it now or log it after: screen, show, platform, how she was and stars.', 'Commencez maintenant ou notez après : écran, émission, plateforme, humeur et étoiles.', 'screen tv show movie youtube video watch netflix disney bluey', { ql: 'Screen Time' }, { log: 1, mod: 'screen' }),
    srItem('screen', '📺', 'Screen time & greatest hits', 'Temps d’écran et grands succès', 'Minutes per day against the limit, by show, platform or screen, and what she enjoys most.', 'Minutes par jour, par émission, plateforme ou écran, et ce qu’elle aime le plus.', 'screen time limit tv favourites greatest hits shows', { view: 'screen' }, { mod: 'screen' }),
    srItem('logpump', '🧴', 'Log pumping', 'Noter le tire-lait', 'Each side, where the milk went (fridge and freezer join the stash), where, comfort.', 'Chaque côté, où est allé le lait, où, confort.', 'pump pumping express breast milk left right', { ql: 'Pump' }, { log: 1 }),
    srItem('stash', '🧊', 'Milk stash (fridge & freezer)', 'Réserve de lait (frigo et congélateur)', 'Feeding → Milk stash: bottles and bags, portion size, use-by dates, oldest first.', 'Alimentation → Réserve de lait.', 'stash freezer fridge frozen breast milk bags portions thaw', { view: 'nutrition', el: '#stashBox' }),
    srItem('loggroom', '✂️', 'Log nails, a haircut, a cream…', 'Noter ongles, coupe, crème…', 'Grooming: nails (hands / feet, which tool), haircut, hair wash, nose, ears, cream.', 'Soins : ongles, coupe, lavage, nez, oreilles, crème.', 'nails clip clipper dremel grinder file haircut hair cut cream lotion eczema grooming', { mini: 'groom' }, { log: 1, mod: 'grooming' }),
    srItem('creams', '🧴', 'Creams (e.g. eczema): what’s in use, change it', 'Crèmes (p. ex. eczéma)', 'Health → Care → Grooming & skin: times a day, checked off, and the ones that didn’t work.', 'Santé → Soins → Soins et peau.', 'cream creams eczema lotion skin rash moisturizer ointment', { view: 'health', tab: 'care', el: '#groomBox' }, { mod: 'grooming' }),
    srItem('calendar', '📆', 'Calendar', 'Agenda', 'A month of visits, home visits, appointments, vaccines due and the birthday; the next three weeks.', 'Un mois de visites, visites à domicile, rendez-vous, vaccins prévus et l’anniversaire; les trois prochaines semaines.', 'calendar agenda schedule upcoming appointments visits month', { view: 'calendar' }),
    srItem('logbook', '📚', 'Log a story', 'Noter une histoire', 'Which book, bedtime or daytime, how she was with it (turning pages, pointing, reading along) and stars.', 'Quel livre, coucher ou journée, comment elle était (tourne les pages, pointe, lit avec) et étoiles.', 'book story read bedtime board felt', { mini: 'book' }, { log: 1, mod: 'books' }),
    srItem('books', '📚', 'Books & stories', 'Livres et histoires', 'Favourite books, stories per day by moment, and the reading firsts.', 'Livres préférés, histoires par jour, et les premières fois.', 'books favourites rotation reader progress pointing', { view: 'books' }, { mod: 'books' }),
    srItem('logpotty', '🚽', 'Log a potty try or accident', 'Noter un essai ou un accident', 'Pee or poop in the potty, sat with nothing, accidents, dry checks, dry nights; who started it and a reward.', 'Pipi ou caca dans le pot, accidents, vérifications, nuits au sec.', 'potty toilet training accident pull-up pullup dry wet pee poop', { mini: 'potty' }, { log: 1, mod: 'potty' }),
    srItem('potty', '🚽', 'Potty training progress', 'Progrès de la propreté', 'Success rate, who started it, streaks without accidents, dry checks, and the reminder to try.', 'Taux de réussite, séries sans accident, vérifications, rappel.', 'potty training progress accidents streak dry nights', { view: 'potty' }, { mod: 'potty' }),
    srItem('logbath', '🛁', 'Log a bath', 'Noter un bain', 'Bath cadence and its link to good nights are under Feeding.', 'Fréquence des bains.', 'bath', { ql: 'Bath' }, { log: 1 }),
    srItem('logcheckin', '📝', 'Daily check-in', 'Bilan du jour', 'The end-of-day form: language, feelings, feeding, play, sleep.', 'Le formulaire de fin de journée.', 'checkin check bilan form questions', { fn: () => openCheckin() }, { log: 1, mod: 'checkins' }),
    srItem('logexpense', '🧾', 'Log an expense / receipt', 'Noter une dépense / un reçu', 'Money: what for (several types for a mixed receipt), new or used, receipt.', 'Argent : pour quoi, neuf ou usagé, reçu.', 'expense receipt purchase bought adp', { fn: () => { setView('money'); setTimeout(() => mfOpen('expense'), 80); } }, { log: 1, mod: 'money' }),
    srItem('logtrip', '🚗', 'Log a trip (mileage)', 'Noter un trajet (kilométrage)', 'Trips to visits and appointments, for the mileage claim.', 'Trajets, pour la réclamation de kilométrage.', 'trip mileage km drive', { fn: () => { setView('money'); setTimeout(() => mfOpen('trip'), 80); } }, { log: 1, mod: 'money' }),
    srItem('logstip', '🏛️', 'Log a stipend deposit', 'Noter un dépôt d’allocation', 'The 1st (fixed fees) and the 15th deposits.', 'Les dépôts du 1er et du 15.', 'stipend deposit payment allocation', { fn: () => { setView('money'); setTimeout(() => mfOpen('stipend'), 80); } }, { log: 1, mod: 'money' }),
    srItem('daysum', '📝', 'Add a day summary', 'Ajouter un résumé de journée', 'Paste or write the day in words; the story book is made from them.', 'Collez ou écrivez la journée en mots.', 'summary diary journal paste day', { fn: () => openDaySumImport() }),
    srItem('today', '📅', 'Today', 'Aujourd’hui', 'Right now, the plan, coming up, today’s entries.', 'En ce moment, le plan, à venir.', 'home now plan upcoming coming up', v('today')),
    srItem('timeline', '🗓️', 'Timeline', 'Chronologie', 'Every day as a 24-hour strip; tap a day for its entries.', 'Chaque journée sur 24 heures.', 'timeline spectrum day view history', v('timeline')),
    srItem('insights', '💡', 'Insights', 'Aperçus', 'The headlines from every section.', 'Les grandes lignes de chaque section.', 'insights overview summary trends', v('insights')),
    srItem('milkchart', '📊', 'Daily milk intake', 'Lait par jour', 'Feeding → milk per day, by time of day, against the target.', 'Alimentation → lait par jour.', 'milk intake chart oz per day target', v('nutrition', '#milkSub')),
    srItem('oral', '🪥', 'Oral hygiene', 'Hygiène buccale', 'Health → Care → brushing per day and streaks.', 'Santé → Soins → brossage.', 'brush teeth oral hygiene', v('nutrition', '#oralBox'), { mod: 'teeth' }),
    srItem('growth', '📈', 'Growth charts', 'Courbes de croissance', 'Health & Growth → Growth: weight, length, head with WHO percentiles.', 'Santé et croissance → Croissance.', 'growth weight percentile who chart', v('health', '#growthBox', 'growth'), { mod: 'growth' }),
    srItem('teeth', '🦷', 'Teeth chart', 'Schéma des dents', 'Health & Growth → Teeth: which teeth are in, and how sleep and eating changed around each.', 'Santé et croissance → Dents.', 'teeth tooth teething chart', v('health', '#teethBox', 'teeth'), { mod: 'teeth' }),
    srItem('vax', '💉', 'Vaccines', 'Vaccins', 'Health & Growth → Vaccines: the Québec schedule and what’s due.', 'Santé et croissance → Vaccins.', 'vaccine schedule quebec due shots', v('health', '#vaxBox', 'vaccines'), { mod: 'health' }),
    srItem('care', '🧷', 'Diapers & poop consistency', 'Couches et consistance', 'Health & Growth → Care: diapers per day, consistency, meds.', 'Santé et croissance → Soins.', 'diaper poop consistency count care', v('health', '#careBox', 'care'), { mod: 'diapers' }),
    srItem('patterns', '📊', 'Routine & visits', 'Routine et visites', 'Routine score calendar, key findings, the visit cycle.', 'Calendrier du score de routine, constats, cycle des visites.', 'routine score calendar findings visit cycle', v('patterns')),
    srItem('sleep', '😴', 'Sleep', 'Sommeil', 'Sleep per day, wake windows, easiest bedtime, what helps her settle.', 'Sommeil par jour, périodes d’éveil.', 'sleep wake windows settle bedtime', v('sleep')),
    srItem('contact', '💬', 'Birth family contact', 'Contact avec la famille biologique', 'Texts, calls, visits in person, the contact log.', 'Textos, appels, visites, journal.', 'birth family contact visits texts', v('contact'), { mod: 'familyContact' }),
    srItem('tree', '🌳', 'Family tree', 'Arbre familial', 'Your family around your child.', 'Votre famille autour de votre enfant.', 'family tree relatives grandparents', v('family'), { mod: 'familyTree' }),
    srItem('story', '📖', 'The story so far', 'L’histoire jusqu’ici', 'The day summaries as a book, with a bookmark.', 'Les résumés en livre.', 'story book pages summaries', v('story')),
    srItem('money', '💵', 'Money', 'Argent', 'ADP, stipend, mileage, QPIP, expenses.', 'ADP, allocation, kilométrage, RQAP, dépenses.', 'money budget adp stipend qpip', v('money'), { mod: 'money' }),
    srItem('adpbal', '🧮', 'ADP balance (not spent, TFSA)', 'Solde ADP (non dépensé, CELI)', 'Money → the ADP card: received, spent with receipts, not spent, in the TFSA.', 'Argent → la carte ADP.', 'adp balance remainder tfsa unspent', v('money', '.mn-adpbal'), { mod: 'money' }),
    srItem('badges', '🏆', 'Badges', 'Badges', 'Achievements for logging, sleep, foods and more.', 'Réussites.', 'badges achievements', v('awards'), { mod: 'badges' }),
    srItem('stats', '📊', 'Stats', 'Statistiques', 'Just-for-fun totals: diapers changed, bottles, hours slept.', 'Totaux pour le plaisir.', 'stats totals fun numbers', v('stats')),
    srItem('data', '🗂️', 'Data: every entry', 'Données : toutes les entrées', 'The daily rollup and the full event log.', 'Le cumul quotidien et toutes les entrées.', 'data log rollup table all entries', v('data')),
    srItem('filter', '🔎', 'Filter by day, type or word', 'Filtrer par jour, type ou mot', 'The filter bar: dates, day type, categories, a word in the notes.', 'La barre de filtres.', 'filter range dates word notes', { fn: () => { $('#filterbar')?.classList.add('open'); $('#filterbar')?.scrollIntoView({ block: 'start' }); } }),
    srItem('tour', '🧭', 'Guided tour', 'Visite guidée', 'A walk through every section, with example data.', 'Une visite de chaque section.', 'tour help how guide', { fn: () => $('#btnHelp')?.click() }),
    srItem('theme', '🌗', 'Dark / light mode', 'Mode sombre / clair', 'Switch the theme.', 'Changer le thème.', 'dark light theme night mode', { fn: () => $('#btnTheme')?.click() }),
  );
  return A;
}
function srReports(){
  const R = [];
  R.push(srItem('rep', '📄', 'Caseworker report (two weeks)', 'Rapport pour l’intervenant (deux semaines)', 'Printable report for a period, with your comments; save a copy, print or PDF.', 'Rapport imprimable pour une période.', 'report caseworker fortnight period print pdf', { fn: () => openReport('period') }, { mod: 'workerReports' }),
    srItem('repvis', '📄', 'All visits to date (report)', 'Toutes les visites à ce jour (rapport)', 'Everything from the day before the first visit: court summaries.', 'Tout depuis la veille de la première visite.', 'report visits court summary all', { fn: () => openReport('visits') }, { mod: 'visits' }),
    srItem('repdoc', '🩺', 'Doctor visit summary', 'Résumé pour le médecin', 'Growth, feeding, sleep, diapers and questions for the next appointment.', 'Pour le prochain rendez-vous.', 'doctor pediatrician summary report appointment questions', { fn: () => openReport('doctor') }, { mod: 'health' }),
    srItem('repfam', '💌', 'Family report', 'Rapport familial', 'A warm monthly page for grandparents: numbers, a chart, favourites, firsts.', 'Une page mensuelle pour les grands-parents.', 'family report grandparents grandma grandpa mamie papi letter monthly newsletter rapport familial grands-parents', { fn: () => openReport('family') }),
    srItem('repfil', '📄', 'Report of the current filters', 'Rapport des filtres actuels', 'A printable report of whatever the filters show.', 'Un rapport de ce que montrent les filtres.', 'report filters print', { fn: () => openReport('filters') }),
    srItem('repclaim', '🧾', 'Mileage & expense claim', 'Réclamation kilométrage et dépenses', 'Money → the monthly claim: trips, expenses, totals, print or CSV.', 'Argent → la réclamation du mois.', 'claim mileage reimbursement report', { view: 'money', click: '[data-mn=claim]' }, { mod: 'money' }),
    srItem('repadp', '📄', 'ADP report (receipts)', 'Rapport ADP (reçus)', 'Each receipted purchase numbered, by month, and the balance.', 'Chaque achat avec reçu, numéroté.', 'adp report receipts caseworker', { view: 'money', click: '[data-mn=adpreport]' }, { mod: 'money' }),
    srItem('repfind', '📋', 'Key findings (copy)', 'Constats principaux (copier)', 'Plain sentences with the numbers, ready to copy into an email.', 'Des phrases prêtes à copier.', 'findings copy email sentences', { view: 'patterns', el: '#findCopy' }),
    srItem('repday', '📋', 'Copy today for a caseworker', 'Copier la journée', 'Today’s entries as text.', 'Les entrées du jour en texte.', 'copy day text today share', { view: 'today', el: '#btnCopyDay' }));
  return R;
}
/** Every section card on the page (its title, what it's in): finds things the list above doesn't name. */
function srCards(){
  const out = [], tabs = NAV();
  tabs.forEach(t => { const box = $('#v-' + t.v); if (!box) return;
    box.querySelectorAll('.card').forEach(c => { if (c.closest('.hidden') || c.classList.contains('hidden')) return; const h = c.querySelector(':scope > .card-head h2, :scope > h2, .card-head h2'); if (!h) return;
      const title = h.textContent.replace(/\s+/g, ' ').trim(); if (!title) return;
      out.push({ id: 'card:' + t.v + ':' + title, ic: t.ic, t: title, d: L(`In ${t.n}`, `Dans ${t.n}`) + (c.querySelector('.card-head .sub')?.textContent ? ' · ' + c.querySelector('.card-head .sub').textContent.trim().slice(0, 90) : ''), kw: t.n, go: { view: t.v, card: title, tab: c.dataset.htab } }); }); });
  return out;
}
/* ── settings: every page, its headings and its fields (read once per language) ── */
let SR_SET = null;
function srSettings(){
  if (SR_SET?.lang === S.lang) return SR_SET.items;
  const items = [], keep = setPane, open = $('#mSettings')?.classList.contains('on');
  const panes = [...$$('#setNav button[data-p]')].filter(b => !b.classList.contains('hidden')).map(b => b.dataset.p);
  panes.forEach(p => { const info = (typeof SET_INFO !== 'undefined' && SET_INFO[p]) || ['⚙️', '', ''], name = $(`#setNav button[data-p="${p}"]`)?.childNodes ? [...$(`#setNav button[data-p="${p}"]`).childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : p;
    items.push({ id: 'set:' + p, ic: info[0], t: L(`Settings → ${name}`, `Paramètres → ${name}`), d: L(info[1], info[2]), kw: p, go: { settings: p } });
    if (open) return;
    try { setPane = p; renderSettings();
      const seen = new Set();
      $$('#setPane h4, #setPane .field, #setPane label.chk, #setPane label:not(.field)').forEach(el => {
        const parts = [...el.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !n.matches('input,select,textarea,button,.faint,.hintbtn,small,.sdesc,.hint,.desc,i,p,div')));
        const b = el.querySelector(':scope > span > b, :scope > b'), txt = (el.matches('h4') ? parts.map(n => n.textContent).join(' ') : b ? b.textContent : (parts.map(n => n.textContent.trim()).find(Boolean) || '')).replace(/\s+/g, ' ').trim();
        const sub = el.matches('.modrow') ? el.querySelector('.muted')?.textContent.trim() : '';
        if (!txt || txt.length < 3 || txt.length > 120 || seen.has(txt)) return; seen.add(txt);
        items.push({ id: `set:${p}:${txt}`, ic: info[0], t: txt, d: L(`Settings → ${name}`, `Paramètres → ${name}`) + (sub ? ' · ' + sub : ''), kw: p + ' ' + name, go: { settings: p, find: txt } }); });
    } catch (err) { console.warn('search settings', p, err); } });
  if (!open) { setPane = keep; try { renderSettings(); } catch {} }
  // a few that people look for by another name
  items.push({ id: 'set:x:script', ic: '🔗', t: IS_NATIVE ? L('Google account & Sheet connection', 'Compte Google et connexion à la feuille') : L('Apps Script & Google Sheet connection', 'Apps Script et connexion à la feuille Google'), d: L('Settings → Data source', 'Paramètres → Source de données'), kw: 'appscript apps script google sheet endpoint deploy url token secret', go: { settings: 'source' } },
    ...(IS_NATIVE ? [] : [{ id: 'set:x:viewer', ic: '🤝', t: L('Viewer keys (read-only access for a caseworker)', 'Clés de lecture (accès pour l’intervenant)'), d: L('Settings → Sharing & viewers', 'Paramètres → Partage'), kw: 'viewer key share caseworker grandparent read only', go: { settings: 'sharing' } }]),
    { id: 'set:x:priv', ic: '🔒', t: L('Private notes', 'Notes privées'), d: L('Settings → Notes & privacy: a second notes box only the family sees', 'Paramètres → Notes et confidentialité'), kw: 'private notes secret family only translate', go: { settings: 'notes', find: L('Private notes', 'Notes privées') } },
    { id: 'set:x:features', ic: '👶', t: L('Turn features on or off', 'Activer ou désactiver des fonctions'), d: L('Settings → Child & features', 'Paramètres → Enfant et fonctions'), kw: 'features modules enable disable turn on off hide', go: { settings: 'profile' } });
  SR_SET = { lang: S.lang, items }; return items;
}
/* ── searching each kind ── */
function srRun(q){
  const Q = srQuery(q); if (!Q) return null; const res = {};
  const feats = [...srFeatures(), ...srCards()].filter((x, i, a) => a.findIndex(y => srNorm(y.t) === srNorm(x.t)) === i);
  const go = loose => { const rank = (list, fields, min = 1.2) => list.map(x => ({ x, s: srScore(Q, fields(x), loose) })).filter(r => r.s >= min).sort((a, b) => b.s - a.s).map(r => r.x);
    res.features = rank(feats, x => [[x.t, 1.3], [x.kw, 1], [x.d, 0.6]], 1.3);
    res.reports = rank(srReports(), x => [[x.t, 1.3], [x.kw, 1], [x.d, 0.6]], 1.3);
    res.settings = rank(srSettings(), x => [[x.t, 1.3], [x.kw, 1], [x.d, 0.5]], 1.4); };
  go(false); if (res.features.length + res.reports.length + res.settings.length < 2) { go(true); res.loose = true; }
  // logs: newest first among good matches
  const priv = !viewOnly(), evs = DATA.events.filter(e => e.d != null);
  res.logs = evs.map(e => { const s = srScore(Q, [[catL(e.cat) + ' ' + e.cat, 1.1], [e.notes, 1], [priv ? e.priv : '', 1], [e.tags.map(t => tagL(t) + ' ' + t).join(' '), 0.9], [e.raw?.present, 0.9], [e.raw?.givenby, 0.8], [e.raw?.value, 0.6]]); return { e, s }; })
    .filter(r => r.s >= 1.4).sort((a, b) => (b.s >= 2.5) - (a.s >= 2.5) || b.e.s - a.e.s).map(r => r.e);
  if (typeof moneyRows === 'function' && mod('money') && !viewOnly()) res.logs.push(...moneyRows().filter(r => srScore(Q, [[r.note, 1], [r.type && typeof expType === 'function' ? expType(r.type).n() : '', 0.9], [r.kind, 0.6]]) >= 1.4).sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(r => ({ money: r })));
  res.summaries = typeof DS !== 'undefined' && !viewOnly() ? Object.entries(DS.txt || {}).map(([iso, x]) => ({ iso, text: x.text || '', s: srScore(Q, [[x.text, 1]]) })).filter(r => r.s >= 1.4).sort((a, b) => b.iso.localeCompare(a.iso)) : [];
  res.help = CHANGELOG.flatMap(c => (S.lang === 'fr' ? c.fr : c.en).map((t, i) => ({ v: c.v, date: c.date, t, i }))).map(x => ({ x, s: srScore(Q, [[x.t, 1]]) })).filter(r => r.s >= 1.8).map(r => r.x).slice(0, 60);
  return { Q, res };
}
const srOff = x => x.mod && !mod(x.mod);
function srRowHTML(kind, x, Q){
  if (kind === 'logs') {
    if (x.money) { const r = x.money; return `<button type="button" class="srow" data-sgo="money:${esc(r.id)}"><span class="sic">💵</span><span class="stx"><b>${esc(r.kind === 'expense' && typeof expType === 'function' ? expType(r.type).n() : r.kind)}${r.amount ? ' · ' + esc(fmt$(num$(r.amount))) : ''}</b><small>${esc(r.date || '')}${r.note ? ' · ' : ''}${srMark(r.note || '', Q)}</small></span></button>`; }
    const e = x, txt = [e.notes, !viewOnly() && e.priv ? '🔒 ' + e.priv : '', e.tags.length ? e.tags.map(tagL).join(', ') : '', e.raw?.present ? '👥 ' + e.raw.present : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="srow" data-sgo="ev:${e.id}"><span class="sic">${cat(e.cat).icon || '•'}</span><span class="stx"><b>${esc(catL(e.cat))}${e.milk != null ? ' · ' + fmtOz(e.milk) : ''}</b><small>${esc(fmtDay(e.d, { weekday: 'short', month: 'short', day: 'numeric', year: e.d < todayIdx() - 300 ? 'numeric' : undefined }))}${e.allDay ? '' : ' ' + fmtTime(e.st)}${txt ? ' · ' : ''}${srMark(txt, Q)}</small></span></button>`;
  }
  if (kind === 'summaries') return `<button type="button" class="srow" data-sgo="ds:${x.iso}"><span class="sic">📝</span><span class="stx"><b>${esc(fmtDay(parseDate(x.iso), { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }))}</b><small>${srMark(x.text.replace(/\s+/g, ' '), Q, 180)}</small></span></button>`;
  if (kind === 'help') return `<button type="button" class="srow" data-sgo="cl:${esc(x.v)}"><span class="sic">✨</span><span class="stx"><b>v${esc(x.v)} · ${esc(x.date || '')}</b><small>${srMark(x.t.replace(/<[^>]+>/g, ''), Q, 200)}</small></span></button>`;
  const off = srOff(x);
  return `<button type="button" class="srow${off ? ' off' : ''}" data-sgo="it:${esc(x.id)}"><span class="sic">${x.ic || '•'}</span><span class="stx"><b>${srMark(x.t, Q)}</b><small>${off ? `<em>${L('Turned off · tap to turn it on in Settings', 'Désactivé · touchez pour l’activer dans les Paramètres')}</em> · ` : ''}${srMark(x.d || '', Q, 160)}</small></span><span class="sgo" aria-hidden="true">›</span></button>`;
}
function srRender(){
  const box = $('#srBody'); if (!box) return;
  const per = S.searchMax || 5, q = SRCH.q.trim();
  $('#srKinds').innerHTML = SRCH_KINDS.map(([k, ic, en, fr]) => `<button type="button" class="m2pill${SRCH.kind === k ? ' on' : ''}" data-skind="${k}">${ic} ${esc(L(en, fr))}<span class="scnt" data-scnt="${k}"></span></button>`).join('');
  if (!q) {
    const rec = (UI.srRecent || []).slice(0, 8);
    box.innerHTML = `${rec.length ? `<div class="srsec"><h4>${L('Recent', 'Récentes')}</h4><div class="m2pills">${rec.map(r => `<button type="button" class="m2pill" data-sre="${esc(r)}">↺ ${esc(r)}</button>`).join('')}</div></div>` : ''}
      <div class="srsec"><h4>${L('Try', 'Essayez')}</h4><div class="m2pills">${[L('teeth', 'dents'), IS_NATIVE ? L('google sheet', 'feuille google') : L('apps script', 'apps script'), L('poop', 'caca'), L('milk report', 'rapport lait'), L('viewer key', 'clé de lecture'), L('receipt', 'reçu')].map(r => `<button type="button" class="m2pill" data-sre="${esc(r)}">${esc(r)}</button>`).join('')}</div></div>
      <p class="faint srtip">${L('Search features, your entries (notes, private notes, tags, who was there), day summaries, reports and settings. Small typos are fine.', 'Cherchez les fonctions, vos entrées (notes, notes privées, étiquettes, qui était là), les résumés, les rapports et les paramètres. Les petites fautes passent.')}</p>`;
    return;
  }
  const r = srRun(q); if (!r) return; const { Q, res } = r;
  const order = ['features', 'logs', 'summaries', 'reports', 'settings', 'help'], total = order.reduce((t, k) => t + res[k].length, 0);
  order.forEach(k => { const el = $(`[data-scnt="${k}"]`); if (el) el.textContent = res[k].length ? ' ' + res[k].length : ''; }); const all = $('[data-scnt="all"]'); if (all) all.textContent = total ? ' ' + total : '';
  const show = SRCH.kind === 'all' ? order : [SRCH.kind];
  const secs = show.filter(k => res[k].length).map(k => { const [, ic, en, fr] = SRCH_KINDS.find(x => x[0] === k), list = res[k], lim = SRCH.kind === 'all' && !SRCH.more[k] ? per : SRCH.more[k] ? list.length : Math.max(per, 50);
    return `<div class="srsec"><h4>${ic} ${esc(L(en, fr))} <span class="faint">${list.length}</span></h4>${list.slice(0, lim).map(x => srRowHTML(k, x, Q)).join('')}
      ${list.length > lim ? `<button type="button" class="linkbtn srmore" data-smore="${k}">${L(`Show all ${list.length}`, `Voir les ${list.length}`)} ›</button>` : ''}</div>`; }).join('');
  box.innerHTML = secs || `<p class="faint srtip">${L(`Nothing for “${esc(q)}”. Try another word: the search knows synonyms (poop, stool, caca) and small typos.`, `Rien pour « ${esc(q)} ». Essayez un autre mot.`)}</p>`;
  box.insertAdjacentHTML('beforeend', `<div class="srper faint">${L('Results per section', 'Résultats par section')} ${[5, 10, 20].map(n => `<button type="button" class="m2pill${per === n ? ' on' : ''}" data-sper="${n}">${n}</button>`).join('')}</div>`);
}
/* ── going to a result ── */
function srFlash(el){ if (!el) return; const c = el.closest('.m2fold'); if (c && !c.classList.contains('open')) { c.classList.add('open'); UI.m2open ||= {}; UI.m2open[c.dataset.fold] = true; saveUI(); }
  el.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }); const t = el.closest('.card') || el; t.classList.remove('srflash'); void t.offsetWidth; t.classList.add('srflash'); setTimeout(() => t.classList.remove('srflash'), 2200); }
function srGo(go){
  if (go.fn) return go.fn();
  if (go.ql) return openQuickLogWith({ 'Category': go.ql, 'Start Time': fmtTime(nowMin()), ...(go.tags ? { 'Tags': go.tags } : {}), ...(go.notes ? { 'Notes': go.notes } : {}) });
  if (go.mini) return openMini(typeof go.mini === 'function' ? go.mini() : go.mini);
  if (go.settings) { openSettings(go.settings); if (go.find) setTimeout(() => { const n = srNorm(go.find), el = [...$$('#setPane h4, #setPane .field, #setPane label')].find(x => srNorm(x.textContent).includes(n)); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('srflash'); setTimeout(() => el.classList.remove('srflash'), 2200); } }, 120); return; }
  if (go.view) { if (go.tab && go.view === 'health') { UI.healthTab = go.tab; saveUI(); }
    setView(go.view);
    setTimeout(() => { let el = go.el ? $(`#v-${go.view} ${go.el}`) || $(go.el) : null;
      if (go.card) el = [...$$(`#v-${go.view} .card`)].find(c => c.querySelector('h2')?.textContent.replace(/\s+/g, ' ').trim() === go.card);
      if (go.click) { const b = $(go.click); if (b) return b.click(); }
      if (el) srFlash(el); }, 120); }
}
function srOpen(item){
  const q = SRCH.q.trim(); if (q) { UI.srRecent = [q, ...(UI.srRecent || []).filter(x => x !== q)].slice(0, 8); saveUI(); }
  closeSearch();
  if (srOff(item)) return openSettings('profile');
  if (item.log && !canLog()) return toast(L('This is a view-only connection — logging is done by the family', 'Accès en lecture seulement — la famille fait les entrées'));
  srGo(item.go);
}
function openSearch(q){
  if (!$('#mSearch')) return; hideTip?.(); closeMore?.();
  if (q != null) SRCH.q = q; SRCH.more = {}; openModal('mSearch'); const i = $('#srQ'); i.value = SRCH.q; i.placeholder = IS_NATIVE ? L('Search: teeth, milk, a word in your notes…', 'Chercher : dents, lait, un mot de vos notes…') : L('Search: teeth, apps script, a word in your notes…', 'Chercher : dents, apps script, un mot de vos notes…'); srRender();
  setTimeout(() => { i.focus(); i.select(); }, 60);
}
function closeSearch(){ $('#mSearch')?.classList.remove('on'); if (!$('.modal.on') && !$('.sheet.on') && drawerDay == null) $('#scrim').classList.remove('on'); }
(() => {
  const m = $('#mSearch'); if (!m) return;
  const run = debounce(() => { SRCH.more = {}; srRender(); }, 140);
  $('#srQ').addEventListener('input', e => { SRCH.q = e.target.value; run(); });
  $('#srQ').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('#srBody .srow'); if (b) b.click(); } if (e.key === 'Escape') closeSearch(); });
  m.addEventListener('click', e => {
    const k = e.target.closest('[data-skind]'); if (k) { SRCH.kind = k.dataset.skind; SRCH.more = {}; haptic(5); return srRender(); }
    const mo = e.target.closest('[data-smore]'); if (mo) { SRCH.more[mo.dataset.smore] = true; return srRender(); }
    const pe = e.target.closest('[data-sper]'); if (pe) { S.searchMax = +pe.dataset.sper; saveSettings(); return srRender(); }
    const re = e.target.closest('[data-sre]'); if (re) { SRCH.q = re.dataset.sre; $('#srQ').value = SRCH.q; return srRender(); }
    if (e.target.closest('[data-sclear]')) { SRCH.q = ''; $('#srQ').value = ''; $('#srQ').focus(); return srRender(); }
    const g = e.target.closest('[data-sgo]'); if (!g) return; const [t, ...rest] = g.dataset.sgo.split(':'), id = rest.join(':');
    if (t === 'ev') { const ev = evById(id); const q = SRCH.q.trim(); if (q) { UI.srRecent = [q, ...(UI.srRecent || []).filter(x => x !== q)].slice(0, 8); saveUI(); } closeSearch(); if (ev) openDrawer(ev.d, ev.id); return; }
    if (t === 'ds') { closeSearch(); return openDaySum(parseDate(id)); }
    if (t === 'cl') { closeSearch(); openSettings('about'); return setTimeout(() => { const el = [...$$('#setPane *')].find(x => x.children.length < 3 && x.textContent.trim().startsWith('v' + id)); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('srflash'); } }, 150); }
    if (t === 'money') { closeSearch(); const r = moneyRows().find(x => String(x.id) === id); setView('money'); if (r) { UIM.m = monthOf(r.for && r.kind === 'stipend' ? r.for + '-01' : r.date); renderMoney(); setTimeout(() => { if (typeof mfOpen === 'function' && !viewOnly()) mfOpen(r.kind, r); }, 120); } return; }
    if (t === 'it') { const all = [...srFeatures(), ...srReports(), ...srSettings(), ...srCards()], it = all.find(x => x.id === id); if (it) srOpen(it); }
  });
  $('#btnSearch')?.addEventListener('click', () => openSearch());
  document.addEventListener('keydown', e => {
    if ((e.key === '/' && !e.target.closest?.('input,textarea,select,[contenteditable]')) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      if ($('#mSearch').classList.contains('on')) return; e.preventDefault(); openSearch(); } });
})();
