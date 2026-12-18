import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Cascos de MotoGP 26 instalados en local. La carpeta public/cascos-locales
// no se sube al repositorio: se copia tal cual desde
// Documentos\MotoGP26_Cascos_Pilotos (MotoGP/, Moto2/, Moto3/ y Modelos/).
// Si falta, o falta el casco de un piloto, se ve el casco de serie.
const ROOT = "/cascos-locales/";
const FOLDERS = { motogp: "MotoGP", moto2: "Moto2", moto3: "Moto3" };
const SIZE = 1024;

// Mismas cotas que gpHelmet.js y ridingPose.js: centro del casco, cadera y
// giro de la cabeza al incorporarse en la frenada.
const PIVOT = new THREE.Vector3(0.225, 1.142, 0);
const HIP = new THREE.Vector2(-0.36, 0.91), HEAD = new THREE.Vector2(0.225, 1.142);
const LIFT = 0.424, NOD = 0.18;
// Centro de la caja del casco de serie, sin inclinar, respecto al pivote.
const CENTER = new THREE.Vector3(-0.01, 0.006, 0);

const key = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/ı/g, "i").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const url = (path) => ROOT + path.split("/").map(encodeURIComponent).join("/");

const tables = new Map();
function readTable(folder) {
  if (!tables.has(folder)) tables.set(folder, (async () => {
    const res = await fetch(url(folder + "/_correspondencia.csv")).catch(() => null);
    if (!res?.ok) return null;
    const text = (await res.text()).replace(/^\uFEFF/, "");
    // Sin la carpeta, el servidor de Vite devuelve la página del juego.
    if (!text.startsWith("Piloto;")) return null;
    const [head, ...lines] = text.trim().split(/\r?\n/);
    const cols = head.split(";");
    const model = cols.indexOf("Modelo casco"), visor = cols.indexOf("Visera cerrada");
    if (model < 0) return null;
    const rows = new Map();
    for (const line of lines) {
      const cell = line.split(";");
      const name = cell[0]?.trim();
      // Las variantes de un piloto («(Gulf)») solo se usan si se piden por nombre.
      if (name && !rows.has(key(name))) rows.set(key(name), { name, model: cell[model], visor: cell[visor] });
    }
    return rows;
  })());
  return tables.get(folder);
}

// Del marco del casco exportado (Y arriba, Z al frente, X a la izquierda) al
// de la moto (X a la marcha, Y arriba, Z a la derecha), con la misma
// inclinación de cabeza que el casco de serie.
function placement(box, edition) {
  const center = box.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  return new THREE.Matrix4().makeTranslation(PIVOT.x, PIVOT.y, PIVOT.z)
    .multiply(new THREE.Matrix4().makeRotationZ(edition ? -0.207 : -0.455))
    .multiply(new THREE.Matrix4().makeTranslation(CENTER.x - center.x, CENTER.y - center.y, CENTER.z - center.z))
    .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
}

// Desplazamiento de la frenada calculado igual que el hueso «helmet».
function brakePose(geometry) {
  const pos = geometry.attributes.position;
  const anchor = HEAD.clone().rotateAround(HIP, LIFT);
  const delta = new Float32Array(pos.count * 4), p = new THREE.Vector2();
  for (let i = 0; i < pos.count; i++) {
    p.set(pos.getX(i), pos.getY(i));
    const t = p.clone().rotateAround(HEAD, NOD).add(anchor).sub(HEAD);
    delta.set([t.x - p.x, t.y - p.y, 0, NOD], i * 4);
  }
  geometry.setAttribute("brakeDelta", new THREE.BufferAttribute(delta, 4));
}

const loader = new GLTFLoader();
const meshes = new Map();
function loadMesh(path, edition, box) {
  const id = path + (edition ? "|e" : "");
  if (!meshes.has(id)) meshes.set(id, loader.loadAsync(url(path)).then((gltf) => {
    let source = null;
    gltf.scene.traverse((o) => { if (!source && o.isMesh) source = o; });
    if (!source) return null;
    const g = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv", "tangent"]) {
      if (source.geometry.attributes[name]) g.setAttribute(name, source.geometry.attributes[name]);
    }
    g.setIndex(source.geometry.index);
    g.computeBoundingBox();
    const own = g.boundingBox.clone();
    g.applyMatrix4(placement(box ?? own, edition));
    brakePose(g);
    g.computeBoundingSphere();
    return { geometry: g, box: box ?? own };
  }).catch(() => null));
  return meshes.get(id);
}

async function bitmap(path, linear) {
  const res = await fetch(url(path)).catch(() => null);
  if (!res?.ok || !(res.headers.get("content-type") || "").startsWith("image")) return null;
  const image = await createImageBitmap(await res.blob(),
    { resizeWidth: SIZE, resizeHeight: SIZE, resizeQuality: "high", colorSpaceConversion: "none" });
  const texture = new THREE.Texture(image);
  texture.flipY = false;
  texture.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// Cielo y suelo de la escena para los reflejos del barniz.
let sky = null;
function environment() {
  if (sky) return sky;
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 128;
  const c = canvas.getContext("2d");
  const grad = c.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#7fa9d8"); grad.addColorStop(0.47, "#e4eef7");
  grad.addColorStop(0.53, "#8d8a7c"); grad.addColorStop(1, "#4a4a44");
  c.fillStyle = grad; c.fillRect(0, 0, 256, 128);
  sky = new THREE.CanvasTexture(canvas);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.SRGBColorSpace;
  return sky;
}

// La pose se aplica igual que al casco de serie (bikeModel.js), con
// uniformes en lugar de atributos por instancia.
function rig(material, state) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader = `
      uniform float uLean;
      uniform float uWeight;
      uniform float uShift;
      attribute vec4 brakeDelta;
      vec3 aimHelmet(vec3 v, float lean) {
        vec2 a = vec2(-0.35, -0.15) * lean;
        vec2 c = cos(a), s = sin(a);
        v.yz = mat2(c.x, s.x, -s.x, c.x) * v.yz;
        v.xz = mat2(c.y, -s.y, s.y, c.y) * v.xz;
        return v;
      }
      vec3 nod(vec3 v) {
        float a = brakeDelta.w * uWeight;
        v.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * v.xy;
        return v;
      }
    ` + shader.vertexShader
      .replace("#include <beginnormal_vertex>", `
        #include <beginnormal_vertex>
        objectNormal = nod(aimHelmet(objectNormal, uLean));
        #ifdef USE_TANGENT
          objectTangent = nod(aimHelmet(objectTangent, uLean));
        #endif
      `)
      .replace("#include <begin_vertex>", `
        #include <begin_vertex>
        vec3 pivot = vec3(0.225, 1.142, 0.0);
        transformed = pivot + aimHelmet(transformed - pivot, uLean);
        transformed += brakeDelta.xyz * uWeight;
        transformed.z += uShift * uLean;
      `);
  };
  material.customProgramCacheKey = () => "casco-local";
  return material;
}

export function localHelmets(scene, roster, category, edition) {
  const folder = FOLDERS[String(category || "motogp").toLowerCase()];
  const riders = new Map(), used = new Set();
  let table = folder ? readTable(folder) : Promise.resolve(null);
  let ready = null;

  async function build(i) {
    const rows = await table;
    const info = roster[i]?.info;
    let row = rows?.get(key(info?.name));
    // «Mario Aji» en el juego es «Mario Suryo Aji» en MotoGP 26.
    if (!row && rows) {
      const want = key(info?.name).split(" ");
      for (const [k, r] of rows) {
        const have = k.split(" ");
        if (want.length > 1 && want.every((w) => have.includes(w))) { row = r; break; }
      }
    }
    if (!row?.model) return null;
    const base = `${folder}/${row.name}`;
    const [shell, color] = await Promise.all([loadMesh(row.model, edition), bitmap(base + ".png", false)]);
    if (!shell || !color) return null;
    const [visor, normal, orm, coat] = await Promise.all([
      row.visor ? loadMesh(row.visor, edition, shell.box) : null,
      bitmap(`${folder}/mapas/${row.name}_N.png`, true),
      bitmap(`${folder}/mapas/${row.name}_PBR.png`, true),
      bitmap(`${folder}/mapas/${row.name}_ClearcoatMask.png`, true),
    ]);
    const state = { uLean: { value: 0 }, uWeight: { value: 0 }, uShift: { value: edition ? 0.235 : 0.207 } };
    // _PBR: R oclusión, G rugosidad, B metal (como el ORM de glTF).
    // _ClearcoatMask: R zonas con barniz.
    const paint = rig(new THREE.MeshPhysicalMaterial({
      map: color, normalMap: normal, normalScale: new THREE.Vector2(1, -1),
      aoMap: orm, roughnessMap: orm, metalnessMap: orm,
      roughness: orm ? 1 : 0.35, metalness: orm ? 1 : 0,
      clearcoat: coat ? 1 : 0.6, clearcoatMap: coat, clearcoatRoughness: 0.06,
      envMap: environment(), envMapIntensity: 0.55,
    }), state);
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.visible = false;
    const body = new THREE.Mesh(shell.geometry, paint);
    body.castShadow = true;
    body.customDepthMaterial = rig(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), state);
    group.add(body);
    if (visor) {
      const lens = new THREE.Mesh(visor.geometry, rig(new THREE.MeshPhysicalMaterial({
        color: 0x040609, roughness: 0.03, metalness: 0.35, transparent: true, opacity: 0.96,
        clearcoat: 1, envMap: environment(), envMapIntensity: 0.9,
      }), state));
      lens.renderOrder = 2;
      group.add(lens);
    }
    group.traverse((o) => { o.frustumCulled = false; });
    scene.add(group);
    return { group, state };
  }

  // Devuelve true si el piloto ya tiene su casco cargado y colocado.
  function place(i, matrix, lean, weight) {
    if (!folder) return false;
    let entry = riders.get(i);
    if (!entry) {
      entry = { helmet: null };
      riders.set(i, entry);
      build(i).then((h) => { entry.helmet = h; }).catch(() => {});
    }
    const h = entry.helmet;
    if (!h) return false;
    h.group.matrix.copy(matrix);
    h.group.matrixWorldNeedsUpdate = true;
    h.state.uLean.value = lean;
    h.state.uWeight.value = weight;
    h.group.visible = true;
    used.add(i);
    return true;
  }

  function finish() {
    for (const [i, entry] of riders) if (entry.helmet && !used.has(i)) entry.helmet.group.visible = false;
    used.clear();
  }

  function dispose() {
    for (const { helmet } of riders.values()) {
      if (!helmet) continue;
      scene.remove(helmet.group);
      helmet.group.traverse((o) => {
        if (!o.material) return;
        for (const t of ["map", "normalMap", "aoMap", "clearcoatMap"]) o.material[t]?.dispose?.();
        o.material.dispose();
      });
    }
    riders.clear();
  }

  return { place, finish, dispose };
}
