/* ===== V7 · bottom bar: one light-purple square that slides between tabs =====
   renderNav() rebuilds the bar's buttons on every view change, so the square is re-added
   after each rebuild, starting where it last was and then gliding to the selected tab.
   While a section swipe is being dragged, nav-swipe calls bbarDrag(dx) and the square
   follows the finger toward the tab it would land on. */
let BB_X = null;                 // last left offset (px) of the square, or null before the first layout
/** The bar button that stands for view v: its own tab, or More for everything else. */
const bbarBtn = v => $(`#bbar button[data-v="${v}"]`) || $('#bbar button[data-more]');
function bbarPlace(x, w, animate, btn){
  const bar = $('#bbar'); if (!bar) return;
  let ind = $('#bbarInd');
  if (!ind) { ind = document.createElement('i'); ind.id = 'bbarInd'; ind.setAttribute('aria-hidden', 'true'); bar.prepend(ind); }
  ind.style.width = w + 'px';
  if (btn) { ind.style.top = btn.offsetTop + 'px'; ind.style.height = btn.offsetHeight + 'px'; }
  ind.style.transition = animate ? '' : 'none';
  ind.style.transform = `translateX(${x}px)`;
  BB_X = x;
}
function bbarSync(){
  const btn = bbarBtn(VIEW); if (!btn || !btn.offsetWidth) return;
  const x = btn.offsetLeft, w = btn.offsetWidth, from = BB_X;
  if (from == null || REDUCED_MOTION()) { bbarPlace(x, w, false, btn); return; }
  bbarPlace(from, w, false, btn);
  requestAnimationFrame(() => requestAnimationFrame(() => bbarPlace(x, w, true)));
}
const REDUCED_MOTION = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
{ const base = renderNav; renderNav = function(){ base(); bbarSync(); }; }
addEventListener('resize', () => { BB_X = null; bbarSync(); });

/** Called while a section swipe is dragged (dx in px; 0 = released back). */
function bbarDrag(dx){
  const ind = $('#bbarInd'); if (!ind) return;
  const tabs = NAV(), i = tabs.findIndex(t => t.v === VIEW), j = i + (dx < 0 ? 1 : -1);
  const a = bbarBtn(VIEW); if (!a) return;
  if (!dx || j < 0 || j >= tabs.length) { bbarPlace(a.offsetLeft, a.offsetWidth, true); return; }
  const b = bbarBtn(tabs[j].v) || a, p = Math.min(1, Math.abs(dx) / innerWidth);
  bbarPlace(a.offsetLeft + (b.offsetLeft - a.offsetLeft) * p, a.offsetWidth, false);
}
