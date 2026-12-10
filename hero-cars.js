(() => {
  const marquee = document.querySelector('.hero-cars');
  if (!marquee) return;

  const viewport = marquee.querySelector('.hero-cars-window');
  const track = marquee.querySelector('.hero-cars-track');
  const toggle = marquee.querySelector('.hero-cars-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const repeat = track.firstElementChild.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  let paused = false;

  function updateMotion() {
    const animated = !reducedMotion.matches;
    if (animated) {
      track.append(repeat);
      viewport.scrollLeft = 0;
      viewport.removeAttribute('tabindex');
    } else {
      repeat.remove();
      viewport.tabIndex = 0;
    }
    marquee.classList.toggle('is-animated', animated);
    toggle.hidden = !animated;
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    marquee.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Запустить ленту автомобилей' : 'Приостановить ленту автомобилей');
  });

  reducedMotion.addEventListener('change', updateMotion);
  updateMotion();
})();
