'use strict';

const BREATHE_TAU = Math.PI * 2;
const BREATHE_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const breatheClamp = (value, min, max) => Math.max(min, Math.min(max, value));
const breatheSmooth = (value) => {
    const t = breatheClamp(value, 0, 1);
    return t * t * (3 - 2 * t);
};

class BreatheToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.animated = true;
        this.patternOrder = ['4-4-6', '4-7-8'];
        this.patterns = {
            '4-4-6': {
                id: '4-4-6',
                label: '4 · 4 · 6',
                name: 'Balanced',
                phases: [
                    { name: 'Inhale', duration: 4, from: 0.22, to: 1 },
                    { name: 'Hold', duration: 4, from: 1, to: 1 },
                    { name: 'Exhale', duration: 6, from: 1, to: 0.22 }
                ]
            },
            '4-7-8': {
                id: '4-7-8',
                label: '4 · 7 · 8',
                name: 'Deep rest',
                phases: [
                    { name: 'Inhale', duration: 4, from: 0.22, to: 1 },
                    { name: 'Hold', duration: 7, from: 1, to: 1 },
                    { name: 'Exhale', duration: 8, from: 1, to: 0.22 }
                ]
            }
        };

        this.patternId = '4-4-6';
        this.pattern = this.patterns[this.patternId];
        this.phases = this.pattern.phases.slice();
        this.phaseIndex = 0;
        this.phase = 'Inhale';
        this.phaseDuration = 4;
        this.phaseTime = 0;
        this.phaseProgress = 0;
        this.remaining = 4;
        this.elapsed = 0;
        this.cycle = 0;
        this.running = false;
        this.time = 0;

        this.MAX_PARTICLES = 56;
        this.particles = [];
        this.liveRegion = null;
        this.initialized = false;
        this.activePointerId = null;
        this._ownsLiveRegion = false;
        this._seed = 0x4b726561;
        this._backgroundKey = '';
        this._backgroundGradient = null;
        this._tealGlow = null;
        this._violetGlow = null;
        this._vignette = null;
        this._sprites = null;
        this._seedParticles();
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    _seedParticles() {
        this.particles.length = 0;
        const count = this.width < 480 ? 34 : this.MAX_PARTICLES;
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: this._random() * Math.max(1, this.width),
                y: this._random() * Math.max(1, this.height),
                vx: (this._random() - 0.5) * 0.075,
                vy: -(0.018 + this._random() * 0.055),
                radius: 0.45 + this._random() * 1.25,
                alpha: 0.16 + this._random() * 0.42,
                phase: this._random() * BREATHE_TAU,
                tint: this._random() > 0.72 ? 1 : 0
            });
        }
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;
        this._ensureLiveRegion();
        this._ensureSprites();
        this.requestDraw();
    }

    _ensureLiveRegion() {
        if (typeof document === 'undefined' || !document.createElement) return;
        const host = this.canvas?.parentNode || document.body;
        let region = host?.querySelector?.('.breathe-phase');
        if (!region && document.querySelector) region = document.querySelector('.breathe-phase');
        this._ownsLiveRegion = false;

        if (!region) {
            region = document.createElement('div');
            region.className = 'breathe-phase';
            if (host?.appendChild) host.appendChild(region);
            else if (document.body?.appendChild) document.body.appendChild(region);
            else return;
            this._ownsLiveRegion = true;
        }

        region.setAttribute('role', 'status');
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'true');
        if (!region.id) region.id = 'breathe-phase-status';
        region.setAttribute('data-phase', this.phase.toLowerCase());
        region.setAttribute('data-pattern', this.patternId);
        if (region.textContent !== this.phase) region.textContent = this.phase;
        this.liveRegion = region;
    }

    _updateLiveRegion(announce) {
        if (announce && typeof window !== 'undefined') window.calmHaptics?.(5);
        if (this.liveRegion) {
            this.liveRegion.setAttribute('data-phase', this.phase.toLowerCase());
            this.liveRegion.setAttribute('data-pattern', this.patternId);
            // Screen readers receive one concise announcement per phase transition.
            if (announce && this.liveRegion.textContent !== this.phase) {
                this.liveRegion.textContent = this.phase;
            }
        }
        if (announce) {
            this._dispatch('breathe:phasechange', {
                phase: this.phase,
                phaseIndex: this.phaseIndex,
                patternId: this.patternId,
                remaining: this.remaining
            });
        }
    }

    _dispatch(name, detail) {
        if (typeof CustomEvent === 'undefined' || !this.canvas?.dispatchEvent) return;
        try {
            this.canvas.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
        } catch (_) {
            // Custom events are an integration enhancement, not required for play.
        }
    }

    _initAudio() {
        if (typeof window === 'undefined' || !window.audioManager) return;
        try {
            window.audioManager.init?.();
        } catch (_) {
            // Audio must never interrupt the breathing guide.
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

    start() {
        if (this.running) return false;
        this.running = true;
        this._initAudio();
        this._playAudio('playTink');
        this.requestDraw();
        return true;
    }

    pause() {
        if (!this.running) return false;
        this.running = false;
        this.requestDraw();
        return true;
    }

    toggle() {
        return this.running ? this.pause() : this.start();
    }

    reset() {
        this.running = false;
        this.elapsed = 0;
        this.cycle = 0;
        this.phaseTime = 0;
        this._setPhase(0, false);
        this.requestDraw();
    }

    setPattern(pattern) {
        let config = null;
        if (typeof pattern === 'string') {
            const normalized = pattern.toLowerCase().replace(/[\s_]/g, '-');
            const compact = normalized.replace(/-/g, '');
            config = this.patterns[normalized] || this.patterns[compact === '446' ? '4-4-6' : compact === '478' ? '4-7-8' : ''];
        } else if (pattern && typeof pattern === 'object') {
            const source = Array.isArray(pattern) ? pattern : pattern.phases;
            const durations = source ? null : {
                inhale: pattern.inhale,
                hold: pattern.hold,
                exhale: pattern.exhale,
                rest: pattern.rest
            };
            const rawPhases = source || (durations ? Object.entries(durations).map(([name, duration]) => ({ name, duration })) : []);
            const phases = [];
            const targets = { Inhale: [0.22, 1], Hold: [1, 1], Exhale: [1, 0.22], Rest: [0.22, 0.22] };
            for (const item of rawPhases) {
                if (!item || typeof item.name !== 'string') continue;
                const name = item.name.trim().charAt(0).toUpperCase() + item.name.trim().slice(1).toLowerCase();
                const duration = Number(item.duration);
                if (!targets[name] || !Number.isFinite(duration) || duration <= 0) continue;
                phases.push({
                    name,
                    duration: breatheClamp(duration, 0.25, 60),
                    from: targets[name][0],
                    to: targets[name][1]
                });
            }
            if (phases.length) {
                const label = phases.map((item) => String(item.duration)).join(' · ');
                config = { id: 'custom', label, name: 'Custom', phases };
            }
        }

        if (!config) return false;
        this.patternId = config.id;
        this.pattern = config;
        this.phases = config.phases.slice();
        this.elapsed = 0;
        this.cycle = 0;
        this.phaseTime = 0;
        this._setPhase(0, false);
        this._updateLiveRegion(false);
        this._dispatch('breathe:patternchange', { patternId: this.patternId, pattern: this.pattern });
        this.requestDraw();
        return true;
    }

    cyclePattern(direction = 1) {
        const current = this.patternOrder.indexOf(this.patternId);
        const step = direction < 0 ? -1 : 1;
        const index = current < 0 ? (step > 0 ? 0 : this.patternOrder.length - 1) :
            (current + step + this.patternOrder.length) % this.patternOrder.length;
        return this.setPattern(this.patternOrder[index]);
    }

    _setPhase(index, announce) {
        if (!this.phases.length) return;
        this.phaseIndex = (index + this.phases.length) % this.phases.length;
        const phase = this.phases[this.phaseIndex];
        this.phase = phase.name;
        this.phaseDuration = phase.duration;
        this.phaseProgress = breatheClamp(this.phaseTime / this.phaseDuration, 0, 1);
        this.remaining = Math.max(0, this.phaseDuration - this.phaseTime);
        this._updateLiveRegion(announce);
    }

    _advancePhase() {
        const next = this.phaseIndex + 1;
        if (next >= this.phases.length) this.cycle++;
        this._setPhase(next, true);
        this._playAudio('playTink');
    }

    _updateParticles(dt) {
        const margin = 14;
        for (const particle of this.particles) {
            particle.phase += 0.006 * dt;
            particle.x += (particle.vx + Math.sin(particle.phase) * 0.026) * dt;
            particle.y += (particle.vy + Math.cos(particle.phase * 0.73) * 0.018) * dt;
            if (particle.y < -margin) {
                particle.y = this.height + margin;
                particle.x = this._random() * this.width;
            }
            if (particle.x < -margin) particle.x = this.width + margin;
            if (particle.x > this.width + margin) particle.x = -margin;
        }
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? breatheClamp(dt, 0, 3600) : 1;
        this.time += step;
        this._updateParticles(step);
        if (!this.running || !this.phases.length) return;

        this.elapsed += step / 60;
        this.phaseTime += step / 60;
        let transitions = 0;
        while (this.phaseTime >= this.phaseDuration && transitions < 512) {
            this.phaseTime -= this.phaseDuration;
            this._advancePhase();
            transitions++;
        }
        this.phaseProgress = breatheClamp(this.phaseTime / this.phaseDuration, 0, 1);
        this.remaining = Math.max(0, this.phaseDuration - this.phaseTime);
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
        }
        this._backgroundKey = '';
        this.requestDraw();
    }

    _ensureSprites() {
        if (this._sprites || typeof document === 'undefined' || !document.createElement) return;
        const make = (inner, middle) => {
            const sprite = document.createElement('canvas');
            sprite.width = 48;
            sprite.height = 48;
            const ctx = sprite.getContext?.('2d');
            if (!ctx) return null;
            const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 23);
            glow.addColorStop(0, inner);
            glow.addColorStop(0.16, middle);
            glow.addColorStop(1, 'rgba(80, 180, 190, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, 48, 48);
            return sprite;
        };
        const teal = make('rgba(229, 255, 249, 0.95)', 'rgba(112, 231, 213, 0.38)');
        const violet = make('rgba(246, 237, 255, 0.92)', 'rgba(179, 145, 245, 0.34)');
        if (teal || violet) this._sprites = [teal, violet];
    }

    _radial(ctx, x0, y0, r0, x1, y1, r1, stops) {
        if (typeof ctx.createRadialGradient !== 'function') return null;
        const gradient = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
        for (const [offset, color] of stops) gradient.addColorStop(offset, color);
        return gradient;
    }

    _ensureBackground(ctx) {
        const key = `${ctx}:${this.width}:${this.height}`;
        if (this._backgroundKey === key) return;
        this._backgroundKey = key;
        this._backgroundGradient = typeof ctx.createLinearGradient === 'function'
            ? ctx.createLinearGradient(0, 0, this.width, this.height) : null;
        if (this._backgroundGradient) {
            this._backgroundGradient.addColorStop(0, '#07131d');
            this._backgroundGradient.addColorStop(0.52, '#071a22');
            this._backgroundGradient.addColorStop(1, '#0c0d1d');
        }
        const radius = Math.max(this.width, this.height) * 0.72;
        this._tealGlow = this._radial(ctx, this.width * 0.27, this.height * 0.25, 0,
            this.width * 0.3, this.height * 0.3, radius, [
                [0, 'rgba(60, 173, 166, 0.2)'],
                [0.55, 'rgba(31, 112, 119, 0.07)'],
                [1, 'rgba(5, 15, 24, 0)']
            ]);
        this._violetGlow = this._radial(ctx, this.width * 0.78, this.height * 0.72, 0,
            this.width * 0.75, this.height * 0.7, radius * 0.8, [
                [0, 'rgba(116, 91, 178, 0.16)'],
                [0.6, 'rgba(69, 54, 128, 0.05)'],
                [1, 'rgba(8, 10, 24, 0)']
            ]);
        this._vignette = this._radial(ctx, this.width / 2, this.height * 0.43,
            Math.min(this.width, this.height) * 0.2,
            this.width / 2, this.height * 0.45, Math.max(this.width, this.height) * 0.72, [
                [0, 'rgba(1, 5, 12, 0)'],
                [0.7, 'rgba(1, 5, 12, 0.08)'],
                [1, 'rgba(1, 5, 12, 0.48)']
            ]);
    }

    _layout() {
        const compact = this.height < 420;
        const maxOrbRadius = Math.max(28, Math.min(this.width * 0.17, this.height * 0.17, 124));
        const ringRadius = maxOrbRadius * (compact ? 1.75 : 2.05);
        const centerY = this.height * (compact ? 0.37 : 0.36);
        const textY = Math.min(this.height - 70, centerY + ringRadius + (compact ? 30 : 48));
        return {
            centerX: this.width / 2,
            centerY,
            maxOrbRadius,
            ringRadius,
            textY,
            phaseFont: breatheClamp(Math.min(this.width, this.height) * 0.075, 26, 42),
            smallFont: breatheClamp(Math.min(this.width, this.height) * 0.018, 10, 13)
        };
    }

    _breathAmount() {
        if (!this.running) return 0.28 + Math.sin(this.time * 0.018) * 0.025;
        const phase = this.phases[this.phaseIndex];
        if (!phase) return 0.28;
        const eased = breatheSmooth(this.phaseProgress);
        return phase.from + (phase.to - phase.from) * eased;
    }

    _drawBackground(ctx) {
        this._ensureBackground(ctx);
        ctx.fillStyle = this._backgroundGradient || '#07131d';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        if (this._tealGlow) {
            ctx.fillStyle = this._tealGlow;
            ctx.fillRect(0, 0, this.width, this.height);
        }
        if (this._violetGlow) {
            ctx.fillStyle = this._violetGlow;
            ctx.fillRect(0, 0, this.width, this.height);
        }
        ctx.restore();
        if (this._vignette) {
            ctx.fillStyle = this._vignette;
            ctx.fillRect(0, 0, this.width, this.height);
        }
    }

    _drawParticles(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const particle of this.particles) {
            const shimmer = 0.72 + Math.sin(particle.phase * 1.4) * 0.28;
            ctx.globalAlpha = particle.alpha * shimmer;
            const sprite = this._sprites?.[particle.tint];
            if (sprite) {
                const size = particle.radius * 7;
                ctx.drawImage(sprite, particle.x - size / 2, particle.y - size / 2, size, size);
            } else {
                ctx.fillStyle = particle.tint ? '#c9b5f4' : '#b7efe4';
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.radius, 0, BREATHE_TAU);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    _drawOrb(ctx, layout, breath) {
        const { centerX: x, centerY: y, maxOrbRadius, ringRadius } = layout;
        const radius = maxOrbRadius * (0.64 + breath * 0.36);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const halo = this._radial(ctx, x, y, radius * 0.15, x, y, radius * 3.2, [
            [0, `rgba(139, 244, 226, ${0.2 + breath * 0.12})`],
            [0.36, 'rgba(75, 191, 184, 0.09)'],
            [0.7, 'rgba(126, 105, 206, 0.035)'],
            [1, 'rgba(80, 120, 190, 0)']
        ]);
        if (halo) {
            ctx.fillStyle = halo;
            ctx.fillRect(x - radius * 3.2, y - radius * 3.2, radius * 6.4, radius * 6.4);
        }

        for (let i = 0; i < 3; i++) {
            const orbit = ringRadius * (0.64 + i * 0.2);
            ctx.beginPath();
            ctx.arc(x, y, orbit, 0, BREATHE_TAU);
            ctx.strokeStyle = i === 1 ? 'rgba(181, 157, 235, 0.1)' : 'rgba(157, 231, 221, 0.09)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.32);
        ctx.beginPath();
        ctx.ellipse(0, 0, ringRadius * 1.04, ringRadius * 0.34, 0, 0.2, Math.PI * 1.45);
        ctx.strokeStyle = 'rgba(178, 223, 226, 0.12)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();

        const surface = this._radial(ctx, x - radius * 0.3, y - radius * 0.34, radius * 0.03,
            x, y, radius * 1.06, [
                [0, 'rgba(246, 255, 251, 0.98)'],
                [0.16, 'rgba(205, 255, 243, 0.82)'],
                [0.42, 'rgba(112, 220, 204, 0.4)'],
                [0.72, 'rgba(105, 131, 202, 0.18)'],
                [0.9, 'rgba(155, 119, 217, 0.08)'],
                [1, 'rgba(110, 145, 210, 0)']
            ]);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, BREATHE_TAU);
        ctx.fillStyle = surface || 'rgba(166, 236, 222, 0.55)';
        ctx.fill();

        const rim = this._radial(ctx, x - radius * 0.5, y - radius * 0.55, radius * 0.55,
            x, y, radius, [
                [0, 'rgba(244, 255, 252, 0.7)'],
                [0.55, 'rgba(197, 255, 243, 0.08)'],
                [1, 'rgba(194, 169, 255, 0.42)']
            ]);
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.972, 0, BREATHE_TAU);
        ctx.strokeStyle = rim || 'rgba(211, 255, 246, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(x - radius * 0.25, y - radius * 0.34, radius * 0.27, radius * 0.12, -0.55, 0, BREATHE_TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, ringRadius, 0, BREATHE_TAU);
        ctx.strokeStyle = 'rgba(173, 221, 221, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
        const start = -Math.PI / 2;
        const end = start + BREATHE_TAU * Math.max(0.001, this.phaseProgress);
        const progressGradient = typeof ctx.createLinearGradient === 'function'
            ? ctx.createLinearGradient(x - ringRadius, y - ringRadius, x + ringRadius, y + ringRadius) : null;
        if (progressGradient) {
            progressGradient.addColorStop(0, '#b8f4e8');
            progressGradient.addColorStop(0.6, '#80cfd5');
            progressGradient.addColorStop(1, '#b8a0ed');
        }
        ctx.beginPath();
        ctx.arc(x, y, ringRadius, start, end);
        ctx.strokeStyle = progressGradient || 'rgba(167, 235, 225, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + Math.cos(end) * ringRadius, y + Math.sin(end) * ringRadius, 2.2, 0, BREATHE_TAU);
        ctx.fillStyle = '#e0fff7';
        ctx.fill();
        ctx.restore();
    }

    _drawText(ctx, layout) {
        const { centerX: x, textY, phaseFont, smallFont } = layout;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const enginePaused = Boolean(this.engine?.paused);
        if (!this.running || enginePaused) {
            ctx.font = `600 ${smallFont}px ${BREATHE_FONT}`;
            ctx.fillStyle = 'rgba(190, 218, 218, 0.56)';
            ctx.fillText(enginePaused && this.running ? 'PAUSED' : 'READY WHEN YOU ARE', x, textY - phaseFont * 0.82);
        }
        ctx.font = `300 ${phaseFont}px ${BREATHE_FONT}`;
        ctx.fillStyle = 'rgba(237, 253, 249, 0.96)';
        ctx.fillText(this.phase, x, textY);
        ctx.font = `400 ${smallFont}px ${BREATHE_FONT}`;
        ctx.fillStyle = 'rgba(180, 211, 213, 0.66)';
        const seconds = Math.max(1, Math.ceil(this.remaining));
        ctx.fillText(`${seconds} ${seconds === 1 ? 'second' : 'seconds'}  ·  ${this.pattern.label}`, x, textY + phaseFont * 0.82);

        if (this.height > 330) {
            ctx.font = `500 ${Math.max(9, smallFont - 1)}px ${BREATHE_FONT}`;
            ctx.fillStyle = 'rgba(169, 199, 203, 0.42)';
            const hint = this.running && !enginePaused ? 'SPACE / ENTER TO PAUSE' : 'SPACE / ENTER TO BEGIN';
            ctx.fillText(hint, x, this.height - 22);
            if (this.width > 560) {
                ctx.textAlign = 'right';
                ctx.fillText('← →  PATTERN   ·   HOME  RESET', this.width - 24, this.height - 22);
            }
        }
        ctx.restore();
    }

    draw(ctx) {
        if (!ctx || typeof ctx.fillRect !== 'function') return;
        ctx.save();
        this._drawBackground(ctx);
        this._drawParticles(ctx);
        const layout = this._layout();
        this._drawOrb(ctx, layout, this._breathAmount());
        this._drawText(ctx, layout);
        ctx.restore();
    }

    handlePointerDown(e) {
        if (!e || this.activePointerId !== null) return;
        if (e.pointerType === 'mouse' && typeof e.buttons === 'number' && !(e.buttons & 1)) return;
        this.activePointerId = e.pointerId ?? null;
        this.toggle();
    }

    handlePointerMove() {}

    handlePointerUp(e) {
        if (this.activePointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        this.activePointerId = null;
    }

    handleKeyDown(e) {
        if (!e || !this.isGameplayKeyTarget(e) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        const key = e.key;
        if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
            e.preventDefault();
            if (!e.repeat) this.toggle();
        } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
            e.preventDefault();
            this.cyclePattern(-1);
        } else if (key === 'ArrowRight' || key === 'ArrowDown') {
            e.preventDefault();
            this.cyclePattern(1);
        } else if (key === 'Home') {
            e.preventDefault();
            this.reset();
        }
    }

    handleInterrupt() {
        this.activePointerId = null;
    }

    destroy() {
        if (this.liveRegion && this._ownsLiveRegion) this.liveRegion.remove?.();
        this.liveRegion = null;
        this._ownsLiveRegion = false;
        this.initialized = false;
        this.particles.length = 0;
        super.destroy();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BreatheToy };
}
