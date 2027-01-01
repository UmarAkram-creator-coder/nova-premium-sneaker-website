/* NOVA story shoe: the same 3D shoe, but scroll turns it and every line recolors it.
   js/scroll.js decides WHICH color (data-way on .journey) and how far the story is (--t).
   This file only draws it. Without 3D, the four photos underneath do the color change.   */
import { buildShoe } from './shoe.js';

const START = Math.PI + 0.38;              // same angle as img/way-*.webp
const TILT = -0.1;

// One blue texture becomes four colors. hue: 0 to 1, then how much saturation and brightness to keep.
const WAYS = {
  midnight: [-1, 1, 1],                    // -1 = leave the original blue alone
  ocean:    [0.505, 0.97, 0.98],
  forest:   [0.385, 0.55, 0.60],
  ember:    [0.040, 0.93, 1.32],
};
const names = Object.keys(WAYS);
const journey = document.querySelector('.journey');

// Runs on the graphics card for every pixel: find the blue knit, repaint it, leave laces and foam alone.
const RECOLOR = /* glsl */`
  uniform vec3 ways[4];
  uniform vec4 blend;
  vec3 toHsv(vec3 c) {
    vec4 K = vec4(0., -1. / 3., 2. / 3., -1.);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-5)), d / (q.x + 1e-5), q.x);
  }
  vec3 toRgb(vec3 c) {
    vec3 p = abs(fract(c.xxx + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.);
    return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y);
  }
  vec3 recolor(vec3 linear) {
    vec3 hsv = toHsv(pow(linear, vec3(1. / 2.2)));
    float knit = clamp((hsv.y - .25) / .2, 0., 1.) * clamp((.16 - abs(hsv.x - .57)) / .05, 0., 1.);
    vec3 paint = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec3 w = ways[i];
      vec3 c = w.x < 0. ? linear : pow(toRgb(vec3(w.x, min(hsv.y * w.y, 1.), min(hsv.z * w.z, 1.))), vec3(2.2));
      paint += c * blend[i];
    }
    return mix(linear, paint, knit);
  }`;

async function start() {
  const { T, shoe, material, play } = await buildShoe(document.getElementById('story3d'), { distance: 0.6, tilt: TILT, turn: START });

  const knit = await new T.TextureLoader().loadAsync('models/knit-midnight.webp');
  knit.flipY = false;                      // 3D models store pictures upside down compared to the web
  knit.colorSpace = T.SRGBColorSpace;
  knit.wrapS = knit.wrapT = T.RepeatWrapping;
  knit.anisotropy = 8;
  material.map = knit;

  const blend = new T.Vector4();
  const amounts = names.map(name => Number(name === journey.dataset.way));
  blend.fromArray(amounts);
  material.onBeforeCompile = shader => {
    shader.uniforms.ways = { value: names.map(name => new T.Vector3(...WAYS[name])) };
    shader.uniforms.blend = { value: blend };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + RECOLOR)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = recolor(diffuseColor.rgb);');
  };

  let drift = 0, turn = 0;
  await play(document.querySelector('.stage .bob'), seconds => {
    // Each color chases its goal: 1 for the current one, 0 for the rest. Changing your mind halfway is fine.
    const k = 1 - Math.exp(-seconds * 5);
    names.forEach((name, i) => { amounts[i] += (Number(name === journey.dataset.way) - amounts[i]) * k; });
    blend.fromArray(amounts);

    // Scroll gives one full turn. The slow drift keeps it alive when you stop.
    drift += seconds * 0.16;
    const goal = Number(journey.style.getPropertyValue('--t')) * Math.PI * 2;
    turn += (goal - turn) * k;
    shoe.rotation.y = START + turn + drift;
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // Load it only when the visitor is about two screens away.
  new IntersectionObserver(([view], watcher) => {
    if (!view.isIntersecting) return;
    watcher.disconnect();
    start().catch(error => console.warn('3D story shoe skipped, showing photos:', error.message));
  }, { rootMargin: '200% 0px' }).observe(journey);
}
