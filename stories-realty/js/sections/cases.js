// js/sections/cases.js  owner: WS-C, v3 WS-3
// The project tiles on the home block, cases.html and gallery.html (V2-PLAN 7.9, V3-PLAN 3.4 to 3.6): filters with the shared indicator and a Flip re-layout, tile reveals
// and maquette parallax, and one dialog viewer (Flip-style morph from the tile, keyboard, swipe, focus return).
import { qs, qsa, on } from '../core/dom.js';
import { indicator } from '../core/ui.js';

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

export default function init(root, { env, motion }) {
  if (!root) return;
  const grid = qs('.cases__grid', root);
  const tiles = qsa('.case', root);
  if (!grid || !tiles.length) return;
  const { gsap, Flip, Observer } = motion;
  const buttons = qsa('.filter[data-filter]', root);
  const group = qs('.cases__filters', root);
  const count = qs('.cases__count', root);
  const empty = qs('.cases__empty', root);
  const dlg = qs('#case-viewer', root);
  const anim = () => motion.enabled && Boolean(gsap);

  const isShown = (tile) => !tile.hidden && !tile.classList.contains('is-off');
  const shownTiles = () => tiles.filter(isShown);
  const nameOf = (tile) => qs('.case__open', tile).textContent.trim();

  // ---- Tile visuals: a maquette that loaded replaces the built-in plinth drawing; a missing one is dropped ----
  for (const visual of qsa('.case__visual', grid)) {
    const img = qs('img.case__maquette', visual);
    if (!img) continue;
    const ready = () => visual.setAttribute('data-model', 'ready');
    if (img.complete && img.naturalWidth) ready();
    else {
      on(img, 'load', ready, { once: true });
      on(img, 'error', () => img.remove(), { once: true });
    }
  }

  // =======================================================================================================
  // Filters
  // =======================================================================================================
  if (group) indicator(group, { items: '.filter' });
  let flip = null;

  function updateLead(filter) {
    tiles.forEach((tile) => tile.removeAttribute('data-lead'));
    if (filter === 'all') return;
    // Under 64rem the filtered grid has two columns. Only the one-wide tiles (--cm 1) can leave a cell empty: when
    // their count is odd, the first of them becomes a 2 x 2 lead. Two-wide tiles (Elements, strips) are ignored.
    const narrow = shownTiles().filter((tile) => getComputedStyle(tile).getPropertyValue('--cm').trim() === '1');
    if (narrow.length % 2 === 1) narrow[0].setAttribute('data-lead', '');
  }

  function finishFlip() {
    if (flip) { flip.progress(1); flip = null; }
  }

  // Filter change (V4 audit F1). Phones and touch screens never run Flip: the tiles that no longer match are hidden at once
  // and the ones that appear fade in for 150 ms (the Flip over 19 tiles plus a synchronous ScrollTrigger.refresh() cost
  // 350 to 490 ms at 4x CPU). A fine pointer on a wide screen still gets Flip, but only for the tiles that stay (the
  // leaving ones are hidden at once, the entering ones fade in), so the measured set is the tiles that really move.
  // The ScrollTrigger refresh waits for idle time either way.
  const flipOk = () => anim() && Boolean(Flip) && env.finePointer && !env.mob();

  function apply(filter, animate) {
    finishFlip();
    const play = animate && flipOk();
    const matches = (tile) => filter === 'all' || tile.dataset.category === filter;
    const entering = tiles.filter((tile) => matches(tile) && !isShown(tile));
    const staying = play ? tiles.filter((tile) => matches(tile) && isShown(tile)) : [];
    const state = play && staying.length ? Flip.getState(staying) : null;
    let shown = 0;
    for (const tile of tiles) {
      const match = matches(tile);
      if (match) { shown += 1; tile.hidden = false; }
      tile.classList.toggle('is-off', !match);
      if (!match) tile.hidden = true;
    }
    grid.dataset.filter = filter;
    updateLead(filter);
    if (count) count.textContent = `Showing ${shown} ${shown === 1 ? 'project' : 'projects'}`;
    if (empty) empty.hidden = shown !== 0;

    if (entering.length && animate && anim()) {
      gsap.fromTo(entering, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'power2.out', clearProps: 'opacity' });
    }
    const finish = () => {
      flip = null;
      motion.refresh({ idle: true });
    };
    if (!play || !state) { finish(); return; }

    flip = Flip.from(state, { duration: 0.45, ease: 'power3.inOut', onComplete: finish });
  }

  for (const button of buttons) {
    on(button, 'click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      apply(button.dataset.filter, true);
    });
  }
  if (group) {
    on(group, 'keydown', (event) => {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      let next = -1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % buttons.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      if (next < 0) return;
      event.preventDefault();
      buttons[next].focus();
    });
  }

  // =======================================================================================================
  // Scroll motion: P3 reveals per row, and one scroll trigger for every maquette's parallax (P4, amount 6 / 1.8)
  // =======================================================================================================
  function parallaxAll(amount) {
    const { ScrollTrigger, enabled } = motion;
    if (!enabled || !ScrollTrigger || env.saveData) return () => {};
    const items = tiles.map((tile) => ({ tile, img: qs('.case__maquette', tile) })).filter((item) => item.img);
    const live = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) { if (entry.isIntersecting) live.add(entry.target); else live.delete(entry.target); }
      paint();
    }, { rootMargin: '12% 0px' });
    items.forEach((item) => { item.set = gsap.quickSetter(item.img, 'yPercent'); io.observe(item.tile); });
    function paint() {
      const vh = window.innerHeight;
      for (const item of items) {
        if (!live.has(item.tile)) continue;
        const rect = item.tile.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
        item.set(-amount + 2 * amount * t);
      }
    }
    const st = ScrollTrigger.create({ trigger: grid, start: 'top bottom', end: 'bottom top', onUpdate: paint, onRefresh: paint });
    return () => { st.kill(); io.disconnect(); items.forEach((item) => gsap.set(item.img, { clearProps: 'transform' })); };
  }
  const ctas = qsa('.cases__cta, .page-cta', root);
  motion.media('wide', () => {
    const triggers = [...motion.unmask(tiles), ...motion.rise(ctas, { y: 24 })];
    const off = parallaxAll(6);
    motion.refresh();
    return () => { off(); triggers.forEach((st) => st.kill()); };
  });
  motion.media('mob', () => {
    const triggers = [...motion.unmask(tiles), ...motion.rise(ctas, { y: 16 })];
    const off = parallaxAll(1.8);
    motion.refresh();
    return () => { off(); triggers.forEach((st) => st.kill()); };
  });

  if (!dlg) return;

  // =======================================================================================================
  // Viewer
  // =======================================================================================================
  const stage = qs('.viewer__stage', dlg);
  const slide = qs('.viewer__slide', dlg);
  const frame = qs('.viewer__frame', dlg);
  const info = qs('.viewer__info', dlg);
  const text = qs('.viewer__text', dlg);
  const bar = qs('.viewer__bar', dlg);
  const closeBtn = qs('.viewer__close', dlg);
  const title = qs('#viewer-title', dlg);
  const status = qs('.viewer__status', dlg);
  const outcome = qs('.viewer__outcome', dlg);
  const facts = qs('.viewer__facts', dlg);
  const counter = qs('.viewer__count', dlg);
  const caseLink = qs('.viewer__case-link', dlg);
  const isGallery = document.documentElement.dataset.page === 'gallery';
  const prevBtn = qs('[data-testid="viewer-prev"]', dlg);
  const nextBtn = qs('[data-testid="viewer-next"]', dlg);
  const maquette = qs('.viewer__maquette', dlg);
  const photo = qs('.viewer__photo', dlg);
  const word = qs('.viewer__word', dlg);
  const html = document.documentElement;

  let list = [];
  let index = 0;
  let opener = null;
  let closing = false;
  let navTl = null;
  let flight = null;

  const stageWidth = () => stage.getBoundingClientRect().width;

  function render(i) {
    const tile = list[i];
    index = i;
    const mesh = tile.dataset.mesh;
    const type = tile.dataset.type;
    slide.dataset.mesh = mesh;
    slide.dataset.type = type;
    slide.removeAttribute('data-model');
    slide.removeAttribute('data-photo');
    info.dataset.tone = mesh === 'dark' ? 'dark' : 'light';
    word.textContent = qs('.case__word', tile)?.textContent || '';

    const art = qs('.case__maquette', tile);
    const media = qs('.case__media', tile);
    maquette.onload = () => slide.setAttribute('data-model', 'ready');
    maquette.onerror = () => { maquette.setAttribute('src', PIXEL); };
    if (art && !media) {
      const src = art.getAttribute('src');
      if (maquette.getAttribute('src') !== src) maquette.setAttribute('src', src);
      else if (maquette.complete && maquette.naturalWidth) slide.setAttribute('data-model', 'ready');
    } else maquette.setAttribute('src', PIXEL);
    if (media) {
      photo.src = media.currentSrc || media.src;
      photo.alt = media.alt;
      photo.hidden = false;
      slide.setAttribute('data-photo', '');
    } else { photo.hidden = true; photo.setAttribute('src', PIXEL); }

    status.replaceChildren(...qsa('.case__status', tile).flatMap((el) => [...el.childNodes].map((n) => n.cloneNode(true))));
    title.textContent = nameOf(tile);
    outcome.textContent = qs('.case__outcome', tile)?.textContent || '';
    facts.replaceChildren(...qsa('.case__list li', tile).map((li) => li.cloneNode(true)));
    // The gallery tiles carry no outcome or facts (they live on cases.html): the viewer shows the picture, name and status,
    // with the maquette's description as its one line of text.
    if (!facts.children.length && art && art.alt) { const li = document.createElement('li'); li.textContent = art.alt; facts.append(li); }
    facts.style.display = facts.children.length ? '' : 'none';
    // The gallery's way to the story behind a tile: a link to the full case on cases.html (SEO-PLAN 3, § 10 viewer link).
    if (caseLink) {
      caseLink.hidden = !isGallery;
      if (isGallery && tile.dataset.slug) caseLink.setAttribute('href', `cases.html#case-${tile.dataset.slug}`);
    }
    counter.textContent = `${i + 1} of ${list.length}`;
    info.scrollTop = 0;
  }

  // A fade for reduced motion, and the fallback when GSAP is missing.
  const quickFade = (el) => { el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' }); };

  // ---- Navigation: the slide leaves (xPercent-like, 18 %), the next one settles in with a spring (W7) ----
  function settleNav() { if (navTl) { navTl.progress(1); navTl = null; } }
  function step(delta, fromX = 0) { settleNav(); go(index + delta, delta < 0 ? -1 : 1, fromX); }
  function go(next, dir, fromX = 0) {
    if (!dlg.open || closing || list.length < 2) return;
    next = (next + list.length) % list.length;
    if (next === index && fromX === 0) return;
    settleNav();
    const sign = dir || (next > index ? 1 : -1);
    if (!anim()) { render(next); quickFade(stage); quickFade(text); return; }
    const d = stageWidth() * 0.18;
    navTl = gsap.timeline({ onComplete: () => { navTl = null; gsap.set([slide, text], { clearProps: 'transform,opacity,visibility' }); } });
    navTl
      .to(slide, { x: -sign * d, opacity: 0, duration: 0.25, ease: 'power2.in' }, 0)
      .to(text, { opacity: 0, duration: 0.2, ease: 'power2.in' }, 0)
      .add(() => { render(next); gsap.set(slide, { x: sign * d, scale: 0.94 }); })
      .to(slide, { x: 0, duration: 0.5, ease: 'back.out(1.2)' }, '>')
      .to(slide, { scale: 1, duration: 0.35, ease: 'power2.out' }, '<')
      .to(slide, { opacity: 1, duration: 0.25, ease: 'power2.out' }, '<')
      .to(text, { opacity: 1, duration: 0.25, ease: 'power2.out' }, '<0.05');
  }

  // ---- The morph: a clone of the stage flies between the tile's visual and the stage ----
  const zoneOf = (S) => {
    if (env.mob() || window.matchMedia('(orientation: landscape) and (max-height: 30rem)').matches) return S; // the stage is the picture
    return { left: S.left, top: S.top, width: S.width * 0.58333, height: S.height };
  };
  function makeGhost(S, fr) {
    const g = document.createElement('div');
    g.className = 'viewer__ghost';
    g.setAttribute('aria-hidden', 'true');
    g.style.left = `${S.left - fr.left}px`;
    g.style.top = `${S.top - fr.top}px`;
    g.style.width = `${S.width}px`;
    g.style.height = `${S.height}px`;
    g.style.borderRadius = getComputedStyle(stage).borderRadius;
    const clone = slide.cloneNode(true);
    clone.removeAttribute('style');
    g.append(clone);
    frame.append(g);
    return g;
  }
  // Maps the ghost (stage-sized) so that the picture zone covers the tile's visual, cropped to it.
  function pose(ghost, S, T, radiusT) {
    const Z = zoneOf(S);
    const s = Math.max(T.width / Z.width, T.height / Z.height);
    const zc = { x: Z.left + Z.width / 2 - S.left, y: Z.top + Z.height / 2 - S.top };
    const w = T.width / s;
    const h = T.height / s;
    const clip = `inset(${(zc.y - h / 2).toFixed(1)}px ${(S.width - zc.x - w / 2).toFixed(1)}px ${(S.height - zc.y - h / 2).toFixed(1)}px ${(zc.x - w / 2).toFixed(1)}px round ${(radiusT / s).toFixed(1)}px)`;
    return {
      origin: `${zc.x}px ${zc.y}px`,
      x: T.left + T.width / 2 - (Z.left + Z.width / 2),
      y: T.top + T.height / 2 - (Z.top + Z.height / 2),
      scale: s,
      clip,
    };
  }
  const radiusOf = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const rest = (S) => `inset(0px 0px 0px 0px round ${radiusOf(stage)}px)`;

  function flightIn(tile) {
    const visual = qs('.case__visual', tile);
    if (!visual) return;
    const T = visual.getBoundingClientRect();
    const S = stage.getBoundingClientRect();
    const fr = frame.getBoundingClientRect();
    const ghost = makeGhost(S, fr);
    const p = pose(ghost, S, T, radiusOf(tile));
    const chrome = [info, bar, closeBtn];
    gsap.set(stage, { opacity: 0 });
    gsap.set(visual, { opacity: 0 });
    gsap.set(ghost, { transformOrigin: p.origin, x: p.x, y: p.y, scale: p.scale, clipPath: p.clip });
    flight = gsap.timeline({
      onComplete: () => {
        gsap.set(stage, { clearProps: 'opacity,visibility' });
        ghost.remove();
        flight = null;
      },
    });
    flight
      .to(ghost, { x: 0, y: 0, scale: 1, clipPath: rest(S), duration: 0.55, ease: 'power3.inOut' }, 0)
      .fromTo(chrome, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', stagger: 0.06, clearProps: 'opacity,visibility,transform' }, 0.3);
  }

  function lockScroll(on_) { html.classList.toggle('viewer-open', on_); }

  function open(tile, trigger) {
    if (dlg.open) return;
    list = shownTiles();
    const i = list.indexOf(tile);
    if (i < 0) return;
    opener = trigger;
    closing = false;
    dlg.classList.remove('is-closing');
    render(i);
    lockScroll(true);
    dlg.showModal();
    title.focus({ preventScroll: true });
    if (anim()) flightIn(tile); else quickFade(frame);
  }

  function finishClose() {
    flight?.kill();
    flight = null;
    frame.querySelectorAll('.viewer__ghost').forEach((g) => g.remove());
    if (gsap) {
      gsap.set([stage, info, bar, closeBtn, slide, text, frame], { clearProps: 'all' });
      tiles.forEach((tile) => { const v = qs('.case__visual', tile); if (v) gsap.set(v, { clearProps: 'opacity,visibility' }); });
    }
    dlg.classList.remove('is-closing');
    dlg.close();
    lockScroll(false);
    closing = false;
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }

  function close() {
    if (!dlg.open || closing) return;
    closing = true;
    settleNav();
    flight?.kill();
    flight = null;
    frame.querySelectorAll('.viewer__ghost').forEach((g) => g.remove());
    if (!anim()) { finishClose(); return; }
    dlg.classList.add('is-closing');
    const tile = list[index];
    const visual = tile && qs('.case__visual', tile);
    const T = visual ? visual.getBoundingClientRect() : null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const inView = T && T.width > 0 && T.bottom > vh * 0.1 && T.top < vh * 0.9 && T.right > 0 && T.left < vw;
    const chrome = [info, bar, closeBtn];
    if (!inView) {
      gsap.to([frame], { opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: finishClose });
      return;
    }
    const S = stage.getBoundingClientRect();
    const fr = frame.getBoundingClientRect();
    const ghost = makeGhost(S, fr);
    const p = pose(ghost, S, T, radiusOf(tile));
    gsap.set(visual, { opacity: 0 });
    gsap.set(stage, { opacity: 0 });
    gsap.set(ghost, { transformOrigin: p.origin, x: 0, y: 0, scale: 1, clipPath: rest(S) });
    flight = gsap.timeline({ onComplete: () => { flight = null; finishClose(); } });
    flight
      .to(chrome, { opacity: 0, duration: 0.18, ease: 'power2.in' }, 0)
      .to(ghost, { x: p.x, y: p.y, scale: p.scale, clipPath: p.clip, duration: 0.55, ease: 'power3.inOut' }, 0.05);
  }

  // ---- Events ----
  on(grid, 'click', (event) => {
    const tile = event.target.closest('.case');
    if (!tile || event.target.closest('a')) return;
    const btn = qs('.case__open', tile);
    if (!btn) return;
    event.preventDefault();
    open(tile, btn);
  });
  on(prevBtn, 'click', () => step(-1));
  on(nextBtn, 'click', () => step(1));
  on(closeBtn, 'click', close);
  on(dlg, 'cancel', (event) => { event.preventDefault(); close(); });
  on(dlg, 'click', (event) => { if (event.target === dlg) close(); });
  on(dlg, 'keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
    else if (event.key === 'Home') { event.preventDefault(); settleNav(); go(0, -1); }
    else if (event.key === 'End') { event.preventDefault(); settleNav(); go(list.length - 1, 1); }
  });

  // ---- Swipe (touch and pointer drags on the stage): follow at .6, commit past 80 px or 500 px/s, else spring back.
  //      Reduced motion still navigates, without the follow. A downward drag over 120 px closes on phones. ----
  if (Observer) {
    let dx = 0;
    let dy = 0;
    Observer.create({
      target: stage,
      type: 'touch,pointer',
      dragMinimum: 8,
      lockAxis: true,
      preventDefault: true,
      onDragStart: () => { dx = 0; dy = 0; settleNav(); },
      onDrag: (self) => {
        if (closing) return;
        if (self.axis === 'x') {
          dx = self.x - self.startX;
          if (anim()) gsap.set(slide, { x: dx * 0.6 });
        } else if (self.axis === 'y' && env.mob()) {
          dy = Math.max(0, self.y - self.startY);
          if (anim()) gsap.set(frame, { y: dy * 0.5 });
        }
      },
      onDragEnd: (self) => {
        if (closing || !dlg.open) return;
        if (self.axis === 'x') {
          const vx = self.velocityX;
          const commit = Math.abs(dx) > 80 || (Math.abs(vx) > 500 && Math.abs(dx) > 16);
          if (commit) {
            const dir = (dx < 0 || (dx === 0 && vx < 0)) ? 1 : -1;
            step(dir, dx);
          } else if (anim()) gsap.to(slide, { x: 0, duration: 0.4, ease: 'back.out(1.7)', clearProps: 'transform' });
        } else if (self.axis === 'y' && env.mob()) {
          if (dy > 120) close();
          else if (anim()) gsap.to(frame, { y: 0, duration: 0.4, ease: 'back.out(1.7)', clearProps: 'transform' });
        }
        dx = 0; dy = 0;
      },
    });
  }
}
