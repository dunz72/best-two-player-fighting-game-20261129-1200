// Emberfist — the CPU opponent. A readable, beatable brain: it walks into
// range, picks the move that fits the distance, blocks when it sees an
// attack coming, jumps the shockwave, and sometimes backs off when hurt.
// It re-decides every few frames, so its reactions feel human, not perfect.

export class CPUController {
  constructor() {
    this.plan = null;
    this.planUntil = 0;
    this.planStarted = 0;
  }
  decide(me, opponent, match, frame) {
    const empty = { left: false, right: false, jumpPressed: false, block: false, jabPressed: false, kickPressed: false, specialPressed: false };
    if (frame >= this.planUntil || !this.plan) {
      this.plan = this.choosePlan(me, opponent, match);
      this.planStarted = frame;
      this.planUntil = frame + (this.plan.hold ?? 10);
      // One-frame edges fire only on the frame the plan starts.
      return { ...empty, ...this.plan.input, [this.plan.edge ?? '']: true };
    }
    const held = { ...empty, ...this.plan.input };
    if (this.plan.edge) held[this.plan.edge] = false;
    return held;
  }
  choosePlan(me, opponent, match) {
    const dist = Math.abs(opponent.x - me.x);
    const toward = opponent.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const r = Math.random();
    // Jump the shockwave rolling at our feet.
    for (const w of match.waves) {
      if (w.owner !== me && Math.abs(w.x - me.x) < 190 && me.grounded) {
        return { input: { jumpPressed: false }, edge: 'jumpPressed', hold: 6 };
      }
    }
    // An attack is already flying at us: block it, sometimes.
    if (opponent.state === 'attack' && dist < 190 && r < 0.45) {
      return { input: { block: true }, hold: 14 + Math.floor(Math.random() * 10) };
    }
    // Hurt and cornered: back off and breathe.
    if (me.health < 30 && r < 0.25) {
      return { input: { [away]: true }, hold: 20 };
    }
    // In range: strike. The special fires the moment the meter is full.
    if (dist < 95) {
      if (me.meter >= 100 && r < 0.6) return { input: {}, edge: 'specialPressed', hold: 8 };
      if (r < 0.55) return { input: {}, edge: 'jabPressed', hold: 8 };
      if (r < 0.8) return { input: {}, edge: 'kickPressed', hold: 8 };
      return { input: { block: true }, hold: 12 };
    }
    if (dist < 150) {
      if (r < 0.5) return { input: {}, edge: 'kickPressed', hold: 8 };
      if (r < 0.7) return { input: { [toward]: true }, hold: 10 };
      return { input: {}, edge: 'jabPressed', hold: 8 };
    }
    // Out of range: close the gap, sometimes with a jump-in.
    if (r < 0.12 && me.grounded) {
      return { input: { [toward]: true }, edge: 'jumpPressed', hold: 26 };
    }
    return { input: { [toward]: true }, hold: 12 + Math.floor(Math.random() * 12) };
  }
}
