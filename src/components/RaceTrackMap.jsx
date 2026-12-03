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
export function RaceTrackMap({ track, model, rows, leaderId, playerRiderIds = [], accent, isWet, header }) {
  const wrapRef = useRef(null);
  const [pxWidth, setPxWidth] = useState(720);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver((entries) => setPxWidth(entries[0].contentRect.width || 720));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [, , vbW, vbH] = track.viewBox;
  const u = vbW / Math.max(240, pxWidth); // unidades del dibujo por píxel en pantalla
  const pad = 18 * u;
  const markerR = (pxWidth >= 520 ? 8.5 : 7) * u;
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

  const drawOrder = [...rows].sort((a, b) => weight(a) - weight(b));
  function weight(r) {
    if (playerRiderIds.includes(r.id)) return 3;
    if (r.id === leaderId) return 2;
    if (r.status === "crashed" || r.status === "finished") return 0;
    return 1;
  }

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden"
      style={{ borderRadius: 10, background: "#0C0F13", border: `1px solid ${COLORS.rule}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      {header}
      <svg viewBox={`${-pad} ${-pad} ${vbW + 2 * pad} ${vbH + 2 * pad}`} className="w-full h-auto block" style={{ maxHeight: "56vh" }}>
        <defs>
          <pattern id={`dots-${uid}`} width={22 * u} height={22 * u} patternUnits="userSpaceOnUse">
            <circle cx={11 * u} cy={11 * u} r={0.9 * u} fill="#FFFFFF" opacity="0.05" />
          </pattern>
          <radialGradient id={`vignette-${uid}`} cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#1A2029" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0C0F13" stopOpacity="0" />
          </radialGradient>
          <pattern id={`checker-${uid}`} width={4 * u} height={4 * u} patternUnits="userSpaceOnUse">
            <rect width={4 * u} height={4 * u} fill="#0B0D11" />
            <rect width={2 * u} height={2 * u} fill="#F2F2F2" />
            <rect x={2 * u} y={2 * u} width={2 * u} height={2 * u} fill="#F2F2F2" />
          </pattern>
          <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={6 * u} />
          </filter>
          <filter id={`shadow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy={1.2 * u} stdDeviation={1.4 * u} floodColor="#000" floodOpacity="0.7" />
          </filter>
        </defs>

        {/* fondo */}
        <rect x={-pad} y={-pad} width={vbW + 2 * pad} height={vbH + 2 * pad} fill={`url(#vignette-${uid})`} />
        <rect x={-pad} y={-pad} width={vbW + 2 * pad} height={vbH + 2 * pad} fill={`url(#dots-${uid})`} />

        {/* trazado: resplandor, borde, piano, asfalto y brillo central */}
        <path d={pathD} fill="none" stroke={isWet ? "#5FA8D3" : "#FFFFFF"} strokeOpacity={isWet ? 0.12 : 0.06} strokeWidth={26 * u} strokeLinejoin="round" filter={`url(#glow-${uid})`} />
        <path d={pathD} fill="none" stroke="#06080B" strokeWidth={17 * u} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={edge} strokeWidth={13.5 * u} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={asphalt} strokeWidth={10.5 * u} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth={2 * u} strokeLinejoin="round" />

        {/* sectores */}
        {sectors.map((s) => (
          <g key={s.label}>
            <line x1={s.x - s.nx * 8 * u} y1={s.y - s.ny * 8 * u} x2={s.x + s.nx * 8 * u} y2={s.y + s.ny * 8 * u}
              stroke={COLORS.gold} strokeOpacity="0.8" strokeWidth={1.6 * u} />
            <text x={s.x + s.nx * 17 * u} y={s.y + s.ny * 17 * u} textAnchor="middle" dominantBaseline="central"
              fontSize={9 * u} fontWeight={700} fill={COLORS.muted} style={{ fontFamily: "Rajdhani, sans-serif", letterSpacing: "0.08em" }}>{s.label}</text>
          </g>
        ))}

        {/* meta a cuadros y sentido de carrera */}
        <g transform={`translate(${start.x} ${start.y}) rotate(${start.ang})`}>
          <rect x={-8 * u} y={-3 * u} width={16 * u} height={6 * u} fill={`url(#checker-${uid})`} stroke="#0B0D11" strokeWidth={0.8 * u} />
        </g>
        <text x={start.x - start.nx * 18 * u} y={start.y - start.ny * 18 * u} textAnchor="middle" dominantBaseline="central"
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
export function TrackMapHeader({ gpName, lap, laps, isWet, finished, accent, progress }) {
  const flag = finished
    ? { label: tx("Bandera a cuadros"), bg: "#F2F2F2", fg: "#0B0D11" }
    : { label: tx("En carrera"), bg: `${COLORS.success}26`, fg: COLORS.success };
  return (
    <div style={{ position: "relative", borderBottom: `1px solid ${COLORS.rule}`, background: "linear-gradient(180deg, #161A21 0%, #12151B 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 auto" }}>
          <div style={{ fontFamily: "Rajdhani, sans-serif", fontWeight: 700, fontSize: 15, letterSpacing: "0.06em", textTransform: "uppercase", color: COLORS.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{gpName}</div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 4, letterSpacing: "0.06em", textTransform: "uppercase", background: isWet ? `${COLORS.ice}26` : "#2A2F38", color: isWet ? COLORS.ice : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>
          {isWet ? `🌧️ ${tx("Mojado")}` : `☀️ ${tx("Seco")}`}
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
