import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  asphaltTexture, grassTexture, pavingTexture, roofTexture, stoneTexture,
  facadeMaterial, createWaterMaterial, createTreeMaterials, groundDetailTexture,
} from './materials.js';

const V2 = THREE.Vector2;
const flat = (g) => (g.index ? g.toNonIndexed() : g);
const mergeFlat = (geos, useGroups = false) => mergeGeometries(geos.map(flat), useGroups);

/* ---------------- polygon helpers ---------------- */
export function signedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}
export function ensureCCW(poly) { return signedArea(poly) < 0 ? [...poly].reverse() : poly; }

export function polygonGeometry(poly, y = 0) {
  const p = ensureCCW(poly);
  const contour = p.map(([x, z]) => new V2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos = [], nor = [], uv = [];
  for (const f of faces) {
    // x-z contours triangulate clockwise when viewed from +y; reverse for upward faces
    for (const idx of f.slice().reverse()) {
      const [x, z] = p[idx];
      pos.push(x, y, z); nor.push(0, 1, 0); uv.push(x / 5.5, z / 5.5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export function wallGeometry(poly, h, y0 = 0) {
  const p = ensureCCW(poly);
  const pos = [], nor = [], uv = [];
  let acc = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    let nx = dz / len, nz = -dx / len;
    const u0 = acc / 3.0, u1 = (acc + len) / 3.0;
    acc += len;
    const y1 = y0, y2 = y0 + h;
    // two triangles, outward normal
    pos.push(x1, y1, z1, x2, y1, z2, x2, y2, z2, x1, y1, z1, x2, y2, z2, x1, y2, z1);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    uv.push(u0, 0, u1, 0, u1, h / 3.35, u0, 0, u1, h / 3.35, u0, h / 3.35);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export function ribbonGeometry(points, width, y = 0, uvScale = 1) {
  const pts = [];
  for (const p of points) {
    if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.15) pts.push(p);
  }
  if (pts.length < 2) return null;
  const pos = [], nor = [], uv = [];
  let acc = 0;
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let nx = -dz, nz = dx;
    // miter
    let miter = 1;
    if (i > 0 && i < pts.length - 1) {
      const pdx = pts[i][0] - prev[0], pdz = pts[i][1] - prev[1];
      const ndx = next[0] - pts[i][0], ndz = next[1] - pts[i][1];
      const pl = Math.hypot(pdx, pdz) || 1, nl = Math.hypot(ndx, ndz) || 1;
      const dot = (pdx / pl) * (ndx / nl) + (pdz / pl) * (ndz / nl);
      miter = Math.min(2.2, 1 / Math.max(0.55, Math.sqrt((1 + dot) / 2)));
    }
    const hw = width / 2 * miter;
    left.push([pts[i][0] + nx * hw, pts[i][1] + nz * hw]);
    right.push([pts[i][0] - nx * hw, pts[i][1] - nz * hw]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const v0 = acc / (8 / uvScale), v1 = (acc + seg) / (8 / uvScale);
    acc += seg;
    const l0 = left[i], r0 = right[i], l1 = left[i + 1], r1 = right[i + 1];
    pos.push(l0[0], y, l0[1], r0[0], y, r0[1], r1[0], y, r1[1]);
    pos.push(l0[0], y, l0[1], r1[0], y, r1[1], l1[0], y, l1[1]);
    for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
    uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export function offsetPolyline(points, off) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    out.push([points[i][0] - dz * off, points[i][1] + dx * off]);
  }
  return out;
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}
export function bboxOf(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return { x0, z0, x1, z1 };
}

/* ---------------- materials for ground ---------------- */
export function makeGroundMaterials() {
  const asph = asphaltTexture(); asph.repeat.set(1, 1);
  const grass = grassTexture();
  const pave = pavingTexture();
  const roof = roofTexture();
  const stone = stoneTexture();
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asph, color: 0xffffff, roughness: 0.97, metalness: 0.0 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1.0, metalness: 0.0 });
  const pathMat = new THREE.MeshStandardMaterial({ map: pave, color: 0xc9bea8, roughness: 0.95 });
  const paveMat = new THREE.MeshStandardMaterial({ map: pave, color: 0xd9d0bd, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roof, color: 0xffffff, roughness: 0.96 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone, color: 0xffffff, roughness: 0.9 });
  for (const m of [asph, grass, pave, roof, stone]) m.anisotropy = 8;
  return { asphaltMat, grassMat, pathMat, paveMat, roofMat, stoneMat, textures: { asph, grass, pave, roof, stone } };
}

/* ---------------- tree geometry ---------------- */
function ni(g) { return g.index ? g.toNonIndexed() : g; }
let treeBlobDetail = 0;
function blob(r, x, y, z, sx = 1, sy = 1, sz = 1, color = 0xffffff, detail = treeBlobDetail) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const n = 1 + 0.13 * Math.sin(vx * 1.7 + vy * 2.3) + 0.09 * Math.cos(vz * 2.1 - vy * 1.3);
    pos.setXYZ(i, vx * n * sx, vy * n * sy, vz * n * sz);
  }
  g.translate(x, y, z);
  g.computeVertexNormals();
  const p2 = g.attributes.position;
  const col = new Float32Array(p2.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < p2.count; i++) {
    const v = 0.78 + Math.random() * 0.36;
    col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return ni(g);
}
function trunkGeo(h, r0, r1) {
  const parts = [];
  const t = new THREE.CylinderGeometry(r0, r1, h, 7, 1);
  t.translate(0, h / 2, 0);
  parts.push(ni(t));
  const flare = new THREE.CylinderGeometry(r1 * 1.55, r1 * 2.1, 0.9, 7, 1);
  flare.translate(0, 0.45, 0);
  parts.push(ni(flare));
  return mergeGeometries(parts);
}
function branchGeo(ax, ay, az, bx, by, bz, r0, r1) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const d = b.clone().sub(a); const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(ax, ay, az);
  return ni(g);
}
function treeTrunk(h, r0, r1, branches) {
  const parts = [trunkGeo(h, r0, r1)];
  for (const br of branches) parts.push(branchGeo(0, h * br[0], 0, br[1], h * br[2], br[3], r1 * 0.55, r1 * 0.20));
  return mergeGeometries(parts);
}
export function treeGeometries(quality = 'low') {
  const high = quality === 'high';
  treeBlobDetail = high ? 2 : 0;
  const out = {};
  // plane tree: tall trunk, broad layered canopy
  {
    const parts = [
      blob(3.0, 0, 9.3, 0, 1.12, 0.78, 1.08, 0x5f7f3e),
      blob(2.5, -2.6, 8.7, 0.8, 1.0, 0.78, 1.0, 0x6b8b45),
      blob(2.4, 2.6, 8.9, -0.7, 1.0, 0.78, 1.0, 0x587736),
      blob(2.2, 0.3, 10.9, 0.5, 1.05, 0.72, 1.0, 0x74934b),
      blob(1.9, -2.2, 10.4, -1.2, 0.95, 0.7, 0.95, 0x698842),
      blob(1.9, 2.4, 10.6, 1.1, 0.95, 0.7, 0.95, 0x607f3c),
      blob(1.7, 0.0, 7.7, -2.1, 0.95, 0.68, 0.95, 0x557433),
    ];
    out.plane = {
      trunk: treeTrunk(7.0, 0.24, 0.48, [[0.72, -2.4, 0.95, 0.6], [0.74, 2.5, 0.96, -0.5], [0.7, 0.3, 1.0, 2.4], [0.68, -0.2, 0.98, -2.3]]),
      canopy: mergeGeometries(parts),
    };
  }
  // pine: conical tiers
  {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const r = 2.7 - i * 0.44, y = 5.2 + i * 2.0, h = 4.4 - i * 0.3;
      const g = new THREE.ConeGeometry(r, h, high ? 9 : 7, 1);
      g.translate(0, y, 0);
      const pos = g.attributes.position; const col = new Float32Array(pos.count * 3); const c = new THREE.Color(0x2b4b30);
      for (let k = 0; k < pos.count; k++) { const v = 0.78 + Math.random() * 0.38; col[k * 3] = c.r * v; col[k * 3 + 1] = c.g * v; col[k * 3 + 2] = c.b * v; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(ni(g));
    }
    out.pine = { trunk: treeTrunk(5.6, 0.20, 0.40, [[0.85, 2.2, 0.95, 0.4], [0.88, -2.1, 0.97, -0.5]]), canopy: mergeGeometries(parts) };
  }
  // ginkgo
  {
    const parts = [
      blob(2.9, 0, 8.8, 0, 0.9, 1.12, 0.9, 0x8f9a3f),
      blob(2.1, -2.0, 7.9, 0.4, 0.9, 0.9, 0.9, 0x9ca745),
      blob(2.0, 1.9, 8.2, -0.4, 0.9, 0.9, 0.9, 0x87933a),
      blob(1.8, 0.4, 10.6, 0.6, 0.9, 0.9, 0.9, 0xa5ae4c),
    ];
    out.ginkgo = { trunk: treeTrunk(6.2, 0.22, 0.42, [[0.8, -2.0, 0.96, 0.5], [0.82, 2.1, 0.97, -0.4]]), canopy: mergeGeometries(parts) };
  }
  // willow: wide pale canopy + hanging strands
  {
    const parts = [
      blob(3.6, 0, 7.8, 0, 1.22, 0.66, 1.18, 0x78994f),
      blob(2.4, -2.7, 7.1, 0.3, 0.9, 0.75, 0.9, 0x83a258),
      blob(2.4, 2.8, 7.2, -0.3, 0.9, 0.75, 0.9, 0x83a258),
    ];
    for (let i = 0; i < (high ? 14 : 8); i++) {
      const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 1.5;
      const g = new THREE.ConeGeometry(0.30, 3.6 + Math.random() * 2.6, 4, 1);
      g.rotateX(Math.PI); g.translate(Math.cos(a) * r, 6.6, Math.sin(a) * r);
      const pos = g.attributes.position; const col = new Float32Array(pos.count * 3); const c = new THREE.Color(0x8aa85f);
      for (let k = 0; k < pos.count; k++) { const v = 0.8 + Math.random() * 0.3; col[k * 3] = c.r * v; col[k * 3 + 1] = c.g * v; col[k * 3 + 2] = c.b * v; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(ni(g));
    }
    out.willow = { trunk: treeTrunk(6.0, 0.26, 0.48, [[0.78, -2.2, 0.93, 0.7], [0.8, 2.3, 0.94, -0.6]]), canopy: mergeGeometries(parts) };
  }
  // cherry
  {
    const parts = [
      blob(2.2, 0, 5.6, 0, 1.15, 0.8, 1.15, 0xdf9cae),
      blob(1.7, -1.7, 5.1, 0.4, 0.95, 0.8, 0.95, 0xe9adbc),
      blob(1.6, 1.6, 5.2, -0.3, 0.95, 0.8, 0.95, 0xd991a4),
      blob(1.4, 0.2, 6.5, 0.6, 0.95, 0.8, 0.95, 0xefb9c6),
    ];
    out.cherry = { trunk: treeTrunk(4.2, 0.18, 0.34, [[0.8, -1.5, 0.95, 0.3], [0.82, 1.6, 0.96, -0.4]]), canopy: mergeGeometries(parts) };
  }
  return out;
}

/* ---------------- world builder ---------------- */
export async function buildWorld(scene, data, progress = () => {}) {
  const group = new THREE.Group(); group.name = 'world'; scene.add(group);
  const gm = makeGroundMaterials();
  const facadeMats = [];
  const colliders = [];
  const buildingMeshes = [];
  const stats = { buildings: 0, trees: data.trees.length };

  /* ---- satellite ground ---- */
  const sat = data.meta.sat;
  const detail = groundDetailTexture();
  // far ground so the world never ends in a void
  {
    const g = new THREE.PlaneGeometry(26000, 26000);
    const m = new THREE.MeshStandardMaterial({ color: 0xb9c9d4, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -0.55;
    mesh.receiveShadow = true;
    mesh.name = 'far-ground';
    group.add(mesh);
  }
  // wider city context (Esri z17)
  if (data.meta.ctx && data.meta.ctx.w) {
    const c = data.meta.ctx;
    await new Promise((res) => {
      new THREE.TextureLoader().load('./assets/textures/context.jpg', (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        const g = new THREE.PlaneGeometry(c.x1 - c.x0, c.z1 - c.z0);
        const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0, bumpMap: detail, bumpScale: 0.12 });
        const mesh = new THREE.Mesh(g, m);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set((c.x0 + c.x1) / 2, -0.16, (c.z0 + c.z1) / 2);
        mesh.receiveShadow = true; mesh.name = 'context';
        group.add(mesh); res();
      }, undefined, () => res());
    });
  }
  // campus high-res satellite with soft edge
  function edgeAlpha() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'destination-out';
    const b = 34;
    const grads = [
      [0, 0, b, 0, 0, 0, 0, 512],
      [512, 0, 512 - b, 0, 0, 0, 0, 512],
      [0, 0, 0, b, 0, 0, 512, 0],
      [0, 512, 0, 512 - b, 0, 0, 512, 0],
    ];
    for (const gr of grads) {
      const lg = g.createLinearGradient(gr[0], gr[1], gr[2], gr[3]);
      lg.addColorStop(0, 'rgba(0,0,0,1)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(gr[4], gr[5], gr[6], gr[7]);
    }
    const t = new THREE.CanvasTexture(cv); return t;
  }
  await new Promise((res, rej) => {
    new THREE.TextureLoader().load('./assets/textures/satellite.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
      const g = new THREE.PlaneGeometry(sat.x1 - sat.x0, sat.z1 - sat.z0);
      const m = new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.94, metalness: 0,
        bumpMap: detail, bumpScale: 0.10,
        transparent: true, alphaMap: edgeAlpha(), alphaTest: 0.01, depthWrite: true,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((sat.x0 + sat.x1) / 2, -0.06, (sat.z0 + sat.z1) / 2);
      mesh.receiveShadow = true;
      mesh.name = 'satellite';
      group.add(mesh);
      res();
    }, undefined, rej);
  });
  progress(8, '铺设卫星底图…');

  /* ---- green areas ---- */
  {
    const geos = [];
    for (const gr of data.green) {
      if (gr.poly.length < 3) continue;
      const g = polygonGeometry(gr.poly, 0.035);
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      const base = 0.86 + Math.random() * 0.2;
      for (let i = 0; i < n; i++) { col[i * 3] = base; col[i * 3 + 1] = base; col[i * 3 + 2] = base; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geos.push(g);
    }
    if (geos.length) {
      const merged = mergeFlat(geos, false);
      const mesh = new THREE.Mesh(merged, gm.grassMat);
      mesh.receiveShadow = true; mesh.name = 'green';
      group.add(mesh);
    }
  }

  /* ---- water ---- */
  const waterUniforms = [];
  const waterMat = createWaterMaterial();
  waterUniforms.push(waterMat.uniforms);
  {
    const geos = [];
    for (const w of data.water) {
      if (w.poly.length < 3) continue;
      geos.push(polygonGeometry(w.poly, 0.10));
      // stone rim
      const rim = ribbonGeometry([...w.poly, w.poly[0]], 1.8, 0.14);
      if (rim) geos.push(rim);
    }
    if (geos.length) {
      const merged = mergeFlat(geos, false);
      const mesh = new THREE.Mesh(merged, waterMat);
      mesh.name = 'water'; mesh.renderOrder = 2;
      group.add(mesh);
    }
  }

  /* ---- pitches ---- */
  for (const p of data.pitches) {
    const bb = bboxOf(p.poly);
    const w = Math.max(4, bb.x1 - bb.x0), d = Math.max(4, bb.z1 - bb.z0);
    const { tex, rep } = pitchTexture(p.sport, w, d, p.name);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
    const g = new THREE.PlaneGeometry(w, d);
    const mesh = new THREE.Mesh(g, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((bb.x0 + bb.x1) / 2, 0.055, (bb.z0 + bb.z1) / 2);
    mesh.receiveShadow = true; mesh.name = 'pitch';
    group.add(mesh);
  }

  /* ---- roads ---- */
  const roadGeos = [], sideGeos = [], pathGeos = [];
  for (const r of data.roads) {
    const isPath = ['footway', 'path', 'steps', 'cycleway', 'pedestrian'].includes(r.hw);
    const g = ribbonGeometry(r.pts, r.w, isPath ? 0.07 : 0.045);
    if (!g) continue;
    (isPath ? pathGeos : roadGeos).push(g);
    if (!isPath && r.w >= 6) {
      for (const side of [-1, 1]) {
        const line = offsetPolyline(r.pts, side * (r.w / 2 + 1.25));
        const sg = ribbonGeometry(line, 2.2, 0.075);
        if (sg) sideGeos.push(sg);
      }
    }
  }
  if (roadGeos.length) { const m = new THREE.Mesh(mergeFlat(roadGeos, false), gm.asphaltMat); m.receiveShadow = true; m.name = 'roads'; group.add(m); }
  if (sideGeos.length) { const m = new THREE.Mesh(mergeFlat(sideGeos, false), gm.pathMat); m.receiveShadow = true; m.name = 'sidewalks'; group.add(m); }
  if (pathGeos.length) { const m = new THREE.Mesh(mergeFlat(pathGeos, false), gm.pathMat); m.receiveShadow = true; m.name = 'paths'; group.add(m); }
  progress(16, '铺装道路与广场…');

  /* ---- plazas ---- */
  const plazas = [
    { poly: rect(-52, -528, 46, -452), tex: 'pave' },       // north gate forecourt
    { poly: rect(-48, -292, 42, -202), tex: 'pave' },       // tengfei plaza
    { poly: rect(-56, -62, 48, 112), tex: 'pave' },         // library - four inventions
    { poly: circlePoly(-2, 164, 40, 8), tex: 'pave' },      // main courtyard
    { poly: rect(-52, 470, 46, 548), tex: 'pave' },         // south gate
    { poly: rect(-62, 288, 56, 352), tex: 'grass' },        // south lawn edge
  ];
  const paveGeos = [], lawnGeos = [];
  for (const pl of plazas) {
    const g = polygonGeometry(pl.poly, 0.09);
    if (pl.tex === 'grass') { lawnGeos.push(g); } else { paveGeos.push(g); }
  }
  // four lawn panels in the Four Great Inventions plaza, like the real forecourt
  for (const [x0, z0, x1, z1] of [
    [-44, -2, -20, 30], [14, -2, 38, 30],
    [-44, 48, -20, 80], [14, 48, 38, 80],
  ]) {
    lawnGeos.push(polygonGeometry(rect(x0, z0, x1, z1), 0.095));
  }
  if (paveGeos.length) { const m = new THREE.Mesh(mergeFlat(paveGeos, false), gm.paveMat); m.receiveShadow = true; m.name = 'plazas'; group.add(m); }
  // north gate approach walk + zebra crossing
  {
    const walk = polygonGeometry(rect(-34, -592, 30, -555), 0.085);
    const wm = new THREE.Mesh(walk, gm.pathMat); wm.receiveShadow = true; wm.name = 'gate-walk'; group.add(wm);
    // the OSM way is split at the gate, leaving a hole in the asphalt: patch it
    const roadFix = polygonGeometry(rect(-150, -555, 150, -528), 0.058);
    const rm = new THREE.Mesh(roadFix, gm.asphaltMat); rm.receiveShadow = true; rm.name = 'gate-road'; group.add(rm);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe8e6dc, roughness: 0.85 });
    const sg = [];
    for (let i = 0; i < 18; i++) {
      const g = new THREE.BoxGeometry(0.55, 0.012, 3.2);
      g.translate(-9.0 + i * 1.05, 0.064, -541.5);
      sg.push(g);
    }
    // center lane dashes, kept clear of the crossing
    for (let i = -12; i <= 12; i++) {
      if (Math.abs(i) < 4) continue;
      const g = new THREE.BoxGeometry(2.6, 0.025, 0.16);
      g.translate(i * 10, 0.072, -535.2);
      sg.push(g);
      const g2 = new THREE.BoxGeometry(2.6, 0.025, 0.16);
      g2.translate(i * 10, 0.072, -547.8);
      sg.push(g2);
    }
    const sm = new THREE.Mesh(mergeFlat(sg, false), stripeMat); sm.receiveShadow = true; sm.name = 'zebra'; group.add(sm);
    // ceremonial axis promenade from north gate to library
    const axis = polygonGeometry(rect(-15, -456, 11, -60), 0.082);
    const am = new THREE.Mesh(axis, gm.paveMat); am.receiveShadow = true; am.name = 'axis'; group.add(am);
    for (const x of [-15.6, 11.6]) {
      const edge = polygonGeometry(rect(x - 0.6, -456, x + 0.6, -60), 0.09);
      const em = new THREE.Mesh(edge, gm.stoneMat); em.receiveShadow = true; group.add(em);
    }
  }
  if (lawnGeos.length) {
    const geos = lawnGeos.map(g => { const n = g.attributes.position.count; const c = new Float32Array(n * 3); c.fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
    const m = new THREE.Mesh(mergeFlat(geos, false), gm.grassMat); m.receiveShadow = true; group.add(m);
  }

  /* ---- buildings ---- */
  const outsideWall = [], outsideRoof = [];
  const roofMat = gm.roofMat.clone();
  roofMat.vertexColors = true;
  // Inside-campus buildings are batched into a handful of draw calls. Each
  // merged mesh keeps a face-index -> building map so clicking a facade still
  // opens the correct building archive.
  const insideWalls = {
    stone: { geos: [], ranges: [], cursor: 0 },
    brick: { geos: [], ranges: [], cursor: 0 },
    plain: { geos: [], ranges: [], cursor: 0 },
  };
  const insideRoofGeos = [], insideRoofRanges = [];
  let roofCursor = 0;
  for (let i = 0; i < data.buildings.length; i++) {
    const b = data.buildings[i];
    if (b.poly.length < 3) continue;
    const bb = bboxOf(b.poly);
    colliders.push({ poly: b.poly, bb, name: b.name, h: b.h });
    if (b.hero) { continue; } // GLB landmark replaces it
    const h = Math.max(3, b.h);
    const isBrick = ['oldbrick', 'dorm'].includes(b.kind);
    let wallH = h, roofExtra = 0;
    if (b.kind === 'pyramid') { wallH = Math.max(6, h - 8); roofExtra = 8; }
    const wall = wallGeometry(b.poly, wallH, 0.18);
    const roof = polygonGeometry(b.poly, wallH + 0.18);
    const roofParts = [roof];
    // parapet
    const par = parapetGeometry(b.poly, wallH + 0.18, 0.9, 0.26);
    if (par) roofParts.push(par);
    // rooftop boxes
    if (b.area > 500) {
      const rnd = mulberry(((typeof b.id === 'number' ? b.id : parseInt(b.id, 10) || i) * 7 + 13));
      const cnt = b.area > 3000 ? 4 : b.area > 1200 ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        const sx = 2 + rnd() * 3.5, sz = 2 + rnd() * 3.5, sy = 1.2 + rnd() * 2.2;
        const px = bb.x0 + 4 + rnd() * Math.max(1, bb.x1 - bb.x0 - 8);
        const pz = bb.z0 + 4 + rnd() * Math.max(1, bb.z1 - bb.z0 - 8);
        if (!pointInPoly(px, pz, b.poly)) continue;
        const box = new THREE.BoxGeometry(sx, sy, sz);
        box.translate(px, wallH + 0.18 + sy / 2, pz);
        roofParts.push(box);
      }
    }
    // pyramid roof for Siyuan
    if (b.kind === 'pyramid') {
      const w = bb.x1 - bb.x0, d = bb.z1 - bb.z0;
      const cone = new THREE.ConeGeometry(0.5, 1, 4, 1);
      cone.rotateY(Math.PI / 4);
      cone.scale(w * 1.02, roofExtra, d * 1.02);
      cone.translate((bb.x0 + bb.x1) / 2, wallH + 0.18 + roofExtra / 2, (bb.z0 + bb.z1) / 2);
      roofParts.push(cone);
    }
    const roofMerged = mergeFlat(roofParts.map(g => {
      if (!g.attributes.uv) {
        const n = g.attributes.position.count; g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
      }
      return g;
    }), false);

    if (b.inside) {
      const bucket = b.kind === 'wallhouse'
        ? insideWalls.plain
        : (isBrick ? insideWalls.brick : insideWalls.stone);
      const wn = wall.attributes.position.count;
      const wc = new Float32Array(wn * 3);
      const wallColor = new THREE.Color(b.wall);
      for (let k = 0; k < wn; k++) { wc[k * 3] = wallColor.r; wc[k * 3 + 1] = wallColor.g; wc[k * 3 + 2] = wallColor.b; }
      wall.setAttribute('color', new THREE.BufferAttribute(wc, 3));
      const wallFaces = wn / 3;
      bucket.ranges.push({ start: bucket.cursor, end: bucket.cursor + wallFaces, b });
      bucket.cursor += wallFaces;
      bucket.geos.push(wall);

      const rn = roofMerged.attributes.position.count;
      const rc = new Float32Array(rn * 3);
      const roofColor = new THREE.Color(b.roof).multiplyScalar(1.18);
      for (let k = 0; k < rn; k++) { rc[k * 3] = roofColor.r; rc[k * 3 + 1] = roofColor.g; rc[k * 3 + 2] = roofColor.b; }
      roofMerged.setAttribute('color', new THREE.BufferAttribute(rc, 3));
      const roofFaces = rn / 3;
      insideRoofRanges.push({ start: roofCursor, end: roofCursor + roofFaces, b });
      roofCursor += roofFaces;
      insideRoofGeos.push(roofMerged);

      stats.buildings++;
    } else {
      const wallG = wall.clone();
      const n = wallG.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = new THREE.Color(b.wall);
      for (let k = 0; k < n; k++) { col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
      wallG.setAttribute('color', new THREE.BufferAttribute(col, 3));
      outsideWall.push(wallG);
      const roofG = roofMerged.clone();
      const nr = roofG.attributes.position.count;
      const cr = new Float32Array(nr * 3); const rc = new THREE.Color(b.roof).multiplyScalar(1.18);
      for (let k = 0; k < nr; k++) { cr[k * 3] = rc.r; cr[k * 3 + 1] = rc.g; cr[k * 3 + 2] = rc.b; }
      roofG.setAttribute('color', new THREE.BufferAttribute(cr, 3));
      outsideRoof.push(roofG);
    }
  }
  function addInsideBatches(bucket, material, name) {
    if (!bucket.geos.length) return;
    const mesh = new THREE.Mesh(mergeFlat(bucket.geos, false), material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.name = name;
    mesh.userData.buildingRanges = bucket.ranges;
    group.add(mesh);
    buildingMeshes.push(mesh);
  }
  const stoneFacade = facadeMaterial({ color: '#ffffff', kind: 'generic', seed: 0.0, brick: false });
  stoneFacade.vertexColors = true;
  facadeMats.push(stoneFacade);
  addInsideBatches(insideWalls.stone, stoneFacade, 'buildings-stone');

  const brickFacade = facadeMaterial({ color: '#ffffff', kind: 'oldbrick', seed: 0.0, brick: true });
  brickFacade.vertexColors = true;
  facadeMats.push(brickFacade);
  addInsideBatches(insideWalls.brick, brickFacade, 'buildings-brick');

  addInsideBatches(insideWalls.plain, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0 }), 'buildings-plain');

  if (insideRoofGeos.length) {
    const roofMesh = new THREE.Mesh(mergeFlat(insideRoofGeos, false), roofMat);
    roofMesh.castShadow = true; roofMesh.receiveShadow = true;
    roofMesh.name = 'roofs';
    roofMesh.userData.buildingRanges = insideRoofRanges;
    group.add(roofMesh);
    buildingMeshes.push(roofMesh);
  }

  if (outsideWall.length) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
    const merged = mergeFlat(outsideWall, false);
    const mesh = new THREE.Mesh(merged, m); mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'city';
    group.add(mesh);
  }
  if (outsideRoof.length) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    const mesh = new THREE.Mesh(mergeFlat(outsideRoof, false), m); mesh.receiveShadow = true;
    group.add(mesh);
  }
  progress(38, '筑起教学楼与宿舍…');

  /* ---- trees ---- */
  const treeGeos = treeGeometries('low');
  const treeGeosHigh = treeGeometries('high');
  const { canopy: canopyMat, trunk: trunkMat } = createTreeMaterials();
  const treeGroups = {};
  for (const t of data.trees) {
    (treeGroups[t.t] ||= []).push(t);
  }
  const treeRoot = new THREE.Group(); treeRoot.name = 'trees';
  // In walk/fly mode only nearby canopy chunks are drawn; the global canopy
  // meshes stay for the overview where the whole campus is visible.
  const treeWalkRoot = new THREE.Group(); treeWalkRoot.name = 'trees-walk'; treeWalkRoot.visible = false;
  for (const [type, list] of Object.entries(treeGroups)) {
    const geo = treeGeos[type] || treeGeos.plane;
    const trunkMesh = new THREE.InstancedMesh(geo.trunk, trunkMat, list.length);
    const canopyMesh = new THREE.InstancedMesh(geo.canopy, canopyMat, list.length);
    trunkMesh.name = `trunk-${type}`;
    canopyMesh.name = `canopy-${type}`;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color();
    const placed = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      p.set(t.p[0], 0, t.p[1]);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r);
      s.set(t.s, t.s * (0.92 + (i % 7) * 0.02), t.s);
      m.compose(p, q, s);
      trunkMesh.setMatrixAt(i, m); canopyMesh.setMatrixAt(i, m);
      const v = 0.85 + ((i * 37) % 30) / 100;
      if (type === 'cherry') c.setRGB(v, v * 0.92, v * 0.95);
      else if (type === 'pine') c.setRGB(v * 0.9, v, v * 0.9);
      else c.setRGB(v * 0.96, v, v * 0.88);
      canopyMesh.setColorAt(i, c);
      placed.push({ x: t.p[0], z: t.p[1], r: t.r, sx: t.s, sy: t.s * (0.92 + (i % 7) * 0.02), color: c.clone() });
    }
    trunkMesh.castShadow = true; trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = true; canopyMesh.receiveShadow = true;
    trunkMesh.instanceMatrix.needsUpdate = true; canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    treeRoot.add(trunkMesh, canopyMesh);

    // 170 m chunks keep the walk-mode draw list small and let the GPU cull
    // most of the campus trees behind the camera.
    const CELL = 170, cells = new Map();
    for (const rec of placed) {
      const key = Math.floor((rec.x + 800) / CELL) + ',' + Math.floor((rec.z + 800) / CELL);
      let arr = cells.get(key);
      if (!arr) { arr = []; cells.set(key, arr); }
      arr.push(rec);
    }
    for (const arr of cells.values()) {
      const highGeo = (treeGeosHigh[type] || treeGeosHigh.plane).canopy;
      const cm = new THREE.InstancedMesh(highGeo, canopyMat, arr.length);
      const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), pp = new THREE.Vector3();
      let cx = 0, cz = 0;
      for (let j = 0; j < arr.length; j++) {
        const rec = arr[j];
        cx += rec.x; cz += rec.z;
        pp.set(rec.x, 0, rec.z);
        qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rec.r);
        ss.set(rec.sx, rec.sy, rec.sx);
        mm.compose(pp, qq, ss);
        cm.setMatrixAt(j, mm);
        cm.setColorAt(j, rec.color);
      }
      cm.castShadow = true; cm.receiveShadow = true;
      cm.instanceMatrix.needsUpdate = true;
      if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
      cm.computeBoundingSphere();
      cm.userData.cx = cx / arr.length; cm.userData.cz = cz / arr.length;
      treeWalkRoot.add(cm);
    }
  }
  group.add(treeRoot, treeWalkRoot);
  function setTreeMode(mode) {
    const walk = mode === 'walk';
    treeRoot.children.forEach(o => { if (o.name.startsWith('canopy')) o.visible = !walk; });
    treeWalkRoot.visible = walk;
  }
  function updateTreeLOD(pos) {
    if (!treeWalkRoot.visible) return;
    const R = 360, R2 = R * R;
    for (const m of treeWalkRoot.children) {
      const dx = m.userData.cx - pos.x, dz = m.userData.cz - pos.z;
      m.visible = dx * dx + dz * dz < R2;
    }
  }
  progress(56, '种下梧桐、雪松与樱花…');

  /* ---- boundary fence ---- */
  buildFence(group, data, gm);
  progress(62, '围合校园边界…');

  /* ---- lamps & props ---- */
  const lampInfo = buildLamps(group, data);
  buildBenches(group, data);
  const carCount = buildCars(group, data);
  stats.cars = carCount;
  progress(66, '点亮路灯与长椅…');

  /* ---- extra landmark environment ---- */
  const env = buildLandmarkEnv(group, data, gm);
  progress(70, '布置腾飞塔水池与广场…');

  return { group, gm, facadeMats, colliders, buildingMeshes, stats, lampInfo, env, roofMat, setTreeMode, updateTreeLOD };
}

/* ---------------- helpers ---------------- */
function rect(x0, z0, x1, z1) { return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
function circlePoly(cx, cz, r, seg = 24) {
  const p = [];
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return p;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function parapetGeometry(poly, y, h, t) {
  const p = ensureCCW(poly);
  const geos = [];
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length];
    const dx = x2 - x1, dz = z2 - z1; const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const g = new THREE.BoxGeometry(len, h, t);
    g.rotateY(-Math.atan2(dz, dx));
    g.translate((x1 + x2) / 2, y + h / 2, (z1 + z2) / 2);
    if (!g.attributes.uv) { const n = g.attributes.position.count; g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); }
    geos.push(g);
  }
  return geos.length ? mergeFlat(geos, false) : null;
}

function pitchTexture(sport, w, d, name) {
  const aspect = w / d;
  const W = 1024, H = Math.max(256, Math.round(1024 / Math.max(0.25, aspect)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const isTrack = (name || '').includes('田径') || (!sport && d > 80 && w > 80 && aspect > 0.45 && aspect < 0.95);
  if (isTrack) {
    x.fillStyle = '#4f7a45'; x.fillRect(0, 0, W, H);
    const m = 40;
    const rr = (W - m * 2) / 2, ry = (H - m * 2) / 2;
    x.fillStyle = '#a4432f';
    roundRect(x, m, m, W - m * 2, H - m * 2, Math.min(rr, ry));
    x.fill();
    x.fillStyle = '#4f7a45';
    roundRect(x, m + 76, m + 76, W - (m + 76) * 2, H - (m + 76) * 2, Math.min(rr, ry) - 76);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 3;
    for (let i = 1; i <= 8; i++) {
      const off = i * 9.5;
      roundRect(x, m + off, m + off, W - (m + off) * 2, H - (m + off) * 2, Math.min(rr, ry) - off);
      x.stroke();
    }
    // football field
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3;
    const fx = m + 92, fz = m + 92, fw = W - (m + 92) * 2, fh = H - (m + 92) * 2;
    x.strokeRect(fx, fz, fw, fh);
    x.beginPath(); x.moveTo(W / 2, fz); x.lineTo(W / 2, fz + fh); x.stroke();
    x.beginPath(); x.arc(W / 2, H / 2, Math.min(fw, fh) * 0.16, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(W / 2, H / 2, 5, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.8)'; x.fill();
    x.fillStyle = 'rgba(255,255,255,.13)';
    for (let i = 0; i < 8; i++) x.fillRect(fx, fz + fh * i / 8, fw, fh / 16);
  } else if (sport === 'basketball' || (name || '').includes('篮球')) {
    x.fillStyle = '#2f5f7a'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 5;
    x.strokeRect(30, 30, W - 60, H - 60);
    x.beginPath(); x.moveTo(W / 2, 30); x.lineTo(W / 2, H - 30); x.stroke();
    x.beginPath(); x.arc(W / 2, H / 2, H * 0.16, 0, Math.PI * 2); x.stroke();
    for (const side of [0, 1]) {
      const cx = side ? W - 30 : 30;
      x.strokeRect(side ? W - 150 : 30, H / 2 - 90, 120, 180);
      x.beginPath(); x.arc(side ? W - 180 : 180, H / 2, 40, -Math.PI / 2, Math.PI / 2, !side); x.stroke();
    }
  } else if (sport === 'tennis' || (name || '').includes('网球')) {
    x.fillStyle = '#3d6b58'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#2f5f7a'; x.fillRect(34, 34, W - 68, H - 68);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 4;
    x.strokeRect(52, 52, W - 104, H - 104);
    x.strokeRect(70, 70, W - 140, H - 140);
    x.beginPath(); x.moveTo(W / 2, 52); x.lineTo(W / 2, H - 52); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(W / 2 - 90, 70); x.lineTo(W / 2 - 90, H - 70); x.stroke();
    x.beginPath(); x.moveTo(W / 2 + 90, 70); x.lineTo(W / 2 + 90, H - 70); x.stroke();
  } else if (sport === 'volleyball' || (name || '').includes('排球')) {
    x.fillStyle = '#b98f5e'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 4;
    x.strokeRect(36, 36, W - 72, H - 72);
    x.beginPath(); x.moveTo(W / 2, 36); x.lineTo(W / 2, H - 36); x.stroke();
    x.beginPath(); x.moveTo(36, H / 2); x.lineTo(W - 36, H / 2); x.stroke();
  } else {
    x.fillStyle = '#4f7a45'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 4;
    x.strokeRect(40, 40, W - 80, H - 80);
    x.beginPath(); x.moveTo(W / 2, 40); x.lineTo(W / 2, H - 40); x.stroke();
    x.beginPath(); x.arc(W / 2, H / 2, Math.min(W, H) * 0.13, 0, Math.PI * 2); x.stroke();
  }
  // subtle wear
  for (let i = 0; i < 1200; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`;
    x.fillRect(Math.random() * W, Math.random() * H, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, rep: 1 };
}
function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}

/* ---------------- fence ---------------- */
function buildFence(group, data, gm) {
  const gates = data.landmarks.filter(l => ['北门', '南门', '东南门'].includes(l.name));
  const p = ensureCCW(data.campus);
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8d6a55, roughness: 0.95 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2b, roughness: 0.7, metalness: 0.35 });
  const bases = [], bars = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 2) continue;
    const segs = Math.max(1, Math.floor(len / 6));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0;
      const x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      let nearGate = false;
      for (const g of gates) if (Math.hypot(mx - g.pos[0], mz - g.pos[1]) < 18) nearGate = true;
      if (nearGate) continue;
      const ang = Math.atan2(z1 - z0, x1 - x0);
      const g1 = new THREE.BoxGeometry(len / segs + 0.1, 0.75, 0.45); g1.rotateY(-ang); g1.translate(mx, 0.375, mz);
      bases.push(g1);
      const g2 = new THREE.BoxGeometry(len / segs + 0.1, 1.15, 0.08); g2.rotateY(-ang); g2.translate(mx, 1.35, mz);
      bars.push(g2);
    }
  }
  if (bases.length) { const m = new THREE.Mesh(mergeFlat(bases, false), brickMat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  if (bars.length) {
    const m = new THREE.Mesh(mergeFlat(bars, false), ironMat);
    m.castShadow = true; group.add(m);
  }
  // pillars every ~45m
  const pillars = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.floor(len / 45));
    for (let k = 0; k < n; k++) {
      const t = k / n; const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      if (gates.some(g => Math.hypot(x - g.pos[0], z - g.pos[1]) < 20)) continue;
      const g = new THREE.BoxGeometry(0.7, 2.4, 0.7); g.translate(x, 1.2, z);
      pillars.push(g);
    }
  }
  if (pillars.length) { const m = new THREE.Mesh(mergeFlat(pillars, false), gm.stoneMat); m.castShadow = true; group.add(m); }
}

/* ---------------- lamps & benches ---------------- */
function buildLamps(group, data) {
  const positions = [];
  const named = ['梧桐东道', '梧桐西道', '文治路', '学森路', '彭康路', '思源路'];
  for (const r of data.roads) {
    if (!named.includes(r.name)) continue;
    let acc = 20;
    for (let i = 1; i < r.pts.length; i++) {
      const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i];
      const seg = Math.hypot(x1 - x0, z1 - z0);
      let d = 0;
      while (acc < seg) {
        const t = acc / seg;
        positions.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
        acc += 34; d += 34;
      }
      acc -= seg;
    }
  }
  const N = positions.length;
  if (!N) return { material: null, positions };
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 4.6, 6); poleGeo.translate(0, 2.3, 0);
  const headGeo = new THREE.BoxGeometry(0.52, 0.18, 0.28); headGeo.translate(0, 4.66, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d3338, roughness: 0.6, metalness: 0.5 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf3e2b8, emissive: 0xffd28a, emissiveIntensity: 0.0, roughness: 0.4 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, N);
  const heads = new THREE.InstancedMesh(headGeo, headMat, N);
  const m = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    m.makeTranslation(positions[i][0], 0, positions[i][1]);
    poles.setMatrixAt(i, m); heads.setMatrixAt(i, m);
  }
  poles.castShadow = true;
  group.add(poles, heads);
  return { material: headMat, positions };
}

function buildBenches(group, data) {
  const spots = [];
  for (const l of data.landmarks) {
    if (['图书馆', '腾飞塔', '东花园', '西花园', '四大发明'].some(k => l.name.includes(k))) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        spots.push([l.pos[0] + Math.cos(a) * 26, l.pos[1] + Math.sin(a) * 26, -a]);
      }
    }
  }
  const seat = new THREE.BoxGeometry(1.8, 0.12, 0.55); seat.translate(0, 0.5, 0);
  const back = new THREE.BoxGeometry(1.8, 0.5, 0.09); back.translate(0, 0.82, -0.24);
  const leg = new THREE.BoxGeometry(0.1, 0.5, 0.5); leg.translate(0, 0.25, 0);
  const g = mergeFlat([seat, back, leg], false);
  const mat = new THREE.MeshStandardMaterial({ color: 0x7a5b3c, roughness: 0.85 });
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (let i = 0; i < spots.length; i++) {
    p.set(spots[i][0], 0, spots[i][1]);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spots[i][2]);
    m.compose(p, q, s); mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
}

/* ---------------- cars on the main roads ---------------- */
function buildCars(group, data) {
  const spots = [];
  for (const r of data.roads) {
    if (!r.name || (r.w || 0) < 7 || !r.pts || r.pts.length < 2) continue;
    let travelled = 0, last = -999;
    for (let i = 1; i < r.pts.length; i++) {
      const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      if (len < 4) { travelled += len; continue; }
      const ux = dx / len, uz = dz / len;
      for (const t of [0.32, 0.72]) {
        const d = travelled + len * t;
        if (d - last < 95) continue;
        const x = x0 + dx * t, z = z0 + dz * t;
        // keep the north-gate axis and the crosswalk clear
        if (Math.abs(x + 3) < 17 && z > -565 && z < -520) continue;
        const lane = (spots.length % 2 ? 1 : -1) * (2.6 + Math.random() * 0.5);
        const px = x - uz * lane, pz = z + ux * lane;
        spots.push({ x: px, z: pz, yaw: Math.atan2(dx, dz) });
        last = d;
        if (spots.length >= 46) break;
      }
      travelled += len;
      if (spots.length >= 46) break;
    }
    if (spots.length >= 46) break;
  }
  if (!spots.length) return 0;

  const bodyGeo = new THREE.BoxGeometry(1.82, 0.78, 4.35); bodyGeo.translate(0, 0.74, 0);
  const cabinGeo = new THREE.BoxGeometry(1.58, 0.62, 2.25); cabinGeo.translate(0, 1.40, -0.18);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1b2329, roughness: 0.18, metalness: 0.55 });
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, spots.length);
  const cabinMesh = new THREE.InstancedMesh(cabinGeo, cabinMat, spots.length);

  const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelParts = [];
  for (const sx of [-0.84, 0.84]) for (const sz of [-1.42, 1.42]) {
    const w = wheelGeo.clone(); w.translate(sx, 0.34, sz); wheelParts.push(w);
  }
  const wheelsGeo = mergeFlat(wheelParts, false);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.9 });
  const wheelsMesh = new THREE.InstancedMesh(wheelsGeo, wheelMat, spots.length);

  const headGeo = mergeFlat([
    new THREE.BoxGeometry(0.34, 0.16, 0.06).translate(-0.55, 0.66, 2.18),
    new THREE.BoxGeometry(0.34, 0.16, 0.06).translate(0.55, 0.66, 2.18),
  ], false);
  const tailGeo = mergeFlat([
    new THREE.BoxGeometry(0.30, 0.14, 0.06).translate(-0.55, 0.68, -2.18),
    new THREE.BoxGeometry(0.30, 0.14, 0.06).translate(0.55, 0.68, -2.18),
  ], false);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xb3261c });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, spots.length);
  const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, spots.length);

  const palette = [0xe8e6df, 0xc9ccd0, 0x3a3f44, 0x8d1f1f, 0x1f3f6b, 0x6b7076, 0xd7d3c4, 0x2e4a3d];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < spots.length; i++) {
    const v = spots[i];
    p.set(v.x, 0.05, v.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
    m.compose(p, q, s);
    bodyMesh.setMatrixAt(i, m); cabinMesh.setMatrixAt(i, m);
    wheelsMesh.setMatrixAt(i, m); headMesh.setMatrixAt(i, m); tailMesh.setMatrixAt(i, m);
    c.setHex(palette[i % palette.length]);
    bodyMesh.setColorAt(i, c);
  }
  for (const mesh of [bodyMesh, cabinMesh, wheelsMesh]) { mesh.castShadow = true; mesh.receiveShadow = true; }
  bodyMesh.instanceMatrix.needsUpdate = true; cabinMesh.instanceMatrix.needsUpdate = true;
  wheelsMesh.instanceMatrix.needsUpdate = true; headMesh.instanceMatrix.needsUpdate = true; tailMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  group.add(bodyMesh, cabinMesh, wheelsMesh, headMesh, tailMesh);
  return spots.length;
}

/* ---------------- special environments ---------------- */
function buildLandmarkEnv(group, data, gm) {
  const out = {};
  // Tengfei pool
  const pool = rect(-26, -262, 22, -230);
  const poolGeo = polygonGeometry(pool, 0.12);
  const water = new THREE.Mesh(poolGeo, createWaterMaterial());
  water.name = 'tengfei-pool'; water.renderOrder = 2;
  group.add(water);
  const rimGeos = [];
  for (const [w, d, x, z] of [[50, 2, -2, -263], [50, 2, -2, -229], [2, 34, -27, -246], [2, 34, 23, -246]]) {
    const g = new THREE.BoxGeometry(w, 0.35, d); g.translate(x, 0.17, z); rimGeos.push(g);
  }
  const rim = new THREE.Mesh(mergeFlat(rimGeos, false), gm.stoneMat);
  rim.receiveShadow = true; group.add(rim);
  out.pool = water;

  // stone spheres
  const sphMat = new THREE.MeshStandardMaterial({ color: 0xbdb6a7, roughness: 0.8 });
  for (const [x, z] of [[-18, -240], [14, -252], [-2, -236]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), sphMat);
    s.position.set(x, 0.95, z); s.castShadow = true; group.add(s);
  }
  // fountain jets
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.35, depthWrite: false });
  const jets = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const g = new THREE.CylinderGeometry(0.06, 0.16, 3.2, 6, 1, true);
    g.translate(0, 1.6, 0);
    const m = new THREE.Mesh(g, jetMat);
    m.position.set(-20 + i * 6.6, 0.1, -246 + (i % 2 ? 3 : -3));
    jets.add(m);
  }
  group.add(jets); out.jets = jets;

  // main building circular courtyard pattern
  const ringGeo = new THREE.RingGeometry(15, 16, 64); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: 0x9c9484, roughness: 0.9, side: THREE.DoubleSide }));
  ring.position.set(-2, 0.11, 164); group.add(ring);
  return out;
}
