(() => {
  const marquee = document.querySelector('.hero-cars');
  if (!marquee) return;

  const viewport = marquee.querySelector('.hero-cars-window');
  const track = marquee.querySelector('.hero-cars-track');
  const toggle = marquee.querySelector('.hero-cars-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cars = track.firstElementChild;
  let paused = false;

  function fillTrack() {
    const distance = cars.getBoundingClientRect().width;
    const visibleCopies = distance && !reducedMotion.matches ? Math.ceil(viewport.clientWidth / distance) : 0;
    const listCount = visibleCopies + 1;

    while (track.childElementCount > listCount) track.lastElementChild.remove();
    while (track.childElementCount < listCount) {
      const repeat = cars.cloneNode(true);
      repeat.setAttribute('aria-hidden', 'true');
      track.append(repeat);
    }
    track.style.setProperty('--hero-cars-shift', `${-distance}px`);
  }

  function updateMotion() {
    const animated = !reducedMotion.matches;
    if (animated) {
      viewport.scrollLeft = 0;
      viewport.removeAttribute('tabindex');
    } else {
      viewport.tabIndex = 0;
    }
    marquee.classList.toggle('is-animated', animated);
    toggle.hidden = !animated;
    fillTrack();
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    marquee.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Запустить ленту автомобилей' : 'Приостановить ленту автомобилей');
  });

  reducedMotion.addEventListener('change', updateMotion);
  const observer = new ResizeObserver(fillTrack);
  observer.observe(viewport);
  observer.observe(cars);
  updateMotion();
})();
