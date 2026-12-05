// Driftlight Survey: thrust, drift, scan eight worlds, dock, survive.
import { buildWorld } from './world.js';
import { drawScene, W, H } from './render.js';
import { blip, chime, thud } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const keys = new Set();
let mouse = { x: W / 2 + 200, y: H / 2 };

function freshState() {
  const world = buildWorld(seed);
  return {
    mode: 'title',
    world,
    ship: { x: -520, y: 260, vx: 0, vy: 0, angle: -0.5, thrust: 0, fuel: 100, hull: 100, science: 0, sites: 0, scanPulse: 0 },
    cam: { x: -520, y: 260 },
    log: ['Survey begins beyond Lantern Dock.', 'Eight worlds await a first chart.'],
    day: 1,
    elapsed: 0,
    prompt: '',
    target: null,
    won: false,
    blink: true,
  };
}

let state = freshState();

function nearest(list, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const item of list) {
    const d = Math.hypot(item.x - state.ship.x, item.y - state.ship.y) - (item.r || 0);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 24) state.log.shift();
}

function scanPlanet(planet) {
  planet.scanned = true;
  state.ship.sites += 1;
  state.ship.science += planet.science;
  state.ship.scanPulse = 1;
  logLine(`${planet.name}: ${planet.find}`);
  logLine(`+${planet.science} science (${state.ship.sites}/8 sites).`);
  chime();
  if (state.ship.sites >= 8) {
    state.won = true;
    state.mode = 'over';
  }
}

function dock(station) {
  const cost = Math.min(state.ship.science, 30);
  state.ship.science -= cost;
  state.ship.fuel = 100;
  state.ship.hull = Math.min(100, state.ship.hull + 45);
  state.ship.vx *= 0.2;
  state.ship.vy *= 0.2;
  logLine(`Docked at ${station.name}: fuel full, hull patched (-${cost} science).`);
  blip(520);
}

function interact() {
  if (state.mode !== 'play') return;
  const planet = nearest(state.world.planets.filter((p) => !p.scanned), 190);
  if (planet) { scanPlanet(planet); return; }
  const station = nearest(state.world.stations, 150);
  if (station) dock(station);
}

function start() {
  if (state.mode === 'title') {
    state.mode = 'play';
    logLine('Engines lit. Follow the dashed route.');
    blip(660);
  }
}

function restart() {
  state = freshState();
  state.mode = 'play';
}

addEventListener('keydown', (event) => {
  keys.add(event.key.toLowerCase());
  if (event.key === 'Enter') start();
  if (event.key.toLowerCase() === 'e') interact();
  if (event.key.toLowerCase() === 'r' && state.mode === 'over') restart();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse = {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
});
canvas.addEventListener('click', () => {
  if (state.mode === 'title') start();
  else interact();
});

function update(dt) {
  const ship = state.ship;
  state.elapsed += dt;
  state.day = 1 + Math.floor(state.elapsed / 75);
  state.blink = Math.floor(state.elapsed * 1.6) % 2 === 0;
  ship.scanPulse = Math.max(0, ship.scanPulse - dt * 0.7);
  if (state.mode !== 'play') return;

  const turn = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  ship.angle += turn * 2.5 * dt;
  ship.thrust = 0;
  if ((keys.has('w') || keys.has('arrowup')) && ship.fuel > 0) {
    ship.thrust = 1;
    ship.vx += Math.cos(ship.angle) * 230 * dt;
    ship.vy += Math.sin(ship.angle) * 230 * dt;
    ship.fuel = Math.max(0, ship.fuel - dt * 2.1);
  }
  if (keys.has('s') || keys.has('arrowdown')) {
    ship.vx *= Math.pow(0.25, dt);
    ship.vy *= Math.pow(0.25, dt);
    ship.fuel = Math.max(0, ship.fuel - dt * 0.7);
  }
  // Gentle gravity from the nearest planet makes approaches a decision.
  const near = nearest(state.world.planets, 520);
  if (near) {
    const dx = near.x - ship.x;
    const dy = near.y - ship.y;
    const d = Math.max(90, Math.hypot(dx, dy));
    ship.vx += (dx / d) * 26 * dt * (near.r / 70);
    ship.vy += (dy / d) * 26 * dt * (near.r / 70);
  }
  ship.vx *= Math.pow(0.92, dt);
  ship.vy *= Math.pow(0.92, dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  state.cam.x += (ship.x - state.cam.x) * Math.min(1, dt * 4);
  state.cam.y += (ship.y - state.cam.y) * Math.min(1, dt * 4);

  for (const rock of state.world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.r + 18 && !rock.hitAt) {
      rock.hitAt = state.elapsed;
      ship.hull = Math.max(0, ship.hull - 9);
      ship.vx += (ship.x - rock.x) * 1.6;
      ship.vy += (ship.y - rock.y) * 1.6;
      logLine('Asteroid strike! Hull patched by the crew.');
      thud();
    }
    if (rock.hitAt && state.elapsed - rock.hitAt > 4) rock.hitAt = 0;
  }

  const unscanned = state.world.planets.filter((p) => !p.scanned);
  state.target = nearest(unscanned, 1e9);
  const planet = nearest(unscanned, 190);
  const station = nearest(state.world.stations, 150);
  state.prompt = planet
    ? `Press E to scan ${planet.name} (+${planet.science} science)`
    : station
      ? `Press E to dock at ${station.name} (refuel + repair)`
      : ship.fuel < 22
        ? 'Fuel low — find a gold dock on the star chart.'
        : '';

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8) {
    state.mode = 'over';
    logLine('Tanks dry. The survey light fades.');
  }
  if (ship.hull <= 0) {
    state.mode = 'over';
    logLine('Hull breached. Escape pods away.');
  }
}

// Deterministic screenshot poses: real game states, arranged for the camera.
function poseForShot() {
  const planets = state.world.planets;
  if (shot === 'start') {
    state.mode = 'title';
    state.ship.x = planets[0].x - 430;
    state.ship.y = planets[0].y + 30;
    state.ship.angle = -0.35;
    state.ship.thrust = 1;
  } else if (shot === 'play') {
    state.mode = 'play';
    planets[0].scanned = true;
    planets[4].scanned = true;
    state.ship.sites = 2;
    state.ship.science = 168;
    state.ship.fuel = 63;
    state.ship.hull = 82;
    state.ship.x = planets[1].x - 430;
    state.ship.y = planets[1].y + 40;
    state.ship.angle = -0.3;
    state.ship.vx = 90;
    state.ship.vy = -24;
    state.ship.thrust = 1;
    state.ship.scanPulse = 0.55;
    state.log = [
      'Vesperine: Bioluminescent tides answer the ship lights.',
      '+84 science (1/8 sites).',
      'Selene Deep: A black lake mirrors unknown stars.',
      '+84 science (2/8 sites).',
      'Route set for Kestrel Minor, desert moon.',
    ];
    state.prompt = 'Press E to scan Kestrel Minor (+92 science)';
    state.target = planets[1];
    state.day = 3;
  } else if (shot === 'end') {
    state.mode = 'play';
    planets.forEach((p, i) => { p.scanned = i < 7; });
    state.ship.sites = 7;
    state.ship.science = 612;
    state.ship.fuel = 38;
    state.ship.hull = 71;
    state.ship.x = planets[8].x - 470;
    state.ship.y = planets[8].y + 60;
    state.ship.angle = -0.38;
    state.ship.thrust = 1;
    state.ship.scanPulse = 0.8;
    state.log = [
      'Mothlight: Spore lanterns drift up to meet the hull.',
      'Nocturne: Something eclipses the stars in a circle.',
      'Tidalock: One shore is dawn forever.',
      'Final approach to Aurelia, ringed giant.',
    ];
    state.prompt = 'Press E to scan Aurelia — last site (+118 science)';
    state.target = planets[8];
    state.day = 9;
  }
  state.cam.x = state.ship.x;
  state.cam.y = state.ship.y;
}
if (shot) poseForShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  drawScene(ctx, { ...state, time: now / 1000 });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
