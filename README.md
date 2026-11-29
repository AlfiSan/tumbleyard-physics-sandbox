# tumbleyard-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AlfiSan/tumbleyard-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AlfiSan/tumbleyard-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleyard is a 2D physics sandbox that runs in a desktop browser from static files, no network needed. Build towers from planks and crates, roll wheels, hang ropes, then test what you built: swing the crane's wrecking ball into it, set off a bomb, or call a wind gust and watch it tumble.

Two goals give the free play a point: **reach the star** by building a tower tall enough to touch it, and **jump the pit** by building a vehicle that launches off the ramp and lands on the far pad. A height meter, part count and tumble counter keep score, and moon gravity makes everything floaty.

The physics is a small verlet engine written for this game — particles joined by distance constraints, so planks bend a little, crates hold their shape, wheels roll and ropes sag. Everything is drawn on one canvas with plain shapes and gradients; no assets are fetched.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and build. Tools: Plank, Block, Ball, Wheel, Rope, Pin, Grab, Erase (keys 1–8). Actions: Wrecking Ball (W), Bomb (B, then click), Wind Gust (G), Moon Gravity (M), Clear Yard (C), Reset (R), Pause (Space).

Screenshot scenes live at `?shot=tower`, `?shot=collapse`, `?shot=vehicle` and `?shot=goal`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wdeqmxnx&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
