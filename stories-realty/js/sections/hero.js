// js/sections/hero.js  owner: WS-B
// The navy hero: entrance (once) with the stories:hero-entered event, the mandate figure count, the star and skyline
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

  const hasEntrance = motion.enabled && motion.SplitText && html.classList.contains('enter');
  if (!hasEntrance) finish();
  else motion.media(() => entrance(root, motion, finish));

  // The ticker is the band right after the section: it owns its loop, pause reasons and toggle.
  const ticker = root.nextElementSibling;
  if (ui && ticker && ticker.matches('.ticker')) ui.marquee(qs('[data-marquee]', ticker));
}

function entrance(root, motion, finish) {
  const { gsap, SplitText } = motion;
  const tagline = qs('.hero__tagline', root);
  const title = qs('.hero__title', root);
  const lead = qs('.hero__lead', root);
  const actions = qs('.hero__actions', root);
  const card = qs('.hero__card', root);
  const stat = qs('.hero__stat-num', root);
  const stages = qs('.hero__stages', root);
  let split;
  let started = false;
  let tl;
  let dead = false;

  const run = () => {
    if (started || dead) return;
    started = true;
    split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    const held = [tagline, title, lead, actions, card, stages].filter(Boolean);
    // The head script holds every [data-enter] at opacity 0; take over with explicit end states.
    gsap.set(held, { autoAlpha: 1 });

    tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete() {
        split.revert();
        gsap.set([...held, ...actions.children, ...(stages ? stages.children : [])], { clearProps: 'all' });
        finish();
      },
    });
    tl.fromTo(tagline, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6 }, 0)
      .from(split.lines, { yPercent: 100, duration: 0.8, ease: 'expo.out', stagger: 0.08 }, 0.1)
      .fromTo(lead, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6 }, 0.4)
      .fromTo(actions.children, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08 }, 0.5)
      .fromTo(card, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: 'expo.out' }, 0.6);
    if (stages) tl.fromTo(stages.children, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.06 }, 0.8);
    if (stat) tl.call(() => motion.countUp(stat, { duration: 1.1 }), null, 0.8);
  };

  // Fonts are preloaded; wait briefly so the line split uses final metrics, never longer.
  const wait = document.fonts && document.fonts.status !== 'loaded' ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 120))]) : Promise.resolve();
  wait.then(run);

  return () => {
    dead = true;
    if (tl) tl.kill();
    if (split) split.revert();
    finish();
  };
}

// After the entrance, as the hero leaves: the star sinks 14 % of its height and the skyline settles 20 % of its own
// (phones 0.6 of that). Decoration only, never text.
function scrollOut(root, env, motion) {
  if (!motion.enabled || !motion.ScrollTrigger) return;
  motion.media(() => {
    const { gsap } = motion;
    const k = env.mob() ? 0.6 : 1;
    const star = qs('.hero__star', root);
    const sky = qs('.hero__sky', root);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true },
      defaults: { ease: 'none' },
    });
    if (star) tl.fromTo(star, { yPercent: 0 }, { yPercent: 14 * k }, 0);
    if (sky) tl.fromTo(sky, { yPercent: 0 }, { yPercent: 20 * k }, 0);
    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set([star, sky].filter(Boolean), { clearProps: 'transform' });
    };
  });
}
