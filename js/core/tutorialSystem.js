/**
 * TutorialSystem
 * Guides players through crank momentum, thread winding, seam patterns,
 * spool management, wind gusts, and 45-degree mirror switches with
 * automatic progression, control highlighting, and skip functionality.
 */
export class TutorialSystem {
  constructor() {
    this.steps = [
      {
        id: 'crank',
        title: '1 / 6 • CRANK MOMENTUM',
        body: 'Hold D / → (or drag mouse) to spin the bobbin. Momentum carries it after release.',
        keys: 'D / → / DRAG',
        highlight: 'bobbin',
      },
      {
        id: 'winding',
        title: '2 / 6 • THREAD WINDING',
        body: 'Keep winding clockwise to wrap copper thread onto the spool.',
        keys: 'D / → / SPACE',
        highlight: 'bobbin',
      },
      {
        id: 'seams',
        title: '3 / 6 • SEAM PATTERN',
        body: 'Every meter of thread fills stitches on the seam pattern guide above.',
        keys: 'KEEP WINDING',
        highlight: 'seam',
      },
      {
        id: 'spool',
        title: '4 / 6 • SPOOL MANAGEMENT',
        body: 'Watch the THREAD indicator in the top HUD. Running out ends the run.',
        keys: 'HUD • THREAD',
        highlight: 'hud-thread',
      },
      {
        id: 'wind',
        title: '5 / 6 • WIND GUSTS',
        body: 'Watch the wind badge for gust warnings. Gusts push or resist bobbin momentum.',
        keys: 'TOP-RIGHT BADGE',
        highlight: 'wind',
      },
      {
        id: 'mirror',
        title: '6 / 6 • MIRRORS (45°)',
        body: 'Press Q / E or click a mirror to rotate it exactly 45° for full winding speed.',
        keys: 'Q / E / CLICK',
        highlight: 'mirror',
      },
    ];

    this.currentIndex = 0;
    this.completed = false;
    this.skipped = false;
    this.stepTimer = 0;
    this.mirrorActivated = false;
  }

  get isActive() {
    return !this.completed && !this.skipped && this.currentIndex < this.steps.length;
  }

  get currentStep() {
    return this.isActive ? this.steps[this.currentIndex] : null;
  }

  notifyMirrorActivated() {
    this.mirrorActivated = true;
  }

  skip() {
    this.skipped = true;
    this.completed = true;
  }

  reset() {
    this.currentIndex = 0;
    this.completed = false;
    this.skipped = false;
    this.stepTimer = 0;
    this.mirrorActivated = false;
  }

  /**
   * Automatically advances tutorial steps based on real gameplay state.
   */
  update(dt, { bobbin, threadState, windState }) {
    if (!this.isActive) return;

    this.stepTimer += dt;
    const step = this.currentStep;
    let shouldAdvance = false;

    switch (step.id) {
      case 'crank':
        shouldAdvance = bobbin && Math.abs(bobbin.angularVelocity) >= 2.2;
        break;
      case 'winding':
        shouldAdvance = threadState && threadState.woundAmount >= 12;
        break;
      case 'seams':
        shouldAdvance = threadState && threadState.completedStitches >= 2;
        break;
      case 'spool':
        shouldAdvance = this.stepTimer >= 3.0;
        break;
      case 'wind':
        shouldAdvance = (windState && windState.phase !== 'lull') || this.stepTimer >= 3.5;
        break;
      case 'mirror':
        shouldAdvance = this.mirrorActivated || this.stepTimer >= 5.0;
        break;
      default:
        break;
    }

    if (shouldAdvance) {
      this.currentIndex += 1;
      this.stepTimer = 0;
      if (this.currentIndex >= this.steps.length) {
        this.completed = true;
      }
    }
  }
}
