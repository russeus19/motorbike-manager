import { Globe } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { LANGUAGES, getLanguage, tx } from "../i18n/index.js";

/**
 * Selector de idioma. Cambiar de idioma recarga el juego (ver
 * i18n/index.js); si hay una partida en curso, `onChange` se encarga de
 * reabrirla tal cual estaba.
 *
 * `compact` es la versión pequeña del menú principal (solo los botones
 * ES / EN, sin título).
 */
export function LanguageSelector({ onChange, accent = COLORS.gold, compact = false }) {
  const current = getLanguage();

  const buttons = (
    <div className="flex gap-1.5">
      {LANGUAGES.map((l) => {
        const active = l.code === current;
        return (
          <button
            key={l.code}
            onClick={() => !active && onChange(l.code)}
            className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors"
            style={{
              background: active ? `${accent}1F` : compact ? "rgba(11,13,17,0.4)" : COLORS.panel2,
              border: `1px solid ${active ? accent : COLORS.rule}`,
              color: active ? accent : COLORS.text,
              backdropFilter: compact ? "blur(3px)" : undefined,
            }}
            aria-pressed={active}
          >
            {compact ? l.code.toUpperCase() : l.label}
          </button>
        );
      })}
    </div>
  );

  if (compact) return buttons;

  return (
    <div className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-md" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <span className="flex items-center gap-2 font-semibold" style={{ color: COLORS.text }}>
        <Globe size={18} /> {tx("Idioma")}
      </span>
      {buttons}
    </div>
  );
}
