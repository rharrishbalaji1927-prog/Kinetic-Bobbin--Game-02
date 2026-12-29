/**
 * Default configuration for the dynamic WindSystem.
 * Alternates between calm lulls, telegraphed gust warnings, and active gusts
 * that apply directional torque to the bobbin's momentum.
 */
export const DEFAULT_WIND_CONFIG = Object.freeze({
  enabled: true,
  maxStrength: 2.2,     // Maximum rotational torque (rad/s²) applied during peak gust
  lullDuration: 4.5,    // Average calm lull duration (seconds)
  warningDuration: 1.8, // Telegraph duration before gust hits (seconds)
  gustDuration: 2.8,    // Active gust duration (seconds)
});

/**
 * WindSystem
 * Generates dynamic wind gusts and lulls with level-specific configuration.
 */
export class WindSystem {
  constructor(customConfig = {}) {
    this.config = { ...DEFAULT_WIND_CONFIG };
    this.streaks = this._createStreaks(18);
    this.init(customConfig);
  }

  _createStreaks(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random(),
        y: 0.1 + Math.random() * 0.72,
        len: 36 + Math.random() * 68,
        speed: 0.45 + Math.random() * 0.55,
        alpha: 0.15 + Math.random() * 0.35,
      });
    }
    return arr;
  }

  init(customConfig = {}) {
    this.config = {
      ...DEFAULT_WIND_CONFIG,
      ...customConfig,
    };
    this.reset();
  }

  reset() {
    this.phase = 'lull'; // 'lull' | 'warning' | 'gust'
    this.timer = this.config.lullDuration * (0.7 + Math.random() * 0.5);
    this.direction = 1;
    this.upcomingDirection = Math.random() < 0.5 ? 1 : -1;
    this.strength = 0;
    this.normalizedStrength = 0;
    this.force = 0; // Signed torque applied to bobbin
  }

  update(dt) {
    if (!this.config.enabled || dt <= 0) {
      this.force = 0;
      this.normalizedStrength = 0;
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.phase === 'lull') {
        this.phase = 'warning';
        this.timer = this.config.warningDuration;
        this.upcomingDirection = Math.random() < 0.5 ? 1 : -1;
      } else if (this.phase === 'warning') {
        this.phase = 'gust';
        this.direction = this.upcomingDirection;
        this.timer = this.config.gustDuration * (0.85 + Math.random() * 0.3);
      } else {
        this.phase = 'lull';
        this.timer = this.config.lullDuration * (0.75 + Math.random() * 0.5);
      }
    }

    // Smoothly ramp wind strength for current phase
    const targetNorm = this.phase === 'gust' ? 1.0 : this.phase === 'warning' ? 0.15 : 0.0;
    const blend = 1 - Math.exp(-3.2 * dt);
    this.normalizedStrength += (targetNorm - this.normalizedStrength) * blend;
    this.strength = this.normalizedStrength * this.config.maxStrength;
    this.force = this.direction * this.strength;

    // Move ambient wind streaks across the workshop
    const driftDir = this.phase === 'warning' ? this.upcomingDirection : this.direction;
    const speedFactor = 0.08 + this.normalizedStrength * 1.15;
    for (const st of this.streaks) {
      st.x += driftDir * st.speed * speedFactor * dt;
      if (st.x > 1.15) st.x = -0.15;
      if (st.x < -0.15) st.x = 1.15;
    }
  }

  getState() {
    return {
      enabled: this.config.enabled,
      phase: this.phase,
      direction: this.phase === 'warning' ? this.upcomingDirection : this.direction,
      strength: this.strength,
      normalizedStrength: this.normalizedStrength,
      force: this.force,
      isWarning: this.phase === 'warning',
      isGusting: this.phase === 'gust',
      streaks: this.streaks,
    };
  }
}
