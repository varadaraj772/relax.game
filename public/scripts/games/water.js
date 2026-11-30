class WaterToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.ripples = [];
        this.koiFish = [];
        this.splashes = [];
        this.motes = [];
        this.lilyPads = [];
        this.lastRippleTime = 0;
        this.time = 0;
        this._seed = 0x51a7c0de;
        this._fishSerial = 0;
        this._bgCanvas = null;
        this._bgW = 0;
        this._bgH = 0;
        this._bgGrad = null;
        this._causticsCanvas = null;
        this._padSprites = [];
        this._bloomSprite = null;
        this._moteSprite = null;
        this._flashSprite = null;
        this.keyboardPointer = { x: this.width / 2, y: this.height / 2 };

        this._makeLilyPads();
        this._placeKoi(this.width || window.innerWidth, this.height || window.innerHeight);
        this._seedMotes();
    }

    _random() {
        this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
        return this._seed / 4294967296;
    }

    _makeLilyPads() {
        const pads = [
            { x: 0.105, y: 0.235, size: 0.145, rotation: -0.42, phase: 0.3, bloom: true },
            { x: 0.875, y: 0.285, size: 0.125, rotation: 0.58, phase: 1.8 },
            { x: 0.045, y: 0.565, size: 0.15, rotation: -1.12, phase: 3.1 },
            { x: 0.945, y: 0.61, size: 0.14, rotation: 1.72, phase: 4.4 },
            { x: 0.205, y: 0.775, size: 0.12, rotation: 2.48, phase: 5.2 },
            { x: 0.79, y: 0.79, size: 0.105, rotation: -2.15, phase: 2.5 }
        ];
        this.lilyPads = pads.map((pad, index) => ({ ...pad, index, sprite: null }));
    }

    _placeKoi(w, h) {
        const width = Math.max(1, w);
        const height = Math.max(1, h);
        this._updateBounds(width, height);
        const compact = width * height < 260000;
        const palettes = [
            {
                name: 'kohaku', color: 'rgba(238, 106, 66, 0.92)',
                top: '#c79b79', middle: '#f2e3c8', bottom: '#fff3d8',
                outline: '#563d35', fin: '#efd8b8', ray: '#a8775d',
                patches: [
                    { x: 0.43, y: -0.05, rx: 0.25, ry: 0.31, rotation: -0.2, color: '#df5939' },
                    { x: 0.04, y: 0.08, rx: 0.31, ry: 0.35, rotation: 0.35, color: '#e96842' },
                    { x: -0.43, y: -0.05, rx: 0.23, ry: 0.27, rotation: -0.35, color: '#c94430' }
                ]
            },
            {
                name: 'yamabuki', color: 'rgba(244, 190, 74, 0.92)',
                top: '#a96f28', middle: '#edbf50', bottom: '#ffe7a0',
                outline: '#59451f', fin: '#f5d985', ray: '#a87828',
                patches: [
                    { x: 0.4, y: 0.04, rx: 0.23, ry: 0.27, rotation: 0.25, color: '#d68b2d' },
                    { x: -0.05, y: -0.06, rx: 0.28, ry: 0.32, rotation: -0.25, color: '#f5cf68' },
                    { x: -0.5, y: 0.05, rx: 0.2, ry: 0.24, rotation: 0.4, color: '#b87524' }
                ]
            },
            {
                name: 'platinum', color: 'rgba(218, 235, 229, 0.92)',
                top: '#7e9da5', middle: '#e4eee7', bottom: '#fbfff1',
                outline: '#344e55', fin: '#dcebe3', ray: '#7d999a',
                patches: [
                    { x: 0.34, y: 0.03, rx: 0.24, ry: 0.3, rotation: -0.3, color: '#263b46' },
                    { x: -0.23, y: -0.04, rx: 0.27, ry: 0.34, rotation: 0.2, color: '#31434b' },
                    { x: -0.61, y: 0.04, rx: 0.13, ry: 0.19, rotation: -0.2, color: '#cf7352' }
                ]
            },
            {
                name: 'showa', color: 'rgba(224, 102, 58, 0.92)',
                top: '#65777b', middle: '#e8e5d6', bottom: '#fff1d7',
                outline: '#27383d', fin: '#ddd9c6', ray: '#776f62',
                patches: [
                    { x: 0.43, y: 0.02, rx: 0.24, ry: 0.3, rotation: 0.15, color: '#dc5938' },
                    { x: 0.02, y: -0.04, rx: 0.31, ry: 0.34, rotation: -0.3, color: '#202f36' },
                    { x: -0.43, y: 0.05, rx: 0.25, ry: 0.29, rotation: 0.35, color: '#e47643' },
                    { x: -0.7, y: -0.04, rx: 0.12, ry: 0.18, rotation: 0, color: '#29383c' }
                ]
            },
            {
                name: 'asagi', color: 'rgba(126, 174, 185, 0.92)',
                top: '#416d7c', middle: '#9bbec3', bottom: '#e1eee5',
                outline: '#284854', fin: '#b9d6cf', ray: '#527e88',
                patches: [
                    { x: 0.48, y: 0.03, rx: 0.16, ry: 0.2, rotation: 0, color: '#d76a50' },
                    { x: -0.38, y: 0.04, rx: 0.17, ry: 0.22, rotation: -0.25, color: '#ca765c' },
                    { x: -0.66, y: -0.02, rx: 0.1, ry: 0.14, rotation: 0.2, color: '#bc6552' }
                ]
            }
        ];
        const layout = [
            { x: 0.22, y: 0.34, tx: 0.53, ty: 0.27, speed: 0.58, scale: 0.057 },
            { x: 0.53, y: 0.64, tx: 0.28, ty: 0.7, speed: 0.5, scale: 0.061 },
            { x: 0.75, y: 0.31, tx: 0.62, ty: 0.53, speed: 0.65, scale: 0.052 },
            { x: 0.37, y: 0.49, tx: 0.73, ty: 0.4, speed: 0.54, scale: 0.048 },
            { x: 0.69, y: 0.7, tx: 0.45, ty: 0.33, speed: 0.6, scale: 0.055 }
        ];
        const count = compact ? 4 : 5;
        this._fishSerial = 0;
        this.koiFish = layout.slice(0, count).map((fish, index) => {
            const palette = palettes[index % palettes.length];
            const r = Math.min(45, Math.max(20, Math.min(width, height) * fish.scale));
            const x = this._clampFishX(fish.x * width, r, width);
            const y = this._clampFishY(fish.y * height, r, height);
            const tx = this._clampFishX(fish.tx * width, r, width);
            const ty = this._clampFishY(fish.ty * height, r, height);
            const id = ++this._fishSerial;
            return {
                id,
                name: palette.name,
                x, y, tx, ty,
                r,
                speed: fish.speed,
                velocity: fish.speed * 0.7,
                color: palette.color,
                palette,
                patches: palette.patches.map((patch, patchIndex) => ({
                    ...patch,
                    seed: 1.7 + patchIndex * 2.31 + index * 0.77
                })),
                angle: Math.atan2(ty - y, tx - x),
                turn: 0,
                tailPhase: this._random() * Math.PI * 2,
                finPhase: this._random() * Math.PI * 2,
                phase: this._random() * Math.PI * 2,
                targetAge: this._random() * 180,
                dart: 0,
                alarm: 0,
                fleeX: 0,
                fleeY: 0
            };
        });
    }

    _updateBounds(width, height) {
        const side = Math.min(112, Math.max(34, width * 0.09));
        const top = Math.min(152, Math.max(82, height * 0.16));
        const bottom = Math.min(208, Math.max(102, height * 0.22));
        this.bounds = {
            minX: side,
            maxX: Math.max(side + 1, width - side),
            minY: top,
            maxY: Math.max(top + 1, height - bottom)
        };
    }

    _clampFishX(value, r, width) {
        const margin = r * 1.72;
        return Math.max(this.bounds.minX + margin, Math.min(this.bounds.maxX - margin, value));
    }

    _clampFishY(value, r, height) {
        const margin = r * 1.48;
        return Math.max(this.bounds.minY + margin, Math.min(this.bounds.maxY - margin, value));
    }

    _randomTarget(fish, awayFrom) {
        const marginX = fish.r * 1.8;
        const marginY = fish.r * 1.55;
        let x = this.bounds.minX + marginX + this._random() *
            Math.max(1, this.bounds.maxX - this.bounds.minX - marginX * 2);
        let y = this.bounds.minY + marginY + this._random() *
            Math.max(1, this.bounds.maxY - this.bounds.minY - marginY * 2);
        if (awayFrom) {
            const dx = fish.x - awayFrom.x;
            const dy = fish.y - awayFrom.y;
            const distance = Math.hypot(dx, dy) || 1;
            x = fish.x + dx / distance * (170 + this._random() * 150);
            y = fish.y + dy / distance * (130 + this._random() * 120);
            x = this._clampFishX(x, fish.r, this.width);
            y = this._clampFishY(y, fish.r, this.height);
        }
        return { x, y };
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
        return layer;
    }

    _ensureResources() {
        if (this._moteSprite) return;
        this._moteSprite = this._createLayer(32, 32);
        this._flashSprite = this._createLayer(128, 128);
        if (this._moteSprite) {
            const ctx = this._moteSprite.getContext('2d');
            const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
            glow.addColorStop(0, 'rgba(220, 255, 242, 0.9)');
            glow.addColorStop(0.18, 'rgba(160, 231, 218, 0.45)');
            glow.addColorStop(1, 'rgba(110, 210, 205, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, 32, 32);
        }
        if (this._flashSprite) {
            const ctx = this._flashSprite.getContext('2d');
            const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
            glow.addColorStop(0, 'rgba(244, 255, 247, 1)');
            glow.addColorStop(0.08, 'rgba(207, 255, 239, 0.85)');
            glow.addColorStop(0.26, 'rgba(113, 229, 215, 0.28)');
            glow.addColorStop(1, 'rgba(76, 194, 194, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, 128, 128);
        }
        for (let i = 0; i < this.lilyPads.length; i++) {
            this._padSprites[i] = this._buildPadSprite(i);
            this.lilyPads[i].sprite = this._padSprites[i];
        }
        this._bloomSprite = this._buildBloomSprite();
    }

    _buildBackground() {
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        const scale = Math.min(1.25, dpr);
        const canvas = this._createLayer(width * scale, height * scale, false);
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.setTransform(scale, 0, 0, scale, 0, 0);

        const water = ctx.createLinearGradient(0, 0, width * 0.25, height);
        water.addColorStop(0, '#071b2a');
        water.addColorStop(0.42, '#0a3440');
        water.addColorStop(1, '#041d29');
        ctx.fillStyle = water;
        ctx.fillRect(0, 0, width, height);

        const moonlight = ctx.createRadialGradient(
            width * 0.43, height * 0.18, 0,
            width * 0.43, height * 0.18, Math.max(width, height) * 0.78
        );
        moonlight.addColorStop(0, 'rgba(65, 153, 153, 0.31)');
        moonlight.addColorStop(0.38, 'rgba(31, 111, 120, 0.16)');
        moonlight.addColorStop(1, 'rgba(5, 28, 39, 0)');
        ctx.fillStyle = moonlight;
        ctx.fillRect(0, 0, width, height);

        const centerLight = ctx.createRadialGradient(
            width * 0.57, height * 0.52, 0,
            width * 0.57, height * 0.52, Math.min(width, height) * 0.58
        );
        centerLight.addColorStop(0, 'rgba(31, 116, 113, 0.13)');
        centerLight.addColorStop(1, 'rgba(3, 28, 37, 0)');
        ctx.fillStyle = centerLight;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const shafts = [
            [-0.08, 0.13, 0.2, 0.05],
            [0.22, 0.11, 0.29, 0.055],
            [0.53, 0.085, 0.61, 0.045],
            [0.79, 0.12, 0.87, 0.04]
        ];
        for (const shaft of shafts) {
            const x1 = width * shaft[0];
            const x2 = width * shaft[1];
            const topWidth = width * shaft[2];
            const bottomWidth = width * shaft[3];
            const gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, 'rgba(132, 221, 209, 0.052)');
            gradient.addColorStop(0.55, 'rgba(93, 192, 188, 0.026)');
            gradient.addColorStop(1, 'rgba(64, 162, 171, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(x1, -20);
            ctx.lineTo(x1 + topWidth, -20);
            ctx.lineTo(x2 + bottomWidth, height + 20);
            ctx.lineTo(x2, height + 20);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();

        // Soft, out-of-focus pond stones give the clear water a sense of depth.
        const stones = [
            [0.02, 0.91, 0.18, 0.07], [0.19, 1.01, 0.2, 0.08],
            [0.83, 0.98, 0.22, 0.08], [1.02, 0.82, 0.16, 0.09],
            [0.96, 0.14, 0.15, 0.07], [0.08, 0.12, 0.13, 0.055]
        ];
        for (const stone of stones) {
            ctx.save();
            ctx.translate(width * stone[0], height * stone[1]);
            ctx.scale(1, stone[3] / stone[2]);
            const radius = Math.max(width, height) * stone[2];
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
            gradient.addColorStop(0, 'rgba(22, 61, 65, 0.32)');
            gradient.addColorStop(0.55, 'rgba(12, 42, 51, 0.2)');
            gradient.addColorStop(1, 'rgba(5, 26, 36, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Fine sediment is baked into the cache rather than redrawn every frame.
        for (let i = 0; i < 290; i++) {
            const x = this._random() * width;
            const y = this._random() * height;
            const radius = 0.25 + this._random() * 1.05;
            ctx.fillStyle = `rgba(157, 209, 193, ${0.018 + this._random() * 0.045})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 18; i++) {
            const y = 18 + this._random() * height * 0.2;
            const x = width * (0.28 + this._random() * 0.42);
            const length = 18 + this._random() * width * 0.075;
            ctx.strokeStyle = `rgba(151, 220, 211, ${0.015 + this._random() * 0.025})`;
            ctx.lineWidth = 0.7 + this._random();
            ctx.beginPath();
            ctx.moveTo(x - length, y);
            ctx.quadraticCurveTo(x, y + 2.5, x + length, y);
            ctx.stroke();
        }
        ctx.restore();

        const vignette = ctx.createRadialGradient(
            width * 0.5, height * 0.48, Math.min(width, height) * 0.2,
            width * 0.5, height * 0.48, Math.max(width, height) * 0.73
        );
        vignette.addColorStop(0, 'rgba(0, 7, 17, 0)');
        vignette.addColorStop(0.62, 'rgba(0, 8, 18, 0.15)');
        vignette.addColorStop(1, 'rgba(0, 5, 14, 0.72)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);

        const topShade = ctx.createLinearGradient(0, 0, 0, Math.min(170, height * 0.25));
        topShade.addColorStop(0, 'rgba(2, 10, 21, 0.48)');
        topShade.addColorStop(1, 'rgba(2, 10, 21, 0)');
        ctx.fillStyle = topShade;
        ctx.fillRect(0, 0, width, Math.min(170, height * 0.25));

        const bottomShade = ctx.createLinearGradient(0, height, 0, height - Math.min(220, height * 0.3));
        bottomShade.addColorStop(0, 'rgba(1, 9, 19, 0.58)');
        bottomShade.addColorStop(1, 'rgba(1, 9, 19, 0)');
        ctx.fillStyle = bottomShade;
        ctx.fillRect(0, height - Math.min(220, height * 0.3), width, Math.min(220, height * 0.3));

        this._bgCanvas = canvas;
        this._bgW = width;
        this._bgH = height;
        this._bgGrad = water;
        this._buildCaustics();
    }

    _buildCaustics() {
        const width = Math.max(1, this.width);
        const height = Math.max(1, this.height);
        const cw = Math.max(96, Math.min(420, Math.round(width / 3)));
        const ch = Math.max(72, Math.round(cw * height / Math.max(1, width)));
        const canvas = this._createLayer(cw, ch);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const image = ctx.createImageData(cw, ch);
        const data = image.data;
        for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
                const a = x * 0.072 + Math.sin(y * 0.051 + 0.7) * 1.55;
                const b = y * 0.079 + Math.sin(x * 0.043 + 1.9) * 1.4;
                const c = (x + y) * 0.036 + Math.sin(x * 0.027 - y * 0.019) * 1.8;
                const field = Math.sin(a) + Math.sin(b) + 0.48 * Math.sin(c);
                const ridge = Math.exp(-field * field * 10.5);
                const fineField = Math.sin(x * 0.139 + Math.sin(y * 0.087)) +
                    Math.sin(y * 0.127 + Math.cos(x * 0.071));
                const fine = Math.exp(-fineField * fineField * 18) * 0.28;
                const alpha = Math.min(92, (ridge * 67 + fine * 30));
                const offset = (y * cw + x) * 4;
                data[offset] = 133;
                data[offset + 1] = 220;
                data[offset + 2] = 208;
                data[offset + 3] = alpha;
            }
        }
        ctx.putImageData(image, 0, 0);
        this._causticsCanvas = canvas;
    }

    _buildPadSprite(index) {
        const canvas = this._createLayer(256, 256);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        let seed = 9187 + index * 4711;
        const random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
        const cx = 124;
        const cy = 122;
        const radius = 88 + random() * 7;
        const notch = 0.3 + random() * 0.13;
        const start = notch / 2;
        const end = Math.PI * 2 - notch / 2;
        const edge = (angle) => radius * (1 + Math.sin(angle * 7 + index) * 0.012 +
            Math.sin(angle * 13 + index * 0.7) * 0.006);

        ctx.save();
        ctx.translate(cx + 8, cy + 14);
        ctx.scale(1, 0.77);
        const shadow = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius * 1.18);
        shadow.addColorStop(0, 'rgba(0, 8, 18, 0.4)');
        shadow.addColorStop(0.58, 'rgba(0, 10, 19, 0.25)');
        shadow.addColorStop(1, 'rgba(0, 10, 19, 0)');
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const padPath = () => {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(start) * edge(start), cy + Math.sin(start) * edge(start));
            const segments = 64;
            for (let i = 1; i <= segments; i++) {
                const angle = start + (end - start) * i / segments;
                ctx.lineTo(cx + Math.cos(angle) * edge(angle), cy + Math.sin(angle) * edge(angle));
            }
            ctx.closePath();
        };
        padPath();
        const leaf = ctx.createRadialGradient(
            cx - radius * 0.34, cy - radius * 0.4, radius * 0.06,
            cx, cy, radius * 1.15
        );
        leaf.addColorStop(0, '#548f78');
        leaf.addColorStop(0.43, '#347362');
        leaf.addColorStop(0.82, '#20594f');
        leaf.addColorStop(1, '#153f3c');
        ctx.fillStyle = leaf;
        ctx.fill();
        ctx.strokeStyle = 'rgba(145, 207, 166, 0.27)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.save();
        padPath();
        ctx.clip();
        const innerShade = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        innerShade.addColorStop(0, 'rgba(190, 231, 181, 0.11)');
        innerShade.addColorStop(0.55, 'rgba(8, 51, 44, 0)');
        innerShade.addColorStop(1, 'rgba(1, 29, 32, 0.26)');
        ctx.fillStyle = innerShade;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        const veinCount = 19;
        for (let i = 0; i < veinCount; i++) {
            const angle = start + (end - start) * (i + 0.5) / veinCount;
            const length = edge(angle) * 0.96;
            const bend = Math.sin(i * 1.9 + index) * 0.045;
            ctx.strokeStyle = 'rgba(173, 220, 174, 0.25)';
            ctx.lineWidth = i % 4 === 0 ? 1.25 : 0.75;
            ctx.beginPath();
            ctx.moveTo(cx - 3, cy + 1);
            ctx.quadraticCurveTo(
                cx + Math.cos(angle + bend) * length * 0.52,
                cy + Math.sin(angle + bend) * length * 0.52,
                cx + Math.cos(angle) * length,
                cy + Math.sin(angle) * length
            );
            ctx.stroke();

            if (i % 2 === 0) {
                for (const amount of [0.48, 0.67]) {
                    const bx = cx + Math.cos(angle) * length * amount;
                    const by = cy + Math.sin(angle) * length * amount;
                    ctx.strokeStyle = 'rgba(139, 194, 154, 0.16)';
                    ctx.lineWidth = 0.6;
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    ctx.quadraticCurveTo(
                        bx + Math.cos(angle + 0.16) * 13,
                        by + Math.sin(angle + 0.16) * 13,
                        bx + Math.cos(angle + 0.26) * 23,
                        by + Math.sin(angle + 0.26) * 23
                    );
                    ctx.stroke();
                }
            }
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(185, 226, 187, 0.23)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(start) * edge(start), cy + Math.sin(start) * edge(start));
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(end) * edge(end), cy + Math.sin(end) * edge(end));
        ctx.stroke();

        for (let i = 0; i < 3; i++) {
            const angle = 1.2 + random() * 4.6;
            const distance = radius * (0.35 + random() * 0.4);
            const x = cx + Math.cos(angle) * distance;
            const y = cy + Math.sin(angle) * distance;
            const dropRadius = 1.6 + random() * 1.7;
            const dew = ctx.createRadialGradient(x - 0.6, y - 0.8, 0, x, y, dropRadius);
            dew.addColorStop(0, 'rgba(241, 255, 241, 0.82)');
            dew.addColorStop(0.35, 'rgba(188, 230, 211, 0.32)');
            dew.addColorStop(1, 'rgba(120, 190, 179, 0.05)');
            ctx.fillStyle = dew;
            ctx.beginPath();
            ctx.arc(x, y, dropRadius, 0, Math.PI * 2);
            ctx.fill();
        }
        return canvas;
    }

    _buildBloomSprite() {
        const canvas = this._createLayer(160, 160);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        const cx = 80;
        const cy = 82;
        ctx.save();
        ctx.translate(cx + 3, cy + 7);
        ctx.scale(1, 0.72);
        const shadow = ctx.createRadialGradient(0, 0, 2, 0, 0, 43);
        shadow.addColorStop(0, 'rgba(0, 12, 20, 0.35)');
        shadow.addColorStop(1, 'rgba(0, 12, 20, 0)');
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 0, 43, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const petal = (angle, length, width, inner, outer) => {
            ctx.save();
            ctx.rotate(angle);
            const gradient = ctx.createLinearGradient(0, 2, 0, -length);
            gradient.addColorStop(0, inner);
            gradient.addColorStop(0.58, outer);
            gradient.addColorStop(1, 'rgba(239, 250, 238, 0.88)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(-4, 2);
            ctx.bezierCurveTo(-width, -length * 0.28, -width * 0.72, -length * 0.82, 0, -length);
            ctx.bezierCurveTo(width * 0.72, -length * 0.82, width, -length * 0.28, 4, 2);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 244, 0.25)';
            ctx.lineWidth = 0.65;
            ctx.stroke();
            ctx.restore();
        };
        for (let layer = 0; layer < 2; layer++) {
            const count = layer === 0 ? 9 : 7;
            for (let i = 0; i < count; i++) {
                petal(
                    i / count * Math.PI * 2 + layer * 0.34,
                    layer === 0 ? 40 : 29,
                    layer === 0 ? 12 : 10,
                    layer === 0 ? 'rgba(176, 205, 198, 0.88)' : 'rgba(224, 181, 181, 0.9)',
                    layer === 0 ? 'rgba(210, 232, 220, 0.94)' : 'rgba(247, 222, 216, 0.96)'
                );
            }
        }
        const center = ctx.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, 12);
        center.addColorStop(0, '#fff0a8');
        center.addColorStop(0.55, '#d9b75c');
        center.addColorStop(1, '#93733c');
        ctx.fillStyle = center;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 239, 159, 0.8)';
        for (let i = 0; i < 11; i++) {
            const angle = i * 2.399;
            const distance = 2 + (i % 4) * 1.8;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 1.05, 0, Math.PI * 2);
            ctx.fill();
        }
        return canvas;
    }

    _ensureBackground() {
        if (!this._bgCanvas || this._bgW !== this.width || this._bgH !== this.height) {
            this._buildBackground();
        }
        this._ensureResources();
    }

    _seedMotes() {
        const count = Math.min(46, Math.max(24, Math.round(this.width * this.height / 34000)));
        this.motes = [];
        for (let i = 0; i < count; i++) {
            this.motes.push({
                x: this._random() * this.width,
                y: this._random() * this.height,
                vx: -0.035 + this._random() * 0.09,
                vy: -0.025 - this._random() * 0.085,
                size: 0.45 + this._random() * 1.25,
                alpha: 0.1 + this._random() * 0.25,
                phase: this._random() * Math.PI * 2,
                front: this._random() > 0.72
            });
        }
    }

    resize(width, height) {
        const oldWidth = this.width || width;
        const oldHeight = this.height || height;
        super.resize(width, height);
        this._updateBounds(width, height);
        const sx = oldWidth > 0 ? width / oldWidth : 1;
        const sy = oldHeight > 0 ? height / oldHeight : 1;
        const sizeScale = Math.max(0.72, Math.min(1.4, Math.min(sx, sy)));

        if (!this.koiFish.length) {
            this._placeKoi(width, height);
        } else {
            for (const fish of this.koiFish) {
                fish.x *= sx;
                fish.y *= sy;
                fish.tx *= sx;
                fish.ty *= sy;
                fish.r = Math.max(17, Math.min(48, fish.r * sizeScale));
                fish.x = this._clampFishX(fish.x, fish.r, width);
                fish.y = this._clampFishY(fish.y, fish.r, height);
                fish.tx = this._clampFishX(fish.tx, fish.r, width);
                fish.ty = this._clampFishY(fish.ty, fish.r, height);
                fish.fleeX = 0;
                fish.fleeY = 0;
                fish.dart *= 0.5;
            }
        }
        for (const ripple of this.ripples) {
            ripple.x *= sx;
            ripple.y *= sy;
            ripple.radius *= Math.min(sx, sy);
            ripple.speed *= Math.min(sx, sy);
        }
        for (const splash of this.splashes) {
            splash.x *= sx;
            splash.y *= sy;
            splash.vx *= sx;
            splash.vy *= sy;
        }
        for (const mote of this.motes) {
            mote.x *= sx;
            mote.y *= sy;
        }
        this.keyboardPointer = { x: width / 2, y: height / 2 };
        this._bgCanvas = null;
        this._causticsCanvas = null;
        this._bgW = 0;
        this._bgH = 0;
        this.requestDraw();
    }

    update(dt = 1) {
        const step = Number.isFinite(dt) ? dt : 1;
        this.time += step;
        this._updateRipples(step);
        this._updateSplashes(step);
        this._updateMotes(step);
        this._updateFish(step);
    }

    _makeRipple(x, y, force, ambient = false) {
        const strong = Boolean(force);
        return {
            x, y,
            radius: 0,
            alpha: ambient ? 0.2 : 1,
            speed: ambient ? 1.15 : strong ? 4.15 : 3.25,
            age: 0,
            life: ambient ? 125 : strong ? 185 : 158,
            fade: ambient ? 0.004 : strong ? 0.0052 : 0.0072,
            flash: ambient ? 0 : strong ? 1 : 0.36,
            force: strong,
            strength: ambient ? 0.12 : strong ? 1 : 0.62,
            phase: this._random() * Math.PI * 2,
            scaredFish: [],
            ambient
        };
    }

    _updateRipples(dt) {
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const ripple = this.ripples[i];
            ripple.age += dt;
            ripple.radius += ripple.speed * dt;
            ripple.speed *= Math.pow(0.986, dt);
            ripple.alpha = Math.max(0, ripple.alpha - ripple.fade * dt);
            ripple.flash *= Math.pow(0.78, dt);

            if (!ripple.ambient && ripple.age > 5 && ripple.alpha > 0.16) {
                for (const fish of this.koiFish) {
                    if (ripple.scaredFish.includes(fish.id)) continue;
                    const distance = Math.hypot(fish.x - ripple.x, fish.y - ripple.y);
                    if (Math.abs(distance - ripple.radius) < 34) {
                        ripple.scaredFish.push(fish.id);
                        this._startleFish(fish, ripple, ripple.force ? 0.38 : 0.2, false);
                    }
                }
            }
            if (ripple.alpha <= 0 || ripple.age > ripple.life) this.ripples.splice(i, 1);
        }
    }

    _startleFish(fish, ripple, strength, chooseTarget) {
        let dx = fish.x - ripple.x;
        let dy = fish.y - ripple.y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.001) {
            const angle = this._random() * Math.PI * 2;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
        }
        const ux = dx / distance;
        const uy = dy / distance;
        fish.fleeX += ux * strength * 1.7;
        fish.fleeY += uy * strength * 1.7;
        fish.dart = Math.max(fish.dart, strength);
        fish.alarm = Math.max(fish.alarm, strength);
        if (chooseTarget || strength > 0.3) {
            const target = this._randomTarget(fish, ripple);
            fish.tx = target.x;
            fish.ty = target.y;
            fish.targetAge = 0;
        }
    }

    _updateFish(dt) {
        if (!this.koiFish.length) return;
        const separations = this.koiFish.map(() => ({ x: 0, y: 0 }));
        for (let i = 0; i < this.koiFish.length; i++) {
            for (let j = i + 1; j < this.koiFish.length; j++) {
                const a = this.koiFish[i];
                const b = this.koiFish[j];
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const distance = Math.hypot(dx, dy) || 1;
                const comfortable = (a.r + b.r) * 1.25;
                if (distance < comfortable) {
                    const force = (comfortable - distance) / comfortable;
                    separations[i].x += dx / distance * force;
                    separations[i].y += dy / distance * force;
                    separations[j].x -= dx / distance * force;
                    separations[j].y -= dy / distance * force;
                }
            }
        }

        for (let i = 0; i < this.koiFish.length; i++) {
            const fish = this.koiFish[i];
            fish.targetAge += dt;
            const targetDistance = Math.hypot(fish.tx - fish.x, fish.ty - fish.y);
            if (targetDistance < 26 || fish.targetAge > 260 + fish.id * 19) {
                const target = this._randomTarget(fish);
                fish.tx = target.x;
                fish.ty = target.y;
                fish.targetAge = 0;
            }

            fish.fleeX *= Math.pow(0.94, dt);
            fish.fleeY *= Math.pow(0.94, dt);
            fish.dart *= Math.pow(0.975, dt);
            fish.alarm *= Math.pow(0.96, dt);

            const wander = Math.sin(this.time * 0.004 + fish.phase) * 18;
            let dx = fish.tx - fish.x + fish.fleeX * 145 + separations[i].x * 95 + wander;
            let dy = fish.ty - fish.y + fish.fleeY * 145 + separations[i].y * 95 +
                Math.cos(this.time * 0.0033 + fish.phase * 1.4) * 14;

            // Soft edge pressure keeps the koi in the open water between the UI rails.
            const marginX = fish.r * 1.7;
            const marginY = fish.r * 1.45;
            if (fish.x < this.bounds.minX + marginX + 34) {
                dx += (this.bounds.minX + marginX + 34 - fish.x) * 0.34;
            }
            if (fish.x > this.bounds.maxX - marginX - 34) {
                dx -= (fish.x - (this.bounds.maxX - marginX - 34)) * 0.34;
            }
            if (fish.y < this.bounds.minY + marginY + 28) {
                dy += (this.bounds.minY + marginY + 28 - fish.y) * 0.34;
            }
            if (fish.y > this.bounds.maxY - marginY - 28) {
                dy -= (fish.y - (this.bounds.maxY - marginY - 28)) * 0.34;
            }

            const desiredAngle = Math.atan2(dy, dx);
            let difference = desiredAngle - fish.angle;
            while (difference < -Math.PI) difference += Math.PI * 2;
            while (difference > Math.PI) difference -= Math.PI * 2;
            const turnRate = 0.026 + fish.dart * 0.022;
            fish.angle += difference * (1 - Math.exp(-turnRate * dt));
            const desiredTurn = Math.max(-1, Math.min(1, difference / 1.15));
            fish.turn += (desiredTurn - fish.turn) * (1 - Math.exp(-0.065 * dt));

            const alignment = Math.max(0.22, Math.cos(difference));
            const cruise = fish.speed * (0.86 + Math.sin(this.time * 0.008 + fish.phase) * 0.1);
            const desiredSpeed = cruise * (0.48 + alignment * 0.52) * (1 + fish.dart * 1.65);
            fish.velocity += (desiredSpeed - fish.velocity) * (1 - Math.exp(-0.07 * dt));
            fish.x += Math.cos(fish.angle) * fish.velocity * dt + fish.fleeX * 0.22 * dt;
            fish.y += Math.sin(fish.angle) * fish.velocity * dt + fish.fleeY * 0.22 * dt;
            fish.tailPhase += (0.072 + fish.velocity * 0.052 + fish.dart * 0.045) * dt;
            fish.finPhase += (0.052 + fish.velocity * 0.025) * dt;

            // A very soft final containment correction only matters after extreme resizes.
            const minX = this.bounds.minX + fish.r * 0.9;
            const maxX = this.bounds.maxX - fish.r * 0.9;
            const minY = this.bounds.minY + fish.r * 0.8;
            const maxY = this.bounds.maxY - fish.r * 0.8;
            if (fish.x < minX) fish.x += (minX - fish.x) * 0.08 * dt;
            if (fish.x > maxX) fish.x -= (fish.x - maxX) * 0.08 * dt;
            if (fish.y < minY) fish.y += (minY - fish.y) * 0.08 * dt;
            if (fish.y > maxY) fish.y -= (fish.y - maxY) * 0.08 * dt;

            if (!this.engine || !this.engine.paused) {
                if (this._random() < 0.00125 * dt) {
                    const ripple = this._makeRipple(
                        fish.x - Math.cos(fish.angle) * fish.r * 1.25,
                        fish.y - Math.sin(fish.angle) * fish.r * 1.25,
                        false,
                        true
                    );
                    this.ripples.push(ripple);
                    if (this.ripples.length > 80) this.ripples.shift();
                }
            }
        }
    }

    _updateSplashes(dt) {
        for (let i = this.splashes.length - 1; i >= 0; i--) {
            const drop = this.splashes[i];
            drop.x += drop.vx * dt;
            drop.y += drop.vy * dt;
            drop.vx *= Math.pow(0.972, dt);
            drop.vy *= Math.pow(0.972, dt);
            drop.life -= dt;
            if (drop.life <= 0) this.splashes.splice(i, 1);
        }
    }

    _updateMotes(dt) {
        for (const mote of this.motes) {
            mote.x += (mote.vx + Math.sin(this.time * 0.006 + mote.phase) * 0.025) * dt;
            mote.y += mote.vy * dt;
            if (mote.x < -8) mote.x = this.width + 8;
            if (mote.x > this.width + 8) mote.x = -8;
            if (mote.y < -8) mote.y = this.height + 8;
            if (mote.y > this.height + 8) mote.y = -8;
        }
    }

    _emitSplashes(x, y, force, pointerType) {
        if (!force) return;
        const count = pointerType === 'touch' ? 9 : 7;
        for (let i = 0; i < count; i++) {
            const angle = i / count * Math.PI * 2 + this._random() * 0.65;
            const velocity = 1.15 + this._random() * 2.25;
            this.splashes.push({
                x: x + Math.cos(angle) * (1 + this._random() * 2),
                y: y + Math.sin(angle) * (1 + this._random() * 2),
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity * 0.86,
                life: 17 + this._random() * 15,
                maxLife: 32,
                size: 0.75 + this._random() * 1.25
            });
        }
        if (this.splashes.length > 90) this.splashes.splice(0, this.splashes.length - 90);
    }

    draw(ctx) {
        if (!ctx) return;
        this._ensureBackground();
        ctx.save();
        ctx.fillStyle = this._bgCanvas || '#082c37';
        if (this._bgCanvas) {
            ctx.drawImage(this._bgCanvas, 0, 0, this.width, this.height);
        } else {
            ctx.fillRect(0, 0, this.width, this.height);
        }

        this._drawCaustics(ctx);
        this._drawMotes(ctx, false);
        for (const fish of this.koiFish) this._drawFishShadow(ctx, fish);
        for (const fish of this.koiFish) this._drawFish(ctx, fish);
        this._drawRipples(ctx);
        this._drawLilyPads(ctx);
        this._drawMotes(ctx, true);
        this._drawSplashes(ctx);
        ctx.restore();
    }

    _drawCaustics(ctx) {
        if (!this._causticsCanvas) return;
        const x = Math.sin(this.time * 0.0017) * 8;
        const y = Math.cos(this.time * 0.0013) * 6;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.17 + Math.sin(this.time * 0.003 + 0.8) * 0.018;
        ctx.drawImage(this._causticsCanvas, -12 + x, -12 + y, this.width + 24, this.height + 24);
        ctx.restore();
    }

    _drawMotes(ctx, front) {
        if (!this._moteSprite) return;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const mote of this.motes) {
            if (mote.front !== front) continue;
            const pulse = 0.76 + Math.sin(this.time * 0.011 + mote.phase) * 0.24;
            const size = mote.size * (front ? 6.5 : 4.5);
            ctx.globalAlpha = mote.alpha * pulse * (front ? 0.72 : 0.55);
            ctx.drawImage(this._moteSprite, mote.x - size / 2, mote.y - size / 2, size, size);
        }
        ctx.restore();
    }

    _bodyBend(fish) {
        return Math.sin(fish.tailPhase) * fish.r * (0.038 + fish.dart * 0.022) +
            fish.turn * fish.r * 0.065;
    }

    _traceBody(ctx, fish) {
        const r = fish.r;
        const bend = this._bodyBend(fish);
        const rear = bend * 1.18;
        ctx.beginPath();
        ctx.moveTo(r * 0.98, 0);
        ctx.bezierCurveTo(r * 0.91, -r * 0.16, r * 0.73, -r * 0.34, r * 0.43, -r * 0.41 + bend * 0.12);
        ctx.bezierCurveTo(r * 0.12, -r * 0.48 + bend * 0.35, -r * 0.38, -r * 0.37 + bend * 0.75, -r * 0.78, -r * 0.18 + rear);
        ctx.bezierCurveTo(-r * 0.91, -r * 0.1 + rear * 1.05, -r, rear * 0.98, -r * 1.04, rear);
        ctx.bezierCurveTo(-r, rear + r * 0.1, -r * 0.89, rear + r * 0.16, -r * 0.74, rear + r * 0.22);
        ctx.bezierCurveTo(-r * 0.33, rear + r * 0.38, r * 0.14, r * 0.43 + bend * 0.25, r * 0.46, r * 0.34 + bend * 0.08);
        ctx.bezierCurveTo(r * 0.76, r * 0.25, r * 0.94, r * 0.12, r * 0.98, 0);
        ctx.closePath();
    }

    _traceTail(ctx, fish) {
        const r = fish.r;
        const rear = this._bodyBend(fish) * 1.18;
        const wag = Math.sin(fish.tailPhase) * 0.17 + fish.turn * 0.09;
        const flare = 1 + Math.sin(fish.finPhase * 0.83) * 0.055;
        ctx.save();
        ctx.translate(-r * 0.99, rear);
        ctx.rotate(wag);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.2, -r * 0.07, -r * 0.43, -r * 0.4 * flare, -r * 0.73, -r * 0.48 * flare);
        ctx.bezierCurveTo(-r * 0.88, -r * 0.41 * flare, -r * 0.8, -r * 0.15, -r * 0.66, -r * 0.035);
        ctx.quadraticCurveTo(-r * 0.74, 0, -r * 0.66, r * 0.035);
        ctx.bezierCurveTo(-r * 0.8, r * 0.15, -r * 0.88, r * 0.41 * flare, -r * 0.73, r * 0.48 * flare);
        ctx.bezierCurveTo(-r * 0.43, r * 0.4 * flare, -r * 0.2, r * 0.07, 0, 0);
        ctx.closePath();
        ctx.restore();
    }

    _drawFishShadow(ctx, fish) {
        ctx.save();
        ctx.translate(fish.x + 5, fish.y + 10);
        ctx.rotate(fish.angle);
        ctx.globalAlpha = 0.23;
        ctx.fillStyle = 'rgba(0, 7, 16, 0.72)';
        ctx.shadowColor = 'rgba(0, 5, 13, 0.5)';
        ctx.shadowBlur = 13;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 4;
        this._traceTail(ctx, fish);
        ctx.fill();
        this._traceBody(ctx, fish);
        ctx.fill();
        ctx.restore();
    }

    _drawBlob(ctx, patch, r) {
        const points = [];
        const count = 10;
        for (let i = 0; i < count; i++) {
            const angle = i / count * Math.PI * 2;
            const wobble = 1 + Math.sin(angle * 3 + patch.seed) * 0.11 +
                Math.cos(angle * 5 - patch.seed) * 0.055;
            const x = Math.cos(angle) * patch.rx * r * wobble;
            const y = Math.sin(angle) * patch.ry * r * wobble;
            points.push({
                x: patch.x * r + x * Math.cos(patch.rotation) - y * Math.sin(patch.rotation),
                y: patch.y * r + x * Math.sin(patch.rotation) + y * Math.cos(patch.rotation)
            });
        }
        ctx.beginPath();
        const last = points[count - 1];
        const first = points[0];
        ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
        for (let i = 0; i < count; i++) {
            const point = points[i];
            const next = points[(i + 1) % count];
            ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
        }
        ctx.closePath();
    }

    _drawFish(ctx, fish) {
        const r = fish.r;
        const palette = fish.palette;
        const bend = this._bodyBend(fish);
        const rear = bend * 1.18;
        ctx.save();
        ctx.translate(fish.x, fish.y);
        ctx.rotate(fish.angle);

        // Caudal fin: a translucent, veered fan behind the curved body.
        this._traceTail(ctx, fish);
        const tailGradient = ctx.createLinearGradient(-r * 0.9, 0, -r * 1.75, 0);
        tailGradient.addColorStop(0, palette.fin);
        tailGradient.addColorStop(0.72, palette.fin);
        tailGradient.addColorStop(1, 'rgba(190, 222, 211, 0.3)');
        ctx.globalAlpha = 0.64;
        ctx.fillStyle = tailGradient;
        ctx.fill();
        ctx.strokeStyle = 'rgba(219, 238, 219, 0.3)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.save();
        this._traceTail(ctx, fish);
        ctx.clip();
        ctx.strokeStyle = palette.ray;
        ctx.globalAlpha = 0.27;
        ctx.lineWidth = 0.65;
        for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(-r * 0.98, rear);
            ctx.quadraticCurveTo(-r * 1.35, rear + i * r * 0.07, -r * 1.68, rear + i * r * 0.16);
            ctx.stroke();
        }
        ctx.restore();

        // Dorsal and far pectoral fins sit beneath the silhouette.
        const flutter = Math.sin(fish.finPhase) * r * 0.035;
        ctx.globalAlpha = 0.47;
        ctx.fillStyle = palette.fin;
        ctx.beginPath();
        ctx.moveTo(r * 0.35, -r * 0.31 + bend * 0.1);
        ctx.bezierCurveTo(r * 0.1, -r * 0.68 + flutter, -r * 0.43, -r * 0.69 - flutter, -r * 0.58, -r * 0.2 + rear);
        ctx.bezierCurveTo(-r * 0.24, -r * 0.31 + bend * 0.45, r * 0.08, -r * 0.34 + bend * 0.2, r * 0.35, -r * 0.31 + bend * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(225, 240, 219, 0.25)';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(r * 0.26, r * 0.25 + bend * 0.08);
        ctx.bezierCurveTo(r * 0.02, r * 0.47 + flutter, -r * 0.16, r * 0.76 - flutter, -r * 0.43, r * 0.7);
        ctx.bezierCurveTo(-r * 0.27, r * 0.48, -r * 0.02, r * 0.35, r * 0.26, r * 0.25 + bend * 0.08);
        ctx.closePath();
        ctx.fill();

        // The body is a tapered, curved silhouette rather than an ellipse.
        this._traceBody(ctx, fish);
        const bodyGradient = ctx.createLinearGradient(0, -r * 0.49, 0, r * 0.46);
        bodyGradient.addColorStop(0, palette.top);
        bodyGradient.addColorStop(0.43, palette.middle);
        bodyGradient.addColorStop(1, palette.bottom);
        ctx.globalAlpha = 0.97;
        ctx.fillStyle = bodyGradient;
        ctx.fill();

        ctx.save();
        this._traceBody(ctx, fish);
        ctx.clip();
        for (const patch of fish.patches) {
            this._drawBlob(ctx, patch, r);
            ctx.fillStyle = patch.color;
            ctx.globalAlpha = 0.91;
            ctx.fill();
        }

        // Fine scale arcs and a lateral line make the patterned surface read as koi skin.
        ctx.globalAlpha = 0.13;
        ctx.strokeStyle = '#203c40';
        ctx.lineWidth = 0.55;
        for (let row = -2; row <= 2; row++) {
            for (let column = -4; column <= 3; column++) {
                const x = column * r * 0.18 + (row % 2 ? r * 0.09 : 0);
                const y = row * r * 0.105 + bend * (0.25 - column * 0.07);
                ctx.beginPath();
                ctx.arc(x, y, r * 0.087, 0.12 * Math.PI, 0.88 * Math.PI);
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 0.12;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.69, r * 0.04);
        ctx.bezierCurveTo(r * 0.25, r * 0.13 + bend * 0.2, -r * 0.32, r * 0.12 + bend * 0.7, -r * 0.82, rear + r * 0.04);
        ctx.stroke();

        const sheen = ctx.createLinearGradient(-r * 0.2, -r * 0.5, r * 0.35, r * 0.42);
        sheen.addColorStop(0, 'rgba(255, 255, 239, 0.22)');
        sheen.addColorStop(0.35, 'rgba(255, 255, 239, 0.04)');
        sheen.addColorStop(0.72, 'rgba(4, 35, 42, 0.03)');
        sheen.addColorStop(1, 'rgba(1, 27, 36, 0.25)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = sheen;
        ctx.fillRect(-r * 1.1, -r * 0.6, r * 2.2, r * 1.2);
        ctx.restore();

        this._traceBody(ctx, fish);
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = Math.max(0.8, r * 0.026);
        ctx.stroke();

        // A narrow wet highlight follows the back and gives the koi volume.
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = 'rgba(250, 255, 239, 0.75)';
        ctx.lineWidth = Math.max(0.7, r * 0.025);
        ctx.beginPath();
        ctx.moveTo(r * 0.77, -r * 0.16);
        ctx.bezierCurveTo(r * 0.47, -r * 0.37 + bend * 0.12, r * 0.05, -r * 0.43 + bend * 0.34, -r * 0.35, -r * 0.33 + bend * 0.72);
        ctx.stroke();

        // Near pectoral fin, animated with a delicate independent flutter.
        ctx.save();
        ctx.translate(r * 0.2, -r * 0.27 + bend * 0.1);
        ctx.rotate(-0.12 + Math.sin(fish.finPhase + 0.8) * 0.12);
        const finGradient = ctx.createLinearGradient(0, 0, -r * 0.55, -r * 0.45);
        finGradient.addColorStop(0, palette.fin);
        finGradient.addColorStop(1, 'rgba(198, 227, 215, 0.18)');
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = finGradient;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.08, -r * 0.25 + flutter, -r * 0.42, -r * 0.54, -r * 0.57, -r * 0.43);
        ctx.bezierCurveTo(-r * 0.4, -r * 0.17, -r * 0.16, -r * 0.02, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(233, 246, 229, 0.28)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();

        // Eyes, cheeks, lips and barbels supply the expressive focal detail.
        for (const side of [-1, 1]) {
            const ex = r * 0.64;
            const ey = side * r * 0.19 + bend * 0.08;
            ctx.globalAlpha = 0.95;
            ctx.fillStyle = 'rgba(238, 218, 164, 0.9)';
            ctx.beginPath();
            ctx.arc(ex, ey, r * 0.073, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#10252b';
            ctx.beginPath();
            ctx.arc(ex + r * 0.008, ey, r * 0.05, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 244, 0.92)';
            ctx.beginPath();
            ctx.arc(ex + r * 0.022, ey - r * 0.018, r * 0.016, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = Math.max(0.65, r * 0.021);
        ctx.beginPath();
        ctx.moveTo(r * 0.9, -r * 0.045);
        ctx.quadraticCurveTo(r * 0.985, 0, r * 0.9, r * 0.045);
        ctx.stroke();
        ctx.lineWidth = Math.max(0.5, r * 0.014);
        ctx.beginPath();
        ctx.moveTo(r * 0.87, -r * 0.055);
        ctx.quadraticCurveTo(r * 1.01, -r * 0.12, r * 1.055, -r * 0.085);
        ctx.moveTo(r * 0.87, r * 0.055);
        ctx.quadraticCurveTo(r * 1.01, r * 0.12, r * 1.055, r * 0.085);
        ctx.stroke();
        ctx.restore();
    }

    _drawRipples(ctx) {
        for (const ripple of this.ripples) {
            const radius = Math.max(0, ripple.radius);
            const alpha = ripple.alpha;
            if (radius > 0.5) {
                ctx.save();
                ctx.globalAlpha = alpha * 0.28;
                ctx.strokeStyle = 'rgba(0, 7, 17, 0.75)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(ripple.x, ripple.y, radius + 2.2, 0, Math.PI * 2);
                ctx.stroke();

                ctx.globalCompositeOperation = 'screen';
                const rings = [
                    { radius: radius * 0.54, alpha: 0.13, width: 1 },
                    { radius: radius * 0.76, alpha: 0.24, width: 1.1 },
                    { radius, alpha: 0.66, width: 1.45 }
                ];
                for (const ring of rings) {
                    if (ring.radius < 0.5) continue;
                    ctx.globalAlpha = alpha * ring.alpha * 0.22;
                    ctx.strokeStyle = 'rgba(91, 222, 210, 0.9)';
                    ctx.lineWidth = ring.width + 7;
                    ctx.beginPath();
                    ctx.arc(ripple.x, ripple.y, ring.radius, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.globalAlpha = alpha * ring.alpha;
                    ctx.strokeStyle = 'rgba(185, 249, 233, 0.92)';
                    ctx.lineWidth = ring.width;
                    ctx.stroke();
                }

                const shimmer = Math.sin(ripple.age * 0.025 + ripple.phase) * 0.18;
                ctx.globalAlpha = alpha * 0.3;
                ctx.strokeStyle = 'rgba(241, 255, 247, 0.95)';
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.arc(ripple.x, ripple.y, radius, -Math.PI * 0.82 + shimmer, -Math.PI * 0.18 + shimmer);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(ripple.x, ripple.y, radius, Math.PI * 0.16 + shimmer, Math.PI * 0.57 + shimmer);
                ctx.stroke();
                ctx.restore();
            }

            if (ripple.flash > 0.015 && this._flashSprite) {
                const size = 42 + ripple.age * 6.5;
                ctx.save();
                ctx.globalCompositeOperation = 'screen';
                ctx.globalAlpha = Math.min(0.8, ripple.flash * 0.72);
                ctx.drawImage(this._flashSprite, ripple.x - size / 2, ripple.y - size / 2, size, size);
                ctx.fillStyle = `rgba(236, 255, 246, ${Math.min(0.9, ripple.flash)})`;
                ctx.beginPath();
                ctx.arc(ripple.x, ripple.y, 1.1 + ripple.flash * 1.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    }

    _drawLilyPads(ctx) {
        const shortSide = Math.min(this.width, this.height);
        for (const pad of this.lilyPads) {
            if (!pad.sprite) continue;
            const radius = Math.max(38, Math.min(148, shortSide * pad.size));
            const bob = Math.sin(this.time * 0.0048 + pad.phase) * 1.25;
            const rotation = pad.rotation + Math.sin(this.time * 0.0027 + pad.phase) * 0.009;
            const size = radius * 2.84;
            ctx.save();
            ctx.translate(pad.x * this.width, pad.y * this.height + bob);
            ctx.rotate(rotation);
            ctx.drawImage(pad.sprite, -size / 2, -size / 2, size, size);
            if (pad.bloom && this._bloomSprite) {
                const bloomSize = radius * 1.03;
                ctx.drawImage(
                    this._bloomSprite,
                    -radius * 0.12 - bloomSize / 2,
                    -radius * 0.18 - bloomSize / 2,
                    bloomSize,
                    bloomSize
                );
            }
            ctx.restore();
        }
    }

    _drawSplashes(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        for (const drop of this.splashes) {
            const life = Math.max(0, drop.life / drop.maxLife);
            const alpha = Math.min(1, life * 1.8) * 0.78;
            const speed = Math.hypot(drop.vx, drop.vy) || 1;
            const length = drop.size * (1.2 + speed * 0.55);
            ctx.globalAlpha = alpha * 0.26;
            ctx.strokeStyle = 'rgba(111, 226, 214, 0.95)';
            ctx.lineWidth = drop.size * 3.2;
            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x - drop.vx / speed * length, drop.y - drop.vy / speed * length);
            ctx.stroke();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = 'rgba(225, 255, 244, 0.95)';
            ctx.lineWidth = Math.max(0.65, drop.size * 0.9);
            ctx.stroke();
            ctx.fillStyle = 'rgba(246, 255, 249, 0.95)';
            ctx.beginPath();
            ctx.arc(drop.x, drop.y, drop.size * 0.62, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    addRipple(e, force) {
        const audio = typeof window !== 'undefined' ? window.audioManager : null;
        if (audio && typeof audio.init === 'function') audio.init();
        const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        if (now - this.lastRippleTime < 100 && !force) return;
        this.lastRippleTime = now;
        if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return;

        const ripple = this._makeRipple(e.x, e.y, force);
        this.ripples.push(ripple);
        if (this.ripples.length > 80) this.ripples.shift();
        for (const fish of this.koiFish) {
            const distance = Math.hypot(fish.x - ripple.x, fish.y - ripple.y);
            const range = ripple.force ? 255 : 175;
            if (distance < range) {
                ripple.scaredFish.push(fish.id);
                this._startleFish(fish, ripple, (1 - distance / range) * ripple.strength, true);
            }
        }
        this._emitSplashes(e.x, e.y, force, e.pointerType);
        if (audio && typeof audio.playWaterDrop === 'function') {
            audio.playWaterDrop(force ? 0.8 : 0.2);
        }
        if (force && typeof window !== 'undefined') window.calmHaptics?.(9);
        // Also gives immediate visual feedback while the animation is paused.
        this.requestDraw();
    }

    handlePointerDown(e) {
        this.addRipple(e, true);
    }

    handlePointerMove(e) {
        if (e.buttons > 0) this.addRipple(e, false);
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e)) return;
        const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (directions[e.key]) {
            e.preventDefault();
            const step = e.shiftKey ? 40 : 20;
            this.keyboardPointer.x = Math.max(0, Math.min(this.width, this.keyboardPointer.x + directions[e.key][0] * step));
            this.keyboardPointer.y = Math.max(0, Math.min(this.height, this.keyboardPointer.y + directions[e.key][1] * step));
            this.addRipple(this.keyboardPointer, false);
        } else if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            this.addRipple(this.keyboardPointer, true);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WaterToy };
}
