"""Score for the RetroPace film: a slow night bed (A minor 9, 76 bpm) at one level the whole way, a two-note bell each
time the truck's marker changes what it says, a single soft bell when a roadside post shows its number, a low swell
as the car crosses into a slower zone, air under each change of drive, and a quiet click on every button pressed.

    python run_sfx.py <this folder>/score.py

Every time comes from retropace-film/timeline.json, which make_timeline.mjs writes from the same drive and optics the
film renders: the bells land on the frame the legend appears.
"""

import os

from sfx.score_kit import airy, bed, chords, hz, thud
from sfx.synth import chime, click

TIMELINE = "../retropace-film/timeline.json"
OUT = os.path.join(os.environ.get("TEARDOWN_OUT", "teardown-out"), "retropace-score.wav")
TARGET_LUFS = -14.0
SEED = 23

# one key for every tonal sound: A minor, the bells drawn from its chords
CHORDS = chords("Am9:A2 E3 G3 B3 C4/A1", "Fmaj7:F2 C3 E3 A3/F1", "Cmaj7:C3 E3 G3 B3/C2", "G6sus:G2 C3 D3 E3/G1")
MOTIF = [(0.5, hz("E5")), (1.5, hz("G5")), (2.5, hz("B4"))]
BELL_70 = [hz("E5"), hz("A5")]
BELL_35 = [hz("G5"), hz("C6")]
BELL_POST = [hz("B5")]


def score(mix, tl):
    dur = tl["duration"]
    left, right, low, drums = bed(dur, 76, CHORDS, MOTIF, motif_voice="epiano", kicks=(0,), snares=(), hats=0, swing=0.0, keys_vel=0.6, keys_lp=3000)
    mix.put_stereo(0, left, right, 0.12)
    mix.put(0, low, 0.11)
    mix.put(0, drums, 0.03)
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
    for t in tl["clicks"]:
        mix.put(t, click(2200, 0.025), 0.045)
