// js/sections/hero.js  owner: WS-B
// The navy hero: the CSS entrance's end event (stories:hero-entered), the mandate figure count, the star and skyline
// drift as the hero leaves, and the gold stats ticker that follows the section (ui.marquee).
// The authored HTML is the end state: without JS or with reduced motion nothing here hides or moves anything.
// The skyline draw is CSS; the star is static (no spin) (css/sections/hero.css); this file only adds the scroll-out parallax.
import { qs } from '../core/dom.js';

export default function init(root, { env, motion, ui }) {
  if (!root) return;
  const html = document.documentElement;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    html.classList.remove('enter');
    html.dataset.hero = 'entered';
    document.dispatchEvent(new CustomEvent('stories:hero-entered'));
    scrollOut(root, env, motion);
  };

  // The entrance is CSS only (hero.css, html.enter): the text paints at once, so nothing here hides or waits.
  // The count starts with it; the event fires when the last rise animation has finished (or at once without one).
  const stat = qs('.hero__stat-num', root);
  if (html.classList.contains('enter')) {
    if (stat && motion.enabled) motion.countUp(stat, { duration: 1.1 });
    const anims = root.getAnimations ? root.getAnimations({ subtree: true }).filter((a) => a.animationName === 'hero-rise') : [];
    if (anims.length) {
      Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(finish);
      setTimeout(finish, 1500);
    } else finish();
  } else finish();

  paintStar(qs('.hero__star-img', root));
  const sky = qs('.hero__sky', root);
  if (sky && window.IntersectionObserver) new IntersectionObserver(([e]) => root.toggleAttribute('data-off', !e.isIntersecting)).observe(sky);

  // The ticker is the band right after the section: it owns its loop, pause reasons and toggle.
  const ticker = root.nextElementSibling;
  if (ui && ticker && ticker.matches('.ticker')) ui.marquee(qs('[data-marquee]', ticker), { media: '(min-width: 48rem)' }); // phones: static 2x4 grid, no loop (V4-PERF-02)
}

// The star watermark is repainted on a canvas once its image has loaded (see hero.css): same pixels, but never the LCP element.
function paintStar(img) {
  if (!img) return;
  const show = () => { img.style.visibility = 'visible'; };
  const draw = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.className = 'hero__star-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.getContext('2d').drawImage(img, 0, 0);
      img.parentElement.appendChild(canvas);
      img.style.display = 'none';
    } catch { show(); }
  };
  if (img.complete && img.naturalWidth) draw();
  else { img.addEventListener('load', draw, { once: true }); img.addEventListener('error', show, { once: true }); }
}

// After the entrance, as the hero leaves: the star sinks 14 % of its height and the skyline settles 20 % of its own
// (not on phones). Decoration only, never text.
function scrollOut(root, env, motion) {
  if (!motion.enabled || !motion.ScrollTrigger) return;
  // Phones: no scrub at all (decoration only, and every scrub costs style work while scrolling).
  motion.media('(min-width: 48rem)', () => {
    const { gsap } = motion;
    const star = qs('.hero__star', root);
    const sky = qs('.hero__sky', root);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true },
      defaults: { ease: 'none' },
    });
    if (star) tl.to(star, { yPercent: 14 }, 0);
    if (sky) tl.to(sky, { yPercent: 20 }, 0);
    return () => gsap.set([star, sky].filter(Boolean), { clearProps: 'transform' });
  });
}
