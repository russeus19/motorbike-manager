import * as THREE from "three";
import { addGarages, addTrees } from "./scenery.js";
import { gridPosition, pointAt } from "../../utils/trackModel.js";

export const TRACK_WIDTH = 13;
const HALF = TRACK_WIDTH / 2;

function texture(grass) {
  // Texturas repetibles de grano fino para el césped y el asfalto.
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let seed = 117;
  for (let i = 0; i < n * n; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const k = (seed >>> 27) - 16 + (grass && (i & 128) ? 6 : 0);
    data.set(grass ? [72 + k, 120 + k, 80 + k, 255] : [235 + k, 235 + k, 235 + k, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (grass) map.repeat.set(460, 460);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function grass() {
  const map = texture(true);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(32000, 32000), new THREE.MeshBasicMaterial({ map, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.07;
  // Dibujar el fondo primero evita que el gran plano oculte la pista en móviles.
  ground.renderOrder = -10;
  return ground;
}

// Una sola malla por material. Los vértices se expresan directamente en metros.
function applyRoadUV(geometry) {
  const pos = geometry.attributes.position;
  if (!geometry.hasAttribute("uv")) geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  for (let i = 0; i < pos.count; i++) geometry.attributes.uv.setXY(i, pos.getX(i) / 9, pos.getZ(i) / 9);
  geometry.attributes.uv.needsUpdate = true;
}

function surface() {
  const vertices = [], colors = [], indices = [];
  const color = new THREE.Color();
  function quad(a, b, c, d, hex) {
    const i = vertices.length / 3;
    vertices.push(...a, ...b, ...c, ...d);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    if (hex != null) {
      color.set(hex);
      for (let k = 0; k < 4; k++) colors.push(color.r, color.g, color.b);
    }
  }
  function mesh(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    if (colors.length) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (material.map) applyRoadUV(geometry);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  return { quad, mesh };
}

function roadMeshes(model, asphalt) {
  const road = surface(), paint = surface();
  const { pts, n, normals, metersPerUnit: scale, curvature } = model;
  const vertex = (i, off, h = 0) => [
    pts[i][0] * scale + normals[i][0] * off, h, pts[i][1] * scale + normals[i][1] * off,
  ];
  // La escapatoria se ensancha en el exterior de las curvas. Las barreras
  // dejan libres la recta de boxes y las secciones que pasan muy juntas.
  const sides = [-1, 1].map(sign => pts.map((_, i) => {
    const a = normals[(i + n - 2) % n], b = normals[(i + 2) % n];
    const outside = sign * (a[1] * b[0] - a[0] * b[1]) > 0;
    const runOff = outside ? Math.min(17, Math.max(0, curvature[i] - 0.002) * 1500) : 0;
    const offset = sign * (17 + runOff);
    const [x, , z] = vertex(i, offset);
    const inPit = i / n <= model.pit.exit + 0.012 || i / n >= 1 + model.pit.entry - 0.012;
    const barrier = !inPit && !pts.some(([u, v]) => (x - u * scale) ** 2 + (z - v * scale) ** 2 < 14 ** 2);
    return { offset, runOff, barrier };
  }));
  let stripe = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const band = (target, a, b, color, h = 0) => target.quad(
      vertex(i, a, h), vertex(i, b, h), vertex(j, b, h), vertex(j, a, h), color,
    );
    band(road, -HALF, HALF);
    const bend = Math.max(curvature[i], curvature[j]);
    const ds = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) * scale;
    const steps = Math.max(1, Math.round(ds / 3));
    for (const sign of [-1, 1]) {
      band(paint, sign * (HALF - 0.26), sign * HALF, 0xf6f6ed, 0.025);
      band(paint, sign * HALF, sign * (HALF + 2.8), 0x347d69, -0.01);
      const side = sides[sign < 0 ? 0 : 1];
      const a = side[i], b = side[j];
      if (a.runOff || b.runOff) {
        paint.quad(vertex(i, sign * 10, -0.05), vertex(i, sign * (10 + a.runOff), -0.05),
          vertex(j, sign * (10 + b.runOff), -0.05), vertex(j, sign * 10, -0.05), 0xc3ac88);
      }
      if (a.barrier && b.barrier) {
        const wall = (bottom, top, color) => paint.quad(vertex(i, a.offset, bottom), vertex(i, a.offset, top),
          vertex(j, b.offset, top), vertex(j, b.offset, bottom), color);
        wall(-0.09, 0.85, i % 6 < 3 ? 0x275f63 : 0xf3f4ea);
        wall(0.85, 1.12, 0x8c979d);
        paint.quad(vertex(i, a.offset, 1.12), vertex(j, b.offset, 1.12),
          vertex(j, b.offset + sign, 1.12), vertex(i, a.offset + sign, 1.12), 0xcbd1ce);
      }
      if (bend < 0.0035) continue;
      // El número de muestras de cada circuito es distinto. Alternamos cada ~3 m.
      const edge = (off, k) => {
        const a = vertex(i, off * sign, 0.03), b = vertex(j, off * sign, 0.03);
        return a.map((v, axis) => v + (b[axis] - v) * k / steps);
      };
      for (let k = 0; k < steps; k++) {
        paint.quad(edge(HALF, k), edge(HALF + 1.65, k), edge(HALF + 1.65, k + 1), edge(HALF, k + 1),
          (stripe + k) % 2 ? 0xf6f4e9 : 0xd83931);
      }
    }
    stripe += steps;
  }
  // Cajones de salida en las mismas coordenadas que la simulación.
  for (let i = 0; i < 36; i++) {
    const { gridDistM, gridLateralM } = gridPosition(i);
    const grid = (side, forward) => {
      const [x, z] = pointAt(model, (forward - gridDistM) / model.lengthM, gridLateralM + side);
      return [x * scale, 0.026, z * scale];
    };
    paint.quad(grid(-0.8, 1.1), grid(0.8, 1.1), grid(0.8, 1.24), grid(-0.8, 1.24), 0xf5f2e7);
    for (const sign of [-1, 1]) {
      paint.quad(grid(sign * 0.8, 1.1), grid(sign * 0.68, 1.1), grid(sign * 0.68, 0.22), grid(sign * 0.8, 0.22), 0xf5f2e7);
    }
  }
  // Cuadros orientados con la normal de meta.
  const [nx, nz] = normals[0];
  const corner = (x, z) => [pts[0][0] * scale + nx * x + nz * z, 0.045, pts[0][1] * scale + nz * x - nx * z];
  const tile = TRACK_WIDTH / 16;
  for (let i = -8; i < 8; i++) {
    for (let j = -1; j < 1; j++) {
      const x = i * tile, z = j * tile;
      paint.quad(corner(x, z), corner(x + tile, z), corner(x + tile, z + tile), corner(x, z + tile),
        (i + j) % 2 ? 0xfafaf8 : 0x101419);
    }
  }
  return [road.mesh(asphalt), paint.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))];
}

// El pit lane de RaceTrackMap cambia de separación con el zoom. Se actualiza el
// mismo buffer al mover la cámara o redimensionar, sin reconstruir el circuito.
function pitRibbon(scene, scale, asphalt) {
  const geometry = new THREE.BufferGeometry();
  const pit = new THREE.Mesh(geometry, asphalt);
  pit.frustumCulled = false;
  scene.add(pit);
  return (lane) => {
    pit.visible = !!lane;
    if (!lane) return;
    const { points } = lane;
    if (!geometry.hasAttribute("position")) {
      const count = points.length * 2;
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const normals = new Float32Array(count * 3), indices = [];
      for (let i = 0; i < count; i++) normals[i * 3 + 1] = 1;
      for (let i = 0; i < count - 2; i += 2) indices.push(i, i + 1, i + 3, i, i + 3, i + 2);
      geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      geometry.setIndex(indices);
    }
    const pos = geometry.attributes.position;
    points.forEach(([x, z], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const half = 3.8 / (Math.hypot(dx, dz) || 1);
      pos.setXYZ(2 * i, x * scale + dz * half, -0.025, z * scale - dx * half);
      pos.setXYZ(2 * i + 1, x * scale - dz * half, -0.025, z * scale + dx * half);
    });
    pos.needsUpdate = true;
    applyRoadUV(geometry);
  };
}

export function addTrack(scene, model) {
  const sky = new THREE.Color(0xc9dce4);
  scene.background = sky;
  const ground = grass();
  scene.fog = new THREE.Fog(sky, 100, 550);
  const asphalt = new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, map: texture(false) });
  const sun = new THREE.DirectionalLight(0xfff0d7, 1.6);
  sun.position.set(-80, 120, 45);
  scene.add(ground, ...roadMeshes(model, asphalt), new THREE.HemisphereLight(0xfafcff, 0xa2aba3, 1.8), sun);
  addTrees(scene, model);
  const ribbon = pitRibbon(scene, model.metersPerUnit, asphalt);
  const garages = addGarages(scene, model);
  const updatePit = lane => {
    ribbon(lane);
    garages(lane);
  };
  let wet;
  function setWet(isWet) {
    if (wet === !!isWet) return;
    wet = !!isWet;
    asphalt.color.set(wet ? 0x212e39 : 0x43484d);
    asphalt.specular.set(wet ? 0x6a839f : 0x13181b);
    asphalt.shininess = wet ? 42 : 5;
    ground.material.color.set(wet ? 0xaab8bc : 0xffffff);
    sky.set(wet ? 0x8c9daa : 0xc9dce4);
    scene.fog.color.copy(sky);
  }
  return { setWet, updatePit };
}
