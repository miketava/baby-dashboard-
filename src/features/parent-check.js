/* ════════════════════════════════════════════════════════════════════════════════════════════════════════════
   V13 — PARENT CHECK-IN: "Hey Mike, how are *you* doing?" Once a day, in the evening (or once tonight's bedtime is
   logged): sleep in the last 24 h (30-min steps, or "in bits"), meals, water, shower, time for yourself, and how the
   day was (optional, "Stop asking this"). Weekly patterns can bring one kind suggestion, at most once a week; a run
   of rough days shows real help lines. Spec: claude/V13 spec — parent check-in.md.
   PRIVATE: kept on this device only (localStorage bld.parent.v1), per "Who am I" name. Never written to the Sheet,
   the outbound queue, reports, exports, Copy for AI or search. tests/parent_check.test.js keeps it that way.
   ════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const LS_PARENT = 'bld.parent.v1';
let PC = Object.assign({ on: null, mood: true, single: null, time: 18 * 60, nudge: null, skip: null, log: {} }, lsGet(LS_PARENT, null) || {});
const pcSave = () => lsSet(LS_PARENT, PC);
const pcWho = () => String(ME?.name || '').trim();
const pcKey = () => pcWho().toLowerCase() || '_';
const pcLog = () => (PC.log[pcKey()] ||= []);
const pcGet = iso => pcLog().find(x => x.date === iso) || null;
function pcPut(x){
  const log = pcLog().filter(y => y.date !== x.date); log.push(x); log.sort((a, b) => b.date.localeCompare(a.date));
  const cut = isoOf(todayIdx() - 366); PC.log[pcKey()] = log.filter(y => y.date >= cut); pcSave();
}
const pcMain = x => ['b', 'l', 'd'].filter(k => x.meals?.includes(k)).length;
const pcShort = x => x.bits || (x.sleep != null && x.sleep < 300);

/** Off in demo and view-only; new families start with it on, families already logging get a one-time tip first. */
function pcState(){
  if (viewOnly() || DATA.source === 'demo') return 'off';
  if (PC.on == null) {
    const evs = DATA.events || []; if (!evs.length) return 'off';                   // nothing loaded yet: decide later
    const first = Math.min(...evs.map(e => e.d).filter(d => d != null));
    if (first < todayIdx() - 3) return 'intro';
    PC.on = true; pcSave();
  }
  return PC.on ? 'on' : 'off';
}
function pcDue(){
  const T = todayIdx(), iso = isoOf(T);
  return !pcGet(iso) && PC.skip !== iso && (nowMin() >= PC.time || DAYS.get(T)?.bed != null);
}

/* ── wording ── */
const pcHey = () => pcWho() ? L(`Hey ${pcWho()}, how are <i>you</i> doing?`, `Salut ${pcWho()}, et <i>toi</i>, ça va?`) : L('How are <i>you</i> doing?', 'Et <i>vous</i>, ça va?');
function pcHelper(){
  const single = PC.single ?? null;
  if (single === true) return L('a family member or friend', 'un proche ou un ami');
  if (single === false) return L('your partner', 'votre partenaire');
  const who = new Set((DATA.events || []).map(e => String(e.raw?.by || '').trim().toLowerCase()).filter(Boolean));
  return who.size >= 2 ? L('your partner', 'votre partenaire') : L('your partner or someone close', 'votre partenaire ou un proche');
}
const pcHrs = s => s == null ? '—' : s >= 720 ? '12 h+' : `${Math.floor(s / 60)} h${s % 60 ? ' 30' : ''}`;
const pcBand = s => s < 240 ? L('under 4 h', 'moins de 4 h') : s < 360 ? '4–6 h' : s < 480 ? '6–8 h' : L('8 h or more', '8 h ou plus');

/* ── help lines (region-aware; V12: no region saved = Québec). Checked Dec 2026; keep this table current. ── */
function pcResources(){
  const area = S.profile?.region?.area, qc = !area || area === 'QC';
  return [
    ...(qc ? [[L('Info-Social 811, option 2', 'Info-Social 811, option 2'), L('free, 24/7: talk to a social worker', 'gratuit, 24/7 : parler à un intervenant psychosocial'), 'tel:811']]
           : [[L('811 (health line, most provinces)', '811 (ligne santé, la plupart des provinces)'), L('free: talk to a nurse', 'gratuit : parler à une infirmière'), 'tel:811']]),
    [L('Postpartum Support International', 'Postpartum Support International'), L('helpline and online groups for parents, any parent', 'ligne d’aide et groupes en ligne, pour tout parent'), 'https://www.postpartum.net/'],
    [L('988 Suicide Crisis Helpline', 'Ligne 988 de crise suicide'), L('call or text 988, 24/7', 'appel ou texto au 988, 24/7'), 'tel:988'],
  ];
}
const pcResHTML = () => `<ul class="pcres">${pcResources().map(([n, d, u]) => `<li><a href="${u}"${u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><b>${esc(n)}</b></a> · ${esc(d)}</li>`).join('')}</ul>
  <div class="pcfine">${esc(L('In danger right now? Call 911.', 'En danger maintenant? Composez le 911.'))}</div>`;

/* ── weekly patterns → one suggestion, at most once every 7 days (shown on the card) ── */
function pcNudge(){
  const T = todayIdx(), last = PC.nudge?.d ?? -99;
  if (T - last < 7) return PC.nudge?.d === T ? PC.nudge : null;                    // today's stays while the card is up
  const wk = pcLog().filter(x => { const D = parseDate(x.date); return D >= T - 7 && D < T; });
  if (wk.length < 3) return null;
  const n = f => wk.filter(f).length, who = pcHelper();
  const roughN = n(x => x.mood === 'rough'), roughShort = n(x => x.mood === 'rough' && (x.bits || (x.sleep != null && x.sleep < 240)));
  let k = null;
  if (roughN >= 3 || roughShort >= 2) k = 'rough';
  else if (n(pcShort) >= 3) k = 'sleep';
  else if (n(x => pcMain(x) <= 1) >= 3) k = 'meals';
  else if (wk.length >= 4 && n(x => !x.me) >= 4) k = 'me';
  else if (n(x => !x.bits && x.sleep >= 360) >= 5 && n(x => pcMain(x) >= 2) >= 5) k = 'good';
  if (!k) return null;
  PC.nudge = { d: T, k }; pcSave();
  return PC.nudge;
}
function pcNudgeHTML(nd){
  if (!nd) return '';
  const who = pcHelper(), baby = DAYS.get(todayIdx() - 1)?.score?.score >= 75;
  const t = {
    rough: L(`It sounds like it’s been hard lately. You don’t have to manage it alone.`, `On dirait que c’est difficile ces temps-ci. Vous n’avez pas à tout porter seul.`),
    sleep: L(`That’s a lot of short nights this week. Could ${who} take a night feed, or could you nap when baby naps tomorrow?`, `Beaucoup de courtes nuits cette semaine. ${who[0].toUpperCase() + who.slice(1)} pourrait-il prendre un boire de nuit, ou pourriez-vous faire la sieste avec bébé demain?`),
    meals: L(`Easy wins: keep snacks and a water bottle where you feed the baby. Batch-cook, or say yes to that meal someone offered.`, `Petits gestes : gardez collations et bouteille d’eau là où vous nourrissez bébé. Cuisinez en lot, ou acceptez ce repas qu’on vous a offert.`),
    me: L(`Even 10 minutes counts. Could ${who} give you a short break this week?`, `Même 10 minutes, ça compte. ${who[0].toUpperCase() + who.slice(1)} pourrait-il vous offrir une petite pause cette semaine?`),
    good: L(`You’re looking after yourself too. That helps baby.`, `Vous prenez soin de vous aussi. Ça aide bébé.`),
  }[nd.k];
  const pre = baby && nd.k !== 'good' && nd.k !== 'rough' ? L('Baby’s routine is in good shape. Time to look after you. ', 'La routine de bébé va bien. À votre tour. ') : '';
  return `<div class="pcnudge ${nd.k}">${nd.k === 'good' ? '🌟' : nd.k === 'rough' ? '🤍' : '💡'} ${esc(pre + t)}${nd.k === 'rough' ? pcResHTML() : ''}</div>`;
}

/* ── the form (card and My check-in share it); a draft survives re-renders ── */
let PC_DRAFT = null, PC_THANKS = null;
function pcDraft(){
  const iso = isoOf(todayIdx());
  if (!PC_DRAFT || PC_DRAFT.date !== iso) PC_DRAFT = { ...(pcGet(iso) || { date: iso, sleep: 360, bits: false, meals: [], water: false, shower: false, me: false, mood: null }) };
  return PC_DRAFT;
}
function pcFormHTML(){
  const d = pcDraft(), chip = (on, attr, label) => `<button type="button" class="pcchip${on ? ' on' : ''}" ${attr} aria-pressed="${!!on}">${label}</button>`;
  return `<div class="pcq"><div class="pcl">${esc(L('Sleep in the last 24 hours', 'Sommeil dans les dernières 24 heures'))} <b class="pcv">${d.bits ? esc(L('in bits', 'par bouts')) : esc(pcHrs(d.sleep))}</b>${d.bits ? '' : ` <small class="pcband">${esc(pcBand(d.sleep))}</small>`}</div>
      <input type="range" class="pcslide" min="0" max="24" step="1" value="${Math.round((d.sleep ?? 360) / 30)}"${d.bits ? ' disabled' : ''} aria-label="${esc(L('Hours of sleep', 'Heures de sommeil'))}">
      ${chip(d.bits, 'data-pc="bits"', '😴 ' + esc(L('In bits: cat naps, sleeping when baby sleeps', 'Par bouts : siestes, dormir quand bébé dort')))}</div>
    <div class="pcq"><div class="pcl">${esc(L('What have you eaten today?', 'Qu’avez-vous mangé aujourd’hui?'))}</div><div class="pcrow">
      ${[['b', '🍳', 'Breakfast', 'Déjeuner'], ['l', '🥪', 'Lunch', 'Dîner'], ['d', '🍝', 'Dinner', 'Souper'], ['s', '🍎', 'Snacks', 'Collations']].map(([k, ic, en, fr]) => chip(d.meals.includes(k), `data-pcmeal="${k}"`, `${ic} ${esc(L(en, fr))}`)).join('')}</div></div>
    <div class="pcq"><div class="pcl">${esc(L('Today, did you…', 'Aujourd’hui, avez-vous…'))}</div><div class="pcrow">
      ${chip(d.water, 'data-pc="water"', '💧 ' + esc(L('Drink water', 'Bu de l’eau')))}${chip(d.shower, 'data-pc="shower"', '🚿 ' + esc(L('Shower', 'Pris une douche')))}${chip(d.me, 'data-pc="me"', '🧘 ' + esc(L('Have time for yourself', 'Eu du temps pour vous')))}</div>
      <div class="pcfine">${esc(L('Time for yourself: not baby-related. Even 10 minutes counts.', 'Du temps pour vous : rien à voir avec bébé. Même 10 minutes, ça compte.'))}</div></div>
    ${PC.mood ? `<div class="pcq"><div class="pcl">${esc(L('How was today, for you?', 'Et votre journée, pour vous?'))} <small>${esc(L('(optional)', '(facultatif)'))}</small></div><div class="pcrow">
      ${[['good', '🙂', 'Good', 'Bien'], ['okay', '😐', 'Okay', 'Correct'], ['rough', '😞', 'Rough', 'Difficile']].map(([k, ic, en, fr]) => chip(d.mood === k, `data-pcmood="${k}"`, `${ic} ${esc(L(en, fr))}`)).join('')}</div>
      <button type="button" class="pclink" data-pc="nomood">${esc(L('Stop asking this', 'Ne plus demander'))}</button></div>` : ''}
    <div class="pcrow pcend"><button type="button" class="btn primary" data-pc="done">${esc(pcGet(d.date) ? L('Save changes', 'Enregistrer') : L('Done', 'Terminé'))}</button></div>`;
}
const PC_THANKS_TXT = [
  ['Noted. Go drink some water. 💧', 'C’est noté. Allez boire un verre d’eau. 💧'],
  ['Thanks for checking in on yourself. 🤍', 'Merci de prendre de vos nouvelles. 🤍'],
  ['Nice, you looked after yourself today.', 'Bravo, vous avez pris soin de vous aujourd’hui.'],
];
function pcThanks(x){
  if (x.mood === 'rough') return L('Thanks for being honest. Be gentle with yourself tonight. 🤍', 'Merci de votre franchise. Soyez doux avec vous ce soir. 🤍');
  if (pcShort(x)) return L('Short on sleep: can someone give you a stretch tonight?', 'Peu de sommeil : quelqu’un peut-il vous laisser dormir un bon bout ce soir?');
  if (pcMain(x) <= 1) return L('Grab something to eat before bed. You need fuel too.', 'Mangez un petit quelque chose avant de dormir. Vous aussi, il vous faut du carburant.');
  if (!x.water) return L(...PC_THANKS_TXT[0]);
  return L(...PC_THANKS_TXT[(x.me ? 2 : 1)]);
}

/** Clicks and slider moves inside the card or My check-in. Returns true when it re-rendered. */
function pcOnClick(e, rerender){
  const d = pcDraft(), b = e.target.closest('[data-pc],[data-pcmeal],[data-pcmood]'); if (!b) return false;
  const a = b.dataset.pc;
  if (b.dataset.pcmeal) { const k = b.dataset.pcmeal; d.meals = d.meals.includes(k) ? d.meals.filter(m => m !== k) : [...d.meals, k]; }
  else if (b.dataset.pcmood) d.mood = d.mood === b.dataset.pcmood ? null : b.dataset.pcmood;
  else if (a === 'bits' || a === 'water' || a === 'shower' || a === 'me') d[a] = !d[a];
  else if (a === 'nomood') { PC.mood = false; d.mood = null; pcSave(); toast(L('Okay, I won’t ask about your day. You can turn it back on in My check-in.', 'D’accord, je ne demanderai plus. Vous pouvez le réactiver dans Mon bilan.')); }
  else if (a === 'done') {
    const x = { ...d, sleep: d.bits ? null : d.sleep, at: new Date().toISOString() }; pcPut(x); PC_DRAFT = null; PC_THANKS = { date: x.date, t: pcThanks(x) };
    haptic?.(10); if (typeof achCheck === 'function') try { achCheck(); } catch {}
  }
  else if (a === 'skip') { PC.skip = isoOf(todayIdx()); pcSave(); }
  else if (a === 'try') { PC.on = true; pcSave(); }
  else if (a === 'nothanks') { PC.on = false; pcSave(); toast(L('Okay. You can turn it on any time: More → My check-in.', 'D’accord. Vous pouvez l’activer en tout temps : Plus → Mon bilan.')); }
  else if (a === 'open') { openParentCheck(); return true; }
  else return false;
  haptic?.(5); rerender(); return true;
}
function pcOnInput(e){
  if (!e.target.classList.contains('pcslide')) return;
  const d = pcDraft(); d.sleep = +e.target.value * 30;
  const box = e.target.closest('.pcq'); box.querySelector('.pcv').textContent = pcHrs(d.sleep); const bd = box.querySelector('.pcband'); if (bd) bd.textContent = pcBand(d.sleep);
}

/* ── the Today card ── */
let PC_HOST = null;
function pcCardHTML(){
  const st = pcState(), iso = isoOf(todayIdx());
  if (st === 'intro') return `<div class="pccard intro"><div class="pchead"><b>🫶 ${esc(L('New: a quick daily check-in for you', 'Nouveau : un petit bilan quotidien pour vous'))}</b></div>
    <p>${esc(L('Once a day, 15 seconds: your sleep, meals, water and a moment for yourself. It stays private on this phone and never goes in your Sheet or reports.', 'Une fois par jour, 15 secondes : votre sommeil, vos repas, l’eau et un moment pour vous. C’est privé sur ce téléphone, jamais dans votre feuille ni vos rapports.'))}</p>
    <div class="pcrow"><button type="button" class="btn primary" data-pc="try">${esc(L('Try it', 'Essayer'))}</button><button type="button" class="btn ghost" data-pc="nothanks">${esc(L('No thanks', 'Non merci'))}</button></div></div>`;
  if (st !== 'on') return '';
  if (PC_THANKS?.date === iso) return `<div class="pccard done"><span>✓ ${esc(PC_THANKS.t)}</span><button type="button" class="pclink" data-pc="open">${esc(L('My check-in', 'Mon bilan'))}</button></div>`;
  if (!pcDue()) return '';
  return `<div class="pccard"><div class="pchead"><b>${pcHey()}</b><span class="grow"></span><button type="button" class="pcx" data-pc="skip" aria-label="${esc(L('Not today', 'Pas aujourd’hui'))}">✕</button></div>
    ${pcNudgeHTML(pcNudge())}${pcFormHTML()}</div>`;
}
function pcPlace(){
  if (!PC_HOST) {
    PC_HOST = document.createElement('div'); PC_HOST.id = 'pcHost'; PC_HOST.setAttribute('data-noswipe', '');
    PC_HOST.addEventListener('click', e => { e.stopPropagation(); pcOnClick(e, () => pcPlace(true)); });
    PC_HOST.addEventListener('input', pcOnInput);
    ['touchstart', 'touchmove', 'touchend'].forEach(t => PC_HOST.addEventListener(t, e => e.stopPropagation(), { passive: true }));   // no tab swipe while using the slider
  }
  const html = pcCardHTML();
  if (!html) { PC_HOST.remove(); return; }
  if (PC_HOST.contains(document.activeElement) && PC_HOST.isConnected && !arguments[0]) {} else PC_HOST.innerHTML = html;
  const home = $('#m2home');
  if (typeof M2_PHONE !== 'undefined' && M2_PHONE.matches && home?.innerHTML) { const at = home.querySelector('.m2acts') || home.querySelector('.m2hero'); at ? at.after(PC_HOST) : home.prepend(PC_HOST); }
  else { const td = $('#today'); if (td) td.before(PC_HOST); }
}
if (typeof renderHome === 'function') { const _rh = renderHome; renderHome = function(...a){ const r = _rh.apply(this, a); try { pcPlace(); } catch (e) { console.warn('parent check-in', e); } return r; }; }
if (typeof renderToday === 'function') { const _rt = renderToday; renderToday = function(...a){ const r = _rt.apply(this, a); try { pcPlace(); } catch (e) { console.warn('parent check-in', e); } return r; }; }

/* ── More → My check-in: today's answers, the week, settings, help lines ── */
let PC_WEEKS = 1;
function pcWeekHTML(){
  const T = todayIdx(), days = PC_WEEKS * 7, rows = [];
  for (let D = T; D > T - days; D--) {
    const x = pcGet(isoOf(D));
    rows.push(`<tr><td>${esc(fmtDay(D, { weekday: 'short', day: 'numeric' }))}</td>${x ? `<td>${x.bits ? '😴' : esc(pcHrs(x.sleep))}</td><td>${['b', 'l', 'd', 's'].map(k => `<span class="pcdot${x.meals.includes(k) ? ' on' : ''}" title="${k}">${{ b: '🍳', l: '🥪', d: '🍝', s: '🍎' }[k]}</span>`).join('')}</td>
      <td>${[['water', '💧'], ['shower', '🚿'], ['me', '🧘']].map(([k, ic]) => `<span class="pcdot${x[k] ? ' on' : ''}">${ic}</span>`).join('')}</td><td>${x.mood ? { good: '🙂', okay: '😐', rough: '😞' }[x.mood] : ''}</td>` : `<td colspan="4" class="pcnone">—</td>`}</tr>`);
  }
  const wk = pcLog().filter(x => parseDate(x.date) > T - 7), sl = wk.filter(x => !x.bits && x.sleep != null);
  const sum = wk.length ? L(`This week: ${sl.length ? `about ${pcHrs(Math.round(sl.reduce((s, x) => s + x.sleep, 0) / sl.length / 30) * 30)} of sleep on average` : 'sleep in bits'}${wk.some(x => x.bits) && sl.length ? ' (some nights in bits)' : ''}, all three meals on ${wk.filter(x => pcMain(x) === 3).length} of ${wk.length} days, time for yourself on ${wk.filter(x => x.me).length}.`,
    `Cette semaine : ${sl.length ? `environ ${pcHrs(Math.round(sl.reduce((s, x) => s + x.sleep, 0) / sl.length / 30) * 30)} de sommeil en moyenne` : 'sommeil par bouts'}${wk.some(x => x.bits) && sl.length ? ' (certaines nuits par bouts)' : ''}, trois repas ${wk.filter(x => pcMain(x) === 3).length} jours sur ${wk.length}, du temps pour vous ${wk.filter(x => x.me).length} jours.`) : L('No check-ins this week yet.', 'Aucun bilan cette semaine.');
  return `<p class="pcsum">${esc(sum)}</p><table class="pcweek"><tbody>${rows.join('')}</tbody></table>
    ${PC_WEEKS === 1 ? `<button type="button" class="pclink" data-pcm="more">${esc(L('See 4 weeks', 'Voir 4 semaines'))}</button>` : ''}`;
}
function pcModalHTML(){
  const opt = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
  return `<p class="pcfine">🔒 ${esc(L('Private: your check-ins stay on this phone. They aren’t in your Google Sheet, reports or exports, so they won’t move to a new phone, and uninstalling the app removes them.', 'Privé : vos bilans restent sur ce téléphone. Ils ne sont pas dans votre feuille Google, vos rapports ni vos exports : ils ne suivent pas vers un nouveau téléphone et désinstaller l’app les efface.'))}</p>
    ${PC.on ? `<h4>${esc(L('Today', 'Aujourd’hui'))}</h4><div class="pccard flat">${pcFormHTML()}</div>` : ''}
    <h4>${esc(L('Your week', 'Votre semaine'))}</h4>${pcWeekHTML()}
    <h4>${esc(L('Settings', 'Paramètres'))}</h4>
    <label class="pcset"><input type="checkbox" data-pcs="on"${PC.on ? ' checked' : ''}> ${esc(L('Daily check-in on the Today screen', 'Bilan quotidien sur l’écran Aujourd’hui'))}</label>
    <label class="pcset">${esc(L('Show it from', 'L’afficher à partir de'))} <select data-pcs="time">${[16, 17, 18, 19, 20, 21].map(h => opt(h * 60, PC.time, `${h}:00`)).join('')}</select> <small>${esc(L('(or once bedtime is logged)', '(ou dès que le coucher est noté)'))}</small></label>
    <label class="pcset"><input type="checkbox" data-pcs="mood"${PC.mood ? ' checked' : ''}> ${esc(L('Ask how my day was', 'Demander comment s’est passée ma journée'))}</label>
    <label class="pcset">${esc(L('Suggestions mention', 'Les suggestions parlent de'))} <select data-pcs="single">${opt('', PC.single ?? '', L('Automatic', 'Automatique'))}${opt('false', PC.single ?? '', L('my partner', 'mon ou ma partenaire'))}${opt('true', PC.single ?? '', L('a family member or friend (one parent)', 'un proche ou un ami (parent seul)'))}</select></label>
    <button type="button" class="btn ghost" data-pcm="delete">🗑️ ${esc(L('Delete my check-in history', 'Effacer mon historique de bilans'))}</button>
    <h4>${esc(L('Need someone to talk to?', 'Besoin de parler à quelqu’un?'))}</h4>${pcResHTML()}`;
}
function openParentCheck(){
  let m = $('#mParent');
  if (!m) {
    m = document.createElement('div'); m.className = 'modal'; m.id = 'mParent'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="box narrow"><div class="mhead"><h3 id="pcTitle"></h3><span class="grow"></span><button class="btn icon ghost" data-pcm="close" aria-label="Close">✕</button></div><div class="mpane" id="pcBody"></div></div>`;
    document.body.appendChild(m);
    const re = () => { $('#pcBody').innerHTML = pcModalHTML(); pcPlace(true); };
    m.addEventListener('input', pcOnInput);
    m.addEventListener('click', e => {
      const c = e.target.closest('[data-pcm]')?.dataset.pcm;
      if (c === 'close') return closeModals();
      if (c === 'more') { PC_WEEKS = 4; return re(); }
      if (c === 'delete') { if (confirm(L('Delete all your check-ins on this phone? This can’t be undone.', 'Effacer tous vos bilans sur ce téléphone? C’est définitif.'))) { delete PC.log[pcKey()]; PC_DRAFT = null; pcSave(); toast(L('Your check-in history is deleted.', 'Votre historique de bilans est effacé.')); re(); } return; }
      pcOnClick(e, re);
    });
    m.addEventListener('change', e => {
      const k = e.target.dataset.pcs; if (!k) return;
      if (k === 'on' || k === 'mood') PC[k] = e.target.checked;
      else if (k === 'time') PC.time = +e.target.value;
      else if (k === 'single') PC.single = e.target.value === '' ? null : e.target.value === 'true';
      pcSave(); re();
    });
  }
  $('#pcTitle').textContent = L('My check-in', 'Mon bilan');
  PC_WEEKS = 1; $('#pcBody').innerHTML = pcModalHTML(); openModal('mParent');
}

/* ── badges (V5): private like the rest; they count only this phone's check-ins ── */
if (typeof ACHIEVEMENTS !== 'undefined') {
  const at = x => parseDate(x.date) * DAY + 23 * 60, items = f => pcLog().filter(f).map(x => ({ at: at(x), x: 1 }));
  const run = f => { const out = []; let r = 0, prev = null; pcLog().slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(x => { const D = parseDate(x.date); if (!f(x)) { prev = null; return; } r = prev != null && D === prev + 1 ? r + 1 : 1; prev = D; out.push({ at: at(x), x: r }); }); return achProg(out, 'max'); };
  const show = () => PC.on === true && !viewOnly();
  ACHIEVEMENTS.push(
    { id:'pcin', ic:'🫶', n:['Checked In', 'Bilan fait'], d:['Daily check-ins on yourself. Private to this phone.', 'Bilans quotidiens sur vous-même. Privés, sur ce téléphone.'], tiers:[1, 7, 30, 100, 365], unit:'days', show, calc: () => achProg(items(() => true)) },
    { id:'pcbreak', ic:'🧘', n:['Took a Break', 'Une pause pour soi'], d:['Days you had some time for yourself, not baby-related.', 'Jours où vous avez eu du temps pour vous, sans bébé.'], tiers:[3, 10, 30, 100], unit:'days', show, calc: () => achProg(items(x => x.me)) },
    { id:'pcwater', ic:'💧', n:['Hydrated', 'Bien hydraté'], d:['Days in a row you drank water. Your best run is kept.', 'Jours d’affilée à boire de l’eau. Votre meilleure série est gardée.'], tiers:[7, 14, 30, 100], unit:'days', show, calc: () => run(x => x.water) },
    { id:'pcfed', ic:'🍽️', n:['Fed the Feeder', 'Nourrir qui nourrit'], d:['Days with breakfast, lunch and dinner.', 'Jours avec déjeuner, dîner et souper.'], tiers:[5, 20, 60, 150], unit:'days', show, calc: () => achProg(items(x => pcMain(x) === 3)) },
  );
}
