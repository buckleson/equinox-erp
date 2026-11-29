// js/chrome/nav.js  owner: Dev A
// Header, dock and More sheet: scroll-spy, header state, sheet behaviour.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { env }) {
  if (!root) return;
  const nav = qs('#primary-nav', root);
  const dock = qs('#dock');
  const sheet = qs('#more-sheet');
  const more = qs('[data-testid="dock-more"]');

  spy(nav, dock);
  scrolled(root);
  if (sheet && more) setupSheet(sheet, more, env);
}

// Marks the item of the section crossing the middle of the viewport, moves the indicator under it.
function spy(nav, dock) {
  const sections = qsa('main > section[id]');
  const groups = [
    { box: nav, links: nav ? qsa('.nav__link', nav) : [], ind: nav && qs('.nav__indicator', nav), place: placeNav },
    { box: dock, links: dock ? qsa('a.dock__item', dock) : [], ind: dock && qs('.dock__indicator', dock), place: placeDock },
  ].filter((g) => g.box && g.links.length);
  if (!sections.length || !groups.length) return;

  const visible = new Set();
  let current = null;
  const placed = new WeakSet();

  const paint = () => {
    for (const g of groups) {
      let hit = null;
      for (const a of g.links) {
        const isCur = current && a.getAttribute('href') === `#${current}`;
        if (isCur) { a.setAttribute('aria-current', 'true'); hit = a; } else a.removeAttribute('aria-current');
      }
      if (hit) {
        if (!placed.has(g.ind)) {
          g.ind.style.transition = 'none';
          g.place(g, hit);
          void g.ind.offsetWidth;
          g.ind.style.transition = '';
          placed.add(g.ind);
        } else g.place(g, hit);
        g.box.dataset.active = '';
      } else delete g.box.dataset.active;
    }
  };

  const update = () => {
    const next = sections.find((s) => visible.has(s.id));
    const id = next ? next.id : null;
    if (id !== current) { current = id; paint(); }
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id));
      update();
    }, { rootMargin: '-45% 0px -54% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  // Keep the indicator on its item when layout changes (resize, font load).
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      for (const g of groups) {
        const hit = g.links.find((a) => a.hasAttribute('aria-current'));
        if (hit) g.place(g, hit);
      }
    });
    groups.forEach((g) => ro.observe(g.box));
  }
}

function placeNav(g, link) {
  const box = g.box.getBoundingClientRect();
  const r = link.getBoundingClientRect();
  if (!r.width) return;
  g.ind.style.setProperty('--x', `${r.left - box.left}px`);
  g.ind.style.setProperty('--s', String(r.width / g.ind.offsetWidth));
}

function placeDock(g, link) {
  const box = g.box.getBoundingClientRect();
  const r = link.getBoundingClientRect();
  if (!r.width) return;
  g.ind.style.setProperty('--x', `${r.left + r.width / 2 - box.left - g.box.clientLeft - g.ind.offsetWidth / 2}px`);
}

// Header .is-scrolled once the hero's top sentinel has left the viewport.
function scrolled(header) {
  const sentinel = qs('.hero__sentinel');
  if (!sentinel || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);
}

function setupSheet(sheet, more, env) {
  const html = document.documentElement;
  let closeTimer = 0;

  const sync = (isOpen) => {
    more.setAttribute('aria-expanded', String(isOpen));
    html.toggleAttribute('data-scroll-lock', isOpen);
  };

  function open() {
    if (sheet.open || env.desktop()) return;
    clearTimeout(closeTimer);
    sheet.showModal();
    sync(true);
    void sheet.offsetHeight; // commit the closed position so the slide runs
    sheet.classList.add('is-open');
  }

  function close({ instant = false } = {}) {
    if (!sheet.open) return;
    sheet.classList.remove('is-open');
    sync(false);
    const done = () => {
      clearTimeout(closeTimer);
      if (sheet.open) sheet.close();
      more.focus({ preventScroll: true });
    };
    if (instant) done();
    else closeTimer = setTimeout(done, 240);
  }

  on(more, 'click', () => (sheet.open ? close() : open()));
  on(qs('.sheet__close', sheet), 'click', () => close());
  on(sheet, 'cancel', (e) => { e.preventDefault(); close(); });
  on(sheet, 'close', () => { sheet.classList.remove('is-open'); sync(false); });
  on(sheet, 'click', (e) => {
    const link = e.target.closest && e.target.closest('a[href]');
    if (link) {
      const href = link.getAttribute('href');
      if (href.startsWith('#') && href.length > 1) {
        e.preventDefault();
        close();
        location.hash = href; // close first, then follow the hash
      } else close();
      return;
    }
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) close();
    }
  });

  const mq = window.matchMedia(env.mq.desktop);
  mq.addEventListener('change', (e) => { if (e.matches) close({ instant: true }); });
}
