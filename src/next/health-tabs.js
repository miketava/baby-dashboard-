/* 3.4.2: Health & Growth in tabs: Milestones · Growth · Health · Teeth · Meds · Vaccines · Care. One section at a time,
   so the growth charts aren't below a long list of milestones. "All" shows everything as before. Remembered. */
const HTABS = [['milestones', '⭐', 'Milestones', 'Étapes'], ['growth', '📈', 'Growth', 'Croissance'], ['health', '✚', 'Health', 'Santé'], ['teeth', '🦷', 'Teeth', 'Dents'],
  ['meds', '💊', 'Meds', 'Médicaments'], ['vaccines', '💉', 'Vaccines', 'Vaccins'], ['care', '🧷', 'Care', 'Soins'], ['all', '☰', 'All', 'Tout']];
function htabsAvail(){ return HTABS.filter(([k]) => k === 'all' || [...$$(`#v-health [data-htab="${k}"]`)].some(c => !(c.dataset.mod || '').split(' ').filter(Boolean).some(m => !mod(m)))); }
function htabApply(){
  const v = $('#v-health'), bar = $('#hTabs'); if (!v || !bar) return;
  const av = htabsAvail(); let cur = TOUR ? 'all' : UI.healthTab; if (!av.some(t => t[0] === cur)) cur = av[0]?.[0] || 'all';   // the tour points at every section
  bar.innerHTML = av.map(([k, ic, en, fr]) => `<button type="button" role="tab" data-htabgo="${k}" class="${k === cur ? 'on' : ''}" aria-selected="${k === cur}">${ic} ${L(en, fr)}</button>`).join('');
  v.dataset.ht = cur;
  $$('#v-health [data-htab]').forEach(c => { const on = cur === 'all' || c.dataset.htab === cur; c.classList.toggle('htoff', !on); });
}
{ const base = renderView; renderView = function(){ if (VIEW === 'health') htabApply(); return base(); }; }
document.addEventListener('click', e => { const b = e.target.closest('#hTabs [data-htabgo]'); if (!b) return;
  UI.healthTab = b.dataset.htabgo; saveUI(); renderView(); b.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }); });
