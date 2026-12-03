// EMBERHOLD — the game loop: screens, the clock, input and the shot mode.
// Open game/index.html in a desktop browser; ?shot=start|build|night|end
// stages a screenshot scene and sets window.__shotReady when it is set.

import { FIELD, MENU_W, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_WIN, SCREEN_LOSE } from './config.js';
import { createWorld, stepWorld, resetWorld, EVENT_WIN, EVENT_LOSE } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio, SILENT } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width + MENU_W;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

let world;
let input;
if (shot) {
  const staged = stageShot(shot, seed);
  world = staged.world;
  world.screen = staged.screen;
  input = { takeStart() { return false; }, takeRestart() { return false; }, paused: false };
  render(ctx, world);
  window.__shotReady = true;
} else {
  world = createWorld(seed);
  world.screen = SCREEN_TITLE;
  const audio = createAudio();
  input = createInput(world, canvas);
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && (world.screen === SCREEN_WIN || world.screen === SCREEN_LOSE)) {
      resetWorld(world, seed);
      world.screen = SCREEN_TITLE;
    }
    if (e.key === ' ' && world.screen === SCREEN_PLAY) world.speed = world.speed === 0 ? 1 : 0;
  });
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSE) {
      const ev = stepWorld(world, dt, input, audio);
      if (ev & EVENT_WIN) world.screen = SCREEN_WIN;
      if (ev & EVENT_LOSE) world.screen = SCREEN_LOSE;
    }
    render(ctx, world);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
