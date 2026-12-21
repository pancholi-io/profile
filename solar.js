/* =========================================================
   solar.js · Solar Index, the opening of the portfolio
   Vanilla JS + hand-written WebGL, no libraries, no build step.

   How it works
   - .solar is N screens tall and its stage is position:sticky. Page scroll gives a
     progress p (0..N-1). Nothing captures the wheel, so the page never traps you.
   - One rAF loop eases p, then draws at most two planets (the one leaving and the
     one arriving) with a small shader: a sphere in orthographic view sampling an
     equirectangular surface map, Lambert light, a crisp 1–2px lit rim on Venus, Earth
     and Neptune, Earth clouds and ocean glint, and Saturn's rings with shadows both
     ways. No halos, bloom or blur.
   - Text is DOM. A step is "active" only within ±0.22 of its planet, so between
     planets there is no text, and the next text appears only once you scroll to it.
   - Textures load lazily: the current planet and the next one only.
   - No WebGL, or opened from file:// (browsers block WebGL from reading local
     images): textured CSS stills instead. Reduced motion: no spin, instant steps.
   ========================================================= */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const D2R = Math.PI / 180;
  const TEX = "assets/planets/";

  const section = $("#solar");
  if (!section) return;
  const stage = $(".solar__stage", section);
  const glCanvas = $(".solar__gl", section);
  const starCanvas = $(".solar__stars", section);
  const fallbackEl = $(".solar__fallback", section);
  const steps = $$(".step", section);
  const N = steps.length;
  document.documentElement.classList.add("has-solar");

  /* roll = axial tilt in the screen plane, tip = pole leaned toward the viewer */
  const BODIES = {
    sun:     { name: "Sun",     au: "0 AU",    tex: "sun.jpg",     size: 1.14, spin: .022, roll: 7,   tip: 6,  base: [1, .55, .16], emissive: 1 },
    mercury: { name: "Mercury", au: "0.39 AU", tex: "mercury.jpg", size: .92,  spin: .05,  roll: 2,   tip: 10, base: [.48, .46, .44] },
    venus:   { name: "Venus",   au: "0.72 AU", tex: "venus.jpg",   size: .98,  spin: .02,  roll: 3,   tip: 8,  base: [.86, .74, .52], rim: [1, .88, .64], atm: .32 },
    earth:   { name: "Earth",   au: "1.00 AU", tex: "earth.jpg", clouds: "earth-clouds.jpg", size: 1, spin: .06, roll: 23.4, tip: 14, base: [.16, .27, .45], rim: [.56, .77, 1], atm: .34, spec: 1 },
    mars:    { name: "Mars",    au: "1.52 AU", tex: "mars.jpg",    size: .94,  spin: .055, roll: 25,  tip: 12, base: [.62, .34, .2] },
    jupiter: { name: "Jupiter", au: "5.20 AU", tex: "jupiter.jpg", size: 1.1,  spin: .085, roll: 3,   tip: 6,  base: [.76, .66, .53], gas: 1 },
    saturn:  { name: "Saturn",  au: "9.54 AU", tex: "saturn.jpg", ring: "saturn-ring.png", size: .6, spin: .08, roll: -16, tip: 20, base: [.82, .72, .52], gas: 1, ringIn: 1.24, ringOut: 2.27 },
    uranus:  { name: "Uranus",  au: "19.2 AU", tex: "uranus.jpg",  size: .96,  spin: .04,  roll: 82,  tip: 10, base: [.62, .82, .86], gas: 1 },
    neptune: { name: "Neptune", au: "30.1 AU", tex: "neptune.jpg", size: .96,  spin: .05,  roll: 28,  tip: 12, base: [.3, .46, .86], gas: 1, rim: [.62, .77, 1], atm: .26 },
    pluto:   { name: "Pluto",   au: "39.5 AU", tex: "pluto.jpg",   size: .86,  spin: .035, roll: -58, tip: 14, base: [.7, .6, .5] },
  };
  const list = steps.map((el, i) => ({ el, i, ...BODIES[el.dataset.body], right: i % 2 === 0 }));

  /* ---------- state ---------- */
  const rmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let reduce = rmQuery.matches;
  let W = 0, H = 0, dpr = 1, portrait = false, baseR = 0, stepH = 1;
  let target = 0, cur = 0, time = 0, last = 0, raf = 0, inView = true, active = -2;

  section.style.setProperty("--n", N);
  steps.forEach((s, i) => s.classList.toggle("is-right", !list[i].right)); // planet left → text right

  /* ---------- nav ---------- */
  const stopsEl = $(".solar__stops", section);
  const fill = $(".js-fill", section);
  const stops = list.map((b, i) => {
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "stop";
    btn.innerHTML = `<span><span class="n">0${i}</span><span class="l">${b.name}</span></span>`;
    btn.setAttribute("aria-label", `${String(i).padStart(2, "0")}, ${b.el.dataset.label} (${b.name})`);
    btn.addEventListener("click", () => goTo(i));
    stopsEl.appendChild(btn);
    return btn;
  });
  const hud = { count: $(".js-count", section), body: $(".js-body", section), au: $(".js-au", section) };

  const sectionTop = () => section.getBoundingClientRect().top + scrollY;
  function goTo(i) {
    scrollTo({ top: sectionTop() + i * stepH, behavior: reduce ? "auto" : "smooth" });
  }
  $$("[data-goto]", section).forEach((a) => a.addEventListener("click", (ev) => { ev.preventDefault(); goTo(+a.dataset.goto); }));
  // keyboard users tabbing into a step's links get carried to that planet
  steps.forEach((s, i) => s.addEventListener("focusin", () => { if (Math.abs(target - i) > 0.2) goTo(i); }));

  /* ---------- settle: never leave a planet half-way ----------
     When scrolling stops between two planets, glide on to the next one in the direction
     you were travelling (or back, if you barely moved). It runs only after the scroll is
     idle and the pointer/finger is up, and any new input cancels it, so it never traps. */
  let restIdx = 0, idleT = 0, holding = false;
  function settle() {
    idleT = 0;
    if (holding) return;
    const r = section.getBoundingClientRect();
    if (r.top > 1 || r.bottom < H - 1) return;           // only while the stage is pinned
    const p = clamp(-r.top / stepH, 0, N - 1);
    const near = Math.round(p);
    if (Math.abs(p - near) < 0.02) { restIdx = near; return; }
    const dir = p > restIdx ? 1 : -1;
    const base = dir > 0 ? Math.floor(p) : Math.ceil(p);
    const dest = clamp(Math.abs(p - base) > 0.12 ? base + dir : base, 0, N - 1);
    restIdx = dest;
    goTo(dest);
  }
  const queueSettle = (ms = 170) => { clearTimeout(idleT); idleT = setTimeout(settle, ms); };
  addEventListener("scroll", () => queueSettle(), { passive: true });
  if ("onscrollend" in window) addEventListener("scrollend", () => queueSettle(40));
  addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") holding = true; }, { passive: true }); // dragging the scrollbar
  addEventListener("pointerup", () => { if (holding) { holding = false; queueSettle(); } }, { passive: true });
  addEventListener("touchstart", () => { holding = true; clearTimeout(idleT); }, { passive: true });
  addEventListener("touchend", () => { holding = false; queueSettle(); }, { passive: true });
  addEventListener("touchcancel", () => { holding = false; queueSettle(); }, { passive: true });
  // some browsers skip pointerup after a scrollbar drag: any sign the button is free releases the hold
  const release = () => { if (holding) { holding = false; queueSettle(); } };
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && e.buttons === 0) release(); }, { passive: true });
  addEventListener("wheel", release, { passive: true });
  addEventListener("keydown", release);

  /* ---------- layout ---------- */
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    portrait = W <= 760 || W / H < 5 / 6;
    dpr = Math.min(devicePixelRatio || 1, 2);
    if (W * H * dpr * dpr > 5.2e6) dpr = Math.sqrt(5.2e6 / (W * H));
    baseR = portrait ? W * 0.9 : Math.min(H * 0.64, W * 0.37);
    stepH = Math.max(1, (section.offsetHeight - H) / (N - 1));
    glCanvas.width = Math.round(W * dpr); glCanvas.height = Math.round(H * dpr);
    drawStars();
    if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  }

  function placement(b) {
    const R = baseR * b.size;
    const ext = R * (b.ring ? b.ringOut + 0.04 : 1.03) + 24; // fully off-screen distance
    if (!portrait) {
      const off = 0.22 * R; // centre 0.22R beyond the edge → ~35% of the disc visible
      return { R, home: [b.right ? W + off : -off, H * 0.5], out: [b.right ? W + ext : -ext, H * 0.5] };
    }
    const y = -0.2 * R;
    return { R, home: [W * (b.right ? 0.6 : 0.4), y], out: [b.right ? W + ext : -ext, y] };
  }

  /* where planet k is, given progress p: settle → exit own edge (speeding up, dimming);
     the next one enters from its own (opposite) edge already turning, then slows */
  function stateFor(k, p) {
    const b = list[k], pl = placement(b), t = p - k;
    let q, pos, a, extra;
    if (t >= 0) {
      if (t >= 1) return null;
      q = smooth(0.06, 0.62, t); if (q >= 1) return null;
      const e = q * q;
      pos = [lerp(pl.home[0], pl.out[0], e), lerp(pl.home[1], pl.out[1], e)];
      a = 1 - smooth(0.12, 0.62, t) * 0.8;
      extra = e * 1.4;
    } else {
      if (t <= -1) return null;
      const f = 1 + t; q = smooth(0.4, 0.95, f); if (q <= 0) return null;
      const e = 1 - Math.pow(1 - q, 3);
      pos = [lerp(pl.out[0], pl.home[0], e), lerp(pl.out[1], pl.home[1], e)];
      a = smooth(0.4, 0.82, f);
      extra = -Math.pow(1 - q, 2) * 1.8;
    }
    return { pos, R: pl.R, a, extra };
  }

  /* ---------- stars (static 2D, drawn once per resize, parallax by transform) ---------- */
  function drawStars() {
    const h = H + N * 14;
    starCanvas.width = Math.round(W * dpr); starCanvas.height = Math.round(h * dpr);
    starCanvas.style.height = h + "px";
    const ctx = starCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, h);
    let seed = 20261221;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const count = Math.round((W * h) / 5200);
    for (let i = 0; i < count; i++) {
      const x = rnd() * W, y = rnd() * h;
      const big = rnd() > 0.93;
      const r = big ? 0.8 + rnd() * 0.6 : 0.35 + rnd() * 0.45;
      const al = 0.12 + Math.pow(rnd(), 2.2) * (big ? 0.75 : 0.5);
      const tint = rnd();
      const c = tint < 0.08 ? "255,214,170" : tint < 0.16 ? "205,222,255" : "245,245,245";
      ctx.fillStyle = `rgba(${c},${al.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ---------- WebGL ---------- */
  let gl = null, prog, U = {}, quad, dummy;
  // Opened by double-click (file://)? Browsers block WebGL from reading local images,
  // which would leave untextured spheres, so use the textured stills instead.
  const localFile = location.protocol === "file:";
  if (localFile) console.info("Solar index: opened from file://. Serve over http(s) (e.g. python3 -m http.server) for the 3D planets.");
  try { if (!localFile) gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { gl = null; }

  const VS = `
attribute vec2 aPos;
uniform vec2 uRes, uCenter; uniform float uExt, uR;
varying vec2 vP;
void main(){
  vec2 px = uCenter + aPos * uExt;
  vP = vec2(aPos.x, -aPos.y) * (uExt / uR);
  vec2 c = px / uRes * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;
  const FS = `
precision highp float;
varying vec2 vP;
uniform sampler2D uTex, uCloud, uRing;
uniform float uReady, uCloudOn, uRingOn, uEmissive, uGas, uSpec, uAtm, uRimOn;
uniform float uAlpha, uSpin, uPx, uRingIn, uRingOut;
uniform vec3 uBase, uRim, uLight, uPole;
uniform mat3 uM;
const float PI = 3.14159265;

vec2 sphUV(vec3 n, float spin){
  vec3 b = uM * n;
  float lon = atan(b.x, b.z) - spin;
  float lat = asin(clamp(b.y, -1.0, 1.0));
  return vec2(fract(lon / (2.0 * PI) + 0.5), 0.5 - lat / PI);
}
float ringA(float rr, out vec3 rc){
  float u = (rr - uRingIn) / (uRingOut - uRingIn);
  if (u < 0.0 || u > 1.0) { rc = vec3(0.0); return 0.0; }
  vec4 t = texture2D(uRing, vec2(u, 0.5));
  rc = t.rgb; return t.a;
}
void main(){
  vec2 p = vP; float r = length(p);
  vec3 L = uLight;
  float cov = clamp((1.0 - r) / uPx + 0.5, 0.0, 1.0);
  vec3 pc = vec3(0.0); float zs = -10.0;
  if (cov > 0.0) {
    float z = sqrt(max(1.0 - r * r, 0.0)); zs = z;
    vec3 n = vec3(p, z);
    vec3 tex = texture2D(uTex, sphUV(n, uSpin)).rgb;
    vec3 alb = mix(uBase, tex, uReady);
    if (uEmissive > 0.5) {
      pc = alb * (0.40 + 0.60 * pow(z, 0.5)) * 1.1;               // limb darkening, no corona
    } else {
      float ndl = dot(n, L);
      float diff = clamp(ndl * 1.02 + 0.02, 0.0, 1.0);
      if (uCloudOn > 0.5) {
        float c = texture2D(uCloud, sphUV(n, uSpin * 1.15 + 0.6)).r * uReady;
        float ocean = clamp((tex.b - tex.r) * 3.5, 0.0, 1.0) * uReady * (1.0 - c);
        vec3 h = normalize(L + vec3(0.0, 0.0, 1.0));
        float sp = pow(max(dot(n, h), 0.0), 110.0) * 0.28 * ocean * uSpec * step(0.0, ndl);
        alb = mix(alb, vec3(0.97), c * 0.9);
        pc = alb * diff + sp * vec3(1.0, 0.95, 0.86);
      } else {
        pc = alb * diff;
      }
      if (uGas > 0.5) pc *= 0.6 + 0.4 * pow(z, 0.55);
      pc = mix(pc, uRim * diff, pow(1.0 - z, 2.6) * uAtm);       // scattering inside the disc only
      pc += alb * 0.012;                                          // faint night side
      if (uRingOn > 0.5) {                                        // rings' shadow on the planet
        float pl = dot(uPole, L);
        if (abs(pl) > 0.001) {
          float t = -dot(uPole, n) / pl;
          if (t > 0.0) { vec3 rc; float ra = ringA(length(n + t * L), rc); pc *= 1.0 - ra * 0.75 * uReady; }
        }
      }
      if (uRimOn > 0.5) {                                         // crisp lit rim, ~1.5 device px
        float d = (1.0 - r) / uPx;
        float band = 1.0 - smoothstep(0.3, 1.8, d);
        float lit = clamp(dot(p / max(r, 0.0001), normalize(L.xy)) * 1.5, 0.0, 1.0);
        pc = mix(pc, uRim, band * lit * 0.9);
      }
    }
  }
  vec3 rcol = vec3(0.0); float ra = 0.0; float zr = -10.0;
  if (uRingOn > 0.5 && abs(uPole.z) > 0.001) {
    zr = -(uPole.x * p.x + uPole.y * p.y) / uPole.z;
    vec3 P = vec3(p, zr);
    ra = ringA(length(P), rcol) * uReady;
    if (ra > 0.0) {
      float lit = 0.3 + 0.7 * abs(dot(uPole, L));
      float s = dot(P, L);
      if (s < 0.0 && dot(P, P) - s * s < 1.0) lit *= 0.1;        // planet's shadow on the rings
      rcol *= lit;
    }
  }
  vec4 planet = vec4(pc * cov, cov);
  vec4 ring = vec4(rcol * ra, ra);
  vec4 o = (ra > 0.0 && (cov <= 0.0 || zr > zs)) ? ring + planet * (1.0 - ring.a) : planet + ring * (1.0 - planet.a);
  gl_FragColor = o * uAlpha;
}`;

  function initGL() {
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    ["uRes","uCenter","uExt","uR","uTex","uCloud","uRing","uReady","uCloudOn","uRingOn","uEmissive","uGas","uSpec","uAtm","uRimOn",
     "uAlpha","uSpin","uPx","uRingIn","uRingOut","uBase","uRim","uLight","uPole","uM"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uCloud, 1); gl.uniform1i(U.uRing, 2);
    dummy = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, dummy);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  }
  if (gl) {
    try { initGL(); } catch (e) { console.warn("Solar index: WebGL unavailable, using stills.", e); gl = null; }
  }
  if (!gl) section.classList.add("no-gl");

  /* ---------- lazy textures ---------- */
  const cache = {};
  function want(file) {
    if (!file) return null;
    if (cache[file]) return cache[file];
    const e = (cache[file] = { tex: null, t0: 0, url: TEX + file });
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      e.loaded = true;
      if (gl) {
        e.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, e.tex);
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
        catch (err) { console.warn("Solar index: texture blocked, using stills.", err); dropGL(); return; }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); // no mipmaps → no seam, NPOT ok
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      } else e.tex = true;
      e.t0 = performance.now();
      fallbackSync();
      kick();
    };
    img.src = e.url;
    return e;
  }
  const readiness = (e, now) => (!e || !e.tex ? 0 : reduce ? 1 : clamp((now - e.t0) / 450, 0, 1));
  function ensureAround(k) {
    for (let j = k - 1; j <= k + 1; j++) {
      if (j < 0 || j >= N) continue;
      if (j === k - 1 && !cache[list[j].tex]) continue; // only current + next, unless already cached
      const b = list[j];
      want(b.tex); want(b.clouds); want(b.ring);
    }
  }

  /* body frame: pole rolled in the screen plane, leaned toward the viewer */
  function frameOf(b) {
    if (b._m) return b._m;
    const r = b.roll * D2R, t = b.tip * D2R;
    const y = [-Math.sin(r) * Math.cos(t), Math.cos(r) * Math.cos(t), Math.sin(t)];
    let z = [-y[0] * y[2], -y[1] * y[2], 1 - y[2] * y[2]];
    const zl = Math.hypot(...z); z = z.map((v) => v / zl);
    const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
    b._m = { m: new Float32Array([x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]), pole: y };
    return b._m;
  }
  function lightFor(b) {
    const s = b.right ? 1 : -1;
    const v = portrait ? [-0.22 * s, -0.5, 0.84] : [-0.44 * s, 0.3, 0.85];
    const l = Math.hypot(...v);
    return v.map((c) => c / l);
  }

  function drawBody(b, st, now) {
    const surf = cache[b.tex], cl = b.clouds && cache[b.clouds], rg = b.ring && cache[b.ring];
    const ready = readiness(surf, now);
    const R = st.R * dpr;
    const ext = R * (b.ring ? b.ringOut + 0.04 : 1.02) + 2;
    const fr = frameOf(b);
    gl.uniform2f(U.uRes, glCanvas.width, glCanvas.height);
    gl.uniform2f(U.uCenter, st.pos[0] * dpr, st.pos[1] * dpr);
    gl.uniform1f(U.uExt, ext);
    gl.uniform1f(U.uR, R);
    gl.uniform1f(U.uPx, 1 / R);
    gl.uniform1f(U.uReady, ready);
    gl.uniform1f(U.uAlpha, st.a);
    gl.uniform1f(U.uSpin, (reduce ? 0 : time * b.spin) + st.extra + b.i * 1.7);
    gl.uniform1f(U.uEmissive, b.emissive ? 1 : 0);
    gl.uniform1f(U.uGas, b.gas ? 1 : 0);
    gl.uniform1f(U.uSpec, b.spec ? 1 : 0);
    gl.uniform1f(U.uAtm, b.atm || 0);
    gl.uniform1f(U.uRimOn, b.rim ? 1 : 0);
    gl.uniform3fv(U.uRim, b.rim || [0, 0, 0]);
    gl.uniform3fv(U.uBase, b.base);
    gl.uniform3fv(U.uLight, lightFor(b));
    gl.uniform3fv(U.uPole, fr.pole);
    gl.uniformMatrix3fv(U.uM, false, fr.m);
    gl.uniform1f(U.uCloudOn, cl && cl.tex ? 1 : 0);
    gl.uniform1f(U.uRingOn, b.ring ? 1 : 0);
    gl.uniform1f(U.uRingIn, b.ringIn || 0);
    gl.uniform1f(U.uRingOut, b.ringOut || 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, surf && surf.tex ? surf.tex : dummy);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cl && cl.tex ? cl.tex : dummy);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rg && rg.tex ? rg.tex : dummy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- still-image fallback (no WebGL) ---------- */
  let discs = [];
  function buildDiscs() {
    discs = list.map((b) => {
      const d = document.createElement("div");
      d.className = "disc" + (b.emissive ? " is-sun" : "");
      d.style.setProperty("--c", `rgb(${b.base.map((v) => Math.round(v * 255)).join(",")})`);
      fallbackEl.appendChild(d);
      return d;
    });
  }
  if (!gl) buildDiscs();
  function dropGL() { // WebGL refused our images: switch to the CSS stills for good
    if (!gl) return;
    gl = null;
    section.classList.add("no-gl");
    Object.values(cache).forEach((c) => { c.tex = c.loaded ? true : null; });
    buildDiscs(); fallbackSync(); kick();
  }
  function fallbackSync() {
    discs.forEach((d, i) => {
      const e = cache[list[i].tex];
      if (e && e.tex && !d.style.backgroundImage) d.style.backgroundImage = `url("${e.url}")`;
    });
  }
  function renderFallback(p) {
    discs.forEach((d, i) => {
      const b = list[i], st = stateFor(i, p);
      if (!st) { d.style.opacity = "0"; return; }
      d.style.width = d.style.height = st.R * 2 + "px";
      d.style.setProperty("--lx", b.right ? "30%" : "70%");
      d.style.transform = `translate3d(${(st.pos[0] - st.R).toFixed(1)}px,${(st.pos[1] - st.R).toFixed(1)}px,0)`;
      d.style.opacity = st.a.toFixed(3);
    });
  }

  /* ---------- frame ---------- */
  function readTarget() {
    const top = -section.getBoundingClientRect().top;
    target = clamp(top / stepH, 0, N - 1);
  }
  function render(now) {
    const p = cur;
    if (gl) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (let k = Math.max(0, Math.floor(p) - 1); k <= Math.min(N - 1, Math.ceil(p) + 1); k++) {
        const st = stateFor(k, p);
        if (st && st.a > 0.002) drawBody(list[k], st, now);
      }
    } else renderFallback(p);
    starCanvas.style.transform = `translate3d(0,${(-p * 14).toFixed(1)}px,0)`;
    fill.style.transform = `scaleX(${(p / (N - 1)).toFixed(4)})`;
  }
  function updateText() {
    const k = Math.round(cur);
    const a = Math.abs(cur - k) < 0.22 ? k : -1;
    if (a === active) return;
    active = a;
    steps.forEach((s, i) => s.classList.toggle("is-active", i === a));
    if (a >= 0) {
      const b = list[a];
      hud.count.textContent = `${String(a).padStart(2, "0")} / ${String(N - 1).padStart(2, "0")}`;
      hud.body.textContent = b.name;
      hud.au.textContent = b.au;
      stops.forEach((s, i) => (i === a ? s.setAttribute("aria-current", "step") : s.removeAttribute("aria-current")));
    }
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000) || 1 / 60;
    last = now;
    readTarget();
    if (reduce) cur = Math.round(target);
    else {
      cur = lerp(cur, target, 1 - Math.pow(1 - 0.14, dt * 60));
      if (Math.abs(cur - target) < 1e-4) cur = target;
      time += dt;
    }
    ensureAround(Math.round(target));
    if (Math.round(cur) !== Math.round(target)) ensureAround(Math.round(cur)); // planets passed on a long jump
    render(now);
    updateText();
    // keep spinning while on screen; reduced motion renders only on change
    const settling = readiness(cache[list[Math.round(cur)].tex], now) < 1;
    if (inView && !document.hidden && (!reduce || settling)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", () => { layout(); kick(); });
  document.addEventListener("visibilitychange", kick);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; kick(); }).observe(section);
  rmQuery.addEventListener("change", (e) => { reduce = e.matches; kick(); });

  layout();
  readTarget();
  cur = reduce ? Math.round(target) : target;
  restIdx = Math.round(target);
  ensureAround(Math.round(target));
  kick();
})();
