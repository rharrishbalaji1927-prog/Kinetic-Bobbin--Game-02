import { getEnvironmentByLevel } from '../config/environments.js';

/**
 * Renderer
 * Draws the dark mechanical workshop environment, interlocking copper/brass/steel
 * gear trains, warm overhead lamp lighting, floating dust motes, and the centerpiece
 * Kinetic Bobbin assembly.
 */
export class Renderer {
  /**
   * @param {import('../core/canvasManager.js').CanvasManager} canvasManager
   */
  constructor(canvasManager) {
    this.canvasManager = canvasManager;
    this.palette = {
      bgTop: '#161b22',
      bgBottom: '#0a0c10',
      plateLine: 'rgba(143, 155, 168, 0.08)',
      gridLine: 'rgba(207, 161, 72, 0.05)',
      brass:  { light: '#f0cb78', mid: '#c4963f', dark: '#5e4214', stroke: 'rgba(255, 232, 178, 0.25)' },
      copper: { light: '#e89852', mid: '#b85f27', dark: '#54260e', stroke: 'rgba(255, 200, 150, 0.22)' },
      steel:  { light: '#9aa6b5', mid: '#525d6b', dark: '#20262e', stroke: 'rgba(220, 230, 240, 0.16)' },
    };
  }

  /**
   * Renders a complete frame.
   * @param {import('../core/gameState.js').GameState} state
   * @param {number} [transitionAlpha=0]
   * @param {import('../entities/bobbin.js').Bobbin} [bobbinEntity=null]
   * @param {object} [threadState=null]
   * @param {object} [windState=null]
   */
  render(state, transitionAlpha = 0, bobbinEntity = null, threadState = null, windState = null, mirrorState = null, particleSystem = null) {
    const ctx = this.canvasManager.ctx;
    const width = this.canvasManager.width;
    const height = this.canvasManager.height;

    if (width <= 0 || height <= 0) return;

    const scale = Math.min(width / 1280, height / 720, 1.25);
    const env = getEnvironmentByLevel(state.levelId);

    this._drawBackground(ctx, width, height, env);
    this._drawWorkbenchPipes(ctx, width, height, scale);
    this._drawGearTrain(ctx, state.gears, width, height, scale);
    this._drawOverheadLight(ctx, width, height, env);
    if (windState && state.phase === 'PLAYING') {
      this._drawWindOverlay(ctx, width, height, scale, windState, state.workshopTime);
    }
    if (mirrorState && state.phase === 'PLAYING') {
      this._drawMirrors(ctx, width, height, scale, mirrorState);
    }
    if (threadState && threadState.pattern && state.phase !== 'LOADING' && state.phase !== 'READY' && state.phase !== 'MENU') {
      this._drawSeamPatternGuide(ctx, width, height, scale, threadState);
    }
    if (bobbinEntity) {
      bobbinEntity.render(ctx, width, height, state, threadState);
    } else {
      this._drawKineticBobbin(ctx, state.bobbin, width, height, scale, state);
    }
    this._drawDustMotes(ctx, state.dustMotes, width, height, state.workshopTime);
    if (particleSystem) {
      particleSystem.render(ctx);
    }
    this._drawVignette(ctx, width, height);

    // Subtle warning vignette pulse when spool thread is low or critical
    if (threadState && state.phase === 'PLAYING' && threadState.warningLevel !== 'ok') {
      const pulse = 0.5 + 0.5 * Math.sin(state.workshopTime * (threadState.warningLevel === 'critical' ? 10 : 5));
      const color = threadState.warningLevel === 'critical'
        ? `rgba(220, 65, 45, ${0.14 + pulse * 0.14})`
        : `rgba(235, 165, 65, ${0.08 + pulse * 0.08})`;
      const warnGrad = ctx.createRadialGradient(
        width * 0.5, height * 0.5, Math.min(width, height) * 0.3,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.72
      );
      warnGrad.addColorStop(0, 'rgba(0,0,0,0)');
      warnGrad.addColorStop(1, color);
      ctx.fillStyle = warnGrad;
      ctx.fillRect(0, 0, width, height);
    }

    if (transitionAlpha > 0) {
      ctx.fillStyle = `rgba(7, 9, 12, ${Math.min(1, transitionAlpha)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  _drawBackground(ctx, width, height, env) {
    const grad = ctx.createRadialGradient(
      width * 0.5, height * 0.36, 20,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.78
    );
    grad.addColorStop(0, env ? env.bgCenter : '#232832');
    grad.addColorStop(0.5, env ? env.bgMid : '#14181f');
    grad.addColorStop(1, env ? env.bgEdge : '#090b0f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle steel wall paneling grid
    const tile = 96;
    ctx.strokeStyle = env ? env.plateLine : this.palette.plateLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = tile; x < width; x += tile) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = tile; y < height; y += tile) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Fine blueprint crosshair grid around the center stage
    ctx.strokeStyle = env ? env.gridLine : this.palette.gridLine;
    ctx.beginPath();
    const cx = width * 0.5;
    const cy = height * 0.5;
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();

    // Corner rivets on wall panels (environment-tinted)
    ctx.fillStyle = env ? env.rivetColor : 'rgba(207, 161, 72, 0.16)';
    for (let x = tile; x < width; x += tile) {
      for (let y = tile; y < height; y += tile) {
        ctx.beginPath();
        ctx.arc(x - 6, y - 6, 1.5, 0, Math.PI * 2);
        ctx.arc(x + 6, y + 6, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawWorkbenchPipes(ctx, width, height, scale) {
    const pipeY = height * 0.86;
    const pipeHeight = Math.max(12, 18 * scale);

    // Horizontal copper conduit bar
    const copperGrad = ctx.createLinearGradient(0, pipeY, 0, pipeY + pipeHeight);
    copperGrad.addColorStop(0, '#5a2d12');
    copperGrad.addColorStop(0.32, '#e08d47');
    copperGrad.addColorStop(0.6, '#b05a23');
    copperGrad.addColorStop(1, '#3b1c0a');

    ctx.fillStyle = copperGrad;
    ctx.fillRect(0, pipeY, width, pipeHeight);

    // Dark steel trim shelf beneath conduit
    const shelfY = pipeY + pipeHeight;
    ctx.fillStyle = '#0e1217';
    ctx.fillRect(0, shelfY, width, height - shelfY);

    // Brass pipe collar clamps
    const step = Math.max(140, width / 6);
    for (let x = step * 0.5; x < width; x += step) {
      const collarW = 14 * Math.max(0.7, scale);
      const collarGrad = ctx.createLinearGradient(x - collarW / 2, 0, x + collarW / 2, 0);
      collarGrad.addColorStop(0, '#5e4214');
      collarGrad.addColorStop(0.5, '#f0cb78');
      collarGrad.addColorStop(1, '#5e4214');
      ctx.fillStyle = collarGrad;
      ctx.fillRect(x - collarW / 2, pipeY - 3, collarW, pipeHeight + 6);
    }
  }

  _drawGearTrain(ctx, gears, width, height, scale) {
    const s = Math.max(0.55, scale);
    for (const gear of gears) {
      const x = gear.rx * width;
      const y = gear.ry * height;
      const r = gear.radius * s;
      this._drawGear(ctx, x, y, r, gear.teeth, gear.angle, gear.material);
    }
  }

  _drawGear(ctx, cx, cy, outerRadius, teeth, angle, materialName) {
    const mat = this.palette[materialName] || this.palette.brass;
    const innerRadius = outerRadius * 0.80;
    const hubRadius = outerRadius * 0.28;
    const holeRadius = outerRadius * 0.11;
    const toothStep = (Math.PI * 2) / teeth;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Drop shadow for mechanical depth
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;

    // Outer toothed profile
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * toothStep;
      const a1 = a0 + toothStep * 0.20;
      const a2 = a0 + toothStep * 0.30;
      const a3 = a0 + toothStep * 0.65;
      const a4 = a0 + toothStep * 0.75;

      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
      } else {
        ctx.lineTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
      }
      ctx.lineTo(Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius);
      ctx.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
      ctx.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
      ctx.lineTo(Math.cos(a4) * innerRadius, Math.sin(a4) * innerRadius);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(-outerRadius, -outerRadius, outerRadius, outerRadius);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(0.5, mat.mid);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = mat.stroke;
    ctx.stroke();

    // Recessed inner ring
    ctx.beginPath();
    ctx.arc(0, 0, innerRadius * 0.76, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.fill();

    // Spokes
    const spokeCount = teeth >= 16 ? 5 : 4;
    ctx.strokeStyle = mat.mid;
    ctx.lineWidth = Math.max(4, outerRadius * 0.12);
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * hubRadius * 0.8, Math.sin(a) * hubRadius * 0.8);
      ctx.lineTo(Math.cos(a) * innerRadius * 0.82, Math.sin(a) * innerRadius * 0.82);
      ctx.stroke();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, hubRadius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = mat.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Axle bore
    ctx.beginPath();
    ctx.arc(0, 0, holeRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#0c0f14';
    ctx.fill();

    ctx.restore();
  }

  _drawSeamPatternGuide(ctx, width, height, scale, threadState) {
    const pattern = threadState.pattern;
    if (!pattern) return;

    const s = Math.max(0.7, scale);
    const total = Math.max(1, pattern.stitches);
    const done = threadState.completedStitches || 0;
    const stripW = Math.min(width * 0.62, 480 * s);
    const x0 = (width - stripW) * 0.5;
    const y0 = Math.max(92, height * 0.22);
    const step = stripW / total;

    ctx.save();

    // Subtle backing plate for the seam guide
    ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
    ctx.fillRect(x0 - 18 * s, y0 - 24 * s, stripW + 36 * s, 48 * s);
    ctx.strokeStyle = 'rgba(207, 161, 72, 0.32)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 18 * s, y0 - 24 * s, stripW + 36 * s, 48 * s);

    // Draw each stitch segment
    for (let i = 0; i < total; i++) {
      const sx = x0 + i * step;
      const ex = sx + step * 0.78;
      const isDone = i < done;

      ctx.strokeStyle = isDone ? (pattern.accentColor || '#f0cb78') : 'rgba(143, 155, 168, 0.28)';
      ctx.lineWidth = isDone ? 2.8 * s : 1.6 * s;
      ctx.setLineDash(isDone ? [] : [3 * s, 3 * s]);

      ctx.beginPath();
      if (pattern.guideStyle === 'zigzag' || pattern.guideStyle === 'chevron') {
        const amp = 8 * s;
        ctx.moveTo(sx, y0 + (i % 2 === 0 ? amp : -amp));
        ctx.lineTo(ex, y0 + (i % 2 === 0 ? -amp : amp));
      } else if (pattern.guideStyle === 'cross') {
        const amp = 7 * s;
        ctx.moveTo(sx, y0 - amp);
        ctx.lineTo(ex, y0 + amp);
        ctx.moveTo(sx, y0 + amp);
        ctx.lineTo(ex, y0 - amp);
      } else if (pattern.guideStyle === 'locked') {
        const midX = (sx + ex) * 0.5;
        const amp = 8 * s;
        ctx.moveTo(sx, y0);
        ctx.lineTo(midX, y0 - amp);
        ctx.lineTo(ex, y0);
        ctx.lineTo(midX, y0 + amp);
        ctx.closePath();
      } else {
        ctx.moveTo(sx, y0);
        ctx.lineTo(ex, y0);
      }
      ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(11 * s)}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = 'rgba(236, 229, 216, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(
      `PATTERN: ${pattern.name.toUpperCase()}  •  ${done}/${total} STITCHES`,
      width * 0.5,
      y0 - 30 * s
    );

    ctx.restore();
  }

  _drawMirrors(ctx, width, height, scale, mirrorState) {
    const s = Math.max(0.7, scale);
    const bobbinX = width * 0.5;
    const bobbinY = height * 0.68;

    for (const m of mirrorState.mirrors) {
      const mx = m.rx * width;
      const my = m.ry * height;
      const r = m.radius * s;

      // Draw luminous beam to bobbin when mirror is aligned
      if (m.isAligned) {
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 203, 120, 0.48)';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(bobbinX, bobbinY);
        ctx.stroke();
        ctx.restore();
      }

      // Outer beveled brass housing ring
      ctx.save();
      ctx.shadowColor = m.isAligned ? 'rgba(126, 226, 160, 0.35)' : 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = m.isAligned ? 16 : 10;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14, 18, 24, 0.88)';
      ctx.fill();
      ctx.lineWidth = 2.8 * s;
      ctx.strokeStyle = m.isAligned ? '#7ee2a0' : '#c4963f';
      ctx.stroke();
      ctx.restore();

      // Inner metallic bezel & rotating mirror bar (exact 45-degree increments)
      ctx.save();
      ctx.translate(mx, my);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(240, 203, 120, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.rotate((m.angleDeg * Math.PI) / 180);
      ctx.strokeStyle = m.isAligned ? '#e6fff0' : '#9cc2e5';
      ctx.lineWidth = 6.5 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, 0);
      ctx.lineTo(r * 0.72, 0);
      ctx.stroke();

      // Crisp specular highlight on mirror glass
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -1.5 * s);
      ctx.lineTo(r * 0.5, -1.5 * s);
      ctx.stroke();
      ctx.restore();

      // Key hint & angle readout beneath mirror
      ctx.font = `600 ${Math.round(10.5 * s)}px Consolas, "Courier New", monospace`;
      ctx.fillStyle = m.isAligned ? '#7ee2a0' : 'rgba(236, 229, 216, 0.8)';
      ctx.textAlign = 'center';
      ctx.fillText(`[${m.keyHint}] ${m.angleDeg}°`, mx, my + r + 16 * s);
    }
  }

  _drawWindOverlay(ctx, width, height, scale, windState, workshopTime) {
    const s = Math.max(0.7, scale);
    const norm = windState.normalizedStrength || 0;

    // Draw drifting wind streaks across the workshop
    if (norm > 0.05 && windState.streaks) {
      ctx.save();
      ctx.strokeStyle = windState.isGusting
        ? `rgba(240, 203, 120, ${0.14 + norm * 0.28})`
        : `rgba(154, 166, 181, ${0.08 + norm * 0.14})`;
      ctx.lineWidth = (1.2 + norm * 1.4) * s;
      for (const st of windState.streaks) {
        const sx = st.x * width;
        const sy = st.y * height;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + windState.direction * st.len * s * (0.4 + norm * 0.8), sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compact wind direction, strength & warning badge (top-right area under HUD)
    const boxW = 166 * s;
    const boxH = 44 * s;
    const bx = width - boxW - 20;
    const by = 64;

    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 22, 0.8)';
    ctx.fillRect(bx, by, boxW, boxH);
    const borderPulse = windState.isWarning
      ? `rgba(240, 175, 65, ${0.55 + 0.45 * Math.sin(workshopTime * 10)})`
      : windState.isGusting
        ? 'rgba(232, 152, 82, 0.8)'
        : 'rgba(207, 161, 72, 0.28)';
    ctx.strokeStyle = borderPulse;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, boxW, boxH);

    const arrow = windState.direction > 0 ? '▶' : '◀';
    const label = windState.isWarning
      ? `GUST WARNING ${arrow}`
      : windState.isGusting
        ? `WIND GUST ${arrow}`
        : `WIND LULL`;

    ctx.font = `600 ${Math.round(10.5 * s)}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = windState.isWarning
      ? '#f0cb78'
      : windState.isGusting
        ? '#e89852'
        : 'rgba(168, 159, 145, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(label, bx + 10 * s, by + 16 * s);

    // Strength meter bar
    const barX = bx + 10 * s;
    const barY = by + 26 * s;
    const barW = boxW - 20 * s;
    const barH = 6 * s;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = windState.isGusting ? '#e89852' : '#f0cb78';
    ctx.fillRect(barX, barY, barW * norm, barH);
    ctx.restore();
  }

  _drawOverheadLight(ctx, width, height, env) {
    // Environment-tinted overhead workshop lamp cone from top center
    const coneGrad = ctx.createRadialGradient(
      width * 0.5, 0, 10,
      width * 0.5, height * 0.38, Math.max(width * 0.45, 360)
    );
    coneGrad.addColorStop(0, env ? env.lampCore : 'rgba(240, 195, 118, 0.16)');
    coneGrad.addColorStop(0.45, env ? env.lampMid : 'rgba(224, 141, 71, 0.06)');
    coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coneGrad;
    ctx.fillRect(0, 0, width, height);
  }

  _drawKineticBobbin(ctx, bobbin, width, height, scale, state) {
    const cx = width * 0.5;
    const cy = height * 0.48 + bobbin.bobOffset;
    const s = Math.max(0.75, scale);

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle energy/calibration rings around the bobbin
    const ringRadius = 112 * s;
    ctx.strokeStyle = `rgba(240, 203, 120, ${0.14 + bobbin.pulse * 0.1})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 10]);
    ctx.save();
    ctx.rotate(bobbin.angle * 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);

    // Active gameplay energy progress arc around the bobbin
    if (state && (state.phase === 'PLAYING' || state.phase === 'PAUSE' || state.phase === 'WIN' || state.phase === 'LOSE')) {
      const ratio = Math.max(0, Math.min(1, state.energy / Math.max(1, state.targetEnergy)));
      const arcR = 128 * s;

      // Track
      ctx.strokeStyle = 'rgba(207, 161, 72, 0.18)';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, 0, Math.PI * 2);
      ctx.stroke();

      // Filled arc
      if (ratio > 0) {
        ctx.strokeStyle = state.accentColor || '#e89852';
        ctx.lineWidth = 5 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, -Math.PI * 0.5, -Math.PI * 0.5 + ratio * Math.PI * 2);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }

    // Subtle impulse flash halo when winding with Space/Click
    if (bobbin.impulseFlash > 0) {
      const flashGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 130 * s);
      flashGrad.addColorStop(0, `rgba(245, 212, 132, ${0.28 * bobbin.impulseFlash})`);
      flashGrad.addColorStop(1, 'rgba(245, 212, 132, 0)');
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 130 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tensioned copper thread guides leading to sides
    ctx.strokeStyle = 'rgba(232, 152, 82, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-width * 0.24, -18 * s);
    ctx.quadraticCurveTo(-90 * s, -42 * s, -36 * s, -12 * s);
    ctx.moveTo(width * 0.24, 18 * s);
    ctx.quadraticCurveTo(90 * s, 42 * s, 36 * s, 12 * s);
    ctx.stroke();

    // Vertical machined steel axle
    const axleW = 14 * s;
    const axleH = 148 * s;
    const axleGrad = ctx.createLinearGradient(-axleW / 2, 0, axleW / 2, 0);
    axleGrad.addColorStop(0, '#2a323c');
    axleGrad.addColorStop(0.45, '#b6c2cf');
    axleGrad.addColorStop(1, '#20262e');
    ctx.fillStyle = axleGrad;
    ctx.fillRect(-axleW / 2, -axleH / 2, axleW, axleH);

    // Shadow under bobbin body
    ctx.shadowColor = 'rgba(0, 0, 0, 0.68)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;

    // Copper-wound core
    const coreW = 58 * s;
    const coreH = 74 * s;
    const coreGrad = ctx.createLinearGradient(-coreW / 2, 0, coreW / 2, 0);
    coreGrad.addColorStop(0, '#4f220c');
    coreGrad.addColorStop(0.28, '#e89852');
    coreGrad.addColorStop(0.55, '#c46e2f');
    coreGrad.addColorStop(1, '#451d0a');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(-coreW / 2, -coreH / 2, coreW, coreH);

    // Animated copper wire windings
    ctx.shadowColor = 'transparent';
    const strandCount = 12;
    const phaseShift = (bobbin.angle * 3) % (coreH / strandCount);
    ctx.strokeStyle = 'rgba(255, 212, 160, 0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < strandCount; i++) {
      const y = -coreH / 2 + (i * coreH) / strandCount + phaseShift;
      if (y > -coreH / 2 + 2 && y < coreH / 2 - 2) {
        ctx.beginPath();
        ctx.moveTo(-coreW / 2 + 2, y);
        ctx.lineTo(coreW / 2 - 2, y);
        ctx.stroke();
      }
    }

    // Top & bottom brass flanges
    const flangeW = 104 * s;
    const flangeH = 16 * s;
    const flangeGrad = ctx.createLinearGradient(-flangeW / 2, 0, flangeW / 2, 0);
    flangeGrad.addColorStop(0, '#5a3f14');
    flangeGrad.addColorStop(0.32, '#f5d484');
    flangeGrad.addColorStop(0.68, '#c4963f');
    flangeGrad.addColorStop(1, '#4f3610');

    this._drawRoundedRect(ctx, -flangeW / 2, -coreH / 2 - flangeH + 2, flangeW, flangeH, 4 * s, flangeGrad);
    this._drawRoundedRect(ctx, -flangeW / 2, coreH / 2 - 2, flangeW, flangeH, 4 * s, flangeGrad);

    // Subtle warm glow core
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 90 * s);
    glow.addColorStop(0, `rgba(240, 180, 92, ${0.14 + bobbin.pulse * 0.08})`);
    glow.addColorStop(1, 'rgba(240, 180, 92, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 90 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRoundedRect(ctx, x, y, w, h, r, fillStyle) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.32)';
    ctx.stroke();
  }

  _drawDustMotes(ctx, motes, width, height) {
    for (const mote of motes) {
      const twinkle = 0.5 + 0.5 * Math.sin(mote.twinklePhase);
      ctx.fillStyle = `rgba(240, 203, 120, ${mote.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(mote.x * width, mote.y * height, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawVignette(ctx, width, height) {
    const vig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.34,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.75
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
}
