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
    if (object.shadow?.dispose) resources.add(object.shadow);
    if (object.geometry) resources.add(object.geometry);
    if (object.customDepthMaterial) resources.add(object.customDepthMaterial);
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
  const { track, model, fill = false, header, category, venue, lightweight } = props;
  const host = useRef(null);
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });

  useEffect(() => {
    const node = host.current;
    const canvas = document.createElement("canvas");
    const options = { alpha: false, antialias: !lightweight, powerPreference: "high-performance" };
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
    let ready = !venue;
    const textures = loadTrackTextures(venue ? () => { ready = true; } : undefined);
    const road = (venue?.addTrack || addTrack)(scene, model, textures, circuits?.[track.id], renderer);
    const weather = addWeather(scene, model, road);
    const direct = (venue?.createDirector || createDirector)(model, track, camera, road.updatePit);
    const bikes = new THREE.Group();
    const signs = new THREE.Group();
    scene.add(bikes, signs);
    let roster = null, riders = null, ads = null;
    const size = { w: 0, h: 0 };
    let lastProps;
    const resize = () => {
      lastProps = null;
      const { width, height } = node.getBoundingClientRect();
      size.w = width;
      size.h = height;
      if (road.resolution) road.resolution.size(width, height);
      else if (width && height) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
      }
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(node);
    window.addEventListener("resize", resize);
    resize();

    let frame, lastDraw = 0, changed = 0;
    function draw(now) {
      const current = latest.current;
      if (current !== lastProps) changed = now;
      // Una repetición pausada solo requiere repintar la llegada de texturas o un cambio de encuadre.
      const idle = current.mode && current.paused && current.focusId != null && current.mode !== "tactical";
      if (ready && size.w && size.h && (!idle || now - changed < 850 || now - lastDraw > 700)) {
        const start = current.onFrame && performance.now();
        road.resolution?.tick(now, current);
        lastProps = current;
        lastDraw = now;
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
        // Durante la exportación, el paso de la lluvia y los indicadores se rige
        // por el fotograma del vídeo aunque el equipo tarde más en dibujarlo.
        const sceneTime = current.frameTimeMs ?? now;
        const { pit, pose } = direct(current, size, sceneTime, incidents.get(current.focusId));
        road.updateStandView?.(camera.position, pose, current);
        ads?.update(pit, camera);
        weather.update(current, camera, size, pose, sceneTime);
        road.light?.(camera, pose);
        riders.render(current, camera, size, pit, sceneTime, incidents);
        renderer.render(scene, camera);
        current.onFrame?.(now, renderer.info.render, canvas, performance.now() - start);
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
      if (venue) { textures.turf.dispose(); textures.detail.dispose(); textures.canopy.dispose(); }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [model, track, category, venue, lightweight]);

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
