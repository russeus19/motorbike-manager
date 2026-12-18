import { gridProjection as projectGrid } from "../common/launch.js";
import { LENGTH } from "./axis.js";
import { LAP, simulationProgress } from "./pace.js";

export function gridProjection(source,course,lapSeconds=LAP){
  return projectGrid(source,course,lapSeconds,LENGTH,simulationProgress,252);
}
