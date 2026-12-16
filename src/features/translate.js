/* ════════════════════════════════════════════════════════════════════════════
   NOTES IN THE APP'S LANGUAGE (v1.47 · Apps Script v1.10)
   Notes are typed in one language; with the app in the other, they show translated (Google Translate, through the
   family's own Apps Script). Each text is translated once and kept in the Sheet's “Translations” tab, so every phone
   and viewer key (only for notes it can see) gets the same result. Private Notes are never sent for translation.
   The Data table and CSV export keep the originals; reports can switch back to them (Original notes).
   ════════════════════════════════════════════════════════════════════════════ */
const LS_TR = 'bld.tr.v1', TR_SCRIPT = '1.10';
let TR = new Map();                 // `${to}\u0001${original}` → translation
let TR_BUSY = false, TR_FAIL = '', TR_USED = false;   // TR_USED: a report used at least one translation (for its footnote)
const trKey = (to, t) => to + '\u0001' + t;
function loadTr(list){ (Array.isArray(list) ? list : []).forEach(x => { if (Array.isArray(x) && x[0] && x[1] != null) TR.set(trKey(x[0], String(x[1]).trim()), String(x[2] ?? '')); }); }
function saveTr(){ lsSet(LS_TR, [...TR].slice(-4000).map(([k, v]) => { const i = k.indexOf('\u0001'); return [k.slice(0, i), k.slice(i + 1), v]; })); }
try { loadTr(lsGet(LS_TR, [])); } catch {}
const trOn = () => S.translateNotes !== false;
const trTo = () => FRL() ? 'fr' : 'en';
/** Rough guess of a note's language from common words: 'en', 'fr' or null (can't tell). */
const EN_W = /\b(the|and|after|before|she|he|her|his|was|with|for|to|of|in|at|on|is|it|but|not|very|then|again|asked|took|ate|slept|woke|went|had|no|so|until|about)\b/gi;
const FR_W = /\b(le|la|les|et|après|avant|elle|il|était|avec|pour|de|du|des|un|une|au|aux|à|très|pas|puis|encore|est|sur|dans|mangé|dormi|réveillé|réveillée|a|en|ne|jusqu|vers)\b/gi;
function langOf(t){ const s = String(t || ''), e = (s.match(EN_W) || []).length, f = (s.match(FR_W) || []).length + (/[éèêàùçœâîôû]/i.test(s) ? 1 : 0); return e > f ? 'en' : f > e ? 'fr' : null; }
/** The note in the app's language when a translation is known. */
function noteTr(text, to = trTo()){
  const t = String(text || '').trim(); if (!t || !trOn()) return { text: t, auto: false };
  const x = TR.get(trKey(to, t)); if (x && x.trim() && x.trim().toLowerCase() !== t.toLowerCase()) return { text: x.trim(), auto: true, orig: t };
  return { text: t, auto: false };
}
/** Plain text for reports (orig = Original notes); counts toward the report's footnote. */
function noteTxt(text, orig = !!S.report?.origNotes){ if (orig) return String(text || ''); const r = noteTr(text); if (r.auto) TR_USED = true; return r.text; }
/** HTML for lists: the translation with a small 🌐 that shows the original on hover / long-press. */
function noteHTML(text){ const r = noteTr(text); return r.auto ? `${esc(r.text)} <span class="trm" title="${esc(L('Translated automatically. Original: ', 'Traduit automatiquement. Original : ') + r.orig)}">🌐</span>` : esc(r.text); }
const trCan = () => !IS_NATIVE && DATA.source === 'live' && !!S.endpoint && !!S.token && !viewOnly() && trOn() && cmpVer(SCRIPT_SEEN || '0', TR_SCRIPT) >= 0;
const trWant = (t, to) => t && t.length <= 2000 && /[a-zà-ÿ]{3}/i.test(t) && !TR.has(trKey(to, t)) && langOf(t) !== to;
/** Ask the script for translations of recent notes (newest first) not yet known in the app's language. */
async function ensureTranslations({ events = null, max = 120, texts = null } = {}){
  if (!trCan() || TR_BUSY || navigator.onLine === false) return 0;
  const to = trTo(), since = todayIdx() - 120;
  const evs = (events || DATA.events.filter(e => e.d >= since)).slice().sort((a, b) => b.s - a.s);
  const want = texts || [...new Set([...evs.map(e => String(e.notes || '').trim()), ...tagTexts(evs, to)])];   // 2.9.7: tags outside the vocabulary too
  const list = want.filter(t => trWant(t, to)).slice(0, max); if (!list.length) return 0;
  TR_BUSY = true; let got = 0;
  try {
    for (let i = 0; i < list.length; i += 40) { const j = await cfgPost({ action: 'translate', to, texts: list.slice(i, i + 40) }); loadTr(j.translations); got += (j.translations || []).length; }
    TR_FAIL = '';
  } catch (err) { TR_FAIL = String(err.message || err); }
  finally { TR_BUSY = false; }
  if (got) { saveTr(); renderView(); if ($('#report')?.classList.contains('on')) renderReport(); }
  return got;
}
/** 2.9.5: every past note, not just the last 120 days: into both languages, 40 per call, until done. Stops cleanly at
    Google's daily limit; tapping again the next day carries on (each note is translated once, kept in the Sheet). */
let TR_BACK = null;   // { done, total } while running
const trBackLeft = () => { const all = [...new Set(DATA.events.map(e => String(e.notes || '').trim()).filter(Boolean))];
  return ['fr', 'en'].flatMap(to => [...new Set([...all, ...tagTexts(DATA.events, to)])].filter(t => trWant(t, to)).map(t => [to, t])); };   // 2.9.7: + tags
async function trBackfill(){
  if (!trCan() || TR_BUSY || TR_BACK) return;
  const left = trBackLeft(); if (!left.length) { toast(L('All notes are already translated', 'Toutes les notes sont déjà traduites')); return; }
  TR_BACK = { done: 0, total: left.length }; TR_BUSY = true; trBackPaint(); let err = '';
  try {
    for (const to of ['fr', 'en']) { const list = left.filter(x => x[0] === to).map(x => x[1]);
      for (let i = 0; i < list.length; i += 40) { const part = list.slice(i, i + 40), j = await cfgPost({ action: 'translate', to, texts: part });
        if (!j.ok) throw new Error(j.error || 'failed');
        loadTr(j.translations); part.forEach(t => { if (!TR.has(trKey(to, t))) TR.set(trKey(to, t), ''); });   // unreadable / skipped: don't ask again
        TR_BACK.done += part.length; saveTr(); trBackPaint(); } }
  } catch (e) { err = String(e.message || e); }
  finally { TR_BUSY = false; }
  const n = TR_BACK.done; TR_BACK = null; renderView(); trBackPaint();
  if (err) toast(/too many|limit|quota/i.test(err) ? L(`${n} translated. Google’s daily translation limit was reached: tap again tomorrow to finish.`, `${n} traduites. La limite quotidienne de Google Traduction est atteinte : touchez de nouveau demain pour finir.`) : L(`Stopped after ${n}: `, `Arrêté après ${n} : `) + err, true);
  else toast(L(`✓ ${n} past note${n === 1 ? '' : 's'} translated`, `✓ ${n} ancienne${n > 1 ? 's' : ''} note${n > 1 ? 's' : ''} traduite${n > 1 ? 's' : ''}`));
}
function trBackHTML(){
  if (!trCan()) return '';
  const n = TR_BACK ? TR_BACK.total - TR_BACK.done : trBackLeft().length;
  return `<div id="trBack" style="margin:6px 0 4px">${TR_BACK ? `<span class="pill">🌐 ${L(`Translating… ${TR_BACK.done} of ${TR_BACK.total}`, `Traduction… ${TR_BACK.done} sur ${TR_BACK.total}`)}</span>`
    : n ? `<button type="button" class="btn sm" data-act="trBack">🌐 ${L(`Translate all past notes and tags (${n})`, `Traduire toutes les anciennes notes et étiquettes (${n})`)}</button> <span class="faint">${L('Notes from before translation was on, both ways. Can take a few minutes; you can keep using the app.', 'Les notes d’avant l’activation de la traduction, dans les deux sens. Peut prendre quelques minutes; l’app reste utilisable.')}</span>`
    : `<span class="faint">✓ ${L('Every note has a translation.', 'Toutes les notes ont une traduction.')}</span>`}</div>`;
}
function trBackPaint(){ const b = $('#trBack'); if (b) b.outerHTML = trBackHTML(); }
/** Report footnote when a translation was used. */
const trFootnote = () => TR_USED ? `<p class="sub" style="font-size:11.5px">🌐 ${L('Notes translated automatically from French (Google Translate); the originals are in the log.', 'Notes traduites automatiquement de l’anglais (Google Traduction); les originaux sont dans le journal.')}</p>` : '';
/** One-off translation of a text (the doctor-visit questions box). */
async function translateText(text, to = trTo()){
  const t = String(text || '').trim(); if (!t) return '';
  if (TR.has(trKey(to, t))) return TR.get(trKey(to, t));
  if (!trCan()) throw new Error(L('Translation needs a connected Sheet with Apps Script v1.10', 'La traduction demande une feuille connectée avec l’Apps Script v1.10'));
  const j = await cfgPost({ action: 'translate', to, texts: [t] }); loadTr(j.translations); saveTr();
  return TR.get(trKey(to, t)) || t;
}
/** Settings line: how translation is doing. */
function trNoteStatus(){
  if (IS_NATIVE) return L('Coming to the app: notes will be translated on the phone itself, so they never leave it.', 'Bientôt dans l’app : les notes seront traduites sur le téléphone même, sans le quitter.');
  const n = [...TR.keys()].filter(k => k.startsWith(trTo() + '\u0001')).length;
  const base = L('Google Translate, through your own Apps Script: each note is translated once and kept in the Sheet’s <b>Translations</b> tab, so both phones (and a viewer key, for the notes it can see) show the same text. Translated notes carry a 🌐; hover or press and hold it for the original. Private notes are never translated. The Data table and CSV keep the originals, and reports have <b>Original notes</b>.',
    'Google Traduction, par votre propre Apps Script : chaque note est traduite une fois et gardée dans l’onglet <b>Translations</b> de la feuille, pour que les deux téléphones (et une clé de lecture, pour les notes qu’elle voit) affichent le même texte. Les notes traduites portent un 🌐; survolez-le ou appuyez longuement pour l’original. Les notes privées ne sont jamais traduites. Le tableau Données et le CSV gardent les originaux, et les rapports ont <b>Notes originales</b>.');
  const st = DATA.source !== 'live' ? L('Works once a Google Sheet is connected.', 'Fonctionne une fois une feuille Google connectée.')
    : cmpVer(SCRIPT_SEEN || '0', TR_SCRIPT) < 0 ? L(`Needs Apps Script v${TR_SCRIPT} (yours: v${SCRIPT_SEEN || '?'}): Data source → Update script.`, `Demande l’Apps Script v${TR_SCRIPT} (le vôtre : v${SCRIPT_SEEN || '?'}) : Source de données → Mettre à jour le script.`)
    : TR_FAIL ? L(`Last try failed: ${esc(TR_FAIL)}`, `Dernier essai échoué : ${esc(TR_FAIL)}`)
    : L(`${n} note${n === 1 ? '' : 's'} translated into English so far.`, `${n} note${n > 1 ? 's' : ''} traduite${n > 1 ? 's' : ''} en français jusqu’ici.`);
  return `${base}<br><b>${st}</b>`;
}
