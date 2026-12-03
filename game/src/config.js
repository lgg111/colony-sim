// EMBERHOLD — a colony sim. Configuration: the map, the resources, the
// buildings, the colonists and the seasons. All tuning lives here.

export const TILE = 40;
export const COLS = 26;
export const ROWS = 16;
export const MENU_W = 220; // the build-menu panel on the right
export const FIELD = { width: COLS * TILE, height: ROWS * TILE };
export const DAY_LENGTH = 60; // seconds of game time in one day
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 5; // days in one season
export const FONT = 'system-ui, sans-serif';

// Terrain kinds, by tile.
export const TERRAIN = {
  GRASS: 0,
  FOREST: 1,
  ROCK: 2,
  WATER: 3,
  FIELD: 4, // fertile soil, good for farms
};

export const TERRAIN_COLORS = {
  [TERRAIN.GRASS]: '#5d8a4a',
  [TERRAIN.FOREST]: '#4a7a3e',
  [TERRAIN.ROCK]: '#8a8a7a',
  [TERRAIN.WATER]: '#3f7ab8',
  [TERRAIN.FIELD]: '#7a9a4a',
};

// Resources the colony tracks.
export const RESOURCES = ['wood', 'stone', 'food', 'gold'];
export const RESOURCE_LABELS = { wood: 'Wood', stone: 'Stone', food: 'Food', gold: 'Gold' };
export const RESOURCE_COLORS = { wood: '#b07a3a', stone: '#9a9a9a', food: '#e8b23a', gold: '#ffd94a' };

// Buildings. cost is paid when placement starts; buildTime is seconds of
// work a colonist must spend on the site; upkeep is food per day.
export const BUILDINGS = {
  house: { name: 'House', cost: { wood: 12 }, buildTime: 12, upkeep: 0, desc: '+2 population room', color: '#c98a4a', icon: '⌂' },
  farm: { name: 'Farm', cost: { wood: 8 }, buildTime: 10, upkeep: 0, desc: '+food each day', color: '#e8b23a', icon: '❋' },
  lumber: { name: 'Lumber Camp', cost: { wood: 6, stone: 4 }, buildTime: 10, upkeep: 0, desc: 'woodcutters work faster', color: '#8a5a2a', icon: '♠' },
  quarry: { name: 'Quarry', cost: { wood: 6, stone: 6 }, buildTime: 12, upkeep: 0, desc: 'miners work faster', color: '#7a7a7a', icon: '⬢' },
  workshop: { name: 'Workshop', cost: { wood: 10, stone: 10 }, buildTime: 16, upkeep: 0, desc: 'crafts goods for gold', color: '#7a5a9a', icon: '⚒' },
  campfire: { name: 'Campfire', cost: { wood: 4 }, buildTime: 6, upkeep: 0, desc: 'keeps spirits up', color: '#e86a2a', icon: '🔥' },
  wall: { name: 'Palisade', cost: { wood: 5 }, buildTime: 8, upkeep: 0, desc: 'a stout fence', color: '#6a4a2a', icon: '▦' },
};
export const BUILD_ORDER = ['house', 'farm', 'lumber', 'quarry', 'workshop', 'campfire', 'wall'];

// Colonist names (the colony starts with five).
export const COLONIST_NAMES = ['Amu', 'Xiao Shi', 'Ahua', 'Daniu', 'Xiaoyue', 'Lao Chen', 'Mei', 'Ah Bao', 'Shan', 'Lin', 'Ah Fu', 'Chun'];

// Jobs a colonist can do.
export const JOBS = { WOOD: 'wood', STONE: 'stone', FARM: 'farm', BUILD: 'build', CARRY: 'carry', IDLE: 'idle' };

// Win: reach this population with a thriving settlement. Lose: population 0.
export const WIN_POPULATION = 12;
export const START_RESOURCES = { wood: 30, stone: 20, food: 40, gold: 0 };
export const FOOD_PER_COLONIST_PER_DAY = 2;
export const GATHER_TIME = 2.2; // seconds to gather one unit
export const CARRY_CAPACITY = 5;
export const WALK_SPEED = 70; // px per second

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';
