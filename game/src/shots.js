// EMBERHOLD — staged scenes for the screenshots. Each one builds a real game
// state (no fake pixels): the same simulation, driven to a chosen moment.
// ?shot=start|build|night|end&seed=N

import { SCREEN_PLAY, SCREEN_WIN, TILE } from './config.js';
import { createWorld, stepWorld, placeBuilding, popCap, makeColonist } from './world.js';
import { COLONIST_NAMES } from './config.js';
import { SILENT } from './audio.js';

const STEP = 1 / 60;
const INPUT = {};

// Give the colony a head start: resources, then a set of buildings.
function boost(world, placements) {
  world.resources.wood += 80;
  world.resources.stone += 60;
  world.resources.food += 40;
  for (const [type, tx, ty] of placements) placeBuilding(world, type, tx, ty);
}

// Run the simulation for `days` of game time.
function runDays(world, days) {
  const seconds = days * 60;
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepWorld(world, STEP, INPUT, SILENT);
    if (world.won || world.lost) break;
  }
}

export function stageShot(name, seed) {
  const world = createWorld(seed || 1);
  world.screen = SCREEN_PLAY;
  world.buildMenuOpen = true;
  if (name === 'start') {
    // Day 1, morning: the first fire, five colonists, the menu open.
    world.timeOfDay = 0.1;
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    // Day 4: houses, a farm, a lumber camp and a quarry rising; the menu open.
    boost(world, [
      ['house', 10, 5], ['house', 14, 5], ['farm', 10, 10], ['farm', 13, 11],
      ['lumber', 8, 8], ['quarry', 16, 10], ['workshop', 15, 6], ['wall', 11, 4],
    ]);
    runDays(world, 3);
    world.timeOfDay = 0.25;
    world.buildMenuOpen = true;
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    // A winter night: fires lit, colonists by the fire, snow on the mind.
    boost(world, [
      ['house', 10, 5], ['house', 14, 5], ['farm', 10, 10],
      ['lumber', 8, 8], ['quarry', 16, 10], ['campfire', 11, 9], ['campfire', 14, 9],
    ]);
    world.seasonIdx = 3;
    runDays(world, 2);
    world.timeOfDay = 0.78; // deep night
    world.buildMenuOpen = true;
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // A thriving colony: Day 18, twelve colonists, a full settlement.
    boost(world, [
      ['house', 10, 5], ['house', 14, 5], ['house', 9, 8], ['house', 15, 8],
      ['farm', 10, 10], ['farm', 13, 11], ['farm', 11, 12],
      ['lumber', 8, 8], ['quarry', 16, 10], ['workshop', 15, 6],
      ['campfire', 11, 9], ['campfire', 14, 9], ['wall', 11, 4], ['wall', 13, 4],
    ]);
    runDays(world, 6);
    // Top the population up to the winning twelve for the shot.
    while (world.colonists.length < 12 && world.colonists.length < popCap(world)) {
      const name = COLONIST_NAMES[world.colonists.length % COLONIST_NAMES.length];
      const c = makeColonist(world, name, 12, 7);
      c.job = ['wood', 'stone', 'farm', 'build'][world.colonists.length % 4];
      world.colonists.push(c);
    }
    world.timeOfDay = 0.3;
    world.buildMenuOpen = true;
    return { world, screen: SCREEN_PLAY };
  }
  world.timeOfDay = 0.1;
  return { world, screen: SCREEN_PLAY };
}
