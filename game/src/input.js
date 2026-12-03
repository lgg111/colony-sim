// EMBERHOLD — input: mouse (click to build, select colonists, set speed)
// and keyboard (B menu, Space pause, 1/2/3 speed, R restart, Esc cancel).

import { TILE, COLS, ROWS, BUILDINGS, BUILD_ORDER, MENU_W } from './config.js';
import { buildingAt, placeBuilding, cycleJob } from './world.js';

const MENU_X0 = COLS * TILE;

export function createInput(world, canvas) {
  const input = {
    mouse: { x: 0, y: 0 },
    takeStart() { return false; },
    takeRestart() { return false; },
    paused: false,
  };
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    const tx = Math.floor(input.mouse.x / TILE);
    const ty = Math.floor((input.mouse.y - 44) / TILE);
    if (world.placing && tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) world.ghost = { tx, ty };
    else world.ghost = null;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    handleClick(world, x, y);
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'b') world.buildMenuOpen = !world.buildMenuOpen;
    if (k === ' ') { world.speed = world.speed === 0 ? 1 : 0; e.preventDefault(); }
    if (k === '1') world.speed = 1;
    if (k === '2') world.speed = 2;
    if (k === '3') world.speed = 3;
    if (k === 'escape') { world.placing = null; world.selected = null; }
  });
  return input;
}

export function handleClick(world, x, y) {
  if (world.screen === 'title') { world.screen = 'play'; return; }
  if (world.screen === 'win' || world.screen === 'lose') return;
  // Speed buttons (top bar, right).
  const speeds = [0, 1, 2, 3];
  const w = COLS * TILE + MENU_W;
  let bx = w - 12 - speeds.length * 44;
  if (y >= 10 && y <= 34) {
    for (let i = 0; i < speeds.length; i += 1) {
      if (x >= bx && x <= bx + 40) { world.speed = speeds[i]; return; }
      bx += 44;
    }
  }
  // Build menu (right panel).
  if (world.buildMenuOpen && x >= MENU_X0 && y >= 44) {
    const idx = Math.floor((y - 44 - 38) / 58);
    if (idx >= 0 && idx < BUILD_ORDER.length) {
      const key = BUILD_ORDER[idx];
      world.placing = world.placing === key ? null : key;
      return;
    }
  }
  // The map.
  const tx = Math.floor(x / TILE);
  const ty = Math.floor((y - 44) / TILE);
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return;
  if (world.placing) {
    const err = placeBuilding(world, world.placing, tx, ty);
    if (!err) world.placing = null;
    else {
      world.event = err;
      world.eventTime = 2.5;
    }
    return;
  }
  // Select a colonist (click near one) to change their job.
  let best = null;
  let bestD = 22;
  for (const c of world.colonists) {
    const d = Math.hypot(c.x - x, c.y - 44 - (y - 44));
    const dd = Math.hypot(c.x - x, c.y - (y - 44));
    if (dd < bestD) { bestD = dd; best = c; }
  }
  if (best) {
    world.selected = { kind: 'colonist', ref: best };
    const job = cycleJob(world, best);
    world.event = `${best.name} is now a ${job} worker.`;
    world.eventTime = 2.5;
    return;
  }
  const b = buildingAt(world, tx, ty);
  if (b) {
    world.selected = { kind: 'building', ref: b };
    world.event = `${BUILDINGS[b.type].name}${b.done ? '' : ` — ${Math.round(b.progress * 100)}% built`}.`;
    world.eventTime = 2.5;
  }
}
