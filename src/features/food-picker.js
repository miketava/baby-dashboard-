/* ═════════════════════════════════════════════════════════════════════════════
   3.22.0 — FOOD PICKER. Foods come from what you've logged at meals and snacks (Tags, plus food words in Notes), so the
   list grows on its own. In the Quick Log form and the phone's Food sheet: Recent (last eaten, this meal first),
   Often (most logged in the last 60 days), and as you type, a short list of matches to tap. Tapping a food adds it to
   the entry's tags; tapping it again takes it off. Foods never logged before are marked ✨ new.
   ═════════════════════════════════════════════════════════════════════════════ */
let FOOD_DB = null, FOOD_DB_KEY = '';
/** { food: { n, n60, last, byCat: { Breakfast: n… }, lastCat: { Breakfast: s… } } } from every meal entry. */
function foodDB(){
  const evs = DATA.events || [], key = evs.length + '|' + (evs[evs.length - 1]?.s ?? '') + '|' + kidIdx();
  if (FOOD_DB && FOOD_DB_KEY === key) return FOOD_DB;
  const db = {}, cut = todayIdx() - 60;
  evs.filter(e => e.k === 'meal').forEach(e => foodsOf(e).forEach(f => { if (!f || f.length > 40) return;
    const x = db[f] ||= { n: 0, n60: 0, last: -Infinity, byCat: {}, lastCat: {} };
    x.n++; if (e.d >= cut) x.n60++; if (e.s > x.last) x.last = e.s; x.byCat[e.cat] = (x.byCat[e.cat] || 0) + 1; if (!(e.s <= x.lastCat[e.cat])) x.lastCat[e.cat] = e.s; }));
  FOOD_DB = db; FOOD_DB_KEY = key; return db;
}
const foodNorm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const foodTagsOf = v => String(v || '').split(',').map(foodNorm).filter(Boolean);
/** Suggestions for a meal: recent and often (excluding what's already picked); matches for what's being typed. */
function foodSuggest(cat, typed, have = []){
  const db = foodDB(), picked = new Set(have.map(foodNorm)), all = Object.entries(db).filter(([f]) => !picked.has(f));
  const recentCat = all.filter(([, x]) => cat && x.lastCat[cat] != null).sort((a, b) => b[1].lastCat[cat] - a[1].lastCat[cat]).map(([f]) => f);
  const recentAny = all.sort((a, b) => b[1].last - a[1].last).map(([f]) => f);
  const recent = [...new Set([...recentCat.slice(0, 5), ...recentAny])].slice(0, 8);
  const often = all.filter(([f, x]) => x.n60 >= 2 && !recent.includes(f)).sort((a, b) => (b[1].n60 + (b[1].byCat[cat] || 0) * 0.5) - (a[1].n60 + (a[1].byCat[cat] || 0) * 0.5)).slice(0, 8).map(([f]) => f);
  let match = [];
  const q = foodNorm(typed);
  if (q) {
    const pool = new Set([...Object.keys(db), ...foodDict().set]), score = f => f.startsWith(q) ? 0 : f.split(/[\s-]/).some(w => w.startsWith(q)) ? 1 : f.includes(q) ? 2 : 9;
    match = [...pool].filter(f => !picked.has(f) && score(f) < 9).sort((a, b) => score(a) - score(b) || (db[b]?.n || 0) - (db[a]?.n || 0) || a.length - b.length).slice(0, 10);
  }
  return { recent, often, match, q, isNew: q && !db[q] && !picked.has(q) };
}
/** The chip rows. scope: 'ql' (Quick Log form) or 'm2' (phone sheet). */
function foodPickHTML(scope, cat, have, typed){
  const s = foodSuggest(cat, typed, have), db = foodDB();
  const chip = f => `<button type="button" class="chip fchip" data-fp="${scope}" data-food="${esc(f)}">${esc(f)}${db[f] ? '' : ' <span class="fnew">✨</span>'}</button>`;
  const row = (lbl, list) => list.length ? `<div class="fprow"><span class="faint">${lbl}</span><div class="chips">${list.map(chip).join('')}</div></div>` : '';
  const picked = have.length ? `<div class="fprow"><span class="faint">${L('On the plate', 'Dans l’assiette')}</span><div class="chips">${have.map(f => `<button type="button" class="chip on fchip" data-fp="${scope}" data-food="${esc(f)}" data-off="1">${esc(f)} ✕</button>`).join('')}</div></div>` : '';
  if (s.q) return picked + row(L('Matches', 'Suggestions'), s.match) + (s.isNew ? `<div class="fprow"><div class="chips"><button type="button" class="chip fchip" data-fp="${scope}" data-food="${esc(s.q)}">＋ ${esc(s.q)} <span class="fnew">✨ ${L('new', 'nouveau')}</span></button></div></div>` : '');
  if (!s.recent.length && !s.often.length) return picked + `<p class="hint" style="margin:4px 0">${L('Type a food: the ones you log are suggested next time.', 'Tapez un aliment : ceux que vous notez sont suggérés la prochaine fois.')}</p>`;
  return picked + row(L('Recent', 'Récents'), s.recent) + row(L('Often', 'Souvent'), s.often);
}

/* ── Quick Log form: under Tags on a meal or snack ── */
function qlFoodToken(){ const v = $('#qlForm [name=Tags]')?.value || ''; const i = v.lastIndexOf(','); const tail = v.slice(i + 1); return /\S/.test(tail) && !/,\s*$/.test(v) && !foodDB()[foodNorm(tail)] ? tail : ''; }
function qlFoodRender(){ const box = $('#qlFood'), inp = $('#qlForm [name=Tags]'); if (!box || !inp) return;
  const cat = $('#qlForm [name=Category]')?.value || '', typed = qlFoodToken(), have = foodTagsOf(inp.value).filter(f => !NON_FOOD_TAGS.has(f.replace(/\s+/g, '-')) && foodNorm(f) !== foodNorm(typed));
  box.innerHTML = foodPickHTML('ql', cat, have, typed); }
document.addEventListener('input', e => { if (e.target.matches?.('#qlForm [name=Tags]') && $('#qlFood')) qlFoodRender(); });
document.addEventListener('click', e => {
  const c = e.target.closest('.fchip[data-fp="ql"]'); if (!c) return; e.preventDefault();
  const inp = $('#qlForm [name=Tags]'); if (!inp) return; const f = c.dataset.food, typed = qlFoodToken();
  let list = foodTagsOf(inp.value); if (typed) list = list.filter(x => x !== foodNorm(typed));
  list = c.dataset.off ? list.filter(x => x !== f) : list.includes(f) ? list : [...list, f];
  inp.value = list.join(', ') + (list.length && !c.dataset.off ? ', ' : ''); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch {} haptic(5); qlFoodRender();
}, true);

/* ── the phone's Food sheet: what she ate, then how it went ── */
{ const base = renderMini;
  renderMini = function(){ base(); if (M2S?.kind !== 'meal') return;
    const s = M2S.sel; s.foods ||= []; const grid = $('#m2sheetBody .m2grid3'); if (!grid) return;
    grid.insertAdjacentHTML('beforebegin', `<div class="m2lbl">${L('What she ate', 'Ce qu’elle a mangé')}</div>
      <div id="m2food" class="fpick">${foodPickHTML('m2', s.meal, s.foods, s.ftyped || '')}</div>
      <label class="m2field"><input type="text" data-ftype value="${esc(s.ftyped || '')}" placeholder="${esc(L('Type a food…', 'Tapez un aliment…'))}" autocomplete="off" enterkeyhint="done"></label><div class="m2lbl">${L('How it went', 'Comment ça s’est passé')}</div>`); }; }
document.addEventListener('input', e => { if (M2S?.kind !== 'meal' || !e.target.matches?.('[data-ftype]')) return; const s = M2S.sel;
  const v = e.target.value; if (/,\s*$/.test(v)) { const f = foodNorm(v.replace(/,\s*$/, '')); if (f && !s.foods.includes(f)) s.foods.push(f); e.target.value = ''; s.ftyped = ''; }
  else s.ftyped = v;
  $('#m2food').innerHTML = foodPickHTML('m2', s.meal, s.foods, s.ftyped || ''); });
document.addEventListener('keydown', e => { if (M2S?.kind !== 'meal' || !e.target.matches?.('[data-ftype]') || e.key !== 'Enter') return; e.preventDefault();
  const s = M2S.sel, f = foodNorm(e.target.value); if (f && !s.foods.includes(f)) s.foods.push(f); s.ftyped = ''; renderMini(); $('#m2sheetBody [data-ftype]')?.focus(); });
document.addEventListener('click', e => {
  const c = e.target.closest('.fchip[data-fp="m2"]'); if (!c || M2S?.kind !== 'meal') return; e.preventDefault(); e.stopPropagation();
  const s = M2S.sel, f = c.dataset.food; s.foods = c.dataset.off ? s.foods.filter(x => x !== f) : s.foods.includes(f) ? s.foods : [...s.foods, f];
  if (!c.dataset.off) s.ftyped = ''; haptic(5); renderMini();
}, true);
/* the foods go with the entry: on Ate well / Partly / Refused (the sheet closes before the row is saved, so they're picked up first), and into the full form */
let FP_MEAL = null;
const fpSelFoods = s => [...(s.foods || []), ...(foodNorm(s.ftyped) && !(s.foods || []).includes(foodNorm(s.ftyped)) ? [foodNorm(s.ftyped)] : [])];
document.addEventListener('click', e => { if (M2S?.kind === 'meal' && e.target.closest('#m2sheetBody [data-mact^="meal:"]')) FP_MEAL = fpSelFoods(M2S.sel); }, true);
{ const base = quickAppend;
  quickAppend = function(row, what, opt){ const foods = FP_MEAL; FP_MEAL = null;
    if (foods?.length && row && /^(Breakfast|Lunch|Dinner|Snack)$/.test(row['Category'] || '')) { row['Tags'] = [...foodTagsOf(row['Tags']), ...foods].filter((x, i, a) => a.indexOf(x) === i).join(', '); what = `${what} · ${foods.join(', ')}`; }
    return base(row, what, opt); }; }
let FP_CARRY = null;
{ const base = miniDetail; miniDetail = function(){ const s = M2S?.kind === 'meal' ? M2S.sel : null; FP_CARRY = s ? fpSelFoods(s) : null; return base(); }; }
{ const base = openQuickLogWith;
  openQuickLogWith = function(row, ...rest){ if (FP_CARRY?.length && row && !row['Tags']) row['Tags'] = FP_CARRY.join(', '); FP_CARRY = null; return base(row, ...rest); }; }

/* 3.24.3: the matches sit ABOVE the food box (the keyboard covers whatever is below it); when the keyboard opens, keep the
   box in the middle of what's still visible so the chips just above it stay in view. */
/* 3.24.5: while the box has focus, the chip area keeps the height it had (at most about a third of the screen), so
   typing — which shrinks Recent / Often down to a few matches — never moves the box. Matches sit at the bottom of the
   area, right above the box; the area scrolls if a long list needs it. Released a moment after leaving the box (so a
   tap on a chip lands where it was aimed). */
const fpBoxFor = t => t.matches('[data-ftype]') ? $('#m2food') : $('#qlFood');
let FP_UNLOCK = null;
document.addEventListener('focusin', e => { if (!e.target.matches?.('[data-ftype], #qlForm [name=Tags]')) return;
  const t = e.target, box = fpBoxFor(t); clearTimeout(FP_UNLOCK);
  if (box && !box.classList.contains('locked')) { box.style.height = Math.min(box.offsetHeight, Math.round(innerHeight * 0.34)) + 'px'; box.classList.add('locked'); }
  setTimeout(() => { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {} }, 350); });
document.addEventListener('focusout', e => { if (!e.target.matches?.('[data-ftype], #qlForm [name=Tags]')) return;
  const box = fpBoxFor(e.target); clearTimeout(FP_UNLOCK);
  FP_UNLOCK = setTimeout(() => { if (box && !box.parentElement?.contains(document.activeElement?.closest?.('[data-ftype], [name=Tags]') || null)) { box.classList.remove('locked'); box.style.height = ''; } }, 400); });
