import * as THREE from "three";
import { ease } from "./incidents.js";

// Usar la librea, casco, dorsal y material del piloto en pista. La moto
// conserva su animación de ruedas. El cuerpo dispone de vértices propios.
function piece(source, first, end, label) {
  const geo = new THREE.BufferGeometry();
  const base = source.geometry;
  for (const [name, attr] of Object.entries(base.attributes)) {
    if (attr.isInstancedBufferAttribute) {
      geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(attr.itemSize), attr.itemSize));
    } else {
      const slice = attr.array.slice(first * attr.itemSize, end * attr.itemSize);
      geo.setAttribute(name, new THREE.BufferAttribute(slice, attr.itemSize));
    }
  }
  geo.setIndex(Array.from(base.index.array).filter(i => i >= first && i < end).map(i => i - first));
  const result = new THREE.InstancedMesh(geo, source.material, 1);
  result.name = label;
  result.frustumCulled = false;
  return result;
}

function display(mesh, mat, entry, spin, lean) {
  mesh.setMatrixAt(0, mat);
  mesh.setColorAt(0, entry.color);
  mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
  const { motion, helmetColor, riding } = mesh.geometry.attributes;
  riding.setZ(0, entry.sponsor);
  riding.needsUpdate = true;
  motion.setXYZ(0, spin, lean, entry.i);
  helmetColor.setXYZ(0, entry.helmet.r, entry.helmet.g, entry.helmet.b);
  motion.needsUpdate = helmetColor.needsUpdate = true;
}

// Cadenas cinemáticas de dos segmentos. Cada articulación se ancla al
// extremo del segmento anterior, incluso cuando se extienden ambas piernas.
const joints = {
  thigh: ["torso", -.37, .89, .13],
  shin: ["thigh", -.031, .641, .248],
  boot: ["shin", -.351, .481, .222],
  arm: ["torso", .054, 1.045, .184],
  forearm: ["arm", .020, .796, .277],
  helmet: ["torso", .148, 1.075, 0],
};

function skeleton(geometry, ranges) {
  const { position, normal, rig, brakeDelta } = geometry.attributes;
  const rest = position.clone(), normals = normal.clone();
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  const links = {};
  const bones = ranges.map(({ name, side, start }, i) => {
    const next = ranges[i + 1];
    const end = next ? next.start - ranges[0].start : position.count;
    const [parent, x, y, z] = joints[name] || [null, 0, 0, 0];
    const bone = { name, side, first: start - ranges[0].start, end, matrix: new THREE.Matrix4(),
      pivot: new THREE.Vector3(x, y, z * side), parent: links[parent + side] || links[parent + 0] };
    links[name + side] = bone;
    return bone;
  });
  const point = new THREE.Vector3(), delta = new THREE.Vector3();
  const rotation = new THREE.Euler(0, 0, 0, "YXZ");
  return ({ body, site, tilt }) => {
    const { open, time, tuck } = body;
    const air = site.high ? Math.sin(Math.PI * ease(time / 1.1)) : 0;
    const shift = (1 - open) * tilt / .85;
    for (const { name, side, matrix, pivot, parent, first, end } of bones) {
      const inside = site.sign === side;
      const extension = ease((time - (inside ? 0 : .075)) / (site.high ? .62 : .74));
      let turn = 0, bend = 0;
      switch (name) {
        case "thigh":
          bend = -(inside ? 2.19 : 1.98) * extension + .47 * air;
          turn = side * (.18 * extension + .23 * air);
          break;
        case "shin":
          bend = (inside ? .08 : .33) * open + .19 * air;
          turn = side * (.31 * extension + .22 * air);
          break;
        case "boot":
          bend = -1.32 * open;
          turn = -.42 * side * open;
          break;
        case "arm":
          bend = -.59 * open + (inside ? 1.42 : .95) * air;
          turn = side * (inside ? 1.13 : .88) * open;
          break;
        case "forearm":
          bend = (inside ? .22 : -.12) * open + .43 * air;
          turn = -side * (.92 * open + .42 * air);
          break;
        case "helmet":
          bend = -.28 * open;
          turn = -.32 * site.sign * open;
          break;
      }
      if (inside && !site.high && time < 1.06) {
        const protect = Math.sin(Math.PI * ease(time / 1.06));
        if (name === "forearm") turn += side * .83 * protect;
        if (name === "arm") turn -= side * .71 * protect;
      }
      if (tuck) {
        // En el último giro recoge primero la pierna superior y protege
        // el casco. La rodilla y el pie de abajo siguen rozando el suelo.
        const lower = inside;
        if (name === "thigh") {
          bend += (lower ? .72 : .85) * tuck;
          turn += site.sign * (lower ? -.15 : .84) * tuck;
        } else if (name === "shin") {
          bend -= (lower ? .44 : .84) * tuck;
          turn += site.sign * (lower ? -.26 : .86) * tuck;
        } else if (name === "boot") {
          bend += .84 * tuck;
          turn *= 1 - tuck;
        } else if (name === "arm") {
          turn += site.sign * (lower ? -1.52 : 1.06) * tuck;
          bend += (lower ? .89 : .49) * tuck;
        } else if (name === "forearm") {
          turn += (lower ? 1.29 : 1.56) * side * tuck;
          bend += (lower ? -.07 : .54) * tuck;
        } else if (name === "helmet") {
          turn += .41 * site.sign * tuck;
          bend -= .17 * tuck;
        }
      }
      matrix.makeRotationFromEuler(rotation.set(0, turn, bend, "YXZ"));
      if (parent) {
        point.copy(pivot).applyMatrix4(parent.matrix);
        delta.copy(pivot).applyMatrix4(matrix);
        matrix.setPosition(point.sub(delta));
      }
      for (let i = first; i < end; i++) {
        point.fromBufferAttribute(rest, i);
        if (site.posture && open < 1) {
          const leg = Math.abs(brakeDelta.getW(i)) > 2;
          const weight = leg ? Math.max(0,side*site.posture.y) : site.posture.x;
          point.addScaledVector(delta.fromBufferAttribute(brakeDelta,i), weight*(1-open));
        }
        point.applyMatrix4(matrix);
        const knee = rig.getY(i);
        point.z += rig.getX(i) * shift + Math.max(0, knee * shift) * Math.sign(knee);
        position.setXYZ(i, point.x, point.y - 1, point.z);
        point.fromBufferAttribute(normals, i).transformDirection(matrix);
        normal.setXYZ(i, point.x, point.y, point.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
}

// Cota de contacto de la pieza inclinada, incluida la cúpula y las botas.
function support(mesh, mat) {
  const pos = mesh.geometry.attributes.position.array;
  const m = mat.elements;
  let min = Infinity;
  for (let i = 0; i < pos.length; i += 3) min = Math.min(min, m[1] * pos[i] + m[5] * pos[i + 1] + m[9] * pos[i + 2]);
  return .022 - min;
}

export function fallingPair(scene, source, shadeMap) {
  const { parts } = source.geometry.userData;
  const cut = parts[0].start;
  const bikeMesh = piece(source, 0, cut, "Moto en caída");
  const riderMesh = piece(source, cut, source.geometry.attributes.position.count, "Piloto en caída");
  const pose = skeleton(riderMesh.geometry, parts);
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadeMap, color: 0x080e17, transparent: true, opacity: .76, depthWrite: false }), 2);
  shadows.frustumCulled = false;
  const group = new THREE.Group();
  scene.add(group);
  group.add(bikeMesh, riderMesh, shadows);
  const mat = new THREE.Matrix4(), angles = new THREE.Euler(0, 0, 0, "YXZ");
  const shadow = new THREE.Object3D();
  function shade(i, x, z, yaw, size, width, elevation = 0) {
    shadow.position.set(x, elevation + .054, z);
    shadow.rotation.y = -yaw;
    shadow.scale.set(size, 1, width);
    shadow.updateMatrix();
    shadows.setMatrixAt(i, shadow.matrix);
  }
  function draw(event, entry) {
    const { bike, body, site, tilt } = event;
    group.visible = true;
    mat.makeRotationFromEuler(angles.set(bike.roll, -bike.yaw, 0, "YXZ"));
    const height = Math.max(.03 + .1 * (1 - Math.cos(bike.roll)), support(bikeMesh, mat)) + bike.floor;
    mat.setPosition(bike.x, height, bike.z);
    display(bikeMesh, mat, entry, bike.spin, 0);
    const shift = .48 * Math.sin(bike.roll);
    shade(0, bike.x - shift * Math.sin(bike.yaw), bike.z + shift * Math.cos(bike.yaw), bike.yaw, 1.14, .45 + .22 * Math.abs(shift), bike.elevation);

    pose(event);
    mat.makeRotationFromEuler(angles.set(body.roll, -body.yaw, body.pitch, "YXZ"));
    const launch = Math.abs(tilt) + (site.high ? .12 * ease(event.age / .22) : 0);
    const ground = support(riderMesh, mat) + body.floor;
    const rebound = site.high && body.time > 1.035 && body.time < 1.32
      ? .108 * Math.sin((body.time - 1.035) * 11) : 0;
    const y = Math.max(ground + rebound, .04 + Math.cos(launch) + body.flight + (body.elevation || 0));
    const offset = (1 - body.open) * Math.sin(bike.roll) * (site.high ? 1 : 1 - .42 * body.open);
    const x = body.x - offset * Math.sin(bike.yaw), z = body.z + offset * Math.cos(bike.yaw);
    mat.setPosition(x, y, z);
    display(riderMesh, mat, entry, 0, 0);
    shade(1, x, z, body.yaw, .91, .44, body.elevation);
    shadows.instanceMatrix.needsUpdate = true;
  }
  return { group, draw };
}
