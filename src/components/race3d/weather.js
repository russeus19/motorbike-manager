import * as THREE from "three";
import { pointAt } from "../../utils/trackModel.js";

// Gotas a distintas profundidades en el espacio de la cámara. Un solo
// buffer estático y un reloj compartido con la estela de los neumáticos.
function rainfall() {
  const count = 1300;
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.attributes.position);
  const seeds = new Float32Array(count * 3);
  let seed = 327;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  geometry.setAttribute("drop", new THREE.InstancedBufferAttribute(seeds, 3));
  const uniforms = {
    clock: { value: 0 }, strength: { value: 0 }, pixel: { value: new THREE.Vector2() }, follow: { value: 0 },
  };
  const rain = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      attribute vec3 drop;
      uniform float clock, strength, follow;
      uniform vec2 pixel;
      varying float opacity;
      varying vec2 coord;
      void main() {
        float nearDrop = drop.z * drop.z;
        float fall = clock * (0.72 + nearDrop * 1.53) + drop.y;
        vec2 p = vec2(fract(drop.x + fall * 0.091), 1.0 - fract(fall));
        float duration = (5.0 + nearDrop * 18.0) * (0.68 + follow * 0.32);
        float drift = 0.13 + (p.x - 0.5) * 0.28 * follow;
        vec2 size = vec2(position.x * (0.9 + nearDrop) - position.y * drift * duration, position.y * duration);
        gl_Position = vec4((p * 2.0 - 1.0) * 1.08 + size * pixel, 0., 1.);
        opacity = (0.13 + nearDrop * 0.35) * strength * (0.63 + 0.37 * follow);
        coord = position.xy * 2.0;
      }`,
    fragmentShader: `
      varying float opacity;
      varying vec2 coord;
      void main() {
        float alpha = (1. - abs(coord.x)) * (0.6 - 0.4 * coord.y);
        gl_FragColor = vec4(0.87, 0.95, 1., opacity * alpha);
      }`,
  }));
  rain.frustumCulled = false;
  rain.renderOrder = 1;
  return rain;
}

// Niebla atomizada con bordes irregulares. El mapa se genera una sola vez.
export function sprayMap() {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size - 31.5) / 32, y = (Math.floor(i / size) - 31.5) / 32;
    const edge = Math.max(0, 1 - x * x - y * y);
    const noise = Math.sin(17 * x + 3 * Math.cos(11 * y)) * Math.cos(16 * y - 5 * x);
    const opacity = edge ** 2 * (.69 + noise * .21 + .1 * Math.sin(i * 42.54));
    data[4*i] = data[4*i+1] = data[4*i+2] = 255;
    data[4*i+3] = Math.round(255 * opacity);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function addWeather(scene, model, road) {
  const rain = rainfall();
  const spray = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    color: 0xd3e0ee, map: sprayMap(), transparent: true, depthWrite: false,
  }), 640);
  spray.frustumCulled = false;
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(rain, spray);
  const puff = new THREE.Object3D();
  let time = 0, last, water, intensity;
  function update(props, camera, size, pose, now) {
    const dt = props.paused || last == null ? 0 : Math.min(.1, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    const blend = (from, to) => from == null || props.instantWeather || Math.abs(to - from) < .001 ? to : THREE.MathUtils.damp(from, to, 3, dt);
    water = blend(water, props.water ?? (props.isWet ? 1 : 0));
    intensity = blend(intensity, props.rain ?? (props.isWet ? 1 : 0));
    road.setWet(water, intensity, time);
    const haze = Math.max(water * .33, intensity);
    scene.fog.near = Math.max(90 - 64 * haze, pose.distance * 2);
    scene.fog.far = scene.fog.near + 480 - 304 * haze;
    const follow = 1 - THREE.MathUtils.smoothstep(pose.distance, 25, 100);
    rain.visible = intensity > .01;
    if (rain.visible) {
      const u = rain.material.uniforms;
      u.clock.value = time;
      u.strength.value = Math.sqrt(intensity);
      u.follow.value = follow;
      u.pixel.value.set(2 / size.w, 2 / size.h);
      rain.geometry.instanceCount = Math.ceil(Math.min(1300, size.w * size.h / 490) * (.3 + .7 * intensity));
    }
    spray.count = 0;
    spray.visible = water > .025 && follow > 0;
    if (!spray.visible) return;
    const count = size.w < 640 ? 10 : 16;
    spray.material.opacity = (.29 * 16 / count) * water ** .7 * follow;
    puff.quaternion.copy(camera.quaternion);
    const { n, speeds, metersPerUnit, lengthM } = model;
    for (const r of props.rows) {
      if (r.status !== "running" || r.pitBlend > 0 || spray.count + count > spray.instanceMatrix.count) continue;
      const dx = r.x * metersPerUnit - camera.position.x, dz = r.y * metersPerUnit - camera.position.z;
      if (dx * dx + dz * dz > 130 ** 2) continue;
      const f = r.trackProgress ?? r.progress;
      const speed = speeds[Math.floor((f % 1 + 1) % 1 * n)];
      const sizeM = Math.min(1, speed / 80) * (.42 + water * .58);
      for (let i = 0; i < count; i++) {
        const age = (time * 2.2 + i / count) % 1;
        const behind = .77 + age ** 1.48 * (2.9 + sizeM * 8.6);
        const width = (.39 + 2.55 * age) * (.56 + sizeM);
        const drift = (i % 2 ? -1 : 1) * width * (.2 + .08 * Math.sin(i * 7.43 + age * 4.1));
        const [x, z] = pointAt(model, f - behind / lengthM, (r.lateralM || 0) + drift);
        const ground = model.height?.(f - behind / lengthM) ?? 0;
        puff.position.set(x * metersPerUnit, ground + .17 + width * (.17 + .045 * Math.sin(9 * i)), z * metersPerUnit);
        const fade = 1 - THREE.MathUtils.smoothstep(age, .49, 1);
        puff.scale.set(width * fade, width * .64 * fade, 1);
        puff.updateMatrix();
        spray.setMatrixAt(spray.count++, puff.matrix);
      }
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { update, rain, spray };
}
