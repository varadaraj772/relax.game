class Pendulum {
    constructor(originX, originY, radius, length, index) {
        this.originX = originX;
        this.originY = originY;
        this.radius = radius;
        this.length = length;
        this.index = index;
        this.angle = 0;
        this.previousAngle = 0;
        this.renderAngle = 0;
        this.aVelocity = 0;
        this.aAcceleration = 0;
        this.x = 0;
        this.y = 0;
        this.renderX = 0;
        this.renderY = 0;
        this.lastCollision = 0;
        this.impact = 0;
        this.previousImpact = 0;
        this.renderImpact = 0;
        this.impactSide = 1;
        this.updatePosition();
        this.updateRenderPosition(1);
    }

    updatePosition() {
        this.x = this.originX + this.length * Math.sin(this.angle);
        this.y = this.originY + this.length * Math.cos(this.angle);
    }

    update(dt, gravity, damping, draggedPendulum) {
        if (this !== draggedPendulum) {
            this.aAcceleration = (-gravity / this.length) * Math.sin(this.angle);
            this.aVelocity += this.aAcceleration * dt;
            this.aVelocity *= Math.pow(damping, dt);
            this.angle += this.aVelocity * dt;
            if (Math.abs(this.angle) < 0.00001 && Math.abs(this.aVelocity) < 0.00002) {
                this.angle = 0;
                this.aVelocity = 0;
            }
        }
        this.updatePosition();
    }

    updateRenderPosition(alpha = 1, dragged = false) {
        const amount = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
        this.renderAngle = dragged
            ? this.angle
            : this.previousAngle + (this.angle - this.previousAngle) * amount;
        this.renderX = this.originX + this.length * Math.sin(this.renderAngle);
        this.renderY = this.originY + this.length * Math.cos(this.renderAngle);
        this.renderImpact = this.previousImpact + (this.impact - this.previousImpact) * amount;
    }

    drawStrings(ctx, isDragged) {
        const spread = this.radius * 0.72;
        const topY = this.originY + Math.max(1.5, this.radius * 0.06);
        const bottomY = this.renderY - this.radius * 0.79;
        const bottomSpread = this.radius * 0.2;

        ctx.beginPath();
        ctx.moveTo(this.originX - spread, topY);
        ctx.lineTo(this.renderX - bottomSpread, bottomY);
        ctx.moveTo(this.originX + spread, topY);
        ctx.lineTo(this.renderX + bottomSpread, bottomY);
        ctx.strokeStyle = isDragged
            ? 'rgba(218, 248, 244, 0.82)'
            : 'rgba(190, 207, 219, 0.5)';
        ctx.lineWidth = Math.max(0.65, this.radius * 0.028);
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    drawFallbackSphere(ctx, radius) {
        const grad = ctx.createRadialGradient(
            -radius * 0.34, -radius * 0.4, radius * 0.04,
            0, 0, radius * 1.04
        );
        grad.addColorStop(0, '#f8fbfd');
        grad.addColorStop(0.14, '#dce6ed');
        grad.addColorStop(0.38, '#99aab7');
        grad.addColorStop(0.66, '#526574');
        grad.addColorStop(0.9, '#172633');
        grad.addColorStop(1, '#0e1a24');

        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        if (typeof ctx.clip === 'function') ctx.clip();

        const horizon = ctx.createLinearGradient(0, -radius * 0.35, 0, radius * 0.72);
        horizon.addColorStop(0, 'rgba(8, 18, 28, 0)');
        horizon.addColorStop(0.36, 'rgba(8, 18, 28, 0.05)');
        horizon.addColorStop(0.5, 'rgba(3, 12, 20, 0.48)');
        horizon.addColorStop(0.57, 'rgba(235, 246, 251, 0.24)');
        horizon.addColorStop(0.7, 'rgba(8, 18, 28, 0)');
        ctx.fillStyle = horizon;
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

        ctx.beginPath();
        ctx.ellipse(
            -radius * 0.3, -radius * 0.38,
            radius * 0.27, radius * 0.13,
            -0.55, 0, Math.PI * 2
        );
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, radius * 0.05, radius * 0.8, Math.PI * 0.14, Math.PI * 0.82);
        ctx.strokeStyle = 'rgba(193, 228, 238, 0.3)';
        ctx.lineWidth = Math.max(1, radius * 0.055);
        ctx.stroke();
        ctx.restore();

        const rim = ctx.createLinearGradient(-radius, -radius, radius, radius);
        rim.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        rim.addColorStop(0.42, 'rgba(255, 255, 255, 0.08)');
        rim.addColorStop(1, 'rgba(3, 12, 20, 0.8)');
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.965, 0, Math.PI * 2);
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(0.8, radius * 0.035);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(
            -radius * 0.43, -radius * 0.28,
            radius * 0.075, radius * 0.045,
            -0.5, 0, Math.PI * 2
        );
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fill();
    }

    drawBall(ctx, isDragged, selected, sphereSprite) {
        const impact = Math.max(0, Math.min(1, this.renderImpact || 0));
        const radius = this.radius;

        ctx.save();
        ctx.translate(this.renderX, this.renderY);
        ctx.scale(1 - impact * 0.065, 1 + impact * 0.04);

        if (sphereSprite) {
            const extent = 128 / 56;
            const size = radius * extent;
            ctx.drawImage(sphereSprite, -size / 2, -size / 2, size, size);
        } else {
            this.drawFallbackSphere(ctx, radius);
        }

        if (impact > 0.01) {
            const side = this.impactSide >= 0 ? 1 : -1;
            const start = side > 0 ? -0.68 : Math.PI - 0.68;
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.955, start, start + 1.36);
            ctx.strokeStyle = `rgba(232, 253, 255, ${impact * 0.82})`;
            ctx.lineWidth = 1 + impact * 1.4;
            ctx.lineCap = 'round';
            ctx.stroke();
        }
        ctx.restore();

        if (selected) {
            ctx.beginPath();
            ctx.arc(this.renderX, this.renderY, radius + (isDragged ? 5 : 3.5), 0, Math.PI * 2);
            ctx.strokeStyle = isDragged
                ? 'rgba(158, 244, 232, 0.88)'
                : 'rgba(148, 211, 207, 0.52)';
            ctx.lineWidth = isDragged ? 1.6 : 1;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(this.renderX, this.renderY + radius + 7);
            ctx.lineTo(this.renderX, this.renderY + radius + 10.5);
            ctx.strokeStyle = isDragged
                ? 'rgba(158, 244, 232, 0.72)'
                : 'rgba(148, 211, 207, 0.42)';
            ctx.lineWidth = 1.4;
            ctx.lineCap = 'round';
            ctx.stroke();
        }
    }

    draw(ctx, isDragged, selected = false, sphereSprite = null) {
        this.drawStrings(ctx, isDragged);
        this.drawBall(ctx, isDragged, selected, sphereSprite);
    }
}

function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

class PendulumToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.GRAVITY = 0.8;
        this.DAMPING = 0.9999;
        this.RESTITUTION = 0.992;
        this.NUM_BALLS = 5;
        this.SUBSTEPS = 12;
        this.COLLISION_SLOP = 0.002;
        this.MAX_THROW_SPEED = 0.12;
        this.pendulums = [];
        this.isDragging = false;
        this.draggedPendulum = null;
        this.activePointerId = null;
        this.selectedIndex = this.NUM_BALLS - 1;
        this._bgGrad = null;
        this._bgW = 0;
        this._bgH = 0;
        this._resourceCtx = null;
        this._floorGrad = null;
        this._vignetteGrad = null;
        this._frameGrad = null;
        this._frameDarkGrad = null;
        this._frameSheenGrad = null;
        this._floorY = 0;
        this._sphereSprite = null;
        this._shadowSprite = null;
        this._reflectionSprite = null;
        this._dragSamples = [];
        this._dragDistance = 0;
    }

    init() {
        if (!this.pendulums.length) this.initPendulums();
    }

    initPendulums(previous = []) {
        const radius = Math.max(12, Math.min(this.width * 0.05, 35));
        const length = Math.max(80, Math.min(this.height * 0.5, 400));
        const totalWidth = (this.NUM_BALLS - 1) * radius * 2;
        const startX = (this.width - totalWidth) / 2;
        const originY = this.height * 0.2;
        this.pendulums = [];
        for (let i = 0; i < this.NUM_BALLS; i++) {
            const pendulum = new Pendulum(startX + i * radius * 2, originY, radius, length, i);
            if (previous[i]) {
                pendulum.angle = previous[i].angle;
                pendulum.aVelocity = previous[i].aVelocity;
                pendulum.previousAngle = pendulum.angle;
                pendulum.updatePosition();
                pendulum.updateRenderPosition(1);
            }
            this.pendulums.push(pendulum);
        }
        this.selectedIndex = Math.min(this.selectedIndex, this.NUM_BALLS - 1);
    }

    resize(width, height) {
        const previous = this.pendulums;
        this.cancelDrag();
        super.resize(width, height);
        this._invalidateResources();
        this.initPendulums(previous);
        this.requestDraw();
    }

    update(dt) {
        const step = Math.max(0.01, Math.min(2, Number.isFinite(dt) ? dt : 1));
        const subDt = step / this.SUBSTEPS;
        const impactDecay = Math.exp(-step * 0.72);

        for (const pendulum of this.pendulums) {
            pendulum.previousAngle = pendulum.angle;
            pendulum.previousImpact = pendulum.impact || 0;
        }

        for (let substep = 0; substep < this.SUBSTEPS; substep++) {
            for (const pendulum of this.pendulums) {
                pendulum.update(subDt, this.GRAVITY, this.DAMPING, this.draggedPendulum);
            }

            // Two projection passes remove overlap without adding energy. Velocity
            // impulses are applied only while the contact is actually closing.
            for (let iteration = 0; iteration < 2; iteration++) {
                for (let i = 0; i < this.pendulums.length - 1; i++) {
                    this._solveCollision(this.pendulums[i], this.pendulums[i + 1]);
                }
            }
        }

        for (const pendulum of this.pendulums) {
            pendulum.impact *= impactDecay;
            if (pendulum.impact < 0.001) pendulum.impact = 0;
        }
    }

    _solveCollision(p1, p2) {
        if (!p1 || !p2) return;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const distance = Math.hypot(dx, dy);
        const minimum = p1.radius + p2.radius;
        const slop = Number.isFinite(this.COLLISION_SLOP) ? this.COLLISION_SLOP : 0.002;
        if (distance >= minimum - slop || distance < 0.00001) return;

        const nx = dx / distance;
        const ny = dy / distance;
        const tangent1X = Math.cos(p1.angle) * p1.length;
        const tangent1Y = -Math.sin(p1.angle) * p1.length;
        const tangent2X = Math.cos(p2.angle) * p2.length;
        const tangent2Y = -Math.sin(p2.angle) * p2.length;

        // Gradients of the penetration constraint with respect to each angle.
        const gradient1 = nx * tangent1X + ny * tangent1Y;
        const gradient2 = -(nx * tangent2X + ny * tangent2Y);
        const weight1 = p1 === this.draggedPendulum ? 0 : 1 / (p1.length * p1.length);
        const weight2 = p2 === this.draggedPendulum ? 0 : 1 / (p2.length * p2.length);
        const denominator = gradient1 * gradient1 * weight1 + gradient2 * gradient2 * weight2;
        if (denominator < 0.0000001) return;

        const penetration = Math.max(0, minimum - distance - slop * 0.25);
        const correction = penetration * 0.3 / denominator;
        if (!weight1 && !weight2) return;

        if (weight1) p1.angle -= gradient1 * correction * weight1;
        if (weight2) p2.angle -= gradient2 * correction * weight2;
        p1.updatePosition();
        p2.updatePosition();

        const velocity1X = p1.aVelocity * tangent1X;
        const velocity1Y = p1.aVelocity * tangent1Y;
        const velocity2X = p2.aVelocity * tangent2X;
        const velocity2Y = p2.aVelocity * tangent2Y;
        const closingSpeed = -((velocity2X - velocity1X) * nx + (velocity2Y - velocity1Y) * ny);
        if (closingSpeed <= 0.00001) return;

        const restitution = Math.max(0, Math.min(1, Number.isFinite(this.RESTITUTION) ? this.RESTITUTION : 0.99));
        const impulse = (1 + restitution) * closingSpeed / denominator;
        if (weight1) p1.aVelocity -= gradient1 * impulse * weight1;
        if (weight2) p2.aVelocity -= gradient2 * impulse * weight2;

        const angularImpact = closingSpeed / ((p1.length + p2.length) * 0.5);
        const visualImpact = Math.min(1, 0.22 + angularImpact * 16);
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - Math.max(p1.lastCollision || 0, p2.lastCollision || 0) > 85) {
            p1.impact = Math.max(p1.impact || 0, visualImpact);
            p2.impact = Math.max(p2.impact || 0, visualImpact);
            p1.impactSide = nx >= 0 ? 1 : -1;
            p2.impactSide = -p1.impactSide;
            if (angularImpact > 0.002 && typeof window !== 'undefined' && window.audioManager) {
                const source = Math.abs(p1.aVelocity) >= Math.abs(p2.aVelocity) ? p1 : p2;
                window.audioManager.playChime(source.index, angularImpact);
                window.calmHaptics?.(5);
            }
            p1.lastCollision = now;
            p2.lastCollision = now;
        }
    }

    _invalidateResources() {
        this._bgGrad = null;
        this._floorGrad = null;
        this._vignetteGrad = null;
        this._frameGrad = null;
        this._frameDarkGrad = null;
        this._frameSheenGrad = null;
        this._resourceCtx = null;
        this._floorY = 0;
    }

    _frameMetrics() {
        const first = this.pendulums[0];
        const last = this.pendulums[this.pendulums.length - 1];
        const radius = first ? first.radius : 20;
        const y = first ? first.originY : this.height * 0.2;
        const left = Math.max(8, (first ? first.originX : this.width / 2) - radius * 1.7);
        const right = Math.min(this.width - 8, (last ? last.originX : this.width / 2) + radius * 1.7);
        return {
            left,
            right,
            y,
            radius,
            width: Math.max(1, right - left),
            height: Math.max(5, radius * 0.28)
        };
    }

    _ensureResources(ctx) {
        if (this._bgGrad && this._resourceCtx === ctx &&
            this._bgW === this.width && this._bgH === this.height) return;

        this._bgW = this.width;
        this._bgH = this.height;
        this._resourceCtx = ctx;

        const backgroundRadius = Math.hypot(this.width, this.height) * 0.72;
        this._bgGrad = ctx.createRadialGradient(
            this.width * 0.48, this.height * 0.4, 0,
            this.width * 0.48, this.height * 0.4, backgroundRadius
        );
        this._bgGrad.addColorStop(0, '#293a44');
        this._bgGrad.addColorStop(0.48, '#172833');
        this._bgGrad.addColorStop(1, '#09131b');

        const vignetteRadius = Math.max(this.width, this.height) * 0.74;
        this._vignetteGrad = ctx.createRadialGradient(
            this.width * 0.5, this.height * 0.44, vignetteRadius * 0.2,
            this.width * 0.5, this.height * 0.44, vignetteRadius
        );
        this._vignetteGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        this._vignetteGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0.04)');
        this._vignetteGrad.addColorStop(1, 'rgba(0, 0, 0, 0.42)');

        const first = this.pendulums[0];
        const radius = first ? first.radius : 20;
        const restY = first ? first.originY + first.length : this.height * 0.7;
        this._floorY = Math.min(
            this.height * 0.88,
            Math.max(this.height * 0.68, restY + radius * 1.22)
        );
        this._floorGrad = ctx.createLinearGradient(0, this._floorY, 0, this.height);
        this._floorGrad.addColorStop(0, 'rgba(31, 46, 56, 0.76)');
        this._floorGrad.addColorStop(0.22, 'rgba(18, 30, 39, 0.88)');
        this._floorGrad.addColorStop(1, '#081219');

        const frame = this._frameMetrics();
        const frameTop = frame.y - frame.height * 0.5;
        const frameBottom = frame.y + frame.height * 0.5;
        this._frameGrad = ctx.createLinearGradient(0, frameTop, 0, frameBottom);
        this._frameGrad.addColorStop(0, '#eef4f7');
        this._frameGrad.addColorStop(0.16, '#b8c5ce');
        this._frameGrad.addColorStop(0.48, '#647783');
        this._frameGrad.addColorStop(0.82, '#2b3d49');
        this._frameGrad.addColorStop(1, '#13222c');

        this._frameDarkGrad = ctx.createLinearGradient(0, frameTop - 5, 0, frameBottom);
        this._frameDarkGrad.addColorStop(0, '#526672');
        this._frameDarkGrad.addColorStop(0.5, '#263943');
        this._frameDarkGrad.addColorStop(1, '#0d1a23');

        this._frameSheenGrad = ctx.createLinearGradient(frame.left, frame.y, frame.right, frame.y);
        this._frameSheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        this._frameSheenGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.18)');
        this._frameSheenGrad.addColorStop(0.58, 'rgba(255, 255, 255, 0.03)');
        this._frameSheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }

    _createSprite(size, painter) {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        try {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;
            ctx.scale(size / 128, size / 128);
            painter(ctx);
            return canvas;
        } catch (_) {
            return null;
        }
    }

    _ensureSprites() {
        if (this._sphereSprite) return;

        this._sphereSprite = this._createSprite(256, (ctx) => {
            ctx.beginPath();
            ctx.arc(64, 64, 56, 0, Math.PI * 2);
            if (typeof ctx.clip === 'function') ctx.clip();

            const base = ctx.createRadialGradient(40, 31, 2, 64, 64, 72);
            base.addColorStop(0, '#f8fbfd');
            base.addColorStop(0.14, '#dce6ed');
            base.addColorStop(0.38, '#99aab7');
            base.addColorStop(0.66, '#526574');
            base.addColorStop(0.9, '#172633');
            base.addColorStop(1, '#0e1a24');
            ctx.fillStyle = base;
            ctx.fillRect(0, 0, 128, 128);

            ctx.save();
            ctx.translate(40, 33);
            ctx.rotate(-0.55);
            const softbox = ctx.createLinearGradient(-26, 0, 26, 0);
            softbox.addColorStop(0, 'rgba(255, 255, 255, 0)');
            softbox.addColorStop(0.48, 'rgba(255, 255, 255, 0.52)');
            softbox.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = softbox;
            ctx.beginPath();
            ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            const horizon = ctx.createLinearGradient(0, 39, 0, 91);
            horizon.addColorStop(0, 'rgba(8, 18, 28, 0)');
            horizon.addColorStop(0.34, 'rgba(8, 18, 28, 0.06)');
            horizon.addColorStop(0.5, 'rgba(3, 12, 20, 0.5)');
            horizon.addColorStop(0.57, 'rgba(235, 246, 251, 0.27)');
            horizon.addColorStop(0.7, 'rgba(8, 18, 28, 0)');
            ctx.fillStyle = horizon;
            ctx.fillRect(0, 0, 128, 128);

            ctx.beginPath();
            ctx.arc(64, 69, 47, Math.PI * 0.14, Math.PI * 0.82);
            ctx.strokeStyle = 'rgba(193, 228, 238, 0.32)';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(64, 70, 43, Math.PI * 0.2, Math.PI * 0.76);
            ctx.strokeStyle = 'rgba(232, 249, 252, 0.18)';
            ctx.lineWidth = 1;
            ctx.stroke();

            const rim = ctx.createLinearGradient(20, 15, 105, 111);
            rim.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
            rim.addColorStop(0.4, 'rgba(255, 255, 255, 0.06)');
            rim.addColorStop(0.78, 'rgba(115, 157, 171, 0.22)');
            rim.addColorStop(1, 'rgba(3, 12, 20, 0.82)');
            ctx.beginPath();
            ctx.arc(64, 64, 54.7, 0, Math.PI * 2);
            ctx.strokeStyle = rim;
            ctx.lineWidth = 1.7;
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(40, 30, 11, 5, -0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(31, 42, 2.6, 2.1, -0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
            ctx.fill();
        });

        this._shadowSprite = this._createSprite(128, (ctx) => {
            const shadow = ctx.createRadialGradient(64, 64, 2, 64, 64, 61);
            shadow.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
            shadow.addColorStop(0.32, 'rgba(0, 0, 0, 0.36)');
            shadow.addColorStop(0.68, 'rgba(0, 0, 0, 0.1)');
            shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = shadow;
            ctx.fillRect(0, 0, 128, 128);
        });

        this._reflectionSprite = this._createSprite(256, (ctx) => {
            if (!this._sphereSprite) return;
            ctx.save();
            ctx.translate(64, 30);
            ctx.scale(1, -0.25);
            ctx.drawImage(this._sphereSprite, -64, -64, 128, 128);
            ctx.restore();

            ctx.globalCompositeOperation = 'destination-in';
            const fade = ctx.createLinearGradient(0, 0, 0, 34);
            fade.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
            fade.addColorStop(0.45, 'rgba(255, 255, 255, 0.26)');
            fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = fade;
            ctx.fillRect(0, 0, 128, 128);
        });
    }

    _drawFloorEffects(ctx) {
        const floorY = Math.max(0, Math.min(this.height, this._floorY));
        ctx.fillStyle = this._floorGrad;
        ctx.fillRect(0, floorY, this.width, this.height - floorY);

        ctx.beginPath();
        ctx.moveTo(0, floorY + 0.5);
        ctx.lineTo(this.width, floorY + 0.5);
        ctx.strokeStyle = 'rgba(190, 213, 224, 0.09)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(this.width, floorY);
        ctx.lineTo(this.width, this.height);
        ctx.lineTo(0, this.height);
        ctx.closePath();
        if (typeof ctx.clip === 'function') ctx.clip();

        for (const pendulum of this.pendulums) {
            const radius = pendulum.radius;
            const gap = Math.max(0, floorY - (pendulum.renderY + radius));
            const proximity = Math.max(0, 1 - gap / (radius * 7));
            const spread = Math.min(gap / radius, 6);

            if (this._reflectionSprite) {
                const extent = 128 / 56;
                const size = radius * extent;
                ctx.globalAlpha = 0.17 * proximity;
                ctx.drawImage(
                    this._reflectionSprite,
                    pendulum.renderX - size / 2,
                    floorY + 1,
                    size,
                    size
                );
            }

            if (this._shadowSprite) {
                const shadowWidth = radius * (3.1 + spread * 0.24);
                const shadowHeight = radius * (0.88 + spread * 0.08);
                ctx.globalAlpha = 0.1 + proximity * 0.32;
                ctx.drawImage(
                    this._shadowSprite,
                    pendulum.renderX - shadowWidth / 2,
                    floorY + 1 - shadowHeight / 2,
                    shadowWidth,
                    shadowHeight
                );
            }
        }
        ctx.restore();
    }

    _drawDragGuide(ctx) {
        const pendulum = this.draggedPendulum;
        if (!pendulum) return;

        const maxAngle = Math.PI / 2.2;
        const radius = pendulum.length;
        ctx.save();
        if (typeof ctx.setLineDash === 'function') ctx.setLineDash([2, 7]);
        ctx.beginPath();
        ctx.arc(
            pendulum.originX,
            pendulum.originY,
            radius,
            Math.PI / 2 - maxAngle,
            Math.PI / 2 + maxAngle
        );
        ctx.strokeStyle = 'rgba(158, 244, 232, 0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (typeof ctx.setLineDash === 'function') ctx.setLineDash([]);

        if (Math.abs(pendulum.angle) > 0.01) {
            ctx.beginPath();
            ctx.arc(
                pendulum.originX,
                pendulum.originY,
                radius,
                Math.PI / 2,
                Math.PI / 2 - pendulum.angle,
                pendulum.angle > 0
            );
            ctx.strokeStyle = 'rgba(158, 244, 232, 0.48)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }

        for (const angle of [-maxAngle, maxAngle]) {
            ctx.beginPath();
            ctx.moveTo(
                pendulum.originX + Math.sin(angle) * radius * 0.975,
                pendulum.originY + Math.cos(angle) * radius * 0.975
            );
            ctx.lineTo(
                pendulum.originX + Math.sin(angle) * radius * 1.025,
                pendulum.originY + Math.cos(angle) * radius * 1.025
            );
            ctx.strokeStyle = 'rgba(158, 244, 232, 0.34)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawTrails(ctx) {
        if (this.engine?.paused || this.engine?.reducedMotion) return;

        ctx.save();
        for (const pendulum of this.pendulums) {
            const speed = Math.abs(pendulum.aVelocity);
            if (speed < 0.022 || pendulum === this.draggedPendulum || pendulum.renderImpact > 0.75) continue;

            const strength = Math.min(1, (speed - 0.022) / 0.045);
            for (let ghost = 3; ghost >= 1; ghost--) {
                const pastAngle = pendulum.renderAngle - pendulum.aVelocity * ghost * 0.85;
                const x = pendulum.originX + pendulum.length * Math.sin(pastAngle);
                const y = pendulum.originY + pendulum.length * Math.cos(pastAngle);
                ctx.globalAlpha = strength * (0.018 + (4 - ghost) * 0.018);

                if (this._sphereSprite) {
                    const extent = 128 / 56;
                    const size = pendulum.radius * extent * (1 - ghost * 0.018);
                    ctx.drawImage(this._sphereSprite, x - size / 2, y - size / 2, size, size);
                } else {
                    ctx.beginPath();
                    ctx.arc(x, y, pendulum.radius * (1 - ghost * 0.018), 0, Math.PI * 2);
                    ctx.fillStyle = '#b9d4dc';
                    ctx.fill();
                }
            }
        }
        ctx.restore();
    }

    _drawFrame(ctx) {
        const frame = this._frameMetrics();
        const { left, right, y, radius, width, height } = frame;
        const depth = Math.max(3, radius * 0.16);
        const cap = Math.min(width * 0.08, radius * 0.42);

        if (this._shadowSprite) {
            ctx.globalAlpha = 0.28;
            ctx.drawImage(
                this._shadowSprite,
                left - radius * 0.3,
                y - height,
                width + radius * 0.6,
                height * 3.8
            );
            ctx.globalAlpha = 1;
        }

        roundedRectPath(
            ctx,
            left + depth * 0.35,
            y - height * 0.48 - depth,
            width - depth * 0.7,
            height * 0.72,
            height * 0.3
        );
        ctx.fillStyle = this._frameDarkGrad;
        ctx.fill();

        roundedRectPath(ctx, left, y - height * 0.36, width, height, height * 0.34);
        ctx.fillStyle = this._frameGrad;
        ctx.fill();

        roundedRectPath(ctx, left, y - height * 0.36, width, height, height * 0.34);
        ctx.fillStyle = this._frameSheenGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(left + cap, y - height * 0.2);
        ctx.lineTo(right - cap, y - height * 0.2);
        ctx.strokeStyle = 'rgba(246, 252, 255, 0.48)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        for (let i = 1; i < 5; i++) {
            const lineY = y - height * 0.22 + (height * 0.48 * i) / 5;
            ctx.beginPath();
            ctx.moveTo(left + cap, lineY);
            ctx.lineTo(right - cap, lineY);
            ctx.strokeStyle = i % 2
                ? 'rgba(4, 15, 23, 0.13)'
                : 'rgba(255, 255, 255, 0.1)';
            ctx.lineWidth = 0.45;
            ctx.stroke();
        }

        for (const pendulum of this.pendulums) {
            for (const side of [-1, 1]) {
                const x = pendulum.originX + side * radius * 0.72;
                ctx.beginPath();
                ctx.arc(x, y, Math.max(1.3, radius * 0.075), 0, Math.PI * 2);
                ctx.fillStyle = '#263944';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(x - 0.45, y - 0.55, Math.max(0.45, radius * 0.026), 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(241, 249, 252, 0.72)';
                ctx.fill();
            }
        }
    }

    draw(ctx) {
        this._ensureResources(ctx);
        this._ensureSprites();
        const alpha = Number.isFinite(this.frameAlpha) ? this.frameAlpha : 1;
        for (const pendulum of this.pendulums) {
            pendulum.updateRenderPosition(alpha, pendulum === this.draggedPendulum);
        }

        ctx.save();
        ctx.fillStyle = this._bgGrad;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = this._vignetteGrad;
        ctx.fillRect(0, 0, this.width, this.height);
        this._drawFloorEffects(ctx);
        this._drawDragGuide(ctx);
        this._drawTrails(ctx);

        for (const pendulum of this.pendulums) {
            pendulum.drawStrings(ctx, pendulum === this.draggedPendulum);
        }
        this._drawFrame(ctx);

        for (let i = 0; i < this.pendulums.length; i++) {
            const pendulum = this.pendulums[i];
            pendulum.drawBall(
                ctx,
                pendulum === this.draggedPendulum,
                i === this.selectedIndex,
                this._sphereSprite
            );
        }
        ctx.restore();
    }

    _now() {
        return typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
    }

    _recordDragSample(angle, now) {
        const samples = this._dragSamples;
        const time = samples.length ? Math.max(now, samples[samples.length - 1].time + 1) : now;
        samples.push({ time, angle });
        while (samples.length > 12 || (samples.length > 2 && time - samples[0].time > 140)) {
            samples.shift();
        }
    }

    _throwVelocity(pendulum) {
        const samples = this._dragSamples;
        const now = this._now();
        if (!pendulum || samples.length < 2 || this._dragDistance < 0.015) return 0;

        const last = samples[samples.length - 1];
        if (now - last.time > 100) return 0;

        let firstIndex = 0;
        while (firstIndex < samples.length - 2 && last.time - samples[firstIndex].time > 120) {
            firstIndex++;
        }
        const first = samples[firstIndex];

        const span = last.time - first.time;
        if (span <= 0) return 0;
        let velocity = (last.angle - first.angle) / (span / (1000 / 60));

        if (samples.length > 2) {
            const previous = samples[samples.length - 2];
            const tailSpan = last.time - previous.time;
            if (tailSpan > 0) {
                const tailVelocity = (last.angle - previous.angle) / (tailSpan / (1000 / 60));
                velocity = velocity * 0.65 + tailVelocity * 0.35;
            }
        }

        const energyLimit = Math.sqrt((2 * this.GRAVITY) / pendulum.length) * 0.92;
        const maxSpeed = Math.min(this.MAX_THROW_SPEED, energyLimit);
        return Math.max(-maxSpeed, Math.min(maxSpeed, velocity));
    }

    handlePointerDown(e) {
        window.audioManager.init();
        if (this.activePointerId !== null) return;
        const hitRadius = Math.max(...this.pendulums.map((p) => p.radius)) * (this.width < 600 ? 2 : 1.5);
        const draggable = [0, this.pendulums.length - 1];
        for (const i of draggable) {
            const pendulum = this.pendulums[i];
            if (Math.hypot(e.x - pendulum.renderX, e.y - pendulum.renderY) < hitRadius) {
                const now = this._now();
                this.activePointerId = e.pointerId;
                this.selectedIndex = i;
                this.isDragging = true;
                this.draggedPendulum = pendulum;
                this._dragSamples = [{ time: now, angle: pendulum.angle }];
                this._dragDistance = 0;
                pendulum.aVelocity = 0;
                pendulum.impact = 0;
                pendulum.previousAngle = pendulum.angle;
                pendulum.previousImpact = 0;
                pendulum.updateRenderPosition(1, true);
                if (this.engine?.paused) this.requestDraw();
                return;
            }
        }
    }

    handlePointerMove(e) {
        if (!this.isDragging || !this.draggedPendulum || e.pointerId !== this.activePointerId) return;
        const pendulum = this.draggedPendulum;
        // Do not let atan2 jump across the pivot when dragging above it.
        if (e.y <= pendulum.originY + pendulum.radius * 0.25) return;
        let targetAngle = Math.atan2(e.x - pendulum.originX, e.y - pendulum.originY);
        targetAngle += Math.round((pendulum.angle - targetAngle) / (Math.PI * 2)) * Math.PI * 2;
        const maxAngle = Math.PI / 2.2;
        let nextAngle = Math.max(-maxAngle, Math.min(maxAngle, targetAngle));
        if (pendulum.index === 0) nextAngle = Math.min(0, nextAngle);
        if (pendulum.index === this.NUM_BALLS - 1) nextAngle = Math.max(0, nextAngle);
        this._dragDistance += Math.abs(nextAngle - pendulum.angle);
        pendulum.angle = nextAngle;
        pendulum.previousAngle = nextAngle;
        pendulum.aVelocity = 0;
        pendulum.updatePosition();
        pendulum.updateRenderPosition(1, true);
        this._recordDragSample(pendulum.angle, this._now());
        if (this.engine?.paused) this.requestDraw();
    }

    handlePointerUp(e) {
        if (this.activePointerId !== null && e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        const event = e?.originalEvent || e;
        const interrupted = event?.type === 'pointercancel' || event?.type === 'lostpointercapture';
        this._endDrag(!interrupted);
        if (this.engine?.paused) this.requestDraw();
    }

    handleInterrupt() {
        this.cancelDrag();
    }

    _endDrag(applyThrow) {
        const pendulum = this.draggedPendulum;
        if (pendulum) {
            pendulum.aVelocity = applyThrow ? this._throwVelocity(pendulum) : 0;
        }
        this.isDragging = false;
        this.draggedPendulum = null;
        this.activePointerId = null;
        this._dragSamples = [];
        this._dragDistance = 0;
    }

    cancelDrag() {
        this._endDrag(false);
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e)) return;
        if (e.key === ' ') {
            e.preventDefault();
            this.selectedIndex = this.selectedIndex === 0 ? this.NUM_BALLS - 1 : 0;
            this.requestDraw();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            window.audioManager.init();
            this.selectedIndex = e.key === 'ArrowLeft' ? 0 : this.NUM_BALLS - 1;
            const pendulum = this.pendulums[this.selectedIndex];
            if (!pendulum) return;
            pendulum.angle = e.key === 'ArrowLeft' ? -0.45 : 0.45;
            pendulum.previousAngle = pendulum.angle;
            pendulum.aVelocity = 0;
            pendulum.impact = 0;
            pendulum.previousImpact = 0;
            pendulum.updatePosition();
            pendulum.updateRenderPosition(1);
            this.requestDraw();
        } else if (e.key === 'Home') {
            e.preventDefault();
            this.cancelDrag();
            for (const pendulum of this.pendulums) {
                pendulum.angle = 0;
                pendulum.previousAngle = 0;
                pendulum.aVelocity = 0;
                pendulum.impact = 0;
                pendulum.previousImpact = 0;
                pendulum.updatePosition();
                pendulum.updateRenderPosition(1);
            }
            this.requestDraw();
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Pendulum, PendulumToy };
}
