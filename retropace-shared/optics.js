// RetroPace: the optics and the road, as plain numbers. Every gauge, chart, glowing legend and painted line reads from
// here, so nothing on screen can disagree with anything else. Units: metres, degrees, km/h, seconds.
//
// Design rules (one line each, with the reason):
//   observation angle α = ∠(headlamp, marker, eye)  retroreflectors send light back to the lamp; the eye sees the edge of that cone.
//   calibrate to s = 0.50 m                          the smallest common headlamp-to-eye gap, so every other vehicle is warned earlier.
//   reaction time 2.5 s                              IRC:73 perception-reaction time; the truck ahead is moving, so only reaction counts.
//   "UNDER 70" from 50 m                             α1 = atan(0.5/50) = 0.573°; 50 m / 2.5 s = 72 km/h, rounded down.
//   "UNDER 35" from 25 m                             α2 = atan(0.5/25) = 1.146°; 25 m / 2.5 s = 36 km/h, rounded down.
//   posts use stopping sight distance                a crossing does not move: IRC:73, 50 km/h needs 60 m.
//   legends matched to the background off-band      from far away the whole panel glows evenly; nothing is lost.
//   edge lines: no dashes                            IRC:35 keeps broken edge lines for access at junctions and bus bays.
//   the busier the edge line, the slower you drive   single line 80, ticks 60, double line with ticks 40.
//
// The thresholds are the design numbers. The return curves' shapes (rBackground, the band edges) are illustrative.

const R2D = 180 / Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

// ------------------------------------------------------------------------------------------------ geometry and speed
export const T_REACT = 2.5;
export const S_CAL = 0.5;
/** IRC:73 safe stopping sight distance, km/h -> m */
export const SSD = {20: 20, 25: 25, 30: 30, 40: 45, 50: 60, 60: 80, 65: 90, 80: 120, 100: 180};
export const alphaAt = (s, d) => Math.atan(s / d) * R2D;
/** the observation angle a legend is tuned to, so it appears at `dist` for the calibration gap */
export const revealAlpha = (dist) => alphaAt(S_CAL, dist);
/** the distance at which a vehicle with gap s first sees a legend tuned to angle a */
export const revealDist = (s, a) => s / Math.tan(a / R2D);
/** the speed for which gap d is a 2.5 s reaction gap */
export const safeSpeed = (d) => (d / T_REACT) * 3.6;
export const A1 = revealAlpha(50);
export const A2 = revealAlpha(25);

/** the exact observation angle from three points (each [x, y, z]): ∠ H-M-E at the marker M, in degrees */
export const alpha3 = (M, H, E) => {
  const a = [H[0] - M[0], H[1] - M[1], H[2] - M[2]];
  const b = [E[0] - M[0], E[1] - M[1], E[2] - M[2]];
  const la = Math.hypot(...a);
  const lb = Math.hypot(...b);
  const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb);
  return Math.acos(Math.min(1, Math.max(-1, c))) * R2D;
};

// ------------------------------------------------------------------------------------------------ the sheeting's return
// Relative coefficient of retroreflection by observation angle. The background is ordinary microprismatic sheeting,
// bright in a narrow cone and falling away as α grows; its half-value angle sits just under the first threshold, so a
// legend reads at once when it turns on. A legend's sheeting is tuned (its prisms' dihedral angles spoiled) to stay
// bright from its own angle a0 up to a1, and is matched to the background everywhere else.
const EDGE = 0.032; // softness of a band edge, degrees (about ±1.5 m at 50 m)
export const rBackground = (a, aHalf) => 1 / (1 + Math.pow(Math.max(0, a) / aHalf, 3));
const step = (a, a0) => smooth((a - a0) / EDGE + 0.5);
export const band = (a, a0, a1 = Infinity) => step(a, a0) * (a1 === Infinity ? 1 : 1 - step(a, a1));
export const PLATEAU = 0.92;
export const rLegend = (a, aHalf, a0, a1) => {
  const b = band(a, a0, a1);
  return rBackground(a, aHalf) * (1 - b) + PLATEAU * b;
};
/** the eye adapts: what is shown grows slowly as the headlamps come closer (E ∝ 1/d², seen as E^0.18) */
export const gainAt = (d) => Math.min(1.5, Math.max(0.5, Math.pow(60 / Math.max(d, 1), 0.36)));

// ------------------------------------------------------------------------------------------------ the truck marker
export const MARKER = {
  w: 0.6, // m: the sheeting face, 600 x 400 mm in a 20 mm black aluminium tray
  h: 0.4,
  y: 1.52, // centre above the road, on the tailgate
  aHalf: 0.96 * A1,
  legends: [
    {key: '70', num: '70', from: 50, a0: A1, a1: A2},
    {key: '35', num: '35', from: 25, a0: A2, a1: Infinity},
  ],
};
/** what the marker returns to an eye at observation angle a, seen from distance d: every class, 0..~1.4 */
export const markerState = (a, d) => {
  const g = gainAt(d);
  const bg = rBackground(a, MARKER.aHalf);
  const v70 = rLegend(a, MARKER.aHalf, A1, A2);
  const v35 = rLegend(a, MARKER.aHalf, A2);
  const word = rLegend(a, MARKER.aHalf, A1);
  const k70 = band(a, A1, A2);
  const k35 = band(a, A2);
  const shown = k35 > 0.5 ? '35' : k70 > 0.5 ? '70' : 'plain';
  return {a, d, g, bg: bg * g, v70: v70 * g, v35: v35 * g, word: word * g, k70, k35, shown};
};

// ------------------------------------------------------------------------------------------------ the road
// Chainage c runs along the direction of travel; the scene puts it on world -z. The carriageway is 7.0 m (two lanes
// of 3.5 m, traffic on the left), with 1.5 m paved shoulders. Our lane is x in [-3.5, 0].
export const ROAD = {
  half: 3.5,
  shoulder: 1.5,
  lane: -1.75,
  edgeW: 0.15, // IRC:35 edge line, 150 mm
  gapW: 0.1, // between the two lines of a double edge line
  tick: 0.3, // tick length into the lane
  tickW: 0.15,
  pitch: 3.0, // one tick every 3 m
  centreMark: 3.0, // broken centre line, rural: 3 m line, 4.5 m gap
  centreGap: 4.5,
};
export const ZONES = [
  {key: 'open', c0: -1e6, c1: 480, v: 80, name: 'Open highway', line: 'SINGLE SOLID LINE', pattern: 0},
  {key: 'caution', c0: 480, c1: 580, v: 60, name: 'Caution', line: 'SOLID LINE, TICKS EVERY 3 M', pattern: 1},
  {key: 'village', c0: 580, c1: 720, v: 40, name: 'Village · crossing', line: 'DOUBLE LINE WITH TICKS', pattern: 2},
  {key: 'caution', c0: 720, c1: 800, v: 60, name: 'Caution', line: 'SOLID LINE, TICKS EVERY 3 M', pattern: 1},
  {key: 'open', c0: 800, c1: 1e6, v: 80, name: 'Open highway', line: 'SINGLE SOLID LINE', pattern: 0},
];
export const zoneAt = (c) => ZONES.find((z) => c >= z.c0 && c < z.c1) || ZONES[0];
export const CROSSING = {c: 640, len: 3.0};
// Posts carry the same sheeting. A number N appears at the stopping sight distance for N (IRC:73).
export const POSTS = [
  {key: 'caution', c: 480, side: -1, num: '60', from: SSD[60], glyph: 1, label: 'ZONE MARKER'},
  {key: 'village', c: 580, side: -1, num: '40', from: SSD[40], glyph: 2, label: 'ZONE MARKER'},
  {key: 'crossing', c: CROSSING.c - 8, side: -1, num: '50', from: SSD[50], glyph: 3, label: 'CROSSING MARKER'},
  {key: 'crossing-b', c: CROSSING.c + 8, side: 1, num: '50', from: SSD[50], glyph: 3, label: 'CROSSING MARKER', back: true},
];
export const POST = {w: 0.45, h: 0.6, y: 1.85, x: ROAD.half + ROAD.shoulder + 0.7};
/** a post's face as seen at angle a from distance d */
export const postState = (p, a, d) => {
  const a0 = revealAlpha(p.from);
  const aHalf = 0.96 * a0;
  const g = gainAt(d);
  const v = rLegend(a, aHalf, a0);
  return {a, d, a0, bg: rBackground(a, aHalf) * g, num: v * g, word: v * g, k: band(a, a0)};
};

// ------------------------------------------------------------------------------------------------ the following vehicles
// The headlamp-to-eye gap s is not typed in: it comes from where the model puts the nearer headlamp and the eye.
export const VEHICLES = {
  hatch: {label: 'HATCHBACK · BIKE', short: 'HATCH', s: 0.5},
  suv: {label: 'CAR · SUV', short: 'SUV', s: 0.6},
  truck: {label: 'TRUCK · BUS', short: 'TRUCK', s: 1.8},
};
export const VEH_KEYS = ['hatch', 'suv', 'truck'];
