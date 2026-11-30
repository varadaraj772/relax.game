'use strict';

const CONSTELLATION_TAU = Math.PI * 2;
const CONSTELLATION_MAX_STARS = 36;
const CONSTELLATION_MAX_LINES = CONSTELLATION_MAX_STARS - 1;
const CONSTELLATION_MAX_PARTICLES = 120;
const CONSTELLATION_STARFIELD_COUNT = 92;

const constellationClamp = (value, min, max) => Math.max(min, Math.min(max, value));
const constellationEaseOut = (value) => 1 - Math.pow(1 - constellationClamp(value, 0, 1), 3);

class ConstellationsToy extends BaseToy {
    constructor(canvas) {
        super(canvas);
        this.maxStars = CONSTELLATION_MAX_STARS;
        this.maxLines = CONSTELLATION_MAX_LINES;
        this.maxParticles = CONSTELLATION_MAX_PARTICLES;

        this.stars = [];
        this.lines = [];
        this.particles = [];
        this.cursor = { x: this.width / 2, y: this.height / 2, visible: false };
        this.pointer = { x: 0, y: 0, inside: false };
        this.activePointerId = null;
        this.isDrawing = false;
        this.keyboardActive = false;
        this.dragDistance = 0;

        this._time = 0;
        this._limitPulse = 0;
        this._lastTinkTime = 0;
        this._lastTrailPoint = null;
        this._lastPlacedPoint = null;
        this._backdrop = null;
        this._glowSprites = Object.create(null);
        this.starfield = Array.from({ length: CONSTELLATION_STARFIELD_COUNT }, (_, index) => ({
            x: this._hash(index + 11),
            y: this._hash(index + 131),
            radius: 0.32 + this._hash(index + 251) * 0.72,
            alpha: 0.18 + this._hash(index + 371) * 0.48,
            phase: this._hash(index + 491) * CONSTELLATION_TAU,
            speed: 0.45 + this._hash(index + 611) * 1.15,
            warm: this._hash(index + 731) > 0.76,
            cross: this._hash(index + 851) > 0.91
        }));

        this.canvas?.classList?.add('constellations-canvas');
        this._syncCanvasState();
    }

    get starCount() {
        return this.stars.length;
    }

    get lineCount() {
        return this.lines.length;
    }

    get particleCount() {
        return this.particles.length;
    }

    get atLimit() {
        return this.stars.length >= this.maxStars;
    }

    getStatus() {
        return {
            starCount: this.starCount,
            lineCount: this.lineCount,
            particleCount: this.particleCount,
            atLimit: this.atLimit,
            drawing: this.isDrawing
        };
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        const scale = (sx + sy) * 0.5;
        this.handleInterrupt();
        super.resize(width, height);

        for (const star of this.stars) {
            star.anchorX *= sx;
            star.anchorY *= sy;
            star.x *= sx;
            star.y *= sy;
            star.drift *= scale;
        }
        for (const particle of this.particles) {
            particle.x *= sx;
            particle.y *= sy;
            particle.vx *= sx;
            particle.vy *= sy;
            particle.radius *= scale;
        }
        this.cursor.x *= sx;
        this.cursor.y *= sy;
        this.pointer.x *= sx;
        this.pointer.y *= sy;
        this.pointer.inside = false;
        this._lastTrailPoint = null;
        this._lastPlacedPoint = null;
        this._backdrop = null;
        this._glowSprites = Object.create(null);
        this._syncCanvasState();
        this.requestDraw();
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? constellationClamp(dt, 0, 3) : 1;
        this._time += step;
        this._limitPulse *= Math.pow(0.965, step);

        for (const star of this.stars) {
            star.phase += 0.0032 * star.speed * step;
            star.excitement *= Math.pow(0.94, step);
            star.x = star.anchorX + Math.sin(star.phase) * star.drift;
            star.y = star.anchorY + Math.cos(star.phase * 0.83 + star.seed) * star.drift * 0.68;

            // A very small local current follows the drawing hand without pulling
            // stars away from their anchors or allowing unbounded motion.
            if (this.isDrawing && this.pointer.inside) {
                const dx = this.pointer.x - star.x;
                const dy = this.pointer.y - star.y;
                const distance = Math.hypot(dx, dy);
                const reach = Math.min(130, Math.max(72, Math.min(this.width, this.height) * 0.24));
                if (distance > 0.5 && distance < reach) {
                    const pull = (1 - distance / reach) * 2.1;
                    star.x += dx / distance * pull;
                    star.y += dy / distance * pull;
                }
            }
        }

        for (const line of this.lines) {
            line.age += step;
            line.reveal = constellationEaseOut(line.age / 22);
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.age += step;
            if (particle.age >= particle.life) {
                this.particles.splice(i, 1);
                continue;
            }
            particle.x += particle.vx * step;
            particle.y += particle.vy * step;
            const drag = Math.pow(particle.drag, step);
            particle.vx *= drag;
            particle.vy *= drag;
        }
    }

    draw(ctx) {
        if (!ctx) return;
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const still = this._prefersReducedMotion();

        ctx.save();
        this._drawBackdrop(ctx, width, height);
        this._drawStarfield(ctx, width, height, still);
        this._drawLines(ctx, still);
        this._drawParticles(ctx);
        this._drawStars(ctx, still);
        this._drawCursor(ctx, still);
        ctx.restore();
    }

    handlePointerDown(e) {
        if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y) || this.activePointerId !== null) return;
        this.activePointerId = Number.isFinite(e.pointerId) ? e.pointerId : 0;
        this.isDrawing = true;
        this.keyboardActive = false;
        this.cursor.visible = false;
        this.dragDistance = 0;
        this.pointer.x = e.x;
        this.pointer.y = e.y;
        this.pointer.inside = true;
        this._lastTrailPoint = { x: e.x, y: e.y };
        this._lastPlacedPoint = { x: e.x, y: e.y };
        this.placeStar(e.x, e.y, 'pointer');
        this._syncCanvasState();
        this.requestDraw();
    }

    handlePointerMove(e) {
        if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return;
        this.pointer.x = e.x;
        this.pointer.y = e.y;
        this.pointer.inside = true;
        if (!this.isDrawing || !this._matchesPointer(e)) return;

        const dx = e.x - this._lastTrailPoint.x;
        const dy = e.y - this._lastTrailPoint.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 0.5) return;
        this.dragDistance += distance;
        this._spawnTrail(this._lastTrailPoint.x, this._lastTrailPoint.y, e.x, e.y);

        const spacing = this._getStarSpacing();
        let remaining = Math.hypot(e.x - this._lastPlacedPoint.x, e.y - this._lastPlacedPoint.y);
        if (remaining >= spacing) {
            const ux = (e.x - this._lastPlacedPoint.x) / remaining;
            const uy = (e.y - this._lastPlacedPoint.y) / remaining;
            while (remaining >= spacing && !this.atLimit) {
                const x = this._lastPlacedPoint.x + ux * spacing;
                const y = this._lastPlacedPoint.y + uy * spacing;
                if (!this.placeStar(x, y, 'drag')) break;
                this._lastPlacedPoint = { x, y };
                remaining = Math.hypot(e.x - x, e.y - y);
            }
        }

        this._lastTrailPoint = { x: e.x, y: e.y };
        this._syncCanvasState();
        this.requestDraw();
    }

    handlePointerUp(e) {
        if (this.activePointerId === null || (e && !this._matchesPointer(e))) return;
        if (Number.isFinite(e?.x) && Number.isFinite(e?.y)) {
            this.pointer.x = e.x;
            this.pointer.y = e.y;
        }
        const original = e?.originalEvent || e;
        const interrupted = original?.type === 'pointercancel' || original?.type === 'lostpointercapture';
        if (!interrupted && this.dragDistance > 1 && this._lastPlacedPoint && !this.atLimit) {
            const distance = Math.hypot(this.pointer.x - this._lastPlacedPoint.x, this.pointer.y - this._lastPlacedPoint.y);
            if (distance >= Math.max(9, this._getStarSpacing() * 0.45)) {
                this.placeStar(this.pointer.x, this.pointer.y, 'pointer');
            }
        }
        this._endPointer();
    }

    handleInterrupt() {
        this._endPointer();
    }

    handleKeyDown(e) {
        if (!e || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !this.isGameplayKeyTarget(e)) return;
        const directions = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1]
        };
        const direction = directions[e.key];
        if (direction) {
            e.preventDefault();
            const step = e.shiftKey ? 40 : 16;
            this.keyboardActive = true;
            this.cursor.visible = true;
            this.cursor.x = constellationClamp(this.cursor.x + direction[0] * step, 0, this.width);
            this.cursor.y = constellationClamp(this.cursor.y + direction[1] * step, 0, this.height);
            this.requestDraw();
            return;
        }

        if (e.repeat) return;
        if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
            e.preventDefault();
            this.keyboardActive = true;
            this.cursor.visible = true;
            this.placeStar(this.cursor.x, this.cursor.y, 'keyboard');
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            this.removeLast();
        } else if (e.key === 'Home' || e.key === 'c' || e.key === 'C') {
            e.preventDefault();
            this.clear();
        }
    }

    placeStar(x, y, source = 'api') {
        if (typeof window !== 'undefined' && source !== 'ambient') window.calmHaptics?.(5);
        if (!Number.isFinite(x) || !Number.isFinite(y) || this.atLimit) {
            if (this.atLimit) this._limitPulse = 1;
            this._syncCanvasState();
            this.requestDraw();
            return null;
        }

        x = constellationClamp(x, 0, this.width);
        y = constellationClamp(y, 0, this.height);
        const previous = this.stars[this.stars.length - 1];
        const seed = this._hash(this.stars.length * 17 + 97);
        const star = {
            x,
            y,
            anchorX: x,
            anchorY: y,
            radius: 1.65 + seed * 1.25,
            drift: 1.2 + this._hash(this.stars.length + 201) * 2.5,
            phase: seed * CONSTELLATION_TAU,
            speed: 0.65 + this._hash(this.stars.length + 307) * 0.75,
            seed: seed * CONSTELLATION_TAU,
            warm: this._hash(this.stars.length + 401) > 0.68,
            age: this.engine?.paused || this._prefersReducedMotion() ? 30 : 0,
            excitement: 1
        };
        this.stars.push(star);
        if (previous) {
            previous.excitement = 0.8;
            this.lines.push({
                a: previous,
                b: star,
                age: star.age,
                reveal: 1,
                phase: seed * CONSTELLATION_TAU,
                warm: star.warm
            });
            if (this.lines.length > this.maxLines) {
                this.lines.splice(0, this.lines.length - this.maxLines);
            }
        }
        this._spawnBurst(x, y, star.warm);
        this._playTink(source !== 'drag');
        this._syncCanvasState();
        this.requestDraw();
        return star;
    }

    removeLast() {
        const star = this.stars.pop();
        if (!star) return null;
        for (let i = this.lines.length - 1; i >= 0; i--) {
            if (this.lines[i].b === star) {
                this.lines.splice(i, 1);
                break;
            }
        }
        if (this.stars.length) {
            const last = this.stars[this.stars.length - 1];
            last.excitement = 0.65;
            if (this.isDrawing) this._lastPlacedPoint = { x: last.x, y: last.y };
        } else if (this.isDrawing) {
            this._lastPlacedPoint = { x: this.pointer.x, y: this.pointer.y };
        }
        this._spawnBurst(star.x, star.y, star.warm, 4);
        this._playTink(true);
        this._limitPulse = 0;
        this._syncCanvasState();
        this.requestDraw();
        return star;
    }

    clear() {
        const hadStars = this.stars.length > 0;
        if (this.isDrawing) this._endPointer();
        this.stars.length = 0;
        this.lines.length = 0;
        this.particles.length = 0;
        this._limitPulse = 0;
        this._lastPlacedPoint = null;
        this._lastTrailPoint = null;
        if (hadStars) this._playTink(true);
        this._syncCanvasState();
        this.requestDraw();
    }

    destroy() {
        this._endPointer();
        this.stars.length = 0;
        this.lines.length = 0;
        this.particles.length = 0;
        this._backdrop = null;
        this._glowSprites = Object.create(null);
        for (const name of ['constellations-canvas', 'constellations-drawing',
            'constellations-has-stars', 'constellations-at-limit']) {
            this.canvas?.classList?.remove(name);
        }
        if (this.canvas?.dataset) {
            delete this.canvas.dataset.constellationCount;
            delete this.canvas.dataset.constellationDrawing;
            delete this.canvas.dataset.constellationAtLimit;
        }
    }

    _endPointer() {
        this.isDrawing = false;
        this.activePointerId = null;
        this.pointer.inside = false;
        this.dragDistance = 0;
        this._lastTrailPoint = null;
        this._lastPlacedPoint = null;
        this._syncCanvasState();
        this.requestDraw();
    }

    _matchesPointer(e) {
        return Boolean(e) && (e.pointerId === undefined || e.pointerId === this.activePointerId);
    }

    _getStarSpacing() {
        return constellationClamp(Math.min(this.width, this.height) * 0.065, 24, 42);
    }

    _syncCanvasState() {
        if (!this.canvas) return;
        this.canvas.dataset.constellationCount = String(this.stars.length);
        this.canvas.dataset.constellationDrawing = String(this.isDrawing);
        this.canvas.dataset.constellationAtLimit = String(this.atLimit);
        this.canvas.classList.toggle('constellations-drawing', this.isDrawing);
        this.canvas.classList.toggle('constellations-has-stars', this.stars.length > 0);
        this.canvas.classList.toggle('constellations-at-limit', this.atLimit);
    }

    _prefersReducedMotion() {
        return Boolean(this.engine?.reducedMotion ||
            (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches));
    }

    _playTink(unthrottled = false) {
        if (typeof window === 'undefined') return;
        const now = Date.now();
        if (!unthrottled && now - this._lastTinkTime < 85) return;
        this._lastTinkTime = now;
        const audio = window.audioManager;
        if (!audio) return;
        try {
            if (typeof audio.init === 'function') audio.init();
            if (typeof audio.playTink === 'function') audio.playTink();
        } catch (_) {
            // Audio is an enhancement; drawing must continue if it is unavailable.
        }
    }

    _spawnTrail(x1, y1, x2, y2) {
        if (this.engine?.paused || this._prefersReducedMotion()) return;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const distance = Math.hypot(dx, dy);
        const count = Math.min(18, Math.max(1, Math.ceil(distance / 5)));
        for (let i = 1; i <= count; i++) {
            const t = i / count;
            this.particles.push({
                kind: 0,
                x: x1 + dx * t + (Math.random() - 0.5) * 2.2,
                y: y1 + dy * t + (Math.random() - 0.5) * 2.2,
                vx: -dx / distance * 0.035 + (Math.random() - 0.5) * 0.08,
                vy: -dy / distance * 0.035 + (Math.random() - 0.5) * 0.08,
                radius: 0.45 + Math.random() * 0.75,
                age: 0,
                life: 30 + Math.random() * 26,
                drag: 0.985,
                warm: Math.random() > 0.7
            });
        }
        this._trimParticles();
    }

    _spawnBurst(x, y, warm, count = 7) {
        if (this.engine?.paused || this._prefersReducedMotion()) return;
        for (let i = 0; i < count; i++) {
            const angle = i / count * CONSTELLATION_TAU + Math.random() * 0.35;
            const speed = 0.22 + Math.random() * 0.72;
            this.particles.push({
                kind: 1,
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 0.55 + Math.random() * 0.85,
                age: 0,
                life: 26 + Math.random() * 30,
                drag: 0.97,
                warm
            });
        }
        this._trimParticles();
    }

    _trimParticles() {
        if (this.particles.length > this.maxParticles) {
            this.particles.splice(0, this.particles.length - this.maxParticles);
        }
    }

    _hash(value) {
        const result = Math.sin(value * 127.1 + 311.7) * 43758.5453123;
        return result - Math.floor(result);
    }

    _createLayer(width, height, dpr) {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(width * dpr));
        canvas.height = Math.max(1, Math.ceil(height * dpr));
        const ctx = canvas.getContext?.('2d');
        if (!ctx) return null;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { canvas, ctx };
    }

    _ensureBackdrop(width, height) {
        if (this._backdrop) return this._backdrop;
        const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const layerDpr = Math.max(0.1, Math.min(1.35, dpr, Math.sqrt(1800000 / (width * height)), 1800 / Math.max(width, height)));
        const layer = this._createLayer(width, height, layerDpr);
        if (!layer) return null;
        this._paintBackdrop(layer.ctx, width, height);
        this._backdrop = layer.canvas;
        return this._backdrop;
    }

    _paintNebula(ctx, x, y, rx, ry, stops) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(rx, ry);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (const [offset, color] of stops) gradient.addColorStop(offset, color);
        ctx.fillStyle = gradient;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }

    _paintBackdrop(ctx, width, height) {
        const background = ctx.createLinearGradient(0, 0, width * 0.35, height);
        background.addColorStop(0, '#080c25');
        background.addColorStop(0.48, '#111638');
        background.addColorStop(1, '#040817');
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        this._paintNebula(ctx, width * 0.7, height * 0.27, width * 0.54, height * 0.48, [
            [0, 'rgba(91, 83, 174, 0.19)'],
            [0.42, 'rgba(66, 73, 151, 0.1)'],
            [1, 'rgba(45, 57, 119, 0)']
        ]);
        this._paintNebula(ctx, width * 0.19, height * 0.7, width * 0.48, height * 0.42, [
            [0, 'rgba(37, 112, 143, 0.13)'],
            [0.5, 'rgba(31, 83, 123, 0.06)'],
            [1, 'rgba(25, 62, 105, 0)']
        ]);
        this._paintNebula(ctx, width * 0.46, height * 0.42, width * 0.38, height * 0.3, [
            [0, 'rgba(131, 76, 148, 0.075)'],
            [1, 'rgba(98, 59, 137, 0)']
        ]);

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const band = ctx.createLinearGradient(0, height * 0.2, width, height * 0.8);
        band.addColorStop(0, 'rgba(91, 108, 190, 0)');
        band.addColorStop(0.45, 'rgba(103, 111, 194, 0.035)');
        band.addColorStop(1, 'rgba(65, 125, 162, 0)');
        ctx.strokeStyle = band;
        ctx.lineWidth = Math.max(28, height * 0.13);
        ctx.beginPath();
        ctx.moveTo(-width * 0.1, height * 0.72);
        ctx.bezierCurveTo(width * 0.28, height * 0.3, width * 0.58, height * 0.78, width * 1.1, height * 0.25);
        ctx.stroke();
        ctx.restore();

        const vignette = ctx.createRadialGradient(width * 0.5, height * 0.44, Math.min(width, height) * 0.16,
            width * 0.5, height * 0.46, Math.max(width, height) * 0.76);
        vignette.addColorStop(0, 'rgba(1, 3, 13, 0)');
        vignette.addColorStop(0.66, 'rgba(1, 3, 13, 0.08)');
        vignette.addColorStop(1, 'rgba(1, 3, 13, 0.62)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);

        // A fixed dust texture gives the gradient depth without per-frame noise.
        for (let i = 0; i < 110; i++) {
            const x = this._hash(i + 1001) * width;
            const y = this._hash(i + 1201) * height;
            const alpha = 0.018 + this._hash(i + 1401) * 0.035;
            ctx.fillStyle = `rgba(186, 199, 238, ${alpha})`;
            ctx.fillRect(x, y, 0.65, 0.65);
        }
    }

    _drawBackdrop(ctx, width, height) {
        const backdrop = this._ensureBackdrop(width, height);
        if (backdrop) {
            ctx.drawImage(backdrop, 0, 0, width, height);
        } else {
            this._paintBackdrop(ctx, width, height);
        }
    }

    _drawStarfield(ctx, width, height, still) {
        ctx.save();
        for (let i = 0; i < this.starfield.length; i++) {
            const star = this.starfield[i];
            const drift = still ? 0 : Math.sin(this._time * 0.0015 * star.speed + star.phase) * 1.4;
            const x = (star.x * width + drift + width) % width;
            const y = (star.y * height + drift * 0.45 + height) % height;
            const twinkle = still ? 0.82 : 0.68 + Math.sin(this._time * 0.018 * star.speed + star.phase) * 0.25;
            ctx.globalAlpha = star.alpha * twinkle;
            ctx.fillStyle = star.warm ? '#f3e5c7' : '#c9d9ff';
            ctx.beginPath();
            ctx.arc(x, y, star.radius, 0, CONSTELLATION_TAU);
            ctx.fill();
            if (star.cross) {
                ctx.globalAlpha *= 0.52;
                ctx.strokeStyle = star.warm ? '#f3e5c7' : '#d6e3ff';
                ctx.lineWidth = 0.55;
                ctx.beginPath();
                ctx.moveTo(x - 2.8, y);
                ctx.lineTo(x + 2.8, y);
                ctx.moveTo(x, y - 2.8);
                ctx.lineTo(x, y + 2.8);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    _drawLines(ctx, still) {
        if (!this.lines.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < this.lines.length; i++) {
            const line = this.lines[i];
            const reveal = still ? 1 : line.reveal;
            if (reveal <= 0) continue;
            const x2 = line.a.x + (line.b.x - line.a.x) * reveal;
            const y2 = line.a.y + (line.b.y - line.a.y) * reveal;
            const pulse = still ? 0.72 : 0.62 + Math.sin(this._time * 0.026 + line.phase + i * 0.31) * 0.25;
            const alpha = 0.24 + pulse * 0.18 + Math.max(line.a.excitement, line.b.excitement) * 0.1;
            const color = line.warm ? '244, 226, 184' : '173, 199, 255';

            ctx.beginPath();
            ctx.moveTo(line.a.x, line.a.y);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = `rgba(${color}, ${alpha * 0.2})`;
            ctx.lineWidth = 4.5;
            ctx.stroke();
            ctx.strokeStyle = `rgba(${color}, ${alpha})`;
            ctx.lineWidth = 1.05;
            ctx.stroke();

            if (reveal > 0.35) {
                const travel = still ? 0.5 : (this._time * 0.0024 + line.phase / CONSTELLATION_TAU) % 1;
                const t = Math.min(travel, reveal);
                ctx.globalAlpha = pulse * 0.42;
                ctx.fillStyle = line.warm ? '#fff0cb' : '#deebff';
                ctx.beginPath();
                ctx.arc(line.a.x + (line.b.x - line.a.x) * t,
                    line.a.y + (line.b.y - line.a.y) * t, 1.05, 0, CONSTELLATION_TAU);
                ctx.fill();
                ctx.globalAlpha = 1;
            }
        }
        ctx.restore();
    }

    _drawParticles(ctx) {
        if (!this.particles.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const particle of this.particles) {
            const progress = particle.age / particle.life;
            const alpha = Math.pow(1 - progress, 1.6) * (particle.kind === 0 ? 0.6 : 0.85);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = particle.warm ? '#f6e5bb' : '#cbdcff';
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.radius * (1 - progress * 0.35), 0, CONSTELLATION_TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    _ensureGlowSprite(warm) {
        const key = warm ? 'warm' : 'cool';
        if (this._glowSprites[key]) return this._glowSprites[key];
        const layer = this._createLayer(64, 64, 1);
        if (!layer) return null;
        const rgb = warm ? '246, 222, 172' : '169, 202, 255';
        const gradient = layer.ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        gradient.addColorStop(0.1, `rgba(${rgb}, 0.72)`);
        gradient.addColorStop(0.34, `rgba(${rgb}, 0.17)`);
        gradient.addColorStop(1, `rgba(${rgb}, 0)`);
        layer.ctx.fillStyle = gradient;
        layer.ctx.fillRect(0, 0, 64, 64);
        this._glowSprites[key] = layer.canvas;
        return layer.canvas;
    }

    _drawStars(ctx, still) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.stars.length; i++) {
            const star = this.stars[i];
            const reveal = still ? 1 : constellationEaseOut(star.age / 18);
            const twinkle = still ? 0.9 : 0.84 + Math.sin(this._time * 0.031 + star.phase) * 0.13;
            const excitement = star.excitement + (i === this.stars.length - 1 ? this._limitPulse * 0.7 : 0);
            const radius = star.radius * (0.45 + reveal * 0.55);
            const glowSize = radius * (11 + excitement * 4);
            const sprite = this._ensureGlowSprite(star.warm);
            if (sprite) {
                ctx.globalAlpha = (0.38 + excitement * 0.2) * twinkle * reveal;
                ctx.drawImage(sprite, star.x - glowSize / 2, star.y - glowSize / 2, glowSize, glowSize);
            }

            ctx.globalAlpha = twinkle * reveal;
            ctx.fillStyle = star.warm ? '#fff0ca' : '#e3edff';
            ctx.beginPath();
            ctx.arc(star.x, star.y, radius, 0, CONSTELLATION_TAU);
            ctx.fill();

            if (i % 3 === 0 || star.radius > 2.45) {
                ctx.globalAlpha = (0.22 + excitement * 0.18) * reveal;
                ctx.strokeStyle = star.warm ? '#f6e3b9' : '#d4e4ff';
                ctx.lineWidth = 0.6;
                ctx.beginPath();
                ctx.moveTo(star.x - radius * 2.7, star.y);
                ctx.lineTo(star.x + radius * 2.7, star.y);
                ctx.moveTo(star.x, star.y - radius * 2.7);
                ctx.lineTo(star.x, star.y + radius * 2.7);
                ctx.stroke();
            }

            if (i === this.stars.length - 1) {
                ctx.globalAlpha = (0.13 + excitement * 0.17 + this._limitPulse * 0.2) * reveal;
                ctx.strokeStyle = star.warm ? '#f6e3b9' : '#cbdcff';
                ctx.lineWidth = 0.65;
                ctx.beginPath();
                ctx.arc(star.x, star.y, radius + 4.5, 0, CONSTELLATION_TAU);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    _drawCursor(ctx, still) {
        if (!this.keyboardActive || !this.cursor.visible) return;
        const x = this.cursor.x;
        const y = this.cursor.y;
        const pulse = still ? 0 : Math.sin(this._time * 0.045);
        const radius = 10 + pulse * 0.7;
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 235, 255, 0.62)';
        ctx.fillStyle = 'rgba(244, 231, 199, 0.9)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, CONSTELLATION_TAU);
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const angle = i * Math.PI / 2;
            ctx.moveTo(x + Math.cos(angle) * (radius + 3), y + Math.sin(angle) * (radius + 3));
            ctx.lineTo(x + Math.cos(angle) * (radius + 6), y + Math.sin(angle) * (radius + 6));
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y - 2);
        ctx.lineTo(x + 2, y);
        ctx.lineTo(x, y + 2);
        ctx.lineTo(x - 2, y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ConstellationsToy };
}
