// Emberfist — input. One keyboard map per player plus mouse clicks for
// the menus. Keys are tracked as held sets and as per-frame "pressed" edges,
// so a tap reads the same whether the loop runs at 60fps or not.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', kick: 'Period', special: 'Slash',
};

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this._down = (e) => {
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
    };
    this._up = (e) => this.held.delete(e.code);
    this._blur = () => { this.held.clear(); };
    window.addEventListener('keydown', this._down);
    window.addEventListener('keyup', this._up);
    window.addEventListener('blur', this._blur);
  }
  isDown(code) { return this.held.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  // Call once per frame after the game has read the edges.
  endFrame() { this.pressed.clear(); }
  destroy() {
    window.removeEventListener('keydown', this._down);
    window.removeEventListener('keyup', this._up);
    window.removeEventListener('blur', this._blur);
  }
}

// Mouse clicks, reported as canvas coordinates (the canvas is 1280x720
// and CSS-scaled, so we unscale with the bounding rect).
export class Mouse {
  constructor(canvas) {
    this.canvas = canvas;
    this.clicks = [];
    this._onClick = (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
    };
    canvas.addEventListener('click', this._onClick);
  }
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
  destroy() { this.canvas.removeEventListener('click', this._onClick); }
}
