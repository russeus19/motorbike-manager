import { useState } from "react";
import { Bike, Check } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { BroadcastModal, RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, textOnColor, withAlpha } from "./Broadcast.jsx";
import { tx, txj } from "../i18n/index.js";

/**
 * Shown only to a player who controls a manufacturer's own factory
 * team, once per season transition, and only for a manufacturer that
 * genuinely has a "previous" tier in play (only Ducati today — see
 * data/motogpBikeTiers.js's own header comment on why a 4-bike
 * manufacturer never has this screen to show at all). Every OTHER
 * MotoGP satellite situation keeps resolving itself automatically via
 * reassignCustomerTopSeats — this screen is specifically for the one
 * case where the player themselves IS the manufacturer making the
 * call, which shouldn't happen silently just because it happens to
 * involve teams the player doesn't personally drive on track.
 *
 * candidates is the same scored, sorted array
 * candidateSeatsByManufacturer already produces — pre-selected here
 * exactly as reassignCustomerTopSeats' own automatic pass would have
 * picked (the top customerTopSlots entries), so a player who just
 * confirms without changing anything gets the identical outcome the
 * game would have applied on its own.
 *
 * onConfirm(selectedTeamSeatKeys: Set<string>) — keys are
 * `${teamName}::${seatIndex}`, matching how the seats are addressed
 * internally; the caller turns this into a full tiersMap.
 */
export function SeatSelectionScreen({ manufacturer, candidates, accent, onConfirm }) {
  const slots = candidates[0]?.customerTopSlots ?? 0;
  const seatKey = (c) => `${c.teamName}::${c.seatIndex}`;
  const [selected, setSelected] = useState(() => new Set(candidates.slice(0, slots).map(seatKey)));

  function toggle(key) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else if (next.size < slots) {
        next.add(key);
      }
      return next;
    });
  }

  const color = accent || COLORS.gold;
  const header = (
    <div className="flex items-center gap-3 px-4 sm:px-5 pt-5 pb-4">
      <div className="flex-shrink-0 rounded-xl p-1.5" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
        <ManufacturerLogo name={manufacturer} accent={color} size={44} />
      </div>
      <div className="min-w-0">
        <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Bike size={11} />{manufacturer}</SlantTag>
        <div className="mt-1.5 text-2xl sm:text-3xl font-bold uppercase italic leading-none tracking-tight pr-1" style={{ fontFamily: RAJ }}>{tx("Reparto de motos cliente-top")}</div>
        <div className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.75)" }}>{txj("{0} — elige {1} piloto{2} de {3} para la próxima temporada", manufacturer, slots, slots === 1 ? "" : "s", candidates.length)}</div>
      </div>
    </div>
  );
  const footer = (
    <SlantButton color={color} disabled={selected.size !== slots} onClick={() => onConfirm(selected)}>
      {selected.size === slots ? <><Check size={17} />{tx("Confirmar reparto")}</> : tx("Elige {0} más", slots - selected.size)}
    </SlantButton>
  );

  return (
    <BroadcastModal header={header} footer={footer} color={color} maxHeight="88vh">
      <SectionBar color={color} count={`${selected.size}/${slots}`}>{tx("Pilotos candidatos")}</SectionBar>
      <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Ya vienen preseleccionados según rendimiento, expectativa cumplida y prestigio de esta temporada — puedes dejarlo así o cambiarlo tú mismo.")}</p>
      <div className="space-y-2">
        {candidates.map((c) => {
          const key = seatKey(c);
          const isSelected = selected.has(key);
          const r = c.rider;
          return (
            <button key={key} onClick={() => toggle(key)}
              className="relative overflow-hidden w-full flex items-end gap-2 rounded-xl text-left hover:brightness-110 transition"
              style={{ background: isSelected ? teamGradient(color, 0.9) : `linear-gradient(115deg, rgba(255,255,255,0.04), ${COLORS.panel2} 60%)`, border: `1px solid ${isSelected ? withAlpha(color, 0.7) : COLORS.rule}` }}>
              <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
              <div className="relative self-end -mb-px ml-1 flex-shrink-0" style={{ filter: "drop-shadow(0 5px 10px rgba(0,0,0,0.5))" }}>
                <RiderPhoto rider={r} size={64} />
              </div>
              <div className="relative flex-1 min-w-0 py-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {r?.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={16} /></span>}
                  <span className="text-base font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{r?.name || "—"}</span>
                </div>
                <div className="text-xs truncate mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} · actualmente {1}", c.teamName, MOTOGP_BIKE_TIER_LABELS[c.tier])}</div>
                {c.guaranteed && <div className="text-[11px] font-semibold mt-0.5" style={{ color: COLORS.gold }}>{tx("Prometida: si no se la das, el equipo lo tomará como una promesa rota")}</div>}
              </div>
              <span className="relative self-center mr-3 w-7 h-7 flex items-center justify-center flex-shrink-0"
                style={{ background: isSelected ? color : "rgba(11,13,17,0.7)", boxShadow: isSelected ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>
                {isSelected && <Check size={15} style={{ color: textOnColor(color) }} />}
              </span>
            </button>
          );
        })}
      </div>
    </BroadcastModal>
  );
}
