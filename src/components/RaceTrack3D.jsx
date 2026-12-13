import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { COLORS } from "../data/colors.js";
import { tx } from "../i18n/index.js";
import { addTrack, loadTrackTextures } from "./race3d/track.js";
import { addRiders } from "./race3d/riders.js";
import { addAdvertising } from "./race3d/advertising.js";
import { addWeather } from "./race3d/weather.js";
import { createDirector } from "./race3d/camera.js";

// El editor exporta gradas.json. Sin este archivo se mantiene la distribución automática.
const plans = import.meta.glob("../data/gradas.json", { eager: true, import: "default" });
const circuits = plans["../data/gradas.json"]?.circuits;

function disposeObjects(root, sharedMap = null) {
  const resources = new Set();
  root.traverse(object => {
    if (object.isInstancedMesh) resources.add(object);
    if (object.geometry) resources.add(object.geometry);
    if (object.material) {
      resources.add(object.material);
      for (const map of [object.material.map, object.material.lightMap, object.material.bumpMap]) {
        if (map && map !== sharedMap) resources.add(map);
      }
    }
  });
  for (const resource of resources) resource.dispose();
  root.clear();
}

/** Solo presentación. La simulación, el reloj del directo y el HUD viven en LiveRace. */
export function RaceTrack3D(props) {
  const { track, model, fill = false, header, category } = props;
  const host = useRef(null);
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });

  useEffect(() => {
    const node = host.current;
    const canvas = document.createElement("canvas");
    const options = { alpha: false, antialias: true, powerPreference: "high-performance" };
    let renderer;
    try {
      const context = canvas.getContext("webgl2", options);
      if (context) renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
    } catch { /* Algunos navegadores bloquean la aceleración gráfica. */ }
    if (!renderer) {
      latest.current.onUnavailable?.();
      return;
    }
    canvas.style.cssText = "display:block;width:100%;height:100%";
    node.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const textures = loadTrackTextures();
    const road = addTrack(scene, model, textures, circuits?.[track.id]);
    const weather = addWeather(scene, model, road);
    const direct = createDirector(model, track, camera, road.updatePit);
    const bikes = new THREE.Group();
    const signs = new THREE.Group();
    scene.add(bikes, signs);
    let roster = null, riders = null, ads = null;
    const size = { w: 0, h: 0 };
    const resize = () => {
      const { width, height } = node.getBoundingClientRect();
      size.w = width;
      size.h = height;
      if (width && height) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
      }
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(node);
    window.addEventListener("resize", resize);
    resize();

    let frame;
    function draw(now) {
      const current = latest.current;
      if (size.w && size.h) {
        // Una misma parrilla puede cambiar de orden, de estado y de líder en cada fotograma.
        if (!roster || roster.size !== current.rows.length || current.rows.some(r => !roster.has(r.id))) {
          ads?.cancel();
          disposeObjects(signs);
          ads = addAdvertising(signs, model, road, current.rows, category);
          riders?.cancel();
          disposeObjects(bikes, textures.shadeMap); // La vegetación sigue usando esta sombra.
          roster = new Set(current.rows.map(r => r.id));
          riders = addRiders(bikes, model, current.rows, textures.shadeMap, category);
        }
        const incidents = riders.incidents(current);
        const { pit, pose } = direct(current, size, now, incidents.get(current.focusId));
        road.updateStandView?.(camera.position, pose);
        ads?.update(pit, camera);
        weather.update(current, camera, size, pose, now);
        riders.render(current, camera, size, pit, now, incidents);
        renderer.render(scene, camera);
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    const onLost = () => {
      cancelAnimationFrame(frame);
      latest.current.onUnavailable?.();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", onLost);
      riders?.cancel();
      ads?.cancel();
      disposeObjects(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [model, track, category]);

  return (
    <div className={fill ? "absolute inset-0 overflow-hidden" : "relative w-full overflow-hidden"}
      style={fill ? { background: "#0C0F13" } : { borderRadius: 10, background: "#0C0F13", border: `1px solid ${COLORS.rule}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      {header}
      <div ref={host} role="img" aria-label={tx("Circuito en 3D")}
        className={fill ? "absolute inset-0" : "w-full"}
        style={fill ? undefined : { aspectRatio: `${track.viewBox[2]} / ${track.viewBox[3]}`, maxHeight: "56vh" }} />
      {fill && <div className="pointer-events-none absolute inset-x-0 top-0 h-24"
        style={{ background: "linear-gradient(#0b1019bd, transparent)" }} />}
    </div>
  );
}

export default RaceTrack3D;
