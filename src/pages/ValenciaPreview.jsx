import { makePreview } from "./CircuitPreview.jsx";
import Scene, { Credit } from "../components/race3d/valencia/Valencia3D.jsx";
import * as course from "../components/race3d/valencia/course.js";
import * as demo from "../components/race3d/valencia/demo.js";

export default makePreview({
  name:"Valencia", subtitle:"Circuit Ricardo Tormo · Cheste", query:"valencia",
  aliases:["cheste","tormo"], course, demo, Scene, Credit,
  mapView:"375 400 1156 510", historicKerbs:true,
});
