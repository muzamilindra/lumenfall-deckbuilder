// The turn loop: draw, spend Spark, resolve a card, then let the enemies act
// on the intents they showed. Combat owns damage and status maths so the cards
// only state what they do.

import { CARDS } from './cards.js';
import { shuffle } from './state.js';
import { nextIntent } from './enemies.js';

const HAND_SIZE = 5;
const BASE_ENERGY = 3;

export class Combat {
  constructor(run, enemies, onEvent = () => {}) {
    this.run = run;
    this.rng = run.rng;
    this.enemies = enemies;
    this.onEvent = onEvent;
    this.player = {
      hp: run.hp,
      maxHp: run.maxHp,
      block: 0,
      strength: 0,
      weak: 0,
      vulnerable: 0,
      wax: 0,
      kindle: 0,
      hearth: 0,
    };
    let uid = 0;
    this.drawPile = shuffle(this.rng, run.deck.map((c) => ({ ...c, uid: uid += 1 })));
    this.hand = [];
    this.discard = [];
    this.exhausted = [];
    this.energy = BASE_ENERGY;
    this.maxEnergy = BASE_ENERGY;
    this.turn = 1;
    this.attacksPlayed = 0;
    this.finished = null;
    this.selected = -1;
    this.startPlayerTurn(true);
  }

  emit(type, payload = {}) {
    this.onEvent(type, payload);
  }

  startPlayerTurn(first = false) {
    this.turn = first ? 1 : this.turn + 1;
    this.attacksPlayed = 0;
    if (!first) {
      this.player.block = 0;
      const bonus = this.player.kindle > 0 ? this.player.kindle : 0;
      this.player.kindle = 0;
      this.maxEnergy = BASE_ENERGY + bonus;
      this.energy = this.maxEnergy;
      if (this.player.hearth > 0) this.heal(this.player.hearth);
    }
    this.draw(first ? HAND_SIZE : HAND_SIZE);
    for (const enemy of this.enemies) {
      enemy.block = 0;
      enemy.intent = nextIntent(enemy, this.rng);
    }
    this.emit('turn', { turn: this.turn, side: 'player' });
  }

  draw(n) {
    for (let i = 0; i < n; i += 1) {
      if (this.hand.length >= 10) break;
      if (this.drawPile.length === 0) {
        if (this.discard.length === 0) break;
        this.drawPile = shuffle(this.rng, this.discard);
        this.discard = [];
        this.emit('reshuffle');
      }
      const card = this.drawPile.pop();
      this.hand.push(card);
    }
    this.emit('hand');
  }

  canPlay(index) {
    const card = this.hand[index];
    if (!card) return false;
    return CARDS[card.id].cost <= this.energy;
  }

  playCard(index, targetIndex = 0) {
    const card = this.hand[index];
    if (!card) return false;
    const def = CARDS[card.id];
    if (def.cost > this.energy) return false;
    const target = this.enemies[targetIndex] && this.enemies[targetIndex].hp > 0 ? this.enemies[targetIndex] : this.firstAlive();
    this.energy -= def.cost;
    this.hand.splice(index, 1);
    this.selected = -1;
    def.play(this, target);
    if (def.kind === 'attack') this.attacksPlayed += 1;
    this.run.stats.cardsPlayed += 1;
    this.emit('cardPlayed', { card, target });
    if (def.exhaust) this.exhausted.push(card);
    else this.discard.push(card);
    this.emit('hand');
    this.checkEnd();
    return true;
  }

  firstAlive() {
    return this.enemies.find((e) => e.hp > 0) || null;
  }

  hit(target, amount) {
    if (!target || target.hp <= 0) return 0;
    let damage = amount + this.player.strength;
    if (this.player.weak > 0) damage = Math.floor(damage * 0.75);
    if (target.vulnerable > 0) damage = Math.floor(damage * 1.5);
    damage = Math.max(0, damage);
    const absorbed = Math.min(target.block, damage);
    target.block -= absorbed;
    const through = damage - absorbed;
    target.hp = Math.max(0, target.hp - through);
    this.run.stats.damageDealt += through;
    this.emit('damage', { target, amount: through, absorbed });
    if (target.hp === 0) this.emit('enemyDown', { target });
    return through;
  }

  hitAll(amount) {
    for (const enemy of this.enemies) this.hit(enemy, amount);
  }

  block(amount) {
    this.player.block += amount;
    this.emit('block', { amount });
  }

  status(target, name, amount) {
    if (!target || target.hp <= 0) return;
    target[name] = (target[name] || 0) + amount;
    this.emit('status', { target, name, amount });
  }

  statusAll(name, amount) {
    for (const enemy of this.enemies) this.status(enemy, name, amount);
  }

  playerStatus(name, amount) {
    this.player[name] = (this.player[name] || 0) + amount;
    this.emit('status', { target: this.player, name, amount });
  }

  energy(n) {
    this.energy += n;
    this.emit('energy', { energy: this.energy });
  }

  heal(n) {
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + n);
    this.emit('heal', { amount: this.player.hp - before });
  }

  hurtSelf(n) {
    this.player.hp = Math.max(1, this.player.hp - n);
    this.emit('selfHurt', { amount: n });
  }

  endTurn() {
    if (this.finished) return;
    for (const card of this.hand) this.discard.push(card);
    this.hand = [];
    if (this.player.wax > 0) this.block(this.player.wax);
    this.enemyTurn();
  }

  enemyTurn() {
    this.emit('turn', { turn: this.turn, side: 'enemy' });
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const intent = enemy.intent;
      if (intent.block > 0) enemy.block += intent.block;
      if (intent.strength > 0) enemy.strength += intent.strength;
      for (const s of intent.statuses) this.playerStatus(s.status, s.amount);
      for (const hit of intent.hits) {
        for (let i = 0; i < hit.times; i += 1) this.enemyStrike(enemy, hit.amount);
      }
      if (enemy.weak > 0) enemy.weak -= 1;
      if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
      if (this.finished) return;
    }
    if (this.player.weak > 0) this.player.weak -= 1;
    if (this.player.vulnerable > 0) this.player.vulnerable -= 1;
    this.startPlayerTurn();
  }

  enemyStrike(enemy, amount) {
    let damage = amount + enemy.strength;
    if (enemy.weak > 0) damage = Math.floor(damage * 0.75);
    if (this.player.vulnerable > 0) damage = Math.floor(damage * 1.5);
    const absorbed = Math.min(this.player.block, damage);
    this.player.block -= absorbed;
    const through = damage - absorbed;
    this.player.hp = Math.max(0, this.player.hp - through);
    this.emit('playerHit', { enemy, amount: through, absorbed });
    if (this.player.hp === 0) {
      this.finished = 'defeat';
      this.run.hp = 0;
      this.run.over = true;
      this.emit('defeat');
    }
  }

  checkEnd() {
    if (this.finished) return;
    if (this.enemies.every((e) => e.hp <= 0)) {
      this.finished = 'victory';
      this.run.hp = this.player.hp;
      this.emit('victory');
    }
  }

  aliveEnemies() {
    return this.enemies.filter((e) => e.hp > 0);
  }
}
