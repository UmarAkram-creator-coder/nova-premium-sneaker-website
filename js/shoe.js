/* NOVA 3D studio: one shoe, one set of lights, used by js/hero.js and js/story.js.
   buildShoe(canvas) gives back everything a scene needs to draw it.               */

export async function buildShoe(canvas, { knit, distance = 0.66, tilt = 0.12, turn = 0 } = {}) {
  const [T, { GLTFLoader }] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
  ]);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, 4 / 3, 0.01, 20);
  camera.position.set(0, distance * Math.sin(0.2), distance * Math.cos(0.2));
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
  // The model has the shape and the surface detail. The knit color is its own file, so each scene loads only the one it shows.
  const [{ scene: model }, color] = await Promise.all([
    new GLTFLoader().loadAsync('models/nova-one.glb'),
    new T.TextureLoader().loadAsync(knit),
  ]);
  color.flipY = false;                                         // 3D models store pictures upside down compared to the web
  color.colorSpace = T.SRGBColorSpace;
  const box = new T.Box3().setFromObject(model);
  model.position.sub(box.getCenter(new T.Vector3()));          // spin around its middle
  let material;
  model.traverse(part => { if (part.isMesh) material = part.material; });
  material.map = color;
  for (const map of [material.map, material.normalMap, material.roughnessMap]) map.anisotropy = 8;

  const shoe = new T.Group();
  shoe.rotation.order = 'ZXY';                                 // turn first, then tilt
  shoe.rotation.set(0, turn, tilt);
  shoe.add(model);
  scene.add(shoe);

  /* ---------- SIZE ---------- */
  const draw = () => renderer.render(scene, camera);
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));     // above 2 you pay a lot and see nothing
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    draw();
  }

  // Call once the scene is ready. `holder` swaps its photo for the 3D shoe; `frame` runs only while it is on screen.
  async function play(holder, frame) {
    await renderer.compileAsync(scene, camera);
    resize();
    new ResizeObserver(resize).observe(canvas);
    holder.classList.add('live');
    canvas.addEventListener('webglcontextlost', () => holder.classList.remove('live'));
    canvas.addEventListener('webglcontextrestored', () => holder.classList.add('live'));
    let last = 0;
    const tick = now => {
      const seconds = Math.min((now - last) / 1000, 0.05);     // no jump after a pause
      last = now;
      frame(seconds);
      draw();
    };
    new IntersectionObserver(([view]) => renderer.setAnimationLoop(view.isIntersecting ? tick : null)).observe(canvas);
  }

  return { T, shoe, material, play };
}
