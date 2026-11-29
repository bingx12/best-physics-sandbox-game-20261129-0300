// Keyboard and pointer input for the sandbox. One-shot presses (confirm, pause, reset,
// clear, gravity, motor, help, presets, tool keys) are queued as bit flags and taken once
// by the loop; pointer positions are converted from page pixels into the 1280x720 stage.
import { FIELD, PRESETS, TOOLS, VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESET = 4;
export const ACTION_CLEAR = 8;
export const ACTION_GRAVITY = 16;
export const ACTION_MOTOR = 32;
export const ACTION_HELP = 64;

export function createInput(canvas, view, world) {
  let actions = 0;
  let pointerDown = false;

  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    // The renderer letterboxes the 1280x720 stage; map through the same view transform.
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const ox = (rect.width - VIEW.width * scale) / 2;
    const oy = (rect.height - VIEW.height * scale) / 2;
    return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale, px, py };
  }

  function inToolbar(y) { return y >= VIEW.height - 84; }

  function toolbarToolAt(x) {
    const slotW = 92, gap = 8;
    const totalW = TOOLS.length * slotW + (TOOLS.length - 1) * gap;
    let sx = (VIEW.width - totalW) / 2;
    for (const tool of TOOLS) {
      if (x >= sx && x <= sx + slotW) return tool.id;
      sx += slotW + gap;
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const tool = TOOLS.find((t) => t.key === event.key.toLowerCase());
    if (tool) { world.selectTool(tool.id); return; }
    const preset = PRESETS.find((p) => p.key === event.key);
    if (preset) { world.buildPreset(preset.id); return; }
    switch (event.code) {
      case 'Space':
      case 'Enter':
        actions |= ACTION_CONFIRM;
        event.preventDefault();
        break;
      case 'KeyP':
      case 'Escape':
        actions |= ACTION_PAUSE;
        break;
      case 'KeyR': actions |= ACTION_RESET; break;
      case 'KeyC': actions |= ACTION_CLEAR; break;
      case 'KeyG': actions |= ACTION_GRAVITY; break;
      case 'KeyM': actions |= ACTION_MOTOR; break;
      case 'KeyH': actions |= ACTION_HELP; break;
      default: break;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toStage(event);
    pointerDown = true;
    canvas.setPointerCapture(event.pointerId);
    if (inToolbar(p.y)) {
      const tool = toolbarToolAt(p.x);
      if (tool) world.selectTool(tool);
      return;
    }
    world.pointerDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointerDown) return;
    const p = toStage(event);
    world.pointerMove(p.x, p.y);
  });
  canvas.addEventListener('pointerup', (event) => {
    pointerDown = false;
    const p = toStage(event);
    if (!inToolbar(p.y)) world.pointerUp(p.x, p.y);
    else world.pointerUp(p.x, p.y);
  });
  canvas.addEventListener('pointercancel', () => {
    pointerDown = false;
    world.pointerUp(-999, -999);
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
