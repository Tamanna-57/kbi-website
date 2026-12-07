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

  /* ── 2. OUR TECHNOLOGIES — hover-driven section ─────── */
  (function () {
    const bgSlides  = Array.from(document.querySelectorAll(".tech-bg-slide"));
    const navItems  = Array.from(document.querySelectorAll(".tech-nav-item"));
    const titleEl   = document.getElementById("techTitle");
    const descEl    = document.getElementById("techDesc");
    const linkEl    = document.getElementById("techLink");
    const panel     = document.getElementById("techContentPanel");
    if (!bgSlides.length || !navItems.length) return;

    const techs = [
      {
        title: "Tooling",
        desc:  "Our tooling department creates precision dies, jigs, and fixtures using advanced CNC machines and skilled craftsmen. We manufacture custom tooling solutions for in-house component manufacturing across automotive and industrial sectors.",
        href:  "/processes"
      },
      {
        title: "Machining",
        desc:  "Our machining division specialises in precision turning, milling, and drilling operations. We produce high-quality components for automotive, agricultural, and industrial machinery with tight dimensional tolerances.",
        href:  "/processes"
      },
      {
        title: "Press Operations",
        desc:  "Our press shop is equipped with presses from 20T to 600T for stamping, forming, and deep drawing operations. We handle both high-volume production runs and prototype development with equal precision.",
        href:  "/processes"
      },
      {
        title: "Welding",
        desc:  "State-of-the-art MIG, TIG, and spot welding capabilities backed by skilled welders and weld fixture tooling. Every joint is visually and dimensionally verified before dispatch.",
        href:  "/processes"
      },
      {
        title: "Cutting",
        desc:  "Precision shearing, blanking, and flame-cutting operations delivering accurate profiles and blanks. Tight tolerances are maintained across high-volume production runs for automotive and infrastructure sectors.",
        href:  "/processes"
      },
      {
        title: "Fabrication & Assembly",
        desc:  "Complete fabrication and sub-assembly capabilities including galvanizing, surface treatment, and packaging — delivering ready-to-fit components directly to OEM assembly lines.",
        href:  "/processes"
      }
    ];

    let activeTech = 0;
    let transitioning = false;

    function activate(i) {
      if (i === activeTech || transitioning) return;
      transitioning = true;

      // Crossfade background
      bgSlides[activeTech].classList.remove("active");
      bgSlides[i]?.classList.add("active");

      // Highlight nav
      navItems.forEach((el, j) => el.classList.toggle("active", j === i));

      // Fade content out
      if (panel) panel.classList.remove("content-ready");

      setTimeout(() => {
        if (titleEl) titleEl.textContent = techs[i].title;
        if (descEl)  descEl.textContent  = techs[i].desc;
        if (linkEl)  linkEl.href         = techs[i].href;
        activeTech = i;
        // Fade content in
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (panel) panel.classList.add("content-ready");
          transitioning = false;
        }));
      }, 240);
    }

    navItems.forEach((item, i) => {
      item.addEventListener("mouseenter", () => activate(i));
      item.addEventListener("click",      () => activate(i));
      item.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(i); }
      });
    });

    // Init first item
    navItems[0]?.classList.add("active");
    bgSlides[0]?.classList.add("active");
    if (panel) panel.classList.add("content-ready");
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

    // Tech section gets its own observer with a higher threshold so the
    // left/right slide animation fires when the section is well into view
    // (≈ 32 % of 90 vh = ~29 vh visible), not at the very first pixel.
    const ioTech = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in-view");
        ioTech.unobserve(e.target);
      });
    }, { threshold: 0.32 });

    const techSection = document.querySelector(".tech-section");
    if (techSection) ioTech.observe(techSection);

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

  /* ── 7b. WE CARE — "Our Approach" list ─────────────────
     Active item turns dark and its progress line fills; when full
     the next item takes over. Hover / focus selects an item.
     Image card crossfades to match.                              */
  (() => {
    const section = document.getElementById("weCare");
    if (!section) return;
    const items  = [...section.querySelectorAll(".we-care-item")];
    const slides = [...section.querySelectorAll(".we-care-slide")];
    if (!items.length) return;

    const DURATION = 5000;   // ms per item (matches CSS --wc-dur)
    section.style.setProperty("--wc-dur", DURATION + "ms");
    let current = 0, timer = null, hovering = false, visible = false;

    const editing = () => document.body.classList.contains("edit-mode");

    function activate(i) {
      current = (i + items.length) % items.length;
      items.forEach((el, k) => {
        if (k === current) {
          // snap the line back to 0, then let it fill again
          const bar = el.querySelector(".we-care-progress");
          el.classList.remove("is-active");
          if (bar) { bar.style.transition = "none"; bar.style.transform = "scaleX(0)"; void bar.offsetWidth; bar.style.transition = ""; bar.style.transform = ""; }
          el.classList.add("is-active");
        } else {
          el.classList.remove("is-active");
        }
      });
      items.forEach((el, k) => el.setAttribute("aria-expanded", k === current ? "true" : "false"));
      slides.forEach((el, k) => el.classList.toggle("is-active", k === current));
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      if (!visible) return;
      timer = setTimeout(() => {
        if (hovering || editing()) { schedule(); return; }
        activate(current + 1);
      }, DURATION);
    }

    // Opening an item changes row heights, so the list moves under a still
    // pointer. Only switch on real pointer movement, and hold briefly while
    // the open/close animation runs, so items don't flicker back and forth.
    let lockUntil = 0;
    const select = (i) => {
      if (i === current) return;
      lockUntil = performance.now() + 650;
      activate(i);
    };
    items.forEach((el, i) => {
      el.addEventListener("pointermove", (ev) => {
        if (ev.pointerType !== "mouse") return;
        if (!ev.movementX && !ev.movementY) return;
        if (performance.now() < lockUntil) return;
        select(i);
      });
      el.addEventListener("click",   () => select(i));          // tap / click: select only, no navigation
      el.addEventListener("focus",   () => select(i));
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(i); }
      });
    });
    const list = section.querySelector(".we-care-list");
    list.addEventListener("mouseenter", () => { hovering = true; });
    list.addEventListener("mouseleave", () => { hovering = false; });

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          section.classList.add("is-in");
          if (!visible) { visible = true; activate(current); }
        } else if (visible) {
          visible = false; clearTimeout(timer);
        }
      });
    }, { threshold: 0.3 });
    io.observe(section);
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
    const btn = e.target.closest(".cta-btn, .hero-btn, .kbi-intro-link, .tech-read-more");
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
