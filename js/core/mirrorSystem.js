/**
 * MirrorSystem
 * Manages interactive brass-framed workshop mirrors that rotate in exact
 * 45-degree increments per activation. Mirror alignment acts as a switch
 * controlling thread winding efficiency and seam pattern progress.
 */
export class MirrorSystem {
  constructor() {
    this.mirrors = [];
    this.reset();
  }

  reset(count = 2, levelId = 1) {
    // Vary initial starting angles slightly on higher levels while keeping exact 45° steps
    const extraOffset = ((levelId - 1) * 45) % 180;
    const presets = [
      { id: 'left', keyHint: '1', rx: 0.24, ry: 0.56, radius: 28, angleDeg: (0 + extraOffset) % 360, targetAngleDeg: 45 },
      { id: 'right', keyHint: '2', rx: 0.76, ry: 0.56, radius: 28, angleDeg: (90 + extraOffset) % 360, targetAngleDeg: 135 },
      { id: 'top-left', keyHint: '3', rx: 0.30, ry: 0.38, radius: 24, angleDeg: (180 + extraOffset) % 360, targetAngleDeg: 45 },
      { id: 'top-right', keyHint: '4', rx: 0.70, ry: 0.38, radius: 24, angleDeg: (270 + extraOffset) % 360, targetAngleDeg: 135 },
    ];
    const clamped = Math.max(1, Math.min(presets.length, count));
    this.mirrors = presets.slice(0, clamped).map((m) => ({ ...m, isAligned: false }));
    this._syncAlignment();
  }

  /**
   * Rotates the specified mirror by exactly +45 degrees.
   * @param {string} id
   * @returns {object|null} The rotated mirror, or null if not found
   */
  rotateMirror(id) {
    const mirror = this.mirrors.find((m) => m.id === id);
    if (!mirror) return null;
    mirror.angleDeg = (mirror.angleDeg + 45) % 360;
    this._syncAlignment();
    return mirror;
  }

  /**
   * Hit-tests a canvas click in CSS pixels and rotates the clicked mirror by 45°.
   * @returns {object|null} The clicked mirror if hit, otherwise null
   */
  handlePointerClick(px, py, width, height) {
    for (const m of this.mirrors) {
      const mx = m.rx * width;
      const my = m.ry * height;
      const dist = Math.hypot(px - mx, py - my);
      if (dist <= m.radius + 14) {
        this.rotateMirror(m.id);
        return m;
      }
    }
    return null;
  }

  _syncAlignment() {
    for (const m of this.mirrors) {
      const a = ((m.angleDeg % 180) + 180) % 180;
      const t = ((m.targetAngleDeg % 180) + 180) % 180;
      m.isAligned = a === t;
    }
  }

  get alignedCount() {
    return this.mirrors.reduce((acc, m) => acc + (m.isAligned ? 1 : 0), 0);
  }

  get allAligned() {
    return this.mirrors.length > 0 && this.alignedCount === this.mirrors.length;
  }

  /**
   * Returns a winding efficiency multiplier based on mirror switch alignment.
   * Misaligned mirrors restrict thread flow; aligned mirrors unlock full speed.
   */
  getEfficiencyMultiplier() {
    if (this.mirrors.length === 0) return 1.0;
    const ratio = this.alignedCount / this.mirrors.length;
    return 0.4 + ratio * 0.6; // 0.4 (none) -> 0.7 (one) -> 1.0 (all)
  }

  getState() {
    return {
      mirrors: this.mirrors,
      alignedCount: this.alignedCount,
      totalCount: this.mirrors.length,
      allAligned: this.allAligned,
      efficiency: this.getEfficiencyMultiplier(),
    };
  }
}
