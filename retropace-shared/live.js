// RetroPace as a page you drive: the film's highway, truck, posts and console run in real time.
//   FOLLOWING VEHICLE   swaps the car behind the truck (its headlamp-to-eye gap s sets when each legend appears)
//   DRIVE               CLOSE IN on the truck from 120 m, or the VILLAGE run through a caution zone to a crossing
//   the play button     pauses; the timeline scrubs the drive; SPEED sets its pace
//   VIEWS, DISPLAY      the six cameras and the five overlays; drag to orbit (to look round, in the driver's seat),
//                       wheel to zoom
// Left alone it plays the film's script as an auto tour with the operator's cursor, looped. A click, drag, wheel or
// key hands control to the visitor; 25 s of quiet hands it back.
import {warmComposer} from 'teardown-kit/warm.js';
import {createConsole, VIEWS} from './console.js';
import {DISPLAY, DURATION, SEQ, displayAt, driveAt, seqAt, vehAt, viewAt} from './drive.js';
import {VEH_KEYS} from './optics.js';
import {blendViews, camAt, filmState, makeConsoleFrame, makeCursor, VIEW_FN} from './film.js';
import {createStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
const BLEND = 1.5;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const ss = (a, b, t) => smoother((t - a) / (b - a));
const SPEED = [0.1, 2];
const speedK = (v) => (v - SPEED[0]) / (SPEED[1] - SPEED[0]);

const CSS = (top) => `
html,body{background:#080b10;overflow:hidden}
#app{position:absolute!important;inset:auto!important;left:0;top:${top}px;width:${W}px;height:${H}px;transform-origin:0 0}
#gl{touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
.bt{pointer-events:auto;cursor:pointer}
.bt:hover{filter:brightness(1.18)}
.hit{position:absolute;pointer-events:auto;cursor:ew-resize}
.tourchip{position:absolute;left:800px;top:134px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;height:22px;padding:0 11px;border:1px solid rgba(255,255,255,.12);border-radius:4px;background:rgba(10,14,20,.9);color:#ece7dc;font:700 9px 'JetBrains Mono',monospace;letter-spacing:1.3px;white-space:nowrap;cursor:pointer;pointer-events:auto}
.tourchip i{display:block;width:6px;height:6px;border-radius:50%;background:#f2b632}
.tourchip.on i{animation:blink 1.2s steps(2) infinite}
@keyframes blink{50%{opacity:.15}}
.turn{position:fixed;left:0;right:0;bottom:18px;text-align:center;font:600 12px/1.4 'JetBrains Mono',monospace;letter-spacing:1px;color:#8d96a3;text-transform:uppercase;display:none}
@media (orientation:portrait) and (max-width:820px){.turn{display:block}}
`;

// the camera's eye from {target, az, el, d} (degrees)
const eyeOf = (o) => {
  const a = o.az * D2R;
  const e = o.el * D2R;
  return [o.tx + o.d * Math.cos(e) * Math.sin(a), o.ty + o.d * Math.sin(e), o.tz + o.d * Math.cos(e) * Math.cos(a)];
};

export async function runLive() {
  const top = Number(document.body.dataset.top || 0);
  const style = document.createElement('style');
  style.textContent = CSS(top);
  document.head.appendChild(style);
  // the legends on the marker and the posts are drawn into textures in Inter: it must be loaded first
  await Promise.all([document.fonts.load('700 40px "Inter"'), document.fonts.load('400 20px "JetBrains Mono"'), document.fonts.load('600 20px "JetBrains Mono"')]).catch(() => {});
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createStage({canvas});
  const ui = createConsole(app);
  const tourCursor = makeCursor(ui);
  const frameConsole = makeConsoleFrame(ui, st);

  // ------------------------------------------------------------ quality tiers
  const TIERS = [
    {samples: 4, bloom: true, shadow: 2048, pr: 2},
    {samples: 2, bloom: true, shadow: 1024, pr: 1.25},
    {samples: 0, bloom: false, shadow: 1024, pr: 1},
  ];
  const light = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
  let tier = light ? 2 : 0;
  let scale = 1;
  const fit = () => {
    const h = innerHeight - top;
    scale = Math.min(innerWidth / W, h / H);
    app.style.transform = `translate(${(innerWidth - W * scale) / 2}px, ${(h - H * scale) / 2}px) scale(${scale})`;
    st.resize(W, H, clamp((devicePixelRatio || 1) * scale, 0.75, TIERS[tier].pr));
  };
  const applyTier = () => {
    const {pr, ...q} = TIERS[tier];
    void pr;
    st.setQuality(q);
    fit();
  };
  applyTier();
  addEventListener('resize', fit);
  const toStage = (cx, cy) => {
    const r = app.getBoundingClientRect();
    return [(cx - r.left) / scale, (cy - r.top) / scale];
  };
  const tourChip = document.createElement('div');
  tourChip.className = 'tourchip';
  ui.root.appendChild(tourChip);
  const note = document.createElement('div');
  note.className = 'turn';
  note.textContent = 'Turn your phone sideways for the full console';
  document.body.appendChild(note);

  // ------------------------------------------------------------ state
  let T = 0;
  let seq = 'close';
  let tau = 0;
  let veh = 'hatch';
  let speed = 1;
  let paused = false;
  let view = 'marker';
  let viewAt0 = 0;
  let prev = null; // {view, at0}: the view being blended away from
  const disp = Object.fromEntries(DISPLAY.map((k) => [k, {on: 0, t: -9}]));
  const off = {az: 0, el: 0, k: 1};
  let ring = {t: -9, x: 0, y: 0};
  const eased = (k, dur = 0.7) => {
    const d = disp[k];
    const x = ss(d.t, d.t + dur, T);
    return d.on ? x : 1 - x;
  };
  const pulse = (k) => (ring = {t: T, x: ui.spots[k][0], y: ui.spots[k][1]});
  const setView = (v) => {
    if (v === view) return;
    prev = {view, at0: viewAt0};
    view = v;
    viewAt0 = T;
  };

  // ------------------------------------------------------------ the tour
  const AP = {on: true, t0: 0};
  let lastInput = 0;
  const startTour = () => {
    AP.on = true;
    AP.t0 = T;
    paused = false;
    speed = 1;
    prev = null;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const takeOver = () => {
    lastInput = T;
    if (!AP.on) return;
    AP.on = false;
    // carry the tour's view, and the one it was leaving, into the visitor's hands without a jump
    const cyc = (T - AP.t0) % DURATION;
    const [t0, v] = viewAt(cyc);
    view = v;
    viewAt0 = T - (cyc - t0);
    if (cyc - t0 < BLEND && t0 > 0) {
      const [tp, vp] = viewAt(t0 - 1e-3);
      prev = {view: vp, at0: T - (cyc - tp)};
    } else prev = null;
  };
  tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = T;
    if (AP.on) takeOver();
    else startTour();
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== tourChip) takeOver();
  });
  // the tour's display toggles land in the same state the visitor drives, so a takeover keeps them
  const syncDisplay = (cyc) => {
    const want = displayAt(cyc);
    for (const k of DISPLAY) {
      if (disp[k].on !== want[k]) {
        disp[k].on = want[k];
        disp[k].t = T;
      }
    }
  };

  // ------------------------------------------------------------ controls
  for (const s of Object.keys(SEQ))
    ui.btn[s].addEventListener('click', () => {
      takeOver();
      pulse(s);
      seq = s;
      tau = 0;
      paused = false;
    });
  for (const v of VEH_KEYS)
    ui.btn[v].addEventListener('click', () => {
      takeOver();
      pulse(v);
      veh = v;
    });
  for (const v of VIEWS)
    ui.btn[v].addEventListener('click', () => {
      takeOver();
      pulse(v);
      setView(v);
      Object.assign(off, {az: 0, el: 0, k: 1});
    });
  for (const k of DISPLAY)
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      pulse(k);
      disp[k].on = disp[k].on ? 0 : 1;
      disp[k].t = T;
    });
  ui.btn.play.addEventListener('click', () => {
    takeOver();
    pulse('play');
    if (tau >= SEQ[seq].dur - 1e-3) tau = 0;
    paused = !paused;
  });
  const slider = (x0, w, y, apply) => {
    const d = document.createElement('div');
    d.className = 'hit';
    Object.assign(d.style, {left: `${x0 - 8}px`, top: `${y - 11}px`, width: `${w + 16}px`, height: '22px'});
    const move = (e) => {
      const [x] = toStage(e.clientX, e.clientY);
      apply(clamp((x - x0) / w, 0, 1));
      lastInput = T;
    };
    d.addEventListener('pointerdown', (e) => {
      takeOver();
      d.setPointerCapture(e.pointerId);
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      move(e);
    });
    ui.root.appendChild(d);
  };
  slider(ui.TL.x, ui.TL.w, 830, (k) => {
    tau = k * SEQ[seq].dur;
    paused = true;
  });
  slider(ui.SP.x, ui.SP.w, 833, (k) => (speed = SPEED[0] + k * (SPEED[1] - SPEED[0])));
  const KEYS = {1: 'driver', 2: 'hero', 3: 'marker', 4: 'return', 5: 'side', 6: 'plan', c: 'close', v: 'village', h: 'hatch', s: 'suv', t: 'truck', l: 'labels', r: 'rays', e: 'sheeting', z: 'zones', o: 'orbit', ' ': 'play'};
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = KEYS[e.key.toLowerCase()];
    if (!k || !ui.btn[k]) return;
    ui.btn[k].click();
    e.preventDefault();
  });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const look = view === 'driver' ? -0.12 : 0.3;
    off.az += ((e.clientX - drag.x) / scale) * look;
    off.el = clamp(off.el + ((e.clientY - drag.y) / scale) * (view === 'driver' ? -0.08 : 0.2), -25, 60);
    drag = {x: e.clientX, y: e.clientY};
    lastInput = T;
  });
  const endDrag = () => {
    drag = null;
    canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      takeOver();
      off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.35, 2.4);
    },
    {passive: false},
  );

  // ------------------------------------------------------------ the visitor's drive state, shaped like the film's
  const liveState = () => {
    const dr = driveAt(seq, tau);
    const since = T - viewAt0;
    return {
      seq,
      tau,
      veh,
      cT: dr.cT,
      cC: dr.cC,
      c: dr.cC,
      gap: dr.d,
      v: dr.v,
      view,
      vt0: viewAt0,
      display: Object.fromEntries(DISPLAY.map((k) => [k, disp[k].on])),
      explode: eased('sheeting', 0.9),
      rays: eased('rays', 0.6),
      zones: eased('zones', 0.6),
      orbit: disp.orbit.on,
      labels: eased('labels', 0.5) * ss(1.0, 1.6, since),
      viewIn: ss(1.2, 1.8, since),
    };
  };
  // the visitor's camera: the view (blended from the last one), then their orbit and zoom on top
  const liveCam = (P, x) => {
    const since = T - viewAt0;
    let o = VIEW_FN[view](since, P, x);
    if (prev && since < BLEND) o = blendViews(VIEW_FN[prev.view](T - prev.at0, P, x), o, ss(0, BLEND, since));
    else prev = null;
    if (view === 'driver') {
      // in the seat: drag turns the head, the eye stays put; the wheel zooms the lens
      const eye = eyeOf(o);
      const az = o.az + off.az;
      const el = clamp(o.el + off.el, -30, 40);
      const a = az * D2R;
      const e = el * D2R;
      return {...o, az, el, tx: eye[0] - o.d * Math.cos(e) * Math.sin(a), ty: eye[1] - o.d * Math.sin(e), tz: eye[2] - o.d * Math.cos(e) * Math.cos(a), fov: clamp(o.fov * off.k, 2, 70)};
    }
    return {...o, az: o.az + off.az + (disp.orbit.on ? 9 * (T - disp.orbit.t) : 0), el: clamp(o.el + off.el, -20, 88), d: o.d * off.k};
  };

  // ------------------------------------------------------------ the frame
  startTour();
  let last = performance.now();
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  const frame = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    T += dt;
    if (tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.6) {
        perf.sum += dt;
        perf.n++;
        if (perf.sum >= 0.5 && perf.n >= 6) {
          perf.slow = perf.sum / perf.n > 0.022 ? perf.slow + 1 : 0;
          perf.sum = 0;
          perf.n = 0;
          if (perf.slow >= (perf.age < 6 ? 1 : 2)) {
            tier++;
            applyTier();
            Object.assign(perf, {age: 0, slow: 0});
          }
        }
      }
    }

    let x;
    let P;
    let cam;
    let cursor;
    if (AP.on) {
      const cyc = (T - AP.t0) % DURATION;
      x = filmState(cyc);
      ({seq, tau} = seqAt(cyc));
      veh = vehAt(cyc);
      view = x.view;
      syncDisplay(cyc);
      P = st.points(x);
      P.gap = x.gap;
      cam = camAt(cyc, P, x);
      cursor = tourCursor(cyc);
      // the cursor glides from the loop's last spot to its first, instead of jumping
      if (T - AP.t0 > DURATION && cyc < 0.8) {
        const end = tourCursor(DURATION - 0.01);
        const k = ss(0, 0.8, cyc);
        cursor = {...cursor, x: end.x + (cursor.x - end.x) * k, y: end.y + (cursor.y - end.y) * k};
      }
    } else {
      if (T - lastInput > IDLE) startTour();
      if (!paused) tau = Math.min(SEQ[seq].dur, tau + dt * speed);
      x = liveState();
      P = st.points(x);
      P.gap = x.gap;
      cam = liveCam(P, x);
      const rk = Math.max(0, 1 - (T - ring.t) / 0.55);
      cursor = {x: -99, y: -99, press: false, ring: rk, ringX: ring.x, ringY: ring.y};
    }
    const out = st.frame(x, cam, P);
    frameConsole(P, {...x, cam, rr: out.rays, cursor, paused: AP.on ? false : paused, speed: AP.on ? 1 : speed, speedK: speedK(AP.on ? 1 : speed)});
    if (tourChip.classList.contains('on') !== AP.on || !tourChip.firstChild) {
      tourChip.classList.toggle('on', AP.on);
      tourChip.innerHTML = AP.on ? '<i></i>AUTO TOUR · CLICK TO TAKE OVER' : '▶ RESUME TOUR';
    }
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(frame);
  };
  // every shader compiles at once before the first frame (kit/warm.js)
  warmComposer(st.renderer, st.composer, st.scene, st.camera).then(() => requestAnimationFrame(frame));
  window.LIVE = {
    st,
    startTour,
    takeOver,
    get tier() {
      return tier;
    },
    get T() {
      return T;
    },
  };
}
