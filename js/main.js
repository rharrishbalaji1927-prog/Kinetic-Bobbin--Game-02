import { CanvasManager } from './core/canvasManager.js';
import { GameLoop } from './core/gameLoop.js';
import { GamePhase, GameState } from './core/gameState.js';
import { Renderer } from './render/renderer.js';

/**
 * Kinetic Bobbin — Phase 01 Entry Point
 * Initializes CanvasManager, GameState, Renderer, GameLoop, and Loading Screen flow.
 */
function init() {
  const canvas = document.getElementById('game-canvas');
  const container = document.getElementById('canvas-container');

  // Loading screen DOM refs
  const loadingScreen = document.getElementById('loading-screen');
  const loadingProgressBar = document.getElementById('loading-progressbar');
  const loadingBarFill = document.getElementById('loading-bar-fill');
  const loadingPercent = document.getElementById('loading-percent');
  const loadingStepLabel = document.getElementById('loading-step-label');
  const enterBtn = document.getElementById('enter-workshop-btn');

  // HUD DOM refs
  const hudTop = document.getElementById('hud-top');
  const hudBottom = document.getElementById('hud-bottom');
  const hudState = document.getElementById('hud-state');
  const hudFps = document.getElementById('hud-fps');
  const hudDt = document.getElementById('hud-dt');
  const statusLed = document.getElementById('status-led');
  const statusText = document.getElementById('hud-status-text');

  // Instantiate core engine modules
  const state = new GameState();
  const canvasManager = new CanvasManager(canvas, container);
  const renderer = new Renderer(canvasManager);

  const loadingSteps = [
    { at: 0.0, text: 'Calibrating brass gear train...' },
    { at: 0.35, text: 'Tensioning copper bobbin windings...' },
    { at: 0.70, text: 'Igniting overhead workshop lamps...' },
    { at: 1.0, text: 'Workshop ready.' },
  ];

  let hudUpdateTimer = 0;

  // Sync HUD with phase changes
  state.onPhaseChange((phase) => {
    hudState.textContent = phase;
    if (phase === GamePhase.ACTIVE) {
      loadingScreen.classList.add('is-hidden');
      hudTop.classList.add('is-visible');
      hudBottom.classList.add('is-visible');
      statusLed.classList.add('is-ready');
      statusText.textContent = 'Workshop Online • Canvas & GameLoop Active';
    }
  });

  // Initialize stable requestAnimationFrame loop
  const gameLoop = new GameLoop({
    fixedStep: 1 / 60,
    maxDelta: 0.05,
    onUpdate: (dt) => {
      // Advance simulated loading sequence while in LOADING phase
      if (state.phase === GamePhase.LOADING) {
        state.loadingProgress = Math.min(1, state.loadingProgress + dt * 0.62);
        const pct = Math.round(state.loadingProgress * 100);
        loadingBarFill.style.width = `${pct}%`;
        loadingPercent.textContent = `${pct}%`;
        loadingProgressBar.setAttribute('aria-valuenow', String(pct));

        for (let i = loadingSteps.length - 1; i >= 0; i--) {
          if (state.loadingProgress >= loadingSteps[i].at) {
            loadingStepLabel.textContent = loadingSteps[i].text;
            break;
          }
        }

        if (state.loadingProgress >= 1) {
          state.setPhase(GamePhase.READY);
          enterBtn.disabled = false;
          enterBtn.focus();
        }
      }

      // Always animate workshop gears, bobbin, and ambient dust
      state.update(dt);
    },
    onRender: (dt) => {
      renderer.render(state);

      // Throttle DOM telemetry updates to ~10 Hz
      hudUpdateTimer += dt;
      if (hudUpdateTimer >= 0.1) {
        hudUpdateTimer = 0;
        hudFps.textContent = String(Math.round(gameLoop.fps));
        hudDt.textContent = `${gameLoop.rawDtMs.toFixed(1)}ms`;
      }
    },
  });

  // Enter workshop button click
  enterBtn.addEventListener('click', () => {
    if (state.phase === GamePhase.READY) {
      state.setPhase(GamePhase.ACTIVE);
    }
  });

  // Keyboard shortcut: Space / Enter to enter workshop once ready
  window.addEventListener('keydown', (event) => {
    if (
      state.phase === GamePhase.READY &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault();
      state.setPhase(GamePhase.ACTIVE);
    }
  });

  // Pause/resume safely when tab visibility changes
  document.addEventListener('visibilitychange', () => {
    gameLoop.setPaused(document.hidden);
  });

  // Kick off the loop immediately so the workshop renders behind the loading screen
  gameLoop.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
