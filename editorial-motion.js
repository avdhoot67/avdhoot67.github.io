(() => {
  if (document.body.dataset.version !== 'editorial' || document.body.classList.contains('is-preview')) return;

  const body = document.body;
  const hero = document.querySelector('.editorial-hero');
  const about = document.querySelector('.editorial-about');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  const revealed = new WeakSet();
  // Small independent offsets let the middle and closing sections share the
  // hero's layered-paper language without moving every element on the page.
  const scrollLayers = [
    ...[...document.querySelectorAll('.experience-panel')].map(element => ({ element, amplitude: 14, mobileAmplitude: 4 })),
    ...[...document.querySelectorAll('.editorial-projects .project-screen-stage')].map((element, index) => ({ element, amplitude: index % 2 ? -20 : 20, mobileAmplitude: index % 2 ? -5 : 5 })),
    ...[...document.querySelectorAll('.editorial-learning > div:last-child')].map(element => ({ element, amplitude: 12, mobileAmplitude: 3 })),
    ...[...document.querySelectorAll('.editorial-contact h2')].map(element => ({ element, amplitude: 10, mobileAmplitude: 3 })),
    ...[...document.querySelectorAll('.resume-outlines')].map(element => ({ element, amplitude: 24, mobileAmplitude: 0, axis: 'x' }))
  ];
  scrollLayers.forEach(({ element, axis }) => {
    element.classList.add('scroll-layer');
    if (axis === 'x') element.dataset.scrollAxis = 'x';
  });
  let userEnabled = true;
  let active = !reducedMotion.matches;
  let frame = 0;
  let measurements = {};

  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden', 'true');
  body.append(progress);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'motion-toggle';
  toggle.setAttribute('aria-label', 'Scroll animations');
  document.querySelector('.version-control')?.prepend(toggle);

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function measure() {
    scrollLayers.forEach(layer => {
      const ownOffset = layer.axis === 'x' ? 0 : parseFloat(layer.element.style.getPropertyValue('--layer-offset')) || 0;
      layer.top = layer.element.getBoundingClientRect().top + scrollY - ownOffset;
      layer.height = layer.element.offsetHeight;
    });
    measurements = {
      heroHeight: hero.offsetHeight,
      heroTop: hero.getBoundingClientRect().top + scrollY,
      aboutTop: about.getBoundingClientRect().top + scrollY,
      aboutHeight: about.offsetHeight,
      maxScroll: Math.max(1, document.documentElement.scrollHeight - innerHeight),
      mobile: innerWidth <= 760,
      viewportHeight: innerHeight
    };
    schedule();
  }

  function render() {
    frame = 0;
    const { heroTop, heroHeight, aboutTop, aboutHeight, maxScroll, mobile, viewportHeight } = measurements;
    progress.style.transform = `scaleX(${clamp(scrollY / maxScroll, 0, 1)})`;
    if (!active) return;
    // Geometry is cached outside the scroll handler. Only compositor properties move.
    const heroTravel = clamp(scrollY - heroTop, 0, heroHeight);
    const amount = mobile ? .45 : 1;
    if (scrollY <= heroTop + heroHeight + 100) {
      hero.style.setProperty('--title-drift', `${(-heroTravel * .085 * amount).toFixed(2)}px`);
      hero.style.setProperty('--portrait-drift', `${(heroTravel * .045 * amount).toFixed(2)}px`);
      hero.style.setProperty('--outline-drift-x', `${(-heroTravel * .095 * amount).toFixed(2)}px`);
      hero.style.setProperty('--outline-drift-y', `${(heroTravel * .025 * amount).toFixed(2)}px`);
      hero.style.setProperty('--star-turn', `${(heroTravel * .025 * amount).toFixed(2)}deg`);
    }
    if (scrollY + viewportHeight >= aboutTop && scrollY <= aboutTop + aboutHeight) {
      const aboutProgress = clamp((scrollY + viewportHeight - aboutTop) / (viewportHeight + aboutHeight), 0, 1);
      about.style.setProperty('--about-drift', `${(mobile ? 0 : (aboutProgress - .5) * -28).toFixed(2)}px`);
    }
    for (const layer of scrollLayers) {
      if (scrollY + viewportHeight < layer.top - 60 || scrollY > layer.top + layer.height + 60) continue;
      const travel = clamp((scrollY + viewportHeight / 2 - layer.top - layer.height / 2) / ((viewportHeight + layer.height) / 2), -1, 1);
      const amplitude = mobile ? layer.mobileAmplitude : layer.amplitude;
      const offset = layer.axis === 'x' ? -(travel + 1) * amplitude / 2 : -travel * amplitude;
      layer.element.style.setProperty('--layer-offset', `${offset.toFixed(2)}px`);
    }
  }

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render);
  }

  function animate(element, keyframes, options = {}) {
    if (!active || !element?.animate) return;
    const animation = element.animate(keyframes, {
      duration: 720,
      easing: 'cubic-bezier(.16, 1, .3, 1)',
      ...options
    });
    animations.add(animation);
    animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
  }

  // A single arrival assembles the printed collage; it never hides the source DOM.
  function arrive() {
    if (!active || scrollY > hero.offsetHeight * .4) return;
    animate(hero.querySelector('h1'), [
      { clipPath: 'inset(0 0 24% 0)', transform: 'translateY(18px)', opacity: .72 },
      { clipPath: 'inset(0 0 0% 0)', transform: 'translateY(0)', opacity: 1 }
    ], { duration: 800 });
    animate(hero.querySelector('.editorial-portrait img'), [
      { clipPath: 'inset(0 0 16% 0)', opacity: .55 },
      { clipPath: 'inset(0 0 0% 0)', opacity: 1 }
    ], { duration: 850 });
    animate(hero.querySelector('.hero-socials'), [
      { transform: 'translateX(14px)', opacity: .6 },
      { transform: 'translateX(0)', opacity: 1 }
    ], { duration: 650 });
  }

  const targets = [...document.querySelectorAll('.editorial-projects > article, .editorial-work > header, .experience-panel, .editorial-skills, .editorial-learning > div, .editorial-contact')];
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !active || revealed.has(entry.target)) continue;
      revealed.add(entry.target);
      observer.unobserve(entry.target);
      const art = entry.target.querySelector('.project-screen-stage');
      if (entry.target.classList.contains('experience-panel')) {
        animate(entry.target, [
          { transform: 'translateY(12px) rotate(-.6deg)', opacity: .85 },
          { transform: 'translateY(0) rotate(0deg)', opacity: 1 }
        ], { duration: 650 });
      } else if (entry.target.classList.contains('editorial-skills')) {
        entry.target.querySelectorAll('.skill-icon').forEach((tile, index) => {
          animate(tile, [
            { transform: 'translateY(10px)', opacity: .65 },
            { transform: 'translateY(0)', opacity: 1 }
          ], { duration: 500, delay: index * 45 });
        });
      } else if (entry.target.parentElement.classList.contains('editorial-learning')) {
        animate(entry.target.querySelector('h2'), [
          { clipPath: 'inset(0 0 24% 0)', transform: 'translateY(9px)' },
          { clipPath: 'inset(0 0 0% 0)', transform: 'translateY(0)' }
        ], { duration: 620 });
        entry.target.querySelectorAll('.editorial-certificate').forEach((certificate, index) => {
          animate(certificate, [
            { transform: 'translateX(-10px)', opacity: .7 },
            { transform: 'translateX(0)', opacity: 1 }
          ], { duration: 520, delay: index * 70 });
        });
      } else if (entry.target.classList.contains('editorial-contact')) {
        animate(entry.target.querySelector('h2'), [
          { clipPath: 'inset(0 0 16% 0)', transform: 'translateY(12px)', opacity: .8 },
          { clipPath: 'inset(0 0 0% 0)', transform: 'translateY(0)', opacity: 1 }
        ], { duration: 700 });
      } else if (art) {
        animate(art, [
          { clipPath: 'inset(0 0 14% 0)', transform: 'scale(.975)' },
          { clipPath: 'inset(0 0 0% 0)', transform: 'scale(1)' }
        ], { duration: 800 });
        animate(entry.target.querySelector('.editorial-project-copy'), [
          { transform: `translateX(${measurements.mobile ? 0 : 18}px)`, opacity: .7 },
          { transform: 'translateX(0)', opacity: 1 }
        ]);
      } else {
        animate(entry.target.querySelector('h2 em'), [
          { transform: 'translateX(-18px)', letterSpacing: '-.02em' },
          { transform: 'translateX(0)', letterSpacing: '-.04em' }
        ]);
      }
    }
  }, { threshold: .16 });

  function updatePreference() {
    active = userEnabled && !reducedMotion.matches;
    body.classList.toggle('motion-reduced', !active);
    toggle.textContent = active ? 'Motion on' : 'Motion off';
    toggle.setAttribute('aria-pressed', String(active));
    toggle.disabled = reducedMotion.matches;
    toggle.title = reducedMotion.matches ? 'Your device prefers reduced motion' : 'Turn scroll animations on or off';
    document.documentElement.style.scrollBehavior = active ? '' : 'auto';
    if (!active) {
      for (const animation of animations) animation.cancel();
      hero.style.removeProperty('--title-drift');
      hero.style.removeProperty('--portrait-drift');
      hero.style.removeProperty('--outline-drift-x');
      hero.style.removeProperty('--outline-drift-y');
      hero.style.removeProperty('--star-turn');
      about.style.removeProperty('--about-drift');
      scrollLayers.forEach(({ element }) => element.style.removeProperty('--layer-offset'));
    }
    observer.disconnect();
    if (active) targets.filter(target => !revealed.has(target)).forEach(target => observer.observe(target));
    schedule();
  }

  toggle.addEventListener('click', () => { userEnabled = !userEnabled; updatePreference(); });
  reducedMotion.addEventListener('change', updatePreference);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', measure, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      for (const animation of animations) animation.pause();
    } else {
      if (active) for (const animation of animations) animation.play();
      measure();
    }
  });
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.querySelector('#app'));
  measure();
  updatePreference();
  Promise.all([
    document.fonts.ready,
    hero.querySelector('img').decode().catch(() => {})
  ]).then(() => { measure(); arrive(); });
})();
