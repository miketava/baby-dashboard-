/* ── Section descriptions behind ⓘ ──
   Subtitles that are instructions or legends (how to read a chart, what a column means) fold into an ⓘ button at the top right.
   Subtitles that carry numbers (counts, coverage, the current week) or live controls are marked data-keep and stay visible. */
const NO_FILTER_CARDS = ['.achgrid', '#chAchTimeline', '#chGrowth', '#teethBox', '#medCard', '#vaxCard', '#allergyBox', '#trendCard', '#cocoonBox', '#calRoot .card', '#musicRoot .card'];
(function infoButtons(){
  const FUNNEL = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/></svg>';
  const fix = root => root.querySelectorAll?.('main .card-head').forEach(h => {
    // filter button on every section the filters apply to: not Today, and not the cards that always use their own window
    // (growth curves use every measurement, medications the last 30 days, cocooning its settling-in period…) — audited v1.25.3
    const card = h.closest('.card');
    if (!h.querySelector(':scope > .fbtn') && !h.closest('#v-today') && !(card && NO_FILTER_CARDS.some(sel => card.matches(sel) || card.querySelector(sel)))) {
      const f = document.createElement('button'); f.type = 'button'; f.className = 'fbtn'; f.innerHTML = FUNNEL + '<i></i>'; f.setAttribute('data-noi18n', '');
      f.onclick = e => { e.stopPropagation(); $('#filterbar').classList.toggle('open'); };
      h.appendChild(f); if (typeof syncFilterBtns === 'function') syncFilterBtns();
    }
    const sub = h.querySelector(':scope > div > .sub'); if (!sub || sub.hasAttribute('data-keep') || sub.classList.contains('sub-i')) return;
    sub.classList.add('sub-i');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ibtn'; b.textContent = 'i';
    b.title = L('About this section', 'À propos de cette section'); b.setAttribute('aria-label', b.title); b.setAttribute('data-noi18n', '');
    b.onclick = e => { e.stopPropagation(); h.closest('.card')?.classList.toggle('show-sub'); };
    h.appendChild(b);
  });
  fix(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && fix(n.parentElement || n)))).observe(document.querySelector('main') || document.body, { childList:true, subtree:true });
})();

/** Version in the header: tap for Settings → About & changes (the full changelog). */
function renderVerPill(){
  const b = $('#verPill'); if (!b) return;
  b.innerHTML = `v${esc(APP_VERSION)}`;
  b.title = L(`${APP_NAME} v${APP_VERSION}${!IS_NATIVE && typeof SCRIPT_SEEN !== 'undefined' && SCRIPT_SEEN ? ` · Apps Script v${SCRIPT_SEEN}` : ''} — what’s new and the full changelog`, `${APP_NAME} v${APP_VERSION}${typeof SCRIPT_SEEN !== 'undefined' && SCRIPT_SEEN ? ` · Apps Script v${SCRIPT_SEEN}` : ''} — nouveautés et historique complet`);
  b.setAttribute('aria-label', b.title);
}

/** Filter buttons: highlighted with a dot when anything is filtered; the tooltip says what. */
function syncFilterBtns(){
  const fb = $('#filterbar'), on = fb?.classList.contains('active'), sum = ($('#filterSummary')?.textContent || '').replace(/^·\s*/, '');
  $$('.fbtn').forEach(b => { b.classList.toggle('on', !!on); b.title = L('Filters', 'Filtres') + (sum ? ' · ' + sum : ''); b.setAttribute('aria-label', b.title); });
  // 3.8.4: a filtered section says so, right under its title, with what's filtered and a one-tap Clear
  const desc = on ? filterDesc() : '';
  $$('.fbtn').forEach(b => { const h = b.closest('.card-head'); if (!h) return; let n = h.nextElementSibling?.classList.contains('fltnote') ? h.nextElementSibling : null;
    if (!desc) { n?.remove(); return; }
    if (!n) { n = document.createElement('div'); n.className = 'fltnote'; n.setAttribute('data-noi18n', ''); h.insertAdjacentElement('afterend', n); }
    const html = `<span class="ft"><span class="fi">⚠</span> <b>${L('Filtered', 'Filtré')}</b> · ${esc(desc)}</span><span class="fa"><button type="button" class="linkbtn" data-fedit>${L('Change', 'Modifier')}</button><button type="button" class="linkbtn" data-fdefault>${L('Make default', 'Par défaut')}</button><button type="button" class="linkbtn" data-fclear>${L('Clear', 'Effacer')}</button></span>`;
    if (n.innerHTML !== html) n.innerHTML = html; });
}
/** What the filters change from the default, in a few words: “Visit days · 3 categories hidden (Milk, Bath…) · “teeth””. */
function filterDesc(){
  const RL = { last7: L('Last 7 days', '7 derniers jours'), week: L('This week', 'Cette semaine'), all: L('All days', 'Tous les jours'), last14: L('Last 14 days', '14 derniers jours') };
  const bits = [], present = new Set(DATA.events.map(e => e.cat)), hid = F.hidden.filter(c => present.has(c));
  if (F.range !== DEFAULT_FILTER.range) { if (F.range === 'custom') { const [a, b] = rangeBounds(); bits.push(`${fmtDayShort(a)}–${fmtDayShort(b)}`); } else bits.push(RL[F.range] || F.range); }
  if (F.dayType !== 'all') bits.push($('#fDayType')?.selectedOptions?.[0]?.text || F.dayType);
  if (F.q) bits.push(`“${F.q}”`);
  if (hid.length) bits.push(L(`${hid.length} ${hid.length === 1 ? 'category' : 'categories'} hidden`, `${hid.length} catégorie${hid.length > 1 ? 's' : ''} masquée${hid.length > 1 ? 's' : ''}`) + ` (${hid.slice(0, 3).map(c => catL(c)).join(', ')}${hid.length > 3 ? '…' : ''})`);
  return bits.join(' · ');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-fdefault]')) { e.stopPropagation(); const prev = FDEF; fMakeDefault(); renderAll();
    const msg = L('Saved as your default view on this device. Clear now comes back to it.', 'Enregistré comme vue par défaut sur cet appareil. Effacer y revient maintenant.');
    if (typeof snack === 'function') snack(msg, { undo: () => { FDEF = prev; prev ? lsSet(LS_FDEF, prev) : fForgetDefault(); renderAll(); } }); else toast(msg); return; }
  if (e.target.closest('[data-fclear]')) { e.stopPropagation(); $('#filterReset')?.click(); return; }
  if (e.target.closest('[data-fedit]')) { e.stopPropagation(); $('#filterbar')?.classList.add('open'); $('#filterbar')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
});

