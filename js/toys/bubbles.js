class BubbleToy extends BaseToy {
    constructor() {
        super();
        this.grid = document.getElementById('bubble-grid');
        this.resetBtn = document.getElementById('reset-bubbles');
        this._onGridPointerDown = this._onGridPointerDown.bind(this);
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

    _onGridPointerDown(e) {
        const b = e.target.closest('.bubble');
        if (!b || b.classList.contains('popped')) return;
        b.classList.add('popped');
        window.audioManager.playPop();
        window.audioManager.init();
    }

    initBubbles() {
        if (!this.grid) return;
        this.grid.removeEventListener('pointerdown', this._onGridPointerDown);
        this.grid.innerHTML = '';
        const w = this.width || window.innerWidth;
        const count = w < 480 ? 36 : w < 900 ? 42 : 48;
        for (let i = 0; i < count; i++) {
            const b = document.createElement('div');
            b.className = 'bubble';
            this.grid.appendChild(b);
        }
        this.grid.addEventListener('pointerdown', this._onGridPointerDown);
    }
}
