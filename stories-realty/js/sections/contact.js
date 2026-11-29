// js/sections/contact.js  owner: Dev D
// Validates the lead form, composes the WhatsApp and mailto links (nothing is sent), and preselects the interest.
import { qs, qsa, on } from '../core/dom.js';

const WA_URL = 'https://wa.me/919108877007?text=';
const MAIL_TO = 'hello@storiesrealty.in';
const WA_LIMIT = 6000;    // encoded characters; long enough for any normal enquiry, short enough for every browser
const MAIL_LIMIT = 1800;  // mailto links are the fragile ones (some clients cap near 2000)
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const clean = (value) => String(value ?? '').replace(/\r\n?/g, '\n').replace(CONTROLS, '').replace(LONE_SURROGATE, '�');
const chars = (value) => Array.from(value).length;

const MESSAGES = {
  name: 'Add your name.',
  phone: 'Add a phone number with 10 to 15 digits.',
  email: 'Write an email address with an @, or leave it empty.',
};

const checks = {
  name: (v) => chars(v.trim()) >= 2 && chars(v.trim()) <= 80,
  phone: (v) => /^\d{10,15}$/.test(v.trim().replace(/[\s\-()]/g, '').replace(/^\+/, '')),
  email: (v, el) => v.trim() === '' || (el.validity ? !el.validity.typeMismatch : true) && /^\S+@\S+$/.test(v.trim()),
};

// Builds the message; the project text is shortened (never mid-emoji) until the encoded link fits the limit.
function compose(fields, limit) {
  const build = (project) => [
    "Hi STORIES, I'd like to schedule a consultation.",
    fields.name && `Name: ${fields.name}`,
    fields.company && `Company: ${fields.company}`,
    fields.phone && `Phone: ${fields.phone}`,
    fields.email && `Email: ${fields.email}`,
    fields.interest && `Interested in: ${fields.interest}`,
    project && `Project: ${project}`,
  ].filter(Boolean).join('\n');

  let project = Array.from(fields.project);
  let text = build(project.join(''));
  while (project.length && encodeURIComponent(text).length > limit) {
    project = project.slice(0, Math.floor(project.length * 0.85));
    text = build(`${project.join('').trimEnd()}…`);
    if (!project.length) text = build('');
  }
  return text;
}

// The footer has no module of its own in the registry, so its entrance (V2-PLAN 7.18) is set up here, after the form:
// the columns rise in a batch and the giant sign-off unmasks from the bottom while rising 20 px.
function footerEntrance(motion) {
  const footer = qs('.site-footer');
  if (!footer) return;
  motion.media(() => {
    const { gsap } = motion;
    motion.rise(qsa('.footer__brand, .footer__col, .footer__locations, .footer__legal', footer), { y: 16, stagger: 0.05 });
    const sign = qs('.footer__sign', footer);
    if (!sign) return undefined;
    const tween = gsap.fromTo(
      sign,
      { clipPath: 'inset(100% 0% 0% 0%)', y: 20 },
      {
        clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 1, ease: 'expo.out', clearProps: 'clipPath,transform',
        scrollTrigger: { trigger: sign, start: 'top 98%', once: true },
      },
    );
    return () => tween.revert();
  });
}

export default function init(root, { env, motion }) {
  const form = qs('#contact-form', root);
  if (!form) return;

  const status = qs('[data-testid="form-status"]', form);
  const result = qs('[data-testid="contact-result"]', form);
  const submit = qs('[data-testid="contact-submit"]', form);
  const waLink = qs('[data-testid="whatsapp-send"]', form);
  const mailLink = qs('[data-testid="mailto-send"]', form);
  const control = (name) => form.elements[name];
  const touched = new Set();
  let lastMessage = '';
  let reveal = null;
  let lockTimer = 0;

  motion.media(() => {
    reveal = (el) => motion.gsap.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out', clearProps: 'opacity,transform' });
    return () => { reveal = null; };
  });

  // Entrance (V2-PLAN 7.17): the form bezel and the direct card unmask, the fields rise. Ends at the authored state.
  motion.media(() => {
    const card = qs('.contact__direct', root);
    motion.unmask([form, card].filter(Boolean), { start: 'top 90%' });
    motion.rise(qsa('.field, .contact__submit', form), { y: 12, stagger: 0.04, start: 'top 92%' });
    motion.rise(qsa('.contact__quick-btn', root), { y: 12, stagger: 0.05 });
  });
  // A control that is still visibility: hidden from the entrance cannot take focus (FORM-11): finish the entrance first.
  function settleEntrance() {
    const targets = [...qsa('.field, .contact__submit', form), ...qsa('.contact__quick-btn', root)];
    if (motion.gsap) {
      motion.gsap.killTweensOf(targets);
      motion.gsap.set(targets, { clearProps: 'opacity,visibility,transform' });
    }
    targets.forEach((el) => { el.style.visibility = ''; });
  }
  footerEntrance(motion);

  function setError(name, invalid) {
    const el = control(name);
    const out = qs(`#f-${name}-error`, form);
    if (invalid) {
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', out.id);
      out.textContent = MESSAGES[name];
    } else {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
      out.textContent = '';
    }
  }

  function validate(name) {
    const el = control(name);
    const ok = checks[name](el.value, el);
    setError(name, !ok);
    return ok;
  }

  function hideResult() {
    if (result.hidden) return;
    result.hidden = true;
    delete form.dataset.result;
    submit.classList.replace('btn--secondary', 'btn--primary');
    lastMessage = '';
    status.textContent = '';
    delete status.dataset.state;
  }

  function showResult(message, mailMessage, name) {
    waLink.href = WA_URL + encodeURIComponent(message);
    mailLink.href = `mailto:${MAIL_TO}?subject=${encodeURIComponent(`Consultation request from ${name}`)}&body=${encodeURIComponent(mailMessage)}`;
    const wasHidden = result.hidden;
    result.hidden = false;
    form.dataset.result = 'shown';
    submit.classList.replace('btn--primary', 'btn--secondary');
    status.textContent = 'Your WhatsApp message is ready below.';
    delete status.dataset.state;
    if (wasHidden && reveal) reveal(result);
    result.focus({ preventScroll: false });
  }

  function onSubmit(event) {
    event.preventDefault();
    if (submit.disabled) return;

    const results = ['name', 'phone', 'email'].map((n) => { touched.add(n); return [n, validate(n)]; });
    const failing = results.filter(([, ok]) => !ok).map(([n]) => n);
    if (failing.length) {
      hideResult();
      const missing = !control('name').value.trim() || !control('phone').value.trim();
      status.dataset.state = 'error';
      status.textContent = missing
        ? 'Please add your name and phone number.'
        : `Please fix ${failing.length} ${failing.length === 1 ? 'field' : 'fields'} marked below.`;
      control(failing[0]).focus();
      return;
    }

    const select = control('interest');
    const fields = {
      name: clean(control('name').value).trim().replace(/\s+/g, ' '),
      company: clean(control('company').value).trim().replace(/\s+/g, ' '),
      phone: clean(control('phone').value).trim().replace(/\s+/g, ' '),
      email: clean(control('email').value).trim(),
      interest: select.value ? select.selectedOptions[0].text : '',
      project: clean(control('project').value).trim(),
    };
    const message = compose(fields, WA_LIMIT);
    if (message === lastMessage && !result.hidden) { result.focus(); return; } // double submit: nothing changed

    lastMessage = message;
    showResult(message, compose(fields, MAIL_LIMIT), fields.name);

    // Short lock against rapid double clicks and held Enter.
    submit.disabled = true;
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => { submit.disabled = false; }, 700);
  }

  on(form, 'submit', onSubmit);

  on(form, 'input', (event) => {
    const el = event.target;
    hideResult();
    if (el.name in checks && touched.has(el.name)) validate(el.name);
    if (status.dataset.state === 'error' && !['name', 'phone', 'email'].some((n) => control(n).hasAttribute('aria-invalid'))) {
      status.textContent = '';
      delete status.dataset.state;
    }
  });
  on(form, 'focusout', (event) => {
    const name = event.target.name;
    if (name in checks && (event.target.value !== '' || touched.has(name))) {
      touched.add(name);
      validate(name);
    }
  });

  // Services tiles (and any [data-interest] link) preselect the interest, then move to the name field.
  // A smooth scroll over this long page takes well over a second, so far links jump instead of gliding.
  on(document, 'click', (event) => {
    const trigger = event.target.closest && event.target.closest('[data-interest]');
    if (!trigger) return;
    const select = control('interest');
    const value = trigger.dataset.interest;
    if (select && Array.from(select.options).some((o) => o.value === value)) {
      select.value = value;
      hideResult();
    }
    const far = Math.abs(root.getBoundingClientRect().top) > window.innerHeight * 2;
    if (far && !event.defaultPrevented && trigger.hash === '#contact') {
      event.preventDefault();
      history.pushState(null, '', '#contact');
      root.scrollIntoView({ behavior: 'instant', block: 'start' });
      settleEntrance();
      control('name').focus({ preventScroll: true });
      return;
    }
    setTimeout(() => { settleEntrance(); control('name').focus({ preventScroll: true }); }, env.reducedMotion ? 0 : 450);
  });
}
