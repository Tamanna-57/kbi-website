/* ══════════════════════════════════════════════════════════
   KBI — Products page
   1. Hero stage: cross-fades through every product; pauses on hover,
      off-screen, in a hidden tab and for reduced motion.
   2. Old filter links (/products?cat=axles) scroll to the first
      matching part and outline every match for a moment.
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

  /* ── 2. ?cat= links from the old filter ───────────────── */
  const cat = new URLSearchParams(location.search).get('cat');
  if (cat && !location.hash) {
    const hits = [...document.querySelectorAll('.pr-card[data-category]')]
      .filter(c => c.dataset.category.split(',').map(s => s.trim()).includes(cat));
    if (hits.length) {
      setTimeout(() => {
        hits[0].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        hits.forEach(c => c.classList.add('is-flash'));
        setTimeout(() => hits.forEach(c => c.classList.remove('is-flash')), 2600);
      }, 250);
    }
  }
});
