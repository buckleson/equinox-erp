// js/sections/nri.js  owner: WS-C
// NRI desk (V2-PLAN 7.11): ARIA tabs with the shared indicator, the offices rail, and the corridor drawing in
// (DrawSVG arcs, node pops with their glass plates, the method bar). The HTML is the finished state.
import { qs, qsa, on } from '../core/dom.js';
import { indicator, rail } from '../core/ui.js';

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

  const offices = qs('.nri__offices', root);
  if (offices) rail(offices);

  const svg = qs('.corridor', root);
  if (svg) {
    motion.media(() => {
      const { gsap, DrawSVGPlugin } = motion;
      const arcs = qsa('.corridor__arc', svg);
      const nodes = qsa('.corridor__node', svg);
      const plates = qsa('.corridor__plate', root);
      const tagFor = (country) => qs(`.corridor__plate[data-for="${country}"] .corridor__tag`, root);
      const tags = nodes.map((n) => tagFor(n.dataset.country));
      const hubTag = qs('.corridor__plate--hub .corridor__tag', root);
      const segs = qsa('.method__seg', root);

      if (DrawSVGPlugin) gsap.set(arcs, { drawSVG: '0% 0%' });
      gsap.set(nodes, { scale: 0.6, autoAlpha: 0 });
      gsap.set([...tags, hubTag].filter(Boolean), { autoAlpha: 0, scale: 0.85 });
      gsap.set(segs, { scaleX: 0 });

      const stops = [];
      stops.push(motion.inView(svg, () => {
        const tl = gsap.timeline({ onComplete: () => gsap.set([...arcs, ...nodes, ...tags, hubTag].filter(Boolean), { clearProps: 'strokeDasharray,strokeDashoffset,transform,opacity,visibility' }) });
        if (DrawSVGPlugin) tl.to(arcs, { drawSVG: '0% 100%', duration: 1.2, ease: 'power2.inOut', stagger: 0.1 }, 0);
        if (hubTag) tl.to(hubTag, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(1.7)' }, 0);
        nodes.forEach((node, i) => {
          const at = (DrawSVGPlugin ? 1.0 : 0.1) + i * 0.1;
          tl.to(node, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(1.7)' }, at);
          if (tags[i]) tl.to(tags[i], { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(1.7)' }, at + 0.05);
        });
      }, { rootMargin: '0px 0px -15% 0px' }));
      const bar = qs('.method__bar', root);
      if (bar) stops.push(motion.inView(bar, () => {
        gsap.to(segs, { scaleX: 1, duration: 0.5, ease: 'power3.out', stagger: 0.12, clearProps: 'transform' });
      }, { rootMargin: '0px 0px -10% 0px' }));
      void plates;
      return () => stops.forEach((stop) => stop());
    });
  }
}
