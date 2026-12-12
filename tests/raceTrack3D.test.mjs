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
    const bikes = addRiders(group, model, timeline.riders);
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
