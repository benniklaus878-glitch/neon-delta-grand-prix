// Race simulation: centreline, cars, progress-based laps, timing.
// Fixed-step only and free of DOM calls, so screenshots can stage a race
// by stepping the world forward without a browser frame ever running.
import { CAR_SPEC, LAPS_TO_WIN, PAINT, ROAD_HALF, SAMPLES_PER_SEGMENT, TRACK_PTS, WORLD_H, WORLD_W } from './config.js';
import { rng32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

// Catmull-Rom spline through the control points, cut into even samples.
// Each sample knows its tangent and its distance from the start line.
export function buildCentreline() {
  const pts = TRACK_PTS;
  const out = [];
  for (let seg = 0; seg < pts.length; seg += 1) {
    const a = pts[(seg + pts.length - 1) % pts.length];
    const b = pts[seg];
    const c = pts[(seg + 1) % pts.length];
    const d = pts[(seg + 2) % pts.length];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      const t = j / SAMPLES_PER_SEGMENT;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - 3 * c[0] + a[0] - d[0]) * t3),
        y: 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - 3 * c[1] + a[1] - d[1]) * t3),
      });
    }
  }
  let travelled = 0;
  for (let i = 0; i < out.length; i += 1) {
    const cur = out[i];
    const nxt = out[(i + 1) % out.length];
    const dx = nxt.x - cur.x;
    const dy = nxt.y - cur.y;
    const len = Math.hypot(dx, dy) || 1;
    cur.tx = dx / len;
    cur.ty = dy / len;
    cur.dist = travelled;
    travelled += len;
  }
  return { samples: out, lapLength: travelled };
}

// Nearest centreline sample to a point, searched in a window around the
// car's last known sample so the answer can never jump across the track.
function nearestSample(samples, x, y, around) {
  const n = samples.length;
  let bestIdx = around;
  let bestSq = Infinity;
  for (let k = -36; k <= 36; k += 1) {
    const i = (((around + k) % n) + n) % n;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const sq = dx * dx + dy * dy;
    if (sq < bestSq) { bestSq = sq; bestIdx = i; }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestSq) };
}

// Signed step from one sample index to the next, wrapped to (-n/2, n/2].
function indexDelta(from, to, n) {
  let d = (to - from) % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

function makeCar(colour, isAi, pace, phase) {
  return {
    x: 0, y: 0, heading: 0, speed: 0, colour, isAi, pace, phase,
    idx: 0, prog: 0, lap: 1, offroad: false, done: false, doneTime: 0,
  };
}

export class World {
  constructor(seed = 1) {
    this.centre = buildCentreline();
    this.rand = rng32(seed);
    this.scenery = [];
    for (let i = 0; i < 220; i += 1) {
      this.scenery.push({
        x: this.rand() * WORLD_W,
        y: this.rand() * WORLD_H,
        r: 5 + this.rand() * 15,
        bush: this.rand() < 0.65,
      });
    }
    this.reset();
  }

  gridPlace(car, samplesBack, lateral) {
    const s = this.centre.samples;
    const n = s.length;
    const idx = (((-samplesBack) % n) + n) % n;
    const p = s[idx];
    car.x = p.x - p.ty * lateral;
    car.y = p.y + p.tx * lateral;
    car.heading = Math.atan2(p.ty, p.tx);
    car.idx = idx;
    car.prog = -samplesBack;
  }

  reset() {
    this.player = makeCar(PAINT.player, false, 1, 0);
    this.rivals = PAINT.rivals.map((colour, i) => makeCar(colour, true, 0.9 + i * 0.04, i * 2.1));
    this.gridPlace(this.player, 0, -30);
    this.gridPlace(this.rivals[0], 4, 30);
    this.gridPlace(this.rivals[1], 9, -30);
    this.gridPlace(this.rivals[2], 13, 30);
    this.cars = [this.player, ...this.rivals];
    this.time = 0;
    this.countdown = 3;
    this.screen = SCREEN_TITLE;
    this.lapStart = 0;
    this.lastLap = 0;
    this.bestLap = 0;
    this.particles = [];
  }

  startRace() { this.screen = SCREEN_RACE; }

  playerLap() { return Math.min(LAPS_TO_WIN, this.player.lap); }

  place() {
    const order = [...this.cars].sort((a, b) => b.prog - a.prog);
    return order.indexOf(this.player) + 1;
  }

  stepCar(car, dt, cmd) {
    const s = this.centre.samples;
    const n = s.length;
    const near = nearestSample(s, car.x, car.y, car.idx);
    car.offroad = near.dist > ROAD_HALF - 10;
    const top = car.offroad ? CAR_SPEC.offroadTop : CAR_SPEC.topSpeed * (car.isAi ? car.pace : 1);
    if (cmd.throttle > 0) {
      car.speed += CAR_SPEC.accel * dt;
    } else if (cmd.throttle < 0) {
      car.speed -= (car.speed > 5 ? CAR_SPEC.brake : CAR_SPEC.accel * 0.5) * dt;
    }
    car.speed -= car.speed * (car.offroad ? CAR_SPEC.offroadDrag : CAR_SPEC.roadDrag) * dt;
    if (car.speed > top) car.speed = Math.max(top, car.speed - 300 * dt);
    car.speed = Math.max(-CAR_SPEC.reverseTop, Math.min(top + 50, car.speed));
    const authority = Math.min(1, Math.abs(car.speed) / 110);
    const grip = 1 - Math.min(0.35, Math.abs(car.speed) / 1600);
    car.heading += cmd.steer * CAR_SPEC.turnRate * authority * grip * dt * (car.speed < 0 ? -1 : 1);
    car.x += Math.cos(car.heading) * car.speed * dt;
    car.y += Math.sin(car.heading) * car.speed * dt;
    car.x = Math.max(24, Math.min(WORLD_W - 24, car.x));
    car.y = Math.max(24, Math.min(WORLD_H - 24, car.y));
    // Progress is the unwrapped sample count: laps fall out of it directly.
    const moved = indexDelta(car.idx, near.idx, n);
    car.prog += moved;
    car.idx = near.idx;
    const newLap = Math.floor(Math.max(0, car.prog) / n) + 1;
    if (newLap !== car.lap) {
      if (car === this.player && this.screen === SCREEN_RACE) {
        const lapTime = this.time - this.lapStart;
        if (lapTime > 15) {
          this.lastLap = lapTime;
          if (this.bestLap === 0 || lapTime < this.bestLap) this.bestLap = lapTime;
          this.lapStart = this.time;
        }
      }
      car.lap = newLap;
    }
    if (!car.done && car.prog >= LAPS_TO_WIN * n) {
      car.done = true;
      car.doneTime = this.time;
      if (car === this.player) this.screen = SCREEN_FINISH;
    }
    if ((car.offroad || car.speed > 280) && this.rand() < 0.25) {
      this.particles.push({
        x: car.x - Math.cos(car.heading) * 20,
        y: car.y - Math.sin(car.heading) * 20,
        vx: -Math.cos(car.heading) * 24,
        vy: -Math.sin(car.heading) * 24,
        age: 0, ttl: 0.45,
      });
    }
  }

  aiDrive(car) {
    const s = this.centre.samples;
    const ahead = s[(car.idx + 14) % s.length];
    const sway = Math.sin(this.time * 0.45 + car.phase) * 20;
    const tx = ahead.x - ahead.ty * sway;
    const ty = ahead.y + ahead.tx * sway;
    let diff = Math.atan2(ty - car.y, tx - car.x) - car.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return {
      throttle: Math.abs(diff) > 0.55 ? 0.3 : 1,
      steer: Math.max(-1, Math.min(1, diff * 2.1)),
    };
  }

  autoDrive() { return this.aiDrive(this.player); }

  step(dt, cmd) {
    this.time += dt;
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.ttl);
    if (this.screen !== SCREEN_RACE) return;
    if (this.countdown > 0) { this.countdown -= dt; return; }
    this.stepCar(this.player, dt, cmd);
    for (const rival of this.rivals) this.stepCar(rival, dt, this.aiDrive(rival));
    // Cars are soft circles: overlap pushes both apart evenly.
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) {
        const a = this.cars[i];
        const b = this.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 28) {
          const push = (28 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }
}
