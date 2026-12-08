import { CATEGORY_DATA } from "../data/categories.js";
import { CIRCUITS } from "../data/circuits.js";
import { teamDisplayNameFromSave } from "./teamNaming.js";
import { tx } from "../i18n/index.js";

/* Single source of truth for how many save slots exist. Every screen and
   every storage loop reads this instead of a hardcoded [1, 2, 3] — so
   changing the slot count again in the future is a one-line change here,
   not a hunt through several files. */
export const SAVE_SLOT_IDS = [1, 2, 3, 4, 5];

export function slotSummary(data) {
  if (!data) return null;
  const gpIndex = data.round ?? 0;
  const gp = data.round >= CIRCUITS.length
    ? tx("Fin de temporada")
    : tx((CIRCUITS[gpIndex] || "").split("—")[0].trim());
  let savedLabel = "—";
  if (data.savedAt) {
    try {
      const d = new Date(data.savedAt);
      // Fecha y hora sin segundos: cabe entera en la ranura (también en el móvil)
      savedLabel = `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    } catch (e) { savedLabel = "—"; }
  }
  return {
    manager: data.managerName || "—",
    team: teamDisplayNameFromSave(CATEGORY_DATA, data.category, data.playerTeam),
    category: CATEGORY_DATA[data.category]?.label || data.category,
    categoryKey: data.category,
    teamColor: data.playerTeam?.color || null,
    logoId: data.playerTeam?.logoId || null,
    mode: data.gameMode === "career" ? tx("Modo Carrera") : tx("Partida rápida"),
    season: data.seasonNumber,
    gp,
    savedLabel,
  };
}
