class CalmUI {
    constructor(engine) {
        this.engine = engine;
        this.soundButton = document.getElementById('sound-toggle');
        this.motionButton = document.getElementById('motion-toggle');
        this.nav = document.getElementById('nav-bar');
        this.controls = document.querySelector('.utility-controls');
        this.sceneHint = document.querySelector('.scene-hint');
        this.settingsPanel = null;
        this.focusButton = null;
        this.shareButton = null;
        this.settingsButton = null;
        this.focusExitButton = null;
        this.shareStatus = null;
        this.hapticsEnabled = this._readBool('calm-haptics', false);
        this._hideTimer = null;
        this._lastHaptic = 0;
        this._shareFeedbackTimer = null;

        this._onSceneInteraction = (event) => {
            if (event.target === engine.canvas) this.dismissSceneHint();
        };
        this._onAudioChange = () => {
            this.updateSoundButton();
            this.updateSettings();
        };
        this._onPauseChange = () => this.updateMotionButton();
        this._updateNavPadding = () => this.updateNavPadding();
        this._onActivity = () => {
            if (document.body.classList.contains('focus-mode')) this.scheduleControlHide();
        };
        this._onKeyDown = (event) => {
            if (event.key === 'Escape') {
                if (this.settingsPanel && !this.settingsPanel.hidden) this.setSettingsOpen(false);
                if (document.body.classList.contains('focus-mode')) this.setFocusMode(false);
                return;
            }
            const target = event.target;
            if (target.closest?.('input, select, textarea, [contenteditable="true"]')) return;
            if ((event.key === 'f' || event.key === 'F') && this.engine.canvas) {
                event.preventDefault();
                this.setFocusMode(!document.body.classList.contains('focus-mode'));
            }
        };
        this._onOutsidePointer = (event) => {
            if (!this.settingsPanel || this.settingsPanel.hidden) return;
            if (!this.settingsPanel.contains(event.target) && !this.settingsButton?.contains(event.target)) {
                this.setSettingsOpen(false);
            }
        };
        this._onFullscreenChange = () => this.updateSettings();

        window.addEventListener('calm:audiochange', this._onAudioChange);
        window.addEventListener('calm:pausechange', this._onPauseChange);
        window.addEventListener('resize', this._updateNavPadding);
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('pointerdown', this._onOutsidePointer);
        window.addEventListener('pointermove', this._onActivity, { passive: true });
        window.addEventListener('touchstart', this._onActivity, { passive: true });
        document.addEventListener('fullscreenchange', this._onFullscreenChange);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', this._updateNavPadding);
        if (engine.canvas && this.sceneHint) {
            engine.canvas.addEventListener('pointerdown', this._onSceneInteraction);
            engine.canvas.addEventListener('keydown', this._onSceneInteraction);
        }

        if (this.soundButton) {
            this.soundButton.addEventListener('click', () => window.audioManager.toggleMuted());
            this.updateSoundButton();
        }
        if (this.motionButton) {
            this.motionButton.hidden = !engine.animate;
            this.motionButton.addEventListener('click', () => engine.togglePaused());
            this.updateMotionButton();
        }

        this.createExtraControls();
        this.createSettingsPanel();
        this.updateSettings();

        if (this.nav && typeof ResizeObserver !== 'undefined') {
            this._navObserver = new ResizeObserver(this._updateNavPadding);
            this._navObserver.observe(this.nav);
        }
        this.updateNavPadding();
        window.calmUI = this;
        window.calmHaptics = (pattern) => this.haptic(pattern);
    }

    _readBool(key, fallback) {
        try {
            const value = window.localStorage.getItem(key);
            return value === null ? fallback : value === 'true';
        } catch (_) {
            return fallback;
        }
    }

    _writeBool(key, value) {
        try { window.localStorage.setItem(key, String(value)); } catch (_) {}
    }

    makeButton(id, icon, label, pressed = false) {
        const button = document.createElement('button');
        button.id = id;
        button.type = 'button';
        button.className = 'utility-btn utility-btn-compact';
        button.setAttribute('aria-pressed', String(pressed));
        button.setAttribute('aria-label', label);
        button.title = label;
        button.innerHTML = `<span class="control-icon" aria-hidden="true">${icon}</span><span class="control-label">${label}</span>`;
        return button;
    }

    createExtraControls() {
        if (!this.controls) return;
        this.focusButton = this.makeButton('focus-toggle', '⛶', 'Focus', false);
        this.shareButton = this.makeButton('share-button', '↗', 'Share', false);
        this.settingsButton = this.makeButton('settings-button', '⚙', 'Settings', false);
        this.settingsButton.setAttribute('aria-expanded', 'false');
        this.settingsButton.setAttribute('aria-controls', 'settings-panel');
        this.controls.append(this.focusButton, this.shareButton, this.settingsButton);

        this.focusButton.addEventListener('click', () => this.setFocusMode(!document.body.classList.contains('focus-mode')));
        this.shareButton.addEventListener('click', () => this.shareCurrentGame());
        this.settingsButton.addEventListener('click', () => this.setSettingsOpen(!this.settingsPanel || this.settingsPanel.hidden));
    }

    createSettingsPanel() {
        const panel = document.createElement('section');
        panel.id = 'settings-panel';
        panel.className = 'settings-panel';
        panel.setAttribute('aria-label', 'Experience settings');
        panel.hidden = true;
        panel.innerHTML = `
            <div class="settings-heading"><strong>Experience settings</strong><button type="button" class="settings-close" aria-label="Close settings">×</button></div>
            <label class="setting-row" for="ambience-toggle"><span><strong>Ambient sound</strong><small>A quiet background layer</small></span><input id="ambience-toggle" type="checkbox" /></label>
            <label class="setting-row" for="ambience-select"><span><strong>Soundscape</strong><small>Choose a texture</small></span><select id="ambience-select"><option value="rain">Soft rain</option><option value="pond">Pond</option><option value="breeze">Breeze</option><option value="studio">Studio</option><option value="sand">Sand</option></select></label>
            <label class="setting-range" for="effects-volume"><span>Effects <output id="effects-volume-value"></output></span><input id="effects-volume" type="range" min="0" max="100" value="50" /></label>
            <label class="setting-range" for="ambience-volume"><span>Ambience <output id="ambience-volume-value"></output></span><input id="ambience-volume" type="range" min="0" max="100" value="35" /></label>
            <label class="setting-row" for="haptics-toggle"><span><strong>Haptics</strong><small>Gentle vibration on supported devices</small></span><input id="haptics-toggle" type="checkbox" /></label>
            <button id="fullscreen-button" class="settings-action" type="button">Enter fullscreen</button>
            <p class="settings-note">Preferences are stored only on this device.</p>`;
        document.body.appendChild(panel);
        this.settingsPanel = panel;

        panel.querySelector('.settings-close').addEventListener('click', () => this.setSettingsOpen(false));
        panel.querySelector('#ambience-toggle').addEventListener('change', (event) => window.audioManager.setAmbienceEnabled(event.target.checked));
        panel.querySelector('#ambience-select').addEventListener('change', (event) => window.audioManager.setAmbience(event.target.value));
        panel.querySelector('#effects-volume').addEventListener('input', (event) => window.audioManager.setEffectsVolume(Number(event.target.value) / 100));
        panel.querySelector('#ambience-volume').addEventListener('input', (event) => window.audioManager.setAmbienceVolume(Number(event.target.value) / 100));
        panel.querySelector('#haptics-toggle').addEventListener('change', (event) => {
            this.hapticsEnabled = event.target.checked;
            this._writeBool('calm-haptics', this.hapticsEnabled);
            if (this.hapticsEnabled) this.haptic(12);
        });
        panel.querySelector('#fullscreen-button').addEventListener('click', () => this.toggleFullscreen());

        this.focusExitButton = document.createElement('button');
        this.focusExitButton.id = 'focus-exit';
        this.focusExitButton.type = 'button';
        this.focusExitButton.className = 'focus-exit';
        this.focusExitButton.textContent = 'Exit focus';
        this.focusExitButton.hidden = true;
        this.focusExitButton.addEventListener('click', () => this.setFocusMode(false));
        document.body.appendChild(this.focusExitButton);

        this.shareStatus = document.createElement('span');
        this.shareStatus.id = 'share-status';
        this.shareStatus.className = 'sr-only';
        this.shareStatus.setAttribute('role', 'status');
        this.shareStatus.setAttribute('aria-live', 'polite');
        document.body.appendChild(this.shareStatus);
    }

    setSettingsOpen(open) {
        if (!this.settingsPanel) return;
        this.settingsPanel.hidden = !open;
        this.settingsButton?.setAttribute('aria-expanded', String(open));
        if (open) {
            document.body.classList.remove('controls-hidden');
            this.updateSettings();
            this.settingsPanel.querySelector('.settings-close')?.focus();
        }
    }

    updateSettings() {
        if (!this.settingsPanel || !window.audioManager) return;
        const audio = window.audioManager;
        const supported = audio.supported;
        const ambienceToggle = this.settingsPanel.querySelector('#ambience-toggle');
        const ambienceSelect = this.settingsPanel.querySelector('#ambience-select');
        const effects = this.settingsPanel.querySelector('#effects-volume');
        const ambience = this.settingsPanel.querySelector('#ambience-volume');
        const haptics = this.settingsPanel.querySelector('#haptics-toggle');
        ambienceToggle.checked = audio.ambienceEnabled;
        ambienceToggle.disabled = !supported;
        ambienceSelect.value = audio.ambienceType;
        ambienceSelect.disabled = !supported;
        effects.value = String(Math.round(audio.effectsVolume * 100));
        ambience.value = String(Math.round(audio.ambienceVolume * 100));
        effects.disabled = !supported;
        ambience.disabled = !supported;
        this.settingsPanel.querySelector('#effects-volume-value').textContent = `${Math.round(audio.effectsVolume * 100)}%`;
        this.settingsPanel.querySelector('#ambience-volume-value').textContent = `${Math.round(audio.ambienceVolume * 100)}%`;
        haptics.checked = this.hapticsEnabled;
        haptics.disabled = !('vibrate' in navigator);
        const fullscreen = this.settingsPanel.querySelector('#fullscreen-button');
        fullscreen.disabled = !document.fullscreenEnabled;
        fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
    }

    setFocusMode(enabled) {
        document.body.classList.toggle('focus-mode', enabled);
        document.body.classList.remove('controls-hidden');
        this.focusButton?.setAttribute('aria-pressed', String(enabled));
        if (this.focusExitButton) this.focusExitButton.hidden = !enabled;
        if (this._hideTimer) window.clearTimeout(this._hideTimer);
        this._hideTimer = null;
        if (enabled) {
            this.setSettingsOpen(false);
            this.scheduleControlHide();
            this.engine.canvas?.focus({ preventScroll: true });
        }
    }

    scheduleControlHide() {
        if (this._hideTimer) window.clearTimeout(this._hideTimer);
        document.body.classList.remove('controls-hidden');
        this._hideTimer = window.setTimeout(() => {
            if (document.body.classList.contains('focus-mode') && this.settingsPanel?.hidden) {
                document.body.classList.add('controls-hidden');
            }
        }, 3000);
    }

    async toggleFullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch (_) {
            // Fullscreen can be disallowed by embedded browsers or permissions.
        }
        this.updateSettings();
    }

    _shareFeedback(message, buttonLabel = 'Copied') {
        if (this.shareStatus) this.shareStatus.textContent = message;
        const label = this.shareButton?.querySelector('.control-label');
        if (label) label.textContent = buttonLabel;
        if (this._shareFeedbackTimer) window.clearTimeout(this._shareFeedbackTimer);
        this._shareFeedbackTimer = window.setTimeout(() => {
            if (label) label.textContent = 'Share';
        }, 1800);
    }

    async shareCurrentGame() {
        const title = document.title;
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({ title, url });
                this._shareFeedback('Game shared.', 'Shared');
                return;
            }
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            } else {
                const field = document.createElement('textarea');
                field.value = url;
                field.style.position = 'fixed';
                field.style.opacity = '0';
                document.body.appendChild(field);
                field.select();
                document.execCommand('copy');
                field.remove();
            }
            this._shareFeedback('Game link copied.');
        } catch (error) {
            if (error?.name !== 'AbortError') this._shareFeedback(`Share this link: ${url}`, 'Link ready');
        }
    }

    haptic(pattern = 10) {
        if (!this.hapticsEnabled || !('vibrate' in navigator)) return;
        const now = performance.now();
        if (now - this._lastHaptic < 45) return;
        this._lastHaptic = now;
        try { navigator.vibrate(pattern); } catch (_) {}
    }

    dismissSceneHint() {
        if (!this.sceneHint) return;
        this.sceneHint.classList.add('dismissed');
        if (this.engine.canvas) {
            this.engine.canvas.removeEventListener('pointerdown', this._onSceneInteraction);
            this.engine.canvas.removeEventListener('keydown', this._onSceneInteraction);
        }
    }

    updateSoundButton() {
        if (!this.soundButton || !window.audioManager) return;
        const button = this.soundButton;
        const label = button.querySelector('.control-label');
        const icon = button.querySelector('.control-icon');
        const supported = window.audioManager.supported;
        const muted = window.audioManager.muted;
        button.disabled = !supported;
        button.setAttribute('aria-pressed', String(supported && !muted));
        button.dataset.muted = String(!supported || muted);
        if (!supported) {
            button.setAttribute('aria-label', 'Sound unavailable');
            button.title = 'Sound is not supported in this browser';
            if (label) label.textContent = 'Sound unavailable';
            if (icon) icon.textContent = '×';
        } else {
            button.setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
            button.title = muted ? 'Enable sound' : 'Mute sound';
            if (label) label.textContent = muted ? 'Sound off' : 'Sound on';
            if (icon) icon.textContent = muted ? '×' : '♪';
        }
    }

    updateMotionButton() {
        if (!this.motionButton) return;
        const paused = this.engine.paused;
        const label = this.motionButton.querySelector('.control-label');
        const icon = this.motionButton.querySelector('.control-icon');
        this.motionButton.setAttribute('aria-pressed', String(paused));
        this.motionButton.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
        this.motionButton.title = paused ? 'Play animation' : 'Pause animation';
        if (label) label.textContent = paused ? 'Play' : 'Pause';
        if (icon) icon.textContent = paused ? '▶' : 'Ⅱ';
    }

    updateNavPadding() {
        if (!this.nav) return;
        const bottom = Number.parseFloat(getComputedStyle(this.nav).bottom) || 12;
        const padding = this.nav.offsetHeight + bottom + 12;
        document.documentElement.style.setProperty('--nav-pad', `${Math.ceil(padding)}px`);
    }

    destroy() {
        if (this._hideTimer) window.clearTimeout(this._hideTimer);
        if (this._shareFeedbackTimer) window.clearTimeout(this._shareFeedbackTimer);
        window.removeEventListener('calm:audiochange', this._onAudioChange);
        window.removeEventListener('calm:pausechange', this._onPauseChange);
        window.removeEventListener('resize', this._updateNavPadding);
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('pointerdown', this._onOutsidePointer);
        window.removeEventListener('pointermove', this._onActivity);
        window.removeEventListener('touchstart', this._onActivity);
        document.removeEventListener('fullscreenchange', this._onFullscreenChange);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', this._updateNavPadding);
        if (this.engine.canvas) {
            this.engine.canvas.removeEventListener('pointerdown', this._onSceneInteraction);
            this.engine.canvas.removeEventListener('keydown', this._onSceneInteraction);
        }
        this._navObserver?.disconnect();
        for (const node of [this.focusButton, this.shareButton, this.settingsButton, this.settingsPanel, this.focusExitButton, this.shareStatus]) node?.remove();
        if (window.calmUI === this) delete window.calmUI;
        if (window.calmHaptics) delete window.calmHaptics;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CalmUI };
}
