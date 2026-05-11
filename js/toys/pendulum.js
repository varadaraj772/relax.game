class Pendulum {
    constructor(originX, originY, radius, length, index) {
        this.originX = originX; this.originY = originY; this.radius = radius; this.length = length; this.index = index;
        this.angle = 0; this.aVelocity = 0; this.aAcceleration = 0; this.x = 0; this.y = 0;
        this.updatePosition();
    }
    updatePosition() { this.x = this.originX + this.length * Math.sin(this.angle); this.y = this.originY + this.length * Math.cos(this.angle); }
    update(dt, GRAVITY, DAMPING, draggedPendulum) {
        if (this !== draggedPendulum) {
            this.aAcceleration = (-GRAVITY / this.length) * Math.sin(this.angle);
            this.aVelocity += this.aAcceleration * dt; this.aVelocity *= DAMPING; this.angle += this.aVelocity * dt;
        }
        this.updatePosition();
    }
    draw(ctx, isDragged) {
        ctx.beginPath(); ctx.moveTo(this.originX, this.originY); ctx.lineTo(this.x, this.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(this.x, this.y + this.radius * 0.3, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'; ctx.fill();
        ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(this.x - this.radius*0.3, this.y - this.radius*0.3, this.radius*0.1, this.x, this.y, this.radius);
        if (isDragged) {
            grad.addColorStop(0, '#f8fafc'); grad.addColorStop(1, '#94a3b8');
            ctx.shadowBlur = 20; ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
        } else {
            grad.addColorStop(0, '#e2e8f0'); grad.addColorStop(1, '#475569');
            ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        }
        ctx.fillStyle = grad; ctx.fill(); ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.3, this.radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'; ctx.fill();
    }
}

class PendulumToy extends BaseToy {
    constructor() {
        super();
        this.GRAVITY = 0.8;
        this.DAMPING = 0.9999;
        this.RESTITUTION = 0.995;
        this.NUM_BALLS = 5;
        this.SUBSTEPS = 10;
        this.pendulums = [];
        this.isDragging = false;
        this.draggedPendulum = null;
        this._bgGrad = null;
        this._bgW = 0;
        this._bgH = 0;
    }

    init() {
        this.initPendulums();
    }

    initPendulums() {
        this.pendulums = [];
        const radius = Math.min(this.width * 0.05, 35);
        const length = Math.min(this.height * 0.5, 400);
        const totalWidth = (this.NUM_BALLS - 1) * (radius * 2);
        const startX = (this.width - totalWidth) / 2;
        const originY = this.height * 0.2;
        for (let i = 0; i < this.NUM_BALLS; i++) {
            this.pendulums.push(new Pendulum(startX + i * (radius * 2), originY, radius, length, i));
        }
    }

    resize(width, height) {
        super.resize(width, height);
        this._bgGrad = null;
        this.initPendulums();
    }

    update(dt) {
        const subDt = dt / this.SUBSTEPS;
        for (let step = 0; step < this.SUBSTEPS; step++) {
            for (let p of this.pendulums) p.update(subDt, this.GRAVITY, this.DAMPING, this.draggedPendulum);
            for (let i = 0; i < this.pendulums.length - 1; i++) {
                const p1 = this.pendulums[i]; const p2 = this.pendulums[i + 1];
                const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                const minDist = p1.radius + p2.radius;
                if (dist < minDist) {
                    const sepAngle = (minDist - dist) / p1.length;
                    if (p1 !== this.draggedPendulum) p1.angle -= sepAngle * 0.5;
                    if (p2 !== this.draggedPendulum) p2.angle += sepAngle * 0.5;
                    p1.updatePosition(); p2.updatePosition();
                    const relativeV = Math.abs(p1.aVelocity - p2.aVelocity);
                    if (relativeV > 0.0001) {
                        if (p1 !== this.draggedPendulum) p1.aVelocity = p2.aVelocity * this.RESTITUTION;
                        if (p2 !== this.draggedPendulum) p2.aVelocity = p1.aVelocity * this.RESTITUTION;
                        if (relativeV > 0.005) {
                            window.audioManager.playChime(p1.aVelocity > p2.aVelocity ? p1.index : p2.index, relativeV);
                        }
                    }
                }
            }
        }
    }

    draw(ctx) {
        if (!this._bgGrad || this._bgW !== this.width || this._bgH !== this.height) {
            this._bgGrad = ctx.createRadialGradient(this.width / 2, this.height / 2, 0, this.width / 2, this.height / 2, Math.max(this.width, this.height));
            this._bgGrad.addColorStop(0, '#1e293b');
            this._bgGrad.addColorStop(1, '#0f172a');
            this._bgW = this.width;
            this._bgH = this.height;
        }
        ctx.fillStyle = this._bgGrad;
        ctx.fillRect(0, 0, this.width, this.height);
        if (this.pendulums.length > 0) {
            const pFirst = this.pendulums[0]; const pLast = this.pendulums[this.pendulums.length - 1];
            ctx.beginPath(); ctx.moveTo(pFirst.originX - 20, pFirst.originY); ctx.lineTo(pLast.originX + 20, pLast.originY);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            for (let p of this.pendulums) { ctx.beginPath(); ctx.arc(p.originX, p.originY, 4, 0, Math.PI * 2); ctx.fill(); }
        }
        for (let p of this.pendulums) p.draw(ctx, p === this.draggedPendulum);
    }

    getPointerPos(e) {
        if (e.touches && e.touches.length) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        return { x: e.clientX, y: e.clientY };
    }

    handlePointerDown(e) {
        window.audioManager.init();
        const pos = this.getPointerPos(e);
        for (let p of this.pendulums) {
            const hitR = p.radius * (window.innerWidth < 600 ? 2 : 1.5);
            if (Math.hypot(pos.x - p.x, pos.y - p.y) < hitR) {
                this.isDragging = true;
                this.draggedPendulum = p;
                this.draggedPendulum.aVelocity = 0;
                if (e.target && typeof e.target.setPointerCapture === 'function' && e.pointerId != null) {
                    try {
                        e.target.setPointerCapture(e.pointerId);
                    } catch (_) {}
                }
                break;
            }
        }
    }

    handlePointerMove(e) {
        if (!this.isDragging || !this.draggedPendulum) return;
        const pos = this.getPointerPos(e);
        let targetAngle = Math.atan2(pos.x - this.draggedPendulum.originX, pos.y - this.draggedPendulum.originY);
        const maxAngle = Math.PI / 2.2;
        targetAngle = Math.max(-maxAngle, Math.min(maxAngle, targetAngle));
        this.draggedPendulum.angle = targetAngle;
        this.draggedPendulum.updatePosition();
    }

    handlePointerUp() {
        if (this.isDragging && this.draggedPendulum) {
            this.draggedPendulum.aVelocity = 0;
            this.isDragging = false;
            this.draggedPendulum = null;
        }
    }
}
