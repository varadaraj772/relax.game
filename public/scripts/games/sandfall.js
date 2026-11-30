const SANDFALL_MAX_GRID_WIDTH = 180;
const SANDFALL_MAX_GRID_HEIGHT = 135;
const SANDFALL_MAX_GRID_CELLS = 20000;
const SANDFALL_RENDER_SCALE = 2;
const SANDFALL_ARROW_DIRECTIONS = Object.freeze({
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
});
const SANDFALL_PALETTES = Object.freeze([
    Object.freeze({
        id: 'ember',
        name: 'Ember',
        colors: Object.freeze(['#ff5f64', '#ff934f', '#ffd166', '#ef476f', '#c85575'])
    }),
    Object.freeze({
        id: 'lagoon',
        name: 'Lagoon',
        colors: Object.freeze(['#22c7c9', '#42d3ad', '#83e5d4', '#3788d8', '#7068df'])
    }),
    Object.freeze({
        id: 'amethyst',
        name: 'Amethyst',
        colors: Object.freeze(['#a78bfa', '#c084fc', '#e879f9', '#7c6ee6', '#5b52c9'])
    }),
    Object.freeze({
        id: 'meadow',
        name: 'Meadow',
        colors: Object.freeze(['#a8d45f', '#c9dc63', '#4fb47b', '#2f9c87', '#d4b65f'])
    }),
    Object.freeze({
        id: 'mineral',
        name: 'Mineral',
        colors: Object.freeze(['#e9c46a', '#f4a261', '#e76f51', '#8ecae6', '#bde0fe'])
    })
]);

class SandfallToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.time = 0;
        this.cols = 0;
        this.rows = 0;
        this.gridWidth = 0;
        this.gridHeight = 0;
        this.cellSize = 1;
        this.grid = new Uint8Array(0);
        this.shades = new Uint8Array(0);
        this.moved = new Uint8Array(0);
        this.sandCount = 0;
        this.grainSerial = 0;
        this._frame = 0;
        this._simulationAwake = false;
        this._renderDirty = true;
        this._pourAccumulator = 0;
        this._seed = 0x51a7c0de;

        this.palettes = SANDFALL_PALETTES;
        this.paletteIndex = 0;
        this.palette = this.palettes[0];
        this._materials = [null];
        this._buildMaterials();

        this.source = { x: this.width / 2, y: this.height * 0.24 };
        this.pourPoint = this.source;
        this.keyboardPointer = this.source;
        this.keyboardActive = false;
        this.isPouring = false;
        this.activePointerId = null;
        this._sourceAlpha = 0;

        this.status = null;
        this.statusElement = null;
        this._ownsStatus = false;
        this._renderCanvas = null;
        this._renderCtx = null;
        this._renderImage = null;
        this._backgroundImage = null;
        this._resourceKey = '';

        this._configureCanvas();
        this.resize(this.width, this.height);
    }

    get pouring() {
        return this.isPouring;
    }

    get keyboardPouring() {
        return this.isPouring && this.keyboardActive;
    }

    set keyboardPouring(value) {
        this.keyboardActive = true;
        this._setPouring(Boolean(value), false);
    }

    get paletteNumber() {
        return this.paletteIndex + 1;
    }

    get currentPalette() {
        return this.palette;
    }

    _configureCanvas() {
        const canvas = this.canvas;
        if (!canvas) return;
        canvas.classList?.add('sandfall-canvas');
        if (typeof canvas.getAttribute === 'function' && !canvas.getAttribute('aria-label')) {
            canvas.setAttribute('aria-label',
                'Falling sand. Drag to pour. Arrow keys move the pour point, Space toggles pouring, C clears, and keys 1 through 5 choose a palette.');
        }
        this._syncCanvasState();
    }

    _syncCanvasState() {
        const canvas = this.canvas;
        if (!canvas) return;
        if (canvas.dataset) {
            canvas.dataset.toy = 'sandfall';
            canvas.dataset.palette = this.palette.id;
            canvas.dataset.paletteIndex = String(this.paletteIndex + 1);
            canvas.dataset.pouring = String(this.isPouring);
            canvas.dataset.sandCount = String(this.sandCount);
        }
        canvas.classList?.toggle('is-pouring', this.isPouring);
        canvas.classList?.toggle('keyboard-focused', this.keyboardActive);
        if (canvas.style?.setProperty) {
            canvas.style.setProperty('--sandfall-accent', this.palette.colors[2]);
            canvas.style.setProperty('--sandfall-accent-alt', this.palette.colors[1]);
            canvas.style.setProperty('--sandfall-palette', this.palette.id);
        }
    }

    _ensureStatus() {
        if (this.status || typeof document === 'undefined') return;
        let status = null;
        if (typeof document.getElementById === 'function') {
            status = document.getElementById('sandfall-status');
        }
        const parent = this.canvas?.parentNode;
        if (!status && parent && typeof parent.querySelector === 'function') {
            status = parent.querySelector('.sandfall-status');
        }
        if (!status && parent && typeof document.createElement === 'function') {
            status = document.createElement('div');
            status.className = 'sandfall-status sandfall-sr-only';
            status.setAttribute('role', 'status');
            status.setAttribute('aria-live', 'polite');
            status.setAttribute('aria-atomic', 'true');
            status.style.position = 'absolute';
            status.style.width = '1px';
            status.style.height = '1px';
            status.style.padding = '0';
            status.style.margin = '-1px';
            status.style.overflow = 'hidden';
            status.style.clip = 'rect(0, 0, 0, 0)';
            status.style.whiteSpace = 'nowrap';
            status.style.border = '0';
            if (typeof parent.insertBefore === 'function' && this.canvas?.nextSibling) {
                parent.insertBefore(status, this.canvas.nextSibling);
            } else if (typeof parent.appendChild === 'function') {
                parent.appendChild(status);
            } else {
                status = null;
            }
            this._ownsStatus = Boolean(status);
        }
        if (status) {
            status.setAttribute?.('role', 'status');
            status.setAttribute?.('aria-live', 'polite');
            status.setAttribute?.('aria-atomic', 'true');
            if (!status.textContent) {
                status.textContent = 'Sandfall ready. Drag to pour, or press Space to toggle pouring.';
            }
        }
        this.status = status;
        this.statusElement = status;
    }

    _announce(message) {
        this._ensureStatus();
        if (this.status && this.status.textContent !== message) this.status.textContent = message;
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    _clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    _hexToRgb(hex) {
        const value = hex.replace('#', '');
        const number = Number.parseInt(value.length === 3
            ? value.split('').map((character) => character + character).join('')
            : value, 16);
        return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
    }

    _buildMaterials() {
        this._materials = [null];
        for (const palette of this.palettes) {
            for (const hex of palette.colors) {
                const [r, g, b] = this._hexToRgb(hex);
                this._materials.push({
                    hex,
                    base: [r, g, b],
                    light: [
                        Math.round(r * 0.52 + 255 * 0.48),
                        Math.round(g * 0.52 + 255 * 0.48),
                        Math.round(b * 0.52 + 255 * 0.48)
                    ],
                    dark: [Math.round(r * 0.7), Math.round(g * 0.7), Math.round(b * 0.72)]
                });
            }
        }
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

    _resizeGrid(width, height, preserve = true) {
        width = Math.max(1, width);
        height = Math.max(1, height);
        const cellSize = Math.max(3.25,
            width / SANDFALL_MAX_GRID_WIDTH,
            height / SANDFALL_MAX_GRID_HEIGHT,
            Math.sqrt(width * height / SANDFALL_MAX_GRID_CELLS));
        let cols = Math.max(4, Math.ceil(width / cellSize));
        let rows = Math.max(4, Math.ceil(height / cellSize));
        const gridScale = Math.max(1,
            cols / SANDFALL_MAX_GRID_WIDTH,
            rows / SANDFALL_MAX_GRID_HEIGHT,
            Math.sqrt(cols * rows / SANDFALL_MAX_GRID_CELLS));
        if (gridScale > 1) {
            cols = Math.max(4, Math.floor(cols / gridScale));
            rows = Math.max(4, Math.floor(rows / gridScale));
        }
        const oldGrid = this.grid;
        const oldShades = this.shades;
        const nextGrid = new Uint8Array(cols * rows);
        const nextShades = new Uint8Array(cols * rows);

        if (preserve && this.cols && this.rows && oldGrid.length === this.cols * this.rows) {
            for (let y = 0; y < rows; y++) {
                const oldY = Math.min(this.rows - 1, Math.floor(y * this.rows / rows));
                for (let x = 0; x < cols; x++) {
                    const oldX = Math.min(this.cols - 1, Math.floor(x * this.cols / cols));
                    const oldIndex = oldY * this.cols + oldX;
                    const index = y * cols + x;
                    nextGrid[index] = oldGrid[oldIndex];
                    nextShades[index] = oldShades[oldIndex];
                }
            }
        }

        this.cols = cols;
        this.rows = rows;
        this.gridWidth = cols;
        this.gridHeight = rows;
        this.cellSize = width / cols;
        this.grid = nextGrid;
        this.shades = nextShades;
        this.moved = new Uint8Array(cols * rows);
        this.sandCount = 0;
        for (let i = 0; i < nextGrid.length; i++) {
            if (nextGrid[i]) this.sandCount++;
        }
        this._simulationAwake = this.sandCount > 0;
        this._renderDirty = true;
        this._renderCanvas = null;
        this._renderCtx = null;
        this._renderImage = null;
        this._backgroundImage = null;
        this._resourceKey = '';
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        this._setPouring(false, false);
        this.activePointerId = null;
        super.resize(width, height);
        this._resizeGrid(width, height, true);
        this.source.x = this._clamp(this.source.x * sx, 0, this.width);
        this.source.y = this._clamp(this.source.y * sy, 0, this.height);
        this._syncCanvasState();
        this.requestDraw();
    }

    init() {
        this._ensureStatus();
        this._buildRenderResources();
        this._syncCanvasState();
        this.requestDraw();
    }

    _buildRenderResources() {
        const key = `${this.cols}x${this.rows}`;
        if (this._resourceKey === key && this._renderCanvas && this._renderImage) return;
        this._resourceKey = key;
        this._renderCanvas = null;
        this._renderCtx = null;
        this._renderImage = null;
        this._backgroundImage = null;
        const width = this.cols * SANDFALL_RENDER_SCALE;
        const height = this.rows * SANDFALL_RENDER_SCALE;
        const ctx = this._createLayer(width, height);
        if (!ctx || typeof ctx.createImageData !== 'function') return;
        try {
            const background = ctx.createImageData(width, height);
            const data = background.data;
            for (let y = 0; y < height; y++) {
                const ny = y / Math.max(1, height - 1);
                for (let x = 0; x < width; x++) {
                    const nx = x / Math.max(1, width - 1);
                    const light = Math.max(0, 1 - Math.hypot((nx - 0.47) * 0.95, (ny - 0.25) * 1.25));
                    const floor = Math.exp(-Math.pow((ny - 0.96) / 0.2, 2));
                    const vignette = this._clamp(Math.hypot(nx - 0.5, ny - 0.48) * 1.2, 0, 1);
                    const noise = (((x * 13 + y * 29 + x * y) & 7) / 7 - 0.5) * 1.3;
                    const offset = (y * width + x) * 4;
                    data[offset] = this._clamp(14 + light * 21 + floor * 11 - vignette * 4 + noise, 0, 255);
                    data[offset + 1] = this._clamp(25 + light * 31 + floor * 14 - vignette * 8 + noise, 0, 255);
                    data[offset + 2] = this._clamp(29 + light * 30 + floor * 13 - vignette * 9 + noise, 0, 255);
                    data[offset + 3] = 255;
                }
            }
            this._renderCtx = ctx;
            this._renderCanvas = ctx.canvas;
            this._renderImage = ctx.createImageData(width, height);
            this._backgroundImage = background;
        } catch (_) {
            this._renderCtx = null;
            this._renderCanvas = null;
            this._renderImage = null;
            this._backgroundImage = null;
        }
    }

    _setSource(x, y) {
        this.source.x = this._clamp(Number.isFinite(x) ? x : this.width / 2, 0, this.width);
        this.source.y = this._clamp(Number.isFinite(y) ? y : this.height * 0.24, 0, this.height);
    }

    _setPouring(pouring, announce = true) {
        const next = Boolean(pouring);
        const changed = this.isPouring !== next;
        this.isPouring = next;
        this._syncCanvasState();
        if (announce && changed) {
            if (typeof window !== 'undefined') window.calmHaptics?.(next ? 8 : 5);
            this._announce(next
                ? `Pouring ${this.palette.name} sand. Press Space to stop.`
                : 'Pouring stopped. Press Space to pour again.');
        }
        if (!next) this._pourAccumulator = 0;
    }

    setPalette(index) {
        const number = Number(index);
        if (!Number.isInteger(number) || number < 1 || number > this.palettes.length) return false;
        this.paletteIndex = number - 1;
        this.palette = this.palettes[this.paletteIndex];
        this._syncCanvasState();
        this._announce(`${this.palette.name} palette selected. Existing sand layers keep their colors.`);
        this.requestDraw();
        return true;
    }

    choosePalette(index) {
        return this.setPalette(index);
    }

    _nextMaterial() {
        const band = Math.floor(this.grainSerial / 22 + this._random() * 1.45) % this.palette.colors.length;
        this.grainSerial++;
        return 1 + this.paletteIndex * this.palette.colors.length + band;
    }

    _emitSand(count) {
        const amount = this._clamp(Math.floor(count), 1, 24);
        const centerX = this._clamp(Math.floor(this.source.x / this.cellSize), 0, this.cols - 1);
        const centerY = this._clamp(Math.floor(this.source.y / (this.height / this.rows)), 0, this.rows - 1);
        const offsets = [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]];
        let emitted = 0;

        for (let grain = 0; grain < amount && this.sandCount < this.grid.length; grain++) {
            const material = this._nextMaterial();
            const start = Math.floor(this._random() * offsets.length);
            for (let attempt = 0; attempt < offsets.length; attempt++) {
                const offset = offsets[(start + attempt) % offsets.length];
                const x = centerX + offset[0];
                const y = centerY + offset[1];
                if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) continue;
                const index = y * this.cols + x;
                if (this.grid[index]) continue;
                this.grid[index] = material;
                this.shades[index] = Math.floor(this._random() * 256);
                this.sandCount++;
                emitted++;
                break;
            }
        }
        if (emitted) {
            this._simulationAwake = true;
            this._renderDirty = true;
            if (this.canvas?.dataset) this.canvas.dataset.sandCount = String(this.sandCount);
        }
        return emitted;
    }

    _moveGrain(from, to) {
        this.grid[to] = this.grid[from];
        this.shades[to] = this.shades[from];
        this.grid[from] = 0;
        this.shades[from] = 0;
        this.moved[to] = 1;
    }

    _stepSand() {
        this.moved.fill(0);
        const cols = this.cols;
        const rows = this.rows;
        const grid = this.grid;
        const reverse = this._frame % 2 === 0;
        let movedAny = false;

        for (let y = rows - 2; y >= 0; y--) {
            const row = y * cols;
            for (let column = 0; column < cols; column++) {
                const x = reverse ? cols - 1 - column : column;
                const index = row + x;
                if (!grid[index] || this.moved[index]) continue;
                const below = index + cols;
                if (!grid[below]) {
                    this._moveGrain(index, below);
                    movedAny = true;
                    continue;
                }

                const firstDirection = this._random() < 0.5 ? -1 : 1;
                const diagonal = x + firstDirection;
                const otherDiagonal = x - firstDirection;
                let destination = -1;
                if (diagonal >= 0 && diagonal < cols && !grid[below + firstDirection] &&
                    !this.moved[below + firstDirection]) {
                    destination = below + firstDirection;
                } else if (otherDiagonal >= 0 && otherDiagonal < cols &&
                    !grid[below - firstDirection] && !this.moved[below - firstDirection]) {
                    destination = below - firstDirection;
                }

                if (destination >= 0 && this._random() < 0.74) {
                    this._moveGrain(index, destination);
                    movedAny = true;
                    continue;
                }

                const side = x + firstDirection;
                if (side >= 0 && side < cols && !grid[row + side] && !this.moved[row + side] &&
                    grid[below + firstDirection] && this._random() < 0.16) {
                    this._moveGrain(index, row + side);
                    movedAny = true;
                }
            }
        }
        return movedAny;
    }

    _renderSandImage() {
        this._buildRenderResources();
        const image = this._renderImage;
        const background = this._backgroundImage;
        if (!image || !background) return;
        const data = image.data;
        data.set(background.data);
        const scale = SANDFALL_RENDER_SCALE;
        const width = this.cols * scale;
        const cols = this.cols;
        const grid = this.grid;

        // A two-cell soft contact shadow separates each pile from the dark surface.
        for (let y = 0; y < this.rows - 1; y++) {
            for (let x = 0; x < cols; x++) {
                const index = y * cols + x;
                if (grid[index] || !grid[index + cols]) continue;
                const deepShadow = y + 2 < this.rows && grid[index + cols * 2];
                const factor = deepShadow ? 0.68 : 0.84;
                for (let py = 0; py < scale; py++) {
                    for (let px = 0; px < scale; px++) {
                        const offset = ((y * scale + py) * width + x * scale + px) * 4;
                        data[offset] *= factor;
                        data[offset + 1] *= factor;
                        data[offset + 2] *= factor;
                    }
                }
            }
        }

        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < cols; x++) {
                const index = y * cols + x;
                const value = grid[index];
                if (!value) continue;
                const material = this._materials[value];
                if (!material) continue;
                const surfaceGrain = y > 0 && !grid[index - cols];
                const leftSolid = x > 0 && grid[index - 1] !== 0;
                const rightOpen = x + 1 < cols && !grid[index + 1];
                let depth = 1;
                while (depth < 4 && y + depth < this.rows && grid[index + cols * depth]) depth++;
                const tone = surfaceGrain ? material.light : leftSolid ? material.dark : material.base;
                const shade = this.shades[index] / 255;

                for (let py = 0; py < scale; py++) {
                    for (let px = 0; px < scale; px++) {
                        const hash = (index * 37 + px * 11 + py * 7) & 31;
                        const micro = 0.965 + hash / 31 * 0.07;
                        const bevel = 1 - (px * 0.018 + py * 0.028);
                        const depthShade = surfaceGrain ? 1 : 1 - (depth - 1) * 0.035;
                        const lighting = (0.91 + shade * 0.17) * micro * bevel * depthShade;
                        const offset = ((y * scale + py) * width + x * scale + px) * 4;
                        data[offset] = this._clamp(tone[0] * lighting + (surfaceGrain && py === 0 ? 9 : 0), 0, 255);
                        data[offset + 1] = this._clamp(tone[1] * lighting + (surfaceGrain && py === 0 ? 8 : 0), 0, 255);
                        data[offset + 2] = this._clamp(tone[2] * lighting + (surfaceGrain && py === 0 ? 7 : 0), 0, 255);
                        data[offset + 3] = 255;
                        if (surfaceGrain && rightOpen && px === scale - 1) {
                            data[offset] = Math.min(255, data[offset] + 5);
                            data[offset + 1] = Math.min(255, data[offset + 1] + 4);
                            data[offset + 2] = Math.min(255, data[offset + 2] + 3);
                        }
                    }
                }
            }
        }
        this._renderCtx.putImageData(image, 0, 0);
        this._renderDirty = false;
    }

    _drawVectorFallback(ctx) {
        const gradient = ctx.createLinearGradient(0, 0, this.width * 0.45, this.height);
        gradient.addColorStop(0, '#142b2e');
        gradient.addColorStop(1, '#071419');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);
        const cellWidth = this.width / this.cols;
        const cellHeight = this.height / this.rows;
        for (let i = 0; i < this.grid.length; i++) {
            const material = this._materials[this.grid[i]];
            if (!material) continue;
            ctx.fillStyle = material.hex;
            ctx.fillRect((i % this.cols) * cellWidth, Math.floor(i / this.cols) * cellHeight,
                Math.ceil(cellWidth), Math.ceil(cellHeight));
        }
    }

    _drawSource(ctx) {
        if (this._sourceAlpha < 0.01) return;
        const x = this.source.x;
        const y = this.source.y;
        const alpha = this._sourceAlpha;
        const [r, g, b] = this._hexToRgb(this.palette.colors[2]);
        const pulse = 1 + Math.sin(this.time * 0.075) * 0.06;
        const radius = 10 * pulse;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        if (typeof ctx.createRadialGradient === 'function') {
            const glow = ctx.createRadialGradient(x, y, 0, x, y, 34);
            glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.2 * alpha})`);
            glow.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, ${0.07 * alpha})`);
            glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
            ctx.fillStyle = glow;
            ctx.fillRect(x - 34, y - 34, 68, 68);
        }
        ctx.globalAlpha = alpha * 0.78;
        ctx.strokeStyle = this.palette.colors[2];
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.32;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const angle = i * Math.PI / 2;
            ctx.moveTo(x + Math.cos(angle) * (radius + 4), y + Math.sin(angle) * (radius + 4));
            ctx.lineTo(x + Math.cos(angle) * (radius + 8), y + Math.sin(angle) * (radius + 8));
        }
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = '#f7fff9';
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();

        if (this.isPouring) {
            ctx.fillStyle = this.palette.colors[2];
            for (let i = 0; i < 5; i++) {
                const phase = (this.time * 0.09 + i * 0.2) % 1;
                const grainX = x + Math.sin(i * 4.7 + this.time * 0.025) * 3.5;
                const grainY = y + 7 + phase * 21;
                ctx.globalAlpha = alpha * (1 - phase) * 0.72;
                ctx.fillRect(grainX - 1, grainY - 1.5, 2, 3);
            }
        }
        ctx.restore();
    }

    draw(ctx) {
        if (!ctx) return;
        this._buildRenderResources();
        ctx.save();
        if (this._renderCanvas && this._renderImage) {
            if (this._renderDirty) this._renderSandImage();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(this._renderCanvas, 0, 0,
                this.cols * SANDFALL_RENDER_SCALE, this.rows * SANDFALL_RENDER_SCALE,
                0, 0, this.width, this.height);
        } else {
            this._drawVectorFallback(ctx);
        }
        this._drawSource(ctx);
        ctx.restore();
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? this._clamp(dt, 0, 2) : 1;
        if (!step) return;
        this.time += step;
        this._frame++;
        const sourceTarget = this.isPouring || this.keyboardActive || this.activePointerId !== null ? 1 : 0;
        this._sourceAlpha += (sourceTarget - this._sourceAlpha) * (1 - Math.pow(0.86, step));

        if (this.isPouring) {
            this._pourAccumulator = Math.min(20, this._pourAccumulator + step * 8);
            const count = Math.floor(this._pourAccumulator);
            if (count > 0) {
                this._pourAccumulator -= count;
                this._emitSand(count);
            }
        }
        if (this._simulationAwake && this.sandCount > 0) {
            const moved = this._stepSand();
            if (moved) this._renderDirty = true;
            else this._simulationAwake = false;
        }
    }

    _initAudio() {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.init === 'function') {
            window.audioManager.init();
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.noise === 'function') {
            window.audioManager.noise({
                duration: 0.055,
                volume: 0.045,
                filterType: 'bandpass',
                filterFrequency: 2100,
                variation: this._random()
            });
        }
    }

    clear() {
        this._setPouring(false, false);
        this.activePointerId = null;
        this.grid.fill(0);
        this.shades.fill(0);
        this.moved.fill(0);
        this.sandCount = 0;
        this.grainSerial = 0;
        this._pourAccumulator = 0;
        this._simulationAwake = false;
        this._renderDirty = true;
        if (this.canvas?.dataset) this.canvas.dataset.sandCount = '0';
        this._announce('Sand cleared. Press Space to pour again.');
        this.requestDraw();
    }

    clearSand() {
        this.clear();
    }

    handlePointerDown(e) {
        if (this.activePointerId !== null) return;
        this._initAudio();
        this._ensureStatus();
        this.activePointerId = e.pointerId ?? 0;
        this.keyboardActive = false;
        this._setSource(e.x, e.y);
        this._setPouring(true, false);
        this._emitSand(12);
        this._announce(`Pouring ${this.palette.name} sand. Drag to move the source.`);
        this.requestDraw();
    }

    handlePointerMove(e) {
        if (this.activePointerId === null || (e.pointerId ?? 0) !== this.activePointerId) return;
        const distance = Math.hypot(e.x - this.source.x, e.y - this.source.y);
        this._setSource(e.x, e.y);
        if (this.isPouring && distance > 0.5) {
            this._emitSand(this._clamp(2 + distance / this.cellSize * 1.4, 2, 18));
        }
        this.requestDraw();
    }

    handlePointerUp(e) {
        if (this.activePointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        this.activePointerId = null;
        this._setPouring(false, true);
        this.requestDraw();
    }

    handleInterrupt() {
        const wasPouring = this.isPouring;
        this.activePointerId = null;
        this._setPouring(false, false);
        if (wasPouring) this._syncCanvasState();
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e) || e.ctrlKey || e.metaKey || e.altKey) return;
        const direction = SANDFALL_ARROW_DIRECTIONS[e.key];
        if (direction) {
            e.preventDefault();
            this.activePointerId = null;
            this.keyboardActive = true;
            const step = e.shiftKey ? 36 : 16;
            this.source.x = this._clamp(this.source.x + direction[0] * step, 0, this.width);
            this.source.y = this._clamp(this.source.y + direction[1] * step, 0, this.height);
            this._syncCanvasState();
            this.requestDraw();
            return;
        }
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
            e.preventDefault();
            if (e.repeat) return;
            this._initAudio();
            this.activePointerId = null;
            this.keyboardActive = true;
            this._setPouring(!this.isPouring, true);
            if (this.isPouring) this._emitSand(8);
            this.requestDraw();
        } else if (e.key === 'c' || e.key === 'C') {
            e.preventDefault();
            this.clear();
        } else if (/^[1-5]$/.test(e.key)) {
            e.preventDefault();
            this.setPalette(Number(e.key));
        }
    }

    destroy() {
        this._setPouring(false, false);
        this.activePointerId = null;
        this.grid.fill(0);
        this.shades.fill(0);
        this.moved.fill(0);
        this.sandCount = 0;
        this._renderCanvas = null;
        this._renderCtx = null;
        this._renderImage = null;
        this._backgroundImage = null;
        if (this._ownsStatus && this.status?.remove) this.status.remove();
        this.status = null;
        this.statusElement = null;
        super.destroy();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SandfallToy, SANDFALL_PALETTES };
}
