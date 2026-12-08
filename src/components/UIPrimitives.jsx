import { AlertTriangle, Mail, PackageCheck } from "lucide-react";
import { createContext, useContext } from "react";
import { ATTRS } from "../data/attributes.js";
import { COLORS } from "../data/colors.js";

// Maps buildPriorityAlerts' string iconKey to an actual icon component —
// keeps utils/priorityAlerts.js icon-agnostic, consistent with every
// other utils/*.js file in this project.
const PRIORITY_ALERT_ICONS = { warning: AlertTriangle, mail: Mail, package: PackageCheck };

/**
 * The single shared visual for every priority alert on the "Inicio"
 * screen (utils/priorityAlerts.js) — same design, same animation, same
 * behavior for the warehouse stock warning, contract-expiring notices,
 * incoming-offer notices, and any future alert type. Only the icon and
 * text differ.
 */
export function PriorityAlertBanner({ iconKey, text, onClick }) {
  const Icon = PRIORITY_ALERT_ICONS[iconKey] || AlertTriangle;
  return (
    <button onClick={onClick}
      className="relative overflow-hidden w-full text-left rounded-lg pl-4 pr-3 py-2.5 text-sm font-semibold flex items-center gap-2 hover:brightness-125 transition"
      style={{ background: "linear-gradient(115deg, rgba(227,164,39,0.2), rgba(227,164,39,0.06) 60%)", border: `1px solid ${COLORS.gold}80`, color: COLORS.gold }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: COLORS.gold }} />
      <Icon size={16} className="flex-shrink-0" />
      {text}
    </button>
  );
}
/* One shared visual family for every "own rider" action button in the
   profile modal (renovar, despedir, designar libre al final de
   temporada, and any future one) — same height, width, radius, font,
   padding, hover/press animation and shadow; only the background color
   changes, so the color alone carries the meaning of the action
   (positive/destructive/planning) instead of a mix of borders, muted
   text and solid fills that used to make the three look unrelated. */
const RIDER_ACTION_TONES = {
  green: "#3F9142",
  red: COLORS.danger,
  blue: COLORS.ice,
};

export function RiderActionButton({ tone, onClick, disabled, className = "", children }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`w-full mb-3 text-xs px-3 py-2 rounded font-semibold text-white shadow-sm transition duration-150 hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:hover:brightness-100 disabled:active:scale-100 ${className}`}
      style={{ background: RIDER_ACTION_TONES[tone] }}>
      {children}
    </button>
  );
}

export function StatBar({ label, value, accent }) {
  return (
    <div className="mb-1.5">
      <div className="flex justify-between text-xs mb-0.5" style={{ color: COLORS.muted }}>
        <span>{label}</span>
        <span className="font-bold italic text-sm leading-none pr-0.5" style={{ color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>{Math.round(value)}</span>
      </div>
      <div className="h-1.5 rounded-full w-full" style={{ background: COLORS.rule }}>
        <div className="h-1.5 rounded-full transition-all duration-500" style={{ width: `${value}%`, background: accent }} />
      </div>
    </div>
  );
}


export function AttrGrid({ rider, accent }) {
  return (
    <div>
      {ATTRS.map((a) => (
        <StatBar key={a.key} label={a.label} value={rider[a.key]} accent={accent} />
      ))}
    </div>
  );
}


/** Dentro de un contenedor que ya pone su propio marco y título (el
    despliegue del box de Escudería), los Panel se pintan "desnudos":
    solo su contenido, sin caja ni cabecera. Solo afecta al primer nivel. */
export const PanelBareContext = createContext(false);

export function Panel({ title, icon: Icon, accent = COLORS.gold, children, className = "", onHeaderClick, headerRight }) {
  const bare = useContext(PanelBareContext);
  if (bare) return <PanelBareContext.Provider value={false}>{children}</PanelBareContext.Provider>;
  // Grafismo de retransmisión: rótulo inclinado con el color del equipo,
  // título en cursiva y filete que se desvanece (como SectionBar).
  return (
    <div className={`rounded-2xl border p-4 ${className}`} style={{ background: `linear-gradient(160deg, ${COLORS.panel2} 0%, ${COLORS.panel} 40%)`, borderColor: COLORS.rule, boxShadow: "0 6px 18px rgba(0,0,0,0.25)" }}>
      <div className={`flex items-center gap-3 mb-3 ${onHeaderClick ? "cursor-pointer select-none" : ""}`} onClick={onHeaderClick}>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="h-4 w-1.5 flex-shrink-0" style={{ background: accent, transform: "skewX(-18deg)" }} />
          {Icon && <Icon size={14} style={{ color: accent }} className="flex-shrink-0" />}
          <h3 className="text-sm font-bold uppercase italic tracking-wider truncate pr-1" style={{ color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>{title}</h3>
          <div className="flex-1 h-px min-w-[12px]" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
        </div>
        {headerRight}
      </div>
      {children}
    </div>
  );
}


export function CheckerStrip({ accent, solid = false }) {
  return (
    <div className="h-1.5 w-full" style={solid
      ? { background: accent }
      : { backgroundImage: `repeating-linear-gradient(90deg, ${accent} 0 10px, transparent 10px 20px)`, opacity: 0.55 }} />
  );
}


export function OverallBadge({ value, accent, size }) {
  const big = size === "lg";
  return (
    <span className={`inline-flex items-center justify-center rounded tabular-nums font-semibold font-bold ${big ? "text-base px-2 py-1" : "text-xs px-1.5 py-0.5"}`}
      style={{ background: accent, color: "#12151A", minWidth: big ? 36 : 28 }}>
      {value}
    </span>
  );
}


export function RiderNameButton({ rider, accent, onClick, className = "" }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`text-left hover:opacity-80 cursor-pointer ${className}`}
      style={{ color: "inherit" }}>
      {rider.name}
    </button>
  );
}

