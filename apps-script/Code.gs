// CribSheets — Apps Script v1.18 — private endpoint for your Google Sheet (read, quick-log, edits, timestamps)
// Nothing personal lives in this code. The secret and the viewer keys are kept in this project's Script Properties
// (⚙ Project Settings → Script properties), set by the dashboard the first time it connects and by its Sharing screen.
// To update the script: replace ALL of this file with the new version, then Deploy → Manage deployments → ✏️ → New version.
const props_ = () => PropertiesService.getScriptProperties();
const secret_ = () => props_().getProperty('SECRET') || '';
const viewers_ = () => { try { return JSON.parse(props_().getProperty('VIEWERS') || '{}') || {}; } catch (err) { return {}; } };
const SECRET_MIN = 16;
// Optional read-only viewer keys (e.g. for a caseworker), created in the dashboard (Settings → Sharing) and stored here.
// Rows in an excluded category are removed HERE, before anything leaves Google, and the viewer's dashboard and reports
// show a "Not included: …" line naming those categories. Each key: { label, exclude: [...], from, child, childName, blank }.
const PRIVATE_COL = /^\s*priv(ate|é|e)/i;   // private columns, never sent to viewer keys (v1.8)
const SHEET_NAME = 'Daily Log';                     // tab holding one row per event
const SCRIPT_VERSION = '1.18';                       // the dashboard checks this to tell you when to redeploy

// Planned visits from your Google Calendar (optional). Timed events whose title matches VISIT_MATCH, from 60 days back
// to 60 days ahead, let the dashboard pick the right day template before the visit is logged. Only the date, start and
// end are sent: never titles, places or descriptions, and never to viewer keys.
// CALENDARS: 'shown' = every calendar ticked in your Google Calendar (your own and shared ones, e.g. a family calendar);
// or a list of calendar names or IDs, e.g. ['primary', 'Famille']; or '' to turn it off.
const CALENDARS = 'shown';
const VISIT_MATCH = /\bvisit|\bvisite/i;            // titles that count as an off-site visit…
const NOT_VISIT = /cancel|annul/i;                  // …unless they also match this
// Visits at home (e.g. the social worker coming over): put “à domicile” or “à la maison” in the title. They're not
// time away: the dashboard treats them like an appointment at home (no car naps) and asks once if they're for the child.
const HOME_VISIT = /domicile|[àa] la maison|chez nous|at home|home[ -]?visit/i;
// What a title means is decided by the part before a dash, so “Home visit - Marie (TS)” or “Visite parents et Ava - Julie”
// can carry names or notes after it without changing anything; if that part says nothing, the whole title is used.
function eventKind_(t) {
  if (NOT_VISIT.test(t)) return null;
  const head = String(t).split(/\s+[-–—]\s+/)[0];
  for (const p of head === t ? [t] : [head, t]) {
    if (HOME_VISIT.test(p)) return 'home';
    if (APPOINTMENTS && APPT_MATCH.test(p)) return 'appt';
    if (VISIT_MATCH.test(p)) return 'visit';
  }
  return null;
}
// Appointments (v1.4): timed events that look like a doctor, dentist, clinic or vaccine appointment, from the same calendars.
// The dashboard asks once whether each one is for the child; only then does it plan the day around it. For that question it
// needs the title and calendar name (and, to show when you tap it, its place and description), so those are sent for these events only, to the family's key only (never to viewer keys).
// Set APPOINTMENTS = false to turn this off.
const APPOINTMENTS = true;
const APPT_MATCH = /m[ée]decin|m[ée]dical|docteur|doctor|\bdr\b|p[ée]diatr|pediatr|dentist|dentiste|orthodont|clsc|clinique|clinic|vaccin|rendez-vous|\brdv\b|appointment|\bappt\b|optom|ophtalm|audiolog|orthophon|physio|ergoth|h[ôo]pital|hospital|urgence|checkup|check-up|bilan de sant[ée]/i;

const ALL_KIDS_ = ['all', 'both', 'everyone', 'tous', 'toutes', 'les deux', 'kids', 'enfants'];
const kidNames_ = c => String(c || '').toLowerCase().split(/\s*(?:,|;|&|\+|\/|\band\b|\bet\b)\s*/).map(x => x.trim()).filter(String);
/** Does a Child cell belong to one of these names? Blank cells count when blankOk. */
const kidMatch_ = (cell, keys, blankOk) => { const n = kidNames_(cell); return n.length ? n.some(x => ALL_KIDS_.indexOf(x) >= 0 || keys.indexOf(x) >= 0) : !!blankOk; };

function out_(obj, cb) {
  const json = JSON.stringify(obj);
  if (cb && /^[A-Za-z_$][\w$.]*$/.test(cb))   // optional JSONP fallback for strict browsers
    return ContentService.createTextOutput(cb + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
const sheet_ = () => SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
const headers_ = sh => sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => String(h).trim());
// "Logged At" column (created on first use): when each row was first entered — shows entries were kept in real time.
function loggedCol_(sh) {
  const h = headers_(sh); let c = h.indexOf('Logged At') + 1;
  if (!c) { c = h.length + 1; sh.getRange(1, c).setValue('Logged At'); }
  return c;
}

// Shared settings (v1.3). Two tabs, created automatically on first use:
//  • Config: one row per setting — Key | Value (JSON) | Updated At | Updated By. Child profiles, templates, targets…
//    are best changed from the dashboard; the JSON is there so nothing is lost.
//  • Medications: one row per medication — easy to read and edit by hand.
// Only the family's own key reads or writes these; viewer keys never receive them.
const CONFIG_SHEET = 'Config', MEDS_SHEET = 'Medications';
const MED_COLS = ['Child', 'Name', 'Dose', 'Times', 'From', 'Until', 'Note', 'Updated At', 'Updated By'];
function tab_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(); let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@'); sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
// v1.12: family trees (first names only) in two tabs. Rows are merged by key: the newer “Updated At” wins, and a
// deleted row stays as a tombstone (Deleted = 1) so another phone can't bring it back. Never sent to viewer keys.
const FAM_P = 'Family People', FAM_L = 'Family Links';
// v1.18: Contact (birth-family contact status) and Into (the person a merged-away record became) on Family People.
const FAM_PC = ['ID', 'Tree', 'Name', 'Sex', 'Born', 'Died', 'Order', 'Side', 'Note', 'Contact', 'Into', 'Updated At', 'Deleted'];
const FAM_LC = ['A', 'B', 'Type', 'Kind', 'Start', 'End', 'Note', 'Was', 'Updated At', 'Deleted'];
const FAM_PK = { ID:'id', Tree:'tree', Name:'name', Sex:'sex', Born:'born', Died:'died', Order:'order', Side:'side', Note:'note', Contact:'contact', Into:'into', 'Updated At':'at', Deleted:'del' };
const FAM_LK = { A:'a', B:'b', Type:'type', Kind:'kind', Start:'start', End:'end', Note:'note', Was:'was', 'Updated At':'at', Deleted:'del' };
const famKey_ = (r, links) => links ? r.a + '|' + r.b + '|' + r.type : r.id;
function famRead_(name, cols, keys) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); if (!sh || sh.getLastRow() < 2) return [];
  const h = headers_(sh);
  return sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getDisplayValues().filter(r => r.some(c => String(c).trim() !== ''))
    .map(r => { const o = {}; h.forEach((k, i) => { if (keys[k]) o[keys[k]] = r[i]; }); o.at = Number(o.at) || 0; o.del = o.del === '1' || o.del === 'TRUE'; return o; });
}
function readFamily_() { return { people: famRead_(FAM_P, FAM_PC, FAM_PK), links: famRead_(FAM_L, FAM_LC, FAM_LK) }; }
function famWrite_(name, cols, keys, incoming, links) {
  const cur = famRead_(name, cols, keys), map = {}, order = [];
  cur.forEach(r => { const k = famKey_(r, links); if (!(k in map)) order.push(k); map[k] = r; });
  (incoming || []).forEach(r => { const k = famKey_(r, links); if (!k || k === '||') return;
    if (!(k in map)) { order.push(k); map[k] = r; } else if ((Number(r.at) || 0) > (map[k].at || 0)) map[k] = r; });
  const sh = tab_(name, cols), h = headers_(sh);
  cols.forEach(c => { if (h.indexOf(c) < 0) { sh.getRange(1, h.length + 1).setValue(c); sh.getRange(1, h.length + 1).setFontWeight('bold'); h.push(c); } });   // v1.18: new columns on an older tab
  const vals = order.map(k => h.map(c => { if (!keys[c]) return ''; const v = map[k][keys[c]]; return c === 'Deleted' ? (v ? '1' : '') : v == null ? '' : String(v); }));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  if (vals.length) sh.getRange(2, 1, vals.length, h.length).setNumberFormat('@').setValues(vals);
}
function writeFamily_(people, links) {
  famWrite_(FAM_P, FAM_PC, FAM_PK, people, false); famWrite_(FAM_L, FAM_LC, FAM_LK, links, true);
  return readFamily_();
}

// v1.14: Money: expenses ($5/day for the child, parking, meals…), trips for mileage, stipend and QPIP deposits, other
// income. One row per record, merged by ID like the family tabs (newer Updated At wins, deletions stay as tombstones).
// Never sent to viewer keys.
const MONEY_SHEET = 'Money';
const MONEY_C = ['ID', 'Kind', 'Date', 'Amount', 'Type', 'Who', 'For', 'From', 'To', 'Km', 'Way', 'Note', 'Child', 'Claim', 'Claimed', 'Updated At', 'By', 'Deleted'];
const MONEY_K = { ID:'id', Kind:'kind', Date:'date', Amount:'amount', Type:'type', Who:'who', For:'for', From:'from', To:'to', Km:'km', Way:'way', Note:'note', Child:'child', Claim:'claim', Claimed:'claimed', 'Updated At':'at', By:'by', Deleted:'del' };
function readMoney_() { return famRead_(MONEY_SHEET, MONEY_C, MONEY_K); }
function writeMoney_(rows) {
  const cur = readMoney_(), map = {}, order = [];
  cur.forEach(r => { if (!(r.id in map)) order.push(r.id); map[r.id] = r; });
  (rows || []).forEach(r => { if (!r || !r.id) return; if (!(r.id in map)) { order.push(r.id); map[r.id] = r; } else if ((Number(r.at) || 0) > (map[r.id].at || 0)) map[r.id] = r; });
  const sh = tab_(MONEY_SHEET, MONEY_C), vals = order.map(k => MONEY_C.map(c => { const v = map[k][MONEY_K[c]]; return c === 'Deleted' ? (v ? '1' : '') : v == null ? '' : String(v); }));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  if (vals.length) sh.getRange(2, 1, vals.length, MONEY_C.length).setNumberFormat('@').setValues(vals);
  return readMoney_();
}
// v1.16: App use: one row per device per day (who, platform, opens, refreshes, minutes on screen, entries logged).
// Each device sends its own day totals; the row for that device and day is replaced. Never sent to viewer keys.
const USAGE_SHEET = 'App Use';
const USAGE_C = ['Date', 'Device', 'Who', 'Platform', 'Opens', 'Refreshes', 'Active Min', 'Entries', 'Updated At'];
const USAGE_K = { Date:'date', Device:'device', Who:'who', Platform:'platform', Opens:'opens', Refreshes:'refreshes', 'Active Min':'min', Entries:'logs', 'Updated At':'at' };
function readUsage_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USAGE_SHEET); if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues(), h = v.shift();
  return v.filter(r => r[0]).map(r => { const o = {}; h.forEach((c, i) => { if (USAGE_K[c]) o[USAGE_K[c]] = r[i]; }); return o; });
}
function writeUsage_(rows, viewerWho) {
  const sh = tab_(USAGE_SHEET, USAGE_C), n = sh.getLastRow() - 1, cur = n > 0 ? sh.getRange(2, 1, n, USAGE_C.length).getDisplayValues() : [], at = {};
  cur.forEach((r, i) => { at[r[0] + '|' + r[1]] = i; });
  (rows || []).slice(0, 60).forEach(r => { if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.date)) || !r.device) return;
    const row = [String(r.date), String(r.device).slice(0, 40), String(viewerWho || r.who || '').slice(0, 60), String(r.platform || '').slice(0, 40),
      String(Number(r.opens) || 0), String(Number(r.refreshes) || 0), String(Math.round((Number(r.min) || 0) * 10) / 10), String(Number(r.logs) || 0), new Date().toISOString()];
    const k = row[0] + '|' + row[1]; if (k in at) cur[at[k]] = row; else { at[k] = cur.length; cur.push(row); } });
  if (cur.length) sh.getRange(2, 1, cur.length, USAGE_C.length).setNumberFormat('@').setValues(cur);
}
// Driving distance (one way, km) between two addresses, from Google Maps (no API key needed). v1.15: addresses are looked up
// in Canada first, and Google's alternative routes come back too (the first is the one Google recommends), with the
// addresses it actually matched, so a wrong match shows. Cached for 6 hours; the dashboard remembers each pair of places.
function distance_(from, to) {
  from = String(from || '').trim(); to = String(to || '').trim(); if (!from || !to) throw new Error('Two addresses are needed');
  const key = 'km2:' + hash_(from.toLowerCase() + '|' + to.toLowerCase()), cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const d = Maps.newDirectionFinder().setOrigin(from).setDestination(to).setMode(Maps.DirectionFinder.Mode.DRIVING).setRegion('ca').setAlternatives(true).getDirections();
  const routes = ((d && d.routes) || []).map(r => { const leg = r.legs && r.legs[0]; return leg ? { km: Math.round(leg.distance.value / 100) / 10, min: Math.round((leg.duration && leg.duration.value || 0) / 60), via: String(r.summary || ''), from: leg.start_address || from, to: leg.end_address || to } : null; }).filter(Boolean);
  if (!routes.length) throw new Error('Google Maps found no route between those addresses');
  const out = { km: routes[0].km, min: routes[0].min, from: routes[0].from, to: routes[0].to, routes: routes.slice(0, 3) };
  cache.put(key, JSON.stringify(out), 21600); return out;
}

// v1.13: Day Summaries: one long caregiver write-up per day (e.g. a Keep note cleaned up by Gemini), kept in English with
// a French translation made once. GET carries only the list of dates; the text is fetched when a day is opened.
// Never sent to viewer keys.
const DS_SHEET = 'Day Summaries', DS_COLS = ['Date', 'Text', 'Text FR', 'Words', 'Updated At', 'By'], DS_TR_MAX = 30000;
function dsRows_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DS_SHEET); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, DS_COLS.length).getDisplayValues().map((r, i) => ({ row: i + 2, date: r[0], text: r[1], fr: r[2], words: Number(r[3]) || 0, at: Number(r[4]) || 0, by: r[5] })).filter(r => r.date);
}
function dsIndex_() { return dsRows_().map(r => ({ date: r.date, words: r.words, at: r.at, fr: !!r.fr })); }
/** Translate a long text paragraph by paragraph, in pieces Google Translate accepts. */
function trLong_(text, to) {
  const parts = [], lines = String(text).split('\n'); let cur = '';
  lines.forEach(l => { if ((cur + '\n' + l).length > 4500 && cur) { parts.push(cur); cur = l; } else cur = cur ? cur + '\n' + l : l; });
  if (cur) parts.push(cur);
  return parts.map(p2 => p2.trim() ? LanguageApp.translate(p2, 'en', to) : p2).join('\n');
}
const dsWords_ = t => (String(t).match(/\S+/g) || []).length;
function dsPut_(items, by, translate) {
  const sh = tab_(DS_SHEET, DS_COLS), have = {}; dsRows_().forEach(r => { have[r.date] = r; });
  const saved = [];
  (items || []).forEach(it => {
    const date = String(it.date || '').trim(), text = String(it.text || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    let fr = '';
    if (translate && text.length <= DS_TR_MAX) { try { fr = trLong_(text, 'fr'); } catch (err) { fr = ''; } }
    const at = Date.now(), vals = [[date, text, fr, String(dsWords_(text)), String(at), String(by || '')]];
    const r = have[date] ? have[date].row : sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, DS_COLS.length).setNumberFormat('@').setValues(vals);
    have[date] = { row: r }; saved.push({ date, at, words: dsWords_(text), fr: !!fr });
  });
  return saved;
}
function dsGet_(dates, lang) {
  const want = {}; (dates || []).forEach(d => { want[d] = true; });
  let budget = 2;   // French made on demand for summaries imported in bulk, a couple per call
  return dsRows_().filter(r => want[r.date]).map(r => {
    if (lang === 'fr' && !r.fr && r.text && budget > 0 && r.text.length <= DS_TR_MAX) { budget--;
      try { r.fr = trLong_(r.text, 'fr'); SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DS_SHEET).getRange(r.row, 3).setValue(r.fr); } catch (err) {} }
    return { date: r.date, text: r.text, fr: r.fr, at: r.at, by: r.by, words: r.words };
  });
}
function dsDelete_(date) {
  const r = dsRows_().find(x => x.date === date); if (!r) return false;
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DS_SHEET).deleteRow(r.row); return true;
}

// v1.10: automatic translation of Notes (English ⇄ French) with Google Translate (LanguageApp), each text translated
// once and kept in a “Translations” tab. Private Notes are never sent here.
const TR_SHEET = 'Translations', TR_COLS = ['To', 'Original', 'Translation', 'At'], TR_MAX = 40, TR_LEN = 2000;
function readTranslations_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TR_SHEET); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().filter(r => r[0] && r[1]);
}
function translate_(texts, to) {
  if (to !== 'fr' && to !== 'en') return { ok: false, error: 'to must be fr or en' };
  const have = {}; readTranslations_().forEach(r => { if (r[0] === to) have[r[1]] = r[2]; });
  const out = [], add = [], seen = {};
  (texts || []).map(t => String(t || '').trim()).filter(t => t && t.length <= TR_LEN).slice(0, TR_MAX).forEach(t => {
    if (seen[t]) return; seen[t] = true;
    if (t in have) { out.push([to, t, have[t]]); return; }
    let tr = '';
    try { tr = LanguageApp.translate(t, '', to); } catch (err) { if (!out.length && !add.length) throw err; return; }
    add.push([to, t, tr, new Date().toISOString()]); out.push([to, t, tr]);
  });
  if (add.length) { const sh = tab_(TR_SHEET, TR_COLS); sh.getRange(sh.getLastRow() + 1, 1, add.length, 4).setValues(add); }
  return { ok: true, translations: out, added: add.length };
}
function readConfig_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG_SHEET), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues().forEach(r => { if (!r[0]) return; let v; try { v = JSON.parse(r[1]); } catch (err) { v = r[1]; } out[r[0]] = { value: v, updated: r[2], by: r[3] }; });
  return out;
}
function readMeds_() {   // null = no Medications tab yet
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MEDS_SHEET); if (!sh) return null;
  if (sh.getLastRow() < 2) return [];
  const h = headers_(sh);
  return sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getDisplayValues().filter(r => r.some(c => String(c).trim() !== '')).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
function writeConfig_(items, by) {
  const sh = tab_(CONFIG_SHEET, ['Key', 'Value', 'Updated At', 'Updated By']), now = new Date().toISOString(), out = {};
  const keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(r => r[0]) : [];
  items.forEach(it => { const row = [it.key, JSON.stringify(it.value), now, by || ''], i = keys.indexOf(it.key);
    if (i >= 0) sh.getRange(i + 2, 1, 1, 4).setValues([row]); else { sh.appendRow(row); keys.push(it.key); }
    out[it.key] = now; });
  return out;
}
function writeMeds_(rows, by) {
  const sh = tab_(MEDS_SHEET, MED_COLS), now = new Date().toISOString();
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  const vals = rows.map(r => MED_COLS.map(c => c === 'Updated At' ? now : c === 'Updated By' ? (r['Updated By'] || by || '') : (r[c] == null ? '' : String(r[c]))));
  if (vals.length) sh.getRange(2, 1, vals.length, MED_COLS.length).setValues(vals);
  return now;
}

function calendars_() {
  if (!CALENDARS) return [];
  if (CALENDARS === 'shown') return CalendarApp.getAllCalendars().filter(c => !c.isHidden() && c.isSelected());
  return [].concat(CALENDARS).flatMap(k => k === 'primary' ? [CalendarApp.getDefaultCalendar()]
    : [CalendarApp.getCalendarById(k)].concat(CalendarApp.getCalendarsByName(k))).filter(Boolean);
}
function plannedVisits_(withTitles) {
  const tz = Session.getScriptTimeZone(), now = Date.now(), f = (d, p) => Utilities.formatDate(d, tz, p), seen = {}, out = [];
  calendars_().forEach(cal => cal.getEvents(new Date(now - 60 * 864e5), new Date(now + 60 * 864e5)).forEach(ev => {
    if (ev.isAllDayEvent() || eventKind_(ev.getTitle()) !== 'visit') return;   // “Visite médicale” is an appointment; home visits aren't time away
    const v = { date: f(ev.getStartTime(), 'yyyy-MM-dd'), start: f(ev.getStartTime(), 'HH:mm'), end: f(ev.getEndTime(), 'HH:mm') };
    const key = v.date + ' ' + v.start + ' ' + v.end; if (seen[key]) return; seen[key] = 1;   // same visit in two calendars counts once
    out.push(withTitles ? Object.assign(v, { title: ev.getTitle(), calendar: cal.getName() }) : v);
  }));
  return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
const hash_ = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function appointments_() {
  if (!APPOINTMENTS) return [];
  const tz = Session.getScriptTimeZone(), now = Date.now(), f = (d, p) => Utilities.formatDate(d, tz, p), seen = {}, out = [];
  calendars_().forEach(cal => cal.getEvents(new Date(now - 14 * 864e5), new Date(now + 60 * 864e5)).forEach(ev => {
    const t = ev.getTitle();
    const kind = eventKind_(t), home = kind === 'home';
    if (ev.isAllDayEvent() || !(kind === 'appt' || home)) return;
    const a = { date: f(ev.getStartTime(), 'yyyy-MM-dd'), start: f(ev.getStartTime(), 'HH:mm'), end: f(ev.getEndTime(), 'HH:mm'), title: t, calendar: cal.getName(), home: home,
      where: String(ev.getLocation() || '').slice(0, 200), desc: String(ev.getDescription() || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400) };   // v1.9: shown when you tap it (family key only)
    const key = a.date + ' ' + a.start + ' ' + t; if (seen[key]) return; seen[key] = 1;   // the same event in two calendars counts once
    a.id = hash_(String(ev.getId()) + '|' + a.date + ' ' + a.start);   // stable per event and time: moving it asks again
    out.push(a);
  }));
  return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
// Run once from the editor (▸ Run) to approve calendar access and see which events count as visits or appointments, and from which calendar.
function checkCalendar() {
  Logger.log('Calendars read: ' + calendars_().map(c => c.getName()).join(', '));
  Logger.log('Visits: ' + JSON.stringify(plannedVisits_(true), null, 1));
  Logger.log('Appointments: ' + JSON.stringify(appointments_(), null, 1));
}

// READ — GET …/exec?token=SECRET  →  { ok, headers, rows, planned }
function doGet(e) {
  const p = (e && e.parameter) || {};
  const SECRET = secret_();
  if (!SECRET) return out_({ ok: false, unclaimed: true, scriptVersion: SCRIPT_VERSION, error: 'Not connected yet: paste this script’s URL into the dashboard (Settings → Data source).' }, p.callback);
  const viewer = p.token && p.token !== SECRET ? viewers_()[p.token] : null;
  if (p.token !== SECRET && !viewer) return out_({ ok: false, error: 'Unauthorized: token mismatch' }, p.callback);
  const sh = sheet_();
  if (!sh) return out_({ ok: false, error: 'Tab "' + SHEET_NAME + '" not found' }, p.callback);
  const values = sh.getDataRange().getDisplayValues();          // exactly what you see
  const headers = values.shift().map(h => String(h).trim());
  let data = values.map((r, i) => { r._row = i + 2; return r; }).filter(r => r.some(c => String(c).trim() !== ''));   // _row = sheet row (for edits)
  let scope = null;
  if (viewer) {                                                 // read-only key: filter before sending
    const ex = (viewer.exclude || []).map(c => String(c).trim().toLowerCase());
    const cat = headers.indexOf('Category'), date = headers.indexOf('Date'), from = viewer.from ? new Date(viewer.from) : null;
    data = data.filter(r => !(cat >= 0 && ex.indexOf(String(r[cat]).trim().toLowerCase()) >= 0)
      && !(from && date >= 0 && new Date(r[date]) < from));
    const kc = headers.indexOf('Child');
    if (viewer.child && kc >= 0) {                              // one child only; sibling names are removed from shared rows
      const keys = viewer.child.map(k => String(k).toLowerCase());
      data = data.filter(r => kidMatch_(r[kc], keys, viewer.blank)).map(r => { const c = r.slice(); c[kc] = viewer.childName || ''; c._row = r._row; return c; });
    }
    scope = { label: viewer.label || 'Viewer', excluded: viewer.exclude || [], from: viewer.from || '', child: viewer.childName || '' };
  }
  // v1.8: “Private Notes” (and any column whose name starts with Private / Privé) is for the family only: never sent to a viewer key
  const shown = headers.map((h, i) => viewer && PRIVATE_COL.test(h) ? -1 : i).filter(i => i >= 0);
  const rows = data.map(r => Object.assign(Object.fromEntries(shown.map(i => [headers[i], r[i]])), viewer ? {} : { _row: r._row }));
  let planned = [], calError = '';
  if (!viewer) try { planned = plannedVisits_(); } catch (err) { calError = String(err.message || err); }
  let appts = [];
  if (!viewer) try { appts = appointments_(); } catch (err) { calError = calError || String(err.message || err); }
  const shared = viewer ? {} : { config: readConfig_(), meds: readMeds_(), appts: appts };
  if (!viewer) try { shared.family = readFamily_(); } catch (err) {}   // v1.12: never to viewer keys
  if (!viewer) try { shared.daySums = dsIndex_(); } catch (err) {}     // v1.13: the dates only, never to viewer keys
  if (!viewer) try { shared.money = readMoney_(); } catch (err) {}      // v1.14: never to viewer keys
  if (!viewer) try { shared.usage = readUsage_(); } catch (err) {}      // v1.16: never to viewer keys
  // v1.10: saved translations; a viewer key only gets those of the notes it can see
  try { const tr = readTranslations_(), notes = {}; rows.forEach(r => { if (r.Notes) notes[String(r.Notes).trim()] = 1; });
    shared.translations = viewer ? tr.filter(t => notes[t[1]]) : tr; } catch (err) {}
  return out_(Object.assign({ ok: true, headers: shown.map(i => headers[i]), rows: rows, viewer: scope, planned: planned, calError: calError, scriptVersion: SCRIPT_VERSION, generated: new Date().toISOString() }, shared), p.callback);
}

// WRITE (Quick Log) — POST {token, action: 'append' | 'end', row: {Header: value}}
// 'end' fills End Time on the most recent row of that Category that has no End Time yet.
function doPost(e) {
  const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (p.action === 'claim') {                                     // first connection: the dashboard sets the secret (and viewer keys)
      if (secret_()) return out_({ ok: false, claimed: true, error: 'This script is already connected to a dashboard. To start over: ⚙ Project Settings → Script properties → delete SECRET.' });
      if (!p.secret || String(p.secret).length < SECRET_MIN) return out_({ ok: false, error: 'The secret must be at least ' + SECRET_MIN + ' characters.' });
      props_().setProperty('SECRET', String(p.secret));
      if (p.viewers && typeof p.viewers === 'object') props_().setProperty('VIEWERS', JSON.stringify(p.viewers));
      return out_({ ok: true, claimed: true, scriptVersion: SCRIPT_VERSION });
    }
    const SECRET = secret_();
    if (!SECRET) return out_({ ok: false, unclaimed: true, error: 'Not connected yet: paste this script’s URL into the dashboard.' });
    if (p.action === 'usage') {                                     // v1.16: app-use counts; a viewer key may send its own (named by its label)
      const v = p.token !== SECRET ? viewers_()[p.token] : null; if (p.token !== SECRET && !v) return out_({ ok: false, error: 'Unauthorized: token mismatch' });
      writeUsage_(p.rows || [], v ? '👁 ' + (v.label || 'Viewer') : null); return out_({ ok: true });
    }
    if (p.token !== SECRET) return out_({ ok: false, error: viewers_()[p.token] ? 'This is a read-only viewer key' : 'Unauthorized: token mismatch' });
    if (p.action === 'viewers') { props_().setProperty('VIEWERS', JSON.stringify(p.viewers && typeof p.viewers === 'object' ? p.viewers : {})); return out_({ ok: true, viewers: Object.keys(viewers_()).length }); }
    if (p.action === 'secret') {                                    // change the secret (every phone needs the new one)
      if (!p.newSecret || String(p.newSecret).length < SECRET_MIN) return out_({ ok: false, error: 'The secret must be at least ' + SECRET_MIN + ' characters.' });
      props_().setProperty('SECRET', String(p.newSecret)); return out_({ ok: true });
    }
    if (p.action === 'config') return out_({ ok: true, updated: writeConfig_(p.items || [], p.by) });
    if (p.action === 'meds') return out_({ ok: true, updated: writeMeds_(p.rows || [], p.by) });
    if (p.action === 'family') return out_({ ok: true, family: writeFamily_(p.people || [], p.links || []) });
    if (p.action === 'daysum') {
      if (p.op === 'get') return out_({ ok: true, items: dsGet_(p.dates, p.lang) });
      if (p.op === 'put') return out_({ ok: true, saved: dsPut_([{ date: p.date, text: p.text }], p.by, true) });
      if (p.op === 'putMany') return out_({ ok: true, saved: dsPut_(p.items, p.by, false) });
      if (p.op === 'delete') return out_({ ok: true, deleted: dsDelete_(p.date) });
      return out_({ ok: false, error: 'Unknown day summary op' });
    }
    if (p.action === 'money') return out_({ ok: true, money: writeMoney_(p.rows || []) });
    if (p.action === 'appendMany') {                                // v1.17: an import (e.g. another app's export): many rows in one write
      const sh = sheet_(); loggedCol_(sh); const headers = headers_(sh), rows = (Array.isArray(p.rows) ? p.rows : []).slice(0, 2000);
      if (!rows.length) return out_({ ok: true, appended: 0 });
      rows.forEach(r => Object.keys(r).forEach(k => { if (r[k] !== '' && r[k] != null && headers.indexOf(k) < 0) { sh.getRange(1, headers.length + 1).setValue(k); headers.push(k); } }));
      const now = new Date(), vals = rows.map(r => headers.map(h => h === 'Logged At' ? now : (r[h] !== undefined && r[h] !== null ? r[h] : '')));
      sh.getRange(sh.getLastRow() + 1, 1, vals.length, headers.length).setValues(vals);
      return out_({ ok: true, appended: vals.length });
    }
    if (p.action === 'distance') { try { return out_(Object.assign({ ok: true }, distance_(p.from, p.to))); } catch (err) { return out_({ ok: false, error: String(err.message || err) }); } }
    if (p.action === 'translate') { try { return out_(translate_(p.texts, p.to)); } catch (err) { return out_({ ok: false, error: 'Translation failed: ' + (err.message || err) }); } }
    const sh = sheet_(), row = p.row || {};
    loggedCol_(sh);
    const headers = headers_(sh);
    const col = h => headers.indexOf(h) + 1;   // 0 = column missing
    if (p.action === 'end') {
      const last = sh.getLastRow(), first = Math.max(2, last - 300);
      const vals = sh.getRange(first, 1, last - first + 1, headers.length).getDisplayValues();
      for (let i = vals.length - 1; i >= 0; i--) {
        if (vals[i][col('Category') - 1] !== row['Category'] || vals[i][col('End Time') - 1]) continue;
        if (p.childKeys && col('Child') && !kidMatch_(vals[i][col('Child') - 1], p.childKeys, p.blankOk)) continue;   // that child's open nap
        const r = first + i, notes = col('Notes') ? vals[i][col('Notes') - 1] : '';
        sh.getRange(r, col('End Time')).setValue(row['End Time']);
        if (col('Duration (min)') && row['Duration (min)'] !== '') sh.getRange(r, col('Duration (min)')).setValue(row['Duration (min)']);
        if (col('Notes') && row['Notes']) sh.getRange(r, col('Notes')).setValue(notes ? notes + '; ' + row['Notes'] : row['Notes']);
        if (col('Outcome / Rating') && row['Outcome / Rating']) sh.getRange(r, col('Outcome / Rating')).setValue(row['Outcome / Rating']);
        if (row['Tags']) {                                         // v1.5: tags added when ending (e.g. what helped her sleep) join the row's tags
          if (!col('Tags')) { sh.getRange(1, headers.length + 1).setValue('Tags'); headers.push('Tags'); }
          const cur = String(sh.getRange(r, col('Tags')).getDisplayValue() || '').split(',').map(t => t.trim()).filter(String);
          String(row['Tags']).split(',').map(t => t.trim()).filter(String).forEach(t => { if (cur.indexOf(t) < 0) cur.push(t); });
          sh.getRange(r, col('Tags')).setValue(cur.join(', '));
        }
        Object.keys(row).forEach(k => {                            // v1.5: any other column sent (e.g. Asleep At), added if missing
          if (['Category', 'End Time', 'Duration (min)', 'Notes', 'Outcome / Rating', 'Tags', 'Child'].indexOf(k) >= 0 || row[k] === '' || row[k] == null) return;
          if (!col(k)) { sh.getRange(1, headers.length + 1).setValue(k); headers.push(k); }
          sh.getRange(r, col(k)).setValue(row[k]);
        });
        return out_({ ok: true, updated: r });
      }
      return out_({ ok: false, error: 'No open "' + row['Category'] + '" row to end' });
    }
    if (p.action === 'update' || p.action === 'delete') {          // correct or remove one row (from the dashboard's Edit)
      const r = findRow_(sh, headers, p.rowNum, p.match || {});
      if (!r) return out_({ ok: false, error: 'That row has changed in the Sheet since the last sync. Refresh and try again.' });
      if (p.action === 'delete') { sh.deleteRow(r); return out_({ ok: true, deleted: r }); }
      delete row['Logged At'];                                      // the original entry time never changes
      row['Edited At'] = new Date();
      Object.keys(row).forEach(k => {
        let c = col(k);
        if (!c) { if (row[k] === '' || row[k] == null) return; sh.getRange(1, headers.length + 1).setValue(k); headers.push(k); c = headers.length; }
        sh.getRange(r, c).setValue(row[k]);
      });
      return out_({ ok: true, updated: r });
    }
    row['Logged At'] = new Date();                                  // server-side timestamp
    Object.keys(row).forEach(k => {                                 // add any missing column (e.g. Value) instead of dropping it
      if (row[k] !== '' && row[k] != null && headers.indexOf(k) < 0) { sh.getRange(1, headers.length + 1).setValue(k); headers.push(k); }
    });
    sh.appendRow(headers.map(h => (row[h] !== undefined ? row[h] : '')));
    return out_({ ok: true, appended: sh.getLastRow() });
  } finally { lock.releaseLock(); }
}

// Finds the row the dashboard means: the row number it saw, if Date / Category / Start Time still match; otherwise a unique match.
function findRow_(sh, headers, rowNum, match) {
  const keys = Object.keys(match).filter(k => headers.indexOf(k) >= 0);
  const same = v => keys.every(k => String(v[headers.indexOf(k)]).trim() === String(match[k]).trim());
  if (rowNum >= 2 && rowNum <= sh.getLastRow() && same(sh.getRange(rowNum, 1, 1, headers.length).getDisplayValues()[0])) return rowNum;
  if (!keys.length) return 0;
  const all = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), headers.length).getDisplayValues(), hits = [];
  all.forEach((v, i) => { if (same(v)) hits.push(i + 2); });
  return hits.length === 1 ? hits[0] : 0;
}
const editedCol_ = sh => { const h = headers_(sh); let c = h.indexOf('Edited At') + 1; if (!c) { c = h.length + 1; sh.getRange(1, c).setValue('Edited At'); } return c; };

// Simple trigger (no setup needed): stamps "Logged At" the first time a row is typed directly into the Sheet.
// Rows that already have a value are never changed, so later corrections keep their original timestamp;
// a correction to an already-stamped row is recorded in "Edited At".
function onEdit(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== SHEET_NAME || e.range.getLastRow() < 2) return;
  const c = loggedCol_(sh);
  const ec = headers_(sh).indexOf('Edited At') + 1;
  if ((e.range.getColumn() === c || e.range.getColumn() === ec) && e.range.getNumColumns() === 1) return;   // editing a stamp itself
  const first = Math.max(2, e.range.getRow()), n = Math.min(e.range.getLastRow() - first + 1, 500);
  const stamps = sh.getRange(first, c, n, 1).getValues(), dates = sh.getRange(first, 1, n, 1).getValues();
  let changed = false;
  const edits = [];
  for (let i = 0; i < n; i++) {
    if (stamps[i][0] === '' && dates[i][0] !== '') { stamps[i][0] = new Date(); changed = true; }
    else if (stamps[i][0] !== '') edits.push(first + i);            // a correction to an existing row
  }
  if (changed) sh.getRange(first, c, n, 1).setValues(stamps);
  if (edits.length) { const ecol = editedCol_(sh); edits.forEach(r => sh.getRange(r, ecol).setValue(new Date())); }
}

// Run ONCE after adding this script: marks rows that existed before timestamps were turned on,
// so later corrections to them are not mistaken for new entries.
function markExistingRows() {
  const sh = sheet_(), c = loggedCol_(sh), n = sh.getLastRow() - 1;
  if (n < 1) return;
  const r = sh.getRange(2, c, n, 1), v = r.getValues();
  r.setValues(v.map(x => [x[0] === '' ? 'before tracking' : x[0]]));
}

// ── Maintenance (▸ Run in the editor) ─────────────────────────────────────────────────────────────
/** ▸ Run to disconnect every dashboard (the next one to connect sets a new secret). Viewer keys are kept. */
function resetConnection() { props_().deleteProperty('SECRET'); Logger.log('Disconnected. Paste this script’s URL into the dashboard to connect again.'); }

/** ▸ Run in the editor to check this script: its version, the web app URL, the connection and the permissions approved.
    Read-only: changes nothing. Copy the log (Execution log) and share it when asking for help. Remember that the web app
    runs the version last deployed, not the code in the editor: after pasting an update, Deploy → Manage deployments → ✏️ → New version. */
function diagnose() {
  const out = [], log = s => out.push(s);
  log('Code in the editor: v' + SCRIPT_VERSION + ' · script id ' + ScriptApp.getScriptId());
  try { log('This web app URL: ' + (ScriptApp.getService().getUrl() || '(not deployed as a web app)') + ' (/dev here is normal when run from the editor)'); } catch (err) { log('Web app URL: ' + err); }
  log('Connected (secret set): ' + (secret_() ? 'yes, ' + secret_().length + ' characters' : 'NO — paste the URL into the dashboard'));
  log('Viewer keys: ' + Object.keys(viewers_()).length);
  try { const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + ScriptApp.getOAuthToken(), { muteHttpExceptions: true });
    log('Permissions approved: ' + String(JSON.parse(r.getContentText()).scope || '').split(' ').map(s => s.replace('https://www.googleapis.com/auth/', '')).join(', ')); }
  catch (err) { log('Could not read permissions: ' + err); }
  try { const sh = sheet_(); log('Tab "' + SHEET_NAME + '": ' + (sh ? (sh.getLastRow() - 1) + ' rows' : 'NOT FOUND')); } catch (err) { log('Sheet: ' + err); }
  log('If the dashboard reports an older version than v' + SCRIPT_VERSION + ': Deploy → Manage deployments → ✏️ → Version: New version → Deploy.');
  Logger.log(out.join('\n'));
  return out.join('\n');
}
