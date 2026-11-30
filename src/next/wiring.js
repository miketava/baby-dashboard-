/* ── V7 phase 1 wiring: Home, mini sheets, snackbar, press feedback ── */
(() => {
  const home = $('#m2home');
  if (home) { home.addEventListener('click', onHome); cardSwipe(home); }
  $('#snack')?.addEventListener('click', onSnack);
  const sh = $('#m2sheet');
  if (sh) {
    sh.addEventListener('click', e => { if (e.target.closest('[data-m2close]')) return closeMini(); onMini(e); });
    // swipe down from the handle or title to close
    // swipe down to close; swipe UP (anywhere, when the sheet isn't scrolled) for the full form: time, end time, notes
    const panel = sh.querySelector('.m2panel'); let y0 = null, dy = 0, grab = false, drag = false;
    panel.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; drag = false; grab = !!e.target.closest('[data-m2grab]') || panel.scrollTop <= 0; }, { passive: true });
    panel.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0;
      const up = dy < 0 && panel.scrollTop <= 0 && M2S?.kind !== 'html', down = dy > 0 && grab;
      if (!drag && Math.abs(dy) > 10 && (up || down)) drag = true;
      if (!drag) return;
      panel.style.transition = 'none'; panel.style.transform = `translateY(${dy > 0 ? dy : dy * .35}px)`;
      panel.classList.toggle('pullready', dy < -70); }, { passive: true });
    panel.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; panel.style.transition = ''; panel.classList.remove('pullready');
      if (drag && dy < -70) { panel.style.transform = ''; return miniDetail(); }
      panel.style.transform = ''; if (drag && dy > 80) closeMini(); });
  }
  // Press feedback + a tiny haptic on the big targets (CSS does the scale; this adds a class that survives fast taps)
  const PRESS = '.m2primary,.m2second,.m2tile,.m2big,.m2pill,.m2chip,.m2ins,.bbar button,#qlog .preset';
  document.addEventListener('pointerdown', e => { const b = e.target.closest(PRESS); if (!b) return; b.classList.add('pressed'); }, { passive: true });
  const up = () => $$('.pressed').forEach(b => b.classList.remove('pressed'));
  document.addEventListener('pointerup', up, { passive: true }); document.addEventListener('pointercancel', up, { passive: true });
  // Long-press ＋ in the bottom bar: Quick Log opens straight to the last thing logged on this device (V7 spec §2)
  // 3.0.2: fires before the phone's own long-press (text selection / copy menu, ~500 ms), which is also blocked here;
  // the button fills while held, and moving the finger or the system taking over cancels it
  let lp = null, lpAt = null;
  const lpStop = () => { if (lp && lp !== 'fired') clearTimeout(lp); if (lp !== 'fired') lp = null; $('#bbar [data-ql]')?.classList.remove('holding'); };
  $('#bbar')?.addEventListener('pointerdown', e => { const b = e.target.closest('[data-ql]'); if (!b) return; lpAt = [e.clientX, e.clientY]; b.classList.add('holding');
    lp = setTimeout(() => { lp = 'fired'; b.classList.remove('holding'); repeatLast(); }, 420); });
  $('#bbar')?.addEventListener('pointerup', lpStop); $('#bbar')?.addEventListener('pointercancel', lpStop); $('#bbar')?.addEventListener('pointerleave', lpStop);
  $('#bbar')?.addEventListener('pointermove', e => { if (lp && lp !== 'fired' && lpAt && Math.hypot(e.clientX - lpAt[0], e.clientY - lpAt[1]) > 12) lpStop(); });
  $('#bbar')?.addEventListener('contextmenu', e => { if (e.target.closest('[data-ql]')) e.preventDefault(); });
  $('#bbar')?.addEventListener('selectstart', e => e.preventDefault());
  $('#bbar')?.addEventListener('click', e => { if (lp === 'fired' && e.target.closest('[data-ql]')) { e.stopImmediatePropagation(); lp = null; } }, true);
})();
/** The last entry this device logged, again, as a form ready to save. */
function repeatLast(){
  if (!canLog()) return; haptic(20);
  const mine = DATA.events.filter(e => e.raw?.by ? e.raw.by === ME.name : true).filter(e => e.loggedAt != null || e.local).sort((a, b) => (a.loggedAt ?? a.s) - (b.loggedAt ?? b.s)).pop();
  if (!mine) return openQuickLog();
  openQuickLogWith({ 'Category': mine.cat, 'Milk (oz)': mine.milk ?? '', 'Water (ml)': mine.water ?? '', 'Tags': mine.tags.join(', '), 'Outcome / Rating': mine.outcome || '' });
}
