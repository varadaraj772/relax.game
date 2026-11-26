class GardenToy extends BaseToy {
    constructor(canvas = document.querySelector('canvas')) {
        super(canvas);
        this.animated = false;
        this.layer = null;
        this.layerCtx = null;
        this.layerDpr = 0;
        this.decorLayer = null;
        this.decorCtx = null;
        this.initialized = false;
        this.isRaking = false;
        this.keyboardRaking = false;
        this.activePointerId = null;
        this.lastRakeX = 0;
        this.lastRakeY = 0;
        this.keyboardX = 0;
        this.keyboardY = 0;
        this.resetBtn = document.getElementById('reset-garden-btn');
        this.hint = document.getElementById('garden-hint');
        this.rakeNoiseNode = null;
        this.rakeGainNode = null;
        this.rakeFilter = null;
        this.saveTimer = null;
        this.saveStatus = null;
        this.canSave = false;
        this._draftEpoch = 0;
        try { this.canSave = Boolean(window.localStorage); } catch (_) {}
        this._onReset = this._onReset.bind(this);
        this._onPageHide = () => this._saveGarden();
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;
        this.ensureLayer();
        this.ensureDecor();
        this._ensureSaveStatus();
        this._loadSavedGarden();
        if (this.canSave) window.addEventListener('pagehide', this._onPageHide);
        if (this.resetBtn) this.resetBtn.addEventListener('click', this._onReset);
        this.requestDraw();
    }

    setContext() {
        this.ensureLayer();
        this.ensureDecor();
        this.requestDraw();
    }

    _ensureSaveStatus() {
        if (!this.canSave || this.saveStatus || !this.canvas?.parentNode) return;
        this.saveStatus = document.createElement('span');
        this.saveStatus.className = 'save-status';
        this.saveStatus.setAttribute('role', 'status');
        this.saveStatus.setAttribute('aria-live', 'polite');
        this.saveStatus.textContent = 'Garden saved on this device';
        this.canvas.parentNode.appendChild(this.saveStatus);
    }

    _loadSavedGarden() {
        if (!this.canSave || !this.layerCtx) return;
        try {
            const saved = window.localStorage.getItem('calm-garden-draft');
            if (!saved) return;
            const epoch = this._draftEpoch;
            const image = new Image();
            image.onload = () => {
                if (epoch !== this._draftEpoch) return;
                const scale = Math.max(this.width / image.width, this.height / image.height);
                const width = image.width * scale;
                const height = image.height * scale;
                this.layerCtx.save();
                this.layerCtx.setTransform(this.layerDpr, 0, 0, this.layerDpr, 0, 0);
                this.layerCtx.drawImage(image, (this.width - width) / 2, (this.height - height) / 2, width, height);
                this.layerCtx.restore();
                this.requestDraw();
                this._showSavedStatus();
            };
            image.src = saved;
        } catch (_) {
            // A corrupt or unavailable local snapshot never blocks the garden.
        }
    }

    _scheduleSave() {
        if (!this.canSave) return;
        if (this.saveTimer) window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => {
            this.saveTimer = null;
            this._saveGarden();
        }, 650);
    }

    _saveGarden() {
        if (!this.canSave || !this.layer) return;
        try {
            const maxSide = 720;
            const scale = Math.min(1, maxSide / this.layer.width, maxSide / this.layer.height);
            const snapshot = document.createElement('canvas');
            snapshot.width = Math.max(1, Math.round(this.layer.width * scale));
            snapshot.height = Math.max(1, Math.round(this.layer.height * scale));
            const ctx = snapshot.getContext('2d');
            ctx.drawImage(this.layer, 0, 0, snapshot.width, snapshot.height);
            window.localStorage.setItem('calm-garden-draft', snapshot.toDataURL('image/jpeg', 0.82));
            this._showSavedStatus();
        } catch (_) {
            if (this.saveStatus) this.saveStatus.textContent = 'Local saving is unavailable';
        }
    }

    _showSavedStatus() {
        if (!this.saveStatus) return;
        this.saveStatus.textContent = 'Garden saved on this device';
        this.saveStatus.classList.add('visible');
        window.setTimeout(() => this.saveStatus?.classList.remove('visible'), 2200);
    }

    makeLayer(width, height, dpr) {
        const layer = document.createElement('canvas');
        layer.width = Math.max(1, Math.round(width * dpr));
        layer.height = Math.max(1, Math.round(height * dpr));
        const ctx = layer.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { layer, ctx };
    }

    ensureLayer() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const width = Math.max(1, Math.round(this.width * dpr));
        const height = Math.max(1, Math.round(this.height * dpr));
        if (this.layer && this.layer.width === width && this.layer.height === height) return;

        const previous = this.layer;
        const next = this.makeLayer(this.width, this.height, dpr);
        this.layer = next.layer;
        this.layerCtx = next.ctx;
        this.layerDpr = dpr;

        if (previous) {
            this.layerCtx.drawImage(previous, 0, 0, previous.width, previous.height, 0, 0, this.width, this.height);
        } else {
            this.initSand();
        }
    }

    initSand() {
        if (!this.layerCtx) return;
        const ctx = this.layerCtx;
        const w = this.width;
        const h = this.height;
        ctx.save();
        ctx.setTransform(this.layerDpr, 0, 0, this.layerDpr, 0, 0);
        ctx.fillStyle = '#b99a6b';
        ctx.fillRect(0, 0, w, h);

        const light = ctx.createRadialGradient(w * 0.28, h * 0.18, 0, w * 0.38, h * 0.3, Math.max(w, h) * 0.9);
        light.addColorStop(0, 'rgba(255, 239, 205, 0.52)');
        light.addColorStop(0.48, 'rgba(224, 199, 153, 0.16)');
        light.addColorStop(1, 'rgba(91, 62, 31, 0.2)');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, w, h);

        const area = w * h;
        const specks = Math.min(22000, Math.max(6000, Math.floor(area * 0.06)));
        for (let i = 0; i < specks; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            const size = Math.random() < 0.92 ? 0.65 : 1.2;
            ctx.fillStyle = Math.random() < 0.52
                ? `rgba(255, 246, 222, ${0.035 + Math.random() * 0.1})`
                : `rgba(76, 51, 27, ${0.025 + Math.random() * 0.075})`;
            ctx.fillRect(x, y, size, size);
        }

        // Faint wind-shaped contours keep untouched sand from looking flat.
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
            const y = h * (0.16 + i * 0.105);
            ctx.beginPath();
            ctx.moveTo(-40, y);
            ctx.bezierCurveTo(w * 0.28, y - 26, w * 0.58, y + 32, w + 40, y - 8);
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = i % 2 ? 'rgba(255, 241, 211, 0.055)' : 'rgba(84, 57, 29, 0.04)';
            ctx.stroke();
        }
        ctx.restore();
    }

    ensureDecor() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (this.decorLayer && this.decorLayer.width === Math.round(this.width * dpr) &&
            this.decorLayer.height === Math.round(this.height * dpr)) return;
        const next = this.makeLayer(this.width, this.height, dpr);
        this.decorLayer = next.layer;
        this.decorCtx = next.ctx;
        this.drawDecor();
    }

    drawDecor() {
        const ctx = this.decorCtx;
        const w = this.width;
        const h = this.height;
        const unit = Math.min(w, h);
        ctx.clearRect(0, 0, w, h);

        const vignette = ctx.createRadialGradient(w * 0.48, h * 0.42, unit * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        vignette.addColorStop(0, 'rgba(44, 29, 14, 0)');
        vignette.addColorStop(0.7, 'rgba(44, 29, 14, 0.06)');
        vignette.addColorStop(1, 'rgba(35, 24, 13, 0.34)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);

        const clusters = [
            { x: 0.84, y: 0.27, scale: 1 },
            { x: 0.14, y: 0.76, scale: 0.82 }
        ];
        for (const cluster of clusters) {
            const cx = w * cluster.x;
            const cy = h * cluster.y;
            const size = Math.max(26, Math.min(62, unit * 0.085)) * cluster.scale;
            this.drawStone(ctx, cx - size * 0.72, cy + size * 0.24, size * 0.82, 0.2, 0);
            this.drawStone(ctx, cx + size * 0.42, cy + size * 0.36, size * 0.62, -0.12, 1);
            this.drawStone(ctx, cx - size * 0.05, cy - size * 0.52, size, 0.08, 2);
            this.drawMoss(ctx, cx - size * 0.15, cy + size * 0.62, size * 0.9);
        }
    }

    drawStone(ctx, x, y, radius, rotation, variant) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);

        ctx.save();
        ctx.scale(1.55, 0.62);
        const shadow = ctx.createRadialGradient(4, 8, 1, 4, 8, radius * 1.15);
        shadow.addColorStop(0, 'rgba(35, 25, 16, 0.42)');
        shadow.addColorStop(0.55, 'rgba(35, 25, 16, 0.18)');
        shadow.addColorStop(1, 'rgba(35, 25, 16, 0)');
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const tones = variant === 1
            ? ['#8b8b80', '#555b55', '#303733']
            : variant === 2
                ? ['#a5a296', '#6c7068', '#3d443f']
                : ['#777a70', '#4c534d', '#29302d'];
        const gradient = ctx.createLinearGradient(-radius, -radius, radius, radius);
        gradient.addColorStop(0, tones[0]);
        gradient.addColorStop(0.48, tones[1]);
        gradient.addColorStop(1, tones[2]);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.92, radius * 0.2);
        ctx.bezierCurveTo(-radius * 1.08, -radius * 0.35, -radius * 0.52, -radius * 0.94, radius * 0.12, -radius);
        ctx.bezierCurveTo(radius * 0.82, -radius * 0.96, radius * 1.12, -radius * 0.18, radius * 0.88, radius * 0.48);
        ctx.bezierCurveTo(radius * 0.52, radius * 0.92, -radius * 0.5, radius * 0.82, -radius * 0.92, radius * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(231, 229, 211, 0.2)';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-radius * 0.63, -radius * 0.34);
        ctx.quadraticCurveTo(-radius * 0.1, -radius * 0.82, radius * 0.42, -radius * 0.58);
        ctx.lineWidth = Math.max(1, radius * 0.045);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 255, 239, 0.22)';
        ctx.stroke();
        ctx.restore();
    }

    drawMoss(ctx, x, y, width) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, 0.32);
        const moss = ctx.createRadialGradient(0, 0, 0, 0, 0, width);
        moss.addColorStop(0, 'rgba(83, 101, 61, 0.34)');
        moss.addColorStop(0.6, 'rgba(83, 101, 61, 0.16)');
        moss.addColorStop(1, 'rgba(83, 101, 61, 0)');
        ctx.fillStyle = moss;
        ctx.beginPath();
        ctx.arc(0, 0, width, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    resize(width, height) {
        this.endRake(false);
        super.resize(width, height);
        this.ensureLayer();
        this.ensureDecor();
        this.keyboardX = width / 2;
        this.keyboardY = height / 2;
        this.requestDraw();
    }

    draw(ctx) {
        if (!this.layer) return;
        ctx.clearRect(0, 0, this.width, this.height);
        ctx.drawImage(this.layer, 0, 0, this.layer.width, this.layer.height, 0, 0, this.width, this.height);
        if (this.decorLayer) {
            ctx.drawImage(this.decorLayer, 0, 0, this.decorLayer.width, this.decorLayer.height, 0, 0, this.width, this.height);
        }
    }

    dismissHint() {
        if (this.hint) this.hint.classList.add('dismissed');
    }

    _onReset() {
        window.audioManager.init();
        this.endRake(false);
        this.ensureLayer();
        this.initSand();
        this._draftEpoch++;
        try { window.localStorage.removeItem('calm-garden-draft'); } catch (_) {}
        if (this.saveStatus) this.saveStatus.classList.remove('visible');
        this.requestDraw();
    }

    manageRakeAudio(speed) {
        const audioCtx = window.audioManager.audioCtx;
        if (!audioCtx || audioCtx.state === 'closed' || !this.isRaking) return;
        try {
            if (!this.rakeNoiseNode) {
                const source = audioCtx.createBufferSource();
                source.buffer = window.audioManager.noiseBuffer || window.audioManager.createNoiseBuffer();
                if (!source.buffer) return;
                source.loop = true;
                source.playbackRate.value = 0.72;
                const filter = audioCtx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 420;
                filter.Q.value = 0.45;
                const gain = audioCtx.createGain();
                gain.gain.value = 0;
                source.connect(filter);
                filter.connect(gain);
                gain.connect(window.audioManager.masterGain || audioCtx.destination);
                source.start();
                this.rakeNoiseNode = source;
                this.rakeFilter = filter;
                this.rakeGainNode = gain;
            }
            this.rakeGainNode.gain.setTargetAtTime(Math.min(0.055, speed * 0.0025), audioCtx.currentTime, 0.08);
        } catch (error) {
            console.warn('Rake sound is unavailable.', error);
        }
    }

    stopRakeAudio() {
        const source = this.rakeNoiseNode;
        const gain = this.rakeGainNode;
        const filter = this.rakeFilter;
        if (!source) return;
        try {
            if (gain && window.audioManager.audioCtx) {
                gain.gain.setTargetAtTime(0, window.audioManager.audioCtx.currentTime, 0.025);
            }
            source.onended = () => {
                source.disconnect();
                filter?.disconnect();
                gain?.disconnect();
                if (this.rakeNoiseNode === source) {
                    this.rakeNoiseNode = null;
                    this.rakeGainNode = null;
                    this.rakeFilter = null;
                }
            };
            source.stop(window.audioManager.audioCtx.currentTime + 0.12);
        } catch (_) {
            source.disconnect();
            filter?.disconnect();
            gain?.disconnect();
            this.rakeNoiseNode = null;
            this.rakeGainNode = null;
            this.rakeFilter = null;
        }
    }

    handlePointerDown(e) {
        if (this.activePointerId !== null) return;
        window.audioManager.init();
        this.endRake(false);
        this.activePointerId = e.pointerId;
        this.isRaking = true;
        this.keyboardRaking = false;
        this.lastRakeX = e.x;
        this.lastRakeY = e.y;
        this.manageRakeAudio(0);
    }

    handlePointerMove(e) {
        if (!this.isRaking || this.activePointerId !== e.pointerId) return;
        this.rakeTo(e.x, e.y);
    }

    handlePointerUp(e) {
        if (this.activePointerId !== null && e && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
        this.endRake(true);
    }

    handleInterrupt() {
        this.endRake(false);
    }

    endRake(playSound) {
        const wasRaking = this.isRaking;
        this.isRaking = false;
        this.keyboardRaking = false;
        this.activePointerId = null;
        if (wasRaking) this.stopRakeAudio();
        if (playSound && wasRaking) {
            window.audioManager.playSquelch(0.12);
            window.calmHaptics?.(6);
        }
        this.requestDraw();
    }

    rakeTo(x, y) {
        const dx = x - this.lastRakeX;
        const dy = y - this.lastRakeY;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.8 || !this.layerCtx) return;

        this.dismissHint();
        this.manageRakeAudio(dist);
        const nx = -dy / dist;
        const ny = dx / dist;
        const spacing = 8.5;
        const lines = 7;
        const width = Math.min(6.2, 3.8 + dist * 0.025);
        const midX = (this.lastRakeX + x) / 2;
        const midY = (this.lastRakeY + y) / 2;
        const ctx = this.layerCtx;
        ctx.save();
        ctx.setTransform(this.layerDpr, 0, 0, this.layerDpr, 0, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 0; i < lines; i++) {
            const offset = (i - Math.floor(lines / 2)) * spacing;
            const startX = this.lastRakeX + nx * offset;
            const startY = this.lastRakeY + ny * offset;
            const endX = x + nx * offset;
            const endY = y + ny * offset;

            ctx.beginPath();
            ctx.moveTo(startX + 1.4, startY + 1.8);
            ctx.quadraticCurveTo(midX + nx * offset + 1.4, midY + ny * offset + 1.8, endX + 1.4, endY + 1.8);
            ctx.lineWidth = width + 2.2;
            ctx.strokeStyle = 'rgba(70, 46, 23, 0.24)';
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(midX + nx * offset, midY + ny * offset, endX, endY);
            ctx.lineWidth = width;
            ctx.strokeStyle = 'rgba(103, 75, 40, 0.5)';
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(startX - 1, startY - 1.1);
            ctx.quadraticCurveTo(midX + nx * offset - 1, midY + ny * offset - 1.1, endX - 1, endY - 1.1);
            ctx.lineWidth = Math.max(1, width * 0.24);
            ctx.strokeStyle = 'rgba(255, 244, 216, 0.34)';
            ctx.stroke();
        }
        ctx.restore();
        this.lastRakeX = x;
        this.lastRakeY = y;
        this.requestDraw();
        this._scheduleSave();
    }

    handleKeyDown(e) {
        if (!this.isGameplayKeyTarget(e)) return;
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (this.keyboardRaking) {
                this.endRake(false);
            } else {
                window.audioManager.init();
                this.keyboardRaking = true;
                this.isRaking = true;
                this.keyboardX = this.width / 2;
                this.keyboardY = this.height / 2;
                this.lastRakeX = this.keyboardX;
                this.lastRakeY = this.keyboardY;
            }
            return;
        }

        const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const direction = directions[e.key];
        if (!direction) return;
        e.preventDefault();
        if (!this.keyboardRaking) {
            window.audioManager.init();
            this.keyboardRaking = true;
            this.isRaking = true;
            this.keyboardX = this.width / 2;
            this.keyboardY = this.height / 2;
            this.lastRakeX = this.keyboardX;
            this.lastRakeY = this.keyboardY;
        }
        const step = e.shiftKey ? 24 : 12;
        this.keyboardX = Math.max(0, Math.min(this.width, this.keyboardX + direction[0] * step));
        this.keyboardY = Math.max(0, Math.min(this.height, this.keyboardY + direction[1] * step));
        this.rakeTo(this.keyboardX, this.keyboardY);
    }

    handleKeyUp(e) {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key) && this.keyboardRaking) {
            this.endRake(false);
        }
    }

    destroy() {
        this.endRake(false);
        if (this.canSave) window.removeEventListener('pagehide', this._onPageHide);
        if (this.saveTimer) window.clearTimeout(this.saveTimer);
        this._saveGarden();
        this.saveStatus?.remove();
        if (this.resetBtn) this.resetBtn.removeEventListener('click', this._onReset);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GardenToy };
}
