// Canvas rendering: starfield, planets, ship, HUD, survey log and minimap.
import { makeRng } from './world.js';

export const W = 1280;
export const H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawScene(ctx, state) {
  const { ship, world, cam, time } = state;
  const grad = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 900);
  grad.addColorStop(0, '#0b1d3a');
  grad.addColorStop(0.55, '#071228');
  grad.addColorStop(1, '#03060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Nebula washes in world space.
  for (const [nx, ny, nr, col] of [[-1400, -700, 900, 'rgba(88,60,180,0.16)'], [1600, 500, 1000, 'rgba(20,140,160,0.13)'], [300, -1500, 800, 'rgba(220,90,120,0.10)']]) {
    const sx = nx - cam.x * 0.55 + W / 2;
    const sy = ny - cam.y * 0.55 + H / 2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, nr);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - nr, sy - nr, nr * 2, nr * 2);
  }

  for (const star of world.stars) {
    const sx = star.x - cam.x * 0.82 + W / 2;
    const sy = star.y - cam.y * 0.82 + H / 2;
    if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
    ctx.fillStyle = star.warm ? 'rgba(255,214,165,0.9)' : 'rgba(205,228,255,0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const toScreen = (x, y) => [x - cam.x + W / 2, y - cam.y + H / 2];

  // Route line to the nearest unscanned planet.
  const target = state.target;
  if (target && state.mode === 'play') {
    const [tx, ty] = toScreen(target.x, target.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(140,220,255,0.35)';
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
  }

  for (const rock of world.asteroids) {
    const [sx, sy] = toScreen(rock.x, rock.y);
    if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) continue;
    const rng = makeRng(rock.seed);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.spin + time * 0.02);
    ctx.fillStyle = '#5b5348';
    ctx.strokeStyle = '#8a7d68';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = rock.r * (0.65 + rng() * 0.5);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const planet of world.planets) {
    const [sx, sy] = toScreen(planet.x, planet.y);
    if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) continue;
    drawPlanet(ctx, planet, sx, sy, time);
    ctx.fillStyle = planet.scanned ? 'rgba(160,255,190,0.95)' : 'rgba(235,244,255,0.95)';
    ctx.font = '600 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.scanned ? `${planet.name} ✓` : planet.name, sx, sy - planet.r - 16);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(190,214,240,0.8)';
    ctx.fillText(planet.kind, sx, sy - planet.r + 2);
  }

  for (const station of world.stations) {
    const [sx, sy] = toScreen(station.x, station.y);
    if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 120) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, station.r, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#ffe3a3';
      ctx.fillRect(station.r - 4, -6, 26, 12);
    }
    ctx.restore();
    ctx.fillStyle = '#ffe3a3';
    ctx.font = '600 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(station.name, sx, sy - station.r - 18);
  }

  drawShip(ctx, ship, time);
  drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'over') drawOver(ctx, state);
}

function drawPlanet(ctx, planet, sx, sy, time) {
  const rng = makeRng(planet.seed);
  const glow = ctx.createRadialGradient(sx, sy, planet.r * 0.4, sx, sy, planet.r * 2.1);
  glow.addColorStop(0, planet.color + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - planet.r * 2.1, sy - planet.r * 2.1, planet.r * 4.2, planet.r * 4.2);

  if (planet.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(240,220,170,0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.r * 1.75, planet.r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,220,170,0.35)';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.r * 1.95, planet.r * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(sx - planet.r * 0.4, sy - planet.r * 0.45, planet.r * 0.1, sx, sy, planet.r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, planet.color);
  body.addColorStop(0.78, planet.color);
  body.addColorStop(1, '#26324d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, planet.r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const bx = sx + (rng() - 0.5) * planet.r * 1.7;
    const by = sy + (rng() - 0.5) * planet.r * 1.7;
    const br = planet.r * (0.12 + rng() * 0.3);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * 0.55, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const shade = ctx.createLinearGradient(sx - planet.r, sy, sx + planet.r, sy);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.32)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - planet.r, sy - planet.r, planet.r * 2, planet.r * 2);
  ctx.restore();

  if (planet.scanned) {
    ctx.strokeStyle = 'rgba(140,255,180,0.8)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.r + 14 + Math.sin(time * 2) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(ship.angle);
  if (ship.thrust > 0) {
    const flame = 26 + Math.sin(time * 40) * 7;
    const g = ctx.createLinearGradient(-16, 0, -16 - flame, 0);
    g.addColorStop(0, 'rgba(255,240,190,0.95)');
    g.addColorStop(0.4, 'rgba(255,150,60,0.8)');
    g.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-16 - flame, 0);
    ctx.lineTo(-14, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#7fb2e5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-8, -15);
  ctx.lineTo(-18, -22);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-18, 22);
  ctx.lineTo(-8, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffcf5c';
  ctx.beginPath();
  ctx.moveTo(6, -7);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 7);
  ctx.lineTo(-12, 16);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#57c7ff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (ship.scanPulse > 0) {
    ctx.strokeStyle = `rgba(120,230,255,${ship.scanPulse * 0.7})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, (1 - ship.scanPulse) * 320 + 40, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, label, value, max, color) {
  ctx.fillStyle = 'rgba(220,236,255,0.92)';
  ctx.font = '600 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(0, Math.min(1, value / max)) * w, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(`${Math.round(value)}`, x + w + 10, y + 11);
}

function drawHud(ctx, state) {
  const { ship, world, log } = state;
  ctx.fillStyle = 'rgba(6,14,30,0.72)';
  roundRect(ctx, 22, 20, 318, 196, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('DRIFTLIGHT SURVEY', 42, 56);
  bar(ctx, 42, 82, 220, 'FUEL', ship.fuel, 100, '#ffb454');
  bar(ctx, 42, 122, 220, 'HULL', ship.hull, 100, '#6ee7a0');
  ctx.fillStyle = 'rgba(220,236,255,0.95)';
  ctx.font = '600 17px Georgia, serif';
  ctx.fillText(`Science ${ship.science}   Sites ${ship.sites}/8`, 42, 172);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(190,214,240,0.9)';
  const speed = Math.hypot(ship.vx, ship.vy).toFixed(0);
  ctx.fillText(`Velocity ${speed} m/s   Day ${state.day}`, 42, 198);

  // Survey log.
  ctx.fillStyle = 'rgba(6,14,30,0.72)';
  roundRect(ctx, W - 392, 20, 370, 196, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('SURVEY LOG', W - 370, 52);
  ctx.font = '15px Georgia, serif';
  log.slice(-6).forEach((line, i) => {
    ctx.fillStyle = i === log.slice(-6).length - 1 ? '#ffffff' : 'rgba(205,226,250,0.82)';
    wrapText(ctx, line, W - 370, 82 + i * 24, 330, 19, 1);
  });

  // Minimap.
  const mx = W - 222;
  const my = H - 222;
  ctx.fillStyle = 'rgba(6,14,30,0.72)';
  roundRect(ctx, mx, my, 200, 200, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.stroke();
  const scale = 200 / 8200;
  for (const p of world.planets) {
    ctx.fillStyle = p.scanned ? '#7dffb0' : p.color;
    ctx.beginPath();
    ctx.arc(mx + 100 + p.x * scale, my + 100 + p.y * scale, p.scanned ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stations) {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(mx + 97 + s.x * scale, my + 97 + s.y * scale, 6, 6);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + 100 + ship.x * scale, my + 100 + ship.y * scale, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,236,255,0.9)';
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR CHART', mx + 100, my + 190);

  ctx.fillStyle = 'rgba(6,14,30,0.66)';
  roundRect(ctx, 22, H - 64, 560, 44, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(225,240,255,0.95)';
  ctx.font = '16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('W thrust · A/D turn · S brake · E scan / dock · mouse aims scan', 40, H - 36);

  if (state.prompt) {
    ctx.fillStyle = 'rgba(10,24,48,0.88)';
    roundRect(ctx, W / 2 - 270, H - 132, 540, 52, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)';
    ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '600 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, W / 2, H - 99);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3,8,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('DRIFTLIGHT', W / 2, 238);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText('S U R V E Y', W / 2, 306);
  ctx.fillStyle = 'rgba(235,244,255,0.96)';
  ctx.font = '23px Georgia, serif';
  ctx.fillText('Chart eight unknown worlds before fuel and hull run out.', W / 2, 372);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = 'rgba(205,226,250,0.92)';
  ctx.fillText('Thrust, drift, scan planets, dock to refuel, and mind the asteroids.', W / 2, 410);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(state.blink ? 'Press ENTER or click to launch' : '', W / 2, 486);
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(3,8,20,0.68)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? '#a7f3c5' : '#ffb3a7';
  ctx.font = '700 68px Georgia, serif';
  ctx.fillText(state.won ? 'SURVEY COMPLETE' : 'SIGNAL LOST', W / 2, 270);
  ctx.fillStyle = 'rgba(235,244,255,0.96)';
  ctx.font = '24px Georgia, serif';
  ctx.fillText(`Science ${state.ship.science} · Sites charted ${state.ship.sites}/8 · Days ${state.day}`, W / 2, 340);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Press R to fly again', W / 2, 420);
}
