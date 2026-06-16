const DEFAULT_CHARSET =
  '!<>-_\\/[]{}—=+*^?#@$%&░▒▓█0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Glitch text reveal: symbol scramble + RGB split, then left-to-right trembling lock-in.
 */
export class GlitchText {
  constructor(element, options = {}) {
    this.element = element;
    this.finalText =
      options.text ?? element.dataset.glitchText ?? element.textContent ?? '';
    this.charset = options.charset ?? DEFAULT_CHARSET;
    this.scrambleMs = options.scrambleMs ?? 700;
    this.resolvePerCharMs = options.resolvePerCharMs ?? 42;
    this.startDelayMs = options.startDelayMs ?? 0;
    this.scrambleTickMs = options.scrambleTickMs ?? 18;
    this.onComplete = options.onComplete;
    this.onPhaseChange = options.onPhaseChange;
    this._charClass = element.classList.contains('overlay-glitch-text')
      ? 'overlay-glitch-text__char'
      : element.classList.contains('vent-glitch-text')
        ? 'vent-glitch-text__char'
        : 'glitch-text__char';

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

    this.element.classList.add('glitch-text', 'is-glitch-active', 'is-glitch-scrambling');
    this.element.setAttribute('aria-hidden', 'true');
    this.element.style.setProperty('--glitch-chars', String(this.finalText.length));
    this.element.textContent = this._randomScrambleString();
    this._resolved = 0;
    this._phase = 'waiting';
    this._emitPhase('waiting');

    this._delayTimer = window.setTimeout(() => {
      this._delayTimer = null;
      if (this._phase === 'stopped') {
        return;
      }

      this._phase = 'scramble';
      this._scrambleStart = performance.now();
      this._lastScrambleTick = this._scrambleStart;
      this._emitPhase('scramble');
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

    this._emitPhase('stopped');
    this.element.classList.remove(
      'is-glitch-active',
      'is-glitch-scrambling',
      'is-glitch-resolving',
      'is-glitch-complete',
    );

    if (restore) {
      this.element.textContent = this.finalText;
      this.element.removeAttribute('aria-hidden');
    }
  }

  destroy(restore = true) {
    this.stop({ restore });
  }

  isScrambling() {
    return this._phase === 'scramble' || this._phase === 'waiting';
  }

  _emitPhase(phase) {
    this.onPhaseChange?.(phase, this);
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
        this._emitPhase('resolve');
        this.element.classList.remove('is-glitch-scrambling');
        this.element.classList.add('is-glitch-resolving');
        this._renderResolve(-1);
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

      const justLockedIndex =
        targetResolved > this._resolved ? targetResolved - 1 : -1;
      this._resolved = targetResolved;

      if (
        justLockedIndex >= 0 ||
        (now - this._lastScrambleTick >= this.scrambleTickMs && this._resolved < this.finalText.length)
      ) {
        this._lastScrambleTick = now;
        this._renderResolve(justLockedIndex);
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
      'is-glitch-active',
      'is-glitch-scrambling',
      'is-glitch-resolving',
    );
    this.element.classList.add('is-glitch-complete');
    this.element.removeAttribute('aria-hidden');
    this._emitPhase('done');
    this.onComplete?.();
  }

  _renderResolve(justLockedIndex) {
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < this.finalText.length; i += 1) {
      const span = document.createElement('span');
      span.className = this._charClass;

      if (i < this._resolved) {
        span.textContent = this.finalText[i] === ' ' ? '\u00a0' : this.finalText[i];
        if (i === justLockedIndex) {
          span.classList.add('is-locking');
        }
      } else {
        span.textContent = this._randomChar();
        span.classList.add('is-scramble');
      }

      fragment.appendChild(span);
    }

    this.element.replaceChildren(fragment);
  }

  _randomScrambleString() {
    let out = '';
    for (let i = 0; i < this.finalText.length; i += 1) {
      out += this._randomChar();
    }
    return out;
  }

  _randomChar() {
    return this.charset[Math.floor(Math.random() * this.charset.length)];
  }
}
