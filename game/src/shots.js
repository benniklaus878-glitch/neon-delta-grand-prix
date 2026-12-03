// Screenshot staging for ?shot=start|play|finish|title&seed=N.
// No faked frames: every scene steps the real simulation with the
// autopilot driving, so what renders is what a player would reach.
// 'play' searches the running race for a genuinely close moment — two
// rivals in the same corner as the player — and stops the clock there.
import { STEP_S } from './config.js';
import { SCREEN_FINISH, SCREEN_TITLE } from './world.js';

function runSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP_S);
  for (let i = 0; i < steps; i += 1) world.step(STEP_S, world.autoDrive());
}

function rivalsNear(world, radius) {
  return world.rivals.filter((r) => Math.hypot(r.x - world.player.x, r.y - world.player.y) < radius);
}

// A frozen copy of the whole race state, so the 'play' search can keep
// the best moment it passes and hand exactly that moment to the camera.
function snapshotState(world) {
  return {
    time: world.time, lapStart: world.lapStart, lastLap: world.lastLap,
    bestLap: world.bestLap, screen: world.screen,
    skids: world.skids.map((m) => ({ ...m })),
    particles: world.particles.map((p) => ({ ...p })),
    cars: world.cars.map((c) => ({ ...c })),
  };
}

function restoreState(world, snap) {
  world.time = snap.time;
  world.lapStart = snap.lapStart;
  world.lastLap = snap.lastLap;
  world.bestLap = snap.bestLap;
  world.screen = snap.screen;
  world.skids = snap.skids.map((m) => ({ ...m }));
  world.particles = snap.particles.map((p) => ({ ...p }));
  world.cars = snap.cars.map((c) => ({ ...c }));
  world.player = world.cars[0];
  world.rivals = world.cars.slice(1);
}

export function stageShot(name, world) {
  if (name === 'start') {
    // The grid on the whole circuit, countdown lit: the overview camera.
    world.startRace();
    world.overview = true;
    world.countdown = 2.4;
    return;
  }
  if (name === 'play') {
    // Hunt for the corner fight: mid-lap (never the start line), two
    // rivals in frame, the player drifting at speed. If the perfect
    // moment never comes, keep the best-scoring one the race offered.
    world.startRace();
    world.countdown = 0;
    const n = world.centre.samples.length;
    const maxSteps = Math.round(80 / STEP_S);
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < maxSteps; i += 1) {
      world.step(STEP_S, world.autoDrive());
      if (world.time < 8) continue;
      const lapFraction = (((world.player.prog % n) + n) % n) / n;
      if (lapFraction < 0.2 || lapFraction > 0.85) continue;
      const near = rivalsNear(world, 480);
      if (near.length < 1) continue;
      const closest = Math.min(...near.map((r) => Math.hypot(r.x - world.player.x, r.y - world.player.y)));
      const score = near.length * 300 + (world.player.drifting ? 1000 : 0) + Math.abs(world.player.speed) + (480 - closest);
      if (near.length >= 2 && world.player.drifting && Math.abs(world.player.speed) > 220) { best = null; break; }
      if (score > bestScore) { bestScore = score; best = snapshotState(world); }
    }
    if (best) restoreState(world, best);
    return;
  }
  if (name === 'finish') {
    // The honest finish: drive the whole race on the autopilot and stop
    // on the frame the player crosses the line for the third time. The
    // results board then shows a real, complete race.
    world.startRace();
    world.countdown = 0;
    const cap = Math.round(180 / STEP_S);
    for (let i = 0; i < cap && world.screen !== SCREEN_FINISH; i += 1) {
      world.step(STEP_S, world.autoDrive());
    }
    return;
  }
  world.screen = SCREEN_TITLE;
}
