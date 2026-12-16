/* ── Connecting to the Apps Script (v1.30, script v1.7) ──
   The secret and the viewer keys live in the script's Script Properties, not in its code. The first dashboard to reach
   a freshly deployed script “claims” it: it sends a secret (this device's, or a new random one) and the viewer keys.
   Other phones join with a “connect” link. The Sharing screen keeps the viewer keys on the script up to date.
   Script updates are done by hand (one-tap updates were removed in v1.48: Google requires the Apps Script API in the
   script's hidden Cloud project, which families usually can't open). */
/** Private notes (v1.38): a second notes field for the family only. Off by default; needs script v1.8 when a Sheet is
    connected, because older scripts would send the column to viewer keys. */
const privReady = () => DATA.source !== 'live' || scriptAtLeast('1.8');
const privOn = () => !!S.privateNotes && !viewOnly() && privReady();
const SECRET_MIN_LEN = 16;
const newSecret = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 32);
const scriptAtLeast = v => DATA.source === 'live' && !!SCRIPT_SEEN && cmpVer(SCRIPT_SEEN, v) >= 0;
/** Viewer keys in the shape the script filters with. */
function viewersForScript(){
  return Object.fromEntries((S.share?.viewers || []).map(v => [v.key, { label: v.label || 'Viewer', exclude: v.exclude || [],
    ...(v.from ? { from: v.from } : {}), ...(v.child ? { child: v.child.keys, childName: v.child.name, blank: !!v.child.blank } : {}) }]));
}
async function scriptPost(body){
  const r = await fetch(S.endpoint.trim(), { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
  return JSON.parse(await r.text());
}
/** First connection to a new script: set the secret (keeping this device's if it's long enough) and the viewer keys. */
async function claimScript(){
  const fresh = !S.token || S.token.length < SECRET_MIN_LEN, secret = fresh ? newSecret() : S.token;
  const j = await scriptPost({ action: 'claim', secret, viewers: viewersForScript() });
  if (!j.ok) throw new Error(j.claimed
    ? L('This script is already connected to another phone. On that phone: Settings → Data source → “Connect another phone”, and open the link here.', 'Ce script est déjà relié à un autre téléphone. Sur celui-ci : Réglages → Source de données → « Relier un autre téléphone », puis ouvrez le lien ici.')
    : (j.error || 'Could not connect'));
  S.token = secret; saveSettings();
  return true;
}
/** Send the current viewer keys to the script: creating or removing one takes effect at once. */
async function pushViewers({ quiet = false } = {}){
  if (!S.endpoint || !S.token || viewOnly() || !scriptAtLeast('1.7')) return false;
  try { const j = await scriptPost({ action: 'viewers', token: S.token, viewers: viewersForScript() }); if (!j.ok) throw new Error(j.error); return true; }
  catch (err) { if (!quiet) toast(L('Couldn’t update the viewer keys on the script: ', 'Impossible de mettre à jour les clés lecteur sur le script : ') + err.message, true); return false; }
}

/* “Connect another phone”: a link carrying the script URL and the secret, read once on open and removed from the address bar. */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const connectLink = () => location.origin + location.pathname + '#connect=' + b64u(JSON.stringify({ u: S.endpoint.trim(), t: S.token }));
function readConnectLink(){
  const m = location.hash.match(/^#connect=([\w-]+)/); if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);   // don't leave the secret in the address bar or history
  return applyConnectCode(m[1]);
}
/** A pasted connect link (iPhone Home Screen apps don't share storage with Safari, so the link is pasted in the app). */
function pasteConnectLink(text){
  const m = String(text || '').match(/#connect=([\w-]+)/); if (!m) { toast(L('That isn’t a connect link: it should contain “#connect=”', 'Ce n’est pas un lien de connexion : il doit contenir « #connect= »'), true); return false; }
  if (!applyConnectCode(m[1])) return false;
  syncLive({ quiet: true }); renderSettings(); return true;
}
function applyConnectCode(code){
  const m = [, code];
  let c; try { c = JSON.parse(unb64u(m[1])); } catch (err) { toast(L('That connect link is damaged', 'Ce lien de connexion est abîmé'), true); return false; }
  if (!(/^https:\/\/script\.google(usercontent)?\.com\//.test(c.u || '') || isGsEndpoint(c.u)) || !c.t) { toast(L('That connect link is damaged', 'Ce lien de connexion est abîmé'), true); return false; }
  if (S.endpoint && (S.endpoint.trim() !== c.u || S.token !== c.t) && !confirm(L('Connect this phone to the Sheet in this link? It replaces the Sheet this phone is connected to now.', 'Relier ce téléphone à la feuille de ce lien ? Elle remplace celle à laquelle il est relié maintenant.'))) return false;
  S.endpoint = c.u; S.token = c.t; saveSettings();
  toast(L('Connected to your family’s Sheet', 'Relié à la feuille de la famille'));
  return true;
}
async function shareConnectLink(){
  const url = connectLink(), text = L('Open this on your phone to connect the baby dashboard. It works like a password: send it only to the other caregiver.', 'Ouvrez ceci sur votre téléphone pour relier le tableau de bord. C’est comme un mot de passe : ne l’envoyez qu’à l’autre parent.');
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (err) { if (err.name === 'AbortError') return; } }
  toast(await copyText(url) ? L('Link copied: send it privately', 'Lien copié : envoyez-le en privé') : L('Copy failed', 'Échec de la copie'), !navigator.clipboard);
}

/** Data source pane: connection status, “connect another phone”, script version and update. */
function connectPasteHTML(){
  return `<details class="connect-paste" style="margin-top:8px" ${S.endpoint ? '' : 'open'}><summary class="faint">${L('Got a connect link? (iPhone: paste it here)', 'Vous avez un lien de connexion ? (iPhone : collez-le ici)')}</summary>
    <div class="row wrap" style="margin-top:6px"><input type="text" id="connectPaste" placeholder="${esc(L('Paste the link from the other phone', 'Collez le lien reçu'))}" autocomplete="off" style="flex:1;min-width:180px"><button class="btn sm primary" data-act="connectPaste">${L('Connect', 'Relier')}</button></div></details>`;
}
function connectPaneHTML(){
  if (viewOnly() || IS_NATIVE) return '';   // the app: Google sign-in and sharing (native/gsheet.js) replace connect links, the script check and its version
  if (!S.endpoint) return `<h4>${L('Joining a family that’s already set up?', 'Vous rejoignez une famille déjà configurée ?')}</h4>${connectPasteHTML()}`;
  const live = DATA.source === 'live';
  return `<h4>${L('Other phones', 'Autres téléphones')}</h4>
    <p class="hint" style="margin-top:0">${L('Send this link to the other caregiver; opening it on their phone connects it to the same Sheet. It works like a password, so send it privately (a text, not a group chat).', 'Envoyez ce lien à l’autre parent ; en l’ouvrant sur son téléphone, celui-ci se relie à la même feuille. C’est comme un mot de passe : envoyez-le en privé (un texto, pas un groupe).')}</p>
    <div class="row wrap"><button class="btn" data-act="connectLink" ${S.token ? '' : 'disabled'}>🔗 ${L('Connect another phone', 'Relier un autre téléphone')}</button></div>
    <h4>🩺 ${L('Troubleshooting', 'Dépannage')}</h4>
    <div class="row wrap"><button class="btn" data-act="connCheck">${L('Check connection', 'Vérifier la connexion')}</button><button class="btn" data-act="connCopy">${L('Copy result', 'Copier le résultat')}</button></div>
    <pre class="code" id="connCheck" hidden style="white-space:pre-wrap"></pre>
    <p class="hint">${L('Shows exactly what your script URL answers (its version, rows, any error). For the script side, in Apps Script choose <span class="mono">diagnose</span> and ▸ Run: the log shows the code version, the connection and the permissions approved.', 'Montre exactement ce que répond l’adresse de votre script (sa version, les lignes, toute erreur). Côté script, dans Apps Script, choisissez <span class="mono">diagnose</span> et ▸ Exécuter : le journal montre la version du code, la connexion et les autorisations approuvées.')}</p>
    ${connectPasteHTML()}
    ${live ? `<h4>${L('Apps Script', 'Apps Script')}</h4>
    <p style="margin-top:0">v${esc(SCRIPT_SEEN === '0' ? '<1.0' : SCRIPT_SEEN)}${scriptOutdated() ? ` · <b>${L(`v${REQUIRED_SCRIPT} available`, `v${REQUIRED_SCRIPT} disponible`)}</b>` : ` · ${L('up to date', 'à jour')}`}</p>
    ${scriptOutdated() ? `<p class="hint">${L('To update: Setup guide → Copy script, paste it over everything in Code.gs, Save, then Deploy → Manage deployments → ✏️ → Version: <b>New version</b> → Deploy (same URL). Then tap Check connection above: it should report the new version.', 'Pour mettre à jour : Guide → Copier le script, collez-le à la place de tout le contenu de Code.gs, Enregistrez, puis Déployer → Gérer les déploiements → ✏️ → Version : <b>Nouvelle version</b> → Déployer (même URL). Touchez ensuite Vérifier la connexion ci-dessus : la nouvelle version doit s’afficher.')}</p>` : ''}` : ''}`;
}

/* v1.45.5: “Check connection”: asks the script URL directly and shows exactly what came back, ready to copy. */
async function connectionCheck(){
  const box = $('#connCheck'); if (!box) return;
  box.hidden = false; box.textContent = L('Checking…', 'Vérification…');
  const lines = [`${APP_NAME} v${APP_VERSION} · needs script v${REQUIRED_SCRIPT} · data source: ${DATA.source} · script last seen: v${SCRIPT_SEEN || '?'}`];
  const ep = String(S.endpoint || '').trim(), id = (ep.match(/\/s\/([^/]+)\//) || [])[1] || '';
  lines.push(`URL: ${ep ? ep.replace(id, id.slice(0, 6) + '…' + id.slice(-6)) : '(none)'} · secret on this phone: ${S.token ? S.token.length + ' chars' : 'none'}`);
  try {
    const u = new URL(ep); u.searchParams.set('token', S.token || ''); u.searchParams.set('_', Date.now());
    const t0 = Date.now(), r = await fetch(u, { cache: 'no-store', redirect: 'follow' }), txt = await r.text();
    lines.push(`HTTP ${r.status} in ${Date.now() - t0} ms · answered from ${new URL(r.url).hostname}`);
    let j = null; try { j = JSON.parse(txt); } catch {}
    if (!j) lines.push('Not JSON (first 200 chars): ' + txt.slice(0, 200).replace(/\s+/g, ' '));
    else lines.push(`ok: ${j.ok} · scriptVersion: ${j.scriptVersion || '(none)'} · unclaimed: ${!!j.unclaimed} · rows: ${(j.rows || []).length} · generated: ${j.generated || '-'}${j.error ? ' · error: ' + j.error : ''}`);
  } catch (err) { lines.push('Request failed: ' + err.message); }
  box.textContent = lines.join('\n');
}
