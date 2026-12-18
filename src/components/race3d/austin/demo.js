import { createDemo } from "../common/demo.js";
import * as course from "./course.js";
import { LAP } from "./pace.js";
export { LAP };
export const {track,model,field,timeAtStation,previewAt,exhibition}=createDemo(
  "Gran Premio de las Américas — Circuit of the Americas",LAP,course,
);
