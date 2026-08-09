// Track definitions and geometry helpers (centerline distance, checkpoints).

function resamplePolyline(points, numSamples) {
  const segLens = [];
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    total += len;
  }
  const out = [];
  const step = total / numSamples;
  let segIndex = 0;
  let segStart = 0;
  let distIntoSeg = 0;
  for (let s = 0; s < numSamples; s++) {
    const targetDist = s * step;
    while (segIndex < segLens.length - 1 && segStart + segLens[segIndex] < targetDist) {
      segStart += segLens[segIndex];
      segIndex++;
    }
    distIntoSeg = segLens[segIndex] > 0 ? (targetDist - segStart) / segLens[segIndex] : 0;
    const a = points[segIndex];
    const b = points[(segIndex + 1) % points.length];
    out.push({
      x: a.x + (b.x - a.x) * distIntoSeg,
      y: a.y + (b.y - a.y) * distIntoSeg,
    });
  }
  return out;
}

function buildTrack(def) {
  const centerline = resamplePolyline(def.rawPoints, 80);
  const checkpointStride = Math.floor(centerline.length / def.numCheckpoints);
  const checkpoints = [];
  for (let i = 0; i < def.numCheckpoints; i++) {
    checkpoints.push(centerline[i * checkpointStride]);
  }
  return {
    id: def.id,
    name: def.name,
    color: def.color,
    roadWidth: def.roadWidth,
    centerline,
    checkpoints,
    startPoint: centerline[0],
    startHeading: Math.atan2(
      centerline[1].y - centerline[0].y,
      centerline[1].x - centerline[0].x
    ),
  };
}

// Returns the shortest distance from (x,y) to the track centerline polyline.
function distanceToCenterline(track, x, y) {
  let best = Infinity;
  const pts = track.centerline;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const d = pointSegmentDistance(x, y, a.x, a.y, b.x, b.y);
    if (d < best) best = d;
  }
  return best;
}

function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  let t = abLenSq > 0 ? ((px - ax) * abx + (py - ay) * aby) / abLenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return Math.hypot(px - cx, py - cy);
}

const TRACK_DEFS = [
  {
    id: "ahmedabad",
    name: "Ahmedabad",
    color: "#e07a3f",
    roadWidth: 90,
    numCheckpoints: 16,
    rawPoints: [
      { x: 450, y: 520 }, { x: 600, y: 510 }, { x: 700, y: 460 }, { x: 770, y: 380 },
      { x: 800, y: 300 }, { x: 770, y: 220 }, { x: 700, y: 140 }, { x: 600, y: 100 },
      { x: 450, y: 90 }, { x: 300, y: 100 }, { x: 200, y: 140 }, { x: 130, y: 220 },
      { x: 100, y: 300 }, { x: 130, y: 380 }, { x: 200, y: 460 }, { x: 300, y: 510 },
    ],
  },
  {
    id: "rajkot",
    name: "Rajkot",
    color: "#3f7ae0",
    roadWidth: 70,
    numCheckpoints: 16,
    rawPoints: [
      { x: 300, y: 540 }, { x: 600, y: 540 }, { x: 600, y: 440 }, { x: 800, y: 440 },
      { x: 800, y: 160 }, { x: 600, y: 160 }, { x: 600, y: 60 }, { x: 300, y: 60 },
      { x: 300, y: 160 }, { x: 100, y: 160 }, { x: 100, y: 440 }, { x: 300, y: 440 },
    ],
  },
  {
    id: "surat",
    name: "Surat",
    color: "#3fae5a",
    roadWidth: 80,
    numCheckpoints: 18,
    rawPoints: [
      { x: 450, y: 520 }, { x: 600, y: 500 }, { x: 680, y: 530 }, { x: 750, y: 470 },
      { x: 720, y: 380 }, { x: 780, y: 300 }, { x: 720, y: 220 }, { x: 750, y: 130 },
      { x: 680, y: 80 }, { x: 600, y: 110 }, { x: 450, y: 90 }, { x: 300, y: 110 },
      { x: 220, y: 80 }, { x: 150, y: 130 }, { x: 180, y: 220 }, { x: 120, y: 300 },
      { x: 180, y: 380 }, { x: 150, y: 470 }, { x: 220, y: 530 }, { x: 300, y: 500 },
    ],
  },
];
