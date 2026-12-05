/* ═════════════════════════════════════════════════════════════════════════════
   3.14.0 — SCREEN TIME. Category “Screen Time” (timed, like a nap): start and end, and in existing columns:
     Tags = screen (tv / tablet / phone / computer), kind (tv-show / online-video / movie / video-call),
            platform (youtube, disney-plus, netflix…), mood (engaged, playful, zoned-out…), background
     Outcome / Rating = ★ to ★★★★★ (how much she enjoyed it) · new columns Content (“Bluey”) and Episode.
   Counts toward the daily limit: video calls don't; TV in the background counts half.
   The limit is per child (default by age, Canadian Paediatric Society: none before 2, 1 h a day from 2 to 5).
   On by itself from 18 months (with a date of birth); Settings → Child & features turns it on earlier.
   ═════════════════════════════════════════════════════════════════════════════ */
const SCREEN = {
  screen:   { single: true,  items: ['tv', 'tablet', 'phone', 'computer'] },
  kind:     { single: true,  items: ['tv-show', 'online-video', 'movie', 'video-call'] },
  platform: { single: true,  items: ['youtube', 'youtube-kids', 'disney-plus', 'netflix', 'prime-video', 'apple-tv', 'crave', 'paramount-plus', 'tou-tv', 'live-tv', 'other-platform'] },
  mood:     { single: false, items: ['engaged', 'playful', 'zoned-out', 'restless', 'upset-when-ended', 'calm', 'sleepy', 'scared'] },
  flags:    { single: false, items: ['background'] },
};
const SCR_L = {
  tv: ['📺 TV', '📺 Télé'], tablet: ['📱 Tablet', '📱 Tablette'], phone: ['📱 Phone', '📱 Téléphone'], computer: ['💻 Computer', '💻 Ordinateur'],
  'tv-show': ['TV show', 'Émission'], 'online-video': ['Online video', 'Vidéo en ligne'], movie: ['Movie', 'Film'], 'video-call': ['Video call', 'Appel vidéo'],
  youtube: ['YouTube', 'YouTube'], 'youtube-kids': ['YouTube Kids', 'YouTube Kids'], 'disney-plus': ['Disney+', 'Disney+'], netflix: ['Netflix', 'Netflix'], 'prime-video': ['Prime Video', 'Prime Video'],
  'apple-tv': ['Apple TV', 'Apple TV'], crave: ['Crave', 'Crave'], 'paramount-plus': ['Paramount+', 'Paramount+'], 'tou-tv': ['ICI Tou.tv', 'ICI Tou.tv'], 'live-tv': ['Live TV', 'Télé en direct'], 'other-platform': ['Other', 'Autre'],
  engaged: ['🤩 Engaged', '🤩 Captivé·e'], playful: ['💃 Playful', '💃 Enjoué·e'], 'zoned-out': ['😶 Zoned out', '😶 Dans la lune'], restless: ['🙃 Restless', '🙃 Agité·e'],
  'upset-when-ended': ['😢 Upset when it ended', '😢 Fâché·e à la fin'], calm: ['😌 Calm', '😌 Calme'], sleepy: ['😴 Sleepy', '😴 Endormi·e'], scared: ['😨 Scared', '😨 Effrayé·e'],
  background: ['🔈 In the background', '🔈 En arrière-plan'],
};
const SCR_GROUP_L = { screen: ['Screen', 'Écran'], kind: ['What', 'Quoi'], platform: ['Where it’s on', 'Où ça joue'], get mood(){ const n = kidName(kidIdx()); return [`How ${n} was`, `Comment était ${n}`]; }, flags: ['', ''] };
const scrL = t => SCR_L[t] ? L(...SCR_L[t]) : t;
const scrPlain = t => scrL(t).replace(/^\p{Extended_Pictographic}️?\s*/u, '');
/** A few favourites to start with, by kind; the ones she actually watches move to the front by themselves. */
const SCR_FAVS = { 'tv-show': ['Bluey', 'Sesame Street', 'Daniel Tiger', 'Peppa Pig', 'Paw Patrol', 'Hey Duggee', 'Puffin Rock'], 'online-video': ['Ms Rachel', 'Super Simple Songs', 'Cocomelon', 'Blippi'],
  movie: ['Toy Story', 'Moana', 'Frozen', 'Encanto', 'Finding Nemo'], 'video-call': [] };
const SCR_ALIAS = { yt: 'youtube', 'you-tube': 'youtube', disney: 'disney-plus', 'disney+': 'disney-plus', prime: 'prime-video', amazon: 'prime-video', 'apple-tv+': 'apple-tv', paramount: 'paramount-plus', 'paramount+': 'paramount-plus',
  toutv: 'tou-tv', 'tou.tv': 'tou-tv', television: 'tv', ipad: 'tablet', show: 'tv-show', 'tv show': 'tv-show', video: 'online-video', film: 'movie', facetime: 'video-call', 'video call': 'video-call', 'zoned out': 'zoned-out', bg: 'background' };
function scrTag(t){ const k = String(t).trim().toLowerCase(), a = SCR_ALIAS[k] || SCR_ALIAS[k.replace(/-/g, ' ')] || k.replace(/\s+/g, '-');
  for (const [g, d] of Object.entries(SCREEN)) if (d.items.includes(a)) return [g, a]; return null; }
const scrStars = o => { const s = String(o || ''); const n = (s.match(/★/g) || []).length || +(s.match(/^\s*([1-5])\b/) || [])[1] || 0; return n || null; };
/** Structured view of a Screen Time row (min = counted toward the limit). */
function scrInfo(e){
  const c = { screen: '', kind: '', platform: '', mood: [], flags: [], other: [] };
  e.tags.forEach(t => { const h = scrTag(t); if (!h) return c.other.push(t); const [g, v] = h; if (SCREEN[g].single) c[g] = v; else if (!c[g].includes(v)) c[g].push(v); });
  c.content = String(e.raw?.content || '').trim(); c.episode = String(e.raw?.episode || '').trim(); c.stars = scrStars(e.outcome); c.link = scrSafeUrl(e.raw?.link);
  const T0 = todayIdx(), live = e.t == null && e.st != null && e.d === T0 && nowMin() >= e.st && nowMin() - e.st < 8 * 60;
  c.live = live; c.raw = e.t != null ? Math.max(0, e.dur ?? (e.t - e.s)) : live ? nowMin() - e.st : 0;
  c.bg = c.flags.includes('background'); c.call = c.kind === 'video-call';
  c.min = c.call ? 0 : c.bg ? c.raw / 2 : c.raw;
  return c;
}
/* ── 3.14.1: links. A pasted link (Share → Copy link in the app) opens that exact video or show; without one, a search on its platform.
   On a phone with the app installed, youtube.com, netflix.com, disneyplus.com, primevideo.com and tv.apple.com links open in the app. ── */
const scrSafeUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u) && /^[\w-]+(\.[\w-]+)+\//.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const SCR_HOSTS = [[/youtu\.?be|youtube\.com/, 'youtube'], [/youtubekids\.com/, 'youtube-kids'], [/netflix\.com/, 'netflix'], [/disneyplus\.com|disney\.com/, 'disney-plus'], [/primevideo\.com|amazon\.(ca|com)/, 'prime-video'],
  [/tv\.apple\.com/, 'apple-tv'], [/crave\.ca/, 'crave'], [/paramountplus\.com/, 'paramount-plus'], [/tou\.tv|radio-canada\.ca/, 'tou-tv']];
const scrHostPlatform = u => { try { const h = new URL(u).hostname; return (SCR_HOSTS.find(([re]) => re.test(h)) || [])[1] || ''; } catch { return ''; } };
/** Where to search a title on each platform (only the ones whose search address is stable); the others open the service. */
const SCR_SEARCH = { youtube: q => `https://www.youtube.com/results?search_query=${q}`, 'youtube-kids': q => `https://www.youtubekids.com/search?q=${q}`, netflix: q => `https://www.netflix.com/search?q=${q}`,
  'prime-video': q => `https://www.primevideo.com/search/?phrase=${q}`, 'apple-tv': q => `https://tv.apple.com/ca/search?term=${q}`, 'disney-plus': () => 'https://www.disneyplus.com/search',
  crave: () => 'https://www.crave.ca/', 'paramount-plus': () => 'https://www.paramountplus.com/ca/', 'tou-tv': () => 'https://ici.tou.tv/' };
/** [url, how] for a title: its own link, a search on its platform, or JustWatch (which shows where it streams in Canada). */
function scrLinkFor(content, platform, link, episode){
  if (link) return [link, 'link']; if (!content) return null; const q = encodeURIComponent(platform === 'youtube' && episode ? `${content} ${episode}` : content);
  if (SCR_SEARCH[platform]) return [SCR_SEARCH[platform](q), SCR_SEARCH[platform].length ? 'search' : 'open'];
  return [`https://www.justwatch.com/ca/search?q=${q}`, 'where'];
}
const scrLinkHTML = (l, label) => !l ? '' : `<a class="scrlink" href="${esc(l[0])}" target="_blank" rel="noopener noreferrer" title="${esc(l[0])}">${label || (l[1] === 'link' ? L('▶ Open', '▶ Ouvrir') : l[1] === 'search' ? L('🔎 Find it', '🔎 Trouver') : l[1] === 'open' ? L('↗ Open app', '↗ Ouvrir l’app') : L('🔎 Where to watch', '🔎 Où regarder'))}</a>`;
const scrEvents = days => { const set = days ? new Set(days.map(d => d.D)) : null; return DATA.events.filter(e => e.k === 'screen' && (!set || set.has(e.d))).map(e => ({ e, c: scrInfo(e) })); };
/** The daily limit (minutes) for the child shown: their own, or by age. null = no limit. */
function scrLimit(){
  const own = S.screen?.limit?.[kidIdx()]; if (own === '' || own === 'none') return null; if (own != null && !isNaN(+own)) return +own;
  const dob = childDob(); if (!dob) return 60; const mo = (todayIdx() - parseDate(dob)) / 30.44;
  return mo < 24 ? 0 : mo < 60 ? 60 : 120;
}
const scrLimitWhy = () => { const own = S.screen?.limit?.[kidIdx()]; if (own != null && own !== '') return L('your limit', 'votre limite');
  const dob = childDob(); const mo = dob ? (todayIdx() - parseDate(dob)) / 30.44 : null;
  return mo != null && mo < 24 ? L('none before 2 (CPS)', 'aucun avant 2 ans (SCP)') : L('1 h a day from 2 to 5 (CPS)', '1 h par jour de 2 à 5 ans (SCP)'); };
const scrToday = () => scrEvents([{ D: todayIdx() }]).reduce((a, x) => a + x.c.min, 0);

/* ── Quick Log: the pills ── */
function scrHistory(){ const m = {}; scrEvents().forEach(({ e, c }) => { if (!c.content) return; const k = c.content.toLowerCase(); const x = m[k] ||= { name: c.content, n: 0, kind: '', platform: '', last: 0, episode: '' };
  x.n++; if (e.s >= x.last) { x.last = e.s; x.kind = c.kind || x.kind; x.platform = c.platform || x.platform; x.episode = c.episode || x.episode; x.screen = c.screen || x.screen; x.link = c.link || x.link; } }); return m; }
function scrSuggest(kind){
  const h = Object.values(scrHistory()), fav = k => S.screen?.favs?.[k] ?? SCR_FAVS[k] ?? [], own = kind ? fav(kind) : ['tv-show', 'online-video', 'movie'].flatMap(fav);
  const mine = h.filter(x => !kind || !x.kind || x.kind === kind).sort((a, b) => b.n - a.n || b.last - a.last).map(x => x.name);
  return [...new Set([...mine, ...own])].slice(0, 12);
}
function screenChipsHTML(row){
  const tags = parseTags(row['Tags']), cur = new Set(tags.map(t => (scrTag(t) || [, t])[1])), kind = [...cur].find(t => SCREEN.kind.items.includes(t)) || '';
  const grp = (g, show = SCREEN[g].items) => `<div class="ctg"><span class="faint">${L(...SCR_GROUP_L[g])}${SCREEN[g].single || g === 'flags' ? '' : L(' (any)', ' (plusieurs)')}</span><div class="chips">${show.map(t => `<span class="chip ${cur.has(t) ? '' : 'off'}" data-tag="${t}"${SCREEN[g].single ? ` data-single="${g}"` : ''}>${esc(scrL(t))}</span>`).join('')}</div></div>`;
  const sug = scrSuggest(kind), c = String(row['Content'] || '');
  return `<div class="full ctchips scrchips">${grp('screen')}${grp('kind')}
    <label class="field">${L(`What ${kidName(kidIdx())} watched`, `Ce que ${kidName(kidIdx())} a regardé`)}<input type="text" name="Content" value="${esc(c)}" list="scrContentList" placeholder="${esc(L('e.g. Bluey', 'p. ex. Bluey'))}"></label>
    <datalist id="scrContentList">${Object.values(scrHistory()).map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    ${sug.length ? `<div class="chips scrsug">${sug.map(s => `<button type="button" class="chip ${c.toLowerCase() === s.toLowerCase() ? '' : 'off'}" data-scrc="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    <label class="field">${L('Episode', 'Épisode')} <span class="faint">${L('(optional, e.g. S2 E5 “Sleepytime”)', '(facultatif)')}</span><input type="text" name="Episode" value="${esc(row['Episode'] || '')}"></label>
    <label class="field">${L('Link', 'Lien')} <span class="faint">${L('(optional: in the app, Share → Copy link, and paste it here)', '(facultatif : dans l’app, Partager → Copier le lien, et collez-le ici)')}</span><input type="url" name="Link" inputmode="url" value="${esc(row['Link'] || '')}" placeholder="https://youtu.be/…"></label>
    ${kind === 'video-call' ? '' : grp('platform')}${grp('mood')}${grp('flags')}
    <p class="faint" style="font-size:12px;margin:4px 0 0">${L('Video calls are logged but don’t count toward the limit; in the background counts half.', 'Les appels vidéo sont notés sans compter dans la limite; en arrière-plan compte pour moitié.')}</p></div>`;
}
/** Ending a session: how she was (the tags join the row's), and the stars below. */
function screenEndChipsHTML(tgt){ const c = tgt ? scrInfo(tgt) : null;
  return `<div class="full ctchips scrchips">${c?.content ? `<p style="margin:0 0 6px">📺 <b>${esc(c.content)}</b>${c.episode ? ' · ' + esc(c.episode) : ''}${c.platform ? ` <span class="faint">· ${esc(scrPlain(c.platform))}</span>` : ''}</p>` : ''}
    <div class="ctg"><span class="faint">${L(...SCR_GROUP_L.mood)}${L(' (any)', ' (plusieurs)')}</span><div class="chips">${SCREEN.mood.items.map(t => `<span class="chip ${c?.mood.includes(t) ? '' : 'off'}" data-tag="${t}">${esc(scrL(t))}</span>`).join('')}</div></div></div>`; }
/** Pasting a link picks its platform (and the kind, for YouTube). */
document.addEventListener('input', e => { const t = e.target; if (!t.matches?.('#qlForm [name=Link]')) return; const p = scrHostPlatform(scrSafeUrl(t.value)); if (!p) return;
  const tg = $('#qlForm [name=Tags]'); let cur = tg.value.split(',').map(x => x.trim()).filter(Boolean);
  const set = (g, v) => { cur = cur.filter(x => (scrTag(x) || [])[0] !== g); cur.push(v); $$(`#qlForm [data-single="${g}"]`).forEach(c => c.classList.toggle('off', c.dataset.tag !== v)); };
  set('platform', p); if (/youtube/.test(p) && !cur.some(x => (scrTag(x) || [])[0] === 'kind')) set('kind', 'online-video'); tg.value = cur.join(', '); });
/** Tapping a title fills it in and brings back where and how she watched it last time. */
document.addEventListener('click', e => {
  const b = e.target.closest('#qlForm [data-scrc]'); if (!b) return; e.preventDefault();
  const inp = $('#qlForm [name=Content]'), name = b.dataset.scrc; inp.value = name; $$('#qlForm [data-scrc]').forEach(x => x.classList.toggle('off', x !== b)); haptic(5);
  const h = scrHistory()[name.toLowerCase()], tg = $('#qlForm [name=Tags]'); if (!h || !tg) return;
  let cur = tg.value.split(',').map(x => x.trim()).filter(Boolean);
  [['kind', h.kind], ['platform', h.platform], ['screen', h.screen]].forEach(([g, v]) => { if (!v || cur.some(t => (scrTag(t) || [])[0] === g)) return; cur.push(v); $$(`#qlForm [data-single="${g}"]`).forEach(c => c.classList.toggle('off', c.dataset.tag !== v)); });
  const lk = $('#qlForm [name=Link]'); if (lk && !lk.value && h.link) lk.value = h.link;
  tg.value = cur.join(', '); const ep = $('#qlForm [name=Episode]'); if (ep && !ep.value && h.episode) ep.placeholder = L(`last time: ${h.episode}`, `la dernière fois : ${h.episode}`);
});

/* ── Today: a pill with today's screen time against the limit ── */
{ const base = budgetHTML;
  budgetHTML = function(S0){ const h = base(S0); if (!mod('screen')) return h; const m = scrToday(), lim = scrLimit(), live = scrEvents([{ D: todayIdx() }]).find(x => x.c.live);
    if (!m && !live) return h;
    const over = lim != null && m > lim, pct = lim ? Math.min(100, m / lim * 100) : 100;
    return h + `<div class="bpill${over ? ' over' : ''}"><div class="row"><span class="k">📺 ${L('Screen time', 'Temps d’écran')}${live ? ` <span class="pill" style="font-size:11px">${L('on now', 'en cours')}</span>` : ''}</span><span class="v"${over ? ' style="color:var(--bad);font-weight:700"' : ''}>${fmtDur(Math.round(m))}${lim != null ? ` / ${lim ? fmtDur(lim) : L('none', 'aucun')}` : ''}${over ? ' ⚠' : ''}</span></div>${lim ? `<div class="meter"><i style="width:${pct}%;${over ? 'background:var(--bad)' : ''}"></i></div>` : ''}</div>`; };
}
/** After saving, a heads-up when today goes over the limit. */
function scrCheckAfterSave(){ if (!mod('screen')) return; const m = scrToday(), lim = scrLimit(); if (lim == null || m <= lim) return;
  const k = 'scrWarn:' + todayIdx() + ':' + kidIdx(); if (UI[k] && m - UI[k] < 15) return; UI[k] = m; saveUI();
  toast(lim ? L(`📺 ${fmtDur(Math.round(m))} of screen time today: over the ${fmtDur(lim)} limit`, `📺 ${fmtDur(Math.round(m))} d’écran aujourd’hui : plus que la limite de ${fmtDur(lim)}`) : L(`📺 ${fmtDur(Math.round(m))} of screen time today (no screen time before 2 is the guidance)`, `📺 ${fmtDur(Math.round(m))} d’écran aujourd’hui (aucun écran avant 2 ans est la recommandation)`), true); }

/* ── The Screen time section ── */
const SCR_BY = [['content', 'Show', 'Contenu'], ['platform', 'Platform', 'Plateforme'], ['screen', 'Screen', 'Écran'], ['kind', 'Kind', 'Type']];
function renderScreen(){
  const root = $('#screenRoot'); if (!root || !mod('screen')) return;
  if (CH.chScreen) { CH.chScreen.destroy(); delete CH.chScreen; }   // before its canvas is replaced
  const days = visibleDays().filter(d => d.D <= todayIdx()), list = scrEvents(days), lim = scrLimit(), by = UI.scrBy || 'content';
  const perDay = days.map(d => list.filter(x => x.e.d === d.D).reduce((a, x) => a + x.c.min, 0)), used = perDay.filter(m => m > 0);
  const avg = days.length ? perDay.reduce((a, b) => a + b, 0) / days.length : 0, over = lim != null ? perDay.filter(m => m > lim).length : 0;
  const tot = list.reduce((a, x) => a + x.c.raw, 0), calls = list.filter(x => x.c.call);
  const kpi = kpiTile(L('Today', 'Aujourd’hui'), fmtDur(Math.round(scrToday())), lim != null ? (lim ? L(`limit ${fmtDur(lim)}`, `limite ${fmtDur(lim)}`) : L('limit: none before 2', 'limite : aucun avant 2 ans')) : '')
    + kpiTile(L('Per day', 'Par jour'), fmtDur(Math.round(avg)), L(`${used.length} of ${days.length} days with screens`, `${used.length} jours sur ${days.length} avec écran`))
    + kpiTile(L('Over the limit', 'Au-delà de la limite'), lim == null ? '—' : over, lim == null ? L('no limit set', 'aucune limite') : L(`days · ${scrLimitWhy()}`, `jours · ${scrLimitWhy()}`))
    + (calls.length ? kpiTile(L('Video calls', 'Appels vidéo'), calls.length, L(`${fmtDur(calls.reduce((a, x) => a + x.c.raw, 0))} · not counted`, `${fmtDur(calls.reduce((a, x) => a + x.c.raw, 0))} · non comptés`)) : '');
  // greatest hits: what she enjoys most
  const hits = {}; list.forEach(({ e, c }) => { if (!c.content || c.call) return; const k = c.content.toLowerCase(); const h = hits[k] ||= { name: c.content, n: 0, min: 0, stars: [], plats: {}, eps: [], moods: {}, last: 0, link: '', linkAt: 0 };
    if (c.link && e.s >= h.linkAt) { h.link = c.link; h.linkAt = e.s; }
    h.n++; h.min += c.raw; if (c.stars) h.stars.push(c.stars); if (c.platform) h.plats[c.platform] = (h.plats[c.platform] || 0) + 1; if (c.episode) h.eps.push([e.s, c.episode]); c.mood.forEach(m => h.moods[m] = (h.moods[m] || 0) + 1); h.last = Math.max(h.last, e.s); });
  const hl = Object.values(hits).map(h => ({ ...h, avg: h.stars.length ? h.stars.reduce((a, b) => a + b, 0) / h.stars.length : null })).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0) || b.n - a.n);
  const star = n => n == null ? '<span class="faint">—</span>' : `<span class="scrstars" title="${n.toFixed(1)}">${'★'.repeat(Math.round(n))}<span class="faint">${'★'.repeat(5 - Math.round(n))}</span></span>`;
  const topOf = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
  const hitsHTML = hl.length ? `<div class="tbl-wrap"><table class="dt scrhits"><thead><tr><th>${L('Show', 'Contenu')}</th><th>${L('Enjoyed', 'Aimé')}</th><th>${L('Where', 'Où')}</th><th class="n">${L('Times', 'Fois')}</th><th>${L('Last episode', 'Dernier épisode')}</th><th>${L('Usually', 'D’habitude')}</th><th>${L('Watch', 'Regarder')}</th></tr></thead><tbody>
    ${hl.slice(0, 15).map(h => `<tr><td><b>${esc(h.name)}</b></td><td>${star(h.avg)}</td><td>${topOf(h.plats) ? esc(scrPlain(topOf(h.plats))) : '<span class="faint">—</span>'}</td><td class="n">${h.n}</td><td>${h.eps.length ? esc(h.eps.sort((a, b) => b[0] - a[0])[0][1]) : '<span class="faint">—</span>'}</td><td>${topOf(h.moods) ? esc(scrL(topOf(h.moods))) : ''}</td><td>${scrLinkHTML(scrLinkFor(h.name, topOf(h.plats), h.link, h.eps.length ? h.eps.sort((a, b) => b[0] - a[0])[0][1] : ''))}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="faint">${L('Log what was watched (and give it stars) to build the greatest hits.', 'Notez ce qui a été regardé (avec des étoiles) pour bâtir les grands succès.')}</p>`;
  const moods = {}; list.forEach(({ c }) => c.mood.forEach(m => moods[m] = (moods[m] || 0) + 1));
  root.innerHTML = `<div class="card"><div class="card-head"><div><h2>📺 ${L('Screen time', 'Temps d’écran')}</h2><div class="sub">${L('Minutes that count toward the limit: video calls don’t, the background counts half', 'Minutes comptées dans la limite : pas les appels vidéo, l’arrière-plan pour moitié')}</div></div></div>
      <div class="kpis">${kpi}</div>
      <div class="row wrap" style="gap:8px;align-items:center;margin:10px 0 4px"><span class="faint">${L('Bars by', 'Barres par')}</span><div class="m2pills">${SCR_BY.map(([k, en, fr]) => `<button type="button" class="m2pill${by === k ? ' on' : ''}" data-scrby="${k}">${L(en, fr)}</button>`).join('')}</div></div>
      <div class="chartbox" style="height:260px"><canvas id="chScreen"></canvas></div>
      ${Object.keys(moods).length ? `<div class="chips" style="margin-top:8px">${Object.entries(moods).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<span class="chip">${esc(scrL(m))} · ${n}</span>`).join('')}</div>` : ''}</div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>⭐ ${L('Greatest hits', 'Ses grands succès')}</h2><div class="sub">${L(`What ${kidName(kidIdx())} enjoys most, and where to find it: for grandparents and sitters`, `Ce que ${kidName(kidIdx())} aime le plus, et où le trouver : pour les grands-parents et les gardiens`)}</div></div><button type="button" class="btn sm" data-scrcopy>📋 ${L('Copy', 'Copier')}</button></div>${hitsHTML}</div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>⚙️ ${L('Limit and favourites', 'Limite et favoris')}</h2><div class="sub">${esc(kidName(kidIdx()))}</div></div></div>
      <label class="field">${L('Daily limit (minutes)', 'Limite par jour (minutes)')} <span class="faint">${L(`blank = by age: ${scrLimitWhy()}`, `vide = selon l’âge : ${scrLimitWhy()}`)}</span><input type="number" min="0" step="5" data-scrlim value="${esc(S.screen?.limit?.[kidIdx()] ?? '')}" placeholder="${lim ?? ''}"></label>
      ${['tv-show', 'online-video', 'movie'].map(k => `<label class="field">${L(`Favourites: ${scrPlain(k)}`, `Favoris : ${scrPlain(k)}`)} <span class="faint">${L('(comma-separated, shown as quick picks)', '(séparés par des virgules)')}</span><input type="text" data-scrfav="${k}" value="${esc((S.screen?.favs?.[k] ?? SCR_FAVS[k]).join(', '))}"></label>`).join('')}</div>`;
  if (hasChart()) {
    chartBase(); const key = x => by === 'content' ? (x.c.content || L('(not named)', '(sans nom)')) : by === 'platform' ? (x.c.platform ? scrPlain(x.c.platform) : '—') : by === 'screen' ? (x.c.screen ? scrPlain(x.c.screen) : '—') : (x.c.kind ? scrPlain(x.c.kind) : '—');
    const keys = Object.entries(list.filter(x => x.c.min > 0).reduce((m, x) => (m[key(x)] = (m[key(x)] || 0) + x.c.min, m), {})).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const top = keys.slice(0, 8), cols = ['#6366f1', '#f59e0b', '#10b981', '#ec4899', '#0ea5e9', '#a855f7', '#ef4444', '#84cc16', '#94a3b8'];
    const ds = [...top, ...(keys.length > 8 ? ['…'] : [])].map((k, i) => ({ label: k === '…' ? L('Other', 'Autres') : k, data: days.map(d => Math.round(list.filter(x => x.e.d === d.D && (k === '…' ? !top.includes(key(x)) : key(x) === k)).reduce((a, x) => a + x.c.min, 0))), backgroundColor: cols[i % cols.length], stack: 's', borderRadius: 3 }));
    mkChart('chScreen', { type: 'bar', days: days.map(d => d.D), data: { labels: days.map(dayLabel), datasets: ds },
      options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, suggestedMax: lim ? lim * 1.2 : undefined, ticks: { callback: v => v + ' min' } } },
        plugins: { guides: { lines: lim ? [{ value: lim, color: cssVar('--bad'), dash: [4, 4], label: L('limit', 'limite') }] : [] }, tooltip: { callbacks: { footer: items => { const D = days[items[0].dataIndex]?.D, t = perDay[items[0].dataIndex]; return lim != null && t > lim ? L(`${Math.round(t)} min · ${Math.round(t - lim)} over`, `${Math.round(t)} min · ${Math.round(t - lim)} de trop`) : `${Math.round(t)} min`; } } } } }, plugins: [guidesPlugin] });
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-scrby]'); if (b) { UI.scrBy = b.dataset.scrby; saveUI(); return renderScreen(); }
  if (e.target.closest('[data-scrcopy]')) { const hl = $$('.scrhits tbody tr').map(tr => { const a = tr.querySelector('a.scrlink'); return [...tr.children].slice(0, -1).map(td => td.textContent.trim()).filter(x => x && x !== '—').join(' · ') + (a ? '\n   ' + a.href : ''); }); copyText(L(`${kidName(kidIdx())}'s favourites:\n`, `Les préférés de ${kidName(kidIdx())} :\n`) + hl.join('\n')).then(ok => ok && toast(L('Copied', 'Copié'))); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.matches?.('[data-scrlim]')) { S.screen ||= {}; S.screen.limit ||= {}; if (t.value === '') delete S.screen.limit[kidIdx()]; else S.screen.limit[kidIdx()] = +t.value; saveSettings(); renderScreen(); }
  if (t.matches?.('[data-scrfav]')) { S.screen ||= {}; S.screen.favs ||= {}; S.screen.favs[t.dataset.scrfav] = t.value.split(',').map(x => x.trim()).filter(Boolean); saveSettings(); }
});

{ const base = saveQuickOp; saveQuickOp = async function(op, row, meta){ const r = await base(op, row, meta); if (catKind(row?.['Category'] || '') === 'screen') setTimeout(scrCheckAfterSave, 400); return r; }; }
