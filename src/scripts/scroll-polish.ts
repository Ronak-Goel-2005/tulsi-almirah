const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const root = document.documentElement;

// Content stays visible even if observers or animations are unavailable.
if (motion.matches && 'IntersectionObserver' in window && root.dataset.leafMotion !== 'paused') {
  const animations = new Map<HTMLElement, Animation>();
  const observer = new IntersectionObserver(entries => {
    const entering = entries.filter(entry => entry.isIntersecting);
    for (const [index, entry] of entering.entries()) {
      const element = entry.target as HTMLElement;
      observer.unobserve(element);
      if (document.hidden || !motion.matches || root.dataset.leafMotion === 'paused' ||
          element.matches(':focus-within') || !element.animate) continue;

      const animation = element.animate(
        [
          { opacity: .82, transform: 'translateY(10px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 360, delay: Math.min(index, 4) * 45, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' },
      );
      animations.set(element, animation);
      animation.finished.catch(() => {}).finally(() => animations.delete(element));
    }
  }, { threshold: .1, rootMargin: '0px 0px -5% 0px' });

  document.querySelectorAll<HTMLElement>(
    '.collection-heading, .services-intro, .services-options > .service-option, ' +
    '.category-grid > .category-tile, .catalogue > .product, .pdf-sections > a, ' +
    '.guide-steps > section, .showroom-copy, .showroom-map',
  ).forEach(element => {
    // Reserve the motion for content encountered while scrolling.
    if (element.getBoundingClientRect().top >= innerHeight) observer.observe(element);
  });

  function stopAnimations() {
    animations.forEach(animation => animation.cancel());
    animations.clear();
  }
  motion.addEventListener('change', () => {
    if (!motion.matches) {
      observer.disconnect();
      stopAnimations();
    }
  });
  document.addEventListener('focusin', event => {
    if (!(event.target instanceof Element)) return;
    for (const [element, animation] of animations) {
      if (element.contains(event.target)) animation.cancel();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimations();
  });
  new MutationObserver(() => {
    if (root.dataset.leafMotion === 'paused') {
      observer.disconnect();
      stopAnimations();
    }
  }).observe(root, { attributes: true, attributeFilter: ['data-leaf-motion'] });
}
