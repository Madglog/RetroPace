// RetroPace, the demo video for the hackathon (under 2 minutes): the problem over a night drive behind a truck whose
// marker still only glows (20 s), the film itself (46.5 s, the same drive and cameras as retropace-film, but full frame:
// no console, no pointer, a caption per shot, the live distance and a few labels on the parts), then the impact and
// the pilot over the film's last shot (30 s). A pure function of t, like the film: the words are in demo_cards.js.
import * as THREE from 'three';
import {runSim} from 'teardown-kit/runtime.js';
import {C} from './console.js';
import {createStage} from './stage.js';
import {DURATION as FILM} from './drive.js';
import {ROAD, ZONES} from './optics.js';
import {VIEW_FN, camAt, filmState, makeLabels, nextPost, ss} from './film.js';
import {CARDS, FILM_AT, FILM_CAPS, FILM_READOUT, OUTRO_AT, TOTAL} from './demo_cards.js';

const DEFAULTS = {duration: TOTAL, fps: 60, theme: 'dark', hud: {enabled: false, title: 'RetroPace', subtitle: ''}, director: {enabled: false}, watermark: ''};
const W = 1600;

// ------------------------------------------------------------ the intro drive
// The truck at 55 km/h, the car at about 62 km/h closing from 125 m to 86 m: real speed, and never near the 51 m at
// which "under 70" appears, so the marker only glows, as the tape does today. Chainage stays short of the caution zone.
const V_TRUCK = 55 / 3.6;
const I_CT0 = 160;
const I_GAP0 = 125;
const I_CLOSE = 1.95; // m/s
const NONE = {labels: 0, rays: 0, sheeting: 0, zones: 0, orbit: 0};
function introState(t) {
  const gap = I_GAP0 - I_CLOSE * t;
  const cT = I_CT0 + V_TRUCK * t;
  return {
    seq: 'close', tau: 0, veh: 'hatch', cT, cC: cT - gap, c: cT - gap, gap, v: (V_TRUCK + I_CLOSE) * 3.6,
    view: 'driver', vt0: -100, display: NONE, explode: 0, rays: 0, zones: 0, orbit: 0, labels: 0, viewIn: 1,
  };
}

// ------------------------------------------------------------ the overlay: shade, black, cards, captions, readout, labels
const MONO = "'JetBrains Mono',monospace";
const CSS = `
.dm{position:absolute;inset:0;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased}
.dm-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,7,10,.84) 0%,rgba(5,7,10,.6) 45%,rgba(5,7,10,.1) 100%),linear-gradient(0deg,rgba(5,7,10,.62) 0%,rgba(5,7,10,0) 50%)}
.dm-low{position:absolute;left:0;right:0;bottom:0;height:46%;background:linear-gradient(0deg,rgba(5,7,10,.86) 0%,rgba(5,7,10,.5) 40%,rgba(5,7,10,0) 100%)}
.dm-dim,.dm-fade{position:absolute;inset:0;background:#000}
.dm-card{position:absolute;left:112px;bottom:104px;width:1000px}
.dm-k{font:600 14px ${MONO};letter-spacing:3.6px;color:${C.acc}}
.dm-h{margin-top:18px;font-weight:500;font-size:58px;line-height:1.07;letter-spacing:-1.4px;max-width:820px}
.dm-s{margin-top:22px;font-weight:300;font-size:28px;line-height:1.4;color:${C.soft};max-width:800px}
.dm-stats{display:flex;gap:72px;margin-top:22px}
.dm-stat{max-width:420px}
.dm-stat b{display:block;font-weight:600;font-size:96px;line-height:1;letter-spacing:-2px;color:${C.acc};font-variant-numeric:tabular-nums}
.dm-stat span{display:block;margin-top:16px;font-weight:300;font-size:28px;line-height:1.35;color:${C.ink}}
.dm-src{margin-top:28px;font:500 12px ${MONO};letter-spacing:2.2px;color:${C.mute}}
.dm-title{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.dm-title .t{font-weight:600;font-size:112px;letter-spacing:-3.5px;line-height:1}
.dm-title .r{width:56px;height:3px;margin:30px auto 0;background:${C.acc}}
.dm-title .s{margin-top:26px;font-weight:300;font-size:30px;color:${C.ink}}
.dm-title .b{margin-top:52px;font:600 14px ${MONO};letter-spacing:3.6px;color:${C.mute}}
.dm-cap{position:absolute;left:96px;bottom:70px;width:1000px}
.dm-cap .h{margin-top:14px;font-weight:500;font-size:42px;line-height:1.12;letter-spacing:-.9px;max-width:960px;text-wrap:balance;text-shadow:0 1px 12px rgba(0,0,0,.35)}
.dm-cap .s{margin-top:12px;font-weight:300;font-size:24px;line-height:1.4;color:${C.soft};max-width:860px;text-wrap:balance}
.dm-ro{position:absolute;right:96px;bottom:70px;text-align:right}
.dm-ro .l{font:600 13px ${MONO};letter-spacing:3.2px;color:${C.mute}}
.dm-ro .n{margin-top:8px;font-weight:300;font-size:84px;line-height:.95;letter-spacing:-2px;font-variant-numeric:tabular-nums}
.dm-ro .n i{font-style:normal;font-size:34px;letter-spacing:0;margin-left:8px;color:${C.soft}}
.dm-ro .st{margin-top:12px;font:600 15px ${MONO};letter-spacing:3px;color:${C.mute}}
.dm-ro .st.on{color:${C.acc}}
.dm-call{position:absolute;white-space:nowrap;padding:5px 9px 6px;border-radius:3px;background:rgba(5,7,10,.62)}
.dm-call b{display:block;font:600 15px ${MONO};letter-spacing:2.4px;color:${C.ink};text-shadow:0 1px 8px rgba(0,0,0,.6)}
.dm-call span{display:block;margin-top:4px;font:500 12px ${MONO};letter-spacing:1.8px;color:${C.soft};text-shadow:0 1px 8px rgba(0,0,0,.6)}
.dm-zone{position:absolute;white-space:nowrap;border-left:2px solid ${C.acc};padding-left:12px}
.dm-zone b{display:block;font:600 15px ${MONO};letter-spacing:2.8px;color:${C.ink}}
.dm-zone span{display:block;margin-top:5px;font:500 12px ${MONO};letter-spacing:2px;color:${C.soft}}
`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function cardHTML(c) {
  if (c.kind === 'title')
    return `<div class="dm-title"><div class="t">${esc(c.head)}</div><div class="r"></div><div class="s">${esc(c.sub)}</div><div class="b">${esc(c.by)}</div></div>`;
  const k = `<div class="dm-k">${esc(c.kicker)}</div>`;
  if (c.kind === 'stats')
    return `<div class="dm-card">${k}<div class="dm-stats">${c.stats.map(([n, l]) => `<div class="dm-stat"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('')}</div><div class="dm-src">${esc(c.src)}</div></div>`;
  return `<div class="dm-card">${k}<div class="dm-h">${esc(c.head)}</div><div class="dm-s">${esc(c.sub)}</div></div>`;
}
const capHTML = (c) => `<div class="dm-cap"><div class="dm-k">${esc(c.kicker)}</div><div class="h">${esc(c.head)}</div>${c.sub ? `<div class="s">${esc(c.sub)}</div>` : ''}</div>`;

function makeOverlay(root) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'dm';
  // shade, low and dim sit under the words; fade (the dips and the last second) over everything
  el.innerHTML = `<div class="dm-shade"></div><div class="dm-low"></div><div class="dm-dim"></div>
<svg class="dm-lines" width="${W}" height="900" style="position:absolute;left:0;top:0"></svg><div class="dm-labels"></div>
${FILM_CAPS.map((c, i) => `<div class="dm-fc" data-i="${i}" style="position:absolute;inset:0;opacity:0">${capHTML(c)}</div>`).join('')}
<div class="dm-ro" style="opacity:0"><div class="l"></div><div class="n"></div><div class="st"></div></div>
${CARDS.map((c, i) => `<div class="dm-c" data-i="${i}" style="position:absolute;inset:0;opacity:0">${cardHTML(c)}</div>`).join('')}<div class="dm-fade"></div>`;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);
  const ro = q('.dm-ro');
  return {
    shade: q('.dm-shade'), low: q('.dm-low'), dim: q('.dm-dim'), fade: q('.dm-fade'),
    lines: q('.dm-lines'), labels: q('.dm-labels'),
    caps: [...el.querySelectorAll('.dm-fc')], cards: [...el.querySelectorAll('.dm-c')],
    ro, roL: ro.querySelector('.l'), roN: ro.querySelector('.n'), roS: ro.querySelector('.st'),
  };
}

// entrances 0.7 s with a 14 px rise, exits 0.35 s: the taste rules' lengths, eased
const cardK = (c, t) => {
  const kin = ss(c.t0, c.t0 + 0.7, t);
  const kout = 1 - ss(c.t1 - 0.35, c.t1, t);
  return {k: Math.min(kin, kout), rise: (1 - kin) * 14};
};
const show = (el, k, rise = 0) => {
  el.style.opacity = k.toFixed(3);
  el.style.transform = rise ? `translateY(${rise.toFixed(2)}px)` : '';
};

/** shade, low shade and black at demo time t */
export function levels(t) {
  const filmEnd = OUTRO_AT;
  const dip = Math.max(ss(FILM_AT - 0.6, FILM_AT, t) * (1 - ss(FILM_AT, FILM_AT + 0.6, t)), 0);
  const endCard = CARDS[CARDS.length - 1].t0;
  const shade = t < FILM_AT ? 1 : t < filmEnd ? 0 : ss(filmEnd, filmEnd + 0.8, t);
  // the film's low shade: under its captions and readout, gone when the outro's own shade takes over
  const low = t < FILM_AT ? 0 : t < filmEnd ? 1 : 1 - ss(filmEnd, filmEnd + 0.8, t);
  const dim = 0.55 * ss(endCard - 0.4, endCard + 0.8, t);
  const fade = Math.max(dip, ss(TOTAL - 1.0, TOTAL, t));
  return {shade, low, dim, fade};
}

// ------------------------------------------------------------ what the readout says, from the frame's state
function readout(P, x) {
  if (x.seq === 'close') {
    const sh = P.ms.shown;
    return {l: 'DISTANCE TO THE TRUCK', n: Math.round(x.gap), st: sh === 'plain' ? 'MARKER GLOWS EVENLY' : `MARKER READS UNDER ${sh}`, on: sh !== 'plain'};
  }
  const np = nextPost(P);
  if (!np || np.passed) return null;
  const p = np.post.p;
  const on = np.k * np.lit > 0.5;
  return {l: `DISTANCE TO THE ${p.label}`, n: Math.round(np.d), st: on ? `READS UNDER ${p.num}` : 'GLOWS EVENLY', on};
}

// ------------------------------------------------------------ the plan view's zone names, pinned to the road
// Each zone's name sits above the road just past where the zone starts; the one the car is in sticks to the left edge
// until the next zone's name arrives to push it out.
function zoneLabels(st, P) {
  const cC = P.C.z * -1;
  const y = -(ROAD.half + ROAD.shoulder + 3.2);
  const sx = (c) => st.project(new THREE.Vector3(y, 0, -c))?.[0];
  const out = [];
  const zs = ZONES.filter((z) => z.c1 > cC - 60 && z.c0 < cC + 90);
  const yScreen = st.project(new THREE.Vector3(y, 0, -cC))?.[1] ?? 300;
  zs.forEach((z, i) => {
    const b = z.c0 > -1e5 ? sx(z.c0) : -1e9;
    if (b === undefined) return;
    let lx = Math.max(110, b + 16);
    let o = 1;
    const nb = zs[i + 1] ? sx(zs[i + 1].c0) : 1e9;
    // pushed out by the next zone's name
    if (nb !== undefined) o = Math.min(o, Math.max(0, Math.min(1, (nb - lx - 440) / 110)));
    // arriving from the right edge
    o = Math.min(o, Math.max(0, Math.min(1, (1420 - lx) / 140)));
    if (lx > 1480) return;
    lx = Math.min(lx, 1480);
    out.push({x: lx, y: yScreen - 64, o, name: `${z.name.toUpperCase()} · ${z.v} KM/H`, sub: z.line});
  });
  return out;
}

export function makeDemo() {
  return async ({canvas, capture}) => {
    const st = createStage({canvas});
    const resize = () => st.resize(W, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    const app = document.getElementById('app');
    const ov = makeOverlay(app);
    // the parts' labels, kept clear of the captions; the opened sheeting names only its three layers
    const labels = makeLabels(st, {box: [250, 1350, 110, 650], cols: [300, 1100], yMax: 590, only: (p, view) => view !== 'marker' || p.explode});
    const xEnd = filmState(FILM);
    // two of the film's views, reframed for full frame (this page only: VIEW_FN is this bundle's own copy). The return
    // cone steps back and rises, and the opened sheeting stands higher, so neither sits under the captions.
    const ret = VIEW_FN.return;
    VIEW_FN.return = (u, P, x) => ({...ret(u, P, x), d: 6.6, sy: -105});
    const mk = VIEW_FN.marker;
    VIEW_FN.marker = (u, P, x) => {
      const o = mk(u, P, x);
      const e = x.explode ?? 0;
      return {...o, d: o.d + 1.2 * e, sy: o.sy - 90 * e};
    };
    window.RP = st;
    return {
      resize,
      render(t) {
        let x;
        let P;
        let cam;
        let tf = -1;
        if (t < FILM_AT) {
          x = introState(t);
          P = st.points(x);
          P.gap = x.gap;
          // the truck moved right of the words: the screen offset is in device pixels, so scale it with the canvas
          cam = {...VIEW_FN.driver(t, P, x), sx: 0.16 * canvas.width, sy: -0.012 * canvas.height};
        } else if (t < OUTRO_AT) {
          tf = t - FILM_AT;
          x = filmState(tf);
          P = st.points(x);
          P.gap = x.gap;
          // full frame: centred left to right, lifted a little clear of the captions
          cam = {...camAt(tf, P, x), sx: 0};
        } else {
          // the film's last shot held: the drive stops, the crane keeps turning at a third of its speed
          x = xEnd;
          P = st.points(x);
          P.gap = x.gap;
          cam = {...camAt(FILM + (t - OUTRO_AT) * 0.3, P, x), sx: 0};
        }
        const out = st.frame(x, cam, P);
        const L = levels(t);
        show(ov.shade, L.shade);
        show(ov.low, L.low);
        show(ov.dim, L.dim);
        show(ov.fade, L.fade);
        CARDS.forEach((c, i) => {
          const {k, rise} = cardK(c, t);
          show(ov.cards[i], k, rise);
        });
        // the film's captions and readout, on film time
        FILM_CAPS.forEach((c, i) => {
          const {k, rise} = tf < 0 ? {k: 0, rise: 0} : cardK(c, tf);
          show(ov.caps[i], k, rise);
        });
        const win = tf < 0 ? null : FILM_READOUT.find(([a, b]) => tf >= a && tf < b);
        const rd = win ? readout(P, x) : null;
        const rk = win && rd ? cardK({t0: win[0], t1: win[1]}, tf).k : 0;
        show(ov.ro, rk);
        if (rk > 0) {
          ov.roL.textContent = rd.l;
          ov.roN.innerHTML = `${rd.n}<i>m</i>`;
          ov.roS.textContent = rd.st;
          ov.roS.className = rd.on ? 'st on' : 'st';
        }
        // labels on the parts, and in the plan view the zones' names on the road
        let lh = '';
        let ch = '';
        if (tf >= 0) {
          const xs = {...x, cam, rr: out.rays};
          for (const c of labels(P, xs, x.view, x.labels)) {
            if (c.o < 0.02 || !c.at) continue;
            const [ax, ay] = c.at;
            const [lx, ly] = c.label;
            const right = lx > ax;
            const ex = right ? lx - 8 : lx + c.w + 8;
            const o = c.o.toFixed(2);
            lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${(ly + 8).toFixed(1)}" fill="none" stroke="${C.acc}" stroke-width="1" opacity="${o}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3" fill="${C.acc}" opacity="${o}"/>`;
            ch += right
              ? `<div class="dm-call" style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;opacity:${o}"><b>${c.name}</b><span>${c.sub}</span></div>`
              : `<div class="dm-call" style="left:${(lx + c.w).toFixed(1)}px;top:${ly.toFixed(1)}px;opacity:${o};transform:translateX(-100%);text-align:right"><b>${c.name}</b><span>${c.sub}</span></div>`;
          }
          const zk = x.view === 'plan' ? (x.zones ?? 0) * ss(27.9, 28.6, tf) * (1 - ss(33.6, 34.0, tf)) : 0;
          if (zk > 0.01)
            for (const z of zoneLabels(st, P)) {
              const o = (z.o * zk).toFixed(2);
              if (+o < 0.02) continue;
              ch += `<div class="dm-zone" style="left:${z.x.toFixed(1)}px;top:${z.y.toFixed(1)}px;opacity:${o}"><b>${z.name}</b><span>${z.sub}</span></div>`;
            }
        }
        ov.lines.innerHTML = lh;
        ov.labels.innerHTML = ch;
        return {};
      },
    };
  };
}

export const runDemo = () => runSim(DEFAULTS, makeDemo());

// ------------------------------------------------------------ clean stills
// The film without its console, for the pitch deck and the paper: render(t) is the film's own frame at t.
export function makeClean() {
  return async ({canvas, capture}) => {
    const st = createStage({canvas});
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    return {
      resize,
      render(t) {
        const x = filmState(t);
        const P = st.points(x);
        P.gap = x.gap;
        // the console's screen offsets are for its panels: without them, the frame is centred
        const cam = {...camAt(t, P, x), sx: 0, sy: 0};
        st.frame(x, cam, P);
        return {};
      },
    };
  };
}
export const runClean = () => runSim({...DEFAULTS, duration: FILM}, makeClean());
