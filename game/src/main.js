// Boot and frame loop. Fixed timestep: the world advances in STEP_S slices
// however fast the display refreshes, so races run at one true speed.
import { STEP_S, VIEW } from './config.js';
import { Keys } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed') || 1) || 1;
const world = new World(seed);
const renderer = new Renderer(canvas);
const keys = new Keys();

let audioCtx = null;
let osc = null;
let muted = false;
function engineNote(ratio) {
  if (muted) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const gain = audioCtx.createGain();
      gain.gain.value = 0.02;
      osc.type = 'sawtooth';
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
    }
    osc.frequency.value = 60 + ratio * 180;
  } catch (err) {
    // Audio is a bonus; the race must never depend on it.
  }
}

canvas.addEventListener('click', () => {
  if (world.screen === 'title') world.startRace();
  else if (world.screen === 'finish') { world.reset(); world.startRace(); }
});

const shot = query.get('shot');
if (shot) {
  stageShot(shot, world);
  renderer.draw(world);
} else {
  let banked = 0;
  let lastStamp = performance.now();
  function frame(nowStamp) {
    banked += Math.min(0.1, (nowStamp - lastStamp) / 1000);
    lastStamp = nowStamp;
    while (banked >= STEP_S) {
      if (keys.consume('Enter') && world.screen === 'title') world.startRace();
      if (keys.consume('KeyR')) { world.reset(); world.startRace(); }
      if (keys.consume('KeyM')) muted = !muted;
      if (keys.consume('KeyV')) world.overview = !world.overview;
      world.step(STEP_S, keys.drive());
      banked -= STEP_S;
    }
    engineNote(Math.abs(world.player.speed) / 402);
    renderer.draw(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
