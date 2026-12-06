import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Flag, PackageCheck, Zap } from "lucide-react";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { COLORS } from "../data/colors.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { TyreDot } from "./TyreStrategy.jsx";
import { tx, txj, tGp } from "../i18n/index.js";
import { ChampionshipLogo } from "../components/ChampionshipLogo.jsx";

export function ResultScreen({ lastResult, accent, continueAfterResult, isLastRound, category, sprintMode = false, sessionLabel = null }) {
  const { circuitName, isWet, results, arrivals, classificationByCategory } = lastResult;
  const [tab, setTab] = useState(category);
  const tabClassification = classificationByCategory?.[tab] || results[tab] || [];
  const hasTyres = tabClassification.some((r) => r.tyres);
  const lapsForTab = tabClassification[0]?.laps;
  const injured = tabClassification.filter((r) => r.injuryResult);

  // sessionLabel covers the WorldSBK/WorldSSP shared Race 1 (both
  // categories run one) and the Superpole Race, which is exclusive to
  // WorldSBK — WorldSSP goes straight from Race 1 to Race 2, so its
  // "what comes next" text has to branch on category, not just session.
  const hasSuperpoleRace = category === "superbikes";
  const sessionTitle = sessionLabel === "race1" ? tx("Race 1") : sessionLabel === "superpole" ? tx("Superpole Race") : sprintMode ? tx("Sprint") : tx("Resultado");
  const sessionWord = sessionLabel === "race1" ? tx("la Race 1") : sessionLabel === "superpole" ? tx("la Superpole Race") : sprintMode ? tx("el Sprint") : tx("la carrera");
  const defaultContinueLabel = sessionLabel === "race1" ? (hasSuperpoleRace ? tx("Continuar a la Superpole Race") : tx("Continuar a la Race 2"))
    : sessionLabel === "superpole" ? tx("Continuar a la Race 2")
    : sprintMode ? tx("Continuar a la carrera")
    : (isLastRound ? tx("Ver resultado final de temporada") : tx("Continuar"));

  // This screen used to inherit whatever scroll position the previous
  // screen was left at, so it could open showing the bottom of the
  // classification instead of the winner. It always mounts fresh (this
  // is a new "result" phase render, never a reused instance), so a
  // single scroll-to-top on mount is enough — and switching category
  // tabs below should behave the same way, never carrying over scroll.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-start gap-4 mb-4">
        <div className="min-w-0 flex-1">
          <ChampionshipLogo key={`m-${tab}`} categoryKey={tab} area={2400} maxHeight={44} maxWidth={150} className="block mb-2.5 sm:hidden" />
          <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>{sessionTitle}</div>
          <h2 className="text-2xl font-bold mb-1 flex items-center gap-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>
            <Flag size={22} style={{ color: accent }} /> {tGp(circuitName)}
          </h2>
          <div className="text-xs flex items-center gap-3" style={{ color: isWet ? COLORS.ice : COLORS.muted }}>
            <span>{isWet ? "🌧️" : "☀️"} {txj(isWet ? "{0} en mojado" : "{0} en seco", sessionTitle)}</span>
            {lapsForTab && <span style={{ color: COLORS.muted }}>{txj("· {0} vueltas", lapsForTab)}</span>}
          </div>
        </div>
        <ChampionshipLogo key={`d-${tab}`} categoryKey={tab} area={3200} maxHeight={60} maxWidth={170} className="flex-shrink-0 mt-1 hidden sm:block" />
      </div>

      {arrivals && arrivals.length > 0 && (
        <div className="mb-4 space-y-2">
          {arrivals.map((a, i) => {
            if (a.pending) return null;
            const kindLabel = a.kind === "research" ? tx("Investigación") : tx("Desarrollo");
            const ok = a.success;
            return (
              <div key={i} className="rounded-md px-3 py-2 text-sm flex items-center gap-2"
                style={{ background: ok ? "rgba(227,164,39,0.12)" : "rgba(214,69,69,0.12)", border: `1px solid ${ok ? COLORS.gold : COLORS.danger}` }}>
                {ok ? <PackageCheck size={16} style={{ color: COLORS.gold }} /> : <AlertTriangle size={16} style={{ color: COLORS.danger }} />}
                {ok ? (
                  <span>{txj("{0} de {1} completado con éxito: +{2}", kindLabel, <strong>{BIKE_LABELS[a.area]}</strong>, a.gain)}</span>
                ) : (
                  <span>{txj("{0} de {1} ha fracasado parcialmente: solo +{2}", kindLabel, <strong>{BIKE_LABELS[a.area]}</strong>, a.gain)}</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-3">
        {!sprintMode && !sessionLabel && (
          <div className="sm:flex-1 sm:min-w-[200px]">
            <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} size="compact" />
          </div>
        )}
        <button onClick={continueAfterResult}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {defaultContinueLabel} <ChevronRight size={18} />
        </button>
      </div>

      {injured.length > 0 && (
        <div className="mb-4 space-y-2">
          {injured.map((r) => (
            <div key={r.id} className="rounded-md px-3 py-2 text-sm flex items-center gap-2"
              style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}` }}>
              <AlertTriangle size={16} style={{ color: COLORS.danger }} />
              <span>
                <strong>{r.name}</strong> {txj("({0}) se cae en {1} — {2} (lesión {3}).{4}", r.teamName, sessionWord, r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel, (sprintMode || sessionLabel === "race1" || sessionLabel === "superpole") ? tx(" No podrá disputar {0}.", sessionLabel === "race1" ? (hasSuperpoleRace ? tx("la Superpole Race") : tx("la Race 2")) : sessionLabel === "superpole" ? tx("la Race 2") : tx("la carrera")) : "")}</span>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border overflow-hidden" style={{ borderColor: COLORS.rule }}>
        {tabClassification.map((r, i) => (
          // Puesto, dorsal, piloto (lo principal: todo el ancho posible) y,
          // a la derecha, puntos con neumáticos arriba y tiempo debajo.
          <div key={r.id} className="grid items-center gap-x-2.5 sm:gap-x-3 px-3 sm:px-4 py-2 text-sm"
            style={{ gridTemplateColumns: "1.5rem auto minmax(0, 1fr) auto", background: i % 2 === 0 ? COLORS.panel : COLORS.panel2, borderBottom: `1px solid ${COLORS.rule}` }}>
            <span className="text-center font-bold" style={{ fontFamily: "Rajdhani, sans-serif", fontSize: 16, color: i < 3 && !r.crashed ? COLORS.gold : COLORS.muted }}>{r.crashed ? "—" : r.position}</span>
            <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} size={40} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate" style={{ fontWeight: r.teamId === "player" ? 700 : 400 }}>{r.name}</span>
                {r.crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" />}
                {r.isFastestLap && <Zap size={13} style={{ color: COLORS.gold }} className="flex-shrink-0" />}
              </div>
              <div className="text-xs truncate" style={{ color: COLORS.muted }}>{tx(r.teamName)}</div>
            </div>
            {/* Puntos arriba, con los neumáticos al lado; el tiempo debajo.
                Ancho fijo para que todo quede alineado fila a fila */}
            <div className="text-right" style={{ minWidth: hasTyres ? "6rem" : "4.75rem" }}>
              <div className="flex items-center justify-end gap-2">
                {r.tyres && (
                  <span className="flex items-center gap-0.5" title={tx("Neumáticos delantero / trasero")}>
                    <TyreDot compound={r.tyres.front} size={16} /><TyreDot compound={r.tyres.rear} size={16} />
                  </span>
                )}
                <span className="font-mono inline-block w-9 text-right" style={{ color: r.points > 0 ? accent : COLORS.muted }}>{r.crashed ? tx("DNF") : `+${r.points}`}</span>
              </div>
              <div className="font-mono text-xs" style={{ color: COLORS.muted }}>{r.crashed ? "" : r.timeDisplay}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Season End Screen                                                      */
/* ---------------------------------------------------------------------- */

