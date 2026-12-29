/**
 * GameState
 * Centralized state machine and workshop simulation data for Kinetic Bobbin.
 */
export const GamePhase = Object.freeze({
  LOADING: 'LOADING',
  READY: 'READY',
  ACTIVE: 'ACTIVE',
  PAUSED: 'PAUSED',
});

export class GameState {
  constructor() {
    this.phase = GamePhase.LOADING;
    this.loadingProgress = 0; // 0 to 1
    this.workshopTime = 0;

    // Bobbin centerpiece state
    this.bobbin = {
      angle: 0,
      angularVelocity: 0.55,
      bobOffset: 0,
      tension: 0.42,
      pulse: 0,
    };

    // Ambient mechanical gear train (angles updated every fixed tick)
    this.gears = [
      { id: 'drive-left',   rx: 0.16, ry: 0.28, radius: 74, teeth: 14, speed:  0.34, angle: 0.1, material: 'brass'  },
      { id: 'idler-left',   rx: 0.27, ry: 0.40, radius: 46, teeth: 10, speed: -0.48, angle: 0.4, material: 'copper' },
      { id: 'base-left',    rx: 0.12, ry: 0.78, radius: 96, teeth: 18, speed:  0.22, angle: 0.0, material: 'steel'  },
      { id: 'drive-right',  rx: 0.84, ry: 0.26, radius: 82, teeth: 16, speed: -0.30, angle: 0.2, material: 'steel'  },
      { id: 'idler-right',  rx: 0.74, ry: 0.41, radius: 48, teeth: 10, speed:  0.48, angle: 0.7, material: 'brass'  },
      { id: 'base-right',   rx: 0.88, ry: 0.80, radius: 108, teeth: 20, speed: -0.18, angle: 0.3, material: 'copper' },
    ];

    // Floating dust motes in normalized [0..1] viewport space
    this.dustMotes = this._createDustMotes(42);

    this.listeners = new Set();
  }

  _createDustMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.8 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.012,
        vy: -0.008 - Math.random() * 0.018,
        alpha: 0.15 + Math.random() * 0.42,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
    return motes;
  }

  setPhase(nextPhase) {
    if (this.phase === nextPhase) return;
    this.phase = nextPhase;
    for (const cb of this.listeners) {
      cb(nextPhase, this);
    }
  }

  onPhaseChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Advances simulation state by a fixed delta time (seconds).
   */
  update(dt) {
    this.workshopTime += dt;

    // Update bobbin idle kinetics
    this.bobbin.angle += this.bobbin.angularVelocity * dt;
    this.bobbin.bobOffset = Math.sin(this.workshopTime * 1.6) * 5;
    this.bobbin.pulse = 0.5 + 0.5 * Math.sin(this.workshopTime * 2.2);

    // Update gear train
    for (const gear of this.gears) {
      gear.angle += gear.speed * dt;
    }

    // Drift dust motes
    for (const mote of this.dustMotes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      mote.twinklePhase += dt * 1.8;

      if (mote.y < -0.02) {
        mote.y = 1.02;
        mote.x = Math.random();
      }
      if (mote.x < -0.02) mote.x = 1.02;
      if (mote.x > 1.02) mote.x = -0.02;
    }
  }
}
