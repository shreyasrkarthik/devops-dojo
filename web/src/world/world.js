// The Harbor world: one renderer per canvas, dusk sky, reflective water, scenes.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { makeShip, makeCrane, animateCrane, makeLighthouse, makeQuay, makeCrate, makeIsland, PALETTE } from './models.js';

export const stats = { frames: 0, worlds: 0 };
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

function waterNormals() {
  // procedural tiling normal map from periodic multi-octave gradient noise (no texture files)
  const N = 256;
  const rnd = (() => { let a = 1234567; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const octaves = [8, 16, 32, 64].map((g, i) => ({ g, amp: 1 / (i + 1.2), grid: Array.from({ length: g * g }, () => rnd() * Math.PI * 2) }));
  const noise = (o, x, y) => {
    const fx = (x / N) * o.g, fy = (y / N) * o.g, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const dot = (cx, cy) => { const a = o.grid[((cy % o.g) + o.g) % o.g * o.g + ((cx % o.g) + o.g) % o.g]; return Math.cos(a) * (fx - cx) + Math.sin(a) * (fy - cy); };
    const sm = (t) => t * t * (3 - 2 * t);
    const a = dot(ix, iy) + (dot(ix + 1, iy) - dot(ix, iy)) * sm(tx);
    const b = dot(ix, iy + 1) + (dot(ix + 1, iy + 1) - dot(ix, iy + 1)) * sm(tx);
    return a + (b - a) * sm(ty);
  };
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = octaves.reduce((s, o) => s + o.amp * noise(o, x, y), 0);
  const h = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = new THREE.Vector3(-(h(x + 1, y) - h(x - 1, y)) * 6, -(h(x, y + 1) - h(x, y - 1)) * 6, 1).normalize();
    const i = (y * N + x) * 4;
    data[i] = (v.x * 0.5 + 0.5) * 255; data[i + 1] = (v.y * 0.5 + 0.5) * 255; data[i + 2] = (v.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

function gradientTexture(stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(host, { mood = 'dusk', quality } = {}) {
    stats.worlds++;
    this.host = host;
    const mobile = matchMedia('(max-width: 900px)').matches;
    this.quality = quality || (mobile || navigator.webdriver ? 'low' : 'high');
    // frame cap: 30 fps on low quality (phones, weak laptops), 15 fps under test automation
    this.frameMs = navigator.webdriver ? 66 : this.quality === 'low' ? 33 : 0;
    this.lastFrame = 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality === 'high', powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(navigator.webdriver ? 0.6 : Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = mood === 'storm' ? 0.9 : 0.42;
    this.renderer.shadowMap.enabled = this.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'w-labels';
    host.appendChild(this.labels.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 6000);
    this.clock = new THREE.Clock();
    this.updaters = [];
    this.disposed = false;
    this.visible = true;
    this.mood = mood;
    this.sun = new THREE.Vector3();
    this.buildEnvironment(mood);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    this.io.observe(host);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  buildEnvironment(mood) {
    const storm = mood === 'storm';
    if (storm) return this.buildStorm();
    const sky = new Sky();
    sky.scale.setScalar(4500);
    const u = sky.material.uniforms;
    u.turbidity.value = 10;
    u.rayleigh.value = 3.2;
    u.mieCoefficient.value = 0.005;
    u.mieDirectionalG.value = 0.86;
    const elev = 0.9, azim = 205;
    this.sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(azim));
    u.sunPosition.value.copy(this.sun);
    this.scene.add(sky);
    // environment map from the sky for PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.add(sky.clone());
    this.scene.environment = pmrem.fromScene(envScene).texture;
    this.scene.environmentIntensity = storm ? 0.35 : 0.8;
    pmrem.dispose();
    this.scene.fog = new THREE.FogExp2(0x2b2233, 0.0009);

    const hemi = new THREE.HemisphereLight(storm ? 0x4a5866 : 0x8aa2c8, 0x1a1410, storm ? 0.5 : 0.9);
    this.scene.add(hemi);
    const sunLight = new THREE.DirectionalLight(storm ? 0x8fa6bf : 0xffa560, storm ? 0.9 : 3.2);
    sunLight.position.copy(this.sun).multiplyScalar(300).add(new THREE.Vector3(0, 60, 0));
    sunLight.castShadow = this.quality === 'high';
    sunLight.shadow.mapSize.set(2048, 2048);
    const sc = sunLight.shadow.camera; sc.left = -160; sc.right = 160; sc.top = 160; sc.bottom = -160; sc.far = 900;
    sunLight.shadow.bias = -0.0004;
    this.scene.add(sunLight);
    this.sunLight = sunLight;

    // water
    const normals = waterNormals();
    if (this.quality === 'high') {
      this.water = new Water(new THREE.PlaneGeometry(6000, 6000), {
        textureWidth: 512, textureHeight: 512, waterNormals: normals, sunDirection: this.sun.clone().normalize(),
        sunColor: 0xff9a4a, waterColor: 0x031520, distortionScale: 1.6, fog: true,
      });
      this.water.material.uniforms.size.value = storm ? 2 : 4;
    } else {
      normals.repeat.set(70, 70);
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: storm ? 0x07141c : 0x0b2a3b, roughness: 0.28, metalness: 0.55, normalMap: normals, normalScale: new THREE.Vector2(0.22, 0.22) }));
    }
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -2.2;
    this.scene.add(this.water);
    this.onFrame((t, dt) => {
      if (this.water.material.uniforms?.time) this.water.material.uniforms.time.value += dt * (storm ? 1.4 : 0.55);
      else if (this.water.material.normalMap) this.water.material.normalMap.offset.x += dt * 0.004;
    });

    // distant shore lights for depth
    const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffc97a, fog: false }), 400);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 400; i++) {
      const a = Math.PI * 0.62 + Math.random() * Math.PI * 0.76, r = 1380 + Math.random() * 60;
      m4.makeScale(1.5 + Math.random() * 2.5, 1 + Math.random() * 2, 2).setPosition(Math.cos(a) * r, 1 + Math.random() * 9, Math.sin(a) * r);
      city.setMatrixAt(i, m4);
    }
    if (!storm) this.scene.add(city);
  }

  buildStorm() {
    this.scene.background = gradientTexture([[0, '#05090d'], [0.45, '#18232e'], [0.62, '#2c3a47'], [1, '#0b1218']]);
    this.scene.fog = new THREE.FogExp2(0x1b2631, 0.0042);
    this.scene.add(new THREE.HemisphereLight(0x52667a, 0x0a0d10, 1.1));
    const key = new THREE.DirectionalLight(0x9fb3c8, 0.8); key.position.set(-80, 120, -60); this.scene.add(key);
    const env = new THREE.Scene(); env.background = new THREE.Color(0x2a3642);
    const pmrem = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pmrem.fromScene(env).texture; this.scene.environmentIntensity = 0.5; pmrem.dispose();
    const normals = waterNormals();
    this.sun.set(-0.4, 0.3, -0.6).normalize();
    this.water = this.quality === 'high'
      ? new Water(new THREE.PlaneGeometry(6000, 6000), { textureWidth: 512, textureHeight: 512, waterNormals: normals, sunDirection: this.sun.clone(), sunColor: 0x7f93a8, waterColor: 0x06131b, distortionScale: 7, fog: true })
      : new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x07141c, roughness: 0.25, metalness: 0.6, normalMap: normals }));
    if (this.water.material.uniforms) this.water.material.uniforms.size.value = 1.4; else normals.repeat.set(200, 200);
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -2.2; this.scene.add(this.water);
    this.onFrame((t, dt) => { if (this.water.material.uniforms?.time) this.water.material.uniforms.time.value += dt * 1.6; else normals.offset.x += dt * 0.01; });
  }

  /** Adaptive quality: if frames are slow (weak GPU / software rendering), drop the expensive bits. */
  adapt(raw) {
    if (this.degraded || this.quality !== 'high') return;
    this.samples = (this.samples || []);
    this.samples.push(raw);
    if (this.samples.length < 20) return;
    const avg = this.samples.slice(5).reduce((a, b) => a + b, 0) / (this.samples.length - 5);
    this.samples = [];
    if (avg > 0.045) this.degrade();
  }

  degrade() {
    this.degraded = true;
    stats.degraded = (stats.degraded || 0) + 1;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = false;
    if (this.water?.material?.uniforms) {
      const normals = this.water.material.uniforms.normalSampler.value;
      normals.repeat.set(70, 70);
      const cheap = new THREE.Mesh(this.water.geometry, new THREE.MeshStandardMaterial({ color: this.mood === 'storm' ? 0x07141c : 0x0b2a3b, roughness: 0.18, metalness: 0.6, normalMap: normals, normalScale: new THREE.Vector2(0.6, 0.6) }));
      cheap.rotation.copy(this.water.rotation); cheap.position.copy(this.water.position);
      this.scene.remove(this.water); this.water.material.dispose();
      this.water = cheap; this.scene.add(cheap);
    }
    this.resize();
  }

  onFrame(fn) { this.updaters.push(fn); return fn; }

  label(text, pos, cls = '') {
    const el = document.createElement('div');
    el.className = `w-label ${cls}`;
    el.textContent = text;
    const o = new CSS2DObject(el);
    o.position.copy(pos);
    this.scene.add(o);
    return o;
  }

  resize() {
    if (this.disposed) return;
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }

  loop() {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible || document.hidden || (this.pausable && document.querySelector('#modal:not([hidden])'))) return;
    const now = performance.now();
    if (this.frameMs && now - this.lastFrame < this.frameMs) return;
    this.lastFrame = now;
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    this.adapt(raw);
    const t = this.clock.elapsedTime;
    if (!reduceMotion()) for (const f of this.updaters) f(t, dt);
    else if (!this.drewStill) { for (const f of this.updaters) f(4, 0.016); this.drewStill = true; }
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    stats.frames++;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    this.scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach((m) => m.dispose?.()); });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.host.innerHTML = '';
  }
}

// =============== scenes ===============

/** Home: a working container port at dusk. progress 0..1 loads the ships. */
export function portScene(host, { progress = 0 } = {}) {
  const w = new World(host);
  w.pausable = true;
  const s = w.scene;
  const quay = makeQuay(260); quay.position.set(0, 0, -10); s.add(quay);
  const ships = [
    makeShip({ length: 92, beam: 15, load: 0.35 + progress * 0.65, seed: 7, hull: 0x14202a }),
    makeShip({ length: 70, beam: 12, load: 0.3 + progress * 0.7, seed: 21, hull: 0x2a1c1c, band: 0x8a2b20 }),
  ];
  ships[0].position.set(-30, 0, 44); s.add(ships[0]);
  ships[1].position.set(140, 0, 170); ships[1].rotation.y = -0.5; s.add(ships[1]);
  const cranes = [makeCrane(), makeCrane({ color: 0xd94f2a }), makeCrane()];
  cranes.forEach((c, i) => { c.position.set(-70 + i * 34, 2, 2); s.add(c); });
  const lh = makeLighthouse(); lh.position.set(130, 0, 70); s.add(lh);
  // buoys
  const buoys = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 2.4, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xc23b2b : 0x2e8b57, roughness: 0.6 }));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: i % 2 ? 0xff3b2b : 0x3bff7b, emissiveIntensity: 4 }));
    lamp.position.y = 1.7; b.add(body, lamp);
    b.position.set(40 + i * 28, -1.4, 90 + i * 22);
    s.add(b); buoys.push(b);
  }
  w.camera.position.set(-150, 58, 150);
  const target = new THREE.Vector3(-10, 14, 30);
  w.onFrame((t) => {
    cranes.forEach((c, i) => animateCrane(c, t, i * 0.33));
    lh.userData.beam.rotation.y = t * 0.7;
    buoys.forEach((b, i) => { b.position.y = -1.4 + Math.sin(t * 1.3 + i) * 0.35; b.rotation.z = Math.sin(t * 0.9 + i) * 0.08; });
    ships[1].position.x = 140 - ((t * 1.2) % 400);
    ships[0].position.y = Math.sin(t * 0.5) * 0.15;
    const a = -0.78 + Math.sin(t * 0.05) * 0.18;
    w.camera.position.set(Math.cos(a) * 150 + 10, 30 + Math.sin(t * 0.08) * 4, -Math.sin(a) * 150 + 30);
    w.camera.lookAt(target);
  });
  return w;
}

/** Sea chart: one island (port of call) per module along a route. onPick(moduleId). */
export function chartScene(host, { modules, current, onPick }) {
  const w = new World(host);
  w.pausable = true;
  const s = w.scene;
  const pts = [];
  const islands = [];
  // snake layout: 4 ports per row on wide screens, 2 on portrait phones
  const cols = (host.clientWidth || 1) / (host.clientHeight || 1) < 1.15 ? 2 : 4;
  const rows = Math.ceil(modules.length / cols);
  const SX = cols === 2 ? 120 : 100, SZ = 95;
  const W = (cols - 1) * SX, D = (rows - 1) * SZ;
  modules.forEach((m, i) => {
    const row = Math.floor(i / cols), col = row % 2 ? cols - 1 - (i % cols) : i % cols;
    const p = new THREE.Vector3(-W / 2 + col * SX, 0, -D / 2 + row * SZ);
    pts.push(p.clone().setY(-1.5));
    const isl = makeIsland(i + 3, 13 + (i % 3) * 2);
    isl.position.copy(p);
    s.add(isl);
    const lh = makeLighthouse();
    lh.scale.setScalar(0.38);
    lh.position.set(p.x + 4, 2, p.z - 3);
    lh.userData.beam.visible = m.done === m.total && m.total > 0;
    lh.traverse((o) => { if (o.isPointLight) o.intensity = m.done ? 30 : 0; });
    s.add(lh);
    isl.userData = { moduleId: m.id };
    islands.push({ isl, lh, m });
    const lbl = w.label(cols === 2 ? `${i + 1}` : `${i + 1} · ${m.title}`, new THREE.Vector3(p.x, 18, p.z), `${m.done === m.total && m.total ? 'done' : m.id === current ? 'current' : ''} ${cols === 2 ? 'num' : ''}`);
    lbl.element.title = m.title;
    lbl.element.dataset.module = m.id;
    if (cols !== 2) lbl.element.insertAdjacentHTML('beforeend', `<small>${m.done}/${m.total}</small>`);
    lbl.element.addEventListener('click', () => onPick?.(m.id));
  });
  // sea lane
  const curve = new THREE.CatmullRomCurve3(pts);
  const lane = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.5, 6, false), new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xff9a3c, emissiveIntensity: 1.2 }));
  s.add(lane);
  // your ship at the current port
  const ci = Math.max(0, modules.findIndex((m) => m.id === current));
  const ship = makeShip({ length: 26, beam: 6, load: 0.6, seed: 5 });
  ship.scale.setScalar(0.7);
  s.add(ship);
  const u0 = ci / Math.max(1, modules.length - 1);
  // fit the whole route for any screen shape (vertical fov 42deg).
  // Wide screens: 55deg view. Portrait phones: nearly top-down so the nearest row isn't blown up,
  // with extra room at the top for the page title.
  const tall = cols === 2, aimZ = tall ? -28 : 0;
  const fit = () => {
    const k = 1 / Math.tan(THREE.MathUtils.degToRad(21));
    const d = tall
      ? Math.max(((D + 200) / 2) * k, ((W + 150) / 2 / Math.max(w.camera.aspect, 0.3)) * k)
      : Math.max(((D + 110) / 2) * 0.82 * k, ((W + 140) / 2 / Math.max(w.camera.aspect, 0.3)) * k);
    if (tall) w.camera.position.set(0, d * 0.97, aimZ + d * 0.24);
    else w.camera.position.set(0, d * 0.82, d * 0.57);
  };
  fit();
  w.camera.lookAt(0, 0, aimZ);
  w.onFrame((t) => {
    const u = Math.min(1, u0 + 0.012 * Math.sin(t * 0.6));
    const p = curve.getPointAt(Math.max(0, u)), q = curve.getPointAt(Math.min(1, Math.max(0, u) + 0.004));
    ship.position.set(p.x, -0.5, p.z);
    ship.lookAt(q.x, -0.5, q.z); ship.rotateY(-Math.PI / 2);
    islands.forEach(({ lh }, i) => { lh.userData.beam.rotation.y = t * 0.8 + i; });
    fit();
    w.camera.position.x = Math.sin(t * 0.07) * (tall ? 8 : 24);
    w.camera.lookAt(0, 0, aimZ);
  });
  // click islands
  const ray = new THREE.Raycaster();
  w.renderer.domElement.addEventListener('click', (e) => {
    const r = w.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), w.camera);
    const hit = ray.intersectObjects(islands.map((x) => x.isl), true)[0];
    let o = hit?.object;
    while (o && !o.userData.moduleId) o = o.parent;
    if (o) onPick?.(o.userData.moduleId);
  });
  return w;
}

/** Reward: a crate is lowered by a crane hook, shakes, and bursts open with pearls. */
export function crateScene(host, { rarity = 'common', onOpened } = {}) {
  const w = new World(host, { quality: 'low' });
  const s = w.scene;
  const crate = makeCrate(rarity);
  s.add(crate);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 40), new THREE.MeshStandardMaterial({ color: 0x3b4650, roughness: 0.9 }));
  deck.position.y = -0.5; deck.receiveShadow = true; s.add(deck);
  const glowColor = rarity === 'epic' ? 0xffc14d : rarity === 'rare' ? 0x2ec4b6 : 0xd9e2ea;
  const glow = new THREE.PointLight(glowColor, 0, 30, 1.5); glow.position.set(0, 4, 0); s.add(glow);
  const key = new THREE.SpotLight(0xffe2b8, 400, 80, 0.5, 0.6); key.position.set(8, 22, 12); key.target = crate; s.add(key);
  const N = rarity === 'epic' ? 140 : rarity === 'rare' ? 90 : 50;
  const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf3f6f8, roughness: 0.15, metalness: 0.1, emissive: glowColor, emissiveIntensity: 0.25 }), N);
  pearls.visible = false; s.add(pearls);
  const vel = Array.from({ length: N }, () => new THREE.Vector3((Math.random() - 0.5) * 9, 9 + Math.random() * 9, (Math.random() - 0.5) * 9));
  const pos = Array.from({ length: N }, () => new THREE.Vector3(0, 2.8, 0));
  w.camera.position.set(9, 7, 13);
  w.camera.lookAt(0, 2, 0);
  let opened = false;
  const m4 = new THREE.Matrix4();
  const start = performance.now();
  w.onFrame((t, dt) => {
    const k = (performance.now() - start) / 1000;
    if (k < 1.2) { crate.position.y = 18 * (1 - k / 1.2) ** 2; }
    else if (k < 2.2) { crate.position.y = 0; crate.rotation.z = Math.sin(k * 40) * 0.04 * (2.2 - k); }
    else if (!opened) { opened = true; pearls.visible = true; onOpened?.(); }
    if (opened) {
      const lid = crate.userData.lid;
      lid.rotation.x = Math.max(lid.rotation.x - dt * 6, -2.2);
      glow.intensity = Math.min(glow.intensity + dt * 300, 160);
      for (let i = 0; i < N; i++) {
        vel[i].y -= 22 * dt;
        pos[i].addScaledVector(vel[i], dt);
        if (pos[i].y < 0.2) { pos[i].y = 0.2; vel[i].y *= -0.35; vel[i].x *= 0.7; vel[i].z *= 0.7; }
        m4.makeTranslation(pos[i].x, pos[i].y, pos[i].z);
        pearls.setMatrixAt(i, m4);
      }
      pearls.instanceMatrix.needsUpdate = true;
    }
    w.camera.position.x = 9 + Math.sin(t * 0.4) * 2;
    w.camera.lookAt(0, 2, 0);
  });
  return w;
}

/** Storm banner for boss fights: dark sea, rain, lightning, a ship in trouble. */
export function stormScene(host) {
  const w = new World(host, { mood: 'storm' });
  w.pausable = true;
  const s = w.scene;
  const ship = makeShip({ length: 70, beam: 12, load: 0.8, seed: 13 });
  ship.position.set(0, 0, 0); s.add(ship);
  const lh = makeLighthouse(); lh.position.set(-90, 0, -60); s.add(lh);
  const N = 3500;
  const rain = new THREE.BufferGeometry();
  const arr = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 300, y = Math.random() * 120, z = (Math.random() - 0.5) * 300; arr.set([x, y, z, x + 0.8, y - 3.2, z], i * 6); }
  rain.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const drops = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({ color: 0xa9bdd0, transparent: true, opacity: 0.35, depthWrite: false }));
  s.add(drops);
  const flash = new THREE.DirectionalLight(0xdbe8ff, 0); flash.position.set(-100, 200, -100); s.add(flash);
  w.camera.position.set(80, 26, 90);
  let next = 1.5;
  w.onFrame((t, dt) => {
    drops.position.y = -((t * 90) % 120) + 60;
    drops.position.x = -((t * 22) % 40);
    ship.rotation.z = Math.sin(t * 0.9) * 0.07; ship.rotation.x = Math.sin(t * 0.7) * 0.04; ship.position.y = Math.sin(t * 1.1) * 0.8;
    lh.userData.beam.rotation.y = t * 0.9;
    if (t > next) { flash.intensity = 7; next = t + 2.5 + Math.random() * 4; }
    flash.intensity *= 0.86;
    w.renderer.toneMappingExposure = 0.9 + flash.intensity * 0.12;
    w.camera.lookAt(0, 8, 0);
  });
  return w;
}

export { PALETTE };
