// Rendering: the whole club scene on one canvas — top-down sheet with the house,
// both teams' granite stones, the brush and its polished trail, and a scoreboard
// panel that always shows the end, the hammer and the score.
import { W, H, SHEET, CENTER_Y, HACK, HOUSE, HOG_X, STONE_R, ENDS, STONES_PER_END, TEAMS, stonesLeft } from './state.js';
import { predictPath } from './physics.js';
import { DIFFICULTY_LABELS } from './ai.js';

const FONT = '"Segoe UI", "Noto Sans", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}
function circle(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}
function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
// deterministic pebble speckle so the ice looks the same every frame
function speckle(ctx) {
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  ctx.fillStyle = 'rgba(120,170,200,0.16)';
  for (let i = 0; i < 900; i++) {
    const x = SHEET.x + rnd() * SHEET.w, y = SHEET.y + rnd() * SHEET.h;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 500; i++) {
    const x = SHEET.x + rnd() * SHEET.w, y = SHEET.y + rnd() * SHEET.h;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = s * (1 - i * 0.24), top = y - s * 1.5 + i * s * 0.42;
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + w / 2, top + s * 0.62); ctx.lineTo(x - w / 2, top + s * 0.62);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(x - s * 0.07, y - s * 0.28, s * 0.14, s * 0.3);
}
function bunting(ctx, x0, x1, y) {
  const cols = ['#0e7c86', '#f6c453', '#e04b3a', '#35c4cf', '#f4f9fc'];
  ctx.strokeStyle = 'rgba(220,240,250,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x0, y);
  for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, y + Math.sin((x - x0) / (x1 - x0) * Math.PI * 6) * 3 + 3);
  ctx.stroke();
  let i = 0;
  for (let x = x0 + 14; x < x1 - 8; x += 34, i++) {
    const yy = y + Math.sin((x - x0) / (x1 - x0) * Math.PI * 6) * 3 + 3;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.moveTo(x - 9, yy); ctx.lineTo(x + 9, yy); ctx.lineTo(x, yy + 17); ctx.closePath(); ctx.fill();
  }
}
function drawSheet(ctx, state) {
  // arena floor and boards
  const floor = ctx.createLinearGradient(0, 0, 0, H);
  floor.addColorStop(0, '#1a3a4d'); floor.addColorStop(0.5, '#122b3c'); floor.addColorStop(1, '#081826');
  ctx.fillStyle = floor; ctx.fillRect(0, 0, W, H);
  // floodlight glows in the arena corners
  for (const [gx, gy] of [[70, 60], [1210, 60], [70, 750], [1210, 750]]) {
    const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 260);
    glow.addColorStop(0, 'rgba(190,230,255,0.20)'); glow.addColorStop(1, 'rgba(190,230,255,0)');
    circle(ctx, gx, gy, 260, glow);
  }
  // pine boards around the ice, with plank seams and a gold trim line
  rr(ctx, SHEET.x - 18, SHEET.y - 18, SHEET.w + 36, SHEET.h + 36, 22);
  ctx.fillStyle = '#4a331e'; ctx.fill();
  rr(ctx, SHEET.x - 12, SHEET.y - 12, SHEET.w + 24, SHEET.h + 24, 18);
  const wood = ctx.createLinearGradient(0, SHEET.y - 12, 0, SHEET.y + SHEET.h + 12);
  wood.addColorStop(0, '#8a653c'); wood.addColorStop(0.5, '#75522e'); wood.addColorStop(1, '#5d4128');
  ctx.fillStyle = wood; ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,10,0.35)'; ctx.lineWidth = 1.4;
  for (let x = SHEET.x + 30; x < SHEET.x + SHEET.w; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.y - 11); ctx.lineTo(x, SHEET.y - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, SHEET.y + SHEET.h + 1); ctx.lineTo(x, SHEET.y + SHEET.h + 11); ctx.stroke();
  }
  rr(ctx, SHEET.x - 12, SHEET.y - 12, SHEET.w + 24, SHEET.h + 24, 18);
  ctx.strokeStyle = 'rgba(246,196,83,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // ice
  const ice = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  ice.addColorStop(0, '#eef7fc'); ice.addColorStop(0.45, '#dceef8'); ice.addColorStop(0.8, '#c9e4f3'); ice.addColorStop(1, '#bcdcf0');
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 12);
  ctx.fillStyle = ice; ctx.fill();
  // diagonal sheen bands so the sheet reads as glossy ice, not flat paper
  ctx.save();
  for (const [sx, sw, a] of [[120, 130, 0.10], [430, 80, 0.08], [600, 90, 0.09]]) {
    ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(SHEET.x + sx, SHEET.y + SHEET.h); ctx.lineTo(SHEET.x + sx + 190, SHEET.y);
    ctx.lineTo(SHEET.x + sx + 190 + sw, SHEET.y); ctx.lineTo(SHEET.x + sx + sw, SHEET.y + SHEET.h);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  speckle(ctx);
  // painted club crest under the ice at centre sheet
  ctx.save(); ctx.globalAlpha = 0.16;
  pine(ctx, 452, CENTER_Y + 58, 92, '#14606e');
  text(ctx, 'PEBBLE & PINE', 452, CENTER_Y + 96, 21, '#14606e', 'center', '900');
  ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.13;
  text(ctx, 'EST. 2026 · CLUB CHAMPIONSHIP', 452, SHEET.y + 52, 15, '#14606e', 'center', '800');
  text(ctx, 'GRANITE FOXES · PEBBLE & PINE', 452, SHEET.y + SHEET.h - 38, 15, '#8a3a2a', 'center', '800');
  ctx.restore();
  // brushed trail: polished streaks left by the brush
  for (const t of state.trail) {
    ctx.globalAlpha = Math.max(0, t.life) * 0.35;
    circle(ctx, t.x, t.y, t.r, '#ffffff');
  }
  ctx.globalAlpha = 1;
  // lines: centre, tee, hog, back, hack
  ctx.strokeStyle = 'rgba(30,90,140,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.x + 8, CENTER_Y); ctx.lineTo(SHEET.x + SHEET.w - 8, CENTER_Y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y + 14); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h - 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,60,50,0.8)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(HOG_X, SHEET.y + 10); ctx.lineTo(HOG_X, SHEET.y + SHEET.h - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.x + SHEET.w - 6, SHEET.y + 10); ctx.lineTo(SHEET.x + SHEET.w - 6, SHEET.y + SHEET.h - 10); ctx.stroke();
  text(ctx, 'HOG LINE', HOG_X - 8, SHEET.y + 26, 13, 'rgba(170,50,40,0.9)', 'right', '700');
  text(ctx, 'BACK LINE', SHEET.x + SHEET.w - 14, SHEET.y + 26, 13, 'rgba(170,50,40,0.9)', 'right', '700');
  // the house: four rings and the button, with a soft shadow and gloss
  circle(ctx, HOUSE.x + 5, HOUSE.y + 8, HOUSE.rings[0], 'rgba(20,60,90,0.20)');
  const ringColors = ['#2b6cb0', '#f4f9fc', '#c53030', '#f4f9fc'];
  HOUSE.rings.forEach((r, i) => circle(ctx, HOUSE.x, HOUSE.y, r, ringColors[i], 'rgba(20,60,90,0.35)', 2));
  ctx.save(); ctx.globalAlpha = 0.20; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[0] - 16, Math.PI * 1.08, Math.PI * 1.52); ctx.stroke();
  ctx.restore();
  circle(ctx, HOUSE.x, HOUSE.y, 7, '#c53030', '#ffffff', 2);
  text(ctx, 'THE HOUSE', HOUSE.x, HOUSE.y + HOUSE.rings[0] + 24, 14, 'rgba(25,70,105,0.85)', 'center', '800');
  // hack (starting footholds)
  ctx.fillStyle = '#33424f';
  rr(ctx, HACK.x - 26, HACK.y - 30, 14, 24, 4); ctx.fill();
  rr(ctx, HACK.x - 26, HACK.y + 6, 14, 24, 4); ctx.fill();
  text(ctx, 'HACK', HACK.x - 19, HACK.y + 52, 12, 'rgba(25,70,105,0.8)', 'center', '700');
  // club banner along the top board, party bunting along the bottom board
  text(ctx, '❄  PEBBLE & PINE CURLING CLUB  ❄', SHEET.x + SHEET.w / 2, SHEET.y - 13, 15, '#ffe9b0', 'center', '800');
  bunting(ctx, SHEET.x + 26, SHEET.x + SHEET.w - 26, SHEET.y + SHEET.h + 3);
}

export function drawStone(ctx, s, highlight) {
  ctx.save();
  ctx.translate(s.x, s.y);
  circle(ctx, 3, 5, STONE_R, 'rgba(15,45,65,0.28)');            // shadow
  const g = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  g.addColorStop(0, '#9fb4c0'); g.addColorStop(0.55, '#5d7280'); g.addColorStop(1, '#33424f');
  circle(ctx, 0, 0, STONE_R, g, '#1d2b36', 2);                  // granite body
  circle(ctx, 0, 0, STONE_R - 4.5, null, 'rgba(230,242,248,0.55)', 2); // running band
  const team = TEAMS[s.team];
  circle(ctx, 0, 0, 10.5, team.color, team.dark, 2);            // handle disc
  ctx.rotate(s.angle);
  rr(ctx, -3.2, -11, 6.4, 22, 3); ctx.fillStyle = team.light; ctx.fill(); // handle grip
  circle(ctx, 0, -11, 3.4, team.dark);
  ctx.restore();
  circle(ctx, s.x - 6, s.y - 8, 3.2, 'rgba(255,255,255,0.75)');  // specular glint
  if (highlight) {
    ctx.save();
    ctx.setLineDash([6, 5]); ctx.lineWidth = 3; ctx.strokeStyle = '#f6c453';
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// A stylised curler seen from the side: cap, team jacket, trousers, broom.
// pose: 'stand' (skip watching), 'sweep' (leaning on the brush), 'throw'
// (crouched delivery), 'cheer' (arms up after scoring).
function drawCurler(ctx, x, y, teamIdx, pose, flip = 1) {
  const t = TEAMS[teamIdx];
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
  circle(ctx, 2, 34, 17, 'rgba(15,45,65,0.22)');                       // shadow
  ctx.strokeStyle = '#26313c'; ctx.lineWidth = 7;
  if (pose === 'throw') {
    ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(-22, 30); ctx.stroke();   // trailing leg
    ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(12, 24); ctx.lineTo(16, 33); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(-9, 33); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 8); ctx.lineTo(11, 33); ctx.stroke();
  }
  const lean = pose === 'sweep' ? 0.42 : pose === 'throw' ? 0.55 : 0.06;
  ctx.save(); ctx.translate(0, 10); ctx.rotate(lean);
  rr(ctx, -10, -26, 21, 38, 9); ctx.fillStyle = t.color; ctx.fill();        // jacket
  rr(ctx, -10, -6, 21, 7, 3); ctx.fillStyle = t.light; ctx.fill();          // stripe
  circle(ctx, 2, -34, 9.5, '#f0c297', 'rgba(90,50,20,0.4)', 1.5);           // head
  ctx.beginPath(); ctx.arc(2, -36, 9.5, Math.PI, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = t.dark; ctx.fill();                                        // cap
  ctx.fillRect(8, -38, 11, 3.4);                                             // cap brim
  ctx.strokeStyle = t.dark; ctx.lineWidth = 6;
  if (pose === 'cheer') {
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-20, -38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -18); ctx.lineTo(23, -38); ctx.stroke();
  } else if (pose === 'throw') {
    ctx.beginPath(); ctx.moveTo(8, -14); ctx.lineTo(26, 8); ctx.stroke();   // delivery arm
    ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-18, 2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(8, -14); ctx.lineTo(20, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-14, 2); ctx.stroke();
  }
  ctx.restore();
  if (pose !== 'throw' && pose !== 'cheer') {                                // broom
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(19, -8); ctx.lineTo(27, 30); ctx.stroke();
    rr(ctx, 16, 28, 24, 8, 3); ctx.fillStyle = t.dark; ctx.fill();
  }
  ctx.restore();
}

function drawBrush(ctx, state) {
  const b = state.brush;
  if (state.phase !== 'sliding') return;
  drawCurler(ctx, b.x + 34, b.y - 52, state.turn, 'sweep', 1);
  const wob = b.active ? Math.sin(state.time * 40) * 7 : 0;
  ctx.save();
  ctx.translate(b.x, b.y + wob * 0.4);
  ctx.rotate(-0.5 + wob * 0.012);
  // handle trailing up-left, brush head on the ice
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-86, -64); ctx.stroke();
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-86, -64); ctx.stroke();
  rr(ctx, -30, -9, 60, 18, 7); ctx.fillStyle = b.active ? '#0e7c86' : '#47626e'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,255,0.85)'; ctx.lineWidth = 2;
  for (let i = -24; i <= 24; i += 8) { ctx.beginPath(); ctx.moveTo(i, 8); ctx.lineTo(i + wob * 0.5, 17); ctx.stroke(); }
  ctx.restore();
  if (b.active && b.effectiveness > 0.05) {
    text(ctx, 'SWEEP! HARD!', b.x - 78, b.y - 52, 16, '#0a5a63', 'center', '900');
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const power = state.phase === 'charge' ? state.power : 0.52;
  const pts = predictPath(state.aimAngle, power, state.curl);
  ctx.save();
  pts.forEach((p, i) => {
    ctx.globalAlpha = 0.25 + 0.6 * (i / pts.length);
    circle(ctx, p.x, p.y, 4.5, TEAMS[0].color);
  });
  ctx.globalAlpha = 1;
  const end = pts[pts.length - 1];
  ctx.setLineDash([5, 4]); ctx.lineWidth = 2.5; ctx.strokeStyle = TEAMS[0].dark;
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // the stone waiting in the hack
  drawStone(ctx, { team: 0, x: HACK.x, y: HACK.y, angle: state.curl * 0.8 }, false);
  text(ctx, state.curl > 0.08 ? 'curl ↷' : state.curl < -0.08 ? 'curl ↶' : 'straight',
    HACK.x + 6, HACK.y - 46, 15, TEAMS[0].dark, 'left', '800');
}

function hammerIcon(ctx, x, y, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-2.5, -2, 5, 22);
  rr(ctx, -11, -13, 22, 12, 3); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, state) {
  const px = 1032, pw = 224;
  rr(ctx, px, 92, pw, 616, 16); ctx.fillStyle = 'rgba(10,32,46,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,225,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'SCOREBOARD', px + pw / 2, 122, 17, '#cfe8f5', 'center', '900');
  text(ctx, `END ${Math.min(state.end, ENDS)} of ${ENDS}`, px + pw / 2, 150, 21, '#ffffff', 'center', '900');
  // hammer
  const hammerTeam = TEAMS[state.hammer];
  hammerIcon(ctx, px + 52, 182, '#f6c453');
  text(ctx, `Hammer: ${hammerTeam.name}`, px + 72, 182, 16, '#f6c453', 'left', '800');
  // big score
  TEAMS.forEach((t, i) => {
    const y = 224 + i * 58;
    circle(ctx, px + 34, y, 15, t.color, t.dark, 2);
    text(ctx, t.name, px + 58, y - 9, 16, '#ffffff', 'left', '800');
    text(ctx, t.club, px + 58, y + 11, 12, '#9fc6da', 'left', '600');
    text(ctx, String(state.scores[i]), px + pw - 30, y, 40, '#ffffff', 'right', '900');
  });
  // per-end table
  const ty = 356;
  text(ctx, 'End', px + 26, ty, 13, '#9fc6da', 'left', '700');
  text(ctx, 'You', px + 128, ty, 13, TEAMS[0].light, 'center', '800');
  text(ctx, 'AI', px + 182, ty, 13, TEAMS[1].light, 'center', '800');
  for (let e = 0; e < ENDS; e++) {
    const y = ty + 24 + e * 24;
    const row = state.endScores[e];
    const current = e === state.end - 1 && state.phase !== 'matchOver';
    if (current) { rr(ctx, px + 12, y - 11, pw - 24, 22, 6); ctx.fillStyle = 'rgba(53,196,207,0.18)'; ctx.fill(); }
    text(ctx, String(e + 1), px + 26, y, 14, '#e8f4fa', 'left', '700');
    text(ctx, row ? String(row[0]) : '·', px + 128, y, 14, '#ffffff', 'center', '800');
    text(ctx, row ? String(row[1]) : '·', px + 182, y, 14, '#ffffff', 'center', '800');
  }
  // stones remaining pips
  const sy = ty + 24 + ENDS * 24 + 22;
  text(ctx, 'Stones left', px + 26, sy, 13, '#9fc6da', 'left', '700');
  TEAMS.forEach((t, i) => {
    const left = Math.max(0, stonesLeft(state, i));
    for (let k = 0; k < STONES_PER_END; k++) {
      circle(ctx, px + 118 + k * 17, sy + i * 22, 7, k < left ? t.color : 'rgba(255,255,255,0.14)', t.dark, 1.5);
    }
  });
  // power meter
  const my = sy + 54;
  text(ctx, 'Weight (power)', px + 26, my, 13, '#9fc6da', 'left', '700');
  rr(ctx, px + 26, my + 14, pw - 52, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  if (state.phase === 'charge' || state.phase === 'aim') {
    const p = state.phase === 'charge' ? state.power : 0;
    const grad = ctx.createLinearGradient(px + 26, 0, px + pw - 26, 0);
    grad.addColorStop(0, '#35c4cf'); grad.addColorStop(0.62, '#f6c453'); grad.addColorStop(1, '#e04b3a');
    rr(ctx, px + 26, my + 14, Math.max(10, (pw - 52) * p), 16, 8); ctx.fillStyle = grad; ctx.fill();
    // draw-weight marker: the power that stops on the button
    const mx = px + 26 + (pw - 52) * 0.42;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx, my + 10); ctx.lineTo(mx, my + 34); ctx.stroke();
    text(ctx, 'draw', mx, my + 44, 11, '#cfe8f5', 'center', '700');
  }
  // curl dial
  const cy = my + 74;
  text(ctx, 'Curl', px + 26, cy, 13, '#9fc6da', 'left', '700');
  rr(ctx, px + 26, cy + 12, pw - 52, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  circle(ctx, px + pw / 2 + state.curl * (pw / 2 - 34), cy + 17, 9, TEAMS[0].light, TEAMS[0].dark, 2);
  text(ctx, '↶ Q', px + 26, cy + 36, 12, '#9fc6da', 'left', '700');
  text(ctx, 'E ↷', px + pw - 26, cy + 36, 12, '#9fc6da', 'right', '700');
  text(ctx, `${DIFFICULTY_LABELS[state.difficulty]} AI · ${state.muted ? 'sound off (N)' : 'sound on (N)'}`,
    px + pw / 2, 694, 12, '#7fa8bc', 'center', '600');
}

function drawBanner(ctx, state) {
  rr(ctx, 56, 18, 952, 58, 14); ctx.fillStyle = 'rgba(10,32,46,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,225,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const turnTeam = TEAMS[state.turn];
  if (state.phase === 'aim' || state.phase === 'charge' || state.phase === 'sliding' || state.phase === 'aiThink') {
    circle(ctx, 92, 47, 15, turnTeam.color, turnTeam.dark, 2);
  }
  text(ctx, state.message, 118, 38, 20, '#ffffff', 'left', '800');
  text(ctx, state.subMessage, 118, 62, 14.5, '#a9d2e6', 'left', '600');
  text(ctx, `END ${Math.min(state.end, ENDS)}/${ENDS}   ·   YOU ${state.scores[0]} — ${state.scores[1]} AI`,
    992, 47, 17, '#f6c453', 'right', '900');
}

function drawOverlay(ctx, state) {
  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(6,22,34,0.72)'; ctx.fillRect(0, 0, W, H);
    rr(ctx, 290, 150, 700, 470, 24);
    const card = ctx.createLinearGradient(290, 150, 290, 620);
    card.addColorStop(0, '#14405c'); card.addColorStop(0.55, '#0d2f45'); card.addColorStop(1, '#082233');
    ctx.fillStyle = card; ctx.fill();
    ctx.strokeStyle = '#35c4cf'; ctx.lineWidth = 3; ctx.stroke();
    // house rings glowing behind the title, pines along the card's foot
    ctx.save(); ctx.globalAlpha = 0.16;
    circle(ctx, 640, 252, 104, '#2b6cb0'); circle(ctx, 640, 252, 72, '#f4f9fc');
    circle(ctx, 640, 252, 40, '#c53030'); circle(ctx, 640, 252, 12, '#f4f9fc');
    ctx.restore();
    for (const [px2, ps] of [[330, 34], [372, 46], [908, 46], [950, 34]]) pine(ctx, px2, 612, ps, 'rgba(20,90,80,0.85)');
    bunting(ctx, 322, 958, 166);
    drawStone(ctx, { team: 0, x: 368, y: 252, angle: 0.7 }, false);
    drawStone(ctx, { team: 1, x: 912, y: 252, angle: 2.2 }, false);
    text(ctx, '🥌 PEBBLE & PINE', 640, 222, 52, '#ffffff', 'center', '900');
    text(ctx, 'C U R L I N G   C L U B', 640, 268, 24, '#35c4cf', 'center', '800');
    text(ctx, 'You (teal) vs the Granite Foxes AI (red) — 4 ends, 6 stones each.', 640, 318, 18, '#d7ecf7', 'center');
    text(ctx, 'Closest stone to the button scores. Sweep to carry your stone farther', 640, 348, 17, '#a9d2e6', 'center');
    text(ctx, 'and hold its line. Last stone of the end is the hammer — use it well.', 640, 374, 17, '#a9d2e6', 'center');
    const lines = [
      'Mouse — aim        ←/→ — fine aim        Q / E — curl',
      'Hold SPACE (or mouse) — charge weight, release to throw',
      'While it slides: hold mouse / S and brush ahead of the stone to sweep',
      '1 / 2 / 3 — AI difficulty        R — restart        N — sound        P — pause',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 424 + i * 32, 16.5, '#e8f4fa', 'center', '600'));
    rr(ctx, 490, 548, 300, 48, 24); ctx.fillStyle = '#0e7c86'; ctx.fill();
    text(ctx, '▶  ENTER — THROW FIRST STONE', 640, 572, 17, '#ffffff', 'center', '900');
  }
  if (state.phase === 'matchOver') {
    ctx.fillStyle = 'rgba(6,22,34,0.66)'; ctx.fillRect(0, 0, W, H);
    rr(ctx, 340, 210, 600, 340, 24); ctx.fillStyle = 'rgba(12,38,55,0.97)'; ctx.fill();
    ctx.strokeStyle = '#f6c453'; ctx.lineWidth = 3; ctx.stroke();
    const w = state.winner;
    text(ctx, w === -1 ? '🤝 A DRAWN MATCH' : w === 0 ? '🏆 YOU WIN THE CLUB CUP!' : '🦊 THE FOXES TAKE IT', 640, 290, 36, '#ffffff', 'center', '900');
    text(ctx, `Final score — You ${state.scores[0]} : ${state.scores[1]} AI Skip`, 640, 348, 24, '#f6c453', 'center', '800');
    text(ctx, state.endScores.map((r, i) => `End ${i + 1}: ${r[0]}–${r[1]}`).join('    '), 640, 396, 17, '#d7ecf7', 'center');
    text(ctx, 'Press Enter or R for a rematch — the hammer starts with you.', 640, 452, 17, '#a9d2e6', 'center');
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(6,22,34,0.6)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED — press P to resume', 640, 400, 34, '#ffffff', 'center', '900');
  }
}

export function drawGame(ctx, state) {
  drawSheet(ctx, state);
  drawAim(ctx, state);
  // the two skips watch from the far corners; the thrower crouches in the hack
  if (state.phase !== 'title') {
    drawCurler(ctx, SHEET.x + SHEET.w - 42, SHEET.y + 96, 0,
      state.phase === 'endScore' && state.hammer === 1 ? 'cheer' : 'stand', -1);
    drawCurler(ctx, SHEET.x + SHEET.w - 42, SHEET.y + SHEET.h - 62, 1, 'stand', -1);
    if (state.phase === 'aim' || state.phase === 'charge') {
      drawCurler(ctx, HACK.x - 46, HACK.y + 6, 0, 'throw', 1);
    }
  }
  const counting = new Set(state.counting || []);
  for (const s of state.stones) {
    if (s.moving && Math.hypot(s.vx || 0, s.vy || 0) > 60) {
      ctx.save(); ctx.strokeStyle = 'rgba(70,150,190,0.45)'; ctx.lineWidth = 3;
      for (const off of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.moveTo(s.x - 22, s.y + off); ctx.lineTo(s.x - 62 - Math.abs(off) * 2, s.y + off * 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawStone(ctx, s, counting.has(s));
  }
  // ice spray from collisions and sweeping
  for (const p of state.spray) {
    ctx.globalAlpha = Math.max(0, p.life);
    circle(ctx, p.x, p.y, p.r, '#ffffff');
  }
  ctx.globalAlpha = 1;
  drawBrush(ctx, state);
  drawBanner(ctx, state);
  drawPanel(ctx, state);
  // bottom hint strip
  text(ctx, 'Mouse aim · Q/E curl · hold Space = weight, release = throw · hold mouse/S + brush = sweep · R restart · N sound · P pause',
    532, 724, 14.5, '#8fb8cc', 'center', '600');
  drawOverlay(ctx, state);
}
