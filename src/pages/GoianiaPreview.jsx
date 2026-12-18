import { makePreview } from "./CircuitPreview.jsx";
import Scene, { Credit } from "../components/race3d/goiania/Goiania3D.jsx";
import * as course from "../components/race3d/goiania/course.js";
import * as demo from "../components/race3d/goiania/demo.js";

export default makePreview({
  name:"Goiânia", subtitle:"Autódromo Internacional Ayrton Senna", query:"goiania", aliases:["brazil","brasil","goiana"], course, demo, Scene, Credit,
  mapView:"199 302 1345 540",
});
