import { tx, txj } from "../i18n/index.js";

/* Textos con género para las pilotos (rider.gender === "F"). Cada texto
   tiene su versión masculina y femenina como claves propias de traducción. */

export const isFemaleRider = (rider) => (rider?.gender || "M") === "F";

/** tx() eligiendo la versión masculina o femenina según el piloto */
export function gx(rider, male, female, ...args) {
  return tx(isFemaleRider(rider) ? female : male, ...args);
}

/** txj() (admite elementos JSX en los huecos) con género */
export function gxj(rider, male, female, ...args) {
  return txj(isFemaleRider(rider) ? female : male, ...args);
}

const PERSONALITY_F = { Ambicioso: "Ambiciosa", Tranquilo: "Tranquila", Trabajador: "Trabajadora" };

/** Carácter del piloto concordando en género */
export function personalityLabel(rider) {
  const p = rider?.personality;
  if (!p) return "";
  return tx(isFemaleRider(rider) ? (PERSONALITY_F[p] || p) : p);
}
