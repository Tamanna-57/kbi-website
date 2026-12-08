/* KBI — Home page about sections (Story, Inside KBI, Journey, Team) | reveal, count-up, smooth anchors */

document.addEventListener("DOMContentLoaded", () => {

  /* ── Generic reveal (sections, cards, etc.) ─────────── */
  const ioGeneric = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in-view");
      ioGeneric.unobserve(e.target);
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });

  document.querySelectorAll(".reveal-au").forEach(el => ioGeneric.observe(el));

  /* ── Team: stagger each member ───────────────────────── */
  const ioTeam = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const members = e.target.querySelectorAll(".au-member");
      members.forEach((m, i) => {
        setTimeout(() => m.classList.add("in-view"), i * 110);
      });
      ioTeam.unobserve(e.target);
    });
  }, { threshold: 0.1 });

  const teamGrid = document.querySelector(".au-team-grid");
  if (teamGrid) ioTeam.observe(teamGrid);

  /* ── Inside KBI grid: arrows draw in, numbers count up,
        some cards cycle between two facts ─────────────────── */
  (() => {
    const kd = document.getElementById("inside-kbi");
    if (!kd) return;
    const isAdmin = !!document.getElementById("adminBar");
    const reduce  = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // arrowheads appear once each line has finished drawing
    kd.querySelectorAll(".kd-arrow").forEach(a => {
      a.addEventListener("transitionend", () => a.classList.add("has-head"), { once: true });
      if (reduce) a.classList.add("has-head");
    });

    function countUp(el) {
      const raw = el.textContent.trim();
      const target = parseFloat(raw.replace(/[^0-9.]/g, ""));
      if (isAdmin || reduce || !isFinite(target)) return;
      const decimals = (raw.split(".")[1] || "").length;
      const dur = 1600, t0 = performance.now();
      const ease = t => 1 - Math.pow(1 - t, 3);
      (function tick(now) {
        const t = Math.min(1, (now - t0) / dur);
        el.textContent = t < 1 ? (target * ease(t)).toFixed(decimals) : raw;
        if (t < 1) requestAnimationFrame(tick);
      })(t0);
    }

    let visible = false, cycleTimer = null;
    const cyclers = [...kd.querySelectorAll(".kd-card[data-cycle]")];
    let turn = 0;
    function cycle() {
      if (!visible || document.hidden || document.body.classList.contains("edit-mode") || !cyclers.length) return;
      const card = cyclers[turn++ % cyclers.length];
      const states = [...card.querySelectorAll(".kd-state")];
      const i = states.findIndex(s => s.classList.contains("is-active"));
      states[i].classList.remove("is-active");
      states[(i + 1) % states.length].classList.add("is-active");
    }

    let counted = false;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        visible = e.isIntersecting;
        if (visible) {
          kd.classList.add("is-in");
          if (!counted) { counted = true; kd.querySelectorAll(".kd-stat__num").forEach(countUp); }
          if (!cycleTimer && !reduce) cycleTimer = setInterval(cycle, 2600);
        }
      });
    }, { threshold: 0.25 });
    io.observe(kd.querySelector(".kd-grid"));
  })();

  /* ── Smooth anchor scrolling ─────────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", e => {
      const id = link.getAttribute("href").slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

});
