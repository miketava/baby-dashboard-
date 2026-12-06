/* ═════════════════════════════════════════════════════════════════════════════
   3.18.0 — MORE BADGES for the features since 3.7: stories, screen time, grooming & creams, potty, pumping &
   the stash, app use, and Trophy Case (badges earned, with fixed tiers that keep growing as badges are added).
   A badge that can't be earned on this family's path or setup (pumping on the placement path, potty before the
   module is on…) isn't shown, so it never counts toward Trophy Case.
   ═════════════════════════════════════════════════════════════════════════════ */
const achEod = iso => parseDate(iso) * DAY + 23 * 60;   // a day's badges land at 11 pm
/** Days in a row where ok(D) holds, over days → steps (best run kept). */
function achDayRun(days, ok){ const items = []; let run = 0, prev = null;
  days.slice().sort((a, b) => a - b).forEach(D => { if (!ok(D)) { prev = null; return; } run = prev != null && D === prev + 1 ? run + 1 : 1; prev = D; items.push({ at: D * DAY + 23 * 60, x: run }); });
  return achProg(items, 'max'); }
const achBooks = evs => evs.filter(e => e.k === 'book').map(e => ({ e, c: bookInfo(e) }));
const achStash = k => (S.stash?.hist || []).filter(h => h[1] === k).map(h => ({ at: achEod(h[0]), x: h[2] || 1 }));
/** The screen limit on day D: their own, or by age that day (CPS: none under 2, 1 h to 5, then 2 h). */
function scrLimitOn(D){ const own = S.screen?.limit?.[kidIdx()]; if (own === '' || own === 'none') return null; if (own != null && !isNaN(+own)) return +own;
  const dob = childDob(); if (!dob) return 60; const mo = (D - parseDate(dob)) / 30.44; return mo < 24 ? 0 : mo < 60 ? 60 : 120; }
const achPumpOn = c => c.path !== 'placement' && typeof breastOn === 'function' && breastOn();
/** Fixed Trophy Case thresholds. Never change one: add a new, higher one when the catalogue grows past the last. */
const TROPHY_TIERS = [5, 10, 20, 30, 40, 50, 60, 75];

ACHIEVEMENTS.push(
  /* books */
  { id:'bookworm', ic:'🐛', n:['Bookworm', 'Rat de bibliothèque'], d:['Stories read, re-reads included. Every “again!” counts.', 'Histoires lues, relectures comprises. Chaque « encore! » compte.'],
    tiers:[10, 50, 200, 500, 1000], show: () => mod('books'), calc: evs => achProg(achBooks(evs).map(({ e, c }) => ({ at: e.s, x: c.times }))) },
  { id:'library', ic:'📚', n:['Library Card', 'Carte de bibliothèque'], d:['Different books read to her.', 'Livres différents lus pour elle.'],
    tiers:[5, 12, 20, 40, 75], show: () => mod('books'), calc: evs => achDistinct(achBooks(evs).map(({ e, c }) => ({ at: e.s, key: c.title }))) },
  { id:'again', ic:'🔁', n:['Again! Again!', 'Encore! Encore!'], d:['Stories read three times or more in a row. You know every word by now.', 'Histoires lues trois fois ou plus de suite. Vous les savez par cœur.'],
    tiers:[1, 10, 50, 150], show: () => mod('books'), calc: evs => achCount(achBooks(evs).filter(x => x.c.times >= 3).map(x => x.e), () => true) },
  { id:'reader', ic:'🌱', n:['A Reader Growing', 'Lecteur en herbe'], d:['Reading steps reached: listening, turning pages, pointing when asked, naming things, reading along, picking the book herself.', 'Étapes de lecture atteintes : écouter, tourner les pages, pointer quand on demande, nommer, lire avec vous, choisir le livre elle-même.'],
    tiers:[1, 2, 3, 4, 5, 6], show: () => mod('books'), calc: evs => achDistinct(achBooks(evs).flatMap(({ e, c }) => c.engage.filter(g => BOOK_STEPS.includes(g)).map(g => ({ at: e.s, key: g })))) },
  { id:'bedtimestory', ic:'🌙', n:['Once Upon a Bedtime', 'Il était une fois au dodo'], d:['Days in a row with a bedtime story. Your best run is kept.', 'Jours d’affilée avec une histoire au coucher. Votre meilleure série est gardée.'],
    tiers:[3, 7, 30, 100], unit:'days', show: () => mod('books'), calc: evs => achRun(evs, es => es.some(e => e.k === 'book' && bookInfo(e).moment === 'bedtime')) },
  /* screen time */
  { id:'sensei', ic:'🧘', n:['Screen Sensei', 'Maître de l’écran'], d:['Days with screen time logged that stayed within the day’s limit (video calls don’t count, background TV counts half).', 'Jours avec du temps d’écran noté qui sont restés sous la limite (les appels vidéo ne comptent pas, la télé en fond compte à moitié).'],
    tiers:[5, 25, 100, 250], unit:'days', show: () => mod('screen'),
    calc: evs => { const by = new Map(); evs.filter(e => e.k === 'screen' && (e.t != null || e.st == null)).forEach(e => by.set(e.d, (by.get(e.d) || 0) + scrInfo(e).min));
      return achProg([...by].filter(([D, m]) => D < todayIdx() && (scrLimitOn(D) == null || m <= scrLimitOn(D) + 0.5)).map(([D]) => ({ at: D * DAY + 23 * 60, x: 1 }))); } },
  { id:'critic', ic:'🍿', n:['Couch Critic', 'Critique de salon'], d:['Different shows and videos she has rated with stars.', 'Émissions et vidéos différentes notées avec des étoiles.'],
    tiers:[3, 10, 25, 50], show: () => mod('screen'), calc: evs => achDistinct(evs.filter(e => e.k === 'screen' && scrStars(e.outcome)).map(e => ({ at: achAt(e), key: scrInfo(e).content }))) },
  /* grooming & creams */
  { id:'claws', ic:'💅', n:['Nail Whisperer', 'Charmeur d’ongles'], d:['Nail trims. Every tiny claw tamed without a fight (or with one).', 'Coupes d’ongles. Chaque petite griffe domptée, avec ou sans combat.'],
    tiers:[5, 25, 100, 250], show: () => mod('grooming'), calc: evs => achCount(evs, e => e.k === 'groom' && e.tags.includes('nails')) },
  { id:'dremel', ic:'🛠️', n:['Dremel Daredevil', 'As de la ponceuse'], d:['Nails done with the grinder. Power tools on a baby: brave.', 'Ongles faits à la ponceuse. Un outil électrique sur un bébé : courageux.'],
    tiers:[5, 25, 100], show: () => mod('grooming') && (DATA.events || []).some(e => e.k === 'groom' && e.tags.includes('grinder')), calc: evs => achCount(evs, e => e.k === 'groom' && e.tags.includes('grinder')) },
  { id:'snip', ic:'💇', n:['Snip Snip', 'Cric crac'], d:['Haircuts, at home or at the salon.', 'Coupes de cheveux, à la maison ou au salon.'],
    tiers:[1, 5, 12, 24], show: () => mod('grooming'), calc: evs => achCount(evs, e => e.k === 'groom' && e.tags.includes('haircut')) },
  { id:'lotion', ic:'🧴', n:['Lotion Motion', 'Crème de la crème'], d:['Cream applications checked off.', 'Applications de crème cochées.'],
    tiers:[10, 50, 250, 1000], show: () => mod('grooming') && creams().length > 0, calc: evs => achCount(evs, e => e.k === 'groom' && e.tags.includes('cream')) },
  { id:'creamrun', ic:'✨', n:['Smooth Operator', 'Peau de pêche'], d:['Days in a row with every cream done as many times as planned. Your best run is kept.', 'Jours d’affilée où chaque crème a été mise autant de fois que prévu. Votre meilleure série est gardée.'],
    tiers:[3, 7, 14, 30], unit:'days', show: () => mod('grooming') && creams().length > 0,
    calc: () => { const cs = creams(), from = Math.min(...cs.map(c => c.from ? parseDate(c.from) : todayIdx() - 60)), days = []; for (let D = Math.max(from, todayIdx() - 400); D <= todayIdx(); D++) days.push(D);
      return achDayRun(days, D => { const act = cs.filter(c => creamActive(c, D)); return act.length > 0 && act.every(c => creamUses(c, D) >= (+c.perDay || 1)); }); } },
  /* potty */
  { id:'porcelain', ic:'🚽', n:['Porcelain Pro', 'Pro du petit pot'], d:['Pees and poops in the potty.', 'Pipis et cacas dans le pot.'],
    tiers:[1, 10, 50, 200, 500], show: () => mod('potty'), calc: evs => achCount(evs, e => e.k === 'potty' && e.tags.includes('in-potty')) },
  { id:'dryspell', ic:'🏜️', n:['Dry Spell', 'Période sèche'], d:['Days in a row of potty tries without an accident. Your best run is kept.', 'Jours d’affilée d’essais au pot sans accident. Votre meilleure série est gardée.'],
    tiers:[3, 7, 14, 30], unit:'days', show: () => mod('potty'), calc: evs => achRun(evs, es => es.some(e => e.k === 'potty') && !es.some(e => e.k === 'potty' && e.tags.includes('accident'))) },
  /* pumping & the stash (not on the placement path) */
  { id:'liquidgold', ic:'🥛', n:['Liquid Gold', 'Or liquide'], d:['Milk pumped, added up.', 'Lait tiré, additionné.'],
    tiers:[1, 10, 50, 100, 250], unit:'L', show: achPumpOn, calc: evs => achProg(evs.filter(e => e.k === 'pump').map(e => ({ at: achAt(e), x: (pumpInfo(e).oz || 0) * OZ_ML / 1000 }))) },
  { id:'tetris', ic:'🧊', n:['Freezer Tetris', 'Tetris du congélo'], d:['Portions added to the milk stash. Somehow there’s always room for one more.', 'Portions ajoutées à la réserve. Il y a toujours de la place pour une de plus.'],
    tiers:[5, 25, 100, 250], h:true, show: achPumpOn, calc: () => achProg(achStash('add')) },
  { id:'fifo', ic:'📦', n:['First In, First Out', 'Premier entré, premier sorti'], d:['Bottles given from the stash, oldest first.', 'Biberons donnés de la réserve, les plus vieux d’abord.'],
    tiers:[5, 25, 100, 250], h:true, show: achPumpOn, calc: () => achProg(achStash('feed')) },
  { id:'inspector', ic:'🔦', n:['Stash Inspector', 'Inspecteur de réserve'], d:['Times the stash was checked and confirmed still right.', 'Fois où la réserve a été vérifiée et confirmée.'],
    tiers:[3, 10, 30, 100], h:true, show: achPumpOn, calc: () => achProg(achStash('check')) },
  /* the app itself */
  { id:'poweruser', ic:'📱', h:true, n:['Power User', 'Utilisateur assidu'], d:['Hours with CribSheets open on screen, every phone and computer together. Huckleberry who?', 'Heures avec CribSheets à l’écran, tous les téléphones et ordinateurs ensemble.'],
    tiers:[1, 5, 10, 25, 50, 100], unit:'h', show: () => typeof useRows === 'function',
    calc: () => { const by = new Map(); useRows().forEach(r => by.set(r.date, (by.get(r.date) || 0) + (+r.min || 0))); return achProg([...by].map(([d, m]) => ({ at: achEod(d), x: m / 60 }))); } },
  /* the meta badge: always last */
  { id:'trophy', ic:'🏆', h:true, meta:true, n:['Trophy Case', 'Vitrine à trophées'], d:['Badges earned (at least their first tier). Badges you can’t get on your path never show, so they never count. The tiers never move: new, higher ones appear as new badges arrive.', 'Badges obtenus (au moins leur premier palier). Les badges impossibles selon votre parcours ne s’affichent pas et ne comptent donc pas. Les paliers ne bougent jamais : de nouveaux, plus hauts, apparaissent avec les nouveaux badges.'],
    tiers: TROPHY_TIERS,
    tiersFor: list => { const avail = list.filter(r => !achHiddenSet().has(r.a.id)).length; const t = TROPHY_TIERS.filter(x => x <= avail); return t.length ? t : TROPHY_TIERS.slice(0, 1); },
    calc: list => achProg(list.map(r => r.tiers[0]?.at).filter(at => at != null).map(at => ({ at, x: 1 }))) },
);
