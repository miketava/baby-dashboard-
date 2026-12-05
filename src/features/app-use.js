/* ═════════════════════════════════════════════════════════════════════════════
   3.13.0 — APP USE: who uses CribSheets, how much, on what. Each device counts its own day: opens, refreshes
   (the ones you ask for), minutes on screen (only while it's showing and touched in the last 2 minutes) and
   entries logged. The totals go to the Sheet's “App Use” tab (Apps Script v1.16), one row per device and day,
   so every phone sees everyone's. Viewer keys send theirs too (named by the key's label) but never see any.
   Shown in Stats: by person, by platform, and minutes per day.
   ═════════════════════════════════════════════════════════════════════════════ */
const LS_USE = 'bld.use.v1';
let USE = lsGet(LS_USE, null) || {};
USE.device ||= 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); USE.days ||= {}; USE.dirty ||= {}; USE.server ||= [];
const useSave = () => lsSet(LS_USE, USE);
function usePlatform(){
  const ua = navigator.userAgent || '', touch = navigator.maxTouchPoints > 1;
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPod/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touch) ? 'iPad'
    : /CrOS/i.test(ua) ? 'Chromebook' : /Windows/i.test(ua) ? 'Windows' : /Macintosh|Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : L('Other', 'Autre');
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  return `${os} · ${app ? 'app' : 'browser'}`;
}
const useToday = () => isoOf(todayIdx());
function useBump(k, n = 1){
  const d = useToday(), x = USE.days[d] ||= { opens: 0, refreshes: 0, min: 0, logs: 0 };
  x[k] = Math.round(((x[k] || 0) + n) * 100) / 100; USE.dirty[d] = 1; USE.whoAt = ME.name || ''; useSave();
}
/** Send this device's changed days (the last 30) to the Sheet. Quietly does nothing until the script is v1.16. */
let useSending = false;
async function useFlush({ beacon = false } = {}){
  if (useSending || !S.endpoint || !S.token || DATA.source !== 'live' || !scriptAtLeast('1.16')) return false;
  const cut = isoOf(todayIdx() - 30), days = Object.keys(USE.dirty).filter(d => d >= cut); if (!days.length) return true;
  const plat = usePlatform(), rows = days.map(d => ({ date: d, device: USE.device, who: ME.name || '', platform: plat, ...USE.days[d] }));
  const body = JSON.stringify({ token: S.token, action: 'usage', rows });
  if (beacon && navigator.sendBeacon) { if (navigator.sendBeacon(S.endpoint.trim(), new Blob([body], { type: 'text/plain;charset=utf-8' }))) { days.forEach(d => delete USE.dirty[d]); useSave(); } return true; }
  useSending = true;
  try { const r = await fetch(S.endpoint.trim(), { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', keepalive: true });
    const j = JSON.parse(await r.text()); if (j.ok) { rows.forEach(x => { const c = USE.days[x.date]; if (c && ['opens', 'refreshes', 'min', 'logs'].every(k => c[k] === x[k])) delete USE.dirty[x.date]; }); useSave(); } return !!j.ok; }
  catch (err) { console.warn('app use', err); return false; } finally { useSending = false; }
}
/** From the Sheet (every device). */
function useFromServer(rows){ if (!Array.isArray(rows)) return; USE.server = rows.map(r => ({ date: r.date, device: r.device, who: r.who, platform: r.platform, opens: +r.opens || 0, refreshes: +r.refreshes || 0, min: +r.min || 0, logs: +r.logs || 0 })); useSave(); }
/** Every device's days, this device's own counts (newer) replacing what the Sheet has for it. */
function useRows(){
  const plat = usePlatform(), mine = Object.entries(USE.days).map(([date, x]) => ({ date, device: USE.device, who: ME.name || USE.whoAt || '', platform: plat, ...x, me: true }));
  const keep = USE.server.filter(r => r.device !== USE.device || !USE.days[r.date]);
  return [...keep, ...mine];
}

/* ── counting ── */
(() => {
  let lastInput = Date.now(), hiddenAt = null;
  const touch = () => { lastInput = Date.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, touch, { passive: true, capture: true }));
  useBump('opens');
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); useFlush({ beacon: true }); }
    else { if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) useBump('opens'); hiddenAt = null; lastInput = Date.now(); } });
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - lastInput < 120000) useBump('min', 0.25); }, 15000);   // 15 s at a time
  setInterval(() => useFlush(), 5 * 60000);
})();

/* ── the Stats card ── */
function appUseHTML(){
  if (viewOnly()) return '';
  const rng = UI.useRange || 30, T0 = todayIdx(), cut = rng === 'all' ? '' : isoOf(T0 - rng + 1);
  const rows = useRows().filter(r => r.date >= cut), shared = DATA.source === 'live' && scriptAtLeast('1.16');
  const sum = list => list.reduce((a, r) => ({ opens: a.opens + r.opens, refreshes: a.refreshes + r.refreshes, min: a.min + r.min, logs: a.logs + r.logs, days: a.days.add(r.date), last: r.date > a.last ? r.date : a.last }), { opens: 0, refreshes: 0, min: 0, logs: 0, days: new Set(), last: '' });
  const by = f => { const m = {}; rows.forEach(r => (m[f(r)] ||= []).push(r)); return Object.entries(m).map(([k, l]) => [k, sum(l), l]).sort((a, b) => b[1].min - a[1].min); };
  const who = r => r.who || L('No name (set “Who’s logging”)', 'Sans nom (« Qui note »)');
  const people = by(who), plats = by(r => r.platform || '—'), max = Math.max(1, ...people.map(p => p[1].min)), pmax = Math.max(1, ...plats.map(p => p[1].min));
  const mins = m => m >= 60 ? fmtDur(Math.round(m)) : `${Math.round(m)} min`, lastTxt = d => !d ? '—' : d === useToday() ? L('today', 'aujourd’hui') : esc(fmtDay(parseDate(d), { month: 'short', day: 'numeric' }));
  const platIc = p => /Android|iPhone|iPad/.test(p) ? '📱' : /Windows|Mac|Linux|Chromebook/.test(p) ? '💻' : '🖥️';
  const pills = [[7, L('7 days', '7 jours')], [30, L('30 days', '30 jours')], ['all', L('All', 'Tout')]].map(([v, n]) => `<button type="button" class="m2pill${String(rng) === String(v) ? ' on' : ''}" data-userng="${v}">${n}</button>`).join('');
  const personRow = ([n, s, l]) => { const sp = {}; l.forEach(r => sp[r.platform || '—'] = (sp[r.platform || '—'] || 0) + r.min); const tot = Object.values(sp).reduce((a, b) => a + b, 0) || 1;
    return `<div class="use-row"><div class="use-h"><b>${esc(n)}</b><span class="faint">${mins(s.min)} · ${L(`${s.days.size} day${s.days.size === 1 ? '' : 's'}`, `${s.days.size} jour${s.days.size === 1 ? '' : 's'}`)} · ${L('last', 'dernier')} ${lastTxt(s.last)}</span></div>
      <div class="use-bar" style="width:${Math.max(4, s.min / max * 100)}%">${Object.entries(sp).sort((a, b) => b[1] - a[1]).map(([p, m], i) => `<span style="flex:${m / tot};background:var(--use${i % 4})" title="${esc(p)}: ${mins(m)}"></span>`).join('')}</div>
      <div class="use-sub faint">${Object.entries(sp).sort((a, b) => b[1] - a[1]).map(([p, m], i) => `<span><i style="background:var(--use${i % 4})"></i>${platIc(p)} ${esc(p)} ${Math.round(m / tot * 100)}%</span>`).join('')}<span>· ${plural(s.opens, 'open', 'opens', 'ouverture', 'ouvertures')} · ${plural(s.refreshes, 'refresh', 'refreshes', 'actualisation', 'actualisations')} · ${plural(s.logs, 'entry', 'entries', 'entrée', 'entrées')}</span></div></div>`; };
  return `<div class="card use-card"><div class="card-head"><div><h2>📱 ${L('App use', 'Utilisation de l’app')}</h2><div class="sub">${L('Who uses CribSheets, how much and on what · minutes on screen while it’s being used', 'Qui utilise CribSheets, combien et sur quoi · minutes à l’écran pendant l’utilisation')}</div></div></div>
    <div class="m2pills" style="margin-bottom:10px">${pills}</div>
    ${!shared ? `<p class="hint" style="margin-top:0">${DATA.source === 'live' ? L('Only this device so far: update the Apps Script to v1.16 (Settings → Data source) to see everyone’s.', 'Seulement cet appareil pour l’instant : mettez l’Apps Script à jour (v1.16, Paramètres → Source de données) pour voir tout le monde.') : L('Only this device: connect your Google Sheet to see everyone’s.', 'Seulement cet appareil : connectez votre feuille Google pour voir tout le monde.')}</p>` : ''}
    ${people.length ? `<h4 class="use-t">${L('By person', 'Par personne')}</h4>${people.map(personRow).join('')}
    <h4 class="use-t">${L('By platform', 'Par plateforme')}</h4>
    <div class="tbl-wrap"><table class="dt use-tbl"><thead><tr><th>${L('Platform', 'Plateforme')}</th><th>${L('Who', 'Qui')}</th><th class="n">${L('Time', 'Temps')}</th><th class="n">${L('Opens', 'Ouv.')}</th><th class="n">${L('Refreshes', 'Actual.')}</th><th class="n">${L('Entries', 'Entrées')}</th></tr></thead><tbody>
      ${plats.map(([p, s, l]) => `<tr><td>${platIc(p)} ${esc(p)}<div class="use-mini" style="width:${Math.max(4, s.min / pmax * 100)}%"></div></td><td>${esc([...new Set(l.map(who))].join(', '))}</td><td class="n">${mins(s.min)}</td><td class="n">${s.opens}</td><td class="n">${s.refreshes}</td><td class="n">${s.logs}</td></tr>`).join('')}</tbody></table></div>
    <h4 class="use-t">${L('Minutes per day', 'Minutes par jour')}</h4><div class="chartbox" style="height:200px"><canvas id="chUse"></canvas></div>` : `<p class="faint">${L('Nothing yet.', 'Rien encore.')}</p>`}
    <p class="faint" style="font-size:12px;margin:8px 0 0">${L('Refreshes count the ones you ask for (the ↻ button), not the automatic ones. Each device names itself with “Who’s logging”.', 'Les actualisations comptent celles que vous demandez (le bouton ↻), pas les automatiques. Chaque appareil prend le nom de « Qui note ».')}</p></div>`;
}
function useChart(){
  if (!$('#chUse') || !hasChart()) return; chartBase();
  const rng = UI.useRange || 30, T0 = todayIdx(), n = rng === 'all' ? Math.min(90, Math.max(7, T0 - Math.min(...useRows().map(r => parseDate(r.date)), T0) + 1)) : rng;
  const ds = [...Array(n)].map((_, i) => T0 - n + 1 + i), rows = useRows(), people = [...new Set(rows.map(r => r.who || '—'))];
  const cols = ['#6366f1', '#f59e0b', '#10b981', '#ec4899', '#0ea5e9', '#a855f7'];
  mkChart('chUse', { type: 'bar', data: { labels: ds.map(D => fmtDay(D, { month: 'short', day: 'numeric' })), datasets: people.map((p, i) => ({ label: p, data: ds.map(D => Math.round(rows.filter(r => (r.who || '—') === p && r.date === isoOf(D)).reduce((a, r) => a + r.min, 0))), backgroundColor: cols[i % cols.length], stack: 'u', borderRadius: 3 })) },
    options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, title: { display: true, text: 'min' } } }, plugins: { legend: { display: people.length > 1 } } } });
}
{ const base = renderStats;
  renderStats = function(){ base(); const r = $('#statsRoot'); if (!r || viewOnly()) return; r.insertAdjacentHTML('afterbegin', appUseHTML()); useChart(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-userng]'); if (!b) return; UI.useRange = b.dataset.userng === 'all' ? 'all' : +b.dataset.userng; saveUI(); renderStats(); });
}
