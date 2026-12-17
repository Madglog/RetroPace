// Writes retropace-demo/timeline.json: the film's beats moved to where the film sits in the demo, plus the cards.
// Run make_timeline.mjs first; the score and the beat sheets read this file.
import fs from 'node:fs';
import {CARDS, FILM_AT, FILM_CAPS, OUTRO_AT, TOTAL} from './retropace-shared/demo_cards.js';

const film = JSON.parse(fs.readFileSync(new URL('./retropace-film/timeline.json', import.meta.url)));
const r3 = (v) => Math.round(v * 1000) / 1000;
const shift = (a) => a.map((t) => r3(t + FILM_AT));
const out = {
  duration: TOTAL,
  filmAt: FILM_AT,
  outroAt: OUTRO_AT,
  cards: CARDS.map((c) => r3(c.t0)),
  endCard: r3(CARDS[CARDS.length - 1].t0),
  // the film's captions (the demo shows no console, so it has no clicks)
  caps: FILM_CAPS.map((c) => r3(c.t0 + FILM_AT)),
  drives: film.drives.map((d) => ({...d, t: r3(d.t + FILM_AT)})),
  reveal70: shift(film.reveal70),
  reveal35: shift(film.reveal35),
  postReveal: shift(film.postReveal),
  zone: shift(film.zone),
};
// one review still per card and per film beat
out.beats = [...out.cards, ...out.caps.map((t) => r3(t + 0.9)), ...out.reveal70, ...out.reveal35, ...out.postReveal, ...out.zone, OUTRO_AT + 0.5].sort((a, b) => a - b);
fs.mkdirSync(new URL('./retropace-demo/', import.meta.url), {recursive: true});
fs.writeFileSync(new URL('./retropace-demo/timeline.json', import.meta.url), JSON.stringify(out));
console.log(`duration ${TOTAL} s, ${out.cards.length} cards, film at ${FILM_AT} s, outro at ${OUTRO_AT} s`);
