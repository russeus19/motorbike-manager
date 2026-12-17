import * as THREE from "three";
import { pointAt } from "../../utils/trackModel.js";
import { slideAt } from "./incidents.js";
import { sprayMap } from "./weather.js";

const random = i => ((Math.imul(i, 1597334677) ^ Math.imul(i * i, 3812015801)) >>> 0) / 4294967296;

// Un lote por material, compartido por los accidentes simultáneos. Cada
// partícula se evalúa desde su instante de emisión, también al reanudar.
export function incidentEffects(scene, model) {
  const box = new THREE.BoxGeometry();
  const solid = new THREE.MeshBasicMaterial();
  function batch(geometry, material, capacity, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = name;
    scene.add(mesh);
    return mesh;
  }
  const mist = batch(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, opacity: .62, map: sprayMap(),
  }), 160, "Polvo");
  const debris = batch(box, solid, 320, "Chispas y grava");
  const posts = batch(box, solid, 36, "Puestos de pista");
  const fabric = new THREE.PlaneGeometry(1, .77, 9, 2).translate(.5, 0, 0);
  const flags = batch(fabric, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 36, "Banderas amarillas");
  const all = [mist, debris, posts, flags];
  const obj = new THREE.Object3D(), tint = new THREE.Color();
  function add(mesh, color, x, y, z, w, h, d) {
    if (mesh.count === mesh.instanceMatrix.count) return;
    obj.position.set(x, y + (model.ground?.(x, z) ?? 0), z);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count, obj.matrix);
    mesh.setColorAt(mesh.count++, tint.set(color));
  }
  function yellow(site, time) {
    const { position } = fabric.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i);
      position.setZ(i, .21 * u * Math.sin(9 * u - time * 12));
    }
    position.needsUpdate = true;
    for (const distance of [-42, 18]) {
      const f = site.fraction + distance / model.lengthM;
      const [x, z] = pointAt(model, f, site.sign * 11.6).map(v => v * model.metersPerUnit);
      const n = model.normals[Math.floor((f % 1 + 1) % 1 * model.n) % model.n];
      obj.rotation.set(0, 0, 0);
      add(posts, 0x343e45, x, 1.32, z, .082, 2.76, .082);
      obj.rotation.set(0, Math.atan2(site.sign * n[1], -site.sign * n[0]), .2 * Math.sin(8 * time), "YXZ");
      add(flags, 0xffdc00, x, 2.22, z, 1.39, 1, 1);
    }
  }
  function particles({ site, age }, camera, small) {
    const { sign, water, high, yaw, duration } = site;
    if (age > duration + .85) return;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const count = small ? 46 : 84;
    for (let i = 0; i < count; i++) {
      const cloud = i % 3 === 0;
      const life = cloud ? .81 : .34;
      const t = (age + life * i / count) % life;
      const start = age - t;
      const rider = i % 4 === 0;
      if (start < (rider ? (high ? 1.28 : .41) : (high ? .48 : .31)) || start >= duration) continue;
      const origin = slideAt(site, rider ? site.bodyPath : site.bikePath, start);
      const spark = origin.ground === "paved";
      if (spark && (cloud || rider || random(i + 57) < water * .88)) continue;
      const speed = 1 - start / duration;
      const k = i + count * Math.floor((age + life * i / count) / life) + 1;
      const side = (random(k) - .5) * (spark ? 6 : 8) * t + (rider ? 0 : (high ? -sign : sign) * .67);
      const advance = (spark ? 11 : 4) * t * speed * random(k + 112);
      const x = origin.x + advance * cos - side * sin, z = origin.z + advance * sin + side * cos;
      const fade = 1 - t / life;
      if (cloud) {
        const diameter = (1.3 + t * 5.9) * fade * (.62 + speed) * (1 - .63 * water);
        obj.quaternion.copy(camera.quaternion);
        add(mist, origin.ground === "grass" ? 0xb9a777 : 0xd3ad7a, x, .17 + t * 1.51, z, diameter * 1.4, diameter, 1);
      } else {
        const up = (spark ? 1.65 : 3.65) * random(k + 163) * (.55 + speed);
        const y = .095 + t * (up - 4.905 * t);
        if (y < .035) continue;
        obj.rotation.set(0, -yaw + random(k + 40) - .5, (up - 9.81 * t) * .11, "YXZ");
        const size = (.012 + .027 * random(k + 311)) * fade;
        const color = spark ? (i % 2 ? 0xffac29 : 0xfffbc1) : (i % 2 ? 0xb78b5f : 0x72523e);
        add(debris, color, x, y, z, spark ? .27 * fade * speed : size * 1.7, size, size);
      }
    }
  }
  return (events, camera, size) => {
    for (const mesh of all) mesh.count = 0;
    for (const event of events.values()) {
      if (event.site.failure || event.age > 6) continue;
      yellow(event.site, event.age);
      if (Math.hypot(event.bike.x - camera.position.x, event.bike.z - camera.position.z) < 110) {
        particles(event, camera, size.w < 640);
      }
    }
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
