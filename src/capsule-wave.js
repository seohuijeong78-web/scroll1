const MAX_BEND = 60;
const DAMPING = 0.075;
const LERP_FACTOR = 0.2;
const SENSITIVITY = 5.5;
const CAP_BULGE_RATIO = 0.22;

const STROKE_GRADIENT_STOPS = [
  { offset: '0%', color: '#e8b4c8' },
  { offset: '28%', color: '#d4a8d8' },
  { offset: '55%', color: '#c4b8e8' },
  { offset: '100%', color: '#a8d0f0' },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function buildCapsulePaths(width, height, bend) {
  const radius = Math.min(height / 2, width / 2);
  const capBulge = radius * CAP_BULGE_RATIO;
  const left = radius;
  const right = width - radius;
  const midY = height / 2;
  const span = right - left;
  const cp1x = left + span * 0.33;
  const cp2x = left + span * 0.66;
  const topControlY = -bend;
  const bottomControlY = height - bend;

  const outline = [
    `M ${left} 0`,
    `C ${cp1x} ${topControlY} ${cp2x} ${topControlY} ${right} 0`,
    `Q ${width + capBulge} ${midY} ${right} ${height}`,
    `C ${cp2x} ${bottomControlY} ${cp1x} ${bottomControlY} ${left} ${height}`,
    `Q ${-capBulge} ${midY} ${left} 0`,
    'Z',
  ].join(' ');

  const divider = [
    `M ${left} ${midY}`,
    `C ${cp1x} ${midY - bend} ${cp2x} ${midY - bend} ${right} ${midY}`,
  ].join(' ');

  return { outline, divider };
}

function createSvgElement(tag) {
  return document.createElementNS('http://www.w3.org/2000/svg', tag);
}

function setupCapsuleSvg(capsule) {
  capsule.style.position = 'relative';
  capsule.style.border = 'none';
  capsule.style.background = 'transparent';
  capsule.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.35)';

  const svg = createSvgElement('svg');
  svg.setAttribute('class', 'top-capsule-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('preserveAspectRatio', 'none');
  Object.assign(svg.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
    zIndex: '2',
  });

  const defs = createSvgElement('defs');
  const gradient = createSvgElement('linearGradient');
  gradient.setAttribute('id', 'top-capsule-stroke-gradient');
  gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
  gradient.setAttribute('x1', '0');
  gradient.setAttribute('y1', '0');
  gradient.setAttribute('x2', '1000');
  gradient.setAttribute('y2', '0');

  STROKE_GRADIENT_STOPS.forEach(({ offset, color }) => {
    const stop = createSvgElement('stop');
    stop.setAttribute('offset', offset);
    stop.setAttribute('stop-color', color);
    gradient.appendChild(stop);
  });

  defs.appendChild(gradient);
  svg.appendChild(defs);

  const outlinePath = createSvgElement('path');
  outlinePath.setAttribute('fill', 'rgb(1, 6, 25)');
  outlinePath.setAttribute('stroke', 'url(#top-capsule-stroke-gradient)');
  outlinePath.setAttribute('stroke-width', '1.5');
  outlinePath.setAttribute('stroke-linejoin', 'round');
  outlinePath.setAttribute('stroke-linecap', 'round');
  outlinePath.setAttribute('vector-effect', 'non-scaling-stroke');

  const dividerPath = createSvgElement('path');
  dividerPath.setAttribute('fill', 'none');
  dividerPath.setAttribute('stroke', 'url(#top-capsule-stroke-gradient)');
  dividerPath.setAttribute('stroke-width', '1.15');
  dividerPath.setAttribute('stroke-linecap', 'round');
  dividerPath.setAttribute('vector-effect', 'non-scaling-stroke');
  dividerPath.setAttribute('opacity', '0.72');

  svg.appendChild(outlinePath);
  svg.appendChild(dividerPath);
  capsule.appendChild(svg);

  return {
    svg,
    gradient,
    outlinePath,
    dividerPath,
  };
}

export function initCapsuleWave(lenis) {
  const capsule = document.querySelector('.top-capsule');

  if (!capsule) {
    return;
  }

  const { svg, gradient, outlinePath, dividerPath } = setupCapsuleSvg(capsule);

  let width = 1;
  let height = 1;
  let targetBend = 0;
  let curBend = 0;
  let lastScrollY = lenis?.scroll ?? window.scrollY;
  let lastScrollTime = performance.now();
  let frameId = 0;

  function measureCapsule() {
    const rect = capsule.getBoundingClientRect();
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    const padX = Math.min(height / 2, width / 2) * CAP_BULGE_RATIO;
    svg.setAttribute('viewBox', `${-padX} 0 ${width + padX * 2} ${height}`);
    gradient.setAttribute('x1', String(-padX));
    gradient.setAttribute('x2', String(width + padX));
  }

  function updatePaths() {
    const { outline, divider } = buildCapsulePaths(width, height, curBend);
    outlinePath.setAttribute('d', outline);
    dividerPath.setAttribute('d', divider);
  }

  function handleScroll() {
    const now = performance.now();
    const currentScrollY = lenis?.scroll ?? window.scrollY;
    const deltaY = currentScrollY - lastScrollY;
    const deltaTime = Math.max(now - lastScrollTime, 1);

    lastScrollY = currentScrollY;
    lastScrollTime = now;

    if (Math.abs(deltaY) < 0.001) {
      return;
    }

    const velocity = deltaY / deltaTime;
    targetBend = clamp(velocity * SENSITIVITY, -MAX_BEND, MAX_BEND);
  }

  function tick() {
    targetBend += (0 - targetBend) * DAMPING;
    curBend += (targetBend - curBend) * LERP_FACTOR;
    updatePaths();
    frameId = window.requestAnimationFrame(tick);
  }

  measureCapsule();
  updatePaths();
  frameId = window.requestAnimationFrame(tick);

  if (lenis) {
    lenis.on('scroll', handleScroll);
  } else {
    window.addEventListener('scroll', handleScroll, { passive: true });
  }

  const resizeObserver = new ResizeObserver(() => {
    measureCapsule();
    updatePaths();
  });
  resizeObserver.observe(capsule);

  return () => {
    window.cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    if (lenis) {
      lenis.off('scroll', handleScroll);
    } else {
      window.removeEventListener('scroll', handleScroll);
    }
  };
}
