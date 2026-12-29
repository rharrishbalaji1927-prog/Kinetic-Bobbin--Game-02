/**
 * Five Distinct Mechanical Workshop Environments
 * Each level receives its own architectural tone and polished lighting palette.
 */
export const ENVIRONMENTS = Object.freeze({
  1: Object.freeze({
    id: 1,
    name: 'Copper Winding Bay',
    bgCenter: '#2a221d',
    bgMid: '#181412',
    bgEdge: '#0a0807',
    plateLine: 'rgba(224, 141, 71, 0.08)',
    gridLine: 'rgba(232, 152, 82, 0.07)',
    lampCore: 'rgba(245, 196, 128, 0.22)',
    lampMid: 'rgba(224, 141, 71, 0.08)',
    rivetColor: 'rgba(232, 152, 82, 0.22)',
  }),
  2: Object.freeze({
    id: 2,
    name: 'Brass Resonance Hall',
    bgCenter: '#2b261a',
    bgMid: '#191610',
    bgEdge: '#0a0907',
    plateLine: 'rgba(240, 203, 120, 0.09)',
    gridLine: 'rgba(240, 203, 120, 0.07)',
    lampCore: 'rgba(255, 224, 140, 0.24)',
    lampMid: 'rgba(207, 161, 72, 0.09)',
    rivetColor: 'rgba(240, 203, 120, 0.24)',
  }),
  3: Object.freeze({
    id: 3,
    name: 'Iron Flywheel Foundry',
    bgCenter: '#20262f',
    bgMid: '#12161c',
    bgEdge: '#07090c',
    plateLine: 'rgba(154, 166, 181, 0.10)',
    gridLine: 'rgba(130, 168, 205, 0.07)',
    lampCore: 'rgba(190, 214, 240, 0.20)',
    lampMid: 'rgba(120, 150, 190, 0.07)',
    rivetColor: 'rgba(154, 166, 181, 0.22)',
  }),
  4: Object.freeze({
    id: 4,
    name: 'Thermal Conduit Vault',
    bgCenter: '#311e18',
    bgMid: '#1a110e',
    bgEdge: '#090605',
    plateLine: 'rgba(224, 123, 66, 0.11)',
    gridLine: 'rgba(240, 130, 75, 0.08)',
    lampCore: 'rgba(255, 168, 102, 0.26)',
    lampMid: 'rgba(214, 88, 38, 0.10)',
    rivetColor: 'rgba(235, 130, 82, 0.25)',
  }),
  5: Object.freeze({
    id: 5,
    name: 'Grand Escapement Sanctum',
    bgCenter: '#26232f',
    bgMid: '#14121b',
    bgEdge: '#07060a',
    plateLine: 'rgba(245, 212, 132, 0.10)',
    gridLine: 'rgba(245, 212, 132, 0.08)',
    lampCore: 'rgba(255, 232, 168, 0.28)',
    lampMid: 'rgba(210, 168, 86, 0.10)',
    rivetColor: 'rgba(245, 212, 132, 0.26)',
  }),
});

export function getEnvironmentByLevel(levelId) {
  return ENVIRONMENTS[levelId] || ENVIRONMENTS[1];
}
