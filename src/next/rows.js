/* ════════════════════════════════════════════════════════════════════════════
   V7 phase 2 — swipe left on one of Today's entries (phones) for ✏️ Edit and 🗑 Delete.
   Delete hides the row at once and waits 5 s with Undo before removing it from the Sheet.
   ════════════════════════════════════════════════════════════════════════════ */
const SW_W = 152;   // width of the revealed actions
const SW_PENDING = new Set();   // entries deleted but still inside their undo window (cat|start), kept out of the list
const swKey = e => `${e.cat}|${e.s}`;
function closeSwipes(except){ $$('#todayEv li.sw-open').forEach(li => { if (li !== except) { li.classList.remove('sw-open'); li.style.transform = ''; } }); }
function swipeRows(root){
  let li = null, x0 = 0, y0 = 0, dx = 0, mode = null, base = 0;
  root.addEventListener('touchstart', e => {
    li = e.target.closest('li[data-ev]'); if (!li || e.target.closest('.swact') || viewOnly()) { li = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = null; base = li.classList.contains('sw-open') ? -SW_W : 0;
    if (!li.querySelector('.swact')) li.insertAdjacentHTML('beforeend', `<div class="swact" aria-hidden="true"><button type="button" data-swedit="${li.dataset.ev}">✏️<small>${L('Edit', 'Modifier')}</small></button><button type="button" class="del" data-swdel="${li.dataset.ev}">🗑<small>${L('Delete', 'Supprimer')}</small></button></div>`);
  }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (!li) return; const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!mode) { if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.4) { mode = 'x'; closeSwipes(li); } else if (Math.abs(my) > 10) { mode = 'y'; return; } else return; }
    if (mode !== 'x') return;
    dx = Math.max(-SW_W - 30, Math.min(0, base + mx)); li.style.transition = 'none'; li.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  root.addEventListener('touchend', () => {
    if (!li || mode !== 'x') { li = null; return; }
    li.style.transition = ''; const open = dx < -SW_W / 2;
    li.classList.toggle('sw-open', open); li.style.transform = open ? `translateX(${-SW_W}px)` : '';
    if (open) haptic(5); li = null;
  });
  root.addEventListener('click', e => {
    const ed = e.target.closest('[data-swedit]'), del = e.target.closest('[data-swdel]');
    if (ed) { e.stopPropagation(); closeSwipes(); return openEdit(evById(ed.dataset.swedit)); }
    if (del) { e.stopPropagation(); return swipeDelete(del.closest('li'), evById(del.dataset.swdel)); }
    if (e.target.closest('li.sw-open')) { e.stopPropagation(); closeSwipes(); }
  }, true);
}
function swipeDelete(li, ev){
  if (!ev) return; const mine = ev.local && ev.localId && QUEUE.some(q => q.id === ev.localId && q.op === 'append'), why = mine ? '' : editBlock(ev);   // entries logged on this device can always be taken back if (why) { closeSwipes(); return toast(why, true); }
  haptic(20); li.classList.add('sw-gone'); SW_PENDING.add(swKey(ev));
  snack(`🗑 ${esc(L(`${catL(ev.cat)} ${ev.allDay ? '' : fmtTime(ev.st)} deleted`, `${catL(ev.cat)} ${ev.allDay ? '' : fmtTime(ev.st)} supprimé`))}`, {
    commit: () => { SW_PENDING.delete(swKey(ev)); saveQuickOp('delete', {}, { rowNum: ev.sheetRow, match: ev.match, localId: ev.local ? ev.localId : null }); },
    undo: () => { SW_PENDING.delete(swKey(ev)); renderTodayEntries(); },
  });
}
{ const box = $('#todayEv'); if (box) swipeRows(box); }
