// Sticky-figure runtime (V2-PLAN § 6.5). STUB from F0: leaves the authored, finished SVG alone.
// WS-A replaces the body; the signature and the import path stay: figure(root, ctx) from '../core/figure.js'.
// root is the [data-story] element, ctx is { env, motion, ui }. Returns { goTo(step), destroy() }.
export function figure(root, ctx) {
  const section = root?.closest('section');
  if (section && !section.dataset.activeStage && !section.dataset.activeStep) section.dataset.activeStep = 'all';
  return { goTo() {}, destroy() {} };
}
