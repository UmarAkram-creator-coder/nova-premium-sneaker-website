/* NOVA scroll system
   1. Reveal    elements animate once as they enter the viewport
   2. Scenes    tall pinned sections report their progress (0 to 1)
   3. Depth     far layers scroll slower, near layers scroll faster
   4. Nav       glass after the first scroll, and the current link
   5. Loop      one smoothed scroll position drives everything above          */
{
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

  /* ---------- 1. REVEAL ---------- */

  // Split text into words, so each word can rise on its own. Keeps <em> around accent words.
  if (!calm) {
    for (const el of $$('[data-reveal=words], [data-split]')) {
      let i = 0;
      for (const node of [...el.childNodes]) {
        const accent = node.nodeName === 'EM';
        const parts = node.textContent.trim().split(/\s+/).filter(Boolean).flatMap(word => {
          const outer = document.createElement('span');
          const inner = document.createElement(accent ? 'em' : 'span');
          const rise = document.createElement('span');
          outer.className = 'w';
          outer.style.setProperty('--i', i++);
          inner.textContent = word;
          rise.append(inner);
          outer.append(rise);
          return [outer, ' '];
        });
        node.replaceWith(...parts);
      }
    }
  }

  // data-stagger="110": every reveal inside waits 110ms longer than the one before.
  for (const group of $$('[data-stagger]')) {
    $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--d', i * group.dataset.stagger + 'ms'));
  }

  function countUp(el) {
    const end = Number(el.dataset.count), start = performance.now(), time = 1800;
    el.textContent = 0;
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
  $$('[data-reveal]').forEach(el => { if (!el.closest('[data-together], .stats')) revealer.observe(el); });

  // Full-screen sections: wait until the section reaches mid-screen, then play everything as one scene.
  const director = new IntersectionObserver(entries => {
    for (const { isIntersecting, boundingClientRect, target } of entries) {
      if (!isIntersecting && boundingClientRect.bottom >= 0) continue;
      $$('[data-reveal]', target).forEach((el, i) => {
        if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', i * 130 + 'ms');
        el.classList.add('in');
      });
      director.unobserve(target);
    }
  }, { rootMargin: '0px 0px -45% 0px' });
  $$('[data-together]').forEach(section => director.observe(section));

  // The mesh mask is only needed while it opens. Dropping it afterwards keeps scrolling smooth.
  $$('[data-reveal=mesh]').forEach(el => el.addEventListener('animationend', () => el.classList.add('done')));

  /* ---------- 2. SCENES ---------- */

  const hero = document.querySelector('.hero');
  const star = document.querySelector('.star');

  // A mouse wheel moves the page in jumps. `lag` is how far our smoothed scroll is behind the real one,
  // so adding it to a position gives the place where things WOULD be if scrolling were perfectly smooth.
  let lag = 0;
  const topOf = el => el.getBoundingClientRect().top + lag;

  // How far we are through a tall section: 0 when it pins, 1 when it lets go.
  const progress = section => clamp(-topOf(section) / Math.max(1, section.offsetHeight - innerHeight));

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

  // Color shift: four colors share the scroll equally, and blend around each border.
  const shift = document.querySelector('.shift');
  const ways = $$('.stack img', shift);
  const names = $$('.names span', shift), labels = $$('.track li', shift);
  const bar = shift.querySelector('.bar');

  function drawShift() {
    const p = progress(shift);
    const spot = clamp(p * ways.length - .5, 0, ways.length - 1);   // 0 = first color, 1 = second, 1.5 = halfway between 2nd and 3rd
    const from = Math.min(Math.floor(spot), ways.length - 2), to = from + 1;

    // Hold each color still for a moment, blend only in the middle half, and ease both ends.
    const t = clamp((spot - from - .25) / .5);
    const blend = t * t * (3 - 2 * t);
    const mix = key => `color-mix(in oklab, ${ways[to].dataset[key]} ${(blend * 100).toFixed(1)}%, ${ways[from].dataset[key]})`;

    shift.style.setProperty('--bg', mix('bg'));
    shift.style.setProperty('--glow', mix('glow'));
    shift.style.setProperty('--p', p.toFixed(4));
    ways.forEach((img, i) => { img.style.opacity = i <= from ? 1 : i === to ? blend : 0; });

    const now = blend < .5 ? from : to;
    names.forEach((el, i) => { el.classList.toggle('on', i === now); el.classList.toggle('past', i < now); });
    labels.forEach((el, i) => el.classList.toggle('on', i === now));
    bar.setAttribute('aria-valuenow', Math.round(p * 100));
  }

  // Story: a line appears when it rises past 74% of the screen, and hands its color to the shoe.
  const journey = document.querySelector('.journey');
  const story = document.querySelector('.story'), stats = document.querySelector('.stats');
  const lines = $$('.say', story);
  const ORDER = ['midnight', 'ocean', 'forest', 'ember'];
  let timer = 0, counted = false;

  function drawJourney() {
    const tops = lines.map(line => topOf(line) / innerHeight);
    const statsTop = topOf(stats) / innerHeight;
    const now = tops.findLastIndex(top => top < .74);

    const glide = clamp((1 - statsTop) / .9);
    journey.style.setProperty('--t', progress(story).toFixed(4));
    journey.style.setProperty('--s', (glide * glide * (3 - 2 * glide)).toFixed(4));
    lines.forEach((line, i) => {
      if (i <= now) line.classList.add('in');                  // once revealed, it stays
      line.classList.toggle('past', i < now);
      line.classList.toggle('high', tops[i] < .46);
    });

    // All three counters start together, once the section has almost filled the screen.
    if (statsTop < .15 && !counted) {
      counted = true;
      $$('[data-reveal]', stats).forEach(el => el.classList.add('in'));
      if (!calm) $$('[data-count]', stats).forEach(countUp);
    }

    // In the stats there are no lines left to pick a color, so a clock does it.
    const counting = statsTop < .4;
    if (!counting) journey.dataset.way = lines[Math.max(0, now)].dataset.way;
    if (counting && !timer && !calm) timer = setInterval(nextWay, 2600);
    if (!counting && timer) timer = clearInterval(timer) || 0;
  }
  function nextWay() {
    journey.dataset.way = ORDER[(ORDER.indexOf(journey.dataset.way) + 1) % ORDER.length];
  }

  // Closing: the edge of the star rises and flattens as the section arrives.
  const closing = document.querySelector('.closing');
  function drawClosing() {
    closing.style.setProperty('--in', clamp(1 - topOf(closing) / innerHeight).toFixed(4));
  }

  /* ---------- 3. DEPTH ---------- */

  // Look out of a car window: the trees rush past, the mountains barely move.
  // data-speed="0.6" is a mountain, data-speed="1.2" is a tree.
  const layers = $$('[data-speed]').map(el => ({
    el, speed: Number(el.dataset.speed), section: el.closest('section'),
  }));
  const visible = new Set();
  const watcher = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    requestUpdate();
  });
  if (!calm) new Set(layers.map(l => l.section)).forEach(s => watcher.observe(s));

  function drawDepth() {
    // Read every position first, then write. Mixing the two makes the browser recalculate each time.
    const tops = new Map([...visible].map(s => [s, topOf(s)]));
    for (const { el, speed, section } of layers) {
      if (!tops.has(section)) continue;
      // 0 when the section fills the screen, so the layout is exactly as designed at that moment.
      const shift = clamp(tops.get(section), -innerHeight, innerHeight) * (speed - 1);
      el.style.translate = `0 ${shift.toFixed(1)}px`;          // `translate` leaves `transform` free for reveals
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

  /* ---------- 5. LOOP ---------- */

  // Only scenes near the screen do any work.
  const scenes = [[hero, drawHero], [shift, drawShift], [journey, drawJourney], [closing, drawClosing]];
  const near = new Set();
  const stagehand = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? near.add(e.target) : near.delete(e.target);
    if (!near.has(journey)) timer = clearInterval(timer) || 0;
    requestUpdate();
  }, { rootMargin: '25% 0px' });
  scenes.forEach(([section]) => stagehand.observe(section));

  // Each frame closes part of the gap between the smoothed scroll and the real one: fast at first, soft at the end.
  const SMOOTH = 11;                                           // higher = snappier, lower = more floaty
  let smoothY = scrollY, last = 0, running = false;
  function frame(now) {
    const seconds = Math.min((now - last) / 1000, .05);
    last = now;
    smoothY += (scrollY - smoothY) * (1 - Math.exp(-seconds * SMOOTH));
    smoothY = clamp(smoothY, scrollY - innerHeight * .6, scrollY + innerHeight * .6);   // after a big jump, catch up at once
    if (calm || Math.abs(scrollY - smoothY) < .4) smoothY = scrollY;
    lag = scrollY - smoothY;

    for (const [section, draw] of scenes) if (near.has(section) && !(calm && section === hero)) draw();
    if (!calm) drawDepth();
    drawNav();
    running = lag !== 0;
    if (running) requestAnimationFrame(frame);
  }
  function requestUpdate() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', () => { star.style.removeProperty('--r'); starStart = 0; requestUpdate(); });
  requestUpdate();
}
