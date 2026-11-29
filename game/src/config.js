// Emberfist — Duel at Dusk. Shared constants: stage geometry, fighter
// definitions and the move tables that make the match-up learnable.
// Every number here is a design decision: jab is fast and short, kick is
// slow and long, each special is unique to its fighter.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 620;
export const GRAVITY = 0.8;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MIN_X = 80;
export const MAX_X = 1200;

// A move: startup / active / recovery in frames (60fps), reach in px,
// damage, stun on hit / on block, pushback, hit-stop frames, screen shake.
export const FIGHTERS = {
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'Crane of the Dusk Wind',
    color: '#2fd4c4',
    dark: '#0e7d74',
    accent: '#ffe066',
    skin: '#f2c79b',
    height: 192,
    width: 44,
    speed: 5.4,
    jumpVel: -14,
    // Tall and lanky: long limbs, quick feet, lighter hits.
    moves: {
      jab:    { startup: 5,  active: 3, recovery: 9,  range: 82,  damage: 5,  hitstun: 11, blockstun: 7,  pushback: 3, hitStop: 3, shake: 0, air: true },
      kick:   { startup: 11, active: 4, recovery: 16, range: 122, damage: 9,  hitstun: 15, blockstun: 10, pushback: 7, hitStop: 5, shake: 3, air: true },
      special:{ startup: 14, active: 6, recovery: 22, range: 158, damage: 15, hitstun: 21, blockstun: 14, pushback: 12, hitStop: 8, shake: 6, air: false, name: 'GALE RUSH', dash: 11 },
    },
  },
  bison: {
    id: 'bison',
    name: 'BISON',
    title: 'Ox of the Broken Roof',
    color: '#f08a2e',
    dark: '#9c4a12',
    accent: '#ffd166',
    skin: '#e8b48a',
    height: 152,
    width: 74,
    speed: 3.6,
    jumpVel: -12.5,
    // Short and wide: slow feet, heavy hands, a low shockwave special.
    moves: {
      jab:    { startup: 7,  active: 3, recovery: 11, range: 74,  damage: 7,  hitstun: 12, blockstun: 8,  pushback: 4, hitStop: 4, shake: 2, air: true },
      kick:   { startup: 14, active: 5, recovery: 20, range: 108, damage: 12, hitstun: 17, blockstun: 12, pushback: 9, hitStop: 6, shake: 5, air: true },
      special:{ startup: 18, active: 5, recovery: 26, range: 70,  damage: 13, hitstun: 19, blockstun: 13, pushback: 10, hitStop: 8, shake: 7, air: false, name: 'QUAKE SLAM', wave: true },
    },
  },
};

export const STAGE = {
  name: 'ROOFTOP AT DUSK',
  skyTop: '#2b1e4d',
  skyMid: '#7a3b6e',
  skyLow: '#e8703a',
  sun: '#ffd166',
  far: '#4a2d5e',
  near: '#33204a',
  roof: '#5d4030',
  roofTop: '#8a5a3b',
  tile: '#6e4a35',
  lantern: '#ff5a4e',
};
