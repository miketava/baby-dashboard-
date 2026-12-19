/* ═══════════════════════════════════════════════════════════════════
   V8 · FAMILY TREES — the view: two separate trees (Our family ⇄ Birth family) with the child as the pivot,
   a big pan / pinch-zoom canvas each, colour that fades with distance from the child, a mini-map,
   foldable branches, a list mode, and phone-first editing.
   ═══════════════════════════════════════════════════════════════════ */
const FT = { tree: 'ours', mode: 'tree', sel: null, vt: {}, fold: new Set(), lay: null, q: '' };
const FT_CW = 116, FT_CH = 58, FT_G1 = 14, FT_G2 = 30, FT_ROW = 138;
const FT_FILL = [46, 34, 25, 18, 12, 8, 5], FT_LINE = [92, 72, 56, 44, 34, 26, 20];

/* ── layout: the child at the centre, one parent's side to the left and the other's to the right ──
   Close family hugs the centre: parents beside the child, grandparents right above them, the parents' siblings
   next to them and their children (first cousins) on the child's row. Each further branch (great-aunts and
   uncles and their families) sits further out with a wider gap; a branch whose line has to reach back in
   (the inner grandparent's family) is lifted above what's already there, so its line runs over the top
   instead of across. Siblings read eldest → youngest from left to right on both sides; the person on the child's line sits at the end nearest the centre. Everything is mirrored on the right. */
const FT_GC = 64, FT_HALF = (FT_CW + FT_G1) / 2;
function ftLayout(tree, anchor){
  const ix = famIndex(), inT = id => famInTree(ix.byId.get(id), tree);
  const ids = ix.people.filter(p => famInTree(p, tree)).map(p => p.id);
  if (!ids.length || !anchor || !inT(anchor)) return { nodes: [], units: [], mates: [], extra: [], nodeOf: new Map(), bounds: { x0: 0, y0: 0, x1: FT_CW, y1: FT_CH } };
  const P = id => ix.byId.get(id), sex = id => P(id)?.sex;
  const bk = id => { const p = P(id), o = p.order === '' || p.order == null ? 99 : Number(p.order) || 99; return (String(p.born || '').trim() || '9999') + '|' + String(o).padStart(3, '0'); };
  const at = new Map(ids.map((id, i) => [id, i]));   // ties (no dates, no order) keep the order they were entered in
  const byBirth = (a, b) => bk(a) < bk(b) ? -1 : bk(a) > bk(b) ? 1 : at.get(a) - at.get(b);
  /** Brothers and sisters always read eldest → youngest from left to right; blocks are built outward, so on the left side that's youngest first. */
  const ord = s => s < 0 ? (a, b) => byBirth(b, a) : byBirth;
  const parsOf = id => { const core = famCoreParents(id, inT); return core.length ? core : famParents(id).filter(p => inT(p.id)).slice(0, 2).map(p => p.id); };   // V19: birth parents first; step-parents and guardians are “also raised by”
  const matesOf = id => famMates(id).filter(m => inT(m.id)).map(m => m.id);
  const ukey = a => a.slice().sort().join('|');
  /** The parents a child hangs from: its birth/adoptive/foster parents, or one of them plus that parent's partner when they're the step-parent. */
  const unitKeyOf = c => { const ps = famParents(c).filter(p => inT(p.id)); let core = famCoreParents(c, inT);
    if (core.length === 1) { const st = ps.find(p => FAM_SIDE.includes(p.kind) && famMates(core[0]).some(m => m.id === p.id)); if (st) core.push(st.id); }
    if (!core.length) core = ps.slice(0, 2).map(p => p.id); return core.length ? ukey(core.slice(0, 2)) : ''; };
  const ukOf = new Map(ids.map(c => [c, unitKeyOf(c)]));
  const line = new Set([anchor]); { const st = [anchor]; while (st.length) parsOf(st.pop()).forEach(p => { if (!line.has(p)) { line.add(p); st.push(p); } }); }
  const used = new Set(), pos = new Map(), hid = new Set(), hiddenKids = new Map();
  const occ = { '-1': new Map(), '1': new Map() };
  const free = id => !used.has(id) && !hid.has(id);
  const hide = (key, kids) => { hiddenKids.set(key, (hiddenKids.get(key) || 0) + kids.length);
    const st = [...kids]; while (st.length) { const id = st.pop(); if (line.has(id) || hid.has(id) || used.has(id)) continue; hid.add(id);
      famKids(id).forEach(k => inT(k.id) && st.push(k.id)); matesOf(id).forEach(m => { if (!parsOf(m).some(p => !hid.has(p))) st.push(m); }); } };
  // blocks: cells { id, u, row } in outward coordinates (u = card centre, growing away from the child)
  const prof = cells => { const m = new Map(); cells.forEach(c => { const a = c.u - FT_CW / 2, b = c.u + FT_CW / 2, r = m.get(c.row); m.set(c.row, r ? [Math.min(r[0], a), Math.max(r[1], b)] : [a, b]); }); return m; };
  const need = (A, B, gap) => { let o = -Infinity; B.forEach(([lo], r) => { const a = A.get(r); if (a) o = Math.max(o, a[1] + gap - lo); }); return o; };
  const shift = (cells, du, dr = 0) => cells.map(c => ({ ...c, u: c.u + du, row: c.row + dr }));
  function packRow(blocks, gap){
    let acc = [], heads = [];
    blocks.forEach(b => { let off = 0;
      if (acc.length) { const A = prof(acc), B = prof(b.cells); off = need(A, B, gap);
        if (!isFinite(off)) off = Math.max(...[...A.values()].map(v => v[1])) + gap - Math.min(...[...B.values()].map(v => v[0])); }
      acc = acc.concat(shift(b.cells, off)); heads.push(b.pu + off); });
    return { cells: acc, heads };
  }
  /** A person with their partners side by side and everyone below them. */
  function buildTree(id, s){
    used.add(id); const cells = [{ id, u: 0, row: 0 }];
    // partners: one beside them; with two or more, the first (an ex, or the earliest) on the inner side and the next on the outer side
    const kindRank = k => /divorced|separated|widowed/.test(k) ? 0 : 1, start = m => String(famMates(id).find(x => x.id === m)?.l.start || '9999');
    const ms = matesOf(id).filter(m => free(m)).sort((a, b) => kindRank(famMates(id).find(x => x.id === a).kind) - kindRank(famMates(id).find(x => x.id === b).kind) || (start(a) < start(b) ? -1 : 1));
    const D = FT_CW + FT_G1, slot = i => ms.length === 1 ? D : i === 0 ? -D : i * D;
    ms.forEach((m, i) => { used.add(m); cells.push({ id: m, u: slot(i), row: 0 }); });
    const groups = [[[id], 0], ...ms.map((m, i) => [[id, m], Math.abs(slot(i)) === D ? slot(i) / 2 : slot(i)])];
    let below = [];
    groups.forEach(([members, want]) => { const k = ukey(members), kids = ids.filter(c => free(c) && ukOf.get(c) === k).sort(ord(s)); if (!kids.length) return;
      if (FT.fold.has(k)) { hide(k, kids); return; }
      const g = packRow(kids.map(c => buildTree(c, s)), FT_G2), mid = (Math.min(...g.heads) + Math.max(...g.heads)) / 2;
      let off = want - mid; if (below.length) { const o = need(prof(below), prof(shift(g.cells, 0, 1)), FT_G2); if (isFinite(o)) off = Math.max(off, o); }
      below = below.concat(shift(g.cells, off, 1)); });
    return { cells: cells.concat(below), pu: 0 };
  }
  /** Put a block on one side at a row: as close in as it fits (and no closer than `min`), or where it's wanted if that's further out. */
  function place(block, s, row, gap, { want = -Infinity, min = -Infinity } = {}){
    const o = occ[s]; let off = Math.max(want, min);
    prof(block.cells).forEach(([lo], r) => { const R = row + r; off = Math.max(off, (o.has(R) ? o.get(R) + gap : -FT_CW / 2) - lo); });
    block.cells.forEach(c => { const R = row + c.row, u = c.u + off; pos.set(c.id, { s, u, row: R }); used.add(c.id); o.set(R, Math.max(o.get(R) ?? -Infinity, u + FT_CW / 2)); });
    return off;
  }
  // the child and its parents
  pos.set(anchor, { cx: 0, row: 0 }); used.add(anchor); occ['-1'].set(0, -FT_G1 / 2); occ['1'].set(0, -FT_G1 / 2);
  const pars = parsOf(anchor).slice(0, 2); let Lp = null, Rp = null;
  if (pars.length === 2) [Lp, Rp] = sex(pars[0]) === 'F' || sex(pars[1]) === 'M' ? [pars[1], pars[0]] : pars;
  else if (pars.length === 1) sex(pars[0]) === 'F' ? Rp = pars[0] : Lp = pars[0];
  if (Lp) place({ cells: [{ id: Lp, u: 0, row: 0 }] }, -1, -1, 0);
  if (Rp) place({ cells: [{ id: Rp, u: 0, row: 0 }] }, 1, -1, 0);
  const ak = ukOf.get(anchor);
  if (ak) { const sibs = ids.filter(c => free(c) && ukOf.get(c) === ak);   // the child's brothers and sisters: older ones on the left, younger on the right
    if (FT.fold.has(ak)) hide(ak, sibs);
    else { const me = bk(anchor), older = sibs.filter(c => bk(c) < me).sort(ord(-1)), younger = sibs.filter(c => bk(c) >= me).sort(ord(1));
      older.forEach(c => place(buildTree(c, -1), -1, 0, FT_G2)); younger.forEach(c => place(buildTree(c, 1), 1, 0, FT_G2)); } }
  [[Lp, -1], [Rp, 1]].forEach(([x, s]) => { if (!x) return;   // a parent's other partners and those children (the child's half-siblings)
    matesOf(x).filter(m => free(m)).forEach(m => { used.add(m); const mu = pos.get(x).u + FT_CW + FT_G1; place({ cells: [{ id: m, u: 0, row: 0 }] }, s, -1, FT_G1, { min: mu });
      const k = ukey([x, m]), kids = ids.filter(c => free(c) && ukOf.get(c) === k).sort(ord(s));
      if (kids.length) FT.fold.has(k) ? hide(k, kids) : place(packRow(kids.map(c => buildTree(c, s)), FT_G2), s, 0, FT_G2, { min: pos.get(m).u - FT_CW }); });
    const k = ukey([x]), solo = ids.filter(c => free(c) && ukOf.get(c) === k).sort(ord(s));
    if (solo.length) FT.fold.has(k) ? hide(k, solo) : place(packRow(solo.map(c => buildTree(c, s)), FT_G2), s, 0, FT_G2); });
  /** x's brothers and sisters (with their families) beside x, then x's parents above, then up each parent's side. */
  function family(s, x, sibRow, lifted){
    const allP = parsOf(x), k0 = ukOf.get(x);
    const full = ids.filter(c => c !== x && free(c) && k0 && ukOf.get(c) === k0).sort(ord(s));
    const half = ids.filter(c => c !== x && free(c) && !full.includes(c) && parsOf(c).some(p => allP.includes(p))).sort(ord(s));
    let heads = [];
    if (k0 && FT.fold.has(k0)) hide(k0, [...full, ...half]);
    else if (full.length || half.length) { const row = packRow([...full, ...half].map(c => buildTree(c, s)), FT_G2);
      const off = place(row, s, sibRow, x === Lp || x === Rp ? FT_G2 : FT_GC); heads = row.heads.map(h => h + off); }
    const ps = allP.filter(p => !pos.has(p) && !hid.has(p)).slice(0, 2); if (!ps.length) return;
    const father = ps.length === 2 ? (sex(ps[1]) === 'M' && sex(ps[0]) !== 'M' ? ps[1] : sex(ps[0]) === 'F' ? ps[1] : ps[0]) : ps[0];
    const mother = ps.find(p => p !== father) || null, outer = mother && s > 0 ? mother : father, inner = outer === father ? mother : father;
    const cells = inner ? [{ id: inner, u: 0, row: 0 }, { id: outer, u: FT_CW + FT_G1, row: 0 }] : [{ id: outer, u: 0, row: 0 }];
    [outer, inner].filter(Boolean).forEach(q => matesOf(q).filter(m => free(m) && m !== inner && m !== outer).forEach(m => { used.add(m); cells.push({ id: m, u: cells[cells.length - 1].u + FT_CW + FT_G1, row: 0 }); }));
    const xu = pos.get(x).u, span = lifted ? heads : [xu, ...heads], mid = inner ? (FT_CW + FT_G1) / 2 : 0;
    const want = span.length ? (Math.min(...span) + Math.max(...span)) / 2 - mid : xu;
    place({ cells }, s, sibRow - 1, FT_G2, { want, min: lifted && !heads.length ? xu : lifted ? -Infinity : xu });
    family(s, outer, sibRow - 1, false);
    if (inner) family(s, inner, Math.min(...occ[s].keys()), true);
  }
  if (Lp) family(-1, Lp, -1, false);
  if (Rp) family(1, Rp, -1, false);
  // anyone not reached that way (in-laws' families, loose people): next to whoever they're linked to
  for (let guard = 0; guard < 400; guard++) {
    const rest = ids.filter(id => free(id) && !pos.has(id)); if (!rest.length) break;
    let pick = rest[0], how = 'loose', nb = null;
    for (const id of rest) { const m = matesOf(id).find(q => pos.has(q)); if (m) { pick = id; how = 'mate'; nb = m; break; }
      const p = famParents(id).find(q => inT(q.id) && pos.has(q.id)); if (p) { pick = id; how = 'kid'; nb = p.id; break; }
      const k = famKids(id).find(q => inT(q.id) && pos.has(q.id)); if (k) { pick = id; how = 'par'; nb = k.id; break; } }
    const np = nb && pos.get(nb), s = np?.s || 1, maxRow = Math.max(...[...pos.values()].map(v => v.row));
    const row = how === 'mate' ? np.row : how === 'kid' ? np.row + 1 : how === 'par' ? np.row - 1 : maxRow + 2;
    place(buildTree(pick, s), s, row, how === 'mate' ? FT_G1 : FT_G2, { min: np?.u != null ? np.u : -Infinity });
  }
  // nodes, partner lines and parent units for drawing
  const walk = famWalk(anchor, tree), vis = ids.filter(id => pos.has(id)), visS = new Set(vis);
  const nodes = vis.map(id => { const q = pos.get(id), cx = q.cx ?? q.s * (FT_HALF + q.u); return { id, p: P(id), cx, x: cx - FT_CW / 2, y: q.row * FT_ROW, steps: walk.get(id)?.steps ?? 7 }; });
  const nodeOf = new Map(nodes.map(n => [n.id, n]));
  const mates = [], seenM = new Set();
  vis.forEach(id => famMates(id).forEach(m => { const k = ukey([id, m.id]); if (seenM.has(k) || !visS.has(m.id)) return; seenM.add(k);
    const a = nodeOf.get(id), b = nodeOf.get(m.id), [l, r] = a.cx < b.cx ? [a, b] : [b, a];
    mates.push({ l, r, kind: m.kind, adj: a.y === b.y && Math.abs(r.cx - l.cx) < FT_CW + FT_G1 + 2, steps: Math.min(l.steps, r.steps) }); }));
  const units = new Map();
  vis.forEach(c => { const k = ukOf.get(c); if (!k) return; const ms = k.split('|'); if (!ms.every(m => visS.has(m))) return;
    if (!units.has(k)) units.set(k, { key: k, members: ms, kids: [] });
    const ps = famParents(c), st = ps.find(p => FAM_SIDE.includes(p.kind) && ms.includes(p.id));
    units.get(k).kids.push({ id: c, kind: (ps.find(p => p.id === ms[0]) || ps[0])?.kind || 'bio', step: st ? st.id : false }); });
  hiddenKids.forEach((n, k) => { const ms = k.split('|'); if (!units.has(k) && ms.every(m => visS.has(m))) units.set(k, { key: k, members: ms, kids: [] }); });
  const uList = [...units.values()].map(u => { const ms = u.members.map(m => nodeOf.get(m));
    const kids = u.kids.map(k => ({ ...k, n: nodeOf.get(k.id) })).filter(k => k.n);
    const two = ms.length === 2 && ms[0].y === ms[1].y, adj = two && Math.abs(ms[0].cx - ms[1].cx) < FT_CW + FT_G1 + 2;
    let sx, sy;
    if (adj) { sx = (ms[0].cx + ms[1].cx) / 2; sy = ms[0].y + FT_CH / 2; }
    else { const src = ms.length === 2 ? ms.slice().sort((a, b) => famMates(a.id).length - famMates(b.id).length)[0] : ms[0]; sx = src.cx; sy = src.y + FT_CH; }
    return { key: u.key, ms, kids, sx, sy, by: Math.max(...ms.map(m => m.y)) + FT_CH + (FT_ROW - FT_CH) / 2, folded: FT.fold.has(u.key), hiddenN: hiddenKids.get(u.key) || 0,
      onLine: kids.length > 0 && kids.every(k => line.has(k.id)), steps: Math.min(...ms.map(m => m.steps)) }; });
  const extra = [];   // V19: parents a child doesn't hang from (a step-parent or guardian, a second set of parents): a dotted “also raised by” line
  vis.forEach(c => { const ms = (ukOf.get(c) || '').split('|'); famParents(c).forEach(p => { if (!visS.has(p.id) || ms.includes(p.id)) return;
    const a = nodeOf.get(p.id), b = nodeOf.get(c); extra.push({ a, b, kind: p.kind, steps: Math.min(a.steps, b.steps) }); }); });
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  return { nodes, units: uList, mates, extra, nodeOf, bounds: { x0: Math.min(...xs) - 40, y0: Math.min(...ys) - 40, x1: Math.max(...xs) + FT_CW + 40, y1: Math.max(...ys) + FT_CH + 60 } };
}

/* ── drawing ──────────────────────────────────────────────────────── */
const ftShade = s => Math.max(0, Math.min(6, s));
const ftFill = s => `color-mix(in srgb, var(--tc) ${FT_FILL[ftShade(s)]}%, var(--panel))`;
const ftLine = s => `color-mix(in srgb, var(--tc) ${FT_LINE[ftShade(s)]}%, var(--panel))`;
function ftSplit(p){ const n = famName(p), m = n.match(/^(.*?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [n, '']; }
const ftSym = p => p.sex === 'F' ? '<span class="sxi F">♀</span> ' : p.sex === 'M' ? '<span class="sxi M">♂</span> ' : '';
/** Age from a birth month (or year only: shown with ≈). Babies under 2 in months; for someone who died, their age then. */
function ftAge(p, now = new Date()){
  const b = String(p.born || '').match(/^(\d{4})(?:-(\d{1,2}))?/); if (!b) return '';
  const by = +b[1], bm = b[2] ? +b[2] : null, dead = String(p.died || '').trim(), dm = dead.match(/\d{4}/);
  if (dead) return dm ? L(`✝ at ≈${+dm[0] - by}`, `✝ à ≈${+dm[0] - by} ans`) : '';
  if (bm == null) { const y = now.getFullYear() - by; return y < 0 ? '' : L(`age ≈${y}`, `≈${y} ans`); }
  const mo = (now.getFullYear() - by) * 12 + (now.getMonth() + 1 - bm); if (mo < 0) return '';
  return mo < 24 ? L(`${mo} mo`, `${mo} mois`) : L(`age ${Math.floor(mo / 12)}`, `${Math.floor(mo / 12)} ans`);
}
const ftWhen = p => { const by = ftYear(p.born), dy = ftYear(p.died), dead = !!String(p.died || '').trim();
  if (UI.famAge) return ftAge(p) || (dead ? '✝' : '');
  return by ? (dead ? `${by}–${dy || '✝'}` : by) : dead && dy ? `✝ ${dy}` : ''; };
/** An ex who married into the family: no parents in this tree, and every partnership in it ended (divorced / separated). */
const ftIsEx = id => { const ms = famMates(id).filter(m => famInTree(famP(m.id), FT.tree)); return ms.length > 0 && ms.every(m => /divorced|separated/.test(m.kind)) && !famParents(id).some(x => famInTree(famP(x.id), FT.tree)); };
/** In a partnership with someone of the same sex (both known) in this tree. */
const ftSameSex = id => { const sx = famP(id)?.sex; return (sx === 'F' || sx === 'M') && famMates(id).some(m => famInTree(famP(m.id), FT.tree) && famP(m.id)?.sex === sx); };
const ftCut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const ftYear = v => (String(v || '').match(/\d{4}/) || [''])[0];
/** V19: an unknown parent with nothing known above them is a small knot on the line, not a full card. */
function ftIsKnot(id, tree = FT.tree){
  const p = famP(id), inT = x => famInTree(famP(x), tree); if (!p || !famUnknown(p) || p.tree === 'both') return false;
  const kids = famKids(id).filter(k => inT(k.id)); if (!kids.length || famParents(id).some(x => inT(x.id))) return false;
  return famMates(id).filter(m => inT(m.id)).every(m => kids.some(k => famParents(k.id).some(x => x.id === m.id)));
}
function ftCard(n, anchor){
  if (ftIsKnot(n.p.id)) return `<g class="ftn knot${n.p.id === FT.sel ? ' sel' : ''}" data-pid="${esc(n.p.id)}" transform="translate(${n.x},${n.y})"><rect class="hit" width="${FT_CW}" height="${FT_CH}" fill="transparent"/>
    <circle class="kn" cx="${FT_CW / 2}" cy="${FT_CH / 2}" r="11" style="stroke:${ftLine(n.steps)}"/><text x="${FT_CW / 2}" y="${FT_CH / 2 + 4.5}">?</text></g>`;
  const p = n.p, unk = famUnknown(p), [main, nick] = ftSplit(p), by = ftYear(p.born), dy = ftYear(p.died), dead = !!String(p.died || '').trim();
  const sub = unk ? ftCut(p.note || '', 20) : [nick && `“${nick}”`, ftWhen(p).replace(/^✝$/, '')].filter(Boolean).join(' · ');
  const kinds = famParents(p.id).filter(x => famInTree(famP(x.id), FT.tree) && x.kind !== 'bio' && !FAM_SIDE.includes(x.kind)).map(x => x.kind);
  const badge = kinds[0] ? famKindName(kinds[0]) : '';
  const ini = unk ? '?' : main.split(/[\s-]+/).map(w => w[0]).join('').slice(0, 2);
  const isA = p.id === anchor, sel = p.id === FT.sel;
  return `<g class="ftn${unk ? ' unk' : ''}${isA ? ' anc' : ''}${sel ? ' sel' : ''}${dead ? ' dead' : ''}${ftIsEx(p.id) ? ' ex' : ''}" data-pid="${esc(p.id)}" transform="translate(${n.x},${n.y})">
    ${isA ? `<rect class="ring" x="-5" y="-5" width="${FT_CW + 10}" height="${FT_CH + 10}" rx="18"/>` : ''}
    <rect class="card" width="${FT_CW}" height="${FT_CH}" rx="13" style="fill:${ftFill(n.steps)};stroke:${ftLine(n.steps)}"/>
    <text class="nm" x="${FT_CW / 2}" y="${sub ? 25 : 34}">${dead ? '✝ ' : ''}${esc(ftCut(unk ? '?' : main, dead ? 12 : 14))}</text>
    ${sub ? `<text class="sb" x="${FT_CW / 2}" y="43">${esc(ftCut(sub, 20))}</text>` : ''}
    <text class="ini" x="${FT_CW / 2}" y="40">${esc(ini)}</text>
    ${ftSameSex(p.id) ? `<text class="pride" x="${FT_CW - 12}" y="${FT_CH - 9}" aria-label="${esc(L('same-sex couple', 'couple de même sexe'))}">🏳️‍🌈</text>` : ''}
    ${p.sex === 'F' || p.sex === 'M' ? `<text class="sx ${p.sex}" x="12" y="21" aria-label="${p.sex === 'F' ? esc(L('female', 'femme')) : esc(L('male', 'homme'))}">${p.sex === 'F' ? '♀' : '♂'}</text>` : ''}
    ${p.contact === 'in touch' || p.contact === 'no contact' ? `<circle class="ctd ${p.contact === 'in touch' ? 'on' : 'off'}" cx="${FT_CW - 11}" cy="${FT_CH - 11}" r="4.5"><title>${esc(fxContactName(p.contact))}</title></circle>` : ''}
    ${badge ? `<g class="bdg" transform="translate(${FT_CW - 8},-7)"><rect x="${-badge.length * 6.2 - 10}" width="${badge.length * 6.2 + 12}" height="17" rx="8.5"/><text x="${-badge.length * 3.1 - 4}" y="12.5">${esc(badge)}</text></g>` : ''}
  </g>`;
}
function ftSVG(lay, anchor){
  let e = '';
  lay.mates.forEach(m => { const y = m.l.y + FT_CH / 2, dash = /divorced|separated/.test(m.kind) ? ' class="ex"' : '', c = ftLine(m.steps);
    e += m.adj ? `<line class="ml${dash ? ' ex' : ''}" x1="${m.l.x + FT_CW}" y1="${y}" x2="${m.r.x}" y2="${y}" style="stroke:${c}"/>`
      : `<path class="ml${dash ? ' ex' : ''}" d="M${m.l.cx},${m.l.y} C${m.l.cx},${m.l.y - 34} ${m.r.cx},${m.r.y - 34} ${m.r.cx},${m.r.y}" style="stroke:${c}" fill="none"/>`;
    if (m.kind === 'engaged' && m.adj) e += `<circle class="ring2" cx="${(m.l.x + FT_CW + m.r.x) / 2}" cy="${y}" r="4" style="stroke:${c}"/>`; });
  (lay.extra || []).forEach(x => { const [p, c] = [x.a, x.b], y0 = p.y + FT_CH, y1 = c.y;
    e += `<path class="ul xr" d="M${p.cx},${y0} C${p.cx},${y0 + 60} ${c.cx},${y1 - 60} ${c.cx},${y1}" style="stroke:${ftLine(x.steps)}"><title>${esc(L(`also raised by (${famKindName(x.kind)})`, `aussi élevé·e par (${famKindName(x.kind)})`))}</title></path>`; });
  let tog = '';
  lay.units.forEach(u => { const c = ftLine(u.steps), kids = u.kids;
    if (kids.length) {
      const xs = kids.map(k => k.n.cx), lo = Math.min(u.sx, ...xs), hi = Math.max(u.sx, ...xs);
      e += `<path class="ul" d="M${u.sx},${u.sy} V${u.by} M${lo},${u.by} H${hi}" style="stroke:${c}"/>`;
      kids.forEach(k => { const st = k.step ? ' stroke-dasharray="2 5"' : k.kind === 'foster' || k.kind === 'adoptive' ? ' stroke-dasharray="7 4"' : '';
        e += `<path class="ul" d="M${k.n.cx},${u.by} V${k.n.y}" style="stroke:${ftLine(k.n.steps)}"${st}/>`; }); }
    if ((kids.length || u.folded) && !u.onLine) tog += `<g class="ftfold" data-fold="${esc(u.key)}" transform="translate(${u.sx},${u.by})"><circle r="11"/><text y="4">${u.folded ? '+' + u.hiddenN : '−'}</text></g>`;
  });
  return `<g class="rest"><g class="edges">${e}</g><g class="nodes">${lay.nodes.filter(n => n.id !== anchor).map(n => `<g class="ftf" data-f="${esc(n.id)}">${ftCard(n, anchor)}</g>`).join('')}</g><g class="folds">${tog}</g></g>`
    + `<g class="pinl">${lay.nodes.filter(n => n.id === anchor).map(n => ftCard(n, anchor)).join('')}</g>`;
}

/* ── the view ─────────────────────────────────────────────────────── */
/** Born to us: one tree, the family's own (V15). Adoption, foster, or a birth family already started: the two trees. */
const ftOneTree = () => { const j = S.profile?.joinedBy, placed = j === 'adoption' || j === 'foster' || (j == null && S.profile?.path === 'placement');
  return !placed && !famLive().people.some(p => p.tree === 'birth'); };
const ftTreeName = t => t === 'birth' ? L('Birth family', 'Famille biologique') : ftOneTree() ? L('Family tree', 'Arbre familial') : L('Our family', 'Notre famille');
const ftParentKind = () => FT.tree === 'birth' || ftOneTree() ? 'bio' : 'foster';
function renderFamily(){
  const root = $('#famRoot'); if (!root) return;
  const one = ftOneTree(); if (one) FT.tree = 'ours';
  if (!plusOK()) { root.innerHTML = one ? plusTeaser('tree', L('Family tree', 'Arbre familial'), L('Grandparents, aunts, uncles and cousins around her: names, relationships, photos kept on this phone. People you already added stay in your Sheet.', 'Grands-parents, oncles, tantes et cousins autour d’elle : noms, liens, photos gardées sur ce téléphone. Les personnes déjà ajoutées restent dans votre feuille.'))
    : plusTeaser('tree', L('Family trees', 'Arbres familiaux'), L('Her birth family and her family here, side by side: names, relationships, photos kept on this phone, and who she has met. People you already added stay in your Sheet.', 'Sa famille biologique et sa famille ici, côte à côte : noms, liens, photos gardées sur ce téléphone, et qui elle a rencontré. Les personnes déjà ajoutées restent dans votre feuille.')); return; }
  const anchor = famAnchor(), ap = famP(anchor);
  if (!ap) { root.innerHTML = ftEmpty(); return; }
  const n = t => famLive().people.filter(p => famInTree(p, t)).length;
  root.innerHTML = `<div class="fam fam-${FT.tree}" id="famBox">
    <div class="famseg" id="famSeg" data-noswipe role="tablist" ${one ? 'style="display:none"' : ''}>
      <i class="famthumb" aria-hidden="true"></i>
      ${FAM_TREES.map(t => `<button type="button" role="tab" data-tree="${t}" class="${t}${FT.tree === t ? ' on' : ''}" aria-selected="${FT.tree === t}">${t === 'birth' ? '🌱' : '🌳'} ${esc(ftTreeName(t))}<small>${n(t)}</small></button>`).join('')}
    </div>
    <div class="famtools">
      <div class="famtg" role="group"><button type="button" data-fmode="tree" class="${FT.mode === 'tree' ? 'on' : ''}">🌳<span class="lg"> ${L('Tree', 'Arbre')}</span></button><button type="button" data-fmode="list" class="${FT.mode === 'list' ? 'on' : ''}">☰<span class="lg"> ${L('List', 'Liste')}</span></button><button type="button" data-fmode="table" class="${FT.mode === 'table' ? 'on' : ''}">▦<span class="lg"> ${L('Table', 'Tableau')}</span></button></div>
      <button type="button" class="famage${UI.famAge ? ' on' : ''}" data-fact="age" aria-pressed="${!!UI.famAge}" title="${esc(L('Show ages instead of birth years', 'Afficher les âges au lieu des années de naissance'))}">🎂<span class="lg"> ${L('Ages', 'Âges')}</span></button>
      ${fxLooseBtn()}
      <span class="grow"></span>
      <button type="button" class="btn sm" data-fx="print" title="${esc(L('Print the tree', 'Imprimer l’arbre'))}" aria-label="${esc(L('Print the tree', 'Imprimer l’arbre'))}">🖨</button>
      <button type="button" class="btn sm" data-fact="import">⤓<span class="lg"> ${L('Import', 'Importer')}</span></button>
      <button type="button" class="btn sm" data-fact="export" title="${esc(L('Download the trees as JSON', 'Télécharger les arbres en JSON'))}">⤒</button>
    </div>
    <div class="famstat" id="famStat"></div>
    ${FT.mode === 'table' ? `<div class="fxtable" id="fxTable">${fxTable(anchor)}</div>` : FT.mode === 'list' ? `<div class="famlist" id="famList">${ftList(anchor)}</div>` : `<div class="famstage" id="famStage" data-noswipe>
      <div class="famlayer" id="famLayer"></div>
      <svg class="fammini" id="famMini" aria-hidden="true"></svg>
      <button type="button" class="famhome" id="famHome">⌖ ${esc(famName(ap))}</button>
      ${ftStartHTML()}
      ${fxTrayHTML()}
      <div class="famzoom"><button type="button" data-zoom="1.3" aria-label="Zoom in">＋</button><button type="button" data-zoom="0.77" aria-label="Zoom out">−</button><button type="button" data-zoom="fit" aria-label="${esc(L('Fit the whole tree', 'Voir tout l’arbre'))}">⤢</button></div>
    </div>`}
    <div class="famsheet" id="famSheet"></div>
  </div>`;
  famStatusPaint(); ftThumb(false); ftSize(); $('#famStage')?.classList.toggle('solo', !!ftStartHTML());
  if (FT.mode === 'tree') ftDraw(true);
  ftSheet();
}
function ftStartHTML(){ return famLive().people.filter(p => famInTree(p, FT.tree)).length <= 1 ? `<div class="famstart"><b>${FT.tree === 'birth' ? L(`Start ${esc(famName(famP(famAnchor())))}’s birth family`, `Commencer la famille biologique de ${esc(famName(famP(famAnchor())))}`) : L(`Start with ${esc(famName(famP(famAnchor())))}’s parents`, `Commencer avec les parents de ${esc(famName(famP(famAnchor())))}`)}</b>
        <span>${L('Add who you know; unknown people can stay “?” and be named later.', 'Ajoutez qui vous connaissez; les inconnus restent « ? » et seront nommés plus tard.')}</span>
        <div class="row" style="gap:8px"><button type="button" class="btn" data-fstartp="F">＋ ${FT.tree === 'birth' ? L('Birth mother', 'Mère biologique') : L('Mother', 'Mère')}</button><button type="button" class="btn" data-fstartp="M">＋ ${FT.tree === 'birth' ? L('Birth father', 'Père biologique') : L('Father', 'Père')}</button></div></div>` : ''; }
function ftEmpty(){
  if (ftOneTree()) return `<div class="card fam-empty"><h2>🌳 ${L('Family tree', 'Arbre familial')}</h2>
    <p>${L('Your family around your child: parents, grandparents, aunts, uncles and cousins. First names only; saved on this device and backed up to your Sheet; never shared with viewer keys or put in reports.', 'Votre famille autour de votre enfant : parents, grands-parents, oncles, tantes et cousins. Prénoms seulement; enregistrés sur cet appareil et sauvegardés dans votre feuille; jamais partagés avec les clés de lecture ni dans les rapports.')}</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><button type="button" class="btn primary" data-fact="start">＋ ${L(`Start with ${esc(kidName(kidIdx()))}`, `Commencer avec ${esc(kidName(kidIdx()))}`)}</button>
    <button type="button" class="btn" data-fact="import">⤓ ${L('Import a tree', 'Importer un arbre')}</button></div></div>`;
  return `<div class="card fam-empty"><h2>🌳 ${L('Family trees', 'Arbres familiaux')}</h2>
    <p>${L('Two trees, kept apart: your family, and the birth family. Your child is in both, at the centre. First names only; saved on this device and backed up to your Sheet; never shared with viewer keys or put in reports.', 'Deux arbres, séparés : votre famille et la famille biologique. Votre enfant est dans les deux, au centre. Prénoms seulement; enregistrés sur cet appareil et sauvegardés dans votre feuille; jamais partagés avec les clés de lecture ni dans les rapports.')}</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><button type="button" class="btn primary" data-fact="start">＋ ${L(`Start with ${esc(kidName(kidIdx()))}`, `Commencer avec ${esc(kidName(kidIdx()))}`)}</button>
    <button type="button" class="btn" data-fact="import">⤓ ${L('Import a tree', 'Importer un arbre')}</button></div></div>`;
}
function famStatusPaint(){
  const el = $('#famStat'); if (!el) return; const pend = Object.keys(FAM.dirty).length;
  let t;
  if (DATA?.source !== 'live' || !S.endpoint) t = `📱 ${L('Saved on this device. Connect your Sheet to back it up.', 'Enregistré sur cet appareil. Connectez votre feuille pour le sauvegarder.')}`;
  else if (!famCanSync()) t = `📱 ${L('Saved on this device. Update the Apps Script to v1.12 to back it up to the Sheet', 'Enregistré sur cet appareil. Mettez l’Apps Script à jour (v1.12) pour le sauvegarder dans la feuille')} <button type="button" class="linkbtn" data-gopane="source">${L('Update →', 'Mettre à jour →')}</button>`;
  else if (FAM_ERR) t = `⚠️ ${L('Couldn’t save to the Sheet: ', 'Échec de la sauvegarde : ')}${esc(FAM_ERR)} <button type="button" class="linkbtn" data-fact="retry">${L('Retry', 'Réessayer')}</button>`;
  else if (pend) t = `⏳ ${L('Saving to the Sheet…', 'Sauvegarde dans la feuille…')}`;
  else t = `☁️ ${L('Backed up to the Sheet (Family People and Family Links tabs)', 'Sauvegardé dans la feuille (onglets Family People et Family Links)')}`;
  el.innerHTML = t;
}
function ftThumb(animate){
  const seg = $('#famSeg'), th = seg?.querySelector('.famthumb'), b = seg?.querySelector(`button[data-tree="${FT.tree}"]`); if (!th || !b) return;
  th.style.transition = animate ? '' : 'none'; th.style.width = b.offsetWidth + 'px'; th.style.transform = `translateX(${b.offsetLeft}px)`;
}

/** The canvas fills the screen down to the bottom bar. */
function ftSize(){
  const st = $('#famStage'); if (!st) return; const bb = $('#bbar'), bh = bb && getComputedStyle(bb).display !== 'none' ? bb.offsetHeight : 24;
  const top = st.getBoundingClientRect().top + scrollY; st.style.height = Math.max(360, innerHeight - top - bh - 10) + 'px';
}
/* ── canvas: transform, pan, pinch, wheel, glide ──────────────────── */
function ftApply(){
  const v = FT.vt[FT.tree], g = $('#famG'); if (!v || !g) return;
  g.setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.k})`);
  $('#famSvg')?.classList.toggle('far', v.k < .55);
  ftMiniView();
}
function ftCentreOn(id, { k, glide = true, at } = {}){
  const st = $('#famStage'), n = FT.lay?.nodeOf.get(id); if (!st || !n) return;
  const v = FT.vt[FT.tree] || { x: 0, y: 0, k: 1 }, kk = k || v.k, W = st.clientWidth, H = st.clientHeight;
  const [sx, sy] = at || [W / 2, H * .42];
  ftGlide({ x: sx - (n.cx) * kk, y: sy - (n.y + FT_CH / 2) * kk, k: kk }, glide);
}
function ftFit(glide = true){
  const st = $('#famStage'), b = FT.lay?.bounds; if (!st || !b) return;
  const W = st.clientWidth, H = st.clientHeight, k = Math.max(.12, Math.min(1.4, Math.min(W / (b.x1 - b.x0), (H - 40) / (b.y1 - b.y0))));
  ftGlide({ k, x: (W - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (H - (b.y1 - b.y0) * k) / 2 - b.y0 * k }, glide);
}
function ftGlide(to, glide){
  cancelAnimationFrame(ftGlide.raf); const from = FT.vt[FT.tree];
  if (!glide || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) { FT.vt[FT.tree] = to; ftApply(); return; }
  const t0 = performance.now(), D = 320, ease = t => 1 - Math.pow(1 - t, 3);
  const step = now => { const t = Math.min(1, (now - t0) / D), e = ease(t);
    FT.vt[FT.tree] = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e }; ftApply();
    if (t < 1) ftGlide.raf = requestAnimationFrame(step); };
  ftGlide.raf = requestAnimationFrame(step);
}
function ftZoomAt(f, px, py){
  const v = FT.vt[FT.tree]; if (!v) return; const k = Math.max(.12, Math.min(2.6, v.k * f)), r = k / v.k;
  FT.vt[FT.tree] = { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r }; ftApply();
}
function ftDraw(first){
  const layer = $('#famLayer'); if (!layer) return;
  const anchor = famAnchor(), old = FT.flip && FT.layTree === FT.tree && FT.lay ? new Map(FT.lay.nodes.map(n => [n.id, n])) : null; FT.flip = false;
  FT.lay = ftLayout(FT.tree, anchor); FT.layTree = FT.tree;
  layer.innerHTML = `<svg class="famsvg" id="famSvg" width="100%" height="100%"><g id="famG">${ftSVG(FT.lay, anchor)}</g></svg>`;
  if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) {   // V19: after a fix, cards glide to their new places
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    $$('#famSvg .ftf').forEach(g => { const n = FT.lay.nodeOf.get(g.dataset.f), o = old.get(g.dataset.f); if (!n) return;
      if (!o) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: ease });
      else if (o.x !== n.x || o.y !== n.y) g.animate([{ transform: `translate(${o.x - n.x}px,${o.y - n.y}px)` }, { transform: 'none' }], { duration: 320, easing: ease }); });
    $('#famSvg .edges')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: ease }); }
  ftMini();
  if (!FT.vt[FT.tree] || first === 'reset') { FT.vt[FT.tree] = { x: 0, y: 0, k: innerWidth <= 720 ? .82 : 1 }; ftCentreOn(FT.sel && FT.lay.nodeOf.has(FT.sel) ? FT.sel : anchor, { glide: false }); }
  else ftApply();
}
/* mini-map */
function ftMini(){
  const m = $('#famMini'), b = FT.lay?.bounds; if (!m || !b) return;
  m.setAttribute('viewBox', `${b.x0} ${b.y0} ${b.x1 - b.x0} ${b.y1 - b.y0}`);
  m.innerHTML = FT.lay.nodes.map(n => `<rect x="${n.x}" y="${n.y}" width="${FT_CW}" height="${FT_CH}" rx="14" style="fill:${ftLine(n.steps)}"/>`).join('') + `<rect id="famMiniV" class="vp" rx="20"/>`;
  m.classList.toggle('hidden', FT.lay.nodes.length < 6);
}
function ftMiniView(){
  const r = $('#famMiniV'), st = $('#famStage'), v = FT.vt[FT.tree]; if (!r || !st || !v) return;
  const x = -v.x / v.k, y = -v.y / v.k, w = st.clientWidth / v.k, h = st.clientHeight / v.k;
  r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h);
  r.style.strokeWidth = Math.max(4, ((FT.lay.bounds.x1 - FT.lay.bounds.x0) / 110) * 2);
}
function ftWireStage(){
  const st = $('#famStage'); if (!st || st.dataset.wired) return; st.dataset.wired = 1;
  const pts = new Map(); let pan = null, pinch = null, down = null, lastTap = 0;
  const local = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  st.addEventListener('pointerdown', e => {
    if (e.target.closest('.famzoom, .famhome, .fammini')) return;
    st.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, local(e)); cancelAnimationFrame(ftGlide.raf);
    if (pts.size === 1) { const v = FT.vt[FT.tree]; pan = { p: local(e), v: { ...v } }; down = { p: local(e), t: Date.now(), target: e.target }; }
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), v: { ...FT.vt[FT.tree] }, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; pan = null; down = null; }
  });
  st.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e));
    if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = Math.max(.12, Math.min(2.6, pinch.v.k * d / pinch.d)), r = k / pinch.v.k;
      FT.vt[FT.tree] = { k, x: m[0] - (pinch.m[0] - pinch.v.x) * r, y: m[1] - (pinch.m[1] - pinch.v.y) * r }; ftApply(); return; }
    if (pan) { const p = local(e); FT.vt[FT.tree] = { k: pan.v.k, x: pan.v.x + p[0] - pan.p[0], y: pan.v.y + p[1] - pan.p[1] }; ftApply();
      if (down && Math.hypot(p[0] - down.p[0], p[1] - down.p[1]) > 7) down = null; }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) { const [p] = [...pts.values()]; pan = { p, v: { ...FT.vt[FT.tree] } }; return; }
    if (down && Date.now() - down.t < 450) {
      const fold = down.target.closest?.('[data-fold]'), node = down.target.closest?.('[data-pid]'), now = Date.now();
      if (fold) { const k = fold.dataset.fold; FT.fold.has(k) ? FT.fold.delete(k) : FT.fold.add(k); haptic(10); ftDraw(); }
      else if (node) { ftSelect(node.dataset.pid); }
      else if (now - lastTap < 320) { ftFit(); lastTap = 0; }
      else { lastTap = now; if (FT.sel) { FT.sel = null; ftSheet(); ftDraw(); } }
    }
    pan = null; down = null;
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = local(e); ftZoomAt(Math.exp(-e.deltaY * .0015), x, y); }, { passive: false });
  const mini = $('#famMini'); if (mini) { const go = e => { const r = mini.getBoundingClientRect(), b = FT.lay.bounds, v = FT.vt[FT.tree];
      const px = b.x0 + (e.clientX - r.left) / r.width * (b.x1 - b.x0), py = b.y0 + (e.clientY - r.top) / r.height * (b.y1 - b.y0);
      FT.vt[FT.tree] = { k: v.k, x: st.clientWidth / 2 - px * v.k, y: st.clientHeight / 2 - py * v.k }; ftApply(); };
    let dn = false; mini.addEventListener('pointerdown', e => { dn = true; mini.setPointerCapture?.(e.pointerId); go(e); e.stopPropagation(); });
    mini.addEventListener('pointermove', e => { if (dn) go(e); }); mini.addEventListener('pointerup', () => { dn = false; }); }
}
function ftSelect(id){
  FT.sel = id; haptic(8);
  $$('#famSvg .ftn.sel').forEach(n => n.classList.remove('sel')); $(`#famSvg .ftn[data-pid="${CSS.escape(id)}"]`)?.classList.add('sel');
  ftCentreOn(id, { k: Math.max(.85, FT.vt[FT.tree]?.k || 1) }); ftSheet();
}

/* ── switching trees: the child stays put, one tree slides out, the other in ── */
function ftSwitch(to, { from = 0 } = {}){
  if (to === FT.tree || !FAM_TREES.includes(to)) return;
  const st = $('#famStage'), anchor = famAnchor(), dir = FAM_TREES.indexOf(to) > FAM_TREES.indexOf(FT.tree) ? 1 : -1;
  if (FT.mode !== 'tree' || !st) { FT.tree = to; FT.sel = null; renderFamily(); return; }
  const oldN = FT.lay?.nodeOf.get(anchor), v = FT.vt[FT.tree], scr = oldN && v ? [v.x + oldN.cx * v.k, v.y + (oldN.y + FT_CH / 2) * v.k] : null;
  const old = $('#famLayer'); old.removeAttribute('id'); old.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); old.classList.add('out');
  const nl = document.createElement('div'); nl.className = 'famlayer in'; nl.id = 'famLayer'; old.after(nl);
  FT.tree = to; FT.sel = null; $('#famBox').className = `fam fam-${to}`;
  $$('#famSeg button').forEach(b => { b.classList.toggle('on', b.dataset.tree === to); b.setAttribute('aria-selected', b.dataset.tree === to); });
  ftThumb(true); ftDraw(true);
  const onScreen = scr && scr[0] > 0 && scr[1] > 0 && scr[0] < st.clientWidth && scr[1] < st.clientHeight;
  ftCentreOn(anchor, { k: v?.k || 1, glide: false, at: onScreen ? scr : undefined });
  st.querySelector('.famstart')?.remove(); const sh = ftStartHTML(); st.classList.toggle('solo', !!sh); if (sh) st.querySelector('.famzoom').insertAdjacentHTML('beforebegin', sh);
  const W = st.clientWidth, still = matchMedia('(prefers-reduced-motion: reduce)').matches, D = still ? 1 : 320, k = FT.vt[FT.tree]?.k || 1;
  old.querySelector('.pinl')?.setAttribute('opacity', '0');            // the child is drawn once, by the new tree, in the same spot
  old.animate([{ transform: `translateX(${-dir * W * from}px)`, opacity: 1 - from * .6 }, { transform: `translateX(${-dir * W}px)`, opacity: 0 }], { duration: D, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).onfinish = () => old.remove();
  nl.querySelector('.rest')?.animate([{ transform: `translateX(${dir * W * .6 * (1 - from) / k}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: D + 60, easing: 'cubic-bezier(.2,.8,.2,1)' });
  $('#famHome') && ($('#famHome').textContent = '⌖ ' + famName(famP(anchor)));
  ftSheet(); haptic(12);
}
function ftWireSeg(){
  const seg = $('#famSeg'); if (!seg || seg.dataset.wired) return; seg.dataset.wired = 1;
  let x0 = null, moved = 0, hit = null;
  seg.addEventListener('pointerdown', e => { x0 = e.clientX; moved = 0; hit = e.target.closest('button[data-tree]'); seg.setPointerCapture?.(e.pointerId); });
  seg.addEventListener('pointermove', e => { if (x0 == null) return; moved = e.clientX - x0;
    const th = seg.querySelector('.famthumb'), b = seg.querySelector(`button[data-tree="${FT.tree}"]`); if (!th || !b) return;
    const max = seg.clientWidth - b.offsetWidth - 8, x = Math.max(4, Math.min(max + 4, b.offsetLeft + moved)); th.style.transition = 'none'; th.style.transform = `translateX(${x}px)`;
    const L0 = $('#famLayer'); if (L0 && Math.abs(moved) > 6) { const dir = moved > 0 ? 1 : -1, can = FAM_TREES[FAM_TREES.indexOf(FT.tree) + dir];
      L0.style.transform = can ? `translateX(${-moved * .5}px)` : `translateX(${-moved * .12}px)`; L0.style.opacity = can ? String(1 - Math.min(.5, Math.abs(moved) / seg.clientWidth)) : ''; } });
  const end = e => { if (x0 == null) return; const m = moved, t = hit; x0 = null; hit = null;
    const L0 = $('#famLayer'); if (L0) { L0.style.transform = ''; L0.style.opacity = ''; }
    const dir = m > 0 ? 1 : -1, to = FAM_TREES[FAM_TREES.indexOf(FT.tree) + dir];
    if (Math.abs(m) > seg.clientWidth * .25 && to) ftSwitch(to, { from: Math.min(.9, Math.abs(m) / seg.clientWidth) });
    else if (Math.abs(m) < 8 && t) ftSwitch(t.dataset.tree);
    else ftThumb(true); };
  seg.addEventListener('pointerup', end); seg.addEventListener('pointercancel', end);
}

/* ── list mode ────────────────────────────────────────────────────── */
const FT_GROUPS = () => [
  ['par', /^(U|UP)$/, L('Parents', 'Parents')], ['sib', /^UD$/, L('Brothers & sisters', 'Frères et sœurs')], ['kid', /^(D|PD)$/, L('Children', 'Enfants')],
  ['gp', /^UU$/, L('Grandparents', 'Grands-parents')], ['ggp', /^UUU+$/, L('Great-grandparents', 'Arrière-grands-parents')],
  ['au', /^UUDP?$/, L('Aunts & uncles', 'Tantes et oncles')], ['cou', /^UUDD+P?$/, L('Cousins and their families', 'Cousins et leurs familles')],
  ['gau', /^UUU+DP?$/, L('Great-aunts & uncles', 'Grands-oncles et grands-tantes')], ['pcou', /^UUU+DD+P?$/, L('Parents’ cousins and their families', 'Cousins des parents et leurs familles')],
  ['nn', /^UDD+P?$/, L('Nieces & nephews', 'Nièces et neveux')], ['law', /^P|UDP$/, L('In-laws & partners', 'Belle-famille et conjoints')],
];
function ftList(anchor){
  const w = famWalk(anchor, FT.tree), q = FT.q.trim().toLowerCase(), groups = new Map();
  famLive().people.filter(p => famInTree(p, FT.tree) && p.id !== anchor).forEach(p => {
    if (q && !famName(p).toLowerCase().includes(q) && !String(p.note || '').toLowerCase().includes(q)) return;
    const r = w.get(p.id), path = r?.path ?? null, g = path == null ? ['far', null, L('Not connected yet', 'Pas encore reliés')] : FT_GROUPS().find(([, re]) => re.test(path)) || ['oth', null, L('Further family', 'Famille plus éloignée')];
    if (!groups.has(g[0])) groups.set(g[0], { t: g[2], rows: [] }); groups.get(g[0]).rows.push({ p, steps: r?.steps ?? 9 }); });
  const order = [...FT_GROUPS().map(g => g[0]), 'oth', 'far'];
  return `<input type="search" class="famq" id="famQ" placeholder="${esc(L('Find someone…', 'Trouver quelqu’un…'))}" value="${esc(FT.q)}">
    <button type="button" class="famrow anc" data-pick="${esc(anchor)}"><b>${esc(famName(famP(anchor)))}</b><span>${L('At the centre of both trees', 'Au centre des deux arbres')}</span></button>
    ${order.filter(k => groups.has(k)).map(k => { const g = groups.get(k); g.rows.sort((a, b) => a.steps - b.steps || famName(a.p).localeCompare(famName(b.p)));
      return `<h3>${esc(g.t)} <small>${g.rows.length}</small></h3>${g.rows.map(({ p, steps }) => `<button type="button" class="famrow" data-pick="${esc(p.id)}" style="--sh:${FT_FILL[ftShade(steps)]}%">
        <b>${ftSym(p)}${esc(famName(p))}${famUnknown(p) && p.note ? ` <i>${esc(p.note)}</i>` : ''}</b><span>${esc([famRelation(p.id, anchor), ftWhen(p)].filter(Boolean).join(' · '))}</span></button>`).join('')}`; }).join('')}`;
}

/* ── the selected person: a bottom panel with what they are to the child, and the edit actions ── */
function ftSheet(){
  const el = $('#famSheet'); if (!el) return; const p = FT.sel && famP(FT.sel);
  if (!p) { el.classList.remove('on'); el.innerHTML = ''; return; }
  const anchor = famAnchor(), [main, nick] = ftSplit(p), born = String(p.born || ''), died = String(p.died || '');
  const facts = [famRelation(p.id, anchor), born && L(`born ${born}`, `né·e ${born}`) + (ftAge(p) && !died ? ` (${ftAge(p)})` : ''), died && (died === '✝' ? L('deceased', 'décédé·e') : L(`died ${died}`, `décédé·e ${died}`)), p.side].filter(Boolean);
  el.innerHTML = `<div class="fsh-h"><div><b>${ftSym(p)}${esc(famUnknown(p) ? '?' : main)}${nick ? ` <small>“${esc(nick)}”</small>` : ''}</b><span>${esc(facts.join(' · '))}</span>${p.note ? `<em>${esc(p.note)}</em>` : ''}</div>
      <button type="button" class="btn icon ghost" data-fact="unsel" aria-label="${esc(L('Close', 'Fermer'))}">✕</button></div>
    <div class="fsh-b">
      <button type="button" data-fadd="parent">＋ ${L('Parent', 'Parent')}</button><button type="button" data-fadd="partner">＋ ${L('Partner', 'Conjoint')}</button>
      <button type="button" data-fadd="child">＋ ${L('Child', 'Enfant')}</button><button type="button" data-fadd="sibling">＋ ${L('Sibling', 'Frère/sœur')}</button>
      <button type="button" data-fx="place" class="fxmain">📍 ${L('Place', 'Placer')}</button>
      <button type="button" data-fact="edit">✏️ ${famUnknown(p) ? L('Name', 'Nommer') : L('Edit', 'Modifier')}</button>
      ${p.id === anchor ? '' : `<button type="button" data-fx="merge">🔗 ${L('Same person as…', 'Même personne que…')}</button>`}
    </div>`;
  el.classList.add('on');
}

/* ── edit / add form ──────────────────────────────────────────────── */
function ftModal(){ return $('#mFam'); }
const ftOpt = (list, cur) => list.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(famKindName(k))}</option>`).join('');
const ftSexSeg = cur => `<div class="seg famsex" data-sexseg>${[['F', L('Female', 'Femme')], ['M', L('Male', 'Homme')], ['', '—']].map(([v, t]) => `<button type="button" data-sex="${v}" class="${(cur || '') === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function ftPersonFields(p = {}){
  const dead = !!String(p.died || '').trim();
  return `<label class="field">${L('First name or nickname', 'Prénom ou surnom')}<input id="fmName" autocomplete="off" value="${esc(p.name || '')}" placeholder="${esc(L('e.g. Hélène, or ? if unknown', 'p. ex. Hélène, ou ? si inconnu'))}"></label>
    <div class="field">${L('Sex (for labels like aunt / uncle)', 'Sexe (pour tante / oncle, etc.)')}${ftSexSeg(p.sex)}</div>
    <div class="row" style="gap:10px"><label class="field" style="flex:1">${L('Born', 'Naissance')}<input id="fmBorn" inputmode="numeric" placeholder="1986-05" value="${esc(p.born || '')}"></label>
      <label class="field" style="flex:1">${L('Order among siblings', 'Rang dans la fratrie')}<input id="fmOrder" type="number" min="1" value="${esc(p.order ?? '')}"></label></div>
    <label class="check"><input type="checkbox" id="fmDead"${dead ? ' checked' : ''}> ${L('Deceased', 'Décédé·e')}</label>
    <label class="field${dead ? '' : ' hidden'}" id="fmDiedF">${L('Year of death (optional)', 'Année du décès (facultatif)')}<input id="fmDied" inputmode="numeric" value="${esc(p.died === '✝' ? '' : p.died || '')}"></label>
    ${(p.tree || FT.tree) === 'birth' ? `<div class="field">${L('Contact (family only, never printed)', 'Contact (famille seulement, jamais imprimé)')}<div class="seg famsex" data-ctseg>${[...FAM_CONTACT, ''].map(v => `<button type="button" data-ct="${v}" class="${(p.contact || '') === v ? 'on' : ''}">${v ? esc(fxContactName(v)) : '—'}</button>`).join('')}</div></div>` : ''}
    <label class="field">${L('Note (private)', 'Note (privée)')}<input id="fmNote" value="${esc(p.note || '')}" placeholder="${esc(L('e.g. Leon’s father', 'p. ex. le père de Léon'))}"></label>`;
}
function ftReadPerson(){
  const dead = $('#fmDead').checked, sx = $('#fmBody [data-sexseg] .on')?.dataset.sex || '';
  return { name: $('#fmName').value.trim() || '?', sex: sx, born: $('#fmBorn').value.trim(), order: $('#fmOrder').value ? Number($('#fmOrder').value) : '',
    died: dead ? ($('#fmDied').value.trim() || '✝') : '', note: $('#fmNote').value.trim(), ...($('#fmBody [data-ctseg]') ? { contact: $('#fmBody [data-ctseg] .on')?.dataset.ct || '' } : {}) };
}
let FM = null;   // what the form is doing: { mode: 'edit' | 'add', rel, of }
function ftOpenAdd(rel, of){
  const p = famP(of); if (!p) return; FM = { mode: 'add', rel, of }; ftModal();
  const nm = famName(p), mates = famMates(of).filter(m => famInTree(famP(m.id), FT.tree)), pars = famParents(of).filter(x => famInTree(famP(x.id), FT.tree) && x.kind !== 'step');
  const T = { parent: L(`Add a parent of ${nm}`, `Ajouter un parent de ${nm}`), partner: L(`Add a partner of ${nm}`, `Ajouter un·e conjoint·e de ${nm}`),
    child: L(`Add a child of ${nm}`, `Ajouter un enfant de ${nm}`), sibling: L(`Add a brother or sister of ${nm}`, `Ajouter un frère ou une sœur de ${nm}`) };
  $('#fmTitle').textContent = T[rel];
  let extra = '';
  if (rel === 'parent') extra = `<label class="field">${L('Kind', 'Type')}<select id="fmKind">${ftOpt(FAM_PKIND, p.tree !== 'both' ? 'bio' : ftParentKind())}</select></label>`;
  if (rel === 'partner') extra = `<div class="row" style="gap:10px"><label class="field" style="flex:1.4">${L('Together as', 'Relation')}<select id="fmKind">${ftOpt(FAM_CKIND, 'married')}</select></label>
      <label class="field" style="flex:1">${L('Since', 'Depuis')}<input id="fmStart" inputmode="numeric" placeholder="2015"></label><label class="field" style="flex:1">${L('Until', 'Jusqu’à')}<input id="fmEnd" inputmode="numeric"></label></div>`;
  if (rel === 'child') extra = `<label class="field">${L('With', 'Avec')}<select id="fmWith">${mates.map(m => `<option value="${esc(m.id)}">${esc(famName(famP(m.id)))}</option>`).join('')}<option value="">${L('No one else / unknown', 'Personne d’autre / inconnu')}</option></select></label>
      <label class="field">${L('Kind', 'Type')}<select id="fmKind">${ftOpt(FAM_PKIND.filter(k => k !== 'step'), 'bio')}</select></label>`;
  if (rel === 'sibling') extra = pars.length ? `<div class="field">${L('Shares these parents (untick one for a half-sibling)', 'Mêmes parents (décochez-en un pour un demi-frère ou une demi-sœur)')}${pars.map(x => `<label class="check"><input type="checkbox" data-sp="${esc(x.id)}" checked> ${esc(famName(famP(x.id)))}</label>`).join('')}</div>`
    : `<p class="hint">${L(`${nm} has no parents in the tree yet, so two unknown parents (?) are added for both of them. You can name them later.`, `${nm} n’a pas encore de parents dans l’arbre : deux parents inconnus (?) sont ajoutés pour les deux. Vous pourrez les nommer plus tard.`)}</p>`;
  $('#fmBody').innerHTML = ftPersonFields({}) + extra + `<div class="row fm-act"><span class="grow"></span><button type="button" class="btn" data-close>${L('Cancel', 'Annuler')}</button><button type="button" class="btn primary" data-fsave>${L('Add', 'Ajouter')}</button></div>`;
  openModal('mFam'); setTimeout(() => $('#fmName')?.focus(), 250);
}
function ftOpenEdit(id){
  const p = famP(id); if (!p) return; FM = { mode: 'edit', of: id }; ftModal();
  $('#fmTitle').textContent = L(`Edit ${famName(p)}`, `Modifier ${famName(p)}`);
  const lk = (other, l, list) => `<div class="fm-link" data-lkey="${esc(famKey(l))}"><span>${esc(famName(famP(other)))}</span><select data-lkind>${ftOpt(list, l.kind)}</select>${l.type === 'partner' ? `<input data-lstart inputmode="numeric" placeholder="${esc(L('since', 'depuis'))}" value="${esc(l.start || '')}"><input data-lend inputmode="numeric" placeholder="${esc(L('until', 'jusqu’à'))}" value="${esc(l.end || '')}">` : ''}<button type="button" class="btn icon ghost" data-lrm aria-label="${esc(L('Remove link', 'Retirer le lien'))}">✕</button></div>`;
  const pars = famParents(id), mates = famMates(id), kids = famKids(id);
  $('#fmBody').innerHTML = (p.tree === 'both' ? `<p class="hint">${ftOneTree() ? L('This is your child, at the centre of the tree. Leave the name as “(your child)” to always show the name from Settings.', 'C’est votre enfant, au centre de l’arbre. Laissez « (your child) » pour toujours afficher le nom des Réglages.') : L('This is your child, at the centre of both trees. Leave the name as “(your child)” to always show the name from Settings.', 'C’est votre enfant, au centre des deux arbres. Laissez « (your child) » pour toujours afficher le nom des Réglages.')}</p>` : '')
    + ftPersonFields(p)
    + (pars.length ? `<h4>${L('Parents', 'Parents')}</h4>${pars.map(x => lk(x.id, x.l, FAM_PKIND)).join('')}` : '')
    + (mates.length ? `<h4>${L('Partners', 'Conjoints')}</h4>${mates.map(x => lk(x.id, x.l, FAM_CKIND)).join('')}` : '')
    + (kids.length ? `<h4>${L('Children', 'Enfants')}</h4>${kids.map(x => lk(x.id, x.l, FAM_PKIND)).join('')}` : '')
    + `<div class="row fm-act">${p.tree === 'both' ? '' : `<button type="button" class="btn danger" data-fdel>🗑 ${L('Delete', 'Supprimer')}</button>`}<span class="grow"></span><button type="button" class="btn" data-close>${L('Cancel', 'Annuler')}</button><button type="button" class="btn primary" data-fsave>${L('Save', 'Enregistrer')}</button></div>`;
  openModal('mFam');
}
function ftSave(){
  if (!FM) return; const snap = famSnap(), v = ftReadPerson(), tree = FT.tree; let msg = '', newId = null;
  if (FM.mode === 'edit') {
    const p = famP(FM.of); famPutPerson({ ...p, ...v, id: p.id, tree: p.tree });
    $$('#fmBody .fm-link').forEach(row => { const l = famLive().links.find(x => famKey(x) === row.dataset.lkey); if (!l) return;
      if (row.dataset.rm) { famDropLink(l); return; }
      const kind = row.querySelector('[data-lkind]').value, s = row.querySelector('[data-lstart]')?.value.trim() ?? l.start, e = row.querySelector('[data-lend]')?.value.trim() ?? l.end;
      if (kind !== l.kind || s !== (l.start || '') || e !== (l.end || '')) {
        const was = l.type === 'parent' && l.kind && l.kind !== kind ? `${l.kind}${l.start ? ' since ' + l.start : ''}` : l.was;
        famPutLink({ ...l, kind, start: s, end: e, was }); } });
    msg = L(`${famName(famP(FM.of))} saved`, `${famName(famP(FM.of))} enregistré·e`);
  } else {
    const of = FM.of, id = famNewId(v.name === '?' ? 'unknown' : v.name); newId = id;
    famPutPerson({ id, tree, side: famP(of)?.tree === 'both' ? '' : famP(of)?.side || '', ...v });
    const kind = $('#fmKind')?.value;
    if (FM.rel === 'parent') famPutLink({ a: id, b: of, type: 'parent', kind: kind || 'bio' });
    if (FM.rel === 'partner') famPutLink({ a: id, b: of, type: 'partner', kind: kind || 'married', start: $('#fmStart').value.trim(), end: $('#fmEnd').value.trim() });
    if (FM.rel === 'child') { famPutLink({ a: of, b: id, type: 'parent', kind: kind || 'bio' }); const w = $('#fmWith')?.value; if (w) famPutLink({ a: w, b: id, type: 'parent', kind: kind || 'bio' }); }
    if (FM.rel === 'sibling') {
      let ps = $$('#fmBody [data-sp]').filter(c => c.checked).map(c => c.dataset.sp);
      if (!$$('#fmBody [data-sp]').length) { const a = famNewId('unknown'); famPutPerson({ id: a, tree, name: '?', note: L(`Parent of ${famName(famP(of))}`, `Parent de ${famName(famP(of))}`) });
        const b = famNewId('unknown'); famPutPerson({ id: b, tree, name: '?', note: L(`Parent of ${famName(famP(of))}`, `Parent de ${famName(famP(of))}`) });
        famPutLink({ a, b, type: 'partner', kind: 'married' }); [a, b].forEach(x => famPutLink({ a: x, b: of, type: 'parent', kind: 'bio' })); ps = [a, b]; }
      ps.forEach(x => famPutLink({ a: x, b: id, type: 'parent', kind: 'bio' }));
    }
    msg = L(`${v.name} added`, `${v.name} ajouté·e`);
  }
  famSave(); closeModals(); FM = null;
  if (newId) FT.sel = newId;
  renderFamily(); if (newId) setTimeout(() => ftCentreOn(newId), 60);
  snack(esc(msg), { undo: () => { famRestore(snap); FT.sel = null; renderFamily(); } });
}
function ftDelete(){
  if (!FM || FM.mode !== 'edit') return; const p = famP(FM.of); if (!p || p.tree === 'both') return;
  const snap = famSnap(); famDropPerson(p.id); famSave(); closeModals(); FM = null; FT.sel = null; renderFamily();
  snack(esc(L(`${famName(p)} removed from the tree`, `${famName(p)} retiré·e de l’arbre`)), { undo: () => { famRestore(snap); renderFamily(); } });
}

/* ── import ───────────────────────────────────────────────────────── */
function ftOpenImport(){
  ftModal(); FM = { mode: 'import' }; $('#fmTitle').textContent = L('Import a family tree', 'Importer un arbre familial');
  $('#fmBody').innerHTML = `<p class="hint" style="margin-top:0">${L('Pick a .json file, or paste JSON or the People and Links tables copied from a spreadsheet (with their header rows).', 'Choisissez un fichier .json, ou collez du JSON ou les tableaux People et Links copiés d’un tableur (avec leurs en-têtes).')}</p>
    <label class="btn" style="display:inline-flex">📄 ${L('Choose a file', 'Choisir un fichier')}<input type="file" id="fmFile" accept=".json,application/json,.txt,.tsv" hidden></label>
    <textarea id="fmPaste" rows="7" placeholder='{"people":[…],"links":[…]}'></textarea>
    <div class="field">${L('People without a tree go into', 'Les personnes sans arbre vont dans')}<div class="seg" data-tseg>${FAM_TREES.map(t => `<button type="button" data-t="${t}" class="${t === FT.tree ? 'on' : ''}">${esc(ftTreeName(t))}</button>`).join('')}</div></div>
    <label class="check"><input type="checkbox" id="fmReplace"> ${L('Replace what’s already in that tree', 'Remplacer ce qui est déjà dans cet arbre')}</label>
    <div id="fmCheck" class="hint"></div>
    <div class="row fm-act"><span class="grow"></span><button type="button" class="btn" data-close>${L('Cancel', 'Annuler')}</button><button type="button" class="btn primary" data-fimport>${L('Import', 'Importer')}</button></div>`;
  $('#fmFile').addEventListener('change', async e => { const f = e.target.files[0]; if (f) { $('#fmPaste').value = await f.text(); ftCheckImport(); } });
  $('#fmPaste').addEventListener('input', ftCheckImport);
  openModal('mFam');
}
function ftCheckImport(){
  const out = $('#fmCheck'); try { const d = famParse($('#fmPaste').value), c = famCheck(d);
    out.innerHTML = c.ok ? `✓ ${L(`${d.people.length} people and ${d.links.length} links, ready`, `${d.people.length} personnes et ${d.links.length} liens, prêts`)}`
      : `⚠️ ${[c.dup.length && L(`same id twice: ${c.dup.slice(0, 3).join(', ')}`, `id en double : ${c.dup.slice(0, 3).join(', ')}`), c.dangling.length && L(`links to missing people: ${c.dangling.slice(0, 3).join(', ')}`, `liens vers des personnes absentes : ${c.dangling.slice(0, 3).join(', ')}`), c.cyc.length && L(`someone is their own ancestor: ${c.cyc[0]}`, `quelqu’un est son propre ancêtre : ${c.cyc[0]}`), c.bad[0]].filter(Boolean).map(esc).join(' · ')}`;
    return c.ok ? d : null; } catch (err) { if ($('#fmPaste').value.trim()) out.textContent = '⚠️ ' + (err.message || err); else out.textContent = ''; return null; }
}
function ftDoImport(){
  const d = ftCheckImport(); if (!d) return; const tree = $('#fmBody [data-tseg] .on')?.dataset.t || FT.tree, snap = famSnap();
  const r = famImport(d, { mode: $('#fmReplace').checked ? 'replace' : 'merge', tree });
  closeModals(); FM = null; FT.vt = {}; FT.sel = null; renderFamily();
  snack(esc(L(`Imported ${r.people} people and ${r.links} links`, `${r.people} personnes et ${r.links} liens importés`)), { undo: () => { famRestore(snap); FT.vt = {}; renderFamily(); } });
}

/* ── events ───────────────────────────────────────────────────────── */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#mFam')) {
    if (t.closest('#fmBody [data-close]')) { closeModals(); FM = null; return; }
    const sx = t.closest('[data-sexseg] button, [data-tseg] button, [data-ctseg] button'); if (sx) { sx.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sx)); return; }
    if (t.id === 'fmDead') { $('#fmDiedF').classList.toggle('hidden', !t.checked); return; }
    const rm = t.closest('[data-lrm]'); if (rm) { const row = rm.closest('.fm-link'); row.dataset.rm = row.dataset.rm ? '' : '1'; row.classList.toggle('gone', !!row.dataset.rm); return; }
    if (t.closest('[data-fsave]')) return ftSave();
    if (t.closest('[data-fdel]')) return ftDelete();
    if (t.closest('[data-fimport]')) return ftDoImport();
    return;
  }
  if (!t.closest('#famRoot')) return;
  const mode = t.closest('[data-fmode]'); if (mode) { FT.mode = mode.dataset.fmode; renderFamily(); return; }
  const z = t.closest('[data-zoom]'); if (z) { const st = $('#famStage'); if (z.dataset.zoom === 'fit') ftFit(); else { const v = FT.vt[FT.tree], f = Number(z.dataset.zoom), k = Math.max(.12, Math.min(2.6, v.k * f));
      ftGlide({ k, x: st.clientWidth / 2 - (st.clientWidth / 2 - v.x) * k / v.k, y: st.clientHeight / 2 - (st.clientHeight / 2 - v.y) * k / v.k }, true); } return; }
  if (t.closest('#famHome')) { const a = famAnchor(); FT.sel = null; ftSheet(); ftCentreOn(a, { k: Math.max(.8, FT.vt[FT.tree]?.k || 1) }); return; }
  const pick = t.closest('[data-pick]'); if (pick) { FT.mode = 'tree'; FT.sel = pick.dataset.pick; renderFamily(); setTimeout(() => ftCentreOn(FT.sel, { k: 1 }), 30); return; }
  const sp = t.closest('[data-fstartp]'); if (sp) { const a = famAnchor(), id = famNewId('unknown'), snap = famSnap();
    famPutPerson({ id, tree: FT.tree, name: '?', sex: sp.dataset.fstartp, note: '' }); famPutLink({ a: id, b: a, type: 'parent', kind: ftParentKind() }); famSave();
    FT.sel = id; renderFamily(); ftOpenEdit(id); snack(esc(L('Added', 'Ajouté')), { undo: () => { famRestore(snap); FT.sel = null; renderFamily(); } }); return; }
  const add = t.closest('[data-fadd]'); if (add && FT.sel) return ftOpenAdd(add.dataset.fadd, FT.sel);
  const act = t.closest('[data-fact]'); if (!act) return;
  const a = act.dataset.fact;
  if (a === 'edit' && FT.sel) ftOpenEdit(FT.sel);
  else if (a === 'unsel') { FT.sel = null; ftSheet(); $$('#famSvg .ftn.sel').forEach(n => n.classList.remove('sel')); }
  else if (a === 'age') { UI.famAge = !UI.famAge; saveUI(); haptic(8); renderFamily(); }
  else if (a === 'import') ftOpenImport();
  else if (a === 'export') { const blob = new Blob([famExport()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'family-trees.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  else if (a === 'retry') { FAM_ERR = ''; famPush(); famStatusPaint(); }
  else if (a === 'start') { famPutPerson({ id: famNewId('child'), tree: 'both', name: '(your child)' }); famSave(); renderFamily(); }
});
document.addEventListener('input', e => { if (e.target.id === 'famQ') { FT.q = e.target.value; const pos = e.target.selectionStart; $('#famList').innerHTML = ftList(famAnchor()); const q = $('#famQ'); q.focus(); q.setSelectionRange(pos, pos); } });
{ const base = renderFamily; renderFamily = function(){ base(); ftWireStage(); ftWireSeg(); }; }
addEventListener('resize', () => { if (VIEW === 'family') { ftThumb(false); ftSize(); } });
