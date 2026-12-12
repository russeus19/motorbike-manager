import * as THREE from "three";

// Decorado esquemático. Se deja despejado el corredor de la recta de meta
// porque el carril de boxes puede cambiar de lado al redimensionar la vista.
export function addTrees(scene, model) {
  const { pts, n, normals, metersPerUnit: scale, pit } = model;
  let seed = Math.round(model.lengthM);
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const trees = [];
  for (let i = 0; i < n; i += 6) {
    if (i / n < pit.exit + 0.02 || i / n > 1 + pit.entry - 0.02) continue;
    const side = random() < 0.5 ? 1 : -1;
    const [nx, nz] = normals[i];
    for (let j = 0; j < 11; j++) {
      const off = (44 + random() * 45) * side;
      const along = random() * 68;
      const x = pts[i][0] * scale + off * nx + along * nz;
      const z = pts[i][1] * scale + off * nz - along * nx;
      const blocked = pts.some(([u, v], k) => {
        const nearPit = k / n < pit.exit || k / n > 1 + pit.entry;
        return (u * scale - x) ** 2 + (v * scale - z) ** 2 < (nearPit ? 210 : 38) ** 2;
      });
      if (!blocked) trees.push({ x, z, h: 4 + random() * 7 });
    }
  }
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), new THREE.MeshLambertMaterial(), trees.length);
  const shade = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x345d45 }), trees.length);
  const obj = new THREE.Object3D();
  trees.forEach(({ x, z, h }, i) => {
    obj.position.set(x, h * 0.46, z);
    obj.scale.set(h * 0.44, h * 0.61, h * 0.45);
    obj.rotation.y = random() * Math.PI;
    obj.updateMatrix();
    leaves.setMatrixAt(i, obj.matrix);
    leaves.setColorAt(i, new THREE.Color().setHSL(0.33 + random() * 0.08, 0.34, 0.052 + random() * 0.085));
    obj.position.set(x + 0.21 * h, -0.06, z - 0.11 * h);
    obj.updateMatrix();
    shade.setMatrixAt(i, obj.matrix);
  });
  scene.add(leaves, shade);
}

// Módulos de boxes paralelos al centro del carril. Se reutilizan al hacer zoom.
export function addGarages(scene, model) {
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 96);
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
    }
    blocks.instanceMatrix.needsUpdate = true;
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  };
}
