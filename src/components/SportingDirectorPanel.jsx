import { useContext, useState } from "react";
import { ChevronDown, ChevronUp, Eye, Sparkles, X, FileText, Users, TrendingUp } from "lucide-react";
import { Panel, PanelBareContext } from "./UIPrimitives.jsx";
import { RAJ, SCANLINES, withAlpha } from "./Broadcast.jsx";
import { InfoNote, KpiStrip } from "./EscuderiaDrawers.jsx";
import { COLORS } from "../data/colors.js";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ProgressRing } from "./ProgressRing.jsx";
import { StaffRow, VacantRow, SectionLabel, StaffMarketModal, StaffOffersBlock, RenewExpiringCard } from "./StaffPanel.jsx";
import { StaffProfileModal } from "./StaffProfileModal.jsx";
import { rookieClassVisibleSlice, sportingLevelOf } from "../utils/scouting.js";
import { MAX_SCOUTS, SPORTING_STAFF_ROLES, freeScoutSlot, memberInRole, roleLabel, scoutRegionLabel, scoutsOf } from "../utils/staff.js";
import { tx, txj } from "../i18n/index.js";
import { moraleTierForScore, moraleTierInfo } from "../utils/riderMorale.js";

const ROOKIE_CLASS_CATEGORIES = ["moto4ec", "moto3junior", "r3cup", "worldwcr"];

function StatChip({ icon: Icon, value, label }) {
  return (
    <div className="rounded-lg px-3 py-2 flex items-center gap-2" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <Icon size={16} style={{ color: COLORS.gold }} className="flex-shrink-0" />
      <div>
        <div className="text-lg font-bold leading-none" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{value}</div>
        <div className="text-[9px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{label}</div>
      </div>
    </div>
  );
}

/** A rider "found" card — used identically for a scout report and for
 * a rookie-class debutant, both really the same shape of thing (a
 * prospect the club has some read on): photo, flag, name, age,
 * category, and a potential range badge. */
function ProspectCard({ riderId, photoId, name, nat, age, gender, categoryLabel, potentialRange, extraLine, accent, onOpen }) {
  return (
    <button onClick={onOpen} className="relative text-left rounded-xl overflow-hidden flex-shrink-0 hover:brightness-110 transition" style={{ width: 148, background: `linear-gradient(160deg, ${withAlpha(accent, 0.22)}, ${COLORS.panel2} 55%)`, border: `1px solid ${COLORS.rule}` }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <div className="relative"><RiderPhoto riderId={photoId || riderId} gender={gender} size={148} className="w-full" /></div>
      <div className="relative p-2.5" style={{ background: "rgba(11,13,17,0.6)" }}>
        <div className="flex items-center gap-1.5 mb-1">
          {nat && <CountryFlag nat={nat} width={14} />}
          <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{name}</span>
        </div>
        <div className="text-[10px] mb-2" style={{ color: COLORS.muted }}>{age ? tx("{0} años · ", age) : ""}{categoryLabel}</div>
        <div className="flex items-center justify-between">
          <span className="text-[9px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Potencial")}</span>
          <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: `${accent}24`, color: accent, fontFamily: "Rajdhani, sans-serif" }}>{potentialRange}</span>
        </div>
        {extraLine && <div className="text-[10px] mt-1" style={{ color: COLORS.muted }}>{extraLine}</div>}
      </div>
    </button>
  );
}

/**
 * Dirección deportiva: el director deportivo y los ojeadores (personas,
 * como el resto del staff; ver utils/staff.js y utils/scouting.js). El
 * nivel sale de ellos. Cada ojeador lleva una misión a la vez; en su
 * región trabaja más rápido y más fino. Debajo, las misiones en marcha,
 * los informes recibidos y la nueva hornada de novatos.
 */
export function SportingDirectorPanel({ playerTeam, categoryKey, seasonNumber, round = 0, freeAgents, budget, onCancelScout, onOpenRiderProfileById, accent, scale, staffOffers = [], staffMarket, onHireStaff, onFireStaff, onRenewStaff, onRenewAllStaff, onRespondStaffOffer, expanded: expandedProp, onToggleExpanded }) {
  const [expandedLocal, setExpandedLocal] = useState(false);
  const expanded = expandedProp ?? expandedLocal;
  const setExpanded = onToggleExpanded ? (fn) => onToggleExpanded(typeof fn === "function" ? fn(expanded) : fn) : setExpandedLocal;
  const [profile, setProfile] = useState(null); // { role, slot }
  const [market, setMarket] = useState(null); // { role, slot }
  const [offerResult, setOfferResult] = useState(null);

  const level = sportingLevelOf(playerTeam);
  const members = playerTeam.staffMembers || [];
  const dd = memberInRole(playerTeam, "dd");
  const scouts = scoutsOf(playerTeam);
  const missions = playerTeam.scoutingMissions || [];
  const missionOf = (scout) => missions.find((m) => m.scoutId === scout.id);
  const scoutedEntries = Object.entries(playerTeam.scoutReports || {});
  const offersHere = staffOffers.filter((o) => members.some((m) => m.id === o.memberId && SPORTING_STAFF_ROLES.includes(m.role)));
  const nextFreeSlot = freeScoutSlot(playerTeam);
  const bare = useContext(PanelBareContext);

  const rookieClass = ROOKIE_CLASS_CATEGORIES.includes(categoryKey)
    ? rookieClassVisibleSlice(freeAgents, categoryKey, seasonNumber, playerTeam)
    : [];
  const rookieClassTotal = (freeAgents || []).filter((r) => r._rookieClassSeason === seasonNumber && (r._rookieClassSharedCategories || []).includes(categoryKey)).length;

  const scoutLabel = (scout) => {
    const m = missionOf(scout);
    const region = scoutRegionLabel(scout.region);
    return m ? txj("{0} · Ojeando a {1} ({2} sem)", region, m.riderName, m.weeksRemaining) : txj("{0} · Disponible", region);
  };
  const missionRider = (scout) => {
    const m = missionOf(scout);
    return m ? { id: m.riderPhotoId || m.riderId, photoId: m.riderPhotoId || m.riderId, gender: m.riderGender, name: m.riderName } : null;
  };
  const profileMember = profile && memberInRole(playerTeam, profile.role, profile.slot);

  return (
    <Panel
      title={tx("Dirección deportiva")}
      icon={Eye}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          {offersHere.length > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${COLORS.gold}22`, color: COLORS.gold }}>{txj("{0} oferta(s)", offersHere.length)}</span>}
          <span className="tabular-nums font-semibold text-xs" style={{ color: COLORS.text }}>{txj("Nivel {0}", level)}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <div className="space-y-4">
          {bare ? (
            <div>
              <KpiStrip items={[
                { label: tx("En misión"), value: `${missions.length}/${scouts.length}`, color: missions.length ? accent : COLORS.text },
                { label: tx("Informes"), value: scoutedEntries.length },
                ROOKIE_CLASS_CATEGORIES.includes(categoryKey)
                  ? { label: tx("Rookies detectados"), value: rookieClassTotal ? `${rookieClass.length}/${rookieClassTotal}` : "—" }
                  : { label: tx("Plazas de ojeador"), value: `${scouts.length}/${MAX_SCOUTS}` },
              ]} />
              <InfoNote>{tx("El nivel sale de tu director deportivo y tus ojeadores: el director afina todos los informes, detecta a los novatos y calcula lo que pedirá cada piloto; cada ojeador lleva una misión a la vez y, en su región, trabaja más rápido y más fino.")}</InfoNote>
            </div>
          ) : (
            <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Tu director deportivo y tus ojeadores. El nivel sale de ellos: el director afina todos los informes, detecta a los novatos y calcula lo que pedirá cada piloto; cada ojeador lleva una misión a la vez y, en su región, trabaja más rápido y más fino.")}</p>
          )}

          {offerResult && (
            <div className="rounded-xl px-3.5 py-2.5 text-sm font-semibold" style={{ background: offerResult.stays ? "#3F91421F" : `${COLORS.danger}1F`, color: offerResult.stays ? "#6FCF7C" : COLORS.danger }}>
              {offerResult.text}
            </div>
          )}
          <StaffOffersBlock offers={offersHere} members={members} onRespond={onRespondStaffOffer} onResult={setOfferResult} />
          <RenewExpiringCard team={playerTeam} roles={SPORTING_STAFF_ROLES} scale={scale} seasonNumber={seasonNumber} round={round} onRenewAll={onRenewAllStaff} />

          <section>
            <SectionLabel>{tx("Director deportivo")}</SectionLabel>
            {dd
              ? <StaffRow member={dd} label={roleLabel("dd")} accent={accent} offer={offersHere.find((o) => o.memberId === dd.id)} onClick={() => setProfile({ role: "dd", slot: null })} />
              : <VacantRow label={roleLabel("dd")} onClick={() => setMarket({ role: "dd", slot: null })} />}
          </section>

          <section>
            <SectionLabel>{txj("Ojeadores ({0}/{1})", scouts.length, MAX_SCOUTS)}</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {scouts.map((sc) => (
                <StaffRow key={sc.id} member={sc} label={scoutLabel(sc)} rider={missionRider(sc)} accent={accent} offer={offersHere.find((o) => o.memberId === sc.id)} onClick={() => setProfile({ role: "scout", slot: sc.slot })} />
              ))}
              {nextFreeSlot != null && (
                <VacantRow optional title={tx("Plaza libre")} label={scouts.length ? tx("Fichar otro ojeador") : tx("Sin ojeadores no puedes ojear a nadie")} onClick={() => setMarket({ role: "scout", slot: nextFreeSlot })} />
              )}
            </div>
          </section>

          {!bare && <div className="grid grid-cols-3 gap-2">
            <StatChip icon={Users} value={`${missions.length}/${scouts.length}`} label={tx("En misión")} />
            <StatChip icon={FileText} value={scoutedEntries.length} label={tx("Informes")} />
            {ROOKIE_CLASS_CATEGORIES.includes(categoryKey)
              ? <StatChip icon={Sparkles} value={rookieClassTotal ? `${rookieClass.length}/${rookieClassTotal}` : "—"} label={tx("Rookies")} />
              : <StatChip icon={TrendingUp} value={`${level}/99`} label={tx("Nivel")} />}
          </div>}

          <div>
            <SectionLabel>{tx("Ojeadores en misión")}</SectionLabel>
            {missions.length === 0 ? (
              <p className="text-xs" style={{ color: COLORS.muted }}>{scouts.length ? tx("Ninguno en marcha. Envía un ojeador desde la ficha de cualquier piloto que aún no conozcas del todo.") : tx("No tienes ojeadores: ficha al menos uno para poder ojear pilotos.")}</p>
            ) : (
              <div className="space-y-2">
                {missions.map((m) => (
                  <div key={m.riderId} className="relative overflow-hidden rounded-xl p-2.5 pl-3.5 flex items-center gap-3" style={{ background: `linear-gradient(115deg, ${withAlpha(accent, 0.16)}, rgba(11,13,17,0.55) 60%)`, border: `1px solid ${COLORS.rule}` }}>
                    <span className="absolute left-0 inset-y-0 w-1" style={{ background: accent }} />
                    <RiderPhoto riderId={m.riderPhotoId || m.riderId} gender={m.riderGender} size={44} className="rounded-lg flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <button className="text-left hover:underline flex items-center gap-1.5" onClick={() => onOpenRiderProfileById(m.riderId, m.categoryKey)}>
                        {m.riderNat && <CountryFlag nat={m.riderNat} width={14} />}
                        <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{m.riderName || tx("Piloto")}</span>
                      </button>
                      <div className="text-[10px] truncate" style={{ color: COLORS.muted }}>{[m.riderAge ? tx("{0} años", m.riderAge) : null, m.scoutName ? txj("Ojeador: {0}", m.scoutName) : null].filter(Boolean).join(" · ")}</div>
                    </div>
                    <ProgressRing progress={(m.totalWeeks - m.weeksRemaining) / m.totalWeeks} size={40} strokeWidth={4} accent={accent}>
                      <span className="text-[10px] font-bold" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{m.weeksRemaining}</span>
                    </ProgressRing>
                    <button onClick={() => onCancelScout(m.riderId)} title={tx("Cancelar ojeo")} className="flex-shrink-0">
                      <X size={15} style={{ color: COLORS.danger }} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
      <div>
        <SectionLabel>{txj("Informes recibidos ({0})", scoutedEntries.length)}</SectionLabel>
        {scoutedEntries.length === 0 ? (
          <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Todavía no has completado ningún informe.")}</p>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "thin" }}>
            {scoutedEntries.map(([riderId, report]) => (
              <ProspectCard
                key={riderId}
                riderId={riderId}
                photoId={report.riderPhotoId}
                gender={report.riderGender}
                name={report.riderName || "Piloto"}
                nat={report.riderNat}
                age={report.riderAge}
                categoryLabel={report.categoryKey || ""}
                potentialRange={`${report.potentialRange[0]}–${report.potentialRange[1]}`}
                extraLine={tx("Moral: {0}", report.moraleValue != null ? moraleTierInfo(moraleTierForScore(report.moraleValue)).label : "? (caducado)")}
                accent={accent}
                onOpen={() => onOpenRiderProfileById(riderId, report.categoryKey)}
              />
            ))}
          </div>
        )}
      </div>

      {ROOKIE_CLASS_CATEGORIES.includes(categoryKey) && (
        <div>
          <SectionLabel>{rookieClassTotal ? txj("Nueva hornada de rookies ({0}/{1} detectados)", rookieClass.length, rookieClassTotal) : tx("Nueva hornada de rookies")}</SectionLabel>
          {categoryKey !== "worldwcr" && rookieClassTotal > 0 && (
            <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("Fondo común con Moto3, WorldSSP y WorldSPB — cada piloto puede acabar fichando por cualquiera de las tres.")}</p>
          )}
          {rookieClass.length === 0 ? (
            <p className="text-xs" style={{ color: COLORS.muted }}>{rookieClassTotal
              ? tx("Con la red de contactos de tu director deportivo todavía no detectáis a ningún debutante de la nueva hornada.")
              : tx("Este año no hay hornada nueva: los pilotos sin equipo ya están en el mercado de libres. La próxima llegará al acabar la temporada.")}</p>
          ) : (
            <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "thin" }}>
              {rookieClass.map(({ rider, ca, potentialRange }) => (
                <ProspectCard
                  key={rider.id}
                  riderId={rider.id}
                  photoId={rider.photoId}
                  gender={rider.gender}
                  name={rider.name}
                  nat={rider.nat}
                  age={rider.age}
                  categoryLabel={`CA ${ca}`}
                  potentialRange={`${potentialRange[0]}–${potentialRange[1]}`}
                  accent={accent}
                  onOpen={() => onOpenRiderProfileById(rider.id, categoryKey)}
                />
              ))}
            </div>
          )}
          {rookieClassTotal > 0 && <p className="text-xs mt-2" style={{ color: COLORS.muted }}>{tx("Libres para fichar por cualquier equipo de cara a la próxima temporada. Si nadie los ficha, pasarán a agentes libres normales.")}</p>}
        </div>
      )}
        </div>
      )}

      {profileMember && (
        <StaffProfileModal
          key={profileMember.id}
          member={profileMember} team={playerTeam}
          mode="own" accent={accent} scale={scale} budget={budget} seasonNumber={seasonNumber} round={round}
          onClose={() => setProfile(null)}
          onRenew={onRenewStaff}
          onFire={(id) => { onFireStaff(id); setProfile(null); }}
          onReplace={() => { setMarket(profile); setProfile(null); }}
        />
      )}
      {market && (
        <StaffMarketModal
          role={market.role} slot={market.slot}
          current={memberInRole(playerTeam, market.role, market.slot)}
          candidates={staffMarket ? staffMarket(market.role) : []}
          accent={accent} scale={scale} budget={budget} seasonNumber={seasonNumber} round={round}
          workTeam={playerTeam}
          onClose={() => setMarket(null)}
          onHire={onHireStaff}
        />
      )}
    </Panel>
  );
}
