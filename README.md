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
