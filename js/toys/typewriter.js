class TypewriterToy extends BaseToy {
    constructor() {
        super();
        this.paper = document.getElementById('typewriter-paper');
        this.keyboardArea = document.getElementById('tw-keyboard-area');
        this.rows = [
            ['Q','W','E','R','T','Y','U','I','O','P'],
            ['A','S','D','F','G','H','J','K','L'],
            ['Z','X','C','V','B','N','M', 'BACK'],
            ['SPACE', 'ENTER']
        ];
    }

    init() {
        this.renderKeyboard();
    }

    renderKeyboard() {
        if (!this.keyboardArea) return;
        this.keyboardArea.innerHTML = '';
        this.rows.forEach(row => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'key-row';
            row.forEach(key => {
                const btn = document.createElement('div');
                btn.className = 'tw-key';
                if (key === 'SPACE') {
                    btn.style.width = '200px'; btn.style.borderRadius = '25px'; btn.textContent = '';
                } else if (key === 'BACK') {
                    btn.style.width = '70px'; btn.style.borderRadius = '25px'; btn.textContent = '⌫';
                } else if (key === 'ENTER') {
                    btn.style.width = '70px'; btn.style.borderRadius = '25px'; btn.textContent = '↵';
                } else {
                    btn.textContent = key;
                }
                btn.addEventListener('pointerdown', () => {
                    this.handleInput(key);
                    btn.classList.add('pressed');
                    setTimeout(() => btn.classList.remove('pressed'), 100);
                });
                rowDiv.appendChild(btn);
            });
            this.keyboardArea.appendChild(rowDiv);
        });
    }

    handleInput(char) {
        window.audioManager.init();
        if (char === 'BACK') {
            if (this.paper && this.paper.lastChild) {
                this.paper.removeChild(this.paper.lastChild);
                window.audioManager.playClack();
            }
            return;
        }
        if (char === 'ENTER' || char === '\n') {
            window.audioManager.playTypewriterBell();
            if (this.paper) {
                this.paper.appendChild(document.createElement('br'));
                this.paper.scrollTop = this.paper.scrollHeight;
            }
            return;
        }

        window.audioManager.playClack();
        const span = document.createElement('span');
        if (char === 'SPACE' || char === ' ') {
            span.textContent = '\u00A0';
        } else {
            span.textContent = char;
            span.style.transform = `rotate(${(Math.random()-0.5)*5}deg) translateY(${(Math.random()-0.5)*1.5}px)`;
            span.style.opacity = 0.6 + Math.random() * 0.4;
        }
        span.className = 'typed-char';
        if (this.paper) {
            this.paper.appendChild(span);
            this.paper.scrollTop = this.paper.scrollHeight;
        }
    }

    handleKeyDown(e) {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
            if (e.key === 'Enter') { this.handleInput('ENTER'); e.preventDefault(); }
            else if (e.key === 'Backspace') { this.handleInput('BACK'); e.preventDefault(); }
            else if (e.key === ' ') { this.handleInput('SPACE'); e.preventDefault(); }
            else if (e.key.length === 1) { this.handleInput(e.key); e.preventDefault(); }
        }
    }
}
