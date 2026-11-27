// input.js — keyboard + mouse, nothing else.
// The game reads movement as a unit vector; clicks arrive as canvas points.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clickQueue = []; // {x, y} canvas points, consumed once
    this.pressedQueue = []; // key codes pressed since last drain, consumed once
    this.mouse = { x: 0, y: 0 };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressedQueue.push(e.code);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      this.clickQueue.push({ x, y });
      this.mouse.x = x;
      this.mouse.y = y;
    });
  }

  // Unit movement vector from WASD / arrow keys. Zero when idle.
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get dashHeld() { return this.keys.has('Space'); }

  // True once per physical press of the given code.
  wasPressed(code) {
    const i = this.pressedQueue.indexOf(code);
    if (i === -1) return false;
    this.pressedQueue.splice(i, 1);
    return true;
  }

  // All left-clicks since the last call.
  drainClicks() {
    const out = this.clickQueue;
    this.clickQueue = [];
    return out;
  }

  // Throw away queued presses (used on screen changes so a stale Enter
  // does not skip straight through a new screen).
  clearQueues() {
    this.clickQueue = [];
    this.pressedQueue = [];
  }
}
