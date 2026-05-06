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
        this.canvas = document.querySelector('canvas');
        this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: false }) : null;
        
        window.addEventListener('resize', () => this.resize());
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
        const width = window.innerWidth;
        const height = window.innerHeight;
        if (this.canvas) {
            this.canvas.width = width * window.devicePixelRatio;
            this.canvas.height = height * window.devicePixelRatio;
            this.ctx = this.canvas.getContext('2d', { alpha: false });
            this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        }
        this.toy.resize(width, height);
    }

    start() {
        this.isRunning = true;
        this.toy.init();
        requestAnimationFrame((t) => this.loop(t));
    }

    loop(timestamp) {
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
