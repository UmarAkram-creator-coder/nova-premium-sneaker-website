/* NOVA hero: a real 3D shoe, lit like a studio photo and turning slowly.
   The floating is CSS (@keyframes bob). This file only does the rotation.

   If anything here fails (no WebGL, no internet, file opened without a server),
   the photo underneath stays visible and still floats.                        */
import { buildShoe } from './shoe.js';

const SECONDS_PER_TURN = 26;
const START = -0.45;                       // same angle as img/hero.webp, so the swap is invisible

async function start() {
  const { shoe, play } = await buildShoe(document.getElementById('shoe3d'), { knit: 'models/knit-street.webp', turn: START });
  let speed = 0;
  await play(document.querySelector('.hero .bob'), seconds => {
    speed += (1 - speed) * seconds * 1.2;                      // ease in from a standstill
    shoe.rotation.y += seconds * speed * Math.PI * 2 / SECONDS_PER_TURN;
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // Wait for the page itself first: text and photo matter more than the 3D.
  if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done, { once: true }));
  start().catch(error => console.warn('3D shoe skipped, showing the photo:', error.message));
}
