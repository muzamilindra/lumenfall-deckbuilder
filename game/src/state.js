// Run state: the deck, the purse, the lamp's oil and the road being walked.
// Everything random comes from the run's seed so a seed can be replayed.

import { STARTER_DECK } from './cards.js';
import { makeMap } from './map.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function seedLabel(seed) {
  return seed.toString(36).toUpperCase().padStart(6, '0').slice(-6);
}

export function newRun(seed, options = {}) {
  const rng = makeRng(seed);
  const run = {
    seed,
    rng,
    hp: 80,
    maxHp: 80,
    gold: 40,
    deck: STARTER_DECK.map((id) => ({ id, upgraded: false })),
    map: makeMap(rng),
    floor: 1,
    act: 1,
    stats: { rooms: 0, turns: 0, cardsPlayed: 0, damageDealt: 0, elites: 0 },
    over: false,
    won: false,
  };
  run.map.currentId = run.map.startId;
  if (options.deck) run.deck = options.deck.map((id) => (typeof id === 'string' ? { id, upgraded: false } : id));
  if (options.hp) { run.hp = options.hp; run.maxHp = options.hp; }
  return run;
}

export function deckSize(run) {
  return run.deck.length;
}

export function addCard(run, id, upgraded = false) {
  run.deck.push({ id, upgraded });
}

export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

export function hurt(run, amount) {
  run.hp = Math.max(0, run.hp - amount);
  if (run.hp === 0) run.over = true;
}

export function shuffle(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
