/* ==========================================================================
   Noir Azur — orchestration
   Smooth scroll (Lenis) → ScrollTrigger → WebGL stage + section choreography
   ========================================================================== */
import { loadPricing, quote, euro, routeKm, routeMinutes } from './pricing.js';
import { initBooking } from './booking.js';
import { t } from './i18n.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const phoneQuery = matchMedia('(max-width: 760px)');
const isMobile = () => phoneQuery.matches;
const supportsWebGL = () => {
  try { return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')); } catch { return false; }
};

/* ---------- Smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  lenis.stop();
}
// Never slow-motion timelines on a stalled frame (WebGL warm-up, slow GPUs) — jump instead
gsap.ticker.lagSmoothing(0);
const scrollTo = (target) => {
  if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else $(target)?.scrollIntoView({ behavior: 'smooth' });
};

/** After booking, bring the whole confirmation on screen; stay still when it already is */
const showConfirmation = () => {
  const top = $('.header').offsetHeight + 12;
  const card = $('#book').getBoundingClientRect();
  const lastButton = $('#book [data-action="new"]').getBoundingClientRect();
  if (card.top >= top && lastButton.bottom <= innerHeight) return;
  const y = scrollY + card.top - top;
  if (lenis) lenis.scrollTo(y, { duration: 0.8 });
  else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
};

/* ---------- Boot ---------- */
const loaderCount = $('.loader__count');
const loaderLine = $('.loader__line span');
const progress = { v: 0, target: 0 };
const loaderTick = gsap.ticker.add(() => {
  progress.v += (progress.target - progress.v) * 0.12;
  loaderCount.textContent = String(Math.round(progress.v * 100)).padStart(3, '0');
  loaderLine.style.transform = `scaleX(${progress.v})`;
});

let stage = null;
let pricing = null;
let booking = null;

// Never hold the whole page behind the 3D car: on a slow phone network three.js + the model
// can take many seconds. LOADER_MAX ms after navigation start the page opens anyway and the car
// fades in when it is ready.
const LOADER_MAX = 2500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async function boot() {
  const pricingP = loadPricing().catch(() => null);
  const fontsP = document.fonts?.ready ?? Promise.resolve();

  const stageP = loadStage();

  const LATE = Symbol('late');
  const early = await Promise.race([stageP, sleep(Math.max(0, LOADER_MAX - performance.now())).then(() => LATE)]);
  if (early !== LATE) stage = early;

  [pricing] = await Promise.all([pricingP, fontsP]);
  progress.target = 1;
  await sleep(reduced ? 0 : 250);

  if (pricing) {
    fillFares(pricing);
    booking = initBooking($('#book'), pricing, { onDone: showConfirmation });
    initQuickQuote(pricing);
  }
  initUI();
  intro();

  if (early === LATE) attachLateStage(stageP);
})();

/** Download three.js and the hero car. Resolves to null when WebGL is missing or fails: CSS then shows a photo. */
async function loadStage() {
  if (supportsWebGL()) {
    try {
      // Dynamic import: three.js (~700 KB) downloads in parallel instead of blocking this whole script
      const { createStage } = await import('./scene.js');
      return await createStage($('#gl'), { onProgress: (p) => { progress.target = Math.max(progress.target, p * 0.92); } });
    } catch (e) { console.warn('[stage] falling back to static hero', e); }
  }
  root.classList.add('no-webgl');
  return null;
}

/** The car arrived after the page opened: wire it in now and fade it up */
async function attachLateStage(stageP) {
  stage = await stageP;
  if (!stage) return;
  attachStage();
  fadeInStage(0);
  ScrollTrigger.refresh();
}

function fadeInStage(delay) {
  stage.start();
  const ex = { v: 0 };
  return gsap.to(ex, { v: 1, duration: 2.6, delay, ease: 'power2.out', onUpdate: () => stage.setExposure(ex.v) });
}

/** Everything that needs the WebGL stage. Runs at boot, or later if the car loads after the intro. */
function attachStage() {
  initStageScroll();
  const hint = $('.van__hint');
  stage.bindDrag($('.van'), { onTurn: () => hint.classList.add('is-done') });
}

/* ---------- Intro: loader out, lights on, headline in ---------- */
function intro() {
  gsap.ticker.remove(loaderTick);
  // The header has a CSS transform transition (for hide-on-scroll). Turn it off while
  // GSAP animates it in, otherwise the two fight and the header can stay off-screen.
  const header = $('.header');
  header.style.transition = 'none';
  const tl = gsap.timeline({ defaults: { ease: 'expo.inOut' } });
  tl.to('.loader__inner', { opacity: 0, y: -20, duration: 0.6, ease: 'power2.in' })
    .to('.loader__panel--top', { yPercent: -100, duration: 1.3 }, '-=0.1')
    .to('.loader__panel--bottom', { yPercent: 100, duration: 1.3 }, '<')
    .set('.loader', { display: 'none' })
    .add(() => { document.body.classList.remove('is-loading'); lenis?.start(); }, '-=0.6');

  if (stage) fadeInStage(0.5);

  tl.from('.hero__title .word', { yPercent: 110, rotate: 4, duration: 1.4, stagger: 0.08, ease: 'expo.out' }, 1.1)
    .from('.hero .eyebrow', { opacity: 0, x: -20, duration: 1, ease: 'expo.out' }, 1.3)
    .from('.hero__lede, .hero__ctas > *', { opacity: 0, y: 24, duration: 1.2, stagger: 0.08, ease: 'expo.out' }, 1.45)
    .from('.hero__route', { opacity: 0, x: 30, duration: 1.2, ease: 'expo.out' }, 1.6)
    .from(header, {
      yPercent: -100, opacity: 0, duration: 1.2, ease: 'expo.out', clearProps: 'transform,opacity',
      onComplete: () => { header.style.transition = ''; },
    }, 1.2)
    .from('.hero__coords, .hero__scroll', { opacity: 0, duration: 1.2 }, 1.8);
}

/* ---------- Hero quick quote: price a route, then hand it to the booking form ---------- */
function initQuickQuote(cfg) {
  const form = $('.hero__quote');
  if (!form) return;
  const from = $('#q-from', form), to = $('#q-to', form);
  const go = $('.hero__quote-go', form);
  const groups = [...new Set(cfg.locations.map((l) => l.group))];
  const options = groups.map((g) => {
    const opts = cfg.locations.filter((l) => l.group === g).map((l) => `<option value="${l.id}">${l.short}</option>`).join('');
    return `<optgroup label="${t('groups')[g] ?? g}">${opts}</optgroup>`;
  }).join('');
  from.innerHTML = options; to.innerHTML = options;
  from.value = 'nce'; to.value = 'monaco';

  const refresh = () => {
    const q = quote(cfg, { from: from.value, to: to.value, cls: 'business', time: '12:00' });
    $('[data-q="price"]', form).textContent = q ? euro(q.total) : '—';
    $('[data-q="time"]', form).textContent = q ? `≈ ${routeMinutes(routeKm(cfg, from.value, to.value))} ${t('min')}` : t('pick_two');
    go.disabled = !q;
  };
  from.addEventListener('change', refresh);
  to.addEventListener('change', refresh);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!booking || from.value === to.value) return;
    booking.setRoute(from.value, to.value, { advance: true });
    scrollTo('#reserve');
  });
  refresh();
}

/* ---------- Fares in copy ---------- */
function fillFares(cfg) {
  $$('[data-fare]').forEach((el) => {
    const [from, to, cls] = el.dataset.fare.split(':');
    const q = quote(cfg, { from, to, cls, time: '12:00' });
    if (q) el.textContent = euro(q.total);
  });
  $$('[data-class-from]').forEach((el) => { const c = cfg.classById[el.dataset.classFrom]; if (c) el.textContent = euro(c.min); });
}

/* ==========================================================================
   UI
   ========================================================================== */
function initUI() {
  initDestinations();            // creates the only GSAP pin — must exist before other triggers measure
  initHeroDrift();
  if (stage) attachStage();
  initHeader();
  initMenu();
  initAnchors();
  initCursor();
  initMagnetic();
  initReveals();
  initCoast();
  initFleet();
  initVan();
  initNight();
  initServices();
  initNumbers();
  initVoices();
  initVideos();
  initMisc();
  initMobileBar();
  ScrollTrigger.refresh();
}

/* ---------- Mobile booking bar: visible after the hero, hidden over the form ---------- */
function initMobileBar() {
  const bar = $('.mbar');
  if (!bar) return;
  // IntersectionObserver (not ScrollTrigger) so it stays right when the form changes height between steps
  const hero = $('.hero'), reserve = $('#reserve');
  const covering = new Set([hero]);   // sections the bar should not cover
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const inView = e.target === hero ? e.intersectionRatio > 0.4 : e.isIntersecting;
      if (inView) covering.add(e.target); else covering.delete(e.target);
    }
    bar.classList.toggle('is-visible', covering.size === 0);
  }, { threshold: [0, 0.4] });
  io.observe(hero);
  io.observe(reserve);
  // Also stay out of the way where the page has its own call to action or contact links
  for (const sel of ['#van', '#after-dark', '.footer']) { const el = $(sel); if (el) io.observe(el); }
}

/* ---------- Hero copy drifts up and fades as the car turns away (with or without WebGL) ---------- */
function initHeroDrift() {
  gsap.to('.hero__content', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__route', { yPercent: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '60% top', scrub: true } });
}

/* ---------- WebGL stage ↔ scroll ---------- */
function initStageScroll() {
  const home = $('.stage'), dock = $('.van__stage'), canvas = $('#gl');
  let heroP = 0, vanQ = 0, vanPinned = 0, heroOn = true, vanOn = false, vanNear = false;

  const sync = () => {
    // Phones: around the van section the canvas lives inside it, next to the text, so the browser scrolls both as
    // one block. Moving a fixed canvas from JavaScript instead always lags behind the text on a real iPhone.
    const docked = isMobile() && vanNear;
    const host = docked ? dock : home;
    const moved = canvas.parentElement !== host;
    if (moved) host.prepend(canvas);

    if (vanOn || docked) stage.setMode('van', isMobile() ? vanPinned : vanQ);
    else stage.setMode('hero', heroP);
    if (moved) { measure(); stage.settle(); }

    const shouldRun = heroOn || vanOn;
    if (shouldRun && !stage.running) stage.start();
    if (!shouldRun && stage.running) stage.stop();
  };

  // Phones: tell the stage how much room the text leaves for the car (header bottom → first line of text)
  const measure = () => {
    // offsetHeight, not the on-screen position: the header slides away while scrolling down
    const header = $('.header')?.offsetHeight ?? 60, frames = {};
    const content = $('.hero__content'), first = $('.hero .eyebrow');
    if (content && first) {
      // Position inside the hero, ignoring the scroll-driven drift of the copy
      const drift = (gsap.getProperty(content, 'yPercent') / 100) * content.offsetHeight;
      const top = first.getBoundingClientRect().top - $('.hero').getBoundingClientRect().top - drift;
      frames.hero = [header / home.clientHeight, top / home.clientHeight];
    }
    if (dock.clientHeight) {
      const text = $('.van__copy').getBoundingClientRect().top - dock.getBoundingClientRect().top;
      frames.van = [(header + 8) / dock.clientHeight, (text - 14) / dock.clientHeight];
      dock.style.setProperty('--text-top', `${text}px`);     // the floor fades out where the text begins
    }
    stage.setFrames(frames);
  };
  measure();
  addEventListener('resize', debounce(() => { measure(); sync(); }, 150));

  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom top',
    onUpdate: (s) => { heroP = s.progress; sync(); },
    onToggle: (s) => { heroOn = s.isActive || s.progress < 1; sync(); },
  });
  ScrollTrigger.create({
    trigger: '.van', start: 'top bottom', end: 'bottom top',
    onUpdate: (s) => { vanQ = s.progress; sync(); },
    onToggle: (s) => {
      vanOn = s.isActive;
      home.classList.toggle('is-van', s.isActive);
      sync();
      if (!vanOn && isMobile() && vanNear) stage.settle();   // ready on its best side for the next visit
    },
  });
  ScrollTrigger.create({ trigger: '.van', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { vanPinned = s.progress; sync(); } });

  // The van downloads only for visitors who scroll towards it (about two screens before the section)
  ScrollTrigger.create({
    trigger: '.van', start: 'top 300%', end: 'max',
    onEnter: async () => {
      vanNear = true;
      sync();
      await stage.loadVan();
      if (isMobile() && vanNear && !vanOn) stage.settle();
    },
    onLeaveBack: () => { vanNear = false; sync(); },
  });

  // Tab hidden → stop rendering
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stage.stop(); else sync();
  });
}

/* ---------- Header ---------- */
function initHeader() {
  const header = $('.header');
  let last = 0;
  const onScroll = (y) => {
    header.classList.toggle('is-scrolled', y > 40);
    const menuOpen = $('.menu').classList.contains('is-open');
    header.classList.toggle('is-hidden', !menuOpen && y > 300 && y > last);
    last = y;
  };
  if (lenis) lenis.on('scroll', (e) => onScroll(e.scroll));
  else addEventListener('scroll', () => onScroll(scrollY), { passive: true });

  $$('.header__nav a').forEach((a) => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-active', s.isActive) });
  });

  const clock = $('[data-clock]');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 15000);
}

/* ---------- Menu ---------- */
function initMenu() {
  const menu = $('.menu'), burger = $('.burger');
  const imgs = $$('[data-menu-img]');
  const show = (k) => imgs.forEach((i) => i.classList.toggle('is-active', i.dataset.menuImg === k));
  show('destinations');
  const toggle = (open) => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', !open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? t('close_menu') : t('open_menu'));
    // Menu photos are only fetched the first time the menu opens (and only where they are shown)
    if (open && getComputedStyle($('.menu__media')).display !== 'none') imgs.forEach((i) => { if (i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } });
    if (open) { lenis?.stop(); gsap.fromTo('.menu__links a', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.07, duration: 1.1, ease: 'expo.out', delay: 0.35 }); }
    else lenis?.start();
  };
  burger.addEventListener('click', () => toggle(!menu.classList.contains('is-open')));
  $$('[data-menu]').forEach((a) => a.addEventListener('mouseenter', () => show(a.dataset.menu)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) toggle(false); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });
}

/* ---------- Anchors (+ booking hooks) ---------- */
function initAnchors() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2 || !$(id)) return;
    e.preventDefault();
    if (booking && a.dataset.route) { const [f, t] = a.dataset.route.split(':'); booking.setRoute(f, t); }
    if (booking && a.dataset.pickClass) booking.setClass(a.dataset.pickClass);
    scrollTo(id === '#top' ? 0 : id);
  });
}

/* ---------- Cursor ---------- */
function initCursor() {
  if (!finePointer || reduced) return;
  root.classList.add('has-cursor');
  const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
  const p = { x: innerWidth / 2, y: innerHeight / 2 }, r = { ...p };
  addEventListener('pointermove', (e) => { p.x = e.clientX; p.y = e.clientY; }, { passive: true });
  gsap.ticker.add(() => {
    r.x += (p.x - r.x) * 0.18; r.y += (p.y - r.y) * 0.18;
    dot.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
  });
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-cursor], a, button, select, input[type="range"], label.car-opt, label.chip');
    cur.classList.remove('is-hover', 'is-view');
    if (!el) return;
    if (el.dataset.cursor === 'view') { cur.classList.add('is-view'); label.textContent = el.dataset.cursorLabel || t('view'); }
    else cur.classList.add('is-hover');
  });
  document.addEventListener('pointerleave', () => { cur.style.opacity = 0; });
  document.addEventListener('pointerenter', () => { cur.style.opacity = 1; });
}

/* ---------- Magnetic buttons ---------- */
function initMagnetic() {
  if (!finePointer || reduced) return;
  $$('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const b = el.getBoundingClientRect();
      xTo((e.clientX - (b.left + b.width / 2)) * 0.28);
      yTo((e.clientY - (b.top + b.height / 2)) * 0.38);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ---------- Generic reveals ---------- */
function initReveals() {
  if (reduced) return;
  // Phones: the van section arrives as one solid block, so nothing in it moves against the car
  const revealed = (sel) => $$(sel).filter((el) => !(isMobile() && el.closest('.van')));
  revealed('.section .eyebrow, .dest .eyebrow, .van .eyebrow, .final .eyebrow').forEach((el) => {
    gsap.from(el.querySelector('.eyebrow__line'), { scaleX: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    gsap.from(el, { opacity: 0, x: -14, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  revealed('.h2, .final__title').forEach((el) => {
    gsap.from(el, { opacity: 0, y: 60, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  revealed('.section-head__lede, .van__lede, .reserve__assure, .book, .voices__nav, .final__ctas, .footer__grid > div').forEach((el) => {
    gsap.from(el, { opacity: 0, y: 30, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  $$('.reveal-img').forEach((el) => {
    gsap.to(el, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.from(el.querySelector('img'), { scale: 1.4, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  gsap.fromTo('.reserve__bg img', { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.reserve', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.footer__word', { yPercent: 40, opacity: 0, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: '.footer__word', start: 'top 95%' } });
}
if (reduced) $$('.reveal-img').forEach((el) => { el.style.clipPath = 'none'; });

/* ---------- Manifesto: word-by-word light-up ---------- */
function initCoast() {
  const svg = $$('.coast__svg').find((el) => getComputedStyle(el).display !== 'none');
  if (!svg || reduced) return;   // reduced motion: the line is shown already drawn, with no travelling light
  const path = $('.coast__path', svg), glow = $('.coast__glow', svg), sea = $('.coast__sea', svg);
  const car = $('.coast__car', svg);
  const pts = $$('.coast__pt', svg), rings = $$('.coast__ring', svg), lbls = $$('.coast__lbl', svg);
  const len = path.getTotalLength();

  // Where along the line each city sits (0..1), so its ring can pulse as the light passes
  const at = pts.map((c) => {
    const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy');
    let best = 0, bestD = Infinity;
    for (let l = 0; l <= len; l += 2) {
      const q = path.getPointAtLength(l), d = (q.x - cx) ** 2 + (q.y - cy) ** 2;
      if (d < bestD) { bestD = d; best = l; }
    }
    return best / len;
  });
  const pulse = (i) => gsap.fromTo(rings[i], { attr: { r: 6 }, opacity: 0.9 }, { attr: { r: 22 }, opacity: 0, duration: 1.6, ease: 'power2.out' });

  // The light: a soft headlight travelling Cannes → Monaco, then fading out and starting again
  const drive = { p: 0 };
  let last = 0;
  const loop = gsap.to(drive, {
    p: 1, duration: 7, ease: 'none', repeat: -1, repeatDelay: 1.4, paused: true,
    onUpdate: () => {
      const q = path.getPointAtLength(drive.p * len);
      car.setAttribute('transform', `translate(${q.x} ${q.y})`);
      car.style.opacity = Math.min(1, drive.p * 12, (1 - drive.p) * 12);
      at.forEach((a, i) => { if (last < a && drive.p >= a) pulse(i); });
      last = drive.p;
    },
    onRepeat: () => { last = 0; },
  });

  gsap.set([path, glow], { strokeDasharray: len, strokeDashoffset: len });
  gsap.set([...pts, ...lbls, sea], { opacity: 0 });
  gsap.timeline({ scrollTrigger: { trigger: '.coast__map', start: 'top 75%', once: true } })
    .to([path, glow], { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' })
    .to(sea, { opacity: 1, duration: 2.2, ease: 'power1.out' }, 0.3)
    .to(pts, { opacity: 1, duration: 0.5, stagger: 1 }, 0)            // dots appear as the line reaches them
    .add(() => rings.forEach((r, i) => gsap.delayedCall(i, () => pulse(i))), 0)
    .to(lbls, { opacity: 1, duration: 0.8, stagger: 0.25 }, 0.4)
    .from('.coast__quote > :not(br)', { opacity: 0, y: 30, duration: 1.4, stagger: 0.35, ease: 'expo.out' }, 0.9)
    .add(() => {
      // Only run the light while the section is on screen
      ScrollTrigger.create({ trigger: '.coast', start: 'top bottom', end: 'bottom top', onToggle: (self) => (self.isActive ? loop.play() : loop.pause()) });
      if (ScrollTrigger.isInViewport($('.coast'))) loop.play();
    });
}

/* ---------- Destinations: vertical scroll → horizontal travel ---------- */
function initDestinations() {
  const sec = $('.dest'), pin = $('.dest__pin'), track = $('.dest__track'), bar = $('.dest__progress span');
  const mm = gsap.matchMedia();
  mm.add('(min-width: 761px)', () => {
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: sec, pin, start: 'top top', end: () => '+=' + dist(), scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; },
      },
    });
    // Inner parallax on each image as it travels
    $$('.dcard__img img', track).forEach((img) => {
      gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.dcard'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    return () => gsap.set(track, { clearProps: 'transform' });
  });
}

/* ---------- Fleet: line drawings ---------- */
function initFleet() {
  $$('.fcar').forEach((row) => {
    const paths = $$('.draw', row);
    paths.forEach((p) => {
      const len = p.getTotalLength ? p.getTotalLength() : 1000;
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = reduced ? 0 : len;
    });
    if (!reduced) {
      gsap.to(paths, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut', stagger: 0.15, scrollTrigger: { trigger: row, start: 'top 85%' } });
      gsap.from(row, { opacity: 0, y: 40, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: row, start: 'top 92%' } });
      row.addEventListener('mouseenter', () => {
        gsap.fromTo(paths, { strokeDashoffset: (i, el) => el.getTotalLength() }, { strokeDashoffset: 0, duration: 1.6, ease: 'power3.inOut', stagger: 0.08, overwrite: true });
      });
    }
    if (!row.dataset.class) return;          // the tailor-made card is a normal link to the booking form
    row.addEventListener('click', () => {
      booking?.setClass(row.dataset.class);
      scrollTo('#reserve');
    });
    row.style.cursor = 'pointer';
  });
}

/* ---------- Van: drag to turn ---------- */
function initVan() {
  if (!reduced && !isMobile()) {
    gsap.from('.van__specs > div', { opacity: 0, y: 30, stagger: 0.1, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.van', start: 'top 30%' } });
  }
}

/* ---------- After dark: window expands to full-bleed film ---------- */
function initNight() {
  const frame = $('.night__frame'), video = $('.night__video');
  if (reduced) { frame.style.clipPath = 'none'; return; }
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.night', start: 'top top', end: 'bottom bottom', scrub: 0.6 } });
  // Phones only scale the rounded frame: animating a clip-path over a playing video repaints it on every frame
  if (isMobile()) tl.fromTo(frame, { scale: 0.88 }, { scale: 1.1, ease: 'none', duration: 0.6 });
  else {
    tl.fromTo(frame, { clipPath: 'inset(22% 30% 22% 30% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', duration: 0.6 })
      .fromTo(video, { scale: 1.25 }, { scale: 1, ease: 'none', duration: 0.6 }, 0);
  }
  tl
    .from('.night__title > *', { opacity: 0, y: 40, stagger: 0.12, duration: 0.3 }, 0.25)
    .to({}, { duration: 0.2 });
  gsap.from('.night .eyebrow', { opacity: 0, scrollTrigger: { trigger: '.night', start: 'top 40%' } });
}

/* ---------- Services: spotlight follows the pointer ---------- */
function initServices() {
  $$('.svc').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const b = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - b.left}px`);
      card.style.setProperty('--my', `${e.clientY - b.top}px`);
    });
  });
  if (!reduced) gsap.from('.svc', { opacity: 0, y: 50, duration: 1.4, ease: 'expo.out', stagger: { each: 0.08, grid: 'auto' }, scrollTrigger: { trigger: '.svc-grid', start: 'top 85%' } });
}

/* ---------- Numbers ---------- */
function initNumbers() {
  $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count;
    if (reduced) { el.textContent = to; return; }
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: 2.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => { el.textContent = Math.round(o.v); } });
  });
}

/* ---------- Voices ---------- */
function initVoices() {
  const items = $$('.voice'), count = $('.voices__count b');
  if (!items.length) return;   // reviews hidden (config/site.php show_reviews)
  let i = 0, timer;
  const show = (n) => {
    i = (n + items.length) % items.length;
    items.forEach((v, k) => v.classList.toggle('is-active', k === i));
    count.textContent = String(i + 1).padStart(2, '0');
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => show(i + 1), 8000); };
  $('[data-voice="prev"]').addEventListener('click', () => { show(i - 1); auto(); });
  $('[data-voice="next"]').addEventListener('click', () => { show(i + 1); auto(); });
  auto();
}

/* ---------- Videos: play only while visible ---------- */
function initVideos() {
  // Phones get a portrait cut of the clip (sharper and ~1 MB instead of ~2.8 MB). Safe to swap: preload="none".
  if (isMobile()) {
    $$('video[data-src-phone]').forEach((v) => { v.poster = v.dataset.posterPhone || v.poster; v.src = v.dataset.srcPhone; });
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting) { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); }
      else v.pause();
    });
  }, { rootMargin: '200px 0px' });
  $$('video').forEach((v) => io.observe(v));
}

/* ---------- Misc ---------- */
function initMisc() {
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  // Width only: phones fire `resize` whenever the browser toolbar slides, and re-measuring the page mid-scroll stutters
  let width = innerWidth;
  addEventListener('resize', debounce(() => {
    if (innerWidth === width) return;
    width = innerWidth;
    ScrollTrigger.refresh();
  }, 250));
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
