class AudioManager {
    constructor() {
        this.audioCtx = null;
        this.baseFrequencies = [523.25, 587.33, 659.25, 783.99, 880.00];
        this.noiseBuffer = null;
    }

    init() {
        if (!this.audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
            this.noiseBuffer = this.createNoiseBuffer();
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    createNoiseBuffer() {
        if (!this.audioCtx) return null;
        const bufferSize = this.audioCtx.sampleRate * 0.1; 
        const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }

    playPop() {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, t);
        osc.frequency.exponentialRampToValueAtTime(100, t + 0.06); 
        gain.gain.setValueAtTime(1.5, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.04);
        osc.start(t); osc.stop(t + 0.06);
    }

    playClack() {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        osc.type = 'square'; osc.frequency.setValueAtTime(600, t);
        osc.frequency.exponentialRampToValueAtTime(200, t + 0.05);
        const oscGain = this.audioCtx.createGain();
        oscGain.gain.setValueAtTime(0.2, t); oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
        osc.connect(oscGain); oscGain.connect(this.audioCtx.destination);
        osc.start(t); osc.stop(t + 0.05);

        const noise = this.audioCtx.createBufferSource();
        noise.buffer = this.noiseBuffer || this.createNoiseBuffer();
        const filter = this.audioCtx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 2500;
        const gain = this.audioCtx.createGain(); gain.gain.setValueAtTime(0.8, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.06);
        noise.connect(filter); filter.connect(gain); gain.connect(this.audioCtx.destination);
        noise.start(t);
    }

    playTypewriterBell() {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator(); const gain = this.audioCtx.createGain();
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.type = 'sine'; osc.frequency.setValueAtTime(1500, t); osc.frequency.linearRampToValueAtTime(1450, t + 1);
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.8, t + 0.02); gain.gain.exponentialRampToValueAtTime(0.01, t + 1.5);
        osc.start(t); osc.stop(t + 1.5);
    }

    playTink() {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator(); const gain = this.audioCtx.createGain();
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.type = 'triangle'; osc.frequency.setValueAtTime(2500 + Math.random() * 1500, t);
        gain.gain.setValueAtTime(0.3, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
        osc.start(t); osc.stop(t + 0.15);
    }

    playShatter() {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const noise = this.audioCtx.createBufferSource(); noise.buffer = this.noiseBuffer || this.createNoiseBuffer();
        const filter = this.audioCtx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 4000;
        const gain = this.audioCtx.createGain(); gain.gain.setValueAtTime(0.8, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.6);
        noise.connect(filter); filter.connect(gain); gain.connect(this.audioCtx.destination);
        noise.start(t);
        for(let i=0; i<4; i++) this.playTink();
    }

    playChime(index, velocity) {
        if (!this.audioCtx) return;
        const intensity = Math.min(Math.abs(velocity) * 15, 1.0);
        if (intensity < 0.01) return;
        const osc = this.audioCtx.createOscillator(); const gainNode = this.audioCtx.createGain();
        const filter = this.audioCtx.createBiquadFilter();
        osc.connect(filter); filter.connect(gainNode); gainNode.connect(this.audioCtx.destination);
        osc.type = 'sine'; osc.frequency.value = this.baseFrequencies[index % this.baseFrequencies.length];
        filter.type = 'lowpass'; filter.frequency.value = 2000;
        const now = this.audioCtx.currentTime;
        gainNode.gain.setValueAtTime(0, now); gainNode.gain.linearRampToValueAtTime(intensity * 0.4, now + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
        osc.start(now); osc.stop(now + 2.5);
    }

    playWaterDrop(vol = 1) {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator(); const gain = this.audioCtx.createGain();
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.type = 'sine'; 
        osc.frequency.setValueAtTime(400 + Math.random()*200, t);
        osc.frequency.exponentialRampToValueAtTime(100, t + 0.1);
        gain.gain.setValueAtTime(0.4 * vol, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
        osc.start(t); osc.stop(t + 0.1);
    }

    playSquelch(vol = 1) {
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator(); const gain = this.audioCtx.createGain();
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, t);
        osc.frequency.exponentialRampToValueAtTime(300, t + 0.05);
        osc.frequency.exponentialRampToValueAtTime(80, t + 0.15);
        gain.gain.setValueAtTime(vol * 0.4, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
        osc.start(t); osc.stop(t + 0.15);
    }
}

const audioManager = new AudioManager();
window.audioManager = audioManager; // Make global for toys
