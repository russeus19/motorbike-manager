import { useEffect, useMemo, useRef, useState } from "react";
import { COLORS } from "../data/colors.js";
import { pointAt } from "../utils/trackModel.js";

/**
 * Mapa 2D de la carrera, al estilo del mapa de las retransmisiones:
 * el trazado visto desde arriba y un punto por piloto con el color de
 * su equipo y su dorsal. Tus pilotos llevan un aro del color de tu
 * equipo y su nombre encima; el líder, un aro dorado.
 *
 * Solo dibuja: las posiciones llegan ya calculadas (utils/trackModel.js).
 */
export function RaceTrackMap({ track, model, rows, leaderId, playerRiderIds = [], accent, isWet }) {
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
  const unitsPerPx = vbW / Math.max(240, pxWidth);
  const dotR = 7 * unitsPerPx;
  const showNumbers = pxWidth >= 520;
  // margen para que los puntos (y el nombre de tus pilotos) no se corten en los bordes
  const pad = 16 * unitsPerPx;

  const pathD = useMemo(() => {
    const p = track.points;
    return `M${p[0][0]} ${p[0][1]} ` + p.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(" ") + " Z";
  }, [track]);

  // Línea de meta (perpendicular al trazado en el punto 0) y flecha de sentido
  const finish = useMemo(() => {
    const [x, y] = track.points[0];
    const [nx, ny] = model.normals[0];
    const half = 9 * unitsPerPx;
    return { x1: x - nx * half, y1: y - ny * half, x2: x + nx * half, y2: y + ny * half };
  }, [track, model, unitsPerPx]);
  const arrow = useMemo(() => {
    const [ax, ay] = pointAt(model, 0.035, 0);
    const [bx, by] = pointAt(model, 0.04, 0);
    const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    const [nx, ny] = model.normals[Math.round(0.035 * model.n)];
    return { x: ax + nx * 16 * unitsPerPx, y: ay + ny * 16 * unitsPerPx, ang };
  }, [model, unitsPerPx]);

  const asphalt = isWet ? "#1B2633" : "#22262E";
  const edge = isWet ? "#4A6A86" : "#434A57";

  // Orden de dibujo: rezagados abajo, tus pilotos y el líder encima
  const drawOrder = [...rows].sort((a, b) => weight(a) - weight(b));
  function weight(r) {
    if (playerRiderIds.includes(r.id)) return 3;
    if (r.id === leaderId) return 2;
    if (r.status === "crashed" || r.status === "finished") return 0;
    return 1;
  }

  return (
    <div ref={wrapRef} className="relative w-full rounded-lg overflow-hidden mb-4"
      style={{ background: "radial-gradient(ellipse at 50% 40%, #1A1F27 0%, #12151A 75%)", border: `1px solid ${COLORS.rule}` }}>
      {isWet && (
        <div className="absolute top-2 right-3 text-xs font-semibold" style={{ color: COLORS.ice, fontFamily: "Rajdhani, sans-serif" }}>🌧️</div>
      )}
      <svg viewBox={`${-pad} ${-pad} ${vbW + 2 * pad} ${vbH + 2 * pad}`} className="w-full h-auto block" style={{ maxHeight: "52vh" }}>
        {/* trazado */}
        <path d={pathD} fill="none" stroke="#0B0D11" strokeWidth={17 * unitsPerPx} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={edge} strokeWidth={12 * unitsPerPx} strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={asphalt} strokeWidth={9 * unitsPerPx} strokeLinejoin="round" />
        {/* meta: cuadros blancos y negros */}
        <line {...finish} stroke="#F5F5F5" strokeWidth={4 * unitsPerPx} />
        <line {...finish} stroke="#0B0D11" strokeWidth={4 * unitsPerPx} strokeDasharray={`${2 * unitsPerPx} ${2 * unitsPerPx}`} />
        <g transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.ang})`}>
          <path d="M-7 -6 L5 0 L-7 6 Z" fill={accent} opacity={0.85} transform={`scale(${unitsPerPx * 0.7})`} />
        </g>

        {/* pilotos */}
        {drawOrder.map((r) => {
          const isPlayer = playerRiderIds.includes(r.id);
          const isLeader = r.id === leaderId;
          const out = r.status === "crashed";
          const done = r.status === "finished";
          const rr = isPlayer ? dotR * 1.25 : dotR;
          return (
            <g key={r.id} transform={`translate(${r.x} ${r.y})`} opacity={done ? 0.35 : out ? 0.75 : 1}>
              {isPlayer && <circle r={rr + 4 * unitsPerPx} fill="none" stroke={accent} strokeWidth={2.2 * unitsPerPx} />}
              {!isPlayer && isLeader && <circle r={rr + 3 * unitsPerPx} fill="none" stroke={COLORS.gold} strokeWidth={1.8 * unitsPerPx} />}
              <circle r={rr} fill={out ? "#5A606B" : r.info.teamColor || "#888"} stroke="#0B0D11" strokeWidth={1.2 * unitsPerPx} />
              {out ? (
                <path d={`M${-rr * 0.5} ${-rr * 0.5} L${rr * 0.5} ${rr * 0.5} M${rr * 0.5} ${-rr * 0.5} L${-rr * 0.5} ${rr * 0.5}`}
                  stroke={COLORS.danger} strokeWidth={2 * unitsPerPx} strokeLinecap="round" />
              ) : (showNumbers || isPlayer) && r.info.number != null ? (
                <text textAnchor="middle" dominantBaseline="central" fontSize={rr * 1.05} fontWeight={700}
                  fill="#FFFFFF" stroke="#0B0D11" strokeWidth={rr * 0.22} paintOrder="stroke"
                  style={{ fontFamily: "Rajdhani, sans-serif" }}>{r.info.number}</text>
              ) : null}
              {isPlayer && !done && (
                <text y={-rr - 7 * unitsPerPx} textAnchor="middle" fontSize={11 * unitsPerPx} fontWeight={700}
                  fill={accent} stroke="#0B0D11" strokeWidth={3 * unitsPerPx} paintOrder="stroke"
                  style={{ fontFamily: "Rajdhani, sans-serif", letterSpacing: "0.04em" }}>{shortName(r.info.name)}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** "Marc Márquez" → "MÁRQUEZ"; nombres de una palabra, tal cual. */
function shortName(name) {
  const parts = String(name || "").trim().split(/\s+/);
  return (parts.length > 1 ? parts.slice(1).join(" ") : parts[0]).toUpperCase();
}
