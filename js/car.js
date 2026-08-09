// Car types, physics update, and rendering.

const CAR_TYPES = {
  sports: {
    id: "sports",
    name: "Sports Car",
    color: "#e63946",
    vehicleClass: "car",
    maxSpeed: 380,
    accel: 260,
    brakeDecel: 420,
    turnRate: 2.6,
  },
  suv: {
    id: "suv",
    name: "SUV",
    color: "#457b9d",
    vehicleClass: "car",
    maxSpeed: 300,
    accel: 220,
    brakeDecel: 340,
    turnRate: 2.2,
  },
  classic: {
    id: "classic",
    name: "Classic Car",
    color: "#e9c46a",
    vehicleClass: "car",
    maxSpeed: 260,
    accel: 200,
    brakeDecel: 300,
    turnRate: 3.2,
  },
  electric: {
    id: "electric",
    name: "Electric Car",
    color: "#2a9d8f",
    vehicleClass: "car",
    maxSpeed: 340,
    accel: 320,
    brakeDecel: 380,
    turnRate: 2.4,
  },
  sportbike: {
    id: "sportbike",
    name: "Sport Bike",
    color: "#d72638",
    vehicleClass: "bike",
    maxSpeed: 400,
    accel: 300,
    brakeDecel: 400,
    turnRate: 3.8,
  },
  cruiser: {
    id: "cruiser",
    name: "Cruiser Bike",
    color: "#4a4a4a",
    vehicleClass: "bike",
    maxSpeed: 290,
    accel: 210,
    brakeDecel: 300,
    turnRate: 3.0,
  },
};

const FRICTION = 90; // natural deceleration when no input, px/s^2
const OFF_TRACK_SPEED_FACTOR = 0.45;
const OFF_TRACK_EXTRA_FRICTION = 260;
const STUCK_SPEED_THRESHOLD = 20; // px/s below this counts as "not moving"
const STUCK_TIME_LIMIT = 3; // seconds before auto-respawn

// "both" (default, single-player) accepts either key set; "arrows"/"wasd"
// restrict a car to just one set so two players can drive independently.
const CONTROL_SCHEMES = {
  both: { up: ["ArrowUp", "w"], down: ["ArrowDown", "s"], left: ["ArrowLeft", "a"], right: ["ArrowRight", "d"] },
  arrows: { up: ["ArrowUp"], down: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"] },
  wasd: { up: ["w"], down: ["s"], left: ["a"], right: ["d"] },
};

class Car {
  constructor(carTypeId, track, controlScheme = "both") {
    this.type = CAR_TYPES[carTypeId];
    this.controls = CONTROL_SCHEMES[controlScheme] || CONTROL_SCHEMES.both;
    this.x = track.startPoint.x;
    this.y = track.startPoint.y;
    this.angle = track.startHeading;
    this.speed = 0;
    this.nextCheckpoint = 0;
    this.lap = 0;
    this.offTrack = false;
    this._justWrapped = false;
    this.stuckTimer = 0;
  }

  update(dt, input, track) {
    const t = this.type;
    const accelerating = this.controls.up.some((k) => input.isDown(k));
    const braking = this.controls.down.some((k) => input.isDown(k));
    const turningLeft = this.controls.left.some((k) => input.isDown(k));
    const turningRight = this.controls.right.some((k) => input.isDown(k));

    const dist = distanceToCenterline(track, this.x, this.y);
    this.offTrack = dist > track.roadWidth / 2;
    const effectiveMaxSpeed = this.offTrack ? t.maxSpeed * OFF_TRACK_SPEED_FACTOR : t.maxSpeed;

    if (accelerating) {
      this.speed += t.accel * dt;
    } else if (braking) {
      if (this.speed > 0) {
        this.speed -= t.brakeDecel * dt;
      } else {
        this.speed -= t.accel * 0.5 * dt;
      }
    } else {
      if (this.speed > 0) this.speed = Math.max(0, this.speed - FRICTION * dt);
      else if (this.speed < 0) this.speed = Math.min(0, this.speed + FRICTION * dt);
    }

    if (this.offTrack) {
      const extra = OFF_TRACK_EXTRA_FRICTION * dt;
      if (this.speed > 0) this.speed = Math.max(0, this.speed - extra);
      else if (this.speed < 0) this.speed = Math.min(0, this.speed + extra);
    }

    this.speed = Math.max(-effectiveMaxSpeed * 0.4, Math.min(effectiveMaxSpeed, this.speed));

    const speedRatio = this.speed / t.maxSpeed;
    if (turningLeft || turningRight) {
      const dir = turningLeft ? -1 : 1;
      const turnAmount = t.turnRate * dt * Math.sign(this.speed || 1) * Math.min(1, Math.abs(speedRatio) + 0.15);
      this.angle += dir * turnAmount;
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    this._updateLap(track);
    this._updateStuck(dt, track);
  }

  _updateStuck(dt, track) {
    if (Math.abs(this.speed) < STUCK_SPEED_THRESHOLD) {
      this.stuckTimer += dt;
    } else {
      this.stuckTimer = 0;
    }
    if (this.stuckTimer >= STUCK_TIME_LIMIT) {
      this._respawnAtPreviousCheckpoint(track);
    }
  }

  _respawnAtPreviousCheckpoint(track) {
    const prevIdx = (this.nextCheckpoint - 1 + track.checkpoints.length) % track.checkpoints.length;
    const from = track.checkpoints[prevIdx];
    const to = track.checkpoints[this.nextCheckpoint];
    this.x = from.x;
    this.y = from.y;
    this.angle = Math.atan2(to.y - from.y, to.x - from.x);
    this.speed = 0;
    this.stuckTimer = 0;
  }

  _updateLap(track) {
    const idx = this.nextCheckpoint;
    const cp = track.checkpoints[idx];
    const d = Math.hypot(this.x - cp.x, this.y - cp.y);
    const radius = track.roadWidth * 0.9;
    if (d < radius) {
      if (idx === 0 && this._justWrapped) {
        this.lap += 1;
        this._justWrapped = false;
      }
      const wasLast = idx === track.checkpoints.length - 1;
      this.nextCheckpoint = (idx + 1) % track.checkpoints.length;
      if (wasLast) this._justWrapped = true;
    }
  }

  draw(ctx) {
    const t = this.type;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    if (t.vehicleClass === "bike") {
      this._drawBike(ctx, t);
    } else {
      this._drawCar(ctx, t);
    }

    ctx.restore();
  }

  _drawCar(ctx, t) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(-15, -9, 30, 20);

    ctx.fillStyle = "#222";
    ctx.fillRect(-13, -12, 10, 5);
    ctx.fillRect(-13, 8, 10, 5);
    ctx.fillRect(5, -12, 10, 5);
    ctx.fillRect(5, 8, 10, 5);

    ctx.fillStyle = t.color;
    ctx.fillRect(-16, -8, 32, 16);

    ctx.fillStyle = "rgba(200,230,255,0.85)";
    ctx.fillRect(2, -6, 9, 12);

    ctx.fillStyle = "#fff8";
    ctx.fillRect(15, -7, 2, 4);
    ctx.fillRect(15, 3, 2, 4);
  }

  _drawBike(ctx, t) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(-13, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(13, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.lineTo(6, -3);
    ctx.lineTo(13, -1);
    ctx.lineTo(13, 1);
    ctx.lineTo(-13, 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2b1d13";
    ctx.beginPath();
    ctx.arc(-3, -7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-6, -5, 8, 5);

    ctx.fillStyle = "#fff8ea";
    ctx.fillRect(12, -2, 3, 4);
  }
}
