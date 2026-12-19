/* ═══════════════════════════════════════════════════════════════════
   V19 · PRINTABLE FAMILY TREE — an illustrated tree drawn as SVG: the child on the trunk, parents on the first fork,
   grandparents higher, each person a leaf with first name and birth year. Two sides: Our family on the front, Birth
   family on the back, the trunk centred on both so the child lines up through the paper when printed double-sided.
   Names and years only: notes, sides, link notes and contact status never print. Same family + options = same picture.
   ═══════════════════════════════════════════════════════════════════ */
const FP_PAPER = { letter: [215.9, 279.4], a4: [210, 297], tabloid: [279.4, 431.8], a3: [297, 420] };
const FP_BASE = { ours: '#7c3aed', birth: '#0d9488' };
function fpOpts(){
  return Object.assign({ trees: 'both', gens: 3, sibs: true, dead: true, unk: false, hide: [], title: '', lang: S.lang === 'fr' ? 'fr' : 'en', paper: 'letter', ink: false }, UI.ftPrint || {});
}
const fpSave = o => { UI.ftPrint = o; saveUI(); };
/** Which trees go on paper: one for a family with one tree, else as picked (both = front and back). */
const fpTrees = o => ftOneTree() ? ['ours'] : o.trees === 'both' ? ['ours', 'birth'] : [o.trees];
function fpHash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function fpRand(seed){ let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fpMix(hex, t){ const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * t)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
const fpR = v => Math.round(v * 100) / 100;
const fpEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One side of the paper as an SVG string. Returns { svg, tight } (tight: names got small or some were bundled). */
function fpSide(tree, o){
  const [W, H] = FP_PAPER[o.paper] || FP_PAPER.letter, cx = W / 2, M = 12, G = Math.max(2, Math.min(4, +o.gens || 3)), T = (en, fr) => o.lang === 'fr' ? fr : en;
  const anchor = famAnchor(), inT = id => famInTree(famP(id), tree), hide = new Set(o.hide || []), base = FP_BASE[tree] || FP_BASE.ours, ink = !!o.ink;
  const ppl = famLive().people.filter(p => famInTree(p, tree));
  const rnd = fpRand(fpHash(tree + '|' + JSON.stringify({ ...o, title: '' }) + '|' + ppl.map(p => p.id + ':' + p.name).join(',')));
  const jit = a => (rnd() - .5) * 2 * a;
  const bark = ink ? '#222' : '#8a5a3b', barkHi = ink ? '#fff' : '#a87650', ribbon = ink ? '#222' : '#e8789b';
  let tight = false, bundled = 0;
  const shown = id => { const p = famP(id); if (!p || hide.has(id)) return false; if (famUnknown(p) && !o.unk) return false; if (String(p.died || '').trim() && !o.dead) return false; return true; };
  const label = id => { const p = famP(id), [main] = ftSplit(p); return famUnknown(p) ? '?' : main; };
  const yearTxt = id => { const p = famP(id), by = ftYear(p.born), dead = !!String(p.died || '').trim(); return [by, dead ? '✝' : ''].filter(Boolean).join(' '); };
  // ── geometry ──
  const yB = H - 30, yF = H * .6, yT = 52, yC = yB - 24;
  const yL = g => yF - 16 - (g - 1) * (yF - 16 - yT) / (G - 1);
  const wC = g => (W - 2 * M) * Math.min(1, .5 + .5 * (g - 1) / Math.max(1, G - 1));
  const leaves = [], twigs = [], branches = [], ribbons = [], boxes = [];
  const overlaps = (x, y, rx, ry) => boxes.some(b => Math.abs(b.x - x) < b.rx + rx + .8 && Math.abs(b.y - y) < b.ry + ry + .8) || x - rx < M - 4 || x + rx > W - M + 4 || y - ry < yT - 14 || y + ry > yB - 2;
  const addLeaf = (id, x, y, rx, kind) => { const ry = rx * (kind === 'child' ? .62 : .6); boxes.push({ x, y, rx, ry }); leaves.push({ id, x, y, rx, ry, kind, show: kind === 'child' || shown(id), rot: kind === 'child' ? 0 : jit(7) }); return { x, y, rx, ry }; };
  const order2 = ids => ids.length === 2 && (famP(ids[0])?.sex === 'F' || famP(ids[1])?.sex === 'M') ? [ids[1], ids[0]] : ids;
  // the child on the trunk
  const child = addLeaf(anchor, cx, yC, 22, 'child');
  // ancestors, level by level: each person's parents take the two halves of their slot
  const placed = new Map([[anchor, { ...child, g: 0, slot: 0 }]]);
  let level = [{ id: anchor, slot: 0, from: { x: cx, y: yF - 2 }, g: 0 }];
  for (let g = 1; g <= G; g++) {
    const next = [], n = 2 ** g, y = yL(g), w = wC(g), sw = w / n, rx = Math.max(6.5, Math.min(17, sw * .42 + (g === 1 ? 4 : 0)));
    if (rx < 8.5) tight = true;
    level.forEach(c => {
      const core = order2(famCoreParents(c.id, inT)).filter(p => !placed.has(p)), up = c.id === anchor ? { x: cx, y: yF } : { x: placed.get(c.id).x, y: placed.get(c.id).y - placed.get(c.id).ry * .6 };
      core.forEach((pid, j) => { const s = core.length === 2 ? c.slot * 2 + j : c.slot * 2 + .5, x = cx + ((s + .5) / n - .5) * w + jit(1.2);
        const L = addLeaf(pid, x, y + jit(2), rx, 'leaf'); placed.set(pid, { ...L, g, slot: s });
        const kind = famParents(c.id).find(q => q.id === pid)?.kind || 'bio';
        branches.push({ a: up, b: { x: L.x, y: L.y + L.ry * .7 }, w: Math.max(1.3, 6.8 * Math.pow(.62, g - 1)), graft: kind !== 'bio' });
        next.push({ id: pid, slot: s, g }); });
      if (core.length === 2 && famMates(core[0]).some(m => m.id === core[1])) { const k = famMates(core[0]).find(m => m.id === core[1]).kind; ribbons.push({ a: placed.get(core[0]), b: placed.get(core[1]), loose: /divorced|separated/.test(k) }); }
      // also raised by (step-parent, guardian, a second set of parents): a grafted twig, the same size, beside the pair
      famParents(c.id).filter(q => inT(q.id) && !placed.has(q.id) && !core.includes(q.id) && !famCoreParents(c.id, inT).includes(q.id)).forEach(q => {
        const from = core.length ? placed.get(core[core.length - 1]) : { x: up.x, y, rx: 0 }, dir = (from.x >= cx ? 1 : -1);
        for (let k = 0; k < 6; k++) { const x = from.x + dir * (from.rx + rx * .9 + 2 + k * 3), yy = y + 6 + k * 2; if (!overlaps(x, yy, rx * .85, rx * .5)) {
          const L = addLeaf(q.id, x, yy, rx * .85, 'graft'); placed.set(q.id, { ...L, g, slot: -1 }); branches.push({ a: up, b: { x: L.x, y: L.y + L.ry * .7 }, w: Math.max(1.3, 6.8 * Math.pow(.62, g - 1)), graft: true }); return; } }
        bundled++; });
    });
    level = next;
  }
  // brothers and sisters, aunts and uncles, cousins: smaller leaves on short twigs, wherever they fit
  const around = (id, at, rx, dirPref, tag) => { const cand = [];
    for (let r = 1; r <= 4; r++) for (let a = 0; a < 10; a++) { const ang = (dirPref > 0 ? 0 : Math.PI) + (a % 2 ? -1 : 1) * Math.ceil(a / 2) * .42, d = at.rx + rx + 2 + (r - 1) * (rx * 2 + 1.2);
      cand.push([at.x + Math.cos(ang) * d, at.y + Math.sin(ang) * d * .75 + 4]); }
    for (const [x, y] of cand) if (!overlaps(x, y, rx, rx * .6)) { const L = addLeaf(id, x, y, rx, tag); twigs.push({ a: { x: at.x + Math.sign(x - at.x) * at.rx * .5, y: at.y + at.ry * .4 }, b: L, w: .9 }); return L; }
    return null; };
  const bundle = (at, n, dir) => { if (n <= 0) return; bundled += n; const x = at.x + dir * (at.rx + 6), y = at.y + at.ry + 4; leaves.push({ id: null, x, y, more: n }); };
  const sibsOf = id => [...famSiblings(id)].filter(([s, t]) => inT(s) && t !== 'step' && !placed.has(s)).map(([s]) => s)
    .sort((a, b) => (String(famP(a).born || '9999') + (famP(a).order || 99)).localeCompare(String(famP(b).born || '9999') + (famP(b).order || 99)));
  if (o.sibs) {
    let over = 0;
    sibsOf(anchor).forEach((s, i) => { const left = i % 2 === 0, k = Math.floor(i / 2), y = yF + 22 + k * 15, x = cx + (left ? -1 : 1) * (22 + (k % 2) * 6);
      if (i >= 10 || overlaps(x, y, 9, 5.4)) { over++; return; }
      const L = addLeaf(s, x, y, 9, 'sib'); placed.set(s, L); twigs.push({ a: { x: cx + (left ? -4 : 4), y: y + 3 }, b: L, w: 1.4 }); });
    bundle(child, over, 1);
    [...placed.entries()].filter(([, v]) => v.g >= 1).sort((a, b) => a[1].g - b[1].g).forEach(([pid, at]) => {
      const dir = at.x >= cx ? 1 : -1, rx = Math.max(5.5, at.rx * .62), list = sibsOf(pid); let miss = 0;
      list.forEach(s => { if (placed.has(s)) return; const L = around(s, at, rx, dir, 'aunt'); if (!L) { miss++; return; } placed.set(s, { ...L, g: at.g });
        if (at.g === 1) { let m2 = 0; famKids(s).filter(k => inT(k.id) && !placed.has(k.id) && !FAM_SIDE.includes(k.kind)).forEach(k => { const L2 = around(k.id, L, Math.max(4.6, rx * .8), dir, 'cousin'); if (L2) placed.set(k.id, { ...L2, g: 0 }); else m2++; }); if (m2) bundle(L, m2, dir); } });
      if (miss) bundle(at, miss, dir); });
  }
  if (bundled) tight = true;
  // ── drawing ──
  const fill = kind => ink ? '#fff' : fpMix(base, { child: 0, leaf: .55, graft: .62, sib: .45, aunt: .68, cousin: .76 }[kind] ?? .6);
  const stroke = kind => ink ? '#222' : fpMix(base, kind === 'child' ? 0 : .15);
  const leafPath = (rx, ry) => `M${-rx},0 C${-rx * .55},${-ry * 1.25} ${rx * .55},${-ry * 1.25} ${rx},0 C${rx * .55},${ry * 1.25} ${-rx * .55},${ry * 1.25} ${-rx},0Z`;
  const curve = (a, b, j = 2.2) => { const my = (a.y + b.y) / 2; return `M${fpR(a.x)},${fpR(a.y)} C${fpR(a.x + jit(j))},${fpR(my + jit(j))} ${fpR(b.x + jit(j))},${fpR(my + (b.y - my) * .2 + jit(j))} ${fpR(b.x)},${fpR(b.y)}`; };
  const strokeTw = (d, w, graft) => ink ? `<path d="${d}" stroke="#222" stroke-width="${fpR(w)}" fill="none" stroke-linecap="round"${graft ? ' stroke-dasharray="1.6 2.2"' : ''}/>${!graft && w > 1.6 ? `<path d="${d}" stroke="#fff" stroke-width="${fpR(w - .8)}" fill="none" stroke-linecap="round"/>` : ''}`
    : `<path d="${d}" stroke="${bark}" stroke-width="${fpR(w)}" fill="none" stroke-linecap="round"${graft ? ` stroke-dasharray="${fpR(w * .5)} ${fpR(w * .55)}"` : ''}/>`;
  let out = '';
  // ground and grass
  out += `<path d="M${M + 20},${yB + 1} Q${cx},${yB - 5} ${W - M - 20},${yB + 1}" stroke="${ink ? '#222' : '#7aa95c'}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  for (let i = 0; i < 26; i++) { const x = M + 24 + i * (W - 2 * M - 48) / 25 + jit(1.5), y = yB + 1 - 5 * (1 - Math.pow((x - cx) / (W / 2 - M - 20), 2)) * .55, h = 2.2 + rnd() * 2.4;
    out += `<path d="M${fpR(x)},${fpR(y)} l${fpR(-.8 + jit(.3))},${fpR(-h)} M${fpR(x)},${fpR(y)} l${fpR(.9 + jit(.3))},${fpR(-h * .8)}" stroke="${ink ? '#222' : '#7aa95c'}" stroke-width=".55" stroke-linecap="round"/>`; }
  // trunk with roots
  const tw = 8.5, tt = 4.6;
  const trunk = `M${cx - tw - 7},${yB + 2} C${cx - tw},${yB - 2} ${cx - tw + 1},${yB - 14} ${cx - tw + 1.6},${yB - 30} C${cx - tt - 1},${yF + 30} ${cx - tt},${yF + 12} ${cx - tt},${yF}
    L${cx + tt},${yF} C${cx + tt},${yF + 12} ${cx + tt + 1},${yF + 30} ${cx + tw - 1.6},${yB - 30} C${cx + tw - 1},${yB - 14} ${cx + tw},${yB - 2} ${cx + tw + 7},${yB + 2} Z`;
  out += `<path d="${trunk}" fill="${ink ? '#fff' : bark}" stroke="${ink ? '#222' : fpMix(bark, -.0)}" stroke-width="${ink ? .7 : .4}"/>`;
  if (!ink) for (let i = 0; i < 5; i++) { const y = yF + 18 + i * (yB - yF - 40) / 4; out += `<path d="M${fpR(cx - 3 + jit(2))},${fpR(y)} q${fpR(jit(1.5))},6 ${fpR(jit(1))},12" stroke="${barkHi}" stroke-width=".55" fill="none" stroke-linecap="round" opacity=".7"/>`; }
  // branches (thick first), twigs
  branches.sort((a, b) => b.w - a.w).forEach(b => { out += strokeTw(curve(b.a, b.b), b.w, b.graft); });
  twigs.forEach(t => { out += strokeTw(curve(t.a, { x: t.b.x, y: t.b.y }, 1), t.w, false); });
  // ribbons between partners
  ribbons.forEach(r => { const [a, b] = r.a.x < r.b.x ? [r.a, r.b] : [r.b, r.a], x1 = a.x + a.rx * .8, x2 = b.x - b.rx * .8, y = (a.y + b.y) / 2 + 1.5, sag = r.loose ? 7 : 3.2;
    if (x2 - x1 < 2) return;
    out += `<path d="M${fpR(x1)},${fpR(a.y + 1)} Q${fpR((x1 + x2) / 2)},${fpR(y + sag)} ${fpR(x2)},${fpR(b.y + 1)}" stroke="${ribbon}" stroke-width="${r.loose ? .8 : 1.3}" fill="none" stroke-linecap="round"${r.loose ? ' stroke-dasharray="1.4 1.8"' : ''}/>`;
    if (!r.loose) { const mx = (x1 + x2) / 2, my = (y + sag + (a.y + b.y) / 2) / 2 + .6; out += `<path d="M${fpR(mx)},${fpR(my + 1.4)} c-1.8,-1.4 -2.2,-3 -.9,-3.4 c.6,-.2 .9,.3 .9,.6 c0,-.3 .3,-.8 .9,-.6 c1.3,.4 .9,2 -.9,3.4z" fill="${ribbon}"/>`; } });
  // blossoms where there's room
  for (let i = 0, n = 0; i < 60 && n < 9; i++) { const x = M + 10 + rnd() * (W - 2 * M - 20), y = yT + rnd() * (yF - yT); if (overlaps(x, y, 3, 3)) continue; boxes.push({ x, y, rx: 2.4, ry: 2.4 }); n++;
    const c = ink ? '#fff' : ['#f9a8d4', '#fcd34d', '#fbcfe8', '#fde68a'][n % 4];
    out += `<g transform="translate(${fpR(x)},${fpR(y)}) rotate(${Math.round(rnd() * 72)})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-1.5" rx=".95" ry="1.5" transform="rotate(${a})" fill="${c}" stroke="${ink ? '#222' : 'none'}" stroke-width=".25"/>`).join('')}<circle r=".7" fill="${ink ? '#222' : '#f59e0b'}"/></g>`; }
  // leaves with names
  leaves.forEach(l => {
    if (l.more) { out += `<text x="${fpR(l.x)}" y="${fpR(l.y)}" class="fpm" text-anchor="middle">+${l.more}</text>`; return; }
    const k = l.kind, rx = l.rx, ry = l.ry;
    out += `<g transform="translate(${fpR(l.x)},${fpR(l.y)}) rotate(${fpR(l.rot)})"${k === 'child' ? ` data-anchor="1" data-cx="${fpR(l.x)}"` : ''}>`;
    if (!l.show) { out += `<circle r="${fpR(Math.min(2.4, rx * .3))}" fill="${fill(k)}" stroke="${stroke(k)}" stroke-width=".5"/></g>`; return; }
    out += `<path d="${leafPath(rx, ry)}" fill="${fill(k)}" stroke="${stroke(k)}" stroke-width="${k === 'child' ? .9 : .55}"/>`;
    out += `<path d="M${fpR(-rx * .86)},0 L${fpR(rx * .86)},0" stroke="${ink ? '#bbb' : fpMix(base, k === 'child' ? .3 : .35)}" stroke-width=".3" opacity="${k === 'child' ? .35 : .5}"/>`;
    const name = label(l.id), yr = yearTxt(l.id), fs = Math.max(2.1, Math.min(k === 'child' ? 6.4 : 4.6, rx * .34)), maxc = Math.max(4, Math.floor(rx * 1.72 / (fs * .56)));
    if (fs < 2.6) tight = true;
    const nm = name.length > maxc ? name.slice(0, maxc - 1) + '…' : name, white = k === 'child' && !ink;
    out += `<text y="${fpR(yr ? -fs * .08 : fs * .35)}" class="fpn" font-size="${fpR(fs)}" text-anchor="middle" fill="${white ? '#fff' : '#1f2937'}">${fpEsc(nm)}</text>`;
    if (yr) out += `<text y="${fpR(fs * .95)}" class="fpy" font-size="${fpR(fs * .66)}" text-anchor="middle" fill="${white ? '#f5f3ff' : '#4b5563'}">${fpEsc(yr)}</text>`;
    out += `</g>`; });
  // title
  const cn = label(anchor), title = (o.title || '').trim() || T(`${cn}’s family`, `La famille de ${cn}`);
  const sub = ftOneTree() ? '' : tree === 'birth' ? T('Birth family', 'Famille biologique') : T('Our family', 'Notre famille');
  out += `<text x="${fpR(cx)}" y="26" class="fpt" text-anchor="middle" fill="${ink ? '#111' : fpMix(base, -0)}">${fpEsc(title)}</text>`;
  if (sub) out += `<text x="${fpR(cx)}" y="34" class="fps" text-anchor="middle" fill="${ink ? '#444' : fpMix(base, .25)}">${fpEsc(sub)}</text>`;
  const css = `.fpn,.fpt,.fps,.fpy,.fpm{font-family:FPNunito,Nunito,'Trebuchet MS',system-ui,sans-serif}.fpn{font-weight:800}.fpy{font-weight:700}.fpt{font-weight:800;font-size:9.5px}.fps{font-weight:700;font-size:4.6px;letter-spacing:.4px}.fpm{font-weight:800;font-size:3.6px;fill:#6b7280}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" data-tree="${tree}"><style>${typeof FP_FONT_CSS === 'string' ? FP_FONT_CSS : ''}${css}</style><rect width="${W}" height="${H}" fill="#fff"/>${out}</svg>`;
  return { svg, tight };
}
const fpPages = o => fpTrees(o).map(t => fpSide(t, o));

/* ── the print sheet: options, a live preview, Print / PDF and PNG ── */
function fpOpen(){ FM = { mode: 'print' }; ftModal(); $('#fmTitle').textContent = L('Print the family tree', 'Imprimer l’arbre familial'); fpRender(); openModal('mFam'); }
function fpRender(){
  const o = fpOpts(), one = ftOneTree(), pages = fpPages(o), a = famAnchor(), seg = (key, opts, cur) => `<div class="seg famsex" data-fpseg="${key}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const people = famLive().people.filter(p => p.id !== a && fpTrees(o).some(t => famInTree(p, t)) && !famUnknown(p)).sort((x, y) => famName(x).localeCompare(famName(y)));
  const chk = (k, t) => `<label class="check"><input type="checkbox" data-fpchk="${k}"${o[k] ? ' checked' : ''}> ${t}</label>`;
  $('#fmBody').innerHTML = `${!one && S.profile.path === 'placement' && !S.frPlaceOk ? `<div class="scopenote fpwarn">${L('Foster care rules may limit what you can share with extended family. Check with your worker if you’re not sure.', 'Les règles de la protection de la jeunesse peuvent limiter ce que vous partagez avec la famille élargie. Vérifiez avec votre intervenant·e en cas de doute.')} <button type="button" class="btn sm" data-fpok>${L('Got it', 'Compris')}</button></div>` : ''}
    <div class="fpprev${pages.length > 1 ? ' two' : ''}">${pages.map((p, i) => `<figure>${p.svg}<figcaption>${pages.length > 1 ? (i ? L('Back', 'Verso') : L('Front', 'Recto')) : ''}</figcaption></figure>`).join('')}</div>
    ${pages.length > 1 ? `<p class="hint">🖨 ${L('Print double-sided, flip on long edge: the child lines up through the paper.', 'Imprimez recto verso, reliure sur le bord long : l’enfant tombe au même endroit des deux côtés.')}</p>` : ''}
    ${pages.some(p => p.tight) ? `<p class="hint">${L('Some names are small or bundled (+N): try bigger paper or fewer generations.', 'Certains noms sont petits ou regroupés (+N) : essayez un plus grand papier ou moins de générations.')}</p>` : ''}
    ${one ? '' : `<div class="field">${L('Trees', 'Arbres')}${seg('trees', [['both', L('Both (front and back)', 'Les deux (recto verso)')], ['ours', L('Our family', 'Notre famille')], ['birth', L('Birth family', 'Famille biologique')]], o.trees)}</div>`}
    <div class="field">${L('Generations up', 'Générations au-dessus')}${seg('gens', [[2, '2'], [3, '3'], [4, '4']], o.gens)}</div>
    ${chk('sibs', L('Brothers, sisters, aunts, uncles and cousins', 'Frères, sœurs, oncles, tantes et cousins'))}${chk('dead', L('People who have died (✝)', 'Personnes décédées (✝)'))}${chk('unk', L('Unknown people (?)', 'Personnes inconnues (?)'))}${chk('ink', L('Ink-saving line art', 'Dessin au trait (économise l’encre)'))}
    <label class="field">${L('Title', 'Titre')}<input id="fpTitle" value="${esc(o.title)}" placeholder="${esc(L(`${famName(famP(a))}’s family`, `La famille de ${famName(famP(a))}`))}"></label>
    <div class="row" style="gap:10px"><label class="field" style="flex:1">${L('Paper', 'Papier')}<select id="fpPaper">${[['letter', 'Letter'], ['a4', 'A4'], ['tabloid', 'Tabloid (11 × 17)'], ['a3', 'A3']].map(([v, t]) => `<option value="${v}"${o.paper === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="field" style="flex:1">${L('Language', 'Langue')}${seg('lang', [['en', 'English'], ['fr', 'Français']], o.lang)}</div></div>
    <details class="fphide"><summary>${L('Leave people out', 'Laisser des personnes de côté')}${o.hide.length ? ` (${o.hide.length})` : ''}</summary><p class="hint">${L('They show as a small bud with no name.', 'Ils apparaissent comme un petit bourgeon sans nom.')}</p>
      ${people.map(p => `<label class="check"><input type="checkbox" data-fphide="${esc(p.id)}"${o.hide.includes(p.id) ? ' checked' : ''}> ${esc(famName(p))} <small>${esc(fxSub(p.id))}</small></label>`).join('')}</details>
    <p class="hint">${L('Only first names and birth years print. Notes and contact status never do.', 'Seuls les prénoms et années de naissance sont imprimés. Jamais les notes ni le statut de contact.')}</p>
    <div class="row fm-act"><button type="button" class="btn" data-fppng>🖼 PNG</button><span class="grow"></span><button type="button" class="btn" data-close>${L('Close', 'Fermer')}</button><button type="button" class="btn primary" data-fpprint>🖨 ${L('Print / PDF', 'Imprimer / PDF')}</button></div>`;
}
function fpPrint(){
  const o = fpOpts(), [W, H] = FP_PAPER[o.paper] || FP_PAPER.letter;
  let box = $('#fpDoc'); if (!box) { box = document.createElement('div'); box.id = 'fpDoc'; document.body.appendChild(box); }
  box.innerHTML = fpPages(o).map(p => `<div class="fppage" style="width:${W}mm;height:${H}mm">${p.svg}</div>`).join('');
  let st = $('#fpPageCss'); if (!st) { st = document.createElement('style'); st.id = 'fpPageCss'; document.head.appendChild(st); }
  st.textContent = `@media print{@page{size:${W}mm ${H}mm;margin:0}}`;
  document.body.classList.add('print-tree'); setTimeout(() => window.print(), 80);
}
addEventListener('afterprint', () => { if (!document.body.classList.contains('print-tree')) return; document.body.classList.remove('print-tree'); $('#fpPageCss')?.remove(); $('#fpDoc')?.remove(); });
async function fpPNG(){
  const o = fpOpts(), [W, H] = FP_PAPER[o.paper] || FP_PAPER.letter, k = 200 / 25.4, trees = fpTrees(o), name = (String(o.title || famName(famP(famAnchor())) + ' family').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim() || 'family tree');
  for (const [i, p] of fpPages(o).entries()) {
    try {
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p.svg); await img.decode();
      const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')), u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = `${name}${trees.length > 1 ? (i ? ' - back' : ' - front') : ''}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (err) { toast(L('Couldn’t make the picture.', 'Impossible de créer l’image.'), true); return; }
  }
}
document.addEventListener('click', e => {
  if (FM?.mode !== 'print' || !e.target.closest('#mFam')) return; const t = e.target, o = fpOpts();
  const sg = t.closest('[data-fpseg] button'); if (sg) { const k = sg.parentElement.dataset.fpseg; o[k] = k === 'gens' ? +sg.dataset.v : sg.dataset.v; fpSave(o); fpRender(); return; }
  if (t.closest('[data-fpok]')) { S.frPlaceOk = true; saveSettings(); fpRender(); return; }
  if (t.closest('[data-fpprint]')) return fpPrint();
  if (t.closest('[data-fppng]')) return fpPNG();
});
document.addEventListener('change', e => {
  if (FM?.mode !== 'print' || !e.target.closest('#mFam')) return; const t = e.target, o = fpOpts();
  if (t.dataset.fpchk) { o[t.dataset.fpchk] = t.checked; fpSave(o); fpRender(); }
  else if (t.dataset.fphide) { o.hide = t.checked ? [...new Set([...o.hide, t.dataset.fphide])] : o.hide.filter(x => x !== t.dataset.fphide); fpSave(o); const open = $('#fmBody .fphide')?.open; fpRender(); if (open) $('#fmBody .fphide').open = true; }
  else if (t.id === 'fpPaper') { o.paper = t.value; fpSave(o); fpRender(); }
  else if (t.id === 'fpTitle') { o.title = t.value.trim(); fpSave(o); fpRender(); }
});
