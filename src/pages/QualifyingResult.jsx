import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Timer } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { tx, txj, tGp } from "../i18n/index.js";
import { isSbkCalendarCategory as isSbkCalendarCategoryKey } from "../data/categoryCalendar.js";
import { ChampionshipLogo } from "../components/ChampionshipLogo.jsx";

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

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-start gap-4 mb-4">
        <div className="min-w-0 flex-1">
          <ChampionshipLogo key={`m-${tab}`} categoryKey={tab} area={2400} maxHeight={44} maxWidth={150} className="block mb-2.5 sm:hidden" />
          <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>{qualifyingLabel}</div>
          <h2 className="text-2xl font-bold mb-1 flex items-center gap-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>
            <Timer size={22} style={{ color: accent }} /> {tGp(circuitName)}
          </h2>
          <div className="text-xs" style={{ color: isWet ? COLORS.ice : COLORS.muted }}>
            {isWet ? tx("🌧️ {0} en mojado", qualifyingLabel) : tx("☀️ {0} en seco", qualifyingLabel)}
          </div>
        </div>
        <ChampionshipLogo key={`d-${tab}`} categoryKey={tab} area={3200} maxHeight={60} maxWidth={170} className="flex-shrink-0 mt-1 hidden sm:block" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-3">
        <div className="sm:flex-1 sm:min-w-[200px]">
          <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} size="compact" />
        </div>
        <button onClick={onContinue}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {continueLabel} <ChevronRight size={18} />
        </button>
      </div>

      {injured.length > 0 && (
        <div className="mb-4 space-y-2">
          {injured.map((r) => (
            <div key={r.id} className="rounded-md px-3 py-2 text-sm flex items-center gap-2"
              style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}` }}>
              <AlertTriangle size={16} style={{ color: COLORS.danger }} />
              <span>
                <strong>{r.name}</strong> {txj("({0}) se cae en {1} — {2} (lesión {3}). No podrá disputar {4}.", r.teamName, qualifyingLabel.toLowerCase(), r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel, isSbkCalendarCategory ? tx("la Race 1") : tx("la carrera"))}</span>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border overflow-hidden" style={{ borderColor: COLORS.rule }}>
        {rows.map((r, i) => (
          <div key={r.id} className="flex items-start justify-between px-4 py-2.5 text-sm"
            style={{ background: i % 2 === 0 ? COLORS.panel : COLORS.panel2, borderBottom: `1px solid ${COLORS.rule}` }}>
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-6 text-right font-mono flex-shrink-0 pt-0.5" style={{ color: i < 3 && !r.crashed ? COLORS.gold : COLORS.muted }}>{r.gridPosition}</span>
              <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate" style={{ fontWeight: r.teamId === "player" ? 700 : 400 }}>{r.name}</span>
                  {r.crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" />}
                </div>
                <div className="text-xs truncate" style={{ color: COLORS.muted }}>{tx(r.teamName)}</div>
              </div>
            </div>
            <span className="font-mono text-xs flex-shrink-0 pt-0.5" style={{ color: r.crashed ? COLORS.danger : (i === 0 ? accent : COLORS.muted) }}>
              {r.qualyTimeDisplay}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
