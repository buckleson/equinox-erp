// Sticky-figure runtime (V2-PLAN § 6.5), shared by #model and #mandate. Owner: WS-A.
//
//   import { figure } from '../core/figure.js';
//   const fig = figure(qs('[data-story]', section), ctx);   // ctx = { env, motion, ui }; returns { goTo(step), destroy() }
//
// The authored SVG is the FINISHED figure (every part at its final pose), so reduced motion, no GSAP and no JS
// show it complete and this module simply does nothing (data-active-*="all"). With motion it builds ONE paused
// GSAP timeline from the data attributes on the figure's parts and steps it with one ScrollTrigger per caption:
// never scrubbed, a .7 s ease toward the target label ("ease toward targets"; the figure stays calm).
//
// Part attributes (written by tools/figures):
//   data-step="n"                the step that adds the part (0 = always there)
//   data-enter="drop|fade|draw|light|move"   how it arrives; data-m="dx dy" is the screen offset it arrives from
//   data-exit="n"                the part leaves at step n (hidden in the authored state by CSS)
//   data-lit-at="n"              receives data-lit while step n is current (the one watched part)
//   data-flow-from="n"           conduit dashes that flow (data-flow) from step n on
//   data-ride="dy0 dy1 ..."      screen y offset of the part at each step (the storey gauge rider)
//   [data-needle][data-angles]   a dial needle: degrees per step, rotated about its own origin
//
// Only transform, opacity and stroke-dashoffset (DrawSVG) are animated, plus two CSS custom properties on
// tiny elements (the progress ring angle), set only when their integer value changes.
import { qs, qsa } from './dom.js';

const figNum = (s) => String(s || '').trim().split(/\s+/).map(Number);

// #mandate ships a lazy <img src="assets/figures/mandate.svg" data-lazy-figure> (the finished figure, so no JS and reduced
// motion are done). With motion, the file is fetched when the module starts (near the viewport) and swapped inline so the
// parts can be animated. The img has the figure's width and height, so the swap shifts nothing.
export function figure(root, ctx) {
  const api = { goTo() {}, destroy() {} };
  if (!root) return api;
  const motion = ctx && ctx.motion;
  const lazy = qs('img[data-lazy-figure]', root);
  const live = motion && motion.enabled && motion.gsap && motion.ScrollTrigger;
  if (!live) return api;
  let dead = false;
  let off = () => {};
  // The timeline and its triggers cost real main-thread time, so they are built only when the figure is within a viewport
  // of the screen (without IntersectionObserver, at once).
  off = motion.inView(root, async () => {
    if (lazy && !qs('svg.iso-svg', root)) {
      try {
        const res = await fetch(lazy.currentSrc || lazy.src);
        if (!res.ok) throw new Error(String(res.status));
        const text = await res.text();
        await new Promise((r) => setTimeout(r, 0));   // parse, swap and mount in separate tasks
        if (dead) return;
        const holder = document.createElement('div');
        holder.innerHTML = text;
        const svg = qs('svg', holder);
        if (!svg) return;
        qsa('style', svg).forEach((n) => n.remove());   // the page's figure.css styles it; the file's own rules are for <img> use
        svg.removeAttribute('xmlns');
        svg.setAttribute('class', 'iso-svg');
        svg.setAttribute('aria-label', lazy.alt);
        lazy.replaceWith(svg);
        await new Promise((r) => setTimeout(r, 0));
      } catch (err) { console.error('[stories] figure svg failed', err); return; }
    }
    if (!dead) mount(root, ctx, api);
  }, { rootMargin: '100% 0px' });
  api.destroy = () => { dead = true; off(); };
  return api;
}

function mount(root, ctx, api) {
  const motion = ctx && ctx.motion;
  const section = root.closest('section');
  const attr = section && section.id === 'model' ? 'activeStage' : 'activeStep';
  const svg = qs('svg.iso-svg', root);
  const caps = qsa('.story__step', root);
  if (section && !section.dataset[attr]) section.dataset[attr] = 'all';
  if (!svg || !caps.length || !motion || !motion.enabled || !motion.gsap || !motion.ScrollTrigger) return api;

  const { gsap, ScrollTrigger } = motion;
  const max = caps.length - 1;
  const readout = qs('[data-readout]', root);
  const live = qs('[data-story-live]', root);
  const ring = qs('.progress-ring', root);
  const dots = qsa('.story__dots li', root);
  const stepsEl = qs('.story__steps', root);
  const noun = root.dataset.noun || 'Step';
  const total = Number(root.dataset.total) || max;
  const zero = root.dataset.zero || '';
  const labels = caps.map((c) => c.dataset.label || (qs('h3', c) ? qs('h3', c).textContent.trim() : ''));
  const textOf = (i) => (i === 0 && zero ? zero : `${noun} ${i} of ${total}, ${labels[i]}`);

  const lit = qsa('[data-lit-at]', svg);
  const litStart = lit.map((el) => el.hasAttribute('data-lit'));
  const flows = qsa('[data-flow-from]', svg);
  let current = -1;
  let liveTimer = 0;
  let pending = '';
  let teardown = null;

  // ---- one setup per tier: the trigger line differs (62 % of the viewport; 78 % on phones, below the stage)
  // The timeline (119 parts) is built in slices of about 10 ms, so no single task holds the main thread; triggers and the first sync
  // follow once it is complete. The cleanup returned to matchMedia cancels a build in flight.
  const setup = (line, flow) => () => {
    let dead = false;
    let off = null;
    build(line, flow, () => dead).then((td) => { if (dead) { if (td) td(); } else off = td; });
    return () => { dead = true; if (off) off(); off = null; };
  };
  const build = async (line, flow, isDead) => {
    const parts = qsa('[data-step]', svg);
    const byStep = Array.from({ length: max + 1 }, () => []);
    parts.forEach((el) => { const n = Number(el.dataset.step); if (n >= 0 && n <= max) byStep[n].push(el); });

    const tl = gsap.timeline({ paused: true });
    // step i plays between s{i} (its parts start) and e{i} (the last one has settled); goTo(i) lands on e{i}
    for (let i = 0; i <= max; i++) { tl.addLabel(`s${i}`, i * 1.6); tl.addLabel(`e${i}`, i * 1.6 + 1.55); }
    const landing = (i) => (i ? `e${i}` : 's0');
    const place = (i, j) => `s${i}+=${(j * 0.03).toFixed(2)}`;
    let last = performance.now();
    for (let i = 0; i <= max; i++) {
      for (let j = 0; j < byStep[i].length; j++) {
        const el = byStep[i][j];
        if (performance.now() - last > 10) { await new Promise((r) => setTimeout(r, 0)); if (isDead()) return null; last = performance.now(); }
        const enter = el.dataset.enter;
        if (!enter) continue;
        const [mx, my] = figNum(el.dataset.m);
        const at = place(i, j);
        if (enter === 'drop') tl.fromTo(el, { x: mx || 0, y: my || 0, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' }, at);
        else if (enter === 'move') tl.fromTo(el, { x: mx || 0, y: my || 0 }, { x: 0, y: 0, duration: 0.9, ease: 'power3.inOut' }, at);
        else if (enter === 'draw' && motion.DrawSVGPlugin) {
          const paths = qsa('path.iso-line', el);
          const rest = qsa('.iso-dots', el);
          tl.fromTo(paths, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 0.6, ease: 'power2.inOut' }, at);
          if (rest.length) tl.fromTo(rest, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, at);
        } else tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: enter === 'light' ? 0.6 : 0.5, ease: 'power2.out' }, at);
      }
    }
    // parts that leave: visible until their step, then gone (the authored finished state hides them by CSS)
    qsa('[data-exit]', svg).forEach((el) => {
      const n = Number(el.dataset.exit);
      if (!el.dataset.enter) gsap.set(el, { autoAlpha: 1 });   // parts with an enter are already hidden until their step
      tl.to(el, { autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, `s${n}`);
    });
    // dial needles (rotation in the dial plane) and the gauge rider (y per step)
    qsa('[data-needle]', svg).forEach((el) => {
      const a = figNum(el.dataset.angles);
      tl.set(el, { rotation: a[0] }, 0);
      a.forEach((deg, i) => { if (i && deg !== a[i - 1]) tl.to(el, { rotation: deg, duration: 1.1, ease: 'back.out(1.2)' }, `s${i}`); });
    });
    qsa('[data-ride]', svg).forEach((el) => {
      const a = figNum(el.dataset.ride);
      tl.set(el, { y: a[0] }, 0);
      a.forEach((dy, i) => { if (i && dy !== a[i - 1]) tl.to(el, { y: dy, duration: 0.9, ease: 'power3.inOut' }, `s${i}`); });
    });
    tl.totalTime(0);

    // ---- state mirrors: section attribute, captions, dots, readout, lit part, flow
    let flowStep = -1;
    const mirror = (i, announce) => {
      if (section && section.dataset[attr] !== String(i)) section.dataset[attr] = String(i);
      caps.forEach((c, n) => { c.dataset.state = n === i ? 'active' : 'idle'; });
      dots.forEach((d, n) => { d.dataset.state = n === i ? 'active' : n < i ? 'done' : 'todo'; });
      lit.forEach((el) => el.toggleAttribute('data-lit', figNum(el.dataset.litAt).includes(i)));
      // Conduit flow is desktop-only and finite (2 passes per step change, restarted here); phones keep static dashes.
      if (flow && i !== flowStep) {
        flowStep = i;
        flows.forEach((el) => {
          const on = Number(el.dataset.flowFrom) <= i;
          if (el.hasAttribute('data-flow')) { el.removeAttribute('data-flow'); void el.getBoundingClientRect(); }
          if (on) el.setAttribute('data-flow', '');
        });
      }
      root.setAttribute('data-live', '');
      if (readout) readout.textContent = textOf(i);
      pending = textOf(i);
      if (live && announce) { clearTimeout(liveTimer); liveTimer = setTimeout(() => { live.textContent = pending; }, 700); }
    };
    const goTo = (i, immediate) => {
      i = Math.max(0, Math.min(max, i));
      if (i === current && !immediate) return;
      current = i;
      mirror(i, !immediate);
      if (immediate) tl.pause().seek(landing(i));
      else tl.tweenTo(landing(i), { duration: 0.7, ease: 'power3.out', overwrite: true });
    };
    api.goTo = (i) => goTo(i, false);

    let idle = 0;
    const settle = () => { clearTimeout(idle); idle = setTimeout(() => sync(false), 160); };
    // ---- one ScrollTrigger per caption (never scrubbed); the first caption also resets the figure on the way up
    const triggers = caps.map((cap, i) => ScrollTrigger.create({
      trigger: cap,
      start: `top ${Math.round(line * 100)}%`,
      end: `bottom ${Math.round(line * 100)}%`,
      onToggle: (self) => { if (self.isActive) goTo(i); },
      onLeave: () => settle(),                       // a fast jump over captions (or past the last one) re-reads the page once it stops
      onLeaveBack: () => settle(),
    }));
    // where the page is right now (load with a hash, jump navigation): choose the last caption above the line
    const sync = (immediate) => {
      const y = window.innerHeight * line;
      let k = 0;
      caps.forEach((c, n) => { if (c.getBoundingClientRect().top <= y) k = n; });
      if (k !== current) goTo(k, immediate);
    };
    const onRefresh = () => sync(true);
    ScrollTrigger.addEventListener('refresh', onRefresh);
    // first placement: step the timeline up to the right caption in slices (a single seek over all 119 parts is one 80 ms task)
    {
      const y0 = window.innerHeight * line;
      let k0 = 0;
      caps.forEach((c, n) => { if (c.getBoundingClientRect().top <= y0) k0 = n; });
      for (let i = 0; i < k0; i++) {
        tl.seek(landing(i));
        await new Promise((r) => setTimeout(r, 0));
        if (isDead()) return null;
      }
      sync(true);
    }

    // progress ring: --p 0..100 over the captions' span, only when the integer changes
    let lastP = -1;
    let ringTrigger = null;
    if (stepsEl && ring) {
      ringTrigger = ScrollTrigger.create({
        trigger: stepsEl,
        start: `top ${Math.round(line * 100)}%`,
        end: `bottom ${Math.round(line * 100)}%`,
        onUpdate: (self) => { const p = Math.round(self.progress * 100); if (p !== lastP) { lastP = p; ring.style.setProperty('--p', String(p)); } },
      });
    }

    // click a caption (fine pointers, desktop layout): bring it to the trigger line
    const clicks = caps.map((cap) => {
      const h = () => {
        if (!ctx.env.desk() || (window.getSelection && String(window.getSelection()))) return;
        const top = cap.getBoundingClientRect().top + window.scrollY - window.innerHeight * line + 24;
        window.scrollTo({ top, behavior: 'smooth' });
      };
      cap.addEventListener('click', h);
      return () => cap.removeEventListener('click', h);
    });

    // pause the dash flow while the figure is off-screen
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => root.toggleAttribute('data-flow-paused', !e.isIntersecting));
      }, { rootMargin: '10% 0px' });
      io.observe(root);
    }

    teardown = () => {
      clearTimeout(liveTimer); clearTimeout(idle);
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      clicks.forEach((off1) => off1());
      if (io) io.disconnect();
      triggers.forEach((t) => t.kill());
      if (ringTrigger) ringTrigger.kill();
      tl.kill();
      current = -1;
      // back to the authored finished state
      if (section) section.dataset[attr] = 'all';
      caps.forEach((c) => c.removeAttribute('data-state'));
      dots.forEach((d) => d.removeAttribute('data-state'));
      lit.forEach((el, n) => el.toggleAttribute('data-lit', litStart[n]));
      flows.forEach((el) => el.removeAttribute('data-flow'));
      root.removeAttribute('data-flow-paused');
      root.removeAttribute('data-live');
      if (ring) ring.style.removeProperty('--p');
      if (readout) readout.textContent = textOf(max);
      if (live) live.textContent = '';
    };
    return teardown;
  };

  motion.media('wide', setup(0.62, true));
  motion.media('mob', setup(0.78, false));
  // no refresh here: the triggers are measured when created, and a refresh mid-scroll would cancel a smooth scroll in progress
  const destroyMount = () => { if (teardown) teardown(); teardown = null; };
  const prev = api.destroy;
  api.destroy = () => { prev(); destroyMount(); };
  return api;
}
