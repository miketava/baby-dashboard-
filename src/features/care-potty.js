/* ═════════════════════════════════════════════════════════════════════════════
   3.16.0 — GROOMING & SKIN, POTTY TRAINING, and features offered when the child is old enough.
   Grooming (category “Grooming”, one-off): Tags = what (nails, haircut, hair-wash, cream, nose, ears), nails on
   hands / feet with the tool (clipper, file, grinder, scissors), haircut at-home / salon; Value = the cream's name.
   Creams (S.creams, shared through the Config tab): name, where, times a day, from / until, and why it was stopped.
   Potty (category “Potty”, one-off): Tags = result (pee, poop, both, nothing, dry-check, dry-night), where it went
   (in-potty / accident), how it started (asked / prompted), dry or wet (checks), reward (sticker, treat, praise).
   ═════════════════════════════════════════════════════════════════════════════ */
const GROOM_WHAT = [['nails', '✂️', 'Nails', 'Ongles'], ['haircut', '💇', 'Haircut', 'Coupe de cheveux'], ['hair-wash', '🚿', 'Hair wash', 'Lavage des cheveux'], ['cream', '🧴', 'Cream', 'Crème'], ['nose', '👃', 'Nose', 'Nez'], ['ears', '👂', 'Ears', 'Oreilles']];
const GROOM_NAILS = [['hands', '✋', 'Hands', 'Mains'], ['feet', '🦶', 'Feet', 'Pieds']];
const GROOM_TOOLS = [['clipper', 'Clipper', 'Coupe-ongles'], ['file', 'File', 'Lime'], ['grinder', 'Grinder (Dremel)', 'Ponceuse (Dremel)'], ['scissors', 'Scissors', 'Ciseaux']];
const GROOM_CUT = [['at-home', 'At home', 'À la maison'], ['salon', 'Salon / barber', 'Salon / barbier']];
const groomTags = e => new Set(e.tags);
const isGroom = e => e.k === 'groom';
const lastGroom = (f, D = todayIdx()) => DATA.events.filter(e => isGroom(e) && e.d <= D && f(groomTags(e), e)).sort((a, b) => b.s - a.s)[0] || null;
const daysAgoTxt = n => n === 0 ? L('today', 'aujourd’hui') : n === 1 ? L('yesterday', 'hier') : L(`${n} days ago`, `il y a ${n} jours`);
/** Nails: trimming about once a week for fingers, every couple of weeks for toes (young babies' nails grow fast). */
const NAIL_DUE = { hands: 7, feet: 14 };

/* ── creams ── */
const creams = () => (S.creams || []).filter(c => c.name);
const creamActive = (c, D = todayIdx()) => (!c.from || parseDate(c.from) <= D) && (!c.until || parseDate(c.until) >= D);
const creamSlug = n => medSlug(n);
const creamUses = (c, D) => DATA.events.filter(e => isGroom(e) && e.d === D && e.tags.includes('cream') && (medSlug(e.raw?.value || e.valueRaw || '') === creamSlug(c.name) || (!e.raw?.value && creams().filter(x => creamActive(x, D)).length === 1))).length;
function creamsTodayHTML(){
  const D = todayIdx(), act = creams().filter(c => creamActive(c, D)); if (!act.length) return '';
  return act.map(c => { const n = creamUses(c, D), per = +c.perDay || 1, done = n >= per;
    return `<div class="bpill"><div class="row"><span class="k">🧴 ${esc(c.name)}</span><span class="v">${n} / ${per}${done ? ' ✓' : ''}</span></div>${done || viewOnly() ? '' : `<button type="button" class="btn sm" data-creamuse="${esc(c.id)}" style="margin-top:6px;width:100%">✓ ${L('Applied now', 'Appliquée maintenant')}</button>`}</div>`; }).join('');
}
async function creamUse(id, w){
  const c = creams().find(x => x.id === id); if (!c || !canLog()) return; const r = blankRow(), when = w || { d: todayIdx(), t: nowMin() };
  r['Date'] = isoOf(when.d); r['Start Time'] = fmtTime(when.t); r['Category'] = 'Grooming'; r['Tags'] = 'cream'; r['Value'] = c.name; if (c.area) r['Notes'] = c.area;
  return quickAppend(r, L(`🧴 ${c.name}`, `🧴 ${c.name}`));
}

/* ── Grooming quick sheet ── */
function groomSheetHTML(s){
  const w = new Set(s.what || []), tg = (key, list, sel) => `<div class="m2pills">${list.map(([v, a, b, c]) => { const ic = c ? a : '', en = c ? b : a, fr = c ? c : b; return `<button type="button" class="m2pill${sel.has(v) ? ' on' : ''}" data-gtog="${key}" data-v="${v}">${ic ? ic + ' ' : ''}${esc(L(en, fr))}</button>`; }).join('')}</div>`;
  const act = creams().filter(c => creamActive(c));
  return `<div class="m2lbl">${L('What (one or more)', 'Quoi (un ou plusieurs)')}</div>
    <div class="m2grid3">${GROOM_WHAT.map(([v, ic, en, fr]) => `<button type="button" class="m2big m2tog${w.has(v) ? ' on' : ''}" data-gtog="what" data-v="${v}" aria-pressed="${w.has(v)}"><span class="e">${ic}</span><b>${esc(L(en, fr))}</b></button>`).join('')}</div>
    ${w.has('nails') ? `<div class="m2lbl">${L('Nails', 'Ongles')}</div>${tg('nails', GROOM_NAILS, new Set(s.nails || []))}<div class="m2lbl">${L('With (one or more)', 'Avec (un ou plusieurs)')}</div>${tg('tools', GROOM_TOOLS, new Set(s.tools || []))}` : ''}
    ${w.has('haircut') ? `<div class="m2lbl">${L('Where', 'Où')}</div>${tg('cut', GROOM_CUT, new Set(s.cut ? [s.cut] : []))}${lastGroom(t => t.has('haircut')) ? '' : `<p class="m2hint">🎉 ${L('First haircut! It goes in the milestones too.', 'Première coupe! Elle va aussi dans les étapes.')}</p>`}` : ''}
    ${w.has('cream') ? (act.length ? `<div class="m2lbl">${L('Which cream', 'Quelle crème')}</div><div class="m2pills">${act.map(c => `<button type="button" class="m2pill${(s.cream || act[0].id) === c.id ? ' on' : ''}" data-gtog="cream" data-v="${esc(c.id)}">🧴 ${esc(c.name)}</button>`).join('')}</div>`
      : `<p class="m2hint">${L('Tip: add the cream in Health → Care → Grooming & skin and it’s filled in every time.', 'Astuce : ajoutez la crème dans Santé → Soins → Soins et peau et elle est remplie chaque fois.')}</p>`) : ''}
    ${whenRow(s)}
    <label class="m2field">${L('Notes (optional)', 'Notes (facultatif)')}<input type="text" data-gnote value="${esc(s.note || '')}"></label>
    <button type="button" class="m2big m2save" data-gsave${w.size ? '' : ' disabled'}><b>✓ ${L('Save', 'Enregistrer')}</b></button>`;
}
function groomSave(){
  const s = M2S.sel, w = s.what || []; if (!w.length) return; const when = m2When(s), r = blankRow();
  r['Date'] = isoOf(when.d); r['Start Time'] = fmtTime(when.t); r['Category'] = 'Grooming';
  const tags = [...w]; if (w.includes('nails')) tags.push(...(s.nails || []), ...(s.tools || [])); if (w.includes('haircut') && s.cut) tags.push(s.cut);
  r['Tags'] = tags.join(', ');
  if (w.includes('cream')) { const act = creams().filter(c => creamActive(c)), c = act.find(x => x.id === s.cream) || act[0]; if (c) r['Value'] = c.name; }
  if (s.note) r['Notes'] = s.note;
  const first = w.includes('haircut') && !lastGroom(t => t.has('haircut'));
  closeMini();
  const lbl = w.map(v => L(...GROOM_WHAT.find(x => x[0] === v).slice(2))).join(' + ');
  quickAppend(r, `✂️ ${lbl}`);
  if (first && mod('milestones')) { const m = blankRow(); m['Date'] = r['Date']; m['Start Time'] = r['Start Time']; m['Category'] = 'Milestone'; m['Notes'] = L('First haircut', 'Première coupe de cheveux'); setTimeout(() => quickAppend(m, L('⭐ First haircut', '⭐ Première coupe')), 600); }
}

/* ── Potty quick sheet ── */
const POTTY_BTNS = [['pee', '💧', 'Pee in the potty', 'Pipi dans le pot', 'pee, in-potty'], ['poop', '💩', 'Poop in the potty', 'Caca dans le pot', 'poop, in-potty'], ['both', '💧💩', 'Both', 'Les deux', 'both, in-potty'],
  ['nothing', '🪑', 'Sat, nothing', 'Assis·e, rien', 'nothing'], ['acc-pee', '💦', 'Accident: pee', 'Accident : pipi', 'pee, accident'], ['acc-poop', '🙈', 'Accident: poop', 'Accident : caca', 'poop, accident'],
  ['dry', '✅', 'Dry check: dry', 'Vérif. : sec', 'dry-check, dry'], ['wet', '🌊', 'Dry check: wet', 'Vérif. : mouillé', 'dry-check, wet'], ['night', '🌙', 'Dry overnight', 'Sec la nuit', 'dry-night, dry']];
function pottySheetHTML(s){
  const sel = (key, opts) => `<div class="m2pills">${opts.map(([v, en, fr]) => `<button type="button" class="m2pill${s[key] === v ? ' on' : ''}" data-mpick="${key}" data-v="${v}">${esc(L(en, fr))}</button>`).join('')}</div>`;
  const lp = pottyLast(e => pottyInfo(e).success && /pee|both/.test(pottyInfo(e).what)), ago = lp ? fmtDur(nowAbs() - lp.s) : null;
  return `${ago ? `<p class="m2hint">💧 ${L(`Last pee in the potty ${ago} ago`, `Dernier pipi dans le pot il y a ${ago}`)}</p>` : ''}
    <div class="m2lbl">${L('Who started it (optional)', 'Qui l’a demandé (facultatif)')}</div>${sel('how', [['asked', '🙋 They asked', '🙋 L’enfant a demandé'], ['prompted', '👉 We prompted', '👉 On l’a proposé']])}
    <div class="m2lbl">${L('Reward (optional)', 'Récompense (facultatif)')}</div>${sel('reward', [['sticker', '⭐ Sticker', '⭐ Autocollant'], ['treat', '🍬 Treat', '🍬 Gâterie'], ['praise', '👏 Praise', '👏 Bravo']])}
    ${whenRow(s)}
    <div class="m2grid3">${POTTY_BTNS.map(([v, ic, en, fr]) => bigBtn(`potty:${v}`, ic, L(en, fr))).join('')}</div>`;
}
function pottySave(v){
  const s = M2S.sel, b = POTTY_BTNS.find(x => x[0] === v); if (!b) return; const when = m2When(s), r = blankRow();
  r['Date'] = isoOf(when.d); r['Start Time'] = fmtTime(when.t); r['Category'] = 'Potty';
  r['Tags'] = [b[4], !/dry/.test(v) && s.how, s.reward].filter(Boolean).join(', ');
  closeMini(); return quickAppend(r, `${b[1]} ${L(b[2], b[3])}`, { tile: $('.m2tile[data-tile="potty"]') });
}
const pottyInfo = e => { const t = new Set(e.tags); const what = t.has('both') ? 'both' : t.has('poop') ? 'poop' : t.has('pee') ? 'pee' : t.has('nothing') ? 'nothing' : t.has('dry-night') ? 'night' : t.has('dry-check') ? 'check' : '';
  return { what, success: t.has('in-potty'), accident: t.has('accident'), asked: t.has('asked'), prompted: t.has('prompted'), dry: t.has('dry'), wet: t.has('wet'), reward: ['sticker', 'treat', 'praise'].find(x => t.has(x)) || '' }; };
const pottyEvents = days => { const set = days ? new Set(days.map(d => d.D)) : null; return DATA.events.filter(e => e.k === 'potty' && (!set || set.has(e.d))); };
const pottyLast = f => pottyEvents().filter(e => e.s <= nowAbs() && f(e)).sort((a, b) => b.s - a.s)[0] || null;

/* the mini sheets: Grooming and Potty */
{ const base = renderMini;
  renderMini = function(){ if (!M2S || !['groom', 'potty'].includes(M2S.kind)) return base();
    $('#m2sheetTitle').textContent = M2S.kind === 'groom' ? L('Grooming & skin', 'Soins et peau') : L('Potty', 'Pot'); $('#m2pullhint').textContent = '';
    $('#m2sheetBody').innerHTML = M2S.kind === 'groom' ? groomSheetHTML(M2S.sel) : pottySheetHTML(M2S.sel); }; }
document.addEventListener('click', e => {
  if (!M2S || !['groom', 'potty'].includes(M2S.kind)) return;
  const g = e.target.closest('#m2sheetBody [data-gtog]'); if (g) { const k = g.dataset.gtog, v = g.dataset.v, s = M2S.sel;
    if (k === 'cut' || k === 'cream') s[k] = s[k] === v ? null : v; else { const a = s[k] ||= []; const i = a.indexOf(v); if (i < 0) a.push(v); else a.splice(i, 1); }
    haptic(5); return renderMini(); }
  if (e.target.closest('#m2sheetBody [data-gsave]')) return groomSave();
  const p = e.target.closest('#m2sheetBody [data-mact^="potty:"]'); if (p) { e.stopImmediatePropagation(); return pottySave(p.dataset.mact.split(':')[1]); }
}, true);
document.addEventListener('input', e => { if (M2S?.kind === 'groom' && e.target.matches?.('[data-gnote]')) M2S.sel.note = e.target.value; });

/* home tiles */
{ const base = homeTiles; homeTiles = function(){ const out = base(), more = out.findIndex(t => t.id === 'more'), add = [];
    const nowA = nowAbs();
    if (mod('potty')) { const lp = pottyLast(e => /pee|both/.test(pottyInfo(e).what) && (pottyInfo(e).success || pottyInfo(e).accident)), ev = +(S.potty?.every ?? 90);
      add.push({ id: 'potty', ic: '🚽', n: L('Potty', 'Pot'), sub: lp ? L(`${fmtDur(nowA - lp.s)} ago`, `il y a ${fmtDur(nowA - lp.s)}`) : L('not yet', 'pas encore'), warn: !!(lp && ev && nowA - lp.s > ev && lp.d === todayIdx()) }); }
    if (mod('grooming')) { const ac = creams().filter(c => creamActive(c)), due = ac.filter(c => creamUses(c, todayIdx()) < (+c.perDay || 1));
      add.push({ id: 'groom', ic: ac.length ? '🧴' : '✂️', n: L('Grooming', 'Soins'), sub: ac.length ? (due.length ? L(`cream ${creamUses(ac[0], todayIdx())}/${+ac[0].perDay || 1}`, `crème ${creamUses(ac[0], todayIdx())}/${+ac[0].perDay || 1}`) : L('cream done ✓', 'crème faite ✓')) : (n => n ? L(`nails ${daysAgoTxt(n.days)}`, `ongles ${daysAgoTxt(n.days)}`) : '')(nailsDue()[0]) }); }
    out.splice(more < 0 ? out.length : more, 0, ...add); return out; }; }
document.addEventListener('click', e => { const t = e.target.closest('.m2tile[data-tile="potty"], .m2tile[data-tile="groom"]'); if (!t) return; e.stopImmediatePropagation(); openMini(t.dataset.tile); }, true);

/* ── Today: creams to apply, nails due, the potty timer ── */
function nailsDue(){ return ['hands', 'feet'].map(p => { const l = lastGroom(t => t.has('nails') && (t.has(p) || (!t.has('hands') && !t.has('feet')))); return { p, days: l ? todayIdx() - l.d : null }; }).filter(x => x.days != null && x.days >= NAIL_DUE[x.p]); }
{ const base = budgetHTML;
  budgetHTML = function(S0){ let h = base(S0);
    if (mod('grooming')) { h += creamsTodayHTML(); const nd = nailsDue(); if (nd.length) h += `<div class="bpill"><div class="row"><span class="k">✂️ ${L('Nails', 'Ongles')}</span><span class="v">${nd.map(x => `${x.p === 'hands' ? L('hands', 'mains') : L('feet', 'pieds')} ${daysAgoTxt(x.days)}`).join(' · ')}</span></div></div>`; }
    if (mod('potty')) { const lp = pottyLast(e => /pee|both/.test(pottyInfo(e).what) && (pottyInfo(e).success || pottyInfo(e).accident)), ev = +(S.potty?.every ?? 90), T0 = todayIdx();
      const today = pottyEvents([{ D: T0 }]).map(pottyInfo), ok = today.filter(x => x.success).length, acc = today.filter(x => x.accident).length;
      if (lp || today.length) { const ago = lp ? nowAbs() - lp.s : null, due = ev && ago != null && ago > ev && lp.d === T0;
        h += `<div class="bpill${due ? ' over' : ''}"><div class="row"><span class="k">🚽 ${L('Potty', 'Pot')}</span><span class="v">✓ ${ok} · 💦 ${acc}${ago != null ? ` · ${L(`pee ${fmtDur(ago)} ago`, `pipi il y a ${fmtDur(ago)}`)}` : ''}${due ? ' · ' + L('time for a try?', 'un essai?') : ''}</span></div></div>`; } }
    return h; };
  document.addEventListener('click', e => { const b = e.target.closest('[data-creamuse]'); if (!b) return; creamUse(b.dataset.creamuse); });
}

/* ── Health → Care: Grooming & skin ── */
function groomCardHTML(){
  const T0 = todayIdx(), row = (ic, name, ev, extra = '') => `<div class="gr-row"><span>${ic} ${name}</span><span class="faint">${ev ? `${daysAgoTxt(T0 - ev.d)}${extra ? ' · ' + extra(ev) : ''}` : L('not logged yet', 'pas encore noté')}</span></div>`;
  const tools = ev => GROOM_TOOLS.filter(([v]) => ev.tags.includes(v)).map(([, en, fr]) => L(en, fr)).join(' + ');
  const lastN = p => lastGroom(t => t.has('nails') && (t.has(p) || (!t.has('hands') && !t.has('feet'))));
  const cut = lastGroom(t => t.has('haircut')), cuts = DATA.events.filter(e => isGroom(e) && e.tags.includes('haircut')).sort((a, b) => a.s - b.s);
  return `<div class="gr-list">
      ${row('✋', L('Fingernails', 'Ongles des mains'), lastN('hands'), tools)}${row('🦶', L('Toenails', 'Ongles des pieds'), lastN('feet'), tools)}
      ${row('💇', L('Haircut', 'Coupe de cheveux'), cut, ev => `${ev.tags.includes('salon') ? L('salon', 'salon') : ev.tags.includes('at-home') ? L('at home', 'à la maison') : ''}${cuts.length ? L(` · ${cuts.length} so far, first ${fmtDayShort(cuts[0].d)}`, ` · ${cuts.length} jusqu’ici, première le ${fmtDayShort(cuts[0].d)}`) : ''}`)}
      ${row('🚿', L('Hair wash', 'Lavage des cheveux'), lastGroom(t => t.has('hair-wash')))}${row('👃', L('Nose', 'Nez'), lastGroom(t => t.has('nose')))}</div>
    ${creamsSectionHTML()}`;
}
/** The creams: in use (checked off per day), add / change / stop, and the ones tried before. Shown in Health → Grooming & skin and in Settings → Care & creams. */
function creamsSectionHTML(){
  const T0 = todayIdx();
  const all = creams(), act = all.filter(c => creamActive(c)), past = all.filter(c => !creamActive(c) && c.until).sort((a, b) => b.until.localeCompare(a.until));
  const strip = c => { const days = []; for (let D = Math.max(T0 - 13, c.from ? parseDate(c.from) : T0 - 13); D <= T0; D++) days.push({ D, n: creamUses(c, D) }); const per = +c.perDay || 1;
    return `<div class="medstrip">${days.map(d => `<i class="${d.n >= per ? 'ok' : d.D === T0 ? 'today' : d.n ? 'part' : 'miss'}" title="${esc(fmtDayShort(d.D))}: ${d.n}/${per}"></i>`).join('')}</div>`; };
  const creamHTML = c => `<div class="gr-cream"><div class="row sp"><b>🧴 ${esc(c.name)}</b><span class="faint">${L(`${+c.perDay || 1}× a day`, `${+c.perDay || 1}× par jour`)}${c.area ? ' · ' + esc(c.area) : ''}${c.from ? ' · ' + L(`since ${fmtDayShort(parseDate(c.from))}`, `depuis le ${fmtDayShort(parseDate(c.from))}`) : ''}</span></div>${strip(c)}
    ${viewOnly() ? '' : `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button type="button" class="btn sm" data-crswitch="${esc(c.id)}">🔁 ${L('Change cream', 'Changer de crème')}</button><button type="button" class="btn sm ghost" data-crstop="${esc(c.id)}">⏹ ${L('Stop', 'Arrêter')}</button></div>`}</div>`;
  const form = UI.crForm ? `<div class="gr-form"><b>${UI.crForm.from ? L(`Instead of ${esc(UI.crForm.fromName)}`, `À la place de ${esc(UI.crForm.fromName)}`) : UI.crForm.stop ? L(`Stopping ${esc(UI.crForm.fromName)}`, `Arrêt de ${esc(UI.crForm.fromName)}`) : L('New cream', 'Nouvelle crème')}</b>
      ${UI.crForm.stop ? '' : `<label class="field">${L('Name', 'Nom')}<input type="text" data-crf="name" placeholder="${esc(L('e.g. Aveeno Eczema Care', 'p. ex. Aveeno Eczéma'))}"></label>
      <div class="row" style="gap:8px"><label class="field" style="flex:2">${L('Where on the body', 'Où sur le corps')}<input type="text" data-crf="area" placeholder="${esc(L('e.g. cheeks, elbows', 'p. ex. joues, coudes'))}"></label><label class="field" style="flex:1">${L('Times a day', 'Fois par jour')}<input type="number" min="1" max="12" data-crf="perDay" value="${UI.crForm.perDay || 3}"></label></div>`}
      ${UI.crForm.from || UI.crForm.stop ? `<label class="field">${L(`What didn’t work with ${esc(UI.crForm.fromName)}? (optional)`, `Qu’est-ce qui n’a pas marché avec ${esc(UI.crForm.fromName)}? (facultatif)`)}<input type="text" data-crf="why" placeholder="${esc(L('e.g. still red after 2 weeks, stung', 'p. ex. encore rouge après 2 semaines, piquait'))}"></label>` : ''}
      <div class="row" style="gap:8px"><button type="button" class="btn sm primary" data-crsave>✓ ${L('Save', 'Enregistrer')}</button><button type="button" class="btn sm ghost" data-crcancel>${L('Cancel', 'Annuler')}</button></div></div>` : '';
  return `<h4 class="gr-h">${L('Creams', 'Crèmes')}</h4>${act.map(creamHTML).join('') || `<p class="faint">${L('No cream in use. Add the one your doctor suggested and every application can be checked off.', 'Aucune crème en cours. Ajoutez celle suggérée par votre médecin pour cocher chaque application.')}</p>`}
    ${form || (viewOnly() ? '' : `<button type="button" class="btn sm" data-cradd>＋ ${L('Add a cream', 'Ajouter une crème')}</button>`)}
    ${past.length ? `<details class="gr-past"><summary>${L(`Creams tried before (${past.length})`, `Crèmes essayées avant (${past.length})`)}</summary>${past.map(c => `<p><b>${esc(c.name)}</b> <span class="faint">${c.from ? fmtDayShort(parseDate(c.from)) + ' – ' : ''}${fmtDayShort(parseDate(c.until))}</span>${c.why ? `<br>${esc(c.why)}` : ''}</p>`).join('')}</details>` : ''}`;
}
function renderGroom(){ const b = $('#groomBox'); if (b) b.innerHTML = mod('grooming') ? groomCardHTML() : ''; const sc = $('#setCreams'); if (sc) sc.innerHTML = creamsSectionHTML(); }
{ const base = renderHealth; renderHealth = function(){ base(); renderGroom(); }; }
document.addEventListener('click', e => {
  if (e.target.closest('[data-cradd]')) { UI.crForm = { perDay: 3 }; return renderGroom(); }
  const sw = e.target.closest('[data-crswitch]'), st = e.target.closest('[data-crstop]');
  if (sw || st) { const c = creams().find(x => x.id === (sw || st).dataset[sw ? 'crswitch' : 'crstop']); if (!c) return; UI.crForm = { from: sw ? c.id : null, stop: st ? c.id : null, fromName: c.name, perDay: c.perDay || 3 }; return renderGroom(); }
  if (e.target.closest('[data-crcancel]')) { UI.crForm = null; return renderGroom(); }
  if (e.target.closest('[data-crsave]')) {
    const box = e.target.closest('#groomBox, #setCreams') || $('#groomBox'), f = UI.crForm, v = k => box?.querySelector(`[data-crf="${k}"]`)?.value.trim() || '', T = isoOf(todayIdx()), Y = isoOf(todayIdx() - 1); S.creams ||= [];
    const old = f.from || f.stop ? S.creams.find(x => x.id === (f.from || f.stop)) : null;
    if (!f.stop && !v('name')) return toast(L('Add the cream’s name', 'Ajoutez le nom de la crème'), true);
    if (old) { old.until = f.stop ? T : Y; if (v('why')) old.why = v('why'); }
    if (!f.stop) S.creams.push({ id: 'c' + Date.now().toString(36), name: v('name'), area: v('area'), perDay: +v('perDay') || 3, from: T, ...(old ? { replaces: old.name } : {}) });
    UI.crForm = null; saveSettings(); renderGroom(); renderAll?.(); toast(f.stop ? L('Cream stopped', 'Crème arrêtée') : L(`🧴 ${v('name')} saved`, `🧴 ${v('name')} enregistrée`));
  }
});
/** Doctor summary: the creams in use and the ones that didn't work. */
function docCreamsLine(a, b){
  const used = creams().filter(c => (!c.from || parseDate(c.from) <= b) && (!c.until || parseDate(c.until) >= a)); if (!used.length) return '';
  return `<b>${L('Creams', 'Crèmes')}</b> ${used.map(c => { const per = +c.perDay || 1; let due = 0, got = 0; for (let D = Math.max(a, c.from ? parseDate(c.from) : a); D <= Math.min(b, c.until ? parseDate(c.until) : b, todayIdx() - 1); D++) { if (!DAYS.has(D)) continue; due += per; got += Math.min(per, creamUses(c, D)); }
    return `${esc(c.name)}${c.area ? ' (' + esc(c.area) + ')' : ''} · ${L(`${per}× a day`, `${per}× par jour`)}${due ? ' · ' + L(`${got} of ${due} applied`, `${got} sur ${due} appliquées`) : ''}${c.until ? ` · ${L('stopped', 'arrêtée')} ${fmtDayShort(parseDate(c.until))}${c.why ? ': ' + esc(c.why) : ''}` : ''}`; }).join(' · ')}`;
}

/* ── Potty training section ── */
function renderPotty(){
  const root = $('#pottyRoot'); if (!root || !mod('potty')) return;
  if (CH.chPotty) { CH.chPotty.destroy(); delete CH.chPotty; }
  const days = visibleDays().filter(d => d.D <= todayIdx()), evs = pottyEvents(days).map(e => ({ e, i: pottyInfo(e) })), T0 = todayIdx();
  const day = D => evs.filter(x => x.e.d === D), td = day(T0).map(x => x.i);
  const succ = evs.filter(x => x.i.success), acc = evs.filter(x => x.i.accident), tries = evs.filter(x => x.i.success || x.i.what === 'nothing');
  const asked = evs.filter(x => (x.i.success || x.i.accident || x.i.what === 'nothing') && (x.i.asked || x.i.prompted)), askedPct = asked.length ? Math.round(asked.filter(x => x.i.asked).length / asked.length * 100) : null;
  const checks = evs.filter(x => x.i.what === 'check'), dryPct = checks.length ? Math.round(checks.filter(x => x.i.dry).length / checks.length * 100) : null, nights = evs.filter(x => x.i.what === 'night').length;
  let streak = 0; for (let D = T0; D >= T0 - 60; D--) { const d = day(D); if (!d.length) { if (D === T0) continue; break; } if (d.some(x => x.i.accident)) break; streak++; }
  const rate = succ.length + acc.length ? Math.round(succ.length / (succ.length + acc.length) * 100) : null;
  const lp = pottyLast(e => /pee|both/.test(pottyInfo(e).what) && (pottyInfo(e).success || pottyInfo(e).accident));
  const kp = kpiTile(L('Today', 'Aujourd’hui'), `✓ ${td.filter(x => x.success).length} · 💦 ${td.filter(x => x.accident).length}`, lp ? L(`last pee ${fmtDur(nowAbs() - lp.s)} ago`, `dernier pipi il y a ${fmtDur(nowAbs() - lp.s)}`) : '')
    + kpiTile(L('In the potty', 'Dans le pot'), rate == null ? '—' : rate + '%', L(`${succ.length} of ${succ.length + acc.length} pees & poops`, `${succ.length} sur ${succ.length + acc.length} pipis et cacas`))
    + kpiTile(L('They asked', 'Demandé par l’enfant'), askedPct == null ? '—' : askedPct + '%', L('of the trips noted', 'des essais notés'))
    + kpiTile(L('No accidents', 'Sans accident'), streak, L(`day${streak === 1 ? '' : 's'} in a row`, `jour${streak > 1 ? 's' : ''} de suite`))
    + (checks.length ? kpiTile(L('Dry checks', 'Vérifications'), dryPct + '%', L(`dry · ${nights} dry night${nights === 1 ? '' : 's'}`, `sec · ${nights} nuit${nights > 1 ? 's' : ''} au sec`)) : '');
  root.innerHTML = `<div class="card"><div class="card-head"><div><h2>🚽 ${L('Potty training', 'Apprentissage de la propreté')}</h2><div class="sub">${L('In the potty vs accidents per day, who started it, dry checks · tap a bar for the day', 'Pot vs accidents par jour, qui l’a demandé, vérifications · touchez une barre pour la journée')}</div></div></div>
      <div class="kpis">${kp}</div><div class="chartbox" style="height:240px;margin-top:8px"><canvas id="chPotty"></canvas></div>
      <div class="row wrap" style="gap:8px;align-items:center;margin-top:10px"><label class="field" style="max-width:260px">${L('Remind to try after (minutes, 0 = off)', 'Rappeler un essai après (minutes, 0 = non)')}<input type="number" min="0" step="15" data-pottyevery value="${esc(S.potty?.every ?? 90)}"></label>
        <p class="faint" style="font-size:12px;margin:0;flex:1;min-width:200px">${L('Counts from the last pee (in the potty or not). The Potty tile and Today turn amber when it’s been longer.', 'Compte depuis le dernier pipi (dans le pot ou non). La tuile Pot et Aujourd’hui deviennent ambre après ce délai.')}</p></div></div>`;
  if (hasChart()) { chartBase();
    const per = (D, f) => day(D).filter(x => f(x.i)).length;
    mkChart('chPotty', { type: 'bar', days: days.map(d => d.D), data: { labels: days.map(dayLabel), datasets: [
      { label: L('Pee in the potty', 'Pipi dans le pot'), data: days.map(d => per(d.D, i => i.success && i.what === 'pee')), backgroundColor: '#22c55e', stack: 'p', borderRadius: 3 },
      { label: L('Poop in the potty', 'Caca dans le pot'), data: days.map(d => per(d.D, i => i.success && i.what !== 'pee')), backgroundColor: '#15803d', stack: 'p', borderRadius: 3 },
      { label: L('Sat, nothing', 'Assis·e, rien'), data: days.map(d => per(d.D, i => i.what === 'nothing')), backgroundColor: '#cbd5e1', stack: 'p', borderRadius: 3 },
      { label: L('Accidents', 'Accidents'), data: days.map(d => per(d.D, i => i.accident)), backgroundColor: '#ef4444', stack: 'a', borderRadius: 3 }] },
      options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } }); }
}
document.addEventListener('change', e => { const t = e.target; if (!t.matches?.('[data-pottyevery]')) return; S.potty ||= {}; S.potty.every = Math.max(0, +t.value || 0); saveSettings(); });

/* ── features offered when the child is old enough (instead of turning on by themselves) ── */
const AGE_OFFERS = [
  { mod: 'potty', mo: 18, ic: '🚽', en: 'Potty training', fr: 'Apprentissage de la propreté', den: 'Log potty tries and accidents in a tap, see the success rate, who started it, dry checks and dry nights, with a gentle reminder to try.', dfr: 'Notez essais et accidents en un toucher, avec le taux de réussite, qui l’a demandé, les vérifications et les nuits au sec, et un petit rappel pour essayer.' },
  { mod: 'screen', mo: 18, ic: '📺', en: 'Screen time', fr: 'Temps d’écran', den: 'Shows, videos and movies against a daily limit, what was enjoyed most and where to find it.', dfr: 'Émissions, vidéos et films par rapport à une limite par jour, ce qui a été aimé et où le trouver.' },
];
const ageMonths = () => { const dob = childDob(); return dob ? (todayIdx() - parseDate(dob)) / 30.44 : null; };
function ageOffers(){
  if (viewOnly()) return []; const mo = ageMonths(); if (mo == null) return [];
  const asked = S.profile?.offered || {};
  return AGE_OFFERS.filter(o => mo >= o.mo && S.profile?.modules?.[o.mod] === undefined && (!asked[o.mod] || (asked[o.mod].startsWith?.('later:') && asked[o.mod].slice(6) <= isoOf(todayIdx()))));
}
function offerHTML(){ const o = ageOffers()[0]; if (!o) return ''; const n = kidName(kidIdx()), y = Math.floor(ageMonths() / 12), m = Math.floor(ageMonths() % 12);
    const age = y ? L(`${y} year${y > 1 ? 's' : ''}${m ? ` ${m} month${m > 1 ? 's' : ''}` : ''}`, `${y} an${y > 1 ? 's' : ''}${m ? ` ${m} mois` : ''}`) : L(`${m} months`, `${m} mois`);
    return `<div class="offer"><div><b>${o.ic} ${L(`${esc(n)} is ${age}: ready for ${o.en}?`, `${esc(n)} a ${age} : prêt·e pour ${o.fr}?`)}</b><p>${L(o.den, o.dfr)}</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm primary" data-offer="${o.mod}" data-ans="on">${L('Turn it on', 'L’activer')}</button><button type="button" class="btn sm" data-offer="${o.mod}" data-ans="later">${L('In a month', 'Dans un mois')}</button><button type="button" class="btn sm ghost" data-offer="${o.mod}" data-ans="no">${L('No thanks', 'Non merci')}</button></div></div>`; }
{ const base = budgetHTML; budgetHTML = function(S0){ return offerHTML() + base(S0); }; }
{ const base = renderHome; renderHome = function(){ base(); const b = $('#m2home'); if (b && !b.querySelector('.offer')) { const h = offerHTML(); if (h) b.insertAdjacentHTML('afterbegin', h); } }; }
document.addEventListener('click', e => { const b = e.target.closest('[data-offer]'); if (!b) return; const k = b.dataset.offer, a = b.dataset.ans; S.profile.offered ||= {};
  if (a === 'on') { S.profile.modules[k] = true; S.profile.offered[k] = 'on'; } else if (a === 'no') { S.profile.modules[k] = false; S.profile.offered[k] = 'no'; } else S.profile.offered[k] = 'later:' + isoOf(todayIdx() + 30);
  saveSettings(); applyModules?.(); renderAll?.(); if (a === 'on') toast(L('Turned on: Settings → Child & features turns it off', 'Activé : Paramètres → Enfant et fonctions pour le désactiver')); });

/* ── Phone home: the same at a glance (the budget pills live in the Today details) ── */
{ const base = glanceChips;
  glanceChips = function(S0){ const out = base(S0), T0 = todayIdx(), meter = (v, max) => `<i class="mt"><b style="width:${Math.max(0, Math.min(100, max ? v / max * 100 : 0)).toFixed(0)}%"></b></i>`;
    if (mod('grooming')) creams().filter(c => creamActive(c)).forEach(c => { const n = creamUses(c, T0), per = +c.perDay || 1; out.push({ k: 'cream-' + c.id, v: `${n}/${per}`, l: L('cream', 'crème'), m: meter(n, per), go: 'health' }); });
    if (mod('potty')) { const td = pottyEvents([{ D: T0 }]).map(pottyInfo); if (td.length) out.push({ k: 'potty', v: `${td.filter(x => x.success).length} · ${td.filter(x => x.accident).length}`, l: L('potty · accidents', 'pot · accidents'), go: 'potty' }); }
    if (mod('screen') && typeof scrToday === 'function') { const m = scrToday(), lim = scrLimit(); if (m || scrEvents([{ D: T0 }]).some(x => x.c.live)) out.push({ k: 'screen', v: fmtDur(Math.round(m)) + (lim != null && m > lim ? ' ⚠' : ''), l: L('screen', 'écran'), m: lim ? meter(m, lim) : '', go: 'screen' }); }
    if (typeof breastOn === 'function' && breastOn() && typeof stashItems === 'function' && stashItems().length) { const due = stashItems().filter(x => stashAge(x).st !== 'ok').length;
      out.push({ k: 'stash', v: volStr(stashItems().reduce((a, x) => a + x.oz, 0)) + (due ? ' ⚠' : ''), l: L('milk stash', 'réserve'), go: 'nutrition' }); }
    return out; }; }
/* holding the Grooming tile applies the cream that's due (the quick way); otherwise its sheet */
{ const base = quickNow; quickNow = function(btn){ if (btn?.dataset?.tile === 'groom') { const due = creams().filter(c => creamActive(c) && creamUses(c, todayIdx()) < (+c.perDay || 1)); if (due.length) { haptic(25); return creamUse(due[0].id); } } return base(btn); }; }
