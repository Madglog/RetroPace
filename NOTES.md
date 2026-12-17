# RetroPace simulator: notes

A night drive on a two-lane Indian highway that shows the three parts of RetroPace working, built for the Road Safety
Hackathon (theme: Safer Speeds on Rural Roads and Highways). It comes as one offline page you can drive and a 46.5 s
film of the same page touring itself, with a score. Everything here is a working model of a proposal: the angle-tuned
sheeting does not exist yet, and its response below is a stated model, not measured photometry.

## What it is

| | |
|---|---|
| The idea | Passive retroreflective markings that show a safe speed only from the distance at which it is safe. No power, no sensors |
| Part 1 | **Safe-speed truck rear marker**, 600 × 400 mm on the tailgate. Plain from far off; "UNDER 70" appears at 50 m, "UNDER 35" at 25 m |
| Part 2 | **Speed-zone edge lines.** Open: one solid line. Caution: line + ticks every 3 m. Village: double line + ticks. The busier the edge, the slower you drive |
| Part 3 | **Zone and crossing markers** on posts, same sheeting: the number N appears at the stopping sight distance for N (IRC:73), e.g. "UNDER 50" from 60 m |
| One input | The gap. The observation angle α = ∠(headlamp, marker, eye) ≈ s / d is computed in 3D from the modelled lamp, eye and marker every frame |
| Two drives | CLOSE IN: a car closes from 120 m to 18 m behind a truck at 55 km/h. VILLAGE: 80 → 60 → 40 km/h through a caution zone to a zebra crossing |

## Design rules

- **One source for the optics.** `optics.js` holds every number: the calibration s = 0.5 m, the thresholds
  A1 = atan(0.5/50) = 0.573° and A2 = atan(0.5/25) = 1.146°, the SSD table, the zones and the posts. The marker's
  shader, the posts, the panels, the gauges, the chart and the score's timeline all read it, so nothing on screen can
  disagree with the drive.
- **The angle is measured, not assumed.** α comes from the modelled headlamp (the nearer one, the right) and the
  driver's eye, both from `dims.js`. The hatchback comes out at s = 0.51–0.56 m, the SUV at 0.60, the truck at 1.80.
  That is why a truck driver sees "UNDER 70" from about 180 m and "UNDER 35" from about 90 m: higher eye, earlier warning.
- **Speed = gap / 2.5 s.** Every "safe" number is the IRC:73 reaction time: 50 m is 72 km/h, shown as "UNDER 70";
  25 m is 36, shown as "UNDER 35".
- **Real vehicles, real road.** The truck is the Tata LPT 1613 class: 8.3 m long, 4,855 mm wheelbase, 2.45 m body.
  It carries what the rules already put there: the IS 14812 underrun guard at 550 mm with its yellow and white zebra, and
  AIS-090 red contour tape. The marker sits between them, 1.52 m up. Road markings follow IRC:35: 150 mm edge lines, a
  3 m on / 4.5 m off centre line, solid where overtaking is unsafe.
- **The legend is in the prisms.** The sheeting is modelled as three classes of microprism: the background returns
  light at every angle, "UNDER" and "70" return only between A1 and A2, and "35" only beyond A2. Band edges are soft
  (±0.032°); the eye's adaptation is a gain on distance. The opened view shows the film, the prism layer at 200× size and
  the tray.
- **Night that still reads.** A cold moon, day-for-night, bright enough to show every shape. Retroreflectors stay far
  above it. Glass-bead paint returns light only near the lamp's own direction (about 2.5°), so the lines glow from the
  driver's seat and are plain white paint from the plan view.
- **One accent.** Amber #f2b632 marks only what is changing: the legend now showing, the eye's ring, the active
  control. Everything else is ink on dark glass.
- **Fix collisions with a number.** Glass in the cab is a set of outward-facing panes, so the driver's eye can look out
  of it; trees hide when the camera stands outside their rows. Nothing is hidden by camera placement.

## Files

| File | What it is |
|---|---|
| `retropace-shared/optics.js` | The optics and the layout: α, the thresholds, the legend response, the zones, the posts, the vehicles' s |
| `retropace-shared/dims.js` | The vehicles' dimensions, lamps and eyes, pure numbers (shared by the model and the timeline) |
| `retropace-shared/drive.js` | The two drives as functions of time, the film's `SCRIPT` of operator moves, the display toggles |
| `retropace-shared/world.js` | The geometry, built from code: truck, marker (tray, prisms, film), cars, posts, road shader, village, sky, ray overlay |
| `retropace-shared/stage.js` | Renderer, moon, low beams, fog, bloom; `points()` computes every world point and α; `frame()` draws one frame |
| `retropace-shared/console.js` | The 1600 × 900 console: nine panels, buttons, timeline, callouts, cursor |
| `retropace-shared/film.js` | Camera views, labels, what each moment says; `render(t)` as a pure function of time |
| `retropace-shared/live.js` | The page you drive, with the auto tour, takeover, orbit, zoom, keys and quality tiers |
| `retropace-shared/score.py` | The score: night bed in A minor, a bell on each legend and post reveal, a swell at each zone |
| `make_timeline.mjs` | Writes `retropace-film/timeline.json`: every beat, found by running the optics over the film |
| `retropace-film/`, `retropace-live/` | The two entry points |
| `teardown-out/dist/` | The built pages: `retropace-live.html` (open it) and `retropace-film.html` |
| `teardown-out/retropace.mp4` | The film with its score, 1920 × 1080, 60 fps |

## Views

| View | What it shows |
|---|---|
| DRIVER'S EYE | From the eye, a long lens on whatever the driver is reading: the truck's marker or the next post |
| HERO | A chase camera behind the follower |
| MARKER | Three-quarter rear of the truck; with SHEETING on, the marker opens into film, prisms and tray |
| RETURN CONE | At the headlamp: the rings where "UNDER 70" and "UNDER 35" return light, and where the eye sits in them |
| SIDE | The follower in profile: the low lamp, the high eye, both paths to the marker |
| PLAN | From above, traffic left to right: the edge-line patterns and, with ZONES on, where each zone begins |

Keys on the live page: 1–6 views, C / V drives, H / S / T vehicles, L labels, R light path, E sheeting, Z zones,
O orbit, space play. Drag to orbit (in the driver's seat, to look round), wheel to zoom.

## Beats (from `timeline.json`)

| t (s) | What happens |
|---|---|
| 5.8 | Hatchback, 51 m behind (its s is 0.51–0.54 m): "UNDER 70" appears |
| 10.6 | 26.5 m: "UNDER 35" |
| 14.8–19.3 | The marker opens: film, prisms, tray |
| 20.0 | The truck follows instead: it already sees "UNDER 70" at 116 m (it shows from about 180 m), and "UNDER 35" at 22.5 s, 89 m behind |
| 28.4 | Village drive: the caution post shows "UNDER 60" |
| 32.7 | Into the caution zone: the edge line gains ticks |
| 35.5 / 38.6 | "UNDER 40" (village) and "UNDER 50" (crossing) appear |
| 40.1 | Into the village: double line and ticks, the zebra ahead |

## Build and render

Run from this folder. `SKILL` is `~/.claude/skills/teardown`.

```
node make_timeline.mjs
node $SKILL/sims/build.mjs ./retropace-live          # → teardown-out/dist/retropace-live.html
node $SKILL/sims/build.mjs ./retropace-film
node $SKILL/sims/capture.mjs retropace-film --size 1600x900 --dpr 1 --stills beats --timeline retropace-film/timeline.json --cols 4 --out teardown-out/rp-beats.png
node $SKILL/sims/capture.mjs retropace-film --size 1600x900 --dpr 1.2 --out teardown-out/retropace-silent.mp4
python3 $SKILL/run_sfx.py retropace-shared/score.py
ffmpeg -y -i teardown-out/retropace-silent.mp4 -i teardown-out/retropace-score.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart teardown-out/retropace.mp4
```

On this Mac, headless Chromium needs `--use-angle=metal` for WebGL (added to the skill's `paths.mjs`) and the capture
must run outside the sandbox to reach the GPU.

## Simplifications

- The sheeting's angular response is a model chosen to show the principle (smooth bands, a plateau, a gain for the
  eye's adaptation). A real sheeting would be designed and measured to EN 12899 / ASTM E810 geometry.
- The prism layer in the opened view is drawn at 200× size; the real cube corners are about 0.1–0.2 mm.
- Low beams are two spot lights at 900 cd; the dazzle and the beam pattern of a real lamp are not modelled.
- The drives are scripted by speed and gap keys (monotone cubic), not driven by a vehicle model.
