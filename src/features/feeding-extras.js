/* ───────────── 🍼 What milk, who gave it · 🪥 oral hygiene (3.6.0) ─────────────
   • Milk type on every bottle / milk entry: formula, breast milk (only when breastfeeding is in use: the Newborn feeding
     module, or a breast / mixed feeding profile) or cow's milk. Saved as a tag, remembered for next time.
   • Given by: who fed her (Mom, Dad, and anyone you add: Grandma…), saved in a "Given By" column. Pills like visits.
   • Brushing: a 🪥 Brush teeth button (one tap) and an Oral hygiene section in Health → Teeth. Brushing starts with the
     gums, before any teeth, and matters more once cow's milk comes in. */
const MILK_TYPES = [['formula', '🍼', 'Formula', 'Préparation'], ['breast-milk', '🤱', 'Breast milk', 'Lait maternel'], ['cow-milk', '🐄', 'Cow’s milk', 'Lait de vache']];
const breastOn = () => mod('newborn') || (S.profile?.path !== 'placement' && ['breast', 'mixed'].includes(S.profile?.feeding));   // adoption / placement: only with Newborn feeding turned on
const milkTypes = () => MILK_TYPES.filter(t => t[0] !== 'breast-milk' || breastOn());
const milkTypeOf = e => MILK_TYPES.find(t => (e.tags || []).includes(t[0])) || null;
const milkTypeL = t => `${t[1]} ${L(t[2], t[3])}`;
const FEEDER_DEFAULT = () => FRL() ? ['Maman', 'Papa'] : ['Mom', 'Dad'];
function feederList(){ if (!Array.isArray(S.feeders) || !S.feeders.length) S.feeders = FEEDER_DEFAULT(); return S.feeders; }
const givenByOf = e => e.givenBy ? feedAlias(e.givenBy) : '';
const MILKISH = new Set(['milk']);   // kinds that get type + given by (bottles and milk cups; breastfeeding is always the parent nursing)

/* quick sheet (Milk, and the bottle row of Feed): two small pill rows above the amounts */
{ const base = renderMini; renderMini = function(){
    base(); if (!M2S || !['milk', 'feed'].includes(M2S.kind)) return;
    const s = M2S.sel; if (s.mtype === undefined) s.mtype = S.lastMilkType && milkTypes().some(t => t[0] === S.lastMilkType) ? S.lastMilkType : null;
    if (s.by === undefined) s.by = S.lastFeeder && feederList().includes(S.lastFeeder) ? S.lastFeeder : null;
    const rows = `<div class="m2lbl">${L('Milk', 'Lait')}</div>${pillRow('mtype', milkTypes().map(t => [t[0], L(t[2], t[3]), t[1] + ' ']), s.mtype)}
      <div class="m2lbl">${L('Given by', 'Donné par')}</div>${pillRow('by', feederList().map(p => [p, p]), s.by)}`;
    const box = $('#m2sheetBody'), at = M2S.kind === 'feed' ? [...box.querySelectorAll('.m2lbl')].find(x => /Bottle|Biberon/.test(x.textContent)) : box.querySelector('.m2grid2, .m2grid3');
    at?.insertAdjacentHTML(M2S.kind === 'feed' ? 'afterend' : 'beforebegin', rows);
  }; }
/** Put the picked type and giver on a row going to the Sheet, and remember them for next time. */
function milkExtras(row, s){
  if (!s) return row;
  if (s.mtype) { row['Tags'] = [...String(row['Tags'] || '').split(/\s*,\s*/).filter(x => x && !MILK_TYPES.some(t => t[0] === x)), s.mtype].join(', '); S.lastMilkType = s.mtype; }
  if (s.by) { row['Given By'] = s.by; S.lastFeeder = s.by; }
  if (s.mtype || s.by) saveSettings();
  return row;
}

/* full form: the same two rows for milk / bottle entries */
function feedExtrasHTML(row){
  const tags = String(row['Tags'] || '').split(/\s*,\s*/), by = String(row['Given By'] || ''), list = feederList(), all = by && !list.includes(by) ? [...list, by] : list;
  return `<div class="full pplbox feedx"><input type="hidden" name="Given By" value="${esc(by)}">
    <span class="faint">🍼 ${L('Milk', 'Lait')}</span><div class="chips pplchips">${milkTypes().map(t => `<button type="button" class="chip ${tags.includes(t[0]) ? '' : 'off'}" data-mtypeq="${t[0]}">${esc(milkTypeL(t))}</button>`).join('')}</div>
    <span class="faint">🤲 ${L('Given by', 'Donné par')}</span><div class="chips pplchips">${all.map(p => `<button type="button" class="chip ${p === by ? '' : 'off'}" data-feeder="${esc(p)}">${esc(p)}</button>`).join('')}<button type="button" class="chip off pladd" data-feederadd>＋ ${L('Someone else', 'Quelqu’un d’autre')}</button></div></div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('#qlForm [data-mtypeq], #qlForm [data-feeder], #qlForm [data-feederadd], #qlForm [data-feederok]'); if (!t) return;
  e.preventDefault(); e.stopPropagation(); if (QL) QL.dirty = true; haptic?.(4);
  if (t.dataset.mtypeq) { const inp = $('#qlForm [name=Tags]'), on = t.classList.contains('off');
    const cur = (inp?.value || '').split(',').map(x => x.trim()).filter(x => x && !MILK_TYPES.some(m => m[0] === x)); if (on) { cur.push(t.dataset.mtypeq); S.lastMilkType = t.dataset.mtypeq; }
    if (inp) inp.value = cur.join(', '); $$('#qlForm [data-mtypeq]').forEach(b => b.classList.toggle('off', !(on && b === t))); return; }
  if (t.dataset.feeder != null) { const on = t.classList.contains('off'); $$('#qlForm [data-feeder]').forEach(b => b.classList.toggle('off', !(on && b === t)));
    $('#qlForm [name="Given By"]').value = on ? t.dataset.feeder : ''; if (on) S.lastFeeder = t.dataset.feeder; return; }
  if (t.dataset.feederadd != null) { t.outerHTML = `<span class="pladdrow"><input type="text" class="feederin" maxlength="30" placeholder="${esc(L('e.g. Grandma', 'p. ex. Grand-maman'))}" enterkeyhint="done"><button type="button" class="chip" data-feederok>✓</button></span>`; setTimeout(() => $('#qlForm .feederin')?.focus(), 30); return; }
  feederAdd($('#qlForm .feederin')?.value);
}, true);
document.addEventListener('keydown', e => { if (e.target.matches?.('#qlForm .feederin') && e.key === 'Enter') { e.preventDefault(); feederAdd(e.target.value); } }, true);
function feederAdd(name){
  name = String(name || '').trim().replace(/[,;]/g, ' ').replace(/\s+/g, ' ').slice(0, 30); if (!name) return;
  const list = feederList(); if (!list.some(p => p.toLowerCase() === name.toLowerCase())) { list.push(name); }
  S.lastFeeder = name; saveSettings();
  const box = $('#qlForm .feedx'); if (!box) return;
  box.querySelector('.pladdrow')?.insertAdjacentHTML('beforebegin', `<button type="button" class="chip" data-feeder="${esc(name)}">${esc(name)}</button>`);
  box.querySelector('.pladdrow')?.replaceWith(Object.assign(document.createElement('span'), { innerHTML: `<button type="button" class="chip off pladd" data-feederadd>＋ ${L('Someone else', 'Quelqu’un d’autre')}</button>` }).firstChild);
  $$('#qlForm [data-feeder]').forEach(b => b.classList.toggle('off', b.dataset.feeder !== name)); $('#qlForm [name="Given By"]').value = name;
}

/* rows: "🐄 Cow’s milk · by Dad" */
{ const base = evLi; evLi = function(e, D, cont, hitId){
    let h = base(e, D, cont, hitId); if (!h || !MILKISH.has(e.k) && e.k !== 'nurse') return h;
    const t = milkTypeOf(e), by = givenByOf(e); if (!t && !by) return h;
    const bit = [t ? esc(milkTypeL(t)) : '', by ? `🤲 ${esc(by)}` : ''].filter(Boolean).join(' · ');
    return h.replace(/<\/li>\s*$/, `<div class="vppl">${bit}</div></li>`);
  }; }

/* Feeding → Daily milk: this week's mix of milk types and who gave the bottles */
function milkMixHTML(){
  const T0 = todayIdx(), evs = DATA.events.filter(e => MILKISH.has(e.k) && e.d >= T0 - 7 && e.d < T0 && e.milk != null);
  if (!evs.length) return '';
  const by = {}, ty = {}; let typed = 0, tot = 0;
  evs.forEach(e => { tot += e.milk; const t = milkTypeOf(e); if (t) { typed += e.milk; ty[t[0]] = (ty[t[0]] || 0) + e.milk; } const g = givenByOf(e); if (g) by[g] = (by[g] || 0) + 1; });
  const tline = Object.keys(ty).length ? MILK_TYPES.filter(t => ty[t[0]]).map(t => `${milkTypeL(t)} ${Math.round(ty[t[0]] / tot * 100)}%`).join(' · ') + (typed < tot * .95 ? ` · ${L('not noted', 'non noté')} ${Math.round((tot - typed) / tot * 100)}%` : '') : '';
  const bline = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${esc(p)} ${n}`).join(' · ');
  if (!tline && !bline) return `<p class="hint">${L('Tip: pick the milk type and who gave it on the Milk sheet to see the mix here.', 'Astuce : choisissez le type de lait et qui l’a donné sur la feuille Lait pour voir le mélange ici.')}</p>`;
  return `<div class="milkmix">${tline ? `<div><span class="faint">${L('Last 7 days', '7 derniers jours')}:</span> ${tline}</div>` : ''}${bline ? `<div><span class="faint">🤲 ${L('Bottles given by', 'Biberons donnés par')}:</span> ${bline}</div>` : ''}</div>`;
}
{ const base = renderView; renderView = function(){ const r = base(); if (VIEW === 'nutrition') { const b = $('#milkMix'); if (b) b.innerHTML = milkMixHTML(); } return r; }; }

/* ── 🪥 Brushing ── */
const isBrush = e => e.k === 'brush';
/** One tap from Quick Log or the home tile: logged now, with undo. */
function logBrush(){ const now = nowMin(); return quickAppend({ ...blankRow(), 'Date': isoOf(todayIdx()), 'Start Time': fmtTime(now), 'Category': 'Brush Teeth' }, L('🪥 Teeth brushed', '🪥 Dents brossées')); }
function oralHTML(){
  const T0 = todayIdx(), br = DATA.events.filter(isBrush), per = D => br.filter(e => e.d === D).length;
  const cow = DATA.events.filter(e => MILKISH.has(e.k) && milkTypeOf(e)?.[0] === 'cow-milk').sort((a, b) => a.s - b.s)[0];
  if (!br.length && !cow) return `<div class="oral"><h3>🪥 ${L('Oral hygiene', 'Hygiène buccale')}</h3><p class="muted">${L('Tap 🪥 Brush teeth in Quick Log after each brushing (gums count too, before any teeth are in).', 'Touchez 🪥 Brosser les dents dans l’Entrée rapide après chaque brossage (les gencives comptent aussi, avant les dents).')}</p></div>`;
  const today = per(T0), wk = [...Array(7)].map((_, i) => per(T0 - 7 + i)), days = wk.filter(n => n > 0).length, twice = wk.filter(n => n >= 2).length;
  let streak = 0; for (let D = today ? T0 : T0 - 1; per(D) > 0; D--) streak++;
  const last = br.sort((a, b) => b.s - a.s)[0];
  const strip = [...Array(14)].map((_, i) => { const D = T0 - 13 + i, n = per(D); return `<div class="${n >= 2 ? 'y2' : n ? 'y' : ''}${D === T0 ? ' today' : ''}" title="${esc(fmtDay(D))} · ${n}"><span>${idxDate(D).getUTCDate()}</span>${n ? '🪥'.repeat(Math.min(n, 2)) : ''}</div>`; }).join('');
  const since = cow ? L(`Cow’s milk since ${fmtDayShort(cow.d)}.`, `Lait de vache depuis le ${fmtDayShort(cow.d)}.`) : '';
  return `<div class="oral"><h3>🪥 ${L('Oral hygiene', 'Hygiène buccale')}</h3>
    <div class="bigstat"><div><div class="v">${today}</div><div class="k">${L('today', 'aujourd’hui')} ${today >= 2 ? '<span class="pill live">✓</span>' : ''}</div></div>
      <div><div class="v">${days}/7</div><div class="k">${L('days brushed this week', 'jours brossés cette semaine')}</div></div>
      <div><div class="v">${twice}/7</div><div class="k">${L('days twice', 'jours deux fois')}</div></div>
      <div><div class="v">${streak}</div><div class="k">${L('day streak', 'jours d’affilée')}</div></div></div>
    <div class="bath-grid oralgrid">${strip}</div>
    <div class="hint">${last ? L(`Last brushing ${relDay(last.d)} at ${fmtTime(last.st)}. `, `Dernier brossage ${relDay(last.d)} à ${fmtTime(last.st)}. `) : ''}${since} ${L('Twice a day (morning and before bed) is the usual aim; a grain-of-rice smear of fluoride toothpaste from the first tooth: check with your dentist or pediatrician.', 'Deux fois par jour (matin et coucher) est l’objectif habituel; un grain de riz de dentifrice fluoré dès la première dent : à confirmer avec votre dentiste ou pédiatre.')}</div>
    ${!viewOnly() ? `<button type="button" class="btn sm" data-brushnow>🪥 ${L('Brushed now', 'Brossées maintenant')}</button>` : ''}</div>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-brushnow]')) logBrush(); });
{ const base = renderView; renderView = function(){ const r = base(); if (VIEW === 'health' && mod('teeth')) { const b = $('#oralBox'); if (b) b.innerHTML = oralHTML(); } return r; }; }
