// RetroPace's stage: a moonlit two-lane highway at night. The follower's low beams are the only strong light; the
// retroreflective parts (the marker, the tape, the edge lines, the posts) are lit by code from the observation angle,
// so what glows is what the driver of the following vehicle sees, whatever the camera does. points(st) gives every
// world point the views and the panels need; frame(st, cam, pts) draws one frame.
//
// Light rules (one line each, with the reason):
//   one moon, cold, day-for-night    bright enough to read every shape; the retroreflectors still stand far above it.
//   low beams, two spots             light falls off as 1/d², so the truck's tailgate is dim at 50 m and dark at 120 m.
//   retroreflection from α, not from the lamps   a renderer cannot ray-trace a 0.5° return cone; the optics module can.
//   bloom only above 0.92            the lamps glare; the legends stay sharp (they peak just under 1.0).
//   fog to the horizon colour        the road dissolves into the sky the way it does at night, no hard far edge.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {A1, A2, POSTS, ROAD, alpha3, gainAt, markerState, postState} from './optics.js';
import {buildCar, buildFollowerTruck, buildPost, buildRays, buildRoad, buildScenery, buildSky, buildTruck} from './world.js';

const V3 = THREE.Vector3;
export const FOG = '#0d1522';

export function createStage({canvas}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(FOG);
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor, 0.0042);
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.25, 1800);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4}));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(800, 450), 0.5, 0.4, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // a dim night environment for the paint and the glass: the sky's blue above, the dark land below, one soft moon
  {
    const env = new THREE.Scene();
    env.background = new THREE.Color('#0a111c');
    const g = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({color: '#050506', side: THREE.BackSide}));
    env.add(g);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 0.55, 0.65), side: THREE.DoubleSide}));
    m.position.set(-12, 14, -10);
    m.lookAt(0, 0, 0);
    env.add(m);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.6;
    pm.dispose();
  }
  const MOON_DIR = new V3(0.62, 0.5, -0.6).normalize();
  const moon = new THREE.DirectionalLight('#9fb6db', 1.5);
  moon.castShadow = true;
  const EXT = 22;
  Object.assign(moon.shadow.camera, {left: -EXT, right: EXT, top: EXT, bottom: -EXT, near: 1, far: 140});
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 3;
  scene.add(moon, moon.target);
  scene.add(new THREE.HemisphereLight('#3b4f70', '#0b0c0e', 1.0));

  const sky = buildSky(fogColor, MOON_DIR);
  scene.add(sky.root);
  const road = buildRoad();
  scene.add(road.root);
  const scenery = buildScenery();
  scene.add(scenery.root);
  // the shop's tube light (the last one) and two lit houses
  const LL = scenery.lights;
  const village = [LL[LL.length - 1], ...LL.slice(0, Math.min(2, LL.length - 1))].map((p, i) => {
    const l = new THREE.PointLight(i === 0 ? '#e8f4ff' : '#ffb36b', 14, 22, 2);
    l.position.copy(p);
    scene.add(l);
    return l;
  });
  void village;

  const truck = buildTruck();
  scene.add(truck.root);
  const tailGlow = new THREE.PointLight('#ff2a1a', 0.9, 9, 2);
  scene.add(tailGlow);
  const followers = {hatch: buildCar('hatch'), suv: buildCar('suv'), truck: buildFollowerTruck()};
  for (const f of Object.values(followers)) {
    f.root.visible = false;
    scene.add(f.root);
  }
  const posts = POSTS.map((p) => {
    const b = buildPost(p);
    scene.add(b.group);
    return b;
  });
  const rays = buildRays();
  scene.add(rays.root);

  // the follower's low beams: warm-white halogen, aimed 1% down, a soft-edged 26° cone
  const heads = [0, 1].map(() => {
    const s = new THREE.SpotLight('#fff0da', 900, 320, 0.46, 0.55, 2);
    scene.add(s, s.target);
    return s;
  });
  const HL_DIR = new V3(0, -0.025, -1).normalize();

  const size = {w: 1600, h: 900};
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  /**
   * Every world point a frame needs, from the drive state alone.
   * st: {cT truck rear chainage, cC follower front chainage, veh}
   */
  const points = (st) => {
    const f = followers[st.veh];
    const T = new V3(ROAD.lane, 0, -st.cT);
    const C = new V3(ROAD.lane, 0, -st.cC);
    const M = truck.P.markerAt.clone().add(T);
    // the nearer headlamp: the driver sits on the right, so the right lamp
    const H = f.P.head[1].clone().add(C);
    const H0 = f.P.head[0].clone().add(C);
    const E = f.P.eye.clone().add(C);
    const a = alpha3(M.toArray(), H.toArray(), E.toArray());
    const dMH = M.distanceTo(H);
    // the headlamp-to-eye gap s, measured across the line of sight
    const n = new V3().subVectors(H, M).normalize();
    const he = new V3().subVectors(E, H);
    const s = he.sub(n.clone().multiplyScalar(he.dot(n))).length();
    const ms = markerState(a, dMH);
    const ps = posts.map((b) => {
      const P = b.at;
      const ahead = P.z < H.z - 1 && !b.p.back;
      const ap = alpha3(P.toArray(), H.toArray(), E.toArray());
      const dp = P.distanceTo(H);
      // inside the beam: the lamp's cone, softened
      const cosA = new V3().subVectors(P, H).normalize().dot(HL_DIR);
      const lit = ahead ? THREE.MathUtils.smoothstep(cosA, Math.cos(0.62), Math.cos(0.4)) : 0;
      return {post: b, at: P, a: ap, d: dp, lit, ahead, ...postState(b.p, ap, dp)};
    });
    return {T, C, M, H, H0, E, a, dMH, s, ms, ps, f};
  };

  const tmp = new V3();
  const right = new V3().crossVectors(new V3(0, 1, 0), MOON_DIR).normalize();
  const upL = new V3().crossVectors(MOON_DIR, right);
  let texel = (2 * EXT) / moon.shadow.mapSize.x;
  const D2R = Math.PI / 180;

  /** st: drive state + {explode, rays, zones}; cam: {tx, ty, tz, az, el, d, fov, sx, sy} (degrees, metres) */
  const frame = (st, cam, P = points(st)) => {
    truck.root.position.copy(P.T);
    // the village drive is about the road and its posts: the lead truck is off ahead, out of the story
    truck.root.visible = st.seq !== 'village';
    tailGlow.visible = truck.root.visible;
    for (const [k, f] of Object.entries(followers)) {
      f.root.visible = k === st.veh;
      if (f.root.visible) f.root.position.copy(P.C);
    }
    // the marker, the tape, the reflectors, the zebra guard: all from the follower's observation angle
    truck.marker.update(P.ms, st.explode ?? 0);
    const g = gainAt(P.dMH);
    const tapeR = 1 / (1 + Math.pow(P.a / 1.1, 2));
    truck.tapeMat.emissiveIntensity = 0.62 * tapeR * g;
    truck.refl.emissiveIntensity = 0.75 * tapeR * g;
    truck.zmat.emissiveIntensity = 0.1 * g;
    for (const p of P.ps) {
      const u = p.post.face.material.uniforms;
      const k = p.lit;
      u.uBg.value = p.bg * k;
      u.uWord.value = p.word * k;
      u.uA.value = p.num * k;
      u.uB.value = 0;
    }
    // the low beams and the road's own retroreflection
    for (const [i, H] of [P.H0, P.H].entries()) {
      heads[i].position.copy(H);
      heads[i].target.position.copy(H).addScaledVector(HL_DIR, 40);
      heads[i].target.updateMatrixWorld();
    }
    road.U.uHL0.value.copy(P.H0);
    road.U.uHL1.value.copy(P.H);
    road.U.uHLDir.value.copy(HL_DIR);
    road.U.uZoneK.value = st.zones ?? 0;
    tailGlow.position.set(P.T.x, 0.7, P.T.z + 0.6);
    // the camera
    const tx = cam.tx;
    const ty = cam.ty;
    const tz = cam.tz;
    const az = cam.az * D2R;
    const el = cam.el * D2R;
    camera.position.set(tx + cam.d * Math.cos(el) * Math.sin(az), ty + cam.d * Math.sin(el), tz + cam.d * Math.cos(el) * Math.cos(az));
    camera.lookAt(tx, ty, tz);
    if (camera.fov !== cam.fov) {
      camera.fov = cam.fov;
      camera.updateProjectionMatrix();
    }
    camera.setViewOffset(size.w, size.h, -(cam.sx ?? 0), -(cam.sy ?? 0), size.w, size.h);
    camera.updateMatrixWorld();
    // the roadside trees hide when the camera stands out beyond their rows (the side elevation)
    scenery.root.children.forEach((c) => (c.visible = Math.abs(camera.position.x) < 14 || !c.isInstancedMesh));
    // the light path, its width kept to about a pixel and a half whatever the distance
    const thick = Math.max(1, camera.position.distanceTo(P.M.clone().lerp(P.H, 0.5)) / 22) * (cam.fov / 30);
    // the light path hides when the camera is at the eye: it would run straight into the lens
    const nearEye = THREE.MathUtils.smoothstep(camera.position.distanceTo(P.E), 1.2, 3.5);
    const rr = rays.update(P.M, P.H, P.E, (st.rays ?? 0) * nearEye, A1, A2, thick);
    // the moon's shadow follows the target, snapped to its texels
    tmp.set(tx, 0, tz);
    const r0 = Math.round(tmp.dot(right) / texel) * texel;
    const u0 = Math.round(tmp.dot(upL) / texel) * texel;
    moon.target.position.copy(right).multiplyScalar(r0).addScaledVector(upL, u0).addScaledVector(MOON_DIR, tmp.dot(MOON_DIR));
    moon.position.copy(moon.target.position).addScaledVector(MOON_DIR, 70);
    moon.target.updateMatrixWorld();
    sky.root.position.copy(camera.position);
    composer.render();
    return {rays: rr};
  };
  const pv = new V3();
  const project = (p) => {
    pv.copy(p).project(camera);
    if (pv.z > 1 || pv.z < -1) return null;
    return [(pv.x * 0.5 + 0.5) * size.w, (-pv.y * 0.5 + 0.5) * size.h];
  };
  const setQuality = ({samples, bloom: b, shadow}) => {
    if (samples !== undefined)
      for (const t of [composer.renderTarget1, composer.renderTarget2]) {
        t.samples = samples;
        t.dispose();
      }
    if (b !== undefined) bloom.enabled = b;
    if (shadow !== undefined) {
      moon.shadow.mapSize.set(shadow, shadow);
      moon.shadow.map?.dispose();
      moon.shadow.map = null;
      texel = (2 * EXT) / shadow;
    }
  };
  return {renderer, scene, camera, composer, truck, followers, posts, rays, road, resize, frame, points, project, size, setQuality};
}
