/**
 * GameLoop
 * Stable requestAnimationFrame loop with clamped delta-time calculation,
 * optional fixed-timestep accumulator, and smoothed FPS/dt telemetry.
 */
export class GameLoop {
  /**
   * @param {object} options
   * @param {(dt: number, elapsed: number) => void} options.onUpdate
   * @param {(dt: number, elapsed: number, alpha: number) => void} options.onRender
   * @param {number} [options.maxDelta=0.05] Maximum allowed frame delta in seconds
   * @param {number} [options.fixedStep=1/60] Fixed simulation step in seconds
   */
  constructor({ onUpdate, onRender, maxDelta = 0.05, fixedStep = 1 / 60 }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.maxDelta = maxDelta;
    this.fixedStep = fixedStep;

    this.rafId = null;
    this.running = false;
    this.paused = false;

    this.lastTime = 0;
    this.elapsed = 0;
    this.accumulator = 0;

    // Telemetry
    this.rawDtMs = 16.67;
    this.fps = 60;
    this._fpsSamples = [];
    this._onTick = (timestamp) => this._tick(timestamp);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._onTick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(isPaused) {
    this.paused = Boolean(isPaused);
    if (!this.paused) {
      this.lastTime = performance.now();
    }
  }

  _tick(timestamp) {
    if (!this.running) return;

    const rawSeconds = Math.max(0, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;

    // Clamp delta to prevent spiral of death after tab switches
    const dt = Math.min(rawSeconds, this.maxDelta);
    this.rawDtMs = dt * 1000;

    // Rolling FPS average
    if (dt > 0) {
      this._fpsSamples.push(1 / dt);
      if (this._fpsSamples.length > 30) {
        this._fpsSamples.shift();
      }
      const sum = this._fpsSamples.reduce((acc, v) => acc + v, 0);
      this.fps = sum / this._fpsSamples.length;
    }

    if (!this.paused) {
      this.elapsed += dt;
      this.accumulator += dt;

      // Fixed-step simulation updates for deterministic physics/state
      while (this.accumulator >= this.fixedStep) {
        this.onUpdate(this.fixedStep, this.elapsed);
        this.accumulator -= this.fixedStep;
      }
    }

    const alpha = this.accumulator / this.fixedStep;
    this.onRender(dt, this.elapsed, alpha);

    this.rafId = requestAnimationFrame(this._onTick);
  }
}
