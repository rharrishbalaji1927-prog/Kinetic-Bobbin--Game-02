/**
 * Default configuration for the Kinetic Bobbin entity.
 * All dimensions, position, colors, and animation parameters are configurable.
 */
export const DEFAULT_BOBBIN_CONFIG = Object.freeze({
  position: {
    anchorX: 0.5,   // Normalized horizontal canvas anchor (0..1)
    anchorY: 0.68,  // Normalized vertical anchor resting prominently on workbench
    offsetX: 0,
    offsetY: 0,
  },
  dimensions: {
    coreWidth: 88,
    coreHeight: 112,
    flangeRadiusX: 74,
    flangeRadiusY: 22,
    flangeThickness: 12,
    axleRadiusX: 11,
    axleLength: 196,
    threadLayers: 16,
    rivetCount: 8,
  },
  colors: {
    copperDark: '#4a200b',
    copperMid: '#b85c26',
    copperBright: '#e89852',
    copperSpec: '#ffd0a1',
    brassDark: '#593e12',
    brassMid: '#c9983c',
    brassBright: '#f5d484',
    steelDark: '#20262e',
    steelMid: '#586575',
    steelLight: '#c4d0dd',
    shadow: 'rgba(0, 0, 0, 0.55)',
    glow: 'rgba(240, 180, 92, 0.16)',
  },
  animation: {
    idleRotationSpeed: 0.45, // rad/s — subtle idle rotation when not actively cranked
    idleBobAmplitude: 3.0,   // px subtle breathing lift
    idleBobFrequency: 1.4,   // rad/s
    pulseFrequency: 2.0,     // rad/s
  },
  physics: {
    acceleration: 9.5,       // rad/s² smooth rotational acceleration on input
    friction: 2.8,           // rad/s² linear friction deceleration when input stops
    damping: 0.85,           // exponential viscous drag per second
    maxSpeed: 10.5,          // rad/s maximum rotational speed
    minStopSpeed: 0.04,      // rad/s threshold to snap cleanly to idle/stop
    mouseDragSensitivity: 0.09, // converts mouse drag delta (px) to normalized torque
  },
});

/**
 * Bobbin
 * Dedicated entity class representing the centerpiece cylindrical copper-wound spool
 * mounted on a steel axle with circular metallic brass/steel flanges.
 */
export class Bobbin {
  /**
   * @param {object} [customConfig] Partial override merged with DEFAULT_BOBBIN_CONFIG
   */
  constructor(customConfig = {}) {
    this.config = {
      position: { ...DEFAULT_BOBBIN_CONFIG.position, ...(customConfig.position || {}) },
      dimensions: { ...DEFAULT_BOBBIN_CONFIG.dimensions, ...(customConfig.dimensions || {}) },
      colors: { ...DEFAULT_BOBBIN_CONFIG.colors, ...(customConfig.colors || {}) },
      animation: { ...DEFAULT_BOBBIN_CONFIG.animation, ...(customConfig.animation || {}) },
      physics: { ...DEFAULT_BOBBIN_CONFIG.physics, ...(customConfig.physics || {}) },
    };

    // Rotational momentum & animation state
    this.angle = 0;
    this.angularVelocity = this.config.animation.idleRotationSpeed;
    this.direction = 1;      // 1 = CW, -1 = CCW, 0 = stopped
    this.speedNormalized = 0;
    this.isCranking = false;
    this.time = 0;
    this.bobOffset = 0;
    this.pulse = 0;
  }

  /**
   * Update configuration at runtime without recreating the instance.
   * @param {object} patch
   */
  configure(patch = {}) {
    if (patch.position) Object.assign(this.config.position, patch.position);
    if (patch.dimensions) Object.assign(this.config.dimensions, patch.dimensions);
    if (patch.colors) Object.assign(this.config.colors, patch.colors);
    if (patch.animation) Object.assign(this.config.animation, patch.animation);
    if (patch.physics) Object.assign(this.config.physics, patch.physics);
  }

  /**
   * Converts player input into smooth rotational acceleration.
   * @param {number} inputDir Signed normalized input (-1..1, positive = CW)
   * @param {number} dt Delta time in seconds
   */
  applyInput(inputDir, dt) {
    if (Math.abs(inputDir) < 0.001) {
      this.isCranking = false;
      return;
    }

    const phys = this.config.physics;
    const clamped = Math.max(-1, Math.min(1, inputDir));
    this.isCranking = true;
    this.angularVelocity += clamped * phys.acceleration * dt;

    // Clamp to configurable maximum rotational speed
    if (this.angularVelocity > phys.maxSpeed) {
      this.angularVelocity = phys.maxSpeed;
    } else if (this.angularVelocity < -phys.maxSpeed) {
      this.angularVelocity = -phys.maxSpeed;
    }
  }

  /**
   * Applies external rotational torque (e.g. from dynamic wind gusts) to bobbin momentum.
   * @param {number} torque Signed angular acceleration in rad/s²
   * @param {number} dt Delta time in seconds
   */
  applyExternalTorque(torque, dt) {
    if (Math.abs(torque) < 0.001 || dt <= 0) return;
    const phys = this.config.physics;
    this.angularVelocity = Math.max(
      -phys.maxSpeed,
      Math.min(phys.maxSpeed, this.angularVelocity + torque * dt)
    );
  }

  /**
   * Advances rotational momentum, graceful friction, and subtle breathing animation.
   * Uses delta time for frame-rate-independent stability.
   * @param {number} dt Delta time in seconds
   * @param {boolean} [isInteractive=false] When false, keeps subtle idle rotation
   */
  update(dt, isInteractive = false) {
    const anim = this.config.animation;
    const phys = this.config.physics;
    this.time += dt;

    if (isInteractive) {
      // Apply graceful friction & exponential damping when player is not actively cranking
      if (!this.isCranking) {
        const dragFactor = Math.exp(-phys.damping * dt);
        this.angularVelocity *= dragFactor;

        if (this.angularVelocity > 0) {
          this.angularVelocity = Math.max(0, this.angularVelocity - phys.friction * dt);
        } else if (this.angularVelocity < 0) {
          this.angularVelocity = Math.min(0, this.angularVelocity + phys.friction * dt);
        }

        if (Math.abs(this.angularVelocity) < phys.minStopSpeed) {
          this.angularVelocity = 0;
        }
      }
    } else {
      // Outside active play, gently ease toward subtle idle rotation
      const targetIdle = anim.idleRotationSpeed;
      const blend = 1 - Math.exp(-2.5 * dt);
      this.angularVelocity += (targetIdle - this.angularVelocity) * blend;
      this.isCranking = false;
    }

    // Integrate angle using delta time
    this.angle = (this.angle + this.angularVelocity * dt) % (Math.PI * 2);
    if (this.angle < 0) this.angle += Math.PI * 2;

    // Derived feedback metrics
    if (this.angularVelocity > phys.minStopSpeed) {
      this.direction = 1;
    } else if (this.angularVelocity < -phys.minStopSpeed) {
      this.direction = -1;
    } else {
      this.direction = 0;
    }

    this.speedNormalized = Math.min(1, Math.abs(this.angularVelocity) / Math.max(0.01, phys.maxSpeed));
    this.bobOffset = Math.sin(this.time * anim.idleBobFrequency) * anim.idleBobAmplitude;
    this.pulse = 0.5 + 0.5 * Math.sin(this.time * anim.pulseFrequency);

    // Reset single-frame crank flag until next applyInput call
    this.isCranking = false;
  }

  /**
   * Computes the screen-space center and scale for the bobbin.
   * @param {number} canvasWidth
   * @param {number} canvasHeight
   */
  getTransform(canvasWidth, canvasHeight) {
    const pos = this.config.position;
    const scale = Math.max(0.65, Math.min(canvasWidth / 1280, canvasHeight / 720, 1.25));
    return {
      x: canvasWidth * pos.anchorX + pos.offsetX,
      y: canvasHeight * pos.anchorY + pos.offsetY + this.bobOffset,
      scale,
    };
  }

  /**
   * Renders the detailed cylindrical bobbin onto the provided 2D context.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} canvasWidth
   * @param {number} canvasHeight
   * @param {object} [overlayState] Optional Phase 02 HUD/energy ring state
   */
  render(ctx, canvasWidth, canvasHeight, overlayState = null, threadState = null) {
    const { x: cx, y: cy, scale: s } = this.getTransform(canvasWidth, canvasHeight);
    const dim = this.config.dimensions;
    const col = this.config.colors;

    // Slight visual spool fullness scaling from thread winding ratio
    const fullness = threadState ? threadState.windingRatio : 0;
    const coreW = (dim.coreWidth + fullness * 14) * s;
    const coreH = dim.coreHeight * s;
    const halfCoreH = coreH * 0.5;
    const fRx = dim.flangeRadiusX * s;
    const fRy = dim.flangeRadiusY * s;
    const fThick = dim.flangeThickness * s;
    const aRx = dim.axleRadiusX * s;
    const axleLen = dim.axleLength * s;

    ctx.save();
    ctx.translate(cx, cy);

    // 1. Subtle warm ambient glow behind the spool
    const glowGrad = ctx.createRadialGradient(0, 0, 8 * s, 0, 0, fRx * 2.1);
    glowGrad.addColorStop(0, `rgba(240, 180, 92, ${0.14 + this.pulse * 0.08})`);
    glowGrad.addColorStop(1, 'rgba(240, 180, 92, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, fRx * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 2. Grounded contact shadow on the workbench
    ctx.fillStyle = col.shadow;
    ctx.beginPath();
    ctx.ellipse(0, halfCoreH + fThick + 22 * s, fRx * 1.12, fRy * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3–7. Draw spool assembly rotated horizontally on the workbench
    ctx.save();
    ctx.rotate(Math.PI * 0.5);

    // 3. Lower steel axle shaft extending to mount
    this._drawAxleSegment(ctx, -aRx, halfCoreH + fThick - 4 * s, aRx * 2, axleLen * 0.24, col);

    // 4. Bottom circular metallic flange (side rim + brass top + steel edge)
    this._drawFlange(ctx, 0, halfCoreH, fRx, fRy, fThick, col, s, false);

    // 5. Cylindrical copper-wound spool core with visible thread layers
    this._drawCopperCore(ctx, coreW, coreH, fRy * 0.58, dim.threadLayers, col, s);

    // 6. Top circular metallic flange (side rim + brass face + rotating rivets + steel edge)
    this._drawFlange(ctx, 0, -halfCoreH, fRx, fRy, fThick, col, s, true);

    // 7. Upper central steel axle & machined brass nut cap
    this._drawAxleSegment(ctx, -aRx, -halfCoreH - fThick - axleLen * 0.16, aRx * 2, axleLen * 0.19, col);
    this._drawAxleCap(ctx, 0, -halfCoreH - fThick - axleLen * 0.16, aRx, aRx * 0.42, col);

    // 7b. Attached brass crank arm & handle for clear rotation direction feedback
    this._drawCrankArm(ctx, 0, -halfCoreH, fRx, fRy, col, s);

    ctx.restore();

    // 8. Direction arrow arc & speed gauge feedback
    this._drawRotationFeedback(ctx, fRx, halfCoreH + fThick, col, s, overlayState, threadState);

    // 9. Optional Phase 02 gameplay energy arc (preserved cleanly)
    if (overlayState && (overlayState.phase === 'PLAYING' || overlayState.phase === 'PAUSE' || overlayState.phase === 'WIN' || overlayState.phase === 'LOSE')) {
      const ratio = Math.max(0, Math.min(1, overlayState.energy / Math.max(1, overlayState.targetEnergy)));
      const arcR = fRx * 1.62;
      ctx.strokeStyle = 'rgba(207, 161, 72, 0.18)';
      ctx.lineWidth = 4.5 * s;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, 0, Math.PI * 2);
      ctx.stroke();

      if (ratio > 0) {
        ctx.strokeStyle = overlayState.accentColor || col.copperBright;
        ctx.lineWidth = 4.5 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, -Math.PI * 0.5, -Math.PI * 0.5 + ratio * Math.PI * 2);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }

    ctx.restore();
  }

  _drawCrankArm(ctx, cx, cy, fRx, fRy, col, s) {
    const armRx = fRx * 0.88;
    const armRy = fRy * 0.88;
    const hx = cx + Math.cos(this.angle) * armRx;
    const hy = cy + Math.sin(this.angle) * armRy;

    // Brass crank arm from center axle to handle
    ctx.strokeStyle = col.brassBright;
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 2 * s);
    ctx.lineTo(hx, hy - 2 * s);
    ctx.stroke();

    // Vertical copper grip handle rising from the crank end
    const handleH = 20 * s;
    ctx.strokeStyle = col.copperBright;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 2 * s);
    ctx.lineTo(hx, hy - handleH);
    ctx.stroke();

    ctx.fillStyle = col.steelLight;
    ctx.beginPath();
    ctx.arc(hx, hy - handleH, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'butt';
  }

  _drawRotationFeedback(ctx, fRx, bottomY, col, s, overlayState, threadState = null) {
    const isVisiblePhase = !overlayState || overlayState.phase === 'PLAYING' || overlayState.phase === 'PAUSE';
    if (!isVisiblePhase) return;

    const dir = this.direction;
    const speedRatio = this.speedNormalized;

    // Subtle directional arc arrow above the top flange
    if (dir !== 0 && speedRatio > 0.02) {
      const arcR = fRx * 1.24;
      const startA = -Math.PI * 0.72;
      const endA = -Math.PI * 0.28;
      ctx.save();
      ctx.strokeStyle = dir > 0 ? col.brassBright : col.copperBright;
      ctx.lineWidth = (2 + speedRatio * 2) * s;
      ctx.globalAlpha = 0.45 + speedRatio * 0.5;
      ctx.beginPath();
      ctx.arc(0, -10 * s, arcR, startA, endA);
      ctx.stroke();

      // Arrowhead indicating CW (right) or CCW (left)
      const tipA = dir > 0 ? endA : startA;
      const tx = Math.cos(tipA) * arcR;
      const ty = -10 * s + Math.sin(tipA) * arcR;
      const tangent = tipA + (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const ah = 7 * s;
      ctx.fillStyle = dir > 0 ? col.brassBright : col.copperBright;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.cos(tangent - 0.5) * ah, ty - Math.sin(tangent - 0.5) * ah);
      ctx.lineTo(tx - Math.cos(tangent + 0.5) * ah, ty - Math.sin(tangent + 0.5) * ah);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Compact speed & direction meter beneath the workbench shadow
    const barW = Math.max(110, fRx * 1.9);
    const barH = 6 * s;
    const barY = bottomY + 40 * s;

    ctx.fillStyle = 'rgba(12, 15, 20, 0.78)';
    ctx.fillRect(-barW * 0.5, barY, barW, barH);
    ctx.strokeStyle = 'rgba(207, 161, 72, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW * 0.5, barY, barW, barH);

    if (speedRatio > 0.005) {
      const fillW = barW * speedRatio;
      ctx.fillStyle = dir > 0 ? col.brassBright : col.copperBright;
      ctx.fillRect(-barW * 0.5, barY, fillW, barH);
    }

    const dirLabel = dir > 0 ? 'CW ▶' : dir < 0 ? '◀ CCW' : 'IDLE';
    const rpm = Math.round((Math.abs(this.angularVelocity) * 60) / (Math.PI * 2));
    ctx.font = `600 ${Math.round(11 * s)}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = 'rgba(236, 229, 216, 0.88)';
    ctx.textAlign = 'center';
    ctx.fillText(`${dirLabel}  •  ${rpm} RPM`, 0, barY + barH + 14 * s);

    // Compact thread tracking readout when ThreadSystem state is provided
    if (threadState) {
      const rem = threadState.remainingLength.toFixed(1);
      const ten = Math.round(threadState.tension * 100);
      ctx.fillStyle = 'rgba(232, 152, 82, 0.88)';
      ctx.fillText(`THREAD ${rem}m  •  TENSION ${ten}%`, 0, barY + barH + 29 * s);
    }
  }

  _drawAxleSegment(ctx, x, y, w, h, col) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, col.steelDark);
    grad.addColorStop(0.32, col.steelLight);
    grad.addColorStop(0.65, col.steelMid);
    grad.addColorStop(1, col.steelDark);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = 'rgba(220, 235, 250, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }

  _drawAxleCap(ctx, cx, cy, rx, ry, col) {
    const grad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
    grad.addColorStop(0, col.steelDark);
    grad.addColorStop(0.38, col.steelLight);
    grad.addColorStop(1, col.steelDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col.brassBright;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  _drawCopperCore(ctx, width, height, curveRy, layers, col, s) {
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    // Cylindrical body gradient for realistic copper shading
    const coreGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    coreGrad.addColorStop(0, col.copperDark);
    coreGrad.addColorStop(0.20, col.copperMid);
    coreGrad.addColorStop(0.38, col.copperBright);
    coreGrad.addColorStop(0.48, col.copperSpec);
    coreGrad.addColorStop(0.68, col.copperMid);
    coreGrad.addColorStop(1, col.copperDark);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH);
    ctx.lineTo(-halfW, halfH);
    ctx.ellipse(0, halfH, halfW, curveRy, 0, Math.PI, 0, true);
    ctx.lineTo(halfW, -halfH);
    ctx.ellipse(0, -halfH, halfW, curveRy, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.clip();

    // Visible stacked copper thread layers
    const layerSpacing = (height + curveRy * 0.6) / layers;
    const shift = ((this.angle / (Math.PI * 2)) * layerSpacing * 2) % layerSpacing;

    for (let i = -1; i <= layers + 1; i++) {
      const y = -halfH - curveRy * 0.2 + i * layerSpacing + shift;

      // Dark groove between windings
      ctx.strokeStyle = 'rgba(42, 16, 4, 0.48)';
      ctx.lineWidth = Math.max(1.2, 2.0 * s);
      ctx.beginPath();
      ctx.ellipse(0, y, halfW + 1, curveRy * 0.85, 0, 0, Math.PI, false);
      ctx.stroke();

      // Warm specular copper thread highlight
      ctx.strokeStyle = 'rgba(255, 222, 178, 0.34)';
      ctx.lineWidth = Math.max(0.8, 1.1 * s);
      ctx.beginPath();
      ctx.ellipse(0, y - 1.6 * s, halfW + 1, curveRy * 0.85, 0, 0.15 * Math.PI, 0.82 * Math.PI, false);
      ctx.stroke();
    }

    ctx.restore();

    // Subtle steel/brass rim edge outline around spool core
    ctx.strokeStyle = 'rgba(255, 208, 161, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH);
    ctx.lineTo(-halfW, halfH);
    ctx.moveTo(halfW, -halfH);
    ctx.lineTo(halfW, halfH);
    ctx.stroke();
  }

  _drawFlange(ctx, cx, cy, rx, ry, thickness, col, s, isTop) {
    // Cylindrical side wall of metallic flange
    const rimGrad = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    rimGrad.addColorStop(0, col.steelDark);
    rimGrad.addColorStop(0.22, col.steelMid);
    rimGrad.addColorStop(0.42, col.steelLight);
    rimGrad.addColorStop(0.65, col.brassMid);
    rimGrad.addColorStop(1, col.steelDark);

    ctx.beginPath();
    ctx.ellipse(cx, cy + thickness, rx, ry, 0, 0, Math.PI, false);
    ctx.lineTo(cx - rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // Lower steel bevel edge
    ctx.strokeStyle = 'rgba(196, 208, 221, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + thickness, rx, ry, 0, 0, Math.PI, false);
    ctx.stroke();

    // Top circular face with brass highlights
    const faceGrad = ctx.createRadialGradient(
      cx - rx * 0.22, cy - ry * 0.25, rx * 0.08,
      cx, cy, rx
    );
    faceGrad.addColorStop(0, col.brassBright);
    faceGrad.addColorStop(0.55, col.brassMid);
    faceGrad.addColorStop(0.88, col.brassDark);
    faceGrad.addColorStop(1, col.steelMid);

    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer steel edge ring
    ctx.strokeStyle = col.steelLight;
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    // Inner recessed brass ring
    if (isTop) {
      ctx.strokeStyle = 'rgba(65, 42, 10, 0.55)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating rivet markers around the flange face so idle rotation is crisp & visible
      const rivetCount = this.config.dimensions.rivetCount;
      for (let i = 0; i < rivetCount; i++) {
        const theta = this.angle + (i / rivetCount) * Math.PI * 2;
        const rxPos = cx + Math.cos(theta) * rx * 0.82;
        const ryPos = cy + Math.sin(theta) * ry * 0.82;

        ctx.fillStyle = col.steelLight;
        ctx.beginPath();
        ctx.ellipse(rxPos, ryPos, 3.2 * s, 1.9 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(32, 38, 46, 0.7)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }
}
