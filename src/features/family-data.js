/* ═══════════════════════════════════════════════════════════════════
   V8 · FAMILY TREES — data: people and links, sync to the Sheet, relations, import
   Two trees (“ours” and “birth”) share one person: the child (tree: 'both').
   Nothing here is ever sent to viewer keys or put in reports.
   ═══════════════════════════════════════════════════════════════════ */
const LS_FAMILY = 'bld.family.v1';
const FAM_TREES = ['ours', 'birth'];
const FAM_PKIND = ['bio', 'adoptive', 'foster', 'step', 'unknown'];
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
function famTouch(rec, kind){ rec.at = Date.now(); FAM.dirty[(kind === 'l' ? 'l:' + famKey(rec) : 'p:' + rec.id)] = 1; }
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
  if (changed) { FAM_IX = null; lsSet(LS_FAMILY, FAM); }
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
  const mine = famParents(id).filter(x => x.kind !== 'step').map(x => x.id), out = new Map();
  mine.forEach(pid => famKids(pid).forEach(k => { if (k.id === id || k.kind === 'step') return;
    const theirs = famParents(k.id).filter(x => x.kind !== 'step').map(x => x.id), shared = theirs.filter(x => mine.includes(x)).length;
    out.set(k.id, shared >= 2 || (shared === 1 && mine.length === 1 && theirs.length === 1) ? 'full' : 'half'); }));
  mine.forEach(pid => famMates(pid).forEach(m => famKids(m.id).forEach(k => { if (k.id !== id && !out.has(k.id) && k.kind !== 'step') out.set(k.id, 'step'); })));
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
const famKindName = k => ({ bio: L('birth', 'biologique'), adoptive: L('adoptive', 'adoptif'), foster: L('foster', 'd’accueil'), step: L('step', 'par alliance'), unknown: L('unknown', 'inconnu'),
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
      order: p.order === '' || p.order == null ? '' : Number(p.order) || '', side: String(p.side || ''), note: String(p.note || '') }); });
  d.links.forEach(l => { const type = String(l.type || '').trim(); if (type !== 'parent' && type !== 'partner') return;
    famPutLink({ a: String(l.a).trim(), b: String(l.b).trim(), type, kind: String(l.kind || (type === 'parent' ? 'bio' : 'married')).trim(),
      start: String(l.start ?? l.from ?? ''), end: String(l.end ?? l.to ?? ''), note: String(l.note || ''), was: String(l.was || '') }); });
  famSave(); return { people: d.people.length, links: d.links.length };
}
function famExport(){
  const { people, links } = famLive(), strip = r => { const o = { ...r }; delete o.at; delete o.del; return o; };
  return JSON.stringify({ people: people.map(strip), links: links.map(strip) }, null, 1);
}
