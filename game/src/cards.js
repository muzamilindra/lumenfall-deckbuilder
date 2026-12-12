// Every card in Lumenfall, in one table. A card is data: cost, kind, glyph,
// text and the effect it runs through the combat object passed to play().
// Keeping the numbers here means balance changes never touch the turn loop.

export const CARDS = {
  wick_jab: {
    id: 'wick_jab', name: 'Wick Jab', cost: 1, kind: 'attack', rarity: 'starter', glyph: '🕯',
    text: 'Deal 6 damage.',
    play(c, target) { c.hit(target, 6); },
  },
  split_flame: {
    id: 'split_flame', name: 'Split Flame', cost: 1, kind: 'attack', rarity: 'uncommon', glyph: '✳',
    text: 'Deal 4 damage twice.',
    play(c, target) { c.hit(target, 4); c.hit(target, 4); },
  },
  lantern_slam: {
    id: 'lantern_slam', name: 'Lantern Slam', cost: 2, kind: 'attack', rarity: 'common', glyph: '🏮',
    text: 'Deal 15 damage.',
    play(c, target) { c.hit(target, 15); },
  },
  brand_mark: {
    id: 'brand_mark', name: 'Brand Mark', cost: 1, kind: 'skill', rarity: 'common', glyph: '🔥',
    text: 'Apply 2 Vulnerable. Draw 1.',
    play(c, target) { c.status(target, 'vulnerable', 2); c.draw(1); },
  },
  ash_guard: {
    id: 'ash_guard', name: 'Ash Guard', cost: 1, kind: 'skill', rarity: 'starter', glyph: '🛡',
    text: 'Gain 6 Block.',
    play(c) { c.block(6); },
  },
  kettle_wall: {
    id: 'kettle_wall', name: 'Kettle Wall', cost: 2, kind: 'skill', rarity: 'common', glyph: '🧱',
    text: 'Gain 13 Block. Draw 1.',
    play(c) { c.block(13); c.draw(1); },
  },
  quick_step: {
    id: 'quick_step', name: 'Quick Step', cost: 0, kind: 'skill', rarity: 'common', glyph: '⟡',
    text: 'Gain 4 Block. Draw 1.',
    play(c) { c.block(4); c.draw(1); },
  },
  cold_draft: {
    id: 'cold_draft', name: 'Cold Draft', cost: 1, kind: 'skill', rarity: 'common', glyph: '❄',
    text: 'Apply 2 Weak to all enemies.',
    play(c) { c.statusAll('weak', 2); },
  },
  flare_sweep: {
    id: 'flare_sweep', name: 'Flare Sweep', cost: 2, kind: 'attack', rarity: 'uncommon', glyph: '☀',
    text: 'Deal 9 damage to all enemies.',
    play(c) { c.hitAll(9); },
  },
  soot_volley: {
    id: 'soot_volley', name: 'Soot Volley', cost: 1, kind: 'attack', rarity: 'uncommon', glyph: '🌫',
    text: 'Deal 5 damage to all. Apply 1 Weak to all.',
    play(c) { c.hitAll(5); c.statusAll('weak', 1); },
  },
  deep_draw: {
    id: 'deep_draw', name: 'Deep Draw', cost: 0, kind: 'skill', rarity: 'common', glyph: '🜂',
    text: 'Draw 2. Lose 2 HP.',
    play(c) { c.draw(2); c.hurtSelf(2); },
  },
  flint_spark: {
    id: 'flint_spark', name: 'Flint Spark', cost: 0, kind: 'skill', rarity: 'uncommon', glyph: '✦',
    text: 'Gain 1 Spark. Exhaust.',
    exhaust: true,
    play(c) { c.energy(1); },
  },
  steady_hands: {
    id: 'steady_hands', name: 'Steady Hands', cost: 1, kind: 'power', rarity: 'uncommon', glyph: '🤲',
    text: 'Gain 2 Strength.',
    play(c) { c.playerStatus('strength', 2); },
  },
  tallow_coat: {
    id: 'tallow_coat', name: 'Tallow Coat', cost: 1, kind: 'power', rarity: 'uncommon', glyph: '🕯',
    text: 'At the end of each turn, gain 3 Block.',
    play(c) { c.playerStatus('wax', 3); },
  },
  oath_lamp: {
    id: 'oath_lamp', name: 'Oath Lamp', cost: 2, kind: 'skill', rarity: 'uncommon', glyph: '🪔',
    text: 'Gain 8 Block. Gain 1 Spark at the start of your next turn.',
    play(c) { c.block(8); c.playerStatus('kindle', 1); },
  },
  hearthstone: {
    id: 'hearthstone', name: 'Hearthstone', cost: 2, kind: 'power', rarity: 'rare', glyph: '🪵',
    text: 'At the start of each turn, heal 2 HP.',
    play(c) { c.playerStatus('hearth', 2); },
  },
  ration_tin: {
    id: 'ration_tin', name: 'Ration Tin', cost: 0, kind: 'skill', rarity: 'common', glyph: '🥫',
    text: 'Heal 5 HP. Exhaust.',
    exhaust: true,
    play(c) { c.heal(5); },
  },
  last_light: {
    id: 'last_light', name: 'Last Light', cost: 2, kind: 'attack', rarity: 'rare', glyph: '⚡',
    text: 'Deal 11 damage. If you are below half HP, deal 11 more.',
    play(c, target) { c.hit(target, 11); if (c.player.hp * 2 < c.player.maxHp) c.hit(target, 11); },
  },
  hollow_bargain: {
    id: 'hollow_bargain', name: 'Hollow Bargain', cost: 0, kind: 'skill', rarity: 'rare', glyph: '🕳',
    text: 'Lose 3 HP. Draw 2. Gain 1 Spark.',
    play(c) { c.hurtSelf(3); c.draw(2); c.energy(1); },
  },
  grave_wick: {
    id: 'grave_wick', name: 'Grave Wick', cost: 2, kind: 'attack', rarity: 'uncommon', glyph: '⚰',
    text: 'Deal 13 damage. Heal 3 HP.',
    play(c, target) { c.hit(target, 13); c.heal(3); },
  },
  chain_of_sparks: {
    id: 'chain_of_sparks', name: 'Chain of Sparks', cost: 1, kind: 'attack', rarity: 'common', glyph: '⛓',
    text: 'Deal 5 damage. If you played an Attack this turn, deal 5 more.',
    play(c, target) { c.hit(target, 5); if (c.attacksPlayed > 0) c.hit(target, 5); },
  },
  fifth_hour: {
    id: 'fifth_hour', name: 'Fifth Hour', cost: 3, kind: 'attack', rarity: 'rare', glyph: '🕛',
    text: 'Deal 8 damage three times.',
    play(c, target) { c.hit(target, 8); c.hit(target, 8); c.hit(target, 8); },
  },
  ember_cache: {
    id: 'ember_cache', name: 'Ember Cache', cost: 0, kind: 'skill', rarity: 'common', glyph: '🧨',
    text: 'Gain 2 Spark. Exhaust.',
    exhaust: true,
    play(c) { c.energy(2); },
  },
};

export const STARTER_DECK = [
  'wick_jab', 'wick_jab', 'wick_jab', 'wick_jab',
  'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard',
  'split_flame', 'brand_mark',
];

const POOL_COMMON = ['lantern_slam', 'ash_guard', 'kettle_wall', 'quick_step', 'cold_draft', 'brand_mark', 'deep_draw', 'chain_of_sparks', 'ember_cache', 'ration_tin'];
const POOL_UNCOMMON = ['split_flame', 'flare_sweep', 'soot_volley', 'flint_spark', 'steady_hands', 'tallow_coat', 'oath_lamp', 'grave_wick'];
const POOL_RARE = ['hearthstone', 'last_light', 'hollow_bargain', 'fifth_hour'];

export function rarityPool(rarity) {
  if (rarity === 'rare') return POOL_RARE;
  if (rarity === 'uncommon') return POOL_UNCOMMON;
  return POOL_COMMON;
}

export function rollRewardCards(rng) {
  const roll = rng();
  const rarity = roll < 0.08 ? 'rare' : roll < 0.38 ? 'uncommon' : 'common';
  const pool = rarityPool(rarity).slice();
  const chosen = [];
  while (chosen.length < 3 && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(i, 1)[0]);
  }
  return chosen;
}

export function cardText(id, upgraded) {
  const card = CARDS[id];
  const text = card.text;
  if (!upgraded) return text;
  return text.replace(/\b(\d+)\b/, (m) => String(Number(m) + 3));
}

export function cardName(id, upgraded) {
  return CARDS[id].name + (upgraded ? '+' : '');
}
