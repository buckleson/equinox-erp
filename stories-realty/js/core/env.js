// Environment facts for every module. Read once at load, except desktop() which is live.
const mq = {
  desktop: '(min-width: 64rem)',
  mobile: '(max-width: 63.99rem)',
  motion: '(prefers-reduced-motion: no-preference)',
  reduced: '(prefers-reduced-motion: reduce)',
  fine: '(hover: hover) and (pointer: fine)',
};
const match = (query) => window.matchMedia(query).matches;

export const env = {
  reducedMotion: match(mq.reduced),
  finePointer: match(mq.fine),
  desktop: () => match(mq.desktop),
  saveData: navigator.connection?.saveData === true,
  params: new URLSearchParams(location.search),
  mq,
};

export default env;
