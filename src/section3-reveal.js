import {
  getSection3ScrollStart,
  getSection3RevealEnd,
  getSection3ScrollEnd,
} from './section3.js';

let revealTimeline = null;
let isLockedOpen = false;
let isFrozen = false;
let revealConfig = null;

function applySection3State(state) {
  if (!revealConfig || !window.gsap) {
    return;
  }

  window.gsap.set(revealConfig.selector, {
    yPercent: state.yPercent,
    clipPath: state.clipPath,
    force3D: true,
  });
}

function applyOpenState() {
  applySection3State(revealConfig.openState);
}

function applyClosedState() {
  applySection3State(revealConfig.closedState);
}

function updateSection3Reveal(scrollY) {
  if (!revealTimeline || !revealConfig) {
    return;
  }

  if (isFrozen) {
    applyOpenState();
    revealTimeline.progress(1);
    return;
  }

  const start = getSection3ScrollStart();
  const revealEnd = getSection3RevealEnd();

  if (scrollY >= revealEnd) {
    isLockedOpen = true;
    revealTimeline.progress(1);
    applyOpenState();
    return;
  }

  if (isLockedOpen && scrollY >= start) {
    revealTimeline.progress(1);
    applyOpenState();
    return;
  }

  if (scrollY < start) {
    isLockedOpen = false;
    revealTimeline.progress(0);
    applyClosedState();
    return;
  }

  const revealProgress = (scrollY - start) / Math.max(revealEnd - start, 1);
  revealTimeline.progress(revealProgress);
}

export function freezeSection3Reveal() {
  isFrozen = true;
  applyOpenState();

  if (revealTimeline) {
    revealTimeline.progress(1);
  }
}

export function initSection3Reveal(config, lenis) {
  const { gsap, ScrollTrigger } = window;

  if (!gsap || !ScrollTrigger) {
    return;
  }

  revealConfig = config;
  isLockedOpen = false;
  isFrozen = false;

  revealTimeline = gsap.timeline({ paused: true });

  config.steps.forEach((step) => {
    revealTimeline.to(config.selector, {
      yPercent: step.yPercent,
      clipPath: step.clipPath,
      force3D: true,
      ease: 'none',
      duration: step.duration,
    });
  });

  const syncReveal = () => {
    updateSection3Reveal(lenis?.scroll ?? window.scrollY);
  };

  ScrollTrigger.create({
    trigger: '.scroll-stage',
    start: getSection3ScrollStart,
    end: getSection3ScrollEnd,
    invalidateOnRefresh: true,
    onUpdate: syncReveal,
  });

  if (lenis) {
    lenis.on('scroll', syncReveal);
  }

  syncReveal();
}

export function unfreezeSection3Reveal(lenis) {
  isFrozen = false;
  updateSection3Reveal(lenis?.scroll ?? window.scrollY);
}
