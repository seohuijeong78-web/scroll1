import {
  getSection3App,
  raycastSection3CardAtClientPoint,
  resolveSection3CardIndexFromTarget,
  setSection3BoxHover,
} from './section3.js';
import { freezeSection3Reveal, unfreezeSection3Reveal } from './section3-reveal.js';
import { CipherText } from './cipher-text.js';
import { GlitchText } from './glitch-text.js';

const BOX1_CARD_INDEX = 0;
const BOX2_CARD_INDEX = 1;
const BOX3_CARD_INDEX = 2;
const BOX4_CARD_INDEX = 3;

const OVERLAY_BY_CARD_INDEX = {
  0: 'insights',
  1: 'reset',
  2: 'vent',
  3: 'cosmic',
};

const OVERLAY_IDS = ['vent', 'insights', 'cosmic', 'reset'];

const OVERLAY_CIPHER_TARGETS = [
  {
    selector: '.section3-overlay-guide',
    options: {
      scrambleMs: 580,
      resolvePerCharMs: 36,
      startDelayMs: 70,
      scrambleTickMs: 22,
    },
  },
  {
    selector: '.section3-overlay-close',
    options: {
      scrambleMs: 540,
      resolvePerCharMs: 34,
      startDelayMs: 260,
      scrambleTickMs: 20,
    },
  },
];

const VENT_INTRO_GLITCH_TARGETS = [
  {
    selector: '.vent-phase__hz',
    options: {
      scrambleMs: 720,
      resolvePerCharMs: 54,
      startDelayMs: 120,
      scrambleTickMs: 16,
    },
  },
  {
    selector: '.vent-phase__tagline',
    options: {
      scrambleMs: 880,
      resolvePerCharMs: 36,
      startDelayMs: 480,
      scrambleTickMs: 14,
    },
  },
];

const INSIGHTS_INTRO_GLITCH_TARGETS = [
  {
    selector: '.insights-intro__title',
    options: {
      scrambleMs: 720,
      resolvePerCharMs: 54,
      startDelayMs: 120,
      scrambleTickMs: 16,
    },
  },
  {
    selector: '.insights-intro__tagline',
    options: {
      scrambleMs: 880,
      resolvePerCharMs: 36,
      startDelayMs: 480,
      scrambleTickMs: 14,
    },
  },
];

const COSMIC_INTRO_GLITCH_TARGETS = [
  {
    selector: '.cosmic-intro__title',
    options: {
      scrambleMs: 720,
      resolvePerCharMs: 54,
      startDelayMs: 120,
      scrambleTickMs: 16,
    },
  },
  {
    selector: '.cosmic-intro__tagline',
    options: {
      scrambleMs: 880,
      resolvePerCharMs: 36,
      startDelayMs: 480,
      scrambleTickMs: 14,
    },
  },
];

const RESET_INTRO_GLITCH_TARGETS = [
  {
    selector: '.reset-intro__title',
    options: {
      scrambleMs: 720,
      resolvePerCharMs: 54,
      startDelayMs: 120,
      scrambleTickMs: 16,
    },
  },
  {
    selector: '.reset-intro__tagline',
    options: {
      scrambleMs: 880,
      resolvePerCharMs: 36,
      startDelayMs: 480,
      scrambleTickMs: 14,
    },
  },
];

let activeOverlayId = null;
let overlayCipherInstances = [];
let ventIntroGlitchInstances = [];
let ventIntroRgbFadeTimer = null;
let insightsIntroGlitchInstances = [];
let insightsIntroRgbFadeTimer = null;
let cosmicIntroGlitchInstances = [];
let cosmicIntroRgbFadeTimer = null;
let resetIntroGlitchInstances = [];
let resetIntroRgbFadeTimer = null;
let savedScrollY = 0;
let lenisRef = null;
let splineClickBound = false;
let splineHoverBound = false;
let suppressMainScrollUntil = 0;

const VENT_SPEED_MIN = 10;
const VENT_SPEED_MAX = 200;
const VENT_SPEED_DEFAULT = 104;

const ventState = {
  animationId: null,
  stars: [],
  particles: [],
  width: 0,
  height: 0,
  speedValue: VENT_SPEED_DEFAULT,
  phase: 'intro',
  converge: 0,
  thoughtOrb: null,
};

const VENT_INTRO_DURATION_MS = 6000;
const VENT_INTRO_FADE_START_MS = 5200;

const INSIGHTS_INTRO_DURATION_MS = 4000;
const INSIGHTS_INTRO_FADE_START_MS = 3200;

const COSMIC_INTRO_DURATION_MS = 4000;
const COSMIC_INTRO_FADE_START_MS = 3200;

const RESET_INTRO_DURATION_MS = 4000;
const RESET_INTRO_FADE_START_MS = 3200;

let ventIntroTimer = null;
let ventIntroFadeTimer = null;
let insightsIntroTimer = null;
let insightsIntroFadeTimer = null;
let cosmicIntroTimer = null;
let cosmicIntroFadeTimer = null;
let resetIntroTimer = null;
let resetIntroFadeTimer = null;

const VENT_STAR_COUNT = 300;
const VENT_RING_COUNT = 38;
const VENT_PER_RING = 120;

function ventCX(W) {
  return W / 2;
}

function ventCY(H) {
  return H * 0.62;
}

function ventRXMax(W) {
  return W * 0.46;
}

function ventRYMax(H) {
  return H * 0.14;
}

function initVentStars(W, H) {
  ventState.stars = [];

  for (let i = 0; i < VENT_STAR_COUNT; i += 1) {
    ventState.stars.push({
      x: Math.random() * W,
      y: Math.random() * H * 0.75,
      r: Math.random() * 1.2 + 0.2,
      alpha: Math.random() * 0.7 + 0.3,
      twinkleSpeed: Math.random() * 0.02 + 0.005,
      twinkleDir: Math.random() < 0.5 ? 1 : -1,
    });
  }
}

function initVentParticles(W, H) {
  ventState.particles = [];
  const cx = ventCX(W);
  const cy = ventCY(H);
  const rxMax = ventRXMax(W);
  const ryMax = ventRYMax(H);

  for (let ring = 0; ring < VENT_RING_COUNT; ring += 1) {
    const t = ring / VENT_RING_COUNT;
    const rx = rxMax * (1 - t * 0.88);
    const ry = ryMax * (1 - t * 0.88);
    const baseY = cy - t * H * 0.06;
    const speed = 0.004 + t * 0.018;
    const count = Math.max(20, Math.round(VENT_PER_RING * (1 - t * 0.5)));

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + ring * 0.18;
      const brightness = 140 + Math.random() * 115;
      const size = (0.6 + Math.random() * 1.8) * (1 - t * 0.5);

      ventState.particles.push({
        angle,
        speed,
        rx,
        ry,
        baseY,
        alpha: 0.3 + Math.random() * 0.7,
        size,
        brightness,
        glow: Math.random() < 0.08,
        spawnX: cx + (Math.random() < 0.5 ? -1 : 1) * (W * 0.2 + Math.random() * W * 0.3),
        spawnY: H * (0.14 + Math.random() * 0.58),
      });
    }
  }
}

function initVentScene(canvas) {
  resizeOverlayCanvas(canvas);
  const W = canvas.width;
  const H = canvas.height;

  ventState.width = W;
  ventState.height = H;
  initVentStars(W, H);
  initVentParticles(W, H);
}

function drawVentStars(ctx) {
  ventState.stars.forEach((star) => {
    star.alpha += star.twinkleSpeed * star.twinkleDir;
    if (star.alpha >= 1) {
      star.alpha = 1;
      star.twinkleDir = -1;
    }
    if (star.alpha <= 0.1) {
      star.alpha = 0.1;
      star.twinkleDir = 1;
    }

    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200,220,255,${star.alpha})`;
    ctx.fill();
  });
}

function getVentConvergeBlend() {
  return 1 - (1 - ventState.converge) ** 1.85;
}

function drawVentParticle(ctx, x, y, size, brightness, depthAlpha, alpha, glow) {
  if (glow) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
    grad.addColorStop(0, `rgba(180,220,255,${depthAlpha * alpha})`);
    grad.addColorStop(1, 'rgba(0,80,200,0)');
    ctx.beginPath();
    ctx.arc(x, y, size * 4, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  const b = brightness;
  ctx.fillStyle = `rgba(${Math.round(b * 0.55)}, ${Math.round(b * 0.8)}, ${b}, ${depthAlpha * alpha})`;
  ctx.fill();
}

function drawVentThoughtPreview(canvas, text) {
  const ctx = canvas?.getContext('2d');
  if (!ctx || !text) {
    return;
  }

  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const particleSize = Math.max(12, size * 0.11);

  drawVentParticle(ctx, cx, cy, particleSize, 255, 1, 1, true);

  const halo = ctx.createRadialGradient(cx, cy, particleSize * 0.4, cx, cy, particleSize * 3.8);
  halo.addColorStop(0, 'rgba(180, 230, 255, 0.22)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, particleSize * 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(0, 210, 255, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(255, 255, 255, 1)';
  const fontSize = Math.max(9, size * 0.062);
  ctx.font = `400 ${fontSize}px "Courier New", Courier, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawVentWrappedText(ctx, text, cx, cy, size * 0.72, fontSize * 1.32);
  ctx.shadowBlur = 0;
}

function pickVentThoughtHostIndex() {
  const targetRing = Math.floor(VENT_RING_COUNT * 0.24);
  let index = 0;

  for (let ring = 0; ring < targetRing; ring += 1) {
    const t = ring / VENT_RING_COUNT;
    const count = Math.max(20, Math.round(VENT_PER_RING * (1 - t * 0.5)));
    index += count;
  }

  return index + 3;
}

function getVentParticlePosition(particle, cx) {
  return {
    x: cx + Math.cos(particle.angle) * particle.rx,
    y: particle.baseY + Math.sin(particle.angle) * particle.ry,
  };
}

function initVentThoughtOrb(text, W, H) {
  const cx = ventCX(W);
  const hostIndex = pickVentThoughtHostIndex();

  return {
    text,
    hostIndex,
    spawnX: cx,
    spawnY: H * 0.36,
    startSize: 5.4,
    active: true,
    merged: false,
  };
}

function drawVentThoughtOrb(ctx, canvas, cx, cy, blend) {
  const orb = ventState.thoughtOrb;
  const host = orb?.active ? ventState.particles[orb.hostIndex] : null;

  if (!orb?.active || !host) {
    return;
  }

  const { x: orbitX, y: orbitY } = getVentParticlePosition(host, cx);
  const joinBlend = blend ** 1.65;
  const x = orb.spawnX + (orbitX - orb.spawnX) * joinBlend;
  const y = orb.spawnY + (orbitY - orb.spawnY) * joinBlend;
  const depthAlpha = ((Math.sin(host.angle) + 1) * 0.4 + 0.2) * Math.max(0.35, blend);
  const sizeBlend = blend ** 2.1;
  const depthSizeScale = 0.72 + depthAlpha * 0.55;
  const particleSize = (orb.startSize + (host.size - orb.startSize) * sizeBlend)
    * (joinBlend > 0.25 ? depthSizeScale : 1);
  const brightness = 255 + (host.brightness - 255) * sizeBlend;
  const alpha = 1 + (host.alpha - 1) * sizeBlend;
  const showAccent = joinBlend < 0.72;

  if (showAccent) {
    const haloStrength = (1 - joinBlend) * 0.5;
    const halo = ctx.createRadialGradient(x, y, particleSize * 0.3, x, y, particleSize * 4.5);
    halo.addColorStop(0, `rgba(210, 240, 255, ${haloStrength})`);
    halo.addColorStop(0.45, `rgba(0, 210, 255, ${haloStrength * 0.45})`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, particleSize * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawVentParticle(
    ctx,
    x,
    y,
    particleSize,
    brightness,
    depthAlpha,
    alpha,
    showAccent && host.glow,
  );

  const textFade = joinBlend < 0.5 ? 1 : Math.max(0, 1 - (joinBlend - 0.5) / 0.42);
  if (textFade > 0.02) {
    const fontSize = Math.max(10, particleSize * 0.95);
    ctx.font = `700 ${fontSize}px "Courier New", Courier, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `rgba(0, 210, 255, ${0.75 * textFade})`;
    ctx.shadowBlur = 10 * textFade;
    ctx.fillStyle = `rgba(255, 255, 255, ${textFade})`;
    drawVentWrappedText(ctx, orb.text, x, y, particleSize * 5.8, fontSize * 1.2);
    ctx.shadowBlur = 0;
  }

  if (joinBlend >= 0.995 && !orb.merged) {
    orb.merged = true;
    orb.active = false;
  }
}

function drawVentWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const chars = [...String(text)];
  const lines = [];
  let line = '';

  chars.forEach((char) => {
    const testLine = line + char;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = char;
      return;
    }
    line = testLine;
  });

  if (line) {
    lines.push(line);
  }

  if (!lines.length) {
    lines.push(String(text).slice(0, 24));
  }

  const totalHeight = lines.length * lineHeight;
  let offsetY = y - totalHeight / 2 + lineHeight / 2;

  lines.forEach((entry) => {
    ctx.fillText(entry, x, offsetY);
    offsetY += lineHeight;
  });
}

function drawVentVortexFrame(ctx, canvas) {
  const W = canvas.width;
  const H = canvas.height;
  const cx = ventCX(W);
  const cy = ventCY(H);
  const rxMax = ventRXMax(W);

  if (ventState.converge < 1) {
    ventState.converge = Math.min(1, ventState.converge + 0.006);
  }

  const blend = getVentConvergeBlend();

  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createRadialGradient(W / 2, H, 0, W / 2, H * 0.15, H);
  bg.addColorStop(0, '#020b1a');
  bg.addColorStop(0.5, '#010810');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawVentStars(ctx);

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, rxMax * 0.6);
  glow.addColorStop(0, `rgba(30,120,255,${0.18 * blend})`);
  glow.addColorStop(0.4, `rgba(10, 60,180,${0.08 * blend})`);
  glow.addColorStop(1, 'rgba(0,  0,  0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rxMax * 0.9 * blend, ventRYMax(H) * 3.5 * blend, 0, 0, Math.PI * 2);
  ctx.fill();

  ventState.particles.forEach((particle, index) => {
    particle.angle += particle.speed * getVentSpeedMultiplier() * Math.max(0.08, blend);

    const targetX = cx + Math.cos(particle.angle) * particle.rx;
    const targetY = particle.baseY + Math.sin(particle.angle) * particle.ry;
    const x = particle.spawnX + (targetX - particle.spawnX) * blend;
    const y = particle.spawnY + (targetY - particle.spawnY) * blend;
    const depthAlpha = ((Math.sin(particle.angle) + 1) * 0.4 + 0.2) * Math.max(0.25, blend);

    if (ventState.thoughtOrb?.active && index === ventState.thoughtOrb.hostIndex) {
      return;
    }

    drawVentParticle(
      ctx,
      x,
      y,
      particle.size,
      particle.brightness,
      depthAlpha,
      particle.alpha,
      particle.glow,
    );
  });

  drawVentThoughtOrb(ctx, canvas, cx, cy, blend);

  if (blend >= 0.995 && ventState.phase === 'merging') {
    setVentPhase('vortex');
  }
}

function getVentSpeedMultiplier() {
  const { speedValue } = ventState;

  if (speedValue <= VENT_SPEED_DEFAULT) {
    const t = (speedValue - VENT_SPEED_MIN) / (VENT_SPEED_DEFAULT - VENT_SPEED_MIN);
    return 0.1 + t * 0.9;
  }

  const t = (speedValue - VENT_SPEED_DEFAULT) / (VENT_SPEED_MAX - VENT_SPEED_DEFAULT);
  return 1 + t ** 1.35 * 22;
}

function setVentSpeedValue(value) {
  ventState.speedValue = Math.round(
    Math.min(VENT_SPEED_MAX, Math.max(VENT_SPEED_MIN, value)),
  );
  updateVentSpeedUI();
}

function getVentSpeedFromRatio(ratio) {
  const clamped = Math.min(1, Math.max(0, ratio));
  return VENT_SPEED_MIN + clamped * (VENT_SPEED_MAX - VENT_SPEED_MIN);
}

function updateVentSpeedUI() {
  const overlay = getOverlayElement('vent');
  if (!overlay) {
    return;
  }

  const thumb = overlay.querySelector('.vent-speed-slider__thumb');
  const display = overlay.querySelector('.vent-speed-value');
  const slider = overlay.querySelector('.vent-speed-slider');
  if (!thumb || !display) {
    return;
  }

  const percent =
    (ventState.speedValue - VENT_SPEED_MIN) / (VENT_SPEED_MAX - VENT_SPEED_MIN);
  thumb.style.left = `${percent * 100}%`;
  display.textContent = String(ventState.speedValue);
  slider?.setAttribute('aria-valuenow', String(ventState.speedValue));
}

function bindVentSpeedControl() {
  const overlay = getOverlayElement('vent');
  const slider = overlay?.querySelector('.vent-speed-slider');
  const thumb = overlay?.querySelector('.vent-speed-slider__thumb');

  if (!slider || !thumb || slider.dataset.bound === 'true') {
    return;
  }

  let dragging = false;

  const setSpeedFromPointer = (clientX) => {
    const rect = slider.getBoundingClientRect();
    if (!rect.width) {
      return;
    }

    const ratio = (clientX - rect.left) / rect.width;
    setVentSpeedValue(getVentSpeedFromRatio(ratio));
  };

  const onPointerMove = (event) => {
    if (!dragging) {
      return;
    }

    setSpeedFromPointer(event.clientX);
  };

  const stopDragging = (event) => {
    dragging = false;
    slider.releasePointerCapture?.(event.pointerId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', stopDragging);
    window.removeEventListener('pointercancel', stopDragging);
  };

  const startDragging = (event) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    dragging = true;
    slider.setPointerCapture(event.pointerId);
    setSpeedFromPointer(event.clientX);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
  };

  slider.addEventListener('pointerdown', startDragging);
  thumb.addEventListener('pointerdown', startDragging);

  thumb.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      setVentSpeedValue(ventState.speedValue - 1);
    }

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      setVentSpeedValue(ventState.speedValue + 1);
    }
  });

  slider.dataset.bound = 'true';
  updateVentSpeedUI();
}

function setVentPhase(phase) {
  ventState.phase = phase;

  const overlay = getOverlayElement('vent');
  const scene = overlay?.querySelector('.vent-scene');
  scene?.setAttribute('data-vent-phase', phase);

  const intro = overlay?.querySelector('.vent-phase--intro');
  const input = overlay?.querySelector('.vent-phase--input');
  const speedControl = overlay?.querySelector('.vent-speed-control');

  if (phase === 'intro') {
    intro?.removeAttribute('hidden');
    input?.setAttribute('hidden', '');
    speedControl?.classList.add('vent-speed-control--hidden');
    return;
  }

  intro?.setAttribute('hidden', '');

  if (phase === 'input') {
    input?.removeAttribute('hidden');
    input?.classList.remove('is-star-only');
    speedControl?.classList.add('vent-speed-control--hidden');
    overlay?.querySelector('.vent-input-field')?.focus();
    return;
  }

  if (phase === 'merging') {
    input?.setAttribute('hidden', '');
    input?.classList.remove('is-star-only');
    speedControl?.classList.remove('vent-speed-control--hidden');
    updateVentSpeedUI();
    return;
  }

  if (phase === 'vortex') {
    input?.setAttribute('hidden', '');
    input?.classList.remove('is-star-only');
    speedControl?.classList.remove('vent-speed-control--hidden');
    updateVentSpeedUI();
  }
}

function syncVentIntroRgbSplit() {
  const intro = getOverlayElement('vent')?.querySelector('.vent-phase--intro');
  if (!intro) {
    return;
  }

  const active = ventIntroGlitchInstances.some((instance) => instance.isScrambling());
  intro.classList.toggle('is-rgb-split-active', active);

  if (!active) {
    clearTimeout(ventIntroRgbFadeTimer);
    intro.classList.add('is-rgb-split-fade');
    ventIntroRgbFadeTimer = window.setTimeout(() => {
      intro.classList.remove('is-rgb-split-fade');
      ventIntroRgbFadeTimer = null;
    }, 380);
  }
}

function stopVentIntroGlitchText({ restore = true } = {}) {
  clearTimeout(ventIntroRgbFadeTimer);
  ventIntroRgbFadeTimer = null;

  ventIntroGlitchInstances.forEach((instance) => instance.destroy(restore));
  ventIntroGlitchInstances = [];

  getOverlayElement('vent')
    ?.querySelector('.vent-phase--intro')
    ?.classList.remove('is-rgb-split-active', 'is-rgb-split-fade');
}

function startVentIntroGlitchText() {
  stopVentIntroGlitchText({ restore: true });

  const overlay = getOverlayElement('vent');
  const intro = overlay?.querySelector('.vent-phase--intro');
  if (!overlay || !intro) {
    return;
  }

  for (const target of VENT_INTRO_GLITCH_TARGETS) {
    const element = intro.querySelector(target.selector);
    if (!element) {
      continue;
    }

    const text = element.dataset.glitchText ?? element.textContent;
    const instance = new GlitchText(element, {
      text,
      ...target.options,
      onPhaseChange: () => syncVentIntroRgbSplit(),
    });

    ventIntroGlitchInstances.push(instance);
    instance.start();
  }

  syncVentIntroRgbSplit();
}

function syncInsightsIntroRgbSplit() {
  const intro = getOverlayElement('insights')?.querySelector('.insights-intro');
  if (!intro) {
    return;
  }

  const active = insightsIntroGlitchInstances.some((instance) => instance.isScrambling());
  intro.classList.toggle('is-rgb-split-active', active);

  if (!active) {
    clearTimeout(insightsIntroRgbFadeTimer);
    intro.classList.add('is-rgb-split-fade');
    insightsIntroRgbFadeTimer = window.setTimeout(() => {
      intro.classList.remove('is-rgb-split-fade');
      insightsIntroRgbFadeTimer = null;
    }, 380);
  }
}

function stopInsightsIntroGlitchText({ restore = true } = {}) {
  clearTimeout(insightsIntroRgbFadeTimer);
  insightsIntroRgbFadeTimer = null;

  insightsIntroGlitchInstances.forEach((instance) => instance.destroy(restore));
  insightsIntroGlitchInstances = [];

  getOverlayElement('insights')
    ?.querySelector('.insights-intro')
    ?.classList.remove('is-rgb-split-active', 'is-rgb-split-fade');
}

function startInsightsIntroGlitchText() {
  stopInsightsIntroGlitchText({ restore: true });

  const overlay = getOverlayElement('insights');
  const intro = overlay?.querySelector('.insights-intro');
  if (!overlay || !intro) {
    return;
  }

  for (const target of INSIGHTS_INTRO_GLITCH_TARGETS) {
    const element = intro.querySelector(target.selector);
    if (!element) {
      continue;
    }

    const text = element.dataset.glitchText ?? element.textContent;
    const instance = new GlitchText(element, {
      text,
      ...target.options,
      onPhaseChange: () => syncInsightsIntroRgbSplit(),
    });

    insightsIntroGlitchInstances.push(instance);
    instance.start();
  }

  syncInsightsIntroRgbSplit();
}

function getInsightsFrame() {
  return getOverlayElement('insights')?.querySelector('.insights-overlay__frame');
}

function loadInsightsFrame() {
  const frame = getInsightsFrame();
  if (!frame) {
    return;
  }

  const nextSrc = frame.dataset.src || './insights.html';
  if (frame.getAttribute('src') !== nextSrc) {
    frame.setAttribute('src', nextSrc);
  }
}

function unloadInsightsFrame() {
  const frame = getInsightsFrame();
  if (!frame) {
    return;
  }

  frame.setAttribute('src', 'about:blank');
}

function resetInsightsExperience() {
  clearTimeout(insightsIntroTimer);
  clearTimeout(insightsIntroFadeTimer);
  insightsIntroTimer = null;
  insightsIntroFadeTimer = null;
  stopInsightsIntroGlitchText({ restore: true });
  unloadInsightsFrame();

  const overlay = getOverlayElement('insights');
  if (!overlay) {
    return;
  }

  const intro = overlay.querySelector('.insights-intro');
  intro?.classList.remove('is-fadeout');
  intro?.removeAttribute('hidden');
  overlay.classList.remove('is-intro-reveal');
}

function startInsightsIntroSequence() {
  resetInsightsExperience();

  const overlay = getOverlayElement('insights');
  const intro = overlay?.querySelector('.insights-intro');

  startInsightsIntroGlitchText();

  insightsIntroFadeTimer = window.setTimeout(() => {
    if (activeOverlayId !== 'insights') {
      return;
    }

    loadInsightsFrame();
    intro?.classList.add('is-fadeout');
    overlay?.classList.add('is-intro-reveal');
  }, INSIGHTS_INTRO_FADE_START_MS);

  insightsIntroTimer = window.setTimeout(() => {
    if (activeOverlayId !== 'insights') {
      return;
    }

    intro?.setAttribute('hidden', '');
  }, INSIGHTS_INTRO_DURATION_MS);
}

function syncCosmicIntroRgbSplit() {
  const intro = getOverlayElement('cosmic')?.querySelector('.cosmic-intro');
  if (!intro) {
    return;
  }

  const active = cosmicIntroGlitchInstances.some((instance) => instance.isScrambling());
  intro.classList.toggle('is-rgb-split-active', active);

  if (!active) {
    clearTimeout(cosmicIntroRgbFadeTimer);
    intro.classList.add('is-rgb-split-fade');
    cosmicIntroRgbFadeTimer = window.setTimeout(() => {
      intro.classList.remove('is-rgb-split-fade');
      cosmicIntroRgbFadeTimer = null;
    }, 380);
  }
}

function stopCosmicIntroGlitchText({ restore = true } = {}) {
  clearTimeout(cosmicIntroRgbFadeTimer);
  cosmicIntroRgbFadeTimer = null;

  cosmicIntroGlitchInstances.forEach((instance) => instance.destroy(restore));
  cosmicIntroGlitchInstances = [];

  getOverlayElement('cosmic')
    ?.querySelector('.cosmic-intro')
    ?.classList.remove('is-rgb-split-active', 'is-rgb-split-fade');
}

function startCosmicIntroGlitchText() {
  stopCosmicIntroGlitchText({ restore: true });

  const overlay = getOverlayElement('cosmic');
  const intro = overlay?.querySelector('.cosmic-intro');
  if (!overlay || !intro) {
    return;
  }

  for (const target of COSMIC_INTRO_GLITCH_TARGETS) {
    const element = intro.querySelector(target.selector);
    if (!element) {
      continue;
    }

    const text = element.dataset.glitchText ?? element.textContent;
    const instance = new GlitchText(element, {
      text,
      ...target.options,
      onPhaseChange: () => syncCosmicIntroRgbSplit(),
    });

    cosmicIntroGlitchInstances.push(instance);
    instance.start();
  }

  syncCosmicIntroRgbSplit();
}

function getCosmicFrame() {
  return getOverlayElement('cosmic')?.querySelector('.cosmic-overlay__frame');
}

function loadCosmicFrame() {
  const frame = getCosmicFrame();
  if (!frame) {
    return;
  }

  const nextSrc = frame.dataset.src || './cosmic-studio.html';
  if (frame.getAttribute('src') !== nextSrc) {
    frame.setAttribute('src', nextSrc);
  }
}

function unloadCosmicFrame() {
  const frame = getCosmicFrame();
  if (!frame) {
    return;
  }

  frame.setAttribute('src', 'about:blank');
}

function resetCosmicExperience() {
  clearTimeout(cosmicIntroTimer);
  clearTimeout(cosmicIntroFadeTimer);
  cosmicIntroTimer = null;
  cosmicIntroFadeTimer = null;
  stopCosmicIntroGlitchText({ restore: true });
  unloadCosmicFrame();

  const overlay = getOverlayElement('cosmic');
  if (!overlay) {
    return;
  }

  const intro = overlay.querySelector('.cosmic-intro');
  intro?.classList.remove('is-fadeout');
  intro?.removeAttribute('hidden');
  overlay.classList.remove('is-intro-reveal');
}

function startCosmicIntroSequence() {
  resetCosmicExperience();

  const overlay = getOverlayElement('cosmic');
  const intro = overlay?.querySelector('.cosmic-intro');

  startCosmicIntroGlitchText();

  cosmicIntroFadeTimer = window.setTimeout(() => {
    if (activeOverlayId !== 'cosmic') {
      return;
    }

    loadCosmicFrame();
    intro?.classList.add('is-fadeout');
    overlay?.classList.add('is-intro-reveal');
  }, COSMIC_INTRO_FADE_START_MS);

  cosmicIntroTimer = window.setTimeout(() => {
    if (activeOverlayId !== 'cosmic') {
      return;
    }

    intro?.setAttribute('hidden', '');
  }, COSMIC_INTRO_DURATION_MS);
}

function syncResetIntroRgbSplit() {
  // Reset overlay skips vent RGB filter — filter defs live inside hidden vent overlay.
}

function stopResetIntroGlitchText({ restore = true } = {}) {
  clearTimeout(resetIntroRgbFadeTimer);
  resetIntroRgbFadeTimer = null;

  resetIntroGlitchInstances.forEach((instance) => instance.destroy(restore));
  resetIntroGlitchInstances = [];
}

function startResetIntroGlitchText() {
  stopResetIntroGlitchText({ restore: true });

  const overlay = getOverlayElement('reset');
  if (!overlay) {
    return;
  }

  for (const target of RESET_INTRO_GLITCH_TARGETS) {
    const element = overlay.querySelector(target.selector);
    if (!element) {
      continue;
    }

    const text = element.dataset.glitchText ?? element.textContent;
    const instance = new GlitchText(element, {
      text,
      ...target.options,
    });

    resetIntroGlitchInstances.push(instance);
    instance.start();
  }
}

function getResetFrame() {
  return getOverlayElement('reset')?.querySelector('.reset-overlay__frame');
}

function loadResetFrame() {
  const frame = getResetFrame();
  if (!frame) {
    return;
  }

  frame.src = frame.dataset.src || './reset-zero.html';
}

function unloadResetFrame() {
  const frame = getResetFrame();
  if (!frame) {
    return;
  }

  frame.setAttribute('src', 'about:blank');
}

function resetResetExperience() {
  clearTimeout(resetIntroTimer);
  clearTimeout(resetIntroFadeTimer);
  resetIntroTimer = null;
  resetIntroFadeTimer = null;
  stopResetIntroGlitchText({ restore: true });
  unloadResetFrame();

  const overlay = getOverlayElement('reset');
  if (!overlay) {
    return;
  }

  const intro = overlay.querySelector('.reset-intro');
  intro?.classList.remove('is-fadeout');
  intro?.removeAttribute('hidden');
  overlay.classList.remove('is-intro-reveal');
}

function startResetIntroSequence() {
  resetResetExperience();

  const overlay = getOverlayElement('reset');
  const intro = overlay?.querySelector('.reset-intro');

  const runIntro = () => {
    if (activeOverlayId !== 'reset' || !overlay) {
      return;
    }

    startResetIntroGlitchText();

    resetIntroFadeTimer = window.setTimeout(() => {
      if (activeOverlayId !== 'reset') {
        return;
      }

      loadResetFrame();
      intro?.classList.add('is-fadeout');
      overlay.classList.add('is-intro-reveal');
    }, RESET_INTRO_FADE_START_MS);

    resetIntroTimer = window.setTimeout(() => {
      if (activeOverlayId !== 'reset') {
        return;
      }

      intro?.setAttribute('hidden', '');
    }, RESET_INTRO_DURATION_MS);
  };

  requestAnimationFrame(runIntro);
}

function stopOverlayCipherText({ restore = true } = {}) {
  overlayCipherInstances.forEach((instance) => instance.destroy(restore));
  overlayCipherInstances = [];
}

function startOverlayCipherText(overlayId) {
  stopOverlayCipherText({ restore: true });

  const overlay = getOverlayElement(overlayId);
  if (!overlay) {
    return;
  }

  for (const target of OVERLAY_CIPHER_TARGETS) {
    const element = overlay.querySelector(target.selector);
    if (!element) {
      continue;
    }

    const text = element.dataset.cipherText ?? element.textContent;
    const instance = new CipherText(element, {
      text,
      ...target.options,
    });

    overlayCipherInstances.push(instance);
    instance.start();
  }
}

function resetVentExperience() {
  stopVentIntroGlitchText({ restore: true });

  clearTimeout(ventIntroTimer);
  clearTimeout(ventIntroFadeTimer);
  ventIntroTimer = null;
  ventIntroFadeTimer = null;

  ventState.phase = 'intro';
  ventState.converge = 0;
  ventState.thoughtOrb = null;
  ventState.speedValue = VENT_SPEED_DEFAULT;
  ventState.particles = [];
  ventState.stars = [];

  const overlay = getOverlayElement('vent');
  if (!overlay) {
    return;
  }

  const field = overlay.querySelector('.vent-input-field');
  const inputPhase = overlay.querySelector('.vent-phase--input');
  const preview = overlay.querySelector('.vent-thought-preview');
  const doneButton = overlay.querySelector('.vent-input-done');

  if (field) {
    field.value = '';
  }

  if (preview) {
    const previewCtx = preview.getContext('2d');
    previewCtx?.clearRect(0, 0, preview.width, preview.height);
    preview.setAttribute('hidden', '');
  }

  inputPhase?.classList.remove('is-star-only');
  doneButton?.toggleAttribute('disabled', true);
  overlay.querySelector('.vent-phase--intro')?.classList.remove('is-fadeout');
  setVentPhase('intro');
  updateVentSpeedUI();
}

function startVentIntroSequence() {
  resetVentExperience();

  const intro = getOverlayElement('vent')?.querySelector('.vent-phase--intro');

  startVentIntroGlitchText();

  ventIntroFadeTimer = setTimeout(() => {
    if (activeOverlayId !== 'vent' || ventState.phase !== 'intro') {
      return;
    }

    intro?.classList.add('is-fadeout');
  }, VENT_INTRO_FADE_START_MS);

  ventIntroTimer = setTimeout(() => {
    if (activeOverlayId !== 'vent' || ventState.phase !== 'intro') {
      return;
    }

    setVentPhase('input');
  }, VENT_INTRO_DURATION_MS);
}

function submitVentThought() {
  const overlay = getOverlayElement('vent');
  const field = overlay?.querySelector('.vent-input-field');
  const inputPhase = overlay?.querySelector('.vent-phase--input');
  const preview = overlay?.querySelector('.vent-thought-preview');
  const text = field?.value.trim();

  if (!text || ventState.phase !== 'input') {
    return;
  }

  inputPhase?.classList.add('is-star-only');
  inputPhase?.setAttribute('hidden', '');
  preview?.setAttribute('hidden', '');

  ventState.converge = 0;
  setVentPhase('merging');

  const canvas = overlay?.querySelector('.vent-scene-canvas');
  if (canvas) {
    initVentScene(canvas);
    ventState.thoughtOrb = initVentThoughtOrb(text, canvas.width, canvas.height);
    startVentAnimation();
  }
}

function bindVentInputFlow() {
  const overlay = getOverlayElement('vent');
  const field = overlay?.querySelector('.vent-input-field');
  const preview = overlay?.querySelector('.vent-thought-preview');
  const doneButton = overlay?.querySelector('.vent-input-done');

  if (!field || !preview || !doneButton || field.dataset.bound === 'true') {
    return;
  }

  const syncThoughtStar = () => {
    const text = field.value.trim();
    if (text) {
      drawVentThoughtPreview(preview, text);
      preview.removeAttribute('hidden');
    } else {
      preview.setAttribute('hidden', '');
      const previewCtx = preview.getContext('2d');
      previewCtx?.clearRect(0, 0, preview.width, preview.height);
    }
    doneButton.toggleAttribute('disabled', !text);
  };

  field.addEventListener('input', syncThoughtStar);

  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitVentThought();
    }
  });

  doneButton.addEventListener('click', () => {
    submitVentThought();
  });

  field.dataset.bound = 'true';
  syncThoughtStar();
}

function normalizeName(name) {
  return String(name || '').trim().toLowerCase();
}

function stripMaterialSuffix(name) {
  return normalizeName(name).replace(/\s+material$/, '');
}

function getOverlayElement(id) {
  return document.getElementById(`section3-${id}-overlay`);
}

function setOverlayVisibility(activeId) {
  OVERLAY_IDS.forEach((id) => {
    const overlay = getOverlayElement(id);
    if (!overlay) {
      return;
    }

    const isActive = id === activeId;
    overlay.hidden = !isActive;
    overlay.classList.toggle('is-open', isActive);
    overlay.setAttribute('aria-hidden', String(!isActive));

    if (!isActive) {
      closeQuickGuidePanel(overlay);
    }
  });
}

function closeQuickGuidePanel(overlay) {
  const panel = overlay?.querySelector('.section3-quick-guide-panel');
  if (!panel) {
    return;
  }

  panel.hidden = true;
  panel.classList.remove('is-open');
  panel.setAttribute('aria-hidden', 'true');
}

function openQuickGuidePanel(overlay) {
  const panel = overlay?.querySelector('.section3-quick-guide-panel');
  if (!panel) {
    return;
  }

  panel.hidden = false;
  panel.classList.add('is-open');
  panel.setAttribute('aria-hidden', 'false');
}

function getOpenQuickGuidePanel() {
  return document.querySelector('.section3-quick-guide-panel.is-open');
}

function bindOverlayGuideButtons() {
  document.querySelectorAll('.section3-overlay-guide').forEach((button) => {
    if (button.dataset.bound === 'true') {
      return;
    }

    button.addEventListener('click', () => {
      const overlay = button.closest('[id$="-overlay"]');
      if (!overlay?.classList.contains('is-open')) {
        return;
      }

      openQuickGuidePanel(overlay);
    });

    button.dataset.bound = 'true';
  });

  document.querySelectorAll('.section3-quick-guide-panel__close').forEach((button) => {
    if (button.dataset.bound === 'true') {
      return;
    }

    button.addEventListener('click', () => {
      closeQuickGuidePanel(button.closest('[id$="-overlay"]'));
    });

    button.dataset.bound = 'true';
  });
}

function resizeOverlayCanvas(canvas) {
  const parent = canvas?.parentElement;
  if (!canvas || !parent) {
    return;
  }

  canvas.width = parent.clientWidth;
  canvas.height = parent.clientHeight;
}

function stopVentAnimation() {
  if (ventState.animationId) {
    cancelAnimationFrame(ventState.animationId);
    ventState.animationId = null;
  }
}

function startVentAnimation() {
  const canvas = document.querySelector('#section3-vent-overlay .vent-scene-canvas');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) {
    return;
  }

  if (
    !ventState.particles.length
    || ventState.width !== canvas.parentElement?.clientWidth
    || ventState.height !== canvas.parentElement?.clientHeight
  ) {
    initVentScene(canvas);
  }

  if (ventState.animationId) {
    return;
  }

  const animate = () => {
    if (activeOverlayId !== 'vent') {
      ventState.animationId = null;
      return;
    }

    drawVentVortexFrame(ctx, canvas);
    ventState.animationId = requestAnimationFrame(animate);
  };

  ventState.animationId = requestAnimationFrame(animate);
}

function resolveCardIndexFromSplineTarget(target) {
  return resolveSection3CardIndexFromTarget(target);
}

function openOverlayForCardIndex(cardIndex) {
  const overlayId = OVERLAY_BY_CARD_INDEX[cardIndex];
  if (!overlayId) {
    return;
  }

  openOverlay(overlayId);
}

export { openOverlayForCardIndex };

function openOverlay(overlayId) {
  if (activeOverlayId === overlayId) {
    return;
  }

  if (!getOverlayElement(overlayId)) {
    return;
  }

  if (activeOverlayId) {
    closeActiveOverlay({ restoreScroll: false });
  }

  activeOverlayId = overlayId;
  savedScrollY = lenisRef?.scroll ?? window.scrollY;
  setSection3BoxHover(null);
  setOverlayVisibility(overlayId);
  document.body.classList.add('section3-overlay-open');
  lenisRef?.stop();
  freezeSection3Reveal();

  if (overlayId === 'vent') {
    startVentIntroSequence();
  }

  if (overlayId === 'insights') {
    startInsightsIntroSequence();
  }

  if (overlayId === 'cosmic') {
    startCosmicIntroSequence();
  }

  if (overlayId === 'reset') {
    startResetIntroSequence();
  }

  startOverlayCipherText(overlayId);
}

function restoreScrollPosition() {
  if (lenisRef) {
    lenisRef.scrollTo(savedScrollY, { immediate: true });
    return;
  }

  window.scrollTo(0, savedScrollY);
}

function closeActiveOverlay({ restoreScroll = true } = {}) {
  if (!activeOverlayId) {
    return;
  }

  if (activeOverlayId === 'vent') {
    stopVentAnimation();
    resetVentExperience();
  }

  if (activeOverlayId === 'insights') {
    resetInsightsExperience();
  }

  if (activeOverlayId === 'cosmic') {
    resetCosmicExperience();
  }

  if (activeOverlayId === 'reset') {
    resetResetExperience();
  }

  stopOverlayCipherText({ restore: true });

  setOverlayVisibility(null);
  activeOverlayId = null;
  document.body.classList.remove('section3-overlay-open');

  if (!restoreScroll) {
    return;
  }

  suppressMainScrollUntil = performance.now() + 600;
  restoreScrollPosition();
  freezeSection3Reveal();

  setTimeout(() => {
    restoreScrollPosition();
    lenisRef?.start();
    unfreezeSection3Reveal(lenisRef);
  }, 650);
}

function handleDocumentWheelWhileOverlay(event) {
  if (performance.now() < suppressMainScrollUntil) {
    event.preventDefault();
    event.stopPropagation();
    restoreScrollPosition();
    return;
  }

  if (!activeOverlayId) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  if (event.deltaY > 0) {
    closeActiveOverlay();
  }
}

function bindIframeOverlayWheel(overlayId, iframeSelector) {
  const iframe = document.querySelector(iframeSelector);
  if (!iframe) {
    return;
  }

  const attachWheelGuard = () => {
    try {
      const iframeWindow = iframe.contentWindow;
      if (!iframeWindow || iframeWindow.__section3WheelGuardBound?.[overlayId]) {
        return;
      }

      iframeWindow.addEventListener(
        'wheel',
        (event) => {
          if (activeOverlayId !== overlayId) {
            return;
          }

          event.preventDefault();

          if (event.deltaY > 0) {
            closeActiveOverlay();
          }
        },
        { passive: false },
      );

      iframeWindow.__section3WheelGuardBound = {
        ...iframeWindow.__section3WheelGuardBound,
        [overlayId]: true,
      };
    } catch {
      // Cross-origin iframe — parent capture handler only.
    }
  };

  if (iframe.contentDocument?.readyState === 'complete') {
    attachWheelGuard();
  }

  iframe.addEventListener('load', attachWheelGuard);
}

function bindOverlayCloseButtons() {
  document.querySelectorAll('.section3-overlay-close').forEach((button) => {
    if (button.dataset.bound === 'true') {
      return;
    }

    button.addEventListener('click', () => {
      closeActiveOverlay();
    });

    button.dataset.bound = 'true';
  });
}

function bindOverlayScrollGuards() {
  document.addEventListener('wheel', handleDocumentWheelWhileOverlay, {
    capture: true,
    passive: false,
  });

  document.addEventListener(
    'touchmove',
    (event) => {
      if (activeOverlayId || performance.now() < suppressMainScrollUntil) {
        event.preventDefault();
      }
    },
    { passive: false },
  );

  bindIframeOverlayWheel('insights', '#section3-insights-overlay iframe');
  bindIframeOverlayWheel('cosmic', '#section3-cosmic-overlay iframe');
  bindIframeOverlayWheel('reset', '#section3-reset-overlay iframe');
}

function bindBoxLabelClicks() {
  [
    BOX1_CARD_INDEX,
    BOX2_CARD_INDEX,
    BOX3_CARD_INDEX,
    BOX4_CARD_INDEX,
  ].forEach((cardIndex) => {
    const label = document.querySelector(
      `.section3 .box-label[data-box-index="${cardIndex}"]`,
    );

    if (!label) {
      return;
    }

    label.addEventListener('click', (event) => {
      event.stopPropagation();
      openOverlayForCardIndex(cardIndex);
    });

    label.addEventListener('mouseenter', () => {
      setSection3BoxHover(cardIndex);
    });

    label.addEventListener('mouseleave', (event) => {
      const related = event.relatedTarget;
      const canvas = document.getElementById('section3-canvas');
      const labelRoot = document.querySelector('.section3 .box-labels');

      if (related && (canvas?.contains(related) || labelRoot?.contains(related))) {
        return;
      }

      setSection3BoxHover(null);
    });
  });
}

function bindSplineBoxClicks() {
  if (splineClickBound) {
    return;
  }

  const app = getSection3App();
  if (!app?.addEventListener) {
    return;
  }

  app.addEventListener('mouseDown', (event) => {
    const cardIndex = resolveCardIndexFromSplineTarget(event.target);
    if (cardIndex === null) {
      return;
    }

    openOverlayForCardIndex(cardIndex);
  });

  splineClickBound = true;
}

function bindSplineBoxHover() {
  if (splineHoverBound) {
    return;
  }

  const app = getSection3App();
  const canvas = document.getElementById('section3-canvas');

  if (!app?.addEventListener || !canvas) {
    return;
  }

  app.addEventListener('mouseHover', (event) => {
    const cardIndex = resolveCardIndexFromSplineTarget(event.target);
    if (cardIndex !== null) {
      setSection3BoxHover(cardIndex);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') {
      return;
    }

    const cardIndex = raycastSection3CardAtClientPoint(event.clientX, event.clientY)
      ?? resolveCardIndexFromSplineTarget(event.target);

    if (cardIndex !== null) {
      setSection3BoxHover(cardIndex);
      return;
    }

    const labelRoot = document.querySelector('.section3 .box-labels');
    if (labelRoot?.contains(event.target)) {
      return;
    }

    setSection3BoxHover(null);
  });

  canvas.addEventListener('mouseleave', () => {
    setSection3BoxHover(null);
  });

  splineHoverBound = true;
}

export function bindSection3OverlaySplineClick() {
  bindSplineBoxClicks();
  bindSplineBoxHover();
}

export function initSection3Overlays(lenis) {
  lenisRef = lenis;

  bindBoxLabelClicks();
  bindOverlayScrollGuards();
  bindOverlayCloseButtons();
  bindOverlayGuideButtons();
  bindVentSpeedControl();
  bindVentInputFlow();

  window.addEventListener('resize', () => {
    if (activeOverlayId !== 'vent' || (ventState.phase !== 'vortex' && ventState.phase !== 'merging')) {
      return;
    }

    const canvas = document.querySelector('#section3-vent-overlay .vent-scene-canvas');
    if (canvas) {
      resizeOverlayCanvas(canvas);
      initVentScene(canvas);
    }
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (!activeOverlayId) {
      return;
    }

    if (event.key !== 'Escape') {
      return;
    }

    const openGuidePanel = getOpenQuickGuidePanel();
    if (openGuidePanel) {
      closeQuickGuidePanel(openGuidePanel.closest('[id$="-overlay"]'));
      return;
    }

    closeActiveOverlay();
  });
}

export const initSection3VentOverlay = initSection3Overlays;
export const bindSection3VentSplineClick = bindSection3OverlaySplineClick;
