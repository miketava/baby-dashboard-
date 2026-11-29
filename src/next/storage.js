/* ════════════════════════════════════════════════════════════════════════════
   Storage for the two sites that share an origin (and so localStorage): the app (miketava.github.io/baby-dashboard-/)
   and its staging copy (…/baby-dashboard-next/, built by tools/deploy-next.sh, which sets NEXT_BUILD = true).

   • Staging copy: every `bld.*` key is read and written as `bld2.*`, so it never touches the app's settings, offline
     queue or drafts. On its first launch it copies the connection, settings, Who am I, saved reports and badge state so it
     opens on the same Sheet; the offline queue and drafts are never copied (nothing is sent twice).
   • The app (2.8+, when the redesign became the app): keeps its own `bld.*` storage, so the offline queue, drafts and
     settings carry on as they were. Once, it brings over what only ever lived on the staging copy: the family trees
     (if the app has none yet) and the redesign's display choices.
   ════════════════════════════════════════════════════════════════════════════ */
const NEXT_BUILD = false;
const NEXT_IMPORT = ['settings.v1', 'me.v1', 'reports.v3', 'filter.v1', 'ui.v2', 'achSeen.v1', 'fiddle.v1', 'cfgsync.v1', 'cache.v1'];
(() => {
  const P = 'bld.', N = 'bld2.', SP = Storage.prototype, get = SP.getItem, set = SP.setItem, rem = SP.removeItem;
  if (!NEXT_BUILD) {
    try {
      if (get.call(localStorage, P + 'fromNext') == null) {
        const got = [];
        const fam = get.call(localStorage, N + 'family.v1');
        if (fam != null && get.call(localStorage, P + 'family.v1') == null) { set.call(localStorage, P + 'family.v1', fam); got.push('family.v1'); }
        const nu = JSON.parse(get.call(localStorage, N + 'ui.v2') || 'null'), mu = JSON.parse(get.call(localStorage, P + 'ui.v2') || 'null');
        if (nu && typeof nu === 'object') { const keep = {}; for (const k in nu) if (/^(m2|fam|tlMode|dv)/.test(k)) keep[k] = nu[k];
          if (Object.keys(keep).length) { set.call(localStorage, P + 'ui.v2', JSON.stringify({ ...keep, ...(mu || {}) })); got.push('ui.v2'); } }
        set.call(localStorage, P + 'fromNext', JSON.stringify({ at: new Date().toISOString(), keys: got }));
      }
    } catch {}
    return;
  }
  const map = k => typeof k === 'string' && k.startsWith(P) ? N + k.slice(P.length) : k;
  try {
    if (get.call(localStorage, N + 'imported') == null) {
      const got = NEXT_IMPORT.filter(k => { const v = get.call(localStorage, P + k); if (v == null) return false; set.call(localStorage, N + k, v); return true; });
      set.call(localStorage, N + 'imported', JSON.stringify({ at: new Date().toISOString(), keys: got }));
    }
  } catch {}
  SP.getItem = function (k) { return get.call(this, map(k)); };
  SP.setItem = function (k, v) { return set.call(this, map(k), v); };
  SP.removeItem = function (k) { return rem.call(this, map(k)); };
})();
