import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TRACKS } from "../src/data/circuitPaths/tracks.js";
import { buildTrackModel } from "../src/utils/trackModel.js";
import { addStands, venuePlan, occupies } from "../src/components/race3d/grandstands.js";
import {
  STAND_TYPES, bannerPanels, buildStand, frontage, readStands, standSettings,
} from "../src/components/race3d/standModel.js";

const model = buildTrackModel(TRACKS.thailand);
const line = { x: 100, z: 50, nx: 0, nz: 1, width: 56 };
const normals = Array.from({ length: 81 }, (_, i) =>
  [Math.cos(Math.PI * i / 80), Math.sin(Math.PI * i / 80)]);
const arc = { front: normals.map(v => v.map(x => x * 80)), outward: normals, depthM: 12 };
const record = (...stands) => ({ lengthM: model.lengthM, stands });

test("Las ocho estructuras se construyen rectas y curvas con vértices e índices válidos", () => {
  const structures = new Set();
  const pool = new Map();
  for (const type of Object.keys(STAND_TYPES)) {
    for (const path of [line, arc]) {
      const group = buildStand({ ...path, type }, pool);
      const { geometry, material } = group.children[0];
      assert.equal(material, pool.get("body"));
      assert.ok(geometry.attributes.position.count > 30);
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
      assert.ok(geometry.index.array.every(i => i < geometry.attributes.position.count));
      if (path === line) structures.add(geometry.index.count);
      geometry.dispose();
    }
  }
  assert.equal(structures.size, 8);
});

test("Una horquilla conserva la longitud del arco, la profundidad y la orientación del público", () => {
  const [s] = readStands(record(arc), model);
  const p = s.profile;
  assert.ok(Math.abs(p.width - 80 * Math.PI) < .02);
  for (let i = 0; i <= 80; i++) {
    const [x, y, z] = p.at(p.width * i / 80, 5, 16);
    assert.ok(Math.abs(Math.hypot(x, z) - 92) < .0001);
    assert.equal(y, 5);
    assert.ok(occupies(s, x, z, 1));
  }
  assert.ok(!occupies(s, 0, 0, 5));
  assert.ok(!occupies(s, 1000, 1000, 5));
  const inside = frontage({ ...arc, outward: normals.map(v => v.map(x => -x)) });
  assert.ok(Math.abs(inside.at(inside.width / 2, 0, 16)[2] - 68) < .0001);
});

test("Los carteles cubren todo el frente y mantienen la lectura al invertir el dibujo", () => {
  for (const site of [line, { a: [128, 50], b: [72, 50], nx: 0, nz: 1 }, arc]) {
    const profile = frontage(site);
    let last, length = 0;
    bannerPanels(profile, (a, b, height) => {
      if (last) assert.deepEqual(a, last);
      if (site !== arc) assert.ok(a[0] > b[0]);
      length += Math.hypot(b[0] - a[0], b[2] - a[2]);
      assert.equal(height, 1.23);
      last = b;
    });
    assert.ok(Math.abs(length / profile.width - 1) < .01);
  }
});

test("Los formatos antiguos conservan cubierta y principal. Los ajustes se validan", () => {
  const sites = readStands(record(line, { ...line, roof: true }, { ...line, main: true }), model);
  assert.deepEqual(sites.map(s => s.type), ["abierta", "cubierta", "principal"]);
  const v = standSettings({ type: "principal", rows: 80, height: -30, occupancy: 0, ads: false, color: "#ab1023" });
  assert.equal(v.rows, 28);
  assert.equal(v.height, 7);
  assert.equal(v.occupancy, 0);
  assert.equal(v.ads, false);
  assert.equal(v.color, "#ab1023");
  assert.equal(standSettings({ type: "hospitality", rows: 28 }).rows, 8);
  assert.equal(standSettings({ type: "__proto__" }).type, "abierta");
  assert.equal(standSettings({ type: "talud", color: "red" }).color, STAND_TYPES.talud.color);
});

test("Un plano sustituye solo las gradas del circuito indicado y persiste al cambiar de cámara", () => {
  const sites = venuePlan(model, record({ ...arc, type: "tubular", name: "Curva 1" }));
  assert.equal(sites.length, 1);
  assert.equal(sites[0].name, "Curva 1");
  const scene = new THREE.Scene();
  const { updatePit } = addStands(scene, sites, model.metersPerUnit);
  for (const lane of [null, { side: 1, points: [[0, 80 / model.metersPerUnit]] }]) {
    updatePit(lane);
    assert.equal(sites[0].visible, true);
    assert.equal(scene.children[0].visible, true);
  }
  for (const data of [undefined, record(), record({ ...line, nx: NaN }), record({ ...arc, outward: [] }),
    { ...record(line), lengthM: 1000 }]) {
    const defaults = venuePlan(model, data);
    assert.ok(defaults.length > 1);
    assert.ok(defaults.every(v => !v.manual && v.profile));
  }
});

test("Una tribuna que tapa la cámara deja paso al piloto y reaparece al salir de boxes", () => {
  const sites = venuePlan(model, record({ ...line, type: "hospitality" }, { ...line, z: 15, type: "principal" }));
  const scene = new THREE.Scene();
  const { updatePit, updateView } = addStands(scene, sites, model.metersPerUnit);
  const position = sites[0].profile.at(18, 0, 0);
  const lane = { side: -1, points: [[100 / model.metersPerUnit, 51 / model.metersPerUnit]] };
  updatePit(lane);
  function check(eye, target, visible) {
    updateView(eye, target);
    assert.deepEqual(scene.children.map(o => o.visible), [visible, true]);
    assert.deepEqual(sites.map(s => s.visible), [visible, true]);
    assert.deepEqual(sites[0].profile.at(18, 0, 0), position);
  }
  check({ x: 90, y: 4, z: 51 }, { x: 100, z: 51 }, false);
  check({ x: 90, y: 800, z: 51 }, { x: 100, z: 51 }, true);
  check({ x: 100, y: 4, z: 43 }, { x: 100, z: 70 }, false);
  check({ x: 90, y: 4, z: 42 }, { x: 100, z: 42 }, true);
});
