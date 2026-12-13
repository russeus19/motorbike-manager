import * as THREE from "three";
import { createBikes } from "./bikeModel.js";
import { COLORS } from "../../data/colors.js";
import { placeRider, riderAngle } from "../../utils/trackModel.js";

const numberFiles = new Set(__RIDER_NUMBER_FILES__);

function badge(rider) {
  const { info, id } = rider;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false }));
  const image = new Image();
  function draw(art) {
    ctx.clearRect(0, 0, 96, 96);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(4, 14, 88, 68, 18);
    else ctx.rect(4, 14, 88, 68);
    ctx.fillStyle = info.teamColor || "#888888";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
    if (art) ctx.drawImage(art, 8, 8, 80, 80);
    else {
      ctx.font = "italic 900 48px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#10151B";
      ctx.strokeText(info.number ?? "", 48, 50, 76);
      ctx.fillText(info.number ?? "", 48, 50, 76);
    }
    map.needsUpdate = true;
  }
  draw(null);
  const key = info.photoId ?? id;
  const own = numberFiles.has(`${key}.webp`) ? key : null;
  const common = Number.isInteger(info.number) && info.number >= 0 && info.number <= 99
    ? `/assets/numbers/std/${info.number}.webp` : null;
  image.onload = () => draw(image);
  image.onerror = () => {
    image.onerror = null;
    if (own != null && common) image.src = common;
  };
  if (own != null) image.src = `/assets/numbers/${own}.webp`;
  else if (common) image.src = common;
  return { sprite, cancel() { image.onload = image.onerror = null; } };
}

function ring(scene, color) {
  const geometry = new THREE.RingGeometry(0.88, 1, 36);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  }));
  mesh.renderOrder = 1;
  scene.add(mesh);
  return mesh;
}

function cornerAngle(model, i) {
  const [x, z] = model.normals[(i + model.n - 1) % model.n];
  const [u, v] = model.normals[(i + 1) % model.n];
  return THREE.MathUtils.clamp((x * v - z * u) * 2.3, -0.85, 0.85);
}

function lean(model, row) {
  if (row.status !== "running" || row.pitBlend) return 0;
  const progress = row.trackProgress ?? row.progress;
  const f = ((progress % 1 + 1) % 1) * model.n;
  const i = Math.floor(f);
  return THREE.MathUtils.lerp(cornerAngle(model, i), cornerAngle(model, i + 1), f - i);
}

const helmetPaint = [0xffc124, 0x15dfed, 0xf6f7fa, 0xff5427, 0xc3f334, 0xff4090, 0x48a4ff];

export function addRiders(scene, model, roster, shadeMap = null, category) {
  const [distant, close] = createBikes(roster, category);
  // Con radios de 33 y 31 cm ambas ruedas repiten su fase cada 31 vueltas traseras.
  const spinPeriod = 2 * Math.PI * (category === "motogp" ? 31 : 1);
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadeMap, color: 0x080e17, transparent: true, opacity: 0.84, depthWrite: false }), roster.length);
  const batches = [distant, close, shadow];
  for (const batch of batches) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    scene.add(batch);
  }
  const entries = new Map(roster.map((row, i) => {
    const sign = badge(row);
    scene.add(sign.sprite);
    const color = new THREE.Color(row.info.teamColor || "#888888");
    const helmet = new THREE.Color(helmetPaint[Math.abs(parseInt(row.info.number, 10) || i) % helmetPaint.length]);
    return [row.id, { ...sign, i, color, helmet }];
  }));
  const ordered = new Array(roster.length);
  const leader = ring(scene, COLORS.gold);
  const halos = [];
  const transform = new THREE.Object3D();
  const eye = new THREE.Vector3();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1.6);
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const crashed = new THREE.Color(0x535967);
  function render(props, camera, size, pit, now) {
    const { rows, leaderId, playerRiderIds = [], accent, focusId } = props;
    const px = 2 * Math.tan(camera.fov * Math.PI / 360) / size.h;
    const pulse = (now % 1600) / 1600;
    leader.visible = false;
    let active = 0;
    distant.count = close.count = 0;
    if (focusId != null) frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const row of rows) ordered[entries.get(row.id).i] = row;
    for (const raw of ordered) {
      const row = placeRider(model, raw, pit);
      const entry = entries.get(row.id);
      const { i, sprite, color, helmet } = entry;
      const x = row.x * model.metersPerUnit, z = row.y * model.metersPerUnit;
      const out = row.status === "crashed", player = playerRiderIds.includes(row.id);
      const yaw = -riderAngle(model, row) * Math.PI / 180;
      const distance = -eye.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse).z;
      const mpp = px * Math.max(0.1, distance);
      // Las coordenadas y el rumbo se leen siempre del mismo fotograma que en 2D.
      // Solo la geometría cercana recibe el detalle de frenos, aletas y equipación.
      // En la vuelta de enfriamiento progress permanece fijo, pero la moto sigue rodando.
      if (row.status === "finished" && entry.cooling) {
        entry.spin -= Math.hypot(x - entry.x, z - entry.z) / 0.33;
      } else {
        entry.spin = -row.progress * model.lengthM / 0.33;
      }
      entry.cooling = row.status === "finished";
      entry.x = x;
      entry.z = z;
      bounds.center.set(x, 0.68, z);
      if (focusId == null || (distance < 550 && frustum.intersectsSphere(bounds))) {
        const batch = focusId != null && distance > 0 && mpp < 0.035 ? close : distant;
        const slot = batch.count++;
        const tilt = lean(model, row);
        transform.position.set(x, out ? 0.29 : 0.03 + 0.1 * (1 - Math.cos(tilt)), z);
        transform.rotation.set(out ? 1.47 : tilt, yaw, 0, "YXZ");
        transform.scale.setScalar(1);
        transform.updateMatrix();
        batch.setMatrixAt(slot, transform.matrix);
        batch.setColorAt(slot, out ? crashed : color);
        const spin = entry.spin % spinPeriod;
        const attributes = batch.geometry.attributes;
        attributes.motion.setXYZ(slot, spin, tilt / 0.85, i);
        attributes.helmetColor.setXYZ(slot, helmet.r, helmet.g, helmet.b);
      }
      transform.position.set(x, 0.052, z);
      transform.rotation.set(0, yaw, 0, "YXZ");
      transform.scale.set(1.15, 1, 0.42);
      transform.updateMatrix();
      shadow.setMatrixAt(i, transform.matrix);

      // Mantener los dorsales legibles aunque la moto mida menos de un píxel.
      const near = mpp < 0.085;
      const width = (near ? 38 : size.w < 640 ? 17 : 26) * (player ? 1.12 : 1);
      sprite.visible = distance > 0 && (focusId == null || distance < 240 || player || row.id === leaderId);
      sprite.position.set(x, near ? 1.7 + width * mpp * 0.48 : 0.55, z);
      sprite.scale.setScalar(width * mpp);
      sprite.material.opacity = out ? 0.52 : row.status === "finished" ? 0.53 : 1;
      sprite.renderOrder = player ? 5 : row.id === leaderId ? 4 : out ? 2 : 3;

      const mark = (o, radius) => {
        o.visible = sprite.visible;
        o.material.depthTest = near;
        o.position.set(x, near ? 0.09 : 0.55, z);
        o.scale.setScalar(near ? radius * 2.45 : width * mpp * radius);
        if (near) o.rotation.set(-Math.PI / 2, 0, 0);
        else o.quaternion.copy(camera.quaternion);
      };
      if (row.id === leaderId) mark(leader, 0.55);
      if (player && !out) {
        const halo = halos[active] ?? (halos[active] = ring(scene, accent || COLORS.gold));
        halo.material.color.set(accent || COLORS.gold);
        halo.material.opacity = 0.95 - 0.8 * pulse;
        mark(halo, 0.63 + 0.31 * pulse);
        active++;
      }
    }
    for (let i = active; i < halos.length; i++) halos[i].visible = false;
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    for (const batch of [distant, close]) {
      batch.visible = batch.count > 0;
      if (!batch.visible) continue;
      batch.instanceColor.needsUpdate = true;
      batch.geometry.attributes.motion.needsUpdate = true;
      batch.geometry.attributes.helmetColor.needsUpdate = true;
    }
  }
  return { render, cancel() { for (const entry of entries.values()) entry.cancel(); } };
}
