'use strict';

const SHATTER_FONT_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const SHATTER_TAU = Math.PI * 2;
const SHATTER_MAX_CRACKS = 4;
const SHATTER_MAX_SHARDS = 108;
const SHATTER_MAX_WAVES = 3;

const shatterClamp = (value, min, max) => Math.max(min, Math.min(max, value));
const shatterEaseOut = (value) => 1 - Math.pow(1 - shatterClamp(value, 0, 1), 3);

class ShatterToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.activeCracks = [];
        this.glassShards = [];
        this.crackCount = 0;
        this.isShattered = false;
        this.objectTypes = ['bottle', 'tumbler', 'plate', 'wineglass', 'bulb', 'flask'];
        this.currentObjIndex = 0;
        this.lastImpact = { x: this.width / 2, y: this.height / 2 };

        this.shockwaves = [];
        this.dust = [];
        this._time = 0;
        this._entryAge = 30;
        this._shatterAge = 0;
        this._flash = null;
        this._shakeAge = 100;
        this._shakeLife = 18;
        this._shakeStrength = 0;

        // The expensive museum lighting and glass textures are rendered once,
        // then reused as procedural Canvas layers.
        this._sceneLayer = null;
        this._sceneKey = '';
        this._glassSprites = null;
        this._glowSprite = null;
        this._causticSprite = null;

        for (let i = 0; i < 26; i++) {
            this.dust.push({
                x: this._hash(i + 1) * this.width,
                y: this._hash(i + 41) * this.height,
                vx: (this._hash(i + 81) - 0.5) * 0.035,
                vy: -(0.025 + this._hash(i + 121) * 0.055),
                radius: 0.45 + this._hash(i + 161) * 0.85,
                phase: this._hash(i + 201) * SHATTER_TAU,
                alpha: 0.25 + this._hash(i + 241) * 0.5
            });
        }
    }

    _getNavPadding() {
        if (typeof document === 'undefined') return 110;
        const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-pad'));
        return Number.isFinite(value) ? value : 110;
    }

    getObjectScale() {
        let scale = Math.max(0.5, Math.min(1.1, this.width / 380, this.height / 470));
        if (this.height < 500) {
            const usable = Math.max(120, this.height - this._getNavPadding() - 130);
            scale = Math.min(scale, Math.max(0.45, usable / 284));
        }
        return scale;
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        const shardScale = (sx + sy) * 0.5;
        super.resize(width, height);

        // Crack points are deliberately stored in object-local coordinates.
        // They stay attached to the glass when the viewport or entry scale changes.
        for (const shard of this.glassShards) {
            shard.x *= sx;
            shard.y *= sy;
            shard.vx *= sx;
            shard.vy *= sy;
            for (const point of shard.pts) {
                point.x *= shardScale;
                point.y *= shardScale;
            }
            for (const point of shard.trail || []) {
                point.x *= sx;
                point.y *= sy;
            }
        }
        for (const wave of this.shockwaves) {
            wave.x *= sx;
            wave.y *= sy;
            wave.maxRadius *= shardScale;
        }
        if (this._flash) {
            this._flash.x *= sx;
            this._flash.y *= sy;
            this._flash.radius *= shardScale;
        }
        for (const mote of this.dust) {
            mote.x *= sx;
            mote.y *= sy;
        }
        this.lastImpact.x *= sx;
        this.lastImpact.y *= sy;
        this._sceneLayer = null;
        this._sceneKey = '';
        this.requestDraw();
    }

    defineGlassPath(ctx, cx, cy, type) {
        ctx.beginPath();
        if (type === 'bottle') {
            ctx.moveTo(cx - 35, cy - 142);
            ctx.lineTo(cx + 35, cy - 142);
            ctx.quadraticCurveTo(cx + 39, cy - 142, cx + 39, cy - 137);
            ctx.lineTo(cx + 39, cy - 104);
            ctx.bezierCurveTo(cx + 39, cy - 84, cx + 47, cy - 70, cx + 47, cy - 48);
            ctx.lineTo(cx + 47, cy + 127);
            ctx.quadraticCurveTo(cx + 47, cy + 142, cx + 31, cy + 142);
            ctx.lineTo(cx - 31, cy + 142);
            ctx.quadraticCurveTo(cx - 47, cy + 142, cx - 47, cy + 127);
            ctx.lineTo(cx - 47, cy - 48);
            ctx.bezierCurveTo(cx - 47, cy - 70, cx - 39, cy - 84, cx - 39, cy - 104);
            ctx.lineTo(cx - 39, cy - 137);
            ctx.quadraticCurveTo(cx - 39, cy - 142, cx - 35, cy - 142);
            ctx.closePath();
        } else if (type === 'tumbler') {
            ctx.moveTo(cx - 54, cy - 78);
            ctx.lineTo(cx + 54, cy - 78);
            ctx.lineTo(cx + 44, cy + 69);
            ctx.quadraticCurveTo(cx + 44, cy + 78, cx + 35, cy + 78);
            ctx.lineTo(cx - 35, cy + 78);
            ctx.quadraticCurveTo(cx - 44, cy + 78, cx - 44, cy + 69);
            ctx.closePath();
        } else if (type === 'plate') {
            ctx.arc(cx, cy, 130, 0, SHATTER_TAU);
            ctx.closePath();
        } else if (type === 'wineglass') {
            ctx.moveTo(cx - 57, cy - 112);
            ctx.lineTo(cx + 57, cy - 112);
            ctx.bezierCurveTo(cx + 57, cy - 64, cx + 47, cy - 29, cx + 10, cy - 18);
            ctx.lineTo(cx + 7, cy + 94);
            ctx.quadraticCurveTo(cx + 7, cy + 100, cx + 14, cy + 101);
            ctx.lineTo(cx + 48, cy + 108);
            ctx.quadraticCurveTo(cx + 56, cy + 112, cx + 48, cy + 115);
            ctx.lineTo(cx - 48, cy + 115);
            ctx.quadraticCurveTo(cx - 56, cy + 112, cx - 48, cy + 108);
            ctx.lineTo(cx - 14, cy + 101);
            ctx.quadraticCurveTo(cx - 7, cy + 100, cx - 7, cy + 94);
            ctx.lineTo(cx - 10, cy - 18);
            ctx.bezierCurveTo(cx - 47, cy - 29, cx - 57, cy - 64, cx - 57, cy - 112);
            ctx.closePath();
        } else if (type === 'bulb') {
            ctx.moveTo(cx - 24, cy + 100);
            ctx.lineTo(cx + 24, cy + 100);
            ctx.lineTo(cx + 24, cy + 54);
            ctx.bezierCurveTo(cx + 30, cy + 40, cx + 42, cy + 30, cx + 53, cy + 16);
            ctx.bezierCurveTo(cx + 78, cy - 10, cx + 80, cy - 58, cx + 59, cy - 91);
            ctx.bezierCurveTo(cx + 40, cy - 122, cx + 12, cy - 137, cx - 13, cy - 132);
            ctx.bezierCurveTo(cx - 46, cy - 127, cx - 72, cy - 101, cx - 78, cy - 68);
            ctx.bezierCurveTo(cx - 86, cy - 29, cx - 68, cy + 9, cx - 47, cy + 26);
            ctx.bezierCurveTo(cx - 35, cy + 37, cx - 24, cy + 43, cx - 24, cy + 54);
            ctx.closePath();
        } else if (type === 'flask') {
            ctx.moveTo(cx - 23, cy - 116);
            ctx.lineTo(cx + 23, cy - 116);
            ctx.lineTo(cx + 23, cy - 58);
            ctx.lineTo(cx + 80, cy + 91);
            ctx.quadraticCurveTo(cx + 83, cy + 116, cx + 57, cy + 116);
            ctx.lineTo(cx - 57, cy + 116);
            ctx.quadraticCurveTo(cx - 83, cy + 116, cx - 80, cy + 91);
            ctx.lineTo(cx - 23, cy - 58);
            ctx.closePath();
        }
    }

    update(dt) {
        const step = Number.isFinite(dt) ? Math.max(0, dt) : 1;
        this._time += step;
        this._entryAge = Math.min(30, this._entryAge + step);
        this._shakeAge += step;
        if (this.isShattered) this._shatterAge += step;

        for (const crack of this.activeCracks) {
            crack.progress = Math.min(1, crack.progress + crack.speed * step);
            const delays = crack.delays || [];
            for (let i = 0; i < crack.paths.length; i++) {
                const path = crack.paths[i];
                const delay = delays[i] || 0;
                const reveal = shatterClamp((crack.progress - delay) / (1 - delay), 0, 1);
                path.reveal = reveal * (path.length - 1);
            }
        }

        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            this.shockwaves[i].age += step;
            if (this.shockwaves[i].age >= this.shockwaves[i].life) this.shockwaves.splice(i, 1);
        }
        if (this._flash) {
            this._flash.age += step;
            if (this._flash.age >= this._flash.life) this._flash = null;
        }

        for (let i = this.glassShards.length - 1; i >= 0; i--) {
            const shard = this.glassShards[i];
            if (!Number.isFinite(shard.age)) shard.age = 0;
            if (!Number.isFinite(shard.life)) shard.life = 120;
            if (!Array.isArray(shard.trail) || !shard.trail.length) {
                shard.trail = [{ x: shard.x, y: shard.y }, { x: shard.x, y: shard.y }, { x: shard.x, y: shard.y }, { x: shard.x, y: shard.y }];
                shard.trailIndex = 0;
                shard.trailTick = 0;
            }
            if (!Number.isFinite(shard.trailIndex)) shard.trailIndex = 0;
            if (!Number.isFinite(shard.trailTick)) shard.trailTick = 0;
            shard.age += step;
            if (shard.age < 0) continue;

            const progress = shatterClamp(shard.age / shard.life, 0, 1);
            shard.alpha = 1 - progress * progress * (3 - 2 * progress);
            if (progress >= 1) {
                this.glassShards.splice(i, 1);
                continue;
            }

            const drag = Math.max(0, 1 - 0.006 * step);
            shard.vx *= drag;
            shard.vy = shard.vy * drag + 0.16 * step;
            shard.x += shard.vx * step;
            shard.y += shard.vy * step;
            shard.rot += shard.vrot * step;

            shard.trailTick += step;
            if (shard.trailTick >= 2) {
                shard.trailTick -= 2;
                shard.trailIndex = (shard.trailIndex + 1) % shard.trail.length;
                const point = shard.trail[shard.trailIndex];
                point.x = shard.x;
                point.y = shard.y;
            }
        }

        for (const mote of this.dust) {
            mote.phase += 0.004 * step;
            mote.x += (mote.vx + Math.sin(mote.phase) * 0.006) * step;
            mote.y += mote.vy * step;
            if (mote.y < -8) {
                mote.y = this.height + 8;
                mote.x = this._hash(Math.floor(this._time) + mote.phase * 100) * this.width;
            }
            if (mote.x < -8) mote.x = this.width + 8;
            if (mote.x > this.width + 8) mote.x = -8;
        }
    }

    draw(ctx) {
        if (!ctx) return;
        const layout = this._getLayout();
        const entry = shatterEaseOut(this._entryAge / 26);
        const entryScale = 0.94 + entry * 0.06;
        const type = this.objectTypes[this.currentObjIndex];

        ctx.save();
        ctx.fillStyle = '#080f14';
        ctx.fillRect(0, 0, this.width, this.height);

        if (this._shakeAge < this._shakeLife) {
            const decay = Math.pow(1 - this._shakeAge / this._shakeLife, 2);
            const amount = this._shakeStrength * decay;
            ctx.translate(
                Math.sin(this._shakeAge * 2.31) * amount,
                Math.cos(this._shakeAge * 2.83) * amount * 0.65
            );
        }

        if (this._ensureSceneLayer()) {
            ctx.drawImage(this._sceneLayer, 0, 0, this.width, this.height);
        } else {
            this._drawScene(ctx);
        }

        this._drawDust(ctx);
        this._drawCaustic(ctx, layout, entry, entryScale);

        if (!this.isShattered) {
            this._drawObject(ctx, layout, type, entry, entryScale);
        }
        this._drawShockwaves(ctx);
        this._drawShards(ctx);
        this._drawFlash(ctx);
        ctx.restore();

        this._drawInterface(ctx, layout, type, entry);
    }

    handlePointerDown(e) {
        this._initAudio();
        const event = e || {};
        if (Number.isFinite(event.x) && Number.isFinite(event.y)) {
            this.lastImpact = { x: event.x, y: event.y };
        }

        if (this.isShattered) {
            this.isShattered = false;
            this.activeCracks = [];
            this.crackCount = 0;
            this.glassShards = [];
            this.shockwaves = [];
            this._flash = null;
            this._shatterAge = 0;
            this._entryAge = this.engine && this.engine.paused ? 30 : 0;
            this.currentObjIndex = (this.currentObjIndex + 1) % this.objectTypes.length;
            this.requestDraw();
            return;
        }

        this.crackCount++;
        if (this.crackCount >= 4) {
            this._playAudio('playShatter');
            if (typeof window !== 'undefined') window.calmHaptics?.([12, 25, 18]);
            this.isShattered = true;
            this.activeCracks = [];
            this.crackCount = 0;
            this._shatterAge = 0;
            this._flash = {
                x: this.lastImpact.x,
                y: this.lastImpact.y,
                age: 0,
                life: 11,
                radius: 125 * this.getObjectScale()
            };
            this.shockwaves.push({
                x: this.lastImpact.x,
                y: this.lastImpact.y,
                age: 0,
                life: 27,
                maxRadius: 195 * this.getObjectScale(),
                strength: 0.9
            });
            if (this.shockwaves.length > SHATTER_MAX_WAVES) this.shockwaves.shift();
            this._shakeStrength = 2.8 * this.getObjectScale();
            this._shakeAge = 0;
            this._spawnShards(this.lastImpact.x, this.lastImpact.y);
            this.requestDraw();
            return;
        }

        this._playAudio('playTink');
        if (typeof window !== 'undefined') window.calmHaptics?.(11);
        this._addCrack(this.lastImpact.x, this.lastImpact.y);
        this.requestDraw();
    }

    handleKeyDown(e) {
        if (!e || !this.isGameplayKeyTarget(e) || (e.key !== ' ' && e.key !== 'Enter')) return;
        e.preventDefault();
        const layout = this._getLayout();
        const type = this.objectTypes[this.currentObjIndex];
        const focusOffsets = { tumbler: 0, plate: 0, wineglass: -42, bulb: -38, flask: -12, bottle: 0 };
        const focusY = layout.cy + (focusOffsets[type] || 0) * layout.scale;
        this.handlePointerDown({ x: layout.cx, y: focusY });
    }

    _hash(value) {
        const result = Math.sin(value * 127.1 + 311.7) * 43758.5453123;
        return result - Math.floor(result);
    }

    _getPixelRatio() {
        return typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.5) : 1;
    }

    _getMetrics(type) {
        switch (type) {
            case 'bottle': return { halfWidth: 47, top: -142, bottom: 142, base: 142 };
            case 'tumbler': return { halfWidth: 54, top: -78, bottom: 78, base: 78 };
            case 'plate': return { halfWidth: 130, top: -130, bottom: 130, base: 130 };
            case 'wineglass': return { halfWidth: 57, top: -112, bottom: 115, base: 115 };
            case 'bulb': return { halfWidth: 80, top: -137, bottom: 100, base: 100 };
            case 'flask': return { halfWidth: 83, top: -116, bottom: 116, base: 116 };
            default: return { halfWidth: 54, top: -78, bottom: 78, base: 78 };
        }
    }

    _getLayout() {
        const type = this.objectTypes[this.currentObjIndex];
        const metrics = this._getMetrics(type);
        const scale = this.getObjectScale();
        const navPadding = this._getNavPadding();
        const baseY = Math.min(
            this.height * (this.height < 500 ? 0.7 : 0.72),
            this.height - navPadding - (this.height < 500 ? 38 : 64)
        );
        return {
            type,
            metrics,
            scale,
            cx: this.width / 2,
            cy: baseY - metrics.base * scale,
            baseY,
            floorY: Math.min(this.height - 46, baseY + 82 * scale)
        };
    }

    _createLayer(width, height, dpr = 1) {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(width * dpr));
        canvas.height = Math.max(1, Math.ceil(height * dpr));
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { canvas, ctx };
    }

    _ensureSceneLayer() {
        // The lighting is deliberately soft; a capped cache avoids a very large
        // full-screen backing store on high-DPR or oversized displays.
        const dpr = Math.min(this._getPixelRatio(), 1.5, 2048 / Math.max(this.width, this.height));
        const key = `${Math.round(this.width)}x${Math.round(this.height)}x${dpr}x${this.currentObjIndex}x${Math.round(this._getNavPadding())}`;
        if (this._sceneLayer && this._sceneKey === key) return true;
        const layer = this._createLayer(this.width, this.height, dpr);
        if (!layer) {
            this._sceneLayer = null;
            this._sceneKey = '';
            return false;
        }
        this._drawScene(layer.ctx);
        this._sceneLayer = layer.canvas;
        this._sceneKey = key;
        return true;
    }

    _drawScene(ctx) {
        const { cx, baseY, scale, floorY } = this._getLayout();
        const width = this.width;
        const height = this.height;
        ctx.fillStyle = '#080f14';
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(cx, height * 0.34);
        ctx.scale(1, 1.12);
        const spotlight = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(width * 0.66, height * 0.72));
        spotlight.addColorStop(0, '#2a4147');
        spotlight.addColorStop(0.34, '#1a2e35');
        spotlight.addColorStop(0.7, '#0d1a21');
        spotlight.addColorStop(1, '#070e13');
        ctx.fillStyle = spotlight;
        ctx.fillRect(-width, -height, width * 2, height * 2);
        ctx.restore();

        const cone = ctx.createLinearGradient(0, 0, 0, floorY);
        cone.addColorStop(0, 'rgba(206, 235, 226, 0.035)');
        cone.addColorStop(0.65, 'rgba(183, 220, 213, 0.018)');
        cone.addColorStop(1, 'rgba(183, 220, 213, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(cx - width * 0.07, 0);
        ctx.lineTo(cx + width * 0.07, 0);
        ctx.lineTo(cx + width * 0.38, floorY);
        ctx.lineTo(cx - width * 0.38, floorY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(190, 217, 213, 0.018)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 7; i++) {
            const x = width * i / 7;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, floorY);
            ctx.stroke();
        }

        const floor = ctx.createLinearGradient(0, floorY - 30, 0, height);
        floor.addColorStop(0, 'rgba(19, 31, 35, 0)');
        floor.addColorStop(0.28, 'rgba(20, 31, 34, 0.76)');
        floor.addColorStop(1, 'rgba(7, 13, 17, 0.98)');
        ctx.fillStyle = floor;
        ctx.fillRect(0, floorY - 30, width, height - floorY + 30);
        ctx.strokeStyle = 'rgba(173, 205, 200, 0.055)';
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(width, floorY);
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, floorY + 8);
        ctx.scale(1, 0.2);
        const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(150, width * 0.34));
        pool.addColorStop(0, 'rgba(116, 161, 153, 0.12)');
        pool.addColorStop(0.5, 'rgba(82, 120, 115, 0.045)');
        pool.addColorStop(1, 'rgba(60, 90, 88, 0)');
        ctx.fillStyle = pool;
        ctx.fillRect(-width, -width, width * 2, width * 2);
        ctx.restore();

        const rx = 158 * scale;
        const topY = baseY + 6;
        const topRy = 25 * scale;
        const bottomY = baseY + 73 * scale;

        ctx.save();
        ctx.translate(cx, topY + 13 * scale);
        ctx.scale(1, 0.24);
        const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.35);
        shadow.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
        shadow.addColorStop(0.58, 'rgba(0, 0, 0, 0.3)');
        shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shadow;
        ctx.fillRect(-rx * 1.5, -rx * 1.5, rx * 3, rx * 3);
        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(cx - rx, topY);
        ctx.lineTo(cx - rx + 3 * scale, bottomY - 9 * scale);
        ctx.quadraticCurveTo(cx - rx + 5 * scale, bottomY, cx - rx + 28 * scale, bottomY + 3 * scale);
        ctx.lineTo(cx + rx - 28 * scale, bottomY + 3 * scale);
        ctx.quadraticCurveTo(cx + rx - 5 * scale, bottomY, cx + rx - 3 * scale, bottomY - 9 * scale);
        ctx.lineTo(cx + rx, topY);
        ctx.closePath();
        const stone = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
        stone.addColorStop(0, '#111c20');
        stone.addColorStop(0.22, '#263235');
        stone.addColorStop(0.52, '#1b272a');
        stone.addColorStop(0.82, '#121d21');
        stone.addColorStop(1, '#0b1519');
        ctx.fillStyle = stone;
        ctx.fill();

        ctx.save();
        ctx.clip();
        const stoneShade = ctx.createLinearGradient(0, topY, 0, bottomY);
        stoneShade.addColorStop(0, 'rgba(177, 199, 192, 0.07)');
        stoneShade.addColorStop(0.45, 'rgba(0, 0, 0, 0.04)');
        stoneShade.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
        ctx.fillStyle = stoneShade;
        ctx.fillRect(cx - rx, topY, rx * 2, bottomY - topY + 8);
        for (let i = 0; i < 74; i++) {
            const x = cx - rx + this._hash(i + 501) * rx * 2;
            const y = topY + this._hash(i + 601) * (bottomY - topY);
            const size = 0.35 + this._hash(i + 701) * 1.1;
            ctx.fillStyle = i % 3 === 0 ? 'rgba(211, 222, 211, 0.075)' : 'rgba(0, 0, 0, 0.12)';
            ctx.fillRect(x, y, size, size);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.ellipse(cx, topY, rx, topRy, 0, 0, SHATTER_TAU);
        const topStone = ctx.createRadialGradient(cx - rx * 0.25, topY - topRy * 0.35, 0, cx, topY, rx);
        topStone.addColorStop(0, '#3a4645');
        topStone.addColorStop(0.48, '#2a3737');
        topStone.addColorStop(1, '#162225');
        ctx.fillStyle = topStone;
        ctx.fill();
        ctx.strokeStyle = 'rgba(193, 216, 207, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, topY + 1, rx * 0.93, topRy * 0.78, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.strokeStyle = 'rgba(218, 232, 220, 0.1)';
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, baseY + 3);
        ctx.scale(1, 0.18);
        const contact = ctx.createRadialGradient(0, 0, 0, 0, 0, 92 * scale);
        contact.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
        contact.addColorStop(0.5, 'rgba(0, 0, 0, 0.2)');
        contact.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = contact;
        ctx.fillRect(-100 * scale, -100 * scale, 200 * scale, 200 * scale);
        ctx.restore();

        const vignette = ctx.createRadialGradient(cx, height * 0.46, Math.min(width, height) * 0.22, cx, height * 0.46, Math.max(width, height) * 0.72);
        vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.08)');
        vignette.addColorStop(1, 'rgba(0, 0, 0, 0.56)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);

        for (let i = 0; i < 240; i++) {
            const x = this._hash(i + 801) * width;
            const y = this._hash(i + 1101) * height;
            ctx.fillStyle = i % 2 ? 'rgba(225, 237, 226, 0.018)' : 'rgba(0, 0, 0, 0.035)';
            ctx.fillRect(x, y, 0.7, 0.7);
        }
    }

    _ensureGlassSprites() {
        if (this._glassSprites) return;
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
        this._glassSprites = Object.create(null);
    }

    _getGlassSprite(type) {
        this._ensureGlassSprites();
        if (!this._glassSprites) return null;
        if (this._glassSprites[type]) return this._glassSprites[type];
        const layer = this._createLayer(360, 360, 2);
        if (!layer) return null;
        layer.ctx.translate(180, 180);
        this._buildGlassSprite(layer.ctx, type);
        this._glassSprites[type] = layer.canvas;
        return layer.canvas;
    }

    _buildGlassSprite(ctx, type) {
        ctx.save();
        this.defineGlassPath(ctx, 0, 0, type);
        ctx.clip();

        const glass = ctx.createLinearGradient(-115, -150, 115, 150);
        glass.addColorStop(0, 'rgba(75, 142, 154, 0.2)');
        glass.addColorStop(0.18, 'rgba(191, 235, 233, 0.13)');
        glass.addColorStop(0.43, 'rgba(231, 251, 245, 0.23)');
        glass.addColorStop(0.61, 'rgba(106, 169, 176, 0.12)');
        glass.addColorStop(0.84, 'rgba(21, 58, 67, 0.3)');
        glass.addColorStop(1, 'rgba(151, 217, 218, 0.17)');
        ctx.fillStyle = glass;
        ctx.fillRect(-180, -180, 360, 360);

        const bloom = ctx.createRadialGradient(-28, -65, 3, -5, -30, 185);
        bloom.addColorStop(0, 'rgba(220, 250, 242, 0.2)');
        bloom.addColorStop(0.48, 'rgba(151, 216, 213, 0.07)');
        bloom.addColorStop(1, 'rgba(84, 151, 159, 0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(-180, -180, 360, 360);
        this._drawGlassInterior(ctx, type);
        ctx.restore();

        ctx.save();
        this.defineGlassPath(ctx, 0, 0, type);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(139, 230, 231, 0.32)';
        ctx.shadowBlur = 11;
        ctx.strokeStyle = 'rgba(128, 218, 224, 0.12)';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(178, 231, 231, 0.56)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(241, 255, 251, 0.88)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
        this._drawGlassEdgeHighlights(ctx, type);
    }

    _drawGlassInterior(ctx, type) {
        if (type === 'plate') {
            const disc = ctx.createRadialGradient(-28, -38, 4, 0, 0, 137);
            disc.addColorStop(0, 'rgba(229, 251, 244, 0.22)');
            disc.addColorStop(0.58, 'rgba(148, 208, 208, 0.1)');
            disc.addColorStop(0.84, 'rgba(200, 239, 232, 0.2)');
            disc.addColorStop(1, 'rgba(70, 135, 148, 0.26)');
            ctx.fillStyle = disc;
            ctx.fillRect(-135, -135, 270, 270);

            for (let i = 0; i < 12; i++) {
                const a = i * SHATTER_TAU / 12;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, 127, a, a + SHATTER_TAU / 24);
                ctx.closePath();
                ctx.fillStyle = i % 2 ? 'rgba(222, 249, 241, 0.025)' : 'rgba(23, 70, 82, 0.035)';
                ctx.fill();
            }

            const reflection = ctx.createLinearGradient(-130, -130, 20, 130);
            reflection.addColorStop(0, 'rgba(255, 255, 255, 0)');
            reflection.addColorStop(0.42, 'rgba(241, 255, 249, 0.16)');
            reflection.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
            reflection.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = reflection;
            ctx.beginPath();
            ctx.moveTo(-155, -58);
            ctx.lineTo(-86, -155);
            ctx.lineTo(-18, -155);
            ctx.lineTo(-87, 155);
            ctx.lineTo(-150, 155);
            ctx.closePath();
            ctx.fill();

            for (const radius of [123, 112, 96, 78]) {
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0, SHATTER_TAU);
                ctx.strokeStyle = radius === 112 ? 'rgba(230, 253, 245, 0.34)' : 'rgba(185, 229, 226, 0.16)';
                ctx.lineWidth = radius === 112 ? 1.4 : 0.7;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(0, 0, 118, Math.PI * 1.08, Math.PI * 1.72);
            ctx.strokeStyle = 'rgba(249, 255, 250, 0.72)';
            ctx.lineWidth = 2;
            ctx.stroke();
            return;
        }

        if (type === 'bottle') {
            this._paintLongStreak(ctx, -29, -104, -34, 103, 11, 0.2);
            this._paintLongStreak(ctx, -27, -101, -31, 101, 2.1, 0.78);
            this._paintLongStreak(ctx, 31, -70, 35, 105, 4.5, 0.24);
            ctx.beginPath();
            ctx.ellipse(0, -138, 35, 5.5, 0, 0, SHATTER_TAU);
            ctx.fillStyle = 'rgba(193, 235, 230, 0.16)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(235, 255, 247, 0.58)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, 132, 37, 5, 0, 0.08, Math.PI - 0.08);
            ctx.strokeStyle = 'rgba(199, 241, 234, 0.46)';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(122, 211, 211, 0.11)';
            ctx.fillRect(-42, 119, 84, 19);
        } else if (type === 'tumbler') {
            this._paintLongStreak(ctx, -31, -65, -27, 64, 8, 0.2);
            this._paintLongStreak(ctx, -29, -62, -25, 61, 1.8, 0.76);
            this._paintLongStreak(ctx, 35, -58, 31, 57, 3.5, 0.28);
            ctx.beginPath();
            ctx.ellipse(0, -78, 53, 7, 0, 0, SHATTER_TAU);
            ctx.fillStyle = 'rgba(190, 233, 229, 0.15)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(241, 255, 249, 0.7)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, 70, 40, 5, 0, 0.05, Math.PI - 0.05);
            ctx.strokeStyle = 'rgba(206, 246, 238, 0.5)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = 'rgba(105, 204, 207, 0.12)';
            ctx.fillRect(-40, 63, 80, 13);
        } else if (type === 'wineglass') {
            ctx.beginPath();
            ctx.moveTo(-43, -98);
            ctx.bezierCurveTo(-49, -71, -42, -37, -10, -21);
            ctx.strokeStyle = 'rgba(235, 255, 247, 0.2)';
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.strokeStyle = 'rgba(248, 255, 251, 0.78)';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(40, -96);
            ctx.quadraticCurveTo(43, -61, 20, -35);
            ctx.strokeStyle = 'rgba(220, 250, 243, 0.4)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, -111, 55, 5, 0, 0, SHATTER_TAU);
            ctx.strokeStyle = 'rgba(240, 255, 249, 0.62)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(172, 229, 225, 0.2)';
            ctx.fillRect(-3, -16, 6, 111);
            ctx.fillStyle = 'rgba(244, 255, 250, 0.48)';
            ctx.fillRect(-1.1, -14, 1.5, 107);
            ctx.beginPath();
            ctx.ellipse(0, 108, 47, 6, 0, 0, SHATTER_TAU);
            ctx.fillStyle = 'rgba(163, 221, 218, 0.16)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(229, 253, 245, 0.6)';
            ctx.lineWidth = 1.3;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, -20, 11, 3.5, 0, 0.1, Math.PI - 0.1);
            ctx.strokeStyle = 'rgba(224, 250, 241, 0.45)';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (type === 'bulb') {
            ctx.beginPath();
            ctx.moveTo(-42, -108);
            ctx.bezierCurveTo(-67, -87, -72, -43, -52, -5);
            ctx.strokeStyle = 'rgba(240, 255, 248, 0.22)';
            ctx.lineWidth = 15;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.strokeStyle = 'rgba(252, 255, 251, 0.86)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(45, -93);
            ctx.quadraticCurveTo(66, -57, 53, -17);
            ctx.strokeStyle = 'rgba(209, 246, 238, 0.38)';
            ctx.lineWidth = 3;
            ctx.stroke();

            const filament = ctx.createLinearGradient(0, -60, 0, 48);
            filament.addColorStop(0, 'rgba(255, 226, 163, 0.08)');
            filament.addColorStop(0.5, 'rgba(255, 231, 176, 0.7)');
            filament.addColorStop(1, 'rgba(255, 226, 163, 0.08)');
            ctx.strokeStyle = filament;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-9, 48);
            ctx.lineTo(-9, -12);
            ctx.quadraticCurveTo(-22, -31, -9, -48);
            ctx.quadraticCurveTo(4, -65, 9, -48);
            ctx.quadraticCurveTo(22, -31, 9, -12);
            ctx.lineTo(9, 48);
            ctx.stroke();
            ctx.fillStyle = 'rgba(188, 225, 216, 0.19)';
            ctx.fillRect(-23, 52, 46, 47);
            for (let y = 56; y < 98; y += 8) {
                ctx.beginPath();
                ctx.moveTo(-22, y);
                ctx.quadraticCurveTo(0, y + 4, 22, y);
                ctx.strokeStyle = 'rgba(226, 248, 237, 0.35)';
                ctx.lineWidth = 1.4;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.ellipse(0, 98, 23, 4, 0, 0, SHATTER_TAU);
            ctx.strokeStyle = 'rgba(238, 255, 246, 0.6)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
        } else if (type === 'flask') {
            this._paintLongStreak(ctx, -13, -96, -59, 73, 11, 0.2);
            this._paintLongStreak(ctx, -12, -94, -57, 70, 2.2, 0.8);
            ctx.beginPath();
            ctx.moveTo(15, -91);
            ctx.lineTo(62, 74);
            ctx.strokeStyle = 'rgba(224, 250, 242, 0.3)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, -112, 22, 4.5, 0, 0, SHATTER_TAU);
            ctx.fillStyle = 'rgba(188, 232, 225, 0.18)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(241, 255, 247, 0.67)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = 'rgba(104, 203, 204, 0.12)';
            ctx.beginPath();
            ctx.moveTo(-65, 83);
            ctx.quadraticCurveTo(0, 99, 65, 83);
            ctx.lineTo(57, 108);
            ctx.lineTo(-57, 108);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(0, 106, 56, 5, 0, 0.08, Math.PI - 0.08);
            ctx.strokeStyle = 'rgba(211, 246, 236, 0.5)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
        }
    }

    _paintLongStreak(ctx, x1, y1, x2, y2, width, alpha) {
        const gradient = ctx.createLinearGradient(0, Math.min(y1, y2), 0, Math.max(y1, y2));
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
        gradient.addColorStop(0.18, `rgba(244, 255, 249, ${alpha * 0.72})`);
        gradient.addColorStop(0.48, `rgba(255, 255, 255, ${alpha})`);
        gradient.addColorStop(0.8, `rgba(222, 251, 243, ${alpha * 0.55})`);
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    _drawGlassEdgeHighlights(ctx, type) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(249, 255, 252, 0.78)';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        if (type === 'bottle') {
            ctx.moveTo(-38, -132);
            ctx.lineTo(-38, -106);
            ctx.bezierCurveTo(-38, -85, -46, -70, -46, -47);
            ctx.lineTo(-46, 119);
        } else if (type === 'tumbler') {
            ctx.moveTo(-52, -75);
            ctx.lineTo(-43, 66);
        } else if (type === 'plate') {
            ctx.arc(0, 0, 127, Math.PI * 1.12, Math.PI * 1.78);
        } else if (type === 'wineglass') {
            ctx.moveTo(-55, -108);
            ctx.bezierCurveTo(-55, -64, -44, -31, -9, -19);
            ctx.moveTo(-47, 106);
            ctx.quadraticCurveTo(-54, 111, -46, 113);
        } else if (type === 'bulb') {
            ctx.moveTo(-25, 52);
            ctx.bezierCurveTo(-50, 28, -74, -2, -73, -48);
            ctx.bezierCurveTo(-72, -91, -45, -120, -16, -128);
        } else if (type === 'flask') {
            ctx.moveTo(-22, -110);
            ctx.lineTo(-22, -59);
            ctx.lineTo(-78, 88);
            ctx.quadraticCurveTo(-80, 106, -65, 111);
        }
        ctx.stroke();
        ctx.restore();
    }

    _ensureGlowSprite() {
        if (this._glowSprite) return this._glowSprite;
        const layer = this._createLayer(128, 128, 1);
        if (!layer) return null;
        const glow = layer.ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
        glow.addColorStop(0.08, 'rgba(224, 255, 249, 0.95)');
        glow.addColorStop(0.24, 'rgba(151, 236, 231, 0.38)');
        glow.addColorStop(0.58, 'rgba(103, 211, 214, 0.08)');
        glow.addColorStop(1, 'rgba(103, 211, 214, 0)');
        layer.ctx.fillStyle = glow;
        layer.ctx.fillRect(0, 0, 128, 128);
        this._glowSprite = layer.canvas;
        return this._glowSprite;
    }

    _ensureCausticSprite() {
        if (this._causticSprite) return this._causticSprite;
        const layer = this._createLayer(320, 100, 2);
        if (!layer) return null;
        const ctx = layer.ctx;
        ctx.translate(160, 50);
        ctx.scale(1, 0.31);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
        glow.addColorStop(0, 'rgba(216, 255, 241, 0.62)');
        glow.addColorStop(0.16, 'rgba(142, 235, 220, 0.32)');
        glow.addColorStop(0.48, 'rgba(91, 204, 199, 0.11)');
        glow.addColorStop(1, 'rgba(70, 180, 185, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-160, -160, 320, 320);
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.translate(160, 50);
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(0, 0, 48 + i * 23, 10 + i * 5, -0.08, Math.PI * (0.12 + i * 0.08), Math.PI * (1.18 + i * 0.06));
            ctx.strokeStyle = `rgba(191, 250, 233, ${0.2 - i * 0.045})`;
            ctx.lineWidth = 1 - i * 0.18;
            ctx.stroke();
        }
        this._causticSprite = layer.canvas;
        return this._causticSprite;
    }

    _drawCaustic(ctx, layout, entry, entryScale) {
        const fade = this.isShattered ? Math.max(0, 1 - this._shatterAge / 20) : 1;
        const alpha = entry * fade * (0.72 + Math.sin(this._time * 0.035) * 0.08);
        if (alpha <= 0) return;
        const sprite = this._ensureCausticSprite();
        const width = 330 * layout.scale * entryScale;
        const height = 70 * layout.scale * entryScale;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha;
        if (sprite) {
            ctx.drawImage(sprite, layout.cx - width / 2, layout.baseY - height * 0.32, width, height);
        } else {
            ctx.fillStyle = '#77d9ce';
            ctx.beginPath();
            ctx.ellipse(layout.cx, layout.baseY + 4, width * 0.23, height * 0.12, 0, 0, SHATTER_TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    _drawObject(ctx, layout, type, entry, entryScale) {
        const scale = layout.scale * entryScale;
        ctx.save();
        ctx.translate(layout.cx, layout.cy);
        ctx.scale(scale, scale);
        ctx.globalAlpha = entry;

        const sprite = this._getGlassSprite(type);
        if (sprite) {
            ctx.drawImage(sprite, -180, -180, 360, 360);
        } else {
            this._drawGlassFallback(ctx, type);
        }

        if (this.activeCracks.length) {
            ctx.save();
            this.defineGlassPath(ctx, 0, 0, type);
            ctx.clip();
            this._drawCracks(ctx);
            ctx.restore();
        }
        ctx.restore();
    }

    _drawGlassFallback(ctx, type) {
        this.defineGlassPath(ctx, 0, 0, type);
        const gradient = ctx.createLinearGradient(-100, -140, 100, 140);
        gradient.addColorStop(0, 'rgba(118, 194, 201, 0.16)');
        gradient.addColorStop(0.45, 'rgba(231, 251, 245, 0.24)');
        gradient.addColorStop(1, 'rgba(49, 112, 126, 0.28)');
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = 'rgba(221, 250, 243, 0.72)';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    _addCrack(impactX, impactY) {
        const layout = this._getLayout();
        const entryScale = 0.94 + shatterEaseOut(this._entryAge / 26) * 0.06;
        const activeScale = layout.scale * entryScale;
        const originX = (impactX - layout.cx) / activeScale;
        const originY = (impactY - layout.cy) / activeScale;
        const paths = [];
        const delays = [];
        const rayCount = 7 + Math.floor(Math.random() * 3);
        const offset = Math.random() * SHATTER_TAU;
        const reach = layout.type === 'plate' ? 158 : layout.type === 'tumbler' ? 132 : 178;

        const appendPath = (points, delay) => {
            points.reveal = 0;
            paths.push(points);
            delays.push(delay);
        };

        for (let ray = 0; ray < rayCount; ray++) {
            let angle = offset + ray * SHATTER_TAU / rayCount + (Math.random() - 0.5) * 0.2;
            let x = originX;
            let y = originY;
            const segments = 4 + Math.floor(Math.random() * 3);
            const path = [{ x: originX, y: originY }];
            for (let segment = 1; segment <= segments; segment++) {
                angle += (Math.random() - 0.5) * 0.38;
                const length = reach / segments * (0.72 + Math.random() * 0.48);
                x += Math.cos(angle) * length;
                y += Math.sin(angle) * length;
                path.push({ x, y });

                if (segment > 1 && segment < segments && Math.random() < 0.66 && paths.length < 22) {
                    const branchAngle = angle + (Math.random() < 0.5 ? -1 : 1) * (0.48 + Math.random() * 0.48);
                    let branchX = x;
                    let branchY = y;
                    let branchHeading = branchAngle;
                    const branch = [{ x, y }];
                    const branchSegments = 2 + Math.floor(Math.random() * 3);
                    for (let b = 0; b < branchSegments; b++) {
                        branchHeading += (Math.random() - 0.5) * 0.3;
                        const branchLength = (9 + Math.random() * 11) * (1 - b * 0.1);
                        branchX += Math.cos(branchHeading) * branchLength;
                        branchY += Math.sin(branchHeading) * branchLength;
                        branch.push({ x: branchX, y: branchY });
                    }
                    appendPath(branch, 0.12 + segment / segments * 0.36 + Math.random() * 0.08);
                }
            }
            appendPath(path, 0);
        }

        const crack = {
            x: originX,
            y: originY,
            paths,
            delays,
            progress: 0,
            speed: 0.045 + Math.random() * 0.012
        };
        if (this.engine && this.engine.paused) {
            crack.progress = 1;
            for (const path of paths) path.reveal = path.length - 1;
        }
        this.activeCracks.push(crack);
        if (this.activeCracks.length > SHATTER_MAX_CRACKS) this.activeCracks.shift();
        this.shockwaves.push({
            x: impactX,
            y: impactY,
            age: 0,
            life: 15,
            maxRadius: 46 * layout.scale,
            strength: 0.3
        });
        if (this.shockwaves.length > SHATTER_MAX_WAVES) this.shockwaves.shift();
    }

    _tracePartialPath(ctx, path) {
        const target = path.reveal || 0;
        const full = Math.floor(target);
        const fraction = target - full;
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i <= full && i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
        if (full < path.length - 1 && fraction > 0) {
            const a = path[full];
            const b = path[full + 1];
            ctx.lineTo(a.x + (b.x - a.x) * fraction, a.y + (b.y - a.y) * fraction);
        }
    }

    _traceLeadingPaths(ctx, crack) {
        for (const path of crack.paths) {
            const target = path.reveal || 0;
            const full = Math.floor(target);
            if (full >= path.length - 1 || target <= 0) continue;
            const a = path[full];
            const b = path[full + 1];
            const fraction = target - full;
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(a.x + (b.x - a.x) * fraction, a.y + (b.y - a.y) * fraction);
        }
    }

    _drawCracks(ctx) {
        ctx.save();
        const crackAlpha = ctx.globalAlpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const crack of this.activeCracks) {
            ctx.beginPath();
            for (const path of crack.paths) this._tracePartialPath(ctx, path);
            ctx.strokeStyle = 'rgba(4, 19, 25, 0.88)';
            ctx.lineWidth = 1.65;
            ctx.stroke();

            ctx.beginPath();
            for (const path of crack.paths) this._tracePartialPath(ctx, path);
            ctx.strokeStyle = 'rgba(184, 233, 231, 0.62)';
            ctx.lineWidth = 0.62;
            ctx.stroke();
        }

        ctx.beginPath();
        for (const crack of this.activeCracks) this._traceLeadingPaths(ctx, crack);
        ctx.strokeStyle = 'rgba(116, 231, 232, 0.13)';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(202, 252, 246, 0.62)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineWidth = 0.72;
        ctx.stroke();

        const glow = this._ensureGlowSprite();
        for (const crack of this.activeCracks) {
            if (crack.progress >= 1) continue;
            const intensity = Math.max(0.12, 1 - crack.progress);
            const size = 34 + intensity * 16;
            if (glow) {
                ctx.globalAlpha = crackAlpha * intensity * 0.82;
                ctx.drawImage(glow, crack.x - size / 2, crack.y - size / 2, size, size);
            } else {
                ctx.globalAlpha = crackAlpha * intensity;
                ctx.fillStyle = '#e8fffa';
                ctx.beginPath();
                ctx.arc(crack.x, crack.y, 1.8, 0, SHATTER_TAU);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    _insideGlass(x, y, type) {
        const ax = Math.abs(x);
        if (type === 'plate') return x * x + y * y < 122 * 122;
        if (type === 'tumbler') {
            const halfWidth = 50 - (y + 78) / 156 * 7;
            return y > -72 && y < 72 && ax < halfWidth;
        }
        if (type === 'bottle') {
            if (y < -136 || y > 136) return false;
            if (y < -104) return ax < 34;
            if (y < -48) return ax < 36 + (y + 104) / 56 * 10;
            return ax < 44;
        }
        if (type === 'wineglass') {
            const bowl = Math.pow(x / 51, 2) + Math.pow((y + 66) / 45, 2) < 1;
            const stem = y > -24 && y < 98 && ax < 5;
            const foot = Math.pow(x / 44, 2) + Math.pow((y - 104) / 10, 2) < 1;
            return bowl || stem || foot;
        }
        if (type === 'bulb') {
            const globe = Math.pow(x / 72, 2) + Math.pow((y + 55) / 77, 2) < 1;
            const neck = y > 35 && y < 96 && ax < 20;
            return globe || neck;
        }
        if (type === 'flask') {
            if (y < -110 || y > 110) return false;
            let halfWidth;
            if (y < -58) halfWidth = 20;
            else if (y < 30) halfWidth = 20 + (y + 58) / 88 * 57;
            else halfWidth = 77 - Math.max(0, y - 55) * 0.18;
            return ax < halfWidth;
        }
        return false;
    }

    _sampleGlassPoint(type) {
        const metrics = this._getMetrics(type);
        for (let attempt = 0; attempt < 48; attempt++) {
            const x = (Math.random() * 2 - 1) * metrics.halfWidth * 0.94;
            const y = metrics.top + (metrics.bottom - metrics.top) * (0.03 + Math.random() * 0.94);
            if (this._insideGlass(x, y, type)) return { x, y };
        }
        return { x: 0, y: 0 };
    }

    _spawnShards(impactX, impactY) {
        const layout = this._getLayout();
        const entryScale = 0.94 + shatterEaseOut(this._entryAge / 26) * 0.06;
        const scale = layout.scale * entryScale;
        const count = Math.min(SHATTER_MAX_SHARDS, Math.round(78 * shatterClamp(scale, 0.8, 1.1)));
        if (this.glassShards.length + count > SHATTER_MAX_SHARDS) {
            this.glassShards.splice(0, this.glassShards.length + count - SHATTER_MAX_SHARDS);
        }

        for (let i = 0; i < count; i++) {
            const local = this._sampleGlassPoint(layout.type);
            const x = layout.cx + local.x * scale;
            const y = layout.cy + local.y * scale;
            let angle = Math.atan2(local.y, local.x);
            if (Math.hypot(local.x, local.y) < 9) angle = Math.random() * SHATTER_TAU;
            angle += (Math.random() - 0.5) * 0.92;
            const speed = (1.35 + Math.random() * 2.8) * Math.max(0.78, scale);
            const radius = (4.5 + Math.random() * 7.5) * scale * (Math.random() > 0.92 ? 1.45 : 1);
            const rotation = Math.random() * SHATTER_TAU;
            const pts = [];
            for (let p = 0; p < 3; p++) {
                const a = rotation + p * SHATTER_TAU / 3 + (Math.random() - 0.5) * 0.5;
                const r = radius * (0.72 + Math.random() * 0.42);
                pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * (0.72 + Math.random() * 0.35) });
            }
            const centerX = (pts[0].x + pts[1].x + pts[2].x) / 3;
            const centerY = (pts[0].y + pts[1].y + pts[2].y) / 3;
            for (const point of pts) {
                point.x -= centerX;
                point.y -= centerY;
            }

            this.glassShards.push({
                x,
                y,
                vx: Math.cos(angle) * speed + (x - impactX) * 0.004,
                vy: Math.sin(angle) * speed - (0.25 + Math.random() * 0.65) + (y - impactY) * 0.004,
                rot: Math.random() * SHATTER_TAU,
                vrot: (Math.random() - 0.5) * 0.12,
                pts,
                alpha: 1,
                age: this.engine && this.engine.paused ? 0 : -Math.floor(Math.random() * 7),
                life: 96 + Math.random() * 54,
                phase: Math.random() * SHATTER_TAU,
                trail: [{ x, y }, { x, y }, { x, y }, { x, y }],
                trailIndex: 0,
                trailTick: 0
            });
        }
    }

    _drawShockwaves(ctx) {
        ctx.save();
        for (const wave of this.shockwaves) {
            const progress = shatterClamp(wave.age / wave.life, 0, 1);
            const radius = 6 + shatterEaseOut(progress) * wave.maxRadius;
            const alpha = Math.pow(1 - progress, 2) * wave.strength;
            ctx.globalAlpha = alpha * 0.16;
            ctx.strokeStyle = '#9be7e2';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, radius, 0, SHATTER_TAU);
            ctx.stroke();
            ctx.globalAlpha = alpha * 0.78;
            ctx.lineWidth = 0.9;
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawShards(ctx) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const shard of this.glassShards) {
            if (shard.age < 0) continue;
            if (Array.isArray(shard.trail) && shard.trail.length) {
                ctx.globalAlpha = shard.alpha * 0.14;
                ctx.strokeStyle = '#a4e4e1';
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                for (let i = 0; i < shard.trail.length; i++) {
                    const point = shard.trail[(shard.trailIndex + 1 + i) % shard.trail.length];
                    if (i === 0) ctx.moveTo(point.x, point.y);
                    else ctx.lineTo(point.x, point.y);
                }
                ctx.stroke();
            }

            ctx.save();
            ctx.translate(shard.x, shard.y);
            ctx.rotate(shard.rot);
            ctx.beginPath();
            ctx.moveTo(shard.pts[0].x, shard.pts[0].y);
            ctx.lineTo(shard.pts[1].x, shard.pts[1].y);
            ctx.lineTo(shard.pts[2].x, shard.pts[2].y);
            ctx.closePath();
            ctx.globalAlpha = shard.alpha * 0.2;
            ctx.fillStyle = '#bce9e5';
            ctx.fill();
            ctx.globalAlpha = shard.alpha * 0.82;
            ctx.strokeStyle = '#e4fbf5';
            ctx.lineWidth = 0.72;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(shard.pts[0].x, shard.pts[0].y);
            ctx.lineTo((shard.pts[1].x + shard.pts[2].x) * 0.5, (shard.pts[1].y + shard.pts[2].y) * 0.5);
            ctx.globalAlpha = shard.alpha * 0.48;
            ctx.lineWidth = 0.55;
            ctx.stroke();

            const glint = Math.pow(Math.max(0, Math.sin(shard.age * 0.17 + shard.phase)), 18) * shard.alpha;
            if (glint > 0.04) {
                ctx.globalAlpha = glint * 0.9;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 0.7;
                const size = 2.5 + glint * 3.5;
                ctx.beginPath();
                ctx.moveTo(-size, 0);
                ctx.lineTo(size, 0);
                ctx.moveTo(0, -size);
                ctx.lineTo(0, size);
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    _drawFlash(ctx) {
        if (!this._flash) return;
        const progress = shatterClamp(this._flash.age / this._flash.life, 0, 1);
        const alpha = Math.pow(1 - progress, 2);
        const glow = this._ensureGlowSprite();
        const radius = this._flash.radius * (0.55 + shatterEaseOut(progress) * 0.75);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha * 0.8;
        if (glow) {
            ctx.drawImage(glow, this._flash.x - radius, this._flash.y - radius, radius * 2, radius * 2);
        } else {
            ctx.fillStyle = '#dffff8';
            ctx.beginPath();
            ctx.arc(this._flash.x, this._flash.y, radius * 0.12, 0, SHATTER_TAU);
            ctx.fill();
        }
        ctx.globalAlpha = alpha * 0.035;
        ctx.fillStyle = '#dffff8';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
    }

    _drawDust(ctx) {
        ctx.save();
        ctx.fillStyle = '#d6e9df';
        for (const mote of this.dust) {
            const distance = Math.hypot(mote.x - this.width / 2, mote.y - this.height * 0.34);
            const spotlight = 1 - shatterClamp(distance / Math.max(180, this.width * 0.52), 0, 1);
            const twinkle = 0.65 + Math.sin(mote.phase) * 0.35;
            ctx.globalAlpha = mote.alpha * spotlight * twinkle * 0.42;
            ctx.beginPath();
            ctx.arc(mote.x, mote.y, mote.radius, 0, SHATTER_TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    _drawInterface(ctx, layout, type, entry) {
        const uiBase = Math.min(
            layout.baseY + 30,
            this.height - this._getNavPadding() - 38
        );
        const fontSize = Math.max(9, Math.min(11, this.width * 0.026));
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `500 ${fontSize}px ${SHATTER_FONT_STACK}`;

        if (!this.isShattered) {
            ctx.globalAlpha = entry * 0.58;
            ctx.fillStyle = '#b8d1cc';
            ctx.fillText(
                `${String(this.currentObjIndex + 1).padStart(2, '0')}  /  ${type.toUpperCase()}`,
                this.width / 2,
                uiBase
            );
        } else if (this.glassShards.length < 30) {
            ctx.globalAlpha = (1 - this.glassShards.length / 30) * 0.72;
            ctx.fillStyle = '#c2d8d2';
            ctx.fillText('TAP FOR NEXT', this.width / 2, uiBase);
        }

        const pipY = uiBase + 25;
        const pipWidth = Math.max(10, Math.min(14, this.width * 0.032));
        const gap = 7;
        const startX = this.width / 2 - (pipWidth * 4 + gap * 3) / 2;
        for (let i = 0; i < 4; i++) {
            const active = !this.isShattered && i < this.crackCount;
            ctx.globalAlpha = this.isShattered ? 0.12 : active ? 0.82 * entry : 0.24 * entry;
            ctx.fillStyle = active ? '#c9f0e8' : '#78928f';
            if (active) {
                ctx.globalAlpha *= 0.16;
                ctx.fillRect(startX + i * (pipWidth + gap) - 2, pipY - 2, pipWidth + 4, 4);
                ctx.globalAlpha = 0.82 * entry;
            }
            ctx.fillRect(startX + i * (pipWidth + gap), pipY, pipWidth, 1.5);
        }
        ctx.restore();
    }

    _initAudio() {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.init === 'function') {
            window.audioManager.init();
        }
    }

    _playAudio(name) {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager[name] === 'function') {
            window.audioManager[name]();
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ShatterToy };
}
