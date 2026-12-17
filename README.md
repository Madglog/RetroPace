# RetroPace

**Roads and trucks that show the safe speed at night, without electricity.**

A proof of concept for the Road Safety Hackathon 2027, theme *Safer Speeds on Rural Roads and Highways*. RetroPace
makes the reflective surfaces a driver already sees at night show the safe speed. This repository holds a 3D simulator
of a two-lane Indian highway at night: a driveable page, the recorded film, the demo video's source, and checks on the
optics model they all run on.

**To see it working:** open `app/retropace-live.html` in Chrome, Edge or Safari. It works offline and needs no
install. Left alone, it tours itself; click, drag or press a key to take over.

---

## 1. Theme and problem

**Theme:** Safer Speeds on Rural Roads and Highways (speed management, signage and night visibility, low cost).

**Problem.** At night on India's rural highways, drivers cannot judge how close they are to the truck ahead, and
nothing on the road tells them the safe speed for the stretch they are on: speed limits are rarely posted, and a sign
is seen once, if at all. So drivers travel faster than they can see and react, and run into the backs of trucks, and
into villages, curves and crossings, at speed.

In 2024 rural areas had 70.8% of India's road deaths, and over-speeding was linked to about 70% of crashes. National
highways carried 36.6% of deaths on 31.0% of accidents. In 2023 "hit from back" was the most common collision type,
about 21% of accidents (MoRTH, *Road Accidents in India* 2023 and 2024).

## 2. Solution overview

Three passive parts, made of retroreflective sheeting and paint. Nothing needs power, sensors or a data connection.

| Part | Where | What it tells the driver |
|---|---|---|
| **Safe-speed truck rear marker** (600 × 400 mm) | On the back of trucks, beside the tape they must already carry | Plain from far off; "UNDER 70" appears at 50 m and "UNDER 35" at 25 m: the speed that leaves 2.5 s to react at that gap |
| **Speed-zone edge lines** | Along the road | The zone: one solid line on the open road, ticks every 3 m in a caution zone, a double line with ticks through a village. The busier the edge line, the slower you drive |
| **Zone and crossing markers** | On posts where a zone begins and at crossings | The number, shown from no later than the stopping sight distance for it (IRC:73): "UNDER 50" by 60 m |

**Who uses it:** every driver at night, with ordinary headlights. **Who deploys it:** fleet owners and transport
departments (markers), NHAI and state PWDs (edge lines and posts).

**Who uses this repository:** reviewers and road agencies, to see what each driver would see, from any vehicle and any
distance, before a sheeting is made.

## 3. How it works

**The optics.** Retroreflective sheeting returns light towards the headlamp in a narrow cone. The driver's eye sits a
little above and beside the lamp. Seen from the marker, the angle between lamp and eye is the *observation angle*
α ≈ s / d, where s is the headlamp-to-eye gap and d the distance. α grows as the car closes in. Each number on the marker
is cut from sheeting whose microprisms are tuned to return light only past a set angle, and matched to the background
below it, so the number appears only once the driver is close enough.

- Calibrated to the smallest common gap, s = 0.5 m: "UNDER 70" past α1 = atan(0.5 / 50) = 0.573°, "UNDER 35" past
  α2 = atan(0.5 / 25) = 1.146°.
- Each number is the speed that leaves the IRC:73 reaction time of 2.5 s at that gap: 50 m at 72 km/h, 25 m at 36 km/h,
  rounded down to 70 and 35.
- A vehicle with a larger gap sees each warning earlier, never later: a truck driver (s = 1.8 m) sees "UNDER 70" from
  about 180 m.

**The simulator.** One model, four outputs. Every number on screen, every frame of the film and every bell in the score
is computed from the same functions, so nothing can disagree with anything else.

```
optics.js ── thresholds, legend response, zones, posts, safe speed (pure numbers)
dims.js   ── where each headlamp, eye and the marker sit (Tata LPT 1613 class truck, hatchback, SUV)
drive.js  ── the two drives as functions of time (close in on a truck; through a village)
   │
   ├─ world.js + stage.js ── the 3D scene (three.js): α computed in 3D from lamp, eye and marker every frame
   ├─ console.js          ── nine panels: angle, gap, safe speed, what the driver reads, zone, timeline
   ├─ film.js / live.js   ── the recorded tour (render(t), a pure function of time) / the page you drive
   ├─ demo.js             ── the demo video: intro, the film full frame with captions (no console), outro
   └─ make_timeline.mjs   ── finds each reveal in the film; the score (score.py) is timed from it
```

The truck carries what the rules already require: the IS 14812 underrun guard with its zebra and AIS-090 red contour
tape. Road markings follow IRC:35 (150 mm edge lines, a 3 m on, 4.5 m off centre line). `NOTES.md` gives the design
rules, every file, the camera views and the timed beats of the film.

## 4. Setup and run

**View (no install).** Open the files in `app/` in a recent Chrome, Edge or Safari:

| File | What it is |
|---|---|
| `app/retropace-live.html` | The simulator you drive |
| `app/retropace-film.html` | The 46.5 s tour, playing as a page |
| `app/retropace-demo.html` | The 96.5 s demo video, playing as a page |

Controls in the live page:

| Key | Does |
|---|---|
| `1`–`6` | Views: driver's eye, hero, marker, return cone, side, plan |
| `H` `S` `T` | Follow in a hatchback, an SUV or a truck |
| `C` `V` | Close in on the truck, or drive through the village |
| `L` `R` `E` `Z` `O` | Labels, light path, open the sheeting, speed zones, orbit |
| Drag / wheel | Orbit and zoom; in the driver's seat, look around |
| Space | Play or pause |

**Check the optics (Node 18 or later, no install):**

```
node tests/optics.test.mjs
```

**Rebuild the pages** (Node 18 or later, npm). The build, capture and sound kit is in `tools/teardown-kit` (MIT):

```
cd tools/teardown-kit && npm install && npx playwright install chromium && cd ../..
node tools/teardown-kit/sims/build.mjs ./retropace-live     # → teardown-out/dist/retropace-live.html
node tools/teardown-kit/sims/build.mjs ./retropace-film
node tools/teardown-kit/sims/build.mjs ./retropace-demo
```

**Record the video** (also needs ffmpeg and Python 3, standard library only):

```
node make_timeline.mjs && node make_demo_timeline.mjs
node tools/teardown-kit/sims/capture.mjs retropace-demo --size 1600x900 --dpr 1.2 --out teardown-out/retropace-demo-silent.mp4
python3 tools/teardown-kit/run_sfx.py retropace-shared/score_demo.py
ffmpeg -y -i teardown-out/retropace-demo-silent.mp4 -i teardown-out/retropace-demo-score.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart teardown-out/retropace-demo.mp4
```

On macOS the headless browser needs `--use-angle=metal` for WebGL, which `tools/teardown-kit/paths.mjs` adds.

## 5. Data or components

**Data.** No dataset is needed: the simulator is driven by published dimensions and standards.

| Input | Source |
|---|---|
| Reaction time 2.5 s, stopping sight distances (40 → 45 m, 50 → 60 m, 60 → 80 m, 80 → 120 m) | IRC:73 |
| Edge lines 150 mm, centre line 3 m / 4.5 m, broken edge lines reserved for access | IRC:35 |
| Truck: 8.3 m, 4,855 mm wheelbase, 2.45 m body; underrun guard; red contour tape | Tata LPT 1613 class; IS 14812; AIS-090 |
| Headlamp and eye positions of a hatchback, an SUV and a truck | Typical dimensions, in `dims.js` |
| Crash figures | MoRTH, *Road Accidents in India* 2023 and 2024 |

**Components of the proposed system** (rough costs, from the idea submission):

| Component | Rough cost |
|---|---|
| Truck rear marker, prototype from off-the-shelf sheeting and films | Rs. 2,000 to 5,000 each |
| Truck rear marker, at volume, once a sheeting maker tools the angle-tuned film | About the cost of a rear marking plate (estimate) |
| Edge-line patterns | About 7 to 10% more paint in caution zones; about double in village zones (usually 1 to 2 km) |
| Zone and crossing markers | About a standard reflective sign plate per location |

## 6. Results

`node tests/optics.test.mjs` runs 16 checks on the model; all pass. The full output is in
`results/optics-results.md`.

| Follower | Headlamp-to-eye gap s | "Under 70" from | "Under 35" from | Time gap at the reveal |
|---|---|---|---|---|
| Hatchback (design case) | 0.5 m (design), 0.51–0.56 m (3D model) | 51.5 m | 26.5 m | 2.65 s at 70, 2.72 s at 35 |
| SUV | 0.6 m | 61.0 m | 30.9 m | 3.13 s at 70, 3.18 s at 35 |
| Truck | 1.8 m | 179.0 m | 89.3 m | 9.2 s at both |

- **Conditions:** exact 3D geometry from the modelled lamp, eye and marker positions, follower straight behind the
  truck on a level, straight road.
- **Consistency:** the film shows "UNDER 70" at t = 5.817 s, when the gap is 51.4 m, and "UNDER 35" at t = 10.592 s,
  at 26.5 m: the frame the geometry gives.
- **Posts:** designed to show "UNDER 60", "UNDER 40" and "UNDER 50" from their stopping sight distances, 80 m, 45 m
  and 60 m (IRC:73). In the simulator's 3D geometry they show from 89.1 m, 53.8 m and 69.0 m: earlier than designed,
  which leaves the driver more room to stop, not less.
- **Performance:** on an Apple M3 Pro (integrated GPU), headless Chrome, the live page draws about 120 frames a
  second at 1600 × 900 and about 66 at 1920 × 1080 on a 2× display (3840 × 2160 pixels). It steps down through three
  quality tiers on slower machines.

**Where it fails.**

- **Followers with a gap below 0.5 m** see the warnings late: at s = 0.4 m "UNDER 70" appears at 40 m, a 2.06 s gap at
  70 km/h; at s = 0.3 m, at 30 m (1.54 s). Low sports cars and some motorbikes would need a smaller calibration gap.
- **Off-centre followers.** A car 1 m towards the shoulder sees "UNDER 70" at 49.8 m, a few tenths of a metre late.
  Towards the centre line, or overtaking in the next lane, the warnings come earlier (57.4 m at 3.5 m to the side).
- **Not modelled:** dirt and wear, fog and rain, glare, and the marker's angle to the beam on curves and grades. These
  change how bright the marker is, not the angle at which a number turns on. They need a bench rig and night field
  tests with real sheeting.
- **The sheeting is a model.** Its response to angle is chosen to show the principle; a real sheeting would be designed
  and measured to EN 12899 and ASTM E810 geometry. The prisms in the opened view are drawn at 200 times their size.

`node tests/curves.mjs` writes `results/alpha-vs-distance.csv`, the angle each vehicle sees at every gap from 10 to
220 m (the chart in the idea submission). Stills from the film, without the console, are in `results/stills/`.

## 7. Demo and pitch links

Source code: <https://github.com/Madglog/RetroPace>

| | Where |
|---|---|
| Demo video (96.5 s, 1080p) | [Google Drive](https://drive.google.com/file/d/1tnr_Dp_1iZ0k5nspuTK7RviBsU-IOhKC/view?usp=sharing); a lighter copy is in `docs/RetroPace_Demo.mp4` |
| Pitch deck (10 slides) | `docs/RetroPace_Pitch_Deck.pdf` |
| Idea submission | `docs/RetroPace_Idea_Submission.pdf` |

## 8. Team

**Madhav Dogra** (solo entry): the idea, the optics model, the simulator, the film and demo video, and the documents.

Built with three.js (MIT), the Inter and JetBrains Mono fonts (OFL), and the teardown build, capture and sound kit in
`tools/teardown-kit` (MIT; its frame capture, sound engine and review rules come from whaleyxbt/claude-motion, and
its recorded samples are CC0).

## Repository layout

```
app/                    the built pages: open directly, offline
retropace-shared/       the model and the scene (see section 3)
retropace-film/         entry point and timeline of the film
retropace-live/         entry point of the page you drive
retropace-demo/         entry point and timeline of the demo video
retropace-stills/       the film without its console, for clean stills
tests/optics.test.mjs   checks on the optics model
tests/curves.mjs        writes the angle-against-gap data behind the paper's chart
results/                optics-results.md, alpha-vs-distance.csv and stills
docs/                   idea submission, pitch deck, demo video
tools/teardown-kit/     build, capture and sound kit (MIT)
make_timeline.mjs       writes the film's timeline from the optics
make_demo_timeline.mjs  writes the demo's timeline
NOTES.md                design rules, files, views and the film's beats
```
