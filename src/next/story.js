/* ───────────── 📖 The story so far (2.9.7) ─────────────
   The day summaries read as a book: a cover, contents, one chapter per week (Monday to Sunday), and every day starting
   on a new page; a long summary flows onto the pages after it. One page on phones, two facing pages on wider screens.
   Texts load a few days ahead as you read (French made by the script two at a time, English shown meanwhile).
   Never shown to viewer keys, like the summaries themselves. */
const SUM = {};                       // iso → { text, fr } read this session (on top of the texts kept on the device)
let BOOK = { at: null, pages: [], i: 0, counts: {}, key: '', mark: undefined };   // at: the page to keep in view after a rebuild
const storyOn = () => dsOn() && dsDates().length > 0;
const sumOf = k => SUM[k] || (DS.txt[k]?.text != null ? { text: DS.txt[k].text, fr: DS.txt[k].fr || '' } : null);
const sumText = k => { const s = sumOf(k); if (!s) return null; return FRL() && s.fr ? s.fr : s.text; };
const sumWantFr = k => FRL() && dsLive() && !(sumOf(k)?.fr) && !SUM_NOFR.has(k);
const SUM_NOFR = new Set();           // asked once already this session (too long, or the script's two-per-call budget)
let SUM_BUSY = false;
/** Load summaries for these days (up to 10 per call); French on request. */
async function sumLoad(keys, { fr = FRL() } = {}){
  if (!dsLive()) return 0;
  const want = keys.filter(k => DS.idx[k] && (!sumOf(k) || (fr && sumWantFr(k)))).slice(0, 10); if (!want.length) return 0;
  const j = await cfgPost({ action: 'daysum', op: 'get', dates: want, lang: fr ? 'fr' : 'en' });
  (j.items || []).forEach(it => { SUM[it.date] = { text: it.text, fr: it.fr || '' }; if (fr && !it.fr) SUM_NOFR.add(it.date); });
  return (j.items || []).length;
}

/* ── chapters: weeks, Monday to Sunday ── */
function storyWeeks(){
  const days = dsDates().map(k => parseDate(k)).filter(D => D != null).sort((a, b) => a - b); if (!days.length) return [];
  const first = days[0], mon = D => D - ((dsJS(D).getDay() + 6) % 7), weeks = [];
  days.forEach(D => { const w = mon(D); let c = weeks.at(-1); if (!c || c.mon !== w) weeks.push(c = { mon: w, days: [] }); c.days.push(D); });
  weeks.forEach((c, n) => { c.n = n + 1; c.from = c.days[0] - first + 1; c.to = c.days.at(-1) - first + 1; });
  return weeks;
}
const sDay = (D, o = { weekday: 'long', month: 'long', day: 'numeric' }) => fmtDay(D, o);
const sRange = (a, b) => `${fmtDay(a, { month: 'short', day: 'numeric' })} – ${fmtDay(b, { month: 'short', day: 'numeric', year: 'numeric' })}`;

/* ── page geometry and measuring ── */
function storyGeom(){
  const root = $('#storyRoot'), w = Math.max(280, (root?.clientWidth || innerWidth) - 4), two = w >= 860;
  const pw = Math.min(two ? (w - 28) / 2 : w, 560), phone = innerWidth <= 720;
  // 3.3.2: on phones the page fills exactly the room between the title bar and the bottom bar, so nothing scrolls
  const top = root ? root.getBoundingClientRect().top + scrollY : 120, bar = ($('#storyRoot .sp-bar')?.offsetHeight || 40) + 12, bb = phone ? ($('#bbar')?.getBoundingClientRect().height || 80) : 0;
  const ph = Math.round(Math.min(Math.max(phone ? innerHeight - top - bar - bb - 18 : innerHeight - 200, 360), 820));
  return { two, pw: Math.floor(pw), ph, iw: Math.floor(pw) - 56, ih: ph - 110 };
}
const dayFlowHTML = (D, txt) => `<h3 class="sp-day">${esc(sDay(D))}</h3>${txt == null ? `<p class="faint">${L('Loading…', 'Chargement…')}</p>` : dsHTML(txt)}`;
/** How many pages a day's text needs at this page size. */
function storyMeasure(D, g){
  const txt = sumText(isoOf(D)); if (txt == null) return 1;
  let m = $('#storyMeasure'); if (!m) { m = document.createElement('div'); m.id = 'storyMeasure'; m.className = 'sp-flow'; document.body.appendChild(m); }
  m.style.cssText = `position:absolute;left:-99999px;top:0;visibility:hidden;width:${g.iw}px;height:${g.ih}px;column-width:${g.iw}px;column-gap:40px;column-fill:auto`;
  m.innerHTML = dayFlowHTML(D, txt);
  return Math.max(1, Math.round((m.scrollWidth + 40) / (g.iw + 40)));
}
function storyBuild(){
  const g = storyGeom(), weeks = storyWeeks(), pages = [{ t: 'cover' }, { t: 'toc' }];
  weeks.forEach(c => { pages.push({ t: 'ch', c }); c.days.forEach(D => { const n = storyMeasure(D, g); for (let p = 0; p < n; p++) pages.push({ t: 'day', D, p, n, c }); }); });
  BOOK.pages = pages; BOOK.g = g; BOOK.weeks = weeks;
  // keep the same page in view (by what it shows, not its number)
  if (BOOK.mark === undefined) { BOOK.mark = S.storyMark || null; if (!BOOK.at && BOOK.mark) BOOK.at = { ...BOOK.mark }; }   // 3.3.2: reopen where you left off
  const at = BOOK.at; let i = 0;
  if (at) { i = pages.findIndex(x => x.t === at.t && (at.t !== 'day' || (x.D === at.D && x.p === Math.min(at.p, x.n - 1))) && (at.t !== 'ch' || x.c.mon === at.mon)); if (i < 0) i = 0; }
  BOOK.i = g.two ? i - (i % 2) : i;
}
/** 🔖 Where you are, kept on this device; the ribbon shows on the page you'd left off at (moves when you leave the book). */
function storyRemember(){ const a = BOOK.at; if (a && JSON.stringify(a) !== JSON.stringify(S.storyMark)) { S.storyMark = a; saveSettings(); } }
const isMark = x => { const m = BOOK.mark; return !!(m && x && m.t === x.t && (m.t !== 'day' || (m.D === x.D && m.p === x.p)) && (m.t !== 'ch' || m.mon === x.c?.mon)); };
const pageOf = x => x.t === 'day' ? { t: 'day', D: x.D, p: x.p } : x.t === 'ch' ? { t: 'ch', mon: x.c.mon } : { t: x.t };

/* ── drawing ── */
function storyPageHTML(x, n, g){
  if (!x) return `<div class="sp-page sp-blank" style="width:${g.pw}px;height:${g.ph}px"></div>`;
  const foot = `<div class="sp-foot">${n + 1}</div>${isMark(x) && x.t !== 'cover' ? `<div class="sp-mark" title="${esc(L('Where you left off', 'Là où vous étiez'))}"></div>` : ''}`, wrap = (cls, body, run = '') => `<div class="sp-page ${cls}" style="width:${g.pw}px;height:${g.ph}px"><div class="sp-run">${run}</div>${body}${foot}</div>`;
  if (x.t === 'cover') { const w = BOOK.weeks, a = w[0]?.days[0], b = w.at(-1)?.days.at(-1), nd = w.reduce((s, c) => s + c.days.length, 0), kid = S.profile?.name || S.kids?.[kidIdx()]?.name || '';
    return `<div class="sp-page sp-cover" style="width:${g.pw}px;height:${g.ph}px"><div class="sp-cv"><div class="sp-cvi">📖</div><h2>${L('The story so far', 'L’histoire jusqu’ici')}</h2>${kid ? `<div class="sp-cvk">${esc(kid)}</div>` : ''}<div class="sp-cvd">${a != null ? esc(sRange(a, b)) : ''}</div><div class="sp-cvn">${L(`${nd} day${nd > 1 ? 's' : ''} · ${w.length} chapter${w.length > 1 ? 's' : ''}`, `${nd} jour${nd > 1 ? 's' : ''} · ${w.length} chapitre${w.length > 1 ? 's' : ''}`)}</div></div></div>`; }
  if (x.t === 'toc') return wrap('sp-toc', `<h3 class="sp-h">${L('Contents', 'Table des matières')}</h3><ol class="sp-tocl">${BOOK.weeks.map(c => { const pi = BOOK.pages.findIndex(y => y.t === 'ch' && y.c === c);
    return `<li><button type="button" data-sgo="${pi}"><span><b>${L('Chapter', 'Chapitre')} ${c.n}</b> · ${esc(sRange(c.days[0], c.days.at(-1)))}</span><i></i><span>${pi + 1}</span></button></li>`; }).join('')}</ol>`);
  if (x.t === 'ch') { const c = x.c;
    return wrap('sp-chap', `<div class="sp-chn">${L('Chapter', 'Chapitre')} ${c.n}</div><h2 class="sp-cht">${L(`Week of ${fmtDay(c.mon, { month: 'long', day: 'numeric' })}`, `Semaine du ${fmtDay(c.mon, { day: 'numeric', month: 'long' })}`)}</h2>
      <div class="sp-chd">${c.from === c.to ? L(`Day ${c.from}`, `Jour ${c.from}`) : L(`Days ${c.from}–${c.to}`, `Jours ${c.from} à ${c.to}`)}</div>
      <ul class="sp-chl">${c.days.map(D => { const pi = BOOK.pages.findIndex(y => y.t === 'day' && y.D === D); return `<li><button type="button" data-sgo="${pi}">${esc(sDay(D, { weekday: 'long', day: 'numeric' }))}</button></li>`; }).join('')}</ul>`); }
  const k = isoOf(x.D), txt = sumText(k), off = x.p * (g.iw + 40);
  const fr = FRL() && dsLive() && txt != null && !sumOf(k)?.fr ? `<div class="sp-note">🌐 En anglais pour l’instant : la version française arrive.</div>` : '';
  return wrap('sp-dayp', `<div class="sp-win" style="width:${g.iw}px;height:${g.ih}px"><div class="sp-flow" style="width:${g.iw}px;height:${g.ih}px;column-width:${g.iw}px;column-gap:40px;column-fill:auto;transform:translateX(-${off}px)">${dayFlowHTML(x.D, txt)}</div></div>${x.p === x.n - 1 ? fr : ''}`,
    x.p > 0 ? esc(`${sDay(x.D, { weekday: 'short', month: 'short', day: 'numeric' })} ${L('(continued)', '(suite)')}`) : esc(`${L('Chapter', 'Chapitre')} ${x.c.n}`));
}
function renderStory(){
  const root = $('#storyRoot'); if (!root) return;
  if (!storyOn()) { root.innerHTML = `<div class="card"><div class="empty"><b>${L('No day summaries yet', 'Aucun résumé de journée')}</b>${L('Add one from a day (📝 Day summary) or import them from Google Keep: they’ll read here as a book, one chapter per week.', 'Ajoutez-en un depuis une journée (📝 Résumé de la journée) ou importez-les depuis Google Keep : ils se liront ici comme un livre, un chapitre par semaine.')}</div></div>`; return; }
  const key = [S.lang, innerWidth, innerHeight, dsDates().length].join('|'); if (key !== BOOK.key || !BOOK.pages.length) { BOOK.key = key; storyBuild(); }
  const g = BOOK.g, P = BOOK.pages, i = Math.min(BOOK.i, P.length - 1), last = P.length - 1, x = P[i];
  BOOK.at = pageOf(x); storyRemember();
  const chap = x.c || (x.t === 'ch' ? x.c : null);
  root.innerHTML = `<div class="sp-bar"><b class="sp-title">📖 ${L('The story so far', 'L’histoire jusqu’ici')}</b>
      <select id="spChap" aria-label="${esc(L('Chapter', 'Chapitre'))}"><option value="0">${L('Cover', 'Couverture')}</option><option value="1">${L('Contents', 'Table des matières')}</option>${BOOK.weeks.map(c => `<option value="${P.findIndex(y => y.t === 'ch' && y.c === c)}"${chap === c ? ' selected' : ''}>${L('Chapter', 'Chapitre')} ${c.n} · ${esc(fmtDay(c.days[0], { month: 'short', day: 'numeric' }))}</option>`).join('')}</select>
      <span class="sp-count faint">${L('Page', 'Page')} ${i + 1}${g.two && P[i + 1] ? '–' + (i + 2) : ''} / ${P.length}</span></div>
    <div class="sp-book${g.two ? ' two' : ''}" id="spBook" data-noswipe>
      <button type="button" class="sp-nav prev" data-sturn="-1" aria-label="${esc(L('Previous page', 'Page précédente'))}"${i <= 0 ? ' disabled' : ''}>‹</button>
      <div class="sp-spread">${storyPageHTML(x, i, g)}${g.two ? storyPageHTML(P[i + 1], i + 1, g) : ''}</div>
      <button type="button" class="sp-nav next" data-sturn="1" aria-label="${esc(L('Next page', 'Page suivante'))}"${i + (g.two ? 2 : 1) > last ? ' disabled' : ''}>›</button>
    </div>`;
  $('#spChap').value = String(x.t === 'cover' ? 0 : x.t === 'toc' ? 1 : P.findIndex(y => y.t === 'ch' && y.c === chap));
  storyPrefetch();
}
/** Load the days on screen and a few ahead; rebuild if their page counts change. */
async function storyPrefetch(){
  if (SUM_BUSY || !dsLive()) return;
  const P = BOOK.pages, i = BOOK.i, near = [];
  for (let j = i; j < Math.min(P.length, i + 12); j++) if (P[j].t === 'day') near.push(isoOf(P[j].D));
  for (let j = i - 1; j >= Math.max(0, i - 3); j--) if (P[j].t === 'day') near.push(isoOf(P[j].D));
  const ks = [...new Set(near)]; if (!ks.some(k => !sumOf(k) || sumWantFr(k))) return;
  SUM_BUSY = true; let got = 0;
  try { got = await sumLoad(ks); } catch (e) { toast(L('Couldn’t load the summaries: ', 'Chargement des résumés impossible : ') + (e.message || e), true); }
  finally { SUM_BUSY = false; }
  if (got && VIEW === 'story' && !FLIP) { BOOK.key = ''; renderStory(); }
}
/* ── turning pages (3.3.1): the page curls over like paper, following your finger; tap the page's edges or swipe ── */
let FLIP = null;
/* 3.3.3: Settings → Display → page turns, 1 gentle … 5 quick: how far to drag, when a swipe takes, and how long a turn lasts */
const TURN_LV = ['Gentle', 'Calm', 'Normal', 'Brisk', 'Quick'], TURN_LV_FR = ['Douce', 'Posée', 'Normale', 'Vive', 'Rapide'];
const turnLvl = () => Math.max(1, Math.min(5, Math.round(+S.storyTurn || 3)));
const TURN = () => { const k = turnLvl() - 1; return { drag: [1.0, .8, .6, .5, .42][k], commit: [.4, .28, .18, .14, .1][k], flick: [.5, .32, .2, .16, .12][k], ms: [720, 520, 320, 260, 210][k] }; };
const turnLabel = () => (FRL() ? TURN_LV_FR : TURN_LV)[turnLvl() - 1];   // { set(p), done(commit) } while a page is turning
const spReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Lay a turning page over the book. d: 1 forward, -1 back. The flipper is a sheet of paper: its front, and its back
    (the next left page on a computer, plain paper on a phone), rotating around the spine. */
function flipSetup(d){
  const g = BOOK.g, P = BOOK.pages; if (!g || FLIP || spReduced()) return null;
  const step = g.two ? 2 : 1, raw = Math.max(0, Math.min(P.length - 1, BOOK.i + d * step)), ni = g.two ? raw - (raw % 2) : raw;
  if (ni === BOOK.i) return null;
  const old = BOOK.i, pg = i => storyPageHTML(P[i], i, g), paper = `<div class="sp-page sp-back" style="width:${g.pw}px;height:${g.ph}px"></div>`;
  let left, origin, a0, a1, front, back, still = null, stillLeft = 0;
  if (g.two && d > 0) { left = g.pw; origin = 'left'; a0 = 0; a1 = -180; front = pg(old + 1); back = pg(ni); still = pg(old); stillLeft = 0; }
  else if (g.two) { left = 0; origin = 'right'; a0 = 0; a1 = 180; front = pg(old); back = pg(ni + 1); still = pg(old + 1); stillLeft = g.pw; }
  else if (d > 0) { left = 0; origin = 'left'; a0 = 0; a1 = -180; front = pg(old); back = paper; }
  else { left = 0; origin = 'left'; a0 = -180; a1 = 0; front = pg(ni); back = paper; }
  const underNew = g.two || d > 0;   // what lies underneath while turning: the new pages (forward, or facing pages), else the old page
  if (underNew) { BOOK.i = ni; renderStory(); }
  const sp = $('#spBook .sp-spread'); if (!sp) return null;
  sp.insertAdjacentHTML('beforeend', `${still ? `<div class="sp-still" style="left:${stillLeft}px">${still}</div>` : ''}<div class="sp-flip" style="left:${left}px;width:${g.pw}px;height:${g.ph}px;transform-origin:${origin} center"><div class="sp-face f">${front}</div><div class="sp-face b">${back}</div><div class="sp-shade"></div></div>`);
  const fl = sp.querySelector('.sp-flip'), sh = fl.querySelector('.sp-shade'), stillEl = sp.querySelector('.sp-still');
  let cur = 0;
  const set = (p, ms = 0) => { cur = Math.max(0, Math.min(1, p)); const a = a0 + (a1 - a0) * cur, k = Math.abs(Math.sin(a * Math.PI / 180));
    const tr = ms ? `transform ${ms}ms cubic-bezier(.3,.7,.35,1), opacity ${ms}ms` : 'none'; fl.style.transition = tr; sh.style.transition = tr;
    fl.style.transform = `rotateY(${a}deg)`; sh.style.opacity = (k * .45).toFixed(3); };
  set(0);
  return FLIP = { get p(){ return cur; }, set,
    done(commit, ms = TURN().ms){
      const p = commit ? 1 : 0; set(p, Math.round(ms * Math.max(.25, Math.abs(p - cur)))); haptic?.(commit ? 6 : 0);
      setTimeout(() => { FLIP = null;
        if (commit) { if (!underNew) { BOOK.i = ni; renderStory(); } else { fl.remove(); stillEl?.remove(); } }
        else if (underNew) { BOOK.i = old; renderStory(); } else { fl.remove(); stillEl?.remove(); }
      }, Math.round(ms * Math.max(.25, Math.abs(p - cur))) + 30);
    } };
}
function storyTurn(d){
  if (FLIP) return;
  const f = flipSetup(d); if (f) return f.done(true);
  const step = BOOK.g?.two ? 2 : 1, n = Math.max(0, Math.min(BOOK.pages.length - 1, BOOK.i + d * step)); if (n === BOOK.i) return;
  BOOK.i = BOOK.g?.two ? n - (n % 2) : n; renderStory(); haptic?.(6);
}
function storyGo(pi){ if (pi < 0) return; BOOK.i = BOOK.g?.two ? pi - (pi % 2) : pi; renderStory(); }
/** Open the book at a day (from the day's summary bar). */
function openStoryAt(D){ BOOK.at = { t: 'day', D, p: 0 }; BOOK.key = ''; setView('story'); }
function wireStory(){
  const root = $('#storyRoot'); if (!root) return;
  root.addEventListener('click', e => { const t = e.target.closest('[data-sturn]'); if (t) return storyTurn(+t.dataset.sturn); const g = e.target.closest('[data-sgo]'); if (g) storyGo(+g.dataset.sgo); });
  root.addEventListener('change', e => { if (e.target.id === 'spChap') storyGo(+e.target.value); });
  // swipe: the page follows your finger; let go past a third (or flick) to turn it, else it falls back
  let T = null;
  // 3.3.2: the move / end listeners sit on the touched element itself: turning forward redraws the book under the finger,
  // and a touch whose element left the page no longer reached the book (the page lifted, then needed a second swipe).
  const move = e => { if (!T) return; const dx = e.touches[0].clientX - T.x, dy = e.touches[0].clientY - T.y;
    if (!T.d) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 16) T = null; return; }
      T.d = dx < 0 ? 1 : -1; T.f = flipSetup(T.d); T.x0 = e.touches[0].clientX; T.lx = T.x0; T.lt = e.timeStamp; }
    const now = e.timeStamp; T.v = (e.touches[0].clientX - T.lx) / Math.max(1, now - T.lt); T.lx = e.touches[0].clientX; T.lt = now;
    if (T.f) T.f.set((T.d > 0 ? -dx : dx) / ((BOOK.g?.pw || 320) * TURN().drag)); };
  const end = e => { if (!T) return; const t = T; T = null; t.el?.removeEventListener('touchmove', move); t.el?.removeEventListener('touchend', end); t.el?.removeEventListener('touchcancel', end);
    const x = e.changedTouches?.[0]?.clientX ?? t.x, dx = x - t.x, dy = (e.changedTouches?.[0]?.clientY ?? t.y) - t.y;
    if (!t.d) { if (e.type === 'touchend' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) storyTurn(dx < 0 ? 1 : -1); return; }
    const v = e.timeStamp - (t.lt || 0) > 120 ? 0 : (t.v ?? 0), K = TURN(), flick = (t.d > 0 ? -v : v) > K.flick, back = (t.d > 0 ? v : -v) > .3;
    if (t.f) t.f.done(e.type === 'touchend' && !back && (t.f.p > K.commit || flick)); else if (Math.abs(dx) > 40) storyTurn(t.d); };
  root.addEventListener('touchstart', e => { if (!e.target.closest('#spBook') || e.touches.length > 1 || FLIP) return;
    const el = e.target; T = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), f: null, d: 0, el };
    el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('touchend', end, { passive: true }); el.addEventListener('touchcancel', end, { passive: true }); }, { passive: true });
  // tap the outer edges of the page to turn (like an e-reader); the middle is for reading and links
  root.addEventListener('click', e => { const bk = e.target.closest('#spBook'); if (!bk || e.target.closest('button, a, select, input, [data-sgo]')) return;
    const r = bk.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width; if (fx > .72) storyTurn(1); else if (fx < .28) storyTurn(-1); });
  document.addEventListener('keydown', e => { if (VIEW !== 'story' || e.target.closest?.('input,textarea,select,[contenteditable]') || $('.modal.on, .sheet.on')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); storyTurn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); storyTurn(-1); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (VIEW === 'story') renderStory(); }, 200); });
}

{ const base = setView; setView = function(v, o){ if (VIEW === 'story' && v !== 'story') BOOK.mark = BOOK.at ? { ...BOOK.at } : BOOK.mark; return base(v, o); }; }
document.addEventListener('visibilitychange', () => { if (document.hidden && VIEW === 'story' && BOOK.at) BOOK.mark = { ...BOOK.at }; });

/* ── search: summaries count too (2.9.7) ── */
let SUM_ALL = null;   // null: not loaded; a Promise while loading; true when every summary is in SUM
function sumMatch(D, q){ const s = sumOf(isoOf(D)); if (!s || !q) return false; return (s.text || '').toLowerCase().includes(q) || (s.fr || '').toLowerCase().includes(q); }
/** Fetch every summary once per session (English and any French the Sheet already has), for search. */
function sumLoadAll(){
  if (SUM_ALL || !dsLive() || !dsOn()) return; const ks = dsDates().filter(k => !sumOf(k));
  SUM_ALL = (async () => { try { for (let i = 0; i < ks.length; i += 10) await sumLoad(ks.slice(i, i + 10), { fr: false }); SUM_ALL = true; if (F.q) renderAll(); } catch { SUM_ALL = null; } })();
}

/** Settings → Display: the page-turn slider (only once there's a book to read). */
const storyTurnSetHTML = () => storyOn() ? `<label class="field" style="margin-top:10px">📖 ${L('Story page turns', 'Pages de l’histoire')}<div class="row" style="gap:10px;align-items:center"><span class="faint">${L('Gentle', 'Douce')}</span><input type="range" min="1" max="5" step="1" data-set="storyTurn" data-num value="${turnLvl()}" style="flex:1" aria-label="${esc(L('Story page turns', 'Pages de l’histoire'))}"><span class="faint">${L('Quick', 'Rapide')}</span></div><span class="faint"><b id="storyTurnLbl">${esc(turnLabel())}</b> · ${L('slower turns need a longer swipe', 'plus doux : la page tourne plus lentement et demande un glissement plus long')}</span></label>` : '';
