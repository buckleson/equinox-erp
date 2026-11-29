// js/sections/hero.js  owner: WS-B
// Hero entrance (once), the stories:hero-entered event, the scroll-out drift and the magnetic primary button.
// V2-PLAN § 7.1. The authored HTML is the end state: without JS or with reduced motion nothing here runs.
import { qs } from '../core/dom.js';

export default function init(root, { env, motion }) {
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
  else motion.media(() => entrance(root, env, motion, finish));

  magnetic(root, motion);
}

function entrance(root, env, motion, finish) {
  const { gsap, SplitText } = motion;
  const title = qs('.hero__title', root);
  const lead = qs('.hero__lead', root);
  const actions = qs('.hero__actions', root);
  const stage = qs('.hero__stage', root);
  const figure = qs('.hero__figure', root);
  const card1 = qs('.hero__panel', root);
  const card2 = qs('.hero__stat', root);
  const stat = qs('.hero__stat .figure', root);
  let split;
  let started = false;
  let tl;
  let dead = false;

  const run = () => {
    if (started || dead) return;
    started = true;
    split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    const radius = getComputedStyle(stage).getPropertyValue('--r').trim() || '0px';
    const clip = (box) => `inset(${box} round ${radius})`;
    const from = env.mob() ? clip('0% 0% 14% 0%') : clip('10% 10% 10% 10%');
    const held = [title, lead, actions, stage, card1, card2].filter(Boolean);
    // The head script holds every [data-enter] at opacity 0; take over with explicit end states.
    gsap.set(held, { autoAlpha: 1 });

    tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete() {
        split.revert();
        gsap.set([...held, figure, ...actions.children], { clearProps: 'all' });
        finish();
      },
    });
    tl.from(split.lines, { yPercent: 100, duration: 0.8, ease: 'expo.out', stagger: 0.08 }, 0)
      .fromTo(stage, { clipPath: from }, { clipPath: clip('0% 0% 0% 0%'), duration: 1, ease: 'expo.out' }, 0.15)
      .fromTo(figure, { scale: 1.08, y: 24, transformOrigin: '50% 100%' }, { scale: 1, y: 0, duration: 1.2, ease: 'expo.out' }, 0.15)
      .fromTo(lead, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6 }, 0.35)
      .fromTo(actions.children, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.06 }, 0.41)
      .fromTo(card1, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'expo.out' }, 0.7)
      .fromTo(card2, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: 'expo.out' }, 0.8);
    if (stat) tl.call(() => motion.countUp(stat, { duration: 1 }), null, 0.9);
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

// After the entrance: as the hero leaves, the figure eases up (scale 1 to 1.05) and the cards drift (card 1 up 40 px,
// card 2 up 24 px). Phones use 0.6 of those amounts. Card 1 stays put while liquid glass is on: its refraction is a still.
function scrollOut(root, env, motion) {
  if (!motion.enabled || !motion.ScrollTrigger) return;
  const html = document.documentElement;
  motion.media(() => {
    const { gsap } = motion;
    const k = env.mob() ? 0.6 : 1;
    const figure = qs('.hero__figure', root);
    const card1 = qs('.hero__panel', root);
    const card2 = qs('.hero__stat', root);
    const trigger = { trigger: root, start: 'top top', end: 'bottom top', scrub: true };
    const tl = gsap.timeline({ scrollTrigger: trigger, defaults: { ease: 'none' } });
    if (figure) tl.fromTo(figure, { scale: 1, transformOrigin: '50% 100%' }, { scale: 1 + 0.05 * k }, 0);
    if (card2) tl.fromTo(card2, { y: 0 }, { y: -24 * k }, 0);
    const st = motion.ScrollTrigger.create({
      ...trigger,
      scrub: undefined,
      onUpdate(self) {
        if (!card1) return;
        const state = html.dataset.liquidState;
        if (state === 'on' || state === 'pending') return;
        gsap.set(card1, { y: -40 * k * self.progress });
      },
    });
    return () => {
      st.kill();
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set([figure, card1, card2].filter(Boolean), { clearProps: 'transform' });
    };
  });
}

// The primary button leans toward a close fine pointer, never more than 6px, and presses to 0.97 (GSAP owns its
// transform here, so the CSS :active scale cannot apply).
function magnetic(root, motion) {
  const btn = qs('.btn--magnetic', root);
  if (!btn || !motion.gsap) return;
  motion.media('(min-width: 64rem) and (hover: hover) and (pointer: fine)', () => {
    const { gsap } = motion;
    const MAX = 6;
    const REACH = 80;
    const x = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power3.out' });
    const y = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power3.out' });
    let frame = 0;
    let px = 0;
    let py = 0;
    const update = () => {
      frame = 0;
      const r = btn.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height / 2);
      const near = px > r.left - REACH && px < r.right + REACH && py > r.top - REACH && py < r.bottom + REACH;
      let tx = 0;
      let ty = 0;
      if (near) {
        tx = dx * 0.12;
        ty = dy * 0.2;
        const len = Math.hypot(tx, ty);
        if (len > MAX) { tx *= MAX / len; ty *= MAX / len; }
      }
      x(tx);
      y(ty);
    };
    const move = (e) => {
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const leave = () => { x(0); y(0); };
    const down = () => gsap.to(btn, { scale: 0.97, duration: 0.09, ease: 'power3.out', overwrite: 'auto' });
    const up = () => gsap.to(btn, { scale: 1, duration: 0.15, ease: 'back.out(1.7)', overwrite: 'auto' });
    document.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    return () => {
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      btn.removeEventListener('pointerdown', down);
      btn.removeEventListener('pointerup', up);
      btn.removeEventListener('pointerleave', up);
      cancelAnimationFrame(frame);
      gsap.set(btn, { clearProps: 'transform' });
    };
  });
}
