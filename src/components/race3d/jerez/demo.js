import { createDemo } from "../common/demo.js";
import * as course from "./course.js";
export const LAP = 100;

export const {track,model,field,timeAtStation,previewAt,exhibition}=createDemo(
  "Gran Premio de España — Circuito de Jerez",LAP,course,
);
