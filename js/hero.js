/* NOVA hero: a real 3D shoe, lit like a studio photo and turning slowly.
   The floating is CSS (@keyframes bob). This file only does the rotation.

   If anything here fails (no WebGL, no internet, file opened without a server),
   the photo underneath stays visible and still floats.                        */

const SECONDS_PER_TURN = 26;
const START = -0.45;                       // same angle as img/hero.webp, so the swap is invisible

const bob = document.querySelector('.bob');
const canvas = document.getElementById('shoe3d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!calm) {
  // Wait for the page itself first: text and photo matter more than the 3D.
  if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done, { once: true }));
  start().catch(error => console.warn('3D shoe skipped, showing the photo:', error.message));
}

async function start() {
  const [T, { GLTFLoader }] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
  ]);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, 4 / 3, 0.01, 20);
  camera.position.set(0, 0.66 * Math.sin(0.2), 0.66 * Math.cos(0.2));
  camera.lookAt(0, 0, 0);

  /* ---------- LIGHT ---------- */
  // Glowing panels around the shoe, like softboxes. They only exist as reflections.
  const studio = new T.Scene();
  studio.background = new T.Color(0x0b0d0e);
  const panel = (w, h, x, y, z, color, power) => {
    const material = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel(6, 3,  0,  6,  1, '#ffffff', 5);     // top
  panel(3, 5, -6,  2,  4, '#fff1e6', 2.6);   // front left
  panel(2, 6,  7,  1, -3, '#ff6a45', 6);     // coral edge, back right
  panel(5, 2,  2,  1,  7, '#dff5f5', 1.1);   // soft fill
  panel(8, 8,  0, -6,  0, '#123033', 0.6);   // floor
  const baker = new T.PMREMGenerator(renderer);
  scene.environment = baker.fromScene(studio, 0.03).texture;
  baker.dispose();

  const key = new T.DirectionalLight('#fff4ea', 2.2);
  key.position.set(-2, 4, 3);
  const rim = new T.DirectionalLight('#ff5a36', 3.2);
  rim.position.set(3, 1.6, -3);
  scene.add(key, rim);

  /* ---------- SHOE ---------- */
  const { scene: model } = await new GLTFLoader().loadAsync('models/nova-one.glb');
  const box = new T.Box3().setFromObject(model);
  model.position.sub(box.getCenter(new T.Vector3()));          // spin around its middle
  model.traverse(part => {
    if (!part.isMesh) return;
    for (const map of [part.material.map, part.material.normalMap, part.material.roughnessMap]) map.anisotropy = 8;
  });
  const shoe = new T.Group();
  shoe.rotation.order = 'ZXY';                                 // turn first, then tilt
  shoe.rotation.set(0, START, 0.12);
  shoe.add(model);
  scene.add(shoe);

  /* ---------- SIZE ---------- */
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));     // above 2 you pay a lot and see nothing
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(canvas);

  /* ---------- MOTION ---------- */
  let last = 0, speed = 0;
  function frame(now) {
    const seconds = Math.min((now - last) / 1000, 0.05);       // no jump after a pause
    last = now;
    speed += (1 - speed) * seconds * 1.2;                      // ease in from a standstill
    shoe.rotation.y += seconds * speed * Math.PI * 2 / SECONDS_PER_TURN;
    renderer.render(scene, camera);
  }

  await renderer.compileAsync(scene, camera);
  resize();
  bob.classList.add('live');
  canvas.addEventListener('webglcontextlost', () => bob.classList.remove('live'));
  canvas.addEventListener('webglcontextrestored', () => bob.classList.add('live'));

  // Only draw while the hero is on screen. Saves battery for the rest of the page.
  new IntersectionObserver(([hero]) => {
    renderer.setAnimationLoop(hero.isIntersecting ? frame : null);
  }).observe(canvas);
}
