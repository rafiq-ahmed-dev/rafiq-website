/* ============================================================
   RAFIQ — site engine
   Shared by index.html (Arabic) and en.html (English).

   Two halves:
     1. the page: a damped scroll timeline that drives every
        reveal, the pinned work rail, the process line and the
        word-by-word manifesto.
     2. the world: one WebGL scene the camera flies through as
        you scroll (the brand mark -> light tunnel -> core), with a
        real bloom pass on top.

   No dependencies beyond three.module.min.js. Everything is
   generated at runtime: no models, no textures, no paid assets.
   ============================================================ */

import * as THREE from './three.module.min.js';

const root = document.documentElement;
const body = document.body;
const qs = (s, el = document) => el.querySelector(s);
const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const params = new URLSearchParams(location.search);
const DEV = params.has('dev');
const devY = params.has('y') ? parseFloat(params.get('y')) : null;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const dirSign = () => (root.getAttribute('dir') === 'rtl' ? 1 : -1);

/* ---------------------------------------------------------- */
/* page state                                                  */
/* ---------------------------------------------------------- */
const S = {
  y: 0,            // raw scroll
  ys: 0,           // damped scroll
  vel: 0,          // damped velocity (px/s)
  progress: 0,     // 0..1 over the whole document
  sceneT: 0,       // 0..sections.length-1 across the page
  vw: innerWidth,
  vh: innerHeight,
  dt: 1 / 60,
  time: 0,
  pointer: { x: 0, y: 0, tx: 0, ty: 0 },
  ready: false,
};

const sections = qsa('[data-chapter]');

/* ---------------------------------------------------------- */
/* loader                                                      */
/* ---------------------------------------------------------- */
const loader = qs('.loader');
const loaderBar = qs('.loader-bar i');
let loaderPct = 0;
function setLoad(p) {
  loaderPct = Math.max(loaderPct, p);
  if (loaderBar) loaderBar.style.width = (loaderPct * 100).toFixed(0) + '%';
}
function finishLoad() {
  setLoad(1);
  if (!loader) return;
  setTimeout(() => {
    loader.classList.add('done');
    root.classList.add('is-ready');
    body.classList.add('hero-in');
    if (loader.parentNode) setTimeout(() => loader.remove(), 1200);
  }, reduced ? 0 : 260);
}

/* ---------------------------------------------------------- */
/* text splitting                                              */
/* ---------------------------------------------------------- */
/* Words only — never letters. Arabic joins its letters, so
   splitting into characters would break every word. */
function splitWords(el) {
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  const words = text.split(' ');
  el.textContent = '';
  const frag = document.createDocumentFragment();
  words.forEach((w, i) => {
    const outer = document.createElement('span');
    outer.className = 'word';
    outer.style.display = 'inline-block';
    const inner = document.createElement('span');
    inner.className = 'w';
    inner.style.display = 'inline-block';
    inner.textContent = w;
    outer.appendChild(inner);
    frag.appendChild(outer);
    if (i < words.length - 1) frag.appendChild(document.createTextNode(' '));
  });
  el.appendChild(frag);
  return qsa('.w', el);
}

/* hero headline lines: keep the markup, animate the inner span */
function prepareLines() {
  qsa('.hero-title .line > span').forEach((span, i) => {
    span.style.setProperty('--d', 90 + i * 110 + 'ms');
  });
}

/* ---------------------------------------------------------- */
/* reveals                                                     */
/* ---------------------------------------------------------- */
const revealTargets = qsa('.rv');
if ('IntersectionObserver' in window && !reduced) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }
  );
  revealTargets.forEach((el, i) => {
    if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', (i % 4) * 70 + 'ms');
    io.observe(el);
  });
} else {
  revealTargets.forEach((el) => el.classList.add('in'));
}

/* ---------------------------------------------------------- */
/* manifesto: one word lit per step of scroll                  */
/* ---------------------------------------------------------- */
const manifesto = qs('.manifesto-text');
let manifestoWords = [];
if (manifesto) manifestoWords = splitWords(manifesto);

/* ---------------------------------------------------------- */
/* work rail: pinned horizontal track                          */
/* ---------------------------------------------------------- */
const workSection = qs('.work');
const workPin = qs('.work-pin');
const workTrack = qs('.work-track');
let workShift = 0;
let workPinned = false;

function measureWork() {
  if (!workTrack || !workSection) return;
  workPinned = innerWidth >= 1000;
  if (!workPinned) {
    workSection.style.height = '';
    workTrack.style.setProperty('--shift', 0);
    workShift = 0;
    return;
  }
  /* the track's own width minus the viewport is how far it must travel */
  const style = getComputedStyle(workTrack);
  const gap = parseFloat(style.columnGap || style.gap || '0') || 0;
  const cards = qsa('.card', workTrack);
  const trackW = cards.reduce((sum, c) => sum + c.getBoundingClientRect().width, 0) + gap * Math.max(0, cards.length - 1);
  workShift = Math.max(0, trackW - workTrack.parentElement.getBoundingClientRect().width + 8);
  workTrack.style.setProperty('--shift', workShift.toFixed(1));
  workSection.style.height = workShift + innerHeight * 0.9 + 'px';
  if (workPin) workPin.style.height = '100vh';
}

/* ---------------------------------------------------------- */
/* process line                                                */
/* ---------------------------------------------------------- */
const stepsWrap = qs('.steps');
const steps = qsa('.step');

/* ---------------------------------------------------------- */
/* section progress helpers                                    */
/* ---------------------------------------------------------- */
function docProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  return max > 0 ? clamp(S.ys / max) : 0;
}

/* ---------------------------------------------------------- */
/* chapter rail + nav state                                    */
/* ---------------------------------------------------------- */
const chapterNum = qs('.chapter-num');
const chapterName = qs('.chapter-name');
const chapterFill = qs('.chapter-track i');
const progressFill = qs('.progress i');
const navLinks = qsa('.nav a');
let lastChapter = -1;

/* ---------------------------------------------------------- */
/* clock (Cairo)                                               */
/* ---------------------------------------------------------- */
const clockEl = qs('#clock');
function tickClock() {
  if (!clockEl) return;
  try {
    clockEl.textContent = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(new Date());
  } catch (e) {
    clockEl.textContent = '--:--:--';
  }
}

/* ---------------------------------------------------------- */
/* cursor + magnetic elements                                  */
/* ---------------------------------------------------------- */
const cursor = qs('.cursor');
const cursorDot = qs('.cursor-dot');
const CUR = { x: -100, y: -100, tx: -100, ty: -100 };
function initCursor() {
  if (!finePointer || !cursor || !cursorDot) return;
  body.classList.add('cursor-on');
  addEventListener('pointermove', (e) => {
    CUR.tx = e.clientX;
    CUR.ty = e.clientY;
    if (cursorDot) cursorDot.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
  }, { passive: true });
  qsa('a, button, .card, .cap, .why-item').forEach((el) => {
    el.addEventListener('pointerenter', () => body.classList.add('cursor-hot'));
    el.addEventListener('pointerleave', () => body.classList.remove('cursor-hot'));
  });
  qsa('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width - 0.5;
      const my = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `translate3d(${mx * 14}px,${my * 10}px,0)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* card sheen follows the pointer */
function initCardSheen() {
  qsa('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  });
}

/* ---------------------------------------------------------- */
/* logo slot                                                   */
/* ---------------------------------------------------------- */
/* The Rafiq logo file is dropped in as logo.svg (or .png) and
   appears in the header as soon as it exists. Nothing is drawn
   in its place while it is missing. */
function initLogo() {
  const img = qs('.brand-logo');
  if (!img) return;
  const src = img.getAttribute('data-src');
  if (!src) return;
  const probe = new Image();
  probe.onload = () => {
    img.src = src;
    img.hidden = false;
    const fb = qs('.brand-fallback');
    if (fb) fb.hidden = true;
    body.classList.add('has-logo');
  };
  probe.onerror = () => { /* no file yet: the text lockup stands */ };
  probe.src = src;
}

/* ---------------------------------------------------------- */
/* topbar behaviour                                            */
/* ---------------------------------------------------------- */
const topbar = qs('.topbar');
let lastTopbarY = 0;


/* ============================================================
   THE WORLD — one WebGL scene the camera flies through
   ============================================================ */
const canvas = qs('#scene');
const DEG = Math.PI / 180;

const TIER = (() => {
  if (reduced) return 'low';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const small = innerWidth < 900;
  if (small) return cores >= 8 && mem >= 6 ? 'mid' : 'low';
  return cores >= 6 && mem >= 4 ? 'high' : 'mid';
})();

const CFG = {
  high: { dpr: 1.75, msaa: 4, bloom: 2, dust: 2400, rings: 26, starSeg: 30, bevelSeg: 4 },
  mid: { dpr: 1.5, msaa: 2, bloom: 1, dust: 1500, rings: 20, starSeg: 22, bevelSeg: 3 },
  low: { dpr: 1.2, msaa: 0, bloom: 0, dust: 700, rings: 14, starSeg: 16, bevelSeg: 2 },
}[TIER];

/* the mark's bounding height in its own units: 2 x tip radius x the logo's
   slight vertical stretch. Everything that sizes the hero uses this. */
const STAR_H = 2.12;

const BRAND = {
  purple: new THREE.Color(0x852eff),
  orange: new THREE.Color(0xff7a32),
  acid: new THREE.Color(0xa7e95b),
  white: new THREE.Color(0xf5f5f5),
  bg: new THREE.Color(0x0b0c12),
};

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

class World {
  constructor(canvas) {
    this.ok = false;
    if (!canvas || !hasWebGL()) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas, antialias: false, alpha: false, stencil: false,
        depth: true, powerPreference: 'high-performance',
      });
    } catch (e) {
      return;
    }
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(BRAND.bg, 1);
    this.renderer.autoClear = true;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b0c12, 0.058);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 220);
    this.camera.position.set(0, 0.2, 7.6);

    this.quality = 1;
    this.flash = 0;
    this.bloomStrength = 0.95;
    this.dpr = Math.min(devicePixelRatio || 1, CFG.dpr);

    this.buildEnvironment();
    this.buildLights();
    this.buildHero();
    this.buildTunnel();
    this.buildCore();
    this.buildDust();
    this.buildRail();
    this.buildPost();

    this.resize();
    this.ok = true;
  }

  /* ---------- environment: painted studio, turned into a PMREM ---------- */
  buildEnvironment() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');

    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0.0, '#4a4f66');
    sky.addColorStop(0.3, '#191b28');
    sky.addColorStop(0.5, '#0a0b12');
    sky.addColorStop(0.68, '#06070b');
    sky.addColorStop(1.0, '#101219');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 512);

    /* soft studio band: the long specular streak chrome needs */
    const band = g.createLinearGradient(0, 186, 0, 306);
    band.addColorStop(0.0, 'rgba(228,232,255,0)');
    band.addColorStop(0.46, 'rgba(240,243,255,0.95)');
    band.addColorStop(0.56, 'rgba(240,243,255,0.9)');
    band.addColorStop(1.0, 'rgba(228,232,255,0)');
    g.fillStyle = band;
    g.fillRect(0, 186, 1024, 120);

    const blob = (x, y, r, color, alpha) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = alpha;
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    };
    blob(140, 205, 230, 'rgba(150,80,255,1)', 1);
    blob(160, 240, 95, 'rgba(205,170,255,1)', 0.95);
    blob(690, 150, 180, 'rgba(255,122,50,1)', 0.95);
    blob(706, 158, 74, 'rgba(255,196,160,1)', 0.9);
    blob(920, 330, 190, 'rgba(167,233,91,1)', 0.5);
    blob(430, 30, 280, 'rgba(255,255,255,1)', 0.6);
    blob(560, 430, 210, 'rgba(36,26,61,1)', 1);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    tex.dispose();
    this.scene.environment = this.env;
  }

  buildLights() {
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 7, 6);
    this.scene.add(key);
    const p1 = new THREE.PointLight(0x852eff, 40, 20, 2);
    p1.position.set(-4, 1.6, 2.4);
    this.scene.add(p1);
    const p2 = new THREE.PointLight(0xff7a32, 26, 20, 2);
    p2.position.set(4.6, -1.2, -2.2);
    this.scene.add(p2);
    const p3 = new THREE.PointLight(0xa7e95b, 16, 22, 2);
    p3.position.set(0, 3.4, -3);
    this.scene.add(p3);
  }

  glowTexture() {
    if (this._glowTex) return this._glowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0.0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.16, 'rgba(255,255,255,0.6)');
    rg.addColorStop(0.44, 'rgba(255,255,255,0.15)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this._glowTex = t;
    return t;
  }

  glow(color, size, opacity) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTexture(), color: new THREE.Color(color), transparent: true,
      opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.scale.setScalar(size);
    return sp;
  }

  /* ---------- station 0: the mark ---------- */
  /* The logo's star is four circular arcs: a point on each axis, the sides
     bowed in to 0.486 of the tip radius at 45 degrees. Those same arcs are
     rebuilt here, so the object in the hero is the brand's own shape and not
     a stock sparkle. */
  starGeometry(seg) {
    const R = 1;
    const r45 = 0.486;
    const p = r45 / Math.SQRT2;
    const c = (R * R - 2 * p * p) / (2 * (R - 2 * p));   /* arc centre, on the diagonal */
    const rho = Math.hypot(R - c, c);                     /* arc radius */
    const a1 = Math.atan2(-c, R - c);
    const a2 = Math.atan2(R - c, -c);

    const out = [];
    for (let k = 0; k < 4; k++) {
      const rot = (k * Math.PI) / 2;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      for (let i = 0; i < seg; i++) {
        const a = a1 + ((a2 - a1) * i) / seg;
        const x = c + Math.cos(a) * rho;
        const y = c + Math.sin(a) * rho;
        out.push([x * cr - y * sr, x * sr + y * cr]);
      }
    }

    /* a shallow cushion rather than a flat slab: the curved front is what gives
       the mark a highlight that travels across it instead of one flat wash */
    const n = out.length;
    const T = 0.095;     /* half the rim thickness */
    const H = 0.09;      /* front dome height above the rim */
    const HB = 0.055;    /* back dome height below it */
    /* a dome profile: z follows sqrt(1 - s^2) so the front reads as one polished
       curve rather than a cone, and enough rings that the highlight is unbroken */
    const RINGS = [1, 0.9, 0.78, 0.64, 0.48, 0.3];
    const ZF = RINGS.map((sc) => Math.sqrt(Math.max(0, 1 - sc * sc)));

    const verts = [];
    const idx = [];
    const push = (x, y, z) => {
      verts.push(x, y, z);
      return verts.length / 3 - 1;
    };
    const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);

    /* front dome */
    const front = [];
    RINGS.forEach((sc, k) => {
      const ring = [];
      const z = T + H * ZF[k];
      for (let i = 0; i < n; i++) ring.push(push(out[i][0] * sc, out[i][1] * sc, z));
      front.push(ring);
    });
    const apexF = push(0, 0, T + H);
    /* back dome */
    const back = [];
    RINGS.forEach((sc, k) => {
      const ring = [];
      const z = -T - HB * ZF[k];
      for (let i = 0; i < n; i++) ring.push(push(out[i][0] * sc, out[i][1] * sc, z));
      back.push(ring);
    });
    const apexB = push(0, 0, -T - HB);

    for (let k = 0; k < RINGS.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(front[k][i], front[k][j], front[k + 1][j], front[k + 1][i]);
        quad(back[k][i], back[k + 1][i], back[k + 1][j], back[k][j]);
      }
    }
    const last = RINGS.length - 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      idx.push(front[last][i], front[last][j], apexF);
      idx.push(back[last][i], apexB, back[last][j]);
      quad(front[0][i], back[0][i], back[0][j], front[0][j]);   /* rim wall */
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.center();
    /* the logo's vertical points run a little longer than its horizontal ones */
    geo.scale(1, 1.06, 1);
    geo.computeVertexNormals();
    return geo;
  }

  buildHero() {
    const g = new THREE.Group();
    this.hero = g;
    this.scene.add(g);

    /* lacquered lime: enough metal for the studio streak to run across the face,
       enough diffuse to stay the brand colour instead of turning grey */
    const mat = TIER === 'low'
      ? new THREE.MeshStandardMaterial({
          color: 0x9ae44a, metalness: 0.9, roughness: 0.16, envMapIntensity: 2.6,
          emissive: 0x0f1a05, emissiveIntensity: 1,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x9ae44a, metalness: 0.88, roughness: 0.18, envMapIntensity: 2.6,
          clearcoat: 0.7, clearcoatRoughness: 0.07,
          emissive: 0x0f1a05, emissiveIntensity: 1,
        });

    this.star = new THREE.Mesh(this.starGeometry(CFG.starSeg), mat);
    g.add(this.star);

    /* a violet aura behind it and a lime one closer in: the edge separates from
       the page without a hard outline */
    this.halo = this.glow(0x7a3dff, 3.0, 0.34);
    this.halo.position.z = -0.62;
    g.add(this.halo);
    this.haloLime = this.glow(0x9fe64a, 1.85, 0.2);
    this.haloLime.position.z = -0.3;
    g.add(this.haloLime);

    /* three lights that only the mark reads: a soft studio key in front of it,
       a violet rim from behind and above, a lime bounce from below so the lower
       points do not go flat */
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(1.6, 2.6, 5.5);
    g.add(key);
    /* a small bright source close in: the crisp highlight that reads as gloss */
    const spec = new THREE.PointLight(0xffffff, 20, 0, 2);
    spec.position.set(1.4, 1.8, 3.6);
    g.add(spec);
    const rim = new THREE.DirectionalLight(0x8f5bff, 3.6);
    rim.position.set(-3.4, 2.2, -3.6);
    g.add(rim);
    const bounce = new THREE.DirectionalLight(0xa7e95b, 1.2);
    bounce.position.set(2.2, -2.8, 2.6);
    g.add(bounce);
  }

  /* ---------- station 1: the tunnel the camera flies through ---------- */
  buildTunnel() {
    const g = new THREE.Group();
    this.tunnel = g;
    g.position.z = 0;
    this.scene.add(g);

    const geo = new THREE.TorusGeometry(3.05, 0.016, 6, 96);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const n = CFG.rings;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const palette = [BRAND.purple, BRAND.orange, BRAND.acid, new THREE.Color(0x9fb0ff)];
    for (let i = 0; i < n; i++) {
      const z = -30 - i * 1.25;
      e.set(0, 0, (i % 2 ? 0.06 : -0.05));
      q.setFromEuler(e);
      v.set(0, 0, z);
      m4.compose(v, q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m4);
      const c = palette[i % palette.length].clone().multiplyScalar(i % 4 === 3 ? 0.35 : 0.8);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    g.add(mesh);
    this.tunnelMesh = mesh;

    /* four guide rails so the tunnel reads as structure, not confetti */
    const railMat = new THREE.LineBasicMaterial({
      color: 0x6b4bff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const pts = [new THREE.Vector3(Math.cos(a) * 3.05, Math.sin(a) * 3.05, -29), new THREE.Vector3(Math.cos(a) * 3.05, Math.sin(a) * 3.05, -52)];
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), railMat));
    }
  }

  /* ---------- station 2: the core ---------- */
  buildCore() {
    const g = new THREE.Group();
    this.core = g;
    g.position.set(0, 0, -58);
    g.scale.setScalar(0.5);
    this.scene.add(g);

    this.coreWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.5, 1),
      new THREE.MeshBasicMaterial({ color: 0x6d3ff0, wireframe: true, transparent: true, opacity: 0.45 })
    );
    g.add(this.coreWire);

    this.coreInner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.0, 2),
      new THREE.MeshBasicMaterial({ color: 0x6a3bd8, transparent: true, opacity: 1 })
    );
    g.add(this.coreInner);

    this.coreHalo = this.glow(0x8f4dff, 5.5, 0.5);
    g.add(this.coreHalo);

    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.01, 6, 180),
      new THREE.MeshBasicMaterial({ color: 0xa7e95b, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending })
    );
    orbit.rotation.set(1.2, 0.4, 0.2);
    g.add(orbit);
    this.coreOrbit = orbit;
  }

  /* ---------- dust through the whole flight ---------- */
  buildDust() {
    const n = CFG.dust;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = 1.6 + Math.random() * 6.4;
      const th = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(th) * r;
      pos[i * 3 + 1] = Math.sin(th) * r * 0.8;
      pos[i * 3 + 2] = 12 - Math.random() * 76;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSize: { value: 0.06 }, uDpr: { value: 1 },
        uColor: { value: new THREE.Color(0xc7b8ff) }, uOpacity: { value: 0.55 },
      },
      vertexShader: `
        attribute float aSeed; uniform float uTime; uniform float uSize; uniform float uDpr;
        varying float vA;
        void main(){
          vec3 p = position;
          p.y += sin(uTime * 0.3 + aSeed * 6.283) * 0.3;
          p.x += cos(uTime * 0.24 + aSeed * 4.0) * 0.24;
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(uSize * uDpr * (320.0 / max(0.8, -mv.z)) * (0.55 + aSeed), 9.0);
          vA = 0.2 + 0.8 * abs(sin(uTime * 0.6 + aSeed * 9.0));
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uOpacity);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.dust = new THREE.Points(geo, mat);
    this.scene.add(this.dust);
  }

  /* ---------- the camera rail ---------- */
  buildRail() {
    this.rail = [
      { pos: [0, 0.15, 7.6], look: [0, 0, 0] },        /* 0 hero       */
      { pos: [0.85, 0.5, 8.7], look: [0, 0, 0] },      /* 1 manifesto  */
      { pos: [0.3, 0.1, 2.4], look: [0, 0, -8] },      /* 2 caps       */
      { pos: [0, 0, -22], look: [0, 0, -34] },         /* 3 work       */
      { pos: [0.6, 0.4, -40], look: [0, 0, -50] },     /* 4 why        */
      { pos: [0, 0, -49], look: [0, 0, -58] },         /* 5 process    */
      { pos: [1.2, 0.7, -50.5], look: [0, 0, -58] },   /* 6 sectors    */
      { pos: [0, 0, -52.5], look: [0, 0, -58] },       /* 7 final      */
    ];
    this._pos = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this.railX = 1;
    this.makeCurves();
  }

  makeCurves() {
    const xs = this.railX;
    const P = this.rail.map((r) => new THREE.Vector3(r.pos[0] * xs, r.pos[1], r.pos[2]));
    const L = this.rail.map((r) => new THREE.Vector3(r.look[0] * xs, r.look[1], r.look[2]));
    this.posCurve = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.3);
    this.lookCurve = new THREE.CatmullRomCurve3(L, false, 'catmullrom', 0.3);
  }

  /* ---------- post: bright pass, separable blur, composite ---------- */
  buildPost() {
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(quadGeo, null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const vs = `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.62 }, uKnee: { value: 0.42 } },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uThreshold; uniform float uKnee;
        varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float l = max(c.r, max(c.g, c.b));
          float w = smoothstep(uThreshold, uThreshold + uKnee, l);
          gl_FragColor = vec4(c * w, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) } },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 dir;
        varying vec2 vUv;
        void main(){
          vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227027;
          s += texture2D(tDiffuse, vUv + dir * 1.3846).rgb * 0.3162162;
          s += texture2D(tDiffuse, vUv - dir * 1.3846).rgb * 0.3162162;
          s += texture2D(tDiffuse, vUv + dir * 3.2308).rgb * 0.0702703;
          s += texture2D(tDiffuse, vUv - dir * 3.2308).rgb * 0.0702703;
          gl_FragColor = vec4(s, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });

    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tBloom: { value: null }, uBloom: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 },
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tBloom; uniform float uBloom; uniform float uFlash; uniform float uTime;
        varying vec2 vUv;
        void main(){
          vec3 b = texture2D(tBloom, vUv).rgb * uBloom;
          b += uFlash * vec3(0.36, 0.22, 0.55) * (1.0 - smoothstep(0.0, 0.9, length(vUv - 0.5)));
          gl_FragColor = vec4(b, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    });

    const rtOpts = { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false };
    this.rtScene = new THREE.WebGLRenderTarget(2, 2, { ...rtOpts, samples: 0 });
    this.rtA = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.rtB = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  }

  blit(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  /* ---------- sizing ---------- */
  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.w = w;
    this.h = h;
    this.dpr = Math.max(0.8, Math.min(devicePixelRatio || 1, CFG.dpr) * this.quality);
    const W = Math.max(2, Math.round(w * this.dpr));
    const H = Math.max(2, Math.round(h * this.dpr));

    this.renderer.setSize(W, H, false);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.rtScene.setSize(Math.max(2, Math.round(W / 2)), Math.max(2, Math.round(H / 2)));
    const bw = Math.max(2, Math.round(W / 2));
    const bh = Math.max(2, Math.round(H / 2));
    this.rtA.setSize(bw, bh);
    this.rtB.setSize(bw, bh);
    this.dust.material.uniforms.uDpr.value = this.dpr;

    const visH = 2 * Math.tan((this.camera.fov * DEG) / 2) * 7.6;
    const visW = visH * (w / h);
    const dir = dirSign();
    if (w < 900) {
      /* centre the cluster at 76% of the viewport height with a span of ~30% of it,
         measured in world units at the hero camera distance, so the band under the
         copy always contains it whatever the phone's aspect ratio */
      const halfH = Math.tan((this.camera.fov * DEG) / 2) * 7.6;
      /* fit the cluster into the band that is actually left under the copy: the English
         copy is taller than the Arabic, and a fixed fraction dropped the knot behind the
         buttons and the pillar chips */
      const copy = document.querySelector('.hero-copy');
      const copyBottom = copy ? copy.getBoundingClientRect().bottom : innerHeight * 0.55;
      const free = Math.max(0.15, 1 - copyBottom / innerHeight - 0.035);
      const spanFrac = Math.min(0.30, free * 0.94);
      const fC = Math.min(copyBottom / innerHeight + 0.035 + spanFrac / 2, 0.99 - spanFrac / 2);
      const span = spanFrac * 2 * halfH;
      this.hero.position.set(0, (1 - 2 * fC) * halfH, 0);
      this.hero.scale.setScalar((span * 0.88) / STAR_H);
      this.railX = 0.32;
      /* the tunnel fills a phone screen: pull it in and calm it down so the copy stays readable */
      this.tunnel.scale.setScalar(0.55);
      this.tunnelMesh.material.opacity = 0.3;
      this.coreHalo.scale.setScalar(4.5);
      /* on phones the core ends up behind body copy: park it in the lower-left corner,
         smaller and dimmer, so headings and paragraphs stay clean */
      this.core.position.set(-1.7, -0.95, -58);
      this.core.scale.setScalar(0.34);
      this.coreInner.material.opacity = 0.4;
      this.coreOrbit.material.opacity = 0.16;
    } else {
      const s = Math.min(visH * 0.56, visW * 0.3) / STAR_H;
      this.hero.position.set(-dir * visW * 0.25, -0.02, 0);
      this.hero.scale.setScalar(s);
      this.railX = 1;
      this.tunnel.scale.setScalar(1);
      this.tunnelMesh.material.opacity = 0.85;
      this.coreHalo.scale.setScalar(5.5);
      this.core.position.set(0, 0, -58);
      this.core.scale.setScalar(0.5);
      this.coreInner.material.opacity = 1;
      this.coreOrbit.material.opacity = 0.7;
    }
    this.makeCurves();
  }

  /* ---------- per-frame ---------- */
  update(dt, time, station, pointer, vel) {
    const N = this.rail.length - 1;
    const u = clamp(station / N);

    this.posCurve.getPoint(u, this._pos);
    this.lookCurve.getPoint(u, this._look);

    /* pointer parallax: strongest at the hero, gone once we fly */
    const near = 1 - clamp(station / 1.7);
    this.camera.position.set(
      this._pos.x + pointer.x * 0.42 * near,
      this._pos.y - pointer.y * 0.26 * near,
      this._pos.z + clamp(vel * -0.00006, -0.5, 0.5)
    );
    this.camera.lookAt(this._look);

    /* the mark: one slow turn in its own plane, a shallow tilt that keeps the
       bevelled edge catching light, and never edge-on to the camera */
    this.star.rotation.set(
      -0.22 + Math.sin(time * 0.21) * 0.05,
      0.42 + Math.sin(time * 0.27) * 0.18,
      time * 0.2 + station * 0.35
    );
    this.star.scale.setScalar(1 + Math.sin(time * 0.8) * 0.012);
    this.halo.material.opacity = 0.3 + Math.sin(time * 0.9) * 0.05;
    this.halo.scale.setScalar(3.0 + Math.sin(time * 0.7) * 0.12);
    this.haloLime.material.opacity = 0.17 + Math.sin(time * 1.1 + 1.2) * 0.04;

    /* tunnel + core */
    this.tunnelMesh.rotation.z = time * 0.05;
    this.coreWire.rotation.set(time * 0.18, time * 0.24, 0);
    this.coreInner.rotation.set(-time * 0.3, time * 0.22, 0);
    this.coreInner.scale.setScalar(1 + Math.sin(time * 1.4) * 0.05);
    this.coreHalo.scale.setScalar(5.5 + Math.sin(time * 0.9) * 0.35);
    this.coreOrbit.rotation.z = time * 0.2;

    this.dust.material.uniforms.uTime.value = time;
    this.dust.rotation.y = time * 0.012;

    /* grade: more bloom at the end, and a flare into the closing CTA */
    const flare = clamp((station - 6.35) / 0.65);
    this.postMat.uniforms.uTime.value = time;
    this.flash = flare * 0.45;
    this.bloomStrength = 0.95 + flare * 0.55;
  }

  render() {
    const r = this.renderer;
    const bloom = CFG.bloom > 0 && !this.noPost;

    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.06;

    if (this.noPost) {
      r.setRenderTarget(null);
      r.render(this.scene, this.camera);
      return;
    }

    if (bloom) {
      /* bloom source: the same frame, half resolution */
      r.setRenderTarget(this.rtScene);
      r.clear();
      r.render(this.scene, this.camera);

      this.brightMat.uniforms.tDiffuse.value = this.rtScene.texture;
      this.blit(this.brightMat, this.rtA);
      for (let i = 0; i < CFG.bloom; i++) {
        const spread = 1 + i * 1.6;
        this.blurMat.uniforms.tDiffuse.value = this.rtA.texture;
        this.blurMat.uniforms.dir.value.set(spread / this.rtA.width, 0);
        this.blit(this.blurMat, this.rtB);
        this.blurMat.uniforms.tDiffuse.value = this.rtB.texture;
        this.blurMat.uniforms.dir.value.set(0, spread / this.rtA.height);
        this.blit(this.blurMat, this.rtA);
      }
      this.postMat.uniforms.tBloom.value = this.rtA.texture;
      this.postMat.uniforms.uBloom.value = this.bloomStrength;
      this.postMat.uniforms.uFlash.value = this.flash;
    }

    /* the picture itself goes straight to the canvas, tone mapped by three */
    r.setRenderTarget(null);
    r.clear();
    r.render(this.scene, this.camera);

    if (bloom) {
      this.quad.material = this.postMat;
      r.autoClear = false;
      r.render(this.quadScene, this.quadCam);
      r.autoClear = true;
    }
  }
}

/* ---------------------------------------------------------- */
/* boot the world                                              */
/* ---------------------------------------------------------- */
let world = { ok: false };
try {
  world = new World(canvas);
} catch (e) {
  world = { ok: false };
}
if (!world.ok) root.classList.add('no-webgl');

/* ============================================================
   THE PAGE — one ticker drives the DOM and the world
   ============================================================ */
const heroSection = qs('.hero');
const heroCopy = qs('.hero-copy');
const manifestoSection = manifesto ? manifesto.closest('section') : null;
const stepsSection = stepsWrap ? stepsWrap.closest('section') : null;
const workPad = { top: 0, bottom: 0 };

const MEAS = new Map();
function measure() {
  S.vw = innerWidth;
  S.vh = innerHeight;
  measureWork();
  const cs = workSection ? getComputedStyle(workSection) : null;
  if (cs) {
    workPad.top = parseFloat(cs.paddingTop) || 0;
    workPad.bottom = parseFloat(cs.paddingBottom) || 0;
    if (workShift > 0) workSection.style.height = workShift + innerHeight + 'px';
  }
  sections.forEach((el) => {
    const r = el.getBoundingClientRect();
    MEAS.set(el, { top: r.top + scrollY, h: r.height });
  });
}

function progOf(el) {
  const m = el && MEAS.get(el);
  if (!m) return 0;
  return clamp((S.y + S.vh - m.top) / (m.h + S.vh));
}

function stationFromScroll(y) {
  if (!sections.length) return 0;
  const focus = y + S.vh * 0.12;
  let idx = 0;
  for (let i = 0; i < sections.length; i++) {
    const m = MEAS.get(sections[i]);
    if (m && m.top <= focus) idx = i;
  }
  const cur = MEAS.get(sections[idx]);
  const nxt = MEAS.get(sections[idx + 1]);
  let f = 0;
  if (cur && nxt) f = clamp((focus - cur.top) / Math.max(1, nxt.top - cur.top));
  return idx + smooth(f);
}

/* ---------------------------------------------------------- */
/* DOM paint                                                   */
/* ---------------------------------------------------------- */
function updateDOM() {
  const y = S.y;

  if (topbar) {
    topbar.classList.toggle('scrolled', y > 40);
    if (y > 260 && y > lastTopbarY + 6) topbar.classList.add('hide');
    else if (y < lastTopbarY - 6 || y < 120) topbar.classList.remove('hide');
  }
  lastTopbarY = y;

  if (progressFill) progressFill.style.width = (S.progress * 100).toFixed(2) + '%';

  /* chapter rail */
  const idx = Math.min(sections.length - 1, Math.max(0, Math.floor(S.station + 0.35)));
  if (idx !== lastChapter && sections[idx]) {
    lastChapter = idx;
    const el = sections[idx];
    if (chapterNum) chapterNum.textContent = String(idx + 1).padStart(2, '0');
    if (chapterName) chapterName.textContent = el.getAttribute('data-chapter') || '';
    const id = el.id;
    navLinks.forEach((a) => a.classList.toggle('active', id && a.getAttribute('href') === '#' + id));
  }
  if (chapterFill && sections[idx]) {
    const p = progOf(sections[idx]);
    chapterFill.style.height = (clamp(p) * 100).toFixed(1) + '%';
  }

  /* hero copy drifts up and out as the camera leaves */
  if (heroCopy && heroSection) {
    const e = clamp(y / (S.vh * 0.9));
    heroCopy.style.transform = `translate3d(0,${(-72 * e).toFixed(1)}px,0)`;
    heroCopy.style.opacity = (1 - 0.92 * e).toFixed(3);
  }

  /* manifesto: one word lights per step */
  if (manifestoWords.length && manifestoSection) {
    const p = progOf(manifestoSection);
    const t = clamp((p - 0.18) / 0.58);
    const lit = t * manifestoWords.length;
    for (let i = 0; i < manifestoWords.length; i++) {
      const w = manifestoWords[i];
      const on = i < lit;
      if (w.classList.contains('on') !== on) w.classList.toggle('on', on);
      const hot = on && i >= lit - 1.6;
      if (w.classList.contains('hot') !== hot) w.classList.toggle('hot', hot);
    }
  }

  /* pinned work rail */
  if (workShift > 0 && workTrack && workSection) {
    const m = MEAS.get(workSection);
    const p = m ? clamp((y - m.top) / workShift) : 0;
    workTrack.style.setProperty('--p', p.toFixed(4));
  }

  /* process line */
  if (stepsWrap && stepsSection) {
    const p = progOf(stepsSection);
    stepsWrap.style.setProperty('--pp', p.toFixed(3));
    const active = Math.min(steps.length - 1, Math.floor(p * steps.length * 1.02));
    steps.forEach((s, i) => {
      const on = i <= active && p > 0.06;
      if (s.classList.contains('on') !== on) s.classList.toggle('on', on);
    });
  }

  /* cursor ring */
  if (cursor && body.classList.contains('cursor-on')) {
    CUR.x = damp(CUR.x, CUR.tx, 16, S.dt);
    CUR.y = damp(CUR.y, CUR.ty, 16, S.dt);
    cursor.style.transform = `translate3d(${CUR.x.toFixed(1)}px,${CUR.y.toFixed(1)}px,0)`;
  }
}

/* ---------------------------------------------------------- */
/* the loop                                                    */
/* ---------------------------------------------------------- */
let prevY = scrollY;
let last = performance.now();
let running = true;
let fpsFrames = 0;
let fpsClock = 0;
let adapts = 0;

function adapt(dt) {
  fpsFrames++;
  fpsClock += dt;
  if (fpsFrames < 100) return;
  const fps = fpsFrames / fpsClock;
  fpsFrames = 0;
  fpsClock = 0;
  if (fps < 44 && adapts < 2 && world.ok) {
    adapts++;
    world.quality = Math.max(0.62, world.quality * 0.8);
    world.resize();
  }
}

function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  S.dt = dt;
  S.time += dt;

  S.y = scrollY;
  const rawVel = (S.y - prevY) / dt;
  prevY = S.y;
  S.vel = damp(S.vel, rawVel, 9, dt);
  S.ys = damp(S.ys, S.y, 11, dt);
  S.progress = docProgress();
  S.station = stationFromScroll(S.y);
  S.pointer.x = damp(S.pointer.x, S.pointer.tx, 4.5, dt);
  S.pointer.y = damp(S.pointer.y, S.pointer.ty, 4.5, dt);

  updateDOM();

  if (world.ok) {
    world.update(dt, S.time, S.station, S.pointer, S.vel);
    world.render();
    adapt(dt);
  }

  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------- */
/* wiring                                                      */
/* ---------------------------------------------------------- */
addEventListener('pointermove', (e) => {
  S.pointer.tx = (e.clientX / innerWidth) * 2 - 1;
  S.pointer.ty = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

let resizeTimer = 0;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (world.ok) world.resize();
    measure();
    if (reduced && world.ok) {
      world.update(0, 1.4, stationFromScroll(scrollY), { x: 0, y: 0 }, 0);
      world.render();
    }
  }, 140);
}
addEventListener('resize', onResize);
addEventListener('orientationchange', onResize);

document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  if (running) {
    last = performance.now();
    requestAnimationFrame(frame);
  }
});

/* smooth in-page anchors that respect the fixed header */
qsa('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (!id || id === '#') return;
    const target = qs(id);
    if (!target) return;
    e.preventDefault();
    const top = target.getBoundingClientRect().top + scrollY - 8;
    scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  });
});

/* ---------------------------------------------------------- */
/* go                                                          */
/* ---------------------------------------------------------- */
prepareLines();
initCursor();
initCardSheen();
initLogo();
tickClock();
setInterval(tickClock, 1000);
measure();

if (devY !== null) {
  scrollTo(0, devY);
  S.y = scrollY;
  S.ys = S.y;
  prevY = S.y;
  S.station = stationFromScroll(S.y);
  S.progress = docProgress();
}

if (reduced) {
  root.classList.add('is-ready');
  body.classList.add('hero-in');
  if (loader) loader.remove();
  if (world.ok) {
    world.update(0, 1.4, S.station, { x: 0, y: 0 }, 0);
    world.render();
  }
} else {
  requestAnimationFrame(frame);
}

/* first paint of the loader: fonts + the first world frame */
const startReady = () => {
  setLoad(0.45);
  const done = () => {
    if (world.ok) {
      world.update(0.016, 1.2, stationFromScroll(scrollY), { x: 0, y: 0 }, 0);
      world.render();
    }
    measure();
    setLoad(0.85);
    setTimeout(finishLoad, 120);
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(done).catch(done);
  } else {
    setTimeout(done, 220);
  }
};
if (DEV) {
  setLoad(1);
  finishLoad();
} else {
  startReady();
}

addEventListener('load', () => {
  measure();
});

/* a small hook for stills: render the world at a chosen station */
window.__rafiq = {
  world,
  THREE,
  station(n) {
    if (!world.ok) return false;
    S.station = n;
    world.update(0.016, 2.0, n, { x: 0, y: 0 }, 0);
    world.render();
    return true;
  },
  info() {
    return world.ok ? { tier: TIER, dpr: world.dpr, w: world.w, h: world.h } : { tier: 'none' };
  },
};
