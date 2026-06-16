export function initCapsuleRain() {
  const canvas = document.querySelector('.top-capsule-rain-canvas');

  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let drops = [];
  let frameId = 0;
  let lastTime = 0;

  function createDrop(spreadY = false) {
    return {
      x: Math.random() * width,
      y: spreadY ? Math.random() * height : -Math.random() * height * 0.4,
      length: 10 + Math.random() * 34,
      speed: 28 + Math.random() * 52,
      opacity: 0.08 + Math.random() * 0.18,
      width: 0.35 + Math.random() * 0.35,
    };
  }

  function initDrops() {
    const count = Math.round((width * height) / 1400);
    const total = Math.min(Math.max(count, 48), 120);

    drops = Array.from({ length: total }, () => createDrop(true));
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initDrops();
  }

  function getHorizontalFade(x) {
    const center = width * 0.5;
    const edgeDistance = Math.abs(x - center) / center;
    return Math.max(0.08, 1 - Math.pow(edgeDistance, 1.35) * 0.88);
  }

  function draw(time) {
    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    ctx.clearRect(0, 0, width, height);

    drops.forEach((drop) => {
      drop.y += drop.speed * delta;

      if (drop.y - drop.length > height + 8) {
        Object.assign(drop, createDrop());
        drop.y = -drop.length - Math.random() * 24;
        return;
      }

      ctx.globalAlpha = drop.opacity * getHorizontalFade(drop.x);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = drop.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x, drop.y + drop.length);
      ctx.stroke();
    });

    ctx.globalAlpha = 1;
    frameId = window.requestAnimationFrame(draw);
  }

  resize();

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  frameId = window.requestAnimationFrame(draw);

  return () => {
    window.cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
  };
}
