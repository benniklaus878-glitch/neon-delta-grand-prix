// Entry point: fixed-step loop, title -> race -> finish, engine sound via WebAudio.
import { STEP, VIEW } from './config.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input();

let audio = null; let muted = false;
function engineSound(speedRatio) {
  if (muted) return;
  try {
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ac = new Ctx();
      const osc = ac.createOscillator(); const gain = ac.createGain();
      osc.type = 'sawtooth'; gain.gain.value = 0.015;
      osc.connect(gain); gain.connect(ac.destination); osc.start();
      audio = { ac, osc, gain };
    }
    audio.osc.frequency.value = 55 + speedRatio * 165;
  } catch { /* sound is optional */ }
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  renderer.draw(world);
} else {
  let acc = 0; let last = performance.now();
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= STEP) {
      if (input.takeEnter() && world.screen === 'title') world.startRace();
      if (input.takeRestart()) { world.reset(); world.startRace(); }
      if (input.takeMute()) muted = !muted;
      world.step(STEP, input.intent());
      acc -= STEP;
    }
    engineSound(Math.abs(world.player.speed) / 430);
    renderer.draw(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
