/* ── 3.3.0: growth measurements that look off ──
   • measDrift: a value out of line with the ones around it (day 1: 3, day 10: 8, day 15: 5), or a jump / drop
     too big for the days between, is flagged with the range it should have been in.
   • measSuggest: "did you mean…?" — one-digit typos (22.4 → 20.4), a slipped decimal, or the wrong unit,
     whichever lands closest to what was expected.
   • measSanity: checked before saving — impossible for a human of that age (43.5 in for a head), or out of line. */
const MEAS_TOL = {   // kg / cm: noise allowed, growth per day allowed, drop allowed
  weight: { rel: .08, abs: .15, rate: .07, drop: v => Math.max(.2, v * .1) },
  length: { rel: .025, abs: 1.2, rate: .2, drop: () => 1.5 },
  head:   { rel: .025, abs: .8, rate: .12, drop: () => 1 },
};
const measTol = (mk, v) => Math.max(MEAS_TOL[mk].abs, MEAS_TOL[mk].rel * v);
/** pts: [{ id, d, mv }] in any order → Map id → { why, lo, hi, exp, near: [pts] } */
function measDrift(mk, pts){
  const T = MEAS_TOL[mk], out = new Map(); if (!T) return out;
  const P = pts.filter(p => p.mv != null && p.d != null).sort((a, b) => a.d - b.d || a.mv - b.mv), n = P.length;
  if (n < 2) return out;
  const day = p => fmtDayShort(p.d), f = v => fmtMeasure(mk, v);
  // 1. a point out of line with its neighbours: take out the worst one, then look again (so a typo doesn't make its neighbours look wrong)
  for (;;) { const R = P.filter(p => !out.has(p.id)); let worst = null;
    for (let i = 1; i < R.length - 1; i++) {
      const a = R[i - 1], b = R[i + 1], x = R[i];
      const lo = Math.min(a.mv, b.mv) - measTol(mk, Math.min(a.mv, b.mv)), hi = Math.max(a.mv, b.mv) + measTol(mk, Math.max(a.mv, b.mv));
      if (x.mv >= lo && x.mv <= hi) continue;
      const score = (x.mv > hi ? x.mv - hi : lo - x.mv) / measTol(mk, x.mv);
      if (!worst || score > worst.score) worst = { score, x, a, b, lo, hi };
    }
    if (!worst) break;
    const { x, a, b, lo, hi } = worst, exp = b.d === a.d ? (a.mv + b.mv) / 2 : a.mv + (b.mv - a.mv) * (x.d - a.d) / (b.d - a.d);
    out.set(x.id, { lo, hi, exp, near: [a, b], why: L(`out of line with ${f(a.mv)} (${day(a)}) and ${f(b.mv)} (${day(b)})`, `incohérent avec ${f(a.mv)} (${day(a)}) et ${f(b.mv)} (${day(b)})`) });
  }
  const ok = p => !out.has(p.id);
  const range = (ref, x) => { const dd = Math.abs(x.d - ref.d), up = T.rate * dd + measTol(mk, ref.mv), down = T.drop(ref.mv);
    return x.d >= ref.d ? { lo: ref.mv - down, hi: ref.mv + up, exp: ref.mv + T.rate * dd * .4 } : { lo: ref.mv - up, hi: ref.mv + down, exp: ref.mv - T.rate * dd * .4 }; };
  const pairWhy = (ref, x) => { const dd = Math.abs(x.d - ref.d), dv = x.mv - ref.mv, s = (dv > 0 ? '+' : '−') + f(Math.abs(dv)).replace(/^0 lb /, '');
    return x.d >= ref.d ? L(`${s} in ${dd} day${dd === 1 ? '' : 's'} since ${f(ref.mv)} (${day(ref)})`, `${s} en ${dd} jour${dd > 1 ? 's' : ''} depuis ${f(ref.mv)} (${day(ref)})`)
      : L(`doesn’t fit with ${f(ref.mv)} ${dd} day${dd === 1 ? '' : 's'} later (${day(ref)})`, `incohérent avec ${f(ref.mv)} ${dd} jour${dd > 1 ? 's' : ''} plus tard (${day(ref)})`); };
  // 2. the first point, against the next two good ones that agree with each other
  const good = P.filter(ok);
  if (good.length >= 3 && good[0] === P[0]) { const [x, q, r] = good, rq = range(q, r), rx = range(q, x);
    if (r.mv >= rq.lo && r.mv <= rq.hi && (x.mv < rx.lo || x.mv > rx.hi)) out.set(x.id, { ...rx, near: [q], why: pairWhy(q, x) }); }
  // 3. walk forward from the last good value
  let ref = P.find(ok);
  for (const x of P) { if (x === ref || !ok(x) || x.d < ref.d) continue;
    const rg = range(ref, x); if (x.mv < rg.lo || x.mv > rg.hi) out.set(x.id, { ...rg, near: [ref], why: pairWhy(ref, x) }); else ref = x; }
  return out;
}
/** "Did you mean…?" Typos of the number as typed, a slipped decimal, or the other unit; closest to the expected value wins. */
function measSuggest(mk, raw, fl, okFn = () => true){
  raw = String(raw || '').trim(); if (!raw || !fl) return null;
  const cands = new Map(), add = r => { if (r === raw || cands.has(r)) return; const v = parseMeasure(r, mk); if (v != null && v >= fl.lo && v <= fl.hi && okFn(v)) cands.set(r, v); };
  for (const m of raw.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const t = m[0], put = s => s && /\d/.test(s) && !/^[.,]|[.,]$/.test(s) && add(raw.slice(0, m.index) + s + raw.slice(m.index + t.length));
    for (let i = 0; i < t.length; i++) { if (!/\d/.test(t[i])) continue;
      for (let k = 0; k <= 9; k++) put(t.slice(0, i) + k + t.slice(i + 1));                                  // one wrong digit
      put(t.slice(0, i) + t.slice(i + 1));                                                                  // an extra digit
      if (i + 1 < t.length && /\d/.test(t[i + 1])) put(t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2)); }   // two swapped
    const ip = t.replace(',', '.'), dot = ip.indexOf('.'), digits = ip.replace('.', '');
    for (let p = 1; p < digits.length; p++) if (p !== dot) put(digits.slice(0, p) + '.' + digits.slice(p));   // the decimal in the wrong place
  }
  const swap = mk === 'weight' ? [[/\b(kg|kgs|kilo\w*)\b/i, 'lb'], [/\b(lb|lbs)\b/i, 'kg']] : [[/\bcm\b/i, 'in'], [/\b(in|inch\w*|")/i, 'cm']];
  let swapped = false; for (const [re, u] of swap) if (re.test(raw)) { add(raw.replace(re, u)); swapped = true; break; }
  if (!swapped && /^\d+(?:[.,]\d+)?$/.test(raw)) (mk === 'weight' ? ['kg', 'lb'] : ['cm', 'in']).forEach(u => add(`${raw} ${u}`));
  let best = null; for (const [r, v] of cands) { const dv = Math.abs(v - fl.exp); if (!best || dv < best.dv) best = { raw: r, mv: v, dv }; }
  return best && { raw: best.raw, mv: best.mv };
}
/** Before saving: is this value impossible, or out of line? → { msg, sug } or null. */
function measSanity(mk, mv, D, raw, skipId){
  if (!MEAS_TOL[mk] || mv == null) return null;
  const f = v => fmtMeasure(mk, v), what = { weight: L('weight', 'poids'), length: L('length', 'taille'), head: L('head size', 'tour de tête') }[mk];
  const dob = dobIdx(), age = dob != null && D != null ? D - dob : null, sex = childSex();
  let band = null;
  if (age != null && age >= 0 && age <= 730 && sex && WHO_KEY[mk]) {
    const lms = lmsAt(WHO_LMS[`${WHO_KEY[mk]}-${sex === 'f' ? 'girls' : 'boys'}`], age);
    if (lms) band = { lo: whoVal(lms, -4), hi: whoVal(lms, 4), tlo: whoVal(lms, -2), thi: whoVal(lms, 2), exp: lms[1], for: ageLabel(age) };
  }
  if (!band) { const B = { weight: [.4, 60, 2, 30, 10], length: [30, 180, 45, 130, 80], head: [25, 62, 32, 54, 46] }[mk];
    band = { lo: B[0], hi: B[1], tlo: B[2], thi: B[3], exp: B[4], for: L('a child', 'un enfant') }; }
  const pts = DATA.events.filter(e => e.mk === mk && e.mv != null && e.id !== skipId).map(e => ({ id: e.id, d: e.d, mv: e.mv }));
  const driftOf = v => measDrift(mk, [...pts, { id: '__new', d: D, mv: v }]).get('__new');
  const fine = v => v >= band.lo && v <= band.hi && !driftOf(v);   // a suggestion has to pass both checks
  if (mv < band.lo || mv > band.hi) {
    const near = driftOf(band.exp), fl = { lo: band.lo, hi: band.hi, exp: near ? near.exp : band.exp };
    return { msg: L(`${f(mv)} is not a possible ${what} for ${band.for} (usually ${f(band.tlo)}–${f(band.thi)}).`, `${f(mv)} n’est pas un ${what} possible pour ${band.for} (habituellement ${f(band.tlo)} à ${f(band.thi)}).`), sug: measSuggest(mk, raw, fl, fine) };
  }
  const fl = driftOf(mv); if (!fl) return null;
  return { msg: L(`${f(mv)} looks off: ${fl.why}.`, `${f(mv)} semble erroné : ${fl.why}.`), sug: measSuggest(mk, raw, fl, fine) };
}
/** The warning shown under the form before saving: fix it, save anyway, or change it. */
const measWarnHTML = (w, attr, label = '') => `<div class="callout warn mwarn">⚠ ${label ? `<b>${esc(label)}</b> · ` : ''}${esc(w.msg)}${w.sug ? ` ${L('Did you mean', 'Vouliez-vous dire')} <b>${esc(fmtMeasureRaw(w))}</b>?` : ''}
  <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${w.sug ? `<button type="button" class="btn sm primary" ${attr}="fix">✓ ${L('Yes, use', 'Oui,')} ${esc(fmtMeasureRaw(w))}</button>` : ''}<button type="button" class="btn sm" ${attr}="change">✎ ${L('Change it', 'Modifier')}</button><button type="button" class="btn sm ghost" ${attr}="ok">${L('It’s right, save', 'C’est exact, enregistrer')}</button></div></div>`;
const fmtMeasureRaw = w => w.sug.raw;

/* Growth table: flagged rows, the fix-it list, and a tap on the chart jumps to the row. */
const growthOkKey = e => `${e.cat}|${e.d}|${e.raw?.value ?? e.mv}`;
function growthFlags(mk, evs){
  const ok = new Set(S.growthOk || []), fl = measDrift(mk, evs.map(e => ({ id: e.id, d: e.d, mv: e.mv })));
  for (const e of evs) if (ok.has(growthOkKey(e))) fl.delete(e.id);
  return fl;
}
function growthFlagsHTML(mk, evs, fl){
  if (!fl.size) return '';
  const rows = evs.filter(e => fl.has(e.id)).reverse().map(e => { const x = fl.get(e.id), sug = measSuggest(mk, e.raw?.value || fmtMeasure(mk, e.mv), x);
    return `<li data-gfix="${e.id}"${sug ? ` data-sug="${esc(sug.raw)}"` : ''}><b>${fmtDay(e.d)} · ${esc(fmtMeasure(mk, e.mv))}</b> <span class="faint">— ${esc(x.why)}</span>${sug ? `<br>${L('Did you mean', 'Vouliez-vous dire')} <b>${esc(sug.raw)}</b>?` : ''}
      <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${sug && !viewOnly() ? `<button type="button" class="btn sm primary" data-gact="fix">✓ ${L('Yes, fix it', 'Oui, corriger')}</button>` : ''}${viewOnly() ? '' : `<button type="button" class="btn sm" data-gact="edit">✎ ${L('Edit', 'Modifier')}</button><button type="button" class="btn sm ghost" data-gact="ok">${L('It’s right', 'C’est exact')}</button>`}</div></li>`; }).join('');
  return `<div class="callout warn gflags"><b>⚠ ${plural(fl.size, 'measurement looks off', 'measurements look off', 'mesure semble erronée', 'mesures semblent erronées')}</b> <span class="faint">${L('— a typo or the wrong unit?', '— une faute de frappe ou la mauvaise unité?')}</span><ul>${rows}</ul></div>`;
}
function growthJump(id){
  const tr = $(`#growthBox tr[data-ev="${id}"]`); if (!tr) return;
  const wrap = tr.closest('.tbl-wrap'); if (wrap) wrap.scrollTop = tr.offsetTop - wrap.clientHeight / 2 + tr.offsetHeight / 2;
  tr.closest('.card, section, #growthBox')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  tr.classList.remove('flash'); void tr.offsetWidth; tr.classList.add('flash');
}
async function growthFix(id, act, sugRaw){
  const e = evById(id); if (!e) return;
  if (act === 'edit') return openEdit(e);
  if (act === 'ok') { S.growthOk = [...new Set([...(S.growthOk || []), growthOkKey(e)])].slice(-200); saveSettings(); return renderGrowth(); }
  if (act !== 'fix' || !sugRaw) return;
  const why = editBlock(e); if (why) return toast(why, true);
  const old = e.raw?.value || fmtMeasure(e.mk, e.mv), opt = () => ({ rowNum: e.sheetRow, match: e.match, localId: e.local ? e.localId : null });
  await saveQuickOp('update', { 'Value': sugRaw }, opt());
  snack(L(`✓ ${fmtDay(e.d)}: ${old} → ${sugRaw}`, `✓ ${fmtDay(e.d)} : ${old} → ${sugRaw}`), { undo: async () => { const n = DATA.events.find(x => x.sheetRow === e.sheetRow && x.cat === e.cat) || e;
    await saveQuickOp('update', { 'Value': old }, { rowNum: n.sheetRow, match: n.match, localId: n.local ? n.localId : null }); } });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('#growthBox [data-gact]'); if (!b) return; ev.stopPropagation();
  const li = b.closest('[data-gfix]'); growthFix(+li.dataset.gfix, b.dataset.gact, li.dataset.sug);
}, true);
