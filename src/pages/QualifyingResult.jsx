import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Timer } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { BroadcastAlert, BroadcastHeader, SlantButton } from "../components/Broadcast.jsx";
import { SessionRow, TimeCell, splitGpName } from "../components/SessionResults.jsx";
import { tx, txj } from "../i18n/index.js";
import { isSbkCalendarCategory as isSbkCalendarCategoryKey } from "../data/categoryCalendar.js";

export function QualifyingScreen({ pendingQualifying, accent, category, onContinue, race1Next = false }) {
  const { circuitName, isWet, resultByCategory } = pendingQualifying;
  const [tab, setTab] = useState(category);
  const isSbkCalendarCategory = isSbkCalendarCategoryKey(category);
  const continueLabel = category === "motogp" ? tx("Continuar al Sprint") : race1Next ? tx("Continuar a la Race 1") : tx("Continuar a la carrera");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  const rows = resultByCategory[tab] || [];
  const injured = rows.filter((r) => r.injuryResult);
  const qualifyingLabel = isSbkCalendarCategory ? tx("Superpole") : tx("Clasificación");
  const [gp, circuit] = splitGpName(circuitName);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={Timer} kicker={txj(isWet ? "{0} en mojado" : "{0} en seco", qualifyingLabel)} title={gp} sub={circuit || null} logo={tab} />

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
        <div className="sm:flex-1 sm:min-w-[200px]">
          <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} size="compact" />
        </div>
        <div className="sm:w-64 flex-shrink-0">
          <SlantButton size="md" color={COLORS.gold} onClick={onContinue}>{continueLabel} <ChevronRight size={18} /></SlantButton>
        </div>
      </div>

      {injured.length > 0 && (
        <div className="mb-4 space-y-2">
          {injured.map((r) => (
            <BroadcastAlert key={r.id} Icon={AlertTriangle}>
              <strong>{r.name}</strong> {txj("({0}) se cae en {1} — {2} (lesión {3}). No podrá disputar {4}.", r.teamName, qualifyingLabel.toLowerCase(), r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel, isSbkCalendarCategory ? tx("la Race 1") : tx("la carrera"))}
            </BroadcastAlert>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <SessionRow key={r.id} pos={r.gridPosition} row={r} isMine={r.teamId === "player"} accent={accent} crashed={r.crashed} keepPos>
            <TimeCell text={r.qualyTimeDisplay} lead={i === 0 && !r.crashed} crashed={r.crashed} accent={COLORS.gold} />
          </SessionRow>
        ))}
      </div>
    </div>
  );
}
