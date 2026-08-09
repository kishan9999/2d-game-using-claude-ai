// Ambient background life: wandering pedestrians, slow roadside traffic,
// and aircraft crossing the sky. Purely decorative -- none of this collides
// with the player's car.

// ---------- Pedestrians ----------

function buildPedestrians(track, count) {
  const peds = [];
  const palette = ["#e0a458", "#5c8ca0", "#c05c5c", "#7a7a7a", "#8a6bb0"];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * track.centerline.length);
    const p = track.centerline[idx];
    const pNext = track.centerline[(idx + 1) % track.centerline.length];
    const dx = pNext.x - p.x;
    const dy = pNext.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const side = Math.random() < 0.5 ? 1 : -1;
    const offset = track.roadWidth / 2 + 35 + Math.random() * 25;
    const baseX = p.x + nx * offset * side;
    const baseY = p.y + ny * offset * side;
    peds.push({
      baseX,
      baseY,
      x: baseX,
      y: baseY,
      walkAngle: Math.random() * Math.PI * 2,
      range: 12 + Math.random() * 10,
      speed: 0.4 + Math.random() * 0.3,
      t: Math.random() * Math.PI * 2,
      color: palette[i % palette.length],
    });
  }
  return peds;
}

function updatePedestrian(p, dt) {
  p.t += dt * p.speed;
  const sway = Math.sin(p.t);
  p.x = p.baseX + Math.cos(p.walkAngle) * sway * p.range;
  p.y = p.baseY + Math.sin(p.walkAngle) * sway * p.range;
}

function drawPedestrian(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = "#3a2a1a";
  ctx.beginPath();
  ctx.arc(0, -6, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.color;
  ctx.fillRect(-2, -4, 4, 7);
  ctx.restore();
}

// ---------- Roadside traffic ----------

const TRAFFIC_SPECS = {
  car: { length: 20, width: 11, colors: ["#6b7fd7", "#d78f6b", "#7fd76b", "#c46bd7"] },
  truck: { length: 30, width: 14, colors: ["#d7c96b", "#8a8a8a", "#b0784a"] },
};

function buildTraffic(track, count) {
  const vehicles = [];
  const n = track.centerline.length;
  for (let i = 0; i < count; i++) {
    const kind = Math.random() < 0.6 ? "car" : "truck";
    const spec = TRAFFIC_SPECS[kind];
    const side = Math.random() < 0.5 ? 1 : -1;
    vehicles.push({
      kind,
      length: spec.length,
      width: spec.width,
      color: spec.colors[Math.floor(Math.random() * spec.colors.length)],
      progress: Math.random() * n,
      pointsPerSec: (side > 0 ? 1 : -1) * (2.5 + Math.random() * 2), // slow, follows one side's direction
      side,
      laneOffset: track.roadWidth / 2 + 45,
      x: 0,
      y: 0,
      angle: 0,
    });
  }
  return vehicles;
}

function updateTraffic(v, dt, track) {
  const n = track.centerline.length;
  v.progress = (v.progress + v.pointsPerSec * dt + n) % n;
  const i0 = Math.floor(v.progress);
  const i1 = (i0 + 1) % n;
  const frac = v.progress - i0;
  const p0 = track.centerline[i0];
  const p1 = track.centerline[i1];
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const px = p0.x + dx * frac;
  const py = p0.y + dy * frac;
  v.x = px + nx * v.laneOffset * v.side;
  v.y = py + ny * v.laneOffset * v.side;
  v.angle = v.pointsPerSec >= 0 ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx);
}

function drawTrafficVehicle(ctx, v) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.fillRect(-v.length / 2 + 1, -v.width / 2 + 1, v.length, v.width);
  ctx.fillStyle = v.color;
  ctx.fillRect(-v.length / 2, -v.width / 2, v.length, v.width);
  ctx.fillStyle = "rgba(200,230,255,0.8)";
  ctx.fillRect(v.length / 2 - v.length * 0.35, -v.width / 2 + 2, v.length * 0.25, v.width - 4);
  ctx.restore();
}

// ---------- Aircraft ----------

function buildAircraft(count) {
  const planes = [];
  for (let i = 0; i < count; i++) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    planes.push({
      x: Math.random() * 900,
      y: 15 + Math.random() * 55,
      speed: 20 + Math.random() * 15,
      dir,
    });
  }
  return planes;
}

function updateAircraft(a, dt) {
  a.x += a.dir * a.speed * dt;
  if (a.dir > 0 && a.x > 950) a.x = -50;
  if (a.dir < 0 && a.x < -50) a.x = 950;
}

function drawAircraft(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  if (a.dir < 0) ctx.scale(-1, 1);

  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-42, 0);
  ctx.stroke();

  ctx.fillStyle = "#e8e8f0";
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, -2);
  ctx.lineTo(-4, -7);
  ctx.lineTo(-8, -2);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-8, 2);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
