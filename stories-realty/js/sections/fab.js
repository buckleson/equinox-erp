// Floating WhatsApp button: hidden while #contact is in view (the form and quick actions live there).
// Under 64rem it also steps away while the user scrolls down (it covered content on phones) and returns on scroll up
// or after 1.2 s idle. Without JS the button is a plain link that is always shown; dialogs hide it in CSS.
export default function init(root, { motion } = {}) {
  if (!root) return;
  const contact = document.getElementById('contact');
  if (contact && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => root.toggleAttribute('data-hidden', e.isIntersecting)).observe(contact);
  }
  if (!motion || !motion.enabled || !motion.ScrollTrigger) return;
  motion.media('(max-width: 63.99rem)', () => {
    let idle = 0;
    const away = (on) => root.toggleAttribute('data-away', on);
    const st = motion.ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate(self) {
        clearTimeout(idle);
        if (self.direction === 1 && self.scroll() > 80) {
          away(true);
          idle = setTimeout(() => away(false), 1200);
        } else if (self.direction === -1) away(false);
      },
    });
    return () => { st.kill(); clearTimeout(idle); away(false); };
  });
}
