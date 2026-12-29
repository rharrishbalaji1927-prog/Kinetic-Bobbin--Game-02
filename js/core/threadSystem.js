/**
 * Default configuration for the ThreadSystem.
 * Controls thread length, winding rate, tension response, and momentum tracking.
 */
export const DEFAULT_THREAD_CONFIG = Object.freeze({
  maxLength: 100,         // Total usable thread length in meters/units
  initialWound: 0,        // Starting wound amount on the bobbin
  windRate: 1.85,         // Thread units wound per radian of CW rotation
  unwindRate: 1.65,       // Thread units unwound per radian of CCW rotation
  minTension: 0.05,       // Baseline resting tension (0..1)
  maxTension: 1.0,        // Maximum tension (0..1)
  tensionGainRate: 0.14,  // Tension sensitivity to angular speed
  tensionRelaxRate: 1.4,  // Tension relaxation rate when bobbin slows
  momentumFactor: 0.9,    // Multiplier mapping bobbin velocity to thread momentum
  momentumDamping: 3.2,   // Exponential damping for smooth momentum tracking
});

/**
 * ThreadSystem
 * Tracks thread winding, remaining usable length, tension, and thread momentum
 * directly driven by Bobbin rotation using delta-time-stable calculations.
 */
export class ThreadSystem {
  /**
   * @param {object} [customConfig]
   */
  constructor(customConfig = {}) {
    this.config = { ...DEFAULT_THREAD_CONFIG };
    this.pattern = null;
    this.init(customConfig);
  }

  /**
   * Attaches a configurable seam pattern whose requiredThread drives completion.
   * @param {object} pattern
   */
  setPattern(pattern) {
    this.pattern = pattern || null;
    if (this.pattern && typeof this.pattern.requiredThread === 'number') {
      this.config.maxLength = this.pattern.requiredThread;
    }
    this.reset();
  }

  /**
   * Initializes or reconfigures the thread system and resets tracking state.
   * @param {object} [customConfig]
   */
  init(customConfig = {}) {
    this.config = {
      ...DEFAULT_THREAD_CONFIG,
      ...this.config,
      ...customConfig,
    };
    this.reset();
  }

  /**
   * Resets wound amount, remaining length, tension, and momentum to initial values.
   */
  reset() {
    this.woundAmount = Math.max(0, Math.min(this.config.maxLength, this.config.initialWound));
    this.remainingLength = this.config.maxLength - this.woundAmount;
    this.windingRatio = this.config.maxLength > 0 ? this.woundAmount / this.config.maxLength : 0;
    this.tension = this.config.minTension;
    this.threadMomentum = 0;
    this.lastDeltaWound = 0;

    // Seam pattern progress tracking
    this.patternProgress = 0;
    this.completedStitches = 0;
    this.totalStitches = this.pattern ? this.pattern.stitches : 0;
    this.isPatternComplete = false;
  }

  /**
   * Advances thread winding, tension, and momentum from the bobbin's current motion.
   * @param {import('../entities/bobbin.js').Bobbin} bobbin
   * @param {number} dt Delta time in seconds
   */
  update(bobbin, dt) {
    if (!bobbin || dt <= 0) return;

    const cfg = this.config;
    const angularVel = bobbin.angularVelocity || 0;
    const deltaAngle = angularVel * dt;

    // Positive rotation winds thread; negative rotation unwinds thread
    const rawDelta = deltaAngle >= 0
      ? deltaAngle * cfg.windRate
      : deltaAngle * cfg.unwindRate;

    const nextWound = Math.max(0, Math.min(cfg.maxLength, this.woundAmount + rawDelta));
    this.lastDeltaWound = nextWound - this.woundAmount;
    this.woundAmount = nextWound;
    this.remainingLength = Math.max(0, cfg.maxLength - this.woundAmount);
    this.windingRatio = cfg.maxLength > 0 ? this.woundAmount / cfg.maxLength : 0;

    // Update seam pattern completion directly from actual thread winding
    if (this.pattern) {
      this.totalStitches = this.pattern.stitches;
      this.patternProgress = Math.max(0, Math.min(1, this.woundAmount / Math.max(1, this.pattern.requiredThread)));
      this.completedStitches = Math.floor(this.patternProgress * this.totalStitches);
      this.isPatternComplete = this.patternProgress >= 1;
    }

    // Smoothly track thread momentum from bobbin rotational velocity
    const targetMomentum = angularVel * cfg.windRate * cfg.momentumFactor;
    const blend = 1 - Math.exp(-cfg.momentumDamping * dt);
    this.threadMomentum += (targetMomentum - this.threadMomentum) * blend;

    // Calculate thread tension based on angular speed and winding ratio
    const speedTension = Math.abs(angularVel) * cfg.tensionGainRate;
    const targetTension = Math.max(
      cfg.minTension,
      Math.min(cfg.maxTension, cfg.minTension + speedTension + this.windingRatio * 0.15)
    );
    const tensionRate = targetTension > this.tension ? 4.5 : cfg.tensionRelaxRate;
    const tBlend = 1 - Math.exp(-tensionRate * dt);
    this.tension += (targetTension - this.tension) * tBlend;
  }

  /**
   * Returns a read-only snapshot for rendering or UI telemetry.
   */
  getState() {
    return {
      maxLength: this.config.maxLength,
      woundAmount: this.woundAmount,
      remainingLength: this.remainingLength,
      windingRatio: this.windingRatio,
      tension: this.tension,
      threadMomentum: this.threadMomentum,
      lastDeltaWound: this.lastDeltaWound,
      pattern: this.pattern,
      patternProgress: this.patternProgress,
      completedStitches: this.completedStitches,
      totalStitches: this.totalStitches,
      isPatternComplete: this.isPatternComplete,
    };
  }
}
