import { useEffect, useMemo, useRef, useState } from "react";
import { COLORS } from "../data/colors.js";
import { pointAt } from "../utils/trackModel.js";
import { tx } from "../i18n/index.js";

/**
 * Mapa 2D de la carrera, al estilo de los gráficos de retransmisión:
 * trazado con bordes y asfalto, línea de meta a cuadros, divisiones de
 * sector y un marcador por piloto con el color de su equipo, su dorsal
 * y una punta que indica hacia dónde va. Tus pilotos llevan un halo del
 * color de tu equipo; el líder, un aro dorado.
 *
 * Solo dibuja: las posiciones llegan ya calculadas (utils/trackModel.js).
 */
const CAMERA_ZOOM_DESKTOP = 3.2;
const CAMERA_ZOOM_MOBILE = 2.6;
const CAMERA_TRANSITION_MS = 650;

export function RaceTrackMap({ track, model, rows, leaderId, playerRiderIds = [], accent, isWet, header, focusId = null, fill = false, insets = null }) {
  const wrapRef = useRef(null);
  const [px, setPx] = useState({ w: 720, h: 480 });
  const pxWidth = px.w;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setPx({ w: r.width || 720, h: r.height || 480 });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [, , vbW, vbH] = track.viewBox;
  // Modo inmersivo (fill): el mapa cubre todo su contenedor y el trazado
  // se encaja en el hueco que dejan libre los rótulos (insets, en px)
  const ins = { left: 0, top: 0, right: 0, bottom: 0, ...(insets || {}) };
  const freeW = Math.max(120, px.w - ins.left - ins.right);
  const freeH = Math.max(120, px.h - ins.top - ins.bottom);
  const u0 = fill
    ? Math.max(vbW / Math.max(60, freeW - 36), vbH / Math.max(60, freeH - 36))
    : vbW / Math.max(240, pxWidth); // unidades del dibujo por píxel, en plano general
  const pad = 18 * u0;
  const full = { x: -pad, y: -pad, w: vbW + 2 * pad, h: vbH + 2 * pad };
  const bigScreen = fill ? Math.min(freeW, freeH) >= 420 : pxWidth >= 520;

  // Cámara: plano general o zoom siguiendo a un piloto, con transición suave
  const focusRow = focusId ? rows.find((r) => r.id === focusId) : null;
  const targetZoom = focusRow ? (bigScreen ? CAMERA_ZOOM_DESKTOP : CAMERA_ZOOM_MOBILE) : 1;
  const target = focusRow ? { x: focusRow.x, y: focusRow.y } : { x: full.x + full.w / 2, y: full.y + full.h / 2 };
  // Al cambiar de plano se hace una transición corta desde donde estaba
  // la cámara; después sigue al piloto sin retraso.
  const camRef = useRef({ ...target, zoom: targetZoom });
  const transRef = useRef(null);
  const lastFocusRef = useRef(focusId);
  const [, setCamTick] = useState(0);
  const camRafRef = useRef(null);
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  if (lastFocusRef.current !== focusId) {
    lastFocusRef.current = focusId;
    transRef.current = { from: { ...camRef.current }, t0: now };
  }
  let transitioning = false;
  if (transRef.current) {
    const k = Math.min(1, (now - transRef.current.t0) / CAMERA_TRANSITION_MS);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const f = transRef.current.from;
    camRef.current = { x: f.x + (target.x - f.x) * e, y: f.y + (target.y - f.y) * e, zoom: f.zoom + (targetZoom - f.zoom) * e };
    if (k >= 1) transRef.current = null; else transitioning = true;
  } else {
    camRef.current = { ...target, zoom: targetZoom };
  }
  const cam = camRef.current;
  let vw, vh, vx, vy;
  if (fill) {
    // Toda la superficie del contenedor; el punto de la cámara va al
    // centro del hueco libre
    const k = u0 / cam.zoom;
    vw = px.w * k;
    vh = px.h * k;
    vx = cam.x - (ins.left + freeW / 2) * k;
    vy = cam.y - (ins.top + freeH / 2) * k;
  } else {
    vw = full.w / cam.zoom;
    vh = full.h / cam.zoom;
    vx = Math.min(full.x + full.w - vw, Math.max(full.x, cam.x - vw / 2));
    vy = Math.min(full.y + full.h - vh, Math.max(full.y, cam.y - vh / 2));
  }
  useEffect(() => {
    if (!transitioning || camRafRef.current) return;
    camRafRef.current = requestAnimationFrame(() => { camRafRef.current = null; setCamTick((t) => t + 1); });
  });
  useEffect(() => () => camRafRef.current && cancelAnimationFrame(camRafRef.current), []);

  const u = u0 / cam.zoom; // tamaños en pantalla constantes (marcadores, textos)
  const ut = u0 / Math.sqrt(cam.zoom); // el trazado se ensancha algo al acercar
  const markerR = (bigScreen ? (fill ? 9.5 : 8.5) : 7) * (1 + (cam.zoom - 1) * 0.14) * u; // algo más grandes en zoom
  const uid = track.id;

  const pathD = useMemo(() => {
    const p = track.points;
    return `M${p[0][0]} ${p[0][1]} ` + p.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(" ") + " Z";
  }, [track]);

  // Divisiones de sector: tres tramos de igual tiempo de vuelta
  const sectors = useMemo(() => {
    const cut = (target) => {
      let i = 0;
      while (i < model.n && model.F[i + 1] < target) i++;
      return i / model.n;
    };
    return [cut(1 / 3), cut(2 / 3)].map((frac, idx) => {
      const i = Math.round(frac * model.n) % model.n;
      const [x, y] = track.points[i];
      const [nx, ny] = model.normals[i];
      return { x, y, nx, ny, label: `S${idx + 2}` };
    });
  }, [model, track]);

  const start = useMemo(() => {
    const [x, y] = track.points[0];
    const [nx, ny] = model.normals[0];
    const ang = (Math.atan2(ny, nx) * 180) / Math.PI;
    return { x, y, nx, ny, ang };
  }, [track, model]);

  const chevrons = useMemo(() => [0.022, 0.03, 0.038].map((f) => {
    const [ax, ay] = pointAt(model, f);
    const [bx, by] = pointAt(model, f + 0.004);
    return { x: ax, y: ay, ang: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI };
  }), [model]);

  const asphalt = isWet ? "#1E2A36" : "#2A2F38";
  const edge = isWet ? "#5C7D99" : "#596273";

  // Calle de boxes: sale de debajo de la pista, corre paralela a la recta
  // de meta con el mismo estilo que el trazado y vuelve a entrar. Se
  // coloca en el lado que deja más sitio y se acerca si no cabe.
  const pit = useMemo(() => {
    if (!model.pit) return null;
    const { entry, exit } = model.pit;
    const N = 64;
    const samples = [];
    for (let k = 0; k <= N; k++) {
      const d = entry + ((exit - entry) * k) / N;
      const [x, y] = pointAt(model, d);
      const [nx, ny] = smoothNormal(model, d);
      samples.push({ x, y, nx, ny, b: pitRamp(d, entry, exit) });
    }
    const n = model.n;
    const i0 = Math.floor((((entry % 1) + 1) % 1) * n) - Math.round(n * 0.03);
    const span = Math.ceil((exit - entry) * n) + Math.round(n * 0.06);
    const inWindow = (j) => ((j - i0) % n + n) % n <= span;
    const clearance = (side, off) => {
      let min = Infinity;
      samples.forEach((p) => {
        if (p.b < 0.5) return;
        const x = p.x + p.nx * side * off * p.b;
        const y = p.y + p.ny * side * off * p.b;
        for (let j = 0; j < n; j++) {
          if (inWindow(j)) continue;
          const q = model.pts[j];
          min = Math.min(min, Math.hypot(q[0] - x, q[1] - y));
        }
      });
      return min;
    };
    const need = (8.5 + 4.75 + 3) * ut; // medio trazado + medio pit lane + hueco
    let best = null;
    [19, 16, 13.5].some((k) => {
      const off = k * ut;
      [model.pit.side, -model.pit.side].forEach((side) => {
        const c = clearance(side, off);
        if (!best || c > best.c) best = { side, off, c };
      });
      return best.c >= need;
    });
    const { side, off } = best;
    const pts = samples.map((p) => [p.x + p.nx * side * off * p.b, p.y + p.ny * side * off * p.b]);
    const d = "M" + pts.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(" L");
    // Garajes: marcas cortas por fuera del tramo recto del pit lane
    const garages = samples.filter((p, k) => p.b >= 0.999 && k % 3 === 0).map((p) => {
      const o1 = off + 5.5 * ut, o2 = off + 8.5 * ut;
      return { x1: p.x + p.nx * side * o1, y1: p.y + p.ny * side * o1, x2: p.x + p.nx * side * o2, y2: p.y + p.ny * side * o2 };
    });
    return { side, off, d, garages };
  }, [model, ut]);
  // La etiqueta S1 va al lado contrario del pit lane
  const s1Side = pit && pit.side === -1 ? 1 : -1;
  const placed = rows.map((r) => {
    if (!r.pitBlend || !pit) return r;
    const [nx, ny] = smoothNormal(model, r.progress);
    return { ...r, x: r.x + nx * pit.side * pit.off * r.pitBlend, y: r.y + ny * pit.side * pit.off * r.pitBlend };
  });
  const drawOrder = [...placed].sort((a, b) => weight(a) - weight(b));
  function weight(r) {
    if (playerRiderIds.includes(r.id)) return 3;
    if (r.id === leaderId) return 2;
    if (r.status === "crashed" || r.status === "finished") return 0;
    return 1;
  }

  return (
    <div ref={wrapRef} className={fill ? "absolute inset-0 overflow-hidden" : "relative w-full overflow-hidden"}
      style={fill ? { background: "#0C0F13" } : { borderRadius: 10, background: "#0C0F13", border: `1px solid ${COLORS.rule}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      {header}
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className={fill ? "absolute inset-0 w-full h-full block" : "w-full h-auto block"} style={fill ? undefined : { maxHeight: "56vh" }}>
        <defs>
          <pattern id={`dots-${uid}`} width={22 * u} height={22 * u} patternUnits="userSpaceOnUse">
            <circle cx={11 * u} cy={11 * u} r={0.9 * u} fill="#FFFFFF" opacity="0.05" />
          </pattern>
          <radialGradient id={`vignette-${uid}`} cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#1A2029" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0C0F13" stopOpacity="0" />
          </radialGradient>
          <pattern id={`checker-${uid}`} width={4 * ut} height={4 * ut} patternUnits="userSpaceOnUse">
            <rect width={4 * ut} height={4 * ut} fill="#0B0D11" />
            <rect width={2 * ut} height={2 * ut} fill="#F2F2F2" />
            <rect x={2 * ut} y={2 * ut} width={2 * ut} height={2 * ut} fill="#F2F2F2" />
          </pattern>
          <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={6 * ut} />
          </filter>
          <filter id={`shadow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy={1.2 * u} stdDeviation={1.4 * u} floodColor="#000" floodOpacity="0.7" />
          </filter>
        </defs>

        {/* fondo */}
        <rect x={fill ? vx : full.x} y={fill ? vy : full.y} width={fill ? vw : full.w} height={fill ? vh : full.h} fill={`url(#vignette-${uid})`} />
        <rect x={fill ? vx : full.x} y={fill ? vy : full.y} width={fill ? vw : full.w} height={fill ? vh : full.h} fill={`url(#dots-${uid})`} />

        {/* calle de boxes (debajo del trazado, con su mismo estilo) */}
        {pit && (
          <g>
            <path d={pit.d} fill="none" stroke="#06080B" strokeWidth={9.5 * ut} strokeLinejoin="round" strokeLinecap="round" />
            <path d={pit.d} fill="none" stroke={edge} strokeOpacity="0.75" strokeWidth={7.5 * ut} strokeLinejoin="round" strokeLinecap="round" />
            <path d={pit.d} fill="none" stroke={asphalt} strokeWidth={5.5 * ut} strokeLinejoin="round" strokeLinecap="round" />
            {pit.garages.map((g, i) => (
              <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={edge} strokeOpacity="0.45" strokeWidth={1.1 * ut} strokeLinecap="round" />
            ))}
          </g>
        )}

        {/* trazado: resplandor, borde, piano, asfalto y brillo central */}
        <path d={pathD} fill="none" stroke={isWet ? "#5FA8D3" : "#FFFFFF"} strokeOpacity={isWet ? 0.12 : 0.06} strokeWidth={26 * ut} strokeLinejoin="round" filter={`url(#glow-${uid})`} />
        <path d={pathD} fill="none" stroke="#06080B" strokeWidth={17 * ut} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={edge} strokeWidth={13.5 * ut} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={asphalt} strokeWidth={10.5 * ut} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth={2 * ut} strokeLinejoin="round" />

        {/* sectores */}
        {sectors.map((s) => (
          <g key={s.label}>
            <line x1={s.x - s.nx * 8 * ut} y1={s.y - s.ny * 8 * ut} x2={s.x + s.nx * 8 * ut} y2={s.y + s.ny * 8 * ut}
              stroke={COLORS.gold} strokeOpacity="0.8" strokeWidth={1.6 * u} />
            <text x={s.x + s.nx * (9 * ut + 8 * u)} y={s.y + s.ny * (9 * ut + 8 * u)} textAnchor="middle" dominantBaseline="central"
              fontSize={9 * u} fontWeight={700} fill={COLORS.muted} style={{ fontFamily: "Rajdhani, sans-serif", letterSpacing: "0.08em" }}>{s.label}</text>
          </g>
        ))}

        {/* meta a cuadros y sentido de carrera */}
        <g transform={`translate(${start.x} ${start.y}) rotate(${start.ang})`}>
          <rect x={-8 * ut} y={-3 * ut} width={16 * ut} height={6 * ut} fill={`url(#checker-${uid})`} stroke="#0B0D11" strokeWidth={0.8 * u} />
        </g>
        <text x={start.x + s1Side * start.nx * (9 * ut + 9 * u)} y={start.y + s1Side * start.ny * (9 * ut + 9 * u)} textAnchor="middle" dominantBaseline="central"
          fontSize={9 * u} fontWeight={700} fill={COLORS.muted} style={{ fontFamily: "Rajdhani, sans-serif", letterSpacing: "0.08em" }}>S1</text>
        {chevrons.map((c, i) => (
          <path key={i} d="M-2.5 -3.5 L1.5 0 L-2.5 3.5" fill="none" stroke={accent} strokeOpacity={0.35 + i * 0.25}
            strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"
            transform={`translate(${c.x} ${c.y}) rotate(${c.ang}) scale(${u})`} />
        ))}

        {/* pilotos */}
        {drawOrder.map((r) => (
          <RiderMarker key={r.id} r={r} model={model} u={u} markerR={markerR} uid={uid}
            isPlayer={playerRiderIds.includes(r.id)} isLeader={r.id === leaderId} accent={accent} />
        ))}
      </svg>
    </div>
  );
}

function RiderMarker({ r, model, u, markerR, uid, isPlayer, isLeader, accent }) {
  const out = r.status === "crashed";
  const done = r.status === "finished";
  const color = out ? "#4A505B" : r.info.teamColor || "#888888";
  const R = isPlayer ? markerR * 1.12 : markerR;

  // Punta de dirección: hacia dónde avanza la moto
  let ang = 0;
  if (!out) {
    const f = ((r.progress % 1) + 1) % 1;
    const [ax, ay] = pointAt(model, f);
    const [bx, by] = pointAt(model, f + 0.006);
    ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  }

  return (
    <g transform={`translate(${r.x} ${r.y})`} opacity={done ? 0.4 : out ? 0.8 : 1}>
      {isPlayer && !out && (
        <circle r={R + 3 * u} fill="none" stroke={accent} strokeWidth={1.6 * u}>
          <animate attributeName="r" values={`${R + 2 * u};${R + 9 * u}`} dur="1.6s" repeatCount="indefinite" />
          <animate attributeName="stroke-opacity" values="0.9;0" dur="1.6s" repeatCount="indefinite" />
        </circle>
      )}
      <g filter={`url(#shadow-${uid})`}>
        {!out && (
          <path d={`M${R * 0.55} ${-R * 0.62} L${R * 1.55} 0 L${R * 0.55} ${R * 0.62} Z`} fill={color}
            stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth={0.9 * u} strokeLinejoin="round" transform={`rotate(${ang})`} />
        )}
        <circle r={R} fill={color} stroke={isPlayer ? accent : isLeader ? COLORS.gold : "#FFFFFF"} strokeWidth={(isPlayer || isLeader ? 1.8 : 1.1) * u} />
      </g>
      {out ? (
        <path d={`M${-R * 0.45} ${-R * 0.45} L${R * 0.45} ${R * 0.45} M${R * 0.45} ${-R * 0.45} L${-R * 0.45} ${R * 0.45}`}
          stroke={COLORS.danger} strokeWidth={1.8 * u} strokeLinecap="round" />
      ) : r.info.number != null ? (
        <text textAnchor="middle" dominantBaseline="central" fontSize={R * 1.08} fontWeight={700}
          fill={readableOn(color)} style={{ fontFamily: "Rajdhani, sans-serif" }}>{r.info.number}</text>
      ) : null}
    </g>
  );
}

/** Blanco o negro, lo que se lea mejor sobre el color del equipo. */
function readableOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#FFFFFF";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? "#101317" : "#FFFFFF";
}

/** Barra superior del mapa: Gran Premio, vuelta, tiempo y estado de bandera. */
export function TrackMapHeader({ gpName, lap, laps, isWet, damp = false, finished, accent, progress }) {
  const flag = finished
    ? { label: tx("Bandera a cuadros"), bg: "#F2F2F2", fg: "#0B0D11" }
    : { label: tx("En carrera"), bg: `${COLORS.success}26`, fg: COLORS.success };
  return (
    <div style={{ position: "relative", borderBottom: `1px solid ${COLORS.rule}`, background: "linear-gradient(180deg, #161A21 0%, #12151B 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 auto" }}>
          <div style={{ fontFamily: "Rajdhani, sans-serif", fontWeight: 700, fontSize: 15, letterSpacing: "0.06em", textTransform: "uppercase", color: COLORS.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{gpName}</div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 4, letterSpacing: "0.06em", textTransform: "uppercase", background: isWet || damp ? `${COLORS.ice}26` : "#2A2F38", color: isWet || damp ? COLORS.ice : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>
          {isWet ? `🌧️ ${tx("Mojado")}` : damp ? `🌦️ ${tx("Húmedo")}` : `☀️ ${tx("Seco")}`}
        </span>
        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 4, letterSpacing: "0.06em", textTransform: "uppercase", background: flag.bg, color: flag.fg, fontFamily: "Rajdhani, sans-serif" }}>
          {flag.label}
        </span>
        <div style={{ fontFamily: "Rajdhani, sans-serif", fontWeight: 700, lineHeight: 1, display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 11, letterSpacing: "0.12em", color: COLORS.muted, textTransform: "uppercase" }}>{tx("Vuelta")}</span>
          <span style={{ fontSize: 22, color: COLORS.text }}>{lap}</span>
          <span style={{ fontSize: 14, color: COLORS.muted }}>/ {laps}</span>
        </div>
      </div>
      <div style={{ height: 3, background: "#1F242C" }}>
        <div style={{ height: 3, width: `${Math.min(100, Math.max(0, progress * 100))}%`, background: accent, transition: "width 0.2s linear" }} />
      </div>
    </div>
  );
}

/** Normal del trazado suavizada (media de los puntos vecinos), para que el pit lane no haga picos. */
function smoothNormal(model, frac) {
  const n = model.n;
  const i = Math.floor((((frac % 1) + 1) % 1) * n) % n;
  let x = 0, y = 0;
  for (let k = -4; k <= 4; k++) {
    const [a, b] = model.normals[(i + k + n) % n];
    x += a; y += b;
  }
  const len = Math.hypot(x, y) || 1;
  return [x / len, y / len];
}

/** 0 en pista, 1 en la calle de boxes, con transición suave a la entrada y a la salida. */
function pitRamp(d, entry, exit) {
  const ramp = (x) => x * x * (3 - 2 * x);
  if (d < entry || d > exit) return 0;
  if (d < entry * 0.6) return ramp((d - entry) / (-0.4 * entry));
  if (d > exit * 0.6) return ramp((exit - d) / (0.4 * exit));
  return 1;
}
