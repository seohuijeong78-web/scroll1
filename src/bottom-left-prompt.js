import { getSection3ScrollEnd, getSection3ScrollStart } from './section3.js';
import { openOverlayForCardIndex } from './section3-overlays.js';

const REVEAL_PROGRESS = 0.88;
const TITLE_CHAR_MS = 22;
const LINE_CHAR_MS = 30;
const LINE_PAUSE_MS = 60;

function getMaxScrollY() {
  return Math.max(
    document.documentElement.scrollHeight - window.innerHeight,
    0,
  );
}

function getSection3RevealTriggerY(progress = REVEAL_PROGRESS) {
  const start = getSection3ScrollStart();
  const end = Math.min(getSection3ScrollEnd(), getMaxScrollY());

  return start + (end - start) * progress;
}

function typeText(element, text, { charMs = 40, onComplete } = {}) {
  element.textContent = '';
  let index = 0;

  const timer = window.setInterval(() => {
    index += 1;
    element.textContent = text.slice(0, index);

    if (index >= text.length) {
      window.clearInterval(timer);
      onComplete?.();
    }
  }, charMs);

  return () => window.clearInterval(timer);
}

function startPromptTypingSequence(prompt) {
  const title = prompt.querySelector('.bottom-left-prompt__title');
  const rows = [...prompt.querySelectorAll('.bottom-left-prompt__list li')];

  rows.forEach((row) => {
    const arrow = row.querySelector('.bottom-left-prompt__arrow');
    const label = row.querySelector('.bottom-left-prompt__label');
    if (arrow) {
      arrow.style.opacity = '0';
    }
    if (label) {
      label.textContent = '';
    }
  });

  if (!title) {
    return;
  }

  let rowIndex = 0;

  const revealNextRow = () => {
    if (rowIndex >= rows.length) {
      return;
    }

    const row = rows[rowIndex];
    const arrow = row.querySelector('.bottom-left-prompt__arrow');
    const label = row.querySelector('.bottom-left-prompt__label');
    rowIndex += 1;

    if (!label || !arrow) {
      revealNextRow();
      return;
    }

    arrow.style.opacity = '1';

    window.setTimeout(() => {
      typeText(label, label.dataset.typingText ?? '', {
        charMs: LINE_CHAR_MS,
        onComplete: revealNextRow,
      });
    }, LINE_PAUSE_MS);
  };

  typeText(title, title.dataset.typingText ?? '', {
    charMs: TITLE_CHAR_MS,
    onComplete: revealNextRow,
  });
}

export function initBottomLeftPrompt(lenis) {
  const prompt = document.querySelector('.bottom-left-prompt');

  if (!prompt) {
    return;
  }

  const boxLinkItems = prompt.querySelectorAll('[data-box-card-index]');
  boxLinkItems.forEach((item) => {
    const cardIndex = Number.parseInt(item.dataset.boxCardIndex ?? '', 10);
    if (!Number.isInteger(cardIndex)) {
      return;
    }

    item.classList.add('is-clickable');
    item.addEventListener('click', () => {
      openOverlayForCardIndex(cardIndex);
    });
  });

  const { gsap, ScrollTrigger } = window;
  let revealed = false;

  function revealPrompt() {
    if (revealed) {
      return;
    }

    revealed = true;
    prompt.hidden = false;
    prompt.classList.add('is-visible');
    prompt.setAttribute('aria-hidden', 'false');

    if (gsap) {
      gsap.fromTo(
        prompt,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: 'power2.out',
          onComplete: () => startPromptTypingSequence(prompt),
        },
      );
    } else {
      prompt.style.opacity = '1';
      startPromptTypingSequence(prompt);
    }
  }

  function checkReveal() {
    if (revealed) {
      return;
    }

    const scrollY = lenis?.scroll ?? window.scrollY;

    if (scrollY >= getSection3RevealTriggerY()) {
      revealPrompt();
    }
  }

  if (ScrollTrigger) {
    ScrollTrigger.create({
      trigger: '.scroll-stage',
      start: () => getSection3ScrollStart(),
      end: () => Math.min(getSection3ScrollEnd(), getMaxScrollY()),
      onUpdate(self) {
        if (self.progress >= REVEAL_PROGRESS) {
          revealPrompt();
        }
      },
    });
  }

  if (lenis) {
    lenis.on('scroll', checkReveal);
  } else {
    window.addEventListener('scroll', checkReveal, { passive: true });
  }

  window.addEventListener('resize', checkReveal, { passive: true });
  checkReveal();
}
