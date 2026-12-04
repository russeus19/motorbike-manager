import { useEffect, useState } from "react";
import { ChevronRight, Mic } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { pressReactionText } from "../utils/riderTalks.js";
import { tx, txj, tGp } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };

/**
 * Rueda de prensa al empezar un GP gestionado: 2-3 preguntas sobre lo
 * más candente del equipo. Cada respuesta llega a tus pilotos (su moral)
 * y sale publicada en Rumores.
 */
export function PressConferenceScreen({ session, playerTeam, circuitName, accent, onConfirm }) {
  const { questions } = session;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const q = questions[index];
  const chosen = answers[q.id];
  const last = index === questions.length - 1;
  const riderById = Object.fromEntries([...(playerTeam.riders || []), playerTeam.testRider].filter(Boolean).map((r) => [r.id, r]));
  const subjects = q.riderIds.map((id) => riderById[id]).filter(Boolean);
  const effects = chosen ? q.answers.find((a) => a.key === chosen)?.effects || [] : [];

  useEffect(() => { window.scrollTo(0, 0); }, [index]);

  const next = () => {
    if (!chosen) return;
    if (last) onConfirm(answers);
    else setIndex((i) => i + 1);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-20 pb-8 sm:py-10">
      <div className="text-xs mb-1" style={{ color: COLORS.muted }}>{tx("Rueda de prensa")}</div>
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2 flex-1 min-w-0" style={DISPLAY}>
          <Mic size={22} style={{ color: accent }} /> {tGp(circuitName)}
        </h2>
        <div className="flex items-center gap-1.5" aria-label={txj("Pregunta {0} de {1}", index + 1, questions.length)}>
          {questions.map((x, i) => (
            <span key={x.id} className="rounded-full" style={{ width: i === index ? 22 : 8, height: 8, background: i < index || (i === index && chosen) ? accent : i === index ? `${accent}66` : COLORS.rule, transition: "width 200ms" }} />
          ))}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        <div className="px-5 pt-5 pb-4" style={{ background: `linear-gradient(160deg, ${COLORS.panel2} 0%, ${COLORS.panel} 80%)` }}>
          <div className="flex items-center gap-2 mb-3">
            {subjects.slice(0, 2).map((r) => <RiderPhoto key={r.id} rider={r} size={40} className="rounded-lg" />)}
            <span className="text-xs" style={{ color: COLORS.muted }}>{txj("Pregunta {0} de {1}", index + 1, questions.length)}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold leading-snug" style={{ ...DISPLAY, color: COLORS.text }}>“{q.text}”</p>
        </div>

        <div className="p-4 sm:p-5 space-y-2">
          {q.answers.map((a) => {
            const on = chosen === a.key;
            return (
              <button key={a.key} disabled={!!chosen} onClick={() => setAnswers((s) => ({ ...s, [q.id]: a.key }))}
                className="w-full text-left rounded-xl px-4 py-3 text-base font-semibold transition disabled:cursor-default"
                style={{
                  background: on ? `${accent}1F` : COLORS.panel2,
                  border: `1px solid ${on ? accent : COLORS.rule}`,
                  color: chosen && !on ? COLORS.muted : COLORS.text,
                  opacity: chosen && !on ? 0.55 : 1,
                }}>
                «{a.label}»
              </button>
            );
          })}
        </div>

        {chosen && (
          <div className="px-4 sm:px-5 pb-5">
            <div className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("Cómo se lo toman")}</div>
            <div className="space-y-2">
              {effects.map((e) => {
                const r = riderById[e.riderId];
                if (!r) return null;
                const color = e.delta > 0 ? COLORS.success : e.delta < 0 ? COLORS.danger : COLORS.muted;
                return (
                  <div key={e.riderId} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: COLORS.panel2, borderLeft: `3px solid ${color}` }}>
                    <RiderPhoto rider={r} size={34} className="rounded-md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate" style={{ color: COLORS.text }}>{r.name}</div>
                      <div className="text-xs leading-snug" style={{ color: COLORS.muted }}>{pressReactionText(e.breaksPromise ? "promise_broken" : e.reaction)}</div>
                    </div>
                    <span className="text-sm font-bold flex-shrink-0" style={{ ...DISPLAY, color }}>
                      {e.delta > 0 ? tx("Moral ▲") : e.delta < 0 ? tx("Moral ▼") : tx("Igual")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <button onClick={next} disabled={!chosen}
        className="mt-5 w-full py-3 rounded-xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40"
        style={{ ...DISPLAY, background: accent, color: "#12151A" }}>
        {last ? tx("Ir a la clasificación") : tx("Siguiente pregunta")} <ChevronRight size={18} />
      </button>
    </div>
  );
}
