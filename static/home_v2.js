/* KBI — home page: hero video, product index, journey odometer, team panels, enquiry form. */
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

  /* ── JOURNEY: one milestone at a time. The ruler tab's bar fills over
        --jr-dur and its animationend advances to the next; the odometer
        digits roll to the new year. Autoplay pauses on hover, on focus,
        off-screen, in admin edit mode and for reduced motion. ───────── */
  const jr = document.getElementById("journey");
  if (jr) {
    const tabs = [...jr.querySelectorAll(".jr__tab")];
    const panels = [...jr.querySelectorAll(".jr__panel")];
    const logos = [...jr.querySelectorAll(".jr__logo")];
    const digits = [...jr.querySelectorAll(".jr__digit")];
    const idx = document.getElementById("jrIdx");
    const ruler = jr.querySelector(".jr__ruler");
    const pad = n => String(n).padStart(2, "0");
    let cur = 0, inView = false, hovering = false, focused = false;

    // ruler labels follow the (admin-editable) milestone titles
    const label = i => { const h = panels[i] && panels[i].querySelector(".jr__title"); if (h) tabs[i].querySelector(".jr__t").textContent = h.textContent.trim(); };
    tabs.forEach((_, i) => label(i));
    panels.forEach((p, i) => p.addEventListener("input", () => label(i)));

    function restartBar(i) {
      const b = tabs[i].querySelector(".jr__bar b");
      b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
    }
    function go(i, focus) {
      i = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === i;
        t.classList.toggle("is-on", on);
        t.classList.toggle("is-past", k < i);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        panels[k].classList.toggle("is-on", on);
        logos[k] && logos[k].classList.toggle("is-on", on);
      });
      const y = tabs[i].dataset.year || "";
      digits.forEach((d, k) => d.style.setProperty("--v", y[k] || 0));
      if (idx) idx.textContent = pad(i + 1);
      restartBar(i);
      if (focus) tabs[i].focus({ preventScroll: true });
      // phones: keep the active year visible in the sideways ruler
      if (ruler.scrollWidth > ruler.clientWidth + 2) {
        const li = tabs[i].parentElement;
        ruler.scrollTo({ left: li.offsetLeft - (ruler.clientWidth - li.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
      }
      cur = i;
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => go(i));
      t.querySelector(".jr__bar b").addEventListener("animationend", () => { if (i === cur) go(cur + 1); });
    });
    ruler.addEventListener("keydown", e => {
      const k = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); go(k, true);
    });
    jr.querySelector("[data-jr-prev]").addEventListener("click", () => go(cur - 1));
    jr.querySelector("[data-jr-next]").addEventListener("click", () => go(cur + 1));

    function sync() {
      jr.classList.toggle("is-auto", !reduce && !editing());
      jr.classList.toggle("is-paused", !inView || hovering || focused);
    }
    new IntersectionObserver(([en]) => { inView = en.isIntersecting; sync(); }, { threshold: 0.35 }).observe(jr);
    [jr.querySelector(".jr__stage"), ruler].forEach(el => {
      el.addEventListener("mouseenter", () => { hovering = true; sync(); });
      el.addEventListener("mouseleave", () => { hovering = false; sync(); });
    });
    jr.addEventListener("focusin", () => { focused = true; sync(); });
    jr.addEventListener("focusout", e => { if (!jr.contains(e.relatedTarget)) { focused = false; sync(); } });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    sync();
  }

  /* ── TEAM: the hovered / focused portrait panel widens ─────────── */
  const tmList = document.getElementById("tmList");
  if (tmList) {
    const open = p => {
      if (editing() || innerWidth <= 900 || p.classList.contains("is-open")) return;
      tmList.querySelectorAll(".tm__p.is-open").forEach(o => o.classList.remove("is-open"));
      p.classList.add("is-open");
    };
    // delegated, so panels the admin adds later work too
    tmList.addEventListener("mouseover", e => { const p = e.target.closest(".tm__p"); if (p) open(p); });
    tmList.addEventListener("focusin", e => { const p = e.target.closest(".tm__p"); if (p) open(p); });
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
