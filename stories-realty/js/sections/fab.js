// Floating WhatsApp button: hidden while #contact is in view (the form and quick actions live there).
// Without JS the button is a plain link that is always shown; dialogs hide it in CSS.
export default function init(root) {
  if (!root) return;
  const contact = document.getElementById('contact');
  if (!contact || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => root.toggleAttribute('data-hidden', e.isIntersecting)).observe(contact);
}
