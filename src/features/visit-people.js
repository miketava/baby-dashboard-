/* ───────────── 👥 Who was there (3.4.0) ─────────────
   Visits (drop-off / pick-up, off-site visits) and guests at home get pills for the people present: a list you name
   once (Settings → General → People at visits), plus anyone added on the spot. Saved in a "Present" column, so old
   entries can be filled in later by editing them. Renaming someone in Settings renames them in past entries too.
   A drop-off and its pick-up are one visit: shown together, and Quick Log offers the pick-up while a visit is on.
   Patterns → Visits compares visits with and without each person (that night, the next day, reactions). */
/* 3.4.1: two groups. Visits (drop-off / pick-up, off-site and in-home visits: the placement process) and guests
   (family and friends, at our home or theirs: any family). Each has its own people. */
const PPL_VISIT = new Set(['handover', 'visit', 'homevisit']), PPL_GUEST = new Set(['guest']);
const PPL_KINDS = new Set([...PPL_VISIT, ...PPL_GUEST]);
const pplGroup = k => PPL_GUEST.has(k) ? 'guest' : PPL_VISIT.has(k) ? 'visit' : null;
const PPL_DEFAULT = () => FRL() ? ['Maman', 'Papa', 'Grand-maman', 'Intervenante 1', 'Intervenante 2', 'Éducatrice 1', 'Éducatrice 2']
  : ['Mom', 'Dad', 'Grandma', 'Social worker 1', 'Social worker 2', 'Educator 1', 'Educator 2'];
const GUEST_DEFAULT = () => FRL() ? ['Grand-maman', 'Grand-papa'] : ['Grandma', 'Grandpa'];
function pplList(grp = 'visit'){
  if (grp === 'feed') return feederList();   // 3.6.0: who gives the bottles
  if (grp === 'guest') { if (!Array.isArray(S.guests)) { const used = new Set(); DATA.events.forEach(e => { if (PPL_GUEST.has(e.k)) (e.present || []).forEach(p => used.add(pplAlias(p))); });
      S.guests = [...new Set([...GUEST_DEFAULT(), ...used])]; } return S.guests; }
  if (!Array.isArray(S.people) || !S.people.length) S.people = PPL_DEFAULT(); return S.people; }
/* Where a guest visit was: a tag, picked once */
const WHERE = [['at-home', '🏠', 'Our home', 'Chez nous'], ['at-their-place', '🏡', 'Their place', 'Chez eux'], ['elsewhere', '📍', 'Elsewhere', 'Ailleurs']];
const whereOf = e => WHERE.find(w => (e.tags || []).includes(w[0]));
const whereL = w => `${w[1]} ${L(w[2], w[3])}`;
/** Renamed people: old name → new name (so past entries follow a rename) */
const pplAlias = n => { let k = 0; while (S.peopleAlias?.[n] && k++ < 8) n = S.peopleAlias[n]; return n; };
/* 3.8.3: “who feeds” renames are kept apart (S.feedAlias): renaming the birth parents at visits must not rename the Mom / Dad who give the bottles */
const feedAlias = n => { let k = 0; while (S.feedAlias?.[n] && k++ < 8) n = S.feedAlias[n]; return n; };
const pplOf = e => [...new Set((e.present || []).map(pplAlias))];
const pplSplit = s => [...new Set(String(s || '').split(/\s*[,;]\s*/).map(x => pplAlias(x.trim())).filter(Boolean))];
/** The list, the people seen most often with this kind of entry first. */
function pplOrdered(kind){
  const g = pplGroup(kind), n = {}; DATA.events.forEach(e => { if (pplGroup(e.k) === g) pplOf(e).forEach(p => n[p] = (n[p] || 0) + (e.k === kind ? 3 : 1)); });
  const list = pplList(g), extra = Object.keys(n).filter(p => !list.includes(p));
  return [...list, ...extra].map((p, i) => [p, n[p] || 0, i]).sort((a, b) => (b[1] > 0) - (a[1] > 0) || (b[1] ? b[1] - a[1] : 0) || a[2] - b[2]).map(x => x[0]);
}
function pplChipsHTML(row, kind){
  const cur = pplSplit(row['Present']), list = pplOrdered(kind), all = [...list, ...cur.filter(p => !list.includes(p))];
  const tags = String(row['Tags'] || '').split(/\s*,\s*/), wh = pplGroup(kind) === 'guest' ? `<span class="faint">📍 ${L('Where', 'Où')}</span><div class="chips pplchips">${WHERE.map(w => `<button type="button" class="chip ${tags.includes(w[0]) ? '' : 'off'}" data-where="${w[0]}">${whereL(w)}</button>`).join('')}</div>` : '';
  return `<div class="full pplbox" data-g="${pplGroup(kind)}"><input type="hidden" name="Present" value="${esc(cur.join(', '))}"><span class="faint">👥 ${L('Who was there', 'Qui était là')}</span>
    <div class="chips pplchips">${all.map(p => `<button type="button" class="chip ${cur.includes(p) ? '' : 'off'}" data-ppl="${esc(p)}">${esc(p)}</button>`).join('')}<button type="button" class="chip off pladd" data-ppladd>＋ ${L('Someone else', 'Quelqu’un d’autre')}</button></div>${wh}</div>`;
}
function pplSync(){ const box = $('#qlForm .pplbox'); if (!box) return; const on = [...box.querySelectorAll('[data-ppl]:not(.off)')].map(b => b.dataset.ppl); box.querySelector('[name=Present]').value = on.join(', '); if (QL) QL.dirty = true; }
function pplAdd(name){
  name = String(name || '').trim().replace(/[,;]/g, ' ').replace(/\s+/g, ' ').slice(0, 40); if (!name) return;
  const list = pplList($('#qlForm .pplbox')?.dataset.g || 'visit'); if (!list.some(p => p.toLowerCase() === name.toLowerCase())) { list.push(name); saveSettings(); }
  const box = $('#qlForm .pplbox .pplchips'); if (!box) return;
  let b = [...box.querySelectorAll('[data-ppl]')].find(x => x.dataset.ppl.toLowerCase() === name.toLowerCase());
  if (!b) { box.querySelector('.pladd, .pladdrow')?.insertAdjacentHTML('beforebegin', `<button type="button" class="chip" data-ppl="${esc(name)}">${esc(name)}</button>`); }
  else b.classList.remove('off');
  box.querySelector('.pladdrow')?.replaceWith(Object.assign(document.createElement('span'), { innerHTML: `<button type="button" class="chip off pladd" data-ppladd>＋ ${L('Someone else', 'Quelqu’un d’autre')}</button>` }).firstChild);
  pplSync();
}
document.addEventListener('click', e => {
  const t = e.target.closest('#qlForm [data-ppl], #qlForm [data-ppladd], #qlForm [data-ppladdok], #qlForm [data-where]'); if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (t.dataset.where) { const inp = $('#qlForm [name=Tags]'), on = t.classList.contains('off'); let cur = (inp?.value || '').split(',').map(x => x.trim()).filter(x => x && !WHERE.some(w => w[0] === x));
    if (on) cur.push(t.dataset.where); if (inp) inp.value = cur.join(', '); $$('#qlForm [data-where]').forEach(b => b.classList.toggle('off', !(on && b === t))); if (QL) QL.dirty = true; haptic?.(4); return; }
  if (t.dataset.ppl != null) { t.classList.toggle('off'); haptic?.(4); return pplSync(); }
  if (t.dataset.ppladd != null) { t.outerHTML = `<span class="pladdrow"><input type="text" class="pladdin" maxlength="40" placeholder="${esc(L('Name, e.g. Alex (friend)', 'Nom, p. ex. Alex (ami)'))}" enterkeyhint="done"><button type="button" class="chip" data-ppladdok>✓</button></span>`;
    setTimeout(() => $('#qlForm .pladdin')?.focus(), 30); return; }
  pplAdd($('#qlForm .pladdin')?.value);
}, true);
document.addEventListener('keydown', e => { if (e.target.matches?.('#qlForm .pladdin') && e.key === 'Enter') { e.preventDefault(); pplAdd(e.target.value); } }, true);

/* ── Settings → General: name the people once; renaming carries past entries along ── */
function pplSetHTML(){
  if (viewOnly()) return '';
  const block = (g, title, hint) => `<h4>${title}</h4><p class="hint">${hint}</p>
    <div class="ppllist">${pplList(g).map((p, i) => `<div class="row" style="gap:6px;margin:4px 0"><input type="text" data-pplset="${g}:${i}" value="${esc(p)}" maxlength="40" style="flex:1"><button type="button" class="btn sm ghost" data-ppldel="${g}:${i}" aria-label="${esc(L('Remove', 'Retirer'))}">✕</button></div>`).join('')}</div>
    <button type="button" class="btn sm" data-pplnew="${g}">＋ ${L('Add someone', 'Ajouter quelqu’un')}</button>`;
  return (mod('visits') ? block('visit', `👥 ${L('People at visits', 'Personnes aux visites')}`, L('The pills for drop-offs, pick-ups, visits and in-home visits. Rename “Social worker 1” and the like to real names; past entries follow the new name. People added on the spot show up here.', 'Les pastilles des départs, retours, visites et visites à domicile. Remplacez « Intervenante 1 » et les autres par les vrais noms; les entrées passées suivent. Les personnes ajoutées sur le coup apparaissent ici.')) : '')
    + block('feed', `🤲 ${L('Who feeds', 'Qui nourrit')}`, L('The “Given by” pills on milk and bottles.', 'Les pastilles « Donné par » du lait et des biberons.'))
    + block('guest', `🏡 ${L('Guests', 'Invités')}`, L('The pills for guests: family and friends coming over, or you going to their place. Renaming here renames past entries too.', 'Les pastilles des invités : la famille et les amis qui viennent, ou vous qui allez chez eux. Un nom changé ici l’est aussi dans les entrées passées.'));
}
document.addEventListener('change', e => {
  const k = e.target.dataset?.pplset; if (k == null) return;
  const [g, i] = k.split(':'), list = pplList(g), old = list[+i], nu = e.target.value.trim().replace(/[,;]/g, ' ').slice(0, 40);
  if (!nu || nu === old) { e.target.value = old; return; }
  list[+i] = nu; const ak = g === 'feed' ? 'feedAlias' : 'peopleAlias'; if (old) { S[ak] = { ...(S[ak] || {}), [old]: nu }; delete S[ak][nu]; }
  saveSettings(); flashSaved?.(); renderAll();
});
document.addEventListener('click', e => {
  const d = e.target.closest('[data-ppldel]'), n = e.target.closest('[data-pplnew]'); if (!d && !n) return;
  const [g, i] = (d ? d.dataset.ppldel : n.dataset.pplnew + ':').split(':'), list = pplList(g);
  if (d) list.splice(+i, 1); else list.push(L('New person', 'Nouvelle personne'));
  saveSettings(); renderSettings();
  if (n) setTimeout(() => { const x = $$(`#setPane [data-pplset^="${g}:"]`).at(-1); x?.focus(); x?.select(); }, 40);
});

/* ── a drop-off and its pick-up are one visit ── */
const hoSide = e => e.k !== 'handover' ? null : e.tags.includes('pick-up') || /\bpick|retour/i.test(e.notes || '') ? 'pick' : e.tags.includes('drop-off') || /\bdrop|départ|depart/i.test(e.notes || '') ? 'drop' : null;
let VP_MEMO = null;
/** id → { drop, pick }: each drop-off with the next pick-up within 12 h (before another drop-off). */
function VPAIR(){
  if (VP_MEMO && VP_MEMO.ev === DATA.events && VP_MEMO.n === DATA.events.length) return VP_MEMO.m;
  const m = new Map(); let open = null;
  // 3.24.6: a plain Handover (no drop-off / pick-up tag or note) during an open visit is its pick-up
  DATA.events.filter(e => e.k === 'handover').sort((a, b) => a.s - b.s).forEach(e => {
    const side = hoSide(e) || (open ? 'pick' : null); if (!side) return;
    if (side === 'drop') { open = e; return; }
    if (open && e.s - open.s <= 12 * 60 && e.s >= open.s) { const p = { drop: open, pick: e }; m.set(open.id, p); m.set(e.id, p); open = null; }
  });
  VP_MEMO = { ev: DATA.events, n: DATA.events.length, m }; return m;
}
/** A drop-off in the last 12 h with no pick-up yet. */
function openDrop(){ const now = nowAbs(); return DATA.events.filter(e => hoSide(e) === 'drop' && e.s <= now && now - e.s <= 12 * 60 && !VPAIR().has(e.id)).sort((a, b) => b.s - a.s)[0] || null; }
{ const base = evLi; evLi = function(e, D, cont, hitId){
    const pr = PPL_KINDS.has(e.k) ? VPAIR().get(e.id) : null;
    if (pr && pr.pick === e && pr.drop.d === e.d) return '';                 // shown on its drop-off's row
    let h = base(e, D, cont, hitId); const bits = [];
    if (pr && pr.drop === e) { const p = pr.pick, st = [e.outcome, p.outcome].map(o => o ? ocL(o) : '—');
      bits.push(`🤗 <button type="button" class="linkbtn" data-ev="${p.id}">${L('Pick-up', 'Retour')} ${fmtTime(p.st)}</button> · ${L('visit', 'visite')} ${fmtDur(p.s - e.s)}${e.outcome || p.outcome ? ` · ${esc(st.join(' → '))}` : ''}`
        + (p.notes && !/^\s*(pick-?up|retour)\s*\.?\s*$/i.test(p.notes) ? `<div class="x" style="color:var(--text);margin-top:2px">${noteHTML(p.notes)}</div>` : '')
        + (p.priv && !viewOnly() ? `<div class="x privnote">🔒 ${esc(p.priv)}</div>` : '')); }
    const pp = pplOf(e), w = PPL_GUEST.has(e.k) ? whereOf(e) : null; if (pp.length || w) bits.push([pp.length ? `👥 ${esc(pp.join(', '))}` : '', w ? esc(whereL(w)) : ''].filter(Boolean).join(' · '));
    return bits.length ? h.replace(/<\/div>\s*<\/li>\s*$/, `<div class="vppl">${bits.join('<br>')}</div></div></li>`) : h;   // inside the entry's text column, not under the time
  }; }
/** Day view / timeline: a line joining a drop-off to its pick-up. */
function visitSpans(D){ const a = D * DAY, b = a + DAY, out = [];
  for (const [id, p] of VPAIR()) if (p.drop.id === id && p.drop.s < b && p.pick.s > a) out.push({ e: p.drop, x0: Math.max(p.drop.s, a) - a, x1: Math.min(p.pick.s, b) - a });
  return out; }

/* ── Patterns → Visits: with and without each person ── */
function whoStats(days, grp = 'visit'){
  const set = new Set(days.filter(d => !d.isToday).map(d => d.D)), per = new Map(), seen = [];
  [...DAYS.values()].filter(m => set.has(m.D)).forEach(m => {
    const evs = m.evs.filter(e => pplGroup(e.k) === grp), ppl = [...new Set(evs.flatMap(pplOf))];
    if (grp === 'guest') evs.forEach(e => { const w = whereOf(e); if (w) ppl.push(whereL(w)); });   // the place counts like a person: at their place vs the other guest days
    if (!ppl.length) return;
    const n = nightAfter(m.D), next = DAYS.get(m.D + 1), pick = m.evs.filter(e => hoSide(e) === 'pick' && e.outcome).map(e => e.outcome);
    const row = { D: m.D, ppl, night: n?.nightKnown ? n.overnightAwake : null, next: next?.score?.score ?? null, react: (m.reactNeg || 0) + (next?.reactNeg || 0), upset: pick.length ? pick.some(o => o !== 'Calm') : null };
    seen.push(row); ppl.forEach(p => per.set(p, [...(per.get(p) || []), row]));
  });
  const avg = (rs, k) => { const v = rs.map(r => r[k]).filter(x => x != null); return v.length ? v.reduce((s, x) => s + (x === true ? 1 : x === false ? 0 : x), 0) / v.length : null; };
  return { days: seen.length, rows: [...per].map(([p, rs]) => { const other = seen.filter(r => !r.ppl.includes(p));
    return { p, n: rs.length, other: other.length, night: [avg(rs, 'night'), avg(other, 'night')], next: [avg(rs, 'next'), avg(other, 'next')], react: [avg(rs, 'react'), avg(other, 'react')], upset: [avg(rs, 'upset'), avg(other, 'upset')] }; })
    .sort((a, b) => b.n - a.n) };
}
function whoTableHTML(days, grp = 'visit'){
  const w = whoStats(days, grp); if (!w.rows.length) return grp === 'guest' ? `<p class="muted">${L('No guests with people noted in this range. Log a Guest (who, and where) to compare days.', 'Aucun invité avec des personnes notées dans cette période. Notez un invité (qui, et où) pour comparer les jours.')}</p>` : '';
  const G = grp === 'guest';
  const f = (pair, fmt, worse) => { const [a, b] = pair; if (a == null) return '<span class="faint">—</span>'; const d = b == null ? 0 : a - b, bad = worse(d);
    return `<b class="${bad > 0 ? 'wrs' : bad < 0 ? 'btr' : ''}">${fmt(a)}</b>${b != null ? ` <span class="faint">${L('vs', 'c.')} ${fmt(b)}</span>` : ''}`; };
  const pct = x => Math.round(x * 100) + '%', num = x => (Math.round(x * 10) / 10).toString(), dur = x => fmtDur(Math.round(x)), sc = x => Math.round(x).toString();
  const sig = (d, t) => Math.abs(d) < t ? 0 : Math.sign(d);
  return `${G ? '' : `<h3 style="margin:18px 0 6px">👥 ${L('Who was there', 'Qui était là')}</h3>`}
    <div class="tbl-wrap"><table class="dt whot"><thead><tr><th>${L('Person', 'Personne')}</th><th>${L('Days', 'Jours')}</th><th>${L('That night awake', 'Éveil la nuit suivante')}</th><th>${L('Next-day score', 'Score du lendemain')}</th><th>${L('Difficult reactions', 'Réactions difficiles')}</th>${G ? '' : `<th>${L('Upset at pick-up', 'Contrariée au retour')}</th>`}</tr></thead><tbody>
    ${w.rows.map(r => `<tr><td><b>${esc(r.p)}</b></td><td>${r.n}${r.other ? ` <span class="faint">/ ${r.n + r.other}</span>` : ''}</td><td>${f(r.night, dur, d => sig(d, 10))}</td><td>${f(r.next, sc, d => -sig(d, 4))}</td><td>${f(r.react, num, d => sig(d, .5))}</td>${G ? '' : `<td>${f(r.upset, pct, d => sig(d, .15))}</td>`}</tr>`).join('')}</tbody></table></div>
    <div class="hint">${G ? L('Each row: the days with that guest (or in that place) against the other guest days (“vs”). Reactions count the day and the next. Small numbers of days are only a hint.', 'Chaque ligne : les jours avec cet invité (ou à cet endroit) comparés aux autres jours d’invités (« c. »). Les réactions comptent le jour et le lendemain. Avec peu de jours, c’est un indice.') : L(`Each row: the days that person was at a visit, against the other ${w.days > 1 ? 'days with someone there' : 'days'} (“vs”). Reactions count the day and the next. Small numbers of days are only a hint, not a finding.`, `Chaque ligne : les jours où cette personne était à une visite, comparés aux autres jours avec quelqu’un (« c. »). Les réactions comptent le jour et le lendemain. Avec peu de jours, c’est un indice, pas une conclusion.`)}</div>`;
}
