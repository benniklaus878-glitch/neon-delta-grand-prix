// World: track spline, cars, laps, timing. Pure fixed-step simulation, no DOM.
import { CAR, COLOURS, TOTAL_LAPS, TRACK } from './config.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

/** Catmull-Rom closed spline sampled into a dense centreline with tangents. */
export function buildCentreline() {
  const pts = TRACK.points;
  const samples = [];
  const per = 26;
  for (let i = 0; i < pts.length; i += 1) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < per; j += 1) {
      const t = j / per; const t2 = t * t; const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i]; const b = samples[(i + 1) % samples.length];
    a.tx = b.x - a.x; a.ty = b.y - a.y;
    const m = Math.hypot(a.tx, a.ty) || 1; a.tx /= m; a.ty /= m;
    a.dist = length; length += m;
  }
  return { samples, length };
}

function nearestIndex(samples, x, y, hint) {
  let best = hint; let bestD = Infinity;
  for (let k = -14; k <= 40; k += 1) {
    const i = (hint + k + samples.length) % samples.length;
    const dx = samples[i].x - x; const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export class World {
  constructor(seed = 1) {
    this.centre = buildCentreline();
    this.rng = makeRng(seed);
    this.decor = [];
    for (let i = 0; i < 260; i += 1) {
      this.decor.push({ x: this.rng() * 2600, y: this.rng() * 1700, r: 6 + this.rng() * 16, kind: this.rng() < 0.6 ? 'tree' : 'rock' });
    }
    this.reset();
  }

  placeOnGrid(car, back, lateral) {
    const s = this.centre.samples;
    const idx = ((0 - Math.round(back / 14)) % s.length + s.length) % s.length;
    const p = s[idx];
    car.x = p.x - p.ty * lateral; car.y = p.y + p.tx * lateral;
    car.angle = Math.atan2(p.ty, p.tx);
    car.near = idx; car.lastNear = idx; car.checkpoint = false;
  }

  reset() {
    const mk = (colour, ai) => ({
      x: 0, y: 0, angle: 0, speed: 0, colour, ai,
      lap: 1, near: 0, lastNear: 0, checkpoint: false,
      progress: 0, finished: false, finishTime: 0, offroad: false,
      skill: 0, wobble: this.rng() * Math.PI * 2,
    });
    this.player = mk(COLOURS.player, false);
    this.rivals = COLOURS.rivals.map((c) => mk(c, true));
    this.rivals.forEach((r, i) => { r.skill = 0.9 + i * 0.045; });
    this.placeOnGrid(this.player, 0, -34);
    this.placeOnGrid(this.rivals[0], 0, 34);
    this.placeOnGrid(this.rivals[1], 46, -34);
    this.placeOnGrid(this.rivals[2], 46, 34);
    this.cars = [this.player, ...this.rivals];
    this.time = 0; this.countdown = 3.2; this.screen = SCREEN_TITLE;
    this.bestLap = 0; this.lapStart = 0; this.lastLap = 0; this.particles = [];
  }

  startRace() { this.screen = SCREEN_RACE; }

  trackInfo(car) {
    const s = this.centre.samples;
    const found = nearestIndex(s, car.x, car.y, car.near);
    car.lastNear = car.near; car.near = found.index;
    return { point: s[found.index], dist: found.dist, index: found.index };
  }

  stepCar(car, dt, intent) {
    const info = this.trackInfo(car);
    car.offroad = info.dist > TRACK.halfWidth - 12;
    const maxF = car.offroad ? CAR.offroadMax : CAR.maxSpeed * (car.ai ? car.skill : 1);
    if (intent.throttle > 0) car.speed += CAR.accel * dt;
    else if (intent.throttle < 0) car.speed -= (car.speed > 4 ? CAR.brake : CAR.reverseAccel) * dt;
    car.speed -= car.speed * (car.offroad ? CAR.offroadDrag : CAR.drag) * dt;
    car.speed = Math.max(-CAR.maxReverse, Math.min(maxF + 60, car.speed));
    if (car.speed > maxF) car.speed = Math.max(maxF, car.speed - 260 * dt);
    const steerAuthority = Math.min(1, Math.abs(car.speed) / 90);
    car.angle += intent.steer * CAR.gripTurn * steerAuthority * dt * (car.speed < 0 ? -1 : 1) * (1 - Math.min(0.45, Math.abs(car.speed) / 1400));
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    car.x = Math.max(30, Math.min(2570, car.x));
    car.y = Math.max(30, Math.min(1670, car.y));
    // Lap bookkeeping: must pass the halfway checkpoint, then cross start.
    const n = this.centre.samples.length;
    if (info.index > n * 0.42 && info.index < n * 0.62) car.checkpoint = true;
    const crossed = car.lastNear > n * 0.85 && info.index < n * 0.15;
    if (crossed && car.checkpoint && this.time - (car.lastCross || 0) > 15) {
      car.checkpoint = false;
      car.lastCross = this.time;
      if (car === this.player && this.screen === SCREEN_RACE) {
        const lapTime = this.time - this.lapStart;
        if (car.lap >= 1 && lapTime > 20) {
          this.lastLap = lapTime;
          if (!this.bestLap || lapTime < this.bestLap) this.bestLap = lapTime;
          this.lapStart = this.time;
        }
      }
      car.lap += 1;
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true; car.finishTime = this.time;
        if (car === this.player) this.screen = SCREEN_FINISH;
      }
    }
    car.progress = (car.lap - 1) * this.centre.length + info.point.dist;
    if (car.speed > 130 && this.rng() < 0.3) {
      this.particles.push({ x: car.x - Math.cos(car.angle) * 18, y: car.y - Math.sin(car.angle) * 18, life: 0.5, vx: -Math.cos(car.angle) * 20, vy: -Math.sin(car.angle) * 20 });
    }
  }

  aiIntent(car) {
    const s = this.centre.samples;
    const look = (car.near + 16) % s.length;
    const target = s[look];
    const wob = Math.sin(this.time * 0.7 + car.wobble) * 22;
    const tx = target.x - target.ty * wob; const ty = target.y + target.tx * wob;
    const want = Math.atan2(ty - car.y, tx - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, diff * 2.4));
    const throttle = Math.abs(diff) > 0.55 ? 0.25 : 1;
    return { throttle, steer };
  }

  /** Autopilot for the player car (used by staged screenshots). */
  playerAuto() { return this.aiIntent(this.player); }

  position() {
    const sorted = [...this.cars].sort((a, b) => b.progress - a.progress);
    return sorted.indexOf(this.player) + 1;
  }

  step(dt, intent) {
    this.time += dt;
    for (const p of this.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.screen !== SCREEN_RACE) return;
    if (this.countdown > 0) { this.countdown -= dt; return; }
    this.stepCar(this.player, dt, intent);
    for (const r of this.rivals) this.stepCar(r, dt, this.aiIntent(r));
    // Simple car-car soft separation.
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) {
        const a = this.cars[i]; const b = this.cars[j];
        const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 30) { const push = (30 - d) / 2; const nx = dx / d; const ny = dy / d; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; }
      }
    }
  }
}
