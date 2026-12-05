// Seeded star system: planets, stations, hazards and discoveries.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NAMES = [
  ['Vesperine', 'ocean world', '#3fa7d6', 'Bioluminescent tides answer the ship lights.'],
  ['Kestrel Minor', 'desert moon', '#d9a05b', 'Glass dunes ring like bells in the wind.'],
  ['Ondine', 'ice giant', '#9fd8e8', 'Methane auroras braid the polar sky.'],
  ['Brass Hollow', 'mining rock', '#b87333', 'Old survey beacons still blink in the shafts.'],
  ['Selene Deep', 'crater sea', '#7f9fc4', 'A black lake mirrors stars that are not overhead.'],
  ['Pyre', 'volcanic planet', '#e4572e', 'Lava rivers spell slow, bright rivers of script.'],
  ['Mothlight', 'fungal world', '#8ac926', 'Spore lanterns drift up to meet the hull.'],
  ['Cinder Vale', 'ash planet', '#8d6e63', 'Warm ash falls upward near the magnetic poles.'],
  ['Aurelia', 'ringed giant', '#f2c14e', 'Ring ice sings against the radiation shield.'],
  ['Nocturne', 'dark planet', '#5e548e', 'Something eclipses the stars in a perfect circle.'],
  ['Tidalock', 'locked world', '#2a9d8f', 'One shore is dawn forever; the other never thaws.'],
  ['Emberfall', 'comet nursery', '#ff8fa3', 'Young comets calve from a glowing reef of ice.'],
];

export function buildWorld(seed = 7) {
  const rng = makeRng(seed);
  const planets = NAMES.map(([name, kind, color, find], i) => {
    const angle = (i / NAMES.length) * Math.PI * 2 + rng() * 0.5;
    const dist = 700 + i * 260 + rng() * 240;
    return {
      id: i, name, kind, color, find,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist * 0.72,
      r: 46 + rng() * 58,
      ring: i === 8 || i === 2,
      science: 40 + Math.floor(rng() * 90),
      scanned: false,
      seed: Math.floor(rng() * 1e9),
    };
  });
  const stations = [0, 4, 8].map((pi, i) => ({
    id: i, name: ['Lantern Dock', 'Wayfarer Rest', 'Ember Exchange'][i],
    x: planets[pi].x + 260, y: planets[pi].y - 190, r: 30,
  }));
  const asteroids = Array.from({ length: 90 }, () => ({
    x: (rng() - 0.5) * 7600, y: (rng() - 0.5) * 5400,
    r: 10 + rng() * 30, spin: rng() * Math.PI * 2, seed: Math.floor(rng() * 1e9),
  }));
  const stars = Array.from({ length: 420 }, () => ({
    x: (rng() - 0.5) * 9000, y: (rng() - 0.5) * 6400,
    r: rng() * 1.8 + 0.4, warm: rng() > 0.72,
  }));
  return { planets, stations, asteroids, stars };
}
