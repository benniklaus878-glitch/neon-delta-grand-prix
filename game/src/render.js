// Rendering: camera follows the player; the Delta Ring, kerbs, start line,
// grandstands, HUD with lap counter, speed readout, race position and timing.
import { TOTAL_LAPS, TRACK, VIEW } from './config.js';
import { SCREEN_FINISH, SCREEN_TITLE } from './world.js';

function fmt(t) {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60); const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export class Renderer {
  constructor(canvas) { this.ctx = canvas.getContext('2d'); }

  draw(world) {
    const { ctx } = this;
    const camX = Math.max(0, Math.min(2600 - VIEW.width, world.player.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(1700 - VIEW.height, world.player.y - VIEW.height / 2));
    ctx.save();
    ctx.fillStyle = '#2e7d46'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Grass mowing stripes.
    ctx.fillStyle = '#2a7441';
    for (let i = 0; i < 12; i += 1) ctx.fillRect(0, i * 120 - (camY % 120), VIEW.width, 60);
    ctx.translate(-camX, -camY);
    for (const d of world.decor) {
      if (d.x < camX - 60 || d.x > camX + VIEW.width + 60 || d.y < camY - 60 || d.y > camY + VIEW.height + 60) continue;
      if (d.kind === 'tree') {
        ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
        ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.arc(d.x - 3, d.y - 3, d.r * 0.6, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = '#78716c'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.6, 0, 7); ctx.fill();
      }
    }
    this.drawTrack(world);
    // Grandstand near the start line.
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(1010, 62, 560, 52);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('DELTA RING — GRAND PRIX', 1290, 98);
    for (const p of world.particles) {
      ctx.fillStyle = `rgba(230,230,230,${(p.life * 0.7).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    }
    const ordered = [...world.cars].sort((a, b) => a.progress - b.progress);
    for (const car of ordered) this.drawCar(world, car);
    ctx.restore();
    this.drawHud(world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(world);
    if (world.screen === SCREEN_FINISH) this.drawFinish(world);
    if (world.screen === 'race' && world.countdown > 0) this.drawCountdown(world);
  }

  drawTrack(world) {
    const { ctx } = this;
    const s = world.centre.samples;
    const ribbon = (half, style) => {
      ctx.beginPath();
      for (let i = 0; i <= s.length; i += 1) {
        const p = s[i % s.length];
        const x = p.x - p.ty * half; const y = p.y + p.tx * half;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = s.length - 1; i >= 0; i -= 1) {
        const p = s[i]; ctx.lineTo(p.x + p.ty * half, p.y - p.tx * half);
      }
      ctx.closePath(); ctx.fillStyle = style; ctx.fill();
    };
    ribbon(TRACK.halfWidth + 16, '#e5e7eb'); // kerb bed
    // Red kerb dashes.
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < s.length; i += 4) {
      const p = s[i];
      ctx.fillStyle = i % 8 === 0 ? '#dc2626' : '#f8fafc';
      ctx.fillRect(p.x - p.ty * (TRACK.halfWidth + 14) - 8, p.y + p.tx * (TRACK.halfWidth + 14) - 8, 16, 16);
      ctx.fillRect(p.x + p.ty * (TRACK.halfWidth + 14) - 8, p.y - p.tx * (TRACK.halfWidth + 14) - 8, 16, 16);
    }
    ctx.restore();
    ribbon(TRACK.halfWidth, '#374151'); // asphalt
    // Centre dashes.
    ctx.fillStyle = '#facc15';
    for (let i = 0; i < s.length; i += 6) {
      const p = s[i];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.ty, p.tx)); ctx.fillRect(-10, -3, 20, 6); ctx.restore();
    }
    // Start/finish checkered line at sample 0, across the track.
    const p0 = s[0];
    ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(Math.atan2(p0.ty, p0.tx) + Math.PI / 2);
    const sq = (TRACK.halfWidth * 2) / 8;
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 ? '#111827' : '#f9fafb';
      ctx.fillRect(-TRACK.halfWidth + c * sq, -14 + r * 10, sq, 10);
    }
    ctx.restore();
  }

  drawCar(world, car) {
    const { ctx } = this;
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-20, -9, 44, 24);
    ctx.fillStyle = '#111827';
    ctx.fillRect(-16, -17, 10, 7); ctx.fillRect(-16, 10, 10, 7); ctx.fillRect(8, -17, 10, 7); ctx.fillRect(8, 10, 10, 7);
    ctx.fillStyle = car.colour;
    ctx.beginPath(); ctx.roundRect(-22, -12, 44, 24, 8); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(-4, -9, 16, 18, 5); ctx.fill();
    ctx.fillStyle = '#bae6fd'; ctx.fillRect(6, -7, 5, 14);
    ctx.fillStyle = car.colour; ctx.fillRect(-24, -13, 5, 26);
    if (car === world.player) {
      ctx.fillStyle = '#111827'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('YOU', 0, -22);
    }
    ctx.restore();
  }

  panel(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8,12,24,0.78)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  }

  drawHud(world) {
    const { ctx } = this;
    const p = world.player;
    this.panel(18, 16, 300, 118);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left';
    ctx.font = 'bold 30px system-ui';
    ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 36, 58);
    ctx.font = '20px system-ui';
    ctx.fillText(`Position  ${world.position()} of 4`, 36, 90);
    ctx.fillText(`Time  ${fmt(world.time)}`, 36, 120);
    // Speed readout with a gauge arc.
    this.panel(952, 16, 310, 118);
    const kmh = Math.round(Math.abs(p.speed) * 0.62);
    ctx.font = 'bold 52px system-ui'; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center';
    ctx.fillText(String(kmh), 1078, 76);
    ctx.font = '18px system-ui'; ctx.fillStyle = '#f8fafc';
    ctx.fillText('km/h', 1078, 104);
    ctx.font = '16px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`Last ${fmt(world.lastLap)}`, 972, 124);
    ctx.fillText(`Best ${fmt(world.bestLap)}`, 1090, 124);
    if (p.offroad && world.screen === 'race') {
      ctx.font = 'bold 26px system-ui'; ctx.fillStyle = '#fca5a5'; ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', 640, 690);
    }
    ctx.font = '16px system-ui'; ctx.fillStyle = 'rgba(248,250,252,0.85)'; ctx.textAlign = 'center';
    ctx.fillText('Arrows / WASD drive · R restart · M sound', 640, 700 - 24);
  }

  drawCountdown(world) {
    const { ctx } = this;
    const n = Math.ceil(world.countdown);
    ctx.fillStyle = 'rgba(8,12,24,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.font = 'bold 130px system-ui'; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center';
    ctx.fillText(n > 0 ? String(n) : 'GO!', 640, 390);
  }

  drawTitle(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 74px system-ui'; ctx.fillStyle = '#ffd23f';
    ctx.fillText('NEON DELTA', 640, 268);
    ctx.fillText('GRAND PRIX', 640, 348);
    ctx.font = '26px system-ui'; ctx.fillStyle = '#f8fafc';
    ctx.fillText('Three laps of the Delta Ring against three rivals.', 640, 410);
    ctx.fillText('Cross the checkered line first — fastest lap wins the bragging rights.', 640, 448);
    ctx.font = 'bold 30px system-ui'; ctx.fillStyle = '#4ade80';
    ctx.fillText('Press ENTER to race', 640, 522);
    ctx.font = '20px system-ui'; ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Steer with arrow keys or WASD. Stay off the grass: it is slow and slippery.', 640, 566);
  }

  drawFinish(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8,12,24,0.62)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const pos = world.position();
    ctx.font = 'bold 70px system-ui'; ctx.fillStyle = '#ffd23f';
    ctx.fillText(pos === 1 ? 'YOU WIN THE GRAND PRIX!' : `FINISH — ${pos}${['st', 'nd', 'rd', 'th'][pos - 1]} PLACE`, 640, 280);
    ctx.font = '28px system-ui'; ctx.fillStyle = '#f8fafc';
    ctx.fillText(`Race time ${fmt(world.player.finishTime || world.time)} · Best lap ${fmt(world.bestLap)}`, 640, 350);
    ctx.fillText('The finish line has been crossed — the result stands.', 640, 398);
    ctx.font = 'bold 26px system-ui'; ctx.fillStyle = '#4ade80';
    ctx.fillText('Press R to race again', 640, 470);
  }
}
