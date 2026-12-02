// Keyboard state. Held keys live in a Set; one-shot keys (Enter, R, M) are
// latched until the game consumes them, so a fast tap is never missed.
const DRIVE_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];

export class Keys {
  constructor(target = window) {
    this.held = new Set();
    this.latched = new Set();
    target.addEventListener('keydown', (ev) => {
      if (DRIVE_CODES.includes(ev.code)) ev.preventDefault();
      if (!ev.repeat) this.latched.add(ev.code);
      this.held.add(ev.code);
    });
    target.addEventListener('keyup', (ev) => this.held.delete(ev.code));
  }

  get up() { return this.held.has('ArrowUp') || this.held.has('KeyW'); }
  get down() { return this.held.has('ArrowDown') || this.held.has('KeyS'); }
  get left() { return this.held.has('ArrowLeft') || this.held.has('KeyA'); }
  get right() { return this.held.has('ArrowRight') || this.held.has('KeyD'); }

  // What the car is being asked to do this step.
  drive() {
    return {
      throttle: (this.up ? 1 : 0) - (this.down ? 1 : 0),
      steer: (this.right ? 1 : 0) - (this.left ? 1 : 0),
    };
  }

  consume(code) {
    const was = this.latched.has(code);
    this.latched.delete(code);
    return was;
  }
}
