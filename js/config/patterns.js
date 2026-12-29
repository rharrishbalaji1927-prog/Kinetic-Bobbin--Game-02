/**
 * Configurable Seam Patterns
 * Each pattern defines its stitch geometry, count, required thread length,
 * and visual accent used to track completion against actual bobbin winding.
 */

export const SEAM_PATTERNS = Object.freeze({
  straight: Object.freeze({
    id: 'straight',
    name: 'Lock Stitch',
    guideStyle: 'straight',
    stitches: 10,
    requiredThread: 100,
    accentColor: '#e89852',
  }),
  zigzag: Object.freeze({
    id: 'zigzag',
    name: 'Brass Zig-Zag',
    guideStyle: 'zigzag',
    stitches: 12,
    requiredThread: 100,
    accentColor: '#f0cb78',
  }),
  cross: Object.freeze({
    id: 'cross',
    name: 'Steel Cross-Seam',
    guideStyle: 'cross',
    stitches: 14,
    requiredThread: 100,
    accentColor: '#9aa6b5',
  }),
  chevron: Object.freeze({
    id: 'chevron',
    name: 'Copper Chevron',
    guideStyle: 'chevron',
    stitches: 16,
    requiredThread: 100,
    accentColor: '#e07b42',
  }),
  locked: Object.freeze({
    id: 'locked',
    name: 'Grand Escapement',
    guideStyle: 'locked',
    stitches: 18,
    requiredThread: 100,
    accentColor: '#f5d484',
  }),
});

/**
 * Lookup a seam pattern by ID, falling back to 'straight'.
 * @param {string} patternId
 */
export function getPatternById(patternId) {
  return SEAM_PATTERNS[patternId] || SEAM_PATTERNS.straight;
}
