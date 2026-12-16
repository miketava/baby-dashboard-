/* ── Sleep music (v1.45) ──
   A playlist link (Spotify, YouTube Music, Apple Music… any https link) kept in Settings → General, shared with the
   other caregiver. Around nap and bedtime the Today box offers one tap to open it in the music app. No link, no button. */
const MUSIC_BEFORE = 45, MUSIC_AFTER = 30, MUSIC_LATE = 120;   // 2.9.4: earlier, and kept while she's running late (until she's down, up to 2 h past the plan)
const musicHost = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return /spotify/.test(h) ? 'Spotify' : /music\.youtube/.test(h) ? 'YouTube Music' : /youtu/.test(h) ? 'YouTube' : /music\.apple/.test(h) ? 'Apple Music' : /deezer/.test(h) ? 'Deezer' : h; } catch { return ''; } };
const musicOk = u => /^https:\/\/\S+$/i.test(String(u || '').trim());
/** 'nap' | 'bed' when a nap or bedtime is within the window (or a sleep just started); else null. */
function sleepWindow(m, now){ return sleepWindowAt(m, now)?.k || null; }
/** 3.8.3: the window with the planned time it belongs to: { k: 'nap' | 'bed', t } (t = minutes in the day). */
function sleepWindowAt(m, now){
  const D = m.D, nowA = D * DAY + now;
  const going = DATA.events.find(e => isSleep(e) && e.ongoing && nowA - e.s <= MUSIC_AFTER);   // just went down
  if (going) return { k: isNight(going) ? 'bed' : 'nap', t: going.st };
  if (DATA.events.some(e => isSleep(e) && e.ongoing)) return null;                             // asleep: nothing to start
  const items = m.tpl ? [...tplItems(m.tpl, 'nap').filter(i => !i.optional), ...tplItems(m.tpl, 'bedtime')] : [];
  let best = null;
  for (const i of items) { const t = parseTime(i.start); if (t == null) continue;
    if (now < t - MUSIC_BEFORE || now > t + MUSIC_LATE) continue;
    // a nap already logged today around this one (on time or late) means it's done
    if (i.kind !== 'bedtime' && DATA.events.some(e => isNap(e) && e.d === D && e.st != null && e.st >= t - 90 && e.st <= t + MUSIC_LATE + 30 && !e.ongoing)) continue;
    if (!best || Math.abs(now - t) < Math.abs(now - best.t)) best = { t, k: i.kind === 'bedtime' ? 'bed' : 'nap' };   // two windows overlap: the closer one
  }
  return best;
}
/** {url, kind} when there's a playlist for the current nap / bedtime window, or {builtin, kind} for the app's own
    sleep music (0.15.0, features/music.js: what's set for naps / bedtime in Music); else null. */
function sleepMusicNow(m, now){
  const w = sleepWindowAt(m, now), k = w?.k; if (!k) return null;
  const d = typeof MUSIC_ON !== 'undefined' && MUSIC_ON ? muDefFor(k) : null;
  if (d?.builtin) return { builtin: d.builtin, kind: k, key: `${m.D}:${k}:${w.t}` };
  const nap = String(S.music?.nap || '').trim(), bed = String(S.music?.bed || '').trim() || nap, u = d?.url || (k === 'bed' ? bed : nap);
  return musicOk(u) ? { url: u, kind: k, key: `${m.D}:${k}:${w.t}` } : null;
}
/** v1.45.1: a one-time tip, around nap / bedtime, once 3+ sleeps were logged this week without a playlist set. */
function sleepMusicTip(m, now){
  if (viewOnly() || S.musicTipOff || (typeof MUSIC_ON !== 'undefined' && MUSIC_ON && muBuiltinOk()) || musicOk(S.music?.nap) || musicOk(S.music?.bed) || !sleepWindow(m, now)) return null;
  if (DATA.events.filter(e => isSleep(e) && !isCarNap(e) && e.d >= todayIdx() - 7).length < 3) return null;
  if (S.musicTipLater != null && DATA.events.filter(e => isSleep(e) && !isCarNap(e) && e.s > S.musicTipLater).length < 4) return null;   // “Later”: again after 4 more naps / bedtimes
  return { cls: 'info', html: `🎵 ${L('<b>Tip:</b> put her lullaby playlist one tap away at nap and bedtime.', '<b>Astuce :</b> mettez sa liste de berceuses à un geste, à la sieste et au coucher.')}
    <button class="btn sm primary" data-gopane="general" style="margin-left:6px">${L('Set it up', 'Configurer')}</button><button class="btn sm" data-musictip="later">${L('Later', 'Plus tard')}</button><button class="btn sm ghost" data-musictip="off">${L('No thanks', 'Non merci')}</button>` };
}
function sleepMusicCallout(m, now){
  if (viewOnly()) return null;
  const mu = sleepMusicNow(m, now); if (!mu || (UI.musicOff || []).includes(mu.key)) return null;
  if (mu.builtin && MUS.cur?.p === 'sleep') return null;   // 0.15.0: already playing (the mini player has it)   // 3.8.3: ✕ hides it for this nap / bedtime
  const label = mu.kind === 'bed' ? L('Play bedtime music', 'Musique du coucher') : L('Play nap music', 'Musique de la sieste');
  return { cls: 'info music', html: `${mu.builtin ? `<button type="button" class="btn musicbtn" data-mugo="${mu.kind}">🎵 ${label}</button>` : `<a class="btn musicbtn" href="${esc(mu.url)}" target="_blank" rel="noopener" data-mulinkr="${mu.kind}">🎵 ${label}</a> <span class="faint">${esc(musicHost(mu.url))}</span>`}<button type="button" class="mdismiss" data-musicoff="${esc(mu.key)}" aria-label="${esc(L('Dismiss for this sleep', 'Masquer pour ce dodo'))}" title="${esc(L('Dismiss for this sleep', 'Masquer pour ce dodo'))}">✕</button>` };
}
function sleepMusicSettingsHTML(){
  const f = (k, lab, ph) => `<label class="field">${lab}<input type="url" inputmode="url" data-set="music.${k}" value="${esc(S.music?.[k] || '')}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
  const test = k => musicOk(S.music?.[k]) ? `<a class="btn sm" href="${esc(S.music[k])}" target="_blank" rel="noopener">▶ ${L('Test', 'Essayer')} (${esc(musicHost(S.music[k]))})</a>` : '';
  return `<h4>🎵 ${L('Sleep music', 'Musique pour dormir')}</h4>
    <div class="fgrid">${f('nap', L('Playlist for naps (and bedtime)', 'Liste pour les siestes (et le coucher)'), 'https://open.spotify.com/playlist/…')}${f('bed', L('Bedtime playlist (optional, if different)', 'Liste du coucher (facultatif, si différente)'), 'https://music.youtube.com/playlist?list=…')}</div>
    <div class="row wrap">${test('nap')}${test('bed')}</div>
    <p class="hint">${L('In the music app, open the playlist → Share → Copy link, and paste it here. From 45 minutes before a nap or bedtime until she goes down (up to 2 hours late if she’s off schedule), the Today box shows a 🎵 button that opens it in the app in one tap. No link, no button. Shared with the other caregiver’s phone.', 'Dans l’app de musique, ouvrez la liste → Partager → Copier le lien, et collez-le ici. De 45 minutes avant une sieste ou le coucher jusqu’à ce qu’elle s’endorme (jusqu’à 2 heures de retard si l’horaire glisse), l’encadré Aujourd’hui affiche un bouton 🎵 qui l’ouvre dans l’app en un geste. Sans lien, pas de bouton. Partagé avec le téléphone de l’autre parent.')}</p>`;
}

document.addEventListener('click', e => { const b = e.target.closest('[data-musicoff]'); if (!b) return;
  UI.musicOff = [...(UI.musicOff || []), b.dataset.musicoff].slice(-20); saveUI(); haptic?.(5); renderAll(); });
