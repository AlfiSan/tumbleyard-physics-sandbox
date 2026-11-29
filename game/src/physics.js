// Tumbleyard's physics: a small position-based (verlet) engine written for
// this game. Every part is a few particles joined by distance constraints:
// a plank is two particles and a stiff bar, a crate is four corners with
// edges and diagonals, a wheel is a hub with a ring of rim particles, a rope
// is a chain. The solver runs in fixed 1/60s slices, so the same scene
// always falls the same way.

import { WORLD, TERRAIN } from './config.js';

let nextParticleId = 1;

export function makeParticle(x, y, radius = 6, mass = 1) {
  return {
    id: nextParticleId++,
    x, y,
    px: x, py: y,
    r: radius,
    pinned: false,
    // Inverse mass: the solver and the collisions split every correction by
    // it, so a heavy wrecking ball shoves crates around while a light rope
    // link barely moves it. Pinned particles act as infinite mass.
    invMass: 1 / mass,
    // Scratch velocity used by the mouse grab and the wind.
    vx: 0, vy: 0,
  };
}

export function makeConstraint(a, b, stiffness = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiffness };
}

export class Engine {
  constructor() {
    this.particles = [];
    this.constraints = [];
    // Solid edges: the bars and rims bodies rest on. A plank is one edge,
    // a crate is its four sides, a wheel is its eight rim pieces; ropes
    // have none. Particles collide with edges, so a crate can sit on the
    // middle of a plank, not only on its ends.
    this.edges = [];
    this.gravity = WORLD.gravity;
    this.gravityScale = 1;
    this.paused = false;
    // A one-shot horizontal shove (the Wind Gust action) applied on the
    // next step, then cleared.
    this.windImpulse = 0;
    // Impact events the renderer turns into dust: {x, y, strength}.
    this.impacts = [];
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addEdge(a, b) {
    const edge = { a, b };
    this.edges.push(edge);
    return edge;
  }

  removeParticle(p) {
    const i = this.particles.indexOf(p);
    if (i >= 0) this.particles.splice(i, 1);
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
    this.edges = this.edges.filter((e) => e.a !== p && e.b !== p);
  }

  // One fixed slice of the world.
  step(dt = WORLD.stepSeconds) {
    const g = this.gravity * this.gravityScale;
    const drag = WORLD.airDrag;
    for (const p of this.particles) {
      if (p.pinned) {
        p.px = p.x;
        p.py = p.y;
        continue;
      }
      const vx = (p.x - p.px) * drag + this.windImpulse * p.invMass;
      const vy = (p.y - p.py) * drag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g * dt * dt;
      p.vx = vx / dt;
      p.vy = vy / dt;
      // Sleep: a particle barely moving is damped hard, so a tower that
      // has settled stays settled instead of creeping apart on numerical
      // noise. Fast action — a swing, a fall, a blast — is far above the
      // threshold and never notices.
      const mx = p.x - p.px;
      const my = p.y - p.py;
      if (mx * mx + my * my < 0.36) {
        p.px = p.x - mx * 0.5;
        p.py = p.y - my * 0.5;
      }
    }
    this.windImpulse = 0;

    for (let pass = 0; pass < WORLD.constraintPasses; pass++) {
      for (const c of this.constraints) this.solveConstraint(c);
    }
    this.collide();
  }

  solveConstraint(c) {
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const diff = ((dist - c.rest) / dist) * c.stiffness;
    const ox = dx * diff;
    const oy = dy * diff;
    // A pinned particle is infinite mass; otherwise the correction splits
    // by inverse mass, so the heavy end of a link barely moves.
    const wa = a.pinned ? 0 : a.invMass;
    const wb = b.pinned ? 0 : b.invMass;
    const sum = wa + wb;
    if (sum === 0) return;
    // The two ends share the correction: a free end takes the whole of it
    // when its partner is pinned, half when both are free.
    a.x += ox * (wa / sum);
    a.y += oy * (wa / sum);
    b.x -= ox * (wb / sum);
    b.y -= oy * (wb / sum);
  }

  collide() {
    const ps = this.particles;
    // Particles against the terrain segments and the yard's walls.
    for (const p of ps) {
      if (p.pinned) continue;
      for (const s of TERRAIN) this.collideSegment(p, s.x1, s.y1, s.x2, s.y2);
      // Particles against every solid edge of every body — the planks,
      // crate sides and wheel rims the world is built from.
      for (const e of this.edges) {
        if (e.a === p || e.b === p) continue;
        this.collideSegment(p, e.a.x, e.a.y, e.b.x, e.b.y);
      }
      if (p.x < p.r) p.x = p.r;
      if (p.x > WORLD.width - p.r) p.x = WORLD.width - p.r;
      if (p.y < p.r) p.y = p.r;
      if (p.y > WORLD.height - p.r) {
        p.y = WORLD.height - p.r;
        p.py = p.y + (p.py - p.y) * -WORLD.bounce;
      }
    }
    // Round particles against each other, so balls stack and wheels roll
    // over planks instead of sinking through them. The push is positional;
    // the friction below scrubs the sliding, so a crate stacked on a plank
    // grips it instead of skating off.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / d * 0.5;
        const ox = dx * push;
        const oy = dy * push;
        // Push apart, previous positions moving with the particles, so the
        // correction adds no phantom velocity of its own. The split follows
        // inverse mass: a heavy ball shoves a light crate, not the reverse.
        const wa = a.pinned ? 0 : a.invMass;
        const wb = b.pinned ? 0 : b.invMass;
        const wsum = wa + wb;
        const sa = wsum === 0 ? 0 : (wa / wsum) * 2;
        const sb = wsum === 0 ? 0 : (wb / wsum) * 2;
        if (!a.pinned) { a.x -= ox * sa; a.y -= oy * sa; a.px -= ox * sa; a.py -= oy * sa; }
        if (!b.pinned) { b.x += ox * sb; b.y += oy * sb; b.px += ox * sb; b.py += oy * sb; }
        // Friction on the contact: kill half of the relative sliding
        // velocity along the tangent, split between the two particles.
        const rvx = (a.x - a.px) - (b.x - b.px);
        const rvy = (a.y - a.py) - (b.y - b.py);
        const tx = -ny;
        const ty = nx;
        const rvt = (rvx * tx + rvy * ty) * 0.25;
        if (!a.pinned) { a.px += tx * rvt; a.py += ty * rvt; }
        if (!b.pinned) { b.px -= tx * rvt; b.py -= ty * rvt; }
      }
    }
  }

  collideSegment(p, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    let ox = p.x - cx;
    let oy = p.y - cy;
    const d = Math.hypot(ox, oy);
    if (d >= p.r || d === 0) return;
    ox /= d;
    oy /= d;
    const depth = p.r - d;
    // Push out — and move the previous position with it, so the correction
    // itself adds no velocity. (A push that moves only the position becomes
    // a phantom kick of the push's size, and a stack of crates gets shot
    // sideways by its own settling.)
    p.x += ox * depth;
    p.y += oy * depth;
    p.px += ox * depth;
    p.py += oy * depth;
    // How hard the particle hit: the renderer turns hard hits into dust.
    const impactSpeed = Math.abs((p.x - p.px) * ox + (p.y - p.py) * oy);
    if (impactSpeed > 260 && this.impacts.length < 40) {
      this.impacts.push({ x: cx, y: cy, strength: Math.min(1, impactSpeed / 900) });
    }
    // Cancel the velocity into the surface, with a little bounce.
    const vn = (p.x - p.px) * ox + (p.y - p.py) * oy;
    if (vn < 0) {
      p.px += ox * vn * (1 + WORLD.bounce);
      p.py += oy * vn * (1 + WORLD.bounce);
    }
    // Friction: scrub the along-surface velocity, so crates stacked on
    // planks grip instead of sliding off each other.
    const tx = -oy;
    const ty = ox;
    const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
    p.px += tx * vt * WORLD.friction * 0.4;
    p.py += ty * vt * WORLD.friction * 0.4;
  }

  // A radial blast: everything near (x, y) is thrown away from the centre.
  explode(x, y, power = 520, radius = 260) {
    for (const p of this.particles) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d === 0) continue;
      const fall = 1 - d / radius;
      // A heavy particle is thrown less far than a light one.
      const shove = (power * fall * p.invMass) / 60;
      p.px -= (dx / d) * shove;
      p.py -= (dy / d) * shove;
    }
    this.impacts.push({ x, y, strength: 1 });
  }
}
