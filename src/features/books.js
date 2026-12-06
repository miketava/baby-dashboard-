/* ═════════════════════════════════════════════════════════════════════════════
   3.17.0 — BOOKS & STORIES. Category “Story Time” (start/end optional), like screen time but for books:
     Content = the title · Given By = who read it · Value = times in a row (“again!”) · Outcome = ★ to ★★★★★
     Tags = format (board, soft / felt, touch-and-feel / flaps, picture book, chapter book),
            moment (bedtime, nap-time, daytime, calming, car),
            how they were with it (fussy, listening, grabbing / chewing, turning pages, pointing when asked,
            naming things, finishing lines / reading along, asked for it, picked it themselves).
   The firsts (first time turning pages, pointing, reading along…) are marked as progress.
   ═════════════════════════════════════════════════════════════════════════════ */
const BOOKS = {
  format: { single: true,  items: ['board-book', 'soft-book', 'touch-and-feel', 'picture-book', 'chapter-book'] },
  moment: { single: true,  items: ['bedtime', 'nap-time', 'daytime', 'calming', 'car'] },
  engage: { single: false, items: ['fussy', 'listening', 'chewing', 'turning-pages', 'pointing', 'naming', 'reading-along', 'asked-for-it', 'picked-it'] },
};
const BOOK_L = { 'board-book': ['📘 Board book', '📘 Livre cartonné'], 'soft-book': ['🧸 Soft / felt', '🧸 Tissu / feutre'], 'touch-and-feel': ['✋ Touch & feel / flaps', '✋ À toucher / rabats'], 'picture-book': ['📖 Picture book', '📖 Album'], 'chapter-book': ['📚 Chapter book', '📚 Roman'],
  bedtime: ['🌙 Bedtime', '🌙 Coucher'], 'nap-time': ['💤 Before a nap', '💤 Avant la sieste'], daytime: ['☀️ Daytime', '☀️ Journée'], calming: ['🫶 To calm down', '🫶 Pour se calmer'], car: ['🚗 Car / out', '🚗 Auto / sortie'],
  fussy: ['😣 Fussy', '😣 Agité·e'], listening: ['👂 Listening', '👂 Écoute'], chewing: ['👶 Grabbing / chewing', '👶 Attrape / mâchouille'], 'turning-pages': ['📄 Turning pages', '📄 Tourne les pages'],
  pointing: ['👉 Pointing when asked', '👉 Pointe quand on demande'], naming: ['🗣 Naming things', '🗣 Nomme des choses'], 'reading-along': ['🎵 Finishing lines / reading along', '🎵 Finit les phrases / lit avec'],
  'asked-for-it': ['🙋 Asked for it', '🙋 L’a demandé'], 'picked-it': ['👆 Picked it', '👆 L’a choisi'] };
/** The steps that show a reader growing, in the order they usually come. */
const BOOK_STEPS = ['listening', 'turning-pages', 'pointing', 'naming', 'reading-along', 'picked-it'];
const bookL = t => BOOK_L[t] ? L(...BOOK_L[t]) : t;
const bookPlain = t => bookL(t).replace(/^\p{Extended_Pictographic}️?\s*/u, '');
const bookTag = t => { const k = String(t).trim().toLowerCase().replace(/\s+/g, '-'); for (const [g, d] of Object.entries(BOOKS)) if (d.items.includes(k)) return [g, k]; return null; };
function bookInfo(e){
  const c = { format: '', moment: '', engage: [] };
  e.tags.forEach(t => { const h = bookTag(t); if (!h) return; const [g, v] = h; if (BOOKS[g].single) c[g] = v; else if (!c[g].includes(v)) c[g].push(v); });
  c.title = String(e.raw?.content || '').trim(); c.stars = scrStars(e.outcome); c.times = Math.max(1, parseInt(e.raw?.value ?? e.valueRaw ?? '', 10) || 1); c.reader = givenByOf(e);
  return c;
}
const bookEvents = days => { const set = days ? new Set(days.map(d => d.D)) : null; return DATA.events.filter(e => e.k === 'book' && (!set || set.has(e.d))).map(e => ({ e, c: bookInfo(e) })); };
/** What moment of the day it is: before a nap or bed in today's plan, else daytime. */
function bookMomentNow(t = nowMin()){
  let items = [], bed = null;
  try { const m = todayMetrics(), tp = m.tpl; bed = targetBed(m); if (tp) items = withRoutines(tp, m).items.map(i => ({ ...i, a: planStart(i, bed) })).filter(i => i.a != null); } catch { }
  bed ??= items.find(i => i.kind === 'bedtime')?.a ?? 1170;
  if (t >= bed - 60 || t < 300) return 'bedtime';
  if (items.some(i => /nap/.test(i.kind || '') && t >= i.a - 40 && t <= i.a + 10)) return 'nap-time';
  return 'daytime';
}
function bookHistory(){ const m = {}; bookEvents().forEach(({ e, c }) => { if (!c.title) return; const k = c.title.toLowerCase(); const x = m[k] ||= { name: c.title, n: 0, last: 0, format: '', stars: [] };
  x.n += c.times; if (c.stars) x.stars.push(c.stars); if (e.s >= x.last) { x.last = e.s; x.format = c.format || x.format; } }); return m; }
const bookSuggest = () => [...new Set([...Object.values(bookHistory()).sort((a, b) => b.n - a.n || b.last - a.last).map(x => x.name), ...(S.books?.favs || [])])].slice(0, 16);

/* ── Quick Log form chips (and the quick sheet) ── */
function bookChipsHTML(row){
  const cur = new Set(parseTags(row['Tags']).map(t => (bookTag(t) || [, t])[1])), c = String(row['Content'] || '');
  const grp = (g, lbl) => `<div class="ctg"><span class="faint">${lbl}</span><div class="chips">${BOOKS[g].items.map(t => `<span class="chip ${cur.has(t) ? '' : 'off'}" data-tag="${t}"${BOOKS[g].single ? ` data-single="${g}"` : ''}>${esc(bookL(t))}</span>`).join('')}</div></div>`;
  const sug = bookSuggest(), n = kidName(kidIdx());
  return `<div class="full ctchips bookchips"><label class="field">${L('Which book', 'Quel livre')}<input type="text" name="Content" value="${esc(c)}" list="bookList" placeholder="${esc(L('e.g. Goodnight Moon', 'p. ex. Bonne nuit la lune'))}"></label>
    <datalist id="bookList">${Object.values(bookHistory()).map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    ${sug.length ? `<div class="chips scrsug">${sug.map(s => `<button type="button" class="chip ${c.toLowerCase() === s.toLowerCase() ? '' : 'off'}" data-bookc="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    ${grp('moment', L('When', 'Quand'))}${grp('engage', L(`How ${n} was with it (any)`, `Comment était ${n} (plusieurs)`))}${grp('format', L('Kind of book', 'Type de livre'))}
    <div class="row" style="gap:8px"><label class="field" style="flex:1">${L('Read by', 'Lu par')}<input type="text" name="Given By" value="${esc(row['Given By'] || ME.name || '')}"></label><label class="field" style="flex:1">${L('Times in a row', 'Fois de suite')}<input type="number" min="1" max="20" name="Value" value="${esc(row['Value'] || '')}" placeholder="1"></label></div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('#qlForm [data-bookc]'); if (!b) return; e.preventDefault();
  $('#qlForm [name=Content]').value = b.dataset.bookc; $$('#qlForm [data-bookc]').forEach(x => x.classList.toggle('off', x !== b)); haptic(5);
  const h = bookHistory()[b.dataset.bookc.toLowerCase()], tg = $('#qlForm [name=Tags]'); if (!h?.format || !tg) return;
  const cur = tg.value.split(',').map(x => x.trim()).filter(x => x && (bookTag(x) || [])[0] !== 'format'); cur.push(h.format); tg.value = cur.join(', ');
  $$('#qlForm [data-single="format"]').forEach(c => c.classList.toggle('off', c.dataset.tag !== h.format));
});
/* the quick sheet: pick a book (or type one), when, how it went, stars → saved */
function bookSheetHTML(s){
  const sug = bookSuggest(), n = kidName(kidIdx()), mom = s.moment || bookMomentNow(), eng = new Set(s.engage || []);
  return `<div class="m2lbl">${L('Which book', 'Quel livre')}</div>${sug.length ? `<div class="m2pills">${sug.map(t => `<button type="button" class="m2pill${s.title === t ? ' on' : ''}" data-btit="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <label class="m2field"><input type="text" data-btitle value="${esc(s.title || '')}" placeholder="${esc(L('Or type a title', 'Ou tapez un titre'))}" list="bookList2"></label><datalist id="bookList2">${Object.values(bookHistory()).map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    <div class="m2lbl">${L('When', 'Quand')}</div><div class="m2pills">${BOOKS.moment.items.map(t => `<button type="button" class="m2pill${mom === t ? ' on' : ''}" data-bmom="${t}">${esc(bookL(t))}</button>`).join('')}</div>
    <div class="m2lbl">${L(`How ${n} was with it (any)`, `Comment était ${n} (plusieurs)`)}</div><div class="m2pills">${BOOKS.engage.items.map(t => `<button type="button" class="m2pill${eng.has(t) ? ' on' : ''}" data-beng="${t}">${esc(bookL(t))}</button>`).join('')}</div>
    <div class="m2lbl">${L('How much it was enjoyed', 'Le plaisir')}</div><div class="m2pills bstars">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="m2pill${s.stars === i ? ' on' : ''}" data-bstar="${i}">${'★'.repeat(i)}</button>`).join('')}</div>
    <div class="m2lbl">${L('Times in a row', 'Fois de suite')}</div><div class="m2pills">${[1, 2, 3, 4].map(i => `<button type="button" class="m2pill${(s.times || 1) === i ? ' on' : ''}" data-btimes="${i}">${i === 4 ? '4+' : i + '×'}</button>`).join('')}</div>
    ${whenRow(s)}
    <button type="button" class="m2big m2save" data-bsave${(s.title || '').trim() ? '' : ' disabled'}><b>✓ ${L('Save', 'Enregistrer')}</b></button>`;
}
function bookSave(){
  const s = M2S.sel, title = (s.title || '').trim(); if (!title) return; const w = m2When(s), r = blankRow(), h = bookHistory()[title.toLowerCase()];
  r['Date'] = isoOf(w.d); r['Start Time'] = fmtTime(w.t); r['Category'] = 'Story Time'; r['Content'] = title; r['Given By'] = ME.name || '';
  r['Tags'] = [s.moment || bookMomentNow(w.t), ...(s.engage || []), h?.format].filter(Boolean).join(', ');
  if (s.stars) r['Outcome / Rating'] = '★'.repeat(s.stars); if ((s.times || 1) > 1) r['Value'] = String(s.times);
  const firsts = (s.engage || []).filter(t => BOOK_STEPS.includes(t) && !bookEvents().some(x => x.c.engage.includes(t)));
  closeMini(); quickAppend(r, `📚 ${title}`, { tile: $('.m2tile[data-tile="book"]') });
  if (firsts.length) toast(L(`🎉 First time: ${firsts.map(bookPlain).join(', ')}`, `🎉 Première fois : ${firsts.map(bookPlain).join(', ')}`));
}
{ const base = renderMini;
  renderMini = function(){ if (M2S?.kind !== 'book') return base(); $('#m2sheetTitle').textContent = L('Story time', 'Lecture'); $('#m2pullhint').textContent = ''; $('#m2sheetBody').innerHTML = bookSheetHTML(M2S.sel); }; }
document.addEventListener('click', e => {
  if (M2S?.kind !== 'book') return; const s = M2S.sel, t = e.target;
  const tt = t.closest('#m2sheetBody [data-btit]'); if (tt) { s.title = s.title === tt.dataset.btit ? '' : tt.dataset.btit; haptic(5); return renderMini(); }
  const m = t.closest('#m2sheetBody [data-bmom]'); if (m) { s.moment = m.dataset.bmom; haptic(5); return renderMini(); }
  const g = t.closest('#m2sheetBody [data-beng]'); if (g) { const a = s.engage ||= [], i = a.indexOf(g.dataset.beng); if (i < 0) a.push(g.dataset.beng); else a.splice(i, 1); haptic(5); return renderMini(); }
  const st = t.closest('#m2sheetBody [data-bstar]'); if (st) { s.stars = s.stars === +st.dataset.bstar ? null : +st.dataset.bstar; haptic(5); return renderMini(); }
  const ti = t.closest('#m2sheetBody [data-btimes]'); if (ti) { s.times = +ti.dataset.btimes; haptic(5); return renderMini(); }
  if (t.closest('#m2sheetBody [data-bsave]')) return bookSave();
}, true);
document.addEventListener('input', e => { if (M2S?.kind !== 'book' || !e.target.matches?.('[data-btitle]')) return; M2S.sel.title = e.target.value; const b = $('#m2sheetBody [data-bsave]'); if (b) b.disabled = !e.target.value.trim(); });
/* the Books tile on the phone home */
{ const base = homeTiles; homeTiles = function(){ const out = base(); if (!mod('books')) return out; const more = out.findIndex(t => t.id === 'more');
    const l = bookEvents().filter(x => x.e.s <= nowAbs()).sort((a, b) => b.e.s - a.e.s)[0], n = bookEvents([{ D: todayIdx() }]).reduce((a, x) => a + x.c.times, 0);
    out.splice(more < 0 ? out.length : more, 0, { id: 'book', ic: '📚', n: L('Story', 'Histoire'), sub: n ? L(`${n} today`, `${n} aujourd’hui`) : l ? L(`${fmtDur(nowAbs() - l.e.s)} ago`, `il y a ${fmtDur(nowAbs() - l.e.s)}`) : L('not yet', 'pas encore') }); return out; }; }
document.addEventListener('click', e => { const t = e.target.closest('.m2tile[data-tile="book"]'); if (!t) return; e.stopImmediatePropagation(); openMini('book'); }, true);

/* ── the Books section ── */
function renderBooks(){
  const root = $('#booksRoot'); if (!root || !mod('books')) return;
  if (CH.chBooks) { CH.chBooks.destroy(); delete CH.chBooks; }
  const days = visibleDays().filter(d => d.D <= todayIdx()), list = bookEvents(days), all = bookEvents(), T0 = todayIdx(), n = kidName(kidIdx());
  const reads = list.reduce((a, x) => a + x.c.times, 0), bed = list.filter(x => x.c.moment === 'bedtime').length;
  const rot = {}; all.filter(x => x.e.d >= T0 - 30).forEach(x => { if (x.c.title) rot[x.c.title.toLowerCase()] = 1; });
  const kp = kpiTile(L('Stories', 'Histoires'), reads, L(`${(reads / Math.max(1, days.length)).toFixed(1)} a day`, `${(reads / Math.max(1, days.length)).toFixed(1).replace('.', ',')} par jour`))
    + kpiTile(L('At bedtime', 'Au coucher'), list.length ? Math.round(bed / list.length * 100) + '%' : '—', L(`${bed} of ${list.length}`, `${bed} sur ${list.length}`))
    + kpiTile(L('In the rotation', 'En rotation'), Object.keys(rot).length, L('books in the last 30 days', 'livres ces 30 derniers jours'));
  // favourites
  const fav = {}; all.forEach(({ e, c }) => { if (!c.title) return; const k = c.title.toLowerCase(), f = fav[k] ||= { name: c.title, n: 0, stars: [], moments: {}, engage: {}, format: '', last: 0 };
    f.n += c.times; if (c.stars) f.stars.push(c.stars); if (c.moment) f.moments[c.moment] = (f.moments[c.moment] || 0) + 1; c.engage.forEach(g => f.engage[g] = (f.engage[g] || 0) + 1); if (e.s >= f.last) { f.last = e.s; f.format = c.format || f.format; } });
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
  const fl = Object.values(fav).map(f => ({ ...f, avg: f.stars.length ? f.stars.reduce((a, b) => a + b, 0) / f.stars.length : null, asked: (f.engage['asked-for-it'] || 0) + (f.engage['picked-it'] || 0) }))
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0) || b.asked - a.asked || b.n - a.n); BOOKS_FAV = fl;
  const star = v => v == null ? '<span class="faint">—</span>' : `<span class="scrstars">${'★'.repeat(Math.round(v))}<span class="faint">${'★'.repeat(5 - Math.round(v))}</span></span>`;
  const favHTML = fl.length ? `<div class="tbl-wrap"><table class="dt bookfav"><thead><tr><th>${L('Book', 'Livre')}</th><th>${L('Enjoyed', 'Aimé')}</th><th class="n">${L('Times', 'Fois')}</th><th>${L('Usually', 'D’habitude')}</th><th>${L('How', 'Comment')}</th></tr></thead><tbody>
    ${fl.slice(0, 20).map(f => `<tr><td><b>${esc(f.name)}</b>${f.format ? `<br><small class="faint">${esc(bookPlain(f.format))}</small>` : ''}</td><td>${star(f.avg)}${f.asked ? ` <span class="faint" title="${esc(L('asked for it or picked it', 'demandé ou choisi'))}">🙋${f.asked}</span>` : ''}</td><td class="n">${f.n}</td><td>${top(f.moments) ? esc(bookL(top(f.moments))) : ''}</td><td>${top(f.engage) ? esc(bookL(top(f.engage))) : ''}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="faint">${L('Log the stories you read (tap the Story tile) and the favourites build up here.', 'Notez les histoires lues (tuile Histoire) et les préférées s’accumulent ici.')}</p>`;
  // progress: the first time for each step, and how often lately
  const firstOf = g => all.filter(x => x.c.engage.includes(g)).sort((a, b) => a.e.s - b.e.s)[0];
  const recent = g => { const r = all.filter(x => x.e.d >= T0 - 30), k = r.filter(x => x.c.engage.includes(g)).length; return r.length ? Math.round(k / r.length * 100) : 0; };
  const steps = BOOK_STEPS.map(g => ({ g, f: firstOf(g), pct: recent(g) }));
  const progHTML = `<div class="bksteps">${steps.map(s => `<div class="bkstep${s.f ? ' on' : ''}"><span>${esc(bookL(s.g))}</span><small>${s.f ? L(`first ${fmtDayShort(s.f.e.d)} · ${s.pct}% of stories lately`, `la première fois le ${fmtDayShort(s.f.e.d)} · ${s.pct}% des histoires récemment`) : L('not yet', 'pas encore')}</small></div>`).join('')}</div>`;
  root.innerHTML = `<div class="card"><div class="card-head"><div><h2>📚 ${L('Books & stories', 'Livres et histoires')}</h2><div class="sub">${L('Stories per day, by moment · tap a bar for the day', 'Histoires par jour, selon le moment · touchez une barre pour la journée')}</div></div></div>
      <div class="kpis">${kp}</div><div class="chartbox" style="height:220px;margin-top:8px"><canvas id="chBooks"></canvas></div></div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>⭐ ${L(`${n}'s favourites`, `Les préférés de ${n}`)}</h2><div class="sub">${L('Best loved first: stars, then the ones asked for', 'Les plus aimés d’abord : étoiles, puis ceux demandés')}</div></div><button type="button" class="btn sm" data-bookcopy>📋 ${L('Copy', 'Copier')}</button></div>${favHTML}</div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>🌱 ${L('A reader growing', 'Un lecteur qui grandit')}</h2><div class="sub">${L('The first time for each, and how often lately', 'La première fois pour chacun, et la fréquence récente')}</div></div></div>${progHTML}</div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>⚙️ ${L('Books to pick from', 'Livres à choisir')}</h2></div></div>
      <label class="field">${L('Your books', 'Vos livres')} <span class="faint">${L('(comma-separated; the ones read most come first anyway)', '(séparés par des virgules; les plus lus passent devant)')}</span><input type="text" data-bookfavs value="${esc((S.books?.favs || []).join(', '))}" placeholder="${esc(L('e.g. Goodnight Moon, Brown Bear, Where’s Spot?', 'p. ex. Bonne nuit la lune, Ours brun'))}"></label></div>`;
  if (hasChart()) { chartBase(); const cols = { bedtime: '#6366f1', 'nap-time': '#a78bfa', daytime: '#f59e0b', calming: '#10b981', car: '#0ea5e9', '': '#94a3b8' };
    mkChart('chBooks', { type: 'bar', days: days.map(d => d.D), data: { labels: days.map(dayLabel), datasets: [...BOOKS.moment.items, ''].map(m => ({ label: m ? bookPlain(m) : L('Other', 'Autre'), data: days.map(d => list.filter(x => x.e.d === d.D && x.c.moment === m).reduce((a, x) => a + x.c.times, 0)), backgroundColor: cols[m], stack: 'b', borderRadius: 3 })).filter(d => d.data.some(Boolean)) },
      options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } }); }
}
let BOOKS_FAV = [];
document.addEventListener('click', e => { if (!e.target.closest('[data-bookcopy]')) return; const n = kidName(kidIdx());
  const lines = BOOKS_FAV.slice(0, 20).map(f => `• ${f.name}${f.avg != null ? ' ' + '★'.repeat(Math.round(f.avg)) : ''}${f.format ? ` (${bookPlain(f.format)})` : ''}`);
  copyText(L(`${n}'s favourite books:\n`, `Les livres préférés de ${n} :\n`) + lines.join('\n')).then(ok => ok && toast(L('Copied', 'Copié'))); });
document.addEventListener('change', e => { if (!e.target.matches?.('[data-bookfavs]')) return; S.books ||= {}; S.books.favs = e.target.value.split(',').map(x => x.trim()).filter(Boolean); saveSettings(); });
{ const base = glanceChips; glanceChips = function(S0){ const out = base(S0); if (!mod('books')) return out; const n = bookEvents([{ D: todayIdx() }]).reduce((a, x) => a + x.c.times, 0); if (n) out.push({ k: 'books', v: String(n), l: L('stories', 'histoires'), go: 'books' }); return out; }; }
