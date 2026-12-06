/* ═════════════════════════════════════════════════════════════════════════════
   3.15.0 — PUMPING & THE MILK STASH (families on a breastfeeding path only: breastOn()).
   A pump session (category Pump, timed) keeps in existing columns: Value = total, new Left / Right columns = each side,
   Tags = side (left / right / both), where it went (fed-now / fridge / freezer / discarded), where it was done
   (home / work / out / car), comfort (pain, engorged, plugged-duct, sore-spot) and unusual-colour.
   Milk that goes to the fridge or freezer joins the STASH: bags and bottles with their amount and dates, kept in
   Settings (S.stash) and shared through the Sheet's Config tab like other settings: no Apps Script update.
   Storage times follow the CDC: fridge 4 days; freezer best within 6 months, up to 12; thawed (in the fridge)
   24 hours from when it's thawed, never refrozen; a frozen bag's age counts from when it was first frozen.
   ═════════════════════════════════════════════════════════════════════════════ */
const PUMP = {
  side:    { single: true,  items: ['left', 'right', 'both'] },
  dest:    { single: true,  items: ['fed-now', 'fridge', 'freezer', 'discarded'] },
  place:   { single: true,  items: ['home', 'work', 'out', 'car'] },
  comfort: { single: false, items: ['pain', 'engorged', 'plugged-duct', 'sore-spot'] },
  colour:  { single: false, items: ['unusual-colour'] },
};
const PUMP_L = { left: ['Left', 'Gauche'], right: ['Right', 'Droit'], both: ['Both (double)', 'Les deux (double)'], 'fed-now': ['🍼 Fed now', '🍼 Donné tout de suite'], fridge: ['🧊 Fridge', '🧊 Frigo'],
  freezer: ['❄️ Freezer', '❄️ Congélateur'], discarded: ['🗑 Discarded', '🗑 Jeté'], home: ['🏠 Home', '🏠 Maison'], work: ['💼 Work', '💼 Travail'], out: ['🛍 Out', '🛍 Sortie'], car: ['🚗 Car', '🚗 Auto'],
  pain: ['Pain', 'Douleur'], engorged: ['Engorged', 'Engorgement'], 'plugged-duct': ['Plugged duct', 'Canal bouché'], 'sore-spot': ['Sore or red spot', 'Zone rouge ou sensible'], 'unusual-colour': ['🩸 Pink, red or rusty', '🩸 Rosé, rouge ou rouille'] };
const PUMP_G = { side: ['Side', 'Côté'], dest: ['Where the milk went', 'Où est allé le lait'], place: ['Pumped at', 'Tiré à'], comfort: ['Comfort (any)', 'Confort (plusieurs)'], colour: ['', ''] };
const pumpL = t => PUMP_L[t] ? L(...PUMP_L[t]) : t;
const pumpTag = t => { const k = String(t).trim().toLowerCase().replace(/\s+/g, '-'); for (const [g, d] of Object.entries(PUMP)) if (d.items.includes(k)) return [g, k]; return null; };
const unitTxt = () => metric() ? 'ml' : 'oz';
const volIn = v => { const n = parseMeasure(v, 'volume'); return n == null || !isFinite(n) ? null : n; };   // → oz
const volStr = oz => metric() ? `${Math.round(oz * OZ_ML)} ml` : `${Math.round(oz * 10) / 10} oz`;
function pumpInfo(e){
  const c = { side: '', dest: '', place: '', comfort: [], colour: [] };
  e.tags.forEach(t => { const h = pumpTag(t); if (!h) return; const [g, v] = h; if (PUMP[g].single) c[g] = v; else if (!c[g].includes(v)) c[g].push(v); });
  c.l = volIn(e.raw?.left); c.r = volIn(e.raw?.right); c.oz = e.mv ?? ((c.l || 0) + (c.r || 0) || null);
  if (!c.side) c.side = c.l && c.r ? 'both' : c.l ? 'left' : c.r ? 'right' : '';
  return c;
}

/* ── Quick Log ── */
function pumpChipsHTML(row, ending){
  const cur = new Set(parseTags(row['Tags']).map(t => (pumpTag(t) || [, t])[1]));
  const grp = g => `<div class="ctg">${PUMP_G[g][0] ? `<span class="faint">${L(...PUMP_G[g])}</span>` : ''}<div class="chips">${PUMP[g].items.map(t => `<span class="chip ${cur.has(t) ? '' : 'off'}" data-tag="${t}"${PUMP[g].single ? ` data-single="${g}"` : ''}>${esc(pumpL(t))}</span>`).join('')}</div></div>`;
  return `<div class="full ctchips pumpchips">${grp('side')}
    <div class="row" style="gap:8px"><label class="field" style="flex:1">${L('Left', 'Gauche')} (${unitTxt()})<input type="text" inputmode="decimal" name="Left" value="${esc(row['Left'] || '')}" data-pside></label>
      <label class="field" style="flex:1">${L('Right', 'Droit')} (${unitTxt()})<input type="text" inputmode="decimal" name="Right" value="${esc(row['Right'] || '')}" data-pside></label>
      ${ending ? `<label class="field" style="flex:1">${L('Total', 'Total')}<input type="text" inputmode="decimal" name="Value" value="${esc(row['Value'] || '')}"></label>` : ''}</div>
    <p class="faint" style="font-size:12px;margin:-4px 0 6px">${L('Each side is optional; the total adds them up.', 'Chaque côté est facultatif; le total les additionne.')}</p>
    ${grp('dest')}${grp('place')}${grp('comfort')}${grp('colour')}
    <p class="faint" style="font-size:12px;margin:4px 0 0">${L('Milk to the fridge or freezer goes into the stash by itself.', 'Le lait mis au frigo ou au congélateur s’ajoute seul à la réserve.')}</p></div>`;
}
/** Left + right → the total (and the side). */
document.addEventListener('input', e => {
  const t = e.target; if (!t.matches?.('#qlForm [data-pside]')) return;
  const l = volIn($('#qlForm [name=Left]')?.value), r = volIn($('#qlForm [name=Right]')?.value), tot = $('#qlForm [name=Value]');
  if (tot && (l || r)) tot.value = volStr((l || 0) + (r || 0));
  const side = l && r ? 'both' : l ? 'left' : r ? 'right' : ''; if (!side) return;
  const tg = $('#qlForm [name=Tags]'); if (!tg) return; let cur = tg.value.split(',').map(x => x.trim()).filter(x => x && (pumpTag(x) || [])[0] !== 'side'); cur.push(side); tg.value = cur.join(', ');
  $$('#qlForm [data-single="side"]').forEach(c => c.classList.toggle('off', c.dataset.tag !== side));
});
/** A session whose milk went to the fridge or freezer joins the stash. */
{ const base = saveQuickOp; saveQuickOp = async function(op, row, meta){
    const r = await base(op, row, meta);
    try { if ((op === 'append' || op === 'end') && catKind(row?.['Category'] || '') === 'pump') {
      const tags = parseTags(row['Tags'] || ''), dest = tags.find(t => t === 'fridge' || t === 'freezer');
      const oz = volIn(row['Value']) ?? ((volIn(row['Left']) || 0) + (volIn(row['Right']) || 0) || null);
      if (dest && oz) { const D = row['Date'] ? isoOf(parseDate(row['Date'])) : isoOf(todayIdx()); stashAdd({ where: dest, oz, pumped: D, frozen: dest === 'freezer' ? D : '' }); toast(L(`${volStr(oz)} added to the ${dest === 'freezer' ? 'freezer' : 'fridge'} stash`, `${volStr(oz)} ajoutés à la réserve (${dest === 'freezer' ? 'congélateur' : 'frigo'})`)); }
    }
    // a bottle of breast milk: offer to take it from the stash (the stash isn't updated otherwise)
    if (op === 'append' && /^(Milk|Bottle)$/.test(row?.['Category'] || '') && parseTags(row['Tags'] || '').includes('breast-milk')) { if (STASH_SKIP) STASH_SKIP = false; else if (stashItems().length) setTimeout(() => stashOffer(+row['Milk (oz)'] || null), 1800); }
    } catch (err) { console.warn('stash', err); }
    return r; }; }

/* ── the stash ── */
let STASH_SKIP = false;   // a bottle given from the stash itself: don't ask again
const STASH_RULE = { fridge: 4, thawed: 1, freezerBest: 183, freezerMax: 365 };   // days (CDC)
const stashItems = () => (S.stash?.items || []).filter(x => !x.gone);
const stashPortion = () => S.stash?.portion || (metric() ? 90 / OZ_ML : 3);
function stashSave(){ S.stash ||= {}; S.stash.updated = new Date().toISOString(); S.stash.by = ME.name || ''; saveSettings(); if (VIEW === 'nutrition') renderStash(); }
/** 3.18.0: a short history (what happened to the stash, when) for badges and stats; items leave the list once used. */
function stashLog(k, n = 1){ S.stash ||= { items: [] }; const h = S.stash.hist ||= []; h.push([isoOf(todayIdx()), k, n]); if (h.length > 1500) h.splice(0, h.length - 1500); }
function stashAdd(x){ S.stash ||= { items: [] }; stashLog('add'); S.stash.items ||= []; S.stash.items.push({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: isoOf(todayIdx()), ...x }); stashSave(); }
/** Age and what to do: ok / soon / over, with the date it should be used by. */
function stashAge(x){
  const T0 = todayIdx(), d = iso => iso ? parseDate(iso) : null;
  if (x.where === 'freezer') { const f = d(x.frozen || x.pumped) ?? T0, age = T0 - f; return { age, by: f + STASH_RULE.freezerMax, best: f + STASH_RULE.freezerBest, st: age > STASH_RULE.freezerMax ? 'over' : age > STASH_RULE.freezerBest ? 'soon' : 'ok' }; }
  if (x.thawed) { const t = d(x.thawed) ?? T0, left = t + STASH_RULE.thawed - T0; return { age: T0 - t, by: t + STASH_RULE.thawed, st: left < 0 ? 'over' : left === 0 ? 'soon' : 'ok', thawed: true }; }
  const p = d(x.pumped) ?? T0, left = p + STASH_RULE.fridge - T0; return { age: T0 - p, by: p + STASH_RULE.fridge, st: left < 0 ? 'over' : left <= 1 ? 'soon' : 'ok' };
}
const stashOrder = list => list.slice().sort((a, b) => (stashAge(a).by - stashAge(b).by));   // oldest first (use those first)
function stashBottleSVG(fill, cold){
  const h = Math.round(Math.max(0.06, Math.min(1, fill)) * 30);
  return `<svg viewBox="0 0 24 44" width="24" height="44" aria-hidden="true"><rect x="9" y="1" width="6" height="5" rx="1.5" fill="var(--muted)"/><path d="M6 8h12l2 4v28a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V12z" fill="var(--panel)" stroke="var(--border)" stroke-width="1.5"/>
    <clipPath id="bc"><path d="M6 8h12l2 4v28a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V12z"/></clipPath><rect clip-path="url(#bc)" x="0" y="${43 - h}" width="24" height="${h}" fill="${cold ? '#93c5fd' : '#fde68a'}"/></svg>`;
}
function stashHTML(){
  if (!breastOn()) return '';
  const items = stashItems(), por = stashPortion(), T0 = todayIdx();
  const loc = w => stashOrder(items.filter(x => x.where === w)), fr = loc('fridge'), fz = loc('freezer');
  const tot = l => l.reduce((a, x) => a + x.oz, 0), portions = l => tot(l) / por;
  const byTxt = x => { const a = stashAge(x); return a.st === 'over' ? L('past its time', 'trop vieux') : x.where === 'freezer' ? (a.st === 'soon' ? L(`use by ${fmtDay(a.by, { month: 'short', day: 'numeric' })}`, `à utiliser d’ici le ${fmtDay(a.by, { month: 'short', day: 'numeric' })}`) : L(`best by ${fmtDay(a.best, { month: 'short', day: 'numeric' })}`, `idéal d’ici le ${fmtDay(a.best, { month: 'short', day: 'numeric' })}`))
    : a.by === T0 ? L('use today', 'aujourd’hui') : L(`use by ${fmtDay(a.by, { weekday: 'short' })}`, `d’ici ${fmtDay(a.by, { weekday: 'short' })}`); };
  const bottle = x => { const a = stashAge(x); return `<button type="button" class="stb ${a.st}${UI.stashSel === x.id ? ' sel' : ''}" data-stash="${x.id}" title="${esc(volStr(x.oz))}">${stashBottleSVG(x.oz / por, x.where === 'freezer')}<b>${esc(volStr(x.oz).replace(' ', ''))}</b><small>${x.thawed ? '💧 ' : ''}${esc(byTxt(x))}</small></button>`; };
  const shelf = (w, l, ic, name) => `<div class="stshelf ${w}"><div class="sth"><b>${ic} ${name}</b><span class="faint">${l.length ? `${volStr(tot(l))} · ${L(`≈ ${Math.floor(portions(l))} portion${Math.floor(portions(l)) === 1 ? '' : 's'}`, `≈ ${Math.floor(portions(l))} portion${Math.floor(portions(l)) > 1 ? 's' : ''}`)}` : L('empty', 'vide')}</span></div>
    <div class="stbottles">${l.map(bottle).join('')}<button type="button" class="stb add" data-stadd="${w}" title="${esc(L(`Add a ${volStr(por)} portion`, `Ajouter une portion de ${volStr(por)}`))}"><span>＋</span><small>${esc(volStr(por))}</small></button></div></div>`;
  const sel = items.find(x => x.id === UI.stashSel), sa = sel && stashAge(sel);
  const actions = sel ? `<div class="stact"><div><b>${esc(volStr(sel.oz))}</b> · ${sel.where === 'freezer' ? L(`frozen ${fmtDay(parseDate(sel.frozen || sel.pumped), { month: 'short', day: 'numeric' })}`, `congelé le ${fmtDay(parseDate(sel.frozen || sel.pumped), { month: 'short', day: 'numeric' })}`) : sel.thawed ? L(`thawed ${fmtDay(parseDate(sel.thawed), { month: 'short', day: 'numeric' })}`, `décongelé le ${fmtDay(parseDate(sel.thawed), { month: 'short', day: 'numeric' })}`) : L(`pumped ${fmtDay(parseDate(sel.pumped), { month: 'short', day: 'numeric' })}`, `tiré le ${fmtDay(parseDate(sel.pumped), { month: 'short', day: 'numeric' })}`)}${sa.st === 'over' ? ` · <span class="bad">${L('past the storage guideline', 'au-delà de la durée de conservation')}</span>` : ''}</div>
      <div class="m2pills"><button type="button" class="m2pill" data-stdo="feed">🍼 ${L('Give it', 'Le donner')}</button>${sel.where === 'freezer' ? `<button type="button" class="m2pill" data-stdo="thaw">💧 ${L('Thaw (to fridge)', 'Décongeler (au frigo)')}</button>` : sel.thawed ? '' : `<button type="button" class="m2pill" data-stdo="freeze">❄️ ${L('Freeze', 'Congeler')}</button>`}
        <button type="button" class="m2pill" data-stdo="amt">✏️ ${L('Amount', 'Quantité')}</button><button type="button" class="m2pill" data-stdo="toss">🗑 ${L('Toss', 'Jeter')}</button><button type="button" class="m2pill" data-stdo="close">✕</button></div>
      ${sel.thawed ? `<p class="faint" style="margin:4px 0 0;font-size:12px">${L('Thawed milk can’t go back in the freezer.', 'Le lait décongelé ne se recongèle pas.')}</p>` : ''}</div>` : '';
  const over = items.filter(x => stashAge(x).st === 'over'), stale = S.stash?.updated ? Math.floor((Date.now() - Date.parse(S.stash.updated)) / 864e5) : null;
  const pv = metric() ? Math.round(por * OZ_ML / 10) * 10 : Math.round(por * 2) / 2, pmin = metric() ? 30 : 1, pmax = metric() ? 240 : 8, pstep = metric() ? 10 : 0.5;
  return `<div class="card stashcard" style="margin-top:14px"><div class="card-head"><div><h2>🧊 ${L('Milk stash', 'Réserve de lait')}</h2><div class="sub">${L('Tap a bottle to give, thaw, freeze or toss it · ＋ adds a portion · oldest first', 'Touchez une bouteille pour la donner, décongeler, congeler ou jeter · ＋ ajoute une portion · les plus vieilles d’abord')}</div></div></div>
    <label class="stpor">${L('Her portion now', 'Sa portion actuelle')} <b data-stporv>${volStr(por)}</b><input type="range" min="${pmin}" max="${pmax}" step="${pstep}" value="${pv}" data-stpor aria-label="${esc(L('Portion size', 'Taille de portion'))}"></label>
    ${over.length ? `<p class="stwarn">⚠ ${L(`${over.length} past the storage guideline: toss ${over.length === 1 ? 'it' : 'them'} or check before using`, `${over.length} au-delà de la durée de conservation : à jeter ou à vérifier avant d’utiliser`)}</p>` : ''}
    ${shelf('fridge', fr, '🧊', L('Fridge', 'Frigo'))}${shelf('freezer', fz, '❄️', L('Freezer', 'Congélateur'))}${actions}
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap"><span class="faint" style="font-size:12px">${stale != null ? L(`Updated ${stale === 0 ? 'today' : stale === 1 ? 'yesterday' : stale + ' days ago'}${S.stash?.by ? ' by ' + esc(S.stash.by) : ''}`, `Mis à jour ${stale === 0 ? 'aujourd’hui' : stale === 1 ? 'hier' : 'il y a ' + stale + ' jours'}${S.stash?.by ? ' par ' + esc(S.stash.by) : ''}`) : ''}</span>
      ${items.length ? `<button type="button" class="btn sm ghost" data-stdo="ok">✓ ${L('Still right', 'Toujours exact')}</button>` : ''}</div>
    <p class="faint" style="font-size:11.5px;margin:6px 0 0">${L('Storage guide (CDC): fridge up to 4 days; freezer best within 6 months, up to 12; thawed in the fridge, use within 24 hours and don’t refreeze. A bag’s age counts from when it was first frozen.', 'Conservation (CDC) : frigo jusqu’à 4 jours; congélateur idéalement 6 mois, jusqu’à 12; décongelé au frigo, dans les 24 heures, sans recongeler. L’âge compte à partir de la première congélation.')}</p></div>`;
}
function renderStash(){ const b = $('#stashBox'); if (b) b.innerHTML = stashHTML(); }
/** Take a bottle's worth from the stash: the oldest thawed or fridge milk first, then the freezer. */
function stashTake(oz){
  const order = stashOrder(stashItems().filter(x => x.where === 'fridge')).concat(stashOrder(stashItems().filter(x => x.where === 'freezer')));
  let need = oz || stashPortion(); const took = [];
  for (const x of order) { if (need <= 0.05) break; const t = Math.min(x.oz, need); x.oz = Math.round((x.oz - t) * 100) / 100; need -= t; took.push(x); if (x.oz <= 0.05) x.gone = isoOf(todayIdx()); }
  if (took.length) stashLog('feed'); S.stash.items = (S.stash.items || []).filter(x => !x.gone); stashSave(); return took.length;
}
function stashOffer(oz){
  snack(L(`Bottle of breast milk: take ${oz ? volStr(oz) : 'it'} from the stash?`, `Biberon de lait maternel : le retirer de la réserve${oz ? ` (${volStr(oz)})` : ''} ?`), { edit: () => { stashTake(oz); toast(L('Taken from the stash, oldest first', 'Retiré de la réserve, les plus vieux d’abord')); } });
  const b = $('#snack [data-sn=edit]'); if (b) b.textContent = L('Take it', 'Retirer');
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-stash]'); if (t) { UI.stashSel = UI.stashSel === t.dataset.stash ? null : t.dataset.stash; saveUI(); haptic(5); return renderStash(); }
  const a = e.target.closest('[data-stadd]'); if (a) { const w = a.dataset.stadd, D = isoOf(todayIdx()); stashAdd({ where: w, oz: stashPortion(), pumped: D, frozen: w === 'freezer' ? D : '' }); haptic(10); return; }
  const d = e.target.closest('[data-stdo]'); if (!d) return; const x = stashItems().find(i => i.id === UI.stashSel), k = d.dataset.stdo, D = isoOf(todayIdx());
  if (k === 'ok') { stashLog('check'); stashSave(); return toast(L('Thanks: stash marked as checked', 'Merci : réserve vérifiée')); }
  if (k === 'close' || !x) { UI.stashSel = null; saveUI(); return renderStash(); }
  if (k === 'feed') { stashLog('feed'); const r = blankRow(); r['Category'] = 'Milk'; r['Milk (oz)'] = +x.oz.toFixed(2); r['Tags'] = 'breast-milk'; x.gone = D; UI.stashSel = null; S.stash.items = S.stash.items.filter(i => !i.gone); stashSave(); STASH_SKIP = true; return quickAppend(r, L(`Breast milk ${volStr(x.oz)} (from the stash)`, `Lait maternel ${volStr(x.oz)} (de la réserve)`)); }
  if (k === 'thaw') { x.where = 'fridge'; x.thawed = D; x.frozen ||= x.pumped; }
  if (k === 'freeze') { x.where = 'freezer'; x.frozen = D; }
  if (k === 'toss') { stashLog('toss'); x.gone = D; UI.stashSel = null; S.stash.items = S.stash.items.filter(i => !i.gone); }
  if (k === 'amt') { const v = prompt(L(`How much is in it (${unitTxt()})?`, `Combien y a-t-il (${unitTxt()}) ?`), String(toDisp(x.oz))); const n = v == null ? null : volIn(v); if (n == null || n <= 0) return; x.oz = n; }
  saveUI(); stashSave();
});
document.addEventListener('input', e => { const t = e.target; if (!t.matches?.('[data-stpor]')) return; const oz = fromDisp(+t.value); S.stash ||= { items: [] }; S.stash.portion = oz; const v = $('[data-stporv]'); if (v) v.textContent = volStr(oz); clearTimeout(t._t); t._t = setTimeout(() => { saveSettings(); renderStash(); }, 400); });

/* ── the pumping card: per day and per side, where it was done, comfort ── */
function pumpHTML(days){
  if (!breastOn()) return '';
  const set = new Set(days.map(d => d.D)), list = DATA.events.filter(e => e.k === 'pump' && set.has(e.d)).map(e => ({ e, c: pumpInfo(e) }));
  const setup = S.pumpSetup || {};
  const setupHTML = `<details class="pumpsetup"><summary>${L('Pump & flange', 'Tire-lait et téterelle')}${setup.pump || setup.flange ? ` <span class="faint">· ${esc([setup.pump, setup.flange && setup.flange + ' mm'].filter(Boolean).join(' · '))}</span>` : ''}</summary>
    <div class="row" style="gap:8px;margin-top:6px"><label class="field" style="flex:2">${L('Pump', 'Tire-lait')}<input type="text" data-psetup="pump" value="${esc(setup.pump || '')}" placeholder="${esc(L('e.g. Spectra S1, hand pump', 'p. ex. Spectra S1, manuel'))}"></label><label class="field" style="flex:1">${L('Flange (mm)', 'Téterelle (mm)')}<input type="number" min="13" max="36" data-psetup="flange" value="${esc(setup.flange || '')}"></label></div>
    <p class="faint" style="font-size:12px;margin:0">${L('A flange that doesn’t fit is a common cause of low output and pain: worth checking with a lactation consultant.', 'Une téterelle mal ajustée cause souvent un faible débit et de la douleur : à vérifier avec une consultante en lactation.')}</p></details>`;
  if (!list.length) return `<div class="card" style="margin-top:14px"><div class="card-head"><div><h2>🧴 ${L('Pumping', 'Tire-lait')}</h2><div class="sub">${L('Log a Pump session (each side optional) to see output per day and per side.', 'Notez une séance de tire-lait (chaque côté facultatif) pour voir la production par jour et par côté.')}</div></div></div>${setupHTML}</div>`;
  const tot = list.reduce((a, x) => a + (x.c.oz || 0), 0), withSides = list.filter(x => x.c.l != null || x.c.r != null), L0 = withSides.reduce((a, x) => a + (x.c.l || 0), 0), R0 = withSides.reduce((a, x) => a + (x.c.r || 0), 0);
  const dayN = new Set(list.map(x => x.e.d)).size, places = {}; list.forEach(x => { const p = x.c.place || '—'; (places[p] ||= []).push(x.c.oz || 0); });
  const comfort = {}; list.forEach(x => x.c.comfort.forEach(k => comfort[k] = (comfort[k] || 0) + 1)); const colour = list.filter(x => x.c.colour.length);
  const kp = kpiTile(L('Per day', 'Par jour'), volStr(tot / Math.max(1, dayN)), L(`${(list.length / Math.max(1, dayN)).toFixed(1)} sessions a day`, `${(list.length / Math.max(1, dayN)).toFixed(1).replace('.', ',')} séances par jour`))
    + kpiTile(L('Per session', 'Par séance'), volStr(tot / list.length), L(`${list.length} sessions`, `${list.length} séances`))
    + (L0 + R0 > 0 ? kpiTile(L('Left · right', 'Gauche · droit'), `${Math.round(L0 / (L0 + R0) * 100)}% · ${Math.round(R0 / (L0 + R0) * 100)}%`, L(`${volStr(L0)} · ${volStr(R0)}`, `${volStr(L0)} · ${volStr(R0)}`)) : '');
  const pl = Object.entries(places).filter(([p]) => p !== '—').map(([p, v]) => `${pumpL(p)} ${volStr(v.reduce((a, b) => a + b, 0) / v.length)}`);
  return `<div class="card" style="margin-top:14px"><div class="card-head"><div><h2>🧴 ${L('Pumping', 'Tire-lait')}</h2><div class="sub">${L('Output per day, by side · tap a bar for the day', 'Production par jour, par côté · touchez une barre pour la journée')}</div></div></div>
    <div class="kpis">${kp}</div><div class="chartbox" style="height:220px;margin-top:8px"><canvas id="chPump"></canvas></div>
    ${pl.length ? `<p class="faint" style="margin:8px 0 0">${L('Per session, by where:', 'Par séance, selon le lieu :')} ${pl.map(esc).join(' · ')}</p>` : ''}
    ${Object.keys(comfort).length || colour.length ? `<p style="margin:8px 0 0">${Object.entries(comfort).map(([k, n]) => `<span class="chip">${esc(pumpL(k))} · ${n}</span>`).join(' ')}${colour.length ? ` <span class="chip bad">${esc(pumpL('unusual-colour'))} · ${colour.length}</span>` : ''}</p>
      <p class="faint" style="font-size:12px;margin:4px 0 0">${L('Pain, a sore red spot, or pink or red milk that keeps coming back: worth mentioning to a doctor or lactation consultant.', 'Douleur, zone rouge sensible, ou lait rosé ou rouge qui revient : à mentionner à un médecin ou une consultante en lactation.')}</p>` : ''}
    ${setupHTML}</div>`;
}
function pumpChart(days){
  if (!$('#chPump') || !hasChart()) return; chartBase();
  const set = new Set(days.map(d => d.D)), list = DATA.events.filter(e => e.k === 'pump' && set.has(e.d)).map(e => ({ e, c: pumpInfo(e) }));
  const per = (D, f) => +toDisp(list.filter(x => x.e.d === D).reduce((a, x) => a + f(x.c), 0)) || 0;
  mkChart('chPump', { type: 'bar', days: days.map(d => d.D), data: { labels: days.map(dayLabel), datasets: [
    { label: L('Left', 'Gauche'), data: days.map(d => per(d.D, c => c.l || 0)), backgroundColor: '#a78bfa', stack: 'p', borderRadius: 3 },
    { label: L('Right', 'Droit'), data: days.map(d => per(d.D, c => c.r || 0)), backgroundColor: '#f472b6', stack: 'p', borderRadius: 3 },
    { label: L('Not split', 'Sans détail'), data: days.map(d => per(d.D, c => c.l == null && c.r == null ? c.oz || 0 : 0)), backgroundColor: '#94a3b8', stack: 'p', borderRadius: 3 }] },
    options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, title: { display: true, text: unitTxt() } } } } });
}
document.addEventListener('change', e => { const t = e.target; if (!t.matches?.('[data-psetup]')) return; S.pumpSetup ||= {}; S.pumpSetup[t.dataset.psetup] = t.value.trim(); saveSettings(); });
{ const base = renderNutrition; renderNutrition = function(){ base(); const b = $('#pumpBox'); if (!b) return; const days = visibleDays();
    b.innerHTML = breastOn() ? `<div id="stashBox">${stashHTML()}</div>${pumpHTML(days)}` : ''; pumpChart(days); }; }
/** Today: a heads-up when stash milk is due today or past its time. */
{ const base = budgetHTML;
  budgetHTML = function(S0){ const h = base(S0); if (!breastOn()) return h; const its = stashItems(); if (!its.length) return h;
    const due = its.filter(x => stashAge(x).st !== 'ok'), over = due.filter(x => stashAge(x).st === 'over').length;
    const fr = its.filter(x => x.where === 'fridge').reduce((a, x) => a + x.oz, 0), fz = its.filter(x => x.where === 'freezer').reduce((a, x) => a + x.oz, 0);
    return h + `<div class="bpill${over ? ' over' : ''}" data-gostash style="cursor:pointer"><div class="row"><span class="k">🧊 ${L('Milk stash', 'Réserve')}</span><span class="v">${volStr(fr)} · ❄️ ${volStr(fz)}${due.length ? ` · ⚠ ${due.length}` : ''}</span></div></div>`; };
  document.addEventListener('click', e => { if (!e.target.closest('[data-gostash]')) return; setView('nutrition'); setTimeout(() => $('#stashBox')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150); });
}
