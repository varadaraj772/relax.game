class BubbleToy extends BaseToy {
    constructor() {
        super();
        this.grid = document.getElementById('bubble-grid');
        this.resetBtn = document.getElementById('reset-bubbles');
    }

    init() {
        this.initBubbles();
        if (this.resetBtn) {
            this.resetBtn.addEventListener('click', () => {
                window.audioManager.init();
                this.initBubbles();
                window.audioManager.playPop();
            });
        }
    }

    initBubbles() {
        if (!this.grid) return;
        this.grid.innerHTML = '';
        for (let i = 0; i < 48; i++) {
            const b = document.createElement('div');
            b.className = 'bubble';
            b.addEventListener('pointerdown', () => {
                if (!b.classList.contains('popped')) {
                    b.classList.add('popped');
                    window.audioManager.playPop();
                    window.audioManager.init();
                }
            });
            this.grid.appendChild(b);
        }
    }
}
