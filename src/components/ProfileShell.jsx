import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { tx } from "../i18n/index.js";
import { BroadcastTabs } from "./Broadcast.jsx";

/** ¿Pantalla estrecha (móvil)? Se actualiza al girar o redimensionar. */
export function useNarrow(maxWidth = 639) {
  const query = `(max-width: ${maxWidth}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, [query]);
  return narrow;
}

/**
 * Carcasa común de las fichas (piloto, equipo): ventana de tamaño FIJO
 * —no cambia al cambiar de pestaña—, cabecera de retransmisión, franja de
 * pestañas y cuerpo con desplazamiento propio. Clic fuera o X para cerrar.
 */
export function ProfileShell({ onClose, onTop = true, zIndex, hero, tabs, tab, onTab, children }) {
  const narrow = useNarrow();
  return (
    <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-4" style={{ background: "rgba(0,0,0,0.7)", zIndex: zIndex ?? (onTop ? 70 : 60) }} onClick={onClose}>
      <div className="relative w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col"
        style={{ height: narrow ? "80vh" : "min(88vh, 860px)", background: COLORS.panel, border: `1px solid ${COLORS.rule}`, boxShadow: "0 24px 60px rgba(0,0,0,0.6)" }}
        onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label={tx("Cerrar")}
          className="absolute top-3 right-3 z-30 p-1.5 rounded-full transition-transform active:scale-90 hover:brightness-150"
          style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}><X size={16} /></button>
        <div className="flex-shrink-0">{hero}</div>
        {tabs && tabs.length > 1 && <BroadcastTabs tabs={tabs} value={tab} onChange={onTab} />}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">{children}</div>
      </div>
    </div>
  );
}
