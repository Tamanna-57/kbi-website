/* ══════════════════════════════════════════════════════════
   KBI — Products page
   1. Hero stage: cross-fades through every product; pauses on hover,
      off-screen, in a hidden tab and for reduced motion.
   2. Category tabs filter the grid; ?cat= in the URL picks a tab.
══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1. Stage ─────────────────────────────────────────── */
  const stage = document.getElementById('prStage');
  if (stage) {
    const slides = [...stage.querySelectorAll('.pr-stage__slide')];
    const num = document.getElementById('prStageNum');
    const name = document.getElementById('prStageName');
    const bar = document.getElementById('prStageBar');
    const HOLD = 3600;
    let i = 0, timer = null, hover = false, visible = true;

    const pad = n => String(n).padStart(2, '0');
    function show(n) {
      slides[i].classList.remove('is-on'); slides[i].tabIndex = -1;
      i = (n + slides.length) % slides.length;
      const s = slides[i];
      // make sure the next photo is requested before it fades in
      const img = s.querySelector('img'); if (img) img.loading = 'eager';
      s.classList.add('is-on'); s.tabIndex = 0;
      num.textContent = pad(i + 1);
      name.textContent = s.dataset.name;
      run();
    }
    function run() {
      clearTimeout(timer);
      bar.classList.remove('is-run'); void bar.offsetWidth;
      if (reduce || hover || !visible || slides.length < 2 || document.body.classList.contains('edit-mode')) return;
      bar.style.setProperty('--t', HOLD + 'ms');
      bar.classList.add('is-run');
      timer = setTimeout(() => show(i + 1), HOLD);
    }
    stage.addEventListener('mouseenter', () => { hover = true; run(); });
    stage.addEventListener('mouseleave', () => { hover = false; run(); });
    stage.addEventListener('focusin', () => { hover = true; run(); });
    stage.addEventListener('focusout', () => { hover = false; run(); });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; run(); }, { threshold: .2 }).observe(stage);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; run(); });
    // warm the second photo once the page has settled
    addEventListener('load', () => { const n = slides[1] && slides[1].querySelector('img'); if (n) n.loading = 'eager'; });
    run();
  }

  /* ── 2. Category tabs ─────────────────────────────────
        A product shows under every tag in its "category" field.
        The chosen tab is kept in the URL (?cat=axles), so links
        from the home page and footer open the right category. */
  const tabs = [...document.querySelectorAll('.pr-tab')];
  const ink = document.querySelector('.pr-tabs__ink');
  const cards = [...document.querySelectorAll('.pr-card[data-category]')];
  const label = document.getElementById('prStatusLabel');
  const desc = document.getElementById('prStatusDesc');
  const count = document.getElementById('prStatusNum');
  const tagsOf = c => (c.dataset.category || '').split(',').map(t => t.trim()).filter(Boolean);
  let current = 'all', swap = null;

  function moveInk(tab) {
    if (!ink || !tab) return;
    ink.style.setProperty('--x', tab.offsetLeft + 'px');
    ink.style.setProperty('--w', tab.offsetWidth + 'px');
  }

  function select(cat, opts = {}) {
    const tab = tabs.find(t => t.dataset.cat === cat) || tabs[0];
    cat = tab.dataset.cat;
    tabs.forEach(t => { const on = t === tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on); });
    moveInk(tab);
    if (opts.scrollTab !== false) tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });

    const show = cards.filter(c => cat === 'all' || tagsOf(c).includes(cat));
    label.textContent = tab.dataset.label;
    desc.textContent = tab.dataset.desc || '';
    count.textContent = String(show.length).padStart(2, '0');
    if (opts.url !== false) {
      const u = new URL(location.href);
      if (cat === 'all') u.searchParams.delete('cat'); else u.searchParams.set('cat', cat);
      u.hash = '';
      history.replaceState(null, '', u);
    }
    if (cat === current && !opts.force) return;
    current = cat;

    // fade the grid out, swap which cards are shown, fade the new set in
    clearTimeout(swap);
    const instant = reduce || opts.instant;
    cards.forEach(c => c.classList.add('is-out'));
    swap = setTimeout(() => {
      cards.forEach(c => c.classList.toggle('is-hidden', !show.includes(c)));
      show.forEach((c, i) => setTimeout(() => c.classList.remove('is-out'), instant ? 0 : 40 + i * 45));
    }, instant ? 0 : 220);
  }

  tabs.forEach(t => t.addEventListener('click', () => select(t.dataset.cat)));
  // arrow keys move between tabs
  document.getElementById('prTabs')?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    n.focus(); select(n.dataset.cat); e.preventDefault();
  });
  addEventListener('resize', () => moveInk(tabs.find(t => t.classList.contains('is-on'))));
  document.fonts && document.fonts.ready.then(() => moveInk(tabs.find(t => t.classList.contains('is-on'))));

  // a link to one product (#p-id, used by the home page and the stage) opens
  // "All" if that product is filtered out, then scrolls to it and outlines it
  function goToProduct(id) {
    const card = document.getElementById(id);
    if (!card || !card.classList.contains('pr-card')) return false;
    if (card.classList.contains('is-hidden')) select('all', { instant: true });
    setTimeout(() => {
      card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      card.classList.add('is-flash');
      setTimeout(() => card.classList.remove('is-flash'), 2200);
    }, 60);
    return true;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#p-"]');
    if (a && goToProduct(a.getAttribute('href').slice(1))) e.preventDefault();
  });

  const startCat = new URLSearchParams(location.search).get('cat');
  select(startCat || 'all', { instant: true, scrollTab: false, url: !!startCat, force: true });
  if (location.hash.startsWith('#p-')) goToProduct(location.hash.slice(1));
  else if (startCat && tabs.some(t => t.dataset.cat === startCat)) {
    setTimeout(() => document.getElementById('range').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }), 200);
  }
});
