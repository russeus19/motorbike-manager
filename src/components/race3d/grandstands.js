import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Origen en el pie de la grada. +Z se aleja del asfalto y +X sigue la fachada.
export function occupies(stand, x, z, margin) {
  const dx = x - stand.x, dz = z - stand.z;
  return Math.abs(dx * stand.nz - dz * stand.nx) < stand.width / 2 + margin
    && Math.abs(dx * stand.nx + dz * stand.nz - 7) < 9 + margin;
}

export function venuePlan(model) {
  const { pts, normals, n, signedCurvature, metersPerUnit, pit } = model;
  const path = pts.map(([x, z]) => [x * metersPerUnit, z * metersPerUnit]);
  const stands = [];
  function place(i, side, width, distance, main) {
    const nx = normals[i][0] * side, nz = normals[i][1] * side;
    const x = path[i][0] + distance * nx, z = path[i][1] + distance * nz;
    const site = { x, z, nx, nz, width, main, side, roof: main || stands.length % 3 !== 0 };
    if (stands.some(s => !(s.main && main && s.side !== side)
      && Math.hypot(s.x - x, s.z - z) < (s.width + width) / 2 + (main ? 3 : 55))) return;
    if (path.some(([u, v], j) => occupies(site, u, v, main ? 19 : 34)
      || (!main && (j / n <= pit.exit || j / n >= 1 + pit.entry) && occupies(site, u, v, 90)))) return;
    stands.push(site);
  }
  // Las dos alternativas de meta se calculan una sola vez. Solo se muestra
  // la que queda frente a los garajes al decidir el lado del pit lane.
  for (const sign of [-1, 1]) {
    place(0, sign, 105, 27, true);
    if (!stands.some(s => s.side === sign)) {
      place((n - Math.round(92 * n / model.lengthM)) % n, sign, 62, 27, true);
    }
    for (const offset of [-1, 1]) {
      const i = (n + offset * Math.round(111 * n / model.lengthM)) % n;
      if (Math.abs(signedCurvature[i]) < 0.003) place(i, sign, 95, 29, true);
    }
  }
  const bends = path.map((_, i) => i).filter(i => Math.abs(signedCurvature[i]) > 0.004)
    .sort((a, b) => Math.abs(signedCurvature[b]) - Math.abs(signedCurvature[a]));
  for (const i of bends) {
    if (stands.length >= 5 + Math.round(model.lengthM / 315)) break;
    place(i, -Math.sign(signedCurvature[i]), 72 + 8 * (i % 3), 44, false);
  }
  return stands;
}

// Acero, terrazas, barandillas y cubierta comparten una geometría por tipo.
function structure(roof) {
  const objects = [];
  function block(x, y, z, w, h, d, color, tilt = 0) {
    const part = new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);
    const tint = new THREE.Color(color);
    const attr = new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, tint.r, tint.g, tint.b);
    part.setAttribute("color", attr);
    objects.push(part);
  }
  const steel = 0x304355, white = 0xe9eef1, accent = 0xe64031;
  if (roof) {
    block(0, 13.6, 6.7, 81, .33, 18.4, 0xabb7c0, .068);
    block(0, 13.58, -2.46, 81, 1.15, .29, steel);
    block(0, 14.19, -2.46, 81, .23, .36, white);
    block(0, 13.1, -2.5, 81, .16, .37, accent);
    for (let x = -39; x <= 39; x += 3) block(x, 13.82, 6.7, .14, .13, 18, white, .068);
    for (let x = -39; x <= 39; x += 13) {
      block(x, 6.55, 14.8, .38, 13.2, .53, steel);
      block(x, 12.62, 6.7, .34, .41, 18.4, white, .045);
      block(x, 11.31, 11.1, .24, .24, 8.5, white, .43);
      for (let j = 0; j < 8; j++) block(x, 13.3 - j * .12, -1.1 + j * 2, .16, .13, 2.26, steel, j % 2 ? .4 : -.4);
    }
  } else {
    block(0, .88, 7, 80, 1.97, 14, 0x687785);
    block(0, .72, .02, 80.1, 1.38, .3, steel);
    block(0, 1.42, 0, 80.12, .14, .34, accent);
    block(0, 2.68, .15, 80, .07, .08, white);
    for (let x = -40; x <= 40; x += 4) block(x, 2.1, .15, .07, 1.18, .07, white);
    for (let r = 0; r < 15; r++) {
      const y = 1.87 + r * .46;
      block(0, y / 2, .48 + r * .9, 80, y, .9, r % 2 ? 0x536273 : 0x445667);
    }
    block(0, 5, 14, 80, 9.95, .18, steel);
    block(0, 9.72, 14.11, 80, .24, .12, accent);
    block(0, 4.12, 14.13, 80, .32, .16, 0x8795a4);
    for (let x = -39; x <= 39; x += 6.5) block(x, 4.8, 14.2, .37, 9.8, .42, 0xa2acb3);
    for (let x = -39; x <= 39; x += 13) {
      block(x, 5.14, 6.92, 1.37, .16, 15.18, 0xbec6cb, -.473);
      block(x, 6.06, 6.92, .075, .09, 15.19, white, -.473);
      for (let i = 0; i < 6; i++) block(x, 2.44 + i * 1.33, .71 + i * 2.6, .07, 1.04, .07, white);
    }
    block(0, -.048, 6, 83, .035, 19.5, 0x263933);
  }
  return mergeGeometries(objects);
}

// Una textura para quince filas escalonadas. Cada fila tiene su propia
// profundidad, con huecos para las escaleras y siluetas de público recortadas.
function spectators() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  let seed = 243;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const colors = ["#fcfaff", "#152138", "#fa261a", "#f7ba20", "#3c77ea", "#1a1e2d", "#01bacb", "#dee1e6"];
  const skins = ["#d99a66", "#a7654a", "#ffcb99", "#854737", "#e7ae89"];
  const pick = list => list[Math.floor(random() * list.length)];
  const vertices = [], uv = [], indices = [];
  for (let r = 0; r < 15; r++) {
    for (let section = 0; section < 6; section++) {
      for (let j = 0; j < 20; j++) {
        const x = (1 + section * 13 + 1.02 + j * .575) * 25.6 + random() * 3;
        const y = 32 * r + 31, h = 12 + random() * 5;
        const shirt = random() < .34 ? colors[[2, 4, 1, 3, 0, 2][section]] : pick(colors);
        ctx.fillStyle = "#182d4e";
        ctx.fillRect(x - 7, y - 11, 13, 11);
        if (random() < .06) continue;
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x - 6, y - h + 4);
        ctx.quadraticCurveTo(x, y - h - 4, x + 6, y - h + 4);
        ctx.lineTo(x + 6, y);
        ctx.fill();
        ctx.fillStyle = "#0004";
        ctx.fillRect(x - 6, y - h + 5, 3, h - 5);
        ctx.fillStyle = pick(skins);
        ctx.beginPath();
        ctx.arc(x, y - h - 2, 4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = random() < .46 ? "#342d2a" : shirt;
        ctx.fillRect(x - 4.5, y - h - 6.6, 9, 3);
        if (random() < .15) {
          ctx.strokeStyle = pick(skins);
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x + 4, y - h + 3);
          ctx.lineTo(x + 8, y - h - 9);
          ctx.stroke();
        }
      }
    }
    const z = .68 + .9 * r, y = 1.84 + .46 * r;
    vertices.push(-40,y,z, 40,y,z, 40,y+1.55,z, -40,y+1.55,z);
    const v = 1 - r / 16, i = 4 * r;
    uv.push(0,v-1/16, 1,v-1/16, 1,v, 0,v);
    indices.push(i,i+2,i+1,i,i+3,i+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return [geometry, new THREE.MeshBasicMaterial({ map, color: 0xc3cbd2, alphaTest: .39, alphaToCoverage: true })];
}

export function addStands(scene, sites, scale) {
  const steel = new THREE.MeshLambertMaterial({ vertexColors: true });
  const steps = new THREE.InstancedMesh(structure(false), steel, sites.length);
  const roofs = new THREE.InstancedMesh(structure(true), steel, sites.length);
  const fans = new THREE.InstancedMesh(...spectators(), sites.length);
  scene.add(steps, roofs, fans);
  const obj = new THREE.Object3D();
  return lane => {
    const side = lane?.side || 1;
    steps.count = roofs.count = fans.count = 0;
    for (const s of sites) {
      // En el plano general de móvil el carril virtual se ensancha mucho.
      // Comprobar la huella de los garajes solo cuando cambia el encaje.
      s.visible = !(s.main && s.side === side)
        && !lane?.points.some(([x, z]) => occupies(s, x * scale, z * scale, 14));
      if (!s.visible) continue;
      obj.position.set(s.x, 0, s.z);
      obj.rotation.y = Math.atan2(s.nx, s.nz);
      obj.scale.x = s.width / 80;
      obj.updateMatrix();
      steps.setMatrixAt(steps.count++, obj.matrix);
      fans.setMatrixAt(fans.count++, obj.matrix);
      if (s.roof) roofs.setMatrixAt(roofs.count++, obj.matrix);
    }
    for (const mesh of [steps, roofs, fans]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  };
}
