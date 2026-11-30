class TypewriterToy extends BaseToy {
    constructor() {
        super(document.querySelector('canvas'));
        this.paper = document.getElementById('typewriter-paper');
        this.keyboardArea = document.getElementById('tw-keyboard-area');
        this.rows = [
            ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
            ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
            ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
            [',', '.', '?', '!', '\'', '-', ':', ';', '(', ')'],
            ['SPACE', 'ENTER']
        ];
        this.model = [];
        this.maxCharacters = 4000;
        this.marginWarningThreshold = 100;
        this.cursor = null;
        this.controls = null;
        this.status = null;
        this.clearButton = null;
        this.initialized = false;
        this._keyboardListening = false;
        this._keyTimers = new Map();
        this._paperTimers = new Map();
        this._marginBellActive = false;
        this._saveTimer = null;
        this._onKeyboardClick = this._onKeyboardClick.bind(this);
        this._onClear = this._onClear.bind(this);
        this._onPageHide = () => this._saveDraft();
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;
        this.renderKeyboard();
        this._ensureCursor();
        this._ensureControls();
        this._loadDraft();
        this.updateStatus();
        window.addEventListener('pagehide', this._onPageHide);
    }

    _loadDraft() {
        if (!this.paper) return;
        try {
            const draft = String(window.localStorage.getItem('calm-typewriter-draft') || '').slice(0, this.maxCharacters);
            if (!draft) return;
            const fragment = document.createDocumentFragment();
            for (const char of draft) {
                if (char === '\n') {
                    fragment.appendChild(document.createElement('br'));
                } else {
                    const span = document.createElement('span');
                    span.className = 'typed-char';
                    span.textContent = char;
                    span.style.opacity = String(0.72 + Math.random() * 0.24);
                    fragment.appendChild(span);
                }
            }
            this._ensureCursor();
            if (this.cursor) this.paper.insertBefore(fragment, this.cursor);
            else this.paper.appendChild(fragment);
            this.model = [...draft];
            this.paper.scrollTop = this.paper.scrollHeight;
        } catch (_) {
            // An unavailable draft store never blocks typing.
        }
    }

    _scheduleSave() {
        if (this._saveTimer) window.clearTimeout(this._saveTimer);
        this._saveTimer = window.setTimeout(() => {
            this._saveTimer = null;
            this._saveDraft();
        }, 450);
    }

    _saveDraft() {
        try {
            window.localStorage.setItem('calm-typewriter-draft', this.model.join(''));
            if (this.status) this.status.title = 'Draft saved on this device';
        } catch (_) {
            if (this.status) this.status.title = 'Local saving is unavailable';
        }
    }

    renderKeyboard() {
        if (!this.keyboardArea) return;
        if (!this._keyboardListening) {
            this.keyboardArea.addEventListener('click', this._onKeyboardClick);
            this._keyboardListening = true;
        }
        const fragment = document.createDocumentFragment();
        const punctuationLabels = {
            ',': 'Comma',
            '.': 'Period',
            '?': 'Question mark',
            '!': 'Exclamation mark',
            '\'': 'Apostrophe',
            '-': 'Hyphen',
            ':': 'Colon',
            ';': 'Semicolon',
            '(': 'Left parenthesis',
            ')': 'Right parenthesis'
        };
        this.rows.forEach((row) => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'key-row';
            rowDiv.setAttribute('role', 'group');
            row.forEach((key) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'tw-key';
                button.dataset.key = key;
                if (key === 'SPACE') {
                    button.classList.add('tw-key--space');
                    button.textContent = 'space';
                    button.setAttribute('aria-label', 'Space');
                } else if (key === 'BACK') {
                    button.classList.add('tw-key--wide');
                    button.textContent = '⌫';
                    button.setAttribute('aria-label', 'Backspace');
                    button.setAttribute('aria-keyshortcuts', 'Backspace');
                } else if (key === 'ENTER') {
                    button.classList.add('tw-key--wide');
                    button.textContent = '↵';
                    button.setAttribute('aria-label', 'Enter');
                    button.setAttribute('aria-keyshortcuts', 'Enter');
                } else {
                    button.textContent = key;
                    button.setAttribute('aria-label', punctuationLabels[key] || key);
                    if (!punctuationLabels[key]) button.setAttribute('aria-keyshortcuts', key);
                }
                rowDiv.appendChild(button);
            });
            fragment.appendChild(rowDiv);
        });
        this.keyboardArea.replaceChildren(fragment);
    }

    _onKeyboardClick(e) {
        const key = e.target.closest?.('.tw-key');
        if (!key?.dataset.key || !this.keyboardArea?.contains(key)) return;
        this.handleInput(key.dataset.key);
    }

    _ensureCursor() {
        if (!this.paper) return null;
        if (!this.cursor) {
            this.cursor = document.createElement('span');
            this.cursor.className = 'typewriter-cursor';
            this.cursor.textContent = '';
            this.cursor.setAttribute('aria-hidden', 'true');
        }
        if (this.cursor.parentNode !== this.paper || this.paper.lastChild !== this.cursor) {
            this.paper.appendChild(this.cursor);
        }
        return this.cursor;
    }

    _ensureControls() {
        if (!this.paper?.parentNode) return;
        if (!this.controls) {
            this.controls = document.createElement('div');
            this.controls.className = 'tw-controls';
            this.controls.setAttribute('role', 'group');
            this.controls.setAttribute('aria-label', 'Typewriter page controls');

            this.status = document.createElement('span');
            this.status.className = 'tw-status';
            this.status.id = 'tw-status';
            this.status.setAttribute('role', 'status');
            this.status.setAttribute('aria-live', 'off');
            this.status.setAttribute('aria-atomic', 'true');

            this.clearButton = document.createElement('button');
            this.clearButton.type = 'button';
            this.clearButton.className = 'tw-clear';
            this.clearButton.textContent = 'Clear page';
            this.clearButton.setAttribute('aria-label', 'Clear typewriter page');
            this.clearButton.title = 'Clear typewriter page';
            this.clearButton.addEventListener('click', this._onClear);
            this.controls.append(this.status, this.clearButton);
        }
        if (!this.controls.parentNode) {
            const parent = this.paper.parentNode;
            if (this.keyboardArea?.parentNode === parent) {
                parent.insertBefore(this.controls, this.keyboardArea);
            } else {
                parent.insertBefore(this.controls, this.paper.nextSibling);
            }
        }
    }

    _appendModelNode(node) {
        this._ensureCursor();
        if (this.cursor) this.paper.insertBefore(node, this.cursor);
        else this.paper.appendChild(node);
        this.paper.scrollTop = this.paper.scrollHeight;
    }

    handleInput(char) {
        window.audioManager.init();
        this._ensureCursor();
        if (char === 'BACK') {
            if (!this.model.length || !this.paper) return;
            const lastNode = this.cursor ? this.cursor.previousSibling : this.paper.lastChild;
            if (!lastNode) return;
            this.model.pop();
            lastNode.remove();
            window.audioManager.playClack(this._audioVariation('BACK'));
            window.calmHaptics?.(4);
            this.flashKey('BACK');
            this._pulsePaper('paper-nudge', 110);
            this.updateStatus();
            this._scheduleSave();
            this._checkMarginBell(false);
            return;
        }

        if (char === 'ENTER' || char === '\n') {
            if (this.model.length >= this.maxCharacters) return;
            this.model.push('\n');
            if (this.paper) this._appendModelNode(document.createElement('br'));
            window.audioManager.playTypewriterBell();
            window.calmHaptics?.(10);
            this.flashKey('ENTER');
            this._pulsePaper('carriage-return', 280);
            this.updateStatus();
            this._scheduleSave();
            this._checkMarginBell(false);
            return;
        }

        if (this.model.length >= this.maxCharacters) return;
        const value = char === 'SPACE' || char === ' ' ? '\u00a0' : char;
        this.model.push(value);
        window.audioManager.playClack(this._audioVariation(char));
        window.calmHaptics?.(4);

        const span = document.createElement('span');
        span.className = 'typed-char';
        span.textContent = value;
        if (value !== '\u00a0') {
            span.style.transform = `rotate(${(Math.random() - 0.5) * 5}deg) translateY(${(Math.random() - 0.5) * 1.5}px)`;
            span.style.opacity = String(0.6 + Math.random() * 0.4);
        }
        if (this.paper) this._appendModelNode(span);
        this.flashKey(char);
        this._pulsePaper('paper-nudge', 110);
        this.updateStatus();
        this._scheduleSave();
        this._checkMarginBell();
    }

    _normalizeKey(char) {
        if (char === ' ' || char === 'SPACE') return 'SPACE';
        if (char === '\n' || char === 'ENTER') return 'ENTER';
        if (char === 'Backspace') return 'BACK';
        return String(char).toUpperCase();
    }

    _audioVariation(char) {
        const key = this._normalizeKey(char);
        let hash = 2166136261;
        for (let i = 0; i < key.length; i++) {
            hash ^= key.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return ((hash >>> 0) % 1001) / 1000;
    }

    flashKey(char) {
        if (!this.keyboardArea || this._prefersReducedMotion()) return;
        const normalized = this._normalizeKey(char);
        const key = [...this.keyboardArea.querySelectorAll('.tw-key')].find((button) => button.dataset.key === normalized);
        if (!key) return;
        const previous = this._keyTimers.get(key);
        if (previous !== undefined) window.clearTimeout(previous);
        key.classList.remove('pressed');
        void key.offsetWidth;
        key.classList.add('pressed');
        const timer = window.setTimeout(() => {
            key.classList.remove('pressed');
            this._keyTimers.delete(key);
        }, 100);
        this._keyTimers.set(key, timer);
    }

    _pulsePaper(className, duration) {
        if (!this.paper || this._prefersReducedMotion()) return;
        const previous = this._paperTimers.get(className);
        if (previous !== undefined) window.clearTimeout(previous);
        this.paper.classList.remove(className);
        void this.paper.offsetWidth;
        this.paper.classList.add(className);
        const timer = window.setTimeout(() => {
            this.paper?.classList.remove(className);
            this._paperTimers.delete(className);
        }, duration);
        this._paperTimers.set(className, timer);
    }

    _checkMarginBell(playBell = true) {
        const remaining = this.maxCharacters - this.model.length;
        if (remaining > this.marginWarningThreshold) {
            this._marginBellActive = false;
            return;
        }
        if (this._marginBellActive) return;
        this._marginBellActive = true;
        this._pulsePaper('margin-bell', 420);
        if (playBell) window.audioManager.playTypewriterBell();
    }

    _onClear() {
        window.audioManager.init();
        this.model.length = 0;
        this._ensureCursor();
        if (this.paper) {
            this._resetPaperFeedback();
            if (this.cursor) this.paper.replaceChildren(this.cursor);
            else this.paper.replaceChildren();
            this.paper.scrollTop = 0;
        }
        this._marginBellActive = false;
        this.updateStatus();
        this._saveDraft();
        this._pulsePaper('paper-nudge', 140);
        window.audioManager.playClack(this._audioVariation('CLEAR'));
    }

    updateStatus() {
        if (!this.paper) return;
        this.paper.dataset.characterCount = String(this.model.length);
        this.paper.setAttribute('aria-label', `Typewriter paper, ${this.model.length} of ${this.maxCharacters} characters`);
        if (!this.status) return;
        const remaining = this.maxCharacters - this.model.length;
        this.status.textContent = `${this.model.length} / ${this.maxCharacters}`;
        this.status.setAttribute('aria-label', `${this.model.length} of ${this.maxCharacters} characters`);
        this.status.setAttribute('aria-live', remaining <= this.marginWarningThreshold ? 'polite' : 'off');
        this.status.classList.toggle('is-near-limit', remaining <= this.marginWarningThreshold && remaining > 0);
        this.status.classList.toggle('is-at-limit', remaining <= 0);
    }

    handleKeyDown(e) {
        if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (target.closest?.('a, input, textarea, select, [contenteditable="true"], #nav-bar, .utility-controls')) return;
        // Let a focused on-screen button handle its own Enter/Space activation.
        if (target.closest?.('.tw-key') && (e.key === 'Enter' || e.key === ' ')) return;
        if (target.closest?.('.tw-clear') && (e.key === 'Enter' || e.key === ' ')) return;

        if (e.key === 'Enter') {
            this.handleInput('ENTER');
            e.preventDefault();
        } else if (e.key === 'Backspace') {
            this.handleInput('BACK');
            e.preventDefault();
        } else if (e.key === ' ') {
            this.handleInput('SPACE');
            e.preventDefault();
        } else if (e.key.length === 1) {
            this.handleInput(e.key);
            e.preventDefault();
        }
    }

    _resetPaperFeedback() {
        for (const timer of this._paperTimers.values()) window.clearTimeout(timer);
        this._paperTimers.clear();
        this.paper?.classList.remove('paper-nudge', 'carriage-return', 'margin-bell');
    }

    _prefersReducedMotion() {
        return Boolean(this.engine?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    }

    destroy() {
        window.removeEventListener('pagehide', this._onPageHide);
        if (this._saveTimer) window.clearTimeout(this._saveTimer);
        this._saveDraft();
        if (this.keyboardArea && this._keyboardListening) {
            this.keyboardArea.removeEventListener('click', this._onKeyboardClick);
            this._keyboardListening = false;
        }
        if (this.clearButton) this.clearButton.removeEventListener('click', this._onClear);
        for (const [key, timer] of this._keyTimers) {
            window.clearTimeout(timer);
            key.classList.remove('pressed');
        }
        this._keyTimers.clear();
        this._resetPaperFeedback();
        if (this.controls) this.controls.remove();
        if (this.cursor) this.cursor.remove();
        this.controls = null;
        this.status = null;
        this.clearButton = null;
        this.cursor = null;
        this._marginBellActive = false;
        this.initialized = false;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TypewriterToy };
}
