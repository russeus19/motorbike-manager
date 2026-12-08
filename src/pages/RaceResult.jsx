import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Flag, PackageCheck } from "lucide-react";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { COLORS } from "../data/colors.js";
import { TyreDot } from "./TyreStrategy.jsx";
import { tx, txj } from "../i18n/index.js";
import { BroadcastAlert, BroadcastHeader, RAJ, SlantButton } from "../components/Broadcast.jsx";
import { SessionRow, splitGpName } from "../components/SessionResults.jsx";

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

  const [gp, circuit] = splitGpName(circuitName);
  const kicker = [txj(isWet ? "{0} en mojado" : "{0} en seco", sessionTitle), lapsForTab ? txj("{0} vueltas", lapsForTab) : null].filter(Boolean).join(" · ");

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={Flag} kicker={kicker} title={gp} sub={circuit || null} logo={tab} />

      {arrivals && arrivals.length > 0 && (
        <div className="mb-4 space-y-2">
          {arrivals.map((a, i) => {
            if (a.pending) return null;
            const kindLabel = a.kind === "research" ? tx("Investigación") : tx("Desarrollo");
            const ok = a.success;
            return (
              <BroadcastAlert key={i} color={ok ? COLORS.gold : COLORS.danger} Icon={ok ? PackageCheck : AlertTriangle}>
                {ok
                  ? txj("{0} de {1} completado con éxito: +{2}", kindLabel, <strong>{BIKE_LABELS[a.area]}</strong>, a.gain)
                  : txj("{0} de {1} ha fracasado parcialmente: solo +{2}", kindLabel, <strong>{BIKE_LABELS[a.area]}</strong>, a.gain)}
              </BroadcastAlert>
            );
          })}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
        {!sprintMode && !sessionLabel && (
          <div className="sm:flex-1 sm:min-w-[200px]">
            <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} size="compact" />
          </div>
        )}
        <div className={`flex-shrink-0 ${!sprintMode && !sessionLabel ? "sm:w-64" : "sm:w-72 sm:ml-auto"}`}>
          <SlantButton size="md" color={COLORS.gold} onClick={continueAfterResult}>{defaultContinueLabel} <ChevronRight size={18} /></SlantButton>
        </div>
      </div>

      {injured.length > 0 && (
        <div className="mb-4 space-y-2">
          {injured.map((r) => (
            <BroadcastAlert key={r.id} Icon={AlertTriangle}>
              <strong>{r.name}</strong> {txj("({0}) se cae en {1} — {2} (lesión {3}).{4}", r.teamName, sessionWord, r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel, (sprintMode || sessionLabel === "race1" || sessionLabel === "superpole") ? tx(" No podrá disputar {0}.", sessionLabel === "race1" ? (hasSuperpoleRace ? tx("la Superpole Race") : tx("la Race 2")) : sessionLabel === "superpole" ? tx("la Race 2") : tx("la carrera")) : "")}
            </BroadcastAlert>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        {tabClassification.map((r) => (
          <SessionRow key={r.id} pos={r.position} row={r} isMine={r.teamId === "player"} accent={accent} crashed={r.crashed} fastest={r.isFastestLap}>
            {/* Neumáticos, puntos y, debajo, el tiempo o la diferencia */}
            {r.tyres && (
              <span className="hidden sm:flex flex-shrink-0 items-center gap-0.5" title={tx("Neumáticos delantero / trasero")}>
                <TyreDot compound={r.tyres.front} size={18} /><TyreDot compound={r.tyres.rear} size={18} />
              </span>
            )}
            <span className="flex-shrink-0 w-[4.5rem] sm:w-20 text-right leading-none" style={{ fontFamily: RAJ }}>
              <span className="flex items-center justify-end gap-1">
                {r.tyres && <span className="flex sm:hidden items-center gap-0.5"><TyreDot compound={r.tyres.front} size={13} /><TyreDot compound={r.tyres.rear} size={13} /></span>}
                <span className="text-lg sm:text-xl font-bold italic pr-0.5" style={{ color: r.crashed ? COLORS.danger : r.points > 0 ? COLORS.text : COLORS.muted }}>
                  {r.crashed ? tx("DNF") : `+${r.points}`}
                </span>
              </span>
              <span className="block text-[10px] sm:text-[11px] font-semibold mt-0.5 tabular-nums" style={{ color: r.position === 1 && !r.crashed ? COLORS.gold : COLORS.muted }}>{r.crashed ? "" : r.timeDisplay}</span>
            </span>
          </SessionRow>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Season End Screen                                                      */
/* ---------------------------------------------------------------------- */

