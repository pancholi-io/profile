# Mritunjaya Pancholi · Portfolio

Static personal site: plain HTML, CSS and JS with no build step.

## Run locally
```bash
cd ~/Portfolio
python3 -m http.server 5180
# open http://localhost:5180
```

## Deploy to GitHub Pages
1. Create a repo named `mrityu96.github.io` (for the root URL) or any name (for `/repo-name/`).
2. Push the contents of this folder to the `main` branch.
3. Repo **Settings → Pages → Source: Deploy from a branch → `main` / root**.

## Editing content
All copy lives in `index.html`, one `<section>` per area:
`#about`, `#expertise`, `#journey`, `#tools`, `#projects`, `#credentials`, `#recognition`, `#contact`.

- **Photo:** replace `assets/img/profile.jpg` (portrait ~4:5 works best).
- **Current-role duration** is calculated automatically from `data-start="2024-08"`.
- **Icons** are inline SVG symbols at the top of `index.html` (`<symbol id="i-…">`), used via `<use href="#i-name"/>`.
- **Colours/fonts** are CSS variables at the top of `styles.css` (`:root`).

## Motion & 3D (v2)
All vanilla CSS/JS with no libraries. Every effect switches off under `prefers-reduced-motion`.
- **Hero:** canvas dot terrain that ripples toward the pointer, 3D depth portrait (layers sit at different `translateZ`), letters flip in and hop on hover, a rotating 3D "I build…" prism.
- **Headings:** words flip up in 3D on scroll; section labels decode like a terminal.
- **Cards:** pointer tilt and glare, with icons lifting off the card plane.
- **Ribbons:** two crossing marquees whose speed and direction follow your scroll.
- **Tools window** tips back to flat as it scrolls in; **contact** has a CSS gyroscope.
- Colours are still Okabe-Ito only, and motion never carries meaning on its own.

## v3 upgrades (credentials deck, paper extrusion, journey unfold, cube)

- **Credential flip deck**: the 12 certs are `<button aria-pressed>` cards. They flip on hover (fine pointers) or on click, tap, Enter or Space. The back shows the track as a text label, a glyph and a fill, plus a scope line.
- **Layered paper extrusion**: `--stack-sm/--stack/--stack-lg` tokens are offset sheets outlined in ink, with zero blur. They're used on buttons, cert faces and the CML window. The portrait has two real `translateZ` sheets.
- **Journey unfold**: each entry tilts `rotateX(42deg)` to flat as it scrolls in. This uses CSS `animation-timeline: view()` where supported (on the compositor), and the rAF scroll loop elsewhere.
- **Credentials cube**: a pure-CSS 3D cube. Drag it (with inertia) or use the arrow keys. The rAF loop stops off-screen through IntersectionObserver.
- **Performance**: `[data-pause]` sections freeze their CSS loops off-screen. Card tilt is rAF-throttled. The soft-light pointer glare is removed. Lazy images use `decoding="async"`.
- **Reduced motion**: flips become instant swaps, the journey stays flat, and the cube has no drift or inertia.

## v4: brighter editorial palette, stickers, 3D cloud

- **Palette**: ivory canvas `#F5EFE2`, paper `#FAF6EE`, ink `#141414`, 2px outlines. Okabe-Ito accents: blue `#0072B2`, cloud azure `#00A1E0` (fill only, ink text), amber `#E69F00`/`#F0A500`, vermillion, teal-green (labelled only), plum. Body links and text stay `#005B94` for 4.5:1 AA. New tokens `--shadow-blue` and `--shadow-amber` are crisp offsets with no blur.
- **Hero**: "Pancholi." has a thick extruded serif (ink core, amber edge). The three callouts are die-cut paper tags with a punched hole, a dashed cut line and a tilt. Five stickers sit on Z layers around the portrait: an extruded cloud (an original shape, not the Salesforce logo), a bar chart, a coin, an isometric block and an arrow. They parallax with pointer tilt and scroll (`--sy × --k`) and are fixed size with absolute position, so they cause no CLS.
- **Tools**: an extruded 3D cloud built from 13 stacked SVG slices. Drag it (with inertia) or use the arrow keys. Its rAF loop stops off-screen.
- **Credentials cube**: each face now has a colour-coded top ribbon with a text label (CERT/ROLE/CLOUD/TOOL/AI/DATA), plus an icon.
- **Stats**: a framed ledger strip with numbered cells ("No. 01"), ink rules and an amber offset. Hover lifts a cell using transform only.
- **Performance**: the cube and cloud share one `spinner()`. Magnetic buttons and the contact gyroscope are rAF-throttled. The canvas DPR is capped at 2. The rotator height is locked.
- **Reduced motion**: stickers and tags stop bobbing, parallax is off, the emblems don't drift or throw, and cards still swap instantly.

## v5 · Dual theme: Rosso & Ivory (day) / Papaya & Carbon (night)

- **Switch** in the nav (sun ↔ moon, `role="switch"`, keyboard accessible). The choice is saved in `localStorage`; with no saved choice the site follows the OS `prefers-color-scheme` and updates live if the OS changes.
- **No flash:** a tiny inline script in `<head>` sets `data-theme` before first paint and updates the `theme-color` meta.
- **Reveal:** a circular View Transition grows from the switch. It is instant under `prefers-reduced-motion` or in browsers without the API.
- **Palettes**:
  - Day uses ivory `#F7F3EC` / paper `#FFFDF8`, ink `#111111`, rosso accent `#8A1026`, muted `#59524C`. It has zero green.
  - Night uses carbon `#121212` / `#1C1C1C`, ink `#F5F5F5`, papaya accent `#FF8000`, muted `#9A9A9A`.
- **Contrast:** every text pair is WCAG AA or better. Examples:
  - body text: 17:1 in both themes
  - accent on page: 8.7:1 (rosso) and 7.4:1 (papaya)
  - muted on surface: ≥5.6:1
- **Luxury rules:** the playful v4 elements are switched off in the v5 layer. That covers comic offset shadows, stickers, die-cut tag notches and the rainbow fills. Depth now comes from 1px hairlines, accent edge rules, spacing and the existing real CSS 3D.
- **How it works:** a single layer is appended to the end of `styles.css`. It defines the theme tokens and remaps the old Okabe-Ito variables onto them, so earlier components inherit the theme. The canvas terrain reads `--dot-rgb` / `--hi-rgb` and re-reads them on every switch.
- Backup of v4: `~/Portfolio_backups/2026-12-21_pre-v5/`.

## v6 · Solar Index opening
The hero is replaced by a scroll-driven walk outward from the Sun: 00 Sun (intro) → Mercury (About) → Venus (Expertise) → Earth (Journey) → Mars (CML Tool) → Jupiter (Projects) → Saturn (Certifications) → Uranus (Recognition) → Neptune (Contact) → Pluto (sign-off). The detailed sections follow below, unchanged.
- **Files:** `solar.css` (scoped to `.solar`, always Papaya & Carbon dark in both themes), `solar.js` (scroll engine plus a hand-written WebGL sphere shader; no libraries), textures in `assets/planets/` (~1.4 MB, lazy-loaded: current and next planet only).
- **Scroll:** sticky stage in a 10-screen section; no wheel capture. When scrolling stops between planets it glides on to the next one in the direction of travel (or back if you barely moved); it waits for idle and a released pointer/finger, and any input cancels it. The planet leaves its own edge and the next arrives from the opposite one. Text appears only within ±0.22 of a planet, after the previous text has faded.
- **Fallbacks:** no WebGL or `file://` → textured CSS stills; reduced motion → no spin, instant steps; no JS → stacked text. Serve over http(s) (`python3 -m http.server`) to see the 3D planets.
- **Edit text:** the `article.step` blocks in `index.html`. Planet tilt, spin and size live in the `BODIES` table at the top of `solar.js`.
- **Credits:** Solar System Scope textures (CC BY 4.0); Pluto map by Snowfall-The-Cat from NASA/JPL/SwRI (CC BY-SA 4.0). Both are credited in the footer and must stay there.
- **Cursor:** a small sun with an orbit ring and moon (`.cursor` in `styles.css`/`script.js`). It is Papaya over the solar stage and the theme accent elsewhere. The system cursor is hidden only while it runs (fine pointer, motion allowed), and comes back for the lightbox.
