// Tumbleyard — a physics sandbox. Constants for the field, the tools and the tuning.
// Canvas is a fixed 1280x720 stage, scaled to the window by the renderer.
export const VIEW = { width: 1280, height: 720 };
export const HUD_H = 46; // top bar height
export const TOOLBAR_H = 84; // bottom toolbar height
export const FIELD = {
  left: 0,
  right: VIEW.width,
  top: HUD_H,
  bottom: VIEW.height - TOOLBAR_H,
  groundY: 600, // floor line inside the play area
  deckX: 90, // raised wooden deck the tower stands on
  deckW: 470,
  deckY: 540,
};
export const STEP = 1 / 60;
export const GRAVITY = 900; // px/s^2 at 1.0x
export const BEST_KEY = 'tumbleyard-best';

// Tools in toolbar order. id, key, label, colour, price-free (sandbox: everything free).
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag bodies, fling them' },
  { id: 'crate', key: '2', label: 'Crate', hint: 'Click to drop a wooden crate' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'plank', key: '4', label: 'Plank', hint: 'Click to drop a long plank' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Click to drop a rolling wheel' },
  { id: 'balloon', key: '6', label: 'Balloon', hint: 'Floats up — tie things to it' },
  { id: 'bomb', key: '7', label: 'Bomb', hint: 'Ticks, then blows everything apart' },
  { id: 'rocket', key: '8', label: 'Rocket', hint: 'Thrusts for 3 s — strap it on' },
  { id: 'rope', key: '9', label: 'Rope', hint: 'Drag from one body to another to tie them' },
  { id: 'pin', key: '0', label: 'Pin', hint: 'Click a body to nail it to the sky' },
  { id: 'erase', key: 'x', label: 'Erase', hint: 'Click a body to remove it' },
];

export const TOOL_COUNT = TOOLS.length;

// Preset scenes, built by world.buildPreset(name).
export const PRESETS = [
  { id: 'tower', key: 't', label: 'Tower' },
  { id: 'bridge', key: 'b', label: 'Bridge' },
  { id: 'car', key: 'c', label: 'Rocket Car' },
  { id: 'wreck', key: 'w', label: 'Wrecking Ball' },
];

export const COLORS = {
  skyTop: '#6db9f2',
  skyMid: '#bfe6fb',
  skyBot: '#eaf7ff',
  sun: '#ffd94d',
  hillFar: '#9fd08a',
  hillNear: '#7cb968',
  ground: '#8a6b4a',
  groundTop: '#a9855f',
  deck: '#b07a3e',
  deckEdge: '#8a5f2c',
  crate: '#c98f4e',
  crateEdge: '#8a5f2c',
  ball: '#e4572e',
  plank: '#d9b380',
  plankEdge: '#a67c52',
  wheel: '#3d4451',
  wheelHub: '#f2c14e',
  balloon: '#e94f7a',
  bomb: '#23262e',
  rocket: '#e8e8ec',
  rocketFin: '#e4572e',
  rope: '#6b4f2a',
  pin: '#d43d2a',
  ink: '#22303c',
  hudBg: '#22303c',
  hudInk: '#f4f7f9',
  accent: '#ffb703',
  danger: '#e4572e',
  ok: '#2a9d8f',
};
