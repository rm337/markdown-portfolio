(() => {
  'use strict';

  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const feature = document.querySelector('.feature-visual');
  const cards = [...document.querySelectorAll('.work-card')];
  const reveals = [...document.querySelectorAll('[data-reveal]')];
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');
  let frameRequested = false;
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight * .2;

  function revealSections() {
    if (motionPreference.matches || !('IntersectionObserver' in window)) {
      reveals.forEach((element) => element.classList.add('is-visible'));
      return;
    }

    root.classList.add('reveal-ready');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: .12, rootMargin: '0px 0px -7% 0px' });
    reveals.forEach((element) => observer.observe(element));
  }

  function updateScene() {
    frameRequested = false;
    const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / scrollRange));
    root.style.setProperty('--page-progress', progress.toFixed(4));

    if (motionPreference.matches) return;
    const normalizedX = Math.min(1, Math.max(0, pointerX / Math.max(1, window.innerWidth)));
    const normalizedY = Math.min(1, Math.max(0, pointerY / Math.max(1, window.innerHeight)));
    root.style.setProperty('--light-x', (normalizedX * 100).toFixed(2));
    root.style.setProperty('--light-y', (normalizedY * 100).toFixed(2));

    if (hero) {
      root.style.setProperty('--hero-x', `${((normalizedX - .5) * -14).toFixed(2)}px`);
      root.style.setProperty('--hero-y', `${((normalizedY - .5) * -9 + Math.min(window.scrollY, 500) * .035).toFixed(2)}px`);
    }

    if (feature) {
      const bounds = feature.getBoundingClientRect();
      const centerOffset = (bounds.top + bounds.height / 2 - window.innerHeight / 2) / Math.max(1, window.innerHeight);
      const shift = Math.max(-18, Math.min(18, centerOffset * -22));
      const scale = 1.018 - Math.min(.018, Math.abs(centerOffset) * .012);
      feature.style.setProperty('--feature-shift', `${shift.toFixed(2)}px`);
      feature.style.setProperty('--feature-scale', scale.toFixed(4));
    }
  }

  function requestSceneUpdate() {
    if (frameRequested) return;
    frameRequested = true;
    requestAnimationFrame(updateScene);
  }

  function addCardDepth(card) {
    card.addEventListener('pointermove', (event) => {
      if (motionPreference.matches || !finePointer.matches) return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / Math.max(1, bounds.width);
      const y = (event.clientY - bounds.top) / Math.max(1, bounds.height);
      card.style.setProperty('--card-rx', `${((.5 - y) * 4.5).toFixed(2)}deg`);
      card.style.setProperty('--card-ry', `${((x - .5) * 5.5).toFixed(2)}deg`);
      card.style.setProperty('--card-shadow', `${((.5 - x) * 18).toFixed(1)}px ${20 + y * 18}px 72px rgba(0,0,0,.34)`);
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--card-rx');
      card.style.removeProperty('--card-ry');
      card.style.removeProperty('--card-shadow');
    }, { passive: true });
  }

  window.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    requestSceneUpdate();
  }, { passive: true });
  window.addEventListener('scroll', requestSceneUpdate, { passive: true });
  window.addEventListener('resize', requestSceneUpdate, { passive: true });
  motionPreference.addEventListener?.('change', requestSceneUpdate);
  cards.forEach(addCardDepth);
  revealSections();
  requestSceneUpdate();
})();
