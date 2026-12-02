// js/sections/nri.js  owner: WS-C
// NRI desk: ARIA tabs with the shared indicator, count-ups (automatic, data-count), rise-in of figures, globe and
// offices, and the globe's star spin paused while off-screen. The HTML is the finished state.
import { qs, qsa, on } from '../core/dom.js';
import { indicator } from '../core/ui.js';

export default function init(root, { motion }) {
  if (!root) return;

  const tabsRoot = qs('.tabs', root);
  if (tabsRoot) {
    const list = qs('[role="tablist"]', tabsRoot);
    const tabs = qsa('[role="tab"]', tabsRoot);
    const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));

    const select = (tab, focus) => {
      for (const t of tabs) {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.tabIndex = active ? 0 : -1;
        const panel = panelOf(t);
        if (panel) panel.hidden = !active;
      }
      if (focus) tab.focus();
      if (motion.enabled && tabsRoot.hasAttribute('data-switched')) {
        const chips = qsa('.chip', panelOf(tab));
        motion.gsap.fromTo(chips, { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out', stagger: 0.02, clearProps: 'opacity,visibility,transform' });
      }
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

    // Initial state: one selected tab, the other panel hidden (the markup shows both without JS).
    select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false);
    indicator(list, { items: '[role="tab"]' });
    // The pill carries the v1 hook as well.
    qs(':scope > .indicator', list)?.classList.add('tabs__indicator');
  }

  // The star spin and the pulse run only while the globe is on screen.
  const globe = qs('.globe', root);
  if (globe && 'IntersectionObserver' in window) {
    globe.dataset.paused = '';
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete globe.dataset.paused; else globe.dataset.paused = '';
    });
    io.observe(globe);
  }

  motion.media(() => {
    const targets = [qs('.nri__stats', root), globe, qs('.nri__offices', root)].filter(Boolean);
    const triggers = motion.rise(targets);
    return () => (triggers || []).forEach((t) => t.kill?.());
  });
}
