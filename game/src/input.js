// Keyboard and mouse input: held keys, one-shot presses, pointer steering
// and wheel zoom. The game polls this once per frame; nothing here knows
// about quests or rendering.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 360, down: false, clicked: false };
    this.wheel = 0;
    this.anyGesture = false;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
      this.anyGesture = true;
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouse.down = false; });

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      };
    };
    canvas.addEventListener("pointermove", (e) => Object.assign(this.mouse, toLocal(e)));
    canvas.addEventListener("pointerdown", (e) => {
      Object.assign(this.mouse, toLocal(e));
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.anyGesture = true;
    });
    window.addEventListener("pointerup", () => { this.mouse.down = false; });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    }, { passive: false });
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }
  hit(...names) { return names.some((n) => this.pressed.has(n)); }

  // Movement vector from WASD / arrows, normalised.
  axis() {
    let x = 0, y = 0;
    if (this.down("a", "arrowleft")) x -= 1;
    if (this.down("d", "arrowright")) x += 1;
    if (this.down("w", "arrowup")) y -= 1;
    if (this.down("s", "arrowdown")) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.wheel = 0;
  }
}
