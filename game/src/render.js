// Emberfist — everything the player sees. Canvas 2D, drawn fresh every
// frame: a rooftop at dusk with a parallax skyline and paper lanterns,
// two procedurally-drawn fighters (tall crane vs short ox, distinct in
// silhouette and colour), health bars, timer, round pips, hit sparks,
// shockwaves, and the menu / round / KO banners.

import { VIEW_W, VIEW_H, FLOOR_Y, STAGE } from './config.js';

// Deterministic speckles so the skyline windows never flicker.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261129);
const farBuildings = [];
for (let i = 0; i < 14; i++) farBuildings.push({ x: i * 100 + rand() * 40, w: 60 + rand() * 60, h: 120 + rand() * 160, win: rand() });
const nearBuildings = [];
for (let i = 0; i < 9; i++) nearBuildings.push({ x: i * 160 + rand() * 60, w: 90 + rand() * 70, h: 70 + rand() * 110 });
const clouds = [];
for (let i = 0; i < 6; i++) clouds.push({ x: rand() * 1280, y: 50 + rand() * 130, s: 0.7 + rand() * 0.8, v: 3 + rand() * 5 });
const lanterns = [];
for (let i = 0; i < 7; i++) lanterns.push({ x: 120 + i * 170, sway: rand() * 6.28 });

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Joint positions for a fighter in facing space (x+ is forward, y- is up).
// Returns every joint the renderer needs for the fighter's current state.
function posePoints(f, frame) {
  const h = f.height;
  const leg = h * 0.48;
  const torso = h * 0.34;
  const headR = h * 0.085;
  const t = frame;
  const P = {
    hip: [0, -leg], shoulder: [4, -leg - torso], head: [7, -leg - torso - headR * 1.5],
    footF: [16, 0], footB: [-16, 0], kneeF: [10, -leg * 0.5], kneeB: [-10, -leg * 0.5],
    handF: [26, -leg - torso * 0.55], handB: [12, -leg - torso * 0.5],
    elbowF: [18, -leg - torso * 0.75], elbowB: [6, -leg - torso * 0.7],
    lean: 0, crouch: 0,
  };
  switch (f.state) {
    case 'idle': {
      const bob = Math.sin(t * 0.09 + (f.name === 'KESTREL' ? 0 : 2)) * 2;
      P.hip[1] += bob; P.shoulder[1] += bob; P.head[1] += bob;
      P.handF = [24, -leg - torso * 0.55 + bob];
      P.handB = [10, -leg - torso * 0.45 + bob];
      break;
    }
    case 'walk': {
      const s = Math.sin(f.walkCycle * 0.32) * 18;
      P.footF = [s, -Math.max(0, Math.cos(f.walkCycle * 0.32)) * 7];
      P.footB = [-s, -Math.max(0, -Math.cos(f.walkCycle * 0.32)) * 7];
      P.kneeF = [s * 0.6, -leg * 0.55];
      P.kneeB = [-s * 0.6, -leg * 0.55];
      P.lean = 6;
      break;
    }
    case 'jump': {
      P.footF = [10, -34]; P.footB = [-12, -24];
      P.kneeF = [16, -leg * 0.6]; P.kneeB = [-4, -leg * 0.6];
      P.handF = [30, -leg - torso * 0.8]; P.handB = [-6, -leg - torso * 0.7];
      break;
    }
    case 'block': case 'blockstun': {
      P.crouch = 10;
      P.hip[1] += 10; P.shoulder[1] += 10; P.head[1] += 10;
      P.footF = [22, 0]; P.footB = [-20, 0];
      P.handF = [30, -leg - torso * 0.62 + 10]; P.handB = [24, -leg - torso * 0.42 + 10];
      P.elbowF = [16, -leg - torso * 0.8 + 10]; P.elbowB = [8, -leg - torso * 0.75 + 10];
      P.lean = f.state === 'blockstun' ? -8 : 2;
      break;
    }
    case 'attack': {
      const m = f.def.moves[f.move];
      const fr = f.stateFrame;
      const windup = Math.min(1, fr / Math.max(1, m.startup));
      if (f.move === 'jab') {
        P.handF = [26 + windup * 52, -leg - torso * 0.62];
        P.elbowF = [20 + windup * 26, -leg - torso * 0.7];
        P.lean = 4 + windup * 8;
      } else if (f.move === 'kick') {
        P.footF = [20 + windup * 82, -leg * 0.55];
        P.kneeF = [30 + windup * 40, -leg * 0.62];
        P.footB = [-18, 0]; P.kneeB = [-10, -leg * 0.5];
        P.lean = -8 - windup * 4;
        P.handF = [18, -leg - torso * 0.5]; P.handB = [-4, -leg - torso * 0.6];
      } else if (f.move === 'special' && f.def.id === 'kestrel') {
        P.lean = 10 + windup * 12;
        P.handF = [30 + windup * 46, -leg - torso * 0.7];
        P.handB = [24 + windup * 40, -leg - torso * 0.45];
        P.footF = [34, 0]; P.footB = [-30, 0];
        P.kneeF = [20, -leg * 0.5]; P.kneeB = [-18, -leg * 0.5];
      } else if (f.move === 'special') {
        // Bison's Quake Slam: arms rise, then crash down.
        if (fr < m.startup) {
          P.handF = [16, -leg - torso - headR * 2.6];
          P.handB = [-2, -leg - torso - headR * 2.4];
          P.crouch = -6;
        } else {
          P.crouch = 30;
          P.hip[1] += 30; P.shoulder[1] += 30; P.head[1] += 30;
          P.handF = [30, -leg * 0.35 + 30]; P.handB = [18, -leg * 0.3 + 30];
          P.footF = [26, 0]; P.footB = [-24, 0];
        }
      }
      break;
    }
    case 'hitstun': {
      P.lean = -16;
      P.head[0] -= 8;
      P.handF = [8, -leg - torso * 0.95]; P.handB = [-10, -leg - torso * 0.85];
      P.footF = [20, 0]; P.footB = [-14, 0];
      break;
    }
    case 'win': {
      const b = Math.abs(Math.sin(t * 0.12)) * 6;
      P.handF = [10, -leg - torso - headR * 2.6 - b];
      P.handB = [-8, -leg - torso - headR * 2.4 - b];
      P.lean = -4;
      break;
    }
    default: break;
  }
  return P;
}

function drawFighter(ctx, f, frame) {
  const F = f.facing;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    // Lying flat on the roof, head away from the winner.
    const dir = F;
    ctx.scale(dir, 1);
    const h = f.height;
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.ellipse(-h * 0.32, -12, h * 0.42, 13, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = f.def.color;
    ctx.beginPath();
    ctx.ellipse(-h * 0.32, -16, h * 0.42, 11, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = f.def.skin;
    ctx.beginPath();
    ctx.arc(-h * 0.78, -14, h * 0.085, 0, 7);
    ctx.fill();
    limb(ctx, -h * 0.05, -12, h * 0.28, -6, 9, f.def.dark);
    limb(ctx, -h * 0.05, -12, h * 0.3, -18, 9, f.def.dark);
    ctx.restore();
    return;
  }
  const P = posePoints(f, frame);
  const X = (p) => p[0] * F;
  const Y = (p) => p[1];
  const lean = P.lean * F;
  // Legs (dark trousers), then torso, arms, head.
  limb(ctx, X(P.hip), Y(P.hip), X(P.kneeF), Y(P.kneeF), f.width * 0.22, f.def.dark);
  limb(ctx, X(P.kneeF), Y(P.kneeF), X(P.footF), Y(P.footF), f.width * 0.2, f.def.dark);
  limb(ctx, X(P.hip), Y(P.hip), X(P.kneeB), Y(P.kneeB), f.width * 0.22, f.def.dark);
  limb(ctx, X(P.kneeB), Y(P.kneeB), X(P.footB), Y(P.footB), f.width * 0.2, f.def.dark);
  // Torso: a tapered gi, leaning with the pose.
  ctx.strokeStyle = f.def.color;
  ctx.lineWidth = f.width * 0.62;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(X(P.hip), Y(P.hip));
  ctx.lineTo(X(P.shoulder) + lean, Y(P.shoulder));
  ctx.stroke();
  // Belt.
  limb(ctx, X(P.hip) - f.width * 0.3, Y(P.hip), X(P.hip) + f.width * 0.3, Y(P.hip), 6, f.def.accent);
  // Arms (skin hands, gi sleeves).
  limb(ctx, X(P.shoulder) + lean, Y(P.shoulder), X(P.elbowF), Y(P.elbowF), f.width * 0.2, f.def.color);
  limb(ctx, X(P.elbowF), Y(P.elbowF), X(P.handF), Y(P.handF), f.width * 0.16, f.def.skin);
  limb(ctx, X(P.shoulder) + lean, Y(P.shoulder), X(P.elbowB), Y(P.elbowB), f.width * 0.2, f.def.color);
  limb(ctx, X(P.elbowB), Y(P.elbowB), X(P.handB), Y(P.handB), f.width * 0.16, f.def.skin);
  // Head.
  const hx = X(P.head) + lean;
  const hy = Y(P.head);
  const hr = f.height * 0.085;
  ctx.fillStyle = f.def.skin;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, 7);
  ctx.fill();
  if (f.def.id === 'kestrel') {
    // Headband with a trailing ribbon that flutters.
    ctx.fillStyle = f.def.accent;
    ctx.fillRect(hx - hr, hy - hr * 0.35, hr * 2, hr * 0.42);
    const wave = Math.sin(frame * 0.15) * 6;
    ctx.strokeStyle = f.def.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - hr * F, hy - hr * 0.1);
    ctx.quadraticCurveTo(hx - hr * 2.2 * F, hy + 6 + wave, hx - hr * 3.2 * F, hy + 2 - wave);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(hx + hr * 0.45 * F, hy - hr * 0.1, 2.2, 0, 7);
    ctx.fill();
  } else {
    // Horned helmet and beard.
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.2, hr * 1.02, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.9, hy - hr * 0.5);
    ctx.quadraticCurveTo(hx - hr * 1.7, hy - hr * 1.3, hx - hr * 1.1, hy - hr * 1.6);
    ctx.moveTo(hx + hr * 0.9, hy - hr * 0.5);
    ctx.quadraticCurveTo(hx + hr * 1.7, hy - hr * 1.3, hx + hr * 1.1, hy - hr * 1.6);
    ctx.stroke();
    ctx.fillStyle = f.def.dark;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.6, hy + hr * 0.4);
    ctx.lineTo(hx + hr * 0.6, hy + hr * 0.4);
    ctx.lineTo(hx + hr * 0.1 * F, hy + hr * 1.25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(hx + hr * 0.45 * F, hy - hr * 0.1, 2.2, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function drawStage(ctx, frame) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.55, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun, low and huge.
  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath(); ctx.arc(640, 470, 120, 0, 7); ctx.fill();
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath(); ctx.arc(640, 470, 62, 0, 7); ctx.fill();
  // Clouds drift.
  ctx.fillStyle = 'rgba(255, 190, 170, 0.5)';
  for (const c of clouds) {
    const cx = ((c.x + frame * c.v * 0.06) % 1500) - 110;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 52 * c.s, 15 * c.s, 0, 0, 7);
    ctx.ellipse(cx + 34 * c.s, c.y + 6, 32 * c.s, 11 * c.s, 0, 0, 7);
    ctx.fill();
  }
  // Far skyline.
  ctx.fillStyle = STAGE.far;
  for (const b of farBuildings) {
    ctx.fillRect(b.x, FLOOR_Y - b.h, b.w, b.h);
    if (b.win > 0.4) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.fillRect(b.x + 10, FLOOR_Y - b.h + 18, 8, 10);
      ctx.fillRect(b.x + b.w - 20, FLOOR_Y - b.h + 40, 8, 10);
      ctx.fillStyle = STAGE.far;
    }
  }
  // Near skyline.
  ctx.fillStyle = STAGE.near;
  for (const b of nearBuildings) ctx.fillRect(b.x, FLOOR_Y - b.h, b.w, b.h);
  // Lantern wire with glowing paper lanterns.
  ctx.strokeStyle = '#1d1426';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(640, 130, 1280, 96);
  ctx.stroke();
  for (const l of lanterns) {
    const sway = Math.sin(frame * 0.03 + l.sway) * 4;
    const lx = l.x + sway;
    const ly = 104 + Math.sin((l.x / 1280) * Math.PI) * 22;
    ctx.strokeStyle = '#1d1426';
    ctx.beginPath(); ctx.moveTo(lx, ly - 12); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 90, 78, 0.3)';
    ctx.beginPath(); ctx.arc(lx, ly + 8, 16, 0, 7); ctx.fill();
    ctx.fillStyle = STAGE.lantern;
    ctx.beginPath(); ctx.ellipse(lx, ly + 8, 11, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(lx - 2, ly + 2, 4, 12);
  }
  // The roof.
  ctx.fillStyle = STAGE.roofTop;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 14);
  ctx.fillStyle = STAGE.roof;
  ctx.fillRect(0, FLOOR_Y + 14, VIEW_W, VIEW_H - FLOOR_Y - 14);
  ctx.fillStyle = STAGE.tile;
  for (let x = 0; x < VIEW_W; x += 46) ctx.fillRect(x, FLOOR_Y + 16, 3, VIEW_H - FLOOR_Y - 16);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, FLOOR_Y + 60, VIEW_W, 4);
  // A water tower on the left edge and an AC unit on the right.
  ctx.fillStyle = '#3a2b22';
  ctx.fillRect(36, FLOOR_Y - 96, 10, 96);
  ctx.fillRect(96, FLOOR_Y - 96, 10, 96);
  ctx.fillStyle = '#4a3628';
  ctx.fillRect(22, FLOOR_Y - 150, 100, 56);
  ctx.beginPath();
  ctx.moveTo(22, FLOOR_Y - 150);
  ctx.lineTo(72, FLOOR_Y - 178);
  ctx.lineTo(122, FLOOR_Y - 150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a4636';
  ctx.fillRect(1150, FLOOR_Y - 34, 92, 34);
  ctx.fillStyle = '#2c211a';
  ctx.fillRect(1162, FLOOR_Y - 26, 68, 4);
  ctx.fillRect(1162, FLOOR_Y - 16, 68, 4);
}

function drawEffects(ctx, match) {
  for (const w of match.waves) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(w.x, FLOOR_Y - 18, 24, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.arc(w.x, FLOOR_Y - 18, 15, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, FLOOR_Y - 18, 30 + Math.sin(w.travelled * 0.2) * 4, Math.PI, 0);
    ctx.stroke();
  }
  for (const e of match.effects) {
    const age = 1 - e.life / e.maxLife;
    if (e.type === 'spark') {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = e.size;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x - e.vx * 2.2, e.y - e.vy * 2.2);
      ctx.stroke();
    } else if (e.type === 'ring') {
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = 1 - age;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size + age * 70, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.type === 'dust') {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = 0.7 * (1 - age);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (1 + age), 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function healthBar(ctx, x, y, w, h, pct, flip, color) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * pct);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffe14d');
  grad.addColorStop(0.6, '#ffb02e');
  grad.addColorStop(1, '#ff4d2e');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  void color;
}

function drawHUD(ctx, match) {
  const barW = 480;
  const barH = 22;
  const y = 18;
  // P1 (left, drains right-to-left visually by filling from left).
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(match.p1.name, 24, y + 44);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = match.p1.def.accent;
  ctx.fillText(match.p1.def.title, 24, y + 62);
  healthBar(ctx, 24, y + 66, barW, barH, match.p1.health / 100, false);
  // Meter under the health bar.
  ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
  ctx.fillRect(24, y + 92, barW, 8);
  ctx.fillStyle = match.p1.meter >= 100 ? match.p1.def.accent : '#7ec8ff';
  ctx.fillRect(24, y + 92, barW * (match.p1.meter / 100), 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(match.p1.meter >= 100 ? 'SPECIAL READY — H' : 'SPECIAL', 24, y + 112);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < match.p1.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(150 + i * 26, y + 132, 8, 0, 7);
    ctx.fill();
  }
  // P2 (right, mirrored).
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(match.p2.name, 1256, y + 44);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = match.p2.def.accent;
  ctx.fillText(match.p2.def.title, 1256, y + 62);
  healthBar(ctx, 1256 - barW, y + 66, barW, barH, match.p2.health / 100, true);
  ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
  ctx.fillRect(1256 - barW, y + 92, barW, 8);
  ctx.fillStyle = match.p2.meter >= 100 ? match.p2.def.accent : '#7ec8ff';
  ctx.fillRect(1256 - barW, y + 92, barW * (match.p2.meter / 100), 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(match.p2.meter >= 100 ? 'SPECIAL READY — /' : 'SPECIAL', 1256, y + 112);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < match.p2.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1130 - i * 26, y + 132, 8, 0, 7);
    ctx.fill();
  }
  // Timer in the middle.
  ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
  ctx.beginPath();
  ctx.arc(640, 52, 34, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = match.timer <= 10 ? '#ff5a4e' : '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, match.timer)), 640, 63);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`ROUND ${match.round}`, 640, 104);
}

function banner(ctx, big, small, color) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.55)';
  ctx.fillRect(0, 240, VIEW_W, 150);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(big, 640, 310);
  if (small) {
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(small, 640, 352);
  }
}

export function drawMenu(ctx, hover, frame) {
  drawStage(ctx, frame);
  ctx.fillStyle = 'rgba(10, 8, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('EMBERFIST', 640, 190);
  ctx.fillStyle = '#fff';
  ctx.font = '28px sans-serif';
  ctx.fillText('— Duel at Dusk —', 640, 236);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd9c2';
  ctx.fillText('Two fighters. One rooftop. Best of three rounds.', 640, 272);
  const buttons = [
    { id: '2p', label: '2 PLAYERS — same keyboard', x: 310, y: 330, w: 300, h: 64 },
    { id: 'cpu', label: 'VS CPU — solo practice', x: 670, y: 330, w: 300, h: 64 },
  ];
  for (const b of buttons) {
    const isHover = hover && hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h;
    ctx.fillStyle = isHover ? '#ffd166' : '#31445a';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = isHover ? '#22303e' : '#fff';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 39);
  }
  ctx.fillStyle = '#e8eef4';
  ctx.font = '15px sans-serif';
  ctx.fillText('P1 — A/D move · W jump · S block · F jab · G kick · H special (when meter is full)', 640, 452);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', 640, 478);
  ctx.fillText('Keys 1 / 2 start a match too · R rematches after a win · C toggles the CPU for Player 2', 640, 504);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px sans-serif';
  ctx.fillText('Kestrel, the crane striker, is quick and far-reaching. Bison, the ox brawler, hits like a roof falling in.', 640, 540);
  ctx.fillText('Land hits to charge your special meter. Bison’s Quake Slam rolls along the floor — jump it.', 640, 562);
  return buttons;
}

export function drawGame(ctx, match, frame) {
  ctx.save();
  if (match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, frame);
  drawFighter(ctx, match.p1, frame);
  drawFighter(ctx, match.p2, frame);
  drawEffects(ctx, match);
  ctx.restore();
  drawHUD(ctx, match);
  if (match.phase === 'intro') {
    const showFight = match.phaseFrame > 55;
    banner(ctx, showFight ? 'FIGHT!' : `ROUND ${match.round}`, showFight ? '' : `${match.p1.name}  vs  ${match.p2.name}`, showFight ? '#ffd166' : '#fff');
  } else if (match.phase === 'roundEnd') {
    if (match.roundWinner) {
      banner(ctx, 'K.O.!', `${match.roundWinner.name} takes round ${match.round}`, '#ff5a4e');
    } else {
      banner(ctx, 'DRAW', 'The round is fought again', '#fff');
    }
  } else if (match.phase === 'matchEnd') {
    const w = match.winner || match.p1;
    banner(ctx, 'K.O. — ' + w.name + ' WINS', 'Press R or click here for a rematch', '#ffd166');
  }
}
