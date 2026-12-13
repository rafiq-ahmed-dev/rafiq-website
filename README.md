# Rafiq Digital Solutions — website

The corporate website for Rafiq Digital Solutions (رفيق ديجيتال سولوشنز). One Arabic-first (RTL) page with an English toggle, built around a WebGL 3D hero.

## What is in this repo

- `index.html` — the entire site in one self-contained file. The markup, CSS, the Three.js runtime, both fonts and the page script are inlined, so there is no build step and the page makes no external requests at runtime.
- `.nojekyll` — serves the files as they are on GitHub Pages, without Jekyll processing.

## Sections

Hero (WebGL object with orbiting rings), manifesto, four capabilities (strategy and branding, digital marketing, creative production, digital solutions), selected work, why Rafiq, process, sectors, and a closing "start a project" block.

The header button `#langToggle` switches the page between Arabic and English by swapping the `data-en` attributes on each element.

## Run it locally

No build step. Either open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Deploy

GitHub Pages serves the `main` branch root. A push to `main` redeploys in about a minute.

## Notes for whoever edits this next

- Keep `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">` in the head. This build is not meant to be indexed while the public domain is decided.
- The page carries no phone number and no email address. The "start a project" button is still a placeholder (`data-cta-pending="true"`, it points at `#contact`); it needs a real destination before the site goes live.
- The 3D hero needs WebGL. Without it the page falls back to the static orb behind the canvas.
