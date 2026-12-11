import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { tx } from "../i18n/index.js";
import { BroadcastModal, RAJ, SCANLINES, SlantTag, withAlpha } from "./Broadcast.jsx";

/* Piezas comunes de las pantallas de negociación (piloto, equipo,
   fabricante), con el lenguaje de retransmisión del resto del juego:
   cabecera con el color del interlocutor, rótulo inclinado, secciones
   con franja y botón inclinado al pie. */

export const ZONE_COLOR = { frio: COLORS.danger, dudoso: COLORS.gold, favorable: COLORS.success };

/** Ventana de negociación: `visual` es la foto o el logo de con quién hablas. */
export function NegotiationModal({ color = COLORS.gold, kicker, title, sub, meta, visual, onClose, footer, children }) {
  return (
    <BroadcastModal onClose={onClose} color={color} footer={footer} maxWidth="max-w-xl" maxHeight="88vh"
      header={(
        <div className="flex items-end gap-3 sm:gap-4 pl-3 sm:pl-5 pr-12 pt-4 pb-3 min-h-[112px]">
          {visual && <div className="flex-shrink-0 self-end origin-bottom-left scale-[0.82] sm:scale-100 -mr-2 sm:mr-0" style={{ filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.55))" }}>{visual}</div>}
          <div className="min-w-0 flex-1 pb-0.5">
            {kicker && <SlantTag>{kicker}</SlantTag>}
            <h3 className="mt-1.5 text-[22px] sm:text-[28px] font-bold uppercase italic leading-[0.95] tracking-tight line-clamp-2 break-words" style={{ fontFamily: RAJ }}>{title}</h3>
            {sub && <div className="mt-1 text-[13px] sm:text-sm font-semibold min-w-0" style={{ fontFamily: RAJ, color: "rgba(255,255,255,0.82)" }}>{sub}</div>}
            {meta && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{meta}</div>}
          </div>
          <button onClick={onClose} aria-label={tx("Cerrar conversación")}
            className="absolute top-3 right-3 p-1.5 rounded-full transition-transform active:scale-90 hover:brightness-150"
            style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}><X size={16} /></button>
        </div>
      )}>
      <div className="space-y-4">{children}</div>
    </BroadcastModal>
  );
}

/** Tarjeta oscura con franja de color a la izquierda (bloques de información). */
export function NegCard({ children, color = COLORS.rule, tint = false, className = "" }) {
  return (
    <div className={`relative overflow-hidden rounded-xl pl-4 pr-3 py-3 ${className}`}
      style={{ background: tint ? `linear-gradient(115deg, ${withAlpha(color, 0.16)}, ${COLORS.panel2} 60%)` : COLORS.panel2, border: `1px solid ${tint ? withAlpha(color, 0.5) : COLORS.rule}` }}>
      <span className="absolute left-0 inset-y-0 w-1" style={{ background: color }} />
      {children}
    </div>
  );
}

/** Etiqueta pequeña de dato (mayúsculas espaciadas en Rajdhani). */
export function NegLabel({ children, color = COLORS.muted, className = "" }) {
  return <div className={`text-[11px] font-bold uppercase tracking-[0.12em] ${className}`} style={{ fontFamily: RAJ, color }}>{children}</div>;
}

/** Cifra grande en cursiva. */
export function NegFigure({ children, color = COLORS.text, className = "" }) {
  return <div className={`text-lg sm:text-xl font-bold italic tabular-nums leading-tight ${className}`} style={{ fontFamily: RAJ, color }}>{children}</div>;
}

/** Lo que dice el interlocutor: bocadillo con la franja del color de la respuesta. */
export function NegQuote({ children, color = COLORS.gold, who }) {
  return (
    <div className="relative overflow-hidden rounded-xl pl-4 pr-3 py-3 flex items-start gap-2.5"
      style={{ background: `linear-gradient(115deg, ${withAlpha(color, 0.16)}, rgba(11,13,17,0.55) 70%)`, border: `1px solid ${withAlpha(color, 0.45)}` }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <MessageCircle size={17} className="relative flex-shrink-0 mt-0.5" style={{ color }} />
      <div className="relative min-w-0">
        {who && <NegLabel className="mb-1">{who}</NegLabel>}
        <p className="text-sm leading-relaxed" style={{ color: COLORS.text }}>{children}</p>
      </div>
    </div>
  );
}

/** Termómetro de la negociación: frío → favorable, con la aguja inclinada. */
export function NegThermometer({ pct, zone, label }) {
  const color = ZONE_COLOR[zone] || COLORS.muted;
  const p = Math.max(2, Math.min(98, pct));
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <NegLabel>{tx("Frío")}</NegLabel>
        <span className="text-sm font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ, color }}>{label}</span>
        <NegLabel>{tx("Favorable")}</NegLabel>
      </div>
      <div className="relative h-3.5" style={{ clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)", background: COLORS.panel2 }}>
        <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${COLORS.danger}, ${COLORS.gold}, ${COLORS.success})`, opacity: 0.35 }} />
        <div className="absolute inset-y-0 left-0 transition-all duration-300" style={{ width: `${p}%`, background: `linear-gradient(90deg, transparent, ${withAlpha(color, 0.55)})` }} />
      </div>
      <div className="relative h-0">
        <span className="absolute -top-[18px] h-[22px] w-1.5 transition-all duration-300" style={{ left: `${p}%`, transform: "translateX(-50%) skewX(-14deg)", background: color, boxShadow: `0 0 10px ${color}` }} />
      </div>
    </div>
  );
}

/** Opción seleccionable (moto, rol, petición…). */
export function NegChoice({ active, onClick, disabled, title, sub, color = COLORS.gold, children }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="relative overflow-hidden w-full rounded-xl pl-4 pr-3 py-2.5 text-left transition hover:brightness-125 disabled:opacity-60 disabled:hover:brightness-100"
      style={{ background: active ? `linear-gradient(115deg, ${withAlpha(color, 0.22)}, ${COLORS.panel2} 70%)` : COLORS.panel2, border: `1px solid ${active ? withAlpha(color, 0.8) : COLORS.rule}` }}>
      <span className="absolute left-0 inset-y-0 w-1" style={{ background: active ? color : "transparent" }} />
      {children || (
        <>
          <div className="text-sm font-bold uppercase italic tracking-wide" style={{ fontFamily: RAJ, color: COLORS.text }}>{title}</div>
          {sub && <div className="text-xs mt-0.5 leading-snug" style={{ color: active ? COLORS.text : COLORS.muted }}>{sub}</div>}
        </>
      )}
    </button>
  );
}

/** Campo numérico de la oferta. */
/* Bug corregido: al borrar la cifra para escribir otra, el campo vacío
   valía 0 y se ajustaba al mínimo al momento (los años pasaban a 1, y al
   teclear un 3 quedaba "13" → 4). Solo se podía firmar a 1 o a 4 años sin
   las flechas. Ahora el texto se edita libre y el valor se pasa cuando es
   un número; al salir del campo vuelve a lo que vale de verdad. */
export function NegField({ label, value, onChange, disabled, min, max, color = COLORS.text, suffix }) {
  const [text, setText] = useState(String(value ?? ""));
  useEffect(() => { setText((t) => (t !== "" && Number(t) === value ? t : String(value ?? ""))); }, [value]);
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <NegLabel>{label}</NegLabel>
      <div className="flex items-center rounded-lg overflow-hidden" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
        <input type="number" inputMode="numeric" value={text} min={min} max={max} disabled={disabled}
          onChange={(e) => { const raw = e.target.value; setText(raw); if (raw.trim() !== "" && Number.isFinite(Number(raw))) onChange(Number(raw)); }}
          onBlur={() => setText(String(value ?? ""))}
          className="w-full min-w-0 bg-transparent px-2.5 py-2 text-base font-bold italic tabular-nums outline-none disabled:opacity-60"
          style={{ fontFamily: RAJ, color }} />
        {suffix && <span className="pr-2.5 text-xs font-semibold" style={{ color: COLORS.muted }}>{suffix}</span>}
      </div>
    </label>
  );
}
