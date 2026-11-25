/* A single native scroll position drives both directions of the story. */
(() => {
  const story = document.querySelector('.scroll-story');
  const stage = story?.querySelector('.story-stage');
  if (!stage) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const intro = stage.querySelector('.cover-copy');
  const companions = stage.querySelector('.companions');
  const names = stage.querySelector('.name-reveal');
  const butterfly = stage.querySelector('.flight');
  const floralEdge = document.querySelector('.stationery-edges');
  const details = document.getElementById('invitation-details');

  let origin = 0;
  let travel = 1;
  let width = 0;
  let height = 0;
  let frame = 0;
  let playback = 0;
  let lastDistance = -1;
  let flowerWidth = 0;
  let landingStart = null;
  let perched = false;

  function ease(start, end, progress) {
    const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }

  function paint() {
    frame = 0;
    if (motion.matches) return;
    const distance = Math.max(0, Math.min(travel + height * 1.55, window.scrollY - origin));
    if (distance === lastDistance && landingStart === null) return;
    lastDistance = distance;
    const p = Math.min(1, distance / travel);
    const crossing = Math.max(0, (distance - travel) / height);
    const glide = ease(0, .97, crossing);
    const awaken = ease(.035, .14, p);
    const opening = ease(.13, .43, p);
    const flight = ease(.16, .77, p);
    const bank = Math.sin(Math.PI * flight);
    const beat = Math.sin(Math.PI * 12 * flight) ** 2;
    const glideBeat = Math.sin(Math.PI * 9 * glide) ** 2;
    const glideBank = Math.sin(Math.PI * glide);
    const fold = .12 * (1 - awaken) + .48 * Math.sin(Math.PI * awaken) + .97 * beat * bank + .28 * flight + .82 * glideBeat * glideBank;
    const showFlowers = ease(.46, .75, p);
    const showNames = ease(.49, .80, p);
    const style = stage.style;

    style.setProperty('--intro', 1 - ease(.07, .21, p));
    style.setProperty('--paper-opacity', 1 - ease(.13, .43, p));
    style.setProperty('--left-door', (-33 * opening) + '%');
    style.setProperty('--right-door', (33 * opening) + '%');
    style.setProperty('--door-angle', (78 * opening) + 'deg');
    style.setProperty('--light-strength', ease(.012, .072, p) * (1 - ease(.20, .40, p)));
    style.setProperty('--light-width', (2 + width * .56 * ease(.105, .35, p)) + 'px');

    // Project the printed ivory twig onto its portrait or landscape composition.
    const twigX = width <= height ? width * .842 : width - height * (1528 / 2160) * .158;
    const twigY = height * .15;
    const firstX = width * .5 + (twigX - width * .5) * flight - width * .04 * Math.sin(2 * Math.PI * flight);
    const firstY = height * .497 + (twigY - height * .497) * flight - height * .07 * bank;
    // The lavender corner moves up with the invitation, then pins at viewport top.
    const bloom = ease(.18, .95, crossing);
    const sideOffset = -18 * (1 - bloom);
    floralEdge.style.setProperty('--petal-inset', sideOffset + 'px');
    floralEdge.style.setProperty('--bloom-opacity', .64 + .36 * bloom);
    // The tip and the perched butterfly rotate about the same stem attachment.
    const now = performance.now();
    if (crossing >= .97 && !perched) {
      perched = true;
      if (crossing < 1.53) landingStart = now;
    } else if (crossing < .89) {
      perched = false;
      landingStart = null;
    }
    const settle = landingStart === null ? 1 : Math.min(1, (now - landingStart) / 840);
    const bend = 13 * Math.sin(2.65 * Math.PI * settle) * Math.exp(-3.2 * settle) * (1 - settle) * ease(.89, .97, crossing);
    floralEdge.style.setProperty('--sprig-angle', bend + 'deg');
    const angle = bend * Math.PI / 180;
    const flowerX = sideOffset + flowerWidth * (.36 + .38 * Math.cos(angle) + .192 * Math.sin(angle));
    const flowerY = Math.max(0, 1 - crossing) * height + flowerWidth * (.322 + .38 * Math.sin(angle) - .192 * Math.cos(angle));
    const x = firstX + (flowerX - firstX) * glide;
    const y = firstY + (flowerY - firstY) * glide + height * .095 * glideBank;
    const wings = butterfly.style;
    wings.setProperty('--flight-x', x + 'px');
    wings.setProperty('--flight-y', y + 'px');
    wings.setProperty('--size', 1 - .70 * flight + .07 * glideBank - .06 * glide);
    wings.setProperty('--bank', (25 * bank + 9 * flight - 56 * glideBank - 23 * glide) + 'deg');
    wings.setProperty('--left-wing', Math.cos(.93 * fold));
    wings.setProperty('--right-wing', Math.cos(fold));
    wings.setProperty('--wing-shear', (5 * Math.sin(fold)) + 'deg');
    wings.opacity = 1 - ease(1.08, 1.53, crossing);
    butterfly.hidden = crossing >= 1.53;
    companions.style.setProperty('--right-wing', Math.cos(fold));
    companions.style.setProperty('--left-wing', Math.cos(.93 * fold));
    style.setProperty('--drift-x', .085 * width * flight + 'px');
    style.setProperty('--drift-y', -.13 * height * flight + 'px');
    companions.style.opacity = ease(.23, .34, p) * (1 - ease(.51, .64, p));
    style.setProperty('--garden-color', .82 + .40 * showFlowers);
    names.style.opacity = showNames;
    style.setProperty('--name-size', .90 + .10 * showNames);
    style.setProperty('--name-y', (1 - showNames) * .035 * height + 'px');
    intro.inert = p >= .16;
    if (settle < 1) frame = requestAnimationFrame(paint);
    else landingStart = null;
  }

  function measure() {
    document.documentElement.classList.toggle('story-motion', !motion.matches);
    if (motion.matches) {
      stopPlayback();
      cancelAnimationFrame(frame);
      frame = 0;
      landingStart = null;
      perched = false;
      butterfly.classList.remove('in-flight');
      stage.insertBefore(butterfly, companions);
      butterfly.hidden = false;
      butterfly.removeAttribute('style');
      floralEdge.removeAttribute('style');
      stage.removeAttribute('style');
      for (const el of [companions, names]) el.removeAttribute('style');
      intro.inert = false;
      return;
    }
    // Keep the same butterfly above both sections as their stacking order changes.
    if (butterfly.parentNode === stage) {
      story.parentNode.insertBefore(butterfly, details);
      butterfly.classList.add('in-flight');
    }
    const bounds = story.getBoundingClientRect();
    origin = bounds.top + window.scrollY;
    width = stage.clientWidth;
    height = stage.clientHeight;
    travel = Math.max(1, bounds.height - height);
    flowerWidth = floralEdge.querySelector('.flower-anchor').offsetWidth;
    lastDistance = -1;
    paint();
  }

  function onScroll() {
    if (document.documentElement.classList.contains('story-motion') === motion.matches) {
      measure();
      return;
    }
    if (!frame && !motion.matches) frame = requestAnimationFrame(paint);
  }

  // Tapping the cue plays the same scroll sequence. Any manual input takes over.
  function stopPlayback() {
    cancelAnimationFrame(playback);
    playback = 0;
  }

  intro.querySelector('.open-cue').addEventListener('click', event => {
    if (motion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    stopPlayback();
    const start = performance.now();
    const from = window.scrollY;
    function advance(now) {
      const t = Math.min(1, (now - start) / 8000);
      const destination = origin + travel + height;
      window.scrollTo(0, from + (destination - from) * ease(0, 1, t));
      if (t < 1) {
        playback = requestAnimationFrame(advance);
      } else {
        playback = 0;
        paint();
        details.focus({ preventScroll: true });
      }
    }
    playback = requestAnimationFrame(advance);
  });
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(type, stopPlayback, { passive: true });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('pageshow', measure);
  motion.addEventListener('change', measure);
  measure();
})();
