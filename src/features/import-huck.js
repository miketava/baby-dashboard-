/* ═════════════════════════════════════════════════════════════════════════════
   3.21.0 — IMPORT FROM HUCKLEBERRY. Their CSV export (one per child, emailed from the child's profile) has the columns
   Type, Start, End, Duration, Start Condition, Start Location, End Condition, Notes. Each row becomes a Daily Log row;
   entries already in the log (same kind within 10 minutes) are skipped, so an import merges with what you've logged
   here and re-importing the same file adds nothing. A preview comes first; nothing is written until you confirm.
   Times carry no time zone in the export: they're read as this phone's local time. Needs Apps Script v1.17.
   ═════════════════════════════════════════════════════════════════════════════ */
/** "2025-03-13 19:32", "2025-03-13T19:32:00", "3/13/2025 7:32 PM", "13/03/2025 19:32" → { iso, min } */
function huckWhen(s){
  s = String(s || '').trim(); if (!s) return null; let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/))) return huckWhenOf(+m[1], +m[2], +m[3], +m[4], +m[5], m[6]);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/))) {
    let a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000; const dayFirst = a > 12;   // US month/day unless the first can't be a month
    return huckWhenOf(y, dayFirst ? b : a, dayFirst ? a : b, +m[4], +m[5], m[6]); }
  const d = new Date(s); return isNaN(d) ? null : huckWhenOf(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes());
}
function huckWhenOf(y, mo, d, h, mi, ap){ if (ap) h = h % 12 + (/p/i.test(ap) ? 12 : 0);
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h <= 23 && mi <= 59)) return null; return { iso: `${y}-${pad(mo)}-${pad(d)}`, min: h * 60 + mi }; }
/** "00:07R" / "7:30L" / "00:12:30 R" → { side, min } */
function huckSide(s){ const m = String(s || '').trim().match(/^(?:(\d+):)?(\d+)(?::(\d+))?\s*([LR])$/i); if (!m) return null;
  const parts = [m[1], m[2], m[3]].filter(x => x != null).map(Number), min = parts.length === 3 ? parts[0] * 60 + parts[1] + parts[2] / 60 : parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0];   // 00:07R = 7 min (h:mm)
  return { side: /l/i.test(m[4]) ? 'left' : 'right', min }; }
/** "140ml" / "4.0oz" / "4 oz" → oz */
const huckVol = s => { const m = String(s || '').trim().match(/^([\d.,]+)\s*(ml|oz|fl\.?\s*oz)?$/i); if (!m) return null; const n = parseFloat(m[1].replace(',', '.')); if (!isFinite(n) || n <= 0) return null; return /ml/i.test(m[2] || '') ? n / OZ_ML : (m[2] ? n : (n > 30 ? n / OZ_ML : n)); };
const huckMeal = t => t < 600 ? 'Snack' : t < 630 ? 'Breakfast' : t < 690 ? 'Snack' : t < 840 ? 'Lunch' : t < 990 ? 'Snack' : t < 1170 ? 'Dinner' : 'Snack';
function huckSleepCat(st, dur){ const bed = T().bed ?? 1170; return dur >= 300 || ((st >= bed - 150 || st < 300) && dur >= 120) ? 'Sleep - Night' : 'Sleep - Nap'; }

/** text → { rows, skipped: [[line, reason]], counts, from, to } */
function huckParse(text){
  const { headers, records } = parseCSVText(text), H = k => headers.find(h => h.toLowerCase() === k.toLowerCase());
  if (!H('Type') || !H('Start')) return { error: L('That doesn’t look like a Huckleberry export: it needs Type and Start columns.', 'Ce n’est pas un export Huckleberry : il faut les colonnes Type et Start.') };
  const g = (r, k) => String(r[H(k)] ?? '').trim(), out = [], skipped = [];
  records.forEach((r, i) => {
    const type = g(r, 'Type').toLowerCase(), a = huckWhen(g(r, 'Start')), b = huckWhen(g(r, 'End')), sc = g(r, 'Start Condition'), sl = g(r, 'Start Location'), ec = g(r, 'End Condition'), notes = g(r, 'Notes'), dur = g(r, 'Duration');
    const line = i + 2; if (!a) return skipped.push([line, L('no start time', 'pas d’heure de début')]);
    const row = (cat, extra = {}) => { const x = blankRow(); Object.assign(x, { 'Date': a.iso, 'Start Time': fmtTime(a.min), 'Category': cat, 'Notes': notes }, extra); out.push(x); return x; };
    const endOf = () => b ? fmtTime(b.min) : '';
    const span = b ? ((parseDate(b.iso) - parseDate(a.iso)) * DAY + b.min - a.min) : null;
    if (/^sleep|^nap/.test(type)) { if (span == null || span <= 0) return skipped.push([line, L('sleep with no end', 'sommeil sans fin')]); row(huckSleepCat(a.min, span), { 'End Time': endOf() }); return; }
    if (/^(feed|nursing|breast|bottle)/.test(type)) {
      if (/breast/i.test(sl) || /nursing|breast/.test(type)) {
        const sides = [huckSide(sc), huckSide(ec)].filter(Boolean); let t = a.min, D = parseDate(a.iso);
        if (!sides.length) { row('Breastfeed', { 'End Time': endOf() }); return; }
        sides.forEach((s, k) => { const st = t, en = t + Math.max(1, Math.round(s.min)); row('Breastfeed', { 'Date': isoOf(D + Math.floor(st / DAY)), 'Start Time': fmtTime(st), 'End Time': fmtTime(en), 'Tags': s.side, 'Notes': k ? '' : notes }); t = en; });
        return; }
      const oz = huckVol(ec) ?? huckVol(sc) ?? huckVol(dur); if (oz == null) return skipped.push([line, L('bottle with no amount', 'biberon sans quantité')]);
      const kind = /formula/i.test(sc) ? 'formula' : /breast/i.test(sc) ? 'breast-milk' : /mixed/i.test(sc) ? 'formula, breast-milk' : '';
      row('Milk', { 'Milk (oz)': String(Math.round(oz * 100) / 100), 'Tags': kind }); return; }
    if (/^diaper|^nappy|^change/.test(type)) {
      const c = (ec || sc).toLowerCase(), wet = /pee|wet|both/.test(c), poo = /poo|dirty|both|mixed/.test(c);
      if (!wet && !poo) return skipped.push([line, L('diaper with no pee or poo', 'couche sans pipi ni caca')]);
      const col = String(dur || '').toLowerCase().match(/yellow|green|brown|black|red|white|orange/);
      row(wet && poo ? 'Diaper - Wet + Poop' : poo ? 'Diaper - Poop' : 'Diaper - Wet', { 'Tags': col ? col[0] : '' }); return; }
    if (/^pump/.test(type)) {
      const sideOfAmt = x => { const m = String(x).trim().match(/^(.*?\d(?:\s*(?:ml|oz))?)\s*(?:\(|\s)?([LR])\)?$/i); return m && !/ml$/i.test(String(x).trim()) ? [m[1], m[2].toUpperCase()] : [x, '']; };
      const l = [sc, sl, ec].map(x => { const [v, sd] = sideOfAmt(x); return { x, v: huckVol(v), s: sd }; }).filter(z => z.v != null);
      const left = l.find(z => z.s === 'L') || l[0], right = l.find(z => z.s === 'R') || (l[1] !== left ? l[1] : null);
      const tot = (left?.v || 0) + (right?.v || 0); if (!tot) return skipped.push([line, L('pumping with no amount', 'tire-lait sans quantité')]);
      row('Pump', { 'End Time': endOf(), 'Milk (oz)': String(Math.round(tot * 100) / 100), 'Left': left ? String(Math.round(left.v * OZ_ML)) + ' ml' : '', 'Right': right ? String(Math.round(right.v * OZ_ML)) + ' ml' : '' }); return; }
    if (/^growth|^measure/.test(type)) { let n = 0;
      if (sc) { row('Weight', { 'Start Time': '', 'Value': sc }); n++; } if (sl) { row('Height', { 'Start Time': '', 'Value': sl, 'Notes': '' }); n++; } if (ec) { row('Head Circumference', { 'Start Time': '', 'Value': ec, 'Notes': '' }); n++; }
      if (!n) skipped.push([line, L('growth with no measurement', 'croissance sans mesure')]); return; }
    if (/^med|^medicine/.test(type)) { row('Meds', { 'Tags': sl, 'Notes': [sc, notes].filter(Boolean).join(' · ') }); return; }
    if (/^temp/.test(type)) { row('Temperature', { 'Value': sc || ec || dur }); return; }
    if (/^solid|^food|^meal/.test(type)) { row(huckMeal(a.min), { 'Tags': [sc, sl, ec].filter(Boolean).join(', ') }); return; }
    if (/tummy/.test(type)) { row('Tummy Time', { 'End Time': endOf() }); return; }
    if (/^bath/.test(type)) { row('Bath', { 'End Time': endOf() }); return; }
    if (/^potty/.test(type)) { row('Potty', { 'Tags': /pee|poo|both/i.test(ec + sc) ? 'in-potty' : '' }); return; }
    if (!type) return skipped.push([line, L('no type', 'pas de type')]);
    row(g(r, 'Type').replace(/\b\w/g, c => c.toUpperCase()), { 'End Time': endOf() });   // anything else: kept as its own category
  });
  // a sleep row that crosses midnight keeps its start date; End Time earlier than Start = the next day, as everywhere else
  const kids = multiKid() ? kidName(kidIdx()) : '';
  if (kids) out.forEach(r => r['Child'] = kids);
  // merge: skip what's already in the log (same kind, start within 10 min) and repeats inside the file
  const have = new Map(); (DATA.allEvents || DATA.events || []).forEach(e => { if (e.st == null) return; const k = e.k + '|' + e.d; (have.get(k) || have.set(k, []).get(k)).push(e.st); });
  const rows = [], dup = { log: 0, file: 0 };
  out.forEach(r => { const st = parseTime(r['Start Time']), D = parseDate(r['Date']), k = catKind(r['Category']) + '|' + D + (r['Category'] === 'Breastfeed' ? '|' + r['Tags'] : '');
    if (st != null && (have.get(catKind(r['Category']) + '|' + D) || []).some(x => Math.abs(x - st) <= 10)) { dup.log++; return; }
    if (st == null && (DATA.events || []).some(e => e.d === D && e.cat === r['Category'] && String(e.raw?.value ?? '') === String(r['Value']))) { dup.log++; return; }
    const kk = k + '|' + (st ?? r['Value']); if (rows.some(x => x._k === kk)) { dup.file++; return; } r._k = kk; rows.push(r); });
  const counts = {}; rows.forEach(r => counts[r['Category']] = (counts[r['Category']] || 0) + 1);
  const ds = rows.map(r => r['Date']).sort();
  return { rows, skipped, dup, counts, from: ds[0], to: ds[ds.length - 1] };
}

let HUCK = null;
function huckPreviewHTML(p){
  if (p.error) return `<p class="err">${esc(p.error)}</p>`;
  const cats = Object.entries(p.counts).sort((a, b) => b[1] - a[1]);
  return `<div class="huckprev"><p><b>${L(`${p.rows.length} entries to add`, `${p.rows.length} entrées à ajouter`)}</b>${p.from ? ` · ${esc(fmtDayShort(parseDate(p.from)))} → ${esc(fmtDayShort(parseDate(p.to)))}` : ''}</p>
    ${cats.length ? `<ul class="huckcats">${cats.map(([c, n]) => `<li><span>${esc(cat(c).icon || '')}</span>${esc(catL(c))}<b>${n}</b></li>`).join('')}</ul>` : ''}
    ${p.dup.log || p.dup.file ? `<p class="hint">${L(`Already in your log, skipped: ${p.dup.log}`, `Déjà dans votre journal, ignorées : ${p.dup.log}`)}${p.dup.file ? L(` · repeated in the file: ${p.dup.file}`, ` · en double dans le fichier : ${p.dup.file}`) : ''}</p>` : ''}
    ${p.skipped.length ? `<details><summary>${L(`${p.skipped.length} row${p.skipped.length > 1 ? 's' : ''} couldn’t be read`, `${p.skipped.length} ligne${p.skipped.length > 1 ? 's' : ''} illisible${p.skipped.length > 1 ? 's' : ''}`)}</summary><ul class="hint">${p.skipped.slice(0, 50).map(([l, why]) => `<li>${L('Line', 'Ligne')} ${l}: ${esc(why)}</li>`).join('')}</ul></details>` : ''}
    <p class="hint">${L('Times are read as this phone’s time zone. Sleeps are filed as naps or nights by time of day and length. Breastfeeds with both sides start on the side listed first.', 'Les heures sont lues dans le fuseau de ce téléphone. Les sommeils sont classés siestes ou nuits selon l’heure et la durée. Les tétées des deux côtés commencent par le côté indiqué en premier.')}${multiKid() ? ' ' + L(`Everything goes to ${kidName(kidIdx())}.`, `Tout va à ${kidName(kidIdx())}.`) : ''}</p>
    <div class="row wrap"><button class="btn primary" style="min-height:44px" data-act="huckGo"${p.rows.length ? '' : ' disabled'}>${L(`Import ${p.rows.length} entries`, `Importer ${p.rows.length} entrées`)}</button><button class="btn" data-act="huckCancel">${L('Cancel', 'Annuler')}</button></div></div>`;
}
async function huckImport(){
  if (!HUCK?.rows?.length) return; const box = $('#huckOut'), btn = $('[data-act="huckGo"]'); if (btn) btn.disabled = true;
  const rows = HUCK.rows.map(r => { const x = toSheetRow(r); delete x._k; if (r['Left']) x['Left'] = r['Left']; if (r['Right']) x['Right'] = r['Right']; if (r['Child']) x['Child'] = r['Child']; return x; });
  let done = 0;
  try { for (let i = 0; i < rows.length; i += 400) { const j = await scriptPost({ token: S.token, action: 'appendMany', rows: rows.slice(i, i + 400) }); if (!j.ok) throw new Error(j.error || 'Endpoint error'); done += j.appended || 0;
      if (box) box.innerHTML = `<p>${L(`Writing… ${done} of ${rows.length}`, `Écriture… ${done} sur ${rows.length}`)}</p>`; } }
  catch (err) { if (box) box.innerHTML = `<p class="err">${esc(L(`Stopped after ${done} of ${rows.length}: ${err.message}. Importing the same file again picks up where it stopped (what’s already in is skipped).`, `Arrêté après ${done} sur ${rows.length} : ${err.message}. Réimporter le même fichier reprend où ça s’est arrêté (ce qui est déjà là est ignoré).`))}</p>`; return; }
  HUCK = null; if (box) box.innerHTML = `<p>✓ ${L(`${done} entries imported.`, `${done} entrées importées.`)}</p>`; toast(L(`✓ ${done} entries from Huckleberry`, `✓ ${done} entrées de Huckleberry`)); syncLive({ quiet: true });
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a || !/^huck/.test(a)) return;
  if (a === 'huckPick') { if (DATA.source !== 'live' || viewOnly()) return toast(L('Connect your Google Sheet first (Settings → Data source).', 'Reliez d’abord votre feuille Google (Réglages → Source de données).'), true);
    if (!scriptAtLeast('1.17')) return toast(L('The import needs Apps Script v1.17: Settings → Setup guide → Copy script, paste it, then deploy a new version.', 'L’import demande Apps Script v1.17 : Réglages → Guide d’installation → Copier le script, collez-le, puis déployez une nouvelle version.'), true);
    return $('#huckFile')?.click(); }
  if (a === 'huckGo') return huckImport();
  if (a === 'huckCancel') { HUCK = null; const b = $('#huckOut'); if (b) b.innerHTML = ''; }
});
document.addEventListener('change', async e => { if (e.target.id !== 'huckFile') return; const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
  HUCK = huckParse(await f.text()); const b = $('#huckOut'); if (b) b.innerHTML = huckPreviewHTML(HUCK); });
