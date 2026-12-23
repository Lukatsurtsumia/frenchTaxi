/* ==========================================================================
   Noir Azur — WebGL stage
   One persistent scene behind the page. The cars live in a dark studio lit by
   HDR softboxes; scroll position drives a damped camera rig between "hero" and
   "van" poses, and pointer drag orbits the car in the van pose.
   The hero car loads with the page; the van only when loadVan() is called.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { url } from './i18n.js';

const INK = new THREE.Color('#08090b');
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const clamp01 = (v) => clamp(v, 0, 1);
const ease = (t) => 1 - Math.pow(1 - t, 3);

// Rough on-screen size of the car seen from ¾, in metres (used to frame it on phones)
const CAR_SPAN = 4.6, CAR_HEIGHT = 2.5;   // height includes the floor reflection
const FOV = 32, PHONE_FOV = 42;

/* The cars. `light`: strength of the studio lights on this car. `length`: the model is scaled to this many metres, to suit the camera poses rather than real life.
   `materials`: model material name → one of our shared materials (see createMaterials); others keep their own.
   Both models have their nose towards +Z and wheel nodes named wheel_fl / fr / rl / rr. */
const CARS = {
  // Hyundai Tucson
  hero: {
    length: 4.35,
    light: 2.4,                             // tall and almost chrome-free: needs more light to read as black, not as a hole
    materials: {
      paint: 'paint', gloss: 'gloss', trim: 'trim', dark: 'dark', interior: 'dark', chrome: 'chrome', glass: 'tint',
      lens: 'lens', drl: 'drl', tail_glow: 'tailGlow', tail_lens: 'tailLens',
      tyre: 'tyre', rim: 'rim', disc: 'disc', caliper: 'trim',
    },
  },
  // Mercedes-Benz van. Its "skin" (grille, wheels) and "lamp" materials keep their own photo texture.
  van: {
    length: 4.7,
    light: 2.4,
    materials: { paint: 'paint', glass: 'tint', chrome: 'chrome', trim: 'trim', dark: 'dark', red: 'tailLens' },
  },
};
const WHEELS = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];

export async function createStage(canvas, { onProgress = () => {} } = {}) {
  // Re-evaluated on every resize, so rotating a phone or resizing a window re-frames the car
  const phoneQuery = matchMedia('(max-width: 760px)');
  let onPhone = phoneQuery.matches;
  // Phones: free space (fractions of the canvas height) between the header and the text, per pose.
  // main.js measures it from the real layout, so the car fills that space on every phone size.
  const frames = { hero: [0.1, 0.4], van: [0.15, 0.7] };

  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = 1;                          // lowered by adaptQuality() on slow devices
  // Phones: the van's canvas covers half the screen, so it can afford more pixels than the full-screen hero
  const pixelRatio = () => Math.min(window.devicePixelRatio, onPhone ? (mode === 'van' ? 2.25 : 1.5) : 1.75) * quality;
  renderer.setClearColor(INK, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0;          // "lights off" until intro
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = INK;
  scene.fog = new THREE.Fog(INK, 9, 22);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  /* ---------- Studio environment: HDR softboxes baked into a PMREM ---------- */
  scene.environment = buildStudioEnvironment(renderer);

  /* ---------- Floor: glossy, fading to black at the edges ---------- */
  const floorAlpha = radialTexture(512, [[0, '#ffffff'], [0.35, '#bdbdbd'], [1, '#000000']]);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(12, 96),
    new THREE.MeshStandardMaterial({
      color: '#09090b', roughness: 0.32, metalness: 0.55,
      transparent: true, opacity: 0.9, alphaMap: floorAlpha, depthWrite: false,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);

  // Thin gold turntable ring + warm light pool on the floor
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.05, 3.065, 160),
    new THREE.MeshBasicMaterial({ color: '#d4b47a', transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  ring.renderOrder = 2;
  scene.add(ring);

  const ticks = new THREE.Group();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const len = i % 6 === 0 ? 0.16 : 0.06;
    const t = new THREE.Mesh(
      new THREE.PlaneGeometry(0.008, len),
      new THREE.MeshBasicMaterial({ color: '#d4b47a', transparent: true, opacity: i % 6 === 0 ? 0.55 : 0.25, toneMapped: false, depthWrite: false })
    );
    t.rotation.x = -Math.PI / 2;
    t.rotation.z = -a;
    t.position.set(Math.sin(a) * (3.15 + len / 2), 0.005, Math.cos(a) * (3.15 + len / 2));
    t.renderOrder = 2;
    ticks.add(t);
  }
  scene.add(ticks);

  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 64),
    new THREE.MeshBasicMaterial({
      map: radialTexture(256, [[0, 'rgba(212,180,122,0.20)'], [0.5, 'rgba(212,180,122,0.06)'], [1, 'rgba(212,180,122,0)']]),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.003;
  pool.renderOrder = 2;
  scene.add(pool);

  /* ---------- Atmosphere: slow gold dust in the light ---------- */
  const dust = makeDust(onPhone ? 160 : 320);
  scene.add(dust);

  /* ---------- Cars ---------- */
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => onProgress(loaded / total);
  const loaders = {
    file: new THREE.FileLoader(manager).setResponseType('arraybuffer'),
    texture: new THREE.TextureLoader(manager),
    gltf: new GLTFLoader(manager).setDRACOLoader(new DRACOLoader(manager).setDecoderPath(url('js/vendor/draco/'))),
  };
  const materials = createMaterials();
  const cars = { hero: null, van: null };

  async function addCar(name) {
    const car = await loadCar(CARS[name], window.APP.models[name], loaders, materials);
    car.rig.visible = false;                  // showCar() reveals the one the current section needs
    scene.add(car.rig);
    cars[name] = car;
    renderer.compile(car.rig, camera, scene); // build its shaders now, not on the first visible frame
  }

  await addCar('hero');

  let vanRequest = null;
  /** Load the van. Safe to call repeatedly; a failed download can be retried. */
  function loadVan() {
    vanRequest ??= addCar('van').catch((e) => { vanRequest = null; console.warn('[stage] van unavailable', e); });
    return vanRequest;
  }

  // One car at a time. A newly shown car starts dark and the lights come up on it.
  let exposure = 0;                           // set by the page intro ("lights off" until then)
  let shown = null, reveal = 1;
  function showCar(name, dt) {
    const next = cars[name];
    if (next !== shown) {
      if (shown) shown.rig.visible = false;
      if (next) { next.rig.visible = true; scene.environmentIntensity = CARS[name].light; }
      Object.assign(rig, goal);               // open on its own pose instead of gliding over from the other car's
      reveal = shown === null && name === 'hero' ? 1 : 0;
      shown = next;
    }
    reveal = Math.min(1, reveal + dt / 0.9);
    renderer.toneMappingExposure = exposure * ease(reveal);
  }

  /* ---------- Camera rig (damped) ---------- */
  // Poses in spherical coords around the car: azimuth (rad), polar height (m), radius (m)
  const rig = { az: 2.35, h: 1.15, r: 7.2, ty: 0.55, offX: 0, offY: 0, fov: FOV };
  const goal = { ...rig };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let mode = 'hero';
  let modeT = 0;
  let drag = 0, dragV = 0, dragging = false;
  let wheelSpin = 0;

  const poses = {
    hero(p) {
      const e = ease(p);
      if (onPhone) return { az: lerp(2.3, 1.45, e), h: lerp(1.35, 0.7, e), ty: 0.5, offX: 0, ...phoneHero(frames.hero, lerp(1, 0.85, e)) };
      return {
        az: lerp(2.7, 1.45, e), h: lerp(1.35, 0.7, e), r: lerp(9.6, 6.6, e),
        ty: 0.5, offX: lerp(-0.02, -0.04, e), offY: lerp(0.1, 0.02, e), fov: FOV,
      };
    },
    van(q) {
      // Phones open on the front ¾ with the whole van in view; scrolling turns it, a finger turns it all the way round
      if (onPhone) return { az: lerp(2.7, 1.3, q) + drag, h: lerp(1.5, 1.05, q), ty: 0.5, offX: 0, ...phoneVan(frames.van) };
      return {
        // front-left ¾ → nose → right-side profile → rear ¾, as the section scrolls
        az: lerp(4.0, 0.9, q) + drag, h: lerp(1.7, 0.8, q),
        r: lerp(9.2, 8.4, Math.sin(q * Math.PI)), ty: 0.5, offX: -0.19, offY: 0.03, fov: FOV,
      };
    },
  };

  function setMode(next, t) { mode = next; modeT = clamp01(t); }

  /** Phone hero: pick the camera distance so the car (with its reflection) fits the free band, and centre it there. */
  function phoneHero([top, bottom], zoom) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(PHONE_FOV / 2));
    const band = Math.max(0.18, bottom - top);
    const rWidth = CAR_SPAN / (0.9 * 2 * tanV * camera.aspect);   // car ≈ 90 % of the screen width…
    const rHeight = CAR_HEIGHT / (band * 0.95 * 2 * tanV);        // …unless the band is too short for that
    return { r: Math.max(rWidth, rHeight) * zoom, offY: 0.5 - (top + bottom) / 2 + 0.03, fov: PHONE_FOV };
  }

  /** Phone van: the camera keeps its distance (studio lights and fog as on desktop); the lens is chosen to fit the band. */
  function phoneVan([top, bottom]) {
    const r = 9.4, body = 2.05;                                   // body: roof to ground, plus a little air
    const tanWidth = 5.35 / (2 * r) / camera.aspect;              // the van side-on, nose to tail, inside the width
    const tanHeight = body / (2 * r * Math.max(0.3, bottom - top));
    const tanV = Math.max(tanWidth, tanHeight);
    const metre = 1 / (2 * r * tanV);                             // one metre, as a fraction of the canvas height
    // The camera looks at 0.5 m; put the middle of the body (≈ 0.95 m) in the middle of the band
    return { r, offY: 0.5 - (top + bottom) / 2 - 0.45 * metre, fov: THREE.MathUtils.radToDeg(Math.atan(tanV)) * 2 };
  }
  function setFrames(next) { Object.assign(frames, next); }

  /** Fit the drawing buffer to the canvas element. Setting a size clears the picture, so only when it really changed. */
  let size = '';
  function fitCanvas() {
    onPhone = phoneQuery.matches;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const pr = pixelRatio();
    if (size === `${w} ${h} ${pr}`) return false;
    size = `${w} ${h} ${pr}`;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  }
  function resize() { if (fitCanvas() && running) draw(0); }
  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  /** Turn the van by dragging, all the way round. Needs `touch-action: pan-y` on el, so vertical swipes keep scrolling the page. */
  function bindDrag(el, { onTurn = () => {} } = {}) {
    let start = null, lastX = 0, lastT = 0;
    const begin = (e) => {
      dragging = true; lastX = e.clientX; lastT = e.timeStamp; dragV = 0;
      el.setPointerCapture?.(e.pointerId);
      document.documentElement.classList.add('is-dragging');
    };
    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.target.closest('a,button,input,select,textarea')) return;
      start = { x: e.clientX, y: e.clientY };
      if (e.pointerType !== 'touch') begin(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (!start || !e.isPrimary) return;
      if (!dragging) {
        // A finger only turns the van once it clearly moves sideways; anything else is the page scrolling
        const dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
        if (dx > 6 && dx > dy) begin(e);
        return;
      }
      const turn = ((e.clientX - lastX) / window.innerWidth) * (onPhone ? 5.2 : 4.2);
      // Speed per 60 Hz frame, so the after-spin is the same on slow and fast screens
      dragV = clamp(turn / Math.max(1, (e.timeStamp - lastT) / 16.7), -0.16, 0.16);
      lastX = e.clientX; lastT = e.timeStamp;
      drag += turn;
      if (turn) onTurn();
    });
    const end = (e) => {
      if (!start || !e.isPrimary) return;
      // The browser took the gesture over for scrolling, or the finger rested before lifting: no spin afterwards
      if (e.type === 'pointercancel' || e.timeStamp - lastT > 80) dragV = 0;
      start = null; dragging = false;
      document.documentElement.classList.remove('is-dragging');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();
  let running = false;
  let raf = 0;
  resize();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();

  // Adaptive resolution: if the GPU can't hold ~26 fps, step the pixel ratio down. Not a higher limit:
  // battery savers cap every page at 30 fps, and that must not blur the car on a fast machine.
  // Phones stop at 70 %: below that the edges look jagged, which is worse than a few frames less.
  let dprSamples = 0, dprAcc = 0;
  function adaptQuality(rawDt) {
    if (rawDt > 0.25) return;                       // ignore tab switches / hitches
    dprAcc += rawDt; dprSamples++;
    if (dprSamples < 90) return;
    const avg = dprAcc / dprSamples;
    dprSamples = 0; dprAcc = 0;
    if (avg > 1 / 26 && quality > 0.7) { quality -= 0.15; resize(); }
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const rawDt = clock.getDelta();
    adaptQuality(rawDt);
    draw(rawDt);
  }

  function draw(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    if (!dragging) { drag += dragV * dt * 60; dragV *= Math.pow(0.93, dt * 60); }

    Object.assign(goal, poses[mode](modeT));
    pointer.sx = lerp(pointer.sx, pointer.x, 0.04);
    pointer.sy = lerp(pointer.sy, pointer.y, 0.04);

    const k = 1 - Math.pow(0.0009, dt);         // frame-rate independent damping
    for (const key in goal) rig[key] = lerp(rig[key], goal[key], k);

    const az = rig.az + pointer.sx * 0.08;
    const h = rig.h - pointer.sy * 0.12 + Math.sin(t * 0.35) * 0.03;
    camPos.set(Math.sin(az) * rig.r, h, Math.cos(az) * rig.r);
    camera.position.copy(camPos);
    look.set(0, rig.ty, 0);
    camera.lookAt(look);

    camera.fov = rig.fov;                       // setViewOffset() below applies it
    // Compose the car off-centre without moving the world (keeps orbit clean)
    const w = renderer.domElement.width, hgt = renderer.domElement.height;
    camera.setViewOffset(w, hgt, rig.offX * w, rig.offY * hgt, w, hgt);

    // Wheels: idle crawl in hero, a turn of the wheels when the hero scrolls away
    const spinGoal = mode === 'hero' ? modeT * 9 : 9 + modeT * 6;
    wheelSpin = lerp(wheelSpin, spinGoal, k);
    showCar(mode, rawDt);
    for (const wl of shown?.wheels ?? []) wl.rotation.x = wheelSpin;   // + because the model is turned around

    ring.rotation.z = t * 0.02;
    ticks.rotation.y = -t * 0.02;
    dust.rotation.y = t * 0.012;
    dust.material.uniforms.uTime.value = t;

    renderer.render(scene, camera);
  }

  /** Back to the opening pose, lights up, drawn once: called while the van is still off screen, so it scrolls in ready. */
  function settle() {
    drag = dragV = 0;
    fitCanvas();
    Object.assign(goal, poses[mode](modeT));
    Object.assign(rig, goal);
    showCar(mode, 0);
    reveal = 1;
    draw(0);
  }

  function start() { if (running) return; running = true; clock.getDelta(); frame(); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // Build the shaders so the first paint is ready behind the loader
  renderer.compile(scene, camera);

  return {
    start, stop, setMode, setFrames, settle, loadVan, bindDrag,
    get running() { return running; },
    setExposure(v) { exposure = v; },
    get exposure() { return exposure; },
  };
}

/* ==========================================================================
   Helpers
   ========================================================================== */

/** Paint, glass, metal… shared by both cars. They replace the materials exported from Blender. */
function createMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  return {
    paint: phys({ color: '#060607', metalness: 1, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }),
    chrome: std({ color: '#ffffff', metalness: 1, roughness: 0.18 }),
    glass: phys({ color: '#ffffff', metalness: 0.25, roughness: 0, transmission: 1 }),
    tint: std({ color: '#07080a', metalness: 0.6, roughness: 0.04, transparent: true, opacity: 0.86 }),
    gloss: std({ color: '#0a0b0d', metalness: 0.6, roughness: 0.16 }),
    trim: std({ color: '#0d0e10', metalness: 0.2, roughness: 0.5 }),
    dark: std({ color: '#08080a', metalness: 0, roughness: 0.85 }),
    lens: std({ color: '#dfe8f2', metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    drl: std({ color: '#ffffff', emissive: '#e8f1ff', emissiveIntensity: 3, roughness: 0.4, side: THREE.DoubleSide }),
    tailGlow: std({ color: '#3a0305', emissive: '#ff1a1a', emissiveIntensity: 1.1, roughness: 0.4, side: THREE.DoubleSide }),
    tailLens: std({ color: '#4a0508', metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.6 }),
    tyre: std({ color: '#0b0b0c', metalness: 0, roughness: 0.82 }),
    rim: std({ color: '#5b5d62', metalness: 1, roughness: 0.28 }),
    disc: std({ color: '#77797d', metalness: 1, roughness: 0.4 }),
  };
}

/** Load one car with its baked contact shadow and floor reflection. Returns { rig, wheels }. */
async function loadCar({ length, materials: names }, { src, shadow: shadowSrc }, loaders, materials) {
  const [gltf, shadowMap] = await Promise.all([
    loaders.file.loadAsync(src).then((data) => loaders.gltf.parseAsync(unpack(data), '')),
    loaders.texture.loadAsync(shadowSrc),
  ]);

  const car = new THREE.Group();
  car.add(...gltf.scene.children);
  car.traverse((o) => {
    if (o.isMesh) o.material = materials[names[o.material.name]] ?? o.material;
  });

  // Scale to the requested length and centre on the turntable. The camera poses were set up for a car
  // facing -Z and the models face +Z, so turn it around.
  const box = new THREE.Box3().setFromObject(car);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  car.scale.setScalar(length / size.z);
  car.rotation.y = Math.PI;
  car.position.set(centre.x, 0, centre.z).multiplyScalar(car.scale.x);

  // Mirrored twin under the glossy floor = cheap, convincing reflection
  const mirror = car.clone();
  mirror.scale.y = -car.scale.y;
  mirror.renderOrder = 0;

  // Baked contact shadow (3 m × 6 m, centred like the car before scaling)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 6),
    new THREE.MeshBasicMaterial({ map: shadowMap, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(centre.x, 0.002, centre.z);
  shadow.renderOrder = 3;
  car.add(shadow);

  const rig = new THREE.Group();
  rig.add(car, mirror);
  const wheels = [car, mirror].flatMap((c) => WHEELS.map((n) => c.getObjectByName(n))).filter(Boolean);
  return { rig, wheels };
}

/** Undo tools/pack-model.mjs (same key). Plain .glb files pass through untouched. */
function unpack(buffer) {
  if (new TextDecoder().decode(new Uint8Array(buffer, 0, 4)) === 'glTF') return buffer;
  const KEY = [0x5a, 0xc3, 0x17, 0x9e, 0x64, 0xb1, 0x2d];
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) bytes[i] ^= KEY[i % KEY.length];
  return buffer;
}

function buildStudioEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#000000');

  const box = (w, h, color, intensity, pos, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide, toneMapped: false })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    env.add(m);
  };

  // Long overhead softbox — the signature highlight line along the roof
  box(14, 1.6, '#ffffff', 5.5, [0, 6, 0], [Math.PI / 2, 0, 0]);
  // Side strips — crisp vertical reflections along the flanks
  box(0.5, 6, '#ffffff', 3.2, [-7, 2.5, 0], [0, Math.PI / 2, 0]);
  box(0.5, 6, '#ffffff', 3.2, [7, 2.5, 0], [0, -Math.PI / 2, 0]);
  box(0.35, 6, '#ffffff', 2.2, [-7, 2.5, 3.5], [0, Math.PI / 2, 0]);
  box(0.35, 6, '#ffffff', 2.2, [7, 2.5, -3.5], [0, -Math.PI / 2, 0]);
  // Warm champagne kicker behind + cool azure fill in front (Riviera dusk)
  box(10, 1.2, '#e8c690', 0.9, [0, 1.2, -8], [0, 0, 0]);
  box(10, 0.8, '#8fb3d6', 0.8, [0, 0.8, 8], [0, Math.PI, 0]);
  // Faint floor bounce
  box(20, 20, '#1a1a1d', 0.6, [0, -2, 0], [-Math.PI / 2, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return tex;
}

function radialTexture(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDust(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 1.5 + Math.random() * 6.5;
    const a = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.random() * 4.2;
    pos[i * 3 + 2] = Math.sin(a) * r;
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime; uniform float uPx;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * (0.2 + aSeed * 0.3) + aSeed * 40.0) * 0.25;
        p.x += cos(uTime * 0.15 + aSeed * 20.0) * 0.15;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.0 + aSeed * 2.2) * uPx * (6.0 / -mv.z);
        vA = (0.25 + 0.75 * sin(uTime * (0.6 + aSeed) + aSeed * 12.0) * 0.5 + 0.5) * smoothstep(0.0, 0.8, p.y);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * 0.55;
        gl_FragColor = vec4(vec3(0.95, 0.80, 0.55) * a, a);
      }`,
  });
  return new THREE.Points(geo, mat);
}
