(() => {
  'use strict';

  const videos = [...document.querySelectorAll('.hero-ocean-layer')];
  if (videos.length < 2) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeIndex = 0;
  let fading = false;
  let frame = 0;
  let fadeBeforeEnd = 3.8;
  let lastEntryPoint = 0;

  const between = (minimum, maximum) => minimum + Math.random() * Math.max(0, maximum - minimum);

  const usableDuration = (video) => Number.isFinite(video.duration) && video.duration > 1 ? video.duration : 8;

  const chooseEntryPoint = (video) => {
    const duration = usableDuration(video);
    const earliest = Math.min(.45, duration * .08);
    const latest = Math.max(earliest, duration * .48);
    let candidate = between(earliest, latest);
    if (Math.abs(candidate - lastEntryPoint) < duration * .14) {
      candidate = candidate < duration * .28 ? latest : earliest;
    }
    lastEntryPoint = candidate;
    return candidate;
  };

  const prepareMotion = (video) => {
    video.playbackRate = between(.94, 1.035);
    video.style.transform = `scale(${between(1.035, 1.065).toFixed(3)}) translate3d(${between(-.7,.7).toFixed(2)}%,${between(-.45,.45).toFixed(2)}%,0)`;
  };

  const playQuietly = (video) => {
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  };

  const showStill = () => {
    cancelAnimationFrame(frame);
    videos.forEach((video, index) => {
      video.pause();
      video.classList.toggle('is-active', index === 0);
    });
    if (videos[0].readyState >= 1) videos[0].currentTime = Math.min(.3, videos[0].duration || .3);
  };

  const crossfade = () => {
    if (fading || reducedMotion.matches) return;
    fading = true;

    const current = videos[activeIndex];
    const nextIndex = (activeIndex + 1) % videos.length;
    const next = videos[nextIndex];
    const duration = usableDuration(current);
    const dissolveSeconds = Math.min(between(3.2, 4.8), Math.max(1.8, duration * .34));
    videos.forEach((video) => video.style.setProperty('--ocean-dissolve', `${dissolveSeconds.toFixed(2)}s`));
    next.currentTime = chooseEntryPoint(next);
    prepareMotion(next);
    playQuietly(next);

    requestAnimationFrame(() => {
      next.classList.add('is-active');
      current.classList.remove('is-active');
    });

    window.setTimeout(() => {
      current.pause();
      activeIndex = nextIndex;
      fadeBeforeEnd = Math.min(between(3.4, 5.2), Math.max(1.8, usableDuration(next) * between(.24, .36)));
      fading = false;
    }, dissolveSeconds * 1000 + 80);
  };

  const tick = () => {
    const current = videos[activeIndex];
    if (!fading && Number.isFinite(current.duration)) {
      const fadeAt = Math.max(current.duration * .52, current.duration - fadeBeforeEnd);
      if (current.currentTime >= fadeAt) crossfade();
    }
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (reducedMotion.matches) {
      showStill();
      return;
    }
    const current = videos[activeIndex];
    if (current.currentTime < .1 || current.ended) current.currentTime = chooseEntryPoint(current);
    prepareMotion(current);
    fadeBeforeEnd = Math.min(between(3.4, 5.2), Math.max(1.8, usableDuration(current) * between(.24, .36)));
    playQuietly(current);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };

  videos.forEach((video) => {
    video.muted = true;
    video.loop = false;
    video.addEventListener('ended', crossfade);
  });

  videos[0].addEventListener('loadedmetadata', start, { once: true });
  if (videos[0].readyState >= 1) start();

  reducedMotion.addEventListener('change', start);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      videos.forEach((video) => video.pause());
    } else {
      start();
    }
  });
})();
