import { LEVELS } from '../config/levels.js';
import { GAME_CONFIG } from '../config/constants.js';

/**
 * LevelManager
 * Handles configurable level definitions, progression, restart/selection,
 * and smooth fade transitions between levels.
 */
export class LevelManager {
  /**
   * @param {Array<object>} [levels=LEVELS]
   */
  constructor(levels = LEVELS) {
    this.levels = levels;
    this.currentIndex = 0;

    // Transition state (0 = clear, 1 = fully faded)
    this.transitionAlpha = 0;
    this.isTransitioning = false;
    this._transitionPhase = 'idle'; // 'out' | 'in' | 'idle'
    this._transitionDuration = GAME_CONFIG.TRANSITION_DURATION;
    this._pendingAction = null;

    this.listeners = new Set();
  }

  get currentLevel() {
    return this.levels[this.currentIndex] || this.levels[0];
  }

  get totalLevels() {
    return this.levels.length;
  }

  get isLastLevel() {
    return this.currentIndex >= this.levels.length - 1;
  }

  /**
   * Subscribe to level change events.
   * @param {(level: object, index: number) => void} callback
   * @returns {() => void}
   */
  onLevelChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  _emitChange() {
    const level = this.currentLevel;
    for (const cb of this.listeners) {
      cb(level, this.currentIndex);
    }
  }

  /**
   * Immediately loads a level by 0-based index without transition.
   */
  loadLevel(index) {
    const clamped = Math.max(0, Math.min(this.levels.length - 1, index));
    this.currentIndex = clamped;
    this._emitChange();
    return this.currentLevel;
  }

  /**
   * Starts a smooth fade transition to a target level index.
   * @param {number} index
   * @param {(level: object) => void} [onMidpoint] Callback executed when screen is faded out
   */
  transitionToLevel(index, onMidpoint) {
    if (this.isTransitioning) return;
    const clamped = Math.max(0, Math.min(this.levels.length - 1, index));
    const targetLevel = this.levels[clamped];

    this._transitionDuration = targetLevel.transitionDuration || GAME_CONFIG.TRANSITION_DURATION;
    this.isTransitioning = true;
    this._transitionPhase = 'out';
    this._pendingAction = () => {
      this.currentIndex = clamped;
      this._emitChange();
      if (onMidpoint) onMidpoint(this.currentLevel);
    };
  }

  nextLevel(onMidpoint) {
    if (this.isLastLevel) {
      this.transitionToLevel(0, onMidpoint);
    } else {
      this.transitionToLevel(this.currentIndex + 1, onMidpoint);
    }
  }

  restartLevel(onMidpoint) {
    this.transitionToLevel(this.currentIndex, onMidpoint);
  }

  /**
   * Updates active transition fade. Call once per simulation step.
   */
  update(dt) {
    if (!this.isTransitioning) return;

    const halfDuration = Math.max(0.15, this._transitionDuration * 0.5);
    const step = dt / halfDuration;

    if (this._transitionPhase === 'out') {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + step);
      if (this.transitionAlpha >= 1) {
        if (this._pendingAction) {
          this._pendingAction();
          this._pendingAction = null;
        }
        this._transitionPhase = 'in';
      }
    } else if (this._transitionPhase === 'in') {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - step);
      if (this.transitionAlpha <= 0) {
        this._transitionPhase = 'idle';
        this.isTransitioning = false;
      }
    }
  }
}
