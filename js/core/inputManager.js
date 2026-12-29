/**
 * InputManager
 * Centralized keyboard and mouse/pointer input handling with per-frame
 * pressed/released edge detection and consistent Space/Escape control support.
 */
export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;

    // Active key states
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    // Pointer / mouse state in canvas logical coordinates
    this.pointer = {
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      isDown: false,
      justPressed: false,
      justReleased: false,
      isInside: false,
      button: 0,
    };

    // High-level action listeners (e.g. 'Space', 'Escape', 'Enter')
    this._keyActionListeners = new Map();
    this._preventDefaultCodes = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._onKeyUp = (e) => this._handleKeyUp(e);
    this._onBlur = () => this.resetAll();

    this._onPointerMove = (e) => this._handlePointerMove(e);
    this._onPointerDown = (e) => this._handlePointerDown(e);
    this._onPointerUp = (e) => this._handlePointerUp(e);
    this._onPointerEnter = () => { this.pointer.isInside = true; };
    this._onPointerLeave = () => {
      this.pointer.isInside = false;
      this.pointer.isDown = false;
    };

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    if (this.canvas) {
      this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: true });
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointerup', this._onPointerUp);
      this.canvas.addEventListener('pointerenter', this._onPointerEnter);
      this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    }
  }

  _handleKeyDown(event) {
    const code = event.code;

    if (this._preventDefaultCodes.has(code)) {
      event.preventDefault();
    }

    // Ignore key auto-repeat for edge-triggered actions
    if (event.repeat) return;

    if (!this.keysDown.has(code)) {
      this.keysDown.add(code);
      this.keysPressed.add(code);

      const listeners = this._keyActionListeners.get(code);
      if (listeners) {
        for (const cb of listeners) {
          cb(event);
        }
      }
    }
  }

  _handleKeyUp(event) {
    const code = event.code;
    if (this.keysDown.has(code)) {
      this.keysDown.delete(code);
      this.keysReleased.add(code);
    }
  }

  _updatePointerCoords(event) {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const nextX = event.clientX - rect.left;
    const nextY = event.clientY - rect.top;
    this.pointer.dx += nextX - this.pointer.x;
    this.pointer.dy += nextY - this.pointer.y;
    this.pointer.x = nextX;
    this.pointer.y = nextY;
  }

  _handlePointerMove(event) {
    this._updatePointerCoords(event);
  }

  _handlePointerDown(event) {
    this._updatePointerCoords(event);
    this.pointer.isDown = true;
    this.pointer.justPressed = true;
    this.pointer.button = event.button;
  }

  _handlePointerUp(event) {
    this._updatePointerCoords(event);
    if (this.pointer.isDown) {
      this.pointer.isDown = false;
      this.pointer.justReleased = true;
    }
  }

  /**
   * Register an immediate callback for a specific KeyboardEvent.code (e.g. 'Space', 'Escape').
   * @param {string} code
   * @param {(event: KeyboardEvent) => void} callback
   * @returns {() => void} Unsubscribe function
   */
  onKeyPress(code, callback) {
    if (!this._keyActionListeners.has(code)) {
      this._keyActionListeners.set(code, new Set());
    }
    this._keyActionListeners.get(code).add(callback);
    return () => this._keyActionListeners.get(code)?.delete(callback);
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  wasKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  /**
   * Clears single-frame edge states. Call once at the end of each simulation tick.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
    this.pointer.dx = 0;
    this.pointer.dy = 0;
  }

  resetAll() {
    this.keysDown.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.isDown = false;
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    if (this.canvas) {
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointerup', this._onPointerUp);
      this.canvas.removeEventListener('pointerenter', this._onPointerEnter);
      this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    }
    this._keyActionListeners.clear();
  }
}
