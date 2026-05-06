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
        if(!ctx) return;
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = '#44403c';
        for(let i=0; i<30000; i++) {
            ctx.fillRect(Math.random()*this.width, Math.random()*this.height, 1.5, 1.5);
        }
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
