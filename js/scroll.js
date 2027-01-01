/* NOVA scroll system
   1. Reveal    elements animate once as they enter the viewport
   2. Scenes    tall pinned sections report their progress (0 to 1)
   3. Parallax  images drift inside their frame
   4. Nav       glass after the first scroll, and the current link           */
{
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

  /* ---------- 1. REVEAL ---------- */

  // Split headings into words, so each word can rise on its own.
  if (!calm) {
    for (const h of $$('[data-reveal=words]')) {
      const words = h.textContent.trim().split(/\s+/);
      h.textContent = '';
      words.forEach((word, i) => {
        const outer = document.createElement('span');
        const inner = document.createElement('span');
        outer.className = 'w';
        outer.style.setProperty('--i', i);
        inner.textContent = word;
        outer.append(inner);
        h.append(outer, ' ');
      });
    }
  }

  // data-stagger="110": every reveal inside waits 110ms longer than the one before.
  for (const group of $$('[data-stagger]')) {
    $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--d', i * group.dataset.stagger + 'ms'));
  }

  function countUp(el) {
    const end = Number(el.dataset.count), start = performance.now(), time = 1300;
    requestAnimationFrame(function tick(now) {
      const t = clamp((now - start) / time);
      el.textContent = Math.round(end * (1 - (1 - t) ** 4));   // fast, then settles
      if (t < 1) requestAnimationFrame(tick);
    });
  }

  // IntersectionObserver tells us when something is on screen, so we never measure it on scroll.
  const revealer = new IntersectionObserver(entries => {
    for (const { isIntersecting, boundingClientRect, target } of entries) {
      const passed = boundingClientRect.bottom < 0;            // jumped past it with a nav link
      if (!isIntersecting && !passed) continue;
      target.classList.add('in');
      if (isIntersecting && !calm) $$('[data-count]', target).forEach(countUp);
      revealer.unobserve(target);                              // play once, then stop watching
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('[data-reveal]').forEach(el => revealer.observe(el));

  /* ---------- 2. SCENES ---------- */

  const hero = document.querySelector('.hero');
  const star = document.querySelector('.star');
  const spin = document.querySelector('.spin');
  const steps = $$('.steps li');

  // How far we are through a tall section: 0 when it pins, 1 when it lets go.
  function progress(section) {
    const { top, height } = section.getBoundingClientRect();
    return clamp(-top / Math.max(1, height - innerHeight));
  }

  let starStart = 0;
  function drawHero() {
    const p = progress(hero);
    hero.style.setProperty('--p', p.toFixed(4));
    hero.classList.toggle('gone', p > .2);
    if (!p) { star.style.removeProperty('--r'); starStart = 0; return; }
    const css = getComputedStyle(hero);
    const x = css.getPropertyValue('--cx') / 100, y = css.getPropertyValue('--cy') / 100;   // star center, 0 to 1
    if (!starStart) starStart = parseFloat(getComputedStyle(star).clipPath.slice(7)) || innerWidth * .2;
    const full = Math.hypot(innerWidth * Math.max(x, 1 - x), innerHeight * Math.max(y, 1 - y)) + 4;   // center to the farthest corner
    star.style.setProperty('--r', starStart + (full - starStart) * clamp(p / .85) ** 2 + 'px');
  }

  const canvas = document.getElementById('turntable');
  const pen = canvas.getContext('2d');
  const FRAMES = 40, frames = [];
  let wanted = 0, shown = -1;

  function drawFrame() {
    // Still loading? Use the nearest frame that is ready.
    let best = -1;
    frames.forEach((img, i) => {
      if (img.ready && (best < 0 || Math.abs(i - wanted) < Math.abs(best - wanted))) best = i;
    });
    if (best < 0 || best === shown) return;
    const img = frames[best];
    if (shown < 0) { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; }
    shown = best;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(img, 0, 0);
  }

  function loadFrames() {
    for (let i = 0; i < (calm ? 1 : FRAMES); i++) {
      const img = frames[i] = new Image();
      img.onload = () => { img.ready = true; drawFrame(); };
      img.src = `img/spin/${String(i).padStart(2, '0')}.webp`;
    }
  }
  if (document.readyState === 'complete') loadFrames(); else addEventListener('load', loadFrames);

  function drawSpin() {
    const p = progress(spin);
    wanted = Math.round(clamp((p - .06) / .88) * (FRAMES - 1));
    const active = Math.min(2, Math.floor(p * 3));
    steps.forEach((li, i) => li.classList.toggle('on', calm || i === active));
    drawFrame();
  }

  /* ---------- 3. PARALLAX ---------- */

  const drifting = new Set();
  const drifter = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? drifting.add(e.target) : drifting.delete(e.target);
    requestUpdate();
  });
  if (!calm) $$('[data-parallax]').forEach(img => drifter.observe(img.parentElement));

  function drawParallax() {
    for (const frame of drifting) {
      const img = frame.querySelector('[data-parallax]');
      const { top, height } = frame.getBoundingClientRect();
      const t = clamp((top + height / 2) / innerHeight - .5, -1, 1);   // 0 at the middle of the screen
      img.style.transform = `translateY(${(t * -img.dataset.parallax).toFixed(1)}px)`;
    }
  }

  /* ---------- 4. NAV ---------- */

  const nav = document.getElementById('nav');
  const links = $$('nav a', nav);
  const targets = links.map(a => document.querySelector(a.getAttribute('href')));

  function drawNav() {
    nav.classList.toggle('glass', scrollY > 24);
    let current = -1;                                          // the last section whose top has passed mid-screen
    targets.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight / 2) current = i; });
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }

  /* ---------- ONE LOOP ---------- */

  // Scroll can fire many times per frame. We do the work once per frame.
  let queued = false;
  function requestUpdate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!calm) { drawHero(); drawParallax(); }
      drawSpin();
      drawNav();
    });
  }
  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', () => { star.style.removeProperty('--r'); starStart = 0; requestUpdate(); });
  requestUpdate();
}
