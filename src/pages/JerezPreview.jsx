import { makePreview } from "./CircuitPreview.jsx";
import Scene, { Credit } from "../components/race3d/jerez/Jerez3D.jsx";
import * as course from "../components/race3d/jerez/course.js";
import * as demo from "../components/race3d/jerez/demo.js";

export default makePreview({
  name:"Jerez", subtitle:"Ángel Nieto", query:"jerez", course, demo, Scene, Credit,
  mapView:"525 295 1170 1125",
});
