class AudioManager {
    constructor() {
        this.audioCtx = null;
        this.masterGain = null;
        this.compressor = null;
        this.convolver = null;
        this.reverbGain = null;
        this.ambienceGain = null;
        this.ambienceSource = null;
        this.ambienceFilter = null;
        this.ambienceLfo = null;
        this.ambienceLfoDepth = null;
        this.ambienceBuffer = null;
        this.effectsVolume = 0.5;
        this.ambienceVolume = 0.35;
        this.ambienceEnabled = false;
        this.ambienceType = 'rain';
        this.baseFrequencies = [261.63, 293.66, 329.63, 392.0, 440.0];
        this.noiseBuffer = null;
        this.muted = false;
        this.supported = Boolean(typeof window !== 'undefined' &&
            (window.AudioContext || window.webkitAudioContext));

        if (typeof window !== 'undefined') {
            try {
                this.muted = window.localStorage.getItem('calm-sound-muted') === 'true';
                this.effectsVolume = this._readVolume('calm-effects-volume', 0.5);
                this.ambienceVolume = this._readVolume('calm-ambience-volume', 0.35);
                this.ambienceEnabled = window.localStorage.getItem('calm-ambience-enabled') === 'true';
                this.ambienceType = window.localStorage.getItem('calm-ambience-type') || 'rain';
            } catch (_) {
                // Storage can be unavailable in private or embedded contexts.
            }
        }
    }

    _readVolume(key, fallback) {
        try {
            const stored = window.localStorage.getItem(key);
            if (stored === null || stored === '') return fallback;
            const value = Number(stored);
            return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    init() {
        if (!this.supported || typeof window === 'undefined') return false;
        try {
            if (!this.audioCtx) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                this.audioCtx = new AudioContext();
                this.masterGain = this.audioCtx.createGain();
                this.masterGain.gain.value = this.muted ? 0 : this.effectsVolume;
                this.compressor = this.audioCtx.createDynamicsCompressor();
                this.compressor.threshold.value = -18;
                this.compressor.knee.value = 18;
                this.compressor.ratio.value = 4;
                this.compressor.attack.value = 0.004;
                this.compressor.release.value = 0.18;
                this.compressor.connect(this.audioCtx.destination);
                this.masterGain.connect(this.compressor);

                // A tiny procedural room adds depth without washing out tactile clicks.
                this.convolver = this.audioCtx.createConvolver();
                this.convolver.buffer = this.createImpulseResponse();
                this.reverbGain = this.audioCtx.createGain();
                this.reverbGain.gain.value = 0.09;
                this.masterGain.connect(this.convolver);
                this.convolver.connect(this.reverbGain);
                this.reverbGain.connect(this.compressor);
                this.ambienceGain = this.audioCtx.createGain();
                this.ambienceGain.gain.value = 0;
                this.ambienceGain.connect(this.compressor);
                this.noiseBuffer = this.createNoiseBuffer();
                this.ambienceBuffer = this.createAmbienceBuffer();
            }
            if (this.audioCtx.state === 'suspended') {
                this.audioCtx.resume().catch(() => {
                    // Autoplay policies may require another user gesture.
                });
            }
            if (this.ambienceEnabled && !this.ambienceSource) this._startAmbience();
            return this.audioCtx.state !== 'closed';
        } catch (error) {
            console.warn('Sound is unavailable; continuing silently.', error);
            this.audioCtx = null;
            this.masterGain = null;
            return false;
        }
    }

    createNoiseBuffer() {
        if (!this.audioCtx) return null;
        try {
            const duration = 1;
            const bufferSize = Math.floor(this.audioCtx.sampleRate * duration);
            const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
            return buffer;
        } catch (error) {
            console.warn('Could not create the sound texture.', error);
            return null;
        }
    }

    createAmbienceBuffer() {
        if (!this.audioCtx) return null;
        try {
            const duration = 4;
            const length = Math.floor(this.audioCtx.sampleRate * duration);
            const buffer = this.audioCtx.createBuffer(2, length, this.audioCtx.sampleRate);
            for (let channel = 0; channel < 2; channel++) {
                const data = buffer.getChannelData(channel);
                let last = 0;
                for (let i = 0; i < length; i++) {
                    last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02;
                    data[i] = last * 3.2;
                }
            }
            return buffer;
        } catch (error) {
            console.warn('Could not create the ambience.', error);
            return null;
        }
    }

    createImpulseResponse() {
        if (!this.audioCtx) return null;
        try {
            const duration = 1.1;
            const length = Math.floor(this.audioCtx.sampleRate * duration);
            const impulse = this.audioCtx.createBuffer(2, length, this.audioCtx.sampleRate);
            for (let channel = 0; channel < 2; channel++) {
                const data = impulse.getChannelData(channel);
                for (let i = 0; i < length; i++) {
                    const decay = Math.pow(1 - i / length, 2.8);
                    data[i] = (Math.random() * 2 - 1) * decay;
                }
            }
            return impulse;
        } catch (error) {
            console.warn('Could not create the sound space.', error);
            return null;
        }
    }

    isReady() {
        return Boolean(this.audioCtx && this.masterGain && !this.muted && this.audioCtx.state !== 'closed');
    }

    _persist(key, value) {
        try {
            if (typeof window !== 'undefined') window.localStorage.setItem(key, String(value));
        } catch (_) {
            // Preferences are optional when storage is unavailable.
        }
    }

    _emitChange() {
        if (typeof window === 'undefined') return;
        window.dispatchEvent(new CustomEvent('calm:audiochange', {
            detail: {
                muted: this.muted,
                supported: this.supported,
                effectsVolume: this.effectsVolume,
                ambienceVolume: this.ambienceVolume,
                ambienceEnabled: this.ambienceEnabled,
                ambienceType: this.ambienceType
            }
        }));
    }

    _applyMix() {
        if (!this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        if (this.masterGain) {
            this.masterGain.gain.cancelScheduledValues(now);
            this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.effectsVolume, now, 0.025);
        }
        if (this.ambienceGain) {
            this.ambienceGain.gain.cancelScheduledValues(now);
            const level = this.muted || !this.ambienceEnabled ? 0 : this.ambienceVolume * 0.16;
            this.ambienceGain.gain.setTargetAtTime(level, now, 0.08);
        }
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
        this._persist('calm-sound-muted', this.muted);
        this._applyMix();
        this._emitChange();
        return this.muted;
    }

    setEffectsVolume(volume) {
        this.effectsVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.5));
        this._persist('calm-effects-volume', this.effectsVolume);
        this._applyMix();
        this._emitChange();
        return this.effectsVolume;
    }

    setAmbienceVolume(volume) {
        this.ambienceVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.35));
        this._persist('calm-ambience-volume', this.ambienceVolume);
        this._applyMix();
        this._emitChange();
        return this.ambienceVolume;
    }

    setAmbienceEnabled(enabled) {
        this.ambienceEnabled = Boolean(enabled);
        this._persist('calm-ambience-enabled', this.ambienceEnabled);
        if (this.ambienceEnabled) {
            this.init();
            this._startAmbience();
        } else {
            this._stopAmbience();
        }
        this._applyMix();
        this._emitChange();
        return this.ambienceEnabled;
    }

    setAmbience(type) {
        const allowed = ['rain', 'pond', 'breeze', 'studio', 'sand'];
        this.ambienceType = allowed.includes(type) ? type : 'rain';
        this._persist('calm-ambience-type', this.ambienceType);
        if (this.ambienceEnabled) {
            this.init();
            this._startAmbience();
        }
        this._emitChange();
        return this.ambienceType;
    }

    _stopAmbience() {
        for (const node of [this.ambienceSource, this.ambienceLfo]) {
            if (!node) continue;
            try { node.stop(); } catch (_) {}
            try { node.disconnect(); } catch (_) {}
        }
        try { this.ambienceFilter?.disconnect(); } catch (_) {}
        try { this.ambienceLfoDepth?.disconnect(); } catch (_) {}
        this.ambienceSource = null;
        this.ambienceLfo = null;
        this.ambienceLfoDepth = null;
        this.ambienceFilter = null;
    }

    _startAmbience() {
        if (!this.audioCtx || !this.ambienceGain || !this.ambienceEnabled || this.audioCtx.state === 'closed') return;
        this._stopAmbience();
        try {
            const source = this.audioCtx.createBufferSource();
            const filter = this.audioCtx.createBiquadFilter();
            const brightNoise = this.ambienceType === 'rain' || this.ambienceType === 'sand';
            source.buffer = brightNoise ? this.noiseBuffer : this.ambienceBuffer;
            if (!source.buffer) return;
            source.loop = true;
            source.playbackRate.value = this.ambienceType === 'pond' ? 0.42 : this.ambienceType === 'studio' ? 0.3 : 0.65;
            const settings = {
                rain: ['highpass', 950, 0.35],
                pond: ['lowpass', 520, 0.7],
                breeze: ['bandpass', 760, 0.45],
                studio: ['lowpass', 280, 0.6],
                sand: ['bandpass', 1450, 0.5]
            }[this.ambienceType];
            filter.type = settings[0];
            filter.frequency.value = settings[1];
            filter.Q.value = settings[2];
            source.connect(filter);
            filter.connect(this.ambienceGain);
            source.start();
            this.ambienceSource = source;
            this.ambienceFilter = filter;

            if (this.ambienceType === 'pond' || this.ambienceType === 'breeze') {
                const lfo = this.audioCtx.createOscillator();
                const depth = this.audioCtx.createGain();
                lfo.frequency.value = this.ambienceType === 'pond' ? 0.07 : 0.11;
                depth.gain.value = this.ambienceType === 'pond' ? 90 : 130;
                lfo.connect(depth);
                depth.connect(filter.frequency);
                lfo.start();
                this.ambienceLfo = lfo;
                this.ambienceLfoDepth = depth;
            }
            this._applyMix();
        } catch (error) {
            console.warn('Ambience is unavailable.', error);
        }
    }

    toggleMuted() {
        if (!this.muted) return this.setMuted(true);
        this.init();
        return this.setMuted(false);
    }

    tone({ type = 'sine', frequency = 440, endFrequency = null, duration = 0.15,
        volume = 0.3, attack = 0.005, filterType = null, filterFrequency = 2000,
        variation = Math.random(), delay = 0 }) {
        if (!this.isReady()) return;
        try {
            const variant = (Number.isFinite(variation) ? Math.max(0, Math.min(1, variation)) : Math.random()) - 0.5;
            const pitch = 1 + variant * 0.07;
            const now = this.audioCtx.currentTime + Math.max(0, Number.isFinite(delay) ? delay : 0);
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(Math.max(1, frequency * pitch), now);
            if (endFrequency !== null) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency * pitch), now + duration);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume * (1 + variant * 0.08)), now + Math.min(attack, duration / 2));
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            let output = gain;
            if (filterType) {
                const filter = this.audioCtx.createBiquadFilter();
                filter.type = filterType;
                filter.frequency.value = filterFrequency;
                gain.connect(filter);
                output = filter;
            }
            osc.connect(gain);
            output.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + duration + 0.02);
            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
                if (output !== gain) output.disconnect();
            };
        } catch (error) {
            console.warn('Could not play a tone.', error);
        }
    }

    noise({ duration = 0.1, volume = 0.3, filterType = 'highpass',
        filterFrequency = 2500, loop = false, variation = Math.random(),
        attack = 0.002, delay = 0 }) {
        if (!this.isReady() || !this.noiseBuffer) return;
        try {
            const variant = (Number.isFinite(variation) ? Math.max(0, Math.min(1, variation)) : Math.random()) - 0.5;
            const now = this.audioCtx.currentTime + Math.max(0, Number.isFinite(delay) ? delay : 0);
            const source = this.audioCtx.createBufferSource();
            const filter = this.audioCtx.createBiquadFilter();
            const gain = this.audioCtx.createGain();
            source.buffer = this.noiseBuffer;
            source.loop = loop;
            source.playbackRate.value = 1 + variant * 0.12;
            filter.type = filterType;
            filter.frequency.value = filterFrequency;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), now + Math.min(attack, duration / 2));
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            source.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            source.start(now);
            source.stop(now + duration + 0.02);
            source.onended = () => {
                source.disconnect();
                filter.disconnect();
                gain.disconnect();
            };
        } catch (error) {
            console.warn('Could not play a noise sound.', error);
        }
    }

    playPop(variation = Math.random()) {
        // A soft, rounded bubble plop instead of a piercing high-frequency snap.
        this.tone({ frequency: 620, endFrequency: 150, duration: 0.11, volume: 0.28, attack: 0.004, filterType: 'lowpass', filterFrequency: 1300, variation });
        this.tone({ type: 'triangle', frequency: 310, endFrequency: 110, duration: 0.08, volume: 0.07, attack: 0.003, delay: 0.008, variation });
        this.noise({ duration: 0.025, volume: 0.04, filterType: 'lowpass', filterFrequency: 900, attack: 0.001, variation });
    }

    playClack(variation = Math.random()) {
        // Muted mechanical key: wood-like body plus a tiny felt-like contact.
        this.tone({ type: 'triangle', frequency: 260, endFrequency: 105, duration: 0.055, volume: 0.24, attack: 0.002, filterType: 'lowpass', filterFrequency: 850, variation });
        this.noise({ duration: 0.035, volume: 0.16, filterType: 'bandpass', filterFrequency: 1150, attack: 0.001, variation });
        this.tone({ frequency: 520, endFrequency: 240, duration: 0.025, volume: 0.05, attack: 0.001, delay: 0.006, variation });
    }

    playTypewriterBell(variation = Math.random()) {
        const fundamental = 880;
        this.tone({ frequency: fundamental, duration: 1.25, volume: 0.2, attack: 0.009, filterType: 'lowpass', filterFrequency: 3200, variation });
        this.tone({ frequency: fundamental * 2, duration: 0.72, volume: 0.035, attack: 0.006, delay: 0.008, variation });
        this.tone({ frequency: fundamental * 3, duration: 0.36, volume: 0.012, attack: 0.004, delay: 0.012, variation });
    }

    playTink(variation = Math.random(), delay = 0, volume = 1) {
        const fundamental = 850 + Math.random() * 350;
        this.tone({ frequency: fundamental, duration: 0.28, volume: 0.18 * volume, attack: 0.004, filterType: 'lowpass', filterFrequency: 2200, variation, delay });
        this.tone({ frequency: fundamental * 2.01, duration: 0.16, volume: 0.035 * volume, attack: 0.003, delay: delay + 0.004, variation });
    }

    playShatter() {
        // Warm granular break rather than an abrasive white-noise burst.
        this.noise({ duration: 0.55, volume: 0.3, filterType: 'bandpass', filterFrequency: 900, loop: true, attack: 0.004, variation: Math.random() });
        this.noise({ duration: 0.25, volume: 0.16, filterType: 'lowpass', filterFrequency: 420, attack: 0.003, delay: 0.015, variation: Math.random() });
        for (let i = 0; i < 7; i++) {
            this.playTink(Math.random(), i * 0.035, 0.4 + i * 0.025);
        }
    }

    playChime(index, velocity, variation = Math.random()) {
        const intensity = Math.min(Math.abs(velocity) * 15, 1);
        if (intensity < 0.01) return;
        const safeIndex = Number.isFinite(index) ? Math.abs(Math.trunc(index)) : 0;
        const fundamental = this.baseFrequencies[safeIndex % this.baseFrequencies.length];
        this.tone({
            frequency: fundamental,
            duration: 2.2,
            volume: intensity * 0.2,
            attack: 0.014,
            filterType: 'lowpass',
            filterFrequency: 1800,
            variation
        });
        this.tone({
            frequency: fundamental * 2,
            duration: 1.35,
            volume: intensity * 0.028,
            attack: 0.01,
            delay: 0.008,
            variation
        });
    }

    playWaterDrop(vol = 1, variation = Math.random()) {
        const volume = Math.min(Math.max(vol, 0), 1);
        this.tone({ frequency: 680, endFrequency: 180, duration: 0.16, volume: 0.3 * volume, attack: 0.003, filterType: 'lowpass', filterFrequency: 1400, variation });
        this.tone({ frequency: 180, endFrequency: 420, duration: 0.07, volume: 0.075 * volume, attack: 0.004, delay: 0.035, variation });
        this.noise({ duration: 0.03, volume: 0.035 * volume, filterType: 'lowpass', filterFrequency: 700, attack: 0.001, variation });
    }

    playSquelch(vol = 1, variation = Math.random()) {
        const volume = Math.min(Math.max(vol, 0), 1);
        this.tone({ frequency: 95, endFrequency: 170, duration: 0.07, volume: 0.28 * volume, attack: 0.006, variation });
        this.tone({ frequency: 170, endFrequency: 60, duration: 0.13, volume: 0.22 * volume, attack: 0.004, delay: 0.025, variation });
        this.tone({ type: 'triangle', frequency: 130, endFrequency: 85, duration: 0.12, volume: 0.065 * volume, attack: 0.005, delay: 0.01, variation });
        this.noise({ duration: 0.09, volume: 0.08 * volume, filterType: 'lowpass', filterFrequency: 480, attack: 0.004, variation });
    }
}

const audioManager = typeof window !== 'undefined' ? new AudioManager() : null;
if (typeof window !== 'undefined') window.audioManager = audioManager;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AudioManager };
}
