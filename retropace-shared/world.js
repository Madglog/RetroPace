// RetroPace: the geometry, built from code. The lead truck with its safe-speed marker, the following vehicles (a
// hatchback, an SUV, a truck), the two-lane highway with its speed-zone edge lines, the zone and crossing posts, a
// village, roadside trees and the night sky. Every dimension sits in a block at the top; nothing is placed by eye.
//
// Frames: metres, y up. A vehicle's local frame has x to its right, travel along -z. The lead truck's origin is the
// centre of its rear face on the road; a follower's origin is the centre of its front on the road.
//
// Design rules (one line each, with the reason):
//   truck: Tata LPT 1613 class      4,855 mm wheelbase, about 8.3 m long; a high-sided body with a tarp, as on Indian highways.
//   marker 600 x 400 mm, centre 1.52 m  on the tailgate between the tail lamps, inside the low beam at 50 m.
//   marker beside the tape          the red AIS-090 contour tape and the zebra RUPD stay exactly as the rules want them.
//   RUPD at 550 mm                  IS 14812: bottom edge 550 mm above the road, yellow and white zebra paint.
//   hatchback s = 0.50 m            right headlamp (0.62, 0.72) to the driver's eye (0.37, 1.15): the calibration vehicle.
//   SUV s = 0.60 m                  headlamp (0.66, 0.80) to eye (0.40, 1.34).
//   truck s = 1.80 m                headlamps in the bumper (0.85, 0.85), eye high in the cab (0.55, 2.62).
//   one accent, amber               the legend, the ring the eye sits in, the gauge: whatever is working now.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {CROSSING, MARKER, POST, ROAD, ZONES} from './optics.js';
import {rng} from 'teardown-kit/util.js';

const V3 = THREE.Vector3;
export const ACCENT = new THREE.Color('#f2b632');

import {CARS, MARKER_AT, TRUCK, followerLocal} from './dims.js';

export {CARS, TRUCK};

// the hatchback's side profile (u back from the front, v up), scaled to each car's length and height
const HATCH_TOP = [[0.05, 0.3], [0.0, 0.45], [0.01, 0.62], [0.08, 0.72], [0.45, 0.8], [0.95, 0.86], [1.3, 0.93], [2.2, 0.97], [3.3, 1.02], [3.62, 1.02], [3.8, 0.95], [3.85, 0.72], [3.84, 0.45], [3.78, 0.3]];
const HATCH_GLASS = [[1.3, 0.93], [2.02, 1.44], [3.28, 1.47], [3.62, 1.02], [2.2, 0.97]];
const HATCH_ROOF = [[1.98, 1.415], [2.1, 1.495], [3.24, 1.515], [3.36, 1.45], [3.24, 1.47], [2.06, 1.44]];

// ------------------------------------------------------------------------------------------------ materials
const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({color, roughness, metalness, ...extra});
export const MAT = {
  ochre: std('#977a4a', 0.66), // load body, tailgate: the Indian truck yellow, dulled by dust
  ochreDark: std('#66543a', 0.66),
  tarp: std('#22333b', 0.85),
  rope: std('#4d4537', 0.9),
  cab: std('#3d6466', 0.45, 0.05),
  chassis: std('#141516', 0.7, 0.2),
  rubber: std('#111214', 0.92),
  hub: std('#5a5d61', 0.45, 0.6),
  steel: std('#7d8186', 0.4, 0.7),
  glass: std('#0a0e13', 0.08, 0.3, {envMapIntensity: 1.2}),
  tray: std('#121315', 0.5, 0.4),
  grille: std('#0d0e10', 0.6, 0.3),
  pole: std('#8f949a', 0.45, 0.6),
  bark: std('#2a211a', 0.95),
  lime: std('#d9d6cc', 0.9),
  leaf: std('#18251a', 0.95),
  leaf2: std('#1f2b19', 0.95),
  soil: std('#4d3a2b', 1),
};
// retroreflective materials: lit by code from the observation angle, so they carry an emissive the frame sets
export const retroMat = (color, base = '#2a0806') =>
  new THREE.MeshStandardMaterial({color: base, roughness: 0.35, emissive: new THREE.Color(color), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2});
const lampMat = (color, k) => new THREE.MeshStandardMaterial({color: '#000000', emissive: new THREE.Color(color), emissiveIntensity: k, roughness: 0.3});

const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = null) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
};
/** a box by its extents: x0..x1, y0..y1, z0..z1, with an optional corner radius */
const box = (parent, mat, [x0, x1], [y0, y1], [z0, z1], r = 0) => {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const geo = rr > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d);
  return mesh(geo, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, parent);
};
const wheel = (parent, r, w, x, y, z, hubR) => {
  const g = new THREE.Group();
  const tyre = mesh(new THREE.CylinderGeometry(r, r, w, 40, 1), MAT.rubber);
  tyre.rotation.z = Math.PI / 2;
  const hub = mesh(new THREE.CylinderGeometry(hubR, hubR, w + 0.01, 28, 1), MAT.hub);
  hub.rotation.z = Math.PI / 2;
  g.add(tyre, hub);
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
// a soft dark blob under a vehicle, the contact shadow the moon is too weak to give
let blobTex = null;
const blob = (parent, w, l, z) => {
  if (!blobTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.012, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
};

// ------------------------------------------------------------------------------------------------ legend masks
// One RGBA texture per face: R "UNDER", G the first number, B the second, A printed ink (keyline, glyphs).
function maskCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff';
  x.strokeStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  draw(x);
  return x.getImageData(0, 0, w, h).data;
}
function packMasks(w, h, [r, g, b, a]) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // canvas rows run down, texture rows run up
      const o = ((h - 1 - y) * w + x) * 4;
      out[o] = r ? r[i] : 0;
      out[o + 1] = g ? g[i] : 0;
      out[o + 2] = b ? b[i] : 0;
      out[o + 3] = a ? a[i] : 0;
    }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return {tex: t, data: out, w, h};
}
const PX = 1.5; // canvas pixels per millimetre
const word = (x, text, cx, base, cap, track = 0.14) => {
  x.font = `700 ${(cap / 0.727).toFixed(1)}px Inter`;
  if ('letterSpacing' in x) x.letterSpacing = `${(cap * track).toFixed(1)}px`;
  x.fillText(text, cx + (cap * track) / 2, base);
  if ('letterSpacing' in x) x.letterSpacing = '0px';
};
const keyline = (x, w, h, inset, lw, r) => {
  x.lineWidth = lw;
  x.beginPath();
  x.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r);
  x.stroke();
};
function markerMasks() {
  const w = Math.round(MARKER.w * 1000 * PX);
  const h = Math.round(MARKER.h * 1000 * PX);
  const r = maskCanvas(w, h, (x) => word(x, 'UNDER', w / 2, 128 * PX, 54 * PX));
  const num = (t) => maskCanvas(w, h, (x) => word(x, t, w / 2, 348 * PX, 190 * PX, 0.02));
  const a = maskCanvas(w, h, (x) => keyline(x, w, h, 16 * PX, 5 * PX, 18 * PX));
  return packMasks(w, h, [r, num('70'), num('35'), a]);
}
/** an edge-line glyph printed on a post: 1 line with ticks, 2 double line with ticks, 3 zebra crossing */
function glyph(x, kind, x0, y0, gw, gh) {
  // ink everywhere in the band, the lines left bright
  x.save();
  x.fillRect(x0, y0, gw, gh);
  x.globalCompositeOperation = 'destination-out';
  const lw = gh * 0.1;
  if (kind === 3) {
    const n = 7;
    const sw = gw / (2 * n - 1);
    for (let i = 0; i < n; i++) x.fillRect(x0 + i * 2 * sw, y0 + gh * 0.16, sw, gh * 0.68);
  } else {
    const yl = y0 + gh * 0.22;
    x.fillRect(x0, yl, gw, lw);
    let yi = yl + lw;
    if (kind === 2) {
      x.fillRect(x0, yl + lw * 1.8, gw, lw);
      yi = yl + lw * 2.8;
    }
    for (let i = 0; i < 6; i++) x.fillRect(x0 + gw * (0.06 + i * 0.17), yi, lw, gh * 0.24);
  }
  x.restore();
}
const postMaskCache = {};
function postMasks(p) {
  const key = `${p.glyph}-${p.num}`;
  if (postMaskCache[key]) return postMaskCache[key];
  const w = Math.round(POST.w * 1000 * PX);
  const h = Math.round(POST.h * 1000 * PX);
  const r = maskCanvas(w, h, (x) => word(x, 'UNDER', w / 2, 318 * PX, 46 * PX));
  const g = maskCanvas(w, h, (x) => word(x, p.num, w / 2, 520 * PX, 150 * PX, 0.02));
  const a = maskCanvas(w, h, (x) => {
    keyline(x, w, h, 14 * PX, 5 * PX, 16 * PX);
    glyph(x, p.glyph, 70 * PX, 62 * PX, w - 140 * PX, 150 * PX);
  });
  return (postMaskCache[key] = packMasks(w, h, [r, g, null, a]));
}

// ------------------------------------------------------------------------------------------------ the sheeting face
const FACE_VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vUv;
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const FACE_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D uMap; uniform float uBg; uniform float uWord; uniform float uA; uniform float uB; uniform float uFade; uniform vec3 uTint; uniform vec3 uBack;
varying vec2 vUv;
void main(){
  vec4 m = texture2D(uMap, vUv);
  float v = uBg;
  v = max(v, mix(uBg, uWord, m.r));
  v = max(v, mix(uBg, uA, m.g));
  v = max(v, mix(uBg, uB, m.b));
  // the face's microprism grain, only up close
  vec2 g = vUv * vec2(240.0, 160.0);
  float grain = 0.94 + 0.06 * abs(sin(g.x * 3.14159) * sin(g.y * 3.14159));
  vec3 col = uTint * v * grain;
  col *= 1.0 - 0.92 * m.a;
  col = mix(uBack, col, uFade);
  gl_FragColor = vec4(col, 1.0);
#include <fog_fragment>
}`;
function makeFace(tex) {
  const m = new THREE.ShaderMaterial({
    vertexShader: FACE_VERT,
    fragmentShader: FACE_FRAG,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {uBg: {value: 0}, uWord: {value: 0}, uA: {value: 0}, uB: {value: 0}, uFade: {value: 1}, uTint: {value: new THREE.Color('#fff3df')}, uBack: {value: new THREE.Color('#0c0d0f')}},
    ]),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  m.uniforms.uMap = {value: tex};
  return m;
}

// ------------------------------------------------------------------------------------------------ the marker
// The 600 x 400 mm face in a black aluminium tray. Opened up (explode 0..1) it separates into its layers: the clear
// top film, the microprism layer (shown 200x size, the legend's tuned prisms tinted when they are the ones returning
// light to the eye) and the tray.
function cubeCornerGeometry(L) {
  const h = (L * Math.sqrt(3)) / 2;
  const dz = L / Math.sqrt(6); // a cube corner's depth below its equilateral base
  const B = [[-L / 2, -h / 3], [L / 2, -h / 3], [0, (2 * h) / 3]];
  const pos = [];
  for (let i = 0; i < 3; i++) {
    const a = B[i];
    const b = B[(i + 1) % 3];
    pos.push(0, 0, -dz, a[0], a[1], 0, b[0], b[1], 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return {g, h};
}
export function buildMarker() {
  const group = new THREE.Group();
  const masks = markerMasks();
  const W = MARKER.w;
  const H = MARKER.h;
  const tray = box(group, MAT.tray, [-W / 2 - 0.012, W / 2 + 0.012], [-H / 2 - 0.012, H / 2 + 0.012], [0, 0.022], 0.006);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), makeFace(masks.tex));
  face.position.z = 0.0225;
  face.renderOrder = 2;
  group.add(face);
  // the prism layer
  const L = 0.03;
  const {g, h} = cubeCornerGeometry(L);
  const rows = Math.floor(H / h);
  const cols = Math.floor(W / (L / 2)) - 1;
  const n = rows * cols;
  const pm = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.22, metalness: 0.85, envMapIntensity: 1.0});
  pm.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * 0.42;\n#endif');
  };
  pm.customProgramCacheKey = () => 'prism';
  const prisms = new THREE.InstancedMesh(g, pm, n);
  const cls = new Uint8Array(n);
  const m4 = new THREE.Matrix4();
  const x0 = -W / 2 + L / 2;
  const y0 = -H / 2 + (H - rows * h) / 2;
  let i = 0;
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const up = (r + k) % 2 === 0;
      const cx = x0 + (k * L) / 2;
      const cy = y0 + r * h + (up ? h / 3 : (2 * h) / 3);
      m4.makeRotationZ(up ? 0 : Math.PI).setPosition(cx, cy, 0);
      prisms.setMatrixAt(i, m4);
      // which sheeting this prism belongs to, from the masks under its centre
      const u = Math.round(((cx + W / 2) / W) * (masks.w - 1));
      const v = Math.round(((cy + H / 2) / H) * (masks.h - 1));
      const o = (v * masks.w + u) * 4;
      const [mr, mg, mb] = [masks.data[o] > 96, masks.data[o + 1] > 96, masks.data[o + 2] > 96];
      cls[i] = mg && mb ? 4 : mb ? 3 : mg ? 2 : mr ? 1 : 0;
      prisms.setColorAt(i, new THREE.Color('#40454c'));
      i++;
    }
  prisms.castShadow = false;
  prisms.visible = false;
  group.add(prisms);
  const film = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({color: '#cfe3ff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide}),
  );
  const filmEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W, H)), new THREE.LineBasicMaterial({color: '#9fb3c8', transparent: true, opacity: 0.6}));
  film.add(filmEdge);
  film.visible = false;
  group.add(film);
  const cA = new THREE.Color();
  const grey = new THREE.Color('#40454c');
  const lastKey = {v: ''};
  /** st: markerState; explode 0..1 */
  const update = (st, explode) => {
    const u = face.material.uniforms;
    // shown at 0.8 of the return so the brightest legend stays just under the bloom threshold
    u.uBg.value = 0.8 * st.bg;
    u.uWord.value = 0.8 * st.word;
    u.uA.value = 0.8 * st.v70;
    u.uB.value = 0.8 * st.v35;
    const e = explode;
    u.uFade.value = 1 - Math.min(1, e * 1.6);
    prisms.visible = e > 0.01;
    film.visible = e > 0.01;
    prisms.position.set(0.42 * e, 0.2 * e, 0.03 + 0.22 * e);
    film.position.set(0.84 * e, 0.4 * e, 0.03 + 0.44 * e);
    film.material.opacity = 0.07 * Math.min(1, e * 2);
    filmEdge.material.opacity = 0.6 * Math.min(1, e * 2);
    if (prisms.visible) {
      const k70 = st.k70;
      const k35 = st.k35;
      const key = `${k70.toFixed(2)}-${k35.toFixed(2)}`;
      if (key !== lastKey.v) {
        lastKey.v = key;
        for (let j = 0; j < n; j++) {
          const c = cls[j];
          const on = c === 1 ? Math.max(k70, k35) : c === 2 ? k70 : c === 3 ? k35 : c === 4 ? Math.max(k70, k35) : 0;
          // tuned prisms read a quiet amber even when idle, so the legend is visible in the layer
          const idle = c === 0 ? 0 : 0.28;
          prisms.setColorAt(j, cA.copy(grey).lerp(ACCENT, Math.max(idle, on)));
        }
        prisms.instanceColor.needsUpdate = true;
      }
    }
  };
  return {group, face, tray, prisms, film, update};
}

// ------------------------------------------------------------------------------------------------ the truck
let zebraTex = null;
function zebra() {
  if (zebraTex) return zebraTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#e9e5da';
  x.fillRect(0, 0, 512, 32);
  x.fillStyle = '#d9a21b';
  for (let i = -2; i < 22; i++) {
    x.beginPath();
    x.moveTo(i * 25.6, 32);
    x.lineTo(i * 25.6 + 12.8, 32);
    x.lineTo(i * 25.6 + 44.8, 0);
    x.lineTo(i * 25.6 + 32, 0);
    x.fill();
  }
  zebraTex = new THREE.CanvasTexture(c);
  zebraTex.colorSpace = THREE.SRGBColorSpace;
  zebraTex.anisotropy = 8;
  return zebraTex;
}
/**
 * The Tata LPT 1613-class rigid truck. Rear face at z = 0, front bumper at z = -8.3.
 * Returns the parts the frame drives: the marker, the retro tapes, the lamps, the headlamp and eye points.
 */
export function buildTruck({withMarker = true} = {}) {
  const T = TRUCK;
  const root = new THREE.Group();
  const halfW = T.W / 2;
  // chassis
  for (const sx of [-1, 1]) box(root, MAT.chassis, [sx * 0.43 - 0.04, sx * 0.43 + 0.04], [0.8, 1.06], [-8.0, -0.25]);
  box(root, MAT.chassis, [-1.15, 1.15], [0.86, 1.02], [-0.2, -0.06]);
  // load body: floor, sides with ribs and stakes, headboard
  box(root, MAT.ochreDark, [-halfW, halfW], [1.08, T.floor], [-T.bodyLen, -0.02], 0.01);
  for (const sx of [-1, 1]) {
    const xo = sx * (halfW - 0.025);
    box(root, MAT.ochre, [xo - 0.025, xo + 0.025], [T.floor, T.top], [-T.bodyLen, -0.06], 0.008);
    for (const y of [1.62, 2.06, 2.5]) box(root, MAT.ochreDark, [xo - 0.04 * (sx < 0 ? 1 : 0) - 0.005, xo + 0.04 * (sx > 0 ? 1 : 0) + 0.005], [y - 0.03, y + 0.03], [-T.bodyLen + 0.05, -0.1], 0.01);
    for (let z = -0.9; z > -T.bodyLen; z -= 1.2) box(root, MAT.ochreDark, [xo - 0.05, xo + 0.05], [T.floor, T.top], [z - 0.04, z + 0.04], 0.01);
  }
  box(root, MAT.ochre, [-halfW, halfW], [T.floor, T.top + 0.25], [-T.bodyLen - 0.06, -T.bodyLen], 0.01);
  // the tarp: a low hump over the load, and the rear flap tied down above the tailgate
  const hump = mesh(new THREE.CylinderGeometry(1, 1, T.bodyLen - 0.12, 40, 1, false, -Math.PI / 2, Math.PI), MAT.tarp);
  hump.rotation.x = Math.PI / 2;
  hump.scale.set(halfW - 0.02, 1, 0.42);
  hump.position.set(0, T.top - 0.02, -T.bodyLen / 2 - 0.03);
  root.add(hump);
  const yGate = T.floor + T.gateH;
  box(root, MAT.tarp, [-halfW + 0.1, halfW - 0.1], [yGate + 0.02, T.top + 0.05], [-0.09, -0.05], 0.015);
  for (const x of [-0.75, 0, 0.75]) box(root, MAT.rope, [x - 0.008, x + 0.008], [yGate + 0.02, T.top + 0.1], [-0.05, -0.035]);
  box(root, MAT.rope, [-halfW + 0.1, halfW - 0.1], [yGate + 0.3, yGate + 0.316], [-0.05, -0.035]);
  // rear corner posts and the top rail
  for (const sx of [-1, 1]) box(root, MAT.ochreDark, [sx * halfW - (sx > 0 ? T.post : 0), sx * halfW + (sx < 0 ? T.post : 0)], [1.08, T.top], [-0.1, 0], 0.01);
  box(root, MAT.ochreDark, [-halfW, halfW], [T.top - 0.07, T.top], [-0.1, 0], 0.01);
  // the tailgate, two pressed ribs clear of the marker
  box(root, MAT.ochre, [-halfW + T.post, halfW - T.post], [T.floor, yGate], [-0.07, -0.01], 0.012);
  for (const y of [T.floor + 0.08, yGate - 0.1]) box(root, MAT.ochreDark, [-halfW + T.post + 0.05, halfW - T.post - 0.05], [y - 0.025, y + 0.025], [-0.02, 0.0], 0.008);
  // hinges and chains
  for (const x of [-0.8, 0.8]) box(root, MAT.steel, [x - 0.06, x + 0.06], [T.floor - 0.03, T.floor + 0.03], [-0.03, 0.01], 0.01);
  // tail lamps, indicators, reflectors on the rear cross member
  const tail = lampMat('#ff2a1a', 1.5);
  const ind = lampMat('#ff9a2a', 0.25);
  for (const sx of [-1, 1]) {
    box(root, MAT.chassis, [sx * T.lampX - 0.2, sx * T.lampX + 0.2], [T.lampY - 0.1, T.lampY + 0.1], [-0.08, -0.02], 0.02);
    box(root, tail, [sx * T.lampX - 0.08, sx * T.lampX + 0.08], [T.lampY - 0.055, T.lampY + 0.055], [-0.03, 0.005], 0.015);
    box(root, ind, [sx * (T.lampX + 0.13) - 0.04, sx * (T.lampX + 0.13) + 0.04], [T.lampY - 0.045, T.lampY + 0.045], [-0.03, 0.004], 0.012);
  }
  // retroreflective parts: the red contour tape (AIS-090) and two round reflectors
  const tapeMat = retroMat('#ff2d1e');
  const tw = T.tapeW;
  const tapes = [];
  tapes.push(box(root, tapeMat, [-halfW + 0.02, halfW - 0.02], [T.top - 0.06, T.top - 0.06 + tw], [0, 0.006]));
  tapes.push(box(root, tapeMat, [-halfW + T.post + 0.04, halfW - T.post - 0.04], [T.floor + 0.012, T.floor + 0.012 + tw], [-0.01, 0.004]));
  for (const sx of [-1, 1]) tapes.push(box(root, tapeMat, [sx * (halfW - 0.05) - tw / 2, sx * (halfW - 0.05) + tw / 2], [1.1, T.top - 0.08], [0, 0.006]));
  const refl = retroMat('#ff3322');
  for (const sx of [-1, 1]) {
    const r = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 28), refl, sx * 0.72, T.lampY, -0.01, root);
    r.rotation.x = Math.PI / 2;
  }
  // the rear underrun guard: 550 mm to its bottom edge, zebra paint, two brackets up to the chassis
  const zmat = new THREE.MeshStandardMaterial({color: '#b8b4aa', map: zebra(), roughness: 0.6, emissive: new THREE.Color('#ffffff'), emissiveMap: zebra(), emissiveIntensity: 0});
  const rupd = box(root, zmat, [-T.rupdW / 2, T.rupdW / 2], [T.rupdY, T.rupdY + T.rupdH], [T.rupdZ - 0.1, T.rupdZ]);
  for (const x of [-0.55, 0.55]) box(root, MAT.chassis, [x - 0.04, x + 0.04], [T.rupdY + T.rupdH, 0.86], [T.rupdZ - 0.08, T.rupdZ - 0.02]);
  // wheels: duals at the rear, singles at the front; mud flaps behind the rear wheels
  const zr = -T.rearAxle;
  const zf = -T.rearAxle - T.wb;
  for (const sx of [-1, 1]) {
    wheel(root, T.tyreR, T.tyreW, sx * (T.dualX - 0.15), T.tyreR, zr, 0.3);
    wheel(root, T.tyreR, T.tyreW, sx * (T.dualX + 0.15), T.tyreR, zr, 0.3);
    wheel(root, T.tyreR, T.tyreW, sx * T.frontX, T.tyreR, zf, 0.3);
    box(root, MAT.rubber, [sx * T.dualX - 0.32, sx * T.dualX + 0.32], [0.24, 0.88], [zr + 0.72, zr + 0.74]);
    box(root, MAT.chassis, [sx * T.dualX - 0.34, sx * T.dualX + 0.34], [1.02, 1.08], [zr - 0.6, zr + 0.6], 0.02);
  }
  // fuel tank and battery box
  const tank = mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 28), MAT.steel, -0.92, 0.75, -4.2, root);
  tank.rotation.x = Math.PI / 2;
  box(root, MAT.chassis, [0.62, 1.1], [0.55, 0.95], [-4.6, -3.9], 0.02);
  // the cab: forward control, flat front, the headlamps in the bumper
  const cz1 = -T.bodyLen - T.cabGap;
  const cz0 = cz1 - T.cabLen;
  box(root, MAT.cab, [-T.cabW / 2, T.cabW / 2], [T.cabBot, T.cabTop], [cz0, cz1], 0.09);
  // glass as thin panes facing out, so the cab can be looked out of from the driver's seat
  const pane = (w, h, x, y, z, ry) => {
    const m = mesh(new THREE.PlaneGeometry(w, h), MAT.glass, x, y, z, root);
    m.rotation.y = ry;
    return m;
  };
  pane(T.cabW - 0.24, 0.83, 0, 2.365, cz0 - 0.004, Math.PI);
  for (const sx of [-1, 1]) pane(0.82, 0.67, sx * (T.cabW / 2 + 0.004), 2.285, cz0 + 0.59, (sx * Math.PI) / 2);
  box(root, MAT.grille, [-0.7, 0.7], [1.15, 1.6], [cz0 - 0.02, cz0 + 0.04], 0.02);
  box(root, MAT.chassis, [-T.cabW / 2 - 0.03, T.cabW / 2 + 0.03], [0.68, 1.02], [-T.len, cz0 + 0.06], 0.03);
  const headMat = lampMat('#fff1dc', 1.4);
  for (const sx of [-1, 1]) {
    const hl = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 32), headMat, sx * T.head.x, T.head.y, -T.len - 0.005, root);
    hl.rotation.x = Math.PI / 2;
    box(root, MAT.steel, [sx * 1.28 - 0.04, sx * 1.28 + 0.04], [2.05, 2.55], [cz0 + 0.25, cz0 + 0.37], 0.02);
  }
  box(root, MAT.chassis, [-0.95, 0.95], [0.45, 0.7], [cz0 + 0.1, cz0 + 0.5]);
  const shadow = blob(root, 3.4, 10.2, -4.15);
  let marker = null;
  if (withMarker) {
    marker = buildMarker();
    marker.group.position.set(0, MARKER.y, -0.012);
    root.add(marker.group);
  }
  const P = {
    markerAt: new V3(...MARKER_AT),
    head: [new V3(-T.head.x, T.head.y, -T.len), new V3(T.head.x, T.head.y, -T.len)],
    eye: new V3(T.eye.x, T.eye.y, -T.len + T.eye.back),
    tail: [new V3(-T.lampX, T.lampY, 0.05), new V3(T.lampX, T.lampY, 0.05)],
  };
  return {root, marker, tapes, tapeMat, refl, zmat, rupd, headMat, tail, P, shadow};
}

// ------------------------------------------------------------------------------------------------ the cars
function profileShape(pts, P, sx, sy) {
  const s = new THREE.Shape();
  const top = pts.map(([u, v]) => [u * sx, v * sy]);
  s.moveTo(...top[0]);
  for (const p of top.slice(1)) s.lineTo(...p);
  // the sill back to the front, around both wheel arches
  const rA = P.tyreR + 0.07;
  const sill = 0.3 * sy;
  const ax = [P.fOH + P.wb, P.fOH];
  for (const a of ax) {
    s.lineTo(a + rA, sill);
    s.absarc(a, P.tyreR, rA, Math.asin(Math.min(1, (sill - P.tyreR) / rA)), Math.PI - Math.asin(Math.min(1, (sill - P.tyreR) / rA)), false);
  }
  s.lineTo(...top[0]);
  return s;
}
function extrudeSide(shape, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 24});
  // shape x is the length (back from the front), y up, extrusion across: turn it into the car's frame
  g.rotateY(-Math.PI / 2);
  g.translate(width / 2 - bevel, 0, 0);
  g.computeVertexNormals();
  return g;
}
function polyShape(pts, sx, sy) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0] * sx, pts[0][1] * sy);
  for (const p of pts.slice(1)) s.lineTo(p[0] * sx, p[1] * sy);
  s.closePath();
  return s;
}
/** a hatchback or an SUV from the same profile. Front at z = 0, body toward +z. */
export function buildCar(key) {
  const P = CARS[key];
  const root = new THREE.Group();
  const sx = P.L / 3.85;
  const sy = P.H / 1.5;
  const paint = std(P.paint, 0.38, 0.05, {envMapIntensity: 0.8});
  const body = mesh(extrudeSide(profileShape(HATCH_TOP, P, sx, sy), P.W, 0.05), paint);
  const glass = mesh(extrudeSide(polyShape(HATCH_GLASS, sx, sy), P.W - 0.2, 0.04), MAT.glass);
  const roof = mesh(extrudeSide(polyShape(HATCH_ROOF, sx, sy), P.W - 0.24, 0.025), paint);
  root.add(body, glass, roof);
  const r = P.tyreR;
  for (const s of [-1, 1]) {
    wheel(root, r, 0.19, s * (P.W / 2 - 0.12), r, P.fOH, r * 0.62);
    wheel(root, r, 0.19, s * (P.W / 2 - 0.12), r, P.fOH + P.wb, r * 0.62);
    box(root, paint, [s * (P.W / 2 + 0.02) - 0.07, s * (P.W / 2 + 0.02) + 0.07], [1.0 * sy - 0.05, 1.0 * sy + 0.06], [1.32 * sx, 1.46 * sx], 0.02);
  }
  const headMat = lampMat('#fff4e2', 1.6);
  for (const s of [-1, 1]) box(root, headMat, [s * P.lamp.x - 0.16, s * P.lamp.x + 0.16], [P.lamp.y - 0.05, P.lamp.y + 0.05], [0.04 * sx, 0.16 * sx], 0.03);
  box(root, MAT.grille, [-0.42, 0.42], [0.42 * sy, 0.6 * sy], [0.0, 0.08], 0.02);
  const tail = lampMat('#ff2a1a', 0.6);
  for (const s of [-1, 1]) box(root, tail, [s * 0.68 - 0.12, s * 0.68 + 0.12], [0.86 * sy, 0.97 * sy], [P.L - 0.1, P.L + 0.005], 0.02);
  blob(root, P.W + 0.7, P.L + 0.9, P.L / 2);
  const F = followerLocal(key);
  return {root, headMat, P: {head: F.head.map((h) => new V3(...h)), eye: new V3(...F.eye)}, dims: P};
}
/** the follower truck: the same truck, turned so its front bumper is the origin */
export function buildFollowerTruck() {
  const t = buildTruck({withMarker: false});
  const root = new THREE.Group();
  t.root.position.z = TRUCK.len;
  root.add(t.root);
  const F = followerLocal('truck');
  return {root, headMat: t.headMat, P: {head: F.head.map((h) => new V3(...h)), eye: new V3(...F.eye)}, truck: t};
}

// ------------------------------------------------------------------------------------------------ the posts
export function buildPost(p) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.035, 0.035, POST.y + POST.h / 2 + 0.05, 16), MAT.pole, 0, (POST.y + POST.h / 2 + 0.05) / 2, -0.03, g);
  box(g, MAT.tray, [-POST.w / 2 - 0.012, POST.w / 2 + 0.012], [POST.y - POST.h / 2 - 0.012, POST.y + POST.h / 2 + 0.012], [-0.02, 0.0], 0.006);
  const masks = postMasks(p);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(POST.w, POST.h), makeFace(masks.tex));
  face.position.set(0, POST.y, 0.001);
  g.add(face);
  // the plate faces the traffic it serves, toed 4° toward the road
  const facing = p.side < 0 ? 0 : Math.PI;
  g.rotation.y = facing + p.side * -0.07;
  g.position.set(p.side * POST.x, 0, -p.c);
  return {group: g, face, p, at: new V3(p.side * POST.x, POST.y, -p.c)};
}

// ------------------------------------------------------------------------------------------------ the road
const ZONE_GLSL = ZONES.filter((z) => z.pattern)
  .map((z) => `if (c >= ${z.c0.toFixed(1)} && c < ${z.c1.toFixed(1)}) return ${z.pattern.toFixed(1)};`)
  .join('\n  ');
const ROAD_COMMON = /* glsl */ `
uniform vec3 uHL0; uniform vec3 uHL1; uniform vec3 uHLDir; uniform float uHLCos; uniform float uRetro; uniform float uZoneK; uniform vec3 uZoneCol;
varying vec3 vWp;
float rh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), u.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + vec2(1.0, 1.0)), u.x), u.y); }
// box-filtered coverage of [a, b] by a pixel of width w around x
float cover(float x, float a, float b, float w){ w = max(w, 1e-4); return clamp((min(b, x + 0.5 * w) - max(a, x - 0.5 * w)) / w, 0.0, 1.0); }
float zonePattern(float c){
  ${ZONE_GLSL}
  return 0.0;
}
float lampE(vec3 p, vec3 h){ vec3 v = p - h; float r2 = max(dot(v, v), 1.0); float c = dot(v * inversesqrt(r2), uHLDir);
  return smoothstep(uHLCos, uHLCos + 0.05, c) / r2; }
// the beads' return falls off with the observation angle (lamp, paint, viewer): about 2.5° wide
float beadK(vec3 p, vec3 h){ float c = dot(normalize(h - p), normalize(cameraPosition - p)); float a = acos(clamp(c, -1.0, 1.0)) / 0.0436;
  return 0.06 + 0.94 * exp(-a * a); }
// the paint: edge lines by zone, the centre line, the zebra crossing and its stop lines
float paintAt(vec3 p){
  float c = -p.z;
  float x = p.x;
  float ax = abs(x);
  float wx = fwidth(x);
  float wc = fwidth(c);
  float z = zonePattern(c);
  float m = cover(ax, ${(ROAD.half - ROAD.edgeW).toFixed(3)}, ${ROAD.half.toFixed(3)}, wx);
  float xi = ${(ROAD.half - ROAD.edgeW).toFixed(3)};
  if (z > 1.5) {
    m = max(m, cover(ax, ${(ROAD.half - 2.0 * ROAD.edgeW - ROAD.gapW).toFixed(3)}, ${(ROAD.half - ROAD.edgeW - ROAD.gapW).toFixed(3)}, wx));
    xi = ${(ROAD.half - 2.0 * ROAD.edgeW - ROAD.gapW).toFixed(3)};
  }
  if (z > 0.5) {
    float f = fract(c / ${ROAD.pitch.toFixed(2)}) * ${ROAD.pitch.toFixed(2)};
    m = max(m, cover(ax, xi - ${ROAD.tick.toFixed(3)}, xi, wx) * cover(f, 0.0, ${ROAD.tickW.toFixed(3)}, wc));
  }
  float cl = cover(x, -0.075, 0.075, wx);
  if (z < 0.5) { float f = fract(c / ${(ROAD.centreMark + ROAD.centreGap).toFixed(2)}) * ${(ROAD.centreMark + ROAD.centreGap).toFixed(2)}; cl *= cover(f, 0.0, ${ROAD.centreMark.toFixed(2)}, wc); }
  float cz = abs(c - ${CROSSING.c.toFixed(1)});
  if (cz < ${(CROSSING.len / 2 + 0.01).toFixed(2)}) cl = 0.0;
  m = max(m, cl * step(cz, 400.0));
  // zebra: 500 mm stripes along the traffic, 500 mm gaps, across the carriageway
  float zx = fract((x + 3.5) / 1.0);
  float zb = cover(zx, 0.0, 0.5, wx) * cover(c, ${(CROSSING.c - CROSSING.len / 2).toFixed(2)}, ${(CROSSING.c + CROSSING.len / 2).toFixed(2)}, wc) * step(ax, 3.2);
  m = max(m, zb);
  // stop lines 2 m before the crossing, each on its own side
  m = max(m, cover(c, ${(CROSSING.c - CROSSING.len / 2 - 2.2).toFixed(2)}, ${(CROSSING.c - CROSSING.len / 2 - 2.0).toFixed(2)}, wc) * cover(x, -3.3, 0.0, wx));
  m = max(m, cover(c, ${(CROSSING.c + CROSSING.len / 2 + 2.0).toFixed(2)}, ${(CROSSING.c + CROSSING.len / 2 + 2.2).toFixed(2)}, wc) * cover(x, 0.0, 3.3, wx));
  return m * step(ax, ${ROAD.half.toFixed(2)});
}
`;
export function buildRoad() {
  const root = new THREE.Group();
  const C0 = -120;
  const C1 = 1300;
  const len = C1 - C0;
  const width = 2 * (ROAD.half + ROAD.shoulder);
  const mat = std('#34363a', 0.86, 0.0);
  const U = {
    uHL0: {value: new V3()},
    uHL1: {value: new V3()},
    uHLDir: {value: new V3(0, -0.02, -1)},
    uHLCos: {value: Math.cos(0.46)},
    uRetro: {value: 6.2},
    uZoneK: {value: 0},
    uZoneCol: {value: ACCENT.clone()},
  };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + ROAD_COMMON)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  float paint = paintAt(vWp);
  float agg = rn(vWp.xz * 38.0) * 0.6 + rn(vWp.xz * 9.0) * 0.4;
  float mott = rn(vWp.xz * 0.35 + 7.0);
  float lanePos = abs(abs(vWp.x) - 1.75);
  float wheelPath = 1.0 - 0.1 * (1.0 - smoothstep(0.45, 1.1, abs(lanePos - 0.85)));
  float shoulder = step(${ROAD.half.toFixed(2)}, abs(vWp.x));
  vec3 asph = diffuseColor.rgb * (0.78 + 0.32 * agg) * (0.9 + 0.2 * mott) * wheelPath * (1.0 + 0.08 * shoulder);
  float wear = 0.82 + 0.18 * rn(vWp.xz * vec2(3.0, 0.6));
  diffuseColor.rgb = mix(asph, vec3(0.82, 0.81, 0.77) * wear, paint);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.55, paint);')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  float E = lampE(vWp, uHL0) * beadK(vWp, uHL0) + lampE(vWp, uHL1) * beadK(vWp, uHL1);
  totalEmissiveRadiance += paint * vec3(1.0, 0.98, 0.93) * min(1.05, uRetro * pow(E, 0.4)) * wear;
  // the zone display: a thin amber line across the road where each zone begins
  float czz = -vWp.z;
  float zl = 0.0;
  ${ZONES.slice(1)
    .map((z) => `zl = max(zl, cover(czz, ${(z.c0 - 0.2).toFixed(1)}, ${(z.c0 + 0.2).toFixed(1)}, fwidth(czz)));`)
    .join('\n  ')}
  totalEmissiveRadiance += uZoneCol * zl * uZoneK * 0.9;`,
      );
  };
  mat.customProgramCacheKey = () => 'road-v2';
  const road = new THREE.Mesh(new THREE.PlaneGeometry(width, len, 1, 1), mat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -(C0 + C1) / 2);
  road.receiveShadow = true;
  root.add(road);
  // earthen shoulders and the ground: laterite and dry grass, varied by noise
  const gmat = std('#3a3326', 1.0);
  gmat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWp;
float gh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), u.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), u.x), u.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  float ax = abs(vWp.x);
  float n1 = gn(vWp.xz * 0.18) * 0.6 + gn(vWp.xz * 1.3) * 0.4;
  float n2 = gn(vWp.xz * 7.0);
  vec3 soil = vec3(0.085, 0.052, 0.032);
  vec3 grass = vec3(0.05, 0.058, 0.03);
  vec3 dry = vec3(0.11, 0.095, 0.06);
  float g = smoothstep(6.0, 7.5, ax);
  vec3 col = mix(soil, mix(grass, dry, n1), g);
  diffuseColor.rgb = col * (0.75 + 0.5 * n2);`,
      );
  };
  gmat.customProgramCacheKey = () => 'ground-v1';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, len + 600, 1, 1), gmat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, -(C0 + C1) / 2);
  ground.receiveShadow = true;
  root.add(ground);
  return {root, road, U};
}

// ------------------------------------------------------------------------------------------------ scenery
let stoneTex = null;
function kmStoneTexture() {
  if (stoneTex) return stoneTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const x = c.getContext('2d');
  x.fillStyle = '#e4e1d8';
  x.fillRect(0, 0, 256, 384);
  x.fillStyle = '#d8a22a';
  x.fillRect(0, 0, 256, 150);
  x.fillStyle = '#1b1b1b';
  x.textAlign = 'center';
  x.font = '700 64px Inter';
  x.fillText('NH', 128, 118);
  x.font = '700 92px Inter';
  x.fillText('12', 128, 268);
  x.font = '600 40px Inter';
  x.fillText('KM', 128, 330);
  stoneTex = new THREE.CanvasTexture(c);
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  return stoneTex;
}
export function buildScenery(seed = 7) {
  const root = new THREE.Group();
  const r = rng(seed);
  // avenue trees: lime-washed trunks, the way highway trees are painted, every 9-15 m on both sides
  const trees = [];
  for (const side of [-1, 1])
    for (let c = -100; c < 1250; c += 9 + r() * 6) {
      if (c > 560 && c < 740 && r() < 0.6) continue; // the village has fewer trees by the road
      if (r() < 0.18) continue;
      trees.push({x: side * (8.5 + r() * 4.5), c, h: 5 + r() * 4, s: 2.2 + r() * 1.6});
    }
  // the trees behind, in loose groups
  for (let i = 0; i < 420; i++) {
    const side = r() < 0.5 ? -1 : 1;
    trees.push({x: side * (16 + r() * 120), c: -150 + r() * 1500, h: 6 + r() * 6, s: 2.6 + r() * 2.6});
  }
  const n = trees.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.17, 1, 7), MAT.bark, n);
  const band = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.185, 1, 10), MAT.lime, n);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), MAT.leaf, n);
  const crown2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), MAT.leaf2, n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let k = 0;
  for (const t of trees) {
    m4.compose(new V3(t.x, t.h * 0.3, -t.c), q.identity(), new V3(1, t.h * 0.6, 1));
    trunk.setMatrixAt(k, m4);
    const near = Math.abs(t.x) < 14;
    m4.compose(new V3(t.x, 0.55, -t.c), q.identity(), new V3(near ? 1 : 0.001, 1.1, near ? 1 : 0.001));
    band.setMatrixAt(k, m4);
    e.set(0, r() * 6.28, 0);
    m4.compose(new V3(t.x, t.h * 0.72, -t.c), q.setFromEuler(e), new V3(t.s, t.s * 0.62, t.s));
    crown.setMatrixAt(k, m4);
    m4.compose(new V3(t.x + (r() - 0.5) * t.s, t.h * 0.62, -t.c + (r() - 0.5) * t.s), q.setFromEuler(e), new V3(t.s * 0.7, t.s * 0.5, t.s * 0.7));
    crown2.setMatrixAt(k, m4);
    k++;
  }
  for (const im of [trunk, band, crown, crown2]) {
    im.castShadow = true;
    im.receiveShadow = true;
    root.add(im);
  }
  // shrubs along the verge
  const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), MAT.leaf2, 360);
  for (let i = 0; i < 360; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const s = 0.3 + r() * 0.6;
    m4.compose(new V3(side * (6.6 + r() * 9), s * 0.4, -(-100 + r() * 1350)), q.identity(), new V3(s, s * 0.7, s));
    shrubs.setMatrixAt(i, m4);
  }
  shrubs.receiveShadow = true;
  root.add(shrubs);
  // the km stone and the 200 m stones
  const stoneMat = new THREE.MeshStandardMaterial({map: kmStoneTexture(), roughness: 0.85});
  const stoneGeo = new THREE.BoxGeometry(0.42, 0.65, 0.16);
  {
    const x = -(ROAD.half + ROAD.shoulder + 1.3);
    mesh(stoneGeo, [MAT.lime, MAT.lime, MAT.lime, MAT.lime, stoneMat, MAT.lime], x, 0.325, -300, root);
    // the cap: half a cylinder on its side, its flat face down on the block (theta pi/2..3pi/2 is the upper half once turned)
    const cap = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 24, 1, false, Math.PI / 2, Math.PI), std('#d8a22a', 0.8), x, 0.65, -300, root);
    cap.rotation.x = Math.PI / 2;
  }
  for (const c of [100, 500, 700, 900]) {
    mesh(new THREE.BoxGeometry(0.22, 0.38, 0.1), MAT.lime, -(ROAD.half + ROAD.shoulder + 1.2), 0.19, -c, root);
  }
  // the village: low plastered houses set back from the road, a shop with a tube light, warm windows
  const r2 = rng(seed + 11);
  const walls = ['#a59a86', '#8f8a7c', '#b0a58f', '#7f8577', '#9a8f80'];
  const win = new THREE.MeshStandardMaterial({color: '#000', emissive: new THREE.Color('#ffb066'), emissiveIntensity: 0.85});
  const winDark = std('#0b0c0e', 0.4, 0.2);
  const lights = [];
  for (const side of [-1, 1])
    for (let c = 585; c < 735; c += 11 + r2() * 7) {
      if (Math.abs(c - CROSSING.c) < 6) continue;
      const w = 5 + r2() * 4;
      const d = 5 + r2() * 3;
      const h = 2.9 + (r2() < 0.35 ? 2.9 : 0);
      const x0 = side * (11 + r2() * 4);
      const g = new THREE.Group();
      const wall = std(walls[Math.floor(r2() * walls.length)], 0.95);
      box(g, wall, [-w / 2, w / 2], [0, h], [-d / 2, d / 2], 0.02);
      box(g, wall, [-w / 2, w / 2], [h, h + 0.45], [-d / 2, -d / 2 + 0.12]);
      box(g, wall, [-w / 2, w / 2], [h, h + 0.45], [d / 2 - 0.12, d / 2]);
      // the face toward the road: a door and a window or two, some lit
      const lit = r2() < 0.55;
      box(g, std('#3a2a1e', 0.8), [-0.45, 0.45], [0, 2.05], [d / 2, d / 2 + 0.03]);
      for (const wx of [-w / 2 + 1.1, w / 2 - 1.1]) box(g, lit && r2() < 0.8 ? win : winDark, [wx - 0.45, wx + 0.45], [1.0, 1.95], [d / 2, d / 2 + 0.025]);
      if (h > 4) for (const wx of [-w / 2 + 1.1, w / 2 - 1.1]) box(g, r2() < 0.4 ? win : winDark, [wx - 0.45, wx + 0.45], [3.9, 4.8], [d / 2, d / 2 + 0.025]);
      g.position.set(x0, 0, -c);
      g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(g);
      if (lit && lights.length < 3 && Math.abs(c - CROSSING.c) < 50) lights.push(new V3(x0 - side * (d / 2 + 1.5), 2.6, -c));
    }
  // the chai shop by the crossing: an open front, a tube light, a bench
  {
    const g = new THREE.Group();
    const c = CROSSING.c + 9;
    box(g, std('#6f6a5e', 0.9), [-2.2, 2.2], [0, 2.7], [-1.6, 1.6]);
    box(g, std('#2a3b45', 0.7), [-2.5, 2.5], [2.7, 2.82], [-1.8, 2.4], 0.02);
    box(g, std('#1a1512', 0.8), [-2.0, 2.0], [0.2, 2.4], [1.55, 1.6]);
    box(g, new THREE.MeshStandardMaterial({color: '#000', emissive: new THREE.Color('#dff3ff'), emissiveIntensity: 1.6}), [-0.6, 0.6], [2.5, 2.54], [1.9, 1.94]);
    box(g, std('#4a3a2c', 0.85), [-1.2, 1.2], [0.42, 0.48], [2.0, 2.4]);
    g.position.set(-(ROAD.half + ROAD.shoulder + 5.5), 0, -c);
    g.rotation.y = Math.PI / 2;
    root.add(g);
    lights.push(new V3(-(ROAD.half + ROAD.shoulder + 3.4), 2.4, -c));
  }
  return {root, lights};
}

// ------------------------------------------------------------------------------------------------ the sky
const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FRAG = /* glsl */ `uniform vec3 uHor; uniform vec3 uZen; uniform vec3 uMoon; uniform vec3 uTree; varying vec3 vDir;
  float sh(float x){ return fract(sin(x * 127.1) * 43758.5453); }
  float sn(float x){ float i = floor(x); float f = fract(x); return mix(sh(i), sh(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  void main(){
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHor, uZen, pow(clamp(h, 0.0, 1.0), 0.42));
    // a town's glow, low and warm, far down the road to the right
    float az = atan(d.x, -d.z);
    col += vec3(0.05, 0.03, 0.016) * exp(-pow((az - 0.55) / 0.4, 2.0)) * exp(-max(h, 0.0) * 16.0);
    // the moon's halo
    float md = max(dot(d, uMoon), 0.0);
    col += vec3(0.09, 0.11, 0.15) * pow(md, 90.0) + vec3(0.04, 0.05, 0.07) * pow(md, 12.0);
    // a tree line along the horizon
    float tl = 0.006 + 0.012 * sn(az * 14.0) + 0.006 * sn(az * 47.0 + 3.0);
    col = mix(col, uTree, 1.0 - smoothstep(tl - 0.0015, tl + 0.0015, h));
    gl_FragColor = vec4(col, 1.0);
  }`;
export function buildSky(fogColor, moonDir) {
  const root = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {uHor: {value: fogColor.clone()}, uZen: {value: new THREE.Color('#03060c')}, uMoon: {value: moonDir.clone()}, uTree: {value: new THREE.Color('#05070a')}},
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), mat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  root.add(dome);
  // stars: a fixed pixel size whatever the lens, brighter toward the zenith
  const r = rng(91);
  const N = 1800;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = 0.04 + r() * 0.96;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos.set([1400 * s * Math.cos(a), 1400 * u, 1400 * s * Math.sin(a)], i * 3);
    const b = Math.pow(r(), 3) * 0.9 * Math.min(1, u * 4);
    col.set([b * 0.92, b * 0.95, b], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true}));
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  root.add(stars);
  // the moon, a small disc
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({color: new THREE.Color(0.9, 0.92, 0.96), fog: false}));
  moon.position.copy(moonDir).multiplyScalar(1350);
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -8;
  root.add(moon);
  return {root, dome, stars, moon};
}

// ------------------------------------------------------------------------------------------------ the light path
// RAYS: the beam from the nearer headlamp to the marker (solid), the return to the eye (dashed), and the return cone's
// cross-section in the plane of the headlamp: the plain core, the "UNDER 70" ring, the "UNDER 35" ring beyond it. The
// rings are real size: at 50 m the first ring's inner edge is 0.5 m from the lamp. The eye is projected into the plane.
const RAY_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RAY_FRAG = /* glsl */ `uniform vec3 uCol; uniform float uA; uniform float uDash; uniform float uLen; varying vec2 vUv;
  void main(){ float s = vUv.y * uLen; float on = uDash > 0.0 ? step(fract(s / uDash), 0.55) : 1.0; if (on < 0.5) discard; gl_FragColor = vec4(uCol * uA, uA); }`;
const RING_FRAG = /* glsl */ `uniform float uR1; uniform float uR2; uniform float uR3; uniform float uEye; uniform float uA; uniform vec3 uAcc; varying vec2 vUv;
  float ring(float r, float a, float w){ return 1.0 - smoothstep(0.0, w, abs(r - a)); }
  void main(){
    float r = length(vUv - 0.5) * 2.0 * uR3 * 1.08;
    float w = fwidth(r) * 1.4;
    // which band holds the eye: 0 core, 1 the 70 ring, 2 beyond
    float b = uEye < uR1 ? 0.0 : (uEye < uR2 ? 1.0 : 2.0);
    float inCore = 1.0 - smoothstep(uR1 - w, uR1, r);
    float in70 = smoothstep(uR1 - w, uR1, r) * (1.0 - smoothstep(uR2 - w, uR2, r));
    float in35 = smoothstep(uR2 - w, uR2, r) * (1.0 - smoothstep(uR3 * 0.75, uR3, r));
    vec3 white = vec3(0.85, 0.88, 0.92);
    float f0 = b == 0.0 ? 0.22 : 0.04;
    float f1 = b == 1.0 ? 0.26 : 0.035;
    float f2 = b == 2.0 ? 0.24 : 0.03;
    vec3 col = white * inCore * f0 + uAcc * in70 * f1 + uAcc * in35 * f2;
    float line = max(ring(r, uR1, w), ring(r, uR2, w));
    col += mix(white, uAcc, step(0.5, b)) * line * 0.85;
    float a = inCore * f0 + in70 * f1 + in35 * f2 + line * 0.9;
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * uA, clamp(a, 0.0, 1.0) * uA);
  }`;
export function buildRays() {
  const root = new THREE.Group();
  const mk = (dash, col) =>
    new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 10, 1, true),
      new THREE.ShaderMaterial({vertexShader: RAY_VERT, fragmentShader: RAY_FRAG, uniforms: {uCol: {value: new THREE.Color(col)}, uA: {value: 1}, uDash: {value: dash}, uLen: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}),
    );
  const beam = mk(0, '#fff1dc');
  const back = mk(0.7, '#f2b632');
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: RAY_VERT,
    fragmentShader: RING_FRAG,
    uniforms: {uR1: {value: 0.5}, uR2: {value: 1}, uR3: {value: 1.6}, uEye: {value: 0.5}, uA: {value: 1}, uAcc: {value: ACCENT.clone()}},
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
  disc.renderOrder = 5;
  const eyeDot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({color: ACCENT, transparent: true}));
  const eyeTrue = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true}));
  const lampDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true}));
  const link = mk(0.12, '#f2b632');
  for (const m of [beam, back, link]) m.renderOrder = 6;
  for (const m of [eyeDot, eyeTrue, lampDot]) m.renderOrder = 7;
  root.add(beam, back, disc, eyeDot, eyeTrue, lampDot, link);
  root.visible = false;
  const up = new V3(0, 1, 0);
  const tmp = new V3();
  const q = new THREE.Quaternion();
  const place = (m, a, b, r) => {
    tmp.subVectors(b, a);
    const L = tmp.length();
    m.position.copy(a).addScaledVector(tmp, 0.5);
    q.setFromUnitVectors(up, tmp.normalize());
    m.quaternion.copy(q);
    m.scale.set(r, L, r);
    m.material.uniforms.uLen.value = L;
  };
  /** M marker, H nearer headlamp, E eye (world), k visibility 0..1, a1 a2 thresholds (deg) */
  const update = (M, H, E, k, A1d, A2d, thick = 1) => {
    root.visible = k > 0.01;
    if (!root.visible) return {};
    place(beam, H, M, 0.012 * thick);
    place(back, M, E, 0.012 * thick);
    beam.material.uniforms.uA.value = 0.75 * k;
    back.material.uniforms.uA.value = 0.95 * k;
    // the plane through H, normal along M->H
    const n = tmp.subVectors(H, M).normalize().clone();
    const dMH = M.distanceTo(H);
    const r1 = dMH * Math.tan((A1d * Math.PI) / 180);
    const r2 = dMH * Math.tan((A2d * Math.PI) / 180);
    const r3 = r2 * 1.45;
    // the eye's ray from M, met with that plane
    const dir = new V3().subVectors(E, M);
    const t = dMH / dir.dot(n);
    const Ep = M.clone().addScaledVector(dir, t);
    disc.position.copy(H);
    disc.quaternion.setFromUnitVectors(new V3(0, 0, 1), n);
    disc.scale.setScalar(r3 * 2 * 1.08);
    const u = disc.material.uniforms;
    u.uR1.value = r1;
    u.uR2.value = r2;
    u.uR3.value = r3;
    u.uEye.value = Ep.distanceTo(H);
    u.uA.value = k;
    eyeDot.position.copy(Ep);
    eyeTrue.position.copy(E);
    lampDot.position.copy(H);
    for (const m of [eyeDot, eyeTrue, lampDot]) m.material.opacity = k;
    place(link, E, Ep, 0.006);
    link.material.uniforms.uA.value = 0.8 * k;
    return {Ep, r1, r2, r3};
  };
  return {root, update, disc};
}
