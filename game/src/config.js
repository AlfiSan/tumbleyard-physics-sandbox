// Tumbleyard — configuration for the whole sandbox.
// One place for every number the game tunes: world size, gravity, the
// terrain the yard is built on, the tools on the toolbar and the palette.
// Nothing here is read from the network; the game is fully offline.

export const WORLD = {
  width: 1280,
  height: 800,
  // Fixed-step physics: the world advances in 1/60s slices so a demo scene
  // replays the same way every time it loads.
  stepSeconds: 1 / 60,
  substeps: 5,
  constraintPasses: 9,
  gravity: 1500,
  airDrag: 0.999,
  // A particle loses this much speed when it bounces, so impacts settle.
  bounce: 0.25,
  friction: 0.92,
};

// The yard's ground, as line segments the particles collide with:
// a long flat build area, a launch ramp, a pit to jump, and a landing pad.
export const TERRAIN = [
  { x1: 0, y1: 720, x2: 620, y2: 720 }, // build meadow
  { x1: 620, y1: 720, x2: 760, y2: 656 }, // launch ramp
  { x1: 760, y1: 656, x2: 760, y2: 800 }, // pit left wall
  { x1: 760, y1: 800, x2: 960, y2: 800 }, // pit floor
  { x1: 960, y1: 800, x2: 960, y2: 720 }, // pit right wall
  { x1: 960, y1: 720, x2: 1280, y2: 720 }, // landing pad
];

// The star the tower goal is about: a pole at x=300, the star itself high up.
export const STAR = { poleX: 300, poleTopY: 150, starY: 178, reachY: 210 };

// How far a part may be dragged off the yard before it is culled.
export const CULL_BELOW_Y = 900;

// The toolbar, in the order it is drawn: id, label, hotkey, hint.
export const TOOLS = [
  { id: 'plank', label: 'Plank', key: '1', hint: 'Drag to lay a wooden plank' },
  { id: 'block', label: 'Block', key: '2', hint: 'Click to drop a crate' },
  { id: 'ball', label: 'Ball', key: '3', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '5', hint: 'Drag from a part to hang a rope' },
  { id: 'pin', label: 'Pin', key: '6', hint: 'Click a part to nail it down (click again to free it)' },
  { id: 'grab', label: 'Grab', key: '7', hint: 'Drag parts around with the mouse' },
  { id: 'erase', label: 'Erase', key: '8', hint: 'Click a part to remove it' },
];

export const ACTIONS = [
  { id: 'wreck', label: 'Wrecking Ball', key: 'W', hint: 'Swing the crane ball into your build' },
  { id: 'bomb', label: 'Bomb', key: 'B', hint: 'Click the yard to set off a blast' },
  { id: 'wind', label: 'Wind Gust', key: 'G', hint: 'A strong gust from the left' },
  { id: 'gravity', label: 'Moon Gravity', key: 'M', hint: 'Toggle light, floaty gravity' },
  { id: 'clear', label: 'Clear Yard', key: 'C', hint: 'Remove every part and start over' },
];

// The look: warm yard, wooden parts, painted metal.
export const PALETTE = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  sun: '#ffd94d',
  cloud: 'rgba(255,255,255,0.9)',
  hillFar: '#a8d8a0',
  hillNear: '#8cc084',
  grass: '#5da24a',
  dirt: '#8a5a33',
  pit: '#5d3a1e',
  wood: '#c98f4e',
  woodDark: '#a06e35',
  woodLight: '#e0aa6a',
  crate: '#d97b3f',
  crateDark: '#a85424',
  metal: '#7d8aa0',
  metalDark: '#525e73',
  rubber: '#3a3f4a',
  rope: '#d9c08a',
  star: '#ffd94d',
  banner: '#2b6cb0',
};
