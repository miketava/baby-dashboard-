/* ───────────── 📖 The story so far (2.9.7) ─────────────
   The day summaries read as a book: a cover, contents, one chapter per week (Monday to Sunday), and every day starting
   on a new page; a long summary flows onto the pages after it. One page on phones, two facing pages on wider screens.
   Texts load a few days ahead as you read (French made by the script two at a time, English shown meanwhile).
   Never shown to viewer keys, like the summaries themselves. */
const SUM = {};                       // iso → { text, fr } read this session (on top of the texts kept on the device)
let BOOK = { at: null, pages: [], i: 0, counts: {}, key: '' };   // at: the page to keep in view after a rebuild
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
  const pw = Math.min(two ? (w - 28) / 2 : w, 560), ph = Math.round(Math.min(Math.max(innerHeight - (innerWidth <= 720 ? 340 : 200), 380), 820));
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
  const at = BOOK.at; let i = 0;
  if (at) { i = pages.findIndex(x => x.t === at.t && (at.t !== 'day' || (x.D === at.D && x.p === Math.min(at.p, x.n - 1))) && (at.t !== 'ch' || x.c.mon === at.mon)); if (i < 0) i = 0; }
  BOOK.i = g.two ? i - (i % 2) : i;
}
const pageOf = x => x.t === 'day' ? { t: 'day', D: x.D, p: x.p } : x.t === 'ch' ? { t: 'ch', mon: x.c.mon } : { t: x.t };

/* ── drawing ── */
function storyPageHTML(x, n, g){
  if (!x) return `<div class="sp-page sp-blank" style="width:${g.pw}px;height:${g.ph}px"></div>`;
  const foot = `<div class="sp-foot">${n + 1}</div>`, wrap = (cls, body, run = '') => `<div class="sp-page ${cls}" style="width:${g.pw}px;height:${g.ph}px"><div class="sp-run">${run}</div>${body}${foot}</div>`;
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
  BOOK.at = pageOf(x);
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
  if (got && VIEW === 'story') { BOOK.key = ''; renderStory(); }
}
function storyTurn(d){
  const step = BOOK.g?.two ? 2 : 1, n = Math.max(0, Math.min(BOOK.pages.length - 1, BOOK.i + d * step)); if (n === BOOK.i) return;
  BOOK.i = BOOK.g?.two ? n - (n % 2) : n; renderStory();
  const sp = $('#spBook .sp-spread'); if (sp) { sp.classList.add(d > 0 ? 'turn-n' : 'turn-p'); }
  haptic?.(6);
}
function storyGo(pi){ if (pi < 0) return; BOOK.i = BOOK.g?.two ? pi - (pi % 2) : pi; renderStory(); }
/** Open the book at a day (from the day's summary bar). */
function openStoryAt(D){ BOOK.at = { t: 'day', D, p: 0 }; BOOK.key = ''; setView('story'); }
function wireStory(){
  const root = $('#storyRoot'); if (!root) return;
  root.addEventListener('click', e => { const t = e.target.closest('[data-sturn]'); if (t) return storyTurn(+t.dataset.sturn); const g = e.target.closest('[data-sgo]'); if (g) storyGo(+g.dataset.sgo); });
  root.addEventListener('change', e => { if (e.target.id === 'spChap') storyGo(+e.target.value); });
  let sx = null, sy = null;
  root.addEventListener('touchstart', e => { if (!e.target.closest('#spBook')) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  root.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) storyTurn(dx < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('keydown', e => { if (VIEW !== 'story' || e.target.closest?.('input,textarea,select,[contenteditable]') || $('.modal.on, .sheet.on')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); storyTurn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); storyTurn(-1); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (VIEW === 'story') renderStory(); }, 200); });
}

/* ── search: summaries count too (2.9.7) ── */
let SUM_ALL = null;   // null: not loaded; a Promise while loading; true when every summary is in SUM
function sumMatch(D, q){ const s = sumOf(isoOf(D)); if (!s || !q) return false; return (s.text || '').toLowerCase().includes(q) || (s.fr || '').toLowerCase().includes(q); }
/** Fetch every summary once per session (English and any French the Sheet already has), for search. */
function sumLoadAll(){
  if (SUM_ALL || !dsLive() || !dsOn()) return; const ks = dsDates().filter(k => !sumOf(k));
  SUM_ALL = (async () => { try { for (let i = 0; i < ks.length; i += 10) await sumLoad(ks.slice(i, i + 10), { fr: false }); SUM_ALL = true; if (F.q) renderAll(); } catch { SUM_ALL = null; } })();
}
