// EMBERHOLD — drawing. A top-down settlement that reads at a glance: the
// land, the buildings, the named colonists at work, the resources, the build
// menu and the day/season. Canvas 2D, no assets.

import {
  TILE, COLS, ROWS, FIELD, MENU_W, TERRAIN, TERRAIN_COLORS, BUILDINGS, BUILD_ORDER,
  RESOURCE_LABELS, RESOURCE_COLORS, RESOURCES, SEASONS, SCREEN_TITLE,
  SCREEN_PLAY, SCREEN_PAUSE, SCREEN_WIN, SCREEN_LOSE, FONT,
} from './config.js';
import { buildingAt, popCap, seasonName, isNight, storehouseTile } from './world.js';

export function render(ctx, world) {
  ctx.clearRect(0, 0, FIELD.width + MENU_W, FIELD.height);
  drawGround(ctx, world);
  drawBuildings(ctx, world);
  drawColonists(ctx, world);
  drawParticles(ctx, world);
  if (isNight(world) && world.screen !== SCREEN_TITLE) drawNight(ctx, world);
  drawHud(ctx, world);
  if (world.buildMenuOpen && world.screen === SCREEN_PLAY) drawBuildMenu(ctx, world);
  if (world.event) drawEvent(ctx, world);
  if (world.placing) drawGhost(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_PAUSE) drawCenter(ctx, world, 'PAUSED', 'Space to resume · B build menu · 1/2/3 speed');
  if (world.screen === SCREEN_WIN) drawCenter(ctx, world, 'THRIVING COLONY', world.winReason + ' — press R to play again');
  if (world.screen === SCREEN_LOSE) drawCenter(ctx, world, 'THE COLONY IS GONE', world.winReason + ' — press R to try again');
}

// ---- Ground ----

function drawGround(ctx, world) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = world.terrain[y][x];
      ctx.fillStyle = TERRAIN_COLORS[t];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      // Subtle checker for readability.
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
      if (t === TERRAIN.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x * TILE + 6, y * TILE + TILE / 2);
        ctx.lineTo(x * TILE + TILE - 6, y * TILE + TILE / 2);
        ctx.stroke();
      }
      if (t === TERRAIN.FIELD) {
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i += 1) {
          ctx.beginPath();
          ctx.moveTo(x * TILE + 4, y * TILE + i * 10);
          ctx.lineTo(x * TILE + TILE - 4, y * TILE + i * 10);
          ctx.stroke();
        }
      }
    }
  }
  // Grid lines.
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x += 1) {
    ctx.beginPath(); ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, FIELD.height); ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y += 1) {
    ctx.beginPath(); ctx.moveTo(0, y * TILE); ctx.lineTo(FIELD.width, y * TILE); ctx.stroke();
  }
  // Trees and rocks.
  for (const tree of world.trees) {
    if (tree.amount <= 0) continue;
    const cx = (tree.tx + 0.5) * TILE;
    const cy = (tree.ty + 0.5) * TILE;
    ctx.fillStyle = '#2e5a26';
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath(); ctx.arc(cx - 3, cy - 3, 9, 0, Math.PI * 2); ctx.fill();
  }
  for (const rock of world.rocks) {
    if (rock.amount <= 0) continue;
    const cx = (rock.tx + 0.5) * TILE;
    const cy = (rock.ty + 0.5) * TILE;
    ctx.fillStyle = '#6a6a62';
    ctx.beginPath(); ctx.arc(cx, cy + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a9a92';
    ctx.beginPath(); ctx.arc(cx - 3, cy - 2, 7, 0, Math.PI * 2); ctx.fill();
  }
  // The stockpile: a ring of crates by the fire.
  const s = storehouseTile();
  const sx = (s.tx + 0.5) * TILE;
  const sy = (s.ty + 0.5) * TILE;
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(sx - 26, sy + 12, 52, 12);
  ctx.fillStyle = '#a8763a';
  ctx.fillRect(sx - 26, sy + 12, 52, 4);
}

// ---- Buildings ----

function drawBuildings(ctx, world) {
  for (const b of world.buildings) {
    const x = b.tx * TILE;
    const y = b.ty * TILE;
    const def = BUILDINGS[b.type];
    if (!b.done) {
      // A construction site: posts and a progress bar.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = '#e8c88a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 8, y + 8, TILE - 16, TILE - 16);
      ctx.fillStyle = '#e8c88a';
      ctx.fillRect(x + 6, y + TILE - 10, (TILE - 12) * b.progress, 5);
      ctx.fillStyle = '#fff';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(b.progress * 100)}%`, x + TILE / 2, y + TILE / 2 + 4);
      continue;
    }
    ctx.fillStyle = def.color;
    ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
    // Roof line.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 3, y + 3, TILE - 6, 8);
    ctx.fillStyle = '#fff';
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, x + TILE / 2, y + TILE / 2 + 2);
    ctx.textBaseline = 'alphabetic';
    if (b.type === 'campfire') {
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 6 + Math.sin(world.gameTime * 4) * 1.5, 0, Math.PI * 2); ctx.fill();
    }
    if (b.type === 'farm') {
      ctx.fillStyle = '#7ac74a';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(x + 8 + i * 9, y + TILE - 12, 4, 8);
      }
    }
  }
}

// ---- Colonists ----

function drawColonists(ctx, world) {
  for (const c of world.colonists) {
    const bob = Math.abs(Math.sin(c.bobPhase)) * 2;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 9, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    // Body.
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(c.x, c.y - 4 - bob, 7, 0, Math.PI * 2); ctx.fill();
    // Head.
    ctx.fillStyle = '#f2c89a';
    ctx.beginPath(); ctx.arc(c.x, c.y - 12 - bob, 5, 0, Math.PI * 2); ctx.fill();
    // Carried goods.
    if (c.carry > 0 && c.carryType) {
      ctx.fillStyle = RESOURCE_COLORS[c.carryType];
      ctx.beginPath(); ctx.arc(c.x + 9, c.y - 8 - bob, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 8px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(c.carry), c.x + 9, c.y - 5 - bob);
    }
    // Name label.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(c.name).width + 8;
    ctx.fillRect(c.x - w / 2, c.y - 30 - bob, w, 12);
    ctx.fillStyle = '#fff';
    ctx.font = `600 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(c.name, c.x, c.y - 21 - bob);
    // Job dot.
    ctx.fillStyle = c.job === 'wood' ? '#b07a3a' : c.job === 'stone' ? '#9a9a9a' : c.job === 'farm' ? '#e8b23a' : '#7a5a9a';
    ctx.beginPath(); ctx.arc(c.x - 10, c.y - 24 - bob, 3, 0, Math.PI * 2); ctx.fill();
    // Selection ring.
    if (world.selected && world.selected.kind === 'colonist' && world.selected.ref === c) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y - 4, 14, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNight(ctx, world) {
  ctx.fillStyle = 'rgba(10,16,60,0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Campfire glow.
  const s = storehouseTile();
  const sx = (s.tx + 0.5) * TILE;
  const sy = (s.ty + 0.5) * TILE;
  const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
  g.addColorStop(0, 'rgba(255,176,46,0.35)');
  g.addColorStop(1, 'rgba(255,176,46,0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - 120, sy - 120, 240, 240);
}

// ---- HUD ----

function drawHud(ctx, world) {
  const w = FIELD.width + MENU_W;
  ctx.fillStyle = 'rgba(16,20,24,0.92)';
  ctx.fillRect(0, 0, w, 44);
  let x = 12;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('EMBERHOLD', x, 22);
  x += 118;
  for (const r of RESOURCES) {
    ctx.fillStyle = RESOURCE_COLORS[r];
    ctx.beginPath(); ctx.arc(x + 7, 22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(`${RESOURCE_LABELS[r]} ${Math.floor(world.resources[r])}`, x + 18, 22);
    x += 18 + ctx.measureText(`${RESOURCE_LABELS[r]} ${Math.floor(world.resources[r])}`).width + 22;
  }
  // Population.
  ctx.fillStyle = '#7ac74a';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`People ${world.colonists.length}/${popCap(world)}`, x, 22);
  x += ctx.measureText(`People ${world.colonists.length}/${popCap(world)}`).width + 22;
  // Day / season / time.
  const season = seasonName(world);
  ctx.fillStyle = '#fff';
  ctx.font = `700 14px ${FONT}`;
  const dayText = `Day ${world.day} · ${season}`;
  ctx.fillText(dayText, x, 22);
  x += ctx.measureText(dayText).width + 16;
  // Sun / moon dial.
  const cx = x + 12;
  const cy = 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.arc(cx, cy, 10, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + (1 - world.timeOfDay) * Math.PI;
  const px = cx + Math.cos(ang) * 10;
  const py = cy - Math.sin(ang) * 10;
  ctx.fillStyle = isNight(world) ? '#cfd8ff' : '#ffd94a';
  ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  // Speed controls (right side).
  const speeds = ['II', '1×', '2×', '3×'];
  let bx = w - 12 - speeds.length * 44;
  for (let i = 0; i < speeds.length; i += 1) {
    const active = (i === 0 && world.speed === 0) || (i > 0 && world.speed === i);
    ctx.fillStyle = active ? '#ffd94a' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, 10, 40, 24);
    ctx.fillStyle = active ? '#101418' : '#fff';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(speeds[i], bx + 20, 22);
    bx += 44;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Bottom hint bar.
  ctx.fillStyle = 'rgba(16,20,24,0.85)';
  ctx.fillRect(0, FIELD.height - 22, FIELD.width, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Click a building in the menu, then a tile, to build · Click a colonist to change their job · B menu · Space pause · 1/2/3 speed', 10, FIELD.height - 7);
  // Log (bottom-left, above the hint bar).
  ctx.font = `12px ${FONT}`;
  world.log.slice(-3).forEach((line, i) => {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(10, FIELD.height - 46 - i * 18, ctx.measureText(line).width + 12, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, 16, FIELD.height - 34 - i * 18);
  });
}

// ---- Build menu ----

function drawBuildMenu(ctx, world) {
  const x0 = FIELD.width;
  const y0 = 44;
  ctx.fillStyle = 'rgba(20,24,28,0.95)';
  ctx.fillRect(x0, y0, MENU_W, FIELD.height - y0);
  ctx.fillStyle = '#ffd94a';
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('BUILD', x0 + 12, y0 + 22);
  let y = y0 + 38;
  for (const key of BUILD_ORDER) {
    const def = BUILDINGS[key];
    const afford = Object.entries(def.cost).every(([r, n]) => world.resources[r] >= n);
    const active = world.placing === key;
    ctx.fillStyle = active ? '#ffd94a' : afford ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x0 + 8, y, MENU_W - 16, 52);
    ctx.fillStyle = def.color;
    ctx.fillRect(x0 + 16, y + 8, 36, 36);
    ctx.fillStyle = '#fff';
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(def.icon, x0 + 34, y + 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = active ? '#101418' : '#fff';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(def.name, x0 + 60, y + 18);
    ctx.fillStyle = active ? '#101418' : 'rgba(255,255,255,0.7)';
    ctx.font = `11px ${FONT}`;
    const cost = Object.entries(def.cost).map(([r, n]) => `${n} ${RESOURCE_LABELS[r]}`).join(' + ');
    ctx.fillText(cost, x0 + 60, y + 34);
    ctx.fillText(def.desc, x0 + 60, y + 47);
    y += 58;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('Houses raise the population cap.', x0 + 12, y + 6);
  ctx.fillText('Farms feed the colony; winter', x0 + 12, y + 22);
  ctx.fillText('starves it. Workshops turn', x0 + 12, y + 38);
  ctx.fillText('wood and stone into gold.', x0 + 12, y + 54);
  ctx.textAlign = 'left';
}

// ---- Event banner / ghost / screens ----

function drawEvent(ctx, world) {
  ctx.fillStyle = 'rgba(16,20,24,0.9)';
  const w = ctx.measureText(world.event).width + 32;
  ctx.fillRect((FIELD.width - w) / 2, 54, w, 30);
  ctx.fillStyle = '#ffd94a';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(world.event, FIELD.width / 2, 74);
  ctx.textAlign = 'left';
}

function drawGhost(ctx, world) {
  if (!world.ghost) return;
  const { tx, ty } = world.ghost;
  const def = BUILDINGS[world.placing];
  const ok = !buildingAt(world, tx, ty) && world.terrain[ty] && world.terrain[ty][tx] !== TERRAIN.WATER;
  ctx.fillStyle = ok ? 'rgba(122,199,74,0.5)' : 'rgba(232,90,90,0.5)';
  ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
  ctx.fillStyle = '#fff';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(def.name, tx * TILE + TILE / 2, ty * TILE - 6);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,14,18,0.72)';
  ctx.fillRect(0, 0, FIELD.width + MENU_W, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('EMBERHOLD', (FIELD.width + MENU_W) / 2, FIELD.height / 2 - 60);
  ctx.fillStyle = '#fff';
  ctx.font = `20px ${FONT}`;
  ctx.fillText('A colony sim: raise a settlement, feed it, and see the winter through.', (FIELD.width + MENU_W) / 2, FIELD.height / 2 - 22);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Click to begin · B opens the build menu · colonists work on their own — tell them what to build', (FIELD.width + MENU_W) / 2, FIELD.height / 2 + 12);
  ctx.textAlign = 'left';
}

function drawCenter(ctx, world, title, sub) {
  ctx.fillStyle = 'rgba(10,14,18,0.72)';
  ctx.fillRect(0, 0, FIELD.width + MENU_W, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(title, (FIELD.width + MENU_W) / 2, FIELD.height / 2 - 10);
  ctx.fillStyle = '#fff';
  ctx.font = `17px ${FONT}`;
  ctx.fillText(sub, (FIELD.width + MENU_W) / 2, FIELD.height / 2 + 26);
  ctx.textAlign = 'left';
}
