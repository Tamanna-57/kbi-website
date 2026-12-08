/* ══════════════════════════════════════════════════════
   KBI — Main Scripts  v3
══════════════════════════════════════════════════════ */

/* Always start at top on load/refresh — prevents browser restoring
   mid-page scroll position (which breaks GSAP pinned sections)      */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

document.addEventListener("DOMContentLoaded", () => {

  /* ── 1. HERO CROSSFADE SLIDER ───────────────────────── */
  (function () {
    const slides = Array.from(document.querySelectorAll(".hero-slide"));
    const dots   = Array.from(document.querySelectorAll(".slide-dot"));
    if (slides.length < 2) return;   // single hero image — nothing to rotate

    let cur = 0, timer;
    const INTERVAL = 7000;

    function go(i) {
      const n = ((i % slides.length) + slides.length) % slides.length;
      slides.forEach((s, j) => s.classList.toggle("active", j === n));
      dots.forEach((d, j) => {
        d.classList.toggle("active", j === n);
        d.setAttribute("aria-selected", j === n);
      });
      cur = n;
    }

    function reset() { clearInterval(timer); timer = setInterval(() => go(cur + 1), INTERVAL); }

    dots.forEach((d, i) => d.addEventListener("click", () => { go(i); reset(); }));

    // Swipe
    let tx = 0;
    const wrap = document.querySelector(".hero-slides");
    if (wrap) {
      wrap.addEventListener("touchstart", e => { tx = e.changedTouches[0].screenX; }, { passive: true });
      wrap.addEventListener("touchend",   e => {
        const d = tx - e.changedTouches[0].screenX;
        if (Math.abs(d) > 50) { go(cur + (d > 0 ? 1 : -1)); reset(); }
      }, { passive: true });
    }

    go(0); reset();
  })();

  /* ── 2. OUR TECHNOLOGIES — list reveal; rows don't navigate while editing ── */
  (function () {
    const tl = document.getElementById("technologies");
    if (!tl) return;
    new IntersectionObserver((entries, io) => {
      entries.forEach(e => { if (e.isIntersecting) { tl.classList.add("is-in"); io.disconnect(); } });
    }, { threshold: 0.15 }).observe(tl);
    tl.addEventListener("click", e => {
      if (document.body.classList.contains("edit-mode") && e.target.closest(".tl-row")) e.preventDefault();
    });
  })();

  /* ── 3. KBI ABOUT CAROUSEL ──────────────────────────── */
  (function () {
    const slides = Array.from(document.querySelectorAll(".kbi-carousel-slide"));
    if (!slides.length) return;
    let cur = 0;
    setInterval(() => {
      slides[cur].classList.remove("active");
      cur = (cur + 1) % slides.length;
      slides[cur].classList.add("active");
    }, 4500);
  })();

  /* ── 4. SCROLL-REVEAL ───────────────────────────────── */
  (function () {
    // Generic reveals (small elements — low threshold is fine)
    const ioGeneric = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const t = e.target;
        if (t.classList.contains("reveal-section"))  t.classList.add("is-visible");
        if (t.classList.contains("kbi-intro-card"))  t.classList.add("in-view");
        if (t.classList.contains("info-section") || t.classList.contains("cta-section")) {
          t.style.opacity = "1";
          t.style.transform = "translateY(0)";
        }
        ioGeneric.unobserve(t);
      });
    }, { threshold: 0.12 });

    [
      ...document.querySelectorAll(".reveal-section"),
      document.querySelector(".kbi-intro-card"),
      document.querySelector(".info-section"),
      document.querySelector(".cta-section"),
    ].forEach(el => el && ioGeneric.observe(el));

    // info + cta: set initial hidden state
    [document.querySelector(".info-section"), document.querySelector(".cta-section")].forEach(el => {
      if (el) {
        el.style.opacity = "0";
        el.style.transform = "translateY(28px)";
        el.style.transition = "opacity .7s ease, transform .7s ease";
      }
    });
  })();

  /* ── 5. NUMBER COUNTERS ─────────────────────────────── */
  (function () {
    const els = document.querySelectorAll(".stat-num[data-count]");
    if (!els.length) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target, target = +el.dataset.count, dur = 1500, t0 = performance.now();
        (function tick(now) {
          const p = Math.min((now - t0) / dur, 1);
          el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target).toLocaleString();
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    els.forEach(el => io.observe(el));
  })();

  /* ── 6. PRODUCTS CARDS — one-time entrance via IntersectionObserver ─ */
  (function () {
    const trackWrap = document.getElementById("productsTrackWrap");
    if (!trackWrap) return;
    /* Cards slide in from the right, staggered, exactly once.
       No scroll pinning — page scrolls freely past this section. */
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        trackWrap.classList.add("cards-in-view");
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    io.observe(trackWrap);
  })();

  /* ── 7c. NEWSROOM — stagger the story cards in on scroll ── */
  (() => {
    const kn = document.querySelector(".kn");
    if (!kn) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        kn.classList.add("is-in");
        io.disconnect();
      });
    }, { threshold: 0.15 });
    io.observe(kn.querySelector(".kn-grid") || kn);
  })();

  /* ── 8. BUTTON RIPPLE ───────────────────────────────── */
  document.addEventListener("click", e => {
    const btn = e.target.closest(".cta-btn, .hero-btn, .kbi-intro-link");
    if (!btn) return;
    const r = document.createElement("span");
    const rect = btn.getBoundingClientRect();
    const sz = Math.max(rect.width, rect.height);
    Object.assign(r.style, {
      position: "absolute", borderRadius: "50%", pointerEvents: "none",
      background: "rgba(255,255,255,.22)",
      width: sz + "px", height: sz + "px",
      left: (e.clientX - rect.left - sz / 2) + "px",
      top:  (e.clientY - rect.top  - sz / 2) + "px",
      transform: "scale(0)", animation: "_ripple .6s linear"
    });
    btn.style.overflow = "hidden";
    btn.style.position = btn.style.position || "relative";
    btn.appendChild(r);
    setTimeout(() => r.remove(), 700);
  });

});

/* Ripple keyframe */
if (!document.getElementById("_ks")) {
  const s = document.createElement("style");
  s.id = "_ks";
  s.textContent = "@keyframes _ripple{to{transform:scale(3);opacity:0}}";
  document.head.appendChild(s);
}
