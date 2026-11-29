// js/sections/nri.js  owner: Dev C
// ARIA tabs (India / International) with a sliding indicator, plus the corridor arcs drawing in view.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;

  const tabsRoot = qs('.tabs', root);
  if (tabsRoot) {
    const list = qs('[role="tablist"]', tabsRoot);
    const tabs = qsa('[role="tab"]', tabsRoot);
    const indicator = qs('.tabs__indicator', tabsRoot);
    const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));

    const place = () => {
      const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
      if (!active || !indicator || !list.offsetWidth) return;
      tabsRoot.style.setProperty('--tx', `${active.offsetLeft}px`);
      tabsRoot.style.setProperty('--sx', String(active.offsetWidth));
    };

    const select = (tab, focus) => {
      for (const t of tabs) {
        const on_ = t === tab;
        t.setAttribute('aria-selected', String(on_));
        t.tabIndex = on_ ? 0 : -1;
        const panel = panelOf(t);
        if (panel) panel.hidden = !on_;
      }
      if (focus) tab.focus();
      place();
    };

    for (const tab of tabs) on(tab, 'click', () => { tabsRoot.dataset.switched = ''; select(tab, false); });
    on(list, 'keydown', (event) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let next = -1;
      if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      event.preventDefault();
      tabsRoot.dataset.switched = '';
      select(tabs[next], true);
    });

    // Initial state: one selected tab, other panel hidden (the markup shows both without JS).
    select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false);
    if ('ResizeObserver' in window) new ResizeObserver(place).observe(list);
    document.fonts?.ready.then(place);
    requestAnimationFrame(() => { place(); tabsRoot.dataset.ready = ''; });
  }

  const svg = qs('.corridor', root);
  if (svg) {
    motion.media(() => {
      const tl = motion.gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 80%', once: true } });
      tl.from(qsa('.corridor__arc', svg), { strokeDashoffset: 1, duration: 0.9, ease: 'power2.inOut', stagger: 0.1 }, 0)
        .from(qsa('.corridor__node', svg), { autoAlpha: 0, duration: 0.4, ease: 'power2.out', stagger: 0.1 }, 0.5);
      return () => tl.revert();
    });
  }
}
