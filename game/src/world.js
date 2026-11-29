// The world: everything the player builds, breaks and scores with. It owns
// the engine, the bodies on it, the dust kicked up by impacts, the crane's
// wrecking ball, and the two goals the yard is about — reaching the star with
// a tower, and getting a vehicle across the pit.

import { Engine, makeConstraint } from './physics.js';
import { STAR, WORLD, CULL_BELOW_Y } from './config.js';
import {
  makePlank, makeBlock, makeBall, makeWheel, makeRope, makeAnchor,
  destroyBody, bodyCentre, bodyTop,
} from './parts.js';

export class World {
  constructor(seed = 1) {
    this.engine = new Engine();
    this.bodies = [];
    this.dust = [];
    this.seed = seed;
    this.wreckingBall = null;
    this.moonGravity = false;
    // Goals and the scoreboard.
    this.starReached = false;
    this.starReachedAt = 0;
    this.gapCrossed = false;
    this.gapCrossedAt = 0;
    this.partsBuilt = 0;
    this.tumbles = 0;
    this.elapsed = 0;
    // The tallest the yard has ever stood, and the peak it fell from.
    this.peakTop = WORLD.height;
    this.peakBeforeFall = WORLD.height;
    this.settledFrames = 0;
  }

  // ---- building ----------------------------------------------------------

  spawn(kind, x, y, opts = {}) {
    let body = null;
    if (kind === 'plank') {
      const len = opts.length ?? 140;
      const ang = opts.angle ?? -0.35;
      body = makePlank(this.engine, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    } else if (kind === 'block') {
      body = makeBlock(this.engine, x, y, opts.size ?? 52);
    } else if (kind === 'ball') {
      body = makeBall(this.engine, x, y, opts.radius ?? 20);
    } else if (kind === 'wheel') {
      body = makeWheel(this.engine, x, y, opts.radius ?? 30);
    } else if (kind === 'rope') {
      body = makeRope(this.engine, x, y, opts.x2 ?? x + 90, opts.y2 ?? y + 90, opts.links ?? 10);
    } else if (kind === 'anchor') {
      body = makeAnchor(this.engine, x, y);
    }
    if (!body) return null;
    this.bodies.push(body);
    this.partsBuilt++;
    return body;
  }

  removeBody(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    destroyBody(this.engine, body);
  }

  // The body whose nearest particle is within `radius` of (x, y), or null.
  bodyAt(x, y, radius = 34) {
    let best = null;
    let bestD = radius;
    for (const body of this.bodies) {
      for (const p of body.points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = body;
        }
      }
    }
    return best;
  }

  // The single particle nearest (x, y), for the grab tool and pinning.
  particleAt(x, y, radius = 30) {
    let best = null;
    let bestD = radius;
    for (const p of this.engine.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  clear() {
    for (const body of [...this.bodies]) this.removeBody(body);
    this.wreckingBall = null;
    this.dust = [];
    this.starReached = false;
    this.gapCrossed = false;
    this.partsBuilt = 0;
    this.tumbles = 0;
    this.peakTop = WORLD.height;
  }

  // ---- actions -----------------------------------------------------------

  // The crane's wrecking ball: a heavy steel ball on a chain from a pivot
  // high above the yard. The crane rolls to sit over the tallest thing the
  // player built, and the chain is sized so the ball swings through the
  // tower's upper stories — the part a wrecking ball can actually knock off.
  // Called once it appears; called again it is hauled back and let go.
  wreck() {
    // The tallest body's centre is where the crane parks itself.
    let pivotX = 560;
    let bestTop = Infinity;
    for (const body of this.bodies) {
      if (body.kind === 'anchor' || body.kind === 'wreckball' || body.wreck) continue;
      const top = bodyTop(body);
      if (top < bestTop) {
        bestTop = top;
        pivotX = bodyCentre(body).x;
      }
    }
    pivotX = Math.max(180, Math.min(1080, pivotX));
    // The ball hangs to just below the tower's top, so its swing meets the
    // upper stories head-on.
    const ballRestY = bestTop === Infinity ? 420 : Math.min(560, bestTop + 120);
    if (!this.wreckingBall) {
      const pivot = makeAnchor(this.engine, pivotX, 60);
      const links = Math.max(4, Math.round((ballRestY - 94) / 45));
      const chain = makeRope(this.engine, pivotX, 60, pivotX, ballRestY - 34, links);
      chain.points[0].pinned = true;
      chain.wreck = true;
      // The ball is eight times as heavy as a crate's corner, so it
      // ploughs through a tower instead of bouncing off it. It hangs 34
      // below the chain's last link, which is the tie's rest length.
      const ball = makeBall(this.engine, pivotX, ballRestY, 30, 8);
      ball.kind = 'wreckball';
      this.engine.addConstraint(
        // Tie the ball to the chain's last link.
        { a: chain.points[chain.points.length - 1], b: ball.points[0], rest: 34, stiffness: 1 },
      );
      this.bodies.push(chain, ball);
      this.wreckingBall = { pivot, chain, ball, pivotX };
    }
    const ball = this.wreckingBall.ball.points[0];
    const chain = this.wreckingBall.chain.points;
    const px = this.wreckingBall.pivotX;
    // Haul it to the left and let go: the swing carries it into the tower.
    // The shove is rightward (previous position behind it), so the ball
    // arrives at the tower's upper stories at full speed on its first swing.
    ball.x = px - 180;
    ball.y = ballRestY - 60;
    ball.px = ball.x - 4;
    ball.py = ball.y;
    for (let i = 1; i < chain.length; i++) {
      const t = i / (chain.length - 1);
      chain[i].x = px + (ball.x - px) * t;
      chain[i].y = 60 + (ball.y - 60) * t;
      chain[i].px = chain[i].x;
      chain[i].py = chain[i].y;
    }
    return this.wreckingBall;
  }

  explodeAt(x, y) {
    this.engine.explode(x, y, 560, 280);
  }

  windGust() {
    this.engine.windImpulse = 2.5;
  }

  toggleMoonGravity() {
    this.moonGravity = !this.moonGravity;
    this.engine.gravityScale = this.moonGravity ? 0.35 : 1;
    return this.moonGravity;
  }

  // ---- simulation ----------------------------------------------------------

  step() {
    const dt = WORLD.stepSeconds;
    for (let s = 0; s < WORLD.substeps; s++) this.engine.step(dt / WORLD.substeps);
    this.elapsed += dt;
    this.updateDust();
    this.updateGoals();
    this.cullFallen();
    // Turn hard impacts into dust puffs.
    for (const hit of this.engine.impacts) {
      this.spawnDust(hit.x, hit.y, hit.strength);
    }
    this.engine.impacts.length = 0;
  }

  spawnDust(x, y, strength) {
    const n = Math.round(3 + strength * 9);
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 90,
        vy: -Math.random() * 70,
        life: 0.5 + Math.random() * 0.4,
        age: 0,
        size: 3 + Math.random() * 5 * strength,
      });
    }
  }

  updateDust() {
    const dt = WORLD.stepSeconds;
    for (const d of this.dust) {
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 160 * dt;
    }
    this.dust = this.dust.filter((d) => d.age < d.life);
  }

  // The tallest point of anything standing, in centimetres of tower.
  towerHeightCm() {
    const top = this.topY();
    return Math.max(0, Math.round((720 - top) / 4));
  }

  topY() {
    let top = WORLD.height;
    for (const body of this.bodies) {
      // The crane's chain and ball hang high by design; they are not the tower.
      if (body.kind === 'anchor' || body.kind === 'wreckball' || body.wreck) continue;
      top = Math.min(top, bodyTop(body));
    }
    return top;
  }

  updateGoals() {
    const top = this.topY();
    if (top < this.peakTop) this.peakTop = top;
    // A tumble: the yard stood tall, then lost a big chunk of height.
    if (this.peakTop < 480 && top > this.peakTop + 130) {
      this.tumbles++;
      this.peakBeforeFall = this.peakTop;
      this.peakTop = top;
    }
    // The star: any part up high near the pole touches it.
    if (!this.starReached) {
      for (const body of this.bodies) {
        for (const p of body.points) {
          if (p.y < STAR.reachY && p.x > STAR.poleX - 130 && p.x < STAR.poleX + 130) {
            this.starReached = true;
            this.starReachedAt = this.elapsed;
            break;
          }
        }
        if (this.starReached) break;
      }
    }
    // The gap: any wheel or ball that started on the meadow and is now
    // rolling on the landing pad made it across.
    if (!this.gapCrossed) {
      for (const body of this.bodies) {
        if (body.kind !== 'wheel' && body.kind !== 'ball') continue;
        const c = bodyCentre(body);
        if (c.x > 1000 && c.y < 716) {
          this.gapCrossed = true;
          this.gapCrossedAt = this.elapsed;
          break;
        }
      }
    }
  }

  cullFallen() {
    for (const body of [...this.bodies]) {
      if (body.kind === 'wreckball') continue;
      let gone = true;
      for (const p of body.points) {
        if (p.y < CULL_BELOW_Y) {
          gone = false;
          break;
        }
      }
      if (gone) this.removeBody(body);
    }
  }

  // ---- demo builders -----------------------------------------------------

  // A tower of crates and planks near the star pole, `stories` high. Each
  // story is two crates side by side with a plank across their tops, so the
  // tower stands on a wide, grippy base instead of balancing on one crate.
  // Stories are built one at a time with a short settle between them — the
  // way a player builds — so each floor rests before the next one lands.
  // Every story spawns at its resting height (centres 68 apart, the plank
  // 34 above its crates), so nothing is born overlapping and the tower
  // never gets the shove that used to knock it down.
  buildTower(stories = 6, x = STAR.poleX) {
    const baseY = 689;
    for (let s = 0; s < stories; s++) {
      const y = baseY - s * 68;
      this.spawn('block', x - 30, y, { size: 52 });
      this.spawn('block', x + 30, y, { size: 52 });
      this.spawn('plank', x - 62, y - 34, { length: 124, angle: 0 });
      for (let i = 0; i < 25; i++) this.step();
    }
    return this;
  }

  // A little vehicle in flight over the pit: a plank chassis on two wheels,
  // caught just after launching off the ramp, sailing toward the landing
  // pad. Axles pin the chassis ends to the wheel hubs, and a third link
  // joins the two hubs, so the frame is a rigid triangle that holds
  // together in the air. It starts level with a brisk rightward push, so
  // it reads as one compact machine mid-jump, not a tumble.
  buildVehicle() {
    const wheelA = this.spawn('wheel', 850, 600, { radius: 28 });
    const wheelB = this.spawn('wheel', 910, 585, { radius: 28 });
    const chassis = this.spawn('plank', 840, 560, { length: 120, angle: -0.2 });
    // Axles pin the chassis ends to the wheel hubs, so it holds together
    // in the air. Their rest length is the distance the parts already sit
    // at — a made-up length would yank the vehicle apart on the first step.
    // A third link joins the two hubs, so the frame is a rigid triangle:
    // the wheels can neither spread nor fold under the chassis in flight.
    this.engine.addConstraint(makeConstraint(chassis.points[0], wheelA.hub, 1));
    this.engine.addConstraint(makeConstraint(chassis.points[1], wheelB.hub, 1));
    this.engine.addConstraint(makeConstraint(wheelA.hub, wheelB.hub, 1));
    // A brisk rightward push, in pixels per substep (five substeps a step).
    for (const p of [...wheelA.points, ...wheelB.points, ...chassis.points]) {
      p.px = p.x - 3;
    }
    return { wheelA, wheelB, chassis };
  }

  // A small welcome scene for a fresh yard: a couple of crates, a ball and
  // a plank, so the game never opens on an empty field.
  buildWelcome() {
    this.spawn('block', 220, 690, { size: 52 });
    this.spawn('block', 278, 690, { size: 52 });
    this.spawn('plank', 190, 640, { length: 160, angle: 0 });
    this.spawn('ball', 470, 680, { radius: 22 });
    this.spawn('wheel', 560, 688, { radius: 28 });
    return this;
  }
}
