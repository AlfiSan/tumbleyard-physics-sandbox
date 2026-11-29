// The screenshot scenes: what `?shot=<name>` builds and how long it lets the
// world run before the first frame is painted. Each one is a real play of the
// game's own code — the same spawn, step and render path a player gets —
// frozen at the moment the scene reads best. The names double as the
// screenshot file names, so the cover is the tower shot.

export const SHOTS = {
  // A tower mid-build: crates and planks stacked by the star pole, a ball
  // rolling in, a wheel waiting on the meadow. The toolbar is visible above.
  tower: {
    file: '1-tower.jpg',
    steps: 110,
    caption: 'A tower rising by the star pole',
    build(world) {
      world.buildTower(6);
      world.spawn('ball', 430, 420, { radius: 20 });
      world.spawn('wheel', 520, 688, { radius: 28 });
      world.spawn('plank', 180, 500, { length: 130, angle: 0.5 });
    },
  },

  // The same yard a moment later, the crane's ball swinging through the
  // tower: crates and planks flying, dust in the air, the tower mid-collapse.
  collapse: {
    file: '2-collapse.jpg',
    steps: 55,
    caption: 'The wrecking ball meets the tower',
    build(world) {
      world.buildTower(8);
      world.spawn('ball', 470, 500, { radius: 20 });
      world.wreck();
      // Let the ball swing into the tower's upper stories, then set off a
      // blast at its base: the ball knocks the top askew while the blast
      // takes the base out, and the whole tower comes down at once.
      for (let i = 0; i < 45; i++) world.step();
      world.explodeAt(300, 690);
    },
  },

  // A plank-and-wheels vehicle launched off the ramp, caught mid-flight
  // over the pit with the landing pad ahead of it.
  vehicle: {
    file: '3-vehicle.jpg',
    steps: 8,
    caption: 'A home-built vehicle flying over the pit',
    build(world) {
      world.buildVehicle();
      world.spawn('block', 220, 690, { size: 52 });
      world.spawn('block', 278, 690, { size: 52 });
      world.spawn('plank', 190, 640, { length: 160, angle: 0 });
    },
  },

  // The payoff: a tall tower with a ball balanced on top, touching the star,
  // the goal banner up and the height meter showing the result.
  goal: {
    file: '4-goal.jpg',
    steps: 150,
    caption: 'The tower touches the star',
    build(world) {
      // Eight stories beside the pole, so the star itself stays visible
      // while the ball on top reaches its height.
      world.buildTower(8, 380);
      // Nail the base row down so the tall tower stands long enough to be
      // photographed — the Pin tool does exactly this in live play.
      for (const body of world.bodies) {
        if (body.kind === 'block') {
          for (const p of body.points) {
            if (p.y > 690) p.pinned = true;
          }
        }
      }
      world.spawn('ball', 380, 130, { radius: 20 });
      world.spawn('wheel', 560, 688, { radius: 28 });
    },
  },
};

// Build the named scene and run it forward `steps` fixed slices, so the
// screenshot catches the world mid-motion, not at rest.
export function runShot(world, name) {
  const shot = SHOTS[name];
  if (!shot) return null;
  shot.build(world);
  for (let i = 0; i < shot.steps; i++) world.step();
  return shot;
}
