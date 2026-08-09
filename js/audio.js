// Synthesized sound effects via Web Audio API.
// No audio asset files exist in this project, so every sound is generated
// procedurally (oscillators + noise bursts) instead of loaded from disk.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engines = {}; // playerId -> { osc, gain, vehicleClass, lfo, lfoGain }
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    Object.values(this.engines).forEach((e) => {
      e.gain.gain.value = this.muted ? 0 : 0.001;
    });
    return this.muted;
  }

  // playerId lets two cars (e.g. "p1"/"p2") run independent engine sounds at once.
  startEngine(playerId, vehicleClass = "car") {
    const ctx = this._ensureCtx();
    if (this.engines[playerId]) return;
    const isBike = vehicleClass === "bike";

    const osc = ctx.createOscillator();
    osc.type = isBike ? "square" : "sawtooth";
    osc.frequency.value = isBike ? 150 : 70;

    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.001;
    osc.connect(gain).connect(ctx.destination);
    osc.start();

    const engine = { osc, gain, vehicleClass, lfo: null, lfoGain: null };

    if (isBike) {
      // Fast gain tremolo gives bikes a buzzy "putter" the smooth car hum lacks.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 18;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain).connect(gain.gain);
      lfo.start();
      engine.lfo = lfo;
      engine.lfoGain = lfoGain;
    }

    this.engines[playerId] = engine;
  }

  updateEngine(playerId, speedRatio) {
    const e = this.engines[playerId];
    if (!e) return;
    const r = Math.max(0, Math.min(1, Math.abs(speedRatio)));
    const isBike = e.vehicleClass === "bike";
    const base = isBike ? 150 : 70;
    const range = isBike ? 380 : 260;
    e.osc.frequency.setTargetAtTime(base + r * range, this.ctx.currentTime, 0.05);
    if (!this.muted) {
      e.gain.gain.setTargetAtTime(0.02 + r * 0.05, this.ctx.currentTime, 0.05);
    }
    if (e.lfo) {
      e.lfo.frequency.setTargetAtTime(15 + r * 25, this.ctx.currentTime, 0.05);
    }
  }

  stopEngine(playerId) {
    const e = this.engines[playerId];
    if (!e) return;
    e.osc.stop();
    e.osc.disconnect();
    e.gain.disconnect();
    if (e.lfo) {
      e.lfo.stop();
      e.lfo.disconnect();
      e.lfoGain.disconnect();
    }
    delete this.engines[playerId];
  }

  stopAllEngines() {
    Object.keys(this.engines).forEach((id) => this.stopEngine(id));
  }

  _beep(freq, duration, type = "sine", startDelay = 0, volume = 0.2) {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain).connect(ctx.destination);
    const t0 = ctx.currentTime + startDelay;
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playCountdownBeep() {
    this._beep(440, 0.18, "square");
  }

  playCountdownGo() {
    this._beep(880, 0.3, "square");
  }

  playBrake() {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    const bufferSize = ctx.sampleRate * 0.15;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.15;
    noise.connect(gain).connect(ctx.destination);
    noise.start();
  }

  playFinish() {
    this._beep(523, 0.15, "square", 0, 0.2);
    this._beep(659, 0.15, "square", 0.15, 0.2);
    this._beep(784, 0.25, "square", 0.3, 0.2);
  }
}
