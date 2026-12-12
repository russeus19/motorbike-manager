import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TRACKS } from "../src/data/circuitPaths/tracks.js";
import {
  buildRaceTimeline, buildTrackModel, pitLaneAtScale, placeRider, raceStateAt, riderAngle, timeAtProgress,
} from "../src/utils/trackModel.js";
import { createDirector } from "../src/components/race3d/camera.js";
import { addTrack, TRACK_WIDTH } from "../src/components/race3d/track.js";

const mobile = { w: 360, h: 800, insets: { left: 164, right: 16, top: 56, bottom: 64 } };
const desktop = { w: 1280, h: 720, insets: { left: 184, right: 420, top: 56, bottom: 16 } };

function timelineFor(model) {
  const frames = [0, 1, 2, 3].map(lap => ({
    order: ["1", "regen", "3"].slice(0, lap < 2 ? 3 : 2).map((id, i) => ({
      id, number: i + 1, gap: i + (i === 1 && lap > 1 ? 18 : 0), teamColor: "#ee0000",
    })),
  }));
  return buildRaceTimeline(model, frames, 3, 90, { regen: { 1: 18 } });
}

test("El plano general encaja todos los circuitos y sus boxes entre las capas del HUD", () => {
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    const camera = new THREE.PerspectiveCamera();
    const direct = createDirector(model, track, camera, () => {});
    for (const size of [mobile, desktop]) {
      const { insets, w, h } = size;
      const { pit } = direct({ fill: true, rows: [], insets }, size, 0);
      for (const [x, z] of model.pts.concat(pit.points)) {
        const p = new THREE.Vector3(x, 0, z).multiplyScalar(model.metersPerUnit).project(camera);
        const u = (1 + p.x) * w / 2, v = (1 - p.y) * h / 2;
        assert.ok(u >= insets.left && u <= w - insets.right, track.id);
        assert.ok(v >= insets.top && v <= h - insets.bottom, track.id);
        assert.ok(Math.abs(p.z) <= 1, track.id);
      }
    }
  }
});

test("Buriram conserva la orientación del mapa 2D con y sin el muro de boxes", () => {
  const track = TRACKS.thailand;
  const model = buildTrackModel(track);
  const camera = new THREE.PerspectiveCamera();
  const direct = createDirector(model, track, camera, () => {});
  // Al abrir el muro, la zona disponible pasa de apaisada a vertical.
  const size = { w: 1280, h: 900 };
  for (const right of [16, 420, 16]) {
    const insets = { ...desktop.insets, right };
    const { pose } = direct({ fill: true, rows: [], insets }, size, 0);
    assert.equal(pose.yaw, -Math.PI / 2);
    const project = i => {
      const [x, z] = model.pts[i];
      return new THREE.Vector3(x, 0, z).multiplyScalar(model.metersPerUnit).project(camera);
    };
    const left = project(320), rightEnd = project(310);
    assert.ok(left.x < rightEnd.x);
    assert.ok(project(24).y > left.y);
    // El tramo inferior tiene un pequeño desnivel en el dibujo original.
    assert.ok(Math.abs(left.y - rightEnd.y) * size.h / 2 < 0.5);
  }
});

test("Las matrices de las motos conservan las coordenadas y el rumbo del mapa 2D", async (t) => {
  t.after(() => {
    delete globalThis.__RIDER_NUMBER_FILES__;
    delete globalThis.Image;
    delete globalThis.document;
  });
  // El cálculo de las matrices Three.js no requiere WebGL. Solo se simula el lienzo del dorsal.
  const images = [];
  globalThis.__RIDER_NUMBER_FILES__ = ["1.webp"];
  globalThis.Image = class { constructor() { images.push(this); } };
  globalThis.document = { createElement: () => ({ getContext: () => ({
    clearRect() {}, beginPath() {}, roundRect() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
  }) }) };
  const { addRiders } = await import("../src/components/race3d/riders.js");
  const matrix = new THREE.Matrix4();
  const camera = new THREE.PerspectiveCamera();
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    const timeline = timelineFor(model);
    const pit = pitLaneAtScale(model, 1.4);
    const group = new THREE.Group();
    const bikes = addRiders(group, model, timeline.riders, null, "motogp");
    const body = group.children.find(o => o.isInstancedMesh);
    const stop = timeline.riders.find(r => r.id === "regen");
    const at = progress => timeAtProgress(model, stop, 90, progress);
    const times = [0, 32, at(1 + model.pit.entry * 0.8), at(1), at(1 + model.pit.exit * 0.8), 278, timeline.endTime];
    for (const t of times) {
      const { rows } = raceStateAt(model, timeline, t);
      bikes.render({ rows: [...rows].reverse(), leaderId: "1", playerRiderIds: ["regen"] }, camera, desktop, pit, t);
      for (const [i, raw] of rows.entries()) {
        const row = placeRider(model, raw, pit);
        body.getMatrixAt(i, matrix);
        const m = matrix.elements;
        const angle = riderAngle(model, row) * Math.PI / 180;
        // La GPU recibe matrices Float32. Se permite menos de un milímetro de redondeo.
        assert.ok(Math.abs(m[12] - row.x * model.metersPerUnit) < 0.001, track.id);
        assert.ok(Math.abs(m[14] - row.y * model.metersPerUnit) < 0.001, track.id);
        assert.ok(Math.abs(m[0] - Math.cos(angle)) < 1e-6);
        assert.ok(Math.abs(m[2] - Math.sin(angle)) < 1e-6);
      }
    }
    bikes.cancel();
  }
  assert.equal(images[0].src, "/assets/numbers/1.webp");
  assert.ok(images.some(img => img.src === "/assets/numbers/std/2.webp"));
  assert.ok(images.every(img => img.onload === null && img.onerror === null));
});

test("El seguimiento tarda 650 ms y la lluvia y los cambios de cámara reutilizan la pista", () => {
  const track = TRACKS.jerez;
  const model = buildTrackModel(track);
  const scene = new THREE.Scene();
  const road = addTrack(scene, model);
  const asphalt = scene.children.find(o => o.material?.isMeshPhongMaterial);
  const geometry = asphalt.geometry;
  const vertices = geometry.attributes.position;
  const v = i => new THREE.Vector3().fromBufferAttribute(vertices, i);
  assert.ok(Math.abs(v(0).distanceTo(v(1)) - TRACK_WIDTH) < 0.001);
  road.setWet(false);
  const dry = asphalt.material.color.getHex(), shine = asphalt.material.shininess;
  road.setWet(true);
  assert.ok(asphalt.material.color.getHex() < dry);
  assert.ok(asphalt.material.shininess > shine);
  const camera = new THREE.PerspectiveCamera();
  const direct = createDirector(model, track, camera, road.updatePit);
  const { rows } = raceStateAt(model, timelineFor(model), 95);
  const props = { fill: true, insets: desktop.insets, rows };
  const wide = direct(props, desktop, 0);
  props.focusId = "regen";
  assert.deepEqual(direct(props, desktop, 10).pose, wide.pose);
  const half = direct(props, desktop, 335);
  const close = direct(props, desktop, 660);
  assert.ok(wide.pose.distance > half.pose.distance && half.pose.distance > close.pose.distance);
  assert.deepEqual(direct(props, desktop, 800).pose, close.pose);
  assert.equal(asphalt.geometry, geometry);
  assert.equal(asphalt.geometry.attributes.position, vertices);
});

test("La moto mantiene sus dimensiones y puntos de apoyo en ambos niveles de detalle", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  for (const category of ["motogp", "superbikes"]) for (const detail of [false, true]) {
    const geometry = bikeGeometry(detail, category);
    const { position, rig, uv } = geometry.attributes;
    for (const attr of Object.values(geometry.attributes)) {
      assert.equal(attr.count, position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every(i => i < position.count));
    assert.ok(geometry.index.count / 3 <= (detail ? 20000 : 3000));
    assert.equal(uv.array.some(v => v >= 0), detail);
    geometry.computeBoundingBox();
    const span = geometry.boundingBox.getSize(new THREE.Vector3());
    assert.ok(span.x > 2.06 && span.x < 2.1);
    assert.ok(span.y > 1.28 && span.y < 1.4);
    const radii = new Map();
    for (let i = 0; i < position.count; i++) {
      const x = rig.getZ(i);
      if (x !== 0) radii.set(x, Math.max(radii.get(x) ?? 0, position.getY(i) / 2));
    }
    const axles = Array.from(radii, ([x, r]) => [Math.round(100 * x), Math.round(100 * r)]);
    assert.deepEqual(axles, category === "motogp" ? [[-72, 33], [72, 31]] : [[-71, 33], [71, 33]]);
    for (const turn of [-1, 0, 1]) {
      const tilt = turn * 0.85;
      let min = Infinity;
      for (let i = 0; i < position.count; i++) {
        const knee = rig.getY(i);
        const z = position.getZ(i) + turn * rig.getX(i) + Math.max(0, knee * turn) * Math.sign(knee);
        const y = 0.03 + 0.1 * (1 - Math.cos(tilt)) + position.getY(i) * Math.cos(tilt) - z * Math.sin(tilt);
        if (rig.getZ(i)) {
          assert.equal(rig.getX(i), 0);
          assert.equal(knee, 0);
          min = Math.min(min, y);
        } else {
          assert.ok(y > 0.031, "El carenado y el piloto no deben atravesar el suelo");
        }
      }
      assert.ok(min > 0.01 && min < 0.04);
    }
    geometry.dispose();
  }
});

test("Al cambiar de plano se conservan el dorsal y la posición y solo giran las ruedas si se avanza", async (t) => {
  globalThis.__RIDER_NUMBER_FILES__ = [];
  globalThis.Image = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({
    clearRect() {}, fillRect() {}, beginPath() {}, roundRect() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
  }) }) };
  t.after(() => {
    delete globalThis.__RIDER_NUMBER_FILES__;
    delete globalThis.Image;
    delete globalThis.document;
  });
  const { addRiders } = await import("../src/components/race3d/riders.js");
  const track = TRACKS.thailand;
  const model = buildTrackModel(track);
  const roster = timelineFor(model).riders;
  const group = new THREE.Group();
  const bikes = addRiders(group, model, roster);
  const close = group.getObjectByName("Detalle"), far = group.getObjectByName("Distancia");
  const geometry = close.geometry;
  const camera = new THREE.PerspectiveCamera();
  const direct = createDirector(model, track, camera, () => {});
  const row = { ...roster[1], x: 100, y: 120, progress: 0.75, status: "running" };
  const rows = [row, { ...row, ...roster[2], x: 165 }, { ...row, ...roster[0], x: 40 }];
  const props = { fill: true, rows, insets: desktop.insets };
  function render(now) {
    const { pit } = direct(props, desktop, now);
    bikes.render(props, camera, desktop, pit, now);
  }
  render(0);
  assert.equal(far.count, 3);
  assert.equal(close.count, 0);
  props.focusId = row.id;
  render(1);
  render(660);
  assert.ok(close.visible);
  const { motion } = geometry.attributes;
  const slot = Array.from({ length: close.count }, (_, i) => motion.getZ(i)).indexOf(1);
  assert.ok(slot >= 0);
  const m = new THREE.Matrix4();
  close.getMatrixAt(slot, m);
  assert.ok(Math.abs(m.elements[12] - row.x * model.metersPerUnit) < 0.001);
  assert.ok(Math.abs(m.elements[14] - row.y * model.metersPerUnit) < 0.001);
  const spin = motion.getX(slot);
  rows.reverse();
  render(900);
  assert.equal(motion.getX(slot), spin);
  row.status = "finished";
  render(920);
  row.x += 0.05;
  render(950);
  assert.notEqual(motion.getX(slot), spin);
  assert.equal(motion.getY(slot), 0);
  assert.equal(motion.getZ(slot), 1);
  assert.equal(close.geometry, geometry);
  bikes.cancel();
});

test("El conducto frontal de MotoGP tiene profundidad y bordes simétricos", async () => {
  const { bodywork } = await import("../src/components/race3d/bodywork.js");
  const { grandPrix } = await import("../src/components/race3d/grandPrix.js");
  for (const studio of [false, true]) {
    const g = bodywork(true);
    grandPrix(g, false, studio);
    const mesh = new THREE.Mesh(g.build());
    for (const attr of Object.values(mesh.geometry.attributes)) {
      assert.ok(attr.array.every(Number.isFinite));
    }
    const front = (y, z) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(1.5, y, z), new THREE.Vector3(-1, 0, 0));
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit, "La pieza debe cerrar el conducto");
      return hit.point.x;
    };
    const left = front(0.735, -0.091);
    const right = front(0.735, 0.091);
    assert.ok(Math.abs(left - right) < 0.001);
    for (const z of [-0.02, 0, 0.02]) {
      const throat = front(0.735, z);
      assert.ok(throat > 0.69 && throat < 0.72);
      assert.ok(Math.min(left, right, front(0.804, z), front(0.69, z)) - throat > 0.06);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test("El piloto de MotoGP mantiene los apoyos y desplaza el casco y la rodilla interior", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const { bodywork } = await import("../src/components/race3d/bodywork.js");
  const { grandPrixRider } = await import("../src/components/race3d/gpRider.js");
  for (const [detail, studio] of [[false, false], [true, false], [true, true]]) {
    const body = bodywork(detail);
    const start = grandPrixRider(body, { studio });
    const model = body.build();
    const { position, rig, uv } = model.attributes;
    assert.ok(start > 0 && start < position.count);
    assert.ok(position.array.every(Number.isFinite));
    assert.equal(uv.array.some(v => v >= 0), detail);
    for (const side of [-1, 1]) {
      let hand = 0, foot = 0, knee = 0;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i), z = side * position.getZ(i);
        const shift = rig.getX(i), inside = rig.getY(i);
        assert.equal(rig.getZ(i), 0);
        if (i >= start) {
          assert.ok(Math.abs(shift - .207) < 1e-6);
          assert.equal(inside, 0);
        }
        if (z <= 0) continue;
        if (x > .29 && x < .38 && y > .84 && y < .93 && z > .235) {
          assert.equal(Math.abs(shift) + Math.abs(inside), 0);
          hand++;
        }
        if (x > -.32 && x < -.20 && y > .36 && y < .42 && z > .18) {
          assert.equal(Math.abs(shift) + Math.abs(inside), 0);
          foot++;
        }
        if (y < .62 && x > -.04 && z > .23 && side * inside > .145) knee++;
      }
      assert.ok(hand && foot && knee);
    }
    if (!studio) {
      const bike = bikeGeometry(detail, "motogp");
      const mask = bike.getAttribute("headWeight");
      assert.equal(mask.array.indexOf(1), mask.count - (position.count - start));
      assert.equal(mask.array.lastIndexOf(0), mask.array.indexOf(1) - 1);
      bike.dispose();
    }
    model.dispose();
  }
  const sbk = bikeGeometry(true, "superbikes");
  assert.equal(sbk.hasAttribute("headWeight"), false);
  sbk.dispose();
});
