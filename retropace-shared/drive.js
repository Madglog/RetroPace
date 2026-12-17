// The two drives the system lives through, as functions of tau (seconds into the drive), and the film's script.
// Pure: no three.js, so make_timeline.mjs can read it in node.
//
//   close    a car closes on a truck doing 55 km/h on the open highway, from 120 m to 18 m behind it. The gap d is the
//            one input; the car's speed is the truck's minus d'(tau).
//   village  a car runs from the open highway through a caution zone into a village with a pedestrian crossing,
//            slowing 80 -> 60 -> 40 km/h. The chainage c is the input, integrated once from the speed.

/** monotone cubic through keys [[t, v], ...] (Fritsch-Carlson): no overshoot, so a gap never grows back */
export function pchip(keys) {
  const n = keys.length;
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const h = [];
  const s = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(x[i + 1] - x[i]);
    s.push((y[i + 1] - y[i]) / h[i]);
  }
  const m = new Array(n).fill(0);
  m[0] = s[0];
  m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (s[i - 1] * s[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
    }
  }
  const f = (t) => {
    if (t <= x[0]) return [y[0], 0];
    if (t >= x[n - 1]) return [y[n - 1], 0];
    let i = 0;
    while (t > x[i + 1]) i++;
    const u = (t - x[i]) / h[i];
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
    const h10 = u ** 3 - 2 * u ** 2 + u;
    const h01 = -2 * u ** 3 + 3 * u ** 2;
    const h11 = u ** 3 - u ** 2;
    const v = h00 * y[i] + h10 * h[i] * m[i] + h01 * y[i + 1] + h11 * h[i] * m[i + 1];
    const d00 = (6 * u ** 2 - 6 * u) / h[i];
    const d10 = 3 * u ** 2 - 4 * u + 1;
    const d01 = (-6 * u ** 2 + 6 * u) / h[i];
    const d11 = 3 * u ** 2 - 2 * u;
    const dv = d00 * y[i] + d10 * m[i] + d01 * y[i + 1] + d11 * m[i + 1];
    return [v, dv];
  };
  return f;
}

// ------------------------------------------------------------------------------------------------ the close-in
export const V_TRUCK = 55 / 3.6;
const C_TRUCK0 = 230;
// d = 50 m at 6.0 s ("UNDER 70" for the calibration gap), 25 m at 11.0 s ("UNDER 35")
const GAP = pchip([[0, 120], [2, 95], [4, 70], [6, 50], [8.5, 36], [11, 25], [12.8, 20], [14.5, 18]]);
export const GAP_RANGE = [120, 18];

// ------------------------------------------------------------------------------------------------ the village run
const C_VILLAGE0 = 356;
const VKMH = pchip([[0, 80], [3, 80], [6, 60], [8, 60], [10.5, 40], [20, 40]]);
const DT = 1 / 240;
const VDUR = 20;
const CV = [0];
for (let i = 1; i * DT <= VDUR + 0.5; i++) {
  const t = (i - 0.5) * DT;
  CV.push(CV[i - 1] + (VKMH(t)[0] / 3.6) * DT);
}
const look = (A, t) => {
  const u = Math.max(0, Math.min(A.length - 2, t / DT));
  const i = Math.floor(u);
  return A[i] + (A[i + 1] - A[i]) * (u - i);
};
export const VILLAGE_GAP = 170;

export const SEQ = {
  close: {dur: 14.5, label: 'CLOSE IN', from: '120 M BEHIND', to: '18 M BEHIND'},
  village: {dur: VDUR, label: 'VILLAGE', from: 'OPEN HIGHWAY', to: 'CROSSING'},
};
export const SEQ_KEYS = ['close', 'village'];

/** the drive at tau: truck rear chainage, follower front chainage, gap, follower speed (km/h) */
export function driveAt(seq, tau) {
  if (seq === 'close') {
    const [d, dd] = GAP(tau);
    const cT = C_TRUCK0 + V_TRUCK * tau;
    return {cT, cC: cT - d, d, v: (V_TRUCK - dd) * 3.6, vT: 55};
  }
  const cC = C_VILLAGE0 + look(CV, tau);
  const v = VKMH(tau)[0];
  return {cT: cC + VILLAGE_GAP, cC, d: VILLAGE_GAP, v, vT: v};
}
/** inverse of the close-in gap: the tau at which the gap is d (the gap slider drives the timeline) */
export function tauForGap(d) {
  let a = 0;
  let b = SEQ.close.dur;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (GAP(m)[0] > d) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export const gapAt = (tau) => GAP(tau)[0];

// ------------------------------------------------------------------------------------------------ the film's script
// The operator's moves. Times in seconds of film. seq starts a drive; view, display (toggles) and veh as named.
export const SCRIPT = [
  {t: 0, seq: 'close', view: 'marker', veh: 'hatch'},
  {t: 1.6, view: 'hero'},
  {t: 3.0, display: 'rays'},
  {t: 3.9, view: 'driver'},
  {t: 7.4, view: 'return'},
  {t: 11.6, view: 'driver'},
  {t: 14.0, display: 'rays'},
  {t: 14.2, view: 'marker'},
  {t: 14.8, display: 'sheeting'},
  {t: 15.8, display: 'labels'},
  {t: 19.0, display: 'labels'},
  {t: 19.3, display: 'sheeting'},
  {t: 20.0, veh: 'truck', seq: 'close'},
  {t: 20.3, display: 'rays'},
  {t: 20.4, view: 'side'},
  {t: 24.0, view: 'driver'},
  {t: 26.6, display: 'rays'},
  {t: 26.8, veh: 'hatch', seq: 'village'},
  {t: 27.2, view: 'plan'},
  {t: 27.8, display: 'zones'},
  {t: 33.8, view: 'driver'},
  {t: 40.4, display: 'zones'},
  {t: 40.6, view: 'hero'},
  {t: 41.2, display: 'orbit'},
];
export const DURATION = 46.5;

export const seqAt = (t) => {
  const e = SCRIPT.filter((x) => x.seq && x.t <= t).pop();
  return {seq: e.seq, t0: e.t, tau: Math.min(SEQ[e.seq].dur, t - e.t)};
};
export const vehAt = (t) => SCRIPT.filter((x) => x.veh && x.t <= t).pop().veh;
export const viewAt = (t) => {
  const e = SCRIPT.filter((x) => x.view && x.t <= t).pop();
  return [e.t, e.view];
};
export const DISPLAY = ['labels', 'rays', 'sheeting', 'zones', 'orbit'];
export const displayAt = (t) => {
  const out = Object.fromEntries(DISPLAY.map((k) => [k, 0]));
  for (const e of SCRIPT) if (e.display && e.t <= t) out[e.display] = out[e.display] ? 0 : 1;
  return out;
};
export const lastFlip = (key, t) => SCRIPT.filter((e) => e.display === key && e.t <= t).pop()?.t ?? -9;
