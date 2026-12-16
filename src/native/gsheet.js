/* ════════════════════════════════════════════════════════════════════════════
   The Google Sheet bridge (app only, V11 §4): no Apps Script to deploy.

   The page talks to "the script" exactly as before (fetch to S.endpoint, GET to sync, POST to write). In the app,
   S.endpoint can be  https://sheet.cribsheets.invalid/<spreadsheetId>  instead of an Apps Script URL. Those requests
   never leave the phone: this file runs the same apps-script/Code.gs (APPS_SCRIPT, inlined by the build) right here,
   on an in-memory copy of the Sheet, then writes what changed back with Google's Sheets API, signed in with the
   person's own Google account (CribGoogle, android/…/GooglePlugin.java).

     request → load the Sheet's tabs (Sheets API, as displayed) → doGet / doPost (Code.gs, unchanged)
             → replay the writes Code.gs made (cells, new tabs, deleted rows, text formats) → the same JSON reply

   So every feature that works with the Apps Script works here, with the same rules (viewer filtering, merges, the
   "row changed" check…). One request at a time, and the Sheet is re-read before each one, so two parents' phones
   never write over each other with a stale copy. Nothing is stored anywhere but the person's own Google Sheet.

   Calendar: Code.gs's CalendarApp reads the phone's own calendar (CribCalendar, android/…/CalendarPlugin.java), so
   visits and appointments follow the same title rules, from every account on the phone (Settings → Data source).
   Not available through the bridge yet: note translation (→ on-device) and mileage distances (Maps).
   ════════════════════════════════════════════════════════════════════════════ */
const GS_HOST = 'https://sheet.cribsheets.invalid/';
/** Test builds also ask for the Sheets scope, so an existing Sheet can be opened from its link. The store build keeps
    only drive.file (files the app created or that the person picks) — see V11 §4.2. */
const GS_SCOPES = ['https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/spreadsheets'];
const GS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const gsIdOf = ep => { const s = String(ep || '').trim(); return s.startsWith(GS_HOST) ? s.slice(GS_HOST.length).split(/[?#/]/)[0] : ''; };
const isGsEndpoint = ep => !!gsIdOf(ep);
const gsAvailable = () => IS_NATIVE;   // phone-only works without Google; Google parts check CribGoogle themselves
const fetchDirect = window.fetch.bind(window);

/* ── Google sign-in (a token for Google's APIs; renewed silently) ── */
let GS_TOK = null, GS_TOK_AT = 0;
async function gsToken(interactive = false){
  if (SANDBOX) throw new Error(L('Not in the sandbox: it never connects to Google or the store. Exit the sandbox first.', 'Pas dans le bac à sable : il ne se connecte jamais à Google ni au magasin. Quittez-le d’abord.'));
  if (GS_TOK && Date.now() - GS_TOK_AT < 40 * 60e3) return GS_TOK;
  const G = capPlugin('CribGoogle');
  if (!IS_NATIVE || !G) throw new Error(L('Google sign-in works in the CribSheets app', 'La connexion Google fonctionne dans l’app CribSheets'));
  try { const r = await G.authorize({ scopes: GS_SCOPES, interactive }); GS_TOK = r.accessToken; GS_TOK_AT = Date.now(); return GS_TOK; }
  catch (e) {
    if (!interactive && /NEEDS_CONSENT/.test(e?.code || e?.message || '')) throw new Error(L('Sign in with Google again: Settings → Data source', 'Reconnectez-vous à Google : Réglages → Source de données'));
    throw e;
  }
}
async function gsApi(url, opts = {}, retry = true){
  const tok = await gsToken(false);
  const r = await fetchDirect(url, { ...opts, headers: { Authorization: 'Bearer ' + tok, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 401 && retry) { GS_TOK = null; return gsApi(url, opts, false); }
  const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch {}
  if (!r.ok) { const e = new Error(j.error?.message || `Google said ${r.status}`); e.status = r.status; throw e; }
  return j;
}

/* ── The Sheet, in memory (the shape Code.gs expects from SpreadsheetApp) ── */
const quoteTab = t => `'${String(t).replace(/'/g, "''")}'`;
const colA1 = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const pad2 = n => String(n).padStart(2, '0');
const localStamp = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
const cellOut = v => v instanceof Date ? localStamp(v) : v == null ? '' : v;
let GS_MODEL = null, GS_OPS = [];
/* ── Phone-only mode (0.11): the same Code.gs, run against a "Sheet" kept in a file on the phone (app data, never
   uploaded). Endpoint GS_HOST + 'local'. Each save keeps the previous copy beside it. "Move to a Google Sheet" copies
   every tab into a new Sheet in the parent's Drive. ── */
const GS_LOCAL = 'local', GS_LOCAL_FILE = SANDBOX ? 'sandbox-log.json' : 'cribsheets-log.json';   // V15: the sandbox keeps its own file
const gsIsLocal = (ep = S.endpoint) => gsIdOf(ep) === GS_LOCAL;
async function gsLocalRead(){
  const FS = capPlugin('Filesystem'); let txt = null;
  if (FS) { try { txt = (await FS.readFile({ path: GS_LOCAL_FILE, directory: 'DATA', encoding: 'utf8' })).data; } catch {} }
  else txt = localStorage.getItem('cs.local.log');
  const m = txt ? JSON.parse(txt) : null;
  return m && m.tabs ? m : { id: GS_LOCAL, title: L('CribSheets (this phone)', 'CribSheets (ce téléphone)'), tabs: { 'Daily Log': { sheetId: 0, rowCount: 1000, colCount: 26, rows: [GS_HEADERS.slice()] } } };
}
async function gsLocalWrite(model){
  const txt = JSON.stringify({ id: GS_LOCAL, title: model.title, savedAt: new Date().toISOString(), tabs: Object.fromEntries(Object.entries(model.tabs).map(([k, T]) => [k, { sheetId: T.sheetId, rowCount: T.rowCount, colCount: T.colCount, rows: T.rows }])) });
  const FS = capPlugin('Filesystem');
  if (FS) {
    try { await FS.copy({ from: GS_LOCAL_FILE, to: GS_LOCAL_FILE + '.prev', directory: 'DATA', toDirectory: 'DATA' }); } catch {}   // the copy before this save
    await FS.writeFile({ path: GS_LOCAL_FILE, data: txt, directory: 'DATA', encoding: 'utf8' });
  } else localStorage.setItem('cs.local.log', txt);
}
async function gsLoad(id){
  if (id === GS_LOCAL) { GS_MODEL = await gsLocalRead(); return GS_MODEL; }
  const meta = await gsApi(`${GS_API}/${encodeURIComponent(id)}?fields=properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`);
  const props = (meta.sheets || []).map(s => s.properties);
  const q = props.map(p => 'ranges=' + encodeURIComponent(quoteTab(p.title))).join('&');
  const v = props.length ? await gsApi(`${GS_API}/${encodeURIComponent(id)}/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`) : { valueRanges: [] };
  const tabs = {};
  props.forEach((p, i) => { tabs[p.title] = { sheetId: p.sheetId, rowCount: p.gridProperties?.rowCount || 1000, colCount: p.gridProperties?.columnCount || 26,
    rows: ((v.valueRanges || [])[i]?.values || []).map(r => r.map(x => x == null ? '' : String(x))) }; });
  GS_MODEL = { id, title: meta.properties?.title || '', tabs };
  return GS_MODEL;
}
/** One tab as Apps Script's Sheet (same behaviour as tests/gas_mock.js), recording every write in GS_OPS. */
function gsSheet(name){
  const T = GS_MODEL.tabs[name], rows = T.rows, sheet = {};
  const cell = (r, c) => { while (rows.length < r) rows.push([]); while (rows[r - 1].length < c) rows[r - 1].push(''); return rows[r - 1][c - 1]; };
  const lastRow = () => { let n = rows.length; while (n > 0 && rows[n - 1].every(x => x === '' || x == null)) n--; return n; };
  const show = v => v instanceof Date ? localStamp(v) : String(v ?? '');
  const rng = (r, c, nr = 1, nc = 1) => {
    const self = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => show((rows[r - 1 + i] || [])[c - 1 + j]))),
      setValues: v => { v.forEach((row, i) => row.forEach((x, j) => { cell(r + i, c + j); rows[r - 1 + i][c - 1 + j] = x; }));
        GS_OPS.push({ t: 'set', tab: name, r, c, v: v.map(row => row.map(cellOut)) }); return self; },
      setValue: x => { cell(r, c); rows[r - 1][c - 1] = x; GS_OPS.push({ t: 'set', tab: name, r, c, v: [[cellOut(x)]] }); return self; },
      getValue: () => cell(r, c), getDisplayValue: () => show(cell(r, c)),
      clearContent: () => { const v = []; for (let i = 0; i < nr; i++) { v.push([]); for (let j = 0; j < nc; j++) { if (rows[r - 1 + i]) rows[r - 1 + i][c - 1 + j] = ''; v[i].push(''); } }
        GS_OPS.push({ t: 'set', tab: name, r, c, v }); return self; },
      setNumberFormat: f => { if (f === '@') GS_OPS.push({ t: 'text', tab: name, r, c, nr, nc }); return self; },
      setFontWeight: () => self, getSheet: () => sheet, getRow: () => r, getLastRow: () => r + nr - 1, getColumn: () => c, getNumColumns: () => nc,
    };
    return self;
  };
  return Object.assign(sheet, {
    getName: () => name, getRange: rng, getLastRow: lastRow, getMaxRows: () => Math.max(T.rowCount, rows.length), setFrozenRows(){},
    getLastColumn: () => Math.max(0, ...rows.map(r => { let n = r.length; while (n > 0 && (r[n - 1] === '' || r[n - 1] == null)) n--; return n; })),
    getDataRange: () => rng(1, 1, Math.max(1, lastRow()), Math.max(1, ...rows.map(r => r.length))),
    appendRow: a => { const at = lastRow() + 1; rows.splice(at - 1, 0, a.slice()); GS_OPS.push({ t: 'set', tab: name, r: at, c: 1, v: [a.map(cellOut)] }); },
    deleteRow: r => { rows.splice(r - 1, 1); GS_OPS.push({ t: 'del', tab: name, r }); },
  });
}
const gsSheets = {};
function gsSpreadsheet(){
  return { getSheetByName: n => GS_MODEL.tabs[n] ? (gsSheets[n] ||= gsSheet(n)) : null,
    insertSheet: n => { GS_MODEL.tabs[n] = { sheetId: null, rowCount: 1000, colCount: 26, rows: [] }; GS_OPS.push({ t: 'add', tab: n }); return (gsSheets[n] = gsSheet(n)); },
    getName: () => GS_MODEL.title, getId: () => GS_MODEL.id };
}
/** Write Code.gs's changes back, in order: cell writes batched, structural changes (new tab, deleted row, text format,
    more rows / columns when the grid is too small) each as they come. */
async function gsFlush(id, ops){
  if (id === GS_LOCAL) return gsLocalWrite(GS_MODEL);
  const enc = encodeURIComponent(id); let vals = [];
  const flushVals = async () => { if (!vals.length) return; const data = vals; vals = [];
    await gsApi(`${GS_API}/${enc}/values:batchUpdate`, { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) }); };
  const structural = async requests => { await flushVals(); return gsApi(`${GS_API}/${enc}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests }) }); };
  for (const o of ops) {
    const T = GS_MODEL.tabs[o.tab];
    if (o.t === 'add') {
      const res = await structural([{ addSheet: { properties: { title: o.tab } } }]), p = res.replies?.[0]?.addSheet?.properties;
      if (T && p) { T.sheetId = p.sheetId; T.rowCount = p.gridProperties?.rowCount || 1000; T.colCount = p.gridProperties?.columnCount || 26; }
    } else if (o.t === 'del') {
      await structural([{ deleteDimension: { range: { sheetId: T.sheetId, dimension: 'ROWS', startIndex: o.r - 1, endIndex: o.r } } }]); T.rowCount--;
    } else if (o.t === 'text') {
      const nr = Math.min(o.nr, T.rowCount - o.r + 1); if (nr < 1) continue;
      await structural([{ repeatCell: { range: { sheetId: T.sheetId, startRowIndex: o.r - 1, endRowIndex: o.r - 1 + nr, startColumnIndex: o.c - 1, endColumnIndex: o.c - 1 + o.nc },
        cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' } } }, fields: 'userEnteredFormat.numberFormat' } }]);
    } else if (o.t === 'set') {
      const lastR = o.r + o.v.length - 1, lastC = o.c + Math.max(...o.v.map(x => x.length)) - 1, grow = [];
      if (lastR > T.rowCount) { grow.push({ appendDimension: { sheetId: T.sheetId, dimension: 'ROWS', length: lastR - T.rowCount + 500 } }); T.rowCount = lastR + 500; }
      if (lastC > T.colCount) { grow.push({ appendDimension: { sheetId: T.sheetId, dimension: 'COLUMNS', length: lastC - T.colCount + 5 } }); T.colCount = lastC + 5; }
      if (grow.length) await structural(grow);
      vals.push({ range: `${quoteTab(o.tab)}!${colA1(o.c)}${o.r}`, values: o.v });
    }
  }
  await flushVals();
}

/* ── The phone's calendar, for Code.gs's CalendarApp (read before each sync, kept 2 minutes) ── */
let GS_CAL = [], GS_CAL_AT = 0;
async function gsCalPrefetch(){
  if (!S.phoneCal) { GS_CAL = []; return; }
  if (Date.now() - GS_CAL_AT < 120e3) return;
  const C = capPlugin('CribCalendar'); if (!C) return;
  try { const now = Date.now(), r = await C.events({ from: now - 35 * 864e5, to: now + 95 * 864e5 }); GS_CAL = (r.events || []).filter(e => e.visible !== false); GS_CAL_AT = Date.now(); }
  catch { GS_CAL = []; }
}
const gsCalDate = (ms, allDay) => { if (!allDay) return new Date(ms); const u = new Date(ms); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };   // all-day events are stored at UTC midnight
function gsCalendars(){
  const by = {}; GS_CAL.forEach(e => (by[e.calendarId] ||= { id: e.calendarId, name: e.calendar, evs: [] }).evs.push(e));
  return Object.values(by).map(c => ({ getName: () => c.name, getId: () => c.id, isHidden: () => false, isSelected: () => true,
    getEvents: (a, b) => c.evs.filter(e => e.start < +b && e.end > +a).map(e => ({ getTitle: () => e.title, getStartTime: () => gsCalDate(e.start, e.allDay),
      getEndTime: () => gsCalDate(e.end, e.allDay), isAllDayEvent: () => !!e.allDay, getLocation: () => e.location || '', getDescription: () => e.description || '', getId: () => e.id })) }));
}

/* ── Code.gs, running here: Google's services it uses, backed by the in-memory Sheet or switched off ── */
let GS_RT = null;
function gsRuntime(id){
  if (GS_RT?.id === id) return GS_RT;
  const propKey = 'cs.gs.props.' + id, cache = {};
  const props = () => { try { return JSON.parse(localStorage.getItem(propKey) || '{}'); } catch { return {}; } };
  const saveProps = p => { try { localStorage.setItem(propKey, JSON.stringify(p)); } catch {} };
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } })();
  const unavailable = what => () => { throw new Error(what + L(' isn’t available in the app yet', ' n’est pas encore disponible dans l’app')); };
  const fmt = (d, zone, p) => { const o = {}; new Intl.DateTimeFormat('en-CA', { timeZone: zone || tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).forEach(x => { o[x.type] = x.value; });
    return String(p).replace(/yyyy/g, o.year).replace(/MM/g, o.month).replace(/dd/g, o.day).replace(/HH/g, o.hour).replace(/mm/g, o.minute).replace(/ss/g, o.second); };
  const g = {
    SpreadsheetApp: { getActiveSpreadsheet: gsSpreadsheet },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: t => ({ setMimeType: () => t }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => { const p = props(); return k in p ? p[k] : null; },
      setProperty: (k, v) => { const p = props(); p[k] = String(v); saveProps(p); }, deleteProperty: k => { const p = props(); delete p[k]; saveProps(p); } }) },
    LockService: { getScriptLock: () => ({ waitLock(){}, tryLock: () => true, releaseLock(){} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    CalendarApp: { getAllCalendars: gsCalendars, getDefaultCalendar: () => gsCalendars()[0] || null, getCalendarById: id => gsCalendars().find(c => c.getId() === id) || null,
      getCalendarsByName: n => gsCalendars().filter(c => c.getName() === n) },
    LanguageApp: { translate: unavailable(L('Translation', 'La traduction')) },
    Maps: { DirectionFinder: { Mode: { DRIVING: 'driving' } }, newDirectionFinder: unavailable(L('Distance lookup', 'Le calcul de distance')) },
    UrlFetchApp: { fetch: unavailable(L('This', 'Ceci')) },
    Session: { getScriptTimeZone: () => tz, getActiveUser: () => ({ getEmail: () => S.gAccount || '' }) },
    Utilities: { formatDate: fmt, sleep(){} },
    Logger: { log: x => console.log('[Code.gs]', x) },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger(){}, newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create(){} }) }) }),
      getScriptId: () => 'cribsheets-app', getOAuthToken: () => '', getService: () => ({ getUrl: () => GS_HOST + id }) },
  };
  const api = new Function(...Object.keys(g), APPS_SCRIPT + '\nreturn { doGet, doPost };')(...Object.values(g));
  GS_RT = { id, api };
  return GS_RT;
}
let GS_CHAIN = Promise.resolve();
function gsHandle(url, init = {}){
  const id = gsIdOf(url), u = new URL(url), post = String(init.method || 'GET').toUpperCase() === 'POST';
  const job = async () => {
    await gsLoad(id); if (!post) { spStep('cal'); await gsCalPrefetch(); spStep('work'); await spPaint(); } GS_OPS = []; for (const k in gsSheets) delete gsSheets[k];
    const rt = gsRuntime(id);
    const txt = post ? rt.api.doPost({ postData: { contents: typeof init.body === 'string' ? init.body : '' } }) : rt.api.doGet({ parameter: Object.fromEntries(u.searchParams) });
    if (GS_OPS.length) { const ops = GS_OPS; GS_OPS = []; await gsFlush(id, ops); }
    return new Response(String(txt), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const p = GS_CHAIN.then(job, job); GS_CHAIN = p.catch(() => {}); return p;
}
if (IS_NATIVE) {
  window.fetch = (input, init) => { const url = typeof input === 'string' ? input : input?.url || String(input);
    return url.startsWith(GS_HOST) ? gsHandle(url, init) : fetchDirect(input, init); };
}

/* ── Settings → Data source: sign in, create or open a Sheet, share it with the other parent ── */
let GS_JOIN = null, GS_INVITE = null;   // a join link being answered (native/app-links.js); the invite just made
const gsJoinLink = id => `https://cribsheets.ca/join/#s=${id}${ME?.name ? '&n=' + encodeURIComponent(ME.name) : ''}`;
const gsQrSvg = text => { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { return ''; } };
const GS_HEADERS = ['Date', 'Start Time', 'End Time', 'Duration (min)', 'Category', 'Milk (oz)', 'Notes', 'Water (ml)', 'Tags', 'Outcome / Rating', 'Value'];
/** Opens a link in the phone's browser (a WebView ignores window.open). */
const gsOpenExternal = url => { const x = document.createElement('a'); x.href = url; x.target = '_blank'; x.rel = 'noopener'; document.body.appendChild(x); x.click(); x.remove(); };
const gsSheetUrl = id => 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
const gsParseId = s => { const t = String(s || '').trim(); return (t.match(/\/spreadsheets\/d\/([\w-]{20,})/) || t.match(/^([\w-]{30,})$/) || [])[1] || ''; };
function gsJoinCardHTML(){
  if (!GS_JOIN) return '';
  const who = GS_JOIN.by ? esc(GS_JOIN.by) : L('the other parent', 'l’autre parent');
  return `<div class="gs-join"><h4 style="margin-top:0">📨 ${L(`Join ${who}’s log`, `Rejoindre le journal de ${who}`)}</h4>
    <p class="hint" style="margin-top:0">${S.gAccount ? L(`Connects this phone to the Sheet ${who} shared with <b>${esc(S.gAccount)}</b>. Your entries and theirs end up in the same log.`, `Relie ce téléphone à la feuille que ${who} a partagée avec <b>${esc(S.gAccount)}</b>. Vos entrées et les siennes vont dans le même journal.`)
      : L(`Sign in with the Google account ${who} invited, and this phone joins the same log.`, `Connectez-vous avec le compte Google que ${who} a invité, et ce téléphone rejoint le même journal.`)}</p>
    <div class="row wrap"><button class="btn primary" data-gs="join">${S.gAccount ? L('Join', 'Rejoindre') : '🔐 ' + L('Sign in with Google and join', 'Se connecter avec Google et rejoindre')}</button><button class="btn ghost" data-gs="joincancel">${L('Not now', 'Pas maintenant')}</button></div></div>`;
}
function gsInviteHTML(id){
  const inv = GS_INVITE?.id === id ? GS_INVITE : null;
  return `<h4>${L('Invite the other parent', 'Inviter l’autre parent')}</h4>
    <div class="fgrid" style="grid-template-columns:1fr"><label class="field">${L('Their Google email', 'Son courriel Google')}<input type="email" id="gsShareTo" placeholder="name@gmail.com" autocomplete="off" value="${esc(inv?.email || '')}"></label></div>
    <div class="row wrap"><button class="btn ${inv ? '' : 'primary'}" data-gs="invite">📨 ${L('Invite', 'Inviter')}</button>${inv ? '' : `<button class="btn ghost" data-gs="showlink">${L('Just show the join link', 'Afficher seulement le lien')}</button>`}</div>
    ${inv ? `<div class="gs-join">${inv.email ? `<p style="margin-top:0">${inv.shared ? '✅ ' + L(`Shared with <b>${esc(inv.email)}</b>.`, `Partagée avec <b>${esc(inv.email)}</b>.`) : '⚠️ ' + L(`Share the Sheet with <b>${esc(inv.email)}</b> from Google Sheets (Share button): the app can only share Sheets it created.`, `Partagez la feuille avec <b>${esc(inv.email)}</b> depuis Google Sheets (bouton Partager) : l’app ne peut partager que les feuilles qu’elle a créées.`)}</p>` : ''}
      <p class="hint" style="margin-top:0">${L('On their phone: scan this code, or open the link you send them. CribSheets opens and joins this log after they sign in with that Google account.', 'Sur son téléphone : scannez ce code, ou ouvrez le lien envoyé. CribSheets s’ouvre et rejoint ce journal une fois connecté avec ce compte Google.')}</p>
      <div class="gs-qr">${gsQrSvg(inv.link)}</div>
      <p class="gs-link mono">${esc(inv.link)}</p>
      <div class="row wrap"><button class="btn primary" data-gs="sendinvite">${L('Send the link', 'Envoyer le lien')}</button><button class="btn" data-gs="copyinvite">${L('Copy', 'Copier')}</button>${inv.shared ? '' : `<button class="btn ghost" data-gs="opensheet">${L('Open in Google Sheets', 'Ouvrir dans Google Sheets')} ↗</button>`}</div></div>` : ''}
    <p class="hint">${L('They need the CribSheets app and a Google account; the Sheet stays in your Drive, shared only with them.', 'Il lui faut l’app CribSheets et un compte Google; la feuille reste dans votre Drive, partagée seulement avec cette personne.')}</p>`;
}
/** Phone-only: where the log is, how big, and the way out to a Google Sheet (for sharing with the other parent). */
function gsLocalHTML(){
  const n = (DATA.events || []).length, G = !!capPlugin('CribGoogle');
  return `<h4>📱 ${L('Kept on this phone only', 'Gardé sur ce téléphone seulement')}</h4>
    <p>${L(`Your log (${n} entries) is saved in the app on this phone. Nothing is sent anywhere: no Google, no CribSheets server.`, `Votre journal (${n} entrées) est enregistré dans l’app sur ce téléphone. Rien n’est envoyé nulle part : ni Google, ni serveur CribSheets.`)}</p>
    <p class="hint">${L('Keep a backup now and then (Settings → Data → Export), since uninstalling the app or losing the phone loses the log. To log together with the other parent, move it to a Google Sheet: everything comes along.', 'Faites une copie de temps en temps (Paramètres → Données → Exporter) : désinstaller l’app ou perdre le téléphone efface le journal. Pour noter à deux avec l’autre parent, déplacez-le vers une Google Sheet : tout suit.')}</p>
    ${G ? `<div class="row wrap"><button class="btn primary" data-gs="tosheet">🔐 ${L('Move to a Google Sheet', 'Déplacer vers une Google Sheet')}</button></div>` : ''}
    ${gsCalRowHTML()}`;
}
const gsPhoneBtn = (primary) => `<button class="btn${primary ? ' primary' : ''}" data-gs="phone">📱 ${L('Keep it on this phone', 'Le garder sur ce téléphone')}</button>`;
function gsSourceHTML(){
  if (!gsAvailable()) return '';
  const id = gsIdOf(S.endpoint), acct = S.gAccount;
  if (id === GS_LOCAL) return gsJoinCardHTML() + gsLocalHTML();
  const head = gsJoinCardHTML() + `<h4>${L('Google account', 'Compte Google')}</h4>`;
  if (!acct) return head + `<p class="hint">${L('Sign in with Google to keep your log in a Google Sheet of your own, and share it with the other parent. Nothing goes anywhere else: the app writes to your Sheet directly.', 'Connectez-vous avec Google pour garder votre journal dans votre propre Google Sheet et le partager avec l’autre parent. Rien ne va ailleurs : l’app écrit directement dans votre feuille.')}</p>
    ${GS_JOIN ? '' : `<div class="row wrap"><button class="btn primary" data-gs="signin">🔐 ${L('Sign in with Google', 'Se connecter avec Google')}</button>${gsPhoneBtn(false)}</div>
    <p class="hint">${L('Or keep it on this phone only: no account, nothing sent anywhere. You can move it to a Google Sheet later to share it.', 'Ou gardez-le sur ce téléphone seulement : aucun compte, rien d’envoyé. Vous pourrez le déplacer vers une Google Sheet plus tard pour le partager.')}</p>`}`;
  const connected = id ? `<p>✅ ${L('Connected to', 'Relié à')} <b>${esc(GS_MODEL?.id === id && GS_MODEL.title ? GS_MODEL.title : L('your Google Sheet', 'votre Google Sheet'))}</b> · <a href="${esc(gsSheetUrl(id))}" target="_blank" rel="noopener">${L('Open in Google Sheets', 'Ouvrir dans Google Sheets')} ↗</a></p>
    ${gsInviteHTML(id)}
    ${gsCalRowHTML()}` : '';
  return head + `<p>${L('Signed in as', 'Connecté en tant que')} <b>${esc(acct)}</b> · <a href="#" data-gs="signout">${L('Sign out', 'Se déconnecter')}</a></p>` + connected +
    `<h4>${id ? L('Use another Sheet', 'Utiliser une autre feuille') : L('Where should the log live?', 'Où garder le journal ?')}</h4>
    <div class="row wrap"><button class="btn ${id ? '' : 'primary'}" data-gs="new">＋ ${L('Create a new CribSheets Sheet', 'Créer une nouvelle feuille CribSheets')}</button>${id ? '' : gsPhoneBtn(false)}</div>
    <div class="fgrid" style="grid-template-columns:1fr;margin-top:8px"><label class="field">${L('Use a Sheet I already have (paste its link)', 'Utiliser une feuille existante (collez son lien)')}<input type="url" id="gsOpenId" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"></label></div>
    <div class="row wrap"><button class="btn" data-gs="open">${L('Open this Sheet', 'Ouvrir cette feuille')}</button></div>`;
}
function gsCalRowHTML(){
  if (!capPlugin('CribCalendar')) return '';
  return `<h4>${L('Visits and appointments', 'Visites et rendez-vous')}</h4><p class="hint">${L('From this phone’s calendar (every account on it: Google, Outlook, a shared family calendar). Only events that look like a visit or an appointment are used; nothing from the calendar is saved in the Sheet.', 'Depuis le calendrier de ce téléphone (tous ses comptes : Google, Outlook, un calendrier familial partagé). Seuls les événements qui ressemblent à une visite ou à un rendez-vous sont utilisés; rien du calendrier n’est enregistré dans la feuille.')}</p>
    <div class="row wrap">${S.phoneCal ? `<span class="pill">📅 ${L('On for this phone', 'Activé sur ce téléphone')}</span><button class="btn" data-gs="caloff">${L('Turn off', 'Désactiver')}</button>` : `<button class="btn" data-gs="calon">📅 ${L('Use this phone’s calendar', 'Utiliser le calendrier du téléphone')}</button>`}</div>`;
}
/** Phone-only → Google: sign in if needed, make a new Sheet with every tab of the phone's log, then use it.
    The phone's file isn't deleted (it stays as a backup until the app is removed). */
async function gsMoveToSheet(){
  if (!confirm(L('Copy your whole log into a new Google Sheet in your Drive and use that from now on? You can then share it with the other parent.', 'Copier tout votre journal dans une nouvelle Google Sheet de votre Drive et l’utiliser dorénavant ? Vous pourrez ensuite la partager avec l’autre parent.'))) return false;
  if (!S.gAccount) { GS_TOK = null; await gsToken(true); const me = await gsApi('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)'); S.gAccount = me.user?.emailAddress || 'Google'; saveSettings(); }
  const local = await gsLocalRead(), names = Object.keys(local.tabs).sort((a, b) => (b === 'Daily Log') - (a === 'Daily Log'));
  const name = S.profile?.name || '';
  const ss = await gsApi(GS_API, { method: 'POST', body: JSON.stringify({ properties: { title: name ? `${APP_NAME} – ${name}` : APP_NAME },
    sheets: names.map(t => ({ properties: { title: t, gridProperties: { frozenRowCount: 1, rowCount: Math.max(1000, local.tabs[t].rows.length + 200), columnCount: Math.max(26, ...local.tabs[t].rows.map(r => r.length)) } } })) }) });
  for (const t of names) {   // in chunks, so a long log doesn't make one huge request
    const rows = local.tabs[t].rows;
    for (let i = 0; i < rows.length; i += 2000)
      await gsApi(`${GS_API}/${ss.spreadsheetId}/values:batchUpdate`, { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: [{ range: `${quoteTab(t)}!A${i + 1}`, values: rows.slice(i, i + 2000) }] }) });
  }
  S.endpoint = ''; saveSettings();   // so gsConnect doesn't ask "replace the one it uses now?"
  return gsConnect(ss.spreadsheetId);
}
async function gsConnect(id){
  if (SANDBOX && id !== GS_LOCAL) throw new Error(L('Not in the sandbox: it never connects to Google or the store. Exit the sandbox first.', 'Pas dans le bac à sable : il ne se connecte jamais à Google ni au magasin. Quittez-le d’abord.'));
  await gsLoad(id);                                                  // checks access before switching
  if (!GS_MODEL.tabs['Daily Log']) throw new Error(L('That Sheet has no “Daily Log” tab', 'Cette feuille n’a pas d’onglet « Daily Log »'));
  if (S.endpoint && S.endpoint.trim() !== GS_HOST + id && !confirm(L('Connect this phone to that Sheet? It replaces the one it uses now.', 'Relier ce téléphone à cette feuille ? Elle remplace celle utilisée maintenant.'))) return false;
  S.endpoint = GS_HOST + id; if (!S.token || S.token.length < SECRET_MIN_LEN) S.token = newSecret(); saveSettings();
  try { await scriptPost({ action: 'claim', secret: S.token, viewers: viewersForScript() }); } catch {}   // this phone's copy of the script; Google's sharing is the real lock
  await syncLive({ quiet: true }); renderSettings(); return true;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-gs]'); if (!b) return; e.preventDefault();
  const a = b.dataset.gs; b.disabled = true;
  try {
    if (a === 'signin') {
      GS_TOK = null; await gsToken(true);
      const me = await gsApi('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)');
      S.gAccount = me.user?.emailAddress || 'Google'; saveSettings(); toast(L('Signed in ✓', 'Connecté ✓'));
    } else if (a === 'signout') {
      if (isGsEndpoint(S.endpoint) && !confirm(L('Sign out? This phone stops syncing with the Sheet until you sign in again. Nothing in the Sheet is deleted.', 'Se déconnecter ? Ce téléphone arrête de synchroniser avec la feuille jusqu’à la prochaine connexion. Rien n’est effacé dans la feuille.'))) return;
      GS_TOK = null; S.gAccount = ''; saveSettings();
      try { await capPlugin('CribGoogle')?.signOut?.(); } catch {}   // iPhone keeps a sign-in of its own; forget it so another account can sign in
    } else if (a === 'new') {
      const name = S.profile?.name || '';
      const ss = await gsApi(GS_API, { method: 'POST', body: JSON.stringify({ properties: { title: name ? `${APP_NAME} – ${name}` : APP_NAME },
        sheets: [{ properties: { title: 'Daily Log', gridProperties: { frozenRowCount: 1 } } }] }) });
      await gsApi(`${GS_API}/${ss.spreadsheetId}/values/${encodeURIComponent("'Daily Log'!A1")}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: [GS_HEADERS] }) });
      if (await gsConnect(ss.spreadsheetId)) toast(L('Your Sheet is ready ✓', 'Votre feuille est prête ✓'));
    } else if (a === 'phone') {
      if (await gsConnect(GS_LOCAL)) toast(L('Your log now lives on this phone ✓', 'Votre journal est maintenant sur ce téléphone ✓'));
    } else if (a === 'tosheet') {
      if (await gsMoveToSheet()) toast(L('Moved to your Google Sheet ✓ The copy on this phone stays as a backup.', 'Déplacé vers votre Google Sheet ✓ La copie sur ce téléphone reste en sauvegarde.'));
    } else if (a === 'open') {
      const id = gsParseId($('#gsOpenId')?.value); if (!id) { toast(L('Paste the Sheet’s link (docs.google.com/spreadsheets/d/…)', 'Collez le lien de la feuille (docs.google.com/spreadsheets/d/…)'), true); return; }
      if (await gsConnect(id)) toast(L('Connected ✓', 'Relié ✓'));
    } else if (a === 'invite' || a === 'showlink') {
      const id = gsIdOf(S.endpoint), to = a === 'invite' ? ($('#gsShareTo')?.value || '').trim() : '';
      if (a === 'invite' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { toast(L('Enter their Google email', 'Entrez son courriel Google'), true); return; }
      let shared = false;
      if (to) { try { await gsApi(`https://www.googleapis.com/drive/v3/files/${id}/permissions?sendNotificationEmail=true`, { method: 'POST', body: JSON.stringify({ role: 'writer', type: 'user', emailAddress: to }) }); shared = true; }
        catch (err) { if (!(err.status === 403 || err.status === 404)) throw err; } }
      GS_INVITE = { id, email: to, shared, link: gsJoinLink(id) };
      if (shared) toast(L(`Shared with ${to} ✓`, `Partagée avec ${to} ✓`));
    } else if (a === 'sendinvite' || a === 'copyinvite') {
      const link = GS_INVITE?.link || gsJoinLink(gsIdOf(S.endpoint));
      if (a === 'copyinvite') { try { await navigator.clipboard.writeText(link); toast(L('Link copied ✓', 'Lien copié ✓')); } catch { toast(link); } return; }
      const text = L(`Join me in CribSheets so we log in the same place. Open this on your phone (Android): ${link}`, `Rejoins-moi dans CribSheets pour noter au même endroit. Ouvre ce lien sur ton téléphone (Android) : ${link}`);
      try { await navigator.share({ title: APP_NAME, text }); } catch {}
      return;
    } else if (a === 'opensheet') {
      gsOpenExternal(gsSheetUrl(gsIdOf(S.endpoint))); return;
    } else if (a === 'joincancel') {
      GS_JOIN = null;
    } else if (a === 'join') {
      const J = GS_JOIN; if (!J) return;
      if (!S.gAccount) { GS_TOK = null; await gsToken(true); const me = await gsApi('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)'); S.gAccount = me.user?.emailAddress || 'Google'; saveSettings(); }
      try { await gsConnect(J.id); GS_JOIN = null; toast(J.by ? L(`Joined ${J.by}’s log ✓`, `Journal de ${J.by} rejoint ✓`) : L('Joined ✓', 'Rejoint ✓')); }
      catch (err) { if (err.status === 403 || err.status === 404) toast(L(`${S.gAccount} doesn’t have access to that Sheet yet. Ask ${J.by || 'them'} to invite this Google account.`, `${S.gAccount} n’a pas encore accès à cette feuille. Demandez à ${J.by || 'l’autre parent'} d’inviter ce compte Google.`), true); else throw err; }
    } else if (a === 'calon') {
      const r = await capPlugin('CribCalendar').request();
      if (!r.granted) { toast(L('Calendar access wasn’t allowed. You can allow it in your phone’s settings, under CribSheets.', 'L’accès au calendrier n’a pas été permis. Vous pouvez le permettre dans les réglages du téléphone, sous CribSheets.'), true); return; }
      S.phoneCal = true; GS_CAL_AT = 0; saveSettings(); toast(L('Calendar on ✓', 'Calendrier activé ✓')); syncLive({ quiet: true });
    } else if (a === 'caloff') {
      S.phoneCal = false; GS_CAL = []; saveSettings(); syncLive({ quiet: true });
    } else if (a === 'link') {
      const link = gsSheetUrl(gsIdOf(S.endpoint));
      const text = L(`Let’s log together in CribSheets. Install the app, sign in with Google, then Settings → Data source → paste this link under “Use a Sheet I already have”: ${link}`, `Notons ensemble dans CribSheets. Installe l’app, connecte-toi avec Google, puis Réglages → Source de données → colle ce lien sous « Utiliser une feuille existante » : ${link}`);
      try { await navigator.share({ title: APP_NAME, text }); } catch {}
    }
  } catch (err) { toast((err?.message || String(err)).slice(0, 200), true); }
  finally { b.disabled = false; try { renderSettings(); } catch {} }
});
