// Builds index.html from src/ in the order listed in src/BUILD_ORDER, and inlines apps-script/Code.gs as the
// APPS_SCRIPT string (Settings shows and copies it). Then syntax-checks the page's script and Code.gs.
// Usage (from the repo root, any OS): node tools/build.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), src = path.join(root, 'src');
const order = fs.readFileSync(path.join(src, 'BUILD_ORDER'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const gs = fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8'), rem = fs.readFileSync(path.join(root, 'apps-script', 'Reminders.gs'), 'utf8');
const fail = msg => { console.error('BUILD FAILED: ' + msg); process.exit(1); };
if (/const SECRET\s*=\s*'/.test(gs) || !/getProperty\('SECRET'\)/.test(gs)) fail('apps-script/Code.gs must read the secret from Script Properties, never hold one');
try { new vm.Script(gs, { filename: 'apps-script/Code.gs' }); new vm.Script(rem, { filename: 'apps-script/Reminders.gs' }); } catch (e) { fail(e.stack); }
{ const sv = (gs.match(/const SCRIPT_VERSION = '([\d.]+)'/) || [])[1], src = fs.readFileSync(path.join(root, 'src', 'core', 'version.js'), 'utf8'), rv = (src.match(/const REQUIRED_SCRIPT = '([\d.]+)'/) || [])[1];
  if (sv !== rv) fail(`REQUIRED_SCRIPT (${rv}) in src/core/version.js must match SCRIPT_VERSION (${sv}) in apps-script/Code.gs, or the dashboard won't offer the update`); }
if (!/const NTFY_TOPIC = 'baby-routine-CHANGE-ME'/.test(rem)) fail('apps-script/Reminders.gs must keep the placeholder NTFY_TOPIC');
// Code.gs as a JS template literal: escape \ ` and ${ so the string is exactly the file
const asLiteral = s => '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';
const seen = new Set();
const html = order.map(f => {
  if (f === '@apps-script') return `const APPS_SCRIPT = ${asLiteral(gs)};\n`;
  if (f === '@reminders') return `const REMINDERS_GS = ${asLiteral(rem)};\n`;
  const p = path.join(src, f); if (!fs.existsSync(p)) fail(`${f} is listed in BUILD_ORDER but doesn't exist`);
  seen.add(path.normalize(f)); return fs.readFileSync(p, 'utf8');
}).join('');
// every source file must be listed (a forgotten file would silently drop code)
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const missing = walk(src).map(p => path.relative(src, p)).filter(f => f !== 'BUILD_ORDER' && !seen.has(path.normalize(f)));
if (missing.length) fail('not listed in src/BUILD_ORDER: ' + missing.join(', '));
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) fail('no inline <script> in the output');
scripts.forEach((code, i) => { try { new vm.Script(code, { filename: `index.html <script> #${i + 1}` }); } catch (e) { fail(e.stack); } });
const ver = (html.match(/const APP_VERSION = '([^']+)'/) || [])[1];
// The app's name lives only in src/core/version.js (APP_NAME): stamp it into the page and keep the files outside the page in step
const name = (html.match(/const APP_NAME = '([^']+)'/) || [])[1]; if (!name) fail('APP_NAME missing from src/core/version.js');
const logo = fs.readFileSync(path.join(root, 'brand', 'logo.svg'), 'utf8').trim();   // the brand mark (tools/make-icons.py); @@ = id prefix per copy
const out = html.replace(/\{\{APP_NAME\}\}/g, name).replace(/\{\{BRAND_MARK:(\w+)\}\}/g, (_, id) => logo.replace(/@@/g, 'bm' + id).replace(/\n/g, ''));
if (/\{\{BRAND_MARK/.test(out) || /`/.test(logo)) fail('brand mark placeholder left in the page, or brand/logo.svg holds a backtick');
const sync = (file, fn) => { const p = path.join(root, file), before = fs.readFileSync(p, 'utf8'), after = fn(before); if (after !== before) { fs.writeFileSync(p, after); console.log(`  ${file}: name updated to ${name}`); } };
sync('manifest.webmanifest', t => { const m = JSON.parse(t); m.name = name; m.short_name = name; return JSON.stringify(m, null, 2).replace(/\{ "src"/g, '{ "src"') + '\n'; });
sync('sw.js', t => t.replace(/^\/\/ .*? — service worker:/, `// ${name} — service worker:`));
sync('apps-script/Code.gs', t => t.replace(/^\/\/ .*? — Apps Script v/, `// ${name} — Apps Script v`));
sync('apps-script/Reminders.gs', t => t.replace(/^\/\/ .*? — /, `// ${name} — `));
sync('README.md', t => t.replace(/^# 🌙 .*$/m, `# 🌙 ${name}`).replace(/\*\*Version [0-9][^*]*\*\*/, `**Version ${ver}**`));   // 3.8.7: the README's version follows APP_VERSION
if (/\{\{APP_NAME\}\}/.test(out)) fail('an {{APP_NAME}} placeholder was left in the page');
{ // the old names may only appear in APP_OLD_NAMES and in the changelog history, so a rename can't leave stragglers
  const olds = JSON.parse(((out.match(/const APP_OLD_NAMES = (\[[^\]]*\])/) || [])[1] || '[]').replace(/'/g, '"'));
  const body = out.replace(/const APP_OLD_NAMES = \[[^\]]*\];/, '').replace(/const CHANGELOG = \[[\s\S]*?\n\];/, '');
  const left = olds.filter(o => body.includes(o)); if (left.length) fail(`old app name still in the page: ${left.join(', ')} (use APP_NAME)`);
}
fs.writeFileSync(path.join(root, 'index.html'), out);
console.log(`BUILD OK · v${ver} · index.html ${(html.length / 1024).toFixed(0)} KB from ${order.length} files`);
