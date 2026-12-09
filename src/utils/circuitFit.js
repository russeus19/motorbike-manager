import { ATTRS } from "../data/attributes.js";
import { BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { clamp } from "./random.js";

export function circuitBikeFit(bike, tech) {
  let weightedSum = 0;
  let weightTotal = 0;
  BIKE_AREA_KEYS.forEach((k) => {
    weightedSum += bike[k] * tech[k];
    weightTotal += tech[k];
  });
  const demandWeightedAvg = weightedSum / weightTotal;
  // Frente a la media simple de sus áreas: lo que cuenta aquí es si la
  // moto destaca justo en lo que pide el circuito (bikeAvg ya pondera
  // cada área por su peso general)
  const plainAvg = BIKE_AREA_KEYS.reduce((s, k) => s + bike[k], 0) / BIKE_AREA_KEYS.length;
  return demandWeightedAvg - plainAvg;
}

/* Same idea for the rider's 6 attributes against what the circuit favors. */

/* Cuánto pesa en la carrera que la moto o el piloto destaquen justo en lo
   que pide el circuito (puntos de ritmo). Medido con motos ya
   desarrolladas: una moto normal gana o pierde hasta 1,5-2 puntos según
   el trazado y la más especializada, unos 3. */
export const BIKE_CIRCUIT_FIT_WEIGHT = 2.2;
export const RIDER_CIRCUIT_FIT_WEIGHT = 0.55;

/** Ventaja o desventaja de ritmo de una moto en un circuito. */
export function bikeCircuitPace(bike, tech) {
  return clamp(circuitBikeFit(bike, tech) * BIKE_CIRCUIT_FIT_WEIGHT, -5, 5);
}

/** Ventaja o desventaja de ritmo de un piloto en un circuito. */
export function riderCircuitPace(rider, weights) {
  return clamp(circuitRiderFit(rider, weights) * RIDER_CIRCUIT_FIT_WEIGHT, -8, 8);
}

/** Etiqueta para enseñarlo: de «le va muy bien» a «le cuesta mucho». */
export function circuitFitLabel(pace) {
  if (pace >= 1.5) return "great";
  if (pace >= 0.5) return "good";
  if (pace > -0.5) return "neutral";
  if (pace > -1.5) return "bad";
  return "awful";
}


export function circuitRiderFit(rider, weights) {
  let weightedSum = 0;
  let weightTotal = 0;
  ATTRS.forEach((a) => {
    weightedSum += rider[a.key] * weights[a.key];
    weightTotal += weights[a.key];
  });
  const demandWeightedAvg = weightedSum / weightTotal;
  const plainAvg = ATTRS.reduce((s, a) => s + rider[a.key], 0) / ATTRS.length;
  return demandWeightedAvg - plainAvg;
}

/* The 2 riders who actually take the grid for a team this weekend: a
   sidelined injured rider is swapped for their assigned substitute (if
   any); everyone else races as themselves. team.riders itself never
   changes membership because of an injury — the substitute is only a
   stand-in resolved at race time. */
/* A team's "roster" for lookup purposes is its 2 contracted riders plus
   any substitute currently standing in for one of them — substitutes are
   full riders in every other way (profile, stats, history, contract) and
   must be just as findable. */

