// V13 parent check-in stays private: nothing in features/parent-check.js may write to the Sheet, the outbound queue
// or the network, and no other file (reports, exports, Copy for AI, search, sync) may read its storage.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'src');
const src = fs.readFileSync(path.join(root, 'features', 'parent-check.js'), 'utf8');
let fails = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { console.log('  ✗ ' + m); fails++; } };
console.log('parent check-in privacy');
for (const bad of ['saveQuickOp', 'postOp', 'QUEUE', 'flushQueue', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'S.endpoint', 'cfgSync', 'saveSettings('])
  ok(!src.includes(bad), `parent-check.js doesn't use ${bad}`);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]);
const others = walk(root).filter(f => !f.endsWith(path.join('features', 'parent-check.js')) && /\.(js|html)$/.test(f));
const leaks = others.filter(f => /bld\.parent|LS_PARENT|pcLog\(|PC\.log/.test(fs.readFileSync(f, 'utf8')));
ok(!leaks.length, 'no other file reads the check-ins' + (leaks.length ? ': ' + leaks.join(', ') : ''));
ok(/LS_PARENT = 'bld\.parent\.v1'/.test(src), 'stored under its own device-only key');
const storage = fs.readFileSync(path.join(root, 'next', 'storage.js'), 'utf8');
ok(!/parent/.test(storage), 'not in the storage migration/import list');
if (fails) { console.log(`${fails} failed`); process.exit(1); } console.log('all passed');
