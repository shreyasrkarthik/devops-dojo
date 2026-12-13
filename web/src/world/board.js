// DevOps Gambit: the interactive 3D board (the course map).
// The 12 modules sit on a knight's tour across the board. Pieces are built from
// pieces.json, the same shapes Blender uses for the photoreal renders.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import SHAPES from './pieces.json';
import { TOUR, MODULE_PIECE } from './tour.js';

export { TOUR, MODULE_PIECE };

export const stats = { frames: 0, worlds: 0, degraded: 0 };
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// ---------------------------------------------------------------- pieces
/** Corner-cutting smoothing, identical to scripts/render/common.py chaikin(). */
export function chaikin(pts, iters = 2, closed = false) {
  for (let k = 0; k < iters; k++) {
    const out = closed ? [] : [pts[0]];
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    if (!closed) out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

const geoCache = new Map();
const lathe = (prof, seg) => new THREE.LatheGeometry(chaikin(prof).map(([r, z]) => new THREE.Vector2(Math.max(r, 0), z)), seg);

/** Geometry parts for a piece kind: [{ geo, matrix? }]. Cached per kind + quality. */
function pieceParts(kind, seg = 48) {
  const key = `${kind}:${seg}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const parts = [];
  const add = (geo, m) => parts.push({ geo, m });
  if (kind === 'knight') {
    add(lathe(SHAPES.knightBase, seg));
    const shape = new THREE.Shape(chaikin(SHAPES.knightHead, 2, true).map(([x, y]) => new THREE.Vector2(x, y)));
    const d = SHAPES.knightDepth;
    const g = new THREE.ExtrudeGeometry(shape, { depth: d - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 4 });
    g.translate(0, 0, -(d - 0.1) / 2);
    add(g);
  } else if (kind === 'rook') {
    // body up to the crenellation, then four merlons as extruded ring sectors
    const body = SHAPES.rook.filter(([, z]) => z <= 0.95).concat([[0.21, 0.95], [0, 0.95]]);
    add(lathe(body, seg));
    const n = SHAPES.rookNotches, gap = n.width / 0.3;
    for (let q = 0; q < 4; q++) {
      const a0 = q * Math.PI / 2 + gap / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2 - gap;
      const s = new THREE.Shape();
      s.absarc(0, 0, 0.3, a0, a1, false); s.absarc(0, 0, 0.21, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 8 });
      g.rotateX(-Math.PI / 2); g.translate(0, 0.935, 0);
      add(g);
    }
  } else {
    add(lathe(SHAPES[kind], seg));
    if (kind === 'queen') {
      const q = SHAPES.queenBalls;
      for (let i = 0; i < q.count; i++) {
        const a = (i / q.count) * Math.PI * 2;
        const g = new THREE.SphereGeometry(q.radius, 12, 8); g.translate(q.ring * Math.cos(a), q.z, q.ring * Math.sin(a));
        add(g);
      }
    }
    if (kind === 'king') {
      const [vx, vy, vz, vh] = SHAPES.kingCross.vertical, [hx, hy, hz, hh] = SHAPES.kingCross.horizontal;
      const v = new THREE.BoxGeometry(vx, vz, vy); v.translate(0, vh, 0); add(v);
      const h = new THREE.BoxGeometry(hx, hz, hy); h.translate(0, hh, 0); add(h);
    }
  }
  geoCache.set(key, parts);
  return parts;
}

export const PIECE_HEIGHT = { pawn: 0.93, knight: 1.33, bishop: 1.35, rook: 1.0, queen: 1.49, king: 1.8 };

export function makePiece(kind, material, seg) {
  const g = new THREE.Group();
  for (const { geo } of pieceParts(kind, seg)) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  g.userData.kind = kind;
  return g;
}

export const MATERIALS = () => ({
  ivory: new THREE.MeshPhysicalMaterial({ color: 0xf1ede4, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.2, sheenColor: new THREE.Color(0xfff3e6) }),
  black: new THREE.MeshPhysicalMaterial({ color: 0x0d0d0c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 }),
  orange: new THREE.MeshPhysicalMaterial({ color: 0xe0662d, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }),
  light: new THREE.MeshPhysicalMaterial({ color: 0xe9e4d8, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.05 }),
  dark: new THREE.MeshPhysicalMaterial({ color: 0x121211, roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.04 }),
  frame: new THREE.MeshPhysicalMaterial({ color: 0x0b0a09, roughness: 0.3, clearcoat: 1 }),
  path: new THREE.MeshBasicMaterial({ color: 0xd97757 }),
  pathTodo: new THREE.MeshBasicMaterial({ color: 0x55534d, transparent: true, opacity: 0.8 }),
  ring: new THREE.MeshBasicMaterial({ color: 0xd97757, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
});

// ---------------------------------------------------------------- renderer
export class World {
  constructor(host, { quality } = {}) {
    stats.worlds++;
    this.host = host;
    const mobile = matchMedia('(max-width: 900px)').matches;
    this.quality = quality || (mobile || navigator.webdriver ? 'low' : 'high');
    this.frameMs = navigator.webdriver ? 66 : this.quality === 'low' ? 33 : 0;
    this.lastFrame = 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality === 'high', alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(navigator.webdriver ? 0.6 : Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = this.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'w-labels';
    host.appendChild(this.labels.domElement);
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    this.clock = new THREE.Clock();
    this.updaters = [];
    this.disposed = false;
    this.visible = true;
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    this.io.observe(host);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Adaptive quality: slow frames (weak GPU, software rendering) drop shadows and resolution. */
  adapt(raw) {
    if (this.degraded || this.quality !== 'high') return;
    (this.samples ||= []).push(raw);
    if (this.samples.length < 20) return;
    const avg = this.samples.slice(5).reduce((a, b) => a + b, 0) / (this.samples.length - 5);
    this.samples = [];
    if (avg > 0.045) this.degrade();
  }

  degrade() {
    this.degraded = true;
    stats.degraded++;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = false;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  onFrame(fn) { this.updaters.push(fn); return fn; }

  label(html, pos, cls = '') {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `w-label ${cls}`;
    el.innerHTML = html;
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
    this.onResize?.(w, h);
  }

  loop() {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible || document.hidden || document.querySelector('#modal:not([hidden])')) return;
    const now = performance.now();
    if (this.frameMs && now - this.lastFrame < this.frameMs) return;
    this.lastFrame = now;
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    this.adapt(raw);
    const t = this.clock.elapsedTime;
    if (!reduceMotion()) for (const f of this.updaters) f(t, dt);
    else if (!this.drewStill) { for (const f of this.updaters) f(2, 0.016); this.drewStill = true; }
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    stats.frames++;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => m.dispose?.()); });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.host.innerHTML = '';
  }
}

// ---------------------------------------------------------------- the course board
const sq = ([f, r]) => new THREE.Vector3(f - 3.5, 0, 3.5 - r);

/**
 * modules: [{ id, title, done, total }]; current: module id the player is on; onPick(id).
 * Captured (finished) openings show ivory pieces, the ones ahead are black, and your orange king stands on the current one.
 */
export function boardScene(host, { modules, current, onPick }) {
  const w = new World(host);
  const M = MATERIALS();
  const seg = w.quality === 'high' ? 64 : 32;
  const s = w.scene;

  // lights: soft key with shadows, warm orange rim from behind, low fill
  s.add(new THREE.HemisphereLight(0xfff6ea, 0x0b0a09, 0.35));
  const key = new THREE.DirectionalLight(0xfff2e2, 2.4);
  key.position.set(-6, 11, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  s.add(key);
  const rim = new THREE.DirectionalLight(0xff8a55, 2.2); rim.position.set(5, 4, -9); s.add(rim);

  // board: 64 bevel-free tiles (instanced) on an ebony frame
  const tile = new THREE.BoxGeometry(0.985, 0.12, 0.985);
  const lightT = new THREE.InstancedMesh(tile, M.light, 32), darkT = new THREE.InstancedMesh(tile, M.dark, 32);
  let li = 0, di = 0;
  const m4 = new THREE.Matrix4();
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const p = sq([f, r]);
    m4.makeTranslation(p.x, -0.06, p.z);
    if ((f + r) % 2 === 0) darkT.setMatrixAt(di++, m4); else lightT.setMatrixAt(li++, m4);
  }
  for (const t of [lightT, darkT]) { t.receiveShadow = true; s.add(t); }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9, 0.34, 9), M.frame);
  frame.position.y = -0.2; frame.receiveShadow = true; s.add(frame);

  // the path: each knight move drawn as an L of thin bars just above the board
  const curIdx = Math.max(0, modules.findIndex((m) => m.id === current));
  const bar = (a, b, mat) => {
    const len = a.distanceTo(b) + 0.06;
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, len), mat);
    g.position.copy(a).add(b).multiplyScalar(0.5); g.position.y = 0.008;
    g.lookAt(b.x, 0.008, b.z);
    s.add(g);
  };
  for (let i = 0; i + 1 < modules.length; i++) {
    const a = sq(TOUR[i]), b = sq(TOUR[i + 1]);
    const long = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'x' : 'z';
    const corner = long === 'x' ? new THREE.Vector3(b.x, 0, a.z) : new THREE.Vector3(a.x, 0, b.z);
    const mat = i < curIdx ? M.path : M.pathTodo;
    bar(a, corner, mat); bar(corner, b, mat);
  }

  // pieces and labels
  const pickables = [];
  const narrow = () => host.clientWidth / Math.max(1, host.clientHeight) < 1.1 || host.clientWidth < 640;
  const labels = [];
  modules.forEach((m, i) => {
    const p = sq(TOUR[i]);
    const isCur = i === curIdx;
    const done = m.total && m.done === m.total;
    const kind = isCur ? 'king' : MODULE_PIECE[i] || 'pawn';
    const piece = makePiece(kind, isCur ? M.orange : done ? M.ivory : M.black, seg);
    piece.position.copy(p);
    // knights show their profile to the camera: yours face right, the opponent's face left
    piece.rotation.y = kind === 'knight' ? (isCur || done ? -0.35 : Math.PI + 0.35) : (i * 0.7);
    piece.traverse((o) => { o.userData.module = m.id; });
    s.add(piece);
    pickables.push(piece);
    // a hit area covering the whole square, so small pieces are easy to tap
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(p.x, 0.03, p.z); hit.userData.module = m.id; s.add(hit); pickables.push(hit);
    if (isCur) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 64), M.ring);
      ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.006, p.z); s.add(ring);
      w.onFrame((t) => { const k = 1 + 0.06 * Math.sin(t * 2.4); ring.scale.set(k, k, k); });
    }
    const h = PIECE_HEIGHT[kind] + 0.25;
    const lbl = w.label('', new THREE.Vector3(p.x, h, p.z), `${done ? 'done' : ''} ${isCur ? 'current' : ''}`);
    lbl.element.dataset.mod = m.id;
    lbl.element.title = m.title;
    lbl.element.addEventListener('click', (e) => { e.stopPropagation(); onPick?.(m.id); });
    labels.push({ lbl, i, m });
  });
  const paintLabels = () => {
    const n = narrow();
    for (const { lbl, i, m } of labels) {
      lbl.element.classList.toggle('num', n);
      lbl.element.innerHTML = n ? `${i + 1}` : `<span>${i + 1}</span> ${m.title}<small>${m.done}/${m.total}</small>`;
    }
  };
  paintLabels();

  // camera: frame the whole board for any screen shape; portrait screens look more top-down
  const target = new THREE.Vector3(0, 0, 0.2);
  // fit by projecting the board's corners (plus label height) and backing off until all are inside the view
  const corners = [];
  for (const x of [-4.6, 4.6]) for (const z of [-4.6, 4.6]) for (const y of [0, 2.1]) corners.push(new THREE.Vector3(x, y, z));
  const place = (d, elev, az = 0) => {
    w.camera.position.set(Math.sin(az) * d * Math.cos(elev), d * Math.sin(elev), Math.cos(az) * d * Math.cos(elev) + target.z);
    w.camera.lookAt(target);
    w.camera.updateMatrixWorld();
  };
  w.onResize = () => {
    const tall = w.camera.aspect < 1.1;
    const elev = THREE.MathUtils.degToRad(tall ? 57 : 50);
    let d = 6;
    for (let k = 0; k < 80; k++) {
      place(d, elev, 0.08);
      const ok = corners.every((c) => { const p = c.clone().project(w.camera); return Math.abs(p.x) < 0.96 && p.y < 0.9 && p.y > -0.97; });
      if (ok) break;
      d *= 1.04;
    }
    w.base = { d, elev };
    paintLabels?.();
  };
  w.onResize();
  w.onFrame((t) => {
    const { d, elev } = w.base;
    place(d, elev, Math.sin(t * 0.09) * 0.08);
  });

  // clicks / taps on squares and pieces
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const pick = (e) => {
    const r = w.renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, w.camera);
    const hit = ray.intersectObjects(pickables, true)[0];
    return hit?.object.userData.module || null;
  };
  w.renderer.domElement.addEventListener('click', (e) => { const id = pick(e); if (id) onPick?.(id); });
  w.renderer.domElement.addEventListener('pointermove', (e) => { w.renderer.domElement.style.cursor = pick(e) ? 'pointer' : ''; });
  return w;
}
