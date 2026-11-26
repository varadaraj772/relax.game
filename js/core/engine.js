class BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas = canvas;
        this.engine = null;
        this.frameAlpha = 1;
        // Canvas toys animate by default. DOM-only and event-driven toys opt out.
        this.animated = Boolean(canvas);
    }

    init() {}

    resize(width, height) {
        this.width = width;
        this.height = height;
    }

    // dt is a fixed 60 Hz frame unit supplied by GameEngine.
    update(dt = 1) {}

    draw(ctx) {}

    handlePointerDown(e) {}

    handlePointerMove(e) {}

    handlePointerUp(e) {}

    handleKeyDown(e) {}

    handleKeyUp(e) {}

    handleInterrupt() {
        this.handlePointerUp();
    }

    destroy() {}

    requestDraw() {
        if (this.engine) this.engine.render();
    }

    isGameplayKeyTarget(e) {
        if (this.canvas && e.target === this.canvas) return true;
        return e.target === document.body || e.target === document.documentElement;
    }
}

class GameEngine {
    constructor(toy) {
        this.toy = toy;
        this.lastTime = null;
        this.accumulator = 0;
        this.fixedStep = 1 / 60;
        this.maxFrameTime = 0.1;
        this.isRunning = false;
        this.paused = false;
        this.destroyed = false;
        this.visible = !document.hidden;
        this._motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion = this._motionQuery.matches;
        this.animate = toy.animated !== false && Boolean(document.querySelector('canvas'));
        this._raf = null;
        this._resizeRaf = null;
        this._width = 0;
        this._height = 0;
        this._backingWidth = 0;
        this._backingHeight = 0;
        this._listeners = [];
        this.canvas = document.querySelector('canvas');
        this.ctx = this.getContext();

        toy.engine = this;
        this.bindEvents();
        this.resize(true);
    }

    getContext() {
        if (!this.canvas) return null;
        try {
            return this.canvas.getContext('2d', { alpha: false });
        } catch (error) {
            console.warn('Canvas rendering is unavailable.', error);
            return null;
        }
    }

    listen(target, type, handler, options) {
        target.addEventListener(type, handler, options);
        this._listeners.push({ target, type, handler, options });
    }

    bindEvents() {
        if (typeof this._motionQuery.addEventListener === 'function') {
            this.listen(this._motionQuery, 'change', (event) => {
                this.reducedMotion = event.matches;
                if (event.matches && this.animate) this.setPaused(true);
            });
        }

        this.listen(document, 'visibilitychange', () => {
            this.visible = !document.hidden;
            this.lastTime = null;
            this.accumulator = 0;
            if (!this.visible) {
                this.cancelAnimationFrame();
                this.toy.handleInterrupt();
            } else if (this.isRunning && !this.paused) {
                this.scheduleFrame();
            }
        });

        const scheduleResize = () => {
            if (this._resizeRaf !== null) cancelAnimationFrame(this._resizeRaf);
            this._resizeRaf = requestAnimationFrame(() => {
                this._resizeRaf = null;
                this.resize();
            });
        };

        this.listen(window, 'resize', scheduleResize);
        if (window.visualViewport) {
            this.listen(window.visualViewport, 'resize', scheduleResize);
        }

        if (this.canvas && typeof ResizeObserver !== 'undefined') {
            this._resizeObserver = new ResizeObserver(scheduleResize);
            this._resizeObserver.observe(this.canvas);
        }

        this.listen(window, 'keydown', (e) => {
            if (this.canvas && e.target === this.canvas) this.canvas.classList?.remove('pointer-focused');
            this.toy.handleKeyDown(e);
        });
        this.listen(window, 'keyup', (e) => this.toy.handleKeyUp(e));
        this.listen(window, 'blur', () => this.toy.handleInterrupt());

        if (!this.canvas) return;

        this.listen(this.canvas, 'pointerdown', (e) => {
            if (e.pointerType !== 'touch') this.canvas.focus({ preventScroll: true });
            this.canvas.classList?.add('pointer-focused');
            try {
                this.canvas.setPointerCapture(e.pointerId);
            } catch (_) {
                // Pointer capture is an enhancement; window listeners still work.
            }
            this.toy.handlePointerDown(this.normalizePointer(e));
            if (!this.animate) this.render();
        });

        this.listen(window, 'pointermove', (e) => {
            this.toy.handlePointerMove(this.normalizePointer(e));
            if (!this.animate) this.render();
        });

        const endPointer = (e) => {
            this.toy.handlePointerUp(this.normalizePointer(e));
            if (!this.animate) this.render();
        };

        this.listen(this.canvas, 'focusout', () => this.canvas.classList?.remove('pointer-focused'));
        this.listen(window, 'pointerup', endPointer);
        this.listen(window, 'pointercancel', endPointer);
        this.listen(this.canvas, 'lostpointercapture', endPointer);
        this.listen(this.canvas, 'contextlost', (e) => {
            e.preventDefault();
            this.ctx = null;
            this.cancelAnimationFrame();
        });
        this.listen(this.canvas, 'contextrestored', () => {
            this.ctx = this.getContext();
            this.resize(true);
            if (this.isRunning && !this.paused) this.scheduleFrame();
        });
    }

    normalizePointer(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = rect.width ? this._width / rect.width : 1;
        const scaleY = rect.height ? this._height / rect.height : 1;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
            clientX: e.clientX,
            clientY: e.clientY,
            pointerId: e.pointerId,
            pointerType: e.pointerType,
            buttons: e.buttons,
            target: e.target,
            originalEvent: e
        };
    }

    resize(force = false) {
        let width = window.innerWidth;
        let height = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        if (this.canvas) {
            const rect = this.canvas.getBoundingClientRect();
            if (rect.width >= 1 && rect.height >= 1) {
                width = rect.width;
                height = rect.height;
            }
        }

        width = Math.max(1, width);
        height = Math.max(1, height);
        const backingWidth = this.canvas ? Math.max(1, Math.round(width * dpr)) : 0;
        const backingHeight = this.canvas ? Math.max(1, Math.round(height * dpr)) : 0;
        const changed = force || width !== this._width || height !== this._height ||
            backingWidth !== this._backingWidth || backingHeight !== this._backingHeight;

        if (!changed) return;

        if (this.canvas && (backingWidth !== this._backingWidth || backingHeight !== this._backingHeight)) {
            this.canvas.width = backingWidth;
            this.canvas.height = backingHeight;
            this.ctx = this.getContext();
        }

        this._width = width;
        this._height = height;
        this._backingWidth = backingWidth;
        this._backingHeight = backingHeight;

        if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.toy.handleInterrupt();
        this.toy.resize(width, height);
        this.render();
    }

    start() {
        if (this.isRunning || this.destroyed) return false;
        this.isRunning = true;
        this.paused = false;
        this.lastTime = null;
        this.accumulator = 0;
        this.toy.init();
        this.render();

        if (this.reducedMotion && this.animate) {
            this.setPaused(true);
        } else if (this.animate) {
            this.scheduleFrame();
        }
        return true;
    }

    scheduleFrame() {
        if (this._raf !== null || !this.isRunning || this.paused || !this.visible || this.destroyed || !this.animate) return;
        this._raf = requestAnimationFrame((timestamp) => this.loop(timestamp));
    }

    cancelAnimationFrame() {
        if (this._raf !== null) cancelAnimationFrame(this._raf);
        this._raf = null;
    }

    loop(timestamp) {
        this._raf = null;
        if (!this.isRunning || this.paused || !this.visible || this.destroyed) return;

        if (this.lastTime === null) this.lastTime = timestamp;
        const elapsed = Math.min(Math.max((timestamp - this.lastTime) / 1000, 0), this.maxFrameTime);
        this.lastTime = timestamp;
        this.accumulator += elapsed;

        let steps = 0;
        try {
            while (this.accumulator >= this.fixedStep && steps < 6) {
                // Keep toy constants in frame units, but advance them at a fixed rate.
                this.toy.update(1);
                this.accumulator -= this.fixedStep;
                steps++;
            }
            if (steps === 6) this.accumulator = 0;
            this.toy.frameAlpha = Math.max(0, Math.min(1, this.accumulator / this.fixedStep));
            if (this.ctx) this.toy.draw(this.ctx);
        } catch (error) {
            console.error('The toy stopped because an update failed.', error);
            this.stop();
            return;
        }

        this.scheduleFrame();
    }

    render() {
        if (!this.ctx || this.destroyed) return;
        try {
            this.toy.frameAlpha = 1;
            this.toy.draw(this.ctx);
        } catch (error) {
            console.error('The toy could not be drawn.', error);
        }
    }

    setPaused(paused) {
        this.paused = Boolean(paused);
        this.lastTime = null;
        this.accumulator = 0;
        if (this.paused) {
            this.cancelAnimationFrame();
            this.toy.handleInterrupt();
            this.render();
        } else if (this.isRunning) {
            this.scheduleFrame();
        }
        window.dispatchEvent(new CustomEvent('calm:pausechange', { detail: { paused: this.paused } }));
    }

    togglePaused() {
        this.setPaused(!this.paused);
    }

    stop() {
        this.isRunning = false;
        this.cancelAnimationFrame();
        this.toy.handleInterrupt();
    }

    destroy() {
        if (this.destroyed) return;
        this.stop();
        this.destroyed = true;
        if (this._resizeObserver) this._resizeObserver.disconnect();
        if (this._resizeRaf !== null) cancelAnimationFrame(this._resizeRaf);
        for (const { target, type, handler, options } of this._listeners) {
            target.removeEventListener(type, handler, options);
        }
        this._listeners = [];
        this.toy.destroy();
        this.toy.engine = null;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BaseToy, GameEngine };
}
