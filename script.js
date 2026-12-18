/* =========================================================
   Mritunjaya Pancholi · Portfolio interactions
   Vanilla JS, no dependencies, so it runs anywhere (GitHub Pages ready)
   ========================================================= */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;

  document.body.classList.add("is-loading");

  /* ---------- Hero title: split into characters ---------- */
  const title = $(".hero__title");
  let charIndex = 0;
  $$(".split", title).forEach((el) => {
    if (el.classList.contains("split--italic")) {
      // Keep the gradient-clipped word intact; animate it as one unit.
      el.classList.add("char");
      el.style.setProperty("--i", charIndex + 4);
      return;
    }
    const text = el.textContent;
    el.textContent = "";
    [...text].forEach((ch) => {
      const span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;
      span.style.setProperty("--i", charIndex++);
      el.appendChild(span);
    });
  });

  /* ---------- About statement: wrap words ---------- */
  const statement = $("[data-words]");
  if (statement) {
    const words = statement.textContent.trim().split(/\s+/);
    statement.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(" ");
  }

  /* ---------- Dynamic dates ---------- */
  $("#year").textContent = new Date().getFullYear();
  $$("[data-start]").forEach((el) => {
    const [y, m] = el.dataset.start.split("-").map(Number);
    const now = new Date();
    // LinkedIn-style inclusive month count
    let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) + 1;
    const yrs = Math.floor(months / 12), mos = months % 12;
    const parts = [];
    if (yrs) parts.push(`${yrs} yr${yrs > 1 ? "s" : ""}`);
    if (mos) parts.push(`${mos} mo${mos > 1 ? "s" : ""}`);
    el.textContent = `${el.textContent} · ${parts.join(" ")}`;
  });

  /* ---------- Preloader → start hero ---------- */
  const startHero = () => {
    $(".preloader").classList.add("is-done");
    document.body.classList.remove("is-loading");
    title.classList.add("is-in");
    $$(".hero .reveal").forEach((el) => el.classList.add("is-in"));
  };
  window.addEventListener("load", () => setTimeout(startHero, reduceMotion ? 0 : 900));
  setTimeout(startHero, 3500); // safety net if an asset hangs

  /* ---------- Reveal on scroll ---------- */
  $$(".reveal").forEach((el) => {
    if (el.dataset.delay) el.style.setProperty("--d", `${el.dataset.delay}ms`);
  });
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
  );
  $$(".reveal").forEach((el) => {
    if (!el.closest(".hero")) io.observe(el);
  });

  /* ---------- Count-up numbers ---------- */
  const countIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const to = +el.dataset.to;
        const dur = reduceMotion ? 0 : 1600;
        const delay = el.closest(".hero") ? 1300 : 200;
        setTimeout(() => {
          const t0 = performance.now();
          const tick = (t) => {
            const p = dur ? Math.min((t - t0) / dur, 1) : 1;
            const eased = 1 - Math.pow(1 - p, 4);
            el.textContent = Math.round(eased * to);
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }, delay);
        countIO.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  $$(".count").forEach((el) => countIO.observe(el));

  /* ---------- Scroll-driven effects (one rAF loop) ---------- */
  const nav = $("#nav");
  const progress = $(".scroll-progress");
  const wordEls = statement ? $$(".w", statement) : [];
  const timeline = $(".timeline");
  const tlFill = $(".timeline__fill");
  const tlItems = $$(".tl");
  const parallaxEls = $$("[data-parallax]");
  const sections = $$("main section[id]");
  const navLinks = $$(".nav__links a");
  let lastY = scrollY;
  let ticking = false;

  const onScroll = () => {
    const y = scrollY;
    const vh = innerHeight;
    const docH = document.documentElement.scrollHeight - vh;

    progress.style.setProperty("--progress", docH > 0 ? y / docH : 0);

    // Nav: glass after hero starts, hide on scroll down, show on scroll up
    nav.classList.toggle("is-scrolled", y > 40);
    const menuOpen = $(".mobile-menu").classList.contains("is-open");
    nav.classList.toggle("is-hidden", !menuOpen && y > 600 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove("is-hidden");
    lastY = y;

    // About: words light up as the paragraph scrolls through the viewport
    if (wordEls.length) {
      const r = statement.getBoundingClientRect();
      const start = vh * 0.85, end = vh * 0.3;
      const p = Math.min(Math.max((start - r.top) / (start - end + r.height * 0.6), 0), 1);
      const lit = p * wordEls.length;
      wordEls.forEach((w, i) => w.style.setProperty("--lit", Math.min(Math.max(lit - i, 0), 1)));
    }

    // Timeline rail fill + active nodes
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const anchor = vh * 0.55;
      const p = Math.min(Math.max((anchor - r.top) / r.height, 0), 1);
      tlFill.style.setProperty("--tl", p);
      tlItems.forEach((item) => {
        const nodeTop = item.getBoundingClientRect().top + 40;
        item.classList.toggle("is-active", nodeTop < anchor);
      });
    }

    // Parallax
    if (!reduceMotion) {
      parallaxEls.forEach((el) => {
        const k = +el.dataset.parallax;
        el.style.transform = `translate3d(0, ${y * k}px, 0)`;
      });
    }

    // Active nav link
    let current = "";
    sections.forEach((s) => {
      if (s.getBoundingClientRect().top < vh * 0.4) current = s.id;
    });
    navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${current}`));

    ticking = false;
  };
  addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Mobile menu ---------- */
  const burger = $(".nav__burger");
  const menu = $(".mobile-menu");
  const toggleMenu = (open) => {
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("is-open", open);
    menu.setAttribute("aria-hidden", !open);
    document.body.style.overflow = open ? "hidden" : "";
    nav.classList.remove("is-hidden");
  };
  burger.addEventListener("click", () => toggleMenu(burger.getAttribute("aria-expanded") !== "true"));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => toggleMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("is-open")) toggleMenu(false); });

  /* ---------- Pointer effects (desktop only) ---------- */
  if (finePointer && !reduceMotion) {
    // Magnetic buttons
    $$(".magnetic").forEach((el) => {
      const strength = 0.3;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });

    // Custom cursor with eased ring
    const cursor = $(".cursor");
    let mx = -100, my = -100, rx = -100, ry = -100;
    addEventListener("pointermove", (e) => {
      mx = e.clientX; my = e.clientY;
      cursor.style.setProperty("--x", `${mx}px`);
      cursor.style.setProperty("--y", `${my}px`);
    }, { passive: true });
    const loop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      cursor.style.setProperty("--rx", `${rx}px`);
      cursor.style.setProperty("--ry", `${ry}px`);
      requestAnimationFrame(loop);
    };
    loop();
    const hoverables = "a, button, summary";
    document.addEventListener("pointerover", (e) => cursor.classList.toggle("is-hover", !!e.target.closest(hoverables)));
    addEventListener("pointerdown", () => cursor.classList.add("is-down"));
    addEventListener("pointerup", () => cursor.classList.remove("is-down"));
    document.addEventListener("pointerleave", () => { mx = my = -100; });
  }

  /* ---------- Lightbox ---------- */
  const lb = $("#lightbox");
  const lbImg = $("img", lb);
  const lbCap = $("figcaption", lb);
  $$("[data-lightbox]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lbImg.src = btn.dataset.lightbox;
      lbImg.alt = $("img", btn).alt;
      lbCap.textContent = btn.dataset.caption || "";
      lb.showModal();
    });
  });
  $(".lightbox__close").addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });

  /* ---------- Copy email ---------- */
  $$("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.classList.add("is-copied");
        btn.setAttribute("aria-label", "Copied!");
        setTimeout(() => {
          btn.classList.remove("is-copied");
          btn.setAttribute("aria-label", "Copy email address");
        }, 1800);
      } catch { location.href = `mailto:${btn.dataset.copy}`; }
    });
  });
})();
