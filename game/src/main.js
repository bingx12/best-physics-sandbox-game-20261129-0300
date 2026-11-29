// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between three screens: title, play and paused, plus a showcase panel for the rocket car.
//
// ?seed=N fixes the random stream. ?shot=start|play|collapse|flight (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CLEAR, ACTION_CONFIRM, ACTION_GRAVITY, ACTION_HELP, ACTION_MOTOR, ACTION_PAUSE, ACTION_RESET, createInput,
} from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const GRAVITIES = [0.5, 1, 1.6];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.view, world);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let gravityIndex = 1;
  let lastBangs = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and the score.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Build with the toolbar, knock the tower down.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) { startGame(); return; }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_RESET) { world.reset(); announce('Fresh tower.'); }
    if (actions & ACTION_CLEAR) { world.clear(); announce('Yard cleared.'); }
    if (actions & ACTION_GRAVITY) {
      gravityIndex = (gravityIndex + 1) % GRAVITIES.length;
      world.state.gravity = GRAVITIES[gravityIndex];
      announce(`Gravity ${GRAVITIES[gravityIndex].toFixed(1)}x.`);
    }
    if (actions & ACTION_MOTOR) world.toggleMotor();
    if (actions & ACTION_HELP) {
      announce('Tools 1-0, presets T/B/C/W, G gravity, M motor, R reset, C clear, P pause.');
    }
  }

  function step() {
    const events = world.step(STEP);
    for (const e of events) {
      if (e.type === 'hit') audio.thud(e.speed);
      else if (e.type === 'score') audio.pop();
    }
    if (world.state.bangs > lastBangs) { lastBangs = world.state.bangs; audio.boom(); }
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title's backdrop stays alive: the tower sways, balloons drift.
      while (accumulator >= STEP) { world.step(STEP); accumulator -= STEP; }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) { step(); accumulator -= STEP; }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Expose a small state handle for play-tests and debugging.
  window.__game = {
    get phase() { return screen; },
    get score() { return world.state.score; },
    get toppled() { return world.state.toppled; },
    get bodies() { return world.state.bodies.length; },
    get tool() { return world.state.tool; },
    get gravity() { return world.state.gravity; },
    get paused() { return screen === SCREEN_PAUSED; },
    selectTool(id) { world.selectTool(id); },
    preset(name) { world.buildPreset(name); },
  };

  // Leaving the tab pauses a running game rather than letting bombs go off unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Tumbleyard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
