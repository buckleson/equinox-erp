// Environment facts for every module. Read once at load, except the live checks (desktop, wide, mob).
// Tier queries are V2-PLAN § 4.1; motion.media() appends "and (prefers-reduced-motion: no-preference)" itself.
const mq = {
  desktop: '(min-width: 64rem)',
  mobile: '(max-width: 63.99rem)',
  motion: '(prefers-reduced-motion: no-preference)',
  reduced: '(prefers-reduced-motion: reduce)',
  fine: '(hover: hover) and (pointer: fine)',
  desk: '(min-width: 64rem) and (hover: hover) and (pointer: fine)', // everything, incl. hover choreography
  wide: '(min-width: 48rem)',                                         // sticky diptychs, bento reveals, full parallax
  mob: '(max-width: 47.99rem)',                                       // phones: shorter distances, rails, stack, swipe
};
const match = (query) => window.matchMedia(query).matches;

export const env = {
  reducedMotion: match(mq.reduced),
  finePointer: match(mq.fine),
  desktop: () => match(mq.desktop),
  desk: () => match(mq.desk),
  wide: () => match(mq.wide),
  mob: () => match(mq.mob),
  saveData: navigator.connection?.saveData === true,
  params: new URLSearchParams(location.search),
  mq,
};

export default env;
