// Boot and the scene router: title, map, combat and the rooms between them.
// URL parameters stage a deterministic scene for screenshots (?scene=combat)
// or run the scripted self-test (?selftest=1).

import { newRun, seedLabel, randomSeed, addCard, heal, hurt } from './state.js';
import { CARDS } from './cards.js';
import { Combat } from './combat.js';
import { rollEncounter, spawnEnemy, readIntent } from './enemies.js';
import { advanceTo, nodeById, onwardFrom } from './map.js';
import { mountCombat, mountMap, mountDeck, floatAt } from './render.js';
import * as ui from './ui.js';
import { sfx } from './audio.js';

const sceneRoot = () => document.getElementById('scene');
const params = new URLSearchParams(location.search);
const FIXED_SEED = 0x5eed1a;

let run = null;
let combat = null;
let board = null;
let overlayOpen = false;

/* ------------------------------------------------------------- top bar */

function syncHeader() {
  if (!run) return;
  const pct = Math.max(0, Math.round((run.hp / run.maxHp) * 100));
  document.getElementById('hp-fill').style.width = `${pct}%`;
  document.getElementById('hp-num').textContent = `${run.hp}/${run.maxHp}`;
  document.getElementById('gold-num').textContent = String(run.gold);
  document.getElementById('floor-num').textContent = String(run.floor);
  document.getElementById('seed-chip').innerHTML = `SEED <b>${seedLabel(run.seed)}</b>`;
  document.getElementById('deck-num').textContent = String(run.deck.length);
}

/* ---------------------------------------------------------------- scenes */

function clearScene() {
  sceneRoot().innerHTML = '';
  overlayOpen = false;
}

function showTitle() {
  clearScene();
  run = newRun(FIXED_SEED);
  syncHeader();
  ui.showTitle(run, {
    begin: (seed) => startRun(seed),
    reseed: () => startRun(randomSeed()),
  });
}

function startRun(seed) {
  run = newRun(seed);
  syncHeader();
  showMap();
}

function showMap() {
  clearScene();
  syncHeader();
  mountMap(run, { enter: (id) => enterRoom(id) });
}

function enterRoom(id) {
  const node = advanceTo(run.map, id);
  run.floor = node.row + 1;
  syncHeader();
  if (node.type === 'rest') return openRest();
  if (node.type === 'event') return openEvent();
  if (node.type === 'treasure') return openTreasure();
  return startCombat(node);
}

/* --------------------------------------------------------------- combat */

function startCombat(node) {
  clearScene();
  const tier = node.type === 'elite' || node.type === 'boss' ? node.type : 'normal';
  const enemies = rollEncounter(run.rng, tier, run.floor);
  combat = new Combat(run, enemies, onCombatEvent);
  run.stats.rooms += 1;
  board = mountCombat(combat, run, {
    select: (i) => selectCard(i),
    play: (i) => playCard(i, 0),
    target: (i) => targetEnemy(i),
    endTurn: () => endTurn(),
  });
  syncHeader();
  announce('YOUR TURN');
}

function onCombatEvent(type, payload) {
  if (type === 'damage' || type === 'playerHit') {
    const anchor = payload.target && payload.target.maxHp
      ? board.anchorFor({ target: payload.target })
      : board.view.enemyEls.length > 0 ? board.anchorFor({ target: combat.player }) : null;
    if (anchor && payload.amount > 0) {
      floatAt(anchor.x, anchor.y, `-${payload.amount}`, '');
    } else if (anchor && payload.absorbed > 0) {
      floatAt(anchor.x, anchor.y, 'blocked', 'block');
    }
    sfx.hit();
    if (type === 'playerHit') shake();
  } else if (type === 'block') {
    sfx.block();
  } else if (type === 'heal') {
    if (payload.amount > 0) {
      const anchor = board.anchorFor({ target: combat.player });
      floatAt(anchor.x, anchor.y, `+${payload.amount}`, 'heal');
    }
    sfx.heal();
  } else if (type === 'selfHurt') {
    const anchor = board.anchorFor({ target: combat.player });
    floatAt(anchor.x, anchor.y, `-${payload.amount}`, '');
    sfx.hit();
  } else if (type === 'status') {
    sfx.click();
  } else if (type === 'victory') {
    sfx.win();
  } else if (type === 'defeat') {
    sfx.lose();
  }
}

function shake() {
  const node = document.querySelector('.board');
  if (!node) return;
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}

function announce(text) {
  const banner = document.createElement('div');
  banner.className = 'banner';
  banner.textContent = text;
  document.querySelector('.board').appendChild(banner);
  requestAnimationFrame(() => banner.classList.add('show'));
  setTimeout(() => banner.remove(), 1200);
}

function selectCard(index) {
  if (!combat || combat.finished) return;
  const card = combat.hand[index];
  if (!card) return;
  if (combat.selected === index) {
    playCard(index, 0);
    return;
  }
  combat.selected = index;
  sfx.card();
  board.refresh();
}

function playCard(index, targetIndex) {
  if (!combat || combat.finished) return;
  const card = combat.hand[index];
  if (!card) return;
  const def = CARDS[card.id];
  if (def.kind !== 'attack') targetIndex = 0;
  if (combat.playCard(index, targetIndex)) {
    sfx.card();
    run.stats.turns = combat.turn;
    board.refresh();
    syncHeader();
    if (combat.finished === 'victory') return winRoom();
    if (combat.finished === 'defeat') return loseRun();
  }
}

function targetEnemy(index) {
  if (!combat || combat.finished) return;
  if (combat.selected < 0) return;
  playCard(combat.selected, index);
}

function endTurn() {
  if (!combat || combat.finished) return;
  sfx.click();
  combat.endTurn();
  run.stats.turns = combat.turn;
  board.refresh();
  syncHeader();
  if (combat.finished === 'defeat') loseRun();
  else if (combat.finished) winRoom();
}

/* --------------------------------------------------------------- rewards */

function winRoom() {
  const wasBoss = run.map.nodes.find((n) => n.id === run.map.currentId).type === 'boss';
  board.refresh();
  setTimeout(() => {
    if (wasBoss) {
      run.won = true;
      clearScene();
      ui.showVictory(run, { restart: () => showTitle() });
      return;
    }
    run.gold += 12 + Math.floor(run.rng() * 10);
    syncHeader();
    overlayOpen = true;
    ui.showReward(run, {
      take: (id) => { addCard(run, id); closeReward(); },
      skip: () => closeReward(),
    });
  }, 420);
}

function closeReward() {
  if (overlayOpen) {
    overlayOpen = false;
    const overlays = sceneRoot().querySelectorAll('.overlay');
    overlays.forEach((o) => o.remove());
  }
  showMap();
}

function loseRun() {
  board.refresh();
  setTimeout(() => {
    clearScene();
    ui.showDefeat(run, { restart: () => showTitle() });
  }, 420);
}

/* ----------------------------------------------------- non-combat rooms */

function openRest() {
  overlayOpen = true;
  ui.showRest(run, {
    rest: () => { heal(run, 22); syncHeader(); closeOverlay(); showMap(); },
    sharpen: () => {
      ui.showSharpen(run, {
        upgrade: (index) => { run.deck[index].upgraded = true; },
      }, () => { closeOverlay(); showMap(); });
    },
  });
}

function openEvent() {
  overlayOpen = true;
  ui.showEvent(run, {
    accept: () => { hurt(run, 5); addCard(run, 'last_light'); syncHeader(); closeOverlay(); showMap(); },
    refuse: () => { run.gold += 15; syncHeader(); closeOverlay(); showMap(); },
  });
}

function openTreasure() {
  overlayOpen = true;
  ui.showTreasure(run, {
    open: () => {
      run.gold += 25;
      addCard(run, 'ember_cache');
      syncHeader();
      closeOverlay();
      showMap();
    },
  });
}

function closeOverlay() {
  overlayOpen = false;
  sceneRoot().querySelectorAll('.overlay').forEach((o) => o.remove());
}

/* ------------------------------------------------------ staged screens */

function stageCombat(mode) {
  run = newRun(FIXED_SEED);
  run.floor = mode === 'boss' ? 11 : 5;
  let enemies;
  if (mode === 'boss') {
    enemies = rollEncounter(run.rng, 'boss', 11);
  } else {
    enemies = [spawnEnemy('soot_hound', run.rng), spawnEnemy('wick_moth', run.rng)];
  }
  if (mode === 'boss') {
    run.deck = [
      { id: 'fifth_hour', upgraded: false }, { id: 'lantern_slam', upgraded: false },
      { id: 'brand_mark', upgraded: false }, { id: 'ash_guard', upgraded: false },
      { id: 'steady_hands', upgraded: false }, { id: 'split_flame', upgraded: true },
      { id: 'quick_step', upgraded: false }, { id: 'grave_wick', upgraded: false },
      { id: 'split_flame', upgraded: true }, { id: 'cold_draft', upgraded: false },
    ];
  }
  combat = new Combat(run, enemies, onCombatEvent);
  combat.hand = mode === 'boss'
    ? [{ id: 'fifth_hour', uid: 1 }, { id: 'lantern_slam', uid: 2 }, { id: 'brand_mark', uid: 3 }, { id: 'ash_guard', uid: 4 }, { id: 'split_flame', upgraded: true, uid: 5 }]
    : [{ id: 'lantern_slam', uid: 1 }, { id: 'brand_mark', uid: 2 }, { id: 'ash_guard', uid: 3 }, { id: 'steady_hands', uid: 4 }, { id: 'chain_of_sparks', uid: 5 }];
  combat.drawPile = Array.from({ length: mode === 'boss' ? 2 : 4 }, (_, i) => ({ id: 'wick_jab', uid: 200 + i }));
  combat.discard = Array.from({ length: 5 }, (_, i) => ({ id: 'wick_jab', uid: 100 + i }));
  combat.energy = 3;
  if (mode === 'boss') {
    combat.player.hp = 41;
    combat.player.strength = 2;
    combat.player.wax = 3;
    enemies[0].hp = 118;
    enemies[0].block = 8;
    enemies[0].intent = readIntent('attack18', enemies[0]);
    combat.turn = 6;
  } else {
    combat.player.hp = 54;
    combat.player.block = 5;
    combat.player.kindle = 1;
    enemies[0].hp = Math.max(8, enemies[0].maxHp - 11);
    enemies[0].intent = readIntent('attack9', enemies[0]);
    enemies[1].hp = Math.max(6, enemies[1].maxHp - 7);
    enemies[1].intent = readIntent('debuff_weak1', enemies[1]);
    combat.turn = 3;
  }
  run.hp = combat.player.hp;
  clearScene();
  board = mountCombat(combat, run, {
    select: (i) => selectCard(i),
    play: (i) => playCard(i, 0),
    target: (i) => targetEnemy(i),
    endTurn: () => endTurn(),
  });
  combat.selected = 0;
  board.refresh();
  syncHeader();
}

function stageMap() {
  run = newRun(FIXED_SEED);
  const rowIds = run.map.rows[6];
  const landingId = rowIds.length > 1 ? rowIds[1] : rowIds[0];
  const landing = advanceTo(run.map, landingId);
  run.floor = landing.row + 1;
  run.gold = 96;
  run.hp = 61;
  syncHeader();
  clearScene();
  mountMap(run, { enter: (id) => enterRoom(id) });
}

function stageReward() {
  stageCombat('combat');
  run.gold = 78;
  syncHeader();
  overlayOpen = true;
  ui.showReward(run, { take: () => closeReward(), skip: () => closeReward() },
    ['hearthstone', 'oath_lamp', 'flare_sweep']);
}

function stageVictory() {
  run = newRun(FIXED_SEED);
  run.stats = { rooms: 11, turns: 47, cardsPlayed: 58, damageDealt: 412, elites: 2 };
  run.deck = Array.from({ length: 24 }, (_, i) => ({ id: 'wick_jab', upgraded: i % 4 === 0 }));
  run.hp = 23;
  clearScene();
  ui.showVictory(run, { restart: () => showTitle() });
  syncHeader();
}

/* ----------------------------------------------------------- self test */

function selfTest() {
  const report = [];
  run = newRun(FIXED_SEED);
  let rooms = 0;
  let turns = 0;
  let guard = 0;
  while (!run.over && !run.won && guard < 400) {
    guard += 1;
    const next = onwardFrom(run.map, run.map.currentId);
    if (next.length === 0) break;
    const node = advanceTo(run.map, next[0].id);
    rooms += 1;
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const tier = node.type === 'boss' || node.type === 'elite' ? node.type : 'normal';
      const enemies = rollEncounter(run.rng, tier, rooms);
      const fight = newCombat(run, enemies);
      let rounds = 0;
      while (!fight.finished && rounds < 60) {
        rounds += 1;
        turns += 1;
        for (let i = fight.hand.length - 1; i >= 0; i -= 1) {
          if (fight.canPlay(i)) fight.playCard(i, 0);
        }
        if (fight.finished) break;
        fight.endTurn();
      }
      if (fight.finished === 'defeat') { run.over = true; break; }
      if (node.type === 'boss') { run.won = true; break; }
      run.gold += 20;
    } else if (node.type === 'rest') {
      heal(run, 22);
    } else if (node.type === 'treasure') {
      run.gold += 25;
      addCard(run, 'ember_cache');
    } else if (node.type === 'event') {
      hurt(run, 5);
      addCard(run, 'last_light');
    }
  }
  report.push(`rooms=${rooms}`, `turns=${turns}`, `won=${run.won}`, `hp=${run.hp}`, `deck=${run.deck.length}`);
  const status = document.getElementById('status') || (() => {
    const p = document.createElement('p');
    p.id = 'status';
    p.style.cssText = 'position:fixed;left:8px;bottom:8px;font-size:11px;color:#6be4a2';
    document.body.appendChild(p);
    return p;
  })();
  status.textContent = `SELFTEST OK ${run.won ? 'victory' : 'run'} ${report.join(' ')}`;
  return status.textContent;
}

function newCombat(runState, enemies) {
  return new Combat(runState, enemies, () => {});
}

/* ---------------------------------------------------------------- input */

document.addEventListener('keydown', (event) => {
  if (!combat || combat.finished) return;
  if (event.key >= '1' && event.key <= '5') {
    playCard(Number(event.key) - 1, 0);
  } else if (event.key.toLowerCase() === 'e' || event.key === ' ') {
    event.preventDefault();
    endTurn();
  }
});

document.getElementById('deck-btn').addEventListener('click', () => {
  mountDeck(run, { close: () => sceneRoot().querySelectorAll('.overlay').forEach((o) => o.remove()) });
});

/* ----------------------------------------------------------------- boot */

window.addEventListener('error', (event) => {
  let box = document.getElementById('status');
  if (!box) {
    box = document.createElement('div');
    box.id = 'status';
    document.body.appendChild(box);
  }
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;color:#ff8f8a;font:12px monospace';
  box.textContent = `ERROR ${event.message} @ ${event.filename}:${event.lineno}`;
});

function boot() {
  const mode = params.get('scene');
  if (params.get('selftest') === '1') {
    selfTest();
    return;
  }
  if (mode === 'combat' || mode === 'boss') return stageCombat(mode);
  if (mode === 'map') return stageMap();
  if (mode === 'reward') return stageReward();
  if (mode === 'victory') return stageVictory();
  showTitle();
}

boot();