/* NOVA closing background: the shoe's knit as a grid of dots, lit by a star.
   Dots near the star grow and glow. The star leans gently toward the mouse;
   without a mouse (phones) it wanders on its own.                          */
{
  const section = document.querySelector('.closing');
  const canvas = section.querySelector('canvas');
  const pen = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LEAN = 0.5;                                            // 0 = ignores the mouse, 1 = sits right under it
  const GLOW = ['#ff6552', '#ff8a68', '#ffb48a', '#ffdcb8'];   // from the edge of the light to its core

  let width, height, cell, home, star, mouse = null;

  function resize() {
    const sharp = Math.min(devicePixelRatio, 1.5);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * sharp;
    canvas.height = height * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    cell = Math.min(34, Math.max(20, width / 46));
    home = { x: width * 0.74, y: height * 0.36 };
    star = star || { ...home };
    draw(0);
  }

  function draw(time) {
    const reach = Math.max(width, height) * 0.42;              // how far the light travels
    const groups = GLOW.map(() => new Path2D());               // one path per color: 4 fills instead of 1500
    for (let row = 0, y = 0; y < height + cell; row++, y += cell * 0.87) {
      for (let x = row % 2 ? cell / 2 : 0; x < width + cell; x += cell) {
        const far = Math.hypot(x - star.x, y - star.y) / reach;
        const light = Math.exp(-far * far * 2.2);              // 1 at the star, fading smoothly to 0
        const ripple = Math.sin(far * 11 - time * 1.5) * 0.1 * light;
        const size = cell * (0.07 + 0.4 * Math.max(0, light + ripple));
        const path = groups[Math.min(GLOW.length - 1, Math.floor(light * GLOW.length))];
        path.moveTo(x + size, y);
        path.arc(x, y, size, 0, Math.PI * 2);
      }
    }
    pen.clearRect(0, 0, width, height);
    groups.forEach((path, i) => { pen.fillStyle = GLOW[i]; pen.fill(path); });
  }

  let id = 0, last = 0;
  function frame(now) {
    const seconds = Math.min((now - last) / 1000, 0.05);
    const time = now / 1000;
    last = now;
    const goal = mouse
      ? { x: home.x + (mouse.x - home.x) * LEAN, y: home.y + (mouse.y - home.y) * LEAN }
      : { x: home.x + Math.sin(time * 0.4) * width * 0.08, y: home.y + Math.cos(time * 0.31) * height * 0.08 };
    const ease = 1 - Math.exp(-seconds * 2.2);                 // closes the same share of the gap every moment
    star.x += (goal.x - star.x) * ease;
    star.y += (goal.y - star.y) * ease;
    draw(time);
    id = requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(canvas);
  if (!calm) {
    section.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const box = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - box.left, y: e.clientY - box.top };
    });
    section.addEventListener('pointerleave', () => { mouse = null; });
    new IntersectionObserver(([view]) => {                     // runs only while you can see it
      cancelAnimationFrame(id);
      if (view.isIntersecting) id = requestAnimationFrame(frame);
    }).observe(section);
  }
}
