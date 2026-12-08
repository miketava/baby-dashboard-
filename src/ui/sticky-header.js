/* 3.19.1 — header frozen at the top: publish its height as --hdrh so the other sticky bars sit right under it. */
{ const h = document.querySelector('header.app');
  if (h) { const set = () => document.documentElement.style.setProperty('--hdrh', h.offsetHeight + 'px'); set();
    if (typeof ResizeObserver === 'function') new ResizeObserver(set).observe(h); else addEventListener('resize', set); } }
