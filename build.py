#!/usr/bin/env python3
"""Build both language pages from content.json.

    python3 build.py

Writes index.html (Arabic) and en.html (English). Both are complete,
standalone pages: same stylesheet, same engine, own copy and direction.
No build step is needed to deploy what is already committed.
"""

import json
import pathlib

HERE = pathlib.Path(__file__).parent
CONTENT = json.loads((HERE / "content.json").read_text(encoding="utf-8"))

FAVICON = (
    "data:image/svg+xml,"
    "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
    "%3Crect width='64' height='64' rx='14' fill='%2311121A'/%3E"
    "%3Cpath d='M32 12c1.7 11 8.9 18.2 20 20-11.1 1.8-18.3 9-20 20-1.7-11-8.9-18.2-20-20 11.1-1.8 18.3-9 20-20Z' fill='%23A7E95B'/%3E"
    "%3C/svg%3E"
)


def kicker(label: str) -> str:
    return f'<p class="kicker rv"><span class="dot"></span><span class="mono">{label}</span></p>'


def headline(text: str, cls: str = "", tag: str = "h2") -> str:
    extra = f" {cls}" if cls else ""
    return f'<{tag} class="{cls.strip()} rv"><span class="line"><span>{text}</span></span></{tag}>'


def build(c: dict) -> str:
    nav = "".join(
        f'<a href="#{href}">{c[key]}</a>'
        for href, key in [
            ("top", "nav_home"),
            ("services", "nav_services"),
            ("work", "nav_work"),
            ("about", "nav_about"),
            ("contact", "nav_contact"),
        ]
    )

    caps = "".join(
        f"""
        <li class="cap rv" style="--d:{i * 70}ms">
          <span class="cap-num mono">0{i}</span>
          <div class="cap-body">
            <h3 class="cap-name">{c[f'cap_{i}_name']}</h3>
            <p class="cap-sub">{c[f'cap_{i}_sub']}</p>
          </div>
        </li>"""
        for i in range(1, 5)
    )

    cards = "".join(
        f"""
          <li class="card rv" style="--d:{i * 60}ms">
            <div class="card-top">
              <span class="card-num mono">0{i}</span>
              <span class="card-tag mono">{c[f'card_{i}_tag']}</span>
            </div>
            <div>
              <h3 class="card-name">{c[f'card_{i}_name']}</h3>
              <p class="card-line">{c[f'card_{i}_line']}</p>
            </div>
          </li>"""
        for i in range(1, 7)
    )

    why = "".join(
        f"""
        <li class="why-item rv" style="--d:{i * 90}ms">
          <h3>{c[f'why_{i}_h']}</h3>
          <p>{c[f'why_{i}_p']}</p>
        </li>"""
        for i in range(1, 4)
    )

    steps = "".join(
        f"""
        <li class="step">
          <span class="step-num mono">0{i}</span>
          <h3>{c[f'step_{i}_h']}</h3>
          <p>{c[f'step_{i}_p']}</p>
        </li>"""
        for i in range(1, 5)
    )

    sectors = "".join(f"<li>{c[f'sector_{i}']}</li>" for i in range(1, 8))
    marquee_group = f'<div class="marquee-group"><ul class="sector-list">{sectors}</ul></div>'

    return f"""<!doctype html>
<html lang="{c['lang']}" dir="{c['dir']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{c['title']}</title>
<meta name="description" content="{c['desc']}">
<meta name="theme-color" content="#11121A">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">
<meta property="og:type" content="website">
<meta property="og:title" content="{c['title']}">
<meta property="og:description" content="{c['desc']}">
<meta property="og:locale" content="{c['og_locale']}">
<link rel="icon" href="{FAVICON}">
<link rel="stylesheet" href="site.css">
<script>document.documentElement.classList.add('js');</script>
</head>
<body>

<div class="loader" aria-hidden="true">
  <div class="loader-inner">
    <span class="loader-word">RAFIQ</span>
    <span class="loader-bar"><i></i></span>
    <span class="loader-meta mono">DIGITAL SOLUTIONS</span>
  </div>
</div>

<canvas id="scene" aria-hidden="true"></canvas>
<div class="fallback-orb" aria-hidden="true"><span></span></div>
<div class="haze" aria-hidden="true"></div>
<div class="vignette" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<div class="cursor" aria-hidden="true"></div>
<div class="cursor-dot" aria-hidden="true"></div>

<header class="topbar" id="topbar">
  <a class="brand" href="#top" aria-label="Rafiq Digital Solutions">
    <img class="brand-logo" data-src="logo.png" alt="Rafiq Digital Solutions" hidden>
    <span class="brand-fallback">
      <svg class="brand-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.62 6.2 5.18 10.76 12 12-6.82 1.24-11.38 5.8-12 12-.62-6.2-5.18-10.76-12-12C6.82 10.76 11.38 6.2 12 0Z"/></svg>
      <span class="brand-word">{c['brand_word']}</span>
      <span class="brand-tag mono">{c['brand_tag']}</span>
    </span>
  </a>

  <nav class="nav" aria-label="{c['nav_home']}">
    {nav}
  </nav>

  <div class="topbar-end">
    <a class="lang-link" href="{c['other_href']}" hreflang="{ 'en' if c['lang'] == 'ar' else 'ar' }" title="{c['other_title']}">{c['other_label']}</a>
    <a class="cta" href="{c['cta_href']}" target="_blank" rel="noopener" data-magnetic><span>{c['cta']}</span><span class="arrow">&#8592;</span></a>
  </div>
</header>

<div class="meta" aria-hidden="true">
  <span>{c['meta_place']}</span>
  <span class="live" id="clock">--:--:--</span>
</div>

<div class="chapter" aria-hidden="true">
  <span class="chapter-num">01</span>
  <span class="chapter-track"><i></i></span>
  <span class="chapter-name">{c['ch_intro']}</span>
</div>

<div class="progress" aria-hidden="true"><i></i></div>

<main>

  <section class="hero" id="top" data-chapter="{c['ch_intro']}">
    <div class="shell">
      <div class="hero-grid">
        <div class="hero-copy">
          <p class="kicker"><span class="dot"></span><span class="mono">{c['kicker_brand']}</span></p>
          <h1 class="hero-title">
            <span class="line"><span>{c['hero_title_1']}</span></span>
            <span class="line"><span class="accent">{c['hero_title_2']}</span></span>
          </h1>
          <p class="hero-lead">{c['hero_lead']}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="{c['cta_href']}" target="_blank" rel="noopener" data-magnetic><span>{c['cta']}</span><span class="arrow">&#8592;</span></a>
            <a class="btn btn-ghost" href="#manifesto">{c['hero_btn_2']}</a>
          </div>
          <ul class="pillars">
            <li><span class="mono">01</span><span>{c['pillar_1']}</span></li>
            <li><span class="mono">02</span><span>{c['pillar_2']}</span></li>
            <li><span class="mono">03</span><span>{c['pillar_3']}</span></li>
          </ul>
        </div>
      </div>
    </div>
    <div class="scroll-cue" aria-hidden="true"><span class="line"></span><span class="mono">{c['scroll']}</span></div>
  </section>

  <section class="manifesto" id="manifesto" data-chapter="{c['ch_manifesto']}">
    <div class="shell">
      <div class="manifesto-inner">
        {kicker(c['manifesto_label'])}
        <p class="manifesto-text">{c['manifesto']}</p>
        <p class="manifesto-en mono rv" style="--d:120ms">{c['manifesto_en']}</p>
      </div>
    </div>
  </section>

  <section class="caps" id="services" data-chapter="{c['ch_caps']}">
    <div class="shell">
      <div class="caps-inner">
        <div class="caps-head">
          {kicker(c['caps_label'])}
          <h2 class="caps-title rv"><span class="line"><span>{c['caps_title']}</span></span></h2>
        </div>
        <ol class="caps-list">{caps}
        </ol>
      </div>
    </div>
  </section>

  <section class="work" id="work" data-chapter="{c['ch_work']}">
    <div class="work-pin">
      <div class="shell">
        <div class="work-head">
          {kicker(c['work_label'])}
          <h2 class="work-title rv"><span class="line"><span>{c['work_title']}</span></span></h2>
          <p class="work-lead rv" style="--d:90ms">{c['work_lead']}</p>
        </div>
        <div class="work-viewport">
          <ul class="work-track">{cards}
          </ul>
        </div>
        <p class="work-note mono rv" style="--d:120ms">{c['work_note']}</p>
      </div>
    </div>
  </section>

  <section class="why" id="about" data-chapter="{c['ch_why']}">
    <div class="shell">
      <div class="why-inner">
        <div class="why-head">
          {kicker(c['why_label'])}
          <h2 class="why-title rv"><span class="line"><span>{c['why_title']}</span></span></h2>
        </div>
        <ul class="why-list">{why}
        </ul>
      </div>
    </div>
  </section>

  <section class="process" id="process" data-chapter="{c['ch_process']}">
    <div class="shell">
      <div class="process-inner">
        <div class="process-head">
          {kicker(c['process_label'])}
          <h2 class="process-title rv"><span class="line"><span>{c['process_title']}</span></span></h2>
        </div>
        <ol class="steps">{steps}
        </ol>
      </div>
    </div>
  </section>

  <section class="sectors" id="sectors" data-chapter="{c['ch_sectors']}">
    <div class="sectors-inner">
      {kicker(c['sectors_label'])}
      <div class="marquee">{marquee_group}{marquee_group}</div>
    </div>
  </section>

  <section class="final" id="contact" data-chapter="{c['ch_final']}">
    <div class="shell">
      <div class="final-inner">
        {kicker(c['final_label'])}
        <h2 class="final-title rv"><span class="line"><span>{c['final_title']}</span></span></h2>
        <p class="final-lead rv" style="--d:80ms">{c['final_lead']}</p>
        <a class="btn btn-primary btn-lg rv" style="--d:140ms" href="{c['cta_href']}" target="_blank" rel="noopener" data-magnetic><span>{c['cta']}</span><span class="arrow">&#8592;</span></a>
      </div>
    </div>
  </section>

</main>

<footer class="foot">
  <div class="foot-inner">
    <span class="foot-brand mono">{c['foot_brand']}</span>
    <nav class="foot-nav">
      <a href="#services">{c['nav_services']}</a>
      <a href="#work">{c['nav_work']}</a>
      <a href="#about">{c['nav_about']}</a>
      <a href="#contact">{c['nav_contact']}</a>
    </nav>
    <span class="foot-meta mono">{c['foot_meta']}</span>
  </div>
</footer>

<script type="module" src="site.js"></script>
</body>
</html>
"""


def main() -> None:
    for lang, out in (("ar", "index.html"), ("en", "en.html")):
        html = build(CONTENT[lang])
        (HERE / out).write_text(html, encoding="utf-8")
        print(f"{out}: {len(html):,} bytes")


if __name__ == "__main__":
    main()
