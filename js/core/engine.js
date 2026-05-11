class BaseToy {
    constructor() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
    }
    init() {}
    resize(width, height) {
        this.width = width;
        this.height = height;
    }
    update(dt) {}
    draw(ctx) {}
    handlePointerDown(e) {}
    handlePointerMove(e) {}
    handlePointerUp(e) {}
    handleKeyDown(e) {}
}

class GameEngine {
    constructor(toy) {
        this.toy = toy;
        this.lastTime = 0;
        this.isRunning = false;
        this.visible = typeof document === 'undefined' || !document.hidden;
        this._resizeRaf = null;
        this.canvas = document.querySelector('canvas');
        this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: false }) : null;

        document.addEventListener('visibilitychange', () => {
            this.visible = !document.hidden;
            if (this.visible) this.lastTime = 0;
        });
        const scheduleResize = () => {
            if (this._resizeRaf !== null) cancelAnimationFrame(this._resizeRaf);
            this._resizeRaf = requestAnimationFrame(() => {
                this._resizeRaf = null;
                this.resize();
            });
        };
        window.addEventListener('resize', scheduleResize);
        if (this.canvas && typeof ResizeObserver !== 'undefined') {
            this._resizeObserver = new ResizeObserver(() => scheduleResize());
            this._resizeObserver.observe(this.canvas);
        }
        this.setupPointerEvents();
        this.resize();
    }

    setupPointerEvents() {
        if (!this.canvas) return;
        this.canvas.addEventListener('pointerdown', (e) => this.toy.handlePointerDown(e));
        window.addEventListener('pointermove', (e) => this.toy.handlePointerMove(e));
        window.addEventListener('pointerup', (e) => this.toy.handlePointerUp(e));
        window.addEventListener('keydown', (e) => this.toy.handleKeyDown(e));
    }

    resize() {
        let width = window.innerWidth;
        let height = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (this.canvas) {
            const r = this.canvas.getBoundingClientRect();
            const cw = Math.round(r.width);
            const ch = Math.round(r.height);
            if (cw >= 8 && ch >= 8) {
                width = cw;
                height = ch;
            }
            width = Math.max(1, width);
            height = Math.max(1, height);
            this.canvas.width = Math.round(width * dpr);
            this.canvas.height = Math.round(height * dpr);
            if (!this.ctx) this.ctx = this.canvas.getContext('2d', { alpha: false });
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        this.toy.resize(width, height);
    }

    start() {
        this.isRunning = true;
        this.toy.init();
        requestAnimationFrame((t) => this.loop(t));
    }

    loop(timestamp) {
        if (!this.visible) {
            this.lastTime = timestamp;
            requestAnimationFrame((t) => this.loop(t));
            return;
        }
        if (!this.lastTime) this.lastTime = timestamp;
        let dt = (timestamp - this.lastTime) / 16.66;
        if (dt > 3) dt = 3;
        this.lastTime = timestamp;

        if (this.isRunning) {
            this.toy.update(dt);
            if (this.ctx) {
                this.toy.draw(this.ctx);
            }
        }
        requestAnimationFrame((t) => this.loop(t));
    }
}
