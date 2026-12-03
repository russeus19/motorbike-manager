import { tx } from "../i18n/index.js";
export const INJURY_NAMES = {
  leve: [tx("Contusión"), tx("Golpe fuerte"), tx("Esguince")],
  moderada: [tx("Fractura pequeña"), tx("Lesión muscular"), tx("Luxación")],
  grave: [tx("Fractura importante"), tx("Operación de urgencia")],
  muyGrave: [tx("Múltiples fracturas")],
};
export const INJURY_LABELS = { leve: tx("leve"), moderada: tx("moderada"), grave: tx("grave"), muyGrave: tx("muy grave") };
