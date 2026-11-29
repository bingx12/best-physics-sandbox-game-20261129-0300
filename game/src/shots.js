// The screenshot scenes behind ?shot=start|play|collapse|flight. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, so the frame is what the
// game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_SHOWCASE, SCREEN_TITLE } from './render.js';

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score.
 * start: the tower standing, title over it. play: parts in motion with the toolbar.
 * collapse: the tower mid-collapse after a bomb at its base. flight: the rocket car
 * mid-flight with the showcase panel.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.buildPreset('tower');
    world.spawn('ball', 700, 120);
    world.spawn('ball', 820, 80);
    world.spawn('plank', 950, 200);
    world.spawn('wheel', 1080, 300);
    for (let i = 0; i < 1.1 / STEP; i += 1) world.step(STEP);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'collapse') {
    world.buildPreset('tower');
    const bomb = world.spawn('bomb', 320, 470);
    bomb.fuse = 0.55;
    world.spawn('ball', 700, 100);
    for (let i = 0; i < 1.6 / STEP; i += 1) world.step(STEP);
    return { screen: SCREEN_PLAY, best: 30 };
  }
  if (name === 'flight') {
    world.buildPreset('car');
    // The rocket fires from the start: caught mid-air, about a second in.
    for (let i = 0; i < 1.25 / STEP; i += 1) world.step(STEP);
    return { screen: SCREEN_SHOWCASE, best: 50 };
  }
  // start (default): tower standing, a couple of balls dropping in, title panel over it.
  world.buildPreset('tower');
  world.spawn('ball', 760, 140);
  world.spawn('balloon', 1050, 420);
  for (let i = 0; i < 0.7 / STEP; i += 1) world.step(STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
