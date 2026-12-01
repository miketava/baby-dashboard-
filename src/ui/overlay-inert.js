/* 3.2.3: whatever sits under the open sheet or dialog can't be tapped. On phones a tap could reach a
   button behind a sheet (e.g. Quick Log's 🍼 Milk behind the Measurements sheet, once the keyboard had
   scrolled the page). Everything below the topmost open layer is made inert. */
const OVL_TIER = el => el.id === 'm2sheet' ? 3 : el.classList.contains('modal') || el.classList.contains('sheet') ? 2 : el.id === 'drawer' ? 1 : 0;
const OVL_LIVE = new Set(['toasts', 'snack', 'tip', 'tour', 'scrim', 'dropzone']);
function ovlSync(){
  const kids = [...document.body.children].filter(el => el.tagName !== 'SCRIPT' && !OVL_LIVE.has(el.id));
  const open = el => OVL_TIER(el) > 0 && el.classList.contains('on');
  const top = Math.max(0, ...kids.filter(open).map(OVL_TIER));
  kids.forEach(el => {
    const t = open(el) ? OVL_TIER(el) : 0;
    const dead = top > 0 && t < top && !(el.id === 'report' && top < 3);   // the report sits beside dialogs on desktop; only the phone sheets cover it
    if (el.inert !== dead) el.inert = dead;
  });
}
{ const mo = new MutationObserver(ovlSync);
  const watch = () => document.querySelectorAll('#m2sheet, .modal, .sheet, #drawer').forEach(el => mo.observe(el, { attributes: true, attributeFilter: ['class'] }));
  watch(); ovlSync(); }
