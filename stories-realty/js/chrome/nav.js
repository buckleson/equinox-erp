// js/chrome/nav.js  owner: WS-B
// Header, dock and More sheet: scroll-spy, the shared indicator (P11), top bar hide on scroll (phones), progress
// hairline (desktop), header state, sheet behaviour (open, close, drag to dismiss).
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { env, motion, ui }) {
  if (!root) return;
  const nav = qs('#primary-nav', root);
  const dock = qs('#dock');
  const sheet = qs('#more-sheet');
  const more = qs('[data-testid="dock-more"]');

  if (ui) {
    // Items are the links; the pill follows aria-current by itself.
    if (nav) ui.indicator(nav, { items: 'a', pop: false });
    if (dock) ui.indicator(dock, { items: 'a, button' });
  }
  // Sub-pages (cases.html, gallery.html) are short: no scroll-spy, the build's aria-current="page" marks the link.
  if (document.documentElement.getAttribute('data-page') === 'home') spy(nav, dock);
  scrolled(root);
  heroBand();
  if (sheet && more) setupSheet(sheet, more, env, motion);
  hideOnScroll(root, motion);
  progress(root, motion);
}

// Sections without a link of their own mark nothing (the aria-current is cleared rather than pointing at a neighbour).
const NAV_ALIAS = {};   // #mandate has no link: no pill is marked while it is in view (I-12)

// Marks the item of the section crossing the middle of the viewport.
function spy(nav, dock) {
  const sections = qsa('main > section[id]');
  const groups = [
    { links: nav ? qsa('.nav__link', nav) : [], alias: NAV_ALIAS },
    { links: dock ? qsa('a.dock__item', dock) : [], alias: {} },
  ].filter((g) => g.links.length);
  if (!sections.length || !groups.length) return;

  const visible = new Set();
  let current = null;

  const paint = () => {
    for (const g of groups) {
      const target = g.alias[current] || current;
      for (const a of g.links) {
        if (target && a.getAttribute('href') === `#${target}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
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
}

// Header .is-scrolled once the hero's top sentinel has left the viewport.
function scrolled(header) {
  const sentinel = qs('.hero__sentinel');
  if (!sentinel || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);
}

// html[data-hero-band="dark"] while the navy hero is under the header: the transparent header, gold logo and light links.
// The sentinel sits one header height above the hero's lower edge, so the header turns light as it reaches the next section.
// Dark when the sentinel is in view or still below it; light once it has scrolled off the top.
function heroBand() {
  const html = document.documentElement;
  const end = qs('.hero__band-end');
  if (!end || !('IntersectionObserver' in window)) { html.removeAttribute('data-hero-band'); return; }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting || e.boundingClientRect.top > 0) html.setAttribute('data-hero-band', 'dark');
    else html.removeAttribute('data-hero-band');
  }).observe(end);
}

// Phones: the top bar leaves on scroll down (after the first screen) and returns on any scroll up. It stays while the
// sheet or the project viewer is open and while focus is inside it. Transform only, so nothing shifts.
function hideOnScroll(header, motion) {
  if (!motion.enabled || !motion.ScrollTrigger) return;
  const html = document.documentElement;
  motion.media('(max-width: 63.99rem)', () => {
    const { gsap, ScrollTrigger } = motion;
    let hidden = false;
    const set = (hide) => {
      if (hide === hidden) return;
      hidden = hide;
      gsap.to(header, { yPercent: hide ? -110 : 0, duration: 0.35, ease: 'power3.out', overwrite: true });
    };
    const pinned = () => html.hasAttribute('data-scroll-lock') || Boolean(document.querySelector('#case-viewer[open]')) || header.matches(':focus-within');
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate(self) {
        if (pinned()) { set(false); return; }
        const after = window.matchMedia('(orientation: landscape) and (max-height: 30rem)').matches ? 80 : window.innerHeight;
        if (self.direction === 1 && self.scroll() > after) set(true);
        else if (self.direction === -1) set(false);
      },
    });
    const off = on(header, 'focusin', () => set(false));
    return () => {
      st.kill();
      off();
      gsap.set(header, { clearProps: 'transform' });
      hidden = false;
    };
  });
  // The sheet announces itself so the bar is never left hidden behind it.
  document.addEventListener('stories:chrome-show', () => {
    if (motion.gsap) motion.gsap.to(header, { yPercent: 0, duration: 0.2, ease: 'power3.out', overwrite: true });
  });
}

// Desktop: the champagne hairline along the pill's lower edge follows the document scroll (scrubbed, linear).
function progress(header, motion) {
  const line = qs('.site-header__progress', header);
  if (!line || !motion.enabled || !motion.ScrollTrigger) return;
  motion.media('(min-width: 64rem)', () => {
    const tween = motion.gsap.fromTo(line, { scaleX: 0 }, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { start: 0, end: 'max', scrub: true },
    });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); motion.gsap.set(line, { clearProps: 'transform' }); };
  });
}

function setupSheet(sheet, more, env, motion) {
  const html = document.documentElement;
  let closeTimer = 0;

  const sync = (isOpen) => {
    more.setAttribute('aria-expanded', String(isOpen));
    html.toggleAttribute('data-scroll-lock', isOpen);
  };

  function open() {
    if (sheet.open || env.desktop()) return;
    clearTimeout(closeTimer);
    document.dispatchEvent(new CustomEvent('stories:chrome-show'));
    sheet.showModal();
    sync(true);
    void sheet.offsetHeight; // commit the closed position so the slide runs
    sheet.classList.add('is-open');
    if (motion.enabled) {
      motion.gsap.fromTo(qsa('.sheet__link', sheet), { y: 12, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out', stagger: 0.03, delay: 0.06, clearProps: 'opacity,visibility,transform',
      });
    }
  }

  function close({ instant = false } = {}) {
    if (!sheet.open) return;
    sheet.classList.remove('is-open');
    sheet.style.transform = ''; // a drag leaves an inline offset: clear it so the slide-out transition runs from there
    sync(false);
    const done = () => {
      clearTimeout(closeTimer);
      if (sheet.open) sheet.close();
      sheet.style.transform = '';
      more.focus({ preventScroll: true });
    };
    if (instant) done();
    else closeTimer = setTimeout(done, 240);
  }

  on(more, 'click', () => (sheet.open ? close() : open()));
  on(qs('.sheet__close', sheet), 'click', () => close());
  on(sheet, 'cancel', (e) => { e.preventDefault(); close(); });
  on(sheet, 'close', () => { sheet.classList.remove('is-open'); sheet.style.transform = ''; sync(false); });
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

  // Drag the handle or title row down to dismiss: follows the finger, closes past 90 px or a quick flick.
  const grab = qs('.sheet__grab', sheet);
  if (grab && !env.reducedMotion) {
    let startY = 0;
    let dy = 0;
    let t0 = 0;
    let live = false;
    on(grab, 'pointerdown', (e) => {
      if (e.button || (e.target.closest && e.target.closest('button'))) return;
      live = true;
      startY = e.clientY;
      dy = 0;
      t0 = e.timeStamp;
      grab.setPointerCapture?.(e.pointerId);
      sheet.classList.add('is-dragging');
    });
    on(grab, 'pointermove', (e) => {
      if (!live) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    const release = (e) => {
      if (!live) return;
      live = false;
      sheet.classList.remove('is-dragging');
      const fast = dy / Math.max(1, e.timeStamp - t0) > 0.6;
      if (dy > 90 || (fast && dy > 24)) { close(); } else sheet.style.transform = '';
    };
    on(grab, 'pointerup', release);
    on(grab, 'pointercancel', release);
  }

  const mq = window.matchMedia(env.mq.desktop);
  mq.addEventListener('change', (e) => { if (e.matches) close({ instant: true }); });
}
