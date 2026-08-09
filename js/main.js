// Game state machine, race logic, rendering, and DOM wiring.

const TOTAL_LAPS = 3;

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const input = new Input();
const sound = new SoundEngine();

const screens = {
  menu: document.getElementById("screen-menu"),
  exit: document.getElementById("screen-exit"),
  carSelect: document.getElementById("screen-car-select"),
  trackSelect: document.getElementById("screen-track-select"),
  end: document.getElementById("screen-end"),
};
const hud = document.getElementById("hud");
const countdownEl = document.getElementById("countdown-text");
const collisionMsgEl = document.getElementById("collision-message");
const stuckMsgEl = document.getElementById("stuck-message");

const hudSpeed = document.getElementById("hud-speed");
const hudLap = document.getElementById("hud-lap");
const hudTimer = document.getElementById("hud-timer");
const hudTrack = document.getElementById("hud-track");
const btnMute = document.getElementById("btn-mute");
const hudPlayer2 = document.getElementById("hud-player2");
const hudSpeed2 = document.getElementById("hud-speed2");
const hudLap2 = document.getElementById("hud-lap2");
const carSelectTitle = document.getElementById("car-select-title");
const endTitle = document.getElementById("end-title");

let state = "menu";
let twoPlayerMode = false;
let carSelectStage = "p1"; // "p1" or "p2" -- which player is currently picking a car
let selectedCarId = null;
let selectedCarId2 = null;
let selectedTrackId = null;
let currentTrack = null;
let decorations = [];
let currentLake = null;
let pedestrians = [];
let traffic = [];
const aircraft = buildAircraft(3);
let car = null;
let car2 = null;
let raceStartTime = 0;
let finishTime = 0;

function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.add("hidden"));
  hud.classList.add("hidden");
  if (name && screens[name]) screens[name].classList.remove("hidden");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enterCarSelect(stage) {
  carSelectStage = stage;
  if (stage === "p2") {
    carSelectTitle.textContent = "Player 2: Select Car (WASD)";
  } else if (twoPlayerMode) {
    carSelectTitle.textContent = "Player 1: Select Car (Arrow Keys)";
  } else {
    carSelectTitle.textContent = "Select Car";
  }
  showScreen("carSelect");
}

// ---------- Card population ----------

function populateCarCards() {
  const list = document.getElementById("car-select-list");
  list.innerHTML = "";
  Object.values(CAR_TYPES).forEach((t) => {
    const card = document.createElement("button");
    card.className = "select-card";
    card.innerHTML = `
      <div class="swatch" style="background:${t.color}"></div>
      <div class="card-title">${t.name}</div>
      <div class="card-stats">
        <span>${t.vehicleClass === "bike" ? "Bike" : "Car"}</span>
        <span>Top Speed ${t.maxSpeed}</span>
        <span>Accel ${t.accel}</span>
        <span>Handling ${t.turnRate}</span>
      </div>`;
    card.addEventListener("click", () => {
      if (carSelectStage === "p2") {
        selectedCarId2 = t.id;
        showScreen("trackSelect");
      } else {
        selectedCarId = t.id;
        if (twoPlayerMode) {
          enterCarSelect("p2");
        } else {
          showScreen("trackSelect");
        }
      }
    });
    list.appendChild(card);
  });
}

function populateTrackCards() {
  const list = document.getElementById("track-select-list");
  list.innerHTML = "";
  TRACK_DEFS.forEach((def) => {
    const best = localStorage.getItem(`racing_best_${def.id}`);
    const card = document.createElement("button");
    card.className = "select-card";
    const iconMarkup = TRACK_ICONS[def.id] ? TRACK_ICONS[def.id](def.color) : "";
    card.innerHTML = `
      <div class="track-icon">${iconMarkup}</div>
      <div class="card-title">${def.name}</div>
      <div class="card-stats">
        <span>Best: ${best ? Number(best).toFixed(1) + "s" : "--"}</span>
      </div>`;
    card.addEventListener("click", () => {
      selectedTrackId = def.id;
      loadTrack(def.id);
      startCountdown();
    });
    list.appendChild(card);
  });
}

// ---------- Track loading & decorations ----------

function loadTrack(trackId) {
  const def = TRACK_DEFS.find((d) => d.id === trackId);
  currentTrack = buildTrack(def);
  decorations = buildDecorations(currentTrack);
  currentLake = buildLake(currentTrack);
  pedestrians = buildPedestrians(currentTrack, 5);
  traffic = buildTraffic(currentTrack, 4);
}

function buildDecorations(track) {
  const decos = [];
  const stride = 4;
  for (let i = 0; i < track.centerline.length; i += stride) {
    if (Math.random() < 0.35) continue;
    const p = track.centerline[i];
    const pNext = track.centerline[(i + 1) % track.centerline.length];
    const dx = pNext.x - p.x;
    const dy = pNext.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const side = (i / stride) % 2 === 0 ? 1 : -1;
    const offset = track.roadWidth / 2 + 25 + Math.random() * 20;
    const r = Math.random();
    const kind = r < 0.45 ? "tree" : r < 0.7 ? "stone" : "house";
    decos.push({
      x: p.x + nx * offset * side,
      y: p.y + ny * offset * side,
      kind,
      size: 8 + Math.random() * 6,
    });
  }
  return decos;
}

// Places a lake in the track's infield, sized to fit within the open
// space around the centerline centroid without touching the road.
function buildLake(track) {
  let cx = 0;
  let cy = 0;
  track.centerline.forEach((p) => {
    cx += p.x;
    cy += p.y;
  });
  cx /= track.centerline.length;
  cy /= track.centerline.length;
  const centerDist = distanceToCenterline(track, cx, cy);
  const radius = Math.max(25, Math.min(90, centerDist - 15));
  return { x: cx, y: cy, radius };
}

// ---------- Race flow ----------

async function startCountdown() {
  state = "countdown";
  showScreen(null);
  hud.classList.remove("hidden");
  hudPlayer2.classList.toggle("hidden", !twoPlayerMode);
  hudTrack.textContent = currentTrack.name;
  countdownEl.classList.remove("hidden");
  for (const n of [3, 2, 1]) {
    countdownEl.textContent = n;
    sound.playCountdownBeep();
    await delay(800);
  }
  countdownEl.textContent = "GO!";
  sound.playCountdownGo();
  await delay(500);
  countdownEl.classList.add("hidden");
  beginRace();
}

function beginRace() {
  car = new Car(selectedCarId, currentTrack, twoPlayerMode ? "arrows" : "both");
  sound.startEngine("p1", car.type.vehicleClass);

  if (twoPlayerMode) {
    car2 = new Car(selectedCarId2, currentTrack, "wasd");
    sound.startEngine("p2", car2.type.vehicleClass);
    // Nudge the two cars apart sideways so they don't start stacked on each other.
    const perpAngle = currentTrack.startHeading + Math.PI / 2;
    const nudgeX = Math.cos(perpAngle) * 12;
    const nudgeY = Math.sin(perpAngle) * 12;
    car.x -= nudgeX;
    car.y -= nudgeY;
    car2.x += nudgeX;
    car2.y += nudgeY;
  } else {
    car2 = null;
  }

  state = "playing";
  raceStartTime = performance.now();
}

function finishRace(winner) {
  state = "end";
  sound.stopAllEngines();
  sound.playFinish();
  finishTime = (performance.now() - raceStartTime) / 1000;

  collisionMsgEl.classList.add("hidden");
  stuckMsgEl.classList.add("hidden");

  if (twoPlayerMode) {
    endTitle.textContent = `${winner} Wins!`;
    document.getElementById("end-time").textContent = finishTime.toFixed(2) + "s";
    document.getElementById("end-best").textContent = "--";
  } else {
    endTitle.textContent = "Finished!";
    const key = `racing_best_${selectedTrackId}`;
    const prevBest = parseFloat(localStorage.getItem(key));
    const isNewBest = isNaN(prevBest) || finishTime < prevBest;
    if (isNewBest) localStorage.setItem(key, finishTime.toFixed(2));

    document.getElementById("end-time").textContent = finishTime.toFixed(2) + "s";
    document.getElementById("end-best").textContent =
      (isNewBest ? finishTime : prevBest).toFixed(2) + "s" + (isNewBest ? " (New Best!)" : "");
  }

  showScreen("end");
}

// ---------- Update & render ----------

function update(dt) {
  aircraft.forEach((a) => updateAircraft(a, dt));
  if (currentTrack) {
    pedestrians.forEach((p) => updatePedestrian(p, dt));
    traffic.forEach((v) => updateTraffic(v, dt, currentTrack));
  }

  if (state !== "playing" || !car) return;

  car.update(dt, input, currentTrack);
  sound.updateEngine("p1", car.speed / car.type.maxSpeed);
  if (car2) {
    car2.update(dt, input, currentTrack);
    sound.updateEngine("p2", car2.speed / car2.type.maxSpeed);
  }

  const offTrackWho = car.offTrack ? "P1" : car2 && car2.offTrack ? "P2" : null;
  collisionMsgEl.classList.toggle("hidden", !offTrackWho);
  if (offTrackWho) {
    collisionMsgEl.textContent = twoPlayerMode ? `${offTrackWho}: bro you are silly \u{1F605}` : "bro you are silly \u{1F605}";
  }

  const stuckCar = car.stuckTimer > (car2 ? car2.stuckTimer : -1) ? car : car2;
  const showStuckMsg = stuckCar && stuckCar.stuckTimer > 0.5;
  stuckMsgEl.classList.toggle("hidden", !showStuckMsg);
  if (showStuckMsg) {
    const remaining = Math.max(0, STUCK_TIME_LIMIT - stuckCar.stuckTimer);
    const who = twoPlayerMode ? (stuckCar === car ? "P1: " : "P2: ") : "";
    stuckMsgEl.textContent = `${who}Stuck! Resetting in ${remaining.toFixed(1)}s`;
  }

  hudSpeed.textContent = Math.round(Math.abs(car.speed));
  hudLap.textContent = `${Math.min(car.lap + 1, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
  if (car2) {
    hudSpeed2.textContent = Math.round(Math.abs(car2.speed));
    hudLap2.textContent = `${Math.min(car2.lap + 1, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
  }
  const elapsed = (performance.now() - raceStartTime) / 1000;
  hudTimer.textContent = elapsed.toFixed(1) + "s";

  if (car.lap >= TOTAL_LAPS) {
    finishRace("P1");
  } else if (car2 && car2.lap >= TOTAL_LAPS) {
    finishRace("P2");
  }
}

function drawPath(points, lineWidth, color) {
  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawDecoration(d) {
  if (d.kind === "tree") {
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(d.x - 1.5, d.y, 3, d.size * 0.6);
    ctx.fillStyle = "#2f7d3c";
    ctx.beginPath();
    ctx.arc(d.x, d.y - d.size * 0.3, d.size, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === "stone") {
    ctx.fillStyle = "#8d8d88";
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.size * 0.9, d.size * 0.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6f6f6a";
    ctx.beginPath();
    ctx.ellipse(d.x - d.size * 0.3, d.y - d.size * 0.15, d.size * 0.4, d.size * 0.28, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // house
    const w = d.size * 2;
    const h = d.size * 1.6;
    ctx.fillStyle = "#d8c9a3";
    ctx.fillRect(d.x - w / 2, d.y - h / 2, w, h);
    ctx.fillStyle = "#a5432f";
    ctx.beginPath();
    ctx.moveTo(d.x - w / 2 - 3, d.y - h / 2);
    ctx.lineTo(d.x, d.y - h / 2 - d.size);
    ctx.lineTo(d.x + w / 2 + 3, d.y - h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5b3b28";
    ctx.fillRect(d.x - w * 0.12, d.y + h / 2 - d.size * 0.9, w * 0.24, d.size * 0.9);
  }
}

const MOUNTAIN_SKYLINE = [
  { x: 0, y: 70 }, { x: 90, y: 20 }, { x: 180, y: 78 }, { x: 260, y: 15 },
  { x: 350, y: 68 }, { x: 450, y: 25 }, { x: 540, y: 72 }, { x: 630, y: 12 },
  { x: 720, y: 62 }, { x: 820, y: 28 }, { x: 900, y: 66 },
];

function drawMountains() {
  ctx.save();
  ctx.fillStyle = "#8477a0";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  MOUNTAIN_SKYLINE.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(900, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  MOUNTAIN_SKYLINE.forEach((p) => {
    if (p.y < 30) {
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y + 16);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + 16, p.y + 16);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawLake(lake) {
  if (!lake) return;
  ctx.save();
  ctx.fillStyle = "#3a8fd1";
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, lake.radius, lake.radius * 0.75, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(lake.x - lake.radius * 0.2, lake.y - lake.radius * 0.15, lake.radius * 0.5, lake.radius * 0.3, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFinishLine(track) {
  const p = track.startPoint;
  const half = track.roadWidth / 2;
  const squares = 8;
  const sqLen = track.roadWidth / squares;
  const thickness = 8;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(track.startHeading);
  for (let i = 0; i < squares; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#111111";
    ctx.fillRect(-thickness / 2, -half + i * sqLen, thickness, sqLen);
  }
  ctx.restore();
}

function drawTrack(track) {
  drawPath(track.centerline, track.roadWidth + 12, "#ffffff");
  drawPath(track.centerline, track.roadWidth, "#4a4a4a");
  ctx.save();
  ctx.setLineDash([16, 16]);
  drawPath(track.centerline, 3, "#f1c40f");
  ctx.restore();
  decorations.forEach(drawDecoration);
  drawFinishLine(track);
}

function render() {
  ctx.fillStyle = "#cfe8b0";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawMountains();

  if (currentTrack && (state === "countdown" || state === "playing" || state === "end")) {
    drawLake(currentLake);
    drawTrack(currentTrack);
    traffic.forEach((v) => drawTrafficVehicle(ctx, v));
    pedestrians.forEach((p) => drawPedestrian(ctx, p));
    if (car) car.draw(ctx);
    if (car2) car2.draw(ctx);
  }

  aircraft.forEach((a) => drawAircraft(ctx, a));
}

let lastTime = null;
function frame(ts) {
  if (lastTime == null) lastTime = ts;
  let dt = (ts - lastTime) / 1000;
  lastTime = ts;
  dt = Math.min(dt, 0.05);

  update(dt);
  render();

  requestAnimationFrame(frame);
}

// ---------- Menu wiring ----------

document.getElementById("btn-start-1p").addEventListener("click", () => {
  twoPlayerMode = false;
  enterCarSelect("p1");
});
document.getElementById("btn-start-2p").addEventListener("click", () => {
  twoPlayerMode = true;
  enterCarSelect("p1");
});
document.getElementById("btn-exit").addEventListener("click", () => {
  showScreen("exit");
});
document.getElementById("btn-exit-back").addEventListener("click", () => {
  showScreen("menu");
});
document.getElementById("btn-car-back").addEventListener("click", () => {
  if (twoPlayerMode && carSelectStage === "p2") {
    enterCarSelect("p1");
  } else {
    showScreen("menu");
  }
});
document.getElementById("btn-track-back").addEventListener("click", () => {
  enterCarSelect(twoPlayerMode ? "p2" : "p1");
});
document.getElementById("btn-play-again").addEventListener("click", () => {
  startCountdown();
});
document.getElementById("btn-back-menu").addEventListener("click", () => {
  state = "menu";
  twoPlayerMode = false;
  currentTrack = null;
  car = null;
  car2 = null;
  showScreen("menu");
});
btnMute.addEventListener("click", () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? "Unmute" : "Mute";
});

populateCarCards();
populateTrackCards();
showScreen("menu");
requestAnimationFrame(frame);
