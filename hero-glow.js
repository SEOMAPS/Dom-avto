(() => {
  const canvas = document.querySelector('.hero-glow');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const surface = canvas.parentElement;
  const pointerLight = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const resolution = 0.65;
  const lifetime = 550;
  const samples = [];
  let frame;

  const stamp = document.createElement('canvas');
  const radius = 105;
  stamp.width = stamp.height = radius * 2;
  const stampContext = stamp.getContext('2d');
  if (!stampContext) return;
  const glow = stampContext.createRadialGradient(radius, radius, 0, radius, radius, radius);
  glow.addColorStop(0, 'rgba(255, 222, 164, 0.17)');
  glow.addColorStop(0.35, 'rgba(255, 210, 146, 0.09)');
  glow.addColorStop(1, 'rgba(255, 194, 123, 0)');
  stampContext.fillStyle = glow;
  stampContext.fillRect(0, 0, stamp.width, stamp.height);

  function draw(now) {
    frame = undefined;
    context.clearRect(0, 0, canvas.width, canvas.height);
    while (samples.length && now - samples[0].time >= lifetime) samples.shift();
    for (const { x, y, time } of samples) {
      const age = Math.max(0, now - time) / lifetime;
      context.globalAlpha = (1 - age) ** 2;
      context.drawImage(stamp, x - radius, y - radius);
    }
    if (samples.length) frame = requestAnimationFrame(draw);
  }

  surface.addEventListener('pointermove', (event) => {
    if (!pointerLight.matches || event.pointerType !== 'mouse') return;

    const bounds = surface.getBoundingClientRect();
    const width = Math.round(bounds.width * resolution);
    const height = Math.round(bounds.height * resolution);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      samples.length = 0;
    }

    const x = (event.clientX - bounds.left) * resolution;
    const y = (event.clientY - bounds.top) * resolution;
    const previous = samples.at(-1);
    if (previous && Math.hypot(x - previous.x, y - previous.y) < 11) return;
    if (samples.length === 18) samples.shift();
    samples.push({ x, y, time: performance.now() });
    if (frame === undefined) frame = requestAnimationFrame(draw);
  }, { passive: true });

  pointerLight.addEventListener('change', () => {
    if (pointerLight.matches) return;
    cancelAnimationFrame(frame);
    frame = undefined;
    samples.length = 0;
    context.clearRect(0, 0, canvas.width, canvas.height);
  });
})();
