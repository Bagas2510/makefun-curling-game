// Pebble & Pine Curling Club — game flow and input.
// A complete match: aim, set the curl, charge the weight, release, then sweep
// your stone home against an AI skip over 4 ends with hammer and scoring.
import { W, H, HOUSE, CENTER_Y, ENDS, TEAMS, createMatch, resetEnd, finishEnd, matchWinner, newStone } from './state.js';
import { throwStone, stepPhysics } from './physics.js';
import { planAiShot } from './ai.js';
import { drawGame } from './render.js';
import * as sfx from './audio.js';

const state = createMatch(1);
const keys = new Set();
let mouse = { x: 760, y: 400, down: false };
let sweepSoundAt = 0;

function startMatch() {
  const keep = { difficulty: state.difficulty, muted: state.muted };
  Object.assign(state, createMatch(keep.difficulty), keep);
  resetEnd(state);
}
function nextTurn() {
  for (const s of state.stones) s.isThrown = false;
  if (state.thrown >= 12) {
    const r = finishEnd(state);
    if (r.team >= 0) sfx.scoreChime(r.points, state.muted); else sfx.blankTone(state.muted);
    return;
  }
  state.turn = 1 - state.turn;
  state.power = 0;
  if (state.turn === 0) {
    state.phase = 'aim';
    state.message = 'Your stone.';
    state.subMessage = 'Aim with the mouse, Q/E for curl, hold Space for weight — release to throw.';
  } else {
    state.phase = 'aiThink'; state.phaseTime = 0;
    state.aiPlan = planAiShot(state);
    state.message = 'AI skip to throw.';
    state.subMessage = state.aiPlan.call;
  }
}
function releaseThrow(team, angle, power, curl) {
  throwStone(state, team, angle, power, curl);
  state.phase = 'sliding'; state.phaseTime = 0;
  state.brush.active = false; state.brush.effectiveness = 0;
  sfx.release(state.muted);
  if (team === 0) {
    state.message = 'Stone away — sweep it home!';
    state.subMessage = 'Hold mouse / S and brush the ice just ahead of the stone: sweeping carries it farther and straightens the curl.';
  } else {
    state.message = 'Foxes stone away…';
    state.subMessage = state.aiPlan && state.aiPlan.sweep ? 'Their sweepers are on it.' : 'No sweep — they like the weight.';
  }
}

function sweepEffectiveness(dt) {
  const thrown = state.stones.find(s => s.isThrown);
  const b = state.brush;
  b.speed = Math.hypot(b.x - b.px, b.y - b.py) / Math.max(dt, 0.001);
  b.px = b.x; b.py = b.y;
  if (!thrown || Math.hypot(thrown.vx, thrown.vy) < 12) { b.active = false; return 0; }
  if (thrown.team === 1) {
    // AI sweepers track just ahead of their stone
    if (state.aiPlan && state.aiPlan.sweep) {
      const sp = Math.hypot(thrown.vx, thrown.vy) || 1;
      b.x = thrown.x + (thrown.vx / sp) * 44 + Math.sin(state.time * 26) * 16;
      b.y = thrown.y + (thrown.vy / sp) * 44;
      b.active = true;
      addTrail(b.x, b.y);
      return 0.55;
    }
    b.active = false; return 0;
  }
  const wantSweep = mouse.down || keys.has('s');
  if (!wantSweep) { b.active = false; b.effectiveness = 0; return 0; }
  b.x = mouse.x; b.y = mouse.y; b.active = true;
  addTrail(b.x, b.y);
  const sp = Math.hypot(thrown.vx, thrown.vy) || 1;
  const aheadX = thrown.x + (thrown.vx / sp) * 40, aheadY = thrown.y + (thrown.vy / sp) * 40;
  const dist = Math.hypot(b.x - aheadX, b.y - aheadY);
  const near = Math.max(0, 1 - dist / 150);
  const vigour = Math.min(1, 0.35 + b.speed / 900); // keyboard S sweeps at a steady club pace
  b.effectiveness = near * vigour;
  if (b.effectiveness > 0.1 && state.time - sweepSoundAt > 0.16) {
    sweepSoundAt = state.time; sfx.sweepSwish(state.muted);
    for (let i = 0; i < 3; i++) state.spray.push(sprayAt(b.x, b.y));
  }
  return b.effectiveness;
}
function addTrail(x, y) {
  state.trail.push({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 12, r: 13 + Math.random() * 9, life: 1 });
  if (state.trail.length > 260) state.trail.splice(0, state.trail.length - 260);
}
function sprayAt(x, y) {
  return { x, y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, r: 1.5 + Math.random() * 2.5, life: 0.8 };
}

export function update(dt) {
  if (state.paused) return;
  state.time += dt; state.phaseTime += dt;
  for (const t of state.trail) t.life -= dt * 0.22;
  state.trail = state.trail.filter(t => t.life > 0);
  for (const p of state.spray) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.6; }
  state.spray = state.spray.filter(p => p.life > 0);

  if (state.phase === 'aim') {
    if (keys.has('arrowleft') || keys.has('a')) state.aimAngle -= dt * 0.09;
    if (keys.has('arrowright') || keys.has('d')) state.aimAngle += dt * 0.09;
    if (keys.has('q')) state.curl = Math.max(-1, state.curl - dt * 1.4);
    if (keys.has('e')) state.curl = Math.min(1, state.curl + dt * 1.4);
    state.aimAngle = Math.max(-0.24, Math.min(0.24, state.aimAngle));
  } else if (state.phase === 'charge') {
    state.power += dt * 0.62 * state.chargeDir;
    if (state.power >= 1) { state.power = 1; state.chargeDir = -1; }
    if (state.power <= 0.04) { state.power = 0.04; state.chargeDir = 1; }
  } else if (state.phase === 'aiThink') {
    if (!state.aiPlan) { state.aiPlan = planAiShot(state); state.subMessage = state.aiPlan.call; }
    if (state.phaseTime > 1.15) {
      const p = state.aiPlan;
      releaseThrow(1, p.angle, p.power, p.curl);
    }
  } else if (state.phase === 'sliding') {
    const sweep = sweepEffectiveness(dt);
    const events = stepPhysics(state, dt, sweep);
    const thrown = state.stones.find(s => s.isThrown);
    sfx.setSlide(thrown ? Math.hypot(thrown.vx, thrown.vy) : 0, state.muted);
    for (const ev of events) {
      if (ev.type === 'hit') {
        sfx.click(ev.strength, state.muted);
        for (let i = 0; i < 8; i++) state.spray.push(sprayAt(ev.x, ev.y));
        state.lastEvent = 'Granite on granite!';
      } else if (ev.type === 'removed') {
        state.lastEvent = `${TEAMS[ev.stone.team].name} stone ${ev.why}.`;
        state.subMessage = state.lastEvent;
      }
    }
    if (events.some(e => e.type === 'stopped') && state.phaseTime > 0.4) {
      sfx.setSlide(0, state.muted);
      state.brush.active = false;
      nextTurn();
    }
  }
}

// ---- staged scenes for screenshots (?shot=cover|aim|score|title) ----
// Each stages a real mid-match position with the game's own state and renderer.
function place(team, x, y, angle = 0.6) {
  const s = newStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
}
export function stageShot(name) {
  Object.assign(state, createMatch(1));
  if (name === 'title') { state.phase = 'title'; return state; }
  state.end = 2; state.hammer = 0; state.scores = [2, 1]; state.endScores = [[2, 0]];
  state.removedCount = [0, 0];
  if (name === 'aim') {
    place(1, HOUSE.x - 8, CENTER_Y + 30); place(0, HOUSE.x + 44, CENTER_Y - 52);
    place(1, HOUSE.x - 196, CENTER_Y - 18); place(0, HOUSE.x - 70, CENTER_Y + 88);
    state.thrown = 4; state.turn = 0; state.phase = 'charge'; state.power = 0.46;
    state.aimAngle = -0.028; state.curl = 0.65;
    state.message = 'Your stone — draw around the guard.';
    state.subMessage = 'Hold Space for weight, release to throw. Q/E sets the curl.';
  } else if (name === 'score') {
    place(0, HOUSE.x - 14, CENTER_Y + 10); place(0, HOUSE.x + 52, CENTER_Y - 38);
    place(1, HOUSE.x - 84, CENTER_Y + 64); place(1, HOUSE.x + 96, CENTER_Y + 44);
    place(0, HOUSE.x - 210, CENTER_Y - 30); place(1, HOUSE.x - 40, CENTER_Y - 104);
    state.thrown = 12; state.endScores = [[2, 0], [2, 0]]; state.scores = [4, 1];
    state.counting = state.stones.filter(s => s.team === 0).slice(0, 2);
    state.phase = 'endScore'; state.turn = 0;
    state.message = 'You score 2 in end 2!';
    state.subMessage = 'Hammer to AI Skip. Press Enter for end 3.';
    state.hammer = 1;
  } else { // cover: a stone sliding home under the brush, house full of both colours
    place(1, HOUSE.x - 6, CENTER_Y + 34); place(0, HOUSE.x + 48, CENTER_Y - 46);
    place(1, HOUSE.x - 188, CENTER_Y - 22); place(0, HOUSE.x - 76, CENTER_Y + 92);
    place(1, HOUSE.x + 88, CENTER_Y + 78);
    const live = place(0, 586, CENTER_Y - 52, 1.2);
    live.isThrown = true; live.vx = 190; live.vy = 26; live.spin = 0.65; live.moving = true;
    state.thrown = 6; state.turn = 0; state.phase = 'sliding'; state.phaseTime = 1;
    state.brush = { x: 648, y: CENTER_Y - 46, px: 648, py: CENTER_Y - 46, speed: 600, active: true, effectiveness: 0.9 };
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      state.trail.push({ x: 400 + t * 238, y: CENTER_Y - 96 + t * 50 + Math.sin(t * 22) * 9, r: 15, life: 0.35 + t * 0.65 });
    }
    state.message = 'Stone away — sweep it home!';
    state.subMessage = 'Brushing ahead of the stone carries it farther and straightens the curl.';
  }
  return state;
}

// ---- browser wiring (skipped when imported headlessly for tests/screenshots) ----
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) stageShot(shot);
  window.__curling = { state, stageShot, update, draw: () => drawGame(ctx, state) };

  const toGame = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };
  canvas.addEventListener('mousemove', e => {
    const p = toGame(e); mouse.x = p.x; mouse.y = p.y;
    if (state.phase === 'aim') {
      state.aimAngle = Math.max(-0.24, Math.min(0.24, Math.atan2(p.y - CENTER_Y, Math.max(60, p.x - 150))));
    }
    if (state.phase === 'sliding' && state.turn === 0) { state.brush.x = p.x; state.brush.y = p.y; }
  });
  canvas.addEventListener('mousedown', e => {
    sfx.initAudio(); mouse.down = true;
    const p = toGame(e); mouse.x = p.x; mouse.y = p.y;
    if (state.phase === 'title' || state.phase === 'matchOver') startMatch();
    else if (state.phase === 'endScore') advanceEnd();
    else if (state.phase === 'aim') { state.phase = 'charge'; state.power = 0.04; state.chargeDir = 1; }
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
    if (state.phase === 'charge') releaseThrow(0, state.aimAngle, state.power, state.curl);
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (state.phase === 'aim') state.curl = Math.max(-1, Math.min(1, state.curl + Math.sign(e.deltaY) * 0.12));
  }, { passive: false });

  function advanceEnd() {
    if (state.end >= ENDS) {
      state.phase = 'matchOver'; state.winner = matchWinner(state);
      state.message = 'Match over.';
    } else {
      state.end++; resetEnd(state);
    }
  }
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    keys.add(k === ' ' ? 'space' : k);
    sfx.initAudio();
    if (k === 'n') state.muted = !state.muted;
    if (k === 'p') state.paused = !state.paused;
    if (k === 'r' && state.phase !== 'title') startMatch();
    if (['1', '2', '3'].includes(k)) { state.difficulty = Number(k) - 1; if (state.phase === 'title') state.subMessage = `AI difficulty set. Press Enter to start.`; }
    if (k === 'enter') {
      if (state.phase === 'title' || state.phase === 'matchOver') startMatch();
      else if (state.phase === 'endScore') advanceEnd();
    }
    if (k === ' ' && state.phase === 'aim' && !e.repeat) { state.phase = 'charge'; state.power = 0.04; state.chargeDir = 1; }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    keys.delete(k === ' ' ? 'space' : k);
    if (k === ' ' && state.phase === 'charge') releaseThrow(0, state.aimAngle, state.power, state.curl);
  });

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!shot) update(dt);
    drawGame(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
export { state };
