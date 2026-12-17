// RetroPace: the vehicles' dimensions, pure numbers (no three.js), so the film, the panels and the score's timeline
// all read the same headlamp and eye positions. A vehicle's local frame: x to its right, travel along -z, y up.
import {MARKER} from './optics.js';

export const TRUCK = {
  W: 2.45, // load body width
  bodyLen: 6.1,
  floor: 1.2,
  top: 2.95,
  gateH: 0.95,
  post: 0.1,
  cabW: 2.3,
  cabLen: 1.85,
  cabBot: 0.95,
  cabTop: 2.95,
  cabGap: 0.2,
  len: 8.3,
  rearAxle: 2.145, // rear overhang
  wb: 4.855,
  tyreR: 0.525, // 10.00-20
  tyreW: 0.27,
  dualX: 0.78,
  frontX: 0.98,
  rupdY: 0.55,
  rupdH: 0.12,
  rupdW: 2.3,
  rupdZ: -0.18,
  lampY: 0.92,
  lampX: 1.02,
  tapeW: 0.05,
  head: {x: 0.85, y: 0.85},
  eye: {x: 0.55, y: 2.62, back: 0.95},
};
export const CARS = {
  hatch: {L: 3.85, W: 1.735, H: 1.5, wb: 2.45, fOH: 0.7, tyreR: 0.29, lamp: {x: 0.62, y: 0.72}, eye: {x: 0.37, y: 1.15, back: 1.85}, paint: '#d8d4cb'},
  suv: {L: 4.3, W: 1.79, H: 1.68, wb: 2.59, fOH: 0.8, tyreR: 0.34, lamp: {x: 0.66, y: 0.8}, eye: {x: 0.4, y: 1.34, back: 1.95}, paint: '#3a3f46'},
};
/** the nearer (right) headlamp and the driver's eye of a follower, in its own frame (origin: the front, on the road) */
export function followerLocal(veh) {
  if (veh === 'truck') {
    const T = TRUCK;
    return {head: [[-T.head.x, T.head.y, 0], [T.head.x, T.head.y, 0]], eye: [T.eye.x, T.eye.y, T.eye.back]};
  }
  const P = CARS[veh];
  return {head: [[-P.lamp.x, P.lamp.y, 0.02], [P.lamp.x, P.lamp.y, 0.02]], eye: [P.eye.x, P.eye.y, P.eye.back]};
}
/** the marker's centre in the lead truck's frame (origin: the rear face, on the road) */
export const MARKER_AT = [0, MARKER.y, 0.012];
