const header = document.querySelector('.site-header');
const navigation = document.querySelector('.main-nav');
const menuButton = document.querySelector('.menu-toggle');
const navLinks = [...navigation.querySelectorAll('a')];
const navSections = navLinks.map(link => document.querySelector(link.hash));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = false;
const wideScreen = matchMedia('(min-width: 851px)');
const hero = document.querySelector('.hero');
const heroVideo = hero.querySelector('.hero-video');
let heroHeight = hero.offsetHeight;
const progress = document.querySelector('.page-progress');

function setMenu(open) {
  navigation.classList.toggle('is-open', open);
  navigation.inert = !wideScreen.matches && !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}

menuButton.hidden = false;
header.classList.add('has-menu');
setMenu(false);
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !navigation.classList.contains('is-open')) return;
  const destination = document.querySelector(link.hash);
  setMenu(false);
  destination.tabIndex = -1;
  destination.focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !navigation.classList.contains('is-open')) return;
  setMenu(false);
  menuButton.focus();
});
document.addEventListener('pointerdown', event => {
  if (!header.contains(event.target)) setMenu(false);
});
wideScreen.addEventListener('change', () => setMenu(false));

let pendingFrame = false;
let currentChapter;

function placeNavMarker(link = currentChapter) {
  navigation.style.setProperty('--nav-marker-x', `${link?.offsetLeft ?? 0}px`);
  navigation.style.setProperty('--nav-marker-width', `${link?.offsetWidth ?? 0}px`);
}

navLinks.forEach(link => {
  link.addEventListener('pointerenter', () => placeNavMarker(link));
  link.addEventListener('focus', () => placeNavMarker(link));
});
navigation.addEventListener('pointerleave', () => placeNavMarker());
navigation.addEventListener('focusout', event => {
  if (!navigation.contains(event.relatedTarget)) placeNavMarker();
});
new ResizeObserver(() => placeNavMarker()).observe(navigation);

function paintHeroParallax(y) {
  if (motionPaused || reducedMotion.matches || y > heroHeight || heroHeight === 0) return;
  const position = Math.min(1, y / heroHeight);
  const travel = wideScreen.matches ? 56 : 32;
  hero.style.setProperty('--hero-media-y', `${position * travel}px`);
  hero.style.setProperty('--hero-ambient-y', `${position * travel * .32}px`);
  hero.style.setProperty('--hero-copy-y', `${position * -travel * .25}px`);

}

// Hero film: autoplay, muted, looped, only while on screen. Poster stays for reduced motion, Save-Data and slow links.
const smallScreen = matchMedia('(max-width: 640px)');
let heroInView = true;
function heroFilmAllowed() {
  const link = navigator.connection;
  return !reducedMotion.matches && !motionPaused && !document.hidden && heroInView
    && !link?.saveData && !/(^|-)2g$/.test(link?.effectiveType || '');
}
function updateHeroFilm() {
  if (!heroFilmAllowed()) {
    heroVideo.pause();
    heroVideo.classList.remove('is-ready');
    return;
  }
  const source = smallScreen.matches ? heroVideo.dataset.srcMobile : heroVideo.dataset.src;
  if (heroVideo.getAttribute('src') !== source) {
    // iOS Safari ignores the muted attribute on a source set from script and then refuses autoplay.
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.preload = 'auto';
    heroVideo.src = source;
  }
  heroVideo.play().catch(() => {
    heroVideo.classList.remove('is-ready');
    // Low Power Mode blocks autoplay until the first touch: retry then.
    addEventListener('touchstart', () => { if (heroFilmAllowed()) heroVideo.play().catch(() => {}); }, { once: true, passive: true });
  });
}
heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-ready'));
// The poster is the film's first frame: fade out before the loop point, fade back in once it restarts.
heroVideo.addEventListener('timeupdate', () => {
  const left = heroVideo.duration - heroVideo.currentTime;
  if (left < .75) heroVideo.classList.remove('is-ready');
  else if (heroVideo.currentTime > .05 && heroVideo.currentTime < 1 && !heroVideo.paused) heroVideo.classList.add('is-ready');
});
heroVideo.addEventListener('error', () => heroVideo.classList.remove('is-ready'));
new IntersectionObserver(([entry]) => {
  heroInView = entry.isIntersecting;
  updateHeroFilm();
}).observe(hero);
smallScreen.addEventListener('change', updateHeroFilm);
document.addEventListener('visibilitychange', updateHeroFilm);
reducedMotion.addEventListener('change', updateHeroFilm);
new ResizeObserver(() => {
  heroHeight = hero.offsetHeight;
  queueScrollPaint();
}).observe(hero);
function resetHeroParallax() {
  hero.style.removeProperty('--hero-media-y');
  hero.style.removeProperty('--hero-ambient-y');
  hero.style.removeProperty('--hero-copy-y');
  updateHeroFilm();
  queueScrollPaint();
}
reducedMotion.addEventListener('change', resetHeroParallax);

function paintScroll() {
  pendingFrame = false;
  const y = scrollY;
  paintHeroParallax(y);
  header.classList.toggle('is-solid', y > 36);
  const scrollable = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${scrollable > 0 ? y / scrollable : 0})`;

  let chapter;
  navSections.forEach((section, index) => {
    const top = section.getBoundingClientRect().top;
    if (top <= header.offsetHeight + 80) chapter = navLinks[index];
  });
  if (chapter === currentChapter) return;
  currentChapter?.removeAttribute('aria-current');
  chapter?.setAttribute('aria-current', 'location');
  currentChapter = chapter;
  placeNavMarker();
}
function queueScrollPaint() {
  if (pendingFrame) return;
  pendingFrame = true;
  requestAnimationFrame(paintScroll);
}
addEventListener('scroll', queueScrollPaint, { passive: true });
addEventListener('resize', queueScrollPaint);
paintScroll();

if (!reducedMotion.matches) {
  const reveals = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('in-view');
      reveals.unobserve(target);
    });
  }, { threshold: 0.16 });
  document.querySelectorAll('.section-head, .company-photo, .fleet-stage, .quote-contact').forEach(element => reveals.observe(element));
}

function changePhoto(image, src, alt) {
  if (image.src !== new URL(src, document.baseURI).href) {
    image.classList.remove('photo-change');
    image.src = src;
    image.decode().then(() => {
      if (image.getAttribute('src') === src) image.classList.add('photo-change');
    }).catch(() => {});
  }
  image.alt = alt;
}

const serviceIndex = document.querySelector('.service-index');
const serviceTabs = [...serviceIndex.querySelectorAll('.service-tab')];
const servicePanels = serviceTabs.map(tab => document.querySelector(tab.hash));
let activeService = Math.max(0, serviceTabs.findIndex(tab => tab.hash === location.hash));

function positionServiceMarker() {
  const tab = serviceTabs[activeService];
  serviceIndex.style.setProperty('--tab-width', `${tab.offsetWidth}px`);
  serviceIndex.style.setProperty('--tab-offset', `${tab.offsetLeft}px`);
}

function selectService(index, animate = true) {
  servicePanels[activeService].classList.remove('is-changing');
  if (index !== activeService) servicePanels[activeService].querySelector('.inline-film')?.pause();
  activeService = index;
  serviceTabs.forEach((tab, tabIndex) => {
    const selected = tabIndex === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    servicePanels[tabIndex].hidden = !selected;
  });
  if (animate) servicePanels[index].classList.add('is-changing');
  positionServiceMarker();
}

serviceIndex.setAttribute('role', 'tablist');
serviceTabs.forEach((tab, index) => {
  const panel = servicePanels[index];
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.tabIndex = 0;
  tab.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (index !== activeService) selectService(index);
  });
});
serviceIndex.addEventListener('keydown', event => {
  if (/^Arrow(Up|Down)$/.test(event.key) && !matchMedia('(max-width: 640px)').matches) return;
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[event.key];
  const ends = { Home: 0, End: serviceTabs.length - 1 };
  if (!step && !(event.key in ends)) return;
  event.preventDefault();
  const next = step ? (activeService + step + serviceTabs.length) % serviceTabs.length : ends[event.key];
  selectService(next);
  serviceTabs[next].focus();
});
selectService(activeService, false);
new ResizeObserver(positionServiceMarker).observe(serviceIndex);

const serviceStage = document.querySelector('.service-panels');
new IntersectionObserver(([entry]) => {
  serviceStage.classList.toggle('is-in-view', entry.isIntersecting && entry.intersectionRatio >= .2);
}, { threshold: .2 }).observe(serviceStage);

const films = [...document.querySelectorAll('.inline-film')];
const filmsInView = new Set();
const motionToggle = document.querySelector('.motion-toggle');

function updateFilm(film) {
  const visible = filmsInView.has(film) && !film.closest('[hidden]');
  if (!visible || motionPaused || reducedMotion.matches || document.hidden) {
    film.pause();
    return;
  }
  if (!film.getAttribute('src')) film.src = film.dataset.src;
  if (film.paused) film.play().catch(() => {});
}

const filmObserver = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
    if (isIntersecting && intersectionRatio >= .25) filmsInView.add(target);
    else filmsInView.delete(target);
    updateFilm(target);
  });
}, { threshold: .25 });
films.forEach(film => filmObserver.observe(film));

function updateMotionPreference() {
  motionToggle.hidden = reducedMotion.matches;
  films.forEach(updateFilm);
}

motionToggle.addEventListener('click', () => {
  motionPaused = !motionPaused;
  document.documentElement.classList.toggle('motion-paused', motionPaused);
  motionToggle.querySelector('use').setAttribute('href', motionPaused ? '#i-play' : '#i-pause');
  motionToggle.querySelector('span').textContent = motionPaused ? 'Reprendre les animations' : 'Mettre les animations en pause';
  resetHeroParallax();
  updateMotionPreference();
});
document.addEventListener('visibilitychange', () => films.forEach(updateFilm));
reducedMotion.addEventListener('change', updateMotionPreference);
updateMotionPreference();

const viewer = document.querySelector('.fleet-viewer');
const photos = [...viewer.querySelectorAll('.fleet-strip a')];
const galleryPhoto = viewer.querySelector('.fleet-current');
const galleryCaption = viewer.querySelector('.fleet-name');
const galleryCount = viewer.querySelector('.fleet-count');
const expand = viewer.querySelector('.fleet-expand');
const dialog = document.querySelector('.fleet-dialog');
let selected = 0;

function selectPhoto(index) {
  const nextIndex = (index + photos.length) % photos.length;
  const nextPhoto = photos[nextIndex];
  photos[selected].removeAttribute('aria-current');
  nextPhoto.setAttribute('aria-current', 'true');
  selected = nextIndex;
  changePhoto(galleryPhoto, nextPhoto.href, nextPhoto.querySelector('img').alt);
  galleryCaption.textContent = nextPhoto.dataset.title;
  galleryCount.textContent = `${String(selected + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
}

photos.forEach((photo, index) => photo.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  selectPhoto(index);
}));
viewer.querySelector('.previous').addEventListener('click', () => selectPhoto(selected - 1));
viewer.querySelector('.next').addEventListener('click', () => selectPhoto(selected + 1));
viewer.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  selectPhoto(selected + (event.key === 'ArrowLeft' ? -1 : 1));
  if (event.target.closest('.fleet-strip')) photos[selected].focus();
});
viewer.querySelector('.gallery-controls').hidden = false;
expand.hidden = false;
expand.addEventListener('click', () => {
  const enlarged = dialog.querySelector('img');
  enlarged.src = photos[selected].href;
  enlarged.alt = galleryPhoto.alt;
  dialog.querySelector('figcaption').textContent = galleryCaption.textContent;
  dialog.showModal();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

const form = document.querySelector('.quote-form');
const status = form.querySelector('.form-status');
const send = form.querySelector('button[type=submit]');
const contact = form.elements.contact;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[\d.()\s-]{7,28}$/;
let requestId = crypto.randomUUID();

const services = form.querySelector('.chips');
const date = form.elements.date;
// Earliest loading date: today, in local time.
date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

document.querySelectorAll('[data-service]').forEach(link => link.addEventListener('click', () => {
  form.elements.prestation.value = link.dataset.service;
}));

// One field accepts a phone or an e-mail; the switch only adapts the mobile keyboard and autofill.
const contactModes = {
  tel: { type: 'tel', inputMode: 'tel', autocomplete: 'tel', placeholder: 'Votre numéro' },
  email: { type: 'email', inputMode: 'email', autocomplete: 'email', placeholder: 'nom@entreprise.fr' },
};
form.querySelectorAll('[name="contact-mode"]').forEach(radio => radio.addEventListener('change', () => {
  Object.assign(contact, contactModes[radio.value]);
  contact.setAttribute('autocomplete', contactModes[radio.value].autocomplete);
  contact.focus();
}));

// A step turns plum with a check once its required fields are filled.
const steps = [...form.querySelectorAll('.quote-step')];
function markSteps() {
  steps.forEach(step => step.classList.toggle('is-done',
    [...step.querySelectorAll('[required]')].every(field => field.value.trim() && field.checkValidity())));
}
form.addEventListener('input', () => queueMicrotask(markSteps));
form.addEventListener('change', markSteps);

form.addEventListener('input', event => {
  event.target.setCustomValidity('');
  event.target.removeAttribute('aria-invalid');
  status.textContent = '';
  requestId = crypto.randomUUID();
});

function markInvalid(field, message) {
  field.setCustomValidity(message);
  field.setAttribute('aria-invalid', 'true');
  field.reportValidity();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (send.disabled) return;

  for (const field of form.querySelectorAll('[required]')) {
    if (field.value.trim() && field.checkValidity()) continue;
    markInvalid(field, field.value.trim() ? field.validationMessage : 'Merci de renseigner ce champ.');
    return;
  }
  const value = contact.value.trim();
  if (!emailPattern.test(value) && !(phonePattern.test(value) && value.replace(/\D/g, '').length >= 7)) {
    markInvalid(contact, 'Saisissez une adresse e-mail ou un numéro de téléphone valide.');
    return;
  }

  const fields = Object.fromEntries(new FormData(form));
  const lockedFields = [...form.querySelectorAll('input, textarea')];
  lockedFields.forEach(field => { field.readOnly = true; });
  services.disabled = true;
  send.disabled = true;
  form.setAttribute('aria-busy', 'true');
  status.removeAttribute('data-error');
  status.textContent = 'Envoi en cours…';
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...fields, requestId }),
      signal: AbortSignal.timeout(18000),
    });
    // Static hosting (no /api): hand the request to the visitor's mail app instead.
    if (response.status === 404 || response.status === 405) {
      const body = `Nom ou société : ${fields.nom}\nContact : ${fields.contact}\nTrajet : ${fields.depart} → ${fields.arrivee}\nDate : ${fields.date}\nPrestation : ${fields.prestation || 'non précisée'}\nMarchandise : ${fields.marchandise}`;
      location.href = `mailto:sava.transport@orange.fr?subject=${encodeURIComponent('Demande de devis')}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Votre messagerie s’ouvre avec la demande préremplie. Il reste à l’envoyer.';
      return;
    }
    const result = await response.json();
    if (!response.ok || !result.reference) throw new Error(result.error || 'Le formulaire est temporairement indisponible.');
    form.reset();
    markSteps();
    Object.assign(contact, contactModes.tel);
    contact.setAttribute('autocomplete', 'tel');
    requestId = crypto.randomUUID();
    status.textContent = result.mode === 'preview'
      ? `Demande enregistrée dans l’aperçu. Référence ${result.reference}.`
      : `Votre demande a été transmise à SAVA. Référence ${result.reference}.`;
  } catch (error) {
    status.dataset.error = '';
    status.textContent = error.name === 'TimeoutError'
      ? 'La confirmation tarde à arriver. Vous pouvez réessayer ou appeler le 05 65 74 90 88.'
      : 'La demande n’a pas pu être confirmée. Réessayez ou appelez le 05 65 74 90 88.';
  } finally {
    lockedFields.forEach(field => { field.readOnly = false; });
    services.disabled = false;
    send.disabled = false;
    form.removeAttribute('aria-busy');
    status.focus({ preventScroll: true });
  }
});
