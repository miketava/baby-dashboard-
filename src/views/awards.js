/* ════════════════════════════════════════════════════════════════════════════
   v1.35 — BADGES SECTION: grid (ring to next tier, x / y, tier pips), hidden row, graphs,
   details on tap, press and hold (or right-click) to hide.
   ════════════════════════════════════════════════════════════════════════════ */
function achCardHTML(r){
  const nx = achNext(r), a = r.a;
  return `<button type="button" class="achc${r.earned ? '' : ' none'}${nx.maxed ? ' max' : ''}" data-ach="${a.id}">
    <span class="achrw">${achRing(r)}<span class="ic">${a.ic}</span></span>
    <b class="nm">${esc(L(...a.n))}${a.h && multiKid() ? ' <span title="' + esc(L('Whole household', 'Toute la maisonnée')) + '">🏠</span>' : ''}</b>
    <span class="xy">${nx.maxed ? `${esc(achFmtShort(a, r.value))} ✓` : `${esc(achFmtShort(a, r.value))} / ${esc(achFmtShort(a, nx.next))}`}</span>
    ${achPips(r)}</button>`;
}
function renderAwards(){
  const root = $('#awardsRoot'); if (!root) return;
  if (!ACH) computeAchievements();
  const hidden = achHiddenSet(), shown = ACH.list.filter(r => !hidden.has(r.a.id)), hid = ACH.list.filter(r => hidden.has(r.a.id));
  const tiersNow = shown.reduce((s, r) => s + r.earned, 0), tiersAll = shown.reduce((s, r) => s + r.tiers.length, 0);
  const lastAt = Math.max(-Infinity, ...shown.flatMap(r => r.tiers.filter(t => t.at != null).map(t => t.at)));
  const lastR = shown.find(r => r.tiers.some(t => t.at === lastAt));
  const demo = DATA.source === 'demo';
  root.innerHTML = `<div class="card">
      <div class="card-head"><div><h2>🏆 ${L('Badges', 'Badges')}</h2><div class="sub" data-keep>${multiKid() ? esc(kidName(kidIdx())) + ' · ' : ''}${L(`${tiersNow} of ${tiersAll} tiers earned`, `${tiersNow} paliers sur ${tiersAll} obtenus`)}${lastR ? ' · ' + L('latest', 'dernier') + ` : ${esc(L(...lastR.a.n))} (${esc(achWhen(lastAt))})` : ''}</div></div>
        <span class="grow"></span>
        <button class="btn sm" id="achSound" title="${esc(L('Sounds when a badge unlocks (never at night or while asleep)', 'Sons quand un badge se débloque (jamais la nuit ni pendant le sommeil)'))}">${UI.achSound === false ? '🔇 ' + L('Sound off', 'Son coupé') : '🔊 ' + L('Sound on', 'Son activé')}</button>
        <button class="btn sm" id="achReplay">🎉 ${L('Replay', 'Rejouer')}</button></div>
      ${demo ? `<p class="callout info" style="margin:0 0 12px">${L('These are the example data’s badges. Your own start counting when your Sheet is connected, from the first entry in it.', 'Ce sont les badges des données d’exemple. Les vôtres se comptent dès que votre feuille est connectée, à partir de sa première entrée.')}</p>` : ''}
      <div class="achsum" data-noi18n>${achTierCounts(shown).map(c => `<div class="achsumc${c.got ? '' : ' none'}" style="--tc:${achTierColor(c.i)}"><span class="e">${ACH_TIER_IC[c.i]}</span><b>${c.got}<small>/${c.of}</small></b><span class="n">${esc(achTierName(c.i))}</span></div>`).join('')}</div>
      ${plusMore('badges', 'Bronze to Gold count for everyone. Platinum and up count with Plus, and catch up from your log when you get it.', 'Bronze à Or comptent pour tout le monde. Platine et plus comptent avec Plus, et rattrapent votre historique quand vous l’avez.')}
      <div class="achgrid">${shown.map(achCardHTML).join('')}</div>
      ${hid.length ? `<details class="achhid"><summary>${L(`Hidden (${hid.length})`, `Masqués (${hid.length})`)}</summary><div class="achgrid">${hid.map(achCardHTML).join('')}</div></details>` : ''}
      <p class="hint">${L('Tap a badge for details. Press and hold (right-click on a computer) to hide one you can’t or don’t want to earn. Badges come from what’s already logged and are never shared with viewer keys or reports.', 'Touchez un badge pour les détails. Appuyez longuement (clic droit sur un ordinateur) pour masquer un badge que vous ne pouvez ou ne voulez pas obtenir. Les badges viennent de ce qui est déjà noté et ne sont jamais partagés avec les clés de lecture ni dans les rapports.')}</p>
    </div>
    <div class="card" style="margin-top:14px"><div class="card-head"><div><h2>${L('When they were earned', 'Quand ils ont été obtenus')}</h2><div class="sub">${L('Dated by when it happened in the log, not when the badge showed up.', 'Datés selon le moment noté dans le journal, pas selon l’apparition du badge.')}</div></div></div>
      <div class="chartbox" style="height:${Math.max(220, 26 * shown.filter(r => r.earned).length + 70)}px"><canvas id="chAchTimeline"></canvas></div>
      <div class="chartbox" style="height:200px;margin-top:10px"><canvas id="chAchCum"></canvas></div>
      ${ACH.ctx.loggers >= 2 ? `<h3 style="font-size:14px;margin:14px 0 4px">${L('Who logged it', 'Qui a noté')}</h3><div class="chartbox" style="height:200px"><canvas id="chAchWho"></canvas></div>` : ''}
    </div>`;
  achCharts(shown);
}
function achCharts(shown){
  if (!hasChart()) return;
  const got = shown.filter(r => r.earned), pts = got.flatMap((r, y) => r.tiers.map((t, i) => t.at == null ? null : { x: t.at / DAY, y, i, r }).filter(Boolean));
  if (!pts.length) { chartEmpty('chAchTimeline', L('<b>No badges yet</b>Keep logging: the first ones come quickly.', '<b>Pas encore de badges</b>Continuez à noter : les premiers viennent vite.')); chartEmpty('chAchCum', ''); }
  else {
    const xMin = Math.floor(Math.min(...pts.map(p => p.x))) - 1, xMax = Math.max(todayIdx(), Math.ceil(Math.max(...pts.map(p => p.x)))) + 1;
    mkChart('chAchTimeline', { type: 'scatter', data: { datasets: [{ data: pts, pointRadius: 7, pointHoverRadius: 9, pointBackgroundColor: pts.map(p => achTierColor(p.i)), pointBorderColor: cssVar('--panel'), pointBorderWidth: 1.5 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.raw.r.a.ic} ${L(...c.raw.r.a.n)} · ${achTierName(c.raw.i)} · ${achWhen(c.raw.x * DAY)}` } } },
        scales: { x: { min: xMin, max: xMax, ticks: { callback: v => fmtDayShort(Math.round(v)), maxTicksLimit: 7 } },
          y: { min: -.6, max: got.length - .4, reverse: true, ticks: { stepSize: 1, autoSkip: false, callback: v => { const r = got[v]; return r ? `${r.a.ic} ${L(...r.a.n)}` : ''; } }, grid: { display: false } } },
        onClick: (_e, els) => { const p = els[0] && pts[els[0].index]; if (p) achDetail(p.r.a.id); } } });
    const ats = pts.map(p => p.x).sort((a, b) => a - b), cum = ats.map((x, i) => ({ x, y: i + 1 }));
    cum.push({ x: Math.max(todayIdx() + .99, ats[ats.length - 1]), y: ats.length });
    mkChart('chAchCum', { type: 'line', data: { datasets: [{ data: cum, stepped: true, borderColor: cssVar('--accent'), backgroundColor: cssVar('--accent-soft'), fill: true, pointRadius: 0, borderWidth: 2 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { title: c => achWhen(c[0].raw.x * DAY), label: c => L(`${c.raw.y} tiers earned`, `${c.raw.y} paliers obtenus`) } } },
        scales: { x: { type: 'linear', min: xMin, max: xMax, ticks: { callback: v => fmtDayShort(Math.round(v)), maxTicksLimit: 7 } }, y: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: L('Tiers earned', 'Paliers obtenus') } } } } });
  }
  if (ACH.ctx.loggers >= 2 && $('#chAchWho')) {
    const n = new Map(); (DATA.allEvents || DATA.events).forEach(e => { const w = achBy(e) || L('Not signed', 'Non signé'); n.set(w, (n.get(w) || 0) + 1); });
    const rows = [...n].sort((a, b) => b[1] - a[1]);
    mkChart('chAchWho', { type: 'doughnut', data: { labels: rows.map(r => r[0]), datasets: [{ data: rows.map(r => r[1]), backgroundColor: rows.map((_, i) => KID_COLORS[(i + 2) % KID_COLORS.length]), borderColor: cssVar('--panel') }] },
      options: { cutout: '58%', plugins: { legend: { position: 'right' } } } });
  }
}

/** Details pop-up: what counts, every tier with its date, progress over time, hide / show. */
function achDetail(id){
  if (!ACH) computeAchievements();
  const r = ACH.list.find(x => x.a.id === id); if (!r) return;
  const p = achPopEl(), box = $('.achbox', p), nx = achNext(r), a = r.a, hidden = achHiddenSet().has(id);
  clearTimeout(achPopTimer); if (achPopDone) { const d = achPopDone; achPopDone = null; d(); }
  box.className = 'achbox detail';
  box.innerHTML = `<button class="btn icon ghost achx" data-achclose aria-label="${L('Close', 'Fermer')}">✕</button>
    <div class="achbig">${achRing(r, { size: 112, cls: 'big' })}<span class="ic">${a.ic}</span></div>
    <h3>${esc(L(...a.n))}</h3>
    <p class="muted" style="margin:2px 0 8px">${esc(L(...a.d))}</p>
    ${achPips(r, { nextGlow: true })}
    <div class="achnext">${nx.maxed ? L(`All ${r.tiers.length} tiers earned · ${achFmt(a, r.value)}`, `Les ${r.tiers.length} paliers obtenus · ${achFmt(a, r.value)}`) : L(`${achFmt(a, r.value)} so far · next tier at ${achFmt(a, nx.next)}`, `${achFmt(a, r.value)} jusqu’ici · prochain palier à ${achFmt(a, nx.next)}`)}${a.h && multiKid() ? ' · ' + L('whole household', 'toute la maisonnée') : ''}</div>
    <table class="dt achtiers"><tbody>${r.tiers.map((t, i) => `<tr class="${t.at != null ? 'got' : ''}"><td><i class="achdot" style="--pc:${achTierColor(i)}"></i>${esc(achTierName(i))}</td><td>${esc(achFmt(a, t.th))}</td><td>${t.at != null ? '✓ ' + esc(achWhen(t.at)) : `<span class="faint">${L('not yet', 'pas encore')}</span>`}</td></tr>`).join('')}</tbody></table>
    ${r.steps.length > 1 ? '<div class="chartbox" style="height:150px;margin-top:10px"><canvas id="achDetail"></canvas></div>' : ''}
    <div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn sm" data-achhide="${a.id}">${hidden ? L('Show this badge again', 'Réafficher ce badge') : L('Hide this badge', 'Masquer ce badge')}</button></div>`;
  p.classList.add('on');
  if (r.steps.length > 1 && hasChart()) {
    const byDay = new Map(); r.steps.forEach(([at, v]) => byDay.set(Math.floor(at / DAY), v));
    const data = [...byDay].map(([d, v]) => ({ x: d, y: v })); data.push({ x: Math.max(todayIdx(), data[data.length - 1].x), y: r.value });
    const lines = r.tiers.filter(t => t.th <= r.value * 1.6 || t.at != null).map((t, i) => ({ value: t.th, color: achTierColor(i), dash: [4, 4], width: 1 }));
    mkChart('achDetail', { type: 'line', data: { datasets: [{ data, stepped: true, borderColor: cssVar('--accent'), pointRadius: 0, borderWidth: 2 }] },
      options: { plugins: { legend: { display: false }, guides: { lines }, tooltip: { callbacks: { title: c => fmtDayShort(c[0].raw.x), label: c => achFmt(a, c.raw.y) } } },
        scales: { x: { type: 'linear', ticks: { callback: v => fmtDayShort(Math.round(v)), maxTicksLimit: 5 } }, y: { beginAtZero: true, ticks: { callback: v => achFmtShort(a, v) } } } }, plugins: [guidesPlugin] });
  }
}

/* Grid gestures: tap → details, press and hold / right-click → hide or show. Wired once. */
(function wireAwards(){
  let timer = null, start = null, fired = false;
  const card = e => e.target.closest?.('#awardsRoot [data-ach]');
  const hideToggle = id => { const h = achToggleHidden(id); navigator.vibrate?.(15); toast(h ? L('Badge hidden. Find it under “Hidden”.', 'Badge masqué. Il est sous « Masqués ».') : L('Badge shown again.', 'Badge réaffiché.')); renderAwards(); };
  document.addEventListener('pointerdown', e => { const c = card(e); fired = false; if (!c || e.pointerType === 'mouse') return;
    start = [e.clientX, e.clientY]; timer = setTimeout(() => { timer = null; fired = true; hideToggle(c.dataset.ach); }, 550); }, { passive: true });
  document.addEventListener('pointermove', e => { if (timer && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) { clearTimeout(timer); timer = null; } }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { clearTimeout(timer); timer = null; }, { passive: true, capture: true }));
  document.addEventListener('contextmenu', e => { const c = card(e); if (!c) return; e.preventDefault(); if (!fired) hideToggle(c.dataset.ach); fired = false; });
  document.addEventListener('click', e => {
    const c = card(e); if (c) { if (fired) { fired = false; return; } achDetail(c.dataset.ach); return; }
    if (e.target.closest('#achSound')) { UI.achSound = UI.achSound === false; saveUI(); if (UI.achSound) achSfx('small'); renderAwards(); return; }
    if (e.target.closest('#achReplay')) { achReplay(); return; }
    const h = e.target.closest('[data-achhide]'); if (h) { hideToggle(h.dataset.achhide); achDetail(h.dataset.achhide); }
  });
})();

/* ── 3.7.0: Just for fun · all-time totals, records and who logged what ── */
function funStatsHTML(){
  const all = DATA.allEvents || DATA.events || [], evs = DATA.events || [], T0 = todayIdx();
  if (!evs.length) return '';
  const n = f => evs.filter(f).length, sum = (f, g) => evs.filter(f).reduce((s, e) => s + (g(e) || 0), 0);
  const days = [...new Set(evs.map(e => e.d))].sort((a, b) => a - b), first = days[0];
  let best = 0, run = 0, prev = null; days.forEach(d => { run = prev != null && d === prev + 1 ? run + 1 : 1; prev = d; best = Math.max(best, run); });
  let cur = 0; for (let d = days.includes(T0) ? T0 : T0 - 1; days.includes(d); d--) cur++;
  const L1 = x => (Math.round(x * 10) / 10).toLocaleString(FRL() ? 'fr-CA' : 'en-CA'), N = x => Math.round(x).toLocaleString(FRL() ? 'fr-CA' : 'en-CA');
  const milkL = sum(e => e.k === 'milk', e => e.milk) * OZ_ML / 1000, cowL = sum(e => e.k === 'milk' && (e.tags || []).includes('cow-milk'), e => e.milk) * OZ_ML / 1000;
  const sleepH = sum(e => isSleep(e) && e.t != null && !e.open, e => e.dur) / 60, poops = n(e => e.k === 'diaper' && /poop|dirty|bm|stool/i.test(e.cat));
  const tot = [
    ['📝', N(all.length), L('entries', 'entrées')], ['📅', N(days.length), L('days tracked', 'jours suivis')], ['🔥', `${cur} / ${best}`, L('day streak now / best', 'jours d’affilée / record')],
    ['🧷', N(n(e => e.k === 'diaper')), L(`diapers (${N(poops)} poops)`, `couches (${N(poops)} cacas)`)], ['😴', N(sleepH), L('hours of sleep', 'heures de sommeil')], ['💤', N(n(isNap)), L('naps', 'siestes')],
    ['🍼', L1(milkL) + ' L', L('milk', 'lait') + (cowL ? ` (🐄 ${L1(cowL)} L)` : '')], ['🍽️', N(n(e => e.k === 'meal')), L('meals and snacks', 'repas et collations')],
    ['🛁', N(n(e => e.k === 'bath')), L('baths', 'bains')], ['🪥', N(n(e => e.k === 'brush')), L('brushings', 'brossages')], ['🌳', N(n(e => e.k === 'outing')), L('outings', 'sorties')],
    ['🦋', N(n(e => e.k === 'guest')), L('guest visits', 'visites d’invités')], ['⭐', N(n(e => e.k === 'milestone')), L('milestones', 'étapes')],
    ...funMoreTotals(evs, N, L1),
  ].filter(x => !/^0( |$)/.test(x[1]));
  // records: the best day / the longest stretch, with when
  const rec = [], ms = [...DAYS.values()].filter(m => m.D < T0);
  const top = (arr, f) => arr.reduce((b, x) => { const v = f(x); return v != null && (b == null || v > b.v) ? { x, v } : b; }, null);
  const sc = top(ms, m => m.score?.partial ? null : m.score?.score); if (sc) rec.push(['🏅', L('Best routine score', 'Meilleur score de routine'), `${sc.v}`, sc.x.D]);
  const nap = top(evs.filter(e => isNap(e) && e.t != null && !e.open), e => e.dur); if (nap) rec.push(['😴', L('Longest nap', 'Plus longue sieste'), fmtDur(nap.v), nap.x.d]);
  const nt = top(evs.filter(e => isNight(e) && e.t != null && !e.open), e => e.dur); if (nt) rec.push(['🛌', L('Longest night stretch', 'Plus long bloc de nuit'), fmtDur(nt.v), nt.x.d]);
  const perDay = f => { const c = new Map(); evs.filter(f).forEach(e => c.set(e.d, (c.get(e.d) || 0) + 1)); return top([...c], ([, v]) => v); };
  const ed = perDay(() => true); if (ed) rec.push(['📝', L('Most entries in a day', 'Plus d’entrées en un jour'), N(ed.v), ed.x[0]]);
  const dd = perDay(e => e.k === 'diaper'); if (dd) rec.push(['🧷', L('Most diapers in a day', 'Plus de couches en un jour'), N(dd.v), dd.x[0]]);
  const mk = top(ms, m => m.milk || null); if (mk) rec.push(['🍼', L('Biggest milk day', 'Journée la plus laitière'), fmtOz(mk.v), mk.x.D]);
  const fd = top(ms, m => (m.evs || []).filter(e => e.k === 'meal').length || null); if (fd) rec.push(['🍽️', L('Most meals in a day', 'Plus de repas en un jour'), N(fd.v), fd.x.D]);
  rec.push(...funMoreRecords(evs, ms, top, perDay, N));
  // who logged what (household), and who gave the bottles
  const who = new Map(); all.forEach(e => { const b = achBy(e); if (!b) return; const w = who.get(b) || { n: 0, k: {} }; w.n++; w.k[e.k] = (w.k[e.k] || 0) + 1; who.set(b, w); });
  const KN = { diaper: L('diapers', 'couches'), milk: L('milk', 'lait'), meal: L('meals', 'repas'), nap: L('naps', 'siestes'), night: L('nights', 'nuits'), water: L('water', 'eau'), meds: L('meds', 'médicaments'), bath: L('baths', 'bains'), brush: L('brushings', 'brossages'), behaviour: L('reactions', 'réactions'), outing: L('outings', 'sorties'), handover: L('handovers', 'passations'), book: L('stories', 'histoires'), screen: L('screen time', 'écran'), groom: L('grooming', 'soins'), potty: L('potty', 'pot'), pump: L('pumping', 'tire-lait') };
  const whoRows = [...who].sort((a, b) => b[1].n - a[1].n).map(([b, w]) => { const fav = Object.entries(w.k).filter(([k]) => KN[k]).sort((a, c) => c[1] - a[1]).slice(0, 3);
    return `<tr><td><b>${esc(b)}</b></td><td>${N(w.n)}</td><td class="faint">${fav.map(([k, c]) => `${KN[k]} ${N(c)}`).join(' · ')}</td></tr>`; }).join('');
  const gb = {}; evs.forEach(e => { if (e.givenBy) { const g = givenByOf(e); gb[g] = (gb[g] || 0) + 1; } });
  return `<div class="card funstats">
    <div class="card-head"><div><h2>📊 ${L('Stats', 'Statistiques')}</h2><div class="sub">${L(`All time, since ${fmtDay(first)}`, `Depuis toujours, depuis le ${fmtDay(first)}`)}</div></div></div>
    <div class="fungrid">${tot.map(([ic, v, l]) => `<div class="func"><span class="e">${ic}</span><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
    ${rec.length ? `<h3>🏆 ${L('Records', 'Records')}</h3><div class="tbl-wrap"><table class="dt"><tbody>${rec.map(([ic, l, v, D]) => `<tr><td>${ic} ${esc(l)}</td><td><b>${esc(v)}</b></td><td class="faint">${fmtDay(D)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${whoRows ? `<h3>✍️ ${L('Who logged what', 'Qui a noté quoi')}</h3><div class="tbl-wrap"><table class="dt"><tbody>${whoRows}</tbody></table></div>` : ''}
    ${Object.keys(gb).length ? `<p class="hint">🤲 ${L('Bottles given', 'Biberons donnés')}: ${Object.entries(gb).sort((a, b) => b[1] - a[1]).map(([p, c]) => `${esc(p)} ${N(c)}`).join(' · ')}</p>` : ''}
  </div>`;
}

/* 3.7.2: Stats has its own page under More → Just for fun */
function renderStats(){ const r = $('#statsRoot'); if (!r) return;
  r.innerHTML = funStatsHTML() || `<div class="card"><div class="empty"><b>${L('No entries yet', 'Aucune entrée')}</b>${L('Totals and records show up here as you log.', 'Les totaux et records s’affichent ici à mesure que vous notez.')}</div></div>`; }

/* ── 3.18.0: totals and records for stories, screen time, grooming, potty, pumping and the app ── */
function funMoreTotals(evs, N, L1){
  const out = [], n = f => evs.filter(f).length, has = t => e => (e.tags || []).includes(t);
  if (mod('books') && typeof bookInfo === 'function') { const bk = evs.filter(e => e.k === 'book').map(bookInfo);
    out.push(['📚', N(bk.reduce((a, c) => a + c.times, 0)), L(`stories read (${N(new Set(bk.map(c => c.title.toLowerCase()).filter(Boolean)).size)} books)`, `histoires lues (${N(new Set(bk.map(c => c.title.toLowerCase()).filter(Boolean)).size)} livres)`)]); }
  if (mod('screen') && typeof scrInfo === 'function') { const m = evs.filter(e => e.k === 'screen').reduce((a, e) => a + scrInfo(e).min, 0); out.push(['📺', fmtDur(Math.round(m)) || '0', L('of screen time', 'd’écran')]); }
  if (mod('grooming')) out.push(['✂️', N(n(e => e.k === 'groom' && has('nails')(e))), L('nail trims', 'coupes d’ongles')], ['💇', N(n(e => e.k === 'groom' && has('haircut')(e))), L('haircuts', 'coupes de cheveux')], ['🧴', N(n(e => e.k === 'groom' && has('cream')(e))), L('creams applied', 'crèmes mises')]);
  if (mod('potty')) out.push(['🚽', N(n(e => e.k === 'potty' && has('in-potty')(e))), L(`in the potty (${N(n(e => e.k === 'potty' && has('accident')(e)))} accidents)`, `dans le pot (${N(n(e => e.k === 'potty' && has('accident')(e)))} accidents)`)]);
  if (typeof pumpInfo === 'function' && evs.some(e => e.k === 'pump')) { const oz = evs.filter(e => e.k === 'pump').reduce((a, e) => a + (pumpInfo(e).oz || 0), 0);
    const added = (S.stash?.hist || []).filter(h => h[1] === 'add').length; out.push(['🥛', L1(oz * OZ_ML / 1000) + ' L', L(`pumped${added ? ` (${N(added)} portions stashed)` : ''}`, `tiré${added ? ` (${N(added)} portions en réserve)` : ''}`)]); }
  if (typeof useRows === 'function') { const rows = useRows(), h = rows.reduce((a, r) => a + (+r.min || 0), 0) / 60, rf = rows.reduce((a, r) => a + (+r.refreshes || 0), 0);
    if (h >= 0.1) out.push(['📱', L1(h) + ' h', L(`in the app (${N(rf)} refreshes)`, `dans l’appli (${N(rf)} actualisations)`)]); }
  return out;
}
function funMoreRecords(evs, ms, top, perDay, N){
  const rec = [];
  if (mod('books') && typeof bookInfo === 'function') { const bk = evs.filter(e => e.k === 'book');
    const c = new Map(); bk.forEach(e => c.set(e.d, (c.get(e.d) || 0) + bookInfo(e).times)); const sd = top([...c], ([, v]) => v); if (sd) rec.push(['📚', L('Most stories in a day', 'Plus d’histoires en un jour'), N(sd.v), sd.x[0]]);
    const t = new Map(); bk.forEach(e => { const i = bookInfo(e); if (!i.title) return; const k = i.title.toLowerCase(), x = t.get(k) || { n: 0, name: i.title, d: e.d }; x.n += i.times; x.d = Math.max(x.d, e.d); t.set(k, x); });
    const fb = top([...t.values()], x => x.n); if (fb) rec.push(['❤️', L('Most-read book', 'Livre le plus lu'), `${fb.x.name} ×${N(fb.v)}`, fb.x.d]); }
  if (mod('screen') && typeof scrInfo === 'function') { const t = new Map(); evs.filter(e => e.k === 'screen').forEach(e => { const i = scrInfo(e); if (!i.content) return; const k = i.content.toLowerCase(), x = t.get(k) || { m: 0, name: i.content, d: e.d }; x.m += i.min; x.d = Math.max(x.d, e.d); t.set(k, x); });
    const fs = top([...t.values()], x => x.m || null); if (fs) rec.push(['📺', L('Most-watched show', 'Émission la plus regardée'), `${fs.x.name} · ${fmtDur(Math.round(fs.v))}`, fs.x.d]); }
  if (typeof pumpInfo === 'function') { const p = top(evs.filter(e => e.k === 'pump'), e => pumpInfo(e).oz || null); if (p) rec.push(['🥛', L('Biggest pump', 'Plus grosse séance de tire-lait'), fmtOz(p.v), p.x.d]); }
  if (mod('potty')) { const pd = perDay(e => e.k === 'potty' && e.tags.includes('in-potty')); if (pd) rec.push(['🚽', L('Most potty wins in a day', 'Plus de réussites au pot en un jour'), N(pd.v), pd.x[0]]); }
  if (typeof useRows === 'function') { const by = new Map(); useRows().forEach(r => by.set(r.date, (by.get(r.date) || 0) + (+r.min || 0))); const u = top([...by], ([, m]) => m || null); if (u && u.v >= 5) rec.push(['📱', L('Most time in the app in a day', 'Plus de temps dans l’appli en un jour'), fmtDur(Math.round(u.v)), parseDate(u.x[0])]); }
  return rec;
}
