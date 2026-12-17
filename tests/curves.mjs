// Writes results/alpha-vs-distance.csv: the exact observation angle (degrees) a hatchback, an SUV and a truck
// following the marker see at each gap, from the same geometry as the simulator. Used by the paper's Figure 5.
//     node tests/curves.mjs
import fs from 'node:fs';
import {alpha3} from '../retropace-shared/optics.js';
import {MARKER_AT, followerLocal} from '../retropace-shared/dims.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const angle = (veh, gap) => {
  const f = followerLocal(veh);
  const C = [0, 0, gap];
  return alpha3(MARKER_AT, add(f.head[1], C), add(f.eye, C));
};
const rows = ['d,hatch,suv,truck'];
for (let d = 10; d <= 220; d += d < 40 ? 1 : 2) rows.push([d, ...['hatch', 'suv', 'truck'].map((v) => angle(v, d).toFixed(5))].join(','));
fs.mkdirSync(new URL('../results/', import.meta.url), {recursive: true});
fs.writeFileSync(new URL('../results/alpha-vs-distance.csv', import.meta.url), rows.join('\n') + '\n');
console.log(`${rows.length - 1} rows → results/alpha-vs-distance.csv`);
