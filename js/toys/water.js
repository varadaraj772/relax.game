class WaterToy extends BaseToy {
    constructor() {
        super();
        this.ripples = [];
        this.koiFish = [];
        this.lastRippleTime = 0;
        this._bgGrad = null;
        this._bgW = 0;
        this._bgH = 0;
        this._placeKoi(this.width || window.innerWidth, this.height || window.innerHeight);
    }

    _placeKoi(w, h) {
        const pad = 80;
        const ww = Math.max(pad * 2, w);
        const hh = Math.max(pad * 2, h);
        const rel = [
            { x: 0.12, y: 0.18, tx: 0.45, ty: 0.28, speed: 0.3, color: 'rgba(249, 115, 22, 0.3)', r: 0.055 },
            { x: 0.55, y: 0.42, tx: 0.18, ty: 0.72, speed: 0.25, color: 'rgba(234, 179, 8, 0.3)', r: 0.048 },
            { x: 0.72, y: 0.22, tx: 0.32, ty: 0.16, speed: 0.35, color: 'rgba(226, 232, 240, 0.25)', r: 0.062 }
        ];
        this.koiFish = rel.map((d) => ({
            x: d.x * ww,
            y: d.y * hh,
            tx: d.tx * ww,
            ty: d.ty * hh,
            speed: d.speed,
            color: d.color,
            r: Math.min(50, Math.max(22, d.r * Math.min(ww, hh))),
            angle: 0
        }));
    }

    resize(width, height) {
        super.resize(width, height);
        this._bgGrad = null;
        if (!this.koiFish.length) {
            this._placeKoi(width, height);
            return;
        }
        for (const k of this.koiFish) {
            k.x = Math.min(Math.max(k.x, 40), width - 40);
            k.y = Math.min(Math.max(k.y, 40), height - 40);
            k.tx = Math.min(Math.max(k.tx, 40), width - 40);
            k.ty = Math.min(Math.max(k.ty, 40), height - 40);
        }
    }

    update(dt) {
        // Update ripples
        for(let i=this.ripples.length-1; i>=0; i--) {
            let r = this.ripples[i]; 
            r.speed *= Math.pow(0.98, dt);
            r.radius += r.speed * dt; 
            r.alpha -= 0.005 * dt;
            if(r.alpha <= 0) this.ripples.splice(i, 1);
        }

        // Update Koi Fish
        for (let k of this.koiFish) {
            let dx = k.tx - k.x; let dy = k.ty - k.y;
            if (Math.hypot(dx, dy) < 50) {
                k.tx = Math.random() * this.width; 
                k.ty = Math.random() * this.height;
            }
            let targetAngle = Math.atan2(dy, dx);
            let diff = targetAngle - k.angle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            
            k.angle += diff * 0.02 * dt;
            k.x += Math.cos(k.angle) * k.speed * dt;
            k.y += Math.sin(k.angle) * k.speed * dt;
            
            if (Math.random() < 0.003 * dt) {
                this.ripples.push({x: k.x, y: k.y, radius: 10, alpha: 0.3, speed: 1.5});
            }
        }
    }

    draw(ctx) {
        if (!this._bgGrad || this._bgW !== this.width || this._bgH !== this.height) {
            const cx = this.width / 2;
            const cy = this.height / 2;
            const rr = Math.max(this.width, this.height);
            this._bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
            this._bgGrad.addColorStop(0, '#0f172a');
            this._bgGrad.addColorStop(1, '#020617');
            this._bgW = this.width;
            this._bgH = this.height;
        }
        ctx.fillStyle = this._bgGrad;
        ctx.fillRect(0, 0, this.width, this.height);

        for (let k of this.koiFish) {
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.rotate(k.angle);
            ctx.beginPath();
            ctx.ellipse(0, 0, k.r, k.r*0.4, 0, 0, Math.PI*2);
            ctx.fillStyle = k.color;
            ctx.shadowColor = k.color;
            ctx.shadowBlur = 30;
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-k.r + 5, 0);
            ctx.lineTo(-k.r - 20, -15);
            ctx.lineTo(-k.r - 20, 15);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        for(let r of this.ripples) {
            ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, Math.PI*2);
            ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha * 0.4})`;
            ctx.lineWidth = 2 + (1-r.alpha)*2;
            ctx.stroke();
            if (r.radius > 6) {
                ctx.beginPath(); ctx.arc(r.x, r.y, r.radius - 4, 0, Math.PI*2);
                ctx.strokeStyle = `rgba(0, 0, 0, ${r.alpha * 0.5})`;
                ctx.lineWidth = 3;
                ctx.stroke();
            }
            if (r.radius > 25) {
                ctx.beginPath(); ctx.arc(r.x, r.y, r.radius - 18, 0, Math.PI*2);
                ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha * 0.15})`;
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }
    }

    addRipple(e, force) {
        window.audioManager.init();
        const now = performance.now();
        if (now - this.lastRippleTime < 100 && !force) return;
        this.lastRippleTime = now;
        this.ripples.push({x: e.clientX, y: e.clientY, radius: 0, alpha: 1, speed: 3.5});
        if (force) window.audioManager.playWaterDrop(0.8); else window.audioManager.playWaterDrop(0.2);
    }

    handlePointerDown(e) {
        this.addRipple(e, true);
    }

    handlePointerMove(e) {
        if(e.buttons > 0) this.addRipple(e, false);
    }
}
