// Emberfist — the fighter. A frame-based state machine: idle, walk, jump,
// block, attack (startup / active / recovery), hitstun, blockstun, KO.
// Moves come from the fighter's table in config.js, so the two fighters
// really do feel different: reach, speed and recovery are all data.

import { FLOOR_Y, GRAVITY, MIN_X, MAX_X } from './config.js';

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.name = def.name;
    this.reset(x, facing);
    this.wins = 0;
    this.meter = 0;
  }
  reset(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = 100;
    this.state = 'idle';
    this.stateFrame = 0;
    this.move = null;
    this.hasHit = false;
    this.walkCycle = 0;
    this.koFrame = 0;
  }
  get grounded() { return this.y >= FLOOR_Y; }
  get height() { return this.def.height; }
  get width() { return this.def.width; }

  hurtbox() {
    const h = this.state === 'ko' ? 40 : this.height;
    const y2 = this.y;
    const y1 = this.y - h;
    return { x1: this.x - this.width / 2, x2: this.x + this.width / 2, y1, y2 };
  }
  // The active attack box, or null when no attack is in its active frames.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const m = this.def.moves[this.move];
    const f = this.stateFrame;
    if (f < m.startup || f >= m.startup + m.active) return null;
    const front = this.x + this.facing * (this.width / 2);
    const x1 = this.facing > 0 ? front : front - m.range;
    const x2 = this.facing > 0 ? front + m.range : front;
    const midY = this.y - this.height * (this.move === 'kick' ? 0.45 : 0.62);
    return { x1, x2, y1: midY - 26, y2: midY + 26, move: this.move, def: m };
  }
  startMove(id) {
    this.move = id;
    this.state = 'attack';
    this.stateFrame = 0;
    this.hasHit = false;
    if (id === 'special') this.meter = 0;
  }
  // Returns 'hit' or 'block'. The match applies hit-stop, sparks and sound.
  takeHit(moveDef, attackerX) {
    if (this.state === 'ko') return 'hit';
    const dir = this.x >= attackerX ? 1 : -1;
    // A block only counts while the fighter is actively holding guard.
    if (this.state === 'block') {
      const chip = moveDef.damage <= 5 ? 1 : moveDef.damage <= 9 ? 2 : 3;
      this.health = Math.max(0, this.health - chip);
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.blockstun = moveDef.blockstun;
      this.vx = dir * moveDef.pushback * 0.6;
      this.meter = Math.min(100, this.meter + 8);
      return 'block';
    }
    this.health = Math.max(0, this.health - moveDef.damage);
    this.state = 'hitstun';
    this.stateFrame = 0;
    this.hitstun = moveDef.hitstun;
    this.vx = dir * moveDef.pushback;
    if (this.grounded) this.vy = 0;
    this.meter = Math.min(100, this.meter + 12);
    if (this.health <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
      this.koFrame = 0;
      this.vx = dir * 6;
    }
    return 'hit';
  }
  update(inp, opponent) {
    this.stateFrame++;
    const onGround = this.grounded;
    // Face the opponent whenever free to act.
    if ((this.state === 'idle' || this.state === 'walk' || this.state === 'block') && opponent) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    switch (this.state) {
      case 'ko': {
        this.koFrame++;
        this.x += this.vx;
        this.vx *= 0.85;
        break;
      }
      case 'win': break;
      case 'hitstun': {
        this.x += this.vx;
        this.vx *= 0.8;
        if (this.stateFrame >= this.hitstun) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      }
      case 'blockstun': {
        this.x += this.vx;
        this.vx *= 0.8;
        if (this.stateFrame >= this.blockstun) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      }
      case 'attack': {
        const m = this.def.moves[this.move];
        const total = m.startup + m.active + m.recovery;
        // Kestrel's Gale Rush lunges forward through its active frames.
        if (this.move === 'special' && m.dash && this.stateFrame >= m.startup && this.stateFrame < m.startup + m.active) {
          this.x += this.facing * m.dash;
        }
        if (this.stateFrame >= total) {
          this.state = onGround ? 'idle' : 'jump';
          this.stateFrame = 0;
          this.move = null;
        }
        break;
      }
      default: {
        // Idle / walk / jump / block: free to act.
        if (onGround && inp.block && this.state !== 'jump') {
          this.state = 'block';
        } else if (this.state === 'block' && !inp.block) {
          this.state = 'idle';
        }
        if (this.state !== 'block') {
          if (inp.left) { this.x -= this.def.speed; this.state = onGround ? 'walk' : this.state; this.walkCycle += 1; }
          else if (inp.right) { this.x += this.def.speed; this.state = onGround ? 'walk' : this.state; this.walkCycle += 1; }
          else if (onGround && this.state === 'walk') this.state = 'idle';
          if (inp.jumpPressed && onGround) {
            this.vy = this.def.jumpVel;
            this.state = 'jump';
            this.y += this.vy;
          }
          if (inp.jabPressed) this.startMove('jab');
          else if (inp.kickPressed) this.startMove('kick');
          else if (inp.specialPressed && this.meter >= 100) this.startMove('special');
        }
        break;
      }
    }
    // Gravity and floor.
    if (!this.grounded || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        if (this.state === 'jump') { this.state = 'idle'; this.stateFrame = 0; }
      }
    }
    // Keep fighters on the roof and apart from each other.
    this.x = Math.max(MIN_X, Math.min(MAX_X, this.x));
    if (opponent && this.state !== 'ko' && opponent.state !== 'ko') {
      const minGap = (this.width + opponent.width) * 0.42;
      const gap = opponent.x - this.x;
      if (Math.abs(gap) < minGap) {
        const push = (minGap - Math.abs(gap)) / 2;
        const dir = gap >= 0 ? 1 : -1;
        this.x -= dir * push;
        opponent.x += dir * push;
      }
    }
  }
}
