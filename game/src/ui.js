// The screens between fights: the title, the card reward, the campfire, an
// omen, a cache, and the two ways a run ends. Each one is a full overlay so
// the board behind it keeps its last frame.

import { rollRewardCards, CARDS } from './cards.js';
import { cardNode } from './render.js';
import { seedLabel } from './state.js';

const scene = () => document.getElementById('scene');

function el(tag, className = '', html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

function overlay(children) {
  const box = el('div', 'overlay');
  for (const child of children) box.appendChild(child);
  scene().appendChild(box);
  return box;
}

function button(label, onClick, className = 'primary') {
  const node = el('button', className, label);
  node.addEventListener('click', onClick);
  return node;
}

export function showTitle(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:18px';
  box.append(
    el('h1', '', 'LUMENFALL'),
    el('h2', '', 'a roguelike deckbuilder in eleven rooms'),
    el('p', '', 'The lighthouse went dark a hundred years ago. You carry the last lamp down its stair, '
      + 'spending spark to cut through what the dark left behind. Draw five, spend three, read the intent, '
      + 'and climb back into the light.'),
  );
  const row = el('div', 'row');
  row.append(
    button('Begin the descent', () => actions.begin(run.seed)),
    button('New seed', () => actions.reseed(), 'ghost-btn'),
  );
  box.append(el('div', 'divider'), row,
    el('div', 'stats', `<div><b>${run.deck.length}</b>cards</div><div><b>${run.maxHp}</b>hp</div><div><b>${seedLabel(run.seed)}</b>seed</div>`));
  overlay([box]);
}

export function showReward(run, actions, cards) {
  const offered = cards || rollRewardCards(run.rng);
  const row = el('div', 'row');
  for (const id of offered) {
    const node = cardNode({ id, upgraded: false }, { className: 'reward-card' });
    node.addEventListener('click', () => actions.take(id));
    row.appendChild(node);
  }
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:20px';
  box.append(el('h1', '', 'SPOILS'), el('h2', '', `the room yields · ${run.gold} gold in the purse`), row,
    button('Skip and climb', () => actions.skip(), 'ghost-btn'));
  overlay([box]);
}

export function showRest(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:18px';
  box.append(el('h1', '', 'CAMPFIRE'),
    el('h2', '', 'a little oil, a little nerve'),
    el('p', '', `The flame is low. You have ${run.hp} of ${run.maxHp} hp and ${run.deck.length} cards in the deck.`));
  const row = el('div', 'row');
  row.append(
    button(`Rest — heal 22`, () => actions.rest()),
    button('Sharpen — upgrade a card', () => actions.sharpen(), 'ghost-btn'),
  );
  box.append(row);
  overlay([box]);
}

export function showEvent(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:18px';
  box.append(el('h1', '', 'OMEN'),
    el('p', '', 'A voice in the stairwell offers a bargain: it will take five of your blood for a card '
      + 'the dark has been keeping warm.'),
  );
  const row = el('div', 'row');
  row.append(button('Take the card', () => actions.accept()), button('Refuse and climb', () => actions.refuse(), 'ghost-btn'));
  box.append(row);
  overlay([box]);
}

export function showTreasure(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:18px';
  box.append(el('h1', '', 'CACHE'), el('p', '', 'A tin box wedged under a step: gold, and one card wrapped in oilcloth.'));
  box.append(button('Open it', () => actions.open()));
  overlay([box]);
}

export function showVictory(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:16px';
  box.append(el('h1', '', 'A LAMP IS LIT'),
    el('p', '', 'The Long Dark folds back into the stairwell and the tower answers with light. '
      + 'You climbed it with a hand of cards and a wick.'),
    el('div', 'stats', `<div><b>${run.stats.rooms}</b>rooms</div><div><b>${run.stats.turns}</b>turns</div>`
      + `<div><b>${run.stats.cardsPlayed}</b>cards played</div><div><b>${run.deck.length}</b>in the deck</div>`),
    button('Walk it again', () => actions.restart()));
  overlay([box]);
}

export function showDefeat(run, actions) {
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:16px';
  box.append(el('h1', '', 'THE LAMP GOES OUT'),
    el('p', '', 'The dark takes the stair back. Every copy of this seed starts the same way, so the next keeper knows the road.'),
    el('div', 'stats', `<div><b>${run.stats.rooms}</b>rooms</div><div><b>${run.stats.turns}</b>turns</div>`
      + `<div><b>${run.stats.damageDealt}</b>damage dealt</div><div><b>${seedLabel(run.seed)}</b>seed</div>`),
    button('Try again', () => actions.restart()));
  overlay([box]);
}

export function showSharpen(run, actions, onDone) {
  const cards = el('div', 'row');
  cards.style.cssText = 'flex-wrap:wrap;justify-content:center;max-width:1000px;gap:10px';
  run.deck.forEach((card, index) => {
    if (card.upgraded) return;
    const node = cardNode(card, { className: 'reward-card' });
    node.addEventListener('click', () => { actions.upgrade(index); onDone(); });
    cards.appendChild(node);
  });
  const box = el('div', '');
  box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:16px';
  box.append(el('h1', '', 'SHARPEN'), el('h2', '', 'pick one card to carry a harder edge'), cards);
  overlay([box]);
}

export function cardGlyph(id) {
  return CARDS[id].glyph;
}
