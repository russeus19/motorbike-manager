import { occupies } from "./grandstands.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Dos planos cruzados para la vista lateral y una copa para el plano general.
// Todos los árboles comparten una geometría, un atlas y una llamada de dibujo.
export function treeShape() {
  const side = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const top = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.69, 0);
  for (let i = 0; i < 4; i++) {
    const u = side.attributes.uv.getX(i) * 0.5;
    side.attributes.uv.setX(i, u);
    top.attributes.uv.setX(i, 0.5 + u);
  }
  return mergeGeometries([side, side.clone().rotateY(Math.PI / 2), top]);
}

export function addTrees(scene, model, { canopy = null, shadeMap = null }, sites = []) {
  const { pts, n, normals, metersPerUnit: scale, pit } = model;
  let seed = Math.round(model.lengthM);
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const trees = [];
  // Se reserva el corredor de meta, donde los boxes pueden cambiar de lado.
  const clearance = pts.map(([x, z], i) => ({
    x: x * scale, z: z * scale, r2: (i / n < pit.exit || i / n > 1 + pit.entry ? 210 : 38) ** 2,
  }));
  for (let i = 0; i < n; i += 5) {
    if (i / n < pit.exit + 0.02 || i / n > 1 + pit.entry - 0.02) continue;
    const side = random() < 0.5 ? 1 : -1;
    const [nx, nz] = normals[i];
    const center = 62 + random() ** 2 * 210;
    const spread = 26 + random() * 92;
    const count = Math.round(6 + random() * 44);
    for (let j = 0; j < count; j++) {
      const off = (center + (random() - random()) * spread * 0.62) * side;
      const along = (random() - random()) * spread + j * 1.5;
      const x = pts[i][0] * scale + off * nx + along * nz;
      const z = pts[i][1] * scale + off * nz - along * nx;
      if (clearance.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r2)) continue;
      if (sites.some(site => occupies(site, x, z, 9))) continue;
      trees.push({ x, z, h: 6 + random() * 10 });
    }
  }
  const leaves = new THREE.InstancedMesh(treeShape(), new THREE.MeshBasicMaterial({
    map: canopy, side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true,
  }), trees.length);
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x091b19, map: shadeMap, transparent: true, opacity: 0.69, depthWrite: false }), trees.length);
  shade.renderOrder = -1;
  const obj = new THREE.Object3D();
  trees.forEach(({ x, z, h }, i) => {
    obj.position.set(x, -0.07, z);
    const width = h * (0.72 + random() * 0.46);
    obj.scale.set(width, h, width);
    obj.rotation.y = random() * Math.PI;
    obj.updateMatrix();
    leaves.setMatrixAt(i, obj.matrix);
    const tint = 0.58 + random() * 0.54;
    leaves.setColorAt(i, new THREE.Color(tint * (0.8 + random() * 0.6), tint, tint * 0.94));
    obj.position.set(x + 0.46 * h, -0.06, z - 0.24 * h);
    obj.scale.set(h * 2.15, 1, width * 1.48);
    obj.rotation.y = 0.49;
    obj.updateMatrix();
    shade.setMatrixAt(i, obj.matrix);
  });
  scene.add(leaves, shade);
}

// Módulos de boxes paralelos al centro del carril. Se reutilizan al hacer zoom.
export function addGarages(scene, model) {
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshPhongMaterial({ shininess: 30 }), 144);
  blocks.frustumCulled = false;
  const obj = new THREE.Object3D();
  const color = new THREE.Color();
  scene.add(blocks);
  return lane => {
    blocks.count = 0;
    if (!lane) return;
    const { points, side } = lane;
    const scale = model.metersPerUnit;
    for (let i = 17; i < points.length - 17; i += 2) {
      const a = points[i - 1], b = points[i + 1];
      const dx = (b[0] - a[0]) * scale, dz = (b[1] - a[1]) * scale;
      const len = Math.hypot(dx, dz) || 1;
      const x = a[0] * scale + dx / 2, z = a[1] * scale + dz / 2;
      const nx = -dz * side / len, nz = dx * side / len;
      // Evitar intersecciones con otras secciones del trazado.
      if (model.pts.some(([u, v]) => (x + nx * 10 - u * scale) ** 2 + (z + nz * 10 - v * scale) ** 2 < 15 ** 2)) continue;
      obj.rotation.y = -Math.atan2(dz, dx);
      function section(off, y, length, height, depth, tint) {
        obj.position.set(x + nx * off, y, z + nz * off);
        obj.scale.set(length, height, depth);
        obj.updateMatrix();
        blocks.setMatrixAt(blocks.count, obj.matrix);
        blocks.setColorAt(blocks.count++, color.set(tint));
      }
      section(9.4, 2.45, len + 0.1, 5, 7, 0x9ca9b3);
      section(5.85, 1.65, len - 0.68, 3.3, 0.22, 0x1b2c39);
      section(5.8, 3.65, len, 0.5, 0.4, (i % 6) ? 0x166b87 : 0xe0453b);
      section(8.7, 5, len + 0.2, 0.45, 9.5, 0xe4e7e5);
      section(9.8, 6.1, len - 0.18, 1.85, 6.5, 0x3e5b69);
      section(9.4, 7.15, len, 0.25, 8, 0xd4dedf);
      section(9.4, 7.32, len * 0.86, 0.1, 5.2, 0x7d919e);
      section(4.85, 0, len, 0.04, 2.3, 0x565e65);
    }
    blocks.instanceMatrix.needsUpdate = true;
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  };
}
