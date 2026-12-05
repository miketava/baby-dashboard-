/* ───────────── Tags in the app's language (2.9.7) ─────────────
   Tags are stored in English, lowercase, as the Daily Log schema asks. In French they show with these names; tags
   outside the schema (foods, health words, anything typed) go through the same translation pass as notes and are
   kept in the Sheet's Translations tab. Medication names are never translated. Search matches both languages. */
const TAG_FR = {
  // breastfeed, milk
  left: 'gauche', right: 'droite', formula: 'préparation', breastmilk: 'lait maternel', 'new-food': 'nouvel aliment',
  // reactions
  clingy: 'collant·e', upset: 'contrarié·e', 'upset-at-handover': 'contrarié·e à la passation', tantrum: 'crise', crying: 'pleurs',
  inconsolable: 'inconsolable', regression: 'régression', 'night-terror': 'terreur nocturne', aggressive: 'agressif·ve', hitting: 'frappe',
  biting: 'morsure', withdrawn: 'renfermé·e', 'not-eating': 'ne mange pas', fussy: 'grognon·ne', screaming: 'cris',
  'separation-anxiety': 'angoisse de séparation', happy: 'joyeux·se', settled: 'apaisé·e', calm: 'calme', playful: 'enjoué·e',
  content: 'content·e', smiling: 'souriant·e', engaged: 'attentif·ve', affectionate: 'affectueux·se',
  // handover
  'drop-off': 'dépôt', 'pick-up': 'récupération', agency: 'agence', parent: 'parent', caregiver: 'famille d’accueil', 'on-time': 'à l’heure', late: 'en retard',
  // milestones
  motor: 'motricité', speech: 'langage', feeding: 'alimentation', social: 'social',
  // diapers
  'light pee': 'peu de pipi', 'medium pee': 'pipi moyen', 'heavy pee': 'beaucoup de pipi', hard: 'dur', formed: 'moulé', soft: 'tendre', loose: 'mou', watery: 'liquide',
  // health
  'head-bump': 'bosse à la tête', rash: 'éruption', mild: 'léger', ear: 'oreille', teething: 'poussée dentaire', fever: 'fièvre', cough: 'toux',
  cold: 'rhume', congestion: 'congestion', vomit: 'vomissement', vomiting: 'vomissements', diarrhea: 'diarrhée', bruise: 'ecchymose', scratch: 'égratignure',
  fall: 'chute', bump: 'bosse', allergy: 'allergie', eczema: 'eczéma', 'runny-nose': 'nez qui coule',
  // soothing
  'on-own': 'seul·e', rocking: 'bercer', holding: 'dans les bras', walking: 'marcher', lullaby: 'berceuse', humming: 'fredonner', shushing: 'chut',
  'white-noise': 'bruit blanc', story: 'histoire', patting: 'tapoter', 'back-rub': 'frotter le dos', pacifier: 'suce', milk: 'lait', lovey: 'doudou',
  stroller: 'poussette', contact: 'peau à peau',
  // play
  books: 'livres', blocks: 'blocs', stacking: 'empiler', puzzle: 'casse-tête', balls: 'ballons', music: 'musique', 'toys-with-sounds': 'jouets sonores',
  peekaboo: 'coucou', pretend: 'faire semblant', sensory: 'sensoriel', mirror: 'miroir', cars: 'autos', outdoors: 'dehors', water: 'eau',
  'crawling-climbing': 'ramper-grimper', alone: 'seul·e', 'with-an-adult': 'avec un adulte', 'with-other-kids': 'avec d’autres enfants',
  short: 'courte', medium: 'moyenne', long: 'longue',
  // family contact
  text: 'texto', phone: 'téléphone', call: 'appel', email: 'courriel', video: 'vidéo', 'in-person': 'en personne', 'from-family': 'de la famille',
  'to-family': 'vers la famille', mom: 'mère', dad: 'père', grandparent: 'grand-parent', relative: 'proche', food: 'nourriture', sleep: 'sommeil',
  nap: 'sieste', teeth: 'dents', health: 'santé', meds: 'médicaments', diaper: 'couche', milestone: 'étape', 'photo-request': 'demande de photo',
  'video-request': 'demande de vidéo', update: 'nouvelles', schedule: 'horaire', visit: 'visite', clothing: 'vêtements', gift: 'cadeau', other: 'autre',
  basic: 'simple', 'in-depth': 'approfondie', 'follow-up': 'suivi', answered: 'répondu', 'photo-sent': 'photo envoyée', 'video-sent': 'vidéo envoyée',
  'no-reply-needed': 'aucune réponse requise', 'referred-to-worker': 'référé à l’intervenant·e', declined: 'refusé',
  // check-in keys and values
  vocal: 'vocalise', sounds: 'sons', when: 'quand', understands: 'comprend', progress: 'progrès', smiles: 'sourires', 'smile-when': 'sourit quand',
  seeks: 'recherche', reaches: 'tend les bras', soothed: 'apaisé·e', others: 'autres', hunger: 'faim', full: 'rassasié·e', amount: 'quantité', self: 'seul·e',
  attention: 'attention', flits: 'papillonne', interests: 'intérêts', with: 'avec', naps: 'siestes', 'falls-asleep': 's’endort', wakings: 'réveils',
  comfort: 'réconfort', asked: 'demandé', respectful: 'respectueux', agreement: 'entente', issue: 'enjeu',
  'not-much': 'peu', some: 'un peu', 'a-lot': 'beaucoup', coos: 'roucoule', babbles: 'babille', syllables: 'syllabes', words: 'mots', imitates: 'imite',
  laughs: 'rit', play: 'jeu', meals: 'repas', bath: 'bain', 'diaper-change': 'changement de couche', 'when-upset': 'contrarié·e', 'on-waking': 'au réveil',
  'not-yet': 'pas encore', sometimes: 'parfois', often: 'souvent', rarely: 'rarement', yes: 'oui', no: 'non', faces: 'visages', songs: 'chansons',
  reunion: 'retrouvailles', 'not-really': 'pas vraiment', partly: 'en partie', 'at-ease': 'à l’aise', wary: 'méfiant·e', fussing: 's’agite',
  'reaching-for-food': 'tend la main vers la nourriture', 'mouth-open': 'bouche ouverte', 'lip-smacking': 'claque des lèvres', signing: 'signes',
  'at-the-high-chair': 'à la chaise haute', 'turns-away': 'se détourne', 'pushes-away': 'repousse', 'slows-down': 'ralentit', 'plays-with-food': 'joue avec la nourriture',
  'closes-mouth': 'ferme la bouche', 'throws-food': 'lance la nourriture', 'less-than-usual': 'moins que d’habitude', usual: 'comme d’habitude',
  'more-than-usual': 'plus que d’habitude', trying: 'essaie', 'under-1-min': 'moins de 1 min', '1-5-min': '1 à 5 min', '5-plus-min': 'plus de 5 min',
  easy: 'facile', rough: 'difficile', 'on-her-own': 'seule', rocked: 'bercée', held: 'dans les bras', fed: 'nourrie', patted: 'tapotée',
  'in-stroller': 'en poussette', 'in-car': 'en auto', '3-plus': '3 et plus', none: 'aucun', mostly: 'surtout', 'not-applicable': 's.o.',
  'too-often': 'trop souvent', 'asked-for-photos': 'a demandé des photos', 'outside-agreed-times': 'hors des heures convenues', tone: 'ton',
  // common foods
  eggs: 'œufs', toast: 'rôtie', banana: 'banane', apple: 'pomme', applesauce: 'compote de pommes', pear: 'poire', avocado: 'avocat', yogurt: 'yogourt',
  cheese: 'fromage', bread: 'pain', rice: 'riz', pasta: 'pâtes', oatmeal: 'gruau', cereal: 'céréales', chicken: 'poulet', beef: 'bœuf', pork: 'porc',
  fish: 'poisson', salmon: 'saumon', tofu: 'tofu', beans: 'haricots', peas: 'pois', carrots: 'carottes', carrot: 'carotte', broccoli: 'brocoli',
  'sweet-potato': 'patate douce', potato: 'pomme de terre', squash: 'courge', strawberries: 'fraises', blueberries: 'bleuets', berries: 'petits fruits',
  mango: 'mangue', peach: 'pêche', watermelon: 'melon d’eau', cucumber: 'concombre', tomato: 'tomate', pancakes: 'crêpes', waffles: 'gaufres',
  muffin: 'muffin', crackers: 'craquelins', puffs: 'bouchées soufflées', soup: 'soupe', 'peanut-butter': 'beurre d’arachide', juice: 'jus',
};
const TAG_EN = Object.fromEntries(Object.entries(TAG_FR).map(([k, v]) => [v.toLowerCase(), k]));
const tagWords = t => String(t).replace(/[-_]+/g, ' ').trim();
/** Is this a medication name (never translated)? */
const tagIsMed = t => (S.meds || []).some(m => String(m.name || '').toLowerCase().replace(/\s+/g, '-') === t) || DATA.events.some(e => e.k === 'meds' && e.tags.includes(t));
/** One tag in the app's language. */
function tagL(t){
  t = String(t || ''); if (!t) return t;
  const kv = t.match(/^([^=]+)=(.+)$/);
  if (kv) return `${tagL(kv[1])}: ${kv[2].split('+').map(tagL).join(', ')}`;
  if (FRL()) { if (TAG_FR[t]) return TAG_FR[t]; if (tagIsMed(t)) return t; const x = TR.get(trKey('fr', tagWords(t))); return x && x.trim() ? x.trim().toLowerCase() : tagWords(t); }
  if (TAG_EN[t]) return tagWords(TAG_EN[t]);
  const x = trOn() ? TR.get(trKey('en', tagWords(t))) : ''; return x && x.trim() ? x.trim().toLowerCase() : tagWords(t);
}
const tagsL = tags => tags.map(tagL);
/** Tags still needing a translation into `to` (outside the vocabulary, not medication names). */
function tagTexts(events, to){
  const out = new Set();
  events.forEach(e => { if (e.k === 'meds') return; e.tags.forEach(t => { if (/=/.test(t) || (to === 'fr' ? TAG_FR[t] : TAG_EN[t])) return;
    const w = tagWords(t); if (w.length < 3 || tagIsMed(t)) return;
    if (to === 'en' && !(langOf(w) === 'fr' || TAG_EN[w.toLowerCase()])) return;   // tags are English unless clearly French
    if (to === 'en' && TAG_EN[w.toLowerCase()]) return; out.add(w); }); });
  return [...out];
}
/** Search: does the event match in either language (original or translated note, tag or its name)? */
function qMatchAny(e, q){
  if ((e.notes || '').toLowerCase().includes(q)) return true;
  if (e.notes && trOn()) for (const to of ['fr', 'en']) { const x = TR.get(trKey(to, String(e.notes).trim())); if (x && x.toLowerCase().includes(q)) return true; }
  return e.tags.some(t => t.includes(q) || tagWords(t).includes(q) || (TAG_FR[t] || '').toLowerCase().includes(q) || (TR.get(trKey('fr', tagWords(t))) || '').toLowerCase().includes(q) || (TR.get(trKey('en', tagWords(t))) || '').toLowerCase().includes(q));
}
