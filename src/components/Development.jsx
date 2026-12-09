import { useState } from "react";
import { projectBlockReason, regulationSummary, regulationsFor } from "../utils/bikeRegulations.js";
import { ChevronDown, ChevronUp, Lock, Timer, Wrench, Zap } from "lucide-react";
import { Panel, StatBar } from "./UIPrimitives.jsx";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { COLORS } from "../data/colors.js";
import { bikeAvg, canStartProject, computeTechCapacity, ensureRD, projectSpec, usedCapacity } from "../utils/bikeDevelopment.js";
import { isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { tx, txj } from "../i18n/index.js";

/* Shared capacity bar — Desarrollo e Investigación draw from exactly the
   same pool. Kept as its own small piece so nothing about it is
   duplicated inside the unified panel below. */
function CapacityBar({ playerTeam, budget, accent }) {
  const cap = computeTechCapacity(playerTeam, budget);
  const used = usedCapacity(playerTeam);
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1" style={{ color: COLORS.muted }}>
        <span>{tx("Capacidad técnica")}</span>
        <span className="tabular-nums font-semibold" style={{ color: COLORS.text }}>{txj("{0} / {1} pts", used, cap)}</span>
      </div>
      <div className="h-1.5 rounded-full w-full" style={{ background: COLORS.rule }}>
        <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, (used / cap) * 100)}%`, background: used >= cap ? COLORS.danger : accent }} />
      </div>
      <p className="text-xs mt-1" style={{ color: COLORS.muted }}>{tx("Desarrollo e investigación comparten esta misma capacidad: cuanto más ocupes en uno, menos te queda para el otro.")}</p>
    </div>
  );
}

/* One project's row — a running project with its progress, or a button to
   start a new one. Exactly the same simulation calls as before
   (canStartProject/projectSpec/ensureRD); `label` lets a parent that's
   already showing the area name (like the unified panel below) swap in
   "Desarrollo"/"Investigación" instead of repeating it. */
export function ProjectRow({ area, kind, team, budget, scale, accent, onStart, label: labelOverride, categoryKey }) {
  const activeProject = (team.activeProjects || []).find((p) => p.area === area && p.kind === kind);
  const blocked = activeProject ? null : projectBlockReason(team, area, kind, categoryKey);
  const { techBase } = ensureRD(team);
  const currentLevel = kind === "dev" ? team.bike[area] : techBase[area];
  const spec = projectSpec(area, currentLevel, kind, scale, team);
  const canStart = !activeProject && !!canStartProject(team, area, kind, budget, scale);
  const label = labelOverride ?? BIKE_LABELS[area];

  if (activeProject) {
    return (
      <div className="rounded-md p-2 mb-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="flex items-center gap-1.5"><Timer size={13} style={{ color: accent }} /> {label}</span>
          <span className="tabular-nums font-semibold text-xs" style={{ color: COLORS.muted }}>{activeProject.remaining}/{activeProject.totalGp} GP</span>
        </div>
        <div className="h-1.5 rounded-full w-full mb-1" style={{ background: COLORS.rule }}>
          <div className="h-1.5 rounded-full" style={{ width: `${((activeProject.totalGp - activeProject.remaining) / activeProject.totalGp) * 100}%`, background: accent }} />
        </div>
        <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Al llegar: hasta +{0} · {1} pts ocupados · riesgo de no completarlo del todo {2}%", activeProject.gain, activeProject.capacity, Math.round(activeProject.failChance * 100))}</div>
      </div>
    );
  }

  if (blocked) {
    // Lo impide el reglamento de la categoría: se dice por qué
    return (
      <div className="w-full text-xs px-2 py-1.5 rounded mb-1.5 flex items-center gap-1.5" style={{ background: COLORS.panel, border: `1px dashed ${COLORS.rule}`, color: COLORS.muted }}>
        <Lock size={11} className="flex-shrink-0" /> <span>{blocked}</span>
      </div>
    );
  }

  return (
    <button disabled={!canStart} onClick={() => onStart(area, kind)}
      className="w-full text-left text-xs px-2 py-1.5 rounded mb-1.5 disabled:opacity-30 flex items-center justify-between gap-2"
      style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
      <span className="flex items-center gap-1"><Zap size={11} style={{ color: accent }} /> {label}{kind === "dev" && !labelOverride ? ` (${currentLevel})` : ""}</span>
      <span className="tabular-nums font-semibold text-right" style={{ color: COLORS.muted }}>{txj("€{0} · {1} GP · {2}pts · hasta +{3} · {4}% riesgo", spec.money.toLocaleString(), spec.gp, spec.capacity, spec.gain, Math.round(spec.failChance * 100))}</span>
    </button>
  );
}

/* Desarrollo e Investigación — unified panel (this is the pre-existing
   split-panel design merged back into one block, per the earlier layout).
   Nothing about the simulation changed: Desarrollo still only improves
   this season's visible bike stat (banking ~20-25% of each gain into the
   hidden Base Tecnológica, see rolloverBike), and Investigación still only
   feeds that hidden Base Tecnológica directly, preparing next season's
   bike, without ever touching the current bike or exposing that hidden
   number. Both simply appear grouped by area now, sharing the same
   Capacidad Técnica pool shown once at the top. This single component is
   used identically from both the Inicio screen and the Escudería screen —
   no separate implementation to keep in sync. */
/* The actual content of Desarrollo e Investigación — extracted out of
   DevelopmentPanel below so it can be embedded directly inside another
   panel's own expand/collapse state (see BikeHero.jsx's "Mi moto",
   which shows this same content instead of a separate panel) without
   duplicating a single line of it. DevelopmentPanel (further below)
   is just this body wrapped in its own standalone Panel + expand
   toggle, still used as-is on the Inicio screen. */
export function DevelopmentPanelBody({ playerTeam, budget, startProject, accent, scale, onOpenPackageReview, showAttributes = true, categoryKey, motogpSeatTiers }) {
  const pendingPackages = playerTeam.pendingPackages || [];
  // A MotoGP satellite (no factory seat at all — see
  // data/motogpBikeTiers.js) never gets an Investigación row: that
  // spec is decided by the manufacturer, not by this team's own R&D.
  // Its own Desarrollo e Investigación becomes entirely about
  // Desarrollo — adapting the bike it's been given to its own riders
  // this season, nothing that carries into a next season it doesn't
  // actually own the outcome of.
  const isSatellite = isRestrictedMotoGpSatellite(playerTeam, categoryKey, motogpSeatTiers);
  return (
    <>
      {pendingPackages.length > 0 && onOpenPackageReview && (
        <div className="mb-3 space-y-1.5">
          {pendingPackages.map((pkg) => (
            <button key={pkg.id} onClick={() => onOpenPackageReview(pkg.id)}
              className="w-full text-left rounded-md px-3 py-2 text-xs flex items-center justify-between gap-2"
              style={{ background: "rgba(227,164,39,0.12)", border: `1px solid ${COLORS.gold}`, color: COLORS.text }}>
              <span>{tx("📦 Paquete de")} <strong>{BIKE_LABELS[pkg.area]}</strong> {txj("pendiente de revisar{0}", pkg.approved ? tx(" · fabricando piezas...") : "")}</span>
              <span style={{ color: COLORS.gold }}>{tx("Revisar")}</span>
            </button>
          ))}
        </div>
      )}

      {/* Bug fixed (feature): the same 5 attribute bars shown here used
          to be duplicated inside "Mi moto" too, once that hero card
          started showing them itself — showAttributes=false lets a
          caller that already displays them elsewhere (BikeHero) skip
          the repeat, while the Inicio screen's own standalone
          DevelopmentPanel (the only OTHER place this body renders,
          where nothing else shows these bars) keeps them exactly as
          before. */}
      {showAttributes && (
        <div className="mb-3">
          {BIKE_AREA_KEYS.map((k) => (
            <StatBar key={k} label={BIKE_LABELS[k]} value={playerTeam.bike[k]} accent={accent} />
          ))}
        </div>
      )}

      {!regulationsFor(categoryKey).singleMake && <CapacityBar playerTeam={playerTeam} budget={budget} accent={accent} />}

      {isSatellite && (
        <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Como equipo cliente de la fábrica, solo puedes adaptar la moto que te ceden a tus propios pilotos esta temporada — la investigación de cara al año que viene la decide la fábrica, no vosotros.")}</p>
      )}
      {regulationSummary(categoryKey) && (
        <p className="text-xs mb-3 leading-snug" style={{ color: COLORS.muted }}>{regulationSummary(categoryKey)}</p>
      )}

      {!regulationsFor(categoryKey).singleMake && <div className="space-y-2">
        {BIKE_AREA_KEYS.map((k) => (
          <div key={k} className="rounded-md p-2" style={{ border: `1px solid ${COLORS.rule}` }}>
            <div className="text-xs font-bold mb-1.5" style={{ color: accent, fontFamily: "Rajdhani, sans-serif" }}>{BIKE_LABELS[k]}</div>
            <div className="text-[10px] uppercase tracking-wide mb-1" style={{ color: COLORS.muted }}>{tx("Desarrollo · esta temporada")}</div>
            <ProjectRow area={k} kind="dev" team={playerTeam} budget={budget} scale={scale} accent={accent} onStart={startProject} label={tx("Desarrollo")} categoryKey={categoryKey} />
            {!isSatellite && (
              <>
                <div className="text-[10px] uppercase tracking-wide mb-1 mt-1" style={{ color: COLORS.muted }}>{tx("Investigación · temporada siguiente")}</div>
                <ProjectRow area={k} kind="research" team={playerTeam} budget={budget} scale={scale} accent={accent} onStart={startProject} label={tx("Investigación")} categoryKey={categoryKey} />
              </>
            )}
          </div>
        ))}
      </div>}
    </>
  );
}

export function DevelopmentPanel({ playerTeam, budget, startProject, accent, scale, onOpenPackageReview }) {
  const [expanded, setExpanded] = useState(false);
  const avg = bikeAvg(playerTeam.bike);

  return (
    <Panel
      title={tx("Desarrollo e Investigación")}
      icon={Wrench}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="tabular-nums font-semibold text-xs" style={{ color: COLORS.text }}>{txj("Media: {0}", Math.round(avg))}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <DevelopmentPanelBody playerTeam={playerTeam} budget={budget} startProject={startProject} accent={accent} scale={scale} onOpenPackageReview={onOpenPackageReview} />
      )}
    </Panel>
  );
}
