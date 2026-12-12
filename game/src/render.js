// Drawing the game: the combat board, the act map and the deck browser. The
// renderer only reads state and rebuilds the small piece that changed; the
// floating numbers live in their own layer so a redraw never eats them.

import { CARDS, cardName, cardText } from './cards.js';
import { ROOM_GLYPH, ROOM_LABEL, onwardFrom, nodeById } from './map.js';
import { seedLabel } from './state.js';

const scene = () => document.getElementById('scene');

function el(tag, className = '', html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

/* ---------------------------------------------------------------- effects */

function fxLayer() {
  let layer = document.getElementById('fx');
  if (!layer) {
    layer = el('div', '');
    layer.id = 'fx';
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30';
    document.body.appendChild(layer);
  }
  return layer;
}

export function floatAt(x, y, text, kind = '') {
  const node = el('div', `float-num ${kind}`, text);
  node.style.left = `${Math.round(x)}px`;
  node.style.top = `${Math.round(y)}px`;
  fxLayer().appendChild(node);
  setTimeout(() => node.remove(), 950);
}

function rectOf(node) {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.32 };
}

/* ------------------------------------------------------------------ cards */

export function cardNode(card, { selected = false, key = null, playable = true, className = '' } = {}) {
  const def = CARDS[card.id];
  const node = el('div', `card ${def.kind} ${className}`.trim());
  node.dataset.uid = String(card.uid ?? '');
  if (selected) node.classList.add('sel');
  if (!playable) node.classList.add('unplayable');
  node.innerHTML = `
    <div class="cost">${def.cost}</div>
    ${key !== null ? `<div class="key">${key}</div>` : ''}
    <div class="art">${def.glyph}</div>
    <div class="cname">${cardName(card.id, card.upgraded)}</div>
    <div class="ctext">${cardText(card.id, card.upgraded)}</div>
    <div class="ctype">${def.kind}</div>`;
  return node;
}

function statusPills(entity) {
  const wrap = el('div', 'statuses');
  if (entity.strength > 0) wrap.appendChild(el('span', 'status str', `▲ ${entity.strength}`));
  if (entity.weak > 0) wrap.appendChild(el('span', 'status weak', `▼ weak ${entity.weak}`));
  if (entity.vulnerable > 0) wrap.appendChild(el('span', 'status vuln', `◆ vuln ${entity.vulnerable}`));
  if (entity.block > 0) wrap.appendChild(el('span', 'status', `🛡 ${entity.block}`));
  return wrap;
}

/* ---------------------------------------------------------------- combat */

export function mountCombat(combat, run, actions) {
  const host = scene();
  host.innerHTML = '';
  const board = el('div', 'board');

  const stage = el('div', 'stage');
  const hero = el('div', 'hero-side');
  const avatar = el('div', 'avatar');
  avatar.innerHTML = '<div class="lantern">🕯</div><div class="plinth">KEEPER</div>';
  hero.appendChild(avatar);
  const heroStatus = statusPills(combat.player);
  hero.appendChild(heroStatus);
  stage.appendChild(hero);

  const right = el('div', '');
  right.style.cssText = 'display:flex;flex-direction:column;justify-content:flex-end;min-height:0';
  const enemyRow = el('div', 'enemy-row');
  right.appendChild(enemyRow);
  stage.appendChild(right);

  const intents = el('div', '');
  intents.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:8px;font-size:11px;letter-spacing:.18em;color:#8d99b5';
  intents.textContent = `${run.act === 1 ? 'ACT I' : 'ACT II'} · FLAME ${run.floor} · ${combat.turn > 0 ? `TURN ${combat.turn}` : ''}`;
  board.appendChild(intents);

  const handZone = el('div', 'hand-zone');
  const hand = el('div', 'hand');
  const energy = el('div', 'energy', `<div class="val">${combat.energy}/${combat.maxEnergy}</div><div class="lbl">SPARK</div>`);
  const endTurn = el('button', 'endturn', 'End turn<small>E</small>');
  endTurn.addEventListener('click', () => actions.endTurn());
  const drawPile = el('div', 'pile draw', `DRAW ${combat.drawPile.length}`);
  const discPile = el('div', 'pile disc', `DISCARD ${combat.discard.length}`);
  handZone.append(hand, energy, endTurn, drawPile, discPile);

  board.append(stage, handZone);
  host.appendChild(board);

  const view = { enemyEls: [], handEls: [] };

  function drawEnemies() {
    enemyRow.innerHTML = '';
    view.enemyEls = [];
    combat.enemies.forEach((enemy, index) => {
      const wrap = el('div', 'enemy');
      const alive = enemy.hp > 0;
      if (alive && enemy.intent) {
        const badge = el('div', `intent ${enemy.intent.kind}`);
        badge.innerHTML = `<span>${enemy.intent.icon}</span><span class="n">${enemy.intent.label}</span>`;
        wrap.appendChild(badge);
      } else {
        wrap.appendChild(el('div', 'intent', '—'));
      }
      const art = el('div', `enemy-art ${enemy.tier === 'normal' ? '' : enemy.tier}`);
      art.innerHTML = `<span>${enemy.glyph}</span>`;
      if (enemy.block > 0) art.appendChild(el('div', 'enemy-block', String(enemy.block)));
      if (!alive) art.style.opacity = '0.25';
      wrap.appendChild(art);
      wrap.appendChild(el('div', 'enemy-name', enemy.name));
      const bar = el('div', 'enemy-hp');
      const fill = el('i', '');
      fill.style.width = `${(enemy.hp / enemy.maxHp) * 100}%`;
      bar.appendChild(fill);
      wrap.appendChild(bar);
      wrap.appendChild(el('div', 'enemy-hp-num', `${enemy.hp} / ${enemy.maxHp}`));
      wrap.appendChild(statusPills(enemy));
      wrap.addEventListener('click', () => actions.target(index));
      enemyRow.appendChild(wrap);
      view.enemyEls.push(wrap);
    });
  }

  function drawHand() {
    hand.innerHTML = '';
    view.handEls = [];
    combat.hand.forEach((card, index) => {
      const node = cardNode(card, {
        key: index + 1,
        selected: combat.selected === index,
        playable: combat.canPlay(index),
      });
      node.addEventListener('click', () => actions.select(index));
      node.addEventListener('dblclick', () => actions.play(index));
      hand.appendChild(node);
      view.handEls.push(node);
    });
    energy.querySelector('.val').textContent = `${combat.energy}/${combat.maxEnergy}`;
    energy.querySelector('.val').style.color = combat.energy === 0 ? '#7a6a4a' : '';
    drawPile.textContent = `DRAW ${combat.drawPile.length}`;
    discPile.textContent = `DISCARD ${combat.discard.length}`;
  }

  function drawHero() {
    heroStatus.replaceWith(view.heroStatus = statusPills(combat.player));
  }

  function refresh() {
    drawEnemies();
    drawHand();
    drawHero();
    intents.textContent = `${run.act === 1 ? 'ACT I' : 'ACT II'} · FLAME ${run.floor} · TURN ${combat.turn}`;
  }

  view.heroStatus = heroStatus;

  // Where a number should rise from, read before the board is redrawn.
  function anchorFor(event) {
    if (event.target && event.target.name && event.target.maxHp) {
      const index = combat.enemies.indexOf(event.target);
      return rectOf(view.enemyEls[index]);
    }
    if (event.target === combat.player) return rectOf(avatar);
    return rectOf(avatar);
  }

  refresh();
  return { view, refresh, anchorFor };
}

/* ------------------------------------------------------------------- map */

function svgLine(x1, y1, x2, y2, cls) {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', String(x1));
  line.setAttribute('y1', String(y1));
  line.setAttribute('x2', String(x2));
  line.setAttribute('y2', String(y2));
  line.setAttribute('stroke', cls);
  line.setAttribute('stroke-width', cls.includes('lit') ? '2.5' : '1.5');
  line.setAttribute('stroke-linecap', 'round');
  return line;
}

export function mountMap(run, actions, { title = 'The fallen lighthouse' } = {}) {
  const host = scene();
  host.innerHTML = '';
  const wrap = el('div', 'map-wrap');
  const canvas = el('div', 'map-canvas');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'map-svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  const reachable = new Set(onwardFrom(run.map, run.map.currentId).map((n) => n.id));

  for (const node of run.map.nodes) {
    for (const nextId of node.next) {
      const next = nodeById(run.map, nextId);
      const lit = node.id === run.map.currentId && reachable.has(nextId);
      svg.appendChild(svgLine(node.x * 100, node.y * 100, next.x * 100, next.y * 100,
        lit ? '#ffcf6b lit' : node.done || node.id === run.map.currentId ? '#3c4a68' : '#232c42'));
    }
  }
  canvas.appendChild(svg);

  for (const node of run.map.nodes) {
    const classes = ['node', node.type];
    if (node.done && node.id !== run.map.currentId) classes.push('done');
    if (node.id === run.map.currentId) classes.push('here');
    if (reachable.has(node.id)) classes.push('next');
    const div = el('div', classes.join(' '), ROOM_GLYPH[node.type]);
    div.style.left = `${node.x * 100}%`;
    div.style.top = `${node.y * 100}%`;
    if (reachable.has(node.id)) div.addEventListener('click', () => actions.enter(node.id));
    canvas.appendChild(div);
  }

  const legend = el('div', 'map-legend');
  legend.innerHTML = `<h3>${title}</h3>
    <div class="row">⚔ Skirmish — draw, strike, survive</div>
    <div class="row">☠ Elite — hard fight, rich reward</div>
    <div class="row">🪵 Campfire — rest or sharpen a card</div>
    <div class="row">❓ Omen — a bargain with the dark</div>
    <div class="row">◈ Cache — gold and a card</div>
    <div class="row">🌑 The Long Dark — ends the run</div>
    <p style="margin-top:14px;color:#6f7c99">Pick a lit room above you. Every road climbs to the same lamp.</p>`;
  wrap.append(canvas, legend);
  host.appendChild(wrap);
}

/* ------------------------------------------------------------------ deck */

export function mountDeck(run, actions) {
  const overlay = el('div', 'overlay');
  const cards = el('div', 'row');
  cards.style.cssText = 'flex-wrap:wrap;justify-content:center;max-width:1080px;gap:10px';
  run.deck.forEach((card) => cards.appendChild(cardNode(card, { className: 'reward-card' })));
  const close = el('button', 'primary', 'Close');
  close.addEventListener('click', () => actions.close());
  overlay.append(el('h1', '', 'YOUR DECK'), el('h2', '', `${run.deck.length} cards · seed ${seedLabel(run.seed)}`), cards, close);
  scene().appendChild(overlay);
  return overlay;
}
