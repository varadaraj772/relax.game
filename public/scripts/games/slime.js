const SLIME_VERTEX_COUNT = 40;
const ARROW_DIRECTIONS = Object.freeze({
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
});

class SlimeToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.slimeVerts = [];
        this.isDragging = false;
        this.currentPointer = null;
        this.currentPointerId = null;
        this.keyboardRaking = false;
        this.keyboardPointer = null;
        this.lastSquelchTime = 0;

        this.time = 0;
        this.bubbles = [];
        this.ripples = [];
        this.squishPulse = 0;
        this.strain = 0;
        this._pointerSpeed = 0;
        this._lastRippleTime = -100;
        this._seed = 0x51a7c0de;
        this._forceX = new Float32Array(SLIME_VERTEX_COUNT);
        this._forceY = new Float32Array(SLIME_VERTEX_COUNT);
        this._restArea = 1;
        this._restEdgeLength = 1;
        this._restRadius = 1;
        this._restCx = 0;
        this._restCy = 0;

        this._resourcesAttempted = false;
        this._backgroundAttempted = false;
        this._backgroundWidth = 0;
        this._backgroundHeight = 0;
        this._backgroundCanvas = null;
        this._shadowSprite = null;
        this._glowSprite = null;
        this._highlightSprite = null;
        this._bubbleSprite = null;
    }

    init() {
        if (!this.slimeVerts.length) this.initSlime();
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    initSlime() {
        this.slimeVerts = [];
        const radius = Math.max(50, Math.min(this.width, this.height) * 0.25);
        const cx = this.width / 2;
        const cy = this.height / 2;
        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const angle = (i / SLIME_VERTEX_COUNT) * Math.PI * 2;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + Math.sin(angle) * radius;
            this.slimeVerts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0 });
        }
        this._seed = 0x51a7c0de;
        this._measureRestShape();
        this._seedBubbles();
    }

    _measureRestShape() {
        if (!this.slimeVerts.length) return;
        let cx = 0;
        let cy = 0;
        for (const vertex of this.slimeVerts) {
            cx += vertex.ox;
            cy += vertex.oy;
        }
        cx /= SLIME_VERTEX_COUNT;
        cy /= SLIME_VERTEX_COUNT;
        this._restCx = cx;
        this._restCy = cy;
        this._restArea = Math.abs(this._polygonArea(false));

        let edgeLength = 0;
        let radius = 0;
        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const vertex = this.slimeVerts[i];
            const next = this.slimeVerts[(i + 1) % SLIME_VERTEX_COUNT];
            edgeLength += Math.hypot(next.ox - vertex.ox, next.oy - vertex.oy);
            radius += Math.hypot(vertex.ox - cx, vertex.oy - cy);
        }
        this._restEdgeLength = edgeLength / SLIME_VERTEX_COUNT;
        this._restRadius = radius / SLIME_VERTEX_COUNT;
    }

    _seedBubbles() {
        this.bubbles = [];
        const count = 9;
        for (let i = 0; i < count; i++) {
            const angle = i * 2.399963 + this._random() * 0.45;
            const distance = this._restRadius * (0.16 + this._random() * 0.43);
            const x = this._restCx + Math.cos(angle) * distance;
            const y = this._restCy + Math.sin(angle) * distance * 0.86;
            this.bubbles.push({
                x,
                y,
                homeX: x,
                homeY: y,
                vx: (this._random() - 0.5) * 0.025,
                vy: -0.008 - this._random() * 0.018,
                radius: this._restRadius * (0.014 + this._random() * 0.022),
                phase: this._random() * Math.PI * 2,
                alpha: 0.3 + this._random() * 0.32
            });
        }
    }

    resize(width, height) {
        const oldWidth = this.width > 0 ? this.width : width;
        const oldHeight = this.height > 0 ? this.height : height;
        this.cancelDrag(false);
        super.resize(width, height);
        if (!this.slimeVerts.length) {
            this.initSlime();
            return;
        }

        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        const sizeScale = Math.min(sx, sy);
        for (const vertex of this.slimeVerts) {
            vertex.x *= sx;
            vertex.y *= sy;
            vertex.ox *= sx;
            vertex.oy *= sy;
            vertex.vx *= sx;
            vertex.vy *= sy;
        }
        for (const bubble of this.bubbles) {
            bubble.x *= sx;
            bubble.y *= sy;
            bubble.homeX *= sx;
            bubble.homeY *= sy;
            bubble.vx *= sx;
            bubble.vy *= sy;
            bubble.radius *= sizeScale;
        }
        for (const ripple of this.ripples) {
            ripple.x *= sx;
            ripple.y *= sy;
            ripple.radius *= sizeScale;
        }

        this._measureRestShape();
        this.keyboardPointer = null;
        this._backgroundCanvas = null;
        this._backgroundAttempted = false;
        this._backgroundWidth = 0;
        this._backgroundHeight = 0;
        this.requestDraw();
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 2)) : 1;
        if (!step || !this.slimeVerts.length) return;

        this.time += step;
        this.squishPulse *= Math.pow(0.9, step);
        this._pointerSpeed *= Math.pow(0.86, step);
        const pointer = this.currentPointer || this.keyboardPointer;
        const pulling = (this.isDragging || this.keyboardRaking) && pointer;
        const pullRadius = Math.max(70, Math.min(140, Math.min(this.width, this.height) * 0.18));
        const damping = Math.pow(0.945, step);
        const restSpring = 0.024;
        const smoothSpring = 0.13;
        const longRangeSpring = 0.024;
        const pullSpring = 0.043;

        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const vertex = this.slimeVerts[i];
            const previous = this.slimeVerts[(i - 1 + SLIME_VERTEX_COUNT) % SLIME_VERTEX_COUNT];
            const next = this.slimeVerts[(i + 1) % SLIME_VERTEX_COUNT];
            const previous2 = this.slimeVerts[(i - 2 + SLIME_VERTEX_COUNT) % SLIME_VERTEX_COUNT];
            const next2 = this.slimeVerts[(i + 2) % SLIME_VERTEX_COUNT];

            let fx = (vertex.ox - vertex.x) * restSpring;
            let fy = (vertex.oy - vertex.y) * restSpring;
            fx += ((previous.x + next.x) * 0.5 - vertex.x) * smoothSpring;
            fy += ((previous.y + next.y) * 0.5 - vertex.y) * smoothSpring;
            fx += ((previous2.x + next2.x) * 0.5 - vertex.x) * longRangeSpring;
            fy += ((previous2.y + next2.y) * 0.5 - vertex.y) * longRangeSpring;

            if (pulling) {
                const dx = pointer.x - vertex.x;
                const dy = pointer.y - vertex.y;
                const distance = Math.hypot(dx, dy);
                const restDistance = Math.hypot(pointer.x - vertex.ox, pointer.y - vertex.oy);
                const reach = Math.min(distance, restDistance + this._restRadius * 0.2);
                if (reach < pullRadius) {
                    const influence = 1 - reach / pullRadius;
                    const softInfluence = influence * influence * (3 - 2 * influence);
                    fx += dx * pullSpring * softInfluence;
                    fy += dy * pullSpring * softInfluence;
                }
            }

            this._forceX[i] = fx;
            this._forceY[i] = fy;
        }

        const maxSpeed = Math.max(12, Math.min(this.width, this.height) * 0.105);
        const maxSpeedSquared = maxSpeed * maxSpeed;
        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const vertex = this.slimeVerts[i];
            vertex.vx = (vertex.vx + this._forceX[i] * step) * damping;
            vertex.vy = (vertex.vy + this._forceY[i] * step) * damping;
            const speedSquared = vertex.vx * vertex.vx + vertex.vy * vertex.vy;
            if (speedSquared > maxSpeedSquared) {
                const scale = maxSpeed / Math.sqrt(speedSquared);
                vertex.vx *= scale;
                vertex.vy *= scale;
            }
            vertex.x += vertex.vx * step;
            vertex.y += vertex.vy * step;
        }

        this._stabilizeBlob(step);
        const metrics = this._getMetrics();
        this._updateBubbles(step, metrics);
        this._updateRipples(step);

        let displacement = 0;
        for (const vertex of this.slimeVerts) {
            displacement += Math.hypot(vertex.x - vertex.ox, vertex.y - vertex.oy);
        }
        const targetStrain = displacement / SLIME_VERTEX_COUNT / Math.max(1, this._restRadius);
        this.strain += (targetStrain - this.strain) * Math.min(1, 0.12 * step);

        if (pulling && this.strain > 0.055 && this._pointerSpeed > 0.35) {
            const now = this._now();
            if (now - this.lastSquelchTime > 180) {
                const volume = 0.09 + Math.min(0.15, this.strain * 0.3 + this._pointerSpeed * 0.0015);
                const variation = this._clamp(
                    0.15 + this.strain * 0.55 + (pointer.y / Math.max(1, this.height)) * 0.18,
                    0, 1
                );
                this._playSquelch(volume, variation);
            }
        }
    }

    _stabilizeBlob(step) {
        let area = this._polygonArea(true);
        if (Math.abs(area) > this._restArea * 0.15 && this._restArea > 0) {
            let cx = 0;
            let cy = 0;
            for (const vertex of this.slimeVerts) {
                cx += vertex.x;
                cy += vertex.y;
            }
            cx /= SLIME_VERTEX_COUNT;
            cy /= SLIME_VERTEX_COUNT;
            const ratio = Math.sqrt(this._restArea / Math.abs(area));
            const correction = 1 + (ratio - 1) * Math.min(0.12, 0.045 * step);
            for (const vertex of this.slimeVerts) {
                vertex.x = cx + (vertex.x - cx) * correction;
                vertex.y = cy + (vertex.y - cy) * correction;
                vertex.vx *= correction;
                vertex.vy *= correction;
            }
        } else if (area < this._restArea * 0.2) {
            // A nearly collapsed mesh recovers gently instead of folding through itself.
            for (const vertex of this.slimeVerts) {
                vertex.x += (vertex.ox - vertex.x) * 0.08 * step;
                vertex.y += (vertex.oy - vertex.y) * 0.08 * step;
                vertex.vx *= 0.88;
                vertex.vy *= 0.88;
            }
        }

        const maxEdge = this._restEdgeLength * 3.25;
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
                const a = this.slimeVerts[i];
                const b = this.slimeVerts[(i + 1) % SLIME_VERTEX_COUNT];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const length = Math.hypot(dx, dy);
                if (length <= maxEdge || length < 0.0001) continue;
                const nx = dx / length;
                const ny = dy / length;
                const correction = (length - maxEdge) / length * 0.28;
                a.x += dx * correction;
                a.y += dy * correction;
                b.x -= dx * correction;
                b.y -= dy * correction;
                const separatingSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
                if (separatingSpeed > 0) {
                    const impulse = separatingSpeed * 0.18;
                    a.vx += nx * impulse;
                    a.vy += ny * impulse;
                    b.vx -= nx * impulse;
                    b.vy -= ny * impulse;
                }
            }
        }

        const maxOffset = Math.min(this.width, this.height) * 0.62 + this._restRadius * 0.35;
        const margin = Math.max(4, this._restRadius * 0.055);
        for (const vertex of this.slimeVerts) {
            if (!Number.isFinite(vertex.x) || !Number.isFinite(vertex.y) ||
                !Number.isFinite(vertex.vx) || !Number.isFinite(vertex.vy)) {
                vertex.x = vertex.ox;
                vertex.y = vertex.oy;
                vertex.vx = 0;
                vertex.vy = 0;
                continue;
            }

            const dx = vertex.x - vertex.ox;
            const dy = vertex.y - vertex.oy;
            const distance = Math.hypot(dx, dy);
            if (distance > maxOffset) {
                const nx = dx / distance;
                const ny = dy / distance;
                vertex.x = vertex.ox + nx * maxOffset;
                vertex.y = vertex.oy + ny * maxOffset;
                const outwardSpeed = vertex.vx * nx + vertex.vy * ny;
                if (outwardSpeed > 0) {
                    vertex.vx -= nx * outwardSpeed * 1.12;
                    vertex.vy -= ny * outwardSpeed * 1.12;
                }
            }

            if (vertex.x < margin) {
                vertex.x = margin;
                vertex.vx = Math.abs(vertex.vx) * 0.12;
            } else if (vertex.x > this.width - margin) {
                vertex.x = this.width - margin;
                vertex.vx = -Math.abs(vertex.vx) * 0.12;
            }
            if (vertex.y < margin) {
                vertex.y = margin;
                vertex.vy = Math.abs(vertex.vy) * 0.12;
            } else if (vertex.y > this.height - margin) {
                vertex.y = this.height - margin;
                vertex.vy = -Math.abs(vertex.vy) * 0.12;
            }
        }
    }

    _updateBubbles(step, metrics) {
        const driftScale = Math.max(8, this._restRadius * 0.035);
        for (const bubble of this.bubbles) {
            const phase = this.time * 0.012 + bubble.phase;
            const targetX = bubble.homeX + (metrics.cx - this._restCx) * 0.65 + Math.sin(phase) * driftScale;
            const targetY = bubble.homeY + (metrics.cy - this._restCy) * 0.65 + Math.cos(phase * 0.83) * driftScale * 0.7;
            bubble.vx += (targetX - bubble.x) * 0.0018 * step;
            bubble.vy += (targetY - bubble.y) * 0.0015 * step;
            bubble.vx *= Math.pow(0.992, step);
            bubble.vy *= Math.pow(0.992, step);
            bubble.x += bubble.vx * step;
            bubble.y += bubble.vy * step;

            const dx = bubble.x - metrics.cx;
            const dy = bubble.y - metrics.cy;
            const distance = Math.hypot(dx, dy);
            const limit = Math.max(10, metrics.radius * 0.7);
            if (distance > limit) {
                const nx = dx / distance;
                const ny = dy / distance;
                bubble.x = metrics.cx + nx * limit;
                bubble.y = metrics.cy + ny * limit;
                const outwardSpeed = bubble.vx * nx + bubble.vy * ny;
                if (outwardSpeed > 0) {
                    bubble.vx -= nx * outwardSpeed * 1.4;
                    bubble.vy -= ny * outwardSpeed * 1.4;
                }
            }
        }
    }

    _emitRipple(x, y, strength = 1) {
        const scale = Math.max(0.65, Math.min(1.4, this._restRadius / 180));
        this.ripples.push({
            x,
            y,
            age: 0,
            life: 42 + strength * 12,
            radius: 5 * scale,
            strength,
            scale
        });
        if (this.ripples.length > 8) this.ripples.shift();
        this._lastRippleTime = this.time;

        const reach = Math.max(70, Math.min(140, Math.min(this.width, this.height) * 0.18)) * 1.15;
        for (const vertex of this.slimeVerts) {
            const dx = vertex.x - x;
            const dy = vertex.y - y;
            const distance = Math.hypot(dx, dy);
            if (distance >= reach || distance < 0.001) continue;
            const influence = 1 - distance / reach;
            const impulse = influence * influence * 0.2 * strength;
            vertex.vx += dx / distance * impulse;
            vertex.vy += dy / distance * impulse;
        }
    }

    _updateRipples(step) {
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const ripple = this.ripples[i];
            ripple.age += step;
            ripple.radius += 1.55 * ripple.scale * step;
            if (ripple.age >= ripple.life) this.ripples.splice(i, 1);
        }
    }

    _polygonArea(current = true) {
        let area = 0;
        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const a = this.slimeVerts[i];
            const b = this.slimeVerts[(i + 1) % SLIME_VERTEX_COUNT];
            const ax = current ? a.x : a.ox;
            const ay = current ? a.y : a.oy;
            const bx = current ? b.x : b.ox;
            const by = current ? b.y : b.oy;
            area += ax * by - bx * ay;
        }
        return area * 0.5;
    }

    _getMetrics() {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let cx = 0;
        let cy = 0;
        for (const vertex of this.slimeVerts) {
            minX = Math.min(minX, vertex.x);
            minY = Math.min(minY, vertex.y);
            maxX = Math.max(maxX, vertex.x);
            maxY = Math.max(maxY, vertex.y);
            cx += vertex.x;
            cy += vertex.y;
        }
        cx /= SLIME_VERTEX_COUNT;
        cy /= SLIME_VERTEX_COUNT;
        let radius = 0;
        for (const vertex of this.slimeVerts) {
            radius += Math.hypot(vertex.x - cx, vertex.y - cy);
        }
        radius = Math.max(12, radius / SLIME_VERTEX_COUNT);
        return {
            cx,
            cy,
            minX,
            minY,
            maxX,
            maxY,
            width: maxX - minX,
            height: maxY - minY,
            radius,
            lightX: cx - radius * 0.42,
            lightY: cy - radius * 0.48
        };
    }

    _boundaryPoint(index) {
        const firstIndex = Math.floor(index);
        const amount = index - firstIndex;
        const first = this.slimeVerts[(firstIndex + SLIME_VERTEX_COUNT) % SLIME_VERTEX_COUNT];
        const second = this.slimeVerts[(firstIndex + 1 + SLIME_VERTEX_COUNT) % SLIME_VERTEX_COUNT];
        return {
            x: first.x + (second.x - first.x) * amount,
            y: first.y + (second.y - first.y) * amount
        };
    }

    _traceBlob(ctx) {
        const first = this.slimeVerts[0];
        const last = this.slimeVerts[SLIME_VERTEX_COUNT - 1];
        ctx.beginPath();
        ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
        for (let i = 0; i < SLIME_VERTEX_COUNT; i++) {
            const vertex = this.slimeVerts[i];
            const next = this.slimeVerts[(i + 1) % SLIME_VERTEX_COUNT];
            ctx.quadraticCurveTo(
                vertex.x,
                vertex.y,
                (vertex.x + next.x) * 0.5,
                (vertex.y + next.y) * 0.5
            );
        }
        ctx.closePath();
    }

    _createLayer(width, height, alpha = true) {
        width = Math.max(1, Math.round(width));
        height = Math.max(1, Math.round(height));
        let layer = null;
        if (typeof OffscreenCanvas === 'function') {
            layer = new OffscreenCanvas(width, height);
        } else if (typeof document !== 'undefined' && document.createElement) {
            layer = document.createElement('canvas');
            layer.width = width;
            layer.height = height;
        }
        if (!layer) return null;
        try {
            return layer.getContext('2d', { alpha });
        } catch (_) {
            return null;
        }
    }

    _ensureResources() {
        if (this._resourcesAttempted) return;
        this._resourcesAttempted = true;
        this._shadowSprite = this._buildShadowSprite();
        this._glowSprite = this._buildGlowSprite();
        this._highlightSprite = this._buildHighlightSprite();
        this._bubbleSprite = this._buildBubbleSprite();
    }

    _buildShadowSprite() {
        const ctx = this._createLayer(128, 128);
        if (!ctx) return null;
        const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        gradient.addColorStop(0, 'rgba(0, 5, 9, 0.64)');
        gradient.addColorStop(0.38, 'rgba(0, 6, 10, 0.4)');
        gradient.addColorStop(0.72, 'rgba(0, 8, 12, 0.14)');
        gradient.addColorStop(1, 'rgba(0, 8, 12, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 128, 128);
        return ctx.canvas;
    }

    _buildGlowSprite() {
        const ctx = this._createLayer(160, 160);
        if (!ctx) return null;
        const gradient = ctx.createRadialGradient(80, 80, 0, 80, 80, 78);
        gradient.addColorStop(0, 'rgba(92, 238, 187, 0.34)');
        gradient.addColorStop(0.36, 'rgba(53, 196, 161, 0.16)');
        gradient.addColorStop(0.72, 'rgba(30, 143, 133, 0.045)');
        gradient.addColorStop(1, 'rgba(20, 112, 116, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 160, 160);
        return ctx.canvas;
    }

    _buildHighlightSprite() {
        const ctx = this._createLayer(192, 96);
        if (!ctx) return null;
        ctx.save();
        ctx.translate(96, 48);
        ctx.scale(1.65, 0.62);
        const gradient = ctx.createRadialGradient(-13, -8, 0, 0, 0, 53);
        gradient.addColorStop(0, 'rgba(255, 255, 246, 0.98)');
        gradient.addColorStop(0.16, 'rgba(244, 255, 238, 0.88)');
        gradient.addColorStop(0.42, 'rgba(214, 255, 232, 0.36)');
        gradient.addColorStop(0.72, 'rgba(174, 246, 216, 0.08)');
        gradient.addColorStop(1, 'rgba(150, 230, 205, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return ctx.canvas;
    }

    _buildBubbleSprite() {
        const ctx = this._createLayer(48, 48);
        if (!ctx) return null;
        const gradient = ctx.createRadialGradient(20, 18, 1, 24, 24, 22);
        gradient.addColorStop(0, 'rgba(7, 65, 65, 0.04)');
        gradient.addColorStop(0.48, 'rgba(4, 54, 59, 0.03)');
        gradient.addColorStop(0.68, 'rgba(0, 43, 53, 0.3)');
        gradient.addColorStop(0.79, 'rgba(4, 52, 58, 0.22)');
        gradient.addColorStop(0.88, 'rgba(181, 255, 222, 0.26)');
        gradient.addColorStop(1, 'rgba(130, 230, 202, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 48, 48);
        ctx.strokeStyle = 'rgba(231, 255, 240, 0.62)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(22, 22, 11.5, Math.PI * 1.08, Math.PI * 1.62);
        ctx.stroke();
        return ctx.canvas;
    }

    _ensureBackground() {
        if (this._backgroundWidth === this.width && this._backgroundHeight === this.height &&
            (this._backgroundCanvas || this._backgroundAttempted)) return;
        this._backgroundWidth = this.width;
        this._backgroundHeight = this.height;
        this._backgroundAttempted = true;
        this._backgroundCanvas = null;
        this._buildBackground();
    }

    _buildBackground() {
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const pixelScale = Math.min(1.25, Math.max(1, dpr), Math.sqrt(2600000 / (width * height)));
        const layer = this._createLayer(width * pixelScale, height * pixelScale, false);
        if (!layer) return;
        layer.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);

        const base = layer.createLinearGradient(0, 0, width * 0.82, height);
        base.addColorStop(0, '#1c2c31');
        base.addColorStop(0.48, '#111e24');
        base.addColorStop(1, '#081217');
        layer.fillStyle = base;
        layer.fillRect(0, 0, width, height);

        const lightRadius = Math.max(width, height) * 0.76;
        const studioLight = layer.createRadialGradient(
            width * 0.43, height * 0.31, 0,
            width * 0.43, height * 0.31, lightRadius
        );
        studioLight.addColorStop(0, 'rgba(196, 229, 211, 0.2)');
        studioLight.addColorStop(0.32, 'rgba(126, 181, 165, 0.105)');
        studioLight.addColorStop(0.68, 'rgba(62, 117, 111, 0.035)');
        studioLight.addColorStop(1, 'rgba(30, 71, 75, 0)');
        layer.fillStyle = studioLight;
        layer.fillRect(0, 0, width, height);

        const floorLight = layer.createRadialGradient(
            width * 0.5, height * 0.7, 0,
            width * 0.5, height * 0.7, Math.min(width, height) * 0.58
        );
        floorLight.addColorStop(0, 'rgba(77, 132, 116, 0.11)');
        floorLight.addColorStop(0.5, 'rgba(43, 91, 84, 0.045)');
        floorLight.addColorStop(1, 'rgba(20, 51, 53, 0)');
        layer.fillStyle = floorLight;
        layer.fillRect(0, 0, width, height);

        const vignette = layer.createRadialGradient(
            width * 0.5, height * 0.47, Math.min(width, height) * 0.2,
            width * 0.5, height * 0.47, Math.max(width, height) * 0.74
        );
        vignette.addColorStop(0, 'rgba(1, 7, 10, 0)');
        vignette.addColorStop(0.62, 'rgba(1, 7, 10, 0.08)');
        vignette.addColorStop(1, 'rgba(1, 6, 9, 0.58)');
        layer.fillStyle = vignette;
        layer.fillRect(0, 0, width, height);

        const topShade = layer.createLinearGradient(0, 0, 0, Math.min(190, height * 0.28));
        topShade.addColorStop(0, 'rgba(2, 9, 12, 0.24)');
        topShade.addColorStop(1, 'rgba(2, 9, 12, 0)');
        layer.fillStyle = topShade;
        layer.fillRect(0, 0, width, Math.min(190, height * 0.28));

        this._backgroundCanvas = layer.canvas;
    }

    draw(ctx) {
        if (!ctx || !this.slimeVerts.length) return;
        this._ensureResources();
        this._ensureBackground();
        const metrics = this._getMetrics();

        ctx.save();
        this._drawBackground(ctx);
        this._drawGroundShadow(ctx, metrics);
        this._drawAmbientGlow(ctx, metrics);
        this._drawBlob(ctx, metrics);
        this._drawRipplesAndGrab(ctx, metrics);
        ctx.restore();
    }

    _drawBackground(ctx) {
        if (this._backgroundCanvas) {
            ctx.drawImage(this._backgroundCanvas, 0, 0, this.width, this.height);
            return;
        }

        const base = ctx.createLinearGradient(0, 0, this.width * 0.82, this.height);
        base.addColorStop(0, '#1c2c31');
        base.addColorStop(0.48, '#111e24');
        base.addColorStop(1, '#081217');
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, this.width, this.height);
        const light = ctx.createRadialGradient(
            this.width * 0.43, this.height * 0.31, 0,
            this.width * 0.43, this.height * 0.31, Math.max(this.width, this.height) * 0.76
        );
        light.addColorStop(0, 'rgba(196, 229, 211, 0.2)');
        light.addColorStop(0.55, 'rgba(80, 135, 124, 0.06)');
        light.addColorStop(1, 'rgba(30, 71, 75, 0)');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawEllipseSprite(ctx, sprite, x, y, width, height, alpha) {
        if (!sprite || width <= 0 || height <= 0) return false;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - width * 0.5, y - height * 0.5, width, height);
        ctx.restore();
        return true;
    }

    _drawGroundShadow(ctx, metrics) {
        const shadowWidth = Math.max(metrics.radius * 1.5, metrics.width * 0.94);
        const shadowHeight = Math.max(10, metrics.radius * (0.25 + Math.min(0.08, this.strain * 0.15)));
        const groundY = metrics.maxY + metrics.radius * 0.065;
        if (this._drawEllipseSprite(ctx, this._shadowSprite, metrics.cx, groundY, shadowWidth, shadowHeight, 0.82)) {
            this._drawEllipseSprite(
                ctx,
                this._shadowSprite,
                metrics.cx,
                metrics.maxY + metrics.radius * 0.015,
                shadowWidth * 0.58,
                Math.max(6, shadowHeight * 0.38),
                0.5
            );
            return;
        }

        ctx.save();
        ctx.translate(metrics.cx, groundY);
        ctx.scale(1, shadowHeight / shadowWidth);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowWidth * 0.5);
        gradient.addColorStop(0, 'rgba(0, 5, 9, 0.52)');
        gradient.addColorStop(0.55, 'rgba(0, 7, 11, 0.18)');
        gradient.addColorStop(1, 'rgba(0, 8, 12, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, shadowWidth * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _drawAmbientGlow(ctx, metrics) {
        const size = metrics.radius * 3.25;
        if (this._drawEllipseSprite(ctx, this._glowSprite, metrics.cx, metrics.cy, size, size, 0.58)) return;
        const gradient = ctx.createRadialGradient(
            metrics.cx, metrics.cy, metrics.radius * 0.25,
            metrics.cx, metrics.cy, size * 0.5
        );
        gradient.addColorStop(0, 'rgba(78, 224, 177, 0.1)');
        gradient.addColorStop(0.6, 'rgba(40, 166, 145, 0.035)');
        gradient.addColorStop(1, 'rgba(30, 120, 120, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(metrics.cx - size * 0.5, metrics.cy - size * 0.5, size, size);
    }

    _drawBlob(ctx, metrics) {
        const radius = metrics.radius;

        ctx.save();
        ctx.translate(0, Math.max(2, radius * 0.025));
        this._traceBlob(ctx);
        ctx.fillStyle = 'rgba(0, 24, 30, 0.24)';
        ctx.fill();
        ctx.restore();

        this._traceBlob(ctx);
        const body = ctx.createRadialGradient(
            metrics.lightX, metrics.lightY, radius * 0.035,
            metrics.cx, metrics.cy, radius * 1.18
        );
        body.addColorStop(0, 'rgba(196, 255, 226, 0.86)');
        body.addColorStop(0.2, 'rgba(105, 239, 190, 0.84)');
        body.addColorStop(0.52, 'rgba(38, 194, 153, 0.88)');
        body.addColorStop(0.8, 'rgba(10, 128, 116, 0.92)');
        body.addColorStop(1, 'rgba(4, 62, 70, 0.96)');
        ctx.fillStyle = body;
        ctx.fill();

        if (typeof ctx.clip === 'function') {
            ctx.save();
            this._traceBlob(ctx);
            ctx.clip();
            this._drawInternalLayers(ctx, metrics);
            ctx.restore();
        }

        this._traceBlob(ctx);
        const rim = ctx.createLinearGradient(
            metrics.lightX, metrics.lightY,
            metrics.cx + radius * 0.72, metrics.cy + radius * 0.78
        );
        rim.addColorStop(0, 'rgba(222, 255, 238, 0.46)');
        rim.addColorStop(0.38, 'rgba(111, 235, 190, 0.08)');
        rim.addColorStop(0.72, 'rgba(0, 53, 62, 0.3)');
        rim.addColorStop(1, 'rgba(0, 28, 43, 0.64)');
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(2, radius * 0.078);
        ctx.stroke();

        this._traceBlob(ctx);
        ctx.strokeStyle = 'rgba(177, 255, 219, 0.24)';
        ctx.lineWidth = Math.max(0.8, radius * 0.008);
        ctx.stroke();

        if (typeof ctx.clip === 'function') {
            ctx.save();
            this._traceBlob(ctx);
            ctx.clip();
            this._drawHighlights(ctx, metrics);
            ctx.restore();
        } else {
            this._drawHighlights(ctx, metrics);
        }

        this._drawGlossArc(ctx, metrics);
    }

    _drawInternalLayers(ctx, metrics) {
        const radius = metrics.radius;
        const left = metrics.minX - radius * 0.2;
        const top = metrics.minY - radius * 0.2;
        const width = metrics.width + radius * 0.4;
        const height = metrics.height + radius * 0.4;

        const depth = ctx.createLinearGradient(
            metrics.lightX, metrics.lightY,
            metrics.cx + radius * 0.55, metrics.cy + radius * 0.8
        );
        depth.addColorStop(0, 'rgba(255, 255, 239, 0.08)');
        depth.addColorStop(0.42, 'rgba(80, 225, 177, 0)');
        depth.addColorStop(0.76, 'rgba(0, 67, 72, 0.12)');
        depth.addColorStop(1, 'rgba(0, 31, 48, 0.36)');
        ctx.fillStyle = depth;
        ctx.fillRect(left, top, width, height);

        const innerLight = ctx.createRadialGradient(
            metrics.cx - radius * 0.3, metrics.cy - radius * 0.36, 0,
            metrics.cx - radius * 0.24, metrics.cy - radius * 0.28, radius * 0.82
        );
        innerLight.addColorStop(0, 'rgba(222, 255, 231, 0.15)');
        innerLight.addColorStop(0.45, 'rgba(123, 245, 194, 0.045)');
        innerLight.addColorStop(1, 'rgba(62, 210, 169, 0)');
        ctx.fillStyle = innerLight;
        ctx.fillRect(left, top, width, height);

        const sideShade = ctx.createRadialGradient(
            metrics.cx + radius * 0.7, metrics.cy + radius * 0.32, radius * 0.05,
            metrics.cx + radius * 0.58, metrics.cy + radius * 0.3, radius * 0.78
        );
        sideShade.addColorStop(0, 'rgba(0, 36, 52, 0.32)');
        sideShade.addColorStop(0.55, 'rgba(0, 48, 57, 0.12)');
        sideShade.addColorStop(1, 'rgba(0, 48, 57, 0)');
        ctx.fillStyle = sideShade;
        ctx.fillRect(left, top, width, height);

        const refraction = ctx.createRadialGradient(
            metrics.cx, metrics.cy + radius * 0.72, radius * 0.04,
            metrics.cx, metrics.cy + radius * 0.62, radius * 0.76
        );
        refraction.addColorStop(0, 'rgba(119, 255, 211, 0.23)');
        refraction.addColorStop(0.38, 'rgba(55, 218, 179, 0.12)');
        refraction.addColorStop(0.72, 'rgba(8, 113, 108, 0.08)');
        refraction.addColorStop(1, 'rgba(5, 87, 94, 0)');
        ctx.fillStyle = refraction;
        ctx.fillRect(left, top, width, height);

        ctx.save();
        ctx.strokeStyle = 'rgba(151, 255, 216, 0.14)';
        ctx.lineWidth = Math.max(1, radius * 0.026);
        ctx.beginPath();
        ctx.moveTo(metrics.cx - radius * 0.58, metrics.cy + radius * 0.4);
        ctx.bezierCurveTo(
            metrics.cx - radius * 0.26, metrics.cy + radius * 0.7,
            metrics.cx + radius * 0.28, metrics.cy + radius * 0.72,
            metrics.cx + radius * 0.59, metrics.cy + radius * 0.36
        );
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 45, 58, 0.15)';
        ctx.lineWidth = Math.max(1, radius * 0.016);
        ctx.beginPath();
        ctx.moveTo(metrics.cx - radius * 0.48, metrics.cy + radius * 0.49);
        ctx.bezierCurveTo(
            metrics.cx - radius * 0.18, metrics.cy + radius * 0.73,
            metrics.cx + radius * 0.22, metrics.cy + radius * 0.74,
            metrics.cx + radius * 0.5, metrics.cy + radius * 0.47
        );
        ctx.stroke();
        ctx.restore();

        this._drawBubbles(ctx);
    }

    _drawBubbles(ctx) {
        for (const bubble of this.bubbles) {
            const size = Math.max(3, bubble.radius * 3.05);
            ctx.save();
            ctx.globalAlpha = bubble.alpha;
            if (this._bubbleSprite) {
                ctx.drawImage(this._bubbleSprite, bubble.x - size * 0.5, bubble.y - size * 0.5, size, size);
            } else {
                ctx.fillStyle = 'rgba(0, 48, 56, 0.12)';
                ctx.strokeStyle = 'rgba(0, 43, 53, 0.34)';
                ctx.lineWidth = Math.max(0.7, bubble.radius * 0.18);
                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = 'rgba(231, 255, 240, 0.58)';
                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubble.radius * 0.82, Math.PI * 1.08, Math.PI * 1.62);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    _drawHighlight(ctx, sprite, x, y, width, height, rotation, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha;
        if (sprite) {
            ctx.drawImage(sprite, -width * 0.5, -height * 0.5, width, height);
        } else {
            ctx.scale(1, height / width);
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.5);
            gradient.addColorStop(0, 'rgba(255, 255, 246, 0.96)');
            gradient.addColorStop(0.25, 'rgba(232, 255, 238, 0.62)');
            gradient.addColorStop(0.65, 'rgba(174, 246, 216, 0.12)');
            gradient.addColorStop(1, 'rgba(150, 230, 205, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, width * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    _drawHighlights(ctx, metrics) {
        const radius = metrics.radius;
        const mainEdge = this._boundaryPoint(29.5);
        const mainX = metrics.cx + (mainEdge.x - metrics.cx) * 0.56;
        const mainY = metrics.cy + (mainEdge.y - metrics.cy) * 0.56;
        const mainRotation = Math.atan2(mainEdge.y - metrics.cy, mainEdge.x - metrics.cx) + Math.PI * 0.5 - 0.35;
        this._drawHighlight(
            ctx,
            this._highlightSprite,
            mainX,
            mainY,
            radius * 0.94,
            radius * (0.34 + this.squishPulse * 0.025),
            mainRotation,
            0.92
        );

        const smallEdge = this._boundaryPoint(35.5);
        const smallX = metrics.cx + (smallEdge.x - metrics.cx) * 0.7;
        const smallY = metrics.cy + (smallEdge.y - metrics.cy) * 0.7;
        const smallRotation = Math.atan2(smallEdge.y - metrics.cy, smallEdge.x - metrics.cx) + Math.PI * 0.5 - 0.28;
        this._drawHighlight(
            ctx,
            this._highlightSprite,
            smallX,
            smallY,
            radius * 0.23,
            radius * 0.095,
            smallRotation,
            0.78
        );
    }

    _drawGlossArc(ctx, metrics) {
        const start = this._boundaryPoint(27.5);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        for (let i = 28; i <= 32; i++) {
            const vertex = this.slimeVerts[i];
            const end = this._boundaryPoint(i + 0.5);
            ctx.quadraticCurveTo(vertex.x, vertex.y, end.x, end.y);
        }
        ctx.strokeStyle = 'rgba(238, 255, 242, 0.36)';
        ctx.lineWidth = Math.max(0.9, metrics.radius * 0.009);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
    }

    _drawRipplesAndGrab(ctx, metrics) {
        const canClip = typeof ctx.clip === 'function';
        if (canClip) {
            ctx.save();
            this._traceBlob(ctx);
            ctx.clip();
        }

        for (const ripple of this.ripples) {
            const progress = Math.min(1, ripple.age / ripple.life);
            const alpha = (1 - progress) * (1 - progress) * ripple.strength;
            if (alpha <= 0.01) continue;
            ctx.save();
            ctx.strokeStyle = `rgba(0, 54, 61, ${alpha * 0.24})`;
            ctx.lineWidth = Math.max(1, metrics.radius * 0.012);
            ctx.beginPath();
            ctx.arc(ripple.x, ripple.y, ripple.radius + 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalCompositeOperation = 'screen';
            ctx.strokeStyle = `rgba(218, 255, 235, ${alpha * 0.5})`;
            ctx.lineWidth = Math.max(0.8, metrics.radius * 0.006);
            ctx.beginPath();
            ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        const pointer = this.currentPointer || this.keyboardPointer;
        if ((this.isDragging || this.keyboardRaking) && pointer) {
            const liveRadius = Math.max(8, metrics.radius * 0.055) + Math.sin(this.time * 0.18) * 1.4;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.strokeStyle = 'rgba(225, 255, 239, 0.48)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(pointer.x, pointer.y, liveRadius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(116, 244, 199, 0.2)';
            ctx.beginPath();
            ctx.arc(pointer.x, pointer.y, liveRadius + 6 + Math.sin(this.time * 0.13) * 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (canClip) ctx.restore();

        if (!(this.isDragging || this.keyboardRaking) || !pointer) return;
        const glowSize = Math.max(34, metrics.radius * 0.32);
        this._drawEllipseSprite(ctx, this._glowSprite, pointer.x, pointer.y, glowSize, glowSize, 0.72);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(239, 255, 244, 0.96)';
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(230, 255, 241, 0.88)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 8.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 49, 54, 0.46)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 10.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    _pointerPosition(e) {
        return {
            x: this._clamp(Number.isFinite(e.x) ? e.x : this.width / 2, 0, this.width),
            y: this._clamp(Number.isFinite(e.y) ? e.y : this.height / 2, 0, this.height)
        };
    }

    _initAudio() {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.init === 'function') {
            window.audioManager.init();
        }
    }

    _playSquelch(volume, variation = 0) {
        if (typeof window === 'undefined' || !window.audioManager || typeof window.audioManager.playSquelch !== 'function') return;
        const safeVolume = this._clamp(Number.isFinite(volume) ? volume : 0, 0, 1);
        const safeVariation = this._clamp(Number.isFinite(variation) ? variation : 0, 0, 1);
        window.audioManager.playSquelch(safeVolume, safeVariation);
        this.lastSquelchTime = this._now();
    }

    _now() {
        return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
    }

    _clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    handlePointerDown(e) {
        if (this.currentPointerId !== null) return;
        this._initAudio();
        this.keyboardRaking = false;
        this.keyboardPointer = null;
        this.currentPointerId = e.pointerId;
        this.currentPointer = this._pointerPosition(e);
        this.isDragging = true;
        this._pointerSpeed = 0;
        this._emitRipple(this.currentPointer.x, this.currentPointer.y, 1);
        window.calmHaptics?.(8);
        this._playSquelch(0.72, 0.18);
        this.requestDraw();
    }

    handlePointerMove(e) {
        if (!this.isDragging || e.pointerId !== this.currentPointerId) return;
        const next = this._pointerPosition(e);
        if (this.currentPointer) {
            this._pointerSpeed = Math.hypot(next.x - this.currentPointer.x, next.y - this.currentPointer.y);
        }
        this.currentPointer = next;
        const moved = this.currentPointer && this._pointerSpeed > 18;
        if (moved && this.time - this._lastRippleTime > 7) this._emitRipple(next.x, next.y, 0.42);
        this.requestDraw();
    }

    handlePointerUp(e) {
        if (this.currentPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== this.currentPointerId) return;
        this.cancelDrag(true);
        this.requestDraw();
    }

    handleInterrupt() {
        this.cancelDrag(false);
    }

    cancelDrag(playSound) {
        const wasDragging = this.isDragging;
        const releaseVariation = this._clamp(0.2 + this.strain * 0.65 + (this._pointerSpeed % 25) / 55, 0, 1);
        this.isDragging = false;
        this.keyboardRaking = false;
        this.currentPointer = null;
        this.keyboardPointer = null;
        this.currentPointerId = null;
        this._pointerSpeed = 0;
        if (playSound && wasDragging) {
            this._playSquelch(0.28 + Math.min(0.4, this.strain * 1.25), releaseVariation);
            if (typeof window !== 'undefined') window.calmHaptics?.(7);
        }
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e)) return;
        const direction = ARROW_DIRECTIONS[e.key];
        if (direction) {
            e.preventDefault();
            this._initAudio();
            if (!this.keyboardPointer) this.keyboardPointer = { x: this.width / 2, y: this.height / 2 };
            this.keyboardRaking = true;
            const step = e.shiftKey ? 28 : 14;
            this.keyboardPointer.x = this._clamp(this.keyboardPointer.x + direction[0] * step, 0, this.width);
            this.keyboardPointer.y = this._clamp(this.keyboardPointer.y + direction[1] * step, 0, this.height);
            this._pointerSpeed = step;
            if (this.time - this._lastRippleTime > 7) this._emitRipple(this.keyboardPointer.x, this.keyboardPointer.y, 0.32);
            this.requestDraw();
        } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
            e.preventDefault();
            this._initAudio();
            const cx = this.width / 2;
            const cy = this.height / 2;
            this.squishPulse = Math.min(1.4, this.squishPulse + 1);
            for (const vertex of this.slimeVerts) {
                const dx = vertex.x - cx;
                const dy = vertex.y - cy;
                const distance = Math.hypot(dx, dy) || 1;
                const angle = Math.atan2(dy, dx);
                const wobble = 0.9 + Math.sin(angle * 3 + this.time * 0.08) * 0.1;
                vertex.vx -= dx / distance * 1.65 * wobble;
                vertex.vy -= dy / distance * 1.25 * wobble + 0.28;
            }
            this._emitRipple(cx, cy, 0.72);
            window.calmHaptics?.(14);
            this._playSquelch(0.46, 0.82);
            this.requestDraw();
        }
    }

    handleKeyUp(e) {
        if (Object.prototype.hasOwnProperty.call(ARROW_DIRECTIONS, e.key) ||
            e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
            this.keyboardRaking = false;
            this.keyboardPointer = null;
            this._pointerSpeed = 0;
            this.requestDraw();
        }
    }

    destroy() {
        this.cancelDrag(false);
        this.bubbles = [];
        this.ripples = [];
        this._backgroundCanvas = null;
        this._shadowSprite = null;
        this._glowSprite = null;
        this._highlightSprite = null;
        this._bubbleSprite = null;
        super.destroy();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SlimeToy };
}
