const RIPPLES_MAX_GRID_WIDTH = 144;
const RIPPLES_MAX_GRID_HEIGHT = 112;
const RIPPLES_MAX_GRID_CELLS = 14000;
const RIPPLES_MAX_DROPS = 28;
const RIPPLES_ARROW_DIRECTIONS = Object.freeze({
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
});

class RipplesToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.time = 0;
        this.ripples = [];
        this.maxRipples = RIPPLES_MAX_DROPS;
        this.keyboardPointer = { x: this.width / 2, y: this.height / 2 };
        this.keyboardActive = false;
        this.activePointerId = null;
        this.lastPointerDrop = { x: -1000, y: -1000, time: -1000 };
        this.nextAmbientDrop = 240;
        this._seed = 0x7ac4e19b;

        this.cols = 0;
        this.rows = 0;
        this.gridWidth = 0;
        this.gridHeight = 0;
        this.cellSize = 1;
        this.surface = new Float32Array(0);
        this.velocity = new Float32Array(0);
        this._baseColors = null;
        this._causticMap = null;
        this._surfaceCanvas = null;
        this._surfaceCtx = null;
        this._imageData = null;
        this._resourceKey = '';
        this._glowCanvas = null;

        this._configureCanvas();
        this.resize(this.width, this.height);
    }

    _configureCanvas() {
        const canvas = this.canvas;
        if (!canvas) return;
        canvas.classList?.add('ripples-canvas');
        if (canvas.dataset) {
            canvas.dataset.toy = 'ripples';
            canvas.dataset.rippleCount = '0';
        }
        if (canvas.style?.setProperty) {
            canvas.style.setProperty('--ripples-accent', '#9ceee2');
            canvas.style.setProperty('--ripples-deep', '#031a27');
        }
        if (typeof canvas.getAttribute === 'function' && !canvas.getAttribute('aria-label')) {
            canvas.setAttribute('aria-label',
                'Luminous water. Tap or drag to make ripples. Arrow keys move the drop point, Space or Enter drops, and Home clears the water.');
        }
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    _clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    _createLayer(width, height) {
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
        if (!layer || typeof layer.getContext !== 'function') return null;
        try {
            return layer.getContext('2d');
        } catch (_) {
            return null;
        }
    }

    _ensureGlow() {
        if (this._glowCanvas) return;
        const ctx = this._createLayer(128, 128);
        if (!ctx || typeof ctx.createRadialGradient !== 'function') return;
        const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
        glow.addColorStop(0, 'rgba(224, 255, 248, 0.95)');
        glow.addColorStop(0.12, 'rgba(145, 239, 227, 0.58)');
        glow.addColorStop(0.42, 'rgba(72, 186, 187, 0.18)');
        glow.addColorStop(1, 'rgba(32, 126, 153, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 128, 128);
        this._glowCanvas = ctx.canvas;
    }

    _resizeSurface(width, height) {
        width = Math.max(1, width);
        height = Math.max(1, height);
        const cellSize = Math.max(3.5,
            width / RIPPLES_MAX_GRID_WIDTH,
            height / RIPPLES_MAX_GRID_HEIGHT,
            Math.sqrt(width * height / RIPPLES_MAX_GRID_CELLS));
        let cols = Math.max(4, Math.ceil(width / cellSize));
        let rows = Math.max(4, Math.ceil(height / cellSize));
        const gridScale = Math.max(1,
            cols / RIPPLES_MAX_GRID_WIDTH,
            rows / RIPPLES_MAX_GRID_HEIGHT,
            Math.sqrt(cols * rows / RIPPLES_MAX_GRID_CELLS));
        if (gridScale > 1) {
            cols = Math.max(4, Math.floor(cols / gridScale));
            rows = Math.max(4, Math.floor(rows / gridScale));
        }
        const oldCols = this.cols;
        const oldRows = this.rows;
        const oldSurface = this.surface;
        const oldVelocity = this.velocity;
        const nextSurface = new Float32Array(cols * rows);
        const nextVelocity = new Float32Array(cols * rows);

        if (oldCols && oldRows && oldSurface.length === oldCols * oldRows) {
            for (let y = 0; y < rows; y++) {
                const oy = this._clamp((y + 0.5) * oldRows / rows - 0.5, 0, oldRows - 1);
                const y0 = Math.floor(oy);
                const y1 = Math.min(oldRows - 1, y0 + 1);
                const fy = oy - y0;
                for (let x = 0; x < cols; x++) {
                    const ox = this._clamp((x + 0.5) * oldCols / cols - 0.5, 0, oldCols - 1);
                    const x0 = Math.floor(ox);
                    const x1 = Math.min(oldCols - 1, x0 + 1);
                    const fx = ox - x0;
                    const a = oldSurface[y0 * oldCols + x0];
                    const b = oldSurface[y0 * oldCols + x1];
                    const c = oldSurface[y1 * oldCols + x0];
                    const d = oldSurface[y1 * oldCols + x1];
                    nextSurface[y * cols + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;

                    const va = oldVelocity[y0 * oldCols + x0];
                    const vb = oldVelocity[y0 * oldCols + x1];
                    const vc = oldVelocity[y1 * oldCols + x0];
                    const vd = oldVelocity[y1 * oldCols + x1];
                    nextVelocity[y * cols + x] = (va + (vb - va) * fx) * (1 - fy) + (vc + (vd - vc) * fx) * fy;
                }
            }
        }

        this.cols = cols;
        this.rows = rows;
        this.gridWidth = cols;
        this.gridHeight = rows;
        this.cellSize = width / cols;
        this.surface = nextSurface;
        this.velocity = nextVelocity;
        this._surfaceCanvas = null;
        this._surfaceCtx = null;
        this._imageData = null;
        this._resourceKey = '';
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        super.resize(width, height);
        this._resizeSurface(width, height);

        for (const ripple of this.ripples) {
            ripple.x *= sx;
            ripple.y *= sy;
        }
        if (this.keyboardActive) {
            this.keyboardPointer.x = this._clamp(this.keyboardPointer.x * sx, 0, this.width);
            this.keyboardPointer.y = this._clamp(this.keyboardPointer.y * sy, 0, this.height);
        } else {
            this.keyboardPointer.x = this.width / 2;
            this.keyboardPointer.y = this.height / 2;
        }
        this.activePointerId = null;
        this.requestDraw();
    }

    _buildSurfaceResources() {
        const key = `${this.cols}x${this.rows}`;
        if (this._resourceKey === key && this._surfaceCanvas && this._imageData) return;
        this._resourceKey = key;
        this._surfaceCanvas = null;
        this._surfaceCtx = null;
        this._imageData = null;
        this._baseColors = new Uint8ClampedArray(this.cols * this.rows * 3);
        this._causticMap = new Uint8Array(this.cols * this.rows);

        for (let y = 0; y < this.rows; y++) {
            const ny = y / Math.max(1, this.rows - 1);
            for (let x = 0; x < this.cols; x++) {
                const nx = x / Math.max(1, this.cols - 1);
                const index = y * this.cols + x;
                const light = Math.max(0, 1 - Math.hypot((nx - 0.38) * 0.92, (ny - 0.24) * 1.18));
                const center = Math.max(0, 1 - Math.hypot((nx - 0.57) * 1.3, (ny - 0.56) * 1.55));
                const vignette = this._clamp(Math.hypot(nx - 0.5, ny - 0.48) * 1.22, 0, 1);
                const grain = (((x * 17 + y * 31 + x * y * 3) & 15) / 15 - 0.5) * 1.4;
                const offset = index * 3;
                this._baseColors[offset] = this._clamp(2.5 + light * 5.5 + center * 2.5 - vignette * 1.4 + grain, 0, 255);
                this._baseColors[offset + 1] = this._clamp(15 + light * 31 + center * 15 - ny * 4 - vignette * 6 + grain, 0, 255);
                this._baseColors[offset + 2] = this._clamp(25 + light * 33 + center * 16 + ny * 2 - vignette * 8 + grain, 0, 255);

                const a = x * 0.19 + Math.sin(y * 0.147 + 0.8) * 1.7;
                const b = y * 0.22 + Math.sin(x * 0.113 + 1.7) * 1.55;
                const c = (x + y) * 0.087 + Math.sin(x * 0.071 - y * 0.052) * 1.9;
                const field = Math.sin(a) + Math.sin(b) + Math.sin(c) * 0.42;
                const ridge = Math.pow(Math.max(0, 1 - Math.abs(field) * 0.76), 5);
                const fineField = Math.sin(x * 0.39 + Math.cos(y * 0.21)) +
                    Math.sin(y * 0.34 + Math.cos(x * 0.17));
                const fine = Math.pow(Math.max(0, 1 - Math.abs(fineField) * 0.7), 7);
                this._causticMap[index] = Math.round((ridge * 0.76 + fine * 0.24) * 255);
            }
        }

        const ctx = this._createLayer(this.cols, this.rows);
        if (!ctx || typeof ctx.createImageData !== 'function') return;
        try {
            this._surfaceCtx = ctx;
            this._surfaceCanvas = ctx.canvas;
            this._imageData = ctx.createImageData(this.cols, this.rows);
        } catch (_) {
            this._surfaceCtx = null;
            this._surfaceCanvas = null;
            this._imageData = null;
        }
    }

    _updateSurface(step) {
        const cols = this.cols;
        const rows = this.rows;
        const surface = this.surface;
        const velocity = this.velocity;
        const damping = Math.pow(0.991, step);
        const waveSpeed = 0.19;

        for (let y = 0; y < rows; y++) {
            const row = y * cols;
            const above = y > 0 ? row - cols : row;
            const below = y < rows - 1 ? row + cols : row;
            for (let x = 0; x < cols; x++) {
                const index = row + x;
                const left = x > 0 ? index - 1 : index;
                const right = x < cols - 1 ? index + 1 : index;
                const laplacian = surface[left] + surface[right] + surface[above + x] + surface[below + x] -
                    surface[index] * 4;
                velocity[index] = this._clamp((velocity[index] + laplacian * waveSpeed * step) * damping, -3.5, 3.5);
            }
        }
        for (let i = 0; i < surface.length; i++) {
            surface[i] = this._clamp(surface[i] + velocity[i] * step, -14, 14);
        }
    }

    _disturbSurface(x, y, strength) {
        const cx = this._clamp(x / this.cellSize - 0.5, 0, this.cols - 1);
        const cy = this._clamp(y / (this.height / this.rows) - 0.5, 0, this.rows - 1);
        const radius = 1.7 + strength * 1.9;
        const reach = Math.ceil(radius * 3.1);
        const minX = Math.max(0, Math.floor(cx - reach));
        const maxX = Math.min(this.cols - 1, Math.ceil(cx + reach));
        const minY = Math.max(0, Math.floor(cy - reach));
        const maxY = Math.min(this.rows - 1, Math.ceil(cy + reach));
        const radiusSquared = radius * radius;

        for (let gy = minY; gy <= maxY; gy++) {
            for (let gx = minX; gx <= maxX; gx++) {
                const dx = gx - cx;
                const dy = gy - cy;
                const distanceSquared = dx * dx + dy * dy;
                if (distanceSquared > reach * reach) continue;
                const index = gy * this.cols + gx;
                if (distanceSquared < radiusSquared) {
                    const falloff = 1 - distanceSquared / radiusSquared;
                    this.surface[index] -= strength * 1.45 * falloff * falloff;
                    this.velocity[index] -= strength * 0.72 * falloff;
                }
                const ringDistance = Math.sqrt(distanceSquared) - radius * 1.72;
                if (Math.abs(ringDistance) < Math.max(0.8, radius * 0.3)) {
                    const ring = 1 - Math.abs(ringDistance) / Math.max(0.8, radius * 0.3);
                    this.velocity[index] += strength * 0.2 * ring;
                }
            }
        }
    }

    _addDrop(x, y, strength = 1, ambient = false) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        const safeStrength = this._clamp(strength, 0.12, 1.15);
        const drop = {
            x: this._clamp(x, 0, this.width),
            y: this._clamp(y, 0, this.height),
            age: 0,
            life: ambient ? 220 : 180,
            strength: safeStrength,
            ambient,
            phase: this._random() * Math.PI * 2
        };
        this._disturbSurface(drop.x, drop.y, safeStrength * (ambient ? 0.58 : 1));
        this.ripples.push(drop);
        if (this.ripples.length > this.maxRipples) {
            this.ripples.splice(0, this.ripples.length - this.maxRipples);
        }
        if (this.canvas?.dataset) this.canvas.dataset.rippleCount = String(this.ripples.length);
        return drop;
    }

    _initAudio() {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.init === 'function') {
            window.audioManager.init();
        }
    }

    _playDrop(strength) {
        if (typeof window === 'undefined' || !window.audioManager || typeof window.audioManager.playWaterDrop !== 'function') return;
        window.audioManager.playWaterDrop(0.18 + strength * 0.62);
    }

    _userDrop(x, y, strength) {
        const drop = this._addDrop(x, y, strength, false);
        if (drop) this._playDrop(strength);
        this.requestDraw();
        return drop;
    }

    drop(x, y, strength = 1) {
        if (typeof window !== 'undefined') window.calmHaptics?.(7);
        return this._userDrop(x, y, strength);
    }

    addRipple(x, y, strength = 1) {
        if (x && typeof x === 'object') {
            const point = x;
            const requestedStrength = y;
            x = point.x;
            y = point.y;
            strength = typeof requestedStrength === 'boolean'
                ? (requestedStrength ? 1 : 0.44)
                : (Number.isFinite(requestedStrength) ? requestedStrength : 1);
        }
        return this.drop(x, y, strength);
    }

    clear() {
        this.surface.fill(0);
        this.velocity.fill(0);
        this.ripples.length = 0;
        this.nextAmbientDrop = this.time + 300;
        if (this.canvas?.dataset) this.canvas.dataset.rippleCount = '0';
        this.requestDraw();
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? this._clamp(dt, 0, 2) : 1;
        if (!step) return;
        this.time += step;
        this._updateSurface(step);

        const previousCount = this.ripples.length;
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const ripple = this.ripples[i];
            ripple.age += step;
            if (ripple.age >= ripple.life) this.ripples.splice(i, 1);
        }
        if (previousCount !== this.ripples.length && this.canvas?.dataset) {
            this.canvas.dataset.rippleCount = String(this.ripples.length);
        }

        if (this.time >= this.nextAmbientDrop) {
            this._addDrop(
                this.width * (0.12 + this._random() * 0.76),
                this.height * (0.14 + this._random() * 0.72),
                0.2 + this._random() * 0.17,
                true
            );
            this.nextAmbientDrop = this.time + 360 + this._random() * 420;
        }
    }

    _updateSurfaceImage() {
        this._buildSurfaceResources();
        const image = this._imageData;
        if (!image || !this._baseColors || !this._causticMap) return;
        const data = image.data;
        const cols = this.cols;
        const rows = this.rows;
        const surface = this.surface;
        const base = this._baseColors;
        const caustics = this._causticMap;
        const shiftX = Math.sin(this.time * 0.0017) * 4;
        const shiftY = Math.cos(this.time * 0.0013) * 3;
        const breathe = 0.94 + Math.sin(this.time * 0.0021) * 0.06;

        for (let y = 0; y < rows; y++) {
            const row = y * cols;
            const above = y > 0 ? row - cols : row;
            const below = y < rows - 1 ? row + cols : row;
            for (let x = 0; x < cols; x++) {
                const index = row + x;
                const left = x > 0 ? index - 1 : index;
                const right = x < cols - 1 ? index + 1 : index;
                const dx = (surface[right] - surface[left]) * 0.5;
                const dy = (surface[below + x] - surface[above + x]) * 0.5;
                const nx = -dx * 3.15;
                const ny = -dy * 3.15;
                const normalLength = 1 / Math.sqrt(nx * nx + ny * ny + 1);
                const specular = Math.max(0, (nx * -0.42 + ny * -0.56 + 0.74) * normalLength);
                const spec2 = specular * specular;
                const spec8 = spec2 * spec2;
                const spec16 = spec8 * spec8;
                const spec32 = spec16 * spec16;
                const spec64 = spec32 * spec32;
                const shine = spec32 * 0.72 + spec64 * 0.28;
                const light = this._clamp(0.9 - dx * 1.7 - dy * 2.25 + surface[index] * 0.115, 0.58, 1.32);
                const causticX = ((x + Math.round(shiftX + dx * 9)) % cols + cols) % cols;
                const causticY = ((y + Math.round(shiftY + dy * 8)) % rows + rows) % rows;
                const caustic = caustics[causticY * cols + causticX] / 255 * breathe;
                const crest = Math.max(0, surface[index]) * 0.55;
                const offset = index * 4;
                const baseOffset = index * 3;
                data[offset] = base[baseOffset] * light + shine * 116 + caustic * 6 + crest;
                data[offset + 1] = base[baseOffset + 1] * light + shine * 188 + caustic * 20 + crest * 1.8;
                data[offset + 2] = base[baseOffset + 2] * light + shine * 178 + caustic * 23 + crest * 1.6;
                data[offset + 3] = 255;
            }
        }
        this._surfaceCtx.putImageData(image, 0, 0);
    }

    _drawGlow(ctx, x, y, width, height, alpha, rotation = 0) {
        if (alpha <= 0.001 || width <= 0 || height <= 0) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha;
        if (this._glowCanvas) {
            ctx.drawImage(this._glowCanvas, -width / 2, -height / 2, width, height);
        } else if (typeof ctx.createRadialGradient === 'function') {
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(width, height) / 2);
            gradient.addColorStop(0, 'rgba(190, 250, 239, 0.72)');
            gradient.addColorStop(0.4, 'rgba(83, 194, 192, 0.2)');
            gradient.addColorStop(1, 'rgba(40, 137, 158, 0)');
            ctx.fillStyle = gradient;
            ctx.fillRect(-width / 2, -height / 2, width, height);
        }
        ctx.restore();
    }

    _drawDriftingHighlights(ctx) {
        const highlights = [
            [0.2, 0.27, 0.16, 0.023, -0.08, 0.11],
            [0.71, 0.2, 0.12, 0.018, 0.05, 0.08],
            [0.77, 0.69, 0.2, 0.026, -0.04, 0.07],
            [0.31, 0.79, 0.13, 0.02, 0.08, 0.09]
        ];
        for (let i = 0; i < highlights.length; i++) {
            const highlight = highlights[i];
            const x = (highlight[0] + Math.sin(this.time * 0.0007 + i * 1.8) * 0.035) * this.width;
            const y = (highlight[1] + Math.cos(this.time * 0.00055 + i * 1.3) * 0.025) * this.height;
            this._drawGlow(ctx, x, y,
                this.width * highlight[2],
                Math.max(7, this.height * highlight[3]),
                highlight[5], highlight[4]);
        }
    }

    _drawDropLight(ctx) {
        for (const ripple of this.ripples) {
            const flash = Math.max(0, 1 - ripple.age / 24);
            if (flash > 0) {
                const size = 18 + ripple.age * 4.8;
                this._drawGlow(ctx, ripple.x, ripple.y, size, size * 0.72,
                    flash * flash * (ripple.ambient ? 0.18 : 0.55), 0);
            }

            const radius = ripple.age * this.cellSize * 0.43;
            const alpha = Math.max(0, 1 - ripple.age / ripple.life) * ripple.strength;
            if (radius < 2 || radius > Math.hypot(this.width, this.height) || alpha < 0.015) continue;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.lineWidth = 0.85;
            ctx.strokeStyle = `rgba(164, 239, 229, ${alpha * (ripple.ambient ? 0.045 : 0.11)})`;
            ctx.beginPath();
            ctx.arc(ripple.x, ripple.y, radius, -Math.PI * 0.83 + ripple.phase, -Math.PI * 0.28 + ripple.phase);
            ctx.stroke();
            ctx.strokeStyle = `rgba(80, 176, 190, ${alpha * 0.07})`;
            ctx.beginPath();
            ctx.arc(ripple.x, ripple.y, radius + 1.5, Math.PI * 0.12 + ripple.phase, Math.PI * 0.48 + ripple.phase);
            ctx.stroke();
            ctx.restore();
        }
    }

    _drawKeyboardPoint(ctx) {
        if (!this.keyboardActive) return;
        const x = this.keyboardPointer.x;
        const y = this.keyboardPointer.y;
        const radius = 8.5 + Math.sin(this.time * 0.07) * 0.7;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = 'rgba(207, 255, 246, 0.68)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120, 225, 218, 0.28)';
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 255, 250, 0.9)';
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _drawVectorFallback(ctx) {
        const gradient = ctx.createLinearGradient(0, 0, this.width * 0.4, this.height);
        gradient.addColorStop(0, '#082f3d');
        gradient.addColorStop(0.5, '#042634');
        gradient.addColorStop(1, '#021622');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = 'rgba(112, 211, 205, 0.075)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
            const y = (i + 0.5) * this.height / 9;
            ctx.beginPath();
            for (let x = -20; x <= this.width + 20; x += 18) {
                const waveY = y + Math.sin(x * 0.018 + i * 1.7 + this.time * 0.002) * 5;
                if (x === -20) ctx.moveTo(x, waveY);
                else ctx.lineTo(x, waveY);
            }
            ctx.stroke();
        }
        for (const ripple of this.ripples) {
            const radius = ripple.age * 1.8;
            const alpha = Math.max(0, 1 - ripple.age / ripple.life) * ripple.strength;
            for (let ring = 0; ring < 3; ring++) {
                ctx.strokeStyle = `rgba(158, 235, 226, ${alpha * (0.2 - ring * 0.045)})`;
                ctx.beginPath();
                ctx.arc(ripple.x, ripple.y, Math.max(0, radius - ring * 13), 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    draw(ctx) {
        if (!ctx) return;
        this._ensureGlow();
        this._buildSurfaceResources();
        ctx.save();
        if (this._surfaceCanvas && this._imageData) {
            this._updateSurfaceImage();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(this._surfaceCanvas, 0, 0, this.cols, this.rows, 0, 0, this.width, this.height);
        } else {
            this._drawVectorFallback(ctx);
        }
        this._drawDriftingHighlights(ctx);
        this._drawDropLight(ctx);
        this._drawKeyboardPoint(ctx);
        ctx.restore();
    }

    handlePointerDown(e) {
        if (this.activePointerId !== null) return;
        this._initAudio();
        this.activePointerId = e.pointerId ?? 0;
        this.keyboardActive = false;
        this.lastPointerDrop = { x: e.x, y: e.y, time: this.time };
        this._userDrop(e.x, e.y, 1);
    }

    handlePointerMove(e) {
        if (this.activePointerId === null || (e.pointerId ?? 0) !== this.activePointerId) return;
        if (e.buttons === 0) return;
        const distance = Math.hypot(e.x - this.lastPointerDrop.x, e.y - this.lastPointerDrop.y);
        if (distance < 7 || this.time - this.lastPointerDrop.time < 4) return;
        this.lastPointerDrop = { x: e.x, y: e.y, time: this.time };
        this._userDrop(e.x, e.y, 0.44);
    }

    handlePointerUp(e) {
        if (this.activePointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        this.activePointerId = null;
    }

    handleInterrupt() {
        this.activePointerId = null;
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e)) return;
        const direction = RIPPLES_ARROW_DIRECTIONS[e.key];
        if (direction) {
            e.preventDefault();
            this.keyboardActive = true;
            const step = e.shiftKey ? 40 : 20;
            this.keyboardPointer.x = this._clamp(this.keyboardPointer.x + direction[0] * step, 0, this.width);
            this.keyboardPointer.y = this._clamp(this.keyboardPointer.y + direction[1] * step, 0, this.height);
            this.requestDraw();
            return;
        }
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
            e.preventDefault();
            if (e.repeat) return;
            this._initAudio();
            this.keyboardActive = true;
            this._userDrop(this.keyboardPointer.x, this.keyboardPointer.y, 1);
        } else if (e.key === 'Home') {
            e.preventDefault();
            this.clear();
        }
    }

    destroy() {
        this.clear();
        this.ripples.length = 0;
        this.surface = new Float32Array(0);
        this.velocity = new Float32Array(0);
        this._surfaceCanvas = null;
        this._surfaceCtx = null;
        this._imageData = null;
        this._glowCanvas = null;
        super.destroy();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RipplesToy };
}
