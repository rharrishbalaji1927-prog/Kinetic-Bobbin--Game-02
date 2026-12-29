/**
 * Centralized Gameplay Constants & Shared Configuration
 * Kinetic Bobbin — Phase 02
 */

export const GamePhase = Object.freeze({
  LOADING: 'LOADING',
  READY: 'READY',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSE: 'PAUSE',
  WIN: 'WIN',
  LOSE: 'LOSE',
});

export const GAME_CONFIG = Object.freeze({
  FIXED_STEP: 1 / 60,
  MAX_DELTA: 0.05,
  MAX_DPR: 2,
  HUD_UPDATE_INTERVAL: 0.1,
  LOADING_SPEED: 0.65,
  TRANSITION_DURATION: 0.6,
  BOBBIN: Object.freeze({
    BASE_ANGULAR_VELOCITY: 0.55,
    PULSE_IMPULSE: 2.2,
    PULSE_ENERGY_GAIN: 16,
    ENERGY_DECAY_PER_SEC: 4.5,
    MAX_VELOCITY: 8.5,
    VELOCITY_DAMPING: 0.96,
  }),
});

export const WORKSHOP_PALETTE = Object.freeze({
  bgTop: '#161b22',
  bgBottom: '#0a0c10',
  plateLine: 'rgba(143, 155, 168, 0.08)',
  gridLine: 'rgba(207, 161, 72, 0.05)',
  brass:  Object.freeze({ light: '#f0cb78', mid: '#c4963f', dark: '#5e4214', stroke: 'rgba(255, 232, 178, 0.25)' }),
  copper: Object.freeze({ light: '#e89852', mid: '#b85f27', dark: '#54260e', stroke: 'rgba(255, 200, 150, 0.22)' }),
  steel:  Object.freeze({ light: '#9aa6b5', mid: '#525d6b', dark: '#20262e', stroke: 'rgba(220, 230, 240, 0.16)' }),
});

export const LOADING_STEPS = Object.freeze([
  { at: 0.0, text: 'Calibrating brass gear train...' },
  { at: 0.35, text: 'Tensioning copper bobbin windings...' },
  { at: 0.70, text: 'Igniting overhead workshop lamps...' },
  { at: 1.0, text: 'Workshop ready.' },
]);
