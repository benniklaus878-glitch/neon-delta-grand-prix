// Canvas renderer for Neon Delta Grand Prix.
// Two cameras: a chase camera that follows the player, and an overview
// camera that fits the whole Delta Ring on screen (the title screen and
// the V track view). The HUD always shows lap, position, speed and times,
// plus a live minimap of the whole circuit with every car on it.
import { LAPS_TO_WIN, PAINT, ROAD_HALF, VIEW, WORLD_H, WORLD_W } from './config.js';
import { SCREEN_FINISH, SCREEN_TITLE } from './world.js';

function fmtTime(t) {
  if (!t || t <= 0) return '--:--.-';
  const mins = Math.floor(t / 60);
  const secs = t - mins * 60;
  return mins + ':' + secs.toFixed(1).padStart(4, '0');
}

function ordinal(n) {
  return ['st', 'nd', 'rd', 'th'][Math.min(3, n - 1)];
}

export class Renderer {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
  }

  draw(world) {
    const { ctx } = this;
    const overview = world.screen === SCREEN_TITLE || world.overview;
    ctx.fillStyle = '#2e7a3e';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.save();
    if (overview) {
      const scale = Math.min((VIEW.w - 30) / WORLD_W, (VIEW.h - 30) / WORLD_H);
      ctx.translate((VIEW.w - WORLD_W * scale) / 2, (VIEW.h - WORLD_H * scale) / 2);
      ctx.scale(scale, scale);
    } else {
      const camX = Math.max(0, Math.min(WORLD_W - VIEW.w, world.player.x - VIEW.w / 2));
      const camY = Math.max(0, Math.min(WORLD_H - VIEW.h, world.player.y - VIEW.h / 2));
      this.drawGrassStripes(camX);
      ctx.translate(-camX, -camY);
    }
    this.drawScene(world, overview);
    ctx.restore();
    this.drawHud(world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(world);
    if (world.screen === SCREEN_FINISH) this.drawFinish(world);
    if (world.screen === 'race' && world.countdown > 0) this.drawCountdown(world);
  }

  drawGrassStripes(camX) {
    const { ctx } = this;
    ctx.fillStyle = '#2a7139';
    const stripe = 110;
    const first = Math.floor(camX / stripe);
    for (let i = first; i < first + VIEW.w / stripe + 2; i += 1) {
      if (i % 2 === 0) ctx.fillRect(i * stripe - camX, 0, stripe, VIEW.h);
    }
  }

  drawScene(world, overview) {
    const { ctx } = this;
    for (const item of world.scenery) {
      ctx.fillStyle = item.bush ? '#17542a' : '#6f6a63';
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
      ctx.fill();
      if (item.bush) {
        ctx.fillStyle = '#1d6b34';
        ctx.beginPath();
        ctx.arc(item.x - 3, item.y - 4, item.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    this.drawTrack(world);
    this.drawGrandstand(world);
    // Skid marks: dark stamps the drifting tyres leave on the asphalt.
    for (const mark of world.skids) {
      ctx.fillStyle = 'rgba(12,12,14,' + (0.5 * (1 - mark.age / 7)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of world.particles) {
      ctx.fillStyle = 'rgba(235,235,235,' + (0.6 * (1 - p.age / p.ttl)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const byProgress = [...world.cars].sort((a, b) => a.prog - b.prog);
    for (const car of byProgress) this.drawCar(world, car, overview);
  }

  centrePath(world) {
    const { ctx } = this;
    const s = world.centre.samples;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
  }

  drawTrack(world) {
    const { ctx } = this;
    const s = world.centre.samples;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.centrePath(world);
    ctx.lineWidth = ROAD_HALF * 2 + 18;
    ctx.strokeStyle = '#e8e8e8';
    ctx.stroke();
    // Alternating red and white kerb segments on both edges.
    ctx.lineWidth = 10;
    for (let i = 0; i < s.length; i += 4) {
      const p = s[i];
      const q = s[(i + 2) % s.length];
      ctx.strokeStyle = (i / 4) % 2 === 0 ? '#d43d2a' : '#f4f4f4';
      for (const side of [1, -1]) {
        const off = (ROAD_HALF + 9) * side;
        ctx.beginPath();
        ctx.moveTo(p.x - p.ty * off, p.y + p.tx * off);
        ctx.lineTo(q.x - q.ty * off, q.y + q.tx * off);
        ctx.stroke();
      }
    }
    this.centrePath(world);
    ctx.lineWidth = ROAD_HALF * 2;
    ctx.strokeStyle = '#3b4048';
    ctx.stroke();
    this.centrePath(world);
    ctx.setLineDash([26, 34]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f2c230';
    ctx.stroke();
    ctx.setLineDash([]);
    // Checkered start/finish line across sample zero.
    const start = s[0];
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(Math.atan2(start.ty, start.tx));
    const cols = 8;
    const cell = (ROAD_HALF * 2) / cols;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f7f7f7' : '#101216';
        ctx.fillRect(-ROAD_HALF + col * cell, -11 + row * 11, cell, 11);
      }
    }
    ctx.restore();
  }

  drawGrandstand(world) {
    const { ctx } = this;
    const start = world.centre.samples[0];
    const gx = start.x - start.ty * (ROAD_HALF + 120);
    const gy = start.y + start.tx * (ROAD_HALF + 120);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(Math.atan2(start.ty, start.tx));
    ctx.fillStyle = '#20365e';
    ctx.beginPath();
    ctx.roundRect(-340, -30, 680, 60, 10);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('DELTA RING · NEON GRAND PRIX', 0, 11);
    ctx.restore();
  }

  // One silhouette per shape index, so the field reads at a glance:
  // 0 sleek arrow, 1 big rear wing, 2 wide body, 3 short hatch.
  // In the overview the cars are drawn larger than scale, map-style, so
  // the whole field stays readable with the whole circuit.
  drawCar(world, car, overview) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading + car.slip);
    if (overview) ctx.scale(1.8, 1.8);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14161a';
    const tyreW = car.shape === 2 ? 10 : 8;
    ctx.fillRect(-17, -18, 11, tyreW);
    ctx.fillRect(-17, 18 - tyreW, 11, tyreW);
    ctx.fillRect(7, -18, 11, tyreW);
    ctx.fillRect(7, 18 - tyreW, 11, tyreW);
    // Brake lights flare before the body is drawn over their mounts.
    if (car.braking) {
      ctx.fillStyle = 'rgba(255,60,60,0.35)';
      ctx.beginPath();
      ctx.roundRect(-31, -13, 9, 26, 4);
      ctx.fill();
    }
    ctx.fillStyle = car.colour;
    if (car.shape === 0) {
      ctx.beginPath();
      ctx.roundRect(-23, -11, 40, 22, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -11);
      ctx.lineTo(27, 0);
      ctx.lineTo(12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#17202b';
      ctx.beginPath();
      ctx.roundRect(-4, -7, 13, 14, 5);
      ctx.fill();
    } else if (car.shape === 1) {
      ctx.beginPath();
      ctx.roundRect(-21, -12, 42, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#26292f';
      ctx.fillRect(-28, -17, 6, 34);
      ctx.fillStyle = car.colour;
      ctx.fillRect(-29, -17, 3, 34);
      ctx.fillStyle = '#17202b';
      ctx.beginPath();
      ctx.roundRect(-2, -8, 14, 16, 5);
      ctx.fill();
    } else if (car.shape === 2) {
      ctx.beginPath();
      ctx.roundRect(-22, -14, 44, 28, 9);
      ctx.fill();
      ctx.fillStyle = '#17202b';
      ctx.beginPath();
      ctx.roundRect(-5, -10, 16, 20, 6);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(-18, -12, 36, 24, 10);
      ctx.fill();
      ctx.fillStyle = '#17202b';
      ctx.beginPath();
      ctx.roundRect(-11, -8, 14, 16, 5);
      ctx.fill();
      ctx.fillStyle = car.colour;
      ctx.fillRect(-21, -12, 4, 24);
    }
    ctx.fillStyle = '#a8d8ea';
    ctx.fillRect(7, -6, 4, 12);
    if (car.braking) {
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(-24, -11, 4, 6);
      ctx.fillRect(-24, 5, 4, 6);
    }
    ctx.restore();
    // Name tag floats above the car, unrotated; sized up in the overview
    // so the grid reads from across the whole circuit.
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.font = overview ? 'bold 27px system-ui' : 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.lineWidth = overview ? 6 : 3;
    ctx.strokeStyle = 'rgba(10,12,18,0.85)';
    const label = car === world.player ? 'YOU' : car.name;
    const tagY = overview ? -64 : -26;
    ctx.strokeText(label, 0, tagY);
    ctx.fillStyle = car === world.player ? '#ffffff' : car.colour;
    ctx.fillText(label, 0, tagY);
    ctx.restore();
  }

  panel(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(10,14,26,0.8)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34,211,238,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // The whole circuit in miniature, with a dot for every car: the track's
  // shape is on screen for the entire race.
  drawMinimap(world) {
    const { ctx } = this;
    const x0 = VIEW.w - 264;
    const y0 = VIEW.h - 196;
    this.panel(x0, y0, 248, 180);
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('DELTA RING', x0 + 14, y0 + 22);
    const s = world.centre.samples;
    const scale = Math.min(216 / WORLD_W, 128 / WORLD_H);
    const ox = x0 + 124 - (WORLD_W * scale) / 2;
    const oy = y0 + 100 - (WORLD_H * scale) / 2;
    ctx.beginPath();
    for (let i = 0; i < s.length; i += 4) {
      const px = ox + s[i].x * scale;
      const py = oy + s[i].y * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#9aa3ad';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of world.cars) {
      const px = ox + car.x * scale;
      const py = oy + car.y * scale;
      ctx.beginPath();
      ctx.arc(px, py, car === world.player ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = car.colour;
      ctx.fill();
      if (car === world.player) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  drawHud(world) {
    const { ctx } = this;
    const p = world.player;
    this.panel(16, 14, 292, 112);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.font = 'bold 29px system-ui';
    ctx.fillText('LAP ' + world.playerLap() + ' / ' + LAPS_TO_WIN, 34, 56);
    ctx.font = '19px system-ui';
    ctx.fillText('POS ' + world.place() + ' / 4', 34, 88);
    ctx.fillText('TIME ' + fmtTime(world.time), 34, 116);
    this.panel(966, 14, 298, 112);
    const kmh = Math.round(Math.abs(p.speed) * 0.9);
    ctx.font = 'bold 50px system-ui';
    ctx.fillStyle = PAINT.player;
    ctx.textAlign = 'center';
    ctx.fillText(String(kmh), 1115, 74);
    ctx.font = '17px system-ui';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('km/h', 1115, 100);
    ctx.font = '15px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('LAST ' + fmtTime(world.lastLap), 984, 118);
    ctx.fillText('BEST ' + fmtTime(world.bestLap), 1096, 118);
    if (p.drifting) {
      ctx.font = 'bold 20px system-ui';
      ctx.fillStyle = '#22d3ee';
      ctx.textAlign = 'center';
      ctx.fillText('DRIFT!', 1115, 152);
    }
    this.drawMinimap(world);
    if (p.offroad && world.screen === 'race') {
      ctx.font = 'bold 24px system-ui';
      ctx.fillStyle = '#f87171';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK!', 640, 664);
    }
    ctx.font = '15px system-ui';
    ctx.fillStyle = 'rgba(248,250,252,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText('Arrows / WASD drive · V track view · Enter start · R restart · M mute', 640, 692);
  }

  drawCountdown(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(6,8,16,0.35)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.font = 'bold 120px system-ui';
    ctx.fillStyle = '#22d3ee';
    ctx.textAlign = 'center';
    const n = Math.ceil(world.countdown);
    ctx.fillText(n > 0 ? String(n) : 'GO!', 640, 400);
  }

  drawTitle(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(6,8,16,0.5)';
    ctx.fillRect(0, 52, VIEW.w, 252);
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px system-ui';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('NEON DELTA', 640, 140);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('GRAND PRIX', 640, 216);
    ctx.font = '23px system-ui';
    ctx.fillText('Three laps of the Delta Ring against Vex, Mira and Otto.', 640, 262);
    ctx.font = '20px system-ui';
    ctx.fillStyle = '#a5f3fc';
    ctx.fillText('Drift the corners · Brake early, brake lights flare · Live minimap · Photo-finish results board', 640, 292);
    ctx.font = 'bold 28px system-ui';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('Press ENTER or click to race', 640, 620);
    ctx.font = '19px system-ui';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Arrows or WASD to drive — the grass is slow, stay on the black.', 640, 656);
  }

  drawFinish(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(6,8,16,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    const place = world.place();
    ctx.font = 'bold 54px system-ui';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(place === 1 ? 'VICTORY AT THE DELTA RING!' : 'FINISHED ' + place + ordinal(place) + ' OF 4', 640, 150);
    // Results board on the left: the whole field, finishers by time, the
    // rest by lap — and the player's car stays visible beside it.
    this.panel(56, 190, 500, 240);
    ctx.font = 'bold 22px system-ui';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('RESULTS — DELTA RING', 306, 228);
    const rows = world.standings();
    rows.forEach((car, i) => {
      const y = 268 + i * 40;
      ctx.fillStyle = car.colour;
      ctx.beginPath();
      ctx.roundRect(86, y - 16, 22, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 21px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText((i + 1) + '  ' + car.name, 122, y + 2);
      ctx.textAlign = 'right';
      ctx.font = '21px system-ui';
      ctx.fillText(car.done ? fmtTime(car.doneTime) : 'on lap ' + Math.min(LAPS_TO_WIN, car.lap), 528, y + 2);
      ctx.textAlign = 'center';
    });
    ctx.font = '24px system-ui';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('Your race time ' + fmtTime(world.player.doneTime || world.time) + ' · Best lap ' + fmtTime(world.bestLap), 640, 486);
    ctx.font = 'bold 24px system-ui';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('Press R to race again', 640, 540);
  }
}
