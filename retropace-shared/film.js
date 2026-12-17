// RetroPace, the film: the night highway (stage.js) under the console (console.js). The operator closes a hatchback on
// a truck until both legends appear, opens the return cone and the sheeting, swaps the hatchback for a truck to show
// the earlier warning, then drives through a caution zone into a village with a crossing. A pure function of t.
import {runSim} from 'teardown-kit/runtime.js';
import {createConsole} from './console.js';
import {DISPLAY, DURATION, SCRIPT, SEQ, displayAt, driveAt, lastFlip, seqAt, vehAt, viewAt} from './drive.js';
import {A1, A2, POSTS, POST, ROAD, VEHICLES, revealAlpha, revealDist, safeSpeed, zoneAt} from './optics.js';
import {MARKER} from './optics.js';
import {TRUCK} from './world.js';
import {createStage} from './stage.js';
import * as THREE from 'three';

export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'dark', hud: {enabled: false, title: 'RetroPace', subtitle: ''}, director: {enabled: false}, watermark: ''};
const V3 = THREE.Vector3;
const R2D = 180 / Math.PI;
const smoother = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const ss = (a, b, t) => smoother((t - a) / (b - a));

// ------------------------------------------------------------ the display toggles, eased
export const easedDisplay = (key, t, dur = 0.7) => {
  const on = displayAt(t)[key];
  const k = ss(lastFlip(key, t), lastFlip(key, t) + dur, t);
  return on ? k : 1 - k;
};

// ------------------------------------------------------------ views, in world space, from the frame's points
// Each returns {tx, ty, tz, az, el, d, fov, sx, sy}: a target, the camera on a sphere round it (degrees, metres).
const fromTo = (eye, target, fov, sy = -24) => {
  const v = new V3().subVectors(eye, target);
  const d = v.length();
  return {tx: target.x, ty: target.y, tz: target.z, az: Math.atan2(v.x, v.z) * R2D, el: Math.asin(v.y / d) * R2D, d, fov, sx: 0, sy};
};
/** the next post ahead of the follower, facing it */
export const nextPost = (P) => {
  const front = P.ps.filter((p) => !p.post.p.back);
  const ahead = front.filter((p) => p.ahead).sort((a, b) => a.d - b.d);
  const np = ahead.find((p) => p.d > 18) ?? ahead[0];
  if (np) return np;
  const last = front.sort((a, b) => b.post.p.c - a.post.p.c)[0];
  return last && {...last, passed: true, lit: 0, k: 0};
};
export const VIEW_FN = {
  // three-quarter rear of the truck, the marker large; closer and squarer when the sheeting opens
  marker: (u, P, x) => {
    const e = x.explode ?? 0;
    // opened, it is seen from the side so the film, the prisms and the tray stand apart
    return {tx: P.M.x + 0.42 * e, ty: P.M.y - 0.05 + 0.2 * e, tz: P.M.z + 0.22 * e, az: -24 - 4 * e + 1.2 * u, el: 8 - 2 * e, d: 9.6 - 5.6 * e, fov: 30, sx: 0, sy: -24};
  },
  // behind and above the follower, the road ahead and the truck down it
  hero: (u, P) => {
    const tgt = P.C.clone().add(new V3(0.3, 0.8, -22));
    const cam = P.C.clone().add(new V3(-0.9 - 0.06 * u, 2.4, 10));
    return fromTo(cam, tgt, 34, -18);
  },
  // from the driver's eye, a long lens on the truck's rear (or, in the village, on the next marker)
  driver: (u, P, x) => {
    if (x.seq === 'village') {
      const np = nextPost(P);
      const t = np ? np.at.clone().add(new V3(0, -0.6, 0)) : P.E.clone().add(new V3(0, -0.6, -40));
      const dist = t.distanceTo(P.E);
      return fromTo(P.E, t, Math.min(26, 2 * Math.atan(3.2 / dist) * R2D), -24);
    }
    const t = new V3(P.M.x, 1.7, P.M.z);
    const dist = t.distanceTo(P.E);
    return fromTo(P.E, t, 2 * Math.atan(2.9 / dist) * R2D, -24);
  },
  // the return cone at the car's front: ahead of the car and to its right, looking back at the lamp and the rings
  return: (u, P) => {
    const t = P.H.clone().add(new V3(-0.2, 0.32, 0));
    return {tx: t.x, ty: t.y, tz: t.z, az: 138 + 2 * u, el: 10, d: 4.6, fov: 30, sx: 0, sy: -20};
  },
  // the follower from the right, moonlit: the lamp low, the eye high, both rays leaving toward the marker
  side: (u, P) => {
    const t = P.C.clone().add(new V3(0, 1.35, 2.2));
    return {tx: t.x, ty: t.y, tz: t.z, az: 90 - 0.6 * u, el: 4, d: 26, fov: 28, sx: 0, sy: -20};
  },
  // straight down, traffic to the right, the left edge at the top
  plan: (u, P) => {
    const t = P.C.clone().add(new V3(-0.6, 0, -10));
    return {tx: t.x, ty: 0, tz: t.z, az: 90, el: 88, d: 80, fov: 30, sx: 0, sy: -14};
  },
};
const VIEWS_T = SCRIPT.filter((e) => e.view).map((e) => [e.t, e.view]);
const blend = (a, b, k) => {
  const o = {};
  for (const key in b) o[key] = key === 'az' ? a.az + ((((b.az - a.az + 540) % 360) - 180) * k) : a[key] + (b[key] - a[key]) * k;
  return o;
};
export const blendViews = blend;
export const camAt = (t, P, x) => {
  let i = 0;
  while (i < VIEWS_T.length - 1 && VIEWS_T[i + 1][0] <= t) i++;
  const cur = VIEW_FN[VIEWS_T[i][1]](t - VIEWS_T[i][0], P, x);
  let o = cur;
  if (i > 0) {
    const k = ss(VIEWS_T[i][0], VIEWS_T[i][0] + 1.5, t);
    if (k < 1) o = blend(VIEW_FN[VIEWS_T[i - 1][1]](t - VIEWS_T[i - 1][0], P, x), cur, k);
  }
  // the closing turn: round to the right and up, over the roofs, so the village and its lines open below
  if (x.orbit > 0) {
    const dt = Math.max(0, t - lastFlip('orbit', t));
    const k = x.orbit * ss(0, 3.5, dt);
    // the pivot comes back to just ahead of the car, so the car stays in frame as the camera climbs
    const piv = P.C.clone().add(new V3(0.3, 0.5, -5));
    o = {...o, tx: o.tx + (piv.x - o.tx) * k, ty: o.ty + (piv.y - o.ty) * k, tz: o.tz + (piv.z - o.tz) * k, az: o.az + 5 * dt * x.orbit, el: o.el + (22 - o.el) * k, d: o.d + (24 - o.d) * k};
  }
  return o;
};

// ------------------------------------------------------------ the operator's pointer
const REST = [[860, 470], [760, 420], [940, 520], [820, 380]];
export function makeCursor(ui) {
  const EV = SCRIPT.filter((e) => e.t > 0).flatMap((e) => {
    const out = [];
    if (e.veh) out.push({t: e.t - 0.5, spot: ui.spots[e.veh]});
    if (e.seq) out.push({t: e.t, spot: ui.spots[e.seq]});
    if (e.view) out.push({t: e.t + (e.seq ? 0.4 : 0), spot: ui.spots[e.view]});
    if (e.display) out.push({t: e.t, spot: ui.spots[e.display]});
    return out;
  }).sort((a, b) => a.t - b.t);
  const WP = [[0, 900, 600]];
  EV.forEach((e, i) => {
    WP.push([e.t - 0.16, ...e.spot], [e.t + 0.22, ...e.spot]);
    const next = EV[i + 1];
    if (!next || next.t - e.t > 1.9) WP.push([e.t + 1.4, ...REST[i % REST.length]]);
  });
  WP.sort((a, b) => a[0] - b[0]);
  return (t) => {
    let i = 0;
    while (i < WP.length - 2 && t > WP[i + 1][0]) i++;
    const [t0, x0, y0] = WP[i];
    const [t1, x1, y1] = WP[i + 1];
    const k = ss(t0, t1, t);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const bow = Math.sin(Math.PI * k) * Math.min(24, len * 0.07);
    let press = false;
    let ring = 0;
    let rx = 0;
    let ry = 0;
    for (const e of EV) {
      if (t >= e.t - 0.07 && t < e.t + 0.09) press = true;
      if (t >= e.t && t < e.t + 0.55) {
        ring = 1 - (t - e.t) / 0.55;
        [rx, ry] = e.spot;
      }
    }
    return {x: x0 + (x1 - x0) * k + (len ? (-(y1 - y0) / len) * bow : 0), y: y0 + (y1 - y0) * k + (len ? ((x1 - x0) / len) * bow : 0), press, ring, ringX: rx, ringY: ry};
  };
}

// ------------------------------------------------------------ the labels: parts in world space
const PARTS = [
  {name: 'SAFE-SPEED MARKER', sub: '600 × 400 MM · ANGLE-TUNED SHEETING', at: (P) => P.M.clone().add(new V3(MARKER.w / 2, MARKER.h / 2, 0)), views: ['marker', 'hero', 'driver']},
  {name: 'RED CONTOUR TAPE', sub: 'AIS-090 · STAYS AS IT IS', at: (P) => P.T.clone().add(new V3(-TRUCK.W / 2 + 0.05, 2.4, 0.01)), views: ['marker', 'driver']},
  {name: 'UNDERRUN GUARD', sub: 'IS 14812 · 550 MM · ZEBRA', at: (P) => P.T.clone().add(new V3(0.6, TRUCK.rupdY + 0.06, TRUCK.rupdZ)), views: ['marker', 'driver']},
  {name: 'TAIL LAMP', sub: 'UNCHANGED', at: (P) => P.T.clone().add(new V3(TRUCK.lampX, TRUCK.lampY, 0.02)), views: ['marker']},
  {name: 'TOP FILM', sub: 'CLEAR PMMA', at: (P, x) => P.M.clone().add(new V3(MARKER.w / 2 + 0.84 * (x.explode ?? 0), MARKER.h / 2 + 0.4 * (x.explode ?? 0), 0.03 + 0.44 * (x.explode ?? 0))), views: ['marker'], explode: true},
  {name: 'MICROPRISMS', sub: 'LEGEND PRISMS TUNED · 200× SIZE', at: (P, x) => P.M.clone().add(new V3(MARKER.w / 2 + 0.42 * (x.explode ?? 0), -MARKER.h / 4 + 0.2 * (x.explode ?? 0), 0.03 + 0.22 * (x.explode ?? 0))), views: ['marker'], explode: true},
  {name: 'ALUMINIUM TRAY', sub: 'BONDED TO THE TAILGATE', at: (P) => P.M.clone().add(new V3(-MARKER.w / 2 - 0.01, -MARKER.h / 2 + 0.05, 0.01)), views: ['marker'], explode: true},
  {name: 'NEARER HEADLAMP', sub: 'THE LIGHT LEAVES HERE', at: (P) => P.H.clone(), views: ['return', 'side'], always: true},
  {name: "DRIVER'S EYE", sub: 'AS THE MARKER SEES IT', at: (P, x) => (x.rr?.Ep ? x.rr.Ep.clone() : P.E.clone()), views: ['return'], always: true},
  {name: "DRIVER'S EYE", sub: 'THE RETURN MUST REACH HERE', at: (P) => P.E.clone(), views: ['side'], always: true},
  {name: 'UNDER 70 RING', sub: '0.57° TO 1.15° FROM THE LAMP', at: (P, x) => ringPoint(P, x, 0.5 * ((x.rr?.r1 ?? 0) + (x.rr?.r2 ?? 0)), -0.8), views: ['return'], always: true},
  {name: 'UNDER 35', sub: 'BEYOND 1.15°', at: (P, x) => ringPoint(P, x, 1.2 * (x.rr?.r2 ?? 0), 2.4), views: ['return'], always: true},
];
// a point on a ring of radius r round the lamp, at angle th in the ring's plane
const ringPoint = (P, x, r, th) => {
  const n = new V3().subVectors(P.H, P.M).normalize();
  const a = new V3().crossVectors(n, new V3(0, 1, 0)).normalize();
  const b = new V3().crossVectors(a, n);
  return P.H.clone().addScaledVector(a, r * Math.cos(th)).addScaledVector(b, r * Math.sin(th));
};
// opt: the box the anchors must fall in, the two label columns and the lowest label (the demo moves them clear of its
// captions); the defaults are the console's
export function makeLabels(st, opt = {}) {
  const {box = [330, 1270, 140, 740], cols = [336, 1080], yMax = 700, only = null} = opt;
  return (P, x, view, o0) => {
    const ow = x.viewIn ?? 1;
    const pts = PARTS.filter((p) => (!only || only(p, view, x)) && p.views.includes(view) && (p.always ? ow > 0.02 && (view !== 'return' || (x.rays ?? 0) > 0.5) : o0 > 0.02) && (!p.explode || (x.explode ?? 0) > 0.5) && !(p.name === 'TAIL LAMP' && (x.explode ?? 0) > 0.3))
      .map((p) => ({p, at: st.project(p.at(P, x)), o: p.always ? ow : o0}))
      .filter((q) => q.at && q.at[0] > box[0] && q.at[0] < box[1] && q.at[1] > box[2] && q.at[1] < box[3]);
    const L = pts.filter((q) => q.at[0] < 800).sort((a, b) => a.at[1] - b.at[1]);
    const R = pts.filter((q) => q.at[0] >= 800).sort((a, b) => a.at[1] - b.at[1]);
    const out = [];
    const stack = (col, xx, w) => {
      let y = 170;
      for (const c of col) {
        y = Math.max(y, Math.min(yMax, c.at[1] - 10));
        out.push({name: c.p.name, sub: c.p.sub, at: c.at, label: [xx, y], w, o: c.o});
        y += 36;
      }
    };
    stack(L, cols[0], 200);
    stack(R, cols[1], 200);
    return out;
  };
}

// ------------------------------------------------------------ what each moment says
const LENS = (fov) => Math.round(12 / Math.tan((fov * Math.PI) / 360));
export function chipFor(view, cam, P, x) {
  const v = VEHICLES[x.veh];
  if (view === 'driver') return `DRIVER'S EYE &nbsp;·&nbsp; ${v.short} &nbsp;·&nbsp; ${LENS(cam.fov)} MM LENS`;
  if (view === 'return') return `THE RETURN CONE AT THE HEADLAMP &nbsp;·&nbsp; TRUE SIZE AT ${Math.round(P.dMH)} M`;
  if (view === 'side') return `SIDE &nbsp;·&nbsp; ${v.label} &nbsp;·&nbsp; LAMP TO EYE s ${P.s.toFixed(2)} M`;
  if (view === 'plan') return `PLAN &nbsp;·&nbsp; TRAFFIC LEFT TO RIGHT &nbsp;·&nbsp; ${zoneAt(x.c).name.toUpperCase()}`;
  if (view === 'marker') return x.explode > 0.5 ? 'THE SHEETING, OPENED &nbsp;·&nbsp; FILM, PRISMS, TRAY' : `THE MARKER &nbsp;·&nbsp; AS THE ${v.short} DRIVER SEES IT`;
  return `${x.seq === 'close' ? 'CLOSING ON A TRUCK AT 55 KM/H' : 'INTO A VILLAGE'} &nbsp;·&nbsp; ${v.label}`;
}
export function phaseFor(P, x) {
  if (x.seq === 'close') {
    const s = VEHICLES[x.veh].s;
    if (P.ms.shown === 'plain') return `GLOWS EVENLY · 70 FROM ${Math.round(revealDist(s, A1))} M`;
    if (P.ms.shown === '70') return `UNDER 70 · 2.5 S AT ${Math.round(safeSpeed(P.gap))} KM/H`;
    return `UNDER 35 · FROM ${Math.round(revealDist(s, A2))} M`;
  }
  const np = nextPost(P);
  if (np && !np.passed && np.k > 0.5 && np.lit > 0.5) return `${np.post.p.label} · UNDER ${np.post.p.num} · ${Math.round(np.d)} M`;
  const z = zoneAt(x.c);
  return `${z.name.toUpperCase()} · ${z.v} KM/H`;
}

// ------------------------------------------------------------ one frame of the console from the frame's state
export function makeConsoleFrame(ui, st) {
  const labels = makeLabels(st);
  return (P, x) => {
    const S = SEQ[x.seq];
    const np = x.seq === 'village' ? nextPost(P) : null;
    let tg;
    if (np) {
      const p = np.post.p;
      const on = np.k * np.lit > 0.5;
      tg = {kind: 'post', a: np.a, d: np.d, th: [[revealAlpha(p.from), `UNDER ${p.num}`]], on: on ? 0 : -1, label: np.passed ? 'MARKER PASSED' : on ? `UNDER ${p.num} SHOWS` : 'PLATE GLOWS EVENLY',
        mini: {type: 'post', glyph: p.glyph, num: p.num, from: p.from, name: p.label, bg: np.bg * np.lit, word: np.word * np.lit, numv: np.num * np.lit}};
    } else {
      const sh = P.ms.shown;
      tg = {kind: 'truck', a: P.a, d: P.gap, th: [[A1, 'UNDER 70'], [A2, 'UNDER 35']], on: sh === '70' ? 0 : sh === '35' ? 1 : -1,
        label: {plain: 'PANEL GLOWS EVENLY', 70: 'UNDER 70 SHOWS', 35: 'UNDER 35 SHOWS'}[sh], mini: {type: 'truck', ms: P.ms}};
    }
    ui.update({
      tg,
      a: P.a,
      d: P.gap,
      s: P.s,
      ms: P.ms,
      v: x.v,
      veh: x.veh,
      seq: x.seq,
      c: x.c,
      zone: zoneAt(x.c),
      posts: P.ps.map((p) => ({key: p.post.p.key, k: p.k * p.lit, ahead: p.ahead})),
      view: x.view,
      display: x.display,
      chip: chipFor(x.view, x.cam, P, x),
      paused: x.paused ?? false,
      from: S.from,
      to: S.to,
      phase: phaseFor(P, x),
      prog: x.tau / S.dur,
      tau: x.tau,
      dur: S.dur,
      speed: x.speed ?? 1,
      speedK: x.speedK ?? 0.5,
      callouts: labels(P, x, x.view, x.labels),
      cursor: x.cursor,
    });
  };
}

/** the drive state at film time t, and everything derived from it, for the stage and the console */
export function filmState(t) {
  const {seq, tau} = seqAt(t);
  const dr = driveAt(seq, tau);
  const disp = displayAt(t);
  const [vt0, view] = viewAt(t);
  return {
    seq,
    tau,
    veh: vehAt(t),
    cT: dr.cT,
    cC: dr.cC,
    c: dr.cC,
    gap: dr.d,
    v: dr.v,
    view,
    vt0,
    display: disp,
    explode: easedDisplay('sheeting', t, 0.9),
    rays: easedDisplay('rays', t, 0.6),
    zones: easedDisplay('zones', t, 0.6),
    orbit: disp.orbit,
    labels: easedDisplay('labels', t, 0.5) * ss(vt0 + 1.0, vt0 + 1.6, t),
    viewIn: ss(vt0 + 1.2, vt0 + 1.8, t),
  };
}

export function makeFilm() {
  return async ({canvas, capture}) => {
    const st = createStage({canvas});
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    const ui = createConsole(document.getElementById('app'));
    const cursorAt = makeCursor(ui);
    const frame = makeConsoleFrame(ui, st);
    window.RP = st;
    return {
      resize,
      render(t) {
        const x = filmState(t);
        const P = st.points(x);
        P.gap = x.gap;
        const cam = camAt(t, P, x);
        const out = st.frame(x, cam, P);
        frame(P, {...x, cam, rr: out.rays, cursor: cursorAt(t)});
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());
void POSTS;
void POST;
void ROAD;
void DISPLAY;
