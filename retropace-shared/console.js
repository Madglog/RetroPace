// The RetroPace console, laid out at 1600 x 900 over the night scene: the observation angle with its schematic and
// gauge, the angle-and-gap chart, the speed zone, what the driver reads, the vehicle, drive, view and display switches,
// the drive timeline, and labels with leaders into the scene. update(s) redraws every live part from the frame's state.
import {A1, A2, POSTS, VEHICLES, VEH_KEYS, ZONES, revealDist, safeSpeed} from './optics.js';
import {DISPLAY, SEQ, SEQ_KEYS} from './drive.js';

export const C = {
  ink: '#ece7dc',
  soft: '#c4c0b7',
  mute: '#8d929b',
  dim: '#5b616a',
  line: 'rgba(255,255,255,.09)',
  panel: 'rgba(10,14,20,.86)',
  acc: '#f2b632',
  btn: 'rgba(255,255,255,.035)',
  btnLine: 'rgba(255,255,255,.14)',
};
export const VIEWS = ['driver', 'hero', 'marker', 'return', 'side', 'plan'];
export const VIEW_LABEL = {driver: "DRIVER'S EYE", hero: 'HERO', marker: 'MARKER', return: 'RETURN CONE', side: 'SIDE', plan: 'PLAN'};
export const DISPLAY_LABEL = {labels: 'LABELS', rays: 'LIGHT PATH', sheeting: 'SHEETING', zones: 'ZONES', orbit: 'ORBIT'};
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.35)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:600 10.5px 'JetBrains Mono',monospace;letter-spacing:1.9px;color:${C.soft}}
.ph i{display:block;width:3px;height:12px;background:${C.acc}}
.pn{position:absolute;font:500 9.5px 'JetBrains Mono',monospace;color:${C.dim};letter-spacing:1px}
.sm{font:500 9.4px 'JetBrains Mono',monospace;letter-spacing:1.6px;color:${C.mute};text-transform:uppercase;white-space:nowrap}
.val{font:600 13px 'JetBrains Mono',monospace;color:${C.ink};letter-spacing:.3px;white-space:nowrap}
.bt{position:absolute;height:23px;padding:0 6px;display:flex;align-items:center;justify-content:center;border:1px solid ${C.btnLine};border-radius:4px;background:${C.btn};font:600 9.4px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.soft};white-space:nowrap;box-sizing:border-box}
.call{position:absolute;white-space:nowrap;background:rgba(9,12,17,.74);padding:4px 7px 5px;border-radius:3px;margin:-4px -7px}
.call b{display:flex;align-items:center;gap:6px;font:600 9.6px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.ink};text-shadow:0 1px 3px rgba(0,0,0,.8)}
.call b i{display:block;width:6px;height:6px;background:${C.acc}}
.call span{display:block;font:500 8.2px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.mute};margin-top:2px;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.acc};opacity:0;z-index:49}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};
const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);

export function createConsole(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  const add = (h) => {
    const n = el(h);
    ui.appendChild(n);
    return n;
  };
  const panel = (x, y, w, h, title, n) => {
    add(`<div class="cp" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
    add(`<div class="ph" style="left:${x + 14}px;top:${y + 13}px"><i></i>${title}</div>`);
    add(`<div class="pn" style="right:${1600 - x - w + 14}px;top:${y + 15}px">${n}</div>`);
  };
  const hair = (x, y, w) => add(`<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:1px;background:${C.line}"></div>`);

  // ------------------------------------------------------------ header and footer
  add(`<div class="sm" style="position:absolute;left:29px;top:24px;letter-spacing:2.6px;color:${C.dim}">ROAD SAFETY HACKATHON &nbsp;·&nbsp; SAFER SPEEDS ON RURAL ROADS</div>`);
  add(`<div style="position:absolute;left:28px;top:40px;font-size:32px;font-weight:600;letter-spacing:-.5px;line-height:1">RetroPace <span style="color:${C.acc};font-weight:300">/</span> <span style="font-size:15px;font-weight:400;color:${C.soft};letter-spacing:0">the safe speed, read off the road at night</span></div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:26px;letter-spacing:2.4px;text-align:right;line-height:16px">PASSIVE &nbsp;·&nbsp; NO POWER &nbsp;·&nbsp; NO SENSORS<br><span style="color:${C.dim}">NIGHT &nbsp;·&nbsp; TWO-LANE HIGHWAY &nbsp;·&nbsp; LEFT-HAND TRAFFIC</span></div>`);
  const chip = add(`<div class="mo" style="position:absolute;left:800px;top:104px;transform:translateX(-50%);height:22px;padding:0 12px;display:flex;align-items:center;gap:8px;border:1px solid ${C.line};border-radius:11px;background:rgba(10,14,20,.7);font-size:9.4px;font-weight:600;letter-spacing:1.6px;color:${C.soft};white-space:nowrap"></div>`);
  add(`<div class="sm" style="position:absolute;left:29px;top:880px;letter-spacing:2.2px;color:${C.dim}">OPTICS STUDY &nbsp;·&nbsp; PROCEDURAL MODEL &nbsp;·&nbsp; ONE INPUT: THE GAP</div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:880px;letter-spacing:2.2px;color:${C.dim}">MADHAV DOGRA</div>`);

  // ------------------------------------------------------------ 01 observation angle
  panel(28, 140, 270, 250, 'OBSERVATION ANGLE', '01');
  const aBig = add(`<div style="position:absolute;left:42px;top:170px;font-size:34px;font-weight:600;letter-spacing:-.6px;line-height:1"></div>`);
  add(`<div class="sm" style="position:absolute;left:43px;top:208px;text-transform:none;letter-spacing:1.2px">α ≈ s / d</div>`);
  const aState = add(`<div class="mo" style="position:absolute;right:${1600 - 284}px;top:184px;font-size:10px;font-weight:600;letter-spacing:1.4px"></div>`);
  hair(42, 226, 242);
  const rows1L = [];
  const rows1 = [['GAP d', 234], ['HEADLAMP TO EYE s', 254]].map(([n, y]) => {
    rows1L.push(add(`<div class="sm" style="position:absolute;left:42px;top:${y + 2}px">${n}</div>`));
    return add(`<div class="val" style="position:absolute;right:${1600 - 284}px;top:${y}px"></div>`);
  });
  const sch = add(`<svg style="position:absolute;left:42px;top:278px" width="242" height="64"></svg>`);
  const gauge = add(`<svg style="position:absolute;left:42px;top:346px" width="242" height="34"></svg>`);

  // ------------------------------------------------------------ 02 angle and gap
  panel(28, 402, 270, 200, 'ANGLE AND GAP', '02');
  const chart = add(`<svg style="position:absolute;left:36px;top:432px" width="254" height="162"></svg>`);

  // ------------------------------------------------------------ 03 speed zone
  panel(28, 614, 270, 138, 'SPEED ZONE', '03');
  const zName = add(`<div style="position:absolute;left:42px;top:640px;font-size:15px;font-weight:600"></div>`);
  const zV = add(`<div class="mo" style="position:absolute;right:${1600 - 284}px;top:641px;font-size:13px;font-weight:600;color:${C.acc}"></div>`);
  const zLine = add(`<div class="sm" style="position:absolute;left:42px;top:661px"></div>`);
  const zGlyph = add(`<svg style="position:absolute;left:42px;top:678px" width="242" height="26"></svg>`);
  const zMap = add(`<svg style="position:absolute;left:42px;top:710px" width="242" height="34"></svg>`);

  // ------------------------------------------------------------ 04 what the driver reads
  panel(1302, 140, 270, 250, 'WHAT THE DRIVER READS', '04');
  const mini = add(`<svg style="position:absolute;left:1316px;top:170px" width="242" height="122"></svg>`);
  hair(1316, 302, 242);
  const rows4L = [];
  const rows4 = [['SAFE FOR THIS GAP', 310], ['YOUR SPEED', 330], ['TIME GAP', 350]].map(([n, y]) => {
    rows4L.push(add(`<div class="sm" style="position:absolute;left:1316px;top:${y + 2}px">${n}</div>`));
    return add(`<div class="val" style="position:absolute;right:${1600 - 1558}px;top:${y}px"></div>`);
  });
  const note4 = add(`<div class="sm" style="position:absolute;left:1316px;top:372px;color:${C.dim}"></div>`);

  // ------------------------------------------------------------ 05 vehicle, 06 drive, 07 views, 08 display
  const btn = {};
  const seg = (keys, labels, x0, y, w) => {
    add(`<div style="position:absolute;left:${x0}px;top:${y}px;width:${w}px;height:30px;border-radius:5px;background:rgba(255,255,255,.05)"></div>`);
    const bw = (w - 6) / keys.length;
    keys.forEach((k, i) => (btn[k] = add(`<div class="bt" style="left:${x0 + 3 + i * bw}px;top:${y + 3}px;width:${bw}px;height:24px;border:none;background:transparent">${labels[k]}</div>`)));
  };
  panel(1302, 402, 270, 82, 'FOLLOWING VEHICLE', '05');
  seg(VEH_KEYS, Object.fromEntries(VEH_KEYS.map((k) => [k, `${VEHICLES[k].short} ${VEHICLES[k].s.toFixed(2)}`])), 1316, 438, 242);
  panel(1302, 496, 270, 82, 'DRIVE', '06');
  seg(SEQ_KEYS, Object.fromEntries(SEQ_KEYS.map((k) => [k, SEQ[k].label])), 1316, 532, 242);
  const grid = (keys, labels, x0, y, cols, w) => {
    const bw = (w - (cols - 1) * 6) / cols;
    keys.forEach((k, i) => (btn[k] = add(`<div class="bt" style="left:${x0 + (i % cols) * (bw + 6)}px;top:${y + Math.floor(i / cols) * 29}px;width:${bw}px">${labels[k]}</div>`)));
  };
  panel(1302, 590, 270, 104, 'VIEWS', '07');
  grid(VIEWS, VIEW_LABEL, 1316, 626, 3, 242);
  panel(1302, 706, 270, 104, 'DISPLAY', '08');
  grid(DISPLAY, DISPLAY_LABEL, 1316, 742, 3, 242);

  // ------------------------------------------------------------ 09 the drive timeline
  panel(430, 772, 740, 92, 'DRIVE TIMELINE', '09');
  btn.play = add(`<div class="bt" style="left:446px;top:806px;width:42px;height:42px;border-radius:50%;border:none;background:${C.acc};color:#14110a;font-size:14px"></div>`);
  const opFrom = add(`<div class="sm" style="position:absolute;left:506px;top:806px"></div>`);
  const opPhase = add(`<div class="mo" style="position:absolute;left:615px;width:290px;top:805px;text-align:center;overflow:hidden;text-overflow:ellipsis;font-size:9.8px;font-weight:600;letter-spacing:1.5px;color:${C.acc};white-space:nowrap"></div>`);
  const opTo = add(`<div class="sm" style="position:absolute;right:${1600 - 1012}px;top:806px"></div>`);
  const TL = {x: 508, w: 504};
  add(`<div style="position:absolute;left:${TL.x}px;top:829px;width:${TL.w}px;height:3px;background:rgba(255,255,255,.1);border-radius:2px"></div>`);
  const tlFill = add(`<div style="position:absolute;left:${TL.x}px;top:829px;height:3px;background:${C.acc};border-radius:2px"></div>`);
  const tlKnob = add(`<div style="position:absolute;top:823px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#14110a;border:2px solid ${C.acc};box-sizing:border-box"></div>`);
  const tlTime = add(`<div class="mo" style="position:absolute;left:506px;top:843px;font-size:9.6px;color:${C.mute};letter-spacing:1px"></div>`);
  const tlGap = add(`<div class="mo" style="position:absolute;right:${1600 - 1012}px;top:843px;font-size:9.6px;color:${C.mute};letter-spacing:1px"></div>`);
  add(`<div class="sm" style="position:absolute;left:1031px;top:812px">SPEED</div>`);
  const SP = {x: 1033, w: 88};
  add(`<div style="position:absolute;left:${SP.x}px;top:832px;width:${SP.w}px;height:3px;background:rgba(255,255,255,.1);border-radius:2px"></div>`);
  const spFill = add(`<div style="position:absolute;left:${SP.x}px;top:832px;height:3px;background:${C.acc};border-radius:2px"></div>`);
  const spKnob = add(`<div style="position:absolute;top:826px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#14110a;border:2px solid ${C.acc};box-sizing:border-box"></div>`);
  const spVal = add(`<div class="mo" style="position:absolute;left:1128px;top:827px;font-size:10px;font-weight:600"></div>`);

  // ------------------------------------------------------------ labels, the pointer
  const callSvg = add(`<svg style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const callG = add(`<div style="position:absolute;inset:0"></div>`);
  const ring = add(`<div class="ring"></div>`);
  const cur = add(`<div class="cur"><svg width="22" height="22" viewBox="0 0 34 34"><path d="M4 3 L30 13.5 L17.5 17.5 L13.5 30 Z" fill="#f4f1ea" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`);
  const centre = (n) => {
    const r = n.getBoundingClientRect();
    const a = app.getBoundingClientRect();
    const k = a.width / 1600 || 1;
    return [(r.left - a.left + r.width / 2) / k, (r.top - a.top + r.height / 2) / k];
  };
  const spots = Object.fromEntries(Object.entries(btn).map(([k, n]) => [k, centre(n)]));
  const pointer = (c) => {
    cur.style.display = c.x < 0 ? 'none' : 'block';
    cur.style.transform = `translate(${(c.x - 3).toFixed(2)}px, ${(c.y - 2).toFixed(2)}px) scale(${c.press ? 0.88 : 1})`;
    ring.style.left = `${c.ringX}px`;
    ring.style.top = `${c.ringY}px`;
    ring.style.opacity = String(c.ring * 0.85);
    ring.style.transform = `scale(${(0.35 + 0.9 * (1 - c.ring)).toFixed(3)})`;
  };
  const fmt = (s) => `00:${String(Math.floor(s)).padStart(2, '0')}`;

  // ------------------------------------------------------------ drawing helpers
  const glyphSvg = (pattern, w, h, x0 = 0) => {
    // plan of one edge, traffic to the right: asphalt, the edge line(s), the ticks into the lane
    let g = `<rect x="${x0}" y="0" width="${w}" height="${h}" fill="#1b1d21"/>`;
    const y1 = 4;
    g += `<rect x="${x0}" y="${y1}" width="${w}" height="2.2" fill="#e9e6dc"/>`;
    let yi = y1 + 2.2;
    if (pattern === 2) {
      g += `<rect x="${x0}" y="${y1 + 3.6}" width="${w}" height="2.2" fill="#e9e6dc"/>`;
      yi = y1 + 5.8;
    }
    if (pattern > 0) for (let x = 4; x < w; x += 9) g += `<rect x="${x0 + x}" y="${yi}" width="2.2" height="5" fill="#e9e6dc"/>`;
    return g;
  };

  return {
    spots,
    btn,
    root: ui,
    TL,
    SP,
    update(s) {
      const acc = C.acc;
      // 01: the angle, its state, the schematic (not to scale) and the gauge
      const tg = s.tg;
      const lit = tg.on >= 0;
      aBig.textContent = `${tg.a.toFixed(2)}°`;
      aState.textContent = tg.label;
      aState.style.color = lit ? acc : C.mute;
      rows1L[0].textContent = tg.kind === 'truck' ? 'GAP d' : 'TO THE MARKER d';
      rows1[0].textContent = `${f1(tg.d)} m`;
      rows1[1].textContent = `${f2(s.s)} m`;
      {
        // the follower on the left, the truck's rear on the right; the angle drawn 18x so it can be seen
        const xH = 30;
        const xM = 222;
        const yH = 44;
        const sPx = Math.min(30, s.s * 15);
        const yE = yH - sPx;
        const yM = 28;
        let h = `<line x1="0" x2="242" y1="58" y2="58" stroke="${C.dim}" stroke-width="1"/>`;
        h += `<rect x="226" y="6" width="16" height="50" fill="none" stroke="${C.mute}" stroke-width="1"/><rect x="222" y="${yM - 5}" width="4" height="10" fill="${lit ? acc : C.ink}"/>`;
        h += `<path d="M2 56 V40 L10 36 L18 26 H${xH - 4} L${xH} 38 V56 Z" fill="none" stroke="${C.mute}" stroke-width="1"/>`;
        h += `<line x1="${xH}" y1="${yH}" x2="${xM}" y2="${yM}" stroke="${C.ink}" stroke-width="1"/>`;
        h += `<line x1="${xM}" y1="${yM}" x2="${xH - 8}" y2="${yE}" stroke="${acc}" stroke-width="1" stroke-dasharray="3 2.5"/>`;
        h += `<circle cx="${xH}" cy="${yH}" r="2.4" fill="${C.ink}"/><circle cx="${xH - 8}" cy="${yE}" r="2.4" fill="${acc}"/>`;
        h += `<line x1="${xH - 13}" y1="${yH}" x2="${xH - 13}" y2="${yE}" stroke="${C.mute}" stroke-width=".8"/>`;
        h += `<text x="${xH - 22}" y="${(yH + yE) / 2 + 3}" font-size="8.5" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="end">s</text>`;
        h += `<text x="126" y="${yM + 2}" font-size="8.5" fill="${C.mute}" font-family="JetBrains Mono">α</text>`;
        h += `<text x="126" y="54" font-size="8.5" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="middle">d</text>`;
        h += `<text x="242" y="64" font-size="7.4" fill="${C.dim}" font-family="JetBrains Mono" text-anchor="end" letter-spacing="1">NOT TO SCALE</text>`;
        sch.innerHTML = h;
      }
      {
        const W = 242;
        const amax = 1.6;
        const X = (a) => 4 + (Math.min(a, amax) / amax) * (W - 8);
        let h = `<rect x="4" y="12" width="${W - 8}" height="4" rx="2" fill="rgba(255,255,255,.08)"/>`;
        tg.th.forEach(([a], i) => {
          const b = i + 1 < tg.th.length ? tg.th[i + 1][0] : amax;
          h += `<rect x="${X(a)}" y="12" width="${X(b) - X(a)}" height="4" fill="${acc}" opacity="${tg.on === i ? 0.9 : 0.25}"/>`;
        });
        for (const [a, t] of tg.th) h += `<line x1="${X(a)}" x2="${X(a)}" y1="8" y2="20" stroke="${C.soft}" stroke-width="1"/><text x="${X(a) + 3}" y="31" font-size="7.8" fill="${C.mute}" font-family="JetBrains Mono" letter-spacing=".5">${a.toFixed(2)}° · ${t}</text>`;
        h += `<text x="4" y="31" font-size="7.8" fill="${C.dim}" font-family="JetBrains Mono">0°</text>`;
        h += `<path d="M${X(tg.a)} 10 l-4.5 -7 h9 z" fill="${acc}"/><line x1="${X(tg.a)}" x2="${X(tg.a)}" y1="10" y2="18" stroke="${acc}" stroke-width="1.6"/>`;
        gauge.innerHTML = h;
      }
      // 02: α against d for the three gaps, the thresholds, the current point
      {
        const W = 254;
        const H = 162;
        const L = 26;
        const R = 8;
        const T = 8;
        const B = 24;
        const dmax = 200;
        const amax = 1.6;
        const X = (d) => L + (d / dmax) * (W - L - R);
        const Y = (a) => T + (1 - Math.min(a, amax) / amax) * (H - T - B);
        let h = '';
        for (const d of [0, 50, 100, 150, 200]) h += `<line x1="${X(d)}" x2="${X(d)}" y1="${T}" y2="${H - B}" stroke="rgba(255,255,255,.05)"/><text x="${X(d)}" y="${H - B + 12}" font-size="7.8" fill="${C.dim}" font-family="JetBrains Mono" text-anchor="middle">${d}</text>`;
        h += `<text x="${W - R}" y="${H - 1}" font-size="7.8" fill="${C.dim}" font-family="JetBrains Mono" text-anchor="end" letter-spacing="1">GAP d, M</text>`;
        for (const [a, t] of tg.th) h += `<line x1="${L}" x2="${W - R}" y1="${Y(a)}" y2="${Y(a)}" stroke="${C.soft}" stroke-width=".8" stroke-dasharray="3 3" opacity=".6"/><text x="${L - 4}" y="${Y(a) + 3}" font-size="7.8" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="end">${t.replace('UNDER ', '')}</text>`;
        h += `<text x="${L - 4}" y="${T + 6}" font-size="7.8" fill="${C.dim}" font-family="JetBrains Mono" text-anchor="end">α</text>`;
        for (const k of VEH_KEYS) {
          const sv = VEHICLES[k].s;
          const on = k === s.veh;
          let p = '';
          for (let i = 0; i <= 80; i++) {
            const d = 4 + (i / 80) * (dmax - 4);
            const a = (Math.atan(sv / d) * 180) / Math.PI;
            p += `${i ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(a).toFixed(1)}`;
          }
          h += `<path d="${p}" fill="none" stroke="${on ? acc : C.dim}" stroke-width="${on ? 1.6 : 1}" opacity="${on ? 1 : 0.8}"/>`;
          const dl = Math.min(dmax - 10, (sv / Math.tan((1.6 * Math.PI) / 180)) * 1.0);
          void dl;
        }
        // where the current curve crosses each threshold
        const sv = VEHICLES[s.veh].s;
        for (const [a] of tg.th) {
          const d = revealDist(sv, a);
          if (d <= dmax) h += `<circle cx="${X(d)}" cy="${Y(a)}" r="2.6" fill="none" stroke="${acc}" stroke-width="1.2"/><text x="${X(d) + 5}" y="${Y(a) - 5}" font-size="7.8" fill="${acc}" font-family="JetBrains Mono">${Math.round(d)} m</text>`;
        }
        h += `<line x1="${X(Math.min(tg.d, dmax))}" x2="${X(Math.min(tg.d, dmax))}" y1="${Y(tg.a)}" y2="${H - B}" stroke="${acc}" stroke-width=".8" opacity=".6"/>`;
        h += `<circle cx="${X(Math.min(tg.d, dmax))}" cy="${Y(tg.a)}" r="4" fill="${acc}"/>`;
        // the other vehicles' labels at their right ends
        {
          const svv = VEHICLES[s.veh].s;
          const a = (Math.atan(svv / dmax) * 180) / Math.PI;
          h += `<text x="${W - R}" y="${Y(a) - 5}" font-size="7.6" fill="${acc}" font-family="JetBrains Mono" text-anchor="end">s = ${svv.toFixed(1)} m</text>`;
        }
        chart.innerHTML = h;
      }
      // 03: the zone the follower is in, its edge line, the strip of road ahead with the markers
      {
        const z = s.zone;
        zName.textContent = z.name;
        zV.textContent = `${z.v} km/h`;
        zLine.textContent = z.line;
        zGlyph.innerHTML = glyphSvg(z.pattern, 242, 26);
        const c0 = s.c - 60;
        const c1 = s.c + 260;
        const X = (c) => ((c - c0) / (c1 - c0)) * 242;
        let h = '';
        for (const zz of ZONES) {
          const a = Math.max(c0, zz.c0);
          const b = Math.min(c1, zz.c1);
          if (b <= a) continue;
          const shade = ['rgba(255,255,255,.06)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.26)'][zz.pattern];
          h += `<rect x="${X(a)}" y="8" width="${X(b) - X(a)}" height="10" fill="${shade}"/>`;
          if (zz.c0 > c0 && zz.c0 < c1) h += `<line x1="${X(zz.c0)}" x2="${X(zz.c0)}" y1="4" y2="22" stroke="${C.soft}" stroke-width=".8"/><text x="${Math.min(X(zz.c0) + 3, 228)}" y="31" font-size="7.4" fill="${C.mute}" font-family="JetBrains Mono">${zz.v}</text>`;
        }
        for (const p of POSTS) {
          if (p.back || p.c < c0 || p.c > c1) continue;
          const lit = s.posts.find((q) => q.key === p.key);
          const on = lit && lit.k > 0.5 && lit.ahead;
          h += `<rect x="${X(p.c) - 2}" y="0" width="4" height="7" fill="${on ? acc : C.soft}"/>`;
        }
        h += `<path d="M${X(s.c)} 13 l-6 -5 v10 z" fill="${acc}"/>`;
        zMap.innerHTML = h;
      }
      // 04: what the driver reads now: the truck's marker, or the next post's plate
      {
        const m = tg.mini;
        const lum = (v) => {
          const k = Math.max(0, Math.min(1, v / 1.1));
          const c = Math.round(18 + 225 * Math.pow(k, 0.8));
          return `rgb(${c},${Math.round(c * 0.96)},${Math.round(c * 0.88)})`;
        };
        const op = (v, bg) => Math.max(0, Math.min(1, (v - bg) / Math.max(0.05, 0.9 - bg))).toFixed(3);
        let h = '';
        if (m.type === 'truck') {
          const ms = m.ms;
          const w = 180;
          const hh = 120;
          const x0 = (242 - w) / 2;
          h += `<rect x="${x0 - 4}" y="0" width="${w + 8}" height="${hh + 2}" rx="3" fill="#0d0e10"/>`;
          h += `<rect x="${x0}" y="4" width="${w}" height="${hh - 6}" rx="2" fill="${lum(ms.bg)}"/>`;
          h += `<rect x="${x0 + 5}" y="9" width="${w - 10}" height="${hh - 16}" rx="3" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="1.2"/>`;
          h += `<text x="121" y="43" font-size="16" font-weight="700" letter-spacing="2.4" text-anchor="middle" font-family="Inter" fill="${lum(ms.word)}" opacity="${op(ms.word, ms.bg)}">UNDER</text>`;
          h += `<text x="121" y="106" font-size="76" font-weight="700" text-anchor="middle" font-family="Inter" fill="${lum(ms.v70)}" opacity="${op(ms.v70, ms.bg)}">70</text>`;
          h += `<text x="121" y="106" font-size="76" font-weight="700" text-anchor="middle" font-family="Inter" fill="${lum(ms.v35)}" opacity="${op(ms.v35, ms.bg)}">35</text>`;
          const sp = safeSpeed(tg.d);
          rows4L[0].textContent = 'SAFE FOR THIS GAP';
          rows4L[2].textContent = 'TIME GAP';
          rows4[0].textContent = `${Math.round(sp)} km/h`;
          rows4[2].textContent = `${(tg.d / Math.max(1, s.v / 3.6)).toFixed(1)} s`;
          rows4[1].style.color = s.v > sp + 0.5 ? acc : C.ink;
          note4.innerHTML = 'SPEED = GAP / 2.5 S &nbsp;(IRC:73)';
        } else {
          // the post's plate, portrait: the zone's edge-line glyph printed at the top, the number below
          const w = 90;
          const hh = 120;
          const x0 = (242 - w) / 2;
          h += `<rect x="${x0 - 4}" y="0" width="${w + 8}" height="${hh + 2}" rx="3" fill="#0d0e10"/>`;
          h += `<rect x="${x0}" y="4" width="${w}" height="${hh - 6}" rx="2" fill="${lum(m.bg)}"/>`;
          h += `<g transform="translate(${x0 + 14} 16)">`;
          h += `<rect x="0" y="0" width="${w - 28}" height="26" fill="#111"/>`;
          if (m.glyph === 3) for (let i = 0; i < 7; i++) h += `<rect x="${i * 9.4}" y="5" width="4.6" height="16" fill="${lum(m.bg)}"/>`;
          else {
            h += `<rect x="0" y="6" width="${w - 28}" height="2.6" fill="${lum(m.bg)}"/>`;
            if (m.glyph === 2) h += `<rect x="0" y="10.6" width="${w - 28}" height="2.6" fill="${lum(m.bg)}"/>`;
            for (let i = 0; i < 6; i++) h += `<rect x="${3 + i * 10.4}" y="${m.glyph === 2 ? 13.2 : 8.6}" width="2.6" height="6" fill="${lum(m.bg)}"/>`;
          }
          h += `</g>`;
          h += `<text x="121" y="64" font-size="10.5" font-weight="700" letter-spacing="1.5" text-anchor="middle" font-family="Inter" fill="${lum(m.word)}" opacity="${op(m.word, m.bg)}">UNDER</text>`;
          h += `<text x="121" y="104" font-size="38" font-weight="700" text-anchor="middle" font-family="Inter" fill="${lum(m.numv)}" opacity="${op(m.numv, m.bg)}">${m.num}</text>`;
          rows4L[0].textContent = m.name;
          rows4L[2].textContent = `UNDER ${m.num} READS FROM`;
          rows4[0].textContent = `${Math.round(tg.d)} m`;
          rows4[2].textContent = `${m.from} m`;
          rows4[1].style.color = s.v > Number(m.num) + 0.5 ? acc : C.ink;
          note4.innerHTML = 'NUMBER FROM STOPPING SIGHT DISTANCE';
        }
        mini.innerHTML = h;
        rows4[1].textContent = `${Math.round(s.v)} km/h`;
      }
      // switches
      const onBtn = (k, on) => {
        btn[k].style.background = on ? acc : C.btn;
        btn[k].style.color = on ? '#14110a' : C.soft;
        btn[k].style.borderColor = on ? acc : C.btnLine;
      };
      const onSeg = (k, on) => {
        btn[k].style.background = on ? acc : 'transparent';
        btn[k].style.color = on ? '#14110a' : C.mute;
        btn[k].style.borderRadius = '4px';
      };
      for (const k of VEH_KEYS) onSeg(k, s.veh === k);
      for (const k of SEQ_KEYS) onSeg(k, s.seq === k);
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      chip.innerHTML = `<span style="width:6px;height:6px;border-radius:50%;background:${acc}"></span>${s.chip}`;
      // the timeline
      btn.play.innerHTML = s.paused ? '▶' : '❚❚';
      opFrom.textContent = s.from;
      opTo.textContent = s.to;
      opPhase.textContent = s.phase;
      const kx = TL.x + s.prog * TL.w;
      tlFill.style.width = `${(s.prog * TL.w).toFixed(1)}px`;
      tlKnob.style.left = `${kx.toFixed(1)}px`;
      tlTime.textContent = `${fmt(s.tau)} / ${fmt(s.dur)}`;
      tlGap.textContent = s.seq === 'close' ? `GAP ${Math.round(s.d)} M` : `KM ${(s.c / 1000).toFixed(3)}`;
      const sk = SP.x + s.speedK * SP.w;
      spFill.style.width = `${(s.speedK * SP.w).toFixed(1)}px`;
      spKnob.style.left = `${sk.toFixed(1)}px`;
      spVal.textContent = `${s.speed.toFixed(1)}×`;
      // labels: a square, the name, the note, a thin leader to the part
      let lh = '';
      let ch = '';
      for (const c of s.callouts) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        const rightSide = lx > ax;
        const ex = rightSide ? lx - 6 : lx + c.w + 6;
        lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${(ly + 6).toFixed(1)}" fill="none" stroke="${acc}" stroke-width=".9" opacity="${c.o.toFixed(2)}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.4" fill="${acc}" opacity="${c.o.toFixed(2)}"/>`;
        ch += `<div class="call" style="left:${lx.toFixed(1)}px;top:${(ly - 1).toFixed(1)}px;opacity:${c.o.toFixed(2)}${rightSide ? '' : ';text-align:right'}"><b${rightSide ? '' : ' style="justify-content:flex-end"'}><i></i>${c.name}</b><span>${c.sub}</span></div>`;
      }
      callSvg.innerHTML = lh;
      callG.innerHTML = ch;
      pointer(s.cursor);
    },
    pointer,
  };
}
