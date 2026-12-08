/* KBI — home page revamp: hero video, product index, journey timeline. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const editing = () => document.body.classList.contains("edit-mode");

  /* ── HERO: headline rises in on load; frame insets as it scrolls away;
        pause / play for the background video ─────────────────────── */
  const hero = document.getElementById("hero");
  if (hero) {
    requestAnimationFrame(() => hero.classList.add("is-in"));
    const video = document.getElementById("heroVideo");
    const btn = document.getElementById("heroPause");
    if (video && reduce) { video.removeAttribute("autoplay"); video.pause(); }
    function syncBtn() {
      const paused = video.paused;
      btn.setAttribute("aria-pressed", paused ? "true" : "false");
      btn.querySelector("span").textContent = paused ? "Play" : "Pause";
    }
    if (video && btn) {
      btn.addEventListener("click", () => { video.paused ? video.play() : video.pause(); });
      video.addEventListener("play", syncBtn); video.addEventListener("pause", syncBtn);
      syncBtn();
    }
    let manual = false;   // the visitor pressed pause: don't auto-resume
    if (btn) btn.addEventListener("click", () => { manual = video.paused; });
    let t = false;
    const onScroll = () => {
      t = false;
      const p = (innerWidth <= 900 || reduce) ? 0 : Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * .9)));
      hero.style.setProperty("--p", p.toFixed(3));
      // stop decoding the video while it is scrolled out of view
      if (video && !reduce) {
        const gone = hero.getBoundingClientRect().bottom < 0;
        if (gone && !video.paused) video.pause();
        else if (!gone && video.paused && !manual) video.play().catch(() => {});
      }
    };
    addEventListener("scroll", () => { if (!t) { t = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }

  /* ── PRODUCTS: hovering / focusing a row swaps the plate;
        filter chips hide rows by sector ───────────────────────────── */
  const pi = document.getElementById("our-products");
  if (pi) {
    const items = [...pi.querySelectorAll(".pi__item")];
    const shots = [...pi.querySelectorAll(".pi__shot")];
    const caps = [...pi.querySelectorAll(".pi__cap")];
    const no = document.getElementById("piNo"), code = document.getElementById("piCode"), ghost = document.getElementById("piGhost");
    const ids = items.map(li => (li.querySelector(".pi__row").getAttribute("href") || ""));
    items.forEach((li, n) => li.style.setProperty("--n", n));
    let cur = 0;
    function show(i) {
      if (i === cur || i < 0) return;
      items[cur] && items[cur].classList.remove("is-active");
      const prev = shots[cur];
      if (prev) { prev.classList.remove("is-on"); prev.classList.add("is-leaving"); setTimeout(() => prev.classList.remove("is-leaving"), 900); }
      caps[cur] && caps[cur].classList.remove("is-on");
      cur = i;
      items[i].classList.add("is-active");
      shots[i] && shots[i].classList.add("is-on");
      caps[i] && caps[i].classList.add("is-on");
      const num = String(i + 1).padStart(2, "0");
      if (no) no.textContent = num;
      if (code) code.textContent = (items[i].querySelector(".pi__cat").textContent || "").trim();
      if (ghost) { ghost.classList.add("is-swap"); clearTimeout(ghost._t); ghost._t = setTimeout(() => { ghost.textContent = num; ghost.classList.remove("is-swap"); }, 220); }
    }
    items.forEach((li, i) => {
      li.addEventListener("mouseenter", () => show(i));
      li.querySelector(".pi__row").addEventListener("focus", () => show(i));
    });

    pi.querySelectorAll(".pi__chip").forEach(chip => chip.addEventListener("click", () => {
      pi.querySelectorAll(".pi__chip").forEach(c => c.classList.toggle("is-on", c === chip));
      const f = chip.dataset.filter;
      let first = -1;
      items.forEach((li, i) => {
        const ok = f === "all" || (li.dataset.cats || "").split(",").map(s => s.trim()).includes(f);
        li.classList.toggle("is-hidden", !ok);
        li.style.animation = "none"; void li.offsetWidth; li.style.animation = "";
        if (ok && first < 0) first = i;
      });
      if (first >= 0 && first !== cur) show(first);
    }));
  }

  /* ── JOURNEY: pin the section and move the milestones sideways as
        the page scrolls; the rail fills and the big year ticks over ── */
  const jr = document.getElementById("journey");
  if (jr) {
    const track = document.getElementById("jrTrack");
    const ms = [...jr.querySelectorAll(".jr__m")];
    const ticks = [...jr.querySelectorAll(".jr__ticks li")];
    const yearEl = document.getElementById("jrYear"), idxEl = document.getElementById("jrIdx");
    let dist = 0, active = -1, ticking = false;

    function isStatic() { return innerWidth <= 900 || reduce || editing(); }
    function layout() {
      if (isStatic()) {
        jr.classList.add("is-static"); jr.style.height = ""; track.style.removeProperty("--jr-x");
        ms.forEach(m => m.classList.add("is-on"));
        return;
      }
      jr.classList.remove("is-static");
      const vp = jr.querySelector(".jr__viewport");
      dist = Math.max(0, track.scrollWidth - jr.clientWidth);
      jr.style.height = (innerHeight + dist) + "px";
      ms.forEach(m => m.classList.remove("is-on"));
      active = -1;
      update();
    }
    function update() {
      ticking = false;
      if (jr.classList.contains("is-static")) return;
      const r = jr.getBoundingClientRect();
      jr.style.setProperty("--jr-in", Math.min(1, Math.max(0, 1 - r.top / innerHeight)).toFixed(3));
      const total = jr.offsetHeight - innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      track.style.setProperty("--jr-x", (-p * dist).toFixed(1) + "px");
      jr.style.setProperty("--jr-p", p.toFixed(4));
      const i = Math.min(ms.length - 1, Math.round(p * (ms.length - 1)));
      if (i !== active) {
        active = i;
        ms.forEach((m, k) => m.classList.toggle("is-on", k === i));
        ticks.forEach((t, k) => t.classList.toggle("is-past", k <= i));
        if (yearEl) yearEl.textContent = ms[i].dataset.year;
        if (idxEl) idxEl.textContent = String(i + 1).padStart(2, "0");
      }
    }
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", layout);
    addEventListener("load", layout);
    // admin toggling edit mode switches between pinned and static layouts
    new MutationObserver(layout).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    layout();
  }

  /* ── CONTACT: quick enquiry → /submit-contact ─────────────────── */
  const form = document.getElementById("homeEnquiry");
  if (form) {
    const card = form.closest(".ct__card");
    const done = card.querySelector(".ct__done");
    const status = form.querySelector(".ct__status");
    const btn = form.querySelector("button[type=submit]");
    const label = btn.firstChild.textContent;
    form.querySelectorAll("input, textarea").forEach(f => f.addEventListener("input", () => f.closest(".ct__field") && f.closest(".ct__field").classList.remove("is-bad")));
    form.addEventListener("submit", async e => {
      e.preventDefault();
      let bad = null;
      form.querySelectorAll("[required]").forEach(f => {
        const ok = f.value.trim() && (f.type !== "email" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value.trim()));
        f.closest(".ct__field").classList.toggle("is-bad", !ok);
        if (!ok && !bad) bad = f;
      });
      if (bad) { status.textContent = "Please fill in the highlighted fields."; bad.focus(); return; }
      const v = n => (form.elements[n] && form.elements[n].value || "").trim();
      const need = (form.querySelector("input[name=need]:checked") || {}).value || "";
      btn.disabled = true; btn.firstChild.textContent = "Sending… "; status.textContent = "";
      try {
        const res = await fetch("/submit-contact", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ firstName: v("name"), lastName: "", email: v("email"), phone: v("phone"), company: v("company"),
                                 subject: "Website enquiry — " + need, message: v("message") })
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.success) throw new Error(out.message || "failed");
        form.hidden = true; done.hidden = false; form.reset();
      } catch (err) {
        status.innerHTML = 'Couldn’t send just now. Please email <a href="mailto:info@khandelwalbusar.com" style="color:inherit">info@khandelwalbusar.com</a>.';
      } finally {
        btn.disabled = false; btn.firstChild.textContent = label;
      }
    });
    card.querySelector("[data-ct-again]").addEventListener("click", () => { done.hidden = true; form.hidden = false; form.querySelector("input[name=name]").focus(); });
  }
})();
