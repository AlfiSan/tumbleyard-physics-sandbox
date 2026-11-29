// The parts a player can build with. Each factory adds its particles and
// constraints to the engine and returns a body object the world tracks:
//   kind — what it is, for the renderer and the toolbar
//   points — its particles, in draw order
//   extra — per-kind numbers (a wheel's radius, a plank's length, ...)
// A body is only ever a handful of particles, so the yard stays fast even
// with a hundred parts on it.

import { makeParticle, makeConstraint } from './physics.js';

let nextBodyId = 1;

function newBody(kind, points, extra = {}) {
  return { id: nextBodyId++, kind, points, ...extra };
}

// A wooden plank: two end particles joined by a stiff bar. Drag in the yard
// to lay one of any length and angle; planks are the tower builder's brick.
export function makePlank(engine, x1, y1, x2, y2) {
  const a = engine.addParticle(makeParticle(x1, y1, 5));
  const b = engine.addParticle(makeParticle(x2, y2, 5));
  engine.addConstraint(makeConstraint(a, b, 1));
  engine.addEdge(a, b);
  const length = Math.hypot(x2 - x1, y2 - y1);
  return newBody('plank', [a, b], { length });
}

// A crate: four corners with edges and both diagonals, so it holds its
// square shape under a load and stacks into towers.
export function makeBlock(engine, cx, cy, size = 52) {
  const h = size / 2;
  const corners = [
    engine.addParticle(makeParticle(cx - h, cy - h, 5)),
    engine.addParticle(makeParticle(cx + h, cy - h, 5)),
    engine.addParticle(makeParticle(cx + h, cy + h, 5)),
    engine.addParticle(makeParticle(cx - h, cy + h, 5)),
  ];
  const link = (i, j, stiff = 1) =>
    engine.addConstraint(makeConstraint(corners[i], corners[j], stiff));
  link(0, 1); link(1, 2); link(2, 3); link(3, 0);
  link(0, 2, 1); link(1, 3, 1);
  // The crate's four sides are solid: things rest on them.
  engine.addEdge(corners[0], corners[1]);
  engine.addEdge(corners[1], corners[2]);
  engine.addEdge(corners[2], corners[3]);
  engine.addEdge(corners[3], corners[0]);
  return newBody('block', corners, { size });
}

// A bouncy ball: a single fat particle. Cheap, round, and the easiest way
// to test whether a tower is really stable. `mass` makes a heavier ball —
// the wrecking ball is one of these, eight times as heavy as a crate's
// corner, so it ploughs through a tower instead of bouncing off it.
export function makeBall(engine, x, y, radius = 20, mass = 1) {
  const p = engine.addParticle(makeParticle(x, y, radius, mass));
  return newBody('ball', [p], { radius });
}

// A wheel: a hub with eight rim particles, spokes and a rim ring. It rolls
// on the ground and makes a chassis into a vehicle when a plank rests on it.
export function makeWheel(engine, x, y, radius = 30) {
  const hub = engine.addParticle(makeParticle(x, y, 7));
  const rim = [];
  const spokes = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = engine.addParticle(makeParticle(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 5));
    rim.push(p);
    spokes.push(engine.addConstraint(makeConstraint(hub, p, 1)));
  }
  for (let i = 0; i < 8; i++) {
    engine.addConstraint(makeConstraint(rim[i], rim[(i + 1) % 8], 1));
    engine.addEdge(rim[i], rim[(i + 1) % 8]);
  }
  return newBody('wheel', [hub, ...rim], { radius, hub, rim });
}

// A rope: a chain of small particles. Its first link is nailed to whatever
// the player dragged from (a part, or thin air), the rest hangs free and can
// be tied to another part by dragging its end onto it.
export function makeRope(engine, x1, y1, x2, y2, links = 10) {
  const points = [];
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    const p = engine.addParticle(makeParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4));
    points.push(p);
  }
  for (let i = 0; i < links; i++) {
    engine.addConstraint(makeConstraint(points[i], points[i + 1], 0.9));
  }
  return newBody('rope', points, { links });
}

// A pinned particle the player nails a part to: used by the Pin tool and by
// the crane that holds the wrecking ball.
export function makeAnchor(engine, x, y) {
  const p = engine.addParticle(makeParticle(x, y, 5));
  p.pinned = true;
  return newBody('anchor', [p], {});
}

// Remove every particle of a body from the engine.
export function destroyBody(engine, body) {
  for (const p of body.points) engine.removeParticle(p);
}

// The body's centre, for the scoreboard and the goal checks.
export function bodyCentre(body) {
  let x = 0;
  let y = 0;
  for (const p of body.points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.points.length, y: y / body.points.length };
}

// The highest (smallest y) particle of a body, for the tower-height meter.
export function bodyTop(body) {
  let top = Infinity;
  for (const p of body.points) top = Math.min(top, p.y);
  return top;
}
