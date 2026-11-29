// js/sections/hero.js  owner: Dev A
// Hero entrance (once), the stories:hero-entered event and the magnetic primary button.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const html = document.documentElement;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    html.classList.remove('enter');
    html.dataset.hero = 'entered';
    document.dispatchEvent(new CustomEvent('stories:hero-entered'));
  };

  const hasEntrance = motion.enabled && motion.SplitText && html.classList.contains('enter');
  if (!hasEntrance) finish();
  else motion.media(() => entrance(root, motion, finish));

  magnetic(root, motion);
}

function entrance(root, motion, finish) {
  const { gsap, SplitText } = motion;
  const title = qs('.hero__title', root);
  const lead = qs('.hero__lead', root);
  const actions = qs('.hero__actions', root);
  const panel = qs('.hero__panel', root);
  const visual = qs('.hero__visual', root);
  const floors = qsa('.tower__floor', root);
  const crown = qs('.tower__crown', root);
  const stat = qs('.hero__stat .figure', root);
  let split;
  let started = false;
  let tl;
  let dead = false;

  const run = () => {
    if (started || dead) return;
    started = true;
    split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    // Wrappers were held by html.enter; reveal them, their contents carry the motion.
    gsap.set([title, actions, visual], { autoAlpha: 1 });

    tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete() {
        split.revert();
        gsap.set([title, actions, visual, lead, panel, crown, ...floors, ...actions.children], { clearProps: 'all' });
        finish();
      },
    });
    tl.from(split.lines, { yPercent: 100, duration: 0.7, ease: 'expo.out', stagger: 0.08 }, 0)
      .from(floors, { y: 16, autoAlpha: 0, duration: 0.5, stagger: 0.06 }, 0.1)
      .from([lead, ...actions.children], { y: 12, autoAlpha: 0, duration: 0.52, stagger: 0.06 }, 0.35)
      .from(panel, { y: 12, autoAlpha: 0, duration: 0.5 }, 0.7)
      .from(crown, { scale: 0.9, autoAlpha: 0, duration: 0.4, ease: 'expo.out' }, 0.75);
    if (stat) tl.call(() => motion.countUp(stat, { duration: 1 }), null, 0.7);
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

// The primary button leans toward a close fine pointer, never more than 6px.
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
    document.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frame);
      gsap.set(btn, { clearProps: 'transform' });
    };
  });
}
