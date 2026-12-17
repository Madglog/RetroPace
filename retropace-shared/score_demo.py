"""Score for the RetroPace demo video: the film's score (same bed, same bells on the same frames, moved to where the
film sits in the demo, without its pointer's clicks), air under each card of the intro and the outro, a low thud
under each number, and one long bell on the end card. Same key as the film, A minor.

    python run_sfx.py <this folder>/score_demo.py

Every time comes from retropace-demo/timeline.json, which make_demo_timeline.mjs writes from the film's timeline and
demo_cards.js.
"""

import os

from sfx.score_kit import airy, bed, chords, hz, thud
from sfx.synth import chime

TIMELINE = "../retropace-demo/timeline.json"
OUT = os.path.join(os.environ.get("TEARDOWN_OUT", "teardown-out"), "retropace-demo-score.wav")
TARGET_LUFS = -14.0
SEED = 23

CHORDS = chords("Am9:A2 E3 G3 B3 C4/A1", "Fmaj7:F2 C3 E3 A3/F1", "Cmaj7:C3 E3 G3 B3/C2", "G6sus:G2 C3 D3 E3/G1")
MOTIF = [(0.5, hz("E5")), (1.5, hz("G5")), (2.5, hz("B4"))]
BELL_70 = [hz("E5"), hz("A5")]
BELL_35 = [hz("G5"), hz("C6")]
BELL_POST = [hz("B5")]
BELL_END = [hz("A4"), hz("E5"), hz("C6")]
STAT_CARDS = (1, 2)  # the intro cards that carry numbers


def score(mix, tl):
    dur = tl["duration"]
    left, right, low, drums = bed(dur, 76, CHORDS, MOTIF, motif_voice="epiano", kicks=(0,), snares=(), hats=0, swing=0.0, keys_vel=0.6, keys_lp=3000)
    mix.put_stereo(0, left, right, 0.12)
    mix.put(0, low, 0.11)
    mix.put(0, drums, 0.03)
    # the cards: air under each, a low thud under each number, one bell on the end card
    for i, t in enumerate(tl["cards"]):
        if t == tl["endCard"]:
            mix.put(t, chime(BELL_END, 4.0, 0.9), 0.07)
            mix.put(t, thud(55, 0.12, 0.6), 0.05)
            continue
        mix.put(max(0.0, t - 0.25), airy(1.1, 300, 1100, 0.5), 0.022)
        if i in STAT_CARDS:
            mix.put(t + 0.15, thud(62, 0.1, 0.55), 0.05)
    # into the film, out of it
    mix.put(tl["filmAt"] - 0.6, airy(1.3, 200, 900, 0.6), 0.03)
    # the film's own accents, on its frames
    for t in tl["reveal70"]:
        mix.put(t, chime(BELL_70, 2.2, 0.8), 0.07)
    for t in tl["reveal35"]:
        mix.put(t, chime(BELL_35, 2.2, 0.8), 0.07)
    for t in tl["postReveal"]:
        mix.put(t, chime(BELL_POST, 1.6, 0.6), 0.05)
    for t in tl["zone"]:
        mix.put(t - 0.4, airy(1.4, 160, 420, 0.7), 0.035)
        mix.put(t, thud(70, 0.08, 0.5), 0.05)
    for d in tl["drives"][1:]:
        mix.put(d["t"] - 0.3, airy(1.2, 600, 1800, 0.5), 0.025)
    # no clicks: the demo shows the film full frame, without the console and its pointer
