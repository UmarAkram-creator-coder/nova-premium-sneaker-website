/* NOVA cursor trail: a short comet tail behind the normal cursor.
   Each dot chases the one in front of it. Real mouse only, never on touch screens. */
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  const DOTS = 10;
  const tail = document.createElement('div');
  tail.className = 'tail';
  tail.setAttribute('aria-hidden', 'true');
  const dots = Array.from({ length: DOTS }, (_, i) => {
    const el = document.createElement('i');
    el.style.opacity = (0.5 * (1 - i / DOTS)).toFixed(2);
    tail.append(el);
    return { el, x: 0, y: 0, size: 1 - i / (DOTS + 2) };
  });
  document.body.append(tail);

  const mouse = { x: 0, y: 0 };
  let id = 0, last = 0, seen = false;

  function frame(now) {
    const ease = 1 - Math.exp(-Math.min((now - last) / 1000, 0.05) * 32);
    last = now;
    let lead = mouse, moving = false;
    for (const dot of dots) {
      dot.x += (lead.x - dot.x) * ease;
      dot.y += (lead.y - dot.y) * ease;
      dot.el.style.transform = `translate(${dot.x.toFixed(1)}px, ${dot.y.toFixed(1)}px) scale(${dot.size.toFixed(2)})`;
      if (Math.abs(lead.x - dot.x) + Math.abs(lead.y - dot.y) > 0.3) moving = true;
      lead = dot;
    }
    tail.classList.toggle('on', moving);                       // caught up with the cursor: fade away
    id = moving ? requestAnimationFrame(frame) : 0;            // and stop working until it moves again
  }

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!seen) { seen = true; for (const dot of dots) { dot.x = mouse.x; dot.y = mouse.y; } }
    tail.classList.toggle('hot', Boolean(e.target.closest?.('a, button')));
    if (!id) { last = performance.now(); id = requestAnimationFrame(frame); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { seen = false; tail.classList.remove('on'); });
}
