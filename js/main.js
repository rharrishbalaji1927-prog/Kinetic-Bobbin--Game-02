import { Game } from './core/game.js';

/**
 * Kinetic Bobbin — Entry Point
 * Collects DOM references and boots the central Game module.
 */
function init() {
  const dom = {
    canvas: document.getElementById('game-canvas'),
    container: document.getElementById('canvas-container'),

    // Loading screen
    loadingScreen: document.getElementById('loading-screen'),
    loadingProgressBar: document.getElementById('loading-progressbar'),
    loadingBarFill: document.getElementById('loading-bar-fill'),
    loadingPercent: document.getElementById('loading-percent'),
    loadingStepLabel: document.getElementById('loading-step-label'),
    enterBtn: document.getElementById('enter-workshop-btn'),

    // HUD
    hudTop: document.getElementById('hud-top'),
    hudBottom: document.getElementById('hud-bottom'),
    hudState: document.getElementById('hud-state'),
    hudLevel: document.getElementById('hud-level'),
    hudTime: document.getElementById('hud-time'),
    hudThreadItem: document.getElementById('hud-thread-item'),
    hudThread: document.getElementById('hud-thread'),
    hudFps: document.getElementById('hud-fps'),
    hudDt: document.getElementById('hud-dt'),
    hudMuteBtn: document.getElementById('hud-mute-btn'),
    statusLed: document.getElementById('status-led'),
    statusText: document.getElementById('hud-status-text'),

    // Phase 02 Overlays
    menuOverlay: document.getElementById('menu-overlay'),
    menuLevelGrid: document.getElementById('menu-level-grid'),
    menuPlayBtn: document.getElementById('menu-play-btn'),

    pauseOverlay: document.getElementById('pause-overlay'),
    pauseResumeBtn: document.getElementById('pause-resume-btn'),
    pauseRestartBtn: document.getElementById('pause-restart-btn'),
    pauseMenuBtn: document.getElementById('pause-menu-btn'),

    winOverlay: document.getElementById('win-overlay'),
    winTitle: document.getElementById('win-title'),
    winNextPreview: document.getElementById('win-next-preview'),
    winNextName: document.getElementById('win-next-name'),
    winNextBadge: document.getElementById('win-next-badge'),
    winNextSub: document.getElementById('win-next-sub'),
    winNextBtn: document.getElementById('win-next-btn'),
    winMenuBtn: document.getElementById('win-menu-btn'),

    loseOverlay: document.getElementById('lose-overlay'),
    loseRetryBtn: document.getElementById('lose-retry-btn'),
    loseMenuBtn: document.getElementById('lose-menu-btn'),

    // Tutorial banner
    tutorialBanner: document.getElementById('tutorial-banner'),
    tutorialTitle: document.getElementById('tutorial-title'),
    tutorialKeys: document.getElementById('tutorial-keys'),
    tutorialBody: document.getElementById('tutorial-body'),
    tutorialSkipBtn: document.getElementById('tutorial-skip-btn'),
  };

  const game = new Game(dom);
  game.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
