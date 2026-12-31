// The Bible Map engine: draws the map on a canvas, runs the slider and fills the side panel.
// pages/BibleMap.jsx mounts it. Data: geo.json (regions, coasts, rivers), history.json (kings, events,
// journeys, places, verses) and data/mapChapters.js (the year and place of each chapter).
//   Years mode: the slider runs from 930 to 530 BC.  Books mode: it runs through one book's chapters.
// Coordinates on the canvas are screen pixels, so pointer positions come from getBoundingClientRect (see utils/zoom.js).
import { MAP_BOOKS, mapChapter, mapChapters } from '../data/mapChapters.js';
import { pageZoom } from '../utils/zoom.js';

// Pages in the app with more about a kingdom.
const OWNER_PAGE = {
  assyria: '/empire/assyria',
  babylon: '/empire/babylon',
  persia: '/empire/persia',
  kush: '/nation/cushites',
  aram: '/nation/arameans',
  phoenicia: '/nation/phoenicians',
  philistia: '/nation/philistines',
  ammon: '/nation/ammonites',
  moab: '/nation/moabites',
  edom: '/nation/edomites',
  media: '/nation/medes',
};

const svg = (d) => `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="${d}"/></svg>`;
const MARKUP = `
<div class="bm-map" data-el="map">
  <canvas data-el="cv" role="img" aria-label="Map of the ancient Near East for the chosen year. The panel lists the same information as text."></canvas>
  <div class="bm-when" data-el="when"><div class="bm-yr" data-el="yr"></div><div class="bm-era" data-el="era"></div></div>
  <div class="bm-find" data-el="find">${svg('M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM13.5 13.5l4 4')}
    <input data-el="q" type="search" autocomplete="off" placeholder="King, city or chapter" aria-label="Search the map for a king, place, event or Bible chapter">
    <div class="bm-res" data-el="res" hidden></div></div>
  <div class="bm-views"><button type="button" data-el="vAll">Region</button><button type="button" data-el="vIsr">Israel and Judah</button></div>
  <div class="bm-zoom"><button type="button" data-el="zo" aria-label="Zoom out">${svg('M4 10h12')}</button><button type="button" data-el="zi" aria-label="Zoom in">${svg('M4 10h12M10 4v12')}</button></div>
</div>
<section class="bm-time" aria-label="Timeline">
  <div class="bm-row">
    <div class="bm-mode" role="group" aria-label="Move through"><button type="button" data-el="m-years">Years</button><button type="button" data-el="m-books">Books</button></div>
    <select class="bm-book" data-el="book" aria-label="Book" hidden></select>
    <div class="bm-jump" data-el="jump"></div>
    <div class="bm-play"><button type="button" data-el="prev">${svg('M14 4.5v11L6 10zM4.5 5v10')}</button><button type="button" class="go" data-el="play"></button><button type="button" data-el="next">${svg('M6 4.5v11l8-5.5zM15.5 5v10')}</button></div>
  </div>
  <div class="bm-scrub" data-el="scrub"><div class="bm-bars" data-el="bars" aria-hidden="true"></div><i class="bm-ph" data-el="ph"></i><input data-el="sl" type="range" step="1"></div>
</section>
<aside class="bm-panel" data-el="panel" aria-label="Details">
  <div class="bm-top"><button type="button" class="bm-grab" data-el="grab" aria-label="Expand or shrink this panel"></button>
    <div class="bm-tabs" data-el="tabs"><button type="button" data-t="now">Now</button><button type="button" data-t="kings">Kings</button><button type="button" data-t="key">Map key</button></div></div>
  <div class="bm-body" data-el="body"></div>
</aside>`;

// opts: geo, history, relief (image url), start ({y} or {b, c}), getBook, getChapter(bookId, ch), chapterLink(name, ch),
//       levels, getLevel, setLevel, onState({y} or {b, c})
export function mountMap(root, opts) {
  root.innerHTML = MARKUP;
  const els = {};
  root.querySelectorAll('[data-el]').forEach((e) => {
    els[e.dataset.el] = e;
  });

  const $ = (i) => els[i],
    esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const KIND = {
    exile: ['Exile', [], 4],
    return: ['Return', [], 4],
    army: ['Army', [7, 6], 2.6],
    people: ['Journey', [0.1, 7], 4],
    settlers: ['Resettled', [14, 6], 3],
  };
  const SKIN = [
    {
      land: '#efe8da',
      sea: '#cfd8da',
      shore: '#a9b4b4',
      river: '#8ea3a8',
      ink: '#221f1a',
      back: '#fffdf8',
      halo: '#fffdf8b0',
      ret: '#8f6514',
      rel: 0.3,
      mode: 'multiply',
    },
    {
      land: '#2a2e37',
      sea: '#0f1115',
      shore: '#454a57',
      river: '#59657d',
      ink: '#ece8df',
      back: '#14161b',
      halo: '#14161bb8',
      ret: '#ffe3a3',
      rel: 0.36,
      mode: 'soft-light',
    },
  ];
  let S;
  const skin = () => {
    S = SKIN[document.documentElement.dataset.theme === 'light' ? 0 : 1];
  };
  skin();
  const wide = () => getComputedStyle($('grab')).display === 'none',
    line = (k) =>
      `<svg class="mv" width="30" height="4" style="color:${k === 'return' ? 'var(--bm-ret)' : 'inherit'}"><path d="M2 2h26" style="stroke-width:${KIND[k][2]};stroke-dasharray:${KIND[k][1].join(' ') || 'none'}"/></svg>`;
  const ICON = {
    play: '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M6 3.800v12.400l10-6.200z"/></svg>',
    pause: '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M6.500 4.500v11M13.500 4.500v11" style="stroke-width:3.500"/></svg>',
  };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const { geo: G, history: H, getBook, getChapter, chapterLink } = opts;
  let Y = 722,
    tab = 'now',
    mode = 'years',
    book = '2kings',
    ch = 17,
    dead = false,
    tween = 0,
    view = null,
    playing = 0,
    cur = [],
    evYears = [],
    sel = null;
  const cv = $('cv'),
    cx = cv.getContext('2d'),
    tr = document.createElement('canvas'),
    tx = tr.getContext('2d'),
    old = document.createElement('canvas');
  let W = 0,
    HT = 0,
    dpr = 1,
    cam = { x: 0, y: 0, k: 10 },
    fade = 0,
    dirty = true,
    stripes = {};
  const PX = (l) => l,
    PY = (d) => (-Math.log(Math.tan(Math.PI / 4 + (d * Math.PI) / 360)) * 180) / Math.PI;
  const sx = (l) => (PX(l) - cam.x) * cam.k + W / 2,
    sy = (d) => (PY(d) - cam.y) * cam.k + HT / 2;
  const ring = (p, r, close) => {
    r.forEach((c, i) => p[i ? 'lineTo' : 'moveTo'](PX(c[0]), PY(c[1])));
    close && p.closePath();
  };
  const P = {};

  function build() {
    P.reg = G.polys.map((ps) => {
      if (!ps) return null;
      const p = new Path2D();
      ps.forEach((r) => ring(p, r, 1));
      return p;
    });
    P.area = G.polys.map((ps) =>
      ps
        ? ps.reduce(
            (s, r) =>
              s +
              Math.abs(
                r.reduce((a, c, i) => {
                  const n = r[(i + 1) % r.length];
                  return a + c[0] * n[1] - n[0] * c[1];
                }, 0) / 2,
              ),
            0,
          )
        : 0,
    );
    P.edge = G.edges.map((e) => {
      const p = new Path2D();
      ring(p, e[2]);
      return p;
    });
    P.sea = new Path2D();
    G.sea.forEach((r) => ring(P.sea, r, 1));
    P.lake = new Path2D();
    G.lakes.forEach((r) => ring(P.lake, r, 1));
    P.riv = [0, 1, 2].map((z) => {
      const p = new Path2D();
      G.rivers.filter((r) => r[0] == z).forEach((r) => ring(p, r[1]));
      return p;
    });
    H.moves.forEach((m) => {
      const c = m.c.map((q) => [PX(q[0]), PY(q[1])]),
        o = [];
      for (let i = 0; i < c.length - 1; i++) {
        const a = c[i - 1] || c[i],
          b = c[i],
          d = c[i + 1],
          e = c[i + 2] || d;
        for (let t = 0; t < 1; t += 0.05) {
          const f = (j) =>
            0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t);
          o.push([f(0), f(1)]);
        }
      }
      o.push(c[c.length - 1]);
      m.s = o;
    });
    H.places.forEach((p) => {
      p.x = PX(p.c[0]);
      p.w = PY(p.c[1]);
    });
    evYears = [...new Set(H.events.map((e) => e.y))].sort((a, b) => b - a);
  }
  const stateAt = (y) =>
    G.hist.map((h) => {
      let r = h[0];
      for (const q of h) if (q[0] <= -y) r = q;
      return r;
    });
  function stripe(c) {
    if (!stripes[c]) {
      const s = document.createElement('canvas');
      s.width = s.height = 9 * dpr;
      const g = s.getContext('2d');
      g.scale(dpr, dpr);
      g.strokeStyle = c;
      g.lineWidth = 2;
      for (const o of [-9, 0, 9]) {
        g.beginPath();
        g.moveTo(o - 1, 10);
        g.lineTo(o + 10, -1);
        g.stroke();
      }
      stripes[c] = s;
    }
    return stripes[c];
  }
  const col = (o) => H.owners[o].c,
    MINOR = new Set(['hamath', 'neohittite', 'urartu', 'mannea', 'cilicia', 'tabal', 'phrygia', 'lydia', 'greeks', 'cyprus']);
  function paintLand() {
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.clearRect(0, 0, tr.width, tr.height);
    const k = cam.k * dpr,
      ox = (W / 2 - cam.x * cam.k) * dpr,
      oy = (HT / 2 - cam.y * cam.k) * dpr;
    tx.setTransform(k, 0, 0, k, ox, oy);
    tx.lineWidth = 1.2 / cam.k;
    tx.lineJoin = 'round';
    cur.forEach((s, i) => {
      if (!s[1] || !P.reg[i]) return;
      tx.globalAlpha = MINOR.has(s[1]) ? 0.42 : 1;
      tx.fillStyle = tx.strokeStyle = col(s[1]);
      tx.fill(P.reg[i]);
      tx.stroke(P.reg[i]);
    });
    cur.forEach((s, i) => {
      if (!s[2] || !s[1] || !P.reg[i]) return;
      const p = tx.createPattern(stripe(col(s[2])), 'repeat');
      p.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, -ox / k, -oy / k]));
      tx.globalAlpha = 1;
      tx.fillStyle = p;
      tx.fill(P.reg[i]);
    });
    tx.globalAlpha = 1;
  }
  function text(c, s, x, y, size, o = {}) {
    c.font = `${o.w || 700} ${size}px ${o.f || '"Work Sans",Arial,sans-serif'}`;
    c.textAlign = o.al || 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = o.halo || 3;
    c.strokeStyle = S.halo;
    c.strokeText(s, x, y);
    c.fillStyle = S.ink;
    c.fillText(s, x, y);
  }
  const moving = () => H.moves.filter((m) => Y <= m.a && Y >= m.b - 2);
  function draw(t) {
    const c = cx,
      k = cam.k * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const world = () => c.setTransform(k, 0, 0, k, (W / 2 - cam.x * cam.k) * dpr, (HT / 2 - cam.y * cam.k) * dpr);
    c.fillStyle = S.land;
    c.fillRect(0, 0, cv.width, cv.height);
    if (dirty) paintLand();
    const f = fade ? Math.min(1, (t - fade) / 380) : 1;
    if (f >= 1) fade = 0;
    if (f < 1) {
      c.globalAlpha = 0.88 * (1 - f);
      c.drawImage(old, 0, 0);
    }
    c.globalAlpha = 0.88 * (f < 1 ? 0.35 + 0.65 * f : 1);
    c.drawImage(tr, 0, 0);
    c.globalAlpha = 1;
    world();
    if (P.img) {
      c.globalCompositeOperation = S.mode;
      c.globalAlpha = S.rel;
      const y0 = PY(44),
        y1 = PY(20);
      c.drawImage(P.img, 24, y0, 34, y1 - y0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    c.lineCap = c.lineJoin = 'round';
    G.edges.forEach((e, i) => {
      const a = cur[e[0]],
        b = cur[e[1]];
      if (a[1] === b[1] || (!a[1] && !b[1])) return;
      const wild = !a[1] || !b[1],
        un = a[3] || b[3];
      if (wild && !un) return;
      c.setLineDash(un ? [3 / cam.k, 4 / cam.k] : []);
      c.lineWidth = (un ? 1.6 : 2) / cam.k;
      c.strokeStyle = wild ? col(a[1] || b[1]) : S.land;
      c.stroke(P.edge[i]);
    });
    c.setLineDash([]);
    c.fillStyle = S.sea;
    c.fill(P.sea, 'evenodd');
    c.fill(P.lake, 'evenodd');
    c.strokeStyle = S.shore;
    c.lineWidth = 1 / cam.k;
    c.stroke(P.sea);
    c.stroke(P.lake);
    c.strokeStyle = S.river;
    c.lineWidth = 1.3 / cam.k;
    c.stroke(P.riv[2]);
    if (cam.k > 26) {
      c.lineWidth = 1.4 / cam.k;
      c.stroke(P.riv[1]);
    }
    if (cam.k > 42) {
      c.lineWidth = 0.8 / cam.k;
      c.stroke(P.riv[0]);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const boxes = [
        [0, 0, W, 54],
        [0, 54, $('when').offsetWidth * zf() + 30, ($('when').offsetTop + $('when').offsetHeight) * zf() + 4],
        [0, HT - 50, W, HT],
      ],
      free = (x, y, w, h) => {
        const b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
        if (b[2] < 0 || b[0] > W || b[3] < 0 || b[1] > HT || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]))
          return false;
        boxes.push(b);
        return true;
      };
    // movements
    const mv = moving();
    mv.forEach((m) => {
      const s = m.s.map((q) => [(q[0] - cam.x) * cam.k + W / 2, (q[1] - cam.y) * cam.k + HT / 2]),
        [, ds, lw] = KIND[m.k],
        cl = m.k == 'return' ? S.ret : S.ink;
      const path = () => {
        c.beginPath();
        s.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
        c.stroke();
      };
      c.strokeStyle = S.halo;
      c.lineWidth = lw + (sel === m ? 8 : 3);
      c.setLineDash([]);
      path();
      c.strokeStyle = cl;
      c.lineWidth = lw + (sel === m ? 1.5 : 0);
      c.setLineDash(ds);
      path();
      c.setLineDash([]);
      const e = s[s.length - 1],
        b = s[Math.max(0, s.length - 8)],
        an = Math.atan2(e[1] - b[1], e[0] - b[0]);
      c.save();
      c.translate(e[0], e[1]);
      c.rotate(an);
      c.beginPath();
      c.moveTo(-10, -8);
      c.lineTo(1, 0);
      c.lineTo(-10, 8);
      c.lineWidth = 7;
      c.strokeStyle = S.halo;
      c.stroke();
      c.lineWidth = 3.6;
      c.strokeStyle = cl;
      c.stroke();
      c.restore();
      if (!still)
        for (let j = 0; j < 2; j++) {
          const u = ((t / 5200 + j / 2) % 1) * (s.length - 1),
            i = Math.floor(u),
            r = u - i,
            q = s[i],
            n = s[i + 1] || q;
          c.beginPath();
          c.arc(q[0] + (n[0] - q[0]) * r, q[1] + (n[1] - q[1]) * r, 4.5, 0, 7);
          c.fillStyle = S.back;
          c.fill();
          c.lineWidth = 2.5;
          c.strokeStyle = cl;
          c.stroke();
        }
    });
    // exile communities
    H.comm.forEach((m) => {
      if (Y > m.a || Y < m.b) return;
      const x = sx(m.c[0]),
        y = sy(m.c[1]);
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.fillStyle = S.halo;
      c.fill();
      c.beginPath();
      c.arc(x, y, 6.5, 0, 7);
      c.lineWidth = 2.5;
      c.strokeStyle = S.ink;
      c.stroke();
      c.beginPath();
      c.arc(x, y, 2.4, 0, 7);
      c.fillStyle = S.ink;
      c.fill();
      m._ = [x, y];
    });
    // kingdom labels
    const own = {};
    cur.forEach((s, i) => {
      if (!s[1]) return;
      const o = (own[s[1]] ??= { a: 0, x: 0, y: 0, p: [] });
      const n = G.seeds[i].length;
      G.seeds[i].forEach((q) => {
        const w = P.area[i] / n;
        o.a += w;
        o.x += q[0] * w;
        o.y += q[1] * w;
        o.p.push(q);
      });
    });
    const evs = [...new Set([...H.events.filter((e) => e.y === Y).map((e) => e.p), ...(mode === 'books' ? [here().place] : [])])];
    evs.forEach((n) => {
      const p = H.places.find((q) => q.n == n),
        x = sx(p.c[0]),
        y = sy(p.c[1]);
      boxes.push([x - 9, y - 9, x + 9, y + 9]);
    });
    Object.entries(own)
      .map(([n, o]) => ({ n, o, pr: n == 'judah' || n == 'israel' ? 1e4 : o.a }))
      .sort((a, b) => b.pr - a.pr)
      .forEach(({ n, o }) => {
        const mx = o.x / o.a,
          my = o.y / o.a;
        let b = o.p[0],
          bd = 1e9;
        for (const q of o.p) {
          const d = (q[0] - mx) ** 2 + (q[1] - my) ** 2;
          if (d < bd) {
            bd = d;
            b = q;
          }
        }
        if (bd < 0.6 && n != 'phoenicia') b = [mx, my];
        const key = n == 'judah' || n == 'israel',
          sz = Math.max(key ? 16 : 14, Math.min(26, Math.sqrt(o.a) * cam.k * 0.12));
        if (!key && Math.sqrt(o.a) * cam.k < 17) return;
        const nm = n == 'hamath' && cam.k < 20 ? '' : n == 'neohittite' ? (cam.k > 17 ? 'Small kingdoms' : '') : H.owners[n].n;
        if (!nm) return;
        c.font = `700 ${sz}px Spectral,Georgia,serif`;
        const w = c.measureText(nm).width;
        let lx = sx(b[0]);
        if (lx < -10 || lx > W + 10) return;
        lx = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, lx));
        for (const dy of [0, -sz * 0.9, sz * 0.9]) {
          if (free(lx, sy(b[1]) + dy, w + 6, sz)) {
            text(c, nm, lx, sy(b[1]) + dy, sz, { w: 700, f: 'Spectral,Georgia,serif' });
            break;
          }
        }
      });
    // places
    const lim = cam.k < 20 ? 0 : cam.k < 45 ? 1 : cam.k < 95 ? 2 : 3;
    const shown = [];
    H.places
      .map((p) => ({ p, e: evs.includes(p.n) || sel === p }))
      .sort((a, b) => b.e - a.e || a.p.z - b.p.z)
      .forEach(({ p, e }) => {
        p.on = false;
        if (!e && p.z > lim) return;
        const x = sx(p.c[0]),
          y = sy(p.c[1]);
        if (x < -20 || x > W + 20 || y < -20 || y > HT + 20 || (!e && !free(x, y, 9, 9))) return;
        p.on = true;
        shown.push([p, e, x, y]);
        c.beginPath();
        c.arc(x, y, e ? 8 : 2.8, 0, 7);
        c.fillStyle = S.ink;
        c.fill();
        c.lineWidth = e ? 3 : 1.5;
        c.strokeStyle = S.halo;
        c.stroke();
        if (e) {
          c.beginPath();
          c.arc(x, y, 3.2, 0, 7);
          c.fillStyle = S.back;
          c.fill();
        }
      });
    shown.forEach(([p, e, x, y]) => {
      const r = e ? 9 : 4.5,
        s = e ? 15 : 13;
      c.font = `${e ? 600 : 500} ${s}px "Work Sans",Arial,sans-serif`;
      const w = c.measureText(p.n).width;
      for (const [dx, dy] of [
        [r + 4 + w / 2, 0],
        [-(r + 4 + w / 2), 0],
        [0, -r - 9],
        [0, r + 10],
        [r + w / 2, -12],
        [r + w / 2, 13],
      ])
        if (free(x + dx, y + dy, w + 2, s - 2)) {
          text(c, p.n, x + dx, y + dy, s, { w: e ? 600 : 500 });
          break;
        }
    });
    dirty = false;
    return mv.length || fade;
  }
  const zf = () => pageZoom();
  let raf = 0;
  const tick = (t) => {
      raf = 0;
      if (!dead && W && draw(t) && (!still || fade)) kick();
    },
    kick = () => {
      raf ||= requestAnimationFrame(tick);
    },
    redraw = () => {
      dirty = true;
      kick();
    };
  function size() {
    const r = $('map').getBoundingClientRect();
    if (!r.width) return;
    const first = !W;
    W = r.width;
    HT = r.height;
    dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [cv, tr, old]) {
      c.width = W * dpr;
      c.height = HT * dpr;
    }
    stripes = {};
    if (first || !view) frameNow(first);
    dirty = true;
    draw(performance.now());
    kick();
  }
  const ALL = [29.5, 24.2, 53.5, 40.8],
    ISR = [33.9, 29.5, 37.3, 34.3];
  function fit(b) {
    tween = 0;
    const x0 = b[0],
      x1 = b[2],
      y0 = PY(b[3]),
      y1 = PY(b[1]);
    const top = wide() ? 64 : 120,
      h = HT - top - 42;
    let k = Math.min(W / (x1 - x0), h / (y1 - y0));
    if (b === ALL) k = Math.max(k, Math.min(W / 20, h / 13));
    cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (top - 42) / 2 / k, k };
    if (b === ALL && W / k < 22) cam.x = 40.3;
    clamp();
    redraw();
    seg(b === ALL ? 'vAll' : 'vIsr');
  }
  const seg = (i) => ['vAll', 'vIsr'].forEach((v) => $(v).setAttribute('aria-pressed', v === i));
  function clamp() {
    cam.k = Math.max(Math.max(W / 33.5, HT / (PY(20.2) - PY(43.8))), Math.min(420, cam.k));
    const hx = W / 2 / cam.k,
      hy = HT / 2 / cam.k;
    cam.x = Math.max(24.1 + hx, Math.min(57.9 - hx, cam.x));
    cam.y = Math.max(PY(43.9) + hy, Math.min(PY(20.1) - hy, cam.y));
  }
  function zoom(f, x = W / 2, y = HT / 2) {
    tween = 0;
    const wx = (x - W / 2) / cam.k + cam.x,
      wy = (y - HT / 2) / cam.k + cam.y;
    cam.k *= f;
    clamp();
    cam.x = wx - (x - W / 2) / cam.k;
    cam.y = wy - (y - HT / 2) / cam.k;
    clamp();
    view = 1;
    fade = 0;
    redraw();
    seg();
  }
  const go = (l, d, k) => glide({ x: PX(l), y: PY(d), k: Math.max(cam.k, k || cam.k) });
  // Move the view smoothly to a new spot.
  function glide(to) {
    const a = { ...cam };
    cam = to;
    clamp();
    const b = { ...cam };
    view = 1;
    seg();
    tween = 0;
    if (still || !W) return redraw();
    cam = a;
    const id = (tween = performance.now() + Math.random());
    const t0 = performance.now();
    const go2 = (now) => {
      if (dead || tween !== id) return;
      const u = Math.min(1, (now - t0) / 480),
        e = 1 - (1 - u) ** 3;
      cam = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, k: a.k * (b.k / a.k) ** e };
      redraw();
      if (u < 1) requestAnimationFrame(go2);
      else tween = 0;
    };
    requestAnimationFrame(go2);
  }
  // Books mode: show the chapter's place, and the whole route when the chapter tells of a journey.
  function frameChapter() {
    const c = here(),
      p = place(c.place),
      pts = [p.c];
    moving()
      .filter((m) => m.r.some(isHere))
      .forEach((m) => pts.push(...m.c));
    let x0 = Math.min(...pts.map((q) => q[0])),
      x1 = Math.max(...pts.map((q) => q[0])),
      y0 = Math.min(...pts.map((q) => q[1])),
      y1 = Math.max(...pts.map((q) => q[1]));
    const px = Math.max(1.6, (x1 - x0) * 0.12),
      py = Math.max(1.5, (y1 - y0) * 0.15);
    x0 -= px;
    x1 += px;
    y0 -= py;
    y1 += py;
    const top = wide() ? 64 : 120,
      h = Math.max(80, HT - top - 42),
      k = Math.min(W / (x1 - x0), h / (PY(y0) - PY(y1)), 60);
    return { x: (x0 + x1) / 2, y: (PY(y0) + PY(y1)) / 2 - (top - 42) / 2 / k, k };
  }
  function frameNow(first) {
    if (mode === 'books' && first) {
      cam = frameChapter();
      clamp();
      view = 1;
      seg();
    } else fit(ALL);
  }
  // pointer
  const xy = (e) => {
    const b = cv.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const pt = new Map();
  let moved = 0;
  cv.addEventListener('pointerdown', (e) => {
    tween = 0;
    cv.setPointerCapture(e.pointerId);
    pt.set(e.pointerId, xy(e));
    if (pt.size == 1) moved = 0;
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pt.get(e.pointerId);
    if (!p) return;
    const n = xy(e);
    if (pt.size == 1) {
      moved += Math.hypot(n[0] - p[0], n[1] - p[1]);
      if (moved > 6) {
        cam.x -= (n[0] - p[0]) / cam.k;
        cam.y -= (n[1] - p[1]) / cam.k;
        clamp();
        view = 1;
        fade = 0;
        redraw();
        seg();
      }
    } else {
      moved = 99;
      const o = [...pt.entries()].find((q) => q[0] != e.pointerId)[1],
        a = Math.hypot(p[0] - o[0], p[1] - o[1]),
        b = Math.hypot(n[0] - o[0], n[1] - o[1]);
      if (a > 0) zoom(b / a, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2);
    }
    pt.set(e.pointerId, n);
  });
  const up = (e) => {
    const had = pt.delete(e.pointerId);
    if (had && e.type == 'pointerup' && !pt.size && moved <= 6) tap(...xy(e));
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0016), ...xy(e));
    },
    { passive: false },
  );
  function tap(x, y) {
    stop();
    let b = null,
      bd = 20;
    H.places.forEach((p) => {
      if (!p.on) return;
      const d = Math.hypot(sx(p.c[0]) - x, sy(p.c[1]) - y);
      if (d < bd) {
        bd = d;
        b = p;
      }
    });
    if (b) return showPlace(b);
    const cm = H.comm.find((m) => Y <= m.a && m._ && Math.hypot(m._[0] - x, m._[1] - y) < 18);
    if (cm)
      return detail(
        `<h2>${esc(cm.t)}</h2><p>Descendants of the exiles lived here for generations. This marker stays on the map from ${cm.a} BC.</p>${refs(cm.r)}`,
      );
    let mm = null;
    bd = 14;
    moving().forEach((m) =>
      m.s.forEach((q) => {
        const d = Math.hypot((q[0] - cam.x) * cam.k + W / 2 - x, (q[1] - cam.y) * cam.k + HT / 2 - y);
        if (d < bd) {
          bd = d;
          mm = m;
        }
      }),
    );
    if (mm) return showMove(mm);
    const wx = (x - W / 2) / cam.k + cam.x,
      wy = (y - HT / 2) / cam.k + cam.y;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    if (cx.isPointInPath(P.sea, wx, wy, 'evenodd')) return;
    const i = P.reg.findIndex((p, j) => p && cur[j][1] && cx.isPointInPath(p, wx, wy));
    if (i >= 0) showOwner(cur[i][1], cur[i]);
  }
  // text panel
  const parse = (r) => {
    const g = r.match(/^(.+) (\d+):/);
    return g ? [g[1], +g[2]] : null;
  };
  const chap = (r) => {
    const g = parse(r),
      to = g && chapterLink(g[0], g[1]);
    return to ? `<a class="ln" href="#${to}">Open ${esc(g[0])} ${g[1]} ›</a>` : '';
  };
  const here = () => mapChapter(book, ch),
    bookName = () => getBook(book).name,
    isHere = (r) => {
      const g = parse(r);
      return g && g[0] === bookName() && g[1] === ch;
    };
  const refs = (a) =>
    a
      .map(
        (r) =>
          `<details class="r"><summary>${esc(r)}</summary><p>${H.verses[r].map((v) => `<sup>${v[0]}</sup>${esc(v[1])}`).join(' ')}</p>${chap(r)}</details>`,
      )
      .join('');
  const ca = (q, y) => (q ? 'about ' : '') + y + ' BC',
    alive = (k) => (k.a === k.b ? Y === k.a : Y <= k.a && Y > k.b),
    when = (k) => (k.a === k.b ? k.a + ' BC' : `${k.a}–${k.b} BC`);
  const jumpB = (y, s) => `<button class="ln" data-y="${y}">${esc(s)}</button>`;
  const sw = (o) => `<span class="sw" style="background:${col(o)}"></span>`;
  const kingHTML = (k) =>
    `<div class="it">${sw(k.o)}<strong>${esc(k.n)}</strong> <span class="soft">${esc(H.owners[k.o].n)}, ${when(k)}</span>${k.d ? `<p>${esc(k.d)}</p>` : ''}${k.v ? `<p class="soft">${{ good: 'The Bible’s verdict: did right in the eyes of the Lord', evil: 'The Bible’s verdict: did evil in the eyes of the Lord', mixed: 'The Bible’s verdict: mixed' }[k.v]}</p>` : ''}${refs(k.r)}${k.id ? `<a class="ln" href="#/kings?k=${k.id}">More about ${esc(k.n.replace(/ \(.*/, ''))} ›</a>` : ''}</div>`;
  const evHTML = (e) =>
    `<div class="it"><strong>${esc(e.t)}</strong> <span class="soft">${ca(e.q, e.y)}, <button class="ln" data-p="${esc(e.p)}">${esc(e.p)}</button></span><p>${esc(e.d)}</p>${refs(e.r)}</div>`;
  const mvHTML = (m, i) =>
    `<div class="it">${line(m.k)}<strong>${esc(m.t)}</strong> <span class="soft">${KIND[m.k][0]}, ${m.a === m.b ? m.a : m.a + '–' + m.b} BC</span><p>${esc(m.w)}. ${esc(m.d)}</p>${refs(m.r)}</div>`;
  const era = () => H.eras.filter((e) => e.y >= Y).pop();
  function now() {
    const e = era(),
      ev = H.events.filter((v) => v.y === Y || (mode === 'books' && v.r.some(isHere))),
      i = evYears.findIndex((v) => v < Y),
      nx = evYears[i],
      pv = evYears.filter((v) => v > Y).pop(),
      mv = moving(),
      ks = H.kings.filter(alive),
      main = ['israel', 'judah'],
      pr = H.prophets.filter((p) => Y <= p.a && Y >= p.b),
      ps = H.passages.filter((p) => Y <= p.y && Y >= p.z);
    const gone = {
      israel: 'The northern kingdom has fallen.',
      judah: Y <= 539 ? 'No king. Judah is a Persian province.' : 'No king. Judah is under Babylon.',
    };
    const ne = H.eras[H.eras.indexOf(e) + 1];
    const head =
      mode === 'books'
        ? chapterHead()
        : `<div class="bm-head"><h2>${esc(e.t)}</h2><span>${e.y} BC – ${ne ? ne.y : 530} BC</span></div><p>${esc(e.d)}</p>`;
    return `${head}
 ${ev.length ? `<h3>${mode === 'books' ? 'What was happening' : `What happened in ${Y} BC`}</h3>` + ev.map(evHTML).join('') : mode === 'books' ? '' : `<p>${pv ? jumpB(pv, `Last event: ${H.events.filter((v) => v.y === pv).pop().t} (${pv} BC)`) + '<br>' : ''}${nx ? jumpB(nx, `Next event: ${H.events.find((v) => v.y === nx).t} (${nx} BC)`) : ''}</p>`}
 ${mv.length ? `<h3>On the move</h3>` + mv.map(mvHTML).join('') : ''}
 <h3>Kings of Israel and Judah</h3>${main
   .map(
     (o) =>
       ks
         .filter((k) => k.o === o)
         .map(kingHTML)
         .join('') || `<div class="it">${sw(o)}<strong>${H.owners[o].n}</strong><p>${gone[o]}</p></div>`,
   )
   .join('')}
 ${
   pr.length
     ? `<h3>Prophets active</h3>` +
       pr
         .map(
           (p) => `<div class="it"><strong>${esc(p.n)}</strong> <span class="soft">to ${esc(p.w)}, about ${p.a}–${p.b} BC</span>${refs(p.r)}</div>`,
         )
         .join('')
         .replaceAll('to about', 'about')
     : ''
 }
 ${mode === 'years' && ps.length ? `<h3>Bible chapters set in this time</h3><div>${ps.map((p) => `<div class="it"><button class="ln" data-b="${esc(p.b)}" data-c="${p.c}" data-e="${p.e}">${esc(p.b)} ${p.c}${p.e > p.c ? '–' + p.e : ''}</button> <span class="soft">${esc(p.t)}</span></div>`).join('')}</div>` : ''}
 <h3>Rulers elsewhere</h3>${
   ks
     .filter((k) => !main.includes(k.o))
     .map(kingHTML)
     .join('') || '<p class="soft">None listed for this year.</p>'
 }`;
  }
  function chapterHead() {
    const c = here(),
      t = getChapter(book, ch),
      sure = { a: 'The date is an estimate.', g: 'This chapter isn’t dated. The map shows the period it belongs to.' }[c.sure] || '',
      pv = mapChapter(book, ch - 1);
    const jump = pv && pv.year < c.year ? `The story goes back from ${pv.year} BC to ${c.year} BC here.` : '',
      b = getBook(book),
      l = mapChapters(book);
    const gaps = [
      l[0].ch > 1 && ch === l[0].ch ? `Chapters 1–${l[0].ch - 1} come before 930 BC, so they aren’t on the map yet.` : '',
      l[l.length - 1].ch < b.chapters && ch === l[l.length - 1].ch ? `Later chapters come after 530 BC, so they aren’t on the map yet.` : '',
    ].join(' ');
    return `<div class="bm-head"><h2>${esc(b.name)} ${ch}</h2><span>${c.sure ? 'About ' : ''}${c.year} BC · ${esc(c.place)}</span></div>
 <div class="lv" role="group" aria-label="Reading level">${opts.levels.map((v) => `<button data-l="${v.id}" aria-pressed="${v.id === opts.getLevel()}">${v.label}</button>`).join('')}</div>
 ${t ? `<p class="sum">${esc(t)}</p>` : ''}<p class="soft">${c.span ? `Covers about ${c.span[0]}–${c.span[1]} BC. ` : ''}${esc([sure, c.note, jump, gaps].filter(Boolean).join(' '))}</p><a class="ln" href="#/book/${book}/${ch}">Open ${esc(b.name)} ${ch} ›</a>`;
  }
  function kingsTab() {
    const l = (o) =>
      `<div><h3>${sw(o)}${H.owners[o].n}</h3>${H.kings
        .map((k, i) => [k, i])
        .filter((q) => q[0].o === o)
        .map(([k, i]) => `<button data-k="${i}" aria-current="${alive(k)}">${esc(k.n)}<small>${when(k)}</small></button>`)
        .join('')}</div>`;
    return `<h2>Kings side by side</h2><p class="soft">Tap a king to jump to his reign. Dates follow the widely used system of Edwin Thiele, and other systems differ by a few years.</p><div class="kl">${['israel', 'judah', 'assyria', 'babylon', 'egypt', 'aram', 'media', 'persia'].map(l).join('')}</div>`;
  }
  function keyTab() {
    const used = [...new Set(cur.map((s) => s[1]).filter(Boolean))],
      st = (c, o) => `<span class="st" style="background:${o ? `repeating-linear-gradient(135deg,${c} 0 4px,${o} 4px 6px)` : c}"></span>`;
    return `<h2>How to read the map</h2><p>${st(col('judah'))}A solid colour is land a kingdom rules directly.</p><p>${st(col('judah'), col('assyria'))}Stripes mean a kingdom keeps its own king but answers to the empire whose colour is in the stripes.</p><p>Dashed borders are uncertain, or fade into desert and mountains. Uncoloured land had no state we can map.</p><p>Bright colours are the kingdoms closest to the Bible’s story. Smaller or more distant ones are grey.</p>
 <h3>Movements</h3>${Object.keys(KIND)
   .map((k) => `<p>${line(k)}${KIND[k][0]}</p>`)
   .join(
     '',
   )}<p><span class="sw" style="border:2.5px solid;box-shadow:inset 0 0 0 1.5px var(--bg),inset 0 0 0 9px;width:16px;height:16px;vertical-align:-3px"></span>Israelites or Judeans living in exile</p><p><span class="sw" style="border:5px solid;width:16px;height:16px;vertical-align:-3px"></span>Something happened here this year</p>
 <h3>Kingdoms in ${Y} BC</h3><div class="pl">${used.map((o) => `<button data-o="${o}">${sw(o)}${esc(H.owners[o].n)}</button>`).join('')}</div>
 <h3>How sure is this?</h3><p>Every border here is an approximation. Ancient kingdoms controlled towns and roads, not surveyed lines. The regions were drawn for this map from known cities and the years they changed hands, so treat them as a guide, not a survey.</p><p>Most major dates after 853 BC are firm to within a year or two, because Assyrian and Babylonian records can be tied to eclipses. Dates marked “about” are estimates. Routes follow the usual roads, since the Bible rarely describes them.</p><p>Joel is left out because scholars disagree by centuries about its date.</p><p>In Books mode the map shows when a chapter is set, or when a prophet spoke it, not when the book was written.</p>
 <h3>Sources</h3><p>Bible text: Berean Standard Bible, public domain. Bible places and verse lists: <a class="ln" href="https://www.openbible.info/geo/">OpenBible.info</a>, CC BY 4.0. Coasts, rivers and terrain: Natural Earth, public domain, showing modern shorelines. The Persian Gulf reached further north in ancient times.</p>`;
  }
  function detail(h) {
    $('body').innerHTML = `<button class="ln" data-back>‹ Back to ${mode === 'books' ? `${esc(bookName())} ${ch}` : Y + ' BC'}</button>` + h;
    $('panel').scrollTop = 0;
    mark('');
  }
  function showOwner(o, s) {
    const w = H.owners[o],
      to = OWNER_PAGE[o],
      k = H.kings.filter((q) => q.o === o && alive(q));
    detail(
      `<h2>${sw(o)}${esc(w.n)}</h2><p>${esc(w.d)}</p>${s && s[2] ? `<p><strong>In ${Y} BC this area answers to ${esc(H.owners[s[2]].n)}.</strong></p>` : ''}${s && s[3] ? '<p class="soft">Control of this area, or the date it changed, is uncertain.</p>' : ''}${to ? `<p><a class="ln" href="#${to}">Background on ${esc(w.n)} ›</a></p>` : ''}${k.length ? '<h3>Ruler this year</h3>' + k.map(kingHTML).join('') : ''}`,
    );
  }
  function showMove(m) {
    sel = m;
    detail(`<h2>${esc(m.t)}</h2>` + mvHTML(m));
    kick();
  }
  function showPlace(p) {
    sel = p;
    const ev = H.events.filter((e) => e.p === p.n);
    detail(
      `<h2>${esc(p.n)}</h2><p>${p.u ? `Today: ${esc(p.m)}.${p.s && p.s < 500 ? ' The location is debated.' : ''}` : esc(p.m)}</p>${ev.length ? `<h3>Events here</h3>${ev.map((e) => jumpB(e.y, `${ca(e.q, e.y)}: ${e.t}`)).join('<br>')}` : ''}${p.v ? `<h3>In the Old Testament</h3><p>Named in ${p.v} verse${p.v > 1 ? 's' : ''}.</p>${p.b.map((b) => `<div class="it"><strong>${esc(b[0])}</strong> ${esc(b[2].join(', '))}${b[1] > b[2].length ? ` <span class="soft">and ${b[1] - b[2].length} more</span>` : ''}</div>`).join('')}<p><a class="ln" href="${esc(p.u)}">Full list at OpenBible.info</a></p>` : ''}`,
    );
    kick();
  }
  const mark = (t) =>
    $('tabs')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t));
  function panel(top) {
    sel = null;
    $('body').innerHTML = { now, kings: kingsTab, key: keyTab }[tab]();
    mark(tab);
    if (top) $('panel').scrollTop = 0;
  }
  let pt0 = 0;
  function setY(y, quiet) {
    y = Math.max(530, Math.min(930, Math.round(y)));
    const n = stateAt(y),
      changed = cur.length && n.some((s, i) => s !== cur[i]);
    if (changed && W && !still) {
      old.getContext('2d').clearRect(0, 0, old.width, old.height);
      old.getContext('2d').drawImage(tr, 0, 0);
      fade = performance.now();
    }
    cur = n;
    Y = y;
    if (mode === 'years') {
      $('sl').value = -y;
      $('sl').setAttribute('aria-valuetext', y + ' BC');
      $('ph').style.left = (930 - y) / 4 + '%';
      $('bars')
        .querySelectorAll('b')
        .forEach((b) => b.classList.toggle('on', y <= +b.dataset.a && y > +b.dataset.b));
      $('jump')
        .querySelectorAll('button')
        .forEach((b) => {
          const on = +b.dataset.y === y;
          b.setAttribute('aria-current', on);
          if (on) $('jump').scrollTo({ left: b.offsetLeft - $('jump').offsetLeft - 24, behavior: still ? 'auto' : 'smooth' });
        });
    }
    $('yr').innerHTML = `${y}<small>BC</small>`;
    $('era').textContent = mode === 'books' ? `${bookName()} ${ch}` : era().t;
    redraw();
    if (tab === 'kings' && !quiet) tab = 'now';
    clearTimeout(pt0);
    pt0 = setTimeout(
      () => {
        if (dead) return;
        panel(1);
        if (!dead) opts.onState(mode === 'books' ? { b: book, c: ch } : { y: Y });
      },
      quiet ? 0 : 60,
    );
  }
  function stop() {
    playing = 0;
    clearTimeout(timer);
    $('play').innerHTML = ICON.play;
    $('play').setAttribute('aria-label', 'Play');
  }
  // ── Books mode ──
  const list = () => mapChapters(book);
  function setCh(c, quiet) {
    const l = list();
    ch = Math.max(l[0].ch, Math.min(l[l.length - 1].ch, c));
    const n = l.length,
      i = ch - l[0].ch;
    $('sl').value = ch;
    $('sl').setAttribute('aria-valuetext', `${bookName()} ${ch}`);
    $('ph').style.left = ((i + 0.5) / n) * 100 + '%';
    $('bars')
      .querySelectorAll('b')
      .forEach((b) => b.classList.toggle('on', ch >= +b.dataset.a && ch <= +b.dataset.b));
    setY(here().year, quiet);
    if (W) glide(frameChapter());
  }
  function setBook(id, c) {
    book = id;
    $('book').value = id;
    const l = list(),
      n = l.length,
      a = l[0].ch,
      z = l[n - 1].ch,
      sl = $('sl');
    sl.min = a;
    sl.max = z;
    sl.setAttribute('aria-label', 'Chapter');
    const secs = getBook(id)
        .sections.map((s) => [Math.max(s.start, a), Math.min(s.end, z), s.title])
        .filter((s) => s[0] <= s[1]),
      gap = [1, 2, 5, 10, 20].find((g) => n / g <= 9) || 25;
    const ticks = [...new Set([a, ...l.map((q) => q.ch).filter((q) => q % gap === 0 && q - a >= gap * 0.7 && z - q >= gap * 0.7), z])];
    $('bars').innerHTML =
      secs
        .map(
          ([p, q, t], i) =>
            `<b class="sec t${i % 3}" data-a="${p}" data-b="${q}" style="left:${((p - a) / n) * 100}%;width:calc(${((q - p + 1) / n) * 100}% - 2px)">${esc(t)}</b>`,
        )
        .join('') + ticks.map((q) => `<s style="left:${((q - a + 0.5) / n) * 100}%">${q}</s>`).join('');
    $('jump').innerHTML = secs.map(([p, , t]) => `<button data-c="${p}">${esc(t)}</button>`).join('');
    setCh(c ?? a);
  }
  function setMode(m, at) {
    stop();
    mode = m;
    tab = 'now';
    root.dataset.mode = m;
    for (const v of ['years', 'books']) $('m-' + v).setAttribute('aria-pressed', v === m);
    $('book').hidden = m !== 'books';
    $('prev').setAttribute('aria-label', m === 'books' ? 'Previous chapter' : 'Previous event');
    $('next').setAttribute('aria-label', m === 'books' ? 'Next chapter' : 'Next event');
    if (m === 'books') return setBook(at?.b || book, at ? at.c : ch);
    const sl = $('sl');
    sl.min = -930;
    sl.max = -530;
    sl.setAttribute('aria-label', 'Year BC');
    bars();
    $('jump').innerHTML = H.jumps.map((q) => `<button data-y="${q[0]}">${esc(q[1])}</button>`).join('');
    setY(at?.y || Y);
  }
  $('m-years').onclick = () => mode === 'years' || setMode('years');
  $('m-books').onclick = () => {
    if (mode === 'books') return;
    const c = nearest();
    setMode('books', c);
  };
  // Switching from a year to Books: keep the current book if one of its chapters is set then, else open 2 Kings at the closest chapter.
  const nearest = () => {
    const at = (id) =>
      mapChapters(id)
        .filter((c) => !c.sure || c.sure === 'a')
        .map((c) => ({ b: id, c: c.ch, d: Math.abs(c.year - Y) }))
        .sort((a, b) => a.d - b.d)[0];
    const a = at(book);
    if (a && a.d <= 3) return a;
    return ['1kings', '2kings', 'ezra', 'daniel'].map(at).sort((a, b) => a.d - b.d)[0];
  };
  $('book').innerHTML = MAP_BOOKS.map((id) => `<option value="${id}">${esc(getBook(id).name)}</option>`).join('');
  $('book').onchange = (e) => {
    stop();
    tab = 'now';
    setBook(e.target.value);
  };
  $('jump').onclick = (e) => {
    const d = e.target.dataset;
    stop();
    tab = 'now';
    if (d.y) setY(+d.y);
    else if (d.c) setCh(+d.c);
  };
  // ── Playback and stepping ──
  let timer = 0;
  function step(id) {
    if (playing !== id || dead) return;
    if (mode === 'books') {
      const l = list();
      if (ch >= l[l.length - 1].ch) return stop();
      setCh(ch + 1, 1);
      timer = setTimeout(() => step(id), 2600);
      return;
    }
    if (Y <= 530) return stop();
    setY(Y - 1, 1);
    timer = setTimeout(() => step(id), evYears.includes(Y) ? 1500 : 130);
  }
  $('play').onclick = () => {
    if (playing) return stop();
    if (mode === 'books') {
      const l = list();
      if (ch >= l[l.length - 1].ch) setCh(l[0].ch);
    } else if (Y <= 530) setY(930);
    playing = Date.now();
    $('play').innerHTML = ICON.pause;
    $('play').setAttribute('aria-label', 'Pause');
    tab = 'now';
    const id = playing;
    timer = setTimeout(() => step(id), mode === 'books' ? 900 : 0);
  };
  $('sl').oninput = (e) => {
    stop();
    mode === 'books' ? setCh(+e.target.value) : setY(-e.target.value);
  };
  $('prev').onclick = () => {
    stop();
    if (mode === 'books') return setCh(ch - 1);
    const v = evYears.filter((v) => v > Y).pop();
    v && setY(v);
  };
  $('next').onclick = () => {
    stop();
    if (mode === 'books') return setCh(ch + 1);
    const v = evYears.find((v) => v < Y);
    v && setY(v);
  };
  $('zi').onclick = () => zoom(1.6);
  $('zo').onclick = () => zoom(1 / 1.6);
  $('vAll').onclick = () => {
    view = null;
    fit(ALL);
  };
  $('vIsr').onclick = () => {
    view = 1;
    fit(ISR);
  };
  $('tabs').onclick = (e) => {
    const t = e.target.dataset.t;
    if (t) {
      tab = t;
      panel(1);
      kick();
    }
  };
  const place = (n) => H.places.find((p) => p.n === n);
  const idOf = (n) => MAP_BOOKS.find((id) => getBook(id).name === n);
  const toYear = (y) => (mode === 'books' ? setMode('years', { y }) : setY(y));
  $('panel').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('back' in d) {
      panel(1);
      kick();
    } else if (d.y) {
      tab = 'now';
      stop();
      toYear(+d.y);
    } else if (d.l) {
      opts.setLevel(d.l);
    } else if (d.b) {
      const id = idOf(d.b),
        l = id && mapChapters(id).filter((c) => c.ch >= +d.c && c.ch <= +d.e);
      if (l && l.length) setMode('books', { b: id, c: l.reduce((a, c) => (Math.abs(c.year - Y) < Math.abs(a.year - Y) ? c : a)).ch });
    } else if (d.p) {
      const p = place(d.p);
      go(p.c[0], p.c[1], 60);
      showPlace(p);
    } else if (d.k) {
      const k = H.kings[d.k];
      stop();
      toYear(Math.min(930, k.a));
      clearTimeout(pt0);
      detail('<h2>' + esc(k.n) + '</h2>' + kingHTML(k));
    } else if (d.o) showOwner(d.o);
  });
  // search
  const norm = (s) =>
    s
      .toLowerCase()
      .replace(/^(first|i|1st) (?=k|c|s)/, '1 ')
      .replace(/^(second|ii|2nd) (?=k|c|s)/, '2 ')
      .replace(/^([12])(?=[a-z])/, '$1 ')
      .replace(/^psalm\b/, 'psalms')
      .trim();
  let hits = [];
  function find(q) {
    q = norm(q);
    const o = [];
    if (!q) return o;
    let m = q.match(/^(\d{3})( ?bc)?$/);
    if (m && m[1] >= 530 && m[1] <= 930) o.push([m[1] + ' BC', 'Go to this year', () => toYear(+m[1])]);
    m = q.match(/^([12]? ?[a-z]{3,})(?: (\d+))?(?::(\d+).*)?$/);
    if (m) {
      const b = m[1],
        c = +m[2] || 0,
        v = +m[3] || 0,
        ok = (r) => {
          const g = r.match(/^(.+) (\d+):(\d+)(?:-(\d+))?$/);
          return g[1].toLowerCase().startsWith(b) && (!c || +g[2] === c) && (!v || (v >= +g[3] && v <= +(g[4] || g[3])));
        };
      if (c) H.events.forEach((e) => e.r.some(ok) && o.push([e.t, e.r.find(ok) + ', ' + ca(e.q, e.y), () => ev(e)]));
      if (c)
        H.moves.forEach(
          (e) =>
            e.r.some(ok) &&
            o.push([
              e.t,
              e.r.find(ok) + ', ' + e.a + ' BC',
              () => {
                toYear(e.a);
                clearTimeout(pt0);
                showMove(e);
              },
            ]),
        );
      const top = [];
      MAP_BOOKS.forEach((id) => {
        const n = getBook(id).name;
        if (!n.toLowerCase().startsWith(b)) return;
        const l = mapChapters(id),
          x = c ? l.find((q) => q.ch === c) : l[0];
        if (x)
          top.push([
            c ? `${n} ${c}` : n,
            c ? `Follow this chapter on the map, ${x.year} BC` : 'Follow this book on the map',
            () => setMode('books', { b: id, c: x.ch }),
          ]);
      });
      o.unshift(...top);
    }
    if (!/ \d/.test(q)) {
      H.kings.forEach(
        (k) =>
          k.n.toLowerCase().includes(q) &&
          o.push([
            k.n,
            `King, ${H.owners[k.o].n}, ${when(k)}`,
            () => {
              toYear(Math.min(930, k.a));
              clearTimeout(pt0);
              detail(`<h2>${esc(k.n)}</h2>` + kingHTML(k));
            },
          ]),
      );
      H.prophets.forEach((p) => p.n.toLowerCase().includes(q) && o.push([p.n, `Prophet, about ${p.a}–${p.b} BC`, () => toYear(p.a)]));
      H.places.forEach(
        (p) =>
          p.n.toLowerCase().includes(q) &&
          o.push([
            p.n,
            'Place',
            () => {
              go(p.c[0], p.c[1], 60);
              showPlace(p);
            },
          ]),
      );
      Object.entries(H.owners).forEach(([k, w]) => w.n.toLowerCase().includes(q) && o.push([w.n, 'Kingdom', () => showOwner(k)]));
      H.events.forEach((e) => (e.t + ' ' + e.d).toLowerCase().includes(q) && o.push([e.t, ca(e.q, e.y), () => ev(e)]));
    }
    return o.slice(0, 14);
  }
  const ev = (e) => {
    toYear(e.y);
    const p = place(e.p);
    if (!(Math.abs(sx(p.c[0]) - W / 2) < W * 0.4 && Math.abs(sy(p.c[1]) - HT / 2) < HT * 0.38)) go(p.c[0], p.c[1]);
  };
  $('q').oninput = () => {
    const v = $('q').value.trim();
    hits = find(v);
    $('res').hidden = !v;
    $('res').innerHTML =
      hits.map((h, i) => `<button data-i="${i}">${esc(h[0])}<small>${esc(h[1])}</small></button>`).join('') ||
      '<p>Nothing matches from 930 to 530 BC. Try a king, a city or a chapter such as 2 Kings 17.</p>';
  };
  const pick = (i) => {
    if (!hits[i]) return;
    stop();
    tab = 'now';
    hits[i][2]();
    $('res').hidden = true;
    $('q').value = '';
    $('q').blur();
  };
  $('res').onclick = (e) => {
    const b = e.target.closest('button');
    b && pick(b.dataset.i);
  };
  $('q').onkeydown = (e) => {
    if (e.key === 'Enter') pick(0);
    if (e.key === 'Escape') $('res').hidden = true;
  };
  const outside = (e) => {
    if (!$('find').contains(e.target)) $('res').hidden = true;
  };
  document.addEventListener('pointerdown', outside);
  // timeline bars
  const bar = (r, a, b, n, c) =>
    `<b data-a="${a}" data-b="${b}" style="--c:${c};top:${r * 20}px;left:${(930 - a) / 4}%;width:calc(${(a - b) / 4}% - 2px)">${n}</b>`;
  const bars = () => {
    $('bars').innerHTML =
      bar(0, 930, 722, 'Israel', col('israel')) +
      bar(1, 930, 586, 'Judah', col('judah')) +
      bar(1, 586, 538, 'Exile', '#cfc9bc') +
      bar(2, 745, 612, 'Assyria', col('assyria')) +
      bar(2, 605, 539, 'Babylon', col('babylon')) +
      evYears.map((y) => `<u style="left:${(930 - y) / 4}%"></u>`).join('') +
      [930, 800, 700, 600, 530].map((y, i) => `<s style="left:${(930 - y) / 4}%">${y}${i ? '' : ' BC'}</s>`).join('');
  };
  $('play').innerHTML = ICON.play;
  const sc = $('scrub'),
    at = (e) => {
      const b = sc.getBoundingClientRect(),
        u = Math.max(0, Math.min(0.9999, (e.clientX - b.left) / b.width));
      if (mode === 'years') return setY(930 - u * 400);
      const l = list(),
        c = l[0].ch + Math.floor(u * l.length);
      if (c !== ch) setCh(c);
    };
  sc.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stop();
    sc.setPointerCapture(e.pointerId);
    sc.classList.add('drag');
    at(e);
  });
  sc.addEventListener('pointermove', (e) => sc.classList.contains('drag') && at(e));
  for (const n of ['pointerup', 'pointercancel']) sc.addEventListener(n, () => sc.classList.remove('drag'));
  // panel height on phones
  const app = root,
    gr = $('grab');
  let g0 = null;
  const sheet = (h) => app.style.setProperty('--sheet', h + 'px'),
    full = () => root.clientHeight,
    snaps = () => [78, 0.4 * full(), 0.7 * full()];
  const settle = (h) => {
    app.classList.add('snap');
    sheet(snaps().reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a)));
    setTimeout(() => app.classList.remove('snap'), 340);
  };
  gr.addEventListener('pointerdown', (e) => {
    gr.setPointerCapture(e.pointerId);
    g0 = [e.clientY, $('panel').offsetHeight, 0];
  });
  gr.addEventListener('pointermove', (e) => {
    if (!g0) return;
    const d = g0[0] - e.clientY;
    g0[2] = Math.max(g0[2], Math.abs(d));
    if (g0[2] > 4) sheet(Math.max(70, Math.min(full() * 0.74, g0[1] + d)));
  });
  gr.addEventListener('pointerup', () => {
    if (g0 && g0[2] > 4) settle($('panel').offsetHeight);
    setTimeout(() => (g0 = null));
  });
  gr.addEventListener('pointercancel', () => (g0 = null));
  gr.onclick = () => {
    if (g0 && g0[2] > 4) return;
    settle($('panel').offsetHeight > full() * 0.55 ? snaps()[1] : snaps()[2]);
  };
  const reskin = () => {
    skin();
    stripes = {};
    redraw();
  };
  const mo = new MutationObserver(reskin);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // ── Start ──
  build();
  const ro = new ResizeObserver(size);
  const open = (t) => (t.b && mapChapter(t.b, t.c) ? setMode('books', t) : setMode('years', { y: t.y || 722 }));
  open(opts.start);
  ro.observe($('map'));
  size();
  const im = new Image();
  im.onload = () => {
    if (!dead) {
      P.img = im;
      redraw();
    }
  };
  im.src = opts.relief;
  document.fonts?.ready.then(() => dead || redraw());
  return {
    open(t) {
      stop();
      open(t);
    },
    levelChanged() {
      if (tab === 'now' && mode === 'books' && !$('body').querySelector('[data-back]')) {
        const p = $('panel').scrollTop;
        panel();
        $('panel').scrollTop = p;
      }
    },
    destroy() {
      dead = true;
      stop();
      clearTimeout(pt0);
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener('pointerdown', outside);
    },
  };
}
