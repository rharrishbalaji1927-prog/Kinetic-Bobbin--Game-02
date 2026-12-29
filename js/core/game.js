import { CanvasManager } from './canvasManager.js';
import { GameLoop } from './gameLoop.js';
import { GamePhase, GameState } from './gameState.js';
import { InputManager } from './inputManager.js';
import { LevelManager } from './levelManager.js';
import { ThreadSystem } from './threadSystem.js';
import { WindSystem } from './windSystem.js';
import { MirrorSystem } from './mirrorSystem.js';
import { TutorialSystem } from './tutorialSystem.js';
import { AudioManager } from './audioManager.js';
import { ParticleSystem } from './particleSystem.js';
import { Renderer } from '../render/renderer.js';
import { Bobbin } from '../entities/bobbin.js';
import { getPatternById } from '../config/patterns.js';
import { GAME_CONFIG, LOADING_STEPS } from '../config/constants.js';

/**
 * Central Game Module
 * Coordinates CanvasManager, GameLoop, GameState, InputManager, LevelManager,
 * Renderer, and all UI overlays with consistent Space & Escape controls.
 */
export class Game {
  constructor(dom) {
    this.dom = dom;
    this.state = new GameState();
    this.canvasManager = new CanvasManager(dom.canvas, dom.container);
    this.inputManager = new InputManager(dom.canvas);
    this.levelManager = new LevelManager();
    this.bobbin = new Bobbin();
    this.threadSystem = new ThreadSystem();
    this.windSystem = new WindSystem();
    this.mirrorSystem = new MirrorSystem();
    this.tutorialSystem = new TutorialSystem();
    this.audioManager = new AudioManager();
    this.particles = new ParticleSystem();
    this.renderer = new Renderer(this.canvasManager);
    this._wasGusting = false;
    this._lastStitchCount = 0;

    this.hudUpdateTimer = 0;

    this.gameLoop = new GameLoop({
      fixedStep: GAME_CONFIG.FIXED_STEP,
      maxDelta: GAME_CONFIG.MAX_DELTA,
      onUpdate: (dt) => this._update(dt),
      onRender: (dt) => this._render(dt),
    });

    this._bindEvents();
    this._syncUIWithPhase(this.state.phase);
    this._renderLevelList();
  }

  _bindEvents() {
    // Phase change listener
    this.state.onPhaseChange((phase) => {
      this._syncUIWithPhase(phase);
      if (phase === GamePhase.WIN) {
        this.audioManager.playVictory();
      } else if (phase === GamePhase.LOSE) {
        this.audioManager.playDefeat();
      } else if (phase === GamePhase.PLAYING) {
        this.audioManager.unlock();
      }
    });

    // Level change listener
    this.levelManager.onLevelChange((level) => {
      this._applyLevelSetup(level);
      this._updateLevelHUD();
      this._renderLevelList();
    });

    // Apply initial level config
    this._applyLevelSetup(this.levelManager.currentLevel);

    // Consistent Space control across every state
    this.inputManager.onKeyPress('Space', () => this._handleSpaceAction());

    // Consistent Enter control for confirm/start
    this.inputManager.onKeyPress('Enter', () => {
      if (this.state.phase !== GamePhase.PLAYING) {
        this._handleSpaceAction();
      }
    });

    // Consistent Escape control across every state
    this.inputManager.onKeyPress('Escape', () => this._handleEscapeAction());

    // Interactive mirror 45-degree rotation hotkeys (1, 2, 3, 4) during PLAYING
    const rotateByIndex = (idx) => {
      if (this.state.phase !== GamePhase.PLAYING) return;
      const mirror = this.mirrorSystem.mirrors[idx];
      if (!mirror) return;
      this.mirrorSystem.rotateMirror(mirror.id);
      this._onMirrorActivated(mirror);
    };
    this.inputManager.onKeyPress('Digit1', () => rotateByIndex(0));
    this.inputManager.onKeyPress('Digit2', () => rotateByIndex(1));
    this.inputManager.onKeyPress('Digit3', () => rotateByIndex(2));
    this.inputManager.onKeyPress('Digit4', () => rotateByIndex(3));
    this.inputManager.onKeyPress('KeyQ', () => rotateByIndex(0));
    this.inputManager.onKeyPress('KeyE', () => rotateByIndex(1));

    // Skip tutorial button
    this.dom.tutorialSkipBtn?.addEventListener('click', () => {
      this.tutorialSystem.skip();
      this._updateTutorialUI();
    });

    // Audio mute toggle
    this.dom.hudMuteBtn?.addEventListener('click', () => {
      const on = this.audioManager.toggleMute();
      this.dom.hudMuteBtn.textContent = on ? 'SFX ON' : 'SFX OFF';
    });

    // DOM button bindings
    this.dom.enterBtn?.addEventListener('click', () => {
      if (this.state.phase === GamePhase.READY) {
        this.state.setPhase(GamePhase.MENU);
      }
    });

    this.dom.menuPlayBtn?.addEventListener('click', () => this.startLevel(this.levelManager.currentIndex));
    this.dom.pauseResumeBtn?.addEventListener('click', () => this.resumeGame());
    this.dom.pauseRestartBtn?.addEventListener('click', () => this.restartCurrentLevel());
    this.dom.pauseMenuBtn?.addEventListener('click', () => this.returnToMenu());

    this.dom.winNextBtn?.addEventListener('click', () => this.advanceToNextLevel());
    this.dom.winMenuBtn?.addEventListener('click', () => this.returnToMenu());

    this.dom.loseRetryBtn?.addEventListener('click', () => this.restartCurrentLevel());
    this.dom.loseMenuBtn?.addEventListener('click', () => this.returnToMenu());

    // Pause loop safely when browser tab is hidden
    document.addEventListener('visibilitychange', () => {
      this.gameLoop.setPaused(document.hidden);
    });
  }

  _applyLevelSetup(level) {
    this.state.applyLevelConfig(level);
    this.bobbin.configure({ physics: { maxSpeed: level.maxSpeed || 10.5 } });
    this.bobbin.angularVelocity = this.bobbin.config.animation.idleRotationSpeed;
    this.threadSystem.setPattern(getPatternById(level.patternId));
    this.threadSystem.init({ spoolCapacity: level.spoolCapacity || 130 });
    this.windSystem.init(level.wind || {});
    this.mirrorSystem.reset(level.mirrorCount || 2, level.id || 1);
    this.particles.reset();
    this.audioManager.resetStitchTracker();
    this._lastStitchCount = 0;
    this._wasGusting = false;
  }

  _onMirrorActivated(mirror) {
    if (!mirror) return;
    this.audioManager.unlock();
    this.audioManager.playMirror(mirror.isAligned);
    this.particles.emitMirrorSparks(
      mirror.rx * this.canvasManager.width,
      mirror.ry * this.canvasManager.height,
      mirror.isAligned
    );
    this.tutorialSystem.notifyMirrorActivated();
  }

  _handleSpaceAction() {
    switch (this.state.phase) {
      case GamePhase.READY:
        this.state.setPhase(GamePhase.MENU);
        break;
      case GamePhase.MENU:
        this.startLevel(this.levelManager.currentIndex);
        break;
      case GamePhase.PLAYING:
        if (!this.levelManager.isTransitioning) {
          this.bobbin.applyInput(1, 0.16);
          this.state.triggerBobbinPulse();
          this.audioManager.unlock();
          this.audioManager.playWinding();
        }
        break;
      case GamePhase.PAUSE:
        this.resumeGame();
        break;
      case GamePhase.WIN:
        this.advanceToNextLevel();
        break;
      case GamePhase.LOSE:
        this.restartCurrentLevel();
        break;
      default:
        break;
    }
  }

  _handleEscapeAction() {
    switch (this.state.phase) {
      case GamePhase.PLAYING:
        this.state.setPhase(GamePhase.PAUSE);
        break;
      case GamePhase.PAUSE:
        this.resumeGame();
        break;
      case GamePhase.WIN:
      case GamePhase.LOSE:
        this.returnToMenu();
        break;
      default:
        break;
    }
  }

  startLevel(index = 0) {
    this.levelManager.transitionToLevel(index, () => {
      this.state.setPhase(GamePhase.PLAYING);
    });
  }

  resumeGame() {
    if (this.state.phase === GamePhase.PAUSE) {
      this.state.setPhase(GamePhase.PLAYING);
    }
  }

  restartCurrentLevel() {
    this.levelManager.restartLevel(() => {
      this.state.setPhase(GamePhase.PLAYING);
    });
  }

  advanceToNextLevel() {
    if (this.levelManager.isLastLevel) {
      this.levelManager.transitionToLevel(0, () => {
        this.state.setPhase(GamePhase.MENU);
      });
    } else {
      this.levelManager.nextLevel(() => {
        this.state.setPhase(GamePhase.PLAYING);
      });
    }
  }

  returnToMenu() {
    this.state.setPhase(GamePhase.MENU);
  }

  _update(dt) {
    // Handle loading progress during LOADING phase
    if (this.state.phase === GamePhase.LOADING) {
      this.state.loadingProgress = Math.min(1, this.state.loadingProgress + dt * GAME_CONFIG.LOADING_SPEED);
      const pct = Math.round(this.state.loadingProgress * 100);
      this.dom.loadingBarFill.style.width = `${pct}%`;
      this.dom.loadingPercent.textContent = `${pct}%`;
      this.dom.loadingProgressBar.setAttribute('aria-valuenow', String(pct));

      for (let i = LOADING_STEPS.length - 1; i >= 0; i--) {
        if (this.state.loadingProgress >= LOADING_STEPS[i].at) {
          this.dom.loadingStepLabel.textContent = LOADING_STEPS[i].text;
          break;
        }
      }

      if (this.state.loadingProgress >= 1) {
        this.state.setPhase(GamePhase.READY);
        this.dom.enterBtn.disabled = false;
        this.dom.enterBtn.focus();
      }
    }

    // Keyboard & mouse crank controls during PLAYING
    const isPlaying = this.state.phase === GamePhase.PLAYING && !this.levelManager.isTransitioning;
    if (isPlaying) {
      let crankInput = 0;

      // Keyboard controls: A / ArrowLeft = CCW (-1), D / ArrowRight = CW (+1)
      if (this.inputManager.isKeyDown('ArrowRight') || this.inputManager.isKeyDown('KeyD')) {
        crankInput += 1;
      }
      if (this.inputManager.isKeyDown('ArrowLeft') || this.inputManager.isKeyDown('KeyA')) {
        crankInput -= 1;
      }

      // Mouse drag control: dragging horizontally rotates the crank smoothly
      if (this.inputManager.pointer.isDown && Math.abs(this.inputManager.pointer.dx) > 0) {
        crankInput += this.inputManager.pointer.dx * this.bobbin.config.physics.mouseDragSensitivity;
      }

      if (crankInput !== 0) {
        this.bobbin.applyInput(crankInput, dt);
      }

      // Click hits a mirror to rotate it 45°; otherwise gives the bobbin a winding pulse
      if (this.inputManager.pointer.justPressed) {
        const hitMirror = this.mirrorSystem.handlePointerClick(
          this.inputManager.pointer.x,
          this.inputManager.pointer.y,
          this.canvasManager.width,
          this.canvasManager.height
        );
        if (hitMirror) {
          this._onMirrorActivated(hitMirror);
        } else {
          this.bobbin.applyInput(1, 0.16);
          this.state.triggerBobbinPulse();
          this.audioManager.unlock();
          this.audioManager.playWinding();
        }
      }
    }

    // Update level transitions, simulation state, wind gusts, bobbin physics, and thread tracking
    this.levelManager.update(dt);
    this.state.update(dt);
    if (this.state.phase !== GamePhase.PAUSE) {
      if (this.state.phase === GamePhase.PLAYING) {
        this.windSystem.update(dt);
        this.bobbin.applyExternalTorque(this.windSystem.force, dt);
      }
      this.bobbin.update(dt, this.state.phase === GamePhase.PLAYING);
      this.threadSystem.update(this.bobbin, dt, this.mirrorSystem.getEfficiencyMultiplier());
      if (this.state.phase === GamePhase.PLAYING) {
        const ws = this.windSystem.getState();
        if (ws.isGusting && !this._wasGusting) {
          this.audioManager.playWindGust();
        }
        this._wasGusting = ws.isGusting;

        if (this.bobbin.speedNormalized > 0.12) {
          this.audioManager.playCrank(this.bobbin.speedNormalized);
        }
        const ts = this.threadSystem.getState();
        // Sync displayed bobbin progress arc directly with actual pattern progress
        this.state.energy = ts.patternProgress * this.state.targetEnergy;

        if (ts.completedStitches > this._lastStitchCount) {
          this.audioManager.playSeamStitch(ts.completedStitches);
          const ratio = ts.completedStitches / Math.max(1, ts.totalStitches);
          this.particles.emitStitchBurst(
            this.canvasManager.width * (0.28 + ratio * 0.44),
            Math.max(92, this.canvasManager.height * 0.22),
            ts.pattern?.accentColor || '#f0cb78'
          );
        }
        this._lastStitchCount = ts.completedStitches;

        if (this.bobbin.speedNormalized > 0.65 && Math.random() < 0.35) {
          const bt = this.bobbin.getTransform(this.canvasManager.width, this.canvasManager.height);
          this.particles.emitMomentumSpark(
            bt.x + (Math.random() - 0.5) * 60 * bt.scale,
            bt.y + (Math.random() - 0.5) * 40 * bt.scale,
            this.bobbin.speedNormalized
          );
        }

        this.particles.update(dt);

        this.tutorialSystem.update(dt, {
          bobbin: this.bobbin,
          threadState: ts,
          windState: ws,
        });
      }
    }

    // Check Win / Lose conditions while PLAYING (connected strictly to actual thread & pattern completion)
    if (this.state.phase === GamePhase.PLAYING && !this.levelManager.isTransitioning) {
      if (this.threadSystem.isPatternComplete) {
        this.state.setPhase(GamePhase.WIN);
      } else if (this.threadSystem.isExhausted || this.state.timeRemaining <= 0) {
        this.state.setPhase(GamePhase.LOSE);
      }
    }

    this.inputManager.endFrame();
  }

  _render(dt) {
    this.renderer.render(
      this.state,
      this.levelManager.transitionAlpha,
      this.bobbin,
      this.threadSystem.getState(),
      this.windSystem.getState(),
      this.mirrorSystem.getState(),
      this.particles
    );

    // Throttle DOM telemetry updates to ~10 Hz
    this.hudUpdateTimer += dt;
    if (this.hudUpdateTimer >= GAME_CONFIG.HUD_UPDATE_INTERVAL) {
      this.hudUpdateTimer = 0;
      this.dom.hudFps.textContent = String(Math.round(this.gameLoop.fps));
      this.dom.hudDt.textContent = `${this.gameLoop.rawDtMs.toFixed(1)}ms`;
      this._updateLevelHUD();
      this._updateTutorialUI();
    }
  }

  _updateTutorialUI() {
    const step = this.state.phase === GamePhase.PLAYING ? this.tutorialSystem.currentStep : null;
    this.dom.tutorialBanner?.classList.toggle('is-visible', Boolean(step));
    if (step) {
      if (this.dom.tutorialTitle) this.dom.tutorialTitle.textContent = step.title;
      if (this.dom.tutorialKeys) this.dom.tutorialKeys.textContent = step.keys;
      if (this.dom.tutorialBody) this.dom.tutorialBody.textContent = step.body;
    }
    this.dom.hudThreadItem?.classList.toggle('is-highlight', Boolean(step && step.highlight === 'hud-thread'));
  }

  _updateLevelHUD() {
    if (this.dom.hudLevel) {
      this.dom.hudLevel.textContent = `L${this.state.levelId}`;
    }
    const dots = document.querySelectorAll('.lvl-dot');
    dots.forEach((dot) => {
      dot.classList.toggle('is-active', Number(dot.dataset.lvl) === this.state.levelId);
    });
    if (this.dom.hudTime) {
      this.dom.hudTime.textContent = `${Math.ceil(this.state.timeRemaining)}s`;
    }
    if (this.dom.hudThread && this.threadSystem) {
      const ts = this.threadSystem.getState();
      this.dom.hudThread.textContent = `${Math.ceil(ts.availableThread)}/${ts.spoolCapacity}m`;
      this.dom.hudThreadItem?.classList.toggle('is-low', ts.warningLevel === 'low');
      this.dom.hudThreadItem?.classList.toggle('is-critical', ts.warningLevel === 'critical');
    }
  }

  _renderLevelList() {
    const container = this.dom.menuLevelGrid;
    if (!container) return;
    container.innerHTML = '';

    this.levelManager.levels.forEach((level, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-chip' + (idx === this.levelManager.currentIndex ? ' is-current' : '');
      btn.innerHTML = `<span class="level-chip-id">0${level.id} • ${level.difficulty || ''}</span><span class="level-chip-name">${level.name}</span>`;
      btn.addEventListener('click', () => this.startLevel(idx));
      container.appendChild(btn);
    });

    if (this.dom.menuPlayBtn) {
      const cur = this.levelManager.currentLevel;
      this.dom.menuPlayBtn.textContent = `START LEVEL 0${cur.id}`;
    }
  }

  _syncUIWithPhase(phase) {
    this.dom.hudState.textContent = phase;

    const showLoading = phase === GamePhase.LOADING || phase === GamePhase.READY;
    this.dom.loadingScreen?.classList.toggle('is-hidden', !showLoading);

    const showHud = !showLoading;
    this.dom.hudTop?.classList.toggle('is-visible', showHud);
    this.dom.hudBottom?.classList.toggle('is-visible', showHud);

    this.dom.menuOverlay?.classList.toggle('is-visible', phase === GamePhase.MENU);
    this.dom.pauseOverlay?.classList.toggle('is-visible', phase === GamePhase.PAUSE);
    this.dom.winOverlay?.classList.toggle('is-visible', phase === GamePhase.WIN);
    this.dom.loseOverlay?.classList.toggle('is-visible', phase === GamePhase.LOSE);

    if (this.dom.winTitle) {
      this.dom.winTitle.textContent = this.levelManager.isLastLevel
        ? 'WORKSHOP MASTERED'
        : `LEVEL 0${this.state.levelId} COMPLETE`;
    }
    if (this.dom.winNextPreview) {
      const nextLvl = !this.levelManager.isLastLevel
        ? this.levelManager.levels[this.levelManager.currentIndex + 1]
        : null;
      this.dom.winNextPreview.style.display = nextLvl ? 'block' : 'none';
      if (nextLvl) {
        this.dom.winNextPreview.style.setProperty('--preview-accent', nextLvl.accentColor || '#f0cb78');
        if (this.dom.winNextName) this.dom.winNextName.textContent = `0${nextLvl.id} • ${nextLvl.name}`;
        if (this.dom.winNextBadge) this.dom.winNextBadge.textContent = nextLvl.difficulty || nextLvl.identity || 'NEXT';
        if (this.dom.winNextSub) this.dom.winNextSub.textContent = nextLvl.subtitle || '';
      }
    }
    if (this.dom.winNextBtn) {
      this.dom.winNextBtn.textContent = this.levelManager.isLastLevel
        ? 'RETURN TO MENU'
        : 'NEXT LEVEL';
    }

    if (this.dom.statusLed) {
      this.dom.statusLed.classList.toggle('is-ready', phase === GamePhase.PLAYING);
    }

    if (this.dom.statusText) {
      const hints = {
        [GamePhase.LOADING]: 'Initializing Workshop Drive...',
        [GamePhase.READY]: 'Press Space or Enter to continue',
        [GamePhase.MENU]: 'Select a level or press Space to start',
        [GamePhase.PLAYING]: `Level 0${this.state.levelId}: ${this.state.levelName} • Space/Click to Wind • Esc to Pause`,
        [GamePhase.PAUSE]: 'Paused • Esc/Space to Resume',
        [GamePhase.WIN]: 'Target Reached • Space for Next • Esc for Menu',
        [GamePhase.LOSE]: 'Time Expired • Space to Retry • Esc for Menu',
      };
      this.dom.statusText.textContent = hints[phase] || '';
    }
  }

  start() {
    this.gameLoop.start();
  }
}
