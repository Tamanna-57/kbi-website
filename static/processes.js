/* ══════════════════════════════════════════════════════════
   KBI — Processes page
   The chapter nearest the middle of the screen becomes active: it
   brightens and the sticky photo on the left switches to it.
══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  const chapters = [...document.querySelectorAll('.pl-ch')];
  const frames = [...document.querySelectorAll('.pl-frame__img')];
  const num = document.getElementById('plFrameNum');
  const name = document.getElementById('plFrameName');
  if (!chapters.length) return;

  let current = -1;
  function activate(i) {
    if (i === current) return;
    current = i;
    chapters.forEach((c, j) => c.classList.toggle('is-on', j === i));
    frames.forEach((f, j) => {
      if (j === i || j === i + 1) f.loading = 'eager';   // fetch this and the next photo
      f.classList.toggle('is-on', j === i);
    });
    const ch = chapters[i];
    if (num) num.textContent = (ch.querySelector('.pl-ch__num') || {}).textContent || '';
    if (name) name.textContent = (ch.querySelector('.pl-ch__title') || {}).textContent || '';
  }

  // a thin band across the middle of the viewport decides which chapter is "on"
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) activate(chapters.indexOf(en.target)); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach(c => io.observe(c));
  activate(0);
});
