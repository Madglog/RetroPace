// The demo video's words, timed. Pure data (no three.js), so the timeline script can read it in node.
//
// The hackathon asks for at most 2 minutes: about 20 s of the problem, the solution working, then about 30 s of the
// safety impact and what happens next. The demo is the film (46.5 s, unchanged) between an intro and an outro drawn
// over the same night scene. Every figure here is from the idea submission and its sources.
import {DURATION as FILM} from './drive.js';

export const INTRO = 20;
export const OUTRO = 30;
export const FILM_AT = INTRO;
export const OUTRO_AT = INTRO + FILM;
export const TOTAL = INTRO + FILM + OUTRO;

// kind: 'line' (kicker, headline, sub), 'stats' (two numbers), 'title' (the end card). t0..t1 in demo seconds.
export const CARDS = [
  {
    t0: 0.4,
    t1: 5.2,
    kind: 'line',
    kicker: 'NIGHT · TWO-LANE HIGHWAY · RURAL INDIA',
    head: 'At night, the road is headlights, tape and an edge line.',
    sub: 'None of them tells a driver how fast is safe.',
  },
  {
    t0: 5.5,
    t1: 10.6,
    kind: 'stats',
    kicker: 'THE PROBLEM · 2024',
    stats: [
      ['70.8%', 'of India’s road deaths were in rural areas'],
      ['~70%', 'of crashes were linked to over‑speeding'],
    ],
    src: 'MoRTH, ROAD ACCIDENTS IN INDIA 2024',
  },
  {
    t0: 10.9,
    t1: 15.1,
    kind: 'stats',
    kicker: 'THE MOST COMMON CRASH · 2023',
    stats: [['~21%', 'of accidents were “hit from back”: running into the vehicle ahead']],
    src: 'MoRTH, ROAD ACCIDENTS IN INDIA 2023',
  },
  {
    t0: 15.4,
    t1: 19.4,
    kind: 'line',
    kicker: 'RETROPACE',
    head: 'Let the reflective surfaces show the safe speed.',
    sub: 'A truck marker, edge lines and roadside posts. No power, no sensors, no data.',
  },
  {
    t0: OUTRO_AT + 0.6,
    t1: OUTRO_AT + 7.2,
    kind: 'line',
    kicker: 'ROAD SAFETY IMPACT',
    head: 'A few km/h is a lot of lives.',
    sub: 'Fatal crashes scale with the fourth power of speed: 60 to 55 km/h through a village is about 29% fewer deaths expected.',
  },
  {
    t0: OUTRO_AT + 7.5,
    t1: OUTRO_AT + 13.6,
    kind: 'line',
    kicker: 'WHY IT CAN SCALE',
    head: 'Passive, and fitted to what already exists.',
    sub: 'The marker goes beside the tape trucks must carry; the lines are painted at the next repaint.',
  },
  {
    t0: OUTRO_AT + 13.9,
    t1: OUTRO_AT + 21.2,
    kind: 'line',
    kicker: 'NEXT · THE PILOT',
    head: '20 km, three villages, one fleet, three months of nights.',
    sub: 'Measured against an untreated stretch: trucks followed closer than 2.5 s, and night speeds in the slow zones.',
  },
  {
    t0: OUTRO_AT + 21.6,
    t1: TOTAL + 1,
    kind: 'title',
    head: 'RetroPace',
    sub: 'the safe speed, read off the road at night',
    by: 'MADHAV DOGRA · ROAD SAFETY HACKATHON 2027',
  },
];

// The film's own captions, now that the demo shows the film full frame without the console: one line per shot, timed in
// FILM seconds (the drive script's clock in drive.js), so they stay on the shot they describe. No caption over the last
// 5 s: the crane over the village carries it alone.
export const FILM_CAPS = [
  {t0: 0.4, t1: 3.7, kicker: 'THE SAFE-SPEED MARKER', head: 'A reflective panel beside the tape trucks already carry.', sub: 'From far back, it glows evenly, like the tape.'},
  {t0: 4.1, t1: 7.3, kicker: 'FROM THE DRIVER’S SEAT', head: 'Within 50 m, it reads UNDER 70.', sub: '50 m is the 2.5 s a driver needs to react at 70 km/h.'},
  {t0: 7.9, t1: 11.4, kicker: 'HOW IT KNOWS THE GAP', head: 'The light comes back in a narrow cone round the headlamp.', sub: 'As the gap closes, the driver’s eye sits further out in that cone. Each legend answers one ring.'},
  {t0: 11.9, t1: 14.6, kicker: 'CLOSER', head: 'Within 25 m, it asks for 35.', sub: 'The closer you follow, the lower the safe speed.'},
  {t0: 15.0, t1: 19.5, kicker: 'INSIDE THE PANEL', head: 'Microprisms cut to two angles, under a clear film.', sub: 'No power, no sensors, no data.'},
  {t0: 20.8, t1: 26.4, kicker: 'A TRUCK FOLLOWING', head: 'A truck driver sits higher, so the warning comes sooner.', sub: 'Here UNDER 35 shows from 89 m, not 25 m: it errs on the safe side.'},
  {t0: 28.0, t1: 33.5, kicker: 'SPEED-ZONE EDGE LINES', head: 'The busier the edge line, the slower you drive.', sub: 'One solid line on the open road. Ticks every 3 m in a caution zone. A double line with ticks in a village.'},
  {t0: 34.3, t1: 40.4, kicker: 'ZONE AND CROSSING POSTS', head: 'Each post shows its number with room to stop.', sub: 'It shows from at least the stopping distance for that speed, so there is time to slow.'},
];
// When the live distance readout (bottom right) shows, in film seconds: the two close-ins (not over the return cone,
// where the headlamp's pool of light lies under it), then the posts
export const FILM_READOUT = [
  [1.9, 7.6],
  [11.7, 14.1],
  [20.6, 26.5],
  [34.3, 40.4],
];
