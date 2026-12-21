/* =========================================================
   Mritunjaya Pancholi · Portfolio interactions
   Vanilla JS, no dependencies, so it runs anywhere (GitHub Pages ready).
   v2 adds a 3D layer: canvas dot terrain, depth portrait, tilt cards,
   prism text rotator, 3D word reveals and a scroll-velocity marquee.
   Everything motion-heavy is skipped under prefers-reduced-motion.
   ========================================================= */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;

  document.body.classList.add("is-loading");

  /* ---------- v5 · Day / night theme ----------
     The <head> script already applied the saved or OS theme before paint.
     Here: the switch, persistence, following the OS until the user chooses,
     and a circular View Transition reveal from the switch (instant under reduced motion). */
  const root = document.documentElement;
  const themeMeta = $('meta[name="theme-color"]');
  const themeBtn = $(".theme-toggle");
  const osDark = matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = () => { try { return localStorage.getItem("theme"); } catch (e) { return null; } };
  const applyTheme = (t) => {
    root.setAttribute("data-theme", t);
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? "#121212" : "#F7F3EC");
    if (themeBtn) {
      themeBtn.setAttribute("aria-checked", String(t === "dark"));
      themeBtn.title = t === "dark" ? "Switch to day mode" : "Switch to night mode";
    }
    dispatchEvent(new CustomEvent("themechange", { detail: t }));
  };
  applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  osDark.addEventListener("change", (e) => {
    const s = savedTheme();
    if (s !== "light" && s !== "dark") applyTheme(e.matches ? "dark" : "light");
  });
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (e) {}
      if (reduceMotion || !document.startViewTransition) { applyTheme(next); return; }
      const r = themeBtn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(() => applyTheme(next)).ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 650, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(() => {});
    });
  }

  /* ---------- Hero title: split into characters (skipped when the Solar Index replaces the hero) ---------- */
  const title = $(".hero__title");
  let charIndex = 0;
  if (title) $$(".split", title).forEach((el) => {
    if (el.classList.contains("split--italic")) {
      // Keep the coloured word intact; animate it as one unit.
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
  // Letters hop in 3D when the pointer brushes over them
  if (!reduceMotion && title) {
    $$(".char", title).forEach((c) => {
      c.addEventListener("pointerenter", () => {
        if (!title.classList.contains("is-settled")) return;
        c.classList.remove("pop");
        void c.offsetWidth;
        c.classList.add("pop");
      });
      c.addEventListener("animationend", () => c.classList.remove("pop"));
    });
  }

  /* ---------- Section headings: split into words for 3D flip-up ---------- */
  const splitWords = (root) => {
    let wi = 0;
    const makeWord = (content) => {
      const outer = document.createElement("span");
      outer.className = "word";
      const inner = document.createElement("span");
      inner.className = "word__in";
      inner.style.setProperty("--wi", wi++);
      inner.append(content);
      outer.append(inner);
      return outer;
    };
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            frag.append(/^\s+$/.test(part) ? " " : makeWord(part));
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          if (child.classList.contains("big-num")) {
            const w = makeWord("");
            child.replaceWith(w);
            w.firstChild.append(child);
          } else walk(child);
        }
      });
    };
    walk(root);
    root.classList.add("split-title");
  };
  $$(".section-title, .contact__title").forEach(splitWords);

  /* ---------- About statement: wrap words ---------- */
  const statement = $("[data-words]");
  if (statement) {
    const words = statement.textContent.trim().split(/\s+/);
    statement.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(" ");
  }

  /* ---------- Text-roll labels (nav links + buttons) ---------- */
  const addRoll = (el) => {
    const text = el.textContent.trim();
    el.textContent = "";
    const roll = document.createElement("span");
    roll.className = "roll";
    roll.dataset.text = text;
    roll.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.textContent = text;
    roll.append(inner);
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = text;
    el.append(roll, sr);
  };
  if (!reduceMotion) {
    $$(".nav__links a, .nav__cta").forEach(addRoll);
    $$(".hero__actions .btn > span").forEach(addRoll);
  }

  /* ---------- Email: per-letter spans for the hover wave ---------- */
  const mail = $(".mail-link");
  if (mail && !reduceMotion) {
    const t = mail.textContent;
    mail.innerHTML = [...t].map((ch, i) => `<span class="mc" aria-hidden="true" style="--i:${i}">${ch}</span>`).join("");
  }

  /* ---------- Dynamic dates ---------- */
  $("#year").textContent = new Date().getFullYear();
  $$("[data-start]").forEach((el) => {
    const [y, m] = el.dataset.start.split("-").map(Number);
    const now = new Date();
    // LinkedIn-style inclusive month count
    const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) + 1;
    const yrs = Math.floor(months / 12), mos = months % 12;
    const parts = [];
    if (yrs) parts.push(`${yrs} yr${yrs > 1 ? "s" : ""}`);
    if (mos) parts.push(`${mos} mo${mos > 1 ? "s" : ""}`);
    el.textContent = `${el.textContent} · ${parts.join(" ")}`;
  });

  /* ---------- Preloader → start hero ---------- */
  let heroStarted = false;
  const startHero = () => {
    if (heroStarted) return;
    heroStarted = true;
    $(".preloader").classList.add("is-done");
    document.body.classList.remove("is-loading");
    if (title) title.classList.add("is-in");
    $$(".hero .reveal").forEach((el) => el.classList.add("is-in"));
    if (title) setTimeout(() => title.classList.add("is-settled"), 2200);
  };
  window.addEventListener("load", () => setTimeout(startHero, reduceMotion ? 0 : 900));
  setTimeout(startHero, 3500); // safety net if an asset hangs

  /* ---------- Label scramble (decodes like a terminal) ---------- */
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/_#*+";
  const scramble = (el) => {
    const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (!node || reduceMotion) return;
    const final = node.textContent;
    const total = 22;
    let frame = 0;
    const tick = () => {
      const revealCount = Math.floor((frame / total) * final.length);
      node.textContent = [...final].map((ch, i) =>
        i < revealCount || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]
      ).join("");
      if (++frame <= total) setTimeout(tick, 32);
      else node.textContent = final;
    };
    tick();
  };

  /* ---------- Reveal on scroll ---------- */
  $$(".reveal").forEach((el) => {
    if (el.dataset.delay) el.style.setProperty("--d", `${el.dataset.delay}ms`);
  });
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          if (e.target.classList.contains("section-label")) scramble(e.target);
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

  /* ---------- Prism rotator ---------- */
  const prism = $(".prism__inner");
  if (prism && !reduceMotion) {
    let step = 0;
    setInterval(() => {
      if (document.hidden) return;
      step++;
      prism.style.setProperty("--r", `${step * 90}deg`);
    }, 2600);
  }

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
  const win = $(".window");
  const heroVisual = $(".hero__visual");
  const scrollTimeline = window.CSS && CSS.supports("animation-timeline: view()");
  let lastY = scrollY;
  let velocity = 0;
  let ticking = false;

  const onScroll = () => {
    const y = scrollY;
    const vh = innerHeight;
    const docH = document.documentElement.scrollHeight - vh;

    velocity = y - lastY;
    progress.style.setProperty("--progress", docH > 0 ? y / docH : 0);

    // Nav: glass after hero starts, hide on scroll down, show on scroll up
    nav.classList.toggle("is-scrolled", y > 40);
    const menuOpen = $(".mobile-menu").classList.contains("is-open");
    nav.classList.toggle("is-hidden", !menuOpen && y > 600 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove("is-hidden");
    lastY = y;

    // About: words light up and rise as the paragraph scrolls through
    if (wordEls.length) {
      const r = statement.getBoundingClientRect();
      const start = vh * 0.85, end = vh * 0.3;
      const p = clamp((start - r.top) / (start - end + r.height * 0.6), 0, 1);
      const lit = p * wordEls.length;
      wordEls.forEach((w, i) => w.style.setProperty("--lit", clamp(lit - i, 0, 1)));
    }

    // Timeline rail fill + active nodes
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const anchor = vh * 0.55;
      tlFill.style.setProperty("--tl", clamp((anchor - r.top) / r.height, 0, 1));
      tlItems.forEach((item) => {
        item.classList.toggle("is-active", item.getBoundingClientRect().top + 40 < anchor);
      });
    }

    if (!reduceMotion) {
      // Journey unfold fallback for browsers without CSS scroll-driven animations
      if (!scrollTimeline) {
        tlItems.forEach((item) => {
          const r = item.getBoundingClientRect();
          const p = clamp((vh - r.top) / (vh * 0.55), 0, 1);
          item.style.setProperty("--tlx", `${((1 - p) * 42).toFixed(2)}deg`);
        });
      }
      // Parallax (uses `translate` so the 3D tilt can own `transform`)
      parallaxEls.forEach((el) => {
        el.style.translate = `0 ${y * +el.dataset.parallax}px`;
      });
      // Stickers drift at their own rate (each reads --sy × its --k)
      if (heroVisual && y < vh * 1.2) heroVisual.style.setProperty("--sy", y.toFixed(1));
      // Tools window tips back to flat as it enters the viewport
      if (win) {
        const r = win.getBoundingClientRect();
        const p = clamp((vh - r.top) / (vh * 0.75), 0, 1);
        const e = 1 - Math.pow(1 - p, 3);
        win.style.setProperty("--wr", `${(1 - e) * 24}deg`);
        win.style.setProperty("--ws", (0.9 + e * 0.1).toFixed(4));
      }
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

  /* ---------- Velocity marquee: speeds up and follows scroll direction ---------- */
  if (!reduceMotion) {
    document.documentElement.classList.add("js-marquee");
    const tracks = $$(".marquee__track").map((el) => ({
      el,
      dir: +el.dataset.dir || -1,
      x: 0,
      w: 0,
      hover: false,
    }));
    const measure = () => tracks.forEach((t) => {
      t.w = t.el.scrollWidth / 2;
      if (t.dir > 0 && t.x === 0) t.x = -t.w;
    });
    measure();
    addEventListener("resize", measure);
    tracks.forEach((t) => {
      t.el.addEventListener("pointerenter", () => { t.hover = true; });
      t.el.addEventListener("pointerleave", () => { t.hover = false; });
    });
    let visible = true, smoothV = 0, sign = 1;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($(".ribbons"));
    const run = () => {
      if (visible) {
        smoothV = lerp(smoothV, velocity, 0.08);
        velocity *= 0.9;
        if (Math.abs(smoothV) > 0.5) sign = smoothV > 0 ? 1 : -1;
        const boost = Math.min(Math.abs(smoothV) * 0.35, 14);
        tracks.forEach((t) => {
          if (!t.w) return;
          const speed = (t.hover ? 0 : 0.55) + boost;
          t.x += t.dir * speed * sign;
          if (t.x <= -t.w) t.x += t.w;
          if (t.x > 0) t.x -= t.w;
          t.el.style.transform = `translate3d(${t.x}px,0,0)`;
        });
      }
      requestAnimationFrame(run);
    };
    run();
  }

  /* ---------- Hero 3D: dot terrain + depth portrait ---------- */
  const hero = $(".hero");
  const canvas = $(".hero__canvas");
  const portrait = $(".portrait");
  if (canvas && !reduceMotion) {
    const ctx = canvas.getContext("2d");
    const small = innerWidth < 760;
    const COLS = small ? 38 : 72, ROWS = small ? 20 : 30;
    const SPAN_X = 26, Z_NEAR = 1.3, SPAN_Z = 15, CAM_H = 1.5;
    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener("resize", resize);

    // pointer, normalised to -0.5..0.5 across the viewport, eased
    let px = 0, py = 0, tpx = 0, tpy = 0, pointerSeen = false;
    hero.addEventListener("pointermove", (e) => {
      tpx = e.clientX / innerWidth - 0.5;
      tpy = e.clientY / innerHeight - 0.5;
      pointerSeen = true;
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { tpx = 0; tpy = 0; });

    let heroVisible = true;
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);
    document.documentElement.classList.add("has-terrain");

    // Dot colours come from the active theme (--dot-rgb / --hi-rgb), refreshed on switch
    let dotRGB = "17,17,17", hiRGB = "138,16,38";
    const readTerrainColours = () => {
      const cs = getComputedStyle(root);
      dotRGB = cs.getPropertyValue("--dot-rgb").trim() || dotRGB;
      hiRGB = cs.getPropertyValue("--hi-rgb").trim() || hiRGB;
    };
    readTerrainColours();
    addEventListener("themechange", readTerrainColours);

    const t0 = performance.now();
    const frame = (now) => {
      requestAnimationFrame(frame);
      if (!heroVisible) return;
      const t = (now - t0) / 1000;
      px = lerp(px, tpx, 0.06);
      py = lerp(py, tpy, 0.06);

      // Portrait: real 3D tilt; gentle idle sway on touch devices
      if (portrait) {
        const ry = pointerSeen ? px * 18 : Math.sin(t * 0.5) * 6;
        const rx = pointerSeen ? -py * 12 : Math.cos(t * 0.4) * 3;
        portrait.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
      }

      // Terrain
      ctx.clearRect(0, 0, W, H);
      const f = H * 0.55;
      const horizon = H * 0.16;
      const cx = W / 2 - px * W * 0.08;
      const bumpX = px * SPAN_X * 0.55;
      const bumpZ = Z_NEAR + (0.5 - py) * SPAN_Z * 0.6 + 2;
      for (let r = ROWS - 1; r >= 0; r--) {
        const Z = Z_NEAR + (r / (ROWS - 1)) * SPAN_Z;
        const depth = 1 - (Z - Z_NEAR) / SPAN_Z;
        for (let c = 0; c < COLS; c++) {
          const X = (c / (COLS - 1) - 0.5) * SPAN_X;
          const dx = X - bumpX, dz = Z - bumpZ;
          const bump = pointerSeen ? Math.exp(-(dx * dx + dz * dz) / 5) : 0;
          const Y =
            Math.sin(X * 0.45 + t * 0.7) * Math.cos(Z * 0.5 + t * 0.45) * 0.32 +
            Math.sin((X + Z) * 0.22 - t * 0.35) * 0.18 +
            bump * 0.85;
          const sx = cx + (X * f) / Z;
          if (sx < -10 || sx > W + 10) continue;
          const sy = horizon + ((CAM_H - Y) * f) / Z;
          const size = clamp(1.9 / Z + 0.3, 0.45, 1.8);
          const a = 0.06 + depth * 0.34;
          if (bump > 0.25) {
            // theme accent near the pointer; brightness + size also change, so it never relies on colour
            ctx.fillStyle = `rgba(${hiRGB},${clamp(a + bump * 0.4, 0, 0.95)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, size * (1 + bump * 0.6), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(${dotRGB},${a})`;
            ctx.fillRect(sx - size, sy - size, size * 2, size * 2);
          }
        }
      }
    };
    requestAnimationFrame(frame);
  }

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
      let frame = 0, ex = 0, ey = 0;
      el.addEventListener("pointermove", (e) => {
        ex = e.clientX; ey = e.clientY;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const r = el.getBoundingClientRect();
          el.style.transform = `translate(${(ex - (r.left + r.width / 2)) * strength}px, ${(ey - (r.top + r.height / 2)) * strength}px)`;
        });
      });
      el.addEventListener("pointerleave", () => { cancelAnimationFrame(frame); frame = 0; el.style.transform = ""; });
    });

    // 3D tilt on cards, throttled to one style write per frame
    $$(".spotlight").forEach((el) => {
      if (el.classList.contains("cloud")) return;
      let frame = 0, nx = 0.5, ny = 0.5;
      const apply = () => {
        frame = 0;
        const max = el.offsetWidth > 520 ? 4 : 8;
        el.style.setProperty("--ty", `${((nx - 0.5) * 2 * max).toFixed(2)}deg`);
        el.style.setProperty("--tx", `${((0.5 - ny) * 2 * max).toFixed(2)}deg`);
      };
      el.addEventListener("pointerenter", () => el.classList.add("is-tilting"));
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        nx = (e.clientX - r.left) / r.width;
        ny = (e.clientY - r.top) / r.height;
        if (!frame) frame = requestAnimationFrame(apply);
      });
      el.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame); frame = 0;
        el.classList.remove("is-tilting");
        el.style.setProperty("--tx", "0deg");
        el.style.setProperty("--ty", "0deg");
      });
    });

    // Contact gyroscope leans toward the pointer
    const contact = $(".contact");
    const gyro = $(".gyro");
    if (contact && gyro) {
      let gFrame = 0, gx = 0, gy = 0;
      contact.addEventListener("pointermove", (e) => {
        gx = e.clientX; gy = e.clientY;
        if (gFrame) return;
        gFrame = requestAnimationFrame(() => {
          gFrame = 0;
          const r = contact.getBoundingClientRect();
          gyro.style.setProperty("--gx", `${((gx - r.left) / r.width - 0.5) * 30}deg`);
          gyro.style.setProperty("--gy", `${-((gy - r.top) / r.height - 0.5) * 30}deg`);
        });
      });
      contact.addEventListener("pointerleave", () => {
        gyro.style.setProperty("--gx", "0deg");
        gyro.style.setProperty("--gy", "0deg");
      });
    }

    // Custom cursor: sun dot follows exactly, the orbit ring eases behind it.
    // The system cursor is hidden (html.has-cursor) only from here, so exactly one pointer shows.
    const cursor = $(".cursor");
    if (cursor) {
      root.classList.add("has-cursor");
      let mx = -100, my = -100, rx = -100, ry = -100, raf = 0;
      const space = $(".solar");
      const setSpace = (el) => cursor.classList.toggle("is-space", !!(space && el && space.contains(el)));
      const loop = () => {
        rx += (mx - rx) * 0.2;
        ry += (my - ry) * 0.2;
        cursor.style.setProperty("--rx", `${rx.toFixed(1)}px`);
        cursor.style.setProperty("--ry", `${ry.toFixed(1)}px`);
        raf = Math.abs(mx - rx) + Math.abs(my - ry) > 0.2 ? requestAnimationFrame(loop) : 0; // idle when still
      };
      addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        mx = e.clientX; my = e.clientY;
        cursor.style.setProperty("--x", `${mx}px`);
        cursor.style.setProperty("--y", `${my}px`);
        cursor.classList.remove("is-gone");
        if (!raf) raf = requestAnimationFrame(loop);
      }, { passive: true });
      const hoverables = "a, button, summary, [role='button'], .cube-stage, .cloud3d__stage, [data-lightbox]";
      document.addEventListener("pointerover", (e) => {
        cursor.classList.toggle("is-hover", !!e.target.closest(hoverables));
        setSpace(e.target);
      });
      // the page scrolls under a still pointer: re-check whether it is over space
      addEventListener("scroll", () => { if (mx > 0) setSpace(document.elementFromPoint(mx, my)); }, { passive: true });
      addEventListener("pointerdown", () => cursor.classList.add("is-down"));
      addEventListener("pointerup", () => cursor.classList.remove("is-down"));
      document.documentElement.addEventListener("mouseleave", () => cursor.classList.add("is-gone"));
      document.documentElement.addEventListener("mouseenter", () => cursor.classList.remove("is-gone"));
    }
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

  /* ---------- Credential flip deck: click / tap / Enter / Space toggles ---------- */
  $$(".cert").forEach((card) => {
    card.addEventListener("click", () => {
      card.setAttribute("aria-pressed", card.getAttribute("aria-pressed") === "true" ? "false" : "true");
    });
  });

  /* ---------- Freeze CSS loops in sections that are off-screen ---------- */
  const pauseIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("is-paused", !e.isIntersecting));
  }, { rootMargin: "120px 0px" });
  $$("[data-pause]").forEach((el) => pauseIO.observe(el));

  /* ---------- Draggable 3D emblems (cube + cloud): inertia, arrow keys, idle drift ----------
     One rAF loop per emblem, stopped whenever it is off-screen. */
  const spinner = (stage, body, { rx0 = -22, ry0 = -32, maxX = 80, drift = 0.12 } = {}) => {
    let rx = rx0, ry = ry0, vx = 0, vy = 0;
    let dragging = false, visible = false, raf = 0, lastX = 0, lastY = 0, lastT = 0;
    const idle = reduceMotion ? 0 : drift;   // deg per frame
    const render = () => { body.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; };
    const tick = () => {
      raf = 0;
      if (!visible) return;
      if (!dragging) {
        rx += vx; ry += vy;
        vx *= 0.94; vy *= 0.94;               // friction
        if (Math.abs(vx) < 0.02) vx = 0;
        if (Math.abs(vy) < 0.02) vy = 0;
        if (!vx && !vy && idle) {
          ry += idle;
          rx += (rx0 - rx) * 0.02;            // ease back to a readable tilt
        }
        rx = clamp(rx, -maxX, maxX);
      }
      render();
      if (dragging || vx || vy || idle) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; }
    }).observe(stage);

    stage.addEventListener("pointerdown", (e) => {
      dragging = true; vx = vy = 0;
      lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
      stage.setPointerCapture(e.pointerId);
      wake();
    });
    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dt = Math.max(now - lastT, 1);
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      ry += dx * 0.5; rx = clamp(rx - dy * 0.5, -maxX, maxX);
      // velocity in deg per ~16ms frame, used for the throw (none under reduced motion)
      vy = reduceMotion ? 0 : (dx * 0.5 / dt) * 16;
      vx = reduceMotion ? 0 : (-dy * 0.5 / dt) * 16;
      lastX = e.clientX; lastY = e.clientY; lastT = now;
    });
    const release = () => { dragging = false; wake(); };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("keydown", (e) => {
      const step = 18;
      const map = { ArrowLeft: [0, -step], ArrowRight: [0, step], ArrowUp: [step, 0], ArrowDown: [-step, 0] };
      if (!map[e.key]) return;
      e.preventDefault();
      rx = clamp(rx + map[e.key][0], -maxX, maxX); ry += map[e.key][1];
      vx = vy = 0; render(); wake();
    });
    render();
  };
  const cubeStage = $(".cube-stage");
  if (cubeStage) spinner(cubeStage, $(".cube", cubeStage));
  const cloudStage = $(".cloud3d__stage");
  if (cloudStage) spinner(cloudStage, $(".cloud3d__body", cloudStage), { rx0: -14, ry0: -28, maxX: 55, drift: 0.18 });
})();
