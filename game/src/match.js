// Emberfist — the match. Owns the two fighters, the round flow
// (intro -> fight -> KO slow-mo -> next round -> winner), the timer,
// hit-stop, screen shake, hit sparks and Bison's travelling shockwave.
// Pure logic: no DOM, no canvas — render.js draws what this holds.

import { FLOOR_Y, ROUND_TIME, ROUNDS_TO_WIN, VIEW_W } from './config.js';
import { Fighter } from './fighter.js';

export class Match {
  constructor(def1, def2, sounds) {
    this.sounds = sounds;
    this.p1 = new Fighter(def1, 420, 1);
    this.p2 = new Fighter(def2, 860, -1);
    this.round = 1;
    this.phase = 'intro';
    this.phaseFrame = 0;
    this.timer = ROUND_TIME;
    this.timerFrame = 0;
    this.winner = null;
    this.roundWinner = null;
    this.hitStop = 0;
    this.shake = 0;
    this.effects = [];
    this.waves = [];
    this.frozen = false;
    this.waveSpawned = false;
  }
  startRound(n) {
    this.round = n;
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.phase = 'intro';
    this.phaseFrame = 0;
    this.timer = ROUND_TIME;
    this.timerFrame = 0;
    this.winner = null;
    this.roundWinner = null;
    this.hitStop = 0;
    this.shake = 0;
    this.effects = [];
    this.waves = [];
    this.waveSpawned = false;
  }
  spark(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      this.effects.push({
        type: 'spark', x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1,
        life: 14 + Math.floor(Math.random() * 10), maxLife: 24,
        color, size: 2 + Math.random() * 3,
      });
    }
  }
  ring(x, y, color) {
    this.effects.push({ type: 'ring', x, y, life: 18, maxLife: 18, color, size: 6 });
  }
  // One frame of the match. Inputs are per-player {left,right,jumpPressed,
  // block,jabPressed,kickPressed,specialPressed} (or null to stand still).
  update(inp1, inp2) {
    if (this.frozen) return;
    this.phaseFrame++;
    if (this.shake > 0) this.shake *= 0.86;
    for (const e of this.effects) {
      e.x += e.vx; e.y += e.vy; e.vy += 0.25; e.life--;
    }
    this.effects = this.effects.filter((e) => e.life > 0);
    if (this.hitStop > 0) { this.hitStop--; return; }
    if (this.phase === 'intro') {
      if (this.phaseFrame === 1) this.sounds.round();
      if (this.phaseFrame >= 100) { this.phase = 'fight'; this.phaseFrame = 0; }
      return;
    }
    if (this.phase === 'roundEnd') {
      this.p1.update({ left: false, right: false, jumpPressed: false, block: false, jabPressed: false, kickPressed: false, specialPressed: false }, this.p2);
      this.p2.update({ left: false, right: false, jumpPressed: false, block: false, jabPressed: false, kickPressed: false, specialPressed: false }, this.p1);
      if (this.phaseFrame >= 150) {
        if (this.winner && this.winner.wins >= ROUNDS_TO_WIN) {
          this.phase = 'matchEnd';
          this.phaseFrame = 0;
          this.sounds.win();
        } else {
          this.startRound(this.roundWinner === null ? this.round : this.round + 1);
        }
      }
      return;
    }
    if (this.phase === 'matchEnd') return;
    // --- fight phase ---
    this.timerFrame++;
    if (this.timerFrame >= 60) {
      this.timerFrame = 0;
      this.timer--;
      if (this.timer <= 0) { this.endRoundByTimeout(); return; }
    }
    this.p1.update(inp1, this.p2);
    this.p2.update(inp2, this.p1);
    this.checkHits(this.p1, this.p2);
    this.checkHits(this.p2, this.p1);
    this.updateWaves();
    // A KO ends the round.
    for (const [loser, victor] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (loser.state === 'ko' && this.phase === 'fight') {
        this.endRound(victor);
        return;
      }
    }
  }
  checkHits(attacker, defender) {
    // Bison's Quake Slam spawns its shockwave once, at the first active frame.
    if (attacker.state === 'attack' && attacker.move === 'special' && attacker.def.moves.special.wave && !this.waveSpawned) {
      const m = attacker.def.moves.special;
      if (attacker.stateFrame >= m.startup) {
        this.waveSpawned = true;
        const front = attacker.x + attacker.facing * (attacker.width / 2 + 10);
        this.waves.push({
          x: front, y: FLOOR_Y - 22, vx: attacker.facing * 7.5,
          owner: attacker, def: m, travelled: 0, maxTravel: 300,
        });
        this.sounds.slam();
        this.shake = Math.max(this.shake, 6);
        this.ring(front, FLOOR_Y - 10, '#ffd166');
      }
    }
    const box = attacker.attackBox();
    if (!box || attacker.hasHit) return;
    const hb = defender.hurtbox();
    const overlap = box.x1 < hb.x2 && box.x2 > hb.x1 && box.y1 < hb.y2 && box.y2 > hb.y1;
    if (!overlap) return;
    attacker.hasHit = true;
    const contactX = attacker.facing > 0 ? Math.min(box.x2, hb.x2) : Math.max(box.x1, hb.x1);
    const contactY = (box.y1 + box.y2) / 2;
    const result = defender.takeHit(box.def, attacker.x);
    if (result === 'block') {
      this.spark(contactX, contactY, '#9fd8ff', 8, 4);
      this.hitStop = 2;
      this.sounds.block();
      attacker.meter = Math.min(100, attacker.meter + 5);
    } else {
      this.spark(contactX, contactY, '#ffcf3f', 14, 7);
      this.spark(contactX, contactY, '#ff7a2e', 8, 5);
      this.hitStop = box.def.hitStop;
      this.shake = Math.max(this.shake, box.def.shake);
      attacker.meter = Math.min(100, attacker.meter + 30);
      if (box.move === 'jab') this.sounds.jab();
      else if (box.move === 'kick') this.sounds.kick();
      else this.sounds.special();
    }
  }
  updateWaves() {
    for (const w of this.waves) {
      w.x += w.vx;
      w.travelled += Math.abs(w.vx);
      if (Math.random() < 0.5) {
        this.effects.push({
          type: 'dust', x: w.x - w.vx, y: FLOOR_Y - 4,
          vx: (Math.random() - 0.5) * 2, vy: -1 - Math.random() * 2,
          life: 16, maxLife: 16, color: '#c9a06a', size: 3 + Math.random() * 3,
        });
      }
      const target = w.owner === this.p1 ? this.p2 : this.p1;
      const hb = target.hurtbox();
      // The wave runs along the floor: jump over it, or block it.
      const low = { x1: w.x - 26, x2: w.x + 26, y1: FLOOR_Y - 42, y2: FLOOR_Y };
      const overlap = low.x1 < hb.x2 && low.x2 > hb.x1 && low.y1 < hb.y2 && low.y2 > hb.y1;
      if (overlap && target.state !== 'ko') {
        const result = target.takeHit(w.def, w.x);
        this.spark(w.x, FLOOR_Y - 30, result === 'block' ? '#9fd8ff' : '#ffcf3f', 12, 6);
        this.hitStop = result === 'block' ? 2 : w.def.hitStop;
        this.shake = Math.max(this.shake, 4);
        if (result === 'block') this.sounds.block();
        else this.sounds.kick();
        w.travelled = w.maxTravel;
      }
    }
    this.waves = this.waves.filter((w) => w.travelled < w.maxTravel && w.x > 0 && w.x < VIEW_W);
    // A new special can spawn a new wave once the old one is gone.
    if (this.waves.length === 0) this.waveSpawned = false;
  }
  endRound(victor) {
    this.roundWinner = victor;
    this.winner = victor;
    victor.wins++;
    victor.state = 'win';
    victor.stateFrame = 0;
    this.phase = 'roundEnd';
    this.phaseFrame = 0;
    this.hitStop = 0;
    this.shake = 12;
    this.sounds.ko();
    this.ring(victor.x, victor.y - victor.height / 2, '#ffd166');
  }
  endRoundByTimeout() {
    if (this.p1.health === this.p2.health) {
      // A draw replays the round with no winner.
      this.roundWinner = null;
      this.winner = null;
      this.phase = 'roundEnd';
      this.phaseFrame = 0;
      this.sounds.ko();
    } else {
      this.endRound(this.p1.health > this.p2.health ? this.p1 : this.p2);
    }
  }
}
