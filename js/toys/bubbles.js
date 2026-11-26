class BubbleToy extends BaseToy {
    constructor() {
        super(document.querySelector('canvas'));
        this.grid = document.getElementById('bubble-grid');
        this.resetBtn = document.getElementById('reset-bubbles');
        this.progress = null;
        this.progressBar = null;
        this.progressText = null;
        this.maxEffects = 72;
        this.initialized = false;
        this._effects = new Set();
        this._effectRecords = new Map();
        this._popTimers = new Map();
        this._onGridClick = this._onGridClick.bind(this);
        this._onReset = this._onReset.bind(this);
    }

    init() {
        if (this.initialized || !this.grid) return;
        this.initialized = true;
        this.grid.addEventListener('click', this._onGridClick);
        if (this.resetBtn) this.resetBtn.addEventListener('click', this._onReset);
        this._ensureProgress();
        this.initBubbles();
    }

    _ensureProgress() {
        if (this.progress || !this.grid?.parentNode) return;
        const progress = document.createElement('div');
        progress.className = 'bubble-progress';
        progress.setAttribute('role', 'progressbar');
        progress.setAttribute('aria-label', 'Bubble popping progress');
        progress.setAttribute('aria-valuemin', '0');
        progress.setAttribute('aria-valuemax', '0');
        progress.setAttribute('aria-valuenow', '0');

        const bar = document.createElement('div');
        bar.className = 'bubble-progress-bar';
        bar.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.className = 'bubble-progress-text';
        progress.append(bar, text);
        this.grid.parentNode.insertBefore(progress, this.grid);
        this.progress = progress;
        this.progressBar = bar;
        this.progressText = text;
    }

    _onGridClick(e) {
        const bubble = e.target.closest('.bubble');
        if (!bubble || bubble.disabled || !this.grid.contains(bubble)) return;
        window.audioManager.init();
        const variation = Math.random();

        const reducedMotion = this._prefersReducedMotion();
        bubble.style.setProperty('--pop-strength', variation.toFixed(3));
        bubble.style.setProperty('--pop-scale', (0.86 + variation * 0.22).toFixed(3));
        bubble.classList.add('popped');
        if (!reducedMotion) {
            bubble.classList.add('just-popped');
            this._flashPopped(bubble);
            this._spawnPopEffect(bubble, variation);
        }
        bubble.disabled = true;
        bubble.setAttribute('aria-pressed', 'true');
        bubble.setAttribute('aria-label', `${bubble.dataset.number}: popped`);
        window.audioManager.playPop(variation);
        window.calmHaptics?.(6 + Math.round(variation * 8));
        this._updateProgress();
    }

    _flashPopped(bubble) {
        const previous = this._popTimers.get(bubble);
        if (previous !== undefined) window.clearTimeout(previous);
        const timer = window.setTimeout(() => {
            bubble.classList.remove('just-popped');
            this._popTimers.delete(bubble);
        }, 240);
        this._popTimers.set(bubble, timer);
    }

    _spawnPopEffect(bubble, strength) {
        if (this._prefersReducedMotion() || !document.body) return;
        const rect = bubble.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const size = Math.max(24, rect.width || 48);

        const ring = document.createElement('span');
        ring.className = 'pop-ring';
        ring.setAttribute('aria-hidden', 'true');
        ring.style.left = `${x}px`;
        ring.style.top = `${y}px`;
        ring.style.setProperty('--pop-size', `${size * (1.15 + strength * 0.45)}px`);
        ring.style.setProperty('--pop-strength', strength.toFixed(3));
        this._trackEffect(ring, 700);

        const particleCount = 5 + Math.round(strength * 3);
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('span');
            const angle = (i / particleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
            const distance = size * (0.55 + strength * 0.45) * (0.75 + Math.random() * 0.4);
            particle.className = 'pop-particle';
            particle.setAttribute('aria-hidden', 'true');
            particle.style.left = `${x}px`;
            particle.style.top = `${y}px`;
            particle.style.setProperty('--pop-angle', `${angle.toFixed(3)}rad`);
            particle.style.setProperty('--pop-distance', `${distance.toFixed(1)}px`);
            particle.style.setProperty('--pop-size', `${(3 + strength * 3 + Math.random() * 2).toFixed(1)}px`);
            particle.style.setProperty('--pop-duration', `${Math.round(420 + Math.random() * 180)}ms`);
            particle.style.setProperty('--pop-drift', `${((Math.random() - 0.5) * 18).toFixed(1)}px`);
            this._trackEffect(particle, 800);
        }
    }

    _trackEffect(element, duration) {
        if (!document.body) return;
        while (this._effects.size >= this.maxEffects) {
            this._removeEffect(this._effects.values().next().value);
        }
        document.body.appendChild(element);
        this._effects.add(element);
        const cleanup = () => this._removeEffect(element);
        const timer = window.setTimeout(cleanup, duration);
        this._effectRecords.set(element, { timer, cleanup });
        element.addEventListener('animationend', cleanup, { once: true });
    }

    _removeEffect(element) {
        const record = this._effectRecords.get(element);
        if (!record) return;
        window.clearTimeout(record.timer);
        element.removeEventListener('animationend', record.cleanup);
        element.remove();
        this._effectRecords.delete(element);
        this._effects.delete(element);
    }

    _clearEffects() {
        for (const element of [...this._effects]) this._removeEffect(element);
    }

    _updateProgress() {
        if (!this.progress) return;
        const total = this.grid.querySelectorAll('.bubble').length;
        const popped = this.grid.querySelectorAll('.bubble.popped').length;
        const complete = total > 0 && popped === total;
        this.progressBar.style.width = `${total ? (popped / total) * 100 : 0}%`;
        this.progressText.textContent = `${popped} / ${total}`;
        this.progress.setAttribute('aria-valuemax', String(total));
        this.progress.setAttribute('aria-valuenow', String(popped));
        this.progress.setAttribute('aria-valuetext', complete
            ? `All ${total} bubbles popped`
            : `${popped} of ${total} bubbles popped`);
        this.progress.classList.toggle('all-popped', complete);
        this.grid.classList.toggle('all-popped', complete);
    }

    _onReset() {
        window.audioManager.init();
        this.initBubbles();
        window.audioManager.playPop();
        const first = this.grid.querySelector('.bubble');
        if (first) first.focus({ preventScroll: true });
    }

    initBubbles() {
        if (!this.grid) return;
        this._clearPopTimers();
        this._clearEffects();
        const width = this.width || window.innerWidth;
        const count = width < 480 ? 36 : width < 900 ? 42 : 48;
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < count; i++) {
            const bubble = document.createElement('button');
            bubble.type = 'button';
            bubble.className = 'bubble';
            bubble.dataset.number = String(i + 1);
            bubble.setAttribute('aria-label', `Pop bubble ${i + 1}`);
            bubble.setAttribute('aria-pressed', 'false');
            fragment.appendChild(bubble);
        }
        this.grid.replaceChildren(fragment);
        this.grid.classList.remove('all-popped');
        this._updateProgress();
    }

    _clearPopTimers() {
        for (const [bubble, timer] of this._popTimers) {
            window.clearTimeout(timer);
            bubble.classList.remove('just-popped');
        }
        this._popTimers.clear();
    }

    _prefersReducedMotion() {
        return Boolean(this.engine?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    }

    destroy() {
        if (this.grid) this.grid.removeEventListener('click', this._onGridClick);
        if (this.resetBtn) this.resetBtn.removeEventListener('click', this._onReset);
        this._clearPopTimers();
        this._clearEffects();
        if (this.grid) this.grid.classList.remove('all-popped');
        if (this.progress) this.progress.remove();
        this.progress = null;
        this.progressBar = null;
        this.progressText = null;
        this.initialized = false;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BubbleToy };
}
