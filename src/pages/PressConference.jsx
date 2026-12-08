import { useEffect, useState } from "react";
import { ChevronRight, Mic } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { SponsorLogo } from "../components/SponsorLogo.jsx";
import { pressReactionText } from "../utils/riderTalks.js";
import { tx, txj } from "../i18n/index.js";
import { RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { splitGpName } from "../components/SessionResults.jsx";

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

  const color = playerTeam.color || accent;
  const [gp, circuit] = splitGpName(circuitName);

  return (
    <div className="pb-10">
      <PressBackdrop team={playerTeam} />
      <div className="relative max-w-2xl mx-auto px-4 sm:px-6 -mt-28 sm:-mt-32">
      {/* Rótulo de la mesa de prensa, delante del photocall */}
      <div className="relative overflow-hidden rounded-xl px-4 py-3 mb-4 flex items-center gap-3"
        style={{ background: "rgba(11,13,17,0.86)", border: `1px solid ${COLORS.rule}`, backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>
        <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
        <div className="flex-1 min-w-0 pl-1">
          <SlantTag><Mic size={12} />{tx("Rueda de prensa")}</SlantTag>
          <h2 className="mt-1.5 text-lg sm:text-2xl font-bold uppercase italic leading-none tracking-tight break-words" style={{ fontFamily: RAJ }}>{gp}</h2>
          {circuit && <div className="text-xs mt-1 truncate" style={{ color: COLORS.muted }}>{circuit}</div>}
        </div>
        {/* Progreso: un tramo inclinado por pregunta */}
        <div className="flex items-center gap-1 flex-shrink-0" aria-label={txj("Pregunta {0} de {1}", index + 1, questions.length)}>
          {questions.map((x, i) => (
            <span key={x.id} style={{ width: i === index ? 26 : 12, height: 8, transform: "skewX(-18deg)", background: i < index || (i === index && chosen) ? COLORS.gold : i === index ? withAlpha(COLORS.gold, 0.4) : COLORS.rule, transition: "width 200ms" }} />
          ))}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        {/* La pregunta, en rótulo con el color del equipo */}
        <div className="relative overflow-hidden px-5 pt-4 pb-5" style={{ background: teamGradient(color, 0.9), borderBottom: `1px solid ${withAlpha(color, 0.4)}` }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
          <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${color}, ${COLORS.gold})` }} />
          <div className="relative flex flex-wrap items-end gap-x-4 gap-y-2 mb-3">
            {subjects.slice(0, 2).map((r) => (
              <div key={r.id} className="flex items-end gap-2 min-w-0">
                <span className="flex-shrink-0" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.5))" }}><RiderPhoto rider={r} size={52} /></span>
                <div className="min-w-0 pb-0.5">
                  <div className="text-sm font-bold uppercase italic truncate leading-tight" style={{ fontFamily: RAJ, color: COLORS.text }}>{r.name}</div>
                  {/* Su carácter: lo que decide cómo se tomará cada respuesta */}
                  {r.personality && <SlantTag color={withAlpha(COLORS.gold, 0.22)} textColor={COLORS.gold} className="mt-1">{tx(r.personality)}</SlantTag>}
                </div>
              </div>
            ))}
            <span className="text-[11px] font-bold uppercase tracking-wider ml-auto pb-0.5" style={{ fontFamily: RAJ, color: COLORS.muted }}>{txj("Pregunta {0} de {1}", index + 1, questions.length)}</span>
          </div>
          <p className="relative text-xl sm:text-2xl font-bold italic leading-snug" style={{ fontFamily: RAJ, color: COLORS.text }}>“{q.text}”</p>
        </div>

        <div className="p-4 sm:p-5 space-y-2">
          {q.answers.map((a) => {
            const on = chosen === a.key;
            return (
              <button key={a.key} disabled={!!chosen} onClick={() => setAnswers((s) => ({ ...s, [q.id]: a.key }))}
                className="relative overflow-hidden w-full text-left rounded-lg pl-5 pr-4 py-3 transition hover:brightness-125 disabled:cursor-default disabled:hover:brightness-100"
                style={{
                  background: on ? `linear-gradient(115deg, ${withAlpha(COLORS.gold, 0.26)}, rgba(11,13,17,0.55) 70%)` : "rgba(11,13,17,0.55)",
                  border: `1px solid ${on ? withAlpha(COLORS.gold, 0.7) : COLORS.rule}`,
                  opacity: chosen && !on ? 0.5 : 1,
                }}>
                <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: on ? COLORS.gold : COLORS.rule }} />
                <span className="block text-base font-bold italic" style={{ fontFamily: RAJ, color: chosen && !on ? COLORS.muted : COLORS.text }}>«{a.label}»</span>
                {a.bet && <span className="block text-xs mt-0.5" style={{ color: COLORS.muted }}>{tx("Apuesta en público: se juzgará con el resultado de la carrera")}</span>}
              </button>
            );
          })}
        </div>

        {chosen && (
          <div className="px-4 sm:px-5 pb-5">
            <SectionBar color={COLORS.gold}>{tx("Cómo se lo toman")}</SectionBar>
            <div className="space-y-2">
              {effects.map((e) => {
                const r = riderById[e.riderId];
                if (!r) return null;
                const tone = e.delta > 0 ? COLORS.success : e.delta < 0 ? COLORS.danger : COLORS.muted;
                return (
                  <div key={e.riderId} className="relative overflow-hidden flex items-center gap-3 rounded-lg pl-3 pr-3 py-2"
                    style={{ background: `linear-gradient(90deg, ${withAlpha(tone, 0.16)}, rgba(11,13,17,0.5) 55%)`, border: `1px solid ${COLORS.rule}` }}>
                    <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: tone }} />
                    <span className="flex-shrink-0 ml-1"><RiderPhoto rider={r} size={36} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold uppercase italic truncate" style={{ fontFamily: RAJ, color: COLORS.text }}>{r.name}</div>
                      <div className="text-xs leading-snug" style={{ color: COLORS.muted }}>{pressReactionText(e.breaksPromise ? "promise_broken" : e.reaction)}</div>
                    </div>
                    <SlantTag color={tone} textColor={e.delta === 0 ? "#12151A" : "#fff"}>
                      {e.delta > 0 ? tx("Moral ▲") : e.delta < 0 ? tx("Moral ▼") : tx("Igual")}
                    </SlantTag>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5">
        <SlantButton disabled={!chosen} color={COLORS.gold} onClick={next}>
          {last ? tx("Ir a la clasificación") : tx("Siguiente pregunta")} <ChevronRight size={18} />
        </SlantButton>
      </div>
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
  const ROWS = 8;
  const PER_ROW = 30;
  const cell = (row, i) => {
    if (!sponsors.length) return <TeamLogo team={team} size={24} className="opacity-80" />;
    const sp = sponsors[(row + i) % sponsors.length];
    return <SponsorLogo name={sp.name} height={18} className="opacity-85" />;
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
      <div className="relative py-2.5" style={{ background: "#171A20", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="space-y-2">
          {Array.from({ length: ROWS }).map((_, row) => (
            <div key={row} className="flex items-center justify-center gap-3 whitespace-nowrap"
              style={{ transform: row % 2 ? "translateX(-30px)" : "translateX(0)" }}>
              {Array.from({ length: PER_ROW }).map((_, i) => (
                <span key={i} className="flex-shrink-0 flex items-center justify-center" style={{ height: 22 }}>{cell(row, i)}</span>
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
