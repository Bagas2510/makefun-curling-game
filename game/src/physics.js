// Stone physics: ice friction, curl from rotation, elastic stone-on-stone collisions,
// and sweeping, which polishes the pebble ahead of a stone so it slides farther
// and curls less. Distances are tuned so a draw to the button is a mid-power throw.
import { HACK, HOUSE, HOG_X, BACK_X, SHEET, CENTER_Y, STONE_R, newStone } from './state.js';

export const FRICTION = 58;          // px/s^2 of deceleration on unswept ice
export const MIN_SPEED = 150, MAX_SPEED = 475;

export function powerToSpeed(power) { return MIN_SPEED + power * (MAX_SPEED - MIN_SPEED); }
export function speedForDistance(dist, friction = FRICTION) { return Math.sqrt(2 * friction * dist); }

export function throwStone(state, team, angle, power, curl) {
  const speed = powerToSpeed(power);
  const s = newStone(team, HACK.x, HACK.y);
  s.vx = Math.cos(angle) * speed;
  s.vy = Math.sin(angle) * speed;
  s.spin = curl;                       // -1..1, sign is the curl direction
  s.moving = true;
  s.isThrown = true;
  state.stones.push(s);
  state.thrown++;
  return s;
}

// Simulate a ghost stone (no collisions) for the aiming guide.
export function predictPath(angle, power, curl, steps = 90) {
  const pts = [];
  let x = HACK.x, y = HACK.y;
  const speed = powerToSpeed(power);
  let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
  const dt = 1 / 30;
  for (let i = 0; i < steps; i++) {
    const sp = Math.hypot(vx, vy);
    if (sp < 6) break;
    const lat = curlAccel(curl, sp);
    const px = -vy / sp, py = vx / sp;
    vx += px * lat * dt; vy += py * lat * dt;
    const dec = Math.max(0, sp - FRICTION * dt) / sp;
    vx *= dec; vy *= dec;
    x += vx * dt; y += vy * dt;
    if (i % 2 === 0) pts.push({ x, y });
    if (x > BACK_X || Math.abs(y - CENTER_Y) > SHEET.h / 2) break;
  }
  pts.push({ x, y });
  return pts;
}

function curlAccel(spin, speed) {
  // Curl bites hardest as the stone slows: a slow stone bends, a fast one runs straight.
  return spin * 16 * Math.max(0, 1 - speed / 520);
}

// Advance every moving stone by dt. sweep is 0..1 effectiveness on the thrown stone.
// Returns events: {type:'hit', strength} | {type:'removed', stone, why} | {type:'stopped'}
export function stepPhysics(state, dt, sweep = 0) {
  const events = [];
  const sub = 4, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of state.stones) {
      const sp = Math.hypot(s.vx, s.vy);
      if (sp <= 0) { s.moving = false; continue; }
      const swept = s.isThrown && sweep > 0;
      const friction = FRICTION * (swept ? 1 - 0.48 * sweep : 1);
      const lat = curlAccel(s.spin, sp) * (swept ? 1 - 0.55 * sweep : 1);
      const px = -s.vy / sp, py = s.vx / sp;
      s.vx += px * lat * h; s.vy += py * lat * h;
      const sp2 = Math.hypot(s.vx, s.vy);
      const dec = Math.max(0, sp2 - friction * h) / sp2;
      s.vx *= dec; s.vy *= dec;
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      if (s.x > HOG_X) s.crossedHog = true;
      s.moving = Math.hypot(s.vx, s.vy) > 4;
      if (!s.moving) { s.vx = 0; s.vy = 0; }
    }
    // collisions: equal masses, restitution 0.92, exchange the normal component
    const arr = state.stones;
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i], b = arr[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const van = a.vx * nx + a.vy * ny, vbn = b.vx * nx + b.vy * ny;
      const rel = van - vbn;
      if (rel <= 0) continue;
      const rest = 0.92, impulse = rel * (1 + rest) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin = a.spin * 0.35; a.spin *= 0.55;
      a.moving = b.moving = true;
      events.push({ type: 'hit', strength: Math.min(1, rel / 260), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  // out of play: through the back, off the side, or a thrown stone that never crossed the hog line
  for (const s of [...state.stones]) {
    const still = Math.hypot(s.vx, s.vy) === 0;
    let why = null;
    if (s.x - STONE_R > BACK_X) why = 'through the house and out the back';
    else if (Math.abs(s.y - CENTER_Y) > SHEET.h / 2 + STONE_R) why = 'off the side of the sheet';
    else if (still && s.isThrown && !s.crossedHog) why = 'short of the hog line — burned stone';
    if (why) {
      state.stones = state.stones.filter(o => o !== s);
      if (state.removedCount) state.removedCount[s.team]++;
      events.push({ type: 'removed', stone: s, why });
    }
  }
  if (!state.stones.some(s => Math.hypot(s.vx, s.vy) > 0)) events.push({ type: 'stopped' });
  return events;
}

export function houseDistance(s) { return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y); }
