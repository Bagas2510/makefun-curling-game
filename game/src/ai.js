// The AI skip: reads the house and picks a shot the way a club skip would —
// draw to the button, guard the counting stone, freeze, or take out the shot stone.
// Difficulty sets how much execution error is added to angle, weight and curl.
import { HACK, HOUSE, STONE_R, scoreEnd } from './state.js';
import { MIN_SPEED, MAX_SPEED, speedForDistance, houseDistance } from './physics.js';

const ERROR = [
  { angle: 0.016, power: 0.045, label: 'Friendly' },
  { angle: 0.009, power: 0.026, label: 'Club' },
  { angle: 0.0045, power: 0.014, label: 'Championship' },
];
export const DIFFICULTY_LABELS = ERROR.map(e => e.label);

function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }

// Aim a draw at (tx, ty): pick a curl and pre-compensate the aim line for the bend.
function drawShot(tx, ty, extra = 0) {
  const dist = Math.hypot(tx - HACK.x, ty - HACK.y);
  const curl = (ty >= HOUSE.y ? -1 : 1) * (0.35 + Math.random() * 0.4);
  // the stone bends toward curl's side, so aim off to the other side
  const bend = curl * 34;
  const angle = Math.atan2(ty - bend - HACK.y, tx - HACK.x);
  const speed = speedForDistance(dist + extra);
  return { angle, power: clampPower(speed), curl, kind: 'draw' };
}

function takeoutShot(target) {
  const dist = Math.hypot(target.x - HACK.x, target.y - HACK.y);
  const curl = (Math.random() < 0.5 ? -1 : 1) * 0.25;
  const bend = curl * 12; // hit weight runs straighter
  const angle = Math.atan2(target.y - bend - HACK.y, target.x - HACK.x);
  const speed = speedForDistance(dist) * 1.38; // enough to remove it and stay
  return { angle, power: clampPower(speed), curl, kind: 'takeout' };
}

function clampPower(speed) {
  return Math.max(0.05, Math.min(1, (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)));
}

export function planAiShot(state) {
  const me = 1, stones = state.stones;
  const mine = stones.filter(s => s.team === me);
  const theirs = stones.filter(s => s.team !== me).sort((a, b) => houseDistance(a) - houseDistance(b));
  const standing = scoreEnd(state);
  const myLastStone = state.thrown >= 11;
  const early = state.thrown < 4;
  let shot, call;

  const shotStone = theirs[0] && houseDistance(theirs[0]) <= HOUSE.rings[0] + STONE_R ? theirs[0] : null;
  const iAmCounting = standing.team === me;

  if (shotStone && !iAmCounting && Math.random() < 0.82) {
    shot = takeoutShot(shotStone);
    call = myLastStone ? 'Takeout for the end!' : 'Takeout — remove the shot stone.';
  } else if (iAmCounting && early && Math.random() < 0.7) {
    // guard in front of the house, on the line to our counting stone
    const c = standing.counting[0];
    shot = drawShot(HOUSE.x - 205, c.y + (Math.random() - 0.5) * 30);
    shot.kind = 'guard';
    call = 'Guard up — protect the counting stone.';
  } else if (mine.length && theirs.length && Math.random() < 0.3) {
    // freeze onto the opponent's best stone
    const t = theirs[0];
    shot = drawShot(t.x - STONE_R * 2 - 4, t.y);
    shot.kind = 'freeze';
    call = 'Freeze onto their stone.';
  } else {
    // draw to the button, tucked to a side if a guard is in the way
    const side = Math.random() < 0.5 ? -1 : 1;
    const guarded = stones.some(s => Math.abs(s.y - HOUSE.y) < 46 && s.x > HOUSE.x - 260 && s.x < HOUSE.x - 120);
    shot = drawShot(HOUSE.x + (Math.random() - 0.5) * 24, HOUSE.y + (guarded ? side * 52 : (Math.random() - 0.5) * 36));
    call = myLastStone ? 'Draw for the button with hammer.' : 'Draw to the button.';
  }

  const err = ERROR[state.difficulty] || ERROR[1];
  shot.angle += gauss() * err.angle;
  shot.power = Math.max(0.05, Math.min(1, shot.power + gauss() * err.power));
  shot.call = call;
  shot.sweep = Math.random() < 0.75; // the Foxes sweep their own stone
  return shot;
}
