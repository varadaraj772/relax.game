'use strict';

const FLOW_TAU = Math.PI * 2;

const flowClamp = (value, min, max) => Math.max(min, Math.min(max, value));

class FlowToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.animated = true;
        this.MAX_PARTICLES = 340;
        this.MAX_PULSES = 6;
        this.particles = [];
        this.pulses = [];
        this.keys = new Set();
        this.time = 0;
        this.inputMode = 'ambient';
        this.activePointerId = null;
        this.pointerEngaged = false;
        this.initialized = false;
        this._lastPointer = null;
        this._lastInputTime = 0;
        this._seed = 0x466c6f77;
        this._trailScale = 1;
        this._backgroundKey = '';
        this._backgroundGradient = null;
        this._tealCurrent = null;
        this._violetCurrent = null;

        const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 0;
        this.maxParticles = cores && cores <= 4 ? 240 : this.MAX_PARTICLES;
        this.attractor = {
            x: this.width / 2,
            y: this.height / 2,
            targetX: this.width / 2,
            targetY: this.height / 2,
            strength: 0.2,
            active: false
        };
        this.trailCanvas = null;
        this.trailCtx = null;
        this._sprites = null;
        this._seedParticles();
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    _targetParticleCount() {
        return flowClamp(Math.round((this.width * this.height) / 3000), 70, this.maxParticles);
    }

    _resetParticle(particle, x, y) {
        particle.x = Number.isFinite(x) ? x : this._random() * this.width;
        particle.y = Number.isFinite(y) ? y : this._random() * this.height;
        particle.px = particle.x;
        particle.py = particle.y;
        particle.vx = (this._random() - 0.5) * 0.7;
        particle.vy = (this._random() - 0.5) * 0.7;
        particle.size = 0.65 + this._random() * 1.35;
        particle.phase = this._random() * FLOW_TAU;
        particle.energy = 0.12 + this._random() * 0.35;
        particle.life = 360 + this._random() * 600;
        particle.tint = this._random() > 0.64 ? 1 : 0;
        return particle;
    }

    _newParticle(x, y) {
        return this._resetParticle({}, x, y);
    }

    _seedParticles() {
        this.particles.length = 0;
        const count = this._targetParticleCount();
        for (let i = 0; i < count; i++) this.particles.push(this._newParticle());
    }

    _syncParticleCount() {
        const target = this._targetParticleCount();
        while (this.particles.length > target) this.particles.pop();
        while (this.particles.length < target) this.particles.push(this._newParticle());
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;
        this._ensureTrailLayer();
        this._ensureSprites();
        this._syncParticleCount();
        this.requestDraw();
    }

    _ensureTrailLayer() {
        if (typeof document === 'undefined' || !document.createElement) return;
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;
        const budgetScale = Math.sqrt(1400000 / (width * height));
        const scale = Math.max(0.35, Math.min(dpr, budgetScale));
        const backingWidth = Math.max(1, Math.round(width * scale));
        const backingHeight = Math.max(1, Math.round(height * scale));
        if (this.trailCanvas && this.trailCanvas.width === backingWidth &&
            this.trailCanvas.height === backingHeight && this.trailCtx) return;

        const previous = this.trailCanvas;
        const canvas = document.createElement('canvas');
        canvas.width = backingWidth;
        canvas.height = backingHeight;
        const ctx = canvas.getContext?.('2d');
        if (!ctx) return;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        if (previous && this.trailCtx) {
            try {
                ctx.drawImage(previous, 0, 0, previous.width, previous.height, 0, 0, width, height);
            } catch (_) {
                // A fresh trail field is a safe fallback after a context change.
            }
        }
        this.trailCanvas = canvas;
        this.trailCtx = ctx;
        this._trailScale = scale;
        if (!previous) this._clearTrail();
    }

    _clearTrail() {
        if (!this.trailCanvas || !this.trailCtx) return;
        this.trailCtx.save();
        this.trailCtx.setTransform(1, 0, 0, 1, 0, 0);
        this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
        this.trailCtx.restore();
    }

    _fadeTrail(dt) {
        if (!this.trailCanvas || !this.trailCtx) return;
        const ctx = this.trailCtx;
        const fade = 1 - Math.pow(0.982, dt);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
        ctx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
        ctx.restore();
    }

    _drawTrailSegments() {
        if (!this.trailCtx) return;
        const ctx = this.trailCtx;
        const colors = ['rgba(79, 235, 215, 0.72)', 'rgba(181, 126, 255, 0.68)'];
        ctx.save();
        ctx.setTransform(this._trailScale, 0, 0, this._trailScale, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let tint = 0; tint < colors.length; tint++) {
            ctx.beginPath();
            for (const particle of this.particles) {
                if (particle.tint !== tint) continue;
                ctx.moveTo(particle.px, particle.py);
                ctx.lineTo(particle.x, particle.y);
            }
            ctx.strokeStyle = colors[tint];
            ctx.globalAlpha = 0.055;
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.globalAlpha = 0.34;
            ctx.lineWidth = 0.8;
            ctx.stroke();
        }
        ctx.restore();
    }

    _ensureSprites() {
        if (this._sprites || typeof document === 'undefined' || !document.createElement) return;
        const make = (core, inner, middle) => {
            const sprite = document.createElement('canvas');
            sprite.width = 64;
            sprite.height = 64;
            const ctx = sprite.getContext?.('2d');
            if (!ctx) return null;
            const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
            glow.addColorStop(0, core);
            glow.addColorStop(0.08, inner);
            glow.addColorStop(0.3, middle);
            glow.addColorStop(1, 'rgba(40, 160, 180, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, 64, 64);
            return sprite;
        };
        const teal = make('rgba(235, 255, 250, 1)', 'rgba(126, 255, 232, 0.92)', 'rgba(36, 207, 193, 0.26)');
        const violet = make('rgba(250, 240, 255, 1)', 'rgba(211, 172, 255, 0.9)', 'rgba(139, 83, 239, 0.25)');
        if (teal || violet) this._sprites = [teal, violet];
    }

    _ensureBackground(ctx) {
        const key = `${ctx}:${this.width}:${this.height}`;
        if (key === this._backgroundKey) return;
        this._backgroundKey = key;
        this._backgroundGradient = typeof ctx.createLinearGradient === 'function'
            ? ctx.createLinearGradient(0, 0, this.width, this.height) : null;
        if (this._backgroundGradient) {
            this._backgroundGradient.addColorStop(0, '#020a13');
            this._backgroundGradient.addColorStop(0.48, '#061622');
            this._backgroundGradient.addColorStop(1, '#0d091d');
        }
        this._tealCurrent = typeof ctx.createLinearGradient === 'function'
            ? ctx.createLinearGradient(0, this.height * 0.2, this.width, this.height * 0.75) : null;
        if (this._tealCurrent) {
            this._tealCurrent.addColorStop(0, 'rgba(44, 211, 196, 0)');
            this._tealCurrent.addColorStop(0.35, 'rgba(54, 224, 205, 0.1)');
            this._tealCurrent.addColorStop(0.7, 'rgba(39, 157, 172, 0.055)');
            this._tealCurrent.addColorStop(1, 'rgba(30, 121, 158, 0)');
        }
        this._violetCurrent = typeof ctx.createLinearGradient === 'function'
            ? ctx.createLinearGradient(this.width, 0, 0, this.height) : null;
        if (this._violetCurrent) {
            this._violetCurrent.addColorStop(0, 'rgba(166, 107, 255, 0)');
            this._violetCurrent.addColorStop(0.42, 'rgba(148, 94, 236, 0.085)');
            this._violetCurrent.addColorStop(0.75, 'rgba(94, 73, 192, 0.05)');
            this._violetCurrent.addColorStop(1, 'rgba(74, 55, 160, 0)');
        }
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        const scaleX = width / oldWidth;
        const scaleY = height / oldHeight;
        super.resize(width, height);
        for (const particle of this.particles) {
            particle.x *= scaleX;
            particle.y *= scaleY;
            particle.px *= scaleX;
            particle.py *= scaleY;
        }
        for (const pulse of this.pulses) {
            pulse.x *= scaleX;
            pulse.y *= scaleY;
            pulse.maxRadius *= (scaleX + scaleY) * 0.5;
        }
        this.attractor.x *= scaleX;
        this.attractor.y *= scaleY;
        this.attractor.targetX *= scaleX;
        this.attractor.targetY *= scaleY;
        this._backgroundKey = '';
        this._ensureTrailLayer();
        this._syncParticleCount();
        this.requestDraw();
    }

    _clampAttractor(value, size) {
        return flowClamp(value, 18, Math.max(18, size - 18));
    }

    setAttractor(x, y, options = {}) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
        const targetX = this._clampAttractor(x, this.width);
        const targetY = this._clampAttractor(y, this.height);
        this.attractor.targetX = targetX;
        this.attractor.targetY = targetY;
        this.attractor.active = true;
        this.attractor.strength = flowClamp(Number(options.strength) || 0.85, 0.2, 1.5);
        this.inputMode = options.inputMode || 'pointer';
        this._lastInputTime = this.time;
        if (options.immediate || this.engine?.paused) {
            this.attractor.x = targetX;
            this.attractor.y = targetY;
        }
        if (this.engine?.paused) this.requestDraw();
        return true;
    }

    _nudgeAttractor(dx, dy) {
        return this.setAttractor(this.attractor.targetX + dx, this.attractor.targetY + dy, {
            immediate: true,
            inputMode: 'keyboard',
            strength: 1
        });
    }

    _initAudio() {
        if (typeof window === 'undefined' || !window.audioManager) return;
        try {
            window.audioManager.init?.();
        } catch (_) {
            // Audio is optional; the field remains fully interactive.
        }
    }

    _playAudio(name, ...args) {
        if (typeof window === 'undefined' || !window.audioManager) return;
        try {
            window.audioManager[name]?.(...args);
        } catch (_) {
            // Continue silently when audio is unavailable.
        }
    }

    _dispatch(name, detail) {
        if (typeof CustomEvent === 'undefined' || !this.canvas?.dispatchEvent) return;
        try {
            this.canvas.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
        } catch (_) {
            // Events are an enhancement for page integrations.
        }
    }

    _spawnBurst(x, y) {
        const count = Math.min(10, this.maxParticles - this.particles.length);
        for (let i = 0; i < count; i++) {
            const angle = (i / Math.max(1, count)) * FLOW_TAU + this._random() * 0.5;
            const speed = 0.7 + this._random() * 1.1;
            const particle = this._newParticle(
                x + Math.cos(angle) * (4 + this._random() * 10),
                y + Math.sin(angle) * (4 + this._random() * 10)
            );
            particle.vx = Math.cos(angle) * speed;
            particle.vy = Math.sin(angle) * speed;
            particle.energy = 1.25;
            particle.life = 220 + this._random() * 160;
            particle.tint = i % 3 === 0 ? 1 : 0;
            this.particles.push(particle);
        }
    }

    emitPulse(x = this.attractor.x, y = this.attractor.y, strength = 1) {
        if (typeof window !== 'undefined') window.calmHaptics?.(8);
        if (!Number.isFinite(x)) x = this.attractor.x;
        if (!Number.isFinite(y)) y = this.attractor.y;
        const pulse = {
            x: flowClamp(x, 0, this.width),
            y: flowClamp(y, 0, this.height),
            age: 0,
            life: 100,
            maxRadius: flowClamp(Math.min(this.width, this.height) * 0.48, 130, 420),
            strength: flowClamp(strength, 0.25, 1.5)
        };
        // Static feedback remains available when the engine is paused for reduced motion.
        if (this.engine?.paused) pulse.age = pulse.life * 0.38;
        while (this.pulses.length >= this.MAX_PULSES) this.pulses.shift();
        this.pulses.push(pulse);
        this._spawnBurst(pulse.x, pulse.y);
        this._initAudio();
        this._playAudio('playWaterDrop', 0.42);
        this._dispatch('flow:pulse', { x: pulse.x, y: pulse.y, strength: pulse.strength });
        if (this.engine?.paused) this.requestDraw();
        return pulse;
    }

    _updateAttractor(dt) {
        const ease = 1 - Math.pow(0.9, dt);
        this.attractor.x += (this.attractor.targetX - this.attractor.x) * ease;
        this.attractor.y += (this.attractor.targetY - this.attractor.y) * ease;
        const keySpeed = 1.8 * dt;
        let dx = 0;
        let dy = 0;
        if (this.keys.has('ArrowLeft')) dx -= keySpeed;
        if (this.keys.has('ArrowRight')) dx += keySpeed;
        if (this.keys.has('ArrowUp')) dy -= keySpeed;
        if (this.keys.has('ArrowDown')) dy += keySpeed;
        if (dx || dy) this._nudgeAttractor(dx, dy);
    }

    _updatePulses(dt) {
        for (let i = this.pulses.length - 1; i >= 0; i--) {
            const pulse = this.pulses[i];
            pulse.age += dt;
            if (pulse.age >= pulse.life) {
                this.pulses.splice(i, 1);
                continue;
            }
            const progress = pulse.age / pulse.life;
            const radius = pulse.maxRadius * (1 - Math.pow(1 - progress, 3));
            const band = 62;
            const force = (1 - progress) * 0.075 * pulse.strength;
            for (const particle of this.particles) {
                const dx = particle.x - pulse.x;
                const dy = particle.y - pulse.y;
                const distance = Math.hypot(dx, dy) || 0.001;
                const delta = Math.abs(distance - radius);
                if (delta >= band) continue;
                const amount = (1 - delta / band) * force * dt;
                particle.vx += (dx / distance) * amount;
                particle.vy += (dy / distance) * amount;
                particle.energy = Math.min(1.6, particle.energy + amount * 5);
            }
        }
    }

    _updateParticles(dt) {
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const attrRadius = flowClamp(Math.min(width, height) * 0.34, 140, 360);
        const attrStrength = this.attractor.active ? this.attractor.strength : 0.12;
        const damping = Math.pow(0.986, dt);
        const energyDecay = Math.pow(0.993, dt);
        const margin = 22;

        for (const particle of this.particles) {
            particle.px = particle.x;
            particle.py = particle.y;
            const nx = particle.x / width;
            const ny = particle.y / height;
            const angle = Math.sin(nx * 5.2 + this.time * 0.0028) * 1.45 +
                Math.cos(ny * 4.4 - this.time * 0.0022) * 1.25 +
                Math.sin((nx + ny) * 3.1 + this.time * 0.0017) * 0.7;
            let ax = Math.cos(angle) * 0.013;
            let ay = Math.sin(angle) * 0.013;

            const dx = this.attractor.x - particle.x;
            const dy = this.attractor.y - particle.y;
            const distance = Math.hypot(dx, dy) || 0.001;
            if (distance < attrRadius) {
                const falloff = Math.pow(1 - distance / attrRadius, 2);
                const inward = 0.047 * falloff * attrStrength;
                const swirl = 0.026 * falloff * attrStrength;
                ax += (dx / distance) * inward - (dy / distance) * swirl;
                ay += (dy / distance) * inward + (dx / distance) * swirl;
                if (distance < 32) {
                    const repel = (1 - distance / 32) * 0.12;
                    ax -= (dx / distance) * repel;
                    ay -= (dy / distance) * repel;
                }
            }

            particle.vx = (particle.vx + ax * dt) * damping;
            particle.vy = (particle.vy + ay * dt) * damping;
            const speed = Math.hypot(particle.vx, particle.vy);
            const maxSpeed = 2.3 + particle.energy * 0.9;
            if (speed > maxSpeed) {
                particle.vx = (particle.vx / speed) * maxSpeed;
                particle.vy = (particle.vy / speed) * maxSpeed;
            }
            particle.x += particle.vx * dt;
            particle.y += particle.vy * dt;
            particle.phase += (0.014 + speed * 0.002) * dt;
            particle.energy *= energyDecay;
            particle.life -= dt;

            if (particle.life <= 0) {
                this._resetParticle(particle);
                continue;
            }
            let wrapped = false;
            if (particle.x < -margin) {
                particle.x = width + margin;
                wrapped = true;
            } else if (particle.x > width + margin) {
                particle.x = -margin;
                wrapped = true;
            }
            if (particle.y < -margin) {
                particle.y = height + margin;
                wrapped = true;
            } else if (particle.y > height + margin) {
                particle.y = -margin;
                wrapped = true;
            }
            // Never connect opposite edges with a long luminous streak.
            if (wrapped) {
                particle.px = particle.x;
                particle.py = particle.y;
            }
        }
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? flowClamp(dt, 0, 120) : 1;
        if (step <= 0) return;
        this.time += step;
        this._updateAttractor(step);
        this._updatePulses(step);
        this._updateParticles(step);
        this._fadeTrail(step);
        this._drawTrailSegments();
    }

    _drawBackground(ctx) {
        this._ensureBackground(ctx);
        ctx.fillStyle = this._backgroundGradient || '#020a13';
        ctx.fillRect(0, 0, this.width, this.height);
        const halo = this._sprites?.[this.inputMode === 'keyboard' ? 1 : 0];
        if (halo) {
            const size = flowClamp(Math.min(this.width, this.height) * 0.72, 210, 560);
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = 0.13;
            ctx.drawImage(halo, this.width * 0.24 - size / 2, this.height * 0.2 - size / 2, size, size);
            ctx.globalAlpha = 0.1;
            ctx.drawImage(halo, this.width * 0.82 - size / 2, this.height * 0.8 - size / 2, size, size);
            ctx.restore();
        }
    }

    _drawCurrents(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
            ctx.lineWidth = pass === 0 ? 54 : 1.1;
            ctx.globalAlpha = pass === 0 ? 0.72 : 0.42;
            for (let i = 0; i < 5; i++) {
                const baseY = this.height * (0.16 + i * 0.17);
                const drift = Math.sin(this.time * 0.004 + i * 1.7) * this.height * 0.1;
                const pull = (this.attractor.y - baseY) * 0.16;
                ctx.beginPath();
                ctx.moveTo(-60, baseY + drift);
                ctx.bezierCurveTo(
                    this.width * 0.24, baseY - drift * 0.7 + pull,
                    this.width * 0.58, baseY + drift * 1.2 - pull,
                    this.width + 60, baseY - drift * 0.35
                );
                ctx.strokeStyle = i % 2 ? (this._violetCurrent || 'rgba(148, 94, 236, 0.06)') :
                    (this._tealCurrent || 'rgba(54, 224, 205, 0.07)');
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    _drawAttractorHalo(ctx) {
        if (!this.attractor.active || !this._sprites) return;
        const fade = this.inputMode === 'keyboard' ? 1 :
            flowClamp(1 - (this.time - this._lastInputTime) / 420, 0.28, 1);
        const size = flowClamp(Math.min(this.width, this.height) * 0.52, 170, 390);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.24 * fade;
        ctx.drawImage(this._sprites[this.inputMode === 'keyboard' ? 1 : 0],
            this.attractor.x - size / 2, this.attractor.y - size / 2, size, size);
        ctx.restore();
    }

    _drawTrails(ctx) {
        if (!this.trailCanvas) return;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.95;
        ctx.drawImage(this.trailCanvas, 0, 0, this.trailCanvas.width, this.trailCanvas.height,
            0, 0, this.width, this.height);
        ctx.restore();
    }

    _drawParticles(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const particle of this.particles) {
            const shimmer = 0.86 + Math.sin(particle.phase) * 0.14;
            ctx.globalAlpha = flowClamp((0.48 + particle.energy * 0.42) * shimmer, 0.2, 1);
            const sprite = this._sprites?.[particle.tint];
            if (sprite) {
                const size = particle.size * (8 + particle.energy * 3.5);
                ctx.drawImage(sprite, particle.x - size / 2, particle.y - size / 2, size, size);
            } else {
                ctx.fillStyle = particle.tint ? '#c09aff' : '#83f4e1';
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, FLOW_TAU);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    _drawPulses(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const pulse of this.pulses) {
            const progress = flowClamp(pulse.age / pulse.life, 0, 1);
            const radius = pulse.maxRadius * (1 - Math.pow(1 - progress, 3));
            const alpha = Math.pow(1 - progress, 1.4) * pulse.strength;
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.arc(pulse.x, pulse.y, Math.max(1, radius - i * 5), 0, FLOW_TAU);
                ctx.strokeStyle = i === 1 ? `rgba(122, 244, 225, ${alpha * 0.5})` :
                    `rgba(183, 139, 255, ${alpha * (0.42 - i * 0.08)})`;
                ctx.lineWidth = i === 0 ? 1.4 : 0.8;
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    _drawAttractor(ctx) {
        if (!this.attractor.active) return;
        const keyboard = this.inputMode === 'keyboard';
        const fade = keyboard ? 1 : flowClamp(1 - (this.time - this._lastInputTime) / 420, 0.28, 1);
        const color = keyboard ? '193, 151, 255' : '137, 250, 231';
        const radius = 11 + Math.sin(this.time * 0.035) * 1.2;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(${color}, ${0.5 * fade})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(this.attractor.x, this.attractor.y, radius, 0, FLOW_TAU);
        ctx.stroke();
        ctx.fillStyle = `rgba(${color}, ${0.8 * fade})`;
        ctx.beginPath();
        ctx.arc(this.attractor.x, this.attractor.y, 1.8, 0, FLOW_TAU);
        ctx.fill();
        for (let i = 0; i < 3; i++) {
            const angle = this.time * 0.018 + i * FLOW_TAU / 3;
            ctx.beginPath();
            ctx.arc(this.attractor.x + Math.cos(angle) * radius,
                this.attractor.y + Math.sin(angle) * radius, 1, 0, FLOW_TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    draw(ctx) {
        if (!ctx || typeof ctx.fillRect !== 'function') return;
        ctx.save();
        this._drawBackground(ctx);
        this._drawAttractorHalo(ctx);
        this._drawCurrents(ctx);
        this._drawTrails(ctx);
        this._drawParticles(ctx);
        this._drawPulses(ctx);
        this._drawAttractor(ctx);
        ctx.restore();
    }

    handlePointerDown(e) {
        if (!e || this.activePointerId !== null) return;
        if (e.pointerType === 'mouse' && typeof e.buttons === 'number' && !(e.buttons & 1)) return;
        this.activePointerId = e.pointerId ?? null;
        this.pointerEngaged = true;
        if (Number.isFinite(e.x) && Number.isFinite(e.y)) {
            this.setAttractor(e.x, e.y, { immediate: true, strength: 1.15 });
        }
        this.emitPulse();
    }

    handlePointerMove(e) {
        if (!e || (!Number.isFinite(e.x) && !Number.isFinite(e.y))) return;
        const x = Number.isFinite(e.x) ? e.x : this.attractor.targetX;
        const y = Number.isFinite(e.y) ? e.y : this.attractor.targetY;
        let speed = 0;
        if (this._lastPointer) speed = Math.min(80, Math.hypot(x - this._lastPointer.x, y - this._lastPointer.y));
        this._lastPointer = { x, y };
        const strength = flowClamp(0.68 + speed * 0.012 + (this.pointerEngaged ? 0.25 : 0), 0.68, 1.4);
        this.setAttractor(x, y, { strength, inputMode: 'pointer' });
    }

    handlePointerUp(e) {
        if (this.activePointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        this.activePointerId = null;
        this.pointerEngaged = false;
    }

    handleKeyDown(e) {
        if (!e || !this.isGameplayKeyTarget(e) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        const key = e.key === 'Spacebar' ? ' ' : e.key;
        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
            e.preventDefault();
            this.keys.add(key);
            const amount = flowClamp(Math.min(this.width, this.height) * 0.055, 18, 46);
            if (key === 'ArrowLeft') this._nudgeAttractor(-amount, 0);
            if (key === 'ArrowRight') this._nudgeAttractor(amount, 0);
            if (key === 'ArrowUp') this._nudgeAttractor(0, -amount);
            if (key === 'ArrowDown') this._nudgeAttractor(0, amount);
        } else if (key === ' ' || e.code === 'Space') {
            e.preventDefault();
            if (!e.repeat) this.emitPulse();
        }
    }

    handleKeyUp(e) {
        if (!e) return;
        const key = e.key === 'Spacebar' ? ' ' : e.key;
        this.keys.delete(key);
    }

    handleInterrupt() {
        this.activePointerId = null;
        this.pointerEngaged = false;
        this.keys.clear();
        this._lastPointer = null;
        if (this.inputMode === 'pointer') {
            this.inputMode = 'ambient';
            this.attractor.active = false;
            this.attractor.strength = 0.2;
            this.attractor.targetX = this.attractor.x;
            this.attractor.targetY = this.attractor.y;
        }
    }

    reset() {
        this.time = 0;
        this.pulses.length = 0;
        this.keys.clear();
        this.inputMode = 'ambient';
        this.attractor.x = this.width / 2;
        this.attractor.y = this.height / 2;
        this.attractor.targetX = this.attractor.x;
        this.attractor.targetY = this.attractor.y;
        this.attractor.strength = 0.2;
        this.attractor.active = false;
        this._lastPointer = null;
        this._seedParticles();
        this._clearTrail();
        this.requestDraw();
    }

    destroy() {
        this.particles.length = 0;
        this.pulses.length = 0;
        this.keys.clear();
        this.trailCanvas = null;
        this.trailCtx = null;
        this._sprites = null;
        this.initialized = false;
        super.destroy();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FlowToy };
}
