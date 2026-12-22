/* ==========================================================================
   Noir Azur — WebGL stage
   One persistent scene behind the page. The car lives in a dark studio lit by
   HDR softboxes; scroll position drives a damped camera rig between "hero" and
   "gt" (Grand Tourisme) poses, and pointer drag orbits the car in the GT pose.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { url } from './i18n.js';

const INK = new THREE.Color('#08090b');
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);

// Rough on-screen size of the car seen from ¾, in metres (used to frame it on phones)
const CAR_SPAN = 4.6, CAR_HEIGHT = 2.5;   // height includes the floor reflection
const CAR_LENGTH = 4.6;                   // the model is scaled to this length (real S-Class: 5.3 m)

export async function createStage(canvas, { onProgress = () => {} } = {}) {
  // Re-evaluated on every resize, so rotating a phone or resizing a window re-frames the car
  const phoneQuery = matchMedia('(max-width: 760px)');
  let isMobile = phoneQuery.matches;
  // Phones: free space (fractions of the viewport height) between the header and the text, per pose.
  // main.js measures it from the real layout, so the car fills that space on every phone size.
  const frames = { hero: [0.1, 0.4], gt: [0.1, 0.45] };

  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));
  renderer.setClearColor(INK, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0;          // "lights off" until intro
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = INK;
  scene.fog = new THREE.Fog(INK, 9, 22);

  const camera = new THREE.PerspectiveCamera(isMobile ? 42 : 32, 1, 0.1, 100);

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
  const dust = makeDust(isMobile ? 160 : 320);
  scene.add(dust);

  /* ---------- Car ---------- */
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => onProgress(loaded / total);

  const draco = new DRACOLoader(manager).setDecoderPath(url('js/vendor/draco/'));
  const loader = new GLTFLoader(manager).setDRACOLoader(draco);

  const paint = new THREE.MeshPhysicalMaterial({
    color: '#060607', metalness: 1.0, roughness: 0.42,
    clearcoat: 1.0, clearcoatRoughness: 0.03,
  });
  const chrome = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1.0, roughness: 0.18 });
  // Transmission costs a second scene pass — phones get a tinted, reflective glass instead
  const glass = isMobile
    ? new THREE.MeshPhysicalMaterial({ color: '#0a0b0d', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.55 })
    : new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.25, roughness: 0, transmission: 1.0 });

  const [gltf, aoTex] = await Promise.all([
    loader.loadAsync(window.APP?.model ?? url('assets/models/mercedes-s.glb')),
    new THREE.TextureLoader(manager).loadAsync(window.APP?.modelAo ?? url('assets/models/mercedes-s_ao.png')),
  ]);

  // Mercedes-Benz S-Class (W222), nose towards +Z. Our own paint, chrome and glass replace the
  // model's Blender materials (matched by material name); the rest keep their exported values.
  const car = new THREE.Group();
  car.add(...gltf.scene.children);
  const materialFor = {
    'W222 - Car Color': paint,
    'W222 - Chrome': chrome,
    'W222 - Glass - Polarized': glass,
    'W222 - Glass - Tint': glass,
  };
  car.traverse((o) => {
    if (!o.isMesh) return;
    o.material = materialFor[o.material.name] ?? o.material;
  });
  const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => car.getObjectByName(n)).filter(Boolean);

  // The S-Class is 5.3 m long; scale it close to the size the camera poses and phone framing are tuned for
  // and centre it on the turntable.
  const box = new THREE.Box3().setFromObject(car);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  // The model's nose points to +Z; the camera poses were set up for a car facing -Z, so turn it around.
  car.scale.setScalar(CAR_LENGTH / size.z);
  car.rotation.y = Math.PI;
  car.position.set(centre.x, 0, centre.z).multiplyScalar(car.scale.x);

  // Baked contact shadow (3 m × 6 m, centred like the car before scaling)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 6),
    new THREE.MeshBasicMaterial({ map: aoTex, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(centre.x, 0.002, centre.z);
  shadow.renderOrder = 3;
  car.add(shadow);

  // Mirrored twin under the glossy floor = cheap, convincing reflection
  const mirror = car.clone();
  mirror.remove(mirror.children.find((c) => c.geometry === shadow.geometry));
  mirror.scale.y = -car.scale.y;
  mirror.renderOrder = 0;
  const mirrorWheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => mirror.getObjectByName(n)).filter(Boolean);

  const carRig = new THREE.Group();
  carRig.add(car, mirror);
  scene.add(carRig);

  /* ---------- Camera rig (damped) ---------- */
  // Poses in spherical coords around the car: azimuth (rad), polar height (m), radius (m)
  const rig = { az: 2.35, h: 1.15, r: 7.2, ty: 0.55, offX: 0, offY: 0 };
  const goal = { ...rig };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let mode = 'hero';
  let modeT = 0;
  let drag = 0, dragV = 0, dragging = false, lastX = 0;
  let wheelSpin = 0;

  const poses = {
    hero(p) {
      const e = ease(p);
      if (isMobile) return { az: lerp(2.3, 1.45, e), h: lerp(1.35, 0.7, e), ty: 0.5, offX: 0, ...phoneFraming(frames.hero, lerp(1, 0.85, e)) };
      return {
        az: lerp(2.7, 1.45, e), h: lerp(1.35, 0.7, e), r: lerp(9.6, 6.6, e),
        ty: 0.5, offX: lerp(-0.02, -0.04, e), offY: lerp(0.1, 0.02, e),
      };
    },
    gt(q) {
      return {
        // front-left ¾ → nose → right-side profile → rear ¾, as the section scrolls
        az: lerp(4.0, 0.9, q) + drag, h: lerp(1.7, 0.8, q),
        r: lerp(9.2, 8.4, Math.sin(q * Math.PI)), ty: 0.5, offX: -0.19, offY: 0.03,
        ...(isMobile ? { offX: 0, ...phoneFraming(frames.gt, 1) } : {}),
      };
    },
  };

  function setMode(next, t) { mode = next; modeT = clamp01(t); }

  /** Phones: pick the camera distance so the car (with its reflection) fits the free band, and centre it there. */
  function phoneFraming([top, bottom], zoom) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * camera.aspect;
    const band = Math.max(0.18, bottom - top);
    const rWidth = CAR_SPAN / (0.9 * 2 * tanH);           // car ≈ 90 % of the screen width…
    const rHeight = CAR_HEIGHT / (band * 0.95 * 2 * tanV); // …unless the band is too short for that
    return { r: Math.max(rWidth, rHeight) * zoom, offY: 0.5 - (top + bottom) / 2 + 0.03 };
  }
  function setFrames(next) { Object.assign(frames, next); }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    isMobile = phoneQuery.matches;
    camera.fov = isMobile ? 42 : 32;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function bindDrag(el) {
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a,button,input,select,textarea')) return;
      dragging = true; lastX = e.clientX; dragV = 0;
      el.setPointerCapture?.(e.pointerId);
      document.documentElement.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = (e.clientX - lastX) / window.innerWidth;
      lastX = e.clientX;
      dragV = dx * 4.2;
      drag += dragV;
    });
    const end = () => { dragging = false; document.documentElement.classList.remove('is-dragging'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();
  let running = false;
  let raf = 0;
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();

  // Adaptive resolution: if the GPU can't hold ~45 fps, step the pixel ratio down
  let dprSamples = 0, dprAcc = 0;
  function adaptQuality(rawDt) {
    if (rawDt > 0.25) return;                       // ignore tab switches / hitches
    dprAcc += rawDt; dprSamples++;
    if (dprSamples < 90) return;
    const avg = dprAcc / dprSamples;
    dprSamples = 0; dprAcc = 0;
    const pr = renderer.getPixelRatio();
    if (avg > 1 / 45 && pr > 1) { renderer.setPixelRatio(Math.max(1, pr - 0.25)); resize(); }
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const rawDt = clock.getDelta();
    adaptQuality(rawDt);
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    if (!dragging) { drag += dragV; dragV *= 0.93; }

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

    // Compose the car off-centre without moving the world (keeps orbit clean)
    const w = renderer.domElement.width, hgt = renderer.domElement.height;
    camera.setViewOffset(w, hgt, rig.offX * w, rig.offY * hgt, w, hgt);

    // Wheels: idle crawl in hero, a turn of the wheels when the hero scrolls away
    const spinGoal = mode === 'hero' ? modeT * 9 : 9 + modeT * 6;
    wheelSpin = lerp(wheelSpin, spinGoal, k);
    for (const wl of wheels) wl.rotation.x = wheelSpin;       // + because the model is turned around
    for (const wl of mirrorWheels) wl.rotation.x = wheelSpin;

    ring.rotation.z = t * 0.02;
    ticks.rotation.y = -t * 0.02;
    dust.rotation.y = t * 0.012;
    dust.material.uniforms.uTime.value = t;

    renderer.render(scene, camera);
  }

  function start() { if (running) return; running = true; clock.getDelta(); frame(); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // Render one frame so the first paint is ready behind the loader
  renderer.compile(scene, camera);

  return {
    start, stop, setMode, setFrames, bindDrag,
    get running() { return running; },
    setExposure(v) { renderer.toneMappingExposure = v; },
    get exposure() { return renderer.toneMappingExposure; },
  };
}

/* ==========================================================================
   Helpers
   ========================================================================== */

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
