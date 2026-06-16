const DEFAULT_CHARSET =
  '!<>-_\\/[]{}—=+*^?#@$%&░▒▓█0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Cipher-style text reveal: rapid symbol scramble, then left-to-right lock-in.
 */
export class CipherText {
  constructor(element, options = {}) {
    this.element = element;
    this.finalText =
      options.text ?? element.dataset.cipherText ?? element.textContent ?? '';
    this.charset = options.charset ?? DEFAULT_CHARSET;
    this.scrambleMs = options.scrambleMs ?? 520;
    this.resolvePerCharMs = options.resolvePerCharMs ?? 38;
    this.startDelayMs = options.startDelayMs ?? 0;
    this.scrambleTickMs = options.scrambleTickMs ?? 24;
    this.onComplete = options.onComplete;

    this._rafId = null;
    this._delayTimer = null;
    this._phase = 'idle';
    this._resolved = 0;
    this._scrambleStart = 0;
    this._resolveStart = 0;
    this._lastScrambleTick = 0;
  }

  start() {
    this.stop({ restore: false });

    this.element.classList.add('cipher-text', 'is-cipher-active', 'is-cipher-scrambling');
    this.element.style.setProperty('--cipher-chars', String(this.finalText.length));
    this.element.textContent = this._randomScrambleString();
    this._resolved = 0;
    this._phase = 'waiting';

    this._delayTimer = window.setTimeout(() => {
      this._delayTimer = null;
      if (this._phase === 'stopped') {
        return;
      }

      this._phase = 'scramble';
      this._scrambleStart = performance.now();
      this._lastScrambleTick = this._scrambleStart;
      this._tick();
    }, this.startDelayMs);
  }

  stop({ restore = true } = {}) {
    this._phase = 'stopped';

    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    if (this._delayTimer != null) {
      clearTimeout(this._delayTimer);
      this._delayTimer = null;
    }

    this.element.classList.remove(
      'is-cipher-active',
      'is-cipher-scrambling',
      'is-cipher-resolving',
      'is-cipher-complete',
    );

    if (restore) {
      this.element.textContent = this.finalText;
    }
  }

  destroy(restore = true) {
    this.stop({ restore });
  }

  _tick(now = performance.now()) {
    if (this._phase === 'stopped') {
      return;
    }

    if (this._phase === 'scramble') {
      const elapsed = now - this._scrambleStart;

      if (now - this._lastScrambleTick >= this.scrambleTickMs) {
        this._lastScrambleTick = now;
        this.element.textContent = this._randomScrambleString();
      }

      if (elapsed >= this.scrambleMs) {
        this._phase = 'resolve';
        this._resolveStart = now;
        this._resolved = 0;
        this._lastScrambleTick = now;
        this.element.classList.remove('is-cipher-scrambling');
        this.element.classList.add('is-cipher-resolving');
        this.element.textContent = this._buildResolveString();
      }

      this._rafId = requestAnimationFrame((time) => this._tick(time));
      return;
    }

    if (this._phase === 'resolve') {
      const resolveElapsed = now - this._resolveStart;
      const targetResolved = Math.min(
        this.finalText.length,
        Math.floor(resolveElapsed / this.resolvePerCharMs) + 1,
      );

      this._resolved = targetResolved;

      if (now - this._lastScrambleTick >= this.scrambleTickMs) {
        this._lastScrambleTick = now;
        this.element.textContent = this._buildResolveString();
      }

      if (this._resolved >= this.finalText.length) {
        this._finish();
        return;
      }

      this._rafId = requestAnimationFrame((time) => this._tick(time));
    }
  }

  _finish() {
    this._phase = 'done';
    this._rafId = null;
    this.element.textContent = this.finalText;
    this.element.classList.remove(
      'is-cipher-active',
      'is-cipher-scrambling',
      'is-cipher-resolving',
    );
    this.element.classList.add('is-cipher-complete');
    this.onComplete?.();
  }

  _randomScrambleString() {
    let out = '';
    for (let i = 0; i < this.finalText.length; i += 1) {
      out += this._randomChar();
    }
    return out;
  }

  _buildResolveString() {
    let out = '';
    for (let i = 0; i < this.finalText.length; i += 1) {
      if (i < this._resolved) {
        out += this.finalText[i];
      } else {
        out += this._randomChar();
      }
    }
    return out;
  }

  _randomChar() {
    return this.charset[Math.floor(Math.random() * this.charset.length)];
  }
}
