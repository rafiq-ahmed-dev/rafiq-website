# Rafiq Digital Solutions — website

The corporate site for Rafiq Digital Solutions, built as **two complete, standalone pages** from one source:

- `index.html` — the full Arabic site (RTL, `lang="ar"`).
- `en.html` — the full English site (LTR, `lang="en"`).

Neither page switches language in place; a small link in the header goes to the other version. Both share the same stylesheet and engine.

## What is in this repo

- `index.html`, `en.html` — the two pages.
- `site.css` — all styling, both directions, with the fonts (Space Grotesk, IBM Plex Sans Arabic, IBM Plex Mono) inlined.
- `site.js` — the engine: the scroll timeline (reveals, pinned work rail, process line, manifesto highlight) and the WebGL world.
- `three.module.min.js` — three.js r169, vendored.
- `logo.png` — the Rafiq lockup, black keyed out to transparency. It sits in the header of both pages and is picked up automatically; swap the file to change the mark.
- `build.py` + `content.json` — optional: regenerate both pages after a copy change with `python3 build.py`.
- `.nojekyll` — serves the files as they are on GitHub Pages.

## The 3D

One WebGL scene the camera flies through as you scroll: a chrome knot with orbiting rings at the top, a tunnel of rings through the middle sections, and a glowing core for the closing CTA. Bloom is a real post pass; dust, satellites and the environment are generated at runtime, so there are no model or texture files. Quality adapts to the device, and without WebGL the page falls back to a static orb.

## Notes for whoever edits this next

- Keep the `noindex, nofollow, noarchive, nosnippet, noimageindex` meta in both heads while the public domain is decided.
- No phone number and no email address are printed on the pages. Every "start a project" button opens WhatsApp on `+20 127 429 9333` with a prefilled message in the page's language.
- Client names stay off the work cards.
- Copy lives in `content.json` (both languages); run `python3 build.py` after editing it, then commit the regenerated pages.

## Run it locally

```
python3 -m http.server 8000
```

then open http://localhost:8000 (Arabic) or http://localhost:8000/en.html (English). Modules need the server; opening the file directly will not load the engine.

## Deploy

GitHub Pages serves the `main` branch root. A commit to `main` redeploys in about a minute.
