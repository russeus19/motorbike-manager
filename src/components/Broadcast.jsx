import { useEffect, useState } from "react";
import { COLORS } from "../data/colors.js";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";

/* Piezas comunes del grafismo "de retransmisión" (fin de temporada y
   resumen del mercado): franjas inclinadas con el color de cada equipo,
   caras recortadas grandes, dorsales y logos. Todo sobre la base del
   juego: fondo oscuro, dorado y Rajdhani. */

export const RAJ = "Rajdhani, sans-serif";

/** Color con transparencia (#RRGGBB + alfa 0-1) */
export function withAlpha(hex, a) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return `rgba(139,146,160,${a})`;
  return `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0")}`;
}

/** Texto oscuro o blanco según lo claro que sea el color de fondo */
export function textOnColor(hex) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return "#12151A";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.5 ? "#12151A" : "#FFFFFF";
}

/** Fondo de tarjeta con el color del equipo entrando en diagonal */
export function teamGradient(color, strength = 1) {
  return `linear-gradient(115deg, ${withAlpha(color, 0.55 * strength)} 0%, ${withAlpha(color, 0.22 * strength)} 38%, ${COLORS.panel} 72%)`;
}

/** Rayado fino de televisión por encima del color */
export const SCANLINES = "repeating-linear-gradient(115deg, rgba(255,255,255,0.035) 0 2px, transparent 2px 9px)";

/** Etiqueta inclinada (como los rótulos de la retransmisión) */
export function SlantTag({ children, color = COLORS.gold, textColor = "#12151A", className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] whitespace-nowrap ${className}`}
      style={{ background: color, color: textColor, fontFamily: RAJ, clipPath: "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)" }}>
      {children}
    </span>
  );
}

/** Cabecera de pantalla: rótulo inclinado + título grande en cursiva */
export function BroadcastHeader({ kicker, title, sub, Icon, logo }) {
  return (
    <div className="mb-5 flex items-start gap-4">
      <div className="min-w-0 flex-1">
        {logo && hasChampionshipLogo(logo) && (
          <ChampionshipLogo key={`m-${logo}`} categoryKey={logo} area={3000} maxHeight={50} maxWidth={170} className="block mb-3 sm:hidden" />
        )}
        <SlantTag>{Icon && <Icon size={12} />}{kicker}</SlantTag>
        <h2 className="mt-2 text-3xl sm:text-4xl font-bold uppercase italic leading-none tracking-tight" style={{ fontFamily: RAJ }}>{title}</h2>
        {sub && <p className="text-sm mt-1.5" style={{ color: COLORS.muted }}>{sub}</p>}
      </div>
      {logo && hasChampionshipLogo(logo) && (
        <ChampionshipLogo key={`d-${logo}`} categoryKey={logo} area={6400} maxHeight={84} maxWidth={250} className="flex-shrink-0 mt-1 hidden sm:block" />
      )}
    </div>
  );
}

/** Título de sección con franja de color a la izquierda y línea */
export function SectionBar({ children, color = COLORS.gold, count, Icon }) {
  return (
    <div className="flex items-center gap-2 mb-2.5">
      <span className="h-4 w-1.5" style={{ background: color, transform: "skewX(-18deg)" }} />
      {Icon && <Icon size={14} style={{ color }} />}
      <h3 className="text-sm font-bold uppercase italic tracking-wider" style={{ color: COLORS.text, fontFamily: RAJ }}>{children}</h3>
      {count != null && <span className="text-xs font-semibold" style={{ color }}>{count}</span>}
      <div className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
    </div>
  );
}

/** Dorsal enorme y apagado de fondo. Si el piloto tiene gráfico de
    dorsal propio (public/assets/numbers/<id>.png) se usa ese; si no, o si
    falla la carga, el número en texto. `imgSize` es el lado del gráfico
    (cuadrado, con el número centrado). */
export function GhostNumber({ number, riderId = null, imgSize = 220, imgOpacity = 0.2, className = "", imgClassName = "", style = {} }) {
  const original = riderId ? `/assets/numbers/${riderId}.png` : null;
  const [src, setSrc] = useState(original ? webpOf(original) : null);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setSrc(original ? webpOf(original) : null); setBroken(false); }, [original]);
  if (src && !broken) {
    return (
      <img src={src} alt="" aria-hidden width={imgSize} height={imgSize} decoding="async" draggable={false}
        onError={() => { if (!retryOriginal(src, original, setSrc)) setBroken(true); }}
        className={`absolute select-none pointer-events-none object-contain ${imgClassName}`}
        style={{ width: imgSize, height: imgSize, opacity: imgOpacity, transform: "skewX(-8deg)" }} />
    );
  }
  if (number == null) return null;
  return (
    <span aria-hidden className={`absolute select-none pointer-events-none font-bold italic leading-none ${className}`}
      style={{ fontFamily: RAJ, color: "rgba(255,255,255,0.06)", ...style }}>
      {number}
    </span>
  );
}

/** Pestañas de retransmisión: franja oscura con rayado y la activa sobre
    un bloque inclinado de color (mismo lenguaje que las pestañas de
    competición). `tabs`: [[clave, texto], ...] */
export function BroadcastTabs({ tabs, value, onChange, color = COLORS.gold, textOnColor = "#12151A" }) {
  return (
    <div className="relative flex flex-shrink-0 overflow-hidden"
      style={{ background: "rgba(11,13,17,0.85)", borderTop: `1px solid ${COLORS.rule}`, borderBottom: `1px solid ${COLORS.rule}`, boxShadow: `inset 0 -2px 0 ${withAlpha(color, 0.55)}` }}>
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      {tabs.map(([key, label]) => {
        const active = key === value;
        return (
          <button key={key} onClick={() => onChange(key)} aria-pressed={active}
            className="relative flex-1 min-w-0 h-11 sm:h-12 px-1 flex items-center justify-center transition hover:brightness-125">
            {active && <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(115deg, ${color}, ${withAlpha(color, 0.75)})`, clipPath: "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)" }} />}
            <span className="relative truncate pl-0.5 pr-1.5 text-[12px] sm:text-base font-bold uppercase italic sm:tracking-wide"
              style={{ fontFamily: RAJ, color: active ? textOnColor : COLORS.muted }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
