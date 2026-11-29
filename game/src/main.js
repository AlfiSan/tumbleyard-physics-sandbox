// Tumbleyard's entry point: builds the toolbar from the config, boots the
// world, runs the fixed-step loop, and keeps the HUD honest — the height
// meter, the part count, the goal banners. When the page loads with
// ?shot=<name>, it builds that screenshot scene and steps it forward to its
// frozen moment instead of starting live play.

import { WORLD, TOOLS, ACTIONS } from './config.js';
import { makeRandom, clockSeed } from './random.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { runShot, SHOTS } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? clockSeed());

const canvas = document.getElementById('game');
canvas.width = WORLD.width;
canvas.height = WORLD.height;
const statusEl = document.getElementById('status');
const hintEl = document.getElementById('hint');
const bannerEl = document.getElementById('banner');
const toolbarEl = document.getElementById('toolbar');
const actionsEl = document.getElementById('actions');

const world = new World(seed);
const renderer = new Renderer(canvas);
const random = makeRandom(seed);
void random;

let paused = false;
let shownStarBanner = false;
let shownGapBanner = false;

function setHint(text) {
  hintEl.textContent = text;
}

function setBanner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  // A frozen scene keeps its banner up for the screenshot; in live play
  // the banner fades after a few seconds on its own.
  if (!shotName) setTimeout(() => bannerEl.classList.remove('show'), 5200);
}

// Build the toolbar buttons from the config, so the tools on screen are
// always the tools the game knows.
function buildToolbar() {
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool';
    btn.dataset.tool = tool.id;
    btn.textContent = `${tool.label} (${tool.key})`;
    btn.title = tool.hint;
    btn.addEventListener('click', () => input.setTool(tool.id));
    toolbarEl.appendChild(btn);
  }
  for (const action of ACTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action';
    btn.dataset.action = action.id;
    btn.textContent = `${action.label} (${action.key})`;
    btn.title = action.hint;
    btn.addEventListener('click', () => input.runAction(action.id));
    actionsEl.appendChild(btn);
  }
}

const input = new Input(canvas, world, {
  onTool(id) {
    for (const btn of toolbarEl.querySelectorAll('.tool')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
  },
  onAction(id) {
    if (id === 'pause') {
      paused = !paused;
      setHint(paused ? 'Paused — press Space to keep playing.' : 'Playing!');
    } else if (id === 'reset') {
      world.clear();
      world.buildWelcome();
      paused = false;
      shownStarBanner = false;
      shownGapBanner = false;
      setHint('Fresh yard — build something new!');
    }
  },
  onHint: setHint,
});

buildToolbar();
input.setTool('plank');

// A screenshot scene freezes the world at its moment; live play opens on a
// small welcome build instead.
if (shotName && SHOTS[shotName]) {
  const shot = runShot(world, shotName);
  document.title = `Tumbleyard — ${shot.caption}`;
  updateHud();
  renderer.draw(world, { time: world.elapsed, preview: null, hover: null });
  if (world.starReached) showStarBanner();
  if (world.gapCrossed) showGapBanner();
} else {
  world.buildWelcome();
  setHint('Pick a tool, then click and drag in the yard to build. Reach the star — or jump the pit!');
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += dt;
      while (acc >= WORLD.stepSeconds) {
        world.step();
        acc -= WORLD.stepSeconds;
      }
    }
    updateHud();
    renderer.draw(world, {
      time: world.elapsed,
      preview: input.preview,
      hover: input.mouse.down ? null : input.hover,
    });
    if (world.starReached && !shownStarBanner) showStarBanner();
    if (world.gapCrossed && !shownGapBanner) showGapBanner();
  }
  requestAnimationFrame(frame);
}

function showStarBanner() {
  shownStarBanner = true;
  setBanner(`★ STAR REACHED! Your tower stands ${world.towerHeightCm()} cm tall — build it taller!`);
}

function showGapBanner() {
  shownGapBanner = true;
  setBanner('🏁 GAP CROSSED! Your vehicle made it to the landing pad!');
}

function updateHud() {
  const height = world.towerHeightCm();
  const parts = world.bodies.filter((b) => b.kind !== 'anchor').length;
  const moon = world.moonGravity ? ' · Moon gravity' : '';
  statusEl.textContent =
    `Tower ${height} cm · Parts ${parts} · Tumbles ${world.tumbles} · ` +
    `${world.starReached ? '★ Star reached' : 'Star: not yet'} · ` +
    `${world.gapCrossed ? '🏁 Gap crossed' : 'Gap: not yet'}${moon}`;
}
