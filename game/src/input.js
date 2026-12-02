// Keyboard input: arrows / WASD drive, Enter starts, R restarts, M mutes.
export class Input {
  constructor() {
    this.up = false; this.down = false; this.left = false; this.right = false;
    this.enterPressed = false; this.restartPressed = false; this.mutePressed = false;
    const down = (e) => this.set(e.code, true, e);
    const up = (e) => this.set(e.code, false, e);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
  }
  set(code, pressed, e) {
    switch (code) {
      case 'ArrowUp': case 'KeyW': this.up = pressed; e.preventDefault(); break;
      case 'ArrowDown': case 'KeyS': this.down = pressed; e.preventDefault(); break;
      case 'ArrowLeft': case 'KeyA': this.left = pressed; e.preventDefault(); break;
      case 'ArrowRight': case 'KeyD': this.right = pressed; e.preventDefault(); break;
      case 'Enter': if (pressed) this.enterPressed = true; break;
      case 'KeyR': if (pressed) this.restartPressed = true; break;
      case 'KeyM': if (pressed) this.mutePressed = true; break;
      default: break;
    }
  }
  /** Steering intent for the world step: throttle -1..1, steer -1..1. */
  intent() {
    return {
      throttle: (this.up ? 1 : 0) - (this.down ? 1 : 0),
      steer: (this.right ? 1 : 0) - (this.left ? 1 : 0),
    };
  }
  takeEnter() { const v = this.enterPressed; this.enterPressed = false; return v; }
  takeRestart() { const v = this.restartPressed; this.restartPressed = false; return v; }
  takeMute() { const v = this.mutePressed; this.mutePressed = false; return v; }
}
