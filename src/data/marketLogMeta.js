import { tx } from "../i18n/index.js";
export const MARKET_LOG_ICON = { fichaje: "✍️", renovacion: "🔁", salida: "🚪", ascenso: "⬆️", descenso: "⬇️", debut: "🌱", retiro: "🏁" };
export const MARKET_LOG_ORDER = ["ascenso", "descenso", "fichaje", "renovacion", "salida", "retiro"];
export const MARKET_LOG_TITLES = {
  ascenso: tx("Ascensos"), descenso: tx("Descensos"), fichaje: tx("Fichajes"), renovacion: tx("Renovaciones"),
  salida: tx("Salidas"), retiro: tx("Retiradas"), debut: tx("Debutantes"),
};
