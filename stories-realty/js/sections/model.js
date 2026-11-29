// js/sections/model.js  owner: Dev B
// Desktop with motion: scroll progress through the sticky track drives the active stage.
// Everywhere else the HTML default stands (data-active-stage="all", every stage "done").
import { qs, qsa } from '../core/dom.js';

const STAGES = 7;

export default function init(root, { motion }) {
  if (!root) return;
  const track = qs('.model__track', root);
  const frame = qs('.model__frame', root);
  const floors = qsa('.tower__floor', root);
  const stages = qsa('.model__stage', root);
  if (!track || !frame || !motion.ScrollTrigger) return;

  const setStage = (n) => {
    root.dataset.activeStage = String(n);
    const mark = (el) => {
      const i = Number(el.dataset.stage);
      el.dataset.state = i < n ? 'done' : i === n ? 'active' : 'todo';
    };
    floors.forEach(mark);
    stages.forEach(mark);
  };
  const reset = () => {
    root.dataset.activeStage = 'all';
    [...floors, ...stages].forEach((el) => { el.dataset.state = 'done'; });
  };

  motion.media('(min-width: 64rem)', () => {
    const top = () => parseFloat(getComputedStyle(frame).top) || 0;
    let current = 0;
    const update = (progress) => {
      const n = Math.min(STAGES, Math.max(1, Math.floor(progress * STAGES) + 1));
      if (n !== current) { current = n; setStage(n); }
    };
    const trigger = motion.ScrollTrigger.create({
      trigger: track,
      start: () => `top top+=${top()}`,
      end: 'bottom bottom',
      invalidateOnRefresh: true,
      onUpdate: (self) => update(self.progress),
    });
    update(trigger.progress);
    return () => { trigger.kill(); reset(); };
  });
}
