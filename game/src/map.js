// The act map: eleven rows of rooms with branching roads, a rest before the
// boss and the boss alone at the top. Rooms are drawn from the run's own RNG,
// so two runs never offer the same road.

export const ROWS = 11;
export const COLS = 5;

export const ROOM_GLYPH = {
  battle: '⚔',
  elite: '☠',
  rest: '🪵',
  event: '❓',
  treasure: '◈',
  boss: '🌑',
};

export const ROOM_LABEL = {
  battle: 'Skirmish',
  elite: 'Elite',
  rest: 'Campfire',
  event: 'Omen',
  treasure: 'Cache',
  boss: 'The Long Dark',
};

// Weighted room table for the middle rows: fights are common, elites can only
// appear once the run has warmed up, and every road ends at the fire then the boss.
function rollRoom(rng, row) {
  const roll = rng();
  if (row >= ROWS - 2) return roll < 0.5 ? 'rest' : 'treasure';
  if (row >= 3 && roll < 0.14) return 'elite';
  if (roll < 0.17) return 'rest';
  if (roll < 0.3) return 'event';
  if (roll < 0.4) return 'treasure';
  return 'battle';
}

export function makeMap(rng) {
  const nodes = [];
  const rows = [];
  for (let row = 0; row < ROWS - 1; row += 1) {
    const count = row === 0 ? 1 : 2 + Math.floor(rng() * 3);
    const columns = pickColumns(rng, count);
    const rowNodes = [];
    for (const col of columns) {
      const type = row === 0 ? 'battle' : rollRoom(rng, row);
      const node = { id: nodes.length, row, col, type, next: [], done: false, x: 0, y: 0 };
      nodes.push(node);
      rowNodes.push(node);
    }
    rows.push(rowNodes);
  }
  const bossCol = 2;
  const boss = { id: nodes.length, row: ROWS - 1, col: bossCol, type: 'boss', next: [], done: false, x: 0, y: 0 };
  nodes.push(boss);
  rows.push([boss]);

  for (let row = 0; row < rows.length - 1; row += 1) {
    for (const node of rows[row]) {
      const candidates = rows[row + 1].filter((n) => Math.abs(n.col - node.col) <= 2);
      const pool = candidates.length > 0 ? candidates : rows[row + 1];
      const links = new Set();
      links.add(pool[Math.floor(rng() * pool.length)]);
      if (pool.length > 1 && rng() < 0.45) {
        links.add(pool[Math.floor(rng() * pool.length)]);
      }
      node.next = [...links].map((n) => n.id);
    }
    // Every node of the next row needs a way in, or a road vanishes.
    for (const target of rows[row + 1]) {
      const fed = rows[row].some((n) => n.next.includes(target.id));
      if (!fed) {
        const nearest = rows[row].slice().sort((a, b) => Math.abs(a.col - target.col) - Math.abs(b.col - target.col))[0];
        nearest.next.push(target.id);
      }
    }
  }

  const start = rows[0][0];
  const map = {
    nodes,
    rows: rows.map((r) => r.map((n) => n.id)),
    startId: start.id,
    currentId: start.id,
    rowCount: ROWS,
  };
  placeNodes(map);
  nodes[start.id].done = true;
  return map;
}

function pickColumns(rng, count) {
  const all = Array.from({ length: COLS }, (_, i) => i);
  const chosen = [];
  while (chosen.length < count && all.length > 0) {
    chosen.push(all.splice(Math.floor(rng() * all.length), 1)[0]);
  }
  return chosen.sort((a, b) => a - b);
}

// Fixed layout in normalized coordinates (0..1), so the page can scale it.
function placeNodes(map) {
  for (const node of map.nodes) {
    node.x = (node.col + 0.5) / COLS;
    node.y = 1 - (node.row + 0.5) / ROWS;
  }
}

export function nodeById(map, id) {
  return map.nodes.find((n) => n.id === id) || null;
}

export function onwardFrom(map, id) {
  const node = nodeById(map, id);
  if (!node) return [];
  return node.next.map((nextId) => nodeById(map, nextId)).filter(Boolean);
}

export function advanceTo(map, id) {
  map.currentId = id;
  for (const node of map.nodes) node.done = node.row < nodeById(map, id).row;
  return nodeById(map, id);
}
