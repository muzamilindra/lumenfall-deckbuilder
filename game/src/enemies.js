// Enemy roster and the intent AI. An intent is chosen at the start of the
// enemy's turn and shown before it acts, so the player can plan around it.

export const ENEMIES = {
  wick_moth: {
    id: 'wick_moth', name: 'Wick Moth', glyph: '🦋', tier: 'normal', hp: [24, 29],
    pattern: ['attack6', 'debuff_weak1', 'attack4x2'],
  },
  soot_hound: {
    id: 'soot_hound', name: 'Soot Hound', glyph: '🐕', tier: 'normal', hp: [32, 37],
    pattern: ['attack9', 'guard5_attack5', 'attack7'],
  },
  drowned_pilgrim: {
    id: 'drowned_pilgrim', name: 'Drowned Pilgrim', glyph: '🧟', tier: 'normal', hp: [38, 44],
    pattern: ['buff_str2', 'attack7', 'debuff_vuln1_attack4'],
  },
  cinder_wisp: {
    id: 'cinder_wisp', name: 'Cinder Wisp', glyph: '👁', tier: 'normal', hp: [22, 26],
    pattern: ['attack5x2', 'debuff_vuln1', 'attack6'],
  },
  hollow_warden: {
    id: 'hollow_warden', name: 'Hollow Warden', glyph: '🗿', tier: 'elite', hp: [64, 70],
    pattern: ['attack12', 'guard10', 'attack8_buff3'],
  },
  kettle_horror: {
    id: 'kettle_horror', name: 'Kettle Horror', glyph: '🫖', tier: 'elite', hp: [70, 76],
    pattern: ['attack8x2', 'debuff_weak2', 'attack11'],
  },
  ashen_choir: {
    id: 'ashen_choir', name: 'Ashen Choir', glyph: '🎭', tier: 'elite', hp: [58, 64],
    pattern: ['buff_str2_guard6', 'attack6x2', 'debuff_vuln2'],
  },
  long_dark: {
    id: 'long_dark', name: 'The Long Dark', glyph: '🌑', tier: 'boss', hp: [168, 168],
    pattern: ['attack14', 'guard12_buff3', 'attack6x3', 'debuff_weak2_vuln2', 'attack18'],
  },
};

const NORMAL_POOL = ['wick_moth', 'soot_hound', 'drowned_pilgrim', 'cinder_wisp'];
const ELITE_POOL = ['hollow_warden', 'kettle_horror', 'ashen_choir'];

// The compact recipes spell statuses short; the combat engine keeps the long names.
const STATUS_NAMES = { vuln: 'vulnerable', weak: 'weak', str: 'strength' };

// An intent string is a compact recipe: attack8x2, guard10, buff_str3,
// debuff_weak2, joined by underscores to chain two effects in one turn.
export function readIntent(recipe, enemy) {
  const intent = { label: '', icon: '', kind: 'attack', hits: [], block: 0, statuses: [], strength: 0 };
  for (const part of recipe.split('_').reduce(joinParts, [])) {
    if (part.startsWith('attack')) {
      const m = part.match(/^attack(\d+)(?:x(\d+))?$/);
      if (!m) continue;
      const times = Number(m[2] || 1);
      intent.hits.push({ amount: Number(m[1]), times });
      intent.kind = 'attack';
      intent.icon = '⚔';
    } else if (part.startsWith('guard')) {
      intent.block += Number(part.slice(5));
      if (intent.hits.length === 0) { intent.kind = 'block'; intent.icon = '🛡'; }
    } else if (part.startsWith('buff')) {
      intent.strength += Number(part.match(/\d+$/)[0]);
      if (intent.hits.length === 0 && intent.block === 0) { intent.kind = 'buff'; intent.icon = '▲'; }
    } else if (part.startsWith('debuff')) {
      const [, status, amount] = part.match(/^debuff_([a-z]+)(\d+)$/) || [];
      if (status) intent.statuses.push({ status: STATUS_NAMES[status] || status, amount: Number(amount) });
      if (intent.hits.length === 0 && intent.block === 0) { intent.kind = 'debuff'; intent.icon = '▼'; }
    }
  }
  const total = intent.hits.reduce((sum, h) => sum + estimateDamage(h, enemy), 0);
  intent.total = total;
  intent.label = describeIntent(intent);
  return intent;
}

function joinParts(parts, token) {
  // "guard10_attack5" is one intent; "attack8_buff3" too. Merge the tokens
  // that belong to one recipe step by regrouping on the next attack/guard/etc.
  const starts = /^(attack|guard|buff|debuff)/;
  if (starts.test(token)) {
    parts.push(token);
  } else if (parts.length > 0) {
    parts[parts.length - 1] += '_' + token;
  }
  return parts;
}

function estimateDamage(hit, enemy) {
  return hit.amount * hit.times;
}

function describeIntent(intent) {
  const bits = [];
  for (const hit of intent.hits) {
    bits.push(hit.times > 1 ? `ATK ${hit.times}×${hit.amount}` : `ATK ${hit.amount}`);
  }
  if (intent.block > 0) bits.push(`${bits.length > 0 ? '+' : ''}BLOCK ${intent.block}`);
  if (intent.strength > 0) bits.push(`${bits.length > 0 ? '+' : ''}STR +${intent.strength}`);
  for (const s of intent.statuses) bits.push(`${s.amount} ${s.status.toUpperCase()}`);
  return bits.join(' ');
}

export function spawnEnemy(id, rng) {
  const def = ENEMIES[id];
  const [lo, hi] = def.hp;
  const hp = lo + Math.floor(rng() * (hi - lo + 1));
  return {
    id, name: def.name, glyph: def.glyph, tier: def.tier,
    hp, maxHp: hp, block: 0, strength: 0,
    weak: 0, vulnerable: 0, turn: 0, pattern: def.pattern,
    intent: null,
  };
}

export function rollEncounter(rng, tier, floor) {
  if (tier === 'boss') return [spawnEnemy('long_dark', rng)];
  if (tier === 'elite') return [spawnEnemy(ELITE_POOL[Math.floor(rng() * ELITE_POOL.length)], rng)];
  const ids = [];
  ids.push(NORMAL_POOL[Math.floor(rng() * NORMAL_POOL.length)]);
  if (floor >= 4 && rng() < 0.55) {
    let second = NORMAL_POOL[Math.floor(rng() * NORMAL_POOL.length)];
    if (second === ids[0]) second = NORMAL_POOL[(NORMAL_POOL.indexOf(second) + 1) % NORMAL_POOL.length];
    ids.push(second);
  }
  return ids.map((id) => spawnEnemy(id, rng));
}

export function nextIntent(enemy, rng) {
  const recipe = enemy.pattern[enemy.turn % enemy.pattern.length];
  enemy.turn += 1;
  return readIntent(recipe, enemy);
}
