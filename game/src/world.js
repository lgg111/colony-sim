// EMBERHOLD — the simulation: a settlement on a grid, named colonists who
// walk to work and carry resources home, buildings that rise over days, and
// seasons that change what the land gives. Deterministic for a seed.

import {
  TILE, COLS, ROWS, DAY_LENGTH, SEASONS, SEASON_DAYS, TERRAIN,
  BUILDINGS, COLONIST_NAMES, JOBS, WIN_POPULATION, START_RESOURCES,
  FOOD_PER_COLONIST_PER_DAY, GATHER_TIME, CARRY_CAPACITY, WALK_SPEED,
  SCREEN_PLAY,
} from './config.js';
import { makeRng, pick, clamp, dist } from './random.js';

export const EVENT_WIN = 1;
export const EVENT_LOSE = 2;

const STOREHOUSE = { tx: 12, ty: 7 }; // the colony's heart, where goods land

export function createWorld(seed) {
  const rng = makeRng(seed);
  const terrain = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row = [];
    for (let x = 0; x < COLS; x += 1) row.push(TERRAIN.GRASS);
    terrain.push(row);
  }
  // A river down the east side.
  for (let y = 0; y < ROWS; y += 1) {
    terrain[y][COLS - 2] = TERRAIN.WATER;
    if (rng() < 0.5) terrain[y][COLS - 3] = TERRAIN.WATER;
  }
  // Forest patches (west and north) and rock patches (south-east).
  const patch = (kind, n, cx, cy, r) => {
    for (let i = 0; i < n; i += 1) {
      const x = Math.round(cx + (rng() * 2 - 1) * r);
      const y = Math.round(cy + (rng() * 2 - 1) * r);
      if (x >= 0 && x < COLS - 2 && y >= 0 && y < ROWS && terrain[y][x] === TERRAIN.GRASS) terrain[y][x] = kind;
    }
  };
  patch(TERRAIN.FOREST, 60, 4, 3, 5);
  patch(TERRAIN.FOREST, 40, 6, 12, 4);
  patch(TERRAIN.ROCK, 30, 19, 12, 4);
  patch(TERRAIN.ROCK, 20, 20, 3, 3);
  patch(TERRAIN.FIELD, 40, 13, 11, 4);
  patch(TERRAIN.FIELD, 25, 9, 3, 3);

  const trees = [];
  const rocks = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (terrain[y][x] === TERRAIN.FOREST) trees.push({ tx: x, ty: y, amount: 6 });
      if (terrain[y][x] === TERRAIN.ROCK) rocks.push({ tx: x, ty: y, amount: 8 });
    }
  }

  const world = {
    seed,
    rng,
    terrain,
    trees,
    rocks,
    buildings: [
      { type: 'campfire', tx: STOREHOUSE.tx, ty: STOREHOUSE.ty, progress: 1, done: true, hp: 100 },
    ],
    colonists: [],
    resources: { ...START_RESOURCES },
    day: 1,
    seasonIdx: 0,
    timeOfDay: 0.08, // morning
    speed: 1,
    gameTime: 0,
    screen: SCREEN_PLAY,
    particles: [],
    log: ['Welcome to Emberhold. Build, gather, survive the winter.'],
    event: null,
    eventTime: 0,
    selected: null, // {kind:'colonist'|'building', ref}
    placing: null, // building type being placed
    buildMenuOpen: true,
    won: false,
    lost: false,
    winReason: '',
    stats: { built: 0, gathered: 0, daysSurvived: 0 },
  };
  // The first five colonists, standing by the fire, each with a job.
  const startJobs = [JOBS.WOOD, JOBS.WOOD, JOBS.STONE, JOBS.FARM, JOBS.BUILD];
  for (let i = 0; i < 5; i += 1) {
    const c = makeColonist(world, COLONIST_NAMES[i], STOREHOUSE.tx + (i % 3) - 1, STOREHOUSE.ty + Math.floor(i / 3));
    c.job = startJobs[i];
    world.colonists.push(c);
  }
  return world;
}

export function makeColonist(world, name, tx, ty) {
  const colors = ['#e86a5a', '#5aa8e8', '#e8b23a', '#7ac74a', '#c86bff', '#e85aa8'];
  const c = {
    name,
    x: (tx + 0.5) * TILE,
    y: (ty + 0.5) * TILE,
    tx,
    ty,
    job: JOBS.WOOD,
    state: 'idle',
    stateTime: 0,
    target: null,
    carry: 0,
    carryType: null,
    color: colors[world.colonists.length % colors.length],
    speed: WALK_SPEED * (0.9 + world.rng() * 0.2),
    workTimer: 0,
    bobPhase: world.rng() * Math.PI * 2,
  };
  return c;
}

export function tileCenter(tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

export function buildingAt(world, tx, ty) {
  return world.buildings.find((b) => b.tx === tx && b.ty === ty) || null;
}

export function popCap(world) {
  const houses = world.buildings.filter((b) => b.type === 'house' && b.done).length;
  return 5 + houses * 2;
}

export function seasonName(world) {
  return SEASONS[world.seasonIdx];
}

export function isNight(world) {
  return world.timeOfDay > 0.62 && world.timeOfDay < 0.95;
}

export function dayProgress(world) {
  return world.timeOfDay;
}

// ---- Jobs ----

export function assignJobs(world) {
  // Spread the colonists across the jobs the colony needs: wood and stone
  // first, a farmer when a farm exists, a builder while sites are open.
  const jobs = [JOBS.WOOD, JOBS.WOOD, JOBS.STONE, JOBS.FARM, JOBS.BUILD];
  world.colonists.forEach((c, i) => {
    if (c.job === JOBS.IDLE) c.job = jobs[i % jobs.length];
  });
}

export function cycleJob(world, colonist) {
  const order = [JOBS.WOOD, JOBS.STONE, JOBS.FARM, JOBS.BUILD];
  const idx = order.indexOf(colonist.job);
  colonist.job = order[(idx + 1) % order.length];
  colonist.state = 'idle';
  colonist.target = null;
  return colonist.job;
}

// ---- Building ----

export function canAfford(world, type) {
  const cost = BUILDINGS[type].cost;
  return Object.entries(cost).every(([r, n]) => world.resources[r] >= n);
}

export function placeBuilding(world, type, tx, ty) {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return 'out of bounds';
  const t = world.terrain[ty][tx];
  if (t === TERRAIN.WATER || t === TERRAIN.FOREST || t === TERRAIN.ROCK) return 'that ground is taken';
  if (buildingAt(world, tx, ty)) return 'something stands there';
  if (!canAfford(world, type)) return 'not enough resources';
  const cost = BUILDINGS[type].cost;
  Object.entries(cost).forEach(([r, n]) => { world.resources[r] -= n; });
  world.buildings.push({ type, tx, ty, progress: 0, done: false, hp: 100 });
  world.stats.built += 1;
  // A builder takes the job.
  const builder = world.colonists.find((c) => c.job === JOBS.BUILD) || world.colonists[0];
  if (builder) { builder.state = 'idle'; builder.target = null; }
  return null;
}

// ---- Simulation step ----

export function stepWorld(world, dt, input, audio) {
  if (world.won || world.lost) return 0;
  const speed = world.speed;
  if (speed === 0) return 0;
  const sdt = dt * speed;
  world.gameTime += sdt;
  world.timeOfDay += sdt / DAY_LENGTH;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    endDay(world, audio);
  }
  // Colonists.
  for (const c of world.colonists) stepColonist(world, c, sdt, audio);
  // Campfires and workshops glow; particles drift.
  stepParticles(world, sdt);
  // Events.
  if (world.event) {
    world.eventTime -= sdt;
    if (world.eventTime <= 0) world.event = null;
  }
  // Win / lose.
  if (world.colonists.length >= WIN_POPULATION) {
    world.won = true;
    world.winReason = `Population ${WIN_POPULATION} — a thriving colony!`;
    return EVENT_WIN;
  }
  if (world.colonists.length <= 0) {
    world.lost = true;
    world.winReason = 'The last colonist has gone.';
    return EVENT_LOSE;
  }
  return 0;
}

function endDay(world, audio) {
  world.day += 1;
  world.stats.daysSurvived += 1;
  const seasonDay = (world.day - 1) % SEASON_DAYS;
  if (seasonDay === 0 && world.day > 1) {
    world.seasonIdx = (world.seasonIdx + 1) % SEASONS.length;
    pushLog(world, `${seasonName(world)} arrives.`);
  }
  // Food: every colonist eats.
  const winter = world.seasonIdx === 3;
  const need = world.colonists.length * (FOOD_PER_COLONIST_PER_DAY + (winter ? 1 : 0));
  world.resources.food -= need;
  // Farms produce a small daily bonus on top of what farmers carry home.
  const farms = world.buildings.filter((b) => b.type === 'farm' && b.done).length;
  const farmYield = farms * (world.seasonIdx === 1 ? 5 : winter ? 1 : 3);
  world.resources.food += farmYield;
  // Workshops craft gold.
  const shops = world.buildings.filter((b) => b.type === 'workshop' && b.done).length;
  for (let i = 0; i < shops; i += 1) {
    if (world.resources.wood >= 2 && world.resources.stone >= 2) {
      world.resources.wood -= 2;
      world.resources.stone -= 2;
      world.resources.gold += 3;
    }
  }
  // Starvation: if food runs out, a colonist leaves.
  if (world.resources.food < 0) {
    world.resources.food = 0;
    const gone = world.colonists.pop();
    if (gone) {
      pushLog(world, `${gone.name} left — not enough food.`);
      world.event = `${gone.name} left the colony, hungry.`;
      world.eventTime = 4;
    }
  } else if (world.resources.food > 20 && world.colonists.length < popCap(world) && world.day % 2 === 0) {
    // A traveller joins when there is food and room.
    const name = COLONIST_NAMES[world.colonists.length % COLONIST_NAMES.length];
    const c = makeColonist(world, name, STOREHOUSE.tx, STOREHOUSE.ty + 1);
    c.job = [JOBS.WOOD, JOBS.STONE, JOBS.FARM, JOBS.BUILD][world.colonists.length % 4];
    world.colonists.push(c);
    pushLog(world, `${name} joined the colony.`);
    world.event = `${name} joined the colony!`;
    world.eventTime = 4;
  }
  // A small event every third day.
  if (world.day % 3 === 0) randomEvent(world);
  if (audio) audio.day();
}

function randomEvent(world) {
  const roll = world.rng();
  const walls = world.buildings.filter((b) => b.type === 'wall' && b.done).length;
  if (roll < 0.3) {
    world.resources.gold += 8;
    world.event = 'A travelling trader paid 8 gold for your goods.';
    pushLog(world, 'A trader visited (+8 gold).');
  } else if (roll < 0.55) {
    if (walls > 0) {
      world.event = 'Wolves circled the palisade all night — and left.';
      pushLog(world, 'Wolves came, the palisade held.');
    } else {
      world.resources.food = Math.max(0, world.resources.food - 6);
      world.event = 'Wolves stole food in the night. Build a palisade!';
      pushLog(world, 'Wolves stole 6 food.');
    }
  } else if (roll < 0.8) {
    world.resources.food += 6;
    world.event = 'A good harvest — the fields gave extra food.';
    pushLog(world, 'A good harvest (+6 food).');
  } else {
    world.resources.wood += 8;
    world.event = 'A fallen oak was found downstream (+8 wood).';
    pushLog(world, 'Found driftwood (+8 wood).');
  }
  world.eventTime = 5;
}

function pushLog(world, msg) {
  world.log.push(`Day ${world.day}: ${msg}`);
  if (world.log.length > 6) world.log.shift();
}

// ---- Colonist AI ----

function nearestNode(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of list) {
    if (n.amount <= 0) continue;
    const p = tileCenter(n.tx, n.ty);
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function nearestSite(world) {
  return world.buildings.find((b) => !b.done) || null;
}

function nearestFarm(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (b.type !== 'farm' || !b.done) continue;
    const p = tileCenter(b.tx, b.ty);
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function moveToward(c, tx, ty, dt) {
  const p = tileCenter(tx, ty);
  const d = dist(c.x, c.y, p.x, p.y);
  if (d < 4) return true;
  const step = c.speed * dt;
  const t = Math.min(1, step / d);
  c.x += (p.x - c.x) * t;
  c.y += (p.y - c.y) * t;
  c.bobPhase += dt * 10;
  return d - step < 4;
}

function stepColonist(world, c, dt, audio) {
  c.stateTime += dt;
  switch (c.state) {
    case 'idle': {
      // Pick work for the job.
      if (c.job === JOBS.BUILD) {
        const site = nearestSite(world);
        if (site) { c.target = site; c.state = 'toBuild'; break; }
      }
      if (c.job === JOBS.FARM) {
        const farm = nearestFarm(world, c.x, c.y);
        if (farm) { c.target = farm; c.state = 'toFarm'; break; }
      }
      if (c.job === JOBS.STONE) {
        const rock = nearestNode(world.rocks, c.x, c.y);
        if (rock) { c.target = rock; c.state = 'toWork'; break; }
      }
      // Wood by default (and the fallback for every job with nothing to do).
      const tree = nearestNode(world.trees, c.x, c.y);
      if (tree) { c.target = tree; c.state = 'toWork'; break; }
      break;
    }
    case 'toWork': {
      if (!c.target || c.target.amount <= 0) { c.state = 'idle'; c.target = null; break; }
      if (moveToward(c, c.target.tx, c.target.ty, dt)) { c.state = 'work'; c.workTimer = 0; }
      break;
    }
    case 'work': {
      c.workTimer += dt;
      if (c.workTimer >= GATHER_TIME) {
        c.workTimer = 0;
        const isStone = c.job === JOBS.STONE;
        const type = isStone ? 'stone' : 'wood';
        if (c.target && c.target.amount > 0) {
          c.target.amount -= 1;
          c.carry += 1;
          c.carryType = type;
          world.stats.gathered += 1;
          if (audio) audio.chop();
          if (c.carry >= CARRY_CAPACITY || c.target.amount <= 0) { c.state = 'toStock'; c.target = null; }
        } else { c.state = 'idle'; c.target = null; }
      }
      break;
    }
    case 'toFarm': {
      if (!c.target || !c.target.done) { c.state = 'idle'; c.target = null; break; }
      if (moveToward(c, c.target.tx, c.target.ty, dt)) { c.state = 'farm'; c.workTimer = 0; }
      break;
    }
    case 'farm': {
      c.workTimer += dt;
      if (c.workTimer >= GATHER_TIME * 1.4) {
        c.workTimer = 0;
        c.carry += 1;
        c.carryType = 'food';
        if (audio) audio.harvest();
        if (c.carry >= CARRY_CAPACITY) { c.state = 'toStock'; c.target = null; }
      }
      break;
    }
    case 'toBuild': {
      if (!c.target || c.target.done) { c.state = 'idle'; c.target = null; break; }
      if (moveToward(c, c.target.tx, c.target.ty, dt)) { c.state = 'build'; c.workTimer = 0; }
      break;
    }
    case 'build': {
      c.workTimer += dt;
      if (c.workTimer >= 1) {
        c.workTimer = 0;
        if (c.target && !c.target.done) {
          c.target.progress += 1 / BUILDINGS[c.target.type].buildTime;
          if (audio) audio.build();
          spawnParticles(world, c.x, c.y - 10, '#e8c88a', 2, 30);
          if (c.target.progress >= 1) {
            c.target.progress = 1;
            c.target.done = true;
            pushLog(world, `A ${BUILDINGS[c.target.type].name} is finished.`);
            if (audio) audio.finish();
            c.state = 'idle';
            c.target = null;
          }
        } else { c.state = 'idle'; c.target = null; }
      }
      break;
    }
    case 'toStock': {
      if (moveToward(c, STOREHOUSE.tx, STOREHOUSE.ty, dt)) {
        if (c.carryType && c.carry > 0) {
          world.resources[c.carryType] += c.carry;
          if (audio) audio.deposit();
        }
        c.carry = 0;
        c.carryType = null;
        c.state = 'idle';
      }
      break;
    }
    default:
      c.state = 'idle';
      break;
  }
}

// ---- Particles ----

export function spawnParticles(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    if (world.particles.length >= 200) return;
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 12,
      life: 0.5 + world.rng() * 0.5,
      maxLife: 1,
      size: 2 + world.rng() * 3,
      color,
    });
  }
}

function stepParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 20 * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  // Campfire embers.
  if (world.rng() < 0.3) {
    const f = tileCenter(STOREHOUSE.tx, STOREHOUSE.ty);
    spawnParticles(world, f.x, f.y - 6, '#ffb02e', 1, 12);
  }
}

export function storehouseTile() {
  return STOREHOUSE;
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}
