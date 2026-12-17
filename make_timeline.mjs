// Writes retropace-film/timeline.json: every beat of the film in seconds, from the same drive and optics the film
// renders, so the score cannot drift. Run from this folder: node make_timeline.mjs
import fs from 'node:fs';
import {DURATION, SCRIPT, driveAt, seqAt, vehAt} from './retropace-shared/drive.js';
import {POSTS, POST, ROAD, alpha3, markerState, postState, zoneAt} from './retropace-shared/optics.js';
import {MARKER_AT, followerLocal} from './retropace-shared/dims.js';

const at = (t) => {
  const {seq, tau, t0} = seqAt(t);
  const dr = driveAt(seq, tau);
  const veh = vehAt(t);
  const F = followerLocal(veh);
  const H = [ROAD.lane + F.head[1][0], F.head[1][1], -dr.cC + F.head[1][2]];
  const E = [ROAD.lane + F.eye[0], F.eye[1], -dr.cC + F.eye[2]];
  const M = [ROAD.lane + MARKER_AT[0], MARKER_AT[1], -dr.cT + MARKER_AT[2]];
  const a = alpha3(M, H, E);
  const d = Math.hypot(M[0] - H[0], M[1] - H[1], M[2] - H[2]);
  const shown = markerState(a, d).shown;
  const posts = POSTS.filter((p) => !p.back).map((p) => {
    const P = [p.side * POST.x, POST.y, -p.c];
    const ahead = P[2] < H[2] - 1;
    return ahead && postState(p, alpha3(P, H, E), Math.hypot(P[0] - H[0], P[1] - H[1], P[2] - H[2])).k > 0.5;
  });
  return {seq, t0, shown, zone: zoneAt(dr.cC).key, posts};
};
const DT = 1 / 120;
const reveal70 = [];
const reveal35 = [];
const postReveal = [];
const zone = [];
let prev = at(0);
for (let t = DT; t <= DURATION; t += DT) {
  const cur = at(t);
  const same = cur.t0 === prev.t0;
  if (same && cur.shown !== prev.shown) (cur.shown === '70' ? reveal70 : cur.shown === '35' ? reveal35 : []).push(+t.toFixed(3));
  if (same && cur.zone !== prev.zone && cur.seq === 'village') zone.push(+t.toFixed(3));
  if (cur.seq === 'village') cur.posts.forEach((on, i) => on && !prev.posts[i] && same && postReveal.push(+t.toFixed(3)));
  prev = cur;
}
const tl = {
  duration: DURATION,
  clicks: SCRIPT.filter((e) => e.t > 0).map((e) => e.t),
  drives: SCRIPT.filter((e) => e.seq).map((e) => ({t: e.t, seq: e.seq})),
  reveal70,
  reveal35,
  postReveal,
  zone,
};
fs.writeFileSync('retropace-film/timeline.json', JSON.stringify(tl, null, 1) + '\n');
console.log(JSON.stringify(tl));
