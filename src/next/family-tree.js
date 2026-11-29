/* ═══════════════════════════════════════════════════════════════════
   V8 · FAMILY TREES — the view: two separate trees (Our family ⇄ Birth family) with the child as the pivot,
   a big pan / pinch-zoom canvas each, colour that fades with distance from the child, a mini-map,
   foldable branches, a list mode, and phone-first editing.
   ═══════════════════════════════════════════════════════════════════ */
const FT = { tree: 'ours', mode: 'tree', sel: null, vt: {}, fold: new Set(), lay: null, q: '' };
const FT_CW = 116, FT_CH = 58, FT_G1 = 14, FT_G2 = 30, FT_ROW = 138;
const FT_FILL = [46, 34, 25, 18, 12, 8, 5], FT_LINE = [92, 72, 56, 44, 34, 26, 20];

/* ── layout ───────────────────────────────────────────────────────── */
/** Least-squares placement of blocks in order with minimum gaps (pool-adjacent-violators). */
function ftPlace(want, widths, gap){
  const n = want.length, off = []; let acc = 0;
  for (let i = 0; i < n; i++) { off.push(acc); acc += widths[i] + gap; }
  const pools = []; // {sum, cnt}
  for (let i = 0; i < n; i++) { pools.push({ v: want[i] - off[i], c: 1 });
    while (pools.length > 1 && pools[pools.length - 2].v > pools[pools.length - 1].v) { const b = pools.pop(), a = pools.pop(); pools.push({ v: (a.v * a.c + b.v * b.c) / (a.c + b.c), c: a.c + b.c }); } }
  const out = []; pools.forEach(p => { for (let k = 0; k < p.c; k++) out.push(p.v + off[out.length]); });
  return out;   // left x of each block
}
function ftLayout(tree, anchor){
  const ix = famIndex(), inT = id => famInTree(ix.byId.get(id), tree);
  const ids = ix.people.filter(p => famInTree(p, tree)).map(p => p.id);
  if (!ids.length) return { nodes: [], units: [], mates: [], bounds: { x0: 0, y0: 0, x1: FT_CW, y1: FT_CH } };
  // generations: BFS from the child (parents above, partners level, children below); loose pieces after
  const gen = new Map(), seen = []; const bfs = (start, g0) => { const q = [start]; gen.set(start, g0);
    while (q.length) { const id = q.shift(), g = gen.get(id); seen.push(id);
      const go = (to, dg) => { if (!inT(to) || gen.has(to)) return; gen.set(to, g + dg); q.push(to); };
      famMates(id).forEach(m => go(m.id, 0)); famParents(id).forEach(p => go(p.id, -1)); famKids(id).forEach(k => go(k.id, 1)); } };
  if (anchor && inT(anchor)) bfs(anchor, 0);
  ids.forEach(id => { if (!gen.has(id)) bfs(id, 0); });
  // the child's own line (ancestors) never folds away
  const line = new Set([anchor]); { const st = [anchor]; while (st.length) famParents(st.pop()).forEach(p => { if (!line.has(p.id) && inT(p.id)) { line.add(p.id); st.push(p.id); } }); }
  // parent units: the parents a child hangs from (two partners, or one); step-parents only if they're the partner of the parent
  const unitOf = new Map(), units = new Map();
  ids.forEach(c => { const ps = famParents(c).filter(p => inT(p.id));
    let core = ps.filter(p => p.kind !== 'step').map(p => p.id), step = false;
    if (core.length === 1) { const st = ps.find(p => p.kind === 'step' && famMates(core[0]).some(m => m.id === p.id)); if (st) { core.push(st.id); step = st.id; } }
    if (!core.length && ps.length) core = ps.slice(0, 2).map(p => p.id);
    if (!core.length) return; core = core.slice(0, 2).sort(); const key = core.join('|');
    if (!units.has(key)) units.set(key, { key, members: core, kids: [] });
    units.get(key).kids.push({ id: c, kind: (ps.find(p => p.id === core[0]) || ps[0]).kind, step }); unitOf.set(c, key); });
  // folded branches: hide descendants of a folded unit (and their partners), except the child's own line
  const hidden = new Set();
  FT.fold.forEach(key => { const u = units.get(key); if (!u) return; const st = u.kids.map(k => k.id).filter(id => !line.has(id));
    while (st.length) { const id = st.pop(); if (hidden.has(id) || line.has(id)) continue; hidden.add(id);
      famKids(id).forEach(k => inT(k.id) && st.push(k.id)); famMates(id).forEach(m => { if (inT(m.id) && !famParents(m.id).some(p => inT(p.id) && !hidden.has(p.id))) st.push(m.id); }); } });
  const vis = ids.filter(id => !hidden.has(id)), visS = new Set(vis);
  // blocks: partners side by side on one generation row (someone with several partners sits in the middle)
  const byGen = new Map(); vis.forEach(id => { const g = gen.get(id); if (!byGen.has(g)) byGen.set(g, []); byGen.get(g).push(id); });
  const rank = new Map(seen.map((id, i) => [id, i])), blockOf = new Map(), blocks = [];
  [...byGen.keys()].sort((a, b) => a - b).forEach(g => {
    const row = byGen.get(g).sort((a, b) => rank.get(a) - rank.get(b)), done = new Set();
    row.forEach(id => { if (done.has(id)) return;
      const comp = [], st = [id]; while (st.length) { const x = st.pop(); if (done.has(x)) continue; done.add(x); comp.push(x); famMates(x).forEach(m => { if (visS.has(m.id) && gen.get(m.id) === g && !done.has(m.id)) st.push(m.id); }); }
      const hub = comp.slice().sort((a, b) => famMates(b).length - famMates(a).length || rank.get(a) - rank.get(b))[0];
      const arr = [hub], placed = new Set([hub]); let right = true;
      const q = [hub]; while (q.length) { const x = q.shift();
        famMates(x).map(m => m.id).filter(m => comp.includes(m) && !placed.has(m)).forEach(m => { placed.add(m); q.push(m);
          const at = arr.indexOf(x); if (x === hub) { if (right) arr.push(m); else arr.unshift(m); right = !right; } else if (at === 0) arr.unshift(m); else arr.push(m); }); }
      comp.forEach(m => { if (!placed.has(m)) arr.push(m); });
      const b = { g, ids: arr, x: 0, w: arr.length * FT_CW + (arr.length - 1) * FT_G1 }; blocks.push(b); arr.forEach(m => blockOf.set(m, b)); }); });
  const gens = [...new Set(blocks.map(b => b.g))].sort((a, b) => a - b), rows = gens.map(g => blocks.filter(b => b.g === g));
  // order: barycentre sweeps on the parents above / children below
  const pos = new Map(), renumber = () => rows.forEach(r => { let i = 0; r.forEach(b => b.ids.forEach(id => pos.set(id, i++))); });
  const sortRow = (r, val) => { const v = new Map(r.map((b, i) => { const xs = b.ids.flatMap(val).filter(x => x != null); return [b, xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null]; }));
    let last = 0; const keyed = r.map((b, i) => { let k = v.get(b); if (k == null) k = last; else last = k; return [b, k, i]; });
    keyed.sort((a, b) => a[1] - b[1] || a[2] - b[2]); r.splice(0, r.length, ...keyed.map(k => k[0])); };
  renumber();
  for (let it = 0; it < 8; it++) {
    for (let i = 1; i < rows.length; i++) { sortRow(rows[i], id => famParents(id).filter(p => visS.has(p.id) && gen.get(p.id) === gens[i - 1]).map(p => pos.get(p.id))); renumber(); }
    for (let i = rows.length - 2; i >= 0; i--) { sortRow(rows[i], id => famKids(id).filter(k => visS.has(k.id) && gen.get(k.id) === gens[i + 1]).map(k => pos.get(k.id))); renumber(); }
  }
  // x: pack, then pull blocks under their parents / over their children, a few rounds
  const X = new Map(), setX = b => b.ids.forEach((id, j) => X.set(id, b.x + j * (FT_CW + FT_G1) + FT_CW / 2));
  rows.forEach(r => { let x = 0; r.forEach(b => { b.x = x; x += b.w + FT_G2; setX(b); }); });
  const unitX = u => { const xs = u.members.filter(m => X.has(m)).map(m => X.get(m)); return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null; };
  const settle = (r, centreOf) => { const want = r.map(b => { const c = centreOf(b); return (c == null ? b.x + b.w / 2 : c) - b.w / 2; });
    ftPlace(want, r.map(b => b.w), FT_G2).forEach((x, i) => { r[i].x = x; setX(r[i]); }); };
  const fromAbove = b => { const cs = b.ids.map(id => unitOf.get(id)).filter(k => k && units.get(k).members.some(m => visS.has(m))).map(k => unitX(units.get(k))).filter(x => x != null);
    if (!cs.length) return null; const own = b.ids.filter(id => unitOf.has(id)).map(id => X.get(id)), mine = own.reduce((s, x) => s + x, 0) / own.length, theirs = cs.reduce((s, x) => s + x, 0) / cs.length;
    return b.x + b.w / 2 + (theirs - mine); };
  const fromBelow = b => { const us = [...units.values()].filter(u => u.members.some(m => b.ids.includes(m))), xs = [];
    us.forEach(u => { const k = u.kids.filter(c => visS.has(c.id)).map(c => X.get(c.id)); if (k.length) xs.push([(Math.min(...k) + Math.max(...k)) / 2, unitX(u)]); });
    if (!xs.length) return null; const d = xs.reduce((s, [kc, ux]) => s + (kc - ux), 0) / xs.length; return b.x + b.w / 2 + d; };
  for (let it = 0; it < 6; it++) {
    for (let i = 1; i < rows.length; i++) settle(rows[i], fromAbove);
    for (let i = rows.length - 2; i >= 0; i--) settle(rows[i], fromBelow);
  }
  for (let i = 1; i < rows.length; i++) settle(rows[i], fromAbove);
  // nodes, units and partner lines
  const g0 = gens[0], walk = famWalk(anchor, tree), Y = id => (gen.get(id) - g0) * FT_ROW;
  const nodes = vis.map(id => ({ id, p: ix.byId.get(id), x: X.get(id) - FT_CW / 2, y: Y(id), cx: X.get(id), steps: walk.get(id)?.steps ?? 7 }));
  const nodeOf = new Map(nodes.map(n => [n.id, n]));
  const mates = []; const seenM = new Set();
  vis.forEach(id => famMates(id).forEach(m => { const k = [id, m.id].sort().join('|'); if (seenM.has(k) || !visS.has(m.id)) return; seenM.add(k);
    const a = nodeOf.get(id), b = nodeOf.get(m.id); if (!a || !b) return; const [l, r] = a.cx < b.cx ? [a, b] : [b, a];
    const adj = a.y === b.y && Math.abs(r.cx - l.cx) < FT_CW + FT_G1 + 2; mates.push({ l, r, kind: m.kind, adj, steps: Math.min(l.steps, r.steps) }); }));
  const uList = [...units.values()].map(u => { const ms = u.members.map(m => nodeOf.get(m)).filter(Boolean); if (!ms.length) return null;
    const kids = u.kids.map(k => ({ ...k, n: nodeOf.get(k.id) })).filter(k => k.n);
    const folded = FT.fold.has(u.key), hiddenN = folded ? u.kids.filter(k => hidden.has(k.id)).length : 0;
    const two = ms.length === 2 && ms[0].y === ms[1].y;
    const sx = two ? (ms[0].cx + ms[1].cx) / 2 : ms[0].cx, sy = two ? ms[0].y + FT_CH / 2 : ms[0].y + FT_CH;
    return { key: u.key, ms, kids, sx, sy, by: Math.max(...ms.map(m => m.y)) + FT_CH + (FT_ROW - FT_CH) / 2, folded, hiddenN, onLine: u.kids.some(k => line.has(k.id)),
      steps: Math.min(...ms.map(m => m.steps)) }; }).filter(Boolean);
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  return { nodes, units: uList, mates, nodeOf, bounds: { x0: Math.min(...xs) - 40, y0: Math.min(...ys) - 40, x1: Math.max(...xs) + FT_CW + 40, y1: Math.max(...ys) + FT_CH + 60 } };
}

/* ── drawing ──────────────────────────────────────────────────────── */
const ftShade = s => Math.max(0, Math.min(6, s));
const ftFill = s => `color-mix(in srgb, var(--tc) ${FT_FILL[ftShade(s)]}%, var(--panel))`;
const ftLine = s => `color-mix(in srgb, var(--tc) ${FT_LINE[ftShade(s)]}%, var(--panel))`;
function ftSplit(p){ const n = famName(p), m = n.match(/^(.*?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [n, '']; }
const ftCut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const ftYear = v => (String(v || '').match(/\d{4}/) || [''])[0];
function ftCard(n, anchor){
  const p = n.p, unk = famUnknown(p), [main, nick] = ftSplit(p), by = ftYear(p.born), dy = ftYear(p.died), dead = !!String(p.died || '').trim();
  const sub = unk ? ftCut(p.note || '', 20) : [nick && `“${nick}”`, by ? (dead ? `${by}–${dy || '✝'}` : by) : dead && dy ? `✝ ${dy}` : ''].filter(Boolean).join(' · ');
  const kinds = famParents(p.id).filter(x => famInTree(famP(x.id), FT.tree) && x.kind !== 'bio' && x.kind !== 'step').map(x => x.kind);
  const badge = kinds[0] ? famKindName(kinds[0]) : '';
  const ini = unk ? '?' : main.split(/[\s-]+/).map(w => w[0]).join('').slice(0, 2);
  const isA = p.id === anchor, sel = p.id === FT.sel;
  return `<g class="ftn${unk ? ' unk' : ''}${isA ? ' anc' : ''}${sel ? ' sel' : ''}" data-pid="${esc(p.id)}" transform="translate(${n.x},${n.y})">
    ${isA ? `<rect class="ring" x="-5" y="-5" width="${FT_CW + 10}" height="${FT_CH + 10}" rx="18"/>` : ''}
    <rect class="card" width="${FT_CW}" height="${FT_CH}" rx="13" style="fill:${ftFill(n.steps)};stroke:${ftLine(n.steps)}"/>
    <text class="nm" x="${FT_CW / 2}" y="${sub ? 25 : 34}">${dead ? '✝ ' : ''}${esc(ftCut(unk ? '?' : main, dead ? 12 : 14))}</text>
    ${sub ? `<text class="sb" x="${FT_CW / 2}" y="43">${esc(ftCut(sub, 20))}</text>` : ''}
    <text class="ini" x="${FT_CW / 2}" y="40">${esc(ini)}</text>
    ${badge ? `<g class="bdg" transform="translate(${FT_CW - 8},-7)"><rect x="${-badge.length * 6.2 - 10}" width="${badge.length * 6.2 + 12}" height="17" rx="8.5"/><text x="${-badge.length * 3.1 - 4}" y="12.5">${esc(badge)}</text></g>` : ''}
  </g>`;
}
function ftSVG(lay, anchor){
  let e = '';
  lay.mates.forEach(m => { const y = m.l.y + FT_CH / 2, dash = /divorced|separated/.test(m.kind) ? ' stroke-dasharray="6 5"' : '', c = ftLine(m.steps);
    e += m.adj ? `<line class="ml" x1="${m.l.x + FT_CW}" y1="${y}" x2="${m.r.x}" y2="${y}" style="stroke:${c}"${dash}/>`
      : `<path class="ml" d="M${m.l.cx},${m.l.y} C${m.l.cx},${m.l.y - 34} ${m.r.cx},${m.r.y - 34} ${m.r.cx},${m.r.y}" style="stroke:${c}" fill="none"${dash}/>`;
    if (m.kind === 'engaged' && m.adj) e += `<circle class="ring2" cx="${(m.l.x + FT_CW + m.r.x) / 2}" cy="${y}" r="4" style="stroke:${c}"/>`; });
  let tog = '';
  lay.units.forEach(u => { const c = ftLine(u.steps), kids = u.kids;
    if (kids.length) {
      const xs = kids.map(k => k.n.cx), lo = Math.min(u.sx, ...xs), hi = Math.max(u.sx, ...xs);
      e += `<path class="ul" d="M${u.sx},${u.sy} V${u.by} M${lo},${u.by} H${hi}" style="stroke:${c}"/>`;
      kids.forEach(k => { const st = k.step ? ' stroke-dasharray="2 5"' : k.kind === 'foster' || k.kind === 'adoptive' ? ' stroke-dasharray="7 4"' : '';
        e += `<path class="ul" d="M${k.n.cx},${u.by} V${k.n.y}" style="stroke:${ftLine(k.n.steps)}"${st}/>`; }); }
    if ((kids.length || u.folded) && !u.onLine) tog += `<g class="ftfold" data-fold="${esc(u.key)}" transform="translate(${u.sx},${u.by})"><circle r="11"/><text y="4">${u.folded ? '+' + u.hiddenN : '−'}</text></g>`;
  });
  return `<g class="rest"><g class="edges">${e}</g><g class="nodes">${lay.nodes.filter(n => n.id !== anchor).map(n => ftCard(n, anchor)).join('')}</g><g class="folds">${tog}</g></g>`
    + `<g class="pinl">${lay.nodes.filter(n => n.id === anchor).map(n => ftCard(n, anchor)).join('')}</g>`;
}

/* ── the view ─────────────────────────────────────────────────────── */
const ftTreeName = t => t === 'birth' ? L('Birth family', 'Famille biologique') : L('Our family', 'Notre famille');
function renderFamily(){
  const root = $('#famRoot'); if (!root) return;
  const anchor = famAnchor(), ap = famP(anchor);
  if (!ap) { root.innerHTML = ftEmpty(); return; }
  const n = t => famLive().people.filter(p => famInTree(p, t)).length;
  root.innerHTML = `<div class="fam fam-${FT.tree}" id="famBox">
    <div class="famseg" id="famSeg" data-noswipe role="tablist">
      <i class="famthumb" aria-hidden="true"></i>
      ${FAM_TREES.map(t => `<button type="button" role="tab" data-tree="${t}" class="${t}${FT.tree === t ? ' on' : ''}" aria-selected="${FT.tree === t}">${t === 'birth' ? '🌱' : '🌳'} ${esc(ftTreeName(t))}<small>${n(t)}</small></button>`).join('')}
    </div>
    <div class="famtools">
      <div class="famtg" role="group"><button type="button" data-fmode="tree" class="${FT.mode === 'tree' ? 'on' : ''}">🌳 ${L('Tree', 'Arbre')}</button><button type="button" data-fmode="list" class="${FT.mode === 'list' ? 'on' : ''}">☰ ${L('List', 'Liste')}</button></div>
      <span class="grow"></span>
      <button type="button" class="btn sm" data-fact="import">⤓ ${L('Import', 'Importer')}</button>
      <button type="button" class="btn sm" data-fact="export" title="${esc(L('Download the trees as JSON', 'Télécharger les arbres en JSON'))}">⤒</button>
    </div>
    <div class="famstat" id="famStat"></div>
    ${FT.mode === 'list' ? `<div class="famlist" id="famList">${ftList(anchor)}</div>` : `<div class="famstage" id="famStage" data-noswipe>
      <div class="famlayer" id="famLayer"></div>
      <svg class="fammini" id="famMini" aria-hidden="true"></svg>
      <button type="button" class="famhome" id="famHome">⌖ ${esc(famName(ap))}</button>
      ${ftStartHTML()}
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
function ftVT(){ return FT.vt[FT.tree] || (FT.vt[FT.tree] = null); }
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
  const anchor = famAnchor(); FT.lay = ftLayout(FT.tree, anchor);
  layer.innerHTML = `<svg class="famsvg" id="famSvg" width="100%" height="100%"><g id="famG">${ftSVG(FT.lay, anchor)}</g></svg>`;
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
        <b>${esc(famName(p))}${famUnknown(p) && p.note ? ` <i>${esc(p.note)}</i>` : ''}</b><span>${esc(famRelation(p.id, anchor))}${ftYear(p.born) ? ' · ' + ftYear(p.born) : ''}${String(p.died || '').trim() ? ' · ✝' : ''}</span></button>`).join('')}`; }).join('')}`;
}

/* ── the selected person: a bottom panel with what they are to the child, and the edit actions ── */
function ftSheet(){
  const el = $('#famSheet'); if (!el) return; const p = FT.sel && famP(FT.sel);
  if (!p) { el.classList.remove('on'); el.innerHTML = ''; return; }
  const anchor = famAnchor(), [main, nick] = ftSplit(p), born = String(p.born || ''), died = String(p.died || '');
  const facts = [famRelation(p.id, anchor), born && L(`born ${born}`, `né·e ${born}`), died && (died === '✝' ? L('deceased', 'décédé·e') : L(`died ${died}`, `décédé·e ${died}`)), p.side].filter(Boolean);
  el.innerHTML = `<div class="fsh-h"><div><b>${esc(famUnknown(p) ? '?' : main)}${nick ? ` <small>“${esc(nick)}”</small>` : ''}</b><span>${esc(facts.join(' · '))}</span>${p.note ? `<em>${esc(p.note)}</em>` : ''}</div>
      <button type="button" class="btn icon ghost" data-fact="unsel" aria-label="${esc(L('Close', 'Fermer'))}">✕</button></div>
    <div class="fsh-b">
      <button type="button" data-fadd="parent">＋ ${L('Parent', 'Parent')}</button><button type="button" data-fadd="partner">＋ ${L('Partner', 'Conjoint')}</button>
      <button type="button" data-fadd="child">＋ ${L('Child', 'Enfant')}</button><button type="button" data-fadd="sibling">＋ ${L('Sibling', 'Frère/sœur')}</button>
      <button type="button" data-fact="edit">✏️ ${L('Edit', 'Modifier')}</button>
    </div>`;
  el.classList.add('on');
}

/* ── edit / add form ──────────────────────────────────────────────── */
function ftModal(){
  let m = $('#mFam'); if (m) return m;
  m = document.createElement('div'); m.className = 'modal'; m.id = 'mFam'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.dataset.noi18n = '';
  m.innerHTML = `<div class="box"><div class="mhead"><h3 id="fmTitle"></h3><span class="grow"></span><button class="btn icon ghost" data-close>✕</button></div><div class="mpane" id="fmBody"></div></div>`;
  document.body.appendChild(m); return m;
}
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
    <label class="field">${L('Note (private)', 'Note (privée)')}<input id="fmNote" value="${esc(p.note || '')}" placeholder="${esc(L('e.g. Leon’s father', 'p. ex. le père de Léon'))}"></label>`;
}
function ftReadPerson(){
  const dead = $('#fmDead').checked, sx = $('#fmBody [data-sexseg] .on')?.dataset.sex || '';
  return { name: $('#fmName').value.trim() || '?', sex: sx, born: $('#fmBorn').value.trim(), order: $('#fmOrder').value ? Number($('#fmOrder').value) : '',
    died: dead ? ($('#fmDied').value.trim() || '✝') : '', note: $('#fmNote').value.trim() };
}
let FM = null;   // what the form is doing: { mode: 'edit' | 'add', rel, of }
function ftOpenAdd(rel, of){
  const p = famP(of); if (!p) return; FM = { mode: 'add', rel, of }; ftModal();
  const nm = famName(p), mates = famMates(of).filter(m => famInTree(famP(m.id), FT.tree)), pars = famParents(of).filter(x => famInTree(famP(x.id), FT.tree) && x.kind !== 'step');
  const T = { parent: L(`Add a parent of ${nm}`, `Ajouter un parent de ${nm}`), partner: L(`Add a partner of ${nm}`, `Ajouter un·e conjoint·e de ${nm}`),
    child: L(`Add a child of ${nm}`, `Ajouter un enfant de ${nm}`), sibling: L(`Add a brother or sister of ${nm}`, `Ajouter un frère ou une sœur de ${nm}`) };
  $('#fmTitle').textContent = T[rel];
  let extra = '';
  if (rel === 'parent') extra = `<label class="field">${L('Kind', 'Type')}<select id="fmKind">${ftOpt(FAM_PKIND, FT.tree === 'birth' || p.tree !== 'both' ? 'bio' : 'foster')}</select></label>`;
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
  $('#fmBody').innerHTML = (p.tree === 'both' ? `<p class="hint">${L('This is your child, at the centre of both trees. Leave the name as “(your child)” to always show the name from Settings.', 'C’est votre enfant, au centre des deux arbres. Laissez « (your child) » pour toujours afficher le nom des Réglages.')}</p>` : '')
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
    const sx = t.closest('[data-sexseg] button, [data-tseg] button'); if (sx) { sx.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sx)); return; }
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
    famPutPerson({ id, tree: FT.tree, name: '?', sex: sp.dataset.fstartp, note: '' }); famPutLink({ a: id, b: a, type: 'parent', kind: FT.tree === 'birth' ? 'bio' : 'foster' }); famSave();
    FT.sel = id; renderFamily(); ftOpenEdit(id); snack(esc(L('Added', 'Ajouté')), { undo: () => { famRestore(snap); FT.sel = null; renderFamily(); } }); return; }
  const add = t.closest('[data-fadd]'); if (add && FT.sel) return ftOpenAdd(add.dataset.fadd, FT.sel);
  const act = t.closest('[data-fact]'); if (!act) return;
  const a = act.dataset.fact;
  if (a === 'edit' && FT.sel) ftOpenEdit(FT.sel);
  else if (a === 'unsel') { FT.sel = null; ftSheet(); $$('#famSvg .ftn.sel').forEach(n => n.classList.remove('sel')); }
  else if (a === 'import') ftOpenImport();
  else if (a === 'export') { const blob = new Blob([famExport()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'family-trees.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  else if (a === 'retry') { FAM_ERR = ''; famPush(); famStatusPaint(); }
  else if (a === 'start') { famPutPerson({ id: famNewId('child'), tree: 'both', name: '(your child)' }); famSave(); renderFamily(); }
});
document.addEventListener('input', e => { if (e.target.id === 'famQ') { FT.q = e.target.value; const pos = e.target.selectionStart; $('#famList').innerHTML = ftList(famAnchor()); const q = $('#famQ'); q.focus(); q.setSelectionRange(pos, pos); } });
{ const base = renderFamily; renderFamily = function(){ base(); ftWireStage(); ftWireSeg(); }; }
addEventListener('resize', () => { if (VIEW === 'family') { ftThumb(false); ftSize(); } });
