/* ═══════════════════════════════════════════════════════════════════
   V8 · FAMILY TREES — data: people and links, sync to the Sheet, relations, import
   Two trees (“ours” and “birth”) share one person: the child (tree: 'both').
   Nothing here is ever sent to viewer keys or put in reports.
   ═══════════════════════════════════════════════════════════════════ */
const LS_FAMILY = 'bld.family.v1';
const FAM_TREES = ['ours', 'birth'];
const FAM_PKIND = ['bio', 'adoptive', 'foster', 'guardian', 'step', 'unknown'];   // V19: guardian (raised by a grandparent, aunt, kinship placement)
const FAM_CONTACT = ['in touch', 'no contact', 'unknown'];   // V19: birth-family contact status (family-only, never printed)
const FAM_CKIND = ['married', 'together', 'engaged', 'divorced', 'separated', 'widowed'];
/** { people:[], links:[], dirty:{ 'p:id' | 'l:key': 1 }, anchor } — people and links keep tombstones (del) so sync never resurrects them. */
let FAM = (() => { const f = lsGet(LS_FAMILY, null) || {}; return { people: f.people || [], links: f.links || [], dirty: f.dirty || {}, anchor: f.anchor || null }; })();
let FAM_IX = null;   // cached indexes, rebuilt on change

const famKey = l => l.type === 'partner' ? [l.a, l.b].sort().join('|') + '|partner' : `${l.a}|${l.b}|${l.type}`;
const famNorm = l => { if (l.type === 'partner' && l.a > l.b) { const t = l.a; l.a = l.b; l.b = t; } return l; };
const famLive = () => ({ people: FAM.people.filter(p => !p.del), links: FAM.links.filter(l => !l.del) });
function famIndex(){
  if (FAM_IX) return FAM_IX;
  const { people, links } = famLive(), byId = new Map(people.map(p => [p.id, p]));
  const par = new Map(), kids = new Map(), mates = new Map(), add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  links.forEach(l => { if (!byId.has(l.a) || !byId.has(l.b)) return;
    if (l.type === 'parent') { add(par, l.b, { id: l.a, kind: l.kind || 'bio', l }); add(kids, l.a, { id: l.b, kind: l.kind || 'bio', l }); }
    else if (l.type === 'partner') { add(mates, l.a, { id: l.b, kind: l.kind || 'married', l }); add(mates, l.b, { id: l.a, kind: l.kind || 'married', l }); } });
  return FAM_IX = { byId, par, kids, mates, people, links };
}
const famP = id => famIndex().byId.get(id);
const famParents = id => famIndex().par.get(id) || [];
const famKids = id => famIndex().kids.get(id) || [];
const famMates = id => famIndex().mates.get(id) || [];
const famInTree = (p, t) => p && (p.tree === t || p.tree === 'both');
/** The child the trees are centred on: the person shared by both trees, else the saved anchor, else the first person. */
function famAnchor(){
  const ix = famIndex(); const both = ix.people.find(p => p.tree === 'both');
  return (both && both.id) || (FAM.anchor && ix.byId.has(FAM.anchor) && FAM.anchor) || ix.people[0]?.id || null;
}
/** What a person is called on screen: “(your child)” style placeholders on the child show the app's child name. */
const famName = p => { if (!p) return ''; const n = String(p.name || '').trim();
  if (p.tree === 'both' && (!n || /^\(.*\)$/.test(n))) return kidName(kidIdx());
  return n || '?'; };
const famUnknown = p => !String(p?.name || '').trim() || String(p.name).trim() === '?';

/* ── changes ── */
function famTouch(rec, kind){ FAM_IX = null; rec.at = Date.now(); FAM.dirty[(kind === 'l' ? 'l:' + famKey(rec) : 'p:' + rec.id)] = 1; }
function famSave(){ FAM_IX = null; lsSet(LS_FAMILY, FAM); famPushSoon(); }
function famNewId(name){
  const base = (String(name || 'p').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'p');
  let id = base, i = 2; const taken = new Set(FAM.people.map(p => p.id)); while (taken.has(id)) id = base + i++; return id;
}
function famPutPerson(p){
  const cur = FAM.people.find(x => x.id === p.id);
  if (cur) Object.assign(cur, p, { del: false }); else FAM.people.push(p = { ...p, del: false });
  famTouch(cur || p, 'p'); return cur || p;
}
function famPutLink(l){
  l = famNorm({ kind: '', start: '', end: '', note: '', ...l }); const k = famKey(l), cur = FAM.links.find(x => famKey(x) === k);
  if (cur) Object.assign(cur, l, { del: false }); else FAM.links.push(l = { ...l, del: false });
  famTouch(cur || l, 'l'); return cur || l;
}
function famDropLink(l){ const k = famKey(l), cur = FAM.links.find(x => famKey(x) === k); if (cur) { cur.del = true; famTouch(cur, 'l'); } }
function famDropPerson(id){
  const p = FAM.people.find(x => x.id === id); if (!p) return;
  p.del = true; famTouch(p, 'p');
  FAM.links.filter(l => !l.del && (l.a === id || l.b === id)).forEach(l => { l.del = true; famTouch(l, 'l'); });
}
/** Snapshot of the records an edit will touch, so Undo can put them back. */
function famSnap(){ return JSON.stringify({ people: FAM.people, links: FAM.links, anchor: FAM.anchor }); }
function famRestore(snap){
  const s = JSON.parse(snap), now = Date.now();
  const diff = (cur, old, key, tag) => { const om = new Map(old.map(r => [key(r), r])), cm = new Map(cur.map(r => [key(r), r]));
    cm.forEach((r, k) => { const o = om.get(k); if (!o) { r.del = true; } else if (JSON.stringify({ ...o, at: 0 }) !== JSON.stringify({ ...r, at: 0 })) Object.assign(r, o); else return; r.at = now; FAM.dirty[tag + k] = 1; });
    om.forEach((o, k) => { if (!cm.has(k)) { cur.push({ ...o, at: now }); FAM.dirty[tag + k] = 1; } }); };
  diff(FAM.people, s.people, r => r.id, 'p:'); diff(FAM.links, s.links, famKey, 'l:');
  FAM.anchor = s.anchor; famSave();
}

/* ── sync with the Sheet (script v1.12+): push what changed, merge back by key (newer wins) ── */
const famCanSync = () => DATA?.source === 'live' && S.endpoint && !viewOnly() && SCRIPT_SEEN && cmpVer(SCRIPT_SEEN, '1.12') >= 0;
let FAM_T = null, FAM_BUSY = false, FAM_SYNCED = 0, FAM_ERR = '';
function famPushSoon(){ clearTimeout(FAM_T); if (famCanSync()) FAM_T = setTimeout(famPush, 1200); }
async function famPush(){
  if (!famCanSync() || FAM_BUSY) return; const keys = Object.keys(FAM.dirty); if (!keys.length) return;
  FAM_BUSY = true; const want = new Set(keys);
  try {
    const people = FAM.people.filter(p => want.has('p:' + p.id)), links = FAM.links.filter(l => want.has('l:' + famKey(l)));
    const j = await cfgPost({ action: 'family', people, links });
    keys.forEach(k => { if (FAM.dirty[k] === 1) delete FAM.dirty[k]; });
    famMerge(j.family); FAM_SYNCED = Date.now(); FAM_ERR = '';
  } catch (err) { FAM_ERR = String(err.message || err); }
  FAM_BUSY = false; lsSet(LS_FAMILY, FAM); if (VIEW === 'family' && typeof famStatusPaint === 'function') famStatusPaint();
}
/** Merge the Sheet's copy into ours: per person id / link key, the newer edit wins. */
function famMerge(remote){
  if (!remote) return false; let changed = false;
  const fix = r => ({ ...r, at: Number(r.at) || 0, del: r.del === true || r.del === '1' || r.del === 'TRUE', order: r.order === '' || r.order == null ? '' : Number(r.order) || r.order });
  const mergeIn = (list, inc, key) => { const m = new Map(list.map(r => [key(r), r]));
    (inc || []).map(fix).forEach(r => { const k = key(r), cur = m.get(k);
      if (!cur) { list.push(r); m.set(k, r); changed = true; }
      else if (r.at > (cur.at || 0)) { Object.assign(cur, r); changed = true; } }); };
  mergeIn(FAM.people, remote.people, r => r.id); mergeIn(FAM.links, (remote.links || []).map(famNorm), famKey);
  if (changed) { FAM_IX = null; famRemap(); lsSet(LS_FAMILY, FAM); }
  return changed;
}
/** Called with every load from the Sheet. */
function famFromServer(fam){ const ch = famMerge(fam); FAM_SYNCED = Date.now(); if (Object.keys(FAM.dirty).length) famPushSoon(); return ch; }

/* ── relations ── */
/** Breadth-first walk from a person: steps (parent / child / partner = 1) and the path as letters U(p) D(own) P(artner). */
function famWalk(from, tree){
  const ix = famIndex(), out = new Map([[from, { steps: 0, path: '' }]]), q = [from];
  while (q.length) { const id = q.shift(), cur = out.get(id);
    const go = (to, c) => { const p = ix.byId.get(to); if (!p || out.has(to) || (tree && !famInTree(p, tree))) return; out.set(to, { steps: cur.steps + 1, path: cur.path + c, via: id }); q.push(to); };
    famParents(id).forEach(x => go(x.id, 'U')); famKids(id).forEach(x => go(x.id, 'D')); famMates(id).forEach(x => go(x.id, 'P')); }
  return out;
}
/** Siblings of a person, each tagged full / half / step. */
function famSiblings(id){
  const mine = famParents(id).filter(x => !FAM_SIDE.includes(x.kind)).map(x => x.id), out = new Map();
  mine.forEach(pid => famKids(pid).forEach(k => { if (k.id === id || FAM_SIDE.includes(k.kind)) return;
    const theirs = famParents(k.id).filter(x => !FAM_SIDE.includes(x.kind)).map(x => x.id), shared = theirs.filter(x => mine.includes(x)).length;
    out.set(k.id, shared >= 2 || (shared === 1 && mine.length === 1 && theirs.length === 1) ? 'full' : 'half'); }));
  mine.forEach(pid => famMates(pid).forEach(m => famKids(m.id).forEach(k => { if (k.id !== id && !out.has(k.id) && !FAM_SIDE.includes(k.kind)) out.set(k.id, 'step'); })));
  return out;
}
/** A plain-language label for how `id` is related to `to` (e.g. “Aunt”, “Cousin”, “Grandfather”), from `to`'s point of view. */
function famRelation(id, to){
  if (id === to) return L('Centre of the tree', 'Centre de l’arbre');
  const w = famWalk(to).get(id); if (!w) return L('Not connected yet', 'Pas encore relié');
  const p = famP(id), sx = p?.sex, g = (f, m, n) => sx === 'F' ? f : sx === 'M' ? m : n;
  const kindOf = () => { const pr = famParents(to).find(x => x.id === id); return pr && pr.kind !== 'bio' ? pr.kind : ''; };
  const K = {
    U:  () => { const k = kindOf(); const base = g(L('Mother', 'Mère'), L('Father', 'Père'), L('Parent', 'Parent'));
          return k === 'step' ? g(L('Stepmother', 'Belle-mère'), L('Stepfather', 'Beau-père'), L('Step-parent', 'Beau-parent')) : k ? `${base} (${famKindName(k)})` : base; },
    D:  () => g(L('Daughter', 'Fille'), L('Son', 'Fils'), L('Child', 'Enfant')),
    P:  () => g(L('Partner', 'Conjointe'), L('Partner', 'Conjoint'), L('Partner', 'Conjoint·e')),
    UD: () => { const t = famSiblings(to).get(id);
          return t === 'half' ? g(L('Half-sister', 'Demi-sœur'), L('Half-brother', 'Demi-frère'), L('Half-sibling', 'Demi-frère ou demi-sœur'))
            : t === 'step' ? g(L('Stepsister', 'Quasi-sœur'), L('Stepbrother', 'Quasi-frère'), L('Step-sibling', 'Quasi-frère ou quasi-sœur'))
            : g(L('Sister', 'Sœur'), L('Brother', 'Frère'), L('Sibling', 'Frère ou sœur')); },
    UP: () => g(L('Stepmother', 'Belle-mère'), L('Stepfather', 'Beau-père'), L('Step-parent', 'Beau-parent')),
    PD: () => g(L('Stepdaughter', 'Belle-fille'), L('Stepson', 'Beau-fils'), L('Stepchild', 'Bel-enfant')),
    UU: () => g(L('Grandmother', 'Grand-mère'), L('Grandfather', 'Grand-père'), L('Grandparent', 'Grand-parent')),
    UUU: () => g(L('Great-grandmother', 'Arrière-grand-mère'), L('Great-grandfather', 'Arrière-grand-père'), L('Great-grandparent', 'Arrière-grand-parent')),
    DD: () => g(L('Granddaughter', 'Petite-fille'), L('Grandson', 'Petit-fils'), L('Grandchild', 'Petit-enfant')),
    UUD: () => g(L('Aunt', 'Tante'), L('Uncle', 'Oncle'), L('Aunt or uncle', 'Tante ou oncle')),
    UUDP: () => g(L('Aunt (by marriage)', 'Tante (par alliance)'), L('Uncle (by marriage)', 'Oncle (par alliance)'), L('Aunt or uncle by marriage', 'Tante ou oncle par alliance')),
    UUUD: () => g(L('Great-aunt', 'Grand-tante'), L('Great-uncle', 'Grand-oncle'), L('Great-aunt or uncle', 'Grand-tante ou grand-oncle')),
    UUUDP: () => L('Great-aunt or uncle by marriage', 'Grand-tante ou grand-oncle par alliance'),
    UDD: () => g(L('Niece', 'Nièce'), L('Nephew', 'Neveu'), L('Niece or nephew', 'Nièce ou neveu')),
    UUDD: () => g(L('Cousin', 'Cousine'), L('Cousin', 'Cousin'), L('Cousin', 'Cousin·e')),
    UUDDP: () => L('Cousin’s partner', 'Conjoint·e de cousin·e'),
    UUDDD: () => L('Cousin’s child', 'Enfant de cousin·e'),
    UUUDD: () => L('Parent’s cousin', 'Cousin·e d’un parent'),
    UUUDDD: () => L('Second cousin', 'Petit-cousin·e'),
    PU: () => g(L('Mother-in-law', 'Belle-mère'), L('Father-in-law', 'Beau-père'), L('Parent-in-law', 'Beau-parent')),
    PUD: () => g(L('Sister-in-law', 'Belle-sœur'), L('Brother-in-law', 'Beau-frère'), L('Sibling-in-law', 'Beau-frère/belle-sœur')),
    UDP: () => g(L('Sister-in-law', 'Belle-sœur'), L('Brother-in-law', 'Beau-frère'), L('Sibling-in-law', 'Beau-frère/belle-sœur')),
    DP: () => g(L('Daughter-in-law', 'Belle-fille'), L('Son-in-law', 'Gendre'), L('Child’s partner', 'Conjoint·e d’un enfant')),
    UDDP: () => L('Niece or nephew’s partner', 'Conjoint·e de nièce/neveu'),
    UDDD: () => L('Grand-niece or nephew', 'Petite-nièce ou petit-neveu'),
  };
  const f = K[w.path]; if (f) return f();
  return L(`Family · ${w.steps} steps`, `Famille · ${w.steps} liens`);
}
const famKindName = k => ({ bio: L('birth', 'biologique'), adoptive: L('adoptive', 'adoptif'), foster: L('foster', 'd’accueil'), step: L('step', 'par alliance'), unknown: L('unknown', 'inconnu'), guardian: L('guardian', 'tuteur·rice'),
  married: L('married', 'marié·e·s'), together: L('together', 'en couple'), engaged: L('engaged', 'fiancé·e·s'), divorced: L('divorced', 'divorcé·e·s'), separated: L('separated', 'séparé·e·s'), widowed: L('widowed', 'veuf·ve') })[k] || k;

/* ── import / export ── */
/** Parse a pasted JSON or the People and Links tables copied from a spreadsheet (tab-separated, header rows included). */
function famParse(text){
  text = String(text || '').trim(); if (!text) throw new Error(L('Nothing to import', 'Rien à importer'));
  if (/^[{[]/.test(text)) { const j = JSON.parse(text); return { people: j.people || [], links: j.links || [] }; }
  const lines = text.split(/\r?\n/).map(r => r.split('\t').map(c => c.trim())), out = { people: [], links: [] };
  let cols = null, into = null;
  lines.forEach(r => { if (!r.some(Boolean)) return; const low = r.map(c => c.toLowerCase());
    if (low.includes('id') && low.includes('name')) { cols = low; into = out.people; return; }
    if (low[0] === 'a' && low[1] === 'b' && low.includes('type')) { cols = low; into = out.links; return; }
    if (!into) return; const o = {}; cols.forEach((c, i) => { if (c && !/\(auto\)/.test(c)) o[c] = r[i] ?? ''; }); into.push(o); });
  if (!out.people.length && !out.links.length) throw new Error(L('No People or Links table found (copy the header rows too)', 'Aucun tableau People ou Links trouvé (copiez aussi les en-têtes)'));
  return out;
}
/** Check an import: duplicate ids, links to people who aren't there, someone as their own ancestor. */
function famCheck(d){
  const ids = new Set(), dup = [], bad = [];
  d.people.forEach(p => { p.id = String(p.id || '').trim(); if (!p.id) bad.push(L('a person with no id', 'une personne sans id')); else if (ids.has(p.id)) dup.push(p.id); ids.add(p.id); });
  const have = new Set([...ids, ...famLive().people.map(p => p.id)]);
  const dangling = d.links.filter(l => !have.has(String(l.a).trim()) || !have.has(String(l.b).trim())).map(l => `${l.a} → ${l.b}`);
  const parentsOf = new Map(); d.links.filter(l => l.type === 'parent').forEach(l => { if (!parentsOf.has(l.b)) parentsOf.set(l.b, []); parentsOf.get(l.b).push(l.a); });
  const cyc = []; ids.forEach(id => { const seen = new Set(), st = [...(parentsOf.get(id) || [])];
    while (st.length) { const x = st.pop(); if (x === id) { cyc.push(id); break; } if (seen.has(x)) continue; seen.add(x); st.push(...(parentsOf.get(x) || [])); } });
  return { dup, dangling, cyc, bad, ok: !dup.length && !dangling.length && !cyc.length && !bad.length };
}
/** Bring in an import. mode 'replace' clears the trees the import covers first. */
function famImport(d, { mode = 'merge', tree = 'ours' } = {}){
  const trees = new Set(d.people.map(p => p.tree || tree).flatMap(t => t === 'both' ? FAM_TREES : [t]));
  if (mode === 'replace') { famLive().people.filter(p => trees.has(p.tree)).forEach(p => famDropPerson(p.id)); }
  d.people.forEach(p => { const tr = FAM_TREES.includes(p.tree) || p.tree === 'both' ? p.tree : tree;
    let name = String(p.name || '').trim(); if (tr === 'both' && /^\(.*\)$/.test(name) && kidName(kidIdx())) name = kidName(kidIdx());
    famPutPerson({ id: String(p.id).trim(), tree: tr, name, sex: String(p.sex || '').toUpperCase().slice(0, 1), born: String(p.born || ''), died: String(p.died || ''),
      order: p.order === '' || p.order == null ? '' : Number(p.order) || '', side: String(p.side || ''), note: String(p.note || ''), contact: FAM_CONTACT.includes(p.contact) ? p.contact : '' }); });
  d.links.forEach(l => { const type = String(l.type || '').trim(); if (type !== 'parent' && type !== 'partner') return;
    famPutLink({ a: String(l.a).trim(), b: String(l.b).trim(), type, kind: String(l.kind || (type === 'parent' ? 'bio' : 'married')).trim(),
      start: String(l.start ?? l.from ?? ''), end: String(l.end ?? l.to ?? ''), note: String(l.note || ''), was: String(l.was || '') }); });
  famSave(); return { people: d.people.length, links: d.links.length };
}
function famExport(){
  const { people, links } = famLive(), strip = r => { const o = { ...r }; delete o.at; delete o.del; return o; };
  return JSON.stringify({ people: people.map(strip), links: links.map(strip) }, null, 1);
}

/* ═══════════════════════════════════════════════════════════════════
   V19 · FIXING LINKS LATER — say who someone's parents are and the rest follows. Merge two records of one person,
   unknown parents shared by siblings, moving a child to another couple, loose ends. Siblings are never stored.
   ═══════════════════════════════════════════════════════════════════ */
/** Parent kinds that never make brothers and sisters, and that a child doesn't hang from when it has other parents. */
const FAM_SIDE = ['step', 'guardian'];
const famBlank = v => v == null || String(v).trim() === '' || String(v).trim() === '?';
/** The parents a person hangs from: their birth parents if any are known, else adoptive, else foster; a lone one of those
    is joined by their partner when that partner is also a (non-step) parent. Step-parents and guardians are “also raised by”. */
function famCoreParents(id, inT = () => true){
  const rank = k => ({ bio: 0, adoptive: 1, foster: 2, unknown: 3 })[k || 'bio'] ?? 9;
  const main = famParents(id).filter(p => inT(p.id) && !FAM_SIDE.includes(p.kind)); if (!main.length) return [];
  const best = Math.min(...main.map(p => rank(p.kind))), top = main.filter(p => rank(p.kind) === best);
  if (top.length === 1) { const m = main.find(p => p !== top[0] && famMates(top[0].id).some(x => x.id === p.id)); if (m) top.push(m); }
  return top.slice(0, 2).map(p => p.id);
}
/** Is `a` an ancestor of `b` through any parent link? (Picking `a` as `b`'s child would loop.) */
function famIsAncestor(a, b){
  const seen = new Set(), st = [b];
  while (st.length) { const x = st.pop(); for (const p of famParents(x)) { if (p.id === a) return true; if (!seen.has(p.id)) { seen.add(p.id); st.push(p.id); } } }
  return false;
}
/** Generation from the child: parents −1, children +1, partners 0 (null if not connected). */
function famGens(anchor, tree){ const g = new Map(); famWalk(anchor, tree).forEach((w, id) => g.set(id, [...w.path].reduce((n, c) => n + (c === 'D') - (c === 'U'), 0))); return g; }
/** Links that still point at someone who was merged away (e.g. from a phone that synced late) move to the person they became. */
function famRemap(){
  const into = new Map(FAM.people.filter(p => p.del && p.into).map(p => [p.id, p.into])); if (!into.size) return 0;
  const final = id => { let x = id, n = 0; while (into.has(x) && n++ < 20) x = into.get(x); return x; };
  let n = 0;
  FAM.links.filter(l => !l.del && (into.has(l.a) || into.has(l.b))).forEach(l => {
    const a = final(l.a), b = final(l.b); l.del = true; famTouch(l, 'l'); n++;
    if (a === b) return; const nl = famNorm({ type: l.type, kind: l.kind, start: l.start || '', end: l.end || '', note: l.note || '', was: l.was || '', a, b });
    if (!FAM.links.some(x => !x.del && famKey(x) === famKey(nl))) famPutLink(nl); });
  return n;
}
/** What merging `drop` into `keep` would change: fields that differ, and links both have with different kinds. */
function famMergePlan(keep, drop){
  const K = famP(keep), D = famP(drop); if (!K || !D) return null;
  const fields = ['name', 'sex', 'born', 'died', 'order', 'side', 'note', 'contact'].filter(f => !famBlank(K[f]) && !famBlank(D[f]) && String(K[f]).trim() !== String(D[f]).trim()).map(f => ({ f, keep: K[f], drop: D[f] }));
  const links = [], moves = [];
  famLive().links.filter(l => l.a === drop || l.b === drop).forEach(l => {
    const nl = famNorm({ ...l, a: l.a === drop ? keep : l.a, b: l.b === drop ? keep : l.b }); if (nl.a === nl.b) return;
    const cur = famLive().links.find(x => famKey(x) === famKey(nl)), other = nl.a === keep ? nl.b : nl.a;
    if (cur) { if ((cur.kind || '') !== (l.kind || '')) links.push({ k: famKey(nl), other, type: l.type, keep: cur.kind, drop: l.kind }); }
    else moves.push({ other, type: l.type, up: l.type === 'parent' && l.b === drop }); });
  return { fields, links, moves };
}
/** One person, two records: everything `drop` was linked to moves to `keep`; `drop` stays as a tombstone pointing at `keep`. */
function famMergePeople(keep, drop, { fields = {}, kinds = {} } = {}){
  let K = FAM.people.find(p => p.id === keep && !p.del), D = FAM.people.find(p => p.id === drop && !p.del);
  if (!K || !D || keep === drop) return false;
  if (D.tree === 'both') { [K, D] = [D, K]; [keep, drop] = [drop, keep]; }   // the child is never merged away
  FAM.links.filter(l => !l.del && (l.a === drop || l.b === drop)).forEach(l => {
    const a = l.a === drop ? keep : l.a, b = l.b === drop ? keep : l.b; l.del = true; famTouch(l, 'l'); if (a === b) return;
    const nl = famNorm({ type: l.type, kind: l.kind || '', start: l.start || '', end: l.end || '', note: l.note || '', was: l.was || '', a, b }), k = famKey(nl);
    const cur = FAM.links.find(x => !x.del && famKey(x) === k);
    if (cur) { const want = kinds[k]; if (want && want !== cur.kind) { cur.kind = want; famTouch(cur, 'l'); }
      ['start', 'end', 'note'].forEach(f => { if (famBlank(cur[f]) && !famBlank(nl[f])) { cur[f] = nl[f]; famTouch(cur, 'l'); } }); return; }
    famPutLink(nl); });
  ['name', 'sex', 'born', 'died', 'order', 'side', 'note', 'contact'].forEach(f => { K[f] = f in fields ? fields[f] : famBlank(K[f]) && !famBlank(D[f]) ? D[f] : K[f] ?? ''; });
  famTouch(K, 'p'); D.del = true; D.into = keep; famTouch(D, 'p');
  return keep;
}
/** An unknown “?” that's no longer linked to anyone goes away. */
function famDropIfLoose(id){ const p = famP(id); if (p && famUnknown(p) && !famLive().links.some(l => l.a === id || l.b === id)) famDropPerson(id); }
/** Add `par` as a parent of `child` (refuses a loop). */
function famAddParent(par, child, kind = 'bio'){
  if (par === child || famIsAncestor(child, par)) throw new Error(L('That would make someone their own ancestor', 'Cela ferait de quelqu’un son propre ancêtre'));
  return famPutLink({ a: par, b: child, type: 'parent', kind });
}
/** A new unknown parent “?” of `child`. */
function famNewUnknown(tree, child, sex = ''){
  const id = famNewId('unknown'); famPutPerson({ id, tree, name: '?', sex, note: child ? L(`Parent of ${famName(famP(child))}`, `Parent de ${famName(famP(child))}`) : '' }); return id;
}
/** Give `id` the same parents as `other` (kinds included). `only`: just that one parent (half-siblings).
    If `other` has no parents yet, a pair of unknown parents is made for both of them. */
function famSameParentsAs(id, other, { only = null, tree } = {}){
  const t = tree || (famP(other).tree === 'both' ? famP(id).tree : famP(other).tree), inT = x => famInTree(famP(x), t);
  let ps = famParents(other).filter(p => inT(p.id) && !FAM_SIDE.includes(p.kind)).map(p => ({ id: p.id, kind: p.kind || 'bio' }));
  if (!ps.length) ps = [famNewUnknown(t, other), famNewUnknown(t, other)].map(pid => { famPutLink({ a: pid, b: other, type: 'parent', kind: 'bio' }); return { id: pid, kind: 'bio' }; });
  if (only) ps = ps.filter(p => p.id === only);
  famParents(id).filter(p => inT(p.id) && !FAM_SIDE.includes(p.kind) && !ps.some(q => q.id === p.id)).forEach(p => { famDropLink(p.l); famDropIfLoose(p.id); });
  ps.forEach(p => famAddParent(p.id, id, p.kind === 'unknown' ? 'bio' : p.kind));
  return ps.map(p => p.id);
}
/** Hang `child` from exactly these parents (among `par` and their partners): the fix for “the kid is under the wrong marriage”. */
function famMoveChild(child, parents, around){
  const t = famP(around)?.tree === 'both' ? famP(child)?.tree : famP(around)?.tree, cur = famParents(child).filter(p => (!t || t === 'both' || famInTree(famP(p.id), t)) && !FAM_SIDE.includes(p.kind));
  const kind = (cur.find(p => p.id === around) || cur[0])?.kind || 'bio';
  cur.filter(p => !parents.includes(p.id)).forEach(p => { famDropLink(p.l); famDropIfLoose(p.id); });
  parents.forEach(pid => { if (!cur.some(p => p.id === pid)) famAddParent(pid, child, kind); });
}
/** Things that look unfinished in a tree, each with a stable key so it can be dismissed (S.famOk, shared through Config). */
function famLooseEnds(tree){
  const ix = famIndex(), anchor = famAnchor(), inT = id => famInTree(ix.byId.get(id), tree), ok = new Set(S.famOk || []), out = [];
  if (!anchor) return out;
  const ppl = ix.people.filter(p => famInTree(p, tree)), reach = famWalk(anchor, tree);
  const deg = id => famParents(id).filter(x => inT(x.id)).length + famKids(id).filter(x => inT(x.id)).length + famMates(id).filter(x => inT(x.id)).length;
  const seen = new Set();
  ppl.forEach(p => { if (p.id === anchor || reach.has(p.id) || seen.has(p.id)) return;
    if (!deg(p.id)) { seen.add(p.id); out.push({ t: 'float', id: p.id, key: 'float|' + p.id }); return; }
    const grp = [...famWalk(p.id, tree).keys()]; grp.forEach(x => seen.add(x));
    out.push({ t: 'island', id: p.id, ids: grp, key: 'island|' + grp.slice().sort()[0] }); });
  ppl.forEach(c => { const core = famCoreParents(c.id, inT); if (core.length !== 1) return;
    const mates = famMates(core[0]).filter(m => inT(m.id) && !famParents(c.id).some(x => x.id === m.id)).map(m => m.id);
    if (mates.length) out.push({ t: 'cop', id: c.id, par: core[0], mates, key: 'cop|' + c.id }); });
  const norm = p => String(famName(p)).split(/[\s(]/)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), yr = p => +(String(p.born || '').match(/\d{4}/) || [0])[0];
  const linked = (a, b) => famParents(a).some(x => x.id === b) || famKids(a).some(x => x.id === b) || famMates(a).some(x => x.id === b);
  const named = ppl.filter(p => !famUnknown(p) && p.tree !== 'both'), byN = new Map();
  named.forEach(p => { const n = norm(p); if (!byN.has(n)) byN.set(n, []); byN.get(n).push(p); });
  byN.forEach(list => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j];
    if (linked(a.id, b.id) || (yr(a) && yr(b) && Math.abs(yr(a) - yr(b)) > 2)) continue;
    out.push({ t: 'dup', id: a.id, other: b.id, key: 'dup|' + [a.id, b.id].sort().join('|') }); } });
  ppl.forEach(c => { const ps = famParents(c.id).filter(x => inT(x.id) && !FAM_SIDE.includes(x.kind)); if (ps.length < 3) return;   // a “?” beside a named parent
    ps.filter(x => famUnknown(famP(x.id))).forEach(u => ps.filter(x => !famUnknown(famP(x.id)) && (!famP(u.id).sex || !famP(x.id).sex || famP(u.id).sex === famP(x.id).sex))
      .forEach(x => out.push({ t: 'dup', id: u.id, other: x.id, key: 'dup|' + [u.id, x.id].sort().join('|') }))); });
  const keys = new Set(); return out.filter(o => !ok.has(o.key) && !keys.has(o.key) && keys.add(o.key));
}
function famDismiss(key){ S.famOk = [...new Set([...(S.famOk || []), key])].slice(-300); saveSettings(); }
if (famRemap()) lsSet(LS_FAMILY, FAM);   // links a late phone left pointing at a merged-away person
