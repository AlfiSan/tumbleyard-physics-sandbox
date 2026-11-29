// The renderer: everything the player sees of the yard, drawn on one 2D
// canvas. No images, no fonts from the network — the whole look is shapes,
// gradients and the system font, so the game runs from plain static files.

import { WORLD, TERRAIN, STAR, PALETTE } from './config.js';
import { bodyCentre } from './parts.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  draw(world, view) {
    const ctx = this.ctx;
    this.time = view.time;
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    this.drawSky(ctx);
    this.drawTerrain(ctx);
    this.drawStarPole(ctx, world);
    for (const body of world.bodies) this.drawBody(ctx, body);
    this.drawDust(ctx, world);
    if (view.preview) this.drawPreview(ctx, view.preview);
    if (view.hover) this.drawHover(ctx, view.hover);
  }

  // ---- backdrop ----------------------------------------------------------

  drawSky(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.7, PALETTE.skyBottom);
    sky.addColorStop(1, '#cfe8c0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Sun, top right, with soft rays.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1130, 110, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.45)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(1130 + Math.cos(a) * 58, 110 + Math.sin(a) * 58);
      ctx.lineTo(1130 + Math.cos(a) * 76, 110 + Math.sin(a) * 76);
      ctx.stroke();
    }

    // Three clouds drifting slowly across the sky.
    ctx.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 430 + this.time * (6 + i * 3)) % (WORLD.width + 260)) - 130;
      const cy = 90 + i * 55;
      this.cloud(ctx, cx, cy, 1 - i * 0.18);
    }

    // Rolling hills behind the yard.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 720);
    ctx.quadraticCurveTo(320, 600, 640, 700);
    ctx.quadraticCurveTo(960, 780, 1280, 690);
    ctx.lineTo(1280, 720);
    ctx.closePath();
    ctx.fill();
  }

  cloud(ctx, x, y, scale) {
    ctx.beginPath();
    ctx.arc(x, y, 26 * scale, 0, Math.PI * 2);
    ctx.arc(x + 28 * scale, y - 8 * scale, 22 * scale, 0, Math.PI * 2);
    ctx.arc(x + 56 * scale, y, 24 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTerrain(ctx) {
    // Dirt body: the polygon under the ground line, pit included.
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.moveTo(0, 720);
    for (const s of TERRAIN) ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(1280, 800);
    ctx.lineTo(0, 800);
    ctx.closePath();
    ctx.fill();
    // The pit's dark interior.
    ctx.fillStyle = PALETTE.pit;
    ctx.fillRect(760, 656, 200, 144);
    // Grass caps on the flat stretches and the ramp.
    ctx.strokeStyle = PALETTE.grass;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (const s of TERRAIN.slice(0, 2)) {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1 - 2);
      ctx.lineTo(s.x2, s.y2 - 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(960, 718);
    ctx.lineTo(1280, 718);
    ctx.stroke();
    // Painted signs on the ground, in dark ink so they read against the sky.
    ctx.fillStyle = '#3d2b1a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAUNCH RAMP', 690, 628);
    ctx.fillText('LANDING PAD', 1120, 690);
    ctx.textAlign = 'left';
  }

  // The goal pole: a striped pole with a golden star on top. A faint dashed
  // line marks the height a tower must reach to touch the star.
  drawStarPole(ctx, world) {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(STAR.poleX, 720);
    ctx.lineTo(STAR.poleX, STAR.poleTopY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,77,0.55)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(STAR.poleX - 130, STAR.reachY);
    ctx.lineTo(STAR.poleX + 130, STAR.reachY);
    ctx.stroke();
    ctx.setLineDash([]);
    this.drawStar(ctx, STAR.poleX, STAR.starY, world.starReached ? 34 : 26);
    ctx.fillStyle = '#5b4636';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('REACH THE STAR', STAR.poleX - 62, STAR.poleTopY - 44);
  }

  drawStar(ctx, x, y, r) {
    ctx.fillStyle = PALETTE.star;
    ctx.strokeStyle = '#c9930a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ---- bodies --------------------------------------------------------------

  drawBody(ctx, body) {
    if (body.kind === 'plank') this.drawPlank(ctx, body);
    else if (body.kind === 'block') this.drawBlock(ctx, body);
    else if (body.kind === 'ball') this.drawBall(ctx, body);
    else if (body.kind === 'wheel') this.drawWheel(ctx, body);
    else if (body.kind === 'rope') this.drawRope(ctx, body);
    else if (body.kind === 'wreckball') this.drawWreckball(ctx, body);
    // Anchors are invisible nails: nothing to draw.
  }

  drawPlank(ctx, body) {
    const [a, b] = body.points;
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.woodLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 2);
    ctx.lineTo(b.x, b.y - 2);
    ctx.stroke();
  }

  drawBlock(ctx, body) {
    const pts = body.points;
    // Draw the crate a touch larger than its corner particles, so stacked
    // crates look like they touch instead of floating on their collision gap.
    const c = bodyCentre(body);
    const q = pts.map((p) => ({
      x: c.x + (p.x - c.x) * 1.19,
      y: c.y + (p.y - c.y) * 1.19,
    }));
    ctx.beginPath();
    ctx.moveTo(q[0].x, q[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y);
    ctx.closePath();
    ctx.fillStyle = PALETTE.crate;
    ctx.fill();
    ctx.strokeStyle = PALETTE.crateDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cross braces, like a real shipping crate.
    ctx.strokeStyle = 'rgba(168,84,36,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(q[0].x, q[0].y);
    ctx.lineTo(q[2].x, q[2].y);
    ctx.moveTo(q[1].x, q[1].y);
    ctx.lineTo(q[3].x, q[3].y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBall(ctx, body) {
    const p = body.points[0];
    const r = body.radius;
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, '#ff8a7a');
    grad.addColorStop(1, '#d63c2a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a82a1d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWheel(ctx, body) {
    const { hub, rim, radius } = body;
    // The tyre is drawn a rim-particle wider than the physics ring, so the
    // wheel visibly touches the ground it rolls on.
    const tyre = radius + 5;
    ctx.fillStyle = PALETTE.rubber;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, tyre, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22252c';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes.
    ctx.strokeStyle = PALETTE.metal;
    ctx.lineWidth = 4;
    for (const p of rim) {
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8b23a';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9a7414';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawRope(ctx, body) {
    ctx.strokeStyle = body.wreck ? '#6b7280' : PALETTE.rope;
    ctx.lineWidth = body.wreck ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(body.points[0].x, body.points[0].y);
    for (let i = 1; i < body.points.length; i++) {
      ctx.lineTo(body.points[i].x, body.points[i].y);
    }
    ctx.stroke();
  }

  drawWreckball(ctx, body) {
    const p = body.points[0];
    const r = body.radius;
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, '#9aa5b5');
    grad.addColorStop(1, '#3c4454');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22252c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawDust(ctx, world) {
    for (const d of world.dust) {
      const alpha = Math.max(0, 1 - d.age / d.life) * 0.55;
      ctx.fillStyle = `rgba(190,160,120,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The ghost of the plank or rope the player is about to place.
  drawPreview(ctx, preview) {
    ctx.strokeStyle = 'rgba(43,108,176,0.85)';
    ctx.lineWidth = preview.kind === 'rope' ? 3 : 11;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(preview.x1, preview.y1);
    ctx.lineTo(preview.x2, preview.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2b6cb0';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(preview.label, preview.x2 + 12, preview.y2 - 10);
  }

  drawHover(ctx, hover) {
    ctx.strokeStyle = 'rgba(43,108,176,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}
