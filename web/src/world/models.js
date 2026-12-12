// Procedural harbor models. Everything is built from primitives + PBR materials,
// so the site needs no external 3D files and stays one self-contained page.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PALETTE = {
  navy: 0x071521, deep: 0x0a2a3a, brass: 0xb8925a, orange: 0xff6a2b, teal: 0x2ec4b6,
  red: 0xc23b2b, blue: 0x2459a6, yellow: 0xe8b130, green: 0x3f8f5a, white: 0xe9eef2, steel: 0x6b7c88,
};
const CONTAINER_COLORS = [0xc23b2b, 0x2459a6, 0x2ec4b6, 0xe8b130, 0xff6a2b, 0x3f8f5a, 0x8a8f96, 0x7b2d6b];

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, ...o });

// ---------- shipping container (corrugated, shared geometry) ----------
let containerGeo = null;
export function containerGeometry() {
  if (containerGeo) return containerGeo;
  const L = 6, H = 2.6, W = 2.44;
  const parts = [new THREE.BoxGeometry(L, H, W)];
  // corrugation ribs on both long sides
  for (let x = -L / 2 + 0.25; x < L / 2 - 0.2; x += 0.32) {
    for (const z of [W / 2 + 0.03, -W / 2 - 0.03]) {
      const r = new THREE.BoxGeometry(0.12, H * 0.9, 0.06);
      r.translate(x, 0, z);
      parts.push(r);
    }
  }
  // roof ribs + corner posts + door bars
  for (let x = -L / 2 + 0.4; x < L / 2; x += 0.6) { const r = new THREE.BoxGeometry(0.2, 0.05, W * 0.92); r.translate(x, H / 2 + 0.02, 0); parts.push(r); }
  for (const x of [-L / 2, L / 2]) for (const z of [-W / 2, W / 2]) { const p = new THREE.BoxGeometry(0.16, H + 0.04, 0.16); p.translate(x, 0, z); parts.push(p); }
  for (const z of [-0.55, -0.2, 0.2, 0.55]) { const b = new THREE.BoxGeometry(0.05, H * 0.86, 0.05); b.translate(L / 2 + 0.04, 0, z); parts.push(b); }
  containerGeo = mergeGeometries(parts);
  containerGeo.computeVertexNormals();
  return containerGeo;
}

export function makeContainer(color = PALETTE.red) {
  const m = new THREE.Mesh(containerGeometry(), mat(color, { roughness: 0.7, metalness: 0.45 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** An InstancedMesh of containers with per-instance colors. */
export function containerStack(positions, seed = 1) {
  const im = new THREE.InstancedMesh(containerGeometry(), mat(0xffffff, { roughness: 0.68, metalness: 0.4 }), Math.max(positions.length, 1));
  const m4 = new THREE.Matrix4();
  const c = new THREE.Color();
  let s = seed;
  positions.forEach((p, i) => {
    m4.makeRotationY(p.ry || 0).setPosition(p.x, p.y, p.z);
    im.setMatrixAt(i, m4);
    s = (s * 9301 + 49297) % 233280;
    im.setColorAt(i, c.setHex(CONTAINER_COLORS[Math.floor((s / 233280) * CONTAINER_COLORS.length)]));
  });
  im.count = positions.length;
  im.castShadow = true; im.receiveShadow = true;
  return im;
}

// ---------- container ship ----------
export function makeShip({ length = 60, beam = 11, hull = 0x1b2630, band = PALETTE.red, load = 0.7, seed = 3 } = {}) {
  const g = new THREE.Group();
  // hull: top-view outline with a pointed bow and rounded stern, extruded downward
  const s = new THREE.Shape();
  const L = length / 2, B = beam / 2;
  s.moveTo(-L, -B * 0.85);
  s.quadraticCurveTo(-L - 2, 0, -L, B * 0.85);
  s.lineTo(L * 0.62, B);
  s.quadraticCurveTo(L * 0.95, B * 0.7, L + 3, 0);
  s.quadraticCurveTo(L * 0.95, -B * 0.7, L * 0.62, -B);
  s.lineTo(-L, -B * 0.85);
  const depth = 7;
  const hg = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2, steps: 1 });
  hg.rotateX(Math.PI / 2);
  hg.translate(0, depth - 4.2, 0);
  const hullMesh = new THREE.Mesh(hg, mat(hull, { roughness: 0.6, metalness: 0.5 }));
  hullMesh.castShadow = true; hullMesh.receiveShadow = true;
  g.add(hullMesh);
  // red antifouling band at the waterline
  const bandMesh = new THREE.Mesh(hg.clone().scale(1.004, 0.26, 1.004), mat(band, { roughness: 0.7 }));
  bandMesh.position.y = -3.3;
  g.add(bandMesh);
  // deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length * 0.98, 0.4, beam * 0.92), mat(0x4a5560, { roughness: 0.9, metalness: 0.2 }));
  deck.position.set(0.5, 2.9, 0); deck.receiveShadow = true;
  g.add(deck);
  // bridge superstructure at the stern
  const bridge = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(6, 9, beam * 0.9), mat(0xe6e9ec, { roughness: 0.5, metalness: 0.1 }));
  block.position.y = 4.5; block.castShadow = true;
  bridge.add(block);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, beam * 1.12), mat(0xe6e9ec, { roughness: 0.5, metalness: 0.1 }));
  wing.position.y = 9; bridge.add(wing);
  for (let i = 0; i < 4; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(6.05, 0.35, beam * 0.82), new THREE.MeshStandardMaterial({ color: 0x1a1206, emissive: 0xffc56b, emissiveIntensity: i === 3 ? 2.2 : 1.1 }));
    win.position.y = 2 + i * 2.1;
    bridge.add(win);
  }
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4.5, 16), mat(0x22303a));
  funnel.position.set(-2.2, 11.2, 0); bridge.add(funnel);
  const fband = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.3, 0.9, 16), mat(PALETTE.orange, { emissive: 0x401000 }));
  fband.position.set(-2.2, 12.2, 0); bridge.add(fband);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 6), mat(0xdddddd));
  mast.position.set(0.8, 12.5, 0); bridge.add(mast);
  const masthead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 3 }));
  masthead.position.set(0.8, 15, 0); bridge.add(masthead);
  bridge.position.set(-L + 5, 3, 0);
  g.add(bridge);
  // container load (bays across the deck, tiers based on load)
  const pos = [];
  const bays = Math.floor((length * 0.78) / 6.3);
  const rows = Math.max(1, Math.floor(beam / 2.6));
  let r = seed;
  for (let b = 0; b < bays; b++) {
    for (let w = 0; w < rows; w++) {
      r = (r * 16807) % 2147483647;
      const tiers = Math.round(load * 5 * (0.55 + 0.45 * ((r % 1000) / 1000)));
      for (let t = 0; t < tiers; t++) pos.push({ x: -L + 12 + b * 6.3, y: 4.4 + t * 2.62, z: (w - (rows - 1) / 2) * 2.5 });
    }
  }
  const stack = containerStack(pos, seed);
  g.add(stack);
  g.userData.stack = stack;
  return g;
}

// ---------- ship-to-shore gantry crane ----------
export function makeCrane({ color = PALETTE.orange } = {}) {
  const g = new THREE.Group();
  const steel = mat(color, { roughness: 0.5, metalness: 0.55 });
  const white = mat(0xe8e8e8, { roughness: 0.5, metalness: 0.4 });
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  for (const x of [-7, 7]) for (const z of [-5, 5]) box(1.1, 32, 1.1, steel, x, 16, z);
  box(16, 1.4, 1.2, steel, 0, 31, 5); box(16, 1.4, 1.2, steel, 0, 31, -5);
  box(1.2, 1.4, 11, steel, -7, 31, 0); box(1.2, 1.4, 11, steel, 7, 31, 0);
  box(15, 0.8, 0.8, steel, 0, 12, 5); box(15, 0.8, 0.8, steel, 0, 12, -5);
  // diagonal braces
  for (const z of [-5, 5]) { const d = box(0.6, 26, 0.6, steel, 0, 20, z); d.rotation.z = Math.atan2(14, 18); }
  // boom (extends over the water toward +z)
  const boom = box(2.2, 2, 62, white, 0, 36, 18);
  box(1.6, 8, 1.6, steel, 0, 40, 0); // A-frame head
  const machine = box(6, 3.2, 6, white, 0, 38.5, -6);
  machine.material = mat(0xdadada);
  // trolley + cable + spreader
  const trolley = new THREE.Group();
  const t = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 3), mat(0x2b3a44)); trolley.add(t);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 4), mat(0x111111)); cable.position.y = -0.5; trolley.add(cable);
  const spreader = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 2.6), mat(PALETTE.yellow)); trolley.add(spreader);
  const load = makeContainer(CONTAINER_COLORS[Math.floor(Math.random() * 6)]);
  trolley.add(load);
  trolley.position.set(0, 34.6, 10);
  g.add(trolley);
  g.userData = { trolley, cable, spreader, load, boom };
  return g;
}

/** Animate a crane: trolley shuttles out over the ship and the spreader lowers/raises. */
export function animateCrane(crane, t, phase = 0) {
  const { trolley, cable, spreader, load } = crane.userData;
  const k = (t * 0.12 + phase) % 1; // 0..1 cycle
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(x, 0), 1));
  let z, drop, carrying;
  if (k < 0.3) { z = 6 + 34 * ease(k / 0.3); drop = 4; carrying = true; }
  else if (k < 0.45) { z = 40; drop = 4 + 16 * ease((k - 0.3) / 0.15); carrying = true; }
  else if (k < 0.6) { z = 40; drop = 20 - 16 * ease((k - 0.45) / 0.15); carrying = false; }
  else if (k < 0.85) { z = 40 - 34 * ease((k - 0.6) / 0.25); drop = 4; carrying = false; }
  else { z = 6; drop = 4 + 10 * Math.sin(Math.PI * (k - 0.85) / 0.15); carrying = k > 0.92; }
  trolley.position.z = z;
  spreader.position.y = -drop;
  load.position.y = -drop - 1.6;
  load.visible = carrying;
  cable.scale.y = drop;
  cable.position.y = -drop / 2;
}

// ---------- lighthouse ----------
export function makeLighthouse() {
  const g = new THREE.Group();
  const H = 24;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - (i + 1) * 0.22, 2.6 - i * 0.22, H / 6, 20), mat(i % 2 ? 0xe9eef2 : 0xc23b2b, { roughness: 0.6, metalness: 0.05 }));
    seg.position.y = H / 12 + (i * H) / 6;
    seg.castShadow = true;
    g.add(seg);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.4, 20), mat(0x22303a)); gallery.position.y = H + 0.2; g.add(gallery);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd98a, emissiveIntensity: 4 }));
  lamp.position.y = H + 1.5; g.add(lamp);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 20), mat(0x22303a)); roof.position.y = H + 3.5; g.add(roof);
  const beamGeo = new THREE.ConeGeometry(9, 90, 24, 1, true);
  beamGeo.translate(0, -45, 0); beamGeo.rotateZ(Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffe7a8, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = H + 1.5;
  g.add(beam);
  const light = new THREE.PointLight(0xffd98a, 60, 80, 1.8); light.position.y = H + 1.5; g.add(light);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6, 1), mat(0x3a3f44, { roughness: 1, metalness: 0, flatShading: true }));
  rock.scale.set(1.4, 0.5, 1.4); rock.position.y = -1; rock.receiveShadow = true; g.add(rock);
  g.userData.beam = beam;
  return g;
}

// ---------- quay / pier with lamps and bollards ----------
export function makeQuay(length = 220) {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(length, 4, 46), mat(0x5b6168, { roughness: 0.95, metalness: 0.05 }));
  slab.position.y = 0; slab.receiveShadow = true; g.add(slab);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(length, 0.5, 1.2), mat(PALETTE.yellow, { roughness: 0.8 }));
  edge.position.set(0, 2.2, 22.4); g.add(edge);
  // crane rails
  for (const z of [10, 21]) { const r = new THREE.Mesh(new THREE.BoxGeometry(length, 0.2, 0.4), mat(0x2a2f35)); r.position.set(0, 2.1, z); g.add(r); }
  // bollards
  for (let x = -length / 2 + 6; x < length / 2; x += 14) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1, 8), mat(0x22282e)); b.position.set(x, 2.5, 21.5); g.add(b);
  }
  // lamp posts with emissive heads (a few real lights only)
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc97a, emissiveIntensity: 5 });
  const pole = mat(0x2b3138);
  let lights = 0;
  for (let x = -length / 2 + 10; x < length / 2; x += 26) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 12, 6), pole); p.position.set(x, 8, -8); g.add(p);
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.8), head); h.position.set(x, 14, -8); g.add(h);
    if (lights++ < 4) { const l = new THREE.PointLight(0xffc97a, 80, 45, 1.6); l.position.set(x, 13, -6); g.add(l); }
  }
  // stacked container yard behind the quay
  const yard = [];
  for (let bx = 0; bx < 10; bx++) for (let bz = 0; bz < 3; bz++) for (let t = 0; t < 1 + ((bx * 7 + bz * 3) % 4); t++) yard.push({ x: -length / 2 + 24 + bx * 7, y: 3.3 + t * 2.62, z: -14 - bz * 2.6 });
  g.add(containerStack(yard, 11));
  return g;
}

// ---------- treasure-style cargo crate (rewards) ----------
export function makeCrate(rarity = 'common') {
  const g = new THREE.Group();
  const wood = mat(0x7a4f2a, { roughness: 0.85, metalness: 0.05 });
  const strap = mat(rarity === 'epic' ? 0xd9a441 : rarity === 'rare' ? 0x2ec4b6 : 0x8a8f96, { roughness: 0.35, metalness: 0.9, emissive: rarity === 'epic' ? 0x3a2200 : 0x000000 });
  const body = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 3), wood); base.position.y = 1.3; base.castShadow = true; body.add(base);
  for (const x of [-1.4, 0, 1.4]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.7, 3.08), strap); s.position.set(x, 1.3, 0); body.add(s); }
  for (let y = 0.4; y < 2.6; y += 0.62) { const p = new THREE.Mesh(new THREE.BoxGeometry(4.04, 0.06, 3.04), mat(0x5a3a1f)); p.position.y = y; body.add(p); }
  g.add(body);
  const lid = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.5, 3.1), wood); top.position.set(0, 0.25, 1.55); lid.add(top);
  for (const x of [-1.4, 1.4]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 3.16), strap); s.position.set(x, 0.25, 1.55); lid.add(s); }
  lid.position.set(0, 2.6, -1.55);
  g.add(lid);
  g.userData = { lid, body };
  return g;
}

// ---------- island for the sea chart ----------
export function makeIsland(seed = 1, radius = 10) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const p = geo.attributes.position;
  let s = seed * 9973;
  for (let i = 0; i < p.count; i++) {
    s = (s * 16807) % 2147483647;
    const n = 0.82 + 0.3 * ((s % 1000) / 1000);
    p.setXYZ(i, p.getX(i) * n, Math.max(p.getY(i) * 0.32 * n, -radius * 0.2), p.getZ(i) * n);
  }
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, mat(0x3f6b4a, { roughness: 1, metalness: 0, flatShading: true }));
  land.castShadow = true; land.receiveShadow = true;
  g.add(land);
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.12, 1.2, 24), mat(0xc9b38a, { roughness: 1, metalness: 0 }));
  beach.position.y = -0.2; g.add(beach);
  return g;
}
