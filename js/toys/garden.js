class GardenToy extends BaseToy {
    constructor() {
        super();
        this.isRaking = false;
        this.lastRakeX = 0;
        this.lastRakeY = 0;
        this.rakeNoiseNode = null;
        this.rakeGainNode = null;
        this.resetBtn = document.getElementById('reset-garden-btn');
    }

    init() {
        if (this.resetBtn) {
            this.resetBtn.addEventListener('click', () => {
                window.audioManager.init();
                this.initSand(this.ctx);
            });
        }
    }

    // Garden needs the context to persist, so we'll store it
    setContext(ctx) {
        this.ctx = ctx;
        this.initSand(ctx);
    }

    initSand(ctx) {
        if (!ctx) return;
        const w = Math.max(1, Math.floor(this.width));
        const h = Math.max(1, Math.floor(this.height));
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, 0, w, h);
        const area = w * h;
        const specks = Math.min(26000, Math.max(7000, Math.floor(area * 0.042)));
        const maxImagePixels = 2_200_000;
        if (area <= maxImagePixels) {
            const img = ctx.createImageData(w, h);
            const data = img.data;
            const baseR = 41;
            const baseG = 39;
            const baseB = 36;
            for (let n = 0; n < specks; n++) {
                const x = (Math.random() * w) | 0;
                const y = (Math.random() * h) | 0;
                const i = (y * w + x) << 2;
                const v = (Math.random() * 40) | 0;
                data[i] = baseR + v;
                data[i + 1] = baseG + v;
                data[i + 2] = baseB + v;
                data[i + 3] = 255;
            }
            ctx.putImageData(img, 0, 0);
        } else {
            ctx.fillStyle = '#44403c';
            const nRect = Math.min(32000, Math.floor(area * 0.035));
            for (let n = 0; n < nRect; n++) {
                ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
            }
        }
    }

    resize(width, height) {
        super.resize(width, height);
        if (this.ctx) this.initSand(this.ctx);
    }

    manageRakeAudio(speed) {
        const audioCtx = window.audioManager.audioCtx;
        if(!audioCtx) return;
        if(!this.rakeNoiseNode && this.isRaking) {
            this.rakeNoiseNode = audioCtx.createBufferSource();
            this.rakeNoiseNode.buffer = window.audioManager.noiseBuffer || window.audioManager.createNoiseBuffer();
            this.rakeNoiseNode.loop = true;
            const filter = audioCtx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 600; filter.Q.value = 0.5;
            this.rakeGainNode = audioCtx.createGain(); this.rakeGainNode.gain.value = 0;
            this.rakeNoiseNode.connect(filter); filter.connect(this.rakeGainNode); this.rakeGainNode.connect(audioCtx.destination);
            this.rakeNoiseNode.start();
        }
        if(this.rakeGainNode) {
            this.rakeGainNode.gain.setTargetAtTime(this.isRaking ? Math.min(0.8, speed * 0.05) : 0, audioCtx.currentTime, 0.1);
        }
    }

    handlePointerDown(e) {
        window.audioManager.init();
        this.isRaking = true;
        this.lastRakeX = e.clientX;
        this.lastRakeY = e.clientY;
        this.manageRakeAudio(0);
    }

    handlePointerMove(e) {
        if(!this.isRaking || !this.ctx) return;
        let dx = e.clientX - this.lastRakeX; let dy = e.clientY - this.lastRakeY; let dist = Math.hypot(dx, dy);
        if (dist < 2) return;
        
        this.manageRakeAudio(dist);

        let nx = -dy / dist; let ny = dx / dist;
        const spacing = 12; const lines = 5;
        
        this.ctx.lineCap = 'round'; this.ctx.lineJoin = 'round';
        for(let i=0; i<lines; i++) {
            let offset = (i - Math.floor(lines/2)) * spacing;
            this.ctx.beginPath();
            this.ctx.moveTo(this.lastRakeX + nx*offset, this.lastRakeY + ny*offset);
            this.ctx.lineTo(e.clientX + nx*offset, e.clientY + ny*offset);
            this.ctx.lineWidth = 6; this.ctx.strokeStyle = '#1c1917';
            this.ctx.stroke();
            this.ctx.beginPath();
            this.ctx.moveTo(this.lastRakeX + nx*offset - 1, this.lastRakeY + ny*offset - 1);
            this.ctx.lineTo(e.clientX + nx*offset - 1, e.clientY + ny*offset - 1);
            this.ctx.lineWidth = 4; this.ctx.strokeStyle = '#44403c';
            this.ctx.stroke();
        }
        this.lastRakeX = e.clientX; this.lastRakeY = e.clientY;
    }

    handlePointerUp() {
        this.isRaking = false;
        this.manageRakeAudio(0);
    }
}
