/* ═══════════════════════════════════════════════════════════════════
   V19 · FAMILY TREES — fixing links later. The Place sheet (who are their parents, partners, same parents as…,
   which couple each child hangs from), a person picker, “same person as…” (merge), the table view, loose ends,
   drag one card onto another to link them, and the tray of people not placed yet.
   Data helpers are in features/family-data.js; the tree itself in next/family-tree.js.
   ═══════════════════════════════════════════════════════════════════ */
const FX = { of: null, snap: null, n: 0, pick: null, same: null, mv: null, merge: null, tsort: 'gen', tfilt: '', lastAdd: null, drag: null };
const fxContactName = v => ({ 'in touch': L('In touch', 'En contact'), 'no contact': L('No contact', 'Pas de contact'), unknown: L('Unknown', 'Inconnu') })[v] || v || '';
const fxNorm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const fxIn = id => famInTree(famP(id), FT.tree);
const fxName = id => { const p = famP(id); return !p ? '' : famUnknown(p) ? '?' + (p.note ? ` (${p.note})` : '') : famName(p); };
const fxSub = id => { const a = famAnchor(); return [id === a ? L('At the centre', 'Au centre') : famRelation(id, a), ftYear(famP(id)?.born)].filter(Boolean).join(' · '); };
/** The tree a new person goes into: the one on screen. */
const fxTreeFor = of => { const p = famP(of); return p && p.tree !== 'both' ? p.tree : FT.tree; };
/** Default kind for someone's parent: the child's parents in Our family are foster (or adoptive); everyone else's are birth parents. */
const fxParentKind = of => of === famAnchor() ? ftParentKind() : 'bio';

/* ── after every change: save, redraw the tree behind (cards glide), refresh the open sheet, one Undo for the visit ── */
function fxChanged(msg){
  famSave(); FX.n++; FT.flip = true; renderFamily();
  if (FX.of && $('#mFam').classList.contains('on') && FM?.mode === 'place') fxRenderPlace();
  const snap = FX.snap, of = FX.of, n = FX.n;
  snack(esc(msg || L(`${fxName(of)}: ${n} change${n > 1 ? 's' : ''}`, `${fxName(of)} : ${n} changement${n > 1 ? 's' : ''}`)), { undo: () => { famRestore(snap); FX.n = 0; FX.snap = famSnap(); FT.flip = true; renderFamily(); if (FM?.mode === 'place' && famP(FX.of)) fxRenderPlace(); } });
}
function fxTry(fn){ try { fn(); return true; } catch (err) { toast(String(err.message || err), true); return false; } }

/* ── the Place sheet ─────────────────────────────────────────────── */
function fxOpenPlace(id, focus){
  if (!famP(id)) return; FM = { mode: 'place' }; FX.of = id; FX.snap = famSnap(); FX.n = 0; FX.pick = null; FX.same = null; FX.mv = null; FX.merge = null;
  ftModal(); openModal('mFam'); fxRenderPlace();
  if (focus) setTimeout(() => $(`#fmBody [data-fxsec="${focus}"]`)?.scrollIntoView({ block: 'center' }), 60);
}
function fxRenderPlace(){
  const id = FX.of, p = famP(id); if (!p) { closeModals(); return; }
  $('#fmTitle').textContent = L(`Place ${fxName(id)}`, `Placer ${fxName(id)}`);
  if (FX.merge) { $('#fmBody').innerHTML = fxMergeHTML(); return; }
  if (FX.pick) { $('#fmBody').innerHTML = fxPickHTML(); setTimeout(() => { const q = $('#fxQ'); if (q && document.activeElement !== q) q.focus(); }, 30); return; }
  const inT = x => fxIn(x), pars = famParents(id).filter(x => inT(x.id)), core = famCoreParents(id, inT), main = core.map(c => pars.find(x => x.id === c));
  const others = pars.filter(x => !core.includes(x.id)), mates = famMates(id).filter(m => inT(m.id)), kids = famKids(id).filter(k => inT(k.id));
  const kindSel = (key, list, cur) => `<select data-fxk="${esc(key)}" aria-label="${esc(L('Kind', 'Type'))}">${ftOpt(list, cur || list[0])}</select>`;
  const who = x => `<span class="fxwho"><b>${esc(fxName(x))}</b><small>${esc(fxSub(x))}</small></span>`;
  const row = (x, key, list, cur, extra = '') => `<div class="fxrow">${who(x)}${kindSel(key, list, cur)}<button type="button" class="btn icon ghost" data-fxrm="${esc(key)}" aria-label="${esc(L('Remove link', 'Retirer le lien'))}">✕</button>${extra ? `<div class="fxdates">${extra}</div>` : ''}</div>`;
  const slot = i => { const x = main[i];
    return x ? `<div class="fxrow"><button type="button" class="fxslot" data-fxo="slot" data-i="${i}">${who(x.id)}<i>${L('change', 'changer')}</i></button>${kindSel('p|' + x.id, FAM_PKIND.filter(k => !FAM_SIDE.includes(k)), x.kind)}<button type="button" class="btn icon ghost" data-fxrm="p|${esc(x.id)}" aria-label="${esc(L('Remove link', 'Retirer le lien'))}">✕</button></div>`
      : `<button type="button" class="fxslot empty" data-fxo="slot" data-i="${i}">＋ ${i ? L('Second parent', 'Deuxième parent') : L('Pick a parent', 'Choisir un parent')}</button>`; };
  const sib = famSiblings(id);
  const units = id => { const out = [[id]]; famMates(id).filter(m => inT(m.id)).forEach(m => out.push([id, m.id])); return out; };
  const kidRow = k => { const cp = famCoreParents(k.id, inT).filter(x => x !== id), withTxt = cp.length ? L(`with ${cp.map(fxName).join(' & ')}`, `avec ${cp.map(fxName).join(' & ')}`) : L(`${fxName(id)} only`, `${fxName(id)} seulement`);
    const open = FX.mv === k.id, cur = [id, ...cp].sort().join('|');
    return `<div class="fxkid"><button type="button" class="fxslot" data-fxmv="${esc(k.id)}">${who(k.id)}<i>${esc(withTxt)}</i></button>
      ${open ? `<div class="fxmoves"><span>${L('Move to:', 'Déplacer vers :')}</span>${units(id).map(u => `<button type="button" class="btn sm${u.slice().sort().join('|') === cur ? ' on' : ''}" data-fxmove="${esc(u.join('|'))}">${esc(u.map(fxName).join(' & '))}${u.length === 1 ? ' ' + L('only', 'seulement') : ''}</button>`).join('')}
        <button type="button" class="btn sm" data-fxmove="${esc(id)}|?">${esc(fxName(id))} & ?</button></div>` : ''}</div>`; };
  $('#fmBody').innerHTML = `${p.tree === 'both' && !ftOneTree() ? `<p class="hint" style="margin:0">${FT.tree === 'birth' ? L('Showing the birth family.', 'Famille biologique affichée.') : L('Showing your family.', 'Votre famille affichée.')} ${L('Switch trees to place the other side.', 'Changez d’arbre pour placer l’autre côté.')}</p>` : ''}
    <div class="fxsec" data-fxsec="parents"><h4>${L('Parents', 'Parents')}</h4>${slot(0)}${main.length ? slot(1) : ''}
      ${others.length ? `<h5>${L('Also raised by', 'Aussi élevé·e par')}</h5>${others.map(x => row(x.id, 'p|' + x.id, FAM_PKIND, x.kind)).join('')}` : ''}
      <button type="button" class="linkbtn" data-fxo="other">＋ ${L('Other parent figure (step-parent, guardian…)', 'Autre figure parentale (beau-parent, tuteur…)')}</button></div>
    <div class="fxsec" data-fxsec="partners"><h4>${L('Partners', 'Conjoints')}</h4>
      ${mates.map(m => row(m.id, 'm|' + m.id, FAM_CKIND, m.kind, `<input data-fxd="start|${esc(m.id)}" inputmode="numeric" placeholder="${esc(L('since', 'depuis'))}" value="${esc(m.l.start || '')}"><input data-fxd="end|${esc(m.id)}" inputmode="numeric" placeholder="${esc(L('until', 'jusqu’à'))}" value="${esc(m.l.end || '')}">`)).join('')}
      <button type="button" class="fxslot empty" data-fxo="partner">＋ ${L('Partner', 'Conjoint·e')}</button></div>
    <div class="fxsec" data-fxsec="same"><h4>${L('Same parents as…', 'Mêmes parents que…')}</h4>
      ${FX.same ? fxSameHTML() : `<button type="button" class="fxslot empty" data-fxo="same">＋ ${L('Pick a brother or sister', 'Choisir un frère ou une sœur')}</button>
      <p class="hint">${sib.size ? esc(L(`Now: ${[...sib].map(([s, t]) => fxName(s) + (t !== 'full' ? ` (${t === 'half' ? 'half' : 'step'})` : '')).join(', ')}`, `Maintenant : ${[...sib].map(([s, t]) => fxName(s) + (t !== 'full' ? ` (${t === 'half' ? 'demi' : 'quasi'})` : '')).join(', ')}`)) : L('Gives them the same parents. If nobody knows the parents yet, two unknown parents are shared by both.', 'Leur donne les mêmes parents. Si personne ne les connaît encore, deux parents inconnus sont partagés.')}</p>`}</div>
    ${kids.length ? `<div class="fxsec" data-fxsec="kids"><h4>${L('Children', 'Enfants')}</h4><p class="hint">${L('Tap a child to change which couple they hang from.', 'Touchez un enfant pour changer le couple dont il descend.')}</p>${kids.map(kidRow).join('')}</div>` : ''}
    <div class="row fm-act">${p.tree === 'both' ? '' : `<button type="button" class="btn" data-fxo="merge">🔗 ${L('Same person as…', 'Même personne que…')}</button>`}<span class="grow"></span><button type="button" class="btn primary" data-fxdone>${L('Done', 'Terminé')}</button></div>`;
}

/* ── the picker: people already in this tree, likely ones first, then “＋ New person” and “? Unknown” ── */
function fxPick(role, onPick, { title, allowNew = true, exclude = [] } = {}){ FX.pick = { role, onPick, title, allowNew, exclude: new Set(exclude), q: '' }; fxRenderPlace(); }
function fxBlocked(role, of, c){
  if ((role === 'parent' || role === 'other') && famIsAncestor(of, c)) return L(`${fxName(c)} is in ${fxName(of)}’s line below`, `${fxName(c)} descend de ${fxName(of)}`);
  if (role === 'child' && famIsAncestor(c, of)) return L(`${fxName(c)} is above ${fxName(of)}`, `${fxName(c)} est un ancêtre de ${fxName(of)}`);
  if (role === 'merge' && (famIsAncestor(c, of) || famIsAncestor(of, c))) return L('Same line: an ancestor or descendant', 'Même lignée : ancêtre ou descendant');
  if (role === 'merge' && famP(c)?.tree === 'both') return L('The child at the centre can’t be merged', 'L’enfant au centre ne peut pas être fusionné');
  return '';
}
function fxCands(q){
  const P = FX.pick, of = FX.of, gens = famGens(famAnchor(), FT.tree), g0 = gens.get(of), qq = fxNorm(q), side = famP(of)?.side, now = Date.now();
  const want = g0 == null ? null : P.role === 'parent' || P.role === 'other' ? g0 - 1 : P.role === 'child' ? g0 + 1 : g0;
  return famLive().people.filter(p => famInTree(p, FT.tree) && p.id !== of && !P.exclude.has(p.id) && !(P.role === 'merge' && p.tree === 'both'))
    .filter(p => !qq || fxNorm(famName(p)).includes(qq) || fxNorm(p.note).includes(qq))
    .map(p => { const g = gens.get(p.id); let sc = g == null || want == null ? 5 : Math.abs(g - want) * 3;
      if (side && p.side === side) sc -= 1; if ((p.at || 0) > now - 864e5) sc -= 1; if (qq && fxNorm(famName(p)).startsWith(qq)) sc -= 4; if (famUnknown(p) && P.role !== 'merge') sc += 2;
      return { p, sc, why: fxBlocked(P.role, of, p.id) }; })
    .sort((a, b) => !!a.why - !!b.why || a.sc - b.sc || famName(a.p).localeCompare(famName(b.p))).slice(0, 9);
}
function fxPickList(){
  const P = FX.pick, q = P.q.trim();
  return fxCands(q).map(({ p, why }) => `<button type="button" class="fxc" data-fxc="${esc(p.id)}"${why ? ' disabled' : ''}><b>${ftSym(p)}${esc(fxName(p.id))}</b><span>${esc(why || fxSub(p.id))}</span></button>`).join('')
    + (P.allowNew && q ? `<button type="button" class="fxc new" data-fxnew><b>＋ ${esc(L(`New person “${q}”`, `Nouvelle personne « ${q} »`))}</b></button>` : '')
    + (P.allowNew ? `<button type="button" class="fxc new" data-fxunk><b>? ${L('Unknown', 'Inconnu·e')}</b><span>${L('Name them later', 'À nommer plus tard')}</span></button>` : '')
    || `<p class="hint">${L('No one matches.', 'Personne ne correspond.')}</p>`;
}
function fxPickHTML(){
  const P = FX.pick;
  return `<div class="fxpick"><div class="fxph"><b>${esc(P.title || '')}</b><span class="grow"></span><button type="button" class="btn sm" data-fxpx>${L('Back', 'Retour')}</button></div>
    <input type="search" id="fxQ" autocomplete="off" placeholder="${esc(L('Type a name…', 'Tapez un nom…'))}" value="${esc(P.q)}">
    <div class="fxlist" id="fxList">${fxPickList()}</div></div>`;
}
function fxPicked(id){ const P = FX.pick; FX.pick = null; if (!P) return; fxTry(() => P.onPick(id)); if (FX.pick == null && !FX.merge) fxRenderPlace(); }
function fxNewPerson(name){ const of = FX.of, id = famNewId(name); famPutPerson({ id, tree: fxTreeFor(of), name, side: famP(of)?.tree === 'both' ? '' : famP(of)?.side || '' }); return id; }

/* the picks */
function fxSetSlot(i, pid){
  const id = FX.of, core = famCoreParents(id, fxIn), oldId = core[i], old = oldId && famParents(id).find(x => x.id === oldId);
  if (oldId === pid) return;
  if (old && famUnknown(famP(oldId)) && famKids(oldId).some(k => k.id !== id)) {   // a shared “?”: they're the same person for every child
    famMergePeople(pid, oldId); fxChanged(L(`${fxName(pid)} is now the parent of ${famKids(pid).filter(k => fxIn(k.id)).map(k => fxName(k.id)).join(', ')}`, `${fxName(pid)} est maintenant parent de ${famKids(pid).filter(k => fxIn(k.id)).map(k => fxName(k.id)).join(', ')}`)); return; }
  const kind = old?.kind || fxParentKind(id);
  famAddParent(pid, id, kind);
  if (old) { famDropLink(old.l); famDropIfLoose(oldId); }
  fxChanged();
}
function fxOpenSlot(i){ const core = famCoreParents(FX.of, fxIn);
  fxPick('parent', pid => fxSetSlot(i, pid), { title: L(`A parent of ${fxName(FX.of)}`, `Un parent de ${fxName(FX.of)}`), exclude: core }); }
function fxSameHTML(){
  const o = FX.same, ps = famParents(o).filter(x => fxIn(x.id) && !FAM_SIDE.includes(x.kind));
  return `<div class="fxsame"><p>${esc(L(`${fxName(FX.of)} and ${fxName(o)} share:`, `${fxName(FX.of)} et ${fxName(o)} ont en commun :`))}</p>
    <button type="button" class="btn" data-fxsame="all">${ps.length === 2 ? esc(L(`Both parents (${ps.map(x => fxName(x.id)).join(' & ')})`, `Les deux parents (${ps.map(x => fxName(x.id)).join(' & ')})`)) : L('The same parents', 'Les mêmes parents')}</button>
    ${ps.length === 2 ? ps.map(x => `<button type="button" class="btn" data-fxsame="${esc(x.id)}">${esc(L(`Only through ${fxName(x.id)} (half)`, `Seulement par ${fxName(x.id)} (demi)`))}</button>`).join('') : ''}
    <button type="button" class="btn ghost" data-fxsame="">${L('Cancel', 'Annuler')}</button></div>`;
}
function fxSame(o){ const ps = famParents(o).filter(x => fxIn(x.id) && !FAM_SIDE.includes(x.kind));
  if (ps.length === 2) { FX.same = o; return; }
  famSameParentsAs(FX.of, o, { tree: FT.tree }); fxChanged(L(`${fxName(FX.of)} and ${fxName(o)}: same parents`, `${fxName(FX.of)} et ${fxName(o)} : mêmes parents`)); }

/* ── merge: “this is the same person” ── */
function fxOpenMerge(id){
  if (!famP(id) || famP(id).tree === 'both') return;
  if (FM?.mode !== 'place' || FX.of !== id || !$('#mFam').classList.contains('on')) { fxOpenPlace(id); }
  fxPick('merge', other => { FX.merge = { keep: other, drop: id, fields: {}, kinds: {} }; fxRenderPlace(); }, { title: L(`${fxName(id)} is the same person as…`, `${fxName(id)} est la même personne que…`), allowNew: false });
}
function fxMergeHTML(){
  const M = FX.merge, plan = famMergePlan(M.keep, M.drop); if (!plan) return '';
  const rel = m => m.type === 'partner' ? L(`partner of ${fxName(m.other)}`, `conjoint·e de ${fxName(m.other)}`) : m.up ? L(`child of ${fxName(m.other)}`, `enfant de ${fxName(m.other)}`) : L(`parent of ${fxName(m.other)}`, `parent de ${fxName(m.other)}`);
  const fname = f => ({ name: L('Name', 'Nom'), sex: L('Sex', 'Sexe'), born: L('Born', 'Naissance'), died: L('Died', 'Décès'), order: L('Order', 'Rang'), side: L('Side', 'Côté'), note: L('Note', 'Note'), contact: L('Contact', 'Contact') })[f] || f;
  return `<div class="fxmerge"><p><b>${esc(fxName(M.keep))}</b> ${esc(L(`takes ${plan.moves.length} link${plan.moves.length === 1 ? '' : 's'} from`, `reprend ${plan.moves.length} lien${plan.moves.length === 1 ? '' : 's'} de`))} <b>${esc(fxName(M.drop))}</b>.</p>
    ${plan.moves.length ? `<ul>${plan.moves.map(m => `<li>${esc(rel(m))}</li>`).join('')}</ul>` : ''}
    ${plan.fields.map(f => `<div class="field">${esc(fname(f.f))}<div class="seg famsex">${[f.keep, f.drop].map((v, i) => `<button type="button" data-fxmf="${f.f}" data-i="${i}" class="${(M.fields[f.f] ?? f.keep) === v ? 'on' : ''}">${esc(String(v))}</button>`).join('')}</div></div>`).join('')}
    ${plan.links.map(l => `<div class="field">${esc(L(`Link with ${fxName(l.other)}`, `Lien avec ${fxName(l.other)}`))}<select data-fxmk="${esc(l.k)}">${ftOpt(l.type === 'partner' ? FAM_CKIND : FAM_PKIND, M.kinds[l.k] || l.keep)}</select></div>`).join('')}
    <p class="hint">${L('Everything else known about either record is kept. You can undo right after.', 'Tout le reste est gardé. Vous pouvez annuler juste après.')}</p>
    <div class="row fm-act"><button type="button" class="btn" data-fxmx>${L('Back', 'Retour')}</button><span class="grow"></span><button type="button" class="btn primary" data-fxmgo>🔗 ${L('Merge', 'Fusionner')}</button></div></div>`;
}
function fxDoMerge(){
  const M = FX.merge, plan = famMergePlan(M.keep, M.drop); if (!plan) return; const snap = FX.snap || famSnap(), dn = fxName(M.drop), kn = fxName(M.keep);
  const fields = {}; plan.fields.forEach(f => { fields[f.f] = M.fields[f.f] ?? f.keep; });
  const kept = famMergePeople(M.keep, M.drop, { fields, kinds: M.kinds }); famSave();
  FX.merge = null; FX.of = null; FM = null; closeModals(); FT.sel = kept || M.keep; FT.flip = true; renderFamily();
  if (FT.mode === 'tree') setTimeout(() => ftCentreOn(FT.sel), 60);
  snack(esc(L(`${dn} merged into ${kn}`, `${dn} fusionné·e avec ${kn}`)), { undo: () => { famRestore(snap); FT.sel = null; FT.flip = true; renderFamily(); } });
}

/* ── loose ends ──────────────────────────────────────────────────── */
function fxLooseBtn(){ const n = famLooseEnds(FT.tree).length; return n ? `<button type="button" class="famage fxloose" data-fx="loose" title="${esc(L('Loose ends', 'Points à vérifier'))}">⚠ ${n}</button>` : ''; }
function fxOpenLoose(){ FM = { mode: 'loose' }; ftModal(); $('#fmTitle').textContent = L('Loose ends', 'Points à vérifier'); fxRenderLoose(); openModal('mFam'); }
function fxRenderLoose(){
  const items = famLooseEnds(FT.tree), a = famAnchor(), nm = fxName(a);
  const btn = (attr, txt, cls = '') => `<button type="button" class="btn sm ${cls}" ${attr}>${txt}</button>`;
  const place = id => btn(`data-fxlp="${esc(id)}"`, `📍 ${L('Place', 'Placer')}`), skip = k => btn(`data-fxok="${esc(k)}"`, L('Dismiss', 'Ignorer'), 'ghost');
  $('#fmBody').innerHTML = !items.length ? `<p>✓ ${L('Nothing left to check in this tree.', 'Plus rien à vérifier dans cet arbre.')}</p><div class="row fm-act"><span class="grow"></span><button type="button" class="btn primary" data-close>${L('Done', 'Terminé')}</button></div>`
    : `<p class="hint" style="margin-top:0">${L('Each one opens in the Place sheet. Nothing here is urgent.', 'Chacun s’ouvre dans la fiche Placer. Rien d’urgent.')}</p>` + items.map(o => {
      let t = '', acts = '';
      if (o.t === 'float') { t = L(`${fxName(o.id)} isn’t linked to anyone yet.`, `${fxName(o.id)} n’est encore relié·e à personne.`); acts = place(o.id) + skip(o.key); }
      if (o.t === 'island') { const ns = o.ids.slice(0, 3).map(fxName).join(', ') + (o.ids.length > 3 ? L(` and ${o.ids.length - 3} more`, ` et ${o.ids.length - 3} autres`) : '');
        t = L(`${ns}: linked together, but not to ${nm}.`, `${ns} : reliés entre eux, mais pas à ${nm}.`); acts = place(o.id) + skip(o.key); }
      if (o.t === 'cop') { t = L(`Who is ${fxName(o.id)}’s other parent?`, `Qui est l’autre parent de ${fxName(o.id)} ?`);
        acts = o.mates.map(m => btn(`data-fxcop="${esc(o.id)}|${esc(o.par)}|${esc(m)}"`, esc(fxName(m)), 'primary')).join('') + place(o.id) + skip(o.key); }
      if (o.t === 'dup') { t = L(`${fxName(o.id)} and ${fxName(o.other)} (${fxSub(o.other)}): the same person?`, `${fxName(o.id)} et ${fxName(o.other)} (${fxSub(o.other)}) : la même personne ?`);
        acts = btn(`data-fxdup="${esc(o.id)}|${esc(o.other)}"`, `🔗 ${L('Merge', 'Fusionner')}`, 'primary') + btn(`data-fxok="${esc(o.key)}"`, L('Not the same', 'Pas la même'), 'ghost'); }
      return `<div class="fxle"><span>${esc(t)}</span><div class="row">${acts}</div></div>`; }).join('');
}

/* ── table view: one row per person, every cell a picker ─────────── */
function fxTable(anchor){
  const gens = famGens(anchor, FT.tree), loose = new Set(famLooseEnds(FT.tree).flatMap(o => [o.id, ...(o.ids || [])])), birth = FT.tree === 'birth';
  let rows = famLive().people.filter(p => famInTree(p, FT.tree));
  const links = id => famParents(id).length + famKids(id).length + famMates(id).length;
  const F = FX.tfilt;
  if (F === 'loose') rows = rows.filter(p => p.id !== anchor && loose.has(p.id));
  if (F === 'none') rows = rows.filter(p => p.id !== anchor && !links(p.id));
  if (F === 'par') rows = rows.filter(p => famCoreParents(p.id, fxIn).length < 2);
  if (F === 'unk') rows = rows.filter(p => famUnknown(p));
  if (F === 'dead') rows = rows.filter(p => String(p.died || '').trim());
  if (F === 'touch') rows = rows.filter(p => p.contact === 'in touch');
  const g = p => gens.has(p.id) ? gens.get(p.id) : 99, yr = p => String(p.born || '').trim() || '9999';
  const sorts = { gen: (a, b) => g(a) - g(b) || yr(a).localeCompare(yr(b)) || (+a.order || 99) - (+b.order || 99), name: (a, b) => famName(a).localeCompare(famName(b)),
    side: (a, b) => String(a.side || '~').localeCompare(String(b.side || '~')) || g(a) - g(b), recent: (a, b) => (b.at || 0) - (a.at || 0) };
  rows.sort(sorts[FX.tsort] || sorts.gen);
  const nm = id => esc(fxName(id));
  const cell = (id, sec, txt) => `<button type="button" class="fxcell" data-fxt="${sec}" data-id="${esc(id)}">${txt || `<i>＋</i>`}</button>`;
  const withPar = famLive().people.filter(p => famInTree(p, FT.tree) && famCoreParents(p.id, fxIn).length).sort((a, b) => famName(a).localeCompare(famName(b)));
  const def = FX.lastAdd && withPar.some(p => p.id === FX.lastAdd) ? FX.lastAdd : '';
  const filters = [['', L('All', 'Tous')], ['loose', '⚠ ' + L('Loose ends', 'À vérifier')], ['none', L('Not placed', 'Non placés')], ['par', L('Missing a parent', 'Parent manquant')], ['unk', L('Unknowns', 'Inconnus')], ['dead', L('Deceased', 'Décédés')], ...(birth ? [['touch', L('In touch', 'En contact')]] : [])];
  return `<div class="fxtbar"><label>${L('Sort', 'Trier')} <select id="fxSort">${[['gen', L('Generation', 'Génération')], ['name', L('Name', 'Nom')], ['side', L('Side', 'Côté')], ['recent', L('Recently changed', 'Modifiés récemment')]].map(([v, t]) => `<option value="${v}"${FX.tsort === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="fxchips">${filters.map(([v, t]) => `<button type="button" class="m2chip${FX.tfilt === v ? ' on' : ''}" data-fxf="${v}">${t}</button>`).join('')}</div></div>
    <div class="fxtwrap"><table class="fxt"><thead><tr><th>${L('Name', 'Nom')}</th><th>${L('Parents', 'Parents')}</th><th>${L('Partners', 'Conjoints')}</th><th>${L('Born', 'Naissance')}</th><th>${L('Order', 'Rang')}</th>${birth ? `<th>${L('Contact', 'Contact')}</th>` : ''}<th aria-label="${esc(L('Loose ends', 'À vérifier'))}">⚠</th></tr></thead><tbody>
      ${rows.map(p => { const core = famCoreParents(p.id, fxIn), mates = famMates(p.id).filter(m => fxIn(m.id));
        return `<tr class="${p.id === anchor ? 'anc' : ''}"><th>${cell(p.id, 'name', `${ftSym(p)}${nm(p.id)}`)}</th>
          <td>${cell(p.id, 'parents', core.map(nm).join(' & '))}</td><td>${cell(p.id, 'partners', mates.map(m => nm(m.id)).join(', '))}</td>
          <td><input data-fxb="born" data-id="${esc(p.id)}" inputmode="numeric" value="${esc(p.born || '')}" placeholder="—" aria-label="${esc(L('Born', 'Naissance'))}"></td>
          <td><input data-fxb="order" data-id="${esc(p.id)}" type="number" min="1" value="${esc(p.order ?? '')}" placeholder="—" aria-label="${esc(L('Order among siblings', 'Rang dans la fratrie'))}"></td>
          ${birth ? `<td><select data-fxb="contact" data-id="${esc(p.id)}" aria-label="Contact"><option value="">—</option>${FAM_CONTACT.map(v => `<option value="${esc(v)}"${p.contact === v ? ' selected' : ''}>${esc(fxContactName(v))}</option>`).join('')}</select></td>` : ''}
          <td>${p.id !== anchor && loose.has(p.id) ? `<button type="button" class="fxcell warn" data-fx="loose" aria-label="${esc(L('Loose end', 'À vérifier'))}">⚠</button>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="7" class="hint">${L('No one here.', 'Personne ici.')}</td></tr>`}
    </tbody></table></div>
    <div class="fxadd"><input id="fxNew" autocomplete="off" placeholder="${esc(L('Add someone: first name, then Enter', 'Ajouter : prénom, puis Entrée'))}">
      <select id="fxNewSame" aria-label="${esc(L('Same parents as', 'Mêmes parents que'))}"><option value="">${L('No parents yet', 'Pas encore de parents')}</option>${withPar.map(p => `<option value="${esc(p.id)}"${p.id === def ? ' selected' : ''}>${esc(L(`Same parents as ${fxName(p.id)}`, `Mêmes parents que ${fxName(p.id)}`))}</option>`).join('')}</select>
      <button type="button" class="btn primary" data-fxadd>＋ ${L('Add', 'Ajouter')}</button></div>`;
}
function fxTableRefresh(){ const t = $('#fxTable'); if (t) { const x = t.querySelector('.fxtwrap')?.scrollLeft || 0; t.innerHTML = fxTable(famAnchor()); t.querySelector('.fxtwrap') && (t.querySelector('.fxtwrap').scrollLeft = x); } }
function fxAddRow(){
  const name = $('#fxNew')?.value.trim(); if (!name) return; const same = $('#fxNewSame')?.value, snap = famSnap();
  const id = famNewId(name); famPutPerson({ id, tree: FT.tree, name, side: same ? famP(same)?.side || '' : '' });
  if (same) fxTry(() => famSameParentsAs(id, same, { tree: FT.tree }));
  famSave(); FX.lastAdd = same || id; renderFamily();
  setTimeout(() => $('#fxNew')?.focus(), 30);
  snack(esc(L(`${name} added`, `${name} ajouté·e`)), { undo: () => { famRestore(snap); renderFamily(); } });
}

/* ── not placed tray, and drag one card onto another ──────────────── */
function fxTrayHTML(){
  const a = famAnchor(), list = famLive().people.filter(p => famInTree(p, FT.tree) && p.id !== a && !famParents(p.id).length && !famKids(p.id).length && !famMates(p.id).length);
  return list.length ? `<div class="fxtray" id="fxTray"><span>${L('Not placed:', 'Non placés :')}</span>${list.slice(0, 12).map(p => `<button type="button" class="fxchip" data-tray="${esc(p.id)}">${esc(fxName(p.id))}</button>`).join('')}${list.length > 12 ? `<small>+${list.length - 12}</small>` : ''}</div>` : '';
}
const FX_DROP = () => [['parent', L('Parent of', 'Parent de')], ['child', L('Child of', 'Enfant de')], ['partner', L('Partner of', 'Conjoint·e de')], ['same', L('Same parents as', 'Mêmes parents que')], ['merge', L('Same person', 'Même personne')]];
function fxDropMenu(from, to, x, y){
  const st = $('#famStage'); if (!st) return; $('#fxRing')?.remove();
  const ok = { parent: !fxBlocked('parent', to, from) && !famParents(to).some(p => p.id === from), child: !fxBlocked('child', to, from) && !famKids(to).some(k => k.id === from),
    partner: !famMates(to).some(m => m.id === from), same: true, merge: famP(from)?.tree !== 'both' && famP(to)?.tree !== 'both' && !fxBlocked('merge', from, to) };
  const m = document.createElement('div'); m.id = 'fxRing'; m.className = 'fxring';
  m.innerHTML = `<b>${esc(fxName(from))} →</b>${FX_DROP().map(([k, t]) => `<button type="button" data-fxdrop="${k}"${ok[k] ? '' : ' disabled'}>${esc(t)} ${esc(fxName(to))}</button>`).join('')}<button type="button" class="ghost" data-fxdrop="">${L('Cancel', 'Annuler')}</button>`;
  st.appendChild(m); const W = st.clientWidth, H = st.clientHeight;
  m.style.left = Math.max(8, Math.min(W - m.offsetWidth - 8, x - m.offsetWidth / 2)) + 'px'; m.style.top = Math.max(8, Math.min(H - m.offsetHeight - 8, y - 20)) + 'px';
  m.dataset.from = from; m.dataset.to = to; haptic(12);
}
function fxDrop(kind, from, to){
  $('#fxRing')?.remove(); if (!kind) return;
  if (kind === 'merge') { FX.of = from; fxOpenPlace(from); FX.merge = { keep: to, drop: from, fields: {}, kinds: {} }; fxRenderPlace(); return; }
  const snap = famSnap(), done = fxTry(() => {
    if (kind === 'parent') { const full = famCoreParents(to, fxIn).length >= 2; famAddParent(from, to, full ? (famMates(from).some(m => famCoreParents(to, fxIn).includes(m.id)) ? 'step' : 'guardian') : fxParentKind(to)); }
    if (kind === 'child') famAddParent(to, from, fxParentKind(from));
    if (kind === 'partner') famPutLink({ a: from, b: to, type: 'partner', kind: 'together' });
    if (kind === 'same') famSameParentsAs(from, to, { tree: FT.tree });
  });
  if (!done) return; famSave(); FT.flip = true; FT.sel = from; renderFamily();
  const t = Object.fromEntries(FX_DROP())[kind];
  snack(esc(`${fxName(from)}: ${t.toLowerCase()} ${fxName(to)}`), { undo: () => { famRestore(snap); FT.flip = true; renderFamily(); } });
}
/** Long-press a card (or press a tray chip) and drag it onto someone. Runs before the canvas's own pan handling. */
function fxWireDrag(){
  const st = $('#famStage'); if (!st || st.dataset.fxwired) return; st.dataset.fxwired = 1;
  const local = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let hold = null;
  const begin = (id, e) => { const g = document.createElement('div'); g.className = 'fxghost'; g.textContent = fxName(id); st.appendChild(g);
    FX.drag = { id, g, pid: e.pointerId }; move(e); haptic(15); $(`#famSvg .ftn[data-pid="${CSS.escape(id)}"]`)?.classList.add('lift'); };
  const target = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#famSvg [data-pid]'); return el && el.dataset.pid !== FX.drag?.id ? el : null; };
  const move = e => { const [x, y] = local(e), D = FX.drag; D.g.style.transform = `translate(${x - D.g.offsetWidth / 2}px,${y - 46}px)`;
    $$('#famSvg .ftn.drop').forEach(n => n.classList.remove('drop')); target(e)?.classList.add('drop'); };
  const end = e => { const D = FX.drag; if (!D) return; FX.drag = null; D.g.remove(); $$('#famSvg .ftn.drop, #famSvg .ftn.lift').forEach(n => n.classList.remove('drop', 'lift'));
    const t = target(e); if (t) { const [x, y] = local(e); fxDropMenu(D.id, t.dataset.pid, x, y); } };
  st.addEventListener('pointerdown', e => {
    if (e.target.closest('#fxRing')) { e.stopPropagation(); return; }
    $('#fxRing')?.remove();
    const chip = e.target.closest('[data-tray]');
    if (chip) { e.stopPropagation(); hold = { id: chip.dataset.tray, p: local(e), chip: true }; return; }
    const n = e.target.closest('#famSvg [data-pid]'); if (!n || e.pointerType === 'mouse' && e.button !== 0) return;
    hold = { id: n.dataset.pid, p: local(e), t: setTimeout(() => { if (hold && !hold.moved) { begin(hold.id, hold.e || e); hold = null; } }, 450), e };
  }, true);
  st.addEventListener('pointermove', e => {
    if (FX.drag) { e.stopPropagation(); move(e); return; }
    if (!hold) return; const p = local(e); hold.e = e;
    if (Math.hypot(p[0] - hold.p[0], p[1] - hold.p[1]) > 7) { if (hold.chip) { const id = hold.id; hold = null; begin(id, e); } else { clearTimeout(hold.t); hold = null; } }
  }, true);
  const up = e => { if (FX.drag) { end(e); return; } if (hold) { clearTimeout(hold.t); if (hold.chip) fxOpenPlace(hold.id); hold = null; } };
  st.addEventListener('pointerup', up, true); st.addEventListener('pointercancel', e => { if (FX.drag) { FX.drag.g.remove(); FX.drag = null; } if (hold) clearTimeout(hold.t); hold = null; }, true);
  st.addEventListener('contextmenu', e => { if (e.target.closest('#famSvg [data-pid]')) e.preventDefault(); });
}

/* ── events ───────────────────────────────────────────────────────── */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#mFam')) {
    if (FM?.mode === 'loose') {
      const lp = t.closest('[data-fxlp]'); if (lp) return fxOpenPlace(lp.dataset.fxlp);
      const ok = t.closest('[data-fxok]'); if (ok) { famDismiss(ok.dataset.fxok); fxRenderLoose(); renderFamily(); return; }
      const cop = t.closest('[data-fxcop]'); if (cop) { const [c, par, m] = cop.dataset.fxcop.split('|'), snap = famSnap(), kind = famParents(c).find(x => x.id === par)?.kind || 'bio';
        if (fxTry(() => famAddParent(m, c, kind))) { famSave(); FT.flip = true; renderFamily(); fxRenderLoose(); snack(esc(L(`${fxName(m)} is ${fxName(c)}’s other parent`, `${fxName(m)} est l’autre parent de ${fxName(c)}`)), { undo: () => { famRestore(snap); renderFamily(); if (FM?.mode === 'loose') fxRenderLoose(); } }); } return; }
      const dup = t.closest('[data-fxdup]'); if (dup) { const [a, b] = dup.dataset.fxdup.split('|'), lk = x => famLive().links.filter(l => l.a === x || l.b === x).length;
        const [keep, drop] = famUnknown(famP(a)) || (!famUnknown(famP(b)) && lk(b) > lk(a)) ? [b, a] : [a, b]; fxOpenPlace(drop); FX.merge = { keep, drop, fields: {}, kinds: {} }; fxRenderPlace(); return; }
      return;
    }
    if (FM?.mode !== 'place') return;
    if (t.closest('[data-fxdone]')) { closeModals(); FM = null; FX.of = null; return; }
    if (t.closest('[data-fxpx]')) { FX.pick = null; fxRenderPlace(); return; }
    const c = t.closest('[data-fxc]'); if (c && !c.disabled) return fxPicked(c.dataset.fxc);
    if (t.closest('[data-fxnew]')) { const q = FX.pick?.q.trim(); if (q) fxPicked(fxNewPerson(q)); return; }
    if (t.closest('[data-fxunk]')) { const P = FX.pick, of = FX.of; return fxPicked(famNewUnknown(fxTreeFor(of), P.role === 'parent' || P.role === 'other' ? of : null)); }
    if (FX.merge) {
      const mf = t.closest('[data-fxmf]'); if (mf) { const f = famMergePlan(FX.merge.keep, FX.merge.drop).fields.find(x => x.f === mf.dataset.fxmf); if (f) FX.merge.fields[f.f] = mf.dataset.i === '1' ? f.drop : f.keep; fxRenderPlace(); return; }
      if (t.closest('[data-fxmx]')) { FX.merge = null; fxRenderPlace(); return; }
      if (t.closest('[data-fxmgo]')) return fxDoMerge();
      return;
    }
    const o = t.closest('[data-fxo]'); if (o) { const k = o.dataset.fxo, of = FX.of;
      if (k === 'slot') return fxOpenSlot(+o.dataset.i);
      if (k === 'other') return fxPick('other', pid => { const core = famCoreParents(of, fxIn); famAddParent(pid, of, famMates(pid).some(m => core.includes(m.id)) ? 'step' : 'guardian'); fxChanged(); }, { title: L(`Also raised ${fxName(of)}`, `A aussi élevé ${fxName(of)}`), exclude: famParents(of).map(x => x.id) });
      if (k === 'partner') return fxPick('partner', pid => { famPutLink({ a: pid, b: of, type: 'partner', kind: 'together' }); fxChanged(); }, { title: L(`A partner of ${fxName(of)}`, `Conjoint·e de ${fxName(of)}`), exclude: famMates(of).map(m => m.id) });
      if (k === 'same') return fxPick('same', pid => fxSame(pid), { title: L(`${fxName(of)} has the same parents as…`, `${fxName(of)} a les mêmes parents que…`), allowNew: false });
      if (k === 'merge') return fxOpenMerge(of);
    }
    const sm = t.closest('[data-fxsame]'); if (sm) { const o2 = FX.same; FX.same = null; if (sm.dataset.fxsame === '') { fxRenderPlace(); return; }
      if (fxTry(() => famSameParentsAs(FX.of, o2, { only: sm.dataset.fxsame === 'all' ? null : sm.dataset.fxsame, tree: FT.tree }))) fxChanged(L(`${fxName(FX.of)} and ${fxName(o2)}: ${sm.dataset.fxsame === 'all' ? 'same parents' : 'half-siblings'}`, `${fxName(FX.of)} et ${fxName(o2)} : ${sm.dataset.fxsame === 'all' ? 'mêmes parents' : 'demi-frères/sœurs'}`)); return; }
    const rm = t.closest('[data-fxrm]'); if (rm) { const [k, x] = rm.dataset.fxrm.split('|'), id = FX.of;
      if (k === 'p') { const l = famParents(id).find(p => p.id === x); if (l) { famDropLink(l.l); famDropIfLoose(x); } }
      else { const l = famMates(id).find(m => m.id === x); if (l) famDropLink(l.l); }
      fxChanged(); return; }
    const mv = t.closest('[data-fxmv]'); if (mv) { FX.mv = FX.mv === mv.dataset.fxmv ? null : mv.dataset.fxmv; fxRenderPlace(); return; }
    const mo = t.closest('[data-fxmove]'); if (mo) { const ids = mo.dataset.fxmove.split('|'), kid = FX.mv; FX.mv = null;
      if (ids[1] === '?') ids[1] = famNewUnknown(fxTreeFor(kid), kid);
      if (fxTry(() => famMoveChild(kid, ids, FX.of))) fxChanged(L(`${fxName(kid)} moved`, `${fxName(kid)} déplacé·e`)); return; }
    return;
  }
  if (!t.closest('#famRoot')) return;
  const fx = t.closest('[data-fx]'); if (fx) { const a = fx.dataset.fx;
    if (a === 'place' && FT.sel) return fxOpenPlace(FT.sel);
    if (a === 'merge' && FT.sel) return fxOpenMerge(FT.sel);
    if (a === 'loose') return fxOpenLoose();
    if (a === 'print') return typeof fpOpen === 'function' && fpOpen(); }
  const f = t.closest('[data-fxf]'); if (f) { FX.tfilt = f.dataset.fxf; fxTableRefresh(); return; }
  const tc = t.closest('[data-fxt]'); if (tc) { const id = tc.dataset.id;
    if (tc.dataset.fxt === 'name') { FT.sel = id; return ftOpenEdit(id); }
    return fxOpenPlace(id, tc.dataset.fxt === 'partners' ? 'partners' : 'parents'); }
  if (t.closest('[data-fxadd]')) return fxAddRow();
  const dr = t.closest('#fxRing [data-fxdrop]'); if (dr) { const r = $('#fxRing'); return fxDrop(dr.dataset.fxdrop, r.dataset.from, r.dataset.to); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'fxQ' && FX.pick) { FX.pick.q = e.target.value; $('#fxList').innerHTML = fxPickList(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'fxNew' && e.key === 'Enter') { e.preventDefault(); fxAddRow(); }
  if (e.target.id === 'fxQ' && e.key === 'Enter') { e.preventDefault(); const b = $('#fxList .fxc:not([disabled])'); if (b) b.click(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fxSort') { FX.tsort = t.value; fxTableRefresh(); return; }
  const b = t.closest?.('[data-fxb]'); if (b) { const p = famP(b.dataset.id); if (!p) return; const f = b.dataset.fxb, v = f === 'order' ? (b.value ? Number(b.value) : '') : b.value.trim();
    if (String(p[f] ?? '') === String(v)) return; const snap = famSnap(); famPutPerson({ ...p, [f]: v }); famSave(); FT.flip = true;
    snack(esc(L(`${fxName(p.id)} saved`, `${fxName(p.id)} enregistré·e`)), { undo: () => { famRestore(snap); renderFamily(); } }); return; }
  if (FM?.mode !== 'place' || !t.closest('#mFam')) return;
  if (FX.merge && t.dataset.fxmk) { FX.merge.kinds[t.dataset.fxmk] = t.value; return; }
  const k = t.dataset.fxk; if (k) { const [w, x] = k.split('|'), id = FX.of;
    const l = w === 'p' ? famParents(id).find(p => p.id === x)?.l : famMates(id).find(m => m.id === x)?.l; if (!l) return;
    const was = l.type === 'parent' && l.kind && l.kind !== t.value ? `${l.kind}${l.start ? ' since ' + l.start : ''}` : l.was;
    famPutLink({ ...l, kind: t.value, was }); fxChanged(); return; }
  const d = t.dataset.fxd; if (d) { const [f, x] = d.split('|'), l = famMates(FX.of).find(m => m.id === x)?.l; if (!l) return; famPutLink({ ...l, [f]: t.value.trim() }); fxChanged(); }
});
{ const base = renderFamily; renderFamily = function(){ base(); fxWireDrag(); }; }
