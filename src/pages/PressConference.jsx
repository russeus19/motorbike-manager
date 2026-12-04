import { useEffect, useState } from "react";
import { ChevronRight, Mic } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { SponsorLogo } from "../components/SponsorLogo.jsx";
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
    <div className="pb-10">
      <PressBackdrop team={playerTeam} />
      <div className="relative max-w-2xl mx-auto px-4 sm:px-6 -mt-28 sm:-mt-32">
      {/* Rótulo de la mesa de prensa, delante del photocall */}
      <div className="rounded-xl px-4 py-3 mb-4 flex items-center gap-3"
        style={{ background: "rgba(18,21,26,0.82)", border: `1px solid ${COLORS.rule}`, backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>
        <div className="flex-1 min-w-0">
          <div className="text-xs" style={{ color: COLORS.muted }}>{tx("Rueda de prensa")}</div>
          <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2 leading-tight" style={DISPLAY}>
            <Mic size={20} style={{ color: accent }} /> {tGp(circuitName)}
          </h2>
        </div>
        <div className="flex items-center gap-1.5" aria-label={txj("Pregunta {0} de {1}", index + 1, questions.length)}>
          {questions.map((x, i) => (
            <span key={x.id} className="rounded-full" style={{ width: i === index ? 22 : 8, height: 8, background: i < index || (i === index && chosen) ? accent : i === index ? `${accent}66` : COLORS.rule, transition: "width 200ms" }} />
          ))}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        <div className="px-5 pt-5 pb-4" style={{ background: `linear-gradient(160deg, ${COLORS.panel2} 0%, ${COLORS.panel} 80%)` }}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
            {subjects.slice(0, 2).map((r) => (
              <div key={r.id} className="flex items-center gap-2 min-w-0">
                <RiderPhoto rider={r} size={40} className="rounded-lg" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate" style={{ color: COLORS.text }}>{r.name}</div>
                  {/* Su carácter: lo que decide cómo se tomará cada respuesta */}
                  {r.personality && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${COLORS.gold}1A`, color: COLORS.gold, border: `1px solid ${COLORS.gold}55` }}>{tx(r.personality)}</span>}
                </div>
              </div>
            ))}
            <span className="text-xs ml-auto" style={{ color: COLORS.muted }}>{txj("Pregunta {0} de {1}", index + 1, questions.length)}</span>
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
                {a.bet && <span className="block text-xs font-normal mt-0.5" style={{ color: COLORS.muted }}>{tx("Apuesta en público: se juzgará con el resultado de la carrera")}</span>}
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
    </div>
  );
}

/**
 * El fondo de una sala de prensa: arriba una franja con el color del
 * equipo y su logo repetido; debajo, el "photocall" oscuro con los
 * logos de los patrocinadores alternados al tresbolillo (uno solo si
 * solo hay uno; el del equipo si no hay ninguno). Se funde con el fondo
 * de la pantalla por abajo, donde se apoya la tarjeta de la pregunta.
 */
function PressBackdrop({ team }) {
  const color = team.color || COLORS.panel2;
  const sponsors = [team.sponsors?.main, team.sponsors?.secondary].filter((sp) => sp?.name);
  const ROWS = 6;
  const PER_ROW = 16;
  const cell = (row, i) => {
    if (!sponsors.length) return <TeamLogo team={team} size={28} className="opacity-80" />;
    const sp = sponsors[(row + i) % sponsors.length];
    return <SponsorLogo name={sp.name} height={22} className="opacity-85" />;
  };
  return (
    <div className="relative w-full overflow-hidden select-none" aria-hidden="true">
      {/* Franja del equipo */}
      <div className="relative flex items-center justify-center gap-8 sm:gap-12 overflow-hidden h-16 sm:h-[72px]"
        style={{ background: color, boxShadow: "inset 0 -10px 18px rgba(0,0,0,0.25)" }}>
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="flex-shrink-0 flex"><TeamLogo team={team} size={40} /></span>
        ))}
      </div>
      {/* Photocall de patrocinadores */}
      <div className="relative py-3 sm:py-4" style={{ background: "#171A20", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="space-y-2.5 sm:space-y-3">
          {Array.from({ length: ROWS }).map((_, row) => (
            <div key={row} className="flex items-center justify-center gap-3 sm:gap-5 whitespace-nowrap"
              style={{ transform: row % 2 ? "translateX(-41px)" : "translateX(0)" }}>
              {Array.from({ length: PER_ROW }).map((_, i) => (
                <span key={i} className="flex-shrink-0 flex items-center justify-center" style={{ width: 78, height: 28 }}>{cell(row, i)}</span>
              ))}
            </div>
          ))}
        </div>
        {/* Focos de la sala y fundido hacia la pantalla */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 60% 70% at 50% 0%, rgba(255,255,255,0.07), transparent 70%)" }} />
        <div className="absolute inset-x-0 bottom-0 h-40 pointer-events-none" style={{ background: `linear-gradient(to bottom, transparent, ${COLORS.bg})` }} />
      </div>
    </div>
  );
}
