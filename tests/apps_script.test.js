// Checks apps-script/Code.gs against an in-memory Sheet. Run: node tests/apps_script.test.js
const assert = require('assert'), { load } = require('./gas_mock');
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const gas = load();
t('rejects a wrong token', () => assert.strictEqual(JSON.parse(JSON.stringify(gas.get({ token: 'nope' }))).ok, false));
t('append writes a row with Logged At', () => {
  assert.ok(gas.post({ action: 'append', row: { Date: '2026-11-25', 'Start Time': '19:30', Category: 'Meds', Notes: 'Septra 2 ml', 'Logged By': 'Mike' } }).ok);
  const g = gas.get(); assert.strictEqual(g.rows.length, 1); assert.strictEqual(g.rows[0]['Logged By'], 'Mike'); assert.ok(g.rows[0]['Logged At']);
});
t('end fills End Time on the open row', () => {
  gas.post({ action: 'append', row: { Date: '2026-11-25', 'Start Time': '13:00', Category: 'Sleep - Nap' } });
  assert.ok(gas.post({ action: 'end', row: { Category: 'Sleep - Nap', 'End Time': '14:10', 'Duration (min)': 70 } }).ok);
  assert.strictEqual(gas.get().rows.find(r => r.Category === 'Sleep - Nap')['End Time'], '14:10');
});
t('update and delete find the row', () => {
  const r = gas.get().rows.find(x => x.Category === 'Sleep - Nap');
  assert.ok(gas.post({ action: 'update', rowNum: r._row, match: { Date: r.Date, Category: r.Category, 'Start Time': r['Start Time'] }, row: { Notes: 'fixed' } }).ok);
  assert.strictEqual(gas.get().rows.find(x => x.Category === 'Sleep - Nap').Notes, 'fixed');
  assert.ok(gas.post({ action: 'delete', rowNum: r._row, match: { Date: r.Date, Category: r.Category, 'Start Time': r['Start Time'] } }).ok);
  assert.ok(!gas.get().rows.some(x => x.Category === 'Sleep - Nap'));
});
t('end merges tags and saves Asleep At (v1.5)', () => {
  gas.post({ action: 'append', row: { Date: '2026-11-26', 'Start Time': '09:57', Category: 'Sleep - Nap', Tags: 'crib' } });
  assert.ok(gas.post({ action: 'end', row: { Category: 'Sleep - Nap', 'End Time': '11:20', 'Duration (min)': 83, Tags: 'rocking, crib, lullaby', 'Asleep At': '10:12' } }).ok);
  const r = gas.get().rows.find(x => x['Start Time'] === '09:57');
  assert.strictEqual(r.Tags, 'crib, rocking, lullaby'); assert.strictEqual(r['Asleep At'], '10:12'); assert.strictEqual(r['End Time'], '11:20');
});
t('no Config / Medications tabs until first write', () => { const g = gas.get(); assert.deepStrictEqual(g.config, {}); assert.strictEqual(g.meds, null); });
t('config upsert creates the tab and stamps updates', () => {
  assert.ok(gas.post({ action: 'config', by: 'Mike', items: [{ key: 'title', value: 'Ava' }, { key: 'child:main:targets', value: { bedtime: '19:30' } }] }).ok);
  gas.post({ action: 'config', items: [{ key: 'title', value: 'Ava routine' }] });
  const c = gas.get().config; assert.strictEqual(c.title.value, 'Ava routine'); assert.strictEqual(c['child:main:targets'].value.bedtime, '19:30');
  assert.strictEqual(gas.tabs.Config.rows.filter(r => r[0] === 'title').length, 1);
});
t('medications rewrite and clear', () => {
  gas.post({ action: 'meds', by: 'Mike', rows: [{ Name: 'Septra', Dose: '2 ml', Times: '19:30', From: '2026-11-01' }] });
  let m = gas.get().meds; assert.strictEqual(m.length, 1); assert.strictEqual(m[0].Dose, '2 ml'); assert.strictEqual(m[0]['Updated By'], 'Mike');
  gas.post({ action: 'meds', rows: [] }); m = gas.get().meds; assert.deepStrictEqual(m, []);
});
t('appointments: matched, titled, visits kept apart', () => {
  const day = (h, m, d = 3) => { const x = new Date(Date.now() + d * 864e5); x.setUTCHours(h, m, 0, 0); return x; };
  const g2 = load({ calendars: [
    { name: 'Famille', events: [
      { title: 'Visite parents et Ava', start: day(12, 0), end: day(13, 30) },
      { title: 'Dentiste Ava', start: day(14, 30), end: day(15, 15) },
      { title: 'Visite médicale CLSC', start: day(9, 30, 5), end: day(10, 0, 5) },
      { title: 'Pédiatre (annulé)', start: day(9, 0, 6), end: day(9, 30, 6) },
      { title: 'Vaccin', start: day(0, 0, 7), end: day(0, 0, 8), allDay: true } ] },
    { name: 'Mike travail', events: [{ title: 'Doctor appointment', start: day(16, 0), end: day(16, 30) }] } ] }).get();
  assert.deepStrictEqual(g2.planned.map(v => v.start), ['12:00'], 'only the parents’ visit is a visit (not “Visite médicale”)');
  assert.deepStrictEqual(g2.appts.map(a => a.title), ['Dentiste Ava', 'Doctor appointment', 'Visite médicale CLSC'], 'cancelled and all-day ones are left out');
  assert.ok(g2.appts.every(a => a.id && a.calendar && /^\d\d:\d\d$/.test(a.start)));
  assert.strictEqual(g2.scriptVersion, '1.18');
});
t('the part before a dash decides: home visit, family visit, appointment', () => {
  const day = (h, d) => { const x = new Date(Date.now() + d * 864e5); x.setUTCHours(h, 0, 0, 0); return x; };
  const ev = (title, d) => ({ title, start: day(10, d), end: day(11, d) });
  const g3 = load({ calendars: [{ name: 'Famille', events: [ev('Home visit - Marie (TS)', 2), ev('Home visit - Dr Martin', 3), ev('Visite parents et Ava - Julie TS', 4), ev('Ava - pédiatre', 5), ev('Visite à domicile CLSC', 6)] }] }).get();
  assert.deepStrictEqual(g3.planned.length, 1, 'only the parents’ visit is time away');
  const byT = Object.fromEntries(g3.appts.map(a => [a.title, a.home]));
  assert.deepStrictEqual(byT, { 'Home visit - Marie (TS)': true, 'Home visit - Dr Martin': true, 'Ava - pédiatre': false, 'Visite à domicile CLSC': true });
});
t('viewer keys get no appointments or settings', () => {
  const code = require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
  assert.ok(/const shared = viewer \? \{\} :/.test(code));
});

// ── v1.7: secret and viewer keys in Script Properties; claim (one-tap updates removed in v1.11) ──
t('a fresh script is unclaimed until a dashboard claims it', () => {
  const g = load({ claim: false });
  const r = JSON.parse(g.api.doGet({ parameter: { token: '' } }));
  assert.strictEqual(r.ok, false); assert.strictEqual(r.unclaimed, true); assert.strictEqual(r.scriptVersion, '1.18');
  assert.strictEqual(g.raw({ action: 'append', token: 'x', row: { Category: 'Meds' } }).unclaimed, true, 'no writes before claim');
  assert.strictEqual(g.raw({ action: 'claim', secret: 'too-short' }).ok, false);
  assert.ok(g.raw({ action: 'claim', secret: 'a-long-enough-secret-123', viewers: { 'view-abc': { label: 'TS', exclude: ['Guest'] } } }).ok);
  assert.strictEqual(g.store.SECRET, 'a-long-enough-secret-123');
  const again = g.raw({ action: 'claim', secret: 'someone-elses-secret-99999' });
  assert.strictEqual(again.ok, false); assert.strictEqual(again.claimed, true); assert.strictEqual(g.store.SECRET, 'a-long-enough-secret-123');
  assert.strictEqual(JSON.parse(g.api.doGet({ parameter: { token: 'a-long-enough-secret-123' } })).ok, true);
});
t('viewer keys come from Script Properties and can be replaced or revoked', () => {
  const g = load();
  g.post({ action: 'append', row: { Date: '2026-11-25', 'Start Time': '10:00', Category: 'Guest' } });
  g.post({ action: 'append', row: { Date: '2026-11-25', 'Start Time': '11:00', Category: 'Meds' } });
  assert.strictEqual(g.get({ token: 'view-1' }).ok, false);
  assert.ok(g.post({ action: 'viewers', viewers: { 'view-1': { label: 'TS', exclude: ['Guest'] } } }).ok);
  const v = g.get({ token: 'view-1' });
  assert.ok(v.ok); assert.deepStrictEqual(v.rows.map(r => r.Category), ['Meds']); assert.strictEqual(v.viewer.label, 'TS'); assert.strictEqual(v.config, undefined);
  assert.strictEqual(g.raw({ action: 'append', token: 'view-1', row: { Category: 'Meds' } }).error, 'This is a read-only viewer key');
  assert.strictEqual(g.raw({ action: 'viewers', token: 'view-1', viewers: {} }).ok, false, 'a viewer can’t change keys');
  g.post({ action: 'viewers', viewers: {} });
  assert.strictEqual(g.get({ token: 'view-1' }).ok, false, 'revoked');
});
t('the secret can be changed; resetConnection lets a dashboard claim again', () => {
  const g = load();
  assert.ok(g.post({ action: 'secret', newSecret: 'brand-new-secret-abcdefgh' }).ok);
  assert.strictEqual(g.get().ok, false); assert.ok(g.get({ token: 'brand-new-secret-abcdefgh' }).ok);
  g.api.resetConnection(); assert.strictEqual(g.get().unclaimed, true);
});
t('one-tap updates are gone (v1.11): no selfUpdate flag, the action is refused, diagnose never calls the Apps Script API', () => {
  const g = load({ props: { ALLOW_SELF_UPDATE: 'true' } });
  assert.strictEqual(g.get().selfUpdate, undefined);
  const r = g.post({ action: 'selfUpdate', files: { Code: "const SCRIPT_VERSION = '9.0';\nfunction doGet(e) {}" } });
  assert.notStrictEqual(r.version, '9.0');
  const out = g.api.diagnose();
  assert.ok(/v1\.18/.test(out) && /secret set\): yes/.test(out) && /New version/.test(out), out);
  assert.strictEqual(g.apiCalls.length, 0);
});
t('private notes never reach a viewer key (v1.8)', () => {
  const g = load();
  g.post({ action: 'append', row: { Date: '2026-11-27', 'Start Time': '17:45', Category: 'Dinner', Notes: 'ate well', 'Private Notes': 'only for us' } });
  g.post({ action: 'viewers', viewers: { 'view-1': { label: 'TS', exclude: [] } } });
  const f = g.get(), v = g.get({ token: 'view-1' });
  assert.strictEqual(f.rows[0]['Private Notes'], 'only for us');
  assert.ok(!v.headers.some(h => /private/i.test(h)) && !('Private Notes' in v.rows[0]));
  assert.strictEqual(v.rows[0].Notes, 'ate well');
});
t('the code holds no secret', () => {
  const code = require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
  assert.ok(!/const SECRET\s*=\s*'/.test(code) && !/const VIEWERS\s*=/.test(code));
});
// ── v1.10: translations ──
t('translate: each text once, kept in a Translations tab, returned with the rows', () => {
  const g = load();
  g.post({ action: 'append', row: { Date: '2026-11-27', 'Start Time': '15:50', Category: 'Health / Incident', Notes: 'Mild rash on cheeks after lunch' } });
  let r = g.post({ action: 'translate', to: 'fr', texts: ['Mild rash on cheeks after lunch', 'Mild rash on cheeks after lunch', '', 'Clingy after the visit'] });
  assert.ok(r.ok && r.added === 2 && r.translations.length === 2, JSON.stringify(r));
  assert.strictEqual(r.translations[0][2], '[fr] Mild rash on cheeks after lunch');
  r = g.post({ action: 'translate', to: 'fr', texts: ['Clingy after the visit'] });
  assert.ok(r.added === 0 && g.trCalls.length === 2, 'cached, not translated again');
  const got = g.get().translations; assert.strictEqual(got.length, 2);
  assert.ok(!g.post({ action: 'translate', to: 'de', texts: ['x'] }).ok);
});
t('translate: viewer keys get only translations of notes they can see, and cannot translate', () => {
  const g = load(); g.post({ action: 'viewers', viewers: { 'view-key-1': { label: 'TS', exclude: ['Family Contact'] } } });
  g.post({ action: 'append', row: { Date: '2026-11-27', 'Start Time': '10:00', Category: 'Milestone', Notes: 'First steps' } });
  g.post({ action: 'append', row: { Date: '2026-11-27', 'Start Time': '11:00', Category: 'Family Contact', Notes: 'Mom asked for photos' } });
  g.post({ action: 'translate', to: 'fr', texts: ['First steps', 'Mom asked for photos'] });
  const v = JSON.parse(g.api.doGet({ parameter: { token: 'view-key-1' } }));
  assert.deepStrictEqual(v.translations.map(x => x[1]), ['First steps']);
  assert.ok(!g.raw({ token: 'view-key-1', action: 'translate', to: 'fr', texts: ['First steps'] }).ok);
});
t('family: merged by key, newer wins, tombstones stay, never sent to viewers (v1.12)', () => {
  const g = load();
  let f = g.get().family; assert.deepStrictEqual(f, { people: [], links: [] });
  let r = g.post({ action: 'family', people: [{ id: 'p1', tree: 'ours', name: 'Ana', born: '1986-05', at: 10 }, { id: 'p2', tree: 'ours', name: 'Ben', at: 10 }],
    links: [{ a: 'p1', b: 'p2', type: 'partner', kind: 'married', start: '2015-05', at: 10 }] });
  assert.ok(r.ok); assert.strictEqual(r.family.people.length, 2); assert.strictEqual(r.family.people[0].born, '1986-05', 'text, not a date');
  g.post({ action: 'family', people: [{ id: 'p1', tree: 'ours', name: 'Old name', at: 5 }], links: [] });
  assert.strictEqual(g.get().family.people[0].name, 'Ana', 'an older edit loses');
  g.post({ action: 'family', people: [{ id: 'p2', tree: 'ours', name: 'Ben', at: 20, del: true }], links: [{ a: 'p1', b: 'p2', type: 'partner', kind: 'married', at: 20, del: true }] });
  f = g.get().family; assert.strictEqual(f.people.find(p => p.id === 'p2').del, true); assert.strictEqual(f.links[0].del, true);
  g.post({ action: 'family', people: [{ id: 'p2', tree: 'ours', name: 'Ben', at: 15 }], links: [] });
  assert.strictEqual(g.get().family.people.find(p => p.id === 'p2').del, true, 'a stale phone can’t bring a deleted person back');
  g.post({ action: 'viewers', viewers: { 'view-9': { label: 'TS' } } });
  assert.strictEqual(g.get({ token: 'view-9' }).family, undefined);
});
t('family: an older People tab gets Contact and Into, by header (v1.18)', () => {
  const g = load(); g.tabs['Family People'] = null;
  g.post({ action: 'family', people: [{ id: 'p1', tree: 'birth', name: 'Ana', at: 10 }], links: [] });
  const sh = g.tabs['Family People'];   // make it look like a v1.12 tab: drop the two new columns
  sh.rows.forEach(r => { const i = sh.rows[0].indexOf('Contact'); if (i >= 0) r.splice(i, 2); });
  assert.ok(!sh.rows[0].includes('Contact'));
  g.post({ action: 'family', people: [{ id: 'p1', tree: 'birth', name: 'Ana', contact: 'in touch', at: 20 }, { id: 'p2', tree: 'birth', name: '?', into: 'p1', del: true, at: 20 }], links: [] });
  const f = g.get().family, h = sh.rows[0];
  assert.ok(h.includes('Contact') && h.includes('Into')); assert.strictEqual(h[h.length - 1], 'Into', 'new columns are added at the end');
  assert.strictEqual(f.people.find(p => p.id === 'p1').contact, 'in touch'); assert.strictEqual(f.people.find(p => p.id === 'p1').name, 'Ana');
  assert.strictEqual(f.people.find(p => p.id === 'p2').into, 'p1');
});
t('day summaries: dates in GET, text on request, French once, bulk without translating, delete, never to viewers (v1.13)', () => {
  const g = load();
  assert.deepStrictEqual(g.get().daySums, []);
  const long = 'November 28, 2026 — Daily Log Summary\n' + 'She napped well. '.repeat(400) + '\nEvening\nBath, bottle, bed.';
  let r = g.post({ action: 'daysum', op: 'put', date: '2026-11-28', text: long, by: 'Mike' });
  assert.ok(r.ok); assert.strictEqual(r.saved[0].fr, true); assert.ok(r.saved[0].words > 1000);
  const idx = g.get().daySums; assert.strictEqual(idx.length, 1); assert.strictEqual(idx[0].date, '2026-11-28'); assert.strictEqual(idx[0].text, undefined, 'no text in GET');
  let it = g.post({ action: 'daysum', op: 'get', dates: ['2026-11-28'] }).items[0];
  assert.strictEqual(it.text, long); assert.ok(/^\[fr\] /.test(it.fr), 'translated'); assert.ok(it.fr.split('\n').length >= 3, 'translated in pieces, lines kept');
  r = g.post({ action: 'daysum', op: 'putMany', items: [{ date: '2026-11-27', text: 'Nov 27 notes' }, { date: 'nope', text: 'x' }, { date: '2026-11-28', text: 'Replaced' }] });
  assert.strictEqual(r.saved.length, 2); assert.strictEqual(r.saved[0].fr, false);
  assert.strictEqual(g.get().daySums.length, 2, 'one per day: the 28th was replaced, not added');
  it = g.post({ action: 'daysum', op: 'get', dates: ['2026-11-27'], lang: 'fr' }).items[0];
  assert.strictEqual(it.fr, '[fr] Nov 27 notes', 'French made on demand for bulk imports');
  assert.strictEqual(g.post({ action: 'daysum', op: 'get', dates: ['2026-11-27'] }).items[0].fr, '[fr] Nov 27 notes', '…and kept');
  assert.strictEqual(g.post({ action: 'daysum', op: 'delete', date: '2026-11-27' }).deleted, true);
  assert.strictEqual(g.get().daySums.length, 1);
  g.post({ action: 'viewers', viewers: { 'view-9': { label: 'TS' } } });
  assert.strictEqual(g.get({ token: 'view-9' }).daySums, undefined);
});
t('money: merged by ID, newer wins, tombstones, text kept as typed, never to viewers (v1.14)', () => {
  const g = load();
  assert.deepStrictEqual(g.get().money, []);
  let r = g.post({ action: 'money', rows: [{ id: 'm1', kind: 'expense', date: '2026-11-20', amount: '24.99', type: 'books', at: 10 }, { id: 'm2', kind: 'trip', date: '2026-11-30', from: 'home', to: 'Hôpital Ste-Justine', km: '12.3', way: '2', claim: true, at: 10 }] });
  assert.ok(r.ok); assert.strictEqual(r.money.length, 2); assert.strictEqual(r.money[0].amount, '24.99'); assert.strictEqual(r.money[1].way, '2');
  assert.strictEqual(g.tabs['Money'].getRange(1, 1, 1, 18).getValues()[0][0], 'ID');
  r = g.post({ action: 'money', rows: [{ id: 'm1', kind: 'expense', amount: '20', at: 5 }] });
  assert.strictEqual(r.money.find(x => x.id === 'm1').amount, '24.99', 'an older edit loses');
  r = g.post({ action: 'money', rows: [{ id: 'm1', kind: 'expense', amount: '24.99', del: true, at: 20 }, { id: 'm3', kind: 'qpip', who: 'p2', for: '2026-11-15,2026-11-22', amount: '1480.20', at: 20 }] });
  assert.strictEqual(r.money.find(x => x.id === 'm1').del, true, 'tombstone kept'); assert.strictEqual(r.money.find(x => x.id === 'm3').for, '2026-11-15,2026-11-22');
  g.post({ action: 'viewers', viewers: { 'view-m': { label: 'TS' } } });
  assert.strictEqual(g.get({ token: 'view-m' }).money, undefined);
  assert.strictEqual(g.post({ action: 'money', rows: [] }).money.length, 3);
});
t('distance: driving km from Google Maps (Canada, alternatives), cached; no route is an error (v1.15)', () => {
  const g = load();
  let r = g.post({ action: 'distance', from: '123 Rue A, Montréal', to: 'CHU Sainte-Justine' });
  assert.ok(r.ok); assert.strictEqual(r.km, 12.3); assert.strictEqual(r.min, 15); assert.strictEqual(r.to, 'CHU Sainte-Justine, QC');
  assert.ok(/@ca\+alt$/.test(g.mapsCalls[0]), 'looked up in Canada, with alternatives: ' + g.mapsCalls[0]);
  assert.deepStrictEqual(r.routes.map(x => [x.km, x.via]), [[12.3, 'A-15 S'], [15, 'R-117']], 'Google’s recommended route first, then the others');
  g.post({ action: 'distance', from: '123 Rue A, Montréal', to: 'chu sainte-justine' });
  assert.strictEqual(g.mapsCalls.length, 1, 'same trip (any case) comes from the cache');
  r = g.post({ action: 'distance', from: 'Home', to: 'Nowhere at all' }); assert.strictEqual(r.ok, false); assert.ok(/no route/.test(r.error));
  assert.strictEqual(g.post({ action: 'distance', from: '', to: 'x' }).ok, false);
});
t('appendMany writes a batch in one go, adding missing columns (v1.17)', () => {
  const before = gas.get().rows.length;
  const r = gas.post({ action: 'appendMany', rows: [{ Date: '2026-05-01', 'Start Time': '13:00', 'End Time': '14:10', Category: 'Sleep - Nap', Notes: 'Huckleberry' }, { Date: '2026-05-01', 'Start Time': '15:00', Category: 'Pump', Left: '60', Right: '70' }] });
  assert.ok(r.ok); assert.strictEqual(r.appended, 2);
  const g = gas.get(); assert.strictEqual(g.rows.length, before + 2); const p = g.rows.find(x => x.Category === 'Pump' && x.Date === '2026-05-01'); assert.strictEqual(String(p.Right), '70'); assert.ok(p['Logged At']);
  assert.strictEqual(gas.post({ token: 'nope', action: 'appendMany', rows: [{ Date: '2026-05-02', Category: 'Bath' }] }).ok, false);
});
t('app use: one row per device and day, replaced by the newer totals; a viewer key may send its own; never to viewers (v1.16)', () => {
  const g = load();
  assert.deepStrictEqual(g.get().usage, []);
  assert.ok(g.post({ action: 'usage', rows: [{ date: '2026-12-05', device: 'd1', who: 'Mike', platform: 'Android · app', opens: 3, refreshes: 5, min: 12.34, logs: 4 }, { date: 'bad', device: 'x' }] }).ok);
  g.post({ action: 'usage', rows: [{ date: '2026-12-05', device: 'd1', who: 'Mike', platform: 'Android · app', opens: 4, refreshes: 7, min: 20, logs: 6 }, { date: '2026-12-05', device: 'd2', who: 'Tracey', platform: 'iPhone · browser', opens: 1, refreshes: 1, min: 2, logs: 1 }] });
  let u = g.get().usage; assert.strictEqual(u.length, 2, 'the same device and day is one row');
  assert.deepStrictEqual([u[0].who, u[0].opens, u[0].refreshes, u[0].min, u[0].logs], ['Mike', '4', '7', '20', '6']);
  g.post({ action: 'viewers', viewers: { 'view-u': { label: 'TS' } } });
  assert.ok(g.post({ token: 'view-u', action: 'usage', rows: [{ date: '2026-12-05', device: 'd3', who: 'anything', platform: 'Windows · browser', opens: 1, refreshes: 2, min: 5 }] }).ok, 'a viewer key can send its app use');
  assert.strictEqual(g.get().usage.find(x => x.device === 'd3').who, '👁 TS', 'named by its label');
  assert.strictEqual(g.post({ token: 'view-u', action: 'money', rows: [] }).ok, false, 'but nothing else');
  assert.strictEqual(g.get({ token: 'view-u' }).usage, undefined, 'never sent to a viewer');
  assert.strictEqual(g.post({ token: 'nope', action: 'usage', rows: [] }).ok, false);
});
console.log(`apps_script: ${n} checks passed`);
