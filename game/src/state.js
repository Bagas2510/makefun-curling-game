// Pebble & Pine Curling — match state, sheet geometry and scoring.
// One top-down sheet: hack on the left, house on the right. All units are canvas pixels.
export const W = 1280, H = 800;
export const SHEET = { x: 56, y: 118, w: 952, h: 564 };
export const CENTER_Y = SHEET.y + SHEET.h / 2;          // 400
export const HACK = { x: 150, y: CENTER_Y };
export const HOUSE = { x: 856, y: CENTER_Y, rings: [148, 102, 56, 20] };
export const HOG_X = 308;                                // thrown stone must cross this
export const BACK_X = SHEET.x + SHEET.w;                 // 1008
export const STONE_R = 17;
export const ENDS = 4;
export const STONES_PER_END = 6;                         // per team, a brisk club match
export const TEAMS = [
  { id: 0, name: 'You', club: 'Pebble & Pine', color: '#0e7c86', light: '#35c4cf', dark: '#084a52' },
  { id: 1, name: 'AI Skip', club: 'Granite Foxes', color: '#d9532b', light: '#ff8a5c', dark: '#7e2a12' },
];

export function createMatch(difficulty = 1) {
  return {
    phase: 'title',            // title | aim | charge | sliding | aiThink | endScore | matchOver
    difficulty,                // 0 friendly, 1 club, 2 championship
    end: 1, hammer: 0,         // team with last stone; you start with it
    scores: [0, 0], endScores: [], // per-end [you, ai]
    stones: [], thrown: 0,     // stones thrown this end (both teams)
    turn: 1,                   // non-hammer throws first
    aimAngle: 0, curl: 0.55, power: 0, chargeDir: 1,
    brush: { x: 560, y: 400, px: 560, py: 400, speed: 0, active: false, effectiveness: 0 },
    trail: [], spray: [], ringsFx: [],
    message: 'Welcome to the Pebble & Pine Curling Club.',
    subMessage: 'Press Enter or click to start the match.',
    lastEvent: '', paused: false, muted: false, help: false,
    time: 0, phaseTime: 0, aiPlan: null, counting: [], winner: -1,
    seed: 1,
  };
}

export function stonesLeft(state, team) {
  const thrownBy = state.stones.filter(s => s.team === team && s.thrown).length
    + (state.removedCount ? state.removedCount[team] : 0);
  return STONES_PER_END - thrownBy;
}

export function resetEnd(state) {
  state.stones = [];
  state.removedCount = [0, 0];
  state.thrown = 0;
  state.turn = 1 - state.hammer;
  state.counting = [];
  state.trail = []; state.spray = [];
  state.phase = state.turn === 0 ? 'aim' : 'aiThink';
  state.phaseTime = 0;
  state.power = 0;
  state.message = `End ${state.end} of ${ENDS} — ${TEAMS[state.hammer].name} ${state.hammer === 0 ? 'have' : 'has'} the hammer.`;
  state.subMessage = state.turn === 0
    ? 'Aim with the mouse, Q/E for curl, hold Space for power.'
    : 'The AI skip is reading the ice…';
}

export function newStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, thrown: true, moving: false, crossedHog: false, id: Math.random().toString(36).slice(2, 8) };
}

// Real curling scoring: only the team with the stone closest to the button scores,
// one point per stone closer than the opponent's best. A stone counts in the house
// if any part of it touches the outer ring.
export function scoreEnd(state) {
  const inHouse = state.stones
    .map(s => ({ s, d: Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) }))
    .filter(o => o.d <= HOUSE.rings[0] + STONE_R)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const team = inHouse[0].s.team;
  const oppBest = inHouse.find(o => o.s.team !== team);
  const counting = inHouse.filter(o => o.s.team === team && (!oppBest || o.d < oppBest.d));
  return { team, points: counting.length, counting: counting.map(o => o.s) };
}

export function finishEnd(state) {
  const r = scoreEnd(state);
  const row = [0, 0];
  if (r.team >= 0) { row[r.team] = r.points; state.scores[r.team] += r.points; }
  state.endScores.push(row);
  state.counting = r.counting;
  state.phase = 'endScore'; state.phaseTime = 0;
  if (r.team === -1) {
    state.message = `End ${state.end} is blank — nobody scores.`;
    state.subMessage = `${TEAMS[state.hammer].name} keep${state.hammer === 0 ? '' : 's'} the hammer. Press Enter for the next end.`;
    // hammer stays on a blank end
  } else {
    state.message = `${TEAMS[r.team].name} score${r.team === 0 ? '' : 's'} ${r.points} in end ${state.end}!`;
    state.hammer = 1 - r.team; // hammer passes to the team that did not score
    state.subMessage = state.end >= ENDS
      ? 'Press Enter for the final result.'
      : `Hammer to ${TEAMS[state.hammer].name}. Press Enter for end ${state.end + 1}.`;
  }
  return r;
}

export function matchWinner(state) {
  if (state.scores[0] === state.scores[1]) return -1;
  return state.scores[0] > state.scores[1] ? 0 : 1;
}
