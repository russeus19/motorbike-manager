import { prepareIncident, incidentAt } from "../src/components/race3d/incidents.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TRACKS } from "../src/data/circuitPaths/tracks.js";
import {
  buildRaceTimeline, buildTrackModel, pitLaneAtScale, placeRider, pointAt, raceStateAt, riderAngle, timeAtProgress,
} from "../src/utils/trackModel.js";
import { createDirector } from "../src/components/race3d/camera.js";
import { addTrack, TRACK_WIDTH } from "../src/components/race3d/track.js";
import { addWeather } from "../src/components/race3d/weather.js";
import { venuePlan, occupies } from "../src/components/race3d/grandstands.js";
import { raceSponsors } from "../src/components/race3d/advertising.js";
import { buildEntries } from "../src/utils/raceSimulation.js";
import { applyLiveAdjustments, buildLiveRaceSimulation } from "../src/utils/liveRace.js";
import { CATEGORY_DATA } from "../src/data/categories.js";
import { MOTOGP_TEAMS_DATA } from "../src/data/teamsMotoGP.js";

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
  assert.equal(asphalt.material.specular.getHex(), 0);
  road.setWet(true);
  assert.ok(asphalt.material.color.getHex() < dry);
  assert.ok(asphalt.material.shininess > shine);
  assert.ok(asphalt.material.specular.b > 0 && asphalt.material.specular.b < 0.035);
  assert.ok(asphalt.material.shininess <= 20);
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
  for (const detail of [false, true]) {
    const geometry = bikeGeometry(detail);
    const { position, rig, uv } = geometry.attributes;
    for (const attr of Object.values(geometry.attributes)) {
      assert.equal(attr.count, position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every(i => i < position.count));
    assert.ok(geometry.index.count / 3 <= (detail ? 20000 : 3000));
    assert.ok(uv.array.some((v,i) => i%2===0 && v>4 && v<9), "Dorsal del frontal");
    assert.ok(uv.array.some((v,i) => i%2===0 && v>9), "Patrocinadores laterales");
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
    assert.deepEqual(axles, [[-72, 33], [72, 31]]);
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

test("Todas las categorías usan la moto y los apoyos de MotoGP en ambos niveles de detalle", async t => {
  const { bikeGeometry, createBikes } = await import("../src/components/race3d/bikeModel.js");
  globalThis.document = { createElement: () => ({ getContext: () => ({
    strokeText() {}, fillText() {}, clearRect() {},
  }) }) };
  t.after(() => { delete globalThis.document; });
  const reference = [bikeGeometry(false), bikeGeometry(true)];
  for (const category of [...Object.keys(CATEGORY_DATA), undefined]) {
    const [far, near] = createBikes([{ info: { number: 27 } }], category);
    for (const [level, mesh] of [far, near].entries()) {
      const expected = reference[level], actual = mesh.geometry;
      assert.deepEqual(actual.index.array, expected.index.array, category);
      assert.deepEqual(actual.userData.parts, expected.userData.parts, category);
      for (const [name, attribute] of Object.entries(expected.attributes)) {
        assert.deepEqual(actual.getAttribute(name).array, attribute.array, category + " / " + name);
      }
      actual.dispose();
      mesh.dispose();
    }
    near.material.map.dispose();
    near.material.dispose();
  }
  for (const geometry of reference) geometry.dispose();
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
  roster[0].info.teamSponsors = ["Uno", "Dos"];
  roster[1].info.teamSponsors = ["Tres", null];
  roster[2].info.teamSponsors = ["Uno", "Dos"];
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
  assert.deepEqual(close.material.userData.sponsorSlots, [1,2,1]);
  assert.equal(geometry.attributes.riding.getZ(slot), 2, "La marca sigue al piloto al invertir el orden");
  assert.equal(close.geometry, geometry);
  // Cámara angular en móvil. Acercar y alejar al rival alrededor del umbral.
  const wide = new THREE.PerspectiveCamera(90, 2, .1, 600);
  wide.position.set(row.x * model.metersPerUnit, 1, row.y * model.metersPerUnit);
  props.focusId = roster[0].id;
  for (const [meters, detailed] of [[50,false],[31,true],[35,true],[40,false],[35,false]]) {
    wide.position.z = row.y * model.metersPerUnit + meters;
    wide.updateMatrixWorld();
    bikes.render(props, wide, {w:720,h:360}, null, 1000);
    const batch = detailed ? close : far;
    const {motion, riding} = batch.geometry.attributes;
    const index = Array.from({length:batch.count}, (_,i)=>motion.getZ(i)).indexOf(1);
    assert.ok(index >= 0, `Nivel de detalle a ${meters} m`);
    assert.equal(riding.getZ(index), 2, "La decoración se conserva en ambos niveles");
  }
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
    assert.ok(uv.array.some((v,i) => i%2===0 && v>=2 && v<=3), "Dorsal de la espalda");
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
      const bike = bikeGeometry(detail);
      const mask = bike.getAttribute("headWeight");
      assert.equal(mask.array.indexOf(1), mask.count - (position.count - start));
      assert.equal(mask.array.lastIndexOf(0), mask.array.indexOf(1) - 1);
      bike.dispose();
    }
    model.dispose();
  }
});

test("El piano queda en el interior y la grava en el exterior en ambos sentidos", () => {
  for (const dir of [-1, 1]) {
    const points = Array.from({ length: 120 }, (_, i) => {
      const a = dir * Math.PI * i / 60;
      return [90 * Math.cos(a), 90 * Math.sin(a)];
    });
    const model = buildTrackModel({ points, lengthKm: 2 * Math.PI * 0.09 });
    const scene = new THREE.Scene();
    addTrack(scene, model);
    const paint = scene.children.find(o => o.geometry?.type === "BufferGeometry" && o.material.vertexColors);
    const pos = paint.geometry.attributes.position;
    const radial = height => Array.from({ length: pos.count }, (_, i) => i)
      .filter(i => Math.abs(pos.getY(i) - height) < 1e-5)
      .map(i => Math.hypot(pos.getX(i), pos.getZ(i)));
    const kerbs = radial(0.075), gravel = radial(-0.05);
    assert.ok(kerbs.length && gravel.length);
    assert.ok(kerbs.every(r => r < 90 - TRACK_WIDTH / 2));
    assert.ok(gravel.every(r => r > 90 + TRACK_WIDTH / 2));
    scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
});

test("Al cambiar de líder se abre hueco antes del cruce y se conserva el lado durante el pase", () => {
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    const frames = [[0, .35], [0, 1.7], [1.57, 0]].map(gaps => ({
      order: gaps.map((gap, i) => ({ id: String(i), gap })).sort((a, b) => a.gap - b.gap),
    }));
    const timeline = buildRaceTimeline(model, frames, 2, 90);
    // Hallar el instante del adelantamiento sin consultar la posición de dibujo.
    let a = 95, b = 183;
    for (let i = 0; i < 32; i++) {
      const mid = (a + b) / 2;
      if (raceStateAt(model, timeline, mid).order[0].id === "0") a = mid;
      else b = mid;
    }
    const at = raceStateAt(model, timeline, a);
    let last = null;
    for (let step = -160; step <= 160; step++) {
      const t = a + step / 40;
      const { rows: [blue, red] } = raceStateAt(model, timeline, t);
      if (Math.abs(blue.progress - red.progress) * model.lengthM < 3) {
        assert.ok(red.lateralM - blue.lateralM >= 2, track.id);
        assert.ok(Math.hypot(red.x - blue.x, red.y - blue.y) * model.metersPerUnit > 1.8, track.id);
      }
      if (last) assert.ok(Math.abs(last.lateralM - red.lateralM) < .35, track.id);
      last = red;
    }
    assert.deepEqual(raceStateAt(model, timeline, a), at);
    assert.equal(raceStateAt(model, timeline, b).order[0].id, "1");
    assert.equal(timeline.endTime, 184.57);
  }
});

test("Parrilla, grupo compacto y paso por meta mantienen sitio sin alterar el cronometraje", () => {
  const model = buildTrackModel(TRACKS.thailand);
  const frames = Array.from({ length: 3 }, () => ({
    order: Array.from({ length: 22 }, (_, i) => ({ id: String(i), gap: Math.min(i * .35, 5) })),
  }));
  const timeline = buildRaceTimeline(model, frames, 2, 90);
  const initial = raceStateAt(model, timeline, 0);
  for (const row of initial.rows) assert.equal(row.lateralM, row.gridLateralM);
  for (const t of [3, 5, 7.8, 8, 8.1, 10, 30, 50, 93, 97.9, 98, 182.9, 183, 187.9, 188]) {
    const state = raceStateAt(model, timeline, t);
    for (const [i, r] of state.rows.entries()) {
      assert.ok(Math.abs(r.lateralM) <= TRACK_WIDTH / 2 - 1.5);
      if (r.status === "running") {
        assert.ok(Math.abs(timeAtProgress(model, r, 90, r.progress) - t) < 1e-7);
      }
      for (const other of state.rows.slice(0, i)) {
        const d = Math.hypot(r.x - other.x, r.y - other.y) * model.metersPerUnit;
        assert.ok(d > 1.5, `${t} s, ${r.id} y ${other.id} a ${d} m`);
      }
    }
  }
  assert.equal(timeline.endTime, 188);
});

test("El eje de la moto sigue la tangente de la curva y la cámara sigue anticipando el giro", () => {
  const model = buildTrackModel(TRACKS.jerez);
  const pivot = model.curvature.indexOf(Math.max(...model.curvature));
  const row = { status: "running", progress: pivot / model.n };
  const [nx, ny] = model.normals[pivot];
  const yaw = riderAngle(model, row) * Math.PI / 180;
  assert.ok(Math.abs(Math.cos(yaw) * nx + Math.sin(yaw) * ny) < .05);
  const from = pointAt(model, row.progress), to = pointAt(model, row.progress + .006);
  const camera = Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI;
  assert.ok(Math.abs(riderAngle(model, row, true) - camera) < 1e-8);
});

test("Al doblar a un piloto justo en meta la separación se calcula entre vueltas distintas", () => {
  const model = buildTrackModel(TRACKS.misano);
  const frames = Array.from({ length: 5 }, (_, lap) => ({
    order: [{ id: "A", gap: 0 }, { id: "B", gap: lap ? 90 : 0.4 }],
  }));
  const timeline = buildRaceTimeline(model, frames, 4, 90);
  const { rows: [a, b] } = raceStateAt(model, timeline, 183);
  assert.equal(a.progress - b.progress, 1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) * model.metersPerUnit > 2);
});

test("Las tribunas dejan libres el trazado y las escapatorias en los 27 circuitos", () => {
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    const sites = venuePlan(model);
    assert.ok(sites.filter(site => !site.main).length >= 4, track.id);
    for (const side of [-1, 1]) {
      assert.ok(sites.some(site => site.main && site.side !== side), track.id);
    }
    for (const site of sites) {
      assert.ok(model.pts.every(([x, z]) => !occupies(site, x * model.metersPerUnit,
        z * model.metersPerUnit, site.main ? 18 : 33)), track.id);
    }
  }
});

test("El directo conserva los contratos de la parrilla al recalcular la estrategia", () => {
  const team = { ...MOTOGP_TEAMS_DATA[0], sponsors: { main: { name: "Nueva marca" }, secondary: { name: "Lenovo" } } };
  const entries = buildEntries([team]).map((r, i) => ({ ...r, position: i + 1, gapSeconds: i }));
  assert.ok(entries.length);
  const { frames } = buildLiveRaceSimulation(entries, 3);
  assert.deepEqual(frames[0].order[0].teamSponsors, ["Nueva marca", "Lenovo"]);
  assert.ok(!("teamSponsors" in frames[1].order[0]));
  assert.equal(frames[0].order[0].teamLogoId, team.logoId);
  assert.ok(!("teamLogoId" in frames[1].order[0]));
  const adjusted = applyLiveAdjustments(frames, 3, [], {});
  const model = buildTrackModel(TRACKS.jerez);
  const timeline = buildRaceTimeline(model, adjusted, 3, 90);
  const { rows } = raceStateAt(model, timeline, 120);
  assert.equal(rows[0].info.teamLogoId, team.logoId);
  assert.deepEqual(raceSponsors([...rows, ...rows], "motogp"), ["Nueva marca", "Lenovo"]);
  const info = { teamName: "Ducati Lenovo Team" };
  assert.deepEqual(raceSponsors([{ info }], "motogp"), ["Lenovo", "NetApp"]);
  assert.deepEqual(raceSponsors([{ info: { ...info, teamSponsors: [] } }], "motogp"), []);
  assert.deepEqual(raceSponsors([{ info }], "superbikes"), []);
});

test("La lluvia se pausa, deja estela al secarse y respeta boxes, caídas y el plano general", () => {
  const model = buildTrackModel(TRACKS.jerez);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const road = addTrack(scene, model);
  const { update, rain, spray } = addWeather(scene, model, road);
  const { rows } = raceStateAt(model, timelineFor(model), 45);
  const r = rows[0];
  camera.position.set(r.x * model.metersPerUnit, 4, r.y * model.metersPerUnit);
  const props = { rows: [r, { ...r, status: "grid" }, { ...r, status: "crashed" }, { ...r, pitBlend: 1 }],
    rain: 1, water: 1 };
  const follow = { distance: 10 };
  update(props, camera, mobile, follow, 0);
  update(props, camera, mobile, follow, 50);
  assert.ok(rain.visible && spray.visible);
  assert.ok(rain.geometry.instanceCount < 700);
  assert.equal(spray.count, 10);
  const time = rain.material.uniforms.clock.value;
  const frozen = spray.instanceMatrix.array.slice();
  assert.ok(frozen.every(Number.isFinite));
  update({ ...props, paused: true }, camera, mobile, follow, 3000);
  assert.equal(rain.material.uniforms.clock.value, time);
  assert.deepEqual(spray.instanceMatrix.array, frozen);
  const wet = { ...props, water: .45, rain: 0 };
  for (let t = 3100; t <= 6000; t += 100) update(wet, camera, mobile, follow, t);
  assert.ok(!rain.visible && spray.visible && spray.count > 0);
  update(wet, camera, mobile, { distance: 1900 }, 6100);
  assert.ok(!spray.visible);
  for (let t = 6200; t <= 9000; t += 100) update({ rows, isWet: false }, camera, mobile, follow, t);
  assert.ok(!spray.visible && !rain.visible);
  assert.equal(scene.fog.near, 90);
});

test("El abandono respeta el instante y la trazada, incluida la última vuelta", () => {
  const model = buildTrackModel(TRACKS.jerez);
  for (const cause of ["crash", "mechanical", "electrical"]) {
    const entries = [
      { id: "1", number: 31, position: 1, gapSeconds: 0 },
      { id: "2", number: 23, crashed: true, laps: 3, dnfCause: cause },
    ];
    const { frames } = buildLiveRaceSimulation(entries, 3);
    const adjusted = applyLiveAdjustments(frames, 3, ["2"], { "2": { crashLap: 3, cause } });
    const race = buildRaceTimeline(model, adjusted, 3, 90);
    const { crash } = race.riders[1];
    assert.equal(crash.cause, cause);
    assert.equal(crash.lap, 3);
    const before = raceStateAt(model, race, crash.time - .00001).rows[1];
    const out = raceStateAt(model, race, crash.time).rows[1];
    assert.equal(before.status, "running");
    assert.equal(out.status, "crashed");
    assert.equal(out.secondsOut, 0);
    const site = prepareIncident(model, out, 0);
    const { bike } = incidentAt(model, site, 0, .6);
    assert.ok(Math.hypot(bike.x - before.x * model.metersPerUnit, bike.z - before.y * model.metersPerUnit) < .001);
    assert.equal(site.failure, cause !== "crash");
    if (site.failure) {
      const stop = incidentAt(model, site, 5, .6);
      assert.equal(stop.bike, stop.body);
      assert.equal(stop.bike.roll, 0);
    }
    assert.deepEqual(raceStateAt(model, race, crash.time).rows[1], out);
  }
});

test("Las dos caídas tienen recorridos distintos y finitos en las frenadas de cada circuito", () => {
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    for (const i of model.brakeSpots) for (const seed of [.05, .73]) {
      const frac = i / model.n, [x, y] = pointAt(model, frac);
      const origin = { x, y, lateralM: 0, trackProgress: frac };
      const row = { crash: { frac, origin, seed }, progress: frac };
      const dry = prepareIncident(model, row, 0), wet = prepareIncident(model, row, 1);
      assert.equal(dry.high, seed === .05);
      assert.ok(wet.bikePath.length >= dry.bikePath.length - .001, track.id);
      for (const site of [dry, wet]) {
        const first = incidentAt(model, site, .68, .68);
        assert.equal(first.body.flight > 0, site.high);
        assert.deepEqual(first, incidentAt(model, site, .68, .68));
        const last = incidentAt(model, site, site.duration + 1, .68);
        assert.ok(Math.hypot(last.bike.x - last.body.x, last.bike.z - last.body.z) > 2.45, track.id);
        for (const part of [last.bike, last.body]) {
          assert.ok(Number.isFinite(part.x + part.z + part.roll + part.yaw));
          assert.notEqual(part.ground, "wall");
        }
        assert.equal(last.bike.x, incidentAt(model, site, 60, .68).bike.x);
      }
    }
  }
});

test("La cámara de caída mantiene las dos piezas a la vista y respeta las pausas", async t => {
  globalThis.__RIDER_NUMBER_FILES__ = [];
  globalThis.Image = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({
    clearRect() {}, beginPath() {}, roundRect() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
  }) }) };
  t.after(() => {
    delete globalThis.__RIDER_NUMBER_FILES__;
    delete globalThis.Image;
    delete globalThis.document;
  });
  const { addRiders } = await import("../src/components/race3d/riders.js");
  const track = TRACKS.jerez, model = buildTrackModel(track);
  for (const [id, category, size] of [["2", "motogp", desktop], ["10", "superbikes", mobile]]) {
    const frames = [0, 1, 2].map(lap => ({ order: lap < 2 ? [{ id, gap: 0, number: 23, teamSponsors: ["Uno","Dos"] }] : [] }));
    const race = buildRaceTimeline(model, frames, 2, 90);
    const { time } = race.riders[0].crash;
    const scene = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    const direct = createDirector(model, track, camera, () => {});
    const riders = addRiders(scene, model, race.riders, null, category);
    function show(age, clock) {
      const { rows } = raceStateAt(model, race, time + age * 15);
      const props = { rows, fill: true, focusId: id, raceRate: 15, insets: size.insets };
      const incidents = riders.incidents(props);
      const { pit } = direct(props, size, clock, incidents.get(id));
      riders.render(props, camera, size, pit, clock, incidents);
    }
    show(.05, 0);
    const bike = scene.getObjectByName("Moto en caída"), body = scene.getObjectByName("Piloto en caída");
    const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
    assert.ok(bike && body && bike.geometry !== body.geometry);
    for (const age of [.12, .38, .69, 1.18, 1.73, 2.4, 3.2]) {
      show(age, age * 1000);
      assert.equal(scene.getObjectByName("Piloto en caída"), body);
      for (const mesh of [bike, body]) {
        assert.equal(mesh.geometry.attributes.riding.getZ(0), 1, "Ambas piezas conservan la misma escudería");
        mesh.getMatrixAt(0, matrix);
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 13) {
          p.fromBufferAttribute(pos, i).applyMatrix4(matrix);
          assert.ok(p.y >= -.05, category);
          p.project(camera);
          const x = (1 + p.x) * size.w / 2, y = (1 - p.y) * size.h / 2;
          const ins = size.insets;
          assert.ok(x > ins.left && x < size.w - ins.right && y > ins.top && y < size.h - ins.bottom,
            category + " " + age + " " + x + " " + y);
        }
      }
      const pose = body.geometry.attributes.position.array.slice();
      show(age, 30000);
      assert.deepEqual(body.geometry.attributes.position.array, pose);
    }
    show(.39, 32000);
    assert.ok(scene.getObjectByName("Banderas amarillas").count > 0);
    show(7, 33000);
    assert.equal(scene.getObjectByName("Banderas amarillas").visible, false);
    riders.cancel();
  }
});

test("El mono usa ocho piezas y las frenadas articulan al piloto sin desplazar manillares ni ruedas", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  for (const detail of [true,false]) {
    const mesh = bikeGeometry(detail);
    const { position, brakeDelta, uv } = mesh.attributes;
    const { parts } = mesh.userData;
    const tiles = new Set();
    for (let i=0;i<position.count;i++) {
      if (i<parts[0].start) {
        assert.equal(brakeDelta.getX(i)**2+brakeDelta.getY(i)**2+brakeDelta.getZ(i)**2,0);
        assert.ok(uv.getX(i)>=-1);
      }
      if (uv.getX(i)<-1.5) {
        const u = -2-uv.getX(i), v = uv.getY(i);
        assert.ok(u>0 && u<1 && v>0 && v<1);
        tiles.add(Math.floor(2*u) + Math.floor(4*v)*2);
      }
    }
    assert.equal(tiles.size,8);
    parts.forEach(({name,start,side},j) => {
      const end = parts[j+1]?.start ?? position.count;
      let contacts = 0;
      for (let i=start;i<end;i++) {
        const dx = brakeDelta.getX(i), dy = brakeDelta.getY(i);
        if (name==="forearm" && position.getX(i)>.27) {
          contacts++;
          assert.equal(Math.hypot(dx,dy,brakeDelta.getZ(i)),0);
        }
        if (name==="helmet") assert.ok(dy>.18 && dx<-.09);
        if (name==="boot") {
          assert.ok(Math.sign(brakeDelta.getW(i))===side && side*brakeDelta.getZ(i)>.2);
          assert.ok(dx>.17 && dy<0);
        }
        assert.ok(position.getY(i)+dy>0,"Sin atravesar el suelo en frenada");
      }
      if (name==="forearm") assert.ok(contacts>0);
    });
    mesh.dispose();
  }
});

test("El gesto de frenada es continuo al pasar por meta y recoge el pie antes del ápice", async () => {
  const { ridingProfile } = await import("../src/components/race3d/ridingPose.js");
  let left = false, right = false;
  for (const track of Object.values(TRACKS)) {
    const model = buildTrackModel(track);
    const sample = ridingProfile(model);
    const pose = (trackProgress,tilt=0) =>
      sample({status:"running",trackProgress},tilt,new THREE.Vector3());
    assert.ok(pose(-1e-8).distanceTo(pose(1e-8))<.0001);
    assert.deepEqual(pose(.375),pose(1.375));
    assert.deepEqual(pose(-.625),pose(.375));
    for (let i=0;i<model.n;i++) {
      const p = i/model.n;
      const {x,y} = pose(p);
      assert.ok(x>=0 && x<=1 && Math.abs(y)<=1);
      assert.ok(pose(p,.55).y===0 && pose(p,-.55).y===0);
      if (y<-.5) left = true;
      if (y>.5) right = true;
      assert.ok(pose(p).distanceTo(pose(p+1/model.n))<.8,"Sin saltos bruscos al cambiar de tramo");
    }
    for (const row of [{status:"grid"},{status:"finished"},{status:"crashed"},{status:"running",pitBlend:.8}]) {
      assert.equal(sample(row,0,new THREE.Vector3()).y,0);
    }
  }
  assert.ok(left && right);
});

test("El casco se recoge detrás de la cúpula y el cambio de detalle conserva el perfil del piloto", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const profiles = [false,true].map(detail=>{
    const mesh = bikeGeometry(detail);
    const {position,brakeDelta} = mesh.attributes;
    const {parts} = mesh.userData;
    const point = new THREE.Vector3(), delta = new THREE.Vector3();
    const boxes = parts.map(({start,name},idx)=>{
      const box = new THREE.Box3();
      const last = parts[idx+1]?.start ?? position.count;
      for(let i=start;i<last;i++) box.expandByPoint(point.fromBufferAttribute(position,i));
      if(name==="helmet") {
        assert.ok(box.min.y>.94 && box.min.y<.99,"Mentonera sobre el depósito");
        assert.ok(box.max.x<.4 && box.max.x>.35,"Visera detrás de la cúpula");
        assert.ok(box.max.y>1.28 && box.max.y<1.33,"Altura de la calota");
        for(let i=start;i<last;i++) {
          point.fromBufferAttribute(position,i).add(delta.fromBufferAttribute(brakeDelta,i));
          assert.ok(point.y>1.17,"La cabeza se levanta con el tronco al frenar");
        }
      }
      return box;
    });
    const first = parts[0].start;
    for(let i=0;i<mesh.index.count;i+=3) {
      const [a,b,c] = mesh.index.array.subarray(i,i+3);
      if (a<first) continue;
      assert.ok(b>=first && c>=first,"Malla del piloto separable en las caídas");
    }
    mesh.dispose();
    return boxes;
  });
  profiles[0].forEach((box,i)=>{
    const a=box.getCenter(new THREE.Vector3()),b=profiles[1][i].getCenter(new THREE.Vector3());
    assert.ok(a.distanceTo(b)<.03,"El centro de cada pieza cambia menos de 3 cm");
  });
});

test("La joroba comparte la malla del mono y forma una sola cresta detrás de la nuca", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const mesh = bikeGeometry(true);
  const { position, uv } = mesh.attributes;
  const [torso, next] = mesh.userData.parts;
  const adjacent = new Map(), profile = [];
  for (let i=torso.start; i<next.start; i++) {
    // Primera fila de la textura de cuero, sin el dorsal ni el cuello.
    if (uv.getX(i)>=-1.5 || uv.getY(i)>=.25) continue;
    adjacent.set(i, []);
    if (Math.abs(uv.getX(i)+2.5)<1e-5 && position.getX(i)<.1) {
      profile.push(position.getY(i));
    }
  }
  for (let i=0; i<mesh.index.count; i+=3) {
    const [a,b,c] = mesh.index.array.subarray(i,i+3);
    if (!adjacent.has(a)) continue;
    adjacent.get(a).push(b,c);
    adjacent.get(b).push(c,a);
    adjacent.get(c).push(a,b);
  }
  const connected = new Set([adjacent.keys().next().value]);
  for (const i of connected) for (const j of adjacent.get(i)) connected.add(j);
  assert.equal(connected.size,adjacent.size,"La joroba no puede ser una pieza flotante");
  const height = Math.max(...profile), peak = profile.indexOf(height);
  assert.ok(height>1.215 && height<1.245 && peak>0 && peak<profile.length-1);
  for (let i=1; i<profile.length; i++) {
    assert.ok(i<=peak ? profile[i]>=profile[i-1] : profile[i]<=profile[i-1],
      "La espalda sube desde la cintura y desciende hacia el cuello sin escalones");
  }
  mesh.dispose();
});

test("Un contrato secundario sin principal conserva su espacio sin reactivar contratos antiguos", async () => {
  const { teamSponsorNames } = await import("../src/components/race3d/sponsorArt.js");
  const team = { ...MOTOGP_TEAMS_DATA[0], sponsors: { main:null, secondary:{ name:"Marca local" } } };
  const entries = buildEntries([team]).map((r, i) => ({ ...r, position:i+1, gapSeconds:i }));
  const { frames } = buildLiveRaceSimulation(entries, 3);
  assert.deepEqual(frames[0].order[0].teamSponsors, [null, "Marca local"]);
  assert.deepEqual(teamSponsorNames(frames[0].order[0], "motogp"), [null, "Marca local"]);
  const info = { teamName:"Aprilia Racing" };
  assert.deepEqual(teamSponsorNames(info,"motogp"), [null,"Sterilgarda"]);
  assert.deepEqual(teamSponsorNames({...info,teamSponsors:["Sterilgarda"]},"motogp"), [null,"Sterilgarda"]);
  assert.deepEqual(teamSponsorNames({...info,teamSponsors:[]},"motogp"), [null,null]);
  assert.deepEqual(teamSponsorNames({...info,teamSponsors:["Sterilgarda",null]},"motogp"), ["Sterilgarda",null]);
  assert.deepEqual(teamSponsorNames({teamName:"Trackhouse MotoGP Team"},"motogp"), ["Superfile",null]);
});

test("Las letras se leen en ambos costados y el patrocinador secundario queda debajo", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const mesh = bikeGeometry(true);
  const { position, finish } = mesh.attributes;
  const { parts } = mesh.userData;
  // Medir el centro de cada logo sobre sus triángulos, interpolando en UV.
  function at(start, end, side, u, v) {
    const lower = start===0 && v>.65;
    const coordsAt = i => lower
      ? new THREE.Vector3(mesh.attributes.uv.getX(i)-12, mesh.attributes.uv.getY(i), 0)
      : new THREE.Vector3(finish.getZ(i), finish.getW(i), 0);
    const point = i => new THREE.Vector3().fromBufferAttribute(position,i);
    for (let k=0; k<mesh.index.count; k+=3) {
      const [a,b,c] = mesh.index.array.subarray(k,k+3);
      if (a<start || a>=end || (side && side*position.getZ(a)<=0)) continue;
      const triangle = new THREE.Triangle(coordsAt(a), coordsAt(b), coordsAt(c));
      const coords = new THREE.Vector3(u,v,0);
      if (!triangle.containsPoint(coords)) continue;
      const f = triangle.getBarycoord(coords, new THREE.Vector3());
      return point(a).multiplyScalar(f.x).addScaledVector(point(b),f.y).addScaledVector(point(c),f.z);
    }
    assert.fail("Zona de impresión incompleta");
  }
  const panels = [[0,parts[0].start,1], [0,parts[0].start,-1], [parts[0].start,parts[1].start,0]];
  parts.forEach(({name,start,side}, i) => {
    if (name==="thigh") panels.push([start,parts[i+1].start,side]);
  });
  assert.equal(panels.length,5);
  for (const [start,end,side] of panels) {
    const center = (u,v) => at(start,end,side,u,v);
    const left = center(.2,.34), right = center(.8,.34);
    assert.ok(side ? side*(right.x-left.x)>0 : right.z>left.z);
    const spacing = center(.5,.34).y-center(.5,.81).y;
    assert.ok(spacing>0);
    if (start===0) {
      // Comprobar el sentido real del dibujo con la moto mirando a +X.
      // Desde la otra cámara la lectura se invierte, el extremo alto no.
      const width = (u,v) => {
        const rear = center(side>0 ? u : 1-u, v);
        const nose = center(side>0 ? 1-u : u, v);
        assert.ok(rear.x<nose.x && rear.y>nose.y+.035, "Sube hacia el colín");
        return nose.x-rear.x;
      };
      const main = width(.06,.34), second = width(.22,.81);
      assert.ok(main>.35, "El principal cubre el panel superior");
      assert.ok(second>.31, "El secundario cruza la quilla");
      assert.ok(main>second, "El principal sigue siendo mayor");
      assert.ok(spacing>.18, "Las marcas ocupan zonas separadas del carenado");
    }
  }
  mesh.dispose();
});

test("Sin fichero de imagen se escribe el nombre y se respeta la jerarquía del contrato", async t => {
  const { sponsorSheet } = await import("../src/components/race3d/sponsorSheet.js");
  const calls = [];
  const ctx = { clearRect() {}, fillText(name,x,y,width) { calls.push({name,x,y,width}); } };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const row = (...teamSponsors) => ({info:{ teamSponsors, teamColor:"#e83e09" }});
  const sheet = sponsorSheet([row("Marca A","Marca B"), row(null,"Marca C"), row(), row("Marca A","Marca B")], "motogp");
  assert.deepEqual(sheet.slots, [1,2,0,1]);
  assert.deepEqual(calls.map(c=>c.name), ["Marca A","Marca B","Marca C"]);
  const [main,secondary,only] = calls;
  assert.ok(main.width>secondary.width && main.y<secondary.y);
  assert.equal(secondary.width, only.width);
  assert.equal(secondary.y, only.y);
  assert.equal(sponsorSheet([row()],"motogp").map, undefined);
  sheet.map.dispose();
});

test("El dorsal se imprime sobre el testero y el colín queda libre", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const mesh = bikeGeometry(true);
  const { uv, position, finish } = mesh.attributes;
  const front = new THREE.Box3();
  const first = mesh.userData.parts[0].start;
  for (let i=0; i<first; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (position.getX(i)<-.48) assert.equal(u,-1,"Colín sin placa");
    if (u<0 || u>9) continue;
    assert.ok(u>4 && position.getX(i)>.39,"Solo se proyecta en el morro");
    assert.equal(finish.getY(i),1,"La superficie bajo la tinta recibe la pintura del equipo");
    if (u<6 || u>7 || v<0 || v>1) continue;
    const point = new THREE.Vector3().fromBufferAttribute(position,i);
    assert.ok(Math.abs((u-6.5)*.319+point.z)<1e-5,"Legible de frente");
    front.expandByPoint(point);
  }
  const size = front.getSize(new THREE.Vector3());
  assert.ok(size.z>.21 && Math.hypot(size.x,size.y)>.07,"El dorsal abarca el ancho y la pendiente disponibles");
  mesh.dispose();
});

test("El morro comparte la imagen del dorsal, sin rectángulo de fondo ni descargas duplicadas", async t => {
  const images = [], canvases = [];
  globalThis.Image = class { constructor() { images.push(this); } };
  globalThis.__RIDER_NUMBER_FILES__ = [];
  globalThis.document = { createElement: () => {
    const calls = [];
    const ctx = {
      clearRect(...args) { calls.push(["clear",...args]); },
      fillRect(...args) { calls.push(["paint",...args]); },
      drawImage(...args) { calls.push(["image",...args]); },
      getImageData(x,y,w,h) { return { data:new Uint8ClampedArray(w*h*4).fill(255) }; },
      beginPath() {}, roundRect() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
    };
    const canvas = { getContext:()=>ctx, calls };
    canvases.push(canvas);
    return canvas;
  } };
  t.after(() => {
    delete globalThis.Image;
    delete globalThis.document;
    delete globalThis.__RIDER_NUMBER_FILES__;
  });
  const { addRiders } = await import("../src/components/race3d/riders.js");
  const scene = new THREE.Group();
  const riders = addRiders(scene,buildTrackModel(TRACKS.thailand),
    [{ id:"prueba", info:{ number:27, teamColor:"#c00000" } }],null,"motogp");
  const texture = scene.getObjectByName("Detalle").material.map;
  const { calls, height } = texture.image;
  const original = texture.version;
  assert.equal(images.length,1);
  assert.equal(images[0].src,"/assets/numbers/std/27.webp");
  Object.assign(images[0],{width:256,height:128}).onload();
  const [clear, draw] = calls.slice(-2);
  assert.equal(clear[0],"clear");
  assert.equal(clear[2]+clear[4],height);
  assert.equal(draw[0],"image");
  assert.equal(draw[1],images[0]);
  assert.equal(draw.at(-2)/draw.at(-1),2);
  assert.ok(calls.filter(c=>c[0]==="paint").every(c=>c[2]+c[4]<=clear[2]));
  assert.ok(texture.version>original);
  assert.equal(canvases.filter(c=>c.calls.some(op=>op[0]==="image" && op[1]===images[0])).length,3);
  riders.cancel();
});

test("Los dos conductos de MotoGP comparten la proyección del carenado sin aplanar las salidas", async () => {
  const { bikeGeometry } = await import("../src/components/race3d/bikeModel.js");
  const mesh = bikeGeometry(true);
  const { position, finish, uv } = mesh.attributes;
  for (const side of [-1,1]) {
    const upper = [], lower = [];
    for (let i=0;i<mesh.userData.parts[0].start;i++) {
      if (position.getZ(i)*side<=0 || finish.getY(i)>=0) continue;
      assert.ok(uv.getX(i)>9, "El interior lleva las dos proyecciones");
      if (position.getY(i)>.45) upper.push(i);
      if (position.getY(i)<.35) lower.push(i);
    }
    for (const [channel, isMain] of [[upper,true],[lower,false]]) {
      const covered = channel.filter(i=>isMain
        ? Math.abs(finish.getZ(i)-.5)<.44 && Math.abs(finish.getW(i)-.34)<.26
        : Math.abs(uv.getX(i)-12.5)<.27 && Math.abs(uv.getY(i)-.81)<.13);
      assert.ok(covered.length>=3, "La tinta llega al fondo del conducto");
      // La proyección del carenado debe continuar desde el borde hasta el fondo.
      for (const i of covered) {
        const x=position.getX(i), y=position.getY(i);
        const angle=(isMain ? 13 : 11)*Math.PI/180;
        const u=isMain ? finish.getZ(i) : uv.getX(i)-12;
        const projected=(x-(isMain ? .215 : .16))*Math.cos(angle)-(y-(isMain ? .506 : .255))*Math.sin(angle);
        assert.ok(Math.abs((u-.5)*(isMain ? .422 : .58)-side*projected)<1e-6);
      }
    }
  }
  mesh.dispose();
});
