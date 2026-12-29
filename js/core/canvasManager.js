/**
 * CanvasManager
 * Handles responsive HTML5 Canvas sizing, devicePixelRatio scaling,
 * ResizeObserver tracking, and logical coordinate dimensions.
 */
export class CanvasManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} container
   */
  constructor(canvas, container) {
    if (!canvas) {
      throw new Error('CanvasManager requires a valid <canvas> element.');
    }
    this.canvas = canvas;
    this.container = container || canvas.parentElement || document.body;
    this.ctx = canvas.getContext('2d', { alpha: false });

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.listeners = new Set();

    this._onWindowResize = () => this.resize();
    this._resizeObserver = null;

    this.resize();
    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('resize', this._onWindowResize, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);
    }
  }

  /**
   * Recalculates canvas backing store dimensions based on container size and DPR.
   */
  resize() {
    const rect = this.container.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const cssHeight = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

    if (
      cssWidth === this.width &&
      cssHeight === this.height &&
      nextDpr === this.dpr
    ) {
      return;
    }

    this.width = cssWidth;
    this.height = cssHeight;
    this.dpr = nextDpr;

    this.canvas.width = Math.round(cssWidth * nextDpr);
    this.canvas.height = Math.round(cssHeight * nextDpr);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;

    // Scale context so all drawing uses crisp CSS-pixel logical coordinates
    this.ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);

    for (const cb of this.listeners) {
      cb({ width: this.width, height: this.height, dpr: this.dpr });
    }
  }

  /**
   * Subscribe to resize notifications.
   * @param {(info: {width:number, height:number, dpr:number}) => void} callback
   * @returns {() => void} Unsubscribe function
   */
  onResize(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Returns current logical center point.
   */
  getCenter() {
    return { x: this.width * 0.5, y: this.height * 0.5 };
  }

  destroy() {
    window.removeEventListener('resize', this._onWindowResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    this.listeners.clear();
  }
}
