import * as THREE from "three";
import { INITIAL_SPONSORS_BY_CATEGORY } from "../../data/initialSponsors.js";
import { sponsorId } from "../../utils/sponsorAssets.js";

const backgrounds = {
  monster_energy: "#101114", lenovo: "#e60012", eneos: "#ac1626", netapp: "#1262ae",
  red_bull: "#f7f8fa", castrol: "#f7f8fa", pramac: "#f7f8fa", prima: "#f7f8fa",
};
const files = new Set(typeof __SPONSOR_FILES__ === "undefined" ? [] : __SPONSOR_FILES__);

// Una ausencia explícita de contratos es distinta de una partida anterior
// a la inclusión de los patrocinios en los datos de la parrilla.
export function raceSponsors(rows, category) {
  const brands = new Map();
  for (const { info } of rows) {
    if (!info) continue;
    const seed = INITIAL_SPONSORS_BY_CATEGORY[category]?.[info.teamName];
    const names = info.teamSponsors ?? [seed?.main, seed?.secondary];
    for (const contract of names) {
      const name = typeof contract === "string" ? contract : contract?.name;
      const id = sponsorId(name);
      if (id && !brands.has(id)) brands.set(id, name);
    }
  }
  return [...brands.values()];
}

const W = 384, H = 96, COLS = 4;
function atlas(names) {
  const canvas = document.createElement("canvas");
  const lines = Math.ceil(names.length / COLS);
  canvas.width = COLS * W;
  canvas.height = lines * H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const images = [];
  const dark = ["#101825", "#063d81", "#10161e", "#941429"];
  const swatch = document.createElement("canvas");
  swatch.width = 96;
  swatch.height = 48;
  const probe = swatch.getContext("2d", { willReadFrequently: true });
  names.forEach((name, i) => {
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
    const id = sponsorId(name);
    ctx.fillStyle = dark[i % dark.length];
    ctx.fillRect(x, y, W, H);
    ctx.fillStyle = "#fff";
    ctx.font = "italic 900 48px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(name, x + W / 2, y + 64, W - 44);
    const file = [id + ".webp", id + ".png"].find(f => files.has(f));
    if (!file) return;
    const logo = new Image();
    images.push(logo);
    logo.onload = () => {
      // Recortar el margen transparente y medir la tinta del logo para
      // elegir un fondo con contraste, sin modificar el recurso original.
      probe.clearRect(0, 0, 96, 48);
      probe.drawImage(logo, 0, 0, 96, 48);
      const rgba = probe.getImageData(0, 0, 96, 48).data;
      let l = 96, r = 0, t = 48, b = 0, lum = 0, pixels = 0;
      for (let p = 0; p < rgba.length; p += 4) {
        if (rgba[p + 3] < 90) continue;
        const u = p / 4 % 96, v = Math.floor(p / 384);
        l = Math.min(l, u); r = Math.max(r, u + 1);
        t = Math.min(t, v); b = Math.max(b, v + 1);
        lum += .21 * rgba[p] + .72 * rgba[p + 1] + .07 * rgba[p + 2];
        pixels++;
      }
      if (!pixels) return;
      const sx = logo.width / 96, sy = logo.height / 48;
      const w = (r - l) * sx, h = (b - t) * sy;
      const fit = Math.min((W - 44) / w, (H - 20) / h);
      ctx.fillStyle = backgrounds[id] || (lum / pixels < 117 ? "#f8f9fa" : dark[i % dark.length]);
      ctx.fillRect(x, y, W, H);
      ctx.drawImage(logo, l * sx, t * sy, w, h, x + (W - w * fit) / 2, y + (H - h * fit) / 2, w * fit, h * fit);
      texture.needsUpdate = true;
    };
    logo.src = "/assets/sponsors/" + file;
  });
  return { texture, lines, cancel: () => images.forEach(img => { img.onload = null; }) };
}

// Dos llamadas de dibujo para todos los anuncios y sus estructuras.
export function addAdvertising(scene, model, road, rows, category) {
  const names = raceSponsors(rows, category);
  if (!names.length) return null;
  const { texture, lines, cancel } = atlas(names);
  const pos = [], uv = [], index = [], frames = [];
  let brand = 0;
  function panel(a, b, height) {
    const i = pos.length / 3;
    pos.push(...a, ...b, b[0], b[1] + height, b[2], a[0], a[1] + height, a[2]);
    const u = (brand % COLS) / COLS, v = 1 - Math.floor(brand / COLS) / lines;
    const left = u + .005 / COLS, right = u + .995 / COLS, top = v - .025 / lines, bottom = v - .975 / lines;
    uv.push(left,bottom, right,bottom, right,top, left,top);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const next = () => { brand = (brand + 1) % names.length; };
  function span(a, b, height) {
    const count = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / (height * 4)));
    for (let i = 0; i < count; i++) {
      const at = k => a.map((v, j) => v + (b[j] - v) * k / count);
      panel(at(i), at(i + 1), height);
    }
  }
  // Pórticos en meta y en zonas rectas, con apoyos fuera de los pianos.
  const { pts, n, normals, metersPerUnit, signedCurvature, lengthM } = model;
  const sections = [];
  let previous = -Infinity;
  for (let i = 0; i < n; i++) {
    const distance = i * lengthM / n;
    if (i && (distance - previous < 720 || lengthM - distance < 440
      || Math.abs(signedCurvature[i]) > .0008)) continue;
    previous = distance;
    const x = pts[i][0] * metersPerUnit, z = pts[i][1] * metersPerUnit;
    const [nx, nz] = normals[i];
    const edge = w => [x + nx * w, 5.85, z + nz * w];
    const yaw = Math.atan2(-nz, nx);
    const start = index.length, first = frames.length;
    for (const w of [-9.55, 9.55]) frames.push([x + nx * w, 3.9, z + nz * w, .58, 8, .94, yaw]);
    frames.push([x + nz * .54, 7.24, z - nx * .54, 20.86, 3, 1, yaw]);
    span(edge(-10.4), edge(10.4), 2.77);
    sections.push({ x, z, start, end: index.length, first, finish: i === 0 });
    next();
  }
  for (const s of road.sites) {
    if (!s.main) continue;
    const start = index.length;
    const corner = u => [s.x + s.nz * u - s.nx * .23, .09, s.z - s.nx * u - s.nz * .23];
    for (let i = 0; i < 3; i++) {
      span(corner(s.width * (.5 - i / 3)), corner(s.width * (.5 - (i + 1) / 3)), 1.24);
      next();
    }
    sections.push({ start, end: index.length, stand: s });
  }
  for (const { a, b, start } of road.boards) {
    if (start) next();
    span(a, b, 2.28);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const signs = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture }));
  const supports = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: 0x455462 }), frames.length);
  const matrices = frames.map(([x, y, z, w, h, d, yaw]) => {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    return obj.matrix;
  });
  scene.add(signs, supports);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  // Al pasar bajo un puente con la cámara alta puede quedar justo entre
  // el ojo y la moto. Ocultarlo solo durante ese paso, sin variar la cámara.
  function update(lane, camera) {
    const side = lane?.side || 1;
    const eye = camera.position;
    for (const s of sections) {
      const visible = s.stand ? s.stand.visible : eye.y < 5.65 || (s.x - eye.x) ** 2 + (s.z - eye.z) ** 2 > 26 ** 2;
      if (visible === s.visible && (!s.finish || side === s.lastSide)) continue;
      s.visible = visible;
      s.lastSide = side;
      for (let k = s.start; k < s.end; k++) geometry.index.array[k] = visible ? index[k] : 0;
      geometry.index.needsUpdate = true;
      if (s.stand) continue;
      for (let j = 0; j < 3; j++) {
        // En meta, voladizo desde el lado opuesto a boxes.
        const omit = s.finish && j === (side === 1 ? 1 : 0);
        const slot = s.first + j;
        supports.setMatrixAt(slot, visible && !omit ? matrices[slot] : hidden);
      }
      supports.instanceMatrix.needsUpdate = true;
      supports.boundingSphere = null;
    }
  }
  return { cancel, update };
}
