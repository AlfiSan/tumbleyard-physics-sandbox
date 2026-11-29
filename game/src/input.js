// Input: mouse, keyboard and toolbar. One class owns every way a player
// touches the yard, so the game loop only ever reads a small, plain state:
// the selected tool, the drag in progress, and the particle the mouse holds.

import { makeParticle, makeConstraint } from './physics.js';
import { TOOLS, ACTIONS } from './config.js';

export class Input {
  constructor(canvas, world, hooks) {
    this.canvas = canvas;
    this.world = world;
    this.hooks = hooks; // { onTool(tool), onAction(id), onHint(text) }
    this.tool = 'plank';
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.preview = null;
    this.hover = null;
    this.grabbed = null;
    this.mouseParticle = null;
    this.mouseLink = null;
    this.bombArmed = false;
    this.attach(canvas);
  }

  // Canvas coordinates: the canvas is fixed at the world's size, CSS scales it.
  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  attach(canvas) {
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  setTool(id) {
    if (!TOOLS.some((t) => t.id === id)) return;
    this.tool = id;
    this.bombArmed = false;
    const def = TOOLS.find((t) => t.id === id);
    this.hooks.onTool(id);
    this.hooks.onHint(`${def.label} — ${def.hint}`);
  }

  onDown(event) {
    const pos = this.toWorld(event);
    this.mouse = { ...pos, down: true };
    if (this.bombArmed) {
      this.world.explodeAt(pos.x, pos.y);
      this.bombArmed = false;
      this.hooks.onHint('Boom! The blast threw everything nearby.');
      return;
    }
    const engine = this.world.engine;
    if (this.tool === 'plank' || this.tool === 'rope') {
      this.dragStart = pos;
    } else if (this.tool === 'block') {
      this.world.spawn('block', pos.x, pos.y);
    } else if (this.tool === 'ball') {
      this.world.spawn('ball', pos.x, pos.y);
    } else if (this.tool === 'wheel') {
      this.world.spawn('wheel', pos.x, pos.y);
    } else if (this.tool === 'pin') {
      const p = this.world.particleAt(pos.x, pos.y, 30);
      if (p) {
        p.pinned = !p.pinned;
        this.hooks.onHint(p.pinned ? 'Nailed down. Click again to free it.' : 'Freed!');
      }
    } else if (this.tool === 'grab') {
      const p = this.world.particleAt(pos.x, pos.y, 40);
      if (p && !p.pinned) {
        this.grabbed = p;
        this.mouseParticle = engine.addParticle(makeParticle(pos.x, pos.y, 4));
        this.mouseParticle.pinned = true;
        this.mouseLink = engine.addConstraint(makeConstraint(this.mouseParticle, p, 0.6));
      }
    } else if (this.tool === 'erase') {
      const body = this.world.bodyAt(pos.x, pos.y, 36);
      if (body) this.world.removeBody(body);
    }
  }

  onMove(event) {
    const pos = this.toWorld(event);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    this.hover = pos;
    if (this.mouseParticle) {
      this.mouseParticle.x = pos.x;
      this.mouseParticle.y = pos.y;
    }
    if (this.dragStart) {
      const dx = pos.x - this.dragStart.x;
      const dy = pos.y - this.dragStart.y;
      const len = Math.hypot(dx, dy);
      this.preview = {
        kind: this.tool,
        x1: this.dragStart.x,
        y1: this.dragStart.y,
        x2: pos.x,
        y2: pos.y,
        label: this.tool === 'plank'
          ? `Plank ${Math.round(len)}px`
          : `Rope ${Math.round(len / 14)} links`,
      };
    } else {
      this.preview = null;
    }
  }

  onUp(event) {
    this.mouse.down = false;
    if (this.grabbed) {
      const engine = this.world.engine;
      engine.constraints = engine.constraints.filter((c) => c !== this.mouseLink);
      engine.removeParticle(this.mouseParticle);
      this.grabbed = null;
      this.mouseParticle = null;
      this.mouseLink = null;
    }
    if (this.dragStart) {
      const pos = this.toWorld(event);
      const dx = pos.x - this.dragStart.x;
      const dy = pos.y - this.dragStart.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        if (this.tool === 'plank') {
          this.world.spawn('plank', this.dragStart.x, this.dragStart.y, {
            length: len,
            angle: Math.atan2(dy, dx),
          });
        } else if (this.tool === 'rope') {
          this.world.spawn('rope', this.dragStart.x, this.dragStart.y, {
            x2: pos.x,
            y2: pos.y,
            links: Math.max(4, Math.min(20, Math.round(len / 14))),
          });
        }
      }
      this.dragStart = null;
      this.preview = null;
    }
  }

  onKey(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      this.setTool(tool.id);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      this.hooks.onAction('pause');
    } else if (key === 'w') {
      this.hooks.onAction('wreck');
    } else if (key === 'b') {
      this.bombArmed = true;
      this.hooks.onHint('Bomb armed — click the yard to detonate.');
    } else if (key === 'g') {
      this.hooks.onAction('wind');
    } else if (key === 'm') {
      this.hooks.onAction('gravity');
    } else if (key === 'c') {
      this.hooks.onAction('clear');
    } else if (key === 'r') {
      this.hooks.onAction('reset');
    }
  }

  // The toolbar buttons call this; the game loop reads the same actions.
  runAction(id) {
    if (id === 'wreck') {
      this.world.wreck();
      this.hooks.onHint('The wrecking ball swings!');
    } else if (id === 'bomb') {
      this.bombArmed = true;
      this.hooks.onHint('Bomb armed — click the yard to detonate.');
    } else if (id === 'wind') {
      this.world.windGust();
      this.hooks.onHint('A gust blows in from the left!');
    } else if (id === 'gravity') {
      const moon = this.world.toggleMoonGravity();
      this.hooks.onHint(moon ? 'Moon gravity — everything floats!' : 'Earth gravity restored.');
    } else if (id === 'clear') {
      this.world.clear();
      this.hooks.onHint('Yard cleared. Build something new!');
    }
    this.hooks.onAction(id);
  }
}
