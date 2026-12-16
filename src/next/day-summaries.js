/* ═══════════════════════════════════════════════════════════════════
   2.9 · DAY SUMMARIES: one long caregiver write-up per day (a Keep note cleaned up by Gemini, 1–2 pages), kept
   apart from the Daily Log so it never slows loading: the Sheet sends the list of dates; a day's text is fetched
   when it's opened. French is made once by the Apps Script (v1.13). Never for viewer keys or reports.
   “Copy for AI” packs the day's entries, score and the summary into one prompt to blend them.
   ═══════════════════════════════════════════════════════════════════ */
const LS_DS = 'bld.daysum.v1', DS_KEEP = 40;   // texts kept on the device (most recently opened)
let DS = (() => { const c = lsGet(LS_DS, null) || {}; return { idx: c.idx || {}, txt: c.txt || {} }; })();   // idx: iso → {words, at, fr}; txt: iso → {text, fr, at, seen}
const dsLive = () => DATA?.source === 'live' && S.endpoint && !viewOnly() && SCRIPT_SEEN && cmpVer(SCRIPT_SEEN, '1.13') >= 0;
const dsOn = () => !viewOnly();
function dsSaveLocal(){
  const keys = Object.keys(DS.txt).sort((a, b) => (DS.txt[b].seen || 0) - (DS.txt[a].seen || 0));
  keys.slice(DS_KEEP).forEach(k => { if (dsLive() && !DS.txt[k].local) delete DS.txt[k]; });   // a text only on this device (not in the Sheet yet) is never dropped
  try { lsSet(LS_DS, DS); } catch { toast(L('This device is out of room for day summaries', 'Plus de place sur cet appareil pour les résumés'), true); }
}
/** From each Sheet load: which days have a summary (no text). */
function dsFromServer(list){
  if (!Array.isArray(list)) return; const idx = {};
  list.forEach(r => { idx[r.date] = { words: r.words, at: r.at, fr: r.fr }; const t = DS.txt[r.date]; if (t && (t.at || 0) < (r.at || 0)) delete DS.txt[r.date]; });
  Object.keys(DS.txt).forEach(k => { if (!idx[k] && DS.txt[k].at) delete DS.txt[k]; });   // deleted on another phone
  DS.idx = idx; dsSaveLocal();
  setTimeout(dsSendLocal, 0); if (F.q) setTimeout(sumLoadAll, 0);   // anything saved only on this device goes to the Sheet now that it can
}
/** Summaries kept only on this device (saved before the Sheet had the v1.13 script, or offline) are sent to the Sheet
    once it can take them. A day the Sheet already has (e.g. from another phone) keeps the Sheet's version. */
let DS_SENDING = false;
async function dsSendLocal(){
  if (DS_SENDING || !dsLive()) return;
  const pend = Object.keys(DS.txt).filter(k => DS.txt[k].local && DS.txt[k].text).sort(); if (!pend.length) return;
  const send = pend.filter(k => !DS.idx[k]), keep = pend.filter(k => DS.idx[k]);
  DS_SENDING = true; let done = 0;
  try {
    for (let i = 0; i < send.length; i += 12) {
      const part = send.slice(i, i + 12), j = await cfgPost({ action: 'daysum', op: 'putMany', items: part.map(k => ({ date: k, text: DS.txt[k].text })), by: ME.name || '' });
      (j.saved || []).forEach(sv => { DS.idx[sv.date] = { words: sv.words, at: sv.at, fr: sv.fr }; if (DS.txt[sv.date]) { DS.txt[sv.date].local = false; DS.txt[sv.date].at = sv.at; } done++; });
      dsSaveLocal();
    }
    keep.forEach(k => { delete DS.txt[k]; }); dsSaveLocal();
    if (done) { toast(L(`✓ ${done} day summar${done === 1 ? 'y' : 'ies'} from this device sent to your Sheet`, `✓ ${done} résumé${done === 1 ? '' : 's'} de cet appareil envoyé${done === 1 ? '' : 's'} à votre feuille`)); dsRefreshDay(); }
  } catch (err) { toast(L('Couldn’t send day summaries to the Sheet yet: ', 'Impossible d’envoyer les résumés à la feuille pour l’instant : ') + (err.message || err), true); }
  DS_SENDING = false;
}
const dsHas = D => !!(DS.idx[isoOf(D)] || DS.txt[isoOf(D)]?.text);
const dsJS = D => { const [y, m, d] = isoOf(D).split('-').map(Number); return new Date(y, m - 1, d, 12); };
const dsWords = t => (String(t || '').match(/\S+/g) || []).length;
const dsDates = () => [...new Set([...Object.keys(DS.idx), ...Object.keys(DS.txt).filter(k => DS.txt[k].text)])].sort();
async function dsFetch(D){
  const k = isoOf(D), have = DS.txt[k];
  if (have?.text != null && (!dsLive() || (have.at || 0) >= (DS.idx[k]?.at || 0)) && (S.lang !== 'fr' || have.fr || !dsLive())) { have.seen = Date.now(); return have; }
  if (!dsLive() || !DS.idx[k]) return have || null;
  const j = await cfgPost({ action: 'daysum', op: 'get', dates: [k], lang: S.lang });
  const it = (j.items || [])[0]; if (!it) return null;
  DS.txt[k] = { text: it.text, fr: it.fr || '', at: it.at, by: it.by, seen: Date.now() }; dsSaveLocal(); return DS.txt[k];
}
async function dsPut(D, text){
  const k = isoOf(D);
  if (dsLive()) { const j = await cfgPost({ action: 'daysum', op: 'put', date: k, text, by: ME.name || '' }); const s = (j.saved || [])[0];
    DS.idx[k] = { words: s?.words ?? dsWords(text), at: s?.at || Date.now(), fr: !!s?.fr }; DS.txt[k] = { text, fr: '', at: s?.at || Date.now(), seen: Date.now() };
    if (s?.fr) { delete DS.txt[k]; await dsFetch(D); } }
  else DS.txt[k] = { text, fr: '', at: 0, seen: Date.now(), local: true };
  dsSaveLocal();
}
async function dsDel(D){
  const k = isoOf(D); if (dsLive()) await cfgPost({ action: 'daysum', op: 'delete', date: k });
  delete DS.idx[k]; delete DS.txt[k]; dsSaveLocal();
}

/* ── the date at the top of a summary: “November 28, 2026 — Daily Log Summary”, “Fri, Nov 28 2026”, “28 novembre 2026”, “2026-11-28” ── */
const DS_MON = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, sept:9, oct:10, nov:11, dec:12,
  janv:1, fevr:2, fev:2, mars:3, avr:4, mai:5, juin:6, juil:7, aout:8, déc:12, dece:12, janvier:1, fevrier:2, avril:4, juillet:7, septembre:9, octobre:10, novembre:11, decembre:12 };
/** A date in a line: with a year (“November 28, 2026”, “28 novembre 2026”, “2026-11-28”), or without one
    (“November 4th - Day 1”, “Nov 4”, “4 novembre”), in which case it's the most recent such day on or before `ref`
    (when the note was written; today by default). `start`: only a date near the start of the line counts (for splitting pasted text). */
function dsLineDate(line, ref = null, start = false){
  const s = String(line || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[*#_>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const iso = (y, mo, d) => (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) ? parseDate(`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`) : null;
  // splitting pasted text: the date has to open the line, optionally after “Day 3 -” or a weekday (not “Called on Nov 3 about…”)
  const near = m => !start || /^(?:(?:day|jour) \d+\s*[-–—:,.]?\s*|(?:mon|tue|wed|thu|fri|sat|sun|lun|mar|mer|jeu|ven|sam|dim)[a-z]*\.?,?\s*)?$/.test(s.slice(0, m.index).trim());
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m && near(m)) return iso(+m[1], +m[2], +m[3]);
  const mon = w => { w = w.replace(/\./g, ''); return DS_MON[w] || DS_MON[w.slice(0, 4)] || DS_MON[w.slice(0, 3)] || null; };
  const first = (re, ok) => { for (const x of s.matchAll(re)) if (ok(x) && near(x)) return x; return null; };
  m = first(/\b([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})\b/g, x => mon(x[1])); if (m) return iso(+m[3], mon(m[1]), +m[2]);
  m = first(/\b(\d{1,2})(?:er)? ([a-z]{3,9})\.? (\d{4})\b/g, x => mon(x[2])); if (m) return iso(+m[3], mon(m[2]), +m[1]);
  // no year: pick it from when the note was written
  let mo = null, d = null;
  m = first(/\b([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?\b(?!:)/g, x => mon(x[1])); if (m) { mo = mon(m[1]); d = +m[2]; }
  else { m = first(/\b(\d{1,2})(?:er)? ([a-z]{3,9})\b/g, x => mon(x[2])); if (m) { mo = mon(m[2]); d = +m[1]; } }
  if (mo == null) return null;
  const r = ref instanceof Date ? ref : new Date(), y = r.getFullYear(), D = iso(y, mo, d), R = parseDate(`${y}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`);
  return D != null && R != null && D > R + 1 ? iso(y - 1, mo, d) : D;
}
/** The date a summary is about: the first line with a date among its first two (a Keep title like “Day 1 - November 4th”,
    then the heading inside the note), if it's a short heading line. */
function dsHeaderDate(text, ref = null){
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 2);
  for (const l of lines) { if (l.length > 120) continue; const d = dsLineDate(l, ref); if (d != null) return d; }
  return null;
}

/* ── showing a summary: paragraphs, with short heading-like lines in bold ── */
function dsHTML(text){
  return String(text || '').split(/\n{2,}/).map(par => {
    const lines = par.split('\n').map(l => l.trimEnd());
    return `<p>${lines.map((l, li) => { const t = l.trim(), head = t && t.length <= 70 && ((li === 0 && lines.length > 1 && t.length <= 40 && !/[.!?,;]$/.test(t) && t.split(/\s+/).length <= 5) || /^#{1,4}\s/.test(t) || /^\*\*.+\*\*$/.test(t) || /:$/.test(t) || (/^[A-ZÀ-Ý0-9 &/()'’,—-]{4,}$/.test(t) && /[A-Z]/.test(t)));
      const clean = esc(t.replace(/^#{1,4}\s*/, '').replace(/^\*\*(.+)\*\*$/, '$1')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      return head ? `<b class="dshead">${clean}</b>` : /^[-•*]\s/.test(t) ? `<span class="dsli">• ${esc(t.replace(/^[-•*]\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</span>` : clean; }).join('<br>')}</p>`;
  }).join('');
}

/* ── the window ── */
let DSV = null;   // { D, mode: 'view' | 'edit' | 'import', orig, draft, items, busy }
const dsTitle = D => `📝 ${fmtDay(D, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`;
async function openDaySum(D, mode = 'view'){
  if (!dsOn()) return;
  DSV = { D, mode, orig: false, busy: true }; dsRender(); openModal('mDaySum');
  try { await dsFetch(D); } catch (err) { toast(L('Couldn’t load the summary: ', 'Impossible de charger le résumé : ') + (err.message || err), true); }
  if (!DSV || DSV.D !== D) return;
  DSV.busy = false; if (DSV.mode === 'view' && !DS.txt[isoOf(D)]?.text) DSV.mode = 'edit'; dsRender();
}
function dsRender(){
  const box = $('#dsBody'); if (!box || !DSV) return;
  const { D, mode } = DSV, k = isoOf(D), t = DS.txt[k], text = t?.text || '';
  $('#dsTitle').textContent = mode === 'import' ? L('📥 Import day summaries', '📥 Importer des résumés') : dsTitle(D);
  if (DSV.busy) { box.innerHTML = `<p class="muted">${L('Loading…', 'Chargement…')}</p>`; return; }
  if (mode === 'import') { box.innerHTML = dsImportHTML(); return; }
  const where = dsLive() ? L('Saved to your Sheet (Day Summaries tab) with a French copy.', 'Enregistré dans votre feuille (onglet Day Summaries) avec une copie en français.')
    : S.endpoint && !dsLive() ? L('Saved on this device. Update the Apps Script to v1.13 to keep summaries in your Sheet.', 'Enregistré sur cet appareil. Mettez l’Apps Script à jour (v1.13) pour garder les résumés dans votre feuille.')
    : L('Saved on this device.', 'Enregistré sur cet appareil.');
  if (mode === 'edit') {
    const draft = DSV.draft ?? text;
    box.innerHTML = `<p class="hint" style="margin-top:0">${L('Paste the day’s write-up (e.g. the Keep note Gemini cleaned up). One per day; it starts with its date, like “November 28, 2026 — Daily Log Summary”.', 'Collez le compte rendu du jour (p. ex. la note Keep nettoyée par Gemini). Un par jour; il commence par sa date, comme « November 28, 2026 — Daily Log Summary ».')}</p>
      <textarea id="dsText" class="dstext" rows="14" placeholder="${esc(fmtDay(D, { month: 'long', day: 'numeric', year: 'numeric' }) + ' — Daily Log Summary')}">${esc(draft)}</textarea>
      <div id="dsWarn"></div>
      <p class="faint dsmeta"><span id="dsCount">${dsWords(draft)}</span> ${L('words', 'mots')} · ${esc(where)}</p>
      <div class="row ds-act"><button type="button" class="btn ghost" data-ds="import">📥 ${L('Import many', 'Importer en lot')}</button><span class="grow"></span>
        ${text ? `<button type="button" class="btn" data-ds="view">${L('Cancel', 'Annuler')}</button>` : `<button type="button" class="btn" data-close>${L('Cancel', 'Annuler')}</button>`}
        <button type="button" class="btn primary" data-ds="save">${L('Save', 'Enregistrer')}</button></div>`;
    dsCheckHeader(); return;
  }
  const fr = S.lang === 'fr' && t?.fr && !DSV.orig, shown = fr ? t.fr : text;
  box.innerHTML = `<div class="dsmeta row"><span class="faint">${dsWords(text)} ${L('words', 'mots')}${t?.by ? ' · ' + esc(t.by) : ''}</span><span class="grow"></span>
      ${S.lang === 'fr' && t?.fr ? `<button type="button" class="btn sm ghost" data-ds="orig">${DSV.orig ? 'Français' : 'Original (English)'}</button>` : ''}</div>
    ${S.lang === 'fr' && !t?.fr ? `<p class="hint">${dsLive() ? 'Traduction en cours de préparation; voici l’original.' : 'Version originale (anglais).'}</p>` : ''}
    <div class="dsread">${dsHTML(shown)}</div>
    <div class="row ds-act"><button type="button" class="btn ghost danger" data-ds="del">🗑</button><span class="grow"></span>
      <button type="button" class="btn" data-ds="copy">📋 ${L('Copy for AI', 'Copier pour l’IA')}</button><button type="button" class="btn primary" data-ds="edit">✏️ ${L('Edit', 'Modifier')}</button></div>`;
}
function dsCheckHeader(){
  const w = $('#dsWarn'); if (!w || !DSV) return; const txt = $('#dsText')?.value || '', hd = dsHeaderDate(txt, dsJS(Math.max(DSV.D, todayIdx())));
  $('#dsCount') && ($('#dsCount').textContent = dsWords(txt));
  if (hd == null || hd === DSV.D) { w.innerHTML = ''; DSV.move = null; return; }
  DSV.move = hd;
  w.innerHTML = `<div class="callout warn">${L(`This summary starts with <b>${esc(fmtDay(hd, { month: 'long', day: 'numeric', year: 'numeric' }))}</b>, but this is <b>${esc(fmtDay(DSV.D, { month: 'long', day: 'numeric', year: 'numeric' }))}</b>.`, `Ce résumé commence par <b>${esc(fmtDay(hd, { month: 'long', day: 'numeric', year: 'numeric' }))}</b>, mais ce jour est le <b>${esc(fmtDay(DSV.D, { month: 'long', day: 'numeric', year: 'numeric' }))}</b>.`)}
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn sm primary" data-ds="savemove">${L(`Save it under ${esc(fmtDay(hd, { month: 'short', day: 'numeric' }))}`, `L’enregistrer au ${esc(fmtDay(hd, { month: 'short', day: 'numeric' }))}`)}</button>
    <button type="button" class="btn sm" data-ds="savehere">${L('Keep it on this day', 'Le garder sur ce jour')}</button></div></div>`;
}
async function dsDoSave(D){
  const text = ($('#dsText')?.value || '').replace(/\s+$/, ''); if (!text.trim()) return toast(L('Nothing to save', 'Rien à enregistrer'), true);
  if (DS.txt[isoOf(D)]?.text && D !== DSV.D && !confirm(L(`${fmtDay(D)} already has a summary. Replace it?`, `${fmtDay(D)} a déjà un résumé. Le remplacer ?`))) return;
  DSV.draft = text; DSV.busy = true; dsRender();
  try { await dsPut(D, text); DSV = { D, mode: 'view', busy: false }; dsRender(); toast(L(`✓ Summary saved for ${fmtDay(D)}`, `✓ Résumé enregistré pour le ${fmtDay(D)}`)); dsRefreshDay(); }
  catch (err) { DSV.busy = false; dsRender(); toast(L('Couldn’t save: ', 'Échec de l’enregistrement : ') + (err.message || err) + L(' (your text is still here)', ' (votre texte est toujours là)'), true); }
}
/** Redraw whatever shows the 📝 button. */
function dsRefreshDay(){ if (VIEW === 'timeline') { try { renderDayView(); } catch {} } if ($('#drawer')?.classList.contains('on')) { try { renderDrawer(); } catch {} } }

/* ── Copy for AI: the day's entries, score and the write-up, with an instruction to blend them ── */
function daySumAIText(D){
  const base = dayLogText(D), t = DS.txt[isoOf(D)];
  if (!t?.text) return base;
  const name = S.profile.name || L('the child', 'l’enfant');
  const instr = L(`Blend these two sources about ${name}'s day into one clean day log. The caregiver's write-up is the main source: keep every detail from it. Use the logged entries to put things in order with their times and to fill gaps; where they disagree, say so rather than choose. Don't invent anything. Start with a short summary (3–5 sentences), then the day in order, then anything notable or different from usual.`,
    `Fusionne ces deux sources sur la journée de ${name} en un seul journal clair. Le compte rendu de l’aidant est la source principale : garde-en tous les détails. Utilise les entrées notées pour remettre les choses dans l’ordre avec leurs heures et combler les trous; si elles se contredisent, dis-le plutôt que de choisir. N’invente rien. Commence par un court résumé (3 à 5 phrases), puis la journée dans l’ordre, puis ce qui est notable ou inhabituel.`);
  const lines = base.split('\n'); lines[0] = instr;
  return lines.join('\n') + `\n\n${L('Caregiver’s write-up', 'Compte rendu de l’aidant')} (${dsWords(t.text)} ${L('words', 'mots')}):\n"""\n${t.text}\n"""`;
}
async function copyDaySum(D){
  try { await dsFetch(D); } catch {}
  const txt = daySumAIText(D);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: txt, title: L('Day log', 'Journal du jour') }); return; }
    await navigator.clipboard.writeText(txt); toast(L('Copied: the entries, score and write-up. Paste it into Gemini or Claude.', 'Copié : entrées, score et compte rendu. Collez-le dans Gemini ou Claude.'));
  } catch (err) { if (err?.name === 'AbortError') return;
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(L('Copied', 'Copié')); } finally { ta.remove(); } }
}

/* ── bulk import: Google Keep (Takeout .zip, or its .json / .html files), text files, or pasted text split at each date heading ── */
/** Shown before importing when the summaries can't go to the Sheet yet. */
function dsWhereWarn(){
  if (dsLive()) return '';
  if (S.endpoint && DATA?.source === 'live') return `<div class="callout warn" style="margin-top:0">${L(`Your Sheet’s Apps Script is <b>v${esc(SCRIPT_SEEN || '?')}</b>. Day summaries need <b>v1.13</b>: until you update it they’re kept <b>on this device only</b> (they’re sent to the Sheet automatically after the update).`, `L’Apps Script de votre feuille est en <b>v${esc(SCRIPT_SEEN || '?')}</b>. Les résumés demandent la <b>v1.13</b> : d’ici la mise à jour, ils sont gardés <b>sur cet appareil seulement</b> (ils seront envoyés à la feuille automatiquement ensuite).`)} <button type="button" class="linkbtn" data-gopane="source">${L('Update →', 'Mettre à jour →')}</button></div>`;
  return `<div class="callout" style="margin-top:0">${L('No Sheet connected: day summaries are kept on this device only.', 'Aucune feuille connectée : les résumés sont gardés sur cet appareil seulement.')}</div>`;
}
function dsImportHTML(){
  const it = DSV.items;
  const warn = dsWhereWarn();
  if (!it) return warn + `<p class="hint" style="margin-top:0">${L('From <b>Google Keep</b>: get your notes with Google Takeout (choose Keep) and pick the .zip, or the .json / .html files inside it. Or paste many summaries at once: each one starts with its date line.', 'Depuis <b>Google Keep</b> : récupérez vos notes avec Google Takeout (choisissez Keep) et sélectionnez le .zip, ou les fichiers .json / .html qu’il contient. Ou collez plusieurs résumés d’un coup : chacun commence par sa ligne de date.')}</p>
    <label class="btn" style="display:inline-flex">📂 ${L('Choose files', 'Choisir des fichiers')}<input type="file" id="dsFiles" multiple accept=".zip,.json,.html,.htm,.txt,.md,application/zip,application/json,text/html,text/plain" hidden></label>
    <div id="dsPicked" class="dspicked" aria-live="polite"></div>
    <textarea id="dsPaste" class="dstext" rows="8" placeholder="November 27, 2026 — Daily Log Summary&#10;…&#10;&#10;November 28, 2026 — Daily Log Summary&#10;…"></textarea>
    <div class="row ds-act"><span class="grow"></span><button type="button" class="btn" data-close>${L('Cancel', 'Annuler')}</button><button type="button" class="btn primary" data-ds="parse">${L('Next', 'Suivant')}</button></div>`;
  const ok = it.filter(x => x.D != null), take = ok.filter(x => x.on);
  return `<p class="hint" style="margin-top:0">${L(`Found <b>${ok.length}</b> day${ok.length === 1 ? '' : 's'}${it.length > ok.length ? ` (${it.length - ok.length} without a date, skipped)` : ''}. Untick any you don’t want.`, `<b>${ok.length}</b> jour${ok.length === 1 ? '' : 's'} trouvé${ok.length === 1 ? '' : 's'}${it.length > ok.length ? ` (${it.length - ok.length} sans date, ignoré${it.length - ok.length === 1 ? '' : 's'})` : ''}. Décochez ceux que vous ne voulez pas.`)}</p>
    <div class="dslist">${it.map((x, i) => `<label class="dsrow${x.D == null ? ' off' : ''}"><input type="checkbox" data-dsi="${i}" ${x.on ? 'checked' : ''} ${x.D == null ? 'disabled' : ''}>
      <span><b>${x.D != null ? esc(fmtDay(x.D, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })) : L('No date found', 'Aucune date trouvée')}</b>
      <small>${esc(x.first.slice(0, 70))} · ${x.words} ${L('words', 'mots')}${x.guess ? ' · ' + L('date from Keep', 'date de Keep') : ''}${x.D != null && dsHas(x.D) ? ' · <em>' + L('replaces the one there', 'remplace celui en place') + '</em>' : ''}</small></span></label>`).join('')}</div>
    <div class="row ds-act"><button type="button" class="btn ghost" data-ds="back">‹ ${L('Back', 'Retour')}</button><span class="grow"></span>
      <button type="button" class="btn primary" data-ds="importgo" ${take.length ? '' : 'disabled'}>${L(`Import ${take.length}`, `Importer ${take.length}`)}</button></div>`;
}
/** Split pasted text into summaries: a new one starts at each short line with a date in it. */
function dsSplit(text){
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), out = []; let cur = null;
  lines.forEach(l => { const t = l.trim(), d = t && t.length <= 120 ? dsLineDate(t, null, true) : null;
    if (d != null && (!cur || cur.lines.some(x => x.trim()))) { cur = { lines: [l] }; out.push(cur); } else { if (!cur) { cur = { lines: [] }; out.push(cur); } cur.lines.push(l); } });
  return out.map(c => c.lines.join('\n').trim()).filter(Boolean);
}
const dsItem = (text, guess = null, ref = null) => { const hd = dsHeaderDate(text, ref), D = hd ?? guess; return { text, D, guess: hd == null && guess != null, first: text.split('\n').map(l => l.trim()).find(Boolean) || '', words: dsWords(text), on: hd != null }; };   // no date line (e.g. a shopping list): unticked
/** Google Keep (Takeout) note: .json { title, textContent, createdTimestampUsec, isTrashed } or .html. */
function dsKeepJSON(s){
  try { const j = JSON.parse(s); if (j.isTrashed) return null;
    const body = j.textContent || (j.listContent || []).map(x => `${x.isChecked ? '☑' : '☐'} ${x.text}`).join('\n');
    const text = [j.title, body].filter(Boolean).join('\n').trim(); if (!text) return null;
    // when it was written (created), not last edited: a clean-up pass weeks later mustn't move it
    const us = Number(j.createdTimestampUsec || j.userEditedTimestampUsec) || 0, when = us ? new Date(us / 1000) : null;
    return dsItem(text, when ? parseDate(`${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`) : null, when);
  } catch { return null; }
}
function dsKeepHTML(s){
  const doc = new DOMParser().parseFromString(s, 'text/html'); doc.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
  const title = doc.querySelector('.title')?.textContent.trim() || '', content = (doc.querySelector('.content') || doc.body)?.textContent || '';
  const text = [title, content.trim()].filter(Boolean).join('\n').trim(); return text ? dsItem(text) : null;
}
/** A small .zip reader (stored or deflated entries) using the browser's own decompressor. */
async function dsUnzip(buf){
  const v = new DataView(buf), u8 = new Uint8Array(buf), out = [];
  let eocd = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(L('Not a .zip file', 'Ce n’est pas un fichier .zip'));
  let p = v.getUint32(eocd + 16, true); const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), lho = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    if (!/\.(json|html?|txt|md)$/i.test(name)) continue;
    const start = lho + 30 + v.getUint16(lho + 26, true) + v.getUint16(lho + 28, true), raw = u8.subarray(start, start + csize);
    let data = raw;
    if (method === 8) data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) continue;
    out.push({ name, text: dec.decode(data) });
  }
  return out;
}
const dsSize = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
function dsPickedMsg(html){ const el = $('#dsPicked'); if (el) el.innerHTML = html; }
/** Right after choosing: how many files, which ones, how big. Nothing is sent anywhere yet. */
function dsShowPicked(){
  const fs = [...($('#dsFiles')?.files || [])]; if (!fs.length) return dsPickedMsg('');
  const size = fs.reduce((a, f) => a + f.size, 0), names = fs.slice(0, 3).map(f => esc(f.name)).join(', ') + (fs.length > 3 ? L(`, and ${fs.length - 3} more`, `, et ${fs.length - 3} de plus`) : '');
  dsPickedMsg(`✓ <b>${L(`${fs.length} file${fs.length === 1 ? '' : 's'} chosen`, `${fs.length} fichier${fs.length === 1 ? '' : 's'} choisi${fs.length === 1 ? '' : 's'}`)}</b> (${dsSize(size)}): ${names}<br><small>${L('Read on this device only. Tap Next to see the days found; nothing is saved until you import.', 'Lus sur cet appareil seulement. Touchez Suivant pour voir les jours trouvés; rien n’est enregistré avant l’importation.')}</small>`);
  const nx = $('#dsBody [data-ds=parse]'); if (nx) nx.textContent = L(`Next (${fs.length} file${fs.length === 1 ? '' : 's'})`, `Suivant (${fs.length} fichier${fs.length === 1 ? '' : 's'})`);
}
async function dsParseInputs(){
  const files = [...($('#dsFiles')?.files || [])], items = [], paste = $('#dsPaste')?.value || '';
  const add = (name, text) => {
    if (/\.json$/i.test(name)) { const it = dsKeepJSON(text); if (it) items.push(it); }
    else if (/\.html?$/i.test(name)) { const it = dsKeepHTML(text); if (it) items.push(it); }
    else dsSplit(text).forEach(t => items.push(dsItem(t)));
  };
  let n = 0;
  for (const f of files) {
    dsPickedMsg(`⏳ ${L(`Reading ${++n} of ${files.length}…`, `Lecture ${n} sur ${files.length}…`)}`);
    if (/\.zip$/i.test(f.name)) { const es = await dsUnzip(await f.arrayBuffer()), json = new Set(es.filter(e => /\.json$/i.test(e.name)).map(e => e.name.replace(/\.json$/i, '')));
      es.forEach(e => { if (/\.html?$/i.test(e.name) && json.has(e.name.replace(/\.html?$/i, ''))) return; add(e.name, e.text); }); }   // Takeout has both: the .json is enough
    else add(f.name, await f.text());
  }
  if (paste.trim()) dsSplit(paste).forEach(t => items.push(dsItem(t)));
  // one per day: the longest wins
  const by = new Map(); items.filter(x => x.D != null).forEach(x => { const c = by.get(x.D); if (!c || x.words > c.words) by.set(x.D, x); });
  return [...[...by.values()].sort((a, b) => a.D - b.D), ...items.filter(x => x.D == null)];
}
async function dsImportGo(){
  const take = (DSV.items || []).filter(x => x.on && x.D != null); if (!take.length) return;
  DSV.busy = true; dsRender(); let done = 0;
  try {
    if (dsLive()) {
      for (let i = 0; i < take.length; i += 12) {
        const part = take.slice(i, i + 12), j = await cfgPost({ action: 'daysum', op: 'putMany', items: part.map(x => ({ date: isoOf(x.D), text: x.text })), by: ME.name || '' });
        (j.saved || []).forEach(s => { DS.idx[s.date] = { words: s.words, at: s.at, fr: s.fr }; delete DS.txt[s.date]; });
        done += part.length; $('#dsBody').innerHTML = `<p class="muted">${L(`Importing… ${done} / ${take.length}`, `Importation… ${done} / ${take.length}`)}</p>`;
      }
    } else take.forEach(x => { DS.txt[isoOf(x.D)] = { text: x.text, fr: '', at: 0, seen: Date.now(), local: true }; done++; });
    dsSaveLocal(); closeModals(); DSV = null; dsRefreshDay();
    toast(dsLive() ? L(`✓ ${done} day summar${done === 1 ? 'y' : 'ies'} imported to your Sheet`, `✓ ${done} résumé${done === 1 ? '' : 's'} importé${done === 1 ? '' : 's'} dans votre feuille`)
      : L(`✓ ${done} imported on this device only (the Sheet needs Apps Script v1.13)`, `✓ ${done} importé${done === 1 ? '' : 's'} sur cet appareil seulement (la feuille demande l’Apps Script v1.13)`), !dsLive());
  } catch (err) { DSV.busy = false; dsRender(); toast(L(`Stopped after ${done}: `, `Arrêté après ${done} : `) + (err.message || err), true); }
}
function openDaySumImport(){ if (!dsOn()) return; DSV = { D: todayIdx(), mode: 'import', busy: false, items: null }; dsRender(); openModal('mDaySum'); }

/* ── events ── */
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-ds]'), open = e.target.closest?.('[data-dsopen]'), cp = e.target.closest?.('[data-dscopy]');
  if (open) { e.stopPropagation(); return openDaySum(+open.dataset.dsopen, open.dataset.dsmode || 'view'); }
  if (cp) { e.stopPropagation(); return copyDaySum(+cp.dataset.dscopy); }
  const st = e.target.closest?.('[data-dsstory]'); if (st) { e.stopPropagation(); closeDrawer?.(); return openStoryAt(+st.dataset.dsstory); }
  if (!b || !DSV) return;
  const a = b.dataset.ds;
  if (a === 'edit') { DSV.mode = 'edit'; DSV.draft = null; dsRender(); setTimeout(() => $('#dsText')?.focus(), 200); }
  else if (a === 'view') { DSV.mode = 'view'; DSV.draft = null; dsRender(); }
  else if (a === 'orig') { DSV.orig = !DSV.orig; dsRender(); }
  else if (a === 'copy') copyDaySum(DSV.D);
  else if (a === 'save') { if (DSV.move != null) return toast(L('Choose where to save it (the date doesn’t match)', 'Choisissez où l’enregistrer (la date ne correspond pas)'), true); dsDoSave(DSV.D); }
  else if (a === 'savemove') dsDoSave(DSV.move);
  else if (a === 'savehere') { DSV.move = null; dsDoSave(DSV.D); }
  else if (a === 'del') { if (!confirm(L(`Delete the summary for ${fmtDay(DSV.D)}?`, `Supprimer le résumé du ${fmtDay(DSV.D)} ?`))) return;
    try { await dsDel(DSV.D); closeModals(); DSV = null; dsRefreshDay(); toast(L('Summary deleted', 'Résumé supprimé')); } catch (err) { toast(err.message || String(err), true); } }
  else if (a === 'import') { DSV = { D: DSV.D, mode: 'import', busy: false, items: null }; dsRender(); }
  else if (a === 'parse') { b.disabled = true; try { DSV.items = await dsParseInputs(); if (!DSV.items.length) { b.disabled = false; dsShowPicked(); return toast(L('No summaries found', 'Aucun résumé trouvé'), true); } dsRender(); } catch (err) { b.disabled = false; dsPickedMsg(''); toast(err.message || String(err), true); } }
  else if (a === 'back') { DSV.items = null; dsRender(); }
  else if (a === 'importgo') dsImportGo();
});
document.addEventListener('change', e => { if (e.target.id === 'dsFiles') dsShowPicked(); });
document.addEventListener('change', e => { const c = e.target.closest?.('[data-dsi]'); if (!c || !DSV?.items) return; DSV.items[+c.dataset.dsi].on = c.checked; const n = DSV.items.filter(x => x.on && x.D != null).length;
  const go = $('#dsBody [data-ds=importgo]'); if (go) { go.disabled = !n; go.textContent = L(`Import ${n}`, `Importer ${n}`); } });
document.addEventListener('input', e => { if (e.target.id === 'dsText') { DSV && (DSV.draft = e.target.value); dsCheckHeader(); } });

/* ── where it shows: the day view and the day panel get a 📝 / 📋 row; days with a summary can be reached even before the first log (dvFirstDay) ── */
/* 0.3.1 (app): always one row, never wrapping: equal buttons with short labels; the word count sits under “Summary”. */
const dsBar = D => { if (!dsOn()) return '';
  const hit = F.q && sumMatch(D, F.q.toLowerCase()), has = dsHas(D), w = DS.idx[isoOf(D)]?.words;
  const lab = (ic, t, sub) => `<span class="dsl">${ic} ${t}</span>${sub ? `<small class="dsw">${sub}</small>` : ''}`;
  return `<div class="dsbar${hit ? ' hit' : ''}" data-noswipe>${hit ? `<span class="pill dsmatch">🔎 ${L(`“${esc(F.q)}” is in the summary`, `« ${esc(F.q)} » est dans le résumé`)}</span>` : ''}<div class="dsbtns">${has
    ? `<button type="button" class="btn sm dshas" data-dsopen="${D}" title="${esc(L('Day summary', 'Résumé du jour'))}">${lab('📝', L('Summary', 'Résumé'), w ? `${w.toLocaleString(FRL() ? 'fr-CA' : 'en-CA')} ${L('words', 'mots')}` : '')}</button>`
    : `<button type="button" class="btn sm ghost" data-dsopen="${D}" data-dsmode="edit" title="${esc(L('Add a day summary', 'Ajouter un résumé du jour'))}">${lab('＋', L('Summary', 'Résumé'))}</button>`}<button type="button" class="btn sm ghost" data-dscopy="${D}" title="${esc(L('The day’s entries, score and summary as one text for an AI assistant', 'Les entrées, le score et le résumé du jour en un texte pour un assistant IA'))}">${lab('📋', L('Copy for AI', 'Copier pour IA'))}</button>${has ? `<button type="button" class="btn sm ghost" data-dsstory="${D}" title="${esc(L('In the story', 'Dans l’histoire'))}">${lab('📖', L('Story', 'Histoire'))}</button>` : ''}</div></div>`; };
{ const base = renderDayView; renderDayView = function(){ base(); $$('#dayView .dsbar').forEach(x => x.remove());   // 3.2.1: the day view keeps its card when changing day, so the old bar has to go
  const c = $('#dayView .dvcard .dvnav'); if (c && dvOn()) c.insertAdjacentHTML('afterend', dsBar(dvDay())); }; }
{ const base = renderDrawer; renderDrawer = function(){ base(); $$('#drBody > .dsbar').forEach(x => x.remove()); if (drawerDay != null && $('#drBody')) $('#drBody').insertAdjacentHTML('afterbegin', dsBar(drawerDay)); }; }
