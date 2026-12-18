import * as THREE from "three";
import { vergeAt } from "./incidents.js";
import { addGarages, addTrees } from "./scenery.js";
import { addStands, venuePlan } from "./grandstands.js";
import { gridPosition, pointAt } from "../../utils/trackModel.js";

export const TRACK_WIDTH = 13;
const HALF = TRACK_WIDTH / 2;

// Imágenes locales con mipmaps. La escala grande permanece visible en el plano
// general y la segunda capa aporta detalle cerca de la moto.
export function loadTrackTextures(whenReady, venueTextures, options) {
  // Los circuitos detallados esperan a las texturas comunes y a las propias.
  // El resto de los circuitos mantiene la carga progresiva del juego.
  const manager = whenReady ? new THREE.LoadingManager(whenReady) : undefined;
  const loader = new THREE.TextureLoader(manager);
  function tile(url, fallback, repeat = 1) {
    const map = loader.load(url.href, undefined, undefined, whenReady && (() => {
      // Si falla un recurso, el shader sigue recibiendo el tono medio de la superficie.
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, 1, 1);
      map.image = canvas;
      map.needsUpdate = true;
    }));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    map.anisotropy = 4;
    return map;
  }
  return {
    ...venueTextures?.(tile, options),
    turf: tile(new URL("./textures/turf.webp", import.meta.url), "#527445", 20),
    detail: tile(new URL("./textures/meadow.webp", import.meta.url), "#b9bda4", 3200),
    asphalt: tile(new URL("./textures/asphalt.webp", import.meta.url), "#57585f"),
    canopy: tile(new URL("./textures/trees.webp", import.meta.url), "#3755309e"),
    shadeMap: tile(new URL("./textures/shade.webp", import.meta.url), "transparent"),
    mineral: tile(new URL("./textures/mineral.webp", import.meta.url), "#cbcbcb"),
  };
}

function grass(model, { turf = null, detail = null }) {
  // El terreno se oscurece gradualmente al alejarse del asfalto. Este color
  // se calcula una sola vez en la malla, sin un pase de posprocesado.
  const base = new THREE.PlaneGeometry(32000, 32000, 48, 48);
  const pos = base.attributes.position;
  const colors = [], scale = model.metersPerUnit;
  const center = new THREE.Box2().setFromPoints(model.pts.map(([x, z]) => new THREE.Vector2(x, z)))
    .getCenter(new THREE.Vector2()).multiplyScalar(scale);
  // Más vértices en el centro para resolver las proximidades de la pista.
  const warp = v => v * (0.09 + 0.91 * (v / 16000) ** 2);
  const points = model.pts.map(([x, z]) => ({ x: x * scale, z: z * scale }));
  for (let i = 0; i < pos.count; i++) {
    const x = center.x + warp(pos.getX(i)), z = center.y - warp(pos.getY(i));
    pos.setXYZ(i, x, -z, 0);
    base.attributes.uv.setXY(i, x / 32000, z / 32000);
    let distance2 = 420 ** 2;
    for (const p of points) distance2 = Math.min(distance2, (x - p.x) ** 2 + (z - p.z) ** 2);
    const shade = THREE.MathUtils.smoothstep(distance2, 30 ** 2, 420 ** 2);
    colors.push(0.9 - shade * 0.67, 1 - shade * 0.58, 1.08 - shade * 0.24);
  }
  base.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(base, new THREE.MeshBasicMaterial({
    vertexColors: true,
    map: turf, lightMap: detail, lightMapIntensity: Math.PI * 1.95, depthWrite: false,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.07;
  // Dibujar el fondo primero evita que el gran plano oculte la pista en móviles.
  ground.renderOrder = -10;
  return ground;
}

// Una sola malla por material. La coordenada longitudinal del asfalto sigue
// los metros de la vuelta para que el caucho siempre apunte en el sentido de marcha.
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
  function mesh(material, uv) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    if (colors.length) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (material.map) {
      // Proyección en metros para el árido, la grava y el desgaste de la pintura.
      const coords = uv || [];
      if (!uv) {
        for (let i = 0; i < vertices.length; i += 3) {
          const x = vertices[i], y = vertices[i + 1], z = vertices[i + 2];
          coords.push((x + y) / 5, (z + y) / 5);
        }
      }
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(coords, 2));
    }
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  return { quad, mesh };
}

export function roadMeshes(model, asphalt, mineral, boards) {
  const roadUV = [];
  const repeats = Math.round(model.lengthM / 32);
  let progress = 0;
  const road = surface(), paint = surface();
  const { pts, n, normals, metersPerUnit: scale, signedCurvature } = model;
  const vertex = (i, off, h = 0) => [
    pts[i][0] * scale + normals[i][0] * off, h, pts[i][1] * scale + normals[i][1] * off,
  ];
  // La escapatoria se ensancha en el exterior de las curvas. Las barreras
  // dejan libres la recta de boxes y las secciones que pasan muy juntas.
  const bends = signedCurvature.map((k, i) => (k + signedCurvature[(i + 1) % n]) / 2);
  const sides = [-1, 1].map(sign => pts.map((_, i) => {
    // Cerrar la grava en la inflexión para que no cruce al lado del piano.
    const { runOff, offset } = vergeAt(model, i, sign);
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
    const ds = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) * scale;
    const next = progress + ds * repeats / model.lengthM;
    roadUV.push(0, progress, 1, progress, 1, next, 0, next);
    progress = next;
    const steps = Math.max(1, Math.round(ds / 3));
    for (const sign of [-1, 1]) {
      band(paint, sign * (HALF - 0.26), sign * HALF, 0xf6f6ed, 0.025);
      band(paint, sign * HALF, sign * (HALF + 2.8), 0x097e78, -0.01);
      band(paint, sign * (HALF + 2.8), sign * (HALF + 3.1), 0x21544e, -0.02);
      const side = sides[sign < 0 ? 0 : 1];
      const a = side[i], b = side[j];
      if (a.runOff || b.runOff) {
        paint.quad(vertex(i, sign * 10, -0.05), vertex(i, sign * (10 + a.runOff), -0.05),
          vertex(j, sign * (10 + b.runOff), -0.05), vertex(j, sign * 10, -0.05), 0xcfb695);
      }
      if (a.barrier && b.barrier) {
        // Reservar tramos consecutivos del muro exterior, evitando el pit lane.
        const panel = i % 11;
        if (sign * bends[i] < .0008 && panel < 6 && (a.runOff || b.runOff || sign === (i % 22 < 11 ? 1 : -1))) {
          const left = vertex(i, a.offset, 1.12), right = vertex(j, b.offset, 1.12);
          boards.push({ a: sign > 0 ? right : left, b: sign > 0 ? left : right,
            start: !panel || boards.at(-1)?.side !== sign || boards.at(-1)?.i !== i - 1, i, side: sign });
        }
        const wall = (bottom, top, color) => paint.quad(vertex(i, a.offset, bottom), vertex(i, a.offset, top),
          vertex(j, b.offset, top), vertex(j, b.offset, bottom), color);
        wall(-0.09, 0.18, 0x29383d);
        wall(0.18, 0.94, i % 6 < 3 ? 0x136b75 : 0xd7e0e0);
        wall(0.94, 1.12, 0x52636c);
        paint.quad(vertex(i, a.offset, -0.04), vertex(j, b.offset, -0.04),
          vertex(j, b.offset - sign * 0.95, -0.04), vertex(i, a.offset - sign * 0.95, -0.04), 0x304738);
        paint.quad(vertex(i, a.offset, 1.12), vertex(j, b.offset, 1.12),
          vertex(j, b.offset + sign, 1.12), vertex(i, a.offset + sign, 1.12), 0xcbd1ce);
      }
      if (sign * bends[i] < 0.0035) continue;
      // El número de muestras de cada circuito es distinto. Alternamos cada ~3 m.
      const edge = (off, k, height) => {
        const a = vertex(i, off * sign, height), b = vertex(j, off * sign, height);
        return a.map((v, axis) => v + (b[axis] - v) * k / steps);
      };
      for (let k = 0; k < steps; k++) {
        const white = (stripe + k) % 2;
        const kerb = (start, end, low, high, color) => paint.quad(
          edge(HALF + start, k, low), edge(HALF + end, k, high),
          edge(HALF + end, k + 1, high), edge(HALF + start, k + 1, low), color,
        );
        kerb(0, 0.18, 0.026, 0.075, white ? 0xc3cad1 : 0x9c202a);
        kerb(0.18, 1.54, 0.075, 0.075, white ? 0xfaf8f1 : 0xe52e33);
        kerb(1.54, 1.65, 0.075, 0, white ? 0x878d91 : 0x81202d);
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
  const finish = new THREE.MeshBasicMaterial({ map: mineral, vertexColors: true, side: THREE.DoubleSide });
  if (mineral) finish.color.setScalar(1.56);
  return [road.mesh(asphalt, roadUV), paint.mesh(finish)];
}

// El pit lane de RaceTrackMap cambia de separación con el zoom. Se actualiza el
// mismo buffer al mover la cámara o redimensionar, sin reconstruir el circuito.
export function pitRibbon(scene, scale, asphalt) {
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
      const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
      for (let i = 0; i < points.length; i++) {
        const along = i * 0.25;
        uv.setXY(2 * i, 0, along);
        uv.setXY(2 * i + 1, 1, along);
      }
      geometry.setAttribute("uv", uv);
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
  };
}

export function addTrack(scene, model, textures = {}, layout) {
  const sky = new THREE.Color(0xc9dce4);
  scene.background = sky;
  const ground = grass(model, textures);
  scene.fog = new THREE.Fog(sky, 100, 550);
  const asphalt = new THREE.MeshPhongMaterial({
    side: THREE.DoubleSide, map: textures.asphalt || null, bumpMap: textures.asphalt || null,
    bumpScale: 0.012, specular: 0x000000,
  });
  const moisture = { value: new THREE.Vector3() };
  if (textures.asphalt) {
    // Mismo material y UV métricas en pista y boxes. Película irregular
    // de agua e impactos próximos, sin reflejos de espejo ni otro pase.
    asphalt.onBeforeCompile = shader => {
      shader.uniforms.moisture = moisture;
      shader.fragmentShader = "uniform vec3 moisture;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        if (moisture.x > 0.001) {
          vec2 m = vMapUv * vec2(13.0, 32.0);
          float puddle = sin(2.4 * m.x + sin(m.y)) + sin(3.0 * m.y + 1.5 * m.x);
          float edge = smoothstep(0.12, 0.5, abs(vMapUv.x - 0.5));
          float damp = smoothstep(1.38 - edge, 2.0, puddle);
          diffuseColor.rgb += moisture.x * vec3(0.011, 0.014, 0.017) * (damp + 0.35 * edge);
          if (moisture.y > 0.01 && vViewPosition.z < 24.0) {
            vec2 grid = m * 2.5;
            float seed = fract(sin(dot(floor(grid), vec2(27.1, 132.7))) * 1387.91);
            float age = fract(moisture.z * 2.8 + seed);
            vec2 center = 0.2 + 0.6 * fract(vec2(7.7, 19.3) * seed);
            float radius = length(fract(grid) - center);
            float splash = 1.0 - smoothstep(0.02, 0.09, abs(radius - age * 0.4));
            float fade = 1.0 - smoothstep(8.0, 24.0, vViewPosition.z);
            diffuseColor.rgb += vec3(0.07) * splash * fade * moisture.y * max(0.0, 1.0 - 4.0 * age);
          }
        }
      `);
    };
  }
  const sun = new THREE.DirectionalLight(0xffedcd, 2.25);
  sun.position.set(-90, 92, 48);
  const boards = [];
  const [road, markings] = roadMeshes(model, asphalt, textures.mineral || null, boards);
  scene.add(ground, road, markings, new THREE.HemisphereLight(0xddefff, 0xa49a93, 1.65), sun);
  const sites = venuePlan(model, layout);
  addTrees(scene, model, textures, sites);
  const stands = textures.asphalt ? addStands(scene, sites, model.metersPerUnit) : null;
  const ribbon = pitRibbon(scene, model.metersPerUnit, asphalt);
  const garages = addGarages(scene, model);
  const updatePit = lane => {
    ribbon(lane);
    garages(lane);
    stands?.updatePit(lane);
  };
  const brightness = markings.material.color.r;
  let wet, cloud;
  const storm = new THREE.Color(0x92a3b2), damp = new THREE.Color(0x829baa);
  function setWet(water, rain = water, time = 0) {
    const w = Number(water || 0), c = Math.max(Number(rain || 0), w * .48);
    moisture.value.set(w, Number(rain || 0), time);
    if (wet === w && cloud === c) return;
    wet = w;
    cloud = c;
    asphalt.color.set(0xdadddf).lerp(damp, wet);
    sun.intensity = 2.25 - .97 * cloud;
    asphalt.bumpScale = .012 - .004 * wet;
    asphalt.specular.set(0x1a232b).multiplyScalar(wet);
    asphalt.shininess = 5 + 13 * wet;
    markings.material.color.setScalar(brightness * (1 - .34 * cloud));
    ground.material.color.setRGB(1 - .63 * cloud, 1 - .52 * cloud, 1 - .4 * cloud);
    sky.set(0xc9e1ef).lerp(storm, cloud);
    scene.fog.color.copy(sky);
  }
  return { setWet, updatePit, updateStandView: stands?.updateView, boards, sites };
}
