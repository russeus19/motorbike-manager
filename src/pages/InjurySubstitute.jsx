import { Activity, AlertTriangle, ChevronRight } from "lucide-react";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { BroadcastRiderCard } from "../components/RiderMarket.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "../components/ChampionshipLogo.jsx";
import { BroadcastHeader, RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { compactMoney } from "../components/RiderProfileModal.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { isFreeAgentEligibleForCategory, isRealisticSubstitute, overallRating, substituteHireCost } from "../utils/riders.js";
import { loanFee } from "../utils/riderLoans.js";
import { tx, txj } from "../i18n/index.js";

/** El lesionado: rótulo con su cara, la lesión y los GP que se pierde */
function InjuredBanner({ rider, color }) {
  const inj = rider.injury || {};
  return (
    <div className="relative overflow-hidden rounded-2xl mb-4" style={{ background: teamGradient(color, 1), border: `1px solid ${withAlpha(COLORS.danger, 0.55)}` }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: COLORS.danger }} />
      <div className="relative flex items-end gap-2">
        <div className="self-end -mb-px ml-2 flex-shrink-0" style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.6)) grayscale(0.35)" }}>
          <RiderPhoto rider={rider} size={112} />
        </div>
        <div className="min-w-0 flex-1 py-4 pr-4">
          <SlantTag color={COLORS.danger} textColor="#fff"><AlertTriangle size={11} />{tx("Baja médica")}</SlantTag>
          <div className="mt-1.5 flex items-center gap-2 min-w-0">
            {rider.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={rider.nat} width={20} /></span>}
            <span className="text-2xl sm:text-3xl font-bold uppercase italic leading-none truncate pr-1" style={{ fontFamily: RAJ }}>{rider.name}</span>
          </div>
          <div className="text-sm mt-1.5" style={{ color: "rgba(255,255,255,0.8)" }}>{[inj.name, inj.severityLabel].filter(Boolean).join(" · ")}</div>
          <div className="mt-2 inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
            <span className="text-xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: "#FF8A8A" }}>{inj.gpRemaining ?? "?"}</span>
            <span className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("GP de baja")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SubstituteScreen({ playerTeam, pendingSubstitution, freeAgents, category, budget, scale, onConfirm, onSkip, openProfile, loanOptions = [], onConfirmLoan }) {
  const accent = playerTeam.color;
  const injuredRider = playerTeam.riders.find((r) => r.id === pendingSubstitution.riderId);
  const eligible = freeAgents.filter((r) => isFreeAgentEligibleForCategory(r, category) && isRealisticSubstitute(r, category) && !(r.injury && r.injury.sidelined && r.injury.gpRemaining > 0));
  const sorted = [...eligible].sort((a, b) => overallRating(b) - overallRating(a));
  const ageRuleApplies = category === "moto2" || category === "moto3" || category === "moto3junior" || category === "moto2ech" || category === "moto4ec" || category === "r3cup" || category === "stockech";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader kicker={tx("Baja médica")} Icon={Activity} title={tx("Seleccionar piloto sustituto")}
        sub={loanOptions.length ? tx("Elige un piloto libre o uno cedido de otro campeonato para cubrir su asiento hasta que se recupere. Al volver, el libre regresa al mercado y el cedido, a su equipo.") : tx("Elige un piloto libre para cubrir su asiento hasta que se recupere — al volver, el sustituto regresará automáticamente al mercado de libres.")} />

      {injuredRider && <InjuredBanner rider={injuredRider} color={accent || COLORS.gold} />}

      <div className="text-xs mb-4 space-y-1" style={{ color: COLORS.muted }}>
        {ageRuleApplies && <p>{txj("Solo se muestran agentes libres de {1} años o menos: {0} no ficha veteranos como sustitutos.", CATEGORY_DATA[category].label, category === "moto2" || category === "moto2ech" ? 30 : category === "moto3junior" ? 20 : category === "moto4ec" ? 17 : category === "r3cup" ? 21 : category === "stockech" ? 28 : 25)}</p>}
        <p>{tx("Solo aparecen pilotos que vienen de esta categoría o de una cercana: un sustituto sale de su propio paddock.")}</p>
      </div>

      {loanOptions.length > 0 && (
        <>
          <SectionBar color={accent} count={loanOptions.length}>{tx("Cedidos de otros campeonatos")}</SectionBar>
          <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Su equipo te lo deja solo mientras dure la baja: le pagas al piloto y una compensación a su equipo, y después vuelve con ellos.")}</p>
          <div className="grid sm:grid-cols-2 gap-3 mb-6">
            {loanOptions.map((c) => {
              const r = c.rider;
              const wage = substituteHireCost(r, scale);
              const fee = loanFee(r);
              const canAfford = wage + fee <= budget;
              return (
                <BroadcastRiderCard key={r.id} rider={r} accent={accent} dim={!canAfford} chevron={false}
                  onClick={() => openProfile(r, c.fromTeamName, c.fromCat)}
                  lines={[
                    <>{r.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={17} /></span>}<span className="truncate">{txj("{0} años · {1}", r.age, c.fromTeamName)}</span></>,
                    <>{hasChampionshipLogo(c.fromCat) && <ChampionshipLogo categoryKey={c.fromCat} area={420} maxHeight={14} maxWidth={52} className="flex-shrink-0" />}<span>{tx("Piloto")} <b className="italic text-sm pr-0.5" style={{ fontFamily: RAJ }}>{compactMoney(wage)}</b> · {tx("Equipo")} <b className="italic text-sm pr-0.5" style={{ fontFamily: RAJ, color: canAfford ? COLORS.text : COLORS.danger }}>{compactMoney(fee)}</b></span></>,
                  ]}>
                  <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                    <SlantButton size="md" color={accent} disabled={!canAfford} onClick={() => onConfirmLoan(c)}>
                      {canAfford ? tx("Traerlo cedido") : tx("Presupuesto insuficiente")}{canAfford && <ChevronRight size={15} />}
                    </SlantButton>
                  </div>
                </BroadcastRiderCard>
              );
            })}
          </div>
        </>
      )}

      <SectionBar color={accent} count={sorted.length}>{tx("Pilotos disponibles")}</SectionBar>
      <div className="grid sm:grid-cols-2 gap-3 mb-6">
        {sorted.map((r) => {
          const cost = substituteHireCost(r, scale);
          const canAfford = cost <= budget;
          const from = r._fromCategoryKey;
          return (
            <BroadcastRiderCard key={r.id} rider={r} accent={accent} dim={!canAfford} chevron={false}
              onClick={() => openProfile(r, "Agente libre", from || null)}
              lines={[
                <>{r.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={17} /></span>}<span className="truncate">{txj("{0} años · Agente libre", r.age)}</span></>,
                <>{from && hasChampionshipLogo(from) && <ChampionshipLogo categoryKey={from} area={420} maxHeight={14} maxWidth={52} className="flex-shrink-0" />}<span>{tx("Coste")} <b className="italic text-sm pr-0.5" style={{ fontFamily: RAJ, color: canAfford ? COLORS.text : COLORS.danger }}>{compactMoney(cost)}</b></span></>,
              ]}>
              <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                <SlantButton size="md" color={accent} disabled={!canAfford} onClick={() => onConfirm(r)}>
                  {canAfford ? tx("Ficharlo como sustituto") : tx("Presupuesto insuficiente")}{canAfford && <ChevronRight size={15} />}
                </SlantButton>
              </div>
            </BroadcastRiderCard>
          );
        })}
        {sorted.length === 0 && (
          <p className="text-sm sm:col-span-2" style={{ color: COLORS.muted }}>{tx("No hay pilotos libres elegibles ahora mismo.")}</p>
        )}
      </div>

      <SlantButton variant="ghost" color={COLORS.muted} onClick={onSkip}>{tx("Correr solo con el piloto disponible")}</SlantButton>
    </div>
  );
}
