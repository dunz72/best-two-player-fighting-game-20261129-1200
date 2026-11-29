// Emberfist — wiring. The loop, the menu, the controls, the CPU toggle,
// and the ?stage= scenes that freeze a moment for screenshots.
// Game logic lives in match.js / fighter.js; this file only connects it.

import { VIEW_W, VIEW_H, FIGHTERS } from './config.js';
import { Keyboard, Mouse, P1_KEYS, P2_KEYS } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { CPUController } from './ai.js';
import { drawGame, drawMenu } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = new SoundBank();
const keyboard = new Keyboard();
const mouse = new Mouse(canvas);
const cpu1 = new CPUController();
const cpu2 = new CPUController();

let screen = 'menu';
let match = null;
let cpuMode = false;
let frame = 0;
let hover = null;
let menuButtons = [];
let cpuForP1 = false;

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  hover = {
    x: (e.clientX - r.left) * (canvas.width / r.width),
    y: (e.clientY - r.top) * (canvas.height / r.height),
  };
});
window.addEventListener('keydown', () => sounds.unlock());
canvas.addEventListener('click', () => sounds.unlock());

function readKeys(map) {
  return {
    left: keyboard.isDown(map.left),
    right: keyboard.isDown(map.right),
    jumpPressed: keyboard.wasPressed(map.jump),
    block: keyboard.isDown(map.block),
    jabPressed: keyboard.wasPressed(map.jab),
    kickPressed: keyboard.wasPressed(map.kick),
    specialPressed: keyboard.wasPressed(map.special),
  };
}

function startMatch(vsCpu) {
  cpuMode = vsCpu;
  match = new Match(FIGHTERS.kestrel, FIGHTERS.bison, sounds);
  match.startRound(1);
  screen = 'game';
}

// Freeze a moment for a screenshot: positions, health, pose and sparks are
// set by hand, then the match is frozen so the frame never moves.
function stageScene(name) {
  startMatch(false);
  const m = match;
  m.phase = 'fight';
  m.phaseFrame = 0;
  if (name === 'cover') {
    m.timer = 47;
    m.p1.x = 545; m.p1.facing = 1; m.p1.health = 65; m.p1.meter = 65;
    m.p2.x = 715; m.p2.facing = -1; m.p2.health = 58; m.p2.meter = 40;
    m.p1.state = 'attack'; m.p1.move = 'jab'; m.p1.stateFrame = 6; m.p1.hasHit = true;
    m.p2.state = 'hitstun'; m.p2.stateFrame = 2; m.p2.hitstun = 11;
    m.spark(668, 470, '#ffcf3f', 14, 7);
    m.spark(668, 470, '#ff7a2e', 8, 5);
  } else if (name === 'special') {
    m.timer = 32;
    m.p1.x = 520; m.p1.facing = 1; m.p1.health = 88; m.p1.meter = 0;
    m.p2.x = 700; m.p2.facing = -1; m.p2.health = 41; m.p2.meter = 80;
    m.p1.state = 'attack'; m.p1.move = 'special'; m.p1.stateFrame = 15; m.p1.hasHit = true;
    m.p2.state = 'hitstun'; m.p2.stateFrame = 3; m.p2.hitstun = 21;
    m.spark(660, 460, '#ffcf3f', 20, 9);
    m.spark(660, 460, '#2fd4c4', 10, 6);
    m.ring(660, 460, '#ffd166');
    m.shake = 5;
  } else if (name === 'block') {
    m.timer = 25;
    m.p1.x = 540; m.p1.facing = 1; m.p1.health = 90; m.p1.meter = 30;
    m.p2.x = 690; m.p2.facing = -1; m.p2.health = 71; m.p2.meter = 55;
    m.p1.state = 'attack'; m.p1.move = 'kick'; m.p1.stateFrame = 12; m.p1.hasHit = true;
    m.p2.state = 'block'; m.p2.stateFrame = 4;
    m.spark(655, 480, '#9fd8ff', 12, 5);
    m.spark(655, 480, '#ffffff', 6, 3);
  } else if (name === 'ko') {
    m.timer = 12;
    m.round = 3;
    m.p1.x = 560; m.p1.facing = 1; m.p1.health = 34; m.p1.meter = 45; m.p1.wins = 2;
    m.p2.x = 760; m.p2.facing = -1; m.p2.health = 0; m.p2.meter = 70; m.p2.wins = 1;
    m.p1.state = 'win'; m.p1.stateFrame = 30;
    m.p2.state = 'ko'; m.p2.stateFrame = 40; m.p2.koFrame = 40;
    m.phase = 'matchEnd';
    m.winner = m.p1;
    m.roundWinner = m.p1;
    m.spark(760, 560, '#ffcf3f', 10, 4);
  }
  m.frozen = true;
}

function loop() {
  frame++;
  if (screen === 'menu') {
    menuButtons = drawMenu(ctx, hover, frame);
    for (const c of mouse.takeClicks()) {
      for (const b of menuButtons) {
        if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
          startMatch(b.id === 'cpu');
        }
      }
    }
    if (keyboard.wasPressed('Digit1')) startMatch(false);
    if (keyboard.wasPressed('Digit2')) startMatch(true);
    if (keyboard.wasPressed('Enter')) startMatch(false);
  } else if (match) {
    // C toggles a CPU driver for Player 2 mid-match.
    if (keyboard.wasPressed('KeyC')) cpuMode = !cpuMode;
    const inp1 = cpuForP1 ? cpu1.decide(match.p1, match.p2, match, frame) : readKeys(P1_KEYS);
    const inp2 = cpuMode ? cpu2.decide(match.p2, match.p1, match, frame) : readKeys(P2_KEYS);
    match.update(inp1, inp2);
    drawGame(ctx, match, frame);
    if (match.phase === 'matchEnd') {
      if (keyboard.wasPressed('KeyR') || mouse.takeClicks().length > 0) {
        startMatch(cpuMode);
      }
    } else {
      mouse.takeClicks();
    }
    if (keyboard.wasPressed('Escape')) screen = 'menu';
  }
  keyboard.endFrame();
  requestAnimationFrame(loop);
}

// ?stage=cover|special|block|ko opens a frozen moment for screenshots.
// ?cpu=1 starts a CPU-vs-CPU attract game.
const params = new URLSearchParams(window.location.search);
const stage = params.get('stage');
if (stage) {
  stageScene(stage);
} else if (params.get('cpu') === '1') {
  startMatch(true);
  cpuForP1 = true;
}
requestAnimationFrame(loop);
