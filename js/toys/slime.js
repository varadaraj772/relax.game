class SlimeToy extends BaseToy {
    constructor() {
        super();
        this.slimeVerts = [];
        this.isDragging = false;
        this.currentPointer = null;
    }

    init() {
        this.initSlime();
    }

    initSlime() {
        this.slimeVerts = [];
        let r = Math.min(this.width, this.height) * 0.25;
        let cx = this.width/2, cy = this.height/2;
        for(let i=0; i<40; i++) {
            let a = (i/40)*Math.PI*2;
            this.slimeVerts.push({ ox: cx+Math.cos(a)*r, oy: cy+Math.sin(a)*r, x: cx+Math.cos(a)*r, y: cy+Math.sin(a)*r, vx: 0, vy: 0 });
        }
    }

    resize(width, height) {
        super.resize(width, height);
        this.initSlime();
    }

    update(dt) {
        let k = 0.05; let d = 0.85; let k2 = 0.4;
        let didSquish = false;
        
        const pullR = Math.max(70, Math.min(140, Math.min(this.width, this.height) * 0.18));
        if (this.isDragging && this.currentPointer) {
             let pulled = false;
             this.slimeVerts.forEach(v => {
                 let dx = this.currentPointer.x - v.x; let dy = this.currentPointer.y - v.y; let dist = Math.hypot(dx, dy);
                 if (dist < pullR) { v.vx += dx * 0.05 * dt; v.vy += dy * 0.05 * dt; pulled = true; }
             });
             if(pulled && Math.random() < 0.1) didSquish = true;
        }

        this.slimeVerts.forEach((v, i) => {
            v.vx += (v.ox - v.x) * k * dt; v.vy += (v.oy - v.y) * k * dt;
            let prev = this.slimeVerts[(i-1+40)%40]; let next = this.slimeVerts[(i+1)%40];
            v.vx += (((prev.x + next.x)/2) - v.x) * k2 * dt; v.vy += (((prev.y + next.y)/2) - v.y) * k2 * dt;
            v.vx *= d; v.vy *= d;
        });
        this.slimeVerts.forEach(v => { v.x += v.vx * dt; v.y += v.vy * dt; });
        if(didSquish) window.audioManager.playSquelch(0.2);
    }

    draw(ctx) {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, this.width, this.height);
        ctx.beginPath();
        ctx.moveTo((this.slimeVerts[0].x + this.slimeVerts[39].x)/2, (this.slimeVerts[0].y + this.slimeVerts[39].y)/2);
        for(let i=0; i<40; i++) {
            let next = this.slimeVerts[(i+1)%40];
            let mx = (this.slimeVerts[i].x + next.x)/2; let my = (this.slimeVerts[i].y + next.y)/2;
            ctx.quadraticCurveTo(this.slimeVerts[i].x, this.slimeVerts[i].y, mx, my);
        }
        let cx = this.width/2, cy = this.height/2;
        const grad = ctx.createRadialGradient(cx - 50, cy - 50, 10, cx, cy, 300);
        grad.addColorStop(0, '#2dd4bf');
        grad.addColorStop(1, '#0f766e');
        ctx.fillStyle = grad; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#5eead4'; ctx.stroke();
    }

    handlePointerDown(e) {
        window.audioManager.init();
        this.isDragging = true;
        this.currentPointer = {x: e.clientX, y: e.clientY};
        window.audioManager.playSquelch(0.8);
    }

    handlePointerMove(e) {
        if(this.isDragging) this.currentPointer = {x: e.clientX, y: e.clientY};
    }

    handlePointerUp() {
        if(this.isDragging) window.audioManager.playSquelch(0.5);
        this.isDragging = false;
        this.currentPointer = null;
    }
}
